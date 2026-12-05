# Phase 0 capability audit

| Capability | Status | Evidence and limits |
| --- | --- | --- |
| Web architecture and deployment | Implemented and verified | Static Vercel output, React bundles, vanilla organizer workspace and Supabase client. |
| Native iOS and Android | Missing | No native application, project manifest or build workflow in this checkout. |
| Authentication and account management | Partially implemented | Ticketn has Supabase password, PKCE, recovery and TOTP paths. Google is configurable. Fresh email delivery and an interactive organizer sign-in still need verification. |
| Organizer and attendee permissions | Implemented and verified | Shared identity, verified-email organizer allowlist, MFA assurance when enrolled, owner-scoped events and storage. Production SQL smoke exercised the organizer and denied cross-owner reads. |
| Staff assignment and invitations | Missing | Ticketn has no staff assignment model. PM invitation routes exist for PM workspaces. |
| Organization-wide permissions | Missing | The organizer data model supports one owner per event. It does not provide shared organizations. |
| Public event discovery | Partially implemented | URL filters, list/grid/calendar, comparisons and saved events use an illustrative catalog. Live organizer records are private. |
| Categories, tags and geography | Partially implemented | Sample categories and city filtering exist. Live taxonomy, tags and distance search are missing. |
| Inventory and reservations | Missing | Public demo QR registrations are browser-local; production organizer codes are imported against an event capacity. |
| Payments and refunds | Missing for Ticketn | Available PM billing is scoped to that product. |
| QR generation and verification | Partially implemented | Marketplace generates demo codes; organizer verification uses an event-scoped Supabase transaction. Camera and flash depend on device/browser support. |
| Duplicate prevention | Implemented and verified for check-in | One code per event; duplicate check-ins are rejected and repeated request IDs replay the same result. Public registration has browser-local persistence. |
| Offline verification | Partially implemented | The in-browser queue replays to the server online; pending entries do not count as successful. Native or cold-start offline support is missing. |
| Notifications and calendars | Partially implemented | Browse and organizer calendar views exist. Ticketn reminders, delivery preferences and calendar integrations are missing. |
| AI and recommendation services | Partially implemented | Saved categories affect catalog ordering locally. AI and voice patterns exist in ArkHimar PM; no Ticketn AI route, model dependency or delegated tool access. |
| Database and deployment history | Implemented and verified in part | Organizer tables, bucket and RPCs are in migration 202612050028 and were applied in the SQL editor. The remote project has no Supabase CLI migration ledger. |
| Behavioral analytics | Missing for the Twin | Existing site analytics and local saved categories do not establish a consented user behavior pipeline. |
| Design and motion | Implemented and verified in part | Landing animations, responsive marketplace and light organizer dashboard. Dashboard cover transitions are implemented; physical-device validation remains. |
| Security, privacy and auditing | Partially implemented | Supabase RLS, private covers and scan ledger exist. Twin consent, memory controls, data exports and deletion processes remain to be designed. |
| Automated tests | Implemented and verified | Existing node tests, build and route checks plus isolated and rollback-only production organizer SQL checks. |
