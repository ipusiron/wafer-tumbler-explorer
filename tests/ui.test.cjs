'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
// How many cards and questions content.js has (checked in learn.test.cjs).
const N = (() => { const c = {}; c.globalThis = c; vm.createContext(c); vm.runInContext(read('content.js'), c); return c.WaferContent; })();
const N_CARDS = N.cardCount, N_QUESTIONS = N.questionCount;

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
      attributes: {}, setAttribute(name, value) { this.attributes[name] = String(value); },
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
  context.WaferDiagrams = { renderSide(svg, state) { drawn.push(state); }, renderFront() {}, renderKeyway() {}, renderKey() {}, renderCount() {}, renderBlade() {}, renderToolSide(svg, state) { drawn.push(state); }, renderToolFront() {}, renderPressMeter(svg, state) { drawn.push(Object.assign({ meter: true }, state)); } };
  vm.runInContext(read('app.js'), context, { filename: 'app.js' });
  return { requested, listeners, elements, saved, markup: () => markup, drawn };
}

const idsIn = markup => [...markup.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
const click = (page, id) => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
// No key is chosen at first. The tests that only need a key to work with take key B first.
const chooseB = page => { const panel = page.elements.get('panel-key'); if (panel && !panel.dataset.preset) click(page, 'key-B'); };
const text = (page, id) => page.elements.get(id).textContent;
const insert = page => { chooseB(page); page.listeners.get('insertion:input')({ target: { value: '1000' } }); };
const keyPanel = markup => markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));
const countPanel = markup => markup.slice(markup.indexOf('<section id="panel-count"'), markup.indexOf('<section id="panel-learn"'));
const comparePanel = markup => markup.slice(markup.indexOf('<section id="panel-compare"'), markup.indexOf('<section id="panel-count"'));
// The help is read in short pieces (line breaks within an item); the checks read it joined up.
const helpOf = markup => markup.slice(markup.indexOf('<dialog id="help"')).replace(/。<br>/g, '。').replace(/ ?<br>/g, ' ').replace(/。<\/p><p>/g, '。').replace(/([.)”])<\/p><p>/g, '$1 ');
const toolPanel = markup => markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
const learnPanel = markup => markup.slice(markup.indexOf('<section id="panel-learn"'), markup.indexOf('<section id="panel-quiz"'));
const quizPanel = markup => markup.slice(markup.indexOf('<section id="panel-quiz"'), markup.indexOf('</main>'));
// Controls inside <details> are folded away: a fold counts once when it
// holds controls; one with only text is not counted. A radio group is one
// stop for the Tab key and counts once.
const shownControls = panel => {
  const controls = /<(button|input|select)\b/;
  const shown = panel.replace(/<details[\s\S]*?<\/details>/g, match => controls.test(match.slice(match.indexOf('</summary>'))) ? match.slice(match.indexOf('<summary'), match.indexOf('</summary>')) : '')
    .replace(/<div\b[^>]*role="radiogroup"[^>]*>[\s\S]*?<\/div>/g, '<button>');
  return (shown.match(/<(button|input|select|summary)\b/g) || []).length;
};

for (const lang of ['ja', 'en']) {
  test('every element id used by app.js exists in the ' + lang + ' template', () => {
    const page = boot(lang, { reduce: true });
    for (const tab of ['tool', 'compare', 'count', 'learn', 'quiz']) page.listeners.get('tab-' + tab + ':click')();
    page.listeners.get('tab-count:click')();
    for (const id of ['count-faces-single', 'count-faces-double', 'count-orientation-free', 'count-keyType-split', 'count-keyType-reversible', 'count-orientation-fixed']) {
      const handler = page.listeners.get(id + ':click');
      assert.equal(typeof handler, 'function', id + ' has no click handler');
      handler({ target: { closest() { return null; } } });
    }
    page.listeners.get('tab-compare:click')();
    for (const id of ['change-kind-split', 'change-number-0', 'change-flip', 'change-lower', 'change-higher', 'change-original', 'change-kind-reversible']) {
      const handler = page.listeners.get(id + ':click');
      assert.equal(typeof handler, 'function', id + ' has no click handler');
      handler({ target: { closest() { return null; } } });
    }
    page.listeners.get('tab-key:click')();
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

  test('Learn and Quiz are built: the cards and the questions, no tab left coming soon, in ' + lang, () => {
    const markup = boot(lang).markup();
    assert.doesNotMatch(markup, /class="pending"|準備中|coming soon/);
    const learn = learnPanel(markup), quiz = quizPanel(markup);
    assert.equal((learn.match(/<article class="card theory-card"/g) || []).length, N_CARDS);
    assert.equal((quiz.match(/<fieldset class="quiz-item"/g) || []).length, N_QUESTIONS);
    // Learn has no control but its links; Quiz has three choices for each question and one button to start over.
    assert.doesNotMatch(learn, /<(button|input|select)\b/);
    assert.equal((quiz.match(/<button\b/g) || []).length, N_QUESTIONS * 3 + 1);
    assert.equal((markup.match(/role="tab"/g) || []).length, 6);
  });
}

test('Quiz: solved choices are unavailable and reset clears all previous announcements', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang);
    click(page, 'tab-quiz');
    click(page, 'quiz-opt-0-0');
    const disabled = j => page.elements.get('quiz-opt-0-' + j).attributes['aria-disabled'];
    assert.deepEqual([0, 1, 2].map(disabled), ['true', 'true', 'true']);
    // The stand-in document does not parse the feedback paragraphs.
    for (const q of [0, 1]) {
      if (q) click(page, 'quiz-opt-1-0');
      page.elements.get('quiz-feedback-' + q).textContent = 'previous feedback';
    }
    click(page, 'quiz-reset');
    for (const q of [0, 1]) assert.equal(text(page, 'quiz-feedback-' + q), '');
    assert.deepEqual([0, 1, 2].map(disabled), ['false', 'false', 'false']);
    click(page, 'quiz-opt-0-1');
    assert.equal(page.elements.get('quiz-q-0').dataset.result, 'wrong');
  }
});

test('Quiz: a wrong answer leads to its card, the card leads back, and the score counts the first tries', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang);
    const ev = { preventDefault() {}, target: { closest() { return null; } } };
    click(page, 'tab-quiz');
    assert.equal(page.elements.get('panel-quiz').hidden, false);
    // Question 1: the right answer is the first choice; choose the second first.
    page.listeners.get('quiz-opt-0-1:click')(ev);
    assert.equal(page.elements.get('quiz-q-0').dataset.result, 'wrong');
    assert.equal(text(page, 'quiz-mark-0-1'), '×');
    assert.equal(page.elements.get('quiz-opt-0-1').dataset.mark, 'wrong');
    // "Read card 01": the Learn tab, the card, and the way back named.
    page.listeners.get('quiz-review-0:click')(ev);
    assert.deepEqual([page.elements.get('panel-learn').hidden, page.elements.get('panel-quiz').hidden], [false, true]);
    assert.equal(page.elements.get('theory-back-01').hidden, false);
    assert.equal(text(page, 'theory-back-01'), lang === 'ja' ? '問1に戻る' : 'Back to question 1');
    const link = (cls, href) => ({ classList: { contains: c => c === cls }, getAttribute: () => href, closest: () => null });
    page.listeners.get('panel-learn:click')({ preventDefault() {}, target: { closest: () => link('quiz-back', '#panel-quiz') } });
    assert.deepEqual([page.elements.get('panel-learn').hidden, page.elements.get('panel-quiz').hidden], [true, false]);
    assert.equal(page.elements.get('theory-back-01').hidden, true);
    // The right answer now: solved, but not on the first try.
    page.listeners.get('quiz-opt-0-0:click')(ev);
    assert.equal(page.elements.get('quiz-q-0').dataset.result, 'right');
    // A check inside the circle (not an empty ring) in both languages.
    assert.equal(text(page, 'quiz-mark-0-0'), '✓');
    assert.equal(text(page, 'quiz-score'), lang === 'ja' ? `正解した問題：1/${N_QUESTIONS}問` : `Solved: 1 of ${N_QUESTIONS}`);
    // Every other question right on the first try.
    const answers = page.markup().match(/<fieldset class="quiz-item"/g).length;
    const g = {}; g.globalThis = g;
    vm.runInNewContext(read('content.js'), g);
    const correct = Array.from(g.WaferContent.quiz(lang), a => a.correct);
    for (let q = 1; q < answers; q++) page.listeners.get(`quiz-opt-${q}-${correct[q]}:click`)(ev);
    assert.equal(text(page, 'quiz-score'), lang === 'ja' ? `1回目の答えで正解：${N_QUESTIONS}問中${N_QUESTIONS - 1}問` : `Right on the first try: ${N_QUESTIONS - 1} of ${N_QUESTIONS}`);
    // Start over.
    page.listeners.get('quiz-reset:click')(ev);
    assert.equal(text(page, 'quiz-score'), lang === 'ja' ? `正解した問題：0/${N_QUESTIONS}問` : `Solved: 0 of ${N_QUESTIONS}`);
    // The guide on Learn goes to the quiz.
    click(page, 'tab-learn');
    page.listeners.get('panel-learn:click')({ preventDefault() {}, target: { closest: () => link('quiz-jump', '#panel-quiz') } });
    assert.equal(page.elements.get('panel-quiz').hidden, false);
  }
});

test('six tabs: "Compare keys" third and "Count key differs" fourth, with short names', () => {
  const ja = boot('ja').markup(), en = boot('en').markup();
  assert.match(ja, /<button role="tab" id="tab-compare"[^>]*aria-label="鍵を比べる"><span class="tab-long" aria-hidden="true">鍵を<wbr>比べる<\/span><span class="tab-short" aria-hidden="true">比べる<\/span><\/button>/);
  assert.match(ja, /<button role="tab" id="tab-count"[^>]*aria-label="鍵違いを数える"><span class="tab-long" aria-hidden="true">鍵違いを<wbr>数える<\/span><span class="tab-short" aria-hidden="true">数える<\/span><\/button>/);
  assert.match(en, /id="tab-compare"[^>]*aria-label="Compare keys"><span class="tab-long" aria-hidden="true">Compare keys<\/span><span class="tab-short" aria-hidden="true">Compare<\/span>/);
  assert.match(en, /id="tab-count"[^>]*aria-label="Count key differs"><span class="tab-long" aria-hidden="true">Count key&nbsp;differs<\/span><span class="tab-short" aria-hidden="true">Count<\/span>/);
  const order = [...ja.matchAll(/role="tab" id="tab-(\w+)"/g)].map(m => m[1]);
  assert.deepEqual(order, ['key', 'tool', 'compare', 'count', 'learn', 'quiz']);
  assert.deepEqual([...ja.matchAll(/<span class="tab-short" aria-hidden="true">([^<]+)<\/span>/g)].map(m => m[1]), ['鍵', '道具', '比べる', '数える', '座学', '問題']);
  assert.deepEqual([...en.matchAll(/<span class="tab-short" aria-hidden="true">([^<]+)<\/span>/g)].map(m => m[1]), ['Key', 'Tools', 'Compare', 'Count', 'Learn', 'Quiz']);
});

