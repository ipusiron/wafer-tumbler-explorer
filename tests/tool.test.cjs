'use strict';

// "Open with tools": the tension, the pinched wafer, a wafer that stays, a
// wafer pulled in too far, pushing it back, and when the plug can turn.
// Expected values worked out by hand from the teaching values in core.js.
const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const close = (actual, expected, description) => assert.ok(Math.abs(actual - expected) < 1e-9, `${description}: expected ${expected}, got ${actual}`);
const outs = state => core.sampleTool(state).wafers.map(w => w.out);
// Move the pick to wafer i (0 to 4) and have it put the wafer at out.
const pick = (state, i, out, edge = 'align') => core.updateTool(state, { type: 'contact', selected: i, inserted: 1, out, edge });
const rest = (state, i) => core.updateTool(state, { type: 'contact', selected: i, inserted: 1, out: null });
// Line up wafer i and let go.
const line = (state, i) => rest(pick(state, i, 0), i);

test('the teaching values: the gap, the offsets, the step, and how far the pick moves a wafer', () => {
  assert.equal(core.TOOL_GAP, 1.2);
  assert.deepEqual(core.TOOL_OFFSETS, { a: [0.5, -0.5, 1.0, 0, -1.0], b: [-1.0, 0.5, 0, 1.0, -0.5] });
  assert.equal(core.TOOL_STEP, 0.5);
  assert.deepEqual(core.PICK_RANGE, [-3, 2]);
  assert.deepEqual(core.TOOL_KINDS, ['hook', 'half-diamond', 'ball', 'diamond']);
  assert.deepEqual(core.TOOL_LIKE, { hook: 'hook', 'half-diamond': 'hook', ball: 'ball', diamond: 'ball' });
  assert.deepEqual(core.TOOL_KINDS.map(core.toolRakes), [false, false, true, true]);
  assert.throws(() => core.toolRakes('rake'), RangeError);
  // Every offset leaves the end of its wafer inside the groove at rest.
  for (const offsets of Object.values(core.TOOL_OFFSETS)) for (const o of offsets) assert.ok(Math.abs(o) < core.TOOL_GAP);
});

// The order of pinching, by layout and direction (wafer numbers 1 to 5).
for (const [layout, direction, order] of [
  ['a', 'cw', [3, 1, 4, 2, 5]],
  ['a', 'ccw', [5, 2, 4, 1, 3]],
  ['b', 'cw', [4, 2, 3, 5, 1]],
  ['b', 'ccw', [1, 5, 3, 2, 4]]
]) test(`layout ${layout.toUpperCase()}, ${direction}: the wafers are pinched in the order ${order.join(', ')}, and the plug turns a little after each`, () => {
  assert.deepEqual(core.bindingOrder(direction, layout).map(i => i + 1), order);
  // Upper and lower wafers both come in the order.
  assert.ok(order.some(n => n % 2 === 1) && order.some(n => n % 2 === 0));
  let state = core.createToolState({ tension: true, direction, layout });
  const sign = direction === 'cw' ? 1 : -1;
  // How far the plug has turned at the rim: 1.2 - 1.0 = 0.2 at first, then
  // 0.5 more each time a wafer stays, and 0.5 more after the last one.
  [0.2, 0.7, 1.2, 1.7, 2.2].forEach((travel, k) => {
    const model = core.sampleTool(state);
    assert.equal(model.bindingIndex, order[k] - 1, 'pinched after ' + k);
    assert.equal(model.setCount, k);
    close(model.travel, travel, 'travel after ' + k);
    close(model.turn, sign * travel / 12 * 180 / Math.PI, 'turn after ' + k);
    assert.equal(model.canTurn, false);
    // A wafer that is not pinched does not stay, even lined up.
    const other = order.slice(k + 1)[0];
    if (other !== undefined) assert.equal(core.sampleTool(line(state, other - 1)).setCount, k);
    state = line(state, order[k] - 1);
  });
  const done = core.sampleTool(state);
  assert.equal(done.setCount, 5);
  assert.equal(done.bindingIndex, null);
  close(done.travel, 2.7, 'travel after all five');
  assert.equal(done.canTurn, true);
  assert.deepEqual(outs(state), [0, 0, 0, 0, 0]);
});

test('without tension a wafer follows the pick and goes back when the pick lets go; nothing is pinched', () => {
  let state = core.createToolState();
  assert.equal(core.sampleTool(state).bindingIndex, null);
  assert.equal(core.sampleTool(state).turn, 0);
  state = pick(state, 2, 0);
  assert.deepEqual(outs(state), [2, 2, 0, 2, 2]);
  assert.equal(core.sampleTool(state).setCount, 0);
  state = pick(state, 2, -2);
  assert.deepEqual(outs(state), [2, 2, -2, 2, 2]);
  state = rest(state, 2);
  assert.deepEqual(outs(state), [2, 2, 2, 2, 2]);
  assert.equal(core.sampleTool(state).oversetIndex, null);
});

