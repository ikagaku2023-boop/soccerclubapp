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

-- Upgrade an existing doctor-only installation by running this section once.
begin;
create table public.clinic_profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 80),
  friend_code uuid not null unique default gen_random_uuid()
);
insert into public.clinic_profiles(id,name) select id,name from public.clinic_doctors;
alter table public.clinic_profiles enable row level security;
revoke all on public.clinic_profiles from public,anon,authenticated;
grant select(id,name,friend_code),insert(name) on public.clinic_profiles to authenticated;
create policy my_profile on public.clinic_profiles for select to authenticated using(id=auth.uid());
create policy create_profile on public.clinic_profiles for insert to authenticated with check(id=auth.uid());
alter table public.clinic_friends drop constraint clinic_friends_doctor_fkey;
alter table public.clinic_friends add foreign key(doctor) references auth.users on delete cascade;
alter table public.clinic_friends add column recipient_name text;
update public.clinic_friends f set recipient_name=d.name from public.clinic_doctors d where f.doctor=d.id;
-- Preserve one conversation for each pair, including legacy reciprocal requests.
do $$
declare pair record;
begin
 for pair in select f.id keep_id,r.id other_id,r.approved other_approved from public.clinic_friends f join public.clinic_friends r on r.patient=f.doctor and r.doctor=f.patient where f.id<r.id loop
   update public.clinic_messages set friendship=pair.keep_id where friendship=pair.other_id;
   update public.clinic_friends set approved=approved or pair.other_approved where id=pair.keep_id;
   delete from public.clinic_friends where id=pair.other_id;
 end loop;
end $$;
create unique index clinic_friend_pair on public.clinic_friends(least(patient,doctor),greatest(patient,doctor));
revoke insert(doctor,patient_name) on public.clinic_friends from authenticated;
create function public.clinic_request_friend(code uuid) returns void
language plpgsql security definer set search_path='' as $$
declare target public.clinic_profiles; own_name text;
begin
 select name into strict own_name from public.clinic_profiles where id=auth.uid();
 select * into strict target from public.clinic_profiles where friend_code=code;
 insert into public.clinic_friends(patient,patient_name,doctor,recipient_name)
 values(auth.uid(),own_name,target.id,target.name);
end $$;
revoke all on function public.clinic_request_friend(uuid) from public,anon;
grant execute on function public.clinic_request_friend(uuid) to authenticated;
commit;
