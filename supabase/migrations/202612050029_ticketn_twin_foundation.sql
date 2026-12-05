begin;

-- Published is the organizer's public-listing decision. Keep the workspace,
-- tickets, scans, and cover storage under their existing permissions.
create view public.ticketn_discovery_events with (security_barrier = true) as
select id, title, venue, date
from public.ticketn_events
where status = 'published' and date >= (now() at time zone 'Africa/Lagos')::date;
revoke all on public.ticketn_discovery_events from public, anon, authenticated;
grant select on public.ticketn_discovery_events to anon, authenticated;

create schema ticketn_twin;
revoke all on schema ticketn_twin from public, anon, authenticated;

create table ticketn_twin.features (
  name text primary key,
  enabled boolean not null default false
);
insert into ticketn_twin.features values
  ('foundation', true), ('memory', false), ('interactions', false),
  ('recommendations', false), ('knowledge', false), ('conversation', false), ('tools', false);

create table ticketn_twin.twins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  scope text not null check (scope in ('personal','organizer')),
  event_id uuid references public.ticketn_events(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  purpose text not null check (char_length(btrim(purpose)) between 1 and 240),
  status text not null default 'active' check (status in ('active','paused','archived')),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((scope = 'personal' and event_id is null) or (scope = 'organizer' and event_id is not null)),
  unique nulls not distinct (owner_id, scope, event_id)
);

create table ticketn_twin.profiles (
  twin_id uuid primary key references ticketn_twin.twins(id) on delete cascade,
  categories text[] not null default '{}',
  locations text[] not null default '{}',
  travel_km numeric check (travel_km >= 0),
  budget_min numeric check (budget_min >= 0),
  budget_max numeric check (budget_max >= coalesce(budget_min, 0)),
  currency text check (currency ~ '^[A-Z]{3}$'),
  availability jsonb,
  communication_preferences jsonb,
  languages text[] not null default '{}',
  accessibility_requirements jsonb,
  attendance_goals jsonb,
  organizer_preferences jsonb
);
create table ticketn_twin.consents (
  twin_id uuid references ticketn_twin.twins(id) on delete cascade,
  purpose text not null,
  version text not null,
  granted boolean not null,
  recorded_at timestamptz not null default now(),
  primary key (twin_id, purpose, version)
);
create table ticketn_twin.memories (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  category text not null,
  content jsonb not null,
  source text not null,
  provenance jsonb not null,
  approval text not null default 'pending' check (approval in ('pending','approved','rejected')),
  confidence numeric check (confidence between 0 and 1),
  expires_at timestamptz not null,
  sensitivity text not null check (sensitivity in ('standard','restricted')),
  last_used_at timestamptz
);
create table ticketn_twin.interactions (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  event_id uuid references public.ticketn_events(id) on delete set null,
  kind text not null,
  occurred_at timestamptz not null default now(),
  consent_version text not null,
  context jsonb not null default '{}',
  expires_at timestamptz not null,
  check (expires_at > occurred_at)
);
create table ticketn_twin.event_preferences (
  twin_id uuid references ticketn_twin.twins(id) on delete cascade,
  event_id uuid references public.ticketn_events(id) on delete cascade,
  preference text not null,
  primary key (twin_id, event_id)
);
create table ticketn_twin.recommendation_feedback (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  event_id uuid references public.ticketn_events(id) on delete set null,
  rating text not null,
  created_at timestamptz not null default now()
);
create table ticketn_twin.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  source_ref text not null,
  provenance jsonb not null,
  approved_at timestamptz
);
create table ticketn_twin.conversations (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create table ticketn_twin.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ticketn_twin.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create table ticketn_twin.tool_grants (
  twin_id uuid references ticketn_twin.twins(id) on delete cascade,
  tool text not null,
  expires_at timestamptz not null,
  primary key (twin_id, tool)
);
create table ticketn_twin.action_approvals (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null,
  tool text not null,
  proposal jsonb not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  expires_at timestamptz not null,
  foreign key (twin_id, tool) references ticketn_twin.tool_grants(twin_id, tool) on delete cascade
);
create table ticketn_twin.organizer_project_memory (
  id uuid primary key default gen_random_uuid(),
  twin_id uuid not null references ticketn_twin.twins(id) on delete cascade,
  event_id uuid not null references public.ticketn_events(id) on delete cascade,
  content jsonb not null,
  provenance jsonb not null,
  expires_at timestamptz not null
);
create table ticketn_twin.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id) on delete cascade,
  twin_id uuid not null,
  operation text not null check (operation in ('create','configure','pause','resume','archive','delete')),
  revision integer not null,
  occurred_at timestamptz not null default now()
);

