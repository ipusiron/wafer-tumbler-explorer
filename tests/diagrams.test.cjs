'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// A very small stand-in for the SVG DOM: enough for diagrams.js to draw a key.
function node(tag) {
  const self = {
    tag, attrs: {}, childNodes: [], textContent: '',
    setAttribute(k, v) { self.attrs[k] = String(v); },
    getAttribute(k) { return self.attrs[k]; },
    removeAttribute(k) { delete self.attrs[k]; },
    appendChild(child) { child.parent = self; self.childNodes.push(child); return child; },
    insertBefore(child, ref) { self.childNodes = self.childNodes.filter(c => c !== child); child.parent = self; self.childNodes.splice(self.childNodes.indexOf(ref), 0, child); return child; },
    replaceChildren() { self.childNodes = []; },
    remove() { if (self.parent) self.parent.childNodes = self.parent.childNodes.filter(c => c !== self); },
    querySelector(selector) {
      const part = selector.match(/data-part="([^"]+)"/);
      const walk = list => { for (const c of list) { if (part ? c.attrs['data-part'] === part[1] : (selector === ':scope > rect' && c.tag === 'rect')) return c; if (!selector.startsWith(':scope')) { const found = walk(c.childNodes); if (found) return found; } } return null; };
      return walk(self.childNodes);
    }
  };
  return self;
}

function load() {
  const context = { document: { createElementNS: (ns, tag) => node(tag) } };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(read('core.js'), context);
  vm.runInContext(read('diagrams.js'), context);
  return context;
}

// The points of the blade outline, turned back into key units.
function bladePoints(svg, x0, center, sx, sy) {
  const blade = svg.querySelector('[data-part="key-blade"]');
  const numbers = blade.attrs.d.match(/-?\d+(\.\d+)?/g).map(Number);
  const points = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) points.push({ x: (numbers[i] - x0) / sx, y: (center - numbers[i + 1]) / sy });
  return points;
}

for (const [name, icon, x0, center, sx, sy] of [['the picture in "Make your own key"', false, 68, 36, 1, 8 / 3], ['the picture on a key button', true, 0, 0, 1, 3]]) {
  test('the blade drawn in ' + name + ' follows the edges of the core exactly', () => {
    const context = load();
    // Both kinds of key, both ways up.
    for (const cut of [{ type: 'split', flipped: false }, { type: 'split', flipped: true }, { type: 'reversible', flipped: false }, { type: 'reversible', flipped: true }])
    for (const key of [[3, 5, 2, 4, 3], [3, 5, 1, 4, 3], [3, 5, 3, 4, 3], [1, 1, 1, 1, 1], [5, 5, 5, 5, 5]]) {
      const svg = node('svg');
      context.WaferDiagrams.renderKey(svg, key, 'key', icon, cut);
      const drawn = bladePoints(svg, x0, center, sx, sy);
      const upper = context.WaferCore.edgeProfile(key, 'upper', cut);
      const lower = context.WaferCore.edgeProfile(key, 'lower', cut);
      // The outline starts along the upper edge to the tip, then runs back
      // along the lower edge (heights below the middle are negative).
      const expected = upper.concat(lower.slice(0, -1).reverse().map(p => ({ x: p.x, y: -p.y })));
      expected.forEach((p, i) => {
        assert.ok(Math.abs(drawn[i].x - p.x) < 0.01 && Math.abs(drawn[i].y - p.y) < 0.01, key + ' point ' + i + ': ' + JSON.stringify(drawn[i]) + ' vs ' + JSON.stringify(p));
      });
      // After the blade: shoulder, neck, and bow, all left of the shoulder (x <= 0).
      drawn.slice(expected.length).forEach(p => assert.ok(p.x <= 0.01, key + ' ' + JSON.stringify(p)));
    }
  });
}

test('the two front views (wafer and keyway) share one frame: circles, grooves, keyway, and the key outline match, turned or not', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const get = (svg, part) => { const found = svg.querySelector('[data-part="' + part + '"]'); assert.ok(found, part); return found.attrs; };
  for (const [insertion, angle] of [[0, 0], [1, 0], [1, 45], [1, 90]]) for (const tight of [false, true]) {
    const state = { key: [3, 5, 2, 4, 3], insertion, angle, selected: 2, lang: 'ja', tight, cut: { type: 'reversible', flipped: false } };
    const front = node('svg'), keyway = node('svg');
    D.renderFront(front, state); D.renderKeyway(keyway, state);
    const label = insertion + '/' + angle + '/' + tight;
    // Same viewBox, so the drawings sit in the same place on the screen.
    assert.equal(front.attrs.viewBox, keyway.attrs.viewBox, label);
    for (const part of ['housing-face', 'plug-face', 'rotating-group', 'groove-upper-face', 'groove-lower-face', 'keyway-outline']) {
      const a = get(front, part), b = get(keyway, part);
      for (const k of ['cx', 'cy', 'r', 'transform', 'x', 'y', 'width', 'height', 'd']) assert.equal(a[k], b[k], label + ' ' + part + ' ' + k);
    }
    assert.equal(get(front, 'housing-face').r, String(core.HOUSING * 8));
    assert.equal(get(front, 'plug-face').r, String(core.R * 8));
    assert.equal(get(front, 'rotating-group').transform, 'rotate(' + angle + ' 250 215)');
    if (insertion) {
      // The key: the same thickness and place across; its height is read
      // where each view cuts it (at the wafer, or at the face of the lock).
      const a = get(front, 'key-section'), b = get(keyway, 'key-section');
      assert.deepEqual([a.x, a.width], [b.x, b.width], label);
      assert.equal(Number(a.width), core.KEY_HALF_THICKNESS * 2 * 8);
      const atFace = core.keySection(state.key, 0, state.cut), atWafer = core.keySection(state.key, 72, state.cut);
      assert.equal(Number(b.y), 215 - atFace.top * 8);
      assert.equal(Number(a.y), 215 - atWafer.top * 8);
    }
  }
});

test('the side view and the keyway view use the same points, for the kind and the way up chosen', () => {
  const src = read('diagrams.js');
  assert.match(src, /keyShape\(svg, m\.key, keyX, base, sx, sy, \{[^}]*cut: m\.cut \}\)/);
  assert.match(src, /c\.keySection\(m\.key, c\.TIP \* \(1 - m\.insertion\), m\.cut\)/);
  assert.match(src, /c\.keySection\(m\.key, wafer\.x - translation, m\.cut\)/);
  assert.match(src, /core\(\)\.sample\(key, insertion, cut, state\.lock\)/);
});

// Every node below svg whose data-part is part.
function parts(svg, part) {
  const out = [];
  const walk = list => list.forEach(c => { if (c.attrs['data-part'] === part) out.push(c); walk(c.childNodes); });
  walk(svg.childNodes);
  return out;
}

