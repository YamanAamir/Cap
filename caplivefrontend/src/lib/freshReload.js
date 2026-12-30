/* global __BUILD_ID__ */
// Reloads the page with the newest deployed version, also when the browser cached the old HTML.
const GUARD_KEY = 'studentlife_updated_to';

export async function freshReload() {
  // cache: 'reload' skips the browser cache and stores the new HTML in it.
  await Promise.race([
    fetch(window.location.href, { cache: 'reload' }).catch(() => {}),
    new Promise(resolve => setTimeout(resolve, 4000)),
  ]);
  window.location.reload();
}

// Decides whether this page must reload; at most once per deployed version, so never in a loop.
export function shouldUpdate(current, deployed, storage) {
  if (!deployed || typeof deployed !== 'string' || deployed === current) return false;
  try {
    if (storage.getItem(GUARD_KEY) === deployed) return false;
    storage.setItem(GUARD_KEY, deployed);
    return storage.getItem(GUARD_KEY) === deployed;
  } catch {
    return false;
  }
}

// Runs when the configurator opens. Other pages (payment result) are never reloaded.
export async function updateIfOutdated() {
  if (import.meta.env.DEV) return;
  const base = import.meta.env.BASE_URL;
  if (window.location.pathname.replace(/\/$/, '') !== base.replace(/\/$/, '')) return;
  try {
    const response = await fetch(`${base}version.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const { build } = await response.json();
    if (shouldUpdate(__BUILD_ID__, build, window.sessionStorage)) await freshReload();
  } catch { /* offline or no version file: keep the current page */ }
}
