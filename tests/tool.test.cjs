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
  assert.deepEqual(core.TOOL_KINDS, ['hook']);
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
  assert.deepEqual(core.sampleTool(reset).contact, { selected: 2, inserted: 0, out: null, edge: 'align', tip: null });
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

test('where the tip of the pick is: on the edge it pushes, and never inside the wafer', () => {
  // Wafer 1 sticks out upward; its window edges are at out - 3 and out + 9.
  assert.equal(core.pickEdgeHeight(0, 'align', 2), -1);
  assert.equal(core.pickEdgeHeight(0, 'back', -1), 8);
  // Wafer 2 sticks out downward; the edge that moves it up is at 5 - out.
  assert.equal(core.pickEdgeHeight(1, 'align', 2), 3);
  assert.equal(core.pickEdgeHeight(1, 'back', -1), -6);
  let state = core.createToolState({ tension: true });
  assert.equal(core.sampleTool(state).contact.tip, null);
  state = rest(state, 2);
  assert.equal(core.sampleTool(state).contact.tip, 0);
  state = pick(state, 2, 1);
  assert.equal(core.sampleTool(state).contact.tip, -1);
  // A wafer that stays cannot be pushed: the tip stays on its edge, or moves off it.
  state = rest(pick(state, 2, 0), 2);
  state = pick(rest(state, 0), 2, -1);
  assert.equal(core.sampleTool(state).contact.tip, -2);
  state = pick(state, 2, 1);
  assert.equal(core.sampleTool(state).contact.tip, -1);
  // Every place, every wafer, both edges: the tip is in the window or on its edge.
  for (let i = 0; i < 5; i += 1) for (const edge of ['align', 'back']) for (let out = -3; out <= 2; out += 0.25) {
    for (const tension of [false, true]) {
      const model = core.sampleTool(pick(core.createToolState({ tension }), i, out, edge));
      const w = model.wafers[i], low = core.pickEdgeHeight(i, w.side === 'up' ? 'align' : 'back', w.out), tip = model.contact.tip;
      assert.ok(tip >= low - 1e-9 && tip <= low + core.WINDOW_HEIGHT + 1e-9, `${i} ${edge} ${out} ${tension}: ${tip} outside ${low}`);
      assert.ok(w.out >= core.PICK_RANGE[0] && w.out <= core.REST && w.springLength > 0);
    }
  }
});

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
