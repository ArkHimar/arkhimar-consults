begin;

insert into ticketn_twin.features values ('preferences', false);
alter table ticketn_twin.profiles add column discovery jsonb not null default '{}';

create function ticketn_twin.require_preferences() returns uuid
language plpgsql stable set search_path = '' as $$
declare actor uuid := ticketn_twin.require_actor();
begin
  if not exists (select 1 from ticketn_twin.features where name = 'preferences' and enabled) then
    raise exception 'Digital Twin preferences are unavailable.' using errcode = '42501';
  end if;
  return actor;
end;
$$;

create function public.ticketn_twin_preferences()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := ticketn_twin.require_preferences();
begin
  return coalesce((
    select jsonb_build_object(
      'id', t.id, 'status', t.status, 'revision', t.revision,
      'preferences', coalesce(p.discovery, '{}'),
      'memoryConsent', coalesce(c.granted, false)
    )
    from ticketn_twin.twins t
    left join ticketn_twin.profiles p on p.twin_id = t.id
    left join ticketn_twin.consents c on c.twin_id = t.id and c.purpose = 'long_term_memory' and c.version = '1'
    where t.scope = 'personal' and t.owner_id = actor
  ), jsonb_build_object('preferences', '{}'::jsonb, 'memoryConsent', false));
end;
$$;

create function public.ticketn_twin_save_preferences(
  p_revision integer, p_preferences jsonb, p_memory_consent boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := ticketn_twin.require_preferences();
  twin ticketn_twin.twins;
  preference record;
  item jsonb;
  empty_profile boolean := p_preferences = '{}'::jsonb and p_memory_consent = false;
begin
  if p_memory_consent is null or jsonb_typeof(p_preferences) is distinct from 'object'
    or octet_length(p_preferences::text) > 3500
  then raise exception 'Invalid preferences.' using errcode = '22023'; end if;

  for preference in select key, value from jsonb_each(p_preferences) loop
    case preference.key
      when 'categories', 'topics', 'languages' then
        if jsonb_typeof(preference.value) <> 'array' or jsonb_array_length(preference.value) > 20
        then raise exception 'Invalid preference list.' using errcode = '22023'; end if;
        for item in select value from jsonb_array_elements(preference.value) loop
          if jsonb_typeof(item) <> 'string' or char_length(btrim(item #>> '{}')) not between 1 and 80
          then raise exception 'Invalid preference value.' using errcode = '22023'; end if;
        end loop;
      when 'city', 'country' then
        if jsonb_typeof(preference.value) <> 'string' or char_length(preference.value #>> '{}') not between 1 and 80
        then raise exception 'Invalid location.' using errcode = '22023'; end if;
      when 'distance', 'minimum', 'maximum', 'latitude', 'longitude' then
        if jsonb_typeof(preference.value) <> 'number' then
          raise exception 'Expected a number.' using errcode = '22023';
        end if;
      when 'format' then
        if (preference.value #>> '{}') not in ('Physical','Virtual','Hybrid')
        then raise exception 'Invalid event format.' using errcode = '22023'; end if;
      when 'price' then
        if (preference.value #>> '{}') not in ('Free','Paid')
        then raise exception 'Invalid price preference.' using errcode = '22023'; end if;
      when 'availability' then
        if (preference.value #>> '{}') not in ('Weekdays','Weekends')
        then raise exception 'Invalid availability.' using errcode = '22023'; end if;
      when 'time' then
        if (preference.value #>> '{}') not in ('Morning','Afternoon','Evening')
        then raise exception 'Invalid time preference.' using errcode = '22023'; end if;
      when 'recommendations' then
        if jsonb_typeof(preference.value) <> 'boolean'
        then raise exception 'Invalid recommendation setting.' using errcode = '22023'; end if;
      else raise exception 'Unknown preference field.' using errcode = '22023';
    end case;
    if preference.value = 'null'::jsonb then
      raise exception 'Empty preferences must be omitted.' using errcode = '22023';
    end if;
  end loop;

  if (p_preferences->>'distance')::numeric not between 0 and 10000
    or (p_preferences->>'minimum')::numeric not between 0 and 100000000
    or (p_preferences->>'maximum')::numeric not between coalesce((p_preferences->>'minimum')::numeric, 0) and 100000000
    or (p_preferences ? 'latitude') <> (p_preferences ? 'longitude')
    or (p_preferences->>'latitude')::numeric not between -90 and 90
    or (p_preferences->>'longitude')::numeric not between -180 and 180
  then raise exception 'Invalid preference range.' using errcode = '22023'; end if;

  if p_preferences ? 'latitude' then
    p_preferences := p_preferences || jsonb_build_object(
      'latitude', round((p_preferences->>'latitude')::numeric, 1),
      'longitude', round((p_preferences->>'longitude')::numeric, 1)
    );
  end if;

  select t.* into twin from ticketn_twin.twins t
  where t.owner_id = actor and t.scope = 'personal' for update;
  if found then
    if twin.revision is distinct from p_revision then
      raise exception 'Digital Twin revision changed.' using errcode = '40001';
    end if;
    if twin.status = 'archived' then
      raise exception 'Archived preferences cannot be edited.' using errcode = '22023';
    end if;
    update ticketn_twin.twins set revision = revision + 1, updated_at = now()
    where id = twin.id returning * into twin;
  elsif p_revision is not null then
    raise exception 'Digital Twin revision changed.' using errcode = '40001';
  elsif empty_profile then
    return public.ticketn_twin_preferences();
  else
    insert into ticketn_twin.twins(owner_id, scope, name, purpose)
    values (actor, 'personal', 'My Digital Twin', 'Manage my Ticketn discovery preferences')
    returning * into twin;
    insert into ticketn_twin.audit_events(actor_id, twin_id, operation, revision)
    values (actor, twin.id, 'create', twin.revision);
  end if;

  insert into ticketn_twin.profiles(twin_id, discovery) values (twin.id, p_preferences)
  on conflict (twin_id) do update set discovery = excluded.discovery;
  insert into ticketn_twin.consents(twin_id, purpose, version, granted)
  values (twin.id, 'long_term_memory', '1', p_memory_consent),
         (twin.id, 'behavioral_personalization', '1', false)
  on conflict (twin_id, purpose, version) do update set
    granted = excluded.granted, recorded_at = now()
    where ticketn_twin.consents.granted is distinct from excluded.granted;
  insert into ticketn_twin.audit_events(actor_id, twin_id, operation, revision)
  values (actor, twin.id, 'configure', twin.revision);
  return public.ticketn_twin_preferences();
end;
$$;

revoke all on function ticketn_twin.require_preferences() from public, anon, authenticated;
revoke all on function public.ticketn_twin_preferences() from public, anon, authenticated;
revoke all on function public.ticketn_twin_save_preferences(integer,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.ticketn_twin_preferences() to authenticated;
grant execute on function public.ticketn_twin_save_preferences(integer,jsonb,boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
