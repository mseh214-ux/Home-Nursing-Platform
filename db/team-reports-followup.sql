-- ٤ — صفحة الفريق (بيانات الممرضين)، ٥ — تقرير المناطق والخدمات،
-- ٦ — متابعة بعد الزيارة. كل حاجة مقفولة على الأدمن ما عدا قراءة الفريق
-- المنشور، وكلها بترجع بيانات حقيقية من الحجوزات.

-- ---------------------------------------------------------------- ٤: الفريق
alter table public.nurses add column if not exists photo_url text;
alter table public.nurses add column if not exists credentials text;
alter table public.nurses add column if not exists experience_years integer;
alter table public.nurses add column if not exists bio text;
alter table public.nurses add column if not exists sort_order integer not null default 100;
alter table public.nurses add column if not exists is_example boolean not null default false;
alter table public.nurses add column if not exists updated_at timestamptz not null default now();

alter table public.nurses enable row level security;

-- الصفحة العامة بتقرا المنشور بس: نشط ومش مثال
create or replace function public.public_team()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'name', n.name, 'photo_url', n.photo_url,
      'credentials', n.credentials, 'experience_years', n.experience_years,
      'bio', n.bio) order by n.sort_order, n.name)
      from public.nurses n
     where n.active and not coalesce(n.is_example, false)
  ), '[]'::jsonb);
end $$;

grant execute on function public.public_team() to anon, authenticated;

create or replace function public.admin_nurses_list()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'name', n.name, 'phone', n.phone, 'photo_url', n.photo_url,
      'credentials', n.credentials, 'experience_years', n.experience_years,
      'bio', n.bio, 'active', n.active, 'sort_order', n.sort_order,
      'is_example', n.is_example, 'updated_at', n.updated_at)
      order by coalesce(n.is_example, false), n.sort_order, n.name)
      from public.nurses n
  ), '[]'::jsonb);
end $$;

grant execute on function public.admin_nurses_list() to authenticated;

create or replace function public.admin_nurse_save(
  p_id uuid default null,
  p_name text default null,
  p_photo_url text default null,
  p_credentials text default null,
  p_experience_years integer default null,
  p_bio text default null,
  p_active boolean default true,
  p_sort_order integer default 100,
  p_phone text default null
) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_row public.nurses;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'name-required';
  end if;

  if p_id is null then
    insert into public.nurses (name, phone, photo_url, credentials, experience_years, bio, active, sort_order, is_example)
    values (btrim(p_name), nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_photo_url, '')), ''),
            nullif(btrim(coalesce(p_credentials, '')), ''), p_experience_years,
            nullif(btrim(coalesce(p_bio, '')), ''), coalesce(p_active, true), coalesce(p_sort_order, 100), false)
    returning * into v_row;
  else
    update public.nurses
       set name = btrim(p_name),
           phone = nullif(btrim(coalesce(p_phone, '')), ''),
           photo_url = nullif(btrim(coalesce(p_photo_url, '')), ''),
           credentials = nullif(btrim(coalesce(p_credentials, '')), ''),
           experience_years = p_experience_years,
           bio = nullif(btrim(coalesce(p_bio, '')), ''),
           active = coalesce(p_active, true),
           sort_order = coalesce(p_sort_order, 100),
           updated_at = now()
     where id = p_id
    returning * into v_row;
  end if;

  if v_row.id is null then
    raise exception 'nurse-not-found';
  end if;

  return jsonb_build_object('id', v_row.id, 'name', v_row.name, 'active', v_row.active);
end $$;

grant execute on function public.admin_nurse_save(uuid, text, text, text, integer, text, boolean, integer, text) to authenticated;