for (const lang of ['ja', 'en']) {
  test('the compare and count tabs keep to ten controls in ' + lang, () => {
    const markup = boot(lang).markup();
    // Kind of key, wafer to change, upside down, lower, higher, back to the
    // original lock = 6. The legend holds only text.
    assert.equal(shownControls(comparePanel(markup)), 6);
    // Lock, up or down, kind of key, steps, wafers = 5.
    assert.equal(shownControls(countPanel(markup)), 5);
  });
}

test('the count: the choices change the number and the status says why', () => {
  const page = boot('ja');
  click(page, 'tab-count');
  const panel = page.elements.get('panel-count');
  // At first: double-sided, up and down taking turns, a reversible key, 5 steps, 5 wafers.
  assert.deepEqual([panel.dataset.faces, panel.dataset.orientation, panel.dataset.keyType, panel.dataset.steps, panel.dataset.wafers, panel.dataset.total], ['double', 'fixed', 'reversible', 5, 5, 3125]);
  assert.equal(text(page, 'count-title'), '鍵違い数：3,125通り');
  assert.equal(text(page, 'count-body'), '両面の錠前ですが、板が出る側は上・下・上・下・上と交互に決めてあります。1か所の選び方は段の5通りなので、5×5×5×5×5＝5⁵＝3,125通りです。');
  assert.equal(text(page, 'count-aha-text'), '板が出る側を「板ごとに選ぶ」にすると、逆さに入れた板の分も数えられます。');
  // The formula does not break in the middle.
  assert.deepEqual(page.elements.get('count-body').parts.filter(p => typeof p === 'object' && p.className === 'nowrap').map(p => p.textContent), ['5×5×5×5×5', '＝5⁵', '＝3,125通り']);
  click(page, 'count-orientation-free');
  assert.equal(panel.dataset.total, 3125);
  assert.equal(text(page, 'count-body'), '板が出る側は板ごとに選べますが、リバーシブルの鍵は上と下の縁に同じ鍵山を刻むので、板が上下のどちらに出ていても同じ高さで当たります。出る側の違いを鍵で区別できないため、1か所の選び方は段の5通りのままで、5×5×5×5×5＝5⁵＝3,125通りです。');
  assert.equal(text(page, 'count-aha-text'), 'この模型の数え方では、リバーシブルの鍵は、裏返しても使える便利さの代わりに、出る側を選べる分の鍵違いを手放しています。');
  click(page, 'count-keyType-split');
  assert.equal(panel.dataset.total, 100000);
  assert.equal(text(page, 'count-title'), '鍵違い数：100,000通り');
  assert.equal(text(page, 'count-body'), '板を上の溝へ出すか下の溝へ出すかを、板ごとに選んで組めます。片側ずつ刻んだ鍵は、鍵山がどちらの縁にあるかで出る側を区別できます。1か所の選び方は出る側2通り×5段＝10通りなので、10×10×10×10×10＝10⁵＝100,000通りです。');
  assert.equal(text(page, 'count-aha-text'), '段の数と枚数が同じでも、板を逆さに入れられる分だけ、鍵違い数が32倍（2×2×2×2×2：板5枚それぞれで向きが2通り）になります。');
  // Steps and wafers.
  page.listeners.get('count-steps:change')({ target: { value: '3' } });
  page.listeners.get('count-wafers:change')({ target: { value: '6' } });
  assert.equal(panel.dataset.total, 46656);
  assert.equal(text(page, 'count-body').endsWith('1か所の選び方は出る側2通り×3段＝6通りなので、6×6×6×6×6×6＝6⁶＝46,656通りです。'), true);
  // Single-sided: up or down is not a choice, and the buttons for it cannot be used.
  click(page, 'count-faces-single');
  assert.equal(panel.dataset.total, 729);
  assert.equal(page.elements.get('count-orientation-free').disabled, true);
  assert.equal(text(page, 'count-why'), '片面の錠前では、板はすべて上の溝へ出るので、板が出る側は選びません。');
  assert.equal(text(page, 'count-body'), '片面の錠前では、板はすべて上に出ます。1か所の選び方は段の3通りで、板が6枚なので、3×3×3×3×3×3＝3⁶＝729通りです。');
  click(page, 'count-orientation-fixed');
  assert.equal(panel.dataset.orientation, 'free');
  click(page, 'count-faces-double');
  assert.equal(page.elements.get('count-orientation-free').disabled, false);
  assert.equal(text(page, 'count-why'), '');
});

test('the count: the narrowest part of the blade follows the kind of key, not the steps, and adds no control', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang);
    click(page, 'tab-count');
    const panel = page.elements.get('panel-count');
    assert.equal(panel.dataset.narrow, 2);
    assert.equal(text(page, 'narrow-value'), lang === 'ja'
      ? 'リバーシブルの鍵：残る刃の幅は1＋1＝2目盛り（刃の幅11目盛りの約18%）で、基準の5.5以下なので危険です。'
      : 'Reversible key: what is left of the blade is 1 + 1 = 2 marks (about 18% of its width of 11 marks), no more than the limit of 5.5, so it is risky.');
    // The realistic count: the whole − the risky = the realistic, with the numbers now (5 steps, 5 wafers).
    assert.deepEqual([panel.dataset.risky, panel.dataset.realistic], [2882, 243]);
    assert.equal(text(page, 'narrow-count'), lang === 'ja'
      ? '危険でない高さは3・4・5の3通り→3×3×3×3×3＝243通り（現実的）。危険は3,125−243＝2,882通り。'
      : 'The heights that are not risky are 3, 4, 5 (3 ways) → 3 × 3 × 3 × 3 × 3 = 243 (realistic). Risky: 3,125 − 243 = 2,882.');
    // The formula does not break in the middle.
    assert.deepEqual(page.elements.get('narrow-value').parts.filter(p => typeof p === 'object').map(p => p.textContent), [lang === 'ja' ? '1＋1＝2目盛り' : '1 + 1 = 2']);
    // Where the 1 comes from, and that the marks are the model's.
    assert.equal(text(page, 'narrow-why'), lang === 'ja' ? '1は、いちばん深い段（高さ1）を刻んだあと、上と下の縁にそれぞれ残る幅です。目盛りはこの模型のもので、実寸ではありません。' : '1 is what is left on each of the upper and lower edges after the deepest cut (height 1). The marks are those of this model, not real sizes.');
    click(page, 'count-keyType-split');
    assert.equal(panel.dataset.narrow, 6.5);
    assert.equal(text(page, 'narrow-value'), lang === 'ja'
      ? '片側ずつ刻んだ鍵：残る刃の幅は1＋5.5＝6.5目盛り（刃の幅11目盛りの約59%）で、基準の5.5より太いので危険ではありません。'
      : 'Key cut on one edge per wafer: what is left of the blade is 1 + 5.5 = 6.5 marks (about 59% of its width of 11 marks), more than the limit of 5.5, so it is not at risk.');
    assert.deepEqual([panel.dataset.risky, panel.dataset.realistic], [0, 3125]);
    assert.equal(text(page, 'narrow-count'), lang === 'ja'
      ? '3,125（全体） − 0（危険） ＝ 3,125通り。いちばん細い所でも6.5が残るので、危険な鍵はありません。'
      : '3,125 (all) − 0 (risky) = 3,125. Even the narrowest part keeps 6.5, so no key is risky.');
    // Fewer steps use the shallow heights (6 - steps to 5): the deepest is shallower.
    page.listeners.get('count-steps:change')({ target: { value: '2' } });
    assert.deepEqual([panel.dataset.narrow, panel.dataset.total], [9.5, 32]);
    click(page, 'count-keyType-reversible');
    // Reversible, 5 wafers: total - risky = realistic for 2, 3, 4, 5 steps.
    const table = { 2: [8, 32, 0, 32], 3: [6, 243, 0, 243], 4: [4, 1024, 781, 243], 5: [2, 3125, 2882, 243] };
    for (const [steps, want] of Object.entries(table)) {
      page.listeners.get('count-steps:change')({ target: { value: steps } });
      assert.deepEqual([panel.dataset.narrow, panel.dataset.total, panel.dataset.risky, panel.dataset.realistic], want, steps);
    }
    // 3 steps: heights 3 to 5; the deepest leaves 6 (about 55%), above the limit: no risky key.
    page.listeners.get('count-steps:change')({ target: { value: '3' } });
    assert.equal(text(page, 'narrow-value'), lang === 'ja'
      ? 'リバーシブルの鍵：残る刃の幅は3＋3＝6目盛り（刃の幅11目盛りの約55%）で、基準の5.5より太いので危険ではありません。'
      : 'Reversible key: what is left of the blade is 3 + 3 = 6 marks (about 55% of its width of 11 marks), more than the limit of 5.5, so it is not at risk.');
    assert.equal(text(page, 'narrow-count'), lang === 'ja'
      ? '243（全体） − 0（危険） ＝ 243通り。いちばん深い高さ3でも残る幅が6なので、危険な鍵はありません。'
      : '243 (all) − 0 (risky) = 243. Even the deepest height, 3, leaves 6, so no key is risky.');
    // 4 steps: height 2 is risky.
    page.listeners.get('count-steps:change')({ target: { value: '4' } });
    assert.equal(text(page, 'narrow-count'), lang === 'ja'
      ? '危険でない高さは3・4・5の3通り→3×3×3×3×3＝243通り（現実的）。危険は1,024−243＝781通り。'
      : 'The heights that are not risky are 3, 4, 5 (3 ways) → 3 × 3 × 3 × 3 × 3 = 243 (realistic). Risky: 1,024 − 243 = 781.');
    // The formula does not break in the middle of a number.
    assert.deepEqual(page.elements.get('narrow-count').parts.filter(p => typeof p === 'object').map(p => p.textContent).slice(0, 2), lang === 'ja' ? ['3×3×3×3×3＝243通り', '1,024−243＝781通り'] : ['3 × 3 × 3 × 3 × 3 = 243', '1,024 − 243 = 781']);
  }
});

