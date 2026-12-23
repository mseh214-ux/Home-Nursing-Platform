-- ٤) أقل مدة قبل الموعد + ٥) سجل تغييرات الإعدادات

create or replace function public.setting_num(p_key text, p_default numeric default 0)
returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select nullif(regexp_replace(value, '[^0-9.\-]', '', 'g'), '')::numeric
       from public.site_settings where key = p_key),
    p_default);
$$;

create or replace function public.create_booking(
  p_name text, p_phone text, p_service text, p_request_type text, p_duration text,
  p_nurse text, p_address text, p_lat double precision, p_lng double precision,
  p_date text, p_time text, p_notes text, p_documents jsonb default '[]'::jsonb)
returns text language plpgsql security definer set search_path to 'public' as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_date date;
  v_days text := public.setting_text('booking_work_days', '0,1,2,3,4,5,6');
  v_open text := public.setting_text('booking_open', '09:00');
  v_close text := public.setting_text('booking_close', '22:00');
  v_cap int := public.setting_num('booking_capacity', 0)::int;
  v_horizon int := public.setting_num('booking_horizon_days', 30)::int;
  v_notice int := public.setting_num('booking_min_notice_hours', 0)::int;
  v_taken int;
  v_clock text;
  v_when timestamptz;
  v_status text := case when public.setting_bool('booking_auto_confirm', false)
                        then 'confirmed' else 'received' end;
  v_code text;
begin
  if coalesce(p_date, '') ~ '^\d{4}-\d{2}-\d{2}$' then
    v_date := p_date::date;

    if v_date < v_today then
      raise exception 'booking-past';
    end if;

    if v_horizon > 0 and v_date > v_today + v_horizon then
      raise exception 'booking-too-far';
    end if;

    if not (extract(dow from v_date)::int::text = any (string_to_array(v_days, ','))) then
      raise exception 'booking-closed-day';
    end if;

    v_clock := substring(coalesce(p_time, '') from '(\d{1,2}:\d{2})');
    if v_clock is not null
       and (v_clock::time < v_open::time or v_clock::time > v_close::time) then
      raise exception 'booking-closed-hours';
    end if;

    /* أقل مدة قبل الموعد: الحجز لازم يكون بعيد عن دلوقتي بالساعات المحددة */
    if v_notice > 0 then
      begin
        v_when := ((p_date || ' ' || coalesce(v_clock, '00:00'))::timestamp) at time zone 'Africa/Cairo';
      exception when others then
        v_when := null;
      end;
      if v_when is not null and v_when - now() < make_interval(hours => v_notice) then
        raise exception 'booking-too-soon';
      end if;
    end if;

    if v_cap > 0 then
      select count(*) into v_taken
        from public.bookings
       where scheduled_date = p_date
         and coalesce(status, '') <> 'cancelled';
      if v_taken >= v_cap then
        raise exception 'booking-full';
      end if;
    end if;
  end if;

  insert into public.bookings
    (name, phone, service, request_type, duration, nurse, address, lat, lng,
     scheduled_date, scheduled_time, notes, user_id, documents,
     price, urgent_fee, source, payment_method, status)
  select p_name, p_phone, p_service, p_request_type, p_duration, p_nurse, p_address,
         p_lat, p_lng, p_date, p_time, p_notes, auth.uid(),
         coalesce(p_documents, '[]'::jsonb),
         sp.price,
         case
           when lower(coalesce(p_request_type, '')) = 'urgent'
             then round(coalesce(sp.price, 0) * public.setting_num('urgent_fee_pct', 50) / 100)
           else 0
         end,
         'website',
         case
           when p_notes ilike '%الدفع: كاش%' then 'cash'
           when p_notes ilike '%الدفع: محفظة%' then 'wallet'
           else null
         end,
         v_status
    from (select 1) as one
    left join lateral (
      select sp2.price from public.service_prices sp2
       where sp2.service = p_service and sp2.duration = p_duration
       limit 1
    ) sp on true
  returning code into v_code;

  return v_code;
end;
$$;

-- سجل تغييرات الإعدادات
create table if not exists public.settings_audit (
  id bigserial primary key,
  key text not null,
  old_value text,
  new_value text,
  changed_by text,
  changed_at timestamptz not null default now()
);

alter table public.settings_audit enable row level security;

drop policy if exists admins_read_settings_audit on public.settings_audit;
create policy admins_read_settings_audit on public.settings_audit
  for select to authenticated using (public.is_admin());

create or replace function public.log_setting_change()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_by text;
begin
  begin
    v_by := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email';
  exception when others then
    v_by := null;
  end;

  if tg_op = 'UPDATE' and new.value is not distinct from old.value then
    return new;
  end if;

  insert into public.settings_audit (key, old_value, new_value, changed_by)
  values (coalesce(new.key, old.key),
          case when tg_op = 'UPDATE' then old.value end,
          new.value,
          coalesce(v_by, 'النظام'));
  return new;
end;
$$;

