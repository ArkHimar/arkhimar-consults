export const ARCHITECTURE_STATUSES = ['Draft','Briefing','Concept Development','Design Development','Presentation','Review','Approved','Archived'];

export function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function calculateEstimate(items = [], professionalFee = 0, contingency = 0) {
  const normalised = items.map(item => ({
    ...item,
    quantity: Math.max(0, finiteNumber(item.quantity)),
    unitRate: Math.max(0, finiteNumber(item.unitRate)),
    labourRate: Math.max(0, finiteNumber(item.labourRate)),
    scenario: item.scenario === 'alternative' ? 'alternative' : 'base'
  }));
  const summarise = scenario => {
    const scoped = normalised.filter(item => item.scenario === scenario);
    const categories = {};
    let materials = 0, labour = 0;
    for (const item of scoped) {
      const materialTotal = item.quantity * item.unitRate;
      const labourTotal = item.quantity * item.labourRate;
      materials += materialTotal;
      labour += labourTotal;
      const category = item.category || 'Uncategorised';
      if (!categories[category]) categories[category] = {materials: 0, labour: 0, total: 0};
      categories[category].materials += materialTotal;
      categories[category].labour += labourTotal;
      categories[category].total += materialTotal + labourTotal;
    }
    const construction = materials + labour;
    const feeRate = Math.min(100, Math.max(0, finiteNumber(professionalFee))) / 100;
    const contingencyRate = Math.min(100, Math.max(0, finiteNumber(contingency))) / 100;
    const professionalFees = construction * feeRate;
    const contingencyAmount = (construction + professionalFees) * contingencyRate;
    return {materials, labour, construction, professionalFees, contingency: contingencyAmount, total: construction + professionalFees + contingencyAmount, categories, itemCount: scoped.length};
  };
  return {base: summarise('base'), alternative: summarise('alternative')};
}

export function estimateArea(rooms = []) {
  return rooms.reduce((sum, room) => sum + Math.max(0, finiteNumber(room.width)) * Math.max(0, finiteNumber(room.depth)), 0);
}

export function generatePreliminaryRooms(brief = {}) {
  const defaults = {
    'Detached house': ['Living room','Kitchen','Dining room','Main bedroom','Bedroom 2','Bathroom','Family lounge','Utility'],
    'Duplex': ['Living room','Kitchen','Dining room','Main bedroom','Bedroom 2','Bedroom 3','Bathroom','Family lounge','Study','Utility'],
    'Apartment': ['Living room','Kitchen','Main bedroom','Bedroom 2','Bathroom','Balcony'],
    'Office': ['Reception','Open office','Meeting room','Private office','Kitchenette','Washroom','Store'],
    'Commercial building': ['Reception','Retail space','Office','Meeting room','Washroom','Store'],
    'default': ['Living room','Kitchen','Dining room','Main bedroom','Bedroom 2','Bathroom','Circulation']
  };
  const buildingType = brief.buildingType || 'Detached house';
  const requested = String(brief.spaces || '').split(/[,\n]/).map(value => value.trim()).filter(Boolean);
  const names = requested.length ? requested : (defaults[buildingType] || defaults.default);
  const buildingWidth = Math.max(4, finiteNumber(brief.buildingWidth, 12));
  const buildingDepth = Math.max(4, finiteNumber(brief.buildingDepth, 10));
  const gap = 1.2;
  let x = 0, y = 0, rowDepth = 0;
  const rooms = names.slice(0, 24).map((rawName, index) => {
    const name = rawName.replace(/\s*\([^)]*\)\s*/g, '').trim() || `Space ${index + 1}`;
    const lower = name.toLowerCase();
    let width = /living|lounge|office|retail|reception|open/.test(lower) ? 4.8 : /kitchen|dining|meeting/.test(lower) ? 3.6 : /bath|wash|toilet|utility|store/.test(lower) ? 2.4 : /circulation|corridor|hall/.test(lower) ? 1.8 : 3.6;
    let depth = /living|lounge|office|retail|reception|open/.test(lower) ? 4.2 : /kitchen|dining|meeting/.test(lower) ? 3.6 : /bath|wash|toilet|utility|store/.test(lower) ? 2.7 : /circulation|corridor|hall/.test(lower) ? 3 : 3.6;
    const dimension = rawName.match(/(\d+(?:\.\d+)?)\s*[x×by ]\s*(\d+(?:\.\d+)?)/i);
    if (dimension) { width = finiteNumber(dimension[1], width); depth = finiteNumber(dimension[2], depth); }
    width = Math.min(buildingWidth, Math.max(1.2, width));
    depth = Math.min(buildingDepth, Math.max(1.2, depth));
    if (x > 0 && x + width > buildingWidth) { x = 0; y += rowDepth + gap; rowDepth = 0; }
    const room = {
      id: `room-${index + 1}`,
      name,
      width: round(width), depth: round(depth), x: round(x), y: round(y),
      zone: /bedroom|private|study/.test(lower) ? 'Private' : /kitchen|bath|wash|toilet|utility|store|service/.test(lower) ? 'Service' : /circulation|corridor|hall/.test(lower) ? 'Circulation' : 'Public',
      doors: /circulation|corridor/.test(lower) ? 0 : 1,
      windows: /bath|wash|toilet|utility|store|circulation|corridor/.test(lower) ? 0 : /living|bedroom|office|retail/.test(lower) ? 2 : 1
    };
    x += width + gap;
    rowDepth = Math.max(rowDepth, depth);
    return room;
  });
  return rooms;
}

