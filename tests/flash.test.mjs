// Flash: a best run means something only with its exposure, its language, and every question answered.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());

test('a word is on screen for the number of frames asked, at each setting tried', async () => {
  const page = await b.open('#flash');
  const got = await page.run(w => { w.settle(); return [1, 2, 8, 20].map(n => { w.slide('#xSl', n); const seen = w.flash.show(); w.flash.answer(true); return [n, seen]; }); });
  assert.deepEqual(got, [[1, 1], [2, 2], [8, 8], [20, 20]]);
});

test('in a run, asking for the next word while a question is open is a wrong answer and ends the run', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); w.click('#xCont'); w.flash.run(2);            // two right, a third question open
    const word = w.flash.word(); w.key(' ', 'Space');
    return { word, msg: w.text('#xMsg'), bar: w.text('#barR'), button: w.text('#xCont'), answerShown: w.text('#xOpts .opt.good').slice(1), stored: w.stored() };
  });
  assert.equal(r.msg, `No answer given. It was “${r.word}”. Run over at 2 in a row.`);
  assert.match(r.bar, /Right 2 ?Wrong 1/);
  assert.equal(r.button, 'Streak run'); assert.equal(r.answerShown, r.word);
  assert.deepEqual(r.stored, { best_x_en_easy: 2 }, 'the two right answers stand; the skipped one adds nothing');
});

test('the same holds for the button, and outside a run', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); const out = {};
    w.click('#xCont'); w.flash.run(0); w.click('#xGo'); out.button = [w.text('#xMsg'), w.text('#xCont')];
    w.click('#xGo'); w.until(() => w.flash.asked()); const word = w.flash.word(); w.key(' ', 'Space'); out.single = [w.text('#xMsg'), w.text('#barR'), word];
    w.frames(120); out.noNewWordByItself = !w.flash.asked() && !w.flash.up();
    return out;
  });
  assert.match(r.button[0], /^No answer given\. It was “\w+”\. Run over at 0 in a row\.$/);
  assert.equal(r.button[1], 'Streak run');
  assert.equal(r.single[0], `No answer given. It was “${r.single[2]}”.`);
  assert.match(r.single[1], /Right 0 ?Wrong 2/);
  assert.ok(r.noNewWordByItself);
});

test('the exposure cannot be changed during a run, and can again after it', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); const s = w.$('#xSl'), out = { before: s.disabled };
    w.click('#xCont'); out.during = s.disabled;
    s.disabled = false; s.value = 1; s.dispatchEvent(new Event('input', { bubbles: true })); // a change that gets past the lock is undone
    out.forced = [s.value, w.text('#xFrV')];
    w.flash.run(0); out.frames = (() => { w.flash.answer(true); w.until(() => !w.flash.asked()); return w.flash.show(() => {}); })();
    w.flash.answer(false); out.after = s.disabled;
    return out;
  });
  assert.deepEqual(r, { before: false, during: true, forced: ['8', '133 ms · 8 frames'], frames: 8, after: false });
});

test('a best run is kept under the exposure band it was made in', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); const out = {};
    w.click('#xCont'); w.flash.run(3); w.flash.answer(false);                    // 8 frames at 60 Hz = 133 ms: Easy
    out.easy = [w.text('#sc-flash'), w.text('#barR')];
    w.slide('#xSl', 2); out.barAtHard = w.text('#barR');                          // 33 ms: Hard, where no run was made yet
    w.click('#xCont'); w.flash.run(1); w.flash.answer(false);
    out.hard = [w.text('#sc-flash'), w.text('#barR')];
    w.slide('#xSl', 5); out.steady = [w.text('#xBadge'), w.text('#barR')];      // 83 ms: Steady
    w.slide('#xSl', 1); out.blink = [w.text('#xBadge'), w.text('#barR')];       // 17 ms: One blink
    out.stored = w.stored(); return out;
  });
  assert.equal(r.easy[0], 'best run: 3 · Easy'); assert.match(r.easy[1], /Best run · Easy 3$/);
  assert.match(r.barAtHard, /Best run · Hard 0$/);
  assert.equal(r.hard[0], 'best run: 1 · Hard', 'the rail shows the hardest band a run was made in'); assert.match(r.hard[1], /Best run · Hard 1$/);
  assert.equal(r.steady[0], 'Steady'); assert.match(r.steady[1], /Best run · Steady 0$/);
  assert.equal(r.blink[0], 'One blink'); assert.match(r.blink[1], /Best run · One blink 0$/);
  assert.deepEqual(r.stored, { best_x_en_easy: 3, best_x_en_hard: 1 });
});