test('compare keys: upside down needs another key only for the key cut on one edge per wafer', () => {
  const page = boot('ja');
  click(page, 'tab-compare');
  const panel = page.elements.get('panel-compare');
  // At first nothing is changed, with a reversible key.
  assert.deepEqual([panel.dataset.keyType, panel.dataset.changeIndex, panel.dataset.flip, panel.dataset.aligned], ['reversible', 3, false, 5]);
  assert.equal(text(page, 'change-title'), 'もとの鍵でそろった板：5/5枚');
  assert.equal(text(page, 'change-body'), 'いまは、もとの錠前と同じです。上のボタンで、3番の板を逆さに入れるか、段を変えてみてください。');
  assert.equal(text(page, 'change-aha-text'), '同じ鍵で開く錠前どうしは、鍵違いとしては1通りと数えます。');
  assert.equal(page.elements.get('change-original').disabled, true);
  // A step: lowered by one.
  click(page, 'change-lower');
  assert.deepEqual([panel.dataset.window, panel.dataset.aligned], [1, 4]);
  assert.equal(text(page, 'change-body'), '3番の板の段を1段下げました。もとの鍵では3番の板がそろわないので、内筒は回りません。');
  assert.equal(page.elements.get('change-lower').disabled, true);
  assert.equal(text(page, 'change-value-after'), '上・高さ1');
  assert.equal(text(page, 'change-after-name'), '変えた錠前');
  // Another number: the earlier change goes back, and the text says so.
  click(page, 'change-number-1');
  assert.equal(text(page, 'change-body'), '3番の板は元に戻しました。変えられるのは1か所だけです。いまは、もとの錠前と同じです。上のボタンで、2番の板を逆さに入れるか、段を変えてみてください。');
  // A key cut on one edge per wafer: upside down does not open.
  click(page, 'change-kind-split');
  click(page, 'change-flip');
  assert.deepEqual([panel.dataset.keyType, panel.dataset.flip, panel.dataset.aligned], ['split', true, 4]);
  assert.equal(text(page, 'change-value-after'), '上・高さ5');
  assert.equal(text(page, 'change-body'), '2番の板を逆さに入れました。片側ずつ刻んだ鍵は、2番の鍵山を上の縁にだけ刻んであるので、逆さの板には刻んでいない縁が当たります。もとの鍵では開きません。');
  assert.equal(text(page, 'change-aha-text'), 'この錠前には、2番の鍵山を下の縁に刻んだ別の鍵が要ります。段が同じでも、出る側が違えば鍵違いになります。');
  // The same lock, a reversible key: it opens. The wafer stays upside down
  // (so the two kinds compare on one lock), and the status says so first.
  click(page, 'change-kind-reversible');
  assert.deepEqual([panel.dataset.flip, panel.dataset.aligned], [true, 5]);
  assert.equal(text(page, 'change-body'), '鍵の種類を替えました。2番の板は逆さのままです。リバーシブルの鍵は、上と下の縁に同じ鍵山があるので、逆さの板にも同じ高さで当たります。もとの鍵で開きます。');
  // Pressing the same kind again changes nothing.
  click(page, 'change-kind-reversible');
  assert.match(text(page, 'change-body'), /^鍵の種類を替えました。/);
  assert.equal(text(page, 'change-aha-text'), 'この模型のリバーシブルの鍵では、板を逆さに入れても、鍵違いは増えません。');
  // Pressed again, the wafer goes back the right way up.
  click(page, 'change-flip');
  assert.equal(panel.dataset.flip, false);
  click(page, 'change-higher');
  click(page, 'change-original');
  assert.deepEqual([panel.dataset.window, panel.dataset.aligned], [5, 5]);
  // The count tab is not changed by any of this.
  click(page, 'tab-count');
  assert.equal(page.elements.get('panel-count').dataset.total, 3125);
});

test('the guides lead from one tab to the next', () => {
  const markup = boot('ja').markup();
  assert.match(comparePanel(markup), /<p class="guide">「鍵で開ける」では、鍵山（鍵の縁のでこぼこの山）が1か所違うだけで、錠前は開きませんでした。/);
  assert.match(comparePanel(markup), /こうして組める錠前が全部で何通りあるか（鍵違い数）は、「鍵違いを数える」のタブで数えます。/);
  assert.match(countPanel(markup), /<p class="guide">「鍵を比べる」で見た「板が1か所違えば別の鍵」を、全部の組み方について数えます。/);
  // The count tab opens with the definitions, in a box with headings.
  const count = countPanel(markup);
  assert.ok(count.indexOf('<div class="define"') < count.indexOf('<p class="guide">'));
  assert.match(count, /<h3 id="define-title">鍵違いとは<\/h3>\s*<dl><dt>鍵違い<\/dt><dd>鍵山の並びが違うために、別の鍵でないと開かない錠前どうしの違い。/);
  assert.match(count, /<dt>鍵違い数<\/dt><dd>1つの作り方の錠前で組める、鍵違いの全部の数。/);
  // The three choices are explained in a fold right after their buttons
  // (closed at first), so the buttons come soon after the guide.
  assert.match(count, /<details id="count-choices"><summary>3つの選び方と鍵違い<\/summary><div class="fold define">\s*<dl><dt>片面・両面<\/dt>[\s\S]*<dt>板が出る側<\/dt>[\s\S]*<dt>鍵の種類<\/dt><dd>片側ずつ刻んだ鍵は、上の溝へ出る板を下の縁で、下の溝へ出る板を上の縁で動かす/);
  assert.ok(count.indexOf('id="count-wafers"') < count.indexOf('id="count-choices"') && count.indexOf('id="count-choices"') < count.indexOf('id="count-chart"'));
  assert.match(count, /<span class="count-label" id="count-label-orientation">板が出る側（上の溝か下の溝か）<\/span>/);
  // The longer note moved to the help.
  assert.match(helpOf(markup), /板を1枚逆さにした錠前で2種類の鍵がどう違うかは「鍵を比べる」、作れる錠前の種類の数は「鍵違いを数える」のタブで確かめられます。/);
  assert.match(keyPanel(markup), /リバーシブルの鍵は裏返しても開き、片側ずつ刻んだ鍵は裏返すと開きません。/);
});

test('the count and compare texts in English', () => {
  const page = boot('en');
  click(page, 'tab-count');
  assert.equal(text(page, 'count-title'), 'Key differs: 3,125');
  assert.equal(text(page, 'count-body'), 'This lock is double-sided, but the side each wafer sticks out on is fixed: up, down, up, down, up, taking turns. Each wafer can be made in 5 ways, one for each step, so there are 5 × 5 × 5 × 5 × 5 = 5⁵ = 3,125.');
  click(page, 'count-orientation-free'); click(page, 'count-keyType-split');
  assert.equal(text(page, 'count-body'), 'Each wafer can stick out into the upper or the lower groove, and a key cut on one edge per wafer tells the sides apart. Each wafer can be made in 2 × 5 = 10 ways, so there are 10 × 10 × 10 × 10 × 10 = 10⁵ = 100,000.');
  click(page, 'tab-compare');
  click(page, 'change-kind-split'); click(page, 'change-flip');
  assert.equal(text(page, 'change-body'), 'Wafer 3 is now in upside down. The key cut on one edge per wafer has cut 3 only on its lower edge, so the upside-down wafer rests on an uncut edge. The original key does not open it.');
});

test('the count says its numbers are worked out, not taken from a product', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup(), panel = countPanel(markup), help = helpOf(markup);
    assert.match(panel, lang === 'ja' ? /ここの数は、この模型の決まりで数えた値で、製品の資料の数ではありません。/ : /These numbers follow the rules of this model; they are not figures from any product\./);
    assert.match(help, lang === 'ja' ? /ここの数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）の決まりで数えた値です。実際の製品の資料にある数ではありません。/ : /These numbers are counted with the rules of this model \(a simple double-sided lock whose wafers read the edges of the blade\)\. They are not figures from any product\./);
    // On the screen: the rule in one sentence, with the patent; in the help, the example and why.
    assert.equal((panel.match(/US5265455A/g) || []).length, 1);
    assert.match(panel, lang === 'ja' ? /<p class="small">残る幅が刃の幅の半分（5\.5目盛り）以下の鍵を危険とする、この模型の基準です（実物の特許の例：US5265455A）。<\/p>/ : /<p class="small">A rule of this model: a key that leaves half the blade width \(5\.5 marks\) or less is risky \(fitted to a real patent, US5265455A\)\.<\/p>/);
    // Where 1 and 5.5 come from, in a line of its own.
    assert.match(panel, /<p id="narrow-why" class="small"><\/p>/);
    assert.match(help, lang === 'ja' ? /ディスクタンブラー錠（特許の中ではプレートタンブラー錠と呼んでいる）のリバーシブルの鍵の特許（US5265455A）は、幅約8mmの鍵で上下の刻みの間を4mmより大きく保つとしています（回す力で折れないため）。/ : /a patent for a reversible key of a wafer tumbler lock \(the patent calls it a plate tumbler lock; US5265455A\) keeps the cuts on the upper and lower edges more than 4 mm apart/);
    assert.match(help, lang === 'ja' ? /強さをいちばん細い所の幅だけで見ます。材質・厚み・回す力は扱いません。目盛りは模型のもので、実寸ではありません。どの幅なら折れないかは模型からは決まらないので、ここでは上の特許の例（幅約8mmの鍵で、上下の刻みの間を4mmより大きく保つ）に合わせて、残る刃の幅が刃の幅の半分（5\.5）以下になる鍵を、折れるおそれのある鍵（危険な鍵）とします。実在の規格ではなく、この例に合わせた模型の基準です。/ : /The model cannot say what width is enough not to break, so here it follows the patent example above[^<]*not a real standard but a rule of this model fitted to that example\./);
    // The longer notes are in the help, not on the screen: more steps only add
    // risky deep ones; the shallow heights 6 - k to 5 are a rule of the model;
    // how the width left is worked out.
    assert.doesNotMatch(panel, /頭打ち|stops at the 3 heights|6−k|6 − k|折れるおそれ|may break/);
    assert.match(help, lang === 'ja' ? /リバーシブルの鍵では、段を増やしても増えるのは危険な深い段だけなので、現実的な数は高さ3〜5の3通りで頭打ち（それ以上増えないこと）になります/ : /For a reversible key, more steps only add risky deep ones, so the realistic count stops at the 3 heights 3 to 5/);
    assert.match(help, lang === 'ja' ? /残る刃の幅はh＋hです。片側ずつ刻んだ鍵は片方の縁だけを刻み、反対の縁は5\.5のまま残るので、h＋5\.5です。/ : /what is left of the blade is h \+ h\. A key cut on one edge per wafer is cut on one edge only, and the other edge stays at 5\.5, so what is left is h \+ 5\.5\./);
    assert.match(help, lang === 'ja' ? /段が少ないときに浅いほうの高さを使うのはこの模型の決まりで、実際の鍵では、段の深さの刻み方を刃の幅に合わせて決めます。/ : /Using the shallow heights when there are few steps is a rule of this model; on a real key, how deep each step is cut is set to fit the width of the blade\./);
    assert.match(help, lang === 'ja' ? /段の数がkのとき、浅いほうから高さ6−k〜5を使います/ : /With k steps, the heights used here are the shallow ones, 6 − k to 5/);
    assert.doesNotMatch(panel + help, /2段なら、どの鍵も危険で0通り|いちばん深い段は高さ1なので、この幅は変わりません|this width does not change with the steps|どの幅なら折れないかは、この模型からは決まりません|この幅は、上の鍵違い数の計算には入れていません/);
  }
  assert.match(read('content.js'), /「鍵違いを数える」の数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）で数えた値で、製品の資料にある数ではありません。/);
  // No patent or utility model numbers on the page, except the one example
  // of how wide a reversible key is kept.
  // The list of sources under the cards of "Learn" names the patents it rests on.
  const sources = read('content.js').match(/const sources = \[[\s\S]*?\n  \];/)[0];
  assert.deepEqual([...new Set([...sources.matchAll(/US\d{6,}A/g)].map(m => m[0]))], ['US332459A', 'US3208248A', 'US5265455A']);
  assert.deepEqual([...new Set([...sources.matchAll(/JP[HS]?\d{5,}[A-Z]\d?/g)].map(m => m[0]))], ['JPH0628616Y2']);
  assert.doesNotMatch((read('app.js') + read('content.js').replace(sources, '')).replace(/US5265455A/g, ''), /JP[HS]?\d{5,}|US\d{6,}/);
});