export function generatePreliminaryLayout(brief = {}) {
  const rooms = generatePreliminaryRooms(brief);
  const buildingWidth = Math.max(4,finiteNumber(brief.buildingWidth,12)),buildingDepth = Math.max(4,finiteNumber(brief.buildingDepth,10));
  const usedWidth = Math.max(0,...rooms.map(room => room.x + room.width)),usedDepth = Math.max(0,...rooms.map(room => room.y + room.depth));
  if (usedWidth <= buildingWidth + .05 && usedDepth <= buildingDepth + .05) return {rooms,scale:1,note:'Deterministic blocks fit the stated envelope geometrically; room areas, adjacency and circulation remain unverified.'};
  const scale = Math.min(1,buildingWidth / Math.max(.01,usedWidth),buildingDepth / Math.max(.01,usedDepth));
  if (scale < .65) return {rooms,scale:round(scale),note:'The room programme exceeds the stated envelope. Blocks are left unscaled and visibly overflowing; reduce the programme or revise the dimensions.'};
  const fitted = rooms.map(room => ({...room,width:round(room.width * scale),depth:round(room.depth * scale),x:round(room.x * scale),y:round(room.y * scale)}));
  return {rooms:fitted,scale:round(scale),note:`Deterministic blocks scaled to ${Math.round(scale * 100)}% to fit the stated envelope. Room areas, adjacency and circulation require explicit review.`};
}

export function generateConceptDirections(brief = {}) {
  const style = brief.style || 'Contemporary';
  const type = brief.buildingType || 'Detached house';
  const floors = Math.max(1, Math.round(finiteNumber(brief.floors, 1)));
  const width = Math.max(1, finiteNumber(brief.buildingWidth, 12));
  const depth = Math.max(1, finiteNumber(brief.buildingDepth, 10));
  const area = Math.round(width * depth * floors);
  const spaces = String(brief.spaces || '').split(/[,\n]/).map(value => value.trim()).filter(Boolean);
  const spaceSummary = spaces.length ? spaces.slice(0, 5).join(', ') : 'flexible living and support spaces';
  const common = {source: 'local-rules', status: 'draft'};
  return [
    {
      ...common,
      title: 'Courtyard & Cross-Ventilation',
      summary: `A climate-led ${style.toLowerCase()} concept for a ${floors}-storey ${type.toLowerCase()}, organised around daylight, shaded thresholds and cross-ventilation.`,
      approach: 'Arrange the primary rooms along a legible central spine, with openable windows on opposing façades. Use deep reveals, a shaded veranda and a planted court where the plot dimensions permit. This is an early planning hypothesis, not a surveyed or statutorily compliant layout.',
      features: [`Approximately ${area} m² gross footprint allowance across ${floors} floor${floors === 1 ? '' : 's'}`, `Brief spaces to test: ${spaceSummary}`, 'Opposing openings and shaded outdoor rooms', 'Public zones near the arrival edge; private zones beyond the circulation spine'],
      massing: floors > 1 ? 'Two interlocking rectangular volumes with a recessed vertical circulation slot and a lightweight roof plane.' : 'A low horizontal bar with a recessed entrance, deep roof overhang and a partially open courtyard edge.',
      materials: ['Warm white mineral render','Natural timber screens','Concrete paving','High-performance glazing']
    },
    {
      ...common,
      title: 'Linear Gallery & Flexible Growth',
      summary: `A simpler ${style.toLowerCase()} direction that prioritises adaptable rooms, clear circulation and future alteration.`,
      approach: 'Consolidate service cores and wet areas to free the remaining plan for flexible use. A repeated structural grid is suggested only as a coordination assumption; spans and columns require a qualified structural engineer.',
      features: ['Consolidated service and circulation core', 'Regular planning grid for future adaptation', 'Separated noisy and quiet zones', 'Phased landscape and shading strategy'],
      massing: floors > 1 ? 'A compact stacked bar with expressed floor plates, vertical fins and a shaded roof terrace.' : 'A single rectangular gallery with a lighter secondary volume for service spaces.',
      materials: ['Board-marked concrete','Powder-coated aluminium','Timber doors','Local stone base']
    },
    {
      ...common,
      title: 'Terraced Landscape Rooms',
      summary: `An indoor–outdoor ${style.toLowerCase()} concept that treats landscape, shade and useful outdoor space as part of the brief.`,
      approach: 'Step secondary volumes to create covered terraces and planted edges. Confirm levels, drainage, boundaries and overshadowing from a proper survey before developing this direction.',
      features: ['Covered transition spaces between inside and outside', 'Potential for rainwater harvesting subject to survey', 'Shaded glazing and ventilated roof construction', 'Landscape zones aligned with principal rooms'],
      massing: 'Offset rectilinear volumes frame a sequence of courts and terraces; the highest element is held away from the main garden edge.',
      materials: ['Textured earth-tone render','Timber battens','Permeable paving','Clerestory glazing']
    }
  ];
}

