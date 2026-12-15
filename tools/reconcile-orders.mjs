import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

// Input: sanitized JSON arrays, monetary values in major currency units.
export function reconcile(orders, purchases) {
  const confirmed = new Map(orders.filter(o => o.payment_status === 'paid').map(o => [String(o.transaction_id), o]));
  const recorded = new Map();
  const invalid = [];
  for (const event of purchases) {
    if (!event.transaction_id) { invalid.push({ reason: 'missing_transaction_id' }); continue; }
    const key = String(event.transaction_id);
    recorded.set(key, [...(recorded.get(key) || []), event]);
  }
  const missing = [], unexpected = [], duplicates = [], mismatches = [];
  for (const [id, order] of confirmed) {
    const events = recorded.get(id);
    if (!events) { missing.push(id); continue; }
    if (events.length > 1) duplicates.push({ transaction_id: id, count: events.length });
    for (const event of events) {
      if (order.currency !== event.currency || !Number.isFinite(Number(event.value)) || Math.abs(Number(order.value) - Number(event.value)) > 0.005) mismatches.push({ transaction_id: id, expected: { value: order.value, currency: order.currency }, recorded: { value: event.value, currency: event.currency } });
    }
  }
  for (const id of recorded.keys()) if (!confirmed.has(id)) unexpected.push(id);
  return { confirmed_orders: confirmed.size, unique_recorded_purchases: recorded.size, missing, unexpected, duplicates, mismatches, invalid };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [ordersPath, purchasesPath, outputPath] = process.argv.slice(2);
  if (!ordersPath || !purchasesPath || !outputPath) throw new Error('Usage: node tools/reconcile-orders.mjs orders.json purchases.json report.json');
  const result = reconcile(JSON.parse(await readFile(ordersPath, 'utf8')), JSON.parse(await readFile(purchasesPath, 'utf8')));
  await writeFile(outputPath, JSON.stringify(result, null, 2));
  console.log(`Reconciled ${result.confirmed_orders} confirmed orders; report written.`);
}