test('the pinched wafer stays when it lines up; the others still go back', () => {
  let state = core.createToolState({ tension: true });
  // Wafer 3 is pinched first (layout A, clockwise).
  state = pick(state, 2, 1);
  assert.deepEqual(outs(state), [2, 2, 1, 2, 2]);
  assert.equal(core.sampleTool(state).setCount, 0);
  state = pick(state, 2, 0);
  let model = core.sampleTool(state);
  assert.equal(model.setCount, 1);
  assert.equal(model.wafers[2].set, true);
  assert.equal(model.justSet, 2);
  // Now wafer 1 is pinched.
  assert.equal(model.bindingIndex, 0);
  state = rest(state, 2);
  assert.deepEqual(outs(state), [2, 2, 0, 2, 2]);
  assert.equal(core.sampleTool(state).justSet, null);
  // Wafer 5 is not pinched: moved past the middle, it goes back when let go.
  state = rest(pick(state, 4, -1), 4);
  assert.deepEqual(outs(state), [2, 2, 0, 2, 2]);
});

test('pulled in too far: the other end goes into the other groove and stays there', () => {
  // The pinched wafer moved past the middle in one go.
  let state = pick(core.createToolState({ tension: true }), 2, -1);
  let model = core.sampleTool(state);
  assert.equal(model.oversetIndex, 2);
  assert.equal(model.wafers[2].groove, 'down');
  assert.equal(model.wafers[2].blocker, 'opposite');
  // It is still the pinched wafer, and the plug has not turned any further.
  assert.equal(model.bindingIndex, 2);
  close(model.travel, 0.2, 'travel');
  state = rest(state, 2);
  assert.deepEqual(outs(state), [2, 2, -1, 2, 2]);
  // Pulled further, it goes further; moving the pick back with the same edge
  // only takes the tip off the edge.
  state = pick(state, 2, -2);
  assert.equal(core.sampleTool(state).wafers[2].out, -2);
  state = pick(state, 2, -0.5);
  assert.equal(core.sampleTool(state).wafers[2].out, -2);
  assert.equal(core.sampleTool(state).canTurn, false);
  // A down wafer (wafer 1 is up; take layout A counterclockwise: wafer 5
  // first, then 2, which is a down wafer).
  let down = line(core.createToolState({ tension: true, direction: 'ccw' }), 4);
  down = pick(down, 1, -1);
  model = core.sampleTool(down);
  assert.equal(model.oversetIndex, 1);
  assert.equal(model.wafers[1].groove, 'up');
});

test('the wafer just lined up, still held, goes too far if the pick goes on; once let go it does not move', () => {
  let state = pick(core.createToolState({ tension: true }), 2, 0);
  assert.equal(core.sampleTool(state).setCount, 1);
  state = pick(state, 2, -0.5);
  let model = core.sampleTool(state);
  assert.equal(model.setCount, 0);
  assert.equal(model.oversetIndex, 2);
  // The plug goes back to where wafer 3 was pinched.
  close(model.travel, 0.2, 'travel');
  // Lined up again and let go, it does not move with the pick any more.
  state = rest(pick(state, 2, 0, 'back'), 2);
  state = pick(state, 2, -1);
  model = core.sampleTool(state);
  assert.equal(model.setCount, 1);
  assert.equal(model.wafers[2].out, 0);
  // Nor toward its spring.
  state = pick(state, 2, 2);
  assert.equal(core.sampleTool(state).wafers[2].out, 0);
  // Holding another wafer clears "just lined up".
  state = pick(pick(core.createToolState({ tension: true }), 2, 0), 0, 1);
  state = pick(state, 2, -1);
  assert.equal(core.sampleTool(state).setCount, 1);
});

test('pushed back with the other edge of the window: at the middle it stays', () => {
  let state = rest(pick(core.createToolState({ tension: true }), 2, -2), 2);
  assert.equal(core.sampleTool(state).contact.edge, 'back');
  state = pick(state, 2, -1, 'back');
  assert.equal(core.sampleTool(state).wafers[2].out, -1);
  assert.equal(core.sampleTool(state).oversetIndex, 2);
  // Moving the pick away with the back edge leaves the wafer where it is.
  state = pick(state, 2, -2.5, 'back');
  assert.equal(core.sampleTool(state).wafers[2].out, -1);
  state = pick(state, 2, 0.5, 'back');
  const model = core.sampleTool(state);
  assert.equal(model.oversetIndex, null);
  assert.equal(model.wafers[2].set, true);
  assert.equal(model.wafers[2].out, 0);
  assert.equal(model.bindingIndex, 0);
  // The back edge does nothing to a wafer that is not pulled in too far.
  assert.deepEqual(outs(pick(state, 4, -1, 'back')), [2, 2, 0, 2, 2]);
});

test('taking the tension off, or changing the direction or the layout, lets every wafer go', () => {
  let state = line(core.createToolState({ tension: true }), 2);
  state = pick(state, 0, -1);
  assert.equal(core.sampleTool(state).oversetIndex, 0);
  for (const settings of [{ tension: false }, { direction: 'ccw' }, { layout: 'b' }]) {
    const next = core.sampleTool(core.updateTool(state, { type: 'configure', ...settings }));
    assert.equal(next.setCount, 0, JSON.stringify(settings));
    assert.equal(next.oversetIndex, null, JSON.stringify(settings));
  }
  // The same settings change nothing.
  assert.equal(core.sampleTool(core.updateTool(state, { type: 'configure', tension: true })).oversetIndex, 0);
  // Reset also takes the pick out.
  const reset = core.updateTool(state, { type: 'reset' });
  assert.deepEqual(core.sampleTool(reset).contact, { selected: 2, inserted: 0, out: null, edge: 'align', facing: 'down', at: null, windowEdge: null, part: null });
  assert.equal(core.sampleTool(reset).tension, true);
});

