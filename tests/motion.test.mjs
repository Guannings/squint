// Motion: two lanes of the same text, one of them redrawn on fewer frames.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './browser.mjs';

let b; before(async () => { b = await browser(); }); after(() => b?.close());

test('the second lane is redrawn on every 2nd or 4th frame, and its tag says the rate that stands for', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.settle(); const out = { off: [w.motion.moves(120), w.shown('#mB')] };
    w.click('#mDiv [data-div="2"]'); w.frames(40); out.half = [w.motion.moves(120), w.text('#mTagA'), w.text('#mTagB')];
    w.click('#mDiv [data-div="4"]'); w.frames(40); out.quarter = [w.motion.moves(120), w.text('#mTagB')];
    w.click('#mSpeed [data-speed="1600"]'); w.frames(40); out.fling = w.text('#mTagA');
    return out;
  });
  assert.deepEqual(r.off, [[120, 0], false]);
  assert.deepEqual(r.half, [[120, 60], '60 Hz · 8.0 px a frame', '30 Hz · 16.0 px a frame']);
  assert.deepEqual(r.quarter, [[120, 30], '15 Hz · 32.0 px a frame']);
  assert.equal(r.fling, '60 Hz · 26.7 px a frame');
});

test('the text scrolls as soon as the tab opens, and Pause stops it', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => { w.settle(); const a = w.motion.moves(30)[0]; w.click('#mPause'); const c = w.motion.moves(30)[0]; return [a, c, w.text('#mPause')]; });
  assert.deepEqual(r, [30, 0, 'Resume']);
});

test('on a device that asks for less motion it waits for Resume, and says why', async () => {
  const page = await b.open('#motion', { features: { 'prefers-reduced-motion': 'reduce' } });
  const r = await page.run(w => {
    w.settle(); const out = { still: w.motion.moves(60)[0], button: w.text('#mPause'), note: w.text('#mNote') };
    w.click('#mPause'); out.after = [w.motion.moves(60)[0], w.text('#mPause'), w.text('#mNote') !== out.note]; return out;
  });
  assert.equal(r.still, 0); assert.equal(r.button, 'Resume'); assert.equal(r.note, 'Paused, because this device asks for less motion. Resume starts it.');
  assert.deepEqual(r.after, [60, 'Pause', true]);
});

/* ---------- the blind test ---------- */

// The chance of k or more right out of 16 by coin flips, in whole numbers.
const tail = k => { let c = 1n, sum = 0n; for (let i = 0n; i <= 16n; i++) { if (i >= BigInt(k)) sum += c; c = c * (16n - i) / (i + 1n); } return Number(sum) / 65536; };

test('blind test: a perfect eye gets 16 of 16, and the page says how rarely guessing does', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => { w.settle(); w.click('#mDiv [data-div="2"]'); const said = w.motion.play(); w.frames(40); return { said, rail: w.text('#sc-motion'), stored: w.stored(), tags: [w.text('#mTagA'), w.text('#mTagB')], controls: [w.shown('#mCtl'), w.shown('#mAsk')], moves: w.motion.moves(40) }; });
  assert.equal(r.said, '16 of 16 right: 60 Hz against 30 Hz, Scroll. Guessing alone gets 16 or more about 1 time in 65,536.');
  assert.equal(r.rail, 'blind test: 16/16'); assert.deepEqual(r.stored, { m_last: { k: 16, n: 16, hz: 60, div: 2, speed: 480 } });
  assert.deepEqual(r.tags, ['60 Hz · 8.0 px a frame', '30 Hz · 16.0 px a frame'], 'the labels are back'); assert.deepEqual(r.controls, [true, false]);
  assert.deepEqual(r.moves, [40, 20], 'and lane B is the held-back one again');
});

test('blind test: the count and the odds, for scores from none to all', async () => {
  const want = { 16: 'about 1 time in 65,536', 13: 'about 1 time in 94', 12: 'about 1 time in 26', 11: 'about 11 times in 100', 8: 'about 60 times in 100', 5: 'about 96 times in 100', 4: 'about 99 times in 100', 0: 'every time' };
  assert.deepEqual([tail(13), tail(12)].map(p => Math.round(1 / p)), [94, 26]); assert.equal(Math.round(tail(8) * 100), 60); assert.equal(tail(0), 1);
  const page = await b.open('#motion');
  const got = await page.run((w, ks) => { w.settle(); return ks.map(k => [k, w.motion.play(i => i < k), w.stored().m_last.k]); }, Object.keys(want).map(Number));
  for (const [k, said, kept] of got) {
    const low = tail(16 - k) < 0.05; // as far below half as guessing rarely gets
    assert.equal(said, `${k} of 16 right: 60 Hz against 30 Hz, Scroll. Guessing alone gets ${k} or more ${want[k]}.` + (low ? ' You took the other lane nearly every time: you do see a difference, and took the choppier lane for the smoother one.' : ''));
    assert.equal(kept, k); assert.equal(low, k <= 4);
  }
});

