import {BUILDING_TYPES, IMAGE_LIBRARY, NAV_ITEMS, PROJECT_STATUSES} from './data';
import {addActivity, blankProject, createDemoState, isoNow, loadLocalState, normaliseProject, saveLocalState, STORAGE_KEY, uid} from './store';
import type {ArchitectureProject, BoxModel, ModelElement, ProjectAsset, ViewId, WorkspaceState} from './types';
import {closeDynamicDialog, confirmAction, downloadBlob, downloadText, e, hydrateIcons, icon, initials, openDynamicDialog, safeUrl, slugify, toast} from './ui';
import {renderOverview, renderProjects, renderProjectDetail, renderSettings} from './views/overview';
import {renderStudio} from './views/studio';
import {renderCostEstimator, renderFloorPlans, renderMaterials, renderSiteAnalysis} from './views/technical';
import {renderInteriors, renderMarketing, renderPresentations, renderVisualisation} from './views/deliverables';
import {placeholderImage, type UIState, type ViewContext} from './views/shared';
import {FloorPlanEditor} from './floorplan';
import {VisualisationViewer} from './visualisation';
import {BoxModelViewer} from './box-viewer';
import {beginBoxViewerEdit,commitBoxViewer,handleBoxKeyboard,transformBoxViewer,updateBoxReferenceStatus,type BoxHistory} from './box-actions';
import {ACCEPTED_ASSET_EXTENSIONS, clearLocalFiles, deleteLocalFile, getLocalFile, localFileUrl, saveLocalFile, validateAssetFile, validateAssetSignature} from './file-store';
import {activeWorkspaceId, backendConfigured, cloudAssetUrl, cloudMemberships, cloudSession, createCloudProject, deleteCloudAsset, deleteCloudProject, initialiseCloudWorkspace, loadCloudProjects, signOutCloud, supabase, updateCloudProject, uploadCloudAsset, getCloudAIStatus} from './backend';
import {handleWorkspaceAction, handleWorkspaceChange, handleWorkspaceInput, handleWorkspacePaste, handleWorkspaceSubmit} from './actions';

