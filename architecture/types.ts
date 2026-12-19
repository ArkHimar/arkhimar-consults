import type {BoxModel} from '../lib/model-data.mjs';
export type {BoxModel,ModelElement,ModelLevel,ModelLayer,ModelMaterial,ModelProperties,ModelPropertyValue,ModelVector3} from '../lib/model-data.mjs';

export type ViewId = 'overview' | 'projects' | 'studio' | 'floor-plans' | 'interiors' | 'materials' | 'site-analysis' | 'cost-estimator' | 'presentations' | 'visualisation' | 'marketing' | 'settings' | 'project';
export type ProjectStatus = 'Draft' | 'Briefing' | 'Concept Development' | 'Design Development' | 'Presentation' | 'Review' | 'Approved' | 'Archived';
export type GenerationSource = 'local-rules' | 'cloud-ai' | 'user';

export interface Brief {
  description: string;
  buildingType: string;
  floors: number;
  occupancy: string;
  plotWidth: number;
  plotDepth: number;
  buildingWidth: number;
  buildingDepth: number;
  style: string;
  spaces: string;
  budget: number;
  currency: string;
  requirements: string;
}

export interface Concept {
  id: string;
  title: string;
  summary: string;
  approach: string;
  features: string[];
  massing: string;
  materials: string[];
  source: GenerationSource;
  status: 'draft' | 'approved';
  createdAt: string;
}

export interface Room {
  id: string;
  name: string;
  width: number;
  depth: number;
  x: number;
  y: number;
  zone: 'Public' | 'Private' | 'Service' | 'Circulation';
  doors: number;
  windows: number;
  /** Conceptual extrusion height in metres; undefined uses the scene default. */
  wallHeight?: number;
}

export interface FloorPlan {
  id: string;
  name: string;
  floor: number;
  floors: number;
  plotWidth: number;
  plotDepth: number;
  buildingWidth: number;
  buildingDepth: number;
  rooms: Room[];
  layoutNote?: string;
  layoutScale?: number;
  updatedAt: string;
}

export interface Moodboard {
  id: string;
  title: string;
  roomType: string;
  style: string;
  palette: string[];
  materials: string[];
  furniture: string;
  lighting: string;
  images: string[];
  notes: string;
  createdAt: string;
}

export interface MaterialSelection {
  materialId: string;
  quantity: number;
  notes: string;
}

export interface SiteFinding {
  category: string;
  title: string;
  text: string;
  source: 'supplied-fact' | 'general-guidance' | 'missing-information';
  tone: 'positive' | 'caution' | 'neutral';
}

export interface SiteAnalysis {
  address: string;
  plotWidth: number;
  plotDepth: number;
  orientation: string;
  access: string;
  context: string;
  constraints: string;
  conditions: string;
  findings: SiteFinding[];
  updatedAt: string;
}

export interface CostItem {
  id: string;
  description: string;
  category: string;
  quantity: number;
  unit: string;
  unitRate: number;
  labourRate: number;
  scenario: 'base' | 'alternative';
}

export interface CostEstimate {
  id: string;
  name: string;
  currency: string;
  area: number;
  items: CostItem[];
  professionalFee: number;
  contingency: number;
  updatedAt: string;
}

export interface PresentationPage {
  id: string;
  type: string;
  title: string;
  body: string;
  image: string;
  layout: 'editorial' | 'image-left' | 'image-right' | 'full-image';
}

export interface Presentation {
  id: string;
  title: string;
  template: string;
  accent: string;
  font: 'syne' | 'serif' | 'sans';
  pages: PresentationPage[];
  updatedAt: string;
}

export interface VisualisationSettings {
  floors: number;
  width: number;
  depth: number;
  floorHeight: number;
  material: string;
  lighting: number;
  autoRotate: boolean;
  modelName: string;
}

export interface ResidentialStudy {
  referenceImage: string;
  style: string;
  facade: string;
  roofing: string;
  openings: string;
  materials: string;
  lighting: string;
  landscape: string;
  prompt: string;
  updatedAt: string;
}

export interface CinematicRender {
  id: string;
  mode: 'quick' | 'guided';
  stage: 'materials' | 'environment' | 'base' | 'ready' | 'complete';
  prompt: string;
  materialAssetId?: string;
  materialAnalysis?: string;
  materialAnalysisSource?: 'manual' | 'cloud-ai';
  environmentAssetId?: string;
  environmentType?: 'random-reference' | 'actual-site-photo';
  environmentAnalysis?: string;
  environmentAnalysisSource?: 'manual' | 'cloud-ai';
  baseAssetId?: string;
  geometryLock: boolean;
  sourceConfirmed?: boolean;
  aspectRatio: string;
  resolution: '1K' | '2K' | '4K';
  outputStatus?: 'unapproved' | 'approved';
  provider?: string;
  jobId?: string;
  resultAssetId?: string;
  geometryReviewed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingListing {
  title: string;
  propertyType: string;
  location: string;
  price: number;
  currency: string;
  status: string;
  description: string;
  features: string[];
  highlights: string;
  images: string[];
  updatedAt: string;
}

export interface AssetVersion {
  version: number;
  createdAt: string;
  name: string;
  size: number;
  storagePath?: string;
  localKey?: string;
}

export interface ProjectAsset {
  id: string;
  name: string;
  type: string;
  size: number;
  folder: string;
  description: string;
  version: number;
  createdAt: string;
  url?: string;
  storagePath?: string;
  history?: AssetVersion[];
}

export interface ProjectActivity {
  id: string;
  text: string;
  createdAt: string;
  module: string;
}

export interface ArchitectureProject {
  id: string;
  reference: string;
  name: string;
  clientName: string;
  clientEmail: string;
  type: string;
  location: string;
  description: string;
  status: ProjectStatus;
  statusBeforeArchive?: ProjectStatus;
  team: string;
  budget: number;
  currency: string;
  startDate: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  image: string;
  demo: boolean;
  notes: string;
  brief: Brief;
  concepts: Concept[];
  floorPlans: FloorPlan[];
  boxModels: BoxModel[];
  moodboards: Moodboard[];
  materials: MaterialSelection[];
  siteAnalysis: SiteAnalysis | null;
  costEstimates: CostEstimate[];
  presentations: Presentation[];
  visualisation: VisualisationSettings;
  residential: ResidentialStudy | null;
  cinematicRenders: CinematicRender[];
  marketing: MarketingListing | null;
  assets: ProjectAsset[];
  activities: ProjectActivity[];
  cloudVersion?: number;
  workspaceId?: string;
}

export interface WorkspaceSettings {
  designerName: string;
  email: string;
  currency: string;
  reduceMotion: boolean;
  cloudAI: boolean;
}

export interface WorkspaceState {
  version: number;
  projects: ArchitectureProject[];
  activeProjectId: string;
  settings: WorkspaceSettings;
}

export interface ToastMessage {
  title: string;
  copy?: string;
  tone?: 'success' | 'error' | 'info';
}