test('the count chart: a block for each wafer with its two ways up, the ticks for the steps, the notes, and the product', () => {
  const context = load(), c = context.WaferCore;
  const draw = (options, lang = 'ja', columns = 0) => {
    const svg = node('svg');
    context.WaferDiagrams.renderCount(svg, { count: c.countKeyDiffers(options), lang, columns });
    return svg;
  };
  const strong = svg => parts(svg, 'count-wafer').map(g => g.attrs['data-side'] + ':' + g.attrs['data-strong']);
  const texts = (svg, part) => parts(svg, part).map(t => t.textContent);
  // Double-sided, either way per wafer, split key: both ways drawn strong, 2 × 5 = 10.
  let svg = draw({ orientation: 'free', keyType: 'split' });
  assert.equal(parts(svg, 'count-block').length, 5);
  assert.deepEqual(strong(svg), Array(5).fill(['up:true', 'down:true']).flat());
  assert.equal(parts(svg, 'count-step').length, 5 * 2 * 5);
  assert.deepEqual(texts(svg, 'count-ways'), Array(5).fill('出る側2 × 5段'));
  assert.deepEqual(texts(svg, 'count-each'), Array(5).fill('＝ 10通り'));
  assert.equal(parts(svg, 'count-same').length, 0);
  assert.deepEqual([...texts(svg, 'count-product'), ...texts(svg, 'count-total')], ['10 × 10 × 10 × 10 × 10', '＝ 10⁵ ＝ 100,000通り']);
  assert.deepEqual(texts(svg, 'count-why'), ['片側ずつ刻んだ鍵は出る側を区別できるので、', '上と下の両方を数えます。']);
  // The picture says what it is: a title, that it is a list, and the key to the colors.
  assert.deepEqual(texts(svg, 'count-title'), ['板1枚ごとに選べる形と、全部の数']);
  assert.deepEqual(texts(svg, 'count-intro'), ['この図は、板1枚ごとに選べる形の一覧です。', '板を実際に逆さにするのは、', '「鍵を比べる」で試せます。']);
  assert.deepEqual(texts(svg, 'count-legend'), ['青：上の溝へ出る板　橙：下の溝へ出る板', '横の目盛り：窓の高さ（段）', '薄い板：この錠前では使わない側']);
  // Reversible: both ways drawn, joined by "=", counted once; no "上下1".
  svg = draw({ orientation: 'free', keyType: 'reversible' });
  assert.deepEqual(strong(svg), Array(5).fill(['up:true', 'down:true']).flat());
  assert.deepEqual(texts(svg, 'count-same'), Array(5).fill('＝'));
  assert.deepEqual(texts(svg, 'count-same-key'), Array(5).fill('同じ鍵で開く'));
  assert.deepEqual(texts(svg, 'count-ways'), []);
  assert.deepEqual(texts(svg, 'count-each'), Array(5).fill('5段 ＝ 5通り'));
  assert.deepEqual(texts(svg, 'count-why'), ['リバーシブルの鍵では上と下が', '同じ鍵で開くので、合わせて1通りです。']);
  // Fixed: the way each wafer has, taking turns, strong; the other pale. 3 steps, 6 wafers.
  svg = draw({ steps: 3, wafers: 6 });
  assert.deepEqual(strong(svg).filter(x => x.endsWith('true')), ['up:true', 'down:true', 'up:true', 'down:true', 'up:true', 'down:true']);
  assert.equal(parts(svg, 'count-step').length, 6 * 2 * 3);
  assert.deepEqual(texts(svg, 'count-each'), Array(6).fill('3段 ＝ 3通り'));
  assert.deepEqual(texts(svg, 'count-why'), ['出る側は交互に決めてあるので、', '1枚ごとに上か下の1通りだけです。']);
  assert.ok(texts(svg, 'count-ways').concat(texts(svg, 'count-each')).every(t => !/上下1|出る側1/.test(t)));
  // One size for every choice, at each number of columns; fewer wafers sit in the middle.
  for (const columns of [0, 3, 2]) {
    const boxes = new Set();
    for (const faces of c.FACES) for (const orientation of c.ORIENTATIONS) for (const keyType of c.KEY_TYPES)
      for (const steps of [2, 5]) for (const wafers of [3, 4, 5, 6]) boxes.add(draw({ faces, orientation, keyType, steps, wafers }, 'ja', columns).attrs.viewBox);
    assert.equal(boxes.size, 1, columns + ': ' + [...boxes].join(' | '));
  }
  assert.deepEqual([0, 3, 2].map(k => draw({}, 'ja', k).attrs.viewBox.split(' ')[2]), ['990', '510', '480']);
  // Ticks keep their spacing: two steps are the first two of five.
  const ticks = svg => parts(svg, 'count-step').slice(0, 5).map(t => Number(t.attrs.y1));
  const five = ticks(draw({ faces: 'single', steps: 5, wafers: 3 })), two = ticks(draw({ faces: 'single', steps: 2, wafers: 3 }));
  assert.deepEqual(two.slice(0, 2).map(y => y - two[0]), five.slice(0, 2).map(y => y - five[0]));
  // Three wafers sit in the middle: the middle block is centered.
  const blocks = parts(draw({ wafers: 3 }), 'count-block').map(b => Number(b.childNodes[0].attrs.x) + 76);
  assert.equal(blocks[1], 495);
  // Every text is at least 20 units high.
  for (const g of [draw({ wafers: 6 }), draw({ wafers: 6 }, 'en', 2)]) { const all = []; const walk = l => l.forEach(x => { if (x.tag === 'text') all.push(Number(x.attrs['font-size'])); walk(x.childNodes); }); walk(g.childNodes); assert.ok(Math.min(...all) >= 20); }
  // Single-sided, in English.
  svg = draw({ faces: 'single', steps: 2, wafers: 3 }, 'en');
  assert.deepEqual(strong(svg), ['up:true', 'down:false', 'up:true', 'down:false', 'up:true', 'down:false']);
  assert.deepEqual(texts(svg, 'count-ways'), Array(3).fill('2 steps'));
  assert.deepEqual(texts(svg, 'count-each'), Array(3).fill('= 2 ways'));
  assert.deepEqual(texts(svg, 'count-total'), ['= 2³ = 8 key differs']);
});

test('the narrowest part of the blade: the edges are the core profiles, and the bars measure the blank and what is left', () => {
  const context = load(), c = context.WaferCore;
  const sy = 14, mid = 118;
  for (const keyType of c.KEY_TYPES) for (const lang of ['ja', 'en']) {
    const svg = node('svg');
    const result = c.narrowestBlade({ keyType });
    context.WaferDiagrams.renderBlade(svg, { result, lang });
    // With 3 steps the deepest is height 3: 6 is left on a reversible key, no risky key.
    const three = node('svg');
    context.WaferDiagrams.renderBlade(three, { result: c.narrowestBlade({ keyType, steps: 3 }), lang });
    assert.deepEqual([three.attrs['data-deepest'], three.attrs['data-width'], three.attrs['data-risky']], ['3', keyType === 'reversible' ? '6' : '8.5', 'false']);
    assert.equal(three.querySelector('[data-part="blade-risk"]').textContent, lang === 'ja' ? '危険な鍵はない' : 'No risky key');
    assert.equal(svg.attrs.viewBox, '0 0 480 270');
    assert.equal(svg.attrs['data-width'], String(result.width));
    // The upper and lower edges follow the core, cut 1 at the deepest step.
    const key = [1, 5, 5, 5, 5];
    for (const edge of ['upper', 'lower']) {
      const numbers = svg.querySelector(`[data-part="blade-${edge}"]`).attrs.d.match(/-?\d+(\.\d+)?/g).map(Number);
      for (let i = 0; i + 1 < numbers.length; i += 2) {
        const x = (numbers[i] - 150) / 8 + 6, y = (mid - numbers[i + 1]) / sy;
        assert.ok(Math.abs(Math.abs(y) - c.heightAt(key, edge, x, { type: keyType })) < 1e-3, `${keyType} ${edge} at ${x}`);
      }
    }
    const span = part => { const g = svg.querySelector(`[data-part="${part}"]`); return (Number(g.attrs['data-bottom']) - Number(g.attrs['data-top'])) / sy; };
    assert.ok(Math.abs(span('blade-width') - 11) < 1e-9);
    assert.ok(Math.abs(span('blade-left') - result.width) < 1e-9);
    const label = svg.querySelector('[data-part="blade-left-label"]').textContent;
    assert.equal(label, lang === 'ja' ? `いちばん細い所：${result.width}（刃の幅の約${Math.round(result.ratio * 100)}%）` : `Narrowest: ${result.width} (about ${Math.round(result.ratio * 100)}% of the blade)`);
    // Half the blade (5.5) or less is at risk: the reversible key (height 1 at one place) is an example.
    const risky = keyType === 'reversible';
    assert.equal(svg.attrs['data-risky'], String(risky));
    const mark = svg.querySelector('[data-part="blade-risk"]').attrs;
    assert.equal(svg.querySelector('[data-part="blade-risk"]').textContent, risky ? (lang === 'ja' ? '危険な鍵の例' : 'A risky key') : (lang === 'ja' ? '危険な鍵はない' : 'No risky key'));
    assert.equal(mark.fill, risky ? '#a94025' : '#087767');
    // Every text is at least 20 units high.
    const sizes = []; const walk = l => l.forEach(x => { if (x.tag === 'text') sizes.push(Number(x.attrs['font-size'])); walk(x.childNodes); }); walk(svg.childNodes);
    assert.ok(Math.min(...sizes) >= 20);
  }
});

