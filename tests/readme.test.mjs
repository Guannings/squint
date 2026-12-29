// The README's figures, held against the page they describe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(join(root, 'README.md'), 'utf8').replace(/\s+/g, ' ');
const page = readFileSync(join(root, 'index.html'), 'utf8');
const value = name => new Function('return ' + page.match(new RegExp(`const ${name}=([^;]+);`))[1])(); // a constant of the page, by name
const bank = new Function('return ' + page.slice(page.indexOf('const BANK=') + 11, page.indexOf('\n};', page.indexOf('const BANK=')) + 2))();
const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); return Math.round(c); };
const says = text => assert.ok(readme.includes(text), `the README no longer says: ${text}`);
const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

test('the number of scored games is the number of bests the rail shows', () => {
  const scored = new Set([...page.slice(page.indexOf('function renderScores'), page.indexOf('$(\'#barL\').addEventListener')).matchAll(/put\('(\w+)'/g)].map(m => m[1]));
  const word = NUMBER[scored.size];
  says(`${word[0].toUpperCase() + word.slice(1)} small scored games`); says(`into ${word} scored games`);
  assert.equal((readme.match(/\| \*\*\w+\*\* \| (The|No)/g) || []).length, scored.size, 'one row in "What the scores are" for each');
});

test('Contrast: ten levels from 6/255 to 0.5/255, three digits growing to six, and the odds of typing them blind', () => {
  const LV = value('LV'), digits = LV.map(l => l[1]);
  assert.equal(LV.length, 10); says('Ten levels, from 6/255 down to 0.5/255'); assert.deepEqual([LV[0][0], LV[9][0]], [6, 0.5]);
  assert.deepEqual([digits[0], digits[9]], [3, 6]); says('three at the start, six at the end');
  assert.ok(LV.every((l, i) => !i || (l[2] < LV[i - 1][2] && l[1] >= LV[i - 1][1])), 'each level has smaller digits and no fewer of them'); says('smaller digits and more of them');
  assert.deepEqual(digits.map((d, i) => d === 3 ? i + 1 : 0).filter(Boolean), [1, 2]); assert.equal(choose(10, 3), 120); says('One try in 120 at levels 1–2');
  const above = digits.slice(2).map(d => choose(10, d)); says(`one in ${Math.min(...above)} to ${Math.max(...above)} from level 3`);
});

test('Colour: the grid, the three tries, and how far picking blind gets', () => {
  const side = value('gDim'), reach = n => { let p = 1; for (let l = 1; l <= n; l++) p *= 3 / side(l) ** 2; return 1 / p; };
  assert.deepEqual([side(1), side(50)], [3, 8]); says('The grid grows from 3×3 to 8×8; three tries per level'); assert.match(page, /G\.lives=3;/);
  assert.equal(Math.round(reach(1)), 3); assert.equal(Math.round(reach(3)), 85); assert.equal(Math.round(reach(5) / 100) * 100, 5900);
  says('Level 1 in one game out of 3, level 3 in one out of 85, level 5 in one out of about 5,900');
});

test('Motion: sixteen rounds in a blind test, and the odds of guessing well', () => {
  const n = value('BT_N'), tail = k => { let c = 1, sum = 0; for (let i = 0; i <= n; i++) { if (i >= k) sum += c; c = c * (n - i) / (i + 1); } return sum / 2 ** n; };
  assert.equal(n, 16); says('asks which lane is smoother, sixteen times'); says('in how many of 16 rounds'); says('out of 16.');
  assert.deepEqual([12, 13].map(k => Math.round(1 / tail(k))), [26, 94]); says('8 of 16 on average; 12 or more in one test out of 26, 13 or more in one out of 94');
  assert.ok(tail(12) < 1 / 20 && tail(11) > 1 / 20); says('less than one time in 20');
});

test('Reflex: ten starts in a row, and 100 ms for a jump start', () => {
  assert.equal(value('SET'), 10); says('The lowest median of ten starts in a row with no jump start'); says('a jump start starts the ten over'); says('sets of ten you played');
  assert.equal(value('FALSE_START'), 100); says('less than 100 ms after, is a jump start');
});

test('Flash: the bands, the range of the slider, six words to choose from, and the odds of guessing', () => {
  assert.deepEqual(value('BANDS'), [['easy', 120], ['norm', 60], ['hard', 30], ['hell', 0]]); says('Easy from 120 ms, Steady from 60 ms, Hard from 30 ms, One blink below that');
  assert.match(page, /<input type="range" id="xSl" min="1" max="20"/); says('A word shows for 1–20 frames');
  for (const l of ['en', 'zh']) assert.ok(bank[l].length >= 16 && bank[l].every(g => g.length === 6 && new Set(g).size === 6), `${l}: every group has six different words`);
  says('Pick it out of six lookalikes'); says('One answer in 6; a run of three in one out of 216'); assert.equal(6 ** 3, 216);
});

test('the picture and the licence the README points to are in the repository', () => {
  for (const f of [...readme.matchAll(/\]\((?!https?:)([^)]+)\)/g)].map(m => m[1])) assert.ok(readFileSync(join(root, f)).length > 0, f);
});
