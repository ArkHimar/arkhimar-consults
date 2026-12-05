import {readFile, writeFile} from 'node:fs/promises';
import {designWorks, developmentWorks, practiceCategories} from '../portfolio/catalog.mjs';

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function designCard([slug, title, category]) {
  const image = `/assets/images/portfolio/graphics/${slug}.jpg`;
  return `<a class="work-card reveal design-artwork" href="${image}" aria-label="${escape(title)} — view full image"><img src="${image}" alt="${escape(title)} artwork" loading="lazy"><div class="work-copy"><div class="work-title-row"><h3>${escape(title)}</h3></div></div></a>`;
}

function developmentCard({id, title, cover, href, status, summary, tags}) {
  const target = href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="work-card reveal" href="${escape(href)}"${target}>
    <div class="work-cover work-cover-${escape(id)}" aria-hidden="true"><span>${escape(cover)}</span></div>
    <div class="work-copy"><div class="work-title-row"><h3>${escape(title)}</h3><small>${escape(status)}</small></div>
    <p>${escape(summary)}</p><div class="tags">${tags.map(tag => `<span># ${escape(tag)}</span>`).join('')}</div></div>
  </a>`;
}

function labelCards(html, discipline, category = discipline) {
  return html.replace(/class="work-card\b[^"]*"/g, match =>
    `${match} data-category="${escape(category)}"`)
    .replace(/<div class="work-copy">/g, `<div class="work-copy"><span class="work-category">${escape(category === discipline ? discipline : discipline + ' · ' + category)}</span>`)
    .replace(/<img (?![^>]*\bloading=)/g, '<img loading="lazy" ');
}

const filter = '<div class="work-filters" role="group" aria-label="Filter projects by category" hidden></div><p class="work-filter-status" role="status"></p>';

export async function preparePortfolio(output) {
  const cardsByPractice = [];
  for (const [practice, discipline] of Object.entries(practiceCategories)) {
    const path = `${output}/portfolio/${practice}/index.html`;
    const html = await readFile(path, 'utf8');
    const section = /(<section class="selected-work container")>(<h2>[^<]+<\/h2>)<div class="work-grid">([\s\S]*?)<\/div><\/section>/;
    if (!section.test(html)) throw new Error(`Missing selected work section in ${path}`);
    const updated = html.replace(section, (_, start, heading, cards) => {
      const isDesign = practice === 'design';
      const artwork = isDesign ? designWorks : [];
      const software = practice === 'development' ? developmentWorks.map(developmentCard) : [];
      const existingCards = cards.match(/<(a|article) class="work-card\b[\s\S]*?<\/\1>/g) || [];
      cardsByPractice.push([
        ...artwork.map(project => labelCards(designCard(project), discipline)),
        ...[...existingCards, ...software].map(card => labelCards(card, discipline))
      ]);
      const localArt = artwork.map(project => labelCards(designCard(project), discipline, project[2])).join('\n');
      const existing = labelCards(cards + software.join('\n'), discipline, isDesign ? 'Branding' : discipline);
      return `${start} data-project-practice="${practice}">${heading}${isDesign ? filter : ''}<div class="work-grid">${localArt}${existing}</div></section>`;
    });
    await writeFile(path, updated);
  }

  const home = `${output}/portfolio/index.html`;
  const html = await readFile(home, 'utf8');
  const marker = '<!-- selected portfolio works -->';
  if (!html.includes(marker)) throw new Error('Missing selected portfolio works marker');
  const allCards = Array.from(
    {length: Math.max(...cardsByPractice.map(cards => cards.length))},
    (_, index) => cardsByPractice.map(cards => cards[index]).filter(Boolean)
  ).flat();
  const section = `<section class="selected-work selected-portfolio container" id="selected-works" data-project-practice="all">
    <h2>Selected Works</h2>
    <p class="selected-portfolio-intro">Explore projects and creative work across different disciplines.</p>
    ${filter}
    <div class="work-grid">${allCards.join('\n')}</div>
  </section>`;
  await writeFile(home, html.replace(marker, section));
}
