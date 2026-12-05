export const architectGuide = {
  route: '/resources/architecture/architects-project-guide',
  title: 'Architect’s Project Guide for Lagos',
  summary: 'Answers for architects and project teams on Lagos planning permits, site due diligence, coordinated drawings, construction records and building handover.',
  reviewed: '2026-12-05',
};

const sources = {
  planning: ['Lagos State Physical Planning Permit Regulations', 'https://www.epp.lagosstate.gov.ng/regulations/REVISED_LASPPPA_REGULATION_2019_1.pdf'],
  checklist: ['Lagos State planning-permit document matrix', 'https://www.epp.lagosstate.gov.ng/standards/Fees_and_Checklist.pdf#page=2'],
  control: ['Lagos State Building Control Agency guidance', 'https://lasbca.lagosstate.gov.ng/faq/'],
  registration: ['Architects Registration Council of Nigeria status checker', 'https://arconigeria.gov.ng/verify-architect/'],
  land: ['Lagos State electronic land portal', 'https://landonline.lagosstate.gov.ng/'],
  riba: ['RIBA Plan of Work and Design Responsibility Matrix', 'https://www.riba.org/work/insights-and-resources/riba-plan-of-work/'],
  cde: ['IMI Framework guidance on common data environments', 'https://www.ukbimframework.org/resources/'],
  schedule: ['GAO Schedule Assessment Guide', 'https://www.gao.gov/products/gao-16-89g'],
  cost: ['GAO Cost Estimating and Assessment Guide', 'https://www.gao.gov/products/gao-20-195g'],
  commissioning: ['Whole Building Design Guide on commissioning documents', 'https://legacy.wbdg.org/building-commissioning/commissioning-documents'],
  pert: ['Scheduling Guide for Program Managers, PERT method', 'https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/Scheduling%20Guide%20for%20Program%20Managers%20Oct%202001.pdf#page=45'],
};

