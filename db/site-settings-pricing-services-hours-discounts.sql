-- ١) الأسعار  ٢) حالة الخدمات  ٣) مواعيد لكل يوم  ٦) أكواد الخصم

-- ============================================================ ١) الأسعار
create or replace function public.public_service_prices()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'service', service, 'duration', duration, 'price', price) order by service, duration), '[]'::jsonb)
    from public.service_prices;
$$;
grant execute on function public.public_service_prices() to anon, authenticated;

create or replace function public.admin_prices_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'urgent_fee_pct', public.setting_num('urgent_fee_pct', 50),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
               'service', service, 'duration', duration, 'price', price) order by service, duration)
        from public.service_prices), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_prices_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  item jsonb;
  v_price numeric;
  v_n int;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if p ? 'urgent_fee_pct' then
    v_n := greatest(0, least(200, coalesce((p->>'urgent_fee_pct')::numeric, 50)))::int;
    perform public.admin_setting_put('urgent_fee_pct', v_n::text);
  end if;

  if p ? 'rows' then
    for item in select * from jsonb_array_elements(p->'rows') loop
      v_price := (item->>'price')::numeric;
      if v_price is null or v_price < 0 or v_price > 1000000 then
        raise exception 'bad-price';
      end if;

      update public.service_prices
         set price = v_price, updated_at = now()
       where service = item->>'service'
         and duration = item->>'duration';

      if not found then
        insert into public.service_prices (service, duration, price)
        values (item->>'service', item->>'duration', v_price);
      end if;
    end loop;
  end if;

  return public.admin_prices_get();
end;
$$;

grant execute on function public.admin_prices_get() to authenticated;
grant execute on function public.admin_prices_save(jsonb) to authenticated;

-- ============================================================ ٢) حالة الخدمات
create or replace function public.public_service_status()
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'soon', to_jsonb(string_to_array(
      coalesce(nullif(public.setting_text('services_soon', ''), ''), 'respiratory-therapy-and-oxygen,newborn-care'), ',')));
$$;
grant execute on function public.public_service_status() to anon, authenticated;

-- ============================================================ ٣) مواعيد لكل يوم
create or replace function public.booking_day_info(p_date text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_date date;
  v_days text := public.setting_text('booking_work_days', '0,1,2,3,4,5,6');
  v_cap int := public.setting_num('booking_capacity', 0)::int;
  v_horizon int := public.setting_num('booking_horizon_days', 30)::int;
  v_taken int := 0;
  v_open text := public.setting_text('booking_open', '09:00');
  v_close text := public.setting_text('booking_close', '22:00');
  v_by_day jsonb;
  v_dow text;
begin
  if coalesce(p_date, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad-date', 'taken', 0,
                              'capacity', v_cap, 'remaining', null,
                              'open', v_open, 'close', v_close);
  end if;

  v_date := p_date::date;
  v_dow := extract(dow from v_date)::int::text;

  begin
    v_by_day := nullif(public.setting_text('booking_hours_by_day', ''), '')::jsonb;
  exception when others then
    v_by_day := null;
  end;

  if v_by_day is not null and v_by_day ? v_dow then
    v_open := coalesce(v_by_day -> v_dow ->> 0, v_open);
    v_close := coalesce(v_by_day -> v_dow ->> 1, v_close);
  end if;

  if v_date < v_today then
    return jsonb_build_object('ok', false, 'reason', 'past', 'taken', 0,
                              'capacity', v_cap, 'remaining', 0, 'open', v_open, 'close', v_close);
  end if;

  if v_horizon > 0 and v_date > v_today + v_horizon then
    return jsonb_build_object('ok', false, 'reason', 'too-far', 'taken', 0,
                              'capacity', v_cap, 'remaining', null, 'open', v_open, 'close', v_close);
  end if;

  if not (v_dow = any (string_to_array(v_days, ','))) then
    return jsonb_build_object('ok', false, 'reason', 'closed-day', 'taken', 0,
                              'capacity', v_cap, 'remaining', null, 'open', v_open, 'close', v_close);
  end if;

  select count(*) into v_taken
    from public.bookings
   where scheduled_date = p_date
     and coalesce(status, '') <> 'cancelled';

  if v_cap > 0 and v_taken >= v_cap then
    return jsonb_build_object('ok', false, 'reason', 'full', 'taken', v_taken,
                              'capacity', v_cap, 'remaining', 0, 'open', v_open, 'close', v_close);
  end if;

  return jsonb_build_object('ok', true, 'reason', null, 'taken', v_taken,
                            'capacity', v_cap,
                            'remaining', case when v_cap > 0 then v_cap - v_taken else null end,
                            'open', v_open, 'close', v_close);
end;
$$;

grant execute on function public.booking_day_info(text) to anon, authenticated;

-- ============================================================ ٦) أكواد الخصم
create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null default 'percent',
  value numeric not null default 0,
  expires_at timestamptz,
  max_uses integer,
  uses integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.discount_codes enable row level security;

