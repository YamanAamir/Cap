# StudentLife tracking assessment — 15 December 2026

Status: corrective code prepared locally; production completion is NOT confirmed. Some changes were committed externally while this work was running. A Git push is not evidence of deployment, database migration, GA delivery, or successful payment testing.

## Scope and evidence

Inspected `caplivefrontend`, `caplivebackend` and the sibling `trackingbackend`. The original 7–12 December GA figures and the 30-day advertising/order totals were supplied by the client; they have not been independently reconciled. The local build alone cannot validate those figures. No production payments, emails, database migrations or GTM publications were performed by this task.

The implementation already contained parts of tracking, but inspection found concrete correctness gaps: duplicate ecommerce dataLayer pushes; two analytics owners without a shared contract; missing education on the start event; UI defaults recorded as package choices; temporary/unpaid amounts triggering browser purchases; browser-only purchase delivery and session-only deduplication; loading delays labelled crashes; unverified message sources; and a visitor/event snapshot schema that overwrote event history. These findings explain why the previous implementation cannot be accepted as fully verified. They do not prove how much historical data was lost or duplicated, or why a previous delivery was promised.

## Implemented corrections

| Area | Local change | Remaining acceptance work |
|---|---|---|
| Event delivery | One browser analytics owner (`gtag` or `gtm`), one canonical event, PII allowlist, same event ID on HTTP retries; backend skips browser-owned GA/Meta forwarding | Inspect published GTM tags for additional page-view/event senders; verify actual network requests and DebugView |
| Start and choices | `configurator_started` only on configurator entry, education/package on the event, stable `design_id`, explicit choices only; aliases basic/basichue and luxury/luksus; `package_selected` supports a later explicit query selection | Real entry links must supply `program`, `package` or `pakke`, and explicit `market=DK|GL`. Do not infer geography from education. Test every actual entry link |
| Education | GUX supported in the tracking normalization and tracker database enum | Existing GUX product defaults/pricing/3D mappings still need business/PlayCanvas verification; no invented GUX defaults were added |
| Funnel | Product view, add-to-cart, cart review, begin-checkout, validated shipping details, payment redirect, checkout cancellation, option selections, progress and completion | Store-side remove-from-cart/product events need WordPress/store code. Hosted payment `add_payment_info` must be emitted from the provider's actual information-submission integration; redirect is deliberately not labelled payment-info-added |
| Progress | Stable step list, one completion per mounted flow, real visited-step percentages, no fabricated completion milestones, one pagehide abandonment listener | Pagehide abandonment is a signal, not proof of a lost sale. True checkout abandonment requires expired-checkout/payment lifecycle reconciliation; reload/resume behaviour needs real-device QA |
| Crash reporting | Separate `iframe_load_timeout`, `iframe_load_error`, `iframe_error` and confirmed `iframe_crash`; check active frame source and origin; timer anchored to load start; elapsed load time and active stage | Actual WebGL/memory/device failures need real PlayCanvas builds, logs and physical iOS/Android testing. A reported timeout is not proof of crash or lost design |
| Recovery | Session-scoped configuration snapshot, including restoring saved choices where storage succeeds | Large uploaded images can exceed storage quota. Full crash/reload restoration of all 3D state has not been accepted end-to-end |
| Purchases | Payment backend owns GA purchase. Provider status must confirm payment. Order creation and durable analytics ledger are transactional; unique transaction ledger, lease/retry delivery and separate internal-sync marker. Browser success page emits no purchase | Apply migrations first; configure server secrets; exercise Stripe and Frisbii webhooks in sandbox. Validate provider authorization vs settlement business flow before release |
| Instalments | First confirmed order records its full order value once; subsequent instalment payments do not emit another purchase | Verify first down payment, subsequent instalments, asynchronous success/failure and refund policy against actual accounting |
| Purchase data | Server-generated order reference, persisted total/currency, package/education, gateway, instalment plan and discount/coupon; authenticated internal purchase sync | Gateway is not necessarily card brand/payment instrument. Separate shipping/tax and item-level accessories are not yet reconciled with provider/order exports. Existing checkout still needs an independent server-side price recalculation review |
| Consent | Denied default before Google configuration, explicit analytics/marketing choices, consent updates, custom tracking gated by analytics consent, Meta gated by marketing consent; CMP adapter `window.studentlifeUpdateConsent({analytics, marketing})` | Integrate with the site's real CMP and cross-subdomain choice handling. Test grant/reject/revoke and no-cookie sessions in Tag Assistant; review consent for delayed server delivery |
| Event history | Additive `EventOccurrence` history per event/design; keep existing dashboard snapshots for compatibility; idempotent authenticated purchase endpoint | Apply SQL and regenerate Prisma. Legacy dashboard visitor aggregates are not a substitute for per-design history; saved reports need validation |
| 404s | 13 source-only default image URLs converted to bundled imports; unknown configurator routes render a recovery page and emit `page_not_found` | Hosting must provide the correct SPA fallback/status behaviour. Actual 67 reported URLs, server logs and sitemap are required for full repair |

