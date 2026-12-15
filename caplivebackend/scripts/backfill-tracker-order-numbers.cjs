// Sends { payment session ID -> order number } to the tracking dashboard so orders recorded
// under a Flatpay/payment UUID show the order number the customer saw (CAP-...).
// Exact matches only (PaymentReceiptLog.transactionId was set to the TempOrder/payment ID).
// Dry run by default:  node scripts/backfill-tracker-order-numbers.cjs
// Write changes:       node scripts/backfill-tracker-order-numbers.cjs --apply
require('dotenv').config();
const prisma = require('../src/utils/prisma');

const apply = process.argv.includes('--apply');
const trackerUrl = (process.env.TRACKING_API_BASE || '').replace(/\/$/, '');
const token = process.env.PAYMENT_TRACKING_TOKEN;

async function main() {
  if (!trackerUrl || !token) throw new Error('TRACKING_API_BASE and PAYMENT_TRACKING_TOKEN must be set');
  const logs = await prisma.paymentReceiptLog.findMany({
    where: { orderType: 'CAP_ORDER', transactionId: { not: null } },
    select: { transactionId: true, orderNumber: true, orderId: true },
  });
  const seen = new Set();
  const items = logs
    .filter(log => log.transactionId && log.orderNumber && log.transactionId !== log.orderNumber)
    .filter(log => !seen.has(log.transactionId) && seen.add(log.transactionId))
    .map(log => ({ paymentRef: log.transactionId, orderNumber: log.orderNumber, orderId: log.orderId ? String(log.orderId) : undefined }));

  const totals = { candidates: items.length, matched: 0, updated: 0, unmatched: 0 };
  for (let i = 0; i < items.length; i += 200) {
    const response = await fetch(`${trackerUrl}/api/visitor/order-numbers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items: items.slice(i, i + 200), dryRun: !apply }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Tracker responded HTTP ${response.status}`);
    const result = await response.json();
    for (const key of ['matched', 'updated', 'unmatched']) totals[key] += result[key] || 0;
  }
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', ...totals }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
