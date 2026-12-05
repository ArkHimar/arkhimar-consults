# ArkHimar architecture content audit

Reviewed 5 December 2026.

## What the audit found

| Page | Existing coverage | Improvement |
| --- | --- | --- |
| Homepage and architecture resources | Services, client preparation, briefs, surveys, readiness and handover downloads | Link to an indexable guide for architects and project teams. |
| Planning and Approval Drawings | Service information and an enquiry path | Link to the guide’s explanation of the Lagos planning-permit and building-control roles. |
| ArkHimar PM demo | A fictional Lagos building project and guided project controls | Explain how to apply the charter, critical path and approved baseline to architectural work. |
| ArkHimar PM resources | Calculators, template library and workflow packs | Explain which records architects should create, with concrete examples of coordination and project risks. |
| ArkHimar PM tools | ROI, NPV, earned value, PERT, risk and readiness tools | Explain how to select and interpret the calculators, with worked examples in naira and working days. |

Production returned HTTP 200 for the homepage, architecture resource hub, planning service, and all three PM pages. The audited HTML contained self-referencing canonicals and indexable robots directives. The public sitemap listed 59 URLs before this change. The existing Tools metadata mentioned payback and critical-path calculators. The page provides ROI, NPV, earned value, PERT, risk scoring and project readiness. The updated metadata describes the tools available on that page.

## Editorial and search changes

- Added a Lagos guide with ten questions, a linked contents list, author attribution, an update date and citations. Official Lagos State and ARCON sources support statements about local agencies and registration. RIBA, IMI Framework and WBDG sources support design, document control and handover practices.
- Added nine distinct answers across the three PM pages. Examples use the existing demo, workflow packs and calculators. GAO and the scheduling reference hosted by NASA support the schedule and controls explanations.
- Added the guide to the canonical and sitemap pipeline with Article and BreadcrumbList structured data. The complete questions, direct answers and source links are present in the initial HTML. [Google Search Central guidance on generative AI features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- Scoped Lagos regulatory information to the responsible authorities and the property’s circumstances. Permit fees, timelines and universal checklists depend on the application and are outside this guide’s scope. [Lagos State permit document matrix](https://www.epp.lagosstate.gov.ng/standards/Fees_and_Checklist.pdf#page=2)
