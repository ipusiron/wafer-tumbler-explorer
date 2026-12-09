'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// app.js reads elements by id without null checks, so an id that is missing
// from the template stops the whole page. This runs the real script against
// a stand-in document, records every id it asks for, and compares that list
// with the ids in the markup it produced.
function standIn(extra) {
  const target = function () {};
  const node = new Proxy(target, {
    get(_, key) {
      if (extra && key in extra) return extra[key];
      if (key === Symbol.toPrimitive) return () => '';
      if (key === Symbol.iterator) return undefined;
      return node;
    },
    set(_, key, value) { if (extra && key in extra) extra[key] = value; return true; },
    apply() { return node; },
    construct() { return node; }
  });
  return node;
}

function boot(lang, options = {}) {
  const requested = new Set();
  const listeners = new Map();
  const saved = {};
  let markup = '';
  const element = id => {
    const own = {
      addEventListener(type, handler) { listeners.set(id + ':' + type, handler); },
      contains() { return false; },
      get innerHTML() { return id === 'app' ? markup : ''; },
      set innerHTML(value) { if (id === 'app') markup = String(value); },
      textContent: '', dataset: {}, hidden: false, disabled: false,
      // What setRich() draws: strings, spans that do not break, and <wbr>.
      parts: [], replaceChildren(...nodes) { own.parts = nodes; }
    };
    return standIn(own);
  };
  const elements = new Map();
  const document = standIn({
    getElementById(id) {
      requested.add(id);
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    createElement(tag) { return { tag, className: '', textContent: '' }; },
    addEventListener() {},
    hidden: false
  });
  const context = {
    document, URLSearchParams,
    location: { search: '?lang=' + lang },
    localStorage: { getItem() { return null; }, setItem(key, value) { saved[key] = value; } },
    // With reduce, movements jump straight to where they end.
    matchMedia(query) { return { matches: Boolean(options.reduce) && query.includes('reduced-motion'), addEventListener() {} }; },
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {}, setTimeout() { return 0; },
    addEventListener() {}, scrollTo() {}, scrollBy() {}, scrollY: 0, innerHeight: 700, DOMPoint: standIn()
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['core.js', 'content.js']) vm.runInContext(read(name), context, { filename: name });
  // Drawing is not under test here; the diagram functions only need to exist.
  const drawn = [];
  context.WaferDiagrams = { renderSide(svg, state) { drawn.push(state); }, renderFront() {}, renderKeyway() {}, renderKey() {} };
  vm.runInContext(read('app.js'), context, { filename: 'app.js' });
  return { requested, listeners, elements, saved, markup: () => markup, drawn };
}

const idsIn = markup => [...markup.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
const click = (page, id) => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
const text = (page, id) => page.elements.get(id).textContent;
const insert = page => page.listeners.get('insertion:input')({ target: { value: '1000' } });
const keyPanel = markup => markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));

for (const lang of ['ja', 'en']) {
  test('every element id used by app.js exists in the ' + lang + ' template', () => {
    const page = boot(lang, { reduce: true });
    for (const tab of ['tool', 'compare', 'learn', 'quiz', 'key']) page.listeners.get('tab-' + tab + ':click')();
    for (const id of ['key-A', 'key-action', 'key-action', 'key-B', 'key-action', 'turn-action', 'turn-action', 'reset', 'help-open', 'theme', 'view-front', 'view-side', 'kind-reversible', 'kind-split']) {
      const handler = page.listeners.get(id + ':click');
      assert.equal(typeof handler, 'function', id + ' has no click handler');
      handler({ target: { closest() { return null; } } });
    }
    const ids = idsIn(page.markup());
    assert.ok(ids.length > 30, 'the template was not captured');
    const known = new Set(ids);
    const missing = [...page.requested].filter(id => id !== 'app' && !known.has(id));
    assert.deepEqual(missing, []);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  });

  test('the key tab keeps to ten controls in ' + lang, () => {
    const key = keyPanel(boot(lang).markup());
    // Controls inside <details> are folded away: a fold counts once when it
    // holds controls. The legend fold holds only text and is not counted.
    const controls = /<(button|input|select)\b/;
    // A radio group is one stop for the Tab key and counts once.
    const shown = key.replace(/<details[\s\S]*?<\/details>/g, match => controls.test(match.slice(match.indexOf('</summary>'))) ? match.slice(match.indexOf('<summary'), match.indexOf('</summary>')) : '')
      .replace(/<div\b[^>]*role="radiogroup"[^>]*>[\s\S]*?<\/div>/g, '<button>');
    // Keys A, B, C, the view switch (side, front, keyway), the two buttons, two folds = 8; the
    // diagram adds the key to drag and the row of numbered circles = 10.
    const count = (shown.match(/<(button|input|select|summary)\b/g) || []).length + 2;
    assert.equal(count, 10);
    // The legend fold is there too, without controls.
    assert.match(key, /<details id="key-legend"><summary>/);
  });

  test('the four other tabs are there, each with one line saying it is coming soon, in ' + lang, () => {
    const markup = boot(lang).markup();
    for (const id of ['tool', 'compare', 'learn', 'quiz']) {
      const panel = markup.slice(markup.indexOf('<section id="panel-' + id + '"'), markup.indexOf('</section>', markup.indexOf('<section id="panel-' + id + '"')));
      assert.match(panel, lang === 'ja' ? /<p class="pending">このタブは準備中です。<\/p>/ : /<p class="pending">This tab is coming soon.<\/p>/, id);
      assert.doesNotMatch(panel, /<(button|input|select|svg)\b/, id);
    }
    assert.equal((markup.match(/role="tab"/g) || []).length, 5);
  });
}

