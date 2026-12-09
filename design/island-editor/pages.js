/* 島づくりエディタ：お手本のページ（スマホ 390×844 の2倍＝780×1688 で作っている）
   UI部品の x,y は左上。島の物（建物・人・動物など）の x,y は足もと。 */
window.ISE_PAGES_PHONE = (uid) => {
  const o = (id, x, y, ex = {}) => ({ uid: uid(), id, x, y, flip: false, spd: 1, role: '', ...ex });
  const T = (text, x, y, w, h, ts, ex = {}) => o('ui-text', x, y, { w, h, text, ts, ...ex });
  const DARK = '#4a3527', CREAM = '#fff4dc', RED = '#b83a2e';
  const grid = (rows) => rows.map((r) => r.split('').map(Number));
  const water = (w, h) => Array.from({ length: h }, () => '0'.repeat(w));
  const page = (name, bg, objs, tiles) => ({ name, screen: 1, bg, w: 13, h: 27, color: 1, tiles: grid(tiles || water(13, 27)), objs });
  // 戻るボタン（丸い青ボタン＋矢印）
  const back = (to) => [o('ui2-btn-blue', 28, 52, { s: 1.25, link: to }), o('ui-icon08', 40, 62, { s: 0.875, link: to })];

  /* ---------------- ホーム：島＋上のバー＋下のボタン ---------------- */
  const homeTiles = water(13, 27).map((r, y) => {
    let row = r.split('');
    if (y >= 5 && y <= 21) for (let x = 1; x <= 11; x++) row[x] = '1';
    if (y === 5 || y === 21) { row[1] = '0'; row[11] = '0'; }
    if (y === 13) row[11] = '0'; // 小さな入り江
    if (y >= 6 && y <= 8) for (let x = 3; x <= 9; x++) row[x] = '2';
    if (y === 8) { row[2] = '3'; row[10] = '3'; } // 台地の左右に坂
    return row.join('');
  });
  const home = page('ホーム', '#47aba9', [
    // 島
    o('b-castle-blue', 416, 560, { role: 'quest' }),
    o('tree2', 104, 520), o('tree1', 700, 640, { unlock: 'lv', lv: 3 }), o('tree3', 110, 1330), o('tree1', 680, 1380, { unlock: 'lv', lv: 5 }),
    o('b-house1-blue', 160, 900, { role: 'rest', unlock: 'lv', lv: 2 }), o('fire1', 262, 930, { unlock: 'lv', lv: 2 }),
    o('bush1', 560, 760, { unlock: 'shop', price: 30 }), o('bush2', 300, 1300, { unlock: 'shop', price: 30 }),
    o('rock1', 620, 1010), o('gold2', 560, 1060, { role: 'chest', unlock: 'lv', lv: 3 }),
    o('u-pawn-blue', 420, 1040, { role: 'hero', act: 'work', wander: 170 }),
    o('sheep', 520, 1240, { act: 'wander', wander: 70, unlock: 'shop', price: 120, lv: 3 }),
    o('deco17', 420, 1370, { role: 'map' }), o('duck', 750, 900, { unlock: 'shop', price: 20 }),
    // 上のバー：顔・レベル・経験値・コイン
    o('ui2-banner-horizontal', 16, 16, { w: 748, h: 184 }),
    o('ui-avatar05', 40, 34, { s: 0.5 }),
    T('Lv.14', 184, 44, 200, 52, 34, { ta: 'left', tc: DARK, pad: 0 }),
    o('ui-bar-big', 172, 90, { w: 390, h: 56, val: 62 }),
    T('つぎのレベルまで 120', 184, 148, 380, 30, 22, { ta: 'left', tc: DARK, pad: 0 }),
    o('ui-icon03', 590, 64, { s: 0.75 }),
    o('ui2-btn3-blue', 556, 214, { w: 200, h: 64, text: '今日は休む', ts: 26, tc: '#fff' }),
    T('98,893', 584, 108, 150, 48, 26, { tc: DARK, pad: 0 }),
    // 今日のクエスト（城の上にふわふわ）
    o('ui-sribbon1-red', 240, 236, { w: 300, h: 64, text: '今日のクエスト', ts: 26, fx: 'bob', link: 'クエストの紙' }),
    o('ui-tbtn-round-red', 512, 214, { s: 0.75, text: '3', ts: 26, tc: '#fff', fx: 'pulse', link: 'クエストの紙' }),
    // 下のボタン
    o('ui-wood', 16, 1452, { w: 748, h: 224 }),
    ...[['冒険日誌', 'ui-icon05', 52], ['ショップ', 'ui2-icon07-regular', 286], ['地図', 'ui-icon07', 520]].flatMap(([t, ic, x]) => [
      o('ui2-btn9-blue', x, 1500, { w: 208, h: 128, link: t === '地図' ? '' : t }),
      o(ic, x + 72, 1508, { s: 1, link: t === '地図' ? '' : t }),
      T(t, x, 1566, 208, 48, 28, { tc: '#fff', link: t === '地図' ? '' : t }),
    ]),
  ], homeTiles);

  /* ---------------- 冒険日誌：カレンダー＋この月の記録＋おたより ---------------- */
  const cal = [];
  const X0 = 96, CW = 84, Y0 = 404, RH = 104, today = 3, rec = { 1: ['ui-icon01', 'ui-icon05'], 2: ['ui-icon01'] };
  ['日', '月', '火', '水', '木', '金', '土'].forEach((d, i) => cal.push(T(d, X0 + CW * i, 340, CW, 44, 26, { tc: i === 0 ? RED : i === 6 ? '#2f5f9e' : DARK, pad: 0 })));
  for (let d = 1; d <= 31; d++) {
    const k = d - 1 + 2, x = X0 + CW * (k % 7) + 2, y = Y0 + RH * Math.floor(k / 7);
    cal.push(o(d === today ? 'ui-wood-slot' : 'ui-banner-slot', x, y, { s: 0.42 }));
    cal.push(T(String(d), x, y + 2, 81, 32, 22, { tc: d === today ? CREAM : DARK, pad: 0 }));
    (rec[d] || []).forEach((ic, j, a) => cal.push(o(ic, x + 40 - 22 * a.length + 44 * j - 0 + (a.length === 1 ? 0 : 0), y + 36, { s: 0.6875 })));
  }
  const journal = page('冒険日誌', '#4a3527', [
    ...back('ホーム'),
    o('ui-ribbon-blue', 150, 36, { w: 480, h: 128, text: '冒険日誌', ts: 44, tc: '#fff' }),
    o('ui-banner', 24, 184, { w: 732, h: 880 }),
    o('ui2-btn-blue', 120, 250, { s: 1 }), o('ui-icon08', 132, 260, { s: 0.625 }),
    T('2026年 12月', 200, 244, 380, 72, 40, { tc: DARK }),
    o('ui2-btn-blue', 596, 250, { s: 1 }), o('ui-icon07', 608, 260, { s: 0.625 }),
    ...cal,
    o('ui-paper', 24, 1084, { w: 732, h: 404 }),
    T('この月のがんばり', 60, 1108, 660, 56, 32, { ta: 'left', tc: DARK, pad: 0 }),
    ...[['務め', 'ui-icon05', 40], ['暮らし', 'ui-icon01', 35], ['休息', 'ui-icon12', 25]].flatMap(([t, ic, v], i) => [
      o(ic, 64, 1180 + 88 * i, { s: 1 }),
      T(t, 140, 1180 + 88 * i, 140, 64, 30, { ta: 'left', tc: DARK, pad: 0 }),
      o('ui-bar-big', 270, 1182 + 88 * i, { w: 450, h: 60, val: v }),
    ]),
    T('棒の長さは、クリアしたクエストの★の合計の割合です（回数ではありません）', 60, 1438, 680, 36, 20, { tc: DARK, pad: 0 }),
    o('ui-sribbon2-yellow', 90, 1540, { w: 560, h: 76, text: '月のふりかえりが届いています', ts: 28, tc: DARK, fx: 'bob' }),
    o('ui-tbtn-round-red', 624, 1514, { s: 0.75, text: '!', ts: 30, tc: '#fff', fx: 'pulse' }),
  ]);

  /* ---------------- ショップ：棚に並んだ品物が動く ---------------- */
  const shelf = [];
  const goods = [
    ['bush1', 170, 730, 1.25, '30', false], ['tree3', 390, 730, 0.75, '', true], ['sheep', 610, 730, 1.25, '120', false, { anim: 'eat' }],
    ['b-house1-blue', 170, 1040, 1, '', true], ['duck', 390, 1040, 3, '20', false], ['gold5', 610, 1040, 1.25, '420', false],
  ];
  goods.forEach(([id, x, y, s, price, bought, ex = {}]) => {
    shelf.push(o(id, x, y, { s, over: 1, ...ex }));
    shelf.push(o('ui-paper', x - 76, y + 18, { w: 152, h: 64, fx: 'sway', text: bought ? 'かった' : '　 ' + price, ts: 28, tc: bought ? RED : DARK }));
    if (!bought) shelf.push(o('ui-icon03', x - 60, y + 30, { s: 0.625, fx: 'sway' }));
  });
  const shop = page('ショップ', '#4a3527', [
    o('ui2-btn3-blue', 24, 30, { w: 300, h: 72, text: '　 島にもどる', ts: 28, tc: '#fff', link: 'ホーム' }),
    o('ui-icon08', 40, 40, { s: 0.75, link: 'ホーム' }),
    o('ui-ribbon-yellow', 150, 116, { w: 480, h: 128, text: 'ショップ', ts: 44, tc: DARK }),
    o('ui2-btn3-yellow', 24, 266, { w: 232, h: 72, text: '飾り', ts: 30, tc: DARK }),
    o('ui2-btn3-blue', 274, 266, { w: 232, h: 72, text: '建物', ts: 30, tc: '#fff' }),
    o('ui2-btn3-blue', 524, 266, { w: 232, h: 72, text: 'なかま', ts: 30, tc: '#fff' }),
    o('ui2-carved3', 24, 362, { w: 732, h: 80 }),
    o('ui-icon03', 52, 370, { s: 1 }),
    T('98,893', 124, 370, 240, 64, 32, { ta: 'left', tc: DARK, pad: 0 }),
    T('Lv.14', 560, 370, 170, 64, 32, { tc: DARK }),
    o('ui-wood', 24, 470, { w: 732, h: 720 }),
    ...shelf,
    o('ui-banner', 24, 1250, { w: 732, h: 330, text: '羊（ひつじ）\nのんびり草を食べます。\n島を歩き回ります。', ts: 30, tc: DARK, ta: 'left', pad: 80 }),
    o('ui2-btn9-blue', 500, 1420, { w: 220, h: 104, text: '買う 120', ts: 32, tc: '#fff' }),
  ]);

  /* ---------------- クエストの紙 ---------------- */
  const quest = page('クエストの紙', '#47aba9', [
    ...back('ホーム'),
    o('ui-banner', 70, 330, { w: 640, h: 760, text: '\n\n部屋の机をかたづける\n\nごほうび　30コイン\n\n\n', ts: 40, tc: DARK }),
    o('ui-ribbon-red', 150, 250, { w: 480, h: 128, text: '今日のクエスト', ts: 40, tc: '#fff' }),
    o('ui-icon05', 342, 440, { s: 1.5 }),
    o('ui-bar-big', 150, 900, { w: 480, h: 64, val: 60 }),
    o('ui2-btn9-blue', 230, 1110, { w: 320, h: 128, text: 'クリア！', ts: 44, tc: '#fff', link: 'ホーム' }),
    o('ui2-btn3-red', 270, 1260, { w: 240, h: 72, text: '書き直す', ts: 28, tc: '#fff' }),
    o('ui-avatar05', 40, 1380, { s: 0.75 }),
    o('ui-paper', 260, 1410, { w: 480, h: 160, text: 'いっしょにがんばろ！', ts: 32, tc: DARK, fx: 'bob' }),
  ]);
  return [home, journal, shop, quest];
};