test('nothing about pins is left on the page, except the one comparison under the keyway view and the tools tab', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const note = markup.match(/<p id="keyway-note"[^>]*>([^<]*)<\/p>/)[1];
    assert.match(note, lang === 'ja' ? /ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。/ : /In a pin tumbler lock, you see only the round tips of pins, and only above\./);
    // The tools tab and the help talk about the pick and the tension; the
    // other tabs do not.
    const rest = markup.slice(0, markup.indexOf('<dialog id="help"')).replace(toolPanel(markup), '').replace(learnPanel(markup), '').replace(quizPanel(markup), '').replace(note, '');
    assert.doesNotMatch(rest, lang === 'ja' ? /ピン|ピック|テンション|バンプ/ : /\bpins?\b|pick|tension|bump/i);
  }
  // The tools tab names no bump key or pick gun.
  assert.doesNotMatch(read('app.js') + read('content.js'), /バンプ|ピックガン|bump key|pick gun/i);
  // No code is taken over from Day133 by name; its page is only linked from the last card.
  assert.doesNotMatch(read('app.js') + read('diagrams.js') + read('content.js') + read('index.html'), /PinCore|PinDiagrams|PinContent|pin-tumbler(?!-explorer\/['"])/);
});

test('two views (side, front); the front view shows the wafer or the keyway with its own switch; the note tells how to recognize the lock', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang, { reduce: true });
    chooseB(page);
    // The help is read in short pieces; read it joined up here.
    const markup = page.markup().replace(/。<br>/g, '。').replace(/ ?<br>/g, ' ').replace(/。<\/p><p>/g, '。').replace(/([.)”])<\/p><p>/g, '$1 ');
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
  chooseB(page);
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
  chooseB(page);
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
  chooseB(page);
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
  assert.match(helpOf(boot('ja').markup()), /この模型では、上に出る板（1・3・5番）と下に出る板（2・4番）を交互に並べています。/);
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

test('the help has seven sections: words first, the keyboard and screen details last', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const help = markup.slice(markup.indexOf('<dialog id="help"'));
    const titles = [...help.matchAll(/<h3>([^<]+)<\/h3>/g)].map(m => m[1]);
    assert.deepEqual(titles, lang === 'ja' ? ['言葉の説明', 'このツールでわかること', '鍵と道具の動かし方', '色', 'タブごとのくわしい説明', '扱わないこと', 'くわしい操作（キーボード）'] : ['Words', 'What this tool shows', 'Moving the key and the tools', 'Colors', 'More about each tab', 'What this tool leaves out', 'More about the controls (keyboard)']);
    // The words come first: the shear line, the cut, the step, pinched, set, pulled in too far.
    const words = help.slice(0, help.indexOf('<h3>', help.indexOf('<h3>') + 1));
    for (const w of lang === 'ja' ? ['シアライン：', '鍵山：', '段：', '挟まれる：', '段差に乗る：', '引き込みすぎ：'] : ['Shear line:', 'Cut:', 'Step:', 'Pinched:', 'Set:', 'Pulled in too far:']) assert.ok(words.includes(w), w);
    // Screen widths and keyboard only in the last section.
    const last = help.slice(help.lastIndexOf('<h3>'));
    assert.doesNotMatch(help.slice(0, help.lastIndexOf('<h3>')), /1024|Tabキー|press Tab/);
    assert.match(last, lang === 'ja' ? /幅1024px以上では、横から見た図と正面から見た図を並べて出す/ : /From 1024 pixels wide, the side view and the front view are shown side by side/);
    assert.match(help, lang === 'ja' ? /ディスクタンブラー錠（英語ではwafer tumbler lock）は、ロッカーや机などに使われている錠前です。/ : /wafer tumbler lock/);
    assert.match(help, lang === 'ja' ? /英語のdisc tumblerは、回る円盤を使う別の錠/ : /“disc tumbler” often means a lock with rotating discs/);
  }
});

// ---- "Open with tools" ----
// The numbered circles of the tools diagram, pressed and stepped with the keyboard.
const waferTarget = i => ({ closest: selector => selector === '[data-tool-wafer]' ? { dataset: { toolWafer: String(i) } } : null });
const pressWafer = (page, i) => page.listeners.get('tool-side:click')({ target: waferTarget(i) });
const keyWafer = (page, i, key, times = 1) => { for (let k = 0; k < times; k += 1) page.listeners.get('tool-side:keydown')({ key, target: waferTarget(i), preventDefault() {} }); };
const tension = (page, on) => page.listeners.get('tool-tension:change')({ target: { checked: on } });
const toolText = page => [text(page, 'tool-title'), text(page, 'tool-body'), page.elements.get('tool-aha-text').textContent];

for (const lang of ['ja', 'en']) {
  test('the tools tab keeps to ten controls, with the model and its limits written under the status, in ' + lang, () => {
    const tool = toolPanel(boot(lang).markup());
    // A row of choices that only the other tool shows is hidden.
    const row = id => new RegExp(`<div class="facing-row[^"]*" id="${id}-row"( hidden)?>[\\s\\S]*?</div></div>`);
    const without = (panel, ids) => ids.reduce((p, id) => p.replace(row(id), ''), panel);
    // By the tools, in a band of the frame of the drawings (not in the row
    // above): the force of the tension by the wrench (first), then by the
    // pick the tip of the hook and the meter of how hard the ball is pressed.
    // There is no switch for the force of a stroke (it comes from how hard
    // the ball is pressed).
    assert.match(tool, /<div id="tool-stage" class="stage"[^>]*><svg[\s\S]*?<\/svg><svg[\s\S]*?<\/svg><div id="tool-band" class="tool-band"><div id="tool-band-wrench" class="band-wrench" hidden><div class="facing-row" id="tool-strength-row" hidden>[\s\S]*?<\/div><\/div><p id="tool-strength-off"[^>]*>[^<]*<\/p><\/div><div class="band-pick"><div class="facing-row tip-row" id="tool-facing-row">[\s\S]*?<\/div><\/div><div id="tool-meter" class="press-meter" hidden>/);
    assert.doesNotMatch(tool.slice(tool.indexOf('<div class="tool-head">'), tool.indexOf('<div id="tool-stage"')), /tool-strength|tool-facing|tool-meter/);
    assert.doesNotMatch(tool, /tool-force|かく力|Stroke</);
    // The meter only shows (no control).
    assert.match(tool, lang === 'ja' ? /<div id="tool-meter" class="press-meter" hidden><span class="press-meter-text"><span class="press-meter-name">押し当てる<wbr>強さ<\/span><span class="press-meter-key">赤線を<wbr>越えると強<\/span><\/span><svg id="tool-meter-svg" class="press-meter-svg" role="img" aria-label="押し当てる強さ（赤線を越えると強）"><\/svg><\/div>/ : /<span class="press-meter-name">How hard<\/span><span class="press-meter-key">Past red: firm<\/span>/);
    // The hook: the tool, tension, hint, the way the tip of the pick points,
    // the view switch, "Turn the plug", "Start over", and the fold with the
    // direction and the layout = 8; the diagram adds the pick to drag and the
    // row of numbered circles = 10.
    assert.equal(shownControls(without(tool, ['tool-strength'])) + 2, 10);
    // The ball: no tip to turn over; with tension, the force of the tension
    // by the wrench = 8; the diagram adds the pick (dragged, or the arrow
    // keys); the numbered circles only show = 9 (8 without tension).
    assert.equal(shownControls(without(tool, ['tool-facing'])) + 1, 9);
    assert.equal(shownControls(without(tool, ['tool-facing', 'tool-strength'])) + 1, 8);
    assert.match(tool, lang === 'ja' ? /<span class="facing-label" id="tool-kind-label">道具<\/span><div id="tool-kind" class="view-switch facing-switch" role="radiogroup" aria-labelledby="tool-kind-label"><button type="button" role="radio" id="tool-kind-hook" aria-checked="false" tabindex="-1">フック<\/button><button type="button" role="radio" id="tool-kind-half-diamond" aria-checked="false" tabindex="-1">ハーフダイヤ<\/button><button type="button" role="radio" id="tool-kind-ball" aria-checked="false" tabindex="-1">ボール<\/button><button type="button" role="radio" id="tool-kind-diamond" aria-checked="false" tabindex="-1">ダイヤ<\/button>/ : />Hook<\/button>[\s\S]*>Half diamond<\/button>[\s\S]*>Ball<\/button>[\s\S]*>Diamond<\/button>/);
    assert.match(tool, lang === 'ja' ? /id="tool-strength-label">テンションの強さ<\/span>[\s\S]*>弱<\/button>[\s\S]*>強<\/button>/ : /id="tool-strength-label">Tension<\/span>[\s\S]*>Light<\/button>[\s\S]*>Heavy<\/button>/);
    assert.match(tool, lang === 'ja' ? /<p id="tool-strength-off" class="tool-band-note">テンションをかけると、強さを選べます。<\/p>/ : /<p id="tool-strength-off" class="tool-band-note">Apply tension to choose its force\.<\/p>/);
    assert.match(tool, lang === 'ja' ? /縦のメーター「押し当てる強さ」：灰色の線から弱、赤茶の線を越えると強/ : /Upright “How hard” meter: light from the gray line, firm past the red-brown line/);
    assert.match(tool, lang === 'ja' ? /マゼンタ：テンションレンチ（正面の図では「＞」、反時計回りは「＜」）/ : /Magenta: tension wrench \(“>” in the front view, “<” for counterclockwise\)/);
    // The legend: the colors of the wafers and the marks first, then the
    // tools, each short (the shapes in full are in the help).
    const legend = tool.slice(tool.indexOf('<div class="legend">'), tool.indexOf('</div>', tool.indexOf('<div class="legend">')));
    assert.deepEqual([...legend.matchAll(/<span class="([a-z-]+)">/g)].map(m => m[1]), ['up', 'down', 'aligned-mark', 'shear', 'binding-mark', 'blocked-mark', 'tried-mark', 'pick', 'wrench', 'press-mark', 'press-gauge']);
    for (const m of legend.matchAll(/<span class="[a-z-]+">([^<]*)<\/span>/g)) assert.ok(m[1].length <= (lang === 'ja' ? 70 : 120), m[1]);
    assert.doesNotMatch(tool, /図の上の「押し当てる強さ」|above the lock|紫：テンション|Purple: tension/);
    // On the screen, one line for the rules of the model; the inference and the rest in the help.
    assert.match(tool, lang === 'ja' ? /<p id="tool-note" class="small tool-warning">挟まれる順やボールピックの動きは、この模型の教材上の決まりです。詳しくはヘルプ（\?）を見てください。<\/p>/ : /<p id="tool-note" class="small tool-warning">The order of pinching and how the ball pick works are teaching rules of this model\. See the help \(\?\) for more\.<\/p>/);
    assert.equal((tool.match(/tool-warning/g) || []).length, 1);
    const help = helpOf(boot(lang).markup());
    assert.match(help, lang === 'ja' ? /テンションが強いと、弱く押し当てたかきでは挟まれた板が固くて動かない、というのは資料ではなく、この模型の推論です。押し当てる量の境目（弱と強）は、教材上の値です。テンションの強さは、ボールピックのときだけ働きます/ : /That heavy tension makes the pinched wafer too stiff to move with a lightly pressed stroke is not from a source but an inference of this model\. Where light pressing turns firm is a teaching value\. The force of the tension matters only for the ball pick/);
    assert.match(help, lang === 'ja' ? /ボールピックの使い方（くわしく）：ボールピックは錠前の外にあります。/ : /Ball pick, step by step: The ball pick starts outside the lock\./);
    assert.match(help, lang === 'ja' ? /フックピックの使い方（くわしく）：番号の丸を押すと/ : /Hook pick, step by step: Select a numbered circle/);
    // The tip: shown as "Tip", read out as "Pick tip".
    assert.match(tool, lang === 'ja' ? /<span class="facing-label" aria-hidden="true">先<\/span><div id="tool-facing" class="view-switch facing-switch tip-switch" role="radiogroup" aria-label="ピックの先"><button type="button" role="radio" id="tool-facing-up" aria-checked="false" tabindex="-1">上<\/button><button type="button" role="radio" id="tool-facing-down" aria-checked="false" tabindex="-1">下<\/button><\/div>/ : /aria-hidden="true">Tip<\/span><div id="tool-facing"[^>]*aria-label="Pick tip">[\s\S]*>Up<\/button>[\s\S]*>Down<\/button>/);
    assert.match(tool, /<details id="tool-legend"><summary>/);
    assert.match(tool, /<input type="checkbox" role="switch" id="tool-tension">/);
    assert.match(tool, /<input type="checkbox" role="switch" id="tool-hint">/);
    assert.match(help, lang === 'ja'
      ? /「道具で開ける」の挟まれる順は、板の通り道のずれという教材上の値で決めたもので、実際の錠前を測ったものではありません。挟まれる順の値は教材上の決まりで、反対へ回すと順がちょうど逆になるように簡略にしています（実物では逆にならないこともあります）。/
      : /not from measuring a real lock\. The values of the order are a rule of this teaching model, simplified so that turning the other way reverses the order exactly \(in a real lock it may not\)\./);
    assert.match(tool, lang === 'ja' ? /1・3・5番は下へ、2・4番は上へ動かすとそろいます。/ : /1, 3, and 5 line up when moved down, 2 and 4 when moved up\./);
    assert.equal((tool.match(/role="status"/g) || []).length, 1);
  });
}