do $$
declare item record;
begin
  for item in select tablename from pg_catalog.pg_tables where schemaname = 'ticketn_twin' loop
    execute pg_catalog.format('alter table ticketn_twin.%I enable row level security', item.tablename);
  end loop;
end;
$$;
revoke all on all tables in schema ticketn_twin from public, anon, authenticated;

create function ticketn_twin.require_actor() returns uuid
language plpgsql stable security invoker set search_path = ''
as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from ticketn_twin.features where name = 'foundation' and enabled)
    or not exists (select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null)
    or (coalesce(auth.jwt()->>'aal', '') <> 'aal2' and exists (
      select 1 from auth.mfa_factors f where f.user_id = actor and f.status = 'verified'
    ))
  then raise exception 'Digital Twin is unavailable for this session.' using errcode = '42501'; end if;
  return actor;
end;
$$;

create function public.ticketn_twin_list()
returns table(id uuid, scope text, event_id uuid, name text, purpose text, status text, revision integer, updated_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := ticketn_twin.require_actor();
begin
  return query select t.id, t.scope, t.event_id, t.name, t.purpose, t.status, t.revision, t.updated_at
    from ticketn_twin.twins t where t.owner_id = actor and (t.scope = 'personal' or (
      public.ticketn_is_organizer() and exists (select 1 from public.ticketn_events e where e.id = t.event_id and e.owner_id = actor)
    )) order by t.created_at, t.id;
end;
$$;

create function public.ticketn_twin_manage(
  p_action text, p_id uuid default null, p_revision integer default null,
  p_scope text default null, p_event uuid default null, p_name text default null, p_purpose text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := ticketn_twin.require_actor();
  twin ticketn_twin.twins;
  deleted boolean := false;
begin
  if p_action = 'create' then
    if p_id is not null or p_revision is not null or p_scope is null
      or p_scope not in ('personal','organizer') or (p_scope = 'personal') <> (p_event is null)
    then raise exception 'Invalid Twin scope.' using errcode = '22023'; end if;
    if p_scope = 'organizer' and (not public.ticketn_is_organizer() or not exists (
      select 1 from public.ticketn_events e where e.id = p_event and e.owner_id = actor
    )) then raise exception 'Event access denied.' using errcode = '42501'; end if;
    insert into ticketn_twin.twins(owner_id, scope, event_id, name, purpose)
      values (actor, p_scope, p_event, btrim(p_name), btrim(p_purpose)) returning * into twin;
    insert into ticketn_twin.profiles(twin_id) values (twin.id);
  else
    if p_action is null or p_action not in ('configure','pause','resume','archive','delete')
      or p_scope is not null or p_event is not null
      or (p_action <> 'configure' and (p_name is not null or p_purpose is not null))
    then raise exception 'Invalid Twin operation.' using errcode = '22023'; end if;
    select t.* into twin from ticketn_twin.twins t where t.id = p_id and t.owner_id = actor for update;
    if not found or (twin.scope = 'organizer' and (not public.ticketn_is_organizer() or not exists (
      select 1 from public.ticketn_events e where e.id = twin.event_id and e.owner_id = actor
    ))) then raise exception 'Twin access denied.' using errcode = '42501'; end if;
    if p_revision is distinct from twin.revision
    then raise exception 'Twin revision changed. Reload before retrying.' using errcode = '40001'; end if;
    if (p_action = 'pause' and twin.status <> 'active')
      or (p_action = 'resume' and twin.status <> 'paused')
      or (p_action in ('configure','archive') and twin.status = 'archived')
      or (p_action = 'configure' and p_name is null and p_purpose is null)
    then raise exception 'Invalid lifecycle transition.' using errcode = '22023'; end if;
    if p_action = 'delete' then
      delete from ticketn_twin.twins where id = twin.id;
      deleted := true;
    else
      update ticketn_twin.twins set
        name = coalesce(btrim(p_name), twin.name),
        purpose = coalesce(btrim(p_purpose), twin.purpose),
        status = case p_action when 'pause' then 'paused' when 'resume' then 'active'
          when 'archive' then 'archived' else twin.status end,
        revision = twin.revision + 1, updated_at = now()
      where id = twin.id returning * into twin;
    end if;
  end if;
  insert into ticketn_twin.audit_events(actor_id, twin_id, operation, revision)
    values (actor, twin.id, p_action, twin.revision);
  return jsonb_build_object('id', twin.id, 'revision', twin.revision, 'status',
    case when deleted then 'deleted' else twin.status end);
end;
$$;

revoke all on function public.ticketn_twin_list() from public, anon, authenticated;
revoke all on function public.ticketn_twin_manage(text, uuid, integer, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.ticketn_twin_list() to authenticated;
grant execute on function public.ticketn_twin_manage(text, uuid, integer, text, uuid, text, text) to authenticated;
notify pgrst, 'reload schema';

commit;
