// The configurator link (program, package, school) that the customer paid from, so the
// "payment cancelled" page can lead back to the same saved design.
const KEY = 'studentlife_design_url';

export function rememberDesignUrl() {
  try { sessionStorage.setItem(KEY, window.location.search); } catch { /* storage unavailable */ }
}

export function getDesignUrl() {
  try {
    const search = sessionStorage.getItem(KEY);
    return search?.startsWith('?') ? import.meta.env.BASE_URL + search : null;
  } catch {
    return null;
  }
}
