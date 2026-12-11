'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../core.js');

const B = [3, 5, 2, 4, 3];
// The key cut on one edge per wafer (the default is the reversible key).
const SPLIT = { type: 'split' };

function closeList(actual, expected, description) {
  assert.equal(actual.length, expected.length, description);
  actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-9,
    `${description} [${i}]: expected ${expected[i]}, got ${value}`));
}

test('the model values', () => {
  assert.deepEqual(core.CORRECT, [3, 5, 2, 4, 3]);
  assert.deepEqual(core.WINDOWS, [3, 5, 2, 4, 3]);
  assert.deepEqual(core.POSITIONS, [24, 48, 72, 96, 120]);
  assert.deepEqual(core.SIDES, ['up', 'down', 'up', 'down', 'up']);
  assert.deepEqual([core.R, core.WAFER, core.WINDOW_HEIGHT, core.REST, core.GROOVE, core.SPRING_BASE, core.TURN, core.TIP, core.CUT_FLAT],
    [12, 24, 12, 2, 4, 6, 90, 132, 4]);
  assert.deepEqual(core.POSITIONS.map((x, i) => core.edgeOf(i)), ['lower', 'upper', 'lower', 'upper', 'lower']);
});

test('key cut on one edge per wafer: each edge of key B is cut only for the wafers it touches', () => {
  const pairs = points => points.map(point => [point.x, point.y]);
  // The blank is 5.5 high; each cut has a flat bottom (±4) and slopes 2 wide
  // per step of depth; between cuts the edge stays at 5.5.
  assert.deepEqual(pairs(core.edgeProfile(B, 'lower', SPLIT)), [[0, 5.5], [15, 5.5], [20, 3], [28, 3], [33, 5.5], [61, 5.5], [68, 2], [76, 2], [83, 5.5], [111, 5.5], [116, 3], [124, 3], [132, 0]]);
  assert.deepEqual(pairs(core.edgeProfile(B, 'upper', SPLIT)), [[0, 5.5], [43, 5.5], [44, 5], [52, 5], [53, 5.5], [89, 5.5], [92, 4], [100, 4], [103, 5.5], [124, 5.5], [132, 0]]);
  // Keys A and C differ from B only in the cut for wafer 3 (lower edge).
  assert.deepEqual(pairs(core.edgeProfile([3, 5, 1, 4, 3], 'lower', SPLIT)).slice(5, 9), [[59, 5.5], [68, 1], [76, 1], [85, 5.5]]);
  assert.deepEqual(pairs(core.edgeProfile([3, 5, 3, 4, 3], 'lower', SPLIT)).slice(5, 9), [[63, 5.5], [68, 3], [76, 3], [81, 5.5]]);
  assert.deepEqual(core.edgeProfile([3, 5, 1, 4, 3], 'upper', SPLIT), core.edgeProfile(B, 'upper', SPLIT));
  // Where a wafer of the other edge sits, the edge is at full height.
  for (const [edge, xs] of [['lower', [48, 96]], ['upper', [24, 72, 120]]]) {
    for (const x of xs) assert.equal(core.heightAt([1, 1, 1, 1, 1], edge, x, SPLIT), core.BLADE, edge + ' ' + x);
  }
  assert.throws(() => core.edgeProfile(B, 'middle'), RangeError);
  assert.throws(() => core.edgeProfile([3, 5, 2, 4], 'lower'), TypeError);
  assert.throws(() => core.edgeProfile([3, 5, 2, 4, 6], 'lower'), RangeError);
  assert.equal(core.heightAt(B, 'lower', 72), 2);
  assert.equal(core.heightAt(B, 'upper', 140), 0);
});

