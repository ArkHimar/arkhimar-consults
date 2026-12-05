# Ticketn Digital Twin architecture

Phase 0 proposal · 5 December 2026

Ticketn is a web application in the ArkHimar Vercel project. The landing, marketplace and auth surfaces use the existing static build and React bundles. The organizer dashboard uses the shared Supabase identity with its own browser session key and Ticketn-only permissions. No iOS or Android application was found in this repository.

## Proposed boundaries

```mermaid
flowchart LR
  Attendee --> Discovery["Ticketn discovery"]
  Organizer --> Portal["Organizer dashboard"]
  Discovery --> Identity["Supabase Auth"]
  Portal --> Identity
  Portal --> Events["Owner-scoped Ticketn event data"]
  Discovery --> Catalog["Hard-filtered public catalog · future"]
  Discovery --> Twin["Read-only Twin API · proposed"]
  Twin --> Consent["Private consent and preferences"]
  Twin --> Catalog
  Portal --> Ops["Event-scoped operational aggregates · proposed"]
  Ops --> Events
```

## Proposed recommendation data flow

```mermaid
sequenceDiagram
  participant U as Attendee
  participant A as Ticketn API
  participant P as Private preferences
  participant C as Eligible public events
  U->>A: Request recommendations
  A->>A: Resolve session and active consent
  A->>C: Query published, eligible candidates
  opt Personalisation enabled
    A->>P: Read approved preferences for this user
    A->>A: Rank eligible candidates with deterministic signals
  end
  A-->>U: Results with factual reasons or generic fallback
```

## Reuse matrix

| Existing component | Decision |
| --- | --- |
| Ticketn auth and onboarding | Reuse identity and preferences UI patterns. Add explicit consent and a product-scoped preference store. |
| Market catalog filters, ranking and event UI | Reuse eligibility tests and presentation. Replace illustrative data with a separately authorized public projection before ranking. |
| Organizer events, tickets, scan RPCs and private covers | Reuse for authorized reads and operational aggregates. Keep check-in authority in the existing transaction. |
| Offline scan queue | Reuse idempotent replay contract. Add browser/device retention and sync observability before expanding it. |
| ArkHimar PM AI and invitations | Review validation, approval, audit and invitation patterns. PM identities, tables, privileges and tool grants remain scoped to PM. |
| Existing Vercel and Supabase | Reuse deployment infrastructure and RLS. Add Ticketn-scoped endpoints and migrations when approved. |
| React, esbuild and Ticketn tokens | Reuse responsive components and reduced-motion behavior. Native clients can later consume the same API contract. |