drop policy if exists admins_all_discounts on public.discount_codes;
create policy admins_all_discounts on public.discount_codes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.check_discount(p_code text, p_amount numeric)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  d public.discount_codes;
  v_amount numeric := greatest(0, coalesce(p_amount, 0));
  v_discount numeric;
begin
  select * into d from public.discount_codes
   where upper(code) = upper(btrim(coalesce(p_code, ''))) limit 1;

  if d.id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if not d.active then
    return jsonb_build_object('ok', false, 'reason', 'inactive');
  end if;
  if d.expires_at is not null and d.expires_at < now() then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if d.max_uses is not null and d.uses >= d.max_uses then
    return jsonb_build_object('ok', false, 'reason', 'used-up');
  end if;

  v_discount := case when d.kind = 'percent'
                     then round(v_amount * least(greatest(d.value, 0), 100) / 100)
                     else least(greatest(d.value, 0), v_amount) end;

  return jsonb_build_object('ok', true, 'kind', d.kind, 'value', d.value,
                            'discount', v_discount, 'total', greatest(v_amount - v_discount, 0));
end;
$$;
grant execute on function public.check_discount(text, numeric) to anon, authenticated;

create or replace function public.admin_discounts_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', id, 'code', code, 'kind', kind, 'value', value,
             'expires_at', expires_at, 'max_uses', max_uses, 'uses', uses,
             'active', active) order by created_at desc)
      from public.discount_codes), '[]'::jsonb);
end;
$$;

create or replace function public.admin_discount_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_code text := upper(btrim(coalesce(p->>'code', '')));
  v_kind text := coalesce(nullif(p->>'kind', ''), 'percent');
  v_value numeric := coalesce((p->>'value')::numeric, 0);
  v_id uuid := nullif(p->>'id', '')::uuid;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if v_code !~ '^[A-Z0-9_-]{2,24}$' then
    raise exception 'bad-code';
  end if;
  if v_kind not in ('percent', 'amount') then
    raise exception 'bad-kind';
  end if;
  if v_value <= 0 or (v_kind = 'percent' and v_value > 100) or (v_kind = 'amount' and v_value > 100000) then
    raise exception 'bad-value';
  end if;

  if v_id is null then
    insert into public.discount_codes (code, kind, value, expires_at, max_uses, active)
    values (v_code, v_kind, v_value,
            nullif(p->>'expires_at', '')::timestamptz,
            nullif(p->>'max_uses', '')::int,
            coalesce((p->>'active')::boolean, true));
  else
    update public.discount_codes
       set code = v_code,
           kind = v_kind,
           value = v_value,
           expires_at = nullif(p->>'expires_at', '')::timestamptz,
           max_uses = nullif(p->>'max_uses', '')::int,
           active = coalesce((p->>'active')::boolean, active)
     where id = v_id;
  end if;

  return public.admin_discounts_get();
exception when unique_violation then
  raise exception 'code-exists';
end;
$$;

create or replace function public.admin_discount_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;
  delete from public.discount_codes where id = p_id;
  return public.admin_discounts_get();
end;
$$;

