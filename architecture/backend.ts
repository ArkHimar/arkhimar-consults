import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import type {ArchitectureProject, Brief, Concept, ProjectAsset} from './types';

const config = (globalThis as any).__ARKHIMAR_CONFIG__ || {};
// Shared ArkHimar auth keys must not silently enable the unprovisioned Architecture cloud.
// This boolean is deliberately exposed by the build; Supabase credentials remain separate.
export const backendConfigured = config.architectureCloudEnabled === true && Boolean(config.supabaseUrl && config.supabaseAnonKey);
export const supabase: SupabaseClient | null = backendConfigured ? createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}) : null;

export async function cloudSession() {
  if (!supabase) return null;
  const {data:{session},error} = await supabase.auth.getSession();if (error) throw error;
  if (!session) return null;
  const {data:{user},error:userError} = await supabase.auth.getUser();if (userError || !user) return null;
  return {...session,user};
}

export async function cloudMemberships() {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  const session = await cloudSession();if (!session) throw new Error('Sign in to continue.');
  const {data,error} = await supabase.from('workspace_members').select('workspace_id,role,joined_at,workspaces(id,name,slug)').order('joined_at');if (error) throw error;
  return (data || []).map(row => ({workspaceId:row.workspace_id,role:row.role,name:(row.workspaces as any)?.name || 'ArkHimar workspace'}));
}

export async function initialiseCloudWorkspace(name = 'My Architecture Studio') {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  const {data,error} = await supabase.rpc('bootstrap_workspace',{workspace_name:name});if (error) throw error;
  localStorage.setItem('arkhimar.architecture.active-workspace',data);return data as string;
}

export function activeWorkspaceId(memberships: {workspaceId:string}[]) {
  const preferred = localStorage.getItem('arkhimar.architecture.active-workspace') || localStorage.getItem('arkhimar.pm.active-workspace');
  const selected = memberships.find(member => member.workspaceId === preferred) || memberships[0];
  if (selected) localStorage.setItem('arkhimar.architecture.active-workspace',selected.workspaceId);
  return selected?.workspaceId || '';
}

export async function loadCloudProjects(workspaceId: string) {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  const {data,error} = await supabase.from('architecture_projects').select('id,reference,name,data,version,created_at,updated_at,archived_at').eq('workspace_id',workspaceId).order('updated_at',{ascending:false});
  if (error) throw error;
  return (data || []).map(row => ({...(row.data as object),id:row.id,reference:row.reference,name:row.name,workspaceId,cloudVersion:row.version,createdAt:row.created_at,updatedAt:row.updated_at,status:row.archived_at ? 'Archived' : (row.data as any).status})) as ArchitectureProject[];
}

function cleanProject(project: ArchitectureProject) {
  return JSON.parse(JSON.stringify(project, (key,value) => key.startsWith('_') ? undefined : value));
}

export async function createCloudProject(project: ArchitectureProject, workspaceId: string) {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  const session = await cloudSession();if (!session) throw new Error('Your session has expired. Sign in again.');
  const id = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(project.id) ? project.id : crypto.randomUUID();
  const payload = {...cleanProject(project),id,workspaceId,demo:false,cloudVersion:undefined};
  const {data,error} = await supabase.from('architecture_projects').insert({id,workspace_id:workspaceId,reference:project.reference,name:project.name,data:payload,created_by:session.user.id}).select('id,version,data').single();
  if (error) throw error;
  return {...payload,id: data.id,cloudVersion:data.version,workspaceId} as ArchitectureProject;
}

export async function updateCloudProject(project: ArchitectureProject) {
  if (!supabase || !project.workspaceId) throw new Error('Cloud workspace is not available.');
  const payload = cleanProject(project);
  const {data,error} = await supabase.from('architecture_projects').update({reference:project.reference,name:project.name,data:payload,archived_at:project.status === 'Archived' ? new Date().toISOString() : null}).eq('id',project.id).eq('workspace_id',project.workspaceId).eq('version',project.cloudVersion || 1).select('version').maybeSingle();
  if (error) throw error;if (!data) throw new Error('This project changed in another session. Reload before saving again.');
  project.cloudVersion = data.version;return project;
}

export async function deleteCloudProject(project: ArchitectureProject) {
  if (!supabase || !project.workspaceId) throw new Error('Cloud workspace is not available.');
  const {error} = await supabase.from('architecture_projects').delete().eq('id',project.id).eq('workspace_id',project.workspaceId);if (error) throw error;
}