// Reference cases worked out by hand.
const cases = [
  { name: 'no key', key: B, p: 0, out: [2, 2, 2, 2, 2], count: 0, turn: false,
    grooves: ['up', 'down', 'up', 'down', 'up'], blockers: ['spring', 'spring', 'spring', 'spring', 'spring'], springs: [8, 8, 8, 8, 8] },
  { name: 'key B (fits)', key: B, p: 1, out: [0, 0, 0, 0, 0], count: 5, turn: true,
    grooves: [null, null, null, null, null], blockers: [null, null, null, null, null], springs: [6, 6, 6, 6, 6] },
  { name: 'key A (cut 3 low)', key: [3, 5, 1, 4, 3], p: 1, out: [0, 0, 1, 0, 0], count: 4, turn: false,
    grooves: [null, null, 'up', null, null], blockers: [null, null, 'spring', null, null], springs: [6, 6, 7, 6, 6] },
  { name: 'key C (cut 3 high)', key: [3, 5, 3, 4, 3], p: 1, out: [0, 0, -1, 0, 0], count: 4, turn: false,
    grooves: [null, null, 'down', null, null], blockers: [null, null, 'opposite', null, null], springs: [6, 6, 5, 6, 6] },
  { name: 'cut 2 low', key: [3, 4, 2, 4, 3], p: 1, out: [0, 1, 0, 0, 0], count: 4, turn: false,
    grooves: [null, 'down', null, null, null], blockers: [null, 'spring', null, null, null], springs: [6, 7, 6, 6, 6] },
  { name: 'cut 4 high', key: [3, 5, 2, 5, 3], p: 1, out: [0, 0, 0, -1, 0], count: 4, turn: false,
    grooves: [null, null, null, 'up', null], blockers: [null, null, null, 'opposite', null], springs: [6, 6, 6, 5, 6] },
  { name: 'all 1', key: [1, 1, 1, 1, 1], p: 1, out: [2, 2, 1, 2, 2], count: 0, turn: false,
    grooves: ['up', 'down', 'up', 'down', 'up'], blockers: ['spring', 'spring', 'spring', 'spring', 'spring'], springs: [8, 8, 7, 8, 8],
    touching: [true, false, true, false, true] },
  { name: 'all 5', key: [5, 5, 5, 5, 5], p: 1, out: [-2, 0, -3, -1, -2], count: 1, turn: false,
    grooves: ['down', null, 'down', 'up', 'down'], blockers: ['opposite', null, 'opposite', 'opposite', 'opposite'], springs: [4, 6, 3, 5, 4] },
  // Partway in, the uncut parts of the blade (5.5) pass under the wafers
  // and pull them further in than any cut does (worked out by hand from the
  // profiles above).
  { name: 'key B halfway (cut on one edge per wafer)', key: B, p: 0.5, cut: SPLIT, out: [-2.5, -0.5, 2, 2, 2], count: 0, turn: false,
    touching: [true, true, false, false, false] },
  { name: 'key B at 90% (cut on one edge per wafer)', key: B, p: 0.9, cut: SPLIT, out: [-2.5, -0.5, -3.5, -1.5, 2], count: 0, turn: false,
    grooves: ['down', 'up', 'down', 'up', 'up'] },
  // Upside down, a key cut on one side per wafer brings its uncut parts
  // (5.5) under every wafer: all five are pulled too far, each into the
  // groove on the side away from its spring.
  { name: 'key B upside down (cut on one side per wafer)', key: B, p: 1, cut: { type: 'split', flipped: true }, out: [-2.5, -0.5, -3.5, -1.5, -2.5], count: 0, turn: false,
    grooves: ['down', 'up', 'down', 'up', 'down'], blockers: ['opposite', 'opposite', 'opposite', 'opposite', 'opposite'] },
  { name: 'key A upside down (cut on one side per wafer)', key: [3, 5, 1, 4, 3], p: 1, cut: { type: 'split', flipped: true }, out: [-2.5, -0.5, -3.5, -1.5, -2.5], count: 0, turn: false },
  // A reversible key has the same cuts on both edges.
  { name: 'reversible key B', key: B, p: 1, cut: { type: 'reversible' }, out: [0, 0, 0, 0, 0], count: 5, turn: true },
  { name: 'reversible key B upside down', key: B, p: 1, cut: { type: 'reversible', flipped: true }, out: [0, 0, 0, 0, 0], count: 5, turn: true },
  { name: 'reversible key A', key: [3, 5, 1, 4, 3], p: 1, cut: { type: 'reversible' }, out: [0, 0, 1, 0, 0], count: 4, turn: false,
    grooves: [null, null, 'up', null, null] },
  { name: 'reversible key A upside down', key: [3, 5, 1, 4, 3], p: 1, cut: { type: 'reversible', flipped: true }, out: [0, 0, 1, 0, 0], count: 4, turn: false },
  { name: 'reversible key C upside down', key: [3, 5, 3, 4, 3], p: 1, cut: { type: 'reversible', flipped: true }, out: [0, 0, -1, 0, 0], count: 4, turn: false,
    grooves: [null, null, 'down', null, null] },
  { name: 'reversible key B halfway', key: B, p: 0.5, cut: { type: 'reversible' }, out: [-2, 1, 2, 2, 2], count: 0, turn: false }
];

