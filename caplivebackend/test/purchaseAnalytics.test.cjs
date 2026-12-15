const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildPurchase, queuePurchase } = require('../src/services/purchaseAnalytics');
test('first installment records full order once without personal data', () => {
  const result = buildPurchase({ orderNumber: 'CAP-123', totalPrice: 1999, currency: 'dkk', program: 'gux', packageName: 'luksus' }, { isInstallment: true, gateway: 'stripe', email: 'private@example.com', analytics: { design_id: 'design-1', client_id: '123.456', consent: { analytics_storage: 'granted' } } });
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
