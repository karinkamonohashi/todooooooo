/* =========================================================
   冒険日誌 Todooo
   - データは localStorage のみに保存（サーバー不要）
   - 景色・家具はすべて SVG で描画、音は Web Audio API で合成
   - 週・月のふりかえりは Gemini API（キー未設定時は内蔵の文面）
   ========================================================= */
'use strict';

const STORE_KEY = 'todooo.journal.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------------------------------------------------------
   日付（?today=YYYY-MM-DD / ?hour=0-23 で試せる）
   --------------------------------------------------------- */
const QS = new URLSearchParams(location.search);
const DEBUG_TODAY = QS.get('today');
const DEBUG_HOUR = QS.get('hour');
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
// お試しモード（設定から開始。終わると開始前の状態に戻る）
const TEST_KEY = 'todooo.test';
let testMode = (() => {
  try {
    return JSON.parse(localStorage.getItem(TEST_KEY)) || null;
  } catch (e) {
    return null;
  }
})();
const saveTest = () => {
  try {
    localStorage.setItem(TEST_KEY, JSON.stringify(testMode));
  } catch (e) {
    /* noop */
  }
};
const realToday = () => (DEBUG_TODAY && /^\d{4}-\d\d-\d\d$/.test(DEBUG_TODAY) ? DEBUG_TODAY : dayKey());
const today = () => {
  if (!testMode || !testMode.dayOffset) return realToday();
  const d = parseDay(realToday());
  d.setDate(d.getDate() + testMode.dayOffset);
  return dayKey(d);
};
const nowHour = () => (DEBUG_HOUR !== null && DEBUG_HOUR !== '' ? +DEBUG_HOUR : new Date().getHours());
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

/* ---------------------------------------------------------
   アイコン
   --------------------------------------------------------- */
const svg = (inner, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const ICON = {
  study: svg('<path class="ico-line" d="M3 5.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1v13.5c-3-1.2-6-1-9 1-3-2-6-2.2-9-1Z M12 6.5v13.5"/>'),
  body: svg('<path class="ico-line" d="M14.5 3.5H20.5v6L9.5 20.5l-6-6Z M6 13l5 5 M3 21l2.5-2.5"/>'),
  bond: svg('<circle class="ico-line" cx="8" cy="8" r="3"/><circle class="ico-line" cx="16.5" cy="9" r="2.5"/><path class="ico-line" d="M2.5 20c0-4 2.5-6.5 5.5-6.5s5.5 2.5 5.5 6.5 M14.5 14c3 0 6 2 6 6"/>'),
  life: svg('<path class="ico-line" d="M3.5 11.5 12 4l8.5 7.5 M5.5 10v10h13V10 M10 20v-5h4v5"/>'),
  work: svg('<path class="ico-line" d="M12 3 20 6v6c0 5-4 8-8 9-4-1-8-4-8-9V6Z M12 8v8 M8.5 11.5h7"/>'),
  craft: svg('<path class="ico-line" d="M20 4C11 5 6 11 5 20 M20 4c-1 6-5 10-11 11 M9 13l3 3"/>'),
  rest: svg('<path class="ico-fill" d="M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 0 1 15 3Z"/>'),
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
  gem: svg('<path class="ico-fill" d="M6 3h12l4 6-10 12L2 9Z"/>'),
  acorn: svg('<path class="ico-fill" d="M5 10c0-3 3-5 7-5s7 2 7 5Z"/><path class="ico-line" d="M6 10c0 6 3 10 6 10s6-4 6-10 M12 2v3"/>'),
  sun: svg('<circle class="ico-fill" cx="12" cy="12" r="4.5"/><path class="ico-line" d="M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9 7 7 M17 17l2.1 2.1 M4.9 19.1 7 17 M17 7l2.1-2.1"/>'),
  up: svg('<path class="ico-line" d="M12 20V5 M6 11l6-6 6 6"/>'),
  speaker: svg('<path class="ico-fill" d="M4 9h4l5-4v14l-5-4H4Z"/><path class="ico-line" d="M16 9a4 4 0 0 1 0 6 M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: svg('<path class="ico-fill" d="M4 9h4l5-4v14l-5-4H4Z"/><path class="ico-line" d="M16.5 9.5l5 5 M21.5 9.5l-5 5"/>'),
  house: svg('<path class="ico-line" d="M3.5 11.5 12 4l8.5 7.5 M5.5 10v10h13V10 M10 20v-5h4v5"/>'),
  field: svg('<path class="ico-line" d="M2 17c4-4 7-6 10-3s6 2 10-2 M2 21h20 M16 4a3 3 0 1 0 0 .1"/>'),
  urgent: svg('<path class="ico-line" d="M12 3 2 20h20Z M12 9v5"/><circle class="ico-fill" cx="12" cy="17" r="1.2"/>'),
  repeat: svg('<path class="ico-line" d="M4 12a8 8 0 0 1 14-5l2 2 M20 4v5h-5 M20 12a8 8 0 0 1-14 5l-2-2 M4 20v-5h5"/>'),
  calendar: svg('<path class="ico-line" d="M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5"/>'),
};

/* ---------------------------------------------------------
   クエストのジャンル（カレンダーの「〇〇の日」になる）
   --------------------------------------------------------- */
const CATS = [
  { id: 'study', name: '学び', desc: '勉強・読書・調べもの', color: '#5b84c4' },
  { id: 'work', name: '務め', desc: '仕事・バイト・手続き', color: '#c39a32' },
  { id: 'life', name: '暮らし', desc: '家事・買い物・身支度', color: '#6fa05a' },
  { id: 'bond', name: '絆', desc: '人と会う・話す・連絡', color: '#d0789a' },
  { id: 'body', name: '鍛錬', desc: '運動・散歩・体を動かす', color: '#c4604f' },
  { id: 'craft', name: '創作', desc: '趣味・ものづくり・遊び', color: '#9277c0' },
  { id: 'rest', name: '休息', desc: '休む・自分をいたわる', color: '#4a9a94' },
];
const cat = (id) => CATS.find((c) => c.id === id) || CATS[2];

const QTYPES = {
  daily: { name: 'デイリー', desc: '今日やること' },
  weekly: { name: 'ウィークリー', desc: '曜日を指定' },
  urgent: { name: '緊急', desc: '今日中・報酬1.5倍' },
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

// ホームに置ける家具・飾り（少しずつ華やかに）
// pos: l=中心の横位置(%) b=下からの位置(%) t=上からの位置(%) w=幅（画面の大きさに比例）
const DECOR = [
  { id: 'f_flowers', scene: 'field', name: '野の花', desc: '足もとに小さな花が咲きます', price: 30, lv: 1, pos: { l: 22, b: 13, w: 22 } },
  { id: 'f_sign', scene: 'field', name: '道しるべの看板', desc: '行き先を示す木の看板です', price: 60, lv: 1, pos: { l: 83, b: 14, w: 11 } },
  { id: 'f_tree', scene: 'field', name: '若木', desc: 'これから育っていく若い木です', price: 100, lv: 2, pos: { l: 71, b: 29, w: 15 } },
  { id: 'f_fire', scene: 'field', name: '焚き火', desc: '小さな火がゆらゆらと燃えます', price: 150, lv: 3, pos: { l: 33, b: 17, w: 12 } },
  { id: 'f_tent', scene: 'field', name: '旅のテント', desc: '旅の途中で休むためのテントです', price: 220, lv: 4, pos: { l: 13, b: 25, w: 24 } },
  { id: 'f_sheep', scene: 'field', name: 'ひつじ', desc: 'のんびりと草を食べています', price: 300, lv: 5, pos: { l: 58, b: 35, w: 13 } },
  { id: 'f_mill', scene: 'field', name: '風車', desc: '遠くの丘で羽根が回ります', price: 420, lv: 7, pos: { l: 88, b: 43, w: 11 } },
  { id: 'f_shrine', scene: 'field', name: '光る祠', desc: 'やわらかく光る石の祠です', price: 560, lv: 10, pos: { l: 40, b: 41, w: 7 } },
  { id: 'h_lantern', scene: 'house', name: '吊りランタン', desc: '部屋をあたたかく照らします', price: 30, lv: 1, pos: { l: 40, t: 0, w: 6, z: 95 } },
  { id: 'h_rug', scene: 'house', name: '毛皮の敷物', desc: '床に敷くやわらかな毛皮です', price: 60, lv: 1, pos: { l: 50, b: 7, w: 36, z: 2 } },
  { id: 'h_desk', scene: 'house', name: '木の机と椅子', desc: '書きものができる机と椅子です', price: 100, lv: 2, pos: { l: 13, b: 17, w: 23 } },
  { id: 'h_plant', scene: 'house', name: '植木鉢', desc: '部屋に緑を添えます', price: 130, lv: 3, pos: { l: 91, b: 24, w: 8 } },
  { id: 'h_shelf', scene: 'house', name: '本棚', desc: '本を並べられる棚です', price: 190, lv: 4, pos: { l: 76, b: 35, w: 15 } },
  { id: 'h_weapon', scene: 'house', name: '剣と盾の壁飾り', desc: '壁に飾る剣と盾です', price: 260, lv: 5, pos: { l: 50, b: 56, w: 15 } },
  { id: 'h_fire', scene: 'house', name: '暖炉', desc: '石造りの暖炉です', price: 360, lv: 6, pos: { l: 28, b: 35, w: 20 } },
  { id: 'h_chest', scene: 'house', name: '宝箱', desc: '宝物をしまっておく箱です', price: 460, lv: 8, pos: { l: 66, b: 14, w: 11 } },
  { id: 'h_cat', scene: 'house', name: 'ねこ', desc: '部屋でくつろぐねこです', price: 600, lv: 10, pos: { l: 38, b: 13, w: 8 } },
];

const SOUNDS = [
  { id: 'bgm_air', cat: 'bgm', icon: 'harp', name: '古き丘の調べ', desc: 'BGM｜ハープのゆったりした曲', price: 0 },
  { id: 'amb_fire', cat: 'amb', icon: 'flame', name: '焚き火', desc: '環境音｜パチパチと薪がはぜる音', price: 0 },
  { id: 'amb_rain', cat: 'amb', icon: 'rain', name: '静寂の森の雨音', desc: '環境音｜葉に落ちる雨', price: 60, frag: 3 },
  { id: 'amb_wind', cat: 'amb', icon: 'wind', name: '丘をわたる風', desc: '環境音｜遠くまで吹き抜ける風', price: 50, frag: 2 },
  { id: 'bgm_dance', cat: 'bgm', icon: 'note', name: '旅立ちのケルティックダンス', desc: 'BGM｜笛が跳ねる軽快な曲', price: 100, frag: 4 },
  { id: 'bgm_night', cat: 'bgm', icon: 'stars', name: '星降る夜のハープ', desc: 'BGM｜寝る前向けの静かな曲', price: 90, frag: 4 },
];
const CATALOG = [...SOUNDS, ...DECOR];
const item = (id) => CATALOG.find((c) => c.id === id);

const TREASURES = {
  環境音のかけら: { icon: 'gem', desc: 'ショップで音と交換できます' },
  金のどんぐり: { icon: 'acorn', desc: '20 コインとして受け取れます' },
};

/* ---------------------------------------------------------
   状態
   --------------------------------------------------------- */
function defaultState() {
  return {
    v: 3,
    exp: 0,
    coins: 0,
    clears: 0,
    lastOpen: null,
    firstOpen: null,
    tailwind: 0, // 休息バフ（次のクエストEXP×2）の残り回数
    quests: [],
    memos: [],
    restDates: [],
    log: [],
    owned: ['bgm_air', 'amb_fire'],
    fragments: 0,
    treasures: [],
    scene: 'field',
    audio: { bgm: 'bgm_air', amb: ['amb_fire'], bgmVol: 0.55, ambVol: 0.45, sfxVol: 0.8 },
    sound: { master: true, bgm: false, amb: false, sfx: true },
    letters: {},
    chapterPending: false,
    tutorialDone: false,
    settings: { name: '旅人', geminiKey: '', model: 'gemini-2.5-flash' },
  };
}

function migrate(data) {
  const base = defaultState();
  const s = {
    ...base,
    ...data,
    audio: { ...base.audio, ...(data.audio || {}) },
    sound: { ...base.sound, ...(data.sound || {}) },
    settings: { ...base.settings, ...(data.settings || {}) },
    letters: data.letters || {},
    memos: data.memos || [],
  };
  if (!data.v || data.v < 3) {
    // 旧バージョン：記録は引き継ぎ、クエストは新しい形式に作り直す
    s.log = (data.log || []).map((e) => ({
      ...e,
      cat: e.cat || (e.kind === 'rest' ? 'rest' : 'life'),
      stars: e.stars || Math.max(1, Math.round((e.w || 10) / 10)),
    }));
    s.quests = [];
    s.owned = (data.owned || []).filter((id) => /^(bgm|amb)_/.test(id));
    if (!s.owned.includes('bgm_air')) s.owned.push('bgm_air', 'amb_fire');
    if (data.settings && data.settings.sfx === false) s.sound.sfx = false;
    s.clears = data.clears ?? s.log.length;
    s.tutorialDone = false;
    s.v = 3;
  }
  return s;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? migrate(JSON.parse(raw)) : defaultState();
  } catch (e) {
    console.warn('load failed', e);
    return defaultState();
  }
}
let state = loadState();
// 外した音（酒場）は持ち物・再生リストからも外す
state.owned = state.owned.filter((id) => id !== 'amb_tavern');
state.audio.amb = state.audio.amb.filter((id) => id !== 'amb_tavern');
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
const stepFor = (lv) => 50 + 20 * (lv - 1);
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
    const unlocked = DECOR.filter((d) => d.lv > before && d.lv <= after).map((d) => d.name);
    if (Math.floor(after / 5) > Math.floor(before / 5)) state.chapterPending = true;
    setTimeout(() => {
      // 会話の窓でお知らせ（順番が来たときに音とメダルの演出）
      say(
        [
          `レベルが ${after} に上がりました。`,
          ...newTitles.map((t) => `新しい称号『${t}』を手に入れました。`),
          unlocked.length ? `ショップに「${unlocked.join('・')}」が並びました。` : '',
          state.chapterPending ? '今月のふりかえりが届きました。冒険日誌で読めます。' : '',
        ],
        {
          label: 'レベルアップ',
          icon: 'up',
          onStart() {
            Sound.sfx('levelup');
            const m = $('.medal-ring');
            m.classList.add('pop');
            setTimeout(() => m.classList.remove('pop'), 900);
          },
        },
      );
    }, 900);
  }
}

/* ---------------------------------------------------------
   クエストのルール
   - デイリー／緊急：その日だけ。日付が変わると消える
   - デイリー（毎日）：毎日また出てくる
   - ウィークリー：1週間の予定の、決めた曜日だけ（「今週中」はその週のあいだ）
   - メモ：消えない。クエストではないのでノルマもない
   --------------------------------------------------------- */
const isDoneToday = (q) => q.done.includes(today());
function isToday(q) {
  const t = today();
  if (q.tut) return !q.done.length || q.done.includes(t);
  if (q.type === 'daily') return q.repeat || q.date === t;
  if (q.type === 'urgent') return q.date === t;
  return q.date === t || q.anyWeek === sundayOf(t);
}
const todayQuests = () => state.quests.filter(isToday);
const restDoneToday = () => state.restDates.includes(today());
function rewardFor(q, boosted = state.tailwind > 0) {
  let exp = q.stars * 10;
  if (q.type === 'urgent') exp = Math.round(exp * 1.5);
  if (boosted) exp *= 2;
  return { exp, coins: q.stars * 2 + (q.type === 'urgent' ? 2 : 0) };
}

function purgeExpired() {
  const t = today();
  const before = state.quests.length;
  state.quests = state.quests.filter((q) => {
    if (q.type === 'daily' && q.repeat) return true;
    if (q.tut && !q.done.length) return true;
    if (q.anyWeek) return addDays(q.anyWeek, 6) >= t;
    return q.date >= t;
  });
  return before - state.quests.length;
}

function addQuest(data) {
  const q = { id: uid(), done: [], created: today(), ...data };
  pinnedNew = q.id;
  state.quests.push(q);
  save();
  Sound.sfx('write');
  toast(`「${q.title}」を追加しました`);
  if (!q.tut) setTimeout(() => autoTut(2), 600);
}

function completeQuest(id, el) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || isDoneToday(q)) return;
  const boosted = state.tailwind > 0;
  const { exp, coins: base } = rewardFor(q, boosted);
  if (boosted) state.tailwind--;
  const lucky = Math.random() < 0.18 ? 1 + Math.floor(Math.random() * 4) : 0;
  const coins = base + lucky;
  q.done.push(today());
  state.clears++;
  state.log.push({ id: uid(), d: today(), t: q.title, cat: q.cat, stars: q.stars, exp, kind: q.type });
  const drop = rollDrop();
  gain(exp, coins);
  save();
  celebrate(el, { boosted, exp, coins, drop, urgent: q.type === 'urgent' });
}

function completeRest(el) {
  if (restDoneToday()) return;
  state.restDates.push(today());
  state.tailwind = Math.min(3, state.tailwind + 1);
  state.clears++;
  state.log.push({ id: uid(), d: today(), t: '今日はゆっくり休む', cat: 'rest', stars: 1, exp: 10, kind: 'rest' });
  gain(10, 5);
  save();
  celebrate(el, { rest: true, exp: 10, coins: 5 });
}

function rollDrop() {
  if (Math.random() > 0.14) return null;
  let name;
  if (Math.random() < 0.6) {
    state.fragments++;
    name = '環境音のかけら';
  } else {
    state.coins += 20;
    name = '金のどんぐり';
  }
  state.treasures.push({ d: today(), name });
  return name;
}

let newEmblemDay = null;
function celebrate(el, r) {
  const card = el.closest('.qcard');
  if (card) card.classList.add('inked');
  burst(el, r.drop ? 34 : 22);
  Sound.sfx(r.rest ? 'rest' : 'complete');
  if (r.drop) setTimeout(() => Sound.sfx('drop'), 500);
  newEmblemDay = today();
  renderHUD();
  setTimeout(() => {
    renderSheet();
    renderScroll();
  }, 700);
  toast(`完了しました　<b>EXP +${r.exp}</b>${r.boosted ? '（2倍）' : ''}・<b>コイン +${r.coins}</b>`, true);
  if (r.drop) {
    const t = TREASURES[r.drop];
    setTimeout(() => {
      say([`${r.drop}を手に入れました。`, `${t.desc}。`], { label: 'アイテム', icon: t.icon });
    }, 1100);
  }
}

/* ---------------------------------------------------------
   ログインボーナス（日付が変わったら巻物も新しく）
   --------------------------------------------------------- */
