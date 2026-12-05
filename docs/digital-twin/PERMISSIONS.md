# Proposed permissions

| Actor | Personal Twin | Organizer or event data |
| --- | --- | --- |
| Anonymous visitor | Generic public discovery | Public listing fields only after eligibility checks |
| Signed-in attendee | Read and manage own consent, preferences and approved memory | Own future registrations only |
| Approved organizer | Same personal rights as an attendee | Read own events and aggregates; existing permissions govern event operations |
| Assigned staff | No access to an attendee’s Twin | Future event-specific least-privilege check-in and reporting permissions |
| Support administrator | Access only for a separately approved, audited support purpose | No default access through the Twin |
| Recommendation service | Fetch a minimal, consented, user-scoped preference projection | Read eligible public fields; no organizer private tickets |
| Future tool runner | Explicit scope and confirmation per action | Recheck role, event, resource version and approval on execution |

Self-editable auth metadata is a preference input. Organizer authority comes from a database membership record and a verified session. Attendee memory never becomes organization memory automatically. Financial operations, ticket-validation overrides and acquiring permissions are outside model authority.