drop trigger if exists site_settings_audit on public.site_settings;
create trigger site_settings_audit
  after insert or update on public.site_settings
  for each row execute function public.log_setting_change();

create or replace function public.admin_settings_audit(p_limit integer default 40)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'key', a.key,
             'old', a.old_value,
             'new', a.new_value,
             'by', a.changed_by,
             'at', a.changed_at) order by a.changed_at desc)
      from (select * from public.settings_audit order by changed_at desc limit greatest(1, least(200, coalesce(p_limit, 40)))) a
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.admin_settings_audit(integer) to authenticated;
grant select on public.settings_audit to authenticated;

-- مفتاح المهلة في القراءة العامة والإدارية
create or replace function public.public_site_config()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'contact', jsonb_build_object(
      'phone',    public.setting_text('contact_phone', '+201021323348'),
      'whatsapp', public.setting_text('contact_whatsapp', '201021323348'),
      'email',    public.setting_text('contact_email', 'medcare048@gmail.com')
    ),
    'social', jsonb_build_object(
      'facebook',  public.setting_text('social_facebook', ''),
      'instagram', public.setting_text('social_instagram', ''),
      'tiktok',    public.setting_text('social_tiktok', '')
    ),
    'maintenance', jsonb_build_object(
      'on', public.setting_bool('maintenance_on', false),
      'message', public.setting_text('maintenance_message',
        'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت. لو محتاج مساعدة فورًا كلمنا.')
    ),
    'booking', jsonb_build_object(
      'work_days', public.setting_text('booking_work_days', '0,1,2,3,4,5,6'),
      'open',      public.setting_text('booking_open', '09:00'),
      'close',     public.setting_text('booking_close', '22:00'),
      'capacity',  public.setting_num('booking_capacity', 0),
      'horizon_days', public.setting_num('booking_horizon_days', 30),
      'auto_confirm', public.setting_bool('booking_auto_confirm', false),
      'cancel_window_hours', public.setting_num('booking_cancel_window_hours', 0),
      'min_notice_hours', public.setting_num('booking_min_notice_hours', 0)
    )
  );
$$;

grant execute on function public.public_site_config() to anon, authenticated;

-- admin get/save: إضافة مفتاح المهلة
create or replace function public.admin_settings_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'booking', jsonb_build_object(
      'work_days', public.setting_text('booking_work_days', '0,1,2,3,4,5,6'),
      'open', public.setting_text('booking_open', '09:00'),
      'close', public.setting_text('booking_close', '22:00'),
      'capacity', public.setting_num('booking_capacity', 0),
      'horizon_days', public.setting_num('booking_horizon_days', 30),
      'auto_confirm', public.setting_bool('booking_auto_confirm', false),
      'cancel_window_hours', public.setting_num('booking_cancel_window_hours', 0),
      'min_notice_hours', public.setting_num('booking_min_notice_hours', 0)
    ),
    'notifications', jsonb_build_object(
      'new_booking', public.setting_bool('notify_new_booking', true),
      'new_complaint', public.setting_bool('notify_new_complaint', true),
      'new_review', public.setting_bool('notify_new_review', true),
      'telegram_chat_id', (select chat_id from public.alert_config limit 1),
      'telegram_ready', exists (
        select 1 from vault.decrypted_secrets where name = 'medcare_telegram_bot_token')
    ),
    'access', jsonb_build_object(
      'auto_approve_reviews', public.setting_bool('reviews_auto_approve', true),
      'admins', coalesce((
        select jsonb_agg(jsonb_build_object('email', u.email, 'user_id', a.user_id) order by u.email)
          from public.admins a
          join auth.users u on u.id = a.user_id), '[]'::jsonb)
    ),
    'general', jsonb_build_object(
      'phone', public.setting_text('contact_phone', '+201021323348'),
      'whatsapp', public.setting_text('contact_whatsapp', '201021323348'),
      'email', public.setting_text('contact_email', 'medcare048@gmail.com'),
      'facebook', public.setting_text('social_facebook', ''),
      'instagram', public.setting_text('social_instagram', ''),
      'tiktok', public.setting_text('social_tiktok', ''),
      'maintenance_on', public.setting_bool('maintenance_on', false),
      'maintenance_message', public.setting_text('maintenance_message',
        'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت. لو محتاج مساعدة فورًا كلمنا.')
    ),
    'updated_at', (select max(updated_at) from public.site_settings)
  );
end;
$$;