// A case with no kind given uses the default (the reversible key). With no
// key or all the way in, the wafers rest on the same cuts with either kind,
// so those cases are checked with the key cut on one edge per wafer too.
const expanded = cases.flatMap(fixture => fixture.cut ? [fixture] : [fixture, { ...fixture, name: fixture.name + ' (cut on one edge per wafer)', cut: SPLIT }]);
for (const fixture of expanded) {
  test('expected values: ' + fixture.name, () => {
    if (!fixture.cut) assert.ok(fixture.p === 0 || fixture.p === 1, 'a case partway in names its kind of key');
    const state = core.sample(fixture.key, fixture.p, fixture.cut);
    closeList(state.wafers.map(w => w.out), fixture.out, 'out');
    assert.deepEqual(state.wafers.map(w => w.index), [1, 2, 3, 4, 5]);
    assert.equal(state.alignedCount, fixture.count);
    assert.equal(state.allAligned, fixture.count === 5);
    assert.equal(state.canTurn, fixture.turn);
    if (fixture.grooves) assert.deepEqual(state.wafers.map(w => w.groove), fixture.grooves);
    if (fixture.blockers) assert.deepEqual(state.wafers.map(w => w.blocker), fixture.blockers);
    if (fixture.springs) closeList(state.wafers.map(w => w.springLength), fixture.springs, 'spring');
    if (fixture.touching) assert.deepEqual(state.wafers.map(w => w.touching), fixture.touching);
    // The center follows the side the wafer sticks out to.
    state.wafers.forEach(w => assert.ok(Math.abs(w.center - (w.side === 'up' ? w.out : -w.out)) < 1e-12));
  });
}

test('key B halfway: wafers 1 and 2 ride on the uncut blade', () => {
  const state = core.sample(B, 0.5, SPLIT);
  assert.deepEqual(state.wafers.map(w => w.contactHeight), [5.5, 5.5, 0, 0, 0]);
});

test('key B at 90%: wafer 3 is pulled past the center on the way in', () => {
  const w = core.sample(B, 0.9, SPLIT).wafers[2];
  assert.equal(w.blocker, 'opposite');
  assert.ok(w.out < 0);
});

// Every key (3,125) at many insertion steps.
function everyKey(fn) {
  for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) for (let c = 1; c <= 5; c++)
    for (let d = 1; d <= 5; d++) for (let e = 1; e <= 5; e++) fn([a, b, c, d, e]);
}
const STEPS = Array.from({ length: 67 }, (_, i) => i / 66).concat([0.25, 0.5, 0.75, 0.999]);

test('the two kinds of key: edges, upside down, and the same points for any one key', () => {
  const pairs = points => points.map(point => [point.x, point.y]);
  // Reversible: both edges have all five cuts; upside down it is the same key.
  const reversible = [[0, 5.5], [15, 5.5], [20, 3], [28, 3], [33, 5.5], [43, 5.5], [44, 5], [52, 5], [53, 5.5], [61, 5.5], [68, 2], [76, 2], [83, 5.5], [89, 5.5], [92, 4], [100, 4], [103, 5.5], [111, 5.5], [116, 3], [124, 3], [132, 0]];
  for (const edge of ['lower', 'upper']) for (const flipped of [false, true]) {
    assert.deepEqual(pairs(core.edgeProfile(B, edge, { type: 'reversible', flipped })), reversible, edge + ' ' + flipped);
  }
  // Neighbouring deep cuts: their slopes meet in a point below the blank.
  assert.deepEqual(pairs(core.edgeProfile([1, 1, 1, 1, 1], 'lower', { type: 'reversible' })).slice(0, 7), [[0, 5.5], [11, 5.5], [20, 1], [28, 1], [36, 5], [44, 1], [52, 1]]);
  // Seen from the front: the blade fits through the keyway, wards included.
  const outline = core.keywayOutline();
  assert.equal(outline.length, 12);
  assert.ok(core.KEY_HALF_THICKNESS < core.KEYWAY.halfWidth - core.KEYWAY.ward);
  assert.ok(core.BLADE < core.KEYWAY.halfHeight && core.KEYWAY.halfHeight < core.R && core.R + core.GROOVE < core.HOUSING);
  assert.deepEqual(core.keySection(B, 0), { left: -1.6, right: 1.6, top: 5.5, bottom: -5.5 });
  assert.deepEqual(core.keySection(B, 72, SPLIT), { left: -1.6, right: 1.6, top: 5.5, bottom: -2 });
  assert.deepEqual(core.keySection(B, 72), { left: -1.6, right: 1.6, top: 2, bottom: -2 });
  assert.equal(core.keySection(B, 132), null);
  // Cut on one side per wafer: upside down, the edges change places.
  assert.deepEqual(core.edgeProfile(B, 'lower', { type: 'split', flipped: true }), core.edgeProfile(B, 'upper', SPLIT));
  assert.deepEqual(core.edgeProfile(B, 'upper', { type: 'split', flipped: true }), core.edgeProfile(B, 'lower', SPLIT));
  // The default is the reversible key, the right way up.
  assert.deepEqual(core.edgeProfile(B, 'lower'), core.edgeProfile(B, 'lower', { type: 'reversible', flipped: false }));
  assert.deepEqual(core.validateCut(), { type: 'reversible', flipped: false });
  assert.throws(() => core.edgeProfile(B, 'lower', { type: 'double' }), RangeError);
  assert.throws(() => core.edgeProfile(B, 'lower', { flipped: 'yes' }), TypeError);
});

