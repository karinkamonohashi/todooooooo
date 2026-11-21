/* =========================================================
   冒険日誌 Todooo
   - データは localStorage のみに保存（サーバー不要）
   - BGM・環境音は Web Audio API でその場で合成（音源ファイル不要）
   - 神託（週・月のふりかえり）は Gemini API（キー未設定時は内蔵の文面）
   ========================================================= */
'use strict';

const STORE_KEY = 'todooo.journal.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isDesktop = () => matchMedia('(min-width: 1000px)').matches;

/* ---------------------------------------------------------
   日付（?today=YYYY-MM-DD で日付を試せる）
   --------------------------------------------------------- */
const DEBUG_TODAY = new URLSearchParams(location.search).get('today');
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const today = () => (DEBUG_TODAY && /^\d{4}-\d\d-\d\d$/.test(DEBUG_TODAY) ? DEBUG_TODAY : dayKey());
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
const addDays = (k, n) => {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
const sundayOf = (k) => addDays(k, -parseDay(k).getDay());
const monthKey = (k = today()) => k.slice(0, 7);
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const fmtDay = (k) => {
  const d = parseDay(k);
  return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`;
};
const fmtDate = (k) => {
  const d = parseDay(k);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}（${WEEKDAYS[d.getDay()]}）`;
};

/* ---------------------------------------------------------
   アイコン
   --------------------------------------------------------- */
const svg = (inner, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const ICON = {
  leaf: svg('<path class="ico-line" d="M5 19c0-9 6-14 14-14 0 8-5 14-14 14Zm0 0 7-7"/>'),
  map: svg('<path class="ico-line" d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2Z M9 4v14 M15 6v14"/>'),
  chest: svg('<path class="ico-line" d="M3 11h18v9H3Z M3 11c0-4 3-6 9-6s9 2 9 6"/><path class="ico-fill" d="M10.5 11h3v4h-3Z"/>'),
  moon: svg('<path class="ico-fill" d="M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 0 1 15 3Z"/>'),
  note: svg('<path class="ico-line" d="M9 18V6l10-2v12"/><circle class="ico-fill" cx="6.5" cy="18" r="2.5"/><circle class="ico-fill" cx="16.5" cy="16" r="2.5"/>'),
  harp: svg('<path class="ico-line" d="M6 21V4c6 0 12 5 12 13H6 M9 8v9 M12 9.5V17 M15 12v5"/>'),
  flame: svg('<path class="ico-line" d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-11 3 2 4 4 4 7 1-1 2-2 2-3 2 2 2 4 2 7 0 3-2 6-6 6Z"/>'),
  rain: svg('<path class="ico-line" d="M6 13a4 4 0 0 1 .5-8A6 6 0 0 1 18 7a3 3 0 0 1 0 6Z M8 17l-1 3 M12 17l-1 3 M16 17l-1 3"/>'),
  wind: svg('<path class="ico-line" d="M3 9h11a3 3 0 1 0-3-3 M3 14h15a3 3 0 1 1-3 3 M3 19h7"/>'),
  mug: svg('<path class="ico-line" d="M5 8h11v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z M16 10h2a2 2 0 0 1 0 5h-2 M8 4c0 1 1 1 1 2 M12 4c0 1 1 1 1 2"/>'),
  stars: svg('<path class="ico-fill" d="M9 3l1.6 4.4L15 9l-4.4 1.6L9 15l-1.6-4.4L3 9l4.4-1.6Z M17 13l.9 2.1L20 16l-2.1.9L17 19l-.9-2.1L14 16l2.1-.9Z"/>'),
  scroll: svg('<path class="ico-line" d="M7 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1Z M10 9h4 M10 12h4"/>'),
  lock: svg('<path class="ico-line" d="M7 11V8a5 5 0 0 1 10 0v3"/><path class="ico-fill" d="M5 11h14v10H5Z"/>'),
  letter: svg('<path class="ico-line" d="M3 6h18v12H3Z M3 6l9 7 9-7"/>'),
  seal: svg('<path class="ico-line" d="M4 8l8-5 8 5v11H4Z M4 8l8 6 8-6"/>'),
  crown: svg('<path class="ico-fill" d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5Z"/>'),
  gem: svg('<path class="ico-fill" d="M6 3h12l4 6-10 12L2 9Z"/><path class="ico-hi" d="M6 3h6l-3 6H2Z"/>'),
  acorn: svg('<path class="ico-fill" d="M5 10c0-3 3-5 7-5s7 2 7 5Z"/><path class="ico-line" d="M6 10c0 6 3 10 6 10s6-4 6-10 M12 2v3"/>'),
  seed: svg('<path class="ico-fill" d="M12 3c4 4 5 8 3 12-1 3-5 3-6 0-2-4-1-8 3-12Z"/>'),
  palette: svg('<path class="ico-line" d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-2 0-3 2-.5 3-.5a4 4 0 0 0 4-4C21 6.5 17 3 12 3Z"/><circle class="ico-fill" cx="7.5" cy="11" r="1.4"/><circle class="ico-fill" cx="11" cy="7" r="1.4"/><circle class="ico-fill" cx="16" cy="8" r="1.4"/>'),
  sun: svg('<circle class="ico-fill" cx="12" cy="12" r="4.5"/><path class="ico-line" d="M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9 7 7 M17 17l2.1 2.1 M4.9 19.1 7 17 M17 7l2.1-2.1"/>'),
  up: svg('<path class="ico-line" d="M12 20V5 M6 11l6-6 6 6"/>'),
  check: svg('<path class="ico-line" d="M4 12.5 9.5 18 20 6.5"/>'),
};

/* ---------------------------------------------------------
   データ定義
   --------------------------------------------------------- */
const WEIGHTS = {
  10: { label: 'かんたん', stars: '★', icon: 'leaf' },
  30: { label: 'ふつう', stars: '★★', icon: 'map' },
  50: { label: 'たいへん', stars: '★★★', icon: 'chest' },
};

const TITLES = [
  [1, '駆け出しの旅人'],
  [3, '道草の旅人'],
  [5, '木漏れ日の休息者'],
  [8, '焚き火番'],
  [12, '星読みの散歩者'],
  [16, '森の客人'],
  [20, '日常の守護者'],
  [28, '灯台守'],
  [40, '安らぎの賢者'],
];

const CATALOG = [
  { id: 'bgm_air', cat: 'bgm', icon: 'harp', name: '古き丘の調べ', desc: 'BGM｜ハープのゆったりした曲', price: 0 },
  { id: 'amb_fire', cat: 'amb', icon: 'flame', name: '焚き火', desc: '環境音｜パチパチと薪がはぜる音', price: 0 },
  { id: 'amb_rain', cat: 'amb', icon: 'rain', name: '静寂の森の雨音', desc: '環境音｜葉に落ちる雨', price: 60, frag: 3 },
  { id: 'amb_wind', cat: 'amb', icon: 'wind', name: '丘をわたる風', desc: '環境音｜遠くまで吹き抜ける風', price: 50, frag: 2 },
  { id: 'amb_tavern', cat: 'amb', icon: 'mug', name: '夜の酒場のざわめき', desc: '環境音｜話し声と杯の音', price: 80, frag: 3 },
  { id: 'bgm_dance', cat: 'bgm', icon: 'note', name: '旅立ちのケルティックダンス', desc: 'BGM｜笛が跳ねる軽快な曲', price: 100, frag: 4 },
  { id: 'bgm_night', cat: 'bgm', icon: 'stars', name: '星降る夜のハープ', desc: 'BGM｜寝る前向けの静かな曲', price: 90, frag: 4 },
  { id: 'theme_parchment', cat: 'theme', name: '古びた羊皮紙', desc: '壁紙｜はじめの色', price: 0, swatch: ['#e2d6c1', '#3e2f23', '#6e5c4f', '#c59b27'] },
  { id: 'theme_botanical', cat: 'theme', name: '朝露のボタニカル紙', desc: '壁紙｜草木のグリーン', price: 100, swatch: ['#dbe0c4', '#2f3c2b', '#56704f', '#b8902a'] },
  { id: 'theme_night', cat: 'theme', name: '夜空の羊皮紙', desc: '壁紙｜夜空の群青', price: 120, swatch: ['#1f2438', '#ece3c8', '#3d4670', '#e3c35e'] },
  { id: 'theme_gold', cat: 'theme', name: '古代の金箔紙', desc: '壁紙｜きらめく金色', price: 150, swatch: ['#e8d39a', '#3a2a14', '#7a5a24', '#d4a41c'] },
];
const item = (id) => CATALOG.find((c) => c.id === id);

const TREASURES = {
  '環境音のかけら': { icon: 'gem', desc: 'ショップで音と交換できる' },
  '金のどんぐり': { icon: 'acorn', desc: '拾ったときに +20 コイン' },
  '星の花の種': { icon: 'seed', desc: '冒険日誌のその日に花が咲く' },
};

// 日誌の飾り（記録した日数で解放）
const DECOS = [
  [3, '蔦の飾り'],
  [7, '花の飾り'],
  [15, '金の額縁'],
  [30, '星空の頁'],
  [60, '王冠の紋章'],
];

function defaultState() {
  return {
    v: 2,
    exp: 0,
    coins: 0,
    clears: 0,
    lastOpen: null,
    firstOpen: null,
    tailwind: 0, // 休息バフ（次のクエストEXP×2）の残り回数
    quests: [],
    restDates: [],
    log: [],
    owned: ['bgm_air', 'amb_fire', 'theme_parchment'],
    fragments: 0,
    treasures: [],
    flowers: [], // 星の花が咲いた日
    theme: 'theme_parchment',
    audio: { bgm: 'bgm_air', amb: ['amb_fire'], bgmVol: 0.55, ambVol: 0.45 },
    letters: {},
    chapterPending: false,
    tutorialDone: false,
    settings: { name: '旅人', geminiKey: '', model: 'gemini-2.5-flash', sfx: true },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const data = JSON.parse(raw);
    const base = defaultState();
    const s = {
      ...base,
      ...data,
      audio: { ...base.audio, ...(data.audio || {}) },
      settings: { ...base.settings, ...(data.settings || {}) },
      letters: data.letters || {},
    };
    if (!data.v || data.v < 2) {
      s.clears = (data.log || []).length;
      s.tutorialDone = false;
      s.v = 2;
    }
    return s;
  } catch (e) {
    console.warn('load failed', e);
    return defaultState();
  }
}
let state = loadState();
const save = () => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('save failed', e);
  }
};

