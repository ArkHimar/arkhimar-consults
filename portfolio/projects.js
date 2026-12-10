import {createClient} from '@supabase/supabase-js';
import {practiceCategories} from './catalog.mjs';
import {createProjectDeck} from './project-deck.js';
import {renderPublishedProject} from './published-project.js';

const section = document.querySelector('[data-project-practice]');
const practice = section?.dataset.projectPractice;
const grid = section?.querySelector('.work-grid');
const filters = section?.querySelector('.work-filters');
const announcement = section?.querySelector('.work-filter-status');
const config = globalThis.__ARKHIMAR_CONFIG__ || {};
const client = config.supabaseUrl && config.supabaseAnonKey
  ? createClient(config.supabaseUrl, config.supabaseAnonKey, {auth: {persistSession: false}})
  : null;
const casePage = document.querySelector('[data-published-project]');
if (casePage) await renderPublishedProject(casePage, client);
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

const decks = Array.from(section?.querySelectorAll('[data-project-deck]') || [], root => ({
  category: root.dataset.projectDeck,
  setCards: createProjectDeck(root),
}));

function updateDecks() {
  if (!decks.length) return;
  const cards = Array.from(grid.children);
  for (const {category, setCards} of decks) {
    setCards(cards.filter(card => card.dataset.category === category));
  }
}

updateFilters();
updateDecks();
if (decks.length) {
  section.querySelector('#deck-help').hidden = false;
  section.querySelector('.portfolio-project-list').open = false;
}

if (practice && grid && client) {
  let query = client.from('portfolio_projects').select('id,title,summary,image_url,status,tags,practice')
    .eq('published', true).order('sort_order').order('created_at', {ascending: false});
  if (practice !== 'all') query = query.eq('practice', practice);
  const {data}=await query;
  for(const project of data||[]){
    const wrapper = document.createElement('a');
    wrapper.className = 'work-card reveal is-visible';
    wrapper.href = `/portfolio/project?id=${encodeURIComponent(project.id)}`;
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
  updateDecks();
}
