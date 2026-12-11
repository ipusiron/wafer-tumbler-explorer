'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// content.js on its own: the cards, the questions, and their links.
function content() {
  const context = {};
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(read('content.js'), context);
  return context.WaferContent;
}
const T = content();
const pad = n => String(n).padStart(2, '0');
const cardsOf = html => [...html.matchAll(/<article class="card theory-card" id="theory-(\d\d)"[\s\S]*?<\/article>/g)];
const textOf = html => html.replace(/<wbr>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&');

for (const lang of ['ja', 'en']) {
  test('Learn: twenty to thirty-two cards in four groups, each with a drawing or a table, in ' + lang, () => {
    const html = T.learning(lang);
    const cards = cardsOf(html);
    assert.equal(cards.length, T.cardCount);
    assert.ok(T.cardCount >= 20 && T.cardCount <= 32, String(T.cardCount));
    cards.forEach((m, i) => {
      assert.equal(m[1], pad(i + 1));
      assert.match(m[0], /<svg class="theory-svg" data-example="[a-z]+" role="img" aria-label="[^"]+"><\/svg>|<table class="card-table">/, m[1]);
      // The way back to a question is there on every card, hidden until it is needed.
      assert.match(m[0], new RegExp('<a class="quiz-back" id="theory-back-' + m[1] + '" href="#panel-quiz" hidden></a>'));
    });
    assert.equal((html.match(/<section class="theory-group"/g) || []).length, 4);
    // Every drawing named on a card is one the diagrams can draw.
    const known = ['parts', 'sides', 'open', 'wrong', 'keyway', 'pinched', 'offsets', 'set', 'overset', 'hook', 'rake', 'wrenches', 'serrated', 'snowman', 'snake', 'pin', 'count', 'blade'];
    for (const m of html.matchAll(/data-example="([a-z]+)"/g)) assert.ok(known.includes(m[1]), m[1]);
  });

  test('Learn: each card has two to four sentences, in ' + lang, () => {
    for (const m of cardsOf(T.learning(lang))) {
      // The paragraphs of the card, not the note in small type or the table.
      const body = [...m[0].matchAll(/<p>([\s\S]*?)<\/p>/g)].map(p => textOf(p[1])).join(' ');
      const count = lang === 'ja' ? (body.match(/。/g) || []).length : (body.match(/[.?!](\s|$)/g) || []).length;
      assert.ok(count >= 2 && count <= 4, m[1] + ': ' + count + ' ' + body);
      // Read in short pieces: one or two sentences to a paragraph.
      for (const p of m[0].matchAll(/<p>([\s\S]*?)<\/p>/g)) {
        const t = textOf(p[1]), n = lang === 'ja' ? (t.match(/。/g) || []).length : (t.match(/(?<!\bNo)[.?!](\s|$)/g) || []).length;
        assert.ok(n >= 1 && n <= 2, m[1] + ': ' + t);
      }
    }
    // The explanations of the quiz too: one or two sentences to a line.
    for (const m of T.quizPage(lang).matchAll(/<p class="quiz-right">([\s\S]*?)<\/p>/g)) {
      for (const line of m[1].replace(/<b>[\s\S]*?<\/b>/, '').split(/ ?<br>/)) {
        const t = textOf(line), n = lang === 'ja' ? (t.match(/。/g) || []).length : (t.match(/(?<!\bNo)[.?!](\s|$)/g) || []).length;
        assert.ok(n >= 1 && n <= 2, t);
      }
    }
  });

  test('Learn: the four cards on the tools are separate cards, in ' + lang, () => {
    const titles = cardsOf(T.learning(lang)).map(m => textOf(m[0].match(/<h3>([\s\S]*?)<\/h3>/)[1]).replace(/\s+/g, ' ').trim());
    const want = lang === 'ja'
      ? [/フックピックで1枚ずつ（バインド＆フィール解錠）/, /ボール・ハーフダイヤモンド・ダイヤモンドでかく（レーキング）/, /ボール・ダイヤモンドは裏返しがいらない/, /ピンテンションとダブルサイドテンション/]
      : [/One at a time with a hook pick \(single picking\)/, /Raking with a ball, a half diamond, or a diamond/, /No need to turn a ball or a diamond over/, /L-shaped and double-sided tension wrenches/];
    const found = want.map(re => titles.findIndex(t => re.test(t)));
    assert.ok(found.every(i => i >= 0), JSON.stringify(titles));
    assert.equal(new Set(found).size, 4);
    // The card on why there is an order of pinching shows the offsets, enlarged.
    const order = cardsOf(T.learning(lang)).find(m => /data-example="offsets"/.test(m[0]));
    assert.ok(order);
    // Room in the slot and small differences in making; the order and the tilt are in the note.
    assert.match(textOf(order[0]), lang === 'ja' ? /少しすき間をもって動きます[\s\S]*回す向きのすき間がいちばん小さい板が先に当たり[\s\S]*模型では傾きは入れていません/ : /a little room on both sides[\s\S]*the least room in the turning direction touches first[\s\S]*The model leaves the tilt out/);
    assert.doesNotMatch(textOf(order[0]), /類推|inferred|borrowed/);
    // The last card links to Day133 and Day134 in a new tab.
    const last = cardsOf(T.learning(lang)).at(-1)[0];
    assert.match(last, /<a href="https:\/\/ipusiron\.github\.io\/pin-tumbler-explorer\/" target="_blank" rel="noopener">Pin Tumbler Explorer<\/a>/);
    assert.match(last, /<a href="https:\/\/ipusiron\.github\.io\/disc-detainer-explorer\/" target="_blank" rel="noopener">Disc Detainer Explorer<\/a>/);
  });

  test('Learn: every link out of the page opens a new tab without access to this page, in ' + lang, () => {
    const html = T.learning(lang) + T.quizPage(lang);
    const external = [...html.matchAll(/<a href="(https?:[^"]+)"([^>]*)>/g)];
    assert.ok(external.length >= 10);
    for (const m of external) {
      assert.match(m[2], /target="_blank"/, m[1]);
      assert.match(m[2], /rel="noopener( noreferrer)?"/, m[1]);
    }
    // Inside the page, only links to cards, to the quiz, and back.
    for (const m of html.matchAll(/<a ([^>]*)href="#([^"]+)"/g)) assert.match(m[2], /^(theory-\d\d|panel-quiz)$/);
  });

  test('Quiz: about twenty questions in four groups, each with the card that answers it, in ' + lang, () => {
    const answers = T.quiz(lang), html = T.quizPage(lang);
    assert.equal(answers.length, T.questionCount);
    assert.ok(answers.length >= 18 && answers.length <= 30, String(answers.length));
    assert.equal((html.match(/<fieldset class="quiz-item"/g) || []).length, answers.length);
    assert.equal((html.match(/<section class="theory-group" aria-labelledby="quiz-group-\d"/g) || []).length, 4);
    const cards = new Set(cardsOf(T.learning(lang)).map(m => m[1]));
    answers.forEach((a, q) => {
      assert.ok(cards.has(a.card), 'question ' + (q + 1) + ' card ' + a.card);
      assert.ok([0, 1, 2].includes(a.correct));
      assert.match(html, new RegExp('<a class="quiz-review" id="quiz-review-' + q + '" href="#theory-' + a.card + '">'));
      for (let j = 0; j < 3; j++) assert.match(html, new RegExp('id="quiz-opt-' + q + '-' + j + '"'));
    });
    // The right answers are spread out, never three in a row at the same place.
    const at = answers.map(a => a.correct);
    for (let i = 2; i < at.length; i++) assert.ok(!(at[i] === at[i - 1] && at[i] === at[i - 2]), 'questions ' + (i - 1) + ' to ' + (i + 1));
    for (const k of [0, 1, 2]) assert.ok(at.filter(v => v === k).length >= 6, 'answer ' + k);
  });
}

test('Quiz: the same cards and answers in both languages', () => {
  assert.deepEqual(T.quiz('ja').map(a => [a.card, a.correct]), T.quiz('en').map(a => [a.card, a.correct]));
  const ja = cardsOf(T.learning('ja')).map(m => (m[0].match(/data-example="([a-z]+)"/) || [])[1] || 'table');
  const en = cardsOf(T.learning('en')).map(m => (m[0].match(/data-example="([a-z]+)"/) || [])[1] || 'table');
  assert.deepEqual(ja, en);
});

test('Quiz: the questions that ask what will happen, and the review of pin tumbler locks', () => {
  const ja = textOf(T.quizPage('ja'));
  for (const re of [/1番の板（上の溝へ出る板）は、ピックで上と下のどちらへ動かすとそろいますか。/, /テンションを抜くと、段差に乗った板はどうなりますか。/, /4段から5段にすると、現実的な鍵違い数はどうなりますか。/,
    /テンションをかけずに板をそろえてからピックを離すと/, /真ん中より先へ動かすと/, /フォールスセットが起きにくいとされるのはなぜですか。/, /ギザギザがあると、ピッキングのとき何が起きやすくなりますか。/, /鍵違い数は何通りですか。/]) assert.match(ja, re);
  // No pick gun, bump key, or anti-picking pin: they do not carry over to a wafer lock.
  // Anti-picking wafers (serrated) have a card of their own.
  assert.doesNotMatch(T.learning('ja') + T.quizPage('ja') + T.learning('en') + T.quizPage('en'), /バンプ|ピックガン|アンチピッキングピン|bump|pick gun|anti-picking pin/i);
  // One name for a false set, as in Day133: フォールスセット (偽のセット only once, in brackets).
  assert.equal((textOf(T.learning('ja') + T.quizPage('ja')).match(/偽のセット/g) || []).length, 1);
  assert.match(textOf(T.learning('ja')), /「フォールスセット（偽のセット）」と呼びます。[\s\S]*ギザギザのある板（アンチピッキングディスク）では起きやすくなります。/);
});

test('Learn and Quiz: the writing rules', () => {
  const ja = textOf(T.learning('ja') + T.quizPage('ja') + T.help('ja'));
  // Words that read as translated or as advertising.
  assert.doesNotMatch(ja, /効く|効か|走る|照合|突き合わせ|断定|構図|落とし穴|潰す|潰し|踏み込|おすすめ/);
  // No space between Japanese and Latin letters or numbers.
  for (const s of [T.learning('ja'), T.quizPage('ja')]) {
    for (const m of s.matchAll(/<(p|legend|td|th|h3|li|caption)\b[^>]*>([^<]*)/g)) {
      assert.doesNotMatch(m[2], /[ぁ-んァ-ヶー一-龠々（）、。] [A-Za-z0-9]|[A-Za-z0-9] [ぁ-んァ-ヶー一-龠々（）、。]/, m[2]);
    }
  }
  // A wafer lined up under tension "is set" (段差に乗る); "stay" (残る) is not used in that sense.
  const app = read('app.js');
  assert.doesNotMatch(ja + app, /残った板|「残る」|5枚とも残|真ん中で残/);
  assert.doesNotMatch(textOf(T.learning('en') + T.quizPage('en') + T.help('en')) + app, /\bstaying\b|This is called staying|Wafers staying/);
  assert.match(ja, /これを「段差に乗る」と呼びます。/);
  assert.match(ja, /ここでいう段差は外筒の溝の縁の横のことで、鍵の段とは別です。/);
  // The wrenches by the names in use: ピンテンション (L-shaped) and ダブルサイドテンション (double-sided), never 人型 or L型.
  const shown = ['app.js', 'content.js', 'diagrams.js', 'README.md', 'README.en.md'].map(read).join('\n');
  assert.doesNotMatch(shown, /人型|人の字|L型|[Tt]wo-pronged|shaped like 人/);
  assert.match(ja, /ピンテンション（先がL字の1本のテンションレンチ）/);
  assert.match(ja, /ダブルサイドテンション（二股テンション）/);
  // Hard words are explained where they first appear.
  for (const re of [/推論（資料にはなく、作りから考えたこと）/, /類推（ピンタンブラー錠で言えることが、たぶん同じだろうと考えたこと）/, /公差：作るときに許す、わずかな寸法の違い/, /侵入盗（家や店に入って物を盗む犯罪）/, /公布（できた法律を広く知らせること）/, /食い違います（合いません）/]) assert.match(ja, re);
  // So are the names of parts and locks that appear only once.
  for (const re of [/ダミー溝付きディスク（[^）]+）/, /ハーフディスク（[^）]+）/, /シャフト（ピックの細長い軸）/, /デッドボルト（[^）]+）/, /カムロックは、鍵を回すと/]) assert.match(ja, re);
  assert.match(read('app.js'), /サイドバー（内筒と外筒の境目をまたいで内筒を止める棒）/);
  // The help names all four picks where it says what the tool does, and
  // says plainly which notes hold for which pick.
  const help = { ja: textOf(T.help('ja')), en: textOf(T.help('en')) };
  assert.match(help.ja, /道具で開ける：[^。]*4つのピック[^。]*。\s*フックは[^。]*ボールとダイヤモンドは[^。]*ハーフダイヤモンドはその両方/);
  assert.match(help.en, /Open with tools: [^.]*four picks[^.]*\.\s*The hook[^.]*ball pick and the diamond[^.]*half diamond does both/);
  assert.doesNotMatch(help.ja + help.en, /組ごとに|for each pair/);
  // Card 27 says why the heights 3, 4, and 5 are the ones that are not risky.
  assert.match(ja, /高さhを刻むと残る幅はh＋h目盛り[^。]*高さ2の4目盛りは刃の幅の半分（5\.5目盛り）以下なので危険、高さ3の6目盛りは危険ではありません/);
  // ...and shows where its numbers come from: powers in the table, and the heights used with k steps.
  assert.match(ja, /4⁵＝1,024\s*1,024−243＝781\s*3⁵＝243/);
  assert.match(ja, /段の数がkのとき、この模型は浅いほうから高さ6−k〜5を使います/);
  assert.match(textOf(T.learning('en')), /4⁵ = 1,024\s*1,024 − 243 = 781\s*3⁵ = 243/);
  assert.match(textOf(T.learning('en')), /cutting height h leaves h \+ h marks: height 2 leaves 4 marks, half the blade \(5\.5 marks\) or less, so it is risky, while height 3 leaves 6/);
  // English is American: no British spellings.
  const en = textOf(T.learning('en') + T.quizPage('en'));
  assert.doesNotMatch(en, /colour|centre|behaviour|organis|recognis|metre\b|grey\b/i);
  // The English pages carry no Japanese text (a Japanese line cannot break between words).
  assert.doesNotMatch(en, /[ぁ-んァ-ヶ一-龠]/);
  // The public files carry no working notes.
  const files = ['app.js', 'content.js', 'diagrams.js', 'core.js', 'style.css', 'index.html', 'README.md', 'README.en.md'].map(read).join('\n');
  assert.doesNotMatch(files, /試作|プロトタイプ|作者の指摘|本人|渚|D:\/|C:\\\\|scratchpad/);
});

// A small stand-in for the SVG DOM, enough to draw every card and look at
// what is left in each drawing.
function node(tag) {
  const self = {
    tag, attrs: {}, childNodes: [], textContent: '',
    setAttribute(k, v) { self.attrs[k] = String(v); },
    getAttribute(k) { return Object.hasOwn(self.attrs, k) ? self.attrs[k] : null; },
    removeAttribute(k) { delete self.attrs[k]; },
    appendChild(child) { child.parent = self; self.childNodes.push(child); return child; },
    insertBefore(child, ref) { self.childNodes = self.childNodes.filter(c => c !== child); child.parent = self; self.childNodes.splice(self.childNodes.indexOf(ref), 0, child); return child; },
    replaceChildren() { self.childNodes = []; },
    remove() { if (self.parent) self.parent.childNodes = self.parent.childNodes.filter(c => c !== self); },
    all() { return self.childNodes.flatMap(c => [c].concat(c.all())); },
    querySelectorAll() { return self.all(); },
    querySelector(selector) {
      const part = selector.match(/data-part="([^"]+)"/);
      if (selector === ':scope > rect') return self.childNodes.find(c => c.tag === 'rect') || null;
      return self.all().find(c => part && c.attrs['data-part'] === part[1]) || null;
    }
  };
  return self;
}