function dailyBonus() {
  const t = today();
  if (state.lastOpen === t) return;
  const firstEver = !state.lastOpen;
  let rested = 0;
  if (state.lastOpen) {
    const gap = daysBetween(state.lastOpen, t);
    if (gap > 1) rested = Math.min(gap - 1, 14);
  }
  const cleared = purgeExpired();
  state.lastOpen = t;
  if (!state.firstOpen) state.firstOpen = t;
  // 会話の窓に出す文（短く、1行ずつ）
  const lines = [];
  if (firstEver) lines.push('ようこそ。');
  else if (rested) lines.push('おかえりなさい。');
  else lines.push(pick(['今日もようこそ。', '新しい一日が始まりました。', '休むことも大切なクエストです。']));
  lines.push('ログインボーナスです。', '10 EXP と 10 コインを手に入れました。');
  let exp = 10;
  if (rested) {
    exp += rested * 10;
    state.tailwind = Math.min(3, state.tailwind + 1);
    lines.push(`休んでいた ${rested}日分として、${rested * 10} EXP を手に入れました。`);
    lines.push('次のクエストの EXP が2倍になります。');
  }
  gain(exp, 10);
  save();
  if (firstEver) lines.push('ホームの巻物をタップすると、クエストを追加できます。');
  if (cleared && !firstEver) lines.push('昨日のクエストは片づけました。');
  say(lines, { label: rested ? 'おかえりボーナス' : 'ログインボーナス', icon: 'sun' });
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
  $('.modal-card').className = 'modal-card' + (m.opts.wide ? ' wide' : '') + (m.opts.cls ? ' ' + m.opts.cls : '');
  const buttons = m.opts.buttons || [{ label: 'OK' }];
  const actions = $('#modalActions');
  actions.innerHTML = buttons.map((b, i) => `<button class="btn-game${b.cls ? ' ' + b.cls : ''}" data-mi="${i}">${esc(b.label)}</button>`).join('');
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
function confirmModal(title, body, okLabel, onOk) {
  showModal(`<div class="modal-head">${title}</div><p>${body}</p>`, {
    buttons: [{ label: 'キャンセル' }, { label: okLabel, cls: 'red', onClick: onOk }],
  });
}

/* ---------------------------------------------------------
   遊び方
   --------------------------------------------------------- */
const TUTORIAL = [
  ['scroll', 'クエストを追加する', 'ホームの<b>巻物</b>をタップして、やることを追加します。<br>紙をタップすると開きます。書き直しも、クリアもここから。<b>EXP</b> と <b>コイン</b> がもらえます。'],
  ['calendar', '3種類のクエスト', '<b>デイリー</b>：今日やること<br><b>ウィークリー</b>：曜日を決めてやること<br><b>緊急</b>：今日中にやりたいこと（報酬1.5倍）<br>日付が変わると、その日のクエストは片づきます。'],
  ['rest', '休むこともクエスト', '「休む」をタップするだけで完了です。<br>休んだあとは、次のクエストの <b>EXP が2倍</b>になります。<br>忘れたくないことは「<b>メモ</b>」に書いておけます。'],
  ['study', '冒険日誌', '完了したクエストのジャンルで、<br>カレンダーに「<b>学びの日</b>」「<b>絆の日</b>」のように記録されます。'],
  ['house', 'ショップ', 'コインで<b>家具や飾り</b>を買うと、草原や家に置かれます。<br>右上の🔊で音の設定、「？」でこの説明を見られます。'],
];
function showTutorial() {
  TUTORIAL.forEach(([icon, title, body], i) => {
    const last = i === TUTORIAL.length - 1;
    showModal(
      `<div class="modal-head">使い方 ${i + 1}/${TUTORIAL.length}</div>
       <div class="modal-icon">${ICON[icon]}</div>
       <h2>${title}</h2><p>${body}</p>
       <div class="steps">${TUTORIAL.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>`,
      {
        buttons: [
          {
            label: last ? 'はじめる' : '次へ',
            cls: last ? 'green' : '',
            onClick() {
              if (last) {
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
      setTimeout(() => preloadSfx(), 0);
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
  // 本物の音源ファイル。Web Audio で読み込むので、ループのつなぎ目に隙間ができない
  const AUDIO_FILES = {
    bgm_air: 'audio/celtic-whispers.mp3',
    bgm_dance: 'audio/achaidh-cheide.mp3',
    bgm_night: 'audio/dream-culture.mp3',
    amb_fire: 'audio/fireplace.mp3',
  };
  const bufCache = {};
  function loadBuf(url) {
    if (!bufCache[url])
      bufCache[url] = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(r.status);
          return r.arrayBuffer();
        })
        .then((b) => ctx.decodeAudioData(b))
        .catch((e) => {
          delete bufCache[url];
          throw e;
        });
    return bufCache[url];
  }
  // ファイルを鳴らし始め、止める関数を返す（読み込み前に止められても大丈夫）
  function playFile(url, out, vol) {
    let src = null;
    let stopped = false;
    loadBuf(url)
      .then((buf) => {
        if (stopped) return;
        src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = vol;
        src.connect(g).connect(out);
        src.start();
      })
      .catch((e) => console.warn('音源を読み込めませんでした', url, e));
    return () => {
      stopped = true;
      if (src) src.stop();
    };
  }

  function startBgm(id) {
    stopBgm();
    if (!ctx) return;
    if (id && id.startsWith('local:')) return startLocal(id.slice(6));
    if (AUDIO_FILES[id]) {
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, ctx.currentTime);
      out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
      out.connect(bgmBus);
      const stop = playFile(AUDIO_FILES[id], out, 0.7);
      bgm = { out, drones: [{ stop }], timer: null };
      return;
    }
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
      toast('音楽ファイルを開けませんでした。もう一度追加してください。');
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
    if (!ctx || amb[id] || (!AMB[id] && !AUDIO_FILES[id])) return;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
    out.connect(ambBus);
    amb[id] = { out, stop: AUDIO_FILES[id] ? playFile(AUDIO_FILES[id], out, 0.8) : AMB[id](out) };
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
    master.gain.setTargetAtTime(state.sound.master ? 0.9 : 0, t, 0.05);
    bgmBus.gain.setTargetAtTime(state.audio.bgmVol, t, 0.1);
    ambBus.gain.setTargetAtTime(state.audio.ambVol * 1.4, t, 0.1);
    sfxBus.gain.setTargetAtTime(0.6 * state.audio.sfxVol, t, 0.05);
  }

  /* --- 効果音 --- */
  // 効果音のファイル（あればファイルを鳴らし、なければ合成音）
  const SFX_FILES = {
    paper: ['audio/sfx-paper.mp3', 0.9],
    paperClose: ['audio/sfx-paper.mp3', 0.6],
    complete: ['audio/sfx-levelup.mp3', 0.8], // クエスト達成の音
    buy: ['audio/sfx-buy.mp3', 0.8],
    talk: ['audio/sfx-talk.mp3', 0.7],
  };
  function sfx(kind) {
    if (!state.sound.master || !state.sound.sfx) return;
    if (!ensure()) return;
    if (SFX_FILES[kind]) {
      const [url, vol] = SFX_FILES[kind];
      loadBuf(url)
        .then((buf) => {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const g = ctx.createGain();
          g.gain.value = vol;
          src.connect(g).connect(sfxBus);
          src.start();
        })
        .catch(() => {});
      return;
    }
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
      case 'stamp': {
        // はんこの「ポン」
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
        const g = ctx.createGain();
        env(g, t, 0.55, 0.004, 0.18);
        o.connect(g).connect(sfxBus);
        o.start(t);
        o.stop(t + 0.25);
        const src = ctx.createBufferSource();
        src.buffer = noise('white');
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        const ng = ctx.createGain();
        env(ng, t, 0.3, 0.002, 0.06);
        src.connect(lp).connect(ng).connect(sfxBus);
        src.start(t, Math.random() * 3, 0.1);
        break;
      }
      case 'night':
        ['A5', 'F#5', 'D5', 'A4'].forEach((n, i) => harp(t + i * 0.28, N(n), 2.2, 0.12, sfxBus));
        break;
      case 'morning':
        ['D5', 'A5', 'D6'].forEach((n, i) => bell(t + i * 0.18, N(n), 2.5, 0.06, sfxBus));
        harp(t + 0.5, N('F#6'), 2, 0.08, sfxBus);
        break;
      case 'paper':
      case 'paperClose': {
        // 紙をめくる「ペラッ」：ノイズを帯域フィルタでなぞる
        const close = kind === 'paperClose';
        [0, 0.07].forEach((off, i) => {
          const st = t + off;
          const src = ctx.createBufferSource();
          src.buffer = noise('white');
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.9;
          const f0 = close ? 5200 : 1400;
          const f1 = close ? 1500 : 5600;
          bp.frequency.setValueAtTime(f0 * (i ? 1.2 : 1), st);
          bp.frequency.exponentialRampToValueAtTime(f1, st + 0.16);
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 700;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, st);
          g.gain.linearRampToValueAtTime(i ? 0.22 : 0.5, st + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, st + (i ? 0.12 : 0.2));
          src.connect(bp).connect(hp).connect(g).connect(master);
          src.start(st, Math.random() * 3, 0.3);
        });
        break;
      }
    }
  }

  /* --- 状態に合わせて鳴らす／止める --- */
  let curBgm = null;
  function preloadSfx() {
    Object.values(SFX_FILES).forEach(([url]) => loadBuf(url).catch(() => {}));
  }
  function sync() {
    const wantAny = state.sound.master && ((state.sound.bgm && state.audio.bgm) || (state.sound.amb && state.audio.amb.length));
    if (!ctx && !wantAny) return;
    if (!ensure()) return;
    setVolumes();
    const wantBgm = state.sound.master && state.sound.bgm && state.audio.bgm ? state.audio.bgm : null;
    if (wantBgm !== curBgm) {
      curBgm = wantBgm;
      if (wantBgm) startBgm(wantBgm);
      else stopBgm();
    }
    Object.keys(AMB).forEach((id) => {
      const want = state.sound.master && state.sound.amb && state.audio.amb.includes(id) && state.owned.includes(id);
      if (want) startAmb(id);
      else stopAmb(id);
    });
  }

  /* --- 試聴（数秒だけ） --- */
  let previewTimer;
  function preview(id) {
    if (!ensure()) return;
    clearTimeout(previewTimer);
    if (TRACKS[id] || (AUDIO_FILES[id] && id.startsWith('bgm'))) {
      startBgm(id);
      curBgm = '__preview';
      previewTimer = setTimeout(() => {
        stopBgm();
        curBgm = null;
        sync();
      }, 7000);
    } else if (AMB[id] || AUDIO_FILES[id]) {
      startAmb(id);
      previewTimer = setTimeout(sync, 6000);
    }
  }

  return {
    get playing() {
      return !!curBgm || Object.keys(amb).length > 0;
    },
    ensure,
    sfx,
    preview,
    sync,
    setVolumes,
    restartBgm() {
      curBgm = null;
      sync();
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
   景色（SVG）— 時間帯で空の色が変わる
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
function timeOfDay() {
  if (testMode && testMode.time && testMode.time !== 'auto') return testMode.time;
  return 'day'; // 時間帯で変える演出は、いったん止めている
  const h = nowHour();
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}
const SKY = {
  morning: { sky: ['#7d9fd2', '#c9c6d6', '#f6d2aa'], cloud: '#fff4e6', shade: '#e8c3b0', tint: ['#ffcf9a', 0.1] },
  day: { sky: ['#2c6ab5', '#6fa9dd', '#cfe6f4'], cloud: '#ffffff', shade: '#c6d8ea', tint: null },
  evening: { sky: ['#3b4a8c', '#c9806e', '#f6c27f'], cloud: '#ffe2cc', shade: '#d49a8f', tint: ['#ff8a4a', 0.16] },
  night: { sky: ['#070d26', '#17224d', '#2e3d70'], cloud: '#56618f', shade: '#3a4470', tint: ['#08113a', 0.5] },
};

function cloud(x, y, s, c, shade, op = 1) {
  const r = mulberry32(Math.round(x * 7 + y));
  let g = '';
  const n = 6 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const cx = x + (i - n / 2) * 34 * s + r() * 20 * s;
    const cy = y - Math.sin((i / (n - 1)) * Math.PI) * 38 * s - r() * 18 * s;
    const rr = (34 + r() * 30) * s;
    g += `<circle cx="${cx.toFixed(0)}" cy="${(cy + 8 * s).toFixed(0)}" r="${rr.toFixed(0)}" fill="${shade}"/>`;
    g += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${rr.toFixed(0)}" fill="${c}"/>`;
  }
  g += `<ellipse cx="${x}" cy="${y + 22 * s}" rx="${n * 19 * s}" ry="${16 * s}" fill="${shade}"/>`;
  return `<g opacity="${op}" filter="url(#cloudSoft)">${g}</g>`;
}

function skyLayer(time, h = 1000) {
  const P = SKY[time];
  let out = `<defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[0]}"/><stop offset=".55" stop-color="${P.sky[1]}"/><stop offset="1" stop-color="${P.sky[2]}"/></linearGradient>
    <filter id="cloudSoft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <radialGradient id="sunG"><stop offset="0" stop-color="#fffbe6"/><stop offset=".25" stop-color="#fff3c0" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c0" stop-opacity="0"/></radialGradient></defs>
    <rect width="2400" height="${h}" fill="url(#skyG)"/>`;
  if (time === 'night') {
    const r = mulberry32(42);
    for (let i = 0; i < 120; i++) {
      out += `<circle class="${i % 4 === 0 ? 'twinkle-star' : ''}" style="animation-delay:${(r() * 3).toFixed(1)}s" cx="${(r() * 2400).toFixed(0)}" cy="${(r() * 500).toFixed(0)}" r="${(0.8 + r() * 1.8).toFixed(1)}" fill="#fff8dc" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
    }
    out += `<circle cx="1560" cy="170" r="120" fill="url(#sunG)" opacity=".35"/><circle cx="1560" cy="170" r="42" fill="#f4ecc8"/><circle cx="1578" cy="160" r="40" fill="${P.sky[0]}" opacity=".9"/>`;
  } else {
    const sun = { morning: [880, 430], day: [1560, 150], evening: [1380, 470] }[time];
    out += `<circle cx="${sun[0]}" cy="${sun[1]}" r="${time === 'day' ? 170 : 240}" fill="url(#sunG)"/>`;
  }
  const op = time === 'night' ? 0.35 : 1;
  out += `<g class="clouds slow">${cloud(300, 300, 1.6, P.cloud, P.shade, op)}${cloud(1900, 260, 1.3, P.cloud, P.shade, op)}</g>`;
  out += `<g class="clouds">${cloud(1050, 200, 0.8, P.cloud, P.shade, op * 0.9)}${cloud(700, 470, 1.1, P.cloud, P.shade, op)}${cloud(1650, 480, 1.2, P.cloud, P.shade, op)}${cloud(2200, 430, 0.9, P.cloud, P.shade, op)}</g>`;
  return out;
}

function fieldBG(time) {
  const P = SKY[time];
  const r = mulberry32(7);
  let flowers = '';
  const fc = ['#ffffff', '#fff1a8', '#f7b6c8', '#ffffff', '#e8d5ff'];
  for (let i = 0; i < 260; i++) {
    const y = 800 + r() * 200;
    flowers += `<circle cx="${(r() * 2400).toFixed(0)}" cy="${y.toFixed(0)}" r="${(1.6 + (y - 800) / 60 + r()).toFixed(1)}" fill="${fc[i % fc.length]}" opacity=".9"/>`;
  }
  let tufts = '';
  for (let i = 0; i < 90; i++) {
    const x = r() * 2400;
    const y = 830 + r() * 170;
    tufts += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q -6 -18 -14 -24 M${x.toFixed(0)} ${y.toFixed(0)} q 2 -20 8 -28 M${x.toFixed(0)} ${y.toFixed(0)} q 8 -14 18 -18" stroke="#4f7d30" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`;
  }
  let patches = '';
  for (let i = 0; i < 26; i++) {
    const y = 600 + r() * 150;
    patches += `<ellipse cx="${(r() * 2400).toFixed(0)}" cy="${y.toFixed(0)}" rx="${(60 + r() * 160).toFixed(0)}" ry="${(3 + r() * 6).toFixed(0)}" fill="${i % 3 ? '#6f9a45' : '#a9d0de'}" opacity="${i % 3 ? 0.45 : 0.6}"/>`;
  }
  const tint = P.tint
    ? `<defs><linearGradient id="tintG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.tint[0]}" stop-opacity="0"/><stop offset=".2" stop-color="${P.tint[0]}" stop-opacity="${P.tint[1]}"/><stop offset="1" stop-color="${P.tint[0]}" stop-opacity="${P.tint[1] * 1.15}"/></linearGradient></defs><rect y="470" width="2400" height="530" fill="url(#tintG)"/>`
    : '';
  return `<svg viewBox="0 0 2400 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    ${skyLayer(time)}
    <defs>
      <linearGradient id="plainG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d17f"/><stop offset="1" stop-color="#7fae4b"/></linearGradient>
      <linearGradient id="fgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86b652"/><stop offset="1" stop-color="#5e8f36"/></linearGradient>
    </defs>
    <path d="M0 560 L140 520 300 545 470 505 650 540 820 515 1000 548 1180 512 1380 540 1560 505 1760 538 1960 510 2150 540 2400 515 V600 H0Z" fill="#9fb6d2" opacity=".85"/>
    <path d="M0 585 C200 560 380 590 600 570 S1000 590 1250 575 1700 560 1950 582 2300 570 2400 580 V620 H0Z" fill="#88aab0"/>
    <path d="M0 590 C400 585 800 600 1200 592 S2000 585 2400 595 V1000 H0Z" fill="url(#plainG)"/>
    ${patches}
    <path d="M0 640 C150 600 300 610 420 650 L0 700Z" fill="#6c9446" opacity=".7"/>
    <path d="M1900 760 C2000 690 2100 670 2200 690 2300 700 2380 730 2400 740 V800 H1880Z" fill="#7d7a6a"/>
    <path d="M1930 760 C2010 715 2090 700 2170 712" stroke="#a7a08a" stroke-width="10" fill="none" opacity=".6"/>
    <path d="M0 800 C300 760 600 790 900 775 S1500 760 1800 790 2200 770 2400 785 V1000 H0Z" fill="url(#fgG)"/>
    <path d="M0 800 C300 760 600 790 900 775 S1500 760 1800 790 2200 770 2400 785" stroke="#a5cc6a" stroke-width="6" fill="none" opacity=".7"/>
    <ellipse cx="1200" cy="935" rx="260" ry="48" fill="#c9b386" opacity=".85"/>
    <ellipse cx="1200" cy="928" rx="200" ry="30" fill="#d8c59b" opacity=".7"/>
    ${tufts}${flowers}
    ${tint}
  </svg>`;
}

function houseBG(time) {
  const P = SKY[time];
  let logs = '';
  for (let y = 80; y < 620; y += 56) {
    logs += `<rect x="-20" y="${y}" width="2440" height="54" rx="27" fill="url(#logG)" stroke="#3f2714" stroke-width="3"/>`;
  }
  const r = mulberry32(3);
  for (let i = 0; i < 40; i++) {
    const y = 80 + Math.floor(r() * 9) * 56 + 27;
    logs += `<ellipse cx="${(r() * 2400).toFixed(0)}" cy="${y}" rx="${(8 + r() * 8).toFixed(0)}" ry="5" fill="#4f321b" opacity=".5"/>`;
  }
  let planks = '';
  for (let x0 = -3000; x0 <= 5400; x0 += 170) {
    const xa = 1200 + ((x0 - 1200) * (620 - 250)) / (1000 - 250);
    planks += `<line x1="${xa.toFixed(0)}" y1="620" x2="${x0}" y2="1000" stroke="#5a3519" stroke-width="3" opacity=".55"/>`;
  }
  for (const y of [690, 790, 910]) planks += `<line x1="0" y1="${y}" x2="2400" y2="${y}" stroke="#5a3519" stroke-width="1.5" opacity=".25"/>`;
  const dark = { morning: 0.12, day: 0, evening: 0.22, night: 0.5 }[time];
  const beam = time === 'night' ? '' : `<path d="M1330 420 L1530 420 1700 1000 1060 1000Z" fill="#fff3cf" opacity="${time === 'day' ? 0.1 : 0.07}"/>`;
  return `<svg viewBox="0 0 2400 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="logG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a40"/><stop offset=".5" stop-color="#7c5130"/><stop offset="1" stop-color="#5e3b20"/></linearGradient>
      <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a33"/><stop offset="1" stop-color="#a8723f"/></linearGradient>
      <linearGradient id="winG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[0]}"/><stop offset="1" stop-color="${P.sky[2]}"/></linearGradient>
      <radialGradient id="vig" cx="50%" cy="55%" r="70%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
    </defs>
    <rect width="2400" height="1000" fill="#5e3b20"/>
    ${logs}
    <rect x="0" y="0" width="2400" height="84" fill="#3a2414"/>
    <rect x="0" y="70" width="2400" height="22" fill="#2a190d"/>
    ${[300, 760, 1640, 2100].map((x) => `<rect x="${x}" y="0" width="70" height="92" fill="#4a2e19" stroke="#2a190d" stroke-width="3"/>`).join('')}
    <rect x="560" y="80" width="64" height="545" fill="#4f311b" stroke="#2a190d" stroke-width="3"/>
    <rect x="1776" y="80" width="64" height="545" fill="#4f311b" stroke="#2a190d" stroke-width="3"/>
    <g>
      <rect x="1310" y="150" width="240" height="270" rx="8" fill="#2f1d0f"/>
      <rect x="1328" y="168" width="204" height="234" fill="url(#winG)"/>
      <path d="M1328 360 C1380 330 1440 345 1532 330 V402 H1328Z" fill="${time === 'night' ? '#1a2a24' : '#7fae4b'}"/>
      ${time === 'night' ? '<circle cx="1490" cy="210" r="12" fill="#f4ecc8"/>' : '<circle cx="1480" cy="215" r="16" fill="#fff6d8" opacity=".9"/>'}
      <rect x="1424" y="168" width="12" height="234" fill="#2f1d0f"/>
      <rect x="1328" y="278" width="204" height="12" fill="#2f1d0f"/>
      <rect x="1296" y="410" width="268" height="22" rx="4" fill="#4a2e19"/>
    </g>
    <rect x="0" y="620" width="2400" height="380" fill="url(#floorG)"/>
    ${planks}
    <rect x="0" y="606" width="2400" height="22" fill="#3f2714"/>
    ${beam}
    <rect width="2400" height="1000" fill="url(#vig)"/>
    ${dark ? `<rect width="2400" height="1000" fill="#0a0f25" opacity="${dark}"/>` : ''}
  </svg>`;
}

/* --- 巻物（紐で結んだ紙） --- */
const SCROLL_ART = `<svg viewBox="0 0 220 120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="scG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf1d6"/><stop offset=".5" stop-color="#ead5a3"/><stop offset="1" stop-color="#b8975d"/></linearGradient>
    <linearGradient id="scE" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9ab72"/><stop offset="1" stop-color="#f3e4bd"/></linearGradient>
  </defs>
  <ellipse cx="110" cy="104" rx="88" ry="10" fill="#000" opacity=".22"/>
  <g transform="rotate(-7 110 60)">
    <rect x="26" y="34" width="168" height="54" rx="10" fill="url(#scG)" stroke="#7a5a30" stroke-width="2.5"/>
    <path d="M40 46 h120 M44 58 h100 M40 70 h110" stroke="#b8975d" stroke-width="1.5" opacity=".45"/>
    <ellipse cx="194" cy="61" rx="11" ry="27" fill="url(#scE)" stroke="#7a5a30" stroke-width="2.5"/>
    <path d="M194 61 m-3 0 a3 6 0 1 1 6 0 a6 12 0 1 1 -12 0 a8 18 0 1 1 16 0" fill="none" stroke="#9a7a48" stroke-width="1.8"/>
    <ellipse cx="26" cy="61" rx="11" ry="27" fill="#d9bf86" stroke="#7a5a30" stroke-width="2.5"/>
    <rect x="102" y="31" width="9" height="60" rx="3" fill="#8f3a24" stroke="#5e2414" stroke-width="1.5"/>
    <path d="M106 36 c-18 -16 -34 -10 -26 2 c6 8 18 2 26 -2Z" fill="#a8452c" stroke="#5e2414" stroke-width="1.5"/>
    <path d="M107 36 c18 -16 34 -10 26 2 c-6 8 -18 2 -26 -2Z" fill="#a8452c" stroke="#5e2414" stroke-width="1.5"/>
    <path d="M104 38 c-6 14 -14 22 -20 30 M109 38 c4 14 10 24 18 30" stroke="#8f3a24" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="106.5" cy="37" r="5" fill="#c9563c" stroke="#5e2414" stroke-width="1.5"/>
  </g>
</svg>`;

/* --- 家具・飾り --- */
const ART = {
  f_flowers: () => {
    const r = mulberry32(11);
    let g = '';
    const cols = ['#f4f0ff', '#ffd25a', '#f39ab4', '#ffffff', '#c9a6ff', '#ff8a6a'];
    for (let i = 0; i < 26; i++) {
      const x = 10 + r() * 180;
      const y = 40 + r() * 34;
      g += `<path d="M${x.toFixed(0)} ${(y + 10).toFixed(0)} q ${(r() * 6 - 3).toFixed(0)} -8 0 -${(10 + r() * 6).toFixed(0)}" stroke="#4f7d30" stroke-width="1.6" fill="none"/>`;
      const c = cols[i % cols.length];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        g += `<circle cx="${(x + Math.cos(a) * 3).toFixed(1)}" cy="${(y - 6 + Math.sin(a) * 3).toFixed(1)}" r="2.6" fill="${c}"/>`;
      }
      g += `<circle cx="${x.toFixed(1)}" cy="${(y - 6).toFixed(1)}" r="1.8" fill="#f2b522"/>`;
    }
    return svg(`<ellipse cx="100" cy="74" rx="96" ry="10" fill="#4f7d30" opacity=".5"/>${g}`, '0 0 200 80');
  },
  f_sign: () =>
    svg(`<ellipse cx="30" cy="106" rx="18" ry="4" fill="#000" opacity=".2"/>
      <rect x="25" y="10" width="10" height="96" rx="2" fill="#6b4426" stroke="#3f2714" stroke-width="2"/>
      <path d="M8 22 h40 l10 10 -10 10 h-40Z" fill="#a8743f" stroke="#3f2714" stroke-width="2.5"/>
      <path d="M52 50 h-40 l-10 10 10 10 h40Z" fill="#9a6838" stroke="#3f2714" stroke-width="2.5"/>
      <path d="M14 32 h26 M18 60 h26" stroke="#5a3519" stroke-width="2" opacity=".6"/>`, '0 0 60 110'),
  f_tree: () =>
    svg(`<ellipse cx="50" cy="146" rx="34" ry="5" fill="#000" opacity=".2"/>
      <path d="M45 146 C46 120 44 100 48 80 L54 80 C56 100 55 122 57 146Z" fill="#6b4426"/>
      <circle cx="50" cy="62" r="34" fill="#4e7f35"/><circle cx="30" cy="78" r="22" fill="#5a8f3c"/><circle cx="72" cy="76" r="24" fill="#5a8f3c"/>
      <circle cx="44" cy="44" r="22" fill="#6aa346"/><circle cx="64" cy="52" r="18" fill="#76b04f"/><circle cx="40" cy="40" r="8" fill="#8cc35e" opacity=".8"/>`, '0 0 100 150'),
  f_fire: () =>
    svg(`<defs><radialGradient id="fireGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient></defs>
      <circle class="anim-glow" cx="40" cy="52" r="46" fill="url(#fireGlow)"/>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<ellipse cx="${12 + i * 9.3}" cy="${70 - Math.sin((i / 6) * Math.PI) * 4}" rx="6" ry="4.5" fill="#8c8678" stroke="#4f4b40" stroke-width="1.5"/>`).join('')}
      <rect x="16" y="58" width="48" height="8" rx="4" fill="#6b4426" transform="rotate(14 40 62)"/>
      <rect x="16" y="58" width="48" height="8" rx="4" fill="#5a3519" transform="rotate(-14 40 62)"/>
      <path class="anim-flame" d="M40 14 C50 30 58 40 54 54 C51 62 29 62 26 54 C22 42 34 34 40 14Z" fill="#ff8a2a"/>
      <path class="anim-flame" style="animation-delay:-.4s" d="M40 30 C46 40 50 46 48 54 C46 59 34 59 32 54 C30 46 36 40 40 30Z" fill="#ffd25a"/>`, '0 0 80 80'),
  f_tent: () =>
    svg(`<ellipse cx="100" cy="134" rx="94" ry="7" fill="#000" opacity=".2"/>
      <path d="M100 18 L190 132 H10Z" fill="#e8d5a6" stroke="#6b5030" stroke-width="3" stroke-linejoin="round"/>
      <path d="M100 18 L190 132 H130Z" fill="#cdb47f"/>
      <path d="M100 40 L126 132 H74Z" fill="#3a2a1c"/>
      <path d="M100 40 L118 132 H100Z" fill="#c9ab72"/>
      <path d="M100 18 V6" stroke="#6b4426" stroke-width="4"/>
      <path d="M100 6 L124 12 100 18Z" fill="#b8452f"/>
      <path d="M10 132 L-4 140 M190 132 L204 140" stroke="#6b5030" stroke-width="2"/>`, '0 0 200 142'),
  f_sheep: () => {
    const sheep = (x, y, s, flip, cls) => `<g class="${cls}" transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">
      <rect x="-14" y="6" width="4" height="12" fill="#3a2f28"/><rect x="8" y="6" width="4" height="12" fill="#3a2f28"/>
      <circle cx="-10" cy="0" r="10" fill="#f6f2e8"/><circle cx="2" cy="-4" r="12" fill="#ffffff"/><circle cx="12" cy="1" r="9" fill="#f6f2e8"/><circle cx="-2" cy="6" r="9" fill="#efe9dc"/>
      <ellipse cx="24" cy="-4" rx="7" ry="9" fill="#3a2f28"/><ellipse cx="20" cy="-11" rx="4" ry="2" fill="#3a2f28" transform="rotate(-30 20 -11)"/>
      <circle cx="26" cy="-6" r="1.3" fill="#fff"/></g>`;
    return svg(`<ellipse cx="44" cy="58" rx="34" ry="4" fill="#000" opacity=".15"/><ellipse cx="104" cy="62" rx="26" ry="3" fill="#000" opacity=".15"/>
      ${sheep(44, 40, 1.1, false, 'anim-bob')}${sheep(104, 48, 0.85, true, '')}`, '0 0 140 70');
  },
  f_mill: () =>
    svg(`<path d="M28 140 L34 56 H46 L52 140Z" fill="#efe6d4" stroke="#6b5a48" stroke-width="2"/>
      <path d="M26 58 L40 34 L54 58Z" fill="#a8452c" stroke="#5e2414" stroke-width="2"/>
      <rect x="36" y="110" width="8" height="18" rx="4" fill="#5a3519"/>
      <g class="anim-spin"><g transform="translate(40 46)">
        ${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><rect x="-2" y="-40" width="4" height="40" fill="#6b4426"/><rect x="2" y="-38" width="10" height="30" fill="#f4ead2" stroke="#6b4426" stroke-width="1.5"/></g>`).join('')}
        <circle r="4" fill="#3f2714"/></g></g>`, '0 0 80 142'),
  f_shrine: () =>
    svg(`<defs><radialGradient id="orbG"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffd24a" stop-opacity="0"/></radialGradient></defs>
      <rect x="10" y="60" width="40" height="18" rx="2" fill="#8c8678" stroke="#4f4b40" stroke-width="2"/>
      <rect x="16" y="30" width="28" height="32" fill="#a49e8e" stroke="#4f4b40" stroke-width="2"/>
      <path d="M8 32 L30 14 52 32Z" fill="#6f6a5c" stroke="#4f4b40" stroke-width="2"/>
      <circle class="anim-glow" cx="30" cy="44" r="18" fill="url(#orbG)"/><circle cx="30" cy="44" r="5" fill="#fff6c8"/>`, '0 0 60 80'),

  h_lantern: () =>
    svg(`<defs><radialGradient id="lanG"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb04a" stop-opacity="0"/></radialGradient></defs>
      <circle class="anim-glow" cx="30" cy="250" r="150" fill="url(#lanG)"/>
      <path d="M30 0 V214" stroke="#2a1d10" stroke-width="3" stroke-dasharray="6 3"/>
      <g class="anim-sway">
        <path d="M18 216 h24 l-4 -6 h-16Z" fill="#3a2a1c"/>
        <path d="M16 222 h28 l4 40 h-36Z" fill="#ffd27a" stroke="#3a2a1c" stroke-width="3"/>
        <path d="M24 222 v40 M36 222 v40" stroke="#3a2a1c" stroke-width="2"/>
        <path d="M10 262 h40 l-6 10 h-28Z" fill="#3a2a1c"/>
        <circle cx="30" cy="244" r="6" fill="#fffbe0"/>
      </g>`, '0 0 60 280'),
  h_rug: () =>
    svg(`<path d="M30 46 C10 30 30 8 80 10 C120 0 180 4 220 10 C270 8 292 30 272 48 C290 66 260 86 210 84 C170 92 120 90 80 84 C30 88 6 66 30 46Z" fill="#6b4a32"/>
      <path d="M50 46 C40 32 60 20 100 22 C140 16 180 18 210 22 C250 22 262 34 252 46 C262 60 240 72 200 70 C160 76 120 76 90 70 C56 72 40 60 50 46Z" fill="#8a6446"/>
      <path d="M90 46 C100 38 200 36 214 46 C200 56 100 56 90 46Z" fill="#a37d5c" opacity=".7"/>`, '0 0 300 94'),
  h_desk: () =>
    svg(`<ellipse cx="110" cy="166" rx="100" ry="6" fill="#000" opacity=".25"/>
      <rect x="150" y="70" width="8" height="96" fill="#5a3519"/>
      <path d="M142 78 h46 v12 h-46Z" fill="#7c5130"/><rect x="146" y="20" width="38" height="58" rx="4" fill="#8a5a34" stroke="#3f2714" stroke-width="2"/>
      <rect x="180" y="90" width="7" height="76" fill="#5a3519"/><rect x="144" y="90" width="7" height="76" fill="#4a2e19"/>
      <path d="M10 80 L150 80 140 96 H0Z" fill="#9a6a40" stroke="#3f2714" stroke-width="2.5"/>
      <rect x="0" y="96" width="140" height="10" fill="#6b4426" stroke="#3f2714" stroke-width="2"/>
      <rect x="8" y="106" width="9" height="60" fill="#5a3519"/><rect x="122" y="106" width="9" height="60" fill="#5a3519"/>
      <path d="M30 78 l30 -6 6 8 -30 6Z" fill="#f4ead2" stroke="#7a6553" stroke-width="1.5"/>
      <path d="M28 76 l34 -6" stroke="#8f3a24" stroke-width="2"/>
      <rect x="96" y="58" width="8" height="18" fill="#f6eedd" stroke="#7a6553"/><ellipse cx="100" cy="78" rx="10" ry="3" fill="#b88a3c"/>
      <path class="anim-flame" d="M100 46 c4 5 4 10 0 12 c-4 -2 -4 -7 0 -12Z" fill="#ffc24a"/>`, '0 0 220 170'),
  h_plant: () =>
    svg(`<path d="M30 60 C10 40 6 20 14 6 C22 22 26 40 30 60Z" fill="#5a8f3c"/><path d="M30 60 C48 36 56 22 52 8 C40 24 34 40 30 60Z" fill="#6aa346"/>
      <path d="M30 62 C20 50 4 46 0 40 C14 38 26 48 30 62Z" fill="#4e7f35"/><path d="M30 62 C42 50 56 48 60 44 C48 40 36 48 30 62Z" fill="#76b04f"/>
      <path d="M14 62 h32 l-5 40 h-22Z" fill="#b8643a" stroke="#6b3418" stroke-width="2"/><rect x="11" y="58" width="38" height="9" rx="2" fill="#c9744a" stroke="#6b3418" stroke-width="2"/>`, '0 0 60 104'),
  h_shelf: () => {
    const cols = ['#8f3a24', '#2e4a3e', '#c39a32', '#4a5f8a', '#6b4a7a', '#a8743f', '#3f6b55'];
    const r = mulberry32(5);
    let books = '';
    [30, 92, 154].forEach((y) => {
      let x = 14;
      while (x < 120) {
        const w = 8 + r() * 8;
        const h = 36 + r() * 20;
        books += `<rect x="${x.toFixed(0)}" y="${(y + 56 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${pick(cols)}" stroke="#2a190d" stroke-width="1"/>`;
        x += w + 1;
        if (r() < 0.15) x += 10;
      }
    });
    return svg(`<rect x="4" y="4" width="132" height="214" fill="#6b4426" stroke="#2a190d" stroke-width="3"/>
      <rect x="12" y="14" width="116" height="196" fill="#3a2414"/>${books}
      ${[86, 148, 210].map((y) => `<rect x="8" y="${y}" width="124" height="8" fill="#7c5130" stroke="#2a190d" stroke-width="2"/>`).join('')}
      <rect x="0" y="0" width="140" height="12" fill="#7c5130" stroke="#2a190d" stroke-width="2"/>`, '0 0 140 222');
  },
  h_weapon: () =>
    svg(`<g transform="rotate(-35 80 60)"><rect x="76" y="-4" width="8" height="100" fill="#d8dde3" stroke="#5a6068" stroke-width="2"/><rect x="62" y="90" width="36" height="7" rx="2" fill="#c39a32"/><rect x="76" y="96" width="8" height="22" fill="#5a3519"/></g>
      <g transform="rotate(35 80 60)"><rect x="76" y="-4" width="8" height="100" fill="#d8dde3" stroke="#5a6068" stroke-width="2"/><rect x="62" y="90" width="36" height="7" rx="2" fill="#c39a32"/><rect x="76" y="96" width="8" height="22" fill="#5a3519"/></g>
      <path d="M80 18 L116 30 V60 C116 84 98 100 80 108 C62 100 44 84 44 60 V30Z" fill="#8f3a24" stroke="#3f2714" stroke-width="3"/>
      <path d="M80 26 L108 36 V60 C108 78 94 92 80 98 C66 92 52 78 52 60 V36Z" fill="#a8452c"/>
      <path d="M80 40 V86 M64 58 H96" stroke="#e9c75a" stroke-width="6" stroke-linecap="round"/>`, '0 0 160 120'),
  h_fire: () =>
    svg(`<defs><radialGradient id="hearthG"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient></defs>
      <circle class="anim-glow" cx="100" cy="160" r="130" fill="url(#hearthG)"/>
      <rect x="10" y="40" width="180" height="168" fill="#8c8678" stroke="#3f3b33" stroke-width="3"/>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M10 ${60 + i * 20} H190" stroke="#5f5a4e" stroke-width="2" opacity=".6"/>`).join('')}
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${30 + (i % 2) * 30 + (i % 4) * 22} ${40 + i * 20} v20" stroke="#5f5a4e" stroke-width="2" opacity=".5"/>`).join('')}
      <path d="M44 208 V130 C44 100 156 100 156 130 V208Z" fill="#1e1510" stroke="#3f3b33" stroke-width="4"/>
      <rect x="64" y="186" width="72" height="10" rx="5" fill="#5a3519" transform="rotate(8 100 191)"/><rect x="64" y="186" width="72" height="10" rx="5" fill="#6b4426" transform="rotate(-8 100 191)"/>
      <path class="anim-flame" d="M100 128 C116 150 124 164 118 182 C114 192 86 192 82 182 C76 166 90 150 100 128Z" fill="#ff8a2a"/>
      <path class="anim-flame" style="animation-delay:-.35s" d="M100 150 C108 160 112 170 110 180 C108 186 92 186 90 180 C88 170 94 160 100 150Z" fill="#ffd25a"/>
      <rect x="0" y="28" width="200" height="16" rx="3" fill="#6b4426" stroke="#2a190d" stroke-width="2.5"/>
      <rect x="30" y="12" width="12" height="16" fill="#f6eedd"/><rect x="150" y="6" width="20" height="22" rx="3" fill="#4a5f8a"/>`, '0 0 200 212'),
  h_chest: () =>
    svg(`<ellipse cx="55" cy="78" rx="52" ry="4" fill="#000" opacity=".25"/>
      <rect x="6" y="34" width="98" height="42" rx="3" fill="#8a5a34" stroke="#3f2714" stroke-width="3"/>
      <path d="M6 36 C6 10 104 10 104 36Z" fill="#9a6a40" stroke="#3f2714" stroke-width="3"/>
      <path d="M24 16 V76 M86 16 V76" stroke="#c39a32" stroke-width="6"/>
      <rect x="47" y="30" width="16" height="20" rx="2" fill="#e9c75a" stroke="#7a5a14" stroke-width="2"/><circle cx="55" cy="39" r="2.5" fill="#5a3a0a"/>
      <path d="M14 26 l6 -6" stroke="#fff6c8" stroke-width="3" stroke-linecap="round" opacity=".6"/>`, '0 0 110 82'),
  h_cat: () =>
    svg(`<ellipse cx="40" cy="58" rx="30" ry="3.5" fill="#000" opacity=".25"/>
      <path class="anim-tail" d="M58 52 C74 52 78 40 72 30" stroke="#4a4540" stroke-width="7" fill="none" stroke-linecap="round"/>
      <ellipse cx="42" cy="44" rx="22" ry="14" fill="#5a544d"/>
      <circle cx="22" cy="32" r="13" fill="#5a544d"/>
      <path d="M12 24 L13 10 22 20Z M24 19 L32 9 33 24Z" fill="#5a544d"/>
      <path d="M15 23 L15.5 14 20 20Z" fill="#d9a0a0"/>
      <path d="M15 32 q3 2 6 0 M24 32 q3 2 6 0" stroke="#f5d34a" stroke-width="2" fill="none" stroke-linecap="round"/>
      <ellipse cx="22" cy="37" rx="1.5" ry="1" fill="#d98a8a"/>
      <ellipse cx="30" cy="56" rx="6" ry="3" fill="#6a645c"/><ellipse cx="46" cy="57" rx="6" ry="3" fill="#6a645c"/>`, '0 0 80 62'),
};

/* =========================================================
   背景・家具の画像（あれば絵を使い、なければSVGで描く）
   優先順：① 設定で選んだ画像（この端末の中だけ）
          ② images/manifest.json に書かれた画像
          ③ SVG
   ========================================================= */
const ImageStore = (() => {
  const custom = {}; // field / house → objectURL
  let manifest = { field: null, house: null, items: {} };
  const DB = 'todooo-images';
  const idb = () =>
    new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('bg', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  async function init() {
    try {
      const res = await fetch('images/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const m = await res.json();
        const fix = (f) => (f ? 'images/' + f : null);
        const bgOf = (v) =>
          !v ? null
          : typeof v === 'string' ? { src: fix(v), scroll: null }
          : v.variants ? { pixel: !!v.pixel, variants: v.variants.map((x) => ({ ...x, src: fix(x.src) })) }
          : { src: fix(v.src), scroll: v.scroll || null, pixel: !!v.pixel, layers: v.layers ? fix(v.layers) : null };
        manifest = { field: bgOf(m.field), house: bgOf(m.house), items: {} };
        Object.entries(m.items || {}).forEach(([k, v]) => (manifest.items[k] = fix(v)));
      }
    } catch (e) {
      /* manifest なし：SVGで描く */
    }
    try {
      const db = await idb();
      const all = await new Promise((res, rej) => {
        const r = db.transaction('bg').objectStore('bg').getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      all.forEach((rec) => (custom[rec.id] = URL.createObjectURL(rec.blob)));
    } catch (e) {
      console.warn('image store unavailable', e);
    }
  }
  async function setCustom(id, file) {
    const db = await idb();
    await new Promise((res, rej) => {
      const tx = db.transaction('bg', 'readwrite');
      tx.objectStore('bg').put({ id, blob: file });
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    if (custom[id]) URL.revokeObjectURL(custom[id]);
    custom[id] = URL.createObjectURL(file);
  }
  async function clearCustom(id) {
    const db = await idb();
    db.transaction('bg', 'readwrite').objectStore('bg').delete(id);
    if (custom[id]) URL.revokeObjectURL(custom[id]);
    delete custom[id];
  }
  return {
    init,
    setCustom,
    clearCustom,
    // { src, scroll }：scroll は絵の中に描かれた巻物の位置（0〜1の割合）
    bg: (scene) => (custom[scene] ? { src: custom[scene], scroll: null } : manifest[scene]),
    hasCustom: (scene) => !!custom[scene],
    item: (id) => manifest.items[id] || null,
  };
})();

/* =========================================================
   ホームの空気感（ただよう粒子）
   草原：綿毛・花びら・光の粒／夕方は金色の光／夜はホタル
   家：あたたかい光の中のほこり／夜はゆっくり昇る火の粉
   キャンバス1枚・最大30fps。タブが裏にあるときやホームが
   見えていないときは止める。動きを減らす設定では止まった絵だけ描く
   ========================================================= */
const Ambient = (() => {
  // 場面と時間帯ごとの粒の組み合わせ（数は少なめに）
  const MIX = {
    'field-morning': [['seed', 6], ['petal', 4], ['mote', 8]],
    'field-day': [['seed', 7], ['petal', 4], ['mote', 6]],
    'field-evening': [['gold', 18], ['seed', 2]],
    'field-night': [['firefly', 18]],
    'house-morning': [['dust', 20]],
    'house-day': [['dust', 20]],
    'house-evening': [['dust', 18]],
    'house-night': [['dust', 10], ['ember', 7]],
  };
  // ふんわり光る点は、あらかじめ描いておいた絵を使い回す（毎フレームのグラデーション生成を避ける）
  const sprites = {};
  function glow(key, rgb, core = 0.9) {
    if (sprites[key]) return sprites[key];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${rgb},${core})`);
    grad.addColorStop(0.18, `rgba(${rgb},${core * 0.75})`);
    grad.addColorStop(0.45, `rgba(${rgb},${core * 0.22})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return (sprites[key] = c);
  }
  // 綿毛（中心の種と、まわりの細い毛）
  function seedSprite() {
    if (sprites.seed) return sprites.seed;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.drawImage(glow('seedhalo', '255,255,255', 0.35), 0, 0);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      g.beginPath();
      g.moveTo(32, 32);
      g.lineTo(32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,253,240,0.95)';
    g.beginPath();
    g.arc(32, 32, 3, 0, Math.PI * 2);
    g.fill();
    return (sprites.seed = c);
  }

  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let U = 1; // 画面の大きさに合わせた長さの単位
  let parts = [];
  let mode = '';
  let raf = 0;
  let last = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const rnd = (a, b) => a + Math.random() * (b - a);

  // 粒をひとつ作る（start：最初は画面のどこにでも置く／それ以外は画面の外から入ってくる）
  function spawn(type, start) {
    const p = { type, t: rnd(0, 100), ph: rnd(0, Math.PI * 2) };
    if (type === 'seed' || type === 'petal') {
      // 左から右へ、ゆっくり横切る
      p.x = start ? rnd(0, W) : -rnd(10, 40) * U;
      p.y = rnd(0.08, 0.7) * H;
      p.vx = rnd(10, 18) * U;
      p.vy = rnd(-1.5, 1.5) * U;
      p.s = (type === 'seed' ? rnd(7, 11) : rnd(3, 4.5)) * U;
      p.rot = rnd(0, Math.PI * 2);
      p.vr = rnd(-0.6, 0.6);
      p.col = type === 'petal' ? (Math.random() < 0.6 ? '#fbe3ea' : '#fff6f0') : null;
    } else if (type === 'mote' || type === 'dust') {
      // その場でふわふわ漂う
      p.x = rnd(0, W);
      p.y = rnd(0.05, 0.9) * H;
      p.vx = rnd(-2, 2) * U;
      p.vy = rnd(-2, 1) * U;
      p.s = (type === 'mote' ? rnd(6, 10) : rnd(2.5, 5)) * U;
      p.a = type === 'mote' ? rnd(0.4, 0.7) : rnd(0.3, 0.65);
    } else if (type === 'gold' || type === 'ember') {
      // 下からゆっくり昇り、だんだん消える
      p.x = rnd(0.03, 0.97) * W;
      p.y = start ? rnd(0.2, 1) * H : H + rnd(0, 20) * U;
      p.vy = -(type === 'gold' ? rnd(5, 10) : rnd(4, 7)) * U;
      p.s = (type === 'gold' ? rnd(8, 14) : rnd(5, 8)) * U;
      p.life = rnd(14, 26);
      p.age = start ? rnd(0, p.life) : 0;
    } else if (type === 'firefly') {
      p.x = rnd(0.05, 0.95) * W;
      p.y = rnd(0.3, 0.92) * H;
      p.dir = rnd(0, Math.PI * 2);
      p.sp = rnd(5, 10) * U;
      p.s = rnd(10, 15) * U;
      p.cyc = rnd(5, 9); // 光ってから消えるまでの周期（秒）
    }
    return p;
  }

  function build() {
    parts = [];
    (MIX[mode] || []).forEach(([type, n]) => {
      n = Math.ceil(n / 2); // 落ち着いて見えるよう、数は控えめに
      for (let i = 0; i < n; i++) parts.push(spawn(type, true));
    });
  }

  function step(p, dt) {
    p.t += dt;
    const k = p.type;
    if (k === 'seed' || k === 'petal') {
      p.x += p.vx * dt;
      p.y += (p.vy + Math.sin(p.t * 0.8 + p.ph) * 6 * U) * dt;
      p.rot += p.vr * dt;
      if (p.x > W + 40 * U || p.y < -40 * U || p.y > H + 40 * U) Object.assign(p, spawn(k, false));
    } else if (k === 'mote' || k === 'dust') {
      p.x += (p.vx + Math.sin(p.t * 0.3 + p.ph) * 2.5 * U) * dt;
      p.y += (p.vy + Math.cos(p.t * 0.25 + p.ph) * 2 * U) * dt;
      if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) Object.assign(p, spawn(k, true));
    } else if (k === 'gold' || k === 'ember') {
      p.age += dt;
      p.y += p.vy * dt;
      p.x += Math.sin(p.t * 0.6 + p.ph) * 4 * U * dt;
      if (p.age > p.life || p.y < -20 * U) Object.assign(p, spawn(k, false));
    } else if (k === 'firefly') {
      // 向きを少しずつ変えながら、ゆっくりさまよう
      p.dir += Math.sin(p.t * 0.5 + p.ph) * 0.9 * dt;
      p.x += Math.cos(p.dir) * p.sp * dt;
      p.y += Math.sin(p.dir) * p.sp * 0.6 * dt;
      if (p.x < 0.02 * W || p.x > 0.98 * W) p.dir = Math.PI - p.dir;
      if (p.y < 0.25 * H || p.y > 0.95 * H) p.dir = -p.dir;
      p.x = Math.min(Math.max(p.x, 0), W);
      p.y = Math.min(Math.max(p.y, 0), H);
    }
  }

  function dot(img, x, y, s, a) {
    if (a <= 0.01) return;
    ctx.globalAlpha = Math.min(a, 1);
    ctx.drawImage(img, x - s, y - s, s * 2, s * 2);
  }

  // ドット絵の背景のときは、粒も四角いドットで描く（背景のドットの大きさに合わせる）
  let pixel = false;
  function px() {
    return Math.max(2, Math.round(W / 480));
  }
  function pdot(x, y, size, col, a) {
    if (a <= 0.01) return;
    const g = px();
    const n = Math.max(1, Math.round(size / g));
    const X = Math.round(x / g) * g;
    const Y = Math.round(y / g) * g;
    ctx.globalAlpha = Math.min(a, 1);
    ctx.fillStyle = col;
    ctx.fillRect(X - Math.floor(n / 2) * g, Y - Math.floor(n / 2) * g, n * g, n * g);
  }
  function pglow(x, y, size, core, halo, a) {
    // 中心の明るいドット＋まわりのうすい十字（ドット絵の光り方）
    const g = px();
    pdot(x, y, g * 2, halo, a * 0.35);
    pdot(x - g * 2, y, g, halo, a * 0.4);
    pdot(x + g * 2, y, g, halo, a * 0.4);
    pdot(x, y - g * 2, g, halo, a * 0.4);
    pdot(x, y + g * 2, g, halo, a * 0.4);
    pdot(x, y, g * (size > 10 * U ? 2 : 1), core, a);
  }
  function drawPixel() {
    ctx.clearRect(0, 0, W, H);
    const g = px();
    for (const p of parts) {
      const k = p.type;
      if (k === 'seed') pglow(p.x, p.y, p.s, '#ffffff', '#ffffff', 0.8);
      else if (k === 'petal') {
        const flip = Math.sin(p.t * 1.3 + p.ph) > 0;
        pdot(p.x, p.y, g, p.col, 0.9);
        pdot(p.x + (flip ? g : 0), p.y + (flip ? 0 : g), g, p.col, 0.9);
      } else if (k === 'mote') pdot(p.x, p.y, g, '#fff1b8', p.a * (0.6 + 0.4 * Math.sin(p.t * 0.7 + p.ph)));
      else if (k === 'dust') pdot(p.x, p.y, g, '#ffe2aa', p.a * (0.55 + 0.45 * Math.sin(p.t * 0.5 + p.ph)));
      else if (k === 'gold' || k === 'ember') {
        const f = p.age / p.life;
        const fade = Math.min(f / 0.15, 1) * Math.min((1 - f) / 0.4, 1);
        pglow(p.x, p.y, p.s, k === 'gold' ? '#ffe08a' : '#ffb070', k === 'gold' ? '#ffc45a' : '#ff8c3c', 0.9 * fade);
      } else if (k === 'firefly') {
        const c = Math.sin(((p.t + p.ph) / p.cyc) * Math.PI * 2);
        pglow(p.x, p.y, p.s, '#f0ffb0', '#b8f060', Math.max(0, c) ** 1.5 * 0.95);
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (pixel) return drawPixel();
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      const k = p.type;
      if (k === 'seed') {
        ctx.globalAlpha = 0.85;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(seedSprite(), -p.s, -p.s, p.s * 2, p.s * 2);
        ctx.restore();
      } else if (k === 'petal') {
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = p.col;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, 0.55 + Math.sin(p.t * 1.3 + p.ph) * 0.35); // ひらひら裏返る
        ctx.beginPath();
        ctx.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (k === 'mote') {
        dot(glow('mote', '255,238,180'), p.x, p.y, p.s, p.a * (0.6 + 0.4 * Math.sin(p.t * 0.7 + p.ph)));
      } else if (k === 'dust') {
        dot(glow('dust', '255,226,170', 0.85), p.x, p.y, p.s, p.a * (0.55 + 0.45 * Math.sin(p.t * 0.5 + p.ph)));
      } else if (k === 'gold' || k === 'ember') {
        const f = p.age / p.life;
        const fade = Math.min(f / 0.15, 1) * Math.min((1 - f) / 0.4, 1); // ふわっと出て、ゆっくり消える
        const img = k === 'gold' ? glow('gold', '255,196,90') : glow('ember', '255,140,60');
        dot(img, p.x, p.y, p.s, (k === 'gold' ? 0.9 : 0.85) * fade * (0.75 + 0.25 * Math.sin(p.t * 2 + p.ph)));
      } else if (k === 'firefly') {
        // 光る時間と消えている時間をゆっくりくり返す
        const c = Math.sin(((p.t + p.ph) / p.cyc) * Math.PI * 2);
        dot(glow('firefly', '214,255,120'), p.x, p.y, p.s, Math.max(0, c) ** 1.5 * 0.9);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ホームが見えていて、タブが表に出ているときだけ動かす
  function active() {
    const v = document.getElementById('view-home');
    return !!canvas && !!v && !v.hidden && !document.hidden && W > 0;
  }

  function loop(now) {
    raf = 0;
    if (!active() || reduce.matches) return;
    raf = requestAnimationFrame(loop);
    const dt = (now - last) / 1000;
    if (dt < 1 / 31) return; // 30fps で十分
    last = now;
    const d = Math.min(dt, 0.1); // 復帰直後に粒が飛ばないように
    for (const p of parts) step(p, d);
    draw();
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const w = Math.round(box.width);
    const h = Math.round(box.height);
    if (!w || !h || (w === W && h === H)) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = w;
    H = h;
    U = Math.min(W, H) / 400;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  function kick() {
    if (!canvas) return;
    resize();
    if (!active()) return;
    if (reduce.matches) {
      // 動きを減らす設定：止まった粒をうっすら描くだけ
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      draw();
      return;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }

  function init() {
    const scene = document.getElementById('scene');
    const view = document.getElementById('view-home');
    if (!scene || !view) return false;
    canvas = document.createElement('canvas');
    canvas.className = 'ambient-layer';
    canvas.setAttribute('aria-hidden', 'true');
    // 背景のすぐ上（家具・巻物より下）に重ねる
    scene.insertBefore(canvas, document.getElementById('sceneItems'));
    ctx = canvas.getContext('2d');
    if ('ResizeObserver' in window) new ResizeObserver(kick).observe(scene);
    new MutationObserver(kick).observe(view, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', kick);
    if (reduce.addEventListener) reduce.addEventListener('change', kick);
    return true;
  }

  // renderScene() の最後に呼ぶ：場面か時間帯が変わったら粒を入れ替える
  function update(scene, time, isPixel = false) {
    if (!canvas && !init()) return;
    pixel = isPixel;
    canvas.style.imageRendering = isPixel ? 'pixelated' : '';
    const m = `${scene}-${time}`;
    if (m !== mode) {
      mode = m;
      canvas.dataset.mode = m;
      if (W) build();
    }
    kick();
  }
  return { update };
})();

/* =========================================================
   ドット絵のアイコン
   ・1文字＝1ドットの絵を、くっきりした SVG の四角に変えて使う
   ・pal の値が [明, 中, 暗(, 影)] の配列なら、左上を明るく右下を暗く自動で塗る
     （文字列なら単色）。絵のまわりには 1 ドットのふち取りを自動でつける
   ========================================================= */
const PIX_EDGE = '#2a1c14';
function pixSvg(rows, pal, edge = PIX_EDGE) {
  const h = rows.length;
  const w = rows[0].length;
  const at = (x, y) => (y >= 0 && y < h && x >= 0 && x < w ? rows[y][x] : '.');
  const auto = (ch) => Array.isArray(pal[ch]);
  // 「ふち」とみなす隣：空き、または別の自動塗りの部品
  const isEdge = (ch, x, y) => {
    const n = at(x, y);
    return n === '.' || (n !== ch && auto(n) && n !== 'k');
  };
  const color = (x, y) => {
    const ch = at(x, y);
    if (ch === '.') {
      const near = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => at(x + dx, y + dy) !== '.');
      return near ? edge : null;
    }
    if (ch === 'k') return edge;
    const p = pal[ch];
    if (!Array.isArray(p)) return p;
    if (isEdge(ch, x, y - 1) || isEdge(ch, x - 1, y)) return p[0];
    if (isEdge(ch, x, y + 1) || isEdge(ch, x + 1, y)) return p[p.length - 1];
    if (p.length > 3 && (isEdge(ch, x, y + 2) || isEdge(ch, x + 2, y))) return p[2];
    return p[1];
  };
  let out = '';
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const c = color(x, y);
      let x2 = x + 1;
      while (x2 < w && color(x2, y) === c) x2++;
      if (c) out += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${c}"/>`;
      x = x2;
    }
  }
  return `<svg class="pix" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`;
}

const PIX_PAL = {
  gold: ['#fbe7a0', '#e2b448', '#b8862a', '#8a5f14'],
  steel: ['#f6f3ec', '#cfc9bd', '#a39c8e', '#77705f'],
  red: ['#ec7a5e', '#c4472e', '#8f2a1d'],
  paper: ['#fffaf0', '#f1e4c4', '#d9c49a', '#b59c6c'],
};
const PIX = {
  // 学び：青い表紙の本
  study: pixSvg(
    [
      '................',
      '................',
      '..ssbbbbbbbbb...',
      '..ssbbbbbbbbbp..',
      '..ssbbbbybbbbp..',
      '..ssbbbyyybbbp..',
      '..ssbbyyyyybbp..',
      '..ssbbbyyybbbp..',
      '..ssbbbbybbbbp..',
      '..ssbbbbbbbbbp..',
      '..ssbbbbbbbbbp..',
      '..ssbbbbbbbbbp..',
      '...pppppppprpp..',
      '..........r.....',
      '................',
      '................',
    ],
    { b: ['#a9c6ee', '#5b84c4', '#43689f', '#2f4c7c'], s: ['#4f74b0', '#36578c', '#263f69'], y: PIX_PAL.gold, p: PIX_PAL.paper, r: '#c4472e' },
  ),
  // 務め：金の盾
  work: pixSvg(
    [
      '................',
      '..mmmmmmmmmmmm..',
      '..myyyyrryyyym..',
      '..myyyyrryyyym..',
      '..myyyyrryyyym..',
      '..mrrrrrrrrrrm..',
      '..mrrrrrrrrrrm..',
      '..myyyyrryyyym..',
      '...myyyrryyym...',
      '...myyyrryyym...',
      '....myyrryym....',
      '.....myrrym.....',
      '......mrrm......',
      '.......mm.......',
      '................',
      '................',
    ],
    { m: PIX_PAL.steel, y: PIX_PAL.gold, r: PIX_PAL.red },
  ),
  // 暮らし：緑の屋根の家
  life: pixSvg(
    [
      '................',
      '................',
      '.......gg..cc...',
      '......gggg.cc...',
      '.....ggggggcc...',
      '....ggggggggc...',
      '...gggggggggg...',
      '..gggggggggggg..',
      '.gggggggggggggg.',
      '...wwwwwwwwww...',
      '...wllwwddwww...',
      '...wllwwddwww...',
      '...wwwwwddwww...',
      '...wwwwwddwww...',
      '................',
      '................',
    ],
    { g: ['#b4dc8c', '#6fa05a', '#4f7f40', '#365c2c'], c: ['#d9805e', '#a8432f', '#7a2c1c'], w: ['#fff6df', '#f0dfb8', '#c9ad80'], l: '#f6d35a', d: ['#a8743f', '#7a5233', '#4a2e19'] },
  ),
  // 絆：ならんだ二人
  bond: pixSvg(
    [
      '................',
      '..........qq....',
      '.........qqqq...',
      '.........qqqq...',
      '....aa....qq....',
      '...aaaa.........',
      '...aaaa..qqqq...',
      '....aa..qqqqqq..',
      '........qqqqqqq.',
      '...aaaa.qqqqqqq.',
      '..aaaaaaqqqqqqq.',
      '.aaaaaaaaqqqqqq.',
      '.aaaaaaaaqqqqqq.',
      '.aaaaaaaaqqqqqq.',
      '................',
      '................',
    ],
    { a: ['#f8c4d4', '#d0789a', '#b05a7c', '#8a4060'], q: ['#f6d2a8', '#d8a070', '#b07a4a', '#86562e'] },
  ),
  // 鍛錬：剣
  body: pixSvg(
    [
      '................',
      '.............LM.',
      '............LMD.',
      '...........LMD..',
      '..........LMD...',
      '.........LMD....',
      '........LMD.....',
      '....G..LMD......',
      '.....GLMD.......',
      '......g.........',
      '....hh.G........',
      '...hh...G.......',
      '..hh............',
      '.PP.............',
      '.PP.............',
      '................',
    ],
    { L: '#f6f3ec', M: '#b9b2a4', D: '#77705f', G: '#f2cf6a', g: '#b8862a', h: '#8f2a1d', P: '#e2b448' },
  ),
  // 創作：羽ペン
  craft: pixSvg(
    [
      '................',
      '............fw..',
      '..........ffwf..',
      '.........ffwff..',
      '........ffwff...',
      '.......ffwff....',
      '......ffwff.....',
      '.....ffwf.......',
      '.....fwf........',
      '....fw..........',
      '....w...........',
      '...w............',
      '..n.............',
      '.n..............',
      '................',
      '................',
    ],
    { f: ['#d8c4f2', '#9277c0', '#6c55a0', '#4c3a7c'], w: '#fdf6e6', n: '#2a1c14' },
  ),
  // 休息：三日月と星
  rest: pixSvg(
    [
      '................',
      '................',
      '.......m........',
      '.....mm......s..',
      '....mmm.....sSs.',
      '...mmmm......s..',
      '...mmmm.........',
      '..mmmmm.........',
      '..mmmmm.........',
      '..mmmmmm........',
      '...mmmmmm.......',
      '...mmmmmmmmmmm..',
      '....mmmmmmmmm...',
      '.....mmmmmmm....',
      '.......mmm......',
      '................',
    ],
    { m: ['#e4f6ee', '#9ad8c8', '#5fb0a4', '#3f8a86'], s: '#f5d34a', S: '#fffbe0' },
  ),
  // 地図の行き先：ショップ（硬貨の袋）
  shop: pixSvg(
    [
      '........................',
      '........................',
      '.......b..b..b..b.......',
      '.......bbbbbbbbbb.......',
      '........bbbbbbbb........',
      '........bbbbbbbb........',
      '.........bbbbbb.........',
      '.........bbbbbb.........',
      '........tttttttt........',
      '.........bbbbbb.t.......',
      '......bbbbbbbbbbtt......',
      '.....bbbbbbbbbbbbbb.....',
      '....bbbbbbbccbbbbbbb....',
      '....bbbbbccccccbbbbb....',
      '...bbbbbbccccccbbbbbb...',
      '...bbbbbcccCCccccbbbb...',
      '...bbbbbccccCCcccbbbb...',
      '...bbbbbbccccccbbbbbb...',
      '....bbbbbccccccbbbbb....',
      '....bbbbbbbccbbbbbbb....',
      '.....bbbbbbbbbbbbbb.....',
      '.......bbbbbbbbbb.......',
      '..........bbbb..........',
      '........................',
    ],
    { b: ['#e0b478', '#b98448', '#946232', '#6a421e'], t: '#e8cf8a', c: PIX_PAL.gold, C: '#8a5f14' },
  ),
  // 地図の行き先：冒険日誌（革の本）
  journal: pixSvg(
    [
      '........................',
      '........................',
      '...sslllllllllllggg.....',
      '...ssllllllllllllggp....',
      '...sslllllllllllllgp....',
      '...ssllllllllllllllp....',
      '...ssllllllllllllllp....',
      '...ssllllllylllllllp....',
      '...sslllllyyyllllllp....',
      '...ssllllyyeyylllllp....',
      '...sslllyyyeyyyllllp....',
      '...ssllyyeeeeeyylllp....',
      '...sslllyyyeyyyllllp....',
      '...ssllllyyeyylllllp....',
      '...sslllllyyyllllllp....',
      '...ssllllllylllllllp....',
      '...ssllllllllllllllp....',
      '...sslllllllllllllgp....',
      '...ssllllllllllllggp....',
      '...sslllllllllllgggp....',
      '...ssppppppppprppppp....',
      '...ssqqqqqqqqqrqqqqq....',
      '.............rrr........',
      '........................',
    ],
    { l: ['#b8743f', '#8f5530', '#743f22', '#5a2e18'], s: ['#6a3a1e', '#52301a', '#3a2012'], g: PIX_PAL.gold, y: PIX_PAL.gold, e: '#8a5f14', p: '#f4ead0', q: '#c9b48c', r: '#c4472e' },
  ),
  // ホームの地図ボタン：折りたたんだ地図
  map: pixSvg(
    [
      '........................',
      '........................',
      '........................',
      '.........QQQQQQQ........',
      '.........QQwwwQQ........',
      '..PPPPPPPQwwwwwQRRRRRRR.',
      '..PPgPPPPQQwwwQQRRRRRRR.',
      '..PgggPPPQQQQQQQRRRRRRR.',
      '..PgggPPPQQQQQQQRRRxRxR.',
      '..PgggPPPQQQQQQQRRRRxRR.',
      '..PPgPPPPQQQQQQQRdRxRxR.',
      '..PPPPPPPQQQQQQdRRRRRRR.',
      '..PPPPPPPQQQQdQQRRRRRRR.',
      '..PPPPPPPQQdQQQQRRRRRRR.',
      '..PPPPPPPdQQQQQQRRgRRRR.',
      '..PPPPPdPQQQQQQQRgggRRR.',
      '..PPPdPPPQQQQQQQRRgRRRR.',
      '..PdPPPPPQQQQQQQRRRRRRR.',
      '..PPPPPPPQQQQQQQRRRRRRR.',
      '..PPPPPPP.......RRRRRRR.',
      '........................',
      '........................',
      '........................',
      '........................',
    ],
    { P: PIX_PAL.paper, R: PIX_PAL.paper, Q: ['#eedcae', '#dcc28c', '#c4a66c', '#a3874e'], w: ['#a8d4f0', '#5b9ad0', '#3a6fa8'], g: ['#9ccf7a', '#5f9a4a', '#3f6b35'], d: '#7a5233', x: '#c4291b' },
  ),
};
// クエストのジャンルの絵をドット絵に差し替える（日誌のカレンダー・依頼の紙などで使う）
CATS.forEach((c) => (ICON[c.id] = PIX[c.id]));
// 地図の行き先・ホームの地図ボタンなど、HTML の data-pix にドット絵を入れる
document.querySelectorAll('[data-pix]').forEach((el) => {
  if (PIX[el.dataset.pix]) el.innerHTML = PIX[el.dataset.pix];
});

/* =========================================================
   HUD
   ========================================================= */
function renderHUD() {
  const { lv, into, need } = levelInfo();
  $('#titleName').textContent = titleFor(lv);
  $('#lvNum').textContent = lv;
  $('#expFill').style.width = Math.round((into / need) * 100) + '%';
  $('.expbar').title = `次のレベルまで EXP ${need - into}`;
  $('#coinNum').textContent = state.coins.toLocaleString();
  renderHomeBar();
  $('#testBadge').hidden = !testMode;
  $('#clearNum').textContent = state.clears.toLocaleString();
  const muted = !state.sound.master;
  $('#soundBtn').innerHTML = muted ? ICON.mute : ICON.speaker;
  $('#soundBtn').classList.toggle('is-muted', muted);
  $('#soundBtn').setAttribute('aria-label', muted ? '音：OFF（タップで設定）' : '音の設定');
}

/* =========================================================
   ホーム（草原／家）
   ========================================================= */
let newDecor = null;
let lastTime = null;
function renderScene(fade = false) {
  const time = timeOfDay();
  lastTime = time;
  const bg = $('#sceneBg');
  let photo = ImageStore.bg(state.scene);
  if (photo && photo.variants) photo = pickVariant(photo);
  scenePhoto = photo;
  const objPos = photo && photo.scroll ? `${photo.scroll.x * 100}% ${photo.scroll.y * 100}%` : 'center 60%';
  bg.innerHTML = photo
    ? (photo.layers ? stageHTML(photo.layers) : '') + `<img class="scene-photo is-${state.scene}${photo.pixel ? ' is-pixel' : ''}${photo.layers ? ' is-hidden' : ''}" id="scenePhoto" src="${esc(photo.src)}" alt="" style="object-position:${objPos}"><div class="scene-tint t-${time}"></div>`
    : state.scene === 'field'
      ? fieldBG(time)
      : houseBG(time);
  if (fade) {
    bg.classList.remove('fade');
    void bg.offsetWidth;
    bg.classList.add('fade');
  }
  $('#sceneItems').innerHTML = DECOR.filter((d) => d.scene === state.scene && state.owned.includes(d.id) && decorPlaceable(d))
    .map((d) => {
      const p = d.pos;
      const v = p.b !== undefined ? `bottom:${p.b}%` : `top:${p.t}%`;
      return `<div class="scene-item${d.id === newDecor ? ' is-new' : ''}" style="left:${p.l}%;${v};--w:${p.w};z-index:${p.z ?? 100 - Math.round(p.b ?? 60)}" title="${esc(d.name)}">${ImageStore.item(d.id) ? `<img src="${esc(ImageStore.item(d.id))}" alt="">` : ART[d.id]()}</div>`;
    })
    .join('');
  newDecor = null;
  const sw = $('#sceneSwitch');
  sw.innerHTML = state.scene === 'field' ? `${ICON.house}家に入る` : `${ICON.field}外に出る`;
  renderScroll();
  Ambient.update(state.scene, time, !!(photo && photo.pixel));
}
// ドット絵の背景を層に分けて重ねる（雲が流れる・木が揺れる・鳥が飛ぶ）
function stageHTML(dir) {
  const L = (n, cls) => `<img class="px-layer ${cls}" src="${esc(dir)}/${n}.webp" alt="" draggable="false">`;
  const bird = (i) =>
    `<span class="px-bird" style="--i:${i}"><svg viewBox="0 0 7 4" shape-rendering="crispEdges" aria-hidden="true"><g class="wing-up"><rect x="0" y="0" width="1" height="1"/><rect x="1" y="1" width="1" height="1"/><rect x="2" y="2" width="3" height="1"/><rect x="5" y="1" width="1" height="1"/><rect x="6" y="0" width="1" height="1"/></g><g class="wing-down"><rect x="0" y="2" width="1" height="1"/><rect x="1" y="1" width="2" height="1"/><rect x="3" y="2" width="1" height="1"/><rect x="4" y="1" width="2" height="1"/><rect x="6" y="2" width="1" height="1"/></g></svg></span>`;
  return `<div class="px-stage" id="pxStage">
    ${L('sky', 'is-sky')}${L('clouds', 'is-clouds')}
    <div class="px-birds">${[0, 1, 2, 3, 4].map(bird).join('')}</div>
    ${L('base', 'is-base')}${L('tree-l', 'is-tree-l')}${L('tree-r', 'is-tree-r')}
  </div>`;
}
// 縦長の画面には縦長の絵、横長の画面には横長の絵
function pickVariant(photo) {
  const box = $('#scene').getBoundingClientRect();
  const wide = box.width > box.height * 1.05;
  const v = photo.variants[wide ? 1 : 0] || photo.variants[0];
  return { src: v.src, pixel: photo.pixel, scroll: v.scroll, hero: v.hero, heroH: v.heroH, scrollW: v.scrollW, sprite: true, wide };
}
const SCROLL_PIX = pixSvg(["..................................", "..................................", ".....qppppppppppppprrpppppppp.....", "...qqqqqppppppppppprrppppppppp....", "..qqqqqqqpppppppppprrpppppppppp...", "..qqqqqqqpppppppppprrpppppppppp...", ".qqqeeeqqqpppppppppggpppppppppp...", ".qqeqqeqqqppppppppggggppppppppp...", ".qqeqqeqqqpppppppggGGggpppppppp...", ".qqqeeqqqqppppppppggggppppppppp...", "..qqqqqqqppppppppppggpppppppppp...", "..qqqqqqqpppppppppprrpppppppppp...", "...qqqqqppppppppppprrppppppppp....", ".....qppppppppppppprrpppppppp.....", "..................r..r............", ".................r....r..........."], { p: ['#f8edd4', '#ecdcb8', '#d6c096', '#b8a074'], q: ['#efe0c0', '#d6c096', '#a88e64'], e: '#8a6e4c', r: ['#c8664a', '#a04a34'], g: ['#ecd07a', '#d6b25a', '#a88a44'], G: '#8a5f14' }, '#6a5038');
// 絵に巻物が描かれているときは、その上に透明なボタンを重ねる
let scenePhoto = null;
function placeScroll() {
  const btn = $('#questScroll');
  const info = scenePhoto && scenePhoto.scroll;
  const img = $('#scenePhoto');
  btn.classList.toggle('painted', !!info);
  if (!info) {
    btn.style.cssText = '';
    return;
  }
  if (!img || !img.naturalWidth) {
    if (img) img.onload = placeScroll;
    return;
  }
  const box = $('#scene').getBoundingClientRect();
  // 画面の向きが変わったら絵を選び直す
  if (scenePhoto.sprite && (box.width > box.height * 1.05) !== scenePhoto.wide) return renderScene();
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const k = Math.max(box.width / nw, box.height / nh);
  const w = nw * k;
  const h = nh * k;
  const ox = (box.width - w) * info.x;
  const oy = (box.height - h) * info.y;
  if (scenePhoto.sprite) {
    // 絵に巻物はないので、AIで描いた巻物を置く（x,y は巻物の真ん中）
    const sw = scenePhoto.scrollW * w;
    const sh = (sw * 139) / 181;
    btn.classList.add('sprite');
    btn.style.cssText = `left:${ox + info.x * w - sw / 2}px;top:${oy + info.y * h - sh / 2}px;width:${sw}px;height:${sh}px;--hp:${sw / 40}px`;
  } else {
    btn.classList.remove('sprite');
    btn.style.cssText = `left:${ox + info.x * w}px;top:${oy + info.y * h}px;width:${info.w * w}px;height:${info.h * h}px`;
  }
  placeHero(ox, oy, w, h);
  const stage = $('#pxStage');
  if (stage) {
    stage.style.cssText = `left:${ox}px;top:${oy}px;width:${w}px;height:${h}px`;
    stage.style.setProperty('--px', `${w / 485}px`); // 絵の1ドットの大きさ
  }
}
function renderScroll() {
  $('#scrollArt').innerHTML = scenePhoto && scenePhoto.sprite ? '<img src="images/field/scroll.webp" alt="" draggable="false">' : SCROLL_ART;
  placeScroll();
  const left = todayQuests().filter((q) => !isDoneToday(q)).length;
  const badge = $('#scrollBadge');
  badge.hidden = left === 0;
  badge.innerHTML = `<b>${left}</b>`;
  $('#scrollHint').hidden = !!state.openedScroll;
  renderHero();
  renderHomeBar();
}
// 相棒（ホームの草原にいる小さな冒険者）
const HERO_FR = {"open": [".....hhhhhh.....", "...hhhhhhhhhh...", "..hhhhhhhhhhhh..", "..hhffffffffhh..", ".hhffssssssffhh.", ".hhfssssssssfhh.", ".hhssessssesshh.", ".hhssessssesshh.", ".hhcsssssssschh.", ".hhsssssmmsssshh", "..hhssssssssshh.", "..hhhtyyyyythhh.", ".hhstttttttttshh", ".hhttttttttttthh", ".hhsbbbbyybbbshh", "..hhttttttttthh.", "...hlllllllllh..", "....llll.llll...", "....lll...lll...", "...oooo...oooo..", "...oooo...oooo.."], "blink": [".....hhhhhh.....", "...hhhhhhhhhh...", "..hhhhhhhhhhhh..", "..hhffffffffhh..", ".hhffssssssffhh.", ".hhfssssssssfhh.", ".hhsssssssssshh.", ".hhseesssseeshh.", ".hhcsssssssschh.", ".hhsssssmmsssshh", "..hhssssssssshh.", "..hhhtyyyyythhh.", ".hhstttttttttshh", ".hhttttttttttthh", ".hhsbbbbyybbbshh", "..hhttttttttthh.", "...hlllllllllh..", "....llll.llll...", "....lll...lll...", "...oooo...oooo..", "...oooo...oooo.."], "happy": [".....hhhhhh.....", "...hhhhhhhhhh...", "..hhhhhhhhhhhh..", "..hhffffffffhh..", ".hhffssssssffhh.", ".hhfssssssssfhh.", ".hhsesssssseshh.", ".hhesessssesehh.", ".hhcsssssssschh.", ".hhsssssmmsssshh", "..hhssssssssshh.", "..hhhtyyyyythhh.", ".hhstttttttttshh", ".hhttttttttttthh", ".hhsbbbbyybbbshh", "..hhttttttttthh.", "...hlllllllllh..", "....llll.llll...", "....lll...lll...", "...oooo...oooo..", "...oooo...oooo.."], "sleep": ["................", "................", "................", ".....hhhhhh.....", "...hhhhhhhhhh...", "..hhhhhhhhhhhh..", "..hhffffffffhh..", ".hhffssssssffhh.", ".hhfssssssssfhh.", ".hhsssssssssshh.", ".hhseesssseeshh.", ".hhcsssssssschh.", ".hhsssssmmsssshh", "..hhssssssssshh.", "..hhhtyyyyythhh.", ".hhstttttttttshh", ".hhttttttttttthh", ".hhsbbbbyybbbshh", "..hhttttttttthh.", ".hoolllllllllooh", "..oooo....oooo.."]};
const FIRE_FR = {"a": [".....r......", "....rr..r...", "....ryr.rr..", "...ryyrrr...", "..rryyyyrr..", "..ryywwyyr..", "...ryyyyr...", ".bbbbbbbbbb.", "..bnbbbbnb.."], "b": ["......r.....", "...r..rr....", "..rr.ryr....", "...rrryyr...", "..rryyyyrr..", "..ryywwyyr..", "...ryyyyr...", ".bbbbbbbbbb.", "..bnbbbbnb.."]};
const FIRE_PAL = { r: ['#ffb04a', '#f07a30', '#c8402c'], y: '#ffd24a', w: '#fff3c0', b: ['#b07440', '#6b4325'], n: '#4a2f1c' };
const HERO_PAL = { h: ['#c97a56', '#a85a3e', '#7c4230'], f: ['#a87850', '#7c5638'], s: ['#f6e2c4', '#ecc9a2', '#d2a67e'], e: '#4a3426', c: '#e8a08a', m: '#b0644a', t: ['#a8b878', '#7f9458', '#5e7040'], y: '#e6c46a', b: '#7a5a3a', l: ['#b09070', '#8a6a4e'], o: ['#6a4a32', '#4a3426'] };
const HERO_SVG = {};
const heroSvg = (k) => (HERO_SVG[k] ||= pixSvg(HERO_FR[k], HERO_PAL, '#5a4030'));
const HERO_POS = { x: 0.415, y: 0.885 }; // 足もとの位置（絵の中の割合）
function heroMood() {
  const qs = todayQuests();
  const open = qs.filter((q) => !isDoneToday(q)).length;
  if (open === 0 && restDoneToday()) return 'sleep';
  if (open === 0 && qs.some(isDoneToday)) return 'happy';
  return 'idle';
}
// 相棒の絵（元の大きさ）。立ち姿を基準に、足もとをそろえる
const HERO_IMG = {
  idle: { src: 'images/hero/stand.webp', w: 253, h: 447, lift: 0 },
  happy: { src: 'images/hero/happy.webp', w: 322, h: 465, lift: 46, dx: -34 },
  sleep: { src: 'images/hero/sleep.webp', w: 425, h: 356, lift: 0, dx: -20 },
};
function renderHero() {
  const btn = $('#heroBtn');
  if (!btn) return;
  const mood = heroMood();
  if (btn.dataset.mood === mood) return;
  btn.dataset.mood = mood;
  const f = HERO_IMG[mood];
  $('#heroBody').innerHTML = `<img class="hero-img" src="${f.src}" alt="" draggable="false" style="--sw:${f.w};--sh:${f.h};--lift:${f.lift};--dx:${f.dx || 0}">`;
  $('#heroBubble').textContent = mood === 'sleep' ? 'z' : mood === 'happy' ? '♪' : '!';
  $('#heroFire').innerHTML = '';
}
function placeHero(ox, oy, w, h) {
  const btn = $('#heroBtn');
  if (!btn) return;
  const pos = (scenePhoto && scenePhoto.hero) || HERO_POS;
  // 立ち姿の高さ（絵の高さに対する割合）から、元の絵の1ピクセルの大きさを出す
  const k = (((scenePhoto && scenePhoto.heroH) || 0.1) * h) / 447;
  const bw = 253 * k;
  const bh = 447 * k;
  btn.style.cssText = `left:${ox + pos.x * w - bw / 2}px;top:${oy + pos.y * h - bh}px;width:${bw}px;height:${bh}px;--k:${k}px;--hp:${Math.max(2, 16 * k)}px`;
}
// 相棒に話しかける → 会話の窓で今日の案内
function heroTalk() {
  const qs = todayQuests();
  const open = qs.filter((q) => !isDoneToday(q));
  const mood = heroMood();
  const lines = [];
  if (mood === 'sleep') {
    lines.push('……すや……すや……');
    lines.push('んん……今日はもう休むって決めたんだ。');
    lines.push('休むのも立派な冒険だよ。また明日いっしょに行こうね。');
  } else if (mood === 'happy') {
    lines.push('やったね！今日のクエスト、ぜんぶクリアだよ！');
    lines.push('おつかれさま。あとは好きにのんびりしよ！');
  } else if (!open.length) {
    lines.push('今日はまだクエストがないみたい。');
    lines.push('巻物を開いたら書けるよ。ちっちゃいことでも大丈夫！');
  } else {
    const urgent = open.filter((q) => q.type === 'urgent');
    const names = open.slice(0, 3).map((q) => `「${q.title}」`).join('');
    lines.push(`今日のクエストは、あと ${open.length} 件だよ。`);
    lines.push(open.length > 3 ? `${names}と、ほかに ${open.length - 3} 件残ってるね。` : `${names}が残ってるね。`);
    if (urgent.length) lines.push(`緊急のが ${urgent.length} 件あるよ。報酬1.5倍だって！`);
    lines.push('巻物を開いたら確認できるよ。無理しないでいこうね。');
  }
  if (state.tailwind > 0 && mood !== 'sleep') lines.push('あ、休息ボーナス中だから、次のクエストは EXP 2倍だよ！');
  say(lines, { label: '相棒', icon: `<img class="say-face" src="${HERO_IMG[mood].src}" alt="">` });
}
// ホームの下の帯：レベル・コインと、今日のひとこと
function renderHomeBar() {
  const bar = $('#homeBar');
  if (!bar) return;
  const { lv } = levelInfo();
  $('#hbLv').textContent = lv;
  $('#hbTitle').textContent = titleFor(lv);
  $('#hbCoin').textContent = state.coins.toLocaleString();
  const { into, need } = levelInfo();
  const exp = $('#hbExp');
  if (exp) exp.style.width = `${Math.min(100, (into / need) * 100)}%`;
  // 今日のあしあと：クリアしたクエストのジャンルの絵が、1つずつ並んでいく（減っていく数ではなく、増えていく記録）
  const steps = todayQuests().filter(isDoneToday).map((q) => cat(q.cat).id);
  if (restDoneToday()) steps.push('rest');
  const MAX = 6;
  const icons = steps.slice(0, MAX).map((id) => `<i>${ICON[id]}</i>`).join('') + (steps.length > MAX ? `<em>+${steps.length - MAX}</em>` : '');
  const bonus = state.tailwind > 0 ? '<span class="hb-bonus" title="休息ボーナス：次の EXP が2倍">☾×2</span>' : '';
  const html = `<span class="hb-cap">今日のあしあと${bonus}</span><span class="hb-steps">${steps.length ? icons : '<span class="hb-empty">今日の冒険は、これから</span>'}</span>`;
  const el = $('#hbMsg');
  if (el.innerHTML !== html) el.innerHTML = html;
}

/* =========================================================
   クエストの巻物
   ========================================================= */
let sheetTab = 'today';
let weekOffset = 0;
// ホームの巻物をタップ → クエスト一覧へ（紙をめくる音）
function openSheet(tab) {
  if (tab) sheetTab = tab;
  setTimeout(() => autoTut(1), 700);
  Sound.sfx('paper');
  state.openedScroll = true;
  save();
  renderScroll();
  if (isDesktop()) {
    renderSheet();
    const board = $('.quest-board');
    board.classList.remove('flash');
    void board.offsetWidth;
    board.classList.add('flash');
  } else showView('quest');
}

function questCard(q) {
  const c = cat(q.cat);
  const done = isDoneToday(q);
  const { exp, coins } = rewardFor(q, state.tailwind > 0 && !done);
  const tags = [c.name];
  if (q.repeat) tags.push('毎日');
  if (q.anyWeek) tags.push('今週中');
  return `<li class="qcard${q.type === 'urgent' ? ' is-urgent' : ''}${done ? ' is-done' : ''}">
    <div class="qicon" style="color:${c.color}">${ICON[c.id]}</div>
    <div class="qbody" data-open="${q.id}" role="button" tabindex="0" aria-label="${esc(q.title)} を開く">
      <div class="qtitle">${esc(q.title)}</div>
      <div class="qsub"><span class="stars">${'★'.repeat(q.stars)}</span>${tags.map((t) => `<span>${t}</span>`).join('')}<span class="reward">EXP +${exp}・コイン +${coins}</span></div>
    </div>
    <div class="qside">
      ${done ? '<span class="owned">完了済み</span>' : `<button class="btn-game${q.type === 'urgent' ? ' red' : ''}" data-done="${q.id}">完了</button>`}
      ${done && !q.repeat ? '' : `<button class="qdel" data-del="${q.id}">${q.repeat ? '繰り返しを停止' : '削除'}</button>`}
    </div>
  </li>`;
}
function deadlineOf(q) {
  if (q.type === 'urgent') return '今日中';
  if (q.repeat) return '毎日';
  if (q.anyWeek) return `今週中（〜${fmtDay(addDays(q.anyWeek, 6))}）`;
  return q.date === today() ? '今日' : fmtDay(q.date);
}
function openRequest(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  const c = cat(q.cat);
  const done = isDoneToday(q);
  const { exp, coins } = rewardFor(q, state.tailwind > 0 && !done);
  const buttons = [{ label: '閉じる', cls: 'close' }];
  if (!done && !q.tut)
    buttons.push({
      label: '書き直す',
      cls: 'brass',
      onClick() {
        setTimeout(() => openAddQuest({ edit: q }), 0);
      },
    });
  if (!done && isToday(q))
    buttons.push({
      label: 'クエストクリア',
      cls: q.type === 'urgent' ? 'red' : 'green',
      onClick(root) {
        const paper = $('.req', root);
        const mark = document.createElement('span');
        mark.className = 'stamp-mark';
        mark.className = 'stamp-mark quest-clear';
        mark.innerHTML = '<img src="images/quest-clear.svg" alt="QUEST CLEAR">';
        paper.appendChild(mark);
        Sound.sfx('stamp');
        $$('#modalActions button').forEach((b) => (b.disabled = true));
        setTimeout(() => {
          completeQuest(q.id, mark);
          nextModal();
        }, 700);
        return false;
      },
    });
  showModal(
    `<div class="req">
      <span class="qp-orn tl" aria-hidden="true"></span><span class="qp-orn tr" aria-hidden="true"></span><span class="qp-orn bl" aria-hidden="true"></span><span class="qp-orn br" aria-hidden="true"></span>
      <div class="req-top"><span class="req-kind">${QTYPES[q.type].name}クエスト</span><span class="req-stamp">★${q.stars}</span></div>
      <h2 class="req-title">${esc(q.title)}</h2>
      <p class="req-sub">${c.name}のクエスト${done ? '　<b>完了済み</b>' : ''}</p>
      <div class="req-art" style="color:${c.color}">${ICON[c.id]}</div>
      <div class="req-div" aria-hidden="true"></div>
      <dl class="req-info">
        <dt>報酬</dt><dd>EXP +${exp}・コイン +${coins}</dd>
        <dt>期限</dt><dd>${deadlineOf(q)}</dd>
        <dt>ジャンル</dt><dd>${c.name}（${c.desc}）</dd>
        <dt>難しさ</dt><dd class="req-stars">${'★'.repeat(q.stars)}<span>${'★'.repeat(8 - q.stars)}</span></dd>
      </dl>
      <div class="req-div is-end" aria-hidden="true"></div>
    </div>`,
    { cls: 'request-card', buttons },
  );
}
function restCard() {
  const done = restDoneToday();
  return `<li class="qcard is-rest${done ? ' is-done' : ''}">
    <div class="qicon" style="color:#bfe6e0">${ICON.rest}</div>
    <div class="qbody"><div class="qtitle">今日はゆっくり休む</div>
      <div class="qsub"><span>タップで完了。休むことも大切です。</span><span class="reward">EXP +10・コイン +5・次の EXP 2倍</span></div></div>
    <div class="qside">${done ? '<span class="owned">完了済み</span>' : '<button class="btn-game green" data-rest>休む</button>'}</div>
  </li>`;
}
const sortQ = (list) => [...list].sort((a, b) => isDoneToday(a) - isDoneToday(b) || b.stars - a.stars);

function renderSheet() {
  if (Date.now() < stampingUntil) {
    clearTimeout(renderSheet.later);
    renderSheet.later = setTimeout(renderSheet, stampingUntil - Date.now() + 30);
    return;
  }
  const tp = parseDay(today());
  $('#dateBanner').textContent = `${tp.getFullYear()}/${pad(tp.getMonth() + 1)}/${pad(tp.getDate())}（${WEEKDAYS[tp.getDay()]}）`;
  $$('#sheetTabs .stab').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === sheetTab));
  const box = $('#sheetContent');
  $('.quest-board').classList.toggle('is-wood', sheetTab === 'today');
  if (sheetTab === 'today') box.innerHTML = sheetToday();
  if (sheetTab === 'week') box.innerHTML = sheetWeek();
  if (sheetTab === 'memo') box.innerHTML = sheetMemo();
}