test('the plug can turn only with tension, all five staying, and none pulled in too far', () => {
  let state = core.createToolState({ tension: true });
  for (const i of core.bindingOrder('cw', 'a').slice(0, 4)) state = line(state, i);
  assert.equal(core.sampleTool(state).canTurn, false);
  const over = pick(state, 4, -1);
  assert.equal(core.sampleTool(over).canTurn, false);
  state = line(state, 4);
  assert.equal(core.sampleTool(state).canTurn, true);
  assert.equal(core.sampleTool(core.updateTool(state, { type: 'configure', tension: false })).canTurn, false);
});

test('where the pick touches the window: on the edge it pushes, and never inside the wafer', () => {
  // Wafer 1 sticks out upward; its window edges are at out - 3 and out + 9.
  assert.equal(core.pickEdgeHeight(0, 'align', 2), -1);
  assert.equal(core.pickEdgeHeight(0, 'back', -1), 8);
  // Wafer 2 sticks out downward; the edge that moves it up is at 5 - out.
  assert.equal(core.pickEdgeHeight(1, 'align', 2), 3);
  assert.equal(core.pickEdgeHeight(1, 'back', -1), -6);
  let state = core.createToolState({ tension: true });
  assert.equal(core.sampleTool(state).contact.at, null);
  state = rest(state, 2);
  assert.equal(core.sampleTool(state).contact.at, 0);
  state = pick(state, 2, 1);
  assert.equal(core.sampleTool(state).contact.at, -1);
  // A wafer that stays cannot be pushed: the pick stays on its edge, or moves off it.
  state = rest(pick(state, 2, 0), 2);
  state = pick(rest(state, 0), 2, -1);
  assert.equal(core.sampleTool(state).contact.at, -2);
  state = pick(state, 2, 1);
  assert.equal(core.sampleTool(state).contact.at, -1);
  // Every place, every wafer, both edges, both ways the tip points: the pick
  // is in the window or on its edge.
  for (let i = 0; i < 5; i += 1) for (const edge of ['align', 'back']) for (const facing of ['down', 'up']) for (let out = -3; out <= 2; out += 0.25) {
    for (const tension of [false, true]) {
      const model = core.sampleTool(core.updateTool(core.createToolState({ tension }), { type: 'contact', selected: i, inserted: 1, out, edge, facing }));
      const w = model.wafers[i], low = core.pickEdgeHeight(i, w.side === 'up' ? 'align' : 'back', w.out), at = model.contact.at;
      assert.ok(at >= low - 1e-9 && at <= low + core.WINDOW_HEIGHT + 1e-9, `${i} ${edge} ${out} ${tension}: ${at} outside ${low}`);
      assert.ok(w.out >= core.PICK_RANGE[0] && w.out <= core.REST && w.springLength > 0);
      // The edge it touches is the lower one exactly when its height is the low edge.
      assert.equal(model.contact.windowEdge === 'lower', Math.abs(core.pickEdgeHeight(i, model.contact.edge, 0) - core.pickEdgeHeight(i, w.side === 'up' ? 'align' : 'back', 0)) < 1e-9);
    }
  }
});

// The tip of the hook points down at first and is turned over by hand only.
// The tip pushes the edge it points to; the back of the pick the other one.
// The wafer moves the same either way.
const face = (state, facing) => core.updateTool(state, { type: 'face', facing });
const touch = state => { const c = core.sampleTool(state).contact; return [c.facing, c.windowEdge, c.part]; };
test('the tip points down at first; with it, wafers 1, 3, 5 are lined up by the tip and 2, 4 by the back', () => {
  const state = core.createToolState({ tension: true });
  assert.equal(core.sampleTool(state).contact.facing, 'down');
  assert.deepEqual(core.FACINGS, ['down', 'up']);
  // Wafer 3 (up): moved down by the lower edge, which the tip points to.
  assert.deepEqual(touch(pick(state, 2, 1)), ['down', 'lower', 'tip']);
  // Wafer 2 (down): moved up by the upper edge; the back of the pick pushes it.
  assert.deepEqual(touch(pick(state, 1, 1)), ['down', 'upper', 'back']);
  // Resting, the pick lies on the edge that moves the wafer next.
  assert.deepEqual(touch(rest(state, 2)), ['down', 'lower', 'tip']);
  assert.deepEqual(touch(rest(state, 1)), ['down', 'upper', 'back']);
});