/* ---------------------------------------------------------
   レベル & 称号（レベルは下がらない）
   --------------------------------------------------------- */
const stepFor = (lv) => 40 + 15 * (lv - 1);
function levelInfo(exp = state.exp) {
  let lv = 1;
  let floor = 0;
  while (exp >= floor + stepFor(lv)) {
    floor += stepFor(lv);
    lv++;
  }
  return { lv, into: exp - floor, need: stepFor(lv) };
}
const titleFor = (lv) => TITLES.filter(([l]) => lv >= l).pop()[1];

function gain(exp, coins) {
  const before = levelInfo().lv;
  state.exp += exp;
  state.coins += coins;
  const after = levelInfo().lv;
  if (after > before) {
    const newTitles = TITLES.filter(([l]) => l > before && l <= after).map(([, t]) => t);
    if (Math.floor(after / 5) > Math.floor(before / 5)) state.chapterPending = true;
    setTimeout(() => {
      Sound.sfx('levelup');
      $('#lvNum')?.parentElement.classList.add('pop');
      setTimeout(() => $('#lvNum')?.parentElement.classList.remove('pop'), 900);
      showModal(`
        <div class="modal-head big">LEVEL UP!</div>
        <div class="modal-icon">${ICON.up}</div>
        <h2>Lv.${before} → Lv.${after}</h2>
        <div class="reward-list">
          ${newTitles.map((t) => `<div class="reward-line"><span>新しい称号</span><b>${esc(t)}</b></div>`).join('')}
          ${state.chapterPending ? '<div class="reward-line"><span>月の神託</span><b>今月分が開けられます</b></div>' : ''}
        </div>
      `);
    }, 900);
  }
}

/* ---------------------------------------------------------
   ログインボーナス & おかえりボーナス
   --------------------------------------------------------- */
function dailyBonus() {
  const t = today();
  if (state.lastOpen === t) return;
  let rested = 0;
  if (state.lastOpen) {
    const gap = daysBetween(state.lastOpen, t);
    if (gap > 1) rested = Math.min(gap - 1, 14);
  }
  state.lastOpen = t;
  if (!state.firstOpen) state.firstOpen = t;
  const lines = [`<div class="reward-line"><span>ログインボーナス</span><b>EXP+10 / コイン+10</b></div>`];
  let exp = 10;
  if (rested) {
    exp += rested * 10;
    state.tailwind = Math.min(3, state.tailwind + 1);
    lines.push(`<div class="reward-line"><span>おかえりボーナス（${rested}日分）</span><b>EXP+${rested * 10}</b></div>`);
    lines.push(`<div class="reward-line"><span>休息バフ</span><b>次のクエスト EXP×2</b></div>`);
  }
  gain(exp, 10);
  save();
  const npc = rested
    ? pick(['おかえり。休んでいた分もちゃんと経験値になっているぞ。', 'よく戻ったな。休むのも冒険のうちだ。'])
    : pick(['今日もよく来たな、旅人よ。', '来てくれただけで十分だ。ボーナスを受け取れ。', 'さて、今日はどうする？休むのもありだぞ。']);
  showModal(`
    <div class="modal-head">${rested ? 'おかえりボーナス' : 'ログインボーナス'}</div>
    <div class="modal-icon">${ICON.sun}</div>
    <div class="reward-list">${lines.join('')}</div>
    <div class="npc">${npc}</div>
  `);
}

/* ---------------------------------------------------------
   クエスト
   --------------------------------------------------------- */
let questTab = 'once';
const isDoneToday = (q) => q.done.includes(today());
const restDoneToday = () => state.restDates.includes(today());
const activeQuests = (type) => state.quests.filter((q) => q.type === type && !isDoneToday(q) && (type === 'daily' || q.done.length === 0));
const clearedToday = () => state.quests.filter((q) => isDoneToday(q));

function addQuest(title, w, type) {
  state.quests.push({ id: uid(), title, w, type, created: today(), done: [] });
  save();
  Sound.sfx('write');
  questTab = type;
  renderQuests();
  toast(`クエスト「${title}」を追加しました`);
}

function completeQuest(id, el) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || isDoneToday(q)) return;
  const boosted = state.tailwind > 0;
  const exp = q.w * (boosted ? 2 : 1);
  if (boosted) state.tailwind--;
  const lucky = Math.random() < 0.18 ? 1 + Math.floor(Math.random() * 4) : 0;
  const coins = Math.round(q.w / 5) + lucky;
  q.done.push(today());
  state.clears++;
  state.log.push({ id: uid(), d: today(), t: q.title, w: q.w, exp, kind: 'quest' });
  const drop = rollDrop();
  gain(exp, coins);
  save();
  celebrate(el, { boosted, exp, coins, lucky, drop });
}

function completeRest(el) {
  if (restDoneToday()) return;
  state.restDates.push(today());
  state.tailwind = Math.min(3, state.tailwind + 1);
  state.clears++;
  state.log.push({ id: uid(), d: today(), t: '今日はゆっくり休む', w: 0, exp: 10, kind: 'rest' });
  gain(10, 5);
  save();
  celebrate(el, { rest: true, exp: 10, coins: 5 });
}

function deleteQuest(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  showModal(`<div class="modal-head">クエストを削除</div><p>「${esc(q.title)}」を削除しますか？<br><small class="fine">これまでの記録は冒険日誌に残ります。</small></p>`, {
    buttons: [
      { label: 'やめる' },
      {
        label: '削除する',
        onClick() {
          state.quests = state.quests.filter((x) => x.id !== id);
          save();
          renderQuests();
        },
      },
    ],
  });
}

function rollDrop() {
  if (Math.random() > 0.14) return null;
  const r = Math.random();
  let name;
  if (r < 0.55) {
    state.fragments++;
    name = '環境音のかけら';
  } else if (r < 0.82) {
    state.coins += 20;
    name = '金のどんぐり';
  } else {
    if (!state.flowers.includes(today())) state.flowers.push(today());
    name = '星の花の種';
  }
  state.treasures.push({ d: today(), name });
  return name;
}

let newGemDay = null;
function celebrate(el, r) {
  const card = el.closest('.qcard');
  if (card) card.classList.add('inked', 'is-clearing');
  burst(el, r.drop ? 34 : 22);
  Sound.sfx(r.rest ? 'rest' : 'complete');
  if (r.drop) setTimeout(() => Sound.sfx('drop'), 500);
  newGemDay = today();
  renderHeader();
  setTimeout(() => {
    renderQuests();
    if (isDesktop() || currentView === 'journal') renderJournal();
  }, 1000);
  let msg = r.rest ? '休息クエスト クリア！' : 'クエストクリア！';
  msg += `　<b>EXP+${r.exp}</b>${r.boosted ? '（×2）' : ''}　<b>コイン+${r.coins}</b>`;
  toast(msg, true);
  if (r.drop) {
    const t = TREASURES[r.drop];
    setTimeout(() => {
      showModal(`
        <div class="modal-head">レアアイテム獲得！</div>
        <div class="modal-icon">${ICON[t.icon]}</div>
        <h2>${esc(r.drop)}</h2>
        <p>${esc(t.desc)}</p>
      `);
    }, 1100);
  }
}

/* ---------------------------------------------------------
   演出：光の粒子 & トースト
   --------------------------------------------------------- */
function burst(el, n = 22) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const layer = $('#fxLayer');
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span');
    const star = Math.random() < 0.3;
    p.className = 'particle' + (star ? ' is-star' : '');
    if (star) p.textContent = '✦';
    const ang = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 100;
    p.style.left = cx + 'px';
    p.style.top = cy + 'px';
    p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(ang) * dist * 0.6 - 60 - Math.random() * 60 + 'px');
    p.style.setProperty('--s', (star ? 10 + Math.random() * 8 : 4 + Math.random() * 7) + 'px');
    p.style.setProperty('--d', 1 + Math.random() * 0.9 + 's');
    layer.appendChild(p);
    setTimeout(() => p.remove(), 2100);
  }
}

let toastTimer;
function toast(text, html = false) {
  const t = $('#toast');
  if (html) t.innerHTML = text;
  else t.textContent = text;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2600);
}

/* ---------------------------------------------------------
   モーダル（順番に表示）
   --------------------------------------------------------- */
const modalQueue = [];
let modalOpen = false;
function showModal(html, opts = {}) {
  modalQueue.push({ html, opts });
  if (!modalOpen) nextModal();
}
function nextModal() {
  const m = modalQueue.shift();
  const modal = $('#modal');
  if (!m) {
    modal.hidden = true;
    modalOpen = false;
    return;
  }
  modalOpen = true;
  $('#modalBody').innerHTML = m.html;
  const buttons = m.opts.buttons || [{ label: 'OK' }];
  const actions = $('#modalActions');
  actions.innerHTML = buttons.map((b, i) => `<button class="btn-game${b.green ? ' green' : ''}" data-mi="${i}">${esc(b.label)}</button>`).join('');
  actions.onclick = (e) => {
    const b = e.target.closest('[data-mi]');
    if (!b) return;
    const def = buttons[+b.dataset.mi];
    if (def.onClick && def.onClick($('#modalBody')) === false) return;
    nextModal();
  };
  modal.hidden = false;
  if (m.opts.onOpen) m.opts.onOpen($('#modalBody'));
}

/* ---------------------------------------------------------
   はじめての人向け：遊び方
   --------------------------------------------------------- */
const TUTORIAL = [
  ['scroll', 'クエストを受けよう', 'やりたいことを「＋クエストを追加」で登録。<br>クリアすると <b>EXP</b> と <b>コイン</b> がもらえます。<br>難しさ（★）は自分の感覚で選んでOK。'],
  ['moon', '休むのもクエスト', '「休息クエスト」は押すだけでクリア。<br>休んだあとは <b>次のクエストのEXPが2倍</b>。<br>来られなかった日も、ボーナスとして受け取れます。'],
  ['gem', '冒険日誌に宝石がたまる', 'クリアした日には、カレンダーに<b>宝石</b>が置かれます。<br>記録が増えるほど、日誌が飾りで華やかに。<br>週末には神様から<b>神託（手紙）</b>が届きます。'],
  ['note', 'ショップと音楽', 'コインで BGM・環境音・壁紙が買えます。<br>右下の <b>♪ボタン</b> で音楽をON。<br>わからなくなったら、右上の「？」で見返せます。'],
];
function showTutorial() {
  TUTORIAL.forEach(([icon, title, body], i) => {
    showModal(
      `<div class="modal-head">遊び方 ${i + 1}/${TUTORIAL.length}</div>
       <div class="modal-icon">${ICON[icon]}</div>
       <h2>${title}</h2><p>${body}</p>
       <div class="steps">${TUTORIAL.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>`,
      {
        buttons: [
          {
            label: i === TUTORIAL.length - 1 ? '冒険をはじめる' : 'つぎへ',
            green: i === TUTORIAL.length - 1,
            onClick() {
              if (i === TUTORIAL.length - 1) {
                state.tutorialDone = true;
                save();
              }
            },
          },
        ],
      },
    );
  });
}