const tiltOf = (id) => ((([...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 7) - 3) * 0.7).toFixed(1);
function noteCard(q) {
  const c = cat(q.cat);
  const { exp, coins } = rewardFor(q, state.tailwind > 0);
  return `<li class="note qp${q.type === 'urgent' ? ' is-urgent' : ''}${q.tut ? ' is-tut' : ''}${q.id === pinnedNew ? ' pin-in' : ''}" style="--tilt:${tiltOf(q.id)}deg" data-note="${q.id}">
    <span class="pin" aria-hidden="true"></span>
    <button class="note-body" data-open="${q.id}" aria-label="${esc(q.title)}（難しさ ${q.stars}）を開く">
      <span class="qp-orn tl" aria-hidden="true"></span><span class="qp-orn tr" aria-hidden="true"></span><span class="qp-orn bl" aria-hidden="true"></span><span class="qp-orn br" aria-hidden="true"></span>
      <span class="qp-stars" aria-hidden="true">${'★'.repeat(q.stars)}</span>
      <span class="qp-kind">${QTYPES[q.type].name}・${c.name}</span>
      <span class="note-title">${esc(q.title)}</span>
      <span class="qp-art" aria-hidden="true">${ICON[c.id]}</span>
      <span class="qp-info"><span><i>報酬</i>EXP +${exp}・コイン +${coins}</span><span><i>期限</i>${deadlineOf(q)}</span></span>
    </button>
    ${q.tut ? '' : `<button class="note-del" data-del="${q.id}" aria-label="${esc(q.title)} を削除">×</button>`}
  </li>`;
}
function restNote() {
  if (restDoneToday()) return '';
  return `<li class="note qp is-rest" style="--tilt:-1.2deg">
    <span class="pin" aria-hidden="true"></span>
    <button class="note-body" data-rest aria-label="宿屋で休む">
      <span class="qp-orn tl" aria-hidden="true"></span><span class="qp-orn tr" aria-hidden="true"></span><span class="qp-orn bl" aria-hidden="true"></span><span class="qp-orn br" aria-hidden="true"></span>
      <span class="qp-stars" aria-hidden="true">☾</span>
      <span class="qp-kind">休息</span>
      <span class="note-title">宿屋で休む</span>
      <span class="qp-art" aria-hidden="true">${ICON.rest}</span>
      <span class="qp-info"><span><i>報酬</i>EXP +10・コイン +5</span><span><i>効果</i>次のクエストの EXP 2倍</span></span>
    </button>
  </li>`;
}
let pinnedNew = null;
function sheetToday() {
  const qs = todayQuests();
  const open = (list) => list.filter((q) => !isDoneToday(q)).sort((x, y) => (y.tut ? 1 : 0) - (x.tut ? 1 : 0) || (x.tut || 0) - (y.tut || 0) || y.stars - x.stars);
  const urgent = open(qs.filter((q) => q.type === 'urgent'));
  const daily = open(qs.filter((q) => q.type === 'daily'));
  const weekly = open(qs.filter((q) => q.type === 'weekly'));
  const done = qs.filter(isDoneToday);
  const sec = (title, list, extra = '') =>
    list.length || extra ? `<div class="board-sec"><h3 class="plaque">${title}</h3><ul class="notes">${list.map(noteCard).join('')}${extra}</ul></div>` : '';
  const buff = state.tailwind > 0 ? `<div class="buff">休息ボーナス：次のクエストの EXP が <b>2倍</b>（あと${state.tailwind}回）</div>` : '';
  const blank = `<li class="note is-blank" style="--tilt:0.8deg"><button class="note-body" data-add="daily"><span class="note-icon">${QUILL}</span><span class="note-title">クエストを書く</span></button></li>`;
  const tray = done.length || restDoneToday()
    ? `<details class="done-tray"><summary><span class="tray-stack" aria-hidden="true"></span>今日の達成　<b>${done.length + (restDoneToday() ? 1 : 0)}</b> 枚</summary>
        <ul>${done.map((q) => `<li><span class="mini-stamp">CLEAR</span>${esc(q.title)}</li>`).join('')}${restDoneToday() ? '<li><span class="mini-stamp">休息</span>宿屋で休んだ</li>' : ''}</ul></details>`
    : '';
  pinnedNew = null;
  return `${buff}
    ${sec('緊急', urgent)}
    ${sec('通常', [...daily, ...weekly], blank + restNote())}
    ${tray}
    <p class="sheet-note">今日のクエストは、日付が変わると片づきます。<br>「毎日繰り返す」にしたものは、次の日も貼り出されます。</p>`;
}
const QUILL = svg('<path class="ico-line" d="M20 3C12 4 7 9 5 17 M20 3c-1 6-5 10-11 11 M5 17l-1 4 M9 21h11"/>');

// はんこを押す → 依頼書が冒険日誌へ飛んでいく
let stampingUntil = 0; // はんこの演出中は、掲示板を書き直さない
function stampNote(note, id) {
  if (!note || note.classList.contains('is-stamped')) return;
  stampingUntil = Date.now() + 1400;
  note.classList.add('is-stamped');
  note.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const mark = document.createElement('span');
  mark.className = 'stamp-mark quest-clear';
  mark.innerHTML = '<img src="images/quest-clear.svg" alt="QUEST CLEAR">';
  note.appendChild(mark);
  Sound.sfx('stamp');
  setTimeout(() => completeQuest(id, mark), 650);
}
// 最初のクエストを自動で達成にする
function autoTut(n) {
  const q = state.quests.find((x) => x.tut === n && !x.done.length);
  if (!q) return;
  const note = $(`[data-note="${q.id}"]`);
  if (note && note.offsetParent) stampNote(note, q.id);
  else completeQuest(q.id, document.body);
}
function seedStarter() {
  if (state.starterSeeded) return;
  state.starterSeeded = true;
  const t = today();
  [
    [1, 'ホームの巻物を開く', 1],
    [2, '自分のクエストを1つ書く', 2],
    [3, 'この紙を開いてクリアする', 1],
  ].forEach(([n, title, stars]) => state.quests.push({ id: uid(), tut: n, title, type: 'daily', cat: 'life', stars, date: t, done: [], created: t }));
  save();
}

// 宿屋で休む：夜になって、朝が来る
function innSequence(btn) {
  if (restDoneToday() || $('.inn-overlay')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ov = document.createElement('div');
  ov.className = 'inn-overlay';
  ov.setAttribute('role', 'status');
  ov.innerHTML = `<div class="inn-icon">${ICON.rest}</div><p class="inn-text">おやすみなさい</p>`;
  document.body.appendChild(ov);
  Sound.sfx('night');
  requestAnimationFrame(() => ov.classList.add('is-night'));
  const t1 = reduce ? 400 : 1900;
  const t2 = reduce ? 400 : 1300;
  setTimeout(() => {
    ov.classList.add('is-morning');
    ov.querySelector('.inn-icon').innerHTML = ICON.sun;
    ov.querySelector('.inn-text').textContent = 'ゆっくり休めました';
    Sound.sfx('morning');
  }, t1);
  setTimeout(() => {
    ov.classList.add('is-out');
    completeRest(btn);
    renderSheet();
  }, t1 + t2);
  setTimeout(() => ov.remove(), t1 + t2 + 800);
}

function sheetWeek() {
  const sun = addDays(sundayOf(today()), weekOffset * 7);
  const t = today();
  const weekly = state.quests.filter((q) => q.type === 'weekly');
  const wq = (q, dateKey) => {
    const done = dateKey ? q.done.includes(dateKey) : q.done.length > 0;
    return `<div class="wq${done ? ' is-done' : ''}"><i class="cat-dot" style="background:${cat(q.cat).color}"></i><span class="wq-title" title="${esc(q.title)}">${esc(q.title)}</span><span class="stars">★${q.stars}</span>${done ? '' : `<button data-del="${q.id}" aria-label="消す">×</button>`}</div>`;
  };
  let cells = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(sun, i);
    const past = d < t;
    const list = weekly.filter((q) => q.date === d);
    cells += `<div class="wday${d === t ? ' is-today' : ''}${past ? ' is-past' : ''}">
      <div class="wday-head"><b style="${i === 0 ? 'color:#b8452f' : i === 6 ? 'color:#3f6aa8' : ''}">${WEEKDAYS[i]}</b><small>${parseDay(d).getMonth() + 1}/${parseDay(d).getDate()}</small>${d === t ? '<span class="today-tag">今日</span>' : ''}</div>
      <div class="wday-body">${list.map((q) => wq(q, d)).join('')}${past ? (list.length ? '' : '<small class="fine">なし</small>') : `<button class="wadd" data-wadd="${d}">＋ 追加</button>`}</div>
    </div>`;
  }
  const any = weekly.filter((q) => q.anyWeek === sun);
  cells += `<div class="wday anytime"><div class="wday-head"><b>今週中</b><small>この週のあいだ「今日」に表示されます</small></div>
    <div class="wday-body">${any.map((q) => wq(q, null)).join('')}<button class="wadd" data-wany="${sun}">＋ 追加</button></div></div>`;
  return `<div class="week-nav"><button class="${weekOffset === 0 ? 'is-on' : ''}" data-woff="0">今週</button><span>${fmtDay(sun)} 〜 ${fmtDay(addDays(sun, 6))}</span><button class="${weekOffset === 1 ? 'is-on' : ''}" data-woff="1">来週</button></div>
    <div class="week-grid">${cells}</div>
    <p class="sheet-note">追加したクエストは、その日になると「今日」に表示されます。</p>`;
}

function sheetMemo() {
  const memos = [...state.memos].reverse();
  return `<p class="sheet-note" style="margin:0 0 10px">忘れたくないことを書いておけます。<b>日付が変わっても消えません。</b></p>
    <form class="memo-form" id="memoForm"><input type="text" id="memoInput" maxlength="80" placeholder="例：〇〇さんの誕生日は3月" autocomplete="off"><button class="btn-game" type="submit">追加</button></form>
    ${memos.length ? `<div class="memo-list">${memos.map((m) => `<div class="memo"><span class="memo-text">${esc(m.text)}</span><span class="memo-actions"><button data-memoq="${m.id}">クエストにする</button><button data-memodel="${m.id}">削除</button></span></div>`).join('')}</div>` : '<p class="qempty" style="text-align:center">メモはまだありません。</p>'}`;
}

/* --- クエストを書く --- */
function openAddQuest(preset = {}) {
  const ed = preset.edit || null;
  if (ed) preset = { ...ed };
  const f = {
    title: preset.title || '',
    type: preset.type || 'daily',
    repeat: !!preset.repeat,
    cat: preset.cat || 'life',
    stars: preset.stars || 3,
    date: preset.date || null,
    anyWeek: preset.anyWeek || null,
  };
  const sun = preset.sun || (f.date ? sundayOf(f.date) : f.anyWeek || sundayOf(today()));
  if (f.type === 'weekly' && !f.date && !f.anyWeek) f.date = today() >= sun ? today() : sun;
  const t = today();
  showModal(
    `<div class="modal-head">${ed ? 'クエストを書き直す' : 'クエストを追加'}</div>
     <div class="form">
       <label>クエスト名<input type="text" id="qName" maxlength="40" value="${esc(f.title)}" placeholder="例：レポートを1ページ書く" autocomplete="off"></label>
       <div class="field">種類
         <div class="pick-row" id="pType">
           ${Object.entries(QTYPES).map(([k, v]) => `<button type="button" class="pick${k === 'urgent' ? ' urgent' : ''}" data-v="${k}">${v.name}<small>${v.desc}</small></button>`).join('')}
         </div>
       </div>
       <div id="typeExtra"></div>
       <div class="field">ジャンル（冒険日誌のカレンダーに反映されます）
         <div class="pick-row cats" id="pCat">
           ${CATS.map((c) => `<button type="button" class="pick" data-v="${c.id}" style="--c:${c.color}"><span style="color:${c.color}">${ICON[c.id]}</span>${c.name}</button>`).join('')}
         </div>
         <span class="hint" id="catDesc"></span>
       </div>
       <div class="field">難しさ
         <div class="star-picker" id="pStars">${Array.from({ length: 8 }, (_, i) => `<button type="button" data-v="${i + 1}" aria-label="★${i + 1}">★</button>`).join('')}<span class="star-label" id="starLabel"></span></div>
       </div>
     </div>`,
    {
      wide: true,
      buttons: [
        { label: 'キャンセル' },
        {
          label: ed ? '保存' : '追加',
          cls: 'green',
          onClick(root) {
            const name = $('#qName', root);
            f.title = name.value.trim();
            if (!f.title) {
              name.focus();
              name.placeholder = 'クエスト名を入力してください';
              return false;
            }
            if (f.type === 'weekly' && !f.date && !f.anyWeek) {
              toast('曜日を選んでください');
              return false;
            }
            const q = { title: f.title, type: f.type, cat: f.cat, stars: f.stars };
            if (f.type === 'daily') {
              q.repeat = f.repeat;
              q.date = f.repeat ? null : t;
            } else if (f.type === 'urgent') q.date = t;
            else if (f.anyWeek) q.anyWeek = f.anyWeek;
            else q.date = f.date;
            if (ed) {
              const cur = state.quests.find((x) => x.id === ed.id);
              if (cur) {
                ['repeat', 'date', 'anyWeek'].forEach((k) => delete cur[k]);
                Object.assign(cur, q);
              }
              toast(`「${q.title}」を書き直しました`);
            } else addQuest(q);
            if (preset.memoId) state.memos = state.memos.filter((m) => m.id !== preset.memoId);
            save();
            if (f.type === 'weekly' && q.date !== t && !q.anyWeek) sheetTab = 'week';
            renderSheet();
            renderScroll();
          },
        },
      ],
      onOpen(root) {
        const sync = () => {
          $$('#pType .pick', root).forEach((b) => b.classList.toggle('is-on', b.dataset.v === f.type));
          $$('#pCat .pick', root).forEach((b) => b.classList.toggle('is-on', b.dataset.v === f.cat));
          $('#catDesc', root).textContent = `${cat(f.cat).name}：${cat(f.cat).desc}`;
          $$('#pStars button', root).forEach((b) => b.classList.toggle('on', +b.dataset.v <= f.stars));
          const r = rewardFor({ stars: f.stars, type: f.type }, false);
          $('#starLabel', root).innerHTML = `★${f.stars}　<b>EXP +${r.exp}</b>・コイン +${r.coins}`;
          const extra = $('#typeExtra', root);
          if (f.type === 'daily') {
            extra.innerHTML = `<label class="check"><input type="checkbox" id="qRepeat" ${f.repeat ? 'checked' : ''}> 毎日繰り返す</label>`;
          } else if (f.type === 'weekly') {
            extra.innerHTML = `<div class="field">曜日（${fmtDay(sun)}からの週）
              <div class="pick-row days" id="pDay">${Array.from({ length: 7 }, (_, i) => {
                const d = addDays(sun, i);
                return `<button type="button" class="pick" data-v="${d}" ${d < t ? 'disabled' : ''}>${WEEKDAYS[i]}<small>${parseDay(d).getDate()}日</small></button>`;
              }).join('')}<button type="button" class="pick" data-v="any">今週中<small>いつでも</small></button></div></div>`;
            $$('#pDay .pick', root).forEach((b) => b.classList.toggle('is-on', b.dataset.v === 'any' ? !!f.anyWeek : b.dataset.v === f.date));
          } else {
            extra.innerHTML = '<p class="hint" style="margin:0">今日中にやりたいこと。いちばん上に表示され、報酬が1.5倍になります。</p>';
          }
        };
        root.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-v]');
          if (!b) return;
          const group = b.parentElement.id;
          if (group === 'pType') {
            f.type = b.dataset.v;
            if (f.type === 'weekly' && !f.date && !f.anyWeek) f.date = t >= sun ? t : sun;
          }
          if (group === 'pCat') f.cat = b.dataset.v;
          if (group === 'pStars') f.stars = +b.dataset.v;
          if (group === 'pDay') {
            if (b.dataset.v === 'any') {
              f.anyWeek = sun;
              f.date = null;
            } else {
              f.date = b.dataset.v;
              f.anyWeek = null;
            }
          }
          sync();
        });
        root.addEventListener('change', (e) => {
          if (e.target.id === 'qRepeat') f.repeat = e.target.checked;
        });
        sync();
        const name = $('#qName', root);
        name.onkeydown = (e) => {
          if (e.key === 'Enter' && !e.isComposing) $('#modalActions [data-mi="1"]').click();
        };
        setTimeout(() => name.focus(), 60);
      },
    },
  );
}

