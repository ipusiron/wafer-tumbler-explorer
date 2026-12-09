(function (root) {
  'use strict';

  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  // The tabs that are not built yet show one line each.
  function pending(lang) {
    return '<div class="card flow"><p class="pending">' + escape(lang === 'en' ? 'This tab is coming soon.' : 'このタブは準備中です。') + '</p></div>';
  }

  // Each help section is a heading with paragraphs (strings) and lists (arrays).
  function help(lang) {
    const en = lang === 'en';
    const sections = en ? [
      ['What this tool shows',
        'A wafer tumbler lock (in Japanese, a “disc tumbler” lock) is a lock used on lockers, desks, and the like. With moving diagrams, you can see why it opens with the right key.',
        ['Open with a key: put a key in and turn the plug',
          'Open with tools: coming soon',
          'Compare keys: change one wafer of the lock (upside down, or another step) and see whether the original key still opens it',
          'Count key differs: change how the lock and the key are made, and count the key differs',
          'Learn: coming soon',
          'Quiz: coming soon']],
      ['Moving the key',
        ['Key: drag the key in the diagram left or right. The “Insert key” button moves it too',
          'Plug: when the key is all the way in and all five wafers are lined up, “Turn the plug” turns it. Press “Turn back” before pulling the key out',
          'Numbered circles: the diagram switches to that wafer seen from the front',
          'Side and Front: the switch above the diagram chooses the view. From 1024 px wide, both are shown side by side',
          'Front view shows: the switch above the diagram chooses what the front view shows, the chosen wafer or the keyway (the face of the lock, with the ends of the wafers seen through the keyway)',
          'Kind of key and which way up: under “Kind of key and which way up,” choose a reversible key (the one at first) or a key cut on one edge per wafer, and switch on “Insert it upside down” to turn the key over. The key goes back outside the lock',
          'Compare keys: choose the kind of key and the wafer to change, then press “Put it in upside down,” “Lower the step,” or “Raise the step”',
          'Count key differs: choose with the buttons for the lock, the side the wafers stick out, and the kind of key, and with the boxes for steps and wafers',
          'Help: press × or the dimmed page around it to close'],
        'With a keyboard, the controls work as follows.',
        ['Key: press Tab until the key is selected, then press the left and right arrow keys to move it 5% at a time, or Home and End to go to either end',
          'Keys A, B, C, the views, the kind of key, and the choices in “Compare keys” and “Count key differs”: in each group, the left and right arrow keys move to the next choice',
          'Moving around: Tab goes to the next control. In the row of tabs, use the left and right arrow keys',
          'Help: Esc closes it']],
      ['Colors and words',
        ['Blue: a wafer that sticks out upward (1, 3, and 5)',
          'Orange: a wafer that sticks out downward (2 and 4)',
          'Gold: key (dark edge = the edge that touches the wafer; pale edge = the edge that does not touch that wafer)',
          'Gray hatching: the grooves in the housing (above and below)',
          'Purple dashes: shear lines (the boundary between the plug and the housing, one above and one below)',
          'Gray spring: the spring that pushes a wafer (drawn only in the front view)',
          'Green circle: a wafer that fits inside the plug',
          'Red-brown ×: a wafer stopping the plug',
          'Plug: the inner cylinder that turns with the key. Housing: the outer cylinder that does not move',
          'Cut: a step on an edge of the key that a wafer rests on',
          'Window: the hole in a wafer that the key goes through',
          'Keyway: the slot in the face of the lock that the key goes into. Looking in, you see the ends of the wafers; ones further back look darker. A key in the lock is drawn as its cross-section in pale gold. The orange wafers seen at the top of the keyway are the ones pushed down; what shows is the upper edge of their windows',
          'Key cut on one edge per wafer: the cuts for wafers 1, 3, and 5 are only on the lower edge, and those for 2 and 4 only on the upper edge. It works only one way up',
          'Reversible key: the same five cuts on both the upper and the lower edge. It works either way up',
          'Key differ: the difference between locks that open only with different keys, because the cuts are in a different order. How many one design of lock can be built with is the number of key differs',
          'The picture in “Count key differs”: the blue and orange wafers stick out into the upper and the lower groove; the ticks beside them are the heights the window can have (the steps); a pale wafer is a way that is not counted']],
      ['What this tool leaves out',
        'This is a fictional lock with five wafers. Its dimensions are teaching values, not those of any real product. Wafers that stick out upward and downward take turns only because this model puts them that way. The 90° turn is one example. It does not calculate spring forces or friction.',
        'It does not show how a door or drawer opens, and it does not teach techniques for opening a lock without a key. In English, “disc tumbler” often means a lock with rotating discs (the Disc Detainer Explorer of Day 134), which works differently.',
        'The numbers in “Count key differs” are counted for this model (a simple double-sided lock whose wafers read the edges of the blade), not figures from any product.']
    ] : [
      ['このツールでわかること',
        'ディスクタンブラー錠（英語ではwafer tumbler lock）は、ロッカーや机などに使われている錠前です。合う鍵で開く理由を、動く図で確かめられます。',
        ['鍵で開ける：鍵を入れて内筒を回す',
          '道具で開ける：準備中',
          '鍵を比べる：錠前の板を1か所変えて（逆さに入れる・段を変える）、もとの鍵で開くかを比べる',
          '鍵違いを数える：錠前と鍵の作り方を変えて、鍵違い数を数える',
          '座学：準備中',
          '確認問題：準備中']],
      ['鍵の動かし方',
        ['鍵：図の鍵を左右にドラッグする。「鍵を入れる」のボタンでも動く',
          '内筒：鍵を奥まで入れて板が5枚そろうと、「内筒を回す」で回せる。鍵を抜く前に「元に戻す」を押す',
          '番号の丸：押した番号の板を正面から見た図に替わる',
          '横から・正面から：図の上の切り替えで選ぶ。幅1024px以上では2つの図を並べて出す',
          '正面からの見た目：図の上のスイッチで、正面からの図に出すものを、選んだ板と鍵穴（錠前の前の面。鍵穴の奥に板の端が見える）から選ぶ',
          '鍵の種類と向き：「鍵の種類と向き」の欄で、リバーシブルの鍵（最初はこちら）と片側ずつ刻んだ鍵から選ぶ。「裏返して差す」で鍵を裏返す。選び直すと、鍵は錠前の外に戻る',
          '鍵を比べる：鍵の種類と変える板の番号を選び、「逆さに入れる」「段を下げる」「段を上げる」を押す',
          '鍵違いを数える：「錠前」「板が出る側」「鍵の種類」のボタンと、「段の数」「板の枚数」の欄で選ぶ',
          'ヘルプ：×か、まわりの暗い所を押して閉じる'],
        'キーボードでは、次のように動かします。',
        ['鍵：Tabキーで鍵を選び、左右の矢印キーで5%ずつ動かす。HomeとEndで端まで動く',
          '鍵A・B・C、図の切り替え、鍵の種類、「鍵を比べる」「鍵違いを数える」の選び方：それぞれの列で、左右の矢印キーで隣の選択肢に移る',
          '画面の移動：Tabキーで次の部品へ移る。タブの列では左右の矢印キーを使う',
          'ヘルプ：Escキーで閉じる']],
      ['色と言葉',
        ['青：上に出る板（1・3・5番）',
          '橙：下に出る板（2・4番）',
          '金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）',
          '灰色の網掛け：外筒の溝（上と下）',
          '紫の点線：シアライン（内筒と外筒の境目。上と下の2本）',
          '灰色のばね：板を押すばね（正面の図だけに描く）',
          '緑の丸：内筒の中に収まった板',
          '赤茶の×：内筒を止めている板',
          '内筒：鍵と一緒に回る内側の筒。外筒：動かない外側の筒',
          '鍵山：鍵の縁の段のうち、板が当たる所',
          '窓：板の中の、鍵が通る穴',
          '鍵穴：錠前の前の面にある、鍵を差し込む穴。のぞくと奥に板の端が見える。奥の板ほど暗く見える。入れた鍵は、鍵穴の所の形を薄い金で描く。鍵穴の上に見える橙の板は下へ押されている板で、その窓の上の縁が見えている',
          '片側ずつ刻んだ鍵：下の縁に1・3・5番、上の縁に2・4番の鍵山だけを刻んだ鍵。決まった向きでしか使えない',
          'リバーシブルの鍵：上と下の両方の縁に、同じ鍵山を5か所ずつ刻んだ鍵。裏返しても使える',
          '鍵違い：鍵山の並びが違うために、別の鍵でないと開かない錠前どうしの違い。1つの作り方で組める鍵違いの全部の数を、鍵違い数と呼ぶ',
          '「鍵違いを数える」の図：青と橙の板の絵は、上の溝へ出る板と下の溝へ出る板。横の目盛りは窓の高さ（段）。薄い板は数えない選び方']],
      ['扱わないこと',
        '5枚の板を持つ架空の錠前です。寸法は教材上の値で、実在の製品のものではありません。上に出る板と下に出る板を交互に並べたのは、この模型の決め事です。回る角度の90°は一例です。ばねの力と摩擦は計算していません。',
        '扉や引き出しが開くまでの動きと、鍵を使わずに開けるためのこつは扱いません。英語のdisc tumblerは、回る円盤を使う別の錠（Day134のDisc Detainer Explorer）を指すことが多い語です。',
        '「鍵違いを数える」の数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）で数えた値で、製品の資料にある数ではありません。']
    ];
    return '<div class="help-sections">' + sections.map(function (section) {
      return '<section><h3>' + escape(section[0]) + '</h3>' + section.slice(1).map(function (part) {
        if (Array.isArray(part)) return '<ul>' + part.map(function (item) { return '<li>' + escape(item) + '</li>'; }).join('') + '</ul>';
        return '<p>' + escape(part) + '</p>';
      }).join('') + '</section>';
    }).join('') + '</div>';
  }

  root.WaferContent = Object.freeze({ help: help, pending: pending });
}(typeof globalThis === 'object' ? globalThis : this));