/* ---------------------------------------------------------
   Web Audio：BGM / 環境音 / 効果音（すべて合成）
   --------------------------------------------------------- */
function noteFreq(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (12 * (+m[3] + 1) + base - 69) / 12);
}
const seq = (s) =>
  s
    .trim()
    .split(/\s+/)
    .map((t) => {
      const [n, l] = t.split(':');
      return [n === 'r' ? null : n, +l];
    });
function arps(roots, intervals, len) {
  const out = [];
  roots.forEach((r) => {
    const f0 = noteFreq(r);
    intervals.forEach((iv) => out.push([f0 * Math.pow(2, iv / 12), len]));
  });
  return out;
}

const TRACKS = {
  bgm_air: {
    bpm: 66,
    voice: 'harp',
    vol: 0.32,
    melody: seq(`D4:2 F4:1 A4:2 G4:1 F4:1 E4:1 D4:1 E4:3 D4:2 F4:1 A4:2 C5:1 B4:1 A4:1 G4:1 A4:3
      C5:2 D5:1 A4:2 G4:1 F4:1 G4:1 A4:1 E4:3 F4:2 E4:1 D4:1 C4:1 E4:1 D4:3 r:3`),
    bass: arps(['D3', 'D3', 'D3', 'C3', 'D3', 'F3', 'G3', 'A2', 'F3', 'D3', 'D3', 'C3', 'F3', 'C3', 'D3', 'D3'], [0, 7, 12], 1),
    drone: ['D2', 'A2'],
  },
  bgm_dance: {
    bpm: 250,
    voice: 'whistle',
    vol: 0.2,
    melody: seq(`A4:1 F#4:1 A4:1 D5:2 A4:1 B4:1 A4:1 F#4:1 G4:2 E4:1 F#4:1 E4:1 D4:1 E4:2 F#4:1 G4:1 A4:1 B4:1 A4:3
      A4:1 F#4:1 A4:1 D5:2 E5:1 F#5:1 E5:1 D5:1 C5:2 A4:1 B4:1 G4:1 E4:1 F#4:1 E4:1 D4:1 D4:3 r:3
      D5:2 E5:1 F#5:2 D5:1 E5:1 D5:1 B4:1 A4:3 B4:1 C5:1 D5:1 A4:2 F#4:1 G4:1 F#4:1 E4:1 D4:3
      D5:2 E5:1 F#5:1 E5:1 D5:1 C5:1 A4:1 B4:1 C5:2 A4:1 B4:1 G4:1 E4:1 F#4:1 E4:1 D4:1 D4:3 r:3`),
    bass: arps(['D3', 'G2', 'D3', 'A2', 'D3', 'C3', 'G2', 'D3', 'D3', 'A2', 'G2', 'D3', 'D3', 'C3', 'G2', 'D3'], [0, 7], 3),
    drone: ['D3'],
  },
  bgm_night: {
    bpm: 150,
    voice: 'bell',
    vol: 0.16,
    melody: seq('A5:6 G5:2 F5:8 D5:6 E5:2 C5:8 A4:6 C5:2 D5:4 F5:4 E5:12 r:4'),
    bass: arps(['D3', 'Bb2', 'F3', 'C3', 'D3', 'Bb2', 'A2', 'A2'], [0, 7, 12, 19, 24, 19, 12, 7], 1),
    drone: null,
  },
};

const Sound = (() => {
  let ctx = null;
  let master;
  let bgmBus;
  let ambBus;
  let sfxBus;
  let reverbIn;
  let bgm = null; // 現在のBGMセッション
  const amb = {}; // 有効な環境音
  const noiseCache = {};
  let playing = false;
  let media = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      const conv = ctx.createConvolver();
      conv.buffer = impulse(2.8);
      const wet = ctx.createGain();
      wet.gain.value = 0.4;
      reverbIn = ctx.createGain();
      reverbIn.connect(conv).connect(wet).connect(master);
      bgmBus = ctx.createGain();
      bgmBus.connect(master);
      bgmBus.connect(reverbIn);
      ambBus = ctx.createGain();
      ambBus.connect(master);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.55;
      sfxBus.connect(master);
      sfxBus.connect(reverbIn);
      setVolumes();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function impulse(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    return buf;
  }

  function noise(type) {
    if (noiseCache[type]) return noiseCache[type];
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else if (type === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      } else d[i] = w;
    }
    noiseCache[type] = buf;
    return buf;
  }

  function loopNoise(type, dest) {
    const src = ctx.createBufferSource();
    src.buffer = noise(type);
    src.loop = true;
    src.loopStart = Math.random() * 2;
    src.connect(dest);
    src.start(0, Math.random() * 3);
    return src;
  }

  function env(g, t, peak, attack, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  /* --- 楽器 --- */
  function harp(t, f, dur, vol, dest) {
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.003;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(f * 8, 9000), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.2, 200), t + dur);
    const g = ctx.createGain();
    const life = Math.max(dur * 1.6, 1.4);
    env(g, t, vol, 0.004, life);
    o.connect(lp);
    o2.connect(g2).connect(lp);
    lp.connect(g).connect(dest);
    o.start(t);
    o2.start(t);
    o.stop(t + life + 0.1);
    o2.stop(t + life + 0.1);
  }
  function whistle(t, f, dur, vol, dest) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.4;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.25, dur));
    vib.connect(vg).connect(o.frequency);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.08;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.setValueAtTime(vol * 0.85, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(dest);
    [o, o2, vib].forEach((x) => {
      x.start(t);
      x.stop(t + dur + 0.1);
    });
  }
  function bell(t, f, dur, vol, dest) {
    [
      [1, 1],
      [2.76, 0.3],
      [5.4, 0.12],
    ].forEach(([m, a]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * m;
      const g = ctx.createGain();
      const life = Math.max(2.5, dur) / (m > 1 ? m * 0.6 : 1);
      env(g, t, vol * a, 0.003, life);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + life + 0.1);
    });
  }
  const VOICES = { harp, whistle, bell };

  /* --- BGM シーケンサー --- */
  function startBgm(id) {
    stopBgm();
    if (!ctx) return;
    if (id && id.startsWith('local:')) return startLocal(id.slice(6));
    const def = TRACKS[id];
    if (!def) return;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5); // クロスフェード
    out.connect(bgmBus);
    const s = { def, out, mi: 0, bi: 0, mt: ctx.currentTime + 0.2, bt: ctx.currentTime + 0.2, drones: [] };
    if (def.drone) {
      def.drone.forEach((n, i) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = noteFreq(n);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 380;
        const g = ctx.createGain();
        g.gain.value = 0.022 / (i + 1);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.07 + i * 0.03;
        const lg = ctx.createGain();
        lg.gain.value = 0.009;
        lfo.connect(lg).connect(g.gain);
        o.connect(lp).connect(g).connect(out);
        o.start();
        lfo.start();
        s.drones.push(o, lfo);
      });
    }
    const unit = 60 / def.bpm;
    const tick = () => {
      const ahead = ctx.currentTime + 1.2; // 背景タブでも途切れにくい先読み
      while (s.mt < ahead) {
        const [n, l] = def.melody[s.mi];
        if (n) VOICES[def.voice](s.mt, noteFreq(n), l * unit, def.vol, out);
        s.mt += l * unit;
        s.mi = (s.mi + 1) % def.melody.length;
      }
      while (s.bt < ahead) {
        const [f, l] = def.bass[s.bi];
        harp(s.bt, f, l * unit * 1.5, def.vol * 0.5, out);
        s.bt += l * unit;
        s.bi = (s.bi + 1) % def.bass.length;
      }
    };
    tick();
    s.timer = setInterval(tick, 200);
    bgm = s;
  }
  function stopBgm() {
    stopLocal();
    if (!bgm) return;
    const s = bgm;
    bgm = null;
    clearInterval(s.timer);
    const t = ctx.currentTime;
    s.out.gain.cancelScheduledValues(t);
    s.out.gain.setValueAtTime(s.out.gain.value, t);
    s.out.gain.linearRampToValueAtTime(0.0001, t + 1.5);
    setTimeout(() => {
      s.drones.forEach((o) => o.stop());
      s.out.disconnect();
    }, 2800);
  }

  /* --- ローカル音源（端末のMP3など） --- */
  async function startLocal(localId) {
    const entry = LocalTracks.list.find((x) => x.id === localId);
    if (!entry) return;
    try {
      const file = await LocalTracks.getFile(entry);
      stopLocal();
      const el = new window.Audio();
      el.src = URL.createObjectURL(file);
      el.loop = true;
      const src = ctx.createMediaElementSource(el);
      src.connect(bgmBus);
      await el.play();
      media = { el, src };
    } catch (e) {
      console.warn(e);
      toast('音源を開けなかった。もう一度読み込んでみてね。');
    }
  }
  function stopLocal() {
    if (!media) return;
    media.el.pause();
    URL.revokeObjectURL(media.el.src);
    media.src.disconnect();
    media = null;
  }

  /* --- 環境音 --- */
  const AMB = {
    amb_fire(out) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;
      const g = ctx.createGain();
      g.gain.value = 0.7;
      const src = loopNoise('brown', lp);
      lp.connect(g).connect(out);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      hp.connect(out);
      const crack = () => {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const t = ctx.currentTime + Math.random() * 0.25;
          const s = ctx.createBufferSource();
          s.buffer = noise('white');
          const cg = ctx.createGain();
          env(cg, t, 0.12 + Math.random() * 0.4, 0.001, 0.015 + Math.random() * 0.04);
          s.connect(cg).connect(hp);
          s.start(t, Math.random() * 3, 0.08);
        }
      };
      const timer = setInterval(() => Math.random() < 0.55 && crack(), 180);
      return () => {
        clearInterval(timer);
        src.stop();
      };
    },
    amb_rain(out) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 500;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5200;
      const g = ctx.createGain();
      g.gain.value = 0.9;
      const src = loopNoise('pink', hp);
      hp.connect(lp).connect(g).connect(out);
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 220;
      const lg = ctx.createGain();
      lg.gain.value = 0.4;
      const src2 = loopNoise('brown', low);
      low.connect(lg).connect(out);
      const drip = () => {
        const t = ctx.currentTime + Math.random() * 0.1;
        const o = ctx.createOscillator();
        const f = 1800 + Math.random() * 2200;
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.5, t + 0.04);
        const dg = ctx.createGain();
        env(dg, t, 0.025 + Math.random() * 0.03, 0.001, 0.05);
        o.connect(dg).connect(out);
        o.start(t);
        o.stop(t + 0.08);
      };
      const timer = setInterval(() => Math.random() < 0.6 && drip(), 70);
      return () => {
        clearInterval(timer);
        src.stop();
        src2.stop();
      };
    },
    amb_wind(out) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 500;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.value = 0.7;
      const src = loopNoise('pink', bp);
      bp.connect(g).connect(out);
      const move = () => {
        const t = ctx.currentTime;
        bp.frequency.setTargetAtTime(280 + Math.random() * 700, t, 1.8);
        g.gain.setTargetAtTime(0.3 + Math.random() * 0.8, t, 1.5);
      };
      move();
      const timer = setInterval(move, 2600);
      return () => {
        clearInterval(timer);
        src.stop();
      };
    },
    amb_tavern(out) {
      const voices = [420, 760, 1250].map((f) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = f;
        bp.Q.value = 2.5;
        const g = ctx.createGain();
        g.gain.value = 0.5;
        bp.connect(g).connect(out);
        return { bp, g, f };
      });
      const src = loopNoise('brown', voices[0].bp);
      const src2 = loopNoise('pink', voices[1].bp);
      src2.connect(voices[2].bp);
      const babble = () => {
        const t = ctx.currentTime;
        voices.forEach((v) => {
          v.bp.frequency.setTargetAtTime(v.f * (0.8 + Math.random() * 0.45), t, 0.12);
          v.g.gain.setTargetAtTime(0.15 + Math.random() * 0.75, t, 0.1);
        });
      };
      const clink = () => {
        const t = ctx.currentTime + Math.random() * 0.5;
        bell(t, 2200 + Math.random() * 1600, 0.6, 0.03 + Math.random() * 0.03, out);
        if (Math.random() < 0.5) bell(t + 0.09, 2600 + Math.random() * 1200, 0.4, 0.02, out);
      };
      const t1 = setInterval(babble, 160);
      const t2 = setInterval(() => Math.random() < 0.18 && clink(), 1000);
      return () => {
        clearInterval(t1);
        clearInterval(t2);
        src.stop();
        src2.stop();
      };
    },
  };

  function startAmb(id) {
    if (!ctx || amb[id] || !AMB[id]) return;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
    out.connect(ambBus);
    amb[id] = { out, stop: AMB[id](out) };
  }
  function stopAmb(id) {
    const a = amb[id];
    if (!a) return;
    delete amb[id];
    const t = ctx.currentTime;
    a.out.gain.cancelScheduledValues(t);
    a.out.gain.setValueAtTime(a.out.gain.value, t);
    a.out.gain.linearRampToValueAtTime(0.0001, t + 1.5);
    setTimeout(() => {
      a.stop();
      a.out.disconnect();
    }, 1700);
  }

  function setVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    bgmBus.gain.setTargetAtTime(state.audio.bgmVol, t, 0.1);
    ambBus.gain.setTargetAtTime(state.audio.ambVol * 1.4, t, 0.1);
  }

  /* --- 効果音 --- */
  function sfx(kind) {
    if (!state.settings.sfx) return;
    if (!ensure()) return;
    const t = ctx.currentTime + 0.02;
    const N = (n) => noteFreq(n);
    switch (kind) {
      case 'complete':
        ['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => harp(t + i * 0.07, N(n), 1.2, 0.18, sfxBus));
        bell(t + 0.32, N('A6'), 2.5, 0.07, sfxBus);
        break;
      case 'rest':
        ['A4', 'D5', 'E5', 'A5'].forEach((n, i) => harp(t + i * 0.16, N(n), 1.8, 0.15, sfxBus));
        break;
      case 'drop':
        ['A5', 'C#6', 'E6', 'A6', 'C#7'].forEach((n, i) => bell(t + i * 0.06, N(n), 2, 0.05, sfxBus));
        break;
      case 'levelup':
        ['D4', 'A4', 'D5', 'F#5', 'A5', 'D6'].forEach((n, i) => harp(t + i * 0.09, N(n), 2, 0.17, sfxBus));
        bell(t + 0.6, N('D6'), 3, 0.08, sfxBus);
        break;
      case 'buy':
        bell(t, N('E6'), 1.5, 0.08, sfxBus);
        bell(t + 0.12, N('A6'), 2, 0.07, sfxBus);
        break;
      case 'write':
        harp(t, N('A5'), 0.6, 0.08, sfxBus);
        break;
      case 'letter':
        ['F#5', 'A5', 'D6'].forEach((n, i) => bell(t + i * 0.22, N(n), 3, 0.05, sfxBus));
        break;
    }
  }

  /* --- 試聴（6秒だけ） --- */
  let previewTimer;
  function preview(id) {
    ensure();
    clearTimeout(previewTimer);
    const wasPlaying = playing;
    if (TRACKS[id]) {
      startBgm(id);
      previewTimer = setTimeout(() => (wasPlaying ? startBgm(state.audio.bgm) : stopBgm()), 7000);
    } else if (AMB[id]) {
      startAmb(id);
      previewTimer = setTimeout(() => stopAmb(id), 6000);
    }
  }

  return {
    get playing() {
      return playing;
    },
    ensure,
    sfx,
    preview,
    setVolumes,
    play() {
      if (!ensure()) {
        toast('このブラウザでは音を鳴らせないみたい。');
        return;
      }
      playing = true;
      startBgm(state.audio.bgm);
      state.audio.amb.forEach(startAmb);
    },
    stop() {
      playing = false;
      stopBgm();
      Object.keys(amb).forEach(stopAmb);
    },
    switchBgm(id) {
      if (playing) id ? startBgm(id) : stopBgm();
    },
    toggleAmb(id, on) {
      if (!playing) return;
      on ? startAmb(id) : stopAmb(id);
    },
  };
})();

