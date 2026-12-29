// Motion: two lanes of the same text, one of them redrawn on fewer frames.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());

// How often each lane's text moved over `n` frames.
const moves = (w, n) => {
  const at = () => [w.$('#mTrA').style.transform, w.$('#mTrB').style.transform]; let last = at(), a = 0, c = 0;
  for (let i = 0; i < n; i++) { w.frame(); const now = at(); if (now[0] !== last[0]) a++; if (now[1] !== last[1]) c++; last = now; }
  return [a, c];
};

test('the second lane is redrawn on every 2nd or 4th frame, and its tag says the rate that stands for', async () => {
  const page = await b.open('#motion');
  const r = await page.run((w, moves) => {
    w.settle(); const out = { off: [eval(moves)(w, 120), w.shown('#mB')] };
    w.click('#mDiv [data-div="2"]'); w.frames(40); out.half = [eval(moves)(w, 120), w.text('#mTagA'), w.text('#mTagB')];
    w.click('#mDiv [data-div="4"]'); w.frames(40); out.quarter = [eval(moves)(w, 120), w.text('#mTagB')];
    w.click('#mSpeed [data-speed="1600"]'); w.frames(40); out.fling = w.text('#mTagA');
    return out;
  }, `(${moves})`);
  assert.deepEqual(r.off, [[120, 0], false]);
  assert.deepEqual(r.half, [[120, 60], '60 Hz · 8.0 px a frame', '30 Hz · 16.0 px a frame']);
  assert.deepEqual(r.quarter, [[120, 30], '15 Hz · 32.0 px a frame']);
  assert.equal(r.fling, '60 Hz · 26.7 px a frame');
});

test('the text scrolls as soon as the tab opens, and Pause stops it', async () => {
  const page = await b.open('#motion');
  const r = await page.run((w, moves) => { w.settle(); const a = eval(moves)(w, 30)[0]; w.click('#mPause'); const c = eval(moves)(w, 30)[0]; return [a, c, w.text('#mPause')]; }, `(${moves})`);
  assert.deepEqual(r, [30, 0, 'Resume']);
});

test('on a device that asks for less motion it waits for Resume, and says why', async () => {
  const page = await b.open('#motion', { features: { 'prefers-reduced-motion': 'reduce' } });
  const r = await page.run((w, moves) => {
    w.settle(); const out = { still: eval(moves)(w, 60)[0], button: w.text('#mPause'), note: w.text('#mNote') };
    w.click('#mPause'); out.after = [eval(moves)(w, 60)[0], w.text('#mPause'), w.text('#mNote') !== out.note]; return out;
  }, `(${moves})`);
  assert.equal(r.still, 0); assert.equal(r.button, 'Resume'); assert.equal(r.note, 'Paused, because this device asks for less motion. Resume starts it.');
  assert.deepEqual(r.after, [60, 'Pause', true]);
});
