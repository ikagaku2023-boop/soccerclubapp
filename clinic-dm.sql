-- Run once in a dedicated Supabase project. Provision confirmed email accounts
-- in Auth, then register each verified clinician's Auth user ID and display name.
create table public.clinic_doctors (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80)
);
create table public.clinic_friends (
  id uuid primary key default gen_random_uuid(),
  patient uuid not null default auth.uid() references auth.users on delete cascade,
  doctor uuid not null references public.clinic_doctors on delete cascade,
  patient_name text not null check (length(trim(patient_name)) between 1 and 80),
  approved boolean not null default false,
  unique(patient, doctor), check(patient <> doctor)
);
create table public.clinic_messages (
  id uuid primary key default gen_random_uuid(),
  friendship uuid not null references public.clinic_friends on delete cascade,
  sender uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check(length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.clinic_messages(friendship, created_at);
alter table public.clinic_doctors enable row level security;
alter table public.clinic_friends enable row level security;
alter table public.clinic_messages enable row level security;
revoke all on public.clinic_doctors,public.clinic_friends,public.clinic_messages from public,anon,authenticated;
grant select on public.clinic_doctors,public.clinic_friends,public.clinic_messages to authenticated;
grant insert(doctor,patient_name),update(approved) on public.clinic_friends to authenticated;
grant insert(friendship,body) on public.clinic_messages to authenticated;
create policy directory on public.clinic_doctors for select to authenticated using(true);
create policy participants on public.clinic_friends for select to authenticated using(auth.uid() in (patient,doctor));
create policy request on public.clinic_friends for insert to authenticated with check(patient=auth.uid() and not approved);
create policy approve on public.clinic_friends for update to authenticated using(doctor=auth.uid()) with check(doctor=auth.uid());
create policy read_dm on public.clinic_messages for select to authenticated using(exists(select 1 from public.clinic_friends f where f.id=friendship and f.approved and auth.uid() in(f.patient,f.doctor)));
create policy send_dm on public.clinic_messages for insert to authenticated with check(sender=auth.uid() and exists(select 1 from public.clinic_friends f where f.id=friendship and f.approved and auth.uid() in(f.patient,f.doctor)));
