// usage: node modes.js W H outprefix app1,app2,...
const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const [W, H, pre, list] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const mobile = +W < 700;
  const p = await b.newPage({ viewport: { width: +W, height: +H }, hasTouch: mobile, isMobile: mobile });
  const logs = [];
  p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  p.on('requestfailed', r => logs.push('REQFAIL: ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) logs.push('HTTP ' + r.status() + ': ' + r.url()); });
  p.on('console', m => { if (m.type() === 'error') logs.push('CONSOLE: ' + m.text()); });
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  for (const app of list.split(',')) {
    await p.evaluate(a => openApp(a), app);
    await p.waitForTimeout(+process.env.WAITMS || 5000);
    const st = await p.evaluate(() => { const w = document.querySelector('.panel'); const r = w.getBoundingClientRect(); return { cls: w.className, tf: w.style.transform, op: getComputedStyle(w).opacity, vis: getComputedStyle(w).visibility, r: [r.x, r.y, r.width, r.height].map(Math.round), back: document.querySelectorAll('.pback').length, mode: document.body.dataset.pmode, playing: window.mState && mState.playing }; });
    await p.screenshot({ path: pre + app + '.png', timeout: 120000 });
    if (app === 'about') { await p.evaluate(() => document.querySelector('.bd-turn').click()); await p.waitForTimeout(+process.env.WAITMS || 5000); await p.screenshot({ path: pre + app + '-back.png', timeout: 120000 }); }
    await p.keyboard.press('Escape');
    await p.waitForTimeout(3000);
    const after = await p.evaluate(() => ({ panels: document.querySelectorAll('.panel').length, back: document.querySelectorAll('.pback').length, mode: document.body.dataset.pmode || '', focus: __benchCam().focus }));
    console.log(app, JSON.stringify(st), 'AFTER', JSON.stringify(after));
  }
  console.log(logs.join('\n'));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
