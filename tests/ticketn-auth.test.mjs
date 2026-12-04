import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { callbackFrom, entryPath, eventsPath, pathFor, publicError, screenFrom } from '../ticketn-src/auth-flow.mjs';

const url = query => new URL(entryPath + query, 'https://www.arkhimar.com');

test('Ticketn authentication routes use an explicit view list and a fixed return destination', () => {
  for (const input of ['?view=constructor', '?view=__proto__', '?view=//example.test', '?next=https://example.test']) {
    assert.equal(screenFrom(url(input)), 'sign-in');
  }
  assert.equal(pathFor('verify-email'), '/ticketn/sign-in?view=verify-email');
  assert.equal(eventsPath, '/ticketn/events');
});

test('Ticketn callback preserves PKCE codes and detects OAuth cancellations without exposing provider messages', () => {
  assert.deepEqual(callbackFrom(url('?view=reset-password&code=test-code')), {mode:'reset-password', code:'test-code', failed:false});
  const cancelled = callbackFrom(url('#error=access_denied&error_description=private'));
  assert.deepEqual(cancelled, {mode:'sign-in', code:null, failed:true});
});

test('Ticketn sign-in translates provider errors without displaying private details', () => {
  const first = publicError({code:'invalid_credentials', message:'private-provider-detail'}, 'sign-in');
  const second = publicError({code:'user_not_found'}, 'sign-in');
  assert.equal(first, second);
  assert.doesNotMatch(first, /private-provider-detail/);
  assert.match(publicError({status:429}, 'sign-in'), /Too many attempts/);
});

test('Ticketn auth document has a no-referrer boundary and separate public configuration', async () => {
  const html = await readFile(new URL('../ticketn/sign-in/index.html', import.meta.url), 'utf8');
  assert.match(html, /content="no-referrer"/);
  assert.match(html, /content="noindex, nofollow"/);
  assert.match(html, /\/ticketn\/sign-in\/config\.js/);
  assert.doesNotMatch(html, /analytics|\/pm\//);
});
