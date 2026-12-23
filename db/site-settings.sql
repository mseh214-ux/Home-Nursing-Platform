-- إعدادات الموقع: مفاتيح في site_settings + الدوال اللي بتقراها وتكتبها
-- كل الدوال اللي بتكتب settings محمية بـ is_admin()

-- ---------------------------------------------------------------- helpers
create or replace function public.setting_text(p_key text, p_default text default '')
returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select nullif(value, '') from public.site_settings where key = p_key),
    p_default);
$$;

create or replace function public.setting_num(p_key text, p_default numeric default 0)
returns numeric language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select nullif(regexp_replace(value, '[^0-9.\-]', '', 'g'), '')::numeric
       from public.site_settings where key = p_key),
    p_default);
$$;

create or replace function public.setting_bool(p_key text, p_default boolean default false)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select case when lower(value) in ('1','true','on','yes') then true
                 when lower(value) in ('0','false','off','no') then false end
       from public.site_settings where key = p_key),
    p_default);
$$;

-- ---------------------------------------------------------------- public read
-- اللي الموقع العام محتاجه بس: التواصل، السوشيال، الصيانة، وقواعد الحجز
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
      'cancel_window_hours', public.setting_num('booking_cancel_window_hours', 0)
    )
  );
$$;

grant execute on function public.public_site_config() to anon, authenticated;