test('nothing about pins is left on the page, except the one comparison under the keyway view', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const note = markup.match(/<p id="keyway-note"[^>]*>([^<]*)<\/p>/)[1];
    assert.match(note, lang === 'ja' ? /ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。/ : /In a pin tumbler lock, you see only the round tips of pins, and only above\./);
    assert.doesNotMatch(markup.replace(note, ''), lang === 'ja' ? /ピン|ピック|テンション|バンプ/ : /\bpins?\b|pick|tension|bump/i);
  }
  assert.doesNotMatch(read('app.js') + read('diagrams.js') + read('content.js') + read('index.html'), /PinCore|PinDiagrams|PinContent|pin-tumbler/);
});

test('two views (side, front); the front view shows the wafer or the keyway with its own switch; the note tells how to recognize the lock', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang, { reduce: true });
    const markup = page.markup();
    assert.match(markup, lang === 'ja' ? /<div id="view-switch" class="view-switch" role="radiogroup" aria-label="図の向き"><button[^>]*id="view-side"[^>]*>横から<\/button><button[^>]*id="view-front"[^>]*>正面から<\/button><\/div>/ : /id="view-front"[^>]*>Front<\/button><\/div>/);
    assert.doesNotMatch(markup, /id="view-keyway"/);
    // The switch looks like the hint switch of Day133: a label, a track, and the two sides.
    assert.match(markup, lang === 'ja' ? /<label id="look-row" class="toggle-switch look-switch" for="front-look"><span class="look-name">正面からの見た目<\/span><span class="look-side">板<\/span><input type="checkbox" role="switch" id="front-look"[^>]*><span class="switch-track" aria-hidden="true"><\/span><span class="look-side">鍵穴<\/span><\/label>/ : /<span class="look-name">Front view shows<\/span><span class="look-side">Wafer<\/span>/);
    assert.match(markup, lang === 'ja' ? /鍵穴をのぞいて、奥に板の端が見えれば、ディスクタンブラー錠です。上と下の両方に見えれば、両面のディスクタンブラー錠です。橙の板（2・4番）は下へ押されているので、窓の上の縁が鍵穴の上側に見えます。/ : /The orange wafers \(2 and 4\) are pushed down, so the upper edge of their windows shows at the top of the keyway\./);
    const note = page.elements.get('keyway-note'), stage = page.elements.get('stage'), look = page.elements.get('look-row');
    assert.equal(note.hidden, true);
    // Below 1024px the look switch is there only with the front view.
    assert.equal(look.hidden, true);
    click(page, 'view-front');
    assert.equal(look.hidden, false);
    page.listeners.get('front-look:change')({ target: { checked: true } });
    assert.deepEqual([stage.dataset.view, stage.dataset.look, note.hidden], ['front', 'keyway', false]);
    assert.equal(page.elements.get('aha-text').textContent, lang === 'ja' ? '鍵穴をのぞくと、上と下の両方に板の端が見えます。' : 'Look into the keyway: the ends of wafers show both above and below.');
    // The keyway stays on screen while the key goes in, turns, and comes back.
    insert(page);
    click(page, 'turn-action');
    assert.deepEqual([stage.dataset.view, stage.dataset.look, page.elements.get('panel-key').dataset.angle], ['front', 'keyway', 90]);
    click(page, 'turn-action');
    assert.equal(stage.dataset.view, 'front');
    page.listeners.get('front-look:change')({ target: { checked: false } });
    assert.deepEqual([stage.dataset.look, note.hidden], ['wafer', true]);
    click(page, 'view-side');
    assert.deepEqual([stage.dataset.view, look.hidden], ['side', true]);
  }
  // The heading of the keyway drawing reads as one of the views from the front.
  assert.match(read('diagrams.js'), /'Front \(keyway\) · ' : '正面から（鍵穴）　'/);
});

