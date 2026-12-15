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

export function purchaseFromSession(data) {
  if (!data?.purchase_confirmed || data.payment_status !== 'paid') return null;
  const transactionId = data.metadata?.orderNumber;
  const amount = data.order_amount_total ?? data.amount_total;
  if (!transactionId || typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || !/^[a-z]{3}$/i.test(data.currency || '')) return null;
  return {
    transaction_id: transactionId, order_ref: transactionId, value: amount / 100,
    currency: data.currency.toUpperCase(), ...normalizeContext(data.metadata),
    payment_type: data.payment_method || undefined,
    payment_plan: data.is_installment ? 'installment' : 'full',
    discount: (data.discount_amount || 0) / 100,
    coupon: data.coupon || undefined,
    items: [{ item_id: 'student_cap', item_name: 'Studenterhue', price: amount / 100, quantity: 1 }],
  };
}
