import assert from 'node:assert/strict';
import test from 'node:test';
import {publishedCover} from '../api/_lib/ticketn-event-cover.js';

const id = '50ad752b-dd0b-4551-b0fe-cd6d3a177fda';
const owner = '5bfa6ddd-051b-41ac-bcd9-abe4779150e6';
const today = '2026-12-05';
const coverPath = owner + '/' + id + '.jpg';
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xdb]);

function backend(event, blob = new Blob([jpeg])) {
  const calls = [];
  const query = {
    select(...args) { calls.push(['select',...args]); return this; },
    eq(...args) { calls.push(['eq',...args]); return this; },
    gte(...args) { calls.push(['gte',...args]); return this; },
    async maybeSingle() { return {data: event}; },
  };
  const client = {
    from(table) { calls.push(['table',table]); return query; },
    storage: {
      from(bucket) {
        calls.push(['bucket',bucket]);
        return {async download(path) {
          calls.push(['download',path]);
          return {data: blob};
        }};
      },
    },
  };
  return {calls,client};
}

test('discovery cover only looks up the requested published and current event', async () => {
  const {calls,client} = backend({owner_id: owner, cover_path: coverPath});
  assert.deepEqual(await publishedCover(client,id,today), jpeg);
  assert.deepEqual(calls, [
    ['table','ticketn_events'], ['select','owner_id,cover_path'], ['eq','id',id],
    ['eq','status','published'], ['gte','date',today], ['bucket','ticketn-event-covers'], ['download',coverPath],
  ]);
});

test('discovery cover skips inaccessible events and noncanonical paths', async () => {
  for (const event of [null, {owner_id: owner, cover_path: owner + '/another.jpg'}]) {
    const {calls,client} = backend(event);
    assert.equal(await publishedCover(client,id,today), null);
    assert.ok(!calls.some(([action]) => action === 'download'));
  }
});

test('discovery cover never serves content with an invalid JPEG signature', async () => {
  const {client} = backend({owner_id: owner, cover_path: coverPath}, new Blob(['<svg></svg>']));
  assert.equal(await publishedCover(client,id,today), null);
});
