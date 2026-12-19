import type {ArchitectureApp} from './app';
import type {ArchitectureProject, CinematicRender} from './types';
import {isoNow, uid} from './store';
import {CINEMATIC_ASPECT_RATIOS,CINEMATIC_RESOLUTIONS,validCinematicOption} from '../lib/cinematic-render.mjs';
import {analyseCinematicEnvironment,analyseCinematicMaterial,generateCinematicCloudImage} from './backend';
import {fileToDataUrl,toast} from './ui';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
function requireProject(app: ArchitectureApp) {const project = app.activeProject();if (!project) throw new Error('Create or select a project first.');return project;}
function requireSession(app: ArchitectureApp) {const project = requireProject(app),session = activeCinematic(project,app.ui);if (!session) throw new Error('Start a cinematic render first.');return {project,session};}
export function activeCinematic(project: ArchitectureProject,ui: {cinematicId:string}) {if (!ui.cinematicId) return undefined;return project.cinematicRenders.find(item => item.id === ui.cinematicId) || project.cinematicRenders[0];}

function createSession(mode: 'quick'|'guided',prompt: string,options: Partial<CinematicRender> = {}): CinematicRender {
  const now = isoNow();
  return {id:uid('cinematic'),mode,stage:mode === 'guided' ? 'materials' : 'ready',prompt:prompt.trim(),geometryLock:mode === 'guided',aspectRatio:'16:9',resolution:'2K',createdAt:now,updatedAt:now,...options};
}
function payload(session: CinematicRender) {
  return {prompt:session.prompt,mode:session.mode,materialAssetId:session.materialAssetId,materialAnalysis:session.materialAnalysis,environmentAssetId:session.environmentAssetId,environmentType:session.environmentType,environmentAnalysis:session.environmentAnalysis,baseAssetId:session.baseAssetId,geometryLock:session.geometryLock,aspectRatio:session.aspectRatio,resolution:session.resolution};
}
function localUnavailable(app: ArchitectureApp,analysis = false) {
  app.ui.cinematicError = analysis ? 'Cloud image analysis requires an authenticated deployment and a configured provider. No analysis was requested or simulated; you can enter and label a manual log instead.' : 'Cloud image generation requires an authenticated ArkHimar deployment and a server-configured Google Gemini image provider. No image was generated or simulated. Your prompt and references remain saved.';
  app.render();
}
function captureQuickForm(app: ArchitectureApp) {
  const form = $('[data-form="cinematic-quick"]') as HTMLFormElement | null;if (!form) return;
  const data = values(form);app.ui.cinematicPrompt = String(data.prompt || '');app.ui.cinematicAspectRatio = validCinematicOption(String(data.aspectRatio || ''),CINEMATIC_ASPECT_RATIOS,'16:9');app.ui.cinematicResolution = validCinematicOption(String(data.resolution || ''),CINEMATIC_RESOLUTIONS,'2K') as '1K'|'2K'|'4K';app.ui.cinematicGeometryLock = Boolean(data.geometryLock);
}

export async function handleCinematicAction(app: ArchitectureApp,action: string,element: HTMLElement): Promise<boolean> {
  switch (action) {
    case 'cinematic-mode':captureQuickForm(app);app.ui.cinematicMode = element.dataset.mode === 'guided' ? 'guided' : 'quick';app.ui.cinematicId = '';app.ui.cinematicGeneratedImage = null;delete app.ui.cinematicError;app.render();return true;
    case 'cinematic-new':app.ui.cinematicId = '';app.ui.cinematicPrompt = '';app.ui.cinematicReferenceId = '';app.ui.cinematicGeneratedImage = null;delete app.ui.cinematicError;app.render();return true;
    case 'cinematic-open':{const project = requireProject(app),session = project.cinematicRenders.find(item => item.id === element.dataset.id);if (!session) return true;app.ui.cinematicId = session.id;app.ui.cinematicMode = session.mode;app.ui.cinematicGeneratedImage = null;delete app.ui.cinematicError;app.render();return true;}
    case 'cinematic-analyse-materials':await analyseReference(app,'materials');return true;
    case 'cinematic-analyse-environment':await analyseReference(app,'environment');return true;
    case 'cinematic-generate':{const {session} = requireSession(app);await generateSession(app,session);return true;}
    case 'cinematic-discard':await discardGenerated(app);return true;
    case 'cinematic-variation':{const {project,session} = requireSession(app),variation = createSession(session.mode,session.prompt,{...session,id:uid('cinematic'),stage:'ready',outputStatus:undefined,provider:undefined,jobId:undefined,resultAssetId:undefined,geometryReviewed:undefined,createdAt:isoNow(),updatedAt:isoNow()});project.cinematicRenders.unshift(variation);app.ui.cinematicId = variation.id;app.ui.cinematicGeneratedImage = null;await app.commit(project,'Cinematic render variation started','AI Design Studio');app.render();toast({title:'Variation ready',copy:'The approved original remains unchanged.'});return true;}
    default:return false;
  }
}