test('blind test: nothing on the page says which lane is held back, and the two lanes are built alike', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.settle(); w.click('#mBlind'); const out = { rounds: [] };
    for (let i = 0; i < 16; i++) {
      w.until(() => w.motion.asking()); const held = w.motion.held();
      const A = w.$('#mA'), B = w.$('#mB'), box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
      out.rounds.push({ held, tags: w.text('#mTagA') + w.text('#mTagB'), sameText: w.$('#mTrA').textContent === w.$('#mTrB').textContent, sameSize: String(box(A)) === String(box(B)),
        sameLook: ['color', 'fontSize', 'fontWeight', 'opacity', 'filter', 'willChange'].every(k => getComputedStyle(w.$('#mTrA'))[k] === getComputedStyle(w.$('#mTrB'))[k]),
        words: [w.text('#mNote'), w.text('#mQ'), w.text('#barR'), w.all('#mAsk button').map(x => x.textContent).join('|')].join(' ~ '), controls: w.shown('#mCtl') });
      w.click('#mAsk [data-lane="A"]');
    }
    return out;
  });
  assert.equal(new Set(r.rounds.map(x => x.held)).size, 2, 'both lanes took a turn at being held back');
  for (const x of r.rounds) { assert.equal(x.tags, 'AB'); assert.ok(x.sameText && x.sameSize && x.sameLook); assert.equal(x.controls, false); }
  const byHeld = l => new Set(r.rounds.filter(x => x.held === l).map(x => x.words.replace(/Round \d+( of |\/)16/g, 'Round n').replace(/Right \d+/, 'Right n')));
  assert.deepEqual([...byHeld('A')], [...byHeld('B')], 'the words on the page are the same whichever lane it is');
});

test('blind test: which lane is held back is a fair coin flip, round after round', async () => {
  const page = await b.open('#motion', { seed: 2026 });
  const seen = await page.run(w => { w.settle(); const seen = []; for (let t = 0; t < 25; t++) w.motion.play(() => true, seen); return seen.join(''); });
  const a = [...seen].filter(c => c === 'A').length, switches = [...seen].filter((c, i) => i && c !== seen[i - 1]).length;
  assert.equal(seen.length, 400); assert.ok(a >= 170 && a <= 230, `A was held back in ${a} of 400 rounds`); assert.ok(switches >= 170 && switches <= 230, `${switches} changes from one round to the next`);
});

test('blind test: the text is hidden before every round, answers wait for the round, and each lane\'s text stands somewhere else', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.settle(); const hidden = () => getComputedStyle(w.$('#mTrA')).visibility === 'hidden' && getComputedStyle(w.$('#mTrB')).visibility === 'hidden', out = {};
    const y = s => +w.$(s).style.transform.match(/, (-?[\d.]+)px/)[1];
    w.click('#mBlind'); out.atStart = [hidden(), w.motion.asking(), w.text('#mQ')];
    w.key('a'); w.frames(10); out.earlyKey = w.text('#barR');
    w.until(() => w.motion.asking()); out.round1 = [hidden(), w.text('#barR')];
    w.frames(8); out.apart = Math.abs(y('#mTrA') - y('#mTrB')) > 1;       // on a frame where both lanes have just been placed
    w.key('b'); out.afterKey = [hidden(), w.motion.asking(), /^(Right|Wrong)\.$/.test(w.text('#mQ')), w.text('#barR').slice(0, 10)];
    w.key('a'); w.key('b'); w.frames(5); out.keysInGap = w.text('#barR').slice(0, 10);
    return out;
  });
  assert.deepEqual(r.atStart, [true, false, 'Round 1 of 16: which lane is smoother?']); assert.equal(r.earlyKey, 'Round 1/16Right 0');
  assert.deepEqual(r.round1, [false, 'Round 1/16Right 0']); assert.ok(r.apart);
  assert.deepEqual(r.afterKey, [true, false, true, 'Round 2/16']); assert.equal(r.keysInGap, 'Round 2/16');
});

test('blind test: when a round begins, neither lane is seen to jump to its new place', async () => {
  const page = await b.open('#motion', { seed: 5 });
  const r = await page.run(w => {
    w.settle(); w.click('#mDiv [data-div="4"]'); w.click('#mBlind');
    const h = w.$('#mTrA').firstElementChild.offsetHeight, steps = { A: 0, B: 0 }, held = [], phases = new Set();
    const at = () => ['#mTrA', '#mTrB'].map(s => -w.$(s).style.transform.match(/, (-?[\d.]+)px/)[1]);
    for (let i = 0; i < 16; i++) {
      w.until(() => w.motion.asking()); let last = at(), firstMove = 0;        // the places the text is first seen at
      for (let f = 1; f <= 12; f++) {
        w.frame(); const now = at(), moved = ['A', 'B'].map((l, j) => ((now[j] - last[j]) % h + h) % h);
        steps.A = Math.max(steps.A, moved[0]); steps.B = Math.max(steps.B, moved[1]); if (!firstMove && Math.min(...moved) > 0) firstMove = f; last = now;
      }
      phases.add(firstMove); held.push(w.motion.held());
      w.frames(i % 4);                                                          // so that rounds begin at every point of the held-back lane's four-frame turn
      w.click('#mAsk [data-lane="A"]');
    }
    return { steps, both: new Set(held).size, phases: [...phases].sort(), h };
  });
  assert.equal(r.both, 2); assert.ok(r.h > 600);
  assert.deepEqual(r.phases, [1, 2, 3, 4], 'rounds began one, two, three and four frames before the held-back lane\'s next turn');
  assert.ok(r.steps.A <= 33 && r.steps.B <= 33, `the largest move between two frames was ${r.steps.A} px in lane A and ${r.steps.B} px in lane B; a lane held back to a quarter of the rate moves 32 px at a time at this speed`);
});

