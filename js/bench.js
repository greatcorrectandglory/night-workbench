/* night-workbench · bench.js
 * The 3D desk. Plain classic script (no build step); three.js arrives via the
 * importmap in index.html as a dynamic import('three').
 *
 * Talks to the page through a handful of globals that js/panels.js defines:
 *   openApp(id), closePanel(), __panelOpenId(), appById, APP_MODE, toast(msg), mState
 * and reads sample content from window.BENCH_DATA (js/content.js).
 * Exposes window.__bench*() helpers: __benchRectFor(app) is what lets a panel
 * grow out of the object it belongs to.
 */
window.C3D = (function () {
  'use strict';
  var handles = {}, threeP = null, THREE = null;
  var DATA = window.BENCH_DATA || {};
  var DIAG = { t0: Date.now(), events: [] };
  window.__C3D_DIAG = DIAG;
  function dlog(kind, data) {
    try {
      var e = { t: Date.now() - DIAG.t0, kind: kind };
      if (data) for (var k in data) e[k] = data[k];
      DIAG.events.push(e); if (DIAG.events.length > 200) DIAG.events.shift();
    } catch (err) {}
  }
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var MOBILE = !!(window.matchMedia && matchMedia('(max-width: 760px)').matches);
  /* addons live next to three.module.min.js; resolve against the page so the
     site also works from a sub-path (e.g. GitHub Pages /night-workbench/) */
  function vendorURL(f) { return new URL('vendor/' + f, document.baseURI).href; }

  function load() {
    if (!threeP) {
      threeP = import('three').then(function (m) { THREE = m; dlog('three-loaded', {}); return m; })
        .catch(function (e) { dlog('three-fail', { msg: String(e && e.message || e) }); return null; });
    }
    return threeP;
  }
  function newHandle(id, win, stage) {
    var h = { id: id, win: win || null, stage: stage || null, raf: 0, ro: null, listeners: [], extra: null, scene: null, renderer: null, camera: null };
    handles[id] = h; return h;
  }
  function startLoop(h, fn) {
    function tick(t) {
      h.raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (h.stage && !h.stage.clientWidth) return;
      h.frames = (h.frames || 0) + 1;
      fn(t / 1000);
    }
    h.raf = requestAnimationFrame(tick);
  }
  function observeSize(h, fn) {
    if (!window.ResizeObserver || !h.stage) return;
    h.ro = new ResizeObserver(function () { fn(h.stage.clientWidth, h.stage.clientHeight); });
    h.ro.observe(h.stage);
  }
  function dispose(id) {
    var h = handles[id]; if (!h) return; delete handles[id];
    cancelAnimationFrame(h.raf);
    if (h.ro) h.ro.disconnect();
    h.listeners.forEach(function (L) { L[0].removeEventListener(L[1], L[2], L[3]); });
    if (h.extra) { try { h.extra(); } catch (e) {} }
    if (h.scene) h.scene.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
        for (var k in m) { if (m[k] && m[k].isTexture) m[k].dispose(); }
        m.dispose();
      });
    });
    if (h.renderer) { h.renderer.dispose(); if (h.renderer.domElement.parentNode) h.renderer.domElement.remove(); }
    if (h.stage) h.stage.innerHTML = '';
  }
  function makeRenderer(h) {
    var r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2));
    r.setSize(h.stage.clientWidth, h.stage.clientHeight);
    r.setClearColor(0x000000, 0);
    h.stage.appendChild(r.domElement);
    h.renderer = r; return r;
  }
  function stdCam(h, fov) {
    var a = h.stage.clientWidth / Math.max(1, h.stage.clientHeight);
    var c = new THREE.PerspectiveCamera(fov, a, 0.1, 100); h.camera = c; return c;
  }

  /* ---------- DESKTOP: night workbench (real-scale, metres; bench group x10) ---------- */
  var benchStarted = false;
  function benchFail(why) {
    dlog('bench-fail', { why: why });
    document.body.classList.add('bench-fail');
  }
  function startBench() {
    if (benchStarted) return; benchStarted = true;
    var stage = document.getElementById('bench3d');
    if (!stage) return;
    load().then(function (m) {
      if (!m || !THREE || !document.body.contains(stage)) { benchFail('three'); return; }
      return Promise.all([
        import(vendorURL('RoundedBoxGeometry.js')).catch(function () { return null; }),
        import(vendorURL('RoomEnvironment.js')).catch(function () { return null; })
      ]).then(function (mods) {
        var h = newHandle('__bench', null, stage);
        try {
          buildBench(h, mods[0] && mods[0].RoundedBoxGeometry, mods[1] && mods[1].RoomEnvironment);
          dlog('bench-ok', {});
          document.body.classList.add('bench-ok');
        } catch (e) {
          dlog('bench-throw', { msg: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0, 3).join(' | ') });
          try { console.error('[bench]', e); } catch (err) {}
          dispose('__bench'); benchFail('throw');
        }
      });
    });
  }

  var CJK = '-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC","WenQuanYi Micro Hei",sans-serif';
  var SERIF = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","Noto Serif SC","SimSun",serif';
  var MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace';
  function decodeEntities(s) {
    try { return new DOMParser().parseFromString(String(s || ''), 'text/html').documentElement.textContent || ''; }
    catch (e) { return String(s || ''); }
  }

  function buildBench(h, RBG, RoomEnv) {
    var s = new THREE.Scene(); h.scene = s;
    var BG = 0x14110e;
    s.background = new THREE.Color(BG);
    s.fog = new THREE.Fog(BG, 24, 50);
    stdCam(h, 36);
    var r = makeRenderer(h);
    r.setClearColor(BG, 1);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
    if (RoomEnv) {
      try { var pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnv(r), 0.04).texture; pm.dispose(); }
      catch (e) { dlog('env-fail', { msg: String(e && e.message || e) }); }
    }

    /* ---------- helpers (all sizes in metres) ---------- */
    var texs = [];
    function ctex(w, ht, draw, keep) {
      var c = document.createElement('canvas'); c.width = w; c.height = ht;
      var g = c.getContext('2d');
      var t = new THREE.CanvasTexture(c);
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      var rec = { g: g, c: c, t: t, draw: draw };
      rec.redraw = function () { g.clearRect(0, 0, w, ht); draw(g, w, ht); t.needsUpdate = true; };
      rec.redraw(); if (!keep) texs.push(rec);
      t.userData.rec = rec;
      return t;
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { texs.forEach(function (x) { x.redraw(); }); });
    function txt(g, str, x, y, font, color, align, base) {
      g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = base || 'alphabetic'; g.fillText(str, x, y);
    }
    function rr(g, x, y, w, ht, rad, fill, stroke, lw) {
      g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + ht, rad); g.arcTo(x + w, y + ht, x, y + ht, rad);
      g.arcTo(x, y + ht, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
    }
    function noise(g, w, ht, n, light, dark) {
      for (var i = 0; i < n; i++) {
        var v = Math.random();
        g.fillStyle = v > 0.5 ? 'rgba(' + light + ',' + (0.02 + v * 0.05) + ')' : 'rgba(' + dark + ',' + (0.03 + v * 0.06) + ')';
        g.fillRect(Math.random() * w, Math.random() * ht, 1 + Math.random() * 2, 1 + Math.random());
      }
    }
    function std(c, rg, mt, extra) {
      var m = new THREE.MeshStandardMaterial({ color: c, roughness: rg == null ? 0.7 : rg, metalness: mt == null ? 0.05 : mt });
      m.envMapIntensity = 0.4;
      if (extra) for (var k in extra) m[k] = extra[k];
      return m;
    }
    function glow(tex, c) { return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: c == null ? 0xa8a49c : c }); }
    var SC = 10; /* bench authored in metres, shown x10 */
    var bench = new THREE.Group(); bench.scale.setScalar(SC); s.add(bench);
    function shadowFlags(ms, w, ht, d) { var big = Math.max(w, ht, d) > 0.012; ms.castShadow = big; ms.receiveShadow = true; }
    function rbox(w, ht, d, mat, x, y, z, parent, rad) {
      var mn = Math.min(w, ht, d), q = rad == null ? 0.003 : rad;
      q = Math.min(q, mn / 2 - 0.0002);
      var g = (RBG && q > 0.0004) ? new RBG(w, ht, d, 2, q) : new THREE.BoxGeometry(w, ht, d);
      var ms = new THREE.Mesh(g, mat); ms.position.set(x || 0, y || 0, z || 0);
      shadowFlags(ms, w, ht, d);
      (parent || bench).add(ms); return ms;
    }
    function cyl(rt, rb, ht, mat, x, y, z, parent, seg) {
      var ms = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ht, seg || 24), mat);
      ms.position.set(x || 0, y || 0, z || 0); shadowFlags(ms, rb * 2, ht, rb * 2);
      (parent || bench).add(ms); return ms;
    }
    function plane(w, ht, mat, x, y, z, parent) {
      var ms = new THREE.Mesh(new THREE.PlaneGeometry(w, ht), mat);
      ms.position.set(x || 0, y || 0, z || 0); ms.receiveShadow = true; (parent || bench).add(ms); return ms;
    }
    function flat(w, d, mat, x, y, z, parent) { var p = plane(w, d, mat, x, y, z, parent); p.rotation.x = -Math.PI / 2; return p; }
    function grp(x, y, z, ry, parent) {
      var g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; (parent || bench).add(g); return g;
    }
    function tube(pts, rad, mat, parent) {
      var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
      var ms = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, rad, 8, false), mat);
      ms.castShadow = true; ms.receiveShadow = true; (parent || bench).add(ms); return ms;
    }
    function hitBox(w, ht, d, parent, x, y, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m;
    }
    var items = [];
    function reg(obj, o) { o.obj = obj; o.hv = 0; o.base = obj.position.clone(); items.push(o); obj.userData.item = o; return o; }

    /* shared materials */
    var M = {
      brass: std(0xb08d57, 0.36, 0.85), steel: std(0x9a9fa4, 0.4, 0.8), steelDark: std(0x3a3d40, 0.5, 0.6),
      alu: std(0xa3a6a8, 0.38, 0.8), blackPl: std(0x191816, 0.5, 0.05), darkPl: std(0x2d2b28, 0.55, 0.05),
      rubber: std(0x141312, 0.85, 0), ochre: std(0xa8843c, 0.82, 0), red: std(0x8f2f27, 0.6, 0.05),
      cream: std(0xe9e0cc, 0.6, 0), gold: std(0xc9a24e, 0.3, 0.95), solder: std(0xb9bcbe, 0.3, 0.9),
      paper: std(0xefe6d2, 0.85, 0), cable: std(0x1b1a19, 0.6, 0.05), cableR: std(0x7e2a23, 0.6, 0.05)
    };

    /* ---------- room ---------- */
    var wallTex = ctex(1024, 512, function (g, w, ht) {
      var gr = g.createLinearGradient(0, 0, 0, ht); gr.addColorStop(0, '#16120f'); gr.addColorStop(1, '#2a231d');
      g.fillStyle = gr; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 5000, '255,240,220', '0,0,0');
    });
    var wall = plane(4.2, 2.4, std(0xffffff, 0.95, 0, { map: wallTex }), 0, 0.45, -0.56); wall.receiveShadow = true;
    rbox(4.2, 0.08, 0.015, std(0x1e1915, 0.7, 0), 0, -0.71, -0.55);
    var floor = flat(5, 4, std(0x0e0c0a, 1, 0), 0, -0.75, 0.6);

    /* ---------- desk: walnut top, steel legs left, drawer pedestal right ---------- */
    function woodDraw(base, dark, light, lines) {
      return function (g, w, ht) {
        g.fillStyle = base; g.fillRect(0, 0, w, ht);
        for (var i = 0; i < lines; i++) {
          var y = Math.random() * ht, a = 0.05 + Math.random() * 0.13;
          g.strokeStyle = (Math.random() > 0.45 ? 'rgba(' + dark + ',' : 'rgba(' + light + ',') + a + ')';
          g.lineWidth = 0.6 + Math.random() * 2.4; g.beginPath(); g.moveTo(0, y);
          for (var x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x / (70 + i % 40) + i) * 4 + Math.random() * 1.2);
          g.stroke();
        }
        noise(g, w, ht, 3000, '200,150,100', '20,10,5');
      };
    }
    var walnutTex = ctex(2048, 512, woodDraw('#4b3324', '28,15,8', '140,96,60', 160));
    var walnut = std(0xffffff, 0.5, 0.0, { map: walnutTex });
    rbox(1.64, 0.036, 0.84, walnut, 0, -0.018, 0, bench, 0.004);
    [[-0.78, -0.37], [-0.78, 0.37]].forEach(function (p) { rbox(0.04, 0.712, 0.04, M.steelDark, p[0], -0.392, p[1], bench, 0.004); });
    rbox(0.04, 0.03, 0.74, M.steelDark, -0.78, -0.72, 0, bench, 0.004);
    var carcass = std(0x2a1f17, 0.6, 0);
    var ped = grp(0.585, 0, 0, 0);
    rbox(0.38, 0.70, 0.79, carcass, 0, -0.386, -0.01, ped, 0.003);
    var drawerTex = ctex(1024, 256, woodDraw('#5a3e2b', '30,16,8', '160,112,70', 70));
    var drawerDefs = [
      { app: 'projects', label: '作品', h: 0.15, items: 'proj' },
      { app: 'files', label: '文件', h: 0.2, items: 'files' },
      { app: 'trash', label: '放下的', h: 0.29, items: 'trash' }
    ];
    var dy = -0.044;
    var drawerItems = [];
    drawerDefs.forEach(function (dd, i) {
      var hh = dd.h, cy = dy - hh / 2; dy -= hh + 0.006;
      var dg = grp(0, cy, 0.392, 0, ped);
      rbox(0.36, hh - 0.006, 0.02, std(0xffffff, 0.5, 0, { map: drawerTex }), 0, 0, 0, dg, 0.003);
      /* interior box visible when pulled */
      var inner = std(0x241a13, 0.8, 0);
      rbox(0.33, 0.006, 0.5, inner, 0, -hh / 2 + 0.012, -0.26, dg, 0.001);
      rbox(0.006, hh - 0.03, 0.5, inner, -0.162, -0.005, -0.26, dg, 0.001);
      rbox(0.006, hh - 0.03, 0.5, inner, 0.162, -0.005, -0.26, dg, 0.001);
      rbox(0.33, hh - 0.03, 0.006, inner, 0, -0.005, -0.508, dg, 0.001);
      /* brass card holder + label */
      var lt = ctex(256, 96, function (g, w, ht) {
        g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, ht); noise(g, w, ht, 400, '255,255,255', '90,70,40');
        txt(g, dd.label, w / 2, ht / 2 + 3, '700 46px ' + SERIF, '#2a241c', 'center', 'middle');
      });
      var ly = hh / 2 - 0.032;
      rbox(0.078, 0.032, 0.003, M.brass, 0, ly, 0.0115, dg, 0.001);
      plane(0.066, 0.024, std(0xffffff, 0.85, 0, { map: lt }), 0, ly, 0.0132, dg);
      /* pull handle */
      var hy = ly - 0.04;
      var bar = cyl(0.005, 0.005, 0.11, M.brass, 0, hy, 0.032, dg, 16); bar.rotation.z = Math.PI / 2;
      [-0.045, 0.045].forEach(function (x) { var p = cyl(0.004, 0.004, 0.022, M.brass, x, hy, 0.021, dg, 12); p.rotation.x = Math.PI / 2; });
      /* contents */
      var cz = -0.18, cyb = -hh / 2 + 0.016;
      if (dd.items === 'proj') {
        rbox(0.1, 0.0016, 0.07, std(0x24563c, 0.6, 0.05), -0.07, cyb + 0.001, cz, dg, 0.002);
        rbox(0.012, 0.003, 0.012, M.blackPl, -0.07, cyb + 0.003, cz, dg, 0.0005);
        rbox(0.06, 0.012, 0.02, M.alu, 0.06, cyb + 0.006, cz - 0.05, dg, 0.003);
        rbox(0.08, 0.025, 0.06, std(0xd8cbb0, 0.8, 0), 0.07, cyb + 0.0125, cz + 0.06, dg, 0.002);
      } else if (dd.items === 'files') {
        for (var f = 0; f < 6; f++) rbox(0.3, 0.12, 0.004, std(f % 2 ? 0xc8ad78 : 0xbfa06a, 0.85, 0), 0, cyb + 0.06, cz - 0.12 + f * 0.035, dg, 0.001);
      } else {
        rbox(0.16, 0.004, 0.11, std(0xe6dcc6, 0.85, 0), -0.05, cyb + 0.002, cz, dg, 0.001);
        rbox(0.1, 0.02, 0.1, M.darkPl, 0.08, cyb + 0.01, cz + 0.05, dg, 0.004);
        rbox(0.05, 0.008, 0.08, std(0x6a6f72, 0.4, 0.5), 0.07, cyb + 0.004, cz - 0.08, dg, 0.002);
      }
      hitBox(0.36, hh - 0.006, 0.05, dg, 0, 0, 0.012);
      var it = reg(dg, { app: dd.app, lift: { z: 0.03, zf: 0.24 }, pad: 1.3, el: 0.95, tag: dd.label, anchor: new THREE.Vector3(-0.115, ly - 0.004, 0.02) });
      drawerItems.push(it);
    });

    /* felt work mat (left/centre) */
    var feltTex = ctex(1024, 560, function (g, w, ht) {
      g.fillStyle = '#56634f'; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 7000, '255,250,235', '20,18,14');
      g.strokeStyle = 'rgba(245,238,220,0.06)'; g.lineWidth = 1;
      for (var x = 0; x <= w; x += 48) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, ht); g.stroke(); }
      for (var y = 0; y <= ht; y += 48) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); }
      txt(g, 'ESD SAFE · 1 MΩ', w - 24, ht - 20, '500 18px ' + MONO, 'rgba(245,238,220,0.2)', 'right');
    });
    rbox(1.0, 0.003, 0.55, std(0xffffff, 0.95, 0, { map: feltTex }), -0.2, 0.0015, 0.08, bench, 0.001);
    var MY = 0.003; /* top of mat */
    rbox(0.03, 0.004, 0.022, M.solder, -0.67, MY + 0.002, 0.31, bench, 0.002); /* ground snap */

    /* ---------- lights ---------- */
    s.add(new THREE.HemisphereLight(0xd9cbb8, 0x1a1612, 0.28));
    var fill = new THREE.DirectionalLight(0xffe0c2, 0.16); fill.position.set(-6, 9, 10); s.add(fill);

    /* ---------- architect lamp (key light) ---------- */
    var lampG = grp(0.74, 0, -0.36, 0.549);
    var bronze = std(0x2a241e, 0.42, 0.65);
    cyl(0.065, 0.072, 0.018, std(0x1d1a17, 0.4, 0.6), 0, 0.009, 0, lampG, 40);
    cyl(0.012, 0.014, 0.03, bronze, 0, 0.032, 0, lampG, 16);
    var arm1 = new THREE.Group(); arm1.position.set(0, 0.045, 0); arm1.rotation.z = 0.25; lampG.add(arm1);
    [-0.008, 0.008].forEach(function (zz) { cyl(0.004, 0.004, 0.42, bronze, 0, 0.21, zz, arm1, 10); });
    var spring = cyl(0.006, 0.006, 0.16, std(0x8a8a86, 0.4, 0.8), 0.014, 0.12, 0, arm1, 10);
    var elbow = new THREE.Group(); elbow.position.set(0, 0.42, 0); elbow.rotation.z = 1.396; arm1.add(elbow);
    var knuckle = cyl(0.012, 0.012, 0.03, std(0x1d1a17, 0.4, 0.6), 0, 0, 0, elbow, 16); knuckle.rotation.x = Math.PI / 2;
    [-0.007, 0.007].forEach(function (zz) { cyl(0.0035, 0.0035, 0.4, bronze, 0, 0.2, zz, elbow, 10); });
    var headG = new THREE.Group(); headG.position.set(0, 0.4, 0); headG.rotation.z = -2.35; elbow.add(headG);
    var shade = cyl(0.03, 0.075, 0.12, std(0x2a241e, 0.42, 0.65, { side: THREE.DoubleSide }), 0, -0.04, 0, headG, 40);
    var shadeIn = cyl(0.029, 0.073, 0.118, new THREE.MeshBasicMaterial({ color: 0xffd9a8, side: THREE.BackSide, toneMapped: false }), 0, -0.04, 0, headG, 40);
    shadeIn.castShadow = false;
    cyl(0.012, 0.012, 0.03, bronze, 0, 0.03, 0, headG, 16);
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1d0, toneMapped: false }));
    bulb.position.set(0, -0.06, 0); headG.add(bulb);
    var SPOT_I = 150;
    var spot = new THREE.SpotLight(0xffc48a, SPOT_I, 0, 0.95, 0.9, 1.6);
    spot.castShadow = true;
    spot.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
    spot.shadow.bias = -0.0003; spot.shadow.normalBias = 0.02; spot.shadow.radius = 4;
    spot.shadow.camera.near = 0.3; spot.shadow.camera.far = 14;
    s.add(spot); s.add(spot.target);
    var lampOn = true;
    var SPOT_AIM = new THREE.Vector3(-0.06, 0, 0.06);
    function placeSpot() {
      bench.updateMatrixWorld(true);
      var wp = new THREE.Vector3(); bulb.getWorldPosition(wp);
      spot.position.copy(wp);
      spot.target.position.copy(SPOT_AIM).multiplyScalar(SC);
    }
    hitBox(0.17, 0.16, 0.17, headG, 0, -0.04, 0);
    reg(lampG, { action: 'lamp', tip: '台灯 · 点一下开关' });
    var wash = new THREE.SpotLight(0xffc48a, 7, 0, 0.6, 0.9, 1.4);
    wash.position.set(1.5, 9, 2); wash.target.position.set(1.5, 6, -5.5); s.add(wash); s.add(wash.target);

    /* ---------- wall: posters on a ledge -> watch ---------- */
    function posterTex(ps, i) {   /* printed placeholder poster: colour field + title, used until/unless ps.img loads */
      return ctex(328, 476, function (g, w, ht) {
        var c = ps.color || ['#39434f', '#5a3a2e', '#2f4a3c', '#4a3f2a'][i % 4];
        g.fillStyle = c; g.fillRect(0, 0, w, ht);
        var gr = g.createLinearGradient(0, 0, 0, ht); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = gr; g.fillRect(0, 0, w, ht);
        g.strokeStyle = 'rgba(240,228,204,0.35)'; g.lineWidth = 3; g.strokeRect(18, 18, w - 36, ht - 36);
        txt(g, String(ps.title || '').slice(0, 8), w / 2, ht * 0.46, '700 44px ' + SERIF, '#f0e4cc', 'center', 'middle');
        if (ps.sub) txt(g, String(ps.sub).slice(0, 14), w / 2, ht * 0.46 + 52, '500 20px ' + CJK, 'rgba(240,228,204,0.7)', 'center', 'middle');
      });
    }
    var ledge = grp(0.04, 0.5, -0.53, 0);
    rbox(0.9, 0.012, 0.05, std(0x241f1b, 0.6, 0.2), 0, 0, 0.0, ledge, 0.002);
    rbox(0.9, 0.022, 0.006, std(0x241f1b, 0.6, 0.2), 0, 0.012, 0.024, ledge, 0.002);
    var posterList = (DATA.posters || []).slice(0, 4);
    var texLoader = new THREE.TextureLoader();
    posterList.forEach(function (ps, i) {
      var pg = new THREE.Group(); pg.position.set(-0.33 + i * 0.22, 0.006, 0.006); pg.rotation.x = -0.07; pg.rotation.z = (i % 2 ? 1 : -1) * 0.008; ledge.add(pg);
      rbox(0.18, 0.256, 0.008, std(0x15120f, 0.5, 0.3), 0, 0.128, 0, pg, 0.002);
      var pm = plane(0.164, 0.238, std(0xffffff, 0.6, 0, { map: posterTex(ps, i) }), 0, 0.128, 0.0045, pg);
      if (ps.img) texLoader.load(ps.img, function (tx) {
        if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace;
        tx.anisotropy = 8;
        var lm = pm.material; lm.map = tx; lm.color.set(0xe6e0d6); lm.needsUpdate = true;
      }, undefined, function () {});
    });
    reg(ledge, { app: 'watch', tag: '片单', anchor: new THREE.Vector3(0, 0.29, 0.02), el: 0.1, pad: 0.85 });

    /* ---------- wall: cork board with notes (DATA.notes) -> guestbook ---------- */
    var cork = grp(-0.615, 0.6, -0.548, 0);
    rbox(0.37, 0.29, 0.016, std(0x3b2a1d, 0.6, 0), 0, 0, 0, cork, 0.003);
    var corkTex = ctex(740, 560, function (g, w, ht) {
      g.fillStyle = '#9b7148'; g.fillRect(0, 0, w, ht);
      for (var i = 0; i < 12000; i++) {
        var v = Math.random();
        g.fillStyle = v > 0.55 ? 'rgba(214,170,118,' + (0.25 + v * 0.3) + ')' : 'rgba(70,44,24,' + (0.2 + v * 0.35) + ')';
        g.fillRect(Math.random() * w, Math.random() * ht, 1 + Math.random() * 2.5, 1 + Math.random() * 2);
      }
    });
    plane(0.345, 0.265, std(0xffffff, 0.95, 0, { map: corkTex }), 0, 0, 0.0085, cork);
    var stickyCols = ['#e2cf93', '#ddb59c', '#c3d0c9', '#e0c2c2', '#cfd8ad'];
    var stickyPos = [[-0.115, 0.055, 0.06], [0.0, 0.07, -0.05], [0.112, 0.05, 0.08], [-0.06, -0.065, -0.07], [0.07, -0.07, 0.04]];
    var stickyData = [];
    var pinCols = [0x8f2f27, 0xb08d57, 0x3f5d52, 0x7a6e5e, 0x8f2f27];
    var stickyTex = stickyPos.map(function (p, i) {
      var t = ctex(224, 224, function (g, w, ht) {
        g.fillStyle = stickyCols[i]; g.fillRect(0, 0, w, ht);
        g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, 0, w, 20);
        var d = stickyData[i];
        if (d) {
          txt(g, d.name.slice(0, 7), 16, 58, '700 26px ' + CJK, 'rgba(40,30,10,0.9)');
          g.font = '500 22px ' + CJK;
          var msg = d.msg.replace(/\s+/g, ' '), line = '', y = 96, n = 0;
          for (var k = 0; k < msg.length && n < 4; k++) {
            var nx = line + msg[k];
            if (g.measureText(nx).width > w - 32) { txt(g, line, 16, y, '500 22px ' + CJK, 'rgba(40,30,10,0.85)'); y += 30; n++; line = msg[k]; }
            else line = nx;
          }
          if (n < 4 && line) txt(g, line, 16, y, '500 22px ' + CJK, 'rgba(40,30,10,0.85)');
        } else if (i === 0) {
          txt(g, '留言板', 16, 64, '700 34px ' + SERIF, 'rgba(40,30,10,0.9)');
          txt(g, '路过说句话 →', 16, 110, '500 22px ' + CJK, 'rgba(120,40,30,0.85)');
        } else {
          g.strokeStyle = 'rgba(40,30,10,0.22)'; g.lineWidth = 3;
          for (var l = 0; l < 3; l++) { g.beginPath(); g.moveTo(18, 70 + l * 40); g.lineTo(w - 26 - l * 26, 70 + l * 40); g.stroke(); }
        }
      });
      var sn = plane(0.075, 0.075, std(0xffffff, 0.85, 0, { map: t }), p[0], p[1], 0.0095 + i * 0.0002, cork);
      sn.rotation.z = p[2];
      var pin = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 14, 10), std(pinCols[i], 0.35, 0.1));
      pin.position.set(p[0] + Math.sin(-p[2]) * 0.03, p[1] + 0.03, 0.016); cork.add(pin);
      return t;
    });
    Promise.resolve(typeof DATA.notes === 'function' ? DATA.notes() : DATA.notes).then(function (list) {
      if (!list || !list.length) return;
      list.slice(0, stickyPos.length - 1).forEach(function (gb, i) {
        stickyData[i + 1] = { name: decodeEntities(gb.name), msg: decodeEntities(gb.msg) };
        stickyTex[i + 1].userData.rec.redraw();
      });
    }).catch(function () {});
    reg(cork, { app: 'guestbook', tag: '留言板', anchor: new THREE.Vector3(0, 0.165, 0.01), lift: { y: 0 }, el: 0.12, pad: 1.2 });

    /* ---------- wall: map with route pins -> route ---------- */
    var mapG = grp(0.65, 0.61, -0.548, 0);
    var mapTex = ctex(900, 620, function (g, w, ht) {
      g.fillStyle = '#e6dcc4'; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 5000, '255,255,255', '90,70,40');
      /* sea tint + graticule */
      g.fillStyle = 'rgba(120,150,150,0.18)'; g.fillRect(0, 0, w, ht);
      g.strokeStyle = 'rgba(80,70,50,0.18)'; g.lineWidth = 1;
      for (var x = 0; x <= w; x += 75) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ht); g.stroke(); }
      for (var y = 0; y <= ht; y += 62) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      /* land masses (stylised) */
      var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      [[230, 230, 170, 120], [520, 200, 210, 130], [640, 420, 120, 90], [300, 470, 110, 80], [780, 130, 80, 60]].forEach(function (L) {
        g.beginPath();
        for (var a = 0; a <= 96; a++) {
          var an = a / 96 * Math.PI * 2, rr2 = 1 + Math.sin(an * 3 + L[0]) * 0.12 + Math.sin(an * 5 + L[1]) * 0.07 + Math.sin(an * 9 + L[2]) * 0.03;
          var px = L[0] + Math.cos(an) * L[2] * rr2, py = L[1] + Math.sin(an) * L[3] * rr2;
          if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath(); g.fillStyle = '#d4c49e'; g.fill(); g.strokeStyle = 'rgba(90,70,40,0.55)'; g.lineWidth = 2; g.stroke();
      });
      /* route */
      g.setLineDash([10, 9]); g.strokeStyle = '#8f2f27'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(560, 230); g.bezierCurveTo(470, 330, 350, 330, 300, 440); g.bezierCurveTo(260, 520, 520, 560, 650, 430); g.stroke(); g.setLineDash([]);
      txt(g, '现在', 585, 222, '700 26px ' + SERIF, '#2a241c');
      txt(g, '接下来', 214, 444, '700 26px ' + SERIF, '#2a241c');
      txt(g, '下一站？', 672, 420, '700 26px ' + SERIF, '#2a241c');
      txt(g, 'LONG GAME · 远行计划', 24, 40, '600 22px ' + MONO, 'rgba(42,36,28,0.7)');
      g.strokeStyle = 'rgba(42,36,28,0.5)'; g.lineWidth = 2; g.strokeRect(10, 10, w - 20, ht - 20);
    });
    var mapP = plane(0.3, 0.207, std(0xffffff, 0.9, 0, { map: mapTex }), 0, 0, 0.002, mapG);
    [[-0.11, 0.096], [0.11, 0.096]].forEach(function (p) {
      var tack = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 12, 8), M.brass); tack.position.set(p[0], p[1], 0.006); mapG.add(tack);
    });
    [[560, 230, 0x8f2f27], [300, 440, 0xb08d57], [650, 430, 0x3f5d52]].forEach(function (q) {
      var px = (q[0] / 900 - 0.5) * 0.3, py = (0.5 - q[1] / 620) * 0.207;
      var hd = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 10), std(q[2], 0.35, 0.1)); hd.position.set(px, py, 0.012); hd.castShadow = true; mapG.add(hd);
      var nd = cyl(0.0007, 0.0007, 0.012, M.steel, px, py, 0.006, mapG, 6); nd.rotation.x = Math.PI / 2;
    });
    reg(mapG, { app: 'route', tag: '远行', anchor: new THREE.Vector3(0, 0.12, 0.01), el: 0.1, pad: 1.15 });

    /* =========================================================
       Test station: PSU + scope stack, bed-of-nails fixture,
       andon tower, scanner. One item (app 'lab') for the cluster.
       ========================================================= */
    var labG = grp(0, 0, 0, 0);
    var panelGrey = std(0x34322f, 0.55, 0.25), bezel = std(0x1c1b19, 0.5, 0.2);

    /* --- bench power supply --- */
    var psu = grp(-0.47, 0.006, -0.27, 0.2, labG);
    rbox(0.30, 0.125, 0.27, std(0x3b3935, 0.5, 0.35), 0, 0.0625, 0, psu, 0.006);
    rbox(0.004, 0.11, 0.25, std(0x2a2826, 0.6, 0.3), -0.152, 0.062, 0, psu, 0.001);
    for (var vi = 0; vi < 7; vi++) rbox(0.22, 0.002, 0.004, M.blackPl, 0, 0.126, -0.1 + vi * 0.03, psu, 0.0005); /* top vents */
    [[-0.12, -0.11], [0.12, -0.11], [-0.12, 0.11], [0.12, 0.11]].forEach(function (p) { rbox(0.03, 0.008, 0.03, M.rubber, p[0], -0.003, p[1], psu, 0.003); });
    var psuTex = ctex(600, 250, function (g, w, ht) {
      g.fillStyle = '#2f2d2a'; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 1500, '255,255,255', '0,0,0');
      txt(g, 'DC POWER SUPPLY  0–30V / 0–5A', 18, 26, '600 15px ' + MONO, 'rgba(230,222,205,0.7)');
      txt(g, 'CH1', 30, 70, '700 14px ' + MONO, 'rgba(230,222,205,0.6)');
      txt(g, 'VOLTAGE', 150, 70, '600 12px ' + MONO, 'rgba(230,222,205,0.55)', 'center');
      txt(g, 'CURRENT', 330, 70, '600 12px ' + MONO, 'rgba(230,222,205,0.55)', 'center');
      txt(g, 'COARSE  FINE', 150, 238, '600 11px ' + MONO, 'rgba(230,222,205,0.45)', 'center');
      txt(g, 'C.C.  C.V.', 330, 238, '600 11px ' + MONO, 'rgba(230,222,205,0.45)', 'center');
      txt(g, '+    GND    −', 520, 238, '700 14px ' + MONO, 'rgba(230,222,205,0.6)', 'center');
      txt(g, 'OUTPUT', 520, 70, '600 12px ' + MONO, 'rgba(230,222,205,0.55)', 'center');
      g.strokeStyle = 'rgba(230,222,205,0.18)'; g.lineWidth = 2; g.strokeRect(440, 40, 150, 200);
    });
    plane(0.29, 0.12, std(0xffffff, 0.55, 0.2, { map: psuTex }), 0, 0.0625, 0.1352, psu);
    function segTex(str, col, w0) {
      return ctex(w0 || 200, 80, function (g, w, ht) {
        g.fillStyle = '#0d0907'; g.fillRect(0, 0, w, ht);
        g.font = '700 54px ' + MONO; g.textAlign = 'right'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(255,90,40,0.08)'; g.fillText('88.88', w - 10, ht / 2 + 2);
        g.fillStyle = col; g.fillText(str, w - 10, ht / 2 + 2);
      });
    }
    plane(0.064, 0.026, glow(segTex('12.00', '#ff8a4a'), 0xd8d0c4), -0.0225, 0.083, 0.1356, psu);
    plane(0.064, 0.026, glow(segTex('0.18', '#9fd07a'), 0xd8d0c4), 0.0675, 0.083, 0.1356, psu);
    function knob(r, d, x, y, z, parent, col) {
      var kg = new THREE.Group(); kg.position.set(x, y, z); parent.add(kg);
      var kb = cyl(r, r * 1.05, d, std(col || 0x1a1917, 0.5, 0.15), 0, 0, d / 2, kg, 28); kb.rotation.x = Math.PI / 2;
      var cap = cyl(r * 0.72, r * 0.72, 0.001, std(0x8d9196, 0.35, 0.8), 0, 0, d + 0.0005, kg, 24); cap.rotation.x = Math.PI / 2;
      rbox(0.0012, r * 0.7, 0.0012, M.cream, 0, r * 0.45, d + 0.001, kg, 0);
      return kg;
    }
    knob(0.011, 0.014, -0.045, 0.037, 0.135, psu); knob(0.008, 0.012, -0.0, 0.037, 0.135, psu);
    knob(0.011, 0.014, 0.045, 0.037, 0.135, psu); knob(0.008, 0.012, 0.09, 0.037, 0.135, psu);
    [[0.098, 0xd04a3a], [0.122, 0x7cbf6a]].forEach(function (c) {
      var l = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 10, 8), new THREE.MeshBasicMaterial({ color: c[1], toneMapped: false })); l.position.set(c[0] - 0.08, 0.058, 0.1365); psu.add(l);
    });
    function banana(x, y, z, col, parent) {
      var b1 = cyl(0.0058, 0.0058, 0.008, std(col, 0.45, 0.1), x, y, z + 0.004, parent, 18); b1.rotation.x = Math.PI / 2;
      var b2 = cyl(0.0024, 0.0024, 0.0015, std(0x8a7a52, 0.3, 0.9), x, y, z + 0.0085, parent, 12); b2.rotation.x = Math.PI / 2;
      return b1;
    }
    banana(0.085, 0.024, 0.135, 0x8f2f27, psu); banana(0.112, 0.024, 0.135, 0x2a7a3a, psu); banana(0.139, 0.024, 0.135, 0x181716, psu);
    rbox(0.03, 0.012, 0.01, std(0xc8c2b4, 0.5, 0.1), -0.115, 0.024, 0.138, psu, 0.002); /* power switch */

    /* --- oscilloscope on top --- */
    var scope = grp(-0.47, 0.131, -0.285, 0.2, labG);
    rbox(0.34, 0.165, 0.11, std(0x3f3d39, 0.48, 0.3), 0, 0.0825, 0.01, scope, 0.01);
    rbox(0.30, 0.14, 0.06, std(0x34322f, 0.55, 0.3), 0, 0.075, -0.07, scope, 0.012); /* rear hump */
    rbox(0.12, 0.012, 0.02, M.blackPl, 0, 0.17, -0.02, scope, 0.004); /* handle */
    [[-0.15, 0.05], [0.15, 0.05], [-0.15, -0.08], [0.15, -0.08]].forEach(function (p) { rbox(0.025, 0.006, 0.025, M.rubber, p[0], -0.001, p[1], scope, 0.002); });
    var scopeFace = ctex(680, 330, function (g, w, ht) {
      g.fillStyle = '#2c2b28'; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 1500, '255,255,255', '0,0,0');
      g.fillStyle = '#1a1917'; g.fillRect(14, 14, 412, 262); /* screen bezel */
      txt(g, 'MSO · 4CH · 200MHz', 20, 306, '700 15px ' + MONO, 'rgba(230,222,205,0.75)');
      txt(g, 'BENCH 01', 330, 306, '600 13px ' + MONO, 'rgba(210,173,114,0.8)');
      var cols = ['#e3c27a', '#8fbfc8', '#c27a9a', '#7fbf8a'];
      ['VERTICAL', 'HORIZONTAL', 'TRIGGER'].forEach(function (s2, i) { txt(g, s2, 470 + i * 70, 30, '600 10px ' + MONO, 'rgba(230,222,205,0.5)', 'center'); });
      for (var i = 0; i < 4; i++) { rr(g, 452 + i * 52, 240, 40, 18, 3, cols[i]); txt(g, String(i + 1), 472 + i * 52, 254, '700 12px ' + MONO, '#1a1917', 'center'); }
      for (var j = 0; j < 6; j++) { txt(g, ['MEAS', 'CURS', 'ACQ', 'DISP', 'SAVE', 'UTIL'][j], 30 + j * 66, 292 - 0, '500 10px ' + MONO, 'rgba(230,222,205,0.0)'); }
      g.strokeStyle = 'rgba(230,222,205,0.15)'; g.strokeRect(444, 44, 222, 186);
    });
    plane(0.336, 0.163, std(0xffffff, 0.5, 0.2, { map: scopeFace }), 0, 0.0825, 0.0655, scope);
    var scopeTex = ctex(400, 250, function () {}, true);
    var sg = scopeTex.userData.rec.g;
    var scopeScr = plane(0.196, 0.121, glow(scopeTex, 0xc8c4ba), -0.064, 0.098, 0.0662, scope);
    function drawWave(t) {
      var W = 400, H = 250;
      sg.fillStyle = '#0a0d0b'; sg.fillRect(0, 0, W, H);
      sg.strokeStyle = 'rgba(190,220,200,0.1)'; sg.lineWidth = 1;
      for (var i = 1; i < 10; i++) { sg.beginPath(); sg.moveTo(i * 40 + 0.5, 18); sg.lineTo(i * 40 + 0.5, 228); sg.stroke(); }
      for (var j = 1; j < 8; j++) { sg.beginPath(); sg.moveTo(0, 18 + j * 26.25); sg.lineTo(W, 18 + j * 26.25); sg.stroke(); }
      sg.strokeStyle = 'rgba(190,220,200,0.25)'; sg.beginPath(); sg.moveTo(200.5, 18); sg.lineTo(200.5, 228); sg.moveTo(0, 123); sg.lineTo(W, 123); sg.stroke();
      /* CH1: power-on rail with ringing, CH2: UART bits */
      sg.lineWidth = 2; sg.strokeStyle = '#e3c27a'; sg.beginPath();
      var sh = (t * 30) % 40;
      for (var x = 0; x <= W; x += 2) {
        var u = x - 70;
        var y = u < 0 ? 104 : 54 + Math.exp(-u / 38) * Math.sin(u / 5.5) * 22;
        y += Math.sin(x * 0.9 + t * 20) * 0.8;
        if (x === 0) sg.moveTo(x, y); else sg.lineTo(x, y);
      }
      sg.stroke();
      var bits = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1];
      sg.strokeStyle = '#8fbfc8'; sg.beginPath();
      for (var x2 = 0; x2 <= W; x2 += 2) {
        var bi = Math.floor((x2 + sh) / 20) % bits.length;
        var y2 = bits[bi] ? 160 : 190;
        if (x2 === 0) sg.moveTo(x2, y2); else sg.lineTo(x2, y2);
      }
      sg.stroke();
      sg.fillStyle = 'rgba(0,0,0,0.6)'; sg.fillRect(0, 0, W, 18); sg.fillRect(0, 228, W, 22);
      sg.font = '600 12px ' + MONO; sg.textAlign = 'left';
      sg.fillStyle = '#e3c27a'; sg.fillText('1  2.00V', 6, 244);
      sg.fillStyle = '#8fbfc8'; sg.fillText('2  1.00V', 86, 244);
      sg.fillStyle = '#c9d8c8'; sg.fillText('200µs/  T↑ 1.20V', 176, 244);
      sg.fillText('DEMO · power-on + UART', 6, 13);
      sg.fillStyle = '#9fd07a'; sg.textAlign = 'right'; sg.fillText('RUN', W - 6, 13);
      scopeTex.needsUpdate = true;
    }
    /* softkeys under the screen, knob column on the right */
    for (var sk = 0; sk < 6; sk++) rbox(0.024, 0.008, 0.006, std(0x55524c, 0.5, 0.2), -0.149 + sk * 0.034, 0.024, 0.066, scope, 0.002);
    for (var sv = 0; sv < 5; sv++) rbox(0.008, 0.016, 0.006, std(0x55524c, 0.5, 0.2), 0.044, 0.15 - sv * 0.022, 0.066, scope, 0.002);
    knob(0.011, 0.012, 0.085, 0.13, 0.065, scope); knob(0.011, 0.012, 0.125, 0.13, 0.065, scope);
    knob(0.008, 0.01, 0.085, 0.09, 0.065, scope); knob(0.008, 0.01, 0.125, 0.09, 0.065, scope); knob(0.008, 0.01, 0.152, 0.11, 0.065, scope);
    var bncX = [0.078, 0.104, 0.130, 0.156];
    var bncs = bncX.map(function (x) {
      var b = cyl(0.006, 0.0065, 0.014, M.steel, x, 0.034, 0.072, scope, 18); b.rotation.x = Math.PI / 2;
      var b2 = cyl(0.0022, 0.0022, 0.002, std(0xd7c48f, 0.3, 0.9), x, 0.034, 0.08, scope, 10); b2.rotation.x = Math.PI / 2;
      return b;
    });
    var scopeGlow = new THREE.PointLight(0xb9d8c8, 0.35, 0.8, 1.8); scopeGlow.position.set(-0.064, 0.1, 0.2); scope.add(scopeGlow);

    /* --- bed-of-nails fixture --- */
    var fix = grp(-0.08, MY, 0.06, -0.06, labG);
    var anod = std(0x2f3a44, 0.42, 0.6), aluFx = std(0xa4a7aa, 0.36, 0.82), fr4 = std(0x3e2f1c, 0.7, 0.05);
    rbox(0.34, 0.06, 0.26, std(0x7c8186, 0.4, 0.7), 0, 0.03, 0, fix, 0.004);                 /* base body */
    rbox(0.32, 0.012, 0.24, anod, 0, 0.066, 0, fix, 0.002);                                    /* probe plate */
    rbox(0.24, 0.0045, 0.13, fr4, 0, 0.0715, -0.03, fix, 0.001);                               /* carrier */
    /* front panel: lcd, start/stop, cable gland */
    var fxLcd = ctex(320, 96, function (g, w, ht) {
      g.fillStyle = '#0c120e'; g.fillRect(0, 0, w, ht);
      txt(g, 'PASS', 14, 58, '700 46px ' + MONO, '#a8d8b4');
      txt(g, 'DEMO · SN 0001', 150, 34, '500 15px ' + MONO, 'rgba(168,216,180,0.7)');
      txt(g, '38/38 · 4.2s', 150, 62, '500 15px ' + MONO, 'rgba(168,216,180,0.7)');
      txt(g, 'YIELD 99.2%', 150, 86, '500 13px ' + MONO, 'rgba(168,216,180,0.5)');
    });
    plane(0.074, 0.022, glow(fxLcd, 0xc8d4c8), -0.09, 0.032, 0.1305, fix);
    var startB = cyl(0.0085, 0.0085, 0.008, std(0x2f7a46, 0.4, 0.1, { emissive: 0x2f7a46, emissiveIntensity: 0.25 }), 0.04, 0.03, 0.134, fix, 20); startB.rotation.x = Math.PI / 2;
    var stopB = cyl(0.0085, 0.0085, 0.008, std(0x8f2f27, 0.4, 0.1), 0.07, 0.03, 0.134, fix, 20); stopB.rotation.x = Math.PI / 2;
    [0.04, 0.07].forEach(function (x) { var rg = cyl(0.011, 0.011, 0.003, M.steel, x, 0.03, 0.1315, fix, 20); rg.rotation.x = Math.PI / 2; });
    var fxLbl = ctex(256, 64, function (g, w, ht) {
      g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, w, ht);
      txt(g, 'TEST STATION 01', 10, 28, '700 22px ' + MONO, '#2a241c');
      txt(g, 'CAL DUE 2027-03', 10, 52, '500 15px ' + MONO, '#5a5248');
    });
    plane(0.05, 0.0125, std(0xffffff, 0.7, 0, { map: fxLbl }), 0.128, 0.03, 0.1303, fix);
    /* DUT pcb with silkscreen */
    var pcbTex = ctex(720, 400, function (g, w, ht) {
      g.fillStyle = '#1f4a34'; g.fillRect(0, 0, w, ht);
      g.strokeStyle = 'rgba(120,180,120,0.22)'; g.lineWidth = 3;
      for (var i = 0; i < 40; i++) {
        var x0 = Math.random() * w, y0 = Math.random() * ht;
        g.beginPath(); g.moveTo(x0, y0); var x1 = x0 + (Math.random() - 0.5) * 240; g.lineTo(x1, y0); g.lineTo(x1 + (Math.random() > 0.5 ? 30 : -30), y0 + (Math.random() - 0.5) * 120); g.stroke();
      }
      g.fillStyle = 'rgba(200,175,90,0.9)';
      for (var v = 0; v < 70; v++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * ht, 3, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(235,232,220,0.85)'; g.lineWidth = 2; g.fillStyle = 'rgba(235,232,220,0.9)';
      g.font = '600 16px ' + MONO; g.textAlign = 'left';
      [['U1', 300, 130], ['U2', 520, 90], ['U3', 120, 300], ['C1', 70, 60], ['C2', 640, 300], ['R1', 420, 300], ['J1', 30, 380], ['TP1', 560, 370], ['TP2', 620, 370]].forEach(function (l) { g.fillText(l[0], l[1], l[2]); });
      g.strokeRect(240, 140, 150, 150); g.strokeRect(490, 100, 110, 70); g.strokeRect(80, 310, 110, 50);
      txt(g, 'DEMO-01 REV A', 410, 220, '700 20px ' + MONO, 'rgba(235,232,220,0.85)');
      txt(g, '2026.11', 410, 246, '600 16px ' + MONO, 'rgba(235,232,220,0.7)');
      g.fillStyle = 'rgba(200,175,90,0.95)'; /* test pads */
      [[580, 340], [640, 340], [200, 60], [260, 60], [320, 60], [380, 60]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.fill(); });
      for (var e = 0; e < 18; e++) g.fillRect(14 + e * 38, ht - 12, 26, 12); /* edge fingers */
    });
    var pcbW = 0.18, pcbD = 0.1;
    var pcb = rbox(pcbW, 0.0016, pcbD, [fr4, fr4, std(0xffffff, 0.45, 0.1, { map: pcbTex }), fr4, fr4, fr4], 0, 0.0746, -0.03, fix, 0);
    var PY = 0.0754; /* pcb top */
    function px(u) { return (u / 720 - 0.5) * pcbW; } function pz(v) { return -0.03 + (v / 400 - 0.5) * pcbD; }
    var chipMat = std(0x161616, 0.45, 0.2);
    /* QFP with legs */
    var qx = px(315), qz = pz(215), qs = 0.016;
    rbox(qs, 0.0016, qs, chipMat, qx, PY + 0.0008, qz, fix, 0.0004);
    var legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0004, 0.0004, 0.0014), M.solder, 48);
    for (var lg = 0; lg < 48; lg++) {
      var side = Math.floor(lg / 12), k2 = (lg % 12 - 5.5) * 0.0011, mm = new THREE.Matrix4(), o2 = qs / 2 + 0.0006;
      if (side === 0) mm.makeTranslation(qx + k2, PY + 0.0002, qz - o2);
      else if (side === 1) mm.makeTranslation(qx + k2, PY + 0.0002, qz + o2);
      else if (side === 2) mm.multiplyMatrices(new THREE.Matrix4().makeTranslation(qx - o2, PY + 0.0002, qz + k2), new THREE.Matrix4().makeRotationY(Math.PI / 2));
      else mm.multiplyMatrices(new THREE.Matrix4().makeTranslation(qx + o2, PY + 0.0002, qz + k2), new THREE.Matrix4().makeRotationY(Math.PI / 2));
      legs.setMatrixAt(lg, mm);
    }
    fix.add(legs);
    var dot = new THREE.Mesh(new THREE.CircleGeometry(0.0012, 12), std(0x444444, 0.6, 0)); dot.rotation.x = -Math.PI / 2; dot.position.set(qx - 0.006, PY + 0.00165, qz - 0.006); fix.add(dot);
    rbox(0.009, 0.0014, 0.005, chipMat, px(545), PY + 0.0007, pz(135), fix, 0.0003);  /* SOIC */
    rbox(0.009, 0.0014, 0.005, chipMat, px(135), PY + 0.0007, pz(335), fix, 0.0003);
    rbox(0.007, 0.0012, 0.004, chipMat, px(430), PY + 0.0006, pz(320), fix, 0.0003);
    [[px(80), pz(80)], [px(655), pz(320)]].forEach(function (p) { /* electrolytic caps */
      var c = cyl(0.0032, 0.0032, 0.008, std(0x23344a, 0.45, 0.2), p[0], PY + 0.004, p[1], fix, 18);
      cyl(0.0031, 0.0031, 0.0004, M.steel, p[0], PY + 0.0081, p[1], fix, 18);
    });
    for (var sr = 0; sr < 14; sr++) { /* SMD passives */
      var ux = 180 + (sr % 7) * 60, vz = sr < 7 ? 40 : 380 - 20;
      rbox(0.002, 0.0006, 0.0012, sr % 3 ? std(0x1a1a1a, 0.5, 0.1) : std(0xb59a6a, 0.5, 0.1), px(ux), PY + 0.0003, pz(vz), fix, 0);
    }
    rbox(0.012, 0.006, 0.0025, std(0x1a1917, 0.5, 0.1), px(60), PY + 0.003, pz(375), fix, 0.0005); /* header */
    rbox(0.008, 0.0012, 0.008, std(0x9a9a98, 0.3, 0.8), px(520), PY + 0.0008, pz(300), fix, 0.0005); /* crystal can */
    /* locating pins at pcb corners */
    [[-0.095, -0.08], [0.095, 0.02]].forEach(function (p) { cyl(0.0015, 0.0015, 0.012, M.steel, p[0], 0.072 + 0.006, p[1], fix, 10); });
    /* guide posts + acrylic press plate with pogo pins (moves) */
    [[-0.145, -0.1], [0.145, -0.1], [-0.145, 0.04], [0.145, 0.04]].forEach(function (p) {
      cyl(0.005, 0.005, 0.13, std(0xc6c9cc, 0.22, 0.95), p[0], 0.072 + 0.065, p[1], fix, 16);
    });
    var press = new THREE.Group(); press.position.set(0, 0.13, -0.03); fix.add(press);
    var acryl = new THREE.MeshPhysicalMaterial({ color: 0xe8efe8, roughness: 0.08, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.32, depthWrite: false });
    var ac = rbox(0.31, 0.01, 0.16, acryl, 0, 0, 0, press, 0.002); ac.castShadow = false;
    rbox(0.31, 0.004, 0.012, aluFx, 0, 0.007, -0.074, press, 0.001);
    rbox(0.31, 0.004, 0.012, aluFx, 0, 0.007, 0.074, press, 0.001);
    [[-0.145, -0.07], [0.145, -0.07], [-0.145, 0.07], [0.145, 0.07]].forEach(function (p) { cyl(0.008, 0.008, 0.012, std(0x2a2a2a, 0.4, 0.5), p[0], 0, p[1], press, 16); });
    var pogo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.03, 6), M.gold, 18);
    for (var pg2 = 0; pg2 < 18; pg2++) {
      var u2 = pg2 < 6 ? 580 + (pg2 % 2) * 60 : 120 + (pg2 % 12) * 45, v2 = pg2 < 6 ? 340 : 60 + (pg2 % 2) * 6;
      pogo.setMatrixAt(pg2, new THREE.Matrix4().makeTranslation(px(u2), -0.02, pz(v2) + 0.03));
    }
    press.add(pogo);
    /* two toggle clamps on the side rails */
    function toggleClamp(x, flip) {
      var tc = new THREE.Group(); tc.position.set(x, 0.072, 0.075); fix.add(tc);
      rbox(0.03, 0.008, 0.025, M.steel, 0, 0.004, 0, tc, 0.001);
      rbox(0.004, 0.03, 0.02, M.steel, -0.008, 0.019, 0, tc, 0.001);
      rbox(0.004, 0.03, 0.02, M.steel, 0.008, 0.019, 0, tc, 0.001);
      var arm = new THREE.Group(); arm.position.set(0, 0.032, 0); arm.rotation.x = 0.35; tc.add(arm);
      rbox(0.008, 0.006, 0.09, M.steel, 0, 0, -0.045, arm, 0.001);
      var spindle = cyl(0.002, 0.002, 0.03, M.steel, 0, -0.012, -0.085, arm, 10);
      cyl(0.006, 0.006, 0.006, std(0xc94a3a, 0.5, 0), 0, -0.028, -0.085, arm, 14);
      var hdl = new THREE.Group(); hdl.position.set(0, 0.032, 0.006); hdl.rotation.x = -0.9; tc.add(hdl);
      rbox(0.006, 0.006, 0.05, M.steel, 0, 0, 0.025, hdl, 0.001);
      var grip = cyl(0.006, 0.0055, 0.045, std(0xb03a2c, 0.55, 0.05), 0, 0, 0.07, hdl, 16); grip.rotation.x = Math.PI / 2;
    }
    toggleClamp(-0.1); toggleClamp(0.1);
    /* fixture cable + test pad anchors for meter leads */
    var padA = new THREE.Object3D(); padA.position.set(px(580), PY + 0.002, pz(340)); fix.add(padA);
    var padB = new THREE.Object3D(); padB.position.set(px(640), PY + 0.002, pz(340)); fix.add(padB);

    /* --- andon tower light --- */
    var andon = grp(0.13, MY, -0.06, 0, labG);
    cyl(0.022, 0.026, 0.012, std(0x1c1b19, 0.5, 0.3), 0, 0.006, 0, andon, 24);
    cyl(0.006, 0.006, 0.14, std(0xb5b8bb, 0.3, 0.85), 0, 0.082, 0, andon, 12);
    var andonCols = [[0x2a9a4a, 0x7dffa0], [0xc79a2a, 0xffd070], [0xa8322a, 0xff6050]];
    var andonSeg = andonCols.map(function (c, i) {
      var y0 = 0.16 + i * 0.034;
      var m = new THREE.MeshStandardMaterial({ color: c[0], roughness: 0.25, metalness: 0, transparent: true, opacity: 0.88, emissive: c[1], emissiveIntensity: i === 0 ? 1.3 : 0.03 });
      var sgm = cyl(0.017, 0.017, 0.032, m, 0, y0, 0, andon, 28); sgm.castShadow = false;
      cyl(0.0175, 0.0175, 0.002, std(0x8d9196, 0.35, 0.7), 0, y0 + 0.017, 0, andon, 28);
      return sgm;
    });
    cyl(0.016, 0.0175, 0.008, std(0x1c1b19, 0.5, 0.3), 0, 0.16 + 3 * 0.034 - 0.012, 0, andon, 28);
    var andonL = new THREE.PointLight(0x7dffa0, 0.18, 0.5, 2); andonL.position.set(0, 0.16, 0.03); andon.add(andonL);

    /* --- handheld barcode scanner on its stand --- */
    var scn = grp(0.16, MY, 0.13, -0.5, labG);
    cyl(0.035, 0.04, 0.01, std(0x1a1917, 0.5, 0.2), 0, 0.005, 0, scn, 24);
    var cradle = rbox(0.028, 0.05, 0.03, std(0x232220, 0.5, 0.2), 0, 0.035, 0, scn, 0.006); cradle.rotation.x = -0.3;
    var gun = new THREE.Group(); gun.position.set(0, 0.06, 0.004); gun.rotation.x = -0.45; scn.add(gun);
    rbox(0.026, 0.1, 0.026, std(0x2a2826, 0.45, 0.15), 0, 0.02, 0, gun, 0.008);
    var head = rbox(0.05, 0.035, 0.07, std(0x2a2826, 0.45, 0.15), 0, 0.078, 0.022, gun, 0.012);
    rbox(0.012, 0.012, 0.004, std(0xd0a030, 0.5, 0.1), 0, 0.045, 0.014, gun, 0.002);
    var win = plane(0.04, 0.022, new THREE.MeshBasicMaterial({ color: 0x7a1c18, toneMapped: false }), 0, 0.078, 0.0575, gun);
    var cord = tube([[0.0, 0.0, -0.01], [0.02, 0.02, -0.05], [0.0, 0.004, -0.11], [-0.06, 0.004, -0.15], [-0.12, 0.004, -0.13]], 0.002, M.cable, scn);

    /* --- fixture interface cable to the scope back --- */
    tube([[-0.25, 0.04, -0.03], [-0.32, 0.01, -0.06], [-0.38, 0.006, -0.12], [-0.46, 0.006, -0.12], [-0.52, 0.006, -0.1]], 0.004, M.cable, labG);
    /* scope probe from BNC1 to a test point */
    bench.updateMatrixWorld(true);
    function localIn(obj, parent) { var v = new THREE.Vector3(); obj.getWorldPosition(v); parent.worldToLocal(v); return v; }
    var bA = localIn(bncs[0], labG); var tA = localIn(padB, labG);
    tube([[bA.x, bA.y, bA.z + 0.01], [bA.x + 0.02, bA.y - 0.02, bA.z + 0.08], [bA.x + 0.05, 0.01, bA.z + 0.16], [tA.x - 0.04, 0.02, tA.z + 0.05], [tA.x, tA.y + 0.03, tA.z + 0.01]], 0.0022, std(0x3b4a52, 0.55, 0.05), labG);
    var probeTip = cyl(0.003, 0.0045, 0.03, std(0x2a2826, 0.5, 0.1), tA.x, tA.y + 0.018, tA.z, labG, 12);

    var labItem = reg(labG, { app: 'lab', tag: '实验室', anchor: new THREE.Vector3(-0.1, 0.215, 0.04), el: 0.55, pad: 1.0 });

    /* =========================================================
       Multimeter (visit counter) in an ochre holster, on its bail
       ========================================================= */
    var meter = grp(-0.38, MY, 0.12, 0.32);
    var tilt = new THREE.Group(); tilt.position.set(0, 0.012, 0.02); tilt.rotation.x = -1.05; meter.add(tilt);
    /* holster: body + raised bumpers */
    rbox(0.092, 0.188, 0.046, M.ochre, 0, 0.094, 0, tilt, 0.012);
    rbox(0.096, 0.03, 0.05, std(0x96752f, 0.85, 0), 0, 0.012, 0, tilt, 0.012);
    rbox(0.096, 0.03, 0.05, std(0x96752f, 0.85, 0), 0, 0.176, 0, tilt, 0.012);
    rbox(0.078, 0.168, 0.004, std(0x24221f, 0.55, 0.1), 0, 0.094, 0.0235, tilt, 0.004); /* face plate */
    var visits = '----';
    var dmmFace = ctex(320, 680, function (g, w, ht) {
      g.fillStyle = '#26241f'; g.fillRect(0, 0, w, ht);
      noise(g, w, ht, 1200, '255,255,255', '0,0,0');
      txt(g, 'BENCH 17B+', 18, 30, '700 20px ' + MONO, 'rgba(232,222,200,0.85)');
      txt(g, 'TRUE RMS MULTIMETER', 18, 52, '500 12px ' + MONO, 'rgba(232,222,200,0.5)');
      /* lcd bezel */
      g.fillStyle = '#121110'; g.fillRect(14, 66, w - 28, 160);
      /* soft keys */
      ['HOLD', 'RANGE', 'REL', 'Hz%'].forEach(function (s2, i) { rr(g, 18 + i * 72, 240, 62, 30, 6, i === 0 ? '#c9a24e' : '#4a4843'); txt(g, s2, 49 + i * 72, 261, '700 13px ' + MONO, i === 0 ? '#1a1917' : '#e2dccf', 'center'); });
      /* rotary dial ring labels */
      var cx = w / 2, cy = 420, R = 120;
      var labs = ['OFF', 'V~', 'V⎓', 'mV', 'Ω', '→|', '•))', 'Hz', 'µA', 'mA', 'A', 'VISIT'];
      g.textAlign = 'center'; g.textBaseline = 'middle';
      labs.forEach(function (lb, i) {
        var a = -Math.PI * 0.9 + i * (Math.PI * 1.8 / (labs.length - 1));
        var lx = cx + Math.cos(a - Math.PI / 2) * R, ly = cy + Math.sin(a - Math.PI / 2) * R;
        g.font = (lb === 'VISIT' ? '800 15px ' : '700 16px ') + MONO;
        g.fillStyle = lb === 'VISIT' ? '#d8b15e' : (lb === 'OFF' ? '#d26a5a' : '#e2dccf');
        g.fillText(lb, lx, ly);
        g.strokeStyle = 'rgba(226,220,207,0.35)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx + Math.cos(a - Math.PI / 2) * 96, cy + Math.sin(a - Math.PI / 2) * 96); g.lineTo(cx + Math.cos(a - Math.PI / 2) * 104, cy + Math.sin(a - Math.PI / 2) * 104); g.stroke();
      });
      /* jacks labels */
      g.textBaseline = 'alphabetic';
      ['A', 'mA µA', 'COM', 'VΩ'].forEach(function (s2, i) { txt(g, s2, 44 + i * 77, 600, '700 14px ' + MONO, i === 3 ? '#d26a5a' : '#e2dccf', 'center'); });
      txt(g, 'CAT III 600V', w / 2, 664, '600 12px ' + MONO, 'rgba(232,222,200,0.45)', 'center');
    });
    plane(0.076, 0.163, std(0xffffff, 0.55, 0.1, { map: dmmFace }), 0, 0.094, 0.0258, tilt);
    var meterTex = ctex(300, 150, function (g, w, ht) {
      g.fillStyle = '#aeb79a'; g.fillRect(0, 0, w, ht);
      var gr = g.createLinearGradient(0, 0, 0, ht); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.08)'); g.fillStyle = gr; g.fillRect(0, 0, w, ht);
      g.font = '700 74px ' + MONO; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(29,36,24,0.07)'; g.fillText('8888', w - 16, 78);
      g.fillStyle = '#1d2418'; g.fillText(visits, w - 16, 78);
      txt(g, 'AUTO', 14, 26, '700 16px ' + MONO, '#1d2418');
      txt(g, 'VISITS', 14, 134, '700 16px ' + MONO, '#1d2418');
      txt(g, '·))', w - 14, 26, '700 16px ' + MONO, '#1d2418', 'right');
      txt(g, 'TOTAL', w - 14, 134, '700 16px ' + MONO, '#1d2418', 'right');
      g.fillStyle = '#1d2418'; for (var i = 0; i < 20; i++) g.fillRect(84 + i * 9, 120, 5, i < 14 ? 6 : 2);
    });
    plane(0.064, 0.032, std(0xffffff, 0.4, 0, { map: meterTex, emissive: 0x9fb58a, emissiveIntensity: 0.08, emissiveMap: meterTex }), 0, 0.153, 0.0262, tilt);
    var dialG = new THREE.Group(); dialG.position.set(0, 0.063, 0.026); tilt.add(dialG);
    var dl = cyl(0.023, 0.024, 0.008, std(0x1a1917, 0.5, 0.1), 0, 0, 0.004, dialG, 32); dl.rotation.x = Math.PI / 2;
    rbox(0.01, 0.042, 0.008, std(0x2a2826, 0.5, 0.1), 0, 0, 0.011, dialG, 0.003);
    rbox(0.0024, 0.016, 0.0012, M.cream, 0, 0.012, 0.0155, dialG, 0);
    dialG.rotation.z = -Math.PI * 0.9 + 11 * (Math.PI * 1.8 / 11); /* pointing at VISIT */
    var jacks = [-0.028, -0.0093, 0.0093, 0.028].map(function (x, i) {
      var j = cyl(0.0042, 0.0042, 0.004, std(i === 3 ? 0x8f2f27 : 0x161514, 0.5, 0.1), x, 0.021, 0.0265, tilt, 18); j.rotation.x = Math.PI / 2;
      var hole = cyl(0.0018, 0.0018, 0.0006, M.blackPl, x, 0.021, 0.0287, tilt, 10); hole.rotation.x = Math.PI / 2;
      return j;
    });
    /* bail stand behind */
    var bail = rbox(0.06, 0.12, 0.004, std(0x7a5e28, 0.8, 0), 0, 0.06, -0.06, meter, 0.002); bail.rotation.x = 0.5;
    Promise.resolve(typeof DATA.visits === 'function' ? DATA.visits() : DATA.visits).then(function (n) {
      if (typeof n === 'number') { visits = String(n); meterTex.userData.rec.redraw(); meterItem.tip = '万用表 · 访客计数 ' + visits; }
    }).catch(function () {});
    hitBox(0.1, 0.2, 0.05, tilt, 0, 0.094, 0);
    var meterItem = reg(meter, { action: 'visits', tip: '万用表 · 访客计数', lift: { y: 0.008 } });
    /* test leads: COM (black) and VΩ (red) to the DUT pads */
    function leadTo(jack, pad, mat, bow) {
      bench.updateMatrixWorld(true);
      var a = localIn(jack, bench), b = localIn(pad, bench);
      var plug = new THREE.Vector3(); plug.copy(a);
      var m1 = a.clone().lerp(b, 0.3); m1.y = MY + 0.004; m1.x += bow;
      var m2 = a.clone().lerp(b, 0.7); m2.y = MY + 0.012; m2.x += bow * 0.6;
      tube([[a.x, a.y, a.z], [a.x + (m1.x - a.x) * 0.3, a.y - 0.01, a.z + 0.03], [m1.x, m1.y, m1.z], [m2.x, m2.y, m2.z], [b.x, b.y + 0.04, b.z + 0.02], [b.x, b.y + 0.02, b.z]], 0.0018, mat);
      var tip = cyl(0.0035, 0.003, 0.04, mat, b.x, b.y + 0.025, b.z + 0.008, bench, 14); tip.rotation.x = 0.35;
      var needle = cyl(0.0006, 0.0006, 0.012, M.steel, b.x, b.y + 0.003, b.z + 0.001, bench, 6);
    }
    leadTo(jacks[3], padA, M.cableR, 0.02);
    leadTo(jacks[2], padB, M.cable, -0.02);

    /* =========================================================
       Monitor showing this site's blog -> browser
       ========================================================= */
    var mon = grp(0.02, 0, -0.33, 0.0);
    var monMat = std(0x1d1c1a, 0.45, 0.4);
    rbox(0.22, 0.01, 0.16, monMat, 0, 0.005, 0, mon, 0.004);
    rbox(0.05, 0.2, 0.024, std(0x2a2927, 0.4, 0.6), 0, 0.105, -0.03, mon, 0.006);
    var panelG = new THREE.Group(); panelG.position.set(0, 0.27, -0.005); panelG.rotation.x = -0.06; mon.add(panelG);
    rbox(0.545, 0.33, 0.022, monMat, 0, 0, -0.008, panelG, 0.006);
    rbox(0.2, 0.15, 0.03, monMat, 0, 0, -0.026, panelG, 0.01);
    rbox(0.545, 0.022, 0.024, std(0x23221f, 0.45, 0.4), 0, -0.165 + 0.011, -0.006, panelG, 0.004); /* chin */
    var monTex = ctex(1040, 600, function (g, w, ht) {
      g.fillStyle = '#ece5d6'; g.fillRect(0, 0, w, ht);
      g.fillStyle = '#d9d0bd'; g.fillRect(0, 0, w, 64);
      ['#c45a4a', '#c9a24e', '#7a9a6a'].forEach(function (c, i) { g.fillStyle = c; g.beginPath(); g.arc(24 + i * 22, 22, 7, 0, 7); g.fill(); });
      rr(g, 110, 8, 230, 30, 6, '#ece5d6'); txt(g, '博客 · example.com', 126, 29, '500 16px ' + CJK, '#3a332a');
      rr(g, 20, 40, w - 40, 20, 4, '#f6f1e6'); txt(g, 'example.com / blog', 32, 55, '500 13px ' + MONO, '#6a6152');
      txt(g, '博客', 60, 132, '700 38px ' + SERIF, '#2a241c');
      txt(g, '还没写几篇，先把位置占上。', 60, 172, '500 20px ' + CJK, '#7a6e5e');
      g.fillStyle = 'rgba(42,36,28,0.2)'; g.fillRect(60, 194, w - 120, 2);
      txt(g, '打算写的', 60, 244, '700 22px ' + CJK, '#2a241c');
      ['为什么把个人网站做成一张桌子', 'three.js 里按真实尺寸建模', '手机上「点不开」的那个 bug'].forEach(function (t, i) {
        var y = 296 + i * 60;
        g.fillStyle = '#b08d57'; g.fillRect(64, y - 9, 8, 8);
        txt(g, t, 92, y, '500 22px ' + CJK, '#2a241c');
        g.fillStyle = 'rgba(42,36,28,0.08)'; g.fillRect(60, y + 24, w - 120, 1);
      });
      txt(g, '写好了就放在这里 ▍', 60, 500, '500 18px ' + CJK, '#9a8c74');
    });
    var monScr = plane(0.53, 0.3, glow(monTex, 0x9e978c), 0, 0.008, 0.0032, panelG);
    var monL = new THREE.PointLight(0xe8dcc8, 0.4, 1.2, 1.8); monL.position.set(0, 0, 0.25); panelG.add(monL);
    rbox(0.012, 0.003, 0.002, std(0xe8e2cf, 0.5, 0, { emissive: 0xffd8a0, emissiveIntensity: 0.6 }), 0.24, -0.154, 0.0065, panelG, 0);
    /* keyboard + mouse in front of the monitor (dressing, not clickable) */
    var kbd = grp(0.0, MY, -0.12, 0);
    rbox(0.29, 0.016, 0.1, std(0x2c2a27, 0.5, 0.2), 0, 0.008, 0, kbd, 0.005);
    var keyTex = ctex(580, 200, function (g, w, ht) {
      g.fillStyle = '#2c2a27'; g.fillRect(0, 0, w, ht);
      for (var r2 = 0; r2 < 5; r2++) for (var c2 = 0; c2 < 15; c2++) {
        var kw = (r2 === 4 && c2 > 3 && c2 < 10) ? 0 : 33;
        if (kw) rr(g, 8 + c2 * 37.6, 8 + r2 * 38, kw, 32, 4, '#d9d1c0');
      }
      rr(g, 8 + 4 * 37.6, 8 + 4 * 38, 37.6 * 6 - 4, 32, 4, '#d9d1c0');
      rr(g, 8 + 14 * 37.6, 8 + 2 * 38, 33, 32, 4, '#b08d57');
    });
    flat(0.282, 0.093, std(0xffffff, 0.6, 0, { map: keyTex }), 0, 0.0165, 0, kbd);
    var mouse = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), std(0x1c1b19, 0.62, 0.05));
    mouse.scale.set(0.7, 0.36, 1.05); mouse.position.set(0.22, MY + 0.008, -0.11); mouse.castShadow = true; bench.add(mouse);
    hitBox(0.56, 0.5, 0.18, mon, 0, 0.22, 0);
    reg(mon, { app: 'browser', tag: '博客', anchor: new THREE.Vector3(0, 0.46, 0), el: 0.45, pad: 1.05, screen: monScr });

    /* =========================================================
       Turntable -> music (record spins while playing)
       ========================================================= */
    var tt = grp(0.6, 0, 0.215, 0);
    var plinthTex = ctex(512, 128, woodDraw('#3b2a1f', '20,10,5', '120,80,50', 40));
    rbox(0.42, 0.06, 0.33, std(0xffffff, 0.45, 0, { map: plinthTex }), 0, 0.034, 0, tt, 0.006);
    [[-0.18, -0.14], [0.18, -0.14], [-0.18, 0.14], [0.18, 0.14]].forEach(function (p) { cyl(0.018, 0.02, 0.008, M.alu, p[0], 0.004, p[1], tt, 20); });
    rbox(0.4, 0.002, 0.31, std(0x1c1b19, 0.5, 0.2), 0, 0.065, 0, tt, 0.001);
    var platter = new THREE.Group(); platter.position.set(-0.04, 0.066, 0); tt.add(platter);
    cyl(0.152, 0.152, 0.014, std(0xb3b5b6, 0.3, 0.85), 0, 0.007, 0, platter, 64);
    var recTex = ctex(1024, 1024, function (g, w, ht) {
      g.setTransform(0, 1, 1, 0, 0, 0); /* cylinder cap UVs are transposed */
      var cx = w / 2;
      g.fillStyle = '#121110'; g.beginPath(); g.arc(cx, cx, cx, 0, 7); g.fill();
      for (var rr3 = 160; rr3 < cx - 8; rr3 += 2.2) {
        g.strokeStyle = 'rgba(255,255,255,' + (0.025 + Math.random() * 0.035) + ')'; g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cx, rr3, 0, 7); g.stroke();
      }
      [250, 330, 400].forEach(function (gap) { g.strokeStyle = 'rgba(0,0,0,0.8)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cx, gap, 0, 7); g.stroke(); });
      var sh2 = g.createLinearGradient(0, 0, w, ht); sh2.addColorStop(0.35, 'rgba(255,255,255,0)'); sh2.addColorStop(0.5, 'rgba(255,245,230,0.10)'); sh2.addColorStop(0.65, 'rgba(255,255,255,0)');
      g.fillStyle = sh2; g.beginPath(); g.arc(cx, cx, cx - 6, 0, 7); g.arc(cx, cx, 160, 0, 7, true); g.fill();
      g.fillStyle = '#8f2f27'; g.beginPath(); g.arc(cx, cx, 150, 0, 7); g.fill();
      g.strokeStyle = 'rgba(240,225,200,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cx, 138, 0, 7); g.stroke();
      txt(g, '你的名字', cx, cx - 58, '700 40px ' + SERIF, '#f0e4cc', 'center', 'middle');
      txt(g, '夜里的歌单 · SIDE A', cx, cx + 62, '600 22px ' + CJK, 'rgba(240,228,204,0.85)', 'center', 'middle');
      txt(g, '33⅓', cx + 96, cx, '700 18px ' + MONO, 'rgba(240,228,204,0.7)', 'center', 'middle');
      g.fillStyle = '#0c0b0a'; g.beginPath(); g.arc(cx, cx, 10, 0, 7); g.fill();
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    var record = new THREE.Mesh(new THREE.CylinderGeometry(0.1495, 0.1495, 0.0016, 96), [std(0x121110, 0.4, 0.1), std(0xffffff, 0.32, 0.1, { map: recTex }), std(0x121110, 0.4, 0.1)]);
    record.position.y = 0.0148; record.castShadow = true; record.receiveShadow = true; platter.add(record);
    cyl(0.0035, 0.0035, 0.02, M.steel, 0, 0.022, 0, platter, 12);
    /* tonearm */
    var armBase = grp(0.12, 0.066, -0.075, 0, tt);
    cyl(0.026, 0.028, 0.012, std(0x1c1b19, 0.4, 0.5), 0, 0.006, 0, armBase, 28);
    cyl(0.011, 0.012, 0.03, M.alu, 0, 0.027, 0, armBase, 18);
    var armPivot = new THREE.Group(); armPivot.position.set(0, 0.04, 0); armBase.add(armPivot);
    var armTube = cyl(0.0032, 0.0032, 0.22, M.alu, 0, 0, 0.09, armPivot, 12); armTube.rotation.x = Math.PI / 2;
    var cw = cyl(0.012, 0.012, 0.022, std(0x2a2826, 0.4, 0.6), 0, 0, -0.035, armPivot, 20); cw.rotation.x = Math.PI / 2;
    var headshell = rbox(0.02, 0.006, 0.03, std(0x1c1b19, 0.4, 0.5), -0.008, -0.004, 0.205, armPivot, 0.002); headshell.rotation.y = 0.35;
    rbox(0.004, 0.001, 0.016, M.alu, 0.008, -0.003, 0.19, armPivot, 0);
    var armRest = cyl(0.003, 0.003, 0.03, M.alu, 0.03, 0.015, 0.09, armBase, 8); armRest.position.set(0.02, 0.025, 0.11);
    var ARM_REST = 0.02, ARM_PLAY = -0.6; armPivot.rotation.y = ARM_REST;
    /* controls */
    var ttLbl = ctex(256, 48, function (g, w, ht) { g.fillStyle = '#1c1b19'; g.fillRect(0, 0, w, ht); txt(g, 'START · 33 · 45', 12, 32, '600 20px ' + MONO, 'rgba(226,218,200,0.6)'); });
    flat(0.09, 0.017, std(0xffffff, 0.6, 0, { map: ttLbl }), -0.14, 0.0665, 0.14, tt);
    cyl(0.012, 0.012, 0.008, M.alu, -0.17, 0.07, 0.12, tt, 20);
    rbox(0.014, 0.004, 0.014, M.alu, -0.15, 0.067, 0.12, tt, 0.002);
    var ttLed = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3a2a1a, toneMapped: false })); ttLed.position.set(-0.19, 0.067, 0.14); tt.add(ttLed);
    hitBox(0.42, 0.12, 0.34, tt, 0, 0.06, 0);
    reg(tt, { app: 'music', tag: '音乐', anchor: new THREE.Vector3(-0.04, 0.09, -0.02), el: 0.75, pad: 1.05, lift: { y: 0 } });
    function playing() { return !!(window.mState && mState.playing); }

    /* =========================================================
       Laptop -> terminal
       ========================================================= */
    var lap = grp(0.5, 0, -0.205, -0.12);
    var aluL = std(0x8e8f8f, 0.36, 0.75);
    rbox(0.31, 0.014, 0.215, aluL, 0, 0.007, 0, lap, 0.006);
    var kbTex = ctex(620, 430, function (g, w, ht) {
      g.fillStyle = '#8e8f8f'; g.fillRect(0, 0, w, ht);
      g.fillStyle = '#1d1d1f'; g.fillRect(36, 26, w - 72, 228);
      for (var r2 = 0; r2 < 6; r2++) for (var c2 = 0; c2 < 14; c2++) rr(g, 44 + c2 * 38.6, 32 + r2 * 37, 33, r2 === 0 ? 18 : 31, 3, '#2a2a2c');
      rr(g, 44 + 4 * 38.6, 32 + 5 * 37, 38.6 * 5 - 6, 31, 3, '#2a2a2c');
      rr(g, w / 2 - 120, 276, 240, 140, 8, '#858686', 'rgba(0,0,0,0.15)', 2);
    });
    flat(0.3, 0.208, std(0xffffff, 0.5, 0.35, { map: kbTex }), 0, 0.0142, 0, lap);
    var lid = new THREE.Group(); lid.position.set(0, 0.014, -0.106); lid.rotation.x = -0.32; lap.add(lid);
    rbox(0.31, 0.21, 0.006, aluL, 0, 0.105, -0.003, lid, 0.006);
    var termLines = ['you@bench:~$ whoami', '你的名字 / 你的职业', 'you@bench:~$ make test', 'PASS 38/38   all green', 'you@bench:~$ uptime', '从你打开这页算起', 'you@bench:~$ '];
    var termTex = ctex(600, 380, function (g, w, ht) {
      g.fillStyle = '#100f0d'; g.fillRect(0, 0, w, ht);
      g.fillStyle = '#211f1b'; g.fillRect(0, 0, w, 26);
      ['#c45a4a', '#c9a24e', '#7a9a6a'].forEach(function (c, i) { g.fillStyle = c; g.beginPath(); g.arc(16 + i * 18, 13, 5, 0, 7); g.fill(); });
      txt(g, 'you@bench — zsh', w / 2, 18, '500 13px ' + MONO, 'rgba(216,208,192,0.6)', 'center');
      termLines.forEach(function (ln, i) {
        txt(g, ln, 16, 62 + i * 40, '500 21px ' + MONO + ',' + CJK, ln.indexOf('you@') === 0 ? '#a9cfb0' : (ln.indexOf('PASS') > 0 ? '#e3c27a' : '#d8d0c0'));
      });
    });
    var lapScr = plane(0.29, 0.184, glow(termTex, 0xb8b2a6), 0, 0.107, 0.0002, lid);
    var cursorOn = true;
    var cursor = plane(0.0055, 0.009, new THREE.MeshBasicMaterial({ color: 0x8fb096, toneMapped: false }), -0.145 + 0.29 * (16 + 196) / 600, 0.107 + 0.092 - 0.184 * (62 + 6 * 40 - 7) / 380, 0.0006, lid);
    var lapGlow = new THREE.PointLight(0xe8dcc0, 0.22, 0.6, 1.8); lapGlow.position.set(0, 0.1, 0.12); lid.add(lapGlow);
    hitBox(0.32, 0.22, 0.23, lap, 0, 0.1, -0.02);
    reg(lap, { app: 'terminal', tag: '终端', anchor: new THREE.Vector3(0, 0.23, -0.12), el: 0.5, pad: 1.15, lift: { y: 0.005 }, screen: lapScr });

    /* =========================================================
       Phone on a wooden stand -> quotes
       ========================================================= */
    var ph = grp(0.29, MY, 0.015, 0.22);
    var standWood = std(0xffffff, 0.55, 0, { map: drawerTex });
    rbox(0.07, 0.012, 0.07, standWood, 0, 0.006, 0, ph, 0.004);
    var back = rbox(0.06, 0.012, 0.09, standWood, 0, 0.04, -0.02, ph, 0.004); back.rotation.x = -1.15;
    rbox(0.07, 0.012, 0.01, standWood, 0, 0.016, 0.028, ph, 0.003);
    var phoneG = new THREE.Group(); phoneG.position.set(0, 0.012, 0.022); phoneG.rotation.x = -0.32; ph.add(phoneG);
    rbox(0.072, 0.152, 0.008, std(0x1f1e1c, 0.35, 0.5), 0, 0.076, 0, phoneG, 0.008);
    var tweetIdx = 0;
    var phoneTex = ctex(360, 760, function (g, w, ht) {
      g.fillStyle = '#f3eee4'; g.fillRect(0, 0, w, ht);
      txt(g, '22:47', 26, 40, '600 22px ' + CJK, '#2a241c'); txt(g, '▮▮▮ 78%', w - 24, 40, '600 18px ' + MONO, '#2a241c', 'right');
      txt(g, '摘句', 26, 100, '700 30px ' + SERIF, '#2a241c');
      g.fillStyle = 'rgba(42,36,28,0.15)'; g.fillRect(26, 118, w - 52, 2);
      var tw = (DATA.quotes || [])[tweetIdx];
      var body = tw ? String(tw.text || '').replace(/\s+/g, ' ') : '读到就想存下来的句子。';
      g.font = '500 24px ' + CJK; g.fillStyle = '#2a241c'; g.textAlign = 'left';
      var line = '', y = 170, n = 0, words = body.split(/(\s)/);
      for (var k = 0; k < words.length && n < 12; k++) {
        var nx = line + words[k];
        if (g.measureText(nx).width > w - 52 && line) { g.fillText(line.trim(), 26, y); y += 36; n++; line = words[k]; }
        else line = nx;
      }
      if (n < 12 && line) g.fillText(line.trim(), 26, y);
      if (tw) { txt(g, (tw.from ? '— ' + tw.from + '   ' : '') + (tw.date || ''), 26, ht - 110, '500 18px ' + MONO, '#8a7c66'); }
      rr(g, w / 2 - 60, ht - 22, 120, 6, 3, 'rgba(42,36,28,0.35)');
    });
    var phScr = plane(0.066, 0.143, glow(phoneTex, 0x948e84), 0, 0.076, 0.0042, phoneG);
    cyl(0.004, 0.004, 0.002, M.blackPl, -0.022, 0.14, -0.0045, phoneG, 12);
    hitBox(0.09, 0.17, 0.08, ph, 0, 0.08, 0);
    reg(ph, { app: 'quotes', tag: '摘句', anchor: new THREE.Vector3(0, 0.18, 0), el: 0.3, pad: 1.3, lift: { y: 0.006 }, screen: phScr });

    /* =========================================================
       Ledger + calculator -> ledger
       ========================================================= */
    var led = grp(0.215, MY, 0.3, 0.05);
    var ledgerCloth = std(0x6a3034, 0.75, 0);
    rbox(0.32, 0.004, 0.225, ledgerCloth, 0, 0.002, 0, led, 0.002);
    function ledgerPage(right) {
      return ctex(560, 760, function (g, w, ht) {
        g.fillStyle = '#efe7d4'; g.fillRect(0, 0, w, ht); noise(g, w, ht, 1500, '255,255,255', '120,100,70');
        var gx = right ? 0 : w - 40, sh = g.createLinearGradient(gx, 0, gx + 40, 0);
        sh.addColorStop(right ? 0 : 1, 'rgba(60,40,20,0.22)'); sh.addColorStop(right ? 1 : 0, 'rgba(60,40,20,0)'); g.fillStyle = sh; g.fillRect(gx, 0, 40, ht);
        g.strokeStyle = 'rgba(120,150,170,0.45)'; g.lineWidth = 1.5;
        for (var y = 110; y < ht - 30; y += 34) { g.beginPath(); g.moveTo(24, y); g.lineTo(w - 24, y); g.stroke(); }
        g.strokeStyle = 'rgba(170,60,50,0.5)';
        [right ? 300 : 110, right ? 420 : 330, right ? 520 : 450].forEach(function (x) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, ht - 30); g.stroke(); });
        if (!right) {
          txt(g, '收支 · 本月', 30, 56, '700 30px ' + SERIF, '#3a2a22');
          txt(g, '项目', 40, 98, '600 18px ' + CJK, '#6a4a3a'); txt(g, '收', 350, 98, '600 18px ' + CJK, '#6a4a3a'); txt(g, '支', 465, 98, '600 18px ' + CJK, '#6a4a3a');
          var rows = ['工资', '房租', '买书', '— 两本', '咖啡豆', '修台灯', '本月结余'];
          rows.forEach(function (rw, i) {
            var y = 136 + i * 34;
            txt(g, rw, 40, y, '500 21px ' + CJK, '#2b3d5a');
            g.strokeStyle = 'rgba(43,61,90,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(240 + (i * 37) % 60, y - 7); g.lineTo(320, y - 7); g.stroke();
          });
        } else {
          txt(g, '待办', 30, 56, '700 26px ' + SERIF, '#3a2a22');
          [['写周报', '✓'], ['回邮件', '✓'], ['修台灯', '✓'], ['整理抽屉', '✓'], ['写博客', '…']].forEach(function (rw, i) {
            var y = 136 + i * 34; txt(g, rw[0], 34, y, '500 21px ' + CJK, '#2b3d5a'); txt(g, rw[1], 360, y, '600 21px ' + MONO, '#8f2f27');
          });
          g.strokeStyle = 'rgba(143,47,39,0.75)'; g.lineWidth = 3; g.beginPath(); g.ellipse(150, 440, 130, 40, -0.05, 0, 7); g.stroke();
          txt(g, '本月没超支', 70, 450, '700 28px ' + CJK, '#8f2f27');
        }
      });
    }
    var pgL = flat(0.15, 0.21, std(0xffffff, 0.85, 0, { map: ledgerPage(false) }), -0.077, 0.0068, 0, led); pgL.rotation.y = 0.0; pgL.rotation.z = 0;
    var pgR = flat(0.15, 0.21, std(0xffffff, 0.85, 0, { map: ledgerPage(true) }), 0.077, 0.0068, 0, led);
    rbox(0.15, 0.0025, 0.21, M.paper, -0.077, 0.0055, 0, led, 0.001);
    rbox(0.15, 0.0025, 0.21, M.paper, 0.077, 0.0055, 0, led, 0.001);
    pgL.position.y = 0.00685; pgR.position.y = 0.00685;
    var ribbon = rbox(0.006, 0.0006, 0.08, std(0x8f2f27, 0.6, 0), 0.0, 0.0072, 0.135, led, 0);
    /* calculator */
    var calc = grp(0.06, 0.0072, 0.02, -0.28, led);
    rbox(0.084, 0.012, 0.15, std(0x2b2a27, 0.5, 0.15), 0, 0.006, 0, calc, 0.005);
    var calcTex = ctex(336, 600, function (g, w, ht) {
      g.fillStyle = '#2b2a27'; g.fillRect(0, 0, w, ht);
      g.fillStyle = '#1a1917'; g.fillRect(16, 30, w - 32, 120);
      g.fillStyle = '#a9b39a'; g.fillRect(26, 44, w - 52, 92);
      g.font = '700 56px ' + MONO; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#20281c'; g.fillText('86420.50', w - 36, 92);
      txt(g, 'BENCH  CL-12', 20, 20, '600 14px ' + MONO, 'rgba(230,222,205,0.6)');
      var keys = ['MC', 'MR', 'M−', 'M+', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '=', '+'];
      keys.forEach(function (k, i) {
        var c3 = i % 4, r3 = Math.floor(i / 4), x = 20 + c3 * 76, y = 176 + r3 * 82;
        var col = k === '=' ? '#b08d57' : (r3 === 0 ? '#55524c' : '#d9d1c0');
        rr(g, x, y, 66, 70, 8, col);
        txt(g, k, x + 33, y + 37, '700 28px ' + MONO, r3 === 0 ? '#e2dccf' : '#2a241c', 'center', 'middle');
      });
    });
    flat(0.08, 0.143, std(0xffffff, 0.45, 0.05, { map: calcTex }), 0, 0.0122, 0, calc);
    var pencil = cyl(0.0035, 0.0035, 0.17, std(0xc9a24e, 0.6, 0), -0.03, 0.0105, -0.06, led, 6); pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.5;
    hitBox(0.34, 0.04, 0.24, led, 0, 0.02, 0);
    reg(led, { app: 'ledger', tag: '账本', anchor: new THREE.Vector3(0, 0.05, -0.08), el: 1.2, pad: 1.0, lift: { y: 0.004 } });

    /* =========================================================
       稿纸 notebook + fountain pen -> writing
       ========================================================= */
    var nb = grp(-0.585, MY, 0.25, 0.16);
    rbox(0.156, 0.008, 0.216, std(0x2e3b3a, 0.8, 0), 0, 0.004, 0, nb, 0.002);
    var gaoTex = ctex(600, 830, function (g, w, ht) {
      g.fillStyle = '#f2ead6'; g.fillRect(0, 0, w, ht); noise(g, w, ht, 1500, '255,255,255', '120,100,70');
      var cols = 15, rows = 18, cw2 = (w - 60) / cols, rh = (ht - 100) / rows;
      g.strokeStyle = 'rgba(160,60,50,0.55)'; g.lineWidth = 1.2;
      g.strokeRect(30, 60, w - 60, ht - 100);
      for (var r2 = 0; r2 < rows; r2++) {
        var y = 60 + r2 * rh;
        g.strokeRect(30, y + rh * 0.12, w - 60, rh * 0.88);
        for (var c2 = 1; c2 < cols; c2++) { g.beginPath(); g.moveTo(30 + c2 * cw2, y + rh * 0.12); g.lineTo(30 + c2 * cw2, y + rh); g.stroke(); }
      }
      txt(g, '15 × 18 = 270', w - 30, ht - 16, '500 14px ' + MONO, 'rgba(160,60,50,0.6)', 'right');
      var text = '先写下来，再慢慢改。　　　　一个细节顶十句。　　　　　写给一个具体的人看。';
      g.font = '500 ' + Math.floor(cw2 * 0.7) + 'px ' + SERIF; g.fillStyle = 'rgba(30,40,70,0.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (var i = 0; i < text.length && i < cols * 7; i++) {
        var rr4 = Math.floor(i / cols), cc = i % cols;
        g.fillText(text[i], 30 + cc * cw2 + cw2 / 2, 60 + rr4 * rh + rh * 0.56);
      }
    });
    flat(0.148, 0.208, std(0xffffff, 0.85, 0, { map: gaoTex }), 0.002, 0.0084, 0.002, nb);
    for (var ri = 0; ri < 12; ri++) { var rg2 = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.0009, 6, 14), M.steel); rg2.position.set(-0.08 + ri * 0.0145, 0.008, -0.106); rg2.rotation.y = Math.PI / 2; nb.add(rg2); }
    var pen = grp(0.03, 0.013, 0.02, 0.6, nb);
    var resin = std(0x151413, 0.25, 0.1);
    var pb = cyl(0.0055, 0.005, 0.085, resin, 0, 0, 0, pen, 20); pb.rotation.z = Math.PI / 2;
    var pc = cyl(0.006, 0.006, 0.06, resin, -0.07, 0, 0, pen, 20); pc.rotation.z = Math.PI / 2;
    var band = cyl(0.0062, 0.0062, 0.004, M.gold, -0.04, 0, 0, pen, 20); band.rotation.z = Math.PI / 2;
    rbox(0.04, 0.0015, 0.0025, M.gold, -0.075, 0.0062, 0, pen, 0.0005);
    var nib = cyl(0.0001, 0.004, 0.016, M.gold, 0.05, 0, 0, pen, 12); nib.rotation.z = -Math.PI / 2;
    hitBox(0.17, 0.03, 0.23, nb, 0, 0.012, 0);
    reg(nb, { app: 'writing', tag: '写作', anchor: new THREE.Vector3(0, 0.03, -0.09), el: 1.2, pad: 1.1, lift: { y: 0.004 } });

    /* =========================================================
       Staff badge on a little stand -> about
       ========================================================= */
    var badgeG = grp(-0.745, 0, 0.27, 0.42);
    cyl(0.03, 0.034, 0.01, std(0x26221e, 0.4, 0.6), 0, 0.005, 0, badgeG, 28);
    cyl(0.002, 0.002, 0.06, M.steel, 0, 0.04, -0.004, badgeG, 8);
    var bcard = new THREE.Group(); bcard.position.set(0, 0.112, 0); bcard.rotation.x = -0.18; badgeG.add(bcard);
    rbox(0.058, 0.09, 0.003, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0, 0.001, bcard, 0.003).castShadow = false;
    rbox(0.054, 0.086, 0.0012, std(0xf2ecd9, 0.6, 0), 0, 0, 0, bcard, 0.002);
    var badgeTex = ctex(432, 688, function (g, w, ht) {
      g.fillStyle = '#f2ecd9'; g.fillRect(0, 0, w, ht);
      g.fillStyle = '#8f2f27'; g.fillRect(0, 0, w, 120);
      rr(g, w / 2 - 50, 26, 100, 22, 11, '#f2ecd9');
      txt(g, 'NIGHT LAB', w / 2, 96, '700 30px ' + MONO, '#f6efe0', 'center');
      g.fillStyle = '#cdbfa6'; g.fillRect(w / 2 - 100, 150, 200, 240);
      g.fillStyle = '#3a342c'; g.beginPath(); g.arc(w / 2, 240, 52, 0, 7); g.fill();
      g.beginPath(); g.arc(w / 2, 380, 92, Math.PI, 0); g.fill();
      txt(g, '你的名字', w / 2, 470, '700 64px ' + SERIF, '#2a241c', 'center');
      txt(g, '你的职业 · 夜班', w / 2, 520, '500 28px ' + CJK, '#4a5550', 'center');
      txt(g, 'ID 0001', w / 2, 562, '600 22px ' + MONO, '#7c8882', 'center');
      g.fillStyle = '#1c2321';
      for (var i = 0; i < 46; i++) { var bw = (i * 7 + 3) % 4 + 1; g.fillRect(60 + i * 7, 600, bw * 1.6, 60); }
    });
    plane(0.054, 0.086, std(0xffffff, 0.55, 0, { map: badgeTex }), 0, 0, 0.0007, bcard);
    rbox(0.018, 0.008, 0.006, M.steel, 0, 0.046, 0, bcard, 0.002);
    tube([[0.0, 0.002, 0.03], [0.04, 0.002, 0.05], [0.07, 0.002, 0.02], [0.05, 0.002, -0.02], [0.01, 0.003, -0.01], [-0.02, 0.002, 0.02]], 0.0025, std(0x8f2f27, 0.75, 0), badgeG);
    hitBox(0.13, 0.22, 0.09, badgeG, 0, 0.09, 0);
    reg(badgeG, { app: 'about', tag: '关于我', anchor: new THREE.Vector3(0, 0.17, 0), el: 0.25, pad: 1.6, rectObj: bcard, lift: { y: 0.006 } });

    /* =========================================================
       Mug (coffee) + small dressing
       ========================================================= */
    var mug = grp(0.745, 0, -0.07, 0.4);
    var cer = std(0xe9e1cf, 0.35, 0.02);
    var mugOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.038, 0.095, 40, 1, true), cer); mugOuter.position.y = 0.0475; mugOuter.castShadow = true; mug.add(mugOuter);
    var mugIn = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.035, 0.09, 40, 1, true), std(0xd9d0bc, 0.4, 0, { side: THREE.BackSide })); mugIn.position.y = 0.05; mug.add(mugIn);
    cyl(0.038, 0.038, 0.004, cer, 0, 0.002, 0, mug, 40);
    var lip = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.002, 8, 40), cer); lip.rotation.x = Math.PI / 2; lip.position.y = 0.095; mug.add(lip);
    cyl(0.0355, 0.0355, 0.002, std(0x2a160b, 0.15, 0.0), 0, 0.078, 0, mug, 32);
    var handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 10, 24, Math.PI * 1.2), cer);
    handle.position.set(0.04, 0.05, 0); handle.rotation.z = -Math.PI * 0.6; handle.castShadow = true; mug.add(handle);
    reg(mug, { action: 'coffee', tip: '今天第三杯咖啡', lift: { y: 0.004 } });
    /* screwdriver + solder spool + loose screws */
    var sd = grp(-0.28, MY + 0.008, 0.3, -0.5);
    var hd = cyl(0.008, 0.009, 0.08, std(0x8f2f27, 0.5, 0.05), 0, 0, 0, sd, 16); hd.rotation.z = Math.PI / 2;
    var sh = cyl(0.0022, 0.0022, 0.08, std(0xc8cfd6, 0.22, 0.95), 0.08, -0.001, 0, sd, 10); sh.rotation.z = Math.PI / 2;
    var spool = grp(-0.25, MY, -0.15, 0);
    cyl(0.03, 0.03, 0.005, std(0x2a2f33, 0.5, 0.3), 0, 0.0025, 0, spool, 28);
    cyl(0.024, 0.024, 0.03, std(0xa8a8a2, 0.3, 0.85), 0, 0.02, 0, spool, 28);
    cyl(0.03, 0.03, 0.005, std(0x2a2f33, 0.5, 0.3), 0, 0.0375, 0, spool, 28);
    [[0.06, 0.33], [0.075, 0.315], [-0.14, 0.31]].forEach(function (p) { cyl(0.0028, 0.0028, 0.002, M.steel, p[0], MY + 0.001, p[1], bench, 8); });

    /* ---------- dust motes in the lamp cone ---------- */
    var moteTex = ctex(64, 64, function (g, w, ht) {
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,236,200,1)'); gr.addColorStop(0.35, 'rgba(255,220,170,0.45)'); gr.addColorStop(1, 'rgba(255,210,150,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, ht);
    });
    var NM = REDUCED ? 0 : (MOBILE ? 40 : 90);
    var mpos = new Float32Array(NM * 3), mseed = new Float32Array(NM * 3);
    for (var mi = 0; mi < NM; mi++) { mseed[mi * 3] = Math.random() * 6.28; mseed[mi * 3 + 1] = 0.15 + Math.random() * 0.35; mseed[mi * 3 + 2] = Math.random(); }
    var mgeo = new THREE.BufferGeometry(); mgeo.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
    var motes = new THREE.Points(mgeo, new THREE.PointsMaterial({ map: moteTex, size: 0.006, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false }));
    if (NM) bench.add(motes);
    var moteA = new THREE.Vector3();
    function moveMotes(t) {
      bulb.getWorldPosition(moteA); bench.worldToLocal(moteA);
      var b = SPOT_AIM;
      for (var i = 0; i < NM; i++) {
        var k = (mseed[i * 3 + 2] + t * 0.012 * mseed[i * 3 + 1]) % 1;
        var px2 = moteA.x + (b.x - moteA.x) * k, py = moteA.y + (b.y - moteA.y) * k, pz2 = moteA.z + (b.z - moteA.z) * k;
        var rad = 0.015 + k * 0.2, ang = mseed[i * 3] + t * 0.08 * mseed[i * 3 + 1];
        mpos[i * 3] = px2 + Math.cos(ang) * rad * Math.sin(mseed[i * 3] * 3.1);
        mpos[i * 3 + 1] = py + Math.sin(t * mseed[i * 3 + 1] + mseed[i * 3]) * 0.015;
        mpos[i * 3 + 2] = pz2 + Math.sin(ang) * rad * Math.cos(mseed[i * 3] * 2.3);
      }
      mgeo.attributes.position.needsUpdate = true;
    }
    /* ---------- hover highlight bookkeeping ---------- */
    items.forEach(function (it) {
      it.meshes = [];
      it.obj.traverse(function (o) {
        if (!o.isMesh || !o.material || !o.material.emissive) return;
        var p = o, own = null;
        while (p) { if (p.userData.item) { own = p.userData.item; break; } p = p.parent; }
        if (own !== it) return;
        o.material = o.material.clone();
        o.userData.e0 = o.material.emissive.clone(); o.userData.ei0 = o.material.emissiveIntensity;
        it.meshes.push(o);
      });
    });
    var HL = new THREE.Color(0x3a3020);

    /* ---------- camera: fit, parallax, pan, focus ---------- */
    var cam = h.camera;
    var HOME_EL = 0.47; /* elevation (rad); portrait uses a steeper view */
    var st = {
      tg: new THREE.Vector3(0, 1.0, 0), tgT: new THREE.Vector3(0, 1.0, 0),
      pos: new THREE.Vector3(), posT: new THREE.Vector3(),
      dist: 14, pan: 0, panT: 0, panMax: 0, par: new THREE.Vector2(), parT: new THREE.Vector2(),
      focus: null, ox: 0, oy: 0, oxT: 0, oyT: 0, baseOy: 0
    };
    function V(a) { return a.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }); }
    function VS(a) { return V(a).map(function (v) { return v.multiplyScalar(SC); }); }
    /* metres -> world: desk corners, drawer stack, wall tops */
    var fitPts = VS([[-0.82, -0.02, 0.42], [0.82, -0.02, 0.42], [-0.82, 0, -0.42], [0.82, 0, -0.42], [0.78, -0.17, 0.41], [-0.3, 0.77, -0.53], [0.4, 0.77, -0.53], [-0.8, 0.75, -0.55], [0.8, 0.72, -0.55]]);
    var shortPts = VS([[-0.82, -0.02, 0.42], [0.82, -0.02, 0.42], [-0.82, 0, -0.42], [0.82, 0, -0.42], [0.78, -0.12, 0.41], [-0.3, 0.77, -0.53], [0.4, 0.77, -0.53], [-0.8, 0.75, -0.55], [0.8, 0.72, -0.55]]);
    var corePts = VS([[-0.83, 0, 0.42], [0.83, 0, 0.42], [-0.83, 0, -0.42], [0.83, 0, -0.42], [0.78, -0.12, 0.41], [-0.8, 0.75, -0.55], [0.8, 0.72, -0.55]]);
    var HOME_TG = new THREE.Vector3(0, 1.0, 0.0);
    function homePos(dist, pan, out) {
      out.set(pan, HOME_TG.y + Math.sin(HOME_EL) * dist, HOME_TG.z + Math.cos(HOME_EL) * dist);
      return out;
    }
    var tmpV = new THREE.Vector3(), tmpP = new THREE.Vector3();
    function fits(dist, pts, mx, my) {
      homePos(dist, 0, tmpP);
      cam.position.copy(tmpP); cam.lookAt(HOME_TG); cam.updateMatrixWorld(true);
      for (var i = 0; i < pts.length; i++) {
        tmpV.copy(pts[i]).project(cam);
        if (Math.abs(tmpV.x) > mx || Math.abs(tmpV.y) > my) return false;
      }
      return true;
    }
    var portrait = false;
    function sheetLayout() { return portrait || h.stage.clientWidth <= 760; }
    function fitBench() {
      var w = h.stage.clientWidth, ht = h.stage.clientHeight;
      if (!w || !ht) return;
      var asp = w / ht;
      portrait = asp < 0.95;
      HOME_EL = portrait ? 0.72 : 0.47;
      cam.aspect = asp; cam.fov = portrait ? 46 : (asp < 1.4 ? 38 : 33);
      cam.clearViewOffset(); cam.updateProjectionMatrix();
      /* usable vertical band: below the title on phones, above the guide bar everywhere */
      var top = 0, bot = ht;
      var hud = document.getElementById('hud'), gd = document.getElementById('guide');
      if (hud && (portrait || ht <= 820)) top = Math.min(ht * 0.4, hud.getBoundingClientRect().bottom + 6);
      if (gd && gd.offsetParent !== null) bot = Math.max(ht * 0.6, gd.getBoundingClientRect().top - 6);
      var band = (bot - top) / ht;
      var pts = portrait ? corePts : (ht <= 820 ? shortPts : fitPts);
      var mx = portrait ? 0.97 : 0.93, my = band * 0.95;
      var lo = 4, hi = 80;
      for (var it = 0; it < 24; it++) { var mid = (lo + hi) / 2; if (fits(mid, pts, mx, my)) hi = mid; else lo = mid; }
      st.dist = hi;
      /* fog follows the framing distance so a far (phone) camera doesn't drown the desk */
      if (s.fog) { s.fog.near = hi * 0.8; s.fog.far = hi * 1.9; }
      /* landscape: nudge the desk right so the wall clears the title block */
      st.baseOx = 0;
      if (!portrait && hud) {
        var hr = hud.getBoundingClientRect();
        st.baseOx = -Math.min(hr.right * 0.35, w * 0.07);
      }
      st.baseOy = ht / 2 - (top + bot) / 2;
      st.panMax = 0;
      st.pan = st.panT = Math.max(-st.panMax, Math.min(st.panMax, st.panT));
      placeSpot();
      if (!st.focus) { homePos(st.dist, st.pan, st.posT); st.pos.copy(st.posT); }
      applyOffset(true);
    }
    function applyOffset(snap) {
      st.oxT = st.focus ? 0 : (st.baseOx || 0); st.oyT = st.baseOy;
      var md = st.focus ? modeOf(st.focus) : null;
      var p = st.focus ? livePanel() : null;
      if (p && md !== 'side' && md !== 'mini') { st.oyT = 0; p = null; }
      if (p) {
        var rc = p.getBoundingClientRect();
        if (sheetLayout() || md === 'mini') { st.oyT = (rc.height + 18) / 2; } else { st.oyT = 0; st.oxT = (rc.width + 16) / 2; }
      }
      if (snap) { st.ox = st.oxT; st.oy = st.oyT; }
    }
    function modeOf(app) { return (window.APP_MODE && window.APP_MODE[app]) || 'side'; }
    function livePanel() { return document.querySelector('.panel:not(.closing):not(.closing-flip)'); }
    function setView() {
      var w = h.stage.clientWidth, ht = h.stage.clientHeight;
      if (Math.abs(st.ox) < 0.3 && Math.abs(st.oy) < 0.3) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); return; }
      cam.setViewOffset(w, ht, st.ox, st.oy, w, ht);
    }
    var fBox = new THREE.Box3(), fSph = new THREE.Sphere();
    function focusOn(app) {
      var it = null;
      for (var i = 0; i < items.length; i++) if (items[i].app === app) { it = items[i]; break; }
      if (!it) return;
      st.focus = app;
      var o = it.parentFocus || it.obj, fi = o.userData.item || it;
      bench.updateMatrixWorld(true);
      fBox.setFromObject(o); fBox.getBoundingSphere(fSph);
      /* free viewport left beside / above the panel */
      var w = h.stage.clientWidth, ht = h.stage.clientHeight, fw = w, fh = ht;
      var md = modeOf(app);
      if ((md === 'monitor' || md === 'laptop' || md === 'phone') && it.screen) {
        /* fly straight at the display so the panel can grow out of it */
        var m = it.screen, c = new THREE.Vector3(), q = new THREE.Quaternion(), ws = new THREE.Vector3();
        m.getWorldPosition(c); m.getWorldQuaternion(q); m.getWorldScale(ws);
        var nrm = new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
        var sw = m.geometry.parameters.width * ws.x, sh = m.geometry.parameters.height * ws.y;
        var tv2 = Math.tan(cam.fov * Math.PI / 360), asp = w / Math.max(1, ht);
        var fH = md === 'phone' ? 0.82 : (md === 'laptop' ? 0.74 : 0.8), fW = md === 'phone' ? 0.86 : 0.88;
        var d = Math.max(sh / (fH * 2 * tv2), sw / (fW * 2 * tv2 * asp));
        st.tgT.copy(c); st.posT.copy(c).addScaledVector(nrm, d);
        applyOffset(false);
        if (REDUCED) { st.pos.copy(st.posT); st.tg.copy(st.tgT); st.ox = st.oxT; st.oy = st.oyT; }
        return;
      }
      var pnl = (md === 'side' || md === 'mini') ? livePanel() : null;
      if (pnl) { var rc = pnl.getBoundingClientRect(); if (sheetLayout() || md === 'mini') fh = Math.max(120, ht - rc.height - 18); else fw = Math.max(160, w - rc.width - 16); }
      var tv = Math.tan(cam.fov * Math.PI / 360);
      var effV = Math.atan(tv * fh / ht), effH = Math.atan(tv * fw / ht);
      var half = Math.min(effV, effH);
      var dist = Math.max(1.6, fSph.radius * (fi.pad || 1.25) * (md !== 'side' && md !== 'mini' ? 1.35 : (sheetLayout() ? 0.9 : 1)) / Math.sin(half));
      var el = fi.el == null ? 0.42 : fi.el;
      var dir = new THREE.Vector3(fSph.center.x * 0.035, 0, 1).normalize();
      if (fi.lift && fi.lift.zf) fSph.center.z += fi.lift.zf * SC * 0.8;
      st.tgT.copy(fSph.center);
      st.posT.set(fSph.center.x + dir.x * Math.cos(el) * dist, fSph.center.y + Math.sin(el) * dist, fSph.center.z + dir.z * Math.cos(el) * dist);
      applyOffset(false);
      if (REDUCED) { st.pos.copy(st.posT); st.tg.copy(st.tgT); st.ox = st.oxT; st.oy = st.oyT; }
    }
    function goHome() {
      st.focus = null;
      st.tgT.copy(HOME_TG);
      homePos(st.dist, st.pan, st.posT);
      applyOffset(false);
      if (REDUCED) { st.pos.copy(st.posT); st.tg.copy(st.tgT); st.ox = st.oxT; st.oy = st.oyT; }
    }
    window.__benchFocusFor = function (app) {
      /* panel just mounted: wait a frame so its size is known */
      requestAnimationFrame(function () { focusOn(app); });
      setTags();
    };
    window.__benchHome = function () { goHome(); setTags(); };
    window.__benchProj = function (x, y, z) { var v = new THREE.Vector3(x, y, z).project(cam); return [Math.round((v.x * 0.5 + 0.5) * h.stage.clientWidth), Math.round((-v.y * 0.5 + 0.5) * h.stage.clientHeight)]; };
    window.__benchSelfTest = function () {
      var out = [], bx = new THREE.Box3(), c = new THREE.Vector3();
      items.forEach(function (it) {
        bx.setFromObject(it.obj); bx.getCenter(c);
        if (it.anchor) { c.copy(it.anchor); it.obj.localToWorld(c); c.y -= 0.25; }
        var p = c.clone().project(cam), rc = h.stage.getBoundingClientRect();
        var x = (p.x * 0.5 + 0.5) * rc.width + rc.left, y = (-p.y * 0.5 + 0.5) * rc.height + rc.top;
        var got = pickItem(x, y);
        out.push((it.app || it.action) + '@' + Math.round(x) + ',' + Math.round(y) + '=' + (got ? (got.app || got.action) : '-'));
      });
      return out.join(' ');
    };
    var rBox = new THREE.Box3(), rV = new THREE.Vector3();
    window.__benchRectFor = function (app) {
      var it = null;
      for (var i = 0; i < items.length; i++) if (items[i].app === app) { it = items[i]; break; }
      if (!it) return null;
      bench.updateMatrixWorld(true); cam.updateMatrixWorld(true);
      rBox.setFromObject(it.screen || it.rectObj || it.obj);
      var rc = h.stage.getBoundingClientRect(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (var k = 0; k < 8; k++) {
        rV.set(k & 1 ? rBox.max.x : rBox.min.x, k & 2 ? rBox.max.y : rBox.min.y, k & 4 ? rBox.max.z : rBox.min.z).project(cam);
        if (rV.z > 1 || rV.z < -1) return null;
        var sx = rc.left + (rV.x * 0.5 + 0.5) * rc.width, sy = rc.top + (-rV.y * 0.5 + 0.5) * rc.height;
        x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
      }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    window.__benchCam = function () { return { calls: h.renderer.info.render.calls, tris: h.renderer.info.render.triangles, pos: cam.position.toArray(), tg: st.tg.toArray(), focus: st.focus, dist: st.dist, ox: st.ox, oy: st.oy }; };
    if (window.__panelOpenId && window.__panelOpenId()) window.__benchFocusFor(window.__panelOpenId());

    fitBench();
    observeSize(h, function (w2, ht2) { if (h.renderer) h.renderer.setSize(w2, ht2); fitBench(); if (st.focus) focusOn(st.focus); });

    /* ---------- floating tags + tooltip ---------- */
    var SHOW_TAGS = false; /* hover tooltip names objects; persistent tags off */
    var tagLayer = document.getElementById('tags');
    var tipEl = document.getElementById('tip');
    var tagEls = [];
    items.forEach(function (it) {
      if (!it.tag || !tagLayer || !SHOW_TAGS) return;
      var b = document.createElement('span'); b.className = 'tag3d'; b.textContent = it.tag;
      tagLayer.appendChild(b); tagEls.push({ el: b, it: it });
    });
    function setTags() { document.body.classList.toggle('bench-focused', !!(window.__panelOpenId && window.__panelOpenId())); }
    var aV = new THREE.Vector3();
    function placeTags() {
      if (!tagEls.length) return;
      var w = h.stage.clientWidth, ht = h.stage.clientHeight;
      tagEls.forEach(function (te) {
        aV.copy(te.it.anchor); te.it.obj.localToWorld(aV); aV.project(cam);
        var x = (aV.x * 0.5 + 0.5) * w, y = (-aV.y * 0.5 + 0.5) * ht;
        var vis = aV.z < 1 && x > 36 && x < w - 36 && y > 20 && y < ht;
        te.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
        te.el.classList.toggle('off', !vis);
        te.el.classList.toggle('hot', hover === te.it || !!(hover && hover.parentFocus === te.it.obj));
      });
    }

    /* ---------- picking ---------- */
    var clickables = items.map(function (it) { return it.obj; });
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function pickItem(cx, cy) {
      var rc = h.stage.getBoundingClientRect();
      if (!rc.width || !rc.height) return null;
      ndc.x = ((cx - rc.left) / rc.width) * 2 - 1;
      ndc.y = -((cy - rc.top) / rc.height) * 2 + 1;
      ray.setFromCamera(ndc, cam);
      var hits = ray.intersectObjects(clickables, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        while (o && !o.userData.item) o = o.parent;
        if (o) return o.userData.item;
      }
      return null;
    }
    /* fingers are fat: on touch, a miss looks in two small rings around the tap */
    function pickNear(cx, cy) {
      var it = pickItem(cx, cy); if (it) return it;
      var R = [11, 22];
      for (var r = 0; r < R.length; r++) for (var a = 0; a < 8; a++) {
        it = pickItem(cx + Math.cos(a * Math.PI / 4) * R[r], cy + Math.sin(a * Math.PI / 4) * R[r]);
        if (it) return it;
      }
      return null;
    }
    window.__benchPickNear = function (cx, cy) { var it = pickNear(cx, cy); return it ? (it.app || it.action) : null; };
    window.__benchPick = function (cx, cy) { var it = pickItem(cx, cy); return it ? (it.app || it.action) : null; };
    function activate(it) {
      if (!it) return;
      if (tipEl) tipEl.classList.remove('on');
      if (it.app) { if (typeof window.openApp === 'function') window.openApp(it.app); return; }
      if (it.action === 'lamp') {
        lampOn = !lampOn; spot.intensity = lampOn ? SPOT_I : 0; motes.visible = lampOn;
        bulb.material.color.set(lampOn ? 0xfff1d0 : 0x6b6152); shadeIn.material.color.set(lampOn ? 0xffe2b0 : 0x3a332a);
        if (window.toast) toast(lampOn ? '开灯，继续干活' : '关灯了——屏幕还亮着');
      } else if (it.action === 'visits') {
        if (window.toast) toast(visits !== '----' ? '万用表读数：第 ' + visits + ' 位访客（含你）' : '万用表还在测…');
      } else if (it.action === 'coffee') {
        if (window.toast) toast('☕ 第三杯了，今晚又不用睡了');
      }
    }
    var hover = null;
    var desk = document.getElementById('desktop');
    var pd = null, dragging = false;
    function onDesk(e) { return e.target === desk || e.target === h.renderer.domElement; }
    document.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) { pd = null; return; }
      pd = onDesk(e) ? { x: e.clientX, y: e.clientY, t: Date.now(), pan0: st.panT } : null;
      dragging = false;
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (pd) {
        var dx = e.clientX - pd.x, dy = e.clientY - pd.y;
        if (dx * dx + dy * dy > 81) dragging = true;
        if (dragging && st.panMax > 0 && !st.focus) {
          st.panT = Math.max(-st.panMax, Math.min(st.panMax, pd.pan0 - dx * (st.dist / Math.max(1, h.stage.clientWidth)) * 1.1));
          homePos(st.dist, st.panT, st.posT);
          document.body.classList.add('bench-touched');
        }
      }
      if (e.pointerType === 'mouse') {
        var w = window.innerWidth, ht = window.innerHeight;
        st.parT.set((e.clientX / w - 0.5), (e.clientY / ht - 0.5));
      }
      if (!onDesk(e)) { if (hover) { hover = null; tipEl && tipEl.classList.remove('on'); desk.style.cursor = ''; } return; }
      if (e.pointerType !== 'mouse') return;
      var it = pickItem(e.clientX, e.clientY);
      if (it !== hover) { hover = it; desk.style.cursor = it ? 'pointer' : ''; }
      if (tipEl) {
        if (it) {
          var name = it.tip || (it.app && window.appById && appById[it.app] ? appById[it.app].name : '');
          tipEl.textContent = name;
          tipEl.style.transform = 'translate(' + (e.clientX + 14) + 'px,' + (e.clientY + 16) + 'px)';
          tipEl.classList.toggle('on', !!name);
        } else tipEl.classList.remove('on');
      }
    });
    document.addEventListener('pointerup', function (e) {
      if (!pd) return;
      var was = pd; pd = null;
      var dx = e.clientX - was.x, dy = e.clientY - was.y, dt = Date.now() - was.t;
      if (!onDesk(e) || dragging || dx * dx + dy * dy > 81 || dt > 700) return;
      var it = e.pointerType === 'mouse' ? pickItem(e.clientX, e.clientY) : pickNear(e.clientX, e.clientY);
      document.body.classList.add('bench-touched');
      if (it) activate(it);
      else if (window.__panelOpenId && window.__panelOpenId() && typeof window.closePanel === 'function') window.closePanel();
    }, true);
    document.documentElement.addEventListener('mouseleave', function () { st.parT.set(0, 0); });
    document.addEventListener('pointercancel', function () { pd = null; dragging = false; }, true);

    /* ---------- animate ---------- */
    var frame = 0, lastT = 0, cursorT = 0, tweetT = 0, ttWasPlaying = null;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawWave(lastT || 0); });
    startLoop(h, function (t) {
      frame++;
      var dt = Math.min(0.05, Math.max(0.001, t - lastT)); lastT = t;
      var k = REDUCED ? 1 : 1 - Math.pow(0.0025, dt); /* ~ critically damped follow */
      if (!REDUCED) {
        if (frame % 2 === 0) drawWave(t);
        /* fixture cycle: press down (testing, amber) -> up (pass, green) */
        var cyc = (t % 6) / 6, down = cyc < 0.12 ? cyc / 0.12 : (cyc < 0.45 ? 1 : (cyc < 0.57 ? 1 - (cyc - 0.45) / 0.12 : 0));
        down = down * down * (3 - 2 * down);
        press.position.y = 0.152 - 0.041 * down;
        var testing = cyc > 0.1 && cyc < 0.47;
        andonSeg[0].material.emissiveIntensity = testing ? 0.05 : 1.3;
        andonSeg[1].material.emissiveIntensity = testing ? (Math.sin(t * 9) > 0 ? 1.2 : 0.2) : 0.03;
        andonL.color.setHex(testing ? 0xffd070 : 0x7dffa0);
        cursorT += dt; if (cursorT > 0.55) { cursorT = 0; cursorOn = !cursorOn; cursor.visible = cursorOn; }
        tweetT += dt; if (tweetT > 9 && DATA.quotes && DATA.quotes.length) { tweetT = 0; tweetIdx = (tweetIdx + 1) % DATA.quotes.length; phoneTex.userData.rec.redraw(); }
        moveMotes(t);
      } else if (frame === 1) drawWave(0);
      /* turntable: spin while the music app plays */
      var pl = playing();
      if (pl && !REDUCED) platter.rotation.y -= dt * 3.49;
      armPivot.rotation.y += ((pl ? ARM_PLAY : ARM_REST) - armPivot.rotation.y) * (REDUCED ? 1 : Math.min(1, dt * 3));
      if (pl !== ttWasPlaying) { ttWasPlaying = pl; ttLed.material.color.setHex(pl ? 0xff6a3a : 0x3a2a1a); }
      /* hover easing */
      items.forEach(function (it) {
        var target = hover === it ? 1 : 0;
        if (st.focus && it.app === st.focus) target = 1;
        it.hv += (target - it.hv) * (REDUCED ? 1 : Math.min(1, dt * 10));
        var fv = st.focus && it.app === st.focus ? 1 : 0;
        it.fv = (it.fv || 0) + (fv - (it.fv || 0)) * (REDUCED ? 1 : Math.min(1, dt * 5));
        if (it.lift) {
          if (it.lift.y) it.obj.position.y = it.base.y + it.lift.y * it.hv;
          if (it.lift.z) it.obj.position.z = it.base.z + it.lift.z * it.hv + (it.lift.zf || 0) * it.fv;
        }
        for (var mi2 = 0; mi2 < it.meshes.length; mi2++) {
          var ms = it.meshes[mi2];
          ms.material.emissive.copy(ms.userData.e0).lerp(HL, it.hv * 0.9);
        }
      });
      /* camera follow */
      st.par.lerp(st.parT, REDUCED ? 1 : Math.min(1, dt * 3));
      st.pos.lerp(st.posT, k); st.tg.lerp(st.tgT, k);
      st.ox += (st.oxT - st.ox) * k; st.oy += (st.oyT - st.oy) * k;
      var sway = REDUCED ? 0 : (st.focus ? (modeOf(st.focus) === 'side' || modeOf(st.focus) === 'mini' ? 0.25 : 0) : 1);
      cam.position.set(st.pos.x + st.par.x * 0.9 * sway, st.pos.y - st.par.y * 0.45 * sway, st.pos.z);
      cam.lookAt(st.tg.x + (st.focus ? 0 : st.pan), st.tg.y, st.tg.z);
      setView();
      cam.updateProjectionMatrix();
      placeTags();
      /* a centred panel covers the scene: once the camera has settled, repaint less often */
      var fm = st.focus ? modeOf(st.focus) : null;
      if (fm && fm !== 'side' && fm !== 'mini' && st.pos.distanceToSquared(st.posT) < 0.0004 && frame % 4) return;
      h.renderer.render(s, cam);
    });
  }

  /* ---------- start ---------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startBench);
  else startBench();
  return { dispose: dispose };
})();