test('turned over by hand: the tip pushes up and the back pushes down, and nothing else changes', () => {
  let state = face(core.createToolState({ tension: true }), 'up');
  assert.deepEqual(touch(pick(state, 2, 1)), ['up', 'lower', 'back']);
  assert.deepEqual(touch(pick(state, 1, 1)), ['up', 'upper', 'tip']);
  // Moving the pick keeps the way the tip points, until it is turned again.
  state = pick(state, 2, 1);
  assert.equal(core.sampleTool(rest(state, 4)).contact.facing, 'up');
  // The wafers move the same: the pinched wafer stays with the back as with the tip.
  for (const facing of ['down', 'up']) {
    let s = face(core.createToolState({ tension: true }), facing);
    s = pick(s, 2, 0);
    assert.equal(core.sampleTool(s).setCount, 1, facing);
    assert.deepEqual(outs(rest(s, 2)), [2, 2, 0, 2, 2], facing);
  }
});

test('turning the pick over stops it pushing, keeps what stays and what is pulled in too far, and clears "just lined up"', () => {
  let state = pick(core.createToolState({ tension: true }), 2, 0);
  assert.equal(core.sampleTool(state).justSet, 2);
  state = face(state, 'up');
  let model = core.sampleTool(state);
  assert.deepEqual([model.contact.out, model.contact.facing, model.justSet, model.setCount], [null, 'up', null, 1]);
  // No longer just lined up: going on with the pick does not pull it too far.
  assert.equal(core.sampleTool(pick(state, 2, -1)).setCount, 1);
  // Pulled in too far stays so after turning over; without tension the wafer goes back.
  let over = face(pick(state, 0, -1), 'down');
  assert.equal(core.sampleTool(over).oversetIndex, 0);
  const loose = face(pick(core.createToolState(), 2, 0), 'up');
  assert.deepEqual(outs(loose), [2, 2, 2, 2, 2]);
  // Start over points the tip down again; the same way changes nothing.
  assert.equal(core.sampleTool(core.updateTool(over, { type: 'reset' })).contact.facing, 'down');
  assert.equal(JSON.stringify(face(over, 'down')), JSON.stringify(face(face(over, 'down'), 'down')));
  assert.throws(() => face(over, 'left'), RangeError);
  assert.throws(() => core.updateTool(over, { type: 'contact', selected: 0, inserted: 1, out: null, facing: 'sideways' }), RangeError);
});

// Pushed back from too far, by the edge on the spring side of the window:
// the back of the pick when the tip points away from it, the tip when it
// points to it. Wafers 1, 3, 5 (up) and 2, 4 (down).
for (const [i, direction, upperEdgeBack] of [[2, 'cw', true], [1, 'ccw', false]]) {
  test(`pulled in too far and pushed back, wafer ${i + 1}: by the back with the tip one way, by the tip the other way`, () => {
    for (const facing of ['down', 'up']) {
      let state = core.createToolState({ tension: true, direction });
      // Layout A counterclockwise pinches 5 first, then 2.
      if (direction === 'ccw') state = line(state, 4);
      state = face(state, facing);
      state = rest(pick(state, i, -2), i);
      let model = core.sampleTool(state);
      assert.equal(model.oversetIndex, i, facing);
      // Resting, it lies on the other edge, ready to push back.
      const expectedEdge = upperEdgeBack ? 'upper' : 'lower';
      const expectedPart = (expectedEdge === 'lower') === (facing === 'down') ? 'tip' : 'back';
      assert.deepEqual(touch(state), [facing, expectedEdge, expectedPart]);
      state = pick(state, i, -1, 'back');
      model = core.sampleTool(state);
      assert.deepEqual([model.wafers[i].out, model.contact.part], [-1, expectedPart], facing);
      state = pick(state, i, 0, 'back');
      model = core.sampleTool(state);
      assert.deepEqual([model.oversetIndex, model.wafers[i].set], [null, true], facing);
    }
  });
}

test('the state is never changed in place, and bad input is refused', () => {
  const state = core.createToolState({ tension: true });
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.set) && Object.isFrozen(state.contact));
  const before = JSON.stringify(state);
  pick(state, 2, 0);
  assert.equal(JSON.stringify(state), before);
  assert.throws(() => core.createToolState({ tension: 'on' }), TypeError);
  assert.throws(() => core.createToolState({ direction: 'up' }), RangeError);
  assert.throws(() => core.createToolState({ layout: 'c' }), RangeError);
  assert.throws(() => core.createToolState({ tool: 'rake' }), RangeError);
  assert.throws(() => pick(state, 5, 0), RangeError);
  assert.throws(() => pick(state, 2, 3), RangeError);
  assert.throws(() => pick(state, 2, -3.5), RangeError);
  assert.throws(() => pick(state, 2, 0, 'side'), RangeError);
  assert.throws(() => core.updateTool(state, { type: 'shake' }), RangeError);
  assert.throws(() => core.sampleTool({ ...state, set: [true, false, false, false, false], tension: false }), RangeError);
  assert.throws(() => core.sampleTool({ ...state, overset: [0.5, null, null, null, null] }), RangeError);
  assert.throws(() => core.bindingOrder('cw', 'z'), RangeError);
});

// ---- The ball pick: raking ----
// One stroke: in at the back, pressed up or down, drawn out to the front.
const ballState = (options = {}) => core.createToolState({ tool: 'ball', tension: true, ...options });
const stroke = (state, press, force) => core.rakeStroke(state, press, force);
const ballAt = (state, at, press, force) => core.updateTool(state, force ? { type: 'ball', at, press, force } : { type: 'ball', at, press });
const setOf = state => core.sampleTool(state).wafers.map(w => (w.set ? 1 : 0)).join('');

