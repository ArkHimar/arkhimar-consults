import assert from 'node:assert/strict';
import test from 'node:test';
import {publishedCover, publishedPhotoPaths} from '../api/_lib/ticketn-event-cover.js';

const id = '50ad752b-dd0b-4551-b0fe-cd6d3a177fda';
const owner = '5bfa6ddd-051b-41ac-bcd9-abe4779150e6';
const coverPath = owner + '/' + id + '.jpg';
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xdb]);

function backend(path, blob = new Blob([jpeg])) {
  const calls = [];
  const client = {
    async rpc(name, params) {
      calls.push(['rpc',name,params]);
      return {data: path ? [path].flat() : []};
    },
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

test('discovery cover downloads the private object returned for the requested published event', async () => {
  const {calls,client} = backend(coverPath);
  assert.deepEqual(await publishedCover(client,id), jpeg);
  assert.deepEqual(calls, [
    ['rpc','ticketn_published_photo_paths',{p_event: id}],
    ['bucket','ticketn-event-covers'], ['download',coverPath],
  ]);
});

test('discovery cover skips inaccessible events', async () => {
  const {calls,client} = backend(null);
  assert.equal(await publishedCover(client,id), null);
  assert.ok(!calls.some(([action]) => action === 'download'));
});

test('discovery cover never serves content with an invalid JPEG signature', async () => {
  const {client} = backend(coverPath, new Blob(['<svg></svg>']));
  assert.equal(await publishedCover(client,id), null);
});

test('discovery gallery exposes ordered photos only from the event publication lookup', async () => {
  const extra = owner + '/' + id + '/0123456789abcdef0123456789abcdef.jpg';
  const {calls, client} = backend([coverPath, extra]);
  assert.deepEqual(await publishedPhotoPaths(client, id), [coverPath, extra]);
  assert.deepEqual(await publishedCover(client, id, 1), jpeg);
  assert.deepEqual(calls.at(-1), ['download', extra]);
  assert.equal(await publishedCover(client, id, 2), null);
});

test('gallery lookup falls back to a legacy cover only when the new RPC is missing', async () => {
  const calls = [];
  const client = {async rpc(name) {
    calls.push(name);
    return name === 'ticketn_published_photo_paths' ? {error:{code:'PGRST202'}} : {data:coverPath};
  }};
  assert.deepEqual(await publishedPhotoPaths(client, id), [coverPath]);
  assert.deepEqual(calls, ['ticketn_published_photo_paths', 'ticketn_published_cover_path']);
  await assert.rejects(publishedPhotoPaths({rpc: async () => ({error:{code:'42501'}})}, id), {code:'42501'});
});
