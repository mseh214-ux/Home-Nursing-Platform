-- ١ — إنشاء حجز من اللوحة، و٦ — حسابات العملاء.
-- كل حاجة هنا مقفولة على الأدمن بـ is_admin()، ما عدا my_account_status
-- اللي بيقوله للمستخدم نفسه إذا كان حسابه موقوف.

-- ---------------------------------------------------------------- حجز من اللوحة
alter table public.bookings add column if not exists created_by_admin boolean not null default false;
alter table public.bookings add column if not exists override_note text;

create or replace function public.admin_create_booking(
  p_name text,
  p_phone text,
  p_service text,
  p_duration text,
  p_date text,
  p_time text,
  p_address text,
  p_notes text,
  p_discount_code text default null,
  p_price numeric default null,
  p_override boolean default false,
  p_override_note text default null
) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_code text;
  v_row public.bookings;
  v_price numeric;
  v_discount numeric := 0;
  v_dc public.discount_codes;
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if v_name = '' then
    raise exception 'name-required';
  end if;
  if length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 8 then
    raise exception 'phone-required';
  end if;

  v_status := case when public.setting_bool('booking_auto_confirm', false)
                   then 'confirmed' else 'received' end;

  -- الطريق العادي: نفس قواعد الموقع بالحرف. لو الحجز بره القواعد بيرجع خطأ
  -- مفهوم للوحة، واللوحة بتسأل الأدمن إذا كان عايز يتجاوز.
  if not coalesce(p_override, false) then
    v_code := public.create_booking(
      v_name, v_phone, p_service, 'booking', p_duration, null,
      p_address, null, null, p_date, p_time, p_notes, '[]'::jsonb, p_discount_code);

    update public.bookings b
       set source = 'admin',
           created_by_admin = true,
           override_note = null,
           price = coalesce(p_price, b.price)
     where b.code = v_code
    returning * into v_row;

    return jsonb_build_object(
      'id', v_row.id, 'code', v_row.code, 'status', v_row.status,
      'price', v_row.price, 'discount', v_row.discount, 'overridden', false);
  end if;

  -- طريق التجاوز: الأدمن بياخد حجز على التليفون بره ساعات العمل أو القدرة أو
  -- الميعاد. السبب بيتخزن مع الحجز عشان يبان بعدين إنه كان قرار مقصود.
  select sp.price into v_price
    from public.service_prices sp
   where sp.service = p_service and sp.duration = p_duration
   limit 1;
  v_price := coalesce(p_price, v_price, 0);

  if nullif(btrim(coalesce(p_discount_code, '')), '') is not null then
    select * into v_dc from public.discount_codes
     where upper(code) = upper(btrim(p_discount_code)) limit 1 for update;

    if v_dc.id is null then raise exception 'discount-invalid'; end if;
    if not v_dc.active then raise exception 'discount-inactive'; end if;
    if v_dc.expires_at is not null and v_dc.expires_at < now() then raise exception 'discount-expired'; end if;
    if v_dc.max_uses is not null and v_dc.uses >= v_dc.max_uses then raise exception 'discount-used-up'; end if;

    v_discount := case when v_dc.kind = 'percent'
                       then round(v_price * least(greatest(v_dc.value, 0), 100) / 100)
                       else least(greatest(v_dc.value, 0), v_price) end;

    update public.discount_codes set uses = uses + 1 where id = v_dc.id;
  end if;

  insert into public.bookings (
    name, phone, service, request_type, duration, address, scheduled_date,
    scheduled_time, notes, status, source, created_by_admin, override_note,
    price, discount)
  values (
    v_name, v_phone, p_service, 'booking', p_duration, nullif(btrim(coalesce(p_address, '')), ''),
    nullif(btrim(coalesce(p_date, '')), ''), nullif(btrim(coalesce(p_time, '')), ''),
    nullif(btrim(coalesce(p_notes, '')), ''), v_status, 'admin', true,
    nullif(btrim(coalesce(p_override_note, '')), ''), v_price, v_discount)
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id, 'code', v_row.code, 'status', v_row.status,
    'price', v_row.price, 'discount', v_row.discount, 'overridden', true);
end $$;

grant execute on function public.admin_create_booking(text, text, text, text, text, text, text, text, text, numeric, boolean, text) to authenticated;

-- ---------------------------------------------------------------- حسابات العملاء
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists status_reason text;
alter table public.profiles add column if not exists status_at timestamptz;
alter table public.profiles add column if not exists status_by text;

do $$ begin
  alter table public.profiles add constraint profiles_status_chk
    check (status in ('active', 'stopped'));
exception when duplicate_object then null;
end $$;

