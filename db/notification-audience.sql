-- Only the admin panel can enroll a new browser in staff alerts.
-- Existing subscriptions are untouched so staff do not lose deliveries.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not allowed';
  end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth)
  values (p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

-- Mark intentional mass notifications explicitly; do not change its audience.
create or replace function public.admin_broadcast_send(p_title text, p_body text, p_url text default '/')
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_title text := left(btrim(coalesce(p_title, '')), 90);
  v_body text := left(btrim(coalesce(p_body, '')), 400);
  v_url text := left(btrim(coalesce(nullif(p_url, ''), '/')), 200);
  v_subs jsonb;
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
    from public.push_subscriptions;

  insert into public.broadcasts (title, body, url, recipients, status, created_by)
  values (
    v_title,
    v_body,
    v_url,
    jsonb_array_length(v_subs) + (select count(*) from public.fcm_tokens),
    case when jsonb_array_length(v_subs) = 0 and (select count(*) from public.fcm_tokens) = 0 then 'no-subscribers' else 'sending' end,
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
