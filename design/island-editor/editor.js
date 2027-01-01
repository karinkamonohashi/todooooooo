/* 島づくりエディタ（Tiny Swords） */
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (t) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
const APPMODE = window.ISE_APP || null, LSP = APPMODE ? 'todo.ed.' : 'ise.'; // アプリとして動かすとき（app.html）
const ls = { get(k, d) { try { const v = localStorage.getItem(LSP + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(LSP + k, JSON.stringify(v)); } catch (e) {} } };
const TILE = 64, WATER = '#47aba9';
const ROLES = [['', 'なし'], ['quest', '今日のクエスト'], ['rest', '休む場所'], ['hero', '相棒'], ['chest', '宝箱（ごほうび）'], ['map', '地図への道']];
const ROLE_TXT = { quest: '今日のクエスト', rest: 'ひと休み', hero: '相棒', chest: 'ごほうび', map: '地図' };
const COLORS = { blue: '青', red: '赤', yellow: '黄', purple: '紫', black: '黒' };
// 動きの名前（日本語）
const AN = { idle: '待機', run: '走る', eat: '草を食べる', bounce: 'はねる', shine: '光る', spawn: 'ぽんっと出る', noshadow: '影なし', chop: '切られる', stump: '切り株', attack1: '攻撃1', attack2: '攻撃2', guard: '守る', shoot: '矢を射る', heal: '回復', throw: '投げる', peek: 'のぞく', hide: 'かくれる', boom: '爆発', boom2: '爆発2', fade: '消える', stuck: '刺さる', idle_carry: '運ぶ（待機）', run_carry: '運ぶ（走る）' };
const TOOLS = { axe: '斧', gold: '金', hammer: 'ハンマー', knife: 'ナイフ', meat: '肉', pickaxe: 'つるはし', wood: 'まき' };
const DIRS = { right: '右', up: '上', down: '下', upright: '右上', downright: '右下' };
const anName = (k) => AN[k] || k.replace(/^(idle|run|work|attack|guard|shoot)_(\w+?)(2?)$/, (m, a, b, two) => `${{ idle: '待機', run: '走る', work: '作業', attack: '攻撃', guard: '守る', shoot: '射る' }[a]}・${TOOLS[b] || DIRS[b] || b}${two ? '2' : ''}`);
const cv = $('cv'); let ctx = cv.getContext('2d'); // let：まとめて薄くする時だけ、別の紙に描く（beginRun）

/* ---------- 状態 ---------- */
let CAT = [], IMG = {};
let S = null, PAGES = [], pageI = 0;
let mode = 'place', brush = 1, zoom = 1, grid = true, sel = null, placing = null, drag = null, painting = false, hover = null, tab = '建物';
const undo = [], redo = [];
let stage = { on: false, lv: 1, bought: false };
const unlockOf = (o) => (o.role === 'quest' || o.role === 'hero' ? 'start' : o.unlock || 'start');
const isOpen = (o) => { const u = unlockOf(o); return !stage.on || u === 'start' || (u === 'lv' && stage.lv >= (o.lv || 1)) || (u === 'shop' && stage.bought && stage.lv >= (o.lv || 1)); };
let redoBak = [];
const snapshot = () => { undo.push(JSON.stringify(S)); if (undo.length > 80) undo.shift(); redoBak = redo.splice(0); };
const uid = () => Math.random().toString(36).slice(2, 9);
const catOf = (id) => CAT.find((c) => c.id === id);
const actOf = (o, c) => o.act || (c.kind === 'char' ? (o.wander > 0 ? 'wander' : 'stay') : 'stay');

// 画面の大きさ（ドットがくっきり見えるよう、実際の2倍で作る）
const DEVICES = { phone: { w: 780, h: 1688, label: 'スマホ', size: '390×844' }, pc: { w: 2560, h: 1440, label: 'パソコン', size: '1280×720' } };
const devOf = (P) => DEVICES[(P && P.device) || 'phone'];
// 文字の種類（Google Fonts と、梅干雑メモ）
const FONTS = [
  ['M PLUS Rounded 1c', 'まる文字（いつもの）', 800], ['umeboshi', '梅干雑メモ（手書き）', 400], ['DotGothic16', 'ドット文字', 400],
  ['Zen Maru Gothic', 'やさしい丸', 700], ['Kiwi Maru', 'キウイ丸', 500], ['Mochiy Pop One', 'もちっとポップ', 400], ['Hachi Maru Pop', 'はちまるポップ', 400],
  ['Yusei Magic', 'マジック書き', 400], ['Klee One', 'えんぴつ（クレー）', 600], ['RocknRoll One', 'ロックンロール', 400], ['Dela Gothic One', '太い見出し', 400], ['Kaisei Decol', '昔の本っぽい', 700],
];
const FONT_W = Object.fromEntries(FONTS.map((f) => [f[0], f[2]]));
const fontReq = new Set();
function fontCss(fam, size) { if (!fontReq.has(fam) && document.fonts) { fontReq.add(fam); document.fonts.load(`${FONT_W[fam] || 400} 32px "${fam}"`, 'あア漢A1').catch(() => {}); } return `${FONT_W[fam] || 400} ${size}px "${fam}", "M PLUS Rounded 1c", sans-serif`; }
// 時間帯（色味）
// ---- アプリ共通の設定（全部のページで同じ）：マス目の大きさ・基本の文字・文字スタイル・マイ部品 ----
const deep = (x) => JSON.parse(JSON.stringify(x));
const APP_DEF = { grid: 1, font: 'M PLUS Rounded 1c', styles: [
  { sid: 'h1', name: '大見出し', font: '', tc: '#fff', ts: { phone: 44, pc: 46 } },
  { sid: 'h2', name: '見出し', font: '', tc: '#4a3527', ts: { phone: 34, pc: 36 } },
  { sid: 'body', name: '本文', font: '', tc: '#4a3527', ts: { phone: 28, pc: 30 } },
  { sid: 'small', name: '小さい文字', font: '', tc: '#4a3527', ts: { phone: 22, pc: 22 } },
  { sid: 'btn', name: 'ボタン', font: '', tc: '#fff', ts: { phone: 30, pc: 32 } },
], presets: [] };
let APP = Object.assign(deep(APP_DEF), ls.get('app', {}));
const saveApp = () => ls.set('app', APP);
const curDev = (P = S) => (P && P.screen ? P.device || 'phone' : 'phone');
const styleOf = (o) => o.st && APP.styles.find((x) => x.sid === o.st);
const TC = { '#4a3527': 'こげ茶', '#fff': '白', '#fff4dc': 'クリーム', '#f3e7c4': '金', '#3b3346': '黒', '#b83a2e': '赤' };
// マイ部品：大きさと見た目をひな形にして、同じ部品は全部のページでつながる
const P_COMMON = ['id', 'fx', 'pad', 'ta', 'st', 'font', 'tc', 'layer', 'anim', 'flip'], P_LAY = ['w', 'h', 's', 'ts'];
const presetOf = (o) => o && o.preset && APP.presets.find((p) => p.pid === o.preset);
const pickK = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] != null).map((k) => [k, o[k]]));
function applyPreset(x, p, P) {
  P_COMMON.forEach((k) => { if (p.common[k] != null) x[k] = p.common[k]; else if (k !== 'id') delete x[k]; });
  const d = curDev(P);
  Object.entries(p.lay).forEach(([dv, L]) => { const t = dv === d ? x : ((x.at = x.at || {})[dv] = x.at[dv] || {}); P_LAY.forEach((k) => { if (L[k] != null) t[k] = L[k]; else delete t[k]; }); });
}
function pullPreset(o) { const p = presetOf(o); if (!p) return; p.common = pickK(o, P_COMMON); p.lay[curDev()] = pickK(o, P_LAY); saveApp(); PAGES.forEach((P) => P.objs.forEach((x) => { if (x !== o && x.preset === p.pid) { applyPreset(x, p, P); RT.delete(x.uid); } })); }
function syncPresets() { PAGES.forEach((P) => P.objs.forEach((x) => { const p = presetOf(x); if (p) applyPreset(x, p, P); else if (x.preset) delete x.preset; })); }
function makePreset(o) {
  const c = catOf(o.id), name = prompt('マイ部品の名前（ほかのページでも、この大きさ・見た目で置けます）', o.text ? String(o.text).split('\n')[0].slice(0, 12) : c.label.replace(/（.*/, ''));
  if (name == null) return; snapshot();
  const p = { pid: uid(), name: name.trim() || c.label, common: pickK(o, P_COMMON), lay: { [curDev()]: pickK(o, P_LAY) } };
  APP.presets.push(p); o.preset = p.pid; saveApp(); renderTabs(); afterChange(); toast(`マイ部品「${p.name}」にしました`);
}
function pairRow(o) {
  return `<h3>ペア・ロック</h3><div class="row">${o.grp ? `<button onclick="window.__ise_unpair()">⛓ ペアを解除（${groupOf(o).length}個）</button>` : `<button onclick="window.__ise_pairmode()">🔗 ペアにする相手をえらぶ</button>`}<button onclick="window.__ise_lock()" class="${o.lock ? 'on' : ''}">${o.lock ? '🔒 ロック中' : '🔒 ロックする'}</button></div><p>右クリックでも同じことができます。ペアはまとめて動きます。ロックすると動かせなくなります。</p>`;
}
window.__ise_unpair = () => unpair(sel); window.__ise_lock = () => sel && setLock(sel, !sel.lock);
window.__ise_pairmode = () => { pairMode = true; multi.clear(); hintText(); toast('ペアにする物をクリックしてください（Enter か 右クリックで決定）'); };
function presetRow(o) {
  const p = presetOf(o);
  return p ? `<h3>マイ部品</h3><p>「${esc(p.name)}」とつながっています。大きさや見た目を変えると、全部のページの「${esc(p.name)}」が同じに変わります（位置と文字はそれぞれ）。</p><div class="row"><button onclick="window.__ise_unlink()">つながりを切る（この物だけにする）</button></div>`
    : `<h3>マイ部品</h3><div class="row"><button onclick="window.__ise_mkpreset()">この大きさ・見た目をマイ部品にする</button></div><p>左の「★ マイ部品」から、ほかのページにも同じ大きさで置けます。</p>`;
}
window.__ise_mkpreset = () => sel && makePreset(sel);
window.__ise_unlink = () => { if (!sel) return; snapshot(); delete sel.preset; afterChange(); };
const TIMES = { day: '昼', morning: '朝', evening: '夕方', night: '夜', auto: '今の時刻' };
function timeNow() { const h = new Date().getHours(); return h >= 5 && h < 9 ? 'morning' : h >= 9 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night'; }
const BGS = { '#47aba9': '海', '#6fa64a': '草', '#e9dcb8': '紙', '#4a3527': '木', '#2b2f45': '夜', '#1d1b18': '黒' };
const UIFX = { '': 'なし', bob: 'ふわふわ', pulse: 'どきどき（お知らせ）', sway: 'ゆらゆら（つり下げ）', blink: 'ちかちか' };
const isScreen = () => !!(S && S.screen);
// スクロール：ページの長さは「何画面ぶんか」（画面ごと）。編集中は長いページ全体、お試しはスマホの画面1つぶんの窓でスクロール
let playScroll = 0;
const screensOf = (P = S) => (P && P.screen && P.screens && P.screens[P.device || 'phone']) || 1;
let VH = 0; // アプリ：横に広い画面で、窓の高さが低いときに見せる高さ（0＝いつもの高さ）。字が小さくなりすぎないように
const viewH = () => VH || devOf(S).h;
const pageH = () => Math.round(devOf(S).h * screensOf());
const pxW = () => (isScreen() ? devOf(S).w : S.w * TILE), pxH = () => (isScreen() ? (mode === 'play' ? viewH() : pageH()) : S.h * TILE);
const scrollMax = () => (isScreen() ? Math.max(0, pageH() - viewH()) : 0);
const SY = () => (mode === 'play' && isScreen() ? playScroll : 0);
function fixPage(P) {
  P.objs = (P.objs || []).filter((o) => catOf(o.id));
  if (P.screen && !P.isl) toIslandLayer(P);
  if (!P.notes) P.notes = { memo: '', rules: [] };
  return P;
}
// ---- 島レイヤー：画面のページの島は、画面とは別の広い島（40×27マス）。スマホとパソコンで同じ島を、見える場所（カメラ）だけ変えて見せる ----
const ISL_W = 40, ISL_H = 27;
function toIslandLayer(P) {
  const cur = P.device || 'phone', d = DEVICES[cur], cw = Math.ceil(d.w / TILE), ch = Math.ceil(d.h / TILE);
  const ox = Math.max(0, Math.floor((ISL_W - cw) / 2)), oy = Math.max(0, Math.floor((ISL_H - ch) / 2));
  const old = P.tiles || [[0]];
  P.tiles = Array.from({ length: ISL_H }, (_, y) => Array.from({ length: ISL_W }, (_, x) => (old[y - oy] && old[y - oy][x - ox]) || 0)); P.w = ISL_W; P.h = ISL_H;
  // 片方の画面だけにあった島の物（パソコンのお手本の島など）は、島がひとつになるので外す
  P.objs = P.objs.filter((o) => catOf(o.id).kind === 'ui' || !o.hide);
  P.objs.forEach((o) => { if (catOf(o.id).kind === 'ui') return; o.x += ox * TILE; o.y += oy * TILE; if (o.at) Object.values(o.at).forEach((a) => { delete a.x; delete a.y; delete a.s; delete a.hide; }); });
  P.cam = { [cur]: { x: ox * TILE, y: oy * TILE } };
  delete P.alt; P.isl = 1;
}
// 島の拡大：画面のページで、島（地面・島の物）をまとめて大きく見せる。UI はそのまま。全部のページ共通、スマホとパソコンで別々
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
const kOf = (P = S) => (P && P.screen ? (APP.zoom && APP.zoom[P.device || 'phone']) || 1 : 1);
function setIslandZoom(dev, k1, quiet) {
  k1 = Math.max(0.5, Math.min(4, Math.round(k1 * 100) / 100));
  APP.zoom = APP.zoom || {}; const k0 = APP.zoom[dev] || 1; if (k0 === k1) return; const D = DEVICES[dev];
  PAGES.forEach((P) => { if (!P.screen || !P.cam || !P.cam[dev]) return; const c = P.cam[dev], mx = c.x + D.w / (2 * k0), my = c.y + D.h / (2 * k0); P.cam[dev] = { x: Math.round(mx - D.w / (2 * k1)), y: Math.round(my - D.h / (2 * k1)) }; });
  APP.zoom[dev] = k1; saveApp(); if (quiet) return; save(); renderProps();
}
// ---- 大きさの調整：どれもスライダー・数字・よく使う値で ----
function sizeCtl(key, val, o) {
  const { min, max, step, presets, unit = '倍', label = '' } = o, v = Math.round(val * 1000) / 1000;
  return `<div class="szc" data-szc="${key}">${label ? `<span class="szl">${label}</span>` : ''}<input type="range" min="${min}" max="${max}" step="${step}" value="${v}"><input type="number" min="${min}" max="${max}" step="${step}" value="${v}"><span>${unit}</span></div>`
    + (presets ? `<div class="szq">${presets.map((q) => `<button data-szq="${key}" data-v="${q}" class="${v === q ? 'on' : ''}">${q}${unit}</button>`).join('')}</div>` : '');
}
// apply(値, 確定か)：動かしている間は確定=false（欄は作り直さない）
function sizeWire(el, key, apply) {
  const box = el.querySelector(`[data-szc="${key}"]`); if (!box) return;
  const r = box.querySelector('input[type=range]'), n = box.querySelector('input[type=number]');
  let snapped = false; const snap1 = () => { if (!snapped) { snapshot(); snapped = true; } };
  r.onpointerdown = snap1; r.onkeydown = snap1;
  r.oninput = () => { snap1(); n.value = r.value; apply(+r.value, false); };
  r.onchange = () => { apply(+r.value, true); snapped = false; };
  n.onfocus = () => { snapped = false; snap1(); }; n.onchange = () => { const v = parseFloat(n.value); if (!(v > 0)) return; r.value = v; apply(v, true); };
  el.querySelectorAll(`[data-szq="${key}"]`).forEach((b) => (b.onclick = () => { snapshot(); apply(+b.dataset.v, true); }));
}
function zoomRow() {
  return `<div class="zr">${Object.entries(DEVICES).map(([dv, d]) => sizeCtl('iz-' + dv, (APP.zoom && APP.zoom[dv]) || 1, { min: 0.5, max: 4, step: 0.05, presets: ZOOMS, label: (dv === 'pc' ? '🖥 ' : '📱 ') + d.label })).join('')}</div>`;
}
function zoomWire(el) {
  Object.keys(DEVICES).forEach((dv) => sizeWire(el, 'iz-' + dv, (v, fin) => { setIslandZoom(dv, v, !fin); if (fin && $('appBox') && !$('appBox').hidden) renderApp(); }));
}
const camOf = (P) => (P && P.screen && P.cam ? P.cam[P.device || 'phone'] || { x: 0, y: 0 } : { x: 0, y: 0 });
const islW = () => S.w * TILE, islH = () => S.h * TILE;
let layerEdit = 'all';
const canEdit = (o) => mode === 'play' || layerEdit === 'all' || (layerEdit === 'ui') === (catOf(o.id).kind === 'ui');
// ---- スマホ⇔パソコン：同じページ・同じ物で、位置と大きさだけ画面ごとに持つ ----
let showHidden = false;
const LAY = ['x', 'y', 'w', 'h', 's', 'ts', 'pad', 'hide'];
function autoLayout(P, from, to) {
  const A = DEVICES[from], B = DEVICES[to], W1 = A.w, H1 = A.h, W2 = B.w, H2 = B.h;
  // UI：いちばん上と下の帯だけ横いっぱいにのばし、中の物は帯の左・まんなか・右に付いていく。
  // それ以外は、画面のまんなかに1列のまま寄せる（カレンダーなどがくずれないように）
  const ui = P.objs.filter((o) => catOf(o.id).kind === 'ui'), bx = new Map(ui.map((o) => { const d = dims(o, catOf(o.id)); return [o, { x: o.x, y: o.y, w: d.w, h: d.h }]; }));
  const zone = (b) => { const cy = b.y + b.h / 2; return cy < H1 * 0.22 ? 'top' : cy > H1 * 0.82 ? 'bottom' : 'mid'; };
  const vShift = (z) => (z === 'top' ? 0 : z === 'bottom' ? H2 - H1 : (H2 - H1) / 2);
  const bar = (b) => b.w >= W1 * 0.8 && zone(b) !== 'mid', newBox = new Map();
  ui.forEach((o, i) => {
    const b = bx.get(o), c = catOf(o.id), stretch = c.slice || c.virtual;
    const parent = ui.slice(0, i).reverse().find((p) => { const q = bx.get(p); return bar(q) && b.x + b.w / 2 > q.x && b.x + b.w / 2 < q.x + q.w && b.y + b.h / 2 > q.y && b.y + b.h / 2 < q.y + q.h; });
    const z = zone(parent ? bx.get(parent) : b); let nx, nw = b.w;
    if (bar(b) && stretch) { nx = b.x; nw = W2 - (W1 - b.w); }
    else if (parent) { const q = bx.get(parent), nq = newBox.get(parent), rel = (b.x + b.w / 2 - q.x) / q.w; nx = rel < 0.45 ? nq.x + (b.x - q.x) : rel > 0.55 ? nq.x + nq.w - (q.x + q.w - b.x) : nq.x + nq.w / 2 - (q.x + q.w / 2 - b.x); }
    else { const cx = b.x + b.w / 2; nx = z === 'top' && cx < W1 * 0.3 ? b.x : z === 'top' && cx > W1 * 0.7 ? b.x + (W2 - W1) : b.x + (W2 - W1) / 2; }
    newBox.set(o, { x: nx, w: nw });
    o.x = Math.round(nx); o.y = Math.round(b.y + vShift(z)); if (nw !== b.w) o.w = Math.round(nw);
  });
}
function switchDevice(P, to) {
  if (!P.screen) return; const from = P.device || 'phone'; if (from === to) return;
  // UI は位置・大きさを画面ごとに、島の物は「出す・出さない」だけ画面ごとに（位置は島で共通）
  const keys = (o) => (catOf(o.id).kind === 'ui' ? LAY : ['hide']);
  P.objs.forEach((o) => { o.at = o.at || {}; const cur = {}; keys(o).forEach((k) => { if (o[k] != null) cur[k] = o[k]; }); o.at[from] = cur; });
  const known = P.objs.some((o) => catOf(o.id).kind === 'ui' && o.at && o.at[to] && o.at[to].x != null);
  if (known) P.objs.forEach((o) => { const t = o.at[to]; if (t) { keys(o).forEach((k) => delete o[k]); Object.assign(o, t); } });
  else autoLayout(P, from, to);
  P.cam = P.cam || {}; const cf = P.cam[from] || { x: 0, y: 0 };
  const kf = (APP.zoom && APP.zoom[from]) || 1, kt = (APP.zoom && APP.zoom[to]) || 1;
  if (!P.cam[to]) P.cam[to] = { x: Math.round(cf.x + (A_w(from) / kf - A_w(to) / kt) / 2), y: Math.round(cf.y + (A_h(from) / kf - A_h(to) / kt) / 2) };
  P.device = to; fixPage(P);
}
const A_w = (d) => DEVICES[d].w, A_h = (d) => DEVICES[d].h;
// 画面の大きさはページごと。切りかえるのは今のページだけ（「全部のページを」で一括も）
function viewMark() { $('viewSeg').querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', S.screen && b.dataset.view === (S.device || 'phone'))); }
function setAllView(dev) {
  if (!confirm(`全部のページを${DEVICES[dev].label}の画面にしますか？（ページごとの並びは覚えているので、あとで戻せます）`)) return;
  const cur = pageI; PAGES.forEach((P) => { if (P.screen && (P.device || 'phone') !== dev) switchDevice(P, dev); }); syncPresets(); S = PAGES[cur]; save(); resetRT(); sel = null; afterChange(true); fitZoom(); viewMark(); toast('全部のページを切りかえました');
}
function setView(dev) {
  viewMark();
  if (S.screen && (S.device || 'phone') !== dev) { switchDevice(S, dev); syncPresets(); save(); resetRT(); sel = null; afterChange(true); fitZoom(); renderPages(); viewMark(); toast(dev === 'pc' ? 'このページをパソコンの画面にしました（はじめてのときは自動で並べています）' : 'このページをスマホの画面にしました'); }
}
window.__ise_allview = (d) => setAllView(d);
function setS(x) { S = fixPage(x); PAGES[pageI] = S; }
function goPage(i, keepMode) {
  if (i < 0 || i >= PAGES.length) return; pageI = i; S = PAGES[i]; undo.length = 0; redo.length = 0; sel = null; placing = null; resetRT();
  syncPresets(); viewMark();
  if (!keepMode && mode === 'ground' && isScreen() && false) setMode('place');
  renderPages(); renderTabs(); afterChange(true); fitZoom(); hintText();
}
function renderPages() {
  $('pages').innerHTML = PAGES.map((P, i) => `<button data-page="${i}" class="${i === pageI ? 'on' : ''}" title="${P.screen ? devOf(P).label + 'の画面' : '島'}">${P.screen ? (P.device === 'pc' ? '🖥 ' : '📱 ') : '🏝 '}${esc(P.name)}${P.notes && (P.notes.memo || P.notes.rules.length) ? ' ✎' : ''}</button>`).join('') + `<button id="addPage" title="ページを足す">＋</button>`;
  $('pages').querySelectorAll('[data-page]').forEach((b) => (b.onclick = () => goPage(+b.dataset.page, true)));
  $('addPage').onclick = () => { $('pageBox').hidden = false; };
}
function addAllSamples() { let n = 0; window.ISE_ALL_SAMPLES(uid).forEach((P) => { let nm = P.name, k = 2; while (PAGES.some((x) => x.name === nm)) nm = P.name + ' ' + k++; if (nm !== P.name) { const old = P.name; P.name = nm; } PAGES.push(fixPage(P)); n++; }); save(); renderPages(); toast(`お手本を${n}ページ足しました（スマホとパソコンの並びつき）`); }
function addPage(kind) {
  if (kind === 'allSamples') return addAllSamples();
  const dev = 'phone', tpl = window.ISE_PAGES(uid, dev), names = new Set(PAGES.map((x) => x.name));
  let P = kind === 'blank' ? { name: '新しいページ', screen: 1, device: dev, bg: '#4a3527', w: 1, h: 1, color: 1, tiles: [[0]], objs: [] } : kind === 'island' ? starter() : JSON.parse(JSON.stringify(tpl.find((x) => x.name === kind || x.name === kind + '（PC）') || window.ISE_SAMPLES(uid).find((x) => x.name === kind) || window.ISE_SAMPLES3(uid).find((x) => x.name === kind)));
  let n = P.name, k = 2; while (names.has(n)) n = P.name + ' ' + k++; P.name = n;
  PAGES.push(fixPage(P)); save(); goPage(PAGES.length - 1);
}
function blank(w, h) { return Array.from({ length: h }, () => Array(w).fill(0)); }
function starter() {
  const w = 9, h = 12, t = blank(w, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) t[y][x] = 1;
  for (let y = 2; y < 4; y++) for (let x = 2; x < w - 2; x++) t[y][x] = 2;
  const o = (id, x, y, extra = {}) => ({ uid: uid(), id, x, y, flip: false, spd: 1, role: '', ...extra });
  return { name: 'わたしの島', w, h, color: 1, tiles: t, objs: [
    o('b-castle-blue', 288, 236, { role: 'quest' }), o('b-house1-blue', 130, 470, { role: 'rest', unlock: 'lv', lv: 2 }), o('fire1', 210, 470, { unlock: 'lv', lv: 2 }),
    o('tree1', 70, 300), o('tree2', 510, 330, { unlock: 'lv', lv: 3 }), o('tree3', 470, 700, { unlock: 'lv', lv: 5 }), o('tree2', 80, 700, { unlock: 'lv', lv: 4 }), o('bush1', 400, 650, { unlock: 'shop', price: 30 }), o('bush2', 150, 650, { unlock: 'shop', price: 30 }),
    o('rock1', 440, 470), o('gold2', 450, 410, { role: 'chest', unlock: 'lv', lv: 3 }), o('deco17', 300, 700, { role: 'map' }),
    o('u-pawn-blue', 300, 540, { role: 'hero', act: 'work', wander: 120 }), o('sheep', 450, 590, { act: 'wander', wander: 50, unlock: 'shop', price: 120, lv: 3 }), o('sheep-eat', 200, 590, { act: 'wander', wander: 50, unlock: 'lv', lv: 6 }),
    o('duck', 40, 120, { unlock: 'shop', price: 20 }),
  ] };
}

/* ---------- 読み込み ---------- */
const artUrl = (n) => (window.TODO_ART && TODO_ART[n] ? `ts/${n}.${TODO_ART[n]}.png` : `ts/${n}.png`); // アプリ版は、中身のしるし入りの名前で読む（前の絵が残らないように）
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function boot() {
  CAT = await fetch('ts/catalog.json').then((r) => r.json());
  const names = new Set(['foam', 'shadow', 'tilemap1', 'tilemap2', 'tilemap3', 'tilemap4', 'tilemap5']);
  const need = APPMODE && APPMODE.need; // アプリでは、使う物の絵だけ読む
  CAT.forEach((c) => { if (need && c.kind !== 'ui' && !need.has(c.id)) return; Object.values(c.anims).forEach((a) => a.src && names.add(a.src)); if (c.fx) Object.values(c.fx).forEach((s) => names.add(s)); if (c.slice) names.add(c.slice.src); if (c.bar) names.add(c.bar.src); });
  await Promise.all([...names].map(async (n) => (IMG[n] = (await loadImg(artUrl(n))) || (await loadImg(`ts/${n}.png`)))));
  if (APPMODE && APPMODE.tint) try { APPMODE.tint(CAT, IMG); } catch (e) {} // アプリ側で絵の色を少し直す（ボタンの水色など）
  CAT.push({ id: 'ui-text', g: 'UI・紙と板', label: '文字だけ', kind: 'ui', layer: 'sky', def: 'idle', pause: 0, fw: 240, fh: 64, foot: 64, top: 0, text: 1, virtual: 1, slice: null, anims: { idle: { src: '', n: 1, fps: 8, row: 0 } } });
  if (APPMODE) return bootApp();
  PAGES = ls.get('pages', null);
  if (!PAGES || !PAGES.length) {
    PAGES = window.ISE_PAGES(uid);
    const old = ls.get('current', null); if (old && !old.screen && old.objs && old.objs.length) PAGES.push({ ...old, name: old.name || 'わたしの島' });
    Object.entries(ls.get('saved', {})).forEach(([n, v]) => { if (v && v.objs && !PAGES.some((x) => x.name === n)) PAGES.push({ ...v, name: n }); });
  }
  ls.set('pcAdded', true);
  // お手本の作り直し（2026-12-04）：入れかえる前の状態は「保存」に残す
  if (ls.get('samples3', false) && !ls.get('samples4', false)) {
    const fresh = window.ISE_ALL_SAMPLES(uid), names = ['お手本：ホーム', 'お手本：冒険日誌', 'お手本：ごほうびショップ', 'お手本：クエスト掲示板', 'お手本：クエストクリア'];
    names.forEach((n) => { const i = PAGES.findIndex((x) => x.name === n), f = fresh.find((x) => x.name === n); if (!f) return; if (i >= 0) { putVersion({ id: uid(), t: Date.now(), label: 'お手本を作り直す前', all: false, pages: [JSON.parse(JSON.stringify(PAGES[i]))] }); PAGES[i] = f; } else PAGES.push(f); });
  }
  ls.set('samples4', true);
  if (!ls.get('layerfix1', false)) { PAGES.forEach((P) => { if (!P.screen) return; let seen = false; const k0 = (APP.zoom && APP.zoom[P.device || 'phone']) || 1, C = (P.cam && P.cam[P.device || 'phone']) || { x: 0, y: 0 };
      const uis = []; P.objs.forEach((o) => { const c = catOf(o.id); if (!c) return; if (c.kind === 'ui') { seen = true; const d = dims(o, c); uis.push([o.x, o.y, d.w, d.h]); return; }
        if (!seen) return; const sx = (o.x - C.x) * k0, sy = (o.y - C.y) * k0; if (uis.some(([x, y, w, h]) => sx > x && sx < x + w && sy > y && sy < y + h)) o.over = 1; }); }); ls.set('layerfix1', true); }
  if (!ls.get('samples3', false)) { window.ISE_ALL_SAMPLES(uid).forEach((P) => { if (!PAGES.some((x) => x.name === P.name)) PAGES.push(P); }); ls.set('samples3', true); ls.set('samples2', true); }
  if (!ls.get('samples2', false)) { window.ISE_SAMPLES(uid).forEach((P) => { if (!PAGES.some((x) => x.name === P.name)) PAGES.push(P); }); ls.set('samples2', true); }
  // 前の版で「パソコン」にしただけのスマホのページは、スマホに戻す
  PAGES.forEach((P) => { if (P.screen && P.device === 'pc' && !P.alt && !P.objs.some((o) => o.at) && !/（PC）$/.test(P.name) && P.objs.every((o) => o.x < 800)) P.device = 'phone'; });
  PAGES.forEach(fixPage);
  pageI = Math.min(PAGES.length - 1, Math.max(0, ls.get('pageI', 0))); S = PAGES[pageI];
  setTimeout(viewMark);
  renderTabs(); renderPages(); setMode('place'); afterChange(true); fitZoom(); requestAnimationFrame(loop);
}

// アプリとして動かす：ページはアプリ側からもらい、ずっと「お試し」で動かす
function bootApp() {
  APP = Object.assign(deep(APP_DEF), APPMODE.app || {}); PAGES = APPMODE.pages.map(fixPage); pageI = 0; S = PAGES[0];
  mode = 'play'; playScroll = 0; rebuildGround(); fitZoom(); addEventListener('resize', fitZoom); requestAnimationFrame(loop);
  const api = {
    get S() { return S; }, get PAGES() { return PAGES; }, get scroll() { return playScroll; }, set scroll(v) { playScroll = Math.max(0, Math.min(scrollMax(), v)); },
    get zoom() { return zoom; }, get ox() { return OX; }, get vh() { return viewH(); }, under(e) { const p = pos(e); return { p, list: S.objs.filter((o) => !o.hide && inBox(o, p)) }; }, cv, catOf, dims, box, uid, RT, FX, toast, scrollMax, fixPage, rebuildGround, rt, deep,
    go(name, keepScroll) { const j = PAGES.findIndex((P) => P.name === name); if (j < 0) return false; pageI = j; S = PAGES[j]; resetRT(); if (!keepScroll) playScroll = 0; rebuildGround(); fitZoom(); return true; },
    setPages(list) { PAGES = list.map(fixPage); const j = PAGES.findIndex((P) => P.name === S.name); pageI = Math.max(0, j); S = PAGES[pageI]; },
    press(o) { PRESS = o ? { uid: o.uid } : null; },
    w2s(x, y) { const C = camOf(S), K = kOf(); return { x: (x - C.x) * K, y: (y - C.y) * K }; }, // 島の上の位置 → 画面の位置
  };
  APPMODE.ready(api);
}

/* ---------- 地面（ふち・角は自動） ---------- */
let groundCv = null;
const lv = (x, y) => (x < 0 || y < 0 || x >= S.w || y >= S.h ? 0 : S.tiles[y][x]);
function pick(W, E, N, Sx, c0) { const col = W && E ? 1 : !W && E ? 0 : W && !E ? 2 : 3; const row = N && Sx ? 1 : !N && Sx ? 0 : N && !Sx ? 2 : 3; return [c0 + col, row]; }
// 坂の向き：右どなりが台地なら「左へ下りる坂」、左どなりが台地なら「右へ下りる坂」
function slopeDir(x, y) { return lv(x + 1, y) === 2 && lv(x + 1, y + 1) !== 2 ? 'L' : lv(x - 1, y) === 2 && lv(x - 1, y + 1) !== 2 ? 'R' : null; }
function rebuildGround() {
  cv.width = pxW(); cv.height = pxH();
  groundCv = document.createElement('canvas'); groundCv.width = islW(); groundCv.height = islH();
  const g = groundCv.getContext('2d'), tm = IMG['tilemap' + S.color]; g.imageSmoothingEnabled = false;
  const T = (c, r, x, y) => g.drawImage(tm, c * TILE, r * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
  const hi = (x, y) => lv(x, y) === 2, slopeAt = (x, y) => lv(x, y) === 3;
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) { if (lv(x, y) < 1) continue; const [c, r] = pick(lv(x - 1, y) >= 1, lv(x + 1, y) >= 1, lv(x, y - 1) >= 1, lv(x, y + 1) >= 1, 0); T(c, r, x, y); }
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (lv(x, y) !== 2) continue;
    // 坂がとなりにあれば、そちら側はふちを作らない（台地の下の段だけ）
    const W = hi(x - 1, y) || (slopeAt(x - 1, y) && !hi(x, y + 1)), E = hi(x + 1, y) || (slopeAt(x + 1, y) && !hi(x, y + 1)), N = hi(x, y - 1), Sx = hi(x, y + 1);
    const [c, r] = pick(W, E, N, Sx, 5); T(c, r, x, y);
    if (!Sx && y + 1 < S.h) { g.globalAlpha = 0.5; g.drawImage(IMG.shadow, (x - 1) * TILE, (y + 1) * TILE - 40); g.globalAlpha = 1; const cc = W && E ? 6 : !W && E ? 5 : W && !E ? 7 : 8; T(cc, lv(x, y + 1) < 1 ? 5 : 4, x, y + 1); }
  }
  // 坂：台地の左右のはしの外側にぬる。上のマスが坂の上、下のマスが坂のふもと
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (!slopeAt(x, y)) continue;
    const d = slopeDir(x, y); if (!d) continue;
    const col = d === 'L' ? 0 : 3; T(col, 4, x, y); if (y + 1 < S.h) T(col, 5, x, y + 1);
  }
}

