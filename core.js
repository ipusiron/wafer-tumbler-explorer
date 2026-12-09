(function (root, factory) {
  'use strict';

  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.WaferCore = api;
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Fictional, unitless teaching geometry; these are not manufacturing
  // dimensions. Heights are measured up from the center of the plug.
  const CORRECT = Object.freeze([3, 5, 2, 4, 3]);
  // Where the edge of the window that the key touches sits, counted from the
  // spring-side end of each wafer: 12 + WINDOWS[i]. The matching key has the
  // same cut heights.
  const WINDOWS = CORRECT;
  const POSITIONS = Object.freeze([24, 48, 72, 96, 120]);
  // Which way each wafer sticks out with no key (pushed by its spring). In
  // this model they alternate; this is a choice of the model, not a rule.
  const SIDES = Object.freeze(['up', 'down', 'up', 'down', 'up']);
  // Radius of the plug: the two shear lines are at +R and -R.
  const R = 12;
  // Length of a wafer, the same as the diameter of the plug.
  const WAFER = 2 * R;
  const WINDOW_HEIGHT = 12;
  // How far a wafer sticks out with no key.
  const REST = 2;
  // Depth of each groove in the housing (one above, one below).
  const GROOVE = 4;
  // Length of a spring when its wafer is lined up.
  const SPRING_BASE = 6;
  // How far the plug turns, in degrees.
  const TURN = 90;
  const TIP = 132;
  // Half the width of the flat bottom of every cut, on every key.
  const CUT_FLAT = 4;
  // The uncut blank: each edge is BLADE above or below the middle. A cut
  // of height 5 is still half a step deep.
  const BLADE = 5.5;
  // Width of the slope of a cut, per step of depth.
  const RAMP = 2;
  // Length over which the blade comes down to its tip.
  const TIP_TAPER = 8;
  // Seen from the front: the blade is KEY_HALF_THICKNESS each side of the
  // middle. The keyway is a slot KEYWAY.halfWidth wide and
  // KEYWAY.halfHeight high on each side, with a small ward on each side
  // (KEYWAY.ward deep). The blade (BLADE high, KEY_HALF_THICKNESS thick)
  // fits through it. The housing is HOUSING across from the middle.
  const KEY_HALF_THICKNESS = 1.6;
  const KEYWAY = Object.freeze({ halfWidth: 2.4, halfHeight: 6.2, ward: 0.6 });
  const HOUSING = 18;
  const ALIGNMENT_EPSILON = 1e-9;

  // A wafer that sticks out upward is pulled down by the lower edge of the
  // key; one that sticks out downward is pulled up by the upper edge.
  function edgeOf(index) { return SIDES[index] === 'up' ? 'lower' : 'upper'; }

  function validateKey(key) {
    if (!Array.isArray(key) || key.length !== POSITIONS.length) {
      throw new TypeError('A key must be an array of five integer heights.');
    }
    for (const height of key) {
      if (!Number.isInteger(height) || height < 1 || height > 5) {
        throw new RangeError('Each key height must be an integer from 1 to 5.');
      }
    }
    return key.slice();
  }

  function validateEdge(edge) {
    if (edge !== 'lower' && edge !== 'upper') throw new RangeError('The edge must be lower or upper.');
    return edge;
  }

  // Two kinds of key (cut.type, 'reversible' when not given):
  //  'split'      each edge is cut only for the wafers it touches (the lower
  //               edge for wafers 1, 3, 5; the upper edge for 2 and 4). It
  //               fits only one way up.
  //  'reversible' both edges are cut at all five places with the same cuts,
  //               so the key is the same upside down.
  // cut.flipped: the key goes in upside down, so its upper edge becomes the
  // lower edge and the other way round.
  const KEY_TYPES = Object.freeze(['split', 'reversible']);
  function validateCut(cut) {
    const options = cut === undefined ? {} : cut;
    if (!options || typeof options !== 'object') throw new TypeError('The cut options must be an object.');
    const type = options.type === undefined ? 'reversible' : options.type;
    if (KEY_TYPES.indexOf(type) < 0) throw new RangeError('The key type must be split or reversible.');
    const flipped = options.flipped === undefined ? false : options.flipped;
    if (typeof flipped !== 'boolean') throw new TypeError('Flipped must be true or false.');
    return { type: type, flipped: flipped };
  }

  // One edge of the double-bitted blade. The uncut blank is BLADE high on
  // each side. Each cut has a flat bottom CUT_FLAT each side of its wafer,
  // at the height of the cut, with a slope on each side (RAMP wide per step
  // of depth). Between two cuts the edge goes back up to the full height of
  // the blank; where two slopes meet before that, they meet in a point.
  // On a 'split' key, where a wafer of the other edge sits, this edge is
  // uncut and only passes through its window. Shoulder at x=0, tip at TIP;
  // the edge comes down to 0 over the last TIP_TAPER.
  function edgeProfile(key, edge, cut) {
    const heights = validateKey(key);
    validateEdge(edge);
    const options = validateCut(cut);
    // Upside down, this edge was the other edge of the key.
    const own = options.flipped ? (edge === 'lower' ? 'upper' : 'lower') : edge;
    const indexes = POSITIONS.map(function (x, i) { return i; }).filter(function (i) { return options.type === 'reversible' || edgeOf(i) === own; });
    const points = [{ x: 0, y: BLADE }];
    const taper = TIP - TIP_TAPER;
    let previous = null;
    indexes.forEach(function (i) {
      const x = POSITIONS[i], h = heights[i], ramp = RAMP * (BLADE - h);
      const start = x - CUT_FLAT - ramp;
      if (previous === null) points.push({ x: start, y: BLADE });
      else {
        const end = previous.x + CUT_FLAT + previous.ramp;
        if (end < start) points.push({ x: end, y: BLADE }, { x: start, y: BLADE });
        else if (end === start) points.push({ x: end, y: BLADE });
        else {
          // The slope up from the last cut meets the slope down into this one.
          const a = previous.x + CUT_FLAT, b = x - CUT_FLAT;
          const meet = (RAMP * (h - previous.h) + a + b) / 2;
          points.push({ x: meet, y: previous.h + (meet - a) / RAMP });
        }
      }
      points.push({ x: x - CUT_FLAT, y: h }, { x: x + CUT_FLAT, y: h });
      previous = { x: x, h: h, ramp: ramp };
    });
    // After the last cut: back up to the full height, unless the tip taper
    // starts first.
    const end = previous.x + CUT_FLAT + previous.ramp;
    if (end < taper) points.push({ x: end, y: BLADE }, { x: taper, y: BLADE });
    points.push({ x: TIP, y: 0 });
    return points;
  }

  // The outline of the keyway seen from the front, in model units (x to the
  // right, y up, the middle of the plug at 0). The upper ward is on the
  // left, the lower one on the right.
  function keywayOutline() {
    const w = KEYWAY.halfWidth, h = KEYWAY.halfHeight, d = KEYWAY.ward;
    return [[-w, -h], [w, -h], [w, -2.6], [w - d, -2], [w - d, -0.6], [w, 0], [w, h], [-w, h], [-w, 2.6], [-w + d, 2], [-w + d, 0.6], [-w, 0]]
      .map(function (p) { return { x: p[0], y: p[1] }; });
  }

  // The cross-section of the blade where the key is at position x along it
  // (key units, shoulder 0, tip TIP): a rectangle from the lower edge up to
  // the upper edge. Null where there is no blade.
  function keySection(key, x, cut) {
    if (!Number.isFinite(x)) throw new TypeError('The position must be finite.');
    const up = heightOnProfile(edgeProfile(key, 'upper', cut), x);
    const low = heightOnProfile(edgeProfile(key, 'lower', cut), x);
    if (up + low <= 0) return null;
    return { left: -KEY_HALF_THICKNESS, right: KEY_HALF_THICKNESS, top: up, bottom: -low };
  }

  function heightOnProfile(points, x) {
    if (x < points[0].x || x > points[points.length - 1].x) return 0;
    for (let i = 1; i < points.length; i += 1) {
      const right = points[i];
      if (x <= right.x) {
        const left = points[i - 1];
        const fraction = (x - left.x) / (right.x - left.x);
        return left.y + (right.y - left.y) * fraction;
      }
    }
    return 0;
  }

  function heightAt(key, edge, x, cut) {
    if (!Number.isFinite(x)) throw new TypeError('The profile position must be finite.');
    return heightOnProfile(edgeProfile(key, edge, cut), x);
  }

  // cut: { type: 'split' | 'reversible', flipped: boolean } (both optional).
  function sample(key, p, cut) {
    return sampleOn({ lower: edgeProfile(key, 'lower', cut), upper: edgeProfile(key, 'upper', cut) }, TIP, p);
  }

  // The wafers on a key whose two edges are profiles.lower and
  // profiles.upper, with the shoulder at x=0 and the tip at length, inserted
  // by the fraction p of that length.
  function sampleOn(profiles, length, p) {
    if (!profiles || !Array.isArray(profiles.lower) || !Array.isArray(profiles.upper)) {
      throw new TypeError('Both edges of the key are required.');
    }
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      throw new RangeError('Insertion must be a finite number from 0 to 1.');
    }
    const translation = length * (p - 1);
    const wafers = POSITIONS.map(function (x, i) {
      // Move the whole key under stationary wafers. Each wafer reads the
      // edge where it is now, rather than moving straight to its final place.
      const side = SIDES[i];
      const edge = edgeOf(i);
      const other = edge === 'lower' ? 'upper' : 'lower';
      // The key is under this wafer only once its tip has reached it.
      const reached = x - translation <= length;
      const contactHeight = heightOnProfile(profiles[edge], x - translation);
      const otherHeight = heightOnProfile(profiles[other], x - translation);
      const reach = WINDOWS[i] - contactHeight;
      // Positive: toward the spring side (out with no key); negative: the other way.
      const out = Math.min(REST, reach);
      const aligned = Math.abs(out) <= ALIGNMENT_EPSILON;
      const groove = aligned ? null : (side === 'up') === (out > 0) ? 'up' : 'down';
      return {
        index: i + 1,
        x: x,
        side: side,
        edge: edge,
        window: WINDOWS[i],
        contactHeight: contactHeight,
        otherHeight: otherHeight,
        out: out,
        center: side === 'up' ? out : -out,
        // The window edge rests on the key. With no key under it, nothing
        // touches, even where the edge would sit at height 0 (wafer 3).
        touching: reached && reach <= REST,
        aligned: aligned,
        groove: groove,
        // Which groove stops the plug: the one on the spring side (the cut
        // is too low) or the one on the other side (the cut is too high).
        blocker: aligned ? null : out > 0 ? 'spring' : 'opposite',
        springLength: SPRING_BASE + out
      };
    });
    const alignedCount = wafers.filter(function (wafer) { return wafer.aligned; }).length;
    const allAligned = alignedCount === POSITIONS.length;
    return {
      wafers: wafers,
      alignedCount: alignedCount,
      allAligned: allAligned,
      // Animation/paused state belongs to the application, not this geometry.
      canTurn: p === 1 && allAligned
    };
  }

  return Object.freeze({
    CORRECT: CORRECT,
    WINDOWS: WINDOWS,
    POSITIONS: POSITIONS,
    SIDES: SIDES,
    R: R,
    WAFER: WAFER,
    WINDOW_HEIGHT: WINDOW_HEIGHT,
    REST: REST,
    GROOVE: GROOVE,
    SPRING_BASE: SPRING_BASE,
    TURN: TURN,
    TIP: TIP,
    CUT_FLAT: CUT_FLAT,
    BLADE: BLADE,
    RAMP: RAMP,
    TIP_TAPER: TIP_TAPER,
    KEY_HALF_THICKNESS: KEY_HALF_THICKNESS,
    KEYWAY: KEYWAY,
    HOUSING: HOUSING,
    keywayOutline: keywayOutline,
    keySection: keySection,
    KEY_TYPES: KEY_TYPES,
    validateCut: validateCut,
    edgeOf: edgeOf,
    validateKey: validateKey,
    edgeProfile: edgeProfile,
    heightOnProfile: heightOnProfile,
    heightAt: heightAt,
    sample: sample,
    sampleOn: sampleOn
  });
}));
