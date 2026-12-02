/* 島づくりエディタ（Tiny Swords） */
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (t) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1800); };
const ls = { get(k, d) { try { const v = localStorage.getItem('ise.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('ise.' + k, JSON.stringify(v)); } catch (e) {} } };
const TILE = 64, WATER = '#47aba9';
const ROLES = [['', 'なし'], ['quest', '今日のクエスト'], ['rest', '休む場所'], ['hero', '相棒'], ['chest', '宝箱（ごほうび）'], ['map', '地図への道']];
const ROLE_TXT = { quest: '今日のクエスト', rest: 'ひと休み', hero: '相棒', chest: 'ごほうび', map: '地図' };
const cv = $('cv'), ctx = cv.getContext('2d');

/* ---------- 状態 ---------- */
let CAT = [], IMG = {};
let S = null; // { name, w, h, color, tiles: [[...]], objs: [...] }
let mode = 'place', brush = 1, zoom = 1, grid = true, sel = null, placing = null, drag = null, painting = false, hover = null, tab = '建物';
const undo = [];
// 段階（アンロック）：o.unlock = 'start' | 'lv' | 'shop'、o.lv = レベル、o.price = コイン
let stage = { on: false, lv: 1, bought: false };
const unlockOf = (o) => (o.role === 'quest' || o.role === 'hero' ? 'start' : o.unlock || 'start');
const isOpen = (o) => { const u = unlockOf(o); return !stage.on || u === 'start' || (u === 'lv' && stage.lv >= (o.lv || 1)) || (u === 'shop' && stage.bought && stage.lv >= (o.lv || 1)); };
const unlockTxt = (o) => { const u = unlockOf(o); return u === 'lv' ? `Lv${o.lv || 1}` : u === 'shop' ? `${(o.lv || 1) > 1 ? 'Lv' + o.lv + 'から' : ''}ショップ ${o.price || 0}コイン` : '最初から'; };
const snapshot = () => { undo.push(JSON.stringify(S)); if (undo.length > 60) undo.shift(); };
const uid = () => Math.random().toString(36).slice(2, 9);

function blank(w, h) { return Array.from({ length: h }, () => Array(w).fill(0)); }
function starter() {
  const w = 9, h = 12, t = blank(w, h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) t[y][x] = 1;
  for (let y = 2; y < 4; y++) for (let x = 2; x < w - 2; x++) t[y][x] = 2;
  const o = (id, x, y, extra = {}) => ({ uid: uid(), id, x, y, flip: false, spd: 1, role: '', ...extra });
  return { name: 'わたしの島', w, h, color: 1, tiles: t, objs: [
    o('b-castle-blue', 288, 236, { role: 'quest' }), o('b-house1-blue', 130, 470, { role: 'rest', unlock: 'lv', lv: 2 }), o('fire1', 210, 470, { unlock: 'lv', lv: 2 }),
    o('tree1', 70, 300), o('tree2', 510, 330, { unlock: 'lv', lv: 3 }), o('tree3', 500, 690, { unlock: 'lv', lv: 5 }), o('tree2', 70, 690, { unlock: 'lv', lv: 4 }), o('bush1', 420, 650, { unlock: 'shop', price: 30 }), o('bush2', 130, 650, { unlock: 'shop', price: 30 }),
    o('rock1', 440, 470), o('gold2', 440, 400, { role: 'chest', unlock: 'lv', lv: 3 }), o('deco17', 330, 690, { role: 'map' }),
    o('u-pawn-blue', 300, 520, { role: 'hero', wander: 70 }), o('sheep', 470, 590, { wander: 50, unlock: 'shop', price: 120, lv: 3 }), o('sheep', 170, 590, { wander: 50, unlock: 'lv', lv: 6 }),
  ] };
}

/* ---------- 読み込み ---------- */
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function boot() {
  CAT = await fetch('ts/catalog.json').then((r) => r.json());
  const names = new Set(['foam', 'shadow', 'tilemap1', 'tilemap2', 'tilemap3', 'tilemap4', 'tilemap5', 'sheep-move']);
  CAT.forEach((c) => { names.add(c.id); if (c.run) names.add(c.run); });
  await Promise.all([...names].map(async (n) => (IMG[n] = await loadImg(`ts/${n}.png`))));
  S = ls.get('current', null) || starter();
  renderTabs(); renderLoad(); setMode('place'); afterChange(true); fitZoom(); requestAnimationFrame(loop);
}
const catOf = (id) => CAT.find((c) => c.id === id);

/* ---------- 地面（ふち・角は自動） ---------- */
let groundCv = null;
const lv = (x, y) => (x < 0 || y < 0 || x >= S.w || y >= S.h ? 0 : S.tiles[y][x]);
function pick(W, E, N, Sx, c0) { // 3×3＋はしの列・行から1枚を選ぶ
  const col = W && E ? 1 : !W && E ? 0 : W && !E ? 2 : 3;
  const row = N && Sx ? 1 : !N && Sx ? 0 : N && !Sx ? 2 : 3;
  return [c0 + col, row];
}
function rebuildGround() {
  cv.width = S.w * TILE; cv.height = S.h * TILE;
  groundCv = document.createElement('canvas'); groundCv.width = cv.width; groundCv.height = cv.height;
  const g = groundCv.getContext('2d'), tm = IMG['tilemap' + S.color]; g.imageSmoothingEnabled = false;
  const T = (c, r, x, y) => g.drawImage(tm, c * TILE, r * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (lv(x, y) < 1) continue;
    const [c, r] = pick(lv(x - 1, y) >= 1, lv(x + 1, y) >= 1, lv(x, y - 1) >= 1, lv(x, y + 1) >= 1, 0); T(c, r, x, y);
  }
  // 台地：上の面、その下に崖
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (lv(x, y) !== 2) continue;
    const W = lv(x - 1, y) === 2, E = lv(x + 1, y) === 2, N = lv(x, y - 1) === 2, Sx = lv(x, y + 1) === 2;
    const [c, r] = pick(W, E, N, Sx, 5); T(c, r, x, y);
    if (!Sx && y + 1 < S.h) { g.globalAlpha = 0.5; g.drawImage(IMG.shadow, (x - 1) * TILE, (y + 1) * TILE - 40); g.globalAlpha = 1; const cc = W && E ? 6 : !W && E ? 5 : W && !E ? 7 : 8; T(cc, 4, x, y + 1); }
  }
}

/* ---------- 物の動き ---------- */
const RT = new Map(); // 実行中の状態（保存しない）
function rt(o) {
  let r = RT.get(o.uid);
  if (!r) { r = { t: Math.random() * 3, wait: 0, dx: 0, dy: 0, tx: 0, ty: 0, rest: 2 + Math.random() * 4, moving: false, flip: false }; RT.set(o.uid, r); }
  return r;
}
function frameOf(o, c, r, dt) {
  if (c.kind === 'still' || c.n <= 1) return 0;
  const fps = c.fps * (o.spd || 1), pause = o.pause != null ? o.pause : c.pause;
  if (r.wait > 0) { r.wait -= dt; return 0; }
  r.t += dt; const f = Math.floor(r.t * fps);
  const n = r.moving ? c.runN : c.n;
  if (pause && !r.moving && f >= n) { r.t = 0; r.wait = pause * (0.6 + Math.random() * 0.8); return 0; }
  return f % n;
}
function walk(o, c, r, dt) {
  if (c.kind !== 'walker' || mode !== 'play' || !(o.wander > 0)) { r.dx = r.dy = 0; r.moving = false; return; }
  if (!r.moving) { if ((r.rest -= dt) <= 0) { const a = Math.random() * 6.28, d = Math.random() * o.wander; r.tx = Math.cos(a) * d; r.ty = Math.sin(a) * d * 0.7; r.moving = true; r.t = 0; } return; }
  const dx = r.tx - r.dx, dy = r.ty - r.dy, d = Math.hypot(dx, dy), sp = (c.speed || 20) * dt;
  if (d < sp) { r.dx = r.tx; r.dy = r.ty; r.moving = false; r.rest = 3 + Math.random() * 6; r.t = 0; return; }
  r.dx += (dx / d) * sp; r.dy += (dy / d) * sp; r.flip = dx < 0;
}

/* ---------- 描く ---------- */
let last = performance.now(), foamT = 0;
function box(o) { const c = catOf(o.id); return { c, x: o.x - c.fw / 2, y: o.y - c.foot, w: c.fw, h: c.fh }; }
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; foamT += dt;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = WATER; ctx.fillRect(0, 0, cv.width, cv.height);
  // 波の泡（陸のふち）
  const ff = Math.floor(foamT * 8) % 16;
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (lv(x, y) < 1) continue;
    let edge = false; for (let j = -1; j <= 1 && !edge; j++) for (let i = -1; i <= 1; i++) if (lv(x + i, y + j) < 1) { edge = true; break; }
    if (edge) ctx.drawImage(IMG.foam, ((ff + x * 3 + y * 5) % 16) * 192, 0, 192, 192, x * TILE - 64, y * TILE - 64, 192, 192);
  }
  ctx.drawImage(groundCv, 0, 0);
  if (grid && mode !== 'play') { ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= S.w; x++) { ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, cv.height); } for (let y = 0; y <= S.h; y++) { ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(cv.width, y * TILE + 0.5); } ctx.stroke(); }
  // 物（足もとが下のものほど手前）
  const list = [...S.objs]; if (placing && hover && mode === 'place') list.push({ uid: '_ghost', id: placing, x: hover.x, y: hover.y, ghost: true });
  list.filter((o) => o.ghost || isOpen(o) || mode !== 'play').map((o) => { const r = o.ghost ? { dx: 0, dy: 0, t: 0, wait: 0 } : rt(o); return [o, r, o.y + r.dy]; }).sort((a, b) => a[2] - b[2]).forEach(([o, r]) => {
    const c = catOf(o.id); if (!c) return;
    if (!o.ghost) walk(o, c, r, dt);
    const f = o.ghost ? 0 : frameOf(o, c, r, dt), im = r.moving && c.run ? IMG[c.run] : IMG[c.id];
    const x = Math.round(o.x + r.dx - c.fw / 2), y = Math.round(o.y + r.dy - c.foot), flip = r.moving ? r.flip : o.flip;
    ctx.save(); if (o.ghost) ctx.globalAlpha = 0.6; else if (!isOpen(o)) ctx.globalAlpha = 0.18;
    if (flip) { ctx.translate(x + c.fw, y); ctx.scale(-1, 1); ctx.drawImage(im, f * c.fw, 0, c.fw, c.fh, 0, 0, c.fw, c.fh); } else ctx.drawImage(im, f * c.fw, 0, c.fw, c.fh, x, y, c.fw, c.fh);
    ctx.restore();
    if (o.role && (mode === 'play' || o === sel)) label(ROLE_TXT[o.role], o.x + r.dx, y + topOf(c) - 6);
  });
  if (sel && mode === 'place') { const b = box(sel); ctx.strokeStyle = '#ffcf3d'; ctx.lineWidth = 3; ctx.setLineDash([8, 5]); ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3); ctx.setLineDash([]); }
  if (mode === 'ground' && hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(hover.cx * TILE + 1.5, hover.cy * TILE + 1.5, TILE - 3, TILE - 3); }
  requestAnimationFrame(loop);
}
const TOP = new Map();
function topOf(c) { // 絵の上はしの位置（札を出す高さ）
  if (TOP.has(c.id)) return TOP.get(c.id);
  const t = document.createElement('canvas'); t.width = c.fw; t.height = c.fh; const x = t.getContext('2d'); x.drawImage(IMG[c.id], 0, 0, c.fw, c.fh, 0, 0, c.fw, c.fh);
  const d = x.getImageData(0, 0, c.fw, c.fh).data; let top = 0; outer: for (let y = 0; y < c.fh; y++) for (let i = 0; i < c.fw; i++) if (d[(y * c.fw + i) * 4 + 3] > 20) { top = y; break outer; }
  TOP.set(c.id, top); return top;
}
function label(t, cx, y) {
  ctx.font = '800 22px "M PLUS Rounded 1c", sans-serif'; const w = ctx.measureText(t).width + 24;
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(cx - w / 2, y - 34, w, 32, 16); ctx.fill();
  ctx.fillStyle = '#3b3346'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, cx, y - 18);
}

