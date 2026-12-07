// 送ってもらったページ（user_pages.json）＋ お手本のクエストクリア → app-pages.js（アプリのひな形）
// 使い方: node tools/mkapppages.js <user_pages.json>
const fs = require('fs'), path = require('path');
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
// 島の拡大（送ったデータに入っていないときは、3つ目の引数で。例: 1.625）
if (process.argv[3]) src.app.zoom = { ...(src.app.zoom || {}), phone: +process.argv[3] };
global.window = {}; require(path.join(__dirname, '..', 'pages.js'));
let n = 0; const uid = () => 'k' + (n++).toString(36);
const clear = window.ISE_ALL_SAMPLES(uid).find((p) => p.name === 'お手本：クエストクリア');
const RENAME = { 'お手本：ごほうびショップ': 'ショップ', 'お手本：クエスト掲示板': '掲示板', 'お手本：クエストを書く': 'クエストを書く', 'お手本：ホーム': 'ホーム', 'お手本：クエストクリア': 'クエストクリア' };
const pages = [...src.pages, { ...clear, device: 'phone' }].map((P) => {
  P = JSON.parse(JSON.stringify(P)); P.name = RENAME[P.name] || P.name;
  P.objs.forEach((o) => { if (o.link) o.link = RENAME[o.link] || o.link; delete o.at; });
  return P;
});
const out = '/* 冒険日誌 Todooo のひな形（島づくりエディタから送ってもらった6ページ ＋ クエストクリア）。tools/mkapppages.js で作る */\nwindow.TODO_PAGES = ' + JSON.stringify({ pages, app: src.app }) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'app-pages.js'), out);
console.log(pages.map((p) => p.name).join(', '), out.length);
