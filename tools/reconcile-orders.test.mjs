import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from './reconcile-orders.mjs';
test('reports missing, duplicate, unpaid, currency and amount discrepancies separately', () => {
  const orders = [{ transaction_id: 'A', payment_status: 'paid', value: 100, currency: 'DKK' }, { transaction_id: 'B', payment_status: 'paid', value: 200, currency: 'DKK' }, { transaction_id: 'C', payment_status: 'unpaid', value: 100, currency: 'DKK' }];
  const events = [{ transaction_id: 'A', value: 100, currency: 'DKK' }, { transaction_id: 'A', value: 20, currency: 'USD' }, { transaction_id: 'C', value: 100, currency: 'DKK' }];
  const result = reconcile(orders, events);
  assert.deepEqual(result.missing, ['B']);
  assert.deepEqual(result.unexpected, ['C']);
  assert.equal(result.duplicates[0].count, 2);
  assert.equal(result.mismatches.length, 1);
});
