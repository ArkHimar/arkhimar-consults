import test from 'node:test';
import assert from 'node:assert/strict';
import {ARCHITECTURE_STATUSES,analyseSite,calculateEstimate,estimateArea,finiteNumber,generateConceptDirections,generatePreliminaryLayout,generatePreliminaryRooms,round} from '../lib/architecture-calculators.mjs';

const closeTo = (actual,expected) => assert(Math.abs(actual - expected) < 1e-8,`${actual} != ${expected}`);

test('architecture statuses preserve the required project lifecycle',() => {
  assert.deepEqual(ARCHITECTURE_STATUSES,['Draft','Briefing','Concept Development','Design Development','Presentation','Review','Approved','Archived']);
});

test('estimate scenarios isolate items and apply fees then contingency deterministically',() => {
  const result = calculateEstimate([
    {category:'Structure',quantity:2,unitRate:100,labourRate:20,scenario:'base'},
    {category:'Envelope',quantity:1,unitRate:500,labourRate:50,scenario:'alternative'}
  ],10,10);
  closeTo(result.base.materials,200);closeTo(result.base.labour,40);closeTo(result.base.construction,240);
  closeTo(result.base.professionalFees,24);closeTo(result.base.contingency,26.4);closeTo(result.base.total,290.4);
  closeTo(result.alternative.construction,550);closeTo(result.alternative.total,665.5);
  assert.equal(result.base.itemCount,1);assert.equal(result.alternative.itemCount,1);closeTo(result.base.categories.Structure.total,240);
});

test('estimate inputs are finite, non-negative and rates are capped',() => {
  const result = calculateEstimate([{category:'',quantity:-4,unitRate:'invalid',labourRate:-10,scenario:'unexpected'},{quantity:2,unitRate:50,labourRate:10,scenario:'base'}],500,-20);
  closeTo(result.base.materials,100);closeTo(result.base.labour,20);closeTo(result.base.professionalFees,120);closeTo(result.base.contingency,0);closeTo(result.base.total,240);
  assert.equal(result.base.categories.Uncategorised.total,120);assert.equal(result.alternative.itemCount,0);
});

test('area and numeric helpers reject invalid or negative dimensions',() => {
  assert.equal(finiteNumber('12.5'),12.5);assert.equal(finiteNumber('bad',7),7);assert.equal(round(1.005),1.01);
  assert.equal(estimateArea([{width:3,depth:4},{width:-2,depth:8},{width:'bad',depth:5}]),12);
});

test('room generation honours requested names, zones and explicit dimensions',() => {
  const rooms = generatePreliminaryRooms({buildingType:'Detached house',buildingWidth:12,buildingDepth:12,spaces:'Living room (4×5 m), Main bedroom, Bathroom, Circulation'});
  assert.deepEqual(rooms.map(room => room.name),['Living room','Main bedroom','Bathroom','Circulation']);
  assert.equal(rooms[0].width,4);assert.equal(rooms[0].depth,5);assert.equal(rooms[1].zone,'Private');assert.equal(rooms[2].zone,'Service');assert.equal(rooms[3].zone,'Circulation');
});

test('preliminary layout fits ordinary briefs or exposes extreme overflow',() => {
  const brief = {buildingType:'Detached house',buildingWidth:10,buildingDepth:12,spaces:'Living room, Kitchen, Dining room, Main bedroom, Bedroom 2, Bathroom, Family lounge, Utility'};
  const layout = generatePreliminaryLayout(brief);assert(layout.note.length > 20);assert(layout.scale > 0 && layout.scale <= 1);
  if (layout.scale >= .65) for (const room of layout.rooms) {assert(room.x + room.width <= 10.06,room.name);assert(room.y + room.depth <= 12.06,room.name);}
  const extreme = generatePreliminaryLayout({buildingWidth:4,buildingDepth:4,spaces:Array.from({length:24},(_,index) => `Living room ${index + 1}`).join(',')});
  assert(extreme.scale < .65);assert(extreme.note.includes('exceeds'));assert(extreme.rooms.some(room => room.x + room.width > 4.05 || room.y + room.depth > 4.05));
});

test('local concepts are labelled deterministic drafts and use supplied brief fields',() => {
  const concepts = generateConceptDirections({style:'Tropical modern',buildingType:'Duplex',floors:2,buildingWidth:12,buildingDepth:10,spaces:'Living room, Study'});
  assert.equal(concepts.length,3);assert(concepts.every(concept => concept.source === 'local-rules' && concept.status === 'draft'));
  assert(concepts[0].summary.includes('tropical modern'));assert(concepts[0].summary.includes('2-storey duplex'));assert(concepts[0].features.some(feature => feature.includes('Living room, Study')));
});

test('site analysis separates supplied facts, general guidance and missing information',() => {
  const empty = analyseSite({});assert(empty.some(item => item.title === 'Confirm the site location' && item.source === 'missing-information'));
  assert(empty.some(item => item.title === 'No permission or setback inferred' && item.source === 'missing-information'));
  assert(empty.some(item => item.text.includes('Nigerian') && item.source === 'general-guidance'));
  const supplied = analyseSite({address:'Client-supplied address',plotWidth:18,plotDepth:30,orientation:'East',access:'South access',context:'Low-rise neighbours',constraints:'Verified easement',conditions:'Observed levels'});
  assert(supplied.some(item => item.text === 'Client-supplied address' && item.source === 'supplied-fact'));
  assert(supplied.some(item => item.text.includes('18 m × 30 m') && item.source === 'supplied-fact'));
  assert(supplied.some(item => item.text === 'Verified easement' && item.source === 'supplied-fact'));
  assert(supplied.every(item => ['supplied-fact','general-guidance','missing-information'].includes(item.source)));
});