/* ---------- 歩ける場所 ---------- */
// 足もとの高さ：0 水、1 草地、2 台地。台地の下の崖の面は「歩けない」（-1）
const SLOPE = 1.5;
function ground(x, y) {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE), l = lv(cx, cy);
  if (l === 3) return slopeDir(cx, cy) ? SLOPE : 1;
  if (l === 1 && lv(cx, cy - 1) === 3 && slopeDir(cx, cy - 1)) return SLOPE; // 坂のふもと
  if (l === 1 && lv(cx, cy - 1) === 2) return -1; // 崖の面
  return l;
}
function dims(o, c) { if (c.kind !== 'ui') return { w: c.fw * (o.s || 1), h: c.fh * (o.s || 1) }; if (c.slice || c.virtual) return { w: o.w || c.fw, h: o.h || c.fh }; const s = o.s || 1; return { w: Math.round(c.fw * s), h: Math.round(c.fh * s) }; }
function footRect(o) { const c = catOf(o.id), k = o.s || 1, w = c.fw * 0.36 * k, h = Math.max(14, (c.foot - c.top) * 0.3 * k); return { x0: o.x - w, x1: o.x + w, y0: o.y - h, y1: o.y + 4 }; }
function walkable(x, y, L, swim, self) {
  const g = ground(x, y);
  if (g < 0 || (g === 0 && !swim)) return false;
  // 体の横はば：足もとだけでなく左右も見る（羊が崖の面や高い所に体半分めりこまないように）
  if (self) { const m = Math.min(26, catOf(self.id).fw * 0.2 * (self.s || 1)); for (const px of [x - m, x + m]) { const g2 = ground(px, y); if (g2 < 0 || (g2 === 0 && !swim) || (g2 !== SLOPE && g !== SLOPE && g2 !== g)) return false; } }
  if (x < 8 || y < 8 || x > islW() - 8 || y > islH() - 4) return false;
  for (const b of S.objs) { if (b === self || !catOf(b.id).block || !isOpen(b)) continue; const r = footRect(b); if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return false; }
  return true;
}
// 高さが変わるのは坂を通るときだけ（草地⇔坂⇔台地）。水は草地か坂からだけ
function clearLine(x0, y0, x1, y1, L, swim, self) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 6)); let prev = ground(x0, y0); if (prev < 0) prev = 1;
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    if (!walkable(x, y, L, swim, self)) return false;
    const g = ground(x, y);
    if (g !== prev && g !== SLOPE && prev !== SLOPE && !(g === 0 && prev === 1) && !(g === 1 && prev === 0)) return false;
    prev = g;
  }
  return true;
}

/* ---------- 動き ---------- */
const RT = new Map(); const FX = []; window.__ise = { RT, FX, get S() { return S; }, t: () => ({ ground, clearLine, encodePage, PAGES }) }; // FX：その場だけの効果（水しぶきなど）
function rt(o) {
  let r = RT.get(o.uid);
  if (!r) { r = { t: Math.random() * 3, wait: 0, px: o.x, py: o.y, state: 'idle', rest: 2 + Math.random() * 4, flip: o.flip, anim: null, target: null, job: null, carry: '', inWater: false, hitT: 0 }; RT.set(o.uid, r); }
  return r;
}
function resetRT() { RT.clear(); FX.length = 0; }
const animOf = (c, k) => c.anims[k] || c.anims[c.def];
function idleAnim(o, c, r) {
  if (c.kind !== 'char') return o.anim && c.anims[o.anim] ? o.anim : c.def;
  if (actOf(o, c) === 'stay' && o.anim && c.anims[o.anim]) return o.anim;
  const tool = r.carry || o.tool; return tool && c.anims['idle_' + tool] ? 'idle_' + tool : c.def;
}
function runAnim(o, c, r) { const tool = r.carry || o.tool; return tool && c.anims['run_' + tool] ? 'run_' + tool : c.anims.run ? 'run' : c.def; }
function setAnim(r, k) { if (r.anim !== k) { r.anim = k; r.t = 0; r.wait = 0; } }
// ゴブリンが倒されたとき：'skull' ドクロになって沈む（dead 1段目→2段目、8コマ/秒）／'meat' 肉がぽんっと出る（res-m の spawn 7コマ、10コマ/秒→少し置いてある）
const gobDeath = () => APP.gobDeath || 'skull';
const dieDur = () => (gobDeath() === 'meat' ? 1.1 : 1.75);
const WORK_TOOL = { gold: 'pickaxe', rock: 'pickaxe', tree: 'axe', wood: 'hammer', build: 'hammer' };
const CARRY = { gold: 'gold', tree: 'wood' };
function think(o, c, r, dt) {
  const act = actOf(o, c), L = 1;
  if (mode === 'play' && ['hit', 'dying', 'gone'].includes(r.state)) {
    // ゴブリン：たたかれる → 倒れる → 黒くなって消える → しばらくして元の場所にまた出る
    if (r.state === 'hit') { setAnim(r, c.def); if ((r.hitWait -= dt) <= 0) { r.state = 'dying'; r.dieT = 0; } return; }
    if (r.state === 'dying') { r.dieT += dt; if (r.dieT > dieDur()) { r.state = 'gone'; r.goneT = 15; } return; }
    if (r.state === 'gone') { if ((r.goneT -= dt) <= 0) { r.state = 'idle'; r.px = o.x; r.py = o.y; r.rest = 2; FX.push({ id: 'fx-dust-02', x: o.x, y: o.y, t: 0 }); } return; }
    return;
  }
  if (mode === 'play' && o.freeze) { setAnim(r, idleAnim(o, c, r)); return; } // 一時停止：いまの場所・持ち物・行き先はそのまま（話しかけられたとき）
  if (mode !== 'play' || c.kind !== 'char' || act === 'stay') { r.px = o.x; r.py = o.y; r.state = 'idle'; r.carry = ''; setAnim(r, idleAnim(o, c, r)); r.flip = o.flip; return; }
  const range = o.wander || 60;
  // 村人：ゴブリンにぶつかったら、ナイフで切る → 砂ぼこり → ゴブリンが消えたら肉を持って走る
  if (r.state === 'fight') { if ((r.fightT -= dt) <= 0) { r.carry = c.anims.run_meat ? 'meat' : ''; r.state = 'walk'; r.target = null;
      // 肉を持って走る：家（元の位置）が遠ければそこへ、近ければ少し離れた所へ
      if (Math.hypot(o.x - r.px, o.y - r.py) > 80 && clearLine(r.px, r.py, o.x, o.y, L, o.swim, o)) r.target = [o.x, o.y];
      for (let k = 0; k < 20 && !r.target; k++) { const an = Math.random() * 6.28, dd = 90 + Math.random() * 90, tx = r.px + Math.cos(an) * dd, ty = r.py + Math.sin(an) * dd * 0.7; if (walkable(tx, ty, L, o.swim, o) && clearLine(r.px, r.py, tx, ty, L, o.swim, o)) r.target = [tx, ty]; }
      if (!r.target) r.target = [r.px, r.py + 1]; } else if (r.fightT < dieDur()) setAnim(r, idleAnim(o, c, r)); return; }
  if (c.worker && !(APPMODE && APPMODE.peace) && !r.carry && (r.state === 'walk' || r.state === 'idle')) { // アプリでは、ゴブリンをたおさない
    const g = S.objs.find((b) => b !== o && /^gob-/.test(b.id) && isOpen(b) && !b.hide && (() => { const q = RT.get(b.uid); return q && !['hit', 'dying', 'gone'].includes(q.state) && Math.hypot(q.px - r.px, (q.py - r.py) * 1.4) < 60; })());
    if (g) { const q = RT.get(g.uid); r.state = 'fight'; r.job = null; r.fightT = 0.9 + dieDur(); r.flip = q.px < r.px; setAnim(r, c.anims.work_knife ? 'work_knife' : c.def);
      q.state = 'hit'; q.hitWait = 0.9; q.flip = r.px < q.px; FX.push({ id: 'fx-dust-01', x: (r.px + q.px) / 2, y: q.py + 4, t: 0 }); return; }
  }
  // 家の中：しばらくしたら、ドアから出てくる（運んだ物は家に置いてきた）
  if (r.state === 'inside') { if ((r.inT -= dt) <= 0) { r.state = 'idle'; r.carry = ''; r.py += 8; r.rest = (3 + Math.random() * 6) * (o.restMul || 1); } return; }
  if (r.state === 'idle') {
    setAnim(r, idleAnim(o, c, r));
    if ((r.rest -= dt) > 0) return;
    if (r.carry) { r.carry = ''; r.rest = (1 + Math.random() * 2) * (o.restMul || 1); setAnim(r, idleAnim(o, c, r)); return; } // 2秒たったら置く
    // 働く：近くの石・木などへ
    if (act === 'work' && c.worker && !r.carry && Math.random() < (o.workP ?? 0.7)) {
      const all = S.objs.filter((b) => b !== o && isOpen(b) && !b.hide && catOf(b.id).work && Math.hypot(b.x - o.x, b.y - o.y) < range * 2), jobs = all.filter((b) => b.uid !== r.lastJob); if (!jobs.length) r.lastJob = null; // さっきと同じ物は、続けてやらない（ほかになければ、いちど散歩をはさむ）
      for (let k = 0; k < 6 && jobs.length; k++) {
        const b = jobs[Math.floor(Math.random() * jobs.length)], bc = catOf(b.id), side = Math.random() < 0.5 ? -1 : 1;
        const tx = b.x + side * (bc.fw * 0.22 + 22), ty = b.y + 6;
        if (walkable(tx, ty, L, o.swim, o) && clearLine(r.px, r.py, tx, ty, L, o.swim, o)) { r.target = [tx, ty]; r.job = { obj: b.uid, kind: bc.work, face: -side }; r.lastJob = b.uid; r.state = 'walk'; return; }
      }
    }
    for (let k = 0; k < 15; k++) {
      const a = Math.random() * 6.28, d = 20 + Math.random() * range, tx = o.x + Math.cos(a) * d, ty = o.y + Math.sin(a) * d * 0.7;
      if (walkable(tx, ty, L, o.swim, o) && clearLine(r.px, r.py, tx, ty, L, o.swim, o)) { r.target = [tx, ty]; r.job = null; r.state = 'walk'; return; }
    }
    r.rest = 2; return;
  }
  if (r.state === 'walk') {
    setAnim(r, runAnim(o, c, r));
    const [tx, ty] = r.target, dx = tx - r.px, dy = ty - r.py, d = Math.hypot(dx, dy), sp = (c.speed || 22) * (o.spd || 1) * dt;
    if (d < sp) {
      r.px = tx; r.py = ty;
      if (r.goHome) { r.goHome = false; r.state = 'inside'; r.inT = (o.homeT || 25) * (0.7 + Math.random() * 0.6); return; } // 家に着いたら、中に入る
      if (r.job) { r.state = 'work'; r.workT = 3 + Math.random() * 4; r.flip = r.job.face < 0; const tool = WORK_TOOL[r.job.kind]; setAnim(r, c.anims['work_' + tool] ? 'work_' + tool : c.anims.work_hammer ? 'work_hammer' : c.def); }
      else { r.state = 'idle'; r.rest = r.carry ? 2 : (3 + Math.random() * 6) * (o.restMul || 1); } // restMul：のんびり屋は長く休む // 運んできた物は、止まってから2秒持ったまま
      return;
    }
    r.px += (dx / d) * sp; r.py += (dy / d) * sp; r.flip = dx < 0;
    const wet = ground(r.px, r.py) === 0; if (wet !== r.inWater) { r.inWater = wet; FX.push({ id: 'fx-water-splash', x: r.px, y: r.py + 6, t: 0 }); }
    return;
  }
  if (r.state === 'work') {
    const b = S.objs.find((x) => x.uid === r.job.obj); if (b) rt(b).hitT = 0.4;
    if ((r.workT -= dt) <= 0) { r.carry = CARRY[r.job.kind] && c.anims['run_' + CARRY[r.job.kind]] ? CARRY[r.job.kind] : ''; r.job = null; r.state = 'walk'; if (o.home && r.carry) { r.target = o.home; r.goHome = true; } else r.target = clearLine(r.px, r.py, o.x, o.y, L, o.swim, o) ? [o.x, o.y] : [r.px, r.py + 1]; } // o.home：運んだ物を家に持って帰る
  }
}
function frame(o, c, r, dt) {
  const a = animOf(c, r.anim || c.def); if (c.kind === 'still' || a.n <= 1) return [a, 0];
  const looping = r.state === 'idle' && !(c.kind === 'char' && r.anim !== idleAnim(o, c, r));
  const pause = o.pause != null ? o.pause : c.pause;
  if (r.wait > 0) { r.wait -= dt; return [a, 0]; }
  r.t += dt; const f = Math.floor(r.t * a.fps * (o.spd || 1));
  if (pause && looping && f >= a.n) { r.t = 0; r.wait = pause * (0.6 + Math.random() * 0.8); return [a, 0]; }
  return [a, f % a.n];
}