/* ---------------- パソコン（1280×720 の2倍＝2560×1440） ---------------- */
window.ISE_PAGES_PC = (uid) => {
  const o = (id, x, y, ex = {}) => ({ uid: uid(), id, x, y, flip: false, spd: 1, role: '', ...ex });
  const T = (text, x, y, w, h, ts, ex = {}) => o('ui-text', x, y, { w, h, text, ts, ...ex });
  const DARK = '#4a3527', CREAM = '#fff4dc', RED = '#b83a2e', W = 40, H = 23;
  const water = () => Array.from({ length: H }, () => '0'.repeat(W));
  const page = (name, bg, objs, tiles) => ({ name: name + '（PC）', screen: 1, device: 'pc', bg, w: W, h: H, color: 1, tiles: (tiles || water()).map((r) => r.split('').map(Number)), objs });
  const L = (n) => n + '（PC）';
  const back = (to) => [o('ui2-btn-blue', 40, 44, { s: 1.5, link: L(to) }), o('ui-icon08', 56, 58, { s: 1, link: L(to) })];

  // ホーム：真ん中に島、上にバー、右に今日のクエスト、下にボタン
  const tiles = water().map((r, y) => { const row = r.split('');
    if (y >= 4 && y <= 18) for (let x = 4; x <= 28; x++) row[x] = '1';
    if (y === 4 || y === 18) { row[4] = '0'; row[28] = '0'; }
    if (y === 11) { row[28] = '0'; row[27] = '0'; }
    if (y >= 5 && y <= 7) for (let x = 12; x <= 20; x++) row[x] = '2';
    if (y === 7) { row[11] = '3'; row[21] = '3'; }
    return row.join(''); });
  const home = page('ホーム', '#47aba9', [
    o('b-castle-blue', 1056, 498, { role: 'quest' }),
    o('tree2', 400, 470), o('tree1', 1660, 520), o('tree3', 380, 1180), o('tree1', 1700, 1190, { unlock: 'lv', lv: 5 }), o('tree2', 760, 1200, { unlock: 'lv', lv: 4 }),
    o('b-house1-blue', 520, 820, { role: 'rest', unlock: 'lv', lv: 2 }), o('fire1', 640, 850, { unlock: 'lv', lv: 2 }),
    o('b-house2-blue', 1500, 820, { unlock: 'shop', price: 300, lv: 5 }),
    o('bush1', 1320, 680), o('bush2', 900, 1120, { unlock: 'shop', price: 30 }), o('rock1', 1320, 980), o('gold5', 1240, 1010, { role: 'chest', unlock: 'lv', lv: 3 }),
    o('u-pawn-blue', 1100, 950, { role: 'hero', act: 'work', wander: 260 }),
    o('sheep', 1400, 1120, { act: 'wander', wander: 120, unlock: 'shop', price: 120, lv: 3 }), o('sheep', 1200, 1160, { act: 'wander', wander: 120, unlock: 'shop', price: 120, lv: 6 }),
    o('deco17', 1056, 1190, { role: 'map' }), o('duck', 1880, 760, { unlock: 'shop', price: 20 }),
    // 上のバー
    o('ui2-banner-horizontal', 24, 12, { w: 2512, h: 168 }),
    o('ui-avatar05', 64, 26, { s: 0.5 }),
    T('Lv.14', 212, 40, 220, 48, 34, { ta: 'left', tc: DARK, pad: 0 }),
    o('ui-bar-big', 200, 86, { w: 640, h: 48, val: 62 }),
    T('つぎのレベルまで 120', 214, 134, 600, 30, 22, { ta: 'left', tc: DARK, pad: 0 }),
    T('今日も、すこしずつ。', 960, 56, 640, 64, 34, { tc: DARK, font: 'umeboshi' }),
    o('ui2-btn3-blue', 1760, 52, { w: 260, h: 68, text: '今日は休む', ts: 26, tc: '#fff' }),
    o('ui-icon03', 2180, 54, { s: 1 }), T('98,893', 2254, 54, 220, 64, 32, { ta: 'left', tc: DARK, pad: 0 }),
    // 今日のクエスト（城の上）
    o('ui-sribbon1-red', 1150, 190, { w: 312, h: 64, text: '今日のクエスト', ts: 26, fx: 'bob', link: L('クエストの紙') }),
    o('ui-tbtn-round-red', 1436, 170, { s: 0.75, text: '3', ts: 26, tc: '#fff', fx: 'pulse', link: L('クエストの紙') }),
    // 右：今日のクエストの一覧
    o('ui-scroll', 1960, 236, { w: 560, h: 760 }),
    o('ui-sribbon2-red', 2010, 214, { w: 460, h: 72, text: '今日のクエスト', ts: 30, tc: '#fff' }),
    ...[['部屋の机をかたづける', 'ui-icon01'], ['水を2杯のむ', 'ui-icon04'], ['10分さんぽ', 'ui-icon05']].flatMap(([t, ic], i) => [
      o('ui-paper', 2010, 330 + i * 150, { w: 460, h: 128, link: L('クエストの紙') }),
      o(ic, 2034, 362 + i * 150, { s: 1, link: L('クエストの紙') }),
      T(t, 2110, 362 + i * 150, 340, 64, 28, { ta: 'left', tc: DARK, pad: 0, link: L('クエストの紙') }),
    ]),
    o('ui2-btn3-blue', 2060, 800, { w: 360, h: 72, text: '＋ クエストを書く', ts: 28, tc: '#fff' }),
    // 下のボタン
    o('ui-wood', 620, 1236, { w: 1320, h: 196 }),
    ...[['冒険日誌', 'ui-icon05', 720], ['ショップ', 'ui2-icon07-regular', 1130], ['地図', 'ui-icon07', 1540]].flatMap(([t, ic, x]) => [
      o('ui2-btn9-blue', x, 1270, { w: 300, h: 128, link: t === '地図' ? '' : L(t) }),
      o(ic, x + 30, 1302, { s: 1, link: t === '地図' ? '' : L(t) }),
      T(t, x + 96, 1302, 190, 64, 32, { ta: 'left', tc: '#fff', pad: 0, link: t === '地図' ? '' : L(t) }),
    ]),
  ], tiles);

  // 冒険日誌：見開きの本（左にカレンダー、右にその日の記録と月のまとめ）
  const cal = [], X0 = 200, CW = 136, Y0 = 460, RH = 146, today = 3, rec = { 1: ['ui-icon01', 'ui-icon05'], 2: ['ui-icon01'] };
  ['日', '月', '火', '水', '木', '金', '土'].forEach((d, i) => cal.push(T(d, X0 + CW * i, 390, CW, 56, 30, { tc: i === 0 ? RED : i === 6 ? '#2f5f9e' : DARK, pad: 0 })));
  for (let d = 1; d <= 31; d++) {
    const k = d + 1, x = X0 + CW * (k % 7) + 6, y = Y0 + RH * Math.floor(k / 7);
    cal.push(o(d === today ? 'ui-wood-slot' : 'ui-banner-slot', x, y, { s: 0.65, link: '' }));
    cal.push(T(String(d), x + 8, y + 6, 60, 36, 26, { tc: d === today ? CREAM : DARK, pad: 0, ta: 'left' }));
    (rec[d] || []).forEach((ic, j) => cal.push(o(ic, x + 14 + 52 * j, y + 52, { s: 0.75 })));
  }
  const journal = page('冒険日誌', '#4a3527', [
    ...back('ホーム'),
    o('ui-ribbon-blue', 1030, 28, { w: 500, h: 128, text: '冒険日誌', ts: 46, tc: '#fff' }),
    o('ui-scroll', 80, 170, { w: 1190, h: 1240 }), o('ui-scroll', 1290, 170, { w: 1190, h: 1240 }),
    o('ui2-btn-blue', 260, 250, { s: 1.25 }), o('ui-icon08', 276, 264, { s: 0.75 }),
    T('2026年 12月', 440, 240, 500, 96, 48, { tc: DARK }),
    o('ui2-btn-blue', 1060, 250, { s: 1.25 }), o('ui-icon07', 1076, 264, { s: 0.75 }),
    ...cal,
    T('12/3（木）の記録', 1400, 250, 800, 72, 40, { ta: 'left', tc: DARK, pad: 0 }),
    o('ui-paper', 1390, 340, { w: 990, h: 360, text: '今日の記録はまだありません。\nクエストをクリアすると、ここに書かれます。', ts: 30, tc: DARK }),
    T('この月のがんばり', 1400, 760, 600, 64, 36, { ta: 'left', tc: DARK, pad: 0 }),
    ...[['務め', 'ui-icon05', 40], ['暮らし', 'ui-icon01', 35], ['休息', 'ui-icon12', 25]].flatMap(([t, ic, v], i) => [
      o(ic, 1410, 850 + 96 * i, { s: 1 }), T(t, 1490, 850 + 96 * i, 180, 64, 32, { ta: 'left', tc: DARK, pad: 0 }),
      o('ui-bar-big', 1680, 852 + 96 * i, { w: 680, h: 60, val: v }),
    ]),
    T('棒の長さは、クリアしたクエストの★の合計の割合です（回数ではありません）', 1400, 1140, 960, 36, 20, { tc: DARK, pad: 0 }),
    o('ui-sribbon2-yellow', 1460, 1180, { w: 700, h: 80, text: '月のふりかえりが届いています', ts: 32, tc: DARK, fx: 'bob' }),
    o('ui-tbtn-round-red', 2130, 1150, { s: 0.875, text: '!', ts: 34, tc: '#fff', fx: 'pulse' }),
  ]);

  // ショップ：横長の棚に8つ
  const shelf = [];
  [['bush1', 1.5, '30', 0], ['deco17', 1.5, '', 1], ['tree3', 0.9, '', 1], ['fire3', 2.5, '', 1], ['b-house1-blue', 1, '', 1], ['sheep', 1.5, '', 1, { anim: 'eat' }], ['b-tower-blue', 0.8, '420', 0], ['gold5', 1.5, '', 1]].forEach(([id, s, price, bought, ex = {}], i) => {
    const x = 250 + i * 294, y = 760;
    shelf.push(o(id, x, y, { s, over: 1, ...ex }));
    shelf.push(o('ui-paper', x - 96, y + 30, { w: 192, h: 72, fx: 'sway', text: bought ? 'かった' : '　 ' + price, ts: 30, tc: bought ? RED : DARK }));
    if (!bought) shelf.push(o('ui-icon03', x - 80, y + 44, { s: 0.75, fx: 'sway' }));
  });
  const shop = page('ショップ', '#4a3527', [
    o('ui2-btn3-blue', 40, 36, { w: 380, h: 84, text: '　 島にもどる', ts: 32, tc: '#fff', link: L('ホーム') }), o('ui-icon08', 60, 46, { s: 1, link: L('ホーム') }),
    o('ui-ribbon-yellow', 1030, 28, { w: 500, h: 128, text: 'ショップ', ts: 46, tc: DARK }),
    o('ui2-btn3-yellow', 80, 190, { w: 340, h: 84, text: '飾り', ts: 32, tc: DARK }),
    o('ui2-btn3-blue', 440, 190, { w: 340, h: 84, text: '建物', ts: 32, tc: '#fff' }),
    o('ui2-btn3-blue', 800, 190, { w: 340, h: 84, text: 'なかま', ts: 32, tc: '#fff' }),
    o('ui2-carved3', 1440, 190, { w: 1040, h: 84 }), o('ui-icon03', 1470, 200, { s: 1 }),
    T('98,893', 1550, 200, 400, 64, 34, { ta: 'left', tc: DARK, pad: 0 }), T('Lv.14', 2240, 200, 200, 64, 34, { tc: DARK }),
    o('ui-wood', 60, 320, { w: 2440, h: 640 }),
    o('ui-rcombo1-red', 1100, 300, { w: 360, h: 176 }), T('草原の飾り  6/8', 1110, 312, 340, 52, 26, { tc: DARK }),
    ...shelf,
    o('ui-banner', 80, 1000, { w: 1640, h: 400, text: '羊（ひつじ）\nのんびり草を食べます。\n島を歩き回ります。', ts: 34, tc: DARK, ta: 'left', pad: 120 }),
    o('ui2-btn9-blue', 1820, 1080, { w: 460, h: 160, text: '買う 120', ts: 44, tc: '#fff' }),
  ]);

  const quest = page('クエストの紙', '#47aba9', [
    ...back('ホーム'),
    o('ui-banner', 880, 260, { w: 800, h: 880, text: '\n\n部屋の机をかたづける\n\nごほうび　30コイン\n\n\n', ts: 44, tc: DARK }),
    o('ui-ribbon-red', 980, 180, { w: 600, h: 128, text: '今日のクエスト', ts: 44, tc: '#fff' }),
    o('ui-icon05', 1232, 400, { s: 1.5 }),
    o('ui-bar-big', 1000, 900, { w: 560, h: 64, val: 60 }),
    o('ui2-btn9-blue', 1640, 1160, { w: 360, h: 140, text: 'クリア！', ts: 48, tc: '#fff', link: L('ホーム') }),
    o('ui2-btn3-red', 1180, 1190, { w: 300, h: 80, text: '書き直す', ts: 30, tc: '#fff' }),
    o('ui-avatar05', 200, 1000, { s: 1 }), o('ui-paper', 460, 1060, { w: 440, h: 180, text: 'いっしょにがんばろ！', ts: 34, tc: DARK, fx: 'bob', font: 'umeboshi' }),
  ]);
  return [home, journal, shop, quest];
};

