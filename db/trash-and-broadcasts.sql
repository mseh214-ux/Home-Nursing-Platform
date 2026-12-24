-- سلة المحذوفات + الإشعارات الجماعية.
--
-- الحذف بقى مش نهائي: الصف بيتنقل بكل حاجته لجدول المحذوفات، وبيترجع زي ما كان
-- بالظبط (وبنفس صفوفه المرتبطة) لما تدوس «استرجاع». أي حاجة في السلة مش موجودة
-- في جدولها الأصلي، يعني مش بتتحسب في الأرقام ولا في التصدير ولا بتظهر للناس.
-- وبعد ٣٠ يوم بتتمسح لوحدها.

create table if not exists public.trash_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  original_id uuid not null,
  label text,
  payload jsonb not null,
  deleted_by text,
  deleted_at timestamptz not null default now(),
  purge_after timestamptz not null default now() + interval '30 days'
);

do $$ begin
  alter table public.trash_items add constraint trash_items_kind_chk
    check (kind in ('booking', 'review', 'complaint'));
exception when duplicate_object then null;
end $$;

create index if not exists trash_items_deleted_idx on public.trash_items (deleted_at desc);
create index if not exists trash_items_kind_idx on public.trash_items (kind);

alter table public.trash_items enable row level security;
revoke all on public.trash_items from anon, authenticated;

-- ---------------------------------------------------------------- الحذف
create or replace function public.admin_trash(p_kind text, p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_row jsonb;
  v_label text;
  v_payload jsonb;
  v_new public.trash_items;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if p_kind = 'booking' then
    select to_jsonb(b) into v_row from public.bookings b where b.id = p_id;
    if v_row is null then raise exception 'not-found'; end if;
    v_label := coalesce(v_row ->> 'name', '') || ' · ' || coalesce(v_row ->> 'code', '');
    v_payload := jsonb_build_object(
      'row', v_row,
      'events', coalesce((select jsonb_agg(to_jsonb(e)) from public.booking_status_events e where e.booking_id = p_id), '[]'::jsonb),
      'payments', coalesce((select jsonb_agg(to_jsonb(p)) from public.payments p where p.booking_id = p_id), '[]'::jsonb)
    );
    delete from public.bookings where id = p_id;

  elsif p_kind = 'review' then
    select to_jsonb(r) into v_row from public.reviews r where r.id = p_id;
    if v_row is null then raise exception 'not-found'; end if;
    v_label := coalesce(v_row ->> 'name', '') || ' · ' || left(coalesce(v_row ->> 'comment', ''), 60);
    v_payload := jsonb_build_object(
      'row', v_row,
      'push', coalesce((select jsonb_agg(to_jsonb(x)) from public.review_push x where x.review_id = p_id), '[]'::jsonb)
    );
    delete from public.reviews where id = p_id;

  elsif p_kind = 'complaint' then
    select to_jsonb(c) into v_row from public.complaints c where c.id = p_id;
    if v_row is null then raise exception 'not-found'; end if;
    v_label := coalesce(v_row ->> 'name', '') || ' · ' || left(coalesce(v_row ->> 'message', ''), 60);
    v_payload := jsonb_build_object(
      'row', v_row,
      'push', coalesce((select jsonb_agg(to_jsonb(x)) from public.complaint_push x where x.code = v_row ->> 'code'), '[]'::jsonb)
    );
    delete from public.complaints where id = p_id;

  else
    raise exception 'bad-kind';
  end if;

  insert into public.trash_items (kind, original_id, label, payload, deleted_by)
  values (p_kind, p_id, v_label, v_payload, coalesce(auth.jwt() ->> 'email', 'admin'))
  returning * into v_new;

  return to_jsonb(v_new) - 'payload';
end $$;

-- ---------------------------------------------------------------- الاسترجاع
create or replace function public.admin_untrash(p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  t public.trash_items;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select * into t from public.trash_items where id = p_id;
  if t.id is null then
    raise exception 'not-found';
  end if;

  begin
    if t.kind = 'booking' then
      insert into public.bookings
      select (jsonb_populate_record(null::public.bookings, t.payload -> 'row')).*;

      insert into public.booking_status_events
      select (jsonb_populate_record(null::public.booking_status_events, e)).*
        from jsonb_array_elements(coalesce(t.payload -> 'events', '[]'::jsonb)) e;

      insert into public.payments
      select (jsonb_populate_record(null::public.payments, p)).*
        from jsonb_array_elements(coalesce(t.payload -> 'payments', '[]'::jsonb)) p;

    elsif t.kind = 'review' then
      insert into public.reviews
      select (jsonb_populate_record(null::public.reviews, t.payload -> 'row')).*;

      insert into public.review_push
      select (jsonb_populate_record(null::public.review_push, x)).*
        from jsonb_array_elements(coalesce(t.payload -> 'push', '[]'::jsonb)) x;

    elsif t.kind = 'complaint' then
      insert into public.complaints
      select (jsonb_populate_record(null::public.complaints, t.payload -> 'row')).*;

      insert into public.complaint_push
      select (jsonb_populate_record(null::public.complaint_push, x)).*
        from jsonb_array_elements(coalesce(t.payload -> 'push', '[]'::jsonb)) x;

    else
      raise exception 'bad-kind';
    end if;
  exception
    when unique_violation then
      raise exception 'already-exists';
    when foreign_key_violation then
      raise exception 'already-exists';
  end;

  delete from public.trash_items where id = p_id;

  return jsonb_build_object('ok', true, 'kind', t.kind, 'original_id', t.original_id);
end $$;

create or replace function public.admin_trash_purge(p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  delete from public.trash_items where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_trash_get()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_purged integer;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  /* اللي عدّى عليه ٣٠ يوم بيتمسح أول ما حد يفتح الصفحة */
  delete from public.trash_items where purge_after < now();
  get diagnostics v_purged = row_count;

  return jsonb_build_object(
    'purged', v_purged,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'kind', t.kind,
        'original_id', t.original_id,
        'label', t.label,
        'deleted_by', t.deleted_by,
        'deleted_at', t.deleted_at,
        'purge_after', t.purge_after,
        'days_left', greatest(0, ceil(extract(epoch from (t.purge_after - now())) / 86400)::int)
      ) order by t.deleted_at desc)
      from public.trash_items t
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'booking', (select count(*) from public.trash_items where kind = 'booking'),
      'review', (select count(*) from public.trash_items where kind = 'review'),
      'complaint', (select count(*) from public.trash_items where kind = 'complaint'),
      'total', (select count(*) from public.trash_items)
    )
  );