## Known live-site issues outside the checkout repository

Read-only browsing found the main site, About, FAQ and Contact pages accessible. On [the clothing page](https://studentlife.dk/studieturstoj/), the “Se vores studieturstøj” link targets `https://studentlife.dkstudentlife.dkprint-store.elementra.themerex.net/shop/`, and a social link targets `https://studentlife.dkstudentlife.dkwww.instagram.com/themerex_net/`. Both URLs are malformed; do not guess their intended replacements. The order CTA points to `https://democloth.studentlife.dk/`; confirm whether that is the intended production clothing app. These observations are not a full URL crawl and do not establish which URLs produced the client's 404 statistics. WordPress access is needed to edit them.

The sitemap and cap subdomain could not be opened with the browsing tool. This is a tool-access limitation, not proof of a website outage. Product feed URL, Merchant Center diagnostics, inventory export and WordPress/store source were not available, so feed prices/stock synchronization remains unverified.

## Event contract

Common event-scoped fields: `design_id`, `education_type`, `cap_package`, `market`, `event_id`. Missing choices stay absent. Education names are normalized (including GUX); packages are `basic`, `standard`, `luxury`, `premium`; market is `DK` or `GL` only when explicitly known.

| Event | Trigger and additional fields |
|---|---|
| `configurator_started` | First consented entry for the current design, not success/admin routes |
| `package_selected` | Explicit package becomes known after start, linked by `design_id` |
| `view_item` | Configurator product displayed |
| `configurator_option_selected` | User interaction changes an option; `section`, `option_key`, safe `option_value`; free-text embroidery/photos excluded |
| `configurator_step_view` | Step entered; `step_name`, `step_index`, `total_steps`, `percentage`, timing |
| `configurator_progress` | Actual 25/50/75/100 visited-step thresholds |
| `configurator_completed` | Customer approves configuration for cart/checkout; actual visited percentage retained |
| `configurator_abandoned` | Non-bfcache pagehide before completion; last step, progress and time |
| `add_to_cart`, `view_cart`, `begin_checkout` | Configuration accepted, review modal opened, checkout begun; `currency`, `value`, `items` |
| `add_shipping_info` | Delivery details validated; `shipping_tier`, totals, coupon |
| `payment_redirect` | Hosted payment URL received, not proof of entered payment data |
| `checkout_cancelled`, `checkout_error` | Explicit cancellation or failed checkout creation |
| `iframe_load_timeout` | Not ready after load deadline; not classified as crash |
| `iframe_load_error`, `iframe_error` | Load or generic runtime failure |
| `iframe_crash` | Trusted active-frame explicit crash/context-loss signal |
| `page_not_found` | Unknown configurator route; pathname without query data |
| `purchase` | Confirmed-payment backend ledger only; `transaction_id`, actual persisted `value`, `currency`, `items`, education/package/market where known, payment plan and discount |

Register event-scoped GA4 custom dimensions for `education_type`, `cap_package`, `market`, `step_name`, `error_type`, and `payment_plan`. Use `design_id` for drill-down/export; review high cardinality before registering it as a reporting dimension. No GA4 settings were changed. In direct mode dataLayer diagnostic names are `studentlife_<event>`; GTM must not forward those to GA a second time. In GTM mode canonical names are emitted and direct GA delivery is disabled.

## Deployment order — mandatory

1. Back up databases and apply `trackingbackend/db/20261215_tracking_audit.sql` to the **tracking** database and `caplivebackend/db/20261215_purchase_analytics.sql` to the **cap order** database. These are additive changes; do not run a blind `db push` against production. Check for prior application before running them again.
2. Run Prisma generation and deploy the tracking backend, then the cap payment backend, then the frontend. SQL was prepared, not executed against a real database in this session.
3. Configure cap backend `GA4_MEASUREMENT_ID`, `GA4_API_SECRET`, `TRACKING_API_BASE` and a random `PAYMENT_TRACKING_TOKEN` of at least 32 characters. Configure the same token in trackingbackend. Merge `.env.example` entries into existing settings; do not replace payment/email credentials.
4. Configure frontend API URLs and `VITE_ANALYTICS_OWNER`; keep `VITE_GA4_MEASUREMENT_ID` aligned with Google configuration in `index.html`. Select exactly one GA browser owner and audit the published GTM container. Purchase is always server-owned.
5. Stage with a test GA property and sandbox payment providers. An HTTP 2xx from Measurement Protocol only proves transport acceptance, not valid GA ingestion. Validate payloads using Google's validation endpoint and inspect actual DebugView/reports.
6. Confirm database/order finalization, analytics ledger transitions, asynchronous payment events, duplicates, declined payments, cancelled checkouts, down payments and reloads. Frisbii now waits for settlement; do not release until the client's capture/settlement flow is verified.
7. Configure the actual CMP or approve the included consent UI; avoid two contradictory banners. Then perform real mobile and desktop acceptance tests and reconciliation before announcing completion.

## Testing and evidence

Recorded local results: 9 frontend tests, 4 payment-backend tests, 6 tracker tests (including 4 existing school tests), and 1 reconciliation test passed. Production Vite build passed. Both Prisma schemas validated. Targeted lint has 0 errors and 10 existing hook-dependency warnings after the final cleanup. The build still reports its existing large-bundle warning.

Automated commands:

```text
cd Cap/caplivefrontend && npm test
cd Cap/caplivefrontend && npm run build
cd Cap/caplivebackend && npm test
cd trackingbackend && npm test
node Cap/tools/reconcile-orders.test.mjs
```

The headless Chrome smoke script is `caplivefrontend/test/browser-smoke.mjs`, run against a local Vite server on port 5179. It blocks/mocks external APIs, Google scripts and PlayCanvas before navigation. It checks 390px and 1440px layouts, app rendering, absence of browser exceptions, no false crash and no automatic default-choice events. This is NOT a real-device WebGL or payment E2E test. Screenshots/results are saved in the workspace `audit-artifacts` directory, outside the app repositories.

Prisma schemas were validated using a dummy database URL and clients generated without connecting to a real database. SQL execution, transaction concurrency against MySQL and deployed webhook ingestion are still staging checks.

Real acceptance matrix still required: desktop Chrome/Firefox/Safari, iOS Safari, Android Chrome; every education and package; DK/GL; grant/reject/revoke consent; slow/offline/background/resume/rotate; actual crash and recovery; failed/cancelled/full/instalment payments; refresh/back/repeated webhook; cold deployment deep links; product URLs and feed inventory. Record event payload, timestamp, design/transaction ID, device/browser, expected vs observed result, and GA DebugView evidence for each case.

## Reconciliation and completion

`tools/reconcile-orders.mjs` compares sanitized JSON exports. Orders require `transaction_id`, `payment_status`, `value`, `currency`; purchase rows require `transaction_id`, `value`, `currency`. Values must be in major currency units and the same date/time-zone window. It reports missing, unexpected, duplicated and value/currency-mismatched transactions. Treat consent-suppressed and ad-blocked purchases separately from technical loss. Never sum later instalments as additional full orders.

Required inputs to finish: production app mapping, GA4/GTM access or export, CMP details, actual payment sandbox/setup, anonymous confirmed-order and GA purchase exports, 404 URLs/logs, WordPress/store source, product feed and inventory data, and PlayCanvas project/log access.

Corrective code can be reviewed now. A confirmed production completion date cannot honestly be provided until access, migration/deployment ownership and the acceptance window are agreed. Do not tell the client this is completed based on a build or push alone.

References: [GA4 ecommerce](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce), [Consent Mode setup](https://developers.google.com/tag-platform/security/guides/consent).
