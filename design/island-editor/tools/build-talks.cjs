// セリフの原稿（design/lines/talks.json）から、アプリが読む talks.js を作る
// 使い方：node design/island-editor/tools/build-talks.cjs   （原稿を直したら走らせる。読めない条件や長すぎる行があれば止まる）
const fs = require('fs'), path = require('path');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../../lines/talks.json'), 'utf8')), WD = '日月火水木金土', bad = [];
const SEASON = { 春: 'spring', 夏: 'summer', 秋: 'autumn', 冬: 'winter' };
const days = (s) => { const o = new Set(); s.split('・').forEach((p) => { const [a, b] = p.replace(/曜/g, '').split('〜').map((x) => WD.indexOf(x)); for (let i = a; ; i = (i + 1) % 7) { o.add(i); if (b === undefined || i === b) break; } }); return [...o].sort(); };
const num = (s) => +s.replace('半', '') + (/半$/.test(s) ? 0.5 : 0);
// 条件の言葉を読む。d：曜日、h：時間、s：季節、need：いる人・ようす、g：前の話からの日数、after：先に済んでいる話
function parse(t) {
  const r = { need: [] }; let c = t.cond || ''; const eat = (re, f) => { c = c.replace(re, (...m) => { f(...m); return ''; }); };
  // クエストが終わった時・貼った時だけの条件。q：g ジャンル、star ちょうどその★、min その★から、n 今日の何個目から、rep くり返し、late しめきりを過ぎた、sleep 相棒が寝ている
  if (t.scene === 'clear' || t.scene === 'post') { const q = {}; eat(/★(\d)の時/, (_, n) => (q.star = +n)); eat(/★(\d)から/, (_, n) => (q.min = +n)); eat(/今日(\d)つ目から/, (_, n) => (q.n = +n)); eat(/くり返しの時/, () => (q.rep = 1)); eat(/しめきりを過ぎた時/, () => (q.late = 1)); eat(/寝ている時/, () => (q.sleep = 1));
    eat(/(仕事|勉強|暮らし|健康|交流|趣味|休み)の時/, (_, g) => (q.g = { 仕事: 'work', 勉強: 'study', 暮らし: 'life', 健康: 'body', 交流: 'people', 趣味: 'hobby', 休み: 'rest' }[g])); if (Object.keys(q).length) r.q = q; }
  if (t.scene === 'back') eat(/1か月ぶり/, () => (r.q = { long: 1 }));
  eat(/日曜の「娘の旦那」が4回目まで済んだあと/, () => (r.after = 'sun-visit-16')); eat(/土曜の「桶の水」のあと/, () => (r.after = 'sat-visit-04')); eat(/1回だけ|1回目|寝ている時間は出さない|船が来る前|釣りの人が帰ったあと/g, () => {});
  eat(/前の話から(\d+)日以上/, (_, n) => (r.g = +n)); eat(/前の話のあと、次の|前の話の次の/, () => (r.g = 1)); eat(/曜から/, () => (c += '')); // 「日曜から」は曜日だけ見る
  if (/前の話/.test(t.cond) && r.g === 1) c = c || ''; // 曜日は下で
  eat(/相棒がまきを運んでいる時/, () => r.need.push('work')); eat(/相棒が近くにいる時|相棒が外にいる時|外にいる時/, () => r.need.push('out'));
  eat(/弓の人がいる時/, () => r.need.push('archer')); eat(/修道士さんがいる時/, () => r.need.push('monk')); eat(/釣りの人がいる時/, () => r.need.push('fisher'));
  eat(/冬以外/, () => (r.s = ['spring', 'summer', 'autumn'])); eat(/秋と冬/, () => (r.s = ['autumn', 'winter'])); eat(/[春夏秋冬]/, (m) => (r.s = [SEASON[m]]));
  if (c === '日曜の15〜18時か月曜') { r.or = [{ d: [0], h: [[15, 18]] }, { d: [1] }]; c = ''; }
  const h = []; eat(/(\d+半?)時?(半)?〜(\d+)時(半|台)?/g, (_, a, a2, b, b2) => h.push([num(a) + (a2 ? 0.5 : 0), +b + (b2 === "半" ? 0.5 : b2 ? 1 : 0)])); eat(/(\d+)時台/g, (_, a) => h.push([+a, +a + 1]));
  eat(/昼すぎ/, () => h.push([12, 15])); eat(/昼まで/, () => h.push([5, 12])); eat(/夕方/, () => h.push([16, 19])); eat(/昼/, () => h.push([11, 16])); eat(/朝/, () => h.length || h.push([5, 10])); if (h.length) r.h = h;
  eat(/([日月火水木金土]曜?(?:[・〜][日月火水木金土]曜?)*)(?:か([日月火水木金土])曜)?/, (_, a, b) => (r.d = [...new Set([...days(a), ...(b ? [WD.indexOf(b)] : [])])].sort()));
  if (c.replace(/から|[、。のか]/g, '')) bad.push(`${t.id}：条件が読めない「${t.cond}」→ 残り「${c}」`);
  return r;
}
const out = [], last = {};
D.talks.forEach((t) => {
  const c = parse(t), m = /^(.+?)[　 ](\d+)話め$/.exec(t.layer), l = t.layer === '何度でも' ? 0 : m || /1回だけ/.test(t.cond) ? 2 : 1, o = { i: t.id, s: t.scene, l };
  if (m) { o.k = m[1]; o.n = +m[2]; if (o.n > 1) { o.p = last[m[1]]; o.g = c.g || 1; if (!o.p) bad.push(`${t.id}：前の話がない`); } last[m[1]] = t.id; } else if (!l === false && !/14日/.test(t.layer) && l === 1) bad.push(`${t.id}：くり返しの決まりが読めない「${t.layer}」`);
  if (c.after) { o.p = c.after; o.g = 1; }
  ['d', 'h', 's', 'or'].forEach((k) => c[k] && (o[k === 's' ? 'se' : k] = c[k]));
  if (t.scene !== 'diary' && !/^pal-/.test(t.id) && t.lines.some((x) => x.who === 'pal') && !c.need.includes('work')) c.need.push('out'); // ほかの人との会話に相棒が出るのは、外にいる時だけ
  if (c.q) o.q = c.q;
  if (c.need.length) o.need = [...new Set(c.need)];
  t.lines.forEach((x) => x.t.split('\n').forEach((s, i) => { if (s.length > 14 || i > 1) bad.push(`${t.id}：長い「${s}」`); }));
  o.x = t.lines.map((x) => [x.who, x.face || '', x.t]); out.push(o);
});
const ids = out.map((x) => x.i); ids.forEach((x, i) => ids.indexOf(x) !== i && bad.push(`${x}：同じ id`)); out.forEach((x) => x.p && !ids.includes(x.p) && bad.push(`${x.i}：先の話 ${x.p} がない`));
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(__dirname, '../talks.js'), `// 自動で作る。直す時は design/lines/talks.json を直して tools/build-talks.cjs を走らせる
// i：名前 s：場面 l：0 何度でも・1 14日に1回・2 1回だけ k,n：続きの話 p,g：先の話と日数 d：曜日 h：時間 se：季節 need：いる人 q：クエストの条件 x：[だれ, 顔, ことば]
const TALKS = [
${out.map((x) => '  ' + JSON.stringify(x) + ',').join('\n')}
];
`);
console.log(`talks.js：${out.length}本`);