test('two kinds of key: reversible (the default) and cut on one edge per wafer; upside down only the reversible key opens', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang, { reduce: true });
    const panel = page.elements.get('panel-key');
    assert.match(page.markup(), lang === 'ja' ? /<button[^>]*id="kind-reversible" aria-checked="true"[^>]*>リバーシブルの鍵（裏返しても使える）<\/button><button[^>]*id="kind-split" aria-checked="false"[^>]*>片側ずつ刻んだ鍵<\/button>/ : /id="kind-reversible" aria-checked="true"[^>]*>Reversible key \(works either way up\)</);
    assert.match(page.markup(), lang === 'ja' ? /<span class="toggle-label">裏返して差す<\/span>/ : /Insert it upside down/);
    assert.equal(panel.dataset.keyType, 'reversible');
    // At first: the reversible key, so the number boxes name both edges.
    assert.equal(text(page, 'edge-name-0'), lang === 'ja' ? '（上下の縁）' : '(both edges)');
    click(page, 'kind-split');
    assert.equal(panel.dataset.keyType, 'split');
    const flip = on => page.listeners.get('key-flip:change')({ target: { checked: on } });
    // Cut on one edge per wafer, upside down: does not open, and the text says which ends are in which groove.
    flip(true);
    assert.equal(panel.dataset.insertion, 0);
    insert(page);
    assert.equal(panel.dataset.aligned, 0);
    assert.equal(page.elements.get('turn-action').dataset.locked, true);
    assert.equal(text(page, 'reason'), lang === 'ja'
      ? '鍵を裏返して差しています。この鍵は片側ずつ刻んであるので、板には刻んでいない縁が当たります。1・3・5番の板の端は下の溝、2・4番の板の端は上の溝に出ているので、内筒は回りません。'
      : 'The key is in upside down. It is cut on one edge per wafer, so each wafer now rests on an uncut edge. The ends of wafers 1, 3, and 5 are in the lower groove, and the ends of wafers 2 and 4 are in the upper groove, so the plug cannot turn.');
    assert.equal(page.elements.get('aha-text').textContent, lang === 'ja' ? '片側ずつ刻んだ鍵は、決まった向きでしか使えません。' : 'A key cut on one edge per wafer works only one way up.');
    assert.equal(text(page, 'key-result-B'), lang === 'ja' ? '裏返しでは合わない' : 'Not upside down');
    // Reversible, upside down: opens and turns.
    click(page, 'kind-reversible');
    assert.deepEqual([panel.dataset.keyType, panel.dataset.flipped, panel.dataset.insertion], ['reversible', true, 0]);
    insert(page);
    assert.equal(panel.dataset.aligned, 5);
    assert.equal(page.elements.get('aha-text').textContent, lang === 'ja' ? 'リバーシブルの鍵は、上と下の縁に同じ鍵山があるので、裏返しても開きます。' : 'A reversible key has the same cuts on both edges, so it opens either way up.');
    click(page, 'turn-action');
    assert.equal(panel.dataset.angle, 90);
    click(page, 'turn-action');
    // Keys A and C still differ at cut 3, either way up.
    for (const [name, out] of [['A', '3番が低い'], ['C', '3番が高い']]) {
      click(page, 'key-' + name); insert(page);
      assert.equal(panel.dataset.aligned, 4);
      if (lang === 'ja') assert.equal(text(page, 'key-result-' + name), out);
    }
    // The edges named in "Make your own key" follow the kind.
    assert.equal(text(page, 'edge-name-0'), lang === 'ja' ? '（上下の縁）' : '(both edges)');
    click(page, 'kind-split');
    assert.equal(text(page, 'edge-name-0'), lang === 'ja' ? '（下の縁）' : '(lower edge)');
    assert.equal(text(page, 'edge-name-1'), lang === 'ja' ? '（上の縁）' : '(upper edge)');
  }
  // None of this is saved.
  assert.doesNotMatch(read('app.js'), /save\('(keyType|flipped|look)'\)/);
});

