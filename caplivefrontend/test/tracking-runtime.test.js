import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { webcrypto } from 'node:crypto';

async function runtime({ consent = true, width = 1440, owner = 'gtag', search = '?program=gux&package=premium&market=GL' } = {}) {
  const sends = [], requests = [], storage = new Map();
  const window = new EventTarget();
  Object.assign(window, { innerWidth: width, location: { search, hostname: 'localhost', protocol: 'http:', pathname: '/studentlife/' }, dataLayer: [], gtag: (...args) => sends.push(args), studentlifeConsent: { analytics_storage: consent ? 'granted' : 'denied' } });
  const context = vm.createContext({ window, document: { cookie: '' }, crypto: webcrypto, URL, URLSearchParams, CustomEvent, console, setTimeout, clearTimeout,
    sessionStorage: { getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v) }, localStorage: { setItem() {} },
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
  return { api: main.namespace, window, sends, requests };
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
    assert.equal(requests.length, 2);
    assert.equal(requests[1].body.analyticsOwner, 'browser');
  });
}
test('denied consent sends nothing and opens no tracking socket', async () => {
  const { api, requests, sends } = await runtime({ consent: false });
  assert.equal(api.pushEvent('view_item'), false);
  assert.equal(api.getTrackingSocket(), null);
  assert.equal(requests.length, 0);
  assert.equal(sends.length, 0);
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
