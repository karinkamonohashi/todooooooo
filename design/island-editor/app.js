/* 冒険日誌 Todooo — 動くお試し版（スマホの画面）
   島づくりエディタで作ったページ（app-pages.js）をひな形にして、中身だけを今の状態から作りなおして描く。
   描くのと島の動きは editor.js（APPMODE）。ここは「何を出すか」と「押したらどうなるか」。 */
(() => {
const TPL = window.TODO_PAGES;
const deep = (x) => JSON.parse(JSON.stringify(x));
const tplOf = (n) => TPL.pages.find((p) => p.name === n);
if (!tplOf('メモ帳')) TPL.pages.push({ ...deep(tplOf('クエストの紙')), name: 'メモ帳' }); // ただのメモを書いておくページ（見た目はクエストの紙と同じ木の板）
['クエストの紙', 'メモ帳'].forEach((n) => (tplOf(n).bg = '#3b2a20')); // 板のページは、掲示板と同じこげ茶の地（板が短くても、下が海に見えない）
let E = null; // 描画エンジン（editor.js が渡してくれる）

/* ================= 決まりごと（あとで変えやすいように、ここにまとめる） ================= */
const DAY_START = 4; // 朝4時で日付が変わる
const GENRES = { // is：絵の大きさの補正（人の顔の絵は160四方なので、0.4倍でほかの64四方の絵と同じ大きさ）
  work: { name: '仕事', icon: 'ui-icon05', res: 'g', face: 'ui-avatar06' }, study: { name: '勉強', icon: 'ui-gicon-book', res: 'g', face: 'ui-avatar14' }, life: { name: '暮らし', icon: 'ui-icon01', res: 'w', face: 'ui-avatar07' },
  body: { name: '健康', icon: 'ui-gicon-heart', res: 'w', face: 'ui-avatar03' }, people: { name: '交流', icon: 'ui-gicon-person', is: 0.4, res: 'm', face: 'ui-avatar20' }, hobby: { name: '趣味', icon: 'ui-icon12', res: 'm', face: 'ui-avatar09' },
  rest: { name: '休み', icon: 'ui-gicon-sleep', is: 0.4, res: 'm', face: 'ui-avatar12' }, other: { name: 'その他', icon: 'ui-gicon-mushroom', res: 'w', face: 'ui-avatar17' },
};
let fromHome = false; // クエストの紙を、島の「今日のクエスト」から開いた時
const gIco = (k, x, y, s, extra = {}) => mk(GENRES[k].icon, x, y, { ...extra, s: s * (GENRES[k].is || 1) }); // ジャンルの絵
const GKEYS = Object.keys(GENRES);
const WORK = GKEYS.filter((k) => k !== 'rest'); // 力を使うジャンル（休みは★をつけず、割合にも入れない）
const RES = { g: { name: '金', icon: 'ui-icon03' }, w: { name: '木', icon: 'ui-icon02' }, m: { name: '肉', icon: 'ui-icon04' } };
const RKEYS = ['g', 'w', 'm'];
const DUE = { today: { name: '今日中', card: '今日中' }, daily: { name: '毎日', card: '毎日' }, week: { name: '毎週', card: '毎週' }, date: { name: '予定', card: '予定' }, by: { name: 'しめきり', card: 'しめきり' }, someday: { name: 'いつか', card: 'いつか' } };
// とっておく：keep＝日が変わっても終わっていなければ、かばんへ／drop＝その日だけ（そっと消える）。書くときには聞かない（できない前提で聞かない）。しめきりはとっておく、ほかはその日だけ。紙の編集で変えられる
const missOf = (q) => q.miss || (q.due === 'by' ? 'keep' : 'drop');
// いつ：今日中・予定（この日にやる date）・しめきり（この日までに by）・くり返す（毎日 / 毎週＋曜日）
const FEEL = [[2, '余裕'], [4, 'ふつう'], [6, 'がんばった'], [8, '限界だった']];
const MOODS = { good: { name: 'ごきげん', p: 0.75 }, so: { name: 'ふつう', p: 0.6 }, slow: { name: 'のんびり', p: 0.45 } };
const BOND = [0, 15, 40, 80, 140, 220, 320]; // なかよし度の段
const DECOS = [
  { id: 'deco7', name: '草むら', price: { w: 1 } }, { id: 'deco1', name: 'きのこ', price: { m: 1 } }, { id: 'deco12', name: 'かぼちゃ', price: { w: 2 } },
  { id: 'bush2', name: 'しげみ', price: { w: 2 } }, { id: 'tree2', name: '木', price: { w: 4 } }, { id: 'duck', name: 'アヒル', price: { m: 3 } },
  { id: 'sheep', name: 'ひつじ', price: { m: 4, w: 1 } }, { id: 'deco18', name: 'かかし', price: { w: 3, g: 1 } }, { id: 'b-house1-blue', name: '小さな家', price: { w: 8, g: 4 } },
];

/* ================= 日付 ================= */
const p2 = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return keyOf(d); };
/* 時計：アプリの「いま」はぜんぶここから。本番はほんとうの時刻。デモ（お試し版）は、設定から時間を進めたり早送りしたりできる */
const DEMO = !window.TODO_PROD; // お試し版。スマホのアプリ版（TODO_PROD）では false（デモの時計と、お試し用のボタンが消える）
const CLK = (() => { try { return (DEMO && JSON.parse(localStorage.getItem('todo.clock'))) || {}; } catch (e) { return {}; } })(); // off：ずらし（ms）／sp：速さ／a：速さを変えたときの本当の時刻
const nowMs = () => { const n = Date.now(), d = ((st && st.dayOff) || 0) * 864e5; return DEMO ? n + d + (CLK.off || 0) + (n - (CLK.a || n)) * ((CLK.sp || 1) - 1) : n; }; // 本番は、デモでずらした日にち（dayOff）を使わない
const now = () => new Date(nowMs());
function clkSet(dMs, sp) { const g = nowMs() - ((st && st.dayOff) || 0) * 864e5, n = Date.now(); CLK.off = g + (dMs || 0) - n; CLK.a = n; if (sp) CLK.sp = sp; try { localStorage.setItem('todo.clock', JSON.stringify(CLK)); } catch (e) {} }
function clkReal() { CLK.off = 0; CLK.sp = 1; CLK.a = 0; try { localStorage.removeItem('todo.clock'); } catch (e) {} }
const todayKey = () => keyOf(new Date(nowMs() - DAY_START * 3600e3));
const weekOf = (k) => { const d = parse(k); d.setDate(d.getDate() - d.getDay()); return keyOf(d); };
const WD = '日月火水木金土';
// カードの小さい欄用：曜日が多いときは短く（毎日／週5回）
const weekShort = (a) => { const n = (a || []).length; return n >= 7 ? '毎日' : n >= 4 ? `週${n}回` : `毎週 ${daysTxt(a)}`; };
const daysTxt = (a) => (a && a.length ? a.slice().sort().map((i) => WD[i]).join('') : ''); // 曜日の指定（例：火木）
const todayWd = () => parse(st.today).getDay();
const hourNow = () => now().getHours();
const hourF = () => { const d = now(); return d.getHours() + d.getMinutes() / 60; }; // 19.5 ＝ 19:30

/* ================= 状態（この端末に保存） ================= */
const LS = 'todo.state';
const rid = () => Math.random().toString(36).slice(2, 9);
let st = null;
function fresh() {
  return {
    v: 1, start: null, today: null, days: [], dayOff: 0,
    quests: [
      { id: rid(), title: '皿洗い', due: 'daily', genre: 'life', star: 3, repeat: true },
      { id: rid(), title: '今日の授業のレポートを終わらせる', due: 'today', genre: 'work', star: 7 },
    ],
    log: [], restDays: {}, res: { g: 0, w: 0, m: 0 },
    rewards: [{ id: rid(), name: 'ケーキを買う', price: { g: 5 } }, { id: rid(), name: 'ゲーム1時間', price: { g: 3, m: 2 } }, { id: rid(), name: '欲しかった本', price: { g: 12 } }],
    bought: [], deco: [], bond: 0, miss: 0, lastGenre: 'life', starsUsed: [], mood: {}, gold: null, inbox: [], job: '', asked: false, worried: null,
    music: false, tab: 'today', shopTab: 'reward', jm: null, jsel: null, monthSeen: '',
  };
}
let lsRaw = null, lsBad = false, frozen = false; // lsRaw：この画面が最後に読み書きした、端末の記録そのもの／lsBad：端末にしまえなかった／frozen：新しい版の記録なので、さわらない
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
function load() {
  lsRaw = lsGet(LS); try { st = JSON.parse(lsRaw); } catch (e) { st = null; }
  if (!st || st.v !== 1) { // 読めない：はじめの状態で動かすが、元の文字は捨てない。保存先にあれば、そちらからもどす（syncPull）
    if (st && st.v > 1) frozen = true; else if (lsRaw) try { localStorage.setItem('todo.broken', lsRaw); } catch (e) {}
    st = fresh(); if (!frozen) { SM.base = 0; SM.h = ''; }
  }
  fixQuests(); }
// 前の形のクエストを今の形に：1回きりの「今週」は、その週の土曜までのしめきりに。毎週は必ず曜日がある
function fixQuests() { st.quests.forEach((q) => { if (q.due === 'week' && !q.repeat) { q.due = 'by'; q.by = addDays(weekOf(q.created || st.today || todayKey()), 6); delete q.days; } if (q.due === 'week' && !(q.days && q.days.length)) q.days = [parse(q.created || st.today || todayKey()).getDay()]; }); }
// 変わった時だけしまう。ほかのタブで先に変わっていたら、古い内容で上書きせず、新しいほうを取りこむ
function save() {
  if (frozen) return; const j = JSON.stringify(st); if (tabCheck(j) || (j === lsRaw && !lsBad)) return;
  lsWrite(j); syncLater();
}
function lsWrite(j) {
  try { localStorage.setItem(LS, j); lsRaw = j; lsBad = false; } catch (e) { if (!lsBad && E && E.S) setTimeout(() => notice('このデバイスに保存できませんでした\n空き容量をご確認ください', 4200), 0); lsBad = true; }
  return !lsBad;
}
function tabCheck(j) {
  const a = lsGet(LS), b = lsGet(SYNC_KEY); let own = false;
  if (b !== smRaw) { let m; try { m = JSON.parse(b) || {}; } catch (e) { m = {}; } own = m.uid !== SM.uid; SM = m; smRaw = b; }
  if (a === lsRaw || a === null) return false;
  let s; try { s = JSON.parse(a); } catch (e) { return false; } if (!s || s.v !== 1) return false;
  if ((j || JSON.stringify(st)) !== lsRaw && !own) keepCopy(st, 'tab'); // この画面にも、まだしまっていない変更があった：控えに
  st = s; lsRaw = a; lsBad = false; fixQuests(); homeLines = [];
  setTimeout(() => { if (modal.cur && modal.cur.ask) closeModal(); if (E && E.S) { if (modal.cur) refresh(); else go(E.S.name); } }, 0); return true;
}
// 使わないほうの記録を捨てる前に、控えを取る（この端末に、新しい順に3つまで）
function keepCopy(x, why) {
  let a; try { a = JSON.parse(lsGet('todo.kept')) || []; } catch (e) { a = []; }
  a.unshift({ at: Date.now(), why, uid: SM.uid || '', state: typeof x === 'string' ? x : JSON.stringify(x) });
  for (let n = 3; n; n--) try { localStorage.setItem('todo.kept', JSON.stringify(a.slice(0, n))); return true; } catch (e) {} return false;
}

const usualStar = () => { const a = st.starsUsed.slice(-12); if (!a.length) return 4; const c = {}; a.forEach((s) => (c[s] = (c[s] || 0) + 1)); return +Object.entries(c).sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0]; };
const bondLv = () => BOND.filter((b) => st.bond >= b).length; // 1～
const logsOn = (k) => st.log.filter((l) => l.date === k);
const dayTotal = (k) => logsOn(k).reduce((a, l) => a + l.star, 0);
// 力を使うクエストをクリアしていない日。勝手に「休み」とは決めない（忙しかっただけかもしれない）
const workOn = (k) => logsOn(k).some((l) => l.genre !== 'rest');
const since = () => st.log.reduce((m, l) => (l.date < m ? l.date : m), st.start || st.today);
const quietOn = (k) => k <= st.today && !workOn(k) && (!!st.restDays[k] || logsOn(k).length > 0 || (k < st.today && k >= since()));
const hashOf = (k) => [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const pickBy = (k, a) => a[hashOf(k) % a.length]; // 日付ごとに決まった1つ（開くたびに変わらない）
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// 紙のリボンは「いつまで」だけ（ジャンルは題名と顔でわかる）
const md = (k) => `${+k.slice(5, 7)}/${+k.slice(8)}`, mdw = (k) => `${md(k)}（${WD[parse(k).getDay()]}）`;
const leftDays = (k) => Math.round((parse(k) - parse(st.today)) / 864e5);
const nextSat = () => { const s = addDays(weekOf(st.today), 6); return s === st.today ? addDays(s, 7) : s; };
const ribbonOf = (q) => (q.later ? 'かばん' : q.due === 'date' ? (q.date === st.today ? '今日' : md(q.date)) : q.due === 'by' ? (leftDays(q.by) <= 0 ? '今日まで' : `あと${leftDays(q.by)}日`) : DUE[q.due].card);
const dueLong = (q) => (q.due === 'date' ? mdw(q.date) : q.due === 'by' ? `${mdw(q.by)}まで` : q.due === 'week' ? `毎週 ${[...daysTxt(q.days)].join('・')}` : q.repeat ? '毎日' : DUE[q.due].name);
const isDark = (q) => !q.later && (q.due === 'today' || (q.due === 'date' && q.date <= st.today) || (q.due === 'by' && leftDays(q.by) <= 0)); // 今日やるもの（赤い帯と「！」）
const DIV = '━━━ ◆ ━━━'; // 紙の区切り（星と同じ手書きの字で）
const starsTxt = (n) => '★'.repeat(n) + '☆'.repeat(8 - n);
const priceList = (p) => RKEYS.filter((k) => p[k] > 0).map((k) => [k, p[k]]);
const canPay = (p) => RKEYS.every((k) => (st.res[k] || 0) >= (p[k] || 0));
const pay = (p) => RKEYS.forEach((k) => (st.res[k] -= p[k] || 0));
// 会話の折り返し：1行 n 文字まで。区切りやすい所（、。ね よ）で折る
const DLG_TS = 34, DLG_CH = 14;
function fold(text, n, max = 3, blank = false) {
  const out = [];
  String(text).split('\n').forEach((ln) => {
    while (ln.length > n) {
      const k = Math.ceil(ln.length / n), target = Math.ceil(ln.length / k); let cut = -1; // 行の長さがそろうように、まんなかに近い区切りで折る
      for (let i = Math.max(2, target - 6); i <= Math.min(n, ln.length - 1); i++) if ('、。！？!?'.includes(ln[i - 1]) && (cut < 0 || Math.abs(i - target) < Math.abs(cut - target))) cut = i;
      if (cut < 0) cut = Math.min(n, target); out.push(ln.slice(0, cut)); ln = ln.slice(cut);
    }
    if (ln || blank) out.push(ln);
  });
  return out.slice(0, max).join('\n');
}
// n：全角で何文字ぶんの幅か。英数字は細いので、測った幅で数える。単語のとちゅうではなるべく折らず、最後の行を1文字だけにしない
const chW = (c) => (/[ -~]/.test(c) ? (/[mwMW@%]/.test(c) ? 0.95 : /[A-Z]/.test(c) ? 0.75 : /[ iljtfrI.,:;'|!()]/.test(c) ? 0.42 : 0.6) : 1), txtW = (t) => [...t].reduce((a, c) => a + chW(c), 0);
function wrap(s, n, max) {
  const t = String(s), cut = (x, w) => { let r = '', a = 0; for (const c of x) { a += chW(c); if (a > w) break; r += c; } return r; };
  if (txtW(t) <= n) return t;
  const tok = (t.match(/[A-Za-z0-9._%+\-\/:#@']+|[^]/gu) || []).flatMap((x) => (txtW(x) > n ? [...x] : [x])), L = [[]];
  if (max > 1) tok.forEach((x) => { const l = L[L.length - 1]; if (l.length && txtW(l.join('') + x) > n) { const nl = /^[、。，．！？!?」』）)ー々ぁぃぅぇぉっゃゅょァィゥェォッャュョ…～]$/.test(x) && l.length > 2 ? [l.pop(), x] : [x]; L.push(nl); } else l.push(x); });
  if (max > 1 && L.length <= max) { const e = L[L.length - 1], q = L[L.length - 2]; if ([...e.join('')].length === 1 && q && q.length > 2 && txtW(q[q.length - 1] + e.join('')) <= n) e.unshift(q.pop()); return L.map((l) => l.join('').trim()).join('\n'); }
  const head = max > 1 ? L.slice(0, max - 1).map((l) => l.join('')) : [], rest = t.slice(head.join('').length);
  return [...head.map((x) => x.trim()), cut(rest, n - 1) + '…'].join('\n');
}

/* ================= 日付が変わったとき ================= */
function rollover() {
  const t = todayKey(); if (st.today === t) return false;
  const prev = st.today; delete st.undo;
  if (!st.start) st.start = t;
  if (prev) {
    const newWeek = weekOf(prev) !== weekOf(t);
    if (newWeek && weekUsed(weekOf(prev))) st.inbox.push({ k: 'weekLetter' });
    st.quests.forEach((q) => {
      if (q.later) return;
      if (q.repeat && q.done && (q.due !== 'week' || newWeek || (q.days && q.days.length))) q.done = false; // くり返すものは、また貼り出す
      else if (!q.done && !q.repeat && (q.due === 'today' || (q.due === 'date' && q.date < t) || (q.due === 'by' && q.by < t))) { // できなかったもの：責めないし、知らせもしない
        if (missOf(q) === 'keep') { q.later = true; q.laterFrom = prev; } else q.gone = true; } // 残すものは相棒のかばんへ、それ以外はそっと消える
    });
    st.quests = st.quests.filter((q) => !(q.done && !q.repeat) && !q.gone);
    // 何もしなかった日のつぎも、相棒は小さなおみやげを持ってくる
    // ★8 が続いていたら、相棒が気づかう
    const recent = st.days.slice(-3);
    if (recent.length === 3 && recent.every((d) => logsOn(d).some((l) => l.star >= 8)) && st.worried !== prev) { st.inbox.push({ k: 'worry' }); st.worried = prev; }
  }
  st.today = t; if (!st.days.includes(t)) st.days.push(t);
  st.mood[t] = pick(Object.keys(MOODS));
  if (!st.gold) st.gold = t; // はじめての日は、すぐ見つかる
  if (st.days.length >= 3 && !st.asked && !st.inbox.some((x) => x.k === 'askJob')) st.inbox.push({ k: 'askJob' });
  save(); return true;
}

/* ================= 相棒のことば ================= */
const FACE = { goblin: 'ui-face-goblin', normal: 'ui-face-normal', smile: 'ui-face-smile', calm: 'ui-face-calm', wow: 'ui-face-wow', worry: 'ui-face-worry', shy: 'ui-face-shy', nico: 'ui-face-nico', shock: 'ui-face-shock', happy: 'ui-face-happy', plain: 'ui-face-plain', cry: 'ui-face-cry',
  panic: 'ui-face-panic', laugh: 'ui-face-laugh', sparkle: 'ui-face-sparkle', drool: 'ui-face-drool', sulk: 'ui-face-sulk',
  'v-fisher': 'ui-face-v-fisher', 'v-merchant': 'ui-face-v-merchant', 'v-archer': 'ui-face-v-archer', 'v-monk': 'ui-face-v-monk', 'v-hanabi': 'ui-face-v-hanabi' }; // お客さんの顔（お客さんごとにちがう人。相棒の色ちがいは使わない）
const L = (t, f = 'normal') => ({ t, f });
// 会話：1つの「話」は何行かのセリフ（相棒とゴブリンのかけあいもある）。最近話したものは、しばらく出さない
const season = () => { const m = now().getMonth() + 1; return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn'; };
function pickFresh(talks) {
  st.heard = st.heard || []; const fresh = talks.filter((x) => !st.heard.includes(x[0].t)), t = pick(fresh.length ? fresh : talks);
  st.heard.push(t[0].t); if (st.heard.length > 24) st.heard.shift(); save(); return t;
}
function greet() {
  const h = hourNow(), t = st.today, open = boardList('today').length, wd = now().getDay(), y = st.days[st.days.length - 2];
  const hi = h >= 4 && h < 10 ? [L('おはよう。\nよく眠れた？', 'smile'), L('おはよ。\n今日の空、いい色だよ。', 'smile'), L('ふあ……おはよう。\nボクもいま起きたとこ。', 'calm'), L('おはよう。\nコーヒーいれたけど、飲む？', 'smile')]
    : h < 17 ? [L('やあ。\nちょっと休憩？', 'smile'), L('いらっしゃい。\n島は今日も平和だよ。', 'smile'), L('あ、来た。\nちょうどパン焼けたとこ。', 'smile'), L('お昼、なに食べた？\nボクはパン。', 'smile')]
    : h < 22 ? [L('おかえり。\n今日もおつかれさま。', 'smile'), L('おかえり。\n夕焼け、見えた？', 'calm'), L('おかえりー。\n待ってたよ。', 'shy'), L('おかえり。\nここ、座っていいよ。', 'calm')]
    : [L('こんばんは。\n星がきれいな夜だよ。', 'calm'), L('まだ起きてたんだ。\nボクもちょっとねむい。', 'calm'), L('こんばんは。\n夜って、しずかでいいね。', 'calm')];
  const a = [st.days.length <= 1 ? L('ここがボクたちの島。\nこれから、よろしくね。', 'smile') : pick(hi)];
  const next = [];
  if (y && st.restDays[y]) next.push(L('きのう、何してた？\nボクは昼まで寝てた。', 'calm'));
  if (y && dayTotal(y) >= 12) next.push(L('きのう、掲示板の紙が\nずいぶん減ってた。', 'calm'));
  if (wd === 1) next.push(L('月曜か。\n鳥だけ元気。', 'calm'));
  if (wd === 5) next.push(L('金曜だ。\n夜、行商人さんが来るよ。', 'smile'));
  if (wd === 0 || wd === 6) next.push(L('休みの日って、\n朝ごはんがおそくなる。', 'smile'));
  if (open) next.push(pick([L(`掲示板に${open}枚あるよ。\nどれからでも。`), L(`今日は${open}枚。\nさっき風で1枚めくれてた。`, 'smile')]));
  else if (logsOn(t).length) next.push(L('今日のぶん、終わったんだ。\nお茶いれるけど、飲む？', 'smile'));
  else next.push(pick([L('今日はなにしよっか。'), L('今日は、掲示板が空っぽ。', 'calm')]));
  a.push(pick(next));
  return a;
}
function chatter() {
  const h = hourNow(), n = st.days.length, a = [
    // 島のこと
    [L('島の空気、きもちいいね。', 'calm')],
    [L('ひつじって、ずっと\n草食べてるよね。', 'smile'), L('……ボクも、\nおなかすいてきた。', 'shy')],
    [L('アヒルの親子、\n今日も行進してたよ。', 'smile')],
    [L('風が、海のにおいを\nはこんでくるね。', 'calm')],
    [L('木の下でねころぶとね、\n葉っぱのすき間が光るの。', 'calm')],
    [L('きのこ、生えてたよ。\n……食べないけどね。', 'smile')],
    [L('岩の上って、\nほんのりあったかいんだよ。', 'calm')],
    [L('波の音って、\nずっと聞いていられるね。', 'calm')],
    // 相棒のこと
    [L('最近ね、ギターの練習\nしてるんだ。', 'shy'), L('まだ3つしか\nコード弾けないけど。', 'smile')],
    [L('編みもの、はじめたの。\nマフラーになる予定。', 'smile'), L('……いまは、\nながい四角。', 'shy')],
    [L('パンを焼くとね、\n家じゅういいにおいになるの。', 'smile')],
    [L('ボクの好きな食べもの？\nあったかいスープ。', 'smile')],
    [L('ゆうべ、空を飛ぶ夢を\nみたよ。', 'wow'), L('落ちる前に起きたから、\nセーフ。', 'smile')],
    [L('ボクね、ちょっとだけ\n方向おんちなの。', 'shy'), L('島の中でも、\nたまに迷う。', 'shy')],
    [L('この家、ボクが\n自分でかざったんだよ。', 'smile')],
    [L('この髪、毎朝\nまとめるの大変なんだよ。', 'shy')],
    // きみのこと（せかさない）
    [L('お茶いれたけど、飲む？\n……あ、そっちには届かないか。', 'smile')],
    [L('ボク、いま遠くの雲見てた。\nきみも見る？', 'calm')],
    [L('肩、こってない？\nボクはギターで、指がこってる。', 'smile')],
    // ゴブリンくん
    [L('ゴブリンくん、いちおう\n敵なんだけどね。', 'smile'), L('なんか、\nにくめないんだよね。', 'calm')],
    [L('ゴブリンくんのたいまつ、\nずっと持ってて重くないのかな。', 'calm'), G('……重い。'), L('……きこえてたんだ。', 'wow')],
    [L('この前、ゴブリンくんが\nひつじに追いかけられてた。', 'smile'), G('……あれは、作戦だ。')],
    [L('ゴブリンくんって、\n名前あるのかな。', 'calm'), G('……ある。\n……ないしょだ。')],
  ];
  // お客さん：ゴブリンの話は、ゴブリンがいるときだけ。ほかのお客さんが来ていたら教える
  const vi = visitNow();
  if (!vi || vi.k !== 'gob') for (let i = a.length - 1; i >= 0; i--) if (a[i].some((l) => l.f === 'goblin' || /ゴブリン/.test(l.t))) a.splice(i, 1);
  if (vi && vi.k !== 'gob') a.push([L(`いま、${vi.name}が
来てるよ。`, 'smile')], [L(`${vi.name}、
あいさつしてみたら？`, 'smile')]);
  // 季節
  const se = season();
  if (se === 'winter') a.push([L('さむいね。\nあったかくしてる？', 'calm')], [L('冬の朝の空気って、\nキンってするよね。', 'calm')], [L('雪、ふるかな。\nふったら雪だるま作ろ。', 'smile')]);
  if (now().getMonth() === 11) a.push([L('もうすぐ、今年も\nおしまいだね。', 'calm'), L('大そうじ、\nまだしてない。', 'shy')]);
  if (se === 'spring') a.push([L('お花、\nさきはじめたね。', 'smile')], [L('ぽかぽかで、\nねむくなっちゃう。', 'calm')]);
  if (se === 'summer') a.push([L('あついね……\n日かげにいこ。', 'calm')], [L('海、きらきらしてる。', 'smile')]);
  if (se === 'autumn') a.push([L('葉っぱの色が、\nかわってきたね。', 'calm')], [L('おいもの季節だね。\n焼きいも食べたい。', 'smile')]);
  // 時間
  if (h >= 22 || h < 4) a.push([L('夜の島って、\nしずかでいいよね。', 'calm')], [L('ボク、夜はここで\nぼーっとするのが好き。', 'calm')]);
  if (h >= 4 && h < 10) a.push([L('朝ごはん、\nなに食べた？', 'smile')]);
  // いまのきみ
  if (boardList('today').length >= 4) a.push([L('掲示板、にぎやかだね。', 'wow'), L('ボクなら、いちばん\n楽そうなのからやる。', 'smile')]);
  if (st.res.g >= 5) a.push([L('金、けっこうたまってきたね。\nごほうび、なにか買う？', 'smile')]);
  if (!st.rewards.length) a.push([L('ショップでね、自分への\nごほうびを決められるよ。', 'smile')]);
  const lg = { work: L('お仕事の日？\nおつかれさま。', 'calm'), study: L('勉強してたんだ。\n何の勉強？', 'smile'), life: L('家のこと、やってたんだ。\nおつかれさま。', 'calm'), body: L('からだのこと？\nボクは今朝、足つった。', 'smile'), people: L('人と会うのって、\nけっこうつかれるよね。', 'calm'), rest: L('休めた？　ボクもさっき、\nひなたでぼーっとしてた。', 'calm'), hobby: L('好きなこと、してたんだ。\nいいな。', 'smile'), other: L('いろいろ、やってたんだ。\nおつかれさま。', 'calm') }[st.lastGenre];
  if (lg && st.log.length) a.push([lg]);
  const md = st.mood[st.today]; if (md === 'good') a.push([L('今朝、パンが\nうまく焼けた。', 'smile')]); if (md === 'slow') a.push([L('今日、まだ\nパジャマなんだよね。', 'calm')]);
  if (st.music) a.push([L('この曲、すき。\nゆらゆらしちゃう。', 'smile')]);
  if (n >= 7 && n % 7 === 0) a.push([L(`きみと会って、もう${n}日か。\nあっというまだね。`, 'smile')]);
  if (st.deco.length >= 3) a.push([L('この島、ちょっとずつ\nにぎやかになってきたね。', 'smile')]);
  // なかよし
  if (bondLv() >= 2) a.push([L('きみと話すの、\nけっこう好き。', 'shy')]);
  if (bondLv() >= 3) a.push([L('マフラー、できたら\nきみにも見せる。', 'smile')]);
  if (bondLv() >= 4) a.push([L('ギター、きみの前なら\nまちがえてもいいや。', 'shy')]);
  // ふだんのこと
  if (st.job === 'study') a.push([L('勉強のとき、ボクも\n横で本読んでていい？', 'smile')]);
  if (st.job === 'work') a.push([L('仕事のあとって、\n何食べてるの？', 'calm')]);
  if (st.job === 'home') a.push([L('家のこと、終わりないよね。\nボクの家も散らかってる。', 'smile')]);
  return a;
}
// ときどきのメタ発言（画面の向こうのきみに気づいている相棒）
// ないしょ話：きみにだけ、小声で。島のみんなは、きみの声を知らない。掲示板の向こうと話せるのは相棒だけ
// 悪口にしない（ちょっと笑える・かわいい範囲）。画面やアプリの話はしない。めったに出さない
const W = (t, f = 'shy') => L('（小声で）\n' + t, f);
function meta() {
  const h = hourNow(), a = [
    W('消えた依頼書の題名、\nボク、ぜんぶ覚えてる。'), W('マフラーが四角なの、わざと。\n……終わっちゃうから。'),
    W('夜のギター、ほんとは\n掲示板に向かってひいてる。'), W('そっちのことば、覚えた。\n「おつかれさま」。あってる？'),
    W('依頼書がくると、ちょっと\n外に出た気分になる。'), W('ひつじのボス、ほんとは\nボクより足おそい。ないしょ。'),
  ];
  if (h >= 22 || h < 4) a.push(W('夜は、みんな寝てるから\nきみとボクだけ。', 'calm'));
  if ((st.opens || 0) >= 4) a.push(L('また来てくれたの？\nふふ。', 'shy'));
  return a;
}
// お客さんの話のあと、ときどき、きみにだけひとこと
const ASIDE = {
  fisher: [W('長ぐつ、家に12足あるって。\n……ぜんぶ右足。', 'smile')],
  monk: [W('先週も、ここで止まってた。', 'smile'), W('パン、半分って言ったけど\nほんとは3分の2あげてる。', 'smile')],
  archer: [W('さっき1本、当たってた。\n……ちょっと、にやけてた。', 'smile')],
  merchant: [W('あの石、先月もあった。\n先々月も。', 'smile')],
  hanabi: [W('夜、線香花火だけ\nこっそりやってた。', 'smile')],
  gob: [W('たいまつ、きのう消えかけた。\n本人は気づいてない。', 'smile'), W('ゴブリンくん、毎朝いちばんに\n掲示板見てる。', 'smile')],
};
const withAside = (t, k) => (Math.random() < 0.25 && ASIDE[k] ? t.concat([pick(ASIDE[k])]) : t);
// ときどき、深いこと。相棒が自分の失敗に、自分で声をかける（きみに言わない）。読んだきみが「あ、自分もそれでいいのか」と気づく
// ことばはかんたんに。教訓にしない。疲れの種類で選ぶ：がんばり・人間関係・将来のあせり・仕事
const A = (t) => L(t, 'normal');
const DEEP = {
  hard: [
    [A('（木を運んでいたら、\n落とした）'), L('……あ。', 'shock'), L('拾えばいいか。落ちこんでても\n木は運ばれないし。', 'calm')],
    [L('きのう、がんばりすぎた。\n今日、からだが重い。', 'worry'), L('きのうのボクが、がんばったから\n今日のボクは、休む係。', 'calm')],
    [L('木ひろい、とちゅうでやめた。', 'normal'), L('つかれたらやめていいって、\nボクが決めたから。', 'calm')],
    [A('（マフラーを見ている）'), L('1目とばしてた。', 'worry'), L('……でも、遠くから見たら\nわかんない。だれも気づかない。', 'smile')],
  ],
  people: [
    [L('ゴブリンくんに、ちょっと\n言いすぎた。', 'worry'), L('あした、パン持っていこ。\nそれでいいや。', 'calm')],
    [L('行商人さんの石、また買っちゃった。\nことわれなかった。', 'worry'), L('……ことわっても、たぶん\nきらわれないのにね。', 'calm')],
    [L('修道士さんとの約束、\nわすれてた。', 'worry'), L('あやまったら、笑ってた。\nボクが思うより、みんなやさしい。', 'smile')],
  ],
  future: [
    [A('（ギターをひいている）'), L('また同じとこで、まちがえた。', 'worry'), L('……でも、きのうより\n1小節先まで行けた。', 'smile')],
    [L('弓使いさん、毎日練習してる。\nボクは5分だけ。', 'worry'), L('……でも、きのうのボクよりは\n5分多い。', 'smile')],
    [L('島のみんな、ボクより\nなんでもできる。', 'worry'), L('……でも、パンはボクがいちばん。\n1個あれば、いいや。', 'smile')],
  ],
  work: [
    [A('（パンをこがした）'), L('あーっ！', 'cry'), L('……こげたとこ、けずれば\n食べられる。', 'calm'), L('全部だめになったわけじゃ\nないし。', 'calm')],
    [L('寝坊した。', 'shock'), L('からだが寝たかったんだと思う。', 'calm'), L('からだのほうが、\nボクより正直だから。', 'calm')],
    [L('木、3本のつもりが1本。', 'worry'), L('……1本でも、\n0本よりは、木。', 'smile')],
  ],
};
const RE_PEOPLE = /電話|連絡|返信|メール|LINE|ライン|飲み会|面談|上司|先輩|後輩|友|家族|親|彼|謝|相談|集まり/;
const RE_FUTURE = /就活|転職|面接|ES|履歴書|試験|資格|勉強|受験|将来|貯金|課題|レポート|論文/;
function deepTalk() {
  if (bondLv() < 1 || (st.deepDay && addDays(st.deepDay, 3) > st.today) || Math.random() > 0.35) return null;
  const y = st.days[st.days.length - 2], recent = st.log.filter((l) => l.date >= addDays(st.today, -3) && l.genre !== 'rest'), tt = recent.map((l) => l.title || '').join(' ');
  const k = (y && dayTotal(y) >= 12) || dayTotal(st.today) >= 12 ? 'hard' : RE_PEOPLE.test(tt) || recent.some((l) => l.genre === 'people') ? 'people' : RE_FUTURE.test(tt) || recent.some((l) => l.genre === 'study') ? 'future' : recent.some((l) => l.genre === 'work') ? 'work' : pick(Object.keys(DEEP));
  st.deepSeen = st.deepSeen || []; const pool = DEEP[k].filter((x) => !st.deepSeen.includes(x[0].t)), t = pick(pool.length ? pool : DEEP[k]);
  st.deepSeen.push(t[0].t); if (st.deepSeen.length > 9) st.deepSeen.shift(); st.deepDay = st.today; save(); return deep(t);
}
/* ================= 相棒のくらし（時間ごとの「いまやってること」） =================
   相棒は、こちらと同じ時間を生きている。ギターを1時間練習するなら、その1時間はギターの話。
   where：island＝島にいる（その場でやっている）／home＝家の中（島にはいない。家をタップすると声だけ）
   busy：0 ふつうに話せる／1 ちょっと手がはなせない／2 集中している・寝ている（すぐ返事が短くなる）
   start：はじめたころ　mid：とちゅう　end：おわりごろ　short：何度も話しかけたとき　quiet：もっと話しかけたとき
   days を書くと、その曜日だけ（0＝日〜6＝土）。上から順に見て、最初に合ったもの。どれにも合わない時間は「ひま」 */
const LIFE = [
  { k: 'sleep', from: 0, to: 6.5, where: 'home', busy: 2, name: 'ねてる',
    start: [L('（家の中から）\n「……もう、ねるね……」', 'calm')], mid: [L('……\n（返事がない。ねているみたい）', 'calm'), L('「……むにゃ。\nスープ、おかわり……」', 'calm')], end: [L('「……ん……\nもうすぐ朝……？」', 'calm')],
    short: [L('「……ぐう」', 'calm'), L('（寝がえりの音がした）', 'calm')], quiet: [L('……\n（ぐっすりねている）', 'calm'), L('（家の中は、しんとしている）', 'calm'), L('「……すぅ……すぅ……」', 'calm')] },
  { k: 'coffee', from: 6.5, to: 7.5, where: 'island', busy: 0, name: '朝のコーヒー',
    start: [L('おはよ。外でコーヒー\nのむのが、すきなの。', 'calm')], mid: [L('朝のコーヒー、\nいちばんすきな時間。', 'smile'), L('きみも、なにか\nあったかいの飲んだ？', 'smile')], end: [L('よし、目がさめてきた。', 'smile')],
    short: [L('ん？\nコーヒーのむ？', 'smile'), L('ふー、ふー。\n（さましている）', 'calm')], quiet: [L('……\n（湯気をながめている）', 'calm')] },
  { k: 'work', from: 9, to: 10, where: 'island', busy: 1, name: '島のしごと', act: 'work',
    start: [L('さて、島のしごと\nしてこよっと。', 'smile')], mid: [L('まき、だいぶ\nたまってきたよ。', 'smile'), L('ふう。いい汗かいた。', 'smile')], end: [L('今日のぶんは、\nこれでおしまい。', 'smile')],
    short: [L('ん、いま手がはなせない。', 'calm'), L('よいしょっ……と。', 'calm')], quiet: [L('……\n（せっせと働いている）', 'calm')] },
  { k: 'bread', from: 10, to: 11, days: [2, 4, 6], where: 'home', busy: 1, name: 'パン作り',
    start: [L('（家の中から）\n「いまからパン焼くよー」', 'smile')], mid: [L('「いまパン生地\nこねてるの。あとでね」', 'smile'), L('（パンを焼く、\nいいにおいがする）', 'calm')], end: [L('「焼けたー！\nあとでひとつあげる」', 'smile')],
    short: [L('「手がこなだらけなの～」', 'shy'), L('「もうちょっと\nまってて～」', 'smile')], quiet: [L('（コトコト……\nいそがしそう）', 'calm')] },
  { k: 'knit', from: 15, to: 16, where: 'home', busy: 1, name: '編みもの',
    start: [L('（家の中から）\n「編みもの、つづきやろっと」', 'smile')], mid: [L('「いま、マフラーの\nいいところなの」', 'smile'), L('「ひと目、ふた目……\nあ、まちがえた」', 'shy')], end: [L('「今日はここまで。\nちょっと長くなったよ」', 'smile')],
    short: [L('「ん、ちょっと待って。\nいま数えてるの」', 'calm'), L('「ひと目、ふた目……」', 'calm')], quiet: [L('（家の中は、\nしずか）', 'calm'), L('（編み棒の、\nカチカチいう音）', 'calm')] },
  { k: 'work2', from: 16.5, to: 17.5, where: 'island', busy: 1, name: '島のしごと', act: 'work',
    start: [L('夕方のしごと、\nしてこよっと。', 'smile')], mid: [L('明るいうちに、\nやっちゃわないとね。', 'calm')], end: [L('ふう、おしまい。\nゆうごはん、なににしよ。', 'smile')],
    short: [L('ん、いま手がはなせない。', 'calm'), L('よいしょっ……と。', 'calm')], quiet: [L('……\n（せっせと働いている）', 'calm')] },
  { k: 'guitar', from: 19, to: 20, where: 'home', busy: 2, name: 'ギター練習',
    start: [L('（家の中から）\n「よし、ギター練習するか」', 'smile')], mid: [L('「いまFのコード。\n指がつりそう……」', 'shy'), L('（家の中から、\nつっかえつっかえのギター）', 'calm'), L('「ちょっとずつ、\n音がきれいになってきた」', 'smile')], end: [L('「ふー、1時間やった。\nちょっとうまくなったかも」', 'smile')],
    short: [L('「ん？ いま弾いてる」', 'calm'), L('「あとちょっとだけ\n練習させて」', 'shy')], quiet: [L('♪～\n（家の中から、ギターの音）', 'calm'), L('（同じところを、\nなんかいも弾いている）', 'calm')] },
  { k: 'stars', from: 21, to: 22, where: 'island', busy: 0, name: '星をみる',
    start: [L('外、すずしいね。\nちょっと星みてる。', 'calm')], mid: [L('あの星、いつも\nあそこにあるんだ。', 'calm'), L('……そっちの空にも、\n星、見えてる？', 'calm')], end: [L('さて、中に入ろっと。', 'calm')],
    short: [L('しー。\nいま流れ星まってるの。', 'calm'), L('ん？', 'calm')], quiet: [L('……\n（空を見上げている）', 'calm')] },
  { k: 'read', from: 22, to: 23, where: 'home', busy: 1, name: '読書',
    start: [L('（家の中から）\n「ねる前に、ちょっと本よも」', 'calm')], mid: [L('「いまね、旅のお話\nよんでるの」', 'smile'), L('「この本の主人公、\nちょっときみに似てる」', 'shy')], end: [L('「……ふあ。\nねむくなってきた」', 'calm')],
    short: [L('「ん……いいところ」', 'calm'), L('「あと1ページだけ」', 'shy')], quiet: [L('（ページをめくる音）', 'calm'), L('（家の中は、しずか）', 'calm')] },
  { k: 'bed', from: 23, to: 24, where: 'home', busy: 1, name: 'ねるじゅんび',
    start: [L('（家の中から）\n「そろそろ、ねるじゅんび」', 'calm')], mid: [L('「きみも、\nあったかくしてねてね」', 'calm')], end: [L('「おやすみ。\nまたあしたね」', 'calm')],
    short: [L('「……ねむい」', 'calm')], quiet: [L('（あかりが、\nひとつ消えた）', 'calm')] },
];
const lifeDay = (x) => !x.days || x.days.includes(now().getDay());
function lifeNow() { const h = hourF(); return LIFE.find((x) => lifeDay(x) && h >= x.from && h < x.to) || null; }
const lifePhase = (x) => { const r = (hourF() - x.from) / (x.to - x.from); return r < 0.2 ? 'start' : r > 0.85 ? 'end' : 'mid'; };
// 話しかけた回数（本当の時間で10分のあいだ）。人は、何度も話しかけられたら返事が短くなる
let talkLog = [];
function talkN() { const n = Date.now(); talkLog = talkLog.filter((t) => n - t < 10 * 60e3); talkLog.push(n); return talkLog.length; }
const BUSY_AT = [[5, 8], [3, 6], [3, 5]]; // busy ごとに［短くなる回数, だまる回数］。だまったあと2回でおれる
// 同じ返事が続かないように
let lastT = '';
function pickNo(list) { const l = list.filter((x) => x.t !== lastT); const r = pick(l.length ? l : list); lastT = r.t; return r; }
// だまっているときの、ちょっとした動き（毎回ちがう）
const QUIET_ANY = [L('……\n（ちらっとこっちを見た）', 'calm'), L('……\n（聞こえないふりをしている）', 'smile'), L('……\n（ちょっと口がゆるんでる）', 'shy'), L('……\n（背中を向けた）', 'calm')];
// 何度も話しかけたら、とうとうおれる（そのあとは、また最初から）
const GIVE = {
  sleep: [[L('……ん……？\nなに……こんな時間に……', 'calm'), L('……ねむれないの……？\nボクもちょっと起きてよっか……', 'calm'), L('……ぐう。', 'calm')], [L('……もー……\nおきちゃったじゃん……', 'worry'), L('……おやすみ。\nきみも、ねてね……', 'calm')]],
  guitar: [[L('「もー！ 気になって\n練習できないよ」', 'worry'), L('（ドアがあいて、\n相棒が出てきた）', 'smile'), L('……ちょっと休憩。\nなにか話したかったの？', 'shy')]],
  knit: [[L('「あっ、目、とばした。\n……きみのせいだよ」', 'worry'), L('（ドアがあいて、\n相棒が出てきた）', 'smile'), L('……うそ。\nちょっと休憩しよっか。', 'smile')]],
  work: [[L('ふう。じゃあ、\nちょっと休憩しよっか。', 'smile')]], work2: [[L('もー、しごとにならないよ。\n……休憩ね。', 'smile')]],
  stars: [[L('流れ星、見のがしちゃった。\n……まあいっか。', 'smile'), L('いっしょに見る？', 'shy')]],
  read: [[L('「……しおり、はさんだ」', 'smile'), L('（ドアがあいて、\n相棒が出てきた）', 'smile'), L('かまってほしいんでしょ。\nわかってるよ。', 'shy')]],
  bread: [[L('（ドアがあいた）\n「もー、こなだらけだよ」', 'worry'), L('焼けるまで、\nちょっと休憩。', 'smile')]],
  coffee: [[L('はい、きみのぶんも。\n（コーヒーをいれてくれた）', 'smile')]],
  bed: [[L('（ドアがあいた）\n「……もうちょっとだけ、\nおしゃべりする？」', 'shy')]],
  free: [[L('もー、さっきから\nどうしたの？', 'smile'), L('さみしいの？\n……ボクもちょっとね。', 'shy')], [L('つんつん返し！', 'wow'), L('……ふふ。\nおあいこね。', 'smile')], [L('そんなに呼ぶなら、\nいっしょにぼーっとしよ。', 'calm'), L('……\n（となりに座った）', 'calm')]],
};
let lifeBreak = 0; // おれたあとは、しばらく休憩（家にいたら出てくる。ふつうにおしゃべりできる）
const lifeCur = () => (Date.now() < lifeBreak ? null : lifeNow());
function giveIn(k) { talkLog = []; if (k !== 'sleep' && k !== 'free') lifeBreak = Date.now() + 5 * 60e3; const g = GIVE[k] || GIVE.free; return deep(pick(g)); }
function lifeLines(x, n) {
  const [a, b] = BUSY_AT[x.busy];
  if (n >= b + 2) return giveIn(x.k);
  if (n >= b) return [pickNo(x.quiet.concat(x.where === 'home' ? [] : QUIET_ANY))];
  if (n >= a) return [pickNo(x.short)];
  const ph = lifePhase(x); return [pickNo(x[ph].concat(ph === 'mid' ? [] : x.mid))];
}
// ひまなとき：何度も話しかけると、だんだん短く → だまる → おれる
const FREE_SHORT = [L('ん？', 'plain'), L('なあに？', 'smile'), L('ふふ。\nどうしたの？', 'shy'), L('……ボクの顔、\nなにかついてる？', 'shy'), L('はいはい、\nここにいるよ。', 'smile'), L('呼んだ？', 'plain')];
const FREE_QUIET = [L('……\n（ぼーっと空を見ている）', 'calm'), L('……\n（鼻歌をうたっている）', 'calm'), L('……\n（ひつじを数えている）', 'calm')].concat(QUIET_ANY);

/* ================= お客さん（曜日と時間で、島に来るキャラが変わる） =================
   いつもゴブリンがいた場所に来る。days：曜日、from〜to：時間。上から順に見て、最初に合ったもの。だれもいない時間もある */
const VISIT = [
  { k: 'fisher', id: 'u-lancer-red', name: '釣り人さん', days: [0], from: 6, to: 15, stay: 1 },
  { k: 'monk', id: 'u-monk-purple', name: '旅の修道士さん', days: [2], from: 10, to: 17 },
  { k: 'archer', id: 'u-archer-yellow', name: '弓使いさん', days: [4], from: 8, to: 16 },
  { k: 'merchant', id: 'u-warrior-black', name: '行商人さん', days: [5], from: 18, to: 23, stay: 1 },
  { k: 'hanabi', id: 'gob-tnt-yellow', name: '花火師さん', days: [6], from: 10, to: 20, stay: 1, calm: 1 },
  { k: 'gob', id: 'gob-torch-blue', name: 'ゴブリンくん', days: [0, 1, 2, 3, 4, 5], from: 9, to: 21, s: 0.8 },
];
function visitNow() { const h = hourF(), wd = now().getDay(); return VISIT.find((v) => v.days.includes(wd) && h >= v.from && h < v.to) || null; }
const V = (t) => L(t, 'normal'); // （下で、お客さんごとの顔に入れかえる）
function visitLines(v) {
  if (v.k === 'gob') return gobLines();
  const V = (t) => L(t, 'v-' + v.k); // しゃべっているお客さんの顔を出す
  const lines = {
    fisher: [[V('しーっ。いま、ゴンザレスがくる。'), L('……ゴンザレスって、\n魚の名前なんだって。', 'smile')], [V('きのうは長ぐつ。\nでも、いい長ぐつだった。')], [V('のりこ……\n今日も来なかったか。'), L('のりこも、魚。', 'calm')], [V('日曜は、ここの海がいちばん。'), L('毎週来てくれるんだよ。', 'smile')]],
    monk: [[V('よいですか……\nええと、なんでしたっけ。')], [V('かくして、島の勇者は……\nあれ、今日は何曜日？'), L('火曜日だよ。', 'smile')], [V('遠い町から歩いてきました。\n足が、とても、いたい。')], [V('そのパン……\nいえ、なんでもありません。'), L('……あとで、半分あげる。', 'smile')]],
    archer: [[V('何本うったか？\n数えてない。')], [V('当たったのは……2本。先月。')], [V('ふん。この島、\n風がやさしすぎる。')], [V('あんたのギター、聞こえてた。'), L('……へただったでしょ。', 'shy'), V('わたしの矢と、いい勝負。')]],
    merchant: [[V('金曜の夜だけ、店を出してるよ。')], [V('その石？　銀貨3枚。\n……2枚でもいい。')], [V('1週間おつかれさん。\n今日は、まけとくよ。')], [V('相棒くんのギター、いくら？'), L('売らないよ。', 'smile')]],
    hanabi: [[V('花火師だよ。\n……まだ、1回も上げてない。')], [V('今夜こそ、上げる。'), L('……先週も言ってた。', 'smile')], [V('これ、いちばんの自信作。\nだから、もったいない。')], [V('火は、つけない。\n見せてるだけ。'), L('……いま、ついてるよ。', 'wow')]], // 上げたいのに、もったいなくて上げられない
  }[v.k];
  return withAside(pickFresh(lines), v.k);
}
/* ================= クエストを終えたとき、島の相棒が話す =================
   相棒は「反応係」ではなく、自分の暮らしをしている人。ほめない・★やお礼の話はしない。
   ふつうの短い返事が7割、題名のことば（辞書）から聞いてくるのが3割くらい。外には送らない。
   依頼書は島のことばに訳されて届く（訳はときどきへん）→ 辞書が外れても、聞いているだけなので困らない */
const QW = [
  [/レポート|課題|宿題|論文|提出|ゼミ|卒論|レジュメ/, [[L('レポートって、何書くの？\nこっちには、ああいうのない。', 'normal')], [L('それ、何枚くらい書くの？', 'normal')]]],
  [/テスト|試験|勉強|復習|予習|単語|暗記|過去問/, [[L('何の勉強？', 'normal')], [L('勉強かあ。\nボクは、ずっと前に1回やめた。', 'calm')]]],
  [/皿|食器|洗い物/, [[L('そっちは、皿を毎日洗うの？\nこっちは、雨の日に外に出しとく。', 'normal')]]],
  [/洗濯|せんたく|干す|たたむ/, [[L('外に干した？\nこっちは今日、いい風。', 'normal')]]],
  [/掃除|そうじ|片付|片づ|整理|ゴミ|ごみ/, [[L('片づけたんだ。\nボクの家も、そろそろあぶない。', 'normal')]]],
  [/料理|ごはん|ご飯|自炊|弁当/, [[L('なに作ったの？', 'normal')], [L('いいな。\nこっちは今日もパン。', 'calm')]]],
  [/買い物|かいもの|スーパー/, [[L('何買ったの？\nこっちは、金曜しか店が来ない。', 'normal')]]],
  [/病院|歯医者|通院|検診/, [[L('病院、行ってきたんだ。\n……だいじょうぶだった？', 'worry')]]],
  [/電話|連絡|返信|メール|LINE|ライン/, [[L('返事って、\nつい「あとで」ってなるよね。', 'normal')]]],
  [/ジム|筋トレ|運動|ランニング|散歩|ストレッチ|ヨガ/, [[L('ボク、かけっこで\nひつじに負けたことある。', 'normal')], [L('どこまで行ったの？', 'normal')]]],
  [/風呂|ふろ|シャワー/, [[L('おふろかあ。\nこっちは川しかない。', 'normal')]]],
  [/早寝|睡眠/, [[L('もう寝るの？\nじゃあ、ボクも。', 'calm')]]],
  [/仕事|会議|資料|ミーティング|打ち合わせ|残業/, [[L('会議って、\nみんなで何するの？', 'normal')], [L('仕事かあ。\nボクの仕事は、木ひろい。', 'calm')]]],
  [/ギター|ピアノ|楽器|歌/, [[L('え、ギター？\nボクもいま練習してる。', 'wow')]]],
  [/読書|本を/, [[L('何の本？\nボク、同じのを3回読んでる。', 'normal')]]],
  [/手続き|役所|書類|申請|振込|支払/, [[L('それ、訳がむずかしくて\n何のことかわからない。', 'normal')]]],
  [/早起き|起きる|おきる/, [[L('早起き？\nボクは鳥に起こされる。', 'normal')]]],
];
// 適当に書いた題名：短すぎる・同じ字のくり返し・ひらがな1〜2字・記号だけ
const sloppy = (t) => { const s = t.replace(/\s/g, ''); return s.length <= 1 || /^(.)\1+$/.test(s) || /^[ぁ-んー]{1,2}$/.test(s) || /^[ｗwW笑!！?？.。、・ー〜~]+$/.test(s) || /^(やる|あれ|これ|なにか|なんか|とりあえず|てきとう|適当|test|てすと|テスト)$/.test(s); };
const shortTitle = (t) => (t.length > 9 ? t.slice(0, 8) + '…' : t);
const PLAIN = [L('おかえり。\n……あ、終わったんだ。', 'happy'), L('おつかれさま。\nお茶、いれよっか。', 'calm'), L('終わった？\nじゃあ、ちょっと休も。', 'smile'), L('お、終わったんだ。\nパン食べる？', 'nico'), L('こっちおいでよ、\nひなたあったかい。', 'calm'), L('おつかれさま。\nパン焼けたら、半分あげる。', 'smile')];
function clearTalk(c) {
  const t = c.title || '', m = QW.find(([re]) => re.test(t)), h = hourF();
  if (c.genre === 'rest') return [pick([L('お茶、いれるとこ。', 'calm'), L('ボクもさっきまで、\nひなたで寝てた。', 'calm')])];
  if (sloppy(t)) return [L(`「${shortTitle(t)}」……\nふふ。いそがしかったんだね。`, 'smile')];
  if (h >= 23 || h < 4) return [pick([L('こんな時間まで……\nねむくない？', 'worry'), L('おつかれさま。\nボクも起きてた。星見てた。', 'calm')])];
  const r = Math.random();
  if (m && r < 0.35) return deep(pick(m[1]));
  if (r < 0.45) return [L(`「${shortTitle(t)}」……訳がへんで\nわからないけど、よかった。`, 'smile')];
  return [pickNo(PLAIN)];
}
// いまの相棒のようすに合わせる（寝ていたら返事なし、家の中なら声だけ、何かしていたら、そっちが先）
function clearLines() {
  const list = st.cleared || []; st.cleared = []; save(); if (!list.length) return null;
  const c = list[list.length - 1], x = lifeCur();
  if (x && x.k === 'sleep') return [L('（ねてる。\n……むにゃ、おつかれ……）', 'calm')];
  if (x && x.where === 'home') return [L('（家の中から）\n「あ、終わったの？　おつかれさまー」', 'smile')];
  let a = clearTalk(c);
  if (list.length >= 3) a = [L('今日、いっぱいだったね。\nちょっと座ろ。', 'calm')];
  if (x && x.busy) { const pre = { work: 'ちょっと待って、\nこれ運んでから。', work2: 'ちょっと待って、\nこれ運んでから。', guitar: 'あ、いまFのとこ。\n……で、なに？' }[x.k]; if (pre) a.unshift(L(pre, 'normal')); }
  return a;
}
// つぎの日に、きのうのことを覚えている（その日はじめて話したとき、ときどき）
function recallLine() {
  if (st.recalled === st.today || Math.random() < 0.5) return null;
  const y = logsOn(addDays(st.today, -1)).filter((l) => l.genre !== 'rest'); if (!y.length) return null;
  st.recalled = st.today; save();
  const late = y.find((l) => l.at >= 22 || (l.at != null && l.at < 4)), l = pick(y), k = shortTitle(l.title || '');
  if (late && Math.random() < 0.5) return L('きのう、おそくまでやってたね。\nボクも星見てて起きてた。', 'calm');
  return pick([L(`そういえば、きのうの\n「${k}」って、何だったの？`, 'normal'), L(`きのうの「${k}」、\nあれ、けっきょくどうなった？`, 'normal')]);
}
// クリアのあと掲示板で出るひとこと用（ほめない・★の話をしない）
function reaction(star, q) { return [pick(['おつかれさま。', 'お、終わった。', 'はがしとくね。']), 'normal']; }

/* ================= 部品を作る小道具 ================= */
let UID = 0;
function mk(id, x, y, more = {}) { return { uid: more.uid || 'a' + (UID++).toString(36), id, x: Math.round(x), y: Math.round(y), flip: false, ...more }; }
// 「！」はどこでも同じ見た目（赤い丸に白い！。日誌のふりかえりの印にそろえる）
const BANG = { s: 0.75, text: '!', ts: 30, tc: '#fff', pad: 0 };
const TXT = (x, y, w, h, text, more = {}) => mk('ui-text', x, y, { w, h, text, ...more });
function from(name) { return deep(tplOf(name).objs); }
const byU = (objs, uid) => objs.find((o) => o.uid === uid);
function shift(list, dx, dy, tag) { return list.map((o) => ({ ...deep(o), x: o.x + dx, y: o.y + dy, uid: tag ? o.uid + '-' + tag : o.uid })); }
function setOn(o, on, arg) { if (!o) return o; o.on = on; if (arg !== undefined) o.arg = arg; delete o.link; return o; }
const SEL = (o, on) => { if (!o) return; const yellow = /yellow/.test(o.id); if (on && !yellow) { o.id = o.id.replace('blue', 'yellow'); o.st = 'body'; } if (!on && yellow) { o.id = o.id.replace('yellow', 'blue'); o.st = 'btn'; } if (o.text) o.tc = on ? '#4a3527' : '#fff'; }; // 黄色（選んでいる）は茶色の字、青緑は白い字

/* ================= ページごとの中身 ================= */
const PH = 1688;
// パソコンなど横に広い画面：部品も絵も同じまま、並べ方だけ横に広げる（スマホの並びはそのまま）。WIDE はキャンバスの幅（スマホは780）
const WIDE = 1760, wide = () => E.cv.width >= WIDE, VHT = () => E.vh; // VHT：いま見えている高さ
let lastVh = 0, lastW = 0; // 最後に並べた時の、見える高さと幅
const edgeL = () => 50 - E.ox, edgeR = () => 730 + E.ox; // 広い画面で中身を置く、左右のはし
const move = (o, dx, dy = 0) => { if (o) { o.x += dx; o.y += dy; } return o; };
function setScreens(name, bottom) { const P = E.PAGES.find((p) => p.name === name); P.screens = { phone: Math.max(wide() ? VHT() / PH : 1, Math.ceil(((bottom + (wide() ? 10 : 60)) / PH) * 100) / 100) }; }

// ---- ホーム ----
// 会話の窓は、相棒（島の上のポーン）かゴブリンをタップしたときだけ出す
let talkWho = '', homeLines = [], homeI = 0, tapCount = [], homeOpen = false, homeT = 0;
// 話したいことがあるときの吹き出し：しっぽの先（wx, wy：島の上の位置）から右上に出る。島の絵と同じ大きさのドットで
// しごとで拾った物は、家に持って帰って、しばらく中にいる（ドアの前で消えて、出てくる）
function workHome(pawn, house) { const hb = E.box(house); pawn.home = [Math.round(hb.x + hb.w * 0.3), house.y + 10]; pawn.homeT = 30; }
function talkBub(wx, wy, on) { const p = E.w2s(wx, wy), z = E.w2s(wx + 100, wy).x - p.x > 0 ? (E.w2s(wx + 100, wy).x - p.x) / 100 : 1, x = p.x - 3 * z, y = p.y - 34 * z; // 「!」はアプリの字（ほかの「!」と同じ）
  return [setOn(mk('ui-talk', x, y, { s: z, uid: 'newsBang', fx: 'bob', ph: 'nb' }), on), setOn(TXT(x, y + 4 * z, 40 * z, 26 * z, '!', { ts: 52, tsDone: 1, tc: '#b83a2e', pad: 0, uid: 'newsBangT', fx: 'bob', ph: 'nb' }), on)]; }
const resting = () => !!st.restDays[st.today];
function openTalk(lines, who = '') { clearTimeout(bubT); BUB = []; talkWho = who; homeLines = lines; homeI = 0; homeOpen = true; keepOpen(); }
function keepOpen() { clearTimeout(homeT); homeT = setTimeout(() => { homeOpen = false; if (E.S.name === 'ホーム') refresh(); }, 15000); }
function closeTalk() { clearTimeout(homeT); homeOpen = false; homeLines = []; }
function nextLines() {
  st.inbox = st.inbox.filter((x) => x.k !== 'souvenir'); // 前の版の「おみやげ」は、もう出さない
  const ib = st.inbox.shift(); if (ib) { save(); return inboxLines(ib); }
  const cl = !resting() && clearLines(); if (cl) return cl;
  const n = talkN(), x = lifeCur();
  // その日はじめて：あいさつ。何かしている最中なら、2つめはいまやっていることの話（寝ているときは、あいさつしない）
  if (st.greeted !== st.today && !(x && x.busy === 2 && x.where === 'home')) { st.greeted = st.today; save(); const g = greet(), rc = recallLine(); const a = x ? [g[0], pick(x[lifePhase(x)])] : g; if (rc) a.push(rc); return a; }
  if (x) return lifeLines(x, n);
  if (n >= 9) return giveIn('free');
  if (n >= 7) return [pickNo(FREE_QUIET)];
  if (n >= 4) return [pickNo(FREE_SHORT)];
  return deepTalk() || (Math.random() < 0.12 ? [pickNo(meta())] : pickFresh(chatter()));
}
// ゴブリン：ほんとうは相棒の敵。無口だけど、ひょうきんでにくめない。たまに相棒がつっこむ
const G = (t) => L(t, 'goblin');
function gobLines() {
  const h = hourNow(), away = resting(), se = season(), a = [
    [G('……。')], [G('……。')], [G('……。')], [G('……ギッ。')],
    [G('……見るな。\n……いや、見てもいい。')],
    [G('……この島は、\nいずれオレのものだ。'), L('はいはい。\nまずは草むしりからね。', 'smile')],
    [G('……たいまつ、あったかい。\n……あたるか？'), L('……あ、ほんとだ。\nあったかい。敵なのに。', 'calm')],
    [G('……クエスト？\n……オレは、やらない。'), L('ゴブリンくんは、\n見てるだけだもんね。', 'smile')],
    [G('……ひつじ、数えてた。\n……ねむくなった。')],
    [G('……あいつには、\nないしょだぞ。'), L('きこえてるよー。', 'smile')],
    [G('……今日の作戦。\n……ひるね。')],
    [G('……フッ。\n（決めポーズをしている）'), L('……いまの、なに？', 'wow')],
    [G('……べつに、\nなかよくしにきたわけじゃない。')],
    [G('……ギッ。……ギギッ。'), L('いまのは、たぶん\n「こんにちは」。', 'smile')],
    [G('……オレは、\n島でいちばん強い。'), L('ひつじに負けてたよね？', 'smile'), G('……あれは、作戦だ。')],
    [G('……たいまつの火は、\n消えたことがない。'), G('……ねる時も、だ。')],
    [G('……ぼうけん、\n……たのしいか？')],
    [G('……オレの家は、\n……ひみつだ。')],
    [G('……きのこ。\n……食べたら、おなかいたい。')],
    [G('……あいつ、いつもニコニコ。\n……あやしい。'), L('あやしくないよー。', 'smile')],
    [G('……ほめても、\n……なにも出ないぞ。')],
    [G('……ちょっとだけ、\nてつだってやっても、いい。'), L('ほんと？', 'wow'), G('……うそだ。')],
    [G('……昼寝も、\n……作戦のうちだ。')], [G('……掲示板？\n……読んでない。'), G('……ほんとだ。')],
    [G('……アヒル。\n……オレより、足がはやい。')],
    [G('……耳、さわるな。\n……くすぐったい。')],
  ];
  if (logsOn(st.today).length) a.push([G('……掲示板、\nまたひとつ減ってた。'), L('ね。', 'calm')]);
  if (logsOn(addDays(st.today, -1)).some((l) => l.at >= 22 || (l.at != null && l.at < 4))) a.push([L('（ゴブリンくんに）\n「あいつ、きのう\nおそくまでやってたよ」', 'calm'), G('……ふーん。')]);
  if (st.deco.length >= 2) a.push([G('……島、にぎやかになった。\n……きらいじゃない。')]);
  if (h >= 21 || h < 4) a.push([G('……夜は、オレの時間。\n……でも、ねむい。')], [G('……星の数、数えてる。\n……ねむい。')]);
  if (h >= 4 && h < 10) a.push([G('……おはよう。\n……は、言わない。')]);
  if (se === 'winter') a.push([G('……さむい。\n……たいまつ、ありがたい。')]);
  if (se === 'summer') a.push([G('……あつい。\n……たいまつ、おきたい。')]);
  if (st.music) a.push([G('……この音楽、\n……わるくない。')]);
  // おやすみの日は相棒が家にいるので、ふだんのつっこみはなし（家の中からの声だけ）
  if (away) { a.forEach((x, i) => { a[i] = x.filter((l, k) => k === 0 || l.f === 'goblin'); }); a.push([G('……あいつ、いない。\n……チャンス。'), G('……なにも、しないけど。')], [G('……しずか。\n……ちょっと、さみしい。'), L('（家の中から）\n「きこえてるよー」', 'smile')], [G('……あいつの家から、\n……いいにおい。')]); }
  const t = pickFresh(a);
  // 相棒のつっこみは、ときどき（いつもだとうるさい）
  return withAside(t.length > 1 && t[1].f !== 'goblin' && Math.random() < 0.3 ? [t[0]] : t, 'gob');
}
// おやすみの日：相棒は家にこもっている。話しかけても、へんな返事
function homeAwayLine() {
  return pick([
    L('……\n（返事がない。寝ているみたい）', 'calm'), L('（家の中から、\nギターの音がきこえる）', 'calm'),
    L('「いま、いいところなの。\nあとでね～」', 'smile'), L('「……むにゃ。\nあと5ふん……」', 'calm'),
    L('（ドアに「おやすみ中」の\n札がかかっている）', 'calm'), L('「今日はお休み～」', 'calm'),
    L('（パンを焼く、\nいいにおいがする）', 'calm'), L('「ちょっといま、\n編みものしてるから」', 'smile'),
    L('（コトコト……\nなにか作っているみたい）', 'calm'), L('「るすです」\n（声がした）', 'shy'),
    L('（家の中から、\n鼻歌がきこえる）', 'calm'), L('「いまパン生地\nこねてるの。あとでね」', 'smile'),
    L('（窓から、毛布にくるまった\nすがたが見える）', 'calm'), L('「……ぐう」', 'calm'),
    L('「ノックありがと。\nでも今日はおやすみ～」', 'smile'), L('（ギターの音が、\nとちゅうで止まった）', 'calm'),
    L('「いま、マフラーの\nいいところなの」', 'smile'), L('（カーテンが、\nちょっとだけゆれた）', 'calm'),
  ]);
}
function inboxLines(ib) {
  if (ib.k === 'worry') return [L('ここのところ、毎日\n大きい依頼だね。', 'normal'), L('スープ作りすぎた。\nこっちおいでよ。', 'calm')];
  if (ib.k === 'byOver') return [L(`「${wrap(ib.title, 10, 1)}」、\nしめきり過ぎたから\nかばんに入れといたよ。`, 'calm')];
  if (ib.k === 'weekLetter') return [L('手紙書いた。\n日誌にはさんである。', 'smile')];
  if (ib.k === 'askJob') { setTimeout(askJob, 600); return [L('ねえ、ちょっと聞いてもいい？', 'shy')]; }
  if (ib.k === 'gold') return [L(ib.t, 'wow')];
  return greet();
}
// 広い画面の島：左のあいた海に、今日のチェックリスト（6行まで）。箱を押すとその場でクリア、もう一度押すと元にもどる。題を押すとその紙がひらく
// 並びは島を開いた時に決める（まだ→済み）。開いているあいだは動かさない
let hqOrd = null, hqT0 = 0; // hqOrd：{ day, ids }
function hqRows() {
  const open = boardList('today'), rows = new Map(open.map((q) => [q.id, { id: q.id, q }]));
  logsOn(st.today).forEach((l) => { const e = undoOf(l.id), q = st.quests.find((x) => x.id === l.qid); if (!q || q.done) rows.set(l.qid, { id: l.qid, lg: l, q: (e && e.q) || { due: DUE[l.due] ? l.due : 'today', date: l.on, by: l.by }, title: l.title }); });
  if (!hqOrd || hqOrd.day !== st.today) hqOrd = { day: st.today, ids: [] };
  hqOrd.ids.forEach((id) => { const q = !rows.has(id) && st.quests.find((x) => x.id === id && !x.done); if (q) rows.set(id, { id, q }); }); // かばんの物などを元にもどした時も、行は残す
  hqOrd.ids.push(...[...rows.values()].filter((r) => !hqOrd.ids.includes(r.id)).sort((a, b) => !!a.lg - !!b.lg).map((r) => r.id));
  return hqOrd.ids.map((id) => rows.get(id)).filter(Boolean);
}
function homeQuests() {
  const room = E.ox - 190; if (room < 440 || resting()) return []; const all = hqRows(); if (!all.length) return []; // 島の左はしは -100 あたり
  const N = 6, show = all.slice(0, N), more = all.length - show.length, x = 50 - E.ox, y = 236, w = Math.min(600, room), RH = 88, DW = 132, L0 = x + 42, R0 = x + w - 42, Y0 = y + 112, CK = 100, TX = L0 + 76, TW = R0 - DW - 12 - TX;
  const o = [mk('ui-paper', x, y, { w, h: Y0 - y + show.length * RH + (more ? 58 : 0) + 40, uid: 'hq' }), setOn(TXT(L0, y + 40, 220, 64, '受注中', { st: 'h2', ts: 32, ta: 'left', pad: 0, uid: 'hqT' }), 'go', '掲示板')];
  show.forEach((r, i) => { const ry = Y0 + i * RH, done = !!r.lg, a = done ? 0.45 : 1, tap = (z) => (done ? z : setOn(z, 'card', r.id)), box = (z) => (done && !undoOf(r.lg.id) ? z : setOn(z, 'check', r.id));
    if (i) o.push(TXT(L0, ry - 1, R0 - L0, 2, ' ', { dim: 'rgba(122,100,80,.22)', uid: 'hqL' + i }));
    o.push(box(TXT(x + 14, ry, CK, RH, ' ', { uid: 'hqB' + i })), tap(TXT(x + 14 + CK, ry, w - 28 - CK, RH, ' ', { uid: 'hqR' + i })));
    o.push(...(done ? [mk('ui-check-off', L0 - 2, ry + 12, { uid: 'hqE' + i })] : []), box(done ? mk('ui-tbtn-square-blue', L0 - 2, ry + 12, { text: '✓', ts: 40, tc: '#fff', pad: 0, uid: 'hqC' + i }) : mk('ui-check-off', L0 - 2, ry + 12, { uid: 'hqE' + i }))); // 空の箱は、済みの箱と同じ形を紙の色にしたもの（ts/check.png）
    o.push(tap(TXT(TX, ry + 17, TW, 54, wrap(r.title || r.q.title, TW / 28, 1), { st: 'body', ts: 28, ta: 'left', pad: 0, alpha: a, strike: done, uid: 'hqN' + i })));
    o.push(tap(TXT(R0 - DW, ry + 17, DW, 54, ribbonOf(r.q), { st: 'small', ts: 24, pad: 0, alpha: a, tc: isDark(r.q) ? '#b83a2e' : '#7a6450', uid: 'hqD' + i }))); });
  if (more) o.push(setOn(TXT(L0, Y0 + show.length * RH + 2, R0 - L0, 54, `ほか${more}枚`, { st: 'small', ts: 26, ta: 'left', pad: 0, uid: 'hqM' }), 'go', '掲示板'));
  return o;
}
// 箱を押した：まだ→クリア、済み→元にもどす。続けて押しても1回だけ
function checkQuest(id) {
  if (rollover()) return refresh(); const T = performance.now(); if (T - hqT0 < 400) return; hqT0 = T;
  const r = hqRows().find((x) => x.id === id); if (!r) return; const i = hqOrd.ids.filter((k) => hqRows().some((x) => x.id === k)).indexOf(id);
  clearTimeout(bubT); BUB = [];
  if (r.lg) { undoClear(r.lg.id); refresh(); if (!calm()) ['hqN', 'hqD'].forEach((u) => anim(u + i, { alpha: [0.45, 1] }, 120)); return; } // 取り消しは、すぐに
  const c = { qid: id, title: r.q.title, genre: r.q.genre }; settle(c, r.q.star); save(); if (!calm()) hush = performance.now() + 530; refresh();
  strikeRow(id);
  setTimeout(() => { if (E.S.name !== 'ホーム' || OV.length || homeOpen) return; if (c.loot) bubble(lootLine(c), 'smile', 2400, 1130 + VHT() - PH); else refresh(); }, calm() ? 0 : 540);
}
function buildHome() {
  let o = from('ホーム'); const d = homeOpen ? homeLines[Math.min(homeI, homeLines.length - 1)] : null;
  const dlg = byU(o, 'rigruat'); dlg.text = '';
  if (!d) o = o.filter((x) => !['rigruat', 'ebdx93h'].includes(x.uid)); // 文字は顔の右の広さのまんなかに、いつも同じ大きさで（長いときは折り返す）
  if (d) o.splice(o.indexOf(dlg) + 1, 0, setOn(TXT(dlg.x + 104, dlg.y + 12, dlg.w - 150, dlg.h - 24, fold(d.t, DLG_CH), { ts: DLG_TS, tc: dlg.tc || '#f3e7c4', font: dlg.font || 'umeboshi', uid: 'dlgT', hand: 1 }), 'talk')); setOn(dlg, 'talk');
  const av = byU(o, 'ebdx93h'); if (av) { av.id = FACE[d.f] || FACE.normal; setOn(av, 'talk'); }
  st.wkOff = 0; if (st.tab === 'later') st.tab = 'today'; // かばんから出たら、掲示板はいつもの「受注中」
  byU(o, 'zsukbrw').ts = 50; byU(o, 'zsukbrw').x += 4; byU(o, 'zsukbrw').text = `${+st.today.slice(5, 7)}月${+st.today.slice(8)}日`; delete byU(o, 'zsukbrw').fx; // きょうの日付（ふわふわさせない）
  // 下のボタン：クエスト・日誌・ショップ（文字も入れる）
  [['q53b7gt', '2b19cc6', '掲示板', 'クエスト'], ['drr6lw6', 'rf4189u', '冒険日誌', '日誌'], ['jkuuejg', 'lb1oynx', 'ショップ', 'ショップ']].forEach(([b, ic, page, label], i) => {
    setOn(byU(o, b), 'go', page); const icon = byU(o, ic); icon.y = 1440; setOn(icon, 'go', page);
    o.push(setOn(TXT(byU(o, b).x, 1502, 224, 40, label, { st: 'btn', ts: 26, uid: 'hl' + i }), 'go', page));
  });
  const mu = byU(o, 'tmpjda1'); setOn(mu, 'music'); mu.alpha = st.music ? 1 : 0.45;
  setOn(byU(o, '5ws5qbc'), 'settings');
  setScreens('ホーム', 0);
  if (wide()) { // 広い画面：日数は左上のはし、音符と歯車は右上のはし、下の板は窓の下に
    ['bdv3xe8', 'zsukbrw'].forEach((u) => move(byU(o, u), -E.ox)); ['tmpjda1', '5ws5qbc'].forEach((u) => move(byU(o, u), E.ox));
    const dy = VHT() - PH; if (dy) o.forEach((x) => { if (x.y > 600 && E.catOf(x.id).kind === 'ui') x.y += dy; });
    o.push(...homeQuests());
  }
  // 光る石（タップでとれる）は、いまはなし。石はいつもそこにある
  // 買った飾り
  st.deco.forEach((dd) => o.push(mk(dd.id, dd.x, dd.y, { uid: 'deco-' + dd.uid, act: /sheep|duck/.test(dd.id) ? 'wander' : undefined, wander: 50 })));
  // 相棒（島の上のポーン）をタップすると話す。おやすみの日は家にこもる
  const pawn = o.find((x) => x.id === 'u-pawn-blue'), house = byU(o, 'jxmlh8v');
  if (resting()) {
    o = o.filter((x) => x !== pawn); setOn(house, 'house');
  } else if (pawn) {
    const x = lifeCur();
    const news = performance.now() > hush && ((st.cleared || []).length || st.inbox.length); // 話したいことがある（クエストのこと・お知らせ）→ 赤い「!」。タップすると話す
    if (x && x.where === 'home') { // 家の中：島にはいない。家をタップすると声だけ
      o = o.filter((y) => y !== pawn); setOn(house, 'house');
      if (news) { const hb = E.box(house); o.push(...talkBub(hb.x + hb.w * 0.8, hb.y + hb.h * 0.3, 'house')); }
    } else if (news || (homeOpen && talkWho === 'pawn')) { // 話したいことがある・話している最中は、その場で止まる（しごとの手も止める）
      pawn.freeze = 1; setOn(pawn, 'talk'); // 止まるだけ（運んでいる物も持ったまま。話し終わったら続きから）
      if (x && x.act === 'work') { pawn.act = 'work'; pawn.wander = 110; pawn.restMul = 3; pawn.workP = 0.35; workHome(pawn, house); } else if (!x) { pawn.act = 'wander'; pawn.wander = 50; pawn.restMul = 3; }
      const r = E.RT.get(pawn.uid); if (news && !homeOpen) { const pb = E.box(pawn), dx = r ? r.px - pawn.x : 0, dy = r ? r.py - pawn.y : 0; o.push(...talkBub(pawn.x + dx + 12, pb.y + dy + pb.top + 8, 'talk')); }
    } else {
      setOn(pawn, 'talk');
      // しごとの時間だけ働く（同じ物ばかりにしない）。コーヒーや星を見るときは、その場で。ひまなときは、家のまわりをのんびり
      if (x && x.act === 'work') { pawn.act = 'work'; pawn.wander = 110; pawn.restMul = 3; pawn.workP = 0.35; workHome(pawn, house); }
      else if (x) { pawn.act = 'stay'; pawn.anim = 'idle'; }
      else { pawn.act = 'wander'; pawn.wander = 50; pawn.restMul = 3; }
    }
    // その場で止まるときは、いまいる所で（元の場所へ飛ばない）
    const r = pawn.act === 'stay' && o.includes(pawn) && E.RT.get(pawn.uid); if (r) { pawn.x = Math.round(r.px); pawn.y = Math.round(r.py); }
  }
  // お客さん：いつもゴブリンがいた場所に、曜日と時間で来るキャラが変わる。だれもいない時間もある
  const gob = byU(o, 'bc44le4'), v = visitNow();
  if (gob && !v) o = o.filter((y) => y !== gob);
  else if (gob) { gob.id = v.id; gob.uid = 'vis-' + v.k; gob.s = v.s || 0.9; if (v.stay) { gob.act = 'stay'; gob.anim = v.anim; } if (v.calm) { gob.pause = 2; gob.spd = 0.7; } /* 気が散らないよう、ゆっくり動いて、ときどき止まる */ setOn(gob, 'gob'); }
  return o;
}

// ---- 掲示板 ----
// 受注中：今日やるもの（今日中・毎日・今日の曜日の毎週）と、日にち・しめきりまで7日以内のもの（近い順）。8日以上先は「予定」に
const NEAR = 7, dueDay = (q) => (q.due === 'by' ? q.by : q.due === 'date' ? q.date : null), near = (q) => !!dueDay(q) && dueDay(q) <= addDays(st.today, NEAR);
const onToday = (q) => q.due === 'today' || q.due === 'daily' || (q.due === 'week' && (q.days || []).includes(todayWd())) || near(q);
const sortKey = (q) => dueDay(q) || st.today;
// 予定：8日以上先の日にち・しめきりと、毎週のもの、いつか
const onPlan = (q) => q.due === 'week' || q.due === 'someday' || (!!dueDay(q) && !near(q));
const boardList = (tab) => { const l = st.quests.filter((q) => (tab === 'later' ? q.later : !q.later && !q.done && (tab === 'week' ? onPlan(q) : onToday(q)))); if (tab === 'today') l.sort((a, b) => sortKey(a).localeCompare(sortKey(b))); if (tab === 'week') l.sort((a, b) => (a.date || a.by || '9').localeCompare(b.date || b.by || '9')); return l; };
const CARD = ['16ouz6a', 'cxcncih', 'ay0gwy1', 'f07t87e', 'hr6ixco', '6lc5hhq', 'q7vjc81', '8gegj51', 'rcrool5', 'ly4echu', 'tkdh01s', '86to8f4', 'j271x5c', 'ypj5nj5', 'vgipp5n'];
function cardObjs(tpl, q, x, y, tag) {
  const base = CARD.map((u) => byU(tpl, u)), p0 = base[0], list = shift(base, x - p0.x, y - p0.y, tag), g = (u) => list[CARD.indexOf(u)];
  const dark = isDark(q);
  if (dark) g('hr6ixco').id = 'ui-sribbon1-red'; // 紙はぜんぶ白。今日やるものは、赤い帯と「！」だけで知らせる
  g('f07t87e').text = q.genre === 'rest' ? '' : starsTxt(q.star); g('q7vjc81').text = DIV;
  g('hr6ixco').text = ribbonOf(q);
  if (q.later) g('hr6ixco').id = 'ui-sribbon1-yellow';
  const t = HAND(g('6lc5hhq')); t.text = wrap(q.title, 8, 1); if (t.text.endsWith('…')) { t.text = wrap(q.title, 10.5, 2); t.ts = 24; t.h = 62; t.y -= 2; } else t.ts = Math.min(34, Math.floor(265 / Math.max(1, txtW(t.text)))); // 1行に入らない時は、小さくして2行に
  const sl = g('8gegj51'), gi = g('rcrool5'); sl.hide = 1; gi.id = GENRES[q.genre].face; gi.s = 0.72; gi.x = x + 345 / 2 - 92; gi.y = y + 222; // 依頼人の顔をまんなかに
  const li = g('86to8f4'); li.id = RES[GENRES[q.genre].res].icon; li.s = 0.62; li.y -= 4; g('j271x5c').x += 8;
  g('j271x5c').hide = 1; li.x += 18; // 拾えるものは絵だけ（×の数字は出さない）
  // カードは幅172pxと小さいので、字も一段小さく（13px）。★8つはカードの幅に収まる大きさに
  ['tkdh01s', 'ypj5nj5', 'j271x5c', 'vgipp5n'].forEach((u) => { const x = g(u); if (x) Object.assign(x, { ts: 26, tsDone: 1 }); }); Object.assign(g('f07t87e'), { ts: 33, tsDone: 1 }); ['tkdh01s', 'ypj5nj5', 'vgipp5n', '86to8f4'].forEach((u) => (g(u).x += 6)); g('tkdh01s').w += 24; g('tkdh01s').pad = 0; g('j271x5c').w += 30; g('j271x5c').pad = 0;
  if (q.later) { g('ypj5nj5').text = '入れた日'; g('ypj5nj5').w += 30; g('vgipp5n').x += 34; }
  g('vgipp5n').text = q.later ? (q.laterFrom ? md(q.laterFrom) : '') : q.due === 'date' ? mdw(q.date) : q.due === 'by' ? `${md(q.by)}まで` : q.due === 'week' ? weekShort(q.days) : DUE[q.due].name;
  list.forEach((o) => setOn(o, 'card', q.id));
  if (dark) list.push(setOn(mk('ui-tbtn-round-red', x + 257, y + 392, { ...BANG, uid: 'bang-' + tag }), 'card', q.id));
  return list;
}
// 掲示板のどちらの並べ方でも使う小さな部品
function boardBase() {
  const tpl = from('掲示板'), keep = tpl.filter((o) => !o.grp && !['6jfk063', 'v5cg7f1', '1bsajya', 'd4tzvl2', 'em0dapz', 'uno2lxj', 'xtier77'].includes(o.uid));
  const t = parse(st.today); byU(keep, 'x7t1uuo').text = `${t.getFullYear()}/${p2(t.getMonth() + 1)}/${p2(t.getDate())}（${WD[t.getDay()]}）`;
  setOn(byU(keep, 'a05h1aa'), 'go', 'ホーム'); setOn(byU(keep, '163fklz'), 'go', 'ホーム');
  const rest = byU(keep, 'vfvevm8'); rest.text = resting() ? 'おやすみ中' : '今日は休む'; SEL(rest, resting()); setOn(rest, 'rest'); // おやすみの日は、選んでいる時と同じ黄色のボタンに
  // いちばんよく押す「クエストを書く」は、赤くして少し広く（ほかの2つはひかえめな青）
  keep.push(setOn(mk('ui2-btn3-red', 24, 302, { w: 300, h: 80, text: 'クエストを書く', st: 'btn', uid: 'topWrite' }), 'write'));
  keep.push(setOn(mk('ui2-btn3-blue', 342, 302, { w: 198, h: 80, text: 'メモ帳', st: 'btn', uid: 'topNote' }), 'go', 'メモ帳'));
  Object.assign(rest, { x: 558, y: 302, w: 198, h: 80 });
  [rest, byU(keep, 'topWrite'), byU(keep, 'topNote')].forEach((o) => Object.assign(o, { ts: 26, tsDone: 1 }));
  return { tpl, keep };
}
// おやすみの日は、クエストもおやすみ（紙はうすく、押してもできない）
const lockCard = (o) => { o.alpha = 0.35; return setOn(o, 'locked'); };
const boardCards = (tpl, list, at, off) => list.flatMap((q, i) => { const c = cardObjs(tpl, q, ...at(i), q.id); return off ? c.map(lockCard) : c; });
const boardSlot = (x, y, off) => { const o = mk('ui-slots', x, y, { w: 402, h: 522, text: '＋\nクエストを書く', st: 'h2', uid: 'write' }); return off ? lockCard(o) : setOn(o, 'write'); }; // 受注中がからっぽの時だけ（ここに貼られるよ、の案内）
const restSign = (cx, y) => [mk('ui-paper', cx - 300, y, { w: 600, h: 230, text: '', uid: 'restSign' }), mk(FACE.calm, cx - 250, y + 44, { s: 0.55, uid: 'restSignF' }), TXT(cx - 110, y + 20, 340, 190, '今日はおやすみ', { st: 'body', uid: 'restSignT' })].map((o) => setOn(o, 'locked'));
const bagEmpty = (cx, y) => TXT(cx - 330, y, 660, 200, 'かばんは空っぽ', { st: 'body', tc: '#f3e7c4', uid: 'empty' });

function buildBoard() {
  if (wide()) return buildBoardPC();
  const { tpl, keep: out } = boardBase(), tab = st.tab, bag = tab === 'later'; // かばん：とっておいたクエスト。タブにはせず、受注中のいちばん下の「かばんを見る」から入る（数は出さない）
  // 上のタブは「受注中」「予定」の2つだけ。かばんの中にいる時は、1つの「受注中にもどる」に
  if (bag) out.splice(out.indexOf(byU(out, 'qj09llt')), 1);
  (bag ? [['3drscuh', 'today', '‹ 受注中にもどる', 24, 732]] : [['3drscuh', 'today', '受注中', 24, 357], ['qj09llt', 'week', '予定', 399, 357]]).forEach(([u, k, label, x, w]) => { const b = byU(out, u); SEL(b, !bag && tab === k); setOn(b, 'tab', k); Object.assign(b, { text: label, x, w, y: 210, h: 80, ts: 26, tsDone: 1 }); });
  const list = boardList(tab), empty = tab === 'today' && !list.length, off = resting() && !bag;
  const wt = tab === 'week' ? weekTable() : null, Y = 424 + (wt ? wt.h + 40 : 0), rows = Math.ceil((empty ? 1 : list.length) / 2); // 予定：上に「今週の表」
  const bagLink = tab === 'today' && boardList('later').length > 0; // かばんに何か入っている日だけ、受注中のいちばん下に入口
  const wood = byU(out, 'lajova2'); wood.h = Math.max(1270, Y - 349 + rows * 532 + 110 + (bagLink ? 120 : 0), wt && off ? wt.h + 460 : 0); // 下の縁に紙が重ならないように余白をとる
  if (bagLink) out.push(setOn(mk('ui2-btn3-blue', 220, Y + rows * 532 + 16, { w: 340, h: 80, text: 'かばんを見る ›', st: 'btn', ts: 26, tsDone: 1, uid: 'bagLink' }), 'tab', 'later'));
  if (wt) out.push(...wt.objs);
  out.push(...boardCards(tpl, list, (i) => [i % 2 ? 383 : 44, Y + Math.floor(i / 2) * 532], off));
  if (empty) out.push(boardSlot(19, Y + 22, off));
  if (off) out.push(...restSign(390, 470 + (wt ? wt.h : 0))); // 「予定」では、今週の表にかぶらないよう表の下に
  if (bag && !list.length) out.push(bagEmpty(390, 560));
  setScreens('掲示板', 349 + wood.h + 4);
  return out;
}
// 広い画面の掲示板：左に「受注中」、右に「予定」の板を並べる（切りかえなしで両方見える）。窓の左右のはしまで使う
function buildBoardPC() {
  const { tpl, keep } = boardBase(), L = -E.ox + 50, R = 780 + E.ox - 50, RX = R - 732, LR = RX - 40; // L・R：左右のはし　RX：右の板の左はし　LR：左の板の右はし
  const drop = ['3drscuh', 'qj09llt', 'lajova2'], out = keep.filter((o) => !drop.includes(o.uid)), wood0 = byU(keep, 'lajova2'), bag = st.tab === 'later', off = resting();
  // 上の1段
  ['a05h1aa', '163fklz'].forEach((u) => move(byU(out, u), L - 24, 14)); Object.assign(byU(out, 'x7t1uuo'), { x: L + 318, w: LR - L - 318, y: 34 });
  [['topWrite', 0], ['topNote', 318], ['vfvevm8', 534]].forEach(([u, dx]) => Object.assign(byU(out, u), { x: RX + dx, y: 36 }));
  const Y = 226, list = boardList(bag ? 'later' : 'today'), plan = boardList('week'), empty = !bag && !list.length, W = LR - L, cols = Math.floor((W - 389) / 339) + 1, gap = cols > 1 ? Math.min(400, (W - 389) / (cols - 1)) : 0;
  const X = L + 22 + Math.round((W - 44 - 345 - gap * (cols - 1)) / 2), rows = Math.ceil((empty ? 1 : list.length) / cols), wt = weekTable(), PY = Y + wt.h + 30, prow = Math.ceil(plan.length / 2);
  const bottom = Math.max(VHT() - 36, Y + rows * 532 + 60, PY + prow * 532 + 60), H = bottom - 118; // 2枚の板の下のはしは、そろえる（36：紙が少ない時にスクロールが出ない余白）
  // 板の絵は、見えるふちが左右44ずつ内側にある
  [['', L - 44, W + 88], ['P', RX - 44, 820]].forEach(([k, x, w]) => out.push({ ...deep(wood0), uid: 'lajova2' + k, x, y: 118, w, h: H }));
  const bw = bag ? 340 : boardList('later').length ? 230 : 0; // 名前の行の右はしのボタンの幅（ないときは0）
  [['L', Math.min((L + LR) / 2, bw ? LR - bw - 24 - 200 : 1e9), bag ? 'かばん' : '受注中', bag ? 'yellow' : 'red'], ['P', RX + 366, '予定', 'blue']].forEach(([k, cx, text, c]) => out.push(mk('ui-sribbon1-' + c, cx - 170, 138, { w: 340, h: 72, text, tc: bag && k === 'L' ? '#4a3527' : '#fff', st: 'small', ts: 32, tsDone: 1, uid: 'pane' + k })));
  if (bw) out.push(setOn(mk('ui2-btn3-blue', LR - bw - 24, 136, { w: bw, h: 76, text: bag ? '受注中にもどる' : 'かばん', st: 'btn', ts: 26, tsDone: 1, uid: 'bagLink' }), 'tab', bag ? 'today' : 'later'));
  out.push(...boardCards(tpl, list, (i) => [Math.round(X + (i % cols) * gap), Y + Math.floor(i / cols) * 532], off && !bag));
  if (empty) out.push(boardSlot(X - 25, Y + 22, off));
  if (off && !bag) out.push(...restSign((L + LR) / 2, Y + 60));
  if (bag && !list.length) out.push(bagEmpty((L + LR) / 2, Y + 120));
  out.push(...wt.objs.map((o) => move(o, RX - 24, Y - 430)), ...boardCards(tpl, plan, (i) => [RX + 20 + (i % 2) * 339, PY + Math.floor(i / 2) * 532], off));
  setScreens('掲示板', bottom + 8);
  return out;
}

// 今週の表：くり返すクエストと今週のクエストを、曜日ごとに一覧（クリアした日にジャンルの印）
function weekTable() {
  const now = weekOf(st.today), off = st.wkOff || 0, wk = addDays(now, off * 7), end = addDays(wk, 6), days = Array.from({ length: 7 }, (_, i) => addDays(wk, i)), wl = st.log.filter((l) => days.includes(l.date));
  const rows = [], seen = new Set();
  // その週にあったもの：くり返すものは書いた週から、1回きりの今週のクエストは今の週だけ
  st.quests.filter((q) => !q.later && (q.repeat ? (q.created || '') <= end : (q.due === 'date' && q.date >= wk && (q.date <= end || (off === 0 && near(q)))) || (q.due === 'by' && q.by >= wk && (q.created || '') <= end))).forEach((q) => { seen.add(q.id);
    rows.push({ id: q.id, title: q.title, genre: q.genre, live: true, from: q.repeat ? q.created || '' : '', later: dueDay(q) > end ? mdw(dueDay(q)) + (q.due === 'by' ? 'まで' : '') : '', days: q.due === 'week' ? q.days || [] : q.due === 'date' ? (q.date <= end ? [parse(q.date).getDay()] : []) : q.due === 'by' ? (q.by <= end ? [parse(q.by).getDay()] : []) : [0, 1, 2, 3, 4, 5, 6], flag: q.due === 'by' && q.by <= end ? parse(q.by).getDay() : -1, by: q.due === 'by' ? q.by : null }); });
  // 「～までに」を先に終えたものは、しめきりの日のマスに✓（しめきりが先の週なら、その週の表に）
  st.log.filter((l) => l.due === 'by' && l.by && l.by >= wk && l.date <= end && !seen.has(l.qid)).forEach((l) => { seen.add(l.qid); const d = l.by <= end ? parse(l.by).getDay() : -1; rows.push({ id: l.qid, title: l.title, genre: l.genre, live: false, days: d >= 0 ? [d] : [], flag: d, by: l.by }); }); // 終えた週から、しめきりの週まで並べる
  wl.filter((l) => !seen.has(l.qid) && !(l.due === 'by' && l.by) && (l.rep || ['week', 'date', 'by'].includes(l.due))).forEach((l) => { seen.add(l.qid); const pi = days.indexOf(l.on || l.date); rows.push({ id: l.qid, title: l.title, genre: l.genre, live: false, days: pi >= 0 ? [pi] : [], flag: -1 }); }); // 終わったもの：予定していた日（日にちの予定ならその日）
  const X = 44, Y = 430, W = 684, RH = 78, C0 = 248, CW = 62, HD = 116, H = HD + 120 + Math.max(1, rows.length) * RH + 30, o = [];
  o.push(mk('ui-paper', X, Y, { w: W, h: H, uid: 'wtP' }));
  // 週を行き来する（日誌の月の切りかえと同じボタン）
  const s0 = parse(wk), s1 = parse(end), name = off === 0 ? '今週の表' : off === -1 ? '先週の表' : off === 1 ? '来週の表' : `${s0.getMonth() + 1}/${s0.getDate()}～${s1.getMonth() + 1}/${s1.getDate()}`;
  o.push(setOn(mk('ui2-btn-blue', X + 40, Y + 46, { s: 0.85, uid: 'wtPv' }), 'wkMove', -1), setOn(mk('ui-icon08', X + 50, Y + 55, { s: 0.53, uid: 'wtPvI' }), 'wkMove', -1));
  o.push(setOn(mk('ui2-btn-blue', X + W - 94, Y + 46, { s: 0.85, uid: 'wtNx' }), 'wkMove', 1), setOn(mk('ui-icon07', X + W - 84, Y + 55, { s: 0.53, uid: 'wtNxI' }), 'wkMove', 1));
  o.push(setOn(TXT(X + 110, Y + 44, W - 220, 56, name, { st: 'h2', ts: 34, uid: 'wtT' }), 'wkMove', 0));
  if (off !== 0) o.push(setOn(TXT(X + 110, Y + 98, W - 220, 34, '今週にもどる', { st: 'small', ts: 24, tsDone: 1, tc: '#a8957c', uid: 'wtBack' }), 'wkMove', 0));
  const Yh = Y + HD;
  days.forEach((d, i) => { const cx = C0 + i * CW, dd = parse(d), today = d === st.today;
    if (today) o.push(mk('ui-wood-slot', cx - 3, Yh + 22, { s: 0.35, uid: 'wtTd' })); // 今日は日誌の選んだ日と同じ、こげ茶のマス
    o.push(TXT(cx, Yh + 26, CW, 36, String(dd.getDate()), { st: 'small', ts: 24, tc: today ? '#fff4dc' : '#4a3527', uid: 'wtD' + i }));
    o.push(TXT(cx, Yh + 58, CW, 36, WD[dd.getDay()], { st: 'small', ts: 24, tc: today ? '#fff4dc' : i === 0 ? '#b83a2e' : i === 6 ? '#3f7ea6' : '#4a3527', uid: 'wtW' + i })); });
  if (!rows.length) o.push(TXT(X + 40, Yh + 120, W - 80, 60, off > 0 ? '予定なし' : '記録なし', { st: 'small', ts: 24, uid: 'wtE' }));
  rows.forEach((r, j) => { const y = Yh + 112 + j * RH, on = (x) => (r.live ? setOn(x, 'card', r.id) : x);
    o.push(on(gIco(r.genre, X + 38, y + 10, 0.75, { uid: 'wtI' + j })));
    o.push(on(TXT(X + 92, y, C0 - X - 94, RH - 8, wrap(r.title, 4.6, 2), { st: 'body', ts: 24, tsDone: 1, ta: 'left', uid: 'wtN' + j })));
    // クリアは、予定していた曜日のマスに付ける（ちがう日にやっても、予定の場所で「できた」にする）。予定より多い分は、やった日に
    const doneAt = new Set(), clears = r.by && r.flag >= 0 ? (st.log.some((l) => l.qid === r.id && l.date <= r.by) ? [r.flag] : []) /* ～までには、いつ終えても、しめきりの日のマスに✓（しめきりが先の週なら、終えた日に） */ : wl.filter((l) => l.qid === r.id).map((l) => days.indexOf(l.date)).sort((a, b) => a - b), plans = r.days.slice().sort((a, b) => a - b);
    clears.forEach((ci) => { const free = plans.filter((x) => !doneAt.has(x)); const at = free.includes(ci) ? ci : free.slice().sort((a, b) => Math.abs(a - ci) - Math.abs(b - ci) || a - b)[0]; doneAt.add(at ?? ci); }); // 予定と同じ日でなければ、いちばん近い予定の曜日（同じ近さなら前の日）
    days.forEach((d, i) => { const cx = C0 + i * CW, done = doneAt.has(i), id = `wtC${j}_${i}`;
      // クリアした日はジャンルの印。これからやる予定の日は、同じ印をうすく（過ぎた日は点だけ。×は出さない）
      // 予定の日は、日誌のカレンダーと同じくぼんだマス。できたら、そこに青い丸の✓
      const sched = r.days.includes(i) && (!r.from || d >= r.from || done); if (r.later && !done) return; // くり返すものは、書いた日から
      const last = r.flag === i && !done, slot = sched && mk('ui-banner-slot', cx + 5, y + 11, { s: 0.27, uid: id + 's', ...(last ? { mul: '#df7c8c' } : {}) }); if (slot) o.push(last ? on(slot) : slot); // しめきりの日だけ、同じマスを赤く（押すと紙がひらく）。終わったら、ふつうのマスに✓
      if (done) o.push(mk('ui-tbtn-round-blue', cx + (CW - 38) / 2, y + 18, { s: 0.6, text: '✓', ts: 26, tc: '#fff', pad: 0, uid: id }));
      else if (!sched) o.push(TXT(cx, y + 8, CW, RH - 16, '・', { tc: 'rgba(74,53,39,.35)', ts: 26, uid: id })); });
    if (r.later) o.push(on(TXT(C0, y + 8, CW * 7, RH - 16, r.later, { st: 'small', ts: 24, tc: '#7a6450', uid: 'wtL' + j }))); // この週より先のもの：点のかわりに日付
  });
  return { h: H, objs: o };
}

// ---- クエストの紙（タップで大きく） ----
let cur = null; // 見ているクエストの id
let pe = null; // 紙の上で編集中の写し（null なら見るだけ）
// 掲示板の紙をそのまま大きくして、細かいところ（依頼人・拾えるもの・期限・書いた日）まで見えるようにする
function buildPaper() {
  const tpl = from('掲示板'), back = from('クエストの紙').filter((o) => ['o152pvz', 'i3snj37'].includes(o.uid)), q0 = st.quests.find((x) => x.id === cur);
  const wood = mk('ui-wood', -20, 140, { w: 820, h: 1600, uid: 'pwood' }), o = [wood, ...back]; // 板は掲示板と同じ幅（絵のふちが内側46にあるので、見た目は左右26から）
  back.forEach((b) => setOn(b, 'closeFloat')); if (!q0) return o;
  if (pe && pe.id !== q0.id) pe = null;
  const ed = !!pe, q = pe || q0; // 編集中は、写しの紙をそのまま書きかえる
  const today = isDark(q), dark = false, ink = '#4a3527', red = '#b83a2e'; // 紙はぜんぶ白
  const X = 82, Y = 236, W = 616, SW = (W - 80) / 8, cx = X + W / 2, G = GENRES[q.genre], R = RES[G.res];
  const due = q.later ? (q.laterFrom ? mdw(q.laterFrom) : '') : dueLong(q);
  const rows = [['拾えるもの', R.name, R.icon], [q.later ? '入れた日' : '期限', due]]; // 書いた日・何回クリアは出さない（数より、今やることだけ）
  if (q.due === 'week' && !q.later) rows.push(['曜日', [...daysTxt(q.days)].join('・') || '—']);
  if (!q.later && ['today', 'date', 'by'].includes(q.due)) rows.push(['できなかったら', missOf(q) === 'keep' ? 'かばんに残す' : '消す']);
  const ml = q.memo ? memoLines(q.memo, 20) : [], showM = ml.length > 0 && !ed, MH = showM ? 70 + ml.length * 42 + 20 : 0; // メモは昔のクエストに残っている時だけ見せる（新しくは書かない）
  const H = 886 + rows.length * 58 + MH; // 最後の行と紙の下のふちの間は、上の★とふちの間と同じくらいあける
  const z = { zx: cx, zy: Y + H / 2 }, add = (x) => { Object.assign(x, z); o.push(setOn(x, 'noop')); return x; };
  add(mk(dark ? 'ui-paper-sp' : 'ui-paper', X, Y, { w: W, h: H, uid: 'pp' }));
  add(mk('ui-tbtn-round-red', X + 30, Y + 26, { s: 0.75, uid: 'pin1' })); add(mk('ui-tbtn-round-red', X + W - 78, Y + 26, { s: 0.75, uid: 'pin2' }));
  const dash = ed ? { hl: dark ? 'rgba(243,231,196,.13)' : 'rgba(214,160,72,.2)' } : {}; // 直せるところに、うすいマーカー
  add(TXT(X + 40, Y + 84, W - 80, 76, q.genre === 'rest' ? '' : starsTxt(q.star), { tc: red, ts: 56, uid: 'pst', ...(q.genre === 'rest' ? {} : dash) }));
  if (ed) add(TXT(X + 66, Y + 166, W - 132, 104, '', { uid: 'prbE', ...dash }));
  add(mk(q.later ? 'ui-sribbon1-yellow' : today ? 'ui-sribbon1-red' : 'ui-sribbon1-blue', X + 76, Y + 172, { w: W - 152, h: 92, text: ribbonOf(q), tc: '#fff', st: 'small', ts: 40, uid: 'prb' }));
  add(TXT(X + 40, Y + 286, W - 80, 170, inlineEdit === 'pti' ? '' : q.title ? (q.title.length > 20 ? wrap(q.title, 12, 3) : fold(q.title, 10)) : 'タップして書く', { st: 'h2', ts: q.title && q.title.length > 20 ? 38 : 46, tc: q.title ? ink : dark ? '#9c8a6c' : '#a8957c', uid: 'pti', hand: 1, ...dash }));
  add(TXT(X + 40, Y + 462, W - 80, 50, DIV, { tc: red, ts: 40, uid: 'pdv' }));
  if (ed) add(TXT(cx - 170, Y + 514, 340, 262, '', { uid: 'pavE', ...dash }));
  add(mk(G.face, cx - 154, Y + 500, { s: 1.2, uid: 'pav' })); add(mk(R.icon, cx + 50, Y + 636, { s: 1.7, uid: 'plo' }));
  if (ed) { // さわったところを、その場で直す
    if (q.genre !== 'rest') { const st0 = o.find((x) => x.uid === 'pst'); st0.text = ''; /* 色の下地だけ残す（直せる印） */ for (let n = 1; n <= 8; n++) add(TXT(cx - 4 * SW + (n - 1) * SW, Y + 84, SW, 76, n <= q.star ? '★' : '☆', { tc: red, star: n, ts: 56, tsDone: 1, pad: 0, uid: 'pst' + n })).on = 'peStarN'; o.filter((x) => /^pst\d$/.test(x.uid)).forEach((x) => { x.arg = +x.uid.slice(3); }); } // ★は1つずつタップ
    const on = { pst: q.genre === 'rest' ? 'noop' : 'peStar', prb: 'peDue', prbE: 'peDue', pti: 'peTitle', pav: 'peGenre', plo: 'peGenre', pavE: 'peGenre' };
    o.forEach((x) => { if (on[x.uid]) setOn(x, on[x.uid]); });
  }
  add(TXT(X + 30, Y + 784, W - 60, 30, '- - - - - - - - - - - - - - - - - - - -', { tc: ink, ts: 26, uid: 'pds' }));
  rows.forEach(([k, v, ic], i) => { const y = Y + 830 + i * 58, kw = k.length > 5 ? 230 : 180; add(TXT(X + 60, y, kw, 48, k, { st: 'small', ts: 28, tc: red, ta: 'left', pad: 0, uid: 'prk' + i })); if (ic) add(mk(ic, X + 236, y - 2, { s: 0.75, uid: 'pri' + i })); add(TXT(X + (ic ? 290 : kw + 60), y, W - (ic ? 330 : kw + 100), 48, v, { st: 'small', ts: 28, tc: ink, ta: 'left', uid: 'prv' + i })); }); // 「できなかったら」は7字なので、見出しを広く
  if (ed) { const i = rows.findIndex((r) => r[0] === 'できなかったら'); if (i >= 0) { const v = o.find((x) => x.uid === 'prv' + i), k = o.find((x) => x.uid === 'prk' + i); [v, k].forEach((x) => setOn(x, 'peMiss')); Object.assign(v, dash, { x: v.x - 12, w: Math.min(300, X + W - 40 - (v.x - 12)), pad: 12 }); } }
  if (ed && !q.later) { const i = rows.findIndex((r) => r[0] === '期限'), v = o.find((x) => x.uid === 'prv' + i), k = o.find((x) => x.uid === 'prk' + i); [v, k].forEach((x) => setOn(x, 'peDue')); Object.assign(v, dash, { x: v.x - 12, w: Math.min(380, X + W - 40 - (v.x - 12)), pad: 12 }); } // 期限も、さわって直せる
  if (ed) { const i = rows.findIndex((r) => r[0] === '曜日'); if (i >= 0) { const v = o.find((x) => x.uid === 'prv' + i), k = o.find((x) => x.uid === 'prk' + i); [v, k].forEach((x) => setOn(x, 'peDays')); Object.assign(v, dash, { x: v.x - 12, w: Math.min(300, X + W - 40 - (v.x - 12)), pad: 12 }); } }
  if (showM) { const my = Y + 830 + rows.length * 58 + 16; // メモ
    add(TXT(X + 60, my, 180, 48, 'メモ', { st: 'small', ts: 32, tc: red, ta: 'left', uid: 'pmk' }));
    const mb = add(TXT(X + 56, my + 52, W - 112, Math.max(1, ml.length) * 42 + 24, ml.length ? ml.join('\n') : 'さわって書く', { st: 'body', ts: 28, tc: ml.length ? ink : dark ? '#9c8a6c' : '#a8957c', ta: 'left', uid: 'pmo', ...dash }));
    if (ed) setOn(mb, 'peMemo'); }
  if (today) add(mk('ui-tbtn-round-red', X + W - 110, Y + 690, { ...BANG, s: 1.1, ts: 44, uid: 'pbang' }));
  const by = Y + H + 24;
  const float = (bottom) => { // 前の画面の上に浮かべる：板は出さず、紙とボタンだけ
    o.splice(o.indexOf(wood), 1); const DY = wide() ? 44 - Y : 0; if (wide()) o.forEach((x) => { if (back.includes(x)) return move(x, edgeL() + 21); move(x, 0, DY); if (x.zy != null) x.zy += DY; });
    setScreens('クエストの紙', bottom + DY + (wide() ? 10 : 40)); return o;
  };
  const spread = () => { // 広い画面：左に紙、右にボタン（板も横に広げる）
    if (!wide()) return; const bs = ['pclear', 'pedit', 'del'].map((u) => o.find((x) => x.uid === u)), DX = -190, DY = -96, BX = X + W + DX + 54, y0 = Y + DY + H / 2 - 162;
    o.forEach((x) => { if (x === wood || bs.includes(x)) return; if (x.zx == null) return move(x, -330); move(x, DX, DY); x.zx += DX; x.zy += DY; }); // もどるは板の左どなりに
    bs.forEach((b, i) => b && Object.assign(b, { x: BX, w: 320, y: Math.round(y0 + (i ? 148 + (i - 1) * 100 : 0)) }));
    Object.assign(wood, { x: -200, y: 44, w: 1180, h: Y + H + 54 - wood.y }); setScreens('クエストの紙', wood.y + wood.h);
  };
  if (ed) {
    // 保存は「編集」、やめるは「消す」と同じ場所に置く。「クリア！」の場所は空けておく（2回押しても、クリアにならないように）
    o.push(setOn(mk('ui2-btn3-blue', 150, by + 134, { w: 230, h: 76, text: '保存', st: 'btn', uid: 'pedit' }), 'peSave'));
    o.push(setOn(mk('ui2-btn3-blue', 400, by + 134, { w: 230, h: 76, text: 'やめる', st: 'btn', uid: 'del' }), 'peCancel'));
    if (shot) return float(by + 210);
    wood.h = by + 210 + 86 - wood.y; setScreens('クエストの紙', wood.y + wood.h + 24); spread();
    return o;
  }
  o.push(setOn(mk('ui2-btn9-blue', 230, by, { w: 320, h: 116, text: 'クリア！', st: 'btn', ts: 44, uid: 'pclear' }), 'clear'));
  o.push(setOn(mk('ui2-btn3-blue', 150, by + 134, { w: 230, h: 76, text: q.later ? 'もどす' : '編集', st: 'btn', uid: 'pedit' }), q.later ? 'back' : 'edit'));
  o.push(setOn(mk('ui2-btn3-blue', 400, by + 134, { w: 230, h: 76, text: '消す', st: 'btn', uid: 'del' }), 'del'));
  if (shot) return float(by + 210);
  wood.h = by + 210 + 86 - wood.y; setScreens('クエストの紙', wood.y + wood.h + 24); spread(); // 板は、ボタンの下まで（下に同じだけ余白）
  return o;
}

// ---- メモ帳：クエストとは関係ない、ただのメモ ----
const NOTE_FS = 32, NOTE_LH = 43.2, NOTE_N = 17, NOTE_X = 104, NOTE_Y = 280, NOTE_W = 572; // メモ帳の字：本文の大きさ（うめぼし 16px ≒ 見た目14px）。1行17字で572幅に収まる
const WOOD = { x: -20, y: 144, w: 820, pad: 96 }; // メモ帳の板：掲示板と同じ幅（絵のふちは内側46。見た目の上は190）
let noteCur = null, noteWriting = false; // 書いているあいだは、紙の上の字を消して入力欄の字だけ見せる（紙にじかに書いている見た目）
const notes = () => st.notes || (st.notes = []);
function buildNotes() {
  const back = from('クエストの紙').filter((o) => ['o152pvz', 'i3snj37'].includes(o.uid)), o = [mk('ui-wood', WOOD.x, WOOD.y, { w: WOOD.w, h: 1600, uid: 'nwood' }), ...back], fit = (bottom) => { o[0].h = bottom + WOOD.pad - WOOD.y; setScreens('メモ帳', WOOD.y + o[0].h + 40); };
  o.push(mk('ui-ribbon-red', 110, 36, { w: 560, h: 128, text: 'メモ帳', st: 'h1', ts: 40, uid: 'nrib' }));
  const n = noteCur && notes().find((x) => x.id === noteCur);
  if (!n) { // 一覧
    noteCur = null; back.forEach((b) => setOn(b, 'go', '掲示板'));
    o.push(setOn(mk('ui2-btn9-blue', 190, 236, { w: 400, h: 110, text: '＋ 新しいメモ', st: 'btn', ts: 38, uid: 'nNew' }), 'noteNew'));
    const PC = wide(), inW = edgeR() - edgeL() - 100, cols = PC ? Math.max(2, Math.floor((inW + 20) / 640)) : 1, W = PC ? Math.floor((inW - 20 * (cols - 1)) / cols) : 652; // 広い画面：入るだけ横に並べる
    if (PC) Object.assign(o[0], { x: edgeL() - 44, w: edgeR() - edgeL() + 88 });
    const list = notes().slice().sort((a, b) => (b.upd || '').localeCompare(a.upd || ''));
    if (!list.length) o.push(TXT(64, 400, 652, 120, 'メモはまだない', { st: 'body', tc: '#f3e7c4', uid: 'nEmpty' }));
    list.forEach((x, i) => { const y = 376 + Math.floor(i / cols) * 196, X = PC ? edgeL() + 50 + (i % cols) * (W + 20) : 64, [t, ...rest] = x.text.split('\n'), d = parse(x.upd.slice(0, 10)), tap = (z) => setOn(z, 'noteOpen', x.id);
      o.push(tap(mk('ui-paper', X, y, { w: W, h: 180, uid: 'nP' + i })));
      o.push(tap(TXT(X + 42, y + 40, W - 228, 52, wrap(t || '（無題）', (W - 228) / 33, 1), { st: 'h2', ts: 32, ta: 'left', uid: 'nT' + i, hand: 1 })));
      o.push(tap(TXT(X + W - 166, y + 42, 140, 44, `${d.getMonth() + 1}/${d.getDate()}`, { st: 'small', ts: 24, tc: '#a8957c', uid: 'nD' + i })));
      o.push(tap(TXT(X + 42, y + 96, W - 84, 44, wrap(rest.join(' ').trim(), (W - 84) / 25, 1), { st: 'small', ts: 24, ta: 'left', tc: '#7a6450', uid: 'nB' + i, hand: 1 }))); });
    { const b = list.length ? 376 + Math.ceil(list.length / cols) * 196 - 16 : 520; fit(PC ? Math.max(b, VHT() - 150) : b); }
    return o;
  }
  back.forEach((b) => setOn(b, 'noteClose'));
  const lines = n.text ? fold(n.text, NOTE_N, 999, true).split('\n') : [], H = Math.max(wide() ? VHT() - 502 : 900, 96 + lines.length * NOTE_LH);
  o.push(setOn(mk('ui-paper', 64, 236, { w: 652, h: H, uid: 'nPaper' }), 'noteEdit'));
  if (!noteWriting) o.push(setOn(TXT(NOTE_X, NOTE_Y, NOTE_W, Math.max(1, lines.length) * NOTE_LH, lines.length ? lines.join('\n') : 'さわって書く', { st: 'body', ts: NOTE_FS, tsDone: 1, hand: 1, ta: 'left', pad: 0, tc: lines.length ? '#4a3527' : '#a8957c', uid: 'nText' }), 'noteEdit'));
  o.push(setOn(mk('ui2-btn3-blue', 150, 236 + H + 30, { w: 230, h: 76, text: 'もどる', st: 'btn', uid: 'nBack' }), 'noteClose'));
  o.push(setOn(mk('ui2-btn3-blue', 400, 236 + H + 30, { w: 230, h: 76, text: '消す', st: 'btn', uid: 'nDel' }), 'noteDel'));
  fit(236 + H + 30 + 76);
  return o;
}

// ---- クエストクリア ----
let clr = null; // { qid, title, genre, star, chosen, loot, bond, line, face, extra }
function buildClear() {
  const o = from('クエストクリア'); if (!clr) return o;
  const T = (s) => o.find((x) => x.text === s);
  T('皿洗い').text = wrap(clr.title, 15, 1);
  const btns = o.filter((x) => /^ui2-btn9/.test(x.id) && /★/.test(x.text || ''));
  const near = FEEL.map((f) => f[0]).reduce((x, y) => (Math.abs(y - clr.star) < Math.abs(x - clr.star) ? y : x));
  btns.forEach((b, i) => { const [s, name] = FEEL[i]; b.text = `${name}\n★${s}`; SEL(b, clr.chosen && clr.base === s); setOn(b, 'feel', s); });
  const stars = T('★★★★★★★★'), line = T('疲れている日の皿洗いは、それだけで大仕事。'), lootT = T('相棒のおみやげ（今日はごきげん）');
  const coin = o.find((x) => x.id === 'ui-icon03'), coinT = T('金 ×3'), heart = o.find((x) => x.id === 'ui-icon11'), bondT = T('なかよし +8');
  const av = o.find((x) => x.id === 'ui-avatar05'), say = HAND(o.find((x) => x.fx === 'bob')), close = T('閉じる');
  setOn(close, 'go', '掲示板');
  const qq = T('どれくらい大変だった？'); if (qq && !clr.chosen) qq.text = `どれくらい大変だった？（書いたときは★${clr.star}）`;
  [line, lootT, qq].forEach((x) => x && (x.ts = 26));
  const res = [stars, line, lootT, coin, coinT, heart, bondT];
  if (!clr.chosen) { res.forEach((x) => (x.hide = 1)); av.id = FACE.smile; say.text = 'おつかれさま！\nどれくらい大変だった？'; close.text = 'あとで'; return o; }
  if (clr.genre === 'rest') { stars.hide = 1; line.hide = 1; }
  else { stars.text = starsTxt(clr.star); stars.tc = '#b83a2e'; setOn(stars, 'fine'); line.text = '★は、タップで1つずつ変えられるよ。'; }
  lootT.text = `相棒のおみやげ（今日は${MOODS[clr.mood].name}）`;
  if (clr.loot) { coin.id = RES[clr.loot.r].icon; coinT.text = `${RES[clr.loot.r].name} ×${clr.loot.n}`; } else { coin.hide = 1; coinT.text = '今日は見つからなかった'; coinT.x = 110; coinT.w = 280; coinT.st = 'small'; }
  heart.id = 'ui-icon06'; bondT.text = `なかよし +${clr.bond}`;
  av.id = FACE[clr.face]; say.text = 'おつかれさま！'; // くわしい話は、つぎに島にもどったとき相棒がする
  close.text = '閉じる'; // 掲示板にもどる。相棒の話は、つぎに島にもどったとき
  // 「どれくらい大変だった？」は聞かない：質問と4つのボタンを消して、結果を上につめる
  const drop = new Set([qq, ...btns]), DY = -340;
  const out = o.filter((x) => !drop.has(x));
  out.forEach((x) => { if (x.uid === 'ka0') x.h += DY + 70; else if (x.y >= 760) x.y += DY + (x.y >= 1100 ? 70 : 0); });
  // おみやげ・なかよしは紙の内側に、1行ずつ（見つからなかった時に重ならないように）
  [lootT, coin, coinT, heart, bondT].forEach((x) => (x.x += 30));
  heart.x = coin.x; heart.y += 60; bondT.x = heart.x + 60; bondT.y += 60; bondT.w = 300;
  if (clr.genre === 'rest') { // 休みは★の行がないので、つめる
    const P = out.find((x) => x.uid === 'ka0'), lim = P.y + P.h, CUT = 110, inP = new Set([lootT, coin, coinT, heart, bondT]);
    out.forEach((x) => { if (inP.has(x)) x.y -= CUT; else if (x.y >= lim) x.y -= CUT; }); P.h -= CUT;
  }
  return out;
}

// ---- クエストを書く ----
let draft = null;
function newDraft(q) { draft = q ? { ...deep(q), edit: true } : { title: '', due: 'today', genre: st.lastGenre || 'life', star: st.lastGenre === 'rest' ? 0 : usualStar(), repeat: false }; if (!q && st.tab === 'week') setDue(draft, 'date'); }
function buildWrite() {
  const o = from('クエストを書く'); if (!draft) newDraft();
  setOn(byU(o, 'vuzvcrc'), 'go', '掲示板'); setOn(byU(o, 'gonfhk9'), 'go', '掲示板');
  { const r = byU(o, 'vegg0bx'); r.text = draft.edit ? '編集' : 'クエストを書く'; r.x = 110; r.w = 560; r.ts = 40; } // 字は帯の幅の7割以内（7文字×40＝280／560）
  const t = byU(o, '7u9x4w5'); t.text = inlineEdit === 'titleBox' ? '' : draft.title ? wrap(draft.title, 16, 1) : 'タップして書く'; t.tc = draft.title ? '#4a3527' : '#a8957c'; setOn(t, 'input'); t.uid = 'titleBox'; t.hand = 1;
  // いつ？：今日中・予定（この日にやる）・しめきり（この日までに）・くり返す の4つ
  const dueNow = draft.due === 'daily' || draft.due === 'week' ? 'rep' : draft.due; byU(o, 'axsyt2q').text = 'いつ？';
  [['pqqrqhe', 'today', '今日中'], ['4bxiewg', 'date', '日にち'], ['q3pzusc', 'by', '～までに']].forEach(([u, k, t], i) => { const b = byU(o, u); b.x = 70 + i * 162; b.w = 150; b.text = t; SEL(b, dueNow === k); setOn(b, 'due', k); });
  { const b0 = byU(o, 'q3pzusc'), b = { ...deep(b0), uid: 'dueW', x: 70 + 3 * 162, text: 'くり返す' }; SEL(b, dueNow === 'rep'); setOn(b, 'due', 'rep'); o.push(b); }
  { const b0 = byU(o, 'q3pzusc'), b = { ...deep(b0), uid: 'dueS', text: 'いつか' }; SEL(b, dueNow === 'someday'); setOn(b, 'due', 'someday'); o.push(b); }
  // ジャンル：ひな形の1つ目のボタンの形で、2段×3つ。下のものは1段ぶん下げる
  const gT = ['w74yj5i', '8rhcazz', 'ervj6xl'].map((u) => deep(byU(o, u))), gDel = ['w74yj5i', '8rhcazz', 'ervj6xl', 'e22b6xi', '5hhm93z', '2y69xnd', 'ygv2re6', '75uc9ft', 'gnbnwm3'], GH = 100, extra = (Math.ceil(GKEYS.length / 3) - 1) * (GH + 12);
  for (let i = o.length - 1; i >= 0; i--) if (gDel.includes(o[i].uid)) o.splice(i, 1);
  o.forEach((x) => { if (x.uid === 'wotzo18') x.h += extra; else if (x.y >= 790) x.y += extra; });
  GKEYS.forEach((k, i) => { const on = draft.genre === k, bx = 70 + (i % 3) * 220, by = 640 + Math.floor(i / 3) * (GH + 12), [B, I, T] = gT.map((x) => ({ ...deep(x), uid: x.uid + k }));
    B.x = bx; B.y = by; B.h = GH; B.id = on ? 'ui2-btn9-yellow' : 'ui2-btn9-blue'; I.id = GENRES[k].icon; I.s = 0.8 * (GENRES[k].is || 1); const iw = 52, tw = GENRES[k].name.length * 28, gx = bx + Math.round(((B.w || 186) - iw - 12 - tw) / 2); I.x = gx; I.y = by + 22; T.x = gx + iw + 12; T.y = by + 18; T.w = tw + 8; T.ta = 'left'; T.pad = 0; /* 絵と字をひとまとまりで、ボタンのまんなかに */ T.h = 64; T.text = GENRES[k].name; T.st = on ? 'body' : 'btn'; T.ts = GENRES[k].name.length > 3 ? 22 : 28;
    [B, I, T].forEach((x) => o.push(setOn(x, 'genre', k))); });
  setScreens('クエストを書く', 1470 + extra + 170);
  { // 難易度：★を1つずつタップするだけ（ボタンはなし）。紙の中に★だけ
    const P = ['dagppp2', '0zkgayb', 'xdrayam', 'gs5a272'].map((u) => byU(o, u)), sr = byU(o, '2vi7ae5'), y0 = P[0].y, oldEnd = sr.y + sr.h, tc = '#c4473a', BH = 176;
    sr.hide = 1; P.forEach((b) => (b.hide = 1));
    o.push(mk('ui-paper', 70, y0, { w: 640, h: BH, uid: 'starBox' }));
    for (let n = 1; n <= 8; n++) o.push(setOn(TXT(90 + (n - 1) * 75, y0 + 18, 75, 72, n <= draft.star ? '★' : '☆', { tc, star: n, ts: 60, tsDone: 1, pad: 0, uid: 'sc' + n }), 'starPick', n));
    const D = y0 + BH - oldEnd; // 下にずらす分
    o.forEach((x) => { if (x.uid === 'wotzo18') x.h += D; else if (x.y >= oldEnd - 4 && !P.includes(x) && x !== sr && !/^sc\d$|^starBox$/.test(x.uid)) x.y += D; });
  }
  const chk = byU(o, '6crdorm'); chk.text = draft.repeat ? '✓' : ''; setOn(chk, 'repeat'); setOn(byU(o, 'fb8m7z6'), 'repeat');
  const rl = byU(o, '1qdkmfb'); rl.text = draft.due === 'week' ? '毎週くり返す' : '毎日くり返す'; setOn(rl, 'repeat');
  if (draft.genre === 'rest') { // 休みに★はつけない：★の欄をたたんで、下をつめる
    const lab = byU(o, '1e6c9at'), sr2 = byU(o, '2vi7ae5'), cut = 140;
    ['dagppp2', '0zkgayb', 'xdrayam', 'gs5a272'].forEach((u) => (byU(o, u).hide = 1)); lab.hide = 1; sr2.hide = 1;
    o.forEach((x) => { if (/^sc\d$|^starBox$|^labNote$/.test(x.uid)) x.hide = 1; });
    o.forEach((x) => { if (x.uid === 'wotzo18') x.h -= cut; else if (x.y > lab.y + 60 && !x.hide) x.y -= cut; });
  }
  const go = byU(o, 'drsu2xe'); go.text = draft.edit ? '保存' : '掲示板に貼る'; setOn(go, 'post');
  { const chk2 = byU(o, '6crdorm'), cy = chk2.y, UP = 90; ['fb8m7z6', '6crdorm', '1qdkmfb'].forEach((u) => (byU(o, u).hide = 1));
    o.forEach((x) => { if (x.uid === 'wotzo18') x.h -= UP; else if (x.y > cy + 20) x.y -= UP; }); }
  { // 「いつ？」の下：日にち・しめきりは日付を1日ずつ動かす。くり返すは毎日／毎週（毎週は曜日も）
    const by0 = byU(o, 'pqqrqhe').y + 92, sub = [];
    if (draft.due === 'date' || draft.due === 'by') { const k = draft.due === 'date' ? draft.date : draft.by, n = leftDays(k);
      sub.push(TXT(80, by0, 640, 44, draft.due === 'date' ? 'いつやる？' : 'いつまでに？', { st: 'small', ta: 'left', uid: 'dtL' }));
      sub.push(setOn(mk('ui2-btn3-blue', 70, by0 + 50, { w: 110, h: 72, uid: 'dtP' }), 'dstep', -1), setOn(mk('ui-icon08', 101, by0 + 58, { s: 0.75, uid: 'dtPi' }), 'dstep', -1));
      sub.push(setOn(mk('ui-paper', 184, by0 + 24, { w: 412, h: 124, text: `${mdw(k)}${draft.due === 'by' ? 'まで' : ''}`, st: 'h2', ts: 38, uid: 'dtV' }), 'calWrite'));
      sub.push(setOn(mk('ui2-btn3-blue', 600, by0 + 50, { w: 110, h: 72, uid: 'dtN' }), 'dstep', 1), setOn(mk('ui-icon07', 631, by0 + 58, { s: 0.75, uid: 'dtNi' }), 'dstep', 1));
      sub.push(TXT(80, by0 + 138, 640, 36, `${n <= 0 ? '今日' : n === 1 ? 'あした' : `あと${n}日`}`, { st: 'small', ts: 24, tsDone: 1, tc: '#7a6450', uid: 'dtN2' }));
    } else if (dueNow === 'rep') {
      [['daily', '毎日'], ['week', '毎週']].forEach(([k, t], i) => { const b = mk('ui2-btn3-blue', 70 + i * 162, by0 + 4, { w: 150, h: 68, text: t, st: 'btn', uid: 'rp' + k }); SEL(b, draft.due === k); sub.push(setOn(b, 'due', k === 'daily' ? 'daily' : 'weekly')); });
      if (draft.due === 'week') { sub.push(TXT(80, by0 + 86, 640, 44, '何曜日にやる？', { st: 'small', ta: 'left', uid: 'wdL' }));
        [...WD].forEach((w, i) => { const b = mk('ui2-btn3-blue', 70 + i * 92, by0 + 136, { w: 84, h: 68, text: w, st: 'btn', uid: 'wd' + i }); SEL(b, (draft.days || []).includes(i)); sub.push(setOn(b, 'wday', i)); }); }
    }
    if (sub.length) { const SUB = Math.max(...sub.map((x) => x.y + (x.h || 64))) - by0 + 24; o.forEach((x) => { if (x.uid === 'wotzo18') x.h += SUB; else if (x.y >= by0) x.y += SUB; }); o.push(...sub); }
  }
  { // 「いつ？」の5つ：上の段に3つ（今日中・日にち・～までに）、下の段に2つ（くり返す・いつか）
    const row = ['pqqrqhe', '4bxiewg', 'q3pzusc', 'dueW', 'dueS'].map((u) => byU(o, u)), y0 = row[0].y, DY = 80 + 12 + 8;
    o.forEach((x) => { if (row.includes(x)) return; if (x.uid === 'wotzo18') x.h += DY; else if (x.y > y0 + 20) x.y += DY; });
    row.forEach((b, i) => Object.assign(b, i < 3 ? { x: 70 + i * 217, y: y0, w: 206, h: 80 } : { x: 70 + (i - 3) * 325, y: y0 + 92, w: 315, h: 80 }));
    const P = E.PAGES.find((p) => p.name === 'クエストを書く'); setScreens('クエストを書く', P.screens.phone * PH - 60 + DY);
  }
  { // 見出しは「難易度」だけ
    const lab = byU(o, '1e6c9at'); if (lab && draft.genre !== 'rest') lab.text = '難易度'; }
  { // 「なにをする？」の紙は、縦に少し広く（下のものは全部その分さげる）
    const t = byU(o, 'titleBox'), TH = 32, ty = t.y; t.h += TH; o.forEach((x) => { if (x.uid === 'wotzo18') x.h += TH; else if (x !== t && x.y > ty + 20) x.y += TH; });
    const P = E.PAGES.find((p) => p.name === 'クエストを書く'); setScreens('クエストを書く', P.screens.phone * PH - 60 + TH); }
  { // 書く紙は、掲示板に貼られる白い紙そのもの：上に★、まんなかに手書きの題、下にいつ・ジャンル
    const pp = byU(o, 'wotzo18'), t = byU(o, 'titleBox'), A = byU(o, 'axsyt2q').y, lab = byU(o, '1e6c9at'), L = lab.y, rest = draft.genre === 'rest', red = '#b83a2e';
    const stars = o.filter((x) => /^sc\d$|^starBox$/.test(x.uid)), box = byU(o, 'starBox'), E0 = rest ? L : box.y + box.h + 24;
    Object.assign(pp, { id: 'ui-paper', x: 30, w: 720 }); byU(o, 'uho22us').hide = 1;
    o.push(mk('ui-tbtn-round-red', 60, pp.y + 26, { s: 0.75, uid: 'wpin1' }), mk('ui-tbtn-round-red', 30 + 720 - 78, pp.y + 26, { s: 0.75, uid: 'wpin2' }));
    const Y0 = pp.y, ty = rest ? Y0 + 80 : Y0 + 156, nA = ty + 150 + 56 + 32;
    if (!rest) { box.hide = 1; stars.forEach((x) => { if (/^sc\d$/.test(x.uid)) { x.y = Y0 + 64; x.x = 30 + 360 - 300 + (+x.uid.slice(2) - 1) * 75; x.tc = red; } });
      lab.hide = 1; }
    const sh1 = nA - A, gone = rest ? 0 : E0 - L;
    o.forEach((x) => { if (x === pp || x === t || stars.includes(x) || /^wpin/.test(x.uid) || x === lab && !rest) return; if (x.y >= A && x.y < L - 4) x.y += sh1; else if (x.y >= L - 4) x.y += sh1 - gone; });
    Object.assign(t, { id: 'ui-text', x: 70, y: ty, w: 640, h: 150, st: 'h2', ts: 46, ta: 'center', hl: 'rgba(214,160,72,.2)', text: inlineEdit === 'titleBox' ? '' : draft.title ? fold(draft.title, 11).split('\n').slice(0, 2).join('\n') : 'なにをする？' });
    o.push(TXT(70, ty + 156, 640, 50, DIV, { tc: red, ts: 40, uid: 'wdiv' }));
    pp.h += sh1 - gone;
    const P = E.PAGES.find((p) => p.name === 'クエストを書く'); setScreens('クエストを書く', P.screens.phone * PH - 60 + sh1 - gone); }
  const pp = byU(o, 'wotzo18'), res = o.filter((x) => !['mgxtza7', 'prepo09'].includes(x.uid)); // ひな形にある相棒のひとことは出さない
  if (wide()) { writeWide(res, pp); return res; }
  { const gs = res.filter((x) => x.on === 'genre' && /^ui2-btn/.test(x.id)), go2 = byU(res, 'drsu2xe'); go2.y = Math.max(...gs.map((x) => x.y + x.h)) + 72; pp.h = go2.y + go2.h + 80 - pp.y; } // 貼るボタンは、ジャンルのすぐ下に。紙の下も同じくらいあける
  setScreens('クエストを書く', pp.y + pp.h + 40);
  return res;
}
// 広い画面の「書く」：見開きの紙。左に★・題・貼るボタン、右に「いつ？」とジャンル
function writeWide(o, pp) {
  const Y0 = pp.y, W = edgeR() - edgeL(), X = Math.round(390 - W / 2), half = W / 2, go = byU(o, 'drsu2xe'), lab = byU(o, '1e6c9at'), when = byU(o, 'axsyt2q');
  const isL = (x) => /^sc\d$|^titleBox$|^wdiv$/.test(x.uid), left = o.filter((x) => isL(x) && !x.hide), low = (list) => Math.max(...list.map((x) => { const b = E.box(x); return b.y + b.h; }));
  const right = o.filter((x) => !x.hide && !isL(x) && x !== go && x !== lab && x !== pp && x.y >= when.y - 4 && x.y < go.y);
  // 右：ボタンは列の幅に合わせてのばす（中の絵と字は、ボタンの左からの位置を守る）
  const f = Math.min(1.6, (half - 120) / 640), RX = Math.round(390 + (half - 640 * f) / 2), DY = Y0 + 56 - when.y, old = right.map((x) => ({ x: x.x, w: x.w }));
  const isBtn = (x) => /^ui2-btn|^ui-paper/.test(x.id);
  right.forEach((x, i) => { const b = isBtn(x) ? -1 : right.findIndex((z, j) => isBtn(z) && x.y >= z.y && x.y < z.y + (z.h || 64) && old[i].x >= old[j].x && old[i].x < old[j].x + old[j].w);
    if (/^dt[PN]i$/.test(x.uid)) x.x = Math.round(RX + (old[b].x - 70) * f + (old[b].w * f - 48) / 2); // 矢印は、のびたボタンのまんなかに
    else if (b >= 0) { x.x = Math.round(RX + (old[b].x - 70) * f) + old[i].x - old[b].x; if (x.w) x.w = Math.round(old[b].w * f) - (old[i].x - old[b].x) - 14; }
    else { x.x = Math.round(RX + (old[i].x - 70) * f); if (x.w) x.w = Math.round(x.w * f); } });
  right.forEach((x) => (x.y += DY));
  // 左：まんなかに寄せて、上下も紙のまんなかに
  const LX = Math.round(390 - half / 2 - 390); left.forEach((x) => move(x, LX));
  // 題の下に、ジャンルの顔（貼ったあとの紙と同じ人）。ジャンルを変えると変わる
  const FS = 1.6, fy = low(left) + 34, av = mk(GENRES[draft.genre].face, 390 + LX - 128 * FS, fy - 40 * FS, { s: FS, uid: 'wface' }); o.push(av); left.push(av);
  let y = fy + 165 * FS + 34; if (!lab.hide) { Object.assign(lab, { x: 70 + LX, w: 640, y: y - 10, ta: 'center' }); left.push(lab); y += 70; }
  Object.assign(go, { x: 190 + LX, y }); left.push(go);
  const top = Math.min(...left.map((x) => x.y)), H = Math.round(Math.max(low(right) - Y0 + 50, low(left) - top + 130, Math.min(VHT() - Y0 - 60, 1000))), up = Math.round(Y0 + (H - (low(left) - top)) / 2 - top);
  left.forEach((x) => (x.y += up)); Object.assign(pp, { x: X, w: W, h: H });
  byU(o, 'wpin1').x = X + 30; byU(o, 'wpin2').x = X + W - 78;
  setScreens('クエストを書く', Y0 + H);
}

// ---- 冒険日誌 ----
const CAL_DEL = /^(\d{1,2})$/;
function monthShare(ym) {
  const s = Object.fromEntries(WORK.map((k) => [k, 0]));
  st.log.forEach((l) => { if (l.date.startsWith(ym) && l.genre !== 'rest') s[l.genre] += l.star; });
  const tot = WORK.reduce((a, k) => a + s[k], 0); return WORK.map((k) => [k, tot ? Math.round((s[k] / tot) * 100) : 0]);
}
// 日誌：何も残っていない日は、キャラたちのひとこと日記。休むと決めた日だけ、休みを肯定する言葉
const RESTED = ['おやすみの日。\nボクも、ごろごろしてた。', 'おやすみの日。\n昼までパジャマ。', 'おやすみの日。\nスープだけ作った。', 'おやすみの日。\nひつじも寝てた。', 'おやすみの日。\nふとんを干した。'];
const DIARY = {
  pal: ['島のはしっこで、まるい石をひろった。\nポケットに入れておく。', '雲がうさぎに見えた。\nすぐ形が変わっちゃった。', '木の実をひとつ食べた。\nすっぱかった。', '風が気持ちよかったので、\nちょっとだけ昼寝した。', '羊の数をかぞえてたら、\nわからなくなった。', '掲示板の紙を、\nまっすぐに貼りなおしておいた。', '家の前の草が、すこしのびてた。', '海の音を聞いてた。\nずっと同じで、ずっとちがう。', 'きょうはお茶を2杯のんだ。', '鳥がとまって、すぐ飛んでいった。', '日記に書くことがない日も、\nわるくない。', '夕焼けがきれいだった。\n見せたかったな。', 'ゴブリンが遠くで手をふってた。\n…たぶん。', '本を読もうとして、\n3ページで寝た。'],
  gob: ['肉、さがした。\nなかった。', 'きのこ、ふんだ。\nごめん。', '相棒、見てた。\n見てない。', 'たき火、した。\nあったかい。', 'きょう、なにもしない。\nたのしい。', '石、なげた。\n3回はねた。すごい。', 'ねむい。\nおわり。', '島、ひろい。\nまいご、ちょっとなった。'],
};
function dayDiary(k) { const who = hashOf(k + 'w') % 3 === 0 ? 'gob' : 'pal'; return { who, face: who === 'gob' ? FACE.goblin : FACE.calm, name: who === 'gob' ? 'ゴブリンの日記' : '相棒の日記', text: pickBy(k, DIARY[who]) }; }
function topGenre(k) { const s = {}; logsOn(k).filter((l) => l.genre !== 'rest').forEach((l) => (s[l.genre] = (s[l.genre] || 0) + l.star)); const e = Object.entries(s).sort((a, b) => b[1] - a[1]); return e.length ? e[0][0] : null; }
function buildJournal() {
  const tpl = from('冒険日誌');
  if (!st.jm) st.jm = st.today.slice(0, 7); if (!st.jsel) st.jsel = st.today;
  const [Y, M] = st.jm.split('-').map(Number), first = new Date(Y, M - 1, 1).getDay(), nd = new Date(Y, M, 0).getDate();
  const isCal = (o) => o.y >= 400 && o.y < 900 && (/slot$/.test(o.id) || /^ui-icon/.test(o.id) || (o.id === 'ui-text' && CAL_DEL.test(o.text || '')));
  const dayRec = ['ca90geg', 'v8h1hi0', 'n8vsarm'], month = tpl.filter((o) => o.grp === '3n8rywc'), rib = ['ites0do', 'u7r6u3s'];
  const out = tpl.filter((o) => !isCal(o) && !dayRec.includes(o.uid) && o.grp !== '3n8rywc' && !rib.includes(o.uid));
  setOn(byU(out, 'i7en0g2'), shot ? 'closeFloat' : 'go', 'ホーム'); setOn(byU(out, '229wk6w'), shot ? 'closeFloat' : 'go', 'ホーム');
  byU(out, '21ca5a0').text = `${Y}年 ${M}月`;
  ['p5kcvcs', '5me9o0a'].forEach((u) => setOn(byU(out, u), 'month', -1)); ['xgum9x5', '0uqsm9p'].forEach((u) => setOn(byU(out, u), 'month', 1));
  out.push(mk('ui-letter', 684, 338, { s: 0.75, uid: 'wkh' })); // 右の列：毎週のふりかえり（週が終わると手紙が届く）
  const rows = Math.ceil((first + nd) / 7), PC = wide(), banner = byU(out, 'g0t0xxp'); banner.h = Math.max(880, 300 + rows * 104 + 60);
  if (PC) out.splice(out.indexOf(banner), 1); // 広い画面は、巻物や紙に分けず、1冊の本の上に書く（下の book）
  for (let r = 0; r < rows; r++) { // 週のふりかえり：終わった週には手紙（まだ読んでいないものには赤い点）
    const y = 404 + r * 104, d0 = Math.max(1, r * 7 - first + 1), wk = weekOf(`${Y}-${p2(M)}-${p2(d0)}`);
    out.push(mk('ui-banner-slot', 668, y, { s: 0.42, uid: 'wk' + r }));
    if (weekReady(wk)) { const seen = (st.weekSeen || []).includes(wk); out.push(setOn(mk('ui-letter', 684, y + 17, { s: 0.75, alpha: seen ? 0.6 : 1, uid: 'wki' + r }), 'week', wk)); setOn(byU(out, 'wk' + r), 'week', wk); if (!seen) out.push(setOn(mk('ui-tbtn-round-red', 670, y + 2, { s: 0.25, uid: 'wkn' + r }), 'week', wk)); }
  }
  for (let d = 1; d <= nd; d++) {
    const i = first + d - 1, c = i % 7, r = Math.floor(i / 7), x = 82 + c * 84, y = 404 + r * 104, k = `${Y}-${p2(M)}-${p2(d)}`, fut = k > st.today;
    out.push(setOn(mk(k === st.jsel ? 'ui-wood-slot' : 'ui-banner-slot', x, y, { s: 0.42, uid: 'ds' + d, alpha: fut ? 0.55 : 1 }), 'day', k));
    out.push(setOn(TXT(x, y + 2, 81, 32, String(d), { st: 'small', ts: 24, tc: k === st.jsel ? '#fff4dc' : c === 0 ? '#b83a2e' : '#4a3527', uid: 'dt' + d, alpha: fut ? 0.55 : 1 }), 'day', k));
    if (k === st.today) out.push(setOn(mk('ui-tbtn-round-red', x + 2, y + 2, { s: 0.25, uid: 'dsel' }), 'day', k));
    const g = topGenre(k); // 空白の日は作らない：力を使った日はそのジャンル、ほかの過ぎた日は相棒の顔（日記がある印）
    if (g) out.push(setOn(gIco(g, x + 20, y + 35, 0.625, { uid: 'di' + d }), 'day', k));
    else if (quietOn(k)) out.push(setOn(gIco('rest', x + 20, y + 35, 0.625, { uid: 'di' + d }), 'day', k));
  }
  // 広い画面：見開き（左のページにカレンダーとふりかえり、右のページにその日の記録と月の記録）。スマホ：巻物と紙を縦に
  const PW = PC ? Math.min(920, Math.floor((edgeR() - edgeL() - 100) / 2)) : 0, DW = PC ? PW - 80 : 732; // PW：1ページの幅
  // その日の記録（項目が増えると紙が長くなる）
  const y0 = 149 + banner.h + 35, logs = logsOn(st.jsel), dd = parse(st.jsel);
  const lines = logs.length ? logs.length : 1, ph = PC ? Math.max(240, 140 + lines * 64) : Math.max(300, 152 + lines * 64);
  if (!PC) out.push(mk('ui-paper', 30, y0, { w: DW, h: ph, uid: 'rec' }));
  out.push(TXT(72, y0 + 38, 400, 64, `${dd.getMonth() + 1}月${dd.getDate()}日（${WD[dd.getDay()]}）`, { st: 'h2', ta: 'left', ts: 38, uid: 'recd' }));
  if (logs.length) logs.forEach((l, i) => { const y = y0 + 120 + i * 64; out.push(gIco(l.genre, 70, y, 0.75, { uid: 'rli' + i })); if (l.genre !== 'rest') out.push(TXT(132, y, 226, 48, starsTxt(l.star), { tc: '#b83a2e', ts: 26, ta: 'left', uid: 'rls' + i })); out.push(TXT(l.genre === 'rest' ? 132 : 358, y, DW - (l.genre === 'rest' ? 144 : 370), 48, wrap(l.title, (DW - (l.genre === 'rest' ? 144 : 370)) / 31, 1), { st: 'body', ta: 'left', ts: 30, uid: 'rlt' + i })); });
  else if (st.restDays[st.jsel]) { out.push(mk(FACE.calm, 62, y0 + 106, { s: 0.42, uid: 'rlf' })); out.push(TXT(192, y0 + 122, DW - 204, 96, pickBy(st.jsel, RESTED), { st: 'body', ts: 28, ta: 'left', uid: 'rln', hand: 1 })); }
  else if (st.jsel < st.today && quietOn(st.jsel)) { const D = dayDiary(st.jsel); out.push(mk(D.face, 62, y0 + 106, { s: 0.42, uid: 'rlf' })); out.push(TXT(192, y0 + 122, DW - 204, 96, D.text, { st: 'body', ts: 28, ta: 'left', uid: 'rln', hand: 1 })); }
  else out.push(TXT(72, y0 + 110, DW - 84, 120, st.jsel > st.today ? 'まだ先の日' : st.jsel === st.today ? '今日はまだ記録なし' : '記録なし', { st: 'body', uid: 'rln', hand: 1 }));
  // 月の記録：★の割合（数は出さない）
  const my = y0 + ph + (PC ? 20 : 76), dy = my - 1544, share = monthShare(st.jm);
  month.forEach((o) => { const c = deep(o); c.y += dy; out.push(c); });
  byU(out, 'jscdyp2').text = `${M}月の記録`;
  // ジャンルの数だけ行を作る（ひな形の1行目をくり返す）
  const rowT = ['5zc5454', 'xuzt6vn', '13bq1o1'].map((u) => byU(out, u)), step = PC ? Math.min(86, Math.max(58, Math.floor((848 - ph) / WORK.length))) : 86;
  ['uruxdwo', 'tb3f15v', 'y0mcw50', '4eg7of9', '5xd3461', 'du2awlo'].forEach((u) => out.splice(out.indexOf(byU(out, u)), 1));
  byU(out, 'jscdyp2').y += 14; byU(out, 'jscdyp2').x = 66; // 紙のふちから、上下左右を同じだけあける
  const y1 = rowT[0].y + 22;
  WORK.forEach((k, i) => { const [ic, tx, bar] = i ? rowT.map((o) => ({ ...deep(o), uid: o.uid + i })) : rowT; ic.x = 64; ic.y = y1 + i * step; tx.y = bar.y = y1 + 2 + i * step; ic.id = GENRES[k].icon; ic.s = 0.9 * (GENRES[k].is || 1); tx.text = GENRES[k].name; tx.w = 150; bar.x = 300; bar.w = DW - (PC ? 246 : 318);
    bar.val = share.find((x) => x[0] === k)[1];
    if (i) out.push(ic, tx, bar); });
  const mp = byU(out, '599azya'), mh = y1 - mp.y + (WORK.length - 1) * step + (PC ? 70 : 107); if (PC) out.splice(out.indexOf(mp), 1); else { mp.h = mh; mp.w = DW; }
  // ふりかえり
  const prevM = (() => { const d = new Date(Y, M - 2, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; })();
  const unread = st.jm === st.today.slice(0, 7) && st.monthSeen !== prevM && st.log.some((l) => l.date.startsWith(prevM));
  const r0 = deep(byU(tpl, 'ites0do')); r0.y = my + mh + 66; const r0Y = r0.y; r0.text = unread ? `${parse(prevM + '-01').getMonth() + 1}月のふりかえりが届いた` : `${M}月のふりかえり`; setOn(r0, 'letter', unread ? prevM : st.jm); out.push(r0);
  if (unread) { const b = deep(byU(tpl, 'u7r6u3s')); b.y = r0.y + 14; setOn(b, 'letter', prevM); out.push(b); }
  if (PC) {
    const line = (y, x, w, k) => mk('ui-text', x, y, { w, h: 4, dim: 'rgba(74,53,39,.28)', uid: 'jln' + k }), book = (x, y, w, h) => mk('ui-text', x, y, { w, h, book: 1, uid: 'jbook', on: 'noop' });
    const T = rows > 5 ? -14 : 8, BW = PW * 2 + 56, BX = 390 - BW / 2, BY = 166, LX = BX + 24 + PW / 2 - 416, RX = BX + BW / 2 + 46, top = BY + 34, day = out.filter((o) => o.y >= y0 && o.y < my - 4), mon = out.filter((o) => o.y >= my - 4 && o !== r0 && o.uid !== 'u7r6u3s'), BH = Math.max(1046, 34 + ph + mh + 70);
    out.forEach((o) => { if (o.uid === 'ha1u46s' || day.includes(o) || mon.includes(o)) return; if (o === r0 || o.uid === 'u7r6u3s') return move(o, BX + 24 + PW / 2 - 390, BY + BH - 134 - r0Y); if (['i7en0g2', '229wk6w'].includes(o.uid)) return move(o, edgeL() + 21, 0); move(o, LX, T); });
    day.forEach((o) => move(o, RX - 40, top - y0)); mon.forEach((o) => move(o, RX - 40, top + ph + 14 - my));
    out.unshift(book(BX, BY, BW, BH), line(top + ph, RX + 26, DW - 46, 0)); setScreens('冒険日誌', BY + BH + 50); return out;
  }
  [banner, byU(out, 'rec'), mp].forEach((o) => setOn(o, 'noop')); setScreens('冒険日誌', r0.y + 140);
  return out;
}

// ---- ショップ ----
// 背景の木の板：ショップと同じ「木の板のマス」をしきつめる（左右にのばした画面・上の帯の裏まで）。
// dim：上に木の板や紙がのるページは、背景を少し暗くして、のっている物を目立たせる
function woodBG(bottom, dim) {
  const bg = tplOf('ショップ').objs.filter((o) => o.id === 'ui-wood-slot'), out = [], n = Math.ceil(bottom / 1350), dxs = [0, -390, 390]; for (let d = 1170; d - 845 < E.ox; d += 780) dxs.push(-d, d); // 広い画面では、はしまで
  for (let k = -1; k < n; k++) dxs.forEach((dx, j) => (j < 3 || k >= 0) && bg.forEach((o) => out.push({ ...deep(o), x: o.x + dx, y: o.y + k * 1350, uid: 'wbg' + o.uid + k + 'h' + j })));
  if (dim) out.push(mk('ui-text', -4000, -400, { w: 8780, h: bottom + 800, dim, uid: 'wbgDim' }));
  return out;
}
const WOOD_PAGES = { '掲示板': 'rgba(28,18,12,.5)', '冒険日誌': 'rgba(28,18,12,.45)', 'クエストを書く': 'rgba(28,18,12,.45)', 'クエストの紙': 'rgba(28,18,12,.5)', 'メモ帳': 'rgba(28,18,12,.5)' };
function buildShop() {
  const tpl = from('ショップ');
  const bg = tpl.filter((o) => o.id === 'ui-wood-slot'), rowT = ['vcroolt', '9kss9zo', 'pp1s45z', 'khgiip6', 'l3soad7'].map((u) => byU(tpl, u));
  const skip = new Set(['vcroolt', '9kss9zo', 'pp1s45z', 'khgiip6', 'l3soad7', 'ww1q4ra', 'oq922g7', 'n6yl555', 'w4kf9ks', 'ojeuf61', '96h4h6s', '0fr7w2g', 'ouuxw4p', '08z9cgd', '1q4vs45', 'nqi343h', 'napr91k', 'k05oh0m', 'okke4so', 'aesumq8']); // 最後の2つは下の説明の紙（出さない）
  const out = tpl.filter((o) => !skip.has(o.uid) && o.id !== 'ui-wood-slot');
  setOn(byU(out, 'yg8qtdu'), 'go', 'ホーム'); setOn(byU(out, '7yjrlhw'), 'go', 'ホーム');
  const tabs = [['366bhar', 'deco'], ['mx667dw', 'reward']]; tabs.forEach(([u, k]) => { const b = byU(out, u); SEL(b, st.shopTab === k); setOn(b, 'shopTab', k); });
  { const a = byU(out, '366bhar'), b = byU(out, 'mx667dw'), ax = a.x; a.x = b.x; b.x = ax; } // 左が「ごほうび」、右が「島の飾り」
  byU(out, 'rfizjpd').text = String(st.res.g); byU(out, 'qqiym5b').text = String(st.res.w); byU(out, 'k99w2m0').text = String(st.res.m);
  const items = st.shopTab === 'reward' ? st.rewards.map((r) => ({ key: r.id, name: r.name, price: r.price, btn: '買う', on: 'buyReward', edit: true })) : DECOS.map((d) => ({ key: d.id, name: d.name, price: d.price, btn: '買う', on: 'buyDeco' }));
  const PC = wide(), IW = edgeR() - edgeL(), cols = PC ? Math.max(2, Math.floor((IW + 30) / 670)) : 1, W = PC ? Math.floor((IW - 30 * (cols - 1)) / cols) : 700, Y0 = PC ? 320 : 480, RH = 182, rows = [];
  const cell = (i) => [PC ? edgeL() + (i % cols) * (W + 30) : 40, Y0 + Math.floor(i / cols) * RH]; let y = Y0; // 広い画面：品物は入るだけ横に並べて、はしまで使う
  items.forEach((it, i) => {
    const [pp, nm, ic, qt, bt] = rowT.map((o) => deep(o)), [cx, cy] = cell(i), dy = cy - pp.y; y = cy;
    const n0 = rows.length; [pp, nm, ic, qt, bt].forEach((o) => { o.y += dy; o.uid += '-' + i; });
    pp.w = W; pp.h = 176; bt.x = 40 + W - 200; bt.y = y + 53; nm.y = y + 44; ic.y = qt.y = y + 98; nm.w = W - 300; nm.text = wrap(it.name, nm.w / 33, 1); bt.text = it.btn; setOn(bt, it.on, it.key); if (it.edit) { setOn(pp, 'editReward', it.key); setOn(nm, 'editReward', it.key); }
    rows.push(pp, nm, bt);
    const pl = priceList(it.price);
    if (it.note) rows.push(TXT(80, y + 98, 440, 32, it.note, { st: 'small', ts: 24, ta: 'left', uid: 'nt' + i }));
    pl.forEach(([k, n], j) => { const a = deep(ic), b = deep(qt); a.id = RES[k].icon; a.x += j * 120; b.x += j * 120; b.text = '×' + n; b.w = Math.max(b.w || 0, 110); a.uid += j; b.uid += j; rows.push(a, b); });
    if (!it.note && !pl.length) rows.push(TXT(80, y + 98, 200, 32, 'ただ', { st: 'small', ta: 'left', uid: 'free' + i }));
    if (pl.length && !canPay(it.price)) bt.alpha = 0.55;
    if (PC) rows.slice(n0).forEach((o) => move(o, cx - 40));
    y += RH;
  });
  if (PC) { // 1段目：もどる・題　2段目：左に切りかえ、右に持ち物
    const L = edgeL(), pw = 460; ['yg8qtdu', '7yjrlhw'].forEach((u) => move(byU(out, u), L - 24, 18)); byU(out, '3qy0kkj').y = 26;
    Object.assign(byU(out, 'mx667dw'), { x: L, y: 198, w: 330 }); Object.assign(byU(out, '366bhar'), { x: L + 348, y: 198, w: 330 });
    ['utmh0rc', 'd2d3gr8', 'rfizjpd', '92xci70', 'qqiym5b', 'd9fx28u', 'k99w2m0'].forEach((u) => move(byU(out, u), edgeR() - pw - 24, -168)); byU(out, 'utmh0rc').w = pw;
  }
  out.push(...rows);
  if (st.shopTab === 'reward') { const [cx, cy] = cell(items.length); out.push(setOn(mk('ui2-btn3-blue', PC ? cx + (W - 420) / 2 : 180, PC ? cy + 40 : y + 20, { w: 420, h: 96, text: '＋ ごほうびを足す', st: 'btn', uid: 'addR' }), 'addReward')); y = PC ? cy + RH : y + 140; }
  const bottom = y + (PC ? 0 : 20); setScreens('ショップ', bottom);
  return [...woodBG(bottom), ...out];
}

/* ================= 重ねて出すもの（ふきだし・小窓） ================= */
let OV = [], BUB = [], bubT = 0, NOTE = [], noteT = 0;
// アプリからのお知らせ（ログイン・保存など）：画面のまんなかに出て、自分で消える。言葉は、ふつうのアプリと同じ「です・ます」。相棒には言わせない（島の出来事ではないので）
// ms = 0：つぎのお知らせか unnote() まで出したまま（「〜しています」の時）
function notice(text, ms = 2400) {
  clearTimeout(noteT); const L = text.split('\n'), w = Math.max(400, Math.min(700, Math.max(...L.map((l) => l.length)) * 35 + 120)), h = 110 + L.length * 48, was = NOTE.length;
  NOTE = [mk('ui-paper', 390 - w / 2, (VHT() - h) / 2 - 40, { w, h, text, st: 'body', ts: 32, tsDone: 1, fix: 1, uid: 'note' })];
  for (let i = ANIMS.length; i--;) if (ANIMS[i].uid === 'note') ANIMS.splice(i, 1); // 消えかけていたら、とめる
  if (!was) anim('note', { sc: [0.92, 1], alpha: [0, 1] }, 180);
  if (ms) noteT = setTimeout(unnote, ms); refresh();
}
function unnote() { clearTimeout(noteT); if (!NOTE.length) return; anim('note', { alpha: [1, 0] }, 240); noteT = setTimeout(() => { NOTE = []; refresh(); }, 250); }
function say(text, face = 'smile', ms = 2600) {
  if (E.S.name === 'ホーム') { homeLines = [L(text, face)]; homeI = 0; refresh(); return; }
  bubble(text, face, ms, VHT() - 230);
}
function bubble(text, face, ms, y) {
  BUB = [mk(FACE[face] || FACE.smile, 24, y - 10, { s: 0.62, fix: 1, uid: 'bubA' }), mk('ui-paper', 190, y, { w: 560, h: 170, text, st: 'body', ts: 30, fix: 1, uid: 'bubP', hand: 1 })];
  BUB.forEach((o) => anim(o.uid, { dy: [40, 0], alpha: [0, 1] }, 260));
  clearTimeout(bubT); bubT = setTimeout(() => { BUB.forEach((o) => anim(o.uid, { alpha: [1, 0] }, 300)); setTimeout(() => { BUB = []; refresh(); }, 320); }, ms);
  refresh();
}
function modal({ title, text, face, buttons, input, h }) {
  const H = h || 640, y0 = Math.round((VHT() - H) / 2) - 60;
  OV = [mk('ui-text', -4000, -400, { w: 8780, h: PH + 800, dim: 'rgba(24,16,12,.55)', fix: 1, uid: 'ovDim', on: 'noop' }), mk('ui-paper', 50, y0, { w: 680, h: H, fix: 1, uid: 'ovP', on: 'noop' })];
  if (title) OV.push(mk('ui-ribbon-yellow', 150, y0 - 50, { w: 480, h: 112, text: title, st: 'h2', fix: 1, uid: 'ovT' }));
  let y = y0 + (title ? 90 : 50);
  if (face) { OV.push(mk(FACE[face], 78, y - 20, { s: 0.55, fix: 1, uid: 'ovF' })); }
  if (text) { const TW = face ? 490 : 600; text = text.split('\n').map((l) => fold(l, Math.floor((TW - 24) / 32), 9)).join('\n'); /* 紙の幅に合わせて折り返す（字をつぶさない） */ const n = text.split('\n').length; OV.push(TXT(face ? 220 : 90, y, TW, Math.max(80, n * 44), text, { st: 'body', ts: 30, ta: face ? 'left' : undefined, fix: 1, uid: 'ovX' })); y += Math.max(face ? 120 : 80, n * 44) + 24; }
  if (input) { input.forEach((f, i) => { OV.push(TXT(90, y, 600, 40, f.label, { st: 'small', ts: 28, tsDone: 1, ta: 'left', pad: 0, fix: 1, uid: 'ovL' + i })); y += 46; if (f.kind === 'text') { OV.push(TXT(90, y, 600, 96, f.value ? fold(f.value, 13, 2) : f.ph || 'タップして書く', { st: 'h2', ts: 40, tsDone: 1, hand: 1, hl: 'rgba(214,160,72,.2)', tc: f.value ? '#4a3527' : '#a8957c', fix: 1, uid: 'ovI' + i, on: 'ovInput', arg: i })); y += 112; } /* 書くところは、紙にじかに手書き＋うすいマーカー（ほかの書く画面と同じ） */ if (f.kind === 'price') { RKEYS.forEach((k) => { OV.push(mk(RES[k].icon, 150, y + 4, { s: 0.9, fix: 1, uid: 'ovR' + k })); OV.push(TXT(220, y + 4, 80, 58, RES[k].name, { st: 'body', ta: 'left', fix: 1, uid: 'ovN' + k })); OV.push(mk('ui2-btn-blue', 330, y, { s: 1, text: '－', st: 'btn', ts: 36, pad: 0, fix: 1, uid: 'ovm' + k, on: 'ovPrice', arg: [k, -1] })); OV.push(TXT(400, y, 90, 64, String(f.value[k] || 0), { st: 'h2', ts: 40, fix: 1, uid: 'ovv' + k })); OV.push(mk('ui2-btn-blue', 496, y, { s: 1, text: '＋', st: 'btn', ts: 36, pad: 0, fix: 1, uid: 'ovp' + k, on: 'ovPrice', arg: [k, 1] })); y += 78; }); y += 10; } }); }
  const two = wide() && (buttons || []).filter((b) => b.wide).length >= 6; // 広い画面：ボタンが多い窓（設定など）は2列に
  if (two) { Object.assign(OV[1], { x: -190, w: 1160 }); buttons.forEach((b, i) => { const last = i === buttons.length - 1 && i % 2 === 0; if (i % 2 === 0) y += i ? 96 : 10; OV.push(mk(b.sel ? 'ui2-btn3-yellow' : b.red ? 'ui2-btn3-red' : 'ui2-btn3-blue', last ? 140 : i % 2 ? 402 : -122, y, { w: 500, h: 80, text: b.text, st: b.sel ? 'body' : 'btn', fix: 1, uid: 'ovB' + i, on: 'ovBtn', arg: i })); }); }
  else (buttons || []).forEach((b, i) => { const w = b.wide ? 520 : 250, x = b.wide ? 130 : buttons.length === 1 ? 265 : i % 2 ? 400 : 130; if (b.wide || i % 2 === 0) y += i ? 96 : 10; OV.push(mk(b.sel ? 'ui2-btn3-yellow' : b.red ? 'ui2-btn3-red' : 'ui2-btn3-blue', x, y, { w, h: 80, text: b.text, st: b.sel ? 'body' : 'btn', fix: 1, uid: 'ovB' + i, on: 'ovBtn', arg: i })); });
  // 中身に合わせて紙の高さを決め、画面のまんなかに置く
  const bottom = Math.max(...OV.filter((o) => o.uid !== 'ovDim' && o.uid !== 'ovP').map((o) => o.y + (o.h || 64 * (o.s || 1)))), P = OV[1], ph = bottom - y0 + 56, dy = Math.round((VHT() - ph) / 2 - 40) - y0;
  P.h = ph; OV.forEach((o) => { if (o.uid !== 'ovDim') o.y += dy; });
  modal.cur = { buttons, input };
  OV.forEach((o) => { if (o.uid !== 'ovDim') anim(o.uid, { sc: [0.92, 1], alpha: [0, 1] }, 180); }); anim('ovDim', { alpha: [0, 1] }, 180);
  refresh();
}
function closeModal() { hideInput(); OV = []; modal.cur = null; cal = null; refresh(); }

/* ================= カレンダーから日にちをえらぶ ================= */
// 「いつやる？」「いつまでに？」：月のカレンダーをひらいて、日にちをタップ。今日より前はえらべない
let cal = null; // { obj, f, ym:'YYYY-MM' }
function calOpen(obj, f) { cal = { obj, f, ym: obj[f].slice(0, 7) }; calDraw(true); }
function calDraw(first) {
  const { obj, f, ym } = cal, [Y, M] = ym.split('-').map(Number), first1 = new Date(Y, M - 1, 1), days = new Date(Y, M, 0).getDate(), lead = first1.getDay(), rows = Math.ceil((lead + days) / 7);
  const CW = 85, CH = 84, X0 = 92, H = 436 + rows * CH, y0 = Math.max(60, Math.round((VHT() - H) / 2) - 40), minYm = st.today.slice(0, 7);
  OV = [mk('ui-text', -4000, -400, { w: 8780, h: PH + 800, dim: 'rgba(24,16,12,.55)', fix: 1, uid: 'ovDim', on: 'noop' }), mk('ui-paper', 50, y0, { w: 680, h: H, fix: 1, uid: 'ovP', on: 'noop' })];
  OV.push(mk('ui-ribbon-yellow', 150, y0 - 50, { w: 480, h: 112, text: f === 'by' ? 'いつまでに？' : 'いつやる？', st: 'h2', fix: 1, uid: 'ovT' }));
  const hy = y0 + 92, canBack = ym > minYm;
  OV.push(setOn(mk('ui2-btn3-blue', 92, hy, { w: 110, h: 72, fix: 1, uid: 'calP', alpha: canBack ? 1 : 0.35 }), canBack ? 'calMon' : 'noop', -1), setOn(mk('ui-icon08', 123, hy + 8, { s: 0.75, fix: 1, uid: 'calPi', alpha: canBack ? 1 : 0.35 }), canBack ? 'calMon' : 'noop', -1));
  OV.push(TXT(200, hy, 380, 72, `${Y}年${M}月`, { st: 'h2', ts: 40, tsDone: 1, fix: 1, uid: 'calM' }));
  OV.push(setOn(mk('ui2-btn3-blue', 578, hy, { w: 110, h: 72, fix: 1, uid: 'calN' }), 'calMon', 1), setOn(mk('ui-icon07', 609, hy + 8, { s: 0.75, fix: 1, uid: 'calNi' }), 'calMon', 1));
  const wy = hy + 92;
  [...WD].forEach((w, i) => OV.push(TXT(X0 + i * CW, wy, CW, 44, w, { st: 'small', ts: 28, tsDone: 1, tc: i === 0 ? '#b83a2e' : i === 6 ? '#3a6a9e' : '#7a6450', fix: 1, uid: 'calW' + i })));
  const gy = wy + 54;
  for (let d = 1; d <= days; d++) {
    const i = lead + d - 1, x = X0 + (i % 7) * CW, y = gy + Math.floor(i / 7) * CH, k = `${Y}-${p2(M)}-${p2(d)}`, past = k < st.today, sel = k === obj[f], today = k === st.today;
    if (sel) OV.push(mk('ui2-btn3-yellow', x + 2, y + 6, { w: CW - 4, h: CH - 12, fix: 1, uid: 'calS' }));
    if (today) OV.push(TXT(x, y + CH - 30, CW, 26, '今日', { st: 'small', ts: 24, tsDone: 1, pad: 0, tc: sel ? '#4a3527' : '#b83a2e', fix: 1, uid: 'calTd' }));
    OV.push(setOn(TXT(x, y - (today ? 8 : 0), CW, CH, String(d), { st: 'body', ts: 34, tsDone: 1, pad: 0, tc: past ? '#c9b89a' : sel ? '#4a3527' : (i % 7) === 0 ? '#b83a2e' : (i % 7) === 6 ? '#3a6a9e' : '#4a3527', fix: 1, uid: 'calD' + d }), past ? 'noop' : 'calDay', k));
  }
  const by = gy + rows * CH + 20;
  OV.push(TXT(82, by, 616, 40, `いまは ${mdw(obj[f])}${f === 'by' ? 'まで' : ''}`, { st: 'small', ts: 26, tsDone: 1, tc: '#7a6450', fix: 1, uid: 'calNow' }));
  OV.push(setOn(mk('ui2-btn3-blue', 265, by + 50, { w: 250, h: 76, text: 'やめる', st: 'btn', fix: 1, uid: 'calX' }), 'calClose'));
  if (first) { OV.forEach((o) => { if (o.uid !== 'ovDim') anim(o.uid, { sc: [0.92, 1], alpha: [0, 1] }, 180); }); anim('ovDim', { alpha: [0, 1] }, 180); }
  refresh();
}

/* ================= 文字を入れる（画面の上に本物の入力欄を重ねる） ================= */
const inp = () => document.getElementById('appInput');
let inlineEdit = null, placeIn = null; // inlineEdit：いま書いている欄（その欄の紙の字を消して、入力欄の字だけ見せる）
// 入力欄を、紙の上の欄にぴったり重ねる。スマホでキーボードが出て画面が動いても、置きなおす
function placeAt(el, boxObj, c) { const put = () => { const r0 = E.cv.getBoundingClientRect(), z = r0.width / E.cv.width, r = { left: r0.left + E.ox * z, top: r0.top }, sy = boxObj.fix ? 0 : E.scroll; // 左右にのばした分（E.ox）もずらす
  Object.assign(el.style, { left: r.left + window.scrollX + c.x * z + 'px', top: r.top + window.scrollY + (c.y - sy) * z + 'px', width: c.w * z + 'px', height: c.h * z + 'px', fontSize: c.fs * z + 'px', lineHeight: c.lh ? c.lh * z + 'px' : '' }); };
  put(); placeIn = put; }
addEventListener('resize', () => placeIn && placeIn()); if (window.visualViewport) { visualViewport.addEventListener('resize', () => placeIn && placeIn()); visualViewport.addEventListener('scroll', () => placeIn && placeIn()); }
// plain：枠も背景もなし。紙の字と同じ大きさ・位置で、空欄にそのまま書いている見た目
function showInput(boxObj, value, onDone, plain = null) {
  const el = inp(); el.classList.toggle('plain', !!plain);
  if (plain) { const pad = plain.pad ?? 32, c = { x: boxObj.x + pad, y: boxObj.y, w: boxObj.w - pad * 2, h: boxObj.h, fs: plain.ts || 34 }; placeAt(el, boxObj, c);
    el.oninput = plain.fit ? () => { c.fs = Math.min(plain.ts, Math.floor(c.w / Math.max(1, [...el.value].length + 1))); placeIn(); } : null; /* 長い題名は、はみ出さないよう字を小さく */ el.style.textAlign = plain.ta === 'center' ? 'center' : 'left'; inlineEdit = plain.uid || null; refresh(); }
  else { el.oninput = null; placeAt(el, boxObj, { x: boxObj.x + 14, y: boxObj.y + 10, w: boxObj.w - 28, h: boxObj.h - 20, fs: 30 }); el.style.textAlign = 'left'; }
  el.value = value || ''; el.hidden = false; if (el.oninput) el.oninput(); el.focus();
  const done = () => { if (el.hidden) return; const v = el.value.trim(); el.hidden = true; placeIn = null; inlineEdit = null; el.onkeydown = el.onblur = el.oninput = null; onDone(v); };
  el.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(); } };
  el.onblur = done;
}
// 小窓の書く欄：紙の字を消して、同じ位置・同じ字で書く。書き終わったら紙にもどす
function ovEdit(i, o, value, set, ph = 'タップして書く') {
  showInput(o, value, (val) => { set(val); const t = OV.find((x) => x.uid === 'ovI' + i); if (t) { t.text = val ? fold(val, 13, 2) : ph; t.tc = val ? '#4a3527' : '#a8957c'; } refresh(); }, { pad: 0, ts: 40, ta: 'center', uid: 'ovI' + i, fit: true });
  o.text = ''; refresh();
}
function hideInput() { const el = inp(); if (el && !el.hidden) el.blur(); const m = document.getElementById('appMemo'); if (m && !m.hidden) m.blur(); }
// メモ：何行でも書ける。ほかの所をさわると閉じて保存
function showMemo(boxObj, value, onDone, max = 300, plain = false) {
  const el = document.getElementById('appMemo'); el.maxLength = max; el.classList.toggle('plain', plain); 
  placeAt(el, boxObj, plain ? { x: boxObj.x, y: boxObj.y, w: boxObj.w, h: boxObj.h, fs: NOTE_FS, lh: NOTE_LH } : { x: boxObj.x + 10, y: boxObj.y + 8, w: boxObj.w - 20, h: Math.max(boxObj.h - 16, 220), fs: 28 }); if (!plain) el.style.lineHeight = 1.4;
  el.value = value || ''; el.hidden = false; el.focus();
  el.onblur = () => { if (el.hidden) return; const v = el.value.replace(/\s+$/, ''); el.hidden = true; placeIn = null; el.onblur = null; onDone(v); };
}
const memoLines = (t, n) => fold(t, n, 10, true).split('\n');

/* ================= 動き（小さく・おだやかに） ================= */
const ANIMS = [];
const ease = (t) => 1 - Math.pow(1 - t, 3);
const inOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2), fall = (t) => t * t;
function anim(uid, props, dur, delay = 0, how = ease) { const a = { uid, props, dur, how, t0: performance.now() + delay }; ANIMS.push(a); return a; }
const pulse = (uid) => anim(uid, { sc: [1.06, 1] }, 220); // 変わったところを、そっと知らせる
function stepAnims(now) {
  const map = new Map(E.S.objs.map((o) => [o.uid, o]));
  for (let i = ANIMS.length - 1; i >= 0; i--) {
    const a = ANIMS[i], o = map.get(a.uid), t = Math.max(0, Math.min(1, (now - a.t0) / a.dur)), k = a.how(t);
    if (o) for (const [p, [f, to]] of Object.entries(a.props)) o[p] = f + (to - f) * k;
    if (t >= 1) ANIMS.splice(i, 1);
  }
}
function applyAnims(now) { stepAnims(now); stepFx(now); requestAnimationFrame(applyAnims); }

/* ================= 画面を作りなおす ================= */
const BUILD = { 'ホーム': buildHome, '掲示板': buildBoard, 'クエストの紙': buildPaper, 'クエストクリア': buildClear, 'クエストを書く': buildWrite, '冒険日誌': buildJournal, 'ショップ': buildShop, 'メモ帳': buildNotes };
/* ================= 文字の大きさのものさし =================
   スマホ幅（390px）で 1px ＝ 2。すべての字を下の段に合わせる（見た目の大きさ）。
   11px 補足（凡例など）／12px 小さめ（表の名前・日付）／14px 本文・ボタン／16px 強め／18px 小見出し／22px 見出し／24px 大見出し。
   10px より小さくしない。24px より大きいのは★やタイトルなど、目立たせたい所だけ。
   うめぼし（手書き）の字は、同じ大きさでもふつうの字より1割ほど小さく見えるので、1段ずつ大きくして見た目をそろえる */
const TYPE = [22, 24, 28, 32, 36, 44, 48], TYPE_UME = [24, 26, 32, 36, 40, 48, 54], STY = Object.fromEntries((TPL.app.styles || []).map((x) => [x.sid, x])), FONT0 = TPL.app.font;
function fsz(t, font) { if (ALLFONT) font = ALLFONT; if (t > 50) return t; const i = t <= 22 ? 0 : t <= 26 ? 1 : t <= 30 ? 2 : t <= 33 ? 3 : t <= 38 ? 4 : t <= 46 ? 5 : 6; return (font === 'umeboshi' ? TYPE_UME : TYPE)[i]; }
/* 字の役わけ：
   手書き（うめぼし）… 冒険の中で「だれかが書いた・話した」言葉。クエストの題名、相棒やゴブリンのセリフ、日記、メモ帳の中身（o.hand）
   UIの字 … アプリを使うための字。ボタン・タブ・項目名・数字・日付・表・説明 */
const ALLFONT = (() => { try { const f = new URLSearchParams(location.search).get('af'); return f === 'umeboshi' ? '' : f || 'Kaisei Decol'; } catch (e) { return 'Kaisei Decol'; } })(); // 全部の文字をそろえる書体（昔の本っぽい）
let UIFONT = (() => { try { return new URLSearchParams(location.search).get('uf') || localStorage.getItem('todo.uifont') || 'umeboshi'; } catch (e) { return 'umeboshi'; } })();
const HAND = (o) => { o.hand = 1; return o; };
function typeScale(o) { if (!o.text || o.text === ' ' || o.tsDone) return; const S = STY[o.st];
  if (!o.hand && UIFONT !== 'umeboshi' && !/[★☆━◆]/.test(o.text) && (o.font || (S && S.font) || FONT0) === 'umeboshi') o.font = UIFONT; o.ts = fsz(o.ts || (S && S.ts.phone) || 32, o.font || (S && S.font) || FONT0); o.tsDone = 1; }
// 矢印：「次・前」は緑の1種類（左向きは反転）。「もどる」だけは赤い曲がった矢印（BACK）
// 四角いボタンにのった矢印・×は、ボタンの面のまんなかに。横長の「島にもどる」は、左に矢印・残りのまんなかに字（どちらも枠の内側）
const ART_C = { 'ui-icon07': [32.5, 33.5], 'ui-icon08': [31, 33], 'ui-icon09': [31.5, 32.5] }; // 絵の、見えている部分のまんなか（64四方の中で）
const BACK = new Set(['229wk6w', 'i3snj37', '7yjrlhw', '163fklz']); // 日誌・紙・メモ・ショップ・掲示板の「もどる」
function arrowFix(objs) {
  const btns = objs.filter((o) => /^ui2-btn/.test(o.id) && !o.hide);
  objs.slice().forEach((o) => {
    if (o.id === 'ui-icon08' && !BACK.has(o.uid)) { o.id = 'ui-icon07'; o.flip = !o.flip; }
    if (!ART_C[o.id] || o.hide) return;
    const s = o.s || 1, [ax, ay] = ART_C[o.id], cx = o.x + 32 * s, cy = o.y + 32 * s;
    const B = btns.find((b) => { const d = E.box(b); return cx > d.x && cx < d.x + d.w && cy > d.y && cy < d.y + d.h; });
    if (!B) return; const d = E.box(B);
    if (d.w < d.h * 1.8) { if (BACK.has(o.uid)) { const k = (d.h * 0.44) / 50; o.s = k; return Object.assign(o, { x: Math.round(d.x + d.w / 2 - ax * k), y: Math.round(d.y + d.h * 0.42 - ay * k) }); } // もどるの矢印は、枠の内側に収まる大きさに
      o.x = Math.round(d.x + d.w / 2 - (o.flip ? 64 - ax : ax) * s); o.y = Math.round(d.y + d.h * 0.42 - ay * s); return; } // ボタンの下のふちの厚みぶん、少し上
    if (!BACK.has(o.uid)) return;
    const k = (d.h * 0.46) / 50, L = d.x + 26, R = L + 54 * k + 10; // 矢印の絵は高さ50。ボタンの高さの半分に
    Object.assign(o, { s: k, x: Math.round(L - 4 * k), y: Math.round(d.y + d.h * 0.42 - ay * k) });
    const t = String(B.text || '').trim(); if (!t) return;
    B.text = ''; objs.splice(objs.indexOf(B) + 1, 0, TXT(R, d.y, d.x + d.w - 20 - R, Math.round(d.h * 0.84), t, { st: B.st, ts: B.ts, tsDone: 1, font: B.font, tc: B.tc, pad: 0, uid: B.uid + 'L', on: B.on, arg: B.arg }));
  });
}
function refresh() {
  const n = E.S.name, objs = (BUILD[n] ? buildAs(FX && FX.show, BUILD[n]) : from(n)).concat(BUB, OV, NOTE);
  if (FLOAT.includes(n) && shot) objs.unshift(mk('ui-text', -4000, -400, { w: 8780, h: 9000, uid: 'outTap', on: pe && n === 'クエストの紙' ? 'noop' : 'closeFloat' })); // 外側を押したら、もとの画面へ（編集中は、書きかけが消えないように閉じない）
  else if (WOOD_PAGES[n]) { const P = E.PAGES.find((p) => p.name === n), H = ((P.screens && P.screens.phone) || 1) * PH; objs.unshift(...woodBG(H, WOOD_PAGES[n])); } // ただのこげ茶の背景をやめて、木の板のマス
  objs.forEach(typeScale);
  objs.forEach((o) => { if (o.text && /[★☆━◆]/.test(o.text)) { o.font = 'umeboshi'; if (o.st === 'h1') delete o.st; } }); // 星・区切りの形はどこでも同じ
  // 動きの途中の値を引きつぐ
  const old = new Map(E.S.objs.map((o) => [o.uid, o]));
  ANIMS.forEach((a) => { const o = objs.find((x) => x.uid === a.uid), p = old.get(a.uid); if (o && p) Object.keys(a.props).forEach((k) => (o[k] = p[k])); });
  arrowFix(objs); if (FX && FX.mark) FX.mark(objs);
  lastVh = VHT(); lastW = E.cv.width;
  E.S.objs = objs; E.fixPage(E.S); E.scroll = E.scroll; stepAnims(performance.now()); // 出てくる物は、最初の1こまから動きのはじめの形で（一瞬ぜんぶ見えてから消えるチカチカを防ぐ）
  save();
}
function buildAs(old, build) { if (!old) return build(); const now = st; st = old; try { return build(); } finally { st = now; } }

/* ================= クリアの動き =================
   中身（記録・保存）は押した瞬間に済ませて、ここは見た目だけ。
   紙を閉じる → 一拍おく → 1つだけ変わる（ホーム：横線を引く／掲示板：紙が外れて消え、残りがすき間をつめる）。長くても1秒 */
let hush = 0; // この時刻までは、相棒の「!」を出さない（クリアの線を引いている間に目を取られないように）
let FX = null; // { t0, steps: [[ms, すること]], G: { まとまりの名前: { dx, dy, alpha } }, tick, mark, show（並べるのに使う、クリアする前の記録）, veil }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const span = (t, a, len, f, to, how = ease) => f + (to - f) * how(Math.max(0, Math.min(1, (t - a) / len)));
function stepFx(now) { const fx = FX; if (!fx) return; const t = now - fx.t0; while (FX === fx && fx.steps.length && t >= fx.steps[0][0]) fx.steps.shift()[1](); if (FX === fx && fx.tick) fx.tick(t); }
function endFx() { const fx = FX; if (!fx) return; while (FX === fx && fx.steps.length) fx.steps.shift()[1](); FX = null; hush = 0; refresh(); } // とちゅうで別の所を押した：すぐ終わりの形に
const tagOf = (o) => (/-/.test(o.uid) && o.on === 'card' ? o.arg : null);
// 掲示板の紙を、1枚ずつのまとまりにする（パソコンの「毎週」は、受注中と予定の両方に同じ紙が出るので、何枚目かも見る）
function cardsOf(objs) { const m = new Map(), seen = {}; let k = ''; objs.forEach((o) => { const id = tagOf(o); if (!id) return; if (o.uid === '16ouz6a-' + id) { seen[id] = (seen[id] || 0) + 1; k = id + '#' + seen[id]; m.set(k, { id, x: o.x, y: o.y, list: [] }); } if (m.has(k)) m.get(k).list.push(o); }); return m; }
function clearFx(id, last) {
  const slow = !calm(), back = (shotOf && shotOf.name) || (fromHome ? 'ホーム' : '掲示板'), D = shot ? (slow ? 160 : 120) : -16, V = shot ? D : slow ? 220 : 120 /* スマホは、紙だけを先に消すと何もない板がはさまってチカッとするので、もどり先へ直接とけるように */, fx = { t0: performance.now(), steps: [], G: { sheet: { alpha: 1 } }, show: null, veil: null };
  const shot0 = shot, O = shot ? 0 : -120, bg = (o) => /^wbg/.test(o.uid) || o.uid === 'outTap';
  fx.mark = (objs) => objs.forEach((o) => { if (!bg(o)) o.g = 'sheet'; }); fx.tick = shot ? (t) => (fx.G.sheet.alpha = span(t, 0, D - 16, 1, 0, inOut)) : null;
  const open = () => { // 紙が消えた画面を写しとり、もどった画面の上で薄くしていく
    const c = document.createElement('canvas'); c.width = E.cv.width; c.height = E.cv.height; c.getContext('2d').drawImage(E.cv, 0, 0); fx.G = {}; fx.mark = null; if (!slow) fx.show = null;
    fx.veil = { img: c, a: 1 }; fx.tick = (t) => { fx.veil && (fx.veil.a = span(t, D + 16, V, 1, 0, shot0 ? ease : inOut)); }; closeFloat(); };
  const done = () => { FX = null; refresh(); say(last, 'smile', 2400); };
  fx.steps.push([D + 16, open], [D + 16 + V, () => (fx.veil = null)]);
  if (!slow) fx.steps.push([D + V + 20, done]);
  else if (back === 'ホーム') fx.steps.push([330 + O, () => { if (!E.S.objs.some((o) => /^hqR/.test(o.uid) && o.arg === id)) done(); }], [440 + O, () => { FX = null; refresh(); strikeRow(id); setTimeout(() => { if (E.S.name === 'ホーム' && !OV.length && !homeOpen) say(last, 'smile', 2400); }, 600); }]);
  else {
    let gone = [], hs = null;
    const setGone = (objs) => { gone = objs.filter((o) => tagOf(o) === id); gone.forEach((o) => (o.g = 'gone')); };
    fx.steps.push([440 + O, () => { setGone(E.S.objs); fx.mark = setGone; fx.G = { gone: { dy: 0, alpha: 1 } };
      fx.tick = (t) => { gone.forEach((o) => { if (/^(cxcncih|ay0gwy1)-/.test(o.uid)) o.alpha = span(t, 440 + O, 80, 1, 0); }); fx.G.gone.dy = span(t, 500 + O, 220, 0, 24, fall); fx.G.gone.alpha = span(t, 580 + O, 150, 1, 0, fall); }; }],
    [740 + O, () => { // 紙がなくなった形に並べなおして、残りの紙を前の場所から動かす
      const was = cardsOf(E.S.objs), had = new Set(E.S.objs.map((o) => o.uid + o.id + (o.text || ''))), page = E.PAGES.find((p) => p.name === '掲示板'), scr = page.screens; hs = new Map(E.S.objs.filter((o) => /^lajova2/.test(o.uid)).map((o) => [o.uid, o.h])); was.forEach((c, k) => c.id === id && was.delete(k));
      fx.show = null; const G = (fx.G = {}), y0 = E.scroll; let moves = [], end = 0; // end：紙が減ったあとに、いちばん下までスクロールした位置
      fx.mark = (objs) => { objs.forEach((o) => { if (hs.has(o.uid)) o.h = Math.max(o.h, hs.get(o.uid)); }); end = Math.max(0, ((page.screens && page.screens.phone) || 1) * PH - VHT()); page.screens = scr; // 板の高さは、動き終わってから変える
        moves = []; const under = [], now = cardsOf(objs), at = (c) => c.x + ',' + c.y, from = new Set(), to = new Set(), hop = [];
        now.forEach((c, k) => { const w = was.get(k); if (!w || at(w) === at(c)) return; const g = 'c' + k; c.list.forEach((o) => (o.g = g)); if (w.x !== c.x && w.y !== c.y) return hop.push([c, w, g]); from.add(at(w)); to.add(at(c)); moves.push({ g, line: 1, dx: w.x - c.x, dy: w.y - c.y }); G[g] = { dx: w.x - c.x, dy: w.y - c.y }; });
        // 段をまたぐ紙は、ななめに飛ばさない。すべる紙の下に、前の場所と新しい場所の両方へ置く（前のは隠れ、新しいのは現れる）。上をすべる紙がない所だけ、薄くして入れかえる
        hop.forEach(([c, w, g]) => { const hid = to.has(at(w)), shown = from.has(at(c)); G['old' + g] = { alpha: 1 }; G[g] = { alpha: shown ? 1 : 0 }; moves.push({ g, hid, shown }); under.push(...w.list.map((o) => ({ ...o, uid: 'gh-' + o.uid, g: 'old' + g, on: 'noop' })), ...c.list); });
        objs.forEach((o) => { if (!o.g && !tagOf(o) && !had.has(o.uid + o.id + (o.text || ''))) { o.g = 'new'; G.new = G.new || { alpha: 0 }; } });
        if (under.length) { const set = new Set(under), i = objs.findIndex((o) => tagOf(o)), rest = objs.filter((o) => !set.has(o)); rest.splice(i, 0, ...under); objs.splice(0, objs.length, ...rest); } };
      fx.tick = (t) => { if (y0 > end) E.scroll = Math.round(span(t, 740 + O, 240, y0, end, inOut)); moves.forEach((m) => { if (m.line) { G[m.g].dx = span(t, 740 + O, 240, m.dx, 0, inOut); G[m.g].dy = span(t, 740 + O, 240, m.dy, 0, inOut); } else { if (!m.hid) G['old' + m.g].alpha = span(t, 740 + O, 120, 1, 0); if (!m.shown) G[m.g].alpha = span(t, 860 + O, 120, 0, 1); } }); if (G.new) G.new.alpha = span(t, 740 + O, 200, 0, 1); };
      refresh(); }], [990 + O, done]);
  }
  return fx;
}
// ホームのリスト：✓ → 横線を左から右へ → 行がうすくなる
function strikeRow(id) {
  const row = E.S.objs.find((o) => /^hqR/.test(o.uid) && o.arg === id) || null, i = row ? row.uid.slice(3) : hqOrd && hqOrd.ids.filter((k) => hqRows().some((x) => x.id === k)).indexOf(id); if (calm() || i == null || i < 0) return;
  anim('hqC' + i, { alpha: [0, 1] }, 100); anim('hqN' + i, { strike: [0, 1] }, 260, 60, inOut); ['hqN', 'hqD'].forEach((u) => anim(u + i, { alpha: [1, 0.45] }, 180, 340)); stepAnims(performance.now());
}
// 字の読みこみ待ち：開いた直後に「ちがう字 → いつもの字」と切りかわって見えないよう、
// 使う字をぜんぶ先に読みこんでから画面を出す（最長2.5秒。こえたらそのまま出す）
function fontGate() {
  const cv = document.getElementById('cv'), sp = document.getElementById('splash');
  const bye = () => { if (!sp) return; sp.style.opacity = '0'; setTimeout(() => sp.remove(), 700); }; // 起動画面は、島が出るのと同時にふわっと消す
  if (!cv || !document.fonts) return bye();
  cv.style.opacity = '0';
  const show = () => { cv.style.transition = 'opacity .6s ease-out'; cv.style.opacity = '1'; bye(); };
  const chars = (t) => [...new Set(t)].filter((c) => c > ' ').join('');
  const pageTxt = TPL.pages.flatMap((P) => P.objs.map((o) => o.text || '')).join('') + '0123456789０１２３４５６７８９日目月火水木金土（）／・ー！？…';
  const load = (txt) => Promise.all([['800', 'M PLUS Rounded 1c'], ['400', 'umeboshi'], ['700', 'Kaisei Decol']].map(([w, f]) => document.fonts.load(`${w} 32px "${f}"`, txt).catch(() => {})));
  const first = fetch('app.js').then((r) => r.text()).then((src) => chars(pageTxt + src)).catch(() => chars(pageTxt)).then(load);
  const least = new Promise((r) => setTimeout(r, Math.max(0, 1600 - performance.now()))); // 起動画面は1.6秒ほど見せる（一瞬で消えると、チカッとして落ち着かない）
  Promise.all([Promise.race([first, new Promise((r) => setTimeout(r, 2500))]), least]).then(() => requestAnimationFrame(show));
}
// 広い画面だけ：ページを移らず、前の画面の上に浮かべて見せるページ（スマホは、いつもの木の板のページ。後ろは、前の画面をぼかした1枚の絵）
const FLOAT = ['クエストの紙', '冒険日誌'];
let shot = null, shotOf = null; // shot：ぼかした絵　shotOf：もどる先 { name, scroll }
function blurShot() {
  const c = E.cv, W = Math.max(1, Math.round(c.width / 8)), H = Math.max(1, Math.round(c.height / 8)), cv = (w, h, f) => { const x = document.createElement('canvas'); x.width = w; x.height = h; const g = x.getContext('2d'); g.imageSmoothingEnabled = true; f(g); return x; };
  let a = c; for (const k of [2, 4, 8]) { const p = a; a = cv(Math.round(c.width / k), Math.round(c.height / k), (g) => g.drawImage(p, 0, 0, g.canvas.width, g.canvas.height)); } // 半分ずつ小さく
  for (let i = 0; i < 2; i++) { const p = a; a = cv(W, H, (g) => { let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { g.globalAlpha = 1 / ++n; g.drawImage(p, 0, 0, p.width, p.height, x, y, W, H); } }); } // まわりとまぜる（ctx.filter は古い Safari で使えない）
  return cv(W * 4, H * 4, (g) => { g.drawImage(a, 0, 0, W * 4, H * 4); g.fillStyle = 'rgba(20,14,12,.5)'; g.fillRect(0, 0, W * 4, H * 4); });
}
function go(name, opts = {}) {
  const from = E.S && E.S.name, open = FLOAT.includes(name) && from !== name;
  if (open) { shot = null; shotOf = ['ホーム', '掲示板'].includes(from) ? { name: from, scroll: E.scroll } : null; if (wide() && shotOf) try { shot = blurShot(); } catch (e) { shot = null; } } else if (!FLOAT.includes(name)) shot = null;
  goPage(name, opts);
  if (open && shot && name === '冒険日誌') { const y = E.scroll + VHT() / 2; E.S.objs.forEach((o) => { if (o.uid !== 'outTap') { o.zx = 390; o.zy = y; anim(o.uid, { zs: [0.94, 1] }, 180); } }); }
}
function closeFloat() { const b = shotOf; if (b) go(b.name, { scroll: b.scroll }); else go(fromHome ? 'ホーム' : '掲示板'); }
function goPage(name, opts = {}) { hideInput(); OV = []; BUB = []; clearTimeout(bubT); hqOrd = null; E.go(name); refresh(); if (opts.scroll) E.scroll = opts.scroll; } 

/* ================= 押したとき ================= */
function topOn(under) { for (let i = under.length - 1; i >= 0; i--) if (under[i].on) return under[i]; return null; }
// 押せる範囲：見た目より広く。小さいボタンでも、まわり 44px 四方（＝88）までは指が届いたことにする（Apple の基準）
const HIT = 88;
function hitOn(under, p) {
  const o = topOn(under); if (o && o.on !== 'noop') return o; if (!p) return o;
  let best = null, bd = 1e9;
  for (const x of E.S.objs) { if (x.hide || !x.on || x.on === 'noop' || x.uid === 'outTap' || (OV.length && !OV.includes(x) && !x.fix)) continue; const b = E.box(x); if (!b) continue;
    const py = x.fix ? p.y - E.scroll : p.y, gx = Math.max(0, (HIT - b.w) / 2), gy = Math.max(0, (HIT - b.h) / 2);
    const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w)), dy = Math.max(b.y - py, 0, py - (b.y + b.h)); if (dx > gx || dy > gy) continue;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = x; } }
  return best || o; }
// 相棒をタップ：窓をひらく／つぎのことば。窓をタップ：つぎ、最後まで読んだら閉じる
function talkStep() { if (homeI < homeLines.length - 1) { homeI++; keepOpen(); } else closeTalk(); refresh(); }
function talk(_, o) {
  if (homeOpen) return talkStep();
  const fromPawn = o && (o.id === 'u-pawn-blue' || /^newsBang/.test(o.uid || ''));
  if (!fromPawn) return;
  const now = Date.now(); tapCount = tapCount.filter((t) => now - t < 4000); tapCount.push(now);
  if (fromPawn && tapCount.length >= 6) { tapCount = []; openTalk([L('さっきからつんつんしてる？\nくすぐったいよ。', 'shy')]); return refresh(); }
  const rp = E.RT.get((E.S.objs.find((x) => x.id === 'u-pawn-blue') || {}).uid); // しごとの物を置きに、家の中にいるとき
  if (rp && rp.state === 'inside' && !(st.cleared || []).length && !st.inbox.length) { openTalk([pick([L('（家の中から）\n「とってきた物、\nしまってるとこー」', 'smile'), L('（家の中から）\n「ちょっと休けい中～」', 'calm'), L('（家の中から、\nゴトゴト音がする）', 'calm')])]); return refresh(); }
  openTalk(nextLines(), 'pawn');
  refresh();
}
function houseTalk() { if (homeOpen) return talkStep(); openTalk(resting() ? [homeAwayLine()] : nextLines()); refresh(); } // おやすみの日／家の中で何かしている時間
function gobTalk() { if (homeOpen) return talkStep(); const v = visitNow(); if (v) openTalk(visitLines(v)); refresh(); }
function clearQuest() {
  const q = st.quests.find((x) => x.id === cur); if (!q || FX) return; // 消えるあいだの連打は1回だけ
  // おみやげだけ、相棒が小さく教える（クリアの画面もハンコも出さない。相棒の話は、つぎに島にもどったとき）
  const old = { ...st, quests: st.quests.map((x) => ({ ...x })), log: st.log.slice(), cleared: (st.cleared || []).slice(), undo: (st.undo || []).slice() };
  clr = { qid: q.id, title: q.title, genre: q.genre, star: q.star, chosen: false }; settle(clr, q.star); save(); // 書いたときの★のまま
  hush = performance.now() + (calm() ? 0 : 900); FX = clearFx(q.id, lootLine(clr) || 'おつかれさま。'); FX.show = old; FX.mark(E.S.objs);
}
const lootLine = (c) => (c.loot ? `${RES[c.loot.r].name}を${c.loot.n > 1 ? c.loot.n + 'こ' : ''}ひろったよ。` : '');
const REST_DONE = ['ボクも寝てた。', 'おかえり。', 'お茶、いれるとこ。'];
function feel(s) {
  if (!clr) return;
  if (clr.chosen) { // 選びなおし：★と言葉だけ変える（拾い物はそのまま）
    clr.base = s; clr.star = s; const lg = st.log.find((l) => l.id === clr.logId); if (lg) lg.star = s; const cq = (st.cleared || []).find((c) => c.title === clr.title); if (cq) cq.star = s; const [ln, f] = reaction(s); clr.line = ln; clr.face = f; return refresh();
  }
  settle(clr, s); save(); refresh();
}
// クリアの中身（紙からも、島のチェックリストからも同じ）。c：{ qid, title, genre }。元にもどす時のために、変える前の値を今日のあいだ st.undo に残す
function settle(c, s) {
  const q = st.quests.find((x) => x.id === c.qid), t = st.today;
  c.chosen = true; c.base = s; c.star = s;
  const u = { q: q && { ...q }, i: st.quests.indexOf(q), miss: st.miss, genre: st.lastGenre };
  // 拾い物：相棒の気分しだい（★ではあまり増えない）。3回つづけて空なら、次は必ず
  const mood = st.mood[t] || 'so'; c.mood = mood;
  let n = 0; if (st.miss >= 3 || Math.random() < MOODS[mood].p) { n = 1; if (mood === 'good' && Math.random() < 0.25) n++; if (s >= 6 && Math.random() < 0.3) n++; }
  st.miss = n ? 0 : st.miss + 1;
  const r = GENRES[c.genre].res; if (n) { st.res[r] += n; c.loot = { r, n }; } else c.loot = null;
  const rest = c.genre === 'rest'; c.bond = rest ? 2 : s; st.bond += c.bond;
  const lg = { id: rid(), date: t, at: Math.round(hourF() * 10) / 10, on: q && q.due === 'date' ? q.date : t, qid: c.qid, title: c.title, genre: c.genre, star: s, loot: c.loot, due: q ? q.due : '', rep: !!(q && q.repeat), ...(q && q.due === 'by' ? { by: q.by } : {}) }; st.log.push(lg); c.logId = u.id = lg.id; (st.cleared = st.cleared || []).push({ id: lg.id, title: c.title, genre: c.genre, star: s });
  if (!rest) st.starsUsed.push(s); st.lastGenre = c.genre;
  if (q) { if (q.repeat) { q.done = true; q.later = false; } else st.quests = st.quests.filter((x) => x !== q); }
  const [ln, f] = rest ? [pick(REST_DONE), 'calm'] : reaction(s, q); c.line = ln; c.face = f;
  if (q) (st.undo = st.undo || []).push(u);
}
const undoOf = (id) => (st.undo || []).find((u) => u.id === id);
// クリアを元にもどす。あとからほかのクエストをクリアしていても、これだけを抜いたのと同じ形にする
function undoClear(id) {
  const U = st.undo || [], k = U.findIndex((u) => u.id === id), lg = st.log.find((l) => l.id === id); if (k < 0 || !lg) return;
  const u = U[k], after = U.slice(k + 1), has = (x) => st.log.find((l) => l.id === x.id); U.splice(k, 1); if (!U.length) delete st.undo;
  st.log = st.log.filter((l) => l !== lg); if (st.cleared) st.cleared = st.cleared.filter((c) => c.id !== id);
  if (lg.loot) st.res[lg.loot.r] = Math.max(0, st.res[lg.loot.r] - lg.loot.n); // もう使っていたら、0まで
  st.bond = Math.max(0, st.bond - (lg.genre === 'rest' ? 2 : lg.star));
  if (lg.genre !== 'rest') { const i = st.starsUsed.lastIndexOf(lg.star); if (i >= 0) st.starsUsed.splice(i, 1); }
  let m = u.miss; after.forEach((e) => { e.miss = m; m = has(e) && has(e).loot ? 0 : m + 1; }); st.miss = m;
  if (after.length) after[0].genre = u.genre; else if (st.lastGenre === lg.genre) st.lastGenre = u.genre;
  const q = st.quests.find((x) => x.id === lg.qid);
  if (q) { q.done = u.q.done; q.later = u.q.later; ['done', 'later'].forEach((p) => q[p] === undefined && delete q[p]); }
  else { let i = u.i; after.forEach((e) => { if (e.q.repeat) return; if (e.i < i) i--; else e.i++; }); st.quests.splice(i, 0, { ...u.q }); }
  save();
}
function post() {
  if (!draft.title) { say('何をするか、まだ書いてない。', 'smile', 2200); return; }
  const isNew = !draft.edit, d = { ...draft }; delete d.edit; delete d.missSet; if (!['today', 'date', 'by'].includes(d.due)) delete d.miss;
  d.repeat = d.due === 'daily' || d.due === 'week';
  if (d.genre === 'rest') d.star = 0;
  let q; if (isNew) { q = { id: rid(), created: st.today, ...d }; st.quests.push(q); } else { q = st.quests.find((x) => x.id === d.id); Object.assign(q, d); }
  st.lastGenre = d.genre; if (d.star) st.starsUsed.push(d.star); st.tab = onToday(d) ? 'today' : 'week';
  draft = null; save(); go('掲示板');
  // 紙が貼られる動き
  const idx = boardList(st.tab).indexOf(q), card = E.S.objs.find((o) => o.arg === q.id && o.id === 'ui-paper'), y = card ? card.y : 424 + Math.floor(idx / 2) * 532; E.scroll = Math.max(0, y - 500);
  E.S.objs.filter((o) => o.arg === q.id).forEach((o) => anim(o.uid, { dy: [-120, 0], alpha: [0, 1], sc: [1.12, 1] }, 420));
}
function askJob() {
  modal({ title: 'ふだん', face: 'normal', text: 'ふだん、何してるの？', buttons: [{ text: '学生' }, { text: 'はたらいてる' }, { text: '家のこと' }, { text: 'ないしょ' }], h: 600 });
  modal.cur.done = (i) => { st.job = ['study', 'work', 'home', ''][i]; st.asked = true; save(); closeModal(); say(['学生か。\n島に学校はないなあ。', '仕事か。\nボクは木ひろい。', '家のことか。\nボクの家、いま散らかってる。', 'じゃあ、聞かない。'][i], 'smile'); };
}
function rewardEditor(r) {
  const v = r ? { name: r.name, price: { ...r.price } } : { name: '', price: { g: 3 } };
  const open = () => {
    modal({ title: r ? 'ごほうびの編集' : 'ごほうびを足す', input: [{ kind: 'text', label: 'ごほうび', value: v.name || '' }, { kind: 'price', label: 'ねだん', value: v.price }], buttons: r ? [{ text: '保存', yellow: true }, { text: '消す' }, { text: 'やめる', wide: true }] : [{ text: '足す', yellow: true }, { text: 'やめる' }], h: r ? 880 : 800 });
    modal.cur.input_v = v;
    modal.cur.text = (i, o) => ovEdit(i, o, v.name, (val) => (v.name = val));
    modal.cur.price = ([k, d]) => { v.price[k] = Math.max(0, Math.min(30, (v.price[k] || 0) + d)); const t = OV.find((x) => x.uid === 'ovv' + k); if (t) t.text = String(v.price[k]); refresh(); };
    modal.cur.done = (i) => {
      if (i === 0) { if (!v.name) return say('名前がまだだよ。', 'smile', 1800); if (!priceList(v.price).length) return say('ねだんがまだだよ。', 'smile', 1800);
        if (r) Object.assign(r, { name: v.name, price: v.price }); else st.rewards.push({ id: rid(), name: v.name, price: v.price }); save(); closeModal(); return; }
      if (r && i === 1) { st.rewards = st.rewards.filter((x) => x !== r); save(); closeModal(); return; }
      closeModal();
    };
  };
  open();
}
function placeDeco(id) {
  const P = tplOf('ホーム'), tiles = P.tiles, others = [...P.objs.filter((o) => !/^ui/.test(o.id)), ...st.deco];
  for (let tries = 0; tries < 400; tries++) {
    const x = 1110 + Math.random() * 640, y = 540 + Math.random() * 560, tx = Math.floor(x / 64), ty = Math.floor(y / 64);
    if (!tiles[ty] || tiles[ty][tx] !== 1 || !tiles[ty - 1] || tiles[ty - 1][tx] !== 1 || tiles[ty + 1]?.[tx] !== 1 || tiles[ty][tx - 1] !== 1 || tiles[ty][tx + 1] !== 1) continue;
    if (others.some((o) => Math.hypot(o.x - x, o.y - y) < (id.startsWith('b-') ? 100 : 56))) continue;
    return { uid: rid(), id, x: Math.round(x), y: Math.round(y) };
  }
  return null;
}
function unrest() { delete st.restDays[st.today]; closeTalk(); save(); refresh(); say('あ、やるの？\nじゃあボクも出る。', 'smile', 2400); }
// いつ？を切りかえる（書く画面と紙の上の編集で共通）
function setDue(d, k) {
  const pd = d.days; delete d.days; if (k !== 'date') delete d.date; if (k !== 'by') delete d.by;
  if (k === 'rep') k = d.due === 'week' ? 'weekly' : 'daily';
  if (!d.missSet) delete d.miss; // できなかったら：自分で選んでいなければ、いつ？に合わせる（しめきりはあずける、ほかは消える）
  if (k === 'today') { d.due = 'today'; d.repeat = false; }
  else if (k === 'date') { d.due = 'date'; d.repeat = false; d.date = d.date || addDays(st.today, 1); }
  else if (k === 'by') { d.due = 'by'; d.repeat = false; d.by = d.by || nextSat(); }
  else if (k === 'daily') { d.due = 'daily'; d.repeat = true; }
  else if (k === 'someday') { d.due = 'someday'; d.repeat = false; }
  else { d.due = 'week'; d.repeat = true; d.days = pd && pd.length ? pd : [todayWd()]; }
}
const ACT = {
  noop() {}, check: checkQuest,
  go(p) { if (p === 'クエストを書く') newDraft(); go(p); },
  talk, house: houseTalk, gob: gobTalk, music() { st.music = !st.music; save(); Music.set(st.music); refresh(); },
  settings() { openSettings(); },
  gold() { const r = pick(RKEYS), n = 2 + Math.floor(Math.random() * 2); st.res[r] += n; st.gold = addDays(st.today, 2 + Math.floor(Math.random() * 3)); save(); openTalk(resting() ? [L(`（光る石から、${RES[r].name}が${n}つ出てきた）`, 'calm')] : [L(`あ、光ってる石！\n${RES[r].name}が${n}つとれたよ。`, 'wow'), L('また何日かしたら、\n見つかるかも。', 'smile')]); refresh(); },
  tab(k) { st.tab = k; st.wkOff = 0; E.scroll = 0; refresh(); },
  wkMove(d) { st.wkOff = d ? (st.wkOff || 0) + d : 0; refresh(); },
  card(id) { if (!st.quests.some((x) => x.id === id)) return; fromHome = E.S.name === 'ホーム'; cur = id; pe = null; go('クエストの紙'); E.S.objs.filter((o) => o.zx != null).forEach((o) => anim(o.uid, { zs: [0.55, 1], alpha: [0.2, 1] }, 280)); },
  write() { newDraft(); go('クエストを書く'); },
  noteNew() { const n = { id: rid(), text: '', upd: st.today + ' ' + Date.now() }; notes().push(n); noteCur = n.id; refresh(); E.scroll = 0; ACT.noteEdit(); },
  noteOpen(id) { noteCur = id; E.scroll = 0; refresh(); },
  noteEdit() { const n = notes().find((x) => x.id === noteCur), P = E.S.objs.find((x) => x.uid === 'nPaper'); if (!n || !P) return;
    noteWriting = true; refresh();
    showMemo({ x: NOTE_X, y: NOTE_Y, w: NOTE_W, h: Math.min(P.h - 92, 1100) }, n.text, (v) => { noteWriting = false; if (v !== n.text) { n.text = v; n.upd = st.today + ' ' + Date.now(); save(); } refresh(); }, 3000, true); },
  noteClose() { hideInput(); st.notes = notes().filter((x) => x.text.trim()); save(); noteCur = null; E.scroll = 0; refresh(); },
  noteDel() { modal({ title: '消す？', text: '元にはもどせない。', buttons: [{ text: '消す', red: true }, { text: 'やめる' }], h: 460 }); modal.cur.done = (i) => { if (i === 0) { st.notes = notes().filter((x) => x.id !== noteCur); noteCur = null; save(); } closeModal(); }; },
  // おやすみは、掲示板の「今日は休む」ひとつから。印はどこでも相棒の寝顔
  locked() {
    modal({ title: 'おやすみ中', buttons: [{ text: 'おやすみをやめる', wide: true }, { text: '閉じる', wide: true }] });
    modal.cur.done = (i) => { closeModal(); if (i === 0) unrest(); };
  },
  rest() {
    const t = st.today, resting = !!st.restDays[t];
    const btns = resting ? [{ text: 'おやすみをやめる', wide: true }] : [{ text: '休む', yellow: true, wide: true }];
    btns.push({ text: resting ? '閉じる' : 'やめる', wide: true });
    const text = resting ? '' : '今日のクエストも休みになる。';
    modal({ title: resting ? 'おやすみ中' : '今日は休む？', text, buttons: btns });
    modal.cur.done = (i) => {
      const b = btns[i].text; closeModal();
      if (b === '休む') { st.restDays[t] = true; if (st.restGift !== t) { st.res.m += 1; st.restGift = t; } closeTalk(); save(); refresh(); say('じゃあ、ボクも家にいる。\n肉、1つ置いとくね。', 'calm', 3000); }
      else if (b === 'おやすみをやめる') unrest();
    };
  },
  clear: clearQuest,
  edit() { pe = deep(st.quests.find((x) => x.id === cur)); refresh(); E.S.objs.filter((o) => o.dash).forEach((o) => anim(o.uid, { alpha: [0, 1] }, 260)); }, // 直し方は、はじめての時だけ相棒がひとこと
  peStarN(n) { pe.star = n; refresh(); pulse('pst' + n); },
  peStar(_, o, p) { pe.star = Math.max(1, Math.min(8, Math.ceil(((p.x - o.x) / o.w) * 8))); refresh(); pulse('pst'); },
  peTitle() { const b = E.S.objs.find((x) => x.uid === 'pti'); showInput(b, pe.title, (v) => { if (v) pe.title = v; refresh(); pulse('pti'); }, { pad: 0, ts: b.ts, ta: 'center', uid: 'pti', fit: true }); },
  peDue() {
    const opts = [['今日中', 'today'], ['日にち', 'date'], ['～までに', 'by'], ['毎日', 'daily'], ['毎週', 'weekly'], ['いつか', 'someday']], now = opts.findIndex(([, k]) => k === (pe.due === 'week' ? 'weekly' : pe.due));
    modal({ title: 'いつ？', buttons: opts.map(([t], i) => ({ text: t, sel: i === now })), h: 620 });
    modal.cur.done = (i) => { setDue(pe, opts[i][1]); closeModal(); pulse('prb'); if (pe.due === 'date' || pe.due === 'by') setTimeout(() => ACT.peDate(), 50); else if (pe.due === 'week') setTimeout(() => ACT.peDays(), 50); };
  },
  peDate() { calOpen(pe, pe.due === 'date' ? 'date' : 'by'); },
  peGenre() {
    modal({ title: 'ジャンル', buttons: GKEYS.map((k) => ({ text: GENRES[k].name, sel: k === pe.genre })), h: 520 });
    modal.cur.done = (i) => { pe.genre = GKEYS[i]; if (pe.genre === 'rest') pe.star = 0; else if (!pe.star) pe.star = usualStar(); closeModal(); pulse('pst'); pulse('pav'); pulse('plo'); pulse('prb'); };
  },
  peDays() {
    const a = pe.days || (pe.days = []);
    modal({ title: '曜日', buttons: [...[...WD].map((w, i) => ({ text: w, sel: a.includes(i) })), { text: '閉じる', wide: true }], h: 640 });
    modal.cur.done = (i) => { if (i < 7) { const j = a.indexOf(i); if (j >= 0) { if (a.length > 1) a.splice(j, 1); } else a.push(i); ACT.peDays(); } else closeModal(); };
  },
  peSave() {
    if (!pe.title) { say('何をするか、まだ書いてない。', 'smile', 2200); return; }
    const q = st.quests.find((x) => x.id === pe.id); delete pe.missSet; if (!['today', 'date', 'by'].includes(pe.due)) { delete pe.miss; delete q.miss; } Object.assign(q, pe); st.lastGenre = pe.genre; pe = null; save(); refresh(); pulse('pp');
  },
  peMiss() {
    const now = missOf(pe) === 'keep' ? 1 : 0;
    modal({ title: 'できなかったら', buttons: [{ text: '消す', sel: now === 0 }, { text: 'かばんに残す', sel: now === 1 }], h: 540 });
    modal.cur.done = (i) => { pe.miss = i ? 'keep' : 'drop'; pe.missSet = 1; closeModal(); };
  },
  closeFloat() { closeFloat(); },
  peCancel() { pe = null; hideInput(); refresh(); },
  back() { const q = st.quests.find((x) => x.id === cur); if (q) { q.later = false; if (!q.repeat) setDue(q, 'today'); delete q.laterFrom; } st.tab = 'today'; save(); go('掲示板'); },
  del() { modal({ title: '消す？', text: '元にはもどせない。', buttons: [{ text: '消す', red: true }, { text: 'やめる' }], h: 500 }); modal.cur.done = (i) => { if (i === 0) { st.quests = st.quests.filter((x) => x.id !== cur); save(); OV = []; closeFloat(); } else closeModal(); }; },
  feel, fine(_, o, p) { if (!clr || !clr.chosen) return; const n = Math.max(1, Math.min(8, Math.ceil(((p.x - o.x) / o.w) * 8))); feel(n); },
  // 書く
  input(_, o) { showInput(o, draft.title, (v) => { draft.title = v; refresh(); }, { pad: 32, ts: o.ts, ta: 'center', fit: true, uid: 'titleBox' }); },
  memo(_, o) { showMemo(o, draft.memo, (v) => { draft.memo = v; refresh(); }); },
  peMemo(_, o) { showMemo(o, pe.memo, (v) => { pe.memo = v; refresh(); pulse('pmo'); }); },
  due(k) { setDue(draft, k); refresh(); },
  miss(k) { draft.miss = k; draft.missSet = 1; refresh(); },
  dstep(n) { const f = draft.due === 'date' ? 'date' : 'by', v = addDays(draft[f], n); if (v >= st.today) draft[f] = v; refresh(); },
  wday(i) { const a = draft.days || (draft.days = []); const j = a.indexOf(i); if (j >= 0) { if (a.length > 1) a.splice(j, 1); } else a.push(i); refresh(); }, // 1つ以上
  genre(k) { if (k === 'rest') draft.star = 0; else if (!draft.star) draft.star = usualStar(); draft.genre = k; refresh(); },
  star(s) { draft.star = s; refresh(); },
  calWrite() { calOpen(draft, draft.due === 'date' ? 'date' : 'by'); },
  calMon(n) { const [y, m] = cal.ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); cal.ym = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; calDraw(); },
  calDay(k) { cal.obj[cal.f] = k; const ed = cal.obj === pe; closeModal(); if (ed) pulse('prb'); },
  calClose() { closeModal(); },
  starPick(n) { draft.star = n; refresh(); pulse('sc' + n); },
  fineDraft(_, o, p) { draft.star = Math.max(1, Math.min(8, Math.ceil(((p.x - o.x) / o.w) * 8))); refresh(); },
  repeat() { draft.repeat = !draft.repeat; if (draft.repeat && draft.due === 'today') draft.due = 'daily'; if (!draft.repeat && draft.due === 'daily') draft.due = 'today'; refresh(); },
  post,
  // 日誌
  month(d) { const [y, m] = st.jm.split('-').map(Number), x = new Date(y, m - 1 + d, 1); st.jm = `${x.getFullYear()}-${p2(x.getMonth() + 1)}`; st.jsel = st.jm === st.today.slice(0, 7) ? st.today : `${st.jm}-01`; refresh(); },
  day(k) { st.jsel = k; refresh(); },
  week(wk) { openWeek(wk); },
  letter(ym) { st.monthSeen = ym === st.today.slice(0, 7) ? st.monthSeen : ym; save(); openLetter(ym); },
  // ショップ
  shopTab(k) { st.shopTab = k; E.scroll = 0; refresh(); },
  buyReward(id) { const r = st.rewards.find((x) => x.id === id); if (!r) return; if (!canPay(r.price)) return say('まだ足りないや。', 'calm', 2200); modal({ title: '買う？', text: r.name, buttons: [{ text: '買う', yellow: true }, { text: 'やめる' }], h: 520 }); modal.cur.done = (i) => { if (i === 0) { pay(r.price); st.bought.push({ date: st.today, name: r.name }); save(); closeModal(); say('はい、どうぞ。', 'shy'); } else closeModal(); }; },
  buyDeco(id) { const d = DECOS.find((x) => x.id === id); if (!canPay(d.price)) return say('まだ足りないや。', 'calm', 2200); const spot = placeDeco(id); if (!spot) return say('島、もう置く所がない。', 'worry'); pay(d.price); st.deco.push(spot); save(); refresh(); say(`${d.name}、島に置いとくね。`, 'smile'); },
  addReward() { rewardEditor(null); }, editReward(id) { rewardEditor(st.rewards.find((x) => x.id === id)); },
  // 小窓
  ovBtn(i) { const m = modal.cur; if (m && m.done) m.done(i); else closeModal(); },
  ovInput(i, o) { modal.cur && modal.cur.text && modal.cur.text(i, o); },
  ovPrice(a) { modal.cur && modal.cur.price && modal.cur.price(a); },
};
// 週のふりかえり：週が終わっていて、その週にアプリを使っていたら届く
function weekUsed(wk) { const e = addDays(wk, 7), in7 = (d) => d >= wk && d < e; return st.days.some(in7) || st.log.some((l) => in7(l.date)) || Object.keys(st.restDays).some(in7); }
const weekReady = (wk) => addDays(wk, 7) <= st.today && weekUsed(wk);
function openWeek(wk) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk, i)), logs = st.log.filter((l) => days.includes(l.date) && l.genre !== 'rest'), rests = days.filter((d) => st.restDays[d]).length;
  const s0 = parse(wk), s1 = parse(addDays(wk, 6)), range = `${s0.getMonth() + 1}/${s0.getDate()}～${s1.getMonth() + 1}/${s1.getDate()}`;
  const by = {}; logs.forEach((l) => (by[l.genre] = (by[l.genre] || 0) + l.star));
  const best = logs.slice().sort((a, b) => b.star - a.star)[0];
  let text;
  const mine = pickBy(wk, ['こっちは、パンを2回こがした。', 'こっちは、マフラーが\n指3本ぶんのびた。', 'こっちは、ひつじが1匹\n柵の外に出てた。', 'こっちは、Fのコードが\n1回だけ鳴った。']); // 手紙の終わりは、相棒の暮らしの話
  if (!logs.length && !rests) text = `掲示板、静かな週だった。\n${mine}`;
  else if (!logs.length) text = `お休みだけの週だった。\n${mine}`;
  else text = `「${wrap(best.title, 10, 1)}」の紙、\nはがしたピンの跡が\nまだ残ってる。\n${mine}`;
  st.weekSeen = st.weekSeen || []; if (!st.weekSeen.includes(wk)) { st.weekSeen.push(wk); save(); }
  const tot = Object.values(by).reduce((a, b) => a + b, 0);
  const data = { kind: 'week', label: range, genres: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: GENRES[k].name, share: Math.round((v / tot) * 100) })), rests, clears: logs.length, titles: logs.map((l) => l.title) };
  aiLetter('w:' + wk, '週の手紙', logs.length ? 'smile' : 'calm', text, data);
}
/* ================= AIの手紙（Cloudflare Workers AI） ================= */
// ふりかえりの手紙を、相棒が書く。つながらない時やお試し版では、いつもの手紙。返事は1回だけ
const aiAsking = {};
function aiFetch(path, body, ms = 9000) {
  if (!/^https?:$/.test(location.protocol)) return Promise.resolve(null);
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  return fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.text ? j.text : null)).catch(() => null).finally(() => clearTimeout(t));
}
function aiData(d) { const o = { ...d }; o.titles = st.aiTitles === false ? [] : [...new Set(d.titles)].slice(0, 8); return o; }
function aiLetter(key, title, face, fallback, data) {
  st.ai = st.ai || {}; const c = st.ai[key];
  if (c) return showLetter(key, title, face);
  if (!data.clears && !data.rests) return modal({ title, face, text: fallback, buttons: [{ text: '閉じる' }], h: 720 }); // 記録がない週は、いつもの手紙
  modal({ title, face: 'calm', text: '手紙をひらいてる…', h: 400 });
  const me = (aiAsking[key] = (aiAsking[key] || 0) + 1);
  aiFetch('/api/letter', aiData(data)).then((txt) => {
    if (me !== aiAsking[key] || !OV.some((o) => o.uid === 'ovP')) return; // 閉じた・開きなおした
    if (txt) { st.ai[key] = { text: txt }; save(); closeModal(); return showLetter(key, title, face); }
    closeModal(); modal({ title, face, text: fallback, buttons: [{ text: '閉じる' }], h: 720 });
  });
}
function showLetter(key, title, face) {
  const c = st.ai[key];
  let text = c.text;
  if (c.reply) text += `\n\n― きみの返事 ―\n${c.reply}` + (c.answer ? `\n\n― 相棒から ―\n${c.answer}` : '');
  const canReply = !c.reply;
  modal({ title, face, text, buttons: canReply ? [{ text: '返事を書く' }, { text: '閉じる' }] : [{ text: '閉じる' }], h: 720 });
  modal.cur.done = (i) => { if (canReply && i === 0) { closeModal(); return writeReply(key, title, face); } closeModal(); };
}
function writeReply(key, title, face) {
  const v = { text: '' };
  modal({ title: '返事を書く', input: [{ kind: 'text', label: '40字まで', value: '' }], buttons: [{ text: '送る', yellow: true }, { text: 'やめる' }], h: 560 });
  modal.cur.text = (i, o) => ovEdit(i, o, v.text, (val) => (v.text = val));
  modal.cur.done = (i) => {
    if (i !== 0) { closeModal(); return showLetter(key, title, face); }
    if (!v.text) return;
    const c = st.ai[key]; c.reply = v.text; save();
    modal({ title, face: 'calm', text: '相棒が読んでる…', h: 400 });
    aiFetch('/api/reply', { letter: c.text, reply: v.text }).then((ans) => {
      c.answer = ans || '読んだ。\n引き出しに入れとく。'; save();
      if (OV.some((o) => o.uid === 'ovP')) { closeModal(); showLetter(key, title, face); }
    });
  };
}
function openLetter(ym) {
  const [Y, M] = ym.split('-').map(Number), share = monthShare(ym), top = share.slice().sort((a, b) => b[1] - a[1])[0], rests = Object.keys(st.restDays).some((d) => d.startsWith(ym) && st.restDays[d]);
  const any = share.some((s) => s[1] > 0);
  const text = !any ? `${M}月の紙は、まだない。` : `${M}月は「${GENRES[top[0]].name}」の紙が\n多かった。\n${rests ? '休みの札も、何回かかけた。' : '休みの札は、\nかけないままだった。'}\n${pickBy(ym, ['ボクの家のカレンダーは、\n先月のまま。', 'ボクは、同じ本を\nまた最初から読んでる。', 'マフラーは、\nまだ四角。'])}`;
  const logs = st.log.filter((l) => l.date.startsWith(ym) && l.genre !== 'rest'), nr = Object.keys(st.restDays).filter((d) => d.startsWith(ym) && st.restDays[d]).length;
  const data = { kind: 'month', label: `${M}月`, genres: share.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: GENRES[k].name, share: v })), rests: nr, clears: logs.length, titles: logs.map((l) => l.title) };
  aiLetter('m:' + ym, `${M}月の手紙`, 'smile', text, data);
}
function openMusic() {
  const cur = st.music ? (st.track == null ? 'auto' : st.track) : 'off';
  const list = [{ k: 'auto', text: '時間帯で変わる' }, ...SHOW.map((i) => ({ k: i, text: TRACKS[i].name })), { k: 'off', text: '音なし' }];
  modal({ title: '音楽', buttons: list.map((x) => ({ text: (x.k === cur ? '♪ ' : '') + x.text, wide: true, sel: x.k === cur })) });
  modal.cur.done = (i) => { const x = list[i]; if (x.k === 'off') st.music = false; else { st.music = true; st.track = x.k; } save(); Music.set(st.music); closeModal(); };
}
function openSettings() {
  const lv = bondLv(), hearts = '♥'.repeat(lv) + '♡'.repeat(Math.max(0, BOND.length - lv));
  const B = (CAN_SYNC ? [['acct', authed() ? 'ログイン中' : 'ログイン']] : []).concat([['music', '音楽'], ['sfx', `効果音：${st.sfx === false ? 'オフ' : 'オン'}`], ['job', 'ふだんの過ごし方'], ['aiT', `手紙に題名を使う：${st.aiTitles === false ? 'オフ' : 'オン'}`]])
    .concat(DEMO ? [['demo', 'デモ：時間をうごかす'], ['sample', 'お試しの記録を入れる'], ['aiTry', 'デモ：AIの手紙'], ['tint', 'デモ：時間帯の色']] : [], [['reset', 'すべて消す'], ['close', '閉じる']]);
  modal({ title: '設定', text: `なかよし度　${hearts}` + (window.TODO_VER ? `\n版　${window.TODO_VER}` : ''), buttons: B.map(([k, text]) => ({ text, wide: true, red: k === 'reset', yellow: k === 'close' })), h: 1000 });
  modal.cur.done = (i) => {
    const k = B[i][0];
    if (k === 'acct') { closeModal(); return openAccount(); }
    if (k === 'tint') { closeModal(); return openTint(); }
    if (k === 'music') { closeModal(); return openMusic(); }
    if (k === 'sfx') { st.sfx = st.sfx === false; save(); closeModal(); return openSettings(); }
    if (k === 'job') { closeModal(); return askJob(); }
    if (k === 'demo') { closeModal(); return openDemo(); }
    if (k === 'aiT') { st.aiTitles = st.aiTitles === false; save(); closeModal(); return openSettings(); }
    if (k === 'aiTry') { closeModal(); const wk = weekOf(addDays(st.today, -7)); if (st.ai) delete st.ai['w:' + wk]; return openWeek(weekOf(addDays(st.today, -7))); }
    if (k === 'sample') { sampleData(); closeModal(); return say('日誌に、お試しの記録を入れたよ。', 'smile', 3000); }
    if (k === 'reset') { closeModal(); modal({ title: 'すべて消す？', text: SM.tok ? 'この端末と、保存先の\n記録と飾りが消える。\n元にはもどせない。' : '記録と飾りが消える。\n元にはもどせない。', buttons: [{ text: '消す', red: true }, { text: 'やめる' }], h: 520 }); modal.cur.done = (j) => { if (j === 0) { st = fresh(); ['todo.kept', 'todo.broken'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} }); clkReal(); rollover(); homeLines = []; closeModal(); go('ホーム'); } else closeModal(); }; return; }
    closeModal();
  };
}
// デモ：時間・曜日を動かして、相棒のくらしやお客さんを確かめる（本番にはない）
function openDemo() {
  const d = now(), x = lifeNow(), v = visitNow(), sp = CLK.sp || 1;
  const t = `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）${p2(d.getHours())}:${p2(d.getMinutes())}`;
  modal({ title: 'デモ', text: `いま　${t}\n相棒　${x ? x.name : 'ひま'}\nお客さん　${v ? v.name : 'だれもいない'}\n速さ　${sp > 1 ? `早送り ×${sp}` : 'ふつう'}`, buttons: [
    { text: '－1時間' }, { text: '＋1時間' }, { text: '＋10分' }, { text: '次の日へ' },
    { text: sp > 1 ? 'ふつうの速さにする' : '早送り（1時間が1分）', wide: true }, { text: '話しかけた回数を0に', wide: true }, { text: '本当の時間にもどす', wide: true }, { text: '閉じる', wide: true, yellow: true }], h: 1000 });
  modal.cur.done = (i) => {
    const before = st.today;
    if (i === 0) { clkSet(-3600e3); if (todayKey() < before) clkSet(3600e3); } // 前の日にはもどらない（記録がこわれないように）
    if (i === 1) clkSet(3600e3);
    if (i === 2) clkSet(600e3);
    if (i === 3) { const n = now(), next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 9, 0); clkSet(next - n); }
    if (i === 4) clkSet(0, sp > 1 ? 1 : 60);
    if (i === 5) { talkLog = []; tapCount = []; }
    if (i === 6) { const g = now(), r = new Date(Date.now() + (st.dayOff || 0) * 864e5), dd = Math.round((new Date(g.getFullYear(), g.getMonth(), g.getDate()) - new Date(r.getFullYear(), r.getMonth(), r.getDate())) / 864e5); clkReal(); if (dd > 0) { CLK.off = dd * 864e5; clkSet(0, 1); } } // 進めた日にちはそのまま、時刻だけ本当に
    if (i === 7) { closeModal(); return go('ホーム'); }
    rollover(); homeLines = []; closeTalk(); closeModal(); openDemo();
  };
}
function sampleData() {
  const titles = { work: ['メールの返事', '資料づくり'], study: ['レポート', '単語を覚える'], life: ['皿洗い', '洗濯', '部屋の片づけ'], body: ['ストレッチ', '自炊する'], people: ['友だちに連絡', '家族と電話'], hobby: ['ギターの練習', '本を読む'], other: ['役所の手続き', '荷物を受け取る'], rest: ['散歩', '早く寝る', 'お風呂でのんびり'] };
  for (let i = 40; i >= 1; i--) { const k = addDays(st.today, -i); if (Math.random() < 0.18) { st.restDays[k] = true; continue; } const n = Math.floor(Math.random() * 4); for (let j = 0; j < n; j++) { const g = pick(GKEYS); st.log.push({ id: rid(), date: k, title: pick(titles[g]), genre: g, star: 1 + Math.floor(Math.random() * 8), sample: true }); } }
  st.log.sort((a, b) => (a.date < b.date ? -1 : 1)); save();
}