test('the title and the first mention of the wafer', () => {
  const ja = boot('ja').markup(), en = boot('en').markup();
  assert.match(ja, /<h1>Wafer Tumbler Explorer<\/h1><p class="subtitle">鍵と板の動きでわかる<wbr>ディスクタンブラー錠の<wbr>仕組み<\/p>/);
  assert.match(en, /<h1>Wafer Tumbler Explorer<\/h1><p class="subtitle">How a key moves the wafers in a lock<\/p>/);
  // The first time the part is named, its other name is given.
  assert.ok(keyPanel(ja).indexOf('板（ディスク）') >= 0);
  assert.ok(keyPanel(ja).indexOf('板（ディスク）') <= keyPanel(ja).indexOf('板'));
  assert.match(read('index.html'), /<title>Wafer Tumbler Explorer — 鍵と板の動きでわかるディスクタンブラー錠の仕組み<\/title>/);
});

test('only the matching key all the way in lets the plug turn, and the screen says why not', () => {
  const page = boot('ja');
  const turn = page.elements.get('turn-action');
  for (const name of ['A', 'B', 'C']) assert.equal(text(page, 'key-result-' + name).replace(/​/g, ''), 'まだ試していません');
  assert.equal(text(page, 'alignment'), 'そろった板：0/5枚');
  assert.equal(text(page, 'reason'), '鍵がないとき、5枚の板はばねに押されて、端が外筒の溝に入っています。1・3・5番は上の溝、2・4番は下の溝です。この板の端がかんぬき（扉が開かないように通す横棒）の役目をして、内筒は回りません。');
  assert.equal(page.elements.get('aha-text').textContent, '鍵は板を押し出すのではありません。5枚の板を内筒の中へ引き込む道具です。');
  assert.equal(turn.dataset.locked, true);
  assert.match(page.markup(), /<button type="button" id="turn-action" aria-describedby="key-why">/);
  assert.equal(text(page, 'key-why'), '鍵を奥まで入れると回せます。');
  insert(page);
  assert.equal(text(page, 'alignment'), 'そろった板：5/5枚');
  assert.equal(text(page, 'reason'), '5枚とも、板の両端が内筒の中に収まりました。外筒の溝に入っている板がなくなったので、内筒を回せます。');
  assert.equal(page.elements.get('aha-text').textContent, '板の長さは内筒の太さと同じです。だから、ぴったり収まる位置は1つだけです。');
  assert.equal(turn.dataset.locked, false);
  assert.equal(text(page, 'key-why'), '');
  assert.equal(text(page, 'key-action'), '鍵を抜く');
  assert.equal(text(page, 'key-result-B'), '合う鍵');
  for (const [name, result, reason, aha] of [
    ['A', '3番が低い', '3番の鍵山が低く、板を引き込みきれません。板の上の端が上の溝に残っているので、ほかの4枚がそろっていても、内筒は回りません。', '3番の板は、あと1段引き込むとそろいます。'],
    ['C', '3番が高い', '3番の鍵山が高く、板を引き込みすぎています。板の下の端が下の溝に出ているので、ほかの4枚がそろっていても、内筒は回りません。', '引き込みすぎても、反対側の溝が板を止めます。']
  ]) {
    click(page, 'key-' + name);
    assert.equal(page.elements.get('panel-key').dataset.insertion, 0);
    insert(page);
    assert.equal(text(page, 'alignment'), 'そろった板：4/5枚');
    assert.equal(text(page, 'reason'), reason);
    assert.equal(page.elements.get('aha-text').textContent, aha);
    assert.equal(turn.dataset.locked, true);
    assert.equal(text(page, 'key-why'), '板がそろっていないので回せません。');
    assert.equal(text(page, 'key-result-' + name), result);
    // Pressing the button anyway leaves the plug where it is.
    click(page, 'turn-action');
    assert.equal(page.elements.get('panel-key').dataset.angle, 0);
  }
});