/* ---------- 描く ---------- */
let last = performance.now(), foamT = 0;
// ---- 絵の色がついている所だけを「さわれる場所」にする（透明な所は反応しない）----
const ALPHA = new Map(), TIGHT = new Map();
function alphaOf(src) {
  if (ALPHA.has(src)) return ALPHA.get(src); const im = IMG[src]; if (!im) return null;
  let a = null; try { const cc = document.createElement('canvas'); cc.width = im.width; cc.height = im.height; const g = cc.getContext('2d'); g.drawImage(im, 0, 0); a = { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data }; } catch (e) { a = null; }
  ALPHA.set(src, a); return a;
}
const opaque = (A, x, y) => { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < A.w && y < A.h && A.d[(y * A.w + x) * 4 + 3] > 40; };
// 絵にぴったりの四角（いつもの動きの1コマ目から。物ごとに1回だけ数える）
function tightOf(c) {
  if (TIGHT.has(c.id)) return TIGHT.get(c.id); const an = animOf(c, c.def), A = alphaOf(an.src); let t = null;
  if (A) { let x0 = c.fw, y0 = c.fh, x1 = -1, y1 = -1; const ox = an.ox || 0, oy = (an.oy || 0) + an.row * c.fh;
    for (let y = 0; y < c.fh; y += 1) for (let x = 0; x < c.fw; x += 1) if (opaque(A, ox + x, oy + y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= 0) t = { x0, y0, x1: x1 + 1, y1: y1 + 1 }; }
  TIGHT.set(c.id, t); return t;
}
// 島の物：その場所（島の座標）に、絵の色がある？ 小さい物でも押しやすいよう、まわり4ドットは余裕を持たせる
function hitPixel(o, wx, wy) {
  const c = catOf(o.id), r = RT.get(o.uid), K = o.s || 1, px = r ? r.px : o.x, py = r ? r.py : o.y, an = animOf(c, (r && r.anim) || c.def), A = alphaOf(an.src);
  const lx = (wx - (px - (c.fw * K) / 2)) / K, ly = (wy - (py - c.foot * K)) / K; if (lx < -4 || ly < -4 || lx > c.fw + 4 || ly > c.fh + 4) return false;
  if (!A) return true; const flip = r ? r.flip : o.flip, f = (r && r.f) || 0, fx = flip ? c.fw - 1 - lx : lx, bx = f * c.fw + (an.ox || 0), by = an.row * c.fh + (an.oy || 0);
  for (const dy of [0, -4, 4]) for (const dx of [0, -4, 4]) { const x = fx + dx, y = ly + dy; if (x >= 0 && y >= 0 && x < c.fw && y < c.fh && opaque(A, bx + x, by + y)) return true; }
  return false;
}
function box(o) {
  const c = catOf(o.id);
  if (c.kind === 'ui') { const d = dims(o, c); return { c, x: o.x, y: o.y, w: d.w, h: d.h, top: 0, cx: o.x + d.w / 2, fy: o.y + d.h, foot: d.h }; }
  const r = RT.get(o.uid), x = r ? r.px : o.x, y = r ? r.py : o.y, k = o.s || 1, t = tightOf(c);
  if (t) { const flip = r ? r.flip : o.flip, lx0 = flip ? c.fw - t.x1 : t.x0, lx1 = flip ? c.fw - t.x0 : t.x1; return { c, x: x - (c.fw * k) / 2 + lx0 * k, y: y - c.foot * k, w: (lx1 - lx0) * k, h: c.fh * k, top: t.y0 * k, foot: Math.max(t.y1, t.y0 + 1) * k, cx: x, fy: y }; }
  return { c, x: x - (c.fw * k) / 2, y: y - c.foot * k, w: c.fw * k, h: c.fh * k, top: c.top * k, foot: c.foot * k, cx: x, fy: y };
}
// UI 部品：9分割（ふちはそのまま、真ん中は並べる／のばす）、ゲージ、文字
const hash = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0) / 4294967296; };
function pressedId(id) { const t = [id.replace('-regular-', '-pressed-'), id.replace(/^(ui2-btn[39]?)-/, '$1-pressed-')]; return t.find((x) => x !== id && catOf(x)); }
let PRESS = null;
function drawUI(o, c, alpha) {
  const pressed = PRESS && PRESS.uid === o.uid && !o.ghost;
  if (pressed) { const pid = pressedId(o.id); if (pid) c = catOf(pid); }
  const b0 = box(o); ctx.save();
  if (o.zs != null && o.zs !== 1) { ctx.translate(o.zx || 0, o.zy || 0); ctx.scale(o.zs, o.zs); ctx.translate(-(o.zx || 0), -(o.zy || 0)); } // まとめて拡大（アプリの紙をひらく動き）
  const t = foamT + hash(o.ph || o.uid) * 6.28; // ph：同じ値のものは、そろって動く
  if (o.fx === 'bob') ctx.translate(0, Math.round(Math.sin(t * 1.6) * 4));
  if (o.fx === 'pulse') { const k = 1 + Math.max(0, Math.sin(t * 3)) * 0.08; ctx.translate(b0.cx, b0.y + b0.h / 2); ctx.scale(k, k); ctx.translate(-b0.cx, -(b0.y + b0.h / 2)); }
  if (o.fx === 'sway') { ctx.translate(b0.cx, b0.y); ctx.rotate(Math.sin(t * 1.2) * 0.035); ctx.translate(-b0.cx, -b0.y); }
  if (o.fx === 'blink') alpha *= 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.5));
  if (pressed) ctx.translate(0, 4);
  if (o.alpha != null) alpha *= o.alpha;
  if (o.dy) ctx.translate(0, o.dy);
  if (o.sc != null && o.sc !== 1) { ctx.translate(b0.cx, b0.y + b0.h / 2); ctx.scale(o.sc, o.sc); if (o.rot) ctx.rotate(o.rot); ctx.translate(-b0.cx, -(b0.y + b0.h / 2)); }
  if (alpha <= 0) { ctx.restore(); return; }
  drawUIInner(o, c, alpha); ctx.restore();
}
function drawUIInner(o, c, alpha) {
  const b = box(o); ctx.save(); ctx.globalAlpha = alpha;
  if (o.flip) { ctx.translate(b.x * 2 + b.w, 0); ctx.scale(-1, 1); }
  if (c.slice) {
    const im = IMG[c.slice.src], cx = c.slice.cx, cy = c.slice.cy, W = b.w, H = b.h;
    const L = Math.min(cx[0][1], W / 2), Rr = Math.min(cx[2][1], W / 2), T = cy.length === 3 ? Math.min(cy[0][1], H / 2) : 0, B = cy.length === 3 ? Math.min(cy[2][1], H / 2) : 0;
    const xs = [[b.x, L], [b.x + L, W - L - Rr], [b.x + W - Rr, Rr]], ys = cy.length === 3 ? [[b.y, T], [b.y + T, H - T - B], [b.y + H - B, B]] : [[b.y, H]];
    ys.forEach(([dy, dh], j) => xs.forEach(([dx, dw], i) => {
      if (dw <= 0 || dh <= 0) return; const [sx, sw] = cx[i], [sy, sh] = cy[j];
      const stretchX = i === 1 && (c.fill === 'stretch'), stretchY = (cy.length === 1 || j === 1) && (c.fill === 'stretch' || cy.length === 1);
      // 端のピースは、はみ出すぶんだけ切る（左・上は外側、右・下は内側を残す）
      const cw = i === 1 ? sw : dw, ch = cy.length === 1 ? sh : j === 1 ? sh : dh;
      const ox = i === 2 ? sw - cw : 0, oy = j === 2 ? sh - ch : 0;
      if (cy.length === 1) { // 横3分割：高さは合わせてのばす
        if (i === 1 && c.fill !== 'stretch') for (let x = dx; x < dx + dw; x += sw) { const w2 = Math.min(sw, dx + dw - x); ctx.drawImage(im, sx, sy, w2, sh, x, dy, w2, dh); }
        else ctx.drawImage(im, sx + (i === 2 ? sw - dw : 0) * (i !== 1), sy, i === 1 ? sw : Math.min(sw, dw), sh, dx, dy, dw, dh);
        return;
      }
      if ((i === 1 && stretchX) || (j === 1 && c.fill === 'stretch')) { ctx.drawImage(im, sx + ox, sy + oy, i === 1 ? sw : cw, j === 1 ? sh : ch, dx, dy, dw, dh); return; }
      for (let y = dy; y < dy + dh; y += ch) for (let x = dx; x < dx + dw; x += cw) { const w2 = Math.min(cw, dx + dw - x), h2 = Math.min(ch, dy + dh - y); ctx.drawImage(im, sx + ox, sy + oy, w2, h2, x, y, w2, h2); }
    }));
    if (c.bar) { const v = Math.max(0, Math.min(100, o.val ?? 60)) / 100, x0 = b.x + c.bar.x0, x1 = b.x + W - c.bar.x1, fy = b.y + (c.bar.y / 64) * H, fh = (c.bar.h / 64) * H; if (v > 0) ctx.drawImage(IMG[c.bar.src], c.bar.ox || 0, (c.bar.oy || 0) + c.bar.y, 64, c.bar.h, x0, fy, (x1 - x0) * v, fh); }
  } else if (!c.virtual && o.mul) ctx.drawImage(tinted(c.anims.idle.src, c.anims.idle.ox || 0, c.anims.idle.oy || 0, c.fw, c.fh, o.mul), b.x, b.y, b.w, b.h);
  else if (!c.virtual) { const a = c.anims.idle; ctx.drawImage(IMG[a.src], a.ox || 0, a.oy || 0, c.fw, c.fh, b.x, b.y, b.w, b.h); }
  if (o.dim) { ctx.fillStyle = o.dim; ctx.fillRect(b.x, b.y, b.w, b.h); }
  if (o.book) drawBook(b, o.book);
  if (o.pie) ctx.drawImage(pieOf(b.w, o.pie), b.x, b.y);
  if (o.hl) { ctx.fillStyle = o.hl; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 18) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); }
  if (c.virtual && mode === 'place' && o === sel) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.setLineDash([4, 4]); ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1); }
  ctx.restore();
  if (o.text) {
    const st = styleOf(o), size = o.ts || (st && (st.ts[curDev()] || st.ts.phone)) || 32, lines = String(o.text).split('\n'), lh = size * 1.35, pad = o.pad ?? (c.virtual ? 0 : Math.max(16, size * 0.6));
    ctx.save(); ctx.globalAlpha = alpha; const fam = famOf(o, st); ctx.font = fontCss(fam, size); ctx.fillStyle = o.tc || (st && st.tc) || c.tc || '#4a3527'; ctx.textBaseline = 'middle';
    ctx.textAlign = o.ta === 'left' ? 'left' : 'center'; const tx = o.ta === 'left' ? b.x + pad : b.x + b.w / 2;
    let ty = b.y + b.h / 2 - ((lines.length - 1) * lh) / 2 - (c.bar ? 0 : size * 0.06) + (APPMODE && APPMODE.textDy ? APPMODE.textDy(o, b.h) : 0); // ボタンの絵は下にふちがあるので、字は「面」のまんなかへ
    const thick = APPMODE && APPMODE.boldUme && fam === 'umeboshi' && !/[★☆━◆◇]|- -/.test(o.text); // ★や区切りの線は太くしない // うめぼしは線が細いので、同じ色の細い線を重ねて少し太く
    if (thick) { ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.03; ctx.strokeStyle = ctx.fillStyle; }
    for (const ln of lines) { const mw = Math.max(10, b.w - pad * (o.ta === 'left' ? 1 : 2)); if (thick) ctx.strokeText(ln, tx, ty, mw);
      const G = APPMODE && APPMODE.stars;
      if (G && (o.star || /^(?=.{8}$)★*☆*$/.test(ln))) { // 大変さの★：ふちのついた金。6つ目からは赤。塗っていない☆はうすい茶色（o.star：1つずつ置く時の、何番目か）
        const w = Math.min(ctx.measureText(ln).width, mw), x0 = ctx.textAlign === 'center' ? tx - w / 2 : tx, N = ln.length, n = ln.lastIndexOf('★') + 1, at = (k) => (k <= 0 ? x0 - 50 : k >= N ? x0 + w + 50 : x0 + (w * k) / N), H = b.h + 200, k5 = o.star ? (o.star > 5 ? 0 : N) : 5;
        const side = (from, to, f) => { if (to <= from) return; ctx.save(); ctx.beginPath(); ctx.rect(at(from), ty - H / 2, at(to) - at(from), H); ctx.clip(); f(); ctx.restore(); };
        const full = (col) => () => { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, Math.round(size * 0.11)); ctx.strokeStyle = G.edge; ctx.strokeText(ln, tx, ty, mw); ctx.fillStyle = col; ctx.fillText(ln, tx, ty, mw); };
        side(0, Math.min(n, k5), full(G.fill)); side(k5, n, full(G.hard)); side(n, N, () => { ctx.fillStyle = G.rest; ctx.fillText(ln, tx, ty, mw); });
      } else ctx.fillText(ln, tx, ty, mw);
      if (o.strike) { const w = Math.min(mw, ctx.measureText(ln).width), h = Math.max(2, Math.round(size / 9)), W = Math.round(((w + 8) * (o.strike === true ? 1 : o.strike)) / 2) * 2; if (W > 0) ctx.fillRect(o.ta === 'left' ? tx - 4 : tx - w / 2 - 4, Math.round(ty - h / 2), W, h); } // 終わったものの横線（0～1：引いているとちゅう）
      ty += lh; }
    ctx.restore();
  }
}
// 素材の色だけを変えた絵（形とざらつきはそのまま）。一度作ったらとっておく
const TINTED = new Map();
function tinted(src, x, y, w, h, col) {
  const key = [src, x, y, col].join(); if (TINTED.has(key)) return TINTED.get(key);
  const cv2 = document.createElement('canvas'); cv2.width = w; cv2.height = h; const g = cv2.getContext('2d'); g.drawImage(IMG[src], x, y, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(IMG[src], x, y, w, h, 0, 0, w, h);
  TINTED.set(key, cv2); return cv2;
}
// 円グラフ：中身もふちも素材の絵を切って使う（ドットの大きさは素材と同じ）。parts は [素材の場所, 割合]。square なら同じ布の四角い見本
const PIES = new Map(), PIE_RIM = ['ui-atlas3', 816, 1262, 64, 16], PIE_INK = [22, 28, 46, 255]; // ふち：ゲージの木の枠（下がわ）
const cutPx = ([src, x, y, w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(IMG[src], x, y, w, h, 0, 0, w, h); return { w, h, d: g.getImageData(0, 0, w, h).data }; };
function pieOf(D, { parts, square }) {
  const key = JSON.stringify([D, parts, square]); if (PIES.has(key)) return PIES.get(key);
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = D; const g = cv2.getContext('2d'), im = g.createImageData(D, D), N = D / 2, rim = cutPx(PIE_RIM), tx = parts.map((p) => cutPx(p[0])), turns = Math.round((2 * Math.PI * N) / rim.w);
  const at = (t, x, y) => { const yy = y % (2 * t.h), i = ((yy < t.h ? yy : 2 * t.h - 1 - yy) * t.w + (x % t.w)) * 4; return t.d.subarray(i, i + 4); }; // たては折り返して、つぎ目を出さない
  let sum = 0; const ends = parts.map((p) => (sum += p[1])), cuts = parts.length > 1 ? ends.map((e) => [Math.sin((e / sum) * 2 * Math.PI), -Math.cos((e / sum) * 2 * Math.PI)]) : [];
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const dx = x - N + 0.5, dy = y - N + 0.5, r = Math.hypot(dx, dy), f = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1; let c;
    if (square) { const e = Math.min(x, y, D - 1 - x, D - 1 - y), e2 = Math.min(x, D - 1 - x) + Math.min(y, D - 1 - y); if (e2 < 3) continue; c = e < 3 || e2 < 7 ? PIE_INK : at(tx[0], x, y); }
    else if (r >= N) continue;
    else if (r >= N - rim.h) c = at(rim, Math.floor(f * turns * rim.w), rim.h - 1 - Math.floor(N - r));
    else if (cuts.some(([a, b]) => dx * a + dy * b > -1 && Math.abs(dx * b - dy * a) < 1.5)) c = PIE_INK;
    else { const n = ends.findIndex((e) => f * sum < e); c = at(tx[n < 0 ? tx.length - 1 : n], x, y); }
    im.data.set(c, (y * D + x) * 4);
  }
  g.putImageData(im, 0, 0); if (PIES.size > 60) PIES.clear(); PIES.set(key, cv2); return cv2;
}
// 見開きの本（パソコンの日誌）：素材に無いので、同じ粗さ（4つで1ドット）のドット絵で描く
function drawBook(b) {
  const u = 4, q = (v) => Math.round(v / u) * u, X = q(b.x), Y = q(b.y), W = q(b.w), H = q(b.h), R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const box = (x, y, w, h, c, n) => { for (let i = 0; i < n; i++) { const k = (n - i) * u; R(x + k, y + i * u, w - 2 * k, u, c); R(x + k, y + h - (i + 1) * u, w - 2 * k, u, c); } R(x, y + n * u, w, h - 2 * n * u, c); }; // 角を、段々に落とした四角
  const INK = '#1d2136', mid = q(X + W / 2), L = X + 24, T = Y + 20, PW = W - 48, PH = H - 48;
  box(X, Y + 8, W, H, 'rgba(12,8,8,.35)', 3); box(X, Y, W, H, INK, 3); box(X + u, Y + u, W - 2 * u, H - 2 * u, '#a3504c', 3); // 影・表紙
  R(X + 16, Y + u, W - 32, u, '#c9756a'); R(X + 12, Y + H - 12, W - 24, 8, '#6f3240'); R(mid - 28, Y + u, 56, H - 2 * u, '#6f3240');
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => { const x = i ? X + W - 32 : X + u, y = j ? Y + H - 32 : Y + u; box(x, y, 28, 28, '#e2b552', 2); }); // 角の金具
  ['#8f7657', '#dcc79c', '#b39a72', '#efe0ba'].forEach((c, i) => { const k = (3 - i) * u; R(L - k, T, PW + 2 * k, PH + k, c); }); // 重なった紙のふち
  R(L, T, PW, PH, '#efe3c6'); R(L, T, PW, u, '#fbf3dd');
  [.34, .24, .17, .12, .08, .05, .03].forEach((a, i) => [mid + i * 12, mid - (i + 1) * 12].forEach((x) => R(x, T, 12, PH, `rgba(96,60,36,${a})`))); // のど（まんなか）に向かって暗く
  R(mid - 2, T, u, PH + 12, '#5b3a2c'); [28, 12].forEach((w, i) => { R(mid - w, T + i * u, 2 * w, u, '#6f3240'); R(mid - w, T + PH + 12 - (i + 1) * u, 2 * w, u, '#6f3240'); });
  const bx = X + W - 104, by = T + PH; R(bx - u, by - 20, 36, 80, INK); R(bx, by - 20, 28, 76, '#c5473f'); R(bx, by - 20, 8, 76, '#de6b5a'); R(bx + 8, by + 48, 12, 12, INK); R(bx + 12, by + 44, u, u, INK); // しおり
}
// 文字の書体。アプリで「全部この書体に」（APPMODE.allFont）のときは、★・区切りの線・お知らせの「!」のほかは全部それにする
function famOf(o, st) { const f = o.font || (st && st.font) || S.font || APP.font; return APPMODE && APPMODE.allFont && !/[★☆━◆◇]|- -|^[!！]$/.test(o.text) ? APPMODE.allFont : f; }
const layerOf = (o, c) => o.layer || c.layer || 'obj';
// 重なりの段：島のページでは UI は島の物より上。画面のページでは置いた順（島の物は、前後の UI の間に入り、その中では足もと順）
function stacks() { const m = new Map(); let k = 0; S.objs.forEach((o, i) => { const ui = catOf(o.id).kind === 'ui'; m.set(o, isScreen() ? (ui ? 2 * k++ + 1 : o.over ? 2 * k : 0) : ui ? 1e6 + i : 0); }); return m; }
const Lof = (o, c) => (c.kind === 'ui' ? 3 : { ground: 0, obj: 1, sky: 2 }[layerOf(o, c)]);
function drawSprite(src, a, f, x, y, c, flip, alpha, k = 1) {
  const im = IMG[src]; if (!im) return;
  ctx.save(); ctx.globalAlpha = alpha;
  const sx = f * c.fw + (a.ox || 0), sy = a.row * c.fh + (a.oy || 0);
  if (flip) { ctx.translate(x + c.fw * k, y); ctx.scale(-1, 1); ctx.drawImage(im, sx, sy, c.fw, c.fh, 0, 0, c.fw * k, c.fh * k); }
  else ctx.drawImage(im, sx, sy, c.fw, c.fh, x, y, c.fw * k, c.fh * k);
  ctx.restore();
}
// アプリの動き：同じ o.g の物を「1枚の絵」にして、ずらす・薄くする（1つずつ薄くすると、重なった絵と字が透けてバラバラに見える）
let offCv = null, RUN = null;
function beginRun(g, st) {
  const m = ctx.getTransform(), dx = Math.round((st.dx || 0) / 2) * 2, dy = Math.round((st.dy || 0) / 2) * 2, a = st.alpha ?? 1; RUN = { g, main: ctx, a, dx: dx * m.a, dy: dy * m.d };
  if (a >= 1) { ctx.save(); ctx.translate(dx, dy); return; }
  offCv = offCv || document.createElement('canvas'); if (offCv.width !== cv.width || offCv.height !== cv.height) { offCv.width = cv.width; offCv.height = cv.height; }
  const x = offCv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, offCv.width, offCv.height); x.save(); x.setTransform(m); x.imageSmoothingEnabled = false; ctx = x;
}
function endRun() {
  if (!RUN) return; const R = RUN; RUN = null; ctx.restore(); if (R.a >= 1) return;
  ctx = R.main; if (R.a <= 0) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = R.a; ctx.drawImage(offCv, Math.round(R.dx), Math.round(R.dy)); ctx.restore();
}
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; foamT += dt;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = isScreen() ? S.bg || WATER : WATER; ctx.fillRect(0, 0, cv.width, cv.height);
  { const back = mode === 'play' && APPMODE && APPMODE.backdrop && APPMODE.backdrop(S.name); if (back) { const k = Math.max(cv.width / back.width, cv.height / back.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(back, (cv.width - back.width * k) / 2, (cv.height - back.height * k) / 2, back.width * k, back.height * k); ctx.imageSmoothingEnabled = false; } } // 前の画面をぼかした背景（スクロールしても動かない）
  ctx.save(); ctx.translate(OX, 0); // アプリで左右にのばした分
  const C = camOf(S), K0 = kOf(), ff = Math.floor(foamT * 8) % 16, sy = SY();
  ctx.save(); ctx.translate(0, -sy); // スクロール
  ctx.save(); ctx.scale(K0, K0); ctx.translate(-C.x, -C.y);
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (lv(x, y) < 1) continue;
    let edge = false; for (let j = -1; j <= 1 && !edge; j++) for (let i = -1; i <= 1; i++) if (lv(x + i, y + j) < 1) { edge = true; break; }
    if (edge) ctx.drawImage(IMG.foam, ((ff + x * 3 + y * 5) % 16) * 192, 0, 192, 192, x * TILE - 64, y * TILE - 64, 192, 192);
  }
  ctx.drawImage(groundCv, 0, 0);
  if (grid && mode !== 'play' && (!isScreen() || mode === 'ground' || layerEdit === 'island')) { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); const GN = 1; for (let x = 0; x <= S.w; x += GN) { ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, cv.height); } for (let y = 0; y <= S.h; y += GN) { ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(cv.width, y * TILE + 0.5); } ctx.stroke(); }
  if (isScreen() && mode !== 'play' && S.objs.some((o) => catOf(o.id).kind === 'ui')) { /* 島の広さのふち */ ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([10, 8]); ctx.lineWidth = 2; ctx.strokeRect(1, 1, islW() - 2, islH() - 2); ctx.setLineDash([]); }
  ctx.restore();
  // 並べる：地面に貼る → ふつう（足もとの位置＋手動の調整） → 空
  const items = [], ST = stacks();
  for (const o of S.objs) {
    if (o.hide && (mode === 'play' || (!showHidden && o !== sel))) continue;
    if (mode === 'play' && !isOpen(o)) continue;
    const c = catOf(o.id), r = rt(o); think(o, c, r, dt);
    items.push({ o, c, r, st: ST.get(o) + (o.fix && sy ? 1e7 : 0), L: Lof(o, c), key: c.kind === 'ui' ? 0 : r.py + (o.z || 0) }); // 画面に固定の物は、スクロール中はいちばん上
  }
  if (placing && hover && mode === 'place') { const c = catOf(placing); const gd = dims({}, c); items.push({ o: { id: placing, ghost: true, x: Math.round(hover.x - gd.w / 2), y: Math.round(hover.y - gd.h / 2) }, c, r: { px: hover.x / K0 + C.x, py: hover.y / K0 + C.y, anim: c.def, t: 0, wait: 0, state: 'idle' }, st: 1e9, L: 3, key: 0 }); }
  for (let i = FX.length - 1; i >= 0; i--) { const e = FX[i], c = catOf(e.id); e.t += dt; const f = Math.floor(e.t * c.anims.idle.fps); if (f >= c.anims.idle.n) { FX.splice(i, 1); continue; } items.push({ fx: e, c, f, st: 0, L: 1, key: e.y }); }
  items.sort((a, b) => a.st - b.st || a.L - b.L || a.key - b.key);
  const tm = S.time === 'auto' ? timeNow() : S.time || 'day', lights = [];
  let tinted = tm === 'day', clouded = !(mode === 'play' && APPMODE && APPMODE.clouds && APPMODE.clouds(S.name));
  const GS = mode === 'play' && APPMODE && APPMODE.groups ? APPMODE.groups() : null;
  for (const it of items) {
    const c = it.c, g = (GS && it.o && c.kind === 'ui' && GS[it.o.g] && it.o.g) || null; if (RUN && RUN.g !== g) endRun(); if (g && !RUN) beginRun(g, GS[g]);
    if (!clouded && (c.kind === 'ui' || (isScreen() && it.st > 0))) { drawClouds(dt, C, K0); clouded = true; } // 雲：島の物の上、UI の下（時間帯の色もかかる）
    if (!tinted && (c.kind === 'ui' || (isScreen() && it.st > 0))) { applyTime(tm, lights); tinted = true; }
    if (!tinted && it.o && !it.o.ghost && /^(fire|gob-torch|goldmine-active)/.test(it.o.id)) lights.push(it);
    if (it.fx) { ctx.save(); ctx.scale(K0, K0); ctx.translate(-C.x, -C.y); drawSprite(c.anims.idle.src, c.anims.idle, it.f, Math.round(it.fx.x - c.fw / 2), Math.round(it.fx.y - c.foot), c, false, 1); ctx.restore(); continue; }
    const { o, r } = it;
    if (c.kind === 'ui') { if (o.fix && sy) { ctx.save(); ctx.translate(0, sy); } drawUI(o, c, o.ghost ? 0.6 : !isOpen(o) || o.hide ? 0.18 : layerEdit === 'island' && mode !== 'play' ? 0.3 : 1); if (o.fix && sy) ctx.restore(); continue; }
    ctx.save(); ctx.scale(K0, K0); ctx.translate(-C.x, -C.y);
    let [a, f] = o.ghost ? [animOf(c, c.def), 0] : frame(o, c, r, dt); if (!o.ghost) r.f = f;
    let src = a.src;
    if (!o.ghost && r.hitT > 0) { r.hitT -= dt; if (c.anims.chop) { const ch = c.anims.chop; a = ch; src = ch.src; f = Math.floor(foamT * ch.fps) % ch.n; } else if (c.anims.shine) { const s2 = c.anims.shine; a = s2; src = s2.src; f = Math.floor(foamT * s2.fps) % s2.n; } }
    const K = o.s || 1, x = Math.round(r.px - (c.fw * K) / 2), y = Math.round(r.py - c.foot * K);
    const alpha = o.ghost ? 0.6 : !isOpen(o) || o.hide ? 0.18 : layerOf(o, c) === 'sky' && mode !== 'play' ? 0.75 : 1;
    if (r.inWater) { ctx.save(); ctx.beginPath(); ctx.rect(x - 2, y - 2, c.fw * K + 4, c.foot * K - 14 + 2); ctx.clip(); }
    if (r.state === 'gone' || r.state === 'inside') { if (r.inWater) ctx.restore(); ctx.restore(); continue; } // inside：家の中にいる（見えない）
    if (r.state === 'dying') {
      if (gobDeath() === 'meat') { const mc = catOf('res-m'), sp = mc.anims.spawn, t = r.dieT, fr = Math.floor(t * sp.fps), an = fr < sp.n ? sp : mc.anims.idle;
        drawSprite(an.src, an, fr < sp.n ? fr : 0, Math.round(r.px - (mc.fw * K) / 2), Math.round(r.py - mc.foot * K), mc, false, alpha, K); }
      else { const dc = catOf('dead'), A = dc.anims.idle, B = dc.anims.fade, t = r.dieT, f0 = Math.floor(t * A.fps), useA = f0 < A.n, an = useA ? A : B, fr = useA ? f0 : Math.min(B.n - 1, Math.floor((t - A.n / A.fps) * B.fps));
        drawSprite(an.src, an, fr, Math.round(r.px - (dc.fw * K) / 2), Math.round(r.py - dc.foot * K), dc, r.flip, alpha, K); }
      if (r.inWater) ctx.restore(); ctx.restore(); continue; }
    drawSprite(src, a, f, x, y, c, r.flip, alpha, K);
    if (c.fx && c.fx[r.anim]) drawSprite(c.fx[r.anim], a, f, x, y, c, r.flip, alpha, K);
    if (r.inWater) ctx.restore();
    if (o.role && (mode === 'play' || o === sel) && !isScreen()) label(ROLE_TXT[o.role], r.px, y + c.top * K - 6);
    ctx.restore();
  }
  endRun();
  if (!clouded) drawClouds(dt, C, K0);
  if (!tinted) applyTime(tm, lights);
  ctx.restore(); // スクロールここまで
  { const v = mode === 'play' && APPMODE && APPMODE.veil && APPMODE.veil(); if (v) { const k = Math.max(cv.width / v.img.width, cv.height / v.img.height); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = v.a; ctx.drawImage(v.img, (cv.width - v.img.width * k) / 2, (cv.height - v.img.height * k) / 2, v.img.width * k, v.img.height * k); ctx.restore(); } } // 前の画面の絵を上に重ねて、薄くしていく
  if (isScreen() && mode !== 'play' && screensOf() > 1) { const H = devOf(S).h; ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.setLineDash([16, 10]); ctx.lineWidth = 3; ctx.font = '800 24px "M PLUS Rounded 1c"'; ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (let n = 1; n * H < cv.height; n++) { ctx.beginPath(); ctx.moveTo(0, n * H); ctx.lineTo(cv.width, n * H); ctx.stroke(); ctx.fillText(`↑ ${n}画面目ここまで（ここから下はスクロール）`, 16, n * H - 12); } ctx.restore(); }
  if (mode === 'place' && selection().length > 1) { const B = groupBase(selection()), g = B.box; ctx.save(); ctx.strokeStyle = 'rgba(255,207,61,.9)'; ctx.lineWidth = 2; ctx.setLineDash([3, 6]); ctx.strokeRect(g.x0 - 6, g.y0 - 6, g.x1 - g.x0 + 12, g.y1 - g.y0 + 12); ctx.setLineDash([]); ctx.fillStyle = '#ffcf3d'; ctx.strokeStyle = '#3b3346'; ctx.fillRect(g.x1 - 6, g.y1 - 6, 24, 24); ctx.strokeRect(g.x1 - 6, g.y1 - 6, 24, 24); ctx.restore(); }
  if (mode === 'place' && (sel || multi.size)) { // ペアの仲間・足した物
    const others = new Set([...multi, ...(sel ? groupOf(sel) : [])]); if (sel) others.delete(sel);
    others.forEach((x) => { const q = sbox(x); ctx.save(); ctx.strokeStyle = multi.has(x) ? '#ff4fa3' : 'rgba(255,207,61,.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.strokeRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2); ctx.restore(); });
  }
  if (sel && mode === 'place' && sel.lock) { const q = sbox(sel); ctx.font = '28px sans-serif'; ctx.fillText('🔒', q.x + q.w - 30, q.y + 30); }
  if (sel && mode === 'place') { const b = box(sel), wsel = b.c.kind !== 'ui'; ctx.save(); if (wsel) { ctx.scale(K0, K0); ctx.translate(-C.x, -C.y); } ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 3; ctx.setLineDash([8, 5]); ctx.strokeRect(b.x + 1.5, b.y + b.top + 1.5, b.w - 3, b.foot - b.top - 3); ctx.setLineDash([]);
    if (b.c.kind === 'ui') { ctx.fillStyle = '#ffcf3d'; ctx.strokeStyle = '#3b3346'; ctx.lineWidth = 2; ctx.fillRect(b.x + b.w - 10, b.y + b.h - 10, 20, 20); ctx.strokeRect(b.x + b.w - 10, b.y + b.h - 10, 20, 20); }
    { const sc = catOf(sel.id); if (sc.kind === 'char' && actOf(sel, sc) !== 'stay') { const rg = sel.wander || 60, ell = (rad, col, dash, label) => { ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col.replace(/[\d.]+\)$/, '0.06)'); ctx.lineWidth = 3; ctx.setLineDash(dash); ctx.beginPath(); ctx.ellipse(sel.x, sel.y, rad, rad * 0.7, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.font = '800 20px "M PLUS Rounded 1c"'; ctx.fillStyle = col.replace(/[\d.]+\)$/, '1)'); ctx.textAlign = 'center'; ctx.fillText(label, sel.x, sel.y - rad * 0.7 - 8); ctx.restore(); };
      if (actOf(sel, sc) === 'work' && sc.worker) { ell(rg * 2, 'rgba(255,180,60,0.9)', [6, 8], '仕事をさがす範囲'); S.objs.forEach((b) => { if (b !== sel && catOf(b.id).work && Math.hypot(b.x - sel.x, b.y - sel.y) < rg * 2) { ctx.save(); ctx.fillStyle = 'rgba(255,180,60,0.9)'; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, 7); ctx.fill(); ctx.restore(); } }); }
      ell(rg, 'rgba(90,200,255,0.95)', [12, 6], '歩く範囲'); } }
    if (catOf(sel.id).block) { const fr = footRect(sel); ctx.fillStyle = 'rgba(239,122,90,.25)'; ctx.fillRect(fr.x0, fr.y0, fr.x1 - fr.x0, fr.y1 - fr.y0); }
    if (b.c.kind !== 'ui') { ctx.fillStyle = '#ffcf3d'; ctx.beginPath(); ctx.arc(sel.x, sel.y, 5, 0, 7); ctx.fill(); } ctx.restore(); }
  if (GUIDES && drag) { ctx.save(); ctx.strokeStyle = '#ff4fa3'; ctx.lineWidth = Math.max(2, 2 / zoom); ctx.setLineDash([12, 6]); ctx.font = `800 ${Math.round(22 / Math.max(zoom, 0.5))}px "M PLUS Rounded 1c"`; ctx.fillStyle = '#ff4fa3';
    for (const [x, t] of GUIDES.v) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, cv.height); ctx.stroke(); if (t) ctx.fillText(t, x + 8, 30); }
    for (const [y, t] of GUIDES.h) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(cv.width, y + 0.5); ctx.stroke(); if (t) ctx.fillText(t, 8, y - 8); }
    ctx.restore(); }
  if (drag && drag.marquee && drag.moved) { ctx.save(); ctx.fillStyle = 'rgba(255,79,163,.08)'; ctx.strokeStyle = '#ff4fa3'; ctx.lineWidth = Math.max(2, 2 / zoom); ctx.setLineDash([10, 6]); const x = Math.min(drag.sx, drag.ex), y = Math.min(drag.sy, drag.ey), w = Math.abs(drag.ex - drag.sx), h = Math.abs(drag.ey - drag.sy); ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); ctx.restore(); }
  if (mode === 'ground' && hover) { const w = wp(hover), N = brush === 3 ? 1 : APP.grid || 1, gx = Math.floor(w.cx / N) * N, gy = Math.floor(w.cy / N) * N; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect((gx * TILE - C.x) * K0 + 1.5, (gy * TILE - C.y) * K0 + 1.5, TILE * N * K0 - 3, TILE * N * K0 - 3); }
  ctx.restore(); // のばした分ここまで
  requestAnimationFrame(loop);
}
// 雲：ときどき1つずつ、左から右へゆっくり流れる（アプリのホームだけ）
// 大きさ・高さ・速さは毎回ちがう。同時に2つまで。前の雲と同じ高さは避ける。大きい（近い）雲ほど少し速い
const CLOUDS = [], CLD = { next: 0, lastY: null, first: true };
function drawClouds(dt, C, K0) {
  const L = C.x - OX / K0, R = C.x + (cv.width - OX) / K0, T = C.y, H = cv.height / K0, rnd = (a, b) => a + Math.random() * (b - a);
  const spawn = (atX) => {
    let y; for (let i = 0; i < 8; i++) { y = T + H * rnd(0.04, 0.62); if (CLD.lastY == null || Math.abs(y - CLD.lastY) > H * 0.18) break; }
    CLD.lastY = y; const s = rnd(0.34, 0.6), id = 'cloud' + (1 + Math.floor(Math.random() * 8));
    CLOUDS.push({ id, s, y, x: atX != null ? atX : L - 576 * s - 10, v: 5 + s * 12 + rnd(-1.5, 1.5) });
  };
  CLD.next -= dt;
  if (CLD.first) { CLD.first = false; spawn(rnd(L, R - 200)); CLD.next = rnd(12, 30); } // 開いた時から1つ浮かんでいる
  else if (CLD.next <= 0 && CLOUDS.length < 2) { spawn(); CLD.next = rnd(18, 50); }
  ctx.save(); ctx.scale(K0, K0); ctx.translate(-C.x, -C.y); ctx.globalAlpha = 0.92;
  for (let i = CLOUDS.length - 1; i >= 0; i--) {
    const k = CLOUDS[i], im = IMG[k.id]; k.x += k.v * dt;
    if (k.x > R + 20) { CLOUDS.splice(i, 1); continue; }
    if (im) ctx.drawImage(im, Math.round(k.x), Math.round(k.y), Math.round(576 * k.s), Math.round(256 * k.s));
  }
  ctx.restore();
}
// 時間帯：島（地面・水・島の物）だけに色をかける。UI はそのまま
function applyTime(tm, lights) {
  if (tm === 'day') return;
  const W = cv.width, H = cv.height; ctx.save();
  const T = { morning: [['multiply', 'rgb(255,246,232)', 1], ['soft-light', 'rgba(255,214,170,0.35)', 1]], evening: [['multiply', 'rgb(240,190,186)', 0.9], ['soft-light', 'rgba(255,140,70,0.28)', 1]], night: [['multiply', 'rgb(78,92,156)', 0.92], ['screen', 'rgba(40,60,120,0.12)', 1]] }[tm] || [];
  for (const [op, col, a] of T) { ctx.globalCompositeOperation = op; ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(-OX, -H, W, H * 6); }
  if (tm === 'evening' || tm === 'night') { // 火のまわりだけ明るく（ゆっくりゆらぐ）
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    const C = camOf(S), k0 = kOf(); for (const it of lights) { const K = it.o.s || 1, x = (it.r.px - C.x) * k0, y = (it.r.py - C.y - 20 * K) * k0, rr = (tm === 'night' ? 150 : 100) * K * k0 * (1 + Math.sin(foamT * 2 + x) * 0.04);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, tm === 'night' ? 'rgba(255,170,80,0.45)' : 'rgba(255,170,90,0.25)'); g.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  }
  ctx.restore();
}
function label(t, cx, y) {
  ctx.font = '800 22px "M PLUS Rounded 1c", sans-serif'; const w = ctx.measureText(t).width + 24;
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(cx - w / 2, y - 34, w, 32, 16); ctx.fill();
  ctx.fillStyle = '#3b3346'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, y - 18);
}