for (const [name, cut, openers] of [
  ['cut on one side per wafer', { type: 'split', flipped: false }, 1],
  ['cut on one side per wafer, upside down', { type: 'split', flipped: true }, 0],
  ['reversible', { type: 'reversible', flipped: false }, 1],
  ['reversible, upside down', { type: 'reversible', flipped: true }, 1]
]) test('invariants over all 3,125 keys and many insertion steps: ' + name, () => {
  let checked = 0, fits = 0;
  everyKey(key => {
    const profiles = { lower: core.edgeProfile(key, 'lower', cut), upper: core.edgeProfile(key, 'upper', cut) };
    for (const p of STEPS) {
      const state = core.sampleOn(profiles, core.TIP, p);
      const translation = core.TIP * (p - 1);
      state.wafers.forEach((w, i) => {
        // The end stays inside the groove, and the spring is never crushed.
        // (The uncut blade, 5.5 high, pulls wafer 3 in by up to 3.5.)
        assert.ok(Math.abs(w.out) <= 3.5 + 1e-9 && Math.abs(w.out) < core.GROOVE, key + ' ' + p);
        assert.ok(w.springLength > 0);
        // The other edge passes through the window without touching it.
        assert.ok((w.window - w.out) + w.otherHeight < core.WINDOW_HEIGHT, key + ' ' + p + ' wafer ' + (i + 1));
        // A wafer the key has not reached stays where its spring holds it.
        if (core.POSITIONS[i] - translation > core.TIP) {
          assert.equal(w.out, core.REST);
          assert.equal(w.touching, false);
        }
        assert.equal(w.aligned, w.groove === null);
      });
      if (p !== 1) assert.equal(state.canTurn, false);
      checked++;
    }
    if (core.sample(key, 1, cut).canTurn) fits++;
  });
  assert.equal(checked, 3125 * STEPS.length);
  // Only one key of the 3,125 opens this lock (none when a key cut on one
  // side per wafer goes in upside down).
  assert.equal(fits, openers);
  assert.equal(core.sample(B, 1, cut).canTurn, openers === 1);
});

test('the model has no randomness and makes no requests', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8');
  assert.doesNotMatch(source, /Math\.random|fetch\(|XMLHttpRequest/);
  assert.equal(JSON.stringify(core.sample(B, 0.37)), JSON.stringify(core.sample(B, 0.37)));
});

test('bad input is refused', () => {
  assert.throws(() => core.sample(B, 1.1), RangeError);
  assert.throws(() => core.sample(B, NaN), RangeError);
  assert.throws(() => core.sampleOn({ lower: [] }, 132, 1), TypeError);
  assert.throws(() => core.heightAt(B, 'lower', Infinity), TypeError);
});

