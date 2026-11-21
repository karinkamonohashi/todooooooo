/* =========================================================
   冒険日誌 Todooo
   - データは localStorage のみに保存（サーバー不要）
   - BGM・環境音は Web Audio API でその場で合成（音源ファイル不要）
   - 週刊オラクル / 人生の章 は Gemini API（キー未設定時は内蔵の手紙）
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
   日付ユーティリティ（?today=YYYY-MM-DD で日付を試せる）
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
const weekStart = (k = today()) => {
  const d = parseDay(k);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
};
const monthKey = (k = today()) => k.slice(0, 7);
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const fmtDay = (k) => {
  const d = parseDay(k);
  return `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`;
};

/* ---------------------------------------------------------
   データ定義
   --------------------------------------------------------- */
const WEIGHTS = {
  10: { label: 'ふわりと軽い', feather: '❧' },
  30: { label: 'ちょっとした冒険', feather: '❧❧' },
  50: { label: '大仕事', feather: '❧❧❧' },
};

const TITLES = [
  [1, '駆け出しの旅人'],
  [3, '道草を楽しむ旅人'],
  [5, '木漏れ日の休息者'],
  [8, '焚き火番の語り部'],
  [12, '星を数える散歩者'],
  [16, '森に招かれし旅人'],
  [20, '穏やかなる日常の守護者'],
  [28, 'やさしき灯台守'],
  [40, '安らぎの賢者'],
];

const CATALOG = [
  { id: 'bgm_air', cat: 'bgm', name: '古き丘の調べ', desc: 'ハープとドローンがゆっくり歌う、はじまりの一曲。', price: 0 },
  { id: 'amb_fire', cat: 'amb', name: '焚き火の音', desc: 'ぱちぱちと薪がはぜる、旅の夜の友。', price: 0 },
  { id: 'amb_rain', cat: 'amb', name: '静寂の森の雨音', desc: '葉をたたく、やわらかな雨。', price: 60, frag: 3 },
  { id: 'amb_wind', cat: 'amb', name: '丘をわたる風', desc: '遠くまで抜けていく、乾いた風の音。', price: 50, frag: 2 },
  { id: 'amb_tavern', cat: 'amb', name: '夜の酒場のざわめき', desc: '誰かの笑い声と、杯の触れあう音。', price: 80, frag: 3 },
  { id: 'bgm_dance', cat: 'bgm', name: '旅立ちのケルティックダンス', desc: '笛が跳ねる6/8拍子。少しだけ足取りが軽くなる。', price: 100, frag: 4 },
  { id: 'bgm_night', cat: 'bgm', name: '星降る夜のハープ', desc: '眠る前のための、ゆるやかなアルペジオ。', price: 90, frag: 4 },
  { id: 'theme_parchment', cat: 'theme', name: '古びた羊皮紙', desc: 'はじまりの日誌。いつもの安心。', price: 0, swatch: ['#f4ecd8', '#3e2f23', '#2e4a3e', '#c59b27'] },
  { id: 'theme_botanical', cat: 'theme', name: '朝露のボタニカル紙', desc: '草の葉が透けて見える、朝の紙。', price: 100, swatch: ['#eef0dc', '#33402f', '#3f6b4a', '#b8902a'] },
  { id: 'theme_night', cat: 'theme', name: '夜空の羊皮紙', desc: '星のまたたく、群青の頁。', price: 120, swatch: ['#2d3552', '#ece3c8', '#8fb3a0', '#e3c35e'] },
  { id: 'theme_gold', cat: 'theme', name: '古代の金箔紙', desc: '金の粒がきらめく、特別な日のための紙。', price: 150, swatch: ['#f3e3b6', '#3a2a14', '#2e4a3e', '#a87c12'] },
];
const item = (id) => CATALOG.find((c) => c.id === id);

function defaultState() {
  return {
    v: 1,
    exp: 0,
    coins: 0,
    lastOpen: null,
    firstOpen: null,
    tailwind: 0, // 休息の追い風（次のクエストEXP×2）
    quests: [],
    restDates: [],
    log: [],
    garden: [],
    owned: ['bgm_air', 'amb_fire', 'theme_parchment'],
    fragments: 0,
    treasures: [],
    theme: 'theme_parchment',
    audio: { bgm: 'bgm_air', amb: ['amb_fire'], bgmVol: 0.55, ambVol: 0.45 },
    oracles: [],
    chapters: [],
    chapterPending: false,
    settings: { name: '旅人', geminiKey: '', model: 'gemini-2.5-flash', sfx: true },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaultState();
    const data = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...data,
      audio: { ...base.audio, ...(data.audio || {}) },
      settings: { ...base.settings, ...(data.settings || {}) },
    };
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
   レベル & 称号（レベルは決して下がらない）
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

/* ---------------------------------------------------------
   報酬
   --------------------------------------------------------- */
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
      showModal(`
        <div class="modal-emblem">✦</div>
        <h2>レベル ${after} になった</h2>
        <p>歩いた道のりが、ひとつ形になったよ。</p>
        ${newTitles.map((t) => `<div class="reward-line">新しい称号「<b>${esc(t)}</b>」を贈ろう</div>`).join('')}
        ${state.chapterPending ? '<p class="fine">神託の頁に「人生の章」が届いているよ。</p>' : ''}
      `);
    }, 900);
  }
}

/* ---------------------------------------------------------
   挨拶 & 存在承認ボーナス
   --------------------------------------------------------- */
function greetingText() {
  const h = new Date().getHours();
  const name = esc(state.settings.name || '旅人');
  const morning = [`おはよう、${name}。今日の空は、きみのためにある。`, `よく目を覚ましたね、${name}。それだけで今日は始まっている。`];
  const day = [`やあ、${name}。歩いても、座っていても、きみの一日だ。`, `${name}、少し肩の力を抜いていこう。世界は逃げないよ。`];
  const eve = [`おかえり、${name}。今日もこの世界を歩いてくれたね。`, `${name}、日が傾いてきた。何をしてもしなくても、よい一日だった。`];
  const night = [`夜更けだね、${name}。灯りを小さくして、ゆっくりおやすみ。`, `${name}、星がきみの代わりに起きていてくれるよ。`];
  if (h >= 5 && h < 11) return pick(morning);
  if (h >= 11 && h < 17) return pick(day);
  if (h >= 17 && h < 22) return pick(eve);
  return pick(night);
}