test('key B turns the plug 90°, the key cannot come out until it is turned back, and then it can', () => {
  const page = boot('ja', { reduce: true });
  insert(page);
  click(page, 'turn-action');
  const panel = page.elements.get('panel-key');
  assert.equal(panel.dataset.angle, 90);
  assert.equal(text(page, 'alignment'), '開きました');
  assert.equal(text(page, 'reason'), '内筒が回りました（この模型では90°まで回ります）。外筒と溝は動きません。実物では、内筒の奥の部品が動いて、扉や引き出しを止めている爪が外れます。');
  assert.equal(page.elements.get('aha-text').textContent, 'いまは鍵を抜けません。板の両端の外が外筒の壁になり、板が上下に動けないからです。');
  assert.equal(page.elements.get('key-action').disabled, true);
  assert.equal(text(page, 'turn-action'), '元に戻す');
  click(page, 'key-action');
  assert.equal(panel.dataset.insertion, 1);
  click(page, 'turn-action');
  assert.equal(panel.dataset.angle, 0);
  assert.equal(text(page, 'reason'), '元の位置に戻りました。鍵を抜けます。');
  assert.equal(page.elements.get('aha-text').textContent, '次は鍵Aと鍵Cを試してください。どの板が内筒を止めるでしょうか。');
  assert.equal(page.elements.get('key-action').disabled, false);
  click(page, 'key-action');
  assert.equal(panel.dataset.insertion, 0);
});

test('partway in, the status says which edge each wafer rests on', () => {
  const page = boot('ja');
  page.listeners.get('insertion:input')({ target: { value: '500' } });
  assert.equal(text(page, 'reason'), '鍵の鍵山に沿って、板が上下しています。');
  assert.equal(page.elements.get('aha-text').textContent, '上に出る板は鍵の下の縁に、下に出る板は鍵の上の縁に当たります。');
});

test('a key made by hand: the status names every wafer that does not fit', () => {
  const page = boot('ja');
  const cut = (i, value) => page.listeners.get('cut-' + i + ':change')({ target: { value: String(value) } });
  cut(0, 1); cut(1, 1);
  insert(page);
  assert.equal(text(page, 'alignment'), 'そろった板：3/5枚');
  assert.equal(text(page, 'reason'), '1番と2番の鍵山が低く、板の端がばね側の溝に残っています。ほかの3枚がそろっていても、内筒は回りません。');
  cut(1, 5); cut(0, 5);
  insert(page);
  assert.equal(text(page, 'reason'), '1番の鍵山が高く、板を引き込みすぎています。板の下の端が下の溝に出ているので、ほかの4枚がそろっていても、内筒は回りません。');
  cut(3, 1);
  insert(page);
  assert.equal(text(page, 'reason'), '4番の鍵山が低く、板の端がばね側の溝に残っています。1番の鍵山は高く、板の端が反対側の溝に出ています。');
  assert.equal(page.elements.get('aha-text').textContent, '鍵山が低くても高くても、板の端が溝に出て内筒を止めます。');
  // The number boxes say which edge each cut is on.
  assert.match(page.markup(), /<span>1番<\/span><span id="edge-name-0" class="edge-name"><\/span>/);
  // The reversible key (at first) has every cut on both edges.
  assert.equal(text(page, 'edge-name-0'), '（上下の縁）');
  assert.equal(text(page, 'edit-edges'), '鍵山は、上と下の両方の縁に同じ高さで刻みます。');
});

test('the English status texts read as sentences', () => {
  const page = boot('en', { reduce: true });
  assert.equal(text(page, 'alignment'), 'Wafers lined up: 0/5');
  click(page, 'key-A'); insert(page);
  assert.equal(text(page, 'reason'), 'Cut 3 is too low to pull the wafer all the way in. Its upper end is in the upper groove, so the plug cannot turn, even with the other four lined up.');
  assert.equal(text(page, 'key-result-A'), 'Low at 3');
  click(page, 'key-C'); insert(page);
  assert.equal(text(page, 'reason'), 'Cut 3 is too high and pulls the wafer in too far. Its lower end is in the lower groove, so the plug cannot turn, even with the other four lined up.');
});