/* ---------------------------------------------------------
   ローカル音源インポート（File System Access API → IndexedDB に
   ファイルハンドルを保存。非対応ブラウザは <input type=file>）
   --------------------------------------------------------- */
const LocalTracks = (() => {
  const list = [];
  const DB = 'todooo-audio';
  const idb = () =>
    new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('handles', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  async function put(rec) {
    const db = await idb();
    await new Promise((res, rej) => {
      const tx = db.transaction('handles', 'readwrite');
      tx.objectStore('handles').put(rec);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }
  async function remove(id) {
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
    try {
      const db = await idb();
      db.transaction('handles', 'readwrite').objectStore('handles').delete(id);
    } catch (e) {
      /* noop */
    }
  }
  async function restore() {
    if (!('indexedDB' in window)) return;
    try {
      const db = await idb();
      const all = await new Promise((res, rej) => {
        const r = db.transaction('handles').objectStore('handles').getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      all.forEach((rec) => list.push({ id: rec.id, name: rec.name, handle: rec.handle }));
    } catch (e) {
      console.warn('idb restore failed', e);
    }
  }
  async function pick() {
    if (window.showOpenFilePicker) {
      try {
        const handles = await window.showOpenFilePicker({
          multiple: true,
          types: [{ description: '音源ファイル', accept: { 'audio/*': ['.mp3', '.m4a', '.aac', '.ogg', '.wav', '.flac'] } }],
        });
        for (const h of handles) {
          const rec = { id: uid(), name: h.name, handle: h };
          list.push(rec);
          try {
            await put(rec);
          } catch (e) {
            console.warn('handle not persisted', e);
          }
        }
        return handles.length;
      } catch (e) {
        if (e.name !== 'AbortError') console.warn(e);
        return 0;
      }
    }
    return new Promise((res) => {
      const input = $('#fileFallback');
      input.value = '';
      input.onchange = () => {
        [...input.files].forEach((f) => list.push({ id: uid(), name: f.name, file: f }));
        res(input.files.length);
      };
      input.click();
    });
  }
  async function getFile(entry) {
    if (entry.file) return entry.file;
    const h = entry.handle;
    if (h.queryPermission && (await h.queryPermission({ mode: 'read' })) !== 'granted') {
      if ((await h.requestPermission({ mode: 'read' })) !== 'granted') throw new Error('permission denied');
    }
    return h.getFile();
  }
  return { list, pick, getFile, restore, remove };
})();


/* =========================================================
   画面：ヘッダー
   ========================================================= */
function renderHeader() {
  const { lv, into, need } = levelInfo();
  $('#titleName').textContent = titleFor(lv);
  $('#lvNum').textContent = lv;
  $('#expFill').style.width = Math.round((into / need) * 100) + '%';
  $('.expbar').title = `次のレベルまで EXP ${need - into}`;
  $('#coinNum').textContent = state.coins.toLocaleString();
  $('#clearNum').textContent = state.clears.toLocaleString();
}

/* =========================================================
   画面：クエスト
   ========================================================= */
function questCard(q, done = false) {
  const w = WEIGHTS[q.w];
  const boosted = state.tailwind > 0 && !done;
  const coins = Math.round(q.w / 5);
  const reward = boosted ? `<s>EXP+${q.w}</s>EXP+${q.w * 2}` : `EXP+${q.w}`;
  return `
    <li class="qcard${done ? ' is-done' : ''}">
      <div class="qicon">${ICON[w.icon]}</div>
      <div class="qtitle">${esc(q.title)}</div>
      ${done ? '' : `<button class="qdel" data-del="${q.id}" aria-label="削除">×</button>`}
      <div>
        <div class="qsub"><span class="stars">${w.stars}</span> ${w.label}${q.type === 'daily' ? '・デイリー' : ''}</div>
        <div class="qfoot">
          <span class="reward">${reward}　コイン+${coins}</span>
          ${done ? '<span class="owned">CLEAR</span>' : `<button class="btn-game" data-done="${q.id}">クリア</button>`}
        </div>
      </div>
    </li>`;
}
function restCard(done = false) {
  return `
    <li class="qcard is-rest${done ? ' is-done' : ''}">
      <div class="qicon">${ICON.moon}</div>
      <div class="qtitle">【休息】今日はゆっくり休む</div>
      <div>
        <div class="qsub">押すだけでクリア。休むのも立派な冒険。</div>
        <div class="qfoot">
          <span class="reward">EXP+10　コイン+5　休息バフ</span>
          ${done ? '<span class="owned">CLEAR</span>' : '<button class="btn-game green" data-rest>休む</button>'}
        </div>
      </div>
    </li>`;
}

function renderQuests() {
  $('#dateBanner').textContent = fmtDate(today());
  const buff = $('#buff');
  buff.hidden = state.tailwind <= 0;
  buff.innerHTML = `休息バフ発動中：次のクエスト <b>EXP×2</b>（残り${state.tailwind}回）`;

  const counts = { once: activeQuests('once').length, daily: activeQuests('daily').length };
  $$('#questTabs .ftab').forEach((b) => {
    const t = b.dataset.qtab;
    b.classList.toggle('is-on', t === questTab);
    b.innerHTML = `${t === 'once' ? '単発' : 'デイリー'}<span class="count">${counts[t] || ''}</span>`;
  });

  const restDone = restDoneToday();
  $('#restList').innerHTML = restDone ? '' : restCard();
  const list = activeQuests(questTab);
  $('#questList').innerHTML = list.length
    ? list.map((q) => questCard(q)).join('')
    : `<li class="empty"><b>${questTab === 'once' ? '単発' : 'デイリー'}クエストがありません</b><small>下の「＋クエストを追加」から作れます</small></li>`;

  const cleared = clearedToday();
  const total = cleared.length + (restDone ? 1 : 0);
  $('#clearedBox').hidden = total === 0;
  $('#clearedCount').textContent = `（${total}）`;
  $('#clearedList').innerHTML = (restDone ? restCard(true) : '') + cleared.map((q) => questCard(q, true)).join('');
}

function openAddQuest() {
  let w = 10;
  let type = questTab;
  showModal(
    `<div class="modal-head">クエストを追加</div>
     <div class="form form-in-modal">
       <label>クエスト名<input type="text" id="newQuestName" maxlength="40" placeholder="例：洗濯物をたたむ"></label>
       <label>難しさ（自分の感覚でOK）
         <div class="pick-row" id="pickW">
           ${Object.entries(WEIGHTS).map(([k, v]) => `<button type="button" class="pick" data-w="${k}"><span class="stars">${v.stars}</span>${v.label}<small>EXP+${k}</small></button>`).join('')}
         </div>
       </label>
       <label>種類
         <div class="pick-row two" id="pickT">
           <button type="button" class="pick" data-t="once">単発<small>1回だけ</small></button>
           <button type="button" class="pick" data-t="daily">デイリー<small>毎日くりかえす</small></button>
         </div>
       </label>
     </div>`,
    {
      buttons: [
        { label: 'キャンセル' },
        {
          label: '追加する',
          green: true,
          onClick(root) {
            const input = $('#newQuestName', root);
            const title = input.value.trim();
            if (!title) {
              input.focus();
              input.placeholder = 'クエスト名を入れてください';
              return false;
            }
            addQuest(title, w, type);
          },
        },
      ],
      onOpen(root) {
        const sync = () => {
          $$('#pickW .pick', root).forEach((b) => b.classList.toggle('is-on', +b.dataset.w === w));
          $$('#pickT .pick', root).forEach((b) => b.classList.toggle('is-on', b.dataset.t === type));
        };
        sync();
        $('#pickW', root).onclick = (e) => {
          const b = e.target.closest('.pick');
          if (b) (w = +b.dataset.w), sync();
        };
        $('#pickT', root).onclick = (e) => {
          const b = e.target.closest('.pick');
          if (b) (type = b.dataset.t), sync();
        };
        const input = $('#newQuestName', root);
        input.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.isComposing) $('#modalActions [data-mi="1"]').click();
        };
        setTimeout(() => input.focus(), 50);
      },
    },
  );
}

/* =========================================================
   画面：冒険日誌（カレンダー）
   ========================================================= */
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function blobPath(seed, r) {
  const rnd = mulberry32(seed);
  const n = 7;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
    const rr = r * (0.84 + rnd() * 0.26);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.92]);
  }
  const mid = (i) => {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  };
  let d = `M${mid(n - 1)}`;
  for (let i = 0; i < n; i++) d += ` Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mid(i)}`;
  return d + 'Z';
}

