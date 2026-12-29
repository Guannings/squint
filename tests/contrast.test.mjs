// Contrast: what is on the field is exactly what the level says, whatever the browser does to canvas readbacks.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());
const STEPS = [6, 5, 4, 3, 2.5, 2, 1.5, 1, 0.75, 0.5]; // the ten levels, in 8-bit code values away from black or white

// Every pixel of the field, counted by value, read with the browser's own untouched getImageData.
const field = w => {
  const c = w.$('#cCv'), d = w.trueRead.call(c.getContext('2d'), 0, 0, c.width, c.height).data, n = {}; let plain = true;
  for (let i = 0; i < d.length; i += 4) { if (d[i] !== d[i + 1] || d[i] !== d[i + 2] || d[i + 3] !== 255) plain = false; n[d[i]] = (n[d[i]] || 0) + 1; }
  return { plain, n };
};
const keepTrueRead = w => { w.trueRead = w.trueRead || CanvasRenderingContext2D.prototype.getImageData; };

test('at every level the field holds the background and the level\'s step, and nothing else', async () => {
  for (const [sub, base, sign] of [['dark', 0, 1], ['bright', 255, -1]]) {
    const page = await b.open('#contrast');
    const got = await page.run((w, sub, field, keep) => {
      eval(keep)(w); w.settle(); w.click(`#barL [data-sub="${sub}"]`); const out = [];
      for (let i = 0; i < 10; i++) { out.push(eval(field)(w)); w.click('#cNext'); }
      return out;
    }, sub, `(${field})`, `(${keepTrueRead})`);
    got.forEach((f, i) => {
      const d = STEPS[i], lo = base + sign * Math.floor(d), hi = base + sign * Math.ceil(d);
      assert.ok(f.plain, `${sub} level ${i + 1}: neutral grey, fully opaque`);
      const allowed = new Set([base, lo, hi]);
      assert.deepEqual(Object.keys(f.n).map(Number).filter(v => !allowed.has(v)), [], `${sub} level ${i + 1}: no value other than ${[...allowed]}`);
      const ink = Object.entries(f.n).filter(([v]) => +v !== base).reduce((a, [, c]) => a + c, 0), all = Object.values(f.n).reduce((a, c) => a + c, 0);
      assert.ok(ink > 500 && ink < all * 0.2, `${sub} level ${i + 1}: digits are there (${ink} of ${all} pixels)`);
      if (d === 2.5 || d === 1.5) assert.ok(Math.abs(f.n[hi] / ink - 0.5) < 0.02, `${sub} level ${i + 1}: half of a digit's pixels carry the extra code value (${(f.n[hi] / ink).toFixed(3)})`);
      if (Number.isInteger(d)) assert.equal(Object.keys(f.n).length, 2, `${sub} level ${i + 1}: exactly two values`);
    });
  }
});

test('the field is never read back, and noise in what the page does read does not reach the screen', async () => {
  const page = await b.open('#contrast');
  const r = await page.run((w, field, keep) => {
    eval(keep)(w); w.settle();
    const readFrom = [];
    CanvasRenderingContext2D.prototype.getImageData = function (...a) { // a browser that randomises canvas readbacks: every value off by one, up or down
      readFrom.push(this.canvas.id || 'off-screen');
      const img = w.trueRead.apply(this, a); for (let i = 0; i < img.data.length; i++) img.data[i] = Math.max(0, Math.min(255, img.data[i] + (Math.random() < .5 ? -1 : 1))); return img;
    };
    const out = [];
    for (const sub of ['bright', 'dark']) { w.click(`#barL [data-sub="${sub}"]`); out.push(eval(field)(w)); for (let i = 0; i < 7; i++) w.click('#cNext'); out.push(eval(field)(w)); }
    return { out, readFrom: [...new Set(readFrom)] };
  }, `(${field})`, `(${keepTrueRead})`);
  assert.deepEqual(r.readFrom, ['off-screen'], 'only the off-screen stencil of a digit is read');
  assert.deepEqual(r.out.map(f => [f.plain, Object.keys(f.n).map(Number)]), [[true, [249, 255]], [true, [254, 255]], [true, [0, 6]], [true, [0, 1]]]);
});

test('digits typed in any order pass a level and set the best; wrong ones do not', async () => {
  let page = await b.open('#contrast', { seed: 7 });
  const shown = await page.run(w => { w.settle(); w.$('#cIn').value = '9'; w.click('#cCheck'); return w.all('#cMarks .mk span').map(s => s.textContent).join(''); }); // a wrong answer shows where the digits were
  assert.match(shown, /^\d{3}$/);
  page = await b.open('#contrast', { seed: 7 });                                                                             // the same draw again
  const r = await page.run((w, shown) => {
    w.settle(); const out = {};
    w.$('#cIn').value = shown[0] + shown[1]; w.click('#cCheck'); out.short = [w.text('#barR'), w.text('#sc-contrast'), w.stored()];
    return out;
  }, shown);
  assert.match(r.short[0], /Passed 0$/); assert.equal(r.short[1], ''); assert.deepEqual(r.short[2], {});
  page = await b.open('#contrast', { seed: 7 });
  const ok = await page.run((w, shown) => { w.settle(); w.$('#cIn').value = ` ${shown[2]},${shown[0]} ${shown[1]}`; w.click('#cCheck'); return [w.text('#barR'), w.text('#sc-contrast'), w.stored()]; }, shown);
  assert.match(ok[0], /Passed 1$/); assert.equal(ok[1], 'best: level 1'); assert.deepEqual(ok[2], { best_dark: 1 });
});

test('the digits are drawn again when the pixel ratio changes with no change of size', async () => {
  const page = await b.open('#contrast');
  const size = w => w.$('#cCv').width + 'x' + w.$('#cCv').height;
  const one = await page.run(w => { w.settle(); return [w.$('#cCv').width, w.$('#cCv').height]; });
  for (const ratio of [2, 3, 1.5, 0, 1.25, 2.5]) {                 // from one ratio straight to another too, as browser zoom does: the watch has to be set again each time
    await page.pixelRatio(ratio); await page.nudge(); const k = ratio || 1;
    await page.eventually((w, want) => w.$('#cCv').width + 'x' + w.$('#cCv').height === want, `${Math.round(one[0] * k)}x${Math.round(one[1] * k)}`);
  }
  assert.ok(await page.run(size));
});

test('the HDR screen opens at normal white on every visit, whatever level it was left at', async () => {
  const page = await b.open('#contrast', { hdr: true });
  await page.eventually(w => !!w.$('#barL [data-sub="hdr"]'));                       // the page has found a way to draw above white
  const r = await page.run(w => {
    const level = () => w.all('#cHdLvl [aria-pressed=true]').map(b => b.dataset.hlvl).join();
    const top = () => { const all = w.all('#cHdLvl [data-hlvl]'); all[all.length - 1].click(); };
    const out = {}; w.click('#barL [data-sub="hdr"]'); out.first = level(); top(); out.raised = level();
    w.click('#barL [data-sub="dark"]'); w.click('#barL [data-sub="hdr"]'); out.again = level(); top();
    w.click('.tab[data-tab="colour"]'); w.click('.tab[data-tab="contrast"]'); out.afterTab = [w.$('#barL [aria-pressed=true]').dataset.sub, level()];
    return out;
  });
  assert.deepEqual(r, { first: '1', raised: '16', again: '1', afterTab: ['hdr', '1'] });
});
