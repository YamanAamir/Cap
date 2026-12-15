import { normalizeContext } from './trackingContract.js';

let memory;
const KEY = 'studentlife_design_v1';
export function getDesignContext(search = window.location.search) {
  const query = new URLSearchParams(search);
  const explicit = normalizeContext({ program: query.get('program'), package: query.get('package') || query.get('pakke'), market: query.get('market') });
  if (!memory) {
    try { memory = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* storage can be unavailable */ }
  }
  if (!memory || Object.entries(explicit).some(([key, value]) => memory[key] && memory[key] !== value)) {
    memory = { design_id: crypto.randomUUID(), ...explicit };
  } else memory = { ...memory, ...explicit };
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
