// Dry run by default. Uses exact orderNumber matches only; never guesses from price/date/email.
require('dotenv').config();
const prisma = require('../src/utils/prisma');
const apply = process.argv.includes('--apply');
async function main() {
  let cursor = 0, matched = 0, unresolved = 0;
  for (;;) {
    const rows = await prisma.analyticsPurchase.findMany({ where: { id: { gt: cursor } }, orderBy: { id: 'asc' }, take: 100 });
    if (!rows.length) break;
    for (const row of rows) {
      cursor = row.id;
      if (row.payload.order_id) continue;
      const orders = await prisma.order.findMany({ where: { orderNumber: row.transactionId }, select: { id: true, orderNumber: true }, take: 2 });
      if (orders.length !== 1) { unresolved++; continue; }
      matched++;
      if (apply) await prisma.analyticsPurchase.update({ where: { id: row.id }, data: {
        payload: { ...row.payload, order_id: String(orders[0].id), order_number: orders[0].orderNumber },
        // Re-run internal sync only. sentAt is retained so GA purchase is not resent.
        trackedAt: null,
      } });
    }
  }
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', matched, unresolved }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
