-- حجز من اللوحة: نوع الطلب (طارئ الآن / موعد مسبق).
-- الطارئ بيتسجل بوقت دلوقتي من غير قواعد المواعيد، والميعاد المسبق بيمشي على
-- نفس قواعد الموقع بالحرف زي الأول.

drop function if exists public.admin_create_booking(text, text, text, text, text, text, text, text, text, numeric, boolean, text);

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
  p_override_note text default null,
  p_request_type text default 'urgent'
) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_type text := case when p_request_type = 'scheduled' then 'scheduled' else 'urgent' end;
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

  -- الطريق العادي (موعد مسبق): نفس قواعد الموقع بالحرف.
  if v_type = 'scheduled' and not coalesce(p_override, false) then
    v_code := public.create_booking(
      v_name, v_phone, p_service, v_type, p_duration, null,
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

  -- الطارئ (أو تجاوز الأدمن): تسجيل مباشر بوقت دلوقتي.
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
    v_name, v_phone, p_service, v_type, p_duration, nullif(btrim(coalesce(p_address, '')), ''),
    nullif(btrim(coalesce(p_date, '')), ''), nullif(btrim(coalesce(p_time, '')), ''),
    nullif(btrim(coalesce(p_notes, '')), ''), v_status, 'admin', true,
    nullif(btrim(coalesce(p_override_note, '')), ''), v_price, v_discount)
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id, 'code', v_row.code, 'status', v_row.status,
    'price', v_row.price, 'discount', v_row.discount, 'overridden', true);
end $$;

grant execute on function public.admin_create_booking(text, text, text, text, text, text, text, text, text, numeric, boolean, text, text) to authenticated;
