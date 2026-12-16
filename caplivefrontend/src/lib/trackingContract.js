const PACKAGE_ALIASES = { basic: 'basic', basichue: 'basic', standard: 'standard', luksus: 'luxury', luxury: 'luxury', premium: 'premium' };
const EDUCATIONS = new Set(['STX', 'HHX', 'HTX', 'HF', 'GUX', 'EUX', 'EUD', 'STU', 'LANDMAND', 'SOSUASSISTENT', 'SOSUHJAELPER', 'FRISOER', 'KOSMETOLOG', 'PAEDAGOG', 'PAU', 'ERNAERINGSASSISTENT']);
export function normalizeContext(input = {}) {
  const result = {};
  const education = String(input.education_type || input.program || input.educationType || '').trim().toUpperCase().replaceAll('Æ', 'AE').replaceAll('Ø', 'OE').replaceAll('Å', 'AA').replace(/[\s_-]/g, '');
  const pkg = PACKAGE_ALIASES[String(input.cap_package || input.package || input.packageName || '').trim().toLowerCase()];
  const market = String(input.market || '').trim().toLowerCase();
  if (EDUCATIONS.has(education)) result.education_type = education;
  if (pkg) result.cap_package = pkg;
  if (['dk', 'denmark', 'danmark'].includes(market)) result.market = 'DK';
  if (['gl', 'greenland', 'grønland', 'groenland'].includes(market)) result.market = 'GL';
  if (input.design_id) result.design_id = String(input.design_id);
  return result;
}

const ECOMMERCE = new Set(['view_item', 'add_to_cart', 'remove_from_cart', 'view_cart', 'begin_checkout', 'add_shipping_info', 'add_payment_info', 'purchase']);
// Explicit allowlist: customer details, free text, photos and error messages must not reach GA.
const ANALYTICS_FIELDS = new Set(['event_id', 'design_id', 'education_type', 'cap_package', 'market', 'value', 'currency', 'transaction_id', 'coupon', 'discount', 'shipping', 'tax', 'payment_type', 'payment_plan', 'shipping_tier', 'step_name', 'step_index', 'total_steps', 'previous_step', 'percentage', 'milestone', 'time_spent_on_previous_step', 'total_time_spent', 'visited_count', 'last_step', 'furthest_milestone', 'section', 'option_key', 'option_value', 'error_type', 'device', 'active_menu', 'is_iframe_loaded', 'is_app_ready', 'is_model_loaded', 'load_duration_ms', 'reason', 'completion_method', 'path', 'browser', 'os', 'source_app', 'package_selection_source']);
export function buildAnalyticsEvent(name, params = {}) {
  const event = ({ checkout_started: 'begin_checkout', purchase_completed: 'purchase' })[name] || name;
  const normalized = { ...params, ...normalizeContext(params) };
  const safe = Object.fromEntries(Object.entries(normalized).filter(([key, value]) => ANALYTICS_FIELDS.has(key) && value !== undefined && value !== null));
  if (ECOMMERCE.has(event)) {
    const items = (params.items?.length ? params.items : [{ item_id: 'student_cap', item_name: 'Studenterhue', quantity: 1, price: params.value ?? 0 }]).map(item => ({
      item_id: String(item.item_id || 'student_cap'), item_name: String(item.item_name || 'Studenterhue'),
      price: Number(item.price ?? 0), quantity: Number(item.quantity ?? 1),
      ...(normalized.cap_package ? { item_variant: normalized.cap_package } : {}),
      ...(normalized.education_type ? { item_category: normalized.education_type } : {}),
    }));
    return { event, ...safe, ecommerce: { currency: params.currency || 'DKK', value: Number(params.value ?? 0), ...(params.transaction_id ? { transaction_id: params.transaction_id } : {}), ...(params.coupon ? { coupon: params.coupon } : {}), items } };
  }
  return { event, ...safe };
}

