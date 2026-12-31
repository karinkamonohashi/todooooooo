// セリフの試験：1年ぶんの時間を早送りして話しかけ、出てはいけない時に出ないか、全部のセリフがいつかは出るかを見る
// 使い方：python3 design/island-editor/tools/build-pwa.py のあとに node tests/talks.test.cjs（playwright が要る）
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../dist-pwa'), TYPE = { '.js': 'text/javascript', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(DIR, u), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPE[path.extname(u)] || 'application/octet-stream'); r.end(d); }); });
srv.listen(0, 'localhost', async () => {
  const br = await chromium.launch(), p = await (await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/test/`); await p.waitForFunction(() => window.__todo && __todo.E && __todo.E.S, null, { timeout: 30000 }); await p.waitForTimeout(800);
  const R = await p.evaluate(() => {
    const T = __todo, real = Date.now.bind(Date); let at = new Date(2027, 0, 3, 0, 10).getTime(); Date.now = () => at; T.st.said = {}; T.st.inbox = [];
    const ng = [], day = {}, count = {}, bang = []; let papers = 0, clears = 0, taps = 0;
    const idOf = (ls) => { const t = ls.map((l) => l.t); return T.TALKS.filter((k) => k.x.every((x, i) => t.includes(x[2]))).map((k) => k.i); };
    const key = (id) => T.st.today + id;
    for (let d = 0; d < 364; d++) {
      const rest = d % 10 === 4;
      for (const h of [0.2, 5.2, 6.7, 8, 9.2, 10.3, 11.6, 12.4, 13.5, 14.5, 15.2, 16.2, 16.7, 17.7, 18.3, 19.2, 20.3, 21.2, 22.3, 23.5]) {
        const b = new Date(2027, 0, 3 + d); at = b.getTime() + h * 36e5; T.rollover(); T.st.inbox = []; if (h > 5) { if (rest) T.st.restDays[T.st.today] = true; } T.refresh();
        if (h === 11.6 && d % 30 === 6) T.st.back = d % 60 === 6 ? 'long' : 'week';
        const asleep = h < 6.5, out = T.palOut();
        if (h === 12.4 && !rest) { T.st.cleared = [{ id: 'x', title: 'x', genre: 'work', star: 3 }]; clears++; T.refresh(); if (T.E.S.objs.some((o) => /^newsBang/.test(o.uid))) bang.push(T.st.today); }
        if (d % 3 === 1 && h < 11 && h > 5) continue; if (d % 3 === 2 && h < 16 && h > 5) continue; // 昼や夕方にはじめて開く日も作る
        if (h === 12.4 && d % 5 === 0) idOf(T.pickTalk(['poke'])).forEach((i) => (day[i] = 1)); // つつき続けた時
        const v = T.visitNow();
        for (const [who, f] of [['pal', () => T.nextLines()], ['v', () => (v ? T.visitLines(v) : [])], ...Array(h === 17.7 || h === 18.3 ? 6 : 1).fill(['pal', () => T.nextLines()])]) { // ときどき、何度もつつく
          const before = { ...T.st.said }, ls = f(), ids = Object.keys(T.st.said).filter((k) => T.st.said[k] !== before[k]); if (!ls.length) continue; taps++;
          if (ls.some((l) => l.f === undefined || !l.t)) ng.push('空の行 ' + JSON.stringify(ls));
          const say = ls.filter((l) => l.f && !/^v-|goblin/.test(l.f));
          if (who === 'v' && say.length && !out) ng.push(`${T.st.today} ${h} 相棒がいないのに会話に出た ${ids}`);
          if (asleep && who === 'pal' && !idOf(ls).some((i) => /^pal-sleep/.test(i))) ng.push(`${h} 寝ているのに話した ${ls[0].t}`);
          if (rest && h > 7 && who === 'pal' && !idOf(ls).some((i) => /^pal-(rest|poke)/.test(i))) ng.push(`${h} 休みの日なのに ${ls[0].t}`);
          for (const i of ids) { const t = T.TALKS.find((x) => x.i === i); count[i] = (count[i] || 0) + 1; if (before[i]) { const g = (new Date(T.st.today) - new Date(before[i])) / 864e5; if (t.l === 2 || g < 14) ng.push(`${i} が${g}日でまた出た`); } if (t.s === 'paper') papers++; }
          idOf(ls).forEach((i) => { day[i] = 1; });
        }
      }
    }
    // クエストが終わった時の一言：いろいろなクエストと時間で、必ず何か言うか・★やジャンルに合わない事を言わないか
    for (let i = 0, prev = ''; i < 6000; i++) {
      const h = [0.5, 3, 5.5, 8, 11, 14, 18, 22, 23.5][i % 9], g = ['work', 'study', 'life', 'body', 'people', 'hobby', 'rest', 'other', 'work', 'life', 'study'][i % 11], star = g === 'rest' ? 0 : 1 + (i % 8), rep = i % 5 === 0, late = i % 13 === 0; at = new Date(2028, 0, 3).getTime() + h * 36e5; T.rollover();
      T.st.log = Array(1 + (i % 6)).fill({ date: T.st.today, genre: 'work' }); const w = T.clearTalk({ genre: g, star, rep, late }), t = w && T.TALKS.find((x) => x.s === 'clear' && x.x[0][2] === w[0].t), q = (t && t.q) || {};
      if (!t) { ng.push(`クリアで何も言わない ${h} ${g}`); continue; } day[t.i] = 1; if (t.i === prev) ng.push(`続けて同じ一言 ${t.i}`); prev = t.i;
      if (!!q.sleep !== h < 6.5 || (q.g && q.g !== g) || (g === 'rest' && !q.g && !q.sleep) || (q.star && q.star !== star) || (q.rep && !rep) || (h > 6.5 && g !== 'rest' && !!q.late !== late) || (q.n && T.st.log.length < q.n)) ng.push(`合わない一言 ${h} ${g} ★${star} ${w[0].t}`);
      if (/がんばれ|頑張れ|できるよ|さすが|ね〜|よ〜|次は|早くし/.test(w.map((l) => l.t).join(''))) ng.push(`言わない言葉 ${w[0].t}`);
    }
    // いつもの用事：7日で2回目までは言う、3回目からは言わない（1日あいても同じ）
    { at = new Date(2028, 0, 5).getTime() + 14 * 36e5; T.rollover(); const on = (...ds) => (T.st.log = ds.map((d) => ({ date: d, qid: 'x', genre: 'life' })), !!T.clearTalk({ genre: 'life', star: 3, rep: true, qid: 'x' })); if (!on('2028-01-05') || !on('2028-01-04', '2028-01-05') || on('2028-01-03', '2028-01-04', '2028-01-05') || on('2028-01-01', '2028-01-03', '2028-01-05')) ng.push('毎日の用事の3日目'); }
    // 大変そうなクエストを貼った時：★7から、1日1回、寝ている時間は出ない
    for (const [h, star, want] of [[14, 6, 0], [14, 7, 1], [15, 8, 0], [3, 8, 0]]) { at = new Date(2028, 0, 4).getTime() + h * 36e5; T.rollover(); if (h !== 15) T.st.postSaid = ''; const w = T.postTalk(star); if (!!w !== !!want) ng.push(`貼った時 ${h}時 ★${star}`); if (w) T.TALKS.filter((x) => x.s === 'post').forEach((x) => (day[x.i] = 1)); }
    return { ng: ng.slice(0, 12), n: ng.length, never: T.TALKS.filter((t) => !day[t.i] && !['diary', 'letter'].includes(t.s)).map((t) => t.i), once: Object.entries(count).filter(([i, n]) => T.TALKS.find((t) => t.i === i).l === 2 && n > 1), taps, bang: bang.length, size: JSON.stringify(T.st.said).length };
  });
  console.log(JSON.stringify(R, null, 1)); const bad = R.n + R.never.length + R.once.length + R.bang + errs.length; if (errs.length) console.log(errs);
  console.log(bad ? `${bad} 個だめ` : '全部 OK'); process.exit(bad ? 1 : 0);
});
