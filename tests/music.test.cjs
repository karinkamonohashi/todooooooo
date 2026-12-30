// 音楽の試験：どの順で押しても、オフにしたら必ず止まるか。アプリを閉じたら止まり、開いたら続きから鳴るか
// 使い方：python3 design/island-editor/tools/build-pwa.py のあとに node tests/music.test.cjs（playwright が要る）
// 本物の曲は鳴らさず、読みこみに時間がかかる「にせの Audio」で、いま鳴っている曲の数を数える
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../dist-pwa'), TYPE = { '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(DIR, u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPE[path.extname(u)] || 'application/octet-stream'); r.end(d); }); });
let bad = 0; const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? '○' : '×'} ${name}${ok ? '' : `：${JSON.stringify(got)}（ほしいのは ${JSON.stringify(want)}）`}`); };
const fake = () => {
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {}); // アプリの更新の仕組みは、この試験では動かさない
  window.SONGS = []; window.DELAY = 300; window.DENY = false;
  window.Audio = class { constructor(src) { this.src = src; this.volume = 1; this.paused = true; this.currentTime = 0; window.SONGS.push(this); }
    play() { this.paused = false; return new Promise((ok, ng) => setTimeout(() => { if (window.DENY) { this.paused = true; return ng(new Error('NotAllowedError')); } if (this.paused) return ng(new Error('AbortError')); ok(); }, window.DELAY)); }
    pause() { this.paused = true; } };
};
srv.listen(0, 'localhost', async () => {
  const br = await chromium.launch(), url = `http://localhost:${srv.address().port}/`;
  const run = async (name, f) => {
    const p = await (await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(fake); await p.goto(url); await p.waitForFunction(() => window.__todo && __todo.E && __todo.E.S, null, { timeout: 30000 }); await p.waitForTimeout(1200);
    const on = () => p.evaluate(() => window.SONGS.filter((a) => !a.paused).length), wait = (ms) => p.waitForTimeout(ms), tap = () => p.evaluate(() => __todo.ACT.music());
    const touch = () => p.evaluate(() => ['pointerdown', 'pointerup'].forEach((t) => document.body.dispatchEvent(new PointerEvent(t, { bubbles: true }))));
    const hide = (v) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await f({ p, on, wait, tap, touch, hide }); if (errs.length) eq(`${name}：エラーなし`, errs, []);
  };
  await Promise.all([
    run('ふつう', async ({ on, wait, tap }) => { await tap(); await wait(2200); eq('オンで1曲だけ鳴る', await on(), 1); await tap(); await wait(1500); eq('オフで止まる', await on(), 0); }),
    run('読みこみ中', async ({ on, wait, tap }) => { await tap(); await wait(50); await tap(); await wait(2500); eq('読みこみ中にオフにしても止まる', await on(), 0); }),
    run('最初の1回', async ({ p, on, wait, tap, touch }) => { await p.evaluate(() => { __todo.ACT.music(); }); await p.reload(); await p.waitForFunction(() => window.__todo && __todo.E && __todo.E.S); await wait(1000); eq('開いただけでは鳴らない', await on(), 0); await p.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await tap(); await p.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))); await wait(2500); eq('音ありで開いて、最初にオフを押しても止まる', await on(), 0); }),
    run('連打', async ({ on, wait, tap }) => { await tap(); await wait(2200); await tap(); await wait(100); await tap(); await wait(2500); eq('オフ→すぐオンでも1曲だけ', await on(), 1); await tap(); await wait(1500); eq('そのあとオフで全部止まる', await on(), 0); }),
    run('曲を変える', async ({ p, on, wait, tap }) => { await tap(); await wait(2200); for (const i of [1, 2, 3]) { await p.evaluate((i) => { __todo.openMusic(); __todo.ACT.ovBtn(i); }, i); await wait(120); } await wait(2500); eq('曲を続けて変えても1曲だけ', await on(), 1); await tap(); await wait(1500); eq('曲を変えたあとも、オフで止まる', await on(), 0); }),
    run('閉じる', async ({ p, on, wait, tap, hide }) => { await tap(); await wait(2200); await hide(true); await wait(200); eq('アプリを閉じたら止まる', await on(), 0); await hide(false); await wait(700); eq('開いたら、また鳴る', await on(), 1); await hide(true); await p.evaluate(() => { __todo.st.music = false; }); await hide(false); await wait(700); eq('オフにしてあれば、開いても鳴らない', await on(), 0); }),
    run('鳴らせない時', async ({ p, on, wait, touch }) => { await p.evaluate(() => { __todo.st.music = true; window.DENY = true; }); await touch(); await wait(800); await p.evaluate(() => { window.DENY = false; }); await touch(); await wait(800); eq('ブラウザに1回止められても、次にさわれば鳴る', await on(), 1); }),
  ]);
  console.log(bad ? `${bad} 個だめ` : '全部 OK'); process.exit(bad ? 1 : 0);
});