export async function handleCinematicSubmit(app: ArchitectureApp,form: HTMLFormElement): Promise<boolean> {
  const kind = form.dataset.form;
  if (kind === 'cinematic-start') {
    const project = requireProject(app),data = values(form),prompt = String(data.prompt || '').trim();
    if (!prompt) {app.ui.cinematicError = 'Paste or write a rendering prompt before initialising the workflow.';app.render();return true;}
    const session = createSession('guided',prompt,{aspectRatio:validCinematicOption(String(data.aspectRatio || ''),CINEMATIC_ASPECT_RATIOS,'16:9'),resolution:validCinematicOption(String(data.resolution || ''),CINEMATIC_RESOLUTIONS,'2K') as '1K'|'2K'|'4K'});
    project.cinematicRenders.unshift(session);app.ui.cinematicId = session.id;app.ui.cinematicMode = 'guided';app.ui.cinematicPrompt = prompt;delete app.ui.cinematicError;await app.commit(project,'Guided cinematic workflow initialised — awaiting material reference','AI Design Studio');app.render();toast({title:'System initialised',copy:'Step 2 is ready. Upload a material reference; no image will be generated yet.'});return true;
  }
  if (kind === 'cinematic-quick') {
    captureQuickForm(app);const project = requireProject(app),prompt = String(app.ui.cinematicPrompt || '').trim();
    if (!prompt) {app.ui.cinematicError = 'Paste or write a prompt before generating an image.';app.render();return true;}
    const session = createSession('quick',prompt,{baseAssetId:app.ui.cinematicReferenceId || undefined,geometryLock:Boolean(app.ui.cinematicGeometryLock),aspectRatio:app.ui.cinematicAspectRatio,resolution:app.ui.cinematicResolution,sourceConfirmed:Boolean(app.ui.cinematicReferenceId)});
    project.cinematicRenders.unshift(session);app.ui.cinematicId = session.id;delete app.ui.cinematicError;await app.commit(project,'Quick cinematic render requested','AI Design Studio');await generateSession(app,session);return true;
  }
  if (kind === 'cinematic-material-review' || kind === 'cinematic-environment-review') {
    const {project,session} = requireSession(app),data = values(form),kindName = kind === 'cinematic-material-review' ? 'materials' : 'environment',analysis = String(data.analysis || '').trim();
    if (session.stage !== kindName) throw new Error('Complete the current step before continuing.');
    if (analysis.length < 3) throw new Error('Enter a reviewable material or environment log before continuing.');
    if (kindName === 'materials') {if (!session.materialAssetId) throw new Error('Upload the material reference before logging materials.');session.materialAnalysis = analysis;session.materialAnalysisSource = 'manual';session.stage = 'environment';}
    else {if (!session.environmentAssetId) throw new Error('Upload the environment reference before logging lighting.');session.environmentAnalysis = analysis;session.environmentAnalysisSource = 'manual';session.environmentType = data.environmentType === 'actual-site-photo' ? 'actual-site-photo' : 'random-reference';session.stage = 'base';}
    session.updatedAt = isoNow();await app.commit(project,`${kindName === 'materials' ? 'Material' : 'Environment'} log reviewed manually`,`AI Design Studio`);app.render();toast({title:'Manual log saved',copy:'No AI analysis is implied. The next step is now available.'});return true;
  }
  if (kind === 'cinematic-base-review') {
    const {project,session} = requireSession(app),data = values(form);if (session.stage !== 'base') throw new Error('The SketchUp base step is not active.');if (!session.baseAssetId) throw new Error('Upload the colour-blocked SketchUp base before continuing.');if (!data.sourceConfirmed) throw new Error('Confirm that you have the rights to use this base and that it is the intended geometry/camera reference.');
    session.aspectRatio = validCinematicOption(String(data.aspectRatio || ''),CINEMATIC_ASPECT_RATIOS,'16:9');session.resolution = validCinematicOption(String(data.resolution || ''),CINEMATIC_RESOLUTIONS,'2K') as '1K'|'2K'|'4K';session.geometryLock = true;session.sourceConfirmed = true;session.stage = 'ready';session.updatedAt = isoNow();await app.commit(project,'SketchUp base and output settings confirmed — generation not yet run','AI Design Studio');app.render();toast({title:'Base logged',copy:'Generation is available as a separate explicit action. Geometry preservation still requires review.'});return true;
  }
  if (kind === 'cinematic-approve') {await approveGenerated(app,form);return true;}
  return false;
}