/* =========================================================
   冒険日誌（その日の「ジャンル」を紋章で）
   ========================================================= */
let emblemUid = 0;
function dayInfo(entries) {
  const sum = {};
  entries.forEach((e) => (sum[e.cat] = (sum[e.cat] || 0) + (e.stars || 1)));
  const ranked = Object.entries(sum).sort((a, b) => b[1] - a[1]);
  const main = cat(ranked[0][0]);
  const second = ranked[1] && ranked[1][1] >= ranked[0][1] * 0.7 ? cat(ranked[1][0]) : null;
  const others = ranked.slice(second ? 2 : 1).map(([id]) => cat(id));
  const label = second ? `${main.name}と${second.name}の日` : `${main.name}の日`;
  return { main, second, others, label };
}
const nestIcon = (id, x, y, s, color) => ICON[id].replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" style="color:${color}" `);
function emblemSVG(entries) {
  const { main, second } = dayInfo(entries);
  const id = `em${++emblemUid}`;
  const n = Math.min(entries.length, 8);
  let dots = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i - (n - 1) / 2) * Math.PI) / 9;
    dots += `<circle cx="${(Math.cos(a) * 27).toFixed(1)}" cy="${(Math.sin(a) * 27).toFixed(1)}" r="2.2" fill="#f5d34a"/>`;
  }
  return svg(
    `<defs><radialGradient id="${id}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="${main.color}"/><stop offset="1" stop-color="${main.color}" stop-opacity=".75"/></radialGradient></defs>
    <circle r="24" fill="#1e1712"/><circle r="22" fill="url(#${id})" stroke="#c9a46a" stroke-width="2"/>
    ${nestIcon(main.id, -12, -12, 24, '#fffaf0')}
    ${second ? `<circle cx="16" cy="16" r="10" fill="${second.color}" stroke="#1e1712" stroke-width="2.5"/>${nestIcon(second.id, 9.5, 9.5, 13, '#fffaf0')}` : ''}
    ${dots}`,
    '-30 -30 60 60',
  );
}
const restMoon = () => svg('<path fill="currentColor" opacity=".3" d="M3 -9a9 9 0 1 0 6 15A7.2 7.2 0 0 1 3 -9Z" transform="scale(.75)"/>', '-30 -30 60 60');

