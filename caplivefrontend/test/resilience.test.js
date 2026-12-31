import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installDomGuard } from '../src/lib/domGuard.js';
import { shouldUpdate } from '../src/lib/freshReload.js';
import { createIdleClock, IDLE_LIMIT_MS } from '../src/lib/idle.js';
import { saveDesign, loadDesign, matchesDefaults, hasSavedAccessories, saveSteps, loadSteps } from '../src/lib/designStorage.js';

const memoryStorage = (quota = Infinity) => {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { if (value.length > quota) throw new Error('QuotaExceededError'); data.set(key, value); },
  };
};

test('the page is marked Danish and not translatable', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<html lang="da" translate="no">/);
  assert.match(html, /<meta name="google" content="notranslate" \/>/);
});

test('nodes moved by a translator do not throw, normal DOM calls are unchanged', () => {
  const calls = [];
  const proto = {
    removeChild(child) { calls.push(['remove', child]); return child; },
    insertBefore(node, reference) { calls.push(['insert', node, reference]); return node; },
  };
  installDomGuard(proto);
  const parent = Object.create(proto);
  const own = { parentNode: parent };
  const moved = { parentNode: {} };
  parent.removeChild(own);
  parent.insertBefore('new', own);
  parent.insertBefore('new', null);
  assert.equal(parent.removeChild(moved), moved);
  parent.insertBefore('new', moved);
  assert.deepEqual(calls, [['remove', own], ['insert', 'new', own], ['insert', 'new', null], ['insert', 'new', null]]);
});

test('an outdated page reloads once per version and never in a loop', () => {
  const storage = memoryStorage();
  assert.equal(shouldUpdate('a', 'a', storage), false);
  assert.equal(shouldUpdate('a', undefined, storage), false);
  assert.equal(shouldUpdate('a', 'b', storage), true);
  assert.equal(shouldUpdate('a', 'b', storage), false);
  assert.equal(shouldUpdate('a', 'c', storage), true);
  assert.equal(shouldUpdate('a', 'b', { getItem() { throw new Error('blocked'); } }), false);
});

test('idle after five minutes without activity', () => {
  let now = 0;
  const clock = createIdleClock(IDLE_LIMIT_MS, () => now);
  now = 299_999;
  assert.equal(clock.expired(), false);
  clock.touch();
  now += 299_999;
  assert.equal(clock.expired(), false);
  now += 1;
  assert.equal(clock.expired(), true);
});

test('a design and its accessories survive a refresh', () => {
  const storage = memoryStorage();
  const design = { KOKARDE: { Type: 'x' }, FOER: { Farve: 'Hvid' } };
  assert.equal(saveDesign('1', design, null, storage), 'full');
  assert.equal(hasSavedAccessories('1', 'stx-premium', storage), false);
  saveDesign('1', design, 'stx-premium', storage);
  assert.deepEqual(loadDesign('1', storage), design);
  assert.equal(hasSavedAccessories('1', 'stx-premium', storage), true);
  assert.equal(hasSavedAccessories('1', 'stx-luksus', storage), false);
});

test('photos too large to store do not cost the other choices', () => {
  const storage = memoryStorage(500);
  const design = { FOER: { Farve: 'Sort', 'Indvendigt foer billede': 'data:image/png;'.repeat(100) } };
  assert.equal(saveDesign('1', design, null, storage), 'without-photos');
  assert.deepEqual(loadDesign('1', storage), { FOER: { Farve: 'Sort' } });
});

test('a saved design that misses steps is not restored', () => {
  const defaults = { KOKARDE: { Farve: 'Guld' }, FOER: {}, note: '' };
  assert.equal(matchesDefaults({ KOKARDE: {}, FOER: { a: 1 } }, defaults), true);
  for (const bad of [null, [], {}, { KOKARDE: null, FOER: {} }, { KOKARDE: {}, FOER: 5 }, { KOKARDE: {}, FOER: [] }]) {
    assert.equal(matchesDefaults(bad, defaults), false);
  }
});

test('storage and randomUUID keep working in browsers that block or miss them', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>\s*\/\/ With cookies blocked[\s\S]*?<\/script>/)[0].replace(/<\/?script>/g, '');
  const blocked = { configurable: true, get() { throw new Error('SecurityError'); } };
  const window = Object.defineProperties({}, { localStorage: blocked, sessionStorage: blocked });
  const crypto = { getRandomValues: array => globalThis.crypto.getRandomValues(array) };
  window.crypto = crypto;
  new Function('window', 'crypto', script)(window, crypto);
  window.sessionStorage.setItem('a', 1);
  assert.equal(window.sessionStorage.getItem('a'), '1');
  assert.equal(window.localStorage.getItem('a'), null);
  assert.match(crypto.randomUUID(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const real = memoryStorage();
  const normal = { localStorage: real, sessionStorage: real };
  new Function('window', 'crypto', script)(normal, crypto);
  assert.equal(normal.sessionStorage, real);
});

test('opened steps keep their tick after a refresh', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadSteps('a', storage), []);
  saveSteps('a', new Set(['KOKARDE', 'BRODERI']), storage);
  assert.deepEqual(loadSteps('a', storage), ['KOKARDE', 'BRODERI']);
  assert.deepEqual(loadSteps('b', storage), []);
  storage.setItem('cap_design_steps_a', '{broken');
  assert.deepEqual(loadSteps('a', storage), []);
});