const GEM_COLORS = {
  rest: ['#a9ded7', '#3f8a86', '#1d4a47'],
  10: ['#d9e9b0', '#8fae6a', '#4a6332'],
  30: ['#f3e79f', '#c4b046', '#736619'],
  50: ['#ffe190', '#dca23a', '#7f4f0e'],
};
const sparkle = (x, y, s, cls = 'twinkle', delay = 0) =>
  `<path class="${cls}" style="animation-delay:${delay}s" fill="#fff7d6" d="M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z"/>`;
const tinyFlower = (x, y, c) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos((a * Math.PI) / 180) * 2.6).toFixed(1)}" cy="${(Math.sin((a * Math.PI) / 180) * 2.6).toFixed(1)}" r="2" fill="${c}"/>`).join('')}<circle r="1.4" fill="#f5d34a"/></g>`;

let gemUid = 0;
function gemSVG(k, entries, flower) {
  const n = entries.length;
  const restOnly = entries.every((e) => e.kind === 'rest');
  const maxW = Math.max(0, ...entries.map((e) => e.w || 0));
  const c = restOnly ? GEM_COLORS.rest : GEM_COLORS[maxW] || GEM_COLORS[10];
  const seed = +k.replace(/-/g, '');
  const id = `g${seed}_${++gemUid}`;
  let out = `<defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient></defs>`;
  if (n >= 5) out += `<g class="halo"><circle r="27" fill="none" stroke="#f5d34a" stroke-width="1.4" stroke-dasharray="2 5" opacity=".8"/></g><circle r="24" fill="#f5d34a" opacity=".12"/>`;
  if (n >= 3) out += `<path fill="#6f9a6a" d="M-4 15 q-12 2-16 10 q10 1 16-10Z"/><path fill="#5d8a58" d="M4 15 q12 2 16 10 q-10 1-16-10Z"/>`;
  out += `<path d="${blobPath(seed, 18)}" fill="url(#${id})"/>`;
  out += `<ellipse cx="-6" cy="-8" rx="6" ry="3.2" fill="#fff" opacity=".35" transform="rotate(-25 -6 -8)"/>`;
  if (entries.some((e) => e.kind === 'rest')) out += `<path fill="#fff" opacity=".75" d="M3 -7a7 7 0 1 0 5 11.5A5.6 5.6 0 0 1 3 -7Z" transform="scale(.8)"/>`;
  if (n >= 2) out += sparkle(13, -14, 5);
  if (n >= 4) out += tinyFlower(-19, 6, '#e8a0b4') + tinyFlower(19, 4, '#f0e4f0') + tinyFlower(-13, -16, '#c8b0e8');
  if (n >= 5) out += sparkle(-22, -18, 3.5, 'twinkle', 0.8) + sparkle(22, 16, 3, 'twinkle', 1.5);
  if (flower) out += `<g transform="translate(16 -16)">${[0, 51, 103, 154, 206, 257, 309].map((a) => `<ellipse cx="${(Math.cos((a * Math.PI) / 180) * 3.4).toFixed(1)}" cy="${(Math.sin((a * Math.PI) / 180) * 3.4).toFixed(1)}" rx="2.4" ry="1.5" fill="#f5d34a" transform="rotate(${a} ${(Math.cos((a * Math.PI) / 180) * 3.4).toFixed(1)} ${(Math.sin((a * Math.PI) / 180) * 3.4).toFixed(1)})"/>`).join('')}<circle r="1.8" fill="#fff3c4"/></g>`;
  return svg(out, '-26 -26 52 52');
}
const restMoonSVG = () =>
  svg('<path fill="currentColor" opacity=".28" d="M3 -9a9 9 0 1 0 6 15A7.2 7.2 0 0 1 3 -9Z" transform="scale(.7)"/>', '-32 -32 64 64');

let calMonth = monthKey();
let selectedDay = today();
const logByDay = () => {
  const m = {};
  state.log.forEach((e) => (m[e.d] = m[e.d] || []).push(e));
  return m;
};
const recordedDays = () => new Set(state.log.map((e) => e.d)).size;
const decoLevel = () => DECOS.filter(([d]) => recordedDays() >= d).length;

function weekOracleState(sun) {
  const end = addDays(sun, 6);
  if (!state.firstOpen || end < state.firstOpen) return 'none';
  if (state.letters['w:' + sun]) return 'read';
  if (today() < end) return 'locked';
  return 'ready';
}
function monthOracleState(mk) {
  const [y, m] = mk.split('-').map(Number);
  const last = dayKey(new Date(y, m, 0));
  if (!state.firstOpen || last < state.firstOpen) return 'none';
  if (state.letters['m:' + mk]) return 'read';
  if (today() >= last || (mk === monthKey() && state.chapterPending)) return 'ready';
  return 'locked';
}
const sealIcon = (st) => (st === 'locked' ? ICON.lock : st === 'read' ? ICON.seal : ICON.letter);

