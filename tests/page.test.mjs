// The page as a whole: its two languages, its tabs, what it stores, and that it asks the network for nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browser, FILE } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());
const html = readFileSync(FILE, 'utf8');
const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const words = new Function('return ' + script.slice(script.indexOf('const I={') + 8, script.indexOf('\nconst BANK=')).trim().replace(/;$/, ''))();
const rest = html.replace(script.slice(script.indexOf('const I={'), script.indexOf('\nconst BANK=')), '');

test('the two languages hold the same texts, each one filled in, with the same blanks', () => {
  assert.deepEqual(Object.keys(words.zh).sort(), Object.keys(words.en).sort());
  for (const k of Object.keys(words.en)) {
    for (const l of ['en', 'zh']) assert.ok(Array.isArray(words[l][k]) ? words[l][k].length : String(words[l][k]).trim(), `${l} ${k} is empty`);
    if (typeof words.en[k] === 'string') assert.deepEqual((words.zh[k].match(/\{\w+\}/g) || []).sort(), (words.en[k].match(/\{\w+\}/g) || []).sort(), `the blanks of ${k}`);
  }
});

test('every text the page asks for exists, and every text that exists is asked for', () => {
  const asked = new Set([...rest.matchAll(/data-t[pa]?="([^"]+)"/g), ...rest.matchAll(/'([a-z]+(?:\.[A-Za-z0-9]+)?)'/g)].map(m => m[1]));
  const missing = [...rest.matchAll(/data-t[pa]?="([^"]+)"/g), ...rest.matchAll(/\btr\('([^']+)'[,)]/g)].map(m => m[1]).filter(k => !(k in words.en));
  assert.deepEqual([...new Set(missing)], [], 'asked for and not there');
  const built = k => k === 'lines' || /^x\.(easy|norm|hard|hell)$/.test(k); // read as I[lang].lines; and the band names are put together: 'x.' + band
  assert.deepEqual(Object.keys(words.en).filter(k => !asked.has(k) && !built(k)), [], 'there and never asked for');
});

test('nothing is loaded from anywhere: no script, style, font, image or request leaves the file', () => {
  assert.deepEqual([...html.matchAll(/<(script|link|img|iframe|source|video|audio)\b[^>]*\b(?:src|href)="(?!data:)([^"]*)"/g)].map(m => m[0]), []);
  assert.deepEqual([...html.matchAll(/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b|@import|url\((?!['"]?data:)/g)].map(m => m[0]), []);
  assert.deepEqual([...html.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map(m => m[0]).filter(u => !u.startsWith('http://www.w3.org/')), ['https://guannings.github.io/squint/', 'https://guannings.github.io/squint/docs/squint.png'],
    'the only addresses in the file are its own and its picture\'s, in two tags that link previews read; the page itself asks for neither');
  assert.ok(readFileSync(new URL('../docs/squint.png', import.meta.url)).length > 10000, 'and that picture is in the repository');
});

test('the address chooses the tab, an unknown one falls back to Contrast, and the arrow keys walk the tabs', async () => {
  const tab = w => [w.$('.tab[aria-selected=true]').dataset.tab, w.all('.view.on').map(v => v.id).join()];
  for (const [hash, want] of [['#reflex', 'reflex'], ['#flash', 'flash'], ['#nothing', 'contrast'], ['', 'contrast']]) {
    const page = await b.open(hash);
    assert.deepEqual(await page.run(tab), [want, 'v-' + want], hash || 'no hash');
  }
  const page = await b.open('#colour');
  const r = await page.run(w => {
    const seen = []; const k = key => { w.$('.tab[aria-selected=true]').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); seen.push(w.$('.tab[aria-selected=true]').dataset.tab + location.hash); };
    ['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].forEach(k); return seen;
  });
  assert.deepEqual(r, ['motion#motion', 'reflex#reflex', 'flash#flash', 'contrast#contrast', 'flash#flash', 'contrast#contrast', 'flash#flash']);
});

test('every tab draws in both languages, on a desk and on phones down to 360 wide, with a clean console and nothing wider than the screen', async () => {
  for (const [width, height] of [[1280, 800], [390, 800], [360, 740]]) for (const lang of ['en', 'zh']) {
    const page = await b.open('#contrast', { width, height });
    const r = await page.run((w, lang) => {
      if (lang === 'zh') w.click('#lang'); const out = [];
      const fits = s => { const e = w.$(s); return e.scrollWidth <= e.clientWidth + 1; }; // nothing in it reaches past its right edge
      for (const t of ['contrast', 'colour', 'motion', 'reflex', 'flash']) {
        w.click(`.tab[data-tab="${t}"]`); w.frames(40);
        if (t === 'motion') { w.click('#mBlind'); w.until(() => !w.$('#mAsk [data-lane="A"]').disabled); }   // the widest row of that tab: the question and its buttons
        if (t === 'flash') { w.click('#xGo'); w.until(() => w.all('#xOpts .opt').length > 0); }                  // and of this one: the six words
        out.push([t, ['html', '#v-' + t, '.bar', '.side'].every(fits), w.text('#v-' + t).length > 0]);
      }
      return [document.documentElement.lang, out];
    }, lang);
    assert.equal(r[0], lang === 'zh' ? 'zh-Hant-TW' : 'en');
    assert.deepEqual(r[1], ['contrast', 'colour', 'motion', 'reflex', 'flash'].map(t => [t, true, true]), `${width} wide, ${lang}`);
  }
});

test('what the page keeps in the browser: the language and the bests, under its own prefix', async () => {
  const page = await b.open('#flash', { features: { 'color-gamut': 'p3' } });
  const r = await page.run(w => {
    w.settle(); w.click('#xCont'); w.flash.run(1); w.flash.answer(false);
    w.click('.tab[data-tab="reflex"]'); [200, 200, 200, 200, 200].forEach(ms => w.reflex.start(ms));
    w.click('.tab[data-tab="colour"]'); w.colour.pass(1); w.click('#lang'); w.click('#lang');
    return [Object.keys(localStorage).every(k => k.startsWith('squint:')), w.stored(), w.all('.ts').map(e => e.textContent)];
  });
  assert.ok(r[0]);
  assert.deepEqual(r[1], { best_g_wide: 1, best_r5: 200, best_x_en_easy: 1, lang: 'en' });
  assert.deepEqual(r[2], ['', 'best: level 1', '', 'best median: 200 ms', 'best run: 1 · Easy']);
});

test('stored values that make no sense are ignored', async () => {
  let page = await b.open('#flash');
  await page.run(() => { for (const [k, v] of [['best_x_en_easy', '"many"'], ['best_x_en_hard', '-3'], ['best_r5', '99999'], ['best_g_wide', '{broken'], ['best_dark', '11'], ['lang', '"xx"']]) localStorage.setItem('squint:' + k, v); });
  page = await b.open('#flash', { keep: true });
  const r = await page.run(w => { w.settle(); return [document.documentElement.lang, w.all('.ts').map(e => e.textContent), w.text('#barR')]; });
  assert.deepEqual(r.slice(0, 2), ['en', ['', '', '', '', '']]); assert.match(r[2], /Best run · Easy 0$/);
});
