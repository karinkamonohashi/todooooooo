const fs = require('fs'), path = require('path');
// 構成図（docs/readme/architecture*.png）を作る。
// 作り方：npm pack lucide-static@1.95.0 simple-icons@16.41.0 を ./pk に展開 → node gen.js → node shot.js 2
// （light.png・dark.png ができる。Playwright と、Google Fonts を読むためのネットが必要）
const PK = process.env.PK || path.resolve(__dirname, 'pk');
const L = (n) => fs.readFileSync(`${PK}/lucide-static-1.95.0/package/icons/${n}.svg`, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/class="[^"]*"/, '').replace(/width="24"/, 'width="30"').replace(/height="24"/, 'height="30"').replace(/stroke="currentColor"/, 'stroke="var(--ico)"').replace(/stroke-width="2"/, 'stroke-width="1.6"');
const S = (n, color, size = 30) => fs.readFileSync(`${PK}/simple-icons-16.41.0/package/icons/${n}.svg`, 'utf8').replace('<svg ', `<svg width="${size}" height="${size}" fill="${color}" `);
const W = 1760, H = 800;
// ノード
const N = {
  user: { x: 80, y: 370, ic: L('user'), t: '利用者', s: 'スマホ / PC' },
  app: { x: 310, y: 370, ic: S('javascript', '#F0DB4F'), t: 'app.js', s: '画面・クエスト・相棒' },
  eng: { x: 240, y: 150, ic: L('brush'), t: 'editor.js', s: 'Canvas に島と UI を描く' },
  ls: { x: 380, y: 150, ic: L('hard-drive'), t: 'localStorage', s: 'スマホの中の記録' },
  build: { x: 1020, y: 150, ic: L('hammer'), t: 'Workers Builds', s: 'main から自動ビルド' },
  wk: { x: 1020, y: 370, ic: S('cloudflareworkers', '#F38020'), t: 'Cloudflare Workers', s: '画面の配信と /api' },
  gh: { x: 1420, y: 150, ic: S('github', 'var(--gh)'), t: 'GitHub', s: 'リポジトリ・main' },
  ed: { x: 1580, y: 150, ic: L('map'), t: '島づくりエディタ', s: '画面のレイアウトを作る' },
  gem: { x: 1420, y: 370, ic: L('sparkles'), t: 'Gemma 3 12B', s: 'ふりかえりの手紙' },
  lla: { x: 1580, y: 370, ic: L('sparkles'), t: 'Llama 3.3 70B', s: 'うまくいかない時の予備' },
  pk: { x: 200, y: 640, ic: L('scan-face'), t: 'パスキー', s: 'Face ID でログイン' },
  pwa: { x: 340, y: 640, ic: L('smartphone'), t: 'ホーム画面に追加', s: '全画面・オフライン' },
  auth: { x: 860, y: 640, ic: L('key-round'), t: 'auth', s: 'パスキー・ログインの印' },
  rec: { x: 1000, y: 640, ic: L('database'), t: 'u:<id>', s: '人ごとの記録' },
  ts: { x: 1220, y: 640, ic: L('swords'), t: 'Tiny Swords', s: '島・人・UI の絵' },
  font: { x: 1360, y: 640, ic: L('type'), t: '文字', s: '梅干雑メモ・Google Fonts' },
  snd: { x: 1500, y: 640, ic: L('music'), t: 'BGM・効果音', s: '時間帯で変わる曲' },
};
const G = [
  { x: 150, y: 62, w: 320, h: 428, c: 'blue', ic: L('globe'), t: 'ブラウザ（アプリの画面）' },
  { x: 900, y: 62, w: 240, h: 428, c: 'cf', ic: S('cloudflare', '#F38020', 18), t: 'Cloudflare・公開' },
  { x: 1300, y: 62, w: 370, h: 208, c: 'gray', ic: S('github', 'var(--gh)', 18), t: '開発' },
  { x: 1300, y: 282, w: 370, h: 208, c: 'cf', ic: S('cloudflare', '#F38020', 18), t: 'Cloudflare・Workers AI' },
  { x: 110, y: 502, w: 320, h: 258, c: 'blue', ic: L('smartphone'), t: '端末の機能', dash: 1 },
  { x: 760, y: 502, w: 340, h: 258, c: 'cf', ic: S('cloudflare', '#F38020', 18), t: 'Durable Objects（SQLite）' },
  { x: 1130, y: 502, w: 460, h: 258, c: 'or', ic: L('package'), t: '素材（dist-pwa に同梱）', dash: 1 },
];
const T = 60, h = T / 2;
// 線：[点の列, 色, 破線, 矢印, ラベル, ラベル位置]
const E = [
  [[[N.user.x + h + 6, 370], [N.app.x - h - 6, 370]], 'main'],
  [[[N.app.x - 20, 370 - h - 6], [N.app.x - 20, 150 + h + 58]], 'line'],
  [[[N.app.x + 20, 370 - h - 6], [N.app.x + 20, 150 + h + 58]], 'line'],
  [[[N.app.x + h + 6, 370], [N.wk.x - h - 6, 370]], 'main', '画面・絵・音 ／ /api', [660, 358]],
  [[[N.wk.x + h + 6, 370], [N.gem.x - h - 6, 370]], 'main', 'env.AI', [1220, 358]],
  [[[N.gem.x + h + 6, 370], [N.lla.x - h - 6, 370]], 'dash', 'だめなら', [1500, 358]],
  [[[N.gh.x - h - 6, 150], [N.build.x + h + 6, 150]], 'dash', 'push main', [1220, 138]],
  [[[N.ed.x - h - 6, 150], [N.gh.x + h + 6, 150]], 'dash', 'app-pages.js', [1500, 138]],
  [[[N.build.x, 150 + h + 58], [N.build.x, 370 - h - 6]], 'dash', 'build-pwa.py → deploy', [1030, 278], 'start'],
];
// 下の枝（バス）
const bus = (fromX, fromY, busY, xs, label, lx) => {
  const out = [[[[fromX, fromY], [fromX, busY]], 'line0']];
  const mn = Math.min(fromX, ...xs), mx = Math.max(fromX, ...xs);
  out.push([[[mn, busY], [mx, busY]], 'line0']);
  xs.forEach((x) => out.push([[[x, busY], [x, 640 - h - 6]], 'line']));
  out.push([[[0, 0], [0, 0]], 'none', label, [lx, busY + 18]]);
  return out;
};
E.push(...bus(N.app.x, 370 + h + 58, 548, [N.pk.x, N.pwa.x], 'ログイン・PWA', 255));
E.push(...bus(N.wk.x, 370 + h + 58, 548, [N.auth.x, N.rec.x], 'ログイン・保管', 930));
E.push(...bus(N.wk.x, 548, 548, [N.ts.x, N.font.x, N.snd.x], '絵・文字・音', 1290));

