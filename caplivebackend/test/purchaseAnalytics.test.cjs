const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildPurchase, queuePurchase, flushPurchases } = require('../src/services/purchaseAnalytics');
const { isConfirmedPayment } = require('../src/services/paymentStatus');
test('only paid/settled provider responses confirm payment', () => {
  for (const state of [{ amount_total: 10000 }, { payment_status: 'unpaid' }, { status: 'complete' }, null]) assert.equal(isConfirmedPayment('stripe', state), false);
  assert.equal(isConfirmedPayment('stripe', { payment_status: 'paid' }), true);
  assert.equal(isConfirmedPayment('stripe', { payment_status: 'no_payment_required', status: 'complete', amount_total: 0 }), true);
  assert.equal(isConfirmedPayment('stripe', { payment_status: 'no_payment_required', status: 'open', amount_total: 0 }), false);
  assert.equal(isConfirmedPayment('frisbii', { state: 'authorized' }), false);
  assert.equal(isConfirmedPayment('frisbii', { state: 'settled' }), true);
});
test('first installment records full order once without personal data', () => {
  const result = buildPurchase({ id: 1234, orderNumber: 'CAP-123', totalPrice: 1999, currency: 'dkk', program: 'gux', packageName: 'luksus' }, { isInstallment: true, gateway: 'stripe', email: 'private@example.com', analytics: { design_id: 'design-1', cap_package: 'luxury', client_id: '123.456', consent: { analytics_storage: 'granted' } } });
  assert.equal(result.order_id, '1234');
  assert.equal(result.order_number, 'CAP-123');
  assert.equal(result.params.transaction_id, 'CAP-123');
  assert.equal(result.params.value, 1999);
  assert.equal(result.params.payment_plan, 'installment');
  assert.equal(result.params.education_type, 'GUX');
  assert.equal(result.params.cap_package, 'luxury');
  assert.ok(!JSON.stringify(result).includes('private@example.com'));
});
test('upsert uses unique transaction, suppresses denied consent', async () => {
  let request;
  await queuePurchase({ analyticsPurchase: { upsert: async args => { request = args; } } }, { orderNumber: 'CAP-1', totalPrice: 0 }, {});
  assert.deepEqual(request.where, { transactionId: 'CAP-1' });
  assert.equal(request.create.status, 'SUPPRESSED');
  assert.deepEqual(request.update, {});
});

test('delivery retries preserve transaction and do not resend GA after internal sync fails', async () => {
  const oldEnv = { GA4_MEASUREMENT_ID: process.env.GA4_MEASUREMENT_ID, GA4_API_SECRET: process.env.GA4_API_SECRET, TRACKING_API_BASE: process.env.TRACKING_API_BASE, PAYMENT_TRACKING_TOKEN: process.env.PAYMENT_TRACKING_TOKEN };
  Object.assign(process.env, { GA4_MEASUREMENT_ID: 'G-TEST', GA4_API_SECRET: 'test-only', TRACKING_API_BASE: 'https://tracker.test', PAYMENT_TRACKING_TOKEN: 'test-token' });
  const row = { id: 1, status: 'PENDING', attempts: 0, sentAt: null, trackedAt: null, payload: { visitor_id: 'visitor', client_id: '1.2', consent: {}, params: { transaction_id: 'CAP-7', value: 500, currency: 'DKK' } } };
  const db = { analyticsPurchase: {
    findMany: async () => [{ ...row }],
    updateMany: async ({ where, data }) => {
      if (where.lease && where.lease !== row.lease) return { count: 0 };
      Object.assign(row, data, data.attempts ? { attempts: row.attempts + 1 } : {});
      return { count: 1 };
    },
  } };
  const calls = [];
  try {
    await flushPurchases(db, async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: !url.includes('tracker.test'), status: 500 }; });
    assert.ok(row.sentAt);
    assert.equal(row.status, 'PENDING');
    assert.equal(row.lease, null);
    await flushPurchases(db, async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: true }; });
    assert.equal(row.status, 'SENT');
    assert.ok(row.trackedAt);
    assert.equal(calls.filter(c => c.url.includes('google-analytics')).length, 1);
    assert.equal(calls[0].body.events[0].params.transaction_id, 'CAP-7');
  } finally {
    for (const [key, value] of Object.entries(oldEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});

test('tracker receives the order number even without GA config or when GA is suppressed', async () => {
  const keys = ['GA4_MEASUREMENT_ID', 'GA4_API_SECRET', 'TRACKING_API_BASE', 'PAYMENT_TRACKING_TOKEN'];
  const oldEnv = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  delete process.env.GA4_MEASUREMENT_ID; delete process.env.GA4_API_SECRET;
  Object.assign(process.env, { TRACKING_API_BASE: 'https://tracker.test', PAYMENT_TRACKING_TOKEN: 'test-token' });
  const row = { id: 2, status: 'SUPPRESSED', attempts: 0, sentAt: null, trackedAt: null, payload: { visitor_id: 'visitor', client_id: null, order_number: 'CAP-9', consent: { analytics_storage: 'granted' }, params: { transaction_id: 'CAP-9', value: 900, currency: 'DKK' } } };
  let query;
  const db = { analyticsPurchase: {
    findMany: async args => { query = args; return [{ ...row }]; },
    updateMany: async ({ data }) => { Object.assign(row, data); return { count: 1 }; },
  } };
  const calls = [];
  try {
    await flushPurchases(db, async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return { ok: true }; });
    assert.equal(calls.length, 1);
    assert.ok(calls[0].url.endsWith('/api/events/confirmed-purchase'));
    assert.equal(calls[0].body.eventParams.order_number, 'CAP-9');
    assert.ok(row.trackedAt);
    assert.equal(row.status, 'SUPPRESSED');
    assert.ok(JSON.stringify(query.where).includes('SUPPRESSED'));
  } finally {
    for (const [key, value] of Object.entries(oldEnv)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
test('immediate delivery only picks up the order that was just created', async () => {
  const saved = { ...process.env };
  Object.assign(process.env, { TRACKING_API_BASE: 'http://tracker.test', PAYMENT_TRACKING_TOKEN: 't' });
  delete process.env.GA4_MEASUREMENT_ID; delete process.env.GA4_API_SECRET;
  let where;
  const db = { analyticsPurchase: { findMany: async args => { where = args.where; return []; } } };
  await flushPurchases(db, async () => ({ ok: true }), { transactionId: 'CAP-1' });
  process.env = saved;
  assert.ok(where.AND.some(clause => clause.transactionId === 'CAP-1'));
});