/* ---------- 一覧・図鑑 ---------- */
function thumb(c, a, box = 70, animate = false) {
  if (c.virtual) return `<i style="width:60px;height:40px;display:grid;place-items:center;font:800 24px 'M PLUS Rounded 1c';color:var(--ink)">あア</i>`;
  const s = Math.min(1, box / Math.max(c.fw, c.fh)), im = IMG[a.src], W = im ? im.width * s : 0, H = im ? im.height * s : 0;
  const st = `width:${c.fw * s}px;height:${c.fh * s}px;background-image:url(ts/${a.src}.png);background-size:${W}px ${H}px;background-position:${-(a.ox || 0) * s}px ${-(a.row * c.fh + (a.oy || 0)) * s}px;image-rendering:pixelated`;
  return animate && a.n > 1 ? `<i class="spr" style="${st};--to:${-a.n * c.fw * s}px;--n:${a.n};--d:${a.n / a.fps}s;--y:${-(a.row * c.fh + (a.oy || 0)) * s}px"></i>` : `<i style="${st}"></i>`;
}
let placingPreset = null;
function renderTabs() {
  const groups = ['★ マイ部品', ...new Set(CAT.map((c) => c.g))];
  $('tabs').innerHTML = groups.map((g) => `<button data-tab="${esc(g)}" class="${g === tab ? 'on' : ''}">${esc(g)}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; renderTabs(); }));
  const col = ls.get('shelfColor', 'blue'), has = CAT.filter((c) => c.g === tab && c.color), cols = [...new Set(has.map((c) => c.color))];
  const cur = cols.includes(col) ? col : cols[0];
  const list = CAT.filter((c) => c.g === tab && !(c.color && c.color !== cur));
  $('colors').innerHTML = cols.length ? `<span style="font-size:12px;color:var(--mute);align-self:center">色</span>${cols.map((k) => `<button data-col="${k}" class="${cur === k ? 'on' : ''}">${COLORS[k]}</button>`).join('')}` : ''; $('colors').hidden = !cols.length;
  if (tab === '★ マイ部品') {
    $('colors').hidden = true;
    $('items').innerHTML = APP.presets.map((p) => { const c = catOf(p.common.id); if (!c) return ''; const n = PAGES.reduce((a, P) => a + P.objs.filter((x) => x.preset === p.pid).length, 0);
      return `<div class="it${placingPreset === p.pid ? ' sel' : ''}" data-pid="${p.pid}" title="${esc(p.name)}（${n}か所で使用中）"><span class="th">${thumb(c, animOf(c, c.def))}</span><small>${esc(p.name)} <b>${n}</b></small></div>`; }).join('') || '<p style="grid-column:1/-1;font-size:12px;color:var(--mute)">まだありません。物を選んで、右の「マイ部品にする」を押すと、ここに入ります。</p>';
    $('items').querySelectorAll('[data-pid]').forEach((el) => (el.onclick = () => { const p = APP.presets.find((x) => x.pid === el.dataset.pid); placingPreset = placingPreset === p.pid ? null : p.pid; placing = placingPreset ? p.common.id : null; sel = null; setMode('place'); renderTabs(); renderProps(); hintText(); }));
    return;
  }
  $('items').innerHTML = list.map((c) => `<div class="it${placing === c.id ? ' sel' : ''}" draggable="true" data-id="${c.id}" title="${esc(c.label)}（動き ${Object.keys(c.anims).length}）"><span class="th">${thumb(c, animOf(c, c.def))}</span><small>${esc(c.label)}${Object.keys(c.anims).length > 1 ? ` <b>${Object.keys(c.anims).length}</b>` : ''}</small></div>`).join('');
  $('colors').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { ls.set('shelfColor', b.dataset.col); renderTabs(); }));
  $('items').querySelectorAll('.it').forEach((el) => {
    el.onclick = () => { placingPreset = null; placing = placing === el.dataset.id ? null : el.dataset.id; sel = null; setMode('place'); renderTabs(); renderProps(); hintText(); };
    el.ondragstart = (e) => e.dataTransfer.setData('text/ise', el.dataset.id);
  });
}
function openBook() {
  const groups = [...new Set(CAT.map((c) => c.g))]; let g = ls.get('bookTab', groups[0]); if (!groups.includes(g)) g = groups[0];
  const draw = () => {
    const list = CAT.filter((c) => c.g === g && (!c.color || c.color === 'blue' || !CAT.some((x) => x.base === c.base && x.color === 'blue')));
    $('bookBody').innerHTML = `<div class="tabs" style="border:0;padding:0 0 10px">${groups.map((x) => `<button data-g="${esc(x)}" class="${x === g ? 'on' : ''}">${esc(x)}</button>`).join('')}</div>
      ${list.map((c) => `<div class="bk"><h4>${esc(c.label.replace(/（[青赤黄紫黒]）|・[青赤黄紫黒]）/, (m) => (m.startsWith('・') ? '）' : '')))}<small>${c.color ? '色ちがい ' + CAT.filter((x) => x.base === c.base).length + '色・' : ''}動き ${Object.keys(c.anims).length}</small></h4>
        <div class="bk-row">${Object.entries(c.anims).map(([k, a]) => `<figure>${thumb(c, a, 96, true)}<figcaption>${esc(anName(k))}<br><span>${a.n}コマ</span></figcaption></figure>`).join('')}</div></div>`).join('')}`;
    $('bookBody').querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { g = b.dataset.g; ls.set('bookTab', g); draw(); }));
  };
  draw(); $('book').hidden = false;
}

/* ---------- 右の欄 ---------- */
let propTab = 'set';
function renderProps() {
  const n = S.notes ? (S.notes.memo ? 1 : 0) + S.notes.rules.length : 0;
  $('ptabs').innerHTML = `<button data-pt="set" class="${propTab === 'set' ? 'on' : ''}">設定</button><button data-pt="memo" class="${propTab === 'memo' ? 'on' : ''}">メモ・指示${n ? ` <b>${n}</b>` : ''}</button>`;
  $('ptabs').querySelectorAll('[data-pt]').forEach((b) => (b.onclick = () => { propTab = b.dataset.pt; renderProps(); }));
  if (propTab === 'memo') return renderMemo($('props'));
  renderPropsMain();
}
const WHENS = ['押したとき', '初めて開いたとき', 'このページを開いたとき', 'クエストをクリアしたとき', 'レベルが上がったとき', 'コインが足りないとき', '夜になったとき', '何日も開かなかったとき'];
function objName(o) { const c = catOf(o.id); return (o.text ? `「${String(o.text).replace(/\s+/g, ' ').trim().slice(0, 14)}」の` : '') + c.label.replace(/（.*/, ''); }
function rulesText(P) {
  const N = P.notes || { memo: '', rules: [] }, find = (u) => P.objs.find((o) => o.uid === u);
  const lines = [`■ページ「${P.name}」（${P.screen ? devOf(P).label + 'の画面 ' + devOf(P).size : '島'}）`];
  if (N.memo.trim()) lines.push('メモ：', ...N.memo.trim().split('\n').map((l) => '  ' + l));
  if (N.rules.length) { lines.push('こうしたら、こうする：'); N.rules.forEach((r) => { const o = r.obj && find(r.obj); lines.push(`  ・${o ? objName(o) + '（' + o.id + '、位置 ' + Math.round(o.x) + ',' + Math.round(o.y) + '）を' : ''}${r.when || '（いつ？）'} → ${r.then || '（どうする？）'}`); }); }
  return lines.join('\n');
}
function renderMemo(el) {
  const N = S.notes, here = sel;
  el.innerHTML = `<h2>${esc(S.name)} のメモ・指示</h2><p>ここに書いたことは、このページと一緒に保存され、「Claudeへ送る」で届きます。あとから何度でも書き直せます。</p>
    <h3>メモ（自由に）</h3><textarea id="mMemo" rows="6" class="ta" placeholder="思いついたこと、気になるところ、あとでやりたいこと…">${esc(N.memo)}</textarea>
    <h3>こうしたら、こうする</h3>
    ${N.rules.map((r, i) => { const o = r.obj && S.objs.find((x) => x.uid === r.obj); return `<div class="rule" data-i="${i}">
      <div class="row"><span class="tag">${o ? esc(objName(o)) : 'ページ全体'}</span>${o ? `<button data-sel="${i}" class="mini">選ぶ</button>` : ''}<span class="grow"></span><button data-del="${i}" class="mini" style="color:var(--acc)">消す</button></div>
      <input class="ta" data-when="${i}" list="whenList" value="${esc(r.when || '')}" placeholder="いつ（例：押したとき）">
      <textarea class="ta" data-then="${i}" rows="2" placeholder="どうする（例：紙がくるっと開いて、クエストの一覧が出る）">${esc(r.then || '')}</textarea></div>`; }).join('') || '<p>まだありません。</p>'}
    <datalist id="whenList">${WHENS.map((w) => `<option value="${w}">`).join('')}</datalist>
    <div class="row"><button id="mAddPage">＋ ページ全体の指示</button>${here ? `<button id="mAddObj" class="pri">＋「${esc(objName(here))}」の指示</button>` : ''}</div>
    ${here ? '' : '<p>物をえらんでからここを開くと、その物についての指示を足せます。</p>'}
    <h3>Claude に渡す文</h3><textarea id="mOut" rows="7" class="ta" readonly>${esc(rulesText(S))}</textarea>
    <div class="row"><button id="mCopy">コピー</button><button id="mSend" class="pri">この指示を Claude へ送る</button></div>`;
  const upd = () => { save(); $('mOut').value = rulesText(S); renderPages(); };
  $('mMemo').oninput = (e) => { N.memo = e.target.value; upd(); };
  el.querySelectorAll('[data-when]').forEach((x) => (x.oninput = () => { N.rules[+x.dataset.when].when = x.value; upd(); }));
  el.querySelectorAll('[data-then]').forEach((x) => (x.oninput = () => { N.rules[+x.dataset.then].then = x.value; upd(); }));
  el.querySelectorAll('[data-del]').forEach((x) => (x.onclick = () => { N.rules.splice(+x.dataset.del, 1); save(); renderProps(); renderPages(); }));
  el.querySelectorAll('[data-sel]').forEach((x) => (x.onclick = () => { sel = S.objs.find((o) => o.uid === N.rules[+x.dataset.sel].obj) || null; setModeKeep(); }));
  $('mAddPage').onclick = () => { N.rules.push({ when: '', then: '' }); save(); renderProps(); };
  if ($('mAddObj')) $('mAddObj').onclick = () => { N.rules.push({ obj: here.uid, when: '押したとき', then: '' }); save(); renderProps(); };
  $('mCopy').onclick = async () => { try { await navigator.clipboard.writeText($('mOut').value); toast('コピーしました'); } catch (e) { $('mOut').select(); toast('選んだので、Ctrl+C でコピーしてください'); } };
  $('mSend').onclick = () => openSend(true);
}
function fixRow(o) { return S.screen && catOf(o.id).kind === 'ui' && screensOf() > 1 ? `<div class="row"><label><input type="checkbox" onchange="window.__ise_fix(this.checked)" ${o.fix ? 'checked' : ''}> 画面に固定（スクロールしても動かない）</label></div>` : ''; }
window.__ise_fix = (v) => { snapshot(); groupOf(sel).forEach((x) => (v ? (x.fix = 1) : delete x.fix)); save(); };
function hideRow(o) { return S.screen ? `<div class="row"><label><input type="checkbox" onchange="window.__ise_hide(this.checked)" ${o.hide ? 'checked' : ''}> ${devOf(S).label}の画面では出さない</label></div>` : ''; }
window.__ise_hide = (v) => { snapshot(); sel.hide = v || undefined; save(); };
function noteLink(o) { const n = S.notes.rules.filter((r) => r.obj === o.uid).length; return `<h3>この物への指示</h3><div class="row"><button onclick="window.__ise_memo()">${n ? n + '件の指示を見る' : '指示を足す（こうしたら、こうする）'}</button></div>`; }
window.__ise_memo = () => { propTab = 'memo'; renderProps(); };
function setModeKeep() { if (mode !== 'place') setMode('place'); renderProps(); }
// 奥へ・手前へ：同じ段・同じレイヤーで、絵が重なっている物を1つ（dir=±99 なら全部）追い越す
function stepZ(o, dir) {
  const ST = stacks(), c = catOf(o.id), L = Lof(o, c), key = (x) => x.y + (x.z || 0), b = sbox(o);
  const over = S.objs.filter((x) => x !== o && catOf(x.id).kind !== 'ui' && !x.hide && ST.get(x) === ST.get(o) && Lof(x, catOf(x.id)) === L && (() => { const q = sbox(x); return q.x < b.x + b.w && b.x < q.x + q.w && q.y < b.y + b.h && b.y < q.y + q.h; })());
  const me = key(o), ahead = over.filter((x) => key(x) > me).sort((a, b2) => key(a) - key(b2)), behind = over.filter((x) => key(x) <= me).sort((a, b2) => key(b2) - key(a));
  const tgt = dir > 0 ? (dir > 1 ? ahead[ahead.length - 1] : ahead[0]) : dir < -1 ? behind[behind.length - 1] : behind[0];
  if (!tgt) return toast(dir > 0 ? 'これより手前に重なっている物はありません' : 'これより奥に重なっている物はありません');
  snapshot(); o.z = key(tgt) - o.y + (dir > 0 ? 1 : -1); if (o.z === 0) o.z = dir > 0 ? 1 : -1; RT.delete(o.uid); afterChange();
}
function renderPropsMain() {
  const el = $('props');
  if (mode === 'play') { el.innerHTML = `<h2>お試し</h2><p>アプリと同じように動きます。役割をつけた物を押すと、何が起きるかが出ます。</p><p>・人や動物は、同じ高さの地面だけを歩きます（崖は上り下りしません）。<br>・建物の土台は通り抜けません。<br>・「水に入る」をつけた物だけ水に入ります（水しぶきが出ます）。<br>・「働く」にした村人は、近くの金の石・岩・木・まき・建物で作業して、金やまきを運びます。</p><p>「物を置く・動かす」に戻ると、元の位置に戻ります。</p>`; return; }
  if (!sel && isScreen()) {
    el.innerHTML = `<h2>${esc(S.name)}</h2><p>${devOf(S).label}の画面（${devOf(S).size}）・置いた物 ${S.objs.length}個</p>
      <h3>画面の大きさ</h3><div class="row">${Object.entries(DEVICES).map(([k, d]) => `<button data-dev2="${k}" class="${(S.device || 'phone') === k ? 'on' : ''}">${d.label}（${d.size}）</button>`).join('')}</div>
      <p>このページだけ切りかわります（上の 📱／🖥 も同じ）。物も文字も同じで、位置と大きさだけ画面ごとに覚えます。はじめて切りかえたときは自動で並べるので、あとは好きに直してください。</p><div class="row"><button onclick="window.__ise_allview('phone')" class="mini">全部のページをスマホに</button><button onclick="window.__ise_allview('pc')" class="mini">全部のページをパソコンに</button></div>
      ${S.objs.some((o) => o.hide) ? `<div class="row"><label><input type="checkbox" id="showHid" ${showHidden ? 'checked' : ''}> ${devOf(S).label}で出さない物も、うすく見せる（${S.objs.filter((o) => o.hide).length}個）</label></div>` : ''}
      <h3>ページの長さ（スクロール）</h3>${sizeCtl('plen', screensOf(), { min: 1, max: 4, step: 0.25, unit: '画面', presets: [1, 1.5, 2, 3] })}
      <p>1より長くすると、${devOf(S).label}でスクロールするページになります。編集中は全体が見えて、白い点線が「1画面目ここまで」です。「お試し」ではホイールかドラッグでスクロールできます。上のバーや下のボタンは、物の欄の「画面に固定」でスクロールしても動かなくなります。</p>
      <h3>島の大きさ（拡大・全部のページ共通）</h3>${zoomRow()}
      <h3>文字の種類（このページの基本）</h3><div class="row"><select id="pgFont"><option value="">アプリ共通（${esc((FONTS.find((f) => f[0] === APP.font) || FONTS[0])[1])}）</option>${FONTS.map(([f, t]) => `<option value="${f}" ${S.font === f ? 'selected' : ''}>${t}</option>`).join('')}</select><button id="pgFontAll">全部の文字をこれに</button></div>
      <h3>使い方</h3><p>左の「UI・…」の一覧から紙・リボン・ボタン・アイコンなどを置きます。<br>押すと、文字・大きさ・色を変えられます。右下の黄色い四角をドラッグで大きさを変えられます（Shift でこまかく）。<br>紙や板は、ふちをくずさずに、好きな大きさにのびます。</p>
      <h3>背景の色</h3><div class="row">${Object.entries(BGS).map(([k, t]) => `<button data-bg="${k}" class="${S.bg === k ? 'on' : ''}"><i style="display:inline-block;width:14px;height:14px;border-radius:4px;vertical-align:-2px;background:${k}"></i> ${t}</button>`).join('')}</div>
      <p>「地面をぬる」で、画面の中に島を作ることもできます。</p>
      <h3>ページを押したとき</h3><p>ボタンなどに「押したら行くページ」をつけると、「お試し」でページを行き来できます。</p>
      <h3>このページ</h3><div class="row"><button id="pgDup">複製</button><button id="pgUp">← 前へ</button><button id="pgDown">後ろへ →</button>${clearButtons()}<button id="pgDel" style="color:var(--acc)">ページを消す</button></div>`;
    el.querySelectorAll('[data-bg]').forEach((b) => (b.onclick = () => { snapshot(); S.bg = b.dataset.bg; afterChange(); }));
    el.querySelectorAll('[data-dev2]').forEach((b) => (b.onclick = () => setView(b.dataset.dev2)));
    if ($('showHid')) $('showHid').onchange = (e) => { showHidden = e.target.checked; };
    zoomWire(el);
    sizeWire(el, 'plen', (v, fin) => { S.screens = S.screens || {}; S.screens[S.device || 'phone'] = Math.max(1, Math.min(4, v)); rebuildGround(); applyZoom(); if (fin) { save(); fitZoom(); } });
    $('pgFont').onchange = (e) => { snapshot(); S.font = e.target.value || undefined; afterChange(); };
    $('pgFontAll').onclick = () => { snapshot(); S.font = $('pgFont').value || undefined; S.objs.forEach((o) => delete o.font); afterChange(); toast('このページの文字を全部そろえました'); };
    el.querySelectorAll('[data-clr]').forEach((b) => (b.onclick = () => clearLayer(b.dataset.clr)));
    pageButtons();
    return;
  }
  if (!sel) {
    el.innerHTML = `<h2>${esc(S.name)}</h2><p>${S.w}×${S.h}マス・置いた物 ${S.objs.length}個</p>
      <h3>使い方</h3><p>① 「地面をぬる」で島の形を作る<br>② 左の一覧から物をえらんで、島をクリックで置く（ドラッグでもOK）<br>③ 置いた物を押すと、ここで動き・重なり・役割・出てくる時期を変えられる<br>④ 「お試し」で動きを確かめて、「Claudeへ送る」<br>「図鑑」で、全部の物と動きを見られます。</p>
      <h3>島がにぎやかになる順番</h3>${stageList()}
      <h3>役割がついた物</h3>${ROLES.slice(1).map(([k, t]) => { const n = S.objs.filter((o) => o.role === k).length; return `<p>${t}：${n ? n + '個' : '<b style="color:var(--acc)">まだありません</b>'}</p>`; }).join('')}
      <h3>キー</h3><p>矢印で1ドット（Shiftで8ドット）、Delete で削除、Ctrl+D で複製、Ctrl+Z で元に戻す、Esc で選択をやめる</p>
      <h3>最初から</h3><div class="row"><button id="resetBtn">見本の島に戻す</button><button id="clearBtn">まっさらにする</button></div>
      <h3>このページ</h3><div class="row"><button id="pgDup">複製</button><button id="pgUp">← 前へ</button><button id="pgDown">後ろへ →</button><button id="pgDel" style="color:var(--acc)">ページを消す</button></div>`;
    $('resetBtn').onclick = () => { snapshot(); setS({ ...starter(), name: S.name }); resetRT(); afterChange(true); };
    $('clearBtn').onclick = () => { snapshot(); setS({ name: S.name, w: S.w, h: S.h, color: S.color, tiles: blank(S.w, S.h), objs: [] }); resetRT(); afterChange(true); };
    pageButtons();
    return;
  }
  if (catOf(sel.id).kind === 'ui') return renderUIProps(el);
  const c = catOf(sel.id), o = sel, act = actOf(o, c), anims = Object.keys(c.anims);
  const loopAnims = anims.filter((k) => !(c.kind === 'char' && /^(run|run_)/.test(k)));
  const g0 = ground(o.x, o.y);
  el.innerHTML = `<h2>${esc(c.label)}</h2><p>位置 ${Math.round(o.x)}, ${Math.round(o.y)}・足もと：${{ '-1': '<b style="color:var(--acc)">崖の面</b>', 0: '水', 1: '草地', 2: '台地', 1.5: '坂' }[g0]}</p>
    <h3>役割（アプリでの意味）</h3><div class="roles">${ROLES.map(([k, t]) => `<button data-role="${k}" class="${(o.role || '') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <h3>いつ島に出てくるか</h3>${o.role === 'quest' || o.role === 'hero' ? '<p>「今日のクエスト」と「相棒」は、いつも最初からいます。</p>' : `<div class="roles"><button data-unlock="start" class="${unlockOf(o) === 'start' ? 'on' : ''}">最初から</button><button data-unlock="lv" class="${unlockOf(o) === 'lv' ? 'on' : ''}">レベルで出る</button><button data-unlock="shop" class="${unlockOf(o) === 'shop' ? 'on' : ''}">ショップで買う</button></div>
      ${unlockOf(o) === 'lv' ? `<div class="row"><span>Lv</span><input type="range" id="pLv" min="2" max="30" value="${o.lv || 2}"><b id="pLvV">${o.lv || 2}</b></div>` : ''}
      ${unlockOf(o) === 'shop' ? `<div class="row"><span>値段</span><input type="number" id="pPrice" min="0" max="9999" step="10" value="${o.price || 50}" style="width:6em"><span>コイン</span></div><div class="row"><span>買えるのは</span><input type="range" id="pLv" min="1" max="30" value="${o.lv || 1}"><b id="pLvV">${(o.lv || 1) > 1 ? 'Lv' + o.lv + 'から' : 'いつでも'}</b></div>` : ''}`}
    ${/^gob-/.test(o.id) ? `<h3>倒されたとき（ゴブリン全部）</h3><div class="roles"><button data-gd="skull" class="${gobDeath() === 'skull' ? 'on' : ''}">ドクロになる</button><button data-gd="meat" class="${gobDeath() === 'meat' ? 'on' : ''}">肉がぽんっと出る</button></div><p>「お試し」で、村人がゴブリンにぶつかると見られます。どちらのあとも、村人が肉を持って走ります。</p>` : ''}
    ${c.kind === 'char' ? `<h3>動き方</h3><div class="roles"><button data-act="stay" class="${act === 'stay' ? 'on' : ''}">その場で</button><button data-act="wander" class="${act === 'wander' ? 'on' : ''}">歩き回る</button>${c.worker ? `<button data-act="work" class="${act === 'work' ? 'on' : ''}">働く</button>` : ''}</div>
      ${act === 'work' ? '<p>歩く範囲（青いだ円）の2倍以内（オレンジのだ円）にある、金の石・岩・木・切り株・まき・建物で作業します（オレンジの点）。金やまきは運んで戻り、止まってから2秒持っています。ゴブリンにぶつかると、ナイフで倒して肉を持って帰ります。</p>' : ''}
      ${act !== 'stay' ? `<div class="row"><span>歩く範囲</span><input type="range" id="pWander" min="20" max="300" step="10" value="${o.wander || 60}"><b id="pWanderV">${o.wander || 60}</b></div>
        <div class="row"><label><input type="checkbox" id="pSwim" ${o.swim ? 'checked' : ''}> 水に入る（水しぶきが出る）</label></div>` : ''}
      ${c.anims.idle_axe ? `<div class="row"><span>持ち物</span><select id="pTool"><option value="">なし</option>${Object.entries(TOOLS).map(([k, t]) => `<option value="${k}" ${o.tool === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}` : ''}
    ${(c.kind !== 'char' || act === 'stay') && loopAnims.length > 1 ? `<h3>${c.kind === 'char' ? 'その場でする動き' : '動き'}</h3><div class="anims">${loopAnims.map((k) => `<button data-anim="${k}" class="${(o.anim || c.def) === k ? 'on' : ''}">${thumb(c, c.anims[k], 44)}<span>${esc(anName(k))}</span></button>`).join('')}</div>` : ''}
    ${c.kind !== 'still' ? `<div class="row"><span>速さ</span><input type="range" id="pSpd" min="0" max="2" step="0.1" value="${o.spd ?? 1}"><b id="pSpdV">${o.spd ?? 1}</b></div>
      <div class="row"><span>止まる時間</span><input type="range" id="pPause" min="0" max="10" step="0.5" value="${o.pause ?? c.pause}"><b id="pPauseV">${o.pause ?? c.pause}秒</b></div><p>動きを1回したあと、少し止まります。0 だとずっと動きます。</p>` : '<p>この物は動きません。</p>'}
    ${isScreen() ? alignRow(o) : ''}
    ${pairRow(o)}${presetRow(o)}
    ${noteLink(o)}${hideRow(o)}
    ${groupSizeRow()}
    <h3>大きさ</h3>${sizeCtl('ws', o.s || 1, { min: 0.25, max: 4, step: 0.05, presets: [0.75, 1, 1.25, 1.5, 2, 3] })}<p>Shift を押しながらピンチ（Ctrl＋Shift＋ホイール）でも変えられます。</p>
    <h3>重なり（レイヤー）</h3>
    <div class="roles"><button data-layer="ground" class="${layerOf(o, c) === 'ground' ? 'on' : ''}">地面に貼る</button><button data-layer="obj" class="${layerOf(o, c) === 'obj' ? 'on' : ''}">ふつう</button><button data-layer="sky" class="${layerOf(o, c) === 'sky' ? 'on' : ''}">空（いちばん上）</button></div>
    <div class="row"><button id="pBackAll">いちばん奥</button><button id="pBack">奥へ</button><button id="pFront">手前へ</button><button id="pFrontAll">いちばん手前</button></div>
    <div class="row"><b style="font-size:12px">${o.z ? '手動で調整中' : '自動（足もとの順）'}</b><button id="pZ0">自動に戻す</button></div>
    ${isScreen() ? `<div class="row"><span style="font-size:12px">UIとの重なり</span><button data-over="0" class="${o.over ? '' : 'on'}">島の中（UIより下）</button><button data-over="1" class="${o.over ? 'on' : ''}">UIより上</button></div>` : ''}
    <p>ふつうは、足もと（黄色の点）が下にある物ほど手前に出ます。「奥へ・手前へ」は、重なっている物を1つずつ追い越します。${isScreen() ? '「UIより上」は、ショップの棚の品物のように、紙や板の上に見せたいときだけ。' : ''}${c.block ? '赤い四角は、人や動物が通れない土台です。' : ''}</p>
    <h3>向き・ほか</h3><div class="row"><button id="pFlip" class="${o.flip ? 'on' : ''}">左右反転</button><button id="pDup">複製</button><button id="pDel" style="color:var(--acc)">削除</button></div>
    ${c.color ? `<div class="row"><span>色</span>${CAT.filter((x) => x.base === c.base).map((x) => `<button data-recolor="${x.id}" class="${x.id === c.id ? 'on' : ''}" style="min-height:28px;padding:0 8px">${COLORS[x.color]}</button>`).join('')}</div>` : ''}`;
  const upd = () => { RT.delete(o.uid); afterChange(); };
  el.querySelectorAll('[data-unlock]').forEach((b) => (b.onclick = () => { snapshot(); o.unlock = b.dataset.unlock; if (o.unlock === 'lv' && !o.lv) o.lv = 2; if (o.unlock === 'shop' && o.price == null) o.price = 50; if (o.unlock === 'shop' && o.lv == null) o.lv = 1; afterChange(); }));
  if ($('pLv')) { $('pLv').onpointerdown = snapshot; $('pLv').oninput = (e) => { o.lv = +e.target.value; $('pLvV').textContent = unlockOf(o) === 'shop' ? (o.lv > 1 ? 'Lv' + o.lv + 'から' : 'いつでも') : o.lv; save(); }; $('pLv').onchange = renderStageBar; }
  if ($('pPrice')) $('pPrice').onchange = (e) => { snapshot(); o.price = Math.max(0, +e.target.value | 0); save(); renderStageBar(); };
  el.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => { snapshot(); if (b.dataset.role === 'hero') S.objs.forEach((x) => x.role === 'hero' && (x.role = '')); o.role = b.dataset.role; afterChange(); }));
  el.querySelectorAll('[data-gd]').forEach((b) => (b.onclick = () => { APP.gobDeath = b.dataset.gd; saveApp(); renderProps(); }));
  el.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => { snapshot(); o.act = b.dataset.act; if (o.act !== 'stay' && !o.wander) o.wander = o.act === 'work' ? 120 : 60; upd(); }));
  el.querySelectorAll('[data-anim]').forEach((b) => (b.onclick = () => { snapshot(); o.anim = b.dataset.anim === c.def ? undefined : b.dataset.anim; upd(); }));
  el.querySelectorAll('[data-layer]').forEach((b) => (b.onclick = () => { snapshot(); o.layer = b.dataset.layer === (c.layer || 'obj') ? undefined : b.dataset.layer; afterChange(); }));
  el.querySelectorAll('[data-recolor]').forEach((b) => (b.onclick = () => { snapshot(); o.id = b.dataset.recolor; upd(); }));
  if (isScreen()) alignWire(el, o);
  groupSizeWire(el);
  sizeWire(el, 'ws', (v, fin) => { o.s = v === 1 ? undefined : v; RT.delete(o.uid); if (fin) upd(); else save(); });
  $('pBack').onclick = () => stepZ(o, -1); $('pFront').onclick = () => stepZ(o, 1);
  $('pBackAll').onclick = () => stepZ(o, -99); $('pFrontAll').onclick = () => stepZ(o, 99);
  el.querySelectorAll('[data-over]').forEach((b) => (b.onclick = () => { snapshot(); o.over = b.dataset.over === '1' ? 1 : undefined; afterChange(); }));
  $('pZ0').onclick = () => { snapshot(); delete o.z; afterChange(); };
  if ($('pSwim')) $('pSwim').onchange = (e) => { snapshot(); o.swim = e.target.checked || undefined; save(); };
  if ($('pTool')) $('pTool').onchange = (e) => { snapshot(); o.tool = e.target.value || undefined; upd(); };
  $('pFlip').onclick = () => { snapshot(); o.flip = !o.flip; upd(); };
  $('pDup').onclick = () => { snapshot(); const d = { ...o, uid: uid(), x: o.x + 24, y: o.y + 24 }; S.objs.push(d); sel = d; afterChange(); };
  $('pDel').onclick = () => del();
  const rng = (id, key, unit = '') => { const r = $(id); if (!r) return; r.oninput = () => { o[key] = +r.value; $(id + 'V').textContent = r.value + unit; save(); }; r.onpointerdown = snapshot; };
  rng('pSpd', 'spd'); rng('pPause', 'pause', '秒'); rng('pWander', 'wander');
}
function renderUIProps(el) {
  const o = sel, c = catOf(o.id), d = dims(o, c), st = styleOf(o), T = st ? { ts: st.ts[curDev()] || st.ts.phone, tc: st.tc || c.tc || '#4a3527', font: st.font } : { ts: o.ts || 32, tc: o.tc || c.tc || '#4a3527', font: o.font };
  el.innerHTML = `<h2>${esc(c.label)}</h2><p>位置 ${o.x}, ${o.y}・大きさ ${d.w}×${d.h}</p>
    ${groupSizeRow()}
    ${c.slice || c.virtual ? `<h3>大きさ</h3>${sizeCtl('uw', d.w, { min: 16, max: Math.max(2600, d.w), step: 1, unit: '', label: '横' })}${sizeCtl('uh', d.h, { min: 16, max: Math.max(1700, d.h), step: 1, unit: '', label: '縦' })}${sizeCtl('uk', 100, { min: 20, max: 300, step: 1, unit: '%', label: '全体', presets: [50, 75, 125, 150, 200] })}<div class="row"><button id="uReset">元の大きさ</button></div>`
      : `<h3>大きさ</h3>${sizeCtl('us', o.s || 1, { min: 0.25, max: 6, step: 0.05, presets: [0.5, 1, 1.5, 2, 3, 4] })}`}
    <p>右下の黄色い四角をドラッグしても変えられます。</p>
    ${alignRow(o)}
    ${c.bar ? `<h3>ゲージの量</h3><div class="row"><input type="range" id="uVal" min="0" max="100" value="${o.val ?? 60}"><b id="uValV">${o.val ?? 60}%</b></div>` : ''}
    <h3>文字</h3><textarea id="uText" rows="3" style="width:100%;border:1.5px solid var(--line);border-radius:8px;padding:6px;font:inherit;background:var(--bg)" placeholder="文字（改行もできます）">${esc(o.text || '')}</textarea>
    <div class="row"><span>スタイル</span><select id="uSt"><option value="">なし（この物だけ）</option>${APP.styles.map((x) => `<option value="${x.sid}" ${o.st === x.sid ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    ${st ? `<p style="color:var(--acc)">下の大きさ・色・種類を変えると、全部のページの「${esc(st.name)}」が変わります。</p>` : '<p>スタイルを選ぶと、全部のページで文字の大きさ・色・種類がそろいます。</p>'}
    ${sizeCtl('uts', T.ts, { min: 10, max: 120, step: 1, unit: '', label: '文字の大きさ', presets: [20, 24, 28, 32, 40, 48] })}
    <div class="row">${Object.entries(TC).map(([k, t]) => `<button data-tc="${k}" class="${T.tc === k ? 'on' : ''}" style="min-height:28px;padding:0 8px"><i style="display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid #0003;vertical-align:-1px;background:${k}"></i> ${t}</button>`).join('')}</div>
    <div class="row"><span>種類</span><select id="uFont"><option value="">ページの基本（${esc((FONTS.find((f) => f[0] === (S.font || APP.font)) || FONTS[0])[1])}）</option>${FONTS.map(([f, t]) => `<option value="${f}" ${T.font === f ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="row"><button data-ta="center" class="${o.ta !== 'left' ? 'on' : ''}">まんなか</button><button data-ta="left" class="${o.ta === 'left' ? 'on' : ''}">左よせ</button><span>余白</span><input type="number" id="uPad" min="0" max="300" step="4" value="${o.pad ?? ''}" placeholder="自動" style="width:4.5em"></div>
    <h3>動き</h3><div class="row">${Object.entries(UIFX).map(([k, t]) => `<button data-ufx="${k}" class="${(o.fx || '') === k ? 'on' : ''}" style="min-height:28px;padding:0 8px">${t}</button>`).join('')}</div>
    <p>落ち着いた、小さな動きです。お知らせのバッジは「どきどき」、つり下げた値札は「ゆらゆら」がおすすめ。</p>
    <h3>押したら行くページ</h3><div class="row"><select id="uLink"><option value="">なし</option>${PAGES.map((P) => `<option ${o.link === P.name ? 'selected' : ''}>${esc(P.name)}</option>`).join('')}</select></div>
    <p>「お試し」で押すと、そのページに移ります。ボタンは押したとき少し沈みます。</p>
    ${pairRow(o)}${presetRow(o)}
    ${noteLink(o)}${hideRow(o)}${fixRow(o)}
    <h3>重なり</h3><div class="row"><button id="uBottom">いちばん奥</button><button id="pBack">奥へ</button><button id="pFront">手前へ</button><button id="uTop">いちばん手前</button></div>
    <p>UI部品は、あとから置いた物ほど手前に出ます（島の物より上）。</p>
    <h3>向き・ほか</h3><div class="row"><button id="pFlip" class="${o.flip ? 'on' : ''}">左右反転</button><button id="pDup">複製</button><button id="pDel" style="color:var(--acc)">削除</button></div>
    ${c.color ? `<div class="row"><span>色</span>${CAT.filter((x) => x.base === c.base).map((x) => `<button data-recolor="${x.id}" class="${x.id === c.id ? 'on' : ''}" style="min-height:28px;padding:0 8px">${{ blue: '青', red: '赤', yellow: '黄', purple: '紫', black: '黒' }[x.color]}</button>`).join('')}</div>` : ''}`;
  const fin = (f) => (f ? afterChange() : save());
  sizeWire(el, 'uw', (v, f) => { o.w = Math.max(16, Math.round(v)); fin(f); });
  sizeWire(el, 'uh', (v, f) => { o.h = Math.max(16, Math.round(v)); fin(f); });
  // 全体：縦横の比をそのままに、まんなかを中心に大きく・小さく（％は今の大きさに対して）
  const base = { w: d.w, h: d.h, x: o.x, y: o.y };
  sizeWire(el, 'uk', (v, f) => { const w = Math.max(16, Math.round(base.w * v / 100)), h = Math.max(16, Math.round(base.h * v / 100)); o.x = Math.round(base.x + (base.w - w) / 2); o.y = Math.round(base.y + (base.h - h) / 2); o.w = w; o.h = h; if (c.virtual && o.ts) o.ts = Math.round(o.ts * v / 100); fin(f); });
  sizeWire(el, 'us', (v, f) => { const w0 = d.w, h0 = d.h; o.s = v; const d1 = dims(o, c); o.x = Math.round(o.x + (w0 - d1.w) / 2); o.y = Math.round(o.y + (h0 - d1.h) / 2); fin(f); });
  if ($('uReset')) $('uReset').onclick = () => { snapshot(); o.w = c.fw; o.h = c.fh; afterChange(); };
  if ($('uVal')) { $('uVal').onpointerdown = snapshot; $('uVal').oninput = (e) => { o.val = +e.target.value; $('uValV').textContent = o.val + '%'; save(); }; }
  $('uText').onfocus = snapshot; $('uText').oninput = (e) => { o.text = e.target.value; save(); };
  sizeWire(el, 'uts', (v, f) => { v = Math.round(v); if (st) { st.ts[curDev()] = v; saveApp(); } else o.ts = v; f ? afterChange() : save(); });
  $('uSt').onchange = (e) => { snapshot(); o.st = e.target.value || undefined; if (o.st) { delete o.ts; delete o.tc; delete o.font; } afterChange(); };
  el.querySelectorAll('[data-tc]').forEach((b) => (b.onclick = () => { snapshot(); if (st) { st.tc = b.dataset.tc; saveApp(); } else o.tc = b.dataset.tc; afterChange(); }));
  el.querySelectorAll('[data-ufx]').forEach((b) => (b.onclick = () => { snapshot(); o.fx = b.dataset.ufx || undefined; afterChange(); }));
  $('uLink').onchange = (e) => { snapshot(); o.link = e.target.value || undefined; save(); };
  alignWire(el, o); groupSizeWire(el);
  $('uFont').onchange = (e) => { snapshot(); if (st) { st.font = e.target.value; saveApp(); } else o.font = e.target.value || undefined; afterChange(); };
  $('uPad').onchange = (e) => { snapshot(); o.pad = e.target.value === '' ? undefined : Math.max(0, +e.target.value | 0); save(); };
  el.querySelectorAll('[data-ta]').forEach((b) => (b.onclick = () => { snapshot(); o.ta = b.dataset.ta === 'left' ? 'left' : undefined; afterChange(); }));
  el.querySelectorAll('[data-recolor]').forEach((b) => (b.onclick = () => { snapshot(); o.id = b.dataset.recolor; afterChange(); }));
  const move = (to) => { snapshot(); const ui = S.objs.filter((x) => catOf(x.id).kind === 'ui'), i = ui.indexOf(o), j = to === 'top' ? ui.length - 1 : to === 'bottom' ? 0 : Math.max(0, Math.min(ui.length - 1, i + to)); if (i === j) return; const tgt = ui[j]; S.objs.splice(S.objs.indexOf(o), 1); S.objs.splice(S.objs.indexOf(tgt) + (j > i ? 1 : 0), 0, o); afterChange(); };
  $('uBottom').onclick = () => move('bottom'); $('pBack').onclick = () => move(-1); $('pFront').onclick = () => move(1); $('uTop').onclick = () => move('top');
  $('pFlip').onclick = () => { snapshot(); o.flip = !o.flip; afterChange(); };
  $('pDup').onclick = () => { snapshot(); const dd = { ...o, uid: uid(), x: o.x + 24, y: o.y + 24 }; S.objs.push(dd); sel = dd; afterChange(); };
  $('pDel').onclick = () => del();
}
function clearButtons() {
  const isl = '<button data-clr="island">島をまっさらに</button>', ui = '<button data-clr="ui">バー・UIをまっさらに</button>';
  return layerEdit === 'island' ? isl : layerEdit === 'ui' ? ui : isl + ui + '<button data-clr="all">全部まっさらに</button>';
}
function clearLayer(which) {
  const t = { island: '島（地面と、島の物）', ui: 'バー・UI（紙・ボタン・文字など）', all: '島もバー・UIも全部' }[which];
  if (!confirm(`「${S.name}」の${t}を消しますか？\n（元に戻す で戻せます）`)) return;
  snapshot();
  if (which !== 'ui') { S.tiles = blank(S.w, S.h); S.objs = S.objs.filter((o) => catOf(o.id).kind === 'ui'); }
  if (which !== 'island') S.objs = S.objs.filter((o) => catOf(o.id).kind !== 'ui');
  sel = null; resetRT(); afterChange(true); toast('消しました');
}
function pageButtons() {
  $('pgDup').onclick = () => { const P = JSON.parse(JSON.stringify(S)); P.objs.forEach((o) => (o.uid = uid())); let n = S.name + 'のコピー', k = 2; while (PAGES.some((x) => x.name === n)) n = S.name + 'のコピー' + k++; P.name = n; PAGES.splice(pageI + 1, 0, P); save(); goPage(pageI + 1); };
  const mv = (d) => { const j = pageI + d; if (j < 0 || j >= PAGES.length) return; [PAGES[pageI], PAGES[j]] = [PAGES[j], PAGES[pageI]]; pageI = j; save(); renderPages(); };
  $('pgUp').onclick = () => mv(-1); $('pgDown').onclick = () => mv(1);
  $('pgDel').onclick = () => { if (PAGES.length < 2) return toast('最後の1ページは消せません'); if (!confirm(`「${S.name}」のページを消しますか？（元に戻せません）`)) return; PAGES.splice(pageI, 1); pageI = Math.max(0, pageI - 1); save(); goPage(pageI); };
}
function stageList() {
  const lvs = {}; let start = 0; const shop = [];
  S.objs.forEach((o) => { const u = unlockOf(o); if (u === 'start') start++; else if (u === 'lv') (lvs[o.lv || 2] = lvs[o.lv || 2] || []).push(o); else shop.push(o); });
  const name = (o) => esc(catOf(o.id).label.replace(/（.*/, ''));
  return `<p>最初から：${start}個</p>` + Object.keys(lvs).sort((a, b) => a - b).map((k) => `<p>Lv${k}：${lvs[k].map(name).join('、')}</p>`).join('') + (shop.length ? `<p>ショップ：${shop.sort((a, b) => (a.lv || 1) - (b.lv || 1)).map((o) => `${name(o)}（${(o.lv || 1) > 1 ? 'Lv' + o.lv + '〜・' : ''}${o.price || 0}コイン）`).join('、')}</p>` : '');
}
// ---- ペア（まとめて動く）・ロック・右クリックのメニュー ----
const multi = new Set(); let pairMode = false;
const groupOf = (o) => (o && o.grp ? S.objs.filter((x) => x.grp === o.grp) : o ? [o] : []);
function makePair(list) {
  list = [...new Set(list)]; if (list.length < 2) return toast('2つ以上えらんでください（Shift＋クリックで足せます）');
  const kinds = new Set(list.map((x) => catOf(x.id).kind === 'ui')); if (kinds.size > 1) return toast('UIと島の物は、ペアにできません（それぞれでペアにしてください）');
  snapshot(); const g = uid(), olds = new Set(list.map((x) => x.grp).filter(Boolean));
  S.objs.forEach((x) => { if (list.includes(x) || (x.grp && olds.has(x.grp))) x.grp = g; });
  multi.clear(); pairMode = false; save(); renderProps(); hintText(); toast(`${S.objs.filter((x) => x.grp === g).length}個をペアにしました（まとめて動きます）`);
}
function finishPair() { makePair([sel, ...multi].filter(Boolean)); }
function unpair(o) { if (!o || !o.grp) return; snapshot(); const g = o.grp; S.objs.forEach((x) => { if (x.grp === g) delete x.grp; }); save(); renderProps(); toast('ペアを解除しました'); }
function setLock(o, v) { snapshot(); groupOf(o).forEach((x) => (v ? (x.lock = 1) : delete x.lock)); save(); renderProps(); toast(v ? 'ロックしました（動かなくなります）' : 'ロックを解除しました'); }
// ---- 選んでいる物（sel＋multi＋それぞれのペアの仲間）をまとめて扱う ----
function selection() { const out = new Set(); [sel, ...multi].filter(Boolean).forEach((o) => groupOf(o).forEach((x) => out.add(x))); return [...out].filter((x) => S.objs.includes(x)); }
const kk = (o) => (catOf(o.id).kind === 'ui' ? 1 : kOf()); // 画面の1ドットが、その物の座標で何ドットか（島の物は拡大ぶん）
// ---- コピー・切り取り・貼り付け（ほかのページにも。ブラウザを閉じても残る）----
let CLIP = ls.get('clip', null);
function copySel(cut) {
  const list = selection(); if (!list.length) return toast('コピーする物を選んでください');
  CLIP = { from: S.name, dev: curDev(), k: kOf(), objs: deep(list) }; ls.set('clip', CLIP);
  if (cut) { snapshot(); const set = new Set(list); S.objs = S.objs.filter((x) => !set.has(x)); sel = null; multi.clear(); resetRT(); afterChange(); toast(`${list.length}個を切り取りました（Ctrl+V で貼り付け）`); }
  else toast(`${list.length}個をコピーしました（ほかのページにも貼り付けられます）`);
}
function pasteClip(at) {
  if (!CLIP || !CLIP.objs || !CLIP.objs.length) return toast('コピーした物がありません');
  snapshot(); const dev = curDev(), k = kOf(), gmap = {}, list = deep(CLIP.objs);
  const isUI = (o) => catOf(o.id).kind === 'ui', ui = list.filter(isUI), cross = CLIP.dev !== dev && !!S.screen;
  // 画面の大きさが違うページへ：全部がその画面の並びを覚えていれば、それを使う。覚えていなければ、画面に収まるように縮めて置く
  const known = cross && ui.length && ui.every((o) => o.at && o.at[dev] && o.at[dev].x != null);
  let fitted = false;
  list.forEach((o) => {
    o.uid = uid(); if (o.grp) o.grp = gmap[o.grp] = gmap[o.grp] || uid(); delete o.lock;
    if (isUI(o) && cross) { const cur = Object.fromEntries(LAY.filter((x) => o[x] != null).map((x) => [x, o[x]])); o.at = o.at || {}; o.at[CLIP.dev] = cur; // 元の画面の並びは覚えておく
      if (known) { LAY.forEach((x) => delete o[x]); Object.assign(o, o.at[dev]); } }
    if (!S.screen && isUI(o)) o.hide = undefined;
  });
  if (cross && ui.length && !known) {
    const D = devOf(S), boxes = ui.map((o) => { const d = dims(o, catOf(o.id)); return [o.x, o.y, d.w, d.h]; });
    const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), x1 = Math.max(...boxes.map((b) => b[0] + b[2])), y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
    const f = Math.min(1, (D.w - 48) / Math.max(1, x1 - x0), (D.h - 48) / Math.max(1, y1 - y0));
    const B = { items: ui.map((o) => ({ o, c: catOf(o.id), x: o.x, y: o.y, w: o.w, h: o.h, s: o.s, ts: o.ts, pad: o.pad })), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    if (f < 1) scaleFromBase(B, f);
    // 画面のまんなか（右クリックなら、その場所）へ
    const tx = at ? at.x : D.w / 2, ty = at ? at.y : D.h / 2, dx = tx - (x0 + x1) / 2, dy = ty - (y0 + y1) / 2;
    ui.forEach((o) => { o.x = Math.round(o.x + dx); o.y = Math.round(o.y + dy); });
    fitted = true;
  }
  // 位置：右クリックの場所に、まとまりのまんなかを合わせる。Ctrl+V は同じページなら少しずらす
  if (at && !fitted) { const bs = list.map((o) => { const c = catOf(o.id); if (c.kind === 'ui') { const d = dims(o, c); return [o.x + d.w / 2, o.y + d.h / 2]; } const C = camOf(S); return [(o.x - C.x) * k, (o.y - C.y) * k]; });
    const cx = bs.reduce((a, b) => a + b[0], 0) / bs.length, cy = bs.reduce((a, b) => a + b[1], 0) / bs.length;
    list.forEach((o) => { const q = kk(o); o.x = Math.round(o.x + (at.x - cx) / q); o.y = Math.round(o.y + (at.y - cy) / q); }); }
  else if (!fitted && CLIP.from === S.name) list.forEach((o) => { const q = kk(o); o.x += Math.round(24 / q); o.y += Math.round(24 / q); });
  S.objs.push(...list); sel = list[0]; multi.clear(); list.slice(1).forEach((o) => multi.add(o));
  resetRT(); afterChange(); toast(`${list.length}個を貼り付けました${fitted ? `（${devOf(S).label}の画面に収まるように並べました）` : ''}`);
}
function delSel() { const list = selection(); if (!list.length) return; snapshot(); const set = new Set(list); S.objs = S.objs.filter((x) => !set.has(x)); sel = null; multi.clear(); afterChange(); toast(`${list.length}個を消しました`); }
function hideCtx() { const m = $('ctxMenu'); if (m) m.hidden = true; }
cv.addEventListener('contextmenu', (e) => {
  e.preventDefault(); if (mode === 'play') return;
  if (pairMode) { finishPair(); return; }
  const p = pos(e), o = hit(p);
  if (o && o !== sel && !multi.has(o)) { sel = o; multi.clear(); renderProps(); }
  const items = [];
  if (o) {
    const many = [sel, ...multi].filter(Boolean).length;
    if (many >= 2) items.push(['🔗 えらんだ ' + many + ' 個をペアにする', finishPair]);
    items.push(['🔗 ペアにする相手をえらぶ…', () => { pairMode = true; multi.clear(); hintText(); toast('ペアにする物をクリックしてください（Enter か 右クリックで決定）'); }]);
    if (o.grp) items.push(['⛓ ペアを解除（' + groupOf(o).length + '個）', () => unpair(o)]);
    items.push([o.lock ? '🔓 ロックを解除' : '🔒 ロックする（うっかり動かさない）', () => setLock(o, !o.lock)]);
    const n = selection().length;
    items.push(['📋 コピー（' + n + '個）　Ctrl+C', () => copySel(false)], ['✂ 切り取り（' + n + '個）　Ctrl+X', () => copySel(true)]);
    if (CLIP) items.push(['📌 ここに貼り付け（' + CLIP.objs.length + '個）', () => pasteClip(p)]);
    items.push(['⧉ 複製', () => $('pDup') && $('pDup').click()], ['🗑 削除（' + n + '個）', () => delSel()]);
  } else { if (CLIP) items.push(['📌 ここに貼り付け（' + CLIP.objs.length + '個・' + CLIP.from + 'から）', () => pasteClip(p)]); items.push(['（何もない所をドラッグすると、範囲で選べます）', null]); }
  const m = $('ctxMenu'); m.innerHTML = items.map(([t, f], i) => `<button data-ci="${i}" ${f ? '' : 'disabled'}>${esc(t)}</button>`).join('');
  m.querySelectorAll('[data-ci]').forEach((b) => (b.onclick = () => { hideCtx(); const f = items[+b.dataset.ci][1]; f && f(); }));
  m.hidden = false; m.style.left = Math.min(e.clientX, innerWidth - 260) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 8) + 'px';
});
addEventListener('pointerdown', (e) => { const m = $('ctxMenu'); if (m && !m.hidden && !m.contains(e.target)) hideCtx(); }, true);
function del() { if (!sel) return; snapshot(); S.objs = S.objs.filter((x) => x !== sel); sel = null; afterChange(); }
function renderStageBar() {
  const max = Math.max(2, ...S.objs.filter((o) => unlockOf(o) !== 'start').map((o) => o.lv || 1));
  if (stage.lv > max) stage.lv = max;
  $('stageOn').classList.toggle('on', stage.on); $('stageCtl').hidden = !stage.on;
  $('stageLv').max = max; $('stageLv').value = stage.lv; $('stageLvV').textContent = 'Lv' + stage.lv; $('stageBuy').classList.toggle('on', stage.bought);
  $('stageCount').textContent = stage.on ? `${S.objs.filter(isOpen).length}/${S.objs.length}個` : '';
  if (!sel) renderProps();
}
function hintText() { if (pairMode) { $('hint').textContent = `ペアにする物をクリック（${multi.size + 1}個えらんでいます）・Enter か 右クリックで決定・Esc でやめる`; return; } $('hint').textContent = isScreen() && layerEdit === 'island' && mode === 'place' && !placing ? '島レイヤー：島の物を動かす・何もない所をドラッグで見える場所を動かす' : mode === 'ground' ? 'クリック・ドラッグで地面をぬる' : mode === 'play' ? 'ボタンを押すとページを行き来できます・役割をつけた物も押せます' + (scrollMax() > 0 ? '・ホイールかドラッグでスクロール' : '') : placing ? `「${catOf(placing).label}」をクリックで置く（Shiftで続けて・Escでやめる）` : '物をドラッグで動かす・何もない所をドラッグで範囲を選ぶ・Ctrl+C/V でコピー'; }
function setMode(m) {
  if (m === 'ground' && isScreen() && layerEdit === 'ui') setLayer('island');
  mode = m; $('modes').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('items').hidden = m === 'ground'; $('tabs').hidden = m === 'ground'; $('colors').style.display = m === 'ground' ? 'none' : ''; $('brushes').hidden = m !== 'ground';
  $('brushes').querySelectorAll('.b').forEach((b) => b.classList.toggle('on', +b.dataset.brush === brush));
  if (m !== 'place') { placing = null; sel = null; }
  playScroll = 0; resetRT(); hintText(); renderProps();
  if (isScreen()) { rebuildGround(); applyZoom(); }
}
function afterChange(ground) { setTimeout(renderStageBar); $('timeSel').value = S.time || 'day'; if (ground) rebuildGround(); document.body.classList.toggle('is-screen', isScreen()); $('mapW').value = S.w; $('mapH').value = S.h; $('tileColor').value = S.color; $('name').value = S.name; renderProps(); save(); }
function save() { if (sel && sel.preset && S.objs.includes(sel)) pullPreset(sel); PAGES[pageI] = S; ls.set('pages', PAGES); ls.set('pageI', pageI); }
let OX = 0; // アプリ：画面が横に広いときは、キャンバスを左右にのばして、はみ出た分は島や背景の続きを見せる（中身は OX だけ右へ）
function fitZoom() { if (APPMODE) { const H0 = devOf(S).h; VH = innerWidth >= innerHeight * 1.05 ? Math.min(H0, Math.max(Math.min((APPMODE.vh && APPMODE.vh[S.name]) || H0, Math.max(1180, Math.round(innerHeight / 0.5))), Math.ceil((1764 * innerHeight) / innerWidth))) : 0; const H = viewH(), zH = innerHeight / H, extra = Math.max(0, Math.floor(innerWidth / zH - pxW()) & ~1); zoom = extra ? zH : Math.min(innerWidth / pxW(), zH); OX = extra / 2; cv.width = pxW() + extra; cv.height = pxH(); cv.style.width = cv.width * zoom + 'px'; cv.style.height = H * zoom + 'px'; return; } const r = $('stage').getBoundingClientRect(); zoom = Math.max(0.1, Math.min(1.5, Math.floor(Math.min((r.width - 80) / pxW(), (r.height - 80) / pxH()) * 20) / 20)); applyZoom(); }
function applyZoom() { cv.style.width = pxW() * zoom + 'px'; cv.style.height = pxH() * zoom + 'px'; $('zLabel').textContent = Math.round(zoom * 100) + '%'; }

/* ---------- 操作 ---------- */
const pos = (e) => { const r = cv.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * cv.width - OX, y = ((e.clientY - r.top) / r.height) * cv.height + SY(); return { x, y, cx: Math.floor(x / TILE), cy: Math.floor(y / TILE) }; };
const wp = (p) => { const C = camOf(S), k = kOf(), x = p.x / k + C.x, y = p.y / k + C.y; return { x, y, cx: Math.floor(x / TILE), cy: Math.floor(y / TILE) }; };
const inBox = (o, p) => { if (o.fix && SY()) p = { ...p, y: p.y - SY() }; const b = box(o); if (catOf(o.id).kind === 'ui') return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.fy; const w = wp(p); return hitPixel(o, w.x, w.y); };
// ---- そろえる補助：ドラッグ中に、画面のまんなか・はし・ほかの物のはしやまんなかに吸いつく（Ctrl を押している間は吸いつかない）----
let GUIDES = null;
function sbox(o) { const b = box(o); if (catOf(o.id).kind === 'ui') return { x: b.x, y: b.y, w: b.w, h: b.h }; const C = camOf(S), k = kOf(); return { x: (b.x - C.x) * k, y: (b.y + b.top - C.y) * k, w: b.w * k, h: (b.foot - b.top) * k, fx: (o.x - C.x) * k, fy: (o.y - C.y) * k }; }
function snapMove(o, off) {
  GUIDES = null; if (off) return;
  const W = cv.width, H = cv.height, th = Math.max(6, 10 / zoom), ui = catOf(o.id).kind === 'ui', b = sbox(o);
  const vs = [[W / 2, 'まんなか'], [0, ''], [W, '']], hs = [[H / 2, 'まんなか'], [0, ''], [H, '']];
  S.objs.forEach((x) => { if (x === o || x.hide || catOf(x.id).kind !== catOf(o.id).kind) return; const q = sbox(x); vs.push([q.x, ''], [q.x + q.w / 2, ''], [q.x + q.w, '']); hs.push([q.y, ''], [q.y + q.h / 2, ''], [q.y + q.h, '']); });
  const best = (edges, lines) => { let r = null; for (const [e, k] of edges) for (const [l, t] of lines) { const d = l - e; if (Math.abs(d) <= th && (!r || Math.abs(d) < Math.abs(r.d) || (Math.abs(d) === Math.abs(r.d) && t))) r = { d, l, t, k }; } return r; };
  const ex = ui ? [[b.x, 'l'], [b.x + b.w / 2, 'c'], [b.x + b.w, 'r']] : [[b.fx, 'c']];
  const ey = ui ? [[b.y, 't'], [b.y + b.h / 2, 'm'], [b.y + b.h, 'b']] : [[b.fy, 'm']];
  const sx = best(ex, vs), sy = best(ey, hs);
  GUIDES = { v: [], h: [] };
  const kk = ui ? 1 : kOf();
  if (sx) { o.x = Math.round(o.x + sx.d / kk); GUIDES.v.push([sx.l, sx.t]); }
  if (sy) { o.y = Math.round(o.y + sy.d / kk); GUIDES.h.push([sy.l, sy.t]); }
  RT.delete(o.uid);
}
function alignTo(o, how) {
  snapshot(); const W = cv.width, H = cv.height, b = sbox(o), ui = catOf(o.id).kind === 'ui', C = camOf(S);
  if (ui) { if (how === 'l') o.x = 0; if (how === 'c') o.x = Math.round((W - b.w) / 2); if (how === 'r') o.x = W - b.w; if (how === 't') o.y = 0; if (how === 'm') o.y = Math.round((H - b.h) / 2); if (how === 'b') o.y = H - b.h; }
  else { const k = kOf(); if (how === 'c') o.x = Math.round(C.x + W / 2 / k); if (how === 'm') o.y = Math.round(C.y + H / 2 / k); }
  RT.delete(o.uid); afterChange();
}
function alignRow(o) {
  const ui = catOf(o.id).kind === 'ui';
  return `<h3>位置をそろえる</h3><div class="row">${ui ? '<button data-al="l" title="左はし">⇤ 左</button>' : ''}<button data-al="c" title="画面の横のまんなか">↔ 横のまんなか</button>${ui ? '<button data-al="r" title="右はし">右 ⇥</button>' : ''}</div>
    <div class="row">${ui ? '<button data-al="t">⤒ 上</button>' : ''}<button data-al="m" title="画面の縦のまんなか">↕ 縦のまんなか</button>${ui ? '<button data-al="b">下 ⤓</button>' : ''}</div>
    <div class="row"><span>X</span><input type="number" id="posX" value="${Math.round(o.x)}" style="width:5.5em"><span>Y</span><input type="number" id="posY" value="${Math.round(o.y)}" style="width:5.5em"></div>
    <p>ドラッグすると、画面のまんなかや、ほかの物のはし・まんなかにピタッと吸いつきます（ピンクの線）。Ctrl を押しながらだと吸いつきません。</p>`;
}
function alignWire(el, o) {
  el.querySelectorAll('[data-al]').forEach((b) => (b.onclick = () => alignTo(o, b.dataset.al)));
  const n = (id, k) => { const r = $(id); if (r) { r.onfocus = snapshot; r.onchange = () => { o[k] = Math.round(+r.value || 0); RT.delete(o.uid); afterChange(); }; } };
  n('posX', 'x'); n('posY', 'y');
}
function hit(p) {
  const ST0 = stacks(), ST = { get: (o) => ST0.get(o) + (o.fix && SY() ? 1e7 : 0) }, LV = (o) => Lof(o, catOf(o.id));
  const list = S.objs.filter((o) => canEdit(o) && (mode !== 'play' || isOpen(o)) && (!o.hide || (showHidden && mode !== 'play'))).map((o) => [o, box(o)]).sort((a, b) => ST.get(b[0]) - ST.get(a[0]) || LV(b[0]) - LV(a[0]) || (b[1].fy + (b[0].z || 0)) - (a[1].fy + (a[0].z || 0)));
  const f = list.find(([o]) => inBox(o, p));
  return f ? f[0] : null;
}
function paint(p) {
  p = wp(p);
  if (p.cx < 0 || p.cy < 0 || p.cx >= S.w || p.cy >= S.h) return;
  const N = brush === 3 ? 1 : APP.grid || 1, x0 = Math.floor(p.cx / N) * N, y0 = Math.floor(p.cy / N) * N;
  let changed = false;
  for (let y = y0; y < Math.min(S.h, y0 + N); y++) for (let x = x0; x < Math.min(S.w, x0 + N); x++) if (S.tiles[y][x] !== brush) { S.tiles[y][x] = brush; changed = true; }
  if (!changed) return;
  if (brush === 3 && !slopeDir(p.cx, p.cy)) { if (!paint.warned) toast('坂は、台地のいちばん下の段の、左か右どなりにぬってください'); paint.warned = true; setTimeout(() => (paint.warned = false), 2500); }
  if (brush === 3 && p.cy + 1 < S.h && S.tiles[p.cy + 1][p.cx] < 1) S.tiles[p.cy + 1][p.cx] = 1; // ふもとは草地に
  rebuildGround();
}
function newObj(id, x, y) { const c = catOf(id); if (c.kind !== 'ui') { const w = wp({ x, y }); x = w.x; y = w.y; } const o = { uid: uid(), id, x: Math.round(x), y: Math.round(y), flip: false, spd: 1, role: '' }; if (c.kind === 'ui') { const d = dims({}, c); o.x = Math.round(x - d.w / 2); o.y = Math.round(y - d.h / 2); if (c.slice || c.virtual) { o.w = d.w; o.h = d.h; } if (c.text) o.text = c.bar ? '' : '文字'; } if (c.kind === 'char') { o.act = c.worker ? 'work' : 'wander'; o.wander = c.worker ? 120 : 60; } return o; }
cv.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return; hideCtx();
  const p = pos(e); cv.setPointerCapture(e.pointerId);
  if (mode === 'ground') { snapshot(); painting = true; paint(p); return; }
  if (APPMODE) { const under = S.objs.filter((o) => !o.hide && inBox(o, p)); APPMODE.down && APPMODE.down(under, p); drag = { pscroll: true, cy: e.clientY, s0: playScroll, tap: { under, p }, moved: false }; return; }
  if (mode === 'play') {
    const under = S.objs.filter((o) => isOpen(o) && !o.hide && inBox(o, p));
    const ln = [...under].reverse().find((o) => o.link);
    if (ln) { const btn = [...under].reverse().find((o) => o.link === ln.link && pressedId(o.id)) || under.reverse().find((o) => o.link === ln.link && catOf(o.id).slice) || ln; PRESS = { uid: btn.uid };
      setTimeout(() => { PRESS = null; const j = PAGES.findIndex((P) => P.name === ln.link); if (j >= 0) goPage(j, true); else toast(`「${ln.link}」のページがまだありません`); }, 160); return; }
    const anyBtn = [...under].reverse().find((o) => pressedId(o.id)); if (anyBtn) { PRESS = { uid: anyBtn.uid }; setTimeout(() => (PRESS = null), 160); }
    if (scrollMax() > 0) drag = { pscroll: true, cy: e.clientY, s0: playScroll };
    const o = hit(p); if (o && o.role) toast({ quest: '今日のクエストが開きます', rest: '休むクエストが開きます', hero: '相棒が話しかけてきます', chest: '1日1回のごほうび！', map: '地図が開きます' }[o.role]); return; }
  if (placing) { snapshot(); const o = newObj(placing, p.x, p.y); const pp = placingPreset && APP.presets.find((x) => x.pid === placingPreset); if (pp) { applyPreset(o, pp, S); o.preset = pp.pid; if (catOf(o.id).kind === 'ui') { const d = dims(o, catOf(o.id)); o.x = Math.round(p.x - d.w / 2); o.y = Math.round(p.y - d.h / 2); } } S.objs.push(o); if (!e.shiftKey) { sel = o; placing = null; placingPreset = null; renderTabs(); } afterChange(); hintText(); return; }
  // ペアにする相手を選んでいる間・Shift＋クリック：選ぶ物を足したり外したりする
  if (pairMode || (e.shiftKey && sel)) { const o = hit(p); if (o) { if (o !== sel) { if (multi.has(o)) multi.delete(o); else multi.add(o); hintText(); } return; } if (pairMode) return; }
  if (selection().length > 1) { const B = groupBase(selection()), g = B.box; if (Math.abs(p.x - (g.x1 + 6)) < 22 && Math.abs(p.y - (g.y1 + 6)) < 22) { if (B.items.some((b) => b.o.lock)) return toast('ロック中の物が入っています'); snapshot(); drag = { gscale: true, B, d0: Math.max(10, Math.hypot(g.x1 - B.cx, g.y1 - B.cy)), moved: false }; return; } }
  if (sel && catOf(sel.id).kind === 'ui' && !sel.lock) { const b = box(sel); if (Math.abs(p.x - (b.x + b.w)) < 18 && Math.abs(p.y - (b.y + b.h)) < 18) { snapshot(); drag = { resize: true, moved: false, w0: b.w, h0: b.h, px: p.x, py: p.y, s0: sel.s || 1 }; return; } }
  const o0 = hit(p); if (!(o0 && multi.size && selection().includes(o0))) { sel = o0; multi.clear(); } else sel = o0; const o = o0; renderProps();
  if (o && o.lock) { if (!o._lt || Date.now() - o._lt > 1500) toast('ロック中です（右クリックで解除）'); o._lt = Date.now(); return; }
  if (o) { snapshot(); const q = catOf(o.id).kind === 'ui' ? p : wp(p), all = selection();
    if (all.some((x) => x.lock)) { toast('ロック中の物が入っています（右クリックで解除）'); undo.pop(); return; }
    drag = { dx: q.x - o.x, dy: q.y - o.y, moved: false, x0: o.x, y0: o.y, mates: all.filter((m) => m !== o).map((m) => [m, m.x, m.y]) }; return; }
  // 何もない所をドラッグ：範囲で選ぶ（島レイヤーでは見える場所を動かす。Shift を押せば範囲で選ぶ）
  if (!(isScreen() && (layerEdit === 'island' || e.altKey)) || e.shiftKey) { drag = { marquee: true, sx: p.x, sy: p.y, ex: p.x, ey: p.y, moved: false, add: e.shiftKey }; return; }
  // 島レイヤーで何もない所をドラッグ（または Alt＋ドラッグ）：島の見える場所を動かす
  if (isScreen() && (layerEdit === 'island' || e.altKey)) { snapshot(); const C = camOf(S); drag = { pan: true, sx: p.x, sy: p.y, cx: C.x, cy: C.y, moved: false }; }
});
cv.addEventListener('pointermove', (e) => {
  const p = pos(e); hover = p;
  if (mode === 'ground' && painting) paint(p);
  if (drag && drag.gscale) { const f = Math.max(0.1, Math.hypot(p.x - drag.B.cx, p.y - drag.B.cy) / drag.d0); scaleFromBase(drag.B, Math.round(f * 100) / 100); drag.moved = true; }
  else if (drag && sel && drag.resize) { const c = catOf(sel.id), snap = e.shiftKey ? 1 : 8;
    if (c.slice || c.virtual) { sel.w = Math.max(32, Math.round((drag.w0 + p.x - drag.px) / snap) * snap); sel.h = Math.max(c.virtual || c.slice.cy.length === 1 ? 16 : 32, Math.round((drag.h0 + p.y - drag.py) / snap) * snap); }
    else { const k = Math.max(0.25, Math.round(((drag.w0 + p.x - drag.px) / c.fw) * 4) / 4); sel.s = k; }
    drag.moved = true; }
  else if (drag && drag.pscroll) { if (Math.abs(e.clientY - drag.cy) > 8) drag.moved = true; if (APPMODE && !drag.moved) return; playScroll = Math.max(0, Math.min(scrollMax(), drag.s0 - (e.clientY - drag.cy) / zoom)); }
  else if (drag && drag.marquee) { drag.ex = p.x; drag.ey = p.y; drag.moved = true; }
  else if (drag && drag.pan) { S.cam = S.cam || {}; S.cam[S.device || 'phone'] = { x: Math.round(drag.cx - (p.x - drag.sx) / kOf()), y: Math.round(drag.cy - (p.y - drag.sy) / kOf()) }; drag.moved = true; }
  else if (drag && sel) { const q = catOf(sel.id).kind === 'ui' ? p : wp(p); sel.x = Math.round(q.x - drag.dx); sel.y = Math.round(q.y - drag.dy); snapMove(sel, e.ctrlKey || e.metaKey); RT.delete(sel.uid); const sdx = (sel.x - drag.x0) * kk(sel), sdy = (sel.y - drag.y0) * kk(sel); (drag.mates || []).forEach(([m, x0, y0]) => { m.x = Math.round(x0 + sdx / kk(m)); m.y = Math.round(y0 + sdy / kk(m)); RT.delete(m.uid); }); drag.moved = true; }
  const onG = mode === 'place' && selection().length > 1 && (() => { const g = groupBase(selection()).box; return Math.abs(p.x - (g.x1 + 6)) < 22 && Math.abs(p.y - (g.y1 + 6)) < 22; })();
  const onHandle = onG || sel && mode === 'place' && catOf(sel.id).kind === 'ui' && (() => { const b = box(sel); return Math.abs(p.x - (b.x + b.w)) < 18 && Math.abs(p.y - (b.y + b.h)) < 18; })();
  if (APPMODE) return; // カーソルの形はアプリ側（app.js）で決める
  cv.style.cursor = mode === 'ground' ? 'crosshair' : placing ? 'copy' : onHandle ? 'nwse-resize' : hit(p) ? 'move' : isScreen() && layerEdit === 'island' && mode === 'place' ? 'grab' : 'default';
});
cv.addEventListener('pointerup', () => { GUIDES = null; if (drag && drag.pscroll) { const d = drag; drag = null; if (APPMODE) APPMODE.up(d.moved ? null : d.tap); return; } if (painting) save();
  if (drag && drag.marquee) { const x0 = Math.min(drag.sx, drag.ex), x1 = Math.max(drag.sx, drag.ex), y0 = Math.min(drag.sy, drag.ey), y1 = Math.max(drag.sy, drag.ey);
    if (!drag.moved || (x1 - x0 < 6 && y1 - y0 < 6)) { if (!drag.add) { sel = null; multi.clear(); renderProps(); } drag = null; return; }
    const inside = S.objs.filter((o) => canEdit(o) && (!o.hide || showHidden) && (() => { const q = sbox(o); return q.x >= x0 && q.y >= y0 && q.x + q.w <= x1 && q.y + q.h <= y1; })());
    if (!drag.add) { sel = null; multi.clear(); }
    inside.forEach((o) => { if (!sel) sel = o; else if (o !== sel) multi.add(o); });
    drag = null; renderProps(); hintText(); if (inside.length) toast(`${selection().length}個を選びました（Ctrl+C でコピー）`); return; }
  if (drag) { if (!drag.moved) { undo.pop(); redo.push(...redoBak); redoBak = []; } save(); renderProps(); } painting = false; drag = null; });
