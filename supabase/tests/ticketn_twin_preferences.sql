-- Run with psql as the migration owner after phases 1 and 2. All fixture writes roll back.
begin;
update ticketn_twin.features set enabled = true where name = 'preferences';
insert into auth.users(id, email, email_confirmed_at) values
  ('e16b91ea-b254-4dca-920a-09958d49f8f1', 'twin-test-a@example.invalid', now()),
  ('e16b91ea-b254-4dca-920a-09958d49f8f2', 'twin-test-b@example.invalid', now()),
  ('e16b91ea-b254-4dca-920a-09958d49f8f3', 'twin-test-c@example.invalid', null);

set local role authenticated;
set local request.jwt.claims = '{"sub":"e16b91ea-b254-4dca-920a-09958d49f8f1","aal":"aal1"}';
do $$
declare profile jsonb;
begin
  profile := public.ticketn_twin_save_preferences(null, '{}', false);
  assert profile->>'id' is null, 'A skipped profile must not create a Twin';
  profile := public.ticketn_twin_save_preferences(null, '{
    "categories":["Music"],"city":"Lagos","country":"Nigeria","latitude":6.5244,
    "longitude":3.3792,"minimum":100,"maximum":200,"format":"Hybrid",
    "availability":"Weekends","time":"Evening","languages":["English"],"recommendations":true
  }', true);
  assert profile->>'revision' = '1', 'New preferences should create a private Twin';
  assert profile#>>'{preferences,latitude}' = '6.5', 'Stored location must be rounded';
  assert (profile->>'memoryConsent')::boolean, 'Explicit memory consent must persist';
  assert (profile#>>'{preferences,recommendations}')::boolean, 'Recommendation choice must persist';

  begin
    perform public.ticketn_twin_save_preferences(0, '{}', false);
    raise exception 'Stale write was accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.ticketn_twin_save_preferences(1, '{"minimum":200,"maximum":100}', false);
    raise exception 'Invalid price range was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.ticketn_twin_save_preferences(1, '{"behavioralConsent":true}', false);
    raise exception 'Unsupported behavioural consent was accepted';
  exception when invalid_parameter_value then null;
  end;
  assert not has_schema_privilege('authenticated','ticketn_twin','USAGE'),
    'Clients must only use owner-scoped RPCs';
end;
$$;

set local request.jwt.claims = '{"sub":"e16b91ea-b254-4dca-920a-09958d49f8f2","aal":"aal1"}';
do $$ begin
  assert public.ticketn_twin_preferences()->>'id' is null, 'Another account must see an empty profile';
end $$;

set local request.jwt.claims = '{"sub":"e16b91ea-b254-4dca-920a-09958d49f8f3","aal":"aal1"}';
do $$ begin
  begin
    perform public.ticketn_twin_preferences();
    raise exception 'An unconfirmed account reached the preference API';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"e16b91ea-b254-4dca-920a-09958d49f8f1","aal":"aal1"}';
do $$
declare profile jsonb := public.ticketn_twin_preferences();
declare twin_id uuid := (profile->>'id')::uuid;
begin
  perform public.ticketn_twin_manage('pause', twin_id, 1);
  assert public.ticketn_twin_preferences()->>'status' = 'paused', 'Pause failed';
  perform public.ticketn_twin_manage('resume', twin_id, 2);
  assert public.ticketn_twin_preferences()->>'status' = 'active', 'Resume failed';
  profile := public.ticketn_twin_save_preferences(3, '{}', false);
  assert profile->'preferences' = '{}'::jsonb, 'Reset must clear preferences';
  assert not (profile->>'memoryConsent')::boolean, 'Reset must withdraw memory consent';
  perform public.ticketn_twin_manage('delete', twin_id, 4);
  assert public.ticketn_twin_preferences()->>'id' is null, 'Deletion left a personal Twin';
end;
$$;

reset role;
update ticketn_twin.features set enabled = false where name = 'preferences';
set local role authenticated;
do $$ begin
  begin
    perform public.ticketn_twin_preferences();
    raise exception 'Disabled preferences remained available';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