/* ---------- 画面の部品 ---------- */
function renderTabs() {
  const groups = [...new Set(CAT.map((c) => c.g))];
  $('tabs').innerHTML = groups.map((g) => `<button data-tab="${esc(g)}" class="${g === tab ? 'on' : ''}">${esc(g)}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; renderTabs(); }));
  const list = CAT.filter((c) => c.g === tab && !(c.color && c.color !== (ls.get('shelfColor', 'blue'))));
  const colors = CAT.some((c) => c.g === tab && c.color) ? `<span style="font-size:12px;color:var(--mute);align-self:center">色</span>${['blue', 'red', 'yellow', 'purple', 'black'].map((k) => `<button data-col="${k}" class="${ls.get('shelfColor', 'blue') === k ? 'on' : ''}" style="min-height:26px;padding:0 8px;font-size:12px">${{ blue: '青', red: '赤', yellow: '黄', purple: '紫', black: '黒' }[k]}</button>`).join('')}` : '';
  $('colors').innerHTML = colors; $('colors').hidden = !colors;
  $('items').innerHTML = list.map((c) => { const s = Math.min(1, 70 / Math.max(c.fw, c.fh)); return `<div class="it${placing === c.id ? ' sel' : ''}" draggable="true" data-id="${c.id}" title="${esc(c.label)}"><i style="background-image:url(ts/${c.id}.png);background-size:${c.w * s}px ${c.h * s}px;background-position:${(70 - c.fw * s) / 2}px center;width:100%"></i><small>${esc(c.label)}</small></div>`; }).join('');
  $('colors').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { ls.set('shelfColor', b.dataset.col); renderTabs(); }));
  $('items').querySelectorAll('.it').forEach((el) => {
    el.onclick = () => { placing = placing === el.dataset.id ? null : el.dataset.id; sel = null; setMode('place'); renderTabs(); renderProps(); hintText(); };
    el.ondragstart = (e) => { e.dataTransfer.setData('text/ise', el.dataset.id); };
  });
}
function renderProps() {
  const el = $('props');
  if (mode === 'play') { el.innerHTML = `<h2>お試し</h2><p>アプリと同じように触れます。役割をつけた物を押すと、何が起きるかが出ます。人や羊は歩き回ります。</p><p>「物を置く・動かす」に戻ると、元の位置に戻ります。</p>`; return; }
  if (!sel) {
    el.innerHTML = `<h2>${esc(S.name)}</h2><p>${S.w}×${S.h}マス・置いた物 ${S.objs.length}個</p>
      <h3>使い方</h3><p>① 「地面をぬる」で島の形を作る<br>② 左の一覧から物をえらんで、島をクリックで置く（ドラッグでもOK）<br>③ 置いた物を押すと、ここで向き・動き・役割を変えられる<br>④ 「お試し」で動きを確かめて、「Claudeへ送る」</p>
      <h3>島がにぎやかになる順番</h3>${stageList()}
      <h3>役割がついた物</h3>${ROLES.slice(1).map(([k, t]) => { const n = S.objs.filter((o) => o.role === k).length; return `<p>${t}：${n ? n + '個' : '<b style="color:var(--acc)">まだありません</b>'}</p>`; }).join('')}
      <h3>キー</h3><p>矢印で1ドット（Shiftで8ドット）、Delete で削除、Ctrl+D で複製、Ctrl+Z で元に戻す、Esc で選択をやめる</p>
      <h3>最初から</h3><div class="row"><button id="resetBtn">見本の島に戻す</button><button id="clearBtn">まっさらにする</button></div>`;
    $('resetBtn').onclick = () => { snapshot(); S = starter(); RT.clear(); afterChange(true); };
    $('clearBtn').onclick = () => { snapshot(); S = { name: S.name, w: S.w, h: S.h, color: S.color, tiles: blank(S.w, S.h), objs: [] }; RT.clear(); afterChange(true); };
    return;
  }
  const c = catOf(sel.id), o = sel;
  el.innerHTML = `<h2>${esc(c.label)}</h2><p>位置 ${Math.round(o.x)}, ${Math.round(o.y)}</p>
    <h3>役割（アプリでの意味）</h3><div class="roles">${ROLES.map(([k, t]) => `<button data-role="${k}" class="${(o.role || '') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <h3>いつ島に出てくるか</h3>${o.role === 'quest' || o.role === 'hero' ? '<p>「今日のクエスト」と「相棒」は、いつも最初からいます。</p>' : `<div class="roles"><button data-unlock="start" class="${unlockOf(o) === 'start' ? 'on' : ''}">最初から</button><button data-unlock="lv" class="${unlockOf(o) === 'lv' ? 'on' : ''}">レベルで出る</button><button data-unlock="shop" class="${unlockOf(o) === 'shop' ? 'on' : ''}">ショップで買う</button></div>
      ${unlockOf(o) === 'lv' ? `<div class="row"><span>Lv</span><input type="range" id="pLv" min="2" max="30" value="${o.lv || 2}"><b id="pLvV">${o.lv || 2}</b></div><p>このレベルになると、島に出てきます。</p>` : ''}
      ${unlockOf(o) === 'shop' ? `<div class="row"><span>値段</span><input type="number" id="pPrice" min="0" max="9999" step="10" value="${o.price || 50}" style="width:6em"><span>コイン</span></div>
        <div class="row"><span>買えるのは</span><input type="range" id="pLv" min="1" max="30" value="${o.lv || 1}"><b id="pLvV">${(o.lv || 1) > 1 ? 'Lv' + o.lv + 'から' : 'いつでも'}</b></div>
        <p>このレベルになるとショップに並んで、買うと島に出てきます。「いつでも」は最初から並びます。</p>` : ''}`}
    <h3>向き・並び</h3><div class="row"><button id="pFlip" class="${o.flip ? 'on' : ''}">左右反転</button><button id="pDup">複製</button><button id="pDel" style="color:var(--acc)">削除</button></div>
    ${c.color ? `<div class="row"><span>色</span>${['blue', 'red', 'yellow', 'purple', 'black'].map((k) => `<button data-recolor="${k}" class="${c.color === k ? 'on' : ''}" style="min-height:28px;padding:0 8px">${{ blue: '青', red: '赤', yellow: '黄', purple: '紫', black: '黒' }[k]}</button>`).join('')}</div>` : ''}
    ${c.kind !== 'still' ? `<h3>動き</h3>
      <div class="row"><span>速さ</span><input type="range" id="pSpd" min="0" max="2" step="0.1" value="${o.spd ?? 1}"><b id="pSpdV">${o.spd ?? 1}</b></div>
      ${c.kind === 'loop' ? `<div class="row"><span>止まる時間</span><input type="range" id="pPause" min="0" max="10" step="0.5" value="${o.pause ?? c.pause}"><b id="pPauseV">${o.pause ?? c.pause}秒</b></div><p>1回動いたあと、少し止まります。0 だとずっと動きます。</p>` : ''}
      ${c.kind === 'walker' ? `<div class="row"><span>歩く範囲</span><input type="range" id="pWander" min="0" max="200" step="10" value="${o.wander ?? 0}"><b id="pWanderV">${o.wander ?? 0}</b></div><p>0 だとその場にいます。歩くのは「お試し」のときとアプリの中だけです。</p>` : ''}` : '<p>この物は動きません。</p>'}`;
  el.querySelectorAll('[data-unlock]').forEach((b) => (b.onclick = () => { snapshot(); o.unlock = b.dataset.unlock; if (o.unlock === 'lv' && !o.lv) o.lv = 2; if (o.unlock === 'shop' && o.price == null) o.price = 50; if (o.unlock === 'shop' && o.lv == null) o.lv = 1; afterChange(); }));
  if ($('pLv')) { $('pLv').onpointerdown = snapshot; $('pLv').oninput = (e) => { o.lv = +e.target.value; $('pLvV').textContent = unlockOf(o) === 'shop' ? (o.lv > 1 ? 'Lv' + o.lv + 'から' : 'いつでも') : o.lv; save(); }; $('pLv').onchange = renderStageBar; }
  if ($('pPrice')) $('pPrice').onchange = (e) => { snapshot(); o.price = Math.max(0, +e.target.value | 0); save(); renderStageBar(); };
  el.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => { snapshot(); if (b.dataset.role === 'hero') S.objs.forEach((x) => x.role === 'hero' && (x.role = '')); o.role = b.dataset.role; afterChange(); }));
  el.querySelectorAll('[data-recolor]').forEach((b) => (b.onclick = () => { const n = `${c.base}-${b.dataset.recolor}`; if (catOf(n)) { snapshot(); o.id = n; afterChange(); } }));
  $('pFlip').onclick = () => { snapshot(); o.flip = !o.flip; afterChange(); };
  $('pDup').onclick = () => { snapshot(); const d = { ...o, uid: uid(), x: o.x + 24, y: o.y + 24 }; S.objs.push(d); sel = d; afterChange(); };
  $('pDel').onclick = () => del();
  const rng = (id, key, unit = '') => { const r = $(id); if (!r) return; r.oninput = () => { o[key] = +r.value; $(id + 'V').textContent = r.value + unit; save(); }; r.onpointerdown = snapshot; };
  rng('pSpd', 'spd'); rng('pPause', 'pause', '秒'); rng('pWander', 'wander');
}
function stageList() {
  const lvs = {}; let start = 0; const shop = [];
  S.objs.forEach((o) => { const u = unlockOf(o); if (u === 'start') start++; else if (u === 'lv') (lvs[o.lv || 2] = lvs[o.lv || 2] || []).push(o); else shop.push(o); });
  const name = (o) => esc(catOf(o.id).label.replace(/（.*/, ''));
  return `<p>最初から：${start}個</p>` + Object.keys(lvs).sort((a, b) => a - b).map((k) => `<p>Lv${k}：${lvs[k].map(name).join('、')}</p>`).join('') + (shop.length ? `<p>ショップ：${shop.sort((a, b) => (a.lv || 1) - (b.lv || 1)).map((o) => `${name(o)}（${(o.lv || 1) > 1 ? 'Lv' + o.lv + '〜・' : ''}${o.price || 0}コイン）`).join('、')}</p>` : '');
}
function del() { if (!sel) return; snapshot(); S.objs = S.objs.filter((x) => x !== sel); sel = null; afterChange(); }
function renderLoad() {
  const all = ls.get('saved', {});
  $('loadSel').innerHTML = `<option value="">保存した島を開く…</option>` + Object.keys(all).map((n) => `<option>${esc(n)}</option>`).join('');
}
function renderStageBar() {
  const max = Math.max(2, ...S.objs.filter((o) => unlockOf(o) !== 'start').map((o) => o.lv || 1));
  if (stage.lv > max) stage.lv = max;
  $('stageOn').classList.toggle('on', stage.on); $('stageCtl').hidden = !stage.on;
  $('stageLv').max = max; $('stageLv').value = stage.lv; $('stageLvV').textContent = 'Lv' + stage.lv; $('stageBuy').classList.toggle('on', stage.bought);
  const n = S.objs.filter(isOpen).length; $('stageCount').textContent = stage.on ? `${n}/${S.objs.length}個` : '';
  if (!sel) renderProps();
}
function hintText() {
  $('hint').textContent = mode === 'ground' ? 'クリック・ドラッグで地面をぬる' : mode === 'play' ? '役割をつけた物を押してみてください' : placing ? `「${catOf(placing).label}」をクリックで置く（Escでやめる）` : '物をドラッグで動かす・押して設定';
}
function setMode(m) {
  mode = m; $('modes').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('items').hidden = m === 'ground'; $('tabs').hidden = m === 'ground'; $('colors').style.display = m === 'ground' ? 'none' : ''; $('brushes').hidden = m !== 'ground';
  $('brushes').querySelectorAll('.b').forEach((b) => b.classList.toggle('on', +b.dataset.brush === brush));
  if (m !== 'place') { placing = null; sel = null; }
  if (m === 'place') RT.forEach((r) => { r.dx = r.dy = 0; r.moving = false; });
  hintText(); renderProps();
}
function afterChange(ground) { setTimeout(renderStageBar); if (ground) rebuildGround(); $('mapW').value = S.w; $('mapH').value = S.h; $('tileColor').value = S.color; $('name').value = S.name; renderProps(); save(); }
function save() { ls.set('current', S); }
function fitZoom() { const r = $('stage').getBoundingClientRect(); zoom = Math.max(0.25, Math.min(1.5, Math.floor(Math.min((r.width - 80) / (S.w * TILE), (r.height - 80) / (S.h * TILE)) * 4) / 4)); applyZoom(); }
function applyZoom() { cv.style.width = S.w * TILE * zoom + 'px'; cv.style.height = S.h * TILE * zoom + 'px'; $('zLabel').textContent = Math.round(zoom * 100) + '%'; }

/* ---------- 操作 ---------- */
const pos = (e) => { const r = cv.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * cv.width, y = ((e.clientY - r.top) / r.height) * cv.height; return { x, y, cx: Math.floor(x / TILE), cy: Math.floor(y / TILE) }; };
function hit(p) { const list = S.objs.filter((o) => mode !== 'play' || isOpen(o)).sort((a, b) => b.y - a.y); return list.find((o) => { const b = box(o); return p.x >= b.x + 8 && p.x <= b.x + b.w - 8 && p.y >= b.y + topOf(catOf(o.id)) && p.y <= o.y + 6; }) || null; }
function paint(p) { if (p.cx < 0 || p.cy < 0 || p.cx >= S.w || p.cy >= S.h) return; if (S.tiles[p.cy][p.cx] === brush) return; S.tiles[p.cy][p.cx] = brush; rebuildGround(); }
cv.addEventListener('pointerdown', (e) => {
  const p = pos(e); cv.setPointerCapture(e.pointerId);
  if (mode === 'ground') { snapshot(); painting = true; paint(p); return; }
  if (mode === 'play') { const o = hit(p); if (o && o.role) toast({ quest: '今日のクエストが開きます', rest: '休むクエストが開きます', hero: '相棒が話しかけてきます', chest: '1日1回のごほうび！', map: '地図が開きます' }[o.role]); return; }
  if (placing) { snapshot(); const o = { uid: uid(), id: placing, x: Math.round(p.x), y: Math.round(p.y), flip: false, spd: 1, role: '' }; if (catOf(placing).kind === 'walker') o.wander = 50; S.objs.push(o); if (!e.shiftKey) { sel = o; placing = null; renderTabs(); } afterChange(); hintText(); return; }
  const o = hit(p); sel = o; renderProps();
  if (o) { snapshot(); drag = { dx: p.x - o.x, dy: p.y - o.y, moved: false }; }
});
cv.addEventListener('pointermove', (e) => {
  const p = pos(e); hover = p;
  if (mode === 'ground' && painting) paint(p);
  if (drag && sel) { sel.x = Math.round(p.x - drag.dx); sel.y = Math.round(p.y - drag.dy); drag.moved = true; }
  cv.style.cursor = mode === 'ground' ? 'crosshair' : placing ? 'copy' : hit(p) ? 'move' : 'default';
});
cv.addEventListener('pointerup', () => { if (painting) save(); if (drag) { if (!drag.moved) undo.pop(); save(); renderProps(); } painting = false; drag = null; });
cv.addEventListener('pointerleave', () => { hover = null; });
$('stage').addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('text/ise')) e.preventDefault(); });
$('stage').addEventListener('drop', (e) => { const id = e.dataTransfer.getData('text/ise'); if (!id) return; e.preventDefault(); setMode('place'); const p = pos(e); snapshot(); const o = { uid: uid(), id, x: Math.round(p.x), y: Math.round(p.y), flip: false, spd: 1, role: '' }; if (catOf(id).kind === 'walker') o.wander = 50; S.objs.push(o); sel = o; afterChange(); });
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); return doUndo(); }
  if (e.key === 'Escape') { placing = null; sel = null; renderTabs(); renderProps(); hintText(); return; }
  if (!sel) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'd') { e.preventDefault(); $('pDup').click(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); del(); return; }
  const d = e.shiftKey ? 8 : 1, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
  if (m) { e.preventDefault(); sel.x += m[0]; sel.y += m[1]; save(); renderProps(); }
});
function doUndo() { const s = undo.pop(); if (!s) return toast('これ以上は戻れません'); const keep = sel && sel.uid; S = JSON.parse(s); sel = S.objs.find((o) => o.uid === keep) || null; afterChange(true); }
$('modes').querySelectorAll('button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
$('brushes').querySelectorAll('.b').forEach((b) => (b.onclick = () => { brush = +b.dataset.brush; setMode('ground'); }));
$('tileColor').onchange = (e) => { snapshot(); S.color = +e.target.value; afterChange(true); };
const resize = () => { const w = Math.max(4, Math.min(30, +$('mapW').value | 0)), h = Math.max(4, Math.min(30, +$('mapH').value | 0)); snapshot(); S.tiles = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (S.tiles[y] && S.tiles[y][x]) || 0)); S.w = w; S.h = h; afterChange(true); applyZoom(); };
$('mapW').onchange = resize; $('mapH').onchange = resize;
$('zIn').onclick = () => { zoom = Math.min(2, zoom + 0.25); applyZoom(); }; $('zOut').onclick = () => { zoom = Math.max(0.25, zoom - 0.25); applyZoom(); };
$('stageOn').onclick = () => { stage.on = !stage.on; renderStageBar(); };
$('stageLv').oninput = (e) => { stage.lv = +e.target.value; renderStageBar(); };
$('stageBuy').onclick = () => { stage.bought = !stage.bought; renderStageBar(); };
$('gridBtn').onclick = () => { grid = !grid; $('gridBtn').classList.toggle('on', grid); };
$('undoBtn').onclick = doUndo;
$('name').onchange = (e) => { S.name = e.target.value.trim() || 'わたしの島'; save(); renderProps(); };
$('saveBtn').onclick = () => { const all = ls.get('saved', {}); all[S.name] = S; ls.set('saved', all); renderLoad(); toast(`「${S.name}」を保存しました`); };
$('loadSel').onchange = (e) => { const n = e.target.value; e.target.value = ''; const s = ls.get('saved', {})[n]; if (!s) return; snapshot(); S = JSON.parse(JSON.stringify(s)); RT.clear(); sel = null; afterChange(true); applyZoom(); toast(`「${n}」を開きました`); };
$('pngBtn').onclick = async () => {
  const keep = [mode, grid, sel]; grid = false; sel = null; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png')); [mode, grid, sel] = keep;
  try { const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; if (dl) { await dl.save({ filename: S.name + '.png', data: blob }); return; } } catch (e) { if (e && e.code === 'cancelled') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = S.name + '.png'; a.click();
};

/* ---------- Claude へ送る ---------- */
let CM = null; if (window.claude && window.claude.use) window.claude.use('comments').then((c) => (CM = c)).catch(() => {});
function encode() {
  return JSON.stringify({ name: S.name, w: S.w, h: S.h, color: S.color, tiles: S.tiles.map((r) => r.join('')), objs: S.objs.map((o) => { const x = { id: o.id, x: Math.round(o.x), y: Math.round(o.y) }; if (o.flip) x.flip = 1; if (o.role) x.role = o.role; if (o.spd != null && o.spd !== 1) x.spd = o.spd; if (o.pause != null) x.pause = o.pause; if (o.wander) x.wander = o.wander; const u = unlockOf(o); if (u === 'lv') x.lv = o.lv || 2; if (u === 'shop') { x.price = o.price || 0; if ((o.lv || 1) > 1) x.shopLv = o.lv; } return x; }) });
}
$('sendBtn').onclick = () => { $('sendNote').value = ''; $('sendStatus').textContent = ''; $('sendBox').hidden = false; };
$('sendNo').onclick = () => ($('sendBox').hidden = true);
$('sendGo').onclick = async () => {
  if (!CM) { $('sendStatus').textContent = 'ここからは送れません（claude.ai のページで開いてください）'; return; }
  const b = $('sendGo'); b.disabled = true; $('sendStatus').textContent = '送信中…';
  try {
    if ((await CM.canSendToClaude()) !== 'available') { $('sendStatus').textContent = '今は Claude が受け取れません。少ししてからもう一度'; b.disabled = false; return; }
    const note = $('sendNote').value.trim();
    await CM.sendToClaude({ anchor: await CM.anchorFor($('stage')), text: `【島づくりエディタ】${S.name}${note ? '\n→ ' + note : ''}\n${encode()}` });
    $('sendBox').hidden = true; toast('Claude に送りました');
  } catch (e) { $('sendStatus').textContent = '送れませんでした（' + ((e && e.code) || 'error') + '）'; }
  b.disabled = false;
};

/* ---------- ブラシの見本 ---------- */
function brushIcons() { ['bGrass', 'bHigh'].forEach((id, i) => { const t = $(id); t.style.backgroundImage = `url(ts/tilemap${S ? S.color : 1}.png)`; t.style.backgroundSize = `${576 / 2}px ${384 / 2}px`; t.style.backgroundPosition = i ? `-${6 * 32}px -${1 * 32}px` : '-32px -32px'; }); }
boot().then(brushIcons);
$('tileColor').addEventListener('change', brushIcons);
}
