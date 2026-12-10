import {readFile, writeFile} from 'node:fs/promises';
import {designWorks, developmentWorks, practiceCategories} from '../portfolio/catalog.mjs';

import {escape, writeProjectCase} from './portfolio-case.mjs';
import {artworkDesign, artworkNotes, caseContent, caseDesign} from './portfolio-case-content.mjs';

function designCard([slug, title]) {
  const image = `/assets/images/portfolio/graphics/${slug}.jpg`;
  return `<a class="work-card reveal design-artwork" href="${image}"><img src="${image}" alt="${escape(title)} artwork" loading="lazy"><div class="work-copy"><div class="work-title-row"><h3>${escape(title)}</h3></div></div></a>`;
}

function developmentCard({id, title, cover, href, status, summary, tags}) {
  return `<a class="work-card reveal" href="${escape(href)}">
    <div class="work-cover work-cover-${escape(id)}" aria-hidden="true"><span>${escape(cover)}</span></div>
    <div class="work-copy"><div class="work-title-row"><h3>${escape(title)}</h3><small>${escape(status)}</small></div>
    <p>${escape(summary)}</p><div class="tags">${tags.map(tag => `<span># ${escape(tag)}</span>`).join('')}</div></div>
  </a>`;
}

function projectCase(card, practice, artwork) {
  const [, classes, attributes, contents] = card.match(/^<(?:a|article) class="([^"]+)"([^>]*)>([\s\S]*)<\/(?:a|article)>$/);
  const title = contents.match(/<h3>([^<]+)<\/h3>/)[1];
  const slug = artwork?.[0] || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const route = `/portfolio/${practice}/${slug}`;
  const destination = attributes.match(/href="([^"]+)"/)?.[1];
  const linkCard = `<a class="${classes}" href="${route}">${contents}</a>`;
  // Keep the existing architecture case study, including its drawing gallery.
  if (destination === route) return {linkCard};

  const note = artwork && artworkNotes[slug];
  const overview = artwork ? [['Artwork', note]] : caseContent[slug];
  const rationale = artwork ? artworkDesign[slug] : caseDesign[slug];
  if (!overview?.[0]?.[1] || !rationale) throw new Error(`Missing project notes for ${route}`);
  const notes = [...overview, ['Design choices', rationale]];

  const links = [];
  if (destination) links.push([destination, artwork ? 'Open full artwork' : 'Open project']);
  if (slug === 'arkhimar-portfolio') {
    links[0][1] = 'View source repository';
    links.unshift(['/portfolio', 'Open portfolio']);
  }
  if (slug === 'arkhimar-pm') links.push(['/project-management/demo', 'Open public demo']);
  if (slug === 'carcare-feedback-automation') links.push(['/carcare/feedback', 'Open customer feedback form']);

  const media = contents.split('<div class="work-copy">', 1)[0].trim();
  const status = contents.match(/<small>([^<]+)<\/small>/)?.[1] || '';
  const tags = [...contents.matchAll(/<span># ([^<]+)<\/span>/g)].map(match => match[1]).join(' · ');
  const summary = artwork ? `Selected ${escape(artwork[2].toLowerCase())} work from the Graphics Design portfolio.`
    : (contents.match(/<p>([^<]+)<\/p>/)?.[1] || '');
  return {linkCard, page: {title, practice, route, category: artwork?.[2], media, status, tags, summary, notes, links}};
}

function labelCards(html, discipline, category = discipline) {
  return html.replace(/class="work-card\b[^"]*"/g, match =>
    `${match} data-category="${escape(category)}"`)
    .replace(/<div class="work-copy">/g, `<div class="work-copy"><span class="work-category">${escape(category === discipline ? discipline : discipline + ' · ' + category)}</span>`)
    .replace(/<img (?![^>]*\bloading=)/g, '<img loading="lazy" ');
}

const filter = '<div class="work-filters" role="group" aria-label="Filter projects by category" hidden></div><p class="work-filter-status" role="status"></p>';

export async function preparePortfolio(output, {indexable = false} = {}) {
  const cardsByPractice = [];
  const routes = new Set();
  for (const [practice, discipline] of Object.entries(practiceCategories)) {
    const path = `${output}/portfolio/${practice}/index.html`;
    const html = await readFile(path, 'utf8');
    const section = /(<section class="selected-work container")>(<h2>[^<]+<\/h2>)<div class="work-grid">([\s\S]*?)<\/div><\/section>/;
    const match = html.match(section);
    if (!match) throw new Error(`Missing selected work section in ${path}`);
    const [, start, heading, cards] = match;
    const artwork = practice === 'design' ? designWorks : [];
    const software = practice === 'development' ? developmentWorks.map(developmentCard) : [];
    const existingCards = cards.match(/<(a|article) class="work-card\b[\s\S]*?<\/\1>/g) || [];
    const works = [
      ...artwork.map(project => ({...projectCase(designCard(project), practice, project), category: project[2]})),
      ...[...existingCards, ...software].map(card => ({
        ...projectCase(card, practice), category: practice === 'design' ? 'Branding' : discipline,
      })),
    ];

    for (const {page} of works) {
      if (!page) continue;
      if (routes.has(page.route)) throw new Error(`Duplicate project route ${page.route}`);
      routes.add(page.route);
      await writeProjectCase(output, page, {indexable});
    }
    cardsByPractice.push(works.map(({linkCard}) => labelCards(linkCard, discipline)));
    const localCards = works.map(({linkCard, category}) => labelCards(linkCard, discipline, category)).join('\n');
    const updated = html.replace(match[0], `${start} data-project-practice="${practice}">${heading}${artwork.length ? filter : ''}<div class="work-grid">${localCards}</div></section>`);
    await writeFile(path, updated);
  }

  await writeProjectCase(output, {title: 'Project details', route: '/portfolio/project'}, {dynamic: true});

  const home = `${output}/portfolio/index.html`;
  const html = await readFile(home, 'utf8');
  const marker = '<!-- selected portfolio works -->';
  if (!html.includes(marker)) throw new Error('Missing selected portfolio works marker');
  const allCards = Array.from(
    {length: Math.max(...cardsByPractice.map(cards => cards.length))},
    (_, index) => cardsByPractice.map(cards => cards[index]).filter(Boolean)
  ).flat();
  const decks = ['automation', 'design', 'development', 'architecture'].map(practice => {
    const title = practiceCategories[practice];
    return `<section class="project-deck" data-project-deck="${escape(title)}" data-deck-practice="${practice}" aria-labelledby="deck-${practice}" hidden>
      <header class="project-deck-header"><h3 id="deck-${practice}">${escape(title)}</h3><a href="/portfolio/${practice}">Explore practice <span aria-hidden="true">↗</span></a></header>
      <div class="project-deck-stage" tabindex="0" role="group" aria-label="${escape(title)} deck" aria-describedby="deck-help"><div class="project-deck-scene" aria-hidden="true"></div></div>
      <div class="project-deck-footer">
        <div class="project-deck-caption" aria-live="polite" aria-atomic="true"><p data-deck-status></p><h4 data-deck-title></h4><p data-deck-summary></p></div>
        <div class="project-deck-actions">
          <a data-deck-link hidden>View project <span aria-hidden="true">→</span></a>
          <button type="button" data-deck-step="-1" aria-label="Previous ${escape(title)} project">←</button>
          <button type="button" data-deck-step="1" aria-label="Next ${escape(title)} project">→</button>
        </div>
      </div>
    </section>`;
  }).join('');
  const section = `<section class="selected-work selected-portfolio container" id="selected-works" data-project-practice="all">
    <h2>Selected Works</h2>
    <p class="selected-portfolio-intro" id="deck-help" hidden>Swipe or drag across a deck, or focus it and use the arrow keys. Each deck loops independently.</p>
    <div class="project-decks">${decks}</div>
    <details class="portfolio-project-list" open>
      <summary>Browse all projects as a list</summary>
      ${filter}
      <div class="work-grid">${allCards.map(card => card.replace('work-card reveal', 'work-card')).join('\n')}</div>
    </details>
  </section>`;
  await writeFile(home, html.replace(marker, section));
}
