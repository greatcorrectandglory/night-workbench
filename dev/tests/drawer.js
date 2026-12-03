const { chromium } = require('playwright-core');
const BASE = process.env.BASE || 'http://127.0.0.1:8400/';   // python3 -m http.server 8400
const OUT = process.env.OUT || './shots/'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const [W, H] = [+process.argv[2] || 1280, +process.argv[3] || 800]; const mob = W < 700;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob });
  const logs = []; p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.body.classList.contains('bench-ok'), null, { timeout: 90000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => openApp('projects'));
  await p.waitForFunction(() => { const w = document.querySelector('.panel.m-drawer'); return w && !w.classList.contains('pre'); }, null, { timeout: 60000, polling: 10 });
  const set = (tw, tc) => p.evaluate(([tw, tc]) => { const as = document.getAnimations().filter(a => a.transitionProperty); as.forEach(a => { a.pause(); a.currentTime = a.transitionProperty === 'clip-path' ? tc : tw; }); return as.map(a => a.transitionProperty + '@' + (a.effect.target.className||'')).join(', ') + ' shut=' + document.querySelector('.m-drawer').classList.contains('dr-shut'); }, [tw, tc]);
  await p.waitForTimeout(700);
  await p.evaluate(() => { const w = document.querySelector('.m-drawer'); w.querySelector('.dr-walls').style.transition = 'none'; w.classList.add('dr-shut'); });
  console.log('A', await set(230, 0)); await p.screenshot({ path: `${OUT}dr-a-${W}.png`, timeout: 120000 });
  await p.evaluate(() => { const w = document.querySelector('.m-drawer'); w.classList.remove('dr-shut'); w.querySelector('.dr-walls').style.clipPath = 'inset(45% 0 0 0)'; });
  console.log('B', await set(1000, 330)); await p.screenshot({ path: `${OUT}dr-b-${W}.png`, timeout: 120000 });
  await p.evaluate(() => { document.getAnimations().filter(a => a.transitionProperty).forEach(a => a.finish()); const d = document.querySelector('.dr-walls'); d.style.clipPath = ''; d.style.transition = ''; });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}dr-c-${W}.png`, timeout: 120000 });
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('.panel') && document.querySelector('.panel').style.transform, null, { timeout: 60000, polling: 10 }).catch(()=>{});
  await p.waitForTimeout(3000);
  console.log('after', await p.evaluate(() => ({ panels: document.querySelectorAll('.panel').length, back: document.querySelectorAll('.pback').length, focus: __benchCam().focus })));
  console.log(logs.join('\n')); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
