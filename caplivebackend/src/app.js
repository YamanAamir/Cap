require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const webhookController = require("./controllers/sendEmail.controller");
const sendEmailRoutes = require('./routes/sendEmail.routes');
const authRoutes = require('./routes/auth.routes');
const orderRoutes = require('./routes/order.routes');
const adminRoutes = require('./routes/admin.routes');
const marketingRoutes = require('./routes/marketing.routes');
const webshopRoutes = require('./routes/webshop.routes');
const blackFridayRoutes = require('./routes/blackFriday.routes');
const cookieParser = require('cookie-parser');
const { withWebhookLog } = require('./utils/webhookLog');
const { auditMiddleware } = require('./utils/audit');

const app = express();

// ✅ STRIPE WEBHOOK (MUST BE FIRST, NO JSON HERE)
// ✅ WEBHOOKS (Stripe, Frisbii / Flatpay)
// Stripe requires raw body for HMAC verification; Frisbii fallback also supported on /api/webhook
// Every call is recorded in WebhookLog (Dashboard → Webhook Logs) without changing the handler's behaviour.
app.post(
  "/api/webhook",
  express.raw({ type: "application/json" }),
  withWebhookLog('stripe', webhookController.stripeWebhook)
);

// Dedicated endpoints for Frisbii / Flatpay Webhooks
app.post(
  "/api/webhook/frisbii",
  express.json({ limit: "10mb" }),
  withWebhookLog('frisbii', webhookController.frisbiiWebhook)
);
app.post(
  "/api/webhook/flatpay",
  express.json({ limit: "10mb" }),
  withWebhookLog('frisbii', webhookController.frisbiiWebhook)
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

function safeParseJson(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    // Guard against corrupted "[object Object]" / "[object Array]" etc. from .toString()
    if (trimmed === '[object Object]' || trimmed === '[object Array]') return null;
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const parsed = JSON.parse(value);
        return safeParseJson(parsed);
      } catch (e) {
        return value;
      }
    }
  }
  if (Array.isArray(value)) {
    return value.map(safeParseJson);
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const parsedObj = {};
    for (const key of Object.keys(value)) {
      parsedObj[key] = safeParseJson(value[key]);
    }
    return parsedObj;
  }
  return value;
}

app.use((req, res, next) => {
  const originalJson = res.json;
  res.json = function (body) {
    return originalJson.call(this, safeParseJson(body));
  };
  next();
});

app.use(cookieParser());

// Audit trail of authenticated write actions (who / what / when / IP)
app.use(auditMiddleware);

app.use(cors({
  origin: true,
  credentials: true,
}));

// static
app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));
app.use('/exports', express.static(path.join(__dirname, '../public/exports')));

// routes
// Drains queued purchase analytics (orders whose immediate delivery failed). Vercel Cron sends
// "Authorization: Bearer $CRON_SECRET"; it can also be called by hand with the same header.
app.get('/api/cron/flush-purchases', async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const { flushPurchases } = require('./services/purchaseAnalytics');
    await flushPurchases(require('./utils/prisma'));
    res.json({ ok: true });
  } catch (error) {
    console.error('Purchase analytics cron failed:', error.message);
    res.status(500).json({ error: 'Flush failed' });
  }
});
app.use('/api/sendEmail', sendEmailRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/webshop', webshopRoutes);
app.use('/api/black-friday', blackFridayRoutes);
app.use('/api/admin/black-friday', blackFridayRoutes);

// root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

module.exports = app;