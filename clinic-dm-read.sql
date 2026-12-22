begin;
alter table public.clinic_messages add column if not exists read_at timestamptz;
create or replace function public.clinic_mark_read(message_ids uuid[])
returns void language sql security definer set search_path='' as $$
  update public.clinic_messages m set read_at=now()
  from public.clinic_friends f
  where m.id=any(message_ids) and m.friendship=f.id and f.approved
    and auth.uid() in (f.patient,f.doctor) and m.sender<>auth.uid()
    and m.read_at is null;
$$;
revoke all on function public.clinic_mark_read(uuid[]) from public,anon;
grant execute on function public.clinic_mark_read(uuid[]) to authenticated;
commit;
