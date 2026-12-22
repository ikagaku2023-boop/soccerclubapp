begin;
create table if not exists public.clinic_avatars (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  image text not null check(length(image) <= 70000 and image ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
);
alter table public.clinic_avatars enable row level security;
revoke all on public.clinic_avatars from public, anon, authenticated;
grant select, insert(owner,image), update(image,owner), delete on public.clinic_avatars to authenticated;
drop policy if exists avatar_owner on public.clinic_avatars;
create policy avatar_owner on public.clinic_avatars for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
drop policy if exists avatar_friend on public.clinic_avatars;
create policy avatar_friend on public.clinic_avatars for select to authenticated using(exists (
  select 1 from public.clinic_friends f where f.approved and
  ((f.patient=auth.uid() and f.doctor=owner) or (f.doctor=auth.uid() and f.patient=owner))
));
commit;