const CLOUD_CACHE_KEY = 'arkhimar.architecture.cloud-cache.v1';
const NAV_COLLAPSED_KEY = 'arkhimar.architecture.nav-collapsed';
const NOTIFICATIONS_KEY = 'arkhimar.architecture.notifications-read';
const validViews = new Set<string>([...NAV_ITEMS.map(item => item.id),'project']);
const viewFromHash = (): ViewId => {const value = location.hash.replace(/^#\/?/,'').split('?')[0];return (validViews.has(value) ? value : 'overview') as ViewId;};
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

interface CommandItem {id:string;type:'project'|'view'|'action';title:string;copy:string;icon:string;projectId?:string;view?:ViewId;action?:string;}

export class ArchitectureApp {
  state: WorkspaceState = loadLocalState();
  mode: 'local'|'cloud' = 'local';
  currentView: ViewId = viewFromHash();
  ui: UIState = this.defaultUI();
  floorEditor: FloorPlanEditor | null = null;
  floorEditorStates = new Map<string,ReturnType<FloorPlanEditor['snapshotState']>>();
  viewer: VisualisationViewer | null = null;
  boxViewer: BoxModelViewer | null = null;
  boxHistories = new Map<string,BoxHistory>();
  boxReferenceFile: File | null = null;
  viewerLoadedAsset = '';
  cloudEmail = '';
  workspaceName = '';
  workspaceId = '';
  workspaceRole = '';
  assetUrlCache = new Map<string,string>();
  dirtyProjectIds = new Set<string>();
  commandItems: CommandItem[] = [];
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  private initialised = false;

  defaultUI(): UIState {
    return {studioTab:'concepts',conceptCompare:[],generatedImage:null,cinematicId:'',cinematicMode:'quick',cinematicPrompt:'',cinematicReferenceId:'',cinematicAspectRatio:'16:9',cinematicResolution:'2K',cinematicGeometryLock:false,cinematicGeneratedImage:null,floorPlanId:'',selectedRoomId:'',viewerMode:'massing' as 'massing'|'modeler'|'boxes',boxModelId:'',selectedBoxElementId:'',boxTool:'select' as 'select'|'move'|'rotate'|'scale',boxModelTab:'element' as 'element'|'project'|'structure'|'data'|'interoperability',boxReferenceName:'',boxReferenceVisible:true,interiorDraft:null,interiorAlternatives:[],moodboardCompare:[],materialCategory:'All',materialQuery:'',materialCompare:[],siteDraft:{},costEstimateId:'',costScenario:'base',presentationId:'',presentationPageId:'',marketingDraft:null,settingsSection:'profile',projectTab:'modules',assetFolder:'All',projectQuery:'',projectStatus:'All',notificationsRead:Boolean(localStorage.getItem(NOTIFICATIONS_KEY)),cloudAIStatus:null,commandIndex:0};
  }

  activeProject() {return this.state.projects.find(project => project.id === this.state.activeProjectId) || this.state.projects[0];}
  ctx(): ViewContext {return {state:this.state,projects:this.state.projects,project:this.activeProject(),mode:this.mode,cloudAvailable:backendConfigured,ui:this.ui,cloudEmail:this.cloudEmail,workspaceName:this.workspaceName};}

  async init() {
    if (this.initialised) return;this.initialised = true;
    this.buildNavigation();this.buildProjectFormOptions();this.bindEvents();this.applyPreferences();hydrateIcons(document);this.updateShell();this.render();
    if (backendConfigured) {
      try {
        const session = await cloudSession();
        if (session) await this.loadCloudContext();
        else {this.updateShell();toast({title:'Local preview active',copy:'Cloud sign-in is available from the profile menu. No cloud request has been made.',tone:'info'});}
      } catch (error) {
        console.error('Cloud initialisation failed',error);
        openDynamicDialog(`<div class="dialog-header"><div><span class="eyebrow">CLOUD CONNECTION</span><h2 id="dynamic-dialog-title">Cloud workspace could not be loaded</h2></div><button class="dialog-close" data-close-dynamic>×</button></div><div class="dialog-body"><div class="notice error">${icon('warning')}<div><strong>No cloud data was changed</strong><p>${e(error instanceof Error ? error.message : 'The cloud request failed.')}</p></div></div><p class="help-text">You can retry the authenticated connection or explicitly continue with the separate local browser workspace. Local mode will not be represented as cloud-synced.</p></div><div class="dialog-footer"><button class="button secondary" data-close-dynamic>Continue locally</button><button class="button primary" data-action="retry-cloud">Retry cloud connection</button></div>`);
      }
    }
  }

  async loadCloudContext() {
    const session = await cloudSession();if (!session) throw new Error('Sign in to load the cloud workspace.');
    const memberships = await cloudMemberships();
    if (!memberships.length) {
      this.mode = 'cloud';this.cloudEmail = session.user.email || '';this.state.projects = [];this.state.activeProjectId = '';this.render();
      openDynamicDialog(`<div class="dialog-header"><div><span class="eyebrow">CLOUD ONBOARDING</span><h2 id="dynamic-dialog-title">Create your architecture workspace</h2></div></div><div class="dialog-body"><p>Your ArkHimar account is verified but has no workspace membership. Create a private workspace to store architecture projects with tenant-isolated access controls.</p><label class="field">Workspace name<input id="cloud-workspace-name" value="My Architecture Studio" maxlength="120"></label></div><div class="dialog-footer"><span></span><button class="button primary" data-action="initialise-cloud">Create secure workspace</button></div>`);
      return;
    }
    this.workspaceId = activeWorkspaceId(memberships);const membership = memberships.find(item => item.workspaceId === this.workspaceId)!;
    this.workspaceName = membership.name;this.workspaceRole = membership.role;this.cloudEmail = session.user.email || '';
    const projects = await loadCloudProjects(this.workspaceId);
    this.mode = 'cloud';this.state = {...this.state,projects:projects.map(normaliseProject),activeProjectId:projects[0]?.id || ''};
    this.resetUIForProject();await this.persistLocal();closeDynamicDialog();this.updateShell();this.render();
    getCloudAIStatus().then(status => {this.ui.cloudAIStatus = status;if (this.currentView === 'settings' || this.currentView === 'studio') this.render();}).catch(() => {this.ui.cloudAIStatus = null;});
  }

  buildNavigation() {
    $('#primary-nav').innerHTML = NAV_ITEMS.map(item => `<button type="button" class="nav-item" data-view="${item.id}" title="${e(item.label)}"><span data-icon="${item.icon}">${icon(item.icon)}</span><span>${e(item.label)}</span>${item.number ? `<span class="nav-number">${item.number}</span>` : ''}</button>`).join('');
  }
  buildProjectFormOptions() {
    const form = $('[data-project-form]') as HTMLFormElement;
    const typeField = form.elements.namedItem('type') as HTMLSelectElement | null,statusField = form.elements.namedItem('status') as HTMLSelectElement | null,imageField = form.elements.namedItem('image') as HTMLSelectElement | null;
    if (typeField) typeField.innerHTML = BUILDING_TYPES.map(type => `<option>${e(type)}</option>`).join('');
    if (statusField) statusField.innerHTML = PROJECT_STATUSES.map(status => `<option>${e(status)}</option>`).join('');
    if (imageField) imageField.innerHTML = IMAGE_LIBRARY.map((image,index) => `<option value="${e(image)}">Architectural reference ${index+1}</option>`).join('');
  }
  applyPreferences() {
    const collapsed = localStorage.getItem(NAV_COLLAPSED_KEY) === 'true';$('#app-shell').classList.toggle('nav-collapsed',collapsed);
    $('[data-collapse]').setAttribute('aria-expanded',String(!collapsed));document.body.classList.toggle('reduce-motion',this.state.settings.reduceMotion);
  }
  bindEvents() {
    document.addEventListener('click',event => {this.handleClick(event).catch(error => this.handleError(error));});
    document.addEventListener('submit',event => {const form = event.target as HTMLFormElement;if (!form.matches('form[data-form], [data-project-form]')) return;event.preventDefault();this.handleSubmit(form,event).catch(error => this.handleError(error));});
    document.addEventListener('input',event => {const target = event.target as HTMLInputElement;if (target.type === 'file') return;this.handleInput(target,event).catch(error => this.handleError(error));});
    document.addEventListener('change',event => {this.handleChange(event.target as HTMLInputElement,event).catch(error => this.handleError(error));});
    document.addEventListener('keydown',event => this.handleKeydown(event));
    document.addEventListener('paste',event => {handleWorkspacePaste(this,event).catch(error => this.handleError(error));});
    window.addEventListener('hashchange',() => {this.currentView = viewFromHash();this.render();});
    window.addEventListener('beforeunload',event => {if (this.mode === 'cloud' && this.dirtyProjectIds.size) {event.preventDefault();event.returnValue = '';}});
    document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close',() => {if (!document.querySelector('dialog[open]')) document.body.classList.remove('dialog-open');}));
  }

  async handleClick(event: MouseEvent) {
    const target = event.target as Element;
    const close = target.closest<HTMLElement>('[data-close-dialog]');if (close) {close.closest('dialog')?.close();return;}
    if (target.closest('[data-mobile-menu]')) {this.toggleRail(true);return;}
    if (target.closest('[data-close-rail]')) {this.toggleRail(false);return;}
    if (target.closest('[data-collapse]')) {const shell = $('#app-shell'),collapsed = shell.classList.toggle('nav-collapsed');localStorage.setItem(NAV_COLLAPSED_KEY,String(collapsed));$('[data-collapse]').setAttribute('aria-expanded',String(!collapsed));return;}
    if (target.closest('[data-create-project]')) {this.openProjectDialog();return;}
    if (target.closest('[data-command]')) {this.openCommand();return;}
    if (target.closest('[data-open-project-switcher]')) {this.openProjectSwitcher();return;}
    if (target.closest('[data-notifications]')) {this.togglePopover('notification');return;}
    if (target.closest('[data-profile]')) {this.togglePopover('profile');return;}
    if (target.closest('[data-mark-read]')) {this.ui.notificationsRead = true;localStorage.setItem(NOTIFICATIONS_KEY,isoNow());this.updateShell();return;}
    if (target.closest('[data-go-settings]')) {this.closePopovers();this.navigate('settings');return;}
    if (target.closest('[data-export-workspace]')) {await this.performAction('export-workspace',target as HTMLElement);return;}
    if (target.closest('[data-profile-action]')) {
      if (this.mode !== 'cloud' && !backendConfigured) {toast({title:'Architecture cloud is unavailable',copy:'This release uses browser-local projects and files. Shared ArkHimar sign-in does not enable Architecture cloud or AI.',tone:'info'});return;}
      await this.performAction(this.mode === 'cloud' ? 'cloud-sign-out' : 'cloud-sign-in',target as HTMLElement);return;
    }
    if (target.closest('[data-mode-action]')) {if (this.mode === 'cloud' && this.dirtyProjectIds.size) {const project = this.activeProject();if (project) {await this.syncProject(project);toast({title:'Cloud sync completed',copy:'The active project and its module data were saved.'});this.updateShell();}}else this.navigate('settings');return;}
    const command = target.closest<HTMLElement>('[data-command-index]');if (command) {const item = this.commandItems[Number(command.dataset.commandIndex)];if (item) await this.runCommand(item);return;}
    const actionElement = target.closest<HTMLElement>('[data-action]');
    if (actionElement) {event.preventDefault();event.stopPropagation();await this.performAction(actionElement.dataset.action || '',actionElement);return;}
    const viewElement = target.closest<HTMLElement>('[data-view]');if (viewElement) {event.preventDefault();this.navigate(viewElement.dataset.view as ViewId);return;}
    if (!target.closest('.popover-wrap')) this.closePopovers();
  }

  async performAction(action: string,element: HTMLElement) {
    const project = this.activeProject(),id = element.dataset.id || '';
    switch (action) {
      case 'create-project':this.openProjectDialog();return;
      case 'edit-project':{const selected = this.state.projects.find(item => item.id === id) || project;if (selected) this.openProjectDialog(selected);return;}
      case 'open-project':if (id) this.selectProject(id,(element.dataset.targetView as ViewId) || 'project');return;
      case 'retry-cloud':closeDynamicDialog();await this.loadCloudContext();return;
      case 'initialise-cloud':{const input = $('#cloud-workspace-name') as HTMLInputElement;this.workspaceId = await initialiseCloudWorkspace(input?.value || 'My Architecture Studio');closeDynamicDialog();await this.loadCloudContext();toast({title:'Secure workspace created'});return;}
      case 'cloud-sign-in':
        if (!backendConfigured) {toast({title:'Architecture cloud is disabled',copy:'Cloud sign-in is unavailable until the Architecture schema, storage and provider are explicitly configured and verified.',tone:'info'});return;}
        location.href = '/pm/login/?return=/architecture/';return;
      case 'cloud-sign-out':await signOutCloud();this.mode = 'local';this.cloudEmail = '';this.workspaceName = '';this.workspaceId = '';this.state = loadLocalState();this.ui = this.defaultUI();closeDynamicDialog();this.updateShell();this.render();toast({title:'Signed out of cloud workspace',copy:'The separate local browser workspace is now active.',tone:'info'});return;
      case 'archive-project':{if (!project) return;if (project.status === 'Archived') {project.status = project.statusBeforeArchive && project.statusBeforeArchive !== 'Archived' ? project.statusBeforeArchive : 'Draft';delete project.statusBeforeArchive;} else {project.statusBeforeArchive = project.status;project.status = 'Archived';}await this.commit(project,project.status === 'Archived' ? 'Project archived' : 'Project restored from archive','Projects');this.render();toast({title:project.status === 'Archived' ? 'Project archived' : `Project restored to ${project.status}`});return;}
      case 'delete-project':await this.deleteProject(id || project?.id);return;
      case 'project-tab':this.ui.projectTab = (element.dataset.tab || 'modules') as UIState['projectTab'];this.render();this.focusProjectTab(this.ui.projectTab);return;
      case 'asset-folder':this.ui.assetFolder = element.dataset.folder || 'All';this.render();return;
      case 'clear-project-filters':this.ui.projectQuery = '';this.ui.projectStatus = 'All';this.render();return;
      case 'settings-section':this.ui.settingsSection = (element.dataset.section || 'profile') as UIState['settingsSection'];this.render();return;
      case 'export-workspace':this.exportWorkspace();return;
      case 'reset-demo':await this.resetDemo();return;
      case 'clear-workspace':await this.clearWorkspace();return;
      case 'check-ai-status':await this.checkAIStatus();return;
      default:await handleWorkspaceAction(this,action,element);
    }
  }

  async handleSubmit(form: HTMLFormElement,event: SubmitEvent) {
    const kind = form.dataset.form;
    if (form.hasAttribute('data-project-form')) {await this.submitProjectForm(form);return;}
    if (kind === 'settings-profile') {const values = Object.fromEntries(new FormData(form));this.state.settings = {...this.state.settings,designerName:String(values.designerName || '').trim(),email:String(values.email || '').trim(),currency:String(values.currency || 'NGN'),reduceMotion:Boolean(values.reduceMotion)};await this.persistLocal();this.applyPreferences();this.updateShell();this.render();toast({title:'Preferences saved'});return;}
    if (kind === 'asset-upload') {const values = new FormData(form),files = values.getAll('files').filter((file): file is File => file instanceof File && file.size > 0);if (!files.length) throw new Error('Choose at least one file to upload.');await this.uploadFiles(files,String(values.get('folder') || 'Documents'),String(values.get('description') || ''));form.reset();return;}
    if (kind === 'project-notes') {const project = this.activeProject();if (!project) return;project.notes = String(new FormData(form).get('notes') || '');await this.commit(project,'Project notes updated','Projects');this.render();toast({title:'Project notes saved'});return;}
    await handleWorkspaceSubmit(this,form,event);
  }

  async handleInput(target: HTMLInputElement,event: Event) {
    if (target.matches('[data-command-input]')) {this.renderCommandResults(target.value);return;}
    if (target.matches('[data-project-search]')) {this.ui.projectQuery = target.value;this.renderPreservingFocus('[data-project-search]');return;}
    await handleWorkspaceInput(this,target,event);
  }
  async handleChange(target: HTMLInputElement,event: Event) {
    if (target.matches('[data-project-status-filter]')) {this.ui.projectStatus = target.value;this.render();return;}
    if (target.matches('[data-import-workspace]')) {const file = target.files?.[0];if (file) await this.importWorkspace(file);target.value = '';return;}
    if (target.matches('[data-asset-version]')) {const file = target.files?.[0];if (file) await this.uploadAssetVersion(target.dataset.assetVersion || '',file);target.value = '';return;}
    await handleWorkspaceChange(this,target,event);
  }
  focusProjectTab(tab: UIState['projectTab']) {
    requestAnimationFrame(() => document.getElementById(`project-tab-${tab}`)?.focus());
  }
  handleKeydown(event: KeyboardEvent) {
    const tab = (event.target as Element).closest?.<HTMLElement>('[role="tab"][data-action="project-tab"]');
    if (tab && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
      event.preventDefault();
      const tabs = Array.from(document.querySelectorAll<HTMLElement>('[role="tab"][data-action="project-tab"]'));
      const current = tabs.indexOf(tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      this.ui.projectTab = (tabs[next].dataset.tab || 'modules') as UIState['projectTab'];
      this.render();this.focusProjectTab(this.ui.projectTab);return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {event.preventDefault();this.openCommand();return;}
    const commandDialog = $('[data-command-dialog]') as HTMLDialogElement;
    if (commandDialog.open && ['ArrowDown','ArrowUp','Enter'].includes(event.key)) {event.preventDefault();if (event.key === 'Enter') {const item = this.commandItems[this.ui.commandIndex];if (item) this.runCommand(item).catch(error => this.handleError(error));}else {const direction = event.key === 'ArrowDown' ? 1 : -1;this.ui.commandIndex = Math.max(0,Math.min(this.commandItems.length - 1,this.ui.commandIndex + direction));this.highlightCommand();}return;}
    if (handleBoxKeyboard(this,event)) return;
    if (event.key === 'Escape') {this.closePopovers();this.toggleRail(false);}
  }

  handleError(error: unknown) {console.error(error);toast({title:'Action could not be completed',copy:error instanceof Error ? error.message : String(error),tone:'error'});}
  renderPreservingFocus(selector: string) {const active = document.activeElement as HTMLInputElement,start = active?.selectionStart,end = active?.selectionEnd;this.render();requestAnimationFrame(() => {const input = $(selector) as HTMLInputElement;if (input) {input.focus();try {input.setSelectionRange(start,end);} catch {}}});}
  navigate(view: ViewId) {if (!validViews.has(view)) return;this.currentView = view;const hash = `#/${view}`;if (location.hash !== hash) history.pushState(null,'',hash);this.closePopovers();this.toggleRail(false);this.render();window.scrollTo({top:0,behavior:this.state.settings.reduceMotion ? 'auto' : 'smooth'});}
  selectProject(id: string,view: ViewId = 'project') {if (!this.state.projects.some(project => project.id === id)) return;this.state.activeProjectId = id;this.resetUIForProject();this.currentView = view;history.pushState(null,'',`#/${view}`);this.persistLocal().catch(error => this.handleError(error));this.render();window.scrollTo({top:0,behavior:'auto'});}
  resetUIForProject() {const project = this.activeProject();this.ui.floorPlanId = project?.floorPlans[0]?.id || '';this.ui.selectedRoomId = '';this.ui.viewerMode = 'massing';this.ui.boxModelId = project?.boxModels[0]?.id || '';this.ui.selectedBoxElementId = '';this.ui.boxTool = 'select';this.ui.boxModelTab = 'element';this.ui.boxReferenceName = '';this.ui.boxReferenceVisible = true;this.boxReferenceFile = null;this.ui.costEstimateId = project?.costEstimates[0]?.id || '';this.ui.costScenario = 'base';this.ui.presentationId = project?.presentations[0]?.id || '';this.ui.presentationPageId = project?.presentations[0]?.pages[0]?.id || '';this.ui.interiorDraft = null;this.ui.interiorAlternatives = [];this.ui.moodboardCompare = [];this.ui.siteDraft = {};this.ui.marketingDraft = null;this.ui.generatedImage = null;this.ui.cinematicId = project?.cinematicRenders[0]?.id || '';this.ui.cinematicGeneratedImage = null;this.ui.cinematicPrompt = '';this.ui.cinematicReferenceId = '';delete this.ui.cinematicError;delete this.ui.cinematicBusy;this.ui.conceptCompare = [];this.ui.projectTab = 'modules';this.ui.assetFolder = 'All';}

  render() {
    if (this.floorEditor) this.floorEditorStates.set(this.floorEditor.plan.id,this.floorEditor.snapshotState());
    this.floorEditor?.destroy();this.floorEditor = null;this.viewer?.destroy();this.viewer = null;this.boxViewer?.destroy();this.boxViewer = null;this.viewerLoadedAsset = '';
    const project = this.activeProject(),ctx = this.ctx();let html = '';
    switch (this.currentView) {
      case 'overview':html = renderOverview(ctx);break;
      case 'projects':html = renderProjects(ctx);break;
      case 'project':html = renderProjectDetail(ctx);break;
      case 'studio':html = renderStudio(ctx);break;
      case 'floor-plans':html = renderFloorPlans(ctx);break;
      case 'interiors':html = renderInteriors(ctx);break;
      case 'materials':html = renderMaterials(ctx);break;
      case 'site-analysis':html = renderSiteAnalysis(ctx);break;
      case 'cost-estimator':html = renderCostEstimator(ctx);break;
      case 'presentations':html = renderPresentations(ctx);break;
      case 'visualisation':html = renderVisualisation(ctx);break;
      case 'marketing':html = renderMarketing(ctx);break;
      case 'settings':html = renderSettings(ctx);break;
      default:html = renderOverview(ctx);
    }
    $('[data-workspace]').innerHTML = html;hydrateIcons($('[data-workspace]'));this.updateShell();this.hydrateImageRefs($('[data-workspace]'));
    document.title = `${NAV_ITEMS.find(item => item.id === this.currentView)?.label || 'Project'} — ArkHimar Architecture`;
    if (this.currentView === 'floor-plans' && project) this.initialiseFloorPlan(project);
    if (this.currentView === 'visualisation' && project) this.initialiseViewer(project);
  }

  updateShell() {
    const project = this.activeProject(),navProjectView = this.currentView === 'project' ? 'projects' : this.currentView;
    document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active',(item as HTMLElement).dataset.view === navProjectView));
    $('[data-rail-project]').textContent = project?.name || 'No project selected';$('[data-rail-reference]').textContent = project?.reference || 'Architecture Lab';$('[data-project-monogram]').textContent = project ? initials(project.name) : 'AH';
    $('[data-breadcrumb]').textContent = this.currentView === 'project' ? project?.name || 'Project' : NAV_ITEMS.find(item => item.id === this.currentView)?.label || 'Overview';
    $('[data-avatar]').textContent = initials(this.state.settings.designerName);$('[data-profile-name]').textContent = this.cloudEmail ? this.state.settings.designerName : this.state.settings.designerName;$('[data-profile-email]').textContent = this.cloudEmail || 'Local browser profile';
    $('[data-profile-action]').innerHTML = this.mode === 'cloud' ? 'Cloud sign out <span>↗</span>' : backendConfigured ? 'Cloud sign in <span>↗</span>' : 'Cloud unavailable <span>—</span>';
    const banner = $('[data-mode-banner]');banner.classList.toggle('cloud',this.mode === 'cloud');
    $('[data-mode-title]').textContent = this.mode === 'cloud' ? 'Secure cloud workspace' : backendConfigured ? 'Local preview · cloud available' : 'Local browser workspace · cloud & AI off';
    $('[data-mode-copy]').textContent = this.mode === 'cloud' ? `${this.workspaceName || 'ArkHimar workspace'} · ${this.dirtyProjectIds.size ? `${this.dirtyProjectIds.size} project with unsynced changes` : 'project data synced'}` : `${this.state.projects.filter(project => project.demo).length} illustrative demo projects · projects and files stay in this browser${backendConfigured ? '' : ' · cloud persistence and provider generation are disabled'}`;
    $('[data-mode-action]').textContent = this.mode === 'cloud' && this.dirtyProjectIds.size ? 'Save & sync' : 'Workspace details';
    $('[data-rail-mode]').textContent = this.mode === 'cloud' ? 'Cloud connected' : 'Local workspace';
    $('[data-notification-dot]').hidden = this.ui.notificationsRead || !this.state.projects.some(project => project.activities.length);
    this.renderNotifications();
  }
  renderNotifications() {
    const items = this.state.projects.flatMap(project => project.activities.map(activity => ({project,activity}))).sort((a,b) => b.activity.createdAt.localeCompare(a.activity.createdAt)).slice(0,12);
    const list = $('[data-notification-list]');if (!list) return;
    list.innerHTML = items.length ? items.map(({project,activity}) => `<article class="notification-item ${this.ui.notificationsRead ? 'read' : ''}"><i></i><div><button data-action="open-project" data-id="${e(project.id)}" style="border:0;background:none;padding:0;text-align:left"><strong>${e(activity.text)}</strong><p>${e(project.name)} · ${e(activity.module)}</p></button><time>${e(new Date(activity.createdAt).toLocaleString('en-NG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</time></div></article>`).join('') : '<p class="help-text">No project notifications yet.</p>';
  }
  togglePopover(kind: 'notification'|'profile') {const panel = kind === 'notification' ? $('[data-notification-panel]') : $('[data-profile-panel]'),button = kind === 'notification' ? $('[data-notifications]') : $('[data-profile]'),willOpen = panel.hidden;this.closePopovers();panel.hidden = !willOpen;button.setAttribute('aria-expanded',String(willOpen));}
  closePopovers() {for (const selector of ['[data-notification-panel]','[data-profile-panel]']) $(selector).hidden = true;for (const selector of ['[data-notifications]','[data-profile]']) $(selector).setAttribute('aria-expanded','false');}
  toggleRail(open: boolean) {const rail = $('#rail'),shouldOpen = open === undefined ? !rail.classList.contains('open') : open;rail.classList.toggle('open',shouldOpen);$('[data-close-rail]').hidden = !shouldOpen;document.body.classList.toggle('rail-open',shouldOpen);$('[data-mobile-menu]').setAttribute('aria-expanded',String(shouldOpen));}

  async persistLocal() {saveLocalState(this.state,this.mode === 'cloud' ? CLOUD_CACHE_KEY : STORAGE_KEY);}
  autosave(project: ArchitectureProject) {project.updatedAt = isoNow();if (this.mode === 'cloud') this.dirtyProjectIds.add(project.id);if (this.autosaveTimer) clearTimeout(this.autosaveTimer);this.autosaveTimer = setTimeout(() => {this.persistLocal().then(() => this.updateShell()).catch(error => this.handleError(error));},250);}
  async syncProject(project: ArchitectureProject) {
    if (this.mode !== 'cloud') {await this.persistLocal();return project;}
    if (!this.workspaceId) throw new Error('No cloud workspace is selected.');
    project.workspaceId = this.workspaceId;
    try {
      const saved = project.cloudVersion ? await updateCloudProject(project) : await createCloudProject(project,this.workspaceId);
      const index = this.state.projects.findIndex(item => item.id === project.id || item.id === saved.id);
      if (index >= 0) this.state.projects[index] = saved;else this.state.projects.unshift(saved);
      if (this.state.activeProjectId === project.id || !this.state.activeProjectId) this.state.activeProjectId = saved.id;
      this.dirtyProjectIds.delete(project.id);this.dirtyProjectIds.delete(saved.id);await this.persistLocal();this.updateShell();return saved;
    } catch (error) {this.dirtyProjectIds.add(project.id);this.updateShell();throw error;}
  }
  async commit(project: ArchitectureProject,text: string,module: string,sync = true) {addActivity(project,text,module);this.ui.notificationsRead = false;localStorage.removeItem(NOTIFICATIONS_KEY);await this.persistLocal();if (sync && this.mode === 'cloud') await this.syncProject(project);this.updateShell();}

  openProjectDialog(project?: ArchitectureProject) {
    const dialog = $('[data-project-dialog]') as HTMLDialogElement,form = $('[data-project-form]') as HTMLFormElement;form.reset();
    const title = dialog.querySelector('h2')!,submit = $('[data-project-submit]');title.textContent = project ? 'Edit architectural project' : 'Create an architectural project';submit.innerHTML = project ? 'Save changes <span>→</span>' : 'Create project <span>→</span>';
    const values: Record<string,string> = project ? Object.fromEntries(Object.entries(project).map(([key,value]) => [key,String(value ?? '')])) : {reference:`AR-${new Date().getFullYear()}-${String(this.state.projects.length + 1).padStart(3,'0')}`,type:'Detached house',status:'Draft',currency:this.state.settings.currency,startDate:new Date().toISOString().slice(0,10),dueDate:new Date(Date.now()+90*86400000).toISOString().slice(0,10),image:IMAGE_LIBRARY[0],budget:'0'};
    for (const [key,value] of Object.entries(values)) {const field = form.elements.namedItem(key) as HTMLInputElement | null;if (field) field.value = value;}
    ($('[data-project-form-status]') as HTMLElement).textContent = '';if (!dialog.open) dialog.showModal();document.body.classList.add('dialog-open');(form.elements.namedItem('name') as HTMLElement | null)?.focus();
  }
  async submitProjectForm(form: HTMLFormElement) {
    const values = Object.fromEntries(new FormData(form)),id = String(values.id || ''),name = String(values.name || '').trim(),reference = String(values.reference || '').trim().toUpperCase(),status = $('[data-project-form-status]') as HTMLElement;
    if (name.length < 2 || reference.length < 2) {status.textContent = 'Project name and reference are required.';return;}
    if (this.state.projects.some(project => project.reference.toUpperCase() === reference && project.id !== id)) {status.textContent = 'That project reference is already in use.';return;}
    if (values.startDate && values.dueDate && values.dueDate < values.startDate) {status.textContent = 'Target completion must be after the start date.';return;}
    status.textContent = '';
    const details = {...values,name,reference,budget:Number(values.budget) || 0} as unknown as Partial<ArchitectureProject> & Pick<ArchitectureProject,'name'>;
    if (id) {
      const project = this.state.projects.find(item => item.id === id);if (!project) return;const allowed = ['name','reference','clientName','clientEmail','type','location','description','status','team','budget','currency','startDate','dueDate','image'] as const;allowed.forEach(key => {(project[key] as any) = details[key];});project.brief.budget = project.budget;project.brief.currency = project.currency;await this.commit(project,'Project details updated','Projects');($('[data-project-dialog]') as HTMLDialogElement).close();this.render();toast({title:'Project changes saved'});
    } else {
      const project = blankProject(details);project.workspaceId = this.mode === 'cloud' ? this.workspaceId : undefined;this.state.projects.unshift(project);this.state.activeProjectId = project.id;
      if (this.mode === 'cloud') await this.syncProject(project);else await this.persistLocal();
      ($('[data-project-dialog]') as HTMLDialogElement).close();this.selectProject(this.state.activeProjectId,'project');toast({title:'Architectural project created',copy:'The brief and all design modules are ready to connect.'});
    }
  }
  async deleteProject(id?: string) {
    const project = this.state.projects.find(item => item.id === id);if (!project) return;
    if (!await confirmAction('Delete this project permanently?',`${project.name} and its module data will be removed. ${project.assets.length ? 'Associated asset files will also be deleted where supported.' : ''} This cannot be undone.`,'Delete permanently',true)) return;
    if (this.mode === 'cloud') {for (const asset of project.assets) await deleteCloudAsset(project,asset);await deleteCloudProject(project);}
    else for (const asset of project.assets) await this.deleteLocalAssetFiles(asset);
    this.state.projects = this.state.projects.filter(item => item.id !== project.id);this.state.activeProjectId = this.state.projects[0]?.id || '';this.resetUIForProject();await this.persistLocal();this.navigate('overview');toast({title:'Project deleted',tone:'info'});
  }
  openProjectSwitcher() {
    const content = openDynamicDialog(`<div class="dialog-header"><div><span class="eyebrow">PROJECT SWITCHER</span><h2 id="dynamic-dialog-title">Open a project</h2><p>Each project keeps its own brief, design resources, files and activity.</p></div><button class="dialog-close" data-close-dynamic>×</button></div><div class="dialog-body"><div class="generation-history">${this.state.projects.map(project => `<button class="history-item" data-action="open-project" data-id="${e(project.id)}" style="width:100%;text-align:left;background:${project.id === this.state.activeProjectId ? 'var(--sand)' : 'var(--panel)'}"><span><strong>${e(project.name)}</strong><small>${e(project.reference)} · ${e(project.status)}${project.demo ? ' · DEMO' : ''}</small></span><span>→</span></button>`).join('') || '<p class="muted">No projects yet.</p>'}</div></div><div class="dialog-footer"><span></span><button class="button primary" data-action="create-project">＋ New project</button></div>`);
    content.querySelectorAll('[data-action="open-project"], [data-action="create-project"]').forEach(button => button.addEventListener('click',() => closeDynamicDialog(),{once:true}));
  }

  openCommand() {const dialog = $('[data-command-dialog]') as HTMLDialogElement,input = $('[data-command-input]') as HTMLInputElement;if (!dialog.open) dialog.showModal();document.body.classList.add('dialog-open');input.value = '';this.ui.commandIndex = 0;this.renderCommandResults('');input.focus();}
  renderCommandResults(query = '') {
    const q = query.toLowerCase().trim(),projects: CommandItem[] = this.state.projects.map(project => ({id:project.id,type:'project',title:project.name,copy:`${project.reference} · ${project.status}${project.demo ? ' · Demo' : ''}`,icon:'folder',projectId:project.id}));
    const views: CommandItem[] = NAV_ITEMS.map(item => ({id:item.id,type:'view',title:item.label,copy:'Open product module',icon:item.icon,view:item.id}));
    const actions: CommandItem[] = [{id:'create',type:'action',title:'Create a new project',copy:'Project action',icon:'plus',action:'create-project'},{id:'export',type:'action',title:'Export workspace data',copy:'Download structured JSON',icon:'download',action:'export-workspace'},{id:'settings',type:'action',title:'Cloud & AI integrations',copy:'Open settings',icon:'cloud',action:'settings-integrations'}];
    this.commandItems = [...projects,...views,...actions].filter(item => !q || `${item.title} ${item.copy}`.toLowerCase().includes(q)).slice(0,16);this.ui.commandIndex = Math.min(this.ui.commandIndex,Math.max(0,this.commandItems.length - 1));
    $('[data-command-results]').innerHTML = this.commandItems.length ? this.commandItems.map((item,index) => `${index === 0 || this.commandItems[index-1].type !== item.type ? `<div class="command-group-label">${item.type === 'project' ? 'Projects' : item.type === 'view' ? 'Modules & pages' : 'Actions'}</div>` : ''}<button class="command-item ${index === this.ui.commandIndex ? 'selected' : ''}" data-command-index="${index}">${icon(item.icon)}<span><strong>${e(item.title)}</strong><small>${e(item.copy)}</small></span><span>↵</span></button>`).join('') : '<div class="empty-state" style="min-height:180px;border:0"><h3>No results</h3><p>Try a project name, reference or module.</p></div>';
  }
  highlightCommand() {document.querySelectorAll('.command-item').forEach((item,index) => item.classList.toggle('selected',index === this.ui.commandIndex));document.querySelector('.command-item.selected')?.scrollIntoView({block:'nearest'});}
  async runCommand(item: CommandItem) {($('[data-command-dialog]') as HTMLDialogElement).close();if (item.type === 'project' && item.projectId) this.selectProject(item.projectId,'project');else if (item.type === 'view' && item.view) this.navigate(item.view);else if (item.action === 'settings-integrations') {this.ui.settingsSection = 'integrations';this.navigate('settings');}else if (item.action) await this.performAction(item.action,document.body);}

  async uploadFiles(files: File[],folder: string,description: string) {
    const project = this.activeProject();if (!project) throw new Error('Create or select a project before uploading files.');
    const uploaded: ProjectAsset[] = [];
    for (const file of files) uploaded.push(await this.storeFileAsset(project,file,folder,description));
    await this.commit(project,`Uploaded ${uploaded.length} asset${uploaded.length === 1 ? '' : 's'}`,'Assets');this.render();toast({title:`${uploaded.length} asset${uploaded.length === 1 ? '' : 's'} uploaded`,copy:folder});
    return uploaded;
  }
  async storeFileAsset(project: ArchitectureProject,file: File,folder: string,description: string,version = 1) {
    const extension = validateAssetFile(file);await validateAssetSignature(file,extension);
    const asset: ProjectAsset = {id:uid('asset'),name:file.name,type:file.type || 'application/octet-stream',size:file.size,folder,description,version,createdAt:isoNow(),history:[]};
    if (this.mode === 'cloud') {if (!project.workspaceId) project.workspaceId = this.workspaceId;const stored = await uploadCloudAsset(project.workspaceId || this.workspaceId,project.id,file,{folder,description,version});asset.id = stored.id;asset.storagePath = stored.storage_path;}
    else {await saveLocalFile(asset.id,file);this.assetUrlCache.set(asset.id,URL.createObjectURL(file));}
    project.assets.unshift(asset);return asset;
  }
  async uploadAssetVersion(id: string,file: File) {
    const project = this.activeProject(),asset = project?.assets.find(item => item.id === id);if (!project || !asset) throw new Error('The asset could not be found.');
    const extension = validateAssetFile(file);await validateAssetSignature(file,extension);const previousVersion = asset.version,nextVersion = previousVersion + 1;
    const historyEntry: NonNullable<ProjectAsset['history']>[number] = {version:previousVersion,createdAt:asset.createdAt,name:asset.name,size:asset.size,storagePath:asset.storagePath};
    if (this.mode === 'cloud') {
      if (!asset.storagePath) throw new Error('This reference asset has no private cloud file to version. Upload it as a new project asset first; no changes were made.');
      const previousPath = asset.storagePath,stored = await uploadCloudAsset(project.workspaceId || this.workspaceId,project.id,file,{folder:asset.folder,description:asset.description,version:nextVersion,assetId:asset.id});
      historyEntry.storagePath = previousPath;asset.id = stored.id;asset.storagePath = stored.storage_path;
    } else {
      const localKey = `${asset.id}-v${previousVersion}`;let previous: Blob | undefined;
      if (asset.url) {const response = await fetch(asset.url);if (!response.ok) throw new Error('The previous reference file could not be read. No changes were made.');previous = await response.blob();}
      else previous = await getLocalFile(asset.id);
      if (!previous) throw new Error('The previous file bytes are unavailable. Re-upload the asset as a new file; the current version was not replaced.');
      await saveLocalFile(localKey,previous);
      try {await saveLocalFile(asset.id,file);} catch (error) {await deleteLocalFile(localKey).catch(() => {});throw error;}
      historyEntry.storagePath = undefined;historyEntry.localKey = localKey;asset.url = undefined;asset.storagePath = undefined;
      const oldUrl = this.assetUrlCache.get(asset.id);this.assetUrlCache.set(asset.id,URL.createObjectURL(file));if (oldUrl) URL.revokeObjectURL(oldUrl);
    }
    asset.history = [...(asset.history || []),historyEntry];asset.name = file.name;asset.type = file.type || asset.type;asset.size = file.size;asset.version = nextVersion;asset.createdAt = isoNow();
    await this.commit(project,`Asset ${asset.name} updated to version ${nextVersion}`,'Assets');this.render();toast({title:`Version ${nextVersion} saved`,copy:'The previous file bytes are retained in asset history.'});
  }
  async deleteLocalAssetFiles(asset: ProjectAsset) {await deleteLocalFile(asset.id);for (const version of asset.history || []) if (version.localKey) await deleteLocalFile(version.localKey);}
  async getAssetBlob(asset: ProjectAsset,version?: number): Promise<Blob> {
    if (version && version !== asset.version) {const historical = asset.history?.find(item => item.version === version);if (!historical) throw new Error('That asset version could not be found.');if (historical.localKey) {const file = await getLocalFile(historical.localKey);if (file) return file;}if (historical.storagePath) {const url = await cloudAssetUrl(historical.storagePath),response = await fetch(url);if (!response.ok) throw new Error('The historical cloud file could not be downloaded.');return response.blob();}throw new Error('This historical file bytes are not available.');}
    if (asset.storagePath) {const url = await cloudAssetUrl(asset.storagePath),response = await fetch(url);if (!response.ok) throw new Error('The cloud file could not be downloaded.');return response.blob();}
    if (asset.url) {const response = await fetch(asset.url);if (!response.ok) throw new Error('The reference file could not be loaded.');return response.blob();}
    const file = await getLocalFile(asset.id);if (file) return file;throw new Error('The local file bytes are unavailable. Re-upload the file or restore them from backup.');
  }
  async resolveImageReference(reference: string): Promise<string> {
    if (!reference) return placeholderImage;if (!reference.startsWith('asset:')) return reference;
    const id = reference.slice(6),project = this.state.projects.find(item => item.assets.some(asset => asset.id === id)),asset = project?.assets.find(item => item.id === id);if (!asset) return placeholderImage;
    if (asset.url) return asset.url;if (asset.storagePath) return cloudAssetUrl(asset.storagePath);
    if (this.assetUrlCache.has(id)) return this.assetUrlCache.get(id)!;const url = await localFileUrl(id);if (url) this.assetUrlCache.set(id,url);return url || placeholderImage;
  }
  hydrateImageRefs(root: ParentNode) {
    root.querySelectorAll<HTMLImageElement>('img[data-image-ref]').forEach(image => {const reference = image.dataset.imageRef || '';this.resolveImageReference(reference).then(url => {if (url) image.src = url;}).catch(() => {image.src = placeholderImage;image.alt = 'Image unavailable';});});
    root.querySelectorAll<HTMLIFrameElement>('iframe[data-asset-frame]').forEach(frame => {const reference = frame.dataset.assetFrame || '';this.resolveImageReference(reference).then(url => {if (url) frame.src = url;}).catch(() => frame.remove());});
  }
  async downloadAsset(id: string,version?: number) {const project = this.activeProject(),asset = project?.assets.find(item => item.id === id);if (!asset) throw new Error('Asset not found.');const blob = await this.getAssetBlob(asset,version);downloadBlob(blob,version && version !== asset.version ? `v${version}-${asset.name}` : asset.name);}

  exportWorkspace() {const payload = {product:'ArkHimar Architecture & Spatial Lab',exportedAt:isoNow(),version:1,notice:'Structured project data and asset metadata only. Local and cloud file bytes are not embedded.',state:this.state};downloadText(JSON.stringify(payload,null,2),`arkhimar-architecture-${new Date().toISOString().slice(0,10)}.json`,'application/json;charset=utf-8');toast({title:'Workspace data exported',copy:'File bytes are not included in JSON exports.',tone:'info'});}
  async importWorkspace(file: File) {
    if (this.mode === 'cloud') throw new Error('Cloud workspaces are protected from direct JSON replacement. Sign out to import into the separate local workspace, or use an authorised server migration.');
    if (file.size > 25 * 1024 * 1024) throw new Error('Workspace JSON imports must be smaller than 25 MB.');const parsed = JSON.parse(await file.text());if (parsed.version !== 1 || !parsed.state || !Array.isArray(parsed.state.projects)) throw new Error('This is not a valid ArkHimar Architecture workspace export.');
    if (!await confirmAction('Replace the local workspace?',`${parsed.state.projects.length} projects will be imported. File bytes are not embedded, so non-demo assets will need to be re-uploaded.`,'Import and replace',true)) return;
    await clearLocalFiles();const imported = parsed.state as WorkspaceState;imported.projects = imported.projects.map(project => {const normalised = normaliseProject(project);if (!normalised.demo) normalised.assets = normalised.assets.map(asset => ({...asset,url:undefined,storagePath:undefined,history:[],description:`${asset.description} File bytes must be re-uploaded.`.trim()}));return normalised;});imported.activeProjectId = imported.projects[0]?.id || '';this.state = imported;this.ui = this.defaultUI();await this.persistLocal();this.navigate('overview');toast({title:'Workspace imported',copy:'Re-upload non-demo file bytes before using asset previews.',tone:'info'});
  }
  async resetDemo() {if (this.mode === 'cloud') throw new Error('Sign out before restoring the separate local demo workspace.');if (!await confirmAction('Restore the illustrative demo?','Your current local projects will be replaced by the three original sample projects. Export your data first if needed.','Restore demo',true)) return;await clearLocalFiles();this.state = createDemoState();this.ui = this.defaultUI();await this.persistLocal();this.navigate('overview');toast({title:'Illustrative demo restored',tone:'info'});}
  async clearWorkspace() {if (this.mode === 'cloud') throw new Error('Cloud projects must be deleted individually with their access controls. This action only clears local data.');if (!await confirmAction('Clear all local architecture data?','Projects, module data and local file blobs will be removed from this browser. This cannot be undone.','Clear local data',true)) return;await clearLocalFiles();const fresh = createDemoState();fresh.projects = [];fresh.activeProjectId = '';this.state = fresh;this.ui = this.defaultUI();await this.persistLocal();this.navigate('overview');toast({title:'Local workspace cleared',tone:'info'});}
  async checkAIStatus() {if (this.mode !== 'cloud') {toast({title:'Cloud AI status unavailable locally',copy:backendConfigured ? 'Sign in to the explicitly configured Architecture cloud. No provider has been contacted.' : 'Architecture cloud and AI are disabled in this release. No provider has been contacted; local deterministic tools remain available.',tone:'info'});return;}this.ui.cloudAIStatus = await getCloudAIStatus();this.render();toast({title:this.ui.cloudAIStatus.configured ? 'Cloud AI provider configured' : 'Cloud AI is not configured',copy:this.ui.cloudAIStatus.configured ? `${this.ui.cloudAIStatus.provider} · text ${this.ui.cloudAIStatus.text ? 'ready' : 'unavailable'} · image ${this.ui.cloudAIStatus.image ? 'ready' : 'unavailable'}` : 'Local deterministic tools remain available.',tone:this.ui.cloudAIStatus.configured ? 'success' : 'info'});}

  initialiseFloorPlan(project: ArchitectureProject) {
    const canvas = $('[data-floorplan-canvas]'),plan = project.floorPlans.find(item => item.id === this.ui.floorPlanId) || project.floorPlans[0];if (!canvas || !plan) return;
    this.floorEditor = new FloorPlanEditor(canvas,plan,{onChange:(updated,transient) => {const index = project.floorPlans.findIndex(item => item.id === updated.id);if (index >= 0) project.floorPlans[index] = updated;updated.updatedAt = isoNow();if (!transient) {updated.layoutNote = 'Room blocks were edited manually; review geometry, room areas, adjacency and circulation.';updated.layoutScale = undefined;this.updateShell();}this.autosave(project);},onSelect:id => {this.ui.selectedRoomId = id;if (!this.floorEditor?.isPointerActive()) this.render();},onHistory:(undo,redo) => {const undoButton = document.querySelector('[data-action="plan-undo"]') as HTMLButtonElement | null,redoButton = document.querySelector('[data-action="plan-redo"]') as HTMLButtonElement | null;if (undoButton) undoButton.disabled = !undo;if (redoButton) redoButton.disabled = !redo;}});
    const savedState = this.floorEditorStates.get(plan.id);if (savedState) this.floorEditor.restoreState(savedState);else if (this.ui.selectedRoomId) this.floorEditor.selectRoom(this.ui.selectedRoomId);
  }
  initialiseViewer(project: ArchitectureProject) {
    if (this.ui.viewerMode === 'boxes') {this.initialiseBoxViewer(project);return;}
    const container = $('[data-viewer]');if (!container) return;
    const modeler = this.ui.viewerMode === 'modeler',plan = modeler ? project.floorPlans.find(item => item.id === this.ui.floorPlanId) || project.floorPlans[0] : undefined;
    if (modeler && plan) this.initialiseModelerPlan(project,plan);
    try {
      this.viewer = new VisualisationViewer(container,project.visualisation,plan,this.ui.selectedRoomId);this.ui.viewerError = '';
      this.viewer.onError = message => {this.ui.viewerError = message;toast({title:'3D viewer error',copy:message,tone:'error'});};
      this.viewer.onModelLoaded = name => {const label = document.querySelector('[data-viewer-model-name]');if (label) label.textContent = name;};
      if (!modeler && project.visualisation.modelName) this.hydrateViewerModel(project).catch(error => this.handleError(error));
    } catch (error) {this.ui.viewerError = `WebGL could not be started: ${error instanceof Error ? error.message : String(error)}`;container.innerHTML = `<div class="empty-state" style="height:100%;border:0"><span class="empty-icon">${icon('warning','icon-lg')}</span><h3>WebGL is unavailable</h3><p>${e(this.ui.viewerError)}</p><span class="help-text">Project data and model files are safe. Try a browser with hardware acceleration enabled.</span></div>`;}
  }
  initialiseBoxViewer(project: ArchitectureProject) {
    const container = $('[data-box-viewer]'),model = project.boxModels.find(item => item.id === this.ui.boxModelId) || project.boxModels[0];if (!container || !model) return;
    try {
      const viewer = new BoxModelViewer(container,model,{selectedId:this.ui.selectedBoxElementId,tool:this.ui.boxTool,settings:project.visualisation,
        onSelect:id => {this.ui.selectedBoxElementId = id;this.ui.boxModelTab = 'element';this.render();},
        onEditStart:updated => beginBoxViewerEdit(this,updated),
        onTransform:(updated,element) => transformBoxViewer(this,updated,element),
        onCommit:(updated,element) => {commitBoxViewer(this,updated,element).catch(error => this.handleError(error));},
        onError:message => {this.ui.viewerError = message;toast({title:'Box viewer error',copy:message,tone:'error'});}
      });
      this.boxViewer = viewer;this.ui.viewerError = '';
      if (this.boxReferenceFile) {
        const file = this.boxReferenceFile;viewer.importReference(file).then(result => {if (this.boxViewer !== viewer) return;this.ui.boxReferenceName = file.name;viewer.setReferenceVisible(this.ui.boxReferenceVisible !== false);updateBoxReferenceStatus(this,`${result.meshes} mesh${result.meshes === 1 ? '' : 'es'} · session reference · coordinates preserved`);}).catch(error => {if (this.boxViewer !== viewer) return;this.boxReferenceFile = null;this.ui.boxReferenceName = '';this.ui.viewerError = error instanceof Error ? error.message : String(error);updateBoxReferenceStatus(this);this.handleError(error);});
      } else updateBoxReferenceStatus(this);
    } catch (error) {this.ui.viewerError = `WebGL could not be started: ${error instanceof Error ? error.message : String(error)}`;container.innerHTML = `<div class="empty-state" style="height:100%;border:0"><span class="empty-icon">${icon('warning','icon-lg')}</span><h3>WebGL is unavailable</h3><p>${e(this.ui.viewerError)}</p><span class="help-text">Project data and model files are safe. Try a browser with hardware acceleration enabled.</span></div>`;}
  }
  initialiseModelerPlan(project: ArchitectureProject,plan: ArchitectureProject['floorPlans'][number]) {
    const canvas = $('[data-modeler-plan]');if (!canvas) return;
    this.floorEditor = new FloorPlanEditor(canvas,plan,{onChange:(updated,transient) => {
      const index = project.floorPlans.findIndex(item => item.id === updated.id);if (index >= 0) project.floorPlans[index] = updated;updated.updatedAt = isoNow();
      if (!transient) {updated.layoutNote = 'Room geometry edited in Simple Modeler; conceptual walls and openings require technical review.';updated.layoutScale = undefined;this.viewer?.loadFloorPlan(updated,this.ui.selectedRoomId,false);this.updateShell();}
      this.autosave(project);
    },onSelect:id => {this.ui.selectedRoomId = id;if (!this.floorEditor?.isPointerActive()) this.render();},onHistory:(undo,redo) => {
      const undoButton = document.querySelector('[data-action="plan-undo"]') as HTMLButtonElement | null,redoButton = document.querySelector('[data-action="plan-redo"]') as HTMLButtonElement | null;if (undoButton) undoButton.disabled = !undo;if (redoButton) redoButton.disabled = !redo;
    }});
    const savedState = this.floorEditorStates.get(plan.id);if (savedState) this.floorEditor.restoreState(savedState);else if (this.ui.selectedRoomId) this.floorEditor.selectRoom(this.ui.selectedRoomId);
  }
  async hydrateViewerModel(project: ArchitectureProject) {
    const asset = project.assets.find(item => item.name === project.visualisation.modelName && /\.(glb|gltf)$/i.test(item.name));if (!asset || !this.viewer || this.viewerLoadedAsset === asset.id) return;
    this.viewerLoadedAsset = asset.id;const blob = await this.getAssetBlob(asset),file = new File([blob],asset.name,{type:asset.type});await this.viewer.importModel(file);
  }
}

const app = new ArchitectureApp();
app.init().catch(error => app.handleError(error));
export default app;