test('the front view draws another lock when one is given', () => {
  const context = load(), c = context.WaferCore;
  const svg = node('svg');
  const lock = c.changedLock('double', 0, { flip: true });
  context.WaferDiagrams.renderFront(svg, { key: [...c.CORRECT], cut: { type: 'split', sides: [...c.SIDES] }, lock, insertion: 1, angle: 0, selected: 0, lang: 'ja', showBlockers: true, heading: '1番の板' });
  assert.equal(parts(svg, 'front-heading')[0].textContent, '1番の板');
  // Upside down, wafer 1 rests on the uncut upper edge and is pulled in too far.
  assert.equal(parts(svg, 'wafer-front')[0].attrs['data-out'], '-2.5');
  assert.equal(parts(svg, 'blocking-mark').length, 1);
});

test('the key has no wide invisible outline that could show around the neck', () => {
  const context = load();
  const svg = node('svg');
  context.WaferDiagrams.renderKey(svg, [3, 5, 2, 4, 3]);
  assert.equal(svg.querySelector('[data-part="key-hit-path"]'), null);
  assert.doesNotMatch(read('diagrams.js'), /key-hit-path|'stroke-width': 26/);
  // The neck is straight: no curves except the rounded corners of the bow.
  const d = svg.querySelector('[data-part="key-blade"]').attrs.d;
  assert.equal((d.match(/Q/g) || []).length, 4);
});

// ---- "Open with tools" ----
const r = v => String(Number(v.toFixed(3)));
const all = (svg, part) => { const out = []; const walk = list => list.forEach(c => { if (c.attrs['data-part'] === part) out.push(c); walk(c.childNodes); }); walk(svg.childNodes); return out; };

test('the tools side view: the hook points the way chosen by hand, its tip or its back on the edge of the window, and the marks follow the core', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const draw = (state, extra) => { const svg = node('svg'); D.renderToolSide(svg, Object.assign({ model: core.sampleTool(state), lang: 'ja', angle: 0, crop: true }, extra)); return svg; };
  const pick = (state, i, out, edge = 'align') => core.updateTool(state, { type: 'contact', selected: i, inserted: 1, out, edge });
  const face = (state, facing) => core.updateTool(state, { type: 'face', facing });
  const toolOf = state => draw(state).querySelector('[data-part="tool-assembly"]').attrs;
  let state = pick(core.createToolState({ tension: true }), 2, null);
  let tool = toolOf(state);
  // At first the tip points down. Wafer 3 sticks out upward: the tip is on
  // the lower edge of its window (height 0).
  assert.deepEqual([tool['data-hook'], tool['data-push'], tool['data-tip-y'], tool['data-tip-x']], ['down', 'tip', '190', String(492 + 72 * 3)]);
  // Wafer 2 sticks out downward: the back of the shaft is on the upper edge
  // (height 5 - 2 = 3, the middle of the shaft half its thickness, 0.5,
  // inside), the tip 3.5 below it.
  tool = toolOf(pick(state, 1, null));
  assert.deepEqual([tool['data-hook'], tool['data-push'], tool['data-tip-y']], ['down', 'back', r(190 - (3 - 0.5 - 3.5) * 8)]);
  // Turned over by hand: the tip is on the upper edge of wafer 2, the back on the lower edge of wafer 3.
  tool = toolOf(pick(face(state, 'up'), 1, null));
  assert.deepEqual([tool['data-hook'], tool['data-push'], tool['data-tip-y']], ['up', 'tip', String(190 - 3 * 8)]);
  tool = toolOf(pick(face(state, 'up'), 2, null));
  assert.deepEqual([tool['data-hook'], tool['data-push'], tool['data-tip-y']], ['up', 'back', r(190 - (0 + 0.5 + 3.5) * 8)]);
  // The hint marks the pinched wafer only when it is on.
  assert.equal(all(draw(state), 'binding-mark').length, 0);
  assert.equal(all(draw(state, { hint: true }), 'binding-mark').length, 2);
  // Pulled in too far: the hook does not turn over by itself; its back lies
  // on the upper edge, ready to push it back; the wafer is marked.
  state = pick(state, 2, -1);
  state = pick(state, 2, null);
  const over = draw(state);
  assert.deepEqual([over.querySelector('[data-part="tool-assembly"]').attrs['data-hook'], over.querySelector('[data-part="tool-assembly"]').attrs['data-push']], ['down', 'back']);
  assert.equal(all(over, 'overset-mark').length, 1);
  // The tension wrench: its legs go only 2 into the lock (the first wafer
  // is at 24), at the upper and lower ends of the keyway; no long leg.
  const wrench = draw(core.createToolState({ tension: true })).querySelector('[data-part="tension-wrench-side"]').attrs;
  assert.equal(Number(wrench['data-into']), 2);
  const xs = [...wrench.d.matchAll(/[MLH] ([\d.-]+)/g)].map(m => Number(m[1]));
  assert.equal(Math.max(...xs), 492 + 2 * 3);
  assert.match(wrench.d, new RegExp('M 498 ' + r(190 - 5.4 * 8) + ' H'));
  assert.match(wrench.d, new RegExp('L 486 ' + r(190 + 5.4 * 8) + ' H 498'));
  assert.doesNotMatch(wrench.d, /V/);
  // The legs meet 20 before the face (clear of the ball where the picks
  // wait, at -12 = 36 before it). The handle comes toward the viewer from
  // there: no handle is drawn, only a round mark for its end at the joint.
  assert.match(wrench.d, new RegExp('L 472 ' + r(190 + 3 * 8) + ' L 486 ' + r(190 + 5.4 * 8) + ' H 498$'));
  assert.equal((wrench.d.match(/M/g) || []).length, 1);
  const end = draw(core.createToolState({ tension: true })).querySelector('[data-part="tension-wrench-end"]').attrs;
  assert.deepEqual([end.cx, end.cy, end.r, end.fill, end.stroke], ['472', r(190 + 3 * 8), '8', '#c2185b', '#ffffff']);
  // Its name is beside the joint, left of the lock.
  for (const crop of [true, false]) {
    const named = node('svg');
    D.renderToolSide(named, { model: core.sampleTool(core.createToolState({ tension: true })), lang: 'ja', angle: 0, crop });
    const label = named.querySelector('[data-part="tension-label"]').attrs;
    assert.deepEqual([label.x, label.y, label['text-anchor']], ['466', '250', 'end']);
  }
  // Magenta, thick, in a white casing: unlike the purple dashes of the shear lines.
  assert.deepEqual([wrench.stroke, wrench['stroke-width']], ['#c2185b', '6']);
  const casing = draw(core.createToolState({ tension: true })).querySelector('[data-part="tension-wrench-case"]').attrs;
  assert.deepEqual([casing.stroke, casing['stroke-width'], casing.d], ['#ffffff', '11', wrench.d]);
  // Before the pick goes in, it waits outside the lock, named.
  const outside = draw(core.createToolState());
  assert.equal(Number(outside.querySelector('[data-part="tool-assembly"]').attrs['data-tip-x']), 492 - 12 * 3);
  assert.equal(all(outside, 'tool-label').length, 1);
  assert.equal(all(outside, 'tension-wrench-side').length, 0);
  assert.equal(all(draw(core.createToolState({ tension: true })), 'tension-wrench-side').length, 1);
  // The pick is one fixed shape for each tool: the hook and the ball.
  assert.deepEqual(Object.keys(D.PICK_SHAPES), ['hook', 'half-diamond', 'ball', 'diamond']);
  // Each tip is drawn in its own shape, thinner than a window (12 units, 96 pixels).
  for (const tool of core.TOOL_KINDS) {
    const svg = draw(core.createToolState({ tension: true, tool }));
    const shape = svg.querySelector('[data-part="tool"]').attrs;
    assert.equal(shape['data-shape'], tool);
    const ys = [...shape.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => Number(m[2]));
    assert.ok(Math.max(...ys) - Math.min(...ys) < 12 * 8 / 2, tool);
  }
  // Front view: both are flat blades, so each is one thin upright bar seen end
  // on. The half diamond's bar runs from its flat back to the peak, the
  // diamond's from its lower corner to its upper corner (as high as the ball).
  const front = (st) => { const svg = node('svg'); const model = core.sampleTool(st); D.renderToolFront(svg, { model, lang: 'en', angle: 0, turn: model.turn }); return svg; };
  const half = front(core.updateTool(core.createToolState({ tension: true, tool: 'half-diamond' }), { type: 'contact', selected: 2, inserted: 1, out: null }));
  const halfTip = half.querySelector('[data-part="pick-front-tip"]');
  assert.deepEqual([half.querySelector('[data-part="pick-front"]').attrs['data-tool'], halfTip.tag], ['half-diamond', 'rect']);
  assert.equal(half.querySelector('[data-part="pick-front"]').childNodes.filter(c => c.tag === 'circle').length, 0);
  assert.ok(Number(halfTip.attrs.height) > Number(halfTip.attrs.width));
  assert.equal(Number(halfTip.attrs.height), D.HD_DEPTH);
  const dia = front(core.updateTool(core.updateTool(core.createToolState({ tension: true, tool: 'diamond' }), { type: 'ball', at: 72, press: null }), { type: 'ball', at: 72, press: 'down' }));
  const diaTip = dia.querySelector('[data-part="pick-front-tip"]');
  assert.deepEqual([dia.querySelector('[data-part="pick-front"]').attrs['data-tool'], diaTip.tag], ['diamond', 'rect']);
  assert.equal(Number(diaTip.attrs.height), 2 * D.TIP_R);
  // The hook still stands on the round end of its shaft.
  const hookFront = front(core.updateTool(core.createToolState({ tension: true }), { type: 'contact', selected: 2, inserted: 1, out: null }));
  assert.equal(hookFront.querySelector('[data-part="pick-front"]').childNodes.filter(c => c.tag === 'circle').length, 1);
  // The hook takes no keyboard focus itself (the numbered circles do).
  assert.equal(toolOf(state).tabindex, undefined);
});