cv.addEventListener('pointerleave', () => { hover = null; });
$('stage').addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('text/ise')) e.preventDefault(); });
$('stage').addEventListener('drop', (e) => { const id = e.dataTransfer.getData('text/ise'); if (!id) return; e.preventDefault(); setMode('place'); const p = pos(e); snapshot(); const o = newObj(id, p.x, p.y); S.objs.push(o); sel = o; afterChange(); });
addEventListener('keydown', (e) => {
  if (APPMODE) return; // 編集用のキーは、アプリでは使わない
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); return savePageVersion(''); }
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape' && !$('book').hidden) { $('book').hidden = true; return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z')))) { e.preventDefault(); return doRedo(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); return doUndo(); }
  if (pairMode && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); return e.key === 'Enter' ? finishPair() : (pairMode = false, multi.clear(), hintText()); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'v' || e.key === 'V') && mode === 'place') { e.preventDefault(); return pasteClip(null); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && mode === 'place') { e.preventDefault(); const all = S.objs.filter((o) => canEdit(o) && !o.hide); sel = all[0] || null; multi.clear(); all.slice(1).forEach((o) => multi.add(o)); renderProps(); return toast(`${all.length}個を選びました`); }
  if (e.key === 'Escape') { hideCtx(); multi.clear(); placing = null; sel = null; renderTabs(); renderProps(); hintText(); return; }
  if (!sel) return;
  if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) { e.preventDefault(); return copySel(false); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); return copySel(true); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'd') { e.preventDefault(); $('pDup').click(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); multi.size ? delSel() : del(); return; }
  const d = e.shiftKey ? 8 : 1, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
  if (m) { e.preventDefault(); if (selection().some((x) => x.lock)) return toast('ロック中です'); selection().forEach((x) => { const k = catOf(x.id).kind === 'ui' ? 1 : kOf(); x.x += m[0] / k; x.y += m[1] / k; RT.delete(x.uid); }); save(); renderProps(); }
});
function restoreState(str) { const keep = sel && sel.uid; setS(JSON.parse(str)); sel = S.objs.find((o) => o.uid === keep) || null; resetRT(); afterChange(true); renderPages(); }
function doUndo() { const s0 = undo.pop(); if (!s0) return toast('これ以上は戻れません'); redo.push(JSON.stringify(S)); restoreState(s0); }
function doRedo() { const s0 = redo.pop(); if (!s0) return toast('やり直せるものがありません'); undo.push(JSON.stringify(S)); restoreState(s0); }
$('modes').querySelectorAll('button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
$('brushes').querySelectorAll('.b').forEach((b) => (b.onclick = () => { brush = +b.dataset.brush; setMode('ground'); }));
$('brushes').querySelectorAll('[data-bs]').forEach((b) => (b.onclick = () => { APP.grid = +b.dataset.bs; saveApp(); $('brushes').querySelectorAll('[data-bs]').forEach((x) => x.classList.toggle('on', +x.dataset.bs === APP.grid)); }));
$('brushes').querySelectorAll('[data-bs]').forEach((x) => x.classList.toggle('on', +x.dataset.bs === (APP.grid || 1)));
$('tileColor').onchange = (e) => { snapshot(); S.color = +e.target.value; afterChange(true); };
$('timeSel').onchange = (e) => { snapshot(); S.time = e.target.value === 'day' ? undefined : e.target.value; save(); };
const resize = () => { const w = Math.max(4, Math.min(60, +$('mapW').value | 0)), h = Math.max(4, Math.min(60, +$('mapH').value | 0)); snapshot(); S.tiles = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (S.tiles[y] && S.tiles[y][x]) || 0)); S.w = w; S.h = h; afterChange(true); applyZoom(); };
$('mapW').onchange = resize; $('mapH').onchange = resize;
// ---- 拡大・縮小：Ctrl（⌘）＋ホイール／ピンチはカーソルの所を中心に。スペース＋ドラッグ・ホイール押しドラッグで見る場所を動かす ----
const ZMIN = 0.1, ZMAX = 4;
function zoomAt(z, cx, cy) {
  const st = $('stage'), r = cv.getBoundingClientRect(); if (cx == null) { const sr = st.getBoundingClientRect(); cx = sr.left + sr.width / 2; cy = sr.top + sr.height / 2; }
  const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
  zoom = Math.max(ZMIN, Math.min(ZMAX, z)); applyZoom();
  const n = cv.getBoundingClientRect(); st.scrollLeft += n.left + fx * n.width - cx; st.scrollTop += n.top + fy * n.height - cy;
}
$('zIn').onclick = () => zoomAt(zoom * 1.25); $('zOut').onclick = () => zoomAt(zoom / 1.25); $('zLabel').onclick = () => fitZoom();
let pinchT = 0, pinchTimer = null;
// ---- ペア・えらんだ物を、まとめて大きく・小さく（まとまりのまんなかを中心に。位置・大きさ・文字の大きさも一緒に）----
function groupBase(list) {
  const items = list.map((o) => ({ o, c: catOf(o.id), x: o.x, y: o.y, w: o.w, h: o.h, s: o.s, ts: o.ts, pad: o.pad, sb: sbox(o) }));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  items.forEach(({ sb }) => { x0 = Math.min(x0, sb.x); y0 = Math.min(y0, sb.y); x1 = Math.max(x1, sb.x + sb.w); y1 = Math.max(y1, sb.y + sb.h); });
  return { items, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, box: { x0, y0, x1, y1 } };
}
function scaleFromBase(B, f) {
  const C = camOf(S), k = kOf(), at = (v, c0) => c0 + (v - c0) * f;
  B.items.forEach((b) => { const o = b.o, c = b.c;
    if (c.kind === 'ui') {
      const base = { ...o, w: b.w, h: b.h, s: b.s }, d0 = dims(base, c), ccx = b.x + d0.w / 2, ccy = b.y + d0.h / 2;
      if (c.slice || c.virtual) { o.w = Math.max(8, Math.round(d0.w * f)); o.h = Math.max(8, Math.round(d0.h * f)); } else o.s = Math.max(0.1, Math.round((b.s || 1) * f * 100) / 100);
      const d1 = dims(o, c); o.x = Math.round(at(ccx, B.cx) - d1.w / 2); o.y = Math.round(at(ccy, B.cy) - d1.h / 2);
      if (o.text) { const st = styleOf(o), t0 = b.ts || (st && (st.ts[curDev()] || st.ts.phone)); if (t0) o.ts = f === 1 ? b.ts : Math.max(6, Math.round(t0 * f)); }
      if (b.pad != null) o.pad = Math.round(b.pad * f);
    } else {
      o.s = Math.max(0.1, Math.round((b.s || 1) * f * 100) / 100); if (o.s === 1) delete o.s;
      const fx = (b.x - C.x) * k, fy = (b.y - C.y) * k; o.x = Math.round(at(fx, B.cx) / k + C.x); o.y = Math.round(at(fy, B.cy) / k + C.y);
    }
    RT.delete(o.uid); });
}
function groupSizeRow() {
  const n = selection().length; if (n < 2) return '';
  return `<h3>まとめて大きさ（${n}個${sel && sel.grp ? '・ペア全体' : ''}）</h3>${sizeCtl('gk', 100, { min: 10, max: 400, step: 1, unit: '%', presets: [50, 75, 90, 110, 125, 150, 200] })}<p>まとまりのまんなかを中心に、位置も文字も一緒に大きく・小さくなります。まわりの四角の右下をドラッグしても変えられます。</p>`;
}
function groupSizeWire(el) {
  if (selection().length < 2) return; const B = groupBase(selection());
  sizeWire(el, 'gk', (v, fin) => { if (B.items.some((b) => b.o.lock)) return toast('ロック中の物が入っています'); scaleFromBase(B, v / 100); fin ? afterChange() : save(); });
}
function scaleSel(f) {
  if (selection().length > 1) { scaleFromBase(groupBase(selection()), f); return; }
  const o = sel, c = catOf(o.id), d = dims(o, c);
  if (c.kind !== 'ui') o.s = Math.max(0.25, Math.min(4, (o.s || 1) * f));
  else if (c.slice || c.virtual) { const w = Math.max(16, Math.round(d.w * f)), h = Math.max(16, Math.round(d.h * f)); o.x = Math.round(o.x + (d.w - w) / 2); o.y = Math.round(o.y + (d.h - h) / 2); o.w = w; o.h = h; if (c.virtual && o.ts) o.ts = Math.max(8, o.ts * f); }
  else { o.s = Math.max(0.25, Math.min(6, (o.s || 1) * f)); const d1 = dims(o, c); o.x = Math.round(o.x + (d.w - d1.w) / 2); o.y = Math.round(o.y + (d.h - d1.h) / 2); }
  RT.delete(o.uid);
}
$('stage').addEventListener('wheel', (e) => {
  if (mode === 'play' && isScreen() && !(e.ctrlKey || e.metaKey) && scrollMax() > 0) { e.preventDefault(); playScroll = Math.max(0, Math.min(scrollMax(), playScroll + e.deltaY / zoom)); return; }
  if (!(e.ctrlKey || e.metaKey) || APPMODE) return; e.preventDefault(); // アプリでは、ブラウザの拡大にまかせる
  const dy = e.deltaY || e.deltaX, f = Math.exp(-dy * (e.deltaMode ? 0.05 : 0.0025));
  if (e.shiftKey && (sel || (isScreen() && layerEdit === 'island'))) {
    if (Date.now() - pinchT > 500) snapshot(); pinchT = Date.now();
    if (sel) scaleSel(f); else setIslandZoom(curDev(), ((APP.zoom && APP.zoom[curDev()]) || 1) * f, true);
    save(); clearTimeout(pinchTimer); pinchTimer = setTimeout(() => renderProps(), 250); return;
  }
  zoomAt(zoom * f, e.clientX, e.clientY);
}, { passive: false });
// タブレット：2本指のピンチで拡大・縮小（物を選んでいれば、その物の大きさ）
const touches = new Map(); let pinch0 = null;
$('stage').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, last: 1 }; drag = null; painting = false; if (sel) snapshot(); e.stopPropagation(); } }, true);
$('stage').addEventListener('pointermove', (e) => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (!pinch0 || touches.size < 2) return; e.stopPropagation(); const [a, b] = [...touches.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0.d;
  if (sel) { scaleSel(k / pinch0.last); pinch0.last = k; save(); } else zoomAt(pinch0.z * k, pinch0.cx, pinch0.cy); }, true);