export const architectGuideSections = [
  {
    id: 'site-and-approvals',
    title: 'Site due diligence and Lagos approvals',
    questions: [
      {
        id: 'site-feasibility',
        question: 'What should an architect check before designing on a site in Lagos?',
        answer: 'Start by confirming the site boundary, legal access, intended use and planning constraints. Request the survey and available land records. Record road and service access, drainage and flood concerns, adjoining property conditions, and any need for a topographic or geotechnical survey. Carry each unresolved assumption into the brief with a named owner and a date for confirmation.',
        sources: [sources.land, sources.planning],
        link: ['Explore site consultation', '/services/site-consultation'],
      },
      {
        id: 'planning-and-building-control',
        question: 'How do LASPPPA planning permits and LASBCA building control differ?',
        answer: 'The Lagos State Physical Planning Permit Authority (LASPPPA) handles the planning permit for the proposed development. The Lagos State Building Control Agency (LASBCA) handles authorisation to commence construction, stage inspections and completion certification where applicable. Check the relevant agency’s current process for your site and proposal before scheduling mobilisation or occupation.',
        sources: [sources.planning, sources.control],
        link: ['Explore planning and approval drawings', '/services/planning-approval-drawings'],
      },
      {
        id: 'permit-documents',
        question: 'What documents are needed for a Lagos planning permit?',
        answer: 'Use the state’s document matrix for the proposed use and number of floors. It lists survey plans, proof of ownership and architectural drawings, with structural or building-services drawings, reports and clearances required in some cases. Assemble a submission register and have the project team confirm the current checklist for that property, especially for existing buildings or changes of use.',
        sources: [sources.checklist],
      },
      {
        id: 'verify-architect',
        question: 'How can I verify an architect’s registration in Nigeria?',
        answer: 'Ask for the architect’s registration number and enter it in the Architects Registration Council of Nigeria (ARCON) status checker. Confirm whose name will appear on the drawings, who will coordinate consultant information, and who will handle submissions and responses under the appointment.',
        sources: [sources.registration],
      },
    ],
  },
  {
    id: 'design-and-documentation',
    title: 'Design stages and drawing coordination',
    questions: [
      {
        id: 'project-brief',
        question: 'What should an architectural project brief contain?',
        answer: 'Record the client’s objectives, occupants, space requirements, known site constraints, working budget, programme and decision authority. Define the deliverables and acceptance criteria before design starts. For example, turn “flexible classrooms” into a stated room capacity, furniture layouts and operating requirements that the client and design team can review.',
        sources: [sources.riba],
        link: ['Build a draft architectural brief', '/tools/project-brief-builder'],
      },
      {
        id: 'drawing-stages',
        question: 'How do concept, approval and construction drawings differ?',
        answer: 'Concept drawings communicate the design intent and test options. Approval drawings provide the information requested by the reviewing authority for a particular submission. Construction drawings give the project team coordinated dimensions, details and references to schedules or specifications for the agreed work. Set the required drawings and sign-off at each stage in the appointment.',
        sources: [sources.riba, sources.checklist],
        link: ['Explore construction documentation', '/services/construction-documentation'],
      },
      {
        id: 'coordination-checks',
        question: 'What should architects coordinate with structural and MEP consultants before issuing drawings?',
        answer: 'Check grids, levels, column positions, risers, plant access, ceiling space and structural openings across disciplines. Review fire and accessibility requirements with the relevant specialists. An effective coordination register identifies the affected sheets, assigns each issue to an owner and records the revision that resolves it.',
        sources: [sources.riba],
        link: ['Explore working drawings', '/services/working-drawings'],
      },
      {
        id: 'drawing-revisions',
        question: 'How should a team manage drawing revisions and issue status?',
        answer: 'Record the drawing identifier, revision, purpose of issue, approver and recipients with each formal issue. Keep superseded sets in a controlled archive and direct site teams to the current issue. Agree which states apply to work in progress, coordination and formal publication before anyone relies on a drawing.',
        sources: [sources.cde],
      },
    ],
  },
  {
    id: 'site-and-handover',
    title: 'Site changes, inspections and handover',
    questions: [
      {
        id: 'site-requests-and-changes',
        question: 'What is the difference between an RFI and a change request on site?',
        answer: 'A request for information (RFI) asks the project team to clarify existing information. A change request records a proposed change and its implications for scope, cost, time or performance. When an RFI response changes the agreed work, link it to the change record and follow the contract’s instruction and approval process before revising the baseline.',
        sources: [sources.riba, sources.schedule],
        link: ['Explore the Project Controls Pack', '/project-management/workflow-packs/project-controls-pack'],
      },
      {
        id: 'handover-checklist',
        question: 'What information should architects collect before building handover?',
        answer: 'Agree a handover register early. Typical entries include record drawings, operation and maintenance manuals, test and commissioning reports, warranties, applicable certificates, operator training and an open defects list. Assign a person to provide and review each item. In Lagos, confirm the required completion and fitness certification with LASBCA for the project.',
        sources: [sources.commissioning, sources.control],
        link: ['Open the handover and snagging checklist', '/resources/architecture/handover-snagging-starter-checklist'],
      },
    ],
  },
];

