// Opens the page in a real Chrome for the tests, with nothing to install: Node's own WebSocket and fetch speak Chrome's
// debugging protocol. The page is loaded from the file itself, with its clock replaced (see in-page.js), so a test decides
// when each frame and each timer happens.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const HERE = dirname(fileURLToPath(import.meta.url));
export const FILE = process.env.SQUINT_PAGE ? resolve(process.env.SQUINT_PAGE) : resolve(HERE, '..', 'index.html'); // SQUINT_PAGE: run the tests against another copy of the page
const IN_PAGE = readFileSync(join(HERE, 'in-page.js'), 'utf8');

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const places = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'];
  const found = places.find(existsSync);
  if (!found) throw new Error('No Chrome found. Set CHROME to the path of a Chrome or Chromium program.');
  return found;
}

// One try at starting Chrome and reaching its first page.
async function start() {
  const profile = mkdtempSync(join(tmpdir(), 'squint-tests-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio',
    '--window-size=1280,800', 'about:blank'];
  if (process.env.CI) args.unshift('--no-sandbox'); // the hosted runners do not let Chrome build its own sandbox
  const chrome = spawn(findChrome(), args, { stdio: 'ignore' });
  let gone = false, ws; chrome.once('exit', () => { gone = true; });
  const close = async () => {
    try { ws?.close(); } catch (e) { /* already gone */ }
    chrome.kill(); await sleep(200);
    try { rmSync(profile, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold a file; the system clears its temp folder */ }
  };
  try {
    let port;
    for (let i = 0; i < 400 && !port && !gone; i++) { // Chrome writes the port it chose into its profile folder
      try { port = +readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { await sleep(50); }
    }
    if (!port) throw new Error(gone ? 'Chrome stopped as soon as it was started' : 'Chrome did not start');
    let target;
    for (let i = 0; i < 200 && !target && !gone; i++) {
      try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); } catch (e) { /* not answering yet */ }
      if (!target) await sleep(50);
    }
    if (!target) throw new Error('Chrome opened no page');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no connection to Chrome')); });
    return { ws, close };
  } catch (e) { await close(); throw e; }
}

export async function browser() {
  let ws, close, why;
  for (let tries = 0; tries < 3 && !ws; tries++) { // a busy machine now and then fails to bring a Chrome up; that says nothing about the page
    try { ({ ws, close } = await start()); } catch (e) { why = e; }
  }
  if (!ws) throw why;

  let id = 0; const waiting = new Map(), listeners = new Set(); let thrown = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); if (w) { waiting.delete(d.id); d.error ? w[1](new Error(`${w[2]}: ${d.error.message}`)) : w[0](d.result); } return; }
    // anything the page throws, anything it writes to the console as an error or a warning, and any error the browser logs about it
    if (d.method === 'Runtime.exceptionThrown') thrown.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(d.params.type)) thrown.push(`console ${d.params.type}: ` + d.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') thrown.push('browser: ' + d.params.entry.text);
    for (const l of [...listeners]) l(d);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, [ok, no, method]); ws.send(JSON.stringify({ id, method, params })); });
  const once = method => new Promise(ok => { const l = d => { if (d.method === method) { listeners.delete(l); ok(d.params); } }; listeners.add(l); });
  const go = async url => { // a new document every time: a second visit to the address already open would not load anything
    for (const u of ['about:blank', url]) {
      const loaded = once('Page.loadEventFired'); await send('Page.navigate', { url: u });
      if (!await Promise.race([loaded.then(() => true), sleep(10000).then(() => false)])) throw new Error('the page did not load: ' + u);
      for (let i = 0; ; i++) { // the load that was reported has to be this document's, not a late word about the one before
        const at = String((await send('Runtime.evaluate', { expression: 'document.readyState + " " + location.href', returnByValue: true })).result?.value);
        if (at === 'complete ' + u) break;
        if (i > 200) throw new Error('the page did not load: ' + u + ' (the browser is at ' + at + ')');
        await sleep(25);
      }
    }
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: IN_PAGE });

  // Runs fn inside the page, with the in-page helper as its first argument, and returns what it returns.
  const run = async (fn, ...args) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(window.__w, ...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('in the page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    if (thrown.length) throw new Error('the page threw, or its console is not clean: ' + thrown.join(' | '));
    return r.result.value;
  };
  // Waits, in real time, for something only the browser itself can bring about (a media query's change reaching the page).
  const eventually = async (fn, ...args) => {
    for (let i = 0; i < 100; i++) { const v = await run(fn, ...args); if (v) return v; await sleep(30); }
    throw new Error('never became true: ' + fn);
  };
  let reported = {}, nudged = false;
  const emulate = features => send('Emulation.setEmulatedMedia', { features: Object.entries(features).map(([name, value]) => ({ name, value })) });
  const media = async features => { reported = features; await emulate(features); };
  // Has the browser look at every media query again. A pixel ratio set straight after another is not reported to the page
  // until something else about the media changes; a preference the page never asks about is flipped for that.
  const nudge = async () => { nudged = !nudged; await emulate({ ...reported, 'prefers-contrast': nudged ? 'more' : 'no-preference' }); };
  const pixelRatio = async r => { if (r) await send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor: r, mobile: false }); else await send('Emulation.clearDeviceMetricsOverride'); }; // 0: back to the screen's own
  const viewport = async (width, height, ratio = 1) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ratio, mobile: false }); };
  const picture = async file => { writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }; // the page as a test left it

  // A fresh copy of the page at a tab ('#flash'), with nothing stored unless `keep` says to keep what the last one stored.
  // `features` are media features the browser is made to report; `hdr` has the page told that its screen is HDR.
  const open = async (hash = '', { keep = false, seed = 1, features = {}, width = 0, height = 0, hdr = false } = {}) => {
    thrown = [];
    await media(features);
    await send('Emulation.clearDeviceMetricsOverride'); if (width) await viewport(width, height);
    const url = `${pathToFileURL(FILE).href}?seed=${seed}${hdr ? '&hdr=1' : ''}${hash}`;
    if (!keep) { await go(url); await run(() => localStorage.clear()); }
    await go(url);
    return { run, eventually, media, nudge, pixelRatio, viewport, picture };
  };
  return { open, close };
}