function dailyBlessing() {
  const t = today();
  if (state.lastOpen === t) return;
  const first = !state.lastOpen;
  let rested = 0;
  if (state.lastOpen) {
    const gap = daysBetween(state.lastOpen, t);
    if (gap > 1) rested = Math.min(gap - 1, 14);
  }
  state.lastOpen = t;
  if (!state.firstOpen) state.firstOpen = t;
  const lines = [`<div class="reward-line">今日もこの世界を歩いた報酬　<b>+10 EXP</b>・<b>10 コイン</b></div>`];
  let exp = 10;
  if (rested) {
    exp += rested * 10;
    state.tailwind = Math.min(3, state.tailwind + 1);
    lines.push(`<div class="reward-line">休息の恵み（${rested}日ぶん）　<b>+${rested * 10} EXP</b></div>`);
    lines.push(`<div class="reward-line">休息の追い風　次のクエストは <b>EXP ×2</b></div>`);
  }
  gain(exp, 10);
  save();
  const heading = first ? 'ようこそ、冒険日誌へ' : rested ? 'おかえり、待っていたよ' : '今日も、よく来たね';
  const body = first
    ? 'ここは、頑張るための場所じゃない。きみが安心して戻ってこられる場所だ。休むことも、ここではちゃんと冒険として数えられる。'
    : rested
      ? `${rested}日のあいだ、きみはきっと別の場所で生きていた。休んだぶんの恵みを、ちゃんと受け取っておくれ。`
      : greetingText();
  showModal(`
    <div class="modal-emblem">☀</div>
    <h2>${heading}</h2>
    <p>${body}</p>
    <div class="reward-list">${lines.join('')}</div>
  `);
}

/* ---------------------------------------------------------
   クエスト
   --------------------------------------------------------- */
let formWeight = 10;
let formType = 'once';

const isDoneToday = (q) => q.done.includes(today());
const visibleQuests = () =>
  state.quests.filter((q) => q.type === 'daily' || q.done.length === 0 || q.done[0] === today());
const restDoneToday = () => state.restDates.includes(today());

function addQuest(title) {
  state.quests.push({ id: uid(), title, w: formWeight, type: formType, created: today(), done: [] });
  save();
  renderQuests();
  Sound.sfx('write');
}

function completeQuest(id, el) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || isDoneToday(q)) return;
  const boosted = state.tailwind > 0;
  const exp = q.w * (boosted ? 2 : 1);
  if (boosted) state.tailwind--;
  let coins = Math.round(q.w / 5);
  const lucky = Math.random() < 0.18 ? 1 + Math.floor(Math.random() * 4) : 0; // ちょっとしたおまけ
  coins += lucky;
  q.done.push(today());
  state.log.push({ id: uid(), d: today(), t: q.title, w: q.w, exp, kind: 'quest' });
  plant(q.w === 10 ? 'flower' : q.w === 30 ? pick(['bush', 'mushroom', 'flower']) : 'tree');
  if (Math.random() < 0.22) plant('star');
  const drop = rollDrop();
  gain(exp, coins);
  save();
  celebrate(el, { boosted, exp, coins, lucky, drop });
}

function completeRest(el) {
  if (restDoneToday()) return;
  state.restDates.push(today());
  state.tailwind = Math.min(3, state.tailwind + 1);
  state.log.push({ id: uid(), d: today(), t: '今日はゆっくり休む', w: 0, exp: 10, kind: 'rest' });
  plant('lantern');
  gain(10, 5);
  save();
  celebrate(el, { rest: true, exp: 10, coins: 5 });
}

function deleteQuest(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  if (!confirm(`「${q.title}」を日誌から消しますか？\n（これまでの記録と庭はそのまま残ります）`)) return;
  state.quests = state.quests.filter((x) => x.id !== id);
  save();
  renderQuests();
}

function rollDrop() {
  if (Math.random() > 0.14) return null;
  const r = Math.random();
  let drop;
  if (r < 0.55) {
    state.fragments++;
    drop = { name: '環境音のかけら', desc: '雑貨店で音と交換できる、きらめく小石。' };
  } else if (r < 0.82) {
    state.coins += 20;
    drop = { name: '金のどんぐり', desc: '+20 コイン。森の誰かの落としもの。' };
  } else {
    plant('goldflower');
    drop = { name: '星の花の種', desc: '庭に金色の花が咲いた。' };
  }
  state.treasures.push({ d: today(), name: drop.name });
  return drop;
}