export function analyseSite(input = {}) {
  const findings = [];
  const add = (category, title, text, source = 'general-guidance', tone = 'neutral') => findings.push({category, title, text, source, tone});
  const width = finiteNumber(input.plotWidth), depth = finiteNumber(input.plotDepth);
  if (input.address) add('Site identity', 'Location supplied', input.address, 'supplied-fact');
  else add('Site identity', 'Confirm the site location', 'No address or location was supplied. Do not infer planning jurisdiction or constraints.', 'missing-information', 'caution');
  if (width > 0 && depth > 0) add('Plot', 'Dimensions supplied', `${width} m × ${depth} m; approximately ${Math.round(width * depth)} m² before any survey verification.`, 'supplied-fact');
  else add('Plot', 'Verified dimensions are missing', 'Supply dimensions from a measured survey. No plot area or setback has been inferred.', 'missing-information', 'caution');
  if (input.orientation) add('Orientation', 'Orientation supplied', `The stated principal orientation is ${input.orientation}. Validate it against a north point and surveyed site plan.`, 'supplied-fact');
  else add('Orientation', 'North point required', 'Add a verified north point before locating glazing, shading or private outdoor spaces.', 'missing-information', 'caution');
  add('Sunlight & shading', 'Tropical solar control', 'For Nigerian projects, prioritise external shading to east and west glazing, useful roof overhangs and daylight without excessive heat gain. Exact shading geometry requires location, orientation and obstruction data.', 'general-guidance', 'positive');
  add('Natural ventilation', 'Cross-ventilation opportunity', 'Test opposing openable windows and avoid sealing rooms into single-aspect boxes. Security, noise, insects and rain protection must be resolved in the design.', 'general-guidance', 'positive');
  add('Drainage', 'Rainfall and runoff review', 'Allow for intense tropical rainfall, safe overland flow, roof water disposal and permeable surfaces where suitable. Soil infiltration and flood levels are unknown until investigated.', 'general-guidance', 'caution');
  if (input.access) add('Access & circulation', 'Access information supplied', input.access, 'supplied-fact');
  else add('Access & circulation', 'Access points are not confirmed', 'Record vehicle and pedestrian entrances, road widths, turning constraints and emergency access from observed or surveyed information.', 'missing-information', 'caution');
  if (input.context) add('Surrounding development', 'Context supplied', input.context, 'supplied-fact');
  else add('Surrounding development', 'Context survey required', 'Photograph and record neighbouring heights, windows, noise, views, vegetation and future development; none has been assumed.', 'missing-information', 'caution');
  if (input.constraints) add('Known constraints', 'Constraints supplied', input.constraints, 'supplied-fact', 'caution');
  if (input.conditions) add('Existing conditions', 'Conditions supplied', input.conditions, 'supplied-fact');
  add('Planning', 'No permission or setback inferred', 'Planning approval, zoning, legal setbacks, easements, building lines and other statutory requirements remain unverified. Consult the relevant Nigerian state or local planning authority and a qualified professional.', 'missing-information', 'caution');
  add('Design development', 'Next design action', 'Overlay verified survey, access, north point, levels, drainage and neighbouring constraints before testing massing or room layouts.', 'general-guidance', 'positive');
  return findings;
}

export function round(value) { return Math.round((finiteNumber(value) + Number.EPSILON) * 100) / 100; }
