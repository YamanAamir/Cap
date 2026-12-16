import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { webcrypto } from 'node:crypto';
import { buildAdParams, readMetaIds, buildAdUserData, pickInterest } from '../src/lib/trackingContract.js';

async function runtime({ marketing = true, response = { success: true, interest: { intent_level: 'high', top_education: 'STX', top_package: 'premium', product_interest: 'graduation_cap', email: 'leak@example.com' } } } = {}) {
  const gtagCalls = [], fbqCalls = [], requests = [], local = new Map(), session = new Map();
  const grant = marketing ? 'granted' : 'denied';
  const window = new EventTarget();
  Object.assign(window, {
    location: { search: '?program=stx&package=premium&fbclid=CLICK', hostname: 'localhost', protocol: 'http:', pathname: '/studentlife/', origin: 'http://localhost' },
    dataLayer: [], gtag: (...args) => gtagCalls.push(args), fbq: (...args) => fbqCalls.push(args),
    studentlifeConsent: { analytics_storage: 'granted', ad_storage: grant, ad_user_data: grant, ad_personalization: grant },
  });
  const context = vm.createContext({ window, document: { cookie: '_fbp=fb.1.111.222' }, crypto: webcrypto, URL, URLSearchParams, CustomEvent, console, setTimeout, clearTimeout, JSON,
    sessionStorage: { getItem: k => session.get(k) || null, setItem: (k, v) => session.set(k, v) },
    localStorage: { getItem: k => local.get(k) || null, setItem: (k, v) => local.set(k, v), removeItem: k => local.delete(k) },
    fetch: async (url, options) => { requests.push({ url, body: JSON.parse(options.body) }); return { ok: true, json: async () => response }; },
  });
  const modules = new Map();
  async function load(path) {
    if (modules.has(path)) return modules.get(path);
    const module = new vm.SourceTextModule(await readFile(path, 'utf8'), { context, identifier: path, initializeImportMeta(meta) { meta.env = { VITE_TRACKING_API_BASE: 'http://tracking.test', VITE_GOOGLE_ADS_CONVERSIONS: '{"begin_checkout":"LBL"}' }; } });
    modules.set(path, module);
    await module.link(async (specifier, parent) => {
      if (specifier === 'socket.io-client') return new vm.SyntheticModule(['io'], function () { this.setExport('io', () => ({ disconnect() {} })); }, { context });
      return load(resolve(dirname(parent.identifier), specifier));
    });
    return module;
  }
  const main = await load(resolve('src/lib/tracking.js'));
  await main.evaluate();
  return { api: main.namespace, window, gtagCalls, fbqCalls, requests, local };
}
const settle = () => new Promise(r => setTimeout(r, 0));

test('Pixel and server share the event_id, Google Ads gets remarketing params', async () => {
  const { api, gtagCalls, fbqCalls, requests } = await runtime();
  api.pushEvent('add_to_cart', { value: 1299, currency: 'DKK' });
  const [, metaName, params, options] = fbqCalls[0];
  assert.equal(metaName, 'AddToCart');
  assert.equal(params.education_type, 'STX');
  assert.equal(params.cap_package, 'premium');
  assert.equal(JSON.stringify(params.content_ids), '["student_cap_premium"]');
  assert.equal(options.eventID, requests[0].body.eventParams.event_id);
  assert.equal(requests[0].body.fbp, 'fb.1.111.222');
  assert.match(requests[0].body.fbc, /^fb\.1\.\d+\.CLICK$/);
  assert.equal(requests[0].body.eventSourceUrl, 'http://localhost/studentlife/');
  const ads = gtagCalls.find(call => call[2]?.send_to === 'AW-17628719426');
  assert.equal(ads[1], 'add_to_cart');
  assert.equal(ads[2].items[0].google_business_vertical, 'retail');
});

test('interest from the backend is remembered and tags later events', async () => {
  const { api, gtagCalls, fbqCalls, local } = await runtime();
  api.pushEvent('view_item', { value: 999 });
  await settle(); await settle();
  const stored = JSON.parse(local.get('studentlife_interest_v1'));
  assert.equal(stored.intent_level, 'high');
  assert.equal(stored.email, undefined, 'only allow-listed interest keys are kept');
  api.pushEvent('begin_checkout', { value: 1299 });
  assert.equal(fbqCalls[1][2].intent_level, 'high');
  assert.equal(fbqCalls[1][1], 'InitiateCheckout');
  const props = gtagCalls.find(call => call[0] === 'set' && call[1] === 'user_properties');
  assert.equal(props[2].intent_level, 'high');
  assert.ok(gtagCalls.some(call => call[1] === 'conversion' && call[2].send_to === 'AW-17628719426/LBL'));
});

test('without marketing consent no Pixel, Ads, Meta IDs or user data', async () => {
  const { api, gtagCalls, fbqCalls, requests } = await runtime({ marketing: false });
  api.pushEvent('add_to_cart', { value: 1 });
  assert.equal(fbqCalls.length, 0);
  assert.equal(gtagCalls.some(call => call[2]?.send_to?.startsWith?.('AW-')), false);
  assert.equal(requests[0].body.fbp, undefined);
  assert.equal(api.setAdUserData({ email: 'a@b.dk' }), false);
});

test('consent withdrawal clears the remembered interest', async () => {
  const { api, window, local } = await runtime();
  api.pushEvent('view_item', { value: 1 });
  await settle(); await settle();
  assert.ok(local.get('studentlife_interest_v1'));
  window.studentlifeConsent = { analytics_storage: 'denied', ad_storage: 'denied' };
  window.dispatchEvent(new CustomEvent('studentlife:consent_changed'));
  assert.equal(local.get('studentlife_interest_v1'), undefined);
});

test('contract helpers', () => {
  assert.deepEqual(buildAdParams({ ecommerce: { value: 0, currency: 'DKK' } }).value, 0);
  assert.deepEqual(readMetaIds('', ''), {});
  assert.deepEqual(readMetaIds('_fbc=fb.1.5.X', '?fbclid=Y'), { fbc: 'fb.1.5.X' });
  assert.deepEqual(buildAdUserData({ email: ' A@B.DK ', phone: '12345678' }), { email: 'a@b.dk', phone_number: '+4512345678' });
  assert.equal(pickInterest({ email: 'x' }), null);
});
