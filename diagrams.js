(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const C = Object.freeze({
    bg: 'var(--diagram-bg, #ffffff)', text: 'var(--diagram-text, #172e36)',
    muted: 'var(--diagram-muted, #4b6169)', housing: 'var(--diagram-housing, #dce5e9)',
    plug: 'var(--diagram-plug, #f2f6f7)', chamber: 'var(--diagram-chamber, #ffffff)',
    stroke: 'var(--diagram-stroke, #637b86)', up: '#4788c2', upEdge: '#245578',
    down: '#e49a4b', downEdge: '#81501d', key: '#e6be5b', keyEdge: '#6f5010', keyPale: '#e9d8a6',
    hatch: '#8a9ba3', spring: '#6b7a82',
    shear: '#7753a3', good: '#087767', goodEdge: '#04483f', selected: '#075f76', blocked: '#a94025',
    tool: '#5d6b7e', toolEdge: '#38434f',
    // The tension wrench: magenta, unlike the purple dashes of the shear
    // lines and the gray pick, and drawn thick in a white casing (the shear
    // lines are thin dashes, the pick a thin rod).
    wrench: '#c2185b', wrenchCase: '#ffffff'
  });
  // Visible windows of the side view: the lock with the end of the blade for
  // narrow layouts, and the whole key for wide ones.
  // tall: on the narrowest screens the strip of numbers is deeper, so each
  // number is still a full-size tap target.
  const KEY_VIEW = Object.freeze({ crop: '362 14 562 396', tall: '362 14 562 416', full: '-110 14 1110 396' });
  const KEY_LABEL = 23;
  // In the whole window, where the names of the shear lines start: the left
  // end, far from the lock (which starts at x 492).
  const SHEAR_LABEL_WIDE_X = -92;
  // The strip of numbers starts below the housing, so a touch on the key is
  // never taken for a number.
  const NUMBER_STRIP_TOP = 338;
  const NUMBER_Y = 374;
  let titleSequence = 0;

  function core() { return root.WaferCore; }
  function n(value) { return Number(value.toFixed(3)); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value) || 0)); }
  function el(parent, tag, attrs, content) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, String(attrs[key])); });
    if (content !== undefined) node.textContent = content;
    parent.appendChild(node);
    return node;
  }
  function text(parent, x, y, content, extra) {
    return el(parent, 'text', Object.assign({ x: n(x), y: n(y), fill: C.text, 'font-size': 18 }, extra), content);
  }
  function line(parent, x1, y1, x2, y2, extra) {
    return el(parent, 'line', Object.assign({ x1: n(x1), y1: n(y1), x2: n(x2), y2: n(y2), stroke: C.stroke, 'stroke-width': 2 }, extra));
  }
  function reset(svg, width, height, title, description, preserved) {
    // preserved: one node, or a list of nodes, kept in place (and so keeping
    // their listeners, pointer capture, and keyboard focus).
    const kept = (Array.isArray(preserved) ? preserved : [preserved]).filter(Boolean);
    if (kept.length) {
      Array.from(svg.childNodes).forEach(function (node) { if (kept.indexOf(node) < 0) node.remove(); });
    } else svg.replaceChildren();
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('role', 'img');
    svg.setAttribute('font-family', "Meiryo, 'Yu Gothic', sans-serif");
    const titleId = 'wafer-diagram-title-' + (++titleSequence);
    svg.setAttribute('aria-labelledby', titleId);
    el(svg, 'title', { id: titleId }, title);
    if (description) el(svg, 'desc', {}, description);
    el(svg, 'rect', { width: width, height: height, fill: C.bg });
  }
  // A coil spring drawn as a zigzag between top and bottom (top < bottom).
  function spring(parent, x, top, bottom, halfWidth) {
    const span = bottom - top;
    const steps = 10;
    const points = [[x, top], [x, top + span * .08]];
    for (let i = 1; i < steps; i += 1) {
      points.push([x + (i % 2 ? -halfWidth : halfWidth), top + span * (.08 + .84 * i / steps)]);
    }
    points.push([x, top + span * .92], [x, bottom]);
    return el(parent, 'polyline', { points: points.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '), fill: 'none', stroke: C.spring, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'data-part': 'spring' });
  }
  // Diagonal lines that mark a groove in the housing.
  function hatch(svg, id) {
    const defs = el(svg, 'defs', {});
    const pattern = el(defs, 'pattern', { id: id, patternUnits: 'userSpaceOnUse', width: 9, height: 9 });
    el(pattern, 'rect', { width: 9, height: 9, fill: C.chamber });
    el(pattern, 'path', { d: 'M -1 10 L 10 -1 M -1 1 L 1 -1 M 8 10 L 10 8', stroke: C.hatch, 'stroke-width': 1.4 });
    return 'url(#' + id + ')';
  }
  function model(state) {
    const insertion = clamp(state.insertion, 0, 1);
    const key = state.key || core().CORRECT;
    // cut: the kind of key and whether it goes in upside down.
    const cut = core().validateCut(state.cut);
    // lock: another lock than this model's (one wafer changed), when given.
    return { key: key, insertion: insertion, cut: cut, wafers: core().sample(key, insertion, cut, state.lock).wafers };
  }

  // Half heights of the shoulder and the neck of the key (the blank is
  // core.BLADE). The keyway is core.KEYWAY.halfHeight on each side of the middle.
  const SHOULDER = 6.6, NECK = 4.2;
  // A double-bitted key: cuts on the upper and the lower edge of the blade.
  // center: where height 0 (the middle of the blade) is drawn.
  function keyShape(parent, key, x, center, sx, sy, options) {
    const shape = options.existing || el(parent, 'g', { 'data-part': options.part || 'key-shape' });
    const part = function (tag, name, attributes) {
      const existing = shape.querySelector('[data-part="' + name + '"]');
      if (!existing) return el(shape, tag, Object.assign({ 'data-part': name }, attributes));
      Object.keys(attributes).forEach(function (k) { existing.setAttribute(k, String(attributes[k])); });
      return existing;
    };
    const c = core();
    // The same points as the core, for the kind of key and the way up it goes in.
    const upper = c.edgeProfile(key, 'upper', options.cut);
    const lower = c.edgeProfile(key, 'lower', options.cut);
    const tip = c.TIP;
    const xAt = function (p) { return n(x + p * sx); };
    const yAt = function (p) { return n(center - p * sy); };
    // The two edges above are exactly the core profiles. Bow, neck and
    // shoulder are outside x=0, so they never alter the sampled heights.
    // Bow dimensions use sx on both axes to avoid distorting the key head.
    const top = upper.map(function (p, i) { return (i ? 'L ' : 'M ') + xAt(p.x) + ' ' + yAt(p.y); }).join(' ');
    const bottom = lower.slice(0, -1).reverse().map(function (p) { return 'L ' + xAt(p.x) + ' ' + yAt(-p.y); }).join(' ');
    const bowLeft = xAt(-62), bowRight = xAt(-12), bowCenterY = yAt(0);
    const bowTop = n(bowCenterY - 25 * sx), bowBottom = n(bowCenterY + 25 * sx);
    const corner = 10 * sx;
    // From the blade: the shoulder (wider than the keyway, so it stops the
    // key at the face of the lock), a straight neck, then the bow. Only
    // straight lines and the rounded corners of the bow.
    const outline = top + ' ' + bottom +
      ' L ' + xAt(0) + ' ' + yAt(-SHOULDER) +
      ' L ' + xAt(-3) + ' ' + yAt(-SHOULDER) +
      ' L ' + xAt(-3) + ' ' + yAt(-NECK) +
      ' L ' + bowRight + ' ' + yAt(-NECK) +
      ' L ' + bowRight + ' ' + n(bowBottom - corner) +
      ' Q ' + bowRight + ' ' + bowBottom + ' ' + n(bowRight - corner) + ' ' + bowBottom +
      ' L ' + n(bowLeft + corner) + ' ' + bowBottom +
      ' Q ' + bowLeft + ' ' + bowBottom + ' ' + bowLeft + ' ' + n(bowBottom - corner) +
      ' L ' + bowLeft + ' ' + n(bowTop + corner) +
      ' Q ' + bowLeft + ' ' + bowTop + ' ' + n(bowLeft + corner) + ' ' + bowTop +
      ' L ' + n(bowRight - corner) + ' ' + bowTop +
      ' Q ' + bowRight + ' ' + bowTop + ' ' + bowRight + ' ' + n(bowTop + corner) +
      ' L ' + bowRight + ' ' + yAt(NECK) +
      ' L ' + xAt(-3) + ' ' + yAt(NECK) +
      ' L ' + xAt(-3) + ' ' + yAt(SHOULDER) +
      ' L ' + xAt(0) + ' ' + yAt(SHOULDER) + ' Z';
    part('path', 'key-blade', {
      d: outline, fill: C.key, stroke: C.keyEdge, 'stroke-width': options.small ? 1.1 : 2, 'stroke-linejoin': 'round',
      'data-shoulder-x': xAt(0), 'data-tip-x': xAt(tip), 'data-tip-y': yAt(0)
    });
    part('circle', 'key-bow-hole', { cx: xAt(-48), cy: bowCenterY, r: 7 * sx, fill: C.bg, stroke: C.keyEdge, 'stroke-width': options.small ? .8 : 1.5 });
    part('line', 'key-groove', { x1: xAt(3), y1: yAt(0), x2: xAt(tip - 14), y2: yAt(0), stroke: '#b48b32', 'stroke-width': options.small ? .65 : 1.3 });
    if (options.draggable) {
      shape.setAttribute('class', 'key-drag-target');
      shape.setAttribute('data-key-drag', 'true');
      shape.setAttribute('data-key-interactive', String(Boolean(options.interactive)));
      shape.setAttribute('aria-disabled', String(!options.interactive));
      // The key itself (blade, neck, and bow) takes a touch. The blade alone is thinner than a finger on a narrow screen. This
      // band covers the blade and a little above and below it.
      part('rect', 'key-hit-band', { x: xAt(-3), y: yAt(9), width: n((tip + 3) * sx), height: n(18 * sy), fill: 'transparent', 'pointer-events': 'all', 'data-key-drag': 'true', 'data-key-interactive': String(Boolean(options.interactive)), 'aria-hidden': 'true' });
    }
    return shape;
  }

  function crossBadge(parent, x, y, radius, part) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    const arm = radius * .45;
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5 });
    line(badge, x - arm, y - arm, x + arm, y + arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    line(badge, x - arm, y + arm, x + arm, y - arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    return badge;
  }

  // One wafer seen from the side: a band from one end to the other, cut
  // where the window is, so the key can pass.
  function waferSide(parent, x, Y, wafer, halfWidth) {
    const c = core();
    const bottomEnd = wafer.center - c.R, topEnd = wafer.center + c.R;
    // The window, in heights: for a wafer that sticks out upward, its lower
    // edge is where the key touches; for one that sticks out downward, its
    // upper edge.
    const windowLow = wafer.side === 'up' ? wafer.out - wafer.window : wafer.window - wafer.out - c.WINDOW_HEIGHT;
    const windowHigh = windowLow + c.WINDOW_HEIGHT;
    const fill = wafer.side === 'up' ? C.up : C.down, edge = wafer.side === 'up' ? C.upEdge : C.downEdge;
    const group = el(parent, 'g', { 'data-part': 'wafer', 'data-side': wafer.side });
    [[topEnd, windowHigh], [windowLow, bottomEnd]].forEach(function (span) {
      el(group, 'rect', { x: n(x - halfWidth), y: n(Y(span[0])), width: halfWidth * 2, height: n(Y(span[1]) - Y(span[0])), rx: 2, fill: fill, stroke: edge, 'stroke-width': 1.6 });
    });
    return group;
  }

  // The lock seen from the side, without the key or the tools: the housing
  // with its two grooves, the plug, the slots, the keyway, the labels, and
  // each whole wafer drawn faintly behind (the window is a hole in one
  // plate, which the cut through the middle splits in two).
  // framed: the wafer framed by a dashed line (null for none).
  // Returns the attributes for the labels.
  // plug: name the plug (the tools view leaves that room to the wrench).
  // wide: the whole window is shown, so the names of the shear lines go to
  // its empty left end, well away from the lock.
  function sideBase(svg, X, Y, sy, wafers, framed, wide, en, plug) {
    const c = core();
    const fillHatch = hatch(svg, 'groove-hatch-side-' + (++titleSequence));
    const lockLength = 140, outer = c.R + c.GROOVE + 2;
    el(svg, 'rect', { x: X(0), y: Y(outer), width: lockLength * 3, height: n(Y(-outer) - Y(outer)), rx: 12, fill: C.housing, stroke: C.stroke, 'stroke-width': 2, 'data-part': 'housing-side' });
    // The two grooves run along the housing, above and below, past all five wafers.
    [[c.R + c.GROOVE, c.R], [-c.R, -c.R - c.GROOVE]].forEach(function (span, i) {
      el(svg, 'rect', { x: X(18), y: Y(span[0]), width: (128 - 18) * 3, height: n(Y(span[1]) - Y(span[0])), fill: fillHatch, stroke: C.hatch, 'stroke-width': 1, 'data-part': i ? 'groove-lower-side' : 'groove-upper-side' });
    });
    el(svg, 'rect', { x: X(0), y: Y(c.R), width: lockLength * 3, height: n(Y(-c.R) - Y(c.R)), fill: C.plug, stroke: C.stroke, 'stroke-width': 1.4, 'data-part': 'plug-side' });
    // The slots the wafers slide in go right across the plug.
    wafers.forEach(function (wafer, i) {
      const x = X(wafer.x);
      el(svg, 'rect', { x: x - 11, y: Y(c.R), width: 22, height: n(Y(-c.R) - Y(c.R)), fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1 });
      if (i === framed) el(svg, 'rect', { x: x - 20, y: Y(c.R + c.GROOVE) - 6, width: 40, height: n(Y(-c.R - c.GROOVE) - Y(c.R + c.GROOVE) + 12), rx: 7, fill: 'none', stroke: C.selected, 'stroke-width': 2, 'stroke-dasharray': '4 4', 'pointer-events': 'none' });
    });
    el(svg, 'rect', { x: X(0), y: Y(c.KEYWAY.halfHeight), width: lockLength * 3 - 8, height: n(Y(-c.KEYWAY.halfHeight) - Y(c.KEYWAY.halfHeight)), fill: C.chamber, 'data-part': 'keyway-side', opacity: .85 });
    // Labels never take a touch meant for the key or the pick.
    const label = { 'font-size': KEY_LABEL, 'pointer-events': 'none' };
    // The top right corner is left free for the switch between the views.
    text(svg, 496, 40, en ? 'Housing' : '外筒', Object.assign({ fill: C.muted }, label));
    if (plug !== false) text(svg, 498, 272, en ? 'Plug' : '内筒', label);
    const shearRows = wide ? (en ? [['Upper shear line', 82], ['Lower shear line', 318]] : [['上のシアライン', 82], ['下のシアライン', 318]])
      : en ? [['Upper', 56], ['shear line', 86], ['Lower', 314], ['shear line', 342]] : [['上の', 56], ['シアライン', 86], ['下の', 314], ['シアライン', 342]];
    shearRows.forEach(function (row) {
      text(svg, wide ? SHEAR_LABEL_WIDE_X : 366, row[1], row[0], Object.assign({ fill: C.shear, 'font-weight': en ? 400 : 700, 'data-part': 'shear-label' }, label));
    });
    wafers.forEach(function (wafer) {
      el(svg, 'rect', { x: X(wafer.x) - 9, y: n(Y(wafer.center + c.R)), width: 18, height: 2 * c.R * sy, rx: 2, fill: wafer.side === 'up' ? C.up : C.down, 'fill-opacity': .22, stroke: wafer.side === 'up' ? C.upEdge : C.downEdge, 'stroke-opacity': .55, 'stroke-width': 1.2, 'pointer-events': 'none', 'data-part': 'wafer-outline' });
    });
    return label;
  }
  // Once the plug is turned, the side view is not turned with it: it is
  // drawn pale, under one line that says so. Drawn last, over everything,
  // and it never takes a touch.
  function beforeTurnNote(svg, cropped, en) {
    el(svg, 'rect', { x: -110, y: 0, width: 1110, height: 430, fill: C.bg, opacity: .62, 'pointer-events': 'none', 'data-part': 'before-turn-veil' });
    const note = el(svg, 'g', { 'pointer-events': 'none', 'data-part': 'before-turn-note' });
    const full = en ? 'This view stays as it was before turning. See the front view for the turn.' : 'この図は回す前の位置のままです。回った様子は正面から見た図で見てください。';
    // The narrow window is too narrow for one line: the same words on two.
    const lines = cropped ? (en ? ['This view stays as it was before turning.', 'See the front view for the turn.'] : ['この図は回す前の位置のままです。', '回った様子は正面から見た図で見てください。']) : [full];
    // At least about 11px on a 320px screen.
    const size = 23, step = Math.round(size * 1.3);
    const left = cropped ? 362 : -110, width = cropped ? 562 : 1110;
    // In the narrow window the band covers the names of the upper shear line
    // whole (not half of them), and ends just above that line.
    const height = cropped ? 76 : 40, first = 14 + (height - lines.length * step) / 2 + size * .82;
    el(note, 'rect', { x: left, y: 14, width: width, height: height, fill: C.bg, opacity: .96 });
    lines.forEach(function (content, i) {
      text(note, left + width / 2, first + i * step, content, { 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: C.text });
    });
    line(note, left, 14 + height, left + width, 14 + height, { stroke: C.stroke, 'stroke-width': 1, opacity: .6 });
  }

  function renderSide(svg, state) {
    const c = core();
    const m = model(state);
    const en = state.lang === 'en';
    const previousKey = svg.querySelector('[data-part="key-shape"]');
    const rotated = clamp(state.angle, 0, c.TURN) > 0;
    const x0 = 492, base = 190, sx = 3, sy = 8;
    const selected = Number(state.selected || 0);
    // The chosen wafer is framed only while that choice is on screen.
    const marked = state.markSelected !== false;
    const X = function (x) { return x0 + x * sx; };
    const Y = function (y) { return base - y * sy; };
    reset(svg, 1000, 430,
      en ? 'Five wafers seen from the side' : '5枚の板を横から見た図',
      en ? 'The key enters from the left. Wafers 1, 3, and 5 stick out upward and touch the lower edge of the key. Wafers 2 and 4 stick out downward and touch its upper edge.' : '左から鍵が入ります。1・3・5番の板は上に出ていて、鍵の下の縁に当たります。2・4番の板は下に出ていて、鍵の上の縁に当たります。', previousKey);
    svg.setAttribute('role', 'group');
    // Narrow layouts show the lock and what is just outside it, so the wafers
    // stay large. Everything is drawn in both cases; only the window differs.
    const cropped = state.crop !== false;
    const tall = cropped && Boolean(state.tall);
    svg.setAttribute('viewBox', tall ? KEY_VIEW.tall : cropped ? KEY_VIEW.crop : KEY_VIEW.full);
    svg.setAttribute('data-window', cropped ? 'crop' : 'full');
    const background = svg.querySelector(':scope > rect');
    background.setAttribute('x', '-110');
    background.setAttribute('width', '1110');
    svg.setAttribute('data-key-scale-x', sx);
    svg.setAttribute('data-key-travel', c.TIP);
    svg.setAttribute('data-key-x', n(X(c.TIP * (m.insertion - 1))));
    svg.setAttribute('data-key-bottom', NUMBER_STRIP_TOP);
    const label = sideBase(svg, X, Y, sy, m.wafers, marked ? selected : null, !cropped, en);
    if (state.hint) {
      const hint = el(svg, 'g', { 'data-part': 'drag-hint', 'aria-hidden': 'true', 'pointer-events': 'none' });
      text(hint, 420, 268, en ? 'Drag' : '右へ', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: C.selected, 'font-weight': 700 });
      line(hint, 428, 260, 462, 260, { stroke: C.selected, 'stroke-width': 4 });
      el(hint, 'polygon', { points: '462,251 462,269 480,260', fill: C.selected });
    }

    const keyX = X(c.TIP * (m.insertion - 1));
    const interactive = state.keyInteractive !== false && !rotated;
    keyShape(svg, m.key, keyX, base, sx, sy, { small: false, existing: previousKey, draggable: true, interactive: interactive, cut: m.cut });
    if (previousKey) {
      // Keep the touched key and its hit path connected; only their drawing
      // attributes change. The rebuilt background stays behind the key.
      Array.from(svg.childNodes).forEach(function (node) { if (node !== previousKey) svg.insertBefore(node, previousKey); });
    }
    // The key is also a slider, so the arrow keys can move it.
    const percent = Math.round(m.insertion * 100);
    const slider = {
      role: 'slider', tabindex: 0, 'aria-orientation': 'horizontal', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent,
      'aria-valuetext': percent === 0 ? (en ? 'Outside the lock' : '錠前の外') : percent === 100 ? (en ? 'Fully inserted' : '奥まで入った') : percent + '%',
      'aria-label': en ? 'Key. Drag it, or use the left and right arrow keys.' : '鍵。ドラッグか、左右の矢印キーで動かす'
    };
    const keyGroup = svg.querySelector('[data-part="key-shape"]');
    Object.keys(slider).forEach(function (name) { keyGroup.setAttribute(name, String(slider[name])); });

    const translation = c.TIP * (m.insertion - 1);
    m.wafers.forEach(function (wafer, i) {
      const x = X(wafer.x);
      // The wafers are only looked at. A touch on them goes to the key; the
      // numbers below have their own tap areas.
      const group = el(svg, 'g', { 'data-wafer': i + 1, 'pointer-events': 'none' });
      // A wafer is marked as blocking only once the key has stopped at the back.
      const blocked = Boolean(state.showBlockers) && !wafer.aligned;
      group.setAttribute('data-aligned', String(wafer.aligned));
      group.setAttribute('data-blocked', String(blocked));
      group.setAttribute('data-out', n(wafer.out));
      // Where the key is under this wafer: the edge that touches it is dark,
      // the other edge, which only passes through the window, is pale.
      if (wafer.x - translation <= c.TIP && wafer.x - translation >= 0) {
        const contactY = wafer.edge === 'lower' ? -wafer.contactHeight : wafer.contactHeight;
        const otherY = wafer.edge === 'lower' ? wafer.otherHeight : -wafer.otherHeight;
        line(group, x - 13, Y(otherY), x + 13, Y(otherY), { stroke: C.keyPale, 'stroke-width': 3, 'data-part': 'key-pass-edge' });
        if (wafer.touching) {
          line(group, x - 13, Y(contactY), x + 13, Y(contactY), { stroke: C.keyEdge, 'stroke-width': 4, 'data-part': 'key-contact-edge' });
          el(group, 'circle', { cx: x, cy: n(Y(contactY)), r: 4.5, fill: C.keyEdge, stroke: '#ffffff', 'stroke-width': 1.2, 'data-part': 'key-contact' });
        }
      }
      waferSide(group, x, Y, wafer, 9);
      if (wafer.aligned) {
        [c.R, -c.R].forEach(function (h) { line(group, x - 13, Y(h), x + 13, Y(h), { stroke: C.good, 'stroke-width': 4, 'data-part': 'aligned-end' }); });
      }
      if (blocked) crossBadge(group, x + 24, Y(wafer.groove === 'up' ? c.R : -c.R), 10, 'blocking-mark');
      const note = wafer.aligned ? (en ? ' (lined up)' : '（そろっている）') : blocked ? (en ? ' (stopping the plug)' : '（内筒を止めている）') : '';
      const target = el(svg, 'g', {
        'data-wafer-select': i, role: 'button', tabindex: 0, 'aria-pressed': String(i === selected),
        'aria-label': (en ? 'View wafer ' + (i + 1) + ' from the front' : (i + 1) + '番の板を正面から見る') + note,
        class: 'pin-select-target'
      });
      // The tap area fills the strip below the housing, one wafer pitch wide.
      el(target, 'rect', { x: x - 36, y: NUMBER_STRIP_TOP, width: 72, height: (tall ? 430 : 410) - NUMBER_STRIP_TOP, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'wafer-select-hit', 'aria-hidden': 'true' });
      el(target, 'circle', { cx: x, cy: NUMBER_Y, r: 17, fill: wafer.aligned ? C.good : C.bg, stroke: blocked ? C.blocked : wafer.aligned ? C.good : C.selected, 'stroke-width': blocked ? 3.5 : i === selected && marked ? 3 : 1.4, 'data-part': 'wafer-number' });
      text(target, x, NUMBER_Y + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: wafer.aligned ? '#ffffff' : blocked ? C.blocked : C.text });
      if (blocked) crossBadge(target, x + 15, NUMBER_Y - 15, 9, 'wafer-number-blocked');
    });
    [c.R, -c.R].forEach(function (h, i) {
      line(svg, -110, Y(h), 1000, Y(h), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 5', opacity: .9, 'pointer-events': 'none', 'data-part': i ? 'shear-line-lower' : 'shear-line-upper' });
    });
    // Keys A and C (state.markCuts): the cut that differs from the right key
    // is marked "low" or "high" just under the key, where it is now.
    if (state.markCuts) {
      m.key.forEach(function (h, i) {
        const right = c.CORRECT[i];
        if (h === right) return;
        const x = X(c.POSITIONS[i] + translation), low = h < right, word = low ? (en ? 'Low' : '低い') : (en ? 'High' : '高い');
        if (x < (cropped ? 362 : -110) + 20) return;
        const g = el(svg, 'g', { 'data-part': 'cut-mark', 'data-cut': i + 1, 'data-kind': low ? 'low' : 'high', 'pointer-events': 'none' });
        const tipY = Y(-6.2), textY = Y(-9.6);
        el(g, 'polygon', { points: [[x, tipY], [x - 7, tipY + 11], [x + 7, tipY + 11]].map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '), fill: C.blocked });
        text(g, x, textY, word, { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
      });
    }
    if (rotated) beforeTurnNote(svg, cropped, en);
  }

  function renderFront(svg, state) {
    const c = core();
    const m = model(state);
    const en = state.lang === 'en';
    const selected = Math.round(clamp(state.selected, 0, 4));
    const wafer = m.wafers[selected];
    const angle = clamp(state.angle, 0, c.TURN);
    const cx = FACE.cx, cy = FACE.cy, s = FACE.s;
    const FX = function (x) { return cx + x * s; };
    const FY = function (y) { return cy - y * s; };
    reset(svg, 500, 440,
      en ? 'Wafer ' + (selected + 1) + ' seen from the front' : (selected + 1) + '番の板を正面から見た図',
      en ? 'The plug, the wafer, its spring, and the key turn together. The housing and its two grooves do not move.' : '内筒・板・ばね・鍵は一緒に回ります。外筒と2本の溝は動きません。');
    const tight = Boolean(state.tight);
    const labelSize = tight ? 24 : 23;
    const labelWidth = function (content) { return content.length * labelSize * (en ? .56 : 1); };
    if (tight) svg.setAttribute('viewBox', '0 4 500 400');
    // compact: two of these side by side on a narrow screen ("Compare
    // keys"). Too small for the names of the parts: the drawing is cut to
    // the housing and drawn larger, without the names; the headings above
    // the drawings and the legend say what is what.
    const compact = Boolean(state.compact);
    if (compact) svg.setAttribute('viewBox', '100 65 300 300');
    svg.setAttribute('data-compact', String(compact));
    // heading: a heading of its own (the views that compare two locks).
    if (!compact) text(svg, 20, 32, state.heading || (en ? 'Wafer ' + (selected + 1) + ' · ' + Math.round(angle) + '°' : (selected + 1) + '番の板　' + Math.round(angle) + '°'), { 'font-size': labelSize, 'font-weight': 700, 'data-part': 'front-heading' });

    // The housing, its grooves, and the plug: the same as in the keyway view.
    const moving = faceBase(svg, angle, false);
    const drawn = waferFront(moving, wafer, FX, FY, s, 0, state.markWindow);
    const seat = drawn.seat, ledge = drawn.ledge, edge = drawn.edge;
    // The key, cut across where this wafer is. Its two edges are read at
    // this wafer: the one that touches the window is dark.
    const translation = c.TIP * (m.insertion - 1);
    const reached = wafer.x - translation <= c.TIP;
    // Where the keyway is, behind this wafer (the same outline as in the
    // keyway view), as a thin dashed line.
    el(moving, 'path', { d: keywayPath(FX, FY), fill: 'none', stroke: C.muted, 'stroke-width': 1.4, 'stroke-dasharray': '4 3', 'data-part': 'keyway-outline' });
    const section = reached ? c.keySection(m.key, wafer.x - translation, m.cut) : null;
    if (section) {
      keySectionRect(moving, section, FX, FY, { fill: C.key, stroke: 'none' });
      const contactY = wafer.edge === 'lower' ? section.bottom : section.top, otherY = wafer.edge === 'lower' ? section.top : section.bottom;
      line(moving, FX(section.left), FY(otherY), FX(section.right), FY(otherY), { stroke: C.keyPale, 'stroke-width': 3, 'data-part': 'key-pass-edge' });
      line(moving, FX(section.left), FY(contactY), FX(section.right), FY(contactY), { stroke: C.keyEdge, 'stroke-width': 3.5, 'data-part': 'key-contact-edge' });
      if (wafer.touching) el(moving, 'circle', { cx: cx, cy: n(FY(contactY)), r: 4.5, fill: C.keyEdge, stroke: '#ffffff', 'stroke-width': 1.2, 'data-part': 'key-contact' });
    }
    // The boundary between the plug and the housing at the top and the bottom
    // of the circle: the two shear lines of the side view.
    [c.R, -c.R].forEach(function (h, i) {
      line(svg, FX(-7), FY(h), FX(7), FY(h), { stroke: C.shear, 'stroke-width': 3, 'stroke-dasharray': '3 4', 'stroke-linecap': 'round', 'data-part': i ? 'shear-mark-lower' : 'shear-mark-upper' });
    });
    if (state.showBlockers && !wafer.aligned && !angle) crossBadge(svg, FX(8.5), FY(wafer.groove === 'up' ? c.R + 2 : -c.R - 2), 11, 'blocking-mark');
    if (compact) return;

    // Labels: the shear lines on the left; the other parts on the right, each
    // with a leader to the part where it is now.
    const turned = function (x, y) {
      const a = angle * Math.PI / 180, dx = FX(x) - cx, dy = FY(y) - cy;
      return [n(cx + dx * Math.cos(a) - dy * Math.sin(a)), n(cy + dx * Math.sin(a) + dy * Math.cos(a))];
    };
    const flip = wafer.side === 'down' ? -1 : 1;
    const tag = function (x, y, lines, part, fill) {
      lines.forEach(function (content, i) { text(svg, x, y + i * Math.round(labelSize * 1.2), content, { 'font-size': labelSize, fill: fill || C.text, 'data-part': part }); });
    };
    const shearLines = en ? ['shear line'] : ['シアライン'];
    tag(16, 64, [en ? 'Upper' : '上の'].concat(shearLines), 'label-shear-upper', C.shear);
    tag(16, 334, [en ? 'Lower' : '下の'].concat(shearLines), 'label-shear-lower', C.shear);
    const shearEnd = 20 + labelWidth(shearLines[0]) + 6;
    line(svg, shearEnd, 84, FX(-7.5), FY(c.R), { stroke: C.shear, 'stroke-width': 1.4, 'data-part': 'shear-leader-upper' });
    line(svg, shearEnd, 346, FX(-7.5), FY(-c.R), { stroke: C.shear, 'stroke-width': 1.4, 'data-part': 'shear-leader-lower' });
    const right = 398;
    const leader = function (y, to, part, stroke) {
      line(svg, right - 6, y - 8, to[0], to[1], { stroke: stroke || C.stroke, 'stroke-width': 1.4, 'data-part': part });
    };
    // The top right corner is left free for the switch between the views.
    tag(right, 100, [en ? 'Groove' : '溝'], 'label-groove');
    leader(100, [FX(4), FY(c.R + 2.5)], 'groove-leader');
    tag(right, 154, [en ? 'Housing' : '外筒'], 'label-housing');
    leader(154, [FX(13.5), FY(7)], 'housing-leader');
    tag(right, 208, [en ? 'Spring' : 'ばね'], 'label-spring');
    leader(208, turned(6.8 * flip, (seat + ledge) / 2 * flip), 'spring-leader');
    tag(right, 262, [en ? 'Plug' : '内筒'], 'label-plug');
    leader(262, turned(9.6, -5.5), 'plug-leader');
    tag(16, 208, [en ? 'Wafer' : '板'], 'label-wafer');
    line(svg, 22 + labelWidth(en ? 'Wafer' : '板'), 200, turned(-4 * flip, wafer.center + 7 * flip)[0], turned(-4 * flip, wafer.center + 7 * flip)[1], { stroke: edge, 'stroke-width': 1.4, 'data-part': 'wafer-leader' });
    if (reached) {
      tag(right, 312, [en ? 'Key' : '鍵'], 'label-key');
      leader(312, turned(1.6, 0), 'key-leader', C.keyEdge);
    }
    if (!tight) text(svg, 250, 426, en ? 'Wafer ' + (selected + 1) + ', seen from the key side' : (selected + 1) + '番の板の所を、鍵を入れる側から見た図', { 'font-size': 22, 'text-anchor': 'middle', fill: C.muted, 'data-part': 'front-caption' });
  }

  // One wafer seen from the front, with its slot, its spring chamber, and its
  // spring, inside the turning group of the plug. It is drawn as a wafer
  // that sticks out upward; one that sticks out downward is the same drawing
  // turned half a turn. tilt: the slot turned off straight (degrees; the
  // tools tab draws it straight, 0, and keeps this for a drawing that shows
  // the offsets enlarged).
  // mark: outline the window (what "Compare keys" changed) in red-brown dashes.
  function waferFront(moving, wafer, FX, FY, s, tilt, mark) {
    const c = core(), cx = FX(0), cy = FY(0);
    const turns = (tilt ? 'rotate(' + n(tilt) + ' ' + cx + ' ' + cy + ')' : '') + (wafer.side === 'down' ? ' rotate(180 ' + cx + ' ' + cy + ')' : '');
    const part = el(moving, 'g', turns ? { transform: turns.trim(), 'data-part': 'wafer-part' } : { 'data-part': 'wafer-part' });
    const slotY = Math.sqrt(c.R * c.R - 5.5 * 5.5), r = c.R * s;
    el(part, 'path', { d: 'M ' + FX(-5.5) + ' ' + n(FY(slotY)) + ' A ' + r + ' ' + r + ' 0 0 1 ' + FX(5.5) + ' ' + n(FY(slotY)) + ' L ' + FX(5.5) + ' ' + n(FY(-slotY)) + ' A ' + r + ' ' + r + ' 0 0 1 ' + FX(-5.5) + ' ' + n(FY(-slotY)) + ' Z', fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1, 'data-part': 'wafer-slot' });
    // The spring chamber beside the slot. The spring sits on its floor and
    // pushes on a small ledge on the side of the wafer.
    const seat = -3, ledge = seat + wafer.springLength;
    el(part, 'rect', { x: FX(5), y: FY(7.5), width: 3.6 * s, height: (7.5 - seat) * s, fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1, 'data-part': 'spring-chamber' });
    spring(part, FX(6.8), FY(ledge), FY(seat), 1.1 * s);
    const out = wafer.out, ye = Math.sqrt(c.R * c.R - WAFER_HALF * WAFER_HALF);
    const windowLow = out - wafer.window, windowHigh = windowLow + c.WINDOW_HEIGHT;
    const fill = wafer.side === 'up' ? C.up : C.down, edge = wafer.side === 'up' ? C.upEdge : C.downEdge;
    el(part, 'path', {
      d: 'M ' + FX(-5) + ' ' + n(FY(out + ye)) + ' A ' + r + ' ' + r + ' 0 0 1 ' + FX(5) + ' ' + n(FY(out + ye)) +
        ' L ' + FX(5) + ' ' + n(FY(ledge + 1.2)) + ' L ' + FX(8) + ' ' + n(FY(ledge + 1.2)) + ' L ' + FX(8) + ' ' + n(FY(ledge)) + ' L ' + FX(5) + ' ' + n(FY(ledge)) +
        ' L ' + FX(5) + ' ' + n(FY(out - ye)) + ' A ' + r + ' ' + r + ' 0 0 1 ' + FX(-5) + ' ' + n(FY(out - ye)) + ' Z' +
        ' M ' + FX(-3) + ' ' + n(FY(windowHigh)) + ' L ' + FX(3) + ' ' + n(FY(windowHigh)) + ' L ' + FX(3) + ' ' + n(FY(windowLow)) + ' L ' + FX(-3) + ' ' + n(FY(windowLow)) + ' Z',
      fill: fill, stroke: edge, 'stroke-width': 1.6, 'fill-rule': 'evenodd', 'stroke-linejoin': 'round', 'data-part': 'wafer-front', 'data-out': n(out)
    });
    if (mark) el(part, 'rect', { x: FX(-3.6), y: n(FY(windowHigh + .6)), width: n(7.2 * s), height: n((c.WINDOW_HEIGHT + 1.2) * s), rx: 4, fill: 'none', stroke: C.blocked, 'stroke-width': 3, 'stroke-dasharray': '6 4', 'data-part': 'window-mark' });
    return { seat: seat, ledge: ledge, edge: edge, part: part };
  }

  // icon: the small picture on a key button. It shows the blade with the
  // heights drawn three times as tall as the lengths, so that a cut one
  // step lower or higher can be told apart at that size.
  // cut: the kind of key and whether it is drawn upside down.
  function renderKey(svg, key, title, icon, cut) {
    const options = { small: true, cut: core().validateCut(cut) };
    if (icon) {
      reset(svg, 154, 40, title || 'Key profile', '');
      svg.setAttribute('viewBox', '-18 -20 154 40');
      svg.setAttribute('preserveAspectRatio', 'none');
      const background = svg.querySelector(':scope > rect');
      background.setAttribute('x', '-18'); background.setAttribute('y', '-20');
      keyShape(svg, key, 0, 0, 1, 3, options);
      return;
    }
    reset(svg, 208, 72, title || 'Key profile', '');
    // Same proportions as the side view (sx:sy = 3:8), with generous margins.
    keyShape(svg, key, 68, 36, 1, 8 / 3, options);
  }

  // The two views from the front (the wafer and the keyway) share one frame:
  // the same center, the same scale, the same housing, grooves, plug, and
  // keyway, so switching between them changes only what is inside.
  const FACE = Object.freeze({ cx: 250, cy: 215, s: 8 });
  // Half the width of a wafer, and of a groove seen from the front: a wafer
  // can move core.TOOL_GAP sideways in its groove before it touches the side.
  const WAFER_HALF = 5;
  function grooveHalf() { return WAFER_HALF + core().TOOL_GAP; }
  function keywayPath(X, Y) {
    return 'M ' + core().keywayOutline().map(function (p) { return n(X(p.x)) + ' ' + n(Y(p.y)); }).join(' L ') + ' Z';
  }
  // The cross-section of the key from core.keySection.
  function keySectionRect(parent, section, X, Y, attrs) {
    return el(parent, 'rect', Object.assign({ x: n(X(section.left)), y: n(Y(section.top)), width: n(X(section.right) - X(section.left)), height: n(Y(section.bottom) - Y(section.top)), 'data-part': 'key-section' }, attrs));
  }
  // The housing (with its grooves at 12 and 6 o'clock) stays still; the
  // plug turns. hidden: the grooves lie behind the face of the lock, so the
  // keyway view draws them as dashed lines. Returns the turning group.
  function faceBase(svg, angle, hidden) {
    const c = core(), cx = FACE.cx, cy = FACE.cy, s = FACE.s;
    el(svg, 'circle', { cx: cx, cy: cy, r: c.HOUSING * s, fill: C.housing, stroke: C.stroke, 'stroke-width': 2, 'data-part': 'housing-face' });
    const fillHatch = hidden ? 'none' : hatch(svg, 'groove-hatch-front-' + (++titleSequence));
    // Each groove reaches down to the inner surface of the housing across its
    // whole width (the plug, drawn over it, hides the rest).
    const inner = Math.sqrt(c.R * c.R - grooveHalf() * grooveHalf()) - .3;
    [[c.R + c.GROOVE, inner], [-inner, -c.R - c.GROOVE]].forEach(function (span, i) {
      el(svg, 'rect', Object.assign({ x: cx - grooveHalf() * s, y: cy - span[0] * s, width: 2 * grooveHalf() * s, height: (span[0] - span[1]) * s, fill: fillHatch, stroke: C.hatch, 'stroke-width': hidden ? 1.4 : 1, 'data-part': i ? 'groove-lower-face' : 'groove-upper-face' }, hidden ? { 'stroke-dasharray': '4 3' } : {}));
    });
    const moving = el(svg, 'g', { transform: 'rotate(' + n(angle) + ' ' + cx + ' ' + cy + ')', 'data-part': 'rotating-group' });
    el(moving, 'circle', { cx: cx, cy: cy, r: c.R * s, fill: C.plug, stroke: C.stroke, 'stroke-width': 2, 'data-part': 'plug-face' });
    return moving;
  }
  // Inside the keyway: the wafers seen through it, from the back (wafer 5)
  // to the front (wafer 1), nearer ones more strongly, and the key at the
  // face of the lock in pale gold, so the wafers behind it still show.
  function keywayInside(parent, m, X, Y, s, main) {
    const c = core();
    const slotPath = keywayPath(X, Y);
    const clipId = 'keyway-clip-' + (++titleSequence);
    el(el(parent, 'defs', {}), 'clipPath', { id: clipId }).appendChild(el(parent, 'path', { d: slotPath }));
    el(parent, 'path', { d: slotPath, fill: '#22313a', 'data-part': main ? 'keyway-slot' : 'inset-slot' });
    const inside = el(parent, 'g', { 'clip-path': 'url(#' + clipId + ')' });
    m.wafers.slice().reverse().forEach(function (wafer) {
      const i = wafer.index - 1;
      const windowLow = wafer.side === 'up' ? wafer.out - wafer.window : wafer.window - wafer.out - c.WINDOW_HEIGHT;
      const windowHigh = windowLow + c.WINDOW_HEIGHT;
      const fill = wafer.side === 'up' ? C.up : C.down, edge = wafer.side === 'up' ? C.upEdge : C.downEdge;
      const g = el(inside, 'g', { 'data-part': main ? 'keyway-wafer' : 'inset-wafer', 'data-wafer': i + 1, opacity: n(1 - .17 * i) });
      [[wafer.center + c.R, windowHigh], [windowLow, wafer.center - c.R]].forEach(function (span) {
        el(g, 'rect', { x: n(X(-3)), y: n(Y(span[0])), width: 6 * s, height: n((span[0] - span[1]) * s), fill: fill });
      });
      line(g, X(-3), Y(windowHigh), X(3), Y(windowHigh), { stroke: edge, 'stroke-width': main ? 2 : 2.5 });
      line(g, X(-3), Y(windowLow), X(3), Y(windowLow), { stroke: edge, 'stroke-width': main ? 2 : 2.5 });
    });
    const section = m.insertion > 0 ? c.keySection(m.key, c.TIP * (1 - m.insertion), m.cut) : null;
    if (section) {
      const rect = keySectionRect(parent, section, X, Y, { fill: C.key, 'fill-opacity': .55, stroke: C.keyEdge, 'stroke-width': 1.6 });
      if (!main) rect.setAttribute('data-part', 'inset-key');
    }
    el(parent, 'path', { d: slotPath, fill: 'none', stroke: C.stroke, 'stroke-width': 2, 'data-part': main ? 'keyway-outline' : 'inset-outline' });
  }

  // The face of the lock seen from the front: the keyway, and through it
  // the edges of the wafers inside. The same frame and scale as the front
  // view of a wafer. The keyway is small at that scale, so a second drawing
  // on the right shows it twice as large.
  function renderKeyway(svg, state) {
    const c = core();
    const m = model(state);
    const en = state.lang === 'en';
    const angle = clamp(state.angle, 0, c.TURN);
    const cx = FACE.cx, cy = FACE.cy, s = FACE.s;
    const KX = function (x) { return cx + x * s; };
    const KY = function (y) { return cy - y * s; };
    reset(svg, 500, 440,
      en ? 'The keyway seen from the front of the lock' : '錠前の前の面と鍵穴を正面から見た図',
      en ? 'Through the keyway, the ends of wafers show both above and below.' : '鍵穴の奥に、上と下の両方から板の端が見えます。');
    const tight = Boolean(state.tight);
    const labelSize = tight ? 24 : 23;
    if (tight) svg.setAttribute('viewBox', '0 4 500 400');
    // This is one of the views from the front: the face of the lock.
    text(svg, 20, 32, (en ? 'Front (keyway) · ' : '正面から（鍵穴）　') + Math.round(angle) + '°', { 'font-size': labelSize, 'font-weight': 700, 'data-part': 'keyway-heading' });
    const moving = faceBase(svg, angle, true);
    keywayInside(moving, m, KX, KY, s, true);
    // The enlarged keyway (twice the scale), turning with the plug.
    const ix = 446, iy = 288, is = 2 * s;
    el(svg, 'rect', { x: 398, y: 144, width: 98, height: 252, rx: 8, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.4, 'data-part': 'keyway-inset' });
    text(svg, ix, 170, en ? '×2' : '拡大', { 'font-size': labelSize, 'text-anchor': 'middle', fill: C.muted, 'data-part': 'inset-title' });
    // Turned, the enlarged keyway is longer than the frame is wide: only
    // what is inside the frame is drawn.
    const frameId = 'inset-frame-' + (++titleSequence);
    el(el(el(svg, 'defs', {}), 'clipPath', { id: frameId }), 'rect', { x: 399, y: 180, width: 96, height: 215, rx: 7 });
    const inset = el(el(svg, 'g', { 'clip-path': 'url(#' + frameId + ')' }), 'g', { transform: 'rotate(' + n(angle) + ' ' + ix + ' ' + iy + ')', 'data-part': 'inset-group' });
    keywayInside(inset, m, function (x) { return ix + x * is; }, function (y) { return iy - y * is; }, is, false);
    // A dashed ring around the keyway, joined to the enlarged drawing.
    el(svg, 'circle', { cx: cx, cy: cy, r: 7 * s, fill: 'none', stroke: C.muted, 'stroke-width': 1.2, 'stroke-dasharray': '4 3', 'data-part': 'inset-mark' });
    line(svg, cx + 7 * s * .8, cy - 7 * s * .6, 398, 190, { stroke: C.muted, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
    const turned = function (x, y) {
      const a = angle * Math.PI / 180, dx = KX(x) - cx, dy = KY(y) - cy;
      return [n(cx + dx * Math.cos(a) - dy * Math.sin(a)), n(cy + dx * Math.sin(a) + dy * Math.cos(a))];
    };
    // Labels on the left, each with a leader to the part where it is now.
    const tag = function (y, lines, part, to, stroke) {
      lines.forEach(function (content, i) { text(svg, 16, y + i * Math.round(labelSize * 1.15), content, { 'font-size': labelSize, 'data-part': part, fill: C.text }); });
      const width = Math.max.apply(null, lines.map(function (t) { return t.length * labelSize * (en ? .56 : 1); }));
      line(svg, 22 + width, y - 8, to[0], to[1], { stroke: stroke || C.stroke, 'stroke-width': 1.4, 'data-part': part + '-leader' });
    };
    tag(100, en ? ['Upper', 'wafers'] : ['上の板'], 'label-keyway-upper', turned(-1.2, 5.6), C.downEdge);
    tag(178, [en ? 'Keyway' : '鍵穴'], 'label-keyway', turned(-2.4, 3.5));
    // Any point of the plug will do: one that stays clear of the keyway at every angle.
    tag(244, [en ? 'Plug' : '内筒'], 'label-keyway-plug', [KX(-8.5), KY(-2)]);
    tag(300, en ? ['Lower', 'wafers'] : ['下の板'], 'label-keyway-lower', turned(-1.2, -5.6), C.upEdge);
    tag(382, [en ? 'Housing' : '外筒'], 'label-keyway-housing', [KX(-10), KY(-13)]);
  }

  // How the key differs are counted, drawn so that the picture reads on
  // its own. It is a list of the ways each wafer can be made, not one lock:
  // a title, a note saying so, a key to the colors, and why the ways count as
  // they do; then one block for each wafer with its two ways up (a small
  // wafer that sticks out upward, in blue, and one that sticks out
  // downward, in orange) and, beside each, a tick for every step where the
  // window edge can be. A way up this lock does not use is pale; with a
  // reversible key both are drawn, joined by "=", since the same key opens
  // both. Under the blocks, the product.
  // state.count: the result of core.countKeyDiffers. state.columns: how many
  // blocks on each row (all six when not given).
  // The picture keeps one size for every choice: room for the most wafers
  // (rows of state.columns) and a block for five steps. Fewer wafers sit in
  // the middle; fewer steps leave out ticks at the same spacing.
  // Every text is at least 20 units high, so that it stays readable when
  // the picture is made small on a narrow screen.
  const COUNT = Object.freeze({ block: 160, blockH: 284, top: 292, tick: 9 });
  function countWafer(parent, cx, top, side, steps, faded) {
    const g = el(parent, 'g', Object.assign({ 'data-part': 'count-wafer', 'data-side': side, 'data-strong': String(!faded) }, faded ? { opacity: .25 } : {}));
    const w = 34, h = 116, x = cx - w / 2;
    el(g, 'rect', { x: n(x), y: top, width: w, height: h, rx: 6, fill: side === 'up' ? C.up : C.down, stroke: side === 'up' ? C.upEdge : C.downEdge, 'stroke-width': 1.6 });
    // Where the edge of the window that the key touches can be: one tick for
    // each step, always at the same spacing. A wafer that sticks out upward
    // rests on the key with the lower edge of its window; one that sticks out
    // downward, with the upper edge. The window is drawn at the middle step.
    const edges = [];
    for (let k = 0; k < steps; k += 1) edges.push(side === 'up' ? top + 62 + k * COUNT.tick : top + h - 62 - k * COUNT.tick);
    const at = edges[Math.ceil(steps / 2) - 1];
    const win = side === 'up' ? [at - 40, at] : [at, at + 40];
    el(g, 'rect', { x: n(x + 8), y: n(win[0]), width: 18, height: 40, fill: C.chamber, stroke: side === 'up' ? C.upEdge : C.downEdge, 'stroke-width': 1.2 });
    line(g, x + 8, at, x + 26, at, { stroke: C.text, 'stroke-width': 3 });
    // A ruler as long as five steps, so that it keeps one length: a
    // vertical line with a tick for each step there is.
    const far = side === 'up' ? top + 62 + 4 * COUNT.tick : top + h - 62 - 4 * COUNT.tick;
    line(g, x + w + 5, edges[0], x + w + 5, far, { stroke: C.text, 'stroke-width': 1.6, 'data-part': 'count-ruler' });
    edges.forEach(function (y) { line(g, x + w + 5, y, x + w + 17, y, { stroke: C.text, 'stroke-width': 2.2, 'data-part': 'count-step' }); });
    return g;
  }
  function fmtNumber(value) { return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function renderCount(svg, state) {
    const c = core(), count = state.count, en = state.lang === 'en', o = count.options;
    const r = o.wafers, steps = o.steps, most = c.WAFER_RANGE[1];
    const perRow = Math.min(most, state.columns || most), maxRows = Math.ceil(most / perRow);
    const width = Math.max(480, perRow * COUNT.block + 30);
    const formulaTop = COUNT.top + maxRows * COUNT.blockH + 6;
    const height = formulaTop + 92;
    reset(svg, width, height,
      en ? 'How each wafer can be made, and the total' : '板1枚ごとに選べる形と、全部の数',
      en ? 'For each wafer: whether it sticks out upward or downward, and the height of its window (the step). The numbers multiply.' : '板1枚ごとに、上の溝と下の溝のどちらへ出すかと、窓の高さ（段）を選べます。その数をかけ算します。');
    const mid = width / 2;
    const lines = function (list, y, part, extra) {
      list.forEach(function (content, k) { text(svg, mid, y + k * 26, content, Object.assign({ 'text-anchor': 'middle', 'font-size': 20, 'data-part': part }, extra)); });
    };
    text(svg, mid, 34, en ? 'How each wafer can be made, and the total' : '板1枚ごとに選べる形と、全部の数', { 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, 'data-part': 'count-title' });
    lines(en ? ['This picture lists the ways', 'each wafer can be made. To turn a wafer', 'over, try \u201cCompare keys.\u201d']
      : ['この図は、板1枚ごとに選べる形の一覧です。', '板を実際に逆さにするのは、', '「鍵を比べる」で試せます。'], 66, 'count-intro', { fill: C.text });
    lines(en ? ['Blue: into the upper groove · Orange: lower', 'Ticks: heights the window can have (steps)', 'Pale: a side this lock does not use']
      : ['青：上の溝へ出る板　橙：下の溝へ出る板', '横の目盛り：窓の高さ（段）', '薄い板：この錠前では使わない側'], 152, 'count-legend', { fill: C.muted });
    // Why the ways count as they do: one short note for the whole picture.
    lines(o.faces === 'single' ? (en ? ['Single-sided: every wafer sticks out', 'into the upper groove, one way only.'] : ['片面なので、どの板も上の溝へ出る', '1通りだけです。'])
      : o.orientation === 'fixed' ? (en ? ['The sides take turns,', 'so each wafer has one way only.'] : ['出る側は交互に決めてあるので、', '1枚ごとに上か下の1通りだけです。'])
      : o.keyType === 'reversible' ? (en ? ['With a reversible key, the same key opens', 'both ways up, so they count as one.'] : ['リバーシブルの鍵では上と下が', '同じ鍵で開くので、合わせて1通りです。'])
      : (en ? ['A key cut on one edge per wafer', 'tells the sides apart: both are counted.'] : ['片側ずつ刻んだ鍵は出る側を区別できるので、', '上と下の両方を数えます。']), 238, 'count-why', { 'font-weight': 700, fill: C.selected });
    // Fewer wafers sit in the middle of the room kept for the most.
    const rows = Math.ceil(r / perRow), down = (maxRows - rows) * COUNT.blockH / 2;
    const joined = count.sidesFree && count.sideChoices === 1;
    for (let i = 0; i < r; i += 1) {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, r - row * perRow);
      const x0 = (width - inRow * COUNT.block) / 2 + (i % perRow) * COUNT.block, y0 = COUNT.top + down + row * COUNT.blockH;
      const g = el(svg, 'g', { 'data-part': 'count-block', 'data-wafer': i + 1, 'data-ways': count.perPlace });
      el(g, 'rect', { x: n(x0 + 4), y: n(y0), width: COUNT.block - 8, height: COUNT.blockH - 8, rx: 10, fill: 'none', stroke: '#c5d1d6', 'stroke-width': 1.2 });
      text(g, x0 + COUNT.block / 2, y0 + 26, en ? 'Wafer ' + (i + 1) : (i + 1) + '番の板', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700 });
      ['up', 'down'].forEach(function (side, k) {
        // Strong: both ways when each wafer may go either way up; otherwise
        // only the way this lock has.
        const strong = count.sidesFree || side === count.sides[i];
        const cx = x0 + 44 + k * 64;
        countWafer(g, cx, y0 + 40, side, steps, !strong);
        text(g, cx, y0 + 182, side === 'up' ? (en ? 'Up' : '上') : (en ? 'Down' : '下'), Object.assign({ 'text-anchor': 'middle', 'font-size': 20, fill: C.text }, strong ? {} : { opacity: .35 }));
      });
      // A reversible key: the same key opens both, so the two are one way.
      if (joined) {
        text(g, x0 + 76, y0 + 90, '＝', { 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, fill: C.selected, 'data-part': 'count-same' });
        text(g, x0 + COUNT.block / 2, y0 + 208, en ? 'Same key' : '同じ鍵で開く', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: C.selected, 'data-part': 'count-same-key' });
      }
      // What this wafer adds to the product: up or down only when both count.
      const two = count.sideChoices === 2;
      const ways = en ? (two ? '2 × ' + steps + ' steps' : steps + ' steps') : (two ? '出る側2 × ' + steps + '段' : '');
      if (ways) text(g, x0 + COUNT.block / 2, y0 + 234, ways, { 'text-anchor': 'middle', 'font-size': 20, 'data-part': 'count-ways' });
      text(g, x0 + COUNT.block / 2, y0 + 260, en ? '= ' + count.perPlace + (count.perPlace > 1 ? ' ways' : ' way') : (two ? '＝ ' : steps + '段 ＝ ') + count.perPlace + '通り', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'data-part': 'count-each' });
    }
    text(svg, mid, formulaTop + 34, count.factors.join(' × '), { 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, 'data-part': 'count-product' });
    // The same number for every wafer: also written as a power (5⁵).
    const same = count.factors.every(function (f) { return f === count.factors[0]; });
    const power = same ? count.factors[0] + String(count.factors.length).replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]; }) + (en ? ' = ' : ' ＝ ') : '';
    text(svg, mid, formulaTop + 72, en ? '= ' + power + fmtNumber(count.total) + ' key differs' : '＝ ' + power + fmtNumber(count.total) + '通り', { 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: C.selected, 'data-part': 'count-total' });
  }

  // The narrowest part of the blade: a short piece of the blade from the
  // side, around a cut of the deepest step (cut 1 of a key whose other cuts
  // are the shallowest), with the width of the blank and what is left.
  // The edges are the core profiles (edgeProfile), so a reversible key is
  // cut from both edges and a key cut on one edge per wafer from one.
  // state.result: core.narrowestBlade(); state.lang.
  const BLADE_VIEW = Object.freeze({ width: 480, height: 270, x0: 150, from: 6, to: 42, sx: 8, sy: 14, mid: 118 });
  function renderBlade(svg, state) {
    const c = core(), r = state.result, en = state.lang === 'en', v = BLADE_VIEW;
    const reversible = r.keyType === 'reversible';
    const percent = Math.round(r.ratio * 100);
    const width = String(r.width);
    reset(svg, v.width, v.height,
      en ? 'The narrowest part of the blade' : 'いちばん細い所の幅',
      en ? 'A piece of the blade seen from the side, around the deepest cut. The blade is ' + r.blade + ' wide; ' + width + ' is left at the cut (about ' + percent + '%).'
        : 'いちばん深い段のまわりの刃を横から見た図。刃の幅は' + r.blade + 'で、刻んだ所に残る幅は' + width + '（約' + percent + '%）。');
    svg.setAttribute('data-key-type', r.keyType);
    svg.setAttribute('data-width', width);
    const X = function (x) { return v.x0 + (x - v.from) * v.sx; };
    const Y = function (y) { return v.mid - y * v.sy; };
    const key = [r.deepest, 5, 5, 5, 5], cut = { type: r.keyType };
    const pts = function (edge) {
      const list = [];
      for (let x = v.from; x <= v.to; x += 0.5) list.push([X(x), Y((edge === 'upper' ? 1 : -1) * c.heightAt(key, edge, x, cut))]);
      return list;
    };
    const upper = pts('upper'), lower = pts('lower');
    const d = function (list) { return list.map(function (p, i) { return (i ? 'L ' : 'M ') + n(p[0]) + ' ' + n(p[1]); }).join(' '); };
    // The uncut blank, where the cuts took it away: pale dashes.
    [c.BLADE, -c.BLADE].forEach(function (y) { line(svg, X(v.from), Y(y), X(v.to), Y(y), { stroke: C.muted, 'stroke-width': 1.4, 'stroke-dasharray': '5 4', 'data-part': 'blade-blank' }); });
    el(svg, 'path', { d: d(upper) + ' ' + d(lower.slice().reverse()).replace(/^M/, 'L') + ' Z', fill: C.key, stroke: 'none', 'data-part': 'blade-piece' });
    [upper, lower].forEach(function (list, k) { el(svg, 'path', { d: d(list), fill: 'none', stroke: C.keyEdge, 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-part': k ? 'blade-lower' : 'blade-upper' }); });
    // A dimension: a line with a short bar at each end.
    const dimension = function (x, top, bottom, stroke, part, weight) {
      const g = el(svg, 'g', { 'data-part': part, 'data-top': n(top), 'data-bottom': n(bottom) });
      line(g, x, top, x, bottom, { stroke: stroke, 'stroke-width': weight });
      [top, bottom].forEach(function (y) { line(g, x - 8, y, x + 8, y, { stroke: stroke, 'stroke-width': weight }); });
      return g;
    };
    const bladeX = X(v.from) - 26;
    dimension(bladeX, Y(c.BLADE), Y(-c.BLADE), C.text, 'blade-width', 2);
    text(svg, bladeX - 14, v.mid - 6, en ? 'Blade' : '刃の幅', { 'text-anchor': 'end', 'font-size': 20, 'data-part': 'blade-width-label' });
    text(svg, bladeX - 14, v.mid + 20, en ? 'width ' + r.blade : String(r.blade), { 'text-anchor': 'end', 'font-size': 20, 'font-weight': 700, 'data-part': 'blade-width-value' });
    // What is left at the deepest cut (at cut 1, x 24).
    const at = c.POSITIONS[0], top = Y(c.heightAt(key, 'upper', at, cut)), bottom = Y(-c.heightAt(key, 'lower', at, cut));
    dimension(X(at), top, bottom, C.blocked, 'blade-left', 4);
    const labelY = v.height - 22;
    line(svg, X(at), bottom + 6, X(at), labelY - 26, { stroke: C.blocked, 'stroke-width': 1.4 });
    text(svg, v.width / 2, labelY, en ? 'Narrowest: ' + width + ' (about ' + percent + '% of the blade)' : 'いちばん細い所：' + width + '（刃の幅の約' + percent + '%）',
      { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: C.blocked, 'data-part': 'blade-left-label' });
    text(svg, X(v.to), 26, reversible ? (en ? 'Cut from both edges' : '上下の両側から刻む') : (en ? 'Cut from one edge' : '片側だけ刻む'),
      { 'text-anchor': 'end', 'font-size': 20, fill: C.muted, 'data-part': 'blade-kind' });
    // At risk of breaking when what is left is half the blade (core
    // RISKY_WIDTH) or less: then this key (the deepest step at one place) is
    // an example of a risky key. Its deepest cut is the narrowest any key of
    // these steps has, so otherwise there is no risky key.
    const risky = r.width <= c.RISKY_WIDTH;
    svg.setAttribute('data-risky', String(risky));
    svg.setAttribute('data-deepest', String(r.deepest));
    text(svg, 16, 26, risky ? (en ? 'A risky key' : '危険な鍵の例') : (en ? 'No risky key' : '危険な鍵はない'),
      { 'font-size': 20, 'font-weight': 700, fill: risky ? C.blocked : C.good, 'data-part': 'blade-risk' });
  }

  // ---- Opening with tools ----
  // An arrow in a red-brown circle: the wafer that is pinched now, pointing
  // the way it lines up (down for a wafer that sticks out upward).
  // A gray check: a wafer tried and found not pinched. A white ring keeps
  // it apart from the circle on light and dark backgrounds.
  function checkBadge(parent, x, y, radius, part) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.tool, stroke: '#ffffff', 'stroke-width': 1.5 });
    el(badge, 'path', { d: 'M ' + n(x - radius * .5) + ' ' + n(y) + ' L ' + n(x - radius * .1) + ' ' + n(y + radius * .4) + ' L ' + n(x + radius * .5) + ' ' + n(y - radius * .4), fill: 'none', stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    return badge;
  }
  function arrowBadge(parent, x, y, radius, part, down) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    const arm = radius * .55, k = down ? -1 : 1;
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5 });
    el(badge, 'path', { d: 'M ' + n(x) + ' ' + n(y + k * arm) + ' V ' + n(y - k * arm) + ' M ' + n(x - arm) + ' ' + n(y) + ' L ' + n(x) + ' ' + n(y - k * arm) + ' L ' + n(x + arm) + ' ' + n(y), fill: 'none', stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    return badge;
  }
  // How far the hook of the pick stands from its shaft, in model units.
  // Turned over, the same hook points down.
  const HOOK = 3.5;
  // Where the shaft lies while the pick moves between the wafers.
  const PICK_TRAVEL_SHAFT = 1;
  // Every pick has the same shaft: PICK_SHAFT pixels thick (in the side
  // view, where 8 pixels are one unit of the model), with the same handle.
  const PICK_SHAFT = 8;
  // When the back of the pick pushes, the middle of its shaft lies this far
  // inside the window (half the drawn shaft in the side view).
  const BACK_INSET = PICK_SHAFT / 2 / 8;
  // The ball and the diamond are drawn larger than the ball of the model
  // (BALL_R, 1): TIP_R pixels from the middle to the outline, about three
  // times as high as the shaft is thick. Pressed, the drawing moves its middle
  // away from the edge, so the outline still meets the edge it presses (the
  // model and what it decides stay as they are).
  const TIP_R = 13;
  // The half diamond from its peak to its flat back, in pixels: a shaft
  // PICK_SHAFT thick and on it a triangle about 0.8 times as high (a medium
  // half diamond).
  const HD_DEPTH = 13;
  // The meter of how hard the ball is pressed (ball pick only), in steps of
  // the drag (core BALL_PRESS: light from 1, firm from 3), up to GAUGE_STEPS
  // steps each way. It stands upright, as the ball is pressed up or down:
  // 0 in the middle, the bar grows up or down. Its own small drawing
  // (METER: the size, the middle, and the height of a step) beside the pick.
  const GAUGE_STEPS = 4;
  const METER = Object.freeze({ width: 22, height: 80, mid: 40, step: 9, x: 5, bar: 12 });
  // The tension wrench: its legs at heights ±WRENCH_LEG (the ends of the
  // keyway), going WRENCH_INTO into the lock (the first wafer is at 24); the
  // legs meet just outside the lock (WRENCH_APEX_OUT before its face) at
  // height WRENCH_APEX, clear of the ball where both picks wait (-12). The
  // handle goes sideways from there, at right angles to the keyway (it turns
  // the plug): in the front view to the right, level, at height
  // WRENCH_ARM_Y as far as WRENCH_ARM_TO (inside the plug, short of the
  // labels and the enlarged box); in the side view it comes toward the
  // viewer, so only its end is drawn, a round mark of radius WRENCH_END_R.
  const WRENCH_LEG = 5.4, WRENCH_INTO = 2, WRENCH_APEX = -3, WRENCH_JOINT = 6, WRENCH_APEX_OUT = 20;
  const WRENCH_ARM_Y = -3.8, WRENCH_ARM_TO = 10.5, WRENCH_END_R = 8;
  // The wrench in the front view (model units; width in pixels): the legs
  // meet at apex, out of the keyway, and the handle goes level to handle.
  const FRONT_WRENCH = Object.freeze({ apex: 6, handle: 13, width: 10 });
  // The picks, drawn with the tip at (0, 0). Each is one fixed shape: it
  // moves (and the hook turns over) as a whole.
  //  hook: the shaft h pixels below the tip (above it when turned over,
  //        flip -1).
  //  half-diamond: one solid piece. The shaft runs straight to the end of
  //        the pick, its flat back h pixels from the tip (flip); near the
  //        end a triangle stands on the shaft. Its peak is the tip: the back
  //        slope rises from the shaft just behind it, and the front slope
  //        falls from the peak to the end of the pick, where it meets the
  //        flat back in one point, so the pick narrows to its end. The back
  //        slope is about 45 degrees, the front one about 40.
  //  ball: the middle of the ball at (0, 0), h its radius in pixels; the
  //        shaft is level with it, and it is the same both ways up.
  //  diamond: one solid piece, the same above and below. The shaft runs
  //        into the back corner of a rhombus a little longer than it is
  //        high; its upper and lower corners are at x 0, h pixels from the
  //        middle, and its front corner is the end of the pick.
  // The outlined pieces (half diamond, diamond) have a 1.5 pixel outline;
  // their shafts are PICK_SHAFT thick with it. Each tip is thinner than a
  // window (12).
  const HALF_DIAMOND = Object.freeze({ rise: 6, fall: 14 });
  const DIAMOND_LONG = 1.2;
  const PICK_SHAPES = Object.freeze({
    hook: function (h, flip) {
      const y = function (v) { return n(v * flip); };
      return 'M -405 ' + y(h) + ' L -16 ' + y(h) + ' Q -5 ' + y(h) + ' -4 ' + y(h * .5) + ' L -1 ' + y(h * .12) + ' L 0 0';
    },
    'half-diamond': function (h, flip) {
      // The back line and the top of the shaft, inside the outline.
      const y = function (v) { return n(v * flip); }, s = HALF_DIAMOND, back = h - .75, top = h - PICK_SHAFT + .75;
      return 'M -405 ' + y(back) + ' L -405 ' + y(top) + ' L ' + -s.rise + ' ' + y(top) + ' L 0 0 L ' + s.fall + ' ' + y(back) + ' Z';
    },
    ball: function (h) {
      return 'M -405 0 L ' + n(-h) + ' 0 M ' + n(-h) + ' 0 A ' + n(h) + ' ' + n(h) + ' 0 1 1 ' + n(h) + ' 0 A ' + n(h) + ' ' + n(h) + ' 0 1 1 ' + n(-h) + ' 0';
    },
    diamond: function (h) {
      const L = DIAMOND_LONG * h, w = PICK_SHAFT / 2 - .75, join = n(-L + L * w / h);
      return 'M -405 ' + -w + ' L ' + join + ' ' + -w + ' L 0 ' + n(-h) + ' L ' + n(L) + ' 0 L 0 ' + n(h) + ' L ' + join + ' ' + w + ' L -405 ' + w + ' Z';
    }
  });
  // The tip and the shaft of the pick at a wafer (heights in model units):
  // the tip on the edge it points to, or the back of the shaft on the other
  // edge, inset by inset.
  function pickPose(contact, inset) {
    const up = contact.facing === 'up', at = contact.at;
    if (contact.part === 'tip') return { tip: at, shaft: up ? at - HOOK : at + HOOK };
    const shaft = at + (contact.windowEdge === 'upper' ? -inset : inset);
    return { tip: up ? shaft + HOOK : shaft - HOOK, shaft: shaft };
  }
  // The half diamond at a wafer (model units): its peak on the edge it
  // points to, or its flat back on the other edge.
  function halfDiamondPose(contact) {
    const up = contact.facing === 'up', at = contact.at, depth = HD_DEPTH / 8;
    if (contact.part === 'tip') return { tip: at, back: up ? at - depth : at + depth };
    return { tip: up ? at + depth : at - depth, back: at };
  }

  // The lock from the side with the pick and the tension wrench.
  // state.model: core.sampleTool(); state.angle: how far the plug is turned
  // with "Turn the plug" (degrees); state.hint: mark the pinched wafer;
  // state.press: how hard the ball is pressed while it is dragged (steps of
  // the drag; null when not known, as with the arrow keys).
  // The small scale by the pick (narrow screens): drawing units a step of
  // the drag, and how many steps it shows.
  const NEAR_STEP = 13, NEAR_MAX = 4;
  function renderToolSide(svg, state) {
    const c = core(), m = state.model, en = state.lang === 'en';
    const previous = svg.querySelector('[data-part="tool-assembly"]');
    const rotated = Math.abs(Number(state.angle) || 0) > 0;
    const x0 = 492, base = 190, sx = 3, sy = 8;
    const X = function (x) { return x0 + x * sx; };
    const Y = function (y) { return base - y * sy; };
    reset(svg, 1000, 430,
      en ? 'Five wafers and the tools, seen from the side' : '5枚の板と道具を横から見た図',
      en ? 'The two short legs of a tension wrench rest on the upper and lower ends of the keyway. The pick goes into the window of a wafer; its tip or its back pushes an edge of the window and moves the wafer.' : 'テンションレンチの2本の短い脚が、鍵穴の上の端と下の端にかかっています。ピックは板の窓に入り、先か背で窓の縁を押して板を動かします。', previous);
    svg.setAttribute('role', 'group');
    const cropped = state.crop !== false;
    const tall = cropped && Boolean(state.tall);
    svg.setAttribute('viewBox', tall ? KEY_VIEW.tall : cropped ? KEY_VIEW.crop : KEY_VIEW.full);
    svg.setAttribute('data-window', cropped ? 'crop' : 'full');
    const background = svg.querySelector(':scope > rect');
    background.setAttribute('x', '-110');
    background.setAttribute('width', '1110');
    svg.setAttribute('data-tool-origin-x', x0);
    svg.setAttribute('data-tool-origin-y', base);
    svg.setAttribute('data-tool-scale-x', sx);
    svg.setAttribute('data-tool-scale-y', sy);
    const pose = m.contact, inserted = clamp(pose.inserted, 0, 1), selected = pose.selected;
    // The ball pick rakes along the wafers: no numbered circle puts it in.
    // The half diamond rakes too: then it moves as the ball does.
    const ball = m.raking ? m.ball : null, hdRake = Boolean(ball) && m.tool === 'half-diamond';
    const label = sideBase(svg, X, Y, sy, m.wafers, ball ? (ball.under && ball.press ? ball.nearest : null) : inserted === 1 ? selected : null, !cropped, en, false);
    svg.setAttribute('data-tool', m.tool);
    // The double-sided tension wrench (its end split in two): two short legs go a little way
    // into the keyway at its upper and lower ends, short of the first wafer;
    // just outside the lock they meet. The handle comes toward the viewer
    // from there, so only its end shows: a round mark at the joint. Thick,
    // in a white casing. Drawn before the pick, which passes between the legs.
    if (m.tension) {
      const face = X(0), into = face + WRENCH_INTO * sx, joint = face - WRENCH_JOINT, apex = [face - WRENCH_APEX_OUT, Y(WRENCH_APEX)];
      const d = 'M ' + n(into) + ' ' + n(Y(WRENCH_LEG)) + ' H ' + joint + ' L ' + n(apex[0]) + ' ' + n(apex[1]) + ' L ' + joint + ' ' + n(Y(-WRENCH_LEG)) + ' H ' + n(into);
      el(svg, 'path', { d: d, fill: 'none', stroke: C.wrenchCase, 'stroke-width': 11, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'pointer-events': 'none', 'data-part': 'tension-wrench-case' });
      el(svg, 'path', { d: d, fill: 'none', stroke: C.wrench, 'stroke-width': 6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'pointer-events': 'none', 'data-part': 'tension-wrench-side', 'data-into': WRENCH_INTO });
      el(svg, 'circle', { cx: n(apex[0]), cy: n(apex[1]), r: WRENCH_END_R, fill: C.wrench, stroke: C.wrenchCase, 'stroke-width': 2.5, 'pointer-events': 'none', 'data-part': 'tension-wrench-end' });
      // A small light center, so that it reads as the end of a rod seen head on.
      el(svg, 'circle', { cx: n(apex[0]), cy: n(apex[1]), r: 2.5, fill: C.wrenchCase, 'pointer-events': 'none', 'data-part': 'tension-wrench-end-core' });
    }
    // The pick: one fixed shape that moves as a whole. Its group is kept, so
    // a drag that started on it keeps its pointer and focus. The tip points
    // the way chosen by hand; on a wafer, the tip or the back of the pick
    // lies on the edge of the window that it pushes.
    const target = c.POSITIONS[selected];
    const tipX = ball ? X(ball.at) : X(target) - (target + 12) * sx * (1 - inserted);
    const snapped = !ball && inserted === 1 && pose.at !== null;
    const up = pose.facing === 'up';
    // Raking with the half diamond, its peak is on the edge it presses (the
    // ball's middle is BALL_R from that edge).
    // The hook hangs HOOK from its shaft, the half diamond HD_DEPTH from its back.
    const hd = m.tool === 'half-diamond', reach = hd ? HD_DEPTH / sy : HOOK;
    // The ball (and the diamond), drawn larger than the model's ball: pressed,
    // its outline stays on the edge it presses.
    const grow = ball && !hdRake && ball.press ? (ball.press === 'up' ? 1 : -1) * (TIP_R - c.BALL_R * sy) : 0;
    const tipY = hdRake ? Y(ball.height + (up ? c.BALL_R : -c.BALL_R)) : ball ? Y(ball.height) + grow : Y(snapped ? (hd ? halfDiamondPose(pose).tip : pickPose(pose, BACK_INSET).tip) : PICK_TRAVEL_SHAFT + (up ? reach : -reach));
    const tool = previous || el(svg, 'g', {});
    const attributes = { transform: 'translate(' + n(tipX) + ' ' + n(tipY) + ')', 'data-part': 'tool-assembly', 'data-tool': m.tool, 'data-tip-x': n(tipX), 'data-tip-y': n(tipY), 'data-hook': ball && !hdRake ? '' : up ? 'up' : 'down', 'data-raking': ball ? 'true' : 'false', 'data-push': ball ? ball.press || '' : snapped ? pose.part : '', 'data-force': ball && ball.press ? m.force : '', class: 'tool-drag-target', 'data-tool-drag': 'true', 'aria-disabled': String(rotated) };
    Object.keys(attributes).forEach(function (key) { tool.setAttribute(key, String(attributes[key])); });
    // The ball pick takes the keyboard itself (the up and down arrow keys
    // rake); so does the half diamond, which rakes only on the side of its peak.
    if (c.toolCanRake(m.tool)) {
      tool.setAttribute('role', 'button');
      tool.setAttribute('tabindex', rotated ? '-1' : '0');
      const diamond = m.tool === 'diamond';
      if (m.tool === 'half-diamond') tool.setAttribute('aria-label', en ? 'Half diamond pick. The arrow key toward its peak (now ' + (up ? 'up' : 'down') + ') rakes the edges on that side once, lightly; with Shift, firmly. Turn the tip over to rake the other edges.' : 'ハーフダイヤモンドピック。山の向いた側（いまは' + (up ? '上' : '下') + '）の矢印キーで、その側の縁を1回弱くかく。Shiftキーを押しながらだと強くかく。反対の縁は先を切り替えてかく');
      else tool.setAttribute('aria-label', en ? (diamond ? 'Diamond pick' : 'Ball pick') + '. The up or down arrow key rakes the upper or lower edges of the windows once, lightly; with Shift, firmly.' : (diamond ? 'ダイヤモンドピック' : 'ボールピック') + '。上下の矢印キーで窓の上の縁か下の縁を1回弱くかく。Shiftキーを押しながらだと強くかく');
    } else ['role', 'tabindex', 'aria-label'].forEach(function (name) { tool.removeAttribute(name); });
    if (previous) Array.from(svg.childNodes).forEach(function (node) { if (node !== tool) svg.insertBefore(node, tool); });
    const part = function (tag, name, attrs) {
      const existing = tool.querySelector('[data-part="' + name + '"]');
      const node = existing || el(tool, tag, { 'data-part': name });
      Object.keys(attrs).forEach(function (key) { node.setAttribute(key, String(attrs[key])); });
      return node;
    };
    const flip = up ? 1 : -1, h = HOOK * sy;
    // Every shaft is PICK_SHAFT thick: the hook and the ball drawn as a line
    // that thick, the half diamond and the diamond as solid pieces with a
    // thin outline. The ball and the diamond reach TIP_R from their middle.
    const solid = { fill: C.tool, stroke: C.tool, 'stroke-width': 1.5, 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'data-shape': m.tool, 'data-shaft': PICK_SHAFT };
    if (m.tool === 'diamond') part('path', 'tool', Object.assign({ d: PICK_SHAPES.diamond(TIP_R - .75 / Math.sin(Math.atan(DIAMOND_LONG))) }, solid));
    else if (m.tool === 'ball') part('path', 'tool', { d: PICK_SHAPES.ball(TIP_R - PICK_SHAFT / 2), fill: C.tool, stroke: C.tool, 'stroke-width': PICK_SHAFT, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-shape': m.tool, 'data-shaft': PICK_SHAFT });
    else if (hd) part('path', 'tool', Object.assign({ d: PICK_SHAPES['half-diamond'](HD_DEPTH, flip) }, solid));
    else part('path', 'tool', { d: PICK_SHAPES.hook(h, flip), fill: 'none', stroke: C.tool, 'stroke-width': PICK_SHAFT, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-shape': m.tool, 'data-shaft': PICK_SHAFT });
    // The middle of the shaft, where the handle sits (the same handle for all).
    const shaftY = m.tool === 'ball' || m.tool === 'diamond' ? 0 : hd ? flip * (HD_DEPTH - PICK_SHAFT / 2) : flip * h;
    // The handle, where a finger takes the pick. In the narrow window
    // (cropped), the far end of the pick is outside the drawing, so the
    // handle stays at the left edge of the window until the pick goes far
    // enough in: it can always be seen and taken.
    const viewLeft = 362 + 4, handleX = cropped ? Math.max(-445, viewLeft - tipX) : -445;
    part('rect', 'tool-handle', { x: n(handleX), y: n(shaftY - 9), width: 80, height: 18, rx: 7, fill: '#798597', stroke: '#414f62', 'stroke-width': 2, 'data-in-view': cropped && handleX > -445 ? 'true' : 'false' });
    // Which way the ball presses: a small arrow on the shaft, behind the ball.
    const pressed = ball && ball.press ? (ball.press === 'up' ? -1 : 1) : 0;
    // Large enough to be seen beside the pick while it rakes, even on a
    // narrow screen where the meter is in the band under the drawing.
    part('polygon', 'ball-press', { points: pressed ? [[-56, shaftY + 10 * -pressed], [-28, shaftY + 10 * -pressed], [-42, shaftY + 14 * pressed]].map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' ') : '0,0', fill: C.toolEdge, visibility: pressed ? 'visible' : 'hidden', 'data-press': ball && ball.press ? ball.press : '' });
    // Pressed firmly, the small arrow turns red-brown.
    if (pressed && m.force === 'firm') tool.querySelector('[data-part="ball-press"]').setAttribute('fill', C.blocked);
    // One band around the shaft and the hook takes a touch, tall enough for a
    // finger on a 320px screen, whichever way the hook points.
    part('rect', 'tool-hit-band', { x: -445, y: -46, width: 481, height: 92, fill: 'transparent', 'pointer-events': 'all', 'data-tool-drag': 'true', 'aria-hidden': 'true' });
    // Outside the lock (where both picks start), the pick is named.
    if (ball ? ball.at <= 0 && !ball.press : inserted === 0) text(svg, 366, 166, en ? 'Pick' : 'ピック', Object.assign({ fill: C.tool, 'font-weight': 700, 'data-part': 'tool-label' }, label));
    m.wafers.forEach(function (wafer, i) {
      const x = X(wafer.x);
      const pinched = Boolean(state.hint) && m.tension && wafer.binding && !wafer.overset;
      const group = el(svg, 'g', { 'data-wafer': i + 1, 'pointer-events': 'none', 'data-set': String(wafer.set), 'data-binding': String(pinched), 'data-overset': String(wafer.overset), 'data-out': n(wafer.out) });
      waferSide(group, x, Y, wafer, 9);
      if (wafer.aligned) [c.R, -c.R].forEach(function (y) { line(group, x - 13, Y(y), x + 13, Y(y), { stroke: C.good, 'stroke-width': 4, 'data-part': 'aligned-end' }); });
      // Pinched: two wedges at the end of the wafer that is in a groove.
      if (pinched) {
        const y = Y(wafer.groove === 'down' ? -c.R : c.R);
        [-1, 1].forEach(function (k) { el(group, 'polygon', { points: n(x + k * 25) + ',' + n(y - 7) + ' ' + n(x + k * 25) + ',' + n(y + 7) + ' ' + n(x + k * 12) + ',' + n(y), fill: C.blocked, 'data-part': 'binding-mark' }); });
      }
      if (wafer.overset) crossBadge(group, x + 24, Y(wafer.groove === 'down' ? -c.R - 1.5 : c.R + 1.5), 10, 'overset-mark');
      const here = !ball && inserted === 1 && i === selected;
      // Tried with the hook and found not pinched (until a wafer is set).
      const tried = !wafer.set && !wafer.overset && !pinched && Array.isArray(state.checked) && state.checked.indexOf(i) >= 0;
      const note = wafer.set ? (en ? ' (set)' : '（段差に乗っている）') : wafer.overset ? (en ? ' (pulled in too far)' : '（引き込みすぎ）') : pinched ? (en ? ' (pinched now)' : '（いま挟まれている）') : tried ? (en ? ' (tried: not pinched)' : '（試した：挟まれていない）') : '';
      // With the ball pick the circles only show the numbers and the marks.
      const target = el(svg, 'g', c.toolRakes(m.tool) ? { 'data-tool-wafer': i, 'data-number-only': 'true', 'aria-hidden': 'true', class: 'tool-wafer-number' } : {
        'data-tool-wafer': i, role: 'button', tabindex: rotated ? -1 : 0, 'aria-pressed': String(here), 'aria-disabled': String(rotated),
        'aria-label': (en ? 'Put the pick into the window of wafer ' + (i + 1) : (i + 1) + '番の板の窓にピックを入れる') + note,
        class: 'pin-select-target tool-wafer-target'
      });
      el(target, 'rect', { x: x - 36, y: NUMBER_STRIP_TOP, width: 72, height: (tall ? 430 : 410) - NUMBER_STRIP_TOP, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'tool-wafer-hit', 'aria-hidden': 'true' });
      const marked = wafer.overset || pinched;
      el(target, 'circle', { cx: x, cy: NUMBER_Y, r: 17, fill: wafer.set ? C.good : C.bg, stroke: marked ? C.blocked : wafer.set ? C.good : C.selected, 'stroke-width': marked ? 3.5 : here ? 3 : 1.4, 'data-part': 'wafer-number' });
      text(target, x, NUMBER_Y + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: wafer.set ? '#ffffff' : marked ? C.blocked : C.text });
      if (wafer.overset) crossBadge(target, x + 15, NUMBER_Y - 15, 9, 'wafer-number-overset');
      else if (pinched) arrowBadge(target, x + 15, NUMBER_Y - 15, 9, 'wafer-number-binding', wafer.side === 'up');
      if (tried) checkBadge(target, x - 15, NUMBER_Y - 15, 9, 'wafer-number-tried');
    });
    [c.R, -c.R].forEach(function (h, i) {
      line(svg, -110, Y(h), 1000, Y(h), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 5', opacity: .9, 'pointer-events': 'none', 'data-part': i ? 'shear-line-lower' : 'shear-line-upper' });
    });
    // The name of the wrench: just below and left of the joint (the end of
    // the handle). Drawn after the pick, in a white halo, so that it stays
    // readable when the pick goes under it (deep in the lock and low).
    // On narrow screens the meter is in the band under the drawing, away
    // from the pick: while the ball is dragged pressed, a small scale of the
    // same meter goes with the pick, behind its arrow, over the wafers. It
    // grows from the shaft the way the ball is pressed, NEAR_STEP a step: a
    // gray line at 1 step (light) and a red-brown one at 3 (firm), as on
    // the meter.
    const amount = cropped && pressed && Number.isFinite(state.press) ? Math.min(Math.max(state.press, 0), NEAR_MAX) : null;
    if (amount !== null) {
      const g = el(svg, 'g', { transform: 'translate(' + n(tipX) + ' ' + n(tipY) + ')', 'data-part': 'press-near', 'data-amount': n(amount), 'data-press': ball.press, 'pointer-events': 'none', 'aria-hidden': 'true' });
      const nx = -98, nw = 12, grown = amount * NEAR_STEP;
      el(g, 'rect', { x: nx - 3, y: n(shaftY - NEAR_MAX * NEAR_STEP - 3), width: nw + 6, height: n(2 * NEAR_MAX * NEAR_STEP + 6), rx: 3, fill: '#ffffff', stroke: C.toolEdge, 'stroke-width': 1.5 });
      el(g, 'rect', { x: nx, y: n(pressed < 0 ? shaftY - grown : shaftY), width: nw, height: n(grown), fill: m.force === 'firm' ? C.blocked : C.tool, 'data-part': 'press-near-fill' });
      [['light', 1, '#8a9ba3'], ['firm', 3, C.blocked]].forEach(function (mark) {
        const y = n(shaftY + pressed * mark[1] * NEAR_STEP);
        line(g, nx - 3, y, nx + nw + 3, y, { stroke: mark[2], 'stroke-width': 2.5, 'data-part': 'press-near-' + mark[0] });
      });
    }
    if (m.tension) text(svg, n(X(0) - WRENCH_APEX_OUT - 6), n(Y(WRENCH_APEX) + 36), en ? 'Wrench' : 'レンチ', Object.assign({ 'text-anchor': 'end', fill: C.wrench, 'font-weight': 700, stroke: C.wrenchCase, 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'data-part': 'tension-label' }, label));
    if (rotated) beforeTurnNote(svg, cropped, en);
  }

  // How hard the ball is pressed: an upright meter of its own (beside the
  // pick), 0 in the middle. Lines where light pressing starts (1 step, gray)
  // and where firm starts (3 steps, red-brown, the part past it tinted), up
  // and down. While the ball is dragged pressed, the bar grows from the
  // middle the way it is pressed, as far as it is pushed, red-brown once
  // firm. With the arrow keys (one whole stroke at once) or not pressed, it
  // is empty.
  // state.model: core.sampleTool(); state.press: steps of the drag (null
  // when not known).
  function renderPressMeter(svg, state) {
    const c = core(), m = state.model, press = state.press;
    svg.replaceChildren();
    svg.setAttribute('viewBox', '0 0 ' + METER.width + ' ' + METER.height);
    const way = m.ball && m.ball.press ? m.ball.press : null;
    const pressed = Boolean(way) && press !== null && press !== undefined && Number.isFinite(Number(press));
    const amount = pressed ? clamp(Number(press), 0, GAUGE_STEPS) : 0, firm = pressed && m.force === 'firm';
    svg.setAttribute('data-force', pressed ? m.force : '');
    svg.setAttribute('data-amount', n(amount));
    svg.setAttribute('data-press', pressed ? way : '');
    const y = function (steps) { return METER.mid - steps * METER.step; };
    const x0 = METER.x, w = METER.bar;
    el(svg, 'rect', { x: x0, y: y(GAUGE_STEPS), width: w, height: 2 * GAUGE_STEPS * METER.step, rx: 3, fill: '#ffffff', stroke: C.toolEdge, 'stroke-width': 1.4, 'data-part': 'press-meter-track' });
    [1, -1].forEach(function (k) {
      const a = y(k * GAUGE_STEPS), b = y(k * c.BALL_PRESS.firm);
      el(svg, 'rect', { x: x0, y: n(Math.min(a, b)), width: w, height: n(Math.abs(a - b)), fill: C.blocked, 'fill-opacity': .2, 'data-part': 'press-meter-zone' });
    });
    if (amount > 0) {
      const k = way === 'up' ? 1 : -1, a = y(0), b = y(k * amount);
      el(svg, 'rect', { x: x0 + 2.5, y: n(Math.min(a, b)), width: w - 5, height: n(Math.abs(a - b)), rx: 1.5, fill: firm ? C.blocked : C.tool, 'data-part': 'press-meter-fill' });
    }
    line(svg, x0 - 4, METER.mid, x0 + w + 4, METER.mid, { stroke: C.text, 'stroke-width': 1.6, 'data-part': 'press-meter-zero' });
    [1, -1].forEach(function (k) {
      [['press-meter-light', c.BALL_PRESS.light, C.toolEdge, 1.2, 0], ['press-meter-firm', c.BALL_PRESS.firm, C.blocked, 2.2, 3]].forEach(function (mark) {
        line(svg, x0 - mark[4], n(y(k * mark[1])), x0 + w + mark[4], n(y(k * mark[1])), { stroke: mark[2], 'stroke-width': mark[3], 'data-part': mark[0] });
      });
    });
  }

  // The wafer at the tip of the pick, seen from the front, with the pick
  // and the tension wrench. With tension the plug turns a little, and the
  // slot of each wafer is turned off straight by its offset: the end of the
  // pinched wafer touches the side of its groove, and the ends of a wafer
  // that stays rest on the inner surface of the housing beside the grooves.
  // These small turns are drawn as large as the model values (much larger
  // than in a real lock). A box at the lower right shows that place
  // enlarged.
  // state.turn: how far the plug is turned (degrees, plus is clockwise).
  function renderToolFront(svg, state) {
    const c = core(), m = state.model, en = state.lang === 'en';
    // The ball pick: the wafer nearest to the ball.
    const i = m.raking && m.ball ? m.ball.nearest : m.contact.selected, wafer = m.wafers[i];
    const angle = Number(state.turn) || 0;
    const cx = FACE.cx, cy = FACE.cy, s = FACE.s;
    const FX = function (x) { return cx + x * s; };
    const FY = function (y) { return cy - y * s; };
    reset(svg, 500, 440,
      en ? 'Wafer ' + (i + 1) + ' and the tools, seen from the front' : (i + 1) + '番の板と道具を正面から見た図',
      en ? 'With tension the plug turns a little. The end of the pinched wafer touches the side of its groove; the ends of a wafer that is set rest on the ledges of the housing (the offset and the turn are drawn enlarged).' : 'テンションをかけると、内筒がわずかに回ります。挟まれた板の端は溝の側面に当たり、段差に乗った板の端は外筒の内面（溝の横の段差）に乗ります（図では、ずれと回りを大げさに描いています）。');
    const tight = Boolean(state.tight);
    const labelSize = tight ? 24 : 23;
    const labelWidth = function (content) { return content.length * labelSize * (en ? .56 : 1); };
    if (tight) svg.setAttribute('viewBox', '0 4 500 400');
    text(svg, 20, 32, (en ? 'Wafer ' + (i + 1) + ' · ' : (i + 1) + '番の板　') + Math.round(Math.abs(angle)) + '°', { 'font-size': labelSize, 'font-weight': 700, 'data-part': 'tool-front-heading' });
    const dir = m.direction === 'ccw' ? -1 : 1;
    // Which way the plug is turned: a small arrow after the heading.
    if (m.tension) {
      const hx = 20 + labelWidth((en ? 'Wafer ' + (i + 1) + ' · ' : (i + 1) + '番の板　') + Math.round(Math.abs(angle)) + '°') + 26, hy = 22, hr = 12;
      const a0 = dir > 0 ? -150 : -30, a1 = dir > 0 ? 60 : -240;
      const pt = function (a) { return [n(hx + hr * Math.cos(a * Math.PI / 180)), n(hy + hr * Math.sin(a * Math.PI / 180))]; };
      const p0 = pt(a0), p1 = pt(a1);
      el(svg, 'path', { d: 'M ' + p0[0] + ' ' + p0[1] + ' A ' + hr + ' ' + hr + ' 0 1 ' + (dir > 0 ? 1 : 0) + ' ' + p1[0] + ' ' + p1[1], fill: 'none', stroke: C.wrench, 'stroke-width': 3, 'data-part': 'turn-arrow' });
      const t = (a1 + dir * 90) * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t);
      el(svg, 'polygon', { points: [[p1[0] + ux * 7, p1[1] + uy * 7], [p1[0] - uy * 5, p1[1] + ux * 5], [p1[0] + uy * 5, p1[1] - ux * 5]].map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '), fill: C.wrench, 'data-part': 'turn-arrow-head' });
    }
    // Everything that the enlarged box shows again.
    const sceneId = 'tool-scene-' + (++titleSequence);
    const scene = el(svg, 'g', { id: sceneId, 'data-part': 'tool-scene' });
    const moving = faceBase(scene, angle, false);
    // Without tension the slot is drawn straight (turned off straight, it
    // looked as if the plug had turned at 0°). With tension, the slot is
    // turned by its offset (TOOL_OFFSETS, slight differences in making), on
    // top of the turn of the plug: the end of the wafer then moves sideways
    // at the rim by travel + offset (in the turning direction), as in core.
    // A pinched wafer's end touches the side of its groove (TOOL_GAP), a
    // wafer that stays has gone past it and rests on the housing, and one
    // that is not pinched yet stays inside its groove. The values are the
    // model's, already far larger than in a real lock; the heading keeps the
    // turn of the plug as it is.
    const tilt = m.tension ? wafer.offset / c.R * 180 / Math.PI : 0;
    // The double-sided tension wrench (its end split in two), turning with
    // the plug, drawn solid in its own color (it can be switched off): its
    // two short legs hook on the upper and the lower end of the keyway, run
    // out of the keyway and meet in one point, like ">" (clockwise; "<"
    // counterclockwise), and the handle goes out level from that point
    // (FRONT_WRENCH: where the legs meet and how far the handle goes, clear
    // of the labels and of the enlarged box).
    const kw = c.KEYWAY, leg = 1.3;
    const legRect = function (k) { return { x: FX(-kw.halfWidth), y: n(FY(k > 0 ? kw.halfHeight : -kw.halfHeight + leg)), width: n(2 * kw.halfWidth * s), height: n(leg * s) }; };
    // "Show wrench" (state.showWrench, on unless false): off, the legs and
    // the handle are left out of this view (the side view keeps them).
    const showWrench = m.tension && state.showWrench !== false;
    svg.setAttribute('data-wrench', showWrench ? 'shown' : m.tension ? 'hidden' : '');
    // The handle goes out on the side that a finger pushes down to turn the
    // plug: to the right for clockwise, to the left for counterclockwise.
    const hand = m.direction === 'ccw' ? -1 : 1;
    const drawn = waferFront(moving, wafer, FX, FY, s, tilt);
    el(moving, 'path', { d: keywayPath(FX, FY), fill: 'none', stroke: C.muted, 'stroke-width': 1.4, 'stroke-dasharray': '4 3', 'data-part': 'keyway-outline' });
    if (showWrench) {
      const W = FRONT_WRENCH, g = el(moving, 'g', { 'data-part': 'tension-wrench-front', 'data-handle': hand > 0 ? 'right' : 'left' });
      [1, -1].forEach(function (k) { el(g, 'rect', Object.assign({ fill: C.wrench, 'data-part': 'wrench-leg' }, legRect(k))); });
      const foot = kw.halfHeight - leg / 2, apex = [FX(hand * W.apex), FY(0)];
      el(g, 'path', { d: 'M ' + FX(hand * kw.halfWidth) + ' ' + n(FY(foot)) + ' L ' + apex[0] + ' ' + apex[1] + ' L ' + FX(hand * kw.halfWidth) + ' ' + n(FY(-foot)), fill: 'none', stroke: C.wrench, 'stroke-width': W.width, 'stroke-linejoin': 'round', 'stroke-linecap': 'butt', 'data-part': 'wrench-arm', 'data-apex-x': apex[0], 'data-apex-y': apex[1] });
      el(g, 'path', { d: 'M ' + apex[0] + ' ' + apex[1] + ' L ' + FX(hand * W.handle) + ' ' + apex[1], fill: 'none', stroke: C.wrench, 'stroke-width': W.width, 'stroke-linecap': 'round', 'data-part': 'wrench-handle-front' });
    }
    const total = angle + tilt;
    const turned = function (x, y, a) {
      const r = (a === undefined ? angle : a) * Math.PI / 180, dx = x * s, dy = -y * s;
      return [n(cx + dx * Math.cos(r) - dy * Math.sin(r)), n(cy + dx * Math.sin(r) + dy * Math.cos(r))];
    };

    // The pick at this wafer: its hook stands in the window, from the shaft
    // (seen end on) to the tip; the tip or the back of the shaft is on the
    // edge it pushes.
    let shaft = null;
    if (m.contact.inserted === 1 && m.contact.at !== null) {
      const up = m.contact.facing === 'up', p = m.tool === 'half-diamond' ? halfDiamondPose(m.contact) : pickPose(m.contact, 1.2), tip = p.tip;
      shaft = m.tool === 'half-diamond' ? (p.tip + p.back) / 2 : p.shaft;
      const pick = el(moving, 'g', { 'data-part': 'pick-front', 'data-tool': m.tool, 'data-hook': up ? 'up' : 'down', 'data-push': m.contact.part });
      // The hook: a thin bar up to the tip, on the round end of the shaft.
      // The half diamond is a flat blade: seen end on, the triangle and the
      // shaft are one thin upright bar, from its flat back (on the edge the
      // back pushes) to the peak.
      if (m.tool === 'half-diamond') {
        const back = p.back;
        el(pick, 'rect', { x: FX(-.55), y: n(FY(Math.max(tip, back))), width: n(1.1 * s), height: n(Math.abs(tip - back) * s), rx: 1.5, fill: C.tool, stroke: C.toolEdge, 'stroke-width': 1.5, 'data-part': 'pick-front-tip' });
      } else {
        el(pick, 'rect', { x: FX(-.55), y: n(FY(Math.max(tip, shaft))), width: n(1.1 * s), height: n(HOOK * s), rx: 3, fill: C.tool, 'data-part': 'pick-front-tip' });
        el(pick, 'circle', { cx: FX(0), cy: n(FY(shaft)), r: n(1.2 * s), fill: C.tool, stroke: C.toolEdge, 'stroke-width': 1.5 });
      }
    } else if (m.raking && m.ball && m.ball.under) {
      // The ball (or the diamond) in the window, seen end on (the shaft
      // behind it), as large as in the side view: pressed, its outline is on
      // the edge it presses.
      const r = core().BALL_R, big = TIP_R / 8, press = m.ball.press;
      shaft = m.ball.height + (m.tool === 'half-diamond' || !press ? 0 : press === 'up' ? r - big : big - r);
      const pick = el(moving, 'g', { 'data-part': 'pick-front', 'data-tool': m.tool, 'data-push': m.ball.press || '' });
      // The diamond is a flat blade: seen end on, a thin upright bar from its
      // lower corner to its upper corner, as high as the ball.
      if (m.tool === 'diamond') el(pick, 'rect', { x: FX(-.55), y: n(FY(shaft + big)), width: n(1.1 * s), height: n(2 * big * s), rx: 1.5, fill: C.tool, stroke: C.toolEdge, 'stroke-width': 1.5, 'data-part': 'pick-front-tip' });
      else if (m.tool === 'half-diamond') {
        // Raking with the half diamond: the same thin upright bar as in one
        // window, from its peak (on the edge it presses) back to its flat back.
        const down = m.contact.facing === 'down', peak = shaft + (down ? -r : r), back = peak + (down ? 1 : -1) * HD_DEPTH / 8;
        el(pick, 'rect', { x: FX(-.55), y: n(FY(Math.max(peak, back))), width: n(1.1 * s), height: n(Math.abs(peak - back) * s), rx: 1.5, fill: C.tool, stroke: C.toolEdge, 'stroke-width': 1.5, 'data-part': 'pick-front-tip' });
      } else el(pick, 'circle', { cx: FX(0), cy: n(FY(shaft)), r: n(big * s), fill: C.tool, stroke: C.toolEdge, 'stroke-width': 1.5, 'data-part': 'pick-front-tip' });
    }
    // Where the ends of this wafer are now (top +1, bottom -1), and which way
    // the rim of the plug moves there.
    const lead = function (end) { return end > 0 ? dir : -dir; };
    const gh = grooveHalf();
    const pinched = Boolean(state.hint) && m.tension && wafer.binding && !wafer.overset;
    if (pinched) {
      const end = wafer.groove === 'down' ? -1 : 1, k = lead(end), wx = k * gh, wy = end * (c.R + Math.max(.6, Math.abs(wafer.out) / 2));
      el(svg, 'polygon', { points: [[wx + k * 2.4, wy + .9], [wx + k * 2.4, wy - .9], [wx + k * .5, wy]].map(function (p) { return FX(p[0]) + ',' + n(FY(p[1])); }).join(' '), fill: C.blocked, 'data-part': 'binding-mark' });
    }
    const setMarks = [];
    if (wafer.set && m.tension) {
      // Both ends rest on the inner surface of the housing at their leading
      // corners.
      [1, -1].forEach(function (end) {
        const p = turned(lead(end) * WAFER_HALF, end * Math.sqrt(c.R * c.R - WAFER_HALF * WAFER_HALF), total);
        setMarks.push(p);
      });
    }
    if (wafer.overset) {
      const end = wafer.groove === 'down' ? -1 : 1;
      crossBadge(svg, FX(lead(end) * (gh + 2.2)), FY(end * (c.R + 1.6)), 11, 'overset-mark');
    }
    [c.R, -c.R].forEach(function (h, k) {
      line(svg, FX(-7), FY(h), FX(7), FY(h), { stroke: C.shear, 'stroke-width': 3, 'stroke-dasharray': '3 4', 'stroke-linecap': 'round', 'data-part': k ? 'shear-mark-lower' : 'shear-mark-upper' });
    });

    // The enlarged box: the end of this wafer that matters now (the one in a
    // groove, or the spring side once it stays), at the side of the groove
    // the rim moves toward.
    // Marked in the main drawing only, so the box shows the corner itself.
    setMarks.forEach(function (p) { el(svg, 'circle', { cx: p[0], cy: p[1], r: 4, fill: C.good, stroke: '#ffffff', 'stroke-width': 1.2, 'data-part': 'set-mark' }); });
    // The box is centered where the side of that groove meets the inner
    // surface of the housing: the corner of the wafer is either still in the
    // groove or already past its side, resting on that surface.
    // Once "Turn the plug" turns it, nothing is left there: no box.
    const zoomed = !(Math.abs(Number(state.angle) || 0) > 0);
    const end = wafer.groove === 'down' ? -1 : wafer.groove === 'up' ? 1 : wafer.side === 'up' ? 1 : -1;
    // A wafer pinched (or pulled in too far) with tension has its corner up
    // in the groove, against its side: the box is centered at the height of
    // that corner, so the touch shows in it.
    const ye = Math.sqrt(c.R * c.R - WAFER_HALF * WAFER_HALF), rimY = Math.sqrt(c.R * c.R - gh * gh);
    const cornerY = (wafer.side === 'up' ? wafer.out : -wafer.out) + end * ye;
    const atCorner = m.tension && !wafer.set && (wafer.overset || wafer.binding) && Math.abs(cornerY) > rimY;
    const fx = FX(lead(end) * gh), fy = FY(atCorner ? cornerY : end * rimY);
    const box = { x: 352, y: 292, w: 144, h: 110 }, zoom = 4;
    if (zoomed) {
      el(svg, 'circle', { cx: fx, cy: fy, r: n(box.h / zoom / 2), fill: 'none', stroke: C.muted, 'stroke-width': 1.4, 'stroke-dasharray': '4 3', 'data-part': 'zoom-mark' });
      line(svg, fx, fy + (fy < box.y ? box.h / zoom / 2 : 0), box.x + box.w / 2, fy < box.y ? box.y : box.y + box.h / 2, { stroke: C.muted, 'stroke-width': 1.2, 'stroke-dasharray': '4 3' });
      el(svg, 'rect', { x: box.x, y: box.y, width: box.w, height: box.h, rx: 6, fill: C.housing, stroke: C.stroke, 'stroke-width': 1.4, 'data-part': 'zoom-box' });
      const clipId = 'zoom-clip-' + (++titleSequence);
      el(el(el(svg, 'defs', {}), 'clipPath', { id: clipId }), 'rect', { x: box.x + 1, y: box.y + 1, width: box.w - 2, height: box.h - 2, rx: 5 });
      el(el(svg, 'g', { 'clip-path': 'url(#' + clipId + ')' }), 'use', { href: '#' + sceneId, transform: 'translate(' + n(box.x + box.w / 2) + ' ' + n(box.y + box.h / 2) + ') scale(' + zoom + ') translate(' + n(-fx) + ' ' + n(-fy) + ')', 'data-part': 'zoom-view' });
      const zoomName = en ? 'Zoom' : '拡大';
      text(svg, box.x + box.w, box.y - 6, zoomName, { 'font-size': 20, 'text-anchor': 'end', fill: C.muted, 'data-part': 'zoom-title' });
    }

    // Where the end of this wafer is, sideways at the rim (in the turning
    // direction): how far it has moved, and how far it can move in its groove.
    const shift = m.tension ? (dir > 0 ? 1 : -1) * (angle + tilt) * Math.PI / 180 * c.R : 0;
    svg.setAttribute('data-end-shift', n(shift));
    svg.setAttribute('data-gap', String(c.TOOL_GAP));
    svg.setAttribute('data-wafer-state', wafer.set ? 'set' : wafer.overset ? 'overset' : m.tension && wafer.binding ? 'pinched' : 'free');
    svg.setAttribute('data-lead-x', n(fx));
    svg.setAttribute('data-lead-y', n(fy));
    // With tension the turn is drawn larger than it is: say so in one line.
    if (m.tension) text(svg, 16, tight ? 398 : 430, en ? 'The turn is drawn enlarged.' : '回りは大げさに描いています。', { 'font-size': 20, fill: C.muted, 'data-part': 'tool-front-enlarged' });
    // Labels: as in the front view of the key tab, with the pick and the wrench.
    const tag = function (x, y, lines, part, fill) {
      lines.forEach(function (content, k) { text(svg, x, y + k * Math.round(labelSize * 1.2), content, { 'font-size': labelSize, fill: fill || C.text, 'data-part': part }); });
    };
    const shearLines = en ? ['shear line'] : ['シアライン'];
    tag(16, 64, [en ? 'Upper' : '上の'].concat(shearLines), 'label-shear-upper', C.shear);
    tag(16, 334, [en ? 'Lower' : '下の'].concat(shearLines), 'label-shear-lower', C.shear);
    const shearEnd = 20 + labelWidth(shearLines[0]) + 6;
    line(svg, shearEnd, 84, FX(-7.5), FY(c.R), { stroke: C.shear, 'stroke-width': 1.4 });
    line(svg, shearEnd, 346, FX(-7.5), FY(-c.R), { stroke: C.shear, 'stroke-width': 1.4 });
    const right = 398;
    const leader = function (y, to, stroke) { line(svg, right - 6, y - 8, to[0], to[1], { stroke: stroke || C.stroke, 'stroke-width': 1.4 }); };
    const flip = wafer.side === 'down' ? -1 : 1;
    tag(right, 100, [en ? 'Groove' : '溝'], 'label-groove');
    leader(100, [FX(4), FY(c.R + 2.5)]);
    tag(right, 154, [en ? 'Housing' : '外筒'], 'label-housing');
    leader(154, [FX(13.5), FY(7)]);
    tag(right, 208, [en ? 'Spring' : 'ばね'], 'label-spring');
    leader(208, turned(6.8 * flip, (drawn.seat + drawn.ledge) / 2 * flip, total));
    tag(right, 262, [en ? 'Plug' : '内筒'], 'label-plug');
    leader(262, turned(9.6, -5.5));
    tag(16, 208, [en ? 'Wafer' : '板'], 'label-wafer');
    const waferPoint = turned(-4 * flip, wafer.center + 7 * flip, total);
    line(svg, 22 + labelWidth(en ? 'Wafer' : '板'), 200, waferPoint[0], waferPoint[1], { stroke: drawn.edge, 'stroke-width': 1.4 });
    if (shaft !== null) {
      tag(16, 270, [en ? 'Pick' : 'ピック'], 'label-pick', C.toolEdge);
      const p = turned(-1, shaft);
      line(svg, 22 + labelWidth(en ? 'Pick' : 'ピック'), 262, p[0], p[1], { stroke: C.toolEdge, 'stroke-width': 1.4 });
    }
    // The switch "Show wrench", at the right of the heading row, only with
    // tension and only when asked for (state.wrenchSwitch: the tab, not the
    // drawings of "Learn"). One switch in the drawing (role switch, Space or
    // Enter), clear of the labels on the right and of the enlarged box.
    if (m.tension && state.wrenchSwitch) {
      const on = showWrench, W = WRENCH_SWITCH;
      const toggle = el(svg, 'g', { role: 'switch', tabindex: 0, 'aria-checked': String(on), 'aria-label': en ? 'Show wrench' : 'レンチを表示', class: 'pin-select-target wrench-toggle', 'data-part': 'wrench-toggle' });
      el(toggle, 'rect', { x: W.x, y: W.y, width: W.w, height: W.h, rx: 6, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'wrench-toggle-hit' });
      const tx = W.x + W.w - 6 - W.track;
      text(toggle, tx - 8, W.y + W.h / 2 + 7, en ? 'Show wrench' : 'レンチを表示', { 'font-size': 20, 'font-weight': 700, 'text-anchor': 'end', fill: C.text, 'aria-hidden': 'true', 'data-part': 'wrench-toggle-label' });
      el(toggle, 'rect', { x: tx, y: W.y + (W.h - 24) / 2, width: W.track, height: 24, rx: 12, fill: on ? '#096963' : '#ffffff', stroke: on ? '#096963' : '#5b6f76', 'stroke-width': 2, 'data-part': 'wrench-toggle-track' });
      el(toggle, 'circle', { cx: on ? tx + W.track - 12 : tx + 12, cy: W.y + W.h / 2, r: 8, fill: on ? '#ffffff' : '#5b6f76', 'data-part': 'wrench-toggle-knob' });
    }
  }
  // The switch "Show wrench" in the front view: its box (the hit area) and
  // the width of its track, in the units of the drawing.
  const WRENCH_SWITCH = Object.freeze({ x: 306, y: 6, w: 190, h: 48, track: 44 });

  // "Learn": the five wafers of layout A side by side, seen from the front,
  // each slot tilted by its offset made OFFSET_TILT times larger (degrees per
  // unit), with its spring on its own side. Under each: the offset and the
  // order in which it is pinched when turned clockwise.
  const OFFSET_TILT = 14;
  function renderOffsets(svg, lang) {
    const c = core(), en = lang === 'en';
    reset(svg, 500, 310,
      en ? 'The offsets of the five wafers, enlarged' : '5枚の板のずれを大きくした図',
      en ? 'Each wafer tilts by a different amount and way. Wafer 3, off furthest clockwise, is pinched first.' : '板ごとに傾きの向きと大きさが違います。時計回りにいちばんずれた3番が、最初に挟まれます。');
    const offsets = c.TOOL_OFFSETS.a, order = c.bindingOrder('cw', 'a');
    const fill = hatch(svg, 'offset-hatch-' + (++titleSequence));
    const H = 44, R = 34, half = 9, cy = 128;
    const ordinal = ['1st', '2nd', '3rd', '4th', '5th'];
    offsets.forEach(function (offset, i) {
      const cx = 50 + i * 100, up = c.SIDES[i] === 'up', k = up ? 1 : -1;
      const first = order[0] === i;
      text(svg, cx, 34, en ? 'Wafer ' + (i + 1) : (i + 1) + '番', { 'font-size': 22, 'text-anchor': 'middle', 'font-weight': 700 });
      el(svg, 'circle', { cx: cx, cy: cy, r: H, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
      [[cy - H + 2, cy - R + 4], [cy + R - 4, cy + H - 2]].forEach(function (span) {
        el(svg, 'rect', { x: cx - half, y: span[0], width: 2 * half, height: span[1] - span[0], fill: fill, stroke: C.hatch, 'stroke-width': 1 });
      });
      el(svg, 'circle', { cx: cx, cy: cy, r: R, fill: C.plug, stroke: C.stroke, 'stroke-width': 2 });
      const g = el(svg, 'g', { transform: 'rotate(' + n(offset * OFFSET_TILT) + ' ' + cx + ' ' + cy + ')', 'data-part': 'offset-wafer', 'data-tilt': n(offset * OFFSET_TILT) });
      const shift = up ? -6 : 6;
      el(g, 'rect', { x: cx - 7, y: cy - R + shift, width: 14, height: 2 * R, rx: 2, fill: up ? C.up : C.down, stroke: up ? C.upEdge : C.downEdge, 'stroke-width': 1.4 });
      el(g, 'rect', { x: cx - 4, y: cy + shift - 7, width: 8, height: 14, fill: C.plug });
      spring(g, cx + k * 13, cy - 10, cy + 12, 3);
      text(svg, cx, 210, (offset > 0 ? '+' : offset < 0 ? '−' : '') + Math.abs(offset), { 'font-size': 22, 'text-anchor': 'middle' });
      const rank = order.indexOf(i);
      text(svg, cx, 242, en ? ordinal[rank] : (rank + 1) + '番目', { 'font-size': 22, 'text-anchor': 'middle', 'font-weight': first ? 700 : 400, fill: first ? C.blocked : C.text, 'data-part': 'offset-order' });
    });
    text(svg, 16, 276, en ? 'Number: offset (clockwise is +)' : '数：板のずれ（時計回りが＋）', { 'font-size': 20, fill: C.muted });
    text(svg, 16, 302, en ? 'Order: pinched in turn, turning clockwise' : '順：時計回りに回すと挟まれる順', { 'font-size': 20, fill: C.muted });
  }
  // "Learn": two tension wrenches seen from the side, in a double-sided
  // lock. Above, an L-shaped one that lies along the bottom of the keyway,
  // blocking that side (the wafers there cannot be moved with a pick);
  // below, a double-sided one whose two short
  // legs rest on the upper and lower ends of the keyway entrance (its handle
  // comes toward you, shown by the round mark at the joint).
  function renderWrenches(svg, lang) {
    const c = core(), en = lang === 'en';
    reset(svg, 500, 330,
      en ? 'An L-shaped and a double-sided tension wrench, seen from the side' : 'ピンテンションとダブルサイドテンションを横から見た図',
      en ? 'Above, an L-shaped wrench blocks the lower side of the keyway and gets in the way of moving the wafers there. Below, the short legs of a double-sided tension wrench stay at the entrance.' : '上は、ピンテンションが鍵穴の下側をふさぎ、下側の板を動かすのを邪魔する図。下は、ダブルサイドテンションの短い脚が鍵穴の入口にかかる図。');
    const panel = function (y0, kind) {
      const yc = y0 + 98, face = 150;
      text(svg, 16, y0 + 26, kind === 'L' ? (en ? 'L-shaped: blocks one side' : 'ピンテンション：片側をふさぐ') : (en ? 'Double-sided: legs at the entrance' : 'ダブルサイド：短い脚は入口だけ'), { 'font-size': 21, 'font-weight': 700 });
      el(svg, 'rect', { x: face, y: y0 + 46, width: 340, height: 104, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
      el(svg, 'rect', { x: face, y: yc - 16, width: 340, height: 32, fill: C.chamber, stroke: C.stroke, 'stroke-width': 1 });
      [200, 260, 320, 380, 440].forEach(function (x, i) {
        const up = c.SIDES[i] === 'up';
        [[y0 + 50, yc - 13], [yc + 13, y0 + 146]].forEach(function (span) {
          el(svg, 'rect', { x: x - 7, y: span[0], width: 14, height: span[1] - span[0], fill: up ? C.up : C.down, stroke: up ? C.upEdge : C.downEdge, 'stroke-width': 1.2 });
        });
      });
      line(svg, face, y0 + 46, face, y0 + 150, { 'stroke-width': 3 });
      const draw = function (points, part) {
        [[C.wrenchCase, 11], [C.wrench, 6]].forEach(function (p) {
          el(svg, 'polyline', { points: points.map(function (q) { return q[0] + ',' + q[1]; }).join(' '), fill: 'none', stroke: p[0], 'stroke-width': p[1], 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-part': part });
        });
      };
      if (kind === 'L') {
        draw([[80, y0 + 146], [80, yc + 10], [292, yc + 10]], 'wrench-l');
        [200, 260].forEach(function (x) { crossBadge(svg, x + 20, yc + 30, 10, 'wrench-hit'); });
      } else {
        draw([[164, yc - 11], [118, yc]], 'wrench-two-upper');
        draw([[164, yc + 11], [118, yc]], 'wrench-two-lower');
        el(svg, 'circle', { cx: 118, cy: yc, r: 8, fill: C.wrench, stroke: '#ffffff', 'stroke-width': 2, 'data-part': 'wrench-joint' });
      }
    };
    panel(4, 'L');
    panel(168, 'two');
  }
  // "Learn": small drawings of tips and wafer ends that the tabs do not use.
  //  serrated: the end of an ordinary wafer and of a serrated one (small
  //            saw teeth on its sides) in the groove of the housing; the
  //            teeth catch on the edge of the groove.
  //  snowman:  a double ball (snowman) tip: two balls in a row, touching the
  //            edges of two windows at once.
  //  snake:    a snake rake: a tip shaped in large and small waves.
  function renderPickFigure(svg, name, lang) {
    const en = lang === 'en';
    if (name === 'serrated') {
      reset(svg, 500, 300,
        en ? 'The end of an ordinary wafer and of a serrated wafer' : 'ふつうの板の端と、ギザギザのある板の端',
        en ? 'Left, an ordinary wafer with smooth sides in the groove. Right, a serrated wafer: small saw teeth on its sides catch on the edge of the groove.' : '左は、側面がなめらかなふつうの板の端が溝に入った図。右は、側面に細かいギザギザのある板の端で、ギザギザが溝の縁に引っかかる。');
      [[20, false], [262, true]].forEach(function (p) {
        const x0 = p[0], serrated = p[1], cx = x0 + 109, half = 30, gap = 8, top = 92, ledge = 150, bottom = 262;
        text(svg, x0, 36, serrated ? (en ? 'Serrated wafer' : 'ギザギザのある板') : (en ? 'Ordinary wafer' : 'ふつうの板'), { 'font-size': 21, 'font-weight': 700 });
        // The housing with its groove, and the plug below the ledge.
        el(svg, 'rect', { x: x0, y: 60, width: 218, height: ledge - 60, fill: C.housing, stroke: C.stroke, 'stroke-width': 1.5 });
        el(svg, 'rect', { x: cx - half - gap, y: 72, width: 2 * (half + gap), height: ledge - 72, fill: C.chamber, stroke: C.stroke, 'stroke-width': 1.5, 'data-part': 'figure-groove' });
        el(svg, 'rect', { x: x0, y: ledge, width: 218, height: bottom - ledge, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.5 });
        // The end of the wafer: smooth sides, or saw teeth on both sides.
        let d = 'M ' + (cx - half) + ' ' + bottom + ' L ' + (cx - half) + ' ' + top + ' L ' + (cx + half) + ' ' + top;
        if (serrated) {
          let right = ' L ' + (cx + half) + ' ' + (top + 8), left = '';
          for (let y = top + 8; y + 12 <= bottom - 10; y += 12) {
            right += ' L ' + (cx + half + 7) + ' ' + (y + 6) + ' L ' + (cx + half) + ' ' + (y + 12);
          }
          d = 'M ' + (cx - half) + ' ' + bottom + ' L ' + (cx - half) + ' ' + (bottom - 10);
          for (let y = bottom - 10; y - 12 >= top + 8; y -= 12) {
            left += ' L ' + (cx - half - 7) + ' ' + (y - 6) + ' L ' + (cx - half) + ' ' + (y - 12);
          }
          d += left + ' L ' + (cx - half) + ' ' + top + ' L ' + (cx + half) + ' ' + top + right;
        }
        d += ' L ' + (cx + half) + ' ' + bottom + ' Z';
        el(svg, 'path', { d: d, fill: C.up, stroke: C.upEdge, 'stroke-width': 2, 'stroke-linejoin': 'miter', 'data-part': serrated ? 'wafer-serrated' : 'wafer-smooth' });
        if (serrated) {
          // Where a tooth catches on the edge of the groove.
          el(svg, 'circle', { cx: cx + half + gap, cy: ledge, r: 9, fill: 'none', stroke: C.blocked, 'stroke-width': 3, 'data-part': 'tooth-catch' });
          text(svg, x0 + 218, 290, en ? 'A tooth catches' : '歯が縁に引っかかる', { 'font-size': 20, fill: C.blocked, 'text-anchor': 'end', 'font-weight': 700 });
        } else text(svg, x0, 290, en ? 'Slides past the edge' : '縁をすっと越える', { 'font-size': 20, fill: C.muted });
      });
      return;
    }
    if (name === 'pin') {
      // One place of a pin tumbler lock, cut across: the spring and the
      // driver pin in the housing, the key pin in the plug, and the break
      // between the two pins on the shear line (as with the right key).
      reset(svg, 500, 280,
        en ? 'One place of a pin tumbler lock, cut across' : 'ピンタンブラー錠の1か所の断面',
        en ? 'A spring and a driver pin in the housing, a key pin in the plug. With the right key, the break between the two pins is on the shear line.' : '外筒の中にばねと上ピン、内筒の中に下ピンがある。合う鍵では、2本のピンの切れ目がシアラインにそろう。');
      const cx = 170, shear = 132;
      el(svg, 'rect', { x: 40, y: 20, width: 260, height: shear - 20, fill: C.housing, stroke: C.stroke, 'stroke-width': 1.5, 'data-part': 'pin-housing' });
      el(svg, 'rect', { x: 40, y: shear, width: 260, height: 110, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.5, 'data-part': 'pin-plug' });
      el(svg, 'rect', { x: cx - 16, y: 30, width: 32, height: 200, fill: C.chamber, stroke: C.stroke, 'stroke-width': 1, 'data-part': 'pin-hole' });
      spring(svg, cx, 34, 74, 22);
      el(svg, 'rect', { x: cx - 13, y: 76, width: 26, height: shear - 76, rx: 3, fill: C.up, stroke: C.upEdge, 'stroke-width': 1.5, 'data-part': 'driver-pin' });
      el(svg, 'path', { d: 'M ' + (cx - 13) + ' ' + shear + ' L ' + (cx + 13) + ' ' + shear + ' L ' + (cx + 13) + ' 214 L ' + cx + ' 228 L ' + (cx - 13) + ' 214 Z', fill: C.down, stroke: C.downEdge, 'stroke-width': 1.5, 'data-part': 'key-pin' });
      line(svg, 30, shear, 320, shear, { stroke: C.shear, 'stroke-width': 3, 'stroke-dasharray': '7 5', 'data-part': 'pin-shear' });
      const label = function (y, words, tx, color) { text(svg, tx || 336, y, words, { 'font-size': 21, fill: color || C.text }); };
      label(60, en ? 'Spring' : 'ばね'); line(svg, 330, 54, cx + 18, 54, { 'stroke-width': 1.2 });
      label(108, en ? 'Driver pin' : '上ピン'); line(svg, 330, 102, cx + 15, 102, { 'stroke-width': 1.2 });
      label(shear + 7, en ? 'Shear line' : 'シアライン', 336, C.shear);
      label(196, en ? 'Key pin' : '下ピン'); line(svg, 330, 190, cx + 15, 190, { 'stroke-width': 1.2 });
      text(svg, 48, 44, en ? 'Housing' : '外筒', { 'font-size': 20, fill: C.muted });
      text(svg, 48, 266, en ? 'Plug' : '内筒', { 'font-size': 20, fill: C.muted });
      text(svg, 336, 160, en ? '(the break between the pins)' : '（ピンの切れ目）', { 'font-size': 18, fill: C.shear });
      return;
    }
    if (name === 'snowman') {
      reset(svg, 500, 230,
        en ? 'The tip of a double ball (snowman) pick' : 'ダブルボール（スノーマン）の先',
        en ? 'Two balls in a row at the tip of the pick. Each ball touches the lower edge of the window of one wafer, so two wafers are touched at once.' : 'ピックの先にボールが2つ連なっている。ボールがそれぞれ1枚の板の窓の下の縁に当たり、2枚に一度に当たる。');
      text(svg, 16, 34, en ? 'Double ball (snowman)' : 'ダブルボール（スノーマン）', { 'font-size': 21, 'font-weight': 700 });
      // Two wafers, their windows above the balls.
      [330, 412].forEach(function (x, i) {
        el(svg, 'rect', { x: x - 14, y: 60, width: 28, height: 150, fill: i ? C.down : C.up, stroke: i ? C.downEdge : C.upEdge, 'stroke-width': 1.5, 'data-part': 'figure-wafer' });
        el(svg, 'rect', { x: x - 8, y: 76, width: 16, height: 66, fill: C.chamber, stroke: C.stroke, 'stroke-width': 1 });
      });
      el(svg, 'path', { d: 'M 20 158 L 300 158', stroke: C.tool, 'stroke-width': 9, 'stroke-linecap': 'round', fill: 'none' });
      [330, 412].forEach(function (x) { el(svg, 'circle', { cx: x, cy: 158, r: 26, fill: C.tool, stroke: C.toolEdge, 'stroke-width': 2, 'data-part': 'snowman-ball' }); });
      el(svg, 'path', { d: 'M 356 158 L 386 158', stroke: C.tool, 'stroke-width': 12, fill: 'none' });
      text(svg, 16, 218, en ? 'Touches two wafers at once' : '2枚の板に一度に当たる', { 'font-size': 20, fill: C.muted });
      return;
    }
    // snake
    reset(svg, 500, 230,
      en ? 'The tip of a snake rake' : 'レークピック（スネークピック）の先',
      en ? 'The tip of the pick is shaped in large and small waves, like a snake seen from above.' : 'ピックの先が大小の波形になっていて、上から見ると蛇のように見える。');
    text(svg, 16, 34, en ? 'Snake rake' : 'レークピック（スネークピック）', { 'font-size': 21, 'font-weight': 700 });
    // The wafers behind it, at their spacing (the pitch), pale.
    [240, 300, 360, 420].forEach(function (x, i) {
      el(svg, 'rect', { x: x - 10, y: 52, width: 20, height: 140, fill: i % 2 ? C.down : C.up, 'fill-opacity': .35, stroke: i % 2 ? C.downEdge : C.upEdge, 'stroke-width': 1, 'data-part': 'figure-wafer' });
      el(svg, 'rect', { x: x - 6, y: 84, width: 12, height: 72, fill: C.chamber, stroke: C.stroke, 'stroke-width': 1 });
    });
    let wave = 'M 20 120 L 210 120';
    [[18, 40], [34, 44], [22, 40], [34, 44], [14, 36]].forEach(function (w, i) {
      const x = 210 + [0, 40, 84, 124, 168][i], dir = i % 2 ? 1 : -1;
      wave += ' Q ' + (x + w[1] / 2) + ' ' + (120 + dir * w[0] * 2) + ' ' + (x + w[1]) + ' 120';
    });
    el(svg, 'path', { d: wave, fill: 'none', stroke: C.tool, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-part': 'snake-tip' });
    text(svg, 16, 214, en ? 'Large and small waves at the tip' : '先が大小の波形', { 'font-size': 20, fill: C.muted });
  }
  // A drawing on a card of "Learn": the drawings of the other tabs, made
  // static (no control in them, one name for the whole picture), and the
  // two drawings made for this tab.
  function staticFigure(svg, label) {
    svg.setAttribute('role', 'img');
    svg.removeAttribute('aria-labelledby');
    if (label) svg.setAttribute('aria-label', label);
    Array.from(svg.querySelectorAll('*')).forEach(function (node) {
      ['role', 'tabindex', 'aria-label', 'aria-pressed', 'aria-disabled', 'aria-orientation', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'data-key-drag', 'data-tool-drag', 'data-wafer-select', 'data-tool-wafer'].forEach(function (name) { node.removeAttribute(name); });
      const cls = node.getAttribute('class');
      if (cls && /target/.test(cls)) node.removeAttribute('class');
    });
    svg.setAttribute('data-figure', 'static');
  }
  function renderLearning(svg, name, lang) {
    const c = core(), label = svg.getAttribute('aria-label');
    const tool = function (actions, options) {
      let s = c.createToolState(Object.assign({ tension: true }, options));
      actions.forEach(function (a) { s = c.updateTool(s, a); });
      return c.sampleTool(s);
    };
    const turn = function (m) { return (m.direction === 'ccw' ? -1 : 1) * Math.abs(m.turn); };
    const front = function (m, hint) { renderToolFront(svg, { model: m, lang: lang, hint: hint, turn: turn(m), angle: 0 }); };
    const side = function (m) { renderToolSide(svg, { model: m, lang: lang, hint: false, angle: 0, turn: turn(m), tool: m.tool, crop: true, tall: false, tight: false, press: null }); };
    const into = function (out) { return { type: 'contact', selected: 2, inserted: 1, out: out, edge: 'align' }; };
    const key = { key: c.CORRECT, angle: 0, selected: 2, lang: lang, keyInteractive: false, crop: true, markSelected: false };
    if (name === 'parts') renderFront(svg, { key: c.CORRECT, insertion: 0, angle: 0, selected: 2, lang: lang });
    else if (name === 'sides') renderSide(svg, Object.assign({}, key, { insertion: 0 }));
    else if (name === 'open') renderSide(svg, Object.assign({}, key, { insertion: 1, showBlockers: true }));
    else if (name === 'wrong') renderFront(svg, { key: [3, 5, 1, 4, 3], insertion: 1, angle: 0, selected: 2, lang: lang, showBlockers: true });
    else if (name === 'keyway') renderKeyway(svg, { key: c.CORRECT, insertion: 0, angle: 0, lang: lang });
    else if (name === 'pinched') front(tool([]), true);
    else if (name === 'offsets') renderOffsets(svg, lang);
    else if (name === 'set') front(tool([into(0)]), false);
    else if (name === 'overset') front(tool([into(-2)]), false);
    else if (name === 'hook') side(tool([into(null)]));
    else if (name === 'rake') side(tool([{ type: 'ball', at: 128, press: null }, { type: 'ball', at: 128, press: 'down', force: 'light' }, { type: 'ball', at: 64 }], { tool: 'ball' }));
    else if (name === 'wrenches') renderWrenches(svg, lang);
    else if (name === 'serrated' || name === 'snowman' || name === 'snake' || name === 'pin') renderPickFigure(svg, name, lang);
    else if (name === 'count') renderCount(svg, { count: c.countKeyDiffers({ faces: 'double', orientation: 'fixed', keyType: 'reversible', steps: 5, wafers: 5 }), lang: lang, columns: 3 });
    else if (name === 'blade') renderBlade(svg, { result: c.narrowestBlade({ keyType: 'reversible', steps: 5 }), lang: lang });
    else throw new RangeError('Unknown drawing for a card: ' + name);
    staticFigure(svg, label);
  }

  root.WaferDiagrams = Object.freeze({ renderSide: renderSide, renderFront: renderFront, renderKey: renderKey, renderKeyway: renderKeyway, renderCount: renderCount, renderBlade: renderBlade, renderToolSide: renderToolSide, renderToolFront: renderToolFront, renderPressMeter: renderPressMeter, renderLearning: renderLearning, PICK_SHAFT: PICK_SHAFT, TIP_R: TIP_R, HD_DEPTH: HD_DEPTH, LEARNING_FIGURES: Object.freeze(['parts', 'sides', 'open', 'wrong', 'keyway', 'pinched', 'offsets', 'set', 'overset', 'hook', 'rake', 'wrenches', 'serrated', 'snowman', 'snake', 'pin', 'count', 'blade']), PICK_SHAPES: PICK_SHAPES, HOOK: HOOK });
}(typeof globalThis === 'object' ? globalThis : this));
