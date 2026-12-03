const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const logs = []; p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  const st = () => p.evaluate(() => ({ panels: [...document.querySelectorAll('.panel')].map(w => w.className.replace('panel ','')), back: document.querySelectorAll('.pback').length, mode: document.body.dataset.pmode || '' }));
  for (const a of ['browser', 'about', 'projects', 'music', 'lab', 'quotes', 'writing']) {
    await p.evaluate(a => openApp(a), a); await p.waitForTimeout(6000); console.log(a, JSON.stringify(await st()));
  }
  await p.keyboard.press('Escape'); await p.waitForTimeout(4000); console.log('esc', JSON.stringify(await st()));
  console.log(logs.join('\n')); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
