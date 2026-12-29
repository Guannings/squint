// Reflex: the record is the best median of ten starts in a row with no jump start.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());

test('nine starts set no record; the tenth sets the median of the ten', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const out = { empty: w.text('#rHist') };
    out.nine = [180, 220, 200, 260, 210, 230, 190, 250, 240].map(ms => w.reflex.start(ms)); out.railAfterNine = w.text('#sc-reflex'); out.storedAfterNine = w.stored();
    out.tenth = w.reflex.start(205); out.hist = w.text('#rHist'); out.rail = w.text('#sc-reflex'); out.stored = w.stored();
    return out;
  });
  assert.equal(r.empty, 'Your times will line up here. The record is the best median of 10 starts in a row with no jump start.');
  assert.deepEqual(r.nine.slice(0, 2), ['180msClick for start 2. 9 more for a set of 10.Space works too', '220msClick for start 3. 8 more for a set of 10.Space works too']);
  assert.equal(r.nine[8], '240msClick for start 10. 1 more for a set of 10.Space works too');
  assert.equal(r.railAfterNine, ''); assert.deepEqual(r.storedAfterNine, {});
  assert.equal(r.tenth, '205msLast 10 starts: median 215 ms. Click for another.Space works too', 'the two in the middle are 210 and 220');
  assert.equal(r.hist, '#5210#6230#7190#8250#9240#10205Median of 10 215 msRange 180–260 ms');
  assert.equal(r.rail, 'best median: 215 ms'); assert.deepEqual(r.stored, { best_r10: 215 });
});

test('one very fast start does not become the record, and one slow start does not move it far', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => { w.settle(); [240, 250, 101, 260, 255, 245, 252, 248, 258, 242].forEach(ms => w.reflex.start(ms)); const a = w.stored(); w.reflex.start(1400); return [a, w.stored(), w.text('#rHist')]; });
  assert.deepEqual(r[0], { best_r10: 249 });
  assert.deepEqual(r[1], { best_r10: 249 }, 'the ten are now 250, 101, 260, 255, 245, 252, 248, 258, 242, 1400: median 251, not better');
  assert.match(r[2], /Median of 11 250 msRange 101–1400 ms$/);
});

test('a later set of ten with a lower median replaces the record; a higher one does not', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); [300, 310, 320, 330, 340, 350, 360, 370, 380, 390].forEach(ms => w.reflex.start(ms)); const first = w.stored().best_r10;
    [200, 210, 220, 230].forEach(ms => w.reflex.start(ms)); const four = w.stored().best_r10;       // 340 … 390 and four fast ones: the two in the middle are still 340 and 350
    w.reflex.start(240); const five = w.stored().best_r10;                                          // 350 … 390 and five fast ones: now 240 and 350
    [400, 410, 420, 430, 440, 450, 460, 470, 480, 490].forEach(ms => w.reflex.start(ms)); return [first, four, five, w.stored().best_r10, w.text('#sc-reflex')];
  });
  assert.deepEqual(r, [345, 345, 295, 295, 'best median: 295 ms']);
});

test('a jump start starts the set of ten over', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const out = {};
    for (let i = 0; i < 9; i++) w.reflex.start(250);
    out.jump = w.reflex.jump();
    out.next = w.reflex.start(120); out.stored1 = w.stored();                              // would have been the tenth
    for (let i = 0; i < 8; i++) w.reflex.start(120); out.stored9 = w.stored();           // nine since the jump start
    out.tenth = w.reflex.start(120); out.stored10 = w.stored();
    return out;
  });
  assert.equal(r.jump, 'Jump startClick to line up again. The set of 10 starts over.');
  assert.equal(r.next, '120msClick for start 11. 9 more for a set of 10.Space works too');
  assert.deepEqual(r.stored1, {}); assert.deepEqual(r.stored9, {});
  assert.equal(r.tenth, '120msLast 10 starts: median 120 ms. Click for another.Space works too');
  assert.deepEqual(r.stored10, { best_r10: 120 });
});

test('pressing early every time leaves no record: a press under 100 ms after lights out is a jump start too', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); const seen = [];
    for (let i = 0; i < 24; i++) { w.reflex.lightsOut(); w.pass(i % 2 ? 99 : 30); w.press('#rArea'); seen.push(w.text('#rText').slice(0, 10)); w.press('#rArea'); w.until(() => w.$('#rArea').classList.contains('go')); w.pass(100); w.press('#rArea'); }
    return [new Set(seen).size, seen[0], w.stored(), w.text('#sc-reflex'), w.text('#rHist')];
  });
  assert.deepEqual(r.slice(0, 4), [1, 'Jump start', {}, ''], 'twenty-four starts at exactly 100 ms, each after a jump start, never make ten in a row');
  assert.match(r[4], /Median of 24 100 msRange 100–100 ms$/);
});

test('Reset clears the session and the count toward ten, and keeps the record', async () => {
  const page = await b.open('#reflex');
  const r = await page.run(w => {
    w.settle(); for (let i = 0; i < 10; i++) w.reflex.start(250); const slow = w.stored().best_r10; for (let i = 0; i < 9; i++) w.reflex.start(150);
    w.click('#rReset'); const hist = w.text('#rHist'); const one = w.reflex.start(150); return [slow, hist, one, w.stored()];
  });
  assert.equal(r[0], 250); assert.match(r[1], /^Your times will line up here/);
  assert.equal(r[2], '150msClick for start 2. 9 more for a set of 10.Space works too');
  assert.deepEqual(r[3], { best_r10: 150 }, 'the ten before the reset were 250 once and 150 nine times');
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
    w.key(' ', 'Space'); w.until(() => w.$('#rArea').classList.contains('go')); w.pass(222); w.key(' ', 'Space'); const one = w.text('#rText');
    return [none, one, w.reflex.jump()];
  });
  assert.equal(r[0], '成績會排在這裡。紀錄取連續 10 次起跑（中間沒有偷跑）的中位數，越低越好。');
  assert.equal(r[1], '222ms點一下進行第 2 次。 再 9 次就湊滿 10 次。也可以按空白鍵');
  assert.equal(r[2], '偷跑點一下重新排位。10 次要重新算起。');
});
