export function getConsent() {
  return window.studentlifeConsent || { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
}
export const analyticsAllowed = () => getConsent().analytics_storage === 'granted';
export function updateConsent(choice) {
  const state = {
    analytics_storage: choice.analytics === true ? 'granted' : 'denied',
    ad_storage: choice.marketing === true ? 'granted' : 'denied',
    ad_user_data: choice.marketing === true ? 'granted' : 'denied',
    ad_personalization: choice.marketing === true ? 'granted' : 'denied',
  };
  const previous = getConsent();
  const changed = Object.keys(state).some(key => previous[key] !== state[key]);
  window.studentlifeConsent = state;
  try { localStorage.setItem('studentlife_consent_v1', JSON.stringify(state)); } catch { /* keep in memory */ }
  window.gtag?.('consent', 'update', state);
  window.dispatchEvent(new CustomEvent('studentlife:consent_changed', { detail: { ...state, changed } }));
}
// CMPs can call this after the visitor makes or updates their choice.
window.studentlifeUpdateConsent = updateConsent;