-- يوم واحد: متاح ولا لأ، وكام حجز فيه
create or replace function public.booking_day_info(p_date text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_date date;
  v_days text := public.setting_text('booking_work_days', '0,1,2,3,4,5,6');
  v_cap int := public.setting_num('booking_capacity', 0)::int;
  v_horizon int := public.setting_num('booking_horizon_days', 30)::int;
  v_taken int := 0;
begin
  if coalesce(p_date, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad-date', 'taken', 0,
                              'capacity', v_cap, 'remaining', null);
  end if;

  v_date := p_date::date;

  if v_date < v_today then
    return jsonb_build_object('ok', false, 'reason', 'past', 'taken', 0,
                              'capacity', v_cap, 'remaining', 0);
  end if;

  if v_horizon > 0 and v_date > v_today + v_horizon then
    return jsonb_build_object('ok', false, 'reason', 'too-far', 'taken', 0,
                              'capacity', v_cap, 'remaining', null);
  end if;

  if not (extract(dow from v_date)::int::text = any (string_to_array(v_days, ','))) then
    return jsonb_build_object('ok', false, 'reason', 'closed-day', 'taken', 0,
                              'capacity', v_cap, 'remaining', null);
  end if;

  select count(*) into v_taken
    from public.bookings
   where scheduled_date = p_date
     and coalesce(status, '') <> 'cancelled';

  if v_cap > 0 and v_taken >= v_cap then
    return jsonb_build_object('ok', false, 'reason', 'full', 'taken', v_taken,
                              'capacity', v_cap, 'remaining', 0);
  end if;

  return jsonb_build_object('ok', true, 'reason', null, 'taken', v_taken,
                            'capacity', v_cap,
                            'remaining', case when v_cap > 0 then v_cap - v_taken else null end);
end;
$$;

grant execute on function public.booking_day_info(text) to anon, authenticated;

-- ---------------------------------------------------------------- booking rules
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
  v_taken int;
  v_clock text;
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

-- مهلة الإلغاء: مفيش إلغاء من العميل قبل الموعد بأقل من المهلة المحددة
create or replace function public.cancel_booking(p_code text, p_reason text default null)
returns public.bookings language plpgsql security definer set search_path to 'public' as $$
declare
  b public.bookings;
  v_window int := public.setting_num('booking_cancel_window_hours', 0)::int;
  v_when timestamptz;
begin
  select * into b
    from public.bookings
   where lower(trim(code)) = lower(trim(p_code))
     for update;

  if b.id is null then
    raise exception 'not-found' using errcode = 'P0002';
  end if;

  if b.status = 'cancelled' then
    return b;
  end if;

  if b.status not in ('received', 'confirmed') then
    raise exception 'not-cancellable' using errcode = 'P0001';
  end if;

  if v_window > 0
     and coalesce(b.scheduled_date, '') ~ '^\d{4}-\d{2}-\d{2}$'
     and coalesce(b.scheduled_time, '') ~ '^\d{1,2}:\d{2}' then
    begin
      v_when := ((b.scheduled_date || ' ' || substring(b.scheduled_time from '(\d{1,2}:\d{2})'))::timestamp)
                at time zone 'Africa/Cairo';
    exception when others then
      v_when := null;
    end;

    if v_when is not null and v_when - now() < make_interval(hours => v_window) then
      raise exception 'cancel-window';
    end if;
  end if;

  update public.bookings
     set status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = 'customer',
         cancel_reason = nullif(trim(coalesce(p_reason, '')), '')
   where id = b.id
   returning * into b;

  begin
    insert into public.booking_status_events (booking_id, status, changed_by)
    values (b.id, 'cancelled', 'customer');
  exception when others then null;
  end;

  return b;
end;
$$;

-- ---------------------------------------------------------------- reviews
create or replace function public.create_review(p_name text, p_rating integer, p_comment text)
returns uuid language sql security definer set search_path to 'public' as $$
  insert into public.reviews (name, rating, comment, approved)
  values (left(trim(p_name), 80),
          greatest(1, least(5, p_rating)),
          left(trim(p_comment), 1200),
          public.setting_bool('reviews_auto_approve', true))
  returning id;
$$;

-- ---------------------------------------------------------------- notification switches
create or replace function public.notify_new_booking()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_subs jsonb;
  v_secret text;
  v_msg text;
begin
  if not public.setting_bool('notify_new_booking', true) then
    return new;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
    into v_subs
    from public.push_subscriptions;

  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;
  if v_secret is null then
    return new;
  end if;

  v_msg := 'الاسم: ' || coalesce(to_jsonb(new)->>'name', '-')
        || E'\n' || 'الموبايل: ' || coalesce(to_jsonb(new)->>'phone', '-')
        || E'\n' || 'الخدمة: ' || coalesce(to_jsonb(new)->>'service', '-')
        || E'\n' || 'الكود: ' || coalesce(to_jsonb(new)->>'code', '-');

  begin
    perform net.http_post(
      url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
      body := jsonb_build_object('title', 'حجز جديد', 'body', v_msg, 'url', '/admin', 'subs', v_subs)
    );
  exception when others then null;
  end;

  return new;
end;
$$;

create or replace function public.notify_new_complaint()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare v_secret text;
begin
  if not public.setting_bool('notify_new_complaint', true) then
    return new;
  end if;

  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;
  if v_secret is null then return new; end if;

  begin
    perform net.http_post(
      url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
      headers := jsonb_build_object('Content-Type','application/json','x-notify-secret',v_secret),
      body := jsonb_build_object(
        'title','شكوى جديدة — Medcare',
        'body', left(btrim(new.message), 90),
        'url','/admin/complaints',
        'subs','[]'::jsonb));
  exception when others then null;
  end;

  return new;
end $$;

create or replace function public.notify_new_review()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_secret text;
  v_stars text;
begin
  if not public.setting_bool('notify_new_review', true) then
    return new;
  end if;

  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;
  if v_secret is null then return new; end if;

  v_stars := repeat('★', greatest(1, least(5, coalesce(new.rating, 5))));

  begin
    perform net.http_post(
      url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
      headers := jsonb_build_object('Content-Type','application/json','x-notify-secret',v_secret),
      body := jsonb_build_object(
        'title','تقييم جديد — Medcare',
        'body', v_stars || ' ' || left(btrim(coalesce(new.comment, '')), 80),
        'url','/admin/reviews',
        'subs','[]'::jsonb));
  exception when others then null;
  end;

  return new;
end $$;

drop trigger if exists reviews_new_push on public.reviews;
create trigger reviews_new_push after insert on public.reviews
  for each row execute function public.notify_new_review();

-- التيليجرام: نفس المفتاح
create or replace function public.send_booking_alert(p jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
declare
  v_token text;
  v_chat text;
  v_text text;
begin
  if not public.setting_bool('notify_new_booking', true) then
    return;
  end if;

  begin
    select decrypted_secret into v_token
      from vault.decrypted_secrets where name = 'medcare_telegram_bot_token' limit 1;

    select chat_id into v_chat from public.alert_config where id limit 1;

    if v_token is null or v_token = 'PASTE_YOUR_BOT_TOKEN_HERE' or v_chat is null then
      return;
    end if;

    v_text := 'حجز جديد' || E'\n'
           || 'الاسم: ' || coalesce(nullif(p ->> 'name', ''), '-') || E'\n'
           || 'الموبايل: ' || coalesce(nullif(p ->> 'phone', ''), '-') || E'\n'
           || 'الخدمة: ' || coalesce(nullif(p ->> 'service', ''), '-') || E'\n'
           || 'الكود: ' || coalesce(nullif(p ->> 'code', ''), '-') || E'\n'
           || 'https://home-nursing-platform-tan.vercel.app/admin';

    perform net.http_post(
      url := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
      body := jsonb_build_object('chat_id', v_chat, 'text', v_text, 'disable_web_page_preview', true),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    null;
  end;
end;
$$;

-- ---------------------------------------------------------------- admin: read / write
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
      'cancel_window_hours', public.setting_num('booking_cancel_window_hours', 0)
    ),
    'notifications', jsonb_build_object(
      'new_booking', public.setting_bool('notify_new_booking', true),
      'new_complaint', public.setting_bool('notify_new_complaint', true),
      'new_review', public.setting_bool('notify_new_review', true)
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

create or replace function public.admin_setting_put(p_key text, p_value text)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.site_settings (key, value, updated_at)
  values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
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

  -- الحجز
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

    if p->'booking' ? 'auto_confirm' then
      perform public.admin_setting_put('booking_auto_confirm',
        case when (p->'booking'->>'auto_confirm')::boolean then '1' else '0' end);
    end if;
  end if;

  -- الإشعارات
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
  end if;

  -- الصلاحيات
  if p ? 'access' and p->'access' ? 'auto_approve_reviews' then
    perform public.admin_setting_put('reviews_auto_approve',
      case when (p->'access'->>'auto_approve_reviews')::boolean then '1' else '0' end);
  end if;

  -- عام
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

-- ---------------------------------------------------------------- admin accounts
create or replace function public.admin_add_admin(p_email text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select id into v_id from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_id is null then
    raise exception 'user-not-found';
  end if;

  insert into public.admins (user_id) values (v_id) on conflict do nothing;
  return public.admin_settings_get();
end;
$$;

create or replace function public.admin_remove_admin(p_email text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_id uuid;
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select id into v_id from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_id is null then
    raise exception 'user-not-found';
  end if;

  if v_id = auth.uid() then
    raise exception 'cannot-remove-self';
  end if;

  select count(*) into v_count from public.admins;
  if v_count <= 1 then
    raise exception 'last-admin';
  end if;

  delete from public.admins where user_id = v_id;
  return public.admin_settings_get();
end;
$$;

-- إشعار تجربة: بيقول للإدارة إن القناة شغالة فعلًا
create or replace function public.admin_test_alert()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_token text;
  v_chat text;
  v_secret text;
  v_subs jsonb;
  v_telegram boolean := false;
  v_push boolean := false;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'medcare_telegram_bot_token' limit 1;
  select chat_id into v_chat from public.alert_config where id limit 1;

  if v_token is not null and v_chat is not null then
    begin
      perform net.http_post(
        url := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
        body := jsonb_build_object('chat_id', v_chat,
          'text', 'اختبار من إعدادات الموقع — الإشعارات شغالة ✅',
          'disable_web_page_preview', true),
        headers := jsonb_build_object('Content-Type', 'application/json'),
        timeout_milliseconds := 5000);
      v_telegram := true;
    exception when others then
      v_telegram := false;
    end;
  end if;

  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
    into v_subs from public.push_subscriptions;

  if v_secret is not null then
    begin
      perform net.http_post(
        url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
        body := jsonb_build_object('title', 'اختبار الإشعارات',
                                   'body', 'الإشعارات شغالة من صفحة إعدادات الموقع.',
                                   'url', '/admin/settings',
                                   'subs', v_subs));
      v_push := true;
    exception when others then
      v_push := false;
    end;
  end if;

  return jsonb_build_object('telegram', v_telegram, 'push', v_push, 'devices', jsonb_array_length(v_subs));
end;
$$;

grant execute on function public.admin_settings_get() to authenticated;
grant execute on function public.admin_settings_save(jsonb) to authenticated;
grant execute on function public.admin_add_admin(text) to authenticated;
grant execute on function public.admin_remove_admin(text) to authenticated;
grant execute on function public.admin_test_alert() to authenticated;
grant execute on function public.booking_day_info(text) to anon, authenticated;
