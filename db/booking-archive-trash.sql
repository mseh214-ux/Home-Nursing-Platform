-- المحذوفات بقت تشمل الحجوزات المؤرشفة (الملغية) جنب اللي اتحذف فعلاً

create or replace function public.admin_trash_get()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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
      select jsonb_agg(x order by x ->> 'deleted_at' desc)
      from (
        select jsonb_build_object(
          'id', t.id,
          'kind', t.kind,
          'original_id', t.original_id,
          'label', t.label,
          'deleted_by', t.deleted_by,
          'deleted_at', t.deleted_at,
          'purge_after', t.purge_after,
          'days_left', greatest(0, ceil(extract(epoch from (t.purge_after - now())) / 86400)::int),
          'archived', false
        ) as x
        from public.trash_items t

        union all

        /* الملغي بيتأرشف تلقائيًا: الصف موجود في bookings بكل بياناته */
        select jsonb_build_object(
          'id', b.id,
          'kind', 'booking',
          'original_id', b.id,
          'label', coalesce(b.name, '') || ' · ' || coalesce(b.code, ''),
          'deleted_by', coalesce(b.status_by, b.cancelled_by, 'admin'),
          'deleted_at', b.archived_at,
          'purge_after', null,
          'days_left', null,
          'archived', true
        )
        from public.bookings b
        where b.archived_at is not null
      ) s
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'booking', (select count(*) from public.trash_items where kind = 'booking')
               + (select count(*) from public.bookings where archived_at is not null),
      'review', (select count(*) from public.trash_items where kind = 'review'),
      'complaint', (select count(*) from public.trash_items where kind = 'complaint'),
      'total', (select count(*) from public.trash_items)
             + (select count(*) from public.bookings where archived_at is not null)
    )
  );
end $$;

create or replace function public.admin_untrash(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.trash_items;
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select * into t from public.trash_items where id = p_id;

  /* مش في السلة؟ يبقى ممكن يكون حجز مؤرشف (ملغي) */
  if t.id is null then
    update public.bookings
       set status = coalesce(nullif(archived_from_status, 'cancelled'), 'received'),
           archived_at = null,
           archived_from_status = null
     where id = p_id and archived_at is not null
    returning status into v_status;

    if v_status is null then
      raise exception 'not-found';
    end if;

    return jsonb_build_object('ok', true, 'kind', 'booking', 'original_id', p_id, 'status', v_status);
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
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  delete from public.trash_items where id = p_id;
  if found then
    return jsonb_build_object('ok', true);
  end if;

  /* حجز مؤرشف: «امسح نهائي» بينقله للسلة الحقيقية بدل ما يمسح الصف على طول،
     فيفضل قابل للاسترجاع ٣٠ يوم زي أي حاجة تانية */
  if exists (select 1 from public.bookings where id = p_id and archived_at is not null) then
    perform public.admin_trash('booking', p_id);
    return jsonb_build_object('ok', true, 'moved', 'trash');
  end if;

  return jsonb_build_object('ok', true);
end $$;

-- الريل تايم: الحجوزات وسلة المحذوفات
alter table public.bookings replica identity full;
alter table public.trash_items replica identity full;

do $$
begin
  begin
    alter publication supabase_realtime add table public.bookings;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.trash_items;
  exception when duplicate_object then null;
  end;
end $$;