test('the ball pick: the teaching values, no switch for the tip, and it starts outside the lock', () => {
  assert.equal(core.BALL_R * 2 < core.WINDOW_HEIGHT, true);
  assert.deepEqual(core.BALL_RANGE, [-12, 128]);
  assert.deepEqual([core.BALL_REACH, core.BALL_PAST, core.BALL_REST], [5, 1, 1]);
  assert.deepEqual(core.PRESSES, ['up', 'down']);
  assert.deepEqual(core.STRENGTHS, ['light', 'heavy']);
  assert.deepEqual(core.FORCES, ['light', 'firm']);
  const model = core.sampleTool(ballState());
  assert.equal(model.tool, 'ball');
  assert.deepEqual([model.ball.at, model.ball.press, model.ball.result, model.ball.nearest, model.ball.under], [-12, null, null, 0, false]);
  assert.deepEqual([model.strength, model.force], ['light', 'light']);
  // Only the hook goes into one window or is turned over.
  assert.throws(() => core.updateTool(ballState(), { type: 'face', facing: 'up' }), RangeError);
  assert.throws(() => core.updateTool(ballState(), { type: 'contact', selected: 0, inserted: 1, out: 0 }), RangeError);
  assert.throws(() => ballAt(core.createToolState({ tension: true }), 100, 'up'), RangeError);
  // The force of a stroke comes from the ball, not from a switch.
  assert.equal(core.updateTool(ballState(), { type: 'configure', force: 'firm' }).force, 'light');
  assert.throws(() => ballAt(ballState(), 100, 'up', 'hard'), RangeError);
  // Resting, the ball passes through every window as the wafers rest.
  for (let i = 0; i < 5; i += 1) {
    const e = core.windowEdges(i, core.REST);
    assert.ok(e.low <= core.BALL_REST - core.BALL_R && core.BALL_REST + core.BALL_R <= e.high, 'wafer ' + (i + 1));
  }
});

test('how hard the ball is pressed: from how far it is pushed, light from 1 step and firm from 3, never from the speed', () => {
  assert.deepEqual(core.BALL_PRESS, { light: 1, firm: 3 });
  assert.ok(Object.isFrozen(core.BALL_PRESS));
  // Starting from not pressed.
  assert.deepEqual([0, 0.99, 1, 2.99, 3, 6].map(a => core.ballForce(a, null)), [null, null, 'light', 'light', 'firm', 'firm']);
  // Pressed: it lets go under half a step, and turns light half a step under firm.
  assert.deepEqual([0.49, 0.5, 2.6].map(a => core.ballForce(a, 'light')), [null, 'light', 'light']);
  assert.deepEqual([2.49, 2.5, 0.49].map(a => core.ballForce(a, 'firm')), ['light', 'firm', null]);
  assert.throws(() => core.ballForce(-1, null), RangeError);
  assert.throws(() => core.ballForce(Number.NaN, null), RangeError);
  assert.throws(() => core.ballForce(1, 'hard'), RangeError);
});

test('the ball pick goes in without pressing, rakes as it is drawn out, and stops where it is let go', () => {
  // Put in to the back without pressing: nothing moves, nothing stays.
  let state = ballAt(ballState(), 128, null);
  let model = core.sampleTool(state);
  assert.deepEqual([model.ball.at, model.wafers.map(w => w.out), model.setCount, state.ball.result], [128, [2, 2, 2, 2, 2], 0, null]);
  // Pressed down lightly there and drawn out to wafer 3: it lines up and stays.
  state = ballAt(state, 128, 'down', 'light');
  state = ballAt(state, 60, 'down');
  assert.deepEqual([setOf(state), state.force], ['00100', 'light']);
  // Let go there: it stays at 60, pressing nothing.
  state = ballAt(state, 60, null);
  assert.deepEqual([state.ball.at, state.ball.press], [60, null]);
  // Pressed firmly: the force of the stroke is firm until another is pressed.
  state = ballAt(ballAt(state, 128, null), 128, 'down', 'firm');
  assert.equal(state.force, 'firm');
  state = ballAt(state, -12, 'down');
  assert.deepEqual([core.sampleTool(state).oversetIndex, state.ball.result.kind], [0, 'overset']);
  state = ballAt(state, -12, null);
  assert.equal(state.force, 'firm');
  // One stroke with the keys ends outside the lock, let go.
  const keyed = stroke(ballState(), 'down');
  assert.deepEqual([keyed.ball.at, keyed.ball.press, keyed.force, setOf(keyed)], [-12, null, 'light', '00100']);
  assert.equal(stroke(ballState(), 'down', 'firm').force, 'firm');
  assert.throws(() => stroke(ballState(), 'down', 'hard'), RangeError);
});

