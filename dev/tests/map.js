const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  console.log(await p.evaluate(() => {
    const out = [];
    for (const x of [260, 285, 300, 320, 340]) { let prev = null, start = 0, row = [];
      for (let y = 470; y <= 680; y += 3) { const k = __benchPick(x, y) || '-'; if (k !== prev) { if (prev) row.push(prev + ':' + start + '-' + (y - 3)); prev = k; start = y; } }
      row.push(prev + ':' + start + '-680'); out.push('x' + x + ' ' + row.join(' ')); }
    // badge & ledger area
    const cnt = {}; for (let x = 0; x < 390; x += 3) for (let y = 450; y < 700; y += 3) { const k = __benchPick(x, y); if (k) cnt[k] = (cnt[k] || 0) + 1; }
    out.push('area(px^2/9): ' + JSON.stringify(cnt));
    return out.join('\n'); }));
  await b.close();
})();