test('tools: without tension a wafer goes back; with tension the pinched wafer stays, and the rest follow in order', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool'), turn = page.elements.get('tool-turn');
  assert.deepEqual([panel.dataset.tension, panel.dataset.setCount, panel.dataset.pick, panel.dataset.hint], [false, 0, '', false]);
  assert.deepEqual(toolText(page), ['段差に乗った板：0/5枚',
    'まず、上のスイッチでテンション（内筒を回す力）をかけてください。マゼンタのテンションレンチが、鍵穴の上下にかかります。そのあと番号の丸を押してピックを入れ、板を動かします。',
    '1・3・5番は上の溝に出ているので下へ、2・4番は下の溝に出ているので上へ動かすと、そろいます。']);
  assert.equal(turn.dataset.locked, true);
  assert.equal(text(page, 'tool-why'), '5枚とも段差に乗ると、回せます。');
  // The pick goes into the window of wafer 3; without tension the wafer goes back.
  pressWafer(page, 2);
  assert.equal(panel.dataset.pick, 3);
  assert.equal(text(page, 'tool-body'), 'ピックの先が3番の板の窓に入りました。板を段差に乗せるには、テンションが要ります。上のスイッチでテンションをかけてください。');
  keyWafer(page, 2, 'ArrowDown', 4);
  assert.equal(panel.dataset.out, 0);
  assert.equal(panel.dataset.setCount, 0);
  assert.equal(text(page, 'tool-body'), '3番の板をピックの先で押しています。テンションをかけていないので、ピックを離すと板は元に戻ります。上のスイッチでテンションをかけてください。');
  keyWafer(page, 2, 'Enter');
  assert.equal(panel.dataset.out, 2);
  // Tension: one wafer is pinched; which one stays hidden until the hint is on.
  tension(page, true);
  assert.deepEqual(toolText(page), ['段差に乗った板：0/5枚', 'まだ段差に乗っていない板の1枚が、端を溝の側面に押し付けられて、挟まれています。ピックで板を動かします。',
    '5枚の板の通り道は、わずかにずれて並んでいます。だからテンションをかけると、5枚同時ではなく、まず1枚だけが挟まれます。']);
  assert.equal(page.drawn[page.drawn.length - 1].hint, false);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  assert.equal(panel.dataset.binding, 3);
  assert.equal(text(page, 'tool-body'), '3番の板が、端を溝の側面に押し付けられて、挟まれています。まず3番を下へ動かします。いまの向きでは、ピックの先で押します。');
  // Moving it.
  keyWafer(page, 2, 'ArrowDown', 2);
  assert.equal(panel.dataset.out, 1);
  assert.deepEqual(toolText(page), ['段差に乗った板：0/5枚', '3番の板をピックの先で押して動かしています。板の両端が紫の点線（シアライン）にそろうまで動かします。', '3番の板は上の溝に出ているので、下へ動かすとそろいます。']);
  // Lined up: it stays.
  keyWafer(page, 2, 'ArrowDown', 2);
  assert.deepEqual([panel.dataset.setCount, panel.dataset.binding, panel.dataset.order], [1, 1, '3']);
  assert.deepEqual(toolText(page), ['段差に乗った板：1/5枚', '3番の板がそろって、段差に乗りました。ここでピックを離しても、板は戻りません。',
    'ピンタンブラー錠（座学カード07）では上ピンが段差に乗りますが、ディスクタンブラー錠では、板そのものが外筒の内面の段差に乗ります。']);
  keyWafer(page, 2, 'Enter');
  assert.equal(text(page, 'tool-body'), '3番の板が段差に乗りました。内筒がわずかに回り、板の両端が溝の縁からずれて、溝の横の段差（外筒の内面）に乗りました。次は1番が挟まれています。');
  // A wafer that is not pinched goes back.
  keyWafer(page, 4, 'ArrowDown', 2);
  assert.equal(text(page, 'tool-body'), '5番の板をピックの先で押しています。挟まれていないので、ピックを離すと元に戻ります。いま挟まれているのは1番です。');
  keyWafer(page, 4, 'Enter');
  assert.equal(panel.dataset.out, 2);
  // A wafer that stays does not move.
  keyWafer(page, 2, 'ArrowDown');
  assert.deepEqual([panel.dataset.out, panel.dataset.setCount], [0, 1]);
  assert.equal(text(page, 'tool-body'), '3番の板は段差に乗っています。両端が外筒の内面に乗っているので、ピックで押しても動きません。');
  // The others, in the order 1, 4, 2, 5. Wafers 2 and 4 line up when moved up.
  for (const [i, key] of [[0, 'ArrowDown'], [3, 'ArrowUp'], [1, 'ArrowUp'], [4, 'ArrowDown']]) { keyWafer(page, i, key, 4); keyWafer(page, i, 'Enter'); }
  assert.deepEqual([panel.dataset.setCount, panel.dataset.order], [5, '3 1 4 2 5']);
  assert.deepEqual(toolText(page), ['段差に乗った板：5/5枚', '5枚とも、板の端が溝の横の段差（外筒の内面）に乗りました。外筒の溝に入っている板がないので、鍵がなくても内筒を回せます。',
    '段差に乗った順は、3番→1番→4番→2番→5番でした。この順は、錠前のばらつきと回す方向で決まります。']);
  assert.equal(turn.dataset.locked, false);
  // Turn and turn back.
  click(page, 'tool-turn');
  assert.equal(panel.dataset.angle, 90);
  assert.equal(text(page, 'tool-title'), '開きました');
  assert.equal(text(page, 'tool-turn'), '元に戻す');
  assert.equal(page.elements.get('tool-tension').disabled, true);
  click(page, 'tool-turn');
  assert.deepEqual([panel.dataset.angle, panel.dataset.tension, panel.dataset.setCount], [0, false, 0]);
  assert.equal(text(page, 'tool-body'), '元の位置に戻りました。テンションも抜いたので、板は5枚ともばねに押されて元の溝に戻りました。');
});

test('tools: pulled in too far, then pushed back the other way or let go by taking the tension off', () => {
  const page = boot('ja');
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool');
  tension(page, true);
  keyWafer(page, 2, 'ArrowDown', 5);
  assert.deepEqual([panel.dataset.setCount, panel.dataset.overset, panel.dataset.out], [0, 3, -0.5]);
  assert.deepEqual(toolText(page), ['引き込みすぎです',
    '3番の板を引き込みすぎて、反対の端が下の溝へ出ました。今度は下の溝の側面に挟まれて止まっています。ピックを上へ動かして押し戻すか、テンションを抜くと戻ります。',
    '鍵山が高すぎる鍵と同じ止まり方です。']);
  // Pushed back up with the other edge of the window: at the middle it stays.
  keyWafer(page, 2, 'ArrowUp');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.overset, panel.dataset.out], [1, '', 0]);
  // Too far again (wafer 1, pinched next), then the tension comes off.
  keyWafer(page, 0, 'ArrowDown', 6);
  assert.equal(panel.dataset.overset, 1);
  tension(page, false);
  assert.deepEqual([panel.dataset.setCount, panel.dataset.overset], [0, '']);
  assert.equal(text(page, 'tool-body'), 'テンションを抜いたので、段差に乗っていた板はばねに押されて、すべて元の溝に戻りました。もう一度テンションをかけて、最初からやり直してください。');
  // A down wafer pulled in too far shows its end in the upper groove (layout A, counterclockwise: 5, then 2).
  tension(page, true);
  page.listeners.get('tool-direction:change')({ target: { value: 'ccw' } });
  assert.equal(panel.dataset.direction, 'ccw');
  keyWafer(page, 4, 'ArrowDown', 4); keyWafer(page, 4, 'Enter');
  keyWafer(page, 1, 'ArrowUp', 5);
  assert.equal(panel.dataset.overset, 2);
  assert.match(text(page, 'tool-body'), /^2番の板を引き込みすぎて、反対の端が上の溝へ出ました。/);
});

