# Risk register and DPIA starter

| Risk | Control and verification |
| --- | --- |
| Cross-product or cross-organizer leakage | Separate product schemas and service access; deny-by-default RLS; tests for stranger, staff, revoked and unauthenticated actors. |
| Tracking without informed choice | Default to generic recommendations; explicit opt-in; clear provenance, purpose and deletion paths. |
| Sensitive preferences or inference | Start with chosen categories and broad location; exclude health, accessibility details, exact location and inferred sensitive traits pending review. |
| Fictional, cancelled or inaccessible events | Hard eligibility filter before ranking; explanations use documented facts only. Verify eligibility after cache or provider failure. |
| Untrusted event content influencing a tool | Treat listing text and files as untrusted data; no tool invocation or redirection authority from content. |
| Offline double-check-in | Server remains authoritative; idempotent replay and per-event transaction; pending remains visibly pending. |
| Excess data in logs or provider prompts | Minimize context; avoid raw ticket codes and secrets; check log redaction and tenant separation. |
| Unstable provider availability or cost | Read-only deterministic default. New paid processing requires explicit owner approval. |

## DPIA questions to resolve before handling Twin data

- Confirm controller, processing purposes, target audiences and launch jurisdictions.
- Define each processing basis, retention limit and deletion/export responsibility.
- Confirm any processors, transfer locations and whether profiling is relevant to minors.
- Decide if sensitive preference collection is necessary at all. Obtain a privacy review before enabling it.
- Establish a contact, incident response and a measurable consent-revocation target.
