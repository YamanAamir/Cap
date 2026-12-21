// School search and education types for the order flow. The student picks a school from the
// client's list first, then freely picks any education type (client decision: many schools
// offer more types than their name suggests).
import { SCHOOL_NAMES } from '../data/schoolNames.js';

export { SCHOOL_NAMES };

// Same values as the WordPress program popup and the configurator's ?program= parameter.
export const PROGRAMS = [
  { value: 'stx', label: 'STX' },
  { value: 'htx', label: 'HTX' },
  { value: 'hhx', label: 'HHX' },
  { value: 'hf', label: 'HF' },
  { value: 'eux', label: 'EUX' },
  { value: 'eud', label: 'EUD' },
  { value: 'sosuassistent', label: 'Sosuassistent' },
  { value: 'sosuhjælper', label: 'Sosuhjælper' },
  { value: 'frisør', label: 'Frisør' },
  { value: 'kosmetolog', label: 'Kosmetolog' },
  { value: 'pædagog', label: 'Pædagog' },
  { value: 'pau', label: 'PAU' },
  { value: 'ernæringsassistent', label: 'Ernæringsassistent' },
  { value: 'stu', label: 'STU' },
  { value: 'landmand', label: 'Landmand' },
];

const PROGRAM_VALUES = PROGRAMS.map(p => p.value);

// Always the first option in the school list; choosing it lets the student type the name.
export const SCHOOL_NOT_LISTED = 'Min skole er ikke på listen';

const fold = value => String(value || '').toLowerCase()
  .replace(/aa/g, 'å').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();

// Search that ignores case, punctuation and æ/ø/å spelling ("orestad" finds "Ørestad Gymnasium").
// Every word typed must appear; names starting with the query come first. No query: the whole list.
export function searchSchools(query) {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return SCHOOL_NAMES;
  const q = words.join(' ');
  return SCHOOL_NAMES
    .map(name => ({ name, folded: fold(name) }))
    // "hc orsted" should find "H.C. Ørsted": also match with the spaces removed.
    .filter(({ folded }) => words.every(word => folded.includes(word) || folded.replace(/ /g, '').includes(word)))
    .sort((a, b) => Number(!a.folded.startsWith(q)) - Number(!b.folded.startsWith(q)) || a.folded.localeCompare(b.folded))
    .map(({ name }) => name);
}

// Exact list entry for a typed or linked school name, or null.
export function findSchool(name) {
  const folded = fold(name);
  if (!folded) return null;
  return SCHOOL_NAMES.find(school => fold(school) === folded) || null;
}

export function normalizeProgram(value) {
  const folded = String(value || '').trim().toLowerCase();
  const aliases = { sosuhjaelper: 'sosuhjælper', frisoer: 'frisør', ernaeringsassistent: 'ernæringsassistent', ernæringsassisten: 'ernæringsassistent', paedagog: 'pædagog' };
  const program = aliases[folded] || folded;
  return PROGRAM_VALUES.includes(program) ? program : null;
}

// List spelling when the school is on the list, otherwise the typed name made safe to store.
export function cleanSchoolName(value) {
  return findSchool(value) || String(value || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

// The school chosen on studentlife.dk arrives as ?school= and is kept for this tab, so the
// checkout form can be filled in even after the configurator's URL changes.
const SCHOOL_KEY = 'studentlife_school_v1';
export function rememberSchoolFromUrl(search, storage = globalThis.sessionStorage) {
  const school = cleanSchoolName(new URLSearchParams(search || '').get('school'));
  if (!school) return null;
  try { storage?.setItem(SCHOOL_KEY, school); } catch { /* storage unavailable */ }
  return school;
}
export function getRememberedSchool(storage = globalThis.sessionStorage) {
  try { return storage?.getItem(SCHOOL_KEY) || ''; } catch { return ''; }
}

// School and education type are both required before configuring. Links that skipped the
// studentlife.dk popup (ads, "Pakker" in the menu) lack one or both, so the configurator asks.
export function needsSchoolStep(search, storage = globalThis.sessionStorage) {
  const query = new URLSearchParams(search || '');
  return !normalizeProgram(query.get('program')) || !(cleanSchoolName(query.get('school')) || getRememberedSchool(storage));
}