create or replace function public.admin_accounts_list(p_search text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_q text := '%' || btrim(coalesce(p_search, '')) || '%';
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return coalesce((
    select jsonb_agg(row order by row->>'created_at' desc)
      from (
        select jsonb_build_object(
          'id', u.id,
          'name', coalesce(nullif(p.full_name, ''), u.raw_user_meta_data->>'full_name', ''),
          'phone', coalesce(nullif(p.phone, ''), u.raw_user_meta_data->>'phone', ''),
          'email', coalesce(nullif(p.email, ''), u.email, ''),
          'created_at', u.created_at,
          'last_sign_in_at', u.last_sign_in_at,
          'confirmed', u.email_confirmed_at is not null,
          'status', coalesce(p.status, 'active'),
          'status_reason', p.status_reason,
          'status_at', p.status_at,
          'governorate', p.governorate,
          'area', p.area,
          'bookings', (
            select count(*) from public.bookings b
             where b.user_id = u.id
                or (b.user_id is null and b.phone = coalesce(nullif(p.phone, ''), u.raw_user_meta_data->>'phone', ''))
          ),
          'last_booking_at', (
            select max(b.created_at) from public.bookings b where b.user_id = u.id
          )
        ) as row
        from auth.users u
        left join public.profiles p on p.id = u.id
        where btrim(coalesce(p_search, '')) = ''
           or coalesce(p.full_name, '') ilike v_q
           or coalesce(p.phone, '') ilike v_q
           or coalesce(u.email, '') ilike v_q
           or coalesce(u.raw_user_meta_data->>'phone', '') ilike v_q
      ) t
  ), '[]'::jsonb);
end $$;

grant execute on function public.admin_accounts_list(text) to authenticated;

create or replace function public.admin_account_detail(p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_out jsonb;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select jsonb_build_object(
    'id', u.id,
    'name', coalesce(nullif(p.full_name, ''), u.raw_user_meta_data->>'full_name', ''),
    'phone', coalesce(nullif(p.phone, ''), u.raw_user_meta_data->>'phone', ''),
    'email', coalesce(nullif(p.email, ''), u.email, ''),
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'confirmed', u.email_confirmed_at is not null,
    'status', coalesce(p.status, 'active'),
    'status_reason', p.status_reason,
    'status_at', p.status_at,
    'status_by', p.status_by,
    'governorate', p.governorate,
    'area', p.area,
    'address', p.address,
    'birth_date', p.birth_date,
    'gender', p.gender,
    'emergency_phone', p.emergency_phone,
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'code', b.code, 'service', b.service, 'duration', b.duration,
        'scheduled_date', b.scheduled_date, 'scheduled_time', b.scheduled_time,
        'status', b.status, 'created_at', b.created_at, 'price', b.price)
        order by b.created_at desc)
        from public.bookings b
       where b.user_id = u.id
          or (b.user_id is null and b.phone = coalesce(nullif(p.phone, ''), u.raw_user_meta_data->>'phone', ''))
    ), '[]'::jsonb)
  ) into v_out
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = p_id;

  if v_out is null then
    raise exception 'account-not-found';
  end if;

  return v_out;
end $$;

grant execute on function public.admin_account_detail(uuid) to authenticated;

create or replace function public.admin_account_set_status(p_id uuid, p_status text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_email text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if v_status not in ('active', 'stopped') then
    raise exception 'bad-status';
  end if;

  select email into v_email from auth.users where id = p_id;
  if v_email is null then
    raise exception 'account-not-found';
  end if;

  insert into public.profiles (id, status, status_reason, status_at, status_by, updated_at)
  values (p_id, v_status,
          case when v_status = 'stopped' then nullif(btrim(coalesce(p_reason, '')), '') else null end,
          now(), auth.jwt() ->> 'email', now())
  on conflict (id) do update
    set status = v_status,
        status_reason = case when v_status = 'stopped' then nullif(btrim(coalesce(p_reason, '')), '') else null end,
        status_at = now(),
        status_by = auth.jwt() ->> 'email',
        updated_at = now();

  return jsonb_build_object('id', p_id, 'status', v_status);
end $$;

grant execute on function public.admin_account_set_status(uuid, text, text) to authenticated;

-- المستخدم نفسه بيسأل عن حالة حسابه، عشان الموقع يوقفه على طول لو موقوف
create or replace function public.my_account_status()
returns text language plpgsql security definer set search_path to 'public' as $$
declare
  v text;
begin
  if auth.uid() is null then
    return 'guest';
  end if;
  select coalesce(status, 'active') into v from public.profiles where id = auth.uid();
  return coalesce(v, 'active');
end $$;

grant execute on function public.my_account_status() to authenticated, anon;
