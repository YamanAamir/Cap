const app = require('./app');
const { startScheduledJobs } = require('./jobs/scheduler');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  startScheduledJobs();
});

// Durable purchase delivery runs independently of the customer's redirect/browser.
const { flushPurchases } = require('./services/purchaseAnalytics');
const analyticsDb = require('./utils/prisma');
let flushingAnalytics = false;
setInterval(async () => {
  if (flushingAnalytics) return;
  flushingAnalytics = true;
  try { await flushPurchases(analyticsDb); }
  catch (error) { console.error('Purchase analytics delivery failed:', error.message); }
  finally { flushingAnalytics = false; }
}, 30000).unref();