// Counting key differs. Expected values worked out by hand.
for (const [faces, orientation, keyType, steps, wafers, perPlace, total] of [
  ['single', 'fixed', 'reversible', 5, 5, 5, 3125],
  ['single', 'free', 'split', 5, 5, 5, 3125],
  ['double', 'fixed', 'reversible', 5, 5, 5, 3125],
  ['double', 'fixed', 'split', 5, 5, 5, 3125],
  ['double', 'free', 'split', 5, 5, 10, 100000],
  ['double', 'free', 'reversible', 5, 5, 5, 3125],
  ['double', 'free', 'split', 2, 3, 4, 64],
  ['double', 'free', 'split', 3, 4, 6, 1296],
  ['double', 'free', 'split', 4, 3, 8, 512],
  ['double', 'free', 'split', 3, 6, 6, 46656],
  ['double', 'free', 'split', 5, 6, 10, 1000000],
  ['double', 'free', 'reversible', 4, 6, 4, 4096],
  ['single', 'fixed', 'split', 2, 6, 2, 64],
  ['single', 'fixed', 'reversible', 3, 6, 3, 729],
  ['double', 'fixed', 'split', 2, 3, 2, 8]
]) test(`key differs: ${faces}, ${orientation}, ${keyType}, ${steps} steps, ${wafers} wafers = ${total}`, () => {
  const count = core.countKeyDiffers({ faces, orientation, keyType, steps, wafers });
  assert.equal(count.perPlace, perPlace);
  assert.equal(count.total, total);
  assert.deepEqual(count.factors, Array(wafers).fill(perPlace));
});

test('key differs: the defaults are this model, and the sides of a lock with up and down fixed take turns', () => {
  const count = core.countKeyDiffers();
  assert.deepEqual(count.options, { faces: 'double', orientation: 'fixed', keyType: 'reversible', steps: 5, wafers: 5 });
  assert.equal(count.total, 3125);
  assert.deepEqual(count.sides, core.SIDES);
  assert.deepEqual(core.fixedSides('double', 6), ['up', 'down', 'up', 'down', 'up', 'down']);
  assert.deepEqual(core.fixedSides('single', 3), ['up', 'up', 'up']);
});

test('key differs over every choice: the product, and what changes it', () => {
  let cases = 0;
  for (const faces of core.FACES) for (const orientation of core.ORIENTATIONS) for (const keyType of core.KEY_TYPES)
    for (let steps = core.STEP_RANGE[0]; steps <= core.STEP_RANGE[1]; steps++) for (let wafers = core.WAFER_RANGE[0]; wafers <= core.WAFER_RANGE[1]; wafers++) {
      const count = core.countKeyDiffers({ faces, orientation, keyType, steps, wafers });
      assert.equal(count.total, count.perPlace ** wafers);
      const base = core.countKeyDiffers({ faces: 'single', steps, wafers }).total;
      // Up or down doubles each wafer only on a double-sided lock with free
      // sides and a key cut on one edge per wafer: 2 to the power of the wafers.
      const doubles = faces === 'double' && orientation === 'free' && keyType === 'split';
      assert.equal(count.total, doubles ? base * 2 ** wafers : base);
      assert.equal(count.sidesFree, faces === 'double' && orientation === 'free');
      cases++;
    }
  assert.equal(cases, 2 * 2 * 2 * 4 * 4);
});

test('key differs from the geometry: which of the 32 ways up of this lock each key opens', () => {
  // All 2^5 ways to put the five wafers in, with this model's steps.
  const ways = [];
  for (let m = 0; m < 32; m++) ways.push([0, 1, 2, 3, 4].map(i => (m >> i) & 1 ? 'down' : 'up'));
  let splitOpens = 0;
  for (const made of ways) for (const lock of ways) {
    const cut = { type: 'split', sides: made };
    const opens = core.sample(B, 1, cut, { sides: lock }).canTurn;
    // A key cut on one edge per wafer opens only the lock it was cut for.
    assert.equal(opens, made.join() === lock.join(), made + ' / ' + lock);
    if (opens) splitOpens++;
    // A reversible key with the same cuts opens all 32.
    assert.equal(core.sample(B, 1, { type: 'reversible', sides: made }, { sides: lock }).canTurn, true);
  }
  // So 32 different keys for 32 locks with a split key, and one key for
  // all 32 with a reversible key: 32 = 100,000 / 3,125.
  assert.equal(splitOpens, 32);
  assert.equal(core.countKeyDiffers({ orientation: 'free', keyType: 'split' }).total / core.countKeyDiffers({ orientation: 'free' }).total, 32);
});

