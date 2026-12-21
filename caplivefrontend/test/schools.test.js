import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCHOOL_NAMES, PROGRAMS, searchSchools, findSchool, cleanSchoolName, normalizeProgram, rememberSchoolFromUrl, getRememberedSchool, needsSchoolStep } from '../src/lib/schools.js';

const memoryStorage = () => {
  const store = new Map();
  return { setItem: (k, v) => store.set(k, v), getItem: k => store.get(k) ?? null };
};

test('uses the full client school list', () => {
  assert.equal(SCHOOL_NAMES.length, 403);
  assert.equal(new Set(SCHOOL_NAMES).size, 403);
  assert.deepEqual(searchSchools(''), SCHOOL_NAMES);
});

test('every listed school can be found by its own name', () => {
  for (const name of SCHOOL_NAMES) {
    assert.equal(findSchool(name), name);
    assert.ok(searchSchools(name).includes(name), name);
  }
});

test('search ignores case, punctuation and æ/ø/å spelling', () => {
  assert.deepEqual(searchSchools('orestad'), ['Ørestad Gymnasium']);
  assert.ok(searchSchools('århus').includes('Aarhus Katedralskole'));
  assert.ok(searchSchools('HC orsted').includes('H.C. Ørsted Gymnasiet, Frederiksberg'));
  assert.deepEqual(searchSchools('sosu nord').sort(), ['SOSU Nord, Aalborg', 'Sosu Nord, Hjørring.']);
  assert.deepEqual(searchSchools('zzzz'), []);
});

test('school names and programs from links are validated', () => {
  assert.equal(findSchool('ørestad gymnasium'), 'Ørestad Gymnasium');
  assert.equal(findSchool('Not a school'), null);
  assert.equal(cleanSchoolName('  My   <b>School '), 'My bSchool');
  assert.equal(cleanSchoolName(null), '');
  for (const { value } of PROGRAMS) assert.equal(normalizeProgram(value), value);
  assert.equal(normalizeProgram('frisoer'), 'frisør');
  assert.equal(normalizeProgram('STX'), 'stx');
  assert.equal(normalizeProgram('null'), null);
});

test('school from the studentlife.dk link is remembered for the checkout form', () => {
  const storage = memoryStorage();
  assert.equal(rememberSchoolFromUrl('?program=stx&school=%C3%B8restad%20gymnasium', storage), 'Ørestad Gymnasium');
  assert.equal(getRememberedSchool(storage), 'Ørestad Gymnasium');
  assert.equal(rememberSchoolFromUrl('?program=stx', storage), null);
  assert.equal(getRememberedSchool({ getItem: () => { throw new Error('blocked'); } }), '');
});

test('configurator asks for school and education only when one is missing', () => {
  const storage = memoryStorage();
  assert.equal(needsSchoolStep('', storage), true);
  assert.equal(needsSchoolStep('?program=stx', storage), true);
  assert.equal(needsSchoolStep('?school=Lokal%20Skole', storage), true);
  assert.equal(needsSchoolStep('?program=null&school=Lokal%20Skole', storage), true);
  assert.equal(needsSchoolStep('?program=stx&school=Lokal%20Skole', storage), false);
  rememberSchoolFromUrl('?school=Lokal%20Skole', storage);
  assert.equal(needsSchoolStep('?program=stx', storage), false);
});
