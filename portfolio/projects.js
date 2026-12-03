import {createClient} from '@supabase/supabase-js';
import {practiceCategories} from './catalog.mjs';

const section = document.querySelector('[data-project-practice]');
const practice = section?.dataset.projectPractice;
const grid = section?.querySelector('.work-grid');
const filters = section?.querySelector('.work-filters');
const announcement = section?.querySelector('.work-filter-status');
const config=globalThis.__ARKHIMAR_CONFIG__||{};
let activeCategory = '';

function updateFilters() {
  if (!filters || !grid) return;
  const cards = Array.from(grid.children);
  const categories = [...new Set(cards.map(card => card.dataset.category).filter(Boolean))];
  const preferred = [...new Set(Object.values(practiceCategories))];
  const choices = ['', ...preferred.filter(category => categories.includes(category)),
    ...categories.filter(category => !preferred.includes(category)).sort()];
  for (const category of choices) {
    if (Array.from(filters.children).some(button => button.value === category)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.value = category;
    button.textContent = category || 'All';
    button.addEventListener('click', () => {
      activeCategory = category;
      updateFilters();
    });
    const next = Array.from(filters.children).find(item => choices.indexOf(item.value) > choices.indexOf(category));
    filters.insertBefore(button, next || null);
  }
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.value === activeCategory));
  }
  let visible = 0;
  for (const card of cards) {
    card.hidden = Boolean(activeCategory && card.dataset.category !== activeCategory);
    if (!card.hidden) visible++;
  }
  filters.hidden = categories.length < 2;
  announcement.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
}

updateFilters();

if(practice&&grid&&config.supabaseUrl&&config.supabaseAnonKey){
  const client=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:false}});
  let query = client.from('portfolio_projects').select('id,title,summary,image_url,external_url,status,tags,practice')
    .eq('published', true).order('sort_order').order('created_at', {ascending: false});
  if (practice !== 'all') query = query.eq('practice', practice);
  const {data}=await query;
  for(const project of data||[]){
    let link;
    try {
      const url = new URL(project.external_url);
      if (url.protocol === 'https:' || url.protocol === 'http:') link = url;
    } catch {}
    const wrapper=document.createElement(link?'a':'article');wrapper.className='work-card reveal is-visible';
    if(link){wrapper.href=link.href;if(link.origin!==location.origin){wrapper.target='_blank';wrapper.rel='noopener noreferrer'}}
    const image=document.createElement('img');image.src=project.image_url;image.alt=project.title;image.loading='lazy';
    const copy=document.createElement('div');copy.className='work-copy';
    const discipline = practiceCategories[project.practice] || project.practice;
    const designTag = project.tags?.[0]?.replace(/^#\s*/, '').trim();
    const knownCategory = Array.from(filters?.children || []).find(button => button.value.toLowerCase() === designTag?.toLowerCase())?.value;
    const category = practice === 'design' ? (knownCategory || designTag || 'Other Design') : discipline;
    wrapper.dataset.category = category;
    const label = document.createElement('span');
    label.className = 'work-category';
    label.textContent = category === discipline ? discipline : `${discipline} · ${category}`;
    const row=document.createElement('div');row.className='work-title-row';const title=document.createElement('h3');title.textContent=project.title;const status=document.createElement('small');status.textContent=project.status;
    const summary=document.createElement('p');summary.textContent=project.summary;const tags=document.createElement('div');tags.className='tags';
    for(const item of project.tags||[]){const tag=document.createElement('span');tag.textContent=item.startsWith('#')?item:`# ${item}`;tags.append(tag)}
    row.append(title,status);copy.append(label,row,summary,tags);wrapper.append(image,copy);grid.append(wrapper);
  }
  updateFilters();
}