test('the arrow keys move along the view switch, the keys A, B, C, and the kinds of key', () => {
  const page = boot('ja');
  const stage = page.elements.get('stage'), panel = page.elements.get('panel-key');
  const key = (id, k) => page.listeners.get(id + ':keydown')({ key: k, preventDefault() {} });
  assert.equal(stage.dataset.view, 'side');
  key('view-side', 'ArrowRight');
  assert.equal(stage.dataset.view, 'front');
  key('view-front', 'ArrowRight');
  assert.equal(stage.dataset.view, 'side');
  key('view-side', 'End');
  assert.equal(stage.dataset.view, 'front');
  key('key-B', 'ArrowRight');
  assert.equal(panel.dataset.preset, 'C');
  key('key-C', 'Home');
  assert.equal(panel.dataset.preset, 'A');
  assert.match(page.markup(), /<div class="key-grid" role="radiogroup"/);
  key('kind-split', 'ArrowRight');
  assert.equal(panel.dataset.keyType, 'reversible');
});

test('only the language and the theme are saved; folds stay open across a language change', () => {
  const page = boot('ja');
  for (const id of ['key-legend', 'key-kind', 'key-slow', 'key-edit']) page.listeners.get(id + ':toggle')({ target: { open: true } });
  page.listeners.get('speed:change')({ target: { value: 'slow' } });
  click(page, 'theme');
  click(page, 'language');
  assert.deepEqual(Object.keys(page.saved).sort(), ['wafer-tumbler-lang', 'wafer-tumbler-theme']);
  for (const id of ['key-legend', 'key-kind', 'key-slow', 'key-edit']) assert.match(page.markup(), new RegExp('<details id="' + id + '" open>'), id);
});

test('the legend lists the colors of the diagrams, and the key tab uses the plain words', () => {
  const key = keyPanel(boot('ja').markup());
  const legend = key.slice(key.indexOf('<div class="legend">'), key.indexOf('</div>', key.indexOf('<div class="legend">')));
  for (const item of ['青：上に出る板（1・3・5番）', '橙：下に出る板（2・4番）', '金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）', '灰色の網掛け：外筒の溝（上と下）', '紫の点線：シアライン（内筒と外筒の境目。上と下の2本）', '灰色のばね：板を押すばね（正面の図だけに描く）', '緑の丸：内筒の中に収まった板', '赤茶の×：内筒を止めている板']) {
    assert.ok(legend.includes(item), item);
  }
  assert.match(key, /ばねは正面からの図（板）で見えます。/);
  assert.match(key, /この模型では、上に出る板（1・3・5番）と下に出る板（2・4番）を交互に並べています。/);
  assert.doesNotMatch(key, /揃|一致|境界|持ち上げ|接触面|抜去|回転を戻す|元の角度|側面図|断面|キーウェイ|参考表示|追従|過剰|ディスク錠/);
  assert.equal((key.match(/role="status"/g) || []).length, 1);
  for (const id of ['side', 'front']) assert.equal(key.split('id="' + id + '"').length, 2, id);
});

test('the page keeps a strict CSP: no style attributes or inline style elements in the template', () => {
  assert.doesNotMatch(boot('ja').markup(), /\sstyle=|<style\b|\son[a-z]+=/i);
});

test('the screenshot script only uses ids and attributes that the page still has', () => {
  const script = read('scripts/capture-screenshots.py');
  const markup = boot('ja').markup();
  const ids = new Set([...script.matchAll(/#([a-z][\w-]*)/gi)].map(match => match[1]));
  assert.ok(ids.size >= 4, 'no selectors were found in the script');
  for (const id of ids) assert.ok(markup.includes(' id="' + id + '"'), id);
  for (const [, name] of script.matchAll(/to_have_attribute\('(data-[a-z-]+)'/g)) {
    const property = name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    assert.ok(read('app.js').includes('dataset.' + property + '='), name);
  }
});

test('the help has four sections', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const help = markup.slice(markup.indexOf('<dialog id="help"'));
    const titles = [...help.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m => m[1]);
    assert.deepEqual(titles, lang === 'ja' ? ['このツールでわかること', '鍵の動かし方', '色と言葉', '扱わないこと'] : ['What this tool shows', 'Moving the key', 'Colors and words', 'What this tool leaves out']);
    assert.match(help, lang === 'ja' ? /ディスクタンブラー錠（英語ではwafer tumbler lock）は、ロッカーや机などに使われている錠前です。/ : /wafer tumbler lock/);
    assert.match(help, lang === 'ja' ? /英語のdisc tumblerは、回る円盤を使う別の錠/ : /“disc tumbler” often means a lock with rotating discs/);
  }
});