test('compare keys: the changed window is outlined in the changed lock only', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const draw = mark => { const svg = node('svg'); D.renderFront(svg, { key: core.CORRECT, insertion: 1, angle: 0, selected: 2, lang: 'ja', lock: core.changedLock('double', 2, { window: 3 }), markWindow: mark }); return svg; };
  const find = svg => { const out = []; const walk = l => l.forEach(x => { if (x.attrs['data-part'] === 'window-mark') out.push(x); walk(x.childNodes); }); walk(svg.childNodes); return out; };
  assert.equal(find(draw(true)).length, 1);
  assert.equal(find(draw(true))[0].attrs['stroke-dasharray'], '6 4');
  assert.equal(find(draw(false)).length, 0);
});

test('the side view of the key: keys A and C mark the cut that differs as low or high', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const marks = (key, markCuts) => { const svg = node('svg'); D.renderSide(svg, { key, insertion: 1, angle: 0, selected: 2, lang: 'ja', markCuts }); const out = []; const walk = l => l.forEach(x => { if (x.attrs['data-part'] === 'cut-mark') out.push([x.attrs['data-cut'], x.attrs['data-kind']]); walk(x.childNodes); }); walk(svg.childNodes); return out; };
  assert.deepEqual(marks([3, 5, 1, 4, 3], true), [['3', 'low']]);
  assert.deepEqual(marks([3, 5, 3, 4, 3], true), [['3', 'high']]);
  assert.deepEqual(marks(core.CORRECT.slice(), true), []);
  assert.deepEqual(marks([3, 5, 1, 4, 3], false), []);
});

test('the front view of the tools: the switch "Show wrench" hides the wrench there only', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const all = (svg, part) => { const out = []; const walk = list => list.forEach(c => { if (c.attrs['data-part'] === part) out.push(c); walk(c.childNodes); }); walk(svg.childNodes); return out; };
  const model = core.sampleTool(core.createToolState({ tension: true }));
  const front = extra => { const svg = node('svg'); D.renderToolFront(svg, Object.assign({ model, lang: 'ja', angle: 0, turn: model.turn }, extra)); return svg; };
  const wrenchParts = ['wrench-leg', 'wrench-arm', 'wrench-handle-front'];
  // On (the default): the legs and the handle, and the switch on when asked for.
  const on = front({ wrenchSwitch: true });
  assert.ok(wrenchParts.every(p => all(on, p).length > 0));
  const toggle = on.querySelector('[data-part="wrench-toggle"]').attrs;
  assert.deepEqual([toggle.role, toggle.tabindex, toggle['aria-checked'], toggle['aria-label']], ['switch', '0', 'true', 'レンチを表示']);
  assert.equal(on.attrs['data-wrench'], 'shown');
  // Off: none of the wrench in the front view; the side view keeps it.
  const off = front({ wrenchSwitch: true, showWrench: false });
  assert.ok(wrenchParts.every(p => all(off, p).length === 0));
  assert.equal(off.querySelector('[data-part="wrench-toggle"]').attrs['aria-checked'], 'false');
  assert.equal(off.attrs['data-wrench'], 'hidden');
  const side = node('svg');
  D.renderToolSide(side, { model, lang: 'ja', angle: 0, showWrench: false });
  assert.ok(side.querySelector('[data-part="tension-wrench-side"]'));
  // The plug and the wafer are drawn the same either way.
  assert.deepEqual([off.attrs['data-end-shift'], off.attrs['data-wafer-state']], [on.attrs['data-end-shift'], on.attrs['data-wafer-state']]);
  // English name; no switch without tension, nor in the drawings of "Learn".
  const en = node('svg');
  D.renderToolFront(en, { model, lang: 'en', angle: 0, turn: model.turn, wrenchSwitch: true });
  assert.equal(en.querySelector('[data-part="wrench-toggle"]').attrs['aria-label'], 'Show wrench');
  const loose = core.sampleTool(core.createToolState());
  const none = node('svg');
  D.renderToolFront(none, { model: loose, lang: 'ja', angle: 0, turn: 0, wrenchSwitch: true });
  assert.equal(none.querySelector('[data-part="wrench-toggle"]'), null);
  assert.equal(front({}).querySelector('[data-part="wrench-toggle"]'), null);
  // The switch box stays right of the heading row and above the labels on
  // the right (the first, "Groove", at y 100) and the enlarged box (y 292).
  const hit = on.querySelector('[data-part="wrench-toggle-hit"]').attrs;
  assert.ok(Number(hit.x) >= 300 && Number(hit.x) + Number(hit.width) <= 500 && Number(hit.y) + Number(hit.height) <= 100 - 23);
});

