// 記録の保管（同期）のテスト。app.js の本物の行を抜き出して、にせの時計・にせの倉庫・にせの端末で動かす
// 使い方：node tests/sync.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../design/island-editor/app.js'), 'utf8').split('\n');
const at = (s, from = 0) => { const i = src.findIndex((l, k) => k >= from && l.startsWith(s)); if (i < 0) throw Error('app.js に行がない: ' + s); return i; };
const line = (s) => src[at(s)], block = (s) => { const i = at(s); let e = i; while (src[e] !== '}') e++; return src.slice(i, e + 1).join('\n'); };
const a0 = at('const SYNC_KEY'), b0 = at("addEventListener('storage'", a0);
const CODE = [
  'const TALKS = [];', // セリフ（talks.js）は、このテストでは使わない
  "const p2=(n)=>String(n).padStart(2,'0'),DAY_START=4,MOODS={a:1},missOf=()=>'drop',weekUsed=()=>false,logsOn=(k)=>st.log.filter((l)=>l.date===k),pick=(a)=>a[0],DEMO=false,TRY=false,CLK={};",
  ...['const keyOf', 'const parse', 'const addDays', 'const nowMs', 'const now =', 'const todayKey', 'const weekOf', 'const LS =', 'const rid', 'let st = null'].map(line), block('function fresh()'),
  src.slice(at('let lsRaw'), at('const usualStar')).join('\n'), block('function rollover()'),
  "let homeLines=[],E={S:{name:'x'}};function refresh(){save();}function go(){refresh();}function modal(o){modal.cur={...o};__log.push('窓:'+o.title);refresh();}function closeModal(){modal.cur=null;refresh();}function notice(t){__log.push(t.split('\\n')[0]);}function unnote(){}",
  src.slice(a0, b0 + 1).join('\n'), line('load(); try { openClean'),
  "globalThis.T={get st(){return st},get SM(){return SM},save,refresh,syncPush,syncPull,loggedIn,openAccount,modal,fresh,add(t){st.quests.push({id:rid(),title:t,due:'date',date:'2999-01-01',created:st.today});save();},t:()=>st.quests.map((q)=>q.title).filter((t)=>!/^(皿洗い|今日の授業)/.test(t)).join(',')};",
].join('\n');
const W = { now: 0 }; let timers = [], tid = 0;
const flush = async () => { for (let i = 0; i < 80; i++) await null; };
async function adv(ms) { const end = W.now + ms; for (;;) { await flush(); timers.sort((x, y) => x.at - y.at || x.id - y.id); if (!timers.length || timers[0].at > end) break; const t = timers.shift(); W.now = Math.max(W.now, t.at); if (!t.dead()) t.f(); } W.now = end; await flush(); }
const wait = (ms) => new Promise((r) => timers.push({ at: W.now + ms, f: r, dead: () => false, id: ++tid }));
const TABS = new Map(); // 同じ端末のタブどうし（storage の合図を送る）
function open(cloud, store, dev) {
  const o = { lat: 200, net: true, loseReply: false, dead: false, full: false, ...dev }, log = [], vis = [], sto = [], me = { sto, o }; if (!TABS.has(store)) TABS.set(store, []); TABS.get(store).push(me);
  const doc = { hidden: false, head: { appendChild(s) { Promise.resolve().then(() => s.onload()); } }, createElement: () => ({}), addEventListener: (n, f) => vis.push(f) };
  const F = { async me() { return o.user; }, async login() { return o.user; }, async back() { return null; }, async logout() { o.user = null; },
    async get(u) { const s = cloud[u] && { ...cloud[u] }; await wait(o.lat); if (!o.net) return { ok: false, status: 0 }; if (o.user !== u) return { ok: false, status: 401 }; return s ? { ok: true, ts: s.ts, state: s.state } : { ok: true, ts: 0, state: null }; },
    async put(u, { ts, base, state }) { await wait(o.lat); if (!o.net) return { ok: false, status: 0 }; if (o.user !== u) return { ok: false, status: 401 }; const s = cloud[u]; if (s && s.ts !== base) return { ok: false, status: 409, ts: s.ts }; cloud[u] = { ts, state }; if (o.loseReply) await new Promise(() => {}); return { ok: true, ts }; } };
  class D extends Date { constructor(...x) { x.length ? super(...x) : super(W.now); } static now() { return W.now; } }
  const put = (k, v) => { if (o.dead) return; if (o.full) throw Error('quota'); if (store[k] === v) return; store[k] = v; TABS.get(store).forEach((t) => { if (t !== me && !t.o.dead && !t.o.frozen) timers.push({ at: W.now, id: ++tid, dead: () => t.o.dead, f: () => t.sto.forEach((f) => f({ key: k })) }); }); };
  const c = { __log: log, console: { warn() {}, log: console.log }, Date: D, document: doc, navigator: {}, location: { protocol: 'https:', hostname: 'x.workers.dev' }, matchMedia: () => ({ matches: false }), btoa, atob, Blob, AbortController,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => put(k, String(v)), removeItem: (k) => { delete store[k]; } }, addEventListener: (n, f) => sto.push(f),
    setTimeout: (f, ms) => { const id = ++tid; timers.push({ id, at: W.now + (ms || 0), f, dead: () => o.dead }); return id; }, clearTimeout: (id) => { timers = timers.filter((t) => t.id !== id); } };
  c.window = c; c.PublicKeyCredential = 1; c.TODO_FBJS = 'fb.js'; c.TODO_FB = F; vm.createContext(c); vm.runInContext(CODE, c);
  return { T: c.T, o, log, store, hide() { doc.hidden = true; vis.forEach((f) => f()); }, show() { doc.hidden = false; vis.forEach((f) => f()); }, kill() { o.dead = true; }, ask: () => (c.T.modal.cur && c.T.modal.cur.ask ? c.T.modal.cur.buttons.map((b) => b.text).join('/') : ''), pick: (i) => c.T.modal.cur.done(i) };
}
const cl = (c, u = 'A') => { const s = c[u]; return s ? JSON.parse(s.state).quests.map((q) => q.title).filter((t) => !/^(皿洗い|今日の授業)/.test(t)).join(',') : 'なし'; };
async function on(c, store, o) { const p = open(c, store, { user: 'A', ...o }); p.T.loggedIn('fb:' + p.o.user, p.o.user); await adv(12000); return p; }
async function out(p) { p.T.openAccount(); p.T.modal.cur.done(1); p.T.modal.cur.done(0); await adv(3000); }
let bad = 0; const eq = (n, got, want) => { const ok = got === want; if (!ok) bad++; console.log(ok ? '○' : '×', n, ok ? '' : `\n   出た: ${got}\n   正解: ${want}`); };
const T = async (f) => { W.now = Date.parse('2026-12-29T03:00:00Z'); timers = []; TABS.clear(); await f(); };
(async () => {
  await T(async () => { const c = {}, a = await on(c, {}); a.T.add('X'); await adv(4000); const b = await on(c, {}); eq('2台目に、記録が届く', b.T.t(), 'X'); b.T.add('Y'); await adv(4000); a.show(); await adv(3000); eq('もどってきたら、そろう', a.T.t(), 'X,Y'); eq('よけいな窓は出ない', a.log.concat(b.log).filter((l) => /窓/.test(l)).length, 0); });
  await T(async () => { const c = {}, s = {}, a = await on(c, {}); a.T.add('クラウド'); await adv(4000); const b = open(c, s, { user: 'A' }); b.T.add('端末'); b.T.loggedIn('fb:A', 'A'); await adv(1000); const first = b.ask(); await adv(20000);
    eq('1. 選ぶ窓が、待っていても入れかわらない', b.ask(), first); eq('1. 選ぶまで、どちらも消えない', cl(c) + '|' + b.T.t(), 'クラウド|端末'); b.pick(1); await adv(5000); eq('1.「保存済み」を選んだ', cl(c) + '|' + b.T.t(), 'クラウド|クラウド'); eq('8. 選ばなかったほうの控えがある', /端末/.test(s['todo.kept']), true); });
  await T(async () => { const c = {}, s = {}, a = await on(c, {}); a.T.add('クラウド'); await adv(4000); const b = open(c, s, { user: 'A' }); b.T.add('端末'); b.T.loggedIn('fb:A', 'A'); await adv(1000); b.pick(0); await adv(5000); eq('1.「このデバイス」を選んだ', cl(c), '端末'); eq('8. クラウドの控えがある', /クラウド/.test(s['todo.kept']), true); });
  await T(async () => { const c = {}, s = {}; let p = await on(c, s); p.T.add('大事'); await adv(4000); p.kill(); s['todo.state'] = '{broken'; p = open(c, s, { user: 'A' }); await adv(9000); eq('2. 端末の記録がこわれた', cl(c) + '|' + p.T.t(), '大事|大事'); eq('2. こわれた文字も、とってある', s['todo.broken'], '{broken'); });
  await T(async () => { const c = {}, s = {}; let p = await on(c, s); p.T.add('大事'); await adv(4000); p.kill(); delete s['todo.state']; p = open(c, s, { user: 'A' }); await adv(9000); eq('2. 端末の記録だけ消えた', cl(c) + '|' + p.T.t(), '大事|大事'); });
  await T(async () => { const c = {}, s = {}; let p = await on(c, s); p.T.add('大事'); await adv(4000); p.kill(); const j = JSON.parse(s['todo.state']); j.v = 2; const v2 = s['todo.state'] = JSON.stringify(j); p = open(c, s, { user: 'A' }); p.T.add('古い版で書いた'); await adv(9000); eq('2. 新しい版の記録には、さわらない', cl(c) + '|' + (s['todo.state'] === v2), '大事|true'); });
  for (const frozen of [false, true]) await T(async () => { const c = {}, s = {}, a = await on(c, s), b = open(c, s, { user: 'A', frozen }); await adv(5000); a.show(); await adv(3000); a.T.add('新しい記録'); await adv(4000); b.T.refresh(); await adv(4000); b.kill(); a.kill(); const n = open(c, s, { user: 'A' }); await adv(5000); eq(`3. 古いタブが新しい記録を消さない（合図${frozen ? 'なし' : 'あり'}）`, cl(c) + '|' + n.T.t(), '新しい記録|新しい記録'); });
  await T(async () => { const s = {}, a = open({}, s, {}), b = open({}, s, { frozen: true }); await adv(10); a.T.add('A1'); b.T.refresh(); await adv(100); eq('3. ログインなしの2つのタブ', JSON.parse(s['todo.state']).quests[2].title + '|' + b.T.t(), 'A1|A1'); b.T.add('B1'); await adv(100); eq('3. 取りこんだあとの変更は残る', JSON.parse(s['todo.state']).quests.slice(2).map((q) => q.title).join(), 'A1,B1'); });
  await T(async () => { const c = {}, s = {}, a = await on(c, s); a.T.add('Aの秘密'); await adv(4000); const b = open(c, s, { user: 'A' }); await adv(4000); a.o.frozen = true; await out(b); b.o.user = 'B'; b.T.loggedIn('fb:B', 'B'); await adv(5000); a.T.refresh(); await adv(5000); a.kill(); b.kill(); const n = open(c, s, { user: 'B' }); await adv(6000); eq('3・4. 人が変わったあと、古いタブがさわっても', `${cl(c, 'A')}|${cl(c, 'B')}|${n.T.t()}`, 'Aの秘密||'); });
  await T(async () => { const c = {}, s = {}, p = await on(c, s); p.T.add('Aの秘密'); await adv(4000); p.o.net = false; p.T.add('Aの未送信'); await adv(3000); await out(p); p.o.net = true; p.o.user = 'B'; p.T.loggedIn('fb:B', 'B'); await adv(5000); eq('4. 次の人の保存先に、前の人の記録が入らない', cl(c, 'B') + '|' + p.T.t(), '|'); p.T.add('Bの'); await adv(4000); await out(p); p.o.user = 'A'; p.T.loggedIn('fb:A', 'A'); await adv(8000); eq('4. もどってきたら、送れていなかった分も残っている', `${p.T.t()}|${cl(c, 'A')}|${cl(c, 'B')}`, 'Aの秘密,Aの未送信|Aの秘密,Aの未送信|Bの'); eq('4. 窓は出ない', p.ask(), ''); });
  await T(async () => { const c = {}, s2 = {}, a = await on(c, {}); a.T.add('X'); await adv(4000); let b = await on(c, s2); b.kill(); a.T.add('a2'); await adv(4000); b = open(c, s2, { user: 'A', lat: 1500 }); await adv(700); b.T.add('すぐ書いた'); await adv(8000); eq('5. 開いてすぐの変更を、だまって消さない', b.ask() !== '' && b.T.t(), 'X,すぐ書いた'); });
  await T(async () => { const c = {}, s2 = {}, a = await on(c, {}); a.T.add('X'); await adv(4000); let b = await on(c, s2); b.kill(); a.T.add('a2'); await adv(4000); W.now += 864e5; b = open(c, s2, { user: 'A', net: false }); await adv(5000); b.o.net = true; b.show(); await adv(3000); eq('5・6. 圏外で開いただけなら、聞かずにそろえる', b.ask() + '|' + b.T.t(), '|X,a2'); });
  await T(async () => { const c = {}, s = {}; let p = await on(c, s); p.T.add('X'); p.o.loseReply = true; p.hide(); await adv(1000); p.kill(); p = open(c, s, { user: 'A' }); await adv(6000); eq('6. 閉じる時の保存（返事が聞けなかった）', p.ask() + '|' + p.T.t() + '|' + cl(c), '|X|X'); });
  await T(async () => { const c = {}, p = await on(c, {}); p.o.user = null; p.T.add('切れた後'); await adv(4000); eq('7. ログイン切れを知らせる', p.log.some((l) => /期限/.test(l)), true); p.o.user = 'A'; p.T.loggedIn('fb:A', 'A'); await adv(6000); eq('7. 入りなおしたら、続きから', p.ask() + '|' + cl(c), '|切れた後'); });
  await T(async () => { const c = {}, p = await on(c, {}); p.T.st.notes = [{ text: 'あ'.repeat(4e5) }]; p.T.save(); await adv(9000); eq('7. 大きすぎる時は知らせる', p.log.filter((l) => /大きすぎ/.test(l)).length, 1); });
  await T(async () => { const c = {}, s2 = {}, a = await on(c, {}); a.T.add('X'); await adv(4000); const b = await on(c, s2); b.o.net = false; b.T.add('bで'); a.T.add('aで'); await adv(4000); b.o.net = true; b.show(); await adv(3000); a.T.add('aでさらに'); await adv(4000); b.pick(0); await adv(4000); eq('8. 選んでいる間に別の端末がしまったら、もう一度聞く', (b.ask() !== '') + '|' + cl(c), 'true|X,aで,aでさらに'); });
  await T(async () => { const c = {}, a = await on(c, {}); a.T.add('X'); await adv(4000); const b = open(c, {}, { user: 'A' }); b.T.st.deco = [{ id: '家' }]; b.T.save(); b.T.loggedIn('fb:A', 'A'); await adv(4000); eq('9. 飾りだけの端末も「記録あり」', b.ask() !== '', true); });
  await T(async () => { const c = {}, b0 = await on(c, {}); b0.T.add('X'); await adv(4000); W.now += 3 * 864e5; const b = open(c, {}, { user: 'A' }); b.T.loggedIn('fb:A', 'A'); await adv(4000); eq('9. はじめのままの端末には、聞かない', b.ask() + '|' + b.T.t(), '|X'); });
  await T(async () => { const c = {}, p = await on(c, {}, { lat: 3000 }); p.T.add('X'); await adv(3000); p.T.add('保存中のY'); await adv(20000); eq('10. しまっている間の変更も届く', cl(c), 'X,保存中のY'); });
  await T(async () => { const c = {}, p = await on(c, {}); p.o.loseReply = true; p.T.add('X'); await adv(4000); p.o.loseReply = false; p.T.add('Y'); await adv(90000); eq('10. 返事が来なくても、止まったままにならない', cl(c) + '|' + p.ask(), 'X,Y|'); });
  await T(async () => { const c = {}, s = {}; const p = await on(c, s); p.T.add('X'); await adv(4000); p.o.full = true; p.T.add('Y'); await adv(4000); eq('11. 端末がいっぱい：保存先には届く・知らせる', cl(c) + '|' + p.log.some((l) => /このデバイスに保存できません/.test(l)), 'X,Y|true'); p.kill(); const n = open(c, s, { user: 'A' }); await adv(6000); eq('11. 次に開いても、古い記録で上書きしない', cl(c), 'X,Y'); });
  await T(async () => { const c = {}, p = await on(c, {}); p.T.add('X'); await adv(4000); p.o.lat = 1000; p.T.syncPull(); await adv(100); p.T.add('Y'); p.T.syncPush(); await adv(6000); eq('古い返事で、巻きもどらない', p.T.t() + '|' + cl(c), 'X,Y|X,Y'); });
  console.log(bad ? `\n${bad} 個だめ` : '\n全部 OK'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