test('a shorter run does not replace a longer one, and the bests come back after a reload', async () => {
  let page = await b.open('#flash');
  await page.run(w => { w.settle(); w.click('#xCont'); w.flash.run(4); w.flash.answer(false); w.click('#xCont'); w.flash.run(2); w.flash.answer(false); });
  page = await b.open('#flash', { keep: true });
  const r = await page.run(w => { w.settle(); return [w.text('#sc-flash'), w.text('#barR'), w.stored()]; });
  assert.equal(r[0], 'best run: 4 · Easy'); assert.match(r[1], /Best run · Easy 4$/); assert.deepEqual(r[2], { best_x_en_easy: 4 });
});

test('a run belongs to one language: switching ends it, and each language keeps its own bests', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); const out = {};
    w.click('#xCont'); w.flash.run(2);                    // a question is open, in English
    w.click('#lang'); out.afterSwitch = [w.text('#xCont'), w.flash.asked(), w.text('#sc-flash'), w.$('#xSl').disabled];
    w.frames(200); out.nothingStartsByItself = !w.flash.asked() && !w.flash.up();
    w.click('#xCont'); w.flash.run(1); out.word = w.flash.word(); w.flash.answer(false);
    out.zh = w.text('#sc-flash'); w.click('#lang'); out.en = w.text('#sc-flash'); out.stored = w.stored(); return out;
  });
  assert.deepEqual(r.afterSwitch, ['連對挑戰', false, '', false]);
  assert.ok(r.nothingStartsByItself);
  assert.match(r.word, /^\p{Script=Han}{4}$/u);
  assert.equal(r.zh, '最佳連對：1・輕鬆'); assert.equal(r.en, 'best run: 2 · Easy');
  assert.deepEqual(r.stored, { best_x_en_easy: 2, best_x_zh_easy: 1, lang: 'en' });
});

test('a word that stayed up longer than asked is not counted, and a run goes on with another word', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    w.settle(); w.slide('#xSl', 1); const out = {};
    out.single = [w.flash.show(undefined, 1), w.text('#xMsg'), w.flash.asked(), w.text('#barR')];   // its one frame arrives a frame late
    w.click('#xCont'); out.inRun = [w.flash.show(() => {}, 1), w.text('#xMsg'), w.flash.asked(), w.text('#xCont')];
    w.until(() => w.flash.asked()); w.flash.answer(true); out.next = [w.text('#xMsg'), w.stored()];
    return out;
  });
  assert.deepEqual(r.single, [1, 'That word stayed up for 33 ms, longer than asked. Not counted.', false, 'Right 0Wrong 0Best run · One blink 0']);
  assert.deepEqual(r.inRun, [1, 'That word stayed up for 33 ms, longer than asked. Not counted.', false, 'End run']);
  assert.deepEqual(r.next, ['Correct. Run 1', { best_x_en_hell: 1 }]);
});

test('frame times rounded to a millisecond do not make an exposure look too long, at 60, 120, 144 and 240 Hz', async () => {
  for (const hz of [60, 120, 144, 240]) {
    const page = await b.open('#flash');
    const r = await page.run((w, hz) => {
      w.gap = 1000 / hz; w.precision = 1; w.frames(150); let asked = 0;
      for (const n of [1, 2, 3]) for (let i = 0; i < 20; i++) { w.slide('#xSl', n); w.flash.show(); if (w.flash.asked()) { asked++; w.flash.answer(true); } w.frames(3); }
      return asked;
    }, hz);
    assert.equal(r, 60, `${hz} Hz`);
  }
});

test('the bands hold at a rate where a setting falls exactly on a border (3 frames at 100 Hz are 30 ms: Hard)', async () => {
  const page = await b.open('#flash');
  const r = await page.run(w => {
    const seen = new Set();
    for (const gap of [10, 10.004, 9.996]) { w.gap = gap; w.frames(150); w.slide('#xSl', 3); w.frames(40); seen.add(w.text('#xBadge')); }
    return [...seen];
  });
  assert.deepEqual(r, ['Hard']);
});

test('a number left by the earlier version under its one key is not shown as a best', async () => {
  let page = await b.open('#flash');
  await page.run(() => { localStorage.setItem('squint:best_x', '41'); });
  page = await b.open('#flash', { keep: true });
  const r = await page.run(w => { w.settle(); return [w.text('#sc-flash'), w.text('#barR')]; });
  assert.equal(r[0], ''); assert.match(r[1], /Best run · Easy 0$/);
});
