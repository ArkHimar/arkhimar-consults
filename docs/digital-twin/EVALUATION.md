# Evaluation and release baseline

## Baseline

- The ArkHimar production build and local preview build completed successfully.
- Repository tests passed 105 of 105 and the route/assets check passed.
- Local PostgreSQL tests checked organizer membership, MFA assurance, owner isolation, private cover policy, capacity, import, check-in and duplicate/replay behavior.
- A rollback-only production Supabase check exercised the organizer role, event creation, import, successful and duplicate scans, replay, and isolation. No test event remained.
- No Ticketn model calls, embeddings, behavioral tracking or Twin evaluation data existed at this baseline.

## Proposed Phase 1 release checks

1. Signed-out, unrelated, revoked and lower-assurance identities receive no private Twin or organizer data.
2. Consent-off traffic uses the generic catalog and creates no behavioral record.
3. Memory records are user-scoped, attributable, editable and expire according to the approved policy.
4. Retrying account creation or consent writes leaves a single coherent record per idempotency key.
5. Structured logs and errors contain no secrets or raw private fields.

## Later evaluation

Measure eligibility violations, exposure across organizer boundaries, revoked-consent leaks, explanation accuracy, latency, provider degradation and opt-out correctness. Establish thresholds with real staging data before enabling a public flag.
