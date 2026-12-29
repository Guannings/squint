// Reflex: the record is the best median of five starts in a row with no jump start.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());

test('four starts set no record; the fifth sets the median of the five', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const out = { empty: w.text('#rHist') };
    out.four = [180, 220, 200, 260].map(ms => w.reflex.start(ms)); out.railAfterFour = w.text('#sc-reflex'); out.storedAfterFour = w.stored();
    out.fifth = w.reflex.start(210); out.hist = w.text('#rHist'); out.rail = w.text('#sc-reflex'); out.stored = w.stored();
    return out;
  });
  assert.equal(r.empty, 'Your times will line up here. The record is the best median of five starts in a row with no jump start.');
  assert.deepEqual(r.four, ['180msClick for start 2. 4 more for a set of five.Space works too', '220msClick for start 3. 3 more for a set of five.Space works too',
    '200msClick for start 4. 2 more for a set of five.Space works too', '260msClick for start 5. 1 more for a set of five.Space works too']);
  assert.equal(r.railAfterFour, ''); assert.deepEqual(r.storedAfterFour, {});
  assert.equal(r.fifth, '210msLast five starts: median 210 ms. Click for another.Space works too');
  assert.equal(r.hist, '#1180#2220#3200#4260#5210Median of 5 210 msRange 180–260 ms');
  assert.equal(r.rail, 'best median: 210 ms'); assert.deepEqual(r.stored, { best_r5: 210 });
});

test('one very fast start does not become the record, and one slow start does not move it far', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => { w.settle(); [240, 250, 101, 260, 255].forEach(ms => w.reflex.start(ms)); const a = w.stored(); w.reflex.start(1400); return [a, w.stored(), w.text('#rHist')]; });
  assert.deepEqual(r[0], { best_r5: 250 });
  assert.deepEqual(r[1], { best_r5: 250 }, 'the five are now 250, 101, 260, 255, 1400: median 255, not better');
  assert.match(r[2], /Median of 6 253 msRange 101–1400 ms$/);
});

test('a later set of five with a lower median replaces the record; a higher one does not', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); [300, 310, 320, 330, 340].forEach(ms => w.reflex.start(ms)); const first = w.stored().best_r5;
    [200, 210, 220].forEach(ms => w.reflex.start(ms)); const mixed = w.stored().best_r5;      // 330, 340, 200, 210, 220: median 220
    [400, 410, 420, 430, 440].forEach(ms => w.reflex.start(ms)); return [first, mixed, w.stored().best_r5, w.text('#sc-reflex')];
  });
  assert.deepEqual(r, [320, 220, 220, 'best median: 220 ms']);
});

test('a jump start starts the set of five over', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const out = {};
    [250, 250, 250, 250].forEach(ms => w.reflex.start(ms));
    out.jump = w.reflex.jump();
    out.next = w.reflex.start(120); out.stored1 = w.stored();                    // would have been the fifth
    [120, 120, 120].forEach(ms => w.reflex.start(ms)); out.stored4 = w.stored(); // four since the jump start
    out.fifth = w.reflex.start(120); out.stored5 = w.stored();
    return out;
  });
  assert.equal(r.jump, 'Jump startClick to line up again. The set of five starts over.');
  assert.equal(r.next, '120msClick for start 6. 4 more for a set of five.Space works too');
  assert.deepEqual(r.stored1, {}); assert.deepEqual(r.stored4, {});
  assert.equal(r.fifth, '120msLast five starts: median 120 ms. Click for another.Space works too');
  assert.deepEqual(r.stored5, { best_r5: 120 });
});

test('pressing early every time leaves no record: a press under 100 ms after lights out is a jump start too', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const seen = [];
    for (let i = 0; i < 12; i++) { w.reflex.lightsOut(); w.pass(i % 2 ? 99 : 30); w.press('#rArea'); seen.push(w.text('#rText').slice(0, 10)); w.press('#rArea'); w.until(() => w.$('#rArea').classList.contains('go')); w.pass(100); w.press('#rArea'); }
    return [new Set(seen).size, seen[0], w.stored(), w.text('#sc-reflex')];
  });
  assert.deepEqual(r, [1, 'Jump start', {}, ''], 'twelve starts at exactly 100 ms, each after a jump start, never make five in a row');
});

test('Reset clears the session and the count toward five, and keeps the record', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); [250, 250, 250, 250, 250].forEach(ms => w.reflex.start(ms)); [150, 150, 150, 150].forEach(ms => w.reflex.start(ms));
    w.click('#rReset'); const hist = w.text('#rHist'); const one = w.reflex.start(150); return [hist, one, w.stored()];
  });
  assert.match(r[0], /^Your times will line up here/);
  assert.equal(r[1], '150msClick for start 2. 4 more for a set of five.Space works too');
  assert.deepEqual(r[2], { best_r5: 150 }, 'the five before the reset were 250, 150, 150, 150, 150');
});

test('a number left by the earlier version (the single fastest start) is not shown as the record', async () => {
  let page = await b.open('#reflex');
  await page.run(() => { localStorage.setItem('squint:best_r', '104'); });
  page = await b.open('#reflex', { keep: true });
  assert.equal(await page.run(w => { w.settle(); return w.text('#sc-reflex'); }), '');
});

test('the Space key starts and stops a round like a click, and the 中文 texts carry the same rule', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); w.click('#lang'); const none = w.text('#rHist');
    w.key(' ', 'Space'); w.until(() => w.$('#rArea').classList.contains('go')); w.pass(222); w.key(' ', 'Space');
    return [none, w.text('#rText')];
  });
  assert.equal(r[0], '成績會排在這裡。紀錄取連續五次起跑（中間沒有偷跑）的中位數，越低越好。');
  assert.equal(r[1], '222ms點一下進行第 2 次。 再 4 次就湊滿五次。也可以按空白鍵');
});
