import {IMAGE_LIBRARY, MATERIALS} from '../data';
import {emptyBrief, isoNow, uid} from '../store';
import type {ArchitectureProject, CostEstimate, MarketingListing, Moodboard, Presentation, SiteAnalysis, WorkspaceState} from '../types';
import {e, emptyState, icon, safeUrl} from '../ui';

export interface UIState {
  studioTab: 'concepts'|'residential'|'cinematic'|'history';
  conceptCompare: string[];
  generatedImage: {url:string;prompt:string;provider:string} | null;
  cinematicId: string;
  cinematicMode: 'quick'|'guided';
  cinematicPrompt: string;
  cinematicReferenceId: string;
  cinematicAspectRatio: string;
  cinematicResolution: '1K'|'2K'|'4K';
  cinematicGeometryLock: boolean;
  cinematicGeneratedImage: {url:string;prompt:string;provider:string;mimeType:string;sessionId:string} | null;
  floorPlanId: string;
  selectedRoomId: string;
  viewerMode: 'massing'|'modeler'|'boxes';
  boxModelId: string;
  selectedBoxElementId: string;
  boxTool: 'select'|'move'|'rotate'|'scale';
  boxModelTab: 'element'|'project'|'structure'|'data'|'interoperability';
  boxReferenceName: string;
  boxReferenceVisible: boolean;
  interiorDraft: Moodboard | null;
  interiorAlternatives: Moodboard[];
  moodboardCompare: string[];
  materialCategory: string;
  materialQuery: string;
  materialCompare: string[];
  siteDraft: Partial<SiteAnalysis>;
  costEstimateId: string;
  costScenario: 'base'|'alternative';
  presentationId: string;
  presentationPageId: string;
  marketingDraft: MarketingListing | null;
  settingsSection: 'profile'|'integrations'|'data';
  projectTab: 'modules'|'assets'|'details';
  assetFolder: string;
  projectQuery: string;
  projectStatus: string;
  notificationsRead: boolean;
  cloudAIStatus: {configured:boolean;text:boolean;image:boolean;provider:string;imageModel?:string} | null;
  commandIndex: number;
  [key:string]: any;
}

export interface ViewContext {
  state: WorkspaceState;
  projects: ArchitectureProject[];
  project?: ArchitectureProject;
  mode: 'local'|'cloud';
  cloudAvailable: boolean;
  ui: UIState;
  cloudEmail?: string;
  workspaceName?: string;
}

export const placeholderImage = '/architecture/assets/image-placeholder.svg';
export function imageTag(reference: string, alt = '', className = '') {
  const assetReference = reference.startsWith('asset:');
  const source = assetReference ? placeholderImage : reference || placeholderImage;
  return `<img class="${e(className)}" src="${safeUrl(source)}" data-image-ref="${e(reference)}" alt="${e(alt)}" loading="lazy">`;
}
export function noProject(module: string) {
  return emptyState('Create a project to begin',`${module} connects to a unified architectural project. Create a project or open an existing one to continue.`,'<button class="button primary" data-action="create-project">Create project</button>','folder');
}
export function activeEstimate(project: ArchitectureProject, ui: UIState): CostEstimate | undefined {
  return project.costEstimates.find(estimate => estimate.id === ui.costEstimateId) || project.costEstimates[0];
}
export function activePresentation(project: ArchitectureProject, ui: UIState): Presentation | undefined {
  return project.presentations.find(presentation => presentation.id === ui.presentationId) || project.presentations[0];
}
export function defaultSiteDraft(project: ArchitectureProject): Partial<SiteAnalysis> {
  return project.siteAnalysis ? {...project.siteAnalysis} : {address:project.location,plotWidth:project.brief.plotWidth,plotDepth:project.brief.plotDepth,orientation:'',access:'',context:'',constraints:'',conditions:'',findings:[]};
}
export function defaultResidential(project: ArchitectureProject) {
  return project.residential || {referenceImage:project.image,style:project.brief.style,facade:'Recessed vertical fins and deep shaded openings',roofing:'Lightweight insulated roof with deep overhangs',openings:'Opposing openable windows with external solar control',materials:'Mineral render, natural timber and solar-control glazing',lighting:'Warm late-afternoon lighting study',landscape:'Native planted edges, shade trees and permeable paving',prompt:'',updatedAt:isoNow()};
}
export function defaultMarketing(project: ArchitectureProject): MarketingListing {
  return project.marketing ? {...project.marketing,features:[...project.marketing.features],images:[...project.marketing.images]} : {title:project.name,propertyType:project.type,location:project.location,price:project.budget,currency:project.currency,status:'Coming soon',description:project.description,features:project.brief.spaces.split(/[,\n]/).map(value => value.trim()).filter(Boolean).slice(0,6),highlights:project.brief.requirements,images:[project.image,...IMAGE_LIBRARY.filter(image => image !== project.image).slice(0,2)],updatedAt:isoNow()};
}
export function defaultInterior(project: ArchitectureProject): Moodboard {
  return project.moodboards[0] ? JSON.parse(JSON.stringify(project.moodboards[0])) : {id:uid('moodboard-draft'),title:`${project.brief.style} ${project.type.toLowerCase()} interior`,roomType:'Living room',style:project.brief.style,palette:['#E8E1D5','#B7A58C','#65705B','#2E332E','#A66A45'],materials:['Mineral Concrete Render','Iroko Timber Battens','Natural stone'],furniture:'Low-profile natural-fibre seating, solid timber tables and crafted accents.',lighting:'Diffuse ambient light with warm task lighting and shaded exterior lanterns.',images:[IMAGE_LIBRARY[2],IMAGE_LIBRARY[4],IMAGE_LIBRARY[0],IMAGE_LIBRARY[3]],notes:'Developed locally from the selected room and style. Refine with project-specific dimensions, performance requirements and client approval.',createdAt:isoNow()};
}
export function materialName(id: string) {return MATERIALS.find(material => material.id === id)?.name || id;}
export function projectStatusOptions(selected: string) {return ['Draft','Briefing','Concept Development','Design Development','Presentation','Review','Approved','Archived'].map(status => `<option ${status === selected ? 'selected' : ''}>${status}</option>`).join('');}
export function briefCompleteness(project: ArchitectureProject) {const brief = {...emptyBrief(),...project.brief};const fields = [brief.description,brief.occupancy,brief.spaces,brief.requirements,brief.plotWidth,brief.buildingWidth];return Math.round(fields.filter(Boolean).length / fields.length * 100);}
export function moduleIcon(name: string) {return `<span data-icon="${e(name)}">${icon(name)}</span>`;}