test('tools: the direction and the layout change the order; "Start over" takes everything back', () => {
  const page = boot('ja');
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool');
  tension(page, true);
  for (const [direction, layout, first] of [['cw', 'a', 3], ['ccw', 'a', 5], ['cw', 'b', 4], ['ccw', 'b', 1]]) {
    page.listeners.get('tool-direction:change')({ target: { value: direction } });
    page.listeners.get('tool-layout:change')({ target: { value: layout } });
    assert.equal(panel.dataset.binding, first, direction + layout);
  }
  keyWafer(page, 0, 'ArrowDown', 4);
  assert.equal(panel.dataset.setCount, 1);
  page.listeners.get('tool-layout:change')({ target: { value: 'a' } });
  assert.equal(panel.dataset.setCount, 0);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  click(page, 'tool-reset');
  assert.deepEqual([panel.dataset.tension, panel.dataset.direction, panel.dataset.layout, panel.dataset.pick, panel.dataset.setCount], [false, 'cw', 'a', '', 0]);
  // The hint stays as it was; nothing of this is saved.
  assert.equal(panel.dataset.hint, true);
  click(page, 'language');
  assert.deepEqual(Object.keys(page.saved).sort(), ['wafer-tumbler-lang']);
});

test('tools: the English status texts read as sentences', () => {
  const page = boot('en', { reduce: true });
  click(page, 'tab-tool');
  assert.equal(text(page, 'tool-title'), 'Wafers set: 0/5');
  tension(page, true);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  pressWafer(page, 2);
  assert.equal(text(page, 'tool-body'), 'Wafer 3 has its end pressed against the side of its groove: it is pinched. Move wafer 3 down first; as the pick points now, the tip of the pick pushes it.');
  keyWafer(page, 2, 'ArrowDown', 4); keyWafer(page, 2, 'Enter');
  assert.equal(text(page, 'tool-body'), 'Wafer 3 is set. The plug turned a little, and both ends of the wafer moved off the edges of the grooves onto the inner surface of the housing. Next, wafer 1 is pinched.');
  keyWafer(page, 0, 'ArrowDown', 5);
  assert.equal(text(page, 'tool-body'), 'Wafer 1 is pulled in too far, and its other end is out in the lower groove. Now it is pinched against the side of that groove. Move the pick up to push it back, or take the tension off, and it goes back. Moved up, the back of the pick pushes it back.');
});

test('tools: the plug turns only from the front view, and the hint is off at first and not saved', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  assert.match(read('app.js'), /hint: false/);
  assert.doesNotMatch(read('app.js'), /save\('(hint|tool)/);
  const stage = page.elements.get('tool-stage');
  assert.equal(stage.dataset.view, 'side');
  tension(page, true);
  for (const [i, key] of [[2, 'ArrowDown'], [0, 'ArrowDown'], [3, 'ArrowUp'], [1, 'ArrowUp'], [4, 'ArrowDown']]) { keyWafer(page, i, key, 4); keyWafer(page, i, 'Enter'); }
  click(page, 'tool-turn');
  assert.equal(stage.dataset.view, 'front');
  click(page, 'tool-turn');
  assert.equal(stage.dataset.view, 'side');
  // The drawing gets the small turn that tension gives: none without tension.
  const last = page.drawn[page.drawn.length - 1];
  assert.equal(last.turn, 0);
  assert.equal(last.model.tension, false);
});

test('tools: the tip of the pick is turned by hand, with a click or the arrow keys; the status says whether the tip or the back pushes', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool');
  const arrow = (id, key) => page.listeners.get(id + ':keydown')({ key, preventDefault() {} });
  assert.equal(panel.dataset.facing, 'down');
  tension(page, true);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  // Wafer 2 lines up when moved up: with the tip down, the back of the pick pushes it.
  keyWafer(page, 1, 'ArrowUp');
  assert.deepEqual([panel.dataset.out, panel.dataset.push], [1.5, 'back']);
  assert.equal(text(page, 'tool-body'), '2番の板をピックの背で押しています。挟まれていないので、ピックを離すと元に戻ります。いま挟まれているのは3番です。');
  // Turned over with the arrow key: the pick stops pushing, and now the tip pushes it.
  arrow('tool-facing-down', 'ArrowLeft');
  assert.deepEqual([panel.dataset.facing, panel.dataset.out, panel.dataset.push], ['up', 2, '']);
  keyWafer(page, 1, 'ArrowUp');
  assert.deepEqual([panel.dataset.out, panel.dataset.push], [1.5, 'tip']);
  // The hint names the part that will push the pinched wafer (3 goes down: the back, with the tip up).
  // Let go (Enter): wafer 2 was not pinched, and the status keeps saying so (with the hint, which one is).
  keyWafer(page, 1, 'Enter');
  assert.equal(text(page, 'tool-body'), '2番の板は挟まれていませんでした。ほかの板を試してください。いま挟まれているのは3番です。');
  pressWafer(page, 2);
  assert.equal(text(page, 'tool-body'), '3番の板が、端を溝の側面に押し付けられて、挟まれています。まず3番を下へ動かします。いまの向きでは、ピックの背で押します。');
  keyWafer(page, 2, 'ArrowDown', 2);
  assert.equal(text(page, 'tool-body'), '3番の板をピックの背で押して動かしています。板の両端が紫の点線（シアライン）にそろうまで動かします。');
  // Lined up by the back as by the tip; pulled in too far, it is pushed back by the tip (up).
  keyWafer(page, 2, 'ArrowDown', 3);
  assert.equal(panel.dataset.overset, 3);
  assert.match(text(page, 'tool-body'), /ピックを上へ動かして押し戻すか、テンションを抜くと戻ります。上へ動かすと、ピックの先で押し戻せます。$/);
  keyWafer(page, 2, 'ArrowUp');
  assert.deepEqual([panel.dataset.overset, panel.dataset.setCount], ['', 1]);
  // A click turns it back down; "Start over" points it down too.
  click(page, 'tool-facing-down');
  assert.equal(panel.dataset.facing, 'down');
  click(page, 'tool-facing-up');
  click(page, 'tool-reset');
  assert.equal(panel.dataset.facing, 'down');
  // Not while the plug is turned.
  tension(page, true);
  for (const [i, key] of [[2, 'ArrowDown'], [0, 'ArrowDown'], [3, 'ArrowUp'], [1, 'ArrowUp'], [4, 'ArrowDown']]) { keyWafer(page, i, key, 4); keyWafer(page, i, 'Enter'); }
  click(page, 'tool-turn');
  click(page, 'tool-facing-up');
  assert.equal(panel.dataset.facing, 'down');
});

test('tools: the English status texts say the tip or the back of the pick', () => {
  const page = boot('en', { reduce: true });
  click(page, 'tab-tool');
  tension(page, true);
  keyWafer(page, 2, 'ArrowDown', 2);
  assert.equal(text(page, 'tool-body'), 'You are moving wafer 3 with the tip of the pick. Move it until both ends are on the purple dashed shear lines.');
  keyWafer(page, 2, 'Enter');
  keyWafer(page, 1, 'ArrowUp');
  assert.equal(text(page, 'tool-body'), 'You are pushing wafer 2 with the back of the pick. It is not pinched, so it goes back when the pick lets go.');
  keyWafer(page, 1, 'Enter');
  // Pulled in too far: the back of the pick (the tip points down) pushes it back up.
  keyWafer(page, 2, 'ArrowDown', 6);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  assert.match(text(page, 'tool-body'), / Moved up, the back of the pick pushes it back\.$/);
  keyWafer(page, 2, 'ArrowUp');
  assert.equal(text(page, 'tool-body'), 'You are pushing wafer 3 back with the back of the pick. Bring it back until both ends are on the shear lines, and it is set.');
});
// ---- The ball pick ----
const pickTarget = { closest: selector => (selector === '[data-part="tool-assembly"]' ? {} : null) };
const rakeKey = (page, key, shiftKey = false) => page.listeners.get('tool-side:keydown')({ key, shiftKey, target: pickTarget, preventDefault() {} });

