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

async function flushPurchases(db, fetcher = fetch) {
  const measurement = process.env.GA4_MEASUREMENT_ID;
  const secret = process.env.GA4_API_SECRET;
  if (!measurement || !secret) return;
  const trackerUrl = process.env.TRACKING_API_BASE;
  const trackerToken = process.env.PAYMENT_TRACKING_TOKEN;
  const rows = await db.analyticsPurchase.findMany({ where: { AND: [{ OR: [{ status: 'PENDING' }, ...(trackerUrl && trackerToken ? [{ status: 'SENT', trackedAt: null }] : [])] }, { OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }] }] }, take: 20, orderBy: { createdAt: 'asc' } });
  for (const row of rows) {
    const lease = crypto.randomUUID();
    const claim = await db.analyticsPurchase.updateMany({ where: { id: row.id, status: row.status, OR: [{ lockedUntil: null }, { lockedUntil: { lt: new Date() } }] }, data: { lease, lockedUntil: new Date(Date.now() + 120000), attempts: { increment: 1 } } });
    if (!claim.count) continue;
    try {
      const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
      if (!row.sentAt) {
      const response = await fetcher(`https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurement)}&api_secret=${encodeURIComponent(secret)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ client_id: payload.client_id, consent: { ad_user_data: payload.consent.ad_user_data === 'granted' ? 'GRANTED' : 'DENIED', ad_personalization: payload.consent.ad_personalization === 'granted' ? 'GRANTED' : 'DENIED' }, events: [{ name: 'purchase', params: payload.params }] }),
      });
      if (!response.ok) throw new Error(`GA transport HTTP ${response.status}`);
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { sentAt: new Date() } });
      }
      if (trackerUrl && trackerToken && !row.trackedAt && payload.visitor_id) {
        const tracked = await fetcher(`${trackerUrl.replace(/\/$/, '')}/api/events/confirmed-purchase`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${trackerToken}` }, signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ visitorId: payload.visitor_id, eventParams: { ...payload.params, order_id: payload.order_id, order_number: payload.order_number } }),
        });
        if (!tracked.ok) throw new Error('Internal purchase sync failed');
        await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { trackedAt: new Date() } });
      }
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { status: 'SENT', sentAt: new Date(), lockedUntil: null, lease: null, lastError: null } });
    } catch (error) {
      // Keep the same transaction_id on every retry; a timeout may have reached GA.
      await db.analyticsPurchase.updateMany({ where: { id: row.id, lease }, data: { lockedUntil: new Date(Date.now() + Math.min(3600000, 60000 * (row.attempts + 1))), lease: null, lastError: error.name === 'TimeoutError' ? 'Transport timeout' : 'Transport failed' } });
    }
  }
}
module.exports = { buildPurchase, queuePurchase, flushPurchases };