export async function handleCinematicChange(app: ArchitectureApp,target: HTMLInputElement): Promise<boolean> {
  if (target.matches('[data-cinematic-environment-type], [data-form="cinematic-environment-review"] [name="environmentType"]')) {const {project,session} = requireSession(app);if (session.stage !== 'environment') throw new Error('The environment step is not active.');session.environmentType = target.value === 'actual-site-photo' ? 'actual-site-photo' : 'random-reference';session.updatedAt = isoNow();document.querySelectorAll<HTMLSelectElement>('[data-cinematic-environment-type], [data-form="cinematic-environment-review"] [name="environmentType"]').forEach(select => {select.value = session.environmentType || 'random-reference';});app.autosave(project);return true;}
  if (target.matches('[data-cinematic-field]')) {captureQuickForm(app);return true;}
  const slot = target.dataset.cinematicUpload;
  if (slot) {const file = target.files?.[0];if (file) await uploadReference(app,slot,file);target.value = '';return true;}
  return false;
}

export async function handleCinematicInput(app: ArchitectureApp,target: HTMLInputElement): Promise<boolean> {
  if (target.matches('[data-cinematic-prompt]')) {app.ui.cinematicPrompt = target.value;return true;}
  return false;
}

export async function handleCinematicPaste(app: ArchitectureApp,event: ClipboardEvent): Promise<boolean> {
  const target = event.target as Element | null,slotElement = target?.closest?.<HTMLElement>('[data-cinematic-paste-slot]'),workspace = target?.closest?.<HTMLElement>('[data-cinematic-workspace]');
  if (!slotElement && !workspace) return false;
  const file = Array.from(event.clipboardData?.files || []).find(item => item.type.startsWith('image/')) || Array.from(event.clipboardData?.items || []).map(item => item.getAsFile()).find(item => item?.type.startsWith('image/'));
  if (!file) return false;
  let slot = slotElement?.dataset.cinematicPasteSlot || '';
  if (!slot) {
    const project = app.activeProject(),session = project ? activeCinematic(project,app.ui) : undefined;
    if (session?.stage === 'materials') slot = 'material';else if (session?.stage === 'environment') slot = 'environment';else if (session?.stage === 'base') slot = 'base';else if (!session && app.ui.cinematicMode === 'quick' && $('[data-form="cinematic-quick"]')) slot = 'quick';
  }
  event.preventDefault();
  if (!slot) {app.ui.cinematicError = app.ui.cinematicMode === 'guided' && !app.ui.cinematicId ? 'Initialise Step 1 first. Then paste the material image at Step 2; the workflow will not skip ahead.' : 'Paste is available at the active reference step. Start a new render or use the visible reference field to replace an image.';app.render();return true;}
  await uploadReference(app,slot,file);return true;
}

async function uploadReference(app: ArchitectureApp,slot: string,file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a JPG, PNG or WEBP image.');
  captureQuickForm(app);const project = requireProject(app);let session: CinematicRender | undefined;
  if (slot !== 'quick') {session = activeCinematic(project,app.ui);if (!session) throw new Error('Initialise the guided workflow before uploading references.');const expected = slot === 'material' ? 'materials' : slot === 'environment' ? 'environment' : 'base';if (session.stage !== expected) throw new Error(`The ${slot} upload is not available at the current step.`);}
  const labels: Record<string,string> = {quick:'Quick render reference',material:'Step 2 material reference',environment:'Step 3 environment reference',base:'Step 4 colour-blocked SketchUp base'};
  const asset = await app.storeFileAsset(project,file,'Cinematic references',labels[slot] || 'Cinematic reference');
  if (slot === 'quick') app.ui.cinematicReferenceId = asset.id;
  else if (session) {
    if (slot === 'material') {session.materialAssetId = asset.id;session.materialAnalysis = '';session.materialAnalysisSource = undefined;}
    if (slot === 'environment') {session.environmentAssetId = asset.id;session.environmentAnalysis = '';session.environmentAnalysisSource = undefined;}
    if (slot === 'base') {session.baseAssetId = asset.id;session.sourceConfirmed = false;}
    session.updatedAt = isoNow();
  }
  await app.commit(project,`${labels[slot] || 'Cinematic reference'} uploaded — no generation run`,'AI Design Studio');app.render();toast({title:'Reference saved',copy:'The image is stored in project assets. No analysis or generation has been implied.'});
}