end $$;

grant execute on function public.admin_trash(text, uuid) to authenticated;
grant execute on function public.admin_untrash(uuid) to authenticated;
grant execute on function public.admin_trash_purge(uuid) to authenticated;
grant execute on function public.admin_trash_get() to authenticated;

-- ---------------------------------------------------------------- الإشعارات الجماعية
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  url text,
  recipients integer not null default 0,
  sent integer not null default 0,
  failed integer not null default 0,
  status text not null default 'sending',
  request_id bigint,
  created_by text,
  note text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

alter table public.broadcasts enable row level security;
revoke all on public.broadcasts from anon, authenticated;

create or replace function public.admin_broadcast_audience()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'web', (select count(*) from public.push_subscriptions),
    'app', (select count(*) from public.fcm_tokens),
    'total', (select count(*) from public.push_subscriptions) + (select count(*) from public.fcm_tokens)
  );
end $$;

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

/* نتيجة الإرسال بتوصل من الـAPI بعد لحظة، وبتتقرا من رد pg_net */
create or replace function public.admin_broadcast_sync()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  /* رد الـAPI فيه اللي اتبعت على المتصفح (sent) واللي اتبعت على التطبيق (fcm.sent) */
  update public.broadcasts b
     set sent = coalesce((
           select coalesce((r.content::jsonb ->> 'sent')::int, 0)
                + coalesce((r.content::jsonb -> 'fcm' ->> 'sent')::int, 0)
             from net._http_response r where r.id = b.request_id), b.sent),
         failed = coalesce((
           select coalesce((r.content::jsonb ->> 'failed')::int, 0)
                + coalesce((r.content::jsonb -> 'fcm' ->> 'failed')::int, 0)
             from net._http_response r where r.id = b.request_id), b.failed),
         note = (select r.content::jsonb ->> 'reason' from net._http_response r where r.id = b.request_id),
         status = case
                    when (select r.status_code from net._http_response r where r.id = b.request_id) = 200 then 'sent'
                    else 'failed'
                  end,
         delivered_at = now()
   where b.status = 'sending'
     and b.request_id is not null
     and exists (select 1 from net._http_response r where r.id = b.request_id);

  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_broadcasts_get()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  perform public.admin_broadcast_sync();

  return jsonb_build_object(
    'rows', coalesce((
      select jsonb_agg(to_jsonb(b) order by b.created_at desc)
        from (select * from public.broadcasts order by created_at desc limit 50) b
    ), '[]'::jsonb),
    'audience', public.admin_broadcast_audience()
  );
end $$;

grant execute on function public.admin_broadcast_audience() to authenticated;
grant execute on function public.admin_broadcast_send(text, text, text) to authenticated;
grant execute on function public.admin_broadcast_sync() to authenticated;
grant execute on function public.admin_broadcasts_get() to authenticated;