test('blind test: it runs at the speed and comparison chosen before it, which cannot be changed during it', async () => {
  const page = await b.open('#motion');
  const r = await page.run(w => {
    w.settle(); w.click('#mSpeed [data-speed="1600"]'); w.click('#mDiv [data-div="4"]'); const out = {};
    w.click('#mBlind'); w.until(() => w.motion.asking()); out.moves = w.motion.moves(40).sort((x, y) => x - y);
    w.click('#mSpeed [data-speed="240"]'); w.click('#mDiv [data-div="2"]'); w.click('#mPause'); out.stillMoving = w.motion.moves(40).sort((x, y) => x - y);
    w.click('#mEnd'); out.said = w.motion.play(); out.stored = w.stored().m_last;
    w.click('#mSpeed [data-speed="480"]'); out.goneWithSpeed = !w.shown('#mMsg'); w.motion.play(); out.backAgain = w.shown('#mMsg');   // a result is put away when what it was measured at changes
    w.click('#mDiv [data-div="0"]'); out.resultGone = !w.shown('#mMsg'); w.click('#mBlind'); w.until(() => w.motion.asking()); out.fromOff = [w.shown('#mB'), w.motion.moves(40).sort((x, y) => x - y)];
    return out;
  });
  assert.deepEqual(r.moves, [10, 40]); assert.deepEqual(r.stillMoving, [10, 40]);
  assert.equal(r.said, '16 of 16 right: 60 Hz against 15 Hz, Fling. Guessing alone gets 16 or more about 1 time in 65,536.');
  assert.deepEqual(r.stored, { k: 16, n: 16, hz: 60, div: 4, speed: 1600 });
  assert.ok(r.goneWithSpeed && r.backAgain && r.resultGone); assert.deepEqual(r.fromOff, [true, [20, 40]], 'with the comparison off, the test sets the half rate against the full one');
});

test('blind test: ending it early or leaving the tab keeps nothing; a finished one comes back on the rail after a reload', async () => {
  let page = await b.open('#motion');
  const r = await page.run(w => {
    w.settle(); const out = {};
    w.click('#mBlind'); w.until(() => w.motion.asking()); w.click('#mAsk [data-lane="A"]'); w.until(() => w.motion.asking()); w.click('#mEnd');
    out.ended = [w.shown('#mCtl'), w.shown('#mAsk'), w.shown('#mMsg'), w.text('#sc-motion'), w.stored()];
    w.click('#mBlind'); w.until(() => w.motion.asking()); w.click('.tab[data-tab="flash"]'); w.click('.tab[data-tab="motion"]'); w.frames(60);
    out.left = [w.shown('#mCtl'), w.shown('#mAsk'), w.text('#mTagA'), w.stored()];
    w.motion.play(i => i < 13); return out;
  });
  assert.deepEqual(r.ended, [true, false, false, '', {}]); assert.deepEqual(r.left, [true, false, '60 Hz · 8.0 px a frame', {}]);
  page = await b.open('#contrast', { keep: true });
  assert.equal(await page.run(w => w.text('#sc-motion')), 'blind test: 13/16');
  await page.run(() => { localStorage.setItem('squint:m_last', '{"k":20,"n":16}'); });
  page = await b.open('#contrast', { keep: true });
  assert.equal(await page.run(w => w.text('#sc-motion')), '', 'a stored result that cannot be is not shown');
});

test('blind test: the 中文 texts, and a start from "less motion" sets the text moving', async () => {
  const page = await b.open('#motion', { features: { 'prefers-reduced-motion': 'reduce' } });
  const r = await page.run(w => { w.settle(); w.click('#lang'); const paused = w.motion.moves(20)[0]; const said = w.motion.play(i => i < 13); return [paused, said, w.text('#sc-motion'), w.text('#mNote')]; });
  assert.equal(r[0], 0);
  assert.equal(r[1], '16 回答對 13 回：60 Hz 對 30 Hz，速度「中」。光靠猜，答對 13 回以上大約 94 次才有 1 次。');
  assert.equal(r[2], '盲測：13/16'); assert.equal(r[3], '兩欄各是哪個更新率，欄位上都有標示。盲測會把標示拿掉，問你哪一欄比較順，一共 16 回。');
});
