import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { webcrypto } from 'node:crypto';

async function runtime({ consent = true, width = 1440, owner = 'gtag', search = '?program=gux&package=premium&market=GL', cookie = '', decided = true } = {}) {
  const sends = [], requests = [], storage = new Map(), beacons = [];
  const window = new EventTarget();
  Object.assign(window, { innerWidth: width, location: { search, hostname: 'localhost', protocol: 'http:', pathname: '/studentlife/' }, dataLayer: [], gtag: (...args) => sends.push(args), studentlifeConsent: { analytics_storage: consent ? 'granted' : 'denied' } });
  // Behaves like a browser cookie jar: assigning one cookie adds/replaces it, reading gives all.
  const jar = new Map(cookie.split('; ').filter(Boolean).map(c => [c.split('=')[0], c]));
  const document = { title: 'Studenterhue', referrer: '', get cookie() { return [...jar.values()].join('; '); }, set cookie(v) { const pair = v.split(';')[0]; jar.set(pair.split('=')[0], pair); } };
  const context = vm.createContext({ window, document, navigator: { language: 'da-DK', sendBeacon: (url) => { beacons.push(url); return true; } }, crypto: webcrypto, URL, URLSearchParams, CustomEvent, console, setTimeout, clearTimeout,
    sessionStorage: { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v) }, localStorage: { setItem() {}, getItem: k => (k === 'studentlife_consent_v1' && decided ? '{}' : null) }, Blob,
    fetch: async (url, options) => { requests.push({ url, body: JSON.parse(options.body) }); return { ok: true }; },
  });
  const modules = new Map();
  async function load(path) {
    if (modules.has(path)) return modules.get(path);
    const module = new vm.SourceTextModule(await readFile(path, 'utf8'), { context, identifier: path, initializeImportMeta(meta) { meta.env = { VITE_TRACKING_API_BASE: 'http://tracking.test', VITE_ANALYTICS_OWNER: owner }; } });
    modules.set(path, module);
    await module.link(async (specifier, parent) => {
      if (specifier === 'socket.io-client') return new vm.SyntheticModule(['io'], function () { this.setExport('io', () => ({ disconnect() {} })); }, { context });
      return load(resolve(dirname(parent.identifier), specifier));
    });
    return module;
  }
  const main = await load(resolve('src/lib/tracking.js'));
  await main.evaluate();
  return { api: main.namespace, window, sends, requests, beacons, sessionStorage: storage, document };
}

for (const width of [390, 1440]) {
  test(`one canonical event and matching design context at ${width}px`, async () => {
    const { api, window, sends, requests } = await runtime({ width });
    api.pushEvent('configurator_started');
    api.pushEvent('checkout_started', { value: 1234, currency: 'DKK', email: 'private@example.com' });
    assert.equal(sends.length, 2);
    assert.equal(sends[1][1], 'begin_checkout');
    assert.equal(sends[1][2].education_type, 'GUX');
    assert.equal(sends[1][2].cap_package, 'premium');
    assert.equal(sends[1][2].market, 'GL');
    assert.equal(sends[0][2].design_id, sends[1][2].design_id);
    assert.equal(sends[1][2].email, undefined);
    assert.equal(window.dataLayer.filter(e => e.event === 'begin_checkout').length, 0);
    await new Promise(r => setTimeout(r, 0));
    assert.equal(requests.length, 2);
    assert.equal(requests[1].body.analyticsOwner, 'browser');
  });
}
test('denied consent: only an anonymous, cookieless event; no ids, no GA/Meta, no socket, no storage', async () => {
  const { api, requests, sends, sessionStorage, document } = await runtime({ consent: false, cookie: '_ga=GA1.1.111.222' });
  assert.equal(api.pushEvent('configurator_step_view', { step_name: 'BAAND', email: 'x@y.dk', school: 'Aarhus' }), false);
  assert.equal(api.getTrackingSocket(), null);
  assert.equal(sends.length, 0);
  assert.equal(requests.length, 1);
  const { url, body } = requests[0];
  assert.match(url, /\/api\/events\/anonymous$/);
  assert.equal(body.visitorId, undefined);
  assert.equal(body.ga, undefined);
  assert.equal(body.eventParams.email, undefined);
  assert.equal(body.eventParams.school, undefined);
  assert.equal(body.eventParams.step_name, 'BAAND');
  assert.equal(body.eventParams.education_type, 'GUX');
  assert.match(body.eventParams.page_view_id, /^[0-9a-f-]{36}$/);
  assert.equal(sessionStorage.size, 0, 'no design context written');
  assert.equal(document.cookie.includes('studentlife_visitor_id'), false, 'no visitor cookie');
});
test('denied: the configurator visit is still counted by one anonymous page view; undecided waits for the banner', async () => {
  const denied = await runtime({ consent: false, search: '?program=stx&utm_source=facebook&gclid=x' });
  assert.equal(denied.api.trackAnonymousPageView(), true);
  assert.equal(denied.api.trackAnonymousPageView(), false, 'once per page load');
  assert.equal(denied.requests.length, 1);
  const { url, body } = denied.requests[0];
  assert.match(url, /\/api\/events\/anonymous$/);
  assert.equal(body.eventName, 'page_view');
  assert.equal(body.visitorId, undefined);
  assert.deepEqual([body.eventParams.program, body.eventParams.utm_source, body.eventParams.gclid], ['stx', 'facebook', true]);
  const allowed = await runtime();
  assert.equal(allowed.api.trackAnonymousPageView(), false, 'with consent the normal events record the visit');
  assert.equal(allowed.requests.length, 0);
  const undecided = await runtime({ consent: false, decided: false });
  assert.equal(undecided.api.trackAnonymousPageView(), false);
  assert.equal(undecided.requests.length, 0);
  undecided.window.dispatchEvent(new Event('pagehide'));
  assert.equal(undecided.beacons.length, 1, 'left without choosing: anonymous page view by beacon');
});
test('GTM owner gets exactly one canonical event and no direct GA event', async () => {
  const { api, window, sends } = await runtime({ owner: 'gtm' });
  api.pushEvent('add_to_cart', { value: 10, currency: 'DKK' });
  assert.equal(sends.length, 0);
  assert.equal(window.dataLayer.filter(e => e.event === 'add_to_cart').length, 1);
});
test('missing customer choices are not replaced by UI defaults', async () => {
  const { api, sends } = await runtime({ search: '' });
  api.pushEvent('configurator_step_view', { package: 'standard', program: 'STX' });
  assert.equal(sends[0][2].education_type, undefined);
  assert.equal(sends[0][2].cap_package, undefined);
});