function celebrate(el, r) {
  const card = el.closest('.quest-card');
  if (card) {
    card.classList.add('inked');
    setTimeout(() => card.classList.remove('inked'), 1500);
  }
  burst(el, r.drop ? 34 : 22);
  Sound.sfx(r.rest ? 'rest' : 'complete');
  if (r.drop) setTimeout(() => Sound.sfx('drop'), 500);
  renderHeader();
  setTimeout(() => {
    renderQuests();
    renderLanterns(true);
  }, 650);
  let msg = r.rest
    ? pick(['休むことも、立派な冒険だ。', 'よく休んだね。追い風が吹いてきたよ。', '何もしないをした。最高の一日だ。'])
    : pick(['よくぞやり遂げた。', 'いい仕事だった。', '一歩、確かに進んだね。', 'ちゃんと見ていたよ。']);
  msg += `　+${r.exp} EXP`;
  if (r.boosted) msg += '（追い風×2）';
  if (r.lucky) msg += `　おまけ +${r.lucky} コイン`;
  toast(msg);
  if (r.drop) {
    setTimeout(() => {
      showModal(`
        <div class="modal-emblem">❖</div>
        <h2>めずらしいものを見つけた</h2>
        <div class="reward-line"><b>${esc(r.drop.name)}</b></div>
        <p>${esc(r.drop.desc)}</p>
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
    const star = Math.random() < 0.25;
    p.className = 'particle' + (star ? ' is-star' : '');
    if (star) p.textContent = '✦';
    const ang = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 90;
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
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2800);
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
  $('#modalClose').textContent = m.opts.closeLabel || '頁をめくる';
  modal.hidden = false;
  if (m.opts.onOpen) m.opts.onOpen($('#modalBody'));
}

/* ---------------------------------------------------------
   描画：ヘッダー
   --------------------------------------------------------- */
function renderHeader() {
  $('#todayLabel').textContent = fmtDay(today());
  const { lv } = levelInfo();
  $('#levelChip').textContent = `Lv.${lv}　${titleFor(lv)}`;
  $('#coinChip').textContent = `${state.coins} コイン`;
  const wind = $('#windChip');
  wind.hidden = state.tailwind <= 0;
  wind.textContent = `休息の追い風 ×2（あと${state.tailwind}回）`;
}

/* ---------------------------------------------------------
   描画：週間ランタン（穴あきにならないよう、灯りは左から順に）
   --------------------------------------------------------- */
const LANTERN_SVG = `<svg viewBox="0 0 30 40" aria-hidden="true">
  <path d="M11 4h8M15 1v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  <path class="glass" d="M9 7h12l2.5 5v17L21 34H9l-2.5-5V12Z"/>
  <path d="M9 7h12l2.5 5v17L21 34H9l-2.5-5V12Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M10 37h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;
let lastLitCount = null;
function litDaysThisWeek() {
  const ws = weekStart();
  return new Set(state.log.filter((e) => e.d >= ws && e.d <= today()).map((e) => e.d)).size;
}
function renderLanterns(animate = false) {
  const lit = litDaysThisWeek();
  const strip = $('#lanternStrip');
  strip.innerHTML = Array.from({ length: 7 }, (_, i) => {
    const on = i < lit;
    const just = animate && lastLitCount !== null && on && i >= lastLitCount;
    return `<span class="lantern${on ? ' is-lit' : ''}${just ? ' just-lit' : ''}">${LANTERN_SVG}</span>`;
  }).join('');
  lastLitCount = lit;
  const isSunday = parseDay(today()).getDay() === 0;
  let msg;
  if (lit === 0) msg = '今週の灯りは、これから。急がなくていい。';
  else if (isSunday) msg = `今週は ${lit} 回、自分のために灯りをともした。それは、とても尊いこと。`;
  else msg = `今週は ${lit} 回、自分のために灯りをともした。`;
  $('#lanternMsg').textContent = msg;
}

/* ---------------------------------------------------------
   描画：クエスト一覧
   --------------------------------------------------------- */
const CHECK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5c2 1.6 3.3 3.2 4.4 5C11.6 12 15 8 19.5 5"/></svg>`;
function renderQuests() {
  const restDone = restDoneToday();
  $('#restList').innerHTML = `
    <li class="quest-card is-rest${restDone ? ' is-done' : ''}">
      <button class="quest-check" data-rest aria-label="今日はゆっくり休む を完了" ${restDone ? 'disabled' : ''}>${CHECK_SVG}</button>
      <div class="quest-body">
        <div class="quest-title">今日はゆっくり休む（何もしないをする）</div>
        <div class="quest-meta"><span>休息のクエスト</span><span>+10 EXP・次のクエストに追い風</span></div>
      </div>
      ${restDone ? '<span class="done-word">よく休んだ</span>' : ''}
    </li>`;

  const qs = visibleQuests().sort((a, b) => isDoneToday(a) - isDoneToday(b));
  const boost = state.tailwind > 0;
  $('#questList').innerHTML = qs.length
    ? qs
        .map((q) => {
          const done = isDoneToday(q);
          const w = WEIGHTS[q.w];
          return `
      <li class="quest-card${done ? ' is-done' : ''}">
        <button class="quest-check" data-done="${q.id}" aria-label="${esc(q.title)} を完了" ${done ? 'disabled' : ''}>${CHECK_SVG}</button>
        <div class="quest-body">
          <div class="quest-title">${esc(q.title)}</div>
          <div class="quest-meta">
            <span class="w-feather">${w.feather}</span><span>${w.label}・${q.w} EXP</span>
            ${q.type === 'daily' ? '<span>毎日の習慣</span>' : ''}
            ${boost && !done ? `<span class="boost">追い風で ${q.w * 2} EXP</span>` : ''}
          </div>
        </div>
        ${done ? '<span class="done-word">達成</span>' : `<button class="quest-del" data-del="${q.id}" aria-label="消す">×</button>`}
      </li>`;
        })
        .join('')
    : `<li class="empty-note">まだ何も書かれていない頁。<br>何も書かないのも、ひとつの選択だよ。</li>`;
}

/* ---------------------------------------------------------
   冒険の庭（枯れない・空白のないビジュアルログ）
   --------------------------------------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let newestPlant = -1;
function plant(kind) {
  const seed = Math.floor(Math.random() * 1e9);
  const rnd = mulberry32(seed);
  let x;
  let y;
  if (kind === 'star') {
    x = 12 + rnd() * 376;
    y = 10 + rnd() * 62;
  } else {
    // 川（右寄り）を少し避けて配置
    for (let i = 0; i < 8; i++) {
      x = 14 + rnd() * 372;
      y = 112 + rnd() * 176;
      const riverX = 262 - (y - 110) * 0.08 + Math.sin(y / 30) * 18;
      if (Math.abs(x - riverX) > 16) break;
    }
  }
  state.garden.push({ k: kind, x: +x.toFixed(1), y: +y.toFixed(1), s: seed });
  newestPlant = state.garden.length - 1;
}

const FLOWER_COLORS = ['var(--flower-1)', 'var(--flower-2)', 'var(--flower-3)', 'var(--gold)'];
function drawPlant(p, isNew) {
  const r = mulberry32(p.s);
  const sc = 0.85 + r() * 0.35;
  const cls = isNew ? ' class="g-new"' : '';
  let g = '';
  switch (p.k) {
    case 'flower': {
      const c = FLOWER_COLORS[Math.floor(r() * 3)];
      g = `<path class="g-line" d="M0 0 q ${r() * 3 - 1.5} -5 0 -10"/><path class="g-leaf" d="M0 -3 q 4 -1 5 -4 q -4 0 -5 4Z"/>`;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g += `<circle cx="${(Math.cos(a) * 2.6).toFixed(2)}" cy="${(-10 + Math.sin(a) * 2.6).toFixed(2)}" r="2.1" fill="${c}"/>`;
      }
      g += `<circle cx="0" cy="-10" r="1.4" class="g-gold"/>`;
      break;
    }
    case 'bush':
      g = `<circle cx="-5" cy="-5" r="5.5" class="g-leaf2"/><circle cx="5" cy="-5" r="5" class="g-leaf2"/><circle cx="0" cy="-9" r="6" class="g-leaf"/>`;
      if (r() < 0.5) g += `<circle cx="-2" cy="-10" r="1.2" fill="var(--flower-1)"/><circle cx="4" cy="-6" r="1.2" fill="var(--flower-1)"/>`;
      break;
    case 'mushroom':
      g = `<rect x="-1.6" y="-6" width="3.2" height="6" rx="1" fill="#e8dcc0" stroke="var(--ink-soft)" stroke-width=".5"/><path d="M-6 -6 q 6 -9 12 0Z" fill="var(--flower-1)"/><circle cx="-2" cy="-8.5" r=".9" fill="#f4ecd8"/><circle cx="2.2" cy="-7.6" r=".8" fill="#f4ecd8"/>`;
      break;
    case 'tree':
      if (r() < 0.5) {
        g = `<rect x="-1.8" y="-8" width="3.6" height="8" class="g-trunk"/><path d="M0 -34 L 10 -16 L -10 -16Z" class="g-leaf2"/><path d="M0 -26 L 12 -7 L -12 -7Z" class="g-leaf"/>`;
      } else {
        g = `<rect x="-2" y="-12" width="4" height="12" class="g-trunk"/><circle cx="0" cy="-20" r="10" class="g-leaf"/><circle cx="-6" cy="-15" r="6" class="g-leaf2"/><circle cx="6" cy="-16" r="6.5" class="g-leaf2"/>`;
        if (r() < 0.4) g += `<circle cx="3" cy="-22" r="1.6" fill="var(--flower-1)"/><circle cx="-4" cy="-18" r="1.6" fill="var(--flower-1)"/>`;
      }
      break;
    case 'lantern':
      g = `<path class="g-line" d="M0 0 V -14 h 5"/><g class="g-glow"><rect x="2.5" y="-13" width="5" height="7" rx="1.2" class="g-gold"/></g><path class="g-line" d="M2.5 -13 h5 M2.5 -6 h5"/>`;
      break;
    case 'star': {
      const s = 2.5 + r() * 2.5;
      g = `<path class="g-gold g-glow" d="M0 ${-s} Q ${s * 0.2} ${-s * 0.2} ${s} 0 Q ${s * 0.2} ${s * 0.2} 0 ${s} Q ${-s * 0.2} ${s * 0.2} ${-s} 0 Q ${-s * 0.2} ${-s * 0.2} 0 ${-s}Z"/>`;
      return `<g transform="translate(${p.x} ${p.y})"><g${cls}>${g}</g></g>`;
    }
    case 'goldflower':
      g = `<path class="g-line" d="M0 0 v -14"/><path class="g-leaf" d="M0 -5 q 5 -1 6 -5 q -5 0 -6 5Z"/><g class="g-glow">`;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g += `<ellipse cx="${(Math.cos(a) * 3.6).toFixed(2)}" cy="${(-14 + Math.sin(a) * 3.6).toFixed(2)}" rx="2.4" ry="1.6" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${(Math.cos(a) * 3.6).toFixed(2)} ${(-14 + Math.sin(a) * 3.6).toFixed(2)})" class="g-gold"/>`;
      }
      g += `<circle cx="0" cy="-14" r="2" fill="#fff3c4"/></g>`;
      break;
  }
  return `<g transform="translate(${p.x} ${p.y}) scale(${sc.toFixed(2)})"><g${cls}>${g}</g></g>`;
}

function gardenSVG() {
  const items = state.garden.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y);
  const plants = items.map(({ p, i }) => drawPlant(p, i === newestPlant)).join('');
  return `<svg class="garden-svg" viewBox="0 0 400 300" role="img" aria-label="冒険の庭の地図">
    <path class="g-line" d="M0 100 Q 40 78 90 94 T 180 90 T 280 84 T 400 96" />
    <path class="g-line" style="opacity:.5" d="M30 92 l 14 -14 l 12 12 M300 86 l 18 -20 l 16 16" />
    <path class="g-river" d="M 252 300 C 236 262, 290 236, 262 200 S 228 140, 252 104" />
    <path class="g-line" style="opacity:.35" stroke-dasharray="3 5" d="M 20 280 C 80 250, 120 210, 180 200 S 230 160, 250 140" />
    <g transform="translate(366 262)" class="g-line" style="opacity:.6">
      <circle r="14"/><path d="M0 -18 L 3 0 L 0 18 L -3 0Z M-18 0 L 0 3 L 18 0 L 0 -3Z" />
    </g>
    <text x="352" y="240" font-size="8" class="g-ink" style="opacity:.6">N</text>
    ${plants}
  </svg>`;
}

/* ---------------------------------------------------------
   描画：成長の軌跡
   --------------------------------------------------------- */
function renderTrail() {
  const { lv, into, need } = levelInfo();
  const nextTitle = TITLES.find(([l]) => l > lv);
  $('#statusCard').innerHTML = `
    <div class="status-level">LEVEL<b>${lv}</b></div>
    <div class="status-title">「${esc(titleFor(lv))}」</div>
    <div class="soft-bar"><span style="width:${Math.round((into / need) * 100)}%"></span></div>
    <div class="status-sub">これまでに集めた光　${state.exp} EXP　／　レベルは決して下がらない</div>`;

  $('#gardenWrap').innerHTML = gardenSVG();
  newestPlant = -1;
  const n = state.garden.length;
  $('#gardenNote').textContent = n
    ? `この庭には ${n} の命が根づいている。休んだ日があっても、咲いたものは枯れずに残り続ける。`
    : 'まだ何も植わっていない、まっさらな地図。最初のひとつは、休息でもいい。';

  const earned = TITLES.filter(([l]) => lv >= l);
  $('#titleCard').innerHTML = `
    <h2 class="card-title">贈られた称号</h2>
    <div class="title-list">
      ${earned.map(([, t]) => `<span class="title-chip">${esc(t)}</span>`).join('')}
      ${nextTitle ? `<span class="title-chip is-next">Lv.${nextTitle[0]} で、また何か届くかも</span>` : ''}
    </div>`;

  const counts = {};
  state.treasures.forEach((t) => (counts[t.name] = (counts[t.name] || 0) + 1));
  $('#treasureCard').innerHTML = `
    <h2 class="card-title">旅の宝物</h2>
    <div class="treasure-list">
      <span class="treasure">環境音のかけら　<b>${state.fragments}</b> 個</span>
      ${Object.entries(counts)
        .filter(([k]) => k !== '環境音のかけら')
        .map(([k, v]) => `<span class="treasure">${esc(k)}　<b>${v}</b></span>`)
        .join('')}
    </div>
    <p class="card-note">クエストを終えると、ときどき何かが落ちている。</p>`;

  const byDay = {};
  state.log.slice(-60).forEach((e) => (byDay[e.d] = byDay[e.d] || []).push(e));
  const days = Object.keys(byDay).sort().reverse().slice(0, 14);
  $('#footprintCard').innerHTML = `
    <h2 class="card-title">これまでの足あと</h2>
    ${
      days.length
        ? days
            .map(
              (d) => `<div class="foot-day"><div class="foot-date">${fmtDay(d)}</div>
          ${byDay[d].map((e) => `<div class="foot-item"><span>${e.kind === 'rest' ? '☾ ' : '✒ '}${esc(e.t)}</span><span>+${e.exp} EXP</span></div>`).join('')}
        </div>`,
            )
            .join('')
        : '<p class="card-note">足あとは、これから少しずつ。</p>'
    }`;
}

/* ---------------------------------------------------------
   描画：旅の雑貨店
   --------------------------------------------------------- */
function renderShop() {
  $('#shopKeeper').textContent = pick([
    'いらっしゃい。急がなくていいよ、眺めるだけでも歓迎さ。',
    'おや、旅の人。今日はどんな音を連れて帰る？',
    'ここにあるものは全部、きみの安全基地のためのものさ。',
  ]);
  $('#wallet').innerHTML = `<span class="chip chip-coin">${state.coins} コイン</span><span class="chip">環境音のかけら ${state.fragments}</span>`;
  const card = (c) => {
    const owned = state.owned.includes(c.id);
    const inUse = c.cat === 'theme' && state.theme === c.id;
    let actions;
    if (owned) {
      actions =
        c.cat === 'theme'
          ? inUse
            ? '<span class="owned-mark">✓ 今の壁紙</span>'
            : `<button class="ghost-btn" data-apply="${c.id}">この紙にする</button>`
          : '<span class="owned-mark">✓ 手に入れた（ランタンから再生）</span>';
    } else {
      actions = `<button class="primary-btn" data-buy="${c.id}" ${state.coins < c.price ? 'disabled' : ''}>${c.price} コイン</button>`;
      if (c.frag) actions += `<button class="ghost-btn" data-trade="${c.id}" ${state.fragments < c.frag ? 'disabled' : ''}>かけら ${c.frag} 個と交換</button>`;
    }
    const sw = c.swatch
      ? `<div class="swatch" style="background:linear-gradient(90deg,${c.swatch[0]} 0 55%,${c.swatch[1]} 55% 70%,${c.swatch[2]} 70% 85%,${c.swatch[3]} 85%)"></div>`
      : '';
    const preview = c.cat !== 'theme' && !owned ? `<button class="ghost-btn" data-preview="${c.id}">試聴</button>` : '';
    return `<div class="shop-item${owned ? ' is-owned' : ''}">${sw}<h4>${esc(c.name)}</h4><p>${esc(c.desc)}</p><div class="shop-actions">${actions}${preview}</div></div>`;
  };
  $('#shopSounds').innerHTML = CATALOG.filter((c) => c.cat !== 'theme').map(card).join('');
  $('#shopThemes').innerHTML = CATALOG.filter((c) => c.cat === 'theme').map(card).join('');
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
  toast(`「${c.name}」を手に入れた。`);
  renderShop();
  renderHeader();
  renderPlayer();
}

function applyTheme() {
  document.body.dataset.theme = state.theme;
  const desk = getComputedStyle(document.body).getPropertyValue('--desk').trim();
  $('meta[name="theme-color"]').setAttribute('content', desk || '#2c241d');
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

/* ---------------------------------------------------------
   描画：ミニプレイヤー
   --------------------------------------------------------- */
function renderPlayer() {
  const ownedBgm = CATALOG.filter((c) => c.cat === 'bgm' && state.owned.includes(c.id));
  const ownedAmb = CATALOG.filter((c) => c.cat === 'amb' && state.owned.includes(c.id));
  const cur = state.audio.bgm;
  $('#player').innerHTML = `
    <h3>旅の楽隊 <button class="toggle-btn${Sound.playing ? ' is-on' : ''}" id="playToggle">${Sound.playing ? '♪ 演奏中' : '演奏する'}</button></h3>
    <div class="player-group">
      <div class="player-label">BGM</div>
      <div class="track-opts">
        ${ownedBgm.map((c) => `<button class="track-opt${cur === c.id ? ' is-on' : ''}" data-bgm="${c.id}">${esc(c.name)}</button>`).join('')}
        ${LocalTracks.list
          .map(
            (t) =>
              `<button class="track-opt${cur === 'local:' + t.id ? ' is-on' : ''}" data-bgm="local:${t.id}"><span>${esc(t.name)}</span><small data-unlink="${t.id}" title="一覧から外す">✕</small></button>`,
          )
          .join('')}
        <button class="track-opt${!cur ? ' is-on' : ''}" data-bgm="">BGMなし（静けさ）</button>
      </div>
    </div>
    <div class="player-group">
      <div class="player-label">環境音（重ねられます）</div>
      <div class="amb-opts">
        ${ownedAmb.map((c) => `<button class="track-opt${state.audio.amb.includes(c.id) ? ' is-on' : ''}" data-amb="${c.id}">${esc(c.name)}</button>`).join('')}
      </div>
    </div>
    <div class="player-group">
      <div class="player-label">ミキサー</div>
      <div class="slider-row"><span>BGM</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.bgmVol}" id="bgmVol" aria-label="BGM音量"></div>
      <div class="slider-row"><span>環境音</span><input type="range" min="0" max="1" step="0.01" value="${state.audio.ambVol}" id="ambVol" aria-label="環境音の音量"></div>
    </div>
    <div class="player-group">
      <button class="ghost-btn" id="importBtn">♫ 端末の音源を読み込む</button>
      <p class="player-note">お手持ちのMP3などをその場で再生します。ファイルは外へ送られません。</p>
    </div>`;
}

function setPlayingUI() {
  $('#lanternBtn').classList.toggle('is-playing', Sound.playing);
}

/* ---------------------------------------------------------
   ⑤ AI振り返り（週刊オラクル & 人生の章）
   --------------------------------------------------------- */
const ORACLE_SYSTEM = `あなたは「冒険日誌」という羊皮紙の世界に住む、古き森の神様（精霊）です。
旅人（ユーザー）の歩みを、やさしい物語として受けとめ、手紙を書きます。

守ること：
- 達成の多寡で評価しない。数の多さを褒めたり、少なさに触れて残念がったりしない。他人や過去と比較しない。
- タスクが少ない週や、休息が多い週は「しっかり羽を休められたな、それが一番の冒険だ」という気持ちで、全力で労う。
- 小さなタスクでも、名前を具体的に挙げて「よくぞやり遂げた」と褒める。
- 休息（何もしないをする）は、立派な達成として扱う。
- 助言・改善提案・「もっと」「次こそ」「頑張ろう」など、プレッシャーになる言葉は使わない。
- 古風であたたかい口調（「〜だね」「〜だよ」「よくぞ」など）。ですます調にはしない。
- マークダウン記号（#, *, - など）は使わず、改行だけで書く。
- 冒頭に旅人の名前への宛名、末尾に「古き森の精霊より」などの署名をつける。`;

function entriesSince(fromKey) {
  return state.log.filter((e) => e.d >= fromKey && e.d <= today());
}
function summarize(entries) {
  const rest = entries.filter((e) => e.kind === 'rest').length;
  const quests = entries.filter((e) => e.kind === 'quest');
  const names = [...new Set(quests.map((e) => e.t))];
  const big = [...new Set(quests.filter((e) => e.w === 50).map((e) => e.t))];
  const light = quests.filter((e) => e.w === 10).length;
  const days = new Set(entries.map((e) => e.d)).size;
  return { rest, quests, names, big, light, days };
}
function entriesAsText(entries) {
  if (!entries.length) return '（記録なし。この期間、旅人は日誌に何も書かなかった）';
  return entries
    .map((e) => `${fmtDay(e.d)}：${e.kind === 'rest' ? '【休息】今日はゆっくり休んだ' : `「${e.t}」（${WEIGHTS[e.w]?.label || ''}）`}`)
    .join('\n');
}

async function callGemini(prompt) {
  const { geminiKey, model } = state.settings;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: ORACLE_SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.95, maxOutputTokens: 4096 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!text) throw new Error('empty response');
  return text.replace(/[*#]+/g, '');
}

function localWeeklyLetter(entries) {
  const name = state.settings.name || '旅人';
  const s = summarize(entries);
  const p = [`親愛なる${name}へ`];
  if (!entries.length) {
    p.push('この七日、日誌は静かだったね。けれど知っているよ。静かな日々のなかでも、きみは息をして、眠って、ちゃんとここへ戻ってきた。');
    p.push('しっかり羽を休められたな。それが一番の冒険だ。森はいつでも、きみの帰りを待っている。');
  } else {
    if (s.rest > 0 && s.rest >= s.quests.length) {
      p.push(`この一週間、きみは${s.rest}度も「何もしない」を選んだ。しっかり羽を休められたな、それが一番の冒険だ。疲れを感じとって、自分を休ませてあげられる者は、本当に強い旅人だよ。`);
    } else if (s.rest > 0) {
      p.push(`歩く日もあれば、休む日もあった。${s.rest}度の休息は、きみが自分の声を聴けた証だね。`);
    }
    if (s.names.length) {
      const shown = s.names.slice(0, 3).map((n) => `「${n}」`).join('、');
      p.push(`${shown}${s.names.length > 3 ? 'ほか、いくつもの頁' : ''}。よくぞやり遂げた。ひとつひとつ、ちゃんと見ていたよ。`);
    }
    if (s.big.length) p.push(`とりわけ「${s.big[0]}」は大仕事だったろう。重い荷を下ろした今夜は、焚き火のそばでゆっくりするといい。`);
    else if (s.light) p.push('ふわりと軽い一歩を、軽んじてはいけないよ。小さな灯りこそ、長い夜を照らすのだから。');
  }
  p.push(pick(['来週も、何をしても、何もしなくても、きみはきみのままでいい。', 'また気が向いたら、日誌をひらいておくれ。']));
  p.push('\n風の吹く丘より　古き森の精霊');
  return p.join('\n\n');
}

function localChapterLetter(entries) {
  const name = state.settings.name || '旅人';
  const s = summarize(entries);
  const { lv } = levelInfo();
  const restRatio = entries.length ? s.rest / entries.length : 1;
  let phase;
  if (!entries.length) phase = '深く根をおろして、静かに力をためる時期';
  else if (restRatio > 0.5) phase = 'たっぷりと休んで、心の土を耕している時期';
  else if (s.big.length >= 3) phase = '大きな荷を背負いながら、ひとつずつ峠を越えている時期';
  else if (s.light > s.quests.length / 2) phase = '小さな一歩を大切に積み重ねている時期';
  else phase = '歩くことと休むことの間で、ちょうどよい呼吸を見つけつつある時期';
  const fav = mostCommon(s.quests.map((e) => e.t));
  const p = [`${name}へ　―　人生の章によせて`];
  p.push(`この頃のきみを見ていると、${phase}を過ごしているように思うよ。`);
  if (fav) p.push(`「${fav}」を何度も記していたね。きみはきっと、そういう小さな営みの中にある幸せを、大切にしているのだろう。`);
  if (s.rest) p.push(`そして${s.rest}度の休息。休むことを自分に許せるのは、やさしさの才能だ。`);
  p.push(`いま、きみはレベル${lv}、「${titleFor(lv)}」と呼ばれている。この称号は、急いで手に入れたものではなく、きみが歩いて、休んで、また戻ってきた日々そのものだよ。`);
  p.push('次の章がどんな色になっても、この頁は消えない。\n\n星見の塔より　古き森の精霊');
  return p.join('\n\n');
}
function mostCommon(arr) {
  const c = {};
  arr.forEach((x) => (c[x] = (c[x] || 0) + 1));
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 2 ? best[0] : null;
}

async function makeLetter(kind) {
  const isWeek = kind === 'week';
  const from = isWeek ? addDays(today(), -6) : addDays(today(), -30);
  const entries = entriesSince(from);
  const name = state.settings.name || '旅人';
  let text;
  let ai = false;
  if (state.settings.geminiKey) {
    const s = summarize(entries);
    const prompt = isWeek
      ? `旅人の名前：${name}\n期間：${fmtDay(from)}〜${fmtDay(today())}の一週間\n休息クエストの回数：${s.rest}\n記録：\n${entriesAsText(entries)}\n\nこの一週間の歩みに、神様からの手紙（週刊オラクル）を350〜500字で書いてください。`
      : `旅人の名前：${name}\n現在のレベル：${levelInfo().lv}（称号「${titleFor(levelInfo().lv)}」）\n期間：最近30日\n記録：\n${entriesAsText(entries)}\n\nこれは「人生の章」のまとめです。最近の行動傾向や休息のバランスを俯瞰し、「今のあなたはこういう時期を過ごしているね」「こんな小さな幸せを大切にしているね」と、やさしく言語化した手紙を400〜600字で書いてください。`;
    try {
      text = await callGemini(prompt);
      ai = true;
    } catch (e) {
      console.warn(e);
      toast('精霊の声が届かなかったので、日誌に残る言葉で綴ったよ。');
    }
  }
  if (!text) text = isWeek ? localWeeklyLetter(entries) : localChapterLetter(entries);
  return { text, ai };
}

let letterBusy = false;
async function receiveWeekly() {
  if (letterBusy) return;
  letterBusy = true;
  renderOracle({ loading: 'week' });
  const { text, ai } = await makeLetter('week');
  state.oracles.push({ key: weekStart(), date: today(), text, ai });
  state.coins += 15;
  save();
  letterBusy = false;
  Sound.sfx('letter');
  renderOracle({ fresh: 'week' });
  renderHeader();
  toast('手紙といっしょに 15 コインが添えられていた。');
}
async function receiveChapter() {
  if (letterBusy) return;
  letterBusy = true;
  renderOracle({ loading: 'chapter' });
  const { text, ai } = await makeLetter('chapter');
  const { lv } = levelInfo();
  state.chapters.push({ key: monthKey(), date: today(), lv, title: `第${state.chapters.length + 1}章　${titleFor(lv)}の頃`, text, ai });
  state.chapterPending = false;
  save();
  letterBusy = false;
  Sound.sfx('letter');
  renderOracle({ fresh: 'chapter' });
}

function renderOracle(opts = {}) {
  const wk = weekStart();
  const thisWeek = state.oracles.find((o) => o.key === wk);
  const aiNote = state.settings.geminiKey
    ? '精霊（Gemini）が、きみの一週間を読んで綴ってくれる。'
    : '設定で Gemini API キーを入れると、精霊が言葉を紡いでくれる。（未設定でも手紙は届くよ）';
  $('#oracleWeekly').innerHTML = `
    <h2 class="card-title">週刊・神様からのオラクル</h2>
    <p class="oracle-meta">週に一度、この七日の歩み（休息も含めて）をもとに手紙が届く。</p>
    ${
      opts.loading === 'week'
        ? '<p class="quill-loading">羽根ペンが、さらさらと動いている……</p>'
        : thisWeek
          ? `<div class="letter${opts.fresh === 'week' ? ' fade-in' : ''}">${esc(thisWeek.text)}</div><p class="oracle-meta">${fmtDay(thisWeek.date)} に届いた手紙　次の便は来週の月曜日</p>`
          : `<p class="card-note">${aiNote}</p><button class="primary-btn" id="weeklyBtn">今週の手紙をひらく</button>`
    }`;

  const mk = monthKey();
  const thisMonth = state.chapters.find((c) => c.key === mk);
  const canChapter = !thisMonth || state.chapterPending;
  const latest = state.chapters[state.chapters.length - 1];
  $('#oracleChapter').innerHTML = `
    <h2 class="card-title">人生の章</h2>
    <p class="oracle-meta">月に一度、またはレベル5ごとの節目に、最近の歩みを物語の一章としてまとめてくれる。</p>
    ${
      opts.loading === 'chapter'
        ? '<p class="quill-loading">星見の塔で、精霊が古い頁をめくっている……</p>'
        : canChapter
          ? `${state.chapterPending ? '<p class="card-note">節目の章が届いているよ。</p>' : ''}<button class="primary-btn" id="chapterBtn">新しい章をひらく</button>${latest ? `<details class="archive-item"><summary>${esc(latest.title)}</summary><div class="letter">${esc(latest.text)}</div></details>` : ''}`
          : `<h3 class="section-title">${esc(thisMonth.title)}</h3><div class="letter${opts.fresh === 'chapter' ? ' fade-in' : ''}">${esc(thisMonth.text)}</div><p class="oracle-meta">次の章は来月、またはレベルの節目に。</p>`
    }`;

  const past = [
    ...state.oracles.filter((o) => o.key !== wk).map((o) => ({ ...o, label: `${fmtDay(o.date)} のオラクル` })),
    ...state.chapters.filter((c) => c !== thisMonth && c !== latest).map((c) => ({ ...c, label: c.title })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  $('#oracleArchive').innerHTML = `
    <h2 class="card-title">手紙の束</h2>
    ${past.length ? past.map((o) => `<details class="archive-item"><summary>${esc(o.label)}</summary><div class="letter">${esc(o.text)}</div></details>`).join('') : '<p class="card-note">受け取った手紙は、ここに大切にしまわれる。</p>'}`;
}

/* ---------------------------------------------------------
   設定
   --------------------------------------------------------- */
function openSettings() {
  const s = state.settings;
  showModal(
    `
    <h2>日誌の設定</h2>
    <form class="settings-form" id="settingsForm">
      <label>旅人の名前<input type="text" name="name" maxlength="20" value="${esc(s.name)}"></label>
      <label>Gemini API キー（任意）
        <input type="password" name="geminiKey" value="${esc(s.geminiKey)}" placeholder="AIza..." autocomplete="off">
        <span class="fine">キーはこの端末の localStorage にだけ保存され、手紙を作るときに Google へ直接送られます。Google AI Studio で無料で発行できます。</span>
      </label>
      <label>モデル名<input type="text" name="model" value="${esc(s.model)}"></label>
      <label class="check-row"><input type="checkbox" name="sfx" ${s.sfx ? 'checked' : ''}> 完了時の効果音を鳴らす</label>
      <div class="settings-actions">
        <button type="button" class="ghost-btn" id="exportBtn">日誌を書き出す</button>
        <button type="button" class="ghost-btn" id="importDataBtn">日誌を読み込む</button>
        <button type="button" class="ghost-btn danger" id="resetBtn">最初から</button>
      </div>
    </form>`,
    {
      closeLabel: '保存して閉じる',
      onOpen(root) {
        $('#exportBtn', root).onclick = () => {
          const blob = new Blob([JSON.stringify({ ...state, settings: { ...state.settings, geminiKey: '' } }, null, 2)], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `todooo-journal-${today()}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        };
        $('#importDataBtn', root).onclick = () => {
          const input = $('#backupFile');
          input.value = '';
          input.onchange = async () => {
            try {
              const data = JSON.parse(await input.files[0].text());
              if (!Array.isArray(data.log) || typeof data.exp !== 'number') throw new Error('format');
              const key = state.settings.geminiKey;
              localStorage.setItem(STORE_KEY, JSON.stringify({ ...data, settings: { ...data.settings, geminiKey: key } }));
              location.reload();
            } catch (e) {
              toast('この頁は読み込めなかった。');
            }
          };
          input.click();
        };
        $('#resetBtn', root).onclick = () => {
          if (confirm('日誌をまっさらにしますか？（すべての記録が消えます）')) {
            localStorage.removeItem(STORE_KEY);
            location.reload();
          }
        };
      },
    },
  );
}
function saveSettingsIfOpen() {
  const f = $('#settingsForm');
  if (!f) return;
  const fd = new FormData(f);
  state.settings.name = (fd.get('name') || '').trim() || '旅人';
  state.settings.geminiKey = (fd.get('geminiKey') || '').trim();
  state.settings.model = (fd.get('model') || '').trim() || 'gemini-2.5-flash';
  state.settings.sfx = fd.get('sfx') === 'on';
  save();
  renderOracle();
}

/* ---------------------------------------------------------
   画面切り替え & イベント
   --------------------------------------------------------- */
function showView(name) {
  $$('.view').forEach((v) => (v.hidden = v.id !== `view-${name}`));
  $$('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.view === name));
  if (name === 'trail') renderTrail();
  if (name === 'shop') renderShop();
  if (name === 'oracle') renderOracle();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function syncPickers() {
  $$('.weight-opt').forEach((b) => {
    const on = +b.dataset.w === formWeight;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-checked', on);
  });
  $$('.type-opt').forEach((b) => {
    const on = b.dataset.type === formType;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-checked', on);
  });
}

function bindEvents() {
  $('#tabbar').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (t) showView(t.dataset.view);
  });

  $('#questForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#questInput');
    const title = input.value.trim();
    if (!title) {
      input.focus();
      return;
    }
    addQuest(title);
    input.value = '';
  });
  $('#weightPicker').addEventListener('click', (e) => {
    const b = e.target.closest('.weight-opt');
    if (b) {
      formWeight = +b.dataset.w;
      syncPickers();
    }
  });
  $('#typePicker').addEventListener('click', (e) => {
    const b = e.target.closest('.type-opt');
    if (b) {
      formType = b.dataset.type;
      syncPickers();
    }
  });

  $('#view-quest').addEventListener('click', (e) => {
    const done = e.target.closest('[data-done]');
    if (done) return completeQuest(done.dataset.done, done);
    const rest = e.target.closest('[data-rest]');
    if (rest) return completeRest(rest);
    const del = e.target.closest('[data-del]');
    if (del) deleteQuest(del.dataset.del);
  });

  $('#view-shop').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.buy) buy(b.dataset.buy, false);
    if (b.dataset.trade) buy(b.dataset.trade, true);
    if (b.dataset.preview) {
      Sound.preview(b.dataset.preview);
      toast('少しだけ、試しに鳴らしてみるね。');
    }
    if (b.dataset.apply) {
      state.theme = b.dataset.apply;
      save();
      applyTheme();
      renderShop();
    }
  });

  $('#view-oracle').addEventListener('click', (e) => {
    if (e.target.closest('#weeklyBtn')) receiveWeekly();
    if (e.target.closest('#chapterBtn')) receiveChapter();
  });

  // ミニプレイヤー
  $('#lanternBtn').addEventListener('click', () => {
    const p = $('#player');
    p.hidden = !p.hidden;
    $('#lanternBtn').setAttribute('aria-expanded', !p.hidden);
    if (!p.hidden) renderPlayer();
  });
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
      if (!Sound.playing) {
        Sound.play();
        setPlayingUI();
      } else Sound.switchBgm(state.audio.bgm);
      renderPlayer();
      return;
    }
    const ambBtn = t.closest('[data-amb]');
    if (ambBtn) {
      const id = ambBtn.dataset.amb;
      const on = !state.audio.amb.includes(id);
      state.audio.amb = on ? [...state.audio.amb, id] : state.audio.amb.filter((x) => x !== id);
      save();
      if (!Sound.playing && on) {
        Sound.play();
        setPlayingUI();
      } else Sound.toggleAmb(id, on);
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
        toast(`「${last.name}」を楽隊に加えた。`);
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
    if (!p.hidden && !p.contains(e.target) && !e.target.closest('#lanternBtn') && document.contains(e.target)) {
      p.hidden = true;
      $('#lanternBtn').setAttribute('aria-expanded', 'false');
    }
  });

  // モーダル
  $('#modalClose').addEventListener('click', () => {
    saveSettingsIfOpen();
    nextModal();
  });
  $('#settingsBtn').addEventListener('click', openSettings);

  // 日付が変わったら（開きっぱなしでも）その日の恵みを
  const onWake = () => {
    if (state.lastOpen !== today()) {
      dailyBlessing();
      renderAll();
    }
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && onWake());
  window.addEventListener('focus', onWake);
}

function renderAll() {
  renderHeader();
  renderLanterns();
  renderQuests();
  $('#greeting').innerHTML = greetingText();
  const cur = $$('.view').find((v) => !v.hidden)?.id.replace('view-', '');
  if (cur === 'trail') renderTrail();
  if (cur === 'shop') renderShop();
  if (cur === 'oracle') renderOracle();
}

/* ---------------------------------------------------------
   起動
   --------------------------------------------------------- */
(async function init() {
  applyTheme();
  syncPickers();
  bindEvents();
  dailyBlessing();
  renderAll();
  await LocalTracks.restore();
})();
