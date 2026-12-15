// One browser delivery path; backend analytics forwarding is explicitly disabled.
import { io } from 'socket.io-client';
import { buildAnalyticsEvent } from './trackingContract.js';
import { getDesignContext } from './designContext.js';
import { analyticsAllowed, getConsent } from './consent.js';

let visitorId;
let trackingSocket;
export const getApiBaseUrl = () => import.meta.env.VITE_TRACKING_API_BASE || (import.meta.env.DEV ? 'http://localhost:3000' : '');
export function getOrCreateVisitorId() {
  if (!visitorId && analyticsAllowed()) visitorId = document.cookie.match(/(?:^|; )studentlife_visitor_id=([^;]+)/)?.[1];
  visitorId ||= crypto.randomUUID();
  if (analyticsAllowed()) {
    const domain = window.location.hostname === 'studentlife.dk' || window.location.hostname.endsWith('.studentlife.dk') ? '; domain=.studentlife.dk' : '';
    document.cookie = `studentlife_visitor_id=${visitorId}; max-age=63072000; path=/; SameSite=Lax${domain}${window.location.protocol === 'https:' ? '; Secure' : ''}`;
  }
  return visitorId;
}
export function setVisitorId(id) {
  if (!id || typeof id !== 'string') return;
  const previousVisitorId = visitorId;
  visitorId = id;
  window.dispatchEvent(new CustomEvent('studentlife:visitor_changed', { detail: { visitorId: id, previousVisitorId } }));
  return id;
}
export const resetVisitorSession = () => setVisitorId(crypto.randomUUID());
export function getTrackingSocket() {
  if (!analyticsAllowed() || !getApiBaseUrl()) return null;
  trackingSocket ||= io(getApiBaseUrl(), { transports: ['websocket', 'polling'] });
  return trackingSocket;
}
window.addEventListener('studentlife:consent_changed', () => {
  if (!analyticsAllowed()) {
    trackingSocket?.disconnect(); trackingSocket = null; visitorId = undefined;
    document.cookie = 'studentlife_visitor_id=; max-age=0; path=/';
    if (window.location.hostname === 'studentlife.dk' || window.location.hostname.endsWith('.studentlife.dk')) document.cookie = 'studentlife_visitor_id=; max-age=0; path=/; domain=.studentlife.dk';
  }
});
async function post(path, payload, attempt = 0) {
  const base = getApiBaseUrl();
  if (!base) return false;
  try {
    const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true });
    if (response.ok) return true;
    if (response.status < 500) return false;
  } catch { /* retry with the same event_id */ }
  if (attempt < 2 && analyticsAllowed()) {
    await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    return post(path, payload, attempt + 1);
  }
  return false;
}
export async function identifyVisitor(productInterest, sourceApp, options = {}) {
  if (!analyticsAllowed()) return false;
  return post('/api/visitor/identify', { visitorId: getOrCreateVisitorId(), productInterest, sourceApp, ...options });
}
export function pushEvent(eventName, params = {}, sourceApp = 'gradcap_configurator') {
  if (!analyticsAllowed()) return false;
  const context = sourceApp === 'gradcap_configurator' ? getDesignContext() : {};
  // Explicit query context wins over UI defaults; absent selections stay absent.
  const eventParams = { ...params, ...context, event_id: crypto.randomUUID() };
  delete eventParams.started;
  if (sourceApp === 'gradcap_configurator' && !context.cap_package) {
    delete eventParams.package; delete eventParams.packageName; delete eventParams.cap_package;
  }
  if (sourceApp === 'gradcap_configurator' && !context.education_type) { delete eventParams.program; delete eventParams.educationType; }
  const event = buildAnalyticsEvent(eventName, eventParams);
  const { event: canonicalName, ecommerce, ...safeParams } = event;
  const owner = import.meta.env.VITE_ANALYTICS_OWNER || 'gtag';
  window.dataLayer ||= [];
  window.dataLayer.push({ ecommerce: null });
  // In direct mode GTM receives a namespaced diagnostic event, never a second GA event.
  window.dataLayer.push({ ...event, event: owner === 'gtm' ? canonicalName : `studentlife_${canonicalName}` });
  if (owner !== 'gtm') window.gtag?.('event', canonicalName, { ...safeParams, ...ecommerce, send_to: import.meta.env.VITE_GA4_MEASUREMENT_ID || 'G-0B3RT38RHL' });
  void post('/api/events/track', {
    visitorId: getOrCreateVisitorId(), eventName: canonicalName, sourceApp,
    eventParams: { ...safeParams, ...ecommerce, package: event.cap_package, program: event.education_type,
      ...Object.fromEntries(['visited_steps', 'all_steps', 'time_per_step', 'skipped_steps'].filter(key => params[key] !== undefined).map(key => [key, params[key]])),
    },
    analyticsOwner: 'browser', consent: getConsent(),
  });
  return true;
}