grant execute on function public.admin_discounts_get() to authenticated;
grant execute on function public.admin_discount_save(jsonb) to authenticated;
grant execute on function public.admin_discount_delete(uuid) to authenticated;

-- ============================================================ create_booking
drop function if exists public.create_booking(text,text,text,text,text,text,text,double precision,double precision,text,text,text,jsonb);

create or replace function public.create_booking(
  p_name text, p_phone text, p_service text, p_request_type text, p_duration text,
  p_nurse text, p_address text, p_lat double precision, p_lng double precision,
  p_date text, p_time text, p_notes text, p_documents jsonb default '[]'::jsonb,
  p_discount_code text default null)
returns text language plpgsql security definer set search_path to 'public' as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_date date;
  v_days text := public.setting_text('booking_work_days', '0,1,2,3,4,5,6');
  v_open text := public.setting_text('booking_open', '09:00');
  v_close text := public.setting_text('booking_close', '22:00');
  v_by_day jsonb;
  v_cap int := public.setting_num('booking_capacity', 0)::int;
  v_horizon int := public.setting_num('booking_horizon_days', 30)::int;
  v_notice int := public.setting_num('booking_min_notice_hours', 0)::int;
  v_taken int;
  v_clock text;
  v_when timestamptz;
  v_dow text;
  v_price numeric;
  v_discount numeric := 0;
  v_urgent numeric := 0;
  v_code text;
  v_dc public.discount_codes;
  v_status text := case when public.setting_bool('booking_auto_confirm', false)
                        then 'confirmed' else 'received' end;
begin
  select sp.price into v_price
    from public.service_prices sp
   where sp.service = p_service and sp.duration = p_duration
   limit 1;

  if coalesce(p_date, '') ~ '^\d{4}-\d{2}-\d{2}$' then
    v_date := p_date::date;
    v_dow := extract(dow from v_date)::int::text;

    if v_date < v_today then
      raise exception 'booking-past';
    end if;

    if v_horizon > 0 and v_date > v_today + v_horizon then
      raise exception 'booking-too-far';
    end if;

    if not (v_dow = any (string_to_array(v_days, ','))) then
      raise exception 'booking-closed-day';
    end if;

    begin
      v_by_day := nullif(public.setting_text('booking_hours_by_day', ''), '')::jsonb;
    exception when others then
      v_by_day := null;
    end;

    if v_by_day is not null and v_by_day ? v_dow then
      v_open := coalesce(v_by_day -> v_dow ->> 0, v_open);
      v_close := coalesce(v_by_day -> v_dow ->> 1, v_close);
    end if;

    v_clock := substring(coalesce(p_time, '') from '(\d{1,2}:\d{2})');
    if v_clock is not null
       and (v_clock::time < v_open::time or v_clock::time > v_close::time) then
      raise exception 'booking-closed-hours';
    end if;

    if v_notice > 0 then
      begin
        v_when := ((p_date || ' ' || coalesce(v_clock, '00:00'))::timestamp) at time zone 'Africa/Cairo';
      exception when others then
        v_when := null;
      end;
      if v_when is not null and v_when - now() < make_interval(hours => v_notice) then
        raise exception 'booking-too-soon';
      end if;
    end if;

    if v_cap > 0 then
      select count(*) into v_taken
        from public.bookings
       where scheduled_date = p_date
         and coalesce(status, '') <> 'cancelled';
      if v_taken >= v_cap then
        raise exception 'booking-full';
      end if;
    end if;
  end if;

  /* كود الخصم: بيتحقق مرة واحدة هنا، والاستخدام بيتحسب في نفس اللحظة */
  if nullif(btrim(coalesce(p_discount_code, '')), '') is not null then
    select * into v_dc from public.discount_codes
     where upper(code) = upper(btrim(p_discount_code)) limit 1 for update;

    if v_dc.id is null then raise exception 'discount-invalid'; end if;
    if not v_dc.active then raise exception 'discount-inactive'; end if;
    if v_dc.expires_at is not null and v_dc.expires_at < now() then raise exception 'discount-expired'; end if;
    if v_dc.max_uses is not null and v_dc.uses >= v_dc.max_uses then raise exception 'discount-used-up'; end if;

    if v_price is not null then
      v_discount := case when v_dc.kind = 'percent'
                         then round(v_price * least(greatest(v_dc.value, 0), 100) / 100)
                         else least(greatest(v_dc.value, 0), v_price) end;
    end if;

    update public.discount_codes set uses = uses + 1 where id = v_dc.id;
  end if;

  if lower(coalesce(p_request_type, '')) = 'urgent' then
    v_urgent := round(coalesce(v_price, 0) * public.setting_num('urgent_fee_pct', 50) / 100);
  end if;

  insert into public.bookings
    (name, phone, service, request_type, duration, nurse, address, lat, lng,
     scheduled_date, scheduled_time, notes, user_id, documents,
     price, urgent_fee, discount, source, payment_method, status)
  values (p_name, p_phone, p_service, p_request_type, p_duration, p_nurse, p_address,
          p_lat, p_lng, p_date, p_time, p_notes, auth.uid(),
          coalesce(p_documents, '[]'::jsonb),
          v_price, v_urgent, v_discount,
          'website',
          case
            when p_notes ilike '%الدفع: كاش%' then 'cash'
            when p_notes ilike '%الدفع: محفظة%' then 'wallet'
            else null
          end,
          v_status)
  returning code into v_code;

  return v_code;