test('the ball pick, light tension and a light stroke: the pinched wafer lines up, one each stroke, and only the right way', () => {
  // Layout A clockwise pinches 3, 1, 4, 2, 5. Wafers 1, 3, 5 line up when
  // pushed down, 2 and 4 when pushed up.
  let state = ballState();
  state = stroke(state, 'down');
  assert.equal(setOf(state), '00100');
  assert.deepEqual(state.ball.result, { index: 2, kind: 'set' });
  // Wafer 1 is pinched next, but it does not line up in the same stroke.
  assert.equal(core.sampleTool(state).bindingIndex, 0);
  // Pressed up, wafer 1 (pinched) is pushed away from the middle: nothing moves.
  state = stroke(state, 'up');
  assert.equal(setOf(state), '00100');
  assert.deepEqual(state.ball.result, { index: 0, kind: 'wrong' });
  state = stroke(state, 'down');
  assert.equal(setOf(state), '10100');
  // Wafer 4 is pinched now: pressing down does nothing, up lines it up.
  state = stroke(state, 'down');
  assert.deepEqual([setOf(state), state.ball.result.kind], ['10100', 'wrong']);
  state = stroke(state, 'up');
  state = stroke(state, 'up');
  assert.equal(setOf(state), '11110');
  state = stroke(state, 'down');
  const done = core.sampleTool(state);
  assert.deepEqual([done.setCount, done.canTurn, done.order.map(i => i + 1)], [5, true, [3, 1, 4, 2, 5]]);
  // Five strokes when they take turns as the pinched wafer needs: down, down, up, up, down.
  let quick = ballState();
  for (const press of ['down', 'down', 'up', 'up', 'down']) quick = stroke(quick, press);
  assert.equal(core.sampleTool(quick).canTurn, true);
});

test('the ball pick: while it passes, a wafer it pushes toward the middle follows it and goes back after; a wafer that stays does not move', () => {
  // Without tension nothing stays.
  let free = core.createToolState({ tool: 'ball' });
  free = ballAt(free, 128, 'down');
  // At wafer 5 (pushed down toward the middle): lined up while the ball is there.
  free = ballAt(free, 121, 'down');
  let model = core.sampleTool(free);
  assert.deepEqual([model.wafers[4].out, model.wafers[4].raked, model.ball.under, model.ball.nearest], [0, true, true, 4]);
  // At wafer 4 (pushed down is away from the middle): at its stop.
  free = ballAt(free, 96, 'down');
  model = core.sampleTool(free);
  assert.deepEqual(model.wafers.map(w => w.out), [2, 2, 2, 2, 2]);
  assert.equal(core.sampleTool(stroke(free, 'down')).setCount, 0);
  // A firm stroke takes a free wafer past the middle while it passes.
  model = core.sampleTool(ballAt(ballAt(ballAt(free, 128, null), 128, 'down', 'firm'), 72, 'down'));
  assert.equal(model.wafers[2].out, -core.BALL_PAST);
  // With tension, a wafer that is not pinched also goes back after the ball.
  let state = ballAt(ballState(), 128, 'down');
  state = ballAt(state, 120, 'down');
  assert.deepEqual([core.sampleTool(state).wafers[4].out, core.sampleTool(state).bindingIndex], [0, 2]);
  state = ballAt(state, 100, 'down');
  assert.equal(core.sampleTool(state).wafers[4].out, 2);
  // Wafer 3 is pinched: reached, it lines up and stays.
  state = ballAt(state, 76, 'down');
  assert.deepEqual([core.sampleTool(state).wafers[2].set, state.ball.result], [true, { index: 2, kind: 'set' }]);
  state = ballAt(state, -12, 'down');
  assert.deepEqual(core.sampleTool(state).wafers.map(w => w.out), [2, 2, 0, 2, 2]);
  // The ball touches the edge it presses on a wafer it moves; it stays inside every window.
  const over = stroke(ballState(), 'down', 'firm');
  for (const [base, force] of [[ballState(), 'light'], [ballState(), 'firm'], [over, 'firm'], [core.updateTool(over, { type: 'configure', strength: 'heavy' }), 'light']]) for (const press of ['up', 'down']) for (let at = -12; at <= 128; at += 1) {
    const m = core.sampleTool(ballAt(ballAt(ballAt(base, 128, null), 128, press, force), at, press));
    for (let i = 0; i < 5; i += 1) {
      if (Math.abs(at - core.POSITIONS[i]) > core.BALL_R * 3) continue;
      const e = core.windowEdges(i, m.wafers[i].out), h = m.ball.height;
      assert.ok(h - core.BALL_R >= e.low - 1e-9 && h + core.BALL_R <= e.high + 1e-9, `${press} at ${at}, wafer ${i + 1}`);
      if (Math.abs(at - core.POSITIONS[i]) < 1e-9 && m.wafers[i].raked && press === core.middleWay(i)) assert.ok(Math.abs((press === 'up' ? e.high - h : h - e.low) - core.BALL_R) < 1e-9);
    }
  }
});

test('the ball pick, a firm stroke: the pinched wafer is pulled in too far, whatever the tension; raked the other way, it goes back and stays', () => {
  for (const strength of core.STRENGTHS) {
    let state = stroke(ballState({ strength }), 'down', 'firm');
    let model = core.sampleTool(state);
    assert.deepEqual([model.oversetIndex, model.wafers[2].out, model.setCount, state.ball.result.kind], [2, -1, 0, 'overset'], strength);
    // Raked the same way again: it is already past the middle; nothing more.
    state = stroke(state, 'down', 'firm');
    assert.deepEqual([core.sampleTool(state).oversetIndex, state.ball.result.kind], [2, 'wrong']);
    // Raked up (from the other side) with a firm stroke and light tension, or a light stroke: back to the middle, and it stays.
    const back = stroke(core.updateTool(state, { type: 'configure', strength: 'light' }), 'up', strength === 'heavy' ? 'light' : 'firm');
    model = core.sampleTool(back);
    assert.deepEqual([model.oversetIndex, model.setCount, model.wafers[2].set, back.ball.result.kind], [null, 1, true, 'back'], strength);
  }
});