async function analyseReference(app: ArchitectureApp,kind: 'materials'|'environment') {
  const {project,session} = requireSession(app),expected = kind === 'materials' ? 'materials' : 'environment';if (session.stage !== expected) throw new Error('Complete the current step before requesting analysis.');
  const assetId = kind === 'materials' ? session.materialAssetId : session.environmentAssetId;if (!assetId) throw new Error(`Upload the ${kind === 'materials' ? 'material' : 'environment'} reference first.`);
  if (app.mode !== 'cloud') {localUnavailable(app,true);return;}
  app.ui.cinematicBusy = kind === 'materials' ? 'Analysing material texture and reflectance…' : 'Analysing lighting direction and environment…';delete app.ui.cinematicError;app.render();
  try {
    const result = kind === 'materials' ? await analyseCinematicMaterial(project.id,assetId,session.prompt) : await analyseCinematicEnvironment(project.id,assetId,session.prompt,session.environmentType || 'random-reference');
    if (!result.analysis?.trim()) throw new Error('The provider returned an empty analysis. No step was advanced.');
    if (kind === 'materials') {session.materialAnalysis = result.analysis;session.materialAnalysisSource = 'cloud-ai';session.stage = 'environment';}
    else {session.environmentAnalysis = result.analysis;session.environmentAnalysisSource = 'cloud-ai';session.stage = 'base';}
    session.updatedAt = isoNow();await app.commit(project,`${kind === 'materials' ? 'Material' : 'Environment'} reference analysed by ${result.provider} — review required`,`AI Design Studio`);toast({title:'Analysis received — review required',copy:'Provider output is a draft log, not a measured survey or material certification.'});
  } catch (error) {app.ui.cinematicError = error instanceof Error ? error.message : String(error);}
  finally {delete app.ui.cinematicBusy;app.render();}
}

async function generateSession(app: ArchitectureApp,session: CinematicRender) {
  const {project} = requireSession(app);if (session.stage !== 'ready') throw new Error('Complete all required reference steps before generation.');
  if (session.mode === 'guided' && (!session.materialAnalysis || !session.environmentAnalysis || !session.baseAssetId || !session.sourceConfirmed)) throw new Error('Guided generation requires reviewed materials, environment and a confirmed SketchUp base.');
  if (app.mode !== 'cloud') {localUnavailable(app);return;}
  app.ui.cinematicBusy = 'Contacting the configured image provider. Do not close this page.';delete app.ui.cinematicError;app.ui.cinematicGeneratedImage = null;app.render();
  try {
    const result = await generateCinematicCloudImage(project.id,payload(session));
    const url = await fileToDataUrl(result.blob);
    session.outputStatus = 'unapproved';session.provider = result.provider;session.jobId = result.jobId;session.updatedAt = isoNow();
    app.ui.cinematicGeneratedImage = {url,prompt:session.prompt,provider:result.provider,mimeType:result.mimeType,sessionId:session.id};
    await app.commit(project,`Unapproved cinematic render received from ${result.provider} — visual review required`,'AI Design Studio');toast({title:'Unapproved render received',copy:'Compare it with the source. Nothing becomes a project asset until you approve it.'});
  } catch (error) {app.ui.cinematicError = error instanceof Error ? error.message : String(error);}
  finally {delete app.ui.cinematicBusy;app.render();}
}

async function approveGenerated(app: ArchitectureApp,form: HTMLFormElement) {
  const {project,session} = requireSession(app),generated = app.ui.cinematicGeneratedImage;if (!generated || generated.sessionId !== session.id) throw new Error('The unapproved render is no longer available. Generate it again.');if (!values(form).geometryReviewed) throw new Error('Confirm your visual geometry, camera and materials review before saving.');
  const response = await fetch(generated.url);if (!response.ok) throw new Error('The generated image could not be read for saving.');const blob = await response.blob();if (blob.size > 10 * 1024 * 1024) throw new Error('The generated image exceeds the 10 MB asset limit.');
  let asset = session.resultAssetId ? project.assets.find(item => item.id === session.resultAssetId) : undefined;
  if (!asset) {const extension = generated.mimeType === 'image/jpeg' ? 'jpg' : generated.mimeType === 'image/webp' ? 'webp' : 'png';asset = await app.storeFileAsset(project,new File([blob],`cinematic-${session.id.slice(-12)}.${extension}`,{type:generated.mimeType}),'AI generations',`Approved cinematic render. Prompt: ${session.prompt}`);session.resultAssetId = asset.id;}
  session.outputStatus = 'approved';session.stage = 'complete';session.geometryReviewed = true;session.updatedAt = isoNow();await app.commit(project,`Cinematic render approved after visual review: ${asset.name}`,'AI Design Studio');app.ui.cinematicGeneratedImage = null;app.render();toast({title:'Render approved and saved',copy:'The source references were not overwritten. Approval records your review, not verified geometric accuracy.'});
}

async function discardGenerated(app: ArchitectureApp) {
  const {project,session} = requireSession(app);app.ui.cinematicGeneratedImage = null;session.outputStatus = undefined;session.jobId = undefined;session.updatedAt = isoNow();await app.commit(project,'Unapproved cinematic render discarded — image bytes were not saved','AI Design Studio');app.render();toast({title:'Unapproved render discarded',tone:'info'});
}
