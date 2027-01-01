// Keeps the design in this tab, so a refresh continues where the customer left off.
const designKey = id => `cap_design_${id}`;
const accessoriesKey = id => `cap_design_accessories_${id}`;
const stepsKey = id => `cap_design_steps_${id}`;

const withoutPhotos = options => {
  const FOER = { ...options.FOER };
  delete FOER['Indvendigt foer billede'];
  delete FOER['Indvendigt foer billede layout'];
  return { ...options, FOER };
};

// Returns 'full', 'without-photos' (photos too large for the browser's quota) or 'none'.
// accessoriesFor names the program and package whose accessories have been filled in, if any.
export function saveDesign(id, options, accessoriesFor, storage = globalThis.sessionStorage) {
  const write = value => {
    storage.setItem(designKey(id), JSON.stringify(value));
    if (accessoriesFor) storage.setItem(accessoriesKey(id), accessoriesFor);
  };
  try { write(options); return 'full'; } catch { /* try again without photos */ }
  if (!options?.FOER) return 'none';
  try { write(withoutPhotos(options)); return 'without-photos'; } catch { return 'none'; }
}

// A design saved by an older version may miss steps that the page now needs.
export function matchesDefaults(saved, defaults) {
  const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  return isObject(saved) && Object.keys(defaults).every(step => !isObject(defaults[step]) || isObject(saved[step]));
}

export function loadDesign(id, storage = globalThis.sessionStorage) {
  try {
    const saved = JSON.parse(storage.getItem(designKey(id)));
    return saved && typeof saved === 'object' ? saved : null;
  } catch {
    return null;
  }
}

// The saved accessories are the customer's own choices, not to be reset to the package defaults.
export function hasSavedAccessories(id, accessoriesFor, storage = globalThis.sessionStorage) {
  try { return storage.getItem(accessoriesKey(id)) === accessoriesFor; } catch { return false; }
}

// The steps the customer has opened, shown with a tick.
export function saveSteps(id, steps, storage = globalThis.sessionStorage) {
  try { storage.setItem(stepsKey(id), JSON.stringify([...steps])); } catch { /* storage unavailable */ }
}

export function loadSteps(id, storage = globalThis.sessionStorage) {
  try {
    const steps = JSON.parse(storage.getItem(stepsKey(id)));
    return Array.isArray(steps) ? steps : [];
  } catch {
    return [];
  }
}

// The next design in this tab starts from the defaults.
export function clearDesigns(storage = globalThis.sessionStorage) {
  try {
    Object.keys(storage).filter(key => key.startsWith('cap_design_')).forEach(key => storage.removeItem(key));
  } catch { /* nothing stored */ }
}
