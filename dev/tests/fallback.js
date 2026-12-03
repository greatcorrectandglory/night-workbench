const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const logs = []; p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await p.route('**/vendor/three.module.min.js', r => r.abort());
  await p.goto(BASE); await p.waitForTimeout(3500);
  console.log(await p.evaluate(() => document.body.className));
  for (const a of ['about', 'projects', 'browser']) {
    await p.evaluate(a => openApp(a), a); await p.waitForTimeout(1500);
    console.log(a, await p.evaluate(() => { const w = document.querySelector('.panel'); return w.className + ' op=' + getComputedStyle(w).opacity + ' vis=' + getComputedStyle(w).visibility; }));
    await p.screenshot({ path: OUT + 'fail-' + a + '.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(900);
    console.log('left', await p.evaluate(() => document.querySelectorAll('.panel,.pback').length));
  }
  console.log(logs.join('\n')); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