let calMonth = monthKey();
let selectedDay = today();
const logByDay = () => {
  const m = {};
  state.log.forEach((e) => (m[e.d] = m[e.d] || []).push(e));
  return m;
};
function weekOracleState(sun) {
  const end = addDays(sun, 6);
  if (!state.firstOpen || end < state.firstOpen) return 'none';
  if (state.letters['w:' + sun]) return 'read';
  return today() < end && !testMode ? 'locked' : 'ready';
}
function monthOracleState(mk) {
  const [y, m] = mk.split('-').map(Number);
  const last = dayKey(new Date(y, m, 0));
  if (!state.firstOpen || last < state.firstOpen) return 'none';
  if (state.letters['m:' + mk]) return 'read';
  if (today() >= last || testMode || (mk === monthKey() && state.chapterPending)) return 'ready';
  return 'locked';
}
const sealIcon = (st) => (st === 'locked' ? ICON.lock : st === 'read' ? ICON.seal : ICON.letter);

function renderJournal() {
  const [y, m] = calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const last = dayKey(new Date(y, m, 0));
  const byDay = logByDay();
  const t = today();
  $('#monthLabel').innerHTML = `<small>${y}年</small>${m}月`;
  const monthDays = Object.keys(byDay).filter((d) => d.startsWith(calMonth)).length;
  $('#bookSub').textContent = monthDays ? `記録のある日：${monthDays}日` : 'クエストを完了すると、ここに記録されます';
  const firstMonth = state.firstOpen ? monthKey(state.firstOpen) : monthKey();
  $('#prevMonth').disabled = calMonth <= firstMonth;
  $('#nextMonth').disabled = calMonth >= monthKey();

  let html = `<div class="cal-row cal-head">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}<span class="wk-label">週の<br>まとめ</span></div>`;
  let cur = dayKey(new Date(y, m - 1, 1 - first.getDay()));
  while (cur <= last) {
    const sun = cur;
    let row = '';
    for (let i = 0; i < 7; i++) {
      const inMonth = cur.startsWith(calMonth);
      const entries = byDay[cur] || [];
      let inner = '';
      if (inMonth) {
        if (entries.length) {
          const info = dayInfo(entries);
          inner = `<span class="emblem${cur === newEmblemDay ? ' is-new' : ''}">${emblemSVG(entries)}</span><span class="day-label" style="color:${info.main.color};filter:brightness(.75)">${info.label}</span>${info.others.length ? `<span class="cat-dots">${info.others.map((c) => `<i style="background:${c.color}"></i>`).join('')}</span>` : ''}`;
        } else if (cur < t && state.firstOpen && cur >= state.firstOpen) {
          inner = `<span class="emblem" style="color:#9c8c78">${restMoon()}</span>`;
        }
      }
      row += `<button class="day${inMonth ? '' : ' is-out'}${cur === t ? ' is-today' : ''}${cur === selectedDay && inMonth ? ' is-sel' : ''}" data-day="${cur}" ${inMonth ? '' : 'tabindex="-1" aria-hidden="true"'}><span class="day-num">${parseDay(cur).getDate()}</span>${inner}</button>`;
      cur = addDays(cur, 1);
    }
    const st = weekOracleState(sun);
    row += `<div class="week-oracle">${st === 'none' ? '' : `<button class="seal-btn is-${st}" data-week="${sun}" aria-label="週のふりかえり">${sealIcon(st)}</button>`}</div>`;
    html += `<div class="cal-row">${row}</div>`;
  }
  $('#calendar').innerHTML = html;
  newEmblemDay = null;

  const mst = monthOracleState(calMonth);
  $('#monthOracle').innerHTML =
    mst === 'none'
      ? ''
      : `<span><b>月のふりかえり</b>　${mst === 'locked' ? '月末に届きます' : mst === 'ready' ? '届いています' : '確認済み'}</span><button class="seal-btn is-${mst}" data-month="${calMonth}" aria-label="月のふりかえり">${sealIcon(mst)}</button>`;

  renderDayDetail(byDay);
  renderMonthStats(byDay);
  renderLegend();
}