test('the ball pick, heavy tension and a light stroke: the pinched wafer is stiff and does not move (an inference of this model)', () => {
  let state = ballState({ strength: 'heavy' });
  state = stroke(state, 'down');
  let model = core.sampleTool(state);
  assert.deepEqual([model.setCount, model.oversetIndex, state.ball.result], [0, null, { index: 2, kind: 'stiff' }]);
  // While the ball is at it, it stays where its spring holds it.
  model = core.sampleTool(ballAt(ballAt(state, 128, null), 72, 'down'));
  assert.equal(model.wafers[2].out, core.REST);
  // Changing the tension or the stroke keeps what stays; lighter tension lets it line up.
  state = stroke(core.updateTool(state, { type: 'configure', strength: 'light' }), 'down');
  assert.equal(setOf(state), '00100');
  state = core.updateTool(state, { type: 'configure', strength: 'heavy' });
  assert.equal(setOf(state), '00100');
  // A firm stroke under heavy tension: pulled in too far.
  state = stroke(state, 'down', 'firm');
  assert.equal(core.sampleTool(state).oversetIndex, 0);
  // Heavy tension and a light stroke: the wafer pulled in too far does not come back either.
  state = stroke(state, 'up', 'light');
  assert.deepEqual([core.sampleTool(state).oversetIndex, state.ball.result.kind], [0, 'stiff']);
});

test('the ball pick: taking the tension off lets every wafer go; a new tool takes the pick out but keeps what stays', () => {
  let state = stroke(stroke(ballState(), 'down'), 'down');
  assert.equal(setOf(state), '10100');
  // The hook picks up where the ball left off.
  let hook = core.updateTool(state, { type: 'configure', tool: 'hook' });
  let model = core.sampleTool(hook);
  assert.deepEqual([model.tool, model.setCount, model.contact.inserted, model.ball], ['hook', 2, 0, null]);
  hook = line(hook, 3);
  // And back to the ball, which starts outside the lock.
  state = core.updateTool(hook, { type: 'configure', tool: 'ball' });
  model = core.sampleTool(state);
  assert.deepEqual([model.setCount, model.ball.at, model.ball.press], [3, -12, null]);
  // Without tension, everything goes back.
  state = core.updateTool(state, { type: 'configure', tension: false });
  assert.equal(setOf(state), '00000');
  // Without tension a stroke moves nothing for good.
  assert.equal(setOf(stroke(state, 'down')), '00000');
  // Reset keeps the tool and takes the ball out of the lock.
  const reset = core.updateTool(ballAt(state, 40, 'up', 'firm'), { type: 'reset' });
  assert.deepEqual([reset.tool, reset.ball.at, reset.ball.press, reset.force], ['ball', -12, null, 'light']);
  // Bad input.
  assert.throws(() => ballAt(ballState(), 130, 'up'), RangeError);
  assert.throws(() => ballAt(ballState(), 50, 'left'), RangeError);
  assert.throws(() => core.createToolState({ strength: 'medium' }), RangeError);
  assert.throws(() => core.createToolState({ force: 'soft' }), RangeError);
  assert.throws(() => core.rakeStroke(ballState(), 'sideways'), RangeError);
  // Never changed in place; no randomness.
  const before = ballState(), text = JSON.stringify(before);
  stroke(before, 'down');
  assert.equal(JSON.stringify(before), text);
  assert.ok(Object.isFrozen(before.ball));
  assert.equal(JSON.stringify(stroke(ballState(), 'down')), JSON.stringify(stroke(ballState(), 'down')));
});
// One wafer at a time, the half diamond moves as the hook does, and the
// diamond rakes as the ball pick does: the same actions give the same results
// (only the name of the tool differs; the half diamond can also rake, so it
// carries a ball).
test('the half diamond gives the same results as the hook, and the diamond as the ball pick', () => {
  const same = (a, b) => { const x = core.sampleTool(a), y = core.sampleTool(b); delete x.tool; delete y.tool; if (a.tool === 'hook') { delete x.ball; delete y.ball; } assert.deepEqual(x, y); };
  for (const [direction, layout] of [['cw', 'a'], ['ccw', 'a'], ['cw', 'b'], ['ccw', 'b']]) {
    // One wafer at a time: line up, push past the middle, push back, turn the tip over.
    let h = core.createToolState({ tension: true, direction, layout, tool: 'hook' });
    let d = core.createToolState({ tension: true, direction, layout, tool: 'half-diamond' });
    const hookSteps = [
      s => core.updateTool(s, { type: 'contact', selected: 2, inserted: 1, out: null }),
      s => core.updateTool(s, { type: 'contact', selected: 2, inserted: 1, out: 1 }),
      s => core.updateTool(s, { type: 'contact', selected: 2, inserted: 1, out: 0 }),
      s => core.updateTool(s, { type: 'contact', selected: 2, inserted: 1, out: null }),
      s => core.updateTool(s, { type: 'face', facing: 'up' }),
      s => core.updateTool(s, { type: 'contact', selected: 0, inserted: 1, out: -2 }),
      s => core.updateTool(s, { type: 'contact', selected: 0, inserted: 1, out: null }),
      s => core.updateTool(s, { type: 'contact', selected: 0, inserted: 1, out: 0 }),
      s => core.updateTool(s, { type: 'configure', strength: 'heavy' }),
      s => core.updateTool(s, { type: 'reset' })
    ];
    for (const step of hookSteps) { h = step(h); d = step(d); same(h, d); }
    // Raking: light and firm strokes both ways, heavy tension, the arrow keys.
    let b = core.createToolState({ tension: true, direction, layout, tool: 'ball' });
    let m = core.createToolState({ tension: true, direction, layout, tool: 'diamond' });
    const rakeSteps = [
      s => core.updateTool(s, { type: 'ball', at: 128, press: null }),
      s => core.updateTool(s, { type: 'ball', at: 128, press: 'down', force: 'light' }),
      s => core.updateTool(s, { type: 'ball', at: 40, press: 'down' }),
      s => core.updateTool(s, { type: 'ball', at: -12, press: null }),
      s => core.rakeStroke(s, 'up', 'firm'),
      s => core.rakeStroke(s, 'down'),
      s => core.updateTool(s, { type: 'configure', strength: 'heavy' }),
      s => core.rakeStroke(s, 'up'),
      s => core.rakeStroke(s, 'down', 'firm'),
      s => core.updateTool(s, { type: 'configure', tension: false })
    ];
    for (const step of rakeSteps) { b = step(b); m = step(m); same(b, m); }
  }
  // The diamond does not go into one window, and the hook does not rake.
  assert.throws(() => core.updateTool(core.createToolState({ tool: 'diamond' }), { type: 'face', facing: 'up' }), RangeError);
  assert.throws(() => core.updateTool(core.createToolState({ tool: 'hook' }), { type: 'ball', at: 10, press: null }), RangeError);
  assert.deepEqual(['hook', 'half-diamond', 'ball', 'diamond'].map(core.toolCanRake), [false, true, true, true]);
});