create or replace function public.admin_nurse_delete(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;
  delete from public.nurses where id = p_id;
end $$;

grant execute on function public.admin_nurse_delete(uuid) to authenticated;

-- صف مثال واحد بس، مش نشط، عشان الصفحة العامة تفضل نضيفة لحد ما يحط فريقه
insert into public.nurses (name, credentials, experience_years, bio, active, sort_order, is_example)
select 'مثال — ممرضة تمريض منزلي', 'بكالوريوس تمريض · ترخيص نقابة التمريض · دورة إنعاش قلبي', 5,
       'ده مثال عشان تشوف شكل الكارت على الصفحة. عدّله ببيانات حقيقية أو امسحه.', false, 999, true
where not exists (select 1 from public.nurses);

-- ---------------------------------------------------------------- ٥: التقرير
alter table public.bookings add column if not exists area text;

create or replace function public.admin_report_areas_services(p_from date default null, p_to date default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  with base as (
    select b.service,
           coalesce(nullif(btrim(b.area), ''), nullif(btrim(p.area), '')) as area_label,
           coalesce(b.price, 0) - coalesce(b.discount, 0) as net,
           b.price
      from public.bookings b
      left join public.profiles p on p.id = b.user_id
     where coalesce(b.status, '') <> 'cancelled'
       and (p_from is null or (b.scheduled_date ~ '^\d{4}-\d{2}-\d{2}$' and b.scheduled_date::date >= p_from))
       and (p_to is null or (b.scheduled_date ~ '^\d{4}-\d{2}-\d{2}$' and b.scheduled_date::date <= p_to))
  ),
  areas as (
    select coalesce(area_label, 'غير محدد') as label, count(*) as bookings, coalesce(sum(net), 0) as revenue
      from base group by 1
  ),
  services as (
    select coalesce(nullif(btrim(service), ''), 'غير محدد') as label, count(*) as bookings, coalesce(sum(net), 0) as revenue
      from base group by 1
  )
  select jsonb_build_object(
    'bookings', (select count(*) from base),
    'revenue', (select coalesce(sum(net), 0) from base),
    'missing_area', (select count(*) from base where area_label is null),
    'missing_price', (select count(*) from base where price is null),
    'areas', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'bookings', bookings, 'revenue', revenue)
                       order by bookings desc, revenue desc), '[]'::jsonb) from areas),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'bookings', bookings, 'revenue', revenue)
                          order by bookings desc, revenue desc), '[]'::jsonb) from services)
  ) into v;

  return v;
end $$;

grant execute on function public.admin_report_areas_services(date, date) to authenticated;

-- ---------------------------------------------------------------- ٦: المتابعة
alter table public.bookings add column if not exists followup_sent_at timestamptz;
alter table public.bookings add column if not exists followup_sent_by text;

create or replace function public.admin_set_followup_auto(p_on boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;
  perform public.admin_setting_put('followup_auto', case when coalesce(p_on, false) then '1' else '0' end);
  return public.admin_settings_get();
end $$;

grant execute on function public.admin_set_followup_auto(boolean) to authenticated;

-- قايمة المتابعة: الزيارات اللي خلصت ومحدش طلب رأيها
create or replace function public.admin_followups_get()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_auto boolean := public.setting_bool('followup_auto', false);
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'auto', v_auto,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'code', b.code, 'name', b.name, 'phone', b.phone,
        'service', b.service, 'scheduled_date', b.scheduled_date,
        'scheduled_time', b.scheduled_time, 'status', b.status,
        'completed_at', b.completed_at, 'followup_sent_at', b.followup_sent_at)
        order by b.completed_at desc nulls last, b.created_at desc)
        from public.bookings b
       where b.status = 'done'
         and b.followup_sent_at is null
    ), '[]'::jsonb),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'code', b.code, 'name', b.name,
        'followup_sent_at', b.followup_sent_at)
        order by b.followup_sent_at desc)
        from public.bookings b
       where b.followup_sent_at is not null
       limit 30
    ), '[]'::jsonb)
  );
end $$;

grant execute on function public.admin_followups_get() to authenticated;

create or replace function public.admin_followup_mark(p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_row public.bookings;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  update public.bookings
     set followup_sent_at = now(),
         followup_sent_by = auth.jwt() ->> 'email'
   where id = p_id and followup_sent_at is null
  returning * into v_row;

  return jsonb_build_object('id', p_id, 'sent', v_row.id is not null);
end $$;

grant execute on function public.admin_followup_mark(uuid) to authenticated;
