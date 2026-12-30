-- لوحة حساب العميل: الجداول الجديدة اللي بتحتاجها الأقسام
-- (أفراد الأسرة، العناوين المحفوظة، المفضلة، سجل الأنشطة).
-- كل جدول مقفول على صاحبه بـ RLS: الحساب بيقرأ ويكتب صفوفه هو بس.

create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  relation text,
  gender text,
  birth_date date,
  phone text,
  blood_type text,
  allergies text,
  conditions text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists family_members_owner_idx
  on public.family_members (owner_id, created_at);

create table if not exists public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  label text,
  governorate text,
  area text,
  address text not null,
  landmark text,
  phone text,
  lat double precision,
  lon double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_addresses_owner_idx
  on public.saved_addresses (owner_id, created_at);

create table if not exists public.account_favorites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  service_key text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, service_key)
);

create index if not exists account_favorites_owner_idx
  on public.account_favorites (owner_id, created_at desc);

create table if not exists public.account_activity (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists account_activity_owner_idx
  on public.account_activity (owner_id, created_at desc);

alter table public.family_members enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.account_favorites enable row level security;
alter table public.account_activity enable row level security;

drop policy if exists family_members_own on public.family_members;
create policy family_members_own on public.family_members
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists saved_addresses_own on public.saved_addresses;
create policy saved_addresses_own on public.saved_addresses
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists account_favorites_own on public.account_favorites;
create policy account_favorites_own on public.account_favorites
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists account_activity_own on public.account_activity;
create policy account_activity_own on public.account_activity
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.family_members to authenticated;
grant select, insert, update, delete on public.saved_addresses to authenticated;
grant select, insert, update, delete on public.account_favorites to authenticated;
grant select, insert, delete on public.account_activity to authenticated;