test('tools, ball pick: the tool switch, no tip to turn over, the force of the tension by the wrench, the stroke light or firm, and the status at each step', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool'), hidden = id => page.elements.get(id).hidden;
  const shown = () => ['tool-facing-row', 'tool-band-wrench', 'tool-strength-row', 'tool-strength-off', 'tool-meter'].map(hidden);
  assert.deepEqual([panel.dataset.tool, ...shown()], ['hook', false, true, true, false, true]);
  // The band under the drawing is always there (under 1024px), so the frame keeps one height.
  assert.equal(page.elements.get('tool-stage').dataset.band, 'true');
  // With the hook, tension shows no switch for its force (it changes nothing for the hook).
  tension(page, true);
  assert.deepEqual(shown(), [false, true, false, true, true]);
  tension(page, false);
  click(page, 'tool-kind-ball');
  // The ball: the band by the wrench is there, but its switch only with tension.
  assert.deepEqual([panel.dataset.tool, ...shown()], ['ball', true, false, true, false, false]);
  // The meter by the pick is drawn, empty while nothing is pressed.
  assert.ok(page.drawn.some(d => d.meter && d.press === null));
  assert.equal(page.elements.get('tool-stage').dataset.band, 'true');
  // It starts outside the lock, like the hook.
  assert.deepEqual([panel.dataset.ball, panel.dataset.press, panel.dataset.strength, panel.dataset.force], [-12, '', 'light', 'light']);
  // How to use it, in two sentences (the keyboard and the rest are in the help).
  assert.equal(text(page, 'tool-how'), '①ピックを奥（右）へドラッグして差し込む ②上か下へ押し当てる ③手前（左）へ引く。ピックの先が窓の縁をかいて板が動き、大きく押し当てるほど強くかきます。');
  assert.deepEqual(toolText(page), ['段差に乗った板：0/5枚',
    'まず、上のスイッチでテンション（内筒を回す力）をかけてください。マゼンタのテンションレンチが、鍵穴の上下にかかります。そのあと、①奥へ差し込む ②上か下へ押し当てる ③手前へ引く、の順でかきます。',
    'ボールは上下に同じ形なので、フックのように向きを変えなくても、上の縁も下の縁もかけます。']);
  // The numbered circles do not put the ball anywhere.
  pressWafer(page, 2);
  assert.equal(panel.dataset.ball, -12);
  // Without tension a stroke leaves nothing; the ball ends outside the lock.
  rakeKey(page, 'ArrowDown');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.ball, panel.dataset.press], [0, -12, '']);
  assert.equal(text(page, 'tool-body'), 'ボールでかきましたが、テンションをかけていないので、板はすべて元に戻りました。上のスイッチでテンションをかけてから、もう一度かいてください。');
  tension(page, true);
  assert.deepEqual(shown(), [true, false, false, true, false]);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  assert.equal(text(page, 'tool-body'), 'まだ段差に乗っていない板の1枚が、端を溝の側面に押し付けられて、挟まれています。ボールで板をかきます。いま挟まれているのは3番で、窓の下の縁をかくと真ん中へ動きます。');
  // Light tension, pressed lightly (the arrow key alone): the pinched wafer lines up.
  rakeKey(page, 'ArrowDown');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.result, panel.dataset.order, panel.dataset.force, panel.dataset.ball], [1, 'set 3', '3', 'light', -12]);
  assert.deepEqual(toolText(page), ['段差に乗った板：1/5枚',
    '3番の板がそろって、段差に乗りました。内筒がわずかに回り、板の両端が溝の横の段差（外筒の内面）に乗りました。いま挟まれているのは1番で、窓の下の縁をかくと真ん中へ動きます。',
    '1回のかきでそろうのは、挟まれている1枚だけです。ほかの板は、ボールが通りすぎると戻ります。']);
  // The other way: the pinched wafer (1) does not move.
  rakeKey(page, 'ArrowUp');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.result], [1, 'wrong 1']);
  assert.equal(text(page, 'tool-body'), 'いま挟まれている1番は下へ動かす板なので、窓の上の縁をかいても動きませんでした。今度は下の縁をかいてください。');
  assert.equal(text(page, 'tool-aha-text'), '上の溝へ出る板と下の溝へ出る板は、かく向きが逆です。上と下を交互にかく意味は、ここにあります。');
  // Heavy tension (by the wrench), pressed lightly: stiff (an inference), and nothing is let go.
  click(page, 'tool-strength-heavy');
  assert.deepEqual([panel.dataset.strength, panel.dataset.setCount], ['heavy', 1]);
  rakeKey(page, 'ArrowDown');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.result], [1, 'stiff 1']);
  const heavy = 'テンションが強く、挟まれた板が固いので、弱いかきでは動きません。弱にするか、赤線を越えるまで押し当ててください。';
  assert.deepEqual(toolText(page), ['段差に乗った板：1/5枚',
    heavy + 'いま挟まれているのは1番で、窓の下の縁をかくと真ん中へ動きます。',
    'テンションが強いと挟まれた板が固くて動かない、というのは資料ではなく、この模型の推論です。']);
  // Raking the other edges lightly under heavy tension: the cause still comes first.
  rakeKey(page, 'ArrowUp');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.result], [1, 'wrong 1']);
  assert.ok(text(page, 'tool-body').startsWith(heavy), text(page, 'tool-body'));
  // Pressed firmly (Shift): pulled in too far, whatever the tension.
  rakeKey(page, 'ArrowDown', true);
  assert.deepEqual([panel.dataset.overset, panel.dataset.result, panel.dataset.force], [1, 'overset 1', 'firm']);
  assert.deepEqual(toolText(page), ['引き込みすぎです',
    '1番の板を引き込みすぎて、反対の端が下の溝へ出ました。強く押し当ててかくと、挟まれた板が真ん中を越えます。窓の上の縁をかくと押し戻せます。テンションを抜いても戻ります。',
    '鍵山が高すぎる鍵と同じ止まり方です。']);
  // Heavy tension, raked lightly from the other edge: stiff too.
  rakeKey(page, 'ArrowUp');
  assert.deepEqual([panel.dataset.overset, panel.dataset.result], [1, 'stiff 1']);
  assert.equal(text(page, 'tool-body'), '1番の板を窓の上の縁から弱く押し当ててかきましたが、テンションが強いので、固くて動きませんでした。テンションを弱にするか、強く押し当ててかいてください。');
  // Raked firmly from the other edge: back to the middle, and it stays.
  rakeKey(page, 'ArrowUp', true);
  assert.deepEqual([panel.dataset.overset, panel.dataset.setCount, panel.dataset.result], ['', 2, 'back 1']);
  assert.equal(text(page, 'tool-body'), '1番の板を反対の縁から押し戻し、真ん中で段差に乗りました。いま挟まれているのは4番で、窓の上の縁をかくと真ん中へ動きます。');
  // The rest: up, up, down, lightly under light tension.
  click(page, 'tool-strength-light');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown']) rakeKey(page, key);
  assert.deepEqual([panel.dataset.setCount, panel.dataset.order], [5, '3 1 4 2 5']);
  assert.equal(page.elements.get('tool-turn').dataset.locked, false);
  click(page, 'tool-turn');
  assert.equal(text(page, 'tool-title'), '開きました');
  assert.deepEqual([page.elements.get('tool-kind-hook').disabled, page.elements.get('tool-strength-heavy').disabled], [true, true]);
  click(page, 'tool-turn');
  assert.deepEqual([panel.dataset.angle, panel.dataset.tension, panel.dataset.setCount, panel.dataset.tool], [0, false, 0, 'ball']);
  // "Start over" keeps the ball pick, outside the lock, with the tension and the stroke light again.
  tension(page, true);
  click(page, 'tool-strength-heavy');
  rakeKey(page, 'ArrowDown', true);
  click(page, 'tool-reset');
  assert.deepEqual([panel.dataset.tool, panel.dataset.strength, panel.dataset.force, panel.dataset.ball, panel.dataset.tension], ['ball', 'light', 'light', -12, false]);
});

test('tools, ball pick: a new tool keeps what stays; the controls stay at ten', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool');
  click(page, 'tool-kind-ball');
  tension(page, true);
  rakeKey(page, 'ArrowDown');
  assert.equal(panel.dataset.setCount, 1);
  click(page, 'tool-kind-hook');
  assert.deepEqual([panel.dataset.tool, panel.dataset.setCount, panel.dataset.pick, panel.dataset.ball], ['hook', 1, '', '']);
  assert.match(text(page, 'tool-how'), /^番号の丸を押すと/);
  // The hook goes on from there: wafer 1 is pinched next.
  keyWafer(page, 0, 'ArrowDown', 4);
  assert.equal(panel.dataset.setCount, 2);
  // The arrow keys on the pick do nothing with the hook.
  rakeKey(page, 'ArrowDown');
  assert.equal(panel.dataset.setCount, 2);
  // The tool switch moves with the arrow keys too, in the order hook, half diamond, ball, diamond.
  page.listeners.get('tool-kind-hook:keydown')({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(panel.dataset.tool, 'half-diamond');
  page.listeners.get('tool-kind-half-diamond:keydown')({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(panel.dataset.tool, 'ball');
  page.listeners.get('tool-kind-ball:keydown')({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(panel.dataset.tool, 'diamond');
  // The diamond rakes as the ball does; its status says its own name.
  assert.equal(panel.dataset.setCount, 2);
  rakeKey(page, 'ArrowUp');
  assert.doesNotMatch(text(page, 'tool-body') + text(page, 'tool-title'), /ボール/);
  // The half diamond is put into a window as the hook is, and has the switch for the tip.
  page.listeners.get('tool-kind-diamond:keydown')({ key: 'Home', preventDefault() {} });
  page.listeners.get('tool-kind-hook:keydown')({ key: 'ArrowRight', preventDefault() {} });
  assert.deepEqual([panel.dataset.tool, page.elements.get('tool-facing-row').hidden, page.elements.get('tool-meter').hidden], ['half-diamond', false, true]);
  // Still ten controls at most: the tool switch is one radio group.
  assert.equal(shownControls(toolPanel(page.markup()).replace(/<div class="facing-row" id="tool-strength-row"[\s\S]*?<\/div><\/div>/, '')) + 2, 10);
});

test('tools: a wafer that was not pinched goes back, and the status keeps saying so after the pick lets go', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  tension(page, true);
  // Wafer 2 (index 1) is not pinched at first (wafer 3 is). Move it up a step with the keys, then let go (Enter).
  keyWafer(page, 1, 'ArrowUp', 2);
  page.listeners.get('tool-side:keydown')({ key: 'Enter', target: waferTarget(1), preventDefault() {} });
  assert.equal(text(page, 'tool-body'), '2番の板は挟まれていませんでした。ほかの板を試してください。');
  // Moving the pick again clears it.
  pressWafer(page, 2);
  assert.notEqual(text(page, 'tool-body'), '2番の板は挟まれていませんでした。ほかの板を試してください。');
});

test('tools: a wafer tried and not pinched keeps a mark on its circle until a wafer is set, the tension is off, or the tool starts over', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const checked = () => Array.from(page.drawn.filter(s => !s.meter && 'wrenchSwitch' in s).at(-1).checked);
  const tryWafer = i => { keyWafer(page, i, 'ArrowUp', 2); page.listeners.get('tool-side:keydown')({ key: 'Enter', target: waferTarget(i), preventDefault() {} }); };
  tension(page, true);
  assert.deepEqual(checked(), []);
  tryWafer(1); tryWafer(3);
  assert.deepEqual(checked(), [1, 3]);
  // The force of the tension keeps them; taking the tension off clears them.
  tension(page, false);
  assert.deepEqual(checked(), []);
  tension(page, true); tryWafer(1);
  click(page, 'tool-reset');
  assert.deepEqual(checked(), []);
  // Another tool clears them too.
  tension(page, true); tryWafer(1);
  click(page, 'tool-kind-half-diamond');
  assert.deepEqual(checked(), []);
});

test('the first lines of "Open with tools" say what "set" (段差に乗る) means', () => {
  for (const lang of ['ja', 'en']) {
    assert.match(toolPanel(boot(lang).markup()), lang === 'ja' ? /<p class="guide">[^<]*板をちょうど真ん中にそろえると、板の端が溝の横の段差に乗り、ばねに押されても戻らなくなります（段差に乗る）。<\/p>/ : /<p class="guide">[^<]*so the spring cannot push it back \(the wafer is set\)\.<\/p>/);
  }
});

test('the legend shows a small piece of key with its dark and pale edges', () => {
  for (const lang of ['ja', 'en']) {
    const panel = keyPanel(boot(lang).markup());
    assert.match(panel, /<span class="key">[^<]*<svg class="legend-key" viewBox="0 0 150 44" role="img" aria-label="[^"]+"><rect [^>]*fill="#e6be5b"\/><line [^>]*stroke="#6f5010"[^>]*\/><line [^>]*stroke="#e9d8a6"[^>]*\/>/);
    assert.match(panel, lang === 'ja' ? />濃い縁<\/text>[\s\S]*>淡い縁<\/text>/ : />dark edge<\/text>[\s\S]*>pale edge<\/text>/);
  }
});

test('open with a key: no key is chosen at first; "Insert key" says to choose one, and the three keys are there to try', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang, { reduce: true });
    const panel = page.elements.get('panel-key');
    assert.equal(panel.dataset.preset, null);
    assert.equal(text(page, 'alignment'), lang === 'ja' ? '鍵を選んでください' : 'Choose a key');
    assert.equal(text(page, 'key-why'), lang === 'ja' ? 'まず鍵A・B・Cから1本選んでください。' : 'First choose key A, B, or C.');
    // The markup starts with no key checked.
    assert.doesNotMatch(keyPanel(page.markup()), /id="key-[ABC]" class="key-choice" aria-checked="true"/);
    // Pressing it does not move the key.
    click(page, 'key-action');
    assert.equal(panel.dataset.insertion, 0);
    // Once a key is chosen, the button works.
    click(page, 'key-A');
    assert.equal(panel.dataset.preset, 'A');
    assert.notEqual(text(page, 'key-why'), lang === 'ja' ? 'まず鍵A・B・Cから1本選んでください。' : 'First choose key A, B, or C.');
  }
});