test('the front view of the tools: the handle of the wrench goes out right for clockwise, left for counterclockwise', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  for (const [direction, side] of [['cw', 'right'], ['ccw', 'left']]) {
    const model = core.sampleTool(core.createToolState({ tension: true, direction }));
    const svg = node('svg');
    D.renderToolFront(svg, { model, lang: 'ja', angle: 0, turn: model.turn });
    assert.equal(svg.querySelector('[data-part="tension-wrench-front"]').attrs['data-handle'], side);
    const h = svg.querySelector('[data-part="wrench-handle-front"]').attrs;
    const far = Number(h.d.trim().split(/\s+/).at(-2)) - 250;
    assert.ok(side === 'right' ? far > 60 : far < -60, String(far));
    // The legs meet on the same side: ">" clockwise, "<" counterclockwise.
    const apex = Number(svg.querySelector('[data-part="wrench-arm"]').attrs['data-apex-x']);
    assert.ok(side === 'right' ? apex > 250 : apex < 250);
  }
});

test('the half diamond and the diamond have the shapes of the real picks', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const points = d => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const h = D.HD_DEPTH;
  for (const flip of [1, -1]) {
    // The half diamond: one closed solid piece. Its peak is the tip (0, 0),
    // the point furthest from the flat back; the back slope rises from the
    // shaft just behind it, and the front slope falls from it to the end of
    // the pick on the flat back (nothing flat beyond the peak).
    const d = D.PICK_SHAPES['half-diamond'](h, flip);
    assert.match(d, /Z$/);
    const p = points(d);
    const away = q => -q[1] * flip; // how far towards the tip
    const peak = p.reduce((a, b) => (away(b) > away(a) ? b : a));
    assert.deepEqual(peak, [0, 0]);
    const end = p.reduce((a, b) => (b[0] > a[0] ? b : a));
    assert.ok(end[0] > 0 && away(end) === Math.min(...p.map(away)), 'the front slope ends on the flat back');
    const i = p.findIndex(q => q[0] === 0 && q[1] === 0);
    const before = p[i - 1], after = p[i + 1];
    assert.ok(before[0] < 0 && after === end);
    // Both slopes are steep, between 40 and 60 degrees.
    for (const q of [before, after]) {
      const deg = Math.atan2(Math.abs(q[1]), Math.abs(q[0])) * 180 / Math.PI;
      assert.ok(deg > 40 && deg < 60, String(deg));
    }
    // The shaft, with its 1.5 pixel outline, is as thick as every other
    // pick's (PICK_SHAFT); a medium half diamond: the triangle stands 50 to
    // 100 percent as high as the shaft is thick.
    const shaft = Math.abs(p[0][1] - p[1][1]) + 1.5, triangle = Math.abs(before[1]) + .75;
    assert.equal(shaft, D.PICK_SHAFT);
    assert.ok(triangle >= 0.5 * shaft && triangle <= shaft, String([triangle, shaft]));
    // The front slope meets the flat back in one point at the end: the end
    // point is on the back line, and the pick narrows to it.
    assert.equal(end[1], p[0][1]);
    assert.ok(Math.abs(end[1]) + .75 === D.HD_DEPTH);
  }
  // The diamond: the same above and below. Its upper and lower corners are at
  // x 0 (where it touches the edge of the window, as the middle of the ball),
  // and its front corner is the end of the pick, a little longer than high.
  const r = D.TIP_R - .75 / Math.sin(Math.atan(1.2));
  const d = D.PICK_SHAPES.diamond(r);
  assert.match(d, /Z$/);
  const p = points(d);
  const key = q => q[0] + ',' + q[1];
  assert.deepEqual(p.map(q => key([q[0], -q[1]])).sort(), p.map(key).sort());
  const near = (a, b) => Math.abs(a - b) < 0.01;
  assert.ok(p.some(q => q[0] === 0 && near(q[1], -r)) && p.some(q => q[0] === 0 && near(q[1], r)));
  assert.ok(near(Math.max(...p.map(q => Math.abs(q[1]))), r));
  const nose = p.reduce((a, b) => (b[0] > a[0] ? b : a));
  assert.deepEqual([nose[1], nose[0] > r, nose[0] < 1.5 * r], [0, true, true]);
  // Drawn solid, its outline TIP_R from its middle, as large as the ball.
  const svg = node('svg');
  let s = core.createToolState({ tension: true, tool: 'diamond' });
  s = core.updateTool(s, { type: 'ball', at: 72, press: null });
  D.renderToolSide(svg, { model: core.sampleTool(s), lang: 'en', angle: 0 });
  const shape = svg.querySelector('[data-part="tool"]').attrs;
  assert.deepEqual([shape.fill, shape['stroke-linejoin']], ['#5d6b7e', 'miter']);
  // The miter at the upper corner reaches half the outline past the corner,
  // divided by the sine of half its angle.
  const reach = r + Number(shape['stroke-width']) / 2 / Math.sin(Math.atan(1.2));
  assert.ok(Math.abs(reach - D.TIP_R) < 0.1, String(reach));
  // About three to four times as high as the shaft is thick.
  assert.ok(2 * D.TIP_R >= 3 * D.PICK_SHAFT && 2 * D.TIP_R <= 4 * D.PICK_SHAFT);
});

// The four picks side by side: one shaft thickness, one handle, and the ball
// and the diamond the same size.
test('the side view in the narrow window: the handle of the pick stays inside the drawing', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  for (const tool of core.TOOL_KINDS) {
    const svg = node('svg');
    D.renderToolSide(svg, { model: core.sampleTool(core.createToolState({ tool })), lang: 'ja', angle: 0, crop: true });
    const g = svg.querySelector('[data-part="tool-assembly"]').attrs, h = svg.querySelector('[data-part="tool-handle"]').attrs;
    const left = Number(g['data-tip-x']) + Number(h.x);
    // The narrow window starts at x 362; the handle begins inside it, short of the tip.
    assert.ok(left >= 362 && left + Number(h.width) < Number(g['data-tip-x']), tool + ' ' + left);
    // The whole window: the handle at its usual place, far left.
    const wide = node('svg');
    D.renderToolSide(wide, { model: core.sampleTool(core.createToolState({ tool })), lang: 'ja', angle: 0, crop: false });
    assert.equal(wide.querySelector('[data-part="tool-handle"]').attrs.x, '-445');
  }
});

