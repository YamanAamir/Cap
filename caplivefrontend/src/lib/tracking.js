// One browser delivery path; backend analytics forwarding is explicitly disabled.
import { io } from 'socket.io-client';
import { buildAnalyticsEvent, normalizeContext, META_EVENTS, META_STANDARD_EVENTS, GOOGLE_ADS_EVENTS, pickInterest, buildAdParams, buildGoogleAdsParams, readMetaIds, buildAdUserData } from './trackingContract.js';
import { getDesignContext } from './designContext.js';
import { analyticsAllowed, getConsent } from './consent.js';
import { initPixel } from '../utils/metaPixel.js';

let visitorId;
let trackingSocket;
// Non-personal interest summary from the tracking backend (intent level, top education/package).
const INTEREST_KEY = 'studentlife_interest_v1';
let interest;
let sentUserProperties = '';
const adsAllowed = () => getConsent().ad_storage === 'granted';
function getInterest() {
  if (interest === undefined && analyticsAllowed()) {
    try { interest = pickInterest(JSON.parse(localStorage.getItem(INTEREST_KEY))); } catch { interest = null; }
  }
  return analyticsAllowed() ? interest : null;
}
function rememberInterest(next) {
  const picked = pickInterest(next);
  if (!picked || !analyticsAllowed()) return;
  interest = picked;
  try { localStorage.setItem(INTEREST_KEY, JSON.stringify(picked)); } catch { /* memory only */ }
}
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
    trackingSocket?.disconnect(); trackingSocket = null; visitorId = undefined; interest = undefined; sentUserProperties = '';
    try { localStorage.removeItem(INTEREST_KEY); } catch { /* nothing stored */ }
    document.cookie = 'studentlife_visitor_id=; max-age=0; path=/';
    if (window.location.hostname === 'studentlife.dk' || window.location.hostname.endsWith('.studentlife.dk')) document.cookie = 'studentlife_visitor_id=; max-age=0; path=/; domain=.studentlife.dk';
  }
});
async function post(path, payload, attempt = 0) {
  const base = getApiBaseUrl();
  if (!base) return false;
  try {
    const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true });
    if (response.ok) {
      try { return (await response.json()) || true; } catch { return true; }
    }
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
// ---------- Anonymous, cookieless mode (analytics cookies denied or not chosen yet) ----------
// Still records what happens on the page, but with no cookie or storage, no visitor id, no GA/Meta id
// and no personal data. Events of this page load share a random in-memory id; another page load
// cannot be linked to it. Nothing extra is sent to GA, Meta or Google Ads.
const anonymousPageViewId = crypto.randomUUID();
const consentDecided = () => { try { return Boolean(localStorage.getItem('studentlife_consent_v1')); } catch { return false; } };
const ANONYMOUS_KEYS = ['education_type', 'cap_package', 'market', 'step_name', 'step_index', 'total_steps', 'percentage', 'milestone', 'total_time_spent', 'value', 'currency', 'device', 'configurator'];
function pageFields() {
  return { page_view_id: anonymousPageViewId, page_host: window.location.hostname, page_path: window.location.pathname, page_title: (document.title || '').slice(0, 200) };
}
function postAnonymous(eventName, eventParams, beacon = false) {
  const base = getApiBaseUrl();
  if (!base) return false;
  const body = JSON.stringify({ eventName, sourceApp: eventParams.sourceApp, eventParams: { ...eventParams, sourceApp: undefined } });
  const url = `${base}/api/events/anonymous`;
  // text/plain: no CORS preflight, also usable from sendBeacon when the page is left.
  if (beacon && navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return true;
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true, credentials: 'omit' }).catch(() => {});
  return true;
}
function pushAnonymousEvent(eventName, params, sourceApp) {
  // Choices come from the link only: the design context lives in sessionStorage, which is not used here.
  const context = normalizeContext(Object.fromEntries(new URLSearchParams(window.location.search)));
  const event = buildAnalyticsEvent(eventName, { ...params, ...context });
  const { event: canonicalName, ecommerce = {} } = event;
  if (['purchase', 'purchase_completed'].includes(canonicalName)) return false;
  const picked = Object.fromEntries(ANONYMOUS_KEYS.map(key => [key, event[key] ?? ecommerce[key] ?? params[key]]).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return postAnonymous(canonicalName, { ...picked, ...pageFields(), sourceApp });
}

export function pushEvent(eventName, params = {}, sourceApp = 'gradcap_configurator') {
  if (!analyticsAllowed()) {
    pushAnonymousEvent(eventName, params, sourceApp);
    return false; // no identified tracking without consent
  }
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
  const known = getInterest();
  window.dataLayer.push({ ...event, ...(known ? { visitor_interest: known } : {}), event: owner === 'gtm' ? canonicalName : `studentlife_${canonicalName}` });
  if (owner !== 'gtm') {
    // GA4 user properties let GA4 audiences (shared to Google Ads) use the visitor's interest.
    const userProperties = { ...(known?.intent_level ? { intent_level: known.intent_level } : {}), ...(known?.product_interest ? { product_interest: known.product_interest } : {}),
      ...((event.education_type || known?.top_education) ? { education_type: event.education_type || known.top_education } : {}),
      ...((event.cap_package || known?.top_package) ? { cap_package: event.cap_package || known.top_package } : {}) };
    if (known && JSON.stringify(userProperties) !== sentUserProperties) {
      sentUserProperties = JSON.stringify(userProperties);
      window.gtag?.('set', 'user_properties', userProperties);
    }
    window.gtag?.('event', canonicalName, { ...safeParams, ...ecommerce, send_to: import.meta.env.VITE_GA4_MEASUREMENT_ID || 'G-0B3RT38RHL' });
  }
  if (adsAllowed()) sendAdEvents(canonicalName, event, known, owner);
  const metaIds = adsAllowed() ? readMetaIds(document.cookie, window.location.search) : {};
  void post('/api/events/track', {
    visitorId: getOrCreateVisitorId(), eventName: canonicalName, sourceApp,
    eventParams: { ...safeParams, ...ecommerce, package: event.cap_package, program: event.education_type,
      ...Object.fromEntries(['visited_steps', 'all_steps', 'time_per_step', 'skipped_steps'].filter(key => params[key] !== undefined).map(key => [key, params[key]])),
    },
    analyticsOwner: 'browser', consent: getConsent(), ...metaIds,
    eventSourceUrl: `${window.location.origin || ''}${window.location.pathname || ''}`,
  }).then(result => rememberInterest(result?.interest));
  return true;
}

// Meta Pixel and Google Ads, marketing consent only. The Pixel uses the same event_id as the
// server-side Conversions API call so Meta deduplicates them.
function sendAdEvents(name, event, known, owner) {
  const metaName = META_EVENTS[name];
  // The consent listener that loads the Pixel can run after the one that sends this event
  // (e.g. configurator_started right after "Tillad alle"), so make sure it is loaded first.
  if (metaName && name !== 'purchase') initPixel();
  // Purchase is confirmed by the payment backend and sent server-side only.
  if (metaName && name !== 'purchase' && typeof window.fbq === 'function') {
    window.fbq(META_STANDARD_EVENTS.has(metaName) ? 'track' : 'trackCustom', metaName, buildAdParams(event, known), { eventID: event.event_id });
  }
  const adsId = import.meta.env.VITE_GOOGLE_ADS_ID || 'AW-17628719426';
  if (owner === 'gtm' || !adsId || !GOOGLE_ADS_EVENTS.has(name) || name === 'purchase') return;
  const params = buildGoogleAdsParams(event, known);
  window.gtag?.('event', name, { ...params, send_to: adsId });
  // Optional extra conversion actions, e.g. VITE_GOOGLE_ADS_CONVERSIONS={"begin_checkout":"AbCdEf"}.
  let labels = {};
  try { labels = JSON.parse(import.meta.env.VITE_GOOGLE_ADS_CONVERSIONS || '{}'); } catch { /* ignore bad config */ }
  if (labels[name]) window.gtag?.('event', 'conversion', { send_to: `${adsId}/${labels[name]}`, ...(params.value !== undefined ? { value: params.value, currency: params.currency } : {}), transaction_id: event.event_id });
}

// Google Ads enhanced conversions: gtag hashes these before sending. Marketing consent only.
export function setAdUserData(details) {
  if (getConsent().ad_user_data !== 'granted') return false;
  const userData = buildAdUserData(details);
  if (!Object.keys(userData).length) return false;
  window.gtag?.('set', 'user_data', userData);
  return true;
}

// Visitors without analytics consent: one anonymous page_view per page load, so the configurator
// visit still counts. (With consent, configurator_started etc. already record the visit.)
let pageViewSent = false;
let anonymousPageViewPending = false;
function anonymousPageView(sourceApp, beacon) {
  if (pageViewSent) return;
  pageViewSent = true;
  const q = new URLSearchParams(window.location.search);
  const params = Object.fromEntries(['program', 'package', 'pakke', 'market', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']
    .map(key => [key, q.get(key)?.slice(0, 100)]).filter(([, value]) => value));
  postAnonymous('page_view', {
    ...params, ...(q.get('gclid') || q.get('gbraid') || q.get('wbraid') ? { gclid: true } : {}), ...(q.get('fbclid') ? { fbclid: true } : {}),
    ...pageFields(), ...(document.referrer ? { page_referrer: document.referrer.slice(0, 500) } : {}),
    language: (navigator.language || '').slice(0, 10), viewport: `${window.innerWidth}x${window.innerHeight}`, sourceApp,
  }, beacon);
}
export function trackAnonymousPageView(sourceApp = 'gradcap_configurator') {
  if (pageViewSent || analyticsAllowed()) return false;
  // Explicitly denied: record now. No choice yet: wait for the banner; if the visitor leaves
  // without choosing, record it then (a later "accept" is tracked by the normal events instead).
  if (consentDecided()) { anonymousPageView(sourceApp, false); return true; }
  if (!anonymousPageViewPending) {
    anonymousPageViewPending = true;
    window.addEventListener('pagehide', () => { if (!pageViewSent && !analyticsAllowed()) anonymousPageView(sourceApp, true); }, { once: true });
  }
  return false;
}