/* ================= 押したときの音 ================= */
const Click = (() => {
  let ac = null, buf = null, loading = false;
  function load() { if (loading) return; loading = true; try { ac = new (window.AudioContext || window.webkitAudioContext)(); fetch('sfx/click.mp3').then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((d) => (buf = d)).catch(() => {}); } catch (e) {} }
  return { play() { if (st.sfx === false) return; if (!ac) return load(); if (ac.state === 'suspended') ac.resume(); if (!buf) return; const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 0.5; s.buffer = buf; s.connect(g).connect(ac.destination); s.start(); }, load };
})();

/* ================= 音楽 ================= */
// Springin' Sound Stock の曲（music/ に置く。公開しないので git には入れない）
const TRACKS = [
  { name: '街', src: 'music/fantasy7-machi.mp3' },
  { name: '会話', src: 'music/fantasy5-kaiwa.mp3' },
  { name: '幻', src: 'music/fantasy6-maboroshi.mp3' },
  { name: 'やすらぎ', src: 'music/fantasy3-yasuragi.mp3' },
  { name: '日常', src: 'music/fantasy-nichijo.mp3' },
  { name: '冬', src: 'music/winter01.mp3' },
];
// 「時間帯でかわる」：朝＝日常、昼＝街、夕方＝会話、夜＝やすらぎ、深夜＝幻（番号は TRACKS の順）
const BY_HOUR = (h) => (h < 4 ? 2 : h < 10 ? 4 : h < 16 ? 0 : h < 20 ? 1 : 3);
const SHOW = [4, 0, 1, 3, 2, 5]; // えらぶ窓に出す順（1日の流れの順）
const VOL = 0.3; // 小さめ。ふっと入って、ふっと消える
const Music = (() => {
  let audio = null, cur = null, fadeT = 0;
  function pickTrack() { const i = st.track == null ? 'auto' : st.track; if (i !== 'auto') return TRACKS[i] || TRACKS[0]; return TRACKS[BY_HOUR(hourNow())]; }
  function fade(a, to, ms, done) { clearInterval(fadeT); const from = a.volume, t0 = performance.now(); fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = from + (to - from) * k; if (k >= 1) { clearInterval(fadeT); done && done(); } }, 50); }
  function stop(then) { const a = audio; audio = null; cur = null; if (!a) return then && then(); fade(a, 0, 600, () => { a.pause(); then && then(); }); }
  return { set(v) {
    if (!v) return stop();
    const T = pickTrack(); if (audio && cur === T) return;
    stop(() => { try { const a = new Audio(T.src); a.loop = true; a.volume = 0; audio = a; cur = T; a.play().then(() => fade(a, VOL, 1500)).catch(() => {}); } catch (e) {} });
  } };
})();

