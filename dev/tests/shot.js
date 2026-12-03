// usage: node shot.js out.png W H [hash] [actions-json]
const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const [out, W, H, hash = '', acts = '[]'] = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const mobile = +W < 700;
  const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const logs = [];
  if (process.env.RM) await page.emulateMedia({ reducedMotion: 'reduce' });
  page.on('console', m => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', r => logs.push('REQFAIL: ' + r.url()));
  await page.goto(BASE + hash, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.classList.contains('bench-ok') || document.body.classList.contains('bench-fail'), null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  for (const a of JSON.parse(acts)) {
    if (a.move) await page.mouse.move(a.move[0], a.move[1], { steps: 4 });
    if (a.click) await page.mouse.click(a.click[0], a.click[1]);
    if (a.eval) logs.push('EVAL: ' + JSON.stringify(await page.evaluate(a.eval)));
    if (a.wait) await page.waitForTimeout(a.wait);
  }
  await page.screenshot({ path: out, timeout: 120000 });
  logs.push('DIAG: ' + JSON.stringify(await page.evaluate(() => ({ cls: document.body.className, errs: (window.__C3D_DIAG || {}).errors, cam: window.__benchCam && window.__benchCam() }))));
  console.log(logs.filter(l => !/GPU stall|swiftshader|WebGL/i.test(l)).join('\n'));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
