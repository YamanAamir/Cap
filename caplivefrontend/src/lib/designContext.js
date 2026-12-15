import { normalizeContext } from './trackingContract.js';

let memory;
const KEY = 'studentlife_design_v1';
export function getDesignContext(search = window.location.search) {
  const query = new URLSearchParams(search);
  const explicit = normalizeContext({ program: query.get('program'), package: query.get('package') || query.get('pakke'), market: query.get('market') || query.get('country') });
  if (!memory) {
    try { memory = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* storage can be unavailable */ }
  }
  const isConfigurator = /\/studentlife\/?$/.test(window.location.pathname);
  const selectionQuery = JSON.stringify(explicit);
  const removedChoice = isConfigurator && memory?.selectionQuery && memory.selectionQuery !== selectionQuery && ['cap_package', 'education_type', 'market'].some(key => memory[key] && !explicit[key]);
  if (!memory || removedChoice || Object.entries(explicit).some(([key, value]) => memory[key] && memory[key] !== value)) {
    memory = { design_id: crypto.randomUUID(), ...explicit };
  } else {
    if (!memory.cap_package && explicit.cap_package && memory.started) memory.package_pending = true;
    memory = { ...memory, ...explicit };
  }
  if (isConfigurator) memory.selectionQuery = selectionQuery;
  // Success/cancel routes keep the original design context across redirects.
  try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* use memory for this page */ }
  return { ...memory };
}
export function markDesignStarted() {
  const context = getDesignContext();
  const first = !memory.started;
  memory.started = true;
  try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* no persistence */ }
  return { first, context };
}

export function takePackageSelection() {
  const context = getDesignContext();
  if (!memory.package_pending) return null;
  delete memory.package_pending;
  try { sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* optional persistence */ }
  return context;
}

export function finishDesign() {
  memory = undefined;
  try { sessionStorage.removeItem(KEY); } catch { /* no persistence */ }
}
