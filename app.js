(function () {
  'use strict';
  const C = globalThis.WaferCore, D = globalThis.WaferDiagrams, T = globalThis.WaferContent;
  const $ = (id) => document.getElementById(id);
  const presets = { A: [3, 5, 1, 4, 3], B: [3, 5, 2, 4, 3], C: [3, 5, 3, 4, 3] };
  // The tabs: id, name (Japanese, English), and the short name shown below
  // 415px wide (Japanese, English). The full name is always read aloud.
  const TABS = [['key','鍵で<wbr>開ける','Open with a&nbsp;key','鍵','Key'],['tool','道具で<wbr>開ける','Open with tools','道具','Tools'],['compare','鍵を<wbr>比べる','Compare keys','比べる','Compare'],['count','鍵違いを<wbr>数える','Count key&nbsp;differs','数える','Count'],['learn','座学','Learn','座学','Learn'],['quiz','確認問題','Quiz','問題','Quiz']];
  // The views of the diagram: id, name (Japanese, English). From 1024px both
  // are shown side by side and the switch is not offered. The front view
  // shows either the chosen wafer or the keyway (the "look" switch).
  const VIEWS = [['side','横から','Side'],['front','正面から','Front']];
  // Which way the tip of the pick points, chosen by hand (down at first).
  const FACING = [['up','上','Up'],['down','下','Down']];
  // "Open with tools": the tool, and for the ball pick the force of the
  // tension (shown by the wrench once tension is applied). Each: id, name
  // (Japanese, English). How hard the ball presses comes from the drag.
  // Hook and half diamond move one wafer at a time; ball and diamond rake.
  // Shown two by two (one row for each way of moving).
  const TOOL_CHOICES = [['hook','フック','Hook'],['half-diamond','ハーフダイヤ','Half diamond'],['ball','ボール','Ball'],['diamond','ダイヤ','Diamond']];
  const STRENGTH = [['light','弱','Light'],['heavy','強','Heavy']];
  // The two kinds of key: id, name (Japanese, English). The reversible key is the default.
  const KINDS = [['reversible','リバーシブルの鍵（裏返しても使える）','Reversible key (works either way up)'],['split','片側ずつ刻んだ鍵','Cut on one edge per wafer']];
  // "Count key differs": three choices, each a group of two: id, group,
  // value, name (Japanese, English).
  const COUNT_GROUPS = [
    ['faces','錠前','Lock',[['single','片面','Single-sided'],['double','両面','Double-sided']]],
    ['orientation','板が出る側（上の溝か下の溝か）','Side the wafers stick out (upper or lower groove)',[['fixed','交互に決める','Take turns'],['free','板ごとに選ぶ','Either way, per wafer']]],
    ['keyType','鍵の種類','Kind of key',[['reversible','リバーシブルの鍵','Reversible key'],['split','片側ずつ<wbr>刻んだ鍵','Cut on one edge per wafer']]]
  ];
  // Numbers with a comma every three digits.
  const fmt = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // Only the language and the theme are saved.
  const read = (key, allowed, fallback) => {
    try { const value = localStorage.getItem('wafer-tumbler-' + key); return allowed.includes(value) ? value : fallback; }
    catch (_) { return fallback; }
  };
  const query = new URLSearchParams(location.search).get('lang');
  const state = {
    lang: ['ja', 'en'].includes(query) ? query : read('lang', ['ja', 'en'], 'ja'),
    theme: read('theme', ['light', 'dark'], matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    speed: 'normal', tab: 'key',
    // No key is chosen at first: the three keys are there to try.
    key: [...presets.B], preset: null, insertion: 0, angle: 0, selected: 2,
    phase: 'insert', playing: false,
    view: 'side', frontSeen: false, tried: { A: false, B: false, C: false },
    // The kind of key, whether it goes in upside down, and what the front
    // view shows (the wafer or the keyway). None of these is saved.
    keyType: 'reversible', flipped: false, look: 'wafer',
    open: { edit: false, slow: false, keyLegend: false, kind: false, compareLegend: false, toolOrder: false, toolLegend: false, countChoices: false },
    // "Open with tools": the tension, the wafers that stay, and the pick
    // (in core), how far the plug is turned with "Turn the plug" (angle),
    // the view, the hint, and whether the front view shows the wrench. None of this is saved.
    tool: { mech: C.createToolState(), angle: 0, moving: null, lastMove: null, view: 'side', hint: false, wrench: true, order: [], lastSet: null, note: '', checked: [] },
    // "Count key differs": the design of the lock and the key to count.
    count: { faces: 'double', orientation: 'fixed', keyType: 'reversible', steps: 5, wafers: 5 },
    // "Compare keys": the kind of key, and the lock with one wafer changed
    // (flip: the other way up; window: another step). Only one of the two
    // at a time. None of this is saved.
    change: { keyType: 'reversible', index: 2, flip: false, window: null }, changeNote: null, kindNote: false,
    // "Quiz": for each question, the wrong choices so far, whether it is
    // solved, and whether the first choice was right. quizBack is the
    // question or the card that a card was opened from. None of this is saved.
    quiz: T.quiz('ja').map(() => ({ wrong: [], right: false, first: false })), quizBack: null
  };
  const cut = () => ({ type: state.keyType, flipped: state.flipped });
  let raf = 0, last = null, keyDrag = null, toolDrag = null, toolGesture = false, autoToolFront = false;
  // A drag has just ended: the click that may follow must not choose a wafer.
  let keyGesture = false;
  // The key drawn in the small picture next to the number boxes, and the
  // kind of key drawn on the three key buttons.
  let previewKey = '', iconKind = '';
  // The front view was opened by "Turn the plug", so turning back returns
  // to the side view (as in Day133).
  let autoFront = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // From this width the side and front views sit next to each other.
  const wide = matchMedia('(min-width: 1024px)');
  // Below this width the front view leaves out its caption.
  const narrow = matchMedia('(max-width: 389px)');
  // Below this width the side view gets a taller strip for the numbers.
  const small = matchMedia('(max-width: 359px)');
  // Below these widths the count chart puts three, then two, wafers on each row.
  const slim = matchMedia('(max-width: 719px)'), tiny = matchMedia('(max-width: 479px)');
  // In this range the two drawings of "Compare keys" sit side by side, each
  // small: they are drawn larger, without the names of the parts.
  const pair = matchMedia('(min-width: 360px) and (max-width: 599px)');
  const U = (ja, en) => state.lang === 'ja' ? ja : en;
  const save = (name) => { try { localStorage.setItem('wafer-tumbler-' + name, state[name]); } catch (_) {} };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  const button = (id, ja, en, cls = '') => `<button type="button" id="${id}" class="${cls}">${U(ja, en)}</button>`;
  const svg = (id, cls = '') => `<svg id="${id}" class="${cls}" role="img"></svg>`;
  const setText = (id, value) => { const node = $(id); if (node.textContent !== value) node.textContent = value; };
  // A formula in a status text is wrapped with nw() and drawn in a span that
  // never breaks in the middle. Two formula parts that touch may break
  // between them.
  const NW = '\u0001', WN = '\u0002', nw = text => NW + text + WN;
  const setRich = (id, value) => {
    const node = $(id), plain = value.replace(/[\u0001\u0002]/g, '');
    if (node.textContent === plain) return;
    node.textContent = plain;
    if (plain === value) return;
    const parts = [];
    let joined = false;
    for (const piece of value.split(NW)) {
      const [formula, rest] = piece.includes(WN) ? piece.split(WN) : [null, piece];
      if (formula !== null) {
        if (joined) parts.push(document.createElement('wbr'));
        const span = document.createElement('span');
        span.className = 'nowrap'; span.textContent = formula; parts.push(span);
      }
      if (rest) parts.push(rest);
      joined = formula !== null && !rest;
    }
    node.replaceChildren(...parts);
  };
  const waferNames = (indexes) => {
    const numbers = indexes.map(i => i + 1);
    if (state.lang === 'ja') return numbers.map(v => v + '番').join(numbers.length > 2 ? '、' : 'と');
    if (numbers.length === 1) return 'wafer ' + numbers[0];
    if (numbers.length === 2) return 'wafers ' + numbers.join(' and ');
    return 'wafers ' + numbers.slice(0, -1).join(', ') + ', and ' + numbers[numbers.length - 1];
  };

  function shell() {
    document.documentElement.lang = state.lang;
    document.title = 'Wafer Tumbler Explorer — ' + U('鍵と板の動きでわかるディスクタンブラー錠の仕組み', 'How a key moves the wafers in a lock');
    document.querySelector('meta[name="description"]').content = U('ディスクタンブラー錠（英語ではwafer tumbler lock）の仕組みを、鍵と板の動きで確かめるシミュレーターです。図の中の鍵を自分で動かせます。', 'A simulator of how a wafer tumbler lock works, shown by how a key moves its wafers. Move the key in the diagram yourself.');
    document.documentElement.dataset.theme = state.theme;
    $('app').innerHTML = `
      <header><div class="header-inner"><div class="header-copy"><h1>Wafer Tumbler Explorer</h1><p class="subtitle">${U('鍵と板の動きでわかる<wbr>ディスクタンブラー錠の<wbr>仕組み', 'How a key moves the wafers in a lock')}</p></div><div class="header-actions">${button('language', state.lang === 'ja' ? 'EN' : 'JA', state.lang === 'ja' ? 'EN' : 'JA')}${button('theme', state.theme === 'dark' ? '☀' : '☾', state.theme === 'dark' ? '☀' : '☾', 'icon-button')}${button('help-open', '?', '?', 'icon-button')}</div></div></header>
      <main>
      <nav class="tabs" role="tablist" aria-label="${U('学習内容', 'Explore')}">${TABS.map(([id,ja,en,shortJa,shortEn])=>`<button role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${state.tab===id}" tabindex="${state.tab===id?0:-1}" aria-label="${U(ja,en).replace(/<wbr>/g,'').replace(/&nbsp;/g,' ')}"><span class="tab-long" aria-hidden="true">${U(ja,en)}</span><span class="tab-short" aria-hidden="true">${U(shortJa,shortEn)}</span></button>`).join('')}</nav>
      <section id="panel-key" class="panel" role="tabpanel" aria-labelledby="tab-key">
        <div class="card flow">
          <p class="guide">${U('合う鍵を入れると、なぜ錠前は開くのでしょうか。図の鍵を右へ動かして、板（ディスク）の動きを見てください。紫の点線はシアライン（内筒と外筒の境目）で、板がこの線をまたいでいると内筒は回りません。鍵の縁のでこぼこの山を鍵山、鍵山の高さの段階（1〜5）を段と呼びます。', 'Why does a lock open with the right key? Move the key in the diagram to the right and watch the wafers. The purple dashes are the shear lines (the boundaries between the plug and the housing); while a wafer crosses one, the plug cannot turn. The raised parts along the edges of the key are its cuts, and how high a cut is (1 to 5) is its step.')}</p>
          <div class="key-grid" role="radiogroup" aria-label="${U('試す鍵', 'Key to try')}">${Object.keys(presets).map(name=>`<button type="button" role="radio" id="key-${name}" class="key-choice" aria-checked="${state.preset===name}" tabindex="-1"><span class="key-choice-top">${svg('key-shape-'+name)}<span>${U('鍵','Key ')}${name}</span></span><small id="key-result-${name}"></small></button>`).join('')}</div>
          <div class="view-row"><label id="look-row" class="toggle-switch look-switch" for="front-look"><span class="look-name">${U('正面からの見た目','Front view shows')}</span><span class="look-side">${U('板','Wafer')}</span><input type="checkbox" role="switch" id="front-look" aria-label="${U('正面からの見た目を鍵穴にする','Show the keyway in the front view')}"><span class="switch-track" aria-hidden="true"></span><span class="look-side">${U('鍵穴','Keyway')}</span></label><div id="view-switch" class="view-switch" role="radiogroup" aria-label="${U('図の向き', 'Diagram')}">${VIEWS.map(([id,ja,en])=>`<button type="button" role="radio" id="view-${id}" data-view="${id}" aria-checked="false" tabindex="-1">${U(ja,en)}</button>`).join('')}</div></div>
          <div id="stage" class="stage" data-view="${state.view}" data-look="${state.look}">
            ${svg('side','stage-side')}${svg('front','stage-front')}${svg('keyway','stage-keyway')}${svg('key-mini','key-mini')}
          </div>
          <p id="keyway-note" class="small keyway-note" hidden>${U('鍵穴の奥の上と下の両方に板の端が見えれば、両面のディスクタンブラー錠です。ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。','If you see the ends of wafers both above and below, deep in the keyway, it is a double-sided wafer tumbler lock. In a pin tumbler lock, you see only the round tips of pins, and only above.')}</p>
          <div id="key-status" class="status status-fixed" role="status"><div class="status-head"><strong id="alignment"></strong><span id="key-custom" class="custom-key" hidden><span id="key-custom-name"></span><span id="key-custom-cuts" class="custom-key-cuts"></span></span></div><p id="reason"></p><p id="aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="aha-text"></span></p></div>
          <div class="actions">${button('key-action','鍵を入れる','Insert key')}<button type="button" id="turn-action" aria-describedby="key-why">${U('内筒を回す','Turn the plug')}</button></div>
          <p id="key-why" class="why"></p>
          <details id="key-legend"${state.open.keyLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="up">${U('青：上に出る板（1・3・5番）','Blue: wafer that sticks out upward (1, 3, 5)')}</span><span class="down">${U('橙：下に出る板（2・4番）','Orange: wafer that sticks out downward (2, 4)')}</span><span class="key">${U('金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）','Gold: key (dark edge = touches the wafer, pale edge = does not touch that wafer)')}${keySample()}</span><span class="groove">${U('灰色の網掛け：外筒の溝（上と下）','Gray hatching: grooves in the housing (above and below)')}</span><span class="shear">${U('紫の点線：シアライン（内筒と外筒の境目。上と下の2本）','Purple dashes: shear lines (where the plug meets the housing, above and below)')}</span><span class="spring">${U('灰色のばね：板を押すばね（正面の図だけに描く）','Gray spring: pushes a wafer (only in the front view)')}</span><span class="aligned-mark">${U('緑の丸：内筒の中に収まった板','Green circle: wafer inside the plug')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めている板','Red-brown ×: wafer stopping the plug')}</span></div>
            <p class="small">${U('ばねは正面からの図（板）で見えます。正面からの図（鍵穴）では、奥の板ほど暗く見え、入れた鍵は鍵穴の所の形を薄い金で描きます。','The springs can be seen in the front view of a wafer. In the front view of the keyway, wafers further back look darker, and the key is drawn as its cross-section in pale gold.')}</p>
          </div></details>
          <details id="key-kind"${state.open.kind?' open':''}><summary>${U('鍵の種類と向き', 'Kind of key and which way up')}</summary><div class="fold">
            <div id="kind-group" class="kind-group" role="radiogroup" aria-label="${U('鍵の種類','Kind of key')}">${KINDS.map(([id,ja,en])=>`<button type="button" role="radio" id="kind-${id}" aria-checked="${state.keyType===id}" tabindex="-1">${U(ja,en)}</button>`).join('')}</div>
            <label class="toggle-switch" for="key-flip"><input type="checkbox" role="switch" id="key-flip"><span class="switch-track" aria-hidden="true"></span><span class="toggle-label">${U('裏返して差す','Insert it upside down')}</span></label>
            <p class="small">${U('リバーシブルの鍵は裏返しても開き、片側ずつ刻んだ鍵は裏返すと開きません。種類や向きを変えると、鍵は錠前の外に戻ります。','A reversible key opens either way up; a key cut on one edge per wafer does not open upside down. Changing the kind or the way up moves the key back outside the lock.')}</p>
          </div></details>
          <details id="key-slow"${state.open.slow?' open':''}><summary>${U('鍵の位置と速さ', 'Key position and speed')}</summary><div class="fold">
            <div class="progress-control"><label class="progress-label" for="insertion"><span>${U('鍵の位置','Key position')}</span><output id="insertion-value">0%</output></label><input id="insertion" type="range" min="0" max="1000" step="1" value="0"></div>
            <div class="speed-row"><label for="speed">${U('動きの速さ','Speed')}</label><select id="speed"><option value="slow">${U('ゆっくり（奥まで4秒）','Slow (4 seconds)')}</option><option value="normal">${U('ふつう（奥まで1.5秒）','Normal (1.5 seconds)')}</option><option value="fast">${U('はやい（奥まで0.7秒）','Fast (0.7 seconds)')}</option></select>${button('reset','最初に戻す','Start over')}</div>
          </div></details>
          <details id="key-edit"${state.open.edit?' open':''}><summary>${U('自分で鍵を作る', 'Make your own key')}</summary><div class="fold">
            <p class="small">${U('数字は1〜5で、数字が大きいほど鍵山が高く、板を大きく引き込みます。番号は、鍵を入れる側から順に1番〜5番です。', 'Each number is from 1 to 5. A larger number makes that cut higher, and it pulls the wafer in further. The cuts are numbered 1 to 5 from the side where the key goes in.')}<span id="edit-edges"></span>${U('数字を変えると、鍵は錠前の外に戻ります。', ' Changing a number moves the key back outside the lock.')}</p>
            <div class="edit-preview">${svg('key-edit-shape')}</div>
            <div class="edit-grid">${state.key.map((v,i)=>`<label><span>${U(`${i+1}番`,`Cut ${i+1}`)}</span><span id="edge-name-${i}" class="edge-name"></span><input id="cut-${i}" type="number" min="1" max="5" step="1" value="${v}" inputmode="numeric"></label>`).join('')}</div>
            <p class="small">${U('この模型の鍵は、5×5×5×5×5＝3,125通りあります。この錠前に合うのは、そのうち1本だけです。', 'This model has 5×5×5×5×5 = 3,125 possible keys. Only one of them fits this lock.')}</p>
          </div></details>
          <p class="small">${U('図の番号の丸を押すと、その板を正面から見た図に替わります。','Select a numbered circle in the diagram to see that wafer from the front.')}</p>
        </div>
      </section>
      ${TABS.slice(1).map(([id])=>`<section id="panel-${id}" class="panel" role="tabpanel" aria-labelledby="tab-${id}">${id==='tool'?toolPanel():id==='count'?countPanel():id==='compare'?comparePanel():id==='learn'?T.learning(state.lang):T.quizPage(state.lang)}</section>`).join('')}
      </main><footer><p>© 2026 IPUSIRON</p><div class="footer-links"><a href="https://hackinglab.online/" target="_blank" rel="noopener noreferrer">${U('ハッキング・ラボ・オンライン','Hacking Lab Online')}</a><span class="footer-separator" aria-hidden="true"></span><a href="https://github.com/ipusiron/wafer-tumbler-explorer" target="_blank" rel="noopener noreferrer">GitHub</a></div></footer>
      <dialog id="help" aria-labelledby="help-title"><div class="dialog-head"><h2 id="help-title">${U('使い方','Help')}</h2><button id="help-close" type="button" class="icon-button" aria-label="${U('ヘルプを閉じる','Close help')}">×</button></div>${T.help(state.lang)}</dialog>`;
    $('theme').setAttribute('aria-label', U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));
    $('help-open').setAttribute('aria-label', U('ヘルプを開く','Open help'));
    $('language').setAttribute('aria-label',state.lang==='ja'?'Switch to English':'日本語に切り替える');
    $('speed').value = state.speed;previewKey = '';iconKind = '';
    // The button already says which key it is; the small picture adds nothing to read aloud.
    for (const name of Object.keys(presets)) $('key-shape-'+name).setAttribute('aria-hidden','true');
    bind(); render(); renderQuiz();
    // The drawings on the cards of "Learn" are drawn once for each language.
    document.querySelectorAll('.theory-svg').forEach(el=>D.renderLearning(el,el.dataset.example,state.lang));
  }

  // How to use the pick, under the status: the hook, the ball, or the half
  // diamond (which does both).
  function toolHow(kind) {
    if(kind==='half-diamond')return U('番号の丸を押すと、ピックの先がその板の窓に入り、上下にドラッグして板を1枚ずつ動かします。錠前の外から奥へ差し込み、山の向いた側へ押し当てて手前へ引くと、板をかきます。','Select a numbered circle to put the tip into that wafer’s window and drag it up or down to move one wafer. Or drag the pick in from outside the lock, press it toward its peak, and draw it out to rake.');
    if(C.toolRakes(kind))return U('①ピックを奥（右）へドラッグして差し込む ②上か下へ押し当てる ③手前（左）へ引く。ピックの先が窓の縁をかいて板が動き、大きく押し当てるほど強くかきます。','① Drag the pick in (to the right). ② Press it up or down. ③ Draw it toward you (to the left). Its tip rakes the edges of the windows and moves the wafers; the harder you press, the more firmly it rakes.');
    return U('番号の丸を押すと、ピックの先がその板の窓に入ります。ピックを上下にドラッグして板を動かし、1・3・5番は下へ、2・4番は上へ動かすとそろいます。','Select a numbered circle to put the tip of the pick into that wafer’s window. Drag the pick up or down to move the wafer: 1, 3, and 5 line up when moved down, 2 and 4 when moved up.');
  }
  // The "Open with tools" tab: a tension wrench and a hook pick.
  function toolPanel() {
    const sw=(id,ja,en)=>`<label class="toggle-switch" for="${id}"><input type="checkbox" role="switch" id="${id}"><span class="switch-track" aria-hidden="true"></span><span class="toggle-label">${U(ja,en)}</span></label>`;
    // A label and a pill of choices; hidden: shown only for the other tool.
    const pill=(id,ja,en,choices,hidden=false)=>`<div class="facing-row" id="${id}-row"${hidden?' hidden':''}><span class="facing-label" id="${id}-label">${U(ja,en)}</span><div id="${id}" class="view-switch facing-switch" role="radiogroup" aria-labelledby="${id}-label">${choices.map(([value,cja,cen])=>`<button type="button" role="radio" id="${id}-${value}" aria-checked="false" tabindex="-1">${U(cja,cen)}</button>`).join('')}</div></div>`;
    return `<div class="card flow">
          <p class="guide">${U('鍵がなくても開くのは、なぜでしょうか。テンションレンチでテンション（内筒を回す力）をかけながら、ピックで板を動かします。板をちょうど真ん中にそろえると、板の端が溝の横の段差に乗り、ばねに押されても戻らなくなります（段差に乗る）。','Why can a lock open with no key? Apply tension (a force that turns the plug) with a tension wrench, and move the wafers with a pick. Line a wafer up exactly in the middle, and its ends rest on the ledges beside the grooves, so the spring cannot push it back (the wafer is set).')}</p>
          <div class="tool-head">${pill('tool-kind','道具','Tool',TOOL_CHOICES)}${sw('tool-tension','テンションを<wbr>かける','Apply tension')}${sw('tool-hint','ヒント','Hint')}<div id="tool-view-switch" class="view-switch" role="radiogroup" aria-label="${U('図の切り替え', 'Diagram')}">${VIEWS.map(([id,ja,en])=>`<button type="button" role="radio" id="tool-view-${id}" aria-checked="false" tabindex="-1">${U(ja,en)}</button>`).join('')}</div></div>
          <div id="tool-stage" class="stage" data-view="side" data-look="wafer">${svg('tool-side','stage-side')}${svg('tool-front','stage-front')}<div id="tool-band" class="tool-band"><div id="tool-band-wrench" class="band-wrench" hidden>${pill('tool-strength','テンションの強さ','Tension',STRENGTH,true)}<p id="tool-strength-off" class="tool-band-note">${U('テンションをかけると、強さを選べます。','Apply tension to choose its force.')}</p></div><div class="band-pick"><div class="facing-row tip-row" id="tool-facing-row"><span class="facing-label" aria-hidden="true">${U('先','Tip')}</span><div id="tool-facing" class="view-switch facing-switch tip-switch" role="radiogroup" aria-label="${U('ピックの先','Pick tip')}">${FACING.map(([value,cja,cen])=>`<button type="button" role="radio" id="tool-facing-${value}" aria-checked="false" tabindex="-1">${U(cja,cen)}</button>`).join('')}</div></div><div id="tool-meter" class="press-meter" hidden><span class="press-meter-text"><span class="press-meter-name">${U('押し当てる<wbr>強さ','How hard')}</span><span class="press-meter-key">${U('赤線を<wbr>越えると強','Past red: firm')}</span></span><svg id="tool-meter-svg" class="press-meter-svg" role="img" aria-label="${U('押し当てる強さ（赤線を越えると強）','How hard it is pressed (past the red line: firm)')}"></svg></div></div></div></div>
          <div id="tool-status" class="status status-fixed" role="status"><strong id="tool-title"></strong><p id="tool-body"></p><p id="tool-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="tool-aha-text"></span></p></div>
          <div class="actions"><button type="button" id="tool-turn" aria-describedby="tool-why">${U('内筒を回す','Turn the plug')}</button>${button('tool-reset','最初に戻す','Start over')}</div>
          <p id="tool-why" class="why"></p>
          <p id="tool-how" class="small">${toolHow('hook')}</p>
          <details id="tool-order"${state.open.toolOrder?' open':''}><summary>${U('挟まれる順<wbr>（回す方向と<wbr>錠前のばらつき）','Order of pinching (direction and variation)')}</summary><div class="fold">
            <div class="tool-settings"><label for="tool-direction"><span>${U('回す方向（鍵穴の側から見て）','Turning direction (seen from the keyway)')}</span><select id="tool-direction"><option value="cw">${U('時計回り','Clockwise')}</option><option value="ccw">${U('反時計回り','Counterclockwise')}</option></select></label><label for="tool-layout"><span>${U('錠前のばらつき','Variation')}</span><select id="tool-layout"><option value="a">${U('例1','Example 1')}</option><option value="b">${U('例2','Example 2')}</option></select></label></div>
            <p class="small">${U('板ごとのすき間は加工のばらつきで少しずつ違い、テンションをかけると、回す向きのすき間がいちばん小さい板が先に挟まれます。例を変えると、ばらつき方の違う別の錠前になり、挟まれる順も変わります。回す方向や例を変えたときは、段差に乗っていた板がすべて元に戻ります。','The room around each wafer differs slightly from wafer to wafer, as no part is made perfectly, and with tension the wafer with the least room in the turning direction is pinched first. Another example is another lock with different variation, so the order of pinching changes too. When you change the direction or the example, every wafer that was set goes back.')}</p>
          </div></details>
          <details id="tool-legend"${state.open.toolLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="up">${U('青：上の溝に出る板（1・3・5番）','Blue: wafer in the upper groove (1, 3, 5)')}</span><span class="down">${U('橙：下の溝に出る板（2・4番）','Orange: wafer in the lower groove (2, 4)')}</span><span class="aligned-mark">${U('緑：段差に乗った板','Green: wafer that is set')}</span><span class="shear">${U('紫の点線：シアライン','Purple dashes: shear lines')}</span><span class="binding-mark">${U('赤茶の矢印：いま挟まれている板（ヒントのとき）','Red-brown arrow: wafer pinched now (with the hint)')}</span><span class="blocked-mark">${U('赤茶の×：引き込みすぎた板','Red-brown ×: wafer pulled in too far')}</span><span class="tried-mark">${U('灰色のチェック：試して、挟まれていなかった板（番号の丸の左上）','Gray check: wafer tried and not pinched (upper left of its circle)')}</span><span class="pick">${U('灰色の棒：ピック（正面の図では、ボール（丸）は丸のまま、ハーフダイヤモンドとダイヤモンドは細い縦の棒）','Gray rod: pick (in the front view, the ball (round) stays round; the half diamond and the diamond are thin upright bars)')}</span><span class="wrench">${U('マゼンタ：テンションレンチ（正面の図では「＞」、反時計回りは「＜」）','Magenta: tension wrench (“>” in the front view, “<” for counterclockwise)')}</span><span class="press-mark">${U('ピックの軸の小さな三角：ボールが押している向き（強いと赤茶）','Small triangle on the shaft: which way the ball presses (red-brown when firm)')}</span><span class="press-gauge">${U('縦のメーター「押し当てる強さ」：灰色の線から弱、赤茶の線を越えると強','Upright “How hard” meter: light from the gray line, firm past the red-brown line')}</span></div>
            <p class="small">${U('正面からの図では、テンションをかけたときだけ、板の通り道のずれ（挟まれる順を決める、加工のわずかなばらつき）と内筒の回りを大げさに描きます。テンションがなければ、板はまっすぐです。右下の「拡大」は、板の端と溝の所を大きくした図です。ピックとレンチの形のくわしい説明は、ヘルプ（?）にあります。','With tension, the front view draws the slot offset of the wafer (a slight difference in making that sets the order of pinching) and the turn of the plug much larger than they are. Without tension, each wafer is drawn straight. The “Zoom” box at the lower right shows the end of the wafer and its groove enlarged. The help (?) describes the shapes of the picks and the wrench in full.')}</p>
          </div></details>
          <p id="tool-note" class="small tool-warning">${U('挟まれる順やボールピックの動きは、この模型の教材上の決まりです。詳しくはヘルプ（?）を見てください。','The order of pinching and how the ball pick works are teaching rules of this model. See the help (?) for more.')}</p>
        </div>`;
  }

  // The "Compare keys" tab: a lock with one wafer changed, and the original
  // key in both locks.
  function comparePanel() {
    return `<div class="card flow">
          <p class="guide">${U('「鍵で開ける」では、鍵山（鍵の縁のでこぼこの山）が1か所違うだけで、錠前は開きませんでした。ここでは反対に、錠前の板を1か所だけ変えて、もとの鍵で開くかを比べます。板を逆さに入れたときは、鍵の種類で結果が変わります。','With “Open with a key,” a key that differed at just one cut did not open the lock. Here it is the other way round: change just one wafer of the lock and see whether the original key still opens it. When a wafer goes in upside down, the result depends on the kind of key.')}</p>
          <div class="count-row"><span class="count-label" id="change-label-kind">${U('鍵の種類','Kind of key')}</span><div id="change-kind" class="kind-group count-group" role="radiogroup" aria-labelledby="change-label-kind">${COUNT_GROUPS[2][3].map(([value,ja,en])=>`<button type="button" role="radio" id="change-kind-${value}" aria-checked="${state.change.keyType===value}" tabindex="-1">${U(ja,en)}</button>`).join('')}</div></div>
          <div class="count-row"><span class="count-label" id="change-label-number">${U('変える板','Wafer to change')}</span><div id="change-number" class="change-number" role="radiogroup" aria-labelledby="change-label-number">${[0,1,2,3,4].map(i=>`<button type="button" role="radio" id="change-number-${i}" aria-checked="${state.change.index===i}" tabindex="-1">${U(`${i+1}番`,`Wafer ${i+1}`)}</button>`).join('')}</div></div>
          <div class="change-actions">${button('change-flip','逆さに<wbr>入れる','Put it in upside down')}${button('change-lower','段を<wbr>下げる','Lower the step')}${button('change-higher','段を<wbr>上げる','Raise the step')}</div>
          <div class="compare-grid">
            <h3 class="compare-head"><span>${U('もとの錠前','Original lock')}</span><span id="change-value-before" class="compare-value"></span></h3>
            <div class="front-wrap">${svg('change-before')}</div>
            <h3 class="compare-head"><span id="change-after-name"></span><span id="change-value-after" class="compare-value"></span></h3>
            <div class="front-wrap">${svg('change-after')}</div>
          </div>
          <div id="change-status" class="status status-fixed status-count" role="status"><strong id="change-title"></strong><p id="change-body"></p><p id="change-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="change-aha-text"></span></p></div>
          <div class="actions">${button('change-original','もとの錠前に戻す','Back to the original lock')}</div>
          <details id="compare-legend"${state.open.compareLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="up">${U('青：上に出る板','Blue: wafer that sticks out upward')}</span><span class="down">${U('橙：下に出る板','Orange: wafer that sticks out downward')}</span><span class="key">${U('金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）','Gold: key (dark edge = touches the wafer, pale edge = does not touch that wafer)')}${keySample()}</span><span class="shear">${U('紫の点線：シアライン（内筒と外筒の境目）','Purple dashes: shear lines (where the plug meets the housing)')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めている板','Red-brown ×: wafer stopping the plug')}</span></div>
          </div></details>
          <p class="small">${U('2つの図は、選んだ番号の板を正面から見た図です。錠前は「鍵で開ける」と同じ5枚・5段の両面型で、どちらにも、もとの錠前に合う鍵を奥まで入れています。変えられるのは1か所だけです。','The two diagrams show the chosen wafer from the front. The lock is the same double-sided, five-wafer, five-step lock as in “Open with a key,” and both have the key for the original lock all the way in. Only one wafer can be changed at a time.')}</p>
          <p class="small">${U('板が1か所違えば、別の鍵でないと開かない錠前、つまり鍵違いになります。こうして組める錠前が全部で何通りあるか（鍵違い数）は、「鍵違いを数える」のタブで数えます。','If one wafer differs, the lock opens only with another key: it is a key differ. How many such locks can be made in all (the number of key differs) is counted in the “Count key differs” tab.')}</p>
        </div>`;
  }
  // The "Count key differs" tab: the choices, the chart, and the count.
  function countPanel() {
    const group = ([id,ja,en,options]) => `<div class="count-row"><span class="count-label" id="count-label-${id}">${U(ja,en)}</span><div id="count-${id}" class="kind-group count-group" role="radiogroup" aria-labelledby="count-label-${id}">${options.map(([value,vja,ven])=>`<button type="button" role="radio" id="count-${id}-${value}" aria-checked="${state.count[id]===value}" tabindex="-1">${U(vja,ven)}</button>`).join('')}</div></div>`;
    const range = (id,[lo,hi],ja,en,unitJa,unitEn) => `<label class="count-size"><span>${U(ja,en)}</span><select id="count-${id}">${Array.from({length:hi-lo+1},(_,i)=>lo+i).map(v=>`<option value="${v}">${U(v+unitJa,v+unitEn)}</option>`).join('')}</select></label>`;
    return `<div class="card flow">
          <div class="define" role="group" aria-labelledby="define-title">
            <h3 id="define-title">${U('鍵違いとは','What a key differ is')}</h3>
            <dl>${[['鍵違い','Key differ','鍵山の並びが違うために、別の鍵でないと開かない錠前どうしの違い。違う組み方1つを「1通り」と数える。','The difference between locks that open only with different keys, because the cuts are in a different order. Each different way of building the lock counts as one.'],
              ['鍵違い数','Number of key differs','1つの作り方の錠前で組める、鍵違いの全部の数。多いほど、たまたま同じ鍵で開く錠前に当たりにくい。','How many key differs one design of lock can be built with. The more there are, the less likely it is that another lock happens to open with the same key.'],
              ['段の数','Steps','鍵山の高さを何段階で作り分けるか。5段なら、1か所の高さは1〜5の5通り。','How many heights a cut can have. With 5 steps, each cut is one of the heights 1 to 5.']].map(([ja,en,dja,den])=>`<dt>${U(ja,en)}</dt><dd>${U(dja,den)}</dd>`).join('')}</dl>
          </div>
          <p class="guide">${U('「鍵を比べる」で見た「板が1か所違えば別の鍵」を、全部の組み方について数えます。下の選び方を変えて、鍵違い数が何通りになるかを見てください。','This counts, over every way of building the lock, what “Compare keys” showed: one wafer different means another key. Change the choices below and see how many key differs there are.')}</p>
          ${COUNT_GROUPS.map(group).join('')}
          <div class="count-sizes">${range('steps',C.STEP_RANGE,'段の数','Steps','段',' steps')}${range('wafers',C.WAFER_RANGE,'板の枚数','Wafers','枚',' wafers')}</div>
          <p id="count-why" class="small count-note"></p>
          <details id="count-choices"${state.open.countChoices?' open':''}><summary>${U('3つの選び方と鍵違い','The three choices and key differs')}</summary><div class="fold define">
            <dl>${[['片面・両面','Single- or double-sided','板が内筒の上だけに出るか、上と下の両方に出るか。片面では、どの板も上の溝へ出る。','Whether the wafers stick out only above the plug, or both above and below. On a single-sided lock, every wafer sticks out into the upper groove.'],
              ['板が出る側','Side the wafers stick out','両面のとき、それぞれの板を上の溝と下の溝のどちらへ出すか（板を表向きに入れるか、逆さに入れるか）。交互に決めた錠前では1通り、板ごとに選べる錠前では上と下の2通りがある。','On a double-sided lock, whether each wafer sticks out into the upper or the lower groove (whether it is put in one way up or upside down). A lock where they take turns has one way; a lock where each wafer can be chosen has two, upper and lower.'],
              ['鍵の種類','Kind of key','片側ずつ刻んだ鍵は、上の溝へ出る板を下の縁で、下の溝へ出る板を上の縁で動かすので、板が出る側の違いも鍵違いになる。リバーシブルの鍵は上下の縁に同じ鍵山があるので、板がどちらへ出ても同じ高さで当たり、出る側の違いは鍵違いにならない。','A key cut on one edge per wafer moves a wafer that sticks out into the upper groove with its lower edge, and one that sticks out into the lower groove with its upper edge, so the side is a key differ too. A reversible key has the same cuts on both edges, so a wafer meets the same height whichever side it sticks out on, and the side is not a key differ.'],
              ['数え方','How to count','1か所の選び方＝段の数×（出る側を選べて、鍵がそれを区別できるときだけ2）。鍵違い数は、それを板の枚数だけ掛けた数。','Ways for one wafer = the number of steps × (2, only when the side can be chosen and the key can tell it). The number of key differs is that, multiplied once for each wafer.']].map(([ja,en,dja,den])=>`<dt>${U(ja,en)}</dt><dd>${U(dja,den)}</dd>`).join('')}</dl>
          </div></details>
          <div class="count-chart">${svg('count-chart')}</div>
          <div id="count-status" class="status status-fixed status-count" role="status"><strong id="count-title"></strong><p id="count-body"></p><p id="count-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="count-aha-text"></span></p></div>
          <p class="small">${U('ここの数は、この模型の決まりで数えた値で、製品の資料の数ではありません。','These numbers follow the rules of this model; they are not figures from any product.')}</p>
          <div class="narrow" role="group" aria-labelledby="narrow-title">
            <h3 id="narrow-title">${U('いちばん細い所の幅','The narrowest part of the blade')}</h3>
            <div class="narrow-chart">${svg('narrow-chart')}</div>
            <p id="narrow-value" class="narrow-value"></p>
            <p id="narrow-why" class="small"></p>
            <p class="small">${U('残る幅が刃の幅の半分（5.5目盛り）以下の鍵を危険とする、この模型の基準です（実物の特許の例：US5265455A）。','A rule of this model: a key that leaves half the blade width (5.5 marks) or less is risky (fitted to a real patent, US5265455A).')}</p>
            <h4 class="realistic-title">${U('現実的な鍵違い数','Realistic key differs')}</h4>
            <p id="narrow-count" class="narrow-count"></p>
          </div>
        </div>`;
  }

  function pause() {
    finishKeyDrag();finishToolDrag(true);cancelAnimationFrame(raf); raf=0; last=null; state.playing=false;state.tool.moving=null;
  }
  function start(phase) {
    pause(); state.phase=phase; state.playing=true;
    if (reducedMotion.matches) { advance(100000); render(); return; }
    render(); raf=requestAnimationFrame(tick);
  }
  function tick(time) {
    if (!state.playing) return;
    const dt=last===null?0:Math.min(time-last,80); last=time;
    advance(dt); render();
    if(state.playing) raf=requestAnimationFrame(tick); else last=null;
  }
  function advance(dt) {
    const duration={slow:4000,normal:1500,fast:700}[state.speed], turnDuration={slow:1600,normal:800,fast:400}[state.speed];
    if(state.tool.moving){advanceTool(dt,turnDuration);return;}
    if(state.phase==='insert') {
      state.insertion=clamp(state.insertion+dt/duration,0,1);
      if(state.insertion===1) { pause();state.phase='inserted';markTried(); }
    } else if(state.phase==='withdraw') {
      state.insertion=clamp(state.insertion-dt/duration,0,1);
      if(state.insertion===0){pause();state.phase='insert';}
    } else if(state.phase==='rotate') {
      state.angle=clamp(state.angle+C.TURN*dt/turnDuration,0,C.TURN);
      if(state.angle===C.TURN) pause();
    } else if(state.phase==='return') {
      state.angle=clamp(state.angle-C.TURN*dt/turnDuration,0,C.TURN);
      if(state.angle===0){pause();state.phase='ready';if(autoFront)state.view='side';autoFront=false;}
    }
    if(reducedMotion.matches&&state.playing) advance(dt);
  }
  // A front view of the keyway stays chosen (it shows the key going in);
  // a front view of one wafer goes back to the side, as in Day133.
  const sideUnlessKeyway=()=>{if(state.look!=='keyway')state.view='side';autoFront=false;};
  function resetKey() { pause();state.insertion=0;state.angle=0;state.phase='insert';sideUnlessKeyway(); }
  // A preset counts as tried once it has reached the back of the lock.
  function markTried() { if(state.insertion===1&&Object.hasOwn(state.tried,state.preset))state.tried[state.preset]=true; }
  // A small picture for the legend: a piece of the key with a dark edge (it
  // touches the wafer) and a pale edge (it only passes through the window).
  function keySample(){
    return `<svg class="legend-key" viewBox="0 0 150 44" role="img" aria-label="${U('鍵の見本。上の縁は濃く（板に当たる縁）、下の縁は淡い（当たらない縁）','A piece of a key: the upper edge is dark (it touches the wafer), the lower edge pale (it does not)')}"><rect x="4" y="11" width="56" height="22" fill="#e6be5b"/><line x1="4" y1="11" x2="60" y2="11" stroke="#6f5010" stroke-width="4"/><line x1="4" y1="33" x2="60" y2="33" stroke="#e9d8a6" stroke-width="4"/><line x1="64" y1="11" x2="74" y2="11" stroke="#172e36" stroke-width="1"/><line x1="64" y1="33" x2="74" y2="33" stroke="#172e36" stroke-width="1"/><text x="78" y="15" font-size="11" fill="#172e36">${U('濃い縁','dark edge')}</text><text x="78" y="37" font-size="11" fill="#172e36">${U('淡い縁','pale edge')}</text></svg>`;
  }
  function canMoveKey() {
    return state.angle===0&&!(state.playing&&['rotate','return'].includes(state.phase));
  }
  // A key is chosen (A, B, C, or one made by hand).
  const keyChosen=()=>state.preset!==null;
  // The key in the diagram moves only once a key is chosen (as the slider and the button).
  const keyDraggable=()=>canMoveKey()&&keyChosen();
  function finishKeyDrag() {
    if(!keyDrag)return;
    const drag=keyDrag;keyDrag=null;
    // The click that ends this gesture arrives before the timer; later
    // clicks, such as one from assistive technology, are let through.
    setTimeout(()=>{keyGesture=false;},0);
    drag.svg.classList.remove('is-dragging');
    if(drag.svg.hasPointerCapture(drag.pointerId))drag.svg.releasePointerCapture(drag.pointerId);
  }
  function setKeyInsertion(value) {
    state.insertion=clamp(Math.round(value*1000)/1000,0,1);
    state.phase=state.insertion===1?'inserted':'insert';
    markTried();
  }
  function selectWafer(index) {
    if(!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    state.selected=index;
    if(!wide.matches){state.view='front';state.frontSeen=true;}
    render();
    if(state.view==='front'&&!wide.matches)$('view-front').focus({preventScroll:true});
  }
  function svgPoint(svg,event) {
    const matrix=svg.getScreenCTM();
    return matrix?new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse()):null;
  }
  function bindKeyDiagram() {
    const svg=$('side');
    svg.setAttribute('tabindex','-1');
    // A touch near the key can be reported on a number below it. The
    // position decides: above the strip of numbers, and within the length of
    // the key, it is the key.
    const onKey=(target,point)=>{
      if(target.closest('[data-key-drag]'))return true;
      if(!point||!target.closest('[data-wafer-select]'))return false;
      const left=Number(svg.dataset.keyX),scale=Number(svg.dataset.keyScaleX);
      return point.y<Number(svg.dataset.keyBottom)&&point.x>=left-62*scale&&point.x<=left+C.TIP*scale+13;
    };
    svg.addEventListener('click',event=>{
      if(keyGesture){keyGesture=false;return;}
      const target=event.target.closest('[data-wafer-select]');
      if(target)selectWafer(Number(target.dataset.waferSelect));
    });
    svg.addEventListener('keydown',event=>{
      const wafer=event.target.closest('[data-wafer-select]');
      if(wafer){
        if(event.key==='Enter'||event.key===' '){event.preventDefault();selectWafer(Number(wafer.dataset.waferSelect));}
        return;
      }
      if(!event.target.closest('[data-key-drag]')||!keyDraggable())return;
      // The key works as a slider: 5% per arrow key, Home and End for the ends.
      const twentieths=state.insertion*20;
      const value=event.key==='ArrowRight'?(Math.floor(twentieths+1e-7)+1)/20:
        event.key==='ArrowLeft'?(Math.ceil(twentieths-1e-7)-1)/20:
        event.key==='Home'?0:event.key==='End'?1:null;
      if(value===null)return;
      event.preventDefault();pause();setKeyInsertion(value);render();
    });
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&keyDraggable()&&event.touches.length===1&&onKey(event.target,svgPoint(svg,event.touches[0])))event.preventDefault();
    },{passive:false});
    svg.addEventListener('pointerdown',event=>{
      keyGesture=false;
      if(keyDrag||!keyDraggable()||event.button!==0||event.isPrimary===false)return;
      const point=svgPoint(svg,event);if(!point||!onKey(event.target,point))return;
      event.preventDefault();pause();keyGesture=true;
      setKeyInsertion(state.insertion);
      keyDrag={svg,pointerId:event.pointerId,startX:point.x,startInsertion:state.insertion};
      svg.setPointerCapture(event.pointerId);svg.focus({preventScroll:true});render();
    });
    svg.addEventListener('pointermove',event=>{
      const drag=keyDrag;if(!drag||drag.pointerId!==event.pointerId)return;
      if(!canMoveKey()){finishKeyDrag();render();return;}
      const point=svgPoint(svg,event);if(!point)return;
      event.preventDefault();
      // The keyway constrains height: only the pointer's horizontal displacement
      // changes insertion. SVG coordinates also handle fit/zoom and scrolling.
      const travel=C.TIP*Number(svg.dataset.keyScaleX);
      if(!Number.isFinite(travel)||travel<=0)return;
      setKeyInsertion(drag.startInsertion+(point.x-drag.startX)/travel);
      render();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(keyDrag&&keyDrag.pointerId===event.pointerId){finishKeyDrag();render();}
    });
  }
  // ---- Open with tools ----
  const toolModel=()=>C.sampleTool(state.tool.mech);
  const toolContact=()=>state.tool.mech.contact;
  // Every change to the wafers passes through here, so the status can name
  // the wafer that has just stayed and list the order so far.
  function setToolMech(next) {
    const t=state.tool,before=t.mech.set;
    t.mech=next;
    // A wafer set: another one is pinched now, so the wafers tried before
    // may be the pinched one; their marks go.
    if(next.set.some((held,i)=>held&&!before[i]))t.checked=[];
    t.order=t.order.filter(i=>next.set[i]);
    next.set.forEach((held,i)=>{if(held&&!before[i]){t.order.push(i);t.lastSet=i;}});
    if(t.lastSet!==null&&!next.set[t.lastSet])t.lastSet=null;
  }
  // Move the pick: the wafer at its tip, how far in, where it would put the
  // wafer (null: resting), and which edge of the window it is on.
  function movePick(selected,inserted,out,edge) {
    const t=state.tool;t.note='';
    if(t.lastSet!==selected)t.lastSet=null;
    setToolMech(C.updateTool(t.mech,{type:'contact',selected,inserted,out,edge:edge||'align'}));
  }
  const balled=()=>C.toolRakes(state.tool.mech.tool);
  // Raking now: the ball and the diamond always; the half diamond while it is
  // drawn along the wafers (not in one window).
  const halfDiamond=()=>state.tool.mech.tool==='half-diamond';
  const raking=()=>balled()||(halfDiamond()&&toolModel().raking);
  // The half diamond pressed toward its flat back: its peak is on the other
  // side, so it presses nothing; the status says so.
  const backSide=press=>halfDiamond()&&press!==null&&press!==toolContact().facing;
  // Move the ball pick: where its middle is, which edges it presses, and how
  // hard (light or firm; left out while it does not press).
  function moveBall(at,press,force) {
    // Pressed toward the flat back of the half diamond, the status says so
    // until it is pressed the right way (or turned over, or another tool).
    state.tool.note=state.tool.note==='backside'&&(press===null||backSide(press))?'backside':'';
    setToolMech(C.updateTool(state.tool.mech,force?{type:'ball',at,press,force}:{type:'ball',at,press}));
  }
  // Let go of the ball: it stops pressing and stays where it is.
  // Without tension nothing it moved stays, and the status says so.
  function restBall() {
    const raked=state.tool.mech.ball.press!==null;
    moveBall(state.tool.mech.ball.at,null);
    if(raked&&!state.tool.mech.tension)state.tool.note='loose';
  }
  // One whole stroke with the keyboard: up or down, light or (with Shift) firm.
  function rakeOnce(press,force) {
    if(toolLocked()||!C.toolCanRake(state.tool.mech.tool))return;
    pause();
    const loose=!state.tool.mech.tension;
    state.tool.note='';
    setToolMech(C.rakeStroke(state.tool.mech,press,force));
    if(backSide(press))state.tool.note='backside';
    else if(loose)state.tool.note='loose';
    render();
  }
  // The pick stops pushing; it stays where it is along the keyway. Without
  // tension a wafer that was moved goes back, and the status says so.
  function restPick() {
    if(raking()){restBall();return;}
    const c=toolContact(),m=toolModel(),w=c.inserted===1?m.wafers[c.selected]:null;
    const moved=w&&c.out!==null&&w.out!==C.REST;
    // A wafer that was not pinched goes back when the pick lets go; the
    // status keeps saying so until the pick moves again.
    const loose=moved&&state.tool.mech.tension&&!w.binding&&!w.set&&!w.overset;
    movePick(c.selected,c.inserted,null,'align');
    if(moved&&!state.tool.mech.tension)state.tool.note='dropped';
    else if(loose){state.tool.note='notpinched';if(!state.tool.checked.includes(c.selected))state.tool.checked.push(c.selected);}
  }
  function finishToolDrag(rest) {
    if(!toolDrag)return;
    const drag=toolDrag;toolDrag=null;
    setTimeout(()=>{toolGesture=false;},0);
    drag.svg.classList.remove('is-dragging');
    if(drag.svg.hasPointerCapture(drag.pointerId))drag.svg.releasePointerCapture(drag.pointerId);
    if(rest)restPick();
    if(rest&&drag.ball&&drag.press)strokeReach(drag.span);
  }
  // A stroke of the ball that moved no wafer, with tension: if it did not
  // reach some wafers (not put in far enough, or let go before it was drawn
  // out), say which, as the pinched one may be among them. span: the part
  // of the keyway the ball went along while pressed.
  function strokeReach(span) {
    const m=toolModel();
    if(!span||!m.tension||!m.ball||m.ball.result||m.canTurn||state.tool.note==='backside')return;
    const deep=C.POSITIONS.findIndex(x=>x>span[1]+C.BALL_REACH),shallow=C.POSITIONS.filter(x=>x<span[0]-C.BALL_REACH).length;
    if(deep>=0)Object.assign(state.tool,{note:'short',short:deep});
    else if(shallow>0)Object.assign(state.tool,{note:'notout',short:shallow-1});
  }
  const toolLocked=()=>state.tool.angle>0||Boolean(state.tool.moving);
  // A numbered circle: the tip of the pick goes into the window of that wafer.
  function selectToolWafer(index) {
    if(toolLocked()||balled()||!Number.isInteger(index)||index<0||index>=C.POSITIONS.length)return;
    pause();
    // At the wafer it is pushing, the pick lets go (as at the end of a drag).
    const c=toolContact();
    if(c.inserted===1&&c.selected===index&&c.out!==null)restPick();
    else movePick(index,1,null,'align');
    render();
  }
  // Which edge the pick takes to move wafer i toward more out (to its
  // spring) or less out (to the middle and past it). A wafer pulled in too
  // far is pushed back with the other edge of its window.
  const edgeFor=(i,more)=>more&&toolModel().wafers[i].overset?'back':'align';
  // The up and down arrow keys on a numbered circle move the wafer half a
  // step. Unlike a drag, the pick keeps pushing until it is moved again.
  function stepToolWafer(index,screenUp) {
    if(toolLocked()||balled())return;
    pause();
    const c=toolContact();
    if(c.inserted!==1||c.selected!==index){movePick(index,1,null,'align');}
    const m=toolModel(),w=m.wafers[index],more=(C.SIDES[index]==='up')===screenUp;
    const edge=edgeFor(index,more),now=toolContact();
    const from=now.out!==null&&now.edge===edge?now.out:w.out;
    const out=clamp(Math.round((from+(more?.5:-.5))*2)/2,C.PICK_RANGE[0],C.PICK_RANGE[1]);
    movePick(index,1,out,edge);render();
  }
  // While the pick rests where the pinched wafer has just lined up, the
  // pointer can travel on this far before the wafer is pulled past the
  // middle: at least this many steps, and at least a finger's width.
  const CATCH=1.5,CATCH_PX=28;
  function onPick(svg,target,point) {
    if(target.closest('[data-tool-drag]'))return true;
    const tool=svg.querySelector('[data-part="tool-assembly"]'),band=svg.querySelector('[data-part="tool-hit-band"]');
    if(!point||!tool||!band)return false;
    const x=point.x-Number(tool.dataset.tipX)-Number(band.getAttribute('x')),y=point.y-Number(tool.dataset.tipY)-Number(band.getAttribute('y'));
    return x>=0&&x<=Number(band.getAttribute('width'))&&y>=0&&y<=Number(band.getAttribute('height'));
  }
  function bindToolDiagram() {
    const svg=$('tool-side');
    svg.setAttribute('tabindex','-1');
    svg.setAttribute('aria-describedby','tool-how');
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&!toolLocked()&&event.touches.length===1&&onPick(svg,event.target,svgPoint(svg,event.touches[0])))event.preventDefault();
    },{passive:false});
    svg.addEventListener('click',event=>{
      if(toolGesture){toolGesture=false;return;}
      const target=event.target.closest('[data-tool-wafer]');
      if(target)selectToolWafer(Number(target.dataset.toolWafer));
    });
    svg.addEventListener('keydown',event=>{
      // The ball pick (and the half diamond): the up and down arrow keys rake once, lightly; with Shift, firmly.
      if(C.toolCanRake(state.tool.mech.tool)&&event.target.closest('[data-part="tool-assembly"]')){
        if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();rakeOnce(event.key==='ArrowUp'?'up':'down',event.shiftKey?'firm':'light');}
        return;
      }
      const target=event.target.closest('[data-tool-wafer]');
      if(!target)return;
      const i=Number(target.dataset.toolWafer);
      if(event.key==='Enter'||event.key===' '){event.preventDefault();selectToolWafer(i);}
      else if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();stepToolWafer(i,event.key==='ArrowUp');}
    });
    svg.addEventListener('pointerdown',event=>{
      toolGesture=false;
      if(toolDrag||toolLocked()||event.button!==0||event.isPrimary===false)return;
      const point=svgPoint(svg,event);if(!point||!onPick(svg,event.target,point))return;
      event.preventDefault();pause();toolGesture=true;
      const c=toolContact();
      // The half diamond rakes when it is taken outside the lock or while it
      // rakes; put into one window (a numbered circle), it moves that wafer.
      toolDrag=balled()||(halfDiamond()&&c.inserted===0)?{svg,pointerId:event.pointerId,startPoint:point,startAt:state.tool.mech.ball.at,press:null,force:null,amount:0,ball:true}:{svg,pointerId:event.pointerId,startPoint:point,startX:-12+(C.POSITIONS[c.selected]+12)*c.inserted,snapped:null};
      svg.setPointerCapture(event.pointerId);svg.focus({preventScroll:true});
      svg.classList.add('is-dragging');
      moveToolDrag(point);
    });
    svg.addEventListener('pointermove',event=>{
      const drag=toolDrag;if(!drag||drag.pointerId!==event.pointerId)return;
      if(toolLocked()){finishToolDrag(true);render();return;}
      const point=svgPoint(svg,event);if(!point)return;
      event.preventDefault();moveToolDrag(point);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,event=>{
      if(toolDrag&&toolDrag.pointerId===event.pointerId){finishToolDrag(true);render();}
    });
  }
  // Left and right move the pick along the keyway; near a wafer its tip goes
  // into the window. There, up and down move the wafer by an edge of the
  // window: the tip keeps the edge it took when it arrived.
  // The ball pick: left and right move it along the keyway. Pushed up or
  // down from where it was taken, it presses the upper or the lower edges of
  // the windows. How far, in steps of the drag (a step: at least PRESS units
  // of the model and PRESS_PX pixels), tells how hard (C.ballForce: from 1
  // step light, from 3 firm; back under half a step, it lets go). Not the
  // speed of the drag, which depends on the device.
  const PRESS=1,PRESS_PX=10;
  function moveBallDrag(point) {
    const drag=toolDrag,svg=drag.svg,sx=Number(svg.dataset.toolScaleX),sy=Number(svg.dataset.toolScaleY);
    const at=clamp(drag.startAt+(point.x-drag.startPoint.x)/sx,C.BALL_RANGE[0],C.BALL_RANGE[1]);
    const matrix=svg.getScreenCTM(),step=Math.max(PRESS,matrix?PRESS_PX/(sy*Math.abs(matrix.d)):PRESS);
    const lift=(drag.startPoint.y-point.y)/sy,amount=Math.abs(lift)/step;
    // The side it presses is kept until it lets go.
    const force=C.ballForce(amount,drag.press&&(lift>0)===(drag.press==='up')?drag.force:null);
    const was=drag.press,from=state.tool.mech.ball.at;
    drag.amount=force?amount:0;
    drag.press=force?(lift>0?'up':'down'):null;drag.force=force;
    // The part of the keyway the ball goes along while pressed (a new
    // stroke starts where it is pressed, or pressed the other way).
    if(drag.press&&drag.press!==was)drag.span=[at,at];
    else if(drag.press)drag.span=[Math.min(drag.span[0],from,at),Math.max(drag.span[1],from,at)];
    moveBall(at,drag.press,force);
    if(backSide(drag.press))state.tool.note='backside';
    // Let go of the edges in the middle of a drag: the stroke ends here.
    if(was&&!drag.press)strokeReach(drag.span);
    render();
  }
  function moveToolDrag(point) {
    const drag=toolDrag,svg=drag.svg;
    if(drag.ball){moveBallDrag(point);return;}
    const sx=Number(svg.dataset.toolScaleX),sy=Number(svg.dataset.toolScaleY);
    const x=clamp(drag.startX+(point.x-drag.startPoint.x)/sx,-12,C.POSITIONS[C.POSITIONS.length-1]);
    let nearest=0;
    for(let i=1;i<C.POSITIONS.length;i++)if(Math.abs(C.POSITIONS[i]-x)<Math.abs(C.POSITIONS[nearest]-x))nearest=i;
    // A slightly wider band to stay in a window: a small sideways movement
    // while moving the wafer does not take the tip out.
    const snapped=drag.snapped!==null&&Math.abs(C.POSITIONS[drag.snapped]-x)<=6?drag.snapped:Math.abs(C.POSITIONS[nearest]-x)<=4?nearest:null;
    if(snapped===null){
      drag.snapped=null;
      const i=C.POSITIONS.findIndex(position=>position>=x);
      movePick(i,clamp((x+12)/(C.POSITIONS[i]+12),0,.999),null,'align');render();return;
    }
    const m=toolModel(),w=m.wafers[snapped];
    if(snapped!==drag.snapped){
      // Arriving at a wafer: the tip rests on the edge it would push next.
      drag.snapped=snapped;drag.startY=point.y;drag.startOut=w.out;drag.edge=w.overset?'back':'align';drag.caught=false;drag.passed=false;
    }
    const up=C.SIDES[snapped]==='up';
    let raw=drag.startOut+(up?1:-1)*(drag.startY-point.y)/sy;
    // The pinched wafer catches where it lines up (out 0). The pick rests
    // there until the pointer has clearly moved on, so a finger does not pull
    // it past the middle by a pixel or two. What stays is decided by the core.
    if(drag.edge==='align'&&m.tension&&(w.binding||state.tool.mech.justSet===snapped)&&!w.overset&&!drag.passed){
      const matrix=svg.getScreenCTM(),reach=Math.max(CATCH,matrix?CATCH_PX/(sy*Math.abs(matrix.d)):CATCH);
      // Once all five stay, nothing more is pulled in too far.
      const last=m.setCount===C.POSITIONS.length;
      if(!drag.caught&&raw<=.15){drag.caught=true;if(raw<0){drag.startOut-=raw;raw=0;}}
      if(drag.caught&&raw<.15){if(last||raw>=-reach)raw=0;else{drag.passed=true;drag.startOut+=reach;raw+=reach;}}
    }
    const place=clamp(raw,C.PICK_RANGE[0],C.PICK_RANGE[1]),whole=Math.round(place);
    // Every whole step gets the same help; this does not look at which
    // wafer is pinched or where it lines up.
    const out=Math.abs(place-whole)<=.15?whole:Math.round(place*20)/20;
    movePick(snapped,1,out,drag.edge);render();
  }
  function configureTool(settings) {
    if(toolLocked())return;
    pause();
    const before=toolModel();
    restPick();
    setToolMech(C.updateTool(state.tool.mech,{type:'configure',...settings}));
    if(state.tool.note==='backside')state.tool.note='';
    // Tension off, another tool, direction, or variation: the marks of the
    // wafers tried go (the force of the tension keeps them).
    if(['tension','tool','direction','layout'].some(k=>Object.hasOwn(settings,k)))state.tool.checked=[];
    // Taking the tension off lets every wafer go back; say so once.
    if(settings.tension===false&&before.tension&&before.wafers.some(w=>w.set||w.overset))state.tool.note='released';
    render();
  }
  // Turn the pick over by hand. It stops pushing first, as when it is let go.
  function faceTool(facing) {
    if(toolLocked()||balled()||toolContact().facing===facing)return;
    pause();restPick();
    setToolMech(C.updateTool(state.tool.mech,{type:'face',facing}));
    state.tool.note='';
    render();
  }
  function resetTool() {
    pause();
    // The tool chosen stays; everything else starts over.
    const t=state.tool,selected=toolContact().selected;
    t.mech=balled()?C.createToolState({tool:t.mech.tool}):C.updateTool(C.createToolState({tool:t.mech.tool}),{type:'contact',selected,inserted:0,out:null});
    Object.assign(t,{angle:0,view:'side',order:[],lastSet:null,note:'',checked:[]});autoToolFront=false;
    render();
  }
  function turnTool() {
    const t=state.tool;
    if(t.moving){pause();render();return;}
    if(t.angle===0&&!toolModel().canTurn)return;
    const back=t.angle===C.TURN||(t.angle>0&&t.lastMove==='return');
    if(t.angle===0)restPick();
    // The turn is seen from the front.
    if(t.view==='side'&&!wide.matches){t.view='front';autoToolFront=true;}
    pause();t.moving=back?'return':'rotate';t.lastMove=t.moving;state.playing=true;
    if(reducedMotion.matches){advanceTool(100000,1);render();return;}
    render();raf=requestAnimationFrame(tick);
  }
  function advanceTool(dt,duration) {
    const t=state.tool;
    if(t.moving==='rotate'){
      t.angle=clamp(t.angle+C.TURN*dt/duration,0,C.TURN);
      if(t.angle===C.TURN)pause();
    }else if(t.moving==='return'){
      t.angle=clamp(t.angle-C.TURN*dt/duration,0,C.TURN);
      if(t.angle===0){
        pause();
        // Back where it started: the tension comes off and every wafer goes back.
        setToolMech(C.updateTool(t.mech,{type:'configure',tension:false}));t.note='returned';
        if(autoToolFront)t.view='side';autoToolFront=false;
      }
    }
  }
  // How far the plug is turned now (degrees, plus is clockwise): the small
  // turn that tension gives, and then "Turn the plug" up to 90°.
  function toolTurn(model) {
    const small=Math.abs(model.turn),sign=model.direction==='ccw'?-1:1;
    return sign*(small+(C.TURN-small)*state.tool.angle/C.TURN);
  }

  // A group of radio buttons: a click chooses one; the arrow keys (and Home
  // and End) move to another and choose it.
  function radioKeys(ids,choose) {
    ids.forEach((id,i)=>{
      on(id,'click',()=>choose(id));
      on(id,'keydown',e=>{
        const step=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;
        const target=e.key==='Home'?0:e.key==='End'?ids.length-1:step?(i+step+ids.length)%ids.length:null;
        if(target===null)return;
        e.preventDefault();
        if($(ids[target]).disabled)return;
        choose(ids[target]);$(ids[target]).focus();
      });
    });
  }
  function selectKey(name,key) { resetKey();state.key=[...key];state.preset=name;render(); }
  // After a tab change, start reading from the top of the new panel. The tab
  // row is sticky, so only a page scrolled past the header needs to move.
  function showPanelTop() {
    const top=document.querySelector('header').offsetHeight;
    if(window.scrollY>top)window.scrollTo(0,top);
  }
  function switchTab(tab,focus=false) {
    pause();state.tab=tab;
    render();showPanelTop();if(focus)$('tab-'+tab).focus({preventScroll:true});
  }
  function fullInsertion() { if(!canMoveKey())return;pause();setKeyInsertion(state.insertion);render(); }
  function keyDirection() {
    // Which way the left button moves the key when it is not moving.
    return state.insertion===1||(state.phase==='withdraw'&&state.insertion>0)?'withdraw':'insert';
  }
  function moveKey() {
    if(!canMoveKey())return;
    // No key yet: the button says why, and the first key takes the focus.
    if(!keyChosen()){render();$('key-A').focus();return;}
    if(state.playing){pause();render();return;}
    sideUnlessKeyway();start(keyDirection());
  }
  function turnPlug() {
    if(state.playing){if(['rotate','return'].includes(state.phase)){pause();render();}return;}
    if(state.insertion!==1||!C.sample(state.key,state.insertion,cut()).canTurn)return;
    const back=state.angle===C.TURN||(state.angle>0&&state.phase==='return');
    // The rotation is only visible from the front (the wafer or the keyway).
    if(state.view==='side'){state.view='front';state.frontSeen=true;autoFront=true;}
    start(back?'return':'rotate');
  }
  function bind() {
    on('language','click',()=>{pause();state.lang=state.lang==='ja'?'en':'ja';save('lang');shell();$('language').focus();});
    on('theme','click',()=>{if(keyDrag){finishKeyDrag();render();}state.theme=state.theme==='light'?'dark':'light';save('theme');document.documentElement.dataset.theme=state.theme;$('theme').textContent=state.theme==='dark'?'☀':'☾';$('theme').setAttribute('aria-label',U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));});
    on('help-open','click',()=>{pause();render();$('help').showModal();$('help-close').focus();});
    on('help-close','click',()=>$('help').close());on('help','close',()=>$('help-open').focus());
    // A press on the dimmed page around the help closes it as well.
    on('help','click',e=>{const box=$('help').getBoundingClientRect();if(e.target===$('help')&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))$('help').close();});
    const tabs=TABS.map(tab=>tab[0]);
    tabs.forEach((tab,i)=>{on('tab-'+tab,'click',()=>switchTab(tab));on('tab-'+tab,'keydown',e=>{let target;if(e.key==='ArrowRight')target=tabs[(i+1)%tabs.length];if(e.key==='ArrowLeft')target=tabs[(i+tabs.length-1)%tabs.length];if(e.key==='Home')target=tabs[0];if(e.key==='End')target=tabs[tabs.length-1];if(target){e.preventDefault();switchTab(target,true);}});});
    // Keys A, B, C are one group: one stop for the Tab key, and the arrow
    // keys move to the next key and choose it.
    radioKeys(Object.keys(presets).map(name=>'key-'+name),id=>selectKey(id.slice(4),presets[id.slice(4)]));
    radioKeys(KINDS.map(([id])=>'kind-'+id),id=>{if(!canMoveKey()||state.keyType===id.slice(5))return;resetKey();state.keyType=id.slice(5);render();});
    on('key-flip','change',e=>{if(!canMoveKey()){e.target.checked=state.flipped;return;}resetKey();state.flipped=e.target.checked;render();});
    on('front-look','change',e=>{state.look=e.target.checked?'keyway':'wafer';render();});
    on('key-kind','toggle',e=>{state.open.kind=e.target.open;});
    for(let i=0;i<5;i++){
      on('cut-'+i,'focus',()=>{if(state.playing){pause();render();}});
      on('cut-'+i,'change',e=>{const value=Number(e.target.value);if(!Number.isInteger(value)||value<1||value>5){e.target.value=state.key[i];return;}const key=[...state.key];key[i]=value;selectKey('custom',key);});
    }
    on('key-action','click',moveKey);
    on('turn-action','click',turnPlug);
    // One stop for the Tab key; the arrow keys move between the two views.
    radioKeys(VIEWS.map(([id])=>'view-'+id),id=>{state.view=id.slice(5);autoFront=false;if(state.view==='front')state.frontSeen=true;render();});
    on('insertion','input',e=>{if(!canMoveKey()||!keyChosen())return;pause();setKeyInsertion(Number(e.target.value)/1000);render();});
    on('insertion','change',fullInsertion);
    on('reset','click',()=>{resetKey();render();});
    // The speed is not saved.
    on('speed','change',e=>{state.speed=e.target.value;});
    on('key-edit','toggle',e=>{state.open.edit=e.target.open;});
    on('key-slow','toggle',e=>{state.open.slow=e.target.open;});
    on('key-legend','toggle',e=>{state.open.keyLegend=e.target.open;});
    bindCount();bindCompare();
    bindKeyDiagram();
    // "Open with tools".
    on('tool-tension','change',e=>{if(toolLocked()){e.target.checked=state.tool.mech.tension;return;}configureTool({tension:e.target.checked});});
    // The hint is not saved and is off at first.
    on('tool-hint','change',e=>{state.tool.hint=e.target.checked;render();});
    radioKeys(FACING.map(([id])=>'tool-facing-'+id),id=>faceTool(id.slice(12)));
    // The tool, and for the ball pick the force of the tension (by the wrench).
    radioKeys(TOOL_CHOICES.map(([id])=>'tool-kind-'+id),id=>{if(state.tool.mech.tool!==id.slice(10))configureTool({tool:id.slice(10)});});
    radioKeys(STRENGTH.map(([id])=>'tool-strength-'+id),id=>{if(state.tool.mech.strength!==id.slice(14))configureTool({strength:id.slice(14)});});
    radioKeys(VIEWS.map(([id])=>'tool-view-'+id),id=>{state.tool.view=id.slice(10);autoToolFront=false;render();});
    on('tool-turn','click',turnTool);
    on('tool-reset','click',resetTool);
    // "Show wrench" in the front view (drawn in the drawing): a click, or Space or Enter.
    const toggleWrench=()=>{state.tool.wrench=!state.tool.wrench;render();};
    on('tool-front','click',e=>{if(e.target.closest('[data-part="wrench-toggle"]'))toggleWrench();});
    on('tool-front','keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.closest('[data-part="wrench-toggle"]')){e.preventDefault();toggleWrench();}});
    on('tool-direction','change',e=>{if(toolLocked()){e.target.value=state.tool.mech.direction;return;}configureTool({direction:e.target.value});});
    on('tool-layout','change',e=>{if(toolLocked()){e.target.value=state.tool.mech.layout;return;}configureTool({layout:e.target.value});});
    on('tool-order','toggle',e=>{state.open.toolOrder=e.target.open;});
    on('tool-legend','toggle',e=>{state.open.toolLegend=e.target.open;});
    bindToolDiagram();
    bindQuiz();
  }

  // "Learn" and "Quiz": a wrong answer leads to the card with the answer,
  // and the card leads back to the question (or to the card it was opened
  // from). Focus moves with the reader.
  function showCard(number) {
    const card=$('theory-'+number);
    card.scrollIntoView({block:'start'});card.focus({preventScroll:true});
  }
  function showQuestion(q) {
    const item=$('quiz-q-'+q);
    item.scrollIntoView({block:'start'});item.focus({preventScroll:true});
  }
  function bindQuiz() {
    T.quiz(state.lang).forEach((answer,q)=>{
      for(let j=0;j<3;j++)on(`quiz-opt-${q}-${j}`,'click',()=>{
        const record=state.quiz[q];
        if(record.right||record.wrong.includes(j))return;
        if(j===answer.correct){record.right=true;record.first=record.wrong.length===0;}
        else record.wrong.push(j);
        renderQuiz();
        // The visible message is switched with CSS; this one is read aloud.
        $('quiz-feedback-'+q).textContent=$('quiz-q-'+q).querySelector(record.right?'.quiz-right':'.quiz-wrong span').textContent;
      });
      on('quiz-review-'+q,'click',event=>{event.preventDefault();state.quizBack={card:answer.card,q};switchTab('learn');renderQuiz();showCard(answer.card);});
    });
    on('quiz-reset','click',()=>{
      state.quiz.forEach((record,q)=>{
        record.wrong=[];record.right=false;record.first=false;
        setText('quiz-feedback-'+q,'');
      });
      state.quizBack=null;renderQuiz();
      $('quiz-title').scrollIntoView({block:'start'});$('quiz-title').focus({preventScroll:true});
    });
    on('panel-learn','click',event=>{
      const link=event.target.closest('a[href^="#"]');
      if(!link)return;
      if(link.classList.contains('quiz-back')){
        event.preventDefault();
        const back=state.quizBack||{q:0};
        state.quizBack=null;renderQuiz();
        if(back.from)showCard(back.from);
        else{switchTab('quiz');showQuestion(back.q);}
      }else if(link.getAttribute('href')==='#panel-quiz'){
        event.preventDefault();
        switchTab('quiz');$('quiz-title').focus({preventScroll:true});
      }else if(/^#theory-\d\d$/.test(link.getAttribute('href'))){
        event.preventDefault();
        const number=link.getAttribute('href').slice(8),from=link.closest('.theory-card');
        state.quizBack=from?{card:number,from:from.id.slice(7)}:null;renderQuiz();showCard(number);
      }
    });
  }
  function renderQuiz() {
    T.quiz(state.lang).forEach((answer,q)=>{
      const record=state.quiz[q];
      $('quiz-q-'+q).dataset.result=record.right?'right':record.wrong.length?'wrong':'none';
      for(let j=0;j<3;j++){
        const option=$(`quiz-opt-${q}-${j}`),right=record.right&&j===answer.correct,wrong=record.wrong.includes(j);
        option.setAttribute('aria-pressed',String(right));
        option.setAttribute('aria-disabled',String(wrong||record.right));
        option.dataset.mark=right?'right':wrong?'wrong':'none';
        // A mark as well as a color: a circle or check for right, a cross for wrong.
        // The chosen answer gets a mark inside its circle: a check when right, × when wrong.
      setText(`quiz-mark-${q}-${j}`,right?'✓':wrong?'×':'');
        setText(`quiz-note-${q}-${j}`,right?U('（正解）',' (correct)'):wrong?U('（ちがう）',' (not this one)'):'');
      }
    });
    const total=state.quiz.length,solved=state.quiz.filter(record=>record.right).length,first=state.quiz.filter(record=>record.first).length;
    setText('quiz-score',solved<total?U(`正解した問題：${solved}/${total}問`,`Solved: ${solved} of ${total}`):
      U(`1回目の答えで正解：${total}問中${first}問`,`Right on the first try: ${first} of ${total}`)+(first===total?U('。全問正解です。','. A perfect score.'):''));
    for(let n=1;n<=T.cardCount;n++){
      const number=String(n).padStart(2,'0'),show=state.quizBack!==null&&state.quizBack.card===number;
      $('theory-back-'+number).hidden=!show;
      if(show)setText('theory-back-'+number,state.quizBack.from?U(`カード${state.quizBack.from}に戻る`,`Back to card ${state.quizBack.from}`):U(`問${state.quizBack.q+1}に戻る`,`Back to question ${state.quizBack.q+1}`));
    }
  }

  // "Compare keys": the lock is this model's double-sided lock; a wafer can
  // always be put in either way up.
  const changed=()=>state.change.flip||state.change.window!==null;
  function bindCount() {
    COUNT_GROUPS.forEach(([id,,,options])=>radioKeys(options.map(([value])=>`count-${id}-${value}`),choice=>{
      const value=choice.slice(id.length+7);
      if(state.count[id]===value||(id==='orientation'&&state.count.faces==='single'))return;
      state.count[id]=value;render();
    }));
    for(const id of ['steps','wafers'])on('count-'+id,'change',e=>{const value=Number(e.target.value);if(Number.isInteger(value))state.count[id]=value;render();});
  }
  function bindCompare() {
    // Another kind of key keeps the wafer upside down, so that the two kinds
    // can be compared on the same lock; the status says it is still so.
    radioKeys(COUNT_GROUPS[2][3].map(([value])=>'change-kind-'+value),id=>{const kind=id.slice(12);if(kind!==state.change.keyType)state.kindNote=state.change.flip;state.change.keyType=kind;render();});
    radioKeys([0,1,2,3,4].map(i=>'change-number-'+i),id=>{
      const i=Number(id.slice(-1));
      if(i===state.change.index)return;
      // Only one wafer differs at a time: the earlier change goes back, and the status says so.
      state.changeNote=changed()?state.change.index:null;state.kindNote=false;
      Object.assign(state.change,{index:i,flip:false,window:null});render();
    });
    on('change-flip','click',()=>{state.change.flip=!state.change.flip;state.change.window=null;state.changeNote=null;state.kindNote=false;render();});
    const step=delta=>{
      const i=state.change.index,value=clamp((state.change.window===null?C.CORRECT[i]:state.change.window)+delta,1,5);
      state.change.flip=false;state.change.window=value===C.CORRECT[i]?null:value;state.changeNote=null;state.kindNote=false;render();
    };
    on('change-lower','click',()=>step(-1));on('change-higher','click',()=>step(1));
    on('change-original','click',()=>{state.change.flip=false;state.change.window=null;state.changeNote=null;state.kindNote=false;render();});
    on('compare-legend','toggle',e=>{state.open.compareLegend=e.target.open;});
    on('count-choices','toggle',e=>{state.open.countChoices=e.target.open;});
  }
  const sideName=side=>side==='up'?U('上','up'):U('下','down');
  // Title, body, and "aha" for the count.
  function countStatus(count) {
    const o=count.options,n=o.steps,r=o.wafers;
    // The same number multiplied once for each wafer, also written as a power (5⁵, 10⁵).
    const same=count.factors.every(f=>f===count.factors[0]);
    const power=same?`${count.factors[0]}${String(count.factors.length).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`:'';
    const formula=nw(count.factors.join('×'))+(same?nw(`＝${power}`):'')+nw(`＝${fmt(count.total)}通り`);
    const formulaEn=nw(count.factors.join(' × '))+(same?' '+nw(`= ${power}`):'')+' '+nw(`= ${fmt(count.total)}`);
    const title=U(`鍵違い数：${fmt(count.total)}通り`,`Key differs: ${fmt(count.total)}`);
    if(o.faces==='single')return {title,
      body:U(`片面の錠前では、板はすべて上に出ます。1か所の選び方は段の${n}通りで、板が${r}枚なので、${formula}です。`,`On a single-sided lock, every wafer sticks out upward. Each wafer can be made in ${n} ways, one for each step. With ${r} wafers, that is ${formulaEn}.`),
      aha:U('両面にして、板が出る側を「板ごとに選ぶ」にすると、数はどう変わるでしょうか。','Make it double-sided and choose “Either way, per wafer.” How does the number change?')};
    if(o.orientation==='fixed'){
      const pattern=count.sides.map(sideName).join(U('・',', '));
      return {title,
        body:U(`両面の錠前ですが、板が出る側は${pattern}と交互に決めてあります。1か所の選び方は段の${n}通りなので、${formula}です。`,`This lock is double-sided, but the side each wafer sticks out on is fixed: ${pattern}, taking turns. Each wafer can be made in ${n} ways, one for each step, so there are ${formulaEn}.`),
        aha:U('板が出る側を「板ごとに選ぶ」にすると、逆さに入れた板の分も数えられます。','Choose “Either way, per wafer” to count the wafers put in upside down as well.')};
    }
    if(o.keyType==='split')return {title,
      body:U(`板を上の溝へ出すか下の溝へ出すかを、板ごとに選んで組めます。片側ずつ刻んだ鍵は、鍵山がどちらの縁にあるかで出る側を区別できます。1か所の選び方は${nw(`出る側2通り×${n}段`)}${nw(`＝${2*n}通り`)}なので、${formula}です。`,`Each wafer can stick out into the upper or the lower groove, and a key cut on one edge per wafer tells the sides apart. Each wafer can be made in ${nw(`2 × ${n}`)} ${nw(`= ${2*n}`)} ways, so there are ${formulaEn}.`),
      aha:U(`段の数と枚数が同じでも、板を逆さに入れられる分だけ、鍵違い数が${nw(`${2**r}倍`)}（${nw(Array(r).fill(2).join('×'))}：板${r}枚それぞれで向きが2通り）になります。`,`With the same steps and wafers, putting wafers in either way up makes ${nw(`${2**r} times`)} as many key differs (${nw(Array(r).fill(2).join(' × '))}: two ways up per wafer).`)};
    return {title,
      body:U(`板が出る側は板ごとに選べますが、リバーシブルの鍵は上と下の縁に同じ鍵山を刻むので、板が上下のどちらに出ていても同じ高さで当たります。出る側の違いを鍵で区別できないため、1か所の選び方は段の${n}通りのままで、${formula}です。`,`Each wafer may stick out on either side, but a reversible key has the same cuts on its upper and lower edges, so a wafer meets the same height either way. The key cannot tell the sides apart, so each wafer still counts as ${n} ways, and there are ${formulaEn}.`),
      aha:U('この模型の数え方では、リバーシブルの鍵は、裏返しても使える便利さの代わりに、出る側を選べる分の鍵違いを手放しています。','Counted this way in this model, a reversible key gives up the key differs that the side could add, in return for working either way up.')};
  }
  // The lock with one wafer changed, and what it means for the count.
  function changeStatus(model) {
    const i=state.change.index,n=i+1,a=model.alignedCount;
    const title=U(`もとの鍵でそろった板：${a}/5枚`,`Wafers lined up with the original key: ${a}/5`);
    const back=state.changeNote===null?'':U(`${state.changeNote+1}番の板は元に戻しました。変えられるのは1か所だけです。`,`Wafer ${state.changeNote+1} is back as it was. Only one wafer can be changed at a time. `);
    if(!changed())return {tone:'',title,
      body:back+U(`いまは、もとの錠前と同じです。上のボタンで、${n}番の板を逆さに入れるか、段を変えてみてください。`,`Right now this is the same as the original lock. Use the buttons above to put wafer ${n} in upside down, or to change its step.`),
      aha:U('同じ鍵で開く錠前どうしは、鍵違いとしては1通りと数えます。','Locks that open with the same key count as one key differ.')};
    const base=C.SIDES[i];
    if(state.change.window!==null){
      const k=Math.abs(state.change.window-C.CORRECT[i]),up=state.change.window>C.CORRECT[i];
      return {tone:'warn',title,
        body:U(`${n}番の板の段を${k}段${up?'上げ':'下げ'}ました。もとの鍵では${n}番の板がそろわないので、内筒は回りません。`,`The step of wafer ${n} is ${k} ${k>1?'steps':'step'} ${up?'higher':'lower'}. With the original key, wafer ${n} does not line up, so the plug cannot turn.`),
        aha:U(`窓が${k}段${up?'上がった':'下がった'}ので、鍵山が${k}段${up?'高い':'低い'}鍵が要ります。鍵違いが1つ増えるということです。`,`The window is ${k} ${k>1?'steps':'step'} ${up?'higher':'lower'}, so it needs a key with a cut ${k} ${k>1?'steps':'step'} ${up?'higher':'lower'}. That is one more key differ.`)};
    }
    // Upside down: the wafer now rests on the other edge of the key.
    const edge=base==='up'?U('下','lower'):U('上','upper'),other=base==='up'?U('上','upper'):U('下','lower');
    // After another kind of key was chosen: the wafer is still upside down.
    const first=state.kindNote?U(`鍵の種類を替えました。${n}番の板は逆さのままです。`,`The kind of key is changed; wafer ${n} is still upside down. `):U(`${n}番の板を逆さに入れました。`,`Wafer ${n} is now in upside down. `);
    if(state.change.keyType==='split')return {tone:'warn',title,
      body:first+U(`片側ずつ刻んだ鍵は、${n}番の鍵山を${edge}の縁にだけ刻んであるので、逆さの板には刻んでいない縁が当たります。もとの鍵では開きません。`,`The key cut on one edge per wafer has cut ${n} only on its ${edge} edge, so the upside-down wafer rests on an uncut edge. The original key does not open it.`),
      aha:U(`この錠前には、${n}番の鍵山を${other}の縁に刻んだ別の鍵が要ります。段が同じでも、出る側が違えば鍵違いになります。`,`This lock needs another key, with cut ${n} on the ${other} edge. Even with the same step, a different side makes a key differ.`)};
    return {tone:'',title,
      body:first+U(`リバーシブルの鍵は、上と下の縁に同じ鍵山があるので、逆さの板にも同じ高さで当たります。もとの鍵で開きます。`,`A reversible key has the same cuts on both edges, so it meets the upside-down wafer at the same height. The original key opens it.`),
      aha:U('この模型のリバーシブルの鍵では、板を逆さに入れても、鍵違いは増えません。','With the reversible key of this model, putting a wafer in upside down does not add a key differ.')};
  }
  // The realistic count, as "whole − risky = realistic" with the numbers of
  // the choices now, and why.
  function riskText(r) {
    const formula=U(`${nw(`${fmt(r.total)}（全体）`)} − ${nw(`${fmt(r.risky)}（危険）`)} ${nw(`＝ ${fmt(r.realistic)}通り`)}`,`${nw(`${fmt(r.total)} (all)`)} − ${nw(`${fmt(r.risky)} (risky)`)} ${nw(`= ${fmt(r.realistic)}`)}`);
    const o=r.options,limit=r.limit;
    if(o.keyType==='split')return formula+U(`。いちばん細い所でも${r.narrowest}が残るので、危険な鍵はありません。`,`. Even the narrowest part keeps ${r.narrowest}, so no key is risky.`);
    const span=list=>list.length>1?U(`${list[0]}〜${list[list.length-1]}`,`${list[0]} to ${list[list.length-1]}`):String(list[0]);
    if(!r.riskyHeights.length)return formula+U(`。いちばん深い高さ${r.safeHeights[0]}でも残る幅が${2*r.safeHeights[0]}なので、危険な鍵はありません。`,`. Even the deepest height, ${r.safeHeights[0]}, leaves ${2*r.safeHeights[0]}, so no key is risky.`);
    // The heights that are not risky, one by one, and the count of the risky keys as a subtraction.
    return U(`危険でない高さは${r.safeHeights.join('・')}の${r.perPlace}通り→${nw(`${Array(o.wafers).fill(r.perPlace).join('×')}＝${fmt(r.realistic)}通り`)}（現実的）。危険は${nw(`${fmt(r.total)}−${fmt(r.realistic)}＝${fmt(r.risky)}通り`)}。`,`The heights that are not risky are ${r.safeHeights.join(', ')} (${r.perPlace} ways) → ${nw(`${Array(o.wafers).fill(r.perPlace).join(' × ')} = ${fmt(r.realistic)}`)} (realistic). Risky: ${nw(`${fmt(r.total)} − ${fmt(r.realistic)} = ${fmt(r.risky)}`)}.`);
  }
  function renderCount() {
    const count=C.countKeyDiffers(state.count);
    COUNT_GROUPS.forEach(([id,,,options])=>options.forEach(([value])=>{
      const b=$(`count-${id}-${value}`);b.setAttribute('aria-checked',String(state.count[id]===value));b.tabIndex=state.count[id]===value?0:-1;
      b.disabled=id==='orientation'&&state.count.faces==='single';
    }));
    $('count-steps').value=String(state.count.steps);$('count-wafers').value=String(state.count.wafers);
    setText('count-why',state.count.faces==='single'?U('片面の錠前では、板はすべて上の溝へ出るので、板が出る側は選びません。','On a single-sided lock every wafer sticks out into the upper groove, so the side is not a choice.'):'');
    D.renderCount($('count-chart'),{count,lang:state.lang,columns:tiny.matches?2:slim.matches?3:0});
    const status=countStatus(count);
    setText('count-title',status.title);setRich('count-body',status.body);setRich('count-aha-text',status.aha);
    // The narrowest part of the blade, for the kind of key chosen.
    const thin=C.narrowestBlade(state.count),percent=Math.round(thin.ratio*100);
    D.renderBlade($('narrow-chart'),{result:thin,lang:state.lang});
    setRich('narrow-value',thin.keyType==='reversible'
      ?U(`リバーシブルの鍵：残る刃の幅は${nw(`${thin.deepest}＋${thin.deepest}＝${thin.width}目盛り`)}（刃の幅${thin.blade}目盛りの約${percent}%）で、${thin.risky?`基準の${C.RISKY_WIDTH}以下なので危険です。`:`基準の${C.RISKY_WIDTH}より太いので危険ではありません。`}`,`Reversible key: what is left of the blade is ${nw(`${thin.deepest} + ${thin.deepest} = ${thin.width}`)} marks (about ${percent}% of its width of ${thin.blade} marks), ${thin.risky?`no more than the limit of ${C.RISKY_WIDTH}, so it is risky.`:`more than the limit of ${C.RISKY_WIDTH}, so it is not at risk.`}`)
      :U(`片側ずつ刻んだ鍵：残る刃の幅は${nw(`${thin.deepest}＋${C.BLADE}＝${thin.width}目盛り`)}（刃の幅${thin.blade}目盛りの約${percent}%）で、基準の${C.RISKY_WIDTH}より太いので危険ではありません。`,`Key cut on one edge per wafer: what is left of the blade is ${nw(`${thin.deepest} + ${C.BLADE} = ${thin.width}`)} marks (about ${percent}% of its width of ${thin.blade} marks), more than the limit of ${C.RISKY_WIDTH}, so it is not at risk.`));
    // Where the numbers come from: the height of the deepest cut is what is
    // left on a cut edge; an edge that is not cut keeps 5.5.
    setText('narrow-why',thin.keyType==='reversible'
      ?U(`${thin.deepest}は、いちばん深い段（高さ${thin.deepest}）を刻んだあと、上と下の縁にそれぞれ残る幅です。目盛りはこの模型のもので、実寸ではありません。`,`${thin.deepest} is what is left on each of the upper and lower edges after the deepest cut (height ${thin.deepest}). The marks are those of this model, not real sizes.`)
      :U(`${thin.deepest}は、刻んだ縁に残る幅（いちばん深い段の高さ）、${C.BLADE}は刻んでいない反対の縁の幅（刃の幅${thin.blade}の半分）です。目盛りはこの模型のもので、実寸ではありません。`,`${thin.deepest} is what is left on the cut edge (the height of the deepest cut), and ${C.BLADE} is the edge that is not cut (half the blade width of ${thin.blade}). The marks are those of this model, not real sizes.`));
    // Keys at risk of breaking (what is left is half the blade or less), and
    // what is left of the count: the whole − the risky = the realistic.
    const risk=C.riskyKeys(state.count);
    setRich('narrow-count',riskText(risk));
    const panel=$('panel-count');
    Object.assign(panel.dataset,{faces:state.count.faces,orientation:state.count.orientation,keyType:state.count.keyType,steps:state.count.steps,wafers:state.count.wafers,total:count.total,narrow:thin.width,risky:risk.risky,realistic:risk.realistic});
  }
  function renderCompare() {
    const i=state.change.index;
    COUNT_GROUPS[2][3].forEach(([value])=>{const b=$('change-kind-'+value);b.setAttribute('aria-checked',String(state.change.keyType===value));b.tabIndex=state.change.keyType===value?0:-1;});
    const after=C.changedLock('double',i,{flip:state.change.flip,window:state.change.window===null?undefined:state.change.window});
    // The key for the original lock, cut for its wafers.
    const keyCut={type:state.change.keyType,flipped:false,sides:[...C.SIDES]};
    const model=C.sample(C.CORRECT,1,keyCut,after);
    const before=C.validateLock();
    const heading=U(`${i+1}番の板`,`Wafer ${i+1}`);
    const front={key:C.CORRECT,cut:keyCut,insertion:1,angle:0,selected:i,lang:state.lang,tight:narrow.matches,compact:pair.matches,showBlockers:true,heading};
    D.renderFront($('change-before'),Object.assign({},front,{lock:before}));
    // What was changed (the window of the chosen wafer) is outlined in the changed lock.
    D.renderFront($('change-after'),Object.assign({},front,{lock:after,markWindow:changed()}));
    // The height of the window (which step of the cut it needs), not a number of steps.
    const value=lock=>U(`${sideName(lock.sides[i])}・高さ${lock.windows[i]}`,`${sideName(lock.sides[i])}, height ${lock.windows[i]}`);
    setText('change-value-before',value(before));setText('change-value-after',value(after));
    setText('change-after-name',changed()?U('変えた錠前','Changed lock'):U('変える錠前','Lock to change'));
    const compared=changeStatus(model);
    setText('change-title',compared.title);setText('change-body',compared.body);setRich('change-aha-text',compared.aha);
    $('change-status').classList.toggle('warn',compared.tone==='warn');
    for(let k=0;k<5;k++){$('change-number-'+k).setAttribute('aria-checked',String(k===i));$('change-number-'+k).tabIndex=k===i?0:-1;}
    const step=after.windows[i];
    // A disabled button drops the keyboard focus; hand it to the chosen number.
    const limits={'change-lower':step<=1,'change-higher':step>=5,'change-original':!changed()};
    for(const id of Object.keys(limits)){
      if(limits[id]&&document.activeElement===$(id))$('change-number-'+i).focus({preventScroll:true});
      $(id).disabled=limits[id];
    }
    $('change-flip').setAttribute('aria-pressed',String(state.change.flip));
    const panel=$('panel-compare');
    Object.assign(panel.dataset,{keyType:state.change.keyType,changeIndex:i+1,flip:state.change.flip,window:step,aligned:model.alignedCount});
  }
  function keyResult(key) {
    const wrong=C.sample(key,1,cut()).wafers.filter(w=>!w.aligned);
    // A key cut on one edge per wafer, upside down: every wafer rests on an uncut edge.
    if(wrong.length&&state.flipped&&state.keyType==='split')return U('裏返しでは合わない','Not upside down');
    const low=wrong.filter(w=>w.blocker==='spring').map(w=>w.index-1),high=wrong.filter(w=>w.blocker==='opposite').map(w=>w.index-1);
    if(!wrong.length)return U('合う鍵','Fits');
    if(!high.length)return U(`${waferNames(low)}が低い`,`Low at ${low.map(i=>i+1).join(', ')}`);
    if(!low.length)return U(`${waferNames(high)}が高い`,`High at ${high.map(i=>i+1).join(', ')}`);
    return U('合わない鍵','Does not fit');
  }
  // Title, up to three sentences, and an optional "aha" note for the key tab.
  function keyStatus(model) {
    const title=U(`そろった板：${model.alignedCount}/5枚`,`Wafers lined up: ${model.alignedCount}/5`);
    if(!keyChosen())return {tone:'',title:U('鍵を選んでください','Choose a key'),
      body:U('鍵A・B・Cの3本を試して、合う鍵を探します。まず上の3本から1本選んでください。','Try keys A, B, and C to find the one that fits. First choose one of the three above.'),aha:''};
    if(state.angle===C.TURN)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('内筒が回りました（この模型では90°まで回ります）。外筒と溝は動きません。実物では、内筒の奥の部品が動いて、扉や引き出しを止めている爪が外れます。','The plug has turned (90° at most in this model). The housing and its grooves do not move. In a real lock, a part behind the plug moves and releases the catch that holds the door or drawer shut.'),
      aha:U('いまは鍵を抜けません。板の両端の外が外筒の壁になり、板が上下に動けないからです。','The key cannot come out now. The housing wall is right outside both ends of each wafer, so the wafers cannot move.')};
    if(state.angle>0)return {tone:'',title:state.playing?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('鍵と板とばねは、内筒と一緒に回ります。','The key, the wafers, and their springs turn together with the plug.'),aha:''};
    if(state.insertion===0)return {tone:'',title,
      body:U('鍵がないとき、5枚の板はばねに押されて、端が外筒の溝に入っています。1・3・5番は上の溝、2・4番は下の溝です。この板の端がかんぬき（扉が開かないように通す横棒）の役目をして、内筒は回りません。','With no key, springs push the ends of the five wafers into grooves in the housing: wafers 1, 3, and 5 into the upper groove, 2 and 4 into the lower one. These ends act as bolts (bars that hold a door shut), so the plug cannot turn.'),
      aha:keywayShown()?U('鍵穴をのぞくと、上と下の両方に板の端が見えます。','Look into the keyway: the ends of wafers show both above and below.'):
        U('鍵は板を押し出すのではありません。5枚の板を内筒の中へ引き込む道具です。','A key does not push the wafers out. It is a tool that pulls all five wafers into the plug.')};
    if(state.insertion<1)return {tone:'',title,
      body:U('鍵の鍵山に沿って、板が上下しています。','The wafers move up and down along the cuts of the key.'),
      aha:U('上に出る板は鍵の下の縁に、下に出る板は鍵の上の縁に当たります。','A wafer that sticks out upward rests on the lower edge of the key, and one that sticks out downward on its upper edge.')};
    if(model.allAligned){
      if(state.phase==='ready'){
        const rest=['A','C'].filter(name=>!state.tried[name]);
        return {tone:'',title,body:U('元の位置に戻りました。鍵を抜けます。','The plug is back where it started. You can pull the key out.'),
          aha:!rest.length?U('3本とも試しました。「自分で鍵を作る」で、鍵山を変えて確かめられます。','You have tried all three keys. Under “Make your own key,” you can change the cuts and check.'):
            U(`次は${rest.map(name=>'鍵'+name).join('と')}を試してください。どの板が内筒を止めるでしょうか。`,`Try ${rest.map(name=>'key '+name).join(' and ')} next. Which wafer will stop the plug?`)};
      }
      return {tone:'',title,
        body:U('5枚とも、板の両端が内筒の中に収まりました。外筒の溝に入っている板がなくなったので、内筒を回せます。','On all five wafers, both ends now sit inside the plug. No wafer is left in a groove of the housing, so the plug can turn.'),
        aha:state.flipped?U('リバーシブルの鍵は、上と下の縁に同じ鍵山があるので、裏返しても開きます。','A reversible key has the same cuts on both edges, so it opens either way up.'):
          U('板の長さは内筒の太さと同じです。だから、ぴったり収まる位置は1つだけです。','Each wafer is as long as the plug is wide. So there is only one place where it fits exactly.')};
    }
    const wrong=model.wafers.filter(w=>!w.aligned);
    if(state.flipped&&state.keyType==='split'){
      // Upside down, the uncut edges come under the wafers. Say which wafer
      // ends are in which groove.
      const group=g=>wrong.filter(w=>w.groove===g).map(w=>w.index);
      const list=[['down',U('下の溝','the lower groove')],['up',U('上の溝','the upper groove')]].filter(([g])=>group(g).length);
      const ja=list.map(([g,name])=>`${group(g).join('・')}番の板の端は${name}`).join('、');
      const en=list.map(([g,name],i)=>`${i?'the':'The'} ${group(g).length>1?'ends':'end'} of ${waferNames(group(g).map(n=>n-1))} ${group(g).length>1?'are':'is'} in ${name}`).join(', and ');
      return {tone:'warn',title,
        body:U(`鍵を裏返して差しています。この鍵は片側ずつ刻んであるので、板には刻んでいない縁が当たります。${ja}に出ているので、内筒は回りません。`,`The key is in upside down. It is cut on one edge per wafer, so each wafer now rests on an uncut edge. ${en}, so the plug cannot turn.`),
        aha:U('片側ずつ刻んだ鍵は、決まった向きでしか使えません。','A key cut on one edge per wafer works only one way up.')};
    }
    const low=wrong.filter(w=>w.blocker==='spring'),high=wrong.filter(w=>w.blocker==='opposite');
    const count=model.alignedCount;
    const still=count>1?U(`ほかの${count}枚がそろっていても、内筒は回りません。`,`The plug cannot turn, even with the other ${['','one','two','three','four'][count]} lined up.`):U('内筒は回りません。','The plug cannot turn.');
    // Which end of a wafer is in which groove: the end on the spring side is
    // the upper end for a wafer that sticks out upward.
    const end=(w,ja)=>w.groove==='up'?(ja?'上の端が上の溝':'upper end is in the upper groove'):(ja?'下の端が下の溝':'lower end is in the lower groove');
    let body,aha;
    if(wrong.length===1&&low.length){
      const w=low[0],n=w.index;
      body=U(`${n}番の鍵山が低く、板を引き込みきれません。板の${end(w,true)}に残っているので、${still}`,`Cut ${n} is too low to pull the wafer all the way in. Its ${end(w,false)}, so ${still.charAt(0).toLowerCase()+still.slice(1)}`);
      aha=U(`${n}番の板は、あと${nw(w.out+'段')}引き込むとそろいます。`,`Wafer ${n} lines up if it is pulled in ${w.out} more ${w.out>1?'steps':'step'}.`);
    }else if(wrong.length===1){
      const w=high[0],n=w.index;
      body=U(`${n}番の鍵山が高く、板を引き込みすぎています。板の${end(w,true)}に出ているので、${still}`,`Cut ${n} is too high and pulls the wafer in too far. Its ${end(w,false)}, so ${still.charAt(0).toLowerCase()+still.slice(1)}`);
      aha=U('引き込みすぎても、反対側の溝が板を止めます。','Pulled in too far, a wafer is stopped by the groove on the other side.');
    }else{
      const names=list=>waferNames(list.map(w=>w.index-1));
      body=!high.length?U(`${names(low)}の鍵山が低く、板の端がばね側の溝に残っています。${still}`,`The cuts for ${names(low)} are too low, so their ends stay in the groove on the spring side. ${still}`):
        !low.length?U(`${names(high)}の鍵山が高く、板の端が反対側の溝に出ています。${still}`,`The cuts for ${names(high)} are too high, so their ends are pulled into the groove on the other side. ${still}`):
        U(`${names(low)}の鍵山が低く、板の端がばね側の溝に残っています。${names(high)}の鍵山は高く、板の端が反対側の溝に出ています。`,`The cuts for ${names(low)} are too low, so their ends stay in the groove on the spring side. The cuts for ${names(high)} are too high, so their ends are pulled into the other groove.`);
      aha=U('鍵山が低くても高くても、板の端が溝に出て内筒を止めます。','Whether a cut is too low or too high, the end of the wafer is in a groove and stops the plug.');
    }
    return {tone:'warn',title,body,aha};
  }
  // The keyway is on screen: the front view shows the keyway, and the front
  // view is shown (always from 1024px).
  function keywayShown() { return state.look==='keyway'&&(wide.matches||state.view==='front'); }
  function render() {
    const model=C.sample(state.key,state.insertion,cut()), turning=state.angle>0, keyMovable=canMoveKey();
    const draw={key:state.key,cut:cut(),insertion:state.insertion,angle:state.angle,selected:state.selected,lang:state.lang,keyInteractive:keyMovable&&keyChosen(),
      crop:!wide.matches,tall:small.matches,tight:narrow.matches,markSelected:wide.matches||state.frontSeen,showBlockers:state.insertion===1,markCuts:state.preset==='A'||state.preset==='C',hint:state.insertion===0&&keyMovable&&keyChosen()&&!state.playing};
    const panel=$('panel-key');
    panel.dataset.insertion=state.insertion;panel.dataset.angle=state.angle;panel.dataset.phase=state.phase;panel.dataset.playing=state.playing;panel.dataset.aligned=model.alignedCount;
    TABS.forEach(([tab])=>{$('panel-'+tab).hidden=tab!==state.tab;$('tab-'+tab).setAttribute('aria-selected',state.tab===tab);$('tab-'+tab).tabIndex=state.tab===tab?0:-1;});
    // Keys A, B, C: one is chosen (none for a key made by hand, and then
    // the first one takes the Tab key).
    for(const name of Object.keys(presets)){
      $('key-'+name).setAttribute('aria-checked',String(state.preset===name));$('key-'+name).disabled=!keyMovable;
      $('key-'+name).tabIndex=state.preset===name||((state.preset==='custom'||state.preset===null)&&name==='A')?0:-1;
      setText('key-result-'+name,state.tried[name]?keyResult(presets[name]):U('まだ試して​いません','Not tried yet'));
      $('key-'+name).dataset.tried=state.tried[name];
    }
    // The key buttons show the kind of key chosen, the right way up.
    if(iconKind!==state.keyType){iconKind=state.keyType;for(const name of Object.keys(presets))D.renderKey($('key-shape-'+name),presets[name],'',true,{type:state.keyType,flipped:false});}
    // The badge next to the title: a key made by hand, and/or upside down.
    const badge=[state.preset==='custom'?U('作った鍵','Your key'):'',state.flipped?U('裏返し','Upside down'):''].filter(Boolean).join(U('・',' · '));
    $('key-custom').hidden=!badge;setText('key-custom-name',badge);setText('key-custom-cuts',state.preset==='custom'?state.key.join(U('・','-')):'');
    const shape=[state.key.join(),state.keyType,state.flipped].join('/');
    if(previewKey!==shape){previewKey=shape;D.renderKey($('key-edit-shape'),state.key,U('いまの鍵の形','The shape of the key now'),false,cut());
      // On narrow screens the side view shows only the tip of the key: a small
      // picture of the whole key sits in the corner of the drawing.
      D.renderKey($('key-mini'),state.key,U('鍵の全体の形','The whole key'),false,cut());}
    const reversible=state.keyType==='reversible';
    setText('edit-edges',reversible?U('鍵山は、上と下の両方の縁に同じ高さで刻みます。',' Each cut is made on both the upper and the lower edge, at the same height.'):U('1・3・5番は鍵の下の縁、2・4番は上の縁にあります。',' Cuts 1, 3, and 5 are on the lower edge of the key, and cuts 2 and 4 on the upper edge.'));
    state.key.forEach((v,i)=>{$('cut-'+i).value=v;$('cut-'+i).disabled=!keyMovable;
      setText('edge-name-'+i,reversible?U('（上下の縁）','(both edges)'):C.edgeOf(i)==='lower'?U('（下の縁）','(lower edge)'):U('（上の縁）','(upper edge)'));});
    KINDS.forEach(([id])=>{$('kind-'+id).setAttribute('aria-checked',String(state.keyType===id));$('kind-'+id).tabIndex=state.keyType===id?0:-1;$('kind-'+id).disabled=!keyMovable;});
    $('key-flip').checked=state.flipped;$('key-flip').disabled=!keyMovable;
    $('front-look').checked=state.look==='keyway';
    $('insertion').value=Math.round(state.insertion*1000);$('insertion').disabled=!keyMovable||!keyChosen();
    $('insertion-value').textContent=Math.round(state.insertion*100)+'%';
    $('speed').value=state.speed;
    const status=keyStatus(model);
    // While the key or the plug is moving the text changes many times; it is
    // read aloud once, when the movement has stopped.
    $('key-status').setAttribute('aria-live',state.playing||keyDrag?'off':'polite');
    setText('alignment',status.title);setText('reason',status.body);setRich('aha-text',status.aha);$('aha').hidden=!status.aha;
    $('key-status').classList.toggle('warn',status.tone==='warn');$('key-status').classList.toggle('open',status.tone==='open');
    // Two buttons carry the whole sequence. While something moves, the button
    // that started it becomes "Stop"; the next step is the filled button.
    const moving=state.playing&&['insert','withdraw'].includes(state.phase),rotating=state.playing&&['rotate','return'].includes(state.phase);
    const turnBack=state.angle===C.TURN||(turning&&state.phase==='return');
    setText('key-action',moving?U('止める','Stop'):keyDirection()==='withdraw'?U('鍵を抜く','Pull key out'):U('鍵を入れる','Insert key'));
    $('key-action').disabled=!keyMovable;
    // Before a key is chosen the button stays focusable and says why under it.
    $('key-action').setAttribute('aria-disabled',String(!keyChosen()));
    setText('turn-action',rotating?U('止める','Stop'):turnBack?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    // The button stays focusable while it cannot be used, so the reason
    // under it is read together with its name.
    const turnLocked=!model.canTurn||moving;
    $('turn-action').setAttribute('aria-disabled',String(turnLocked));$('turn-action').dataset.locked=turnLocked;
    const turnNext=turning||rotating||(model.canTurn&&state.phase!=='ready');
    $('turn-action').classList.toggle('primary',turnNext);$('key-action').classList.toggle('primary',!turnNext);
    setText('key-why',!keyChosen()?U('まず鍵A・B・Cから1本選んでください。','First choose key A, B, or C.'):!keyMovable?(turnBack||state.angle===0?U('元に戻すと、鍵を抜けます。','Turn the plug back to pull the key out.'):U('最後まで回してから元に戻すと、鍵を抜けます。','Finish turning, then turn back to pull the key out.')):state.insertion<1?U('鍵を奥まで入れると回せます。','Insert the key all the way to turn the plug.'):!model.canTurn?U('板がそろっていないので回せません。','The wafers are not lined up, so the plug cannot turn.'):'');
    $('stage').dataset.view=state.view;$('stage').dataset.look=state.look;
    VIEWS.forEach(([id])=>{$('view-'+id).setAttribute('aria-checked',String(state.view===id));$('view-'+id).tabIndex=state.view===id?0:-1;});
    // The switch for what the front view shows is there while the front
    // view is on screen.
    $('look-row').hidden=!(wide.matches||state.view==='front');
    $('keyway-note').hidden=!keywayShown();
    panel.dataset.look=state.look;panel.dataset.keyType=state.keyType;panel.dataset.flipped=state.flipped;panel.dataset.preset=state.preset;
    $('side').classList.toggle('is-dragging',!!keyDrag);$('side').dataset.keyInteractive=keyMovable;
    if(state.tab==='key'){
      // Number circles are rebuilt on each draw; keep keyboard focus on them.
      const active=document.activeElement,focused=$('side').contains(active)?active.closest('[data-wafer-select]'):null;
      D.renderSide($('side'),draw);D.renderFront($('front'),draw);D.renderKeyway($('keyway'),draw);
      if(focused&&(wide.matches||state.view==='side'))$('side').querySelector(`[data-wafer-select="${focused.dataset.waferSelect}"]`).focus({preventScroll:true});
    }
    if(state.tab==='count')renderCount();
    if(state.tab==='compare')renderCompare();
    if(state.tab==='tool')renderTool();
  }
  // A note left by a stroke (the half diamond pressed toward its back, a
  // stroke that did not reach): said even when the half diamond, drawn out
  // of the lock, no longer counts as raking.
  const rakeNote=()=>['backside','short','notout'].includes(state.tool.note);
  // Title, body, and an optional "aha" note for "Open with tools".
  function toolStatus(model) {
    const t=state.tool,hint=t.hint,c=model.contact;
    const title=U(`段差に乗った板：${model.setCount}/5枚`,`Wafers set: ${model.setCount}/5`);
    const num=i=>U(`${i+1}番`,`wafer ${i+1}`),Num=i=>U(`${i+1}番`,`Wafer ${i+1}`);
    const way=i=>C.SIDES[i]==='up'?U('下へ','down'):U('上へ','up');
    const groove=g=>g==='up'?U('上の溝','the upper groove'):U('下の溝','the lower groove');
    // Which part of the pick pushes: now (by), or to move wafer i toward the
    // middle or back toward its spring, as the tip points now (part).
    const named=p=>p==='back'?U('ピックの背','the back of the pick'):U('ピックの先','the tip of the pick');
    const by=U(`${named(c.part)}で`,`with ${named(c.part)}`);
    const part=(i,middle)=>((C.SIDES[i]==='up')===middle)===(c.facing==='down')?'tip':'back';
    if(t.angle===C.TURN)return {tone:'open',title:U('開きました','Unlocked'),
      body:U('鍵を使わずに内筒が回りました。5枚の板は、両端が内筒の中に収まったまま、内筒と一緒に回ります。外筒と溝は動きません。','The plug has turned without a key. All five wafers turn with it, both ends inside the plug. The housing and its grooves do not move.'),
      aha:U('実物のディスクタンブラー錠には、板の横にサイドバー（内筒と外筒の境目をまたいで内筒を止める棒）という部品を足して、この開け方を難しくしたものがあります。','Some real wafer locks add a part called a sidebar (a bar across the line between the plug and the housing that stops the plug) beside the wafers to make this harder.')};
    if(t.angle>0)return {tone:'',title:t.moving?U('内筒が回っています','The plug is turning'):U('内筒を途中で止めました','The plug is stopped partway'),
      body:U('5枚の板は、両端が内筒の中に収まったまま、内筒と一緒に回ります。外筒と溝は動きません。','All five wafers turn with the plug, both ends inside it. The housing and its grooves do not move.'),aha:''};
    const chosen=c.selected,under=c.inserted===1,w=under?model.wafers[chosen]:null,held=Boolean(w&&w.held);
    if(!model.tension){
      const none=hint?U('テンションをかけていないので、挟まれている板はありません。','No tension is applied, so no wafer is pinched.'):'';
      if(t.note==='returned')return {tone:'',title,
        body:U('元の位置に戻りました。テンションも抜いたので、板は5枚ともばねに押されて元の溝に戻りました。','The plug is back where it started. The tension is off too, so springs have pushed all five wafers back into their grooves.'),
        aha:U('回す方向や錠前のばらつきの例を変えると、挟まれる順が変わります。下の「挟まれる順」の欄で試せます。','A different turning direction or another example of variation changes the order of pinching. Try it under “Order of pinching” below.')};
      if(t.note==='released')return {tone:'',title,
        body:U('テンションを抜いたので、段差に乗っていた板はばねに押されて、すべて元の溝に戻りました。もう一度テンションをかけて、最初からやり直してください。','The tension is off, so springs have pushed every wafer that was set back into its groove. Apply tension again and start over.'),aha:none};
      if(model.raking||rakeNote())return ballLoose(model,none);
      if(t.note==='dropped')return {tone:'',title,
        body:U('ピックを離すと、板はばねに押されて元の溝に戻りました。上のスイッチでテンションをかけてから、もう一度動かしてください。','When the pick let go, the spring pushed the wafer back into its groove. Apply tension with the switch above, then move it again.'),aha:none};
      if(held&&w.out!==C.REST)return {tone:'',title,
        body:U(`${num(chosen)}の板を${by}押しています。テンションをかけていないので、ピックを離すと板は元に戻ります。上のスイッチでテンションをかけてください。`,`You are pushing ${num(chosen)} ${by}. No tension is applied, so the wafer goes back when the pick lets go. Apply tension with the switch above.`),aha:none};
      if(under)return {tone:'',title,
        body:U(`ピックの先が${num(chosen)}の板の窓に入りました。板を段差に乗せるには、テンションが要ります。上のスイッチでテンションをかけてください。`,`The tip of the pick is in the window of ${num(chosen)}. A wafer can be set only with tension. Apply tension with the switch above.`),aha:none};
      return {tone:'',title,
        body:U('まず、上のスイッチでテンション（内筒を回す力）をかけてください。マゼンタのテンションレンチが、鍵穴の上下にかかります。そのあと番号の丸を押してピックを入れ、板を動かします。','First, apply tension (a force that turns the plug) with the switch above. A magenta tension wrench rests on both ends of the keyway. Then select a numbered circle to put the pick in, and move the wafer.'),
        aha:none||U('1・3・5番は上の溝に出ているので下へ、2・4番は下の溝に出ているので上へ動かすと、そろいます。','Wafers 1, 3, and 5 stick out into the upper groove, so they line up when moved down; 2 and 4 stick out into the lower groove, so they line up when moved up.')};
    }
    const b=model.bindingIndex;
    if(model.raking||rakeNote())return ballStatus(model);
    if(t.note==='notpinched'&&under&&!held&&model.oversetIndex===null)return {tone:'',title,
      body:U(`${num(chosen)}の板は挟まれていませんでした。ほかの板を試してください。`,`${Num(chosen)} was not pinched. Try another wafer.`)+(hint&&b!==null?U(`いま挟まれているのは${num(b)}です。`,` The pinched one now is ${num(b)}.`):''),aha:''};
    if(model.oversetIndex!==null){
      const o=model.oversetIndex,ow=model.wafers[o];
      if(held&&chosen===o&&c.edge==='back'&&c.out>ow.out-1e-9)return {tone:'warn',title:U('引き込みすぎです','Pulled in too far'),
        body:U(`${num(o)}の板を${by}押し戻しています。板の両端がシアラインにそろう位置まで戻すと、板が段差に乗ります。`,`You are pushing ${num(o)} back ${by}. Bring it back until both ends are on the shear lines, and it is set.`),aha:''};
      // Which way to move the pick to push it back: toward the wafer's spring.
      const backUp=C.SIDES[o]==='up';
      return {tone:'warn',title:U('引き込みすぎです','Pulled in too far'),
        body:U(`${num(o)}の板を引き込みすぎて、反対の端が${groove(ow.groove)}へ出ました。今度は${groove(ow.groove)}の側面に挟まれて止まっています。ピックを${backUp?'上':'下'}へ動かして押し戻すか、テンションを抜くと戻ります。`,`${Num(o)} is pulled in too far, and its other end is out in ${groove(ow.groove)}. Now it is pinched against the side of that groove. Move the pick ${backUp?'up':'down'} to push it back, or take the tension off, and it goes back.`)+
          (hint?U(`${backUp?'上':'下'}へ動かすと、${named(part(o,false))}で押し戻せます。`,` Moved ${backUp?'up':'down'}, ${named(part(o,false))} pushes it back.`):''),
        aha:U('鍵山が高すぎる鍵と同じ止まり方です。','A key with a cut that is too high gets stopped the same way.')};
    }
    if(model.canTurn)return {tone:'',title,
      body:U('5枚とも、板の端が溝の横の段差（外筒の内面）に乗りました。外筒の溝に入っている板がないので、鍵がなくても内筒を回せます。','All five wafers are set, their ends resting on the ledges of the housing. No wafer is in a groove, so the plug can turn without a key.'),
      aha:U(`段差に乗った順は、${model.order.map(i=>i+1+'番').join('→')}でした。この順は、錠前のばらつきと回す方向で決まります。`,`The wafers were set in the order ${model.order.map(i=>i+1).join(' → ')}. The variation of the lock and the turning direction decide that order.`)};
    if(held&&w.set&&model.justSet!==chosen&&t.lastSet!==chosen)return {tone:'',title,
      body:U(`${num(chosen)}の板は段差に乗っています。両端が外筒の内面に乗っているので、ピックで押しても動きません。`,`${Num(chosen)} is set. Both its ends rest on the inner surface of the housing, so the pick cannot move it.`),aha:''};
    const kind=model.setCount===1?U('ピンタンブラー錠（座学カード07）では上ピンが段差に乗りますが、ディスクタンブラー錠では、板そのものが外筒の内面の段差に乗ります。','In a pin tumbler lock (Learn, card 07), a driver pin is set on a ledge. In a wafer lock, the wafer itself is set on the inner surface of the housing.'):
      U('この模型の板は1枚もので、ギザギザもないので、途中で引っかかって段差に乗ったように見えること（フォールスセット）は起きません。','The wafers of this model are single pieces with no saw teeth, so none gets caught partway and only looks set (a false set).');
    if(t.lastSet===chosen&&w&&w.set){
      if(held)return {tone:'',title,
        body:U(`${num(chosen)}の板がそろって、段差に乗りました。ここでピックを離しても、板は戻りません。`,`${Num(chosen)} has lined up and is set. Let go of the pick now; the wafer does not go back.`),aha:kind};
      return {tone:'',title,
        body:U(`${num(chosen)}の板が段差に乗りました。内筒がわずかに回り、板の両端が溝の縁からずれて、溝の横の段差（外筒の内面）に乗りました。`,`${Num(chosen)} is set. The plug turned a little, and both ends of the wafer moved off the edges of the grooves onto the inner surface of the housing.`)+(hint?U(`次は${num(b)}が挟まれています。`,` Next, ${num(b)} is pinched.`):''),aha:kind};
    }
    if(held&&!w.binding&&!w.set)return {tone:'',title,
      body:U(`${num(chosen)}の板を${by}押しています。挟まれていないので、ピックを離すと元に戻ります。`,`You are pushing ${num(chosen)} ${by}. It is not pinched, so it goes back when the pick lets go.`)+(hint?U(`いま挟まれているのは${num(b)}です。`,` The pinched one now is ${num(b)}.`):''),aha:''};
    if(held&&w.binding)return {tone:'',title,
      body:U(`${num(chosen)}の板を${by}押して動かしています。板の両端が紫の点線（シアライン）にそろうまで動かします。`,`You are moving ${num(chosen)} ${by}. Move it until both ends are on the purple dashed shear lines.`),
      aha:U(`${num(chosen)}の板は${groove(C.SIDES[chosen])}に出ているので、${way(chosen)}動かすとそろいます。`,`${Num(chosen)} sticks out into ${groove(C.SIDES[chosen])}, so it lines up when moved ${way(chosen)}.`)};
    const first=model.setCount===0;
    const firstAha=U('5枚の板の通り道は、わずかにずれて並んでいます。だからテンションをかけると、5枚同時ではなく、まず1枚だけが挟まれます。','The slots of the five wafers are each a little off. So with tension, not all five but just one wafer gets pinched first.');
    if(!hint)return {tone:'',title,
      body:U('まだ段差に乗っていない板の1枚が、端を溝の側面に押し付けられて、挟まれています。','One of the wafers not set yet has its end pressed against the side of its groove: it is pinched.')+
        (under?U('ピックで板を動かします。',' Move a wafer with the pick.'):U('番号の丸を押すと、ピックが入ります。',' Select a numbered circle to put the pick in.')),
      aha:first?firstAha:''};
    const pinched=U(`${num(b)}の板が、端を溝の側面に押し付けられて、挟まれています。`,`${Num(b)} has its end pressed against the side of its groove: it is pinched.`);
    return {tone:'',title,
      body:pinched+(!under||chosen!==b?U(`図の${'①②③④⑤'[b]}を押すと、ピックの先が${num(b)}の板の窓に入ります。`,` Select circle ${b+1} in the diagram to put the tip of the pick into its window.`):
        (first?U(`まず${num(b)}を${way(b)}動かします。`,` Move ${num(b)} ${way(b)} first;`):U(`次は${num(b)}を${way(b)}動かします。`,` Move ${num(b)} ${way(b)} next;`))+
          U(`いまの向きでは、${named(part(b,true))}で押します。`,` as the pick points now, ${named(part(b,true))} pushes it.`)),
      aha:first?firstAha:''};
  }
  // The ball pick: the words shared by its status texts.
  const ballWords=()=>({
    num:i=>U(`${i+1}番`,`wafer ${i+1}`),Num:i=>U(`${i+1}番`,`Wafer ${i+1}`),
    edges:p=>p==='up'?U('上の縁','upper edges'):U('下の縁','lower edges'),
    groove:g=>g==='up'?U('上の溝','the upper groove'):U('下の溝','the lower groove'),
    // The wafers a stroke moves toward the middle.
    moved:p=>p==='up'?U('2・4番','wafers 2 and 4'):U('1・3・5番','wafers 1, 3, and 5'),
    doing:(p,f)=>U(`ボールを窓の${p==='up'?'上':'下'}の縁に${f==='firm'?'強く':'弱く'}押し当てて、かいています。`,`The ball is pressed ${f==='firm'?'firmly':'lightly'} against the ${p==='up'?'upper':'lower'} edges of the windows and rakes them.`),
    inference:U('テンションが強いと挟まれた板が固くて動かない、というのは資料ではなく、この模型の推論です。','That heavy tension makes the pinched wafer too stiff to move is not from a source but an inference of this model.')
  });
  // The ball pick without tension.
  // The half diamond rakes only on the side of its peak.
  const peakOnly=()=>U('ハーフダイヤモンドは山の向いた側の縁だけをかきます。反対の縁は「先」を切り替えてかきます。','The half diamond rakes only the edges on the side of its peak. Turn the tip over to rake the other edges.');
  function backSideStatus(model,title) {
    const up=model.contact.facing==='up';
    return {tone:'warn',title,
      body:U(`先（山）が${up?'上':'下'}を向いているので、${up?'下':'上'}の縁はかけません。「先：上｜下」で${up?'下':'上'}に切り替えてください。`,`The tip (the peak) points ${up?'up':'down'}, so it cannot rake the ${up?'lower':'upper'} edges. Switch “Tip” to ${up?'Down':'Up'}.`),
      aha:U('ハーフダイヤモンドの平らな背の側は、縁に当たらずに通りすぎます。','The flat back of the half diamond slides past the edges without pressing them.')};
  }
  function ballLoose(model,none) {
    const w=ballWords(),b=model.ball,title=U(`段差に乗った板：${model.setCount}/5枚`,`Wafers set: ${model.setCount}/5`);
    if(state.tool.note==='backside')return backSideStatus(model,title);
    if(b.press)return {tone:'',title,
      body:w.doing(b.press,model.force)+U('テンションをかけていないので、ボールが通りすぎると板は元に戻ります。上のスイッチでテンションをかけてください。',' No tension is applied, so each wafer goes back once the ball has passed. Apply tension with the switch above.'),aha:none};
    if(state.tool.note==='loose')return {tone:'',title,
      body:U('ボールでかきましたが、テンションをかけていないので、板はすべて元に戻りました。上のスイッチでテンションをかけてから、もう一度かいてください。','The ball raked the wafers, but with no tension they all went back. Apply tension with the switch above, then rake again.'),aha:none};
    return {tone:'',title,
      body:U('まず、上のスイッチでテンション（内筒を回す力）をかけてください。マゼンタのテンションレンチが、鍵穴の上下にかかります。そのあと、①奥へ差し込む ②上か下へ押し当てる ③手前へ引く、の順でかきます。','First, apply tension (a force that turns the plug) with the switch above. A magenta tension wrench rests on both ends of the keyway. Then rake: ① put it in to the back, ② press it up or down, ③ draw it out.'),
      aha:none||(model.tool==='half-diamond'?peakOnly():U('ボールは上下に同じ形なので、フックのように向きを変えなくても、上の縁も下の縁もかけます。','The ball is the same above and below, so unlike the hook it rakes both the upper and the lower edges without being turned over.'))};
  }
  // The status texts are written for the hook and the ball pick; the half
  // diamond and the diamond move the same, so only the name changes.
  function renamed(status,kind){
    // The half diamond rakes too: the ball's texts then carry its name.
    const swap=kind==='diamond'?[[/ボール/g,'ダイヤモンド'],[/\bball\b/g,'diamond'],[/\bBall\b/g,'Diamond']]:kind==='half-diamond'?[[/フック/g,'ハーフダイヤモンド'],[/\bhook\b/g,'half diamond'],[/\bHook\b/g,'Half diamond'],[/ボール/g,'ハーフダイヤモンド'],[/\bball\b/g,'half diamond'],[/\bBall\b/g,'Half diamond']]:[];
    const fix=text=>swap.reduce((t,[from,to])=>t.replace(from,to),text||'');
    return Object.assign({},status,{title:fix(status.title),body:fix(status.body),aha:status.aha?fix(status.aha):status.aha});
  }
  // The ball pick with tension: title, body, and "aha".
  function ballStatus(model) {
    const t=state.tool,hint=t.hint,w=ballWords(),b=model.ball,r=b.result,bind=model.bindingIndex;
    const title=U(`段差に乗った板：${model.setCount}/5枚`,`Wafers set: ${model.setCount}/5`);
    if(t.note==='backside')return backSideStatus(model,title);
    // A stroke that did not reach every wafer and moved none.
    if(t.note==='short')return {tone:'warn',title,
      body:U(`ピックが${w.num(t.short)}の板まで届いていません。もっと奥（右）まで差し込んでから押し当て、手前へ引いてください。`,`The pick did not reach ${w.num(t.short)}. Put it in further (to the right) before you press it, then draw it out.`),
      aha:U('ボールは、押し当てたまま通った所の板しか動かしません。','The ball moves only the wafers it passes while pressed.')};
    if(t.note==='notout')return {tone:'warn',title,
      body:U(`${t.short?`1〜${t.short+1}番`:'1番'}の板まで引ききる前に離しました。押し当てたまま、手前（左）まで引いてください。`,`You let go before drawing it past ${t.short?`wafers 1 to ${t.short+1}`:'wafer 1'}. Keep it pressed and draw it out (to the left).`),
      aha:U('ボールは、押し当てたまま通った所の板しか動かしません。','The ball moves only the wafers it passes while pressed.')};
    // With the hint: which wafer is pinched now and which edges move it.
    const next=bind===null||!hint?'':U(`いま挟まれているのは${w.num(bind)}で、窓の${w.edges(C.middleWay(bind))}をかくと真ん中へ動きます。`,` The pinched one now is ${w.num(bind)}; raking the ${w.edges(C.middleWay(bind))} moves it toward the middle.`);
    if(model.oversetIndex!==null){
      const o=model.oversetIndex,ow=model.wafers[o],back=C.middleWay(o)==='up'?'down':'up';
      if(r&&r.kind==='stiff'&&r.index===o)return {tone:'warn',title:U('引き込みすぎです','Pulled in too far'),
        body:U(`${w.num(o)}の板を窓の${w.edges(back)}から弱く押し当ててかきましたが、テンションが強いので、固くて動きませんでした。テンションを弱にするか、強く押し当ててかいてください。`,`The ball, pressed lightly, raked the ${w.edges(back)} of ${w.num(o)}, but the tension is heavy, so it was too stiff to move. Set the tension to light, or press firmly as you rake.`),aha:w.inference};
      return {tone:'warn',title:U('引き込みすぎです','Pulled in too far'),
        body:U(`${w.num(o)}の板を引き込みすぎて、反対の端が${w.groove(ow.groove)}へ出ました。強く押し当ててかくと、挟まれた板が真ん中を越えます。窓の${w.edges(back)}をかくと押し戻せます。テンションを抜いても戻ります。`,`${w.Num(o)} is pulled in too far, and its other end is out in ${w.groove(ow.groove)}. Pressed firmly, the ball takes the pinched wafer past the middle. Rake the ${w.edges(back)} to push it back, or take the tension off.`),
        aha:U('鍵山が高すぎる鍵と同じ止まり方です。','A key with a cut that is too high gets stopped the same way.')};
    }
    if(model.canTurn)return {tone:'',title,
      body:U('5枚とも、板の端が溝の横の段差（外筒の内面）に乗りました。外筒の溝に入っている板がないので、鍵がなくても内筒を回せます。','All five wafers are set, their ends resting on the ledges of the housing. No wafer is in a groove, so the plug can turn without a key.'),
      aha:U(`段差に乗った順は、${model.order.map(i=>i+1+'番').join('→')}でした。この順は、錠前のばらつきと回す方向で決まります。`,`The wafers were set in the order ${model.order.map(i=>i+1).join(' → ')}. The variation of the lock and the turning direction decide that order.`)};
    const once=U('1回のかきでそろうのは、挟まれている1枚だけです。ほかの板は、ボールが通りすぎると戻ります。','One stroke lines up only the pinched wafer. The others go back once the ball has passed.');
    if(r&&r.kind==='set')return {tone:'',title,
      body:U(`${w.num(r.index)}の板がそろって、段差に乗りました。内筒がわずかに回り、板の両端が溝の横の段差（外筒の内面）に乗りました。`,`${w.Num(r.index)} has lined up and is set. The plug turned a little, and both ends of the wafer now rest on the inner surface of the housing.`)+(b.press?'':next),aha:once};
    if(r&&r.kind==='back')return {tone:'',title,
      body:U(`${w.num(r.index)}の板を反対の縁から押し戻し、真ん中で段差に乗りました。`,`${w.Num(r.index)} was pushed back from the other edge and is set at the middle.`)+(b.press?'':next),aha:''};
    // Heavy tension with light strokes: the cause comes first, whichever
    // edges were raked, until the tension or the stroke changes.
    const heavy=U('テンションが強く、挟まれた板が固いので、弱いかきでは動きません。弱にするか、赤線を越えるまで押し当ててください。','Heavy tension makes the pinched wafer too stiff for a light stroke. Set the tension to light, or press past the red line.');
    if(r&&(r.kind==='stiff'||(r.kind==='wrong'&&model.strength==='heavy'&&model.force==='light'&&!b.press)))return {tone:'warn',title,
      body:heavy+next,aha:w.inference};
    if(b.press)return {tone:'',title,
      body:w.doing(b.press,model.force)+U(`${w.moved(b.press)}は、ボールの所で真ん中${model.force==='firm'?'を越えて':'へ'}動き、通りすぎると戻ります。`,` ${w.moved(b.press).charAt(0).toUpperCase()+w.moved(b.press).slice(1)} move ${model.force==='firm'?'past':'toward'} the middle where the ball is, and go back once it has passed.`)+next,aha:''};
    if(r&&r.kind==='wrong'){
      const i=r.index,way=C.middleWay(i),pressed=way==='up'?'down':'up',half=model.tool==='half-diamond';
      return {tone:'',title,
        body:hint?U(`いま挟まれている${w.num(i)}は${way==='up'?'上へ':'下へ'}動かす板なので、窓の${w.edges(pressed)}をかいても動きませんでした。`,`The pinched one, ${w.num(i)}, lines up when moved ${way}, so raking the ${w.edges(pressed)} did not move it.`)+
            (half?U(`「先：上｜下」で${way==='up'?'上':'下'}に切り替えて、${w.edges(way)}をかいてください。`,` Switch “Tip” to ${way==='up'?'Up':'Down'} and rake the ${w.edges(way)}.`):U(`今度は${w.edges(way)}をかいてください。`,` Rake the ${w.edges(way)} next.`))
          :U('このかきでは、そろった板はありませんでした。いま挟まれている板は、反対の縁をかくと動く板です。','No wafer lined up with this stroke. The pinched wafer is one that the other edges move.')+
            (half?U('「先：上｜下」を切り替えて、反対の縁をかいてみてください。',' Switch “Tip” and rake the other edges.'):U('上と下を交互にかいてみてください。',' Try raking up and down in turn.')),
        aha:model.tool==='half-diamond'?peakOnly():U('上の溝へ出る板と下の溝へ出る板は、かく向きが逆です。上と下を交互にかく意味は、ここにあります。','Wafers in the upper groove and in the lower groove need strokes the opposite way. That is why raking up and down in turn helps.')};
    }
    return {tone:'',title,
      body:U('まだ段差に乗っていない板の1枚が、端を溝の側面に押し付けられて、挟まれています。ボールで板をかきます。','One of the wafers not set yet has its end pressed against the side of its groove: it is pinched. Rake the wafers with the ball.')+next,
      aha:model.setCount===0?U('5枚の板の通り道は、わずかにずれて並んでいます。だからテンションをかけると、5枚同時ではなく、まず1枚だけが挟まれます。','The slots of the five wafers are each a little off. So with tension, not all five but just one wafer gets pinched first.'):''};
  }
  function renderTool() {
    const t=state.tool,model=toolModel(),turning=t.angle>0,moving=Boolean(t.moving);
    const focused=$('tool-side').contains(document.activeElement)?document.activeElement.closest('[data-tool-wafer]'):null;
    // How hard the ball is pressed, while it is dragged (steps of the drag).
    const press=toolDrag&&toolDrag.ball&&C.toolRakes(model.tool)&&model.ball.press?toolDrag.amount:null;
    const draw={model,lang:state.lang,hint:t.hint,angle:t.angle,turn:toolTurn(model),tool:model.tool,crop:!wide.matches,tall:small.matches,tight:narrow.matches,press,showWrench:t.wrench,wrenchSwitch:true,checked:t.checked};
    // The switch "Show wrench" is drawn again: keep the focus on it.
    const wrenchFocused=$('tool-front').contains(document.activeElement)&&document.activeElement.closest('[data-part="wrench-toggle"]');
    D.renderToolSide($('tool-side'),draw);D.renderToolFront($('tool-front'),draw);
    if(wrenchFocused){const again=$('tool-front').querySelector('[data-part="wrench-toggle"]');if(again)again.focus({preventScroll:true});}
    if(focused&&(wide.matches||t.view==='side')){const again=$('tool-side').querySelector(`[data-tool-wafer="${focused.dataset.toolWafer}"]`);if(again)again.focus({preventScroll:true});}
    $('tool-side').classList.toggle('is-dragging',!!toolDrag);
    $('tool-stage').dataset.view=t.view;
    VIEWS.forEach(([id])=>{$('tool-view-'+id).setAttribute('aria-checked',String(t.view===id));$('tool-view-'+id).tabIndex=t.view===id?0:-1;});
    $('tool-tension').checked=model.tension;$('tool-tension').disabled=turning||moving;
    $('tool-hint').checked=t.hint;
    // The radio groups: the tool in the head; the tip of the hook by the
    // pick; and for the ball pick the force of the tension, by the wrench
    // (only while tension is applied). The hook has no such switch: in this
    // model the force of the tension changes nothing for it.
    const radios=(list,prefix,value)=>list.forEach(([id])=>{const b=$(prefix+id);b.setAttribute('aria-checked',String(value===id));b.tabIndex=value===id?0:-1;b.disabled=turning||moving;});
    radios(FACING,'tool-facing-',model.contact.facing);radios(TOOL_CHOICES,'tool-kind-',model.tool);radios(STRENGTH,'tool-strength-',model.strength);
    const ballMode=C.toolRakes(model.tool);
    // By the pick: the tip of the hook, or how hard the ball is pressed.
    $('tool-facing-row').hidden=ballMode;$('tool-meter').hidden=!ballMode;
    if(ballMode)D.renderPressMeter($('tool-meter-svg'),{model,press});
    $('tool-band-wrench').hidden=!ballMode;$('tool-stage').dataset.band='true';
    $('tool-strength-row').hidden=!model.tension;$('tool-strength-off').hidden=model.tension;
    setText('tool-how',toolHow(model.tool));
    $('tool-direction').value=model.direction;$('tool-layout').value=model.layout;
    $('tool-direction').disabled=turning||moving;$('tool-layout').disabled=turning||moving;
    let status=renamed(toolStatus(model),model.tool);
    // The half diamond in one window pushes with its back as the hook does;
    // raking, only its peak does. Said when its back pushes a wafer.
    if(model.tool==='half-diamond'&&!model.raking&&model.contact.part==='back'&&model.contact.out!==null&&!status.aha)
      status=Object.assign({},status,{aha:U('窓に入れて1枚ずつ動かすときは、フックと同じく背でも板を押せます。かくときは、山の向いた側の縁しかかけません。','In one window it pushes a wafer with its back too, as the hook does. Raking, it rakes only the edges on the side of its peak.')});
    $('tool-status').setAttribute('aria-live',moving||toolDrag?'off':'polite');
    setText('tool-title',status.title);setText('tool-body',status.body);setRich('tool-aha-text',status.aha);$('tool-aha').hidden=!status.aha;
    $('tool-status').classList.toggle('warn',status.tone==='warn');$('tool-status').classList.toggle('open',status.tone==='open');
    // One button turns the plug and brings it back; while the plug moves,
    // the same button stops it.
    const back=t.angle===C.TURN||(turning&&t.lastMove==='return');
    setText('tool-turn',moving?U('止める','Stop'):back?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    const locked=!model.canTurn&&!turning;
    $('tool-turn').setAttribute('aria-disabled',String(locked));$('tool-turn').dataset.locked=locked;
    $('tool-turn').classList.toggle('primary',model.canTurn||turning);
    setText('tool-why',locked?U('5枚とも段差に乗ると、回せます。','All five wafers must be set to turn the plug.'):turning&&!moving&&!back?U('最後まで回してから元に戻すと、最初の位置に戻ります。','Finish turning, then turn it back.'):'');
    const panel=$('panel-tool'),c=model.contact;
    Object.assign(panel.dataset,{tension:model.tension,hint:t.hint,direction:model.direction,layout:model.layout,binding:model.bindingIndex===null?'':model.bindingIndex+1,
      setCount:model.setCount,overset:model.oversetIndex===null?'':model.oversetIndex+1,angle:t.angle,playing:moving,pick:c.inserted===1?c.selected+1:'',
      out:c.inserted===1?model.wafers[c.selected].out:'',facing:c.facing,push:c.part&&model.wafers[c.selected].held?c.part:'',order:t.order.map(i=>i+1).join(' '),view:t.view,
      tool:model.tool,wrench:t.wrench,strength:model.strength,force:model.force,ball:model.raking?model.ball.at:'',press:model.raking&&model.ball.press?model.ball.press:'',result:model.raking&&model.ball.result?model.ball.result.kind+' '+(model.ball.result.index+1):'',raking:model.raking});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();render();}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&(keyDrag||toolDrag)){event.preventDefault();finishKeyDrag();finishToolDrag(true);render();}});
  window.addEventListener('blur',()=>{if(keyDrag||toolDrag){finishKeyDrag();finishToolDrag(true);render();}});
  reducedMotion.addEventListener('change',()=>{if(state.playing){pause();render();}});
  wide.addEventListener('change',()=>{finishKeyDrag();render();});
  narrow.addEventListener('change',()=>{finishKeyDrag();render();});
  small.addEventListener('change',()=>{finishKeyDrag();render();});
  for(const query of [slim,tiny])query.addEventListener('change',()=>{if(state.tab==='count')render();});
  pair.addEventListener('change',()=>{if(state.tab==='compare')render();});
  shell();
})();