function renderJournal() {
  const [y, m] = calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const daysIn = new Date(y, m, 0).getDate();
  const byDay = logByDay();
  const t = today();
  const lvl = decoLevel();

  const book = $('#book');
  book.className = 'book' + Array.from({ length: lvl }, (_, i) => ` deco-${i + 1}`).join('');
  $('#monthLabel').innerHTML = `<small>${y}年</small>${m}月`;
  const monthDays = Object.keys(byDay).filter((d) => d.startsWith(calMonth)).length;
  $('#bookSub').textContent = monthDays ? `この月の記録：${monthDays}日` : 'クエストをクリアすると、その日に宝石が置かれます';
  const firstMonth = state.firstOpen ? monthKey(state.firstOpen) : monthKey();
  $('#prevMonth').disabled = calMonth <= firstMonth;
  $('#nextMonth').disabled = calMonth >= monthKey();

  let html = `<div class="cal-row cal-week-head">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}<span class="wk-label">週の<br>神託</span></div>`;
  let cur = dayKey(new Date(y, m - 1, 1 - first.getDay()));
  while (true) {
    const sun = cur;
    let row = '';
    for (let i = 0; i < 7; i++) {
      const inMonth = cur.startsWith(calMonth);
      const entries = byDay[cur] || [];
      const flower = state.flowers.includes(cur);
      let gem = '';
      if (inMonth) {
        if (entries.length) gem = `<span class="gem${cur === newGemDay ? ' is-new' : ''}">${gemSVG(cur, entries, flower)}</span>`;
        else if (cur < t && state.firstOpen && cur >= state.firstOpen) gem = `<span class="gem" style="color:var(--book-sub)">${restMoonSVG()}</span>`;
        else gem = '<span class="gem"></span>';
      }
      const quests = [...new Set(entries.map((e) => (e.kind === 'rest' ? '休息' : e.t)))];
      const tags = quests.slice(0, 2).map((q) => `<span class="tag">${esc(q)}</span>`).join('') + (quests.length > 2 ? `<span class="tag more">+${quests.length - 2}</span>` : '');
      row += `<button class="day${inMonth ? '' : ' is-out'}${cur === t ? ' is-today' : ''}${cur === selectedDay && inMonth ? ' is-sel' : ''}" data-day="${cur}" ${inMonth ? '' : 'tabindex="-1" aria-hidden="true"'}>
        <span class="day-num">${parseDay(cur).getDate()}</span>${gem}<span class="day-tags">${tags}</span></button>`;
      cur = addDays(cur, 1);
    }
    const st = weekOracleState(sun);
    row += `<div class="week-oracle">${st === 'none' ? '' : `<button class="seal-btn is-${st}" data-week="${sun}" aria-label="週の神託">${sealIcon(st)}</button>`}</div>`;
    html += `<div class="cal-row">${row}</div>`;
    if (!cur.startsWith(calMonth) && cur > `${calMonth}-${pad(daysIn)}`) break;
  }
  $('#calendar').innerHTML = html;
  newGemDay = null;

  const mst = monthOracleState(calMonth);
  $('#monthOracle').innerHTML =
    mst === 'none'
      ? ''
      : `<span><b>月の神託</b>　${mst === 'locked' ? '月末に届きます' : mst === 'ready' ? '届いています！' : '受け取り済み'}</span><button class="seal-btn is-${mst}" data-month="${calMonth}" aria-label="月の神託">${sealIcon(mst)}</button>`;

  renderDayDetail();
  renderDecoBox();
  renderLegend();
}

function renderDayDetail() {
  const entries = logByDay()[selectedDay] || [];
  const t = today();
  let body;
  if (entries.length) {
    body = entries
      .map((e) => `<div class="detail-item"><span>${e.kind === 'rest' ? '☾ 休息クエスト' : `${WEIGHTS[e.w]?.stars || ''} ${esc(e.t)}`}</span><span>EXP+${e.exp}</span></div>`)
      .join('');
    if (state.flowers.includes(selectedDay)) body += `<div class="detail-item"><span>✿ 星の花が咲いた</span><span>レア</span></div>`;
  } else if (selectedDay < t) body = '<p class="note">記録なし。おやすみの日です。</p>';
  else if (selectedDay === t) body = '<p class="note">今日の記録はまだありません。クエストをクリアすると宝石が置かれます。</p>';
  else body = '<p class="note">まだ先の日です。</p>';
  $('#dayDetail').innerHTML = `<h3>${fmtDay(selectedDay)} の記録</h3>${body}`;
}

function renderDecoBox() {
  const days = recordedDays();
  const next = DECOS.find(([d]) => days < d);
  $('#decoBox').innerHTML = `
    <h3>日誌の飾り</h3>
    <p class="note">記録した日：<b>${days}日</b>${next ? `　／　次の「${next[1]}」まであと${next[0] - days}日` : '　／　すべての飾りが揃いました'}</p>
    <div class="deco-list" style="margin-top:8px">
      ${DECOS.map(([d, name]) => `<div class="deco-item ${days >= d ? 'is-on' : 'is-off'}"><i>${days >= d ? '✓' : ''}</i>${name}<small>${d}日</small></div>`).join('')}
    </div>
    <p class="fine" style="margin-top:8px">飾りは一度つくと消えません。</p>`;
}

function renderLegend() {
  const sample = (entries) => gemSVG('2000-01-0' + entries.length, entries, false);
  const q = (w) => ({ kind: 'quest', w });
  $('#legendBox').innerHTML = `
    <h3>宝石の見かた</h3>
    <div class="legend">
      <div class="legend-item">${sample([q(10)])}★ かんたん</div>
      <div class="legend-item">${sample([q(30)])}★★ ふつう</div>
      <div class="legend-item">${sample([q(50)])}★★★ たいへん</div>
      <div class="legend-item">${gemSVG('2000-01-09', [{ kind: 'rest', w: 0 }], false)}休息</div>
      <div class="legend-item" style="color:var(--ink-soft)">${restMoonSVG()}記録なしの日</div>
      <div class="legend-item">${gemSVG('2000-01-07', [q(30), q(10), q(10), q(10), q(10)], false)}たくさんクリア</div>
    </div>
    <p class="fine" style="margin-top:8px">同じ日にクリアした数が多いほど、宝石に葉っぱ・花・光の輪がつきます。</p>`;
}

function checkDecoUnlock() {
  const lvl = decoLevel();
  const seen = state.decoSeen || 0;
  if (lvl > seen) {
    state.decoSeen = lvl;
    save();
    const [, name] = DECOS[lvl - 1];
    setTimeout(() => {
      Sound.sfx('drop');
      showModal(`<div class="modal-head">日誌の飾り 解放！</div><div class="modal-icon">${ICON.crown}</div><h2>${name}</h2><p>冒険日誌に「${name}」がつきました。</p>`, {
        buttons: [
          { label: 'とじる' },
          { label: '日誌を見る', green: true, onClick: () => showView('journal') },
        ],
      });
    }, 1400);
  }
}

/* =========================================================
   神託（週・月のふりかえり）
   ========================================================= */
const ORACLE_SYSTEM = `あなたはファンタジーRPG「冒険日誌」に登場する森の神様です。プレイヤー（旅人）の記録を見て、短い手紙を書きます。
ルール：
- RPGのNPCのような、短くわかりやすい話し言葉で書く（「〜だな」「〜だぞ」「よくやった」など）。
- 詩的な比喩、大げさな表現、長い前置きは使わない。
- 達成の数で評価しない。少ない週や休息が多い週は「よく休んだな。休むのも立派な冒険だ」と労う。
- クエスト名を具体的に挙げて褒める。小さなことでも「よくやった」と言う。
- アドバイス、改善案、「もっと」「次は頑張ろう」は書かない。
- マークダウン記号は使わない。最後に「― 森の神様」と署名する。`;

function entriesBetween(from, to) {
  return state.log.filter((e) => e.d >= from && e.d <= to);
}
function summarize(entries) {
  const rest = entries.filter((e) => e.kind === 'rest').length;
  const quests = entries.filter((e) => e.kind === 'quest');
  const names = [...new Set(quests.map((e) => e.t))];
  const big = [...new Set(quests.filter((e) => e.w === 50).map((e) => e.t))];
  const days = new Set(entries.map((e) => e.d)).size;
  return { rest, quests, names, big, days };
}
function mostCommon(arr) {
  const c = {};
  arr.forEach((x) => (c[x] = (c[x] || 0) + 1));
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best : null;
}
const entriesAsText = (entries) =>
  entries.length
    ? entries.map((e) => `${fmtDay(e.d)} ${e.kind === 'rest' ? '休息クエスト' : `「${e.t}」（${WEIGHTS[e.w]?.label || ''}）`}`).join('\n')
    : '（記録なし）';