export async function uploadCloudAsset(workspaceId: string, projectId: string, file: File, details: Pick<ProjectAsset,'folder'|'description'|'version'> & {assetId?:string}) {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  const session = await cloudSession();if (!session) throw new Error('Your session has expired. Sign in again.');
  const safeName = file.name.normalize('NFKC').replace(/[^a-zA-Z0-9._-]+/g,'-').slice(-120);
  const path = `${workspaceId}/${projectId}/${crypto.randomUUID()}-${safeName}`;
  const {error:uploadError} = await supabase.storage.from('architecture-assets').upload(path,file,{contentType:file.type || 'application/octet-stream',upsert:false});if (uploadError) throw uploadError;
  const record = {workspace_id:workspaceId,project_id:projectId,storage_path:path,filename:file.name,content_type:file.type || 'application/octet-stream',size_bytes:file.size,folder:details.folder,description:details.description,version:details.version,uploaded_by:session.user.id};
  const query = details.assetId ? supabase.from('architecture_assets').update(record).eq('id',details.assetId).eq('workspace_id',workspaceId).eq('project_id',projectId).select('id,storage_path').maybeSingle() : supabase.from('architecture_assets').insert(record).select('id,storage_path').single();
  const {data,error} = await query;
  if (error || !data) {await supabase.storage.from('architecture-assets').remove([path]);throw error || new Error('The asset record could not be updated. The new file was removed.');}
  return data as {id:string;storage_path:string};
}

export async function cloudAssetUrl(path: string) {
  if (!supabase) return '';
  const {data,error} = await supabase.storage.from('architecture-assets').createSignedUrl(path,300);if (error) throw error;return data.signedUrl;
}

export async function deleteCloudAsset(project: ArchitectureProject, asset: ProjectAsset) {
  if (!supabase || !project.workspaceId) return;
  const paths = [asset.storagePath,...(asset.history || []).map(version => version.storagePath)].filter(Boolean) as string[];
  if (!paths.length) return;
  const {error} = await supabase.from('architecture_assets').delete().eq('project_id',project.id).in('storage_path',paths);if (error) throw error;
  const {error:storageError} = await supabase.storage.from('architecture-assets').remove(paths);if (storageError) throw storageError;
}

async function aiFetch(action: string, payload: Record<string, unknown>) {
  const session = await cloudSession();if (!session) throw new Error('Sign in to use cloud AI.');
  return fetch('/api/v1/architecture/ai',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({action,...payload})});
}
async function throwAIResponseError(response: Response): Promise<never> {
  const result = await response.json().catch(() => ({}));
  const error = new Error(result.message || result.error || 'The cloud AI request could not be completed.') as Error & {status?:number;code?:string};error.status = response.status;error.code = result.error;throw error;
}
async function aiRequest(action: string, payload: Record<string, unknown>) {
  const response = await aiFetch(action,payload);if (!response.ok) await throwAIResponseError(response);
  return response.json().catch(() => ({}));
}
async function aiImageRequest(action: string, payload: Record<string, unknown>) {
  const response = await aiFetch(action,payload);if (!response.ok) await throwAIResponseError(response);
  const blob = await response.blob(),mimeType = blob.type || 'application/octet-stream';
  if (!/^image\/(png|jpeg|webp)$/i.test(mimeType)) throw new Error('The provider response was not a supported PNG, JPEG or WEBP image.');
  if (!blob.size || blob.size > 10 * 1024 * 1024) throw new Error('The generated image is empty or exceeds the 10 MB project-asset limit.');
  return {blob,mimeType,jobId:response.headers.get('X-ArkHimar-Job-Id') || '',provider:response.headers.get('X-ArkHimar-Provider') || 'configured-provider'};
}
export const generateCloudConcepts = (projectId: string, brief: Brief) => aiRequest('concepts',{projectId,brief}) as Promise<{concepts:Concept[];jobId:string;provider:string}>;
export const generateCloudImage = (projectId: string, prompt: string, referenceAssetId?: string) => aiImageRequest('image',{projectId,prompt,referenceAssetId});
export const analyseCinematicMaterial = (projectId: string,assetId: string,prompt: string) => aiRequest('analyse-materials',{projectId,assetId,prompt}) as Promise<{analysis:string;jobId:string;provider:string}>;
export const analyseCinematicEnvironment = (projectId: string,assetId: string,prompt: string,environmentType: string) => aiRequest('analyse-environment',{projectId,assetId,prompt,environmentType}) as Promise<{analysis:string;jobId:string;provider:string}>;
export const generateCinematicCloudImage = (projectId: string,session: {prompt:string;mode:'quick'|'guided';materialAssetId?:string;materialAnalysis?:string;environmentAssetId?:string;environmentType?:string;environmentAnalysis?:string;baseAssetId?:string;geometryLock:boolean;aspectRatio:string;resolution:string}) => aiImageRequest('cinematic-image',{projectId,session});
export const getCloudAIStatus = () => aiRequest('status',{}) as Promise<{configured:boolean;text:boolean;image:boolean;provider:string;imageModel?:string}>;
export async function signOutCloud() {if (supabase) await supabase.auth.signOut({scope:'local'});}