create or replace function public.admin_settings_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_days text;
  v_open text;
  v_close text;
  v_n int;
  v_text text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if p ? 'booking' then
    if p->'booking' ? 'work_days' then
      select string_agg(distinct d::text, ',' order by d::text) into v_days
        from jsonb_array_elements_text(p->'booking'->'work_days') as d
       where d ~ '^[0-6]$';
      if coalesce(v_days, '') = '' then
        raise exception 'bad-work-days';
      end if;
      perform public.admin_setting_put('booking_work_days', v_days);
    end if;

    if p->'booking' ? 'open' then
      v_open := coalesce(p->'booking'->>'open', '');
      if v_open !~ '^\d{2}:\d{2}$' then raise exception 'bad-open'; end if;
      perform public.admin_setting_put('booking_open', v_open);
    end if;

    if p->'booking' ? 'close' then
      v_close := coalesce(p->'booking'->>'close', '');
      if v_close !~ '^\d{2}:\d{2}$' then raise exception 'bad-close'; end if;
      perform public.admin_setting_put('booking_close', v_close);
    end if;

    if (select public.setting_text('booking_open', '09:00')::time)
       >= (select public.setting_text('booking_close', '22:00')::time) then
      raise exception 'bad-hours';
    end if;

    if p->'booking' ? 'capacity' then
      v_n := greatest(0, least(500, coalesce((p->'booking'->>'capacity')::numeric, 0)))::int;
      perform public.admin_setting_put('booking_capacity', v_n::text);
    end if;

    if p->'booking' ? 'horizon_days' then
      v_n := greatest(1, least(365, coalesce((p->'booking'->>'horizon_days')::numeric, 30)))::int;
      perform public.admin_setting_put('booking_horizon_days', v_n::text);
    end if;

    if p->'booking' ? 'cancel_window_hours' then
      v_n := greatest(0, least(168, coalesce((p->'booking'->>'cancel_window_hours')::numeric, 0)))::int;
      perform public.admin_setting_put('booking_cancel_window_hours', v_n::text);
    end if;

    if p->'booking' ? 'min_notice_hours' then
      v_n := greatest(0, least(168, coalesce((p->'booking'->>'min_notice_hours')::numeric, 0)))::int;
      perform public.admin_setting_put('booking_min_notice_hours', v_n::text);
    end if;

    if p->'booking' ? 'auto_confirm' then
      perform public.admin_setting_put('booking_auto_confirm',
        case when (p->'booking'->>'auto_confirm')::boolean then '1' else '0' end);
    end if;
  end if;

  if p ? 'notifications' then
    if p->'notifications' ? 'new_booking' then
      perform public.admin_setting_put('notify_new_booking',
        case when (p->'notifications'->>'new_booking')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'new_complaint' then
      perform public.admin_setting_put('notify_new_complaint',
        case when (p->'notifications'->>'new_complaint')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'new_review' then
      perform public.admin_setting_put('notify_new_review',
        case when (p->'notifications'->>'new_review')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'telegram_chat_id' then
      update public.alert_config
         set chat_id = nullif(btrim(coalesce(p->'notifications'->>'telegram_chat_id', '')), '')
       where true;
    end if;
  end if;

  if p ? 'access' and p->'access' ? 'auto_approve_reviews' then
    perform public.admin_setting_put('reviews_auto_approve',
      case when (p->'access'->>'auto_approve_reviews')::boolean then '1' else '0' end);
  end if;

  if p ? 'general' then
    if p->'general' ? 'phone' then
      v_text := btrim(coalesce(p->'general'->>'phone', ''));
      if v_text <> '' and v_text !~ '^\+?[0-9][0-9 \-()]{6,19}$' then raise exception 'bad-phone'; end if;
      perform public.admin_setting_put('contact_phone', left(v_text, 20));
    end if;

    if p->'general' ? 'whatsapp' then
      v_text := regexp_replace(coalesce(p->'general'->>'whatsapp', ''), '[^0-9]', '', 'g');
      if v_text <> '' and length(v_text) < 8 then raise exception 'bad-whatsapp'; end if;
      perform public.admin_setting_put('contact_whatsapp', left(v_text, 15));
    end if;

    if p->'general' ? 'email' then
      v_text := btrim(coalesce(p->'general'->>'email', ''));
      if v_text <> '' and v_text !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad-email'; end if;
      perform public.admin_setting_put('contact_email', left(v_text, 120));
    end if;

    if p->'general' ? 'facebook' then
      v_text := btrim(coalesce(p->'general'->>'facebook', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-facebook'; end if;
      perform public.admin_setting_put('social_facebook', left(v_text, 200));
    end if;

    if p->'general' ? 'instagram' then
      v_text := btrim(coalesce(p->'general'->>'instagram', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-instagram'; end if;
      perform public.admin_setting_put('social_instagram', left(v_text, 200));
    end if;

    if p->'general' ? 'tiktok' then
      v_text := btrim(coalesce(p->'general'->>'tiktok', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-tiktok'; end if;
      perform public.admin_setting_put('social_tiktok', left(v_text, 200));
    end if;

    if p->'general' ? 'maintenance_message' then
      perform public.admin_setting_put('maintenance_message',
        left(btrim(coalesce(p->'general'->>'maintenance_message', '')), 400));
    end if;

    if p->'general' ? 'maintenance_on' then
      perform public.admin_setting_put('maintenance_on',
        case when (p->'general'->>'maintenance_on')::boolean then '1' else '0' end);
    end if;
  end if;

  return public.admin_settings_get();
end;
$$;
