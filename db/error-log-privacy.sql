-- خصوصية سجل الأخطاء: السجل مش مخزن تاني لبيانات المرضى.
-- كل حاجة بتتخزن بتعدي على تنضيف: مفيش query string، ولا كود حجز، ولا رقم،
-- ولا إيميل، ولا توكن، ولا جسم طلب. المسار اسم من قايمة معروفة بس.
-- والتنبيه اللي بيروح للموبايل نصه عام: مفيش فيه أي تفاصيل من الخطأ نفسه.

-- ---------------------------------------------------------------- تنضيف النص
create or replace function public.scrub_error_text(p_text text, p_max integer default 300)
returns text language plpgsql immutable set search_path to 'public' as $fn$
declare
  s text := coalesce(p_text, '');
begin
  -- الروابط بتتحول لاسم باب معروف، والـquery string بيتشال
  s := regexp_replace(s, 'https?://[^[:space:]"''<>)]*', '[url]', 'gi');
  s := regexp_replace(s, '\?[^[:space:]"''<>)]*', '', 'g');
  s := regexp_replace(s, '\m[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\M', '[email]', 'g');
  s := regexp_replace(s, '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '[id]', 'g');
  s := regexp_replace(s, '\+?[0-9][0-9 ()-]{6,}[0-9]', '[number]', 'g');
  s := regexp_replace(s, '\m[A-Za-z0-9_-]{24,}\M', '[token]', 'g');
  s := regexp_replace(s, '\m(?=[A-Z0-9]{6,10}\M)(?=[A-Z0-9]*[0-9])(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,10}\M', '[code]', 'g');
  -- النص العربي الحر بيتشال: رسايل الأخطاء التقني إنجليزي، وأي نص عربي
  -- جوه رسالة خطأ ممكن يكون فيه اسم أو خدمة، فمش بنخزنه
  s := regexp_replace(s, E'[\u0600-\u06FF\u0750-\u077F]{2,}', ' ', 'g');
  s := regexp_replace(s, '[[:space:]]+', ' ', 'g');
  return left(btrim(s), coalesce(p_max, 300));
end $fn$;

-- ---------------------------------------------------------------- تنضيف المسار
create or replace function public.scrub_error_route(p_route text)
returns text language plpgsql immutable set search_path to 'public' as $fn$
declare
  v text := split_part(split_part(coalesce(nullif(btrim(p_route), ''), '/'), '#', 1), '?', 1);
begin
  v := regexp_replace(v, '/+$', '');
  if v = '' then
    v := '/';
  end if;
  if v !~ '^/[A-Za-z0-9/_:.-]{0,80}$' then
    return '/other';
  end if;
  return v;
end $fn$;

-- ---------------------------------------------------------------- التسجيل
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
  v_msg text := coalesce(nullif(public.scrub_error_text(coalesce(p_message, ''), 300), ''), '[نص]');
  v_kind text := left(coalesce(nullif(btrim(p_kind), ''), 'error'), 24);
  v_route text := public.scrub_error_route(p_route);
  v_stack text := public.scrub_error_text(coalesce(p_stack, ''), 2000);
  v_meta jsonb;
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

  -- الميتا: مفاتيح معروفة بس. أي URL خام أو جسم طلب بيتشال من غير ما يتقرا
  if p_meta is not null then
    v_meta := jsonb_strip_nulls(jsonb_build_object(
      'status', case when (p_meta->>'status') ~ '^[0-9]{3}$' then (p_meta->>'status')::int else null end,
      'route', case when nullif(btrim(coalesce(p_meta->>'route', '')), '') is null
                    then null else public.scrub_error_route(p_meta->>'route') end,
      'line', case when (p_meta->>'line') ~ '^[0-9]{1,6}$' then (p_meta->>'line')::int else null end,
      'source', nullif(public.scrub_error_text(
                  regexp_replace(coalesce(p_meta->>'source', ''), '^.*/', ''), 60), '')
    ));
    if v_meta = '{}'::jsonb then
      v_meta := null;
    end if;
  end if;

  -- البصمة من النوع والصفحة والرسالة بعد التنضيف: نفس الخطأ بيتجمع مهما اختلف الـstack
  v_fp := md5(v_kind || '|' || v_route || '|' || v_msg);

  select last_seen into v_last from public.error_log where fingerprint = v_fp;
  if v_last is not null and v_last > now() - interval '15 seconds' then
    return;
  end if;

  insert into public.error_log (fingerprint, kind, message, stack, route, browser, user_id, session_id, meta)
  values (v_fp, v_kind, v_msg, v_stack, v_route, left(coalesce(p_browser, ''), 240),
          auth.uid(), left(coalesce(p_session, ''), 64), v_meta)
  on conflict (fingerprint) do update
    set hits = public.error_log.hits + 1,
        last_seen = now(),
        stack = coalesce(nullif(excluded.stack, ''), public.error_log.stack),
        browser = coalesce(nullif(excluded.browser, ''), public.error_log.browser),
        session_id = coalesce(excluded.session_id, public.error_log.session_id),
        meta = coalesce(excluded.meta, public.error_log.meta);
end $$;

-- ---------------------------------------------------------------- التنبيه
-- نص عام خالص: اللي بيوصل الموبايل «خطأ جديد في الموقع» بس. مفيش اسم ولا كود
-- حجز ولا أي تفاصيل تبان على شاشة القفل.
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
        'body', 'افتح قسم المراقبة في اللوحة',
        'url', '/admin/monitoring',
        'subs', v_subs)
    );
  exception when others then null;
  end;

  return new;
end $$;

-- الصفوف القديمة (لو فيه) تتنضف مرة واحدة
update public.error_log
   set message = public.scrub_error_text(message, 300),
       stack = public.scrub_error_text(stack, 2000),
       route = public.scrub_error_route(route),
       meta = case
                when meta is null then null
                else jsonb_strip_nulls(jsonb_build_object(
                  'status', case when (meta->>'status') ~ '^[0-9]{3}$' then (meta->>'status')::int else null end,
                  'route', case when nullif(btrim(coalesce(meta->>'route', '')), '') is null
                                then null else public.scrub_error_route(meta->>'route') end,
                  'line', case when (meta->>'line') ~ '^[0-9]{1,6}$' then (meta->>'line')::int else null end,
                  'source', nullif(public.scrub_error_text(
                              regexp_replace(coalesce(meta->>'source', ''), '^.*/', ''), 60), '')
                ))
              end;
