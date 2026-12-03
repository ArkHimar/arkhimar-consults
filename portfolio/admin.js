import {createClient} from '@supabase/supabase-js';
import {isPortfolioAdminEmail} from '../lib/portfolio-access.mjs';

const config=globalThis.__ARKHIMAR_CONFIG__||{};
const login=document.querySelector('[data-login]'),dashboard=document.querySelector('[data-dashboard]'),loginForm=document.querySelector('[data-login-form]'),editor=document.querySelector('[data-project-form]'),list=document.querySelector('[data-project-list]');
const resetButton = document.querySelector('[data-request-reset]');
const passwordSetup = document.querySelector('[data-password-setup]');
const passwordForm = document.querySelector('[data-password-form]');
const fragment = new URLSearchParams(location.hash.slice(1));
const resetType = fragment.get('type');
const resetToken = fragment.get('token_hash');
let settingPassword = Boolean(resetToken && ['invite', 'recovery'].includes(resetType));
let resetVerified = false;
if (settingPassword) history.replaceState(null, '', location.pathname);
let client,projects=[];

function status(selector,message){const node=document.querySelector(selector);if(node)node.textContent=message}
function resetEditor(){editor.reset();editor.elements.id.value='';editor.elements.status.value='Completed';editor.elements.sort_order.value='100';status('[data-editor-status]','')}
async function sessionState(){
  passwordSetup.hidden = !settingPassword;
  if (settingPassword) {
    login.hidden = true;
    dashboard.hidden = true;
    return;
  }
  const {data:{session}} = await client.auth.getSession();
  const authorised = Boolean(session && isPortfolioAdminEmail(session.user?.email));
  login.hidden = authorised;
  dashboard.hidden = !authorised;
  if (session && !authorised) {
    await client.auth.signOut({scope:'local'});
    status('[data-login-status]', 'This account is not authorised to publish portfolio work.');
  }
  if (authorised) await loadProjects();
}
async function loadProjects(){const {data,error}=await client.from('portfolio_projects').select('*').order('created_at',{ascending:false});if(error){status('[data-editor-status]',error.message);return}projects=data||[];renderProjects()}
function renderProjects(){list.replaceChildren();for(const project of projects){const card=document.createElement('article');card.className='project-admin-card';const image=document.createElement('img');image.src=project.image_url;image.alt='';const content=document.createElement('div');const title=document.createElement('h3');title.textContent=project.title;const meta=document.createElement('p');meta.textContent=`${project.practice} · ${project.published?'Published':'Draft'}`;const actions=document.createElement('div');actions.className='project-admin-actions';for(const [label,action,className] of [['Edit','edit',''],['Delete','delete','danger']]){const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.action=action;button.dataset.id=project.id;button.className=className;actions.append(button)}content.append(title,meta,actions);card.append(image,content);list.append(card)}}

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  status('[data-login-status]', 'Publishing is not configured yet.');
} else {
  client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {storageKey: 'arkhimar-portfolio-auth', detectSessionInUrl: false}
  });
  await sessionState();
  client.auth.onAuthStateChange(() => setTimeout(sessionState, 0));
  loginForm.querySelector('[type="submit"]').disabled = false;
  resetButton.disabled = false;
  passwordForm.querySelector('[type="submit"]').disabled = false;
}
resetButton.addEventListener('click', async () => {
  const email = loginForm.elements.email;
  if (!email.reportValidity()) return;
  resetButton.disabled = true;
  status('[data-login-status]', 'Requesting your link…');
  try {
    const response = await fetch('/api/v1/auth/email', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action:'portfolio_recovery', email:email.value.trim()})
    });
    if (response.status === 429) throw new Error('Please wait 15 minutes before requesting another link.');
    if (!response.ok) throw new Error('The link could not be sent. Please try again.');
    status('[data-login-status]', 'If this email is authorised, check your inbox for the password link.');
  } catch (error) {
    status('[data-login-status]', error.message);
  } finally {
    resetButton.disabled = false;
  }
});
passwordForm.addEventListener('submit', async event => {
  event.preventDefault();
  const password = passwordForm.elements.password.value;
  if (password !== passwordForm.elements.confirm.value) {
    status('[data-password-status]', 'The passwords must match.');
    return;
  }
  const button = passwordForm.querySelector('[type="submit"]');
  button.disabled = true;
  status('[data-password-status]', 'Saving your password…');
  try {
    if (!resetVerified) {
      const {data,error} = await client.auth.verifyOtp({token_hash:resetToken, type:resetType});
      if (error || !data.session || !isPortfolioAdminEmail(data.user?.email)) {
        throw new Error('This password link is invalid or expired. Return to the admin page to request a new one.');
      }
      resetVerified = true;
    }
    const {error} = await client.auth.updateUser({password});
    if (error) throw error;
    passwordForm.reset();
    await client.auth.signOut({scope:'local'});
    settingPassword = false;
    await sessionState();
    status('[data-login-status]', 'Password saved. Sign in with your new password.');
  } catch (error) {
    status('[data-password-status]', error.message);
  } finally {
    button.disabled = false;
  }
});
loginForm.addEventListener('submit',async event=>{event.preventDefault();status('[data-login-status]','Signing in…');const data=new FormData(loginForm);const {error}=await client.auth.signInWithPassword({email:String(data.get('email')).trim(),password:String(data.get('password'))});status('[data-login-status]',error?error.message:'')});
document.querySelector('[data-sign-out]').addEventListener('click',()=>client.auth.signOut());document.querySelector('[data-reset]').addEventListener('click',resetEditor);
list.addEventListener('click',async event=>{const button=event.target.closest('button[data-action]');if(!button)return;const project=projects.find(item=>item.id===button.dataset.id);if(!project)return;if(button.dataset.action==='edit'){for(const key of ['id','title','practice','summary','status','sort_order','external_url','tags'])editor.elements[key].value=key==='tags'?project.tags.join(', '):(project[key]??'');editor.elements.published.checked=project.published;scrollTo({top:editor.offsetTop-110,behavior:'smooth'})}else if(confirm(`Delete “${project.title}”?`)){const {error}=await client.from('portfolio_projects').delete().eq('id',project.id);status('[data-editor-status]',error?error.message:'Project deleted.');if(!error)await loadProjects()}});
editor.addEventListener('submit',async event=>{event.preventDefault();const button=editor.querySelector('button[type="submit"]');button.disabled=true;status('[data-editor-status]','Saving…');try{const data=new FormData(editor),id=String(data.get('id')||''),file=editor.elements.image.files[0];let imageUrl=id?projects.find(item=>item.id===id)?.image_url:'';if(file){if(file.size>20*1024*1024)throw new Error('Image must be under 20 MB.');const extension=file.name.split('.').pop()?.toLowerCase()||'jpg',path=`${crypto.randomUUID()}.${extension}`;const {error}=await client.storage.from('portfolio-assets').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;imageUrl=client.storage.from('portfolio-assets').getPublicUrl(path).data.publicUrl}if(!imageUrl)throw new Error('Please choose a cover image.');const payload={title:String(data.get('title')).trim(),practice:String(data.get('practice')),summary:String(data.get('summary')).trim(),status:String(data.get('status')).trim(),sort_order:Number(data.get('sort_order'))||100,external_url:String(data.get('external_url')).trim()||null,tags:String(data.get('tags')).split(',').map(value=>value.trim()).filter(Boolean),published:data.get('published')==='on',image_url:imageUrl};const query=id?client.from('portfolio_projects').update(payload).eq('id',id):client.from('portfolio_projects').insert(payload);const {error}=await query;if(error)throw error;resetEditor();status('[data-editor-status]','Project saved.');await loadProjects()}catch(error){status('[data-editor-status]',error.message||'Could not save project.')}finally{button.disabled=false}});
