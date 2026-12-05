begin;

create function public.ticketn_published_cover_path(p_event uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select event.cover_path
  from public.ticketn_events as event
  where event.id = p_event
    and event.status = 'published'
    and event.date >= (now() at time zone 'Africa/Lagos')::date
    and event.cover_path = event.owner_id::text || '/' || event.id::text || '.jpg';
$$;

revoke all on function public.ticketn_published_cover_path(uuid) from public, anon, authenticated;
grant execute on function public.ticketn_published_cover_path(uuid) to service_role;

notify pgrst, 'reload schema';

commit;
