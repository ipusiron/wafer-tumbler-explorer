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

test('the count chart has one column for each wafer and one cell for each way, with the rings of the two locks', () => {
  const context = load(), c = context.WaferCore;
  const draw = (options, extra) => {
    const svg = node('svg');
    context.WaferDiagrams.renderCount(svg, Object.assign({ count: c.countKeyDiffers(options), lang: 'ja' }, extra));
    return svg;
  };
  // Double-sided, either way per wafer, split key: two sides of five steps.
  let svg = draw({ orientation: 'free', keyType: 'split' }, { example: { sides: [...c.SIDES], windows: [...c.CORRECT] }, changed: { index: 2, side: 'down', window: 2 } });
  assert.equal(parts(svg, 'count-column').length, 5);
  assert.equal(parts(svg, 'count-cell').length, 50);
  assert.deepEqual(parts(svg, 'count-ways').map(t => t.textContent), Array(5).fill('10通り'));
  assert.equal(parts(svg, 'count-example').length, 5);
  assert.equal(parts(svg, 'count-changed').length, 1);
  // Reversible: the same cells, the downward ones pale; each wafer counts 5.
  svg = draw({ orientation: 'free', keyType: 'reversible' }, {});
  assert.equal(parts(svg, 'count-cell').length, 50);
  assert.equal(parts(svg, 'count-side').filter(g => g.attrs.opacity).length, 5);
  assert.deepEqual(parts(svg, 'count-ways').map(t => t.textContent), Array(5).fill('5通り'));
  // Fixed up and down: one side per wafer, taking turns.
  svg = draw({ steps: 3, wafers: 6 }, {});
  assert.deepEqual(parts(svg, 'count-side').map(g => g.attrs['data-side']), ['up', 'down', 'up', 'down', 'up', 'down']);
  assert.equal(parts(svg, 'count-cell').length, 18);
  assert.equal(parts(svg, 'count-example').length, 0);
  // Single-sided, in English.
  svg = node('svg');
  context.WaferDiagrams.renderCount(svg, { count: c.countKeyDiffers({ faces: 'single', steps: 2, wafers: 3 }), lang: 'en' });
  assert.deepEqual(parts(svg, 'count-side').map(g => g.attrs['data-side']), ['up', 'up', 'up']);
  assert.deepEqual(parts(svg, 'count-ways').map(t => t.textContent), ['2 ways', '2 ways', '2 ways']);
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