test('open with a key: before a key is chosen, the key in the diagram does not move by the keyboard, a drag, or a touch', () => {
  const page = boot('ja', { reduce: true });
  const panel = page.elements.get('panel-key');
  const onKeyShape = { closest(selector) { return selector === '[data-key-drag]' ? {} : null; } };
  let prevented = false;
  const ev = extra => Object.assign({ target: onKeyShape, preventDefault() { prevented = true; } }, extra);
  for (const key of ['End', 'ArrowRight']) page.listeners.get('side:keydown')(ev({ key }));
  assert.equal(panel.dataset.insertion, 0);
  page.listeners.get('side:pointerdown')(ev({ button: 0, isPrimary: true, pointerId: 1, clientX: 0, clientY: 0 }));
  assert.equal(prevented, false, 'a press on the key starts no drag');
  page.listeners.get('side:touchstart')(ev({ cancelable: true, touches: [{ clientX: 0, clientY: 0 }] }));
  assert.equal(prevented, false, 'a touch on the key still scrolls the page');
  // Once a key is chosen, the same keys move it.
  click(page, 'key-B');
  page.listeners.get('side:keydown')(ev({ key: 'End' }));
  assert.equal(panel.dataset.insertion, 1);
});

test('the first lines say what the purple shear lines are, on the first tab and on card 01', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    assert.match(keyPanel(markup), lang === 'ja' ? /<p class="guide">[^<]*紫の点線はシアライン（内筒と外筒の境目）で、板がこの線をまたいでいると内筒は回りません。鍵の縁のでこぼこの山を鍵山、鍵山の高さの段階（1〜5）を段と呼びます。<\/p>/ : /<p class="guide">[^<]*The purple dashes are the shear lines \(the boundaries between the plug and the housing\); while a wafer crosses one, the plug cannot turn\. The raised parts along the edges of the key are its cuts, and how high a cut is \(1 to 5\) is its step\.<\/p>/);
  }
  const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(read('content.js'), ctx);
  const card = ctx.WaferContent.learning('ja').match(/<article class="card theory-card" id="theory-01"[\s\S]*?<\/article>/)[0];
  assert.match(card, /<p class="small">図の紫の点線はシアライン（内筒と外筒の境目）です。板がこの線をまたいでいると、内筒は回りません。<\/p>/);
});

test('tools: the order of pinching is chosen by the turning direction and the variation of the lock (examples 1 and 2)', () => {
  for (const lang of ['ja', 'en']) {
    const tool = toolPanel(boot(lang).markup());
    assert.match(tool, lang === 'ja' ? /<summary>挟まれる順<wbr>（回す方向と<wbr>錠前のばらつき）<\/summary>/ : /<summary>Order of pinching \(direction and variation\)<\/summary>/);
    assert.match(tool, lang === 'ja' ? /<span>錠前のばらつき<\/span><select id="tool-layout"><option value="a">例1<\/option><option value="b">例2<\/option>/ : /<span>Variation<\/span><select id="tool-layout"><option value="a">Example 1<\/option><option value="b">Example 2<\/option>/);
    assert.match(tool, lang === 'ja' ? /回す向きのすき間がいちばん小さい板が先に挟まれます。例を変えると、ばらつき方の違う別の錠前になり、挟まれる順も変わります。/ : /the wafer with the least room in the turning direction is pinched first\. Another example is another lock with different variation/);
    assert.doesNotMatch(tool, /配置|[Ll]ayout [AB]|いちばんずれている/);
  }
});

test('tools, half diamond: pressed toward its back as the first stroke, with or without tension, the status says to turn the tip over', () => {
  for (const lang of ['ja', 'en']) {
    for (const on of [true, false]) {
      const page = boot(lang, { reduce: true });
      click(page, 'tab-tool');
      click(page, 'tool-kind-half-diamond');
      if (on) tension(page, true);
      // The whole stroke ends outside the lock, where the half diamond no longer rakes.
      rakeKey(page, 'ArrowUp');
      assert.equal(text(page, 'tool-body'), lang === 'ja' ? '先（山）が下を向いているので、上の縁はかけません。「先：上｜下」で上に切り替えてください。' : 'The tip (the peak) points down, so it cannot rake the upper edges. Switch “Tip” to Up.');
    }
  }
});

test('tools, half diamond: one wafer at a time as the hook, and raking on the side of its peak', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  click(page, 'tool-kind-half-diamond');
  const panel = page.elements.get('panel-tool');
  tension(page, true);
  // The switch for the tip stays; no meter, no force of the tension (that of the ball works).
  assert.deepEqual([page.elements.get('tool-facing-row').hidden, page.elements.get('tool-meter').hidden, page.elements.get('tool-band-wrench').hidden], [false, true, true]);
  // The arrow key toward the peak (down at first) rakes the lower edges: wafer 3 is set.
  rakeKey(page, 'ArrowDown');
  assert.equal(panel.dataset.setCount, 1);
  assert.match(text(page, 'tool-body'), /ハーフダイヤモンド|3番の板がそろって/);
  assert.doesNotMatch(toolText(page).join(''), /ボール/);
  // Toward its flat back (up), it presses nothing, and the status says so.
  rakeKey(page, 'ArrowUp');
  assert.equal(panel.dataset.setCount, 1);
  assert.equal(text(page, 'tool-body'), '先（山）が下を向いているので、上の縁はかけません。「先：上｜下」で上に切り替えてください。');
  // It stays until the right move: again toward the back, the same words.
  rakeKey(page, 'ArrowUp');
  assert.match(text(page, 'tool-body'), /^先（山）が下を向いているので/);
  // Turned over (up), the up arrow rakes the upper edges: wafer 1, pinched next, needs the lower ones.
  page.listeners.get('tool-facing-up:click')({ target: { closest() { return null; } } });
  assert.doesNotMatch(text(page, 'tool-body'), /^先（山）が/);
  rakeKey(page, 'ArrowUp');
  assert.equal(panel.dataset.result, 'wrong 1');
  // The words say to turn the tip over (not just to rake up and down in turn).
  assert.equal(text(page, 'tool-body'), 'このかきでは、そろった板はありませんでした。いま挟まれている板は、反対の縁をかくと動く板です。「先：上｜下」を切り替えて、反対の縁をかいてみてください。');
  assert.equal(page.elements.get('tool-aha-text').textContent, 'ハーフダイヤモンドは山の向いた側の縁だけをかきます。反対の縁は「先」を切り替えてかきます。');
  page.listeners.get('tool-facing-down:click')({ target: { closest() { return null; } } });
  rakeKey(page, 'ArrowDown');
  assert.equal(panel.dataset.setCount, 2);
  // A numbered circle puts it into one window, as the hook.
  page.listeners.get('tool-side:click')({ target: waferTarget(3) });
  assert.deepEqual([panel.dataset.raking, panel.dataset.pick], [false, 4]);
  // In one window its back pushes a wafer, as the hook's does; the note says raking is another matter.
  keyWafer(page, 1, 'ArrowUp');
  assert.equal(panel.dataset.push, 'back');
  assert.equal(page.elements.get('tool-aha-text').textContent, '窓に入れて1枚ずつ動かすときは、フックと同じく背でも板を押せます。かくときは、山の向いた側の縁しかかけません。');
});

test('tools: the switch "Show wrench" in the front view, on at first and not saved', () => {
  const page = boot('ja', { reduce: true });
  click(page, 'tab-tool');
  const panel = page.elements.get('panel-tool');
  const last = () => page.drawn.filter(s => !s.meter && 'wrenchSwitch' in s).at(-1);
  assert.deepEqual([panel.dataset.wrench, last().showWrench, last().wrenchSwitch], [true, true, true]);
  const toggle = { closest: selector => (selector === '[data-part="wrench-toggle"]' ? {} : null) };
  page.listeners.get('tool-front:click')({ target: toggle });
  assert.deepEqual([panel.dataset.wrench, last().showWrench], [false, false]);
  // Space and Enter switch it too; other keys and other places do not.
  page.listeners.get('tool-front:keydown')({ key: ' ', target: toggle, preventDefault() {} });
  assert.equal(panel.dataset.wrench, true);
  page.listeners.get('tool-front:keydown')({ key: 'Enter', target: toggle, preventDefault() {} });
  assert.equal(panel.dataset.wrench, false);
  page.listeners.get('tool-front:keydown')({ key: 'a', target: toggle, preventDefault() {} });
  page.listeners.get('tool-front:click')({ target: { closest() { return null; } } });
  assert.equal(panel.dataset.wrench, false);
  // Only the language and the theme are saved.
  assert.ok(Object.keys(page.saved).every(k => /^wafer-tumbler-(lang|theme)$/.test(k)), Object.keys(page.saved).join(' '));
});

test('tools, ball pick: the English status texts read as sentences', () => {
  const page = boot('en', { reduce: true });
  click(page, 'tab-tool');
  click(page, 'tool-kind-ball');
  assert.equal(text(page, 'tool-body'), 'First, apply tension (a force that turns the plug) with the switch above. A magenta tension wrench rests on both ends of the keyway. Then rake: ① put it in to the back, ② press it up or down, ③ draw it out.');
  assert.equal(text(page, 'tool-how'), '① Drag the pick in (to the right). ② Press it up or down. ③ Draw it toward you (to the left). Its tip rakes the edges of the windows and moves the wafers; the harder you press, the more firmly it rakes.');
  tension(page, true);
  page.listeners.get('tool-hint:change')({ target: { checked: true } });
  assert.equal(text(page, 'tool-body'), 'One of the wafers not set yet has its end pressed against the side of its groove: it is pinched. Rake the wafers with the ball. The pinched one now is wafer 3; raking the lower edges moves it toward the middle.');
  rakeKey(page, 'ArrowDown');
  assert.equal(text(page, 'tool-body'), 'Wafer 3 has lined up and is set. The plug turned a little, and both ends of the wafer now rest on the inner surface of the housing. The pinched one now is wafer 1; raking the lower edges moves it toward the middle.');
  rakeKey(page, 'ArrowUp');
  assert.equal(text(page, 'tool-body'), 'The pinched one, wafer 1, lines up when moved down, so raking the upper edges did not move it. Rake the lower edges next.');
  rakeKey(page, 'ArrowDown', true);
  assert.equal(text(page, 'tool-body'), 'Wafer 1 is pulled in too far, and its other end is out in the lower groove. Pressed firmly, the ball takes the pinched wafer past the middle. Rake the upper edges to push it back, or take the tension off.');
  click(page, 'tool-strength-heavy');
  rakeKey(page, 'ArrowUp');
  assert.equal(text(page, 'tool-body'), 'The ball, pressed lightly, raked the upper edges of wafer 1, but the tension is heavy, so it was too stiff to move. Set the tension to light, or press firmly as you rake.');
  assert.equal(text(page, 'tool-aha-text'), 'That heavy tension makes the pinched wafer too stiff to move is not from a source but an inference of this model.');
});
test('numbers of four digits or more are written with a comma, in both languages', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup().replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(markup, /(?<![\d,.#A-Za-z])\d{4,}(?=\s*(通り|possible|ways|key differs))/, lang);
  }
});