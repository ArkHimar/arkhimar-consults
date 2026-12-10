begin;

alter table public.ticketn_events add column photo_paths text[];
alter table public.ticketn_events add constraint ticketn_event_photo_paths check (
  photo_paths is null or (
    cardinality(photo_paths) <= 5
    and array_position(photo_paths, null) is null
    and (
      cardinality(photo_paths) = 0 or array_to_string(photo_paths, ',') ~ (
        '^' || owner_id::text || '/' || id::text || '/[0-9a-f]{32}[.]jpg(,'
        || owner_id::text || '/' || id::text || '/[0-9a-f]{32}[.]jpg)*$'
      )
    )
  )
);
grant update (photo_paths) on public.ticketn_events to authenticated;

drop policy ticketn_private_event_covers on storage.objects;
create policy ticketn_private_event_covers on storage.objects for all to authenticated
using (bucket_id = 'ticketn-event-covers' and exists (
  select 1 from public.ticketn_events e
  where name = e.owner_id::text || '/' || e.id::text || '.jpg'
    or name ~ ('^' || e.owner_id::text || '/' || e.id::text || '/[0-9a-f]{32}[.]jpg$')
))
with check (bucket_id = 'ticketn-event-covers' and exists (
  select 1 from public.ticketn_events e
  where name = e.owner_id::text || '/' || e.id::text || '.jpg'
    or name ~ ('^' || e.owner_id::text || '/' || e.id::text || '/[0-9a-f]{32}[.]jpg$')
));

create function public.ticketn_published_photo_paths(p_event uuid)
returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(event.photo_paths,
    case when event.cover_path is not null then array[event.cover_path] else '{}'::text[] end)
  from public.ticketn_events as event
  where event.id = p_event
    and event.status = 'published'
    and event.date >= (now() at time zone 'Africa/Lagos')::date;
$$;

revoke all on function public.ticketn_published_photo_paths(uuid) from public, anon, authenticated;
grant execute on function public.ticketn_published_photo_paths(uuid) to service_role;

notify pgrst, 'reload schema';
commit;
