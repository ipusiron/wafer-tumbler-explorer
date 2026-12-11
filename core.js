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
  // sides: the way each wafer sticks out (SIDES when not given).
  function edgeOf(index, sides) { return (sides || SIDES)[index] === 'up' ? 'lower' : 'upper'; }

  function validateSides(sides) {
    if (!Array.isArray(sides) || sides.length !== POSITIONS.length || sides.some(function (side) { return side !== 'up' && side !== 'down'; })) {
      throw new RangeError('The sides must be five of up or down.');
    }
    return sides.slice();
  }

  // A lock: which way each wafer sticks out, and where the window edge that
  // the key touches sits (the same scale as the cuts of a key).
  function validateLock(lock) {
    if (lock === undefined) return { sides: SIDES.slice(), windows: WINDOWS.slice() };
    if (!lock || typeof lock !== 'object') throw new TypeError('A lock must be an object.');
    const sides = lock.sides === undefined ? SIDES.slice() : validateSides(lock.sides);
    const windows = lock.windows === undefined ? WINDOWS.slice() : validateKey(lock.windows);
    return { sides: sides, windows: windows };
  }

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
    const result = { type: type, flipped: flipped };
    // cut.sides: the lock the key was cut for (which edge each cut is on, for
    // a 'split' key). SIDES when not given.
    if (options.sides !== undefined) result.sides = validateSides(options.sides);
    return result;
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
    const indexes = POSITIONS.map(function (x, i) { return i; }).filter(function (i) { return options.type === 'reversible' || edgeOf(i, options.sides) === own; });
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
    // An edge with no cuts (the upper edge of a key cut for a single-sided
    // lock) stays at the full height of the blank.
    if (previous === null) {
      points.push({ x: taper, y: BLADE }, { x: TIP, y: 0 });
      return points;
    }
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

  // cut: { type: 'split' | 'reversible', flipped: boolean, sides } (all optional).
  // lock: { sides, windows } (both optional; this model's lock when not given).
  function sample(key, p, cut, lock) {
    return sampleOn({ lower: edgeProfile(key, 'lower', cut), upper: edgeProfile(key, 'upper', cut) }, TIP, p, lock);
  }

  // The wafers on a key whose two edges are profiles.lower and
  // profiles.upper, with the shoulder at x=0 and the tip at length, inserted
  // by the fraction p of that length.
  function sampleOn(profiles, length, p, lock) {
    if (!profiles || !Array.isArray(profiles.lower) || !Array.isArray(profiles.upper)) {
      throw new TypeError('Both edges of the key are required.');
    }
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      throw new RangeError('Insertion must be a finite number from 0 to 1.');
    }
    const built = validateLock(lock);
    const translation = length * (p - 1);
    const wafers = POSITIONS.map(function (x, i) {
      // Move the whole key under stationary wafers. Each wafer reads the
      // edge where it is now, rather than moving straight to its final place.
      const side = built.sides[i];
      const edge = edgeOf(i, built.sides);
      const other = edge === 'lower' ? 'upper' : 'lower';
      // The key is under this wafer only once its tip has reached it.
      const reached = x - translation <= length;
      const contactHeight = heightOnProfile(profiles[edge], x - translation);
      const otherHeight = heightOnProfile(profiles[other], x - translation);
      const reach = built.windows[i] - contactHeight;
      // Positive: toward the spring side (out with no key); negative: the other way.
      const out = Math.min(REST, reach);
      const aligned = Math.abs(out) <= ALIGNMENT_EPSILON;
      const groove = aligned ? null : (side === 'up') === (out > 0) ? 'up' : 'down';
      return {
        index: i + 1,
        x: x,
        side: side,
        edge: edge,
        window: built.windows[i],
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

  // Counting key differs: how many locks of one design need different keys.
  // faces: 'single' (every wafer sticks out upward) or 'double'.
  // orientation (double only): 'fixed' (the wafers take turns, up first, as
  // in this model) or 'free' (each wafer may be put in either way up).
  // keyType: as in validateCut. steps: how many cut heights there are; they
  // are the shallow ones, from 6 - steps to 5 (countHeights: with few steps
  // there is no need to cut deep). There is no uncut step 0. wafers: how
  // many wafers. The other tabs keep heights 1 to 5.
  // The counts are products worked out from these rules, not figures for
  // any real product.
  const FACES = Object.freeze(['single', 'double']);
  const ORIENTATIONS = Object.freeze(['fixed', 'free']);
  const STEP_RANGE = Object.freeze([2, 5]);
  const WAFER_RANGE = Object.freeze([3, 6]);
  function validateCount(options) {
    const o = options || {};
    const faces = o.faces === undefined ? 'double' : o.faces;
    const orientation = o.orientation === undefined ? 'fixed' : o.orientation;
    const keyType = o.keyType === undefined ? 'reversible' : o.keyType;
    const steps = o.steps === undefined ? 5 : o.steps;
    const wafers = o.wafers === undefined ? 5 : o.wafers;
    if (FACES.indexOf(faces) < 0) throw new RangeError('Faces must be single or double.');
    if (ORIENTATIONS.indexOf(orientation) < 0) throw new RangeError('The orientation must be fixed or free.');
    if (KEY_TYPES.indexOf(keyType) < 0) throw new RangeError('The key type must be split or reversible.');
    if (!Number.isInteger(steps) || steps < STEP_RANGE[0] || steps > STEP_RANGE[1]) throw new RangeError('Steps must be an integer from 2 to 5.');
    if (!Number.isInteger(wafers) || wafers < WAFER_RANGE[0] || wafers > WAFER_RANGE[1]) throw new RangeError('Wafers must be an integer from 3 to 6.');
    return { faces: faces, orientation: orientation, keyType: keyType, steps: steps, wafers: wafers };
  }
  // The way each wafer sticks out in a lock of `count` wafers whose up or
  // down is fixed: all up on a single-sided lock; up, down, up, ... on a
  // double-sided one.
  function fixedSides(faces, count) {
    const out = [];
    for (let i = 0; i < count; i += 1) out.push(faces === 'single' || i % 2 === 0 ? 'up' : 'down');
    return out;
  }
  function countKeyDiffers(options) {
    const o = validateCount(options);
    // Up or down adds a choice only when the lock may be built either way
    // and the key can tell the two apart: a key cut on one edge per wafer
    // has the cut on one edge only. A reversible key has the same cut on both
    // edges, so a wafer meets the same height either way up.
    const sideChoices = o.faces === 'double' && o.orientation === 'free' && o.keyType === 'split' ? 2 : 1;
    const perPlace = sideChoices * o.steps;
    let total = 1;
    for (let i = 0; i < o.wafers; i += 1) total *= perPlace;
    return {
      options: o,
      sideChoices: sideChoices,
      // The lock may be built either way up (whether or not the key can tell).
      sidesFree: o.faces === 'double' && o.orientation === 'free',
      perPlace: perPlace,
      factors: Array(o.wafers).fill(perPlace),
      total: total,
      sides: fixedSides(o.faces, o.wafers)
    };
  }
  // At risk of breaking where what is left of the blade is this or less
  // (half the blade; see riskyKeys).
  const RISKY_WIDTH = BLADE;
  // The cut heights used in "Count key differs" with this many steps: the
  // shallow ones, from 6 - steps to 5 (2 steps: 4 and 5; 5 steps: 1 to 5).
  function countHeights(steps) {
    const top = STEP_RANGE[1], out = [];
    for (let h = top + 1 - steps; h <= top; h += 1) out.push(h);
    return out;
  }
  // The narrowest part of the blade, where the deepest step is cut, for the
  // kind of key and the steps in options (as in validateCount). The deepest
  // cut is height 6 - steps. A reversible key is cut at the same place on
  // both edges to the same depth, so h + h is left; a key cut on one edge
  // per wafer keeps the other edge whole, so h + BLADE is left. Model units,
  // not a real size. Strength is judged by this width only (no material,
  // thickness, or turning force).
  function narrowestBlade(options) {
    const o = validateCount(options);
    const blade = 2 * BLADE, deepest = countHeights(o.steps)[0];
    const width = o.keyType === 'reversible' ? 2 * deepest : deepest + BLADE;
    return { keyType: o.keyType, steps: o.steps, deepest: deepest, blade: blade, width: width, ratio: width / blade, risky: width <= RISKY_WIDTH };
  }
  // Keys at risk of breaking, and the realistic number of key differs. The
  // model cannot say which width is strong enough, so it takes one rule from
  // the example of patent US5265455A (a key about 8 mm wide keeps the cuts
  // on its two edges more than 4 mm apart, half its width): a key is at
  // risk where what is left of the blade is RISKY_WIDTH (half the blade,
  // BLADE = 5.5) or less. Not a real standard; a rule of the model fitted to
  // that example. Where height h is cut, a reversible key keeps h + h (cut
  // from both edges); a key cut on one edge per wafer keeps h + BLADE.
  //  reversible: heights 1 and 2 leave 2 and 4: a key with either at any
  //              place is at risk. The heights are 6 - steps to 5, so with
  //              2 or 3 steps none is at risk, and from 3 steps on the safe
  //              keys stay 3^wafers (heights 3 to 5): more steps only add
  //              risky deep ones.
  //  split:      at least 1 + 5.5 = 6.5 is left: none at risk.
  // The choices of up or down (countKeyDiffers' sideChoices) count as they
  // do in the total.
  function riskyKeys(options) {
    const o = validateCount(options), count = countKeyDiffers(o);
    const left = function (h) { return o.keyType === 'reversible' ? 2 * h : h + BLADE; };
    const safeHeights = [], riskyHeights = [];
    countHeights(o.steps).forEach(function (h) { (left(h) > RISKY_WIDTH ? safeHeights : riskyHeights).push(h); });
    let safe = 1;
    for (let i = 0; i < o.wafers; i += 1) safe *= count.sideChoices * safeHeights.length;
    return {
      options: o, limit: RISKY_WIDTH, blade: 2 * BLADE,
      safeHeights: safeHeights, riskyHeights: riskyHeights,
      perPlace: count.sideChoices * safeHeights.length,
      total: count.total, risky: count.total - safe, realistic: safe,
      narrowest: left(countHeights(o.steps)[0]), example: riskyHeights.length ? riskyHeights[0] : null
    };
  }
  // A lock like this model's, with one wafer changed: flip puts it in the
  // other way up; window moves the window edge to another cut height.
  // faces: 'single' locks have every wafer sticking out upward.
  function changedLock(faces, index, change) {
    if (FACES.indexOf(faces) < 0) throw new RangeError('Faces must be single or double.');
    if (!Number.isInteger(index) || index < 0 || index >= POSITIONS.length) throw new RangeError('The wafer index must be from 0 to 4.');
    const c = change || {};
    const sides = fixedSides(faces, POSITIONS.length), windows = WINDOWS.slice();
    if (c.flip) sides[index] = sides[index] === 'up' ? 'down' : 'up';
    if (c.window !== undefined) {
      if (!Number.isInteger(c.window) || c.window < 1 || c.window > 5) throw new RangeError('The window must be an integer from 1 to 5.');
      windows[index] = c.window;
    }
    return { sides: sides, windows: windows };
  }

  // ---- Opening with tools: a pick and a tension wrench ----
  // Teaching values for this model only; nothing here was measured on a lock.
  // With a turning force (tension), the plug turns a little until the end of
  // one wafer touches the side of its groove: that wafer is pinched (it
  // binds). Moved exactly to the middle, its ends leave the grooves, the plug
  // turns a little more, and the ends of that wafer come to rest on the inner
  // surface of the housing beside the grooves, so its spring cannot push it
  // back: it stays (it is set). Then the next wafer binds.
  // Distances are measured sideways at the rim of the plug (radius R).
  // TOOL_GAP: how far the end of a wafer can move sideways in its groove
  // before it touches the side of the groove.
  const TOOL_GAP = 1.2;
  // How far the slot of each wafer is turned off straight, measured at the
  // rim; plus is clockwise (seen from the key side). The order in which the
  // wafers bind comes from these values and the direction of turning.
  const TOOL_OFFSETS = Object.freeze({
    a: Object.freeze([0.5, -0.5, 1.0, 0, -1.0]),
    b: Object.freeze([-1.0, 0.5, 0, 1.0, -0.5])
  });
  // After the last wafer stays, the plug turns this much more.
  const TOOL_STEP = 0.5;
  // How far the pick can move a wafer: from three steps past the middle
  // (its other end in the other groove) to where its spring holds it.
  const PICK_RANGE = Object.freeze([-(GROOVE - 1), REST]);
  // The tools: the hook pick (moves one wafer at a time), the ball pick and
  // the diamond (rake along the wafers), and the half diamond, which does
  // both. The diamond moves as the ball does (TOOL_LIKE). The half diamond
  // goes into one window and turns over as the hook does, and rakes as the
  // ball does, with one rule of its own: its peak is on one side only, so a
  // stroke touches only the edges on the side the peak points to (its
  // facing). No other new rule.
  const TOOL_KINDS = Object.freeze(['hook', 'half-diamond', 'ball', 'diamond']);
  const TOOL_LIKE = Object.freeze({ hook: 'hook', 'half-diamond': 'hook', ball: 'ball', diamond: 'ball' });
  // Whether a tool is ball-like: it only rakes, is the same above and below
  // (no tip to turn over), and does not go into one window.
  function toolRakes(kind) {
    if (TOOL_KINDS.indexOf(kind) < 0) throw new RangeError('Unknown tool.');
    return TOOL_LIKE[kind] === 'ball';
  }
  // Whether a tool can rake at all: the ball-like ones and the half diamond.
  function toolCanRake(kind) {
    if (TOOL_KINDS.indexOf(kind) < 0) throw new RangeError('Unknown tool.');
    return TOOL_LIKE[kind] === 'ball' || kind === 'half-diamond';
  }
  const EDGES = Object.freeze(['align', 'back']);
  // Which way the tip of the hook points. It is turned over by hand only.
  const FACINGS = Object.freeze(['down', 'up']);
  // The ball pick. Its ball is round and the same above and below, so it is
  // never turned over. It is thinner than the window (radius BALL_R, the
  // window is WINDOW_HEIGHT high), so at one time it touches either the
  // upper edges of the windows or the lower edges, not both.
  //  BALL_RANGE  where the middle of the ball can be along the keyway: from
  //              outside the lock (where it starts) to behind the last wafer
  //              (the back).
  //  BALL_REACH  the ball touches a wafer while it is this close to it.
  //  BALL_PAST   a firm stroke takes a wafer this far past the middle.
  //  BALL_REST   the height of the ball while it presses on nothing: it
  //              passes through every window, as the wafers rest.
  const BALL_R = 1;
  const BALL_RANGE = Object.freeze([-12, 128]);
  const BALL_REACH = 5;
  const BALL_PAST = 1;
  const BALL_REST = 1;
  // Half the thickness of a wafer along the keyway (as drawn from the side).
  const WAFER_SIDE = 3;
  // press: which edges the ball presses on ('up': the upper edges, pushed
  // up; 'down': the lower edges, pushed down), or null.
  const PRESSES = Object.freeze(['up', 'down']);
  // The force of the tension (the ball pick only; the hook moves the same
  // with either) and the force of a stroke of the ball.
  const STRENGTHS = Object.freeze(['light', 'heavy']);
  const FORCES = Object.freeze(['light', 'firm']);
  // What the last stroke did: set (the pinched wafer lined up and stays),
  // overset (it went past the middle), back (a wafer pulled in too far was
  // pushed back and stays), stiff (heavy tension, light stroke: the pinched
  // wafer did not move), wrong (the stroke pressed the edge that pushes the
  // pinched wafer away from the middle: nothing moved).
  const RAKE_RESULTS = Object.freeze(['set', 'overset', 'back', 'stiff', 'wrong']);
  // How hard the ball is pressed against the edges comes from how far it is
  // pushed up or down before it is drawn out, in steps of the drag (one step
  // is how far it must go to press at all). BALL_PRESS.light: it presses
  // (lightly) from this many steps; BALL_PRESS.firm: firmly from this many.
  // Going back, it lets go below half a step and turns light again half a
  // step under firm. Never the speed: that depends on the device.
  const BALL_PRESS = Object.freeze({ light: 1, firm: 3 });
  function ballForce(amount, was) {
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError('How far the ball is pressed is a number from 0.');
    const before = was === undefined ? null : was;
    if (before !== null && FORCES.indexOf(before) < 0) throw new RangeError('A stroke is light or firm.');
    if (amount < (before === null ? BALL_PRESS.light : BALL_PRESS.light / 2)) return null;
    return amount >= (before === 'firm' ? BALL_PRESS.firm - .5 : BALL_PRESS.firm) ? 'firm' : 'light';
  }
  // Which edge moves wafer i toward the middle: down for a wafer that sticks
  // out upward, up for one that sticks out downward.
  function middleWay(index) { return SIDES[index] === 'up' ? 'down' : 'up'; }

  function requireObject(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object.');
  }
  function validateToolSettings(settings) {
    if (typeof settings.tension !== 'boolean') throw new TypeError('Tension must be true or false.');
    if (settings.direction !== 'cw' && settings.direction !== 'ccw') throw new RangeError('The direction must be cw or ccw.');
    if (settings.layout !== 'a' && settings.layout !== 'b') throw new RangeError('The layout must be a or b.');
    if (TOOL_KINDS.indexOf(settings.tool) < 0) throw new RangeError('Unknown tool.');
    if (STRENGTHS.indexOf(settings.strength) < 0) throw new RangeError('The tension is light or heavy.');
    if (FORCES.indexOf(settings.force) < 0) throw new RangeError('A stroke is light or firm.');
  }
  // The ball: where its middle is (at), which edges it presses (press), and
  // for the stroke going on or last made, whether it has already changed a
  // wafer (spent) and what it did (result: { index, kind } or null).
  function validateBall(ball) {
    requireObject(ball, 'Ball');
    if (!Number.isFinite(ball.at) || ball.at < BALL_RANGE[0] || ball.at > BALL_RANGE[1]) throw new RangeError('The ball goes from -12 to 128.');
    const press = ball.press === undefined ? null : ball.press;
    if (press !== null && PRESSES.indexOf(press) < 0) throw new RangeError('The ball presses up or down.');
    const spent = ball.spent === undefined ? false : ball.spent;
    if (typeof spent !== 'boolean') throw new TypeError('Spent must be true or false.');
    const result = ball.result === undefined ? null : ball.result;
    if (result !== null) {
      requireObject(result, 'Result');
      if (!Number.isInteger(result.index) || result.index < 0 || result.index >= POSITIONS.length || RAKE_RESULTS.indexOf(result.kind) < 0) throw new RangeError('Unknown result of a stroke.');
    }
    return { at: ball.at, press: press, spent: spent, result: result === null ? null : { index: result.index, kind: result.kind } };
  }
  // The ball starts outside the lock, as the hook does.
  function restingBall() { return { at: BALL_RANGE[0], press: null, spent: false, result: null }; }
  // contact: where the pick is and what it does.
  //  selected  the wafer the tip is at (0 to 4)
  //  inserted  0 (outside the lock) to 1 (the tip at that wafer)
  //  out       where the pick would put that wafer (the same measure as
  //            sample(): plus toward its spring, 0 lined up, minus past the
  //            middle), or null when the pick only rests there
  //  edge      'align': the tip is on the edge of the window that moves the
  //            wafer toward the middle (down for wafers 1, 3, 5, up for 2, 4);
  //            the spring keeps the wafer against it. 'back': the other edge,
  //            which pushes the wafer back toward its spring.
  //  facing    'down' (at first) or 'up': which way the tip of the hook
  //            points. The tip pushes the edge it points to; the back of
  //            the pick pushes the other edge. Either way the wafer moves
  //            the same.
  function validateToolContact(contact) {
    requireObject(contact, 'Contact');
    const facing = contact.facing === undefined ? 'down' : contact.facing;
    if (FACINGS.indexOf(facing) < 0) throw new RangeError('The tip of the pick points down or up.');
    if (!Number.isInteger(contact.selected) || contact.selected < 0 || contact.selected >= POSITIONS.length) throw new RangeError('The wafer must be an integer from 0 to 4.');
    if (!Number.isFinite(contact.inserted) || contact.inserted < 0 || contact.inserted > 1) throw new RangeError('Insertion must be a finite number from 0 to 1.');
    const out = contact.out === undefined ? null : contact.out;
    if (out !== null && (!Number.isFinite(out) || out < PICK_RANGE[0] || out > PICK_RANGE[1])) throw new RangeError('The pick moves a wafer from -3 to 2.');
    const edge = contact.edge === undefined ? 'align' : contact.edge;
    if (EDGES.indexOf(edge) < 0) throw new RangeError('The edge must be align or back.');
    return { selected: contact.selected, inserted: contact.inserted, out: out, edge: edge, facing: facing };
  }
  function copyToolState(state) {
    requireObject(state, 'Tool state');
    validateToolSettings(state);
    if (!Array.isArray(state.set) || state.set.length !== POSITIONS.length || !Array.isArray(state.overset) || state.overset.length !== POSITIONS.length) {
      throw new TypeError('A tool state has five set flags and five overset places.');
    }
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (typeof state.set[i] !== 'boolean') throw new TypeError('Set flags must be true or false.');
      const place = state.overset[i];
      if (place !== null && (!Number.isFinite(place) || place < PICK_RANGE[0] || place >= -ALIGNMENT_EPSILON)) throw new RangeError('A wafer pulled in too far is past the middle.');
      if (state.set[i] && place !== null) throw new RangeError('A wafer cannot stay and be pulled in too far at once.');
      if (!state.tension && (state.set[i] || place !== null)) throw new RangeError('Only tension keeps a wafer in place.');
    }
    if (state.justSet !== null && (!Number.isInteger(state.justSet) || !state.set[state.justSet])) throw new RangeError('The wafer just lined up must be one that stays.');
    return {
      tension: state.tension, direction: state.direction, layout: state.layout, tool: state.tool,
      strength: state.strength, force: state.force,
      set: state.set.slice(), overset: state.overset.slice(), justSet: state.justSet,
      contact: validateToolContact(state.contact),
      ball: validateBall(state.ball)
    };
  }
  function freezeToolState(state) {
    Object.freeze(state.set); Object.freeze(state.overset); Object.freeze(state.contact);
    if (state.ball.result) Object.freeze(state.ball.result);
    Object.freeze(state.ball);
    return Object.freeze(state);
  }
  function clearToolRetention(state) {
    state.set = Array(POSITIONS.length).fill(false);
    state.overset = Array(POSITIONS.length).fill(null);
    state.justSet = null;
  }
  function createToolState(options) {
    const o = options === undefined ? {} : options;
    requireObject(o, 'Tool options');
    const state = {
      tension: Object.hasOwn(o, 'tension') ? o.tension : false,
      direction: Object.hasOwn(o, 'direction') ? o.direction : 'cw',
      layout: Object.hasOwn(o, 'layout') ? o.layout : 'a',
      tool: Object.hasOwn(o, 'tool') ? o.tool : 'hook',
      strength: Object.hasOwn(o, 'strength') ? o.strength : 'light',
      force: Object.hasOwn(o, 'force') ? o.force : 'light',
      contact: { selected: 2, inserted: 0, out: null, edge: 'align', facing: 'down' },
      ball: restingBall()
    };
    validateToolSettings(state);
    clearToolRetention(state);
    return freezeToolState(state);
  }
  // The order in which the wafers bind: the largest offset in the direction
  // of turning first.
  function bindingOrder(direction, layout) {
    validateToolSettings({ tension: false, direction: direction, layout: layout, tool: 'hook', strength: 'light', force: 'light' });
    const sign = direction === 'cw' ? 1 : -1, offsets = TOOL_OFFSETS[layout];
    return POSITIONS.map(function (x, i) { return i; }).sort(function (a, b) { return sign * offsets[b] - sign * offsets[a]; });
  }
  // The wafer that binds now (the largest offset among those that do not
  // stay; one pulled in too far is that wafer), and how far the plug has
  // turned, measured at the rim.
  function toolBinding(state) {
    if (!state.tension) return { index: null, travel: 0 };
    const sign = state.direction === 'cw' ? 1 : -1, offsets = TOOL_OFFSETS[state.layout];
    let index = null, maximum = -Infinity;
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (!state.set[i] && sign * offsets[i] > maximum) { index = i; maximum = sign * offsets[i]; }
    }
    if (index !== null) return { index: index, travel: TOOL_GAP - maximum };
    const least = Math.min.apply(null, offsets.map(function (o) { return sign * o; }));
    return { index: null, travel: TOOL_GAP - least + TOOL_STEP };
  }
  // The height of the edge of the window that the tip of the pick touches
  // (up from the middle of the plug), for wafer i at out.
  function pickEdgeHeight(index, edge, out) {
    const e = WINDOWS[index];
    const low = SIDES[index] === 'up' ? out - e : e - out - WINDOW_HEIGHT;
    const alignEdge = SIDES[index] === 'up' ? low : low + WINDOW_HEIGHT;
    const backEdge = SIDES[index] === 'up' ? low + WINDOW_HEIGHT : low;
    return edge === 'align' ? alignEdge : backEdge;
  }

  // Every change happens here; sampling never changes the state.
  //  configure: tension, direction, layout, or tool. A change lets every
  //             wafer go.
  //  reset:     lets every wafer go, takes the pick out, and points its tip
  //             down.
  //  contact:   moves the pick (see validateToolContact). Without facing,
  //             the tip keeps pointing the way it did.
  //  face:      turns the pick over (facing 'down' or 'up'). The pick stops
  //             pushing first; wafers that stay or are pulled in too far
  //             stay as they are.
  // With tension, the rules for the wafer at the tip:
  //  - the binding wafer moved to the middle stays (set);
  //  - moved past the middle, its other end goes into the other groove and
  //    is pinched there (overset). So is the wafer just lined up, while the
  //    pick still holds it and goes on;
  //  - a wafer pulled in too far goes back with the other edge of the
  //    window; at the middle it stays;
  //  - a wafer that stays rests on the inner surface of the housing at both
  //    ends and does not move;
  //  - any other wafer follows the pick and goes back when the pick lets go.
  //  ball:      moves the ball pick (tool 'ball' only): at, press (which
  //             edges it presses; null: none), and force (how hard it is
  //             pressed: light or firm; left out, as before). See rakeWafer.
  // The tool and the force of the tension (strength) can change without
  // letting any wafer go: changing the tool takes the pick out of the lock
  // while the tension holds what stays. The force of a stroke (force) comes
  // from the ball itself: how hard it is pressed.
  function updateTool(state, action) {
    const next = copyToolState(state);
    requireObject(action, 'Tool action');
    if (action.type === 'configure') {
      let changed = false;
      for (const property of ['tension', 'direction', 'layout']) {
        if (Object.hasOwn(action, property)) {
          if (next[property] !== action[property]) changed = true;
          next[property] = action[property];
        }
      }
      const tool = Object.hasOwn(action, 'tool') && action.tool !== next.tool;
      for (const property of ['tool', 'strength']) if (Object.hasOwn(action, property)) next[property] = action[property];
      validateToolSettings(next);
      if (changed) clearToolRetention(next);
      if (tool) {
        next.contact = { selected: next.contact.selected, inserted: 0, out: null, edge: 'align', facing: next.contact.facing };
        next.ball = restingBall();
        next.justSet = null;
      }
    } else if (action.type === 'reset') {
      clearToolRetention(next);
      next.contact = { selected: 2, inserted: 0, out: null, edge: 'align', facing: 'down' };
      next.ball = restingBall();
      next.force = 'light';
    } else if (action.type === 'ball') {
      if (!toolCanRake(next.tool)) throw new RangeError('Only the ball pick, the diamond, and the half diamond rake.');
      const was = next.ball;
      if (Object.hasOwn(action, 'force')) {
        if (FORCES.indexOf(action.force) < 0) throw new RangeError('A stroke is light or firm.');
        next.force = action.force;
      }
      const b = validateBall({ at: action.at, press: Object.hasOwn(action, 'press') ? action.press : was.press, spent: was.spent, result: was.result });
      if (next.tool === 'half-diamond') {
        // Raking, the half diamond is not in one window.
        if (next.contact.inserted > 0) next.contact = { selected: next.contact.selected, inserted: 0, out: null, edge: 'align', facing: next.contact.facing };
        // Its peak touches only the edges on its side: pressed the other
        // way, its flat back slides past and presses nothing.
        if (b.press !== null && b.press !== next.contact.facing) b.press = null;
      }
      // A new stroke starts when the ball is pressed (or pressed the other way).
      const fresh = b.press !== null && b.press !== was.press;
      if (fresh) { b.spent = false; b.result = null; }
      next.justSet = null;
      if (b.press !== null) {
        // The wafers the ball reaches on its way, in the order it reaches them.
        const from = fresh ? b.at : was.at, to = b.at;
        const low = Math.min(from, to) - BALL_REACH, high = Math.max(from, to) + BALL_REACH;
        const reached = POSITIONS.map(function (x, i) { return i; }).filter(function (i) { return POSITIONS[i] >= low && POSITIONS[i] <= high; });
        if (to < from) reached.reverse();
        reached.forEach(function (i) { rakeWafer(next, b, i); });
      }
      next.ball = b;
    } else if ((action.type === 'face' || action.type === 'contact') && toolRakes(next.tool)) {
      throw new RangeError('Only the hook pick and the half diamond are put into one window or turned over.');
    } else if (action.type === 'face') {
      const was = next.contact;
      next.contact = validateToolContact({ selected: was.selected, inserted: was.inserted, out: null, edge: 'align', facing: action.facing });
      next.justSet = null;
      // Turned over while raking, the half diamond stops pressing where it is.
      if (next.tool === 'half-diamond') next.ball = { at: next.ball.at, press: null, spent: false, result: null };
    } else if (action.type === 'contact') {
      const c = validateToolContact(Object.assign({}, action, { facing: action.facing === undefined ? next.contact.facing : action.facing }));
      next.contact = c;
      // Put into one window, the half diamond stops raking.
      if (next.tool === 'half-diamond') next.ball = restingBall();
      const i = c.selected, d = c.out;
      const holding = next.tension && c.inserted === 1 && d !== null;
      if (next.justSet !== null && !(holding && c.selected === next.justSet && c.edge === 'align')) next.justSet = null;
      if (holding) {
        const binding = toolBinding(next).index;
        if (c.edge === 'align') {
          if (next.set[i]) {
            if (next.justSet === i && d < -ALIGNMENT_EPSILON) { next.set[i] = false; next.overset[i] = d; next.justSet = null; }
          } else if (next.overset[i] !== null) {
            next.overset[i] = Math.min(next.overset[i], d);
          } else if (binding === i) {
            const place = Math.min(REST, d);
            if (Math.abs(place) <= ALIGNMENT_EPSILON) { next.set[i] = true; next.justSet = i; }
            else if (place < -ALIGNMENT_EPSILON) next.overset[i] = place;
          }
        } else if (next.overset[i] !== null) {
          const place = Math.max(next.overset[i], d);
          if (place >= -ALIGNMENT_EPSILON) { next.overset[i] = null; next.set[i] = true; }
          else next.overset[i] = place;
        }
      }
    } else {
      throw new RangeError('Unknown tool action.');
    }
    return freezeToolState(next);
  }

  // The ball, pressed toward press, reaches wafer i. With tension, at most
  // one wafer changes in one stroke:
  //  - the pinched wafer, pressed toward the middle: a light stroke under
  //    light tension lines it up and it stays; a firm stroke takes it past
  //    the middle, pulled in too far (whatever the tension); a light stroke
  //    under heavy tension does not move it (stiff: an inference of this
  //    model, not from a source);
  //  - the pinched wafer pressed away from the middle does not move (wrong);
  //  - a wafer pulled in too far, pressed back from the other side, goes
  //    back to the middle and stays (heavy tension with a light stroke: stiff);
  //  - a wafer that stays does not move; any other wafer follows the ball
  //    and goes back after it (see sampleTool).
  function rakeStiff(state) { return state.strength === 'heavy' && state.force === 'light'; }
  function rakeWafer(state, ball, i) {
    if (!state.tension || ball.spent || state.set[i]) return;
    const toMiddle = ball.press === middleWay(i);
    const note = function (kind) { if (ball.result === null || ball.result.kind === 'wrong') ball.result = { index: i, kind: kind }; };
    if (state.overset[i] !== null) {
      if (toMiddle) { note('wrong'); return; }
      if (rakeStiff(state)) { note('stiff'); return; }
      state.overset[i] = null; state.set[i] = true;
      ball.spent = true; ball.result = { index: i, kind: 'back' };
      return;
    }
    if (toolBinding(state).index !== i) return;
    if (!toMiddle) { note('wrong'); return; }
    if (state.force === 'firm') {
      state.overset[i] = -BALL_PAST;
      ball.spent = true; ball.result = { index: i, kind: 'overset' };
    } else if (rakeStiff(state)) note('stiff');
    else {
      state.set[i] = true;
      ball.spent = true; ball.result = { index: i, kind: 'set' };
    }
  }
  // Where wafer i is while the pressed ball is at it (current: a checked
  // tool state). Not pinched, it follows the ball: to the middle with a
  // light stroke, BALL_PAST past it with a firm one. Pushed the other way it
  // is already at its stop.
  function ballOut(current, i, binding) {
    const b = current.ball;
    if (current.set[i]) return 0;
    if (current.overset[i] !== null) return current.overset[i];
    if (b.press !== middleWay(i)) return REST;
    // The pinched wafer moves only as rakeWafer says; it is there already.
    if (binding === i && current.tension) return REST;
    return current.force === 'firm' ? -BALL_PAST : 0;
  }
  // The edges of the window of wafer i at out (heights from the middle).
  function windowEdges(index, out) {
    const e = WINDOWS[index];
    const low = SIDES[index] === 'up' ? out - e : e - out - WINDOW_HEIGHT;
    return { low: low, high: low + WINDOW_HEIGHT };
  }
  // The height of the middle of the ball at at. Pressed, it touches the edge
  // it presses on each wafer it moves (or would move there), and goes
  // straight from one such wafer to the next; resting, it is at BALL_REST.
  function ballHeight(current, outs, at) {
    const b = current.ball;
    if (b.press === null) return BALL_REST;
    const anchors = [];
    const binding = toolBinding(current).index;
    for (let i = 0; i < POSITIONS.length; i += 1) {
      const pushes = current.overset[i] !== null ? b.press !== middleWay(i) : b.press === middleWay(i);
      if (!pushes) continue;
      const under = Math.abs(at - POSITIONS[i]) <= BALL_REACH;
      // Away from the ball: where it would be when the ball gets there.
      let out = outs[i];
      if (!under) {
        if (current.set[i]) out = 0;
        else if (current.overset[i] !== null) out = current.tension && !rakeStiff(current) && !b.spent ? 0 : current.overset[i];
        else if (current.tension && binding === i) out = b.spent || rakeStiff(current) ? REST : current.force === 'firm' ? -BALL_PAST : 0;
        else out = current.force === 'firm' ? -BALL_PAST : 0;
      }
      const edges = windowEdges(i, out);
      anchors.push({ x: POSITIONS[i], y: b.press === 'up' ? edges.high - BALL_R : edges.low + BALL_R });
    }
    if (!anchors.length) return BALL_REST;
    // Level over the thickness of each wafer (WAFER_SIDE each side of it).
    let height = anchors[anchors.length - 1].y;
    if (at <= anchors[0].x + WAFER_SIDE) height = anchors[0].y;
    else for (let k = 1; k < anchors.length; k += 1) {
      const a = anchors[k - 1], c = anchors[k];
      if (at <= c.x - WAFER_SIDE) { height = a.y + (c.y - a.y) * (at - a.x - WAFER_SIDE) / (c.x - a.x - 2 * WAFER_SIDE); break; }
      if (at <= c.x + WAFER_SIDE) { height = c.y; break; }
    }
    // Never into a wafer it overlaps (one that does not move, such as a
    // wafer pulled in too far and pressed further).
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (Math.abs(at - POSITIONS[i]) > WAFER_SIDE + BALL_R) continue;
      const edges = windowEdges(i, outs[i]);
      height = Math.min(Math.max(height, edges.low + BALL_R), edges.high - BALL_R);
    }
    return height;
  }

  function sampleTool(state) {
    const current = copyToolState(state);
    const pose = current.contact;
    const binding = toolBinding(current);
    const sign = current.direction === 'cw' ? 1 : -1;
    // Raking: the ball-like tools always; the half diamond while it is not in
    // one window and has been moved from where it waits, presses, or has
    // just made a stroke.
    const rake = toolRakes(current.tool) || (current.tool === 'half-diamond' && pose.inserted === 0 && (current.ball.at > BALL_RANGE[0] || current.ball.press !== null || current.ball.result !== null)), ball = current.ball;
    const wafers = POSITIONS.map(function (x, i) {
      const side = SIDES[i];
      const held = !rake && pose.inserted === 1 && pose.selected === i && pose.out !== null;
      // The pressed ball is at this wafer.
      const raked = rake && ball.press !== null && Math.abs(ball.at - x) <= BALL_REACH;
      let out;
      if (current.set[i]) out = 0;
      else if (current.overset[i] !== null) out = current.overset[i];
      else if (held && pose.edge === 'align') out = Math.min(REST, pose.out);
      else if (raked) out = ballOut(current, i, binding.index);
      else out = REST;
      const aligned = Math.abs(out) <= ALIGNMENT_EPSILON;
      return {
        index: i + 1, x: x, side: side, edge: edgeOf(i), window: WINDOWS[i],
        out: out, center: side === 'up' ? out : -out,
        aligned: aligned, set: current.set[i], overset: current.overset[i] !== null,
        binding: binding.index === i, held: held, raked: raked,
        groove: aligned ? null : (side === 'up') === (out > 0) ? 'up' : 'down',
        blocker: aligned ? null : out > 0 ? 'spring' : 'opposite',
        springLength: SPRING_BASE + out,
        offset: TOOL_OFFSETS[current.layout][i]
      };
    });
    const setCount = wafers.filter(function (w) { return w.set; }).length;
    const oversetIndex = wafers.findIndex(function (w) { return w.overset; });
    // Where the pick touches the window (at): on the edge it pushes, at the
    // place the pick would put the wafer (the pick leaves the edge when the
    // wafer cannot follow). Resting, it lies on the edge that would move the
    // wafer next. Which part of the pick is there (part) follows from that
    // edge and the way the tip points: the tip on the edge it points to,
    // the back of the pick on the other one.
    let at = null, edge = pose.edge, windowEdge = null, part = null;
    if (pose.inserted === 1) {
      const w = wafers[pose.selected];
      if (pose.out === null) edge = w.overset ? 'back' : 'align';
      // The pick never goes into the wafer: it can only move off its edge.
      const place = pose.out === null ? w.out : edge === 'align' ? Math.max(pose.out, w.out) : Math.min(pose.out, w.out);
      at = pickEdgeHeight(pose.selected, edge, place);
      windowEdge = (SIDES[pose.selected] === 'up') === (edge === 'align') ? 'lower' : 'upper';
      part = (windowEdge === 'lower') === (pose.facing === 'down') ? 'tip' : 'back';
    }
    return {
      wafers: wafers, bindingIndex: binding.index, setCount: setCount,
      oversetIndex: oversetIndex < 0 ? null : oversetIndex,
      canTurn: current.tension && setCount === POSITIONS.length,
      travel: binding.travel,
      // How far the plug has turned, in degrees (plus is clockwise).
      turn: sign * binding.travel / R * 180 / Math.PI,
      order: bindingOrder(current.direction, current.layout),
      direction: current.direction, tension: current.tension, layout: current.layout, tool: current.tool,
      strength: current.strength, force: current.force,
      justSet: current.justSet,
      contact: { selected: pose.selected, inserted: pose.inserted, out: pose.out, edge: edge, facing: pose.facing, at: at, windowEdge: windowEdge, part: part },
      // Whether the pick rakes now (the ball, the diamond; the half diamond
      // when it is drawn along the wafers).
      raking: rake,
      // The ball pick (tools that can rake): where it is, what it presses,
      // the wafer nearest to it and whether it is at that wafer, the height
      // of its middle, and what the stroke did.
      ball: toolCanRake(current.tool) ? {
        at: ball.at, press: ball.press, spent: ball.spent, result: ball.result,
        nearest: nearestWafer(ball.at), under: Math.abs(ball.at - POSITIONS[nearestWafer(ball.at)]) <= BALL_REACH,
        height: ballHeight(current, wafers.map(function (w) { return w.out; }), ball.at)
      } : null
    };
  }
  // One whole stroke of the ball pick (the arrow keys): put in to the back
  // without pressing (nothing moves), pressed toward press with force
  // (light when left out), drawn out past every wafer to outside the lock,
  // and let go there.
  function rakeStroke(state, press, force) {
    if (PRESSES.indexOf(press) < 0) throw new RangeError('The ball presses up or down.');
    const how = force === undefined ? 'light' : force;
    if (FORCES.indexOf(how) < 0) throw new RangeError('A stroke is light or firm.');
    let next = updateTool(state, { type: 'ball', at: BALL_RANGE[1], press: null });
    next = updateTool(next, { type: 'ball', at: BALL_RANGE[1], press: press, force: how });
    next = updateTool(next, { type: 'ball', at: BALL_RANGE[0], press: press });
    return updateTool(next, { type: 'ball', at: BALL_RANGE[0], press: null });
  }
  function nearestWafer(x) {
    let nearest = 0;
    for (let i = 1; i < POSITIONS.length; i += 1) if (Math.abs(POSITIONS[i] - x) < Math.abs(POSITIONS[nearest] - x)) nearest = i;
    return nearest;
  }

  return Object.freeze({
    TOOL_GAP: TOOL_GAP,
    TOOL_OFFSETS: TOOL_OFFSETS,
    TOOL_STEP: TOOL_STEP,
    PICK_RANGE: PICK_RANGE,
    TOOL_KINDS: TOOL_KINDS,
    TOOL_LIKE: TOOL_LIKE,
    toolRakes: toolRakes,
    toolCanRake: toolCanRake,
    FACINGS: FACINGS,
    BALL_R: BALL_R,
    BALL_RANGE: BALL_RANGE,
    BALL_REACH: BALL_REACH,
    BALL_PAST: BALL_PAST,
    BALL_REST: BALL_REST,
    BALL_PRESS: BALL_PRESS,
    ballForce: ballForce,
    PRESSES: PRESSES,
    STRENGTHS: STRENGTHS,
    FORCES: FORCES,
    RAKE_RESULTS: RAKE_RESULTS,
    middleWay: middleWay,
    windowEdges: windowEdges,
    rakeStroke: rakeStroke,
    createToolState: createToolState,
    updateTool: updateTool,
    sampleTool: sampleTool,
    bindingOrder: bindingOrder,
    pickEdgeHeight: pickEdgeHeight,
    FACES: FACES,
    ORIENTATIONS: ORIENTATIONS,
    STEP_RANGE: STEP_RANGE,
    WAFER_RANGE: WAFER_RANGE,
    validateCount: validateCount,
    fixedSides: fixedSides,
    countKeyDiffers: countKeyDiffers,
    countHeights: countHeights,
    narrowestBlade: narrowestBlade,
    RISKY_WIDTH: RISKY_WIDTH,
    riskyKeys: riskyKeys,
    changedLock: changedLock,
    validateLock: validateLock,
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