test('the four picks: the same shaft and handle, the ball and the diamond the same size', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const looks = {};
  for (const tool of core.TOOL_KINDS) {
    const svg = node('svg');
    let s = core.createToolState({ tension: true, tool });
    if (core.toolRakes(tool)) s = core.updateTool(s, { type: 'ball', at: 60, press: null });
    D.renderToolSide(svg, { model: core.sampleTool(s), lang: 'ja', angle: 0 });
    const shape = svg.querySelector('[data-part="tool"]').attrs, handle = svg.querySelector('[data-part="tool-handle"]').attrs;
    // Drawn as a line PICK_SHAFT wide, or as an outlined piece whose shaft is PICK_SHAFT thick.
    const drawnShaft = shape.fill === 'none' || tool === 'ball' ? Number(shape['stroke-width']) : Number(shape['data-shaft']);
    looks[tool] = { shaft: drawnShaft, handle: [handle.width, handle.height, handle.rx].join(' '), d: shape.d, stroke: shape['stroke-width'] };
  }
  assert.deepEqual(new Set(Object.values(looks).map(l => l.shaft)).size, 1);
  assert.equal(looks.hook.shaft, D.PICK_SHAFT);
  assert.equal(new Set(Object.values(looks).map(l => l.handle)).size, 1);
  // The ball: its outline TIP_R from its middle (the path's radius plus half the line).
  const radius = Number(looks.ball.d.match(/A ([\d.]+) /)[1]) + Number(looks.ball.stroke) / 2;
  assert.equal(radius, D.TIP_R);
  // Pressed, the drawn ball still meets the edge it presses.
  let s = core.createToolState({ tension: true, tool: 'ball' });
  s = core.updateTool(core.updateTool(s, { type: 'ball', at: 128, press: 'down' }), { type: 'ball', at: 120, press: 'down' });
  const m = core.sampleTool(s), svg = node('svg');
  D.renderToolSide(svg, { model: m, lang: 'ja', angle: 0 });
  const tipY = Number(svg.querySelector('[data-part="tool-assembly"]').attrs['data-tip-y']);
  assert.ok(Math.abs(tipY + D.TIP_R - (190 - core.windowEdges(4, 0).low * 8)) < 0.01);
});

test('the tools side view with the ball pick: the ball at its place and height, no switch for the tip, circles that only show', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const svg = node('svg');
  const draw = (state, extra) => { D.renderToolSide(svg, Object.assign({ model: core.sampleTool(state), lang: 'ja', angle: 0, crop: true }, extra)); return svg; };
  let state = core.createToolState({ tool: 'ball', tension: true });
  let tool = draw(state).querySelector('[data-part="tool-assembly"]').attrs;
  // Outside the lock (-12, as the hook starts), resting at height 1, not
  // turned over, pressing nothing, and named.
  assert.deepEqual([tool['data-tool'], tool['data-tip-x'], tool['data-tip-y'], tool['data-hook'], tool['data-push'], tool['data-force']], ['ball', String(492 - 12 * 3), String(190 - 8), '', '', '']);
  assert.equal(svg.querySelector('[data-part="tool-label"]').textContent, 'ピック');
  // It takes the keyboard itself: the arrow keys rake lightly, with Shift firmly.
  assert.deepEqual([tool.role, tool.tabindex], ['button', '0']);
  assert.match(tool['aria-label'], /上下の矢印キーで[^。]*弱くかく。Shiftキーを押しながらだと強くかく/);
  // The meter of how hard it is pressed is not in the side view (it has its own drawing by the pick).
  assert.equal(svg.querySelector('[data-part="press-gauge"]'), null);
  // Put in to the back without pressing: no wafer moves, and the name goes.
  state = core.updateTool(state, { type: 'ball', at: 128, press: null });
  tool = draw(state).querySelector('[data-part="tool-assembly"]').attrs;
  assert.equal(tool['data-tip-x'], String(492 + 128 * 3));
  assert.equal(svg.querySelector('[data-part="tool-label"]'), null);
  assert.equal(core.sampleTool(state).wafers.map(w => w.out).join(' '), '2 2 2 2 2');
  // The ball is a filled circle as high as the model's ball.
  const shape = svg.querySelector('[data-part="tool"]').attrs;
  assert.equal(shape.fill, '#5d6b7e');
  assert.match(shape.d, / A 9 9 0 1 1 9 0 A 9 9 0 1 1 -9 0$/);
  // Pressed down at wafer 5 (light): the wafer lines up while the ball is
  // there, and the ball touches the lower edge of its window.
  state = core.updateTool(core.updateTool(state, { type: 'ball', at: 128, press: 'down' }), { type: 'ball', at: 120, press: 'down' });
  const model = core.sampleTool(state);
  tool = draw(state).querySelector('[data-part="tool-assembly"]').attrs;
  assert.equal(model.wafers[4].out, 0);
  // Drawn larger than the model's ball, its middle moves up so its outline stays on the edge.
  assert.deepEqual([tool['data-tip-x'], tool['data-tip-y'], tool['data-push']], [String(492 + 120 * 3), String(190 - model.ball.height * 8 - (D.TIP_R - core.BALL_R * 8)), 'down']);
  assert.equal(model.ball.height, core.windowEdges(4, 0).low + core.BALL_R);
  assert.equal(svg.querySelector('[data-part="ball-press"]').attrs['data-press'], 'down');
  draw(state, { press: 2 });
  assert.equal(svg.querySelector('[data-part="ball-press"]').attrs.fill, '#38434f');
  // Pressed firmly: the small arrow turns red-brown.
  const firm = core.updateTool(state, { type: 'ball', at: 120, press: 'down', force: 'firm' });
  tool = draw(firm, { press: 3.5 }).querySelector('[data-part="tool-assembly"]').attrs;
  assert.deepEqual([tool['data-force'], svg.querySelector('[data-part="ball-press"]').attrs.fill], ['firm', '#a94025']);
  // The numbered circles only show: no button, no keyboard stop.
  const circles = []; const walk = l => l.forEach(x => { if (x.attrs['data-tool-wafer'] !== undefined) circles.push(x); walk(x.childNodes); }); walk(svg.childNodes);
  assert.equal(circles.length, 5);
  assert.ok(circles.every(g => g.attrs.role === undefined && g.attrs.tabindex === undefined && g.attrs['aria-hidden'] === 'true'));
  // Back to the hook, the same group no longer takes the keyboard, and there is no scale.
  tool = draw(core.updateTool(state, { type: 'configure', tool: 'hook' })).querySelector('[data-part="tool-assembly"]').attrs;
  assert.equal(svg.querySelector('[data-part="press-gauge"]'), null);
  assert.deepEqual([tool['data-tool'], tool.role, tool.tabindex], ['hook', undefined, undefined]);
  // The front view: the wafer nearest to the ball, with the ball in its window.
  const front = node('svg');
  D.renderToolFront(front, { model: core.sampleTool(state), lang: 'ja', angle: 0, turn: 0 });
  assert.equal(front.querySelector('[data-part="tool-front-heading"]').textContent.startsWith('5番の板'), true);
  assert.equal(front.querySelector('[data-part="pick-front"]').attrs['data-tool'], 'ball');
});

