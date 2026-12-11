(function (root) {
  'use strict';

  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function pad(value) { return String(value).padStart(2, '0'); }

  // Text is read in short pieces: one or two sentences at a time. A text is
  // cut into sentences (never inside brackets), and two short sentences go
  // together; a long one stands alone.
  function sentences(text) {
    const out = [];
    let depth = 0, start = 0;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if ('（(「『“'.indexOf(ch) >= 0) depth += 1;
      else if ('）)」』”'.indexOf(ch) >= 0) depth = Math.max(0, depth - 1);
      else if (depth === 0 && (ch === '。' || ((ch === '.' || ch === '?' || ch === '!') && text[i + 1] === ' ' && /[A-Z“"(]/.test(text[i + 2] || '')))) {
        out.push(text.slice(start, i + 1).trim()); start = i + 1;
      }
    }
    if (text.slice(start).trim()) out.push(text.slice(start).trim());
    return out;
  }
  function pieces(text) {
    const list = sentences(String(text)), out = [];
    const long = function (s) { return /[ぁ-んァ-ヶ一-龠]/.test(s) ? s.length > 90 : s.length > 220; };
    for (let i = 0; i < list.length; i += 1) {
      const pair = list[i] + (/[ぁ-んァ-ヶ一-龠]/.test(list[i]) ? '' : ' ') + (list[i + 1] || '');
      if (i + 1 < list.length && !long(pair)) { out.push(pair); i += 1; } else out.push(list[i]);
    }
    return out;
  }

  // Each card: title, drawing (a name for WaferDiagrams.renderLearning, or
  // ''), paragraphs, what the drawing shows (read aloud), a table or null
  // ([caption or '', head, rows]; the first cell of a row is its heading),
  // and a short note in small type, or ''. In a Japanese title, | marks
  // where a line may break (<wbr>); the title keeps each phrase whole
  // (word-break: keep-all in style.css). Each card says which parts are the
  // rules of this model, which come from sources, and which are inferred.
  const cards = {
    ja: [
      ['ディスクタンブラー錠の|作り', 'parts',
        ['ディスクタンブラー錠は、ロッカーや机などに使われている錠前です。薄い板（ディスク）の真ん中に鍵が通る窓があり、板は内筒の中で上下にだけ動きます。ばねに押された板の端が外筒の溝に入り、内筒が回らないように止めます。両面の錠前では、外筒の上と下の両方に溝があります。'],
        '1枚の板を正面から見た図。板の真ん中に窓があり、横のばねが板を押して、板の端が外筒の溝に入っている', null,
        '図の紫の点線はシアライン（内筒と外筒の境目）です。板がこの線をまたいでいると、内筒は回りません。'],
      ['上に出る板と|下に出る板', 'sides',
        ['両面の錠前では、上の溝へ出る板と下の溝へ出る板が混ざっています。この模型では、入口から上・下・上・下・上と交互に並べました。交互に並べたのはこの模型の決め事で、実物の並び方は錠前ごとに違います。'],
        '鍵を入れていない錠前を横から見た図。1・3・5番の板は上の溝へ、2・4番の板は下の溝へ出ている', null, ''],
      ['合う鍵で|開く理由', 'open',
        ['鍵の刃の縁が窓の縁に当たり、ばねに逆らって板を内筒の中へ引き込みます。合う鍵を奥まで入れると、5枚とも板の両端が内筒の中に収まり、上下2本のシアライン（内筒と外筒の境目）をまたぐ板がなくなります。板の長さは内筒の太さと同じなので、そろう位置は1つだけです。'],
        '合う鍵を奥まで入れた図。5枚とも、板の両端が上と下のシアラインの間に収まっている', null, ''],
      ['合わない鍵で|止まる理由', 'wrong',
        ['鍵山が低いと板を引き込みきれず、板の端がばね側の溝に残ります。鍵山が高いと引き込みすぎて、板の反対の端が反対側の溝へ出ます。鍵山が低くても高くても、内筒は回りません。ピンタンブラー錠でピンを上げすぎたときと同じく、行きすぎても止まります。'],
        '3番の鍵山が低い鍵を入れた図。3番の板の端が上の溝に残り、×の印が付いている', null, ''],
      ['鍵穴を|のぞいて|見分ける', 'keyway',
        ['鍵穴をのぞいて、奥に板の端が見えれば、ディスクタンブラー錠です。上と下の両方に見えれば、両面のディスクタンブラー錠です。ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。'],
        '鍵穴を正面から見た図。鍵穴の奥の上と下に板の端が見える', null, ''],
      ['リバーシブルの鍵', '',
        ['上と下の縁に同じ鍵山を刻んだ鍵は、裏返しても開きます。この鍵をリバーシブルの鍵と呼びます。片側ずつ刻んだ鍵は、裏返すと板に刻んでいない縁が当たるので、決まった向きでしか使えません。'],
        '', ['', ['鍵', '刻み方', '裏返して差すと'], [['リバーシブルの鍵', '上と下の縁に同じ鍵山', '開く'], ['片側ずつ刻んだ鍵', '1・3・5番は下の縁、2・4番は上の縁だけ', '開かない']]], ''],
      ['ピンタンブラー錠との|違い', 'pin',
        ['ピンタンブラー錠は、1か所の部品が上ピンと下ピンに分かれていて、上ピンと下ピンの切れ目をシアラインにそろえます。ディスクタンブラー錠の板は1枚もので、板の両端を内筒の中に収めます。', 'ピンタンブラー錠もディスクタンブラー錠も、合わない鍵を入れると、ピンや板が内筒と外筒の境目（シアライン）をまたいだままになり、内筒が回りません。'],
        'ピンタンブラー錠の1か所の断面図。外筒の中にばねと上ピン、内筒の中に下ピンがあり、合う鍵では2本のピンの切れ目がシアラインにそろう', ['', ['', 'ピンタンブラー錠', 'ディスクタンブラー錠'], [['1か所の部品', '上ピン・下ピン・ばね', '板1枚とばね'], ['そろえる所', '上ピンと下ピンの切れ目をシアラインに', '板の両端を内筒の中に'], ['内筒を止める部品', 'シアラインをまたぐピン', '溝に入った板の端']]], ''],
      ['テンションと|挟まれる板', 'pinched',
        ['テンションレンチで内筒に回す力（テンション）をかけると、溝に出ている板の端が溝の側面に押し付けられます。これを「挟まれる」と呼び、挟まれるのは一度に1枚だけです。テンションをかけていないと、どの板も挟まれず、そろえた板もピックを離せばばねで戻ります。'],
        'テンションをかけた3番の板を正面から見た図。板の端が溝の側面に当たり、赤茶の矢印が付いている', null,
        '板の端が溝の側面で挟まれる、という描き方はこの模型の考え方で、ピンタンブラー錠の資料からの類推（ピンタンブラー錠で言えることが、たぶん同じだろうと考えたこと）を含みます。'],
      ['挟まれる順が|生まれる理由', 'offsets',
        ['板は、内筒の溝の中で少しすき間をもって動きます。', '板の幅や溝の位置には加工のわずかなばらつきがあるので、テンションをかけると、どれか1枚が先に外筒の溝の側面に当たって挟まれます。', '安い錠前ほどすき間が大きく、すき間を小さくしてピッキングに強くした日本の錠前の特許もあります。'],
        '5枚の板を正面から並べた図。板ごとに傾きの向きと大きさが違い、時計回りにいちばんずれた3番が最初に挟まれる', null,
        '板と内筒の溝のすき間、板の端と外筒の溝のすき間を合わせた量は、加工のわずかなばらつきで板ごとに少しずつ違います。内筒を回すと、回す向きのすき間がいちばん小さい板が先に当たり、挟まれます。図の「ずれ」はこの差を大げさに描いたもので、模型では反対へ回すと順がちょうど逆になるようにしています（実物では逆にならないこともあります）。実物では、板が溝の中でわずかに傾くこと（すき間があると回す向きに傾く、と書いた日本の実用新案や、片側のばねで傾くと書いた1885年の米国特許があります）も、挟まれる順に関わる可能性があります。模型では傾きは入れていません。'],
      ['そろった板が|段差に乗る|理由', 'set',
        ['挟まれた板をちょうど真ん中までそろえると、内筒がわずかに回り、板の両端が溝の縁を越えて、溝の横の段差（外筒の内面）に乗ります。ばねに押されても板は戻らず、これを「段差に乗る」と呼びます。', 'ここでいう段差は外筒の溝の縁の横のことで、鍵の段とは別です。1枚が段差に乗ると別の板が挟まれ、5枚とも段差に乗ると内筒が回ります。'],
        'テンションをかけて3番の板をそろえた図。板の両端が溝の横の段差（外筒の内面）に乗り、緑の印が付いている', null,
        '資料で確かめられたのは「1枚そろうごとに内筒が少し動く」までで、外筒の内面の段差に乗るという説明はこの模型の考え方です。'],
      ['引き込みすぎと|押し戻し', 'overset',
        ['挟まれた板を真ん中より先へ動かすと、板の反対の端が反対側の溝へ出て、反対側の溝で挟まれます。これを「引き込みすぎ」と呼びます。板は1枚ものなので、窓の反対の縁から押し戻すと、真ん中で段差に乗ります。テンションを抜くと、段差に乗った板も引き込みすぎた板も、ばねで元に戻ります。'],
        '3番の板を引き込みすぎた図。板の反対の端が下の溝へ出て、×の印が付いている', null, ''],
      ['フォールスセットは|起きにくい', '',
        ['ピンタンブラー錠では、くびれのあるピンがシアラインに来ると内筒が少し回り、開きかけたように感じます。これを「フォールスセット（偽のセット）」と呼びます。', 'ディスクタンブラー錠のふつうの板は1枚もので切れ目がないので、フォールスセットは起きにくい、という経験談があります。ただし、ギザギザのある板（アンチピッキングディスク）では起きやすくなります。'],
        '', ['', ['', 'ピンタンブラー錠', 'ディスクタンブラー錠'], [['部品', '上ピンと下ピンの2つ（くびれのあるピンもある）', '1枚の板（ギザギザのある板もある）'], ['フォールスセット', '起きることがある', 'ふつうの板では起きにくい（経験談）。ギザギザのある板では起きやすい']]], ''],
      ['アンチピッキング|ディスク（ギザギザの板）', 'serrated',
        ['ピッキングに耐えるように作った板を、アンチピッキングディスクと呼びます。その1つのセレイテッドディスクは、板の端に細かいギザギザ（ノコギリの歯のような凹凸）があります。', 'テンションをかけると、ギザギザが溝の縁に引っかかり、まだ真ん中に来ていないのに段差に乗ったように感じる（フォールスセット）ので、板を本当に段差に乗せるのが難しくなります。', 'ほかに、ダミー溝付きディスク（ピックの先が入り込む、にせの溝を付けた板）と、ハーフディスク（半分に分かれた板で、ピッキングで内筒を逆の向きへ回すと外れて、合う鍵でも開かなくなる）という種類もあります。'],
        'ふつうの板の端と、ギザギザのある板の端を並べた図。右の板は、側面のギザギザが溝の縁に引っかかる', null,
        'アンチピッキングディスクは、この模型の「道具で開ける」には入れていません。'],
      ['フックピックで|1枚ずつ（バインド＆|フィール解錠）', 'hook',
        ['挟まれている板を探し、フックピックでその板だけを動かして、ちょうどの位置で段差に乗せます。挟まれた板を1枚ずつ段差に乗せていく方法をバインド＆フィール解錠（1枚ずつ動かす方法、シングルピッキング）と呼び、5枚とも段差に乗ると内筒が回ります。1・3・5番は下へ、2・4番は上へ動かすとそろうので、先の向きを変えるか、ピックの背で押します。ハーフダイヤモンドも、1枚ずつ動かすのに使われます。'],
        'テンションをかけ、フックピックの先を3番の板の窓に入れた図', null, ''],
      ['ボール・ハーフ|ダイヤモンド・|ダイヤモンドで|かく（レーキング）', 'rake',
        ['1枚ずつ探さずに、ピックを奥へ入れ、窓の縁に押し当てながら手前へ引いて、板をまとめてかく方法です。ボール・ハーフダイヤモンド・ダイヤモンドの3本は、どれもレーキングに使えます。', 'ただし、ハーフダイヤモンドは片側だけが山なので、上の縁と下の縁をかき分けるには上下を入れ替えます。ボールとダイヤモンドは上下が対称なので、入れ替えはいりません。'],
        'テンションをかけ、ボールピックを窓の下の縁に押し当てて手前へ引いている図', null,
        '軽いテンションのまま何度もかくと挟まれた板から順にそろい、ディスクタンブラー錠ではレーキングでよく開く、という経験談が多くあります。この模型では、1回のかきでそろうのは挟まれた1枚だけです。'],
      ['ボール・ダイヤモンドは|裏返しが|いらない', '',
        ['ボールとダイヤモンドは先が上下に対称なので、上の溝へ出る板も下の溝へ出る板も、裏返さずに1本で動かせます。フックやハーフダイヤモンドのように片側だけの形は、先の向きを変えて使います。両面の錠前では板を上へも下へも動かすので、この違いが使い勝手に出ます。'],
        '', ['', ['ピック', '先の形', '上と下の板'], [['フック', '曲がった先（片側）', '先の向きを変えるか、背で押す'], ['ハーフダイヤモンド', '片側だけの三角', '先の向きを変えるか、背で押す'], ['ボール', '丸（上下対称）', '裏返さずに上へも下へも押せる'], ['ダイヤモンド', 'ひし形（上下対称）', '裏返さずに上へも下へも押せる']]], ''],
      ['ダブルボール|（スノーマン）', 'snowman',
        ['ダブルボール（スノーマン）は、先にボールが2つ連なったピックで、一度に2枚の板に当たりやすく、レーキングに使います。', 'ロッカーや机の安いディスクタンブラー錠は隣り合う板の間が狭いので、ボールの先で数枚の板を動かせます。ダブルボールもボールと同じく上下が対称なので、上下を入れ替える必要はありません。'],
        'ダブルボール（スノーマン）の先の図。ボールが2つ連なり、2枚の板に一度に当たる', null, ''],
      ['レークピック|（スネーク|ピック）', 'snake',
        ['レークピック（スネークピック）は、先が大小の波形になったピックで、主にディスクタンブラー錠のレーキングに使います。', 'シャフト（ピックの細長い軸）の両側に凹凸があり、上から見るとS字や蛇のように見えます。片側だけに凹凸があるものはジャグピック（シングルサイド・レークピック）と呼び、錠前の板の間隔（ピッチ）に合った波形を選ぶと開けやすくなります。'],
        'レークピック（スネークピック）の先の図。先が大小の波形になっている', null, ''],
      ['ピンテンションと|ダブルサイド|テンション', 'wrenches',
        ['ピンテンション（先がL字の1本のテンションレンチ）は、鍵穴の片側に差し込んで使います。両面ディスクタンブラー錠では、ピンテンションが鍵穴の片側をふさぐので、ふさいだ側の板をピックで動かすのを邪魔します。', 'そこで、先が二股で、短い2本の脚を鍵穴の上の端と下の端に引っかけるダブルサイドテンション（二股テンション）を使います。片面の錠前なら、板が出ない側にピンテンションを入れてもかまいません。'],
        '上は、ピンテンションが鍵穴の下側をふさぎ、下側の板をピックで動かすのを邪魔する図。下は、ダブルサイドテンションの短い脚が鍵穴の入口の上と下にかかる図', null,
        '柄は鍵穴の軸と直角に、横へ伸びます（「道具で開ける」の正面からの図では、時計回りなら右へ、反時計回りなら左へ）。'],
      ['持ち手を|左右|どちらに|出すか', '',
        ['内筒を時計回りに回したいときは、テンションレンチの持ち手を右に出し、上から指で軽く押し下げます。反時計回りなら、持ち手を左に出して押し下げます。', '指1本の重さくらいの軽い力で押せる向きが基本で、持ち手を反対側に出して押し上げる持ち方もあります。'],
        '', ['', ['回したい向き', '持ち手', '押す向き'], [['時計回り', '右に出す', '上から押し下げる'], ['反時計回り', '左に出す', '上から押し下げる']]],
        '「道具で開ける」の正面からの図でも、回す方向に合わせて持ち手を右か左に出しています。'],
      ['どちらへ|回すか（解錠|方向と|施錠方向）', '',
        ['テンションは、内筒を回したい向きにかけます。開けるなら解錠方向、閉めるなら施錠方向なので、閉まった錠前を開けるときと、開いた錠前を閉めるときでは、回す向きが逆になります。', '解錠方向は錠前ごとに決まっていて、扉の勝手（右開きか左開きか）や、デッドボルト（扉から枠へ出て、扉を閉めたままにするかんぬき）と鍵穴の位置で変わります。「道具で開ける」の「回す方向」は、この向きを選ぶものです。'],
        '', ['', ['したいこと', '回す向き'], [['閉まった錠前を開ける', '解錠方向'], ['開いた錠前を閉める', '施錠方向（解錠方向の逆）']]], ''],
      ['テンションの強さと|押し当てる強さ', '',
        ['この模型のボールピックでは、テンションの強さと押し当てる強さの組み合わせで結果が変わります。資料では、テンションは軽くかけて少しずつ強くする、と書くものが多い一方、ディスクタンブラー錠では中くらいから強めと書く資料もあり、資料どうしで言うことが食い違います（合いません）。テンションが強いと板が固くて動かない、というのは資料ではなくこの模型の推論です。'],
        '', ['', ['テンション', '弱く押し当てる', '強く押し当てる'], [['弱', '挟まれた板がそろう', '引き込みすぎる'], ['強', '固くて動かない（推論）', '引き込みすぎる']]], ''],
      ['鍵違いの|数え方', 'count',
        ['鍵山が1か所でも違えば、別の鍵が要る錠前になります。この違いを鍵違いと呼びます。1か所の選び方を板の枚数だけ掛けると鍵違い数になり、この模型は1か所5段・5枚なので、5×5×5×5×5＝3,125通りです。'],
        '鍵違いの数え方の図。5枚の板それぞれに5段の目盛りがあり、5×5×5×5×5＝3,125通りと書いてある', null, ''],
      ['板を逆さに|入れて|鍵違いを|増やす', '',
        ['板を上下どちらの向きにも入れられると、1か所の選び方が2倍になります。板を逆さに入れて鍵違いを増やす方法は、1960年代の米国特許にも書かれています。ただし、この模型のリバーシブルの鍵は上下の縁に同じ鍵山があるので、向きの違いを区別できず、鍵違いは増えません。'],
        '', ['', ['鍵（板は上下どちらにも入れられる）', '1か所の選び方', '5枚で'], [['片側ずつ刻んだ鍵', '出る側2通り×5段＝10通り', '100,000通り'], ['リバーシブルの鍵', '5通り（出る側を区別できない）', '3,125通り']]], ''],
      ['売っている|鍵違いの数', '',
        ['カタログにある鍵違いの数は100〜700通りほどで、模型の3,125通りよりずっと少なくなっています。板と溝にはゆとり（公差：作るときに許す、わずかな寸法の違い）があり、似た鍵で開くことがあるので、メーカーは2段以上離した番号を使うことがあります。売る数は枚数だけでは決まらず、メーカーが選びます。表のカムロックは、鍵を回すと裏の平たい板（カム）が回って扉を止める、ロッカーなどの錠前です。'],
        '', ['', ['製品（カタログ）', '板の枚数', '鍵違いの数'], [['CCLのカムロック', '5枚', '200通り'], ['CCLのカムロック', '6枚', '700通り'], ['CompXのカムロック', '書いていない', '200通り'], ['CompXのカムロック（リバーシブルの鍵）', '書いていない', '100通り'], ['Kaba IlcoのN54G', '5枚', '200通り']]], ''],
      ['いちばん細い所と|鍵の強さ', 'blade',
        ['リバーシブルの鍵は、上下の縁の同じ位置を同じ深さで刻むので、いちばん深い段では両側から削られて細くなります。実物では、幅約8mmの鍵で上下の刻みの間を4mmより大きく保つ、とした特許があります（回す力で折れないため）。この模型では、この特許の例に合わせて、残る幅が刃の幅の半分（11目盛りの半分の5.5目盛り）以下の鍵を「危険な鍵」とします。'],
        'リバーシブルの鍵のいちばん深い段の図。上と下から削られ、残る幅が2になっている', null, ''],
      ['現実的な|鍵違い数の|頭打ち', '',
        ['全体から危険な鍵を引いた数を、現実的な鍵違い数と呼びます。リバーシブルの鍵は上下から同じ深さに削るので、高さhを刻むと残る幅はh＋h目盛りになり、高さ2の4目盛りは刃の幅の半分（5.5目盛り）以下なので危険、高さ3の6目盛りは危険ではありません。', 'だから5段（5枚）では、危険でない高さは3・4・5の3通りで3×3×3×3×3＝243通り、危険な鍵は3,125−243＝2,882通りです。段を増やしても増えるのは危険な深い段だけなので、243通りで頭打ち（それ以上増えないこと）になります。'],
        '', ['リバーシブルの鍵・5枚', ['段の数', '全体', '危険', '現実的'], [['2段', '2⁵＝32', '0', '2⁵＝32'], ['3段', '3⁵＝243', '0', '3⁵＝243'], ['4段', '4⁵＝1,024', '1,024−243＝781', '3⁵＝243'], ['5段', '5⁵＝3,125', '3,125−243＝2,882', '3⁵＝243']]], '段の数がkのとき、この模型は浅いほうから高さ6−k〜5を使います（4段なら2〜5の4通り。段が少なければ深く刻む必要がないため）。4段では、全体4⁵＝1,024通りのうち、危険でない高さ3〜5だけの鍵が3⁵＝243通りなので、危険は781通りです。実際の鍵では、段の深さの刻み方を刃の幅に合わせて決めます。'],
      ['名前：wafer tumblerと|disc tumbler', '',
        ['日本語のディスクタンブラー錠は、英語ではwafer tumbler lockと呼ぶのが一般的です。英語のdisc tumblerは、回る円盤を使う別の錠（ディスクディテイナー錠）を指すことが多い語です。錠前の業界の辞典には、板の意味でdisc tumblerを使う例も残っています。'],
        '', ['', ['呼び方', '指すもの'], [['ディスクタンブラー錠（日本語）', '板が上下に動く錠（このツール）'], ['wafer tumbler lock（英語）', '板が上下に動く錠（このツール）'], ['disc tumbler lock（英語）', '回る円盤を使う錠が多い']]], ''],
      ['防犯の経緯', '',
        ['2000年ごろ、ピッキング用具を使った侵入盗（家や店に入って物を盗む犯罪）が増えました。2003年に特殊開錠用具の所持の禁止等に関する法律（平成15年法律第65号）ができ、業務などの正当な理由のない特殊開錠用具の所持が禁じられました。2004年には、侵入に5分以上かかる建物部品に付けるCPマークが決まりました。'],
        '', ['', ['年', 'できごと'], [['2000年', 'ピッキング用具を使った侵入盗が全国で29,211件'], ['2003年', '特殊開錠用具の所持の禁止等に関する法律の公布（できた法律を広く知らせること）'], ['2004年', '防犯性能の高い建物部品のCPマークの決定']]], ''],
      ['ほかの錠前と|比べる', '',
        ['同じシリーズのツールで、ほかの錠前の仕組みを動く図で確かめられます。下の表は、3つの錠前の違いをまとめたものです。'],
        '', ['', ['', 'ピンタンブラー錠', 'ディスクディテイナー錠', 'ディスクタンブラー錠'], [['動く部品', '上下2本のピン', '回る円盤', '板1枚'], ['動く向き', '上下', '鍵の軸のまわり', '上下（両面では上下の両側へ）'], ['内筒を止める部品', 'シアラインをまたぐピン', '外筒の溝に入ったサイドバー', '溝に入った板の端'], ['開く条件', 'ピンの切れ目がシアラインに', '円盤の切り欠きが一列に', '板の両端が内筒の中に']]], '']
    ],
    en: [
      ['How a wafer tumbler lock is built', 'parts',
        ['A wafer tumbler lock is a lock used on lockers, desks, and the like. Each thin wafer has a window in the middle for the key, and it moves only up and down inside the plug. A spring pushes the end of the wafer into a groove in the housing, which stops the plug from turning. A double-sided lock has grooves both above and below.'],
        'One wafer seen from the front. The window is in the middle of the wafer, and the spring beside it pushes the end of the wafer into a groove in the housing', null,
        'The purple dashes in the drawing are the shear lines (the boundaries between the plug and the housing). While a wafer crosses one, the plug cannot turn.'],
      ['Wafers that stick out up or down', 'sides',
        ['In a double-sided lock, some wafers stick out into the upper groove and some into the lower one. In this model they take turns from the front: up, down, up, down, up. That is only how this model is set up; real locks place them in their own ways.'],
        'The lock with no key, seen from the side. Wafers 1, 3, and 5 stick out into the upper groove; wafers 2 and 4, into the lower groove', null, ''],
      ['Why the right key opens it', 'open',
        ['The edge of the blade meets the edge of each window and pulls the wafer into the plug against its spring. With the right key all the way in, both ends of all five wafers fit inside the plug, and no wafer crosses the two shear lines (the boundaries between the plug and the housing, above and below). Each wafer is as long as the plug is wide, so there is only one place where it fits.'],
        'The right key all the way in. Both ends of all five wafers are between the upper and lower shear lines', null, ''],
      ['Why a wrong key is stopped', 'wrong',
        ['A cut that is too low cannot pull the wafer in far enough, and its end stays in the groove on the spring side. A cut that is too high pulls it in too far, and its other end goes into the groove on the other side. Whether the cut is too low or too high, the plug cannot turn. As with a pin pushed up too far in a pin tumbler lock, going too far stops the plug too.'],
        'A key with cut 3 too low. The end of wafer 3 stays in the upper groove, marked with a ×', null, ''],
      ['Telling the lock by its keyway', 'keyway',
        ['If you look into the keyway and see the ends of wafers, it is a wafer tumbler lock. If you see them both above and below, it is a double-sided one. In a pin tumbler lock, you see only the round tips of pins, and only above.'],
        'The keyway seen from the front. The ends of wafers show above and below, deep in the keyway', null, ''],
      ['The reversible key', '',
        ['A key with the same cuts on its upper and lower edges opens either way up. It is called a reversible key. A key cut on one edge per wafer works only one way up: turned over, the wafers rest on uncut edges.'],
        '', ['', ['Key', 'How it is cut', 'Upside down'], [['Reversible key', 'The same cuts on the upper and lower edges', 'Opens'], ['Cut on one edge per wafer', 'Wafers 1, 3, 5 on the lower edge; 2, 4 on the upper edge', 'Does not open']]], ''],
      ['How it differs from a pin tumbler lock', 'pin',
        ['In a pin tumbler lock, the part at each place is split into a driver pin and a key pin, and the break between them must reach the shear line. The wafer of a wafer tumbler lock is a single piece, and both of its ends must fit inside the plug.', 'In both a pin tumbler lock and a wafer tumbler lock, a wrong key leaves a pin or a wafer across the boundary between the plug and the housing (the shear line), and the plug cannot turn.'],
        'One place of a pin tumbler lock, cut across: a spring and a driver pin in the housing, a key pin in the plug; with the right key, the break between the two pins is on the shear line', ['', ['', 'Pin tumbler lock', 'Wafer tumbler lock'], [['Parts at one place', 'A driver pin, a key pin, and a spring', 'One wafer and a spring'], ['What must line up', 'The break between the pins, at the shear line', 'Both ends of the wafer, inside the plug'], ['What stops the plug', 'A pin across the shear line', 'The end of a wafer in a groove']]], ''],
      ['Tension and the pinched wafer', 'pinched',
        ['When a tension wrench applies a turning force (tension) to the plug, the end of a wafer in a groove is pressed against the side of the groove. This is called being pinched, and only one wafer is pinched at a time. Without tension no wafer is pinched, and a wafer lined up by the pick goes back with its spring when the pick lets go.'],
        'Wafer 3 under tension, seen from the front. Its end touches the side of the groove, marked with a red-brown arrow', null,
        'Drawing the end of the wafer pinched against the side of its groove is how this model shows it, inferred in part from sources on pin tumbler locks (taking what is true of pin tumbler locks to be likely true here too).'],
      ['Why there is an order of pinching', 'offsets',
        ['Each wafer moves in its slot in the plug with a little room on both sides.', 'The widths of the wafers and the places of the slots differ slightly, as no part is made perfectly, so with tension one wafer is pressed against the side of its groove in the housing before the others.', 'Cheaper locks leave more room, and a Japanese lock patent makes the room smaller to resist picking.'],
        'Five wafers side by side, seen from the front. Each tilts by a different amount and way; wafer 3, off furthest clockwise, is pinched first', null,
        'The room between a wafer and its slot in the plug and the room between the end of the wafer and the groove in the housing add up to an amount that differs slightly from wafer to wafer. When the plug turns, the wafer with the least room in the turning direction touches first and is pinched. The “offsets” in the drawing show these differences much larger than they are, and in this model turning the other way reverses the order exactly (in a real lock it may not). In a real lock, a wafer may also tilt slightly in its slot (a Japanese utility model says room lets it tilt in the turning direction, and a US patent from 1885 says a spring on one side tilts it), and that may also play a part in the order. The model leaves the tilt out.'],
      ['Why a lined-up wafer sets', 'set',
        ['Move the pinched wafer exactly to the middle, and the plug turns a little, so both ends of the wafer pass the edges of the grooves and rest on the ledge beside each groove (the inner surface of the housing). The spring cannot push the wafer back, and this is called setting the wafer.', 'Then another wafer is pinched, and when all five wafers are set, the plug turns.'],
        'Wafer 3 lined up under tension. Both ends rest on the ledges of the housing, marked in green', null,
        'Sources confirm only that the plug moves a little each time a wafer lines up; resting on the inner surface of the housing is how this model explains it.'],
      ['Pulled in too far, and pushed back', 'overset',
        ['Move the pinched wafer past the middle, and its other end goes into the groove on the other side and is pinched there. This is called being pulled in too far. The wafer is a single piece, so pushing it back from the other edge of the window sets it at the middle. Release the tension, and the springs push back every wafer, whether it was set or pulled in too far.'],
        'Wafer 3 pulled in too far. Its other end is in the lower groove, marked with a ×', null, ''],
      ['False sets are rare', '',
        ['In a pin tumbler lock, when the narrow waist of a pin reaches the shear line, the plug turns a little and the lock feels almost open. This is called a false set.', 'An ordinary wafer is a single piece with no break, and people who pick these locks report that a false set rarely happens. A wafer with small saw teeth (an anti-picking wafer), however, makes a false set more likely.'],
        '', ['', ['', 'Pin tumbler lock', 'Wafer tumbler lock'], [['Parts', 'Two pins (some with a narrow waist)', 'One wafer (some have saw teeth)'], ['False set', 'Can happen', 'Rare with ordinary wafers (from experience); more likely with serrated ones']]], ''],
      ['Anti-picking wafers (serrated wafers)', 'serrated',
        ['Wafers made to resist picking are called anti-picking wafers. One kind, the serrated wafer, has small saw teeth on its ends.', 'Under tension, the teeth catch on the edge of the groove, so the wafer feels set before it reaches the middle (a false set), which makes it hard to really set the wafer.', 'There are also other kinds, such as wafers with dummy grooves (false grooves that catch the tip of a pick) and half wafers (wafers split in two: if picking turns the plug the wrong way, they fall out, and then even the right key does not open the lock).'],
        'The end of an ordinary wafer beside the end of a serrated wafer. On the right, the saw teeth on the side catch on the edge of the groove', null,
        'Anti-picking wafers are not part of the model in “Open with tools.”'],
      ['One at a time with a hook pick (single picking)', 'hook',
        ['Find the pinched wafer, move only that wafer with a hook pick, and set it at the right place. Repeat these steps for all five wafers, and the plug turns. Wafers 1, 3, and 5 line up when moved down, and 2 and 4 when moved up, so turn the tip over or push with the back of the pick. The half diamond is also used to move wafers one at a time.'],
        'Tension applied, with the tip of the hook pick in the window of wafer 3', null, ''],
      ['Raking with a ball, a half diamond, or a diamond', 'rake',
        ['Instead of finding the wafers one by one, put the pick in to the back, press it against the edges of the windows, and draw it out, raking over all the wafers. The ball, the half diamond, and the diamond can all be used for raking.', 'The half diamond has its peak on one side only, so it is turned over to rake the upper edges and then the lower ones. The ball and the diamond are the same above and below, so they need no turning over.'],
        'Tension applied, with the ball pick pressed against the lower edges of the windows and drawn out', null,
        'Raked again and again under light tension, the wafers line up, starting with the pinched one, and many people who pick these locks report that raking often opens them. In this model, one stroke lines up only the pinched wafer.'],
      ['No need to turn a ball or a diamond over', '',
        ['The tip of a ball or a diamond pick is the same above and below, so one pick moves the wafers in the upper groove and those in the lower groove without being turned over. A tip on one side only, like a hook or a half diamond, is used with its tip turned the right way. A double-sided lock needs its wafers moved both up and down, so the shape of the tip matters in a double-sided lock.'],
        '', ['', ['Pick', 'Tip', 'Upper and lower wafers'], [['Hook', 'Bent tip (one side)', 'Turn the tip over, or push with the back'], ['Half diamond', 'Triangle on one side', 'Turn the tip over, or push with the back'], ['Ball', 'Round (the same above and below)', 'Pushes up and down without turning over'], ['Diamond', 'Rhombus (the same above and below)', 'Pushes up and down without turning over']]], ''],
      ['Double ball (snowman)', 'snowman',
        ['A double ball (snowman) pick has two balls in a row at its tip, so it tends to touch two wafers at once, and it is used for raking.', 'In cheap wafer tumbler locks on lockers and desks the wafers are close together, so a ball tip can move several wafers. Like the ball pick, the double ball is the same above and below, so it never needs to be turned over.'],
        'The tip of a double ball (snowman) pick: two balls in a row touch two wafers at once', null, ''],
      ['Snake rake', 'snake',
        ['A snake rake has a tip shaped in large and small waves, and it is used mainly for raking wafer tumbler locks.', 'Its shaft (the long thin body of the pick) is wavy on both sides, so seen from above it looks like an S or a snake. One that is wavy on one side only is called a single-sided rake, and a wave that fits the spacing of the wafers (the pitch) makes the lock easier to open.'],
        'The tip of a snake rake, shaped in large and small waves', null, ''],
      ['L-shaped and double-sided tension wrenches', 'wrenches',
        ['An L-shaped tension wrench (one piece bent into an L) goes into one side of the keyway. In a double-sided wafer tumbler lock, the L-shaped wrench blocks that side, so it gets in the way of moving the wafers on that side with a pick.', 'So a double-sided tension wrench is used: its end splits in two, and two short legs hook on the upper and lower ends of the keyway. On a single-sided lock, an L-shaped wrench can go in on the side with no wafers.'],
        'Above, an L-shaped wrench blocks the lower side of the keyway and gets in the way of moving the wafers on that side with a pick. Below, the short legs of a double-sided tension wrench rest on the upper and lower ends of the keyway entrance', null,
        'The handle goes sideways, at right angles to the keyway (in the front view of “Open with tools,” to the right for clockwise and to the left for counterclockwise).'],
      ['Which side the handle goes out', '',
        ['To turn the plug clockwise, let the handle of the tension wrench stick out to the right and press it down lightly with a finger from above. To turn it counterclockwise, let the handle stick out to the left and press it down.', 'The usual way is the side where the weight of one finger is enough, and some people hold the handle on the other side and push it up instead.'],
        '', ['', ['Turning way', 'Handle', 'Push'], [['Clockwise', 'Out to the right', 'Down from above'], ['Counterclockwise', 'Out to the left', 'Down from above']]],
        'The front view of “Open with tools” also puts the handle on the right or the left to match the turning direction.'],
      ['Which way to turn (to unlock or to lock)', '',
        ['Apply tension in the way you want the plug to turn. To open, that is the unlocking direction, and to lock, the locking direction, so opening a locked lock and locking an open lock turn the plug opposite ways.', 'The unlocking direction is set for each lock, and it changes with the hand of the door and with where the deadbolt (the bolt that goes from the door into the frame and keeps it shut) and the keyway are. “Turning direction” in “Open with tools” chooses the unlocking direction.'],
        '', ['', ['What you want', 'Which way to turn'], [['Open a locked lock', 'The unlocking direction'], ['Lock an open lock', 'The locking direction (the opposite)']]], ''],
      ['Force of the tension and how hard the ball presses', '',
        ['With the ball pick of this model, the result depends on both the force of the tension and how hard the ball presses. Many sources say to apply light tension and raise it little by little, but for wafer locks some sources say moderate to heavy, so they do not agree. That heavy tension leaves the wafer too stiff to move is not from a source but an inference of this model.'],
        '', ['', ['Tension', 'Pressed lightly', 'Pressed firmly'], [['Light', 'The pinched wafer lines up', 'Pulled in too far'], ['Heavy', 'Too stiff to move (inference)', 'Pulled in too far']]], ''],
      ['Counting key differs', 'count',
        ['If even one cut differs, the lock needs another key. This difference is called a key differ. Multiplying the ways to make one place once for each wafer gives the number of key differs: with 5 steps and 5 wafers, this model has 5 × 5 × 5 × 5 × 5 = 3,125.'],
        'How the key differs are counted: five wafers with five steps each, and 5 × 5 × 5 × 5 × 5 = 3,125', null, ''],
      ['Wafers upside down for more key differs', '',
        ['If a wafer can be put in either way up, there are twice as many ways to make each place. Putting wafers in upside down for more key differs is described in a US patent from the 1960s as well. But the reversible key of this model has the same cuts on both edges, so it cannot tell the two ways apart, and the count does not grow.'],
        '', ['', ['Key (wafers can go either way up)', 'Ways for one place', 'With 5 wafers'], [['Cut on one edge per wafer', '2 sides × 5 steps = 10', '100,000'], ['Reversible key', '5 (it cannot tell the sides apart)', '3,125']]], ''],
      ['Key differs in products', '',
        ['The key differs in catalogs are about 100 to 700, far fewer than the 3,125 of this model. The wafers and grooves have some play (tolerance: the small differences in size allowed in making), and a similar key may open a lock, so makers sometimes use only codes that are at least two steps apart. How many to sell is not set by the number of wafers alone; the maker chooses. A cam lock in the table is a lock for lockers and the like: turning the key turns a flat arm at the back (the cam) that holds the door shut.'],
        '', ['', ['Product (catalog)', 'Wafers', 'Key differs'], [['CCL cam lock', '5', '200'], ['CCL cam lock', '6', '700'], ['CompX cam lock', 'Not given', '200'], ['CompX cam lock (reversible key)', 'Not given', '100'], ['Kaba Ilco N54G', '5', '200']]], ''],
      ['The narrowest part and the strength of the key', 'blade',
        ['A reversible key is cut at the same place on its upper and lower edges to the same depth, so at the deepest step it is cut from both sides and gets thin. On a real key, a patent keeps the cuts on the two edges more than 4 mm apart on a key about 8 mm wide (so that the turning force does not break it). Following the example of that patent, this model calls a key risky when what is left is half the blade width or less.'],
        'The deepest step of a reversible key, cut from above and below, leaving a width of 2', null, ''],
      ['The realistic count stops growing', '',
        ['The count without the risky keys is the realistic number of key differs. A reversible key is cut from above and below to the same depth, so cutting height h leaves h + h marks: height 2 leaves 4 marks, half the blade (5.5 marks) or less, so it is risky, while height 3 leaves 6.', 'So with 5 steps (5 wafers), the heights that are not risky are 3, 4, and 5, and there are 3 × 3 × 3 × 3 × 3 = 243, with 3,125 − 243 = 2,882 risky keys. More steps only add risky deep ones, so the count stops growing at 243.'],
        '', ['Reversible key, 5 wafers', ['Steps', 'All', 'Risky', 'Realistic'], [['2', '2⁵ = 32', '0', '2⁵ = 32'], ['3', '3⁵ = 243', '0', '3⁵ = 243'], ['4', '4⁵ = 1,024', '1,024 − 243 = 781', '3⁵ = 243'], ['5', '5⁵ = 3,125', '3,125 − 243 = 2,882', '3⁵ = 243']]], 'With k steps, this model uses the shallow heights 6 − k to 5 (2 to 5, four heights, with 4 steps; with few steps there is no need to cut deep). With 4 steps, of all 4⁵ = 1,024 keys, the 3⁵ = 243 keys with only the heights 3 to 5 are not risky, so 781 are risky. On a real key, how deep each step is cut is set to fit the width of the blade.'],
      ['Names: wafer tumbler and disc tumbler', '',
        ['In Japanese, the lock in this tool is called a disc tumbler lock, but in English it is usually called a wafer tumbler lock. In English, “disc tumbler” often means a different lock with rotating discs (a disc detainer lock). Some locksmith dictionaries still use “disc tumbler” for a flat wafer as well.'],
        '', ['', ['Name', 'What it means'], [['“Disc tumbler lock” in Japanese', 'A lock with wafers that move up and down (this tool)'], ['“Wafer tumbler lock” in English', 'A lock with wafers that move up and down (this tool)'], ['“Disc tumbler lock” in English', 'Often a lock with rotating discs']]], ''],
      ['Crime prevention in Japan', '',
        ['Around 2000, break-ins using lock-picking tools increased in Japan. In 2003, a law (Act No. 65 of 2003) banned possessing special unlocking tools without a legitimate reason such as work. In 2004, the CP mark was decided for building parts that take five minutes or more to break through.'],
        '', ['', ['Year', 'Event'], [['2000', '29,211 break-ins with lock-picking tools across Japan'], ['2003', 'The law on special unlocking tools made public (promulgated)'], ['2004', 'The CP mark for building parts that resist break-ins decided']]], ''],
      ['Compare with other locks', '',
        ['Other tools in this series show how other locks work, with moving diagrams. The table below sums up how the three locks differ.'],
        '', ['', ['', 'Pin tumbler', 'Disc detainer', 'Wafer tumbler'], [['What moves', 'Two pins, up and down', 'Rotating discs', 'One wafer'], ['How it moves', 'Up and down', 'Around the axis of the key', 'Up and down (both ways in a double-sided lock)'], ['What stops the plug', 'A pin across the shear line', 'A sidebar in a groove of the housing', 'The end of a wafer in a groove'], ['What opens it', 'The break between the pins at the shear line', 'The gates of the discs in a line', 'Both ends of every wafer inside the plug']]], '']
    ]
  };
  // The tools of this series, linked from the last card (in a new tab).
  const others = [
    ['https://ipusiron.github.io/pin-tumbler-explorer/', 'Pin Tumbler Explorer', 'Day133'],
    ['https://ipusiron.github.io/disc-detainer-explorer/', 'Disc Detainer Explorer', 'Day134']
  ];
  // The cards are read in four groups: [heading, lead, number of cards].
  const groups = {
    ja: [
      ['作りと鍵で開く理由', '錠前の中の部品と、合う鍵で内筒が回る理由です。', 7],
      ['道具で開ける', '鍵を使わずに、テンションレンチとピックで内筒を回す仕組みです。板の挟まれ方や段差への乗り方には、この模型の考え方や推論（資料にはなく、作りから考えたこと）を含み、カードごとにそう書きます。', 15],
      ['鍵違いと鍵の強さ', '錠前を何通りに作り分けられるかと、リバーシブルの鍵の細い所の話です。', 5],
      ['名前と経緯', '呼び方の違い、防犯の経緯、ほかの錠前との比べ方です。', 3]
    ],
    en: [
      ['How it is built and why the key opens it', 'The parts inside the lock, and why the right key lets the plug turn.', 7],
      ['Open with tools', 'How a tension wrench and a pick can turn the plug without a key. How the wafers get pinched and set includes the ideas and inferences of this model (what no source says, worked out from how the lock is built); each card says which.', 15],
      ['Key differs and the strength of the key', 'How many ways the lock can be made, and the narrow part of a reversible key.', 5],
      ['Names and history', 'The names of the lock, crime prevention in Japan, and how other locks compare.', 3]
    ]
  };
  // The sources the cards rest on, all opened and read.
  const sources = [
    ['https://en.wikipedia.org/wiki/Wafer_tumbler_lock', 'Wikipedia: Wafer tumbler lock'],
    ['https://en.wikipedia.org/wiki/Disc_tumbler_lock', 'Wikipedia: Disc tumbler lock'],
    ['https://lockwiki.com/index.php/Wafer', 'LockWiki: Wafer'],
    ['https://en.wikipedia.org/wiki/Lock_picking', 'Wikipedia: Lock picking'],
    ['https://en.wikibooks.org/wiki/Locksmithing/Techniques', 'Wikibooks: Locksmithing/Techniques'],
    ['https://archive.org/details/visual-guide-to-lockpicking', 'Mark McCloud: Visual Guide to Lock Picking (pp. 26, 30, 48–50)'],
    ['https://www.lysator.liu.se/mit-guide/', 'MIT Guide to Lock Picking'],
    ['https://lockpicking.neocities.org/tools.html', 'lockpicking.neocities.org: Tools (snowman, snake rake)'],
    ['https://www.lockpicking101.com/viewtopic.php?p=143456', 'Lock Picking 101 Forum: picking wafer/disk locks'],
    ['https://www.lockpicking101.com/viewtopic.php?p=157181', 'Lock Picking 101 Forum: wafer locks'],
    ['https://patents.google.com/patent/US332459A/en', 'US332459A: Lock (1885)'],
    ['https://patents.google.com/patent/US3208248A/en', 'US3208248A: Wafer tumbler key system (1965)'],
    ['https://patents.google.com/patent/US5265455A/en', 'US5265455A: Cylinder lock and key set with reversible key (1993)'],
    ['https://patents.google.com/patent/JPH0628616Y2/ja', 'JPH0628616Y2：ディスクタンブラ型シリンダ錠装置（1994）', 'JPH0628616Y2: a disc tumbler cylinder lock with less play (1994, in Japanese)'],
    ['https://s3.amazonaws.com/s3-absupply-net/pdf/schlage/schlage-wafer-locks-keynotes-article.pdf', 'William M. Lynk: Schlage Wafer Locks, Keynotes, January 2011 (PDF)'],
    ['https://www.locksmithledger.com/home/article/10756365/wafer-lock-key-fitting', 'Locksmith Ledger: Wafer Lock Key Fitting'],
    ['https://www.locksmithledger.com/home/article/11499268/cam-and-cabinet-locks-an-overview', 'Locksmith Ledger: Cam and Cabinet Locks: An Overview'],
    ['https://mrlock.com/content/camlock.pdf', 'CCL Security Products: disc tumbler cam locks (PDF)'],
    ['https://compx.com/resources/compxnational_sept2020.pdf', 'CompX National: Stock Locks, 2020 (PDF, pp. 12, 22)'],
    ['https://www.npa.go.jp/hakusyo/h13/h130300.html', '警察庁：平成13年版 警察白書 第3章', 'National Police Agency: White Paper on Police 2001, chapter 3 (in Japanese)'],
    ['https://laws.e-gov.go.jp/law/415AC0000000065', 'e-Gov法令検索：特殊開錠用具の所持の禁止等に関する法律', 'e-Gov Law Search: Act No. 65 of 2003, on special unlocking tools (in Japanese)'],
    ['https://www.npa.go.jp/safetylife/seianki26/theme_b/b_c_1_main.html', '警察庁：防犯性能の高い建物部品', 'National Police Agency: building parts that resist break-ins (in Japanese)'],
    ['', 'IPUSIRON『ハッカーの学校 鍵開けの教科書』データハウス、2016年', 'IPUSIRON: Hacker no Gakko: Kagiake no Kyokasho (a book on lock picking, Data House, 2016, in Japanese)']
  ];

  // Each question: text, three choices, index of the right one, the reason
  // shown after a right answer, the card to read after a wrong one, and an
  // optional hint for a wrong answer that does not give the answer away.
  // The right answers are spread over the three positions, never three in a
  // row at the same one. In Japanese, | marks where a line may break.
  const quizzes = {
    ja: [
      ['板の端が|入って、|内筒を|止めるのは|どこですか。', ['外筒の溝', '鍵の窓', '内筒の|真ん中'], 0,
        '鍵がないとき、ばねに押された板の端が外筒の溝に入り、内筒を止めます。', 1, ''],
      ['鍵山が|高すぎる|鍵を|入れると、|板は|どうなりますか。', ['ばね側の|溝に|残る', 'ちょうど|そろう', '反対側の|溝へ|出る'], 2,
        '引き込みすぎて、板の反対の端が反対側の溝へ出ます。行きすぎても内筒は止まります。', 4, ''],
      ['鍵穴の|奥の|上と|下の|両方に|板の端が|見えたら、|どの|錠前ですか。', ['ピンタンブラー錠', '両面の|ディスク|タンブラー錠', '片面の|ディスク|タンブラー錠'], 1,
        '上と下の両方に板の端が見えれば、両面のディスクタンブラー錠です。', 5, ''],
      ['リバーシブルの鍵を|裏返して|差すと、|どうなりますか。', ['開く', '開かない', '3枚だけ|そろう'], 0,
        '上と下の縁に同じ鍵山があるので、裏返しても同じ高さで板に当たり、開きます。', 6, ''],
      ['ピンタンブラー錠の|上ピンと|下ピンの|組に|当たる|部品は、|どれですか。', ['ばね', '外筒の溝', '1枚の板'], 2,
        'ディスクタンブラー錠では、1か所の部品が1枚の板です。切れ目がなく、板の両端を内筒の中に収めます。', 7, ''],
      ['テンションを|かけずに|板を|そろえてから|ピックを|離すと、|板は|どうなりますか。', ['ばねで|元に|戻る', 'そろった|位置で|段差に|乗る', '引き込み|すぎになる'], 0,
        'テンションがないと、どの板も挟まれず、外筒の内面に乗ることもありません。ピックを離すと、ばねで元に戻ります。', 8, ''],
      ['挟まれる|順が|生まれる|理由は、|どれですか。', ['ばねの|強さの|違い', '加工の|わずかな|ばらつき', '鍵の形'], 1,
        '板は内筒の溝の中ですき間をもって動き、加工のわずかなばらつきで、どれか1枚が先に挟まれます。', 9, ''],
      ['1番の板（上の溝へ|出る板）は、|ピックで|上と|下の|どちらへ|動かすと|そろいますか。', ['上', '下', 'どちらでも|よい'], 1,
        '上の溝へ出る板は、下へ動かすと真ん中へ向かいます。2・4番は反対に、上へ動かします。', 14, ''],
      ['そろった|板が、|ばねに|押されても|戻らないのは|なぜですか。', ['ばねが|弱くなるから', '鍵穴が|ふさがるから', '板の|両端が|外筒の|内面に|乗るから'], 2,
        '内筒がわずかに回り、板の両端が溝の縁を越えて外筒の内面に乗るからです（この模型の考え方）。', 10, ''],
      ['挟まれた|板を|真ん中より|先へ|動かすと、|どうなりますか。', ['反対の端が|反対側の|溝で|挟まれる', 'そろって|段差に|乗る', '内筒が|回る'], 0,
        '引き込みすぎて、板の反対の端が反対側の溝へ出て、反対側の溝で挟まれます。窓の反対の縁から押し戻すと、真ん中で段差に乗ります。', 11, ''],
      ['テンションを|抜くと、|段差に|乗った|板は|どうなりますか。', ['段差に|乗ったまま', 'ばねで|元に|戻る', '引き込み|すぎになる'], 1,
        '板を外筒の内面に乗せていたのは、テンションで少し回った内筒です。テンションを抜くと、段差に乗った板もばねで元に戻ります。', 11, ''],
      ['ディスクタンブラー錠の|ふつうの板で|フォールスセットが|起きにくいと|されるのは|なぜですか。', ['ばねが|弱いから', '板が|1枚もので|切れ目が|ないから', '板が|5枚だから'], 1,
        'フォールスセットは、ピンのくびれがシアラインに来て起きます。ふつうの板は1枚もので切れ目がないので、起きにくいとされます。ギザギザのある板では起きやすくなります。', 12, ''],
      ['板の端に|細かい|ギザギザが|あると、|ピッキングの|とき|何が|起きやすく|なりますか。', ['鍵が|入らなくなる', '板が|2枚に|分かれる', '段差に|乗ったように|感じるのに、|まだ|そろって|いない'], 2,
        'ギザギザが溝の縁に引っかかり、まだ真ん中に来ていないのに段差に乗ったように感じます。段差に乗ったように感じるのに、まだそろっていないことを、フォールスセットと呼びます。', 13, ''],
      ['ボールピックが|裏返さずに|上の板も|下の板も|動かせるのは|なぜですか。', ['先が|上下に|対称だから', '先が|太いから', '柄が|長いから'], 0,
        'ボールの先は上下に同じ形なので、上へも下へも押せます。', 16, ''],
      ['先が|大小の|波形に|なっている|ピックは|どれですか。', ['ハーフ|ダイヤモンド', 'レークピック（スネーク|ピック）', 'フックピック'], 1,
        '先が大小の波形になったピックは、レークピック（スネークピック）です。主にディスクタンブラー錠のレーキングに使います。', 18, ''],
      ['両面ディスク|タンブラー錠で、|ピン|テンション（先が|L字の|テンション|レンチ）を|使わないのは|なぜですか。', ['柄が|短いから', '鍵穴の|片側を|ふさいで、|板を|ピックで|動かすのを|邪魔するから', '鍵穴に|入らないから'], 1,
        'ピンテンションは鍵穴の片側をふさぐので、ふさいだ側の板をピックで動かすのを邪魔します。ダブルサイドテンションは、短い脚を鍵穴の上と下の端にかけます。', 19, ''],
      ['内筒を|時計回りに|回したいとき、|テンションレンチの|持ち手は|どちらに|出して、|どう|押しますか。', ['右に|出して、|上から|押し下げる', '左に|出して、|下から|押し上げる', '真ん中で|奥へ|押し込む'], 0,
        '時計回りなら持ち手を右に出し、指1本の重さくらいで上から押し下げます。反時計回りなら左に出します。', 20, ''],
      ['閉まった|錠前を|開けるときと、|開いた|錠前を|閉めるときでは、|内筒を|回す向きは|どうなりますか。', ['同じ向き', '逆の向き', 'どちらも|いつも|時計回り'], 1,
        '開けるときは解錠方向、閉めるときは施錠方向に回すので、向きが逆になります。解錠方向は錠前ごとに決まっています。', 21, ''],
      ['この模型で、|テンションを|強くして|ボールを|弱く|押し当てると、|挟まれた|板は|どうなりますか。', ['そろって|段差に|乗る', '引き込み|すぎる', '固くて|動かない'], 2,
        'この模型では、テンションが強いと、弱く押し当てたかきでは挟まれた板が動きません。資料ではなく、この模型の推論です。', 22, ''],
      ['1か所5段で|板が|5枚なら、|鍵違い数は|何通りですか。', ['25通り', '125通り', '3,125通り'], 2,
        '5×5×5×5×5＝3,125通りです。', 23, '板が2枚なら、5×5＝25通りです。'],
      ['板を|上下|どちらの|向きにも|入れられ、|片側ずつ|刻んだ鍵を|使うと、|1か所の|選び方は|何通りですか（5段）。', ['5通り', '10通り', '25通り'], 1,
        '出る側の2通り×5段で10通りです。5枚なら100,000通りになります。', 24, ''],
      ['リバーシブルの鍵の|いちばん深い|段が|細くなるのは|なぜですか。', ['材質が|柔らかいから', '鍵が|短いから', '上下の|同じ位置を|同じ深さで|刻むから'], 2,
        '上下の縁の同じ位置を同じ深さで刻むので、両側から削られて細くなります。', 26, ''],
      ['この模型で、|リバーシブルの鍵（5枚）を|4段から|5段にすると、|現実的な|鍵違い数は|どうなりますか。', ['増える', '変わらない', '0になる'], 1,
        '増えるのは危険な深い段だけなので、現実的な数は243通りのままです。', 27, ''],
      ['カタログにある|鍵違いの数は、|模型の|3,125通りと|比べて|どうですか。', ['ずっと|少ない', 'ほぼ|同じ', 'ずっと|多い'], 0,
        'カタログの数は100〜700通りほどで、模型の3,125通りよりずっと少なくなっています。', 25, ''],
      ['英語の|disc tumblerが|指すことの|多い|錠は、|どれですか。', ['板が|上下に|動く錠', 'ピンタンブラー錠', '回る|円盤を|使う錠'], 2,
        '英語のdisc tumblerは、回る円盤を使う錠を指すことが多い語です。板が上下に動く錠は、英語ではwafer tumblerと呼びます。', 28, ''],
      ['2003年に|できた|法律が|禁じたのは、|どれですか。', ['正当な|理由の|ない|特殊開錠用具の|所持', '錠前の|販売', '鍵の|複製'], 0,
        '特殊開錠用具の所持の禁止等に関する法律は、業務などの正当な理由のない特殊開錠用具の所持を禁じています。', 29, '']
    ],
    en: [
      ['Where does the end of a wafer go to stop the plug?', ['A groove in the housing', 'The window of the key', 'The middle of the plug'], 0,
        'With no key, the spring pushes the end of each wafer into a groove in the housing, and the end of the wafer stops the plug.', 1, ''],
      ['If a cut is too high, what happens to the wafer?', ['It stays in the groove on the spring side', 'It lines up exactly', 'It goes into the groove on the other side'], 2,
        'It is pulled in too far, and its other end goes into the groove on the other side. Going too far stops the plug too.', 4, ''],
      ['If you see the ends of wafers both above and below in the keyway, what lock is it?', ['A pin tumbler lock', 'A double-sided wafer tumbler lock', 'A single-sided wafer tumbler lock'], 1,
        'Ends of wafers both above and below mean a double-sided wafer tumbler lock.', 5, ''],
      ['What happens when a reversible key goes in upside down?', ['It opens', 'It does not open', 'Only three wafers line up'], 0,
        'It has the same cuts on both edges, so the wafers meet the same heights either way up, and it opens.', 6, ''],
      ['Which part takes the place of the pair of pins in a pin tumbler lock?', ['The spring', 'The groove in the housing', 'One wafer'], 2,
        'In a wafer tumbler lock, the part at each place is one wafer. The wafer has no break, and both of its ends must fit inside the plug.', 7, ''],
      ['With no tension, a wafer is lined up and then the pick lets go. What happens to the wafer?', ['Its spring pushes it back', 'It is set where it was lined up', 'It is pulled in too far'], 0,
        'Without tension, no wafer is pinched and none rests on the housing. When the pick lets go, the spring pushes the wafer back.', 8, ''],
      ['Why is there an order in which the wafers get pinched?', ['The springs differ in strength', 'Slight differences in making', 'The shape of the key'], 1,
        'Each wafer has a little room in its slot, and small differences in making let one wafer be pinched before the others.', 9, ''],
      ['Wafer 1 sticks out into the upper groove. Which way does the pick move it to line it up?', ['Up', 'Down', 'Either way'], 1,
        'A wafer in the upper groove moves toward the middle when moved down. Wafers 2 and 4 are moved up instead.', 14, ''],
      ['Why does a lined-up wafer not go back when its spring pushes it?', ['The spring gets weaker', 'The keyway is blocked', 'Both ends rest on the inner surface of the housing'], 2,
        'The plug turns a little, and both ends pass the edges of the grooves and rest on the inner surface of the housing (how this model explains it).', 10, ''],
      ['What happens if a pinched wafer is moved past the middle?', ['Its other end is pinched in the other groove', 'It is lined up and set', 'The plug turns'], 0,
        'It is pulled in too far: its other end goes into the groove on the other side and is pinched there. Pushed back from the other edge of the window, it is set at the middle.', 11, ''],
      ['When the tension is released, what happens to the wafers that were set?', ['They remain set', 'The springs push them back', 'They are pulled in too far'], 1,
        'What held them on the housing was the plug, turned a little by the tension. Released, the springs push them back too.', 11, ''],
      ['Why is a false set said to be rare with the ordinary wafers of a wafer tumbler lock?', ['The springs are weak', 'Each wafer is a single piece with no break', 'There are five wafers'], 1,
        'A false set happens when the waist of a pin reaches the shear line. An ordinary wafer is a single piece with no break, so it is said to be rare. With serrated wafers it is more likely.', 12, ''],
      ['If a wafer has small saw teeth on its ends, what is more likely to happen when it is picked?', ['The key no longer goes in', 'The wafer splits in two', 'It feels set but is not lined up yet'], 2,
        'The teeth catch on the edge of the groove, so the wafer feels set before it reaches the middle. Feeling set while not lined up yet is called a false set.', 13, ''],
      ['Why can a ball pick move the upper and lower wafers without being turned over?', ['Its tip is the same above and below', 'Its tip is thick', 'Its handle is long'], 0,
        'The ball is the same shape above and below, so it can push both up and down.', 16, ''],
      ['Which pick has a tip shaped in large and small waves?', ['The half diamond', 'The snake rake', 'The hook pick'], 1,
        'The pick with a tip in large and small waves is the snake rake. It is used mainly for raking wafer tumbler locks.', 18, ''],
      ['Why is an L-shaped tension wrench not used on a double-sided wafer tumbler lock?', ['Its handle is short', 'It blocks one side of the keyway and gets in the way of the pick', 'It does not fit in the keyway'], 1,
        'An L-shaped wrench blocks one side of the keyway, so it gets in the way of moving the wafers on that side with a pick. A double-sided tension wrench rests its short legs on the upper and lower ends of the keyway.', 19, ''],
      ['To turn the plug clockwise, which side does the handle of the tension wrench go out, and how is it pushed?', ['Out to the right, pressed down from above', 'Out to the left, pushed up from below', 'In the middle, pushed in deeper'], 0,
        'For clockwise, the handle goes out to the right and is pressed down from above with about the weight of one finger. For counterclockwise, it goes out to the left.', 20, ''],
      ['How do the turning ways compare when you open a locked lock and when you lock an open lock?', ['The same way', 'Opposite ways', 'Always clockwise for both'], 1,
        'Opening turns the plug in the unlocking direction and locking in the locking direction, so the ways are opposite. The unlocking direction is set for each lock.', 21, ''],
      ['In this model, with heavy tension and the ball pressed lightly, what happens to the pinched wafer?', ['It lines up and is set', 'It is pulled in too far', 'It is too stiff to move'], 2,
        'In this model, under heavy tension a light stroke does not move the pinched wafer. This is an inference of the model, not from a source.', 22, ''],
      ['With 5 steps at each place and 5 wafers, how many key differs are there?', ['25', '125', '3,125'], 2,
        '5 × 5 × 5 × 5 × 5 = 3,125.', 23, 'With two wafers, there would be 5 × 5 = 25.'],
      ['If wafers can go in either way up and the key is cut on one edge per wafer, how many ways are there for one place (5 steps)?', ['5', '10', '25'], 1,
        '2 sides × 5 steps = 10. With 5 wafers, that makes 100,000.', 24, ''],
      ['Why is the deepest step of a reversible key thin?', ['The metal is soft', 'The key is short', 'Both edges are cut at the same place to the same depth'], 2,
        'Both edges are cut at the same place to the same depth, so it is cut from both sides and gets thin.', 26, ''],
      ['In this model, if a reversible key (5 wafers) goes from 4 steps to 5, what happens to the realistic count?', ['It grows', 'It stays the same', 'It becomes 0'], 1,
        'More steps only add risky deep ones, so the realistic count stays at 243.', 27, ''],
      ['How do the key differs in catalogs compare with the 3,125 of this model?', ['Far fewer', 'About the same', 'Far more'], 0,
        'Catalogs list about 100 to 700, far fewer than the 3,125 of this model.', 25, ''],
      ['Which lock does “disc tumbler” often mean in English?', ['A lock with wafers that move up and down', 'A pin tumbler lock', 'A lock with rotating discs'], 2,
        '“Disc tumbler” often means a lock with rotating discs. A lock with wafers that move up and down is called a wafer tumbler lock in English.', 28, ''],
      ['What did the law made in Japan in 2003 ban?', ['Possessing special unlocking tools without a legitimate reason', 'Selling locks', 'Copying keys'], 0,
        'The law bans possessing special unlocking tools without a legitimate reason such as work.', 29, '']
    ]
  };
  // The questions are read in four groups: [heading, number of questions].
  const quizGroups = {
    ja: [['作りと鍵で開く理由', 5], ['道具とレンチ', 14], ['鍵違いと鍵の強さ', 5], ['名前と経緯', 2]],
    en: [['How it is built and why the key opens it', 5], ['Tools and wrenches', 14], ['Key differs and the strength of the key', 5], ['Names and history', 2]]
  };

  function quiz(lang) {
    return quizzes[lang === 'en' ? 'en' : 'ja'].map(function (question) {
      return { correct: question[2], card: pad(question[4]) };
    });
  }
  // In Japanese, | marks where a line may break.
  function breakable(value) { return value.split('|').map(escape).join('<wbr>'); }

  // The "Quiz" tab: the questions in their groups, then the score.
  function quizPage(lang) {
    const language = lang === 'en' ? 'en' : 'ja';
    const en = language === 'en';
    const items = quizzes[language].map(function (question, i) {
      const number = pad(question[4]);
      const wrong = (en ? 'Not quite. ' : 'ちがいます。') + question[5] +
        (en ? (question[5] ? ' ' : '') + 'Read card ' + number + ', then choose again.' : 'カード' + number + 'を読んで、もう一度選んでください。');
      return '<fieldset class="quiz-item" id="quiz-q-' + i + '" tabindex="-1">' +
        '<legend>' + (en ? 'Q' + (i + 1) + '. ' : '問' + (i + 1) + '　') + breakable(question[0]) + '</legend>' +
        '<div class="quiz-options">' + question[1].map(function (choice, j) {
          return '<button type="button" class="quiz-option" id="quiz-opt-' + i + '-' + j + '" aria-pressed="false">' +
            '<span class="quiz-mark" id="quiz-mark-' + i + '-' + j + '" aria-hidden="true"></span>' +
            '<span class="quiz-choice">' + breakable(choice) + '</span><span class="sr-only" id="quiz-note-' + i + '-' + j + '"></span></button>';
        }).join('') + '</div>' +
        // Both messages are always laid out in the same place, so the box is
        // as tall as the longest one and nothing below moves after an answer.
        '<div class="quiz-result">' +
        '<p class="quiz-wait">' + (en ? 'The result appears here after you choose.' : '答えを選ぶと、ここに結果が出ます。') + '</p>' +
        '<p class="quiz-right"><b>' + (en ? 'Correct. ' : '正解です。') + '</b>' + pieces(question[3]).map(escape).join(en ? ' <br>' : '<br>') + '</p>' +
        '<p class="quiz-wrong"><span>' + escape(wrong) + '</span> ' +
        '<a class="quiz-review" id="quiz-review-' + i + '" href="#theory-' + number + '">' + (en ? 'Read card ' + number : 'カード' + number + 'を読む') + '</a></p>' +
        '</div>' +
        '<p class="quiz-feedback sr-only" id="quiz-feedback-' + i + '" role="status" aria-live="polite" aria-atomic="true"></p>' +
        '</fieldset>';
    });
    let first = 0;
    const groupHTML = quizGroups[language].map(function (group, i) {
      const part = items.slice(first, first + group[1]).join('');
      first += group[1];
      return '<section class="theory-group" aria-labelledby="quiz-group-' + (i + 1) + '">' +
        '<h2 id="quiz-group-' + (i + 1) + '">' + escape(group[0]) + '</h2>' +
        '<div class="card quiz">' + part + '</div></section>';
    }).join('');
    const total = quizzes[language].length;
    return '<p class="guide" id="quiz-title" tabindex="-1">' + (en ? 'These ' + total + ' questions check what the cards in “Learn” explain. Choose one of the three answers. If you get one wrong, you can choose again as many times as you like.' : '「座学」のカードの内容を、' + total + '問で確かめます。3つの中から1つ選んでください。まちがえても、何度でも選び直せます。') + '</p>' +
      groupHTML +
      '<div class="card quiz-end"><p id="quiz-score" role="status"></p><button type="button" id="quiz-reset">' + (en ? 'Start the questions over' : '最初からやり直す') + '</button></div>';
  }

  function table(data, en) {
    const head = data[1], rows = data[2];
    return '<div class="table-wrap"><table class="card-table">' + (data[0] ? '<caption>' + escape(data[0]) + '</caption>' : '') +
      '<thead><tr>' + head.map(function (cell) { return '<th scope="col">' + escape(cell) + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody>' + rows.map(function (row) {
        return '<tr>' + row.map(function (cell, k) { return k ? '<td>' + escape(cell) + '</td>' : '<th scope="row">' + escape(cell) + '</th>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // The "Learn" tab: the cards in their groups, then this model and the sources.
  function learning(lang) {
    const language = lang === 'en' ? 'en' : 'ja';
    const en = language === 'en';
    const cardLink = function (number) {
      return '<a href="#theory-' + number + '">' + (en ? 'card ' : 'カード') + number + '</a>';
    };
    const last = cards[language].length - 1;
    const cardHTML = cards[language].map(function (card, i) {
      const number = pad(i + 1);
      return '<article class="card theory-card" id="theory-' + number + '" tabindex="-1">' +
        '<h3><span class="kicker">' + number + '</span> ' + breakable(card[0]) + '</h3>' +
        '<a class="quiz-back" id="theory-back-' + number + '" href="#panel-quiz" hidden></a>' +
        (card[1] ? '<svg class="theory-svg" data-example="' + card[1] + '" role="img" aria-label="' + escape(card[3]) + '"></svg>' : '') +
        card[2].reduce(function (all, paragraph) { return all.concat(pieces(paragraph)); }, []).map(function (paragraph) {
          // A link keeps the brackets right next to it on its line.
          return '<p>' + escape(paragraph).replace(/([（(]?)\{(\d\d)\}([）)]?)/g, function (_, open, n, close) {
            return '<span class="nowrap">' + open + cardLink(n) + close + '</span>';
          }) + '</p>';
        }).join('') +
        (card[4] ? table(card[4], en) : '') +
        (card[5] ? '<p class="small">' + escape(card[5]) + '</p>' : '') +
        (i === last ? '<ul class="other-tools">' + others.map(function (tool) {
          return '<li><a href="' + tool[0] + '" target="_blank" rel="noopener">' + escape(tool[1]) + '</a>' + (en ? ' (' + tool[2] + ')' : '（' + tool[2] + '）') + '</li>';
        }).join('') + '</ul>' : '') +
        '</article>';
    });
    let first = 0;
    const groupHTML = groups[language].map(function (group, i) {
      const part = cardHTML.slice(first, first + group[2]).join('');
      first += group[2];
      return '<section class="theory-group" aria-labelledby="theory-group-' + (i + 1) + '">' +
        '<h2 id="theory-group-' + (i + 1) + '">' + escape(group[0]) + '</h2>' +
        '<p class="small">' + escape(group[1]) + '</p>' +
        '<div class="cards-grid">' + part + '</div></section>';
    }).join('');
    const total = quizzes[language].length;
    return '<p class="guide">' + (en ? 'Short texts and drawings explain how the lock works. Check what you have read with the <a class="quiz-jump" href="#panel-quiz">' + total + ' questions in “Quiz”</a>.' : '図と短い文で、錠前の仕組みを説明します。読んだことは、<a class="quiz-jump" href="#panel-quiz">「確認問題」の' + total + '問</a>で確かめられます。') + '</p>' +
      groupHTML +
      '<section class="card" aria-labelledby="sources-title"><h2 id="sources-title">' + (en ? 'This model and sources' : 'この模型と参考資料') + '</h2>' +
      '<p>' + (en ? 'This model is a fictional lock with five wafers. Its dimensions are teaching values, not those of any real product. The drawings were made for this tool.' : 'この模型は、5枚の板を持つ架空の錠前です。寸法は教材上の値で、実在の製品のものではありません。図は、この教材のために描いたものです。') + '</p>' +
      '<p class="small">' + (en ? 'The cards keep apart the rules of this model, what the sources say, and what is inferred. Few sources describe how a wafer tumbler lock opens with tools, so the cards on tools include what is inferred from sources on pin tumbler locks.' : 'カードでは、この模型の決まり、資料で確かめたこと、推論を分けて書いています。ディスクタンブラー錠が道具で開く仕組みを書いた資料は少ないので、道具のカードには、ピンタンブラー錠の資料からの類推を含みます。') + '</p>' +
      '<div class="reference-links">' + sources.map(function (source) {
        // A book has no page to link to: its name only.
        if (!source[0]) return '<span class="reference-book">' + escape(en && source[2] ? source[2] : source[1]) + '</span>';
        return '<a href="' + source[0] + '" target="_blank" rel="noopener noreferrer">' + escape(en && source[2] ? source[2] : source[1]) + '</a>';
      }).join('') + '</div></section>';
  }

  // Each help section is a heading with paragraphs (strings) and lists (arrays).
  function help(lang) {
    const en = lang === 'en';
    const sections = en ? [
      ['Words',
        [
          'Shear line: the boundary between the plug and the housing (purple dashes, one above and one below). While a wafer crosses it, the plug cannot turn',
          'Step: how high a cut is, from 1 to 5 in this model',
          'Tension: a force that turns the plug a little, applied with a tension wrench',
          'Pinched: with tension, the end of a wafer pressed against the side of its groove. Only one wafer is pinched at a time',
          'Set: a pinched wafer moved to the middle; the plug turns a little, and its ends rest on the ledges of the housing beside the grooves (its inner surface), so the spring cannot push it back',
          'Pulled in too far: a pinched wafer moved past the middle; its other end goes into the other groove and is pinched there',
          'Plug: the inner cylinder that turns with the key. Housing: the outer cylinder that does not move',
          'Cut: a step on an edge of the key that a wafer rests on',
          'Window: the hole in a wafer that the key goes through',
          'Keyway: the slot in the face of the lock that the key goes into. Looking in, you see the ends of the wafers; ones further back look darker. A key in the lock is drawn as its cross-section in pale gold. The orange wafers seen at the top of the keyway are the ones pushed down; what shows is the upper edge of their windows',
          'Key cut on one edge per wafer: the cuts for wafers 1, 3, and 5 are only on the lower edge, and those for 2 and 4 only on the upper edge. It works only one way up',
          'Reversible key: the same five cuts on both the upper and the lower edge. It works either way up',
          'Key differ: the difference between locks that open only with different keys, because the cuts are in a different order. How many one design of lock can be built with is the number of key differs',
          'The picture in “Count key differs”: the blue and orange wafers stick out into the upper and the lower groove; the ticks beside them are the heights the window can have (the steps); a pale wafer is a way that is not counted']],
      ['What this tool shows',
        'A wafer tumbler lock (in Japanese, a “disc tumbler” lock) is a lock used on lockers, desks, and the like. With moving diagrams, you can see why it opens with the right key.',
        ['Open with a key: put a key in and turn the plug',
          'Open with tools: apply tension with a tension wrench, line up the wafers with one of four picks, and turn the plug. The hook lines them up one at a time, the ball pick and the diamond rake them, and the half diamond does both',
          'Compare keys: change one wafer of the lock (upside down, or another step) and see whether the original key still opens it',
          'Count key differs: change how the lock and the key are made, and count the key differs',
          'Learn: ' + cards.en.length + ' cards with drawings and tables, on how the lock is built, opening it with tools, key differs, and names and history',
          'Quiz: ' + quizzes.en.length + ' questions on the cards. After a wrong answer, “Read card” opens the card that has the answer, and the button on the card brings you back to the question']],
      ['Moving the key and the tools',
        ['Key: drag the key in the diagram left or right. The “Insert key” button moves it too',
          'Plug: when the key is all the way in and all five wafers are lined up, “Turn the plug” turns it. Press “Turn back” before pulling the key out',
          'Numbered circles: the diagram switches to that wafer seen from the front',
          'Side and Front: the switch above the diagram chooses the view',
          'Front view shows: the switch above the diagram chooses what the front view shows, the chosen wafer or the keyway (the face of the lock, with the ends of the wafers seen through the keyway)',
          'Kind of key and which way up: under “Kind of key and which way up,” choose a reversible key (the one at first) or a key cut on one edge per wafer, and switch on “Insert it upside down” to turn the key over. The key goes back outside the lock',
          'Open with tools: switch on “Apply tension,” then select a numbered circle to put the tip of the pick into the window of that wafer. Drag the pick up or down to move the wafer (wafers 1, 3, and 5 line up when moved down, 2 and 4 when moved up). When all five are set, “Turn the plug” turns it. “Start over” takes the pick out and the tension off, and points the tip down again',
          'Tip: Up | Down (by the pick): turns the tip of the hook up or down (down at first). Moved the way the tip points, the tip pushes the edge of the window; moved the other way, the back of the pick pushes the other edge. The wafer moves the same either way',
          'Tool: the switch above the diagram chooses one of four picks. The hook moves one wafer at a time; the ball pick and the diamond (Diamond) rake. The half diamond (Half diamond) does both: select a numbered circle and it moves one wafer as the hook does; drag it in from outside the lock and draw it out, and it rakes as the ball pick does. Its peak is a triangle on one side, so it has “Tip: Up | Down”, and it rakes only the edges on the side of its peak (turn the tip over for the other edges). The force of the tension chosen with the ball pick works for it as well. The diamond is a rhombus the same above and below, so it has no tip to turn. Where the rest of this help says hook, it also holds for the half diamond moving one wafer; where it says ball pick, it also holds for the diamond and for the half diamond raking (though the half diamond rakes only the edges on the side of its peak). The wafers that are set remain as they are; the pick is taken out of the lock',
          'Ball pick: it starts outside the lock. Drag it in (to the right) to the back; going in, it does not press, so no wafer moves. Then press it up or down and draw it toward you (to the left) to rake the wafers. Pressed up, it pushes the upper edges of the windows up (wafers 2 and 4 move toward the middle); pressed down, the lower edges down (1, 3, and 5). One stroke lines up only the pinched wafer; if the pinched wafer is one that the other edges move, nothing happens. Let go and the pick stops where it is; to rake again, put it in to the back again. Drawn out all the way, it is outside the lock. The ball is the same above and below, so there is no switch for the tip',
          'How hard the ball presses: pushed a little up or down (from 1 step) before it is drawn out, it presses lightly; pushed a lot (from 3 steps), firmly. A step is how far it must go to press at all (at least 10 pixels). The upright “How hard” meter by the pick shows it: it grows from the middle the way the ball is pressed, and past the red-brown line it is firm, in red-brown. On narrow screens, the same scale also shows small by the pick while it is pressed and drawn out. The speed of the drag does not count. Where light turns firm is a teaching value',
          'Tension (ball pick): once tension is applied, “Light | Heavy” by the wrench chooses its force. Light tension with the ball pressed lightly lines up the pinched wafer. Pressed firmly, the ball pulls the pinched wafer in too far, whatever the tension. Heavy tension with the ball pressed lightly leaves the pinched wafer too stiff to move (an inference of this model, not from a source). A wafer pulled in too far is set at the middle when the other edges are raked. The force of the tension matters only for the ball pick, so the hook has no such switch',
          'Show wrench (at the upper right of the front view, only while tension is applied): switched off, the legs and the handle of the wrench are left out of the front view, so the wafer and the plug are easier to see. The side view keeps the wrench. On at first, and not saved. Select it, or press Space or Enter, to switch it.',
          'Hook pick, step by step: Select a numbered circle and the tip of the pick goes into the window of that wafer. Drag the pick up or down: it pushes an edge of the window and moves the wafer. Wafers 1, 3, and 5 line up when moved down, and 2 and 4 when moved up. “Tip: Up | Down” by the pick turns the tip up or down. Moved the way the tip points, the tip pushes the edge of the window; moved the other way, the back of the pick does. Let go and the pick stops pushing. With a keyboard, select a numbered circle and press the up and down arrow keys.',
          'Ball pick, step by step: The ball pick starts outside the lock. Drag it in (to the right) to the back. It does not press while it goes in, so no wafer moves. Then press it up (or down) and draw it toward you (to the left): the ball rakes the upper (or lower) edges of the windows. Pressed a little, it rakes lightly; pressed a lot, firmly. The “How hard” meter by the pick grows from the middle the way the ball is pressed (up or down); past the red-brown line is firm. Raking up moves wafers 2 and 4 toward the middle; raking down moves 1, 3, and 5. Let go and the pick stops where it is. To rake again, put it in to the back again. With a keyboard, select the pick and press the up or down arrow key to rake once lightly, or hold Shift as well to rake once firmly (putting it in, pressing, and drawing it out, all at once).',
          'Hint: the switch marks the wafer pinched now. It is off at first',
          'Order of pinching: the turning direction (clockwise or counterclockwise) and the variation of the lock (Example 1 or 2) change the order in which the wafers get pinched',
          'Compare keys: choose the kind of key and the wafer to change, then press “Put it in upside down,” “Lower the step,” or “Raise the step”',
          'Count key differs: choose with the buttons for the lock, the side the wafers stick out, and the kind of key, and with the boxes for steps and wafers',
          'Help: press × or the dimmed page around it to close']],
      ['Colors',
        ['Blue: a wafer that sticks out upward (1, 3, and 5)',
          'Orange: a wafer that sticks out downward (2 and 4)',
          'Gold: key (dark edge = the edge that touches the wafer; pale edge = the edge that does not touch that wafer)',
          'Gray hatching: the grooves in the housing (above and below)',
          'Purple dashes: shear lines (the boundary between the plug and the housing, one above and one below)',
          'Gray spring: the spring that pushes a wafer (drawn only in the front view)',
          'Green circle: a wafer that fits inside the plug',
          'Red-brown ×: a wafer stopping the plug (with the tools, a wafer pulled in too far)',
          'Gray rod: the pick (the hook has a bent tip; the half diamond, a triangle on one side; the ball (round); the diamond, a rhombus). In the front view the ball stays round, and the half diamond and the diamond are seen edge on, as thin upright bars. A small triangle on the shaft shows which way the ball presses (red-brown when pressed firmly); The upright “How hard” meter by the pick shows how hard. Magenta: the tension wrench (a double-sided tension wrench, its end split in two). Its handle goes sideways, at right angles to the keyway. In the front view the two legs meet in one point outside the keyway, like “>” (“<” for counterclockwise), and the handle goes from that point to the right for clockwise or to the left for counterclockwise; it is drawn solid, and “Show wrench” hides it. In the side view the handle comes toward you, so only a round mark at the joint shows it. Its two short legs rest on the upper and lower ends of the keyway and do not reach the wafers. An L-shaped tension wrench blocks one side of the keyway, which gets in the way of moving the wafers on that side of a double-sided wafer lock, so the double-sided one is used',
          'Red-brown arrow: the wafer pinched now (with the hint); it points the way that wafer lines up']],
      ['More about each tab',
        ['Open with a key: If you look into the keyway and see the ends of wafers, it is a wafer tumbler lock. If you see them both above and below, it is a double-sided one. The orange wafers (2 and 4) are pushed down, so the upper edge of their windows shows at the top of the keyway. The blue wafers (1, 3, and 5) are pushed up, so the lower edge of their windows shows at the bottom. In a pin tumbler lock, you see only the round tips of pins, and only above.',
          'Open with a key: A reversible key has the same five cuts on both edges, so it opens just the same upside down. A key cut on one edge per wafer has the cuts for wafers 1, 3, and 5 only on its lower edge and those for 2 and 4 only on its upper edge. Upside down, the wafers rest on the uncut edges. Changing the kind or the way up moves the key back outside the lock. How the two kinds differ on a lock with one wafer upside down is shown in “Compare keys,” and how many kinds of lock can be made, in “Count key differs.”',
          'Open with a key: Select a numbered circle in the diagram to switch to a view of that wafer from the front (the side where the key goes in). When you press “Turn the plug,” the view shows the wafer you chose last (wafer 3 at first). In this model, wafers that stick out upward (1, 3, 5) and downward (2, 4) take turns.',
          'Count key differs: These numbers are counted with the rules of this model (a simple double-sided lock whose wafers read the edges of the blade). They are not figures from any product. How many key differs a real product has depends on how its maker sets it up.',
          'Count key differs: For the kind of key and the steps chosen above, this shows how much of the blade is left where the deepest step is cut. With k steps, the heights used here are the shallow ones, 6 − k to 5 (with few steps there is no need to cut deep: 1 to 5 for 5 steps, 3 to 5 for 3 steps). From this width, it also counts the realistic key differs: those that are not at risk of breaking.',
          'Count key differs: A reversible key is cut at the same place on its upper and lower edges to the same depth, so at the deepest step it is cut from both sides and gets thin. As a real example, a patent for a reversible key of a wafer tumbler lock (the patent calls it a plate tumbler lock; US5265455A) keeps the cuts on the upper and lower edges more than 4 mm apart on a key about 8 mm wide (so that the turning force does not break it).',
          'Count key differs: If the deepest step has height h, a reversible key is cut at the same place on its upper and lower edges, so what is left of the blade is h + h. A key cut on one edge per wafer is cut on one edge only, and the other edge stays at 5.5, so what is left is h + 5.5. On a reversible key with 5 steps, cutting height 1 or 2 at any place leaves 2 or 4, which is no more than the limit of 5.5 described below.',
          'Count key differs: This model judges strength by the width of the narrowest part only. It leaves out the material, the thickness, and the turning force. The scale is the model’s, not a real size. The model cannot say what width is enough not to break, so here it follows the patent example above (a key about 8 mm wide keeps the cuts on its two edges more than 4 mm apart): a key that leaves half the blade width (5.5) or less is one that may break (a risky key). This is not a real standard but a rule of this model fitted to that example.',
          'Count key differs: The count above minus the risky keys. For a reversible key, more steps only add risky deep ones, so the realistic count stops at the 3 heights 3 to 5 (3 multiplied once per wafer). Using the shallow heights when there are few steps is a rule of this model; on a real key, how deep each step is cut is set to fit the width of the blade.']],
      ['What this tool leaves out',
        'This is a fictional lock with five wafers. Its dimensions are teaching values, not those of any real product. Wafers that stick out upward and downward take turns only because this model puts them that way. The 90° turn is one example. It does not calculate spring forces or friction.',
        'It does not show how a door or drawer opens, and it does not teach techniques for opening a lock without a key. In English, “disc tumbler” often means a lock with rotating discs (the Disc Detainer Explorer of Day 134), which works differently.',
        'The numbers in “Count key differs” are counted for this model (a simple double-sided lock whose wafers read the edges of the blade), not figures from any product.',
        'In “Open with tools,” the order in which the wafers get pinched comes from teaching values (the slot offsets), not from measuring a real lock. The values of the order are a rule of this teaching model, simplified so that turning the other way reverses the order exactly (in a real lock it may not). The front view draws the slot offsets and the small turn of the plug much larger than they are. It does not show how hard to push or how it feels.',
        'How the ball pick works (one stroke lines up only the pinched wafer, and pressing firmly pulls it in too far) is a rule of this model that includes what is inferred from sources on pin tumbler locks. That heavy tension makes the pinched wafer too stiff to move with a lightly pressed stroke is not from a source but an inference of this model. Where light pressing turns firm is a teaching value. The force of the tension matters only for the ball pick (the hook moves the same with either, so it has no switch for it).'],
      ['More about the controls (keyboard)',
        'With a keyboard, the controls work as follows.',
        ['Key: press Tab until the key is selected, then press the left and right arrow keys to move it 5% at a time, or Home and End to go to either end',
          'Pick: press Tab until a numbered circle of “Open with tools” is selected, then press the up and down arrow keys to move that wafer half a step at a time. Enter puts the pick back to resting',
          'Ball pick: press Tab until the pick is selected, then press the up arrow key to rake the upper edges once, or the down arrow key for the lower edges, pressed lightly. Hold Shift as well to press firmly. One key press puts the pick in, presses it, and draws it out to outside the lock',
          'Keys A, B, C, the views, “Tool,” “Tip,” “Tension,” the kind of key, and the choices in “Compare keys” and “Count key differs”: in each group, the left and right arrow keys move to the next choice',
          'Moving around: Tab goes to the next control. In the row of tabs, use the left and right arrow keys',
          'Help: Esc closes it'],
        'On screens of different widths, and read aloud:',
        ['From 1024 pixels wide, the side view and the front view are shown side by side; below that, the switch above the diagram chooses one',
          'Under 1024 pixels wide, “Tip: Up | Down,” the “How hard” meter, and “Light | Heavy” are in the band under the drawing; from 1024 pixels wide, by the pick and below the wrench and the lower shear line',
          '“Tip” is read out as “Pick tip”']]
    ] : [
      ['言葉の説明',
        [
          'シアライン：内筒と外筒の境目（紫の点線。上と下の2本）。板がこの線をまたいでいると、内筒は回らない',
          '段：鍵山の高さの段階。この模型では1〜5',
          'テンション：テンションレンチでかける、内筒を少し回そうとする力',
          '挟まれる：テンションをかけたとき、板の端が溝の側面に押し付けられること。挟まれるのは一度に1枚だけ',
          '段差に乗る：挟まれた板を真ん中までそろえると、内筒がわずかに回り、板の両端が溝の横の段差（外筒の内面）に乗る。ばねに押されても戻らない。ここでいう段差は外筒の溝の縁の横のことで、鍵の段とは別',
          '引き込みすぎ：挟まれた板を真ん中より先まで動かすと、反対の端が反対側の溝へ出て、反対側の溝で挟まれる',
          '内筒：鍵と一緒に回る内側の筒。外筒：動かない外側の筒',
          '鍵山：鍵の縁の段のうち、板が当たる所',
          '窓：板の中の、鍵が通る穴',
          '鍵穴：錠前の前の面にある、鍵を差し込む穴。のぞくと奥に板の端が見える。奥の板ほど暗く見える。入れた鍵は、鍵穴の所の形を薄い金で描く。鍵穴の上に見える橙の板は下へ押されている板で、橙の板の窓の上の縁が見えている',
          '片側ずつ刻んだ鍵：下の縁に1・3・5番、上の縁に2・4番の鍵山だけを刻んだ鍵。決まった向きでしか使えない',
          'リバーシブルの鍵：上と下の両方の縁に、同じ鍵山を5か所ずつ刻んだ鍵。裏返しても使える',
          '鍵違い：鍵山の並びが違うために、別の鍵でないと開かない錠前どうしの違い。1つの作り方で組める鍵違いの全部の数を、鍵違い数と呼ぶ',
          '「鍵違いを数える」の図：青と橙の板の絵は、上の溝へ出る板と下の溝へ出る板。横の目盛りは窓の高さ（段）。薄い板は数えない選び方']],
      ['このツールでわかること',
        'ディスクタンブラー錠（英語ではwafer tumbler lock）は、ロッカーや机などに使われている錠前です。合う鍵で開く理由を、動く図で確かめられます。',
        ['鍵で開ける：鍵を入れて内筒を回す',
          '道具で開ける：テンションレンチでテンションをかけ、4つのピックで板をそろえて、内筒を回す。フックは板を1枚ずつそろえ、ボールとダイヤモンドは板をかき、ハーフダイヤモンドはその両方ができる',
          '鍵を比べる：錠前の板を1か所変えて（逆さに入れる・段を変える）、もとの鍵で開くかを比べる',
          '鍵違いを数える：錠前と鍵の作り方を変えて、鍵違い数を数える',
          '座学：錠前の作り、道具で開ける仕組み、鍵違い、名前と経緯を、図や表のある' + cards.ja.length + '枚のカードで説明する',
          '確認問題：カードの内容を' + quizzes.ja.length + '問で確かめる。まちがえたときは「カードを読む」で答えのあるカードへ移り、カードのボタンで問題に戻る']],
      ['鍵と道具の動かし方',
        ['鍵：図の鍵を左右にドラッグする。「鍵を入れる」のボタンでも動く',
          '内筒：鍵を奥まで入れて板が5枚そろうと、「内筒を回す」で回せる。鍵を抜く前に「元に戻す」を押す',
          '番号の丸：押した番号の板を正面から見た図に替わる',
          '横から・正面から：図の上の切り替えで選ぶ',
          '正面からの見た目：図の上のスイッチで、正面からの図に出すものを、選んだ板と鍵穴（錠前の前の面。鍵穴の奥に板の端が見える）から選ぶ',
          '鍵の種類と向き：「鍵の種類と向き」の欄で、リバーシブルの鍵（最初はこちら）と片側ずつ刻んだ鍵から選ぶ。「裏返して差す」で鍵を裏返す。選び直すと、鍵は錠前の外に戻る',
          '道具で開ける：「テンションをかける」を入れてから、番号の丸を押して、ピックの先をその板の窓に入れる。ピックを上下にドラッグして板を動かす（1・3・5番は下へ、2・4番は上へ動かすとそろう）。5枚とも段差に乗ると、「内筒を回す」で回せる。「最初に戻す」で、ピックを抜いてテンションも抜き、ピックの先を下に戻す',
          '先：上｜下（図のピックのそば）：フックの先を上か下に向ける（最初は下）。先が向いている方へ動かすと、ピックの先が窓の縁を押す。反対の方へ動かすと、ピックの背が反対の縁を押す。板の動き方は、先で押しても背で押しても同じ',
          '道具：図の上の「道具」で、4つのピックから選ぶ。フックは板を1枚ずつ動かし、ボールとダイヤモンド（画面ではダイヤ）は板をかく。ハーフダイヤモンド（画面ではハーフダイヤ）は両方できる。番号の丸を押すとフックと同じく1枚ずつ動かし、錠前の外から差し込んで引くとボールと同じくかく。ハーフダイヤモンドの山は片側だけの三角なので「先：上｜下」があり、かくときは山の向いた側の縁だけをかく（反対の縁は先を切り替えてかく）。テンションの強さは、ボールで選んだものがそのまま働く。ダイヤモンドは上下対称のひし形なので「先」はない。このヘルプのほかの所で「フック」と書いた説明は、ハーフダイヤモンドで1枚ずつ動かすときにも、「ボール」と書いた説明は、ダイヤモンドとハーフダイヤモンドでかくときにも当てはまる（ただし、ハーフダイヤモンドでかけるのは山の側の縁だけ）。段差に乗っている板はそのままで、ピックは錠前の外に出る',
          'ボールピック：最初は錠前の外にある。奥（右）へドラッグして差し込む。差し込むときは押し当てないので、板は動かない。次に、上か下へ押し当ててから、手前（左）へ引いて板をかく。上へ押し当てると窓の上の縁を押し上げ（2・4番が真ん中へ動く）、下へ押し当てると下の縁を押し下げる（1・3・5番が真ん中へ動く）。1回のかきでそろうのは、挟まれている1枚だけ。挟まれている板が逆向きの板なら、何も起きない。手を離すと、ピックはその位置で止まる。もう一度かくには、また奥へ差し込む。手前に抜けきると、錠前の外に出る。ボールは上下に同じ形なので、先の向きの切り替えはない',
          '押し当てる強さ（ボールピック）：引く前に上か下へ少し（1目盛りから）押し当てると弱く、大きく（3目盛りから）押し当てると強く押す。1目盛りは、押し当てが始まる量（10ピクセル以上）。ピックのそばの縦のメーター「押し当てる強さ」で見える。真ん中から押し当てた向きへ伸び、赤茶の線を越えると強で赤茶になる。狭い画面では、押し当てて引いている間、同じ目盛りがピックのそばにも小さく出る。ドラッグの速さは使わない。弱と強の境目は教材上の値',
          'テンションの強さ（ボールピック）：テンションをかけると、レンチのそばに「弱｜強」が出る。テンション弱で弱く押し当ててかくと、挟まれた板がそろう。強く押し当てると、テンションによらず、挟まれた板が引き込みすぎる。テンション強で弱く押し当てると、挟まれた板が固くて動かない（資料ではなく、この模型の推論）。引き込みすぎた板は、反対の縁をかくと真ん中で段差に乗る。テンションの強さはボールピックのときだけ働くので、フックピックでは出さない',
          'レンチを表示（正面から見た図の右上。テンションをかけている間だけ出る）：切ると、正面から見た図からレンチの脚と柄を消す（板と内筒が見やすくなる）。横から見た図のレンチはそのまま。最初は入っていて、保存しない。押すか、SpaceキーかEnterキーで切り替える',
          'フックピックの使い方（くわしく）：番号の丸を押すと、ピックの先がその板の窓に入ります。ピックを上下にドラッグすると、窓の縁を押して板が動きます。1・3・5番は下へ、2・4番は上へ動かすと、そろいます。ピックのそばの「先：上｜下」で、先の向きを上か下に変えます。先が向いている方へはピックの先が、反対の方へはピックの背が、窓の縁を押します。手を離すと、ピックは板を押すのをやめます。キーボードでは、番号の丸を選んで上下の矢印キーを押します。',
          'ボールピックの使い方（くわしく）：ボールピックは錠前の外にあります。ピックを奥（右）へドラッグして差し込みます。差し込むときは押し当てないので、板は動きません。次に、ピックを上（または下）へ押し当ててから、手前（左）へ引くと、ボールが窓の上の縁（または下の縁）をかいていきます。少し押し当てると弱く、大きく押し当てると強くかきます。ピックのそばの「押し当てる強さ」のメーターは、押し当てた向き（上か下）へ真ん中から伸び、赤茶の線を越えると強です。上へかくと2・4番、下へかくと1・3・5番が真ん中へ動きます。手を離すと、ピックはその位置で止まります。もう一度かくには、また奥へ差し込みます。キーボードでは、ピックを選んで上下の矢印キーで弱く、Shiftキーを押しながら上下の矢印キーで強く、1回かきます（差し込み、押し当て、引き抜くまでをまとめて行います）。',
          'ヒント：スイッチを入れると、いま挟まれている板に印が付く。最初は切ってある',
          '挟まれる順：回す方向（時計回り・反時計回り）と錠前のばらつき（例1と例2）を変えると、挟まれる順が変わる',
          '鍵を比べる：鍵の種類と変える板の番号を選び、「逆さに入れる」「段を下げる」「段を上げる」を押す',
          '鍵違いを数える：「錠前」「板が出る側」「鍵の種類」のボタンと、「段の数」「板の枚数」の欄で選ぶ',
          'ヘルプ：×か、まわりの暗い所を押して閉じる']],
      ['色',
        ['青：上に出る板（1・3・5番）',
          '橙：下に出る板（2・4番）',
          '金：鍵（濃い縁＝板に当たる縁、淡い縁＝その板には当たらない縁）',
          '灰色の網掛け：外筒の溝（上と下）',
          '紫の点線：シアライン（内筒と外筒の境目。上と下の2本）',
          '灰色のばね：板を押すばね（正面の図だけに描く）',
          '緑の丸：内筒の中に収まった板',
          '赤茶の×：内筒を止めている板（道具で開けるときは、引き込みすぎた板）',
          '灰色の棒：ピック（フックは先が曲がった形、ハーフダイヤモンドは片側だけの三角、ボール（丸）、ダイヤモンドはひし形）。正面の図では、ボールは丸のまま、ハーフダイヤモンドとダイヤモンドは刃の厚みの方向から見た細い縦の棒になる。ピックの軸の小さな三角は、ボールが押している向き（強く押し当てると赤茶）。ピックのそばの縦のメーター「押し当てる強さ」は、押し当てている量。マゼンタ：テンションレンチ（先が二股のダブルサイドテンション）。2本の短い脚を鍵穴の上の端と下の端にかけ、先は板に届かない。柄は鍵穴の軸に直角に、横へ出る。正面の図では、2本の脚が鍵穴の外で1点に寄って「＞」の形になり（反時計回りでは「＜」）、その頂点から柄が、時計回りなら右へ、反時計回りなら左へ伸びる。塗りつぶしで描き、「レンチを表示」で消せる。横から見た図では柄は手前へ出るので、分かれ目の丸だけで示す。ピンテンション（先がL字の1本のもの）は鍵穴の片側をふさぎ、両面ディスクタンブラー錠ではふさいだ側の板をピックで動かすのを邪魔するので、ダブルサイドテンションにしている',
          '赤茶の矢印：いま挟まれている板（ヒントのとき）。矢印は、その板がそろう方向']],
      ['タブごとのくわしい説明',
        ['鍵で開ける: 鍵穴をのぞいて、奥に板の端が見えれば、ディスクタンブラー錠です。上と下の両方に見えれば、両面のディスクタンブラー錠です。橙の板（2・4番）は下へ押されているので、窓の上の縁が鍵穴の上側に見えます。青の板（1・3・5番）は上へ押されているので、窓の下の縁が下側に見えます。ピンタンブラー錠では、鍵穴の上に丸いピンの先だけが見えます。',
          '鍵で開ける: リバーシブルの鍵は、上と下の両方の縁に同じ鍵山を5か所ずつ刻んであるので、裏返しても同じように開きます。片側ずつ刻んだ鍵は、下の縁に1・3・5番、上の縁に2・4番の鍵山だけを刻んだ鍵です。裏返すと、板には刻んでいない縁が当たります。種類や向きを変えると、鍵は錠前の外に戻ります。板を1枚逆さにした錠前で2種類の鍵がどう違うかは「鍵を比べる」、作れる錠前の種類の数は「鍵違いを数える」のタブで確かめられます。',
          '鍵で開ける: 図の中の番号の丸を押すと、その板を正面（鍵を入れる側）から見た図に替わります。「内筒を回す」を押したときは、最後に選んだ番号（最初は3番）の板の図になります。この模型では、上に出る板（1・3・5番）と下に出る板（2・4番）を交互に並べています。',
          '鍵違いを数える: ここの数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）の決まりで数えた値です。実際の製品の資料にある数ではありません。製品の鍵違いの数は、メーカーの決め方によって変わります。',
          '鍵違いを数える: 上で選んだ鍵の種類と段の数で、いちばん深い段を刻んだときに残る刃の幅を見ます。ここでは段の数がkのとき、浅いほうから高さ6−k〜5を使います（段が少なければ深く刻む必要はないため。5段なら1〜5、3段なら3〜5）。この幅から、折れるおそれのある鍵を除いた、現実的な鍵違い数も出します。',
          '鍵違いを数える: リバーシブルの鍵は、上下の縁の同じ位置を同じ深さで刻むので、いちばん深い段では両側から削られて細くなります。実物の例では、ディスクタンブラー錠（特許の中ではプレートタンブラー錠と呼んでいる）のリバーシブルの鍵の特許（US5265455A）は、幅約8mmの鍵で上下の刻みの間を4mmより大きく保つとしています（回す力で折れないため）。',
          '鍵違いを数える: いちばん深い段の高さをhとすると、リバーシブルの鍵は上の縁と下の縁の同じ位置を刻むので、残る刃の幅はh＋hです。片側ずつ刻んだ鍵は片方の縁だけを刻み、反対の縁は5.5のまま残るので、h＋5.5です。5段のリバーシブルの鍵では、高さ1か2を1か所でも刻むと残る幅が2か4になり、下の基準の5.5以下になります。',
          '鍵違いを数える: この模型では、強さをいちばん細い所の幅だけで見ます。材質・厚み・回す力は扱いません。目盛りは模型のもので、実寸ではありません。どの幅なら折れないかは模型からは決まらないので、ここでは上の特許の例（幅約8mmの鍵で、上下の刻みの間を4mmより大きく保つ）に合わせて、残る刃の幅が刃の幅の半分（5.5）以下になる鍵を、折れるおそれのある鍵（危険な鍵）とします。実在の規格ではなく、この例に合わせた模型の基準です。',
          '鍵違いを数える: 上の鍵違い数から危険な鍵を引いた数です。リバーシブルの鍵では、段を増やしても増えるのは危険な深い段だけなので、現実的な数は高さ3〜5の3通りで頭打ち（それ以上増えないこと）になります（3を枚数だけ掛けた数）。段が少ないときに浅いほうの高さを使うのはこの模型の決まりで、実際の鍵では、段の深さの刻み方を刃の幅に合わせて決めます。']],
      ['扱わないこと',
        '5枚の板を持つ架空の錠前です。寸法は教材上の値で、実在の製品のものではありません。上に出る板と下に出る板を交互に並べたのは、この模型の決め事です。回る角度の90°は一例です。ばねの力と摩擦は計算していません。',
        '扉や引き出しが開くまでの動きと、鍵を使わずに開けるためのこつは扱いません。英語のdisc tumblerは、回る円盤を使う別の錠（Day134のDisc Detainer Explorer）を指すことが多い語です。',
        '「鍵違いを数える」の数は、この模型（板が鍵の刃の縁を読む、簡易な両面型）で数えた値で、製品の資料にある数ではありません。',
        '「道具で開ける」の挟まれる順は、板の通り道のずれという教材上の値で決めたもので、実際の錠前を測ったものではありません。挟まれる順の値は教材上の決まりで、反対へ回すと順がちょうど逆になるように簡略にしています（実物では逆にならないこともあります）。正面からの図では、テンションをかけたときだけ、通り道のずれと内筒のわずかな回転を、実際より大きく描いています（テンションがなければ板はまっすぐ）。押す力の強さや手応えは扱いません。',
        'ボールピックの動き（1回のかきでそろうのは挟まれている1枚だけ、強く押し当てると引き込みすぎる）は、ピンタンブラー錠の資料からの類推を含む、この模型の決まりです。テンションが強いと、弱く押し当てたかきでは挟まれた板が固くて動かない、というのは資料ではなく、この模型の推論です。押し当てる量の境目（弱と強）は、教材上の値です。テンションの強さは、ボールピックのときだけ働きます（フックピックでは弱でも強でも同じ動きなので、強さの切り替えは出しません）。'],
      ['くわしい操作（キーボード）',
        'キーボードでは、次のように動かします。',
        ['鍵：Tabキーで鍵を選び、左右の矢印キーで5%ずつ動かす。HomeとEndで端まで動く',
          'ピック：Tabキーで「道具で開ける」の番号の丸を選び、上下の矢印キーで板を半段ずつ動かす。Enterキーでピックは押すのをやめる',
          'ボールピック：Tabキーでピックを選び、上の矢印キーで上の縁を、下の矢印キーで下の縁を、弱く押し当てて1回かく。Shiftキーを押しながらだと強く押し当てる。1回押すと、差し込み、押し当て、錠前の外まで引くまでをまとめて行う',
          '鍵A・B・C、図の切り替え、「道具」「先」「テンションの強さ」、鍵の種類、「鍵を比べる」「鍵違いを数える」の選び方：それぞれの列で、左右の矢印キーで隣の選択肢に移る',
          '画面の移動：Tabキーで次の部品へ移る。タブの列では左右の矢印キーを使う',
          'ヘルプ：Escキーで閉じる'],
        '画面の幅と読み上げ：',
        ['幅1024px以上では、横から見た図と正面から見た図を並べて出す。それより狭い画面では、図の上の切り替えで1つを選ぶ',
          '幅1024px未満では、「先：上｜下」、メーター「押し当てる強さ」、「弱｜強」は図の下の帯に出る。幅1024px以上では、ピックのそばと、レンチの下（下のシアラインの下）に出る',
          '「先」は「ピックの先」と読み上げる']]
    ];
    return '<div class="help-sections">' + sections.map(function (section) {
      return '<section><h3>' + escape(section[0]) + '</h3>' + section.slice(1).map(function (part) {
        if (Array.isArray(part)) return '<ul>' + part.map(function (item) { return '<li>' + pieces(item).map(escape).join(en ? ' <br>' : '<br>') + '</li>'; }).join('') + '</ul>';
        return pieces(part).map(function (piece) { return '<p>' + escape(piece) + '</p>'; }).join('');
      }).join('') + '</section>';
    }).join('') + '</div>';
  }

  if (cards.ja.length !== cards.en.length) throw new Error('Both languages need the same cards.');
  if (quizzes.ja.length !== quizzes.en.length) throw new Error('Both languages need the same questions.');
  root.WaferContent = Object.freeze({ help: help, learning: learning, quiz: quiz, quizPage: quizPage, cardCount: cards.ja.length, questionCount: quizzes.ja.length });
}(typeof globalThis === 'object' ? globalThis : this));