end;
$$;

-- ============================================================ إعدادات إضافية: مواعيد لكل يوم + حالة الخدمات
create or replace function public.admin_booking_hours_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_by_day jsonb;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  begin
    v_by_day := nullif(public.setting_text('booking_hours_by_day', ''), '')::jsonb;
  exception when others then
    v_by_day := null;
  end;

  return jsonb_build_object(
    'open', public.setting_text('booking_open', '09:00'),
    'close', public.setting_text('booking_close', '22:00'),
    'by_day', v_by_day
  );
end;
$$;

create or replace function public.admin_booking_hours_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_day text;
  v_open text;
  v_close text;
  v_out jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if coalesce((p->>'same_for_all')::boolean, true) then
    perform public.admin_setting_put('booking_hours_by_day', '');
    return public.admin_booking_hours_get();
  end if;

  for v_day in select jsonb_object_keys(coalesce(p->'by_day', '{}'::jsonb)) loop
    if v_day !~ '^[0-6]$' then
      raise exception 'bad-day';
    end if;

    v_open := coalesce(p->'by_day'->v_day->>0, '');
    v_close := coalesce(p->'by_day'->v_day->>1, '');

    if v_open !~ '^\d{2}:\d{2}$' or v_close !~ '^\d{2}:\d{2}$' then
      raise exception 'bad-hours';
    end if;
    if v_open::time >= v_close::time then
      raise exception 'bad-hours';
    end if;

    v_out := v_out || jsonb_build_object(v_day, jsonb_build_array(v_open, v_close));
  end loop;

  perform public.admin_setting_put('booking_hours_by_day', v_out::text);
  return public.admin_booking_hours_get();
end;
$$;

create or replace function public.admin_services_status_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_soon text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  v_soon := coalesce(nullif(public.setting_text('services_soon', ''), ''),
                     'respiratory-therapy-and-oxygen,newborn-care');

  return jsonb_build_object('soon', to_jsonb(string_to_array(v_soon, ',')));
end;
$$;

create or replace function public.admin_services_status_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_soon text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  select coalesce(string_agg(slug, ',' order by slug), '') into v_soon
    from jsonb_array_elements_text(coalesce(p->'soon', '[]'::jsonb)) as slug
   where slug ~ '^[a-z0-9-]{2,60}$';

  perform public.admin_setting_put('services_soon', coalesce(v_soon, ''));
  return public.admin_services_status_get();
end;
$$;

grant execute on function public.admin_booking_hours_get() to authenticated;
grant execute on function public.admin_booking_hours_save(jsonb) to authenticated;
grant execute on function public.admin_services_status_get() to authenticated;
grant execute on function public.admin_services_status_save(jsonb) to authenticated;
