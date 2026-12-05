# Implementation sequence

## Phase 0 · Completed and awaiting review

Read the [capability audit](STATUS.md), [architecture and data flows](ARCHITECTURE.md), [decision record](DECISIONS.md), [permissions](PERMISSIONS.md), [DPIA starter](RISKS.md) and [evaluation baseline](EVALUATION.md).

The existing organizer release, artwork and design references are separate from the Digital Twin. Phase 0 introduced no Twin application code, migrations, external service or production switch.

## Proposed sequence after approval

1. Phase 1: review consent and permissions; implement isolated, additive persistence; verify negative access and lifecycle tests.
2. Phase 2: connect explicit preferences to Ticketn onboarding and offer a generic experience.
3. Phases 3–5: establish memory governance and the eligible live event feed; ship deterministic, explainable recommendations before broadened tracking.
4. Phases 6–9: evaluate grounded, read-only attendee and organizer assistance with permission-scoped event data.
5. Phases 10–16: gate proposal execution, reminders, voice, accessibility, privacy reviews and evaluation evidence independently.

Open decisions: initial public listing schema, who may publish, shared organizer and staff membership, target jurisdictions, preference retention, and provider budget. The brief calls for review at each phase boundary.