// The half diamond also rakes, as the ball pick does, but its peak is on one
// side: a stroke touches only the edges on the side the peak points to.
test('the half diamond rakes only the edges on the side of its peak; turned over, the other edges', () => {
  for (const [direction, layout] of [['cw', 'a'], ['ccw', 'a'], ['cw', 'b'], ['ccw', 'b']]) {
    const order = core.bindingOrder(direction, layout);
    const first = order[0], way = core.SIDES[first] === 'up' ? 'down' : 'up';
    // Facing the way that moves the pinched wafer: a light stroke sets it, as with the ball.
    let hd = core.createToolState({ tension: true, direction, layout, tool: 'half-diamond' });
    if (way === 'up') hd = core.updateTool(hd, { type: 'face', facing: 'up' });
    let ball = core.createToolState({ tension: true, direction, layout, tool: 'ball' });
    hd = core.rakeStroke(hd, way); ball = core.rakeStroke(ball, way);
    assert.deepEqual(hd.set, ball.set);
    assert.equal(hd.set[first], true);
    // Facing the other way, the same stroke presses nothing: no wafer moves.
    let other = core.createToolState({ tension: true, direction, layout, tool: 'half-diamond' });
    if (way === 'down') other = core.updateTool(other, { type: 'face', facing: 'up' });
    const pressed = core.updateTool(core.updateTool(other, { type: 'ball', at: 128, press: null }), { type: 'ball', at: 128, press: way });
    assert.equal(pressed.ball.press, null);
    assert.equal(core.sampleTool(pressed).raking, true);
    const after = core.rakeStroke(other, way);
    assert.ok(after.set.every(s => !s), direction + layout);
    // Turned over, the other edges: the stroke that did nothing now sets it.
    const turned = core.rakeStroke(core.updateTool(other, { type: 'face', facing: way }), way);
    assert.equal(turned.set[first], true);
  }
  // A numbered circle puts it into one window again (it stops raking); raking takes it out of the window.
  let s = core.createToolState({ tension: true, tool: 'half-diamond' });
  s = core.updateTool(s, { type: 'ball', at: 60, press: null });
  assert.deepEqual([core.sampleTool(s).raking, s.contact.inserted], [true, 0]);
  s = core.updateTool(s, { type: 'contact', selected: 2, inserted: 1, out: null });
  assert.deepEqual([core.sampleTool(s).raking, s.ball.at, s.contact.inserted], [false, -12, 1]);
  s = core.updateTool(s, { type: 'ball', at: 70, press: null });
  assert.deepEqual([core.sampleTool(s).raking, s.contact.inserted], [true, 0]);
  // Waiting outside the lock, it is not raking (drawn as waiting, as the hook).
  assert.equal(core.sampleTool(core.createToolState({ tool: 'half-diamond' })).raking, false);
  assert.equal(core.sampleTool(core.createToolState({ tool: 'ball' })).raking, true);
});
