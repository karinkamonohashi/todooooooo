// クエストのクリアの試験：掲示板・ホームの紙・ホームのチェック箱から、本当に消えて記録が残るか、元にもどせるか
// 使い方：python3 design/island-editor/tools/build-pwa.py のあとに node tests/clear.test.cjs（playwright が要る）
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../dist-pwa'), TYPE = { '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(DIR, u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPE[path.extname(u)] || 'application/octet-stream'); r.end(d); }); });
let bad = 0; const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? '○' : '×'} ${name}${ok ? '' : `：${JSON.stringify(got)}（ほしいのは ${JSON.stringify(want)}）`}`); };
srv.listen(0, 'localhost', async () => {
  const br = await chromium.launch(), url = `http://localhost:${srv.address().port}/test/`;
  await Promise.all([['スマホ', 390, 844], ['パソコン', 1440, 900]].map(async ([n, width, height]) => {
    const p = await (await br.newContext({ viewport: { width, height }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(url); await p.waitForFunction(() => window.__todo && __todo.E && __todo.E.S, null, { timeout: 30000 }); await p.waitForTimeout(1500);
    const Q0 = await p.evaluate(() => JSON.stringify(__todo.st.quests));
    const reset = (page) => p.evaluate(([q, page]) => { const s = __todo.st; s.quests = JSON.parse(q); s.log = []; s.cleared = []; delete s.undo; __todo.go(page); }, [Q0, page]);
    const now = () => p.evaluate(() => { const s = __todo.st; return { page: __todo.E.S.name, left: s.quests.filter((q) => !q.done).map((q) => q.due), log: s.log.length }; });
    const act = (a, x) => p.evaluate(([a, x]) => __todo.ACT[a](x), [a, x]), ids = await p.evaluate(() => __todo.st.quests.map((q) => [q.id, q.due]));
    for (const page of ['掲示板', 'ホーム']) for (const [id, due] of ids) { await reset(page); await act('card', id); await p.waitForTimeout(400); await act('clear'); await p.waitForTimeout(1600); eq(`${n}：${page}の紙からクリア（${due}）`, await now(), { page, left: ids.map((x) => x[1]).filter((d) => d !== due), log: 1 }); }
    if (n === 'パソコン') { await reset('ホーム'); await p.waitForTimeout(500); await act('check', ids[0][0]); await p.waitForTimeout(700); eq(`${n}：チェック箱でクリア`, (await now()).log, 1); await act('check', ids[0][0]); await p.waitForTimeout(500); eq(`${n}：もう一度押すと元にもどる`, await now(), { page: 'ホーム', left: ids.map((x) => x[1]), log: 0 }); }
    // 月の記録の棒：ためた★の量（★20で満タン。超えたら、一番多いものが満タン）。休みと先月の分は入れない
    const bars = (m) => p.evaluate((m) => { const s = __todo.st, t = s.today, ym = t.slice(0, 7); s.log = Object.entries(m).flatMap(([genre, n]) => Array.from({ length: Math.ceil(n / 5) }, (_, i) => ({ id: genre + i, date: t, title: 'a', genre, star: Math.min(5, n - i * 5) }))).concat({ id: 'old', date: '2020-01-01', title: 'a', genre: 'work', star: 8 }, { id: 'rest', date: t, title: 'a', genre: 'rest', star: 8 }); s.jm = ym; s.jsel = t; __todo.go('冒険日誌'); return __todo.E.S.objs.filter((o) => typeof o.val === 'number').map((o) => Math.round(o.val)); }, m);
    eq(`${n}：月の棒（記録なし）`, await bars({}), [0, 0, 0, 0, 0, 0, 0]);
    eq(`${n}：月の棒（1つだけ）`, await bars({ work: 3 }), [15, 0, 0, 0, 0, 0, 0]);
    eq(`${n}：月の棒（ほかを足しても縮まない）`, await bars({ work: 10, study: 10 }), [50, 50, 0, 0, 0, 0, 0]);
    eq(`${n}：月の棒（20を超えた月）`, await bars({ work: 40, study: 20 }), [100, 50, 0, 0, 0, 0, 0]);
    eq(`${n}：エラーなし`, errs, []);
  }));
  console.log(bad ? `${bad} 個だめ` : '全部 OK'); process.exit(bad ? 1 : 0);
});