test('a lock with one wafer changed', () => {
  assert.deepEqual(core.changedLock('double', 2, {}), { sides: ['up', 'down', 'up', 'down', 'up'], windows: [3, 5, 2, 4, 3] });
  assert.deepEqual(core.changedLock('double', 0, { flip: true }).sides, ['down', 'down', 'up', 'down', 'up']);
  assert.deepEqual(core.changedLock('single', 1, { window: 1 }), { sides: ['up', 'up', 'up', 'up', 'up'], windows: [3, 1, 2, 4, 3] });
  const split = { type: 'split', sides: core.SIDES };
  // Upside down, each wafer of a split key rests on an uncut edge (5.5 high)
  // and is pulled in too far: out = window - 5.5.
  for (let i = 0; i < 5; i++) {
    const w = core.sample(B, 1, split, core.changedLock('double', i, { flip: true })).wafers[i];
    assert.equal(w.out, core.CORRECT[i] - 5.5);
    assert.equal(w.blocker, 'opposite');
    assert.ok(Math.abs(w.out) < core.GROOVE);
    // Reversible: the same height on both edges, so it still lines up.
    assert.equal(core.sample(B, 1, { type: 'reversible' }, core.changedLock('double', i, { flip: true })).allAligned, true);
  }
  // Another step: the original key no longer lines that wafer up.
  const low = core.sample(B, 1, split, core.changedLock('double', 2, { window: 1 })).wafers[2];
  assert.deepEqual([low.out, low.blocker], [-1, 'opposite']);
  const high = core.sample(B, 1, split, core.changedLock('double', 2, { window: 5 })).wafers[2];
  assert.deepEqual([high.out, high.blocker], [2, 'spring']);
  // A key cut for a single-sided lock has every cut on its lower edge, and its upper edge is uncut.
  const single = { type: 'split', sides: core.fixedSides('single', 5) };
  assert.deepEqual(core.edgeProfile(B, 'upper', single), [{ x: 0, y: 5.5 }, { x: 124, y: 5.5 }, { x: 132, y: 0 }]);
  assert.equal(core.sample(B, 1, single, { sides: single.sides }).canTurn, true);
});

test('with k steps, the count uses the shallow heights 6 - k to 5', () => {
  assert.deepEqual([2, 3, 4, 5].map(k => core.countHeights(k)), [[4, 5], [3, 4, 5], [2, 3, 4, 5], [1, 2, 3, 4, 5]]);
});

test('keys at risk of breaking (what is left is half the blade, 5.5, or less) and the realistic count', () => {
  assert.equal(core.RISKY_WIDTH, 5.5);
  assert.equal(core.RISKY_WIDTH * 2, core.narrowestBlade().blade);
  // Reversible, 5 wafers: total - risky = realistic for each number of steps.
  const table = { 2: [32, 0, 32], 3: [243, 0, 243], 4: [1024, 781, 243], 5: [3125, 2882, 243] };
  for (const [steps, want] of Object.entries(table)) {
    const r = core.riskyKeys({ keyType: 'reversible', steps: Number(steps), wafers: 5 });
    assert.deepEqual([r.total, r.risky, r.realistic], want, steps + ' steps');
  }
  // 5 steps: heights 1 and 2 leave 2 and 4 (at risk); 3, 4, 5 leave 6, 8, 10.
  let r = core.riskyKeys({ keyType: 'reversible', steps: 5, wafers: 5 });
  assert.deepEqual([r.riskyHeights, r.safeHeights, r.perPlace, r.example, r.narrowest], [[1, 2], [3, 4, 5], 3, 1, 2]);
  // 4 steps: 2 to 5; height 2 is at risk. 3 steps: 3 to 5, none.
  r = core.riskyKeys({ keyType: 'reversible', steps: 4, wafers: 5 });
  assert.deepEqual([r.riskyHeights, r.safeHeights, r.example, r.narrowest], [[2], [3, 4, 5], 2, 4]);
  r = core.riskyKeys({ keyType: 'reversible', steps: 3, wafers: 5 });
  assert.deepEqual([r.riskyHeights, r.safeHeights, r.example, r.narrowest], [[], [3, 4, 5], null, 6]);
  // Every count of steps and wafers, either way the lock is built.
  for (const faces of ['single', 'double']) for (const orientation of ['fixed', 'free']) for (let steps = 2; steps <= 5; steps += 1) for (let wafers = 3; wafers <= 6; wafers += 1) {
    r = core.riskyKeys({ faces, orientation, keyType: 'reversible', steps, wafers });
    // More steps only add risky deep ones: the safe keys stop at 3^wafers.
    assert.equal(r.realistic, Math.min(steps, 3) ** wafers);
    assert.equal(r.total, steps ** wafers);
    assert.equal(r.total - r.risky, r.realistic);
    // Counting the keys one by one gives the same.
    let safe = 0;
    const heights = core.countHeights(steps);
    const walk = (i, ok) => { if (i === wafers) { if (ok) safe += 1; return; } for (const h of heights) walk(i + 1, ok && 2 * h > 5.5); };
    if (steps ** wafers <= 4096) { walk(0, true); assert.equal(safe, r.realistic); }
    // Cut on one edge per wafer: never at risk; the realistic count is the whole count (sides included).
    const s = core.riskyKeys({ faces, orientation, keyType: 'split', steps, wafers });
    assert.deepEqual([s.risky, s.realistic, s.total, s.riskyHeights.length, s.example, s.narrowest], [0, s.total, core.countKeyDiffers({ faces, orientation, keyType: 'split', steps, wafers }).total, 0, null, heights[0] + 5.5]);
  }
  assert.throws(() => core.riskyKeys({ steps: 6 }), RangeError);
});