function html(dark) {
  const v = dark
    ? { bg: '#0f1216', grid: '#1a1f26', tile: '#191d23', tb: '#2b313a', tx: '#e8eaed', sub: '#9aa0a6', ico: '#d2d6db', gh: '#f0f3f6', main: '#5aa0ff', line: '#8b9299',
        blue: ['#3b6fb8', 'rgba(70,130,220,.06)', '#7fb0ff'], cf: ['#b8631f', 'rgba(243,128,32,.05)', '#ffad66'], gray: ['#4b525c', 'rgba(150,160,170,.05)', '#c4c9cf'], or: ['#a0663a', 'rgba(230,150,90,.04)', '#f0a868'] }
    : { bg: '#ffffff', grid: '#eef0f3', tile: '#ffffff', tb: '#dfe3e8', tx: '#202124', sub: '#6b7075', ico: '#3c4043', gh: '#181717', main: '#1a73e8', line: '#5f6368',
        blue: ['#8ab4f8', 'rgba(66,133,244,.04)', '#1a73e8'], cf: ['#f6a35c', 'rgba(243,128,32,.035)', '#c25e0c'], gray: ['#bcc3cb', 'rgba(120,130,140,.035)', '#3c4043'], or: ['#f0b88a', 'rgba(240,150,80,.03)', '#c26a1e'] };
  const groups = G.map((g) => { const [b, f, t] = v[g.c]; return `<div class="g" style="left:${g.x}px;top:${g.y}px;width:${g.w}px;height:${g.h}px;border:1.4px ${g.dash ? 'dashed' : 'solid'} ${b};background:${f}"><div class="gh" style="color:${t}"><span class="gi" style="--ico:${t}">${g.ic}</span>${g.t}</div></div>`; }).join('');
  const nodes = Object.values(N).map((n) => `<div class="n" style="left:${n.x - h}px;top:${n.y - h}px"><div class="tile">${n.ic}</div><div class="t">${n.t.replace(/</g, '&lt;')}</div><div class="s">${n.s}</div></div>`).join('');
  const col = { main: v.main, dash: v.line, line: v.line, line0: v.line };
  let svg = '', labels = '';
  for (const [pts, k, lab, lp, anchor] of E) {
    if (k !== 'none') {
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
      svg += `<path d="${d}" fill="none" stroke="${col[k]}" stroke-width="${k === 'main' ? 1.8 : 1.4}" ${k === 'dash' ? 'stroke-dasharray="5 5"' : ''} ${k === 'line0' ? '' : `marker-end="url(#a-${k === 'main' ? 'm' : 'l'})"`}/>`;
    }
    if (lab) labels += `<div class="lab" style="left:${lp[0]}px;top:${lp[1] - 9}px;color:${k === 'main' ? v.main : v.sub};${anchor === 'start' ? '' : 'transform:translateX(-50%);'}${k === 'main' || k === 'dash' ? '' : 'background:transparent;'}">${lab}</div>`;
  }
  const mk = (id, c) => `<marker id="a-${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700&family=M+PLUS+1+Code:wght@400&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;position:relative;overflow:hidden;background:${v.bg};
 background-image:linear-gradient(${v.grid} 1px,transparent 1px),linear-gradient(90deg,${v.grid} 1px,transparent 1px);background-size:22px 22px;
 font-family:'Noto Sans JP',sans-serif;color:${v.tx};--ico:${v.ico};--gh:${v.gh}}
.g{position:absolute;border-radius:10px}
.gh{position:absolute;left:12px;top:10px;font-size:13px;font-weight:700;display:flex;align-items:center;gap:7px}
.gi svg{width:18px;height:18px;display:block}
.n{position:absolute;width:${T}px}
.tile{width:${T}px;height:${T}px;border-radius:13px;background:${v.tile};border:1px solid ${v.tb};display:flex;align-items:center;justify-content:center;box-shadow:0 1px 2px rgba(0,0,0,${dark ? .4 : .06})}
.t{position:absolute;left:50%;transform:translateX(-50%);top:${T + 9}px;white-space:nowrap;font-size:14px;font-weight:700}
.s{position:absolute;left:50%;transform:translateX(-50%);top:${T + 30}px;white-space:nowrap;font-size:10.5px;color:${v.sub};font-family:'M PLUS 1 Code',monospace;letter-spacing:.02em}
.lab{position:absolute;font-family:'M PLUS 1 Code',monospace;font-size:11.5px;white-space:nowrap;padding:0 6px;background:${v.bg}}
svg.e{position:absolute;left:0;top:0}
</style></head><body>${groups}<svg class="e" width="${W}" height="${H}"><defs>${mk('m', v.main)}${mk('l', v.line)}</defs>${svg}</svg>${labels}${nodes}</body></html>`;
}
fs.writeFileSync('light.html', html(false)); fs.writeFileSync('dark.html', html(true));
