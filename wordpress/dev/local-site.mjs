// Local preview of studentlife.dk with the new tracker, for manual testing.
//   node Cap/wordpress/dev/local-site.mjs   → http://localhost:5188
// Fetches the live page HTML, injects studentlife-tracker.js (pointed at the local tracking API)
// and a small test panel to accept/deny cookies. Site links stay on the preview; configurator links
// go to the local configurator. GTM/GA are the real ones (hits arrive in GA with host "localhost").
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 5188);
const API = process.env.TRACKING_API || 'http://localhost:3001';
const CONFIGURATOR = process.env.CONFIGURATOR || 'http://localhost:5179';
const trackerPath = fileURLToPath(new URL('../studentlife-tracker.js', import.meta.url));

const panel = `
<div id="sl-test-panel" style="position:fixed;left:12px;bottom:12px;z-index:2147483647;background:#0f172a;color:#fff;font:12px/1.4 system-ui,sans-serif;padding:10px 12px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:290px">
  <b>Tracking test</b> · <span id="sl-mode"></span>
  <div style="margin:6px 0;display:flex;gap:6px">
    <button data-c="granted" style="flex:1;background:#16a34a;color:#fff;border:0;border-radius:6px;padding:5px;cursor:pointer">Accept</button>
    <button data-c="denied" style="flex:1;background:#dc2626;color:#fff;border:0;border-radius:6px;padding:5px;cursor:pointer">Deny</button>
    <button data-c="reset" style="flex:1;background:#475569;color:#fff;border:0;border-radius:6px;padding:5px;cursor:pointer">Reset</button>
  </div>
  <div style="opacity:.8;word-break:break-all">Visitor: <span id="sl-vid"></span></div>
  <a href="${CONFIGURATOR}/studentlife/?program=stx&package=premium" style="color:#7dd3fc">Open local configurator →</a>
</div>
<script>
(function () {
  var saved = null; try { saved = JSON.parse(localStorage.getItem('studentlife_consent_v1')); } catch (e) {}
  var mode = !saved ? 'no choice (= tracked, like live today)' : saved.analytics_storage === 'granted' ? 'ACCEPTED: full tracking' : 'DENIED: anonymous, no cookie';
  document.getElementById('sl-mode').textContent = mode;
  setTimeout(function () { document.getElementById('sl-vid').textContent = window.sl_visitor_id || '(none: anonymous)'; }, 1500);
  document.querySelectorAll('#sl-test-panel button').forEach(function (b) {
    b.onclick = function () {
      var c = b.getAttribute('data-c');
      if (c === 'reset') localStorage.removeItem('studentlife_consent_v1');
      else localStorage.setItem('studentlife_consent_v1', JSON.stringify({ analytics_storage: c, ad_storage: c, ad_user_data: c, ad_personalization: c }));
      if (c !== 'granted') document.cookie = 'studentlife_visitor_id=; max-age=0; path=/';
      location.reload();
    };
  });
})();
</script>`;

const rewrite = (html) => html
  // The live theme's inline snippet sets the visitor cookie for everyone (even after "deny"); the
  // tracker does that itself, only with consent. Removed here, see Cap/wordpress/README.md.
  .replace(/<script>\s*function getOrCreateVisitorId\(\)[\s\S]*?<\/script>/, '')
  .replace(/href="https:\/\/studentlife\.dk\/(?!wp-)/g, 'href="/')
  .replace(/https:\/\/studenterhue\.studentlife\.dk/g, CONFIGURATOR)
  .replace('</body>', `<script>window.STUDENTLIFE_TRACKING={api:${JSON.stringify(API)},configuratorHost:${JSON.stringify(new URL(CONFIGURATOR).host)},debug:true};</script>
<script src="/__studentlife-tracker.js"></script>${panel}</body>`);

createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/__studentlife-tracker.js')) {
      res.writeHead(200, { 'Content-Type': 'application/javascript', 'Cache-Control': 'no-store' });
      return res.end(readFileSync(trackerPath));
    }
    const upstream = await fetch(`https://studentlife.dk${req.url}`, { headers: { 'User-Agent': 'Mozilla/5.0 (local tracking preview)' }, redirect: 'manual' });
    const type = upstream.headers.get('content-type') || '';
    if (upstream.status >= 300 && upstream.status < 400) {
      res.writeHead(302, { Location: (upstream.headers.get('location') || '/').replace('https://studentlife.dk', '') });
      return res.end();
    }
    if (!type.includes('text/html')) { res.writeHead(302, { Location: `https://studentlife.dk${req.url}` }); return res.end(); }
    res.writeHead(upstream.status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(rewrite(await upstream.text()));
  } catch (error) {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end(`Preview error: ${error.message}`);
  }
}).listen(PORT, () => console.log(`studentlife.dk preview with tracker: http://localhost:${PORT}  (API ${API})`));