const touchEnd = (e) => { if (!touches.has(e.pointerId)) return; touches.delete(e.pointerId); if (touches.size < 2 && pinch0) { pinch0 = null; renderProps(); } };
$('stage').addEventListener('pointerup', touchEnd, true); $('stage').addEventListener('pointercancel', touchEnd, true);
let spaceDown = false, stagePan = null;
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'Space' && !e.repeat) { spaceDown = true; $('stage').classList.add('space'); e.preventDefault(); }
  if (e.ctrlKey || e.metaKey) { if (e.key === '=' || e.key === '+' || e.key === ';') { e.preventDefault(); zoomAt(zoom * 1.25); } else if (e.key === '-') { e.preventDefault(); zoomAt(zoom / 1.25); } else if (e.key === '0') { e.preventDefault(); fitZoom(); } }
});
addEventListener('keyup', (e) => { if (e.code === 'Space') { spaceDown = false; $('stage').classList.remove('space'); } });
$('stage').addEventListener('pointerdown', (e) => { if (!(spaceDown || e.button === 1)) return; e.preventDefault(); e.stopPropagation(); const st = $('stage'); stagePan = { x: e.clientX, y: e.clientY, l: st.scrollLeft, t: st.scrollTop }; st.classList.add('panning'); st.setPointerCapture(e.pointerId); }, true);
$('stage').addEventListener('pointermove', (e) => { if (!stagePan) return; const st = $('stage'); st.scrollLeft = stagePan.l - (e.clientX - stagePan.x); st.scrollTop = stagePan.t - (e.clientY - stagePan.y); });
$('stage').addEventListener('pointerup', () => { if (stagePan) { stagePan = null; $('stage').classList.remove('panning'); } });
$('stageOn').onclick = () => { stage.on = !stage.on; renderStageBar(); };
$('stageLv').oninput = (e) => { stage.lv = +e.target.value; renderStageBar(); };
$('stageBuy').onclick = () => { stage.bought = !stage.bought; renderStageBar(); };
$('gridBtn').onclick = () => { grid = !grid; $('gridBtn').classList.toggle('on', grid); };
$('undoBtn').onclick = doUndo; $('redoBtn').onclick = doRedo;
$('bookBtn').onclick = openBook; $('bookClose').onclick = () => ($('book').hidden = true);
$('name').onchange = (e) => { const old = S.name, n = e.target.value.trim() || old; if (n !== old && PAGES.some((x) => x.name === n)) { toast('同じ名前のページがあります'); e.target.value = old; return; }
  S.name = n; PAGES.forEach((P) => P.objs.forEach((o) => { if (o.link === old) o.link = n; })); save(); renderPages(); renderProps(); };
