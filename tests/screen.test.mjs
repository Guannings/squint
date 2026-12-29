// "This screen": the refresh rate read from the frames the browser delivers.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());
const RATES = [50, 60, 75, 90, 100, 120, 144, 165, 240, 360, 480];

test('reads the true rate when the browser rounds frame times to 1 ms, to 0.1 ms, or not at all', async () => {
  for (const precision of [1, 0.1, 0]) {
    const page = await b.open('#motion');
    const got = await page.run((w, precision, RATES) => RATES.map(hz => { w.precision = precision; w.gap = 1000 / hz; w.frames(Math.ceil(2.2 * hz)); return w.text('#hzV'); }), precision, RATES); // two seconds at each rate: the reading covers the last one
    assert.deepEqual(got, RATES.map(hz => hz + ' Hz'), `frame times rounded to ${precision || 'nothing'}`);
  }
});

test('for the record: the median of the gaps over 2 ms, which the readout used before, reads 125 Hz at 120 with 1 ms rounding', () => {
  const got = RATES.map(hz => {                                   // the same frames, read the earlier way
    const gaps = []; let prev = null;
    for (let i = 0; i < 91; i++) { const t = Math.round(5000 + i * 1000 / hz); if (prev !== null && t - prev > 2) gaps.push(t - prev); prev = t; }
    gaps.sort((a, b) => a - b); return Math.round(1000 / gaps[gaps.length >> 1]);
  });
  assert.deepEqual(got, [50, 59, 77, 91, 100, 125, 143, 167, 250, 333, 333]);
});

test('the lane tags and the Flash exposure label use the same reading', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.precision = 1; w.gap = 1000 / 120; w.frames(400); w.click('#mDiv [data-div="2"]'); w.frames(40);
    const lanes = [w.text('#mTagA'), w.text('#mTagB')]; w.click('.tab[data-tab="flash"]'); w.frames(40); w.slide('#xSl', 1); const one = w.text('#xFrV'); w.slide('#xSl', 6);
    return [lanes, one, w.text('#xFrV')];
  });
  assert.deepEqual(r, [['120 Hz · 4.0 px a frame', '60 Hz · 8.0 px a frame'], '8.3 ms · 1 frame', '50 ms · 6 frames']);
});

test('late frames do not change the rate, and are reported as dropped frames', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.gap = 1000 / 120; w.frames(300); const steady = [w.text('#hzV'), w.shown('#hzW')];
    for (let i = 0; i < 300; i++) w.frame(i % 4 === 3 ? 3 * w.gap : w.gap);       // every fourth frame arrives two frames late
    return [steady, w.text('#hzV'), w.shown('#hzW'), w.text('#hzW')];
  });
  assert.deepEqual(r[0], ['120 Hz', false]); assert.equal(r[1], '120 Hz'); assert.ok(r[2]);
  assert.match(r[3], /^dropping frames: (79|80|81) fps$/, 'four frames in the time of six: 80 a second');
});

test('before enough frames have been seen it shows no number, and the heading says whose figures these are', async () => {
  const page = await b.open('');
  const r = await page.run(w => { const a = w.text('#hzV'); w.frames(5); const c = w.text('#hzV'); w.frames(40); return [a, c, w.text('#hzV'), w.text('.scr-h')]; });
  assert.deepEqual(r, ['-- Hz', '-- Hz', '60 Hz', 'This screen, as the browser reports it']);
});
