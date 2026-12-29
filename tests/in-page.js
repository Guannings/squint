// Runs inside the page before the page's own script. It replaces the page's clock, so frames and timers happen only when a
// test says so and at the times it says, and it gives the tests hands: clicks, key presses, a look at what is on the page.
(() => {
  const w = window.__w = { now: 5000, gap: 1000 / 60, precision: 0, timers: [], frames_: [], id: 0, randoms: [] };

  /* ---- time ---- */
  w.stamp = () => w.precision ? Math.round(w.now / w.precision) * w.precision : w.now; // a browser reports times rounded to its timer precision
  performance.now = () => w.stamp();
  window.requestAnimationFrame = cb => { w.frames_.push({ id: ++w.id, cb }); return w.id; };
  window.cancelAnimationFrame = id => { w.frames_ = w.frames_.filter(f => f.id !== id); };
  window.setTimeout = (cb, ms = 0) => { w.timers.push({ id: ++w.id, at: w.now + ms, cb }); return w.id; };
  window.setInterval = (cb, ms) => { w.timers.push({ id: ++w.id, at: w.now + ms, cb, every: ms }); return w.id; };
  window.clearTimeout = window.clearInterval = id => { w.timers = w.timers.filter(t => t.id !== id); };
  // One frame of the screen, `gap` milliseconds after the last: the timers that fall due on the way run first, each at its own time.
  w.frame = (gap = w.gap) => {
    const end = w.now + gap;
    for (;;) {
      const t = w.timers.filter(t => t.at <= end + 1e-9).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!t) break;
      w.now = Math.max(w.now, t.at);
      if (t.every) t.at += t.every; else w.timers = w.timers.filter(x => x !== t);
      t.cb();
    }
    w.now = end;
    const due = w.frames_; w.frames_ = []; const ts = w.stamp();
    for (const f of due) f.cb(ts);
  };
  w.frames = (n, gap) => { for (let i = 0; i < n; i++) w.frame(gap); };
  w.until = (what, most = 3000) => { for (let i = 0; i <= most; i++) { if (what()) return i; w.frame(); } throw new Error('never happened: ' + what); };
  w.pass = ms => { w.now += ms; }; // time goes by with no frame, as while a player's hand is on its way

  /* ---- chance: the same draws every time, unless a test queues its own ---- */
  let seed = +new URLSearchParams(location.search).get('seed') || 1;
  const draw = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  Math.random = () => w.randoms.length ? w.randoms.shift() : draw();

  /* ---- a screen the page is told is HDR (?hdr=1): a headless Chrome never reports one ---- */
  if (new URLSearchParams(location.search).get('hdr')) {
    const real = window.matchMedia.bind(window);
    window.matchMedia = q => q === '(dynamic-range: high)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real(q);
  }

  /* ---- hands and eyes ---- */
  w.$ = s => document.querySelector(s);
  w.all = s => [...document.querySelectorAll(s)];
  w.text = s => { const e = w.$(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  w.shown = s => { const e = w.$(s); if (!e || e.closest('[hidden]')) return false; const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden'; };
  w.click = s => { const e = typeof s === 'string' ? w.$(s) : s; if (!e) throw new Error('nothing matches ' + s); e.click(); };
  const timed = e => { Object.defineProperty(e, 'timeStamp', { value: w.stamp() }); return e; };
  w.press = s => { w.$(s).dispatchEvent(timed(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }))); };
  w.key = (key, code = key) => { document.body.dispatchEvent(timed(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }))); };
  w.slide = (s, v) => { const e = w.$(s); if (e.disabled) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; };
  w.stored = () => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k.replace(/^squint:/, ''), JSON.parse(localStorage.getItem(k))]));
  w.settle = () => w.frames(40); // long enough for the page to have measured the screen's rate

  /* ---- the games, as a player meets them ---- */
  w.flash = {
    word: () => w.$('#xWord').textContent,
    up: () => w.$('#xWord').style.visibility === 'visible',
    asked: () => w.all('#xOpts .opt').length > 0 && !w.$('#xOpts .opt.good'), // the options are up and the answer is not yet shown
    answer(right) { const a = w.flash.word(), b = w.all('#xOpts .opt').find(b => (b.textContent.slice(1) === a) === right); b.click(); },
    // asks for a word and counts the frames it is on screen; `late` makes that many of those frames arrive a whole frame late
    show(how = () => w.click('#xGo'), late = 0) {
      how(); w.until(() => w.flash.up());
      let n = 0; while (w.flash.up()) { n++; w.frame(n <= late ? 2 * w.gap : w.gap); if (n > 200) throw new Error('the word never went away'); }
      return n;
    },
    run(right) { for (let i = 0; i < right; i++) { w.until(() => w.flash.asked()); w.flash.answer(true); w.until(() => !w.flash.asked()); } w.until(() => w.flash.asked()); },
  };
  w.reflex = {
    lightsOut() { w.press('#rArea'); w.until(() => w.$('#rArea').classList.contains('go')); },
    start(ms) { w.reflex.lightsOut(); w.pass(ms); w.press('#rArea'); return w.text('#rText'); },
    jump() { w.press('#rArea'); w.frames(20); w.press('#rArea'); return w.text('#rText'); }, // pressed while the lights are still coming on
  };
  w.motion = {
    // on how many of the next n frames each lane's text moves
    moves(n) { const at = () => [w.$('#mTrA').style.transform, w.$('#mTrB').style.transform]; let last = at(), a = 0, c = 0; for (let i = 0; i < n; i++) { w.frame(); const now = at(); if (now[0] !== last[0]) a++; if (now[1] !== last[1]) c++; last = now; } return [a, c]; },
    held() { const [a, c] = w.motion.moves(24); return a < c ? 'A' : c < a ? 'B' : null; },  // the lane that is held back, as a perfect eye would find it
    asking: () => w.shown('#mAsk') && !w.$('#mAsk [data-lane="A"]').disabled,
    // one whole blind test: `right(i)` says whether round i is to be answered rightly; returns what the page says at the end
    play(right = () => true, seen = []) {
      w.click('#mBlind');
      for (let i = 0; i < 16; i++) { w.until(() => w.motion.asking()); const held = w.motion.held(); seen.push(held); w.click(`#mAsk [data-lane="${right(i) === (held === 'B') ? 'A' : 'B'}"]`); }
      w.until(() => w.shown('#mMsg')); return w.text('#mMsg');
    },
  };
  w.colour = {
    odd: () => w.all('#kGrid .tile').find(b => b.style.background.includes('display-p3')),
    other: () => w.all('#kGrid .tile').find(b => !b.style.background.includes('display-p3') && !b.classList.contains('x')),
    pass(levels = 1) { for (let i = 0; i < levels; i++) { w.colour.odd().click(); w.frames(40); } },
  };
})();