$('pageBox').querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => { $('pageBox').hidden = true; addPage(b.dataset.add); }));
$('pageNo').onclick = () => ($('pageBox').hidden = true);
$('viewSeg').querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => setView(b.dataset.view)));
function setLayer(l) { layerEdit = l; $('layerSeg').querySelectorAll('[data-layer2]').forEach((b) => b.classList.toggle('on', b.dataset.layer2 === l)); if (sel && !canEdit(sel)) sel = null; renderProps(); hintText(); }
$('layerSeg').querySelectorAll('[data-layer2]').forEach((b) => (b.onclick = () => setLayer(b.dataset.layer2)));
/* ---------- 保存：ページごとの「この時点」・全部まとめて・ファイル ---------- */
// ise.versions = [{ id, t, label, all: bool, pages: [ページ…] }]（新しい順・最大40件）
const clone = (x) => JSON.parse(JSON.stringify(x));
const stamp = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function versions() { return ls.get('versions', []); }
function putVersion(v) { const all = [v, ...versions()].slice(0, 40); ls.set('versions', all); if (ls.get('versions', []).length !== all.length) { toast('保存する場所がいっぱいです。古いものを消すか、ファイルに書き出してください'); return false; } return true; }
function savePageVersion(label) { save(); if (putVersion({ id: uid(), t: Date.now(), label: label || '', all: false, pages: [clone(S)] })) toast(`「${S.name}」を保存しました`); renderSaves(); }
function saveAllVersion(label) { save(); if (putVersion({ id: uid(), t: Date.now(), label: label || '', all: true, pages: clone(PAGES) })) toast(`全部のページ（${PAGES.length}）を保存しました`); renderSaves(); }
function restoreVersion(v, onlyName) {
  const list = v.pages.filter((P) => !onlyName || P.name === onlyName);
  if (!confirm(v.all && !onlyName ? `${stamp(v.t)} の全部のページに戻しますか？\n（今のページは、戻す前に自動で保存しておきます）` : `「${list[0].name}」を ${stamp(v.t)} の状態に戻しますか？\n（今の状態は、戻す前に自動で保存しておきます）`)) return;
  if (v.all && !onlyName) { putVersion({ id: uid(), t: Date.now(), label: '戻す前の自動保存', all: true, pages: clone(PAGES) }); PAGES = clone(v.pages).map(fixPage); pageI = 0; }
  else list.forEach((P) => { const i = PAGES.findIndex((x) => x.name === P.name); if (i >= 0) putVersion({ id: uid(), t: Date.now(), label: '戻す前の自動保存', all: false, pages: [clone(PAGES[i])] }); const n = fixPage(clone(P)); if (i >= 0) PAGES[i] = n; else PAGES.push(n); });
  const j = Math.max(0, PAGES.findIndex((x) => x.name === (onlyName || (list[0] && list[0].name)))); S = PAGES[v.all && !onlyName ? 0 : j]; goPage(v.all && !onlyName ? 0 : j); save(); renderSaves(); toast('戻しました');
}
function renderSaves() {
  if ($('saveBox').hidden) return;
  const vs = versions(), mine = vs.filter((v) => v.pages.some((P) => P.name === S.name)), allv = vs.filter((v) => v.all);
  const row = (v, only) => `<div class="sv"><div><b>${esc(v.label || (v.all ? '全部のページ' : v.pages[0].name))}</b><small>${stamp(v.t)}${v.all ? `・${v.pages.length}ページ（${esc(v.pages.map((P) => P.name).join('・').slice(0, 40))}）` : ''}</small></div>
    <div class="row2">${only ? `<button data-res="${v.id}" data-only="${esc(only)}">このページだけ戻す</button>` : `<button data-res="${v.id}">戻す</button>`}<button data-del="${v.id}" style="color:var(--acc)">消す</button></div></div>`;
  $('svList').innerHTML = `<h4>「${esc(S.name)}」の保存</h4>${mine.map((v) => row(v, v.all ? S.name : '')).join('') || '<p style="font-size:12px;color:var(--mute);margin:4px 0">まだありません</p>'}
    <h4>全部のページの保存</h4>${allv.map((v) => row(v, '')).join('') || '<p style="font-size:12px;color:var(--mute);margin:4px 0">まだありません</p>'}`;
  $('svList').querySelectorAll('[data-res]').forEach((b) => (b.onclick = () => restoreVersion(versions().find((v) => v.id === b.dataset.res), b.dataset.only)));
  $('svList').querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { if (!confirm('この保存を消しますか？')) return; ls.set('versions', versions().filter((v) => v.id !== b.dataset.del)); renderSaves(); }));
}
$('saveOpen').onclick = () => { $('svName').value = ''; $('saveBox').hidden = false; renderSaves(); };
$('svClose').onclick = () => ($('saveBox').hidden = true);
$('svPage').onclick = () => { savePageVersion($('svName').value.trim()); $('svName').value = ''; };
$('svAll').onclick = () => { saveAllVersion($('svName').value.trim()); $('svName').value = ''; };
$('svExport').onclick = async () => {
  save(); const name = `島づくり_${new Date().toISOString().slice(0, 10)}.json`, blob = new Blob([JSON.stringify({ app: 'island-editor', v: 1, t: Date.now(), pages: PAGES, versions: versions(), appSettings: APP })], { type: 'application/json' });
  try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { await dl.save({ filename: name, data: blob }); toast('書き出しました'); return; } } catch (e) { if (e && e.code === 'cancelled') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
};
$('svImport').onclick = () => $('svFile').click();
$('svFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.pages)) throw 0;
    const how = confirm(`「${f.name}」には ${d.pages.length} ページあります。\nOK：今のページを全部置きかえる（今の状態は自動で保存します）\nキャンセル：今のページに足す`);
    putVersion({ id: uid(), t: Date.now(), label: '読み込む前の自動保存', all: true, pages: clone(PAGES) });
    if (d.appSettings && (how || confirm('ファイルの共通スタイル・マイ部品も読み込みますか？（今のものと置きかわります）'))) { APP = Object.assign(deep(APP_DEF), d.appSettings); saveApp(); renderTabs(); }
    if (how) PAGES = d.pages.map(fixPage);
    else d.pages.forEach((P) => { let n = P.name, k = 2; while (PAGES.some((x) => x.name === n)) n = P.name + ' ' + k++; PAGES.push(fixPage({ ...P, name: n })); });
    if (Array.isArray(d.versions) && d.versions.length) ls.set('versions', [...versions(), ...d.versions.filter((v) => !versions().some((w) => w.id === v.id))].slice(0, 40));
    const to = how ? 0 : PAGES.length - d.pages.length; S = PAGES[to]; goPage(to); save(); renderSaves(); toast('読み込みました');
  } catch (err) { toast('このファイルは読めませんでした'); }
};
function renderApp() {
  const used = (pid) => PAGES.reduce((a, P) => a + P.objs.filter((x) => x.preset === pid).length, 0), usedSt = (sid) => PAGES.reduce((a, P) => a + P.objs.filter((x) => x.st === sid).length, 0);
  const fontSel = (v, attr, empty) => `<select ${attr}>${empty ? `<option value="">${empty}</option>` : ''}${FONTS.map(([f, t]) => `<option value="${f}" ${v === f ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  $('appBody').innerHTML = `
    <h4>島の大きさ（拡大）</h4>${zoomRow()}
    <p class="note">画面のページの島（地面・マス目・建物・人など）をまとめて大きく見せます。大きくするほど、画面に入るマス目が少なくなります。バーやボタンの大きさはそのままです。全部のページで同じです。</p>
    <h4>基本の文字</h4><div class="row2">${fontSel(APP.font, 'id="apFont"')}</div>
    <p class="note">ページで「アプリ共通」にしている文字は、全部これになります。</p>
    <h4>文字スタイル</h4><p class="note">スタイルをつけた文字は、ここを変えると全部のページで変わります。大きさはスマホとパソコンで別々に決められます。</p>
    ${APP.styles.map((x, i) => `<div class="st-row"><input value="${esc(x.name)}" data-stn="${i}" style="width:7em"><span>${fontSel(x.font, `data-stf="${i}"`, '基本の文字')}</span>
      <select data-stc="${i}">${Object.entries(TC).map(([k, t]) => `<option value="${k}" ${x.tc === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <label>📱<input type="number" data-sts="${i}" data-dv="phone" value="${x.ts.phone}" min="10" max="120" style="width:4em"></label><label>🖥<input type="number" data-sts="${i}" data-dv="pc" value="${x.ts.pc || x.ts.phone}" min="10" max="120" style="width:4em"></label>
      <small>${usedSt(x.sid)}か所</small><button data-std="${i}" class="mini" style="color:var(--acc)">消す</button>
      <span class="st-prev" style="font:${FONT_W[x.font || APP.font] || 400} 18px '${x.font || APP.font}';color:${x.tc};background:${x.tc === '#fff' || x.tc === '#fff4dc' || x.tc === '#f3e7c4' ? '#7a6a55' : '#f3ecd9'}">あいう Aa 123</span></div>`).join('')}
    <div class="row2"><button id="apAddSt">＋ スタイルを足す</button></div>
    <h4>マイ部品</h4>${APP.presets.length ? APP.presets.map((p, i) => `<div class="st-row"><input value="${esc(p.name)}" data-pn="${i}" style="width:10em"><small>${esc((catOf(p.common.id) || { label: '' }).label)}・${used(p.pid)}か所</small><button data-pd="${i}" class="mini" style="color:var(--acc)">消す</button></div>`).join('') : '<p class="note">まだありません。物を選んで「マイ部品にする」を押すと、ここに入ります。</p>'}`;
  const B = $('appBody'), re = () => { saveApp(); renderApp(); renderTabs(); renderProps(); };
  zoomWire(B);
  $('apFont').onchange = (e) => { APP.font = e.target.value; re(); };
  B.querySelectorAll('[data-stn]').forEach((x) => (x.onchange = () => { APP.styles[+x.dataset.stn].name = x.value.trim() || '名前なし'; re(); }));
  B.querySelectorAll('[data-stf]').forEach((x) => (x.onchange = () => { APP.styles[+x.dataset.stf].font = x.value; re(); }));
  B.querySelectorAll('[data-stc]').forEach((x) => (x.onchange = () => { APP.styles[+x.dataset.stc].tc = x.value; re(); }));
  B.querySelectorAll('[data-sts]').forEach((x) => (x.onchange = () => { APP.styles[+x.dataset.sts].ts[x.dataset.dv] = Math.max(10, +x.value || 28); re(); }));
  B.querySelectorAll('[data-std]').forEach((x) => (x.onclick = () => { const st = APP.styles[+x.dataset.std]; if (!confirm(`スタイル「${st.name}」を消しますか？（使っている文字は、今の見た目のまま残ります）`)) return; PAGES.forEach((P) => P.objs.forEach((o) => { if (o.st === st.sid) { delete o.st; o.ts = st.ts[curDev(P)] || st.ts.phone; o.tc = st.tc; if (st.font) o.font = st.font; } })); APP.styles.splice(+x.dataset.std, 1); save(); re(); }));
  $('apAddSt').onclick = () => { APP.styles.push({ sid: uid(), name: '新しいスタイル', font: '', tc: '#4a3527', ts: { phone: 28, pc: 30 } }); re(); };
  B.querySelectorAll('[data-pn]').forEach((x) => (x.onchange = () => { APP.presets[+x.dataset.pn].name = x.value.trim() || '名前なし'; re(); }));
  B.querySelectorAll('[data-pd]').forEach((x) => (x.onclick = () => { const p = APP.presets[+x.dataset.pd]; if (!confirm(`マイ部品「${p.name}」を消しますか？（置いてある物は、そのまま残ります）`)) return; PAGES.forEach((P) => P.objs.forEach((o) => { if (o.preset === p.pid) delete o.preset; })); APP.presets.splice(+x.dataset.pd, 1); save(); re(); }));
}
$('appOpen').onclick = () => { $('appBox').hidden = false; renderApp(); };
$('appClose').onclick = () => ($('appBox').hidden = true);
$('pngBtn').onclick = async () => {
  const keep = [grid, sel]; grid = false; sel = null; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png')); [grid, sel] = keep;
  try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { await dl.save({ filename: S.name + '.png', data: blob }); return; } } catch (e) { if (e && e.code === 'cancelled') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = S.name + '.png'; a.click();
};

/* ---------- Claude へ送る ---------- */
let CM = null; if (window.claude && window.claude.use) window.claude.use('comments').then((c) => (CM = c)).catch(() => {});
function encodeApp() { return JSON.stringify({ grid: APP.grid, zoom: APP.zoom, font: APP.font, styles: APP.styles, presets: APP.presets.map((p) => ({ pid: p.pid, name: p.name, ...p })) }); }
function encodeAll() { const keepS = S; const out = PAGES.map((P) => { S = P; return encode(); }); S = keepS; return '[' + out.join(',\n') + ']'; }
// 送るとき：dev が 'phone' か 'pc' なら、その画面の並びにして、もう片方の並びは入れない
function pageFor(P, dev) { if (!P.screen || dev === 'both' || (P.device || 'phone') === dev) return P; const Q = deep(P); switchDevice(Q, dev); return Q; }
function encodePage(P, dev) { const keepS = S; S = pageFor(P, dev); const out = encode(dev !== 'both'); S = keepS; return out; }
function encode(onlyThis) {
  const keep = ['flip', 'role', 'act', 'anim', 'tool', 'wander', 'swim', 'layer', 'z', 'pause', 'w', 'h', 's', 'text', 'ts', 'tc', 'ta', 'val', 'pad', 'fx', 'link', 'font', 'uid', 'hide', 'st', 'preset', 'grp', 'lock', 'over', 'fix'];
  return JSON.stringify({ name: S.name, ...(isScreen() ? { screen: 1, device: S.device || 'phone', bg: S.bg, size: devOf(S).size, font: S.font, cam: S.cam, island: [S.w, S.h], screens: screensOf(), scrollHeight: pageH() / 2 } : {}), time: S.time, notes: S.notes && (S.notes.memo || S.notes.rules.length) ? S.notes : undefined, w: S.w, h: S.h, color: S.color, tiles: S.tiles.map((r) => r.join('')), objs: S.objs.map((o) => {
    const x = { id: o.id, x: Math.round(o.x), y: Math.round(o.y) }; keep.forEach((k) => { if (o[k] != null && o[k] !== false && o[k] !== '') x[k] = o[k] === true ? 1 : o[k]; });
    if (o.at && !onlyThis) { const other = Object.fromEntries(Object.entries(o.at).filter(([k]) => k !== (S.device || 'phone'))); if (Object.keys(other).length) x.at = other; }
    if (o.spd != null && o.spd !== 1) x.spd = o.spd; const u = unlockOf(o); if (u === 'lv') x.lv = o.lv || 2; if (u === 'shop') { x.price = o.price || 0; if ((o.lv || 1) > 1) x.shopLv = o.lv; } return x; }) });
}
let sendSel = new Set(ls.get('sendSel', [])), sendDev = ls.get('sendDev', 'phone');
function openSend(onlyCur) {
  $('sendNote').value = ''; $('sendStatus').textContent = '';
  if (onlyCur || !sendSel.size) sendSel = new Set([S.name]);
  const draw = () => {
    $('sendPages').innerHTML = PAGES.map((P) => `<label><input type="checkbox" data-sp="${esc(P.name)}" ${sendSel.has(P.name) ? 'checked' : ''}> ${P.screen ? (P.device === 'pc' ? '🖥' : '📱') : '🏝'} ${esc(P.name)}${P.notes && (P.notes.memo || P.notes.rules.length) ? ' ✎' : ''}</label>`).join('');
    $('sendPages').querySelectorAll('[data-sp]').forEach((x) => (x.onchange = () => { x.checked ? sendSel.add(x.dataset.sp) : sendSel.delete(x.dataset.sp); ls.set('sendSel', [...sendSel]); }));
    $('sendDev').querySelectorAll('[data-sd]').forEach((b) => b.classList.toggle('on', b.dataset.sd === sendDev));
  };
  $('sendPgAll').onclick = () => { sendSel = new Set(PAGES.map((P) => P.name)); ls.set('sendSel', [...sendSel]); draw(); };
  $('sendPgCur').onclick = () => { sendSel = new Set([S.name]); ls.set('sendSel', [...sendSel]); draw(); };
  $('sendPgNone').onclick = () => { sendSel = new Set(); ls.set('sendSel', [...sendSel]); draw(); };
  $('sendDev').querySelectorAll('[data-sd]').forEach((b) => (b.onclick = () => { sendDev = b.dataset.sd; ls.set('sendDev', sendDev); draw(); }));
  draw(); $('sendBox').hidden = false;
}
$('sendBtn').onclick = () => openSend(false);
$('sendNo').onclick = () => ($('sendBox').hidden = true);
$('sendGo').onclick = async () => {
  if (!CM) { $('sendStatus').textContent = 'ここからは送れません（claude.ai のページで開いてください）'; return; }
  const b = $('sendGo'); b.disabled = true; $('sendStatus').textContent = '送信中…';
  try {
    if ((await CM.canSendToClaude()) !== 'available') { $('sendStatus').textContent = '今は Claude が受け取れません。少ししてからもう一度'; b.disabled = false; return; }
    const note = $('sendNote').value.trim();
    const list = PAGES.filter((P) => sendSel.has(P.name)); if (!list.length) { $('sendStatus').textContent = '送るページを1つ以上えらんでください'; b.disabled = false; return; }
    const devTxt = { phone: 'スマホの画面だけ', pc: 'パソコンの画面だけ', both: 'スマホとパソコンの両方' }[sendDev], views = list.map((P) => pageFor(P, sendDev));
    // Claude へ送れる文章は 4KB まで。ページのデータは JSON ファイルにしてエディタのファイル置き場（assets）に置き、文章ではその場所を伝える
    const full = `{"tool":"island-editor","sent":${JSON.stringify(new Date().toISOString())},"device":${JSON.stringify(sendDev)},"note":${JSON.stringify(note)},"rules":${JSON.stringify(views.map(rulesText))},"app":${encodeApp()},"pages":[${list.map((P) => encodePage(P, sendDev)).join(',')}]}`;
    let where = '';
    const AS = window.claude && window.claude.use ? await window.claude.use('assets').catch(() => null) : null;
    if (AS) { $('sendStatus').textContent = 'ページのデータを置いています…'; const up = await AS.upload(new Blob([full], { type: 'application/json' }), { type: 'application/json' }); where = `\nページのデータ（JSON・${Math.round(up.sizeBytes / 1024)}KB）：アセット ${up.id}\nこのファイルに、ページの見た目・置いた物・動き・メモと指示・共通スタイルが全部入っています。`; }
    else { $('sendStatus').textContent = 'ここではファイルを置けません。「💾 保存」→「全部をファイルに書き出す」で書き出して、チャットに添付してください'; b.disabled = false; return; }
    const enc = new TextEncoder(), cut = (t, n) => { n = Math.max(120, n); while (enc.encode(t).length > n && t.length > 8) t = t.slice(0, Math.floor(t.length * 0.9)) + '…'; return t; };
    const head = cut(`【島づくりエディタ】${list.length}ページ（${list.map((P) => P.name).join('・')}）・${devTxt}${note ? '\n→ ' + note : ''}${where}`, 2200);
    const memo = views.map(rulesText).join('\n\n');
    const text = head + (memo ? '\n\n' + cut(memo, 3900 - enc.encode(head).length) : '');
    $('sendStatus').textContent = '送信中…';
    await CM.sendToClaude({ anchor: await CM.anchorFor($('stage')), text });
    $('sendBox').hidden = true; toast('Claude に送りました');
  } catch (e) { $('sendStatus').textContent = '送れませんでした（' + ((e && e.code) || 'error') + '）'; }
  b.disabled = false;
};
function brushIcons() { const sl = $('bSlope'); sl.style.backgroundImage = `url(ts/tilemap${S ? S.color : 1}.png)`; sl.style.backgroundSize = `${576 / 2}px ${384 / 2}px`; sl.style.backgroundPosition = '0 -128px'; sl.style.backgroundColor = 'var(--sea)';
  ['bGrass', 'bHigh'].forEach((id, i) => { const t = $(id); t.style.backgroundImage = `url(ts/tilemap${S ? S.color : 1}.png)`; t.style.backgroundSize = `${576 / 2}px ${384 / 2}px`; t.style.backgroundPosition = i ? `-${6 * 32}px -${1 * 32}px` : '-32px -32px'; }); }
boot().then(brushIcons);
$('tileColor').addEventListener('change', brushIcons);
}
