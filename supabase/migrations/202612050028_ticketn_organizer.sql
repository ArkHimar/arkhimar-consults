begin;

create table public.ticketn_organizers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.ticketn_organizers enable row level security;
revoke all on public.ticketn_organizers from public, anon, authenticated;

create function public.ticketn_is_organizer() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ticketn_organizers m join auth.users u on u.id = m.user_id
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and (auth.jwt()->>'aal' = 'aal2' or not exists (
        select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'
      ))
  );
$$;
revoke all on function public.ticketn_is_organizer() from public, anon;
grant execute on function public.ticketn_is_organizer() to authenticated;

create table public.ticketn_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  venue text not null check (char_length(btrim(venue)) between 1 and 100),
  date date not null,
  capacity integer not null check (capacity between 1 and 1000000),
  status text not null check (status in ('draft','published','cancelled')),
  cover_path text check (cover_path = owner_id::text || '/' || id::text || '.jpg')
);
create index ticketn_events_owner on public.ticketn_events (owner_id, id);

create table public.ticketn_tickets (
  event_id uuid not null references public.ticketn_events(id) on delete cascade,
  code text not null check (char_length(code) between 1 and 80 and code = upper(btrim(code))),
  holder text not null default '',
  checked_at timestamptz,
  primary key (event_id, code)
);
create table public.ticketn_scans (
  event_id uuid not null references public.ticketn_events(id) on delete cascade,
  request_id uuid not null,
  code text not null check (char_length(code) between 1 and 80),
  result text not null check (result in ('success','duplicate','invalid')),
  at timestamptz not null default now(),
  primary key (event_id, request_id)
);

alter table public.ticketn_events enable row level security;
alter table public.ticketn_tickets enable row level security;
alter table public.ticketn_scans enable row level security;
revoke all on public.ticketn_events, public.ticketn_tickets, public.ticketn_scans from public, anon, authenticated;
grant select on public.ticketn_events, public.ticketn_tickets, public.ticketn_scans to authenticated;
grant insert (id, title, venue, date, capacity, status), update (title, venue, date, capacity, status, cover_path)
  on public.ticketn_events to authenticated;

create policy ticketn_events_owner on public.ticketn_events for all to authenticated
using (owner_id = (select auth.uid()) and (select public.ticketn_is_organizer()))
with check (owner_id = (select auth.uid()) and (select public.ticketn_is_organizer()));
create policy ticketn_tickets_owner on public.ticketn_tickets for select to authenticated
using (exists (select 1 from public.ticketn_events e where e.id = event_id));
create policy ticketn_scans_owner on public.ticketn_scans for select to authenticated
using (exists (select 1 from public.ticketn_events e where e.id = event_id));

create function public.ticketn_check_capacity() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.capacity < old.capacity and new.capacity < (
    select count(*) from public.ticketn_tickets where event_id = new.id
  ) then
    raise exception 'Capacity cannot be below assigned tickets.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.ticketn_check_capacity() from public, anon, authenticated;
create trigger ticketn_event_capacity before update of capacity on public.ticketn_events
for each row execute function public.ticketn_check_capacity();

create function public.ticketn_import_codes(p_event uuid, p_codes text[]) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  max_capacity integer;
  normalized text[];
  inserted integer;
begin
  select capacity into max_capacity from public.ticketn_events
    where id = p_event and owner_id = auth.uid() and public.ticketn_is_organizer() for update;
  if not found then raise exception 'Event access denied.' using errcode = '42501'; end if;
  if coalesce(cardinality(p_codes), 0) not between 1 and 1000 or exists (
    select 1 from unnest(p_codes) c where c is null or char_length(upper(btrim(c))) not between 1 and 80
  ) then raise exception 'Provide 1–1,000 valid ticket codes.' using errcode = '22023'; end if;

  select array_agg(code) into normalized
  from (
    select distinct upper(btrim(c)) as code from unnest(p_codes) c
    except select code from public.ticketn_tickets where event_id = p_event
  ) incoming;
  if coalesce(cardinality(normalized), 0) + (select count(*) from public.ticketn_tickets where event_id = p_event) > max_capacity
  then raise exception 'These codes exceed available capacity.' using errcode = '23514'; end if;
  insert into public.ticketn_tickets(event_id, code) select p_event, unnest(normalized);
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;
revoke all on function public.ticketn_import_codes(uuid, text[]) from public, anon;
grant execute on function public.ticketn_import_codes(uuid, text[]) to authenticated;

create function public.ticketn_verify_ticket(p_event uuid, p_code text, p_request uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  event_status text;
  scan_result text;
  ticket_code text := upper(btrim(p_code));
begin
  select status into event_status from public.ticketn_events
    where id = p_event and owner_id = auth.uid() and public.ticketn_is_organizer() for update;
  if not found then raise exception 'Event access denied.' using errcode = '42501'; end if;
  if p_request is null or coalesce(char_length(ticket_code), 0) not between 1 and 80
  then raise exception 'Invalid scan request.' using errcode = '22023'; end if;

  select result into scan_result from public.ticketn_scans where event_id = p_event and request_id = p_request;
  if found then return scan_result; end if;

  scan_result := 'invalid';
  if event_status = 'published' then
    update public.ticketn_tickets set checked_at = now()
      where event_id = p_event and code = ticket_code and checked_at is null;
    if found then scan_result := 'success';
    elsif exists (select 1 from public.ticketn_tickets where event_id = p_event and code = ticket_code)
      then scan_result := 'duplicate';
    end if;
  end if;
  insert into public.ticketn_scans(event_id, request_id, code, result) values (p_event, p_request, ticket_code, scan_result);
  return scan_result;
end;
$$;
revoke all on function public.ticketn_verify_ticket(uuid, text, uuid) from public, anon;
grant execute on function public.ticketn_verify_ticket(uuid, text, uuid) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('ticketn-event-covers', 'ticketn-event-covers', false, 2097152, array['image/jpeg']);

create policy ticketn_private_event_covers on storage.objects for all to authenticated
using (bucket_id = 'ticketn-event-covers' and exists (
  select 1 from public.ticketn_events e where name = e.owner_id::text || '/' || e.id::text || '.jpg'
))
with check (bucket_id = 'ticketn-event-covers' and exists (
  select 1 from public.ticketn_events e where name = e.owner_id::text || '/' || e.id::text || '.jpg'
));

insert into public.ticketn_organizers(user_id)
select id from auth.users where lower(email) = 'emavericks22@gmail.com' and email_confirmed_at is not null;

commit;