test('the tools front view: the grooves leave the gap of the model, a wafer that stays shows its ends on the housing, and the box enlarges the side of the groove', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const draw = (state, extra) => { const svg = node('svg'); const model = core.sampleTool(state); D.renderToolFront(svg, Object.assign({ model, lang: 'en', angle: 0, turn: model.turn }, extra)); return svg; };
  let state = core.updateTool(core.createToolState({ tension: true }), { type: 'contact', selected: 2, inserted: 1, out: null });
  let svg = draw(state);
  // Each groove is the width of a wafer plus the gap on each side.
  assert.equal(Number(svg.querySelector('[data-part="groove-upper-face"]').attrs.width), 2 * (5 + core.TOOL_GAP) * 8);
  // The plug is turned by the model's small turn; with tension the slot of
  // wafer 3 is turned by its offset too, so its end has moved TOOL_GAP at
  // the rim: it touches the side of its groove (pinched).
  assert.match(svg.querySelector('[data-part="rotating-group"]').attrs.transform, /^rotate\(0\.955 250 215\)$/);
  assert.match(svg.querySelector('[data-part="wafer-part"]').attrs.transform, /^rotate\(4\.775 250 215\)$/);
  assert.deepEqual([svg.attrs['data-wafer-state'], Number(svg.attrs['data-end-shift']), Number(svg.attrs['data-gap'])], ['pinched', 1.2, 1.2]);
  // One line says the turn is drawn enlarged (only with tension).
  assert.equal(svg.querySelector('[data-part="tool-front-enlarged"]').textContent, 'The turn is drawn enlarged.');
  // A wafer not pinched yet (wafer 2, offset -0.5) stays inside its groove.
  const free = draw(core.updateTool(core.createToolState({ tension: true }), { type: 'contact', selected: 1, inserted: 1, out: null }));
  assert.equal(free.attrs['data-wafer-state'], 'free');
  assert.ok(Number(free.attrs['data-end-shift']) < 1.2 - 0.5, free.attrs['data-end-shift']);
  // Without tension the plug is at 0° and nothing in it is turned.
  const still = node('svg'), loose = core.sampleTool(core.updateTool(core.createToolState(), { type: 'contact', selected: 2, inserted: 1, out: null }));
  D.renderToolFront(still, { model: loose, lang: 'en', angle: 0, turn: loose.turn });
  assert.deepEqual([still.querySelector('[data-part="rotating-group"]').attrs.transform, still.querySelector('[data-part="wafer-part"]').attrs.transform], ['rotate(0 250 215)', undefined]);
  // A wafer that sticks out downward is the same drawing turned half a turn, and no more.
  const down = node('svg'), low = core.sampleTool(core.updateTool(core.createToolState(), { type: 'contact', selected: 1, inserted: 1, out: null }));
  D.renderToolFront(down, { model: low, lang: 'en', angle: 0, turn: low.turn });
  assert.equal(down.querySelector('[data-part="wafer-part"]').attrs.transform, 'rotate(180 250 215)');
  assert.equal(all(svg, 'pick-front').length, 1);
  assert.equal(all(svg, 'tension-wrench-front').length, 1);
  assert.equal(all(svg, 'zoom-view').length, 1);
  assert.equal(all(svg, 'set-mark').length, 0);
  assert.equal(svg.querySelector('[data-part="tool-front-heading"]').textContent, 'Wafer 3 · 1°');
  assert.equal(all(still, 'tool-front-enlarged').length, 0);
  // Lined up: it stays, both ends marked where they rest on the housing,
  // past the side of the groove (the plug turned on to the next wafer).
  state = core.updateTool(core.updateTool(state, { type: 'contact', selected: 2, inserted: 1, out: 0 }), { type: 'contact', selected: 2, inserted: 1, out: null });
  svg = draw(state);
  assert.equal(all(svg, 'set-mark').length, 2);
  assert.equal(svg.attrs['data-wafer-state'], 'set');
  assert.ok(Number(svg.attrs['data-end-shift']) > 1.2 + 0.3, svg.attrs['data-end-shift']);
  // The enlarged box shows the same drawing.
  assert.equal(all(svg, 'zoom-view')[0].attrs.href, '#' + all(svg, 'tool-scene')[0].attrs.id);
  assert.equal(svg.querySelector('[data-part="tool-front-heading"]').textContent, 'Wafer 3 · 3°');
  // Turned with "Turn the plug": no box, since nothing is left at the groove.
  assert.equal(all(draw(state, { angle: 45, turn: 50 }), 'zoom-view').length, 0);
});
test('turned, both side views are pale under one line that says they stay before the turn; the names of the shear lines go to the empty left end when there is room', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const texts = svg => { const out = []; const walk = list => list.forEach(c => { if (c.tag === 'text') out.push(c); walk(c.childNodes); }); walk(svg.childNodes); return out; };
  const tool = (angle, lang, crop) => { const svg = node('svg'); D.renderToolSide(svg, { model: core.sampleTool(core.createToolState({ tension: true })), lang, angle, crop }); return svg; };
  const key = (angle, lang, crop) => { const svg = node('svg'); D.renderSide(svg, { key: [3, 5, 2, 4, 3], insertion: 1, angle, lang, crop }); return svg; };
  for (const draw of [tool, key]) {
    for (const lang of ['ja', 'en']) {
      for (const crop of [true, false]) {
        assert.equal(all(draw(0, lang, crop), 'before-turn-note').length, 0);
        const svg = draw(30, lang, crop);
        // The veil and the note come last, over everything, and take no touch.
        const last = svg.childNodes.slice(-2);
        assert.deepEqual(last.map(c => c.attrs['data-part']), ['before-turn-veil', 'before-turn-note']);
        assert.ok(last.every(c => c.attrs['pointer-events'] === 'none'));
        const lines = texts(last[1]).map(t => t.textContent);
        assert.equal(lines.join(lang === 'ja' ? '' : ' '), lang === 'ja' ? 'この図は回す前の位置のままです。回った様子は正面から見た図で見てください。' : 'This view stays as it was before turning. See the front view for the turn.');
        assert.equal(lines.length, crop ? 2 : 1);
        assert.doesNotMatch(JSON.stringify(texts(svg).map(t => t.textContent)), /参考|Before/);
        // The names of the shear lines: at the left end of the whole window,
        // over 500 away from the lock (x 492); in the narrow window, just left of it.
        const shear = texts(svg).filter(t => t.attrs['data-part'] === 'shear-label');
        assert.equal(shear.length, crop ? 4 : 2);
        for (const t of shear) assert.equal(Number(t.attrs.x), crop ? 366 : -92);
      }
    }
  }
});

test('the meter of how hard the ball is pressed: upright, 0 in the middle, growing the way it is pressed, red-brown once firm', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const svg = node('svg');
  const meter = (state, press) => { D.renderPressMeter(svg, { model: core.sampleTool(state), press }); return svg; };
  const part = name => { const out = []; const walk = l => l.forEach(x => { if (x.attrs['data-part'] === name) out.push(x.attrs); walk(x.childNodes); }); walk(svg.childNodes); return out; };
  let state = core.createToolState({ tool: 'ball', tension: true });
  // Not pressed: empty. METER: 22 by 80, the middle at 40, 9 to a step.
  meter(state, null);
  assert.deepEqual([svg.attrs.viewBox, svg.attrs['data-force'], svg.attrs['data-amount'], svg.attrs['data-press'], part('press-meter-fill').length], ['0 0 22 80', '', '0', '', 0]);
  // Lines at 1 step (light, gray) and 3 steps (firm, red-brown) above and below the middle; past 3, tinted.
  assert.deepEqual(part('press-meter-light').map(l => l.y1), ['31', '49']);
  assert.deepEqual(part('press-meter-firm').map(l => [l.y1, l.stroke]), [['13', '#a94025'], ['67', '#a94025']]);
  assert.deepEqual(part('press-meter-zone').map(z => [z.y, z.height]), [['4', '9'], ['67', '9']]);
  assert.equal(part('press-meter-zero')[0].y1, '40');
  // Pressed down 2 steps (light): the bar grows down from the middle, gray.
  state = core.updateTool(core.updateTool(state, { type: 'ball', at: 128, press: null }), { type: 'ball', at: 128, press: 'down' });
  meter(state, 2);
  assert.deepEqual([svg.attrs['data-force'], svg.attrs['data-press'], part('press-meter-fill')[0].y, part('press-meter-fill')[0].height, part('press-meter-fill')[0].fill], ['light', 'down', '40', '18', '#5d6b7e']);
  // Pressed up firmly, 3.5 steps: it grows up, red-brown.
  state = core.updateTool(core.updateTool(state, { type: 'ball', at: 128, press: null }), { type: 'ball', at: 128, press: 'up', force: 'firm' });
  meter(state, 3.5);
  assert.deepEqual([svg.attrs['data-force'], svg.attrs['data-press'], part('press-meter-fill')[0].y, part('press-meter-fill')[0].height, part('press-meter-fill')[0].fill], ['firm', 'up', String(40 - 31.5), '31.5', '#a94025']);
  // No further than 4 steps; with the arrow keys (no drag), empty.
  meter(state, 9);
  assert.equal(part('press-meter-fill')[0].height, '36');
  meter(state, null);
  assert.equal(part('press-meter-fill').length, 0);
});

