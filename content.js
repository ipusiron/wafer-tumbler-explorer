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
          'Open with tools: apply tension with a tension wrench, line up the wafers one at a time with a hook pick or rake them with a ball pick, and turn the plug',
          'Compare keys: change one wafer of the lock (upside down, or another step) and see whether the original key still opens it',
          'Count key differs: change how the lock and the key are made, and count the key differs',
          'Learn: coming soon',
          'Quiz: coming soon']],
      ['Moving the key and the tools',
        ['Key: drag the key in the diagram left or right. The “Insert key” button moves it too',
          'Plug: when the key is all the way in and all five wafers are lined up, “Turn the plug” turns it. Press “Turn back” before pulling the key out',
          'Numbered circles: the diagram switches to that wafer seen from the front',
          'Side and Front: the switch above the diagram chooses the view. From 1024 px wide, both are shown side by side',
          'Front view shows: the switch above the diagram chooses what the front view shows, the chosen wafer or the keyway (the face of the lock, with the ends of the wafers seen through the keyway)',
          'Kind of key and which way up: under “Kind of key and which way up,” choose a reversible key (the one at first) or a key cut on one edge per wafer, and switch on “Insert it upside down” to turn the key over. The key goes back outside the lock',
          'Open with tools: switch on “Apply tension,” then select a numbered circle to put the tip of the pick into the window of that wafer. Drag the pick up or down to move the wafer (wafers 1, 3, and 5 line up when moved down, 2 and 4 when moved up). When all five stay, “Turn the plug” turns it. “Start over” takes the pick out and the tension off, and points the tip down again',
          'Tip: Up | Down (by the pick; under 1024 pixels wide, at the right of the band under the drawing; read out as “Pick tip”): turns the tip of the hook up or down (down at first). Moved the way the tip points, the tip pushes the edge of the window; moved the other way, the back of the pick pushes the other edge. The wafer moves the same either way',
          'Tool: the switch above the diagram chooses the hook pick or the ball pick. The wafers that stay remain as they are; the pick is taken out of the lock',
          'Ball pick: it starts outside the lock. Drag it in (to the right) to the back; going in, it does not press, so no wafer moves. Then press it up or down and draw it toward you (to the left) to rake the wafers. Pressed up, it pushes the upper edges of the windows up (wafers 2 and 4 move toward the middle); pressed down, the lower edges down (1, 3, and 5). One stroke lines up only the pinched wafer; if the pinched wafer is one that the other edges move, nothing happens. Let go and the pick stops where it is; to rake again, put it in to the back again. Drawn out all the way, it is outside the lock. The ball is the same above and below, so there is no switch for the tip',
          'How hard the ball presses: pushed a little up or down (from 1 step) before it is drawn out, it presses lightly; pushed a lot (from 3 steps), firmly. A step is how far it must go to press at all (at least 10 pixels). The upright “Pressed” meter by the pick (under 1024 pixels wide, at the right of the band under the drawing) shows it: it grows from the middle the way the ball is pressed, and past the red-brown line it is firm, in red-brown. The speed of the drag does not count. Where light turns firm is a teaching value',
          'Tension (ball pick): once tension is applied, “Light | Heavy” by the wrench (under the drawings below 1024 pixels, beside the wrench from 1024) chooses its force. Light tension with the ball pressed lightly lines up the pinched wafer. Pressed firmly, the ball pulls the pinched wafer in too far, whatever the tension. Heavy tension with the ball pressed lightly leaves the pinched wafer too stiff to move (an inference of this model, not from a source). A wafer pulled in too far stays at the middle when the other edges are raked. The force of the tension matters only for the ball pick, so the hook has no such switch',
          'Hint: the switch marks the wafer pinched now. It is off at first',
          'Order of pinching: the turning direction (clockwise or counterclockwise) and the layout (A or B) change the order in which the wafers get pinched',
          'Compare keys: choose the kind of key and the wafer to change, then press “Put it in upside down,” “Lower the step,” or “Raise the step”',
          'Count key differs: choose with the buttons for the lock, the side the wafers stick out, and the kind of key, and with the boxes for steps and wafers',
          'Help: press × or the dimmed page around it to close'],
        'With a keyboard, the controls work as follows.',
        ['Key: press Tab until the key is selected, then press the left and right arrow keys to move it 5% at a time, or Home and End to go to either end',
          'Pick: press Tab until a numbered circle of “Open with tools” is selected, then press the up and down arrow keys to move that wafer half a step at a time. Enter puts the pick back to resting',
          'Ball pick: press Tab until the pick is selected, then press the up arrow key to rake the upper edges once, or the down arrow key for the lower edges, pressed lightly. Hold Shift as well to press firmly. One key press puts the pick in, presses it, and draws it out to outside the lock',
          'Keys A, B, C, the views, “Tool,” “Tip,” “Tension,” the kind of key, and the choices in “Compare keys” and “Count key differs”: in each group, the left and right arrow keys move to the next choice',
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
          'Red-brown ×: a wafer stopping the plug (with the tools, a wafer pulled in too far)',
          'Gray rod: the pick (the hook has a bent tip; the ball pick, a round one). A small triangle on the shaft shows which way the ball presses (red-brown when pressed firmly); The upright “Pressed” meter by the pick shows how hard. Thick magenta line with a white edge: the tension wrench. Its handle goes straight down, at right angles to the keyway. In the front view, where a leg is over the wafer only its dotted outline shows. Its two short legs rest on the upper and lower ends of the keyway and do not reach the wafers. An L-shaped wrench has a long tip that would hit the wafers of a double-sided wafer lock, so this shape is used',
          'Red-brown arrow: the wafer pinched now (with the hint); it points the way that wafer lines up',
          'Tension: a force that turns the plug a little, applied with a tension wrench',
          'Pinched: with tension, the end of a wafer pressed against the side of its groove. Only one wafer is pinched at a time',
          'Stays: a pinched wafer moved to the middle; the plug turns a little, and its ends rest on the inner surface of the housing beside the grooves, so the spring cannot push it back',
          'Pulled in too far: a pinched wafer moved past the middle; its other end goes into the other groove and is pinched there',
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
        'The numbers in “Count key differs” are counted for this model (a simple double-sided lock whose wafers read the edges of the blade), not figures from any product.',
        'In “Open with tools,” the order in which the wafers get pinched comes from teaching values (the slot offsets), not from measuring a real lock. Few sources describe how the wafers of a wafer lock get pinched, so the model includes what is inferred from pin tumbler locks. The front view draws the slot offsets and the small turn of the plug much larger than they are. It does not show how hard to push or how it feels.',
        'How the ball pick works (one stroke lines up only the pinched wafer, and pressing firmly pulls it in too far) is a rule of this model that includes what is inferred from sources on pin tumbler locks. That heavy tension makes the pinched wafer too stiff to move with a lightly pressed stroke is not from a source but an inference of this model. Where light pressing turns firm is a teaching value.']
    ] : [
      ['このツールでわかること',
        'ディスクタンブラー錠（英語ではwafer tumbler lock）は、ロッカーや机などに使われている錠前です。合う鍵で開く理由を、動く図で確かめられます。',
        ['鍵で開ける：鍵を入れて内筒を回す',
          '道具で開ける：テンションレンチでテンションをかけ、フックピックで板を1枚ずつそろえるか、ボールピックで板をかいて、内筒を回す',
          '鍵を比べる：錠前の板を1か所変えて（逆さに入れる・段を変える）、もとの鍵で開くかを比べる',
          '鍵違いを数える：錠前と鍵の作り方を変えて、鍵違い数を数える',
          '座学：準備中',
          '確認問題：準備中']],
      ['鍵と道具の動かし方',
        ['鍵：図の鍵を左右にドラッグする。「鍵を入れる」のボタンでも動く',
          '内筒：鍵を奥まで入れて板が5枚そろうと、「内筒を回す」で回せる。鍵を抜く前に「元に戻す」を押す',
          '番号の丸：押した番号の板を正面から見た図に替わる',
          '横から・正面から：図の上の切り替えで選ぶ。幅1024px以上では2つの図を並べて出す',
          '正面からの見た目：図の上のスイッチで、正面からの図に出すものを、選んだ板と鍵穴（錠前の前の面。鍵穴の奥に板の端が見える）から選ぶ',
          '鍵の種類と向き：「鍵の種類と向き」の欄で、リバーシブルの鍵（最初はこちら）と片側ずつ刻んだ鍵から選ぶ。「裏返して差す」で鍵を裏返す。選び直すと、鍵は錠前の外に戻る',
          '道具で開ける：「テンションをかける」を入れてから、番号の丸を押して、ピックの先をその板の窓に入れる。ピックを上下にドラッグして板を動かす（1・3・5番は下へ、2・4番は上へ動かすとそろう）。5枚とも残ると、「内筒を回す」で回せる。「最初に戻す」で、ピックを抜いてテンションも抜き、ピックの先を下に戻す',
          '先：上｜下（図のピックのそば。幅1024px未満では図の下の帯の右。読み上げ名は「ピックの先」）：フックの先を上か下に向ける（最初は下）。先が向いている方へ動かすと、ピックの先が窓の縁を押す。反対の方へ動かすと、ピックの背が反対の縁を押す。板の動き方はどちらも同じ',
          '道具：図の上の「道具」で、フックピックとボールピックを切り替える。残っている板はそのままで、ピックは錠前の外に出る',
          'ボールピック：最初は錠前の外にある。奥（右）へドラッグして差し込む。差し込むときは押し当てないので、板は動かない。次に、上か下へ押し当ててから、手前（左）へ引いて板をかく。上へ押し当てると窓の上の縁を押し上げ（2・4番が真ん中へ動く）、下へ押し当てると下の縁を押し下げる（1・3・5番が真ん中へ動く）。1回のかきでそろうのは、挟まれている1枚だけ。挟まれている板が逆向きの板なら、何も起きない。手を離すと、ピックはその位置で止まる。もう一度かくには、また奥へ差し込む。手前に抜けきると、錠前の外に出る。ボールは上下に同じ形なので、先の向きの切り替えはない',
          '押し当てる量（ボールピック）：引く前に上か下へ少し（1目盛りから）押し当てると弱く、大きく（3目盛りから）押し当てると強く押す。1目盛りは、押し当てが始まる量（10ピクセル以上）。ピックのそば（幅1024px未満では図の下の帯の右）の縦のメーター「押し当てる量」で見える。真ん中から押し当てた向きへ伸び、赤茶の線を越えると強で赤茶になる。ドラッグの速さは使わない。弱と強の境目は教材上の値',
          'テンションの強さ（ボールピック）：テンションをかけると、レンチのそば（幅1024ピクセル未満では図の下、1024ピクセル以上ではレンチの横）に「弱｜強」が出る。テンション弱で弱く押し当ててかくと、挟まれた板がそろう。強く押し当てると、テンションによらず、挟まれた板が引き込みすぎる。テンション強で弱く押し当てると、挟まれた板が固くて動かない（資料ではなく、この模型の推論）。引き込みすぎた板は、反対の縁をかくと真ん中で残る。テンションの強さはボールピックのときだけ働くので、フックピックでは出さない',
          'ヒント：スイッチを入れると、いま挟まれている板に印が付く。最初は切ってある',
          '挟まれる順：回す方向（時計回り・反時計回り）と配置（AとB）を変えると、挟まれる順が変わる',
          '鍵を比べる：鍵の種類と変える板の番号を選び、「逆さに入れる」「段を下げる」「段を上げる」を押す',
          '鍵違いを数える：「錠前」「板が出る側」「鍵の種類」のボタンと、「段の数」「板の枚数」の欄で選ぶ',
          'ヘルプ：×か、まわりの暗い所を押して閉じる'],
        'キーボードでは、次のように動かします。',
        ['鍵：Tabキーで鍵を選び、左右の矢印キーで5%ずつ動かす。HomeとEndで端まで動く',
          'ピック：Tabキーで「道具で開ける」の番号の丸を選び、上下の矢印キーで板を半段ずつ動かす。Enterキーでピックは押すのをやめる',
          'ボールピック：Tabキーでピックを選び、上の矢印キーで上の縁を、下の矢印キーで下の縁を、弱く押し当てて1回かく。Shiftキーを押しながらだと強く押し当てる。1回押すと、差し込み、押し当て、錠前の外まで引くまでをまとめて行う',
          '鍵A・B・C、図の切り替え、「道具」「先」「テンションの強さ」、鍵の種類、「鍵を比べる」「鍵違いを数える」の選び方：それぞれの列で、左右の矢印キーで隣の選択肢に移る',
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
          '赤茶の×：内筒を止めている板（道具で開けるときは、引き込みすぎた板）',
          '灰色の棒：ピック（フックは先が曲がった形、ボールは先が丸い形）。ピックの軸の小さな三角は、ボールが押している向き（強く押し当てると赤茶）。ピックのそばの縦のメーター「押し当てる量」は、押し当てている量。マゼンタの太い線（白い縁取り）：テンションレンチ。2本の短い脚を鍵穴の上の端と下の端にかけ、先は板に届かない。柄は鍵穴の軸に直角に、下へ出る。正面の図では、板に重なる脚は点線の輪郭だけを描く。L字のレンチは先が長く、両面ディスクタンブラー錠では中の板に当たるので、この形にしている',
          '赤茶の矢印：いま挟まれている板（ヒントのとき）。矢印は、その板がそろう方向',
          'テンション：テンションレンチでかける、内筒を少し回そうとする力',
          '挟まれる：テンションをかけたとき、板の端が溝の側面に押し付けられること。挟まれるのは一度に1枚だけ',
          '残る：挟まれた板を真ん中までそろえると、内筒がわずかに回り、板の両端が溝の横の外筒の内面に乗る。ばねに押されても戻らない',
          '引き込みすぎ：挟まれた板を真ん中より先まで動かすと、反対の端が反対側の溝へ出て、そこで挟まれる',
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
        '「鍵違いを数える」の数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）で数えた値で、製品の資料にある数ではありません。',
        '「道具で開ける」の挟まれる順は、板の通り道のずれという教材上の値で決めたもので、実際の錠前を測ったものではありません。ディスクタンブラー錠の挟まれ方を書いた資料は少なく、この模型にはピンタンブラー錠からの類推を含みます。正面からの図では、通り道のずれと内筒のわずかな回転を、実際より大きく描いています。押す力の強さや手応えは扱いません。',
        'ボールピックの動き（1回のかきでそろうのは挟まれている1枚だけ、強く押し当てると引き込みすぎる）は、ピンタンブラー錠の資料からの類推を含む、この模型の決まりです。テンションが強いと、弱く押し当てたかきでは挟まれた板が固くて動かない、というのは資料ではなく、この模型の推論です。押し当てる量の境目（弱と強）は、教材上の値です。']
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
