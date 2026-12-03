// usage: node tap.js x y  -> real CDP touch tap on 390x844, reports panel state
const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const [x, y] = process.argv.slice(2).map(Number);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  if (process.env.RM) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(BASE);
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  const pick = await p.evaluate(([x, y]) => __benchPick(x, y), [x, y]);
  await p.touchscreen.tap(x, y);
  await p.waitForTimeout(+process.env.WAITMS || 2500);
  console.log('pick', pick, 'panel', await p.evaluate(() => (window.__panelOpenId && __panelOpenId()) + ' panels=' + document.querySelectorAll('.panel').length));
  await b.close();
})();