function renderDayDetail(byDay) {
  const entries = byDay[selectedDay] || [];
  const t = today();
  let body;
  if (entries.length) {
    const info = dayInfo(entries);
    body = `<div class="detail-title">${emblemSVG(entries)}<span style="color:${info.main.color}">${info.label}</span></div>`;
    body += entries
      .map((e) => {
        const c = cat(e.cat);
        return `<div class="detail-item"><span><span style="color:${c.color};width:18px;display:inline-flex">${ICON[c.id]}</span>${esc(e.t)}</span><span>★${e.stars}　EXP+${e.exp}</span></div>`;
      })
      .join('');
  } else if (selectedDay < t && state.firstOpen && selectedDay >= state.firstOpen) body = '<p class="note">記録はありません。</p>';
  else if (selectedDay < t) body = '<p class="note">利用を始める前の日です。</p>';
  else if (selectedDay === t) body = '<p class="note">今日の記録はまだありません。</p>';
  else body = '<p class="note">まだ先の日です。</p>';
  const box = $('#dayDetail');
  box.innerHTML = `<h3>${fmtDay(selectedDay)} の記録</h3>${body}`;
  // 別の日を選んだときは、文字が書き込まれるように見せる
  const changed = box.dataset.day && box.dataset.day !== selectedDay;
  box.classList.remove('is-inked');
  if (changed) {
    void box.offsetWidth;
    box.classList.add('is-inked');
  }
  box.dataset.day = selectedDay;
}

function renderMonthStats(byDay) {
  const count = {};
  Object.entries(byDay)
    .filter(([d]) => d.startsWith(calMonth))
    .forEach(([, list]) => list.forEach((e) => (count[e.cat] = (count[e.cat] || 0) + 1)));
  const max = Math.max(1, ...Object.values(count));
  const rows = CATS.filter((c) => count[c.id])
    .map((c) => `<div class="stat-row"><span style="color:${c.color}">${ICON[c.id]}</span><span>${c.name}</span><span class="stat-bar"><span style="width:${(count[c.id] / max) * 100}%;background:${c.color}"></span></span><small>${count[c.id]}回</small></div>`)
    .join('');
  $('#monthStats').innerHTML = `<h3>この月の記録</h3>${rows || '<p class="note">まだ記録はありません。</p>'}`;
}

function renderLegend() {
  $('#legendBox').innerHTML = `<div class="legend">${CATS.map((c) => `<div class="legend-item"><span style="color:${c.color}">${ICON[c.id]}</span><span>${c.name}の日<small>${c.desc}</small></span></div>`).join('')}</div>
    <p class="fine" style="margin-top:10px">その日に完了したクエストのジャンルで決まります。金色の点は、完了した数です。</p>`;
}