export function isTrustedFrameMessage(event, frame) {
  if (!frame?.src || !frame.contentWindow || event.source !== frame.contentWindow) return false;
  try { return event.origin === new URL(frame.src).origin; } catch { return false; }
}
export function classifyFrameFailure(type) {
  if (type === 'stuck') return 'iframe_load_timeout';
  if (type === 'iframe_error') return 'iframe_load_error';
  if (['runtime_crash', 'webgl_context_lost'].includes(type)) return 'iframe_crash';
  return 'iframe_error';
}

// Keep in sync with META_EVENTS in trackingbackend/src/lib/metaCapi.js: Pixel and Conversions API
// send the same name and event_id, so Meta counts the event once.
export const META_EVENTS = {
  view_item: 'ViewContent', configurator_started: 'CustomizeProduct', package_selected: 'PackageSelected',
  configurator_completed: 'ConfiguratorCompleted', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase',
};
export const META_STANDARD_EVENTS = new Set(['ViewContent', 'CustomizeProduct', 'AddToCart', 'InitiateCheckout', 'Purchase']);
// Google Ads remarketing gets the shopping-funnel events only.
export const GOOGLE_ADS_EVENTS = new Set(['view_item', 'add_to_cart', 'begin_checkout', 'purchase']);

// Non-personal interest summary returned by the tracking backend; only these keys are forwarded.
const INTEREST_FIELDS = ['intent_level', 'funnel_stage', 'product_interest', 'top_education', 'top_package', 'top_combo_views'];
export function pickInterest(input) {
  if (!input || typeof input !== 'object') return null;
  const picked = Object.fromEntries(INTEREST_FIELDS.filter(key => ['string', 'number'].includes(typeof input[key])).map(key => [key, input[key]]));
  return Object.keys(picked).length ? picked : null;
}

// Parameters for Meta Pixel / Google Ads so audiences can be split by education, package and intent.
export function buildAdParams(event, interest = {}) {
  const education = event.education_type || interest?.top_education;
  const pkg = event.cap_package || interest?.top_package;
  const value = event.ecommerce?.value ?? event.value;
  return {
    content_type: 'product',
    content_ids: [pkg ? `student_cap_${pkg}` : 'student_cap'],
    content_name: 'Studenterhue',
    ...(education ? { content_category: education, education_type: education } : {}),
    ...(pkg ? { cap_package: pkg } : {}),
    ...(event.market ? { market: event.market } : {}),
    ...(value !== undefined ? { value: Number(value), currency: event.ecommerce?.currency || event.currency || 'DKK' } : {}),
    ...(interest?.intent_level ? { intent_level: interest.intent_level } : {}),
    ...(interest?.product_interest ? { product_interest: interest.product_interest } : {}),
    ...(interest?.top_combo_views ? { repeat_views: interest.top_combo_views } : {}),
  };
}

export function buildGoogleAdsParams(event, interest = {}) {
  const params = buildAdParams(event, interest);
  return {
    ...(params.value !== undefined ? { value: params.value, currency: params.currency } : {}),
    items: params.content_ids.map(id => ({ id, google_business_vertical: 'retail' })),
    ...(params.education_type ? { education_type: params.education_type } : {}),
    ...(params.cap_package ? { cap_package: params.cap_package } : {}),
    ...(params.intent_level ? { intent_level: params.intent_level } : {}),
  };
}

// Meta browser IDs: _fbp cookie, and _fbc cookie or one built from a fresh ?fbclid= click.
export function readMetaIds(cookie = '', search = '', now = Date.now()) {
  const get = name => cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`))?.[1];
  const fbclid = new URLSearchParams(search).get('fbclid');
  const fbc = get('_fbc') || (fbclid ? `fb.1.${now}.${fbclid}` : undefined);
  return { ...(get('_fbp') ? { fbp: get('_fbp') } : {}), ...(fbc ? { fbc } : {}) };
}

// Google Ads enhanced conversions: E.164 phone, Danish 8-digit numbers get +45.
export function buildAdUserData({ email, phone } = {}) {
  const digits = String(phone || '').replace(/[^0-9]/g, '').replace(/^00/, '');
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  return {
    ...(cleanEmail.includes('@') ? { email: cleanEmail } : {}),
    ...(digits ? { phone_number: `+${digits.length === 8 ? `45${digits}` : digits}` } : {}),
  };
}
