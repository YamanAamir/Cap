// Run with Vite on 127.0.0.1:5179. External requests are mocked before navigation.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const output = resolve('../../audit-artifacts');
await mkdir(output, { recursive: true });
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9237', `--user-data-dir=${output}/chrome-profile`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch('http://127.0.0.1:9237/json')).json(); break; } catch { await new Promise(r => setTimeout(r, 250)); }
  }
  assert.ok(targets, 'Chrome debug endpoint available');
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => socket.addEventListener('open', r, { once: true }));
  const pending = new Map(); let nextId = 0;
  const errors = [], calls = [];
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  socket.addEventListener('message', async event => {
    const message = JSON.parse(event.data);
    if (message.id) { const task = pending.get(message.id); pending.delete(message.id); if (message.error) task?.reject(message.error); else task?.resolve(message.result); return; }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''));
    if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      const url = request.url;
      if (url.startsWith('http://127.0.0.1:5179/') && !url.includes('/api/')) return void send('Fetch.continueRequest', { requestId });
      calls.push({ url, postData: request.postData });
      let body = '{}', contentType = 'application/json';
      if (/installment-plans/.test(url)) body = '[]';
      if (/playcanv.as/.test(url)) { contentType = 'text/html'; body = '<script>setTimeout(()=>{parent.postMessage("app:ready","*"); parent.postMessage("All Models & Assets Loaded Successfully!","*")},200)</script>'; }
      if (/googletagmanager|facebook/.test(url)) { contentType = 'application/javascript'; body = ''; }
      await send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: contentType }, { name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' }], body: Buffer.from(body).toString('base64') });
    }
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const results = [];
  for (const width of [390, 1440]) {
    errors.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
    await send('Page.navigate', { url: `http://127.0.0.1:5179/studentlife/?program=gux&package=premium&market=GL` });
    for (let attempt=0; attempt<30; attempt++) {
      const ready = await send('Runtime.evaluate', { expression: "Boolean(window.studentlifeUpdateConsent && document.querySelector('#root')?.innerText.length)", returnByValue: true });
      if (ready.result.value) break;
      await new Promise(r=>setTimeout(r,500));
    }
    await send('Runtime.evaluate', { expression: `window.studentlifeUpdateConsent?.({analytics:true,marketing:false})` });
    await new Promise(r => setTimeout(r, 2500));
    const state = await send('Runtime.evaluate', { expression: `JSON.stringify({root:document.querySelector('#root').innerText.length,events:(window.dataLayer||[]).filter(x=>x.event).map(x=>x.event),iframes:[...document.querySelectorAll('iframe')].map(x=>x.src)})`, returnByValue: true });
    const value = JSON.parse(state.result.value);
    if (value.root <= 30 || errors.length) console.log(JSON.stringify({width,value,errors,calls: calls.map(c=>c.url).slice(-12)},null,2));
    assert.ok(value.root > 30, 'App renders');
    assert.deepEqual(errors, [], 'No browser exceptions');
    assert.ok(!value.events.some(e => e.endsWith('iframe_crash')), 'Ready mock iframe is not a crash');
    assert.ok(!value.events.some(e => e.endsWith('configurator_option_selected')), 'Defaults are not customer design choices');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(`${output}/configurator-${width}.png`, Buffer.from(shot.data, 'base64'));
    results.push({ width, ...value, errors: [...errors] });
  }
  await writeFile(`${output}/browser-smoke.json`, JSON.stringify({ mode: 'mocked external APIs and PlayCanvas, not production E2E', results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await send('Browser.close');
} finally { socket?.close(); chrome.kill(); }
