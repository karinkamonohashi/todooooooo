/* 島づくりエディタ：お手本のページ（スマホ 390×844 の2倍＝780×1688 で作っている）
   UI部品の x,y は左上。島の物（建物・人・動物など）の x,y は足もと。 */
window.ISE_PAGES = (uid) => {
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
    T('この月の記録', 60, 1108, 660, 56, 32, { ta: 'left', tc: DARK, pad: 0 }),
    ...[['務め', 'ui-icon05', 34, '1回'], ['暮らし', 'ui-icon01', 67, '2回'], ['休息', 'ui-icon12', 67, '2回']].flatMap(([t, ic, v, n], i) => [
      o(ic, 64, 1180 + 88 * i, { s: 1 }),
      T(t, 140, 1180 + 88 * i, 140, 64, 30, { ta: 'left', tc: DARK, pad: 0 }),
      o('ui-bar-big', 270, 1182 + 88 * i, { w: 360, h: 60, val: v }),
      T(n, 630, 1180 + 88 * i, 100, 64, 28, { tc: DARK }),
    ]),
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
    shelf.push(o(id, x, y, { s, ...ex }));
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