/* =========================================================
   冒険日誌の本・会話の窓
   - turnJournalPage(delta)：月を変えるとき、本のページをめくる
     見開き：次の月は右ページが左へ、前の月は左ページが右へめくれる
     1ページずつ（スマホ）：カレンダーのページがめくれて入れ替わる
   - say(lines, opts)：画面下の会話の窓に、1行ずつ文字を出す
     opts.label（窓の上の札）・opts.icon（ICON の名前）・opts.onStart（表示が始まるとき）
     すべての行を読み終えると Promise が解決される
   ========================================================= */
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ページの写し（id は重ならないように外す。SVG の中の id は模様に使うので残す）
function copyPage(page) {
  const c = page.cloneNode(true);
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((el) => {
    if (!el.closest('svg')) el.removeAttribute('id');
  });
  c.querySelectorAll('.is-inked, .is-new').forEach((el) => el.classList.remove('is-inked', 'is-new')); // 写しでは演出をくり返さない
  return c;
}
// 本の上に、ページと同じ大きさの紙を置く
function pagePiece(page, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;
  Object.assign(el.style, {
    left: page.offsetLeft + 'px',
    top: page.offsetTop + 'px',
    width: page.offsetWidth + 'px',
    height: page.offsetHeight + 'px',
  });
  return el;
}
function leafFace(content, back) {
  const f = document.createElement('div');
  f.className = 'leaf-face' + (back ? ' is-back' : '');
  f.appendChild(content);
  f.insertAdjacentHTML('beforeend', '<span class="leaf-shade"></span>');
  return f;
}

let pageTurnEnd = null;
function turnJournalPage(delta) {
  if (pageTurnEnd) pageTurnEnd(); // めくっている途中なら、すぐに終わらせる
  const spread = $('#tomeSpread');
  const left = $('#book');
  const right = $('#tomeRight');
  if (reducedMotion() || $('#view-journal').hidden) {
    renderJournal();
    return;
  }
  const facing = Math.abs(left.offsetTop - right.offsetTop) < 4; // 見開きで表示しているか
  const fwd = delta > 0;
  const oldL = copyPage(left);
  const oldR = copyPage(right);
  renderJournal();
  const pieces = [];
  let leaf;
  if (facing) {
    // 下に残る古いページ（めくった紙が重なるまで見せておく）
    const under = pagePiece(fwd ? left : right, 'leaf-under');
    under.appendChild(fwd ? oldL : oldR);
    leaf = pagePiece(fwd ? right : left, 'tome-leaf ' + (fwd ? 'is-fwd' : 'is-bwd'));
    leaf.append(leafFace(fwd ? oldR : oldL, false), leafFace(copyPage(fwd ? left : right), true));
    pieces.push(under, leaf);
  } else if (fwd) {
    // 古いカレンダーがめくれていき、下から新しい月が出てくる
    leaf = pagePiece(left, 'tome-leaf is-lift');
    leaf.append(leafFace(oldL, false));
    pieces.push(leaf);
  } else {
    // 前の月のページが戻ってきて、上に重なる
    const under = pagePiece(left, 'leaf-under');
    under.appendChild(oldL);
    leaf = pagePiece(left, 'tome-leaf is-drop');
    leaf.append(leafFace(copyPage(left), false));
    pieces.push(under, leaf);
  }
  spread.append(...pieces);
  spread.classList.add('is-turning');
  let timer;
  const end = () => {
    clearTimeout(timer);
    pieces.forEach((p) => p.remove());
    spread.classList.remove('is-turning');
    pageTurnEnd = null;
  };
  pageTurnEnd = end;
  leaf.addEventListener('animationend', (e) => e.target === leaf && end());
  timer = setTimeout(end, 1400); // 念のため
}

/* --- 会話の窓 --- */
const Say = (() => {
  const queue = [];
  let cur = null; // 表示中：{ lines, opts, resolve, i }
  let layer, box, label, icon, text, live;
  let chars = [];
  let shown = 0;
  let done = false;
  let timer = null;
  let lastFocus = null;
  const modalBusy = () => !$('#modal').hidden;

  function build() {
    if (layer) return;
    layer = $('#say');
    layer.innerHTML = `
      <div class="say-box" role="dialog" aria-modal="true" aria-label="お知らせ" aria-describedby="sayHint" tabindex="-1">
        <span class="say-label" hidden></span>
        <span class="say-icon" hidden></span>
        <p class="say-text" aria-hidden="true"></p>
        <span class="say-next" aria-hidden="true">▼</span>
        <span class="say-sr" aria-live="polite"></span>
        <span class="say-sr" id="sayHint">タップするか、Enter キーで次へ進みます。</span>
      </div>`;
    box = $('.say-box', layer);
    label = $('.say-label', layer);
    icon = $('.say-icon', layer);
    text = $('.say-text', layer);
    live = $('[aria-live]', layer);
    layer.addEventListener('click', (e) => {
      e.preventDefault();
      advance();
    });
    // 窓が出ている間のキー操作：Enter / Space で進む。Tab は窓の外へ出さない
    document.addEventListener(
      'keydown',
      (e) => {
        if (!cur || layer.hidden) return;
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat) advance();
        } else if (e.key === 'Tab') {
          e.preventDefault();
          box.focus({ preventScroll: true });
        }
      },
      true,
    );
    // モーダルが開いたら窓を隠して待ち、閉じたら続きを出す
    new MutationObserver(() => {
      if (cur) show(!modalBusy());
      else next();
    }).observe($('#modal'), { attributes: true, attributeFilter: ['hidden'] });
  }

  function show(on) {
    if (on && layer.hidden) {
      if (!lastFocus) lastFocus = document.activeElement;
      layer.hidden = false;
      box.focus({ preventScroll: true });
    } else if (!on) layer.hidden = true;
    document.body.classList.toggle('is-saying', on);
  }

  function next() {
    if (cur || modalBusy()) return;
    cur = queue.shift();
    if (!cur) return close();
    cur.i = 0;
    const o = cur.opts;
    label.hidden = !o.label;
    label.textContent = o.label || '';
    icon.hidden = !(o.icon && ICON[o.icon]);
    icon.innerHTML = icon.hidden ? '' : ICON[o.icon];
    box.classList.toggle('has-icon', !icon.hidden);
    show(true);
    box.classList.remove('is-in');
    void box.offsetWidth;
    box.classList.add('is-in');
    if (o.onStart) {
      try {
        o.onStart();
      } catch (e) {
        console.warn(e);
      }
    }
    showLine();
  }

  function showLine() {
    clearTimeout(timer);
    const line = String(cur.lines[cur.i]);
    chars = Array.from(line);
    shown = 0;
    done = false;
    box.classList.remove('is-done');
    text.textContent = '';
    live.textContent = line; // 読み上げは1行まとめて
    if (reducedMotion() || cur.opts.instant) return finishLine();
    const step = () => {
      shown++;
      text.textContent = chars.slice(0, shown).join('');
      if (shown >= chars.length) return finishLine();
      timer = setTimeout(step, /[。、！？]/.test(chars[shown - 1]) ? 150 : 40);
    };
    timer = setTimeout(step, 140);
  }

  function finishLine() {
    clearTimeout(timer);
    text.textContent = chars.join('');
    done = true;
    box.classList.add('is-done');
  }

  // タップ：書いている途中なら全文を出す。出し終わっていれば次の行へ
  function advance() {
    if (!cur) return;
    if (!done) return finishLine();
    Sound.sfx('talk'); // タップして次へ進むときの音
    cur.i++;
    if (cur.i < cur.lines.length) return showLine();
    const fin = cur;
    cur = null;
    fin.resolve();
    if (queue.length && !modalBusy()) next();
    else close();
  }

  function close() {
    clearTimeout(timer);
    show(false);
    text.textContent = '';
    live.textContent = '';
    if (lastFocus && lastFocus !== document.body && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  function say(lines, opts = {}) {
    build();
    const list = (Array.isArray(lines) ? lines : [lines]).filter((l) => l !== null && l !== undefined && l !== '');
    if (!list.length) return Promise.resolve();
    return new Promise((resolve) => {
      queue.push({ lines: list, opts, resolve });
      next();
    });
  }
  return { say, isOpen: () => !!cur };
})();
const say = (lines, opts) => Say.say(lines, opts);

/* =========================================================
   週・月のふりかえり
   ========================================================= */
const ORACLE_SYSTEM = `あなたは自己管理アプリ「冒険日誌」で、ユーザーの1週間（または1か月）のふりかえりを書きます。
ルール：
- 丁寧で落ち着いた「です・ます」調で、短くわかりやすく書く。
- 比喩や大げさな表現、長い前置きは使わない。
- 完了した数で評価しない。記録が少ない期間や休息が多い期間は「しっかり休めたこと」を肯定する。
- クエスト名を具体的に挙げて、取り組んだことを認める。
- どのジャンル（学び・務め・暮らし・絆・鍛錬・創作・休息）が多かったかに触れる。
- 助言、改善案、「もっと」「次は頑張りましょう」などの表現は使わない。
- マークダウン記号や署名は使わない。`;

const entriesBetween = (from, to) => state.log.filter((e) => e.d >= from && e.d <= to);
function summarize(entries) {
  const rest = entries.filter((e) => e.cat === 'rest').length;
  const quests = entries.filter((e) => e.kind !== 'rest');
  const names = [...new Set(quests.map((e) => e.t))];
  const big = [...new Set(quests.filter((e) => e.stars >= 6).map((e) => e.t))];
  const byCat = {};
  entries.forEach((e) => (byCat[e.cat] = (byCat[e.cat] || 0) + 1));
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  return { rest, quests, names, big, byCat, top: topCat ? cat(topCat[0]) : null };
}
function mostCommon(arr) {
  const c = {};
  arr.forEach((x) => (c[x] = (c[x] || 0) + 1));
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best : null;
}
const entriesAsText = (entries) =>
  entries.length ? entries.map((e) => `${fmtDay(e.d)} 「${e.t}」 ジャンル:${cat(e.cat).name} ★${e.stars}`).join('\n') : '（記録なし）';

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
  const lines = [`${name}さん、今週もおつかれさまでした。`];
  if (!entries.length) lines.push('今週は記録がありませんでした。ゆっくり休めたなら、それで十分です。');
  else {
    if (s.top && s.top.id !== 'rest') lines.push(`今週は「${s.top.name}」のクエストが多い1週間でした。`);
    if (s.rest && s.rest >= s.quests.length) lines.push('しっかり休めた1週間でした。休むことも大切なクエストです。');
    else if (s.rest) lines.push(`休息も${s.rest}回とれています。`);
    if (s.names.length) lines.push(`${s.names.slice(0, 3).map((n) => `「${n}」`).join('、')}を完了しました。よく取り組みましたね。`);
    if (s.big.length) lines.push(`特に「${s.big[0]}」は大きな仕事でした。`);
  }
  lines.push(pick(['来週も、自分のペースで進めていきましょう。', 'また気が向いたときに開いてください。']));
  return lines.join('\n');
}
function localMonthLetter(entries) {
  const name = state.settings.name || '旅人';
  const s = summarize(entries);
  const { lv } = levelInfo();
  const lines = [];
  if (!entries.length) lines.push(`${name}さん、今月は記録がありませんでした。休む時間も大切です。`);
  else if (s.top) lines.push(`${name}さん、今月は「${s.top.name}」が中心の1か月でした。`);
  const fav = mostCommon(s.quests.map((e) => e.t));
  if (fav) lines.push(`「${fav[0]}」を${fav[1]}回完了しています。大切にしている習慣なのかもしれません。`);
  if (s.rest) lines.push(`休息も${s.rest}回とれています。`);
  lines.push(`現在はレベル${lv}、称号は「${titleFor(lv)}」です。これまでの記録はずっと残ります。`);
  return lines.join('\n');
}

async function makeLetter(kind, from, to) {
  const entries = entriesBetween(from, to);
  const name = state.settings.name || '旅人';
  if (state.settings.geminiKey) {
    const prompt =
      kind === 'week'
        ? `旅人の名前：${name}\n期間：${fmtDay(from)}〜${fmtDay(to)}\n記録：\n${entriesAsText(entries)}\n\nこの1週間のふりかえりを150〜250字で書いてください。`
        : `旅人の名前：${name}\nレベル：${levelInfo().lv}（称号「${titleFor(levelInfo().lv)}」）\n期間：${fmtDay(from)}〜${fmtDay(to)}\n記録：\n${entriesAsText(entries)}\n\nこの1か月のふりかえりを200〜300字で書いてください。どのジャンルが中心の月だったかと、大切にしていそうな習慣に触れてください。`;
    try {
      return { text: await callGemini(prompt), ai: true };
    } catch (e) {
      console.warn(e);
      toast('AI に接続できなかったため、標準の文章を表示します');
    }
  }
  return { text: kind === 'week' ? localWeekLetter(entries) : localMonthLetter(entries), ai: false };
}
function letterRange(key) {
  if (key.startsWith('w:')) {
    const sun = key.slice(2);
    return { kind: 'week', from: sun, to: addDays(sun, 6), title: `週のふりかえり　${fmtDay(sun)}〜${fmtDay(addDays(sun, 6))}` };
  }
  const mk = key.slice(2);
  const [y, m] = mk.split('-').map(Number);
  return { kind: 'month', from: `${mk}-01`, to: dayKey(new Date(y, m, 0)), title: `月のふりかえり　${y}年${m}月` };
}
function letterBody(key) {
  const r = letterRange(key);
  const s = summarize(entriesBetween(r.from, r.to));
  const L = state.letters[key];
  const cats = CATS.filter((c) => s.byCat[c.id]).map((c) => `<span style="color:${c.color}">${c.name}${s.byCat[c.id]}</span>`).join('　');
  return `${cats ? `<p style="font-weight:800;font-size:.84rem">${cats}</p>` : ''}<div class="letter">${esc(L.text)}</div>${L.ai ? '<p class="fine">この文章は Gemini が作成しました</p>' : ''}`;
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
  showModal(`<div class="modal-head">${r.title}</div><div class="modal-icon">${ICON.letter}</div><div id="letterSlot"><p class="loading">読み込んでいます…</p></div>`, { buttons: [{ label: '閉じる' }] });
  const { text, ai } = await makeLetter(r.kind, r.from, r.to < today() ? r.to : today());
  const bonus = r.kind === 'week' ? 15 : 30;
  state.letters[key] = { text, ai, date: today() };
  if (r.kind === 'month') state.chapterPending = false;
  state.coins += bonus;
  save();
  letterBusy = false;
  Sound.sfx('letter');
  const slot = $('#letterSlot');
  if (slot) slot.innerHTML = `${letterBody(key)}<div class="reward-line"><span>ふりかえりの報酬</span><b>コイン +${bonus}</b></div>`;
  else toast(`ふりかえりが届きました　<b>コイン +${bonus}</b>`, true);
  renderHUD();
  renderJournal();
}

/* =========================================================
   ショップ
   ========================================================= */
let shopTab = 'field';
// 背景が絵のときは、同じ絵柄の家具の絵があるものだけ置く
function decorPlaceable(d) {
  return !ImageStore.bg(d.scene) || !!ImageStore.item(d.id);
}
// 値札などに使う小さな金貨
const SHOP_COIN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="ico-coin"/><path d="M12 7.5 15.5 12 12 16.5 8.5 12Z" class="ico-coin-mark"/></svg>`;
// 品物の状態：sale（売り物）／owned（購入済み）／locked（まだ並んでいない）
function shopState(c) {
  if (state.owned.includes(c.id)) return 'owned';
  if (c.lv && levelInfo().lv < c.lv) return 'locked';
  return 'sale';
}
// 棚に立たせる絵（家具は下ぞろえ、音は小瓶に入れる）
function shelfArt(c) {
  if (c.scene) return ART[c.id]().replace('<svg ', '<svg preserveAspectRatio="xMidYMax meet" ');
  return `<span class="sound-jar"><i></i>${ICON[c.icon]}</span>`;
}
// 棚の一区画：品物と、棚板から下がる値札
function shelfSlot(c) {
  const st = shopState(c);
  const tag =
    st === 'locked'
      ? `<span class="tag is-lock">${ICON.lock}Lv.${c.lv}</span>`
      : st === 'owned'
        ? `<span class="tag is-sold">購入済み</span>`
        : `<span class="tag">${SHOP_COIN}<b>${c.price ? c.price.toLocaleString() : '無料'}</b></span>`;
  const label = st === 'locked' ? `まだ並んでいない品物（Lv.${c.lv} で解放）` : `${c.name}（${st === 'owned' ? '購入済み' : c.price + ' コイン'}）`;
  return `<button class="shelf-item is-${st}" data-item="${c.id}" aria-label="${esc(label)}" title="${esc(st === 'locked' ? '？？？' : c.name)}">
    <span class="si-art${c.scene ? ' is-decor' : ' is-sound'}">${shelfArt(c)}</span>
    <span class="si-tag">${tag}</span></button>`;
}
function decorCard(d) {
  return shelfSlot(d);
}
function soundCard(c) {
  return shelfSlot(c);
}
// 棚（板の上に品物を並べる）
function shelf(list, plaque) {
  return `<div class="shelf">${plaque ? `<div class="shelf-plaque">${plaque}</div>` : ''}<div class="shelf-row">${list.join('')}</div></div>`;
}
function renderShop() {
  $$('#shopTabs .ftab').forEach((b) => b.classList.toggle('is-on', b.dataset.stab === shopTab));
  // カウンターの上：財布・かけらの袋・レベルの札
  const wallet = `<div class="shop-counter"><div class="wallet">
    <span class="purse" title="コイン"><i class="purse-bag"></i><span>コイン</span><b>${state.coins.toLocaleString()}</b></span>
    <span class="purse is-frag" title="環境音のかけら"><i class="purse-bag">${ICON.gem}</i><span>かけら</span><b>${state.fragments}</b></span>
    <span class="lv-plate" title="レベル">Lv.<b>${levelInfo().lv}</b></span></div></div>`;
  let body;
  if (shopTab === 'house' || shopTab === 'field') {
    const list = DECOR.filter((d) => d.scene === shopTab).sort((a, b) => a.price - b.price);
    const n = list.filter((d) => state.owned.includes(d.id)).length;
    body = `<div class="shop-note">${shopTab === 'house' ? '家に置く家具' : '草原に置く飾り'}<small>購入済み ${n}/${list.length}</small></div>${shelf(list.map(decorCard))}`;
  } else if (shopTab === 'sound') {
    body = shelf(SOUNDS.filter((c) => c.cat === 'bgm').map(soundCard), 'BGM') + shelf(SOUNDS.filter((c) => c.cat === 'amb').map(soundCard), '環境音');
  } else {
    // 持ち物：宝箱の中と、称号の札
    const counts = {};
    state.treasures.forEach((t) => (counts[t.name] = (counts[t.name] || 0) + 1));
    counts['環境音のかけら'] = state.fragments;
    const lv = levelInfo().lv;
    const mine = CATALOG.filter((c) => state.owned.includes(c.id));
    body = `<div class="chest"><div class="chest-lid">宝箱</div><div class="chest-in">
      ${Object.entries(TREASURES)
        .map(([name, t]) => `<div class="chest-slot" title="${esc(t.desc)}"><span class="cs-icon">${ICON[t.icon]}</span><span class="cs-name">${esc(name)}</span><b>× ${counts[name] || 0}</b></div>`)
        .join('')}
      ${mine.map((c) => `<button class="chest-slot is-goods" data-item="${c.id}" title="${esc(c.name)}"><span class="cs-icon${c.scene ? ' is-art' : ''}">${c.scene ? ART[c.id]() : ICON[c.icon]}</span><span class="cs-name">${esc(c.name)}</span></button>`).join('')}
      </div><p class="chest-note">宝物は、クエストを完了するとまれに手に入ります。</p></div>
      <div class="title-board"><div class="shelf-plaque">称号</div><div class="title-list">${TITLES.map(([l, t]) => (lv >= l ? `<span class="title-chip">${esc(t)}</span>` : `<span class="title-chip is-locked">？？？（Lv.${l}）</span>`)).join('')}</div></div>`;
  }
  $('#shopBoard').innerHTML = `<div class="shop-room is-${shopTab}">${wallet}<div class="shop-wall">${body}</div></div>`;
}
// 品物をタップしたときの小さな説明
function openShopItem(id) {
  const c = item(id);
  if (!c) return;
  const st = shopState(c);
  const art = c.scene ? `<div class="modal-art shop-art${st === 'locked' ? ' is-locked' : ''}">${ART[id]()}</div>` : `<div class="modal-icon">${ICON[c.icon]}</div>`;
  if (st === 'locked') {
    showModal(`<div class="modal-head">ショップ</div>${art}<h2>？？？</h2><p class="shop-lock-note">${ICON.lock}Lv.${c.lv} で解放</p><p>レベルが上がると、店に並びます。</p>`);
    return;
  }
  const where = c.scene ? (c.scene === 'house' ? '冒険者の家' : '草原') : '';
  const pending = c.scene && !decorPlaceable(c) ? `<p class="pending-note">絵ができたら置かれます</p>` : '';
  const extra = [];
  if (!c.scene && st !== 'owned') extra.push(`<button class="btn-plain" data-sd="preview">試聴する</button>`);
  if (!c.scene && st !== 'owned' && c.frag)
    extra.push(`<button class="btn-plain" data-sd="trade" ${state.fragments < c.frag ? 'disabled' : ''}>${ICON.gem}かけら ${c.frag} 個と交換</button>`);
  let info;
  if (st === 'owned') info = `<p class="shop-owned">購入済み${c.scene ? `｜${where}に${decorPlaceable(c) ? '置いてあります' : '置かれます'}` : ''}</p>`;
  else
    info = `<p class="shop-price">${SHOP_COIN}<b>${c.price ? c.price.toLocaleString() : '無料'}</b>${c.price ? ' コイン' : ''}</p>${
      state.coins < c.price ? `<p class="shop-short">あと ${(c.price - state.coins).toLocaleString()} コイン必要です</p>` : ''
    }`;
  const buttons = [{ label: '閉じる' }];
  if (st === 'owned' && c.scene && decorPlaceable(c)) buttons.push({ label: '見る', cls: 'green', onClick: () => visitScene(c.scene) });
  if (st === 'owned' && !c.scene) buttons.push({ label: '再生', cls: 'green', onClick: () => shopListen(id) });
  if (st === 'sale' && state.coins >= c.price) buttons.push({ label: '購入', cls: 'green', onClick: () => shopPurchase(id, false) });
  showModal(
    `<div class="modal-head">ショップ</div>${art}<h2>${esc(c.name)}</h2><p>${esc(c.desc)}</p>${pending}${info}${extra.length ? `<div class="row-btns shop-extra">${extra.join('')}</div>` : ''}`,
    {
      cls: 'shop-detail',
      buttons,
      onOpen: (body) => {
        // 本文の中のボタン（試聴・かけらとの交換）
        body.onclick = (e) => {
          const b = e.target.closest('[data-sd]');
          if (!b || !body.contains(b) || b.disabled) return;
          if (b.dataset.sd === 'preview') {
            Sound.preview(id);
            toast('試聴中です（数秒で停止します）');
          }
          if (b.dataset.sd === 'trade') {
            body.onclick = null;
            nextModal();
            shopPurchase(id, true);
          }
        };
      },
    },
  );
}
// 購入：品物がきらっと光る演出のあとに buy() を呼ぶ（品物は棚に残る）
function shopPurchase(id, withFragments) {
  $('#modalBody').onclick = null;
  const el = $(`#shopBoard .shelf-item[data-item="${id}"]`);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!el || calm) {
    buy(id, withFragments);
    return;
  }
  // 品物は棚に残し、「購入済み」の札に変わる
  el.classList.add('is-buying');
  burst(el, 14);
  $('#shopBoard .purse')?.classList.add('is-pay');
  setTimeout(() => buy(id, withFragments), 560);
}
// 持っている音をその場で再生する
function shopListen(id) {
  state.sound.master = true;
  if (id.startsWith('bgm')) {
    state.audio.bgm = id;
    state.sound.bgm = true;
  } else {
    if (!state.audio.amb.includes(id)) state.audio.amb.push(id);
    state.sound.amb = true;
  }
  save();
  Sound.sync();
  renderHUD();
  toast('再生しています。右上の🔊で調整できます。');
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
  save();
  Sound.sfx('buy');
  renderShop();
  renderHUD();
  if (c.scene) {
    newDecor = id;
    const where = c.scene === 'house' ? '冒険者の家' : '草原';
    if (decorPlaceable(c))
      showModal(`<div class="modal-head">購入しました</div><div class="modal-art">${ART[id]()}</div><h2>${esc(c.name)}</h2><p>${where}に置きました。</p>`, {
        buttons: [
          { label: '閉じる', onClick: () => { newDecor = id; } },
          { label: '見る', cls: 'green', onClick: () => visitScene(c.scene) },
        ],
      });
    else showModal(`<div class="modal-head">購入しました</div><div class="modal-art">${ART[id]()}</div><h2>${esc(c.name)}</h2><p>絵ができたら、${where}に置かれます。</p>`);
  } else {
    showModal(`<div class="modal-head">購入しました</div><div class="modal-icon">${ICON[c.icon]}</div><h2>${esc(c.name)}</h2><p>右上の🔊から再生できます。</p>`);
  }
}
function visitScene(scene) {
  state.scene = scene;
  save();
  showView('home');
}

