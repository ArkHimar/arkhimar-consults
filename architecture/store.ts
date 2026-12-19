import {analyseSite, generateConceptDirections, generatePreliminaryLayout, round} from '../lib/architecture-calculators.mjs';
import {IMAGE_LIBRARY} from './data';
import type {ArchitectureProject, Brief, CostEstimate, FloorPlan, ProjectAsset, WorkspaceState} from './types';
import {normaliseBoxModel} from '../lib/model-data.mjs';

export const STORAGE_KEY = 'arkhimar.architecture.workspace.v1';
export const uid = (prefix = 'item') => `${prefix}-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
export const isoNow = () => new Date().toISOString();
const daysFromNow = (days: number) => {const date = new Date();date.setDate(date.getDate() + days);return date.toISOString();};
const dateOnly = (days: number) => daysFromNow(days).slice(0, 10);

export const emptyBrief = (): Brief => ({
  description: '', buildingType: 'Detached house', floors: 1, occupancy: '', plotWidth: 15, plotDepth: 30,
  buildingWidth: 10, buildingDepth: 12, style: 'Tropical modern', spaces: '', budget: 0, currency: 'NGN', requirements: ''
});

export function blankProject(values: Partial<ArchitectureProject> & Pick<ArchitectureProject, 'name'>): ArchitectureProject {
  const now = isoNow(),id = (typeof values.id === 'string' ? values.id.trim() : '') || uid('project');
  const brief = {...emptyBrief(), budget: values.budget || 0, currency: values.currency || 'NGN', buildingType: values.type || 'Detached house', description: values.description || ''};
  const project = {
    id, reference: values.reference || `AR-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 900) + 100)}`,
    clientName: values.clientName || '', clientEmail: values.clientEmail || '', type: values.type || 'Detached house',
    location: values.location || '', description: values.description || '', status: values.status || 'Draft', team: values.team || '',
    budget: values.budget || 0, currency: values.currency || 'NGN', startDate: values.startDate || dateOnly(0), dueDate: values.dueDate || dateOnly(90),
    createdAt: now, updatedAt: now, image: values.image || IMAGE_LIBRARY[0], demo: false, notes: '', brief,
    concepts: [], floorPlans: [], boxModels: [], moodboards: [], materials: [], siteAnalysis: null, costEstimates: [], presentations: [],
    visualisation: {floors: brief.floors, width: brief.buildingWidth, depth: brief.buildingDepth, floorHeight: 3.2, material: 'Warm mineral render', lighting: 75, autoRotate: false, modelName: ''},
    residential: null, cinematicRenders: [], marketing: null, assets: [], activities: [{id: uid('activity'), text: 'Project created', module: 'Projects', createdAt: now}], ...values
  };
  return {...project, id, name: values.name, brief: {...brief, ...(values.brief || {})}};
}

function demoAsset(name: string, url: string, folder: string, index: number): ProjectAsset {
  return {id: `demo-asset-${index}-${name.replace(/\W/g, '')}`, name, url, type: 'image/jpeg', size: 0, folder, description: 'Illustrative ArkHimar reference photography — demo asset', version: 1, createdAt: daysFromNow(-20 + index)};
}

function makeDemoProject(index: number): ArchitectureProject {
  const isHouse = index === 0, isOffice = index === 1;
  const name = isHouse ? 'Ikoyi Courtyard House' : isOffice ? 'Yaba Creative Offices' : 'Abuja Garden Apartments';
  const type = isHouse ? 'Duplex' : isOffice ? 'Office' : 'Apartment';
  const now = daysFromNow(-index * 3);
  const brief: Brief = {
    description: isHouse ? 'A family home arranged around shaded outdoor rooms, with flexible work and guest spaces.' : isOffice ? 'An adaptable workplace for a growing creative team with a welcoming public reception.' : 'A small residential community with garden access, practical parking and durable shared amenities.',
    buildingType: type, floors: isHouse ? 2 : isOffice ? 3 : 2, occupancy: isHouse ? 'Family of five + occasional guests' : isOffice ? '48 staff + 12 visitors' : '12 households',
    plotWidth: isHouse ? 18 : isOffice ? 24 : 32, plotDepth: isHouse ? 30 : isOffice ? 28 : 40,
    buildingWidth: isHouse ? 12 : isOffice ? 18 : 22, buildingDepth: isHouse ? 10 : isOffice ? 14 : 12,
    style: isHouse ? 'Tropical modern' : isOffice ? 'Industrial' : 'African-inspired contemporary',
    spaces: isHouse ? 'Living room, Kitchen, Dining room, Main bedroom, Bedroom 2, Bedroom 3, Family lounge, Study, Utility, 3 Bathrooms' : isOffice ? 'Reception, Open office, Meeting room, Private office, Kitchenette, Washroom, Store' : 'Living room, Kitchen, Main bedroom, Bedroom 2, Bathroom, Balcony',
    budget: isHouse ? 285000000 : isOffice ? 420000000 : 360000000, currency: 'NGN',
    requirements: isHouse ? 'Cross-ventilation, shaded terraces, a ground-floor guest suite and room for a future studio.' : isOffice ? 'Flexible work settings, acoustic privacy, prominent reception and low operational energy.' : 'Universal access, secure arrival, communal garden and phased development.'
  };
  const base = blankProject({name, reference: `AR-26-00${index + 1}`, clientName: isHouse ? 'Adaeze & Tunde Bello' : isOffice ? 'Northline Studio' : 'Garden City Homes', clientEmail: 'demo@example.com', type, location: isHouse ? 'Ikoyi, Lagos' : isOffice ? 'Yaba, Lagos' : 'Maitama, Abuja', description: brief.description, status: isHouse ? 'Design Development' : isOffice ? 'Concept Development' : 'Briefing', team: isHouse ? 'ArkHimar Studio · Demo team' : 'Demo project team', budget: brief.budget, currency: 'NGN', startDate: dateOnly(-30 + index * 5), dueDate: dateOnly(120 - index * 20), image: IMAGE_LIBRARY[index], brief});
  base.id = `demo-project-${index + 1}`;base.demo = true;base.createdAt = daysFromNow(-40 + index * 4);base.updatedAt = now;
  base.concepts = index < 2 ? generateConceptDirections(brief).map((concept, conceptIndex) => ({...concept, id: `demo-concept-${index}-${conceptIndex}`, createdAt: daysFromNow(-8 + conceptIndex), status: conceptIndex === 0 && isHouse ? 'approved' : 'draft'})) : [];
  if (index < 2) {
    const layout = generatePreliminaryLayout(brief),rooms = layout.rooms;
    const plan: FloorPlan = {id: `demo-plan-${index}`, name: 'Ground floor · Planning study', floor: 1, floors: brief.floors, plotWidth: brief.plotWidth, plotDepth: brief.plotDepth, buildingWidth: brief.buildingWidth, buildingDepth: brief.buildingDepth, rooms, layoutNote:layout.note, layoutScale:layout.scale, updatedAt: now};
    base.floorPlans = [plan];
    const area = Math.round(brief.buildingWidth * brief.buildingDepth * brief.floors);
    const estimate: CostEstimate = {id: `demo-estimate-${index}`, name: 'Preliminary construction estimate', currency: 'NGN', area, professionalFee: 8, contingency: 10, updatedAt: now, items: [
      {id:uid('cost'),description:'Substructure and reinforced concrete frame',category:'Structure',quantity:area,unit:'m²',unitRate:isHouse?95000:110000,labourRate:isHouse?38000:42000,scenario:'base'},
      {id:uid('cost'),description:'External walls and mineral render',category:'Envelope',quantity:Math.round(area*.65),unit:'m²',unitRate:28000,labourRate:12000,scenario:'base'},
      {id:uid('cost'),description:'Aluminium windows and glazed doors',category:'Envelope',quantity:Math.round(area*.18),unit:'m²',unitRate:95000,labourRate:18000,scenario:'base'},
      {id:uid('cost'),description:'Roof structure, covering and rainwater goods',category:'Roof',quantity:Math.round(area/brief.floors),unit:'m²',unitRate:52000,labourRate:21000,scenario:'base'},
      {id:uid('cost'),description:'Interior joinery and timber doors',category:'Interiors',quantity:area,unit:'m²',unitRate:32000,labourRate:14000,scenario:'base'},
      {id:uid('cost'),description:'Mechanical, electrical and plumbing allowance',category:'Services',quantity:area,unit:'m²',unitRate:48000,labourRate:22000,scenario:'base'},
      {id:uid('cost'),description:'Alternative: high-performance solar-control glazing',category:'Envelope',quantity:Math.round(area*.18),unit:'m²',unitRate:125000,labourRate:20000,scenario:'alternative'},
      {id:uid('cost'),description:'Alternative: timber screen package',category:'Envelope',quantity:Math.round(area*.12),unit:'m²',unitRate:68000,labourRate:24000,scenario:'alternative'}
    ]};
    base.costEstimates = [estimate];
  }
  if (isHouse) {
    base.moodboards = [{id:'demo-moodboard-1',title:'Courtyard living · Warm natural palette',roomType:'Living room',style:'Tropical modern',palette:['#E8E1D5','#B7A58C','#65705B','#2E332E','#A66A45'],materials:['Iroko Timber Battens','Mineral Concrete Render','Natural stone'],furniture:'Low-profile linen seating, solid timber tables and woven natural-fibre accents.',lighting:'Diffuse ambient light, warm 2700–3000K task lighting and shaded exterior lanterns.',images:[IMAGE_LIBRARY[2],IMAGE_LIBRARY[4],IMAGE_LIBRARY[0]],notes:'Keep the palette quiet so landscape and changing daylight remain the focus.',createdAt:daysFromNow(-2)}];
    base.materials = [{materialId:'concrete-render',quantity:420,notes:'External walls — sample allowance'},{materialId:'iroko-timber',quantity:85,notes:'Verandah screens — confirm sizes'},{materialId:'low-e-glass',quantity:48,notes:'West and east glazing study'}];
    base.siteAnalysis = {address:'Ikoyi, Lagos — illustrative demo address',plotWidth:18,plotDepth:30,orientation:'Main garden facing east',access:'One pedestrian and one vehicular entrance from the south',context:'Low-rise residential neighbours; mature trees along the eastern edge',constraints:'Demo only: underground services and exact levels not supplied',conditions:'Flat terrain assumed for demonstration; not a survey fact',findings:[],updatedAt:now};
    base.siteAnalysis.findings = analyseSite(base.siteAnalysis);
    base.presentations = [{id:'demo-presentation-1',title:'Ikoyi Courtyard House · Concept Review',template:'Editorial portfolio',accent:'#B86B42',font:'syne',updatedAt:now,pages:[
      {id:uid('page'),type:'Cover',title:'Ikoyi Courtyard House',body:'Architecture & Spatial Lab · Concept review\nIkoyi, Lagos · Illustrative demo project',image:IMAGE_LIBRARY[0],layout:'full-image'},
      {id:uid('page'),type:'Design brief',title:'A home organised around landscape',body:'A shaded family home that balances shared living, quiet private rooms and flexible work. The concept prioritises cross-ventilation, useful outdoor rooms and a restrained material palette.',image:IMAGE_LIBRARY[4],layout:'image-right'},
      {id:uid('page'),type:'Concept statement',title:'Courtyard & Cross-Ventilation',body:base.concepts[0]?.approach || '',image:IMAGE_LIBRARY[3],layout:'image-left'},
      {id:uid('page'),type:'Material palette',title:'Materiality rooted in climate',body:'Mineral render · Iroko timber · Natural stone · Solar-control glazing\n\nAll selections are conceptual and require performance, availability and cost verification.',image:'/architecture/assets/textures/timber.svg',layout:'image-right'},
      {id:uid('page'),type:'Next steps',title:'Develop with verified information',body:'Confirm measured survey, levels, north point, drainage and planning requirements. Coordinate structure and services before treating any layout as construction information.',image:IMAGE_LIBRARY[1],layout:'editorial'}
    ]}];
    base.marketing = {title:'Ikoyi Courtyard House',propertyType:'4-bedroom duplex',location:'Ikoyi, Lagos',price:285000000,currency:'NGN',status:'Concept preview',description:'A climate-conscious family home conceived around shaded courtyards, flexible living spaces and a restrained palette of mineral render, timber and natural stone.',features:['4 bedrooms','Private garden','Cross-ventilated living spaces','Covered outdoor rooms','Flexible study'],highlights:'An illustrative property narrative generated from the demo project brief.',images:[IMAGE_LIBRARY[0],IMAGE_LIBRARY[2],IMAGE_LIBRARY[3]],updatedAt:now};
  }
  base.assets = [demoAsset(isHouse?'courtyard-house.jpg':isOffice?'creative-offices.jpg':'garden-apartments.jpg',IMAGE_LIBRARY[index],'Reference images',index),demoAsset('studio-drawings.jpg',IMAGE_LIBRARY[4],'References',index+5),demoAsset('interior-study.jpg',IMAGE_LIBRARY[2],'Interiors',index+8)];
  base.activities = [{id:uid('activity'),text:index===0?'Concept presentation updated':index===1?'Preliminary floor plan saved':'Project brief started',module:index===0?'Presentations':index===1?'Floor Plans':'Projects',createdAt:now},{id:uid('activity'),text:'Illustrative sample project loaded',module:'Overview',createdAt:daysFromNow(-4-index)}];
  return base;
}

export function createDemoState(): WorkspaceState {
  const projects = [makeDemoProject(0),makeDemoProject(1),makeDemoProject(2)];
  return {version: 1, projects, activeProjectId: projects[0].id, settings: {designerName: 'Guest Designer', email: '', currency: 'NGN', reduceMotion: false, cloudAI: false}};
}

const objectValue = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
const arrayValue = <T,>(value: unknown) => Array.isArray(value) ? value as T[] : [];

export function normaliseProject(project: Partial<ArchitectureProject>): ArchitectureProject {
  const input = objectValue(project) as Partial<ArchitectureProject>,safeName = typeof input.name === 'string' && input.name.trim() ? input.name : 'Untitled project';
  const base = blankProject({...input,id:typeof input.id === 'string' && input.id.trim() ? input.id : undefined,name:safeName});
  const statuses: ArchitectureProject['status'][] = ['Draft','Briefing','Concept Development','Design Development','Presentation','Review','Approved','Archived'];
  return {
    ...base,...input,id:base.id,name:safeName,reference:typeof input.reference === 'string' && input.reference.trim() ? input.reference : base.reference,
    status:statuses.includes(input.status as ArchitectureProject['status']) ? input.status as ArchitectureProject['status'] : base.status,
    brief:{...emptyBrief(),...base.brief,...objectValue(input.brief)},concepts:arrayValue(input.concepts),floorPlans:arrayValue(input.floorPlans),boxModels:arrayValue(input.boxModels).map(normaliseBoxModel),moodboards:arrayValue(input.moodboards),materials:arrayValue(input.materials),
    siteAnalysis:input.siteAnalysis && typeof input.siteAnalysis === 'object' ? input.siteAnalysis : null,costEstimates:arrayValue(input.costEstimates),presentations:arrayValue(input.presentations),
    visualisation:{...base.visualisation,...objectValue(input.visualisation)},residential:input.residential && typeof input.residential === 'object' ? input.residential : null,cinematicRenders:arrayValue(input.cinematicRenders),marketing:input.marketing && typeof input.marketing === 'object' ? input.marketing : null,
    assets:arrayValue<ProjectAsset>(input.assets).map(asset => ({...asset,id:typeof asset.id === 'string' && asset.id ? asset.id : uid('asset'),history:arrayValue(asset.history)})),
    activities:arrayValue(input.activities),demo:Boolean(input.demo)
  } as ArchitectureProject;
}

export function loadLocalState(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed.version === 1 && Array.isArray(parsed.projects)) {
        const projects = parsed.projects.map(normaliseProject),activeProjectId = projects.some(project => project.id === parsed.activeProjectId) ? parsed.activeProjectId : projects[0]?.id || '';
        return {...parsed,projects,activeProjectId,settings:{...createDemoState().settings,...objectValue(parsed.settings)}};
      }
    }
  } catch (error) {console.warn('Architecture workspace could not be restored', error);}
  return createDemoState();
}

export function saveLocalState(state: WorkspaceState, key = STORAGE_KEY) {
  localStorage.setItem(key, JSON.stringify(state));
}

export function addActivity(project: ArchitectureProject, text: string, module: string) {
  project.activities.unshift({id: uid('activity'), text, module, createdAt: isoNow()});
  project.activities = project.activities.slice(0, 60);
  project.updatedAt = isoNow();
}

export function newFloorPlan(project: ArchitectureProject, floor = 1): FloorPlan {
  const layout = generatePreliminaryLayout(project.brief);
  return {id: uid('plan'), name: `Floor ${floor} · Planning study`, floor, floors: project.brief.floors, plotWidth: project.brief.plotWidth, plotDepth: project.brief.plotDepth, buildingWidth: project.brief.buildingWidth, buildingDepth: project.brief.buildingDepth, rooms: layout.rooms, layoutNote:layout.note, layoutScale:layout.scale, updatedAt: isoNow()};
}

export function newEstimate(project: ArchitectureProject): CostEstimate {
  return {id: uid('estimate'), name: 'Preliminary construction estimate', currency: project.currency || 'NGN', area: Math.round(project.brief.buildingWidth * project.brief.buildingDepth * project.brief.floors), items: [], professionalFee: 8, contingency: 10, updatedAt: isoNow()};
}

export function projectProgress(project: ArchitectureProject) {
  const checks = [Boolean(project.description), Boolean(project.brief.spaces), project.concepts.length > 0, project.floorPlans.length > 0, project.materials.length > 0, project.costEstimates.length > 0, project.presentations.length > 0];
  return Math.round(checks.filter(Boolean).length / checks.length * 100);
}

export function formatFileSize(bytes: number) {
  if (!bytes) return 'Reference asset';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${round(bytes / 1024)} KB`;
  return `${round(bytes / 1048576)} MB`;
}