test('the narrowest part of the blade: the deepest step of the steps chosen (height 6 - steps)', () => {
  // The blank is 5.5 each side of the middle: 11 wide.
  assert.equal(core.BLADE * 2, 11);
  // steps: [deepest, reversible width, split width, reversible at risk]
  const table = { 2: [4, 8, 9.5, false], 3: [3, 6, 8.5, false], 4: [2, 4, 7.5, true], 5: [1, 2, 6.5, true] };
  for (const [steps, want] of Object.entries(table)) for (const faces of core.FACES) for (const orientation of core.ORIENTATIONS) {
    const reversible = core.narrowestBlade({ faces, orientation, keyType: 'reversible', steps: Number(steps) });
    const split = core.narrowestBlade({ faces, orientation, keyType: 'split', steps: Number(steps) });
    assert.deepEqual([reversible.deepest, reversible.width, split.width, reversible.risky, split.risky, reversible.blade], [want[0], want[1], want[2], want[3], false, 11]);
  }
  // 3 steps: 6 is left, about 55%, above the limit.
  const three = core.narrowestBlade({ keyType: 'reversible', steps: 3 });
  assert.equal(Math.round(three.ratio * 100), 55);
  assert.deepEqual([Math.round(core.narrowestBlade().ratio * 100), Math.round(core.narrowestBlade({ keyType: 'split' }).ratio * 100)], [18, 59]);
  // The same from the blade itself: a key cut to the deepest step everywhere.
  for (let steps = 2; steps <= 5; steps += 1) {
    const d = core.countHeights(steps)[0], deepest = [d, d, d, d, d];
    for (const type of core.KEY_TYPES) {
      const want = core.narrowestBlade({ keyType: type, steps }).width;
      for (const x of core.POSITIONS) { const r = core.keySection(deepest, x, { type }); assert.equal(r.top - r.bottom, want); }
      // Nowhere along the blade is it narrower than that.
      for (let x = 0; x <= core.TIP - core.TIP_TAPER; x += 0.5) { const section = core.keySection(deepest, x, { type }); assert.ok(section.top - section.bottom >= want - 1e-9, type + ' at ' + x); }
    }
  }
  // The count does not change.
  assert.equal(core.countKeyDiffers().total, 3125);
  assert.throws(() => core.narrowestBlade({ keyType: 'thin' }), RangeError);
});

test('bad counting input is refused', () => {
  assert.throws(() => core.countKeyDiffers({ faces: 'triple' }), RangeError);
  assert.throws(() => core.countKeyDiffers({ orientation: 'any' }), RangeError);
  assert.throws(() => core.countKeyDiffers({ steps: 1 }), RangeError);
  assert.throws(() => core.countKeyDiffers({ steps: 6 }), RangeError);
  assert.throws(() => core.countKeyDiffers({ wafers: 2 }), RangeError);
  assert.throws(() => core.countKeyDiffers({ wafers: 4.5 }), RangeError);
  assert.throws(() => core.changedLock('double', 5, {}), RangeError);
  assert.throws(() => core.changedLock('double', 0, { window: 0 }), RangeError);
  assert.throws(() => core.sample(B, 1, { sides: ['up'] }), RangeError);
  assert.throws(() => core.sample(B, 1, {}, { windows: [1, 2, 3, 4, 6] }), RangeError);
});