/* =========================================================
   設定
   ========================================================= */
function renderSettings() {
  const s = state.settings;
  $('#settingsBoard').innerHTML = `
    <form class="form" id="settingsForm">
      <div class="test-box">${testPanel()}</div>
      <label>プレイヤー名<input type="text" name="name" maxlength="20" value="${esc(s.name)}"></label>
      <label>Gemini API キー（任意）
        <input type="password" name="geminiKey" value="${esc(s.geminiKey)}" placeholder="AIza..." autocomplete="off">
        <span class="hint">入力すると、ふりかえりを AI が書きます。キーはこの端末にだけ保存され、ふりかえりを作るときだけ Google に送られます。</span>
      </label>
      <label>AI のモデル名（ふつうは変更不要）<input type="text" name="model" value="${esc(s.model)}"></label>
      <button class="btn-game green wide" type="submit">保存</button>
      <hr style="border:none;border-top:2px dashed var(--paper-line);opacity:.4;width:100%">
      <div class="row-btns">
        <button type="button" class="btn-plain" id="soundSetBtn">音の設定</button>
        <button type="button" class="btn-plain" id="tutorialBtn">使い方</button>
        <button type="button" class="btn-plain" id="exportBtn">データを書き出す</button>
        <button type="button" class="btn-plain" id="importDataBtn">データを読み込む</button>
        <button type="button" class="btn-plain danger" id="resetBtn">すべてのデータを削除</button>
      </div>
      <p class="fine">データはこの端末のブラウザにだけ保存されます。機種変更のときは「データを書き出す」で保存してください。</p>
      <hr style="border:none;border-top:2px dashed var(--paper-line);opacity:.4;width:100%">
      <div class="field">ホームの背景画像
        <span class="hint">好きな画像をホームの背景にできます。画像はこの端末にだけ保存されます。</span>
      </div>
      ${['field', 'house']
        .map(
          (sc) => `<div class="row-btns" style="align-items:center"><b style="min-width:4em">${sc === 'field' ? '草原' : '家'}</b>
        <button type="button" class="btn-plain" data-bgpick="${sc}">画像を選ぶ</button>
        ${ImageStore.hasCustom(sc) ? `<button type="button" class="btn-plain" data-bgclear="${sc}">元に戻す</button><span class="fine">設定中</span>` : ''}</div>`,
        )
        .join('')}
      <input type="file" id="bgFile" accept="image/*" hidden>
      <hr style="border:none;border-top:2px dashed var(--paper-line);opacity:.4;width:100%">
      <div class="field">音楽・効果音のクレジット
        <span class="hint">「古き丘の調べ」Celtic Whispers — Alexander Nakarada (www.creatorchords.com) Licensed under Creative Commons: By Attribution 4.0</span>
        <span class="hint">「旅立ちのケルティックダンス」Achaidh Cheide ／「星降る夜のハープ」Dream Culture<br>Kevin MacLeod (incompetech.com) Licensed under Creative Commons: By Attribution 4.0<br>https://creativecommons.org/licenses/by/4.0/</span>
        <span class="hint">効果音：Pixabay（クエスト達成・購入の音）、紙の音、会話の窓の音</span>
        <span class="hint">「焚き火」Fireplace Sound loop（OpenGameArt.org, CC0）</span>
      </div>
    </form>`;
}
function testPanel() {
  if (!testMode)
    return `<div class="field">お試しモード
        <span class="hint">コインとレベルを増やして、すべての機能を試せます。終わると、始める前の状態に戻ります。</span></div>
      <div class="row-btns"><button type="button" class="btn-plain" id="testStart">お試しモードを始める</button></div>`;
  const times = [['auto', '自動'], ['morning', '朝'], ['day', '昼'], ['evening', '夕方'], ['night', '夜']];
  return `<div class="field">お試しモード中
      <span class="hint">今の日付：${fmtDay(today())}</span></div>
    <div class="field">時間帯
      <div class="row-btns">${times.map(([k, v]) => `<button type="button" class="btn-plain${(testMode.time || 'auto') === k ? ' is-on' : ''}" data-testtime="${k}">${v}</button>`).join('')}</div></div>
    <div class="row-btns">
      <button type="button" class="btn-plain" id="testNextDay">次の日に進める</button>
      <button type="button" class="btn-plain" id="testCoins">コインを追加</button>
      <button type="button" class="btn-plain danger" id="testEnd">お試しモードを終わる</button>
    </div>`;
}
function startTest() {
  try {
    localStorage.setItem(STORE_KEY + '.backup', JSON.stringify(state));
  } catch (e) {
    toast('お試しモードを始められませんでした');
    return;
  }
  testMode = { time: 'auto', dayOffset: 0 };
  saveTest();
  let exp = 0;
  for (let lv = 1; lv < 12; lv++) exp += stepFor(lv);
  state.exp = Math.max(state.exp, exp);
  state.coins = Math.max(state.coins, 99999);
  state.fragments = Math.max(state.fragments, 50);
  save();
  renderAll();
  toast('お試しモードを始めました');
}
function endTest() {
  confirmModal('お試しモードを終わる', 'お試しモード中の変更はすべて取り消され、始める前の状態に戻ります。', '終わる', () => {
    const backup = localStorage.getItem(STORE_KEY + '.backup');
    if (backup) localStorage.setItem(STORE_KEY, backup);
    localStorage.removeItem(STORE_KEY + '.backup');
    localStorage.removeItem(TEST_KEY);
    location.reload();
  });
}

/* =========================================================
   音の設定パネル
   ========================================================= */
function renderSoundPanel() {
  const S = state.sound;
  const sw = (key, on) => `<button class="switch${on ? ' on' : ''}" data-sw="${key}" role="switch" aria-checked="${on}" aria-label="${key}"></button>`;
  const ownedBgm = SOUNDS.filter((c) => c.cat === 'bgm' && state.owned.includes(c.id));
  const ownedAmb = SOUNDS.filter((c) => c.cat === 'amb' && state.owned.includes(c.id));
  $('#soundPanel').innerHTML = `
    <h3>音の設定</h3>
    <div class="sw-row master"><span>すべての音<small>オフにすると、すべての音が止まります</small></span>${sw('master', S.master)}</div>
    <div class="sw-row"><span>BGM</span>${sw('bgm', S.bgm)}</div>
    <div class="sub-opts${S.bgm && S.master ? '' : ' off'}">
      <div class="track-opts">
        ${ownedBgm.map((c) => `<button class="track-opt${state.audio.bgm === c.id ? ' is-on' : ''}" data-bgm="${c.id}">${esc(c.name)}</button>`).join('')}
        ${LocalTracks.list.map((t) => `<button class="track-opt${state.audio.bgm === 'local:' + t.id ? ' is-on' : ''}" data-bgm="local:${t.id}"><span>${esc(t.name)}</span><small data-unlink="${t.id}" title="削除">✕</small></button>`).join('')}
      </div>
      <div class="slider-row"><span>音量</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.bgmVol}" data-vol="bgmVol" aria-label="BGM音量"></div>
      <button class="btn-plain" id="importBtn" style="margin-top:8px">＋ 端末の音楽を追加</button>
    </div>
    <div class="sw-row"><span>環境音<small>複数同時に再生できます</small></span>${sw('amb', S.amb)}</div>
    <div class="sub-opts${S.amb && S.master ? '' : ' off'}">
      <div class="track-opts">${ownedAmb.map((c) => `<button class="track-opt${state.audio.amb.includes(c.id) ? ' is-on' : ''}" data-amb="${c.id}">${esc(c.name)}</button>`).join('')}</div>
      <div class="slider-row"><span>音量</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.ambVol}" data-vol="ambVol" aria-label="環境音の音量"></div>
    </div>
    <div class="sw-row"><span>効果音<small>完了時の音など</small></span>${sw('sfx', S.sfx)}</div>
    <div class="sub-opts${S.sfx && S.master ? '' : ' off'}">
      <div class="slider-row"><span>音量</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.sfxVol}" data-vol="sfxVol" aria-label="効果音の音量"></div>
    </div>
    <p class="fine">BGM と環境音はショップで追加できます。</p>`;
}
function toggleSoundPanel(open) {
  const p = $('#soundPanel');
  p.hidden = open === undefined ? !p.hidden : !open;
  if (!p.hidden) renderSoundPanel();
}

/* =========================================================
   画面切り替え
   ========================================================= */
// 画面は常に1つずつ（PCでも分割しない）
const isDesktop = () => false;
let currentView = 'home';
let currentPane = 'home';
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
  document.body.dataset.view = name;
  if (name !== 'quest') currentPane = name;
  else if (isDesktop()) currentView = currentPane;
  applyViews();
  toggleSoundPanel(false);
  const target = isDesktop() ? currentPane : currentView;
  if (target === 'home') renderScene();
  if (target === 'journal') renderJournal();
  if (target === 'shop') renderShop();
  if (target === 'settings') renderSettings();
  renderSheet();
  if (!isDesktop()) window.scrollTo({ top: 0 });
}
function renderAll() {
  renderHUD();
  showView(currentView);
}


/* =========================================================
   場所の移動：ホーム → 巻物（クエスト）／地図 → ショップ・冒険日誌
   各場所には「戻る」だけを置く
   ========================================================= */
const PLACE_BACK = { quest: 'home', map: 'home', shop: 'map', journal: 'map', settings: 'home' };
const PLACE_BACK_LABEL = { home: '景色にもどる', map: '地図にもどる' };
function setupPlaces() {
  state.scene = 'field';
  Object.entries(PLACE_BACK).forEach(([view, back]) => {
    const sec = $(`#view-${view}`);
    if (!sec || $('.place-bar', sec)) return;
    const bar = document.createElement('div');
    bar.className = 'place-bar';
    bar.innerHTML = `<button class="back-btn" data-back="${back}"><span aria-hidden="true">‹</span>${PLACE_BACK_LABEL[back]}</button>`;
    sec.prepend(bar);
  });
  document.addEventListener('click', (e) => {
    const back = e.target.closest('[data-back]');
    if (back) {
      showView(back.dataset.back);
      return;
    }
    const go = e.target.closest('.town-place[data-go]');
    if (go) {
      showView(go.dataset.go);
    }
  });
  $('#mapOpen').addEventListener('click', () => {
    showView('map');
  });
  $('#gearBtn').addEventListener('click', () => showView('settings'));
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
  $('#soundBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSoundPanel();
  });

  // ホーム
  if ('ResizeObserver' in window) new ResizeObserver(() => placeScroll()).observe($('#scene'));
  $('#questScroll').addEventListener('click', (e) => {
    openSheet('today');
  });
  $('#hbMsg').addEventListener('click', () => heroTalk());
  $('#heroBtn').addEventListener('click', () => {
    const btn = $('#heroBtn');
    btn.classList.remove('is-hop'); void btn.offsetWidth; btn.classList.add('is-hop');
    heroTalk();
  });
  $('#sceneSwitch').addEventListener('click', () => {
    state.scene = state.scene === 'field' ? 'house' : 'field';
    save();
    Sound.sfx('write');
    renderScene(true);
  });

  // 巻物
  $('#sheetTabs').addEventListener('click', (e) => {
    const b = e.target.closest('.stab');
    if (b && b.dataset.tab !== sheetTab) {
      sheetTab = b.dataset.tab;
      renderSheet();
    }
  });
  $('#sheetContent').addEventListener('keydown', (e) => {
    const o = e.target.closest('[data-open]');
    if (o && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openRequest(o.dataset.open);
    }
  });
  $('#sheetContent').addEventListener('click', (e) => {
    const t = e.target;
    const open = t.closest('[data-open]');
    if (open) return openRequest(open.dataset.open);
    const done = t.closest('[data-done]');
    if (done) {
      const note = done.closest('.note');
      if (note) return stampNote(note, done.dataset.done);
      done.disabled = true;
      return completeQuest(done.dataset.done, done);
    }
    const rest = t.closest('[data-rest]');
    if (rest) {
      rest.disabled = true;
      return innSequence(rest);
    }
    const del = t.closest('[data-del]');
    if (del) {
      const q = state.quests.find((x) => x.id === del.dataset.del);
      if (q)
        confirmModal('クエストを削除', `「${esc(q.title)}」を削除しますか？<br><small class="fine">これまでの記録は冒険日誌に残ります。</small>`, '削除', () => {
          state.quests = state.quests.filter((x) => x.id !== q.id);
          save();
          renderSheet();
          renderScroll();
        });
      return;
    }
    if (t.closest('[data-add]')) return openAddQuest({ type: 'daily' });
    const woff = t.closest('[data-woff]');
    if (woff) {
      weekOffset = +woff.dataset.woff;
      return renderSheet();
    }
    const wadd = t.closest('[data-wadd]');
    if (wadd) return openAddQuest({ type: 'weekly', date: wadd.dataset.wadd });
    const wany = t.closest('[data-wany]');
    if (wany) return openAddQuest({ type: 'weekly', anyWeek: wany.dataset.wany, sun: wany.dataset.wany });
    const mq = t.closest('[data-memoq]');
    if (mq) {
      const m = state.memos.find((x) => x.id === mq.dataset.memoq);
      if (m) openAddQuest({ type: 'daily', title: m.text, memoId: m.id });
      return;
    }
    const md = t.closest('[data-memodel]');
    if (md) {
      state.memos = state.memos.filter((x) => x.id !== md.dataset.memodel);
      save();
      renderSheet();
    }
  });
  $('#sheetContent').addEventListener('submit', (e) => {
    if (e.target.id !== 'memoForm') return;
    e.preventDefault();
    const input = $('#memoInput');
    const text = input.value.trim();
    if (!text) return input.focus();
    state.memos.push({ id: uid(), text, created: today() });
    save();
    Sound.sfx('write');
    renderSheet();
    setTimeout(() => $('#memoInput')?.focus(), 30);
  });

  // 冒険日誌
  const moveMonth = (delta) => {
    const [y, m] = calMonth.split('-').map(Number);
    calMonth = monthKey(dayKey(new Date(y, m - 1 + delta, 1)));
    turnJournalPage(delta); // ページをめくって描き直す
  };
  $('#prevMonth').addEventListener('click', () => moveMonth(-1));
  $('#nextMonth').addEventListener('click', () => moveMonth(1));
  $('#book').addEventListener('click', (e) => {
    const day = e.target.closest('[data-day]');
    if (day && !day.classList.contains('is-out')) {
      selectedDay = day.dataset.day;
      renderJournal();
      if (!matchMedia('(min-width: 1100px)').matches) $('#dayDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    const wk = e.target.closest('[data-week]');
    if (wk) {
      if (weekOracleState(wk.dataset.week) === 'locked') toast(`週のふりかえりは ${fmtDay(addDays(wk.dataset.week, 6))} に届きます`);
      else openLetter('w:' + wk.dataset.week);
      return;
    }
    const mo = e.target.closest('[data-month]');
    if (mo) {
      if (monthOracleState(mo.dataset.month) === 'locked') toast('月のふりかえりは月末に届きます（レベルが5上がるごとにも届きます）');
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
    // 棚の品物・宝箱の中身をタップすると説明を開く
    const it = e.target.closest('[data-item]');
    if (it) openShopItem(it.dataset.item);
  });

  // 設定
  $('#settingsBoard').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.settings.name = (fd.get('name') || '').trim() || '旅人';
    state.settings.geminiKey = (fd.get('geminiKey') || '').trim();
    state.settings.model = (fd.get('model') || '').trim() || 'gemini-2.5-flash';
    save();
    toast('設定を保存しました');
  });
  $('#settingsBoard').addEventListener('click', (e) => {
    const id = e.target.closest('button')?.id;
    const bgPick = e.target.closest('[data-bgpick]');
    if (bgPick) {
      const input = $('#bgFile');
      input.value = '';
      input.onchange = async () => {
        const f = input.files[0];
        if (!f) return;
        try {
          await ImageStore.setCustom(bgPick.dataset.bgpick, f);
          toast('ホームの背景を変えました');
          renderSettings();
        } catch (err) {
          toast('画像を保存できませんでした');
        }
      };
      input.click();
      return;
    }
    const bgClear = e.target.closest('[data-bgclear]');
    if (bgClear) {
      ImageStore.clearCustom(bgClear.dataset.bgclear).then(renderSettings);
      return;
    }
    if (id === 'soundSetBtn') {
      e.stopPropagation();
      toggleSoundPanel(true);
    }
    if (id === 'tutorialBtn') showTutorial();
    if (id === 'testStart') startTest();
    if (id === 'testEnd') endTest();
    if (id === 'testCoins') {
      state.coins += 10000;
      save();
      renderHUD();
      toast('コインを 10,000 追加しました');
    }
    if (id === 'testNextDay') {
      testMode.dayOffset = (testMode.dayOffset || 0) + 1;
      saveTest();
      dailyBonus();
      calMonth = monthKey();
      selectedDay = today();
      renderAll();
      toast(`${fmtDay(today())} になりました`);
    }
    const tt = e.target.closest('[data-testtime]');
    if (tt) {
      testMode.time = tt.dataset.testtime;
      saveTest();
      renderSettings();
      renderScene(true);
      toast('時間帯を変えました');
    }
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
      confirmModal('すべてのデータを削除', 'すべての記録、コイン、家具が削除されます。<br>この操作は取り消せません。', '削除', () => {
        localStorage.removeItem(STORE_KEY);
        location.reload();
      });
    }
  });

  // 音の設定
  $('#soundPanel').addEventListener('click', async (e) => {
    e.stopPropagation();
    const t = e.target;
    const sw = t.closest('[data-sw]');
    if (sw) {
      const k = sw.dataset.sw;
      state.sound[k] = !state.sound[k];
      save();
      Sound.sync();
      Sound.setVolumes();
      renderSoundPanel();
      renderHUD();
      return;
    }
    const unlink = t.closest('[data-unlink]');
    if (unlink) {
      const id = unlink.dataset.unlink;
      if (state.audio.bgm === 'local:' + id) state.audio.bgm = 'bgm_air';
      await LocalTracks.remove(id);
      save();
      Sound.restartBgm();
      renderSoundPanel();
      return;
    }
    const bgmBtn = t.closest('[data-bgm]');
    if (bgmBtn) {
      state.audio.bgm = bgmBtn.dataset.bgm;
      state.sound.bgm = true;
      save();
      Sound.sync();
      renderSoundPanel();
      return;
    }
    const ambBtn = t.closest('[data-amb]');
    if (ambBtn) {
      const id = ambBtn.dataset.amb;
      const on = !state.audio.amb.includes(id);
      state.audio.amb = on ? [...state.audio.amb, id] : state.audio.amb.filter((x) => x !== id);
      if (on) state.sound.amb = true;
      save();
      Sound.sync();
      renderSoundPanel();
      return;
    }
    if (t.closest('#importBtn')) {
      const n = await LocalTracks.pick();
      if (n) {
        const last = LocalTracks.list[LocalTracks.list.length - 1];
        state.audio.bgm = 'local:' + last.id;
        state.sound.bgm = true;
        save();
        Sound.sync();
        toast(`「${last.name}」を追加しました`);
      }
      renderSoundPanel();
    }
  });
  $('#soundPanel').addEventListener('input', (e) => {
    const k = e.target.dataset.vol;
    if (!k) return;
    state.audio[k] = +e.target.value;
    Sound.setVolumes();
    save();
  });
  document.addEventListener('click', (e) => {
    const p = $('#soundPanel');
    if (!p.hidden && document.contains(e.target) && !p.contains(e.target) && !e.target.closest('#soundBtn')) toggleSoundPanel(false);
  });

  let wasDesktop = isDesktop();
  window.addEventListener('resize', () => {
    if (isDesktop() !== wasDesktop) {
      wasDesktop = isDesktop();
      if (wasDesktop && currentView === 'quest') currentView = currentPane;
      renderAll();
    }
  });

  // 最初の操作で、前回ONにしていた音を鳴らし直す（ブラウザの自動再生制限のため）
  const firstGesture = () => {
    document.removeEventListener('pointerdown', firstGesture);
    Sound.sync();
  };
  document.addEventListener('pointerdown', firstGesture);

  // 日付・時間帯が変わったら更新
  const onWake = () => {
    if (state.lastOpen !== today()) {
      dailyBonus();
      renderAll();
    } else if (currentView === 'home' && timeOfDay() !== lastTime) renderScene(true);
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && onWake());
  window.addEventListener('focus', onWake);
  setInterval(onWake, 60 * 1000);
}

/* =========================================================
   起動
   ========================================================= */
(async function init() {
  bindEvents();
  setupPlaces();
  if (!state.tutorialDone) {
    state.tutorialDone = true;
    seedStarter();
  }
  dailyBonus();
  renderAll();
  await ImageStore.init();
  if (currentView === 'home') renderScene();
  await LocalTracks.restore();
})();
