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
    key: [...presets.B], preset: 'B', insertion: 0, angle: 0, selected: 2,
    phase: 'insert', playing: false,
    view: 'side', frontSeen: false, tried: { A: false, B: false, C: false },
    // The kind of key, whether it goes in upside down, and what the front
    // view shows (the wafer or the keyway). None of these is saved.
    keyType: 'reversible', flipped: false, look: 'wafer',
    open: { edit: false, slow: false, keyLegend: false, kind: false, compareLegend: false },
    // "Count key differs": the design of the lock and the key to count.
    count: { faces: 'double', orientation: 'fixed', keyType: 'reversible', steps: 5, wafers: 5 },
    // "Compare keys": the kind of key, and the lock with one wafer changed
    // (flip: the other way up; window: another step). Only one of the two
    // at a time. None of this is saved.
    change: { keyType: 'reversible', index: 2, flip: false, window: null }, changeNote: null
  };
  const cut = () => ({ type: state.keyType, flipped: state.flipped });
  let raf = 0, last = null, keyDrag = null;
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
          <p class="guide">${U('合う鍵を入れると、なぜ錠前は開くのでしょうか。図の鍵を右へ動かして、板（ディスク）の動きを見てください。', 'Why does a lock open with the right key? Move the key in the diagram to the right and watch the wafers.')}</p>
          <div class="key-grid" role="radiogroup" aria-label="${U('試す鍵', 'Key to try')}">${Object.keys(presets).map(name=>`<button type="button" role="radio" id="key-${name}" class="key-choice" aria-checked="${state.preset===name}" tabindex="-1"><span class="key-choice-top">${svg('key-shape-'+name)}<span>${U('鍵','Key ')}${name}</span></span><small id="key-result-${name}"></small></button>`).join('')}</div>
          <div class="view-row"><label id="look-row" class="toggle-switch look-switch" for="front-look"><span class="look-name">${U('正面からの見た目','Front view shows')}</span><span class="look-side">${U('板','Wafer')}</span><input type="checkbox" role="switch" id="front-look" aria-label="${U('正面からの見た目を鍵穴にする','Show the keyway in the front view')}"><span class="switch-track" aria-hidden="true"></span><span class="look-side">${U('鍵穴','Keyway')}</span></label><div id="view-switch" class="view-switch" role="radiogroup" aria-label="${U('図の向き', 'Diagram')}">${VIEWS.map(([id,ja,en])=>`<button type="button" role="radio" id="view-${id}" data-view="${id}" aria-checked="false" tabindex="-1">${U(ja,en)}</button>`).join('')}</div></div>
          <div id="stage" class="stage" data-view="${state.view}" data-look="${state.look}">
            ${svg('side','stage-side')}${svg('front','stage-front')}${svg('keyway','stage-keyway')}
          </div>
          <p id="keyway-note" class="small keyway-note" hidden>${U('鍵穴をのぞいて、奥に板の端が見えれば、ディスクタンブラー錠です。上と下の両方に見えれば、両面のディスクタンブラー錠です。橙の板（2・4番）は下へ押されているので、窓の上の縁が鍵穴の上側に見えます。青の板（1・3・5番）は上へ押されているので、窓の下の縁が下側に見えます。ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。', 'If you look into the keyway and see the ends of wafers, it is a wafer tumbler lock. If you see them both above and below, it is a double-sided one. The orange wafers (2 and 4) are pushed down, so the upper edge of their windows shows at the top of the keyway. The blue wafers (1, 3, and 5) are pushed up, so the lower edge of their windows shows at the bottom. In a pin tumbler lock, you see only the round tips of pins, and only above.')}</p>
          <div id="key-status" class="status status-fixed" role="status"><div class="status-head"><strong id="alignment"></strong><span id="key-custom" class="custom-key" hidden><span id="key-custom-name"></span><span id="key-custom-cuts" class="custom-key-cuts"></span></span></div><p id="reason"></p><p id="aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="aha-text"></span></p></div>
          <div class="actions">${button('key-action','鍵を入れる','Insert key')}<button type="button" id="turn-action" aria-describedby="key-why">${U('内筒を回す','Turn the plug')}</button></div>
          <p id="key-why" class="why"></p>
          <details id="key-legend"${state.open.keyLegend?' open':''}><summary>${U('凡例（色と印）', 'Legend (colors and marks)')}</summary><div class="fold">
            <div class="legend"><span class="up">${U('青：上に出る板（1・3・5番）','Blue: wafer that sticks out upward (1, 3, 5)')}</span><span class="down">${U('橙：下に出る板（2・4番）','Orange: wafer that sticks out downward (2, 4)')}</span><span class="key">${U('金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）','Gold: key (dark edge = touches the wafer, pale edge = does not touch that wafer)')}</span><span class="groove">${U('灰色の網掛け：外筒の溝（上と下）','Gray hatching: grooves in the housing (above and below)')}</span><span class="shear">${U('紫の点線：シアライン（内筒と外筒の境目。上と下の2本）','Purple dashes: shear lines (where the plug meets the housing, above and below)')}</span><span class="spring">${U('灰色のばね：板を押すばね（正面の図だけに描く）','Gray spring: pushes a wafer (only in the front view)')}</span><span class="aligned-mark">${U('緑の丸：内筒の中に収まった板','Green circle: wafer inside the plug')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めている板','Red-brown ×: wafer stopping the plug')}</span></div>
            <p class="small">${U('ばねは正面からの図（板）で見えます。正面からの図（鍵穴）では、奥の板ほど暗く見え、入れた鍵は鍵穴の所の形を薄い金で描きます。','The springs can be seen in the front view of a wafer. In the front view of the keyway, wafers further back look darker, and the key is drawn as its cross-section in pale gold.')}</p>
          </div></details>
          <details id="key-kind"${state.open.kind?' open':''}><summary>${U('鍵の種類と向き', 'Kind of key and which way up')}</summary><div class="fold">
            <div id="kind-group" class="kind-group" role="radiogroup" aria-label="${U('鍵の種類','Kind of key')}">${KINDS.map(([id,ja,en])=>`<button type="button" role="radio" id="kind-${id}" aria-checked="${state.keyType===id}" tabindex="-1">${U(ja,en)}</button>`).join('')}</div>
            <label class="toggle-switch" for="key-flip"><input type="checkbox" role="switch" id="key-flip"><span class="switch-track" aria-hidden="true"></span><span class="toggle-label">${U('裏返して差す','Insert it upside down')}</span></label>
            <p class="small">${U('リバーシブルの鍵は、上と下の両方の縁に同じ鍵山を5か所ずつ刻んであるので、裏返しても同じように開きます。片側ずつ刻んだ鍵は、下の縁に1・3・5番、上の縁に2・4番の鍵山だけを刻んだ鍵です。裏返すと、板には刻んでいない縁が当たります。種類や向きを変えると、鍵は錠前の外に戻ります。板を1枚逆さにした錠前で2種類の鍵がどう違うかは「鍵を比べる」、作れる錠前の種類の数は「鍵違いを数える」のタブで確かめられます。', 'A reversible key has the same five cuts on both edges, so it opens just the same upside down. A key cut on one edge per wafer has the cuts for wafers 1, 3, and 5 only on its lower edge and those for 2 and 4 only on its upper edge. Upside down, the wafers rest on the uncut edges. Changing the kind or the way up moves the key back outside the lock. How the two kinds differ on a lock with one wafer upside down is shown in “Compare keys,” and how many kinds of lock can be made, in “Count key differs.”')}</p>
          </div></details>
          <details id="key-slow"${state.open.slow?' open':''}><summary>${U('鍵の位置と速さ', 'Key position and speed')}</summary><div class="fold">
            <div class="progress-control"><label class="progress-label" for="insertion"><span>${U('鍵の位置','Key position')}</span><output id="insertion-value">0%</output></label><input id="insertion" type="range" min="0" max="1000" step="1" value="0"></div>
            <div class="speed-row"><label for="speed">${U('動きの速さ','Speed')}</label><select id="speed"><option value="slow">${U('ゆっくり（奥まで4秒）','Slow (4 seconds)')}</option><option value="normal">${U('ふつう（奥まで1.5秒）','Normal (1.5 seconds)')}</option><option value="fast">${U('はやい（奥まで0.7秒）','Fast (0.7 seconds)')}</option></select>${button('reset','最初に戻す','Start over')}</div>
          </div></details>
          <details id="key-edit"${state.open.edit?' open':''}><summary>${U('自分で鍵を作る', 'Make your own key')}</summary><div class="fold">
            <p class="small">${U('数字は1〜5で、数字が大きいほど鍵山が高く、板を大きく引き込みます。番号は、鍵を入れる側から順に1番〜5番です。', 'Each number is from 1 to 5. A larger number makes that cut higher, and it pulls the wafer in further. The cuts are numbered 1 to 5 from the side where the key goes in.')}<span id="edit-edges"></span>${U('数字を変えると、鍵は錠前の外に戻ります。', ' Changing a number moves the key back outside the lock.')}</p>
            <div class="edit-preview">${svg('key-edit-shape')}</div>
            <div class="edit-grid">${state.key.map((v,i)=>`<label><span>${U(`${i+1}番`,`Cut ${i+1}`)}</span><span id="edge-name-${i}" class="edge-name"></span><input id="cut-${i}" type="number" min="1" max="5" step="1" value="${v}" inputmode="numeric"></label>`).join('')}</div>
            <p class="small">${U('この模型の鍵は、5×5×5×5×5＝3125通りあります。この錠前に合うのは、そのうち1本だけです。', 'This model has 5×5×5×5×5 = 3,125 possible keys. Only one of them fits this lock.')}</p>
          </div></details>
          <p class="small">${U('図の中の番号の丸を押すと、その板を正面（鍵を入れる側）から見た図に替わります。「内筒を回す」を押したときは、最後に選んだ番号（最初は3番）の板の図になります。この模型では、上に出る板（1・3・5番）と下に出る板（2・4番）を交互に並べています。', 'Select a numbered circle in the diagram to switch to a view of that wafer from the front (the side where the key goes in). When you press “Turn the plug,” the view shows the wafer you chose last (wafer 3 at first). In this model, wafers that stick out upward (1, 3, 5) and downward (2, 4) take turns.')}</p>
        </div>
      </section>
      ${TABS.slice(1).map(([id])=>`<section id="panel-${id}" class="panel" role="tabpanel" aria-labelledby="tab-${id}">${id==='count'?countPanel():id==='compare'?comparePanel():T.pending(state.lang)}</section>`).join('')}
      </main><footer><p>© 2026 IPUSIRON</p><div class="footer-links"><a href="https://hackinglab.online/" target="_blank" rel="noopener noreferrer">${U('ハッキング・ラボ・オンライン','Hacking Lab Online')}</a><span class="footer-separator" aria-hidden="true"></span><a href="https://github.com/ipusiron/wafer-tumbler-explorer" target="_blank" rel="noopener noreferrer">GitHub</a></div></footer>
      <dialog id="help" aria-labelledby="help-title"><div class="dialog-head"><h2 id="help-title">${U('使い方','Help')}</h2><button id="help-close" type="button" class="icon-button" aria-label="${U('ヘルプを閉じる','Close help')}">×</button></div>${T.help(state.lang)}</dialog>`;
    $('theme').setAttribute('aria-label', U(state.theme==='dark'?'ライトモードに切り替える':'ダークモードに切り替える',state.theme==='dark'?'Switch to light mode':'Switch to dark mode'));
    $('help-open').setAttribute('aria-label', U('ヘルプを開く','Open help'));
    $('language').setAttribute('aria-label',state.lang==='ja'?'Switch to English':'日本語に切り替える');
    $('speed').value = state.speed;previewKey = '';iconKind = '';
    // The button already says which key it is; the small picture adds nothing to read aloud.
    for (const name of Object.keys(presets)) $('key-shape-'+name).setAttribute('aria-hidden','true');
    bind(); render();
  }

  // The "Compare keys" tab: a lock with one wafer changed, and the original
  // key in both locks.
  function comparePanel() {
    return `<div class="card flow">
          <p class="guide">${U('「鍵で開ける」では、鍵山が1か所違うだけで、錠前は開きませんでした。ここでは反対に、錠前の板を1か所だけ変えて、もとの鍵で開くかを比べます。板を逆さに入れたときは、鍵の種類で結果が変わります。','With “Open with a key,” a key that differed at just one cut did not open the lock. Here it is the other way round: change just one wafer of the lock and see whether the original key still opens it. When a wafer goes in upside down, the result depends on the kind of key.')}</p>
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
            <div class="legend"><span class="up">${U('青：上に出る板','Blue: wafer that sticks out upward')}</span><span class="down">${U('橙：下に出る板','Orange: wafer that sticks out downward')}</span><span class="key">${U('金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）','Gold: key (dark edge = touches the wafer, pale edge = does not touch that wafer)')}</span><span class="shear">${U('紫の点線：シアライン（内筒と外筒の境目）','Purple dashes: shear lines (where the plug meets the housing)')}</span><span class="blocked-mark">${U('赤茶の×：内筒を止めている板','Red-brown ×: wafer stopping the plug')}</span></div>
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
              ['鍵違い数','Number of key differs','1つの作り方の錠前で組める、鍵違いの全部の数。多いほど、たまたま同じ鍵で開く錠前に当たりにくい。','How many key differs one design of lock can be built with. The more there are, the less likely it is that another lock happens to open with the same key.']].map(([ja,en,dja,den])=>`<dt>${U(ja,en)}</dt><dd>${U(dja,den)}</dd>`).join('')}</dl>
            <h3>${U('3つの選び方と鍵違い','The three choices and key differs')}</h3>
            <dl>${[['片面・両面','Single- or double-sided','板が内筒の上だけに出るか、上と下の両方に出るか。片面では、どの板も上の溝へ出る。','Whether the wafers stick out only above the plug, or both above and below. On a single-sided lock, every wafer sticks out into the upper groove.'],
              ['板が出る側','Side the wafers stick out','両面のとき、それぞれの板を上の溝と下の溝のどちらへ出すか（板を表向きに入れるか、逆さに入れるか）。交互に決めた錠前では1通り、板ごとに選べる錠前では上と下の2通りがある。','On a double-sided lock, whether each wafer sticks out into the upper or the lower groove (whether it is put in one way up or upside down). A lock where they take turns has one way; a lock where each wafer can be chosen has two, upper and lower.'],
              ['鍵の種類','Kind of key','片側ずつ刻んだ鍵は、上の溝へ出る板を下の縁で、下の溝へ出る板を上の縁で動かすので、板が出る側の違いも鍵違いになる。リバーシブルの鍵は上下の縁に同じ鍵山があるので、板がどちらへ出ても同じ高さで当たり、出る側の違いは鍵違いにならない。','A key cut on one edge per wafer moves a wafer that sticks out into the upper groove with its lower edge, and one that sticks out into the lower groove with its upper edge, so the side is a key differ too. A reversible key has the same cuts on both edges, so a wafer meets the same height whichever side it sticks out on, and the side is not a key differ.'],
              ['数え方','How to count','1か所の選び方＝段の数×（出る側を選べて、鍵がそれを区別できるときだけ2）。鍵違い数は、それを板の枚数だけ掛けた数。','Ways for one wafer = the number of steps × (2, only when the side can be chosen and the key can tell it). The number of key differs is that, multiplied once for each wafer.']].map(([ja,en,dja,den])=>`<dt>${U(ja,en)}</dt><dd>${U(dja,den)}</dd>`).join('')}</dl>
          </div>
          <p class="guide">${U('「鍵を比べる」で見た「板が1か所違えば別の鍵」を、全部の組み方について数えます。下の選び方を変えて、鍵違い数が何通りになるかを見てください。','This counts, over every way of building the lock, what “Compare keys” showed: one wafer different means another key. Change the choices below and see how many key differs there are.')}</p>
          ${COUNT_GROUPS.map(group).join('')}
          <div class="count-sizes">${range('steps',C.STEP_RANGE,'段の数','Steps','段',' steps')}${range('wafers',C.WAFER_RANGE,'板の枚数','Wafers','枚',' wafers')}</div>
          <p id="count-why" class="small count-note"></p>
          <div class="count-chart">${svg('count-chart')}</div>
          <div id="count-status" class="status status-fixed status-count" role="status"><strong id="count-title"></strong><p id="count-body"></p><p id="count-aha" class="aha"><b class="aha-label">${U('なるほど', 'Aha')}</b><span id="count-aha-text"></span></p></div>
          <p class="small">${U('ここの数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）の決まりで数えた値です。実際の製品の資料にある数ではありません。製品の鍵違いの数は、メーカーの決め方によって変わります。','These numbers are counted with the rules of this model (a simple double-sided lock whose wafers read the edges of the blade). They are not figures from any product. How many key differs a real product has depends on how its maker sets it up.')}</p>
        </div>`;
  }

  function pause() {
    finishKeyDrag();cancelAnimationFrame(raf); raf=0; last=null; state.playing=false;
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
  function canMoveKey() {
    return state.angle===0&&!(state.playing&&['rotate','return'].includes(state.phase));
  }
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
      if(!event.target.closest('[data-key-drag]')||!canMoveKey())return;
      // The key works as a slider: 5% per arrow key, Home and End for the ends.
      const twentieths=state.insertion*20;
      const value=event.key==='ArrowRight'?(Math.floor(twentieths+1e-7)+1)/20:
        event.key==='ArrowLeft'?(Math.ceil(twentieths-1e-7)-1)/20:
        event.key==='Home'?0:event.key==='End'?1:null;
      if(value===null)return;
      event.preventDefault();pause();setKeyInsertion(value);render();
    });
    svg.addEventListener('touchstart',event=>{
      if(event.cancelable&&canMoveKey()&&event.touches.length===1&&onKey(event.target,svgPoint(svg,event.touches[0])))event.preventDefault();
    },{passive:false});
    svg.addEventListener('pointerdown',event=>{
      keyGesture=false;
      if(keyDrag||!canMoveKey()||event.button!==0||event.isPrimary===false)return;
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
    on('insertion','input',e=>{if(!canMoveKey())return;pause();setKeyInsertion(Number(e.target.value)/1000);render();});
    on('insertion','change',fullInsertion);
    on('reset','click',()=>{resetKey();render();});
    // The speed is not saved.
    on('speed','change',e=>{state.speed=e.target.value;});
    on('key-edit','toggle',e=>{state.open.edit=e.target.open;});
    on('key-slow','toggle',e=>{state.open.slow=e.target.open;});
    on('key-legend','toggle',e=>{state.open.keyLegend=e.target.open;});
    bindCount();bindCompare();
    bindKeyDiagram();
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
    radioKeys(COUNT_GROUPS[2][3].map(([value])=>'change-kind-'+value),id=>{state.change.keyType=id.slice(12);render();});
    radioKeys([0,1,2,3,4].map(i=>'change-number-'+i),id=>{
      const i=Number(id.slice(-1));
      if(i===state.change.index)return;
      // Only one wafer differs at a time: the earlier change goes back, and the status says so.
      state.changeNote=changed()?state.change.index:null;
      Object.assign(state.change,{index:i,flip:false,window:null});render();
    });
    on('change-flip','click',()=>{state.change.flip=!state.change.flip;state.change.window=null;state.changeNote=null;render();});
    const step=delta=>{
      const i=state.change.index,value=clamp((state.change.window===null?C.CORRECT[i]:state.change.window)+delta,1,5);
      state.change.flip=false;state.change.window=value===C.CORRECT[i]?null:value;state.changeNote=null;render();
    };
    on('change-lower','click',()=>step(-1));on('change-higher','click',()=>step(1));
    on('change-original','click',()=>{state.change.flip=false;state.change.window=null;state.changeNote=null;render();});
    on('compare-legend','toggle',e=>{state.open.compareLegend=e.target.open;});
  }
  const sideName=side=>side==='up'?U('上','up'):U('下','down');
  // Title, body, and "aha" for the count.
  function countStatus(count) {
    const o=count.options,n=o.steps,r=o.wafers;
    const formula=nw(count.factors.join('×'))+nw(`＝${fmt(count.total)}通り`);
    const formulaEn=nw(count.factors.join(' × '))+' '+nw(`= ${fmt(count.total)}`);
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
      body:U(`板を上の溝へ出すか下の溝へ出すかを、板ごとに選んで組めます。片側ずつ刻んだ鍵は、鍵山がどちらの縁にあるかで出る側を区別できます。1か所の選び方は${nw(`出る側2通り×段${n}通り`)}${nw(`＝${2*n}通り`)}なので、${formula}です。`,`Each wafer can be put in to stick out into the upper or the lower groove. A key cut on one edge per wafer tells the two sides apart by which edge the cut is on. Each wafer can be made in ${nw(`2 × ${n}`)} ${nw(`= ${2*n}`)} ways, so there are ${formulaEn}.`),
      aha:U(`段の数と枚数が同じでも、板を逆さに入れられる分だけ、鍵違い数が${nw(`${2**r}倍`)}になります。`,`With the same steps and wafers, putting wafers in either way up makes ${nw(`${2**r} times`)} as many key differs.`)};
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
        aha:U('段を1か所変えるだけで、別の鍵が要る錠前になります。鍵違いが1つ増えるということです。','Changing one step makes a lock that needs another key. That is one more key differ.')};
    }
    // Upside down: the wafer now rests on the other edge of the key.
    const edge=base==='up'?U('下','lower'):U('上','upper'),other=base==='up'?U('上','upper'):U('下','lower');
    if(state.change.keyType==='split')return {tone:'warn',title,
      body:U(`${n}番の板を逆さに入れました。片側ずつ刻んだ鍵は、${n}番の鍵山を${edge}の縁にだけ刻んであるので、逆さの板には刻んでいない縁が当たります。もとの鍵では開きません。`,`Wafer ${n} is now in upside down. The key cut on one edge per wafer has cut ${n} only on its ${edge} edge, so the upside-down wafer rests on an uncut edge. The original key does not open it.`),
      aha:U(`この錠前には、${n}番の鍵山を${other}の縁に刻んだ別の鍵が要ります。段が同じでも、出る側が違えば鍵違いになります。`,`This lock needs another key, with cut ${n} on the ${other} edge. Even with the same step, a different side makes a key differ.`)};
    return {tone:'',title,
      body:U(`${n}番の板を逆さに入れました。リバーシブルの鍵は、上と下の縁に同じ鍵山があるので、逆さの板にも同じ高さで当たります。もとの鍵で開きます。`,`Wafer ${n} is now in upside down. A reversible key has the same cuts on both edges, so it meets the upside-down wafer at the same height. The original key opens it.`),
      aha:U('この模型のリバーシブルの鍵では、板を逆さに入れても、鍵違いは増えません。','With the reversible key of this model, putting a wafer in upside down does not add a key differ.')};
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
    const panel=$('panel-count');
    Object.assign(panel.dataset,{faces:state.count.faces,orientation:state.count.orientation,keyType:state.count.keyType,steps:state.count.steps,wafers:state.count.wafers,total:count.total});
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
    const front={key:C.CORRECT,cut:keyCut,insertion:1,angle:0,selected:i,lang:state.lang,tight:narrow.matches,showBlockers:true,heading};
    D.renderFront($('change-before'),Object.assign({},front,{lock:before}));
    D.renderFront($('change-after'),Object.assign({},front,{lock:after}));
    const value=lock=>U(`${sideName(lock.sides[i])}・段${lock.windows[i]}`,`${sideName(lock.sides[i])}, step ${lock.windows[i]}`);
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
    const draw={key:state.key,cut:cut(),insertion:state.insertion,angle:state.angle,selected:state.selected,lang:state.lang,keyInteractive:keyMovable,
      crop:!wide.matches,tall:small.matches,tight:narrow.matches,markSelected:wide.matches||state.frontSeen,showBlockers:state.insertion===1,hint:state.insertion===0&&keyMovable&&!state.playing};
    const panel=$('panel-key');
    panel.dataset.insertion=state.insertion;panel.dataset.angle=state.angle;panel.dataset.phase=state.phase;panel.dataset.playing=state.playing;panel.dataset.aligned=model.alignedCount;
    TABS.forEach(([tab])=>{$('panel-'+tab).hidden=tab!==state.tab;$('tab-'+tab).setAttribute('aria-selected',state.tab===tab);$('tab-'+tab).tabIndex=state.tab===tab?0:-1;});
    // Keys A, B, C: one is chosen (none for a key made by hand, and then
    // the first one takes the Tab key).
    for(const name of Object.keys(presets)){
      $('key-'+name).setAttribute('aria-checked',String(state.preset===name));$('key-'+name).disabled=!keyMovable;
      $('key-'+name).tabIndex=state.preset===name||(state.preset==='custom'&&name==='A')?0:-1;
      setText('key-result-'+name,state.tried[name]?keyResult(presets[name]):U('まだ試して​いません','Not tried yet'));
      $('key-'+name).dataset.tried=state.tried[name];
    }
    // The key buttons show the kind of key chosen, the right way up.
    if(iconKind!==state.keyType){iconKind=state.keyType;for(const name of Object.keys(presets))D.renderKey($('key-shape-'+name),presets[name],'',true,{type:state.keyType,flipped:false});}
    // The badge next to the title: a key made by hand, and/or upside down.
    const badge=[state.preset==='custom'?U('作った鍵','Your key'):'',state.flipped?U('裏返し','Upside down'):''].filter(Boolean).join(U('・',' · '));
    $('key-custom').hidden=!badge;setText('key-custom-name',badge);setText('key-custom-cuts',state.preset==='custom'?state.key.join(U('・','-')):'');
    const shape=[state.key.join(),state.keyType,state.flipped].join('/');
    if(previewKey!==shape){previewKey=shape;D.renderKey($('key-edit-shape'),state.key,U('いまの鍵の形','The shape of the key now'),false,cut());}
    const reversible=state.keyType==='reversible';
    setText('edit-edges',reversible?U('鍵山は、上と下の両方の縁に同じ高さで刻みます。',' Each cut is made on both the upper and the lower edge, at the same height.'):U('1・3・5番は鍵の下の縁、2・4番は上の縁にあります。',' Cuts 1, 3, and 5 are on the lower edge of the key, and cuts 2 and 4 on the upper edge.'));
    state.key.forEach((v,i)=>{$('cut-'+i).value=v;$('cut-'+i).disabled=!keyMovable;
      setText('edge-name-'+i,reversible?U('（上下の縁）','(both edges)'):C.edgeOf(i)==='lower'?U('（下の縁）','(lower edge)'):U('（上の縁）','(upper edge)'));});
    KINDS.forEach(([id])=>{$('kind-'+id).setAttribute('aria-checked',String(state.keyType===id));$('kind-'+id).tabIndex=state.keyType===id?0:-1;$('kind-'+id).disabled=!keyMovable;});
    $('key-flip').checked=state.flipped;$('key-flip').disabled=!keyMovable;
    $('front-look').checked=state.look==='keyway';
    $('insertion').value=Math.round(state.insertion*1000);$('insertion').disabled=!keyMovable;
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
    setText('turn-action',rotating?U('止める','Stop'):turnBack?U('元に戻す','Turn back'):U('内筒を回す','Turn the plug'));
    // The button stays focusable while it cannot be used, so the reason
    // under it is read together with its name.
    const turnLocked=!model.canTurn||moving;
    $('turn-action').setAttribute('aria-disabled',String(turnLocked));$('turn-action').dataset.locked=turnLocked;
    const turnNext=turning||rotating||(model.canTurn&&state.phase!=='ready');
    $('turn-action').classList.toggle('primary',turnNext);$('key-action').classList.toggle('primary',!turnNext);
    setText('key-why',!keyMovable?(turnBack||state.angle===0?U('元に戻すと、鍵を抜けます。','Turn the plug back to pull the key out.'):U('最後まで回してから元に戻すと、鍵を抜けます。','Finish turning, then turn back to pull the key out.')):state.insertion<1?U('鍵を奥まで入れると回せます。','Insert the key all the way to turn the plug.'):!model.canTurn?U('板がそろっていないので回せません。','The wafers are not lined up, so the plug cannot turn.'):'');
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
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();render();}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&keyDrag){event.preventDefault();finishKeyDrag();render();}});
  window.addEventListener('blur',()=>{if(keyDrag){finishKeyDrag();render();}});
  reducedMotion.addEventListener('change',()=>{if(state.playing){pause();render();}});
  wide.addEventListener('change',()=>{finishKeyDrag();render();});
  narrow.addEventListener('change',()=>{finishKeyDrag();render();});
  small.addEventListener('change',()=>{finishKeyDrag();render();});
  for(const query of [slim,tiny])query.addEventListener('change',()=>{if(state.tab==='count')render();});
  shell();
})();