async function callGemini(prompt) {
  const { geminiKey, model } = state.settings;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: ORACLE_SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.9, maxOutputTokens: 4096 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API ${res.status}`);
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!text) throw new Error('empty response');
  return text.replace(/[*#]+/g, '');
}

function localWeekLetter(entries) {
  const name = state.settings.name || '旅人';
  const s = summarize(entries);
  const lines = [`${name}よ、今週もよく来たな。`];
  if (!entries.length) {
    lines.push('今週は静かな週だったな。休めたなら、それで十分だ。');
  } else {
    if (s.rest && s.rest >= s.quests.length) lines.push('今週はよく休んだな。休むのも立派な冒険だ。');
    else if (s.rest) lines.push(`休息も${s.rest}回とれているな。いい調子だ。`);
    if (s.names.length) lines.push(`${s.names.slice(0, 3).map((n) => `「${n}」`).join('、')}、ちゃんと見ていたぞ。よくやった。`);
    if (s.big.length) lines.push(`特に「${s.big[0]}」は大仕事だったな。見事だ。`);
  }
  lines.push(pick(['また来週も待っているぞ。', '気が向いたら、また顔を見せてくれ。']));
  lines.push('― 森の神様');
  return lines.join('\n');
}
function localMonthLetter(entries) {
  const name = state.settings.name || '旅人';
  const s = summarize(entries);
  const { lv } = levelInfo();
  const ratio = entries.length ? s.rest / entries.length : 1;
  const phase = !entries.length
    ? '静かに力をためる月'
    : ratio > 0.5
      ? 'しっかり休んで力をためた月'
      : s.big.length >= 3
        ? '大きな仕事に挑んだ月'
        : s.quests.filter((e) => e.w === 10).length > s.quests.length / 2
          ? '小さな一歩を積み重ねた月'
          : '歩くのと休むのを、うまく続けた月';
  const fav = mostCommon(s.quests.map((e) => e.t));
  const lines = [`${name}よ、今月は「${phase}」だったようだな。`];
  if (fav) lines.push(`「${fav[0]}」を${fav[1]}回もやっているな。大事にしている習慣なのだろう。いいことだ。`);
  if (s.rest) lines.push(`休息も${s.rest}回。自分を休ませられるのは、強い旅人の証だ。`);
  lines.push(`今のおまえはLv.${lv}「${titleFor(lv)}」。この記録は消えない。`);
  lines.push('― 森の神様');
  return lines.join('\n');
}

async function makeLetter(kind, from, to) {
  const entries = entriesBetween(from, to);
  const name = state.settings.name || '旅人';
  if (state.settings.geminiKey) {
    const prompt =
      kind === 'week'
        ? `旅人の名前：${name}\n期間：${fmtDay(from)}〜${fmtDay(to)}\n記録：\n${entriesAsText(entries)}\n\nこの一週間について、神様からの手紙を150〜250字で書いてください。`
        : `旅人の名前：${name}\nレベル：${levelInfo().lv}（称号「${titleFor(levelInfo().lv)}」）\n期間：${fmtDay(from)}〜${fmtDay(to)}\n記録：\n${entriesAsText(entries)}\n\nこの1か月をふりかえる手紙を200〜300字で書いてください。今月の過ごし方をひとことで表し（例：よく休んで力をためた月）、大事にしていそうな習慣や小さな楽しみを挙げてください。`;
    try {
      return { text: await callGemini(prompt), ai: true };
    } catch (e) {
      console.warn(e);
      toast('AIにつながらなかったため、通常の神託を表示します');
    }
  }
  return { text: kind === 'week' ? localWeekLetter(entries) : localMonthLetter(entries), ai: false };
}

function letterRange(key) {
  if (key.startsWith('w:')) {
    const sun = key.slice(2);
    return { kind: 'week', from: sun, to: addDays(sun, 6), title: `週の神託　${fmtDay(sun)}〜${fmtDay(addDays(sun, 6))}` };
  }
  const mk = key.slice(2);
  const [y, m] = mk.split('-').map(Number);
  return { kind: 'month', from: `${mk}-01`, to: dayKey(new Date(y, m, 0)), title: `月の神託　${y}年${m}月` };
}
function letterBody(key) {
  const r = letterRange(key);
  const s = summarize(entriesBetween(r.from, r.to));
  const L = state.letters[key];
  return `<div class="reward-list"><div class="reward-line"><span>クリア ${s.quests.length}回</span><b>休息 ${s.rest}回</b></div></div>
    <div class="letter">${esc(L.text)}</div>${L.ai ? '<p class="fine">この手紙は Gemini が書きました</p>' : ''}`;
}

let letterBusy = false;
async function openLetter(key) {
  const r = letterRange(key);
  if (state.letters[key]) {
    showModal(`<div class="modal-head">${r.title}</div><div class="modal-icon">${ICON.seal}</div>${letterBody(key)}`);
    return;
  }
  if (letterBusy) return;
  letterBusy = true;
  showModal(`<div class="modal-head">${r.title}</div><div class="modal-icon">${ICON.letter}</div><div id="letterSlot"><p class="loading">手紙をひらいています…</p></div>`, {
    buttons: [{ label: 'とじる' }],
  });
  const { text, ai } = await makeLetter(r.kind, r.from, r.to < today() ? r.to : today());
  const bonus = r.kind === 'week' ? 15 : 30;
  state.letters[key] = { text, ai, date: today() };
  if (r.kind === 'month') state.chapterPending = false;
  state.coins += bonus;
  save();
  letterBusy = false;
  Sound.sfx('letter');
  const slot = $('#letterSlot');
  if (slot) slot.innerHTML = `${letterBody(key)}<div class="reward-line"><span>神託の報酬</span><b>コイン+${bonus}</b></div>`;
  else toast(`神託が届きました　<b>コイン+${bonus}</b>`, true);
  renderHeader();
  renderJournal();
}

/* =========================================================
   画面：ショップ
   ========================================================= */
let shopTab = 'shop';
function shopCard(c) {
  const owned = state.owned.includes(c.id);
  const icon = c.swatch ? `<div class="swatch">${c.swatch.map((s) => `<span style="background:${s}"></span>`).join('')}</div>` : ICON[c.icon];
  let foot;
  if (owned) {
    if (c.cat === 'theme') foot = state.theme === c.id ? '<span class="owned">装備中</span>' : `<button class="btn-game" data-apply="${c.id}">装備する</button>`;
    else foot = `<span class="owned">所持中</span><button class="btn-mini" data-listen="${c.id}">♪ 再生</button>`;
  } else {
    foot = `${c.cat !== 'theme' ? `<button class="btn-mini" data-preview="${c.id}">試聴</button>` : ''}
      ${c.frag ? `<button class="btn-mini" data-trade="${c.id}" ${state.fragments < c.frag ? 'disabled' : ''}>かけら${c.frag}個で交換</button>` : ''}
      <span class="price">${c.price} コイン</span>
      <button class="btn-game" data-buy="${c.id}" ${state.coins < c.price ? 'disabled' : ''}>購入する</button>`;
  }
  return `<div class="qcard scard"><div class="qicon">${icon}</div><div class="qtitle">${esc(c.name)}</div><div><div class="qsub">${esc(c.desc)}</div><div class="qfoot">${foot}</div></div></div>`;
}

function renderShop() {
  $$('#shopTabs .ftab').forEach((b) => b.classList.toggle('is-on', b.dataset.stab === shopTab));
  const wallet = `<div class="wallet"><span>コイン <b>${state.coins.toLocaleString()}</b></span><span>環境音のかけら <b>${state.fragments}</b></span></div>`;
  if (shopTab === 'shop') {
    const sec = (title, list) => `<div class="shop-section"><h3>${title}</h3><div class="shop-grid">${list.map(shopCard).join('')}</div></div>`;
    $('#shopBoard').innerHTML =
      wallet +
      sec('BGM', CATALOG.filter((c) => c.cat === 'bgm')) +
      sec('環境音', CATALOG.filter((c) => c.cat === 'amb')) +
      sec('壁紙', CATALOG.filter((c) => c.cat === 'theme'));
  } else {
    const counts = {};
    state.treasures.forEach((t) => (counts[t.name] = (counts[t.name] || 0) + 1));
    counts['環境音のかけら'] = state.fragments;
    const { lv } = levelInfo();
    const items = Object.entries(TREASURES)
      .map(([name, t]) => {
        const n = counts[name] || 0;
        return `<div class="qcard scard"><div class="qicon">${ICON[t.icon]}</div><div class="qtitle">${esc(name)}</div><div><div class="qsub">${esc(t.desc)}</div><div class="qfoot"><span class="price">× ${n}</span></div></div></div>`;
      })
      .join('');
    $('#shopBoard').innerHTML = `${wallet}
      <div class="shop-section"><h3>アイテム</h3><div class="shop-grid">${items}</div><p class="fine" style="margin-top:6px">クエストをクリアすると、ときどき手に入ります。</p></div>
      <div class="shop-section"><h3>称号</h3><div class="title-list">
        ${TITLES.map(([l, t]) => (lv >= l ? `<span class="title-chip">${esc(t)}</span>` : `<span class="title-chip is-locked">？？？（Lv.${l}）</span>`)).join('')}
      </div></div>`;
  }
}

function buy(id, withFragments) {
  const c = item(id);
  if (!c || state.owned.includes(id)) return;
  if (withFragments) {
    if (state.fragments < c.frag) return;
    state.fragments -= c.frag;
  } else {
    if (state.coins < c.price) return;
    state.coins -= c.price;
  }
  state.owned.push(id);
  if (c.cat === 'theme') state.theme = id;
  save();
  applyTheme();
  Sound.sfx('buy');
  showModal(`<div class="modal-head">購入しました</div><div class="modal-icon">${c.swatch ? ICON.palette : ICON[c.icon]}</div><h2>${esc(c.name)}</h2><p>${c.cat === 'theme' ? '壁紙を変更しました。' : '右下の ♪ボタン から再生できます。'}</p>`);
  renderShop();
  renderHeader();
  if (!$('#player').hidden) renderPlayer();
}

function applyTheme() {
  document.body.dataset.theme = state.theme;
  const top = getComputedStyle(document.body).getPropertyValue('--top').trim();
  $('meta[name="theme-color"]').setAttribute('content', top || '#8f7b68');
}

/* =========================================================
   画面：設定
   ========================================================= */
function renderSettings() {
  const s = state.settings;
  $('#settingsBoard').innerHTML = `
    <form class="form" id="settingsForm">
      <label>プレイヤー名<input type="text" name="name" maxlength="20" value="${esc(s.name)}"></label>
      <label class="check"><input type="checkbox" name="sfx" ${s.sfx ? 'checked' : ''}> クリア時の効果音を鳴らす</label>
      <label>Gemini API キー（なくても遊べます）
        <input type="password" name="geminiKey" value="${esc(s.geminiKey)}" placeholder="AIza..." autocomplete="off">
        <span class="fine">入れると「神託」の手紙を AI が書きます。キーはこの端末にだけ保存され、手紙を作るときに Google へ直接送られます。</span>
      </label>
      <label>モデル名<input type="text" name="model" value="${esc(s.model)}"></label>
      <button class="btn-game green" type="submit">保存する</button>
      <hr style="border:none;border-top:2px dashed var(--panel-line);opacity:.4;width:100%">
      <div class="row-btns">
        <button type="button" class="btn-plain" id="tutorialBtn">遊び方を見る</button>
        <button type="button" class="btn-plain" id="exportBtn">データを書き出す</button>
        <button type="button" class="btn-plain" id="importDataBtn">データを読み込む</button>
        <button type="button" class="btn-plain danger" id="resetBtn">最初からやり直す</button>
      </div>
      <p class="fine">データはこのブラウザにだけ保存されています。機種変更のときは「書き出す」で保存してください。</p>
    </form>`;
}

/* =========================================================
   音楽プレイヤー
   ========================================================= */
function renderPlayer() {
  const ownedBgm = CATALOG.filter((c) => c.cat === 'bgm' && state.owned.includes(c.id));
  const ownedAmb = CATALOG.filter((c) => c.cat === 'amb' && state.owned.includes(c.id));
  const cur = state.audio.bgm;
  $('#player').innerHTML = `
    <h3>BGM・環境音 <button class="toggle-btn${Sound.playing ? ' is-on' : ''}" id="playToggle">${Sound.playing ? '♪ 再生中' : '▶ 再生'}</button></h3>
    <div class="player-group">
      <div class="player-label">BGM</div>
      <div class="track-opts">
        ${ownedBgm.map((c) => `<button class="track-opt${cur === c.id ? ' is-on' : ''}" data-bgm="${c.id}">${esc(c.name)}</button>`).join('')}
        ${LocalTracks.list.map((t) => `<button class="track-opt${cur === 'local:' + t.id ? ' is-on' : ''}" data-bgm="local:${t.id}"><span>${esc(t.name)}</span><small data-unlink="${t.id}" title="一覧から外す">✕</small></button>`).join('')}
        <button class="track-opt${!cur ? ' is-on' : ''}" data-bgm="">BGMなし</button>
      </div>
    </div>
    <div class="player-group">
      <div class="player-label">環境音（いくつでも重ねられます）</div>
      <div class="amb-opts">
        ${ownedAmb.map((c) => `<button class="track-opt${state.audio.amb.includes(c.id) ? ' is-on' : ''}" data-amb="${c.id}">${esc(c.name)}</button>`).join('')}
      </div>
    </div>
    <div class="player-group">
      <div class="player-label">音量</div>
      <div class="slider-row"><span>BGM</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.bgmVol}" id="bgmVol" aria-label="BGM音量"></div>
      <div class="slider-row"><span>環境音</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.ambVol}" id="ambVol" aria-label="環境音の音量"></div>
    </div>
    <div class="player-group">
      <button class="btn-plain" id="importBtn">＋ 自分の音楽ファイルを追加</button>
      <p class="fine">パソコンやスマホにある MP3 などを再生できます。ファイルは外部に送信されません。</p>
    </div>
    <p class="fine">BGM・環境音はショップで増やせます。</p>`;
}
const setPlayingUI = () => $('#musicFab').classList.toggle('is-playing', Sound.playing);
function togglePlayer(open) {
  const p = $('#player');
  p.hidden = open === undefined ? !p.hidden : !open;
  $('#musicFab').setAttribute('aria-expanded', String(!p.hidden));
  if (!p.hidden) renderPlayer();
}

/* =========================================================
   画面切り替え
   ========================================================= */
let currentView = 'quest';
let currentPane = 'journal';
function applyViews() {
  const d = isDesktop();
  $$('.view').forEach((v) => {
    const n = v.id.slice(5);
    v.hidden = d ? !(n === 'quest' || n === currentPane) : n !== currentView;
  });
  $$('.nav-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.view === (d ? currentPane : currentView)));
}
function showView(name) {
  currentView = name;
  if (name !== 'quest') currentPane = name;
  else if (isDesktop()) currentView = currentPane;
  applyViews();
  renderView(name);
  if (!isDesktop()) window.scrollTo({ top: 0 });
}
function renderView(name) {
  if (name === 'journal') renderJournal();
  if (name === 'shop') renderShop();
  if (name === 'settings') renderSettings();
  if (name === 'quest') renderQuests();
}
function renderAll() {
  renderHeader();
  renderQuests();
  renderView(isDesktop() ? currentPane : currentView);
}

/* =========================================================
   イベント
   ========================================================= */
function bindEvents() {
  $('#navbar').addEventListener('click', (e) => {
    const b = e.target.closest('.nav-btn');
    if (b) showView(b.dataset.view);
  });
  $('#helpBtn').addEventListener('click', showTutorial);

  // クエスト
  $('#questTabs').addEventListener('click', (e) => {
    const b = e.target.closest('.ftab');
    if (b) {
      questTab = b.dataset.qtab;
      renderQuests();
    }
  });
  $('#addQuestBtn').addEventListener('click', openAddQuest);
  $('#view-quest').addEventListener('click', (e) => {
    const done = e.target.closest('[data-done]');
    if (done) {
      done.disabled = true;
      completeQuest(done.dataset.done, done);
      checkDecoUnlock();
      return;
    }
    const rest = e.target.closest('[data-rest]');
    if (rest) {
      rest.disabled = true;
      completeRest(rest);
      checkDecoUnlock();
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) deleteQuest(del.dataset.del);
  });

  // 冒険日誌
  $('#prevMonth').addEventListener('click', () => {
    const [y, m] = calMonth.split('-').map(Number);
    calMonth = monthKey(dayKey(new Date(y, m - 2, 1)));
    renderJournal();
  });
  $('#nextMonth').addEventListener('click', () => {
    const [y, m] = calMonth.split('-').map(Number);
    calMonth = monthKey(dayKey(new Date(y, m, 1)));
    renderJournal();
  });
  $('#book').addEventListener('click', (e) => {
    const day = e.target.closest('[data-day]');
    if (day && !day.classList.contains('is-out')) {
      selectedDay = day.dataset.day;
      renderJournal();
      if (!isDesktop() || !matchMedia('(min-width: 1400px)').matches) $('#dayDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    const wk = e.target.closest('[data-week]');
    if (wk) {
      const st = weekOracleState(wk.dataset.week);
      if (st === 'locked') toast(`この週の神託は ${fmtDay(addDays(wk.dataset.week, 6))} に届きます`);
      else openLetter('w:' + wk.dataset.week);
      return;
    }
    const mo = e.target.closest('[data-month]');
    if (mo) {
      if (monthOracleState(mo.dataset.month) === 'locked') toast('月の神託は月末に届きます（Lv.5ごとにも届きます）');
      else openLetter('m:' + mo.dataset.month);
    }
  });

  // ショップ
  $('#shopTabs').addEventListener('click', (e) => {
    const b = e.target.closest('.ftab');
    if (b) {
      shopTab = b.dataset.stab;
      renderShop();
    }
  });
  $('#shopBoard').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.buy) buy(b.dataset.buy, false);
    if (b.dataset.trade) buy(b.dataset.trade, true);
    if (b.dataset.preview) {
      Sound.preview(b.dataset.preview);
      toast('試聴中（数秒で止まります）');
    }
    if (b.dataset.listen) {
      const id = b.dataset.listen;
      if (id.startsWith('bgm')) state.audio.bgm = id;
      else if (!state.audio.amb.includes(id)) state.audio.amb.push(id);
      save();
      if (!Sound.playing) Sound.play();
      else if (id.startsWith('bgm')) Sound.switchBgm(id);
      else Sound.toggleAmb(id, true);
      setPlayingUI();
      togglePlayer(true);
    }
    if (b.dataset.apply) {
      state.theme = b.dataset.apply;
      save();
      applyTheme();
      renderShop();
    }
  });

  // 設定
  $('#settingsBoard').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.settings.name = (fd.get('name') || '').trim() || '旅人';
    state.settings.geminiKey = (fd.get('geminiKey') || '').trim();
    state.settings.model = (fd.get('model') || '').trim() || 'gemini-2.5-flash';
    state.settings.sfx = fd.get('sfx') === 'on';
    save();
    toast('設定を保存しました');
  });
  $('#settingsBoard').addEventListener('click', (e) => {
    const id = e.target.closest('button')?.id;
    if (id === 'tutorialBtn') showTutorial();
    if (id === 'exportBtn') {
      const blob = new Blob([JSON.stringify({ ...state, settings: { ...state.settings, geminiKey: '' } }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `todooo-${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (id === 'importDataBtn') {
      const input = $('#backupFile');
      input.value = '';
      input.onchange = async () => {
        try {
          const data = JSON.parse(await input.files[0].text());
          if (!Array.isArray(data.log) || typeof data.exp !== 'number') throw new Error('format');
          localStorage.setItem(STORE_KEY, JSON.stringify({ ...data, settings: { ...data.settings, geminiKey: state.settings.geminiKey } }));
          location.reload();
        } catch (err) {
          toast('このファイルは読み込めませんでした');
        }
      };
      input.click();
    }
    if (id === 'resetBtn') {
      showModal('<div class="modal-head">最初からやり直す</div><p>すべての記録・コイン・購入品が消えます。<br>本当によろしいですか？</p>', {
        buttons: [
          { label: 'やめる' },
          {
            label: '消去する',
            onClick() {
              localStorage.removeItem(STORE_KEY);
              location.reload();
            },
          },
        ],
      });
    }
  });

  // 音楽プレイヤー
  $('#musicFab').addEventListener('click', () => togglePlayer());
  $('#player').addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('#playToggle')) {
      Sound.playing ? Sound.stop() : Sound.play();
      setPlayingUI();
      renderPlayer();
      return;
    }
    const unlink = t.closest('[data-unlink]');
    if (unlink) {
      e.stopPropagation();
      const id = unlink.dataset.unlink;
      if (state.audio.bgm === 'local:' + id) {
        state.audio.bgm = 'bgm_air';
        Sound.switchBgm('bgm_air');
        save();
      }
      await LocalTracks.remove(id);
      renderPlayer();
      return;
    }
    const bgmBtn = t.closest('[data-bgm]');
    if (bgmBtn) {
      state.audio.bgm = bgmBtn.dataset.bgm;
      save();
      if (!Sound.playing) Sound.play();
      else Sound.switchBgm(state.audio.bgm);
      setPlayingUI();
      renderPlayer();
      return;
    }
    const ambBtn = t.closest('[data-amb]');
    if (ambBtn) {
      const id = ambBtn.dataset.amb;
      const on = !state.audio.amb.includes(id);
      state.audio.amb = on ? [...state.audio.amb, id] : state.audio.amb.filter((x) => x !== id);
      save();
      if (!Sound.playing && on) Sound.play();
      else Sound.toggleAmb(id, on);
      setPlayingUI();
      renderPlayer();
      return;
    }
    if (t.closest('#importBtn')) {
      const n = await LocalTracks.pick();
      if (n) {
        const last = LocalTracks.list[LocalTracks.list.length - 1];
        state.audio.bgm = 'local:' + last.id;
        save();
        Sound.ensure();
        if (!Sound.playing) Sound.play();
        else Sound.switchBgm(state.audio.bgm);
        setPlayingUI();
        toast(`「${last.name}」を追加しました`);
      }
      renderPlayer();
    }
  });
  $('#player').addEventListener('input', (e) => {
    if (e.target.id === 'bgmVol') state.audio.bgmVol = +e.target.value;
    if (e.target.id === 'ambVol') state.audio.ambVol = +e.target.value;
    Sound.setVolumes();
    save();
  });
  document.addEventListener('click', (e) => {
    const p = $('#player');
    if (!p.hidden && document.contains(e.target) && !p.contains(e.target) && !e.target.closest('#musicFab')) togglePlayer(false);
  });

  // 画面幅が変わったら（PC ⇔ スマホ）表示を組み直す
  let wasDesktop = isDesktop();
  window.addEventListener('resize', () => {
    if (isDesktop() !== wasDesktop) {
      wasDesktop = isDesktop();
      if (wasDesktop && currentView === 'quest') currentView = currentPane;
      applyViews();
      renderAll();
    }
  });

  // 日付が変わったら（開きっぱなしでも）ログインボーナス
  const onWake = () => {
    if (state.lastOpen !== today()) {
      dailyBonus();
      renderAll();
    }
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && onWake());
  window.addEventListener('focus', onWake);
}

/* =========================================================
   起動
   ========================================================= */
(async function init() {
  if (state.decoSeen === undefined) state.decoSeen = decoLevel();
  applyTheme();
  bindEvents();
  applyViews();
  renderAll();
  if (!state.tutorialDone) showTutorial();
  dailyBonus();
  await LocalTracks.restore();
})();
