import assert from 'node:assert/strict';
import test from 'node:test';
import {events, eventUrl, localDay, publishedEvent, readFilters, searchEvents} from '../ticketn-src/market-catalog.mjs';

const filter = (query = '') => readFilters(new URLSearchParams(query));
const friday = new Date('2026-12-11T12:00:00+01:00');

test('published organizer events are searchable and never inherit demo ticket pricing', () => {
  const graduation = publishedEvent({id:'published-event', title:'Instiserve Graduation', venue:'Lagos', date:'2026-12-06'});
  assert.equal(graduation.preview, false);
  assert.equal(graduation.price, null);
  assert.deepEqual(graduation.tiers, []);
  assert.equal(searchEvents([...events, graduation], filter('q=grad'))[0], graduation);
  assert.deepEqual(searchEvents([graduation], filter('price=free')), []);
  assert.deepEqual(searchEvents([graduation], filter('max=100')), []);
  assert.equal(searchEvents([...events, graduation], filter())[0], graduation);
});

test('marketplace combines keyword, city, price and format filters', () => {
  assert.deepEqual(searchEvents(events, filter('q=canvas&city=Lagos&price=free'), friday).map(e => e.id), ['art-in-motion']);
  assert.deepEqual(searchEvents(events, filter('format=Online&max=0'), friday).map(e => e.id), ['studio-sessions']);
  assert.equal(searchEvents(events, filter('q=unlisted+xyz'), friday).length, 0);
});
test('marketplace interprets date filters in Lagos time and sorts numeric prices', () => {
  assert.equal(localDay(new Date('2026-12-10T23:30:00Z')), '2026-12-11');
  assert.deepEqual(searchEvents(events,filter('date=weekend&sort=soonest'),friday).map(e=>e.id),['lagos-creative-summit','art-in-motion']);
  const prices=searchEvents(events,filter('sort=price-low'),friday).map(e=>e.price);
  assert.deepEqual(prices,[...prices].sort((a,b)=>a-b));
});
test('marketplace URL filters accept known values and demo listings are explicit', () => {
  assert.equal(filter('view=constructor&max=-5').view, '');
  assert.equal(filter('city=unlisted&max=-5').max, '');
  assert.ok(events.every(event => event.preview));
  assert.equal(eventUrl('art-in-motion'), '/ticketn/events?event=art-in-motion');
});