test('the tools front view: the wrench rests on the upper and lower ends of the keyway; the pick shows its tip or its back on the edge', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const draw = state => { const svg = node('svg'); const model = core.sampleTool(state); D.renderToolFront(svg, { model, lang: 'ja', angle: 0, turn: model.turn }); return svg; };
  let state = core.updateTool(core.createToolState({ tension: true }), { type: 'contact', selected: 1, inserted: 1, out: null });
  let svg = draw(state);
  const legs = all(svg, 'wrench-leg');
  assert.equal(legs.length, 2);
  // Drawn solid in magenta over the wafer (it can be switched off): no
  // dotted outline, no white casing, no upright bar.
  const order = []; const walk = l => l.forEach(x => { if (['tension-wrench-front', 'wafer-part'].includes(x.attrs['data-part'])) order.push(x.attrs['data-part']); walk(x.childNodes); }); walk(svg.childNodes);
  assert.deepEqual(order, ['wafer-part', 'tension-wrench-front']);
  for (const gone of ['wrench-leg-outline', 'wrench-joint-front', 'wrench-handle-case', 'tension-wrench-front-over']) assert.equal(all(svg, gone).length, 0, gone);
  assert.ok(legs.every(l => l.attrs.fill === '#c2185b'));
  // The legs run out of the keyway and meet in one point (">"), and the
  // handle goes level from that point to the right.
  const arm = all(svg, 'wrench-arm')[0].attrs, handle = all(svg, 'wrench-handle-front')[0].attrs;
  const pts = [...arm.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  assert.equal(pts.length, 3);
  assert.ok(pts[1][0] > pts[0][0] && pts[1][0] > pts[2][0] && pts[1][1] > pts[0][1] && pts[1][1] < pts[2][1], '>');
  assert.deepEqual([arm.stroke, handle.stroke, arm['stroke-dasharray'], Number(arm['stroke-width']) >= 8], ['#c2185b', '#c2185b', undefined, true]);
  const hp = [...handle.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  assert.deepEqual(hp[0], pts[1]);
  assert.ok(hp[1][1] === hp[0][1] && hp[1][0] > hp[0][0]);
  // Short of the labels at the right (x 398) and of the enlarged box (from x 352, y 292).
  assert.ok(hp[1][0] + Number(handle['stroke-width']) / 2 < 398 && hp[1][1] < 292);
  // FACE: center 250,215, 8 per unit; the keyway ends at ±6.2.
  assert.deepEqual(legs.map(l => [Number(l.attrs.y), Number(l.attrs.height)]), [[r(215 - 6.2 * 8), r(1.3 * 8)], [r(215 + (6.2 - 1.3) * 8), r(1.3 * 8)]].map(p => p.map(Number)));
  assert.deepEqual(all(svg, 'pick-front').map(p => [p.attrs['data-hook'], p.attrs['data-push']]), [['down', 'back']]);
  svg = draw(core.updateTool(state, { type: 'face', facing: 'up' }));
  assert.deepEqual(all(svg, 'pick-front').map(p => [p.attrs['data-hook'], p.attrs['data-push']]), [['up', 'tip']]);
});
test('the tools side view: a gray check on the circle of a wafer tried and not pinched, read out with its circle', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const svg = node('svg');
  const state = core.createToolState({ tension: true });
  D.renderToolSide(svg, { model: core.sampleTool(state), lang: 'ja', angle: 0, crop: true, checked: [1, 2] });
  const marks = all(svg, 'wafer-number-tried');
  // Without the hint both are marked; with it, wafer 3 (pinched now) shows its arrow instead.
  assert.equal(marks.length, 2);
  const hinted = node('svg');
  D.renderToolSide(hinted, { model: core.sampleTool(state), lang: 'ja', angle: 0, crop: true, checked: [1, 2], hint: true });
  assert.equal(all(hinted, 'wafer-number-tried').length, 1);
  assert.ok(hinted.childNodes.some(c => String(c.attrs['data-tool-wafer']) === '1' && /（試した：挟まれていない）$/.test(c.attrs['aria-label'])));
  // Without the list, no marks.
  const plain = node('svg');
  D.renderToolSide(plain, { model: core.sampleTool(state), lang: 'en', angle: 0, crop: true });
  assert.equal(all(plain, 'wafer-number-tried').length, 0);
});
test('the tools side view: on narrow screens, a small scale of how hard the ball is pressed goes with the pick while it is dragged pressed', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  let s = core.createToolState({ tension: true, tool: 'ball' });
  s = core.updateTool(s, { type: 'ball', at: 100, press: null });
  s = core.updateTool(s, { type: 'ball', at: 100, press: 'up', force: 'light' });
  const draw = extra => { const svg = node('svg'); D.renderToolSide(svg, Object.assign({ model: core.sampleTool(s), lang: 'ja', angle: 0 }, extra)); return svg; };
  const near = draw({ crop: true, press: 2 });
  const g = all(near, 'press-near');
  assert.equal(g.length, 1);
  assert.deepEqual([g[0].attrs['data-amount'], g[0].attrs['data-press']], ['2', 'up']);
  // Pressed up, it grows up from the shaft: 2 steps of 13.
  const fill = all(near, 'press-near-fill')[0].attrs;
  assert.deepEqual([fill.height, fill.y, fill.fill], ['26', '-26', '#5d6b7e']);
  // The lines for light and firm are above the shaft, 1 and 3 steps away.
  assert.deepEqual([all(near, 'press-near-light')[0].attrs.y1, all(near, 'press-near-firm')[0].attrs.y1], ['-13', '-39']);
  // Wide screens have the meter beside the pick; with the arrow keys (no amount) there is none either.
  assert.equal(all(draw({ crop: false, press: 2 }), 'press-near').length, 0);
  assert.equal(all(draw({ crop: true, press: null }), 'press-near').length, 0);
});
test('the front view, compact (two side by side on a narrow screen): cut to the housing, larger, without the names of the parts', () => {
  const context = load();
  const D = context.WaferDiagrams, core = context.WaferCore;
  const draw = extra => { const svg = node('svg'); D.renderFront(svg, Object.assign({ key: core.CORRECT, insertion: 1, angle: 0, selected: 2, lang: 'ja', showBlockers: true, heading: '3番の板' }, extra)); return svg; };
  const full = draw({}), compact = draw({ compact: true });
  assert.equal(compact.attrs.viewBox, '100 65 300 300');
  for (const part of ['front-heading', 'label-shear-upper', 'label-groove', 'label-key', 'groove-leader']) {
    assert.equal(all(full, part).length > 0, true, part);
    assert.equal(all(compact, part).length, 0, part);
  }
  // The drawing itself is all there: the wafer, the key, the shear marks.
  for (const part of ['housing-face', 'plug-face', 'key-contact-edge', 'shear-mark-upper', 'shear-mark-lower']) assert.equal(all(compact, part).length, all(full, part).length, part);
});