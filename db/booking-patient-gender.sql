-- نوع المريض (ذكر / أنثى) على الحجز: اختياري، بيتكتب بعد إنشاء الحجز
-- بنفس طريقة السن.

alter table public.bookings add column if not exists patient_gender text;

do $$ begin
  alter table public.bookings add constraint bookings_patient_gender_chk
    check (patient_gender is null or patient_gender in ('male', 'female'));
exception when duplicate_object then null;
end $$;

create or replace function public.set_booking_gender(p_code text, p_gender text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  update public.bookings
     set patient_gender = case when p_gender in ('male', 'female') then p_gender else null end
   where code = p_code;
end $$;

grant execute on function public.set_booking_gender(text, text) to anon, authenticated;
