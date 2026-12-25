-- تغيير حالة الحجز لـ«ملغي» = أرشفة تلقائية: الصف بيفضل في الجدول بكل بياناته،
-- بيختفي من قايمة الحجوزات والعدّادات، وبيظهر في «المحذوفات» ومنها يترجع.

alter table public.bookings add column if not exists archived_at timestamptz;
alter table public.bookings add column if not exists archived_from_status text;

create index if not exists bookings_archived_at_idx on public.bookings (archived_at);

create or replace function public.bookings_archive_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    new.archived_at := coalesce(new.archived_at, now());
    new.archived_from_status := coalesce(nullif(old.status, 'cancelled'), 'received');
  elsif new.status is distinct from 'cancelled' and new.archived_at is not null then
    new.archived_at := null;
    new.archived_from_status := null;
  end if;
  return new;
end $$;

drop trigger if exists bookings_archive_on_cancel on public.bookings;
create trigger bookings_archive_on_cancel
  before update of status on public.bookings
  for each row execute function public.bookings_archive_on_cancel();

-- الحجوزات الملغية القديمة (لو موجودة) تتأرشف هي كمان بنفس القاعدة
update public.bookings
   set archived_at = coalesce(cancelled_at, updated_at, now()),
       archived_from_status = 'received'
 where status = 'cancelled' and archived_at is null;