/* ---------------- スマホとパソコンを1つのページにまとめる ----------------
   同じ物（種類と文字が同じもの）は1つにして、パソコンでの位置・大きさを at.pc に持つ。
   片方にしかない物は、もう片方では「出さない」（hide）。 */
window.ISE_PAGES = (uid) => {
  const LAY = ['x', 'y', 'w', 'h', 's', 'ts', 'pad', 'hide'];
  const lay = (o) => Object.fromEntries(LAY.filter((k) => o[k] != null).map((k) => [k, o[k]]));
  const key = (o) => o.id + '|' + (o.text || '');
  const ph = window.ISE_PAGES_PHONE(uid), pc = window.ISE_PAGES_PC(uid);
  return ph.map((P, i) => {
    const Q = pc[i], used = new Set(), base = P.objs.map((o) => ({ ...o, at: { pc: { hide: true, x: o.x, y: o.y } } })), out = [...base];
    let last = null;
    Q.objs.forEach((q) => {
      if (q.link) q.link = q.link.replace(/（PC）$/, '');
      const m = base.find((o) => !used.has(o) && key(o) === key(q));
      if (m) { used.add(m); m.at = { pc: lay(q) }; last = m; return; }
      const n = { ...q, hide: true, at: { pc: lay(q) } }; // パソコンだけの物
      out.splice(last ? out.indexOf(last) + 1 : 0, 0, n); last = n;
    });
    // 文字は共通スタイルに（全部のページで大きさ・色がそろう）
    out.forEach((o) => { if (!o.text || o.id === 'ui-tbtn-round-red') return; const white = o.tc === '#fff', t = o.ts || 32;
      o.st = white ? (t >= 40 ? 'h1' : 'btn') : t >= 40 ? 'h1' : t >= 32 ? 'h2' : t <= 24 ? 'small' : 'body';
      if (o.st === 'h1' && !white) o.st = 'h2';
      delete o.ts; delete o.tc; if (o.font !== 'umeboshi') delete o.font; if (o.at && o.at.pc) delete o.at.pc.ts; });
    let objs = out;
    if (P.name === 'ショップ') {
      // 棚の品物は島レイヤー（位置は画面で共通）なので、パソコンでは棚も品物に合わせて置く（パソコンで見える位置＝スマホ＋(890, −124)）
      objs = objs.filter((o) => !(o.hide && o.at.pc.y > 280 && o.at.pc.y < 1000));
      objs.forEach((o) => { if (o.y >= 460 && o.y < 1200 && o.id.startsWith('ui')) { o.at.pc = { ...o.at.pc, x: o.x + 890, y: o.y - 124, ...(o.w ? { w: o.w, h: o.h } : {}), ...(o.s ? { s: o.s } : {}) }; delete o.at.pc.hide; }
        if (o.id === 'ui-banner') o.at.pc = { x: 1660, y: 346, w: 840, h: 440, pad: 120 };
        if (o.id === 'ui2-btn9-blue') o.at.pc = { x: 1900, y: 820, w: 420, h: 150 }; });
    }
    return { ...P, device: 'phone', alt: { pc: { tiles: Q.tiles, w: Q.w, h: Q.h } }, objs };
  });
};

