-- =====================================================================
-- جمهور الإشعارات الإدارية: أجهزة الأدمن بس
-- المشكلة: notify_new_booking و admin_broadcast_send بياخدوا كل صفوف
-- push_subscriptions، و api/_fcm.js كان بيعتبر أي توكن من غير code/review_id
-- جهاز إدارة، فالإشعار الإداري كان بيوصل لأي متصفح زائر ولأي تثبيت APK.
-- بعد الملف ده: كل الصفوف القديمة بتبقى guest، والتطبيق بيسجل guest دايمًا،
-- والجهاز ما يبقى أدمن إلا لما يتسجل من تاب الإعدادات وانت داخل بحساب أدمن.
-- =====================================================================

-- 1) عمود الدور على اشتراكات الويب.
-- السبب: notify_new_booking و admin_broadcast_send بيقروا من الجدول ده مباشرة،
-- ومحتاجين عمود يفرق جهاز الإدارة عن أي متصفح تاني. القيمة الافتراضية guest
-- عشان الصفوف الموجودة (6 ويب) تخرج من جمهور الأدمن من غير أي حذف.
alter table public.push_subscriptions
  add column if not exists role text not null default 'guest'
  check (role in ('guest', 'admin'));

-- 2) عمود الدور على توكنات التطبيق.
-- السبب: نفس الحكاية للـAPK. الافتراضي guest معناه إن الـ3 صفوف القديمة
-- ما ياخدوش إشعارات إدارة، من غير حذف ولا تخمين.
alter table public.fcm_tokens
  add column if not exists role text not null default 'guest'
  check (role in ('guest', 'admin'));

-- 3) الاشتراك من تاب الإعدادات يبقى أدمن.
-- السبب: الدالة دي أصلاً بترفض أي حد مش أدمن (is_admin)، فكل صف بيدخل منها
-- جهاز إدارة بطبيعته. بنحط role = 'admin' صريح بدل ما نسيبها للافتراضي.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not allowed';
  end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth, role)
  values (p_endpoint, p_p256dh, p_auth, 'admin')
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh,
        auth = excluded.auth,
        role = 'admin';
end;
$$;

-- 4) تسجيل التطبيق: نفس الأعمدة اللي كانت + role = 'guest' صريح.
-- السبب: api/fcm-register بيتكلم بمفتاح الموقع العام (مش جلسة المستخدم)، فالدالة
-- مالهاش أي طريقة تتأكد إن الجهاز داخل بحساب أدمن، ومينفعش تثق في أي حقل
-- الدور جاي من العميل. فالتطبيق زائر دايمًا لحد ما يبقى له مسار تسجيل بجلسة.
-- الصف الموجود بيتحدث في مكانه وما بينزلش دوره لو كان أدمن يدويًا.
create or replace function public.register_fcm_token(
  p_token text,
  p_platform text default 'android',
  p_code text default null,
  p_review_id uuid default null
) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  insert into public.fcm_tokens (token, platform, code, review_id, last_seen, role)
  values (p_token, coalesce(nullif(p_platform, ''), 'android'), p_code, p_review_id, now(), 'guest')
  on conflict (token) do update
    set platform = excluded.platform,
        code = excluded.code,
        review_id = excluded.review_id,
        last_seen = now();
end $$;

-- 5) دالة جديدة: توكنات أجهزة الإدارة بس، مقفولة بنفس سر الإشعارات.
-- السبب: مسار الإشعارات الإدارية في api/_fcm.js محتاج قائمة أجهزة الإدارة
-- لوحدها. عملناها دالة جديدة بدل ما نلمس fcm_push_config، عشان مسار العميل
-- (إشعارات الحجز) يفضل زي ما هو بالحرف ومفيش أي خطر عليه.
create or replace function public.fcm_staff_tokens(p_secret text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_secret text;
  v_tokens jsonb;
begin
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;

  if v_secret is null or p_secret is distinct from v_secret then
    raise exception 'not allowed';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'token', token,
           'platform', platform,
           'staff', true)), '[]'::jsonb)
    into v_tokens
    from public.fcm_tokens
    where role = 'admin';

  return v_tokens;
end $$;

revoke all on function public.fcm_staff_tokens(text) from public;
grant execute on function public.fcm_staff_tokens(text) to anon, authenticated;

-- 6) حجز جديد: اشتراكات الويب بتاعة الإدارة بس.
-- السبب: ده الإشعار اللي المستخدم شافه على الجهازين. السطر الوحيد اللي اتغير
-- هو where role = 'admin' على نفس الاستعلام.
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
    from public.push_subscriptions
    where role = 'admin';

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

-- 7) البرودكاست: نفس الحكاية، اشتراكات الإدارة بس، والعداد بيعد أجهزة الإدارة.
-- السبب: البرودكاست إشعار إداري جماعي، ومينفعش يتحسب فيه جهاز زائر ولا يوصله.
create or replace function public.admin_broadcast_send(p_title text, p_body text, p_url text default '/')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_title text := left(btrim(coalesce(p_title, '')), 90);
  v_body text := left(btrim(coalesce(p_body, '')), 400);
  v_url text := left(btrim(coalesce(nullif(p_url, ''), '/')), 200);
  v_subs jsonb;
  v_app integer;
  v_secret text;
  v_request bigint;
  v_row public.broadcasts;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;
  if v_title = '' or v_body = '' then
    raise exception 'bad-broadcast';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
    into v_subs
    from public.push_subscriptions
    where role = 'admin';

  select count(*) into v_app from public.fcm_tokens where role = 'admin';

  insert into public.broadcasts (title, body, url, recipients, status, created_by)
  values (
    v_title,
    v_body,
    v_url,
    jsonb_array_length(v_subs) + v_app,
    case when jsonb_array_length(v_subs) = 0 and v_app = 0 then 'no-subscribers' else 'sending' end,
    coalesce(auth.jwt() ->> 'email', 'admin')
  )
  returning * into v_row;

  if v_row.status = 'no-subscribers' then
    return to_jsonb(v_row);
  end if;

  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'medcare_notify_secret' limit 1;

  if v_secret is null then
    update public.broadcasts set status = 'failed' where id = v_row.id returning * into v_row;
    return to_jsonb(v_row);
  end if;

  begin
    v_request := net.http_post(
      url := 'https://home-nursing-platform-tan.vercel.app/api/notify',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
      body := jsonb_build_object('title', v_title, 'body', v_body, 'url', v_url, 'subs', v_subs, 'audience', 'broadcast'),
      timeout_milliseconds := 10000
    );
  exception when others then
    update public.broadcasts set status = 'failed' where id = v_row.id returning * into v_row;
    return to_jsonb(v_row);
  end;

  update public.broadcasts set request_id = v_request where id = v_row.id returning * into v_row;
  return to_jsonb(v_row);
end $$;

-- 8) اختياري: لو عايز إشعارات الإدارة توصلك على التطبيق على موبايلك انت بس،
-- شغّل السطر ده بعد ما تجيب التوكن بتاع جهازك من fcm_tokens (مش من التطبيق).
-- update public.fcm_tokens set role = 'admin' where token = '<توكن جهازك>';

-- ملاحظة تشغيل: الدالة register_fcm_token لو كانت في الداتابيز بترجع نوع تاني
-- (مش void) لازم تتشال الأول بـ drop function public.register_fcm_token(text,text,text,uuid);
-- قبل create or replace.
