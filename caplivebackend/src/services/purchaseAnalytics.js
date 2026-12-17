const crypto = require('node:crypto');

function buildPurchase(order, source = {}) {
  const analytics = source.analytics || {};
  const value = Number(order.totalPrice);
  if (!order.orderNumber || !Number.isFinite(value) || value < 0) throw new Error('Invalid confirmed order for analytics');
  const pkg = ({ luksus: 'luxury', basichue: 'basic' })[order.packageName] || order.packageName;
  return {
    client_id: /^\d+\.\d+$/.test(String(analytics.client_id || '')) ? String(analytics.client_id) : null,
    visitor_id: source.visitorId || null,
    order_id: order.id === undefined ? null : String(order.id),
    order_number: order.orderNumber,
    // Payment session ID (Flatpay checkout UUID / Stripe session) lets the tracker merge the row
    // that older success pages recorded under it, instead of counting the order twice.
    payment_ref: source.paymentRef ? String(source.paymentRef) : null,
    consent: analytics.consent || {},
    params: {
      transaction_id: order.orderNumber, value, currency: (order.currency || 'DKK').toUpperCase(),
      design_id: analytics.design_id, education_type: analytics.education_type || order.program?.toUpperCase(),
      cap_package: analytics.cap_package, market: analytics.market,
      payment_type: source.gateway, payment_plan: source.isInstallment ? 'installment' : 'full',
      discount: Number(source.discountAmount || 0), coupon: source.discountRecord?.code,
      session_id: analytics.session_id,
      engagement_time_msec: 1,
      items: [{ item_id: 'student_cap', item_name: 'Studenterhue', price: value, quantity: 1, item_variant: analytics.cap_package || pkg }],
    },
  };
}

async function queuePurchase(db, order, source) {
  const payload = buildPurchase(order, source);
  const allowed = payload.consent.analytics_storage === 'granted' && typeof payload.client_id === 'string';
  return db.analyticsPurchase.upsert({
    where: { transactionId: order.orderNumber }, update: {},
    create: { transactionId: order.orderNumber, payload: JSON.stringify(payload), status: allowed ? 'PENDING' : 'SUPPRESSED' },
  });
}

// options.transactionId limits delivery to one order (used right after it is created).
async function flushPurchases(db, fetcher = fetch, { transactionId } = {}) {
  const measurement = process.env.GA4_MEASUREMENT_ID;
  const secret = process.env.GA4_API_SECRET;
  const trackerUrl = process.env.TRACKING_API_BASE;
  const trackerToken = process.env.PAYMENT_TRACKING_TOKEN;
  const gaReady = Boolean(measurement && secret);
  const trackerReady = Boolean(trackerUrl && trackerToken);
  if (!gaReady && !trackerReady) return;
  // The internal tracker must receive the order number even when GA is not configured
  // or the GA hit is suppressed (e.g. no _ga client_id because of an ad blocker).
  const due = [
    ...(gaReady ? [{ status: 'PENDING' }] : []),
    ...(trackerReady ? [{ trackedAt: null, status: { in: ['PENDING', 'SENT', 'SUPPRESSED'] } }] : []),
  ];
  const rows = await db.analyticsPurchase.findMany({ where: { AND: [{ OR: due }, { OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }] }, ...(transactionId ? [{ transactionId }] : [])] }, take: 20, orderBy: { createdAt: 'asc' } });
  for (const row of rows) {
    const lease = crypto.randomUUID();
    const claim = await db.analyticsPurchase.updateMany({ where: { id: row.id, status: row.status, OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }] }, data: { lease, lockedUntil: new Date(Date.now() + 120000), attempts: { increment: 1 } } });
    if (!claim.count) continue;
    try {
      const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
      const trackerAllowed = Boolean(payload.visitor_id) && (row.status !== 'SUPPRESSED' || payload.consent?.analytics_storage === 'granted');
      if (trackerReady && !row.trackedAt && !trackerAllowed) {
        // Nothing to sync for this visitor; close the tracker step so the row leaves the queue.
        await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { trackedAt: new Date(), lockedUntil: null, lease: null, lastError: 'Tracker sync skipped (no consented visitor)' } });
        continue;
      }
      if (row.status === 'PENDING' && gaReady && !row.sentAt) {
      const response = await fetcher(`https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurement)}&api_secret=${encodeURIComponent(secret)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ client_id: payload.client_id, consent: { ad_user_data: payload.consent.ad_user_data === 'granted' ? 'GRANTED' : 'DENIED', ad_personalization: payload.consent.ad_personalization === 'granted' ? 'GRANTED' : 'DENIED' }, events: [{ name: 'purchase', params: payload.params }] }),
      });
      if (!response.ok) throw new Error(`GA transport HTTP ${response.status}`);
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { sentAt: new Date() } });
      }
      if (trackerReady && !row.trackedAt && trackerAllowed) {
        const tracked = await fetcher(`${trackerUrl.replace(/\/$/, '')}/api/events/confirmed-purchase`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trackerToken}` }, signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ visitorId: payload.visitor_id, consent: payload.consent || {}, eventParams: { ...payload.params, order_id: payload.order_id, order_number: payload.order_number, ...(payload.payment_ref ? { payment_ref: payload.payment_ref } : {}) } }),
        });
        if (!tracked.ok) throw new Error('Internal purchase sync failed');
        await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { trackedAt: new Date() } });
      }
      const gaDone = row.status === 'SENT' || (row.status === 'PENDING' && gaReady);
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { ...(gaDone ? { status: 'SENT', sentAt: row.sentAt || new Date() } : {}), lockedUntil: null, lease: null, lastError: null } });
    } catch (error) {
      // Keep the same transaction_id on every retry; a timeout may have reached GA.
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { lockedUntil: new Date(Date.now() + Math.min(3600000, 60000 * (row.attempts + 1))), lease: null, lastError: error.name === 'TimeoutError' ? 'Transport timeout' : 'Transport failed' } });
    }
  }
}
module.exports = { buildPurchase, queuePurchase, flushPurchases };
