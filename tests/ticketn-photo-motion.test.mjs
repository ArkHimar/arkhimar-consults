import assert from 'node:assert/strict';
import test from 'node:test';
import {photoFall, wrapPhoto} from '../ticketn-src/event-photo-motion.mjs';

test('photo navigation wraps both ways and handles a single or empty gallery', () => {
  assert.equal(wrapPhoto(-1, 5), 4);
  assert.equal(wrapPhoto(5, 5), 0);
  assert.equal(wrapPhoto(-1, 1), 0);
  assert.equal(wrapPhoto(0, 0), 0);
});

test('photo tilts around the floor, accelerates, and settles flat', () => {
  assert.equal(photoFall(0), -0);
  assert.ok(photoFall(.56) < 2 * photoFall(.28));
  assert.equal(photoFall(.84), -90);
  assert.ok(photoFall(.92) > -90);
  assert.equal(photoFall(1), -90);
  assert.equal(photoFall(2), -90);
});
