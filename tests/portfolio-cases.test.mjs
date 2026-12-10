import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {designWorks, practiceCategories} from '../portfolio/catalog.mjs';

const readPage = route => readFile(`dist${route}/index.html`, 'utf8');
const projectLinks = html => [...html.matchAll(/<a class="work-card[^"]*"[^>]*href="([^"]+)"[^>]*>/g)];

test('every portfolio card leads to its own same-tab portfolio case with project details', async () => {
  const home = await readPage('/portfolio');
  const cards = projectLinks(home);
  const routes = new Set(cards.map(([, route]) => route));
  assert.equal(routes.size, cards.length);
  assert.ok(routes.size >= designWorks.length);
  for (const [card, route] of cards) {
    assert.match(route, /^\/portfolio\/(automation|design|development|architecture)\/[a-z0-9-]+$/);
    assert.doesNotMatch(card, /target=/);
    const page = await readPage(route);
    assert.ok(page.includes(`href="https://www.arkhimar.com${route}"`));
    if (route.endsWith('/symmetry-court-apartments')) {
      assert.match(page, /Plans and visualisations/);
    } else {
      assert.match(page, /<h3>Design choices<\/h3>\s*<p>[^<]{60,}/, route);
    }
  }

  for (const practice of Object.keys(practiceCategories)) {
    for (const [card, route] of projectLinks(await readPage(`/portfolio/${practice}`))) {
      assert.ok(routes.has(route), route);
      assert.doesNotMatch(card, /target=/);
    }
  }
});

test('launch links on the case pages open with a separate tab and safe opener policy', async () => {
  const ticketn = await readPage('/portfolio/development/ticketn');
  assert.match(ticketn, /href="\/ticketn" target="_blank" rel="noopener noreferrer"/);
  const couture = await readPage('/portfolio/development/jmk-couture');
  assert.match(couture, /href="https:\/\/jmk-couture\.lovable\.app\/" target="_blank" rel="noopener noreferrer"/);
  const artwork = await readPage('/portfolio/design/dependable-god');
  assert.match(artwork, /href="\/assets\/images\/portfolio\/graphics\/dependable-god\.jpg" target="_blank" rel="noopener noreferrer"/);
});
