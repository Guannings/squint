// Colour: a level is kept as a best only where the odd disc can be seen at all.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());
const WIDE = { 'color-gamut': 'p3' };
const NOTE = 'This browser says the screen is not wide-colour. The odd disc differs only in a way this screen cannot show, so a level passed here is not kept as a best.';

test('on a screen reported as wide-colour, each level passed is kept as the best', async () => {
  const page = await b.open('#colour', { features: WIDE });
  const r = await page.run(w => { w.settle(); const badge = w.text('#gamV'); w.colour.pass(3); return [badge, w.text('#sc-colour'), w.text('#barR'), w.stored(), w.text('#kMsg .gnote'), w.shown('#kMsg .gnote')]; });
  assert.equal(r[0], 'wide colour (P3)'); assert.equal(r[1], 'best: level 3'); assert.match(r[2], /^Level 4 · 5×5/); assert.deepEqual(r[3], { best_g_wide: 3 });
  assert.deepEqual(r.slice(4), ['One disc sits just outside sRGB. Find it.', false], 'the task under the grid is for phones only');
});

test('on a screen not reported as wide-colour the game plays, says nothing is kept, and keeps nothing', async () => {
  const page = await b.open('#colour');
  const r = await page.run(w => {
    w.settle(); const out = { badge: w.text('#gamV'), note: [w.text('#kMsg .gnote'), w.shown('#kMsg .gnote')] };
    w.colour.pass(4); out.after = [w.text('#barR').slice(0, 13), w.text('#sc-colour'), w.stored()];
    w.colour.other().click(); out.miss = w.text('#kMsg');
    w.colour.other().click(); w.colour.other().click(); out.over = w.text('#kMsg');
    return out;
  });
  assert.equal(r.badge, 'standard colour'); assert.deepEqual(r.note, [NOTE, true]);
  assert.deepEqual(r.after, ['Level 5 · 5×5', '', {}]);
  assert.equal(r.miss, 'Not that one.' + NOTE, 'the note stays after a miss');
  assert.equal(r.over, 'Out of tries at level 5. Best: level 0Play again' + NOTE);
});

test('the odd disc really is drawn differently only in wide colour: its sRGB part equals the others', async () => {
  const page = await b.open('#colour', { features: WIDE });
  const r = await page.run(w => {
    w.settle(); const out = [];
    for (let i = 0; i < 12; i++) {
      const odd = w.colour.odd(), base = w.colour.other();
      const p3 = odd.style.background.match(/display-p3 ([\d.]+) ([\d.]+) ([\d.]+)/).slice(1).map(Number);
      // the odd colour seen through an sRGB screen: converted from Display P3 and clipped to what sRGB can hold
      const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4, enc = c => c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      const L = p3.map(lin), M = [[1.2249401, -0.2249404, 0], [-0.0420569, 1.0420571, 0], [-0.0196376, -0.0786361, 1.0982735]];
      const srgb = M.map(r => Math.round(255 * enc(Math.min(1, Math.max(0, r[0] * L[0] + r[1] * L[1] + r[2] * L[2])))));
      const others = getComputedStyle(base).backgroundColor.match(/\d+/g).map(Number);
      const outside = M.some(r => { const v = r[0] * L[0] + r[1] * L[1] + r[2] * L[2]; return v < -1e-4 || v > 1 + 1e-4; });
      out.push({ level: i + 1, clipped: srgb, others, outside });
      w.colour.pass(1);
    }
    return out;
  });
  for (const l of r) { assert.ok(l.outside, `level ${l.level}: the odd disc lies outside sRGB`); assert.deepEqual(l.clipped, l.others, `level ${l.level}`); }
});

test('a game begun without wide colour keeps nothing, even once wide colour appears; a new game does', async () => {
  const page = await b.open('#colour');
  await page.run(w => { w.settle(); w.colour.pass(2); });
  await page.media(WIDE);
  await page.eventually(w => w.text('#gamV') === 'wide colour (P3)');
  const r = await page.run(w => {
    const note = [w.text('#kMsg .gnote'), w.shown('#kMsg .gnote')];
    w.colour.pass(2); const mixed = [w.text('#sc-colour'), w.stored()];
    w.click('#kReset'); w.colour.pass(2); return [note, mixed, [w.text('#sc-colour'), w.stored()]];
  });
  assert.deepEqual(r[0], ['One disc sits just outside sRGB. Find it.', false]);
  assert.deepEqual(r[1], ['', {}], 'levels 3 and 4 passed with wide colour, after levels 1 and 2 passed without');
  assert.deepEqual(r[2], ['best: level 2', { best_g_wide: 2 }]);
});

test('a best does not go down, comes back after a reload, and the earlier version\'s key is not shown', async () => {
  let page = await b.open('#colour', { features: WIDE });
  await page.run(w => { w.settle(); localStorage.setItem('squint:best_g', '12'); w.colour.pass(3); w.click('#kReset'); w.colour.pass(1); });
  page = await b.open('#colour', { keep: true, features: WIDE });
  assert.deepEqual(await page.run(w => { w.settle(); return [w.text('#sc-colour'), w.stored().best_g_wide]; }), ['best: level 3', 3]);
});

test('on a phone the task is shown under the grid, where the folded header no longer shows it', async () => {
  const page = await b.open('#colour', { features: WIDE, width: 390, height: 800 });
  const r = await page.run(w => { w.settle(); const a = [w.shown('#barL .sub'), w.text('#kMsg .gnote'), w.shown('#kMsg .gnote')]; w.colour.other().click(); return [a, w.text('#kMsg'), w.shown('#kMsg .gnote')]; });
  assert.deepEqual(r[0], [false, 'One disc sits just outside sRGB. Find it.', true]);
  assert.equal(r[1], 'Not that one.One disc sits just outside sRGB. Find it.'); assert.ok(r[2]);
});
