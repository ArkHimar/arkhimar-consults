# Implementation sequence

## Phase 0 · Approved

Read the [capability audit](STATUS.md), [architecture and data flows](ARCHITECTURE.md), [decision record](DECISIONS.md), [permissions](PERMISSIONS.md), [DPIA starter](RISKS.md) and [evaluation baseline](EVALUATION.md).

The existing organizer release, artwork and design references are separate from the Digital Twin. Phase 0 introduced no Twin application code, migrations, external service or production switch.

## Phase 1 · Foundation

Migration `202612050029_ticketn_twin_foundation.sql` defines the private Twin models and two authenticated RPCs:

- `ticketn_twin_list()` returns the caller’s Twin metadata.
- `ticketn_twin_manage()` supports create, configure, pause, resume, archive and delete. Updates require the current revision. Deletion cascades to private Twin data and leaves a metadata-only operation record.

The foundation flag gates both RPCs. Existing event ownership and MFA checks govern organizer scope. Since Ticketn does not have shared organizer organizations, the organizer scope is bound to one event. Preference entry, consent entry, conversations, behavior tracking, ranking and execution workflows belong to later phases. The model tables for those features have no client read or write grants.

Discovery uses a public projection of the existing published events, limited to event ID, title, date and venue. It reads the current data on load, when the tab becomes visible or reconnects, and every 15 seconds while visible. Drafts, cancelled events, past dates, cover paths and private organizer and ticket data remain outside the projection.

Rollback: turn off the `foundation` flag in `ticketn_twin.features` to close the Twin RPCs without touching records. Roll back the Vercel release to revert the Discovery UI. If public feed access must be withdrawn, revoke the view’s select grants from both `anon` and `authenticated`.

## Proposed sequence after Phase 1 review

1. Phase 2: connect explicit preferences to Ticketn onboarding and offer a generic experience.
2. Phases 3–5: establish memory governance and eligible event input; ship deterministic, explainable recommendations before broadened tracking.
3. Phases 6–9: evaluate grounded, read-only attendee and organizer assistance with permission-scoped event data.
4. Phases 10–16: gate proposal execution, reminders, voice, accessibility, privacy reviews and evaluation evidence independently.

Open decisions: initial public listing schema, who may publish, shared organizer and staff membership, target jurisdictions, preference retention, and provider budget. The brief calls for review at each phase boundary.

## Phase 2 · Onboarding and preferences

Ticketn’s existing authenticated sign-in flow hosts a skippable three-step setup and a Digital Twin Studio at `/ticketn/sign-in?view=studio`. The Studio edits interests, topics, location, travel, event format, NGN budget, availability, preferred languages and recommendation choices. Optional browser location is rounded to one decimal place in the browser and again in PostgreSQL before storage. The Studio supports pause, resume, reset and permanent Twin deletion. Reset clears Phase 2 preferences and withdraws the Phase 2 consent choices.

Migration `202612050030_ticketn_twin_preferences.sql` uses the Phase 1 profile, consent and audit tables. Its owner-only RPCs require a confirmed account and current MFA assurance where applicable. Revisions guard stale edits and the preference APIs require both the foundation and preferences flags. The preferences flag defaults to off. An approved release must activate it after applying the migration and verifying the rollout. Turning this flag off closes the preference RPCs without deleting user choices.

Recommendation ranking and long-term memory processing remain disabled. Behavioural consent is held at false in the database because there is no approved age policy. The memory checkbox records a separate choice for future approved use. Skipping setup writes no Twin profile or consent. Event Discovery remains available to everyone.

Run `supabase/tests/ticketn_twin_preferences.sql` after both Twin migrations to verify the owner boundary, revision checking, rounding, unconfirmed-account denial, consent, controls and the preferences flag inside a rollback transaction.