/* ================= デモ：時間帯の色（ためし） ================= */
// 島の絵はそのままで、上から色をうすくかける（editor.js の applyTime）。うまく合うか、デモで見てみるだけ
const TINTS = [['', 'なし（昼のまま）'], ['morning', '朝'], ['evening', '夕方'], ['night', '夜'], ['auto', '時刻にあわせる']];
function tintPref() { try { return (DEMO && localStorage.getItem('todo.tint')) || ''; } catch (e) { return ''; } }
function openTint() {
  const cur = tintPref();
  modal({ title: '時間帯の色', buttons: TINTS.map(([k, t]) => ({ text: (k === cur ? '♪ ' : '') + t, wide: true, sel: k === cur })).concat([{ text: '閉じる', wide: true }]) });
  modal.cur.done = (i) => {
    if (i >= TINTS.length) { closeModal(); return go('ホーム'); }
    const k = TINTS[i][0]; try { if (k) localStorage.setItem('todo.tint', k); else localStorage.removeItem('todo.tint'); } catch (e) {}
    const P = E.PAGES.find((x) => x.name === 'ホーム'); if (P) P.time = k || undefined;
    closeModal(); go('ホーム'); openTint();
  };
}

/* ================= 記録の保管とログイン（本番：パスキー／テスト版：Firebase） ================= */
// ログインすると、島の記録を Cloudflare の倉庫にもしまう（worker/sync.js）。スマホを変えても、アプリを入れなおしても、もどせる
// SM：この端末のメモ { tok：ログインのしるし, base：倉庫の記録の時刻（最後にそろえた時）, h：その時の記録のしるし（ハッシュ）, at：最後にしまった時刻 }
// uid：この端末の記録の持ち主（ログアウトしても残す）, pend：送ったけれど、返事をまだ聞いていない保存 [{ ts, h }], exp：ログインが切れた
// 「まだしまっていない変更がある」＝ いまの記録のしるしが h とちがう
const SYNC_KEY = 'todo.sync';
const CAN_SYNC = /^https?:$/.test(location.protocol) &&
   !!window.PublicKeyCredential && (/\.workers\.dev$/.test(location.hostname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
let SM = (() => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; } catch (e) { return {}; } })(), syncT = null, syncBusy = false, openClean = false, openCore = '', smRaw = lsGet(SYNC_KEY);
if (window.TODO_FBJS && SM.tok && !/^fb:/.test(SM.tok)) SM = {}; // 前のログイン（パスキー）のしるしは、Firebase では使えない
if (/^fb:/.test(SM.tok || '') && !SM.uid) SM.uid = SM.tok.slice(3);
const authed = () => !!SM.tok && !SM.exp;
const fnv = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + t.length; };
const isDirty = () => fnv(JSON.stringify(st)) !== SM.h;
const smSave = () => { if (lsBad) return; const t = JSON.stringify(SM); try { localStorage.setItem(SYNC_KEY, t); smRaw = t; } catch (e) {} }; // 記録を端末にしまえていない時は、「そろえた」ことにしない
const b64u = (buf) => { let s = ''; new Uint8Array(buf).forEach((x) => (s += String.fromCharCode(x))); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
function api(path, body, ms = 12000) {
  if (window.TODO_FBJS) return fbApi(path, body);
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms), h = { 'content-type': 'application/json' }; if (SM.tok) h.authorization = 'Bearer ' + SM.tok;
  // keepalive（閉じても送りきる）で送れるのは 64KiB まで。文字数でなくバイト数で見る（日本語は1文字3バイト）。こえると送信そのものが失敗する
  const s = JSON.stringify(body || {}), keepalive = new Blob([s]).size < 60000;
  return fetch(path, { method: 'POST', headers: h, body: s, signal: ac.signal, keepalive })
    .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, status: r.status, ...j }))).catch(() => ({ ok: false, status: 0 })).finally(() => clearTimeout(t));
}
// 記録の中身だけ（開いた日・見ているタブなど、勝手に変わる物はのぞく）。「使う人が変えたか」を見る
const core = (x) => JSON.stringify([x.quests.map((q) => [q.title, q.due, q.star, q.genre, q.date, q.by, q.days, !!q.done, !!q.later, q.memo]), x.log.filter((l) => !l.sample), x.res, (x.rewards || []).map((w) => [w.name, w.price]), x.bought, x.deco, x.notes || [], x.restDays, x.job || '']);
const hasRecords = () => { const f = fresh(), o = f.quests.map((q) => q.title + q.star + q.due); return st.quests.some((q) => q.done || q.later || !o.includes(q.title + q.star + q.due)) || core({ ...st, quests: [] }) !== core({ ...f, quests: [] }); }; // はじめのままなら「記録なし」
// 変えたら、少し待ってからしまう（続けて変えた時は、まとめて1回）
function syncLater(ms = 2500) { if (!CAN_SYNC || !authed()) return; clearTimeout(syncT); syncT = setTimeout(syncPush, ms); }
const asking = () => !!(modal.cur && modal.cur.ask); // どちらの記録を使うか選んでいる間は、しまわない・取りこまない
const told = {}; const tellOnce = (k, t) => { if (!told[k]) { told[k] = 1; notice(t, 4800); } };
let syncNow = null;
function syncPush() { if (syncNow) return syncNow.then(() => syncPush()); return (syncNow = pushOne().finally(() => { syncNow = null; })); }
async function pushOne() {
  clearTimeout(syncT); if (frozen || !authed() || asking()) return false; tabCheck(); if (!authed()) return false;
  const j = JSON.stringify(st), h = fnv(j), own = SM.uid; if (h === SM.h) return true; // 変わっていなければ、しまわない
  if (j !== lsRaw) lsWrite(j);
  const ts = Math.max(Date.now(), (SM.base || 0) + 1); SM.pend = [{ ts, h }].concat(SM.pend || []).slice(0, 5); smSave(); // 返事を聞く前に閉じられても、つぎに開いた時に「自分がしまった物」と分かるように
  syncBusy = true; const r = await api('/api/sync/put', { ts, base: SM.base || 0, state: j }); syncBusy = false;
  if (SM.uid !== own) return false; // 待っている間に、別の人に変わった
  if (r.ok) { SM.base = ts; SM.h = h; SM.at = ts; SM.pend = []; smSave(); if (isDirty()) syncLater(); return true; } // しまっている間の変更は、つぎで
  if (r.status === 401) return expired();
  if (r.status === 409) { await syncPull(); return !isDirty(); } // ほかの端末で変わっていた
  if (r.status === 413) tellOnce(413, 'データが大きすぎるため\n同期できません'); else if (r.status === 403 || r.status === 429) tellOnce(r.status, '現在、データを同期できません\nデータはこのデバイスに保存されています');
  syncLater(r.status === 0 ? 30000 : 300000); return false; // つながらない時は、あとでもう一度
}
// ログインが切れた：この端末の記録と「どこまでそろえたか」は残す。同じ人が入りなおしたら、続きから
function expired() { SM.exp = 1; smSave(); tellOnce(401, 'ログインの有効期限が切れました\nもう一度ログインしてください'); return false; }
// 倉庫の記録を見て、そろえる
async function syncPull() {
  if (frozen || !authed() || asking()) return; tabCheck(); const own = SM.uid, base = SM.base, r = await api('/api/sync/get'); if (SM.uid !== own || SM.base !== base) return; // 待っている間に、こちらでしまった：この返事はもう古い
  if (r.status === 401) return expired();
  if (r.ok) return pulled(r);
}
// 倉庫の記録 r と、この端末の記録をくらべて、そろえる。選んでもらう時は 'ask'
async function pulled(r) {
  if (!r.state) { SM.base = 0; SM.h = ''; syncLater(0); return; } // 倉庫が空：この端末の記録をしまう
  const h = fnv(r.state), mine = (SM.pend || []).find((x) => x.ts === r.ts && x.h === h); if (mine) { SM.base = r.ts; SM.h = h; SM.at = r.ts; } // 返事は聞けなかったけれど、自分がしまった物だった
  if (r.ts === SM.base) { openClean = false; if (isDirty()) syncLater(0); return; } // ほかで変わっていない
  const clean = openClean && core(st) === openCore;
  if (clean || !isDirty() || !hasRecords() || h === fnv(JSON.stringify(st))) { openClean = false; return adopt(r); } // この端末は変えていない（開いただけ）：倉庫のほうにそろえる
  if (modal.cur) return; // ほかの窓を使っている：つぎの時に聞く
  unnote(); // 両方で変わっていた：どちらを使うか聞く。ボタンの順番は、いつも同じ
  modal({ title: 'データの選択', text: '使用するデータを選択してください。\n選択しなかったデータは削除されます。', buttons: [{ text: 'このデバイス', wide: true }, { text: '保存済みのデータ', wide: true }], h: 700 });
  modal.cur.ask = 1; modal.cur.done = (i) => { closeModal(); if (i) { keepCopy(st, 'device'); return adopt(r); } keepCopy(r.state, 'cloud'); SM.base = r.ts; SM.h = ''; smSave(); syncPush(); }; // 見せた記録（r.ts）の次としてしまう。選んでいる間にほかで変わっていたら、もう一度聞く
  return 'ask';
}
function adopt(r) {
  let s; try { s = JSON.parse(r.state); } catch (e) { return; } if (!s) return; if (s.v !== 1) return tellOnce('v', 'アプリを最新版に更新してください');
  st = s; fixQuests(); if (!lsWrite(JSON.stringify(st))) return; SM.base = r.ts; SM.h = fnv(r.state); SM.at = r.ts; SM.pend = []; smSave();
  if (rollover()) syncLater(); homeLines = []; if (!modal.cur) go(E.S ? E.S.name : 'ホーム'); else refresh();
}
// パスキーを作る（はじめて）／使う（もう作ってある）
async function passkey(make) {
  closeModal(); notice('ログイン中…', 0);
  const fail = (t) => { unnote(); modal({ title: 'ログイン', text: t, buttons: [{ text: '閉じる' }], h: 560 }); };
  try {
    if (make) {
      const s = await api('/api/auth/reg-start'); if (!s.ok) return fail('接続できませんでした。\nもう一度お試しください。');
      const d = new Date(), name = `冒険日誌${window.TODO_TEST ? '（テスト）' : ''} ${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
      const c = await navigator.credentials.create({ publicKey: { challenge: unb64u(s.challenge), rp: { name: '冒険日誌', id: s.rpId }, user: { id: unb64u(s.uid), name, displayName: name },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }, attestation: 'none', timeout: 120000 } });
      const f = await api('/api/auth/reg-finish', { clientDataJSON: b64u(c.response.clientDataJSON), attestationObject: b64u(c.response.attestationObject), test: !!window.TODO_TEST });
      if (!f.ok) return fail('パスキーを作成できませんでした。\nもう一度お試しください。');
      await loggedIn(f.token, f.uid); return;
    }
    const s = await api('/api/auth/login-start'); if (!s.ok) return fail('接続できませんでした。\nもう一度お試しください。');
    const c = await navigator.credentials.get({ publicKey: { challenge: unb64u(s.challenge), rpId: s.rpId, userVerification: 'preferred', timeout: 120000 } });
    const f = await api('/api/auth/login-finish', { id: c.id, clientDataJSON: b64u(c.response.clientDataJSON), authenticatorData: b64u(c.response.authenticatorData), signature: b64u(c.response.signature), test: !!window.TODO_TEST });
    if (!f.ok) return fail(f.status === 401 ? 'このパスキーは登録されていません。\n「新規登録」をお試しください。' : 'ログインできませんでした。\nもう一度お試しください。');
    await loggedIn(f.token, f.uid);
  } catch (e) { unnote(); /* 顔認証をやめた時など：なにも言わない */ }
}
// ログインできた：保存してある記録があれば、そろえる
async function loggedIn(tok, uid) {
  if (!setOwner(uid)) return notice('このデバイスに保存できませんでした\n空き容量をご確認ください', 4200);
  SM = { ...SM, tok, uid }; delete SM.exp; delete told[401]; smSave(); openClean = false; notice('データを同期中…', 0);
  const r = await api('/api/sync/get');
  if (!r.ok) { syncLater(30000); return notice('データを同期できませんでした\nあとで自動的に再試行します', 3600); }
  if ((await pulled(r)) !== 'ask') notice('ログインしました');
}
// この端末の記録の持ち主を uid にする。前の人の記録は、その人の物として別にしまう（ほかの人の保存先に入れない）
function setOwner(uid) {
  const was = SM.uid; if (!was) { SM = { base: 0 }; return true; } if (!uid || was === uid) return true;
  try { localStorage.setItem('todo.of.' + was, JSON.stringify({ state: st, base: SM.base, h: SM.h, pend: SM.pend })); } catch (e) { return false; }
  let k; try { k = JSON.parse(lsGet('todo.of.' + uid)); } catch (e) {}
  const has = k && k.state && k.state.v === 1; SM = has ? { base: k.base, h: k.h, pend: k.pend } : { base: 0 };
  st = has ? k.state : fresh(); fixQuests(); rollover(); st.quests.forEach((q) => { if (!q.created) q.created = st.today; }); SM.uid = uid;
  if (!lsWrite(JSON.stringify(st))) return false; try { localStorage.removeItem('todo.of.' + uid); } catch (e) {}
  homeLines = []; go('ホーム'); return true;
}
// ── Firebase（いまはテスト版だけ）── ログインは Google、記録は Firestore。部品（fb.js）は大きいので、要る時だけ読みこむ
const FBJS = window.TODO_FBJS || '', FB_BACK = 'todo.fbback'; let fbP = null, fbBusy = false;
const fb = () => fbP || (fbP = new Promise((ok, no) => { const s = document.createElement('script'); s.src = FBJS; s.onload = () => (window.TODO_FB ? ok(window.TODO_FB) : no(new Error('fb'))); s.onerror = () => no(new Error('fb')); document.head.appendChild(s); }).catch((e) => { fbP = null; throw e; }));
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
async function fbApi(path, body) {
  const uid = SM.tok ? SM.tok.slice(3) : ''; let F; try { F = await fb(); } catch (e) { return { ok: false, status: 0 }; }
  const limit = (p) => Promise.race([p.catch(() => ({ ok: false, status: 0 })), new Promise((ok) => setTimeout(() => ok({ ok: false, status: 0 }), 15000))]); // 返事が来ないまま、ずっと待たない
  if (path === '/api/sync/get') return limit(F.get(uid)); if (path === '/api/sync/put') return new Blob([body.state]).size > 1040000 ? { ok: false, status: 413 } : limit(F.put(uid, body)); // Firestore は1件 約1MBまで
  if (path === '/api/auth/logout') { await F.logout().catch(() => {}); return { ok: true }; } return { ok: false, status: 404 };
}
async function fbLogin() {
  closeModal(); if (fbBusy) return;
  const F = window.TODO_FB; if (!F) { fb().catch(() => {}); return notice('読み込み中です\nもう一度お試しください', 3600); } // 窓は、押した直後でないと開けない
  fbBusy = true; notice('Googleでログイン中…', 0);
  try {
    if (standalone()) { try { localStorage.setItem(FB_BACK, String(Date.now())); } catch (e) {} return await F.login(true); }
    const uid = await F.login(false); notice('データを同期中…', 0); await loggedIn('fb:' + uid, uid);
  } catch (e) { fbFail(e); } finally { fbBusy = false; }
}
function fbFail(e) {
  const c = String((e && e.code) || ''); console.warn('login', c);
  if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return unnote(); // 自分でやめた時は、なにも言わない
  notice(/popup-blocked/.test(c) ? 'ポップアップがブロックされました\nブラウザの設定で許可してください' : 'ログインできませんでした\nもう一度お試しください', 4200);
}
// 画面ごと Google に行った時：もどってきたら、結果を受け取る
async function fbBack() {
  let t = 0; try { t = +localStorage.getItem(FB_BACK) || 0; localStorage.removeItem(FB_BACK); } catch (e) {} if (!t || Date.now() - t > 15 * 60e3) return;
  notice('ログイン中…', 0);
  try { const F = await fb(), uid = await F.back(); if (uid) await loggedIn('fb:' + uid, uid); else unnote(); } catch (e) { fbFail(e); }
}
function openAccount() {
  if (!authed() && FBJS) {
    fb().catch(() => {}); // 押される前に、部品を読んでおく
    modal({ title: 'ログイン', text: 'ログインすると、ほかのデバイスでも\n同じデータを利用できます。', buttons: [{ text: 'Googleでログイン', wide: true }, { text: 'キャンセル', wide: true, yellow: true }], h: 900 });
    modal.cur.done = (i) => { if (i === 0) fbLogin(); else closeModal(); };
    return;
  }
  if (!authed()) {
    modal({ title: 'ログイン', text: 'ログインすると、ほかのデバイスでも\n同じデータを利用できます。', buttons: [{ text: '新規登録', wide: true }, { text: 'ログイン', wide: true }, { text: 'キャンセル', wide: true, yellow: true }], h: 900 });
    modal.cur.done = (i) => { if (i === 2) return closeModal(); passkey(i === 0); };
    return;
  }
  const at = SM.at ? new Date(SM.at) : null, when = at ? `${at.getMonth() + 1}/${at.getDate()} ${p2(at.getHours())}:${p2(at.getMinutes())}` : 'まだ';
  modal({ title: 'ログイン中', text: `最終同期：${when}${isDirty() ? '\n未同期の変更があります' : ''}`, buttons: [{ text: '今すぐ同期', wide: true }, { text: 'ログアウト', wide: true, red: true }, { text: '閉じる', wide: true, yellow: true }], h: 900 });
  modal.cur.done = async (i) => {
    if (i === 0) { const ok = await syncPush(); closeModal(); return ok ? openAccount() : notice('データを同期できませんでした\nあとで自動的に再試行します', 3600); }
    if (i === 1) { closeModal(); modal({ title: 'ログアウト', text: 'ログアウトしますか？\nこのデバイスのデータは残ります。', buttons: [{ text: 'ログアウト', red: true }, { text: 'キャンセル' }], h: 600 });
      modal.cur.done = async (j) => { closeModal(); if (j !== 0) return; if (isDirty()) await syncPush(); await api('/api/auth/logout'); delete SM.tok; smSave(); notice('ログアウトしました'); }; return; }
    closeModal();
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tabCheck(); if (!authed()) return; if (document.hidden) { if (isDirty()) syncPush(); } else syncPull(); }); // 閉じる時にしまう・開いた時にそろえる

addEventListener('storage', (e) => { if (!frozen && (!e.key || /todo\.(state|sync)$/.test(e.key))) tabCheck(); }); // ほかのタブで変わったら、すぐ取りこむ

/* ================= つなぐ ================= */
load(); try { openClean = !!SM.tok && fnv(lsRaw || '') === SM.h; } catch (e) {} rollover(); st.quests.forEach((q) => { if (!q.created) q.created = st.today; }); st.opens = st.openDay === st.today ? (st.opens || 0) + 1 : 1; st.openDay = st.today; openCore = core(st); save(); if (frozen) setTimeout(() => notice('アプリを最新版に更新してください', 0), 1500); if (authed()) setTimeout(syncPull, 800); if (CAN_SYNC && FBJS) setTimeout(fbBack, 600); // 開いただけ（日付の切りかえなど）の変更は、ほかの端末の記録より弱い
window.ISE_APP = {
  peace: true,
  // 広い画面で、縦にどれだけ見せるか（小さいほど大きく映る。スマホの1画面は1688）。中身が画面いっぱいになるように、ページごとに決める
  vh: { 'ホーム': 1440, '掲示板': 1440, '冒険日誌': 1250, 'ショップ': 1250, 'クエストを書く': 1180, 'クエストの紙': 1380, 'メモ帳': 1250 },
  groups: () => FX && FX.G, veil: () => FX && FX.veil,
  backdrop: (name) => (FLOAT.includes(name) ? shot : null),
  stars: { fill: '#e2a52e', hard: '#cb4a40', edge: '#4a3527', rest: '#8f7657' },
  boldUme: true, // うめぼしを少し太く（読みやすさ）
  allFont: ALLFONT, // 全部の文字をこの書体に（? af=umeboshi で前の書き分けにもどせる）
  // ボタンの字の高さ：絵の「面」（上のふちと、下の厚みのあいだ）のまんなかに。横長ボタンは64の高さのうち 10～40 が面、押した絵は4下がる
  textDy(o, h) { if (/^ui2-btn3-pressed/.test(o.id)) return (29 / 64 - 0.5) * h; if (/^ui2-btn3/.test(o.id)) return (25 / 64 - 0.5) * h; if (/^ui2-btn9/.test(o.id)) return -0.05 * h; return 0; },
  // 水色のボタンを少し暗い青緑に：白い字との差 2倍 → 約3.8倍（読みやすさと、もとの明るさのあいだ）（基準の4.5倍近く）。色あいはそのまま、明るさだけ下げる
  tint(CAT, IMG) {
    const ids = CAT.filter((c) => /^ui2-btn.*-blue$/.test(c.id) || /^ui2-btn3(-pressed)?-red$/.test(c.id)), byImg = new Map(), add = (src, x, y, w, h, red) => { if (!byImg.has(src)) byImg.set(src, []); byImg.get(src).push([x, y, w, h, red]); };
    ids.forEach((c) => { const red = /red$/.test(c.id), a = c.anims.idle; if (a && a.src) add(a.src, a.ox || 0, a.oy || 0, c.fw, c.fh, red); if (c.slice) { const sl = c.slice, xs = sl.cx, ys = sl.cy; add(sl.src, xs[0][0], ys[0][0], xs[xs.length - 1][0] + xs[xs.length - 1][1] - xs[0][0], ys[ys.length - 1][0] + ys[ys.length - 1][1] - ys[0][0], red); } });
    byImg.forEach((rects, src) => { const im = IMG[src]; if (!im) return; const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
      rects.forEach(([x, y, w, h, red]) => { const d = g.getImageData(x, y, w, h), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; if (!p[i + 3] || !(red ? r > gg + 25 && r > b + 25 : gg > r + 15 && b > r + 15)) continue; // 青緑の色だけ（赤いボタンは赤の色だけ）
          const mx = Math.max(r, gg, b) / 255, mn = Math.min(r, gg, b) / 255, l = (mx + mn) / 2, sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)), L2 = l * (red ? 0.72 : 0.62), S2 = Math.min(1, sat * 1.15), k = (1 - Math.abs(2 * L2 - 1)) * S2 / ((mx - mn) || 1), m = L2 - ((mx - mn) * k) / 2;
          p[i] = Math.round(((r / 255 - mn) * k + m) * 255); p[i + 1] = Math.round(((gg / 255 - mn) * k + m) * 255); p[i + 2] = Math.round(((b / 255 - mn) * k + m) * 255); }
        g.putImageData(d, x, y); });
      IMG[src] = cv; });
  }, // 村人がゴブリンをたおして肉にする動きはなし（ゴブリンも島の住人）
  pages: deep(TPL.pages).map((P) => (P.name === 'ホーム' && tintPref() ? { ...P, time: tintPref() } : P)), app: TPL.app, // デモ：時間帯の色
  clouds: (name) => name === 'ホーム', // ホームの空に雲を流す（editor.js の drawClouds）
  need: new Set(['cloud1', 'cloud2', 'cloud3', 'cloud4', 'cloud5', 'cloud6', 'cloud7', 'cloud8', ...TPL.pages.flatMap((P) => P.objs.map((o) => o.id)), ...DECOS.map((d) => d.id), ...VISIT.map((v) => v.id), ...Object.values(FACE), 'dead', 'res-m', 'res-w', 'res-g']),
  ready(api) { E = api; go('ホーム'); requestAnimationFrame(applyAnims); fontGate(); if (st.music) document.addEventListener('pointerdown', () => Music.set(true), { once: true }); setInterval(() => st.music && Music.set(true), 60000); // 時間帯が変わったら曲も変わる
    let lifeKey = ''; setInterval(() => { // 日付・相棒のくらし・お客さんが変わったら、ホームを描きなおす
      const k = ((lifeCur() || {}).k || '') + '|' + ((visitNow() || {}).k || '');
      if (rollover()) { homeLines = []; lifeKey = k; if (['ホーム', '掲示板', '冒険日誌'].includes(E.S.name) && !OV.length) refresh(); return; } // 開きっぱなしでも、日付が変わったら並べなおす
      if (k !== lifeKey) { lifeKey = k; if (E.S.name === 'ホーム' && !homeOpen && !OV.length) refresh(); } }, 5e3); },
  down(under, p) { if (FX) return; const o = hitOn(OV.length ? under.filter((x) => OV.includes(x) || x.fix) : under, p); if (o && /btn|tbtn/.test(o.id)) E.press(o); },
  up(tap) { setTimeout(() => E.press(null), 110); if (!tap) return; if (FX) { if (performance.now() - FX.t0 < 200) return; endFx(); } Click.load(); // 動きのとちゅうで押したら、すぐ終わらせて、その操作を通す
    if (homeOpen && !OV.length && E.S.name === 'ホーム') { Click.play(); return talkStep(); } // 会話中は、どこを押しても次へ
    hideInput(); // 書きかけの入力は、どこを押してもまず確定（スマホは画面を押しても入力欄が閉じないことがある）
    const under = OV.length ? tap.under.filter((o) => OV.includes(o) || o.fix) : tap.under, o = hitOn(under, tap.p); if (!o) return; const f = ACT[o.on]; if (f) { if (o.on !== 'noop') Click.play(); f(o.arg, o, tap.p); } },
};
// パソコン：窓の大きさが変わったら並べなおす・押せる物の上では指の形・Esc で閉じる／もどる
function onResize() { if (!E) return; const d = lastVh ? VHT() - lastVh : 0; if (!d && lastW === E.cv.width) return;
  if (d) { OV.forEach((o) => { if (o.uid !== 'ovDim') o.y += Math.round(d / 2); }); BUB.forEach((o) => (o.y += d)); }
  refresh(); if (placeIn) placeIn(); }
addEventListener('resize', () => requestAnimationFrame(onResize));
document.getElementById('cv').addEventListener('pointermove', (e) => { if (!E || e.pointerType !== 'mouse') return; const { p, list } = E.under(e), talking = homeOpen && !OV.length && E.S.name === 'ホーム', o = hitOn(OV.length ? list.filter((x) => OV.includes(x) || x.fix) : list, p);
  E.cv.style.cursor = talking || (o && o.on && !['noop', 'locked'].includes(o.on)) ? 'pointer' : 'default'; });
const ESC_BACK = ['i7en0g2', 'yg8qtdu', 'a05h1aa', 'vuzvcrc', 'o152pvz']; // 各ページの「もどる」のボタン
addEventListener('keydown', (e) => { if (!E || e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
  if (FX) endFx();
  if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '') && !document.activeElement.hidden) return document.activeElement.blur(); // 書いている途中なら、まず書き終える
  if (homeOpen && !OV.length && E.S.name === 'ホーム') return talkStep();
  const b = OV.length ? OV.find((o) => o.on && o.on !== 'noop' && /^(やめる|閉じる|とじる|あとで|もどる|キャンセル)$/.test((o.text || '').trim())) : E.S.objs.find((o) => ESC_BACK.includes(o.uid) && o.on);
  if (b && ACT[b.on]) ACT[b.on](b.arg, b); });
window.__todo = { get st() { return st; }, get draft() { return draft; }, ACT, clkSet, lifeNow, visitNow, nextLines, openDemo, now, refresh, go, rollover, say, openMusic, openAccount, passkey, visitLines, openTalk, VISIT, syncPush, syncPull, get SM() { return SM; }, get E() { return E; } };
})();
