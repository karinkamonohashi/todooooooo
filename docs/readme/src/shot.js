const { chromium } = require('playwright');
(async () => { const b = await chromium.launch();
  for (const n of ['light', 'dark']) { const p = await b.newPage({ viewport: { width: 1760, height: 800 }, deviceScaleFactor: +process.argv[2] || 1 });
    await p.goto('file://' + __dirname + '/' + n + '.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
    await p.screenshot({ path: n + '.png' }); }
  await b.close(); })();
