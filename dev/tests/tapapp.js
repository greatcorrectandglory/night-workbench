const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const logs = []; p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  await p.waitForTimeout(2500);
  const cdp = await p.context().newCDPSession(p);
  for (const app of process.argv.slice(2)) {
    const r = await p.evaluate(a => __benchRectFor(a), app);
    const pts = { projects: [300, 590], files: [300, 615], ledger: [245, 559], about: [27, 535] }; const [x, y] = pts[app] || [r.x + r.w / 2, r.y + r.h / 2];
    const pk = await p.evaluate(([x, y]) => __benchPick(x, y) + '/' + __benchPickNear(x, y), [x, y]);
    await p.touchscreen.tap(x, y);
    await p.waitForTimeout(12000);
    const st = await p.evaluate(() => { const w = document.querySelector('.panel'); return w ? w.className + ' op=' + getComputedStyle(w).opacity + ' shut=' + w.classList.contains('dr-shut') : 'NO PANEL'; });
    console.log(app, pk, [x, y].map(Math.round), st);
    await p.keyboard.press('Escape');
    let prev = null, t0 = Date.now();
    for (;;) { await p.waitForTimeout(1500); const c = await p.evaluate(() => { const c = __benchCam(); return JSON.stringify([c.focus, c.pos.map(v => v.toFixed(3))]); }); if (c === prev && !JSON.parse(c)[0]) break; prev = c; if (Date.now() - t0 > 90000) { console.log('NOT SETTLED', c); break; } }
    console.log('  settled after', Date.now() - t0, 'ms');
  }
  console.log(logs.join('\n')); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