export const projectManagementAnswers = {
  '/project-management/demo': {
    title: 'How architects can use this demo',
    questions: [
      {
        id: 'demo-design-programme',
        question: 'How do I turn an architectural brief into a project programme?',
        answer: 'Use the approved brief to define deliverables, then break the work into packages such as site investigations, concept design, statutory submissions and coordinated technical design. Assign owners and link dependencies. In the fictional Lagos Civic Learning Hub demo, use the Charter, Scope and Schedule steps to trace how an agreed output becomes scheduled work.',
        sources: [sources.riba, sources.schedule],
      },
      {
        id: 'demo-critical-path',
        question: 'What does the critical path tell an architect?',
        answer: 'The critical path identifies which chain of linked activities currently drives the finish date. If a survey is needed before concept sign-off, and sign-off precedes the submission package, a survey delay can affect the date even when other design tasks are on schedule. Recheck the path after recording progress or changing dependencies.',
        sources: [sources.schedule],
        link: ['Read the Lagos approvals and coordination guide', architectGuide.route],
      },
      {
        id: 'demo-baseline-change',
        question: 'When should an architectural project baseline change?',
        answer: 'Keep the approved scope, dates and budget as the comparison point for reporting. Record new estimates as forecasts as the team learns more. If an authorised change revises the agreed work, document the decision, related scope and schedule effects, and the new baseline version. The demo’s change and reporting steps illustrate that sequence.',
        sources: [sources.schedule, sources.cost],
      },
    ],
  },
  '/project-management/resources': {
    title: 'Project management resources for architecture teams',
    questions: [
      {
        id: 'templates-for-a-new-job',
        question: 'Which templates should an architect set up at project start?',
        answer: 'Start with a project brief, responsibility matrix, deliverables register, milestone programme and risk and decision log. The brief captures the intended outcome. The registers show who supplies information, who makes decisions and when the team needs each item. Add detailed controls as the project grows.',
        sources: [sources.riba, sources.schedule],
        link: ['Browse the Built-Environment Project Pack', '/project-management/workflow-packs/built-environment-project-pack'],
      },
      {
        id: 'architect-raid-log',
        question: 'What goes in a RAID log for a building project?',
        answer: 'Track risks, assumptions, issues and dependencies with an owner, a review date and the next action. For example, possible permit delay is a risk, an unconfirmed utility connection is an assumption, a clash already found is an issue, and receipt of a verified survey before the site plan is a dependency.',
        link: ['Explore the Project Controls Pack', '/project-management/workflow-packs/project-controls-pack'],
      },
      {
        id: 'consultant-drawing-register',
        question: 'What should a consultant drawing register include?',
        answer: 'Record each deliverable’s discipline, document number, title, planned issue, current revision, review status and person responsible. A single register helps the team see which drawing a consultant used and which issues still prevent a coordinated release.',
        sources: [sources.cde],
        link: ['Read the architects’ project guide', architectGuide.route + '#design-and-documentation'],
      },
    ],
  },
  '/project-management/tools': {
    title: 'Which project calculator should an architect use?',
    questions: [
      {
        id: 'roi-and-npv-for-design-options',
        question: 'When should I use ROI or NPV to compare building options?',
        answer: 'Use simple return on investment (ROI) for a quick comparison over a common period. Use net present value (NPV) when costs and benefits arrive at different times, such as when comparing a higher initial equipment cost with later operating savings. Apply the same analysis period, cost scope and discount-rate assumptions to each option.',
        sources: [sources.cost],
      },
      {
        id: 'cpi-and-spi',
        question: 'What do CPI and SPI mean in a construction progress report?',
        answer: 'The Cost Performance Index (CPI) divides earned value by actual cost. The Schedule Performance Index (SPI) divides earned value by planned value. With earned value of ₦8 million, actual cost of ₦10 million and planned value of ₦9 million, CPI is 0.80 and SPI is about 0.89. Validate the progress evidence and use the critical path to assess the impact on the finish date.',
        sources: [sources.cost, sources.schedule],
      },
      {
        id: 'pert-duration-estimate',
        question: 'How do I use PERT to estimate an uncertain design activity?',
        answer: 'Enter optimistic, most likely and pessimistic durations using the same unit. The weighted estimate is (optimistic + 4 × most likely + pessimistic) ÷ 6. For a consultant review estimated at 3, 5 and 9 working days, the estimate is about 5.3 working days. Put the estimate into a linked programme and track any dependencies separately.',
        sources: [sources.pert, sources.schedule],
        link: ['See the schedule step in the ArkHimar PM demo', '/project-management/demo'],
      },
    ],
  },
};
