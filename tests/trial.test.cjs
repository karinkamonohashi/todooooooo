// お試しモード（設定の「時間を変える」）の試験：本物の記録と保存先にさわらないか、終わると元にもどるか
// 使い方：python3 design/island-editor/tools/build-pwa.py のあとに node tests/trial.test.cjs（playwright が要る）
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../dist-pwa'), TYPE = { '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html' }, SHOT = process.env.SHOT;
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(DIR, u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPE[path.extname(u)] || 'application/octet-stream'); r.end(d); }); });
srv.listen(0, 'localhost', async () => {
  const br = await chromium.launch(); let bad = 0;
  await Promise.all([[390, 844, 'スマホ'], [1440, 900, 'パソコン']].map(async ([w, h, nm]) => {
    const p = await (await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })).newPage(), errs = [], calls = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('request', (q) => /\/api\/|firestore/.test(q.url()) && calls.push(q.url()));
    const ok = (t, v) => { if (!v) bad++; console.log(`${v ? '○' : '×'} ${nm}：${t}`); }, ready = async () => { await p.waitForFunction(() => window.__todo && __todo.E && __todo.E.S && __todo.E.S.objs.length); await p.waitForTimeout(1800); };
    const ls = (k) => p.evaluate((x) => localStorage.getItem(x), k), tap = async (t) => { const a = await p.evaluate((x) => { const o = __todo.E.S.objs.find((q) => q.on === 'ovBtn' && q.text === x); return o ? o.arg : null; }, t); if (a === null) throw new Error('ボタンがない：' + t); await p.evaluate((i) => __todo.ACT.ovBtn(i), a); }, shot = (n) => SHOT && p.screenshot({ path: `${SHOT}/try-${w}-${n}.png` });
    try {
      await p.goto(`http://localhost:${srv.address().port}/`); await ready();
      await p.evaluate(() => { __todo.st.quests.push({ id: 'k', title: '今日だけの用事', due: 'today', genre: 'work', star: 3, created: __todo.st.today }); __todo.refresh(); localStorage.setItem('todo.sync', JSON.stringify({ tok: 'fb:x', uid: 'x', base: 5, h: 'zz' })); });
      const real = await ls('todo.state'), day = await p.evaluate(() => __todo.st.today);
      await p.evaluate(() => __todo.ACT.settings()); await p.waitForTimeout(300); await shot(1); await tap('時間を変える'); await p.waitForTimeout(300); await shot(2);
      const nav = p.waitForNavigation(); await tap('始める'); await nav; await ready(); await p.waitForTimeout(1500); calls.length = 0;
      ok('始めると、時間を変える窓が開く', await p.evaluate(() => __todo.E.S.objs.some((o) => o.text === '次の日へ'))); await shot(3); const sync = await ls('todo.sync');
      for (let i = 0; i < 3; i++) await tap('次の日へ'); await tap('閉じる'); await p.waitForTimeout(400); await shot(4);
      ok('日付が3日進む', await p.evaluate((d) => (new Date(__todo.st.today) - new Date(d)) / 864e5 === 3, day)); ok('印が出る', await p.evaluate(() => __todo.E.S.objs.some((o) => /^お試し中/.test(o.text || ''))));
      ok('お試しの中では、今日だけの用事が消える', await p.evaluate(() => !__todo.st.quests.some((q) => q.id === 'k')));
      await p.reload(); await ready(); ok('開き直しても、お試しのまま', await p.evaluate((d) => __todo.st.today > d, day));
      ok('本物の記録はそのまま', (await ls('todo.state')) === real); ok('ログインの情報もそのまま', (await ls('todo.sync')) === sync); await p.waitForTimeout(2800); ok('保存先にさわらない', !calls.some((u) => /sync|auth|firestore/.test(u)));
      await p.evaluate(() => __todo.ACT.settings()); await p.waitForTimeout(200); ok('お試し中は「すべて消す」とログインが出ない', await p.evaluate(() => !__todo.E.S.objs.some((o) => /^(すべて消す|ログイン|ログイン中)$/.test(o.text || '')))); await tap('閉じる');
      await p.evaluate(() => __todo.ACT.clock()); await p.waitForTimeout(200); await tap('お試しを終わる'); await p.waitForTimeout(300); await shot(5); const n2 = p.waitForNavigation(); await tap('終わる'); await n2; await ready(); await shot(6);
      ok('終わると、元の日付と記録にもどる', await p.evaluate((d) => __todo.st.today === d && __todo.st.quests.some((q) => q.id === 'k') && !__todo.E.S.objs.some((o) => /^お試し中/.test(o.text || '')), day));
      ok('お試しの記録が残らない', await p.evaluate(() => !Object.keys(localStorage).some((k) => /^todo\.(try|clock)/.test(k))));
    } catch (e) { bad++; console.log(`× ${nm}：${e.message.split('\n')[0]}`); }
    ok('エラーなし', !errs.length); if (errs.length) console.log(errs);
  }));
  console.log(bad ? `${bad} 個だめ` : '全部 OK'); process.exit(bad ? 1 : 0);
});