/* ---------------- お手本（2026-12）：星でがんばりを認める・ごほうびと休み ----------------
   スマホの並びで作ってある。パソコンにすると自動で並べる。文字は共通スタイル（st）を使う。 */
window.ISE_SAMPLES = (uid) => {
  const o = (id, x, y, ex = {}) => ({ uid: uid(), id, x, y, flip: false, spd: 1, role: '', ...ex });
  const T = (text, x, y, w, h, st, ex = {}) => o('ui-text', x, y, { w, h, text, st, ...ex });
  const water = () => Array.from({ length: 27 }, () => Array(40).fill(0));
  const page = (name, bg, objs, memo, rules) => ({ name, screen: 1, device: 'phone', bg, w: 40, h: 27, color: 1, tiles: water(), isl: 1, cam: { phone: { x: 832, y: 0 } }, objs, notes: { memo, rules } });
  const RED = '#b83a2e', GOLD = '#c98a12';
  // パソコンの並び：見出しはまんなか、そのあとは左と右の2列に分ける
  const pcLay = (P, cut1, cut2, dyR) => { P.objs.forEach((o) => { const L = { w: o.w, h: o.h, s: o.s };
    if (o.y < cut1) Object.assign(L, { x: o.x + 890, y: o.y }); else if (o.y < cut2) Object.assign(L, { x: o.x + 420, y: o.y + 40 }); else Object.assign(L, { x: o.x + 1380, y: o.y - dyR });
    Object.keys(L).forEach((k) => L[k] == null && delete L[k]); o.at = { pc: L }; }); return P; };

  // クエストクリア：どれくらい大変だったかを、自分の物差しで
  const faces = [['余裕', 2], ['ふつう', 4], ['がんばった', 6], ['限界だった', 8]];
  const star = page('お手本：クエストクリア', '#47aba9', [
    o('ui-banner', 60, 230, { w: 660, h: 900 }),
    o('ui-ribbon-red', 150, 130, { w: 480, h: 128, text: 'クエストクリア！', st: 'h1' }),
    T('皿洗い', 100, 330, 580, 64, 'h2'),
    T('どれくらい大変だった？', 100, 400, 580, 52, 'body'),
    ...faces.flatMap(([t, n], i) => [o(i === 3 ? 'ui2-btn9-yellow' : 'ui2-btn9-blue', 110 + (i % 2) * 290, 470 + Math.floor(i / 2) * 140, { w: 270, h: 120, text: `${t}\n★${n}`, st: i === 3 ? 'body' : 'btn' })]),
    T('★★★★★★★★', 100, 760, 580, 60, 'h2', { tc: GOLD }),
    T('疲れている日の皿洗いは、それだけで大仕事。', 100, 820, 580, 44, 'small'),
    T('相棒のおみやげ（今日はごきげん）', 100, 900, 580, 44, 'small', { ta: 'left' }),
    o('ui-icon03', 110, 950, { s: 0.75 }), T('金 ×3', 170, 950, 150, 48, 'body', { ta: 'left' }),
    o('ui-icon11', 340, 950, { s: 0.75 }), T('なかよし +8', 400, 950, 260, 48, 'body', { ta: 'left' }),
    o('ui-avatar05', 40, 1170, { s: 0.75 }),
    o('ui-paper', 250, 1180, { w: 490, h: 200, text: '限界だったのに、\nちゃんとやったんだね。\nえらいよ。今日はもう十分。', st: 'body', fx: 'bob' }),
    o('ui2-btn9-blue', 240, 1440, { w: 300, h: 110, text: '閉じる', st: 'btn', link: 'ホーム' }),
  ], '星は「お給料」じゃなくて「認める」ためのもの。拾い物はあまり増やさない（星8でも星1の3倍くらいまで）。', [
    { when: '顔のボタンを押したとき', then: '★の数が出て、相棒がその大変さに合わせたひとことを言う。星が多いほど、なかよし度が少し多く上がる' },
    { when: '★8が何日も続いたとき', then: '相棒が「最近ずっと大変そうだね。大丈夫？」と気づかう。責めない' },
    { when: '1日の★の合計が多い日', then: '相棒が「今日はもう十分だよ」と言う。ときどき「おやすみ券」をくれる' },
    { when: 'クエストをクリアしたとき（拾い物）', then: '金・木・肉は、相棒が気分で拾ってくる「おみやげ」。もらえるかは確率。認める（★・相棒のひとこと・なかよし度）は必ずある。3回続けてもらえなかったら次は必ずもらえる。相棒の機嫌は、こちらのがんばりとは関係なく日によって変わる' },
  ]);

  // ごほうびショップ：自分で決めたごほうびを買う。休みはいつでも無料
  const rewards = [['ケーキを買う', [['ui-icon03', 5]]], ['ゲーム1時間', [['ui-icon03', 3], ['ui-icon04', 2]]], ['欲しかった本', [['ui-icon03', 12]]]];
  const shop = page('お手本：ごほうびショップ', '#4a3527', [
    o('ui2-btn3-blue', 24, 30, { w: 300, h: 72, text: '　 島にもどる', st: 'btn', link: 'ホーム' }), o('ui-icon08', 40, 40, { s: 0.75, link: 'ホーム' }),
    o('ui-ribbon-yellow', 150, 116, { w: 480, h: 128, text: 'ショップ', st: 'h2' }),
    o('ui2-btn3-blue', 24, 266, { w: 360, h: 72, text: '島の飾り', st: 'btn' }),
    o('ui2-btn3-yellow', 396, 266, { w: 360, h: 72, text: 'ごほうび', st: 'body' }),
    o('ui2-carved3', 24, 362, { w: 732, h: 80 }),
    o('ui-icon03', 44, 370, { s: 1 }), T('12', 108, 370, 70, 64, 'body', { ta: 'left' }),
    o('ui-icon02', 180, 370, { s: 1 }), T('8', 244, 370, 60, 64, 'body', { ta: 'left' }),
    o('ui-icon04', 300, 370, { s: 1 }), T('5', 364, 370, 60, 64, 'body', { ta: 'left' }),
    T('冒険 214日目', 440, 370, 300, 64, 'small'),
    ...rewards.flatMap(([t, cost], i) => { const y = 480 + i * 150; let x = 80; return [
      o('ui-paper', 40, y, { w: 700, h: 132 }),
      T(t, 80, y + 22, 420, 48, 'body', { ta: 'left' }),
      ...cost.flatMap(([ic, n]) => { const a = [o(ic, x, y + 74, { s: 0.5 }), T('×' + n, x + 36, y + 74, 70, 32, 'small', { ta: 'left' })]; x += 120; return a; }),
      o('ui2-btn3-blue', 560, y + 30, { w: 160, h: 72, text: '買う', st: 'btn' }),
    ]; }),
    o('ui2-btn3-yellow', 220, 940, { w: 340, h: 72, text: '＋ ごほうびを足す', st: 'body' }),
    T('ごほうびと値段は、自分で決めます。', 40, 1020, 700, 40, 'small'),
    o('ui-paper', 40, 1100, { w: 700, h: 150, text: '休みは、ここでは買いません。\nホームや掲示板の「今日は休む」から、いつでも無料で。', st: 'small' }),
  ], '休みは買わせない（ショップには置かない。ホームと掲示板にある）。ごほうびは自分で値段を決める。島の飾りとはタブを分ける。', [
    { when: '「今日は休みの日にする」を押したとき', then: '相棒が「いいね、ゆっくりしよ」と言う。休みの日も冒険1日として数え、肉（休息の拾い物）がもらえる。コストはなし' },
    { when: 'おやすみ券をもらったとき', then: '★8が続いた日などに相棒がくれる。使うと次の日が休みの日になる' },
    { when: '「＋ ごほうびを足す」を押したとき', then: '名前と値段（金・木・肉の組み合わせ）を自分で決めて足せる' },
  ]);
  pcLay(star, 230, 1150, 760); pcLay(shop, 460, 1075, 640);
  // パソコンでは、戻るボタンは左上のまま
  shop.objs.slice(0, 2).forEach((o) => { o.at.pc.x -= 890; });
  return [star, shop];
};

