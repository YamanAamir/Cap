import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeContext, buildAnalyticsEvent, isTrustedFrameMessage, classifyFrameFailure, purchaseFromSession } from '../src/lib/trackingContract.js';

test('all education and package combinations retain explicit choices', () => {
  for (const education of ['STX', 'HHX', 'HTX', 'HF', 'GUX', 'EUX', 'EUD', 'STU', 'Landmand', 'sosuhjælper']) {
    for (const pkg of ['basic', 'standard', 'luxury', 'premium']) {
      const context = normalizeContext({ program: education, package: pkg });
      assert.ok(context.education_type);
      assert.equal(context.cap_package, pkg);
    }
  }
  assert.deepEqual(normalizeContext({}), {});
  assert.equal(normalizeContext({ package: 'luksus', market: 'Grønland' }).market, 'GL');
  assert.equal(normalizeContext({ package: 'basichue' }).cap_package, 'basic');
});

test('event keeps canonical name, strips PII, and preserves zero values', () => {
  const event = buildAnalyticsEvent('checkout_started', { value: 0, email: 'private@example.com', name: 'Private', program: 'GUX', package: 'premium' });
  assert.equal(event.event, 'begin_checkout');
  assert.equal(event.ecommerce.value, 0);
  assert.equal(event.education_type, 'GUX');
  assert.equal(event.email, undefined);
  assert.equal(buildAnalyticsEvent('configurator_started', {}).event, 'configurator_started');
});

test('slow loading and generic errors are not confirmed crashes', () => {
  assert.equal(classifyFrameFailure('stuck'), 'iframe_load_timeout');
  assert.equal(classifyFrameFailure('iframe_error'), 'iframe_load_error');
  assert.equal(classifyFrameFailure('runtime_error'), 'iframe_error');
  assert.equal(classifyFrameFailure('webgl_context_lost'), 'iframe_crash');
});

test('only the active iframe and its exact origin can report errors', () => {
  const source = {};
  const frame = { src: 'https://playcanv.as/e/p/example/', contentWindow: source };
  assert.equal(isTrustedFrameMessage({ source, origin: 'https://playcanv.as' }, frame), true);
  assert.equal(isTrustedFrameMessage({ source: {}, origin: 'https://playcanv.as' }, frame), false);
  assert.equal(isTrustedFrameMessage({ source, origin: 'https://evil.example' }, frame), false);
});

test('purchase requires explicit server confirmation, stable order ID and valid value', () => {
  assert.equal(purchaseFromSession({ amount_total: 10000 }), null);
  assert.equal(purchaseFromSession({ payment_status: 'unpaid', amount_total: 10000 }), null);
  const verified = { purchase_confirmed: true, payment_status: 'paid', amount_total: 0, currency: 'dkk', metadata: { orderNumber: 'CAP-1', program: 'GUX', packageName: 'premium' } };
  assert.equal(purchaseFromSession(verified).transaction_id, 'CAP-1');
  assert.equal(purchaseFromSession(verified).value, 0);
  assert.equal(purchaseFromSession({ ...verified, amount_total: -1 }), null);
});
