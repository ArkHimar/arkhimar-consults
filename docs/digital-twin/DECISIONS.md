# ADR 001 · Start with a private, read-only Ticketn foundation

Status: Proposed · 5 December 2026

Deciders: Ticketn product owner, engineering and privacy owner

## Context

Ticketn has a demonstration public catalog and production organizer operations. The shared Supabase identity has access to distinct ArkHimar products. The Twin needs explicit consent, a public eligibility source and independently enforced permissions.

## Options

| Option | Trade-off |
| --- | --- |
| Extend Ticketn with isolated Supabase tables and small endpoints | Reuses deployed infrastructure and server-side RLS. Adds product-specific schema and review work. |
| Reuse PM AI tables and authorization directly | Saves setup work. Couples unrelated organizations and increases the risk of granting access across products. |
| Provision a new AI service and datastore | Offers operational separation. Adds spending, key management, data transfers and integration overhead. |

## Recommendation

Use additive Ticketn-scoped tables and a deterministic read-only recommendation service. Rank only eligible public events. Defer providers and write tools until user consent, event eligibility and operator roles are independently verified. Continue to use authoritative Ticketn transactions for inventory and check-in decisions.

## Consequences and action items

- The first recommendation release depends on a public event projection and an approved consent model.
- Organizer intelligence begins with authorized aggregates. A shared organizer workspace needs a separate membership decision.
- Phase 0 needs approval before Phase 1 migrations, API work or feature flags.