/* ---------------- お手本（2026-12）：クエスト掲示板・クエストを書く ----------------
   モンハンの依頼書のように、掲示板に紙が貼ってある。カードは「ペア」にしてあるので、まとめて動く。
   スマホとパソコンの並びを、それぞれ持っている（at.pc）。 */
window.ISE_SAMPLES3 = (uid) => {
  // o2：スマホの位置 [x,y] と パソコンの位置 [x,y] を両方持つ物
  const o2 = (id, ph, pc, ex = {}) => { const o = { uid: uid(), id, x: ph[0], y: ph[1], flip: false, spd: 1, role: '', ...ex }; o.at = { pc: { x: pc[0], y: pc[1] } }; ['w', 'h', 's'].forEach((k) => ex[k] != null && (o.at.pc[k] = ex[k])); if (pc[2]) Object.assign(o.at.pc, pc[2]); return o; }; // pc[2]：パソコンだけの大きさ
  const T2 = (text, ph, pc, w, h, st, ex = {}) => o2('ui-text', ph, pc, { w, h, text, st, ...ex });
  const page = (name, bg, objs, memo, rules) => ({ name, screen: 1, device: 'phone', bg, w: 40, h: 27, color: 1, tiles: Array.from({ length: 27 }, () => Array(40).fill(0)), isl: 1, cam: { phone: { x: 832, y: 0 } }, objs, notes: { memo, rules } });
  const RED = '#b83a2e', DARK = '#4a3527', GOLD = '#c98a12';
  // 依頼書（カード）1枚：左上の位置をスマホ・パソコンそれぞれ
  const CW = 345, CH = 540;
  const card = (ph, pc, q) => {
    const g = uid(), at = (dx, dy) => [[ph[0] + dx, ph[1] + dy], [pc[0] + dx, pc[1] + dy]];
    const A = (id, dx, dy, ex = {}) => o2(id, ...at(dx, dy), { grp: g, ...ex }), TT = (t, dx, dy, w, h, st, ex = {}) => A('ui-text', dx, dy, { w, h, text: t, st, ...ex });
    let lx = 40;
    return [
      A(q.paper, 0, 0, { w: CW, h: CH }),
      A('ui-tbtn-round-red', 18, 14, { s: 0.4 }), A('ui-tbtn-round-red', CW - 44, 14, { s: 0.4 }),
      TT('★'.repeat(q.stars) + '☆'.repeat(8 - q.stars), 20, 46, CW - 40, 40, 'h2', { tc: q.dark ? '#f3e7c4' : RED }),
      A(q.tag, 40, 92, { w: CW - 80, h: 50, text: q.label, st: 'small', tc: '#fff' }),
      TT(q.title, 20, 150, CW - 40, 60, 'h2', q.dark ? { tc: '#f3e7c4' } : {}),
      TT('━━━ ◆ ━━━', 20, 208, CW - 40, 30, 'small', { tc: q.dark ? GOLD : RED }),
      A('ui-wood-slot', (CW - 110) / 2, 244, { s: 0.57 }), A(q.icon, (CW - 64) / 2, 268, { s: 1 }),
      TT('- - - - - - - - - - - - -', 20, 370, CW - 40, 24, 'small', { tc: q.dark ? '#a89a7a' : '#a08a6a' }),
      TT('拾えるもの', 36, 398, 130, 34, 'small', { ta: 'left', tc: q.dark ? GOLD : RED }),
      ...q.loot.flatMap(([ic, n]) => { const a = [A(ic, lx + 130, 398, { s: 0.5 }), TT('×' + n, lx + 164, 398, 60, 34, 'small', { ta: 'left', ...(q.dark ? { tc: '#f3e7c4' } : {}) })]; lx += 90; return a; }),
      TT('期限', 36, 440, 80, 34, 'small', { ta: 'left', tc: q.dark ? GOLD : RED }),
      TT(q.limit, 116, 440, CW - 140, 34, 'small', { ta: 'left', ...(q.dark ? { tc: '#f3e7c4' } : {}) }),
      ...(q.fx ? [A('ui-tbtn-round-red', CW - 60, 470, { s: 0.75, text: '!', ts: 30, tc: '#fff', fx: 'pulse' })] : []),
    ];
  };
  const Q = [
    { paper: 'ui-paper-sp', dark: 1, stars: 5, tag: 'ui-sribbon1-red', label: '今日中・務め', title: '書類を出す', icon: 'ui-icon05', loot: [['ui-icon03', 2]], limit: '今日の18時まで', fx: 1 },
    { paper: 'ui-paper', stars: 3, tag: 'ui-sribbon1-blue', label: 'デイリー・暮らし', title: '皿洗い', icon: 'ui-icon01', loot: [['ui-icon02', 1]], limit: '毎日' },
    { paper: 'ui-scroll2', stars: 1, tag: 'ui-sribbon1-yellow', label: '休息', title: '宿屋で休む', icon: 'ui-icon12', loot: [['ui-icon04', 2]], limit: 'いつでも' },
  ];
  const PCX = (i) => 450 + i * (CW + 60), PCY = 520, PHX = (i) => (i % 2 ? 405 : 30), PHY = (i) => (i < 2 ? 430 : 1000);
  const board = page('お手本：クエスト掲示板', '#3b2a20', [
    o2('ui2-btn3-blue', [24, 26], [40, 40], { w: 300, h: 72, text: '　 島にもどる', st: 'btn', link: 'お手本：ホーム' }), o2('ui-icon08', [40, 36], [56, 50], { s: 0.75, link: 'お手本：ホーム' }),
    o2('ui2-carved3', [24, 116], [914, 40], { w: 732, h: 84, text: '2026/12/04（金）', st: 'h2' }),
    o2('ui2-btn3-yellow', [24, 214], [914, 150], { w: 232, h: 72, text: '今日', st: 'body' }),
    o2('ui2-btn3-blue', [274, 214], [1164, 150], { w: 232, h: 72, text: '1週間', st: 'btn' }),
    o2('ui2-btn3-blue', [524, 214], [1414, 150], { w: 232, h: 72, text: 'メモ', st: 'btn' }),
    o2('ui-sribbon2-blue', [24, 306], [540, 250], { w: 470, h: 74, text: '今日の★ 合計 9。いいペースだよ', st: 'small', tc: '#fff' }),
    o2('ui2-btn3-blue', [506, 306], [1030, 250], { w: 250, h: 74, text: '今日は休む', st: 'btn' }),
    o2('ui-paper', [24, 306], [1300, 246, { w: 720, h: 80 }], { w: 1, h: 1, hide: true, text: 'おやすみ券 1枚（相棒がくれた）', st: 'small' }),
    o2('ui-wood', [10, 396], [380, 450, { w: 1800, h: 680 }], { w: 760, h: 1210 }),
    ...Q.flatMap((q, i) => card([PHX(i), PHY(i)], [PCX(i), PCY], q)),
    // 4つ目の場所：クエストを書く
    o2('ui-slots', [PHX(3), PHY(3)], [PCX(3), PCY], { w: CW, h: CH, text: '＋\nクエストを書く', st: 'h2', link: 'お手本：クエストを書く' }),
    T2('今日のクエストは、日付が変わると片づきます。\n「くり返す」にしたものは、次の日も貼り出されます。', [20, 1610], [910, 1170], 740, 70, 'small', { tc: '#f3e7c4' }),
  ], 'モンハンの依頼書のように、掲示板に紙を貼る見た目。★は「見こみの大変さ」（自分の物差し）。クリアしたときに変えられる。拾い物は金・木・肉。今日中は黒い紙、休息は巻物。', [
    { when: '依頼書を押したとき', then: '紙が少し大きくなって、クリア・書き直す・消すが出る' },
    { when: 'クリアしたとき', then: '紙にハンコが押されて、「お手本：クエストクリア」の画面になる（どれくらい大変だったか、を聞く）' },
    { when: '「＋ クエストを書く」を押したとき', then: '「お手本：クエストを書く」の画面を開く' },
    { when: '日付が変わったとき', then: '今日のクエストは片づく。くり返すものだけ、新しい紙で貼り出される。終わらなかったものも責めない（「また今度」の箱に入るだけ）' },
  ]);

  // クエストを書く：なにを・いつまで・ジャンル・大変さ（見こみ）
  const chip = (id, ph, pc, w, text, st, ex = {}) => o2(id, ph, pc, { w, h: 72, text, st, ...ex });
  const L = (t, ph, pc) => T2(t, ph, pc, 640, 44, 'small', { ta: 'left', tc: DARK });
  const write = page('お手本：クエストを書く', '#3b2a20', [
    o2('ui2-btn-blue', [28, 40], [40, 40], { s: 1.25, link: 'お手本：クエスト掲示板' }), o2('ui-icon09', [40, 52], [52, 52], { s: 0.875, link: 'お手本：クエスト掲示板' }),
    o2('ui-ribbon-red', [150, 36], [1030, 30], { w: 480, h: 128, text: 'クエストを書く', st: 'h1' }),
    o2('ui-scroll', [24, 180], [300, 190, { w: 1960, h: 1040 }], { w: 732, h: 1230 }),
    L('なにをする？', [80, 250], [370, 270]),
    o2('ui-paper', [70, 300], [360, 320], { w: 640, h: 96, text: '皿洗い', st: 'h2', ta: 'left', pad: 32 }),
    L('いつまで？', [80, 430], [370, 450]),
    chip('ui2-btn3-yellow', [70, 480], [360, 500], 200, '今日中', 'body'), chip('ui2-btn3-blue', [290, 480], [580, 500], 200, '毎日', 'btn'), chip('ui2-btn3-blue', [510, 480], [800, 500], 200, '今週', 'btn'),
    L('ジャンル', [80, 590], [370, 610]),
    ...[['務め', 'ui-icon05'], ['暮らし', 'ui-icon01'], ['休息', 'ui-icon12']].flatMap(([t, ic], i) => [
      o2(i === 1 ? 'ui2-btn9-yellow' : 'ui2-btn9-blue', [70 + i * 220, 640], [360 + i * 220, 660], { w: 200, h: 120 }),
      o2(ic, [70 + i * 220 + 22, 668], [360 + i * 220 + 22, 688], { s: 1 }),
      T2(t, [70 + i * 220 + 86, 668], [360 + i * 220 + 86, 688], 100, 64, i === 1 ? 'body' : 'btn', { ta: 'left' }),
    ]),
    // ここから右の列（パソコン）
    L('どれくらい大変そう？（あとで変えられる）', [80, 800], [1470, 270]),
    ...[['余裕', 2], ['ふつう', 4], ['がんばる', 6], ['大仕事', 8]].map(([t, n], i) => chip(i === 1 ? 'ui2-btn3-yellow' : 'ui2-btn3-blue', [70 + (i % 2) * 330, 850 + Math.floor(i / 2) * 90], [1460 + (i % 2) * 330, 320 + Math.floor(i / 2) * 90], 310, `${t}  ★${n}`, i === 1 ? 'body' : 'btn')),
    T2('★★★★☆☆☆☆', [80, 1040], [1470, 500], 640, 56, 'h2', { tc: RED }),
    o2('ui-tbtn-square-blue', [80, 1110], [1470, 580], { s: 0.75 }), T2('✓', [80, 1110], [1470, 580], 48, 48, 'btn'),
    T2('毎日くり返す', [144, 1110], [1534, 580], 400, 48, 'body', { ta: 'left' }),
    o2('ui2-btn9-blue', [190, 1200], [1580, 680], { w: 400, h: 120, text: '掲示板に貼る', st: 'btn', link: 'お手本：クエスト掲示板' }),
    o2('ui-avatar05', [30, 1470], [1400, 880], { s: 0.6 }),
    o2('ui-paper', [200, 1480], [1580, 890], { w: 550, h: 150, text: '大変さは、そのときの\n自分の物差しでいいよ。', st: 'body', fx: 'bob' }),
  ], '入力はできるだけ少なく。「なにを」だけ書けば貼れる。ほかは初期値（今日中・前と同じジャンル・★はいつもの値）。', [
    { when: '「掲示板に貼る」を押したとき', then: '紙が掲示板にぺたっと貼られる動き。書いたのが★6以上なら、相棒が「大物だね」とひとこと' },
    { when: 'なにをするか、だけ書いたとき', then: 'ほかは初期値のまま貼れる（今日中・前と同じジャンル・★はこれまでの平均）' },
  ]);
  return [board, write];
};

// 全部のお手本を「お手本：〇〇」として、スマホとパソコンの並びつきで（行き先も お手本どうしに）
window.ISE_ALL_SAMPLES = (uid) => {
  const base = window.ISE_PAGES(uid), map = {};
  base.forEach((P) => (map[P.name] = 'お手本：' + P.name));
  const all = [...base.map((P) => ({ ...P, name: map[P.name] })), ...window.ISE_SAMPLES(uid), ...window.ISE_SAMPLES3(uid)];
  map['ホーム'] = 'お手本：ホーム';
  all.forEach((P) => P.objs.forEach((o) => { if (o.link && map[o.link]) o.link = map[o.link]; if (P.name === 'お手本：ホーム' && o.link === 'お手本：クエストの紙') o.link = 'お手本：クエスト掲示板'; }));
  return all;
};
