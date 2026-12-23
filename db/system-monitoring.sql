-- مراقبة النظام: الأخطاء اللي بتحصل في الموقع، مع تجميع التكرار وحماية من الغرق،
-- وقراءة صحة الموقع للتأكد إن الحجز والتقييم والشكوى لسه شغالين.
-- كل حاجة هنا مقفولة على الأدمن ما عدا log_client_error اللي بيكتب منها الموقع نفسه.

-- ---------------------------------------------------------------- الأخطاء
create table if not exists public.error_log (
  id bigserial primary key,
  fingerprint text not null unique,
  kind text not null default 'error',
  message text not null,
  stack text,
  route text,
  browser text,
  user_id uuid,
  session_id text,
  meta jsonb,
  hits integer not null default 1,
  status text not null default 'new',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

do $$ begin
  alter table public.error_log add constraint error_log_status_chk
    check (status in ('new', 'reviewed', 'ignored'));
exception when duplicate_object then null;
end $$;

create index if not exists error_log_last_seen_idx on public.error_log (last_seen desc);
create index if not exists error_log_route_idx on public.error_log (route);
create index if not exists error_log_kind_idx on public.error_log (kind);
create index if not exists error_log_status_idx on public.error_log (status);

alter table public.error_log enable row level security;
revoke all on public.error_log from anon, authenticated;
revoke all on sequence public.error_log_id_seq from anon, authenticated;

-- عدّاد بيمنع أي لوب من إنه يغرق الجدول
create table if not exists public.error_rate (
  bucket timestamptz primary key,
  hits integer not null default 0
);
alter table public.error_rate enable row level security;
revoke all on public.error_rate from anon, authenticated;

-- الموقع بيبعت الخطأ هنا: نفس الخطأ بيتجمع في صف واحد بعدّاد، والتكرار في
-- أقل من ١٥ ثانية بيتعتبر نفس الحدث مش حدث جديد.
create or replace function public.log_client_error(
  p_message text,
  p_kind text default 'error',
  p_stack text default null,
  p_route text default null,
  p_browser text default null,
  p_session text default null,
  p_meta jsonb default null
) returns void language plpgsql security definer set search_path to 'public' as $$
declare
  v_msg text := left(coalesce(nullif(btrim(p_message), ''), 'unknown'), 400);
  v_kind text := left(coalesce(nullif(btrim(p_kind), ''), 'error'), 24);
  v_route text := left(coalesce(nullif(btrim(p_route), ''), '/'), 160);
  v_stack text := left(coalesce(p_stack, ''), 4000);
  v_fp text;
  v_hits int;
  v_last timestamptz;
begin
  -- أقصى ٦٠ كتابة في الدقيقة للموقع كله
  insert into public.error_rate as b (bucket, hits) values (date_trunc('minute', now()), 1)
  on conflict (bucket) do update set hits = b.hits + 1
  returning b.hits into v_hits;
  if v_hits > 60 then
    return;
  end if;

  if v_hits = 1 then
    delete from public.error_rate where bucket < now() - interval '2 hours';
  end if;

  -- البصمة من النوع والصفحة والرسالة: نفس الخطأ بيتجمع مهما اختلف الـstack
  v_fp := md5(v_kind || '|' || v_route || '|' || v_msg);

  select last_seen into v_last from public.error_log where fingerprint = v_fp;
  if v_last is not null and v_last > now() - interval '15 seconds' then
    return;
  end if;

  insert into public.error_log (fingerprint, kind, message, stack, route, browser, user_id, session_id, meta)
  values (v_fp, v_kind, v_msg, v_stack, v_route, left(coalesce(p_browser, ''), 240),
          auth.uid(), left(coalesce(p_session, ''), 64), p_meta)
  on conflict (fingerprint) do update
    set hits = public.error_log.hits + 1,
        last_seen = now(),
        stack = coalesce(nullif(excluded.stack, ''), public.error_log.stack),
        browser = coalesce(nullif(excluded.browser, ''), public.error_log.browser),
        session_id = coalesce(excluded.session_id, public.error_log.session_id),
        meta = coalesce(excluded.meta, public.error_log.meta);
end $$;

grant execute on function public.log_client_error(text, text, text, text, text, text, jsonb) to anon, authenticated;

-- تنبيه «أخطاء جديدة»: بيتبعت مرة واحدة مع أول ظهور للخطأ، مش مع كل تكرار
create or replace function public.notify_new_error()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  v_secret text;
  v_subs jsonb;
begin
  if not public.setting_bool('notify_new_error', true) then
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

  begin
    perform net.http_post(
      url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
      body := jsonb_build_object(
        'title', 'خطأ جديد في الموقع',
        'body', left(new.message, 90) || ' · ' || coalesce(new.route, '/'),
        'url', '/admin/monitoring',
        'subs', v_subs)
    );
  exception when others then null;
  end;

  return new;
end $$;

drop trigger if exists error_log_push on public.error_log;
create trigger error_log_push after insert on public.error_log
  for each row execute function public.notify_new_error();

-- ---------------------------------------------------------------- قراءة الأدمن
create or replace function public.admin_errors_get(
  p_route text default null,
  p_kind text default null,
  p_status text default null,
  p_hours integer default null
) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(row_to_json(t) order by t.last_seen desc)
        from (
          select id, kind, message, stack, route, browser, session_id, hits, status,
                 first_seen, last_seen, meta
            from public.error_log
           where (nullif(btrim(coalesce(p_route, '')), '') is null or route = p_route)
             and (nullif(btrim(coalesce(p_kind, '')), '') is null or kind = p_kind)
             and (nullif(btrim(coalesce(p_status, '')), '') is null or status = p_status)
             and (coalesce(p_hours, 0) <= 0 or last_seen > now() - make_interval(hours => p_hours))
           order by last_seen desc
           limit 300
        ) t
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'new', (select count(*) from public.error_log where status = 'new'),
      'reviewed', (select count(*) from public.error_log where status = 'reviewed'),
      'ignored', (select count(*) from public.error_log where status = 'ignored'),
      'total', (select count(*) from public.error_log)
    ),
    'routes', coalesce((
      select jsonb_agg(r order by r) from (select distinct route as r from public.error_log where route is not null) s
    ), '[]'::jsonb),
    'kinds', coalesce((
      select jsonb_agg(k order by k) from (select distinct kind as k from public.error_log) s
    ), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_error_set_status(p_id bigint, p_status text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;
  if p_status not in ('new', 'reviewed', 'ignored') then
    raise exception 'bad-status';
  end if;

  update public.error_log set status = p_status where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_errors_clear()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_n bigint;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select count(*) into v_n from public.error_log;
  delete from public.error_log where id > 0;
  return jsonb_build_object('deleted', v_n);
end $$;

create or replace function public.admin_health()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'db_ok', true,
    'server_time', now(),
    'bookings', jsonb_build_object(
      'last_at', (select max(created_at) from public.bookings),
      'last_7d', (select count(*) from public.bookings where created_at > now() - interval '7 days'),
      'total', (select count(*) from public.bookings)
    ),
    'reviews', jsonb_build_object(
      'last_at', (select max(created_at) from public.reviews),
      'last_7d', (select count(*) from public.reviews where created_at > now() - interval '7 days'),
      'total', (select count(*) from public.reviews)
    ),
    'complaints', jsonb_build_object(
      'last_at', (select max(created_at) from public.complaints),
      'last_7d', (select count(*) from public.complaints where created_at > now() - interval '7 days'),
      'total', (select count(*) from public.complaints)
    ),
    'errors', jsonb_build_object(
      'open', (select count(*) from public.error_log where status = 'new'),
      'last_24h', (select count(*) from public.error_log where last_seen > now() - interval '24 hours'),
      'last_at', (select max(last_seen) from public.error_log)
    )
  );
end $$;

grant execute on function public.admin_errors_get(text, text, text, integer) to authenticated;
grant execute on function public.admin_error_set_status(bigint, text) to authenticated;
grant execute on function public.admin_errors_clear() to authenticated;
grant execute on function public.admin_health() to authenticated;

-- ---------------------------------------------------------------- الإشعارات: مفتاح «أخطاء جديدة»
CREATE OR REPLACE FUNCTION public.admin_settings_get()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      'new_error', public.setting_bool('notify_new_error', true),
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
$function$;

-- مفتاح «أخطاء جديدة» بيتكتب من هنا: دالة صغيرة بدل ما نلمس admin_settings_save
create or replace function public.admin_set_notify_error(p_on boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  perform public.admin_setting_put('notify_new_error', case when coalesce(p_on, true) then '1' else '0' end);
  return public.admin_settings_get();
end $$;

grant execute on function public.admin_set_notify_error(boolean) to authenticated;

-- الافتراضي مفتوح زي باقي التنبيهات، فمفيش أي تغيير في السلوك الحالي
insert into public.site_settings (key, value)
values ('notify_new_error', '1')
on conflict (key) do nothing;
