-- صور الفريق وشهاداته: باكت عام للقراءة (الصور بتظهر على صفحة الفريق)،
-- والكتابة للأدمن بس. الحد ٥ ميجا، صور أو PDF.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team', 'team', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists "team public read" on storage.objects;
create policy "team public read" on storage.objects
  for select to public using (bucket_id = 'team');

drop policy if exists "team admin write" on storage.objects;
create policy "team admin write" on storage.objects
  for insert to authenticated with check (bucket_id = 'team' and public.is_admin());

drop policy if exists "team admin update" on storage.objects;
create policy "team admin update" on storage.objects
  for update to authenticated using (bucket_id = 'team' and public.is_admin());

drop policy if exists "team admin delete" on storage.objects;
create policy "team admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'team' and public.is_admin());

-- ---------------------------------------------------------------- الشهادات
alter table public.nurses add column if not exists certificates jsonb not null default '[]'::jsonb;

create or replace function public.admin_nurse_save(
  p_id uuid default null,
  p_name text default null,
  p_photo_url text default null,
  p_credentials text default null,
  p_experience_years integer default null,
  p_bio text default null,
  p_active boolean default true,
  p_sort_order integer default 100,
  p_phone text default null,
  p_certificates jsonb default null
) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_row public.nurses;
  v_certs jsonb;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'name-required';
  end if;

  /* الشهادات: اسم + مسار الملف بس، وأي حاجة تانية بتتشال */
  if p_certificates is not null and jsonb_typeof(p_certificates) = 'array' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'title', left(btrim(coalesce(c->>'title', '')), 120),
             'path', left(btrim(coalesce(c->>'path', '')), 300),
             'type', case when (c->>'type') = 'pdf' then 'pdf' else 'image' end)
           order by ord), '[]'::jsonb)
      into v_certs
      from jsonb_array_elements(p_certificates) with ordinality as t(c, ord)
     where btrim(coalesce(c->>'title', '')) <> '' or btrim(coalesce(c->>'path', '')) <> '';
  end if;

  if p_id is null then
    insert into public.nurses (name, phone, photo_url, credentials, experience_years, bio, active, sort_order, is_example, certificates)
    values (btrim(p_name), nullif(btrim(coalesce(p_phone, '')), ''), nullif(btrim(coalesce(p_photo_url, '')), ''),
            nullif(btrim(coalesce(p_credentials, '')), ''), p_experience_years,
            nullif(btrim(coalesce(p_bio, '')), ''), coalesce(p_active, true), coalesce(p_sort_order, 100), false,
            coalesce(v_certs, '[]'::jsonb))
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
           certificates = coalesce(v_certs, public.nurses.certificates),
           updated_at = now()
     where id = p_id
    returning * into v_row;
  end if;

  if v_row.id is null then
    raise exception 'nurse-not-found';
  end if;

  return jsonb_build_object('id', v_row.id, 'name', v_row.name, 'active', v_row.active);
end $$;

grant execute on function public.admin_nurse_save(uuid, text, text, text, integer, text, boolean, integer, text, jsonb) to authenticated;

create or replace function public.public_team()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'name', n.name, 'photo_url', n.photo_url,
      'credentials', n.credentials, 'experience_years', n.experience_years,
      'bio', n.bio, 'certificates', coalesce(n.certificates, '[]'::jsonb)) order by n.sort_order, n.name)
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
      'is_example', n.is_example, 'updated_at', n.updated_at,
      'certificates', coalesce(n.certificates, '[]'::jsonb))
      order by coalesce(n.is_example, false), n.sort_order, n.name)
      from public.nurses n
  ), '[]'::jsonb);
end $$;

grant execute on function public.admin_nurses_list() to authenticated;