test('Learn: every drawing is drawn in both languages and has no control in it', () => {
  const context = { document: { createElementNS: (ns, tag) => node(tag) } };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(read('core.js'), context);
  vm.runInContext(read('diagrams.js'), context);
  const D = context.WaferDiagrams;
  for (const lang of ['ja', 'en']) {
    for (const name of D.LEARNING_FIGURES) {
      const svg = node('svg');
      svg.setAttribute('aria-label', 'card ' + name);
      D.renderLearning(svg, name, lang);
      assert.equal(svg.getAttribute('role'), 'img', name);
      assert.equal(svg.getAttribute('aria-label'), 'card ' + name);
      assert.equal(svg.getAttribute('aria-labelledby'), null, name);
      assert.ok(svg.all().length > 10, name);
      for (const c of svg.all()) {
        for (const a of ['tabindex', 'role', 'aria-label', 'aria-pressed', 'data-key-drag', 'data-tool-drag']) assert.equal(c.getAttribute(a), null, name + ' ' + a);
      }
    }
  }
  // The offsets are drawn tilted as the model values, each its own way.
  const svg = node('svg');
  D.renderLearning(svg, 'offsets', 'ja');
  const tilts = svg.all().filter(c => c.attrs['data-part'] === 'offset-wafer').map(c => Number(c.attrs['data-tilt']));
  assert.deepEqual(tilts, Array.from(context.WaferCore.TOOL_OFFSETS.a, o => o * 14));
  assert.deepEqual(svg.all().filter(c => c.attrs['data-part'] === 'offset-order').map(c => c.textContent), ['2番目', '4番目', '1番目', '3番目', '5番目']);
  // The wrenches: the L-shaped one meets two wafers; the double-sided one meets none.
  const w = node('svg');
  D.renderLearning(w, 'wrenches', 'ja');
  assert.equal(w.all().filter(c => c.attrs['data-part'] === 'wrench-hit').length, 2);
  assert.equal(w.all().filter(c => c.attrs['data-part'] === 'wrench-joint').length, 1);
});

test('Learn: the facts with sources are written as the sources give them', () => {
  const ja = textOf(T.learning('ja'));
  // The law, as in the official text (e-Gov): its name and number, and what it bans.
  assert.match(ja, /特殊開錠用具の所持の禁止等に関する法律（平成15年法律第65号）/);
  assert.match(ja, /業務などの正当な理由のない特殊開錠用具の所持が禁じられました/);
  // The patent example of a reversible key, the catalog numbers, and the count of the model.
  assert.match(ja, /幅約8mmの鍵で上下の刻みの間を4mmより大きく保つ/);
  assert.match(ja, /100〜700通り/);
  assert.match(ja, /5×5×5×5×5＝3,125通り/);
  // Nothing unconfirmed: no date of a maker ending production, no 1890 British patent, no formula of key differs from a manuscript.
  assert.doesNotMatch(ja + textOf(T.learning('en')), /1890|製造中止|discontinued|2n−1|2n-1/);
  // No product of MIWA.
  assert.doesNotMatch(T.learning('ja') + T.learning('en') + T.quizPage('ja') + T.quizPage('en'), /MIWA|美和/);
});
