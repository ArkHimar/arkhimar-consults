import {mkdir, writeFile} from 'node:fs/promises';
import {SITE_ORIGIN} from '../seo/config.mjs';
import {practiceCategories} from '../portfolio/catalog.mjs';

export const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function casePage(project, {indexable, dynamic}) {
  const {
    title, summary = '', practice, category = '', status = '', tags = '',
    media = '', notes = [], links = [], route,
  } = project;
  const discipline = practiceCategories[practice] || '';
  const pageTitle = `${title} — ArkHimar Portfolio`;
  const practiceLink = practice ? `/portfolio/${practice}` : '/portfolio#selected-works';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#0b1220">
  <title>${pageTitle}</title>
  <meta name="description" content="${summary.replaceAll('"', '&quot;')}">
  <meta name="robots" content="${indexable ? 'index,follow,max-image-preview:large' : 'noindex,follow'}">
  ${dynamic ? '' : `<link rel="canonical" href="${SITE_ORIGIN}${route}">`}
  <link rel="stylesheet" href="/portfolio/styles.css">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header"><div class="container header-inner">
    <a class="logo" href="/portfolio" aria-label="ArkHimar portfolio home">Ark<span>Himar</span></a>
    <a class="project-home-link" href="/portfolio#selected-works">Selected Works</a>
  </div></header>
  <main id="main"${dynamic ? ' data-published-project' : ''}>
    <section class="project-case-hero project-detail container">
      <a class="project-back" data-case-back href="${practiceLink}">← ${discipline || 'Back to Selected Works'}</a>
      ${dynamic ? '<p data-case-message role="status">Loading project…</p><noscript><p>Enable JavaScript to view this published project.</p></noscript>' : ''}
      <article data-case-content${dynamic ? ' hidden' : ''}>
        <div class="project-case-heading">
          <div><p class="eyebrow" data-case-category>${category || discipline}</p><h1 data-case-title>${title}</h1></div>
          <div class="project-detail-intro">
            <p data-case-summary>${summary}</p>
            <div class="project-detail-links" data-case-links>
              ${links.map(([url, label]) => `<a class="secondary-button" href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`).join('')}
            </div>
          </div>
        </div>
        <div class="project-detail-media" data-case-media>${media}</div>
        <div class="project-overview project-overview-grid">
          <div class="project-overview-copy">
            <h2>About the project</h2>
            <div data-case-notes>${notes.map(([heading, note]) => `<section><h3>${escape(heading)}</h3><p>${escape(note)}</p></section>`).join('')}</div>
          </div>
          <aside aria-label="Project information">
            <dl class="project-facts">
              <div><dt>Practice</dt><dd data-case-practice>${discipline}</dd></div>
              <div data-case-status-row${status ? '' : ' hidden'}><dt>Status</dt><dd data-case-status>${status}</dd></div>
              <div data-case-tags-row${tags ? '' : ' hidden'}><dt>Focus</dt><dd data-case-tags>${tags}</dd></div>
            </dl>
          </aside>
        </div>
      </article>
    </section>
  </main>
  <footer class="site-footer"><div class="container footer-inner"><a href="/portfolio">ArkHimar Portfolio</a><a href="/portfolio#contact">Discuss a project ↗</a></div></footer>
  ${dynamic ? '<script src="/runtime-config.js"></script><script type="module" src="/portfolio/projects.js"></script>' : ''}
</body>
</html>`;
}

export async function writeProjectCase(output, project, {indexable = false, dynamic = false} = {}) {
  const directory = `${output}${project.route}`;
  await mkdir(directory, {recursive: true});
  await writeFile(`${directory}/index.html`, casePage(project, {indexable, dynamic}));
}
