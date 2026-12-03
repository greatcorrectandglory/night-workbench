/* night-workbench · panels.js
 * The 2D layer: one panel at a time, each presented the way its object on the
 * desk would present it (APP_MODE). With the 3D bench running, the panel's
 * "anchor" element grows out of the object's projected screen rect
 * (window.__benchRectFor) after the camera has moved to it, and shrinks back
 * into it on close (FLIP). Without WebGL, or with reduced motion, panels fade.
 * Content lives in <template id="tpl-…"> in index.html and js/content.js.
 */
var SITE=window.SITE||{};
var APPS=[
 {id:'about',    name:'关于我',  tpl:'tpl-about'},
 {id:'projects', name:'作品',    tpl:'tpl-projects'},
 {id:'files',    name:'文件',    tpl:'tpl-files'},
 {id:'trash',    name:'放下的',  tpl:'tpl-trash'},
 {id:'lab',      name:'实验室',  tpl:'tpl-lab'},
 {id:'terminal', name:'终端',    tpl:'tpl-terminal', term:true},
 {id:'writing',  name:'写作',    tpl:'tpl-writing'},
 {id:'ledger',   name:'账本',    tpl:'tpl-ledger'},
 {id:'route',    name:'远行计划',tpl:'tpl-route'},
 {id:'music',    name:'音乐',    tpl:'tpl-music'},
 {id:'watch',    name:'片单',    tpl:'tpl-watch'},
 {id:'quotes',   name:'摘句',    tpl:'tpl-quotes'},
 {id:'guestbook',name:'留言板',  tpl:'tpl-guestbook'},
 {id:'browser',  name:'博客',    tpl:'tpl-browser'}
];
var appById={}; APPS.forEach(function(a){appById[a.id]=a;});
window.appById=appById;

/* ================= PANELS ================= */
var winsEl=document.getElementById('wins');
var openWins={};
function isMobile(){return window.innerWidth<=760;}
/* Each object on the desk presents its content in its own way:
   monitor/laptop/phone = the panel IS the device's screen; badge = a two-sided
   card on a lanyard; drawer = looking down into an open drawer; paper/note =
   a sheet lifted off the desk; mini = a small player; side = a plain side panel. */
var APP_MODE={browser:'monitor',terminal:'laptop',quotes:'phone',music:'mini',writing:'paper',ledger:'paper',route:'paper',about:'badge',guestbook:'note',projects:'drawer',files:'drawer',trash:'drawer',lab:'side',watch:'side'};
window.APP_MODE=APP_MODE;
var FLIP_MODES={monitor:1,laptop:1,phone:1,paper:1,badge:1,note:1,drawer:1,mini:1}, CENTER_MODES={monitor:1,laptop:1,phone:1,paper:1,badge:1,note:1,drawer:1};
function pmode(id){ return APP_MODE[id]||'side'; }
function reducedMotion(){ return !!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches); }
function rectXf(r,fa,extra){
  var sx=Math.max(.02,r.w/fa.width), sy=Math.max(.02,r.h/fa.height);
  var tx=r.x+r.w/2-(fa.left+fa.width/2), ty=r.y+r.h/2-(fa.top+fa.height/2);
  return (extra?'perspective(1100px) ':'')+'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+sx.toFixed(4)+','+sy.toFixed(4)+')'+(extra||'');
}
function anchorOrigin(win){
  var a=win.querySelector('.flip-anchor')||win, fa=a.getBoundingClientRect(), f=win.getBoundingClientRect();
  win.style.transformOrigin=(fa.left+fa.width/2-f.left).toFixed(1)+'px '+(fa.top+fa.height/2-f.top).toFixed(1)+'px';
  return fa;
}
function okRect(r){ return r&&isFinite(r.x)&&isFinite(r.y)&&r.w>2&&r.h>2; }
function growFrom(win,r){
  if(!win.isConnected) return;
  win.classList.remove('pre');
  var fa=anchorOrigin(win);
  if(!okRect(r)||!fa.width){ win.classList.add('fadein'); return; }
  var drw=win.classList.contains('m-drawer')&&win.querySelector('.dr-walls');
  if(drw){ drw.style.transition='none'; win.classList.add('dr-shut'); }
  win.style.transition='none';
  win.style.transform=rectXf(r,fa,win.classList.contains('m-badge')?' rotateY(-75deg)':(drw?' rotateX(24deg)':''));
  win.style.opacity='0';
  void win.offsetWidth;
  win.style.transition='transform .6s cubic-bezier(.2,.85,.25,1),opacity .32s ease';
  win.style.transform=''; win.style.opacity='';
  if(drw){ drw.style.transition=''; setTimeout(function(){ if(!win.classList.contains('dr-closing')) win.classList.remove('dr-shut'); },430); }
  setTimeout(function(){ if(!win.isConnected) return; win.style.transition='';
    var bc=win.querySelector('.bd-card'); if(bc) bc.classList.add('swing'); },650);
}
var BADGE_FRONT='<div class="bd-head"><span class="bd-slot"></span><b>'+SITE.badge.org+'</b><small>STAFF · 员工证</small></div>'
 +'<div class="bd-main"><div class="bd-photo"><svg viewBox="0 0 100 110" aria-hidden="true"><circle cx="50" cy="40" r="21"/><path d="M8 110c0-27 19-42 42-42s42 15 42 42z"/></svg></div>'
 +'<div><div class="bd-name">'+SITE.badge.name+'</div><div class="bd-role">'+SITE.badge.role+'</div></div>'
 +'<dl class="bd-meta">'+SITE.badge.meta.map(function(m){ return '<div><dt>'+m[0]+'</dt><dd>'+m[1]+'</dd></div>'; }).join('')+'</dl>'
 +'<div class="bd-code"><div class="bd-bar"></div><div class="bd-holo"></div></div></div>';
function frameHTML(mode,app){
  var CL='<button class="panel-close" type="button" aria-label="关闭">放回 <kbd>Esc</kbd></button>';
  var BODY='<div class="win-body'+(app.term?' term':'')+'"></div>';
  if(mode==='monitor') return '<div class="mon-bezel"><div class="mon-screen flip-anchor"><div class="br-tabs"><span class="br-tab"><i class="br-fav"></i>'+app.name+' · '+SITE.domain+'<b aria-hidden="true">×</b></span><span class="br-plus" aria-hidden="true">+</span></div>'
    +'<div class="br-bar"><span class="br-nav" aria-hidden="true"><i>‹</i><i>›</i><i>↻</i></span><span class="br-url"><i class="br-lock"></i>'+SITE.domain+'/blog</span></div>'+BODY+'<i class="glare"></i></div></div>'
    +'<div class="mon-chin"><span class="mon-brand">BENCH</span>'+CL+'<i class="mon-led"></i></div><div class="mon-neck"></div>';
  if(mode==='laptop') return '<div class="lap-lid"><i class="lap-cam"></i><div class="lap-screen flip-anchor"><div class="tw-win"><div class="tw-bar"><button class="tl r" type="button" data-close aria-label="关闭"></button><i class="tl y"></i><i class="tl g"></i><span class="tw-title">'+SITE.user+'@bench — zsh</span>'+CL+'</div>'+BODY+'</div><i class="glare"></i></div></div><div class="lap-base"><i class="lap-notch"></i></div>';
  if(mode==='phone'){ var d=new Date(), hm=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);
    return '<div class="ph-body flip-anchor"><i class="ph-btn v1"></i><i class="ph-btn v2"></i><i class="ph-btn pw"></i><div class="ph-screen"><div class="ph-status"><span>'+hm+'</span><i class="ph-island"></i><span class="ph-icons"><i class="ph-sig"></i><i class="ph-bat"></i></span></div>'
    +'<div class="ph-nav"><button class="panel-close" type="button" aria-label="关闭">‹ 放回</button><b>'+app.name+'</b><span></span></div>'+BODY+'<i class="ph-home"></i><i class="glare"></i></div></div>'; }
  if(mode==='badge') return '<div class="bd-lanyard"></div><div class="bd-clip"></div><div class="bd-card flip-anchor"><div class="bd-flip"><div class="bd-face bd-front">'+BADGE_FRONT+'</div><div class="bd-face bd-back"><div class="bd-bhead">背面 · 个人信息</div>'+BODY+'</div></div></div>'
    +'<div class="bd-actions"><button class="bd-turn" type="button">翻到背面 ↻</button>'+CL+'</div>';
  if(mode==='drawer') return '<div class="dr-box flip-anchor"><div class="dr-walls"><div class="dr-floor">'+BODY+'</div></div><div class="dr-front"><span class="dr-label"><span>'+app.name+'</span></span>'+CL.replace('放回','推回')+'</div></div>';
  return '<div class="panel-head"><span class="panel-title">'+app.name+'</span>'+CL+'</div>'+BODY;
}
function openApp(id){
  var app=appById[id]; if(!app) return;
  if(panelId===id) return;
  if(panelId) closeWin(panelId,true);
  var mode=pmode(id);
  var win=document.createElement('section'); win.className='panel m-'+mode; win.dataset.app=id;
  win.setAttribute('role','dialog'); win.setAttribute('aria-label',app.name);
  win.innerHTML=frameHTML(mode,app);
  var openedAt=Date.now();
  var body=win.querySelector('.win-body');
  body.appendChild(document.getElementById(app.tpl).content.cloneNode(true));
  if(mode==='mini'){
    body.querySelectorAll('.d3-stage,.kicker,h2').forEach(function(e){ e.remove(); });
    var mc=body.querySelector('.mctrl');
    if(mc){ var lb=document.createElement('button'); lb.className='mlist'; lb.type='button'; lb.setAttribute('aria-label','歌单'); lb.textContent='☰';
      lb.onclick=function(){ win.classList.toggle('show-list'); }; mc.insertBefore(lb, mc.querySelector('.mprog')); }
  }
  var back=null;
  if(CENTER_MODES[mode]){ back=document.createElement('div'); back.className='pback'; back.onclick=function(){ if(Date.now()-openedAt>650&&!back.classList.contains('pre')) closeWin(id); }; winsEl.appendChild(back); win._back=back; }
  var canFlip=!!(FLIP_MODES[mode]&&window.__benchRectFor&&!reducedMotion()&&document.body.classList.contains('bench-ok'));
  if(canFlip){ win.classList.add('pre'); if(back) back.classList.add('pre'); }
  else if(FLIP_MODES[mode]) win.classList.add('fadein');
  winsEl.appendChild(win); openWins[id]=win; panelId=id;
  document.body.dataset.pmode=mode;
  win.querySelectorAll('.panel-close,[data-close]').forEach(function(b){ b.onclick=function(){ closeWin(id); }; });
  var turn=win.querySelector('.bd-turn');
  if(turn) turn.onclick=function(){ var c=win.querySelector('.bd-card'); c.classList.remove('swing'); var on=c.classList.toggle('flipped'); turn.textContent=on?'翻回正面 ↺':'翻到背面 ↻'; };
  initApp(id, win);
  if(id==='music'&&mode==='mini') setPlaying(win,true);
  if(window.__benchFocusFor) window.__benchFocusFor(id);
  else document.body.classList.add('bench-focused');
  if(canFlip){
    setTimeout(function(){
      if(openWins[id]!==win) return;
      if(back) back.classList.remove('pre');
      growFrom(win, window.__benchRectFor(id));
    }, 760);
  }
  setHash(id); markGuide();
  if(app.term) setTimeout(function(){ focusTerm(win); }, canFlip?800:0);
  else setTimeout(function(){ try{ win.querySelector('.panel-close').focus({preventScroll:true}); }catch(e){} },canFlip?800:40);
}
var panelId=null;
window.__panelOpenId=function(){ return panelId; };
window.closePanel=function(){ if(panelId) closeWin(panelId); };
function setHash(id){ try{ history.replaceState(null,'',id?('#'+id):(location.pathname+location.search)); }catch(e){} }
function closeWin(id,instant){
  var w=openWins[id], mode=pmode(id), flip=false;
  if(w){ delete openWins[id];
    var back=w._back;
    if(instant||reducedMotion()){ w.remove(); if(back) back.remove(); }
    else if(FLIP_MODES[mode]){
      flip=true;
      var r=window.__benchRectFor?window.__benchRectFor(id):null, fa=anchorOrigin(w);
      w.classList.add('closing-flip');
      var ok=okRect(r)&&fa.width&&!w.classList.contains('pre'), dr=ok&&mode==='drawer', d0=dr?300:0;
      if(dr) w.classList.add('dr-closing','dr-shut');
      var shrink=function(){
        if(ok){ w.style.transition='transform .42s cubic-bezier(.55,0,.75,.2),opacity .3s ease .1s'; w.style.transform=rectXf(r,fa,dr?' rotateX(24deg)':''); w.style.opacity='0'; }
        else { w.style.transition='opacity .25s ease'; w.style.opacity='0'; } };
      if(d0) setTimeout(shrink,d0); else shrink();
      if(back) back.classList.add('pre');
      setTimeout(function(){ w.remove(); if(back) back.remove(); },460+d0);
    }
    else { w.classList.add('closing'); setTimeout(function(){ w.remove(); },300); } }
  if(panelId===id){ panelId=null; delete document.body.dataset.pmode;
    if(!instant){
      var home=function(){ if(panelId) return; if(window.__benchHome) window.__benchHome(); else document.body.classList.remove('bench-focused'); };
      if(flip) setTimeout(home,mode==='drawer'?560:300); else home();
      setHash(''); markGuide(); } }
}
var GUIDE=[['about','关于我'],['lab','实验室'],['projects','作品'],['browser','博客'],['music','音乐'],['watch','片单'],['quotes','摘句'],['writing','写作'],['ledger','账本'],['route','远行'],['guestbook','留言板'],['terminal','终端']];
(function(){
  var nav=document.getElementById('guide'); if(!nav) return;
  GUIDE.forEach(function(g){ var b=document.createElement('button'); b.type='button'; b.dataset.app=g[0]; b.textContent=g[1];
    b.onclick=function(){ document.body.classList.add('bench-touched'); if(panelId===g[0]) closeWin(g[0]); else openApp(g[0]); }; nav.appendChild(b); });
})();
function markGuide(){ document.querySelectorAll('#guide button').forEach(function(b){ b.classList.toggle('cur',b.dataset.app===panelId); }); }
document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&panelId){ closeWin(panelId); } });
function openFromHash(){ var h=decodeURIComponent((location.hash||'').slice(1)); if(h&&appById[h]&&panelId!==h) openApp(h); }
window.addEventListener('hashchange',openFromHash);
setTimeout(openFromHash,950);
function closeAll(){ Object.keys(openWins).forEach(closeWin); }

/* ================= PER-APP INIT ================= */
function initApp(id, win){
  if(id==='projects'){
    var list=win.querySelector('#shelfList');
    (SITE.projects||[]).forEach(function(s){
      var div=document.createElement('div'); div.className='shelf-item';
      div.innerHTML='<div style="flex:1"><h4>'+escapeHtml(s.n)+'<span class="yr">'+escapeHtml(s.y||'')+'</span></h4><p>'+escapeHtml(s.d||'')+'</p>'+(s.act?'<p><a href="#" data-open="'+s.act+'">打开看看 →</a></p>':'')+'</div>';
      list.appendChild(div);
    });
    list.addEventListener('click',function(e){ var a=e.target.closest('[data-open]'); if(a){e.preventDefault(); openApp(a.dataset.open);} });
  }
  if(id==='files'){
    var grid=win.querySelector('#fGrid'), det=win.querySelector('#fDetail');
    (SITE.folders||[]).forEach(function(f){
      var b=document.createElement('button'); b.className='fitem';
      b.innerHTML='<div class="fic">'+f.e+'</div>'+escapeHtml(f.n)+'<small>'+escapeHtml(f.s)+'</small>';
      b.onclick=function(){ det.textContent=f.d; };
      grid.appendChild(b);
    });
  }
  if(id==='music') initMusic(win);
  if(id==='quotes') buildQuotes(win);
  if(id==='guestbook') initGuestbook(win);
  if(id==='terminal') initTerm(win);
  if(id==='trash'){ var b=win.querySelector('#emptyTrash'); if(b) b.onclick=function(){ b.textContent='已清空（心理上）'; toast('抽屉清空了'); }; }
}

/* ---- quotes (phone) ---- */
function buildQuotes(win){
  var box=win.querySelector('#quoteList'); if(!box) return;
  box.innerHTML='';
  ((window.BENCH_DATA||{}).quotes||[]).forEach(function(q){
    var a=document.createElement('div'); a.className='tw-card';
    var tx=document.createElement('div'); tx.className='tw-text'; tx.textContent=q.text||''; a.appendChild(tx);
    var meta=document.createElement('div'); meta.className='tw-meta'; meta.textContent=(q.from?'— '+q.from+'  ':'')+(q.date||''); a.appendChild(meta);
    box.appendChild(a);
  });
}

/* ---- music ---- */
var TRACKS=SITE.tracks||[{t:'Track',a:'Artist',d:'3:00',g:'歌单'}];
var mState={idx:0,playing:false,prog:0,timer:null};
function buildTrackList(win){
  var list=win.querySelector('#trackList');
  if(!list) return;
  list.innerHTML='';
  var lastG=null;
  TRACKS.forEach(function(t,i){
    if(t.g!==lastG){ lastG=t.g; var h=document.createElement('div'); h.className='tgroup'; h.textContent=t.g; list.appendChild(h); }
    var d=document.createElement('div'); d.className='track'+(i===mState.idx&&mState.playing?' playing':'');
    d.innerHTML='<span class="tnum">'+(i+1<10?'0':'')+(i+1)+'</span><div class="tt"><b>'+t.t+'</b><span>'+t.a+(t.n?' · '+t.n:'')+'</span></div>'+(t.d?'<span class="tdur">'+t.d+'</span>':'');
    d.style.cursor='pointer'; d.onclick=function(){ mState.idx=i; mState.prog=0; setPlaying(win,true); renderTracks(win); };
    list.appendChild(d);
  });
}
function initMusic(win){
  buildTrackList(win);
  win.querySelector('#mPlay').onclick=function(){ setPlaying(win,!mState.playing); };
  win.querySelector('#mNext').onclick=function(){ mState.idx=(mState.idx+1)%TRACKS.length; mState.prog=0; renderTracks(win); };
  win.querySelector('#mPrev').onclick=function(){ mState.idx=(mState.idx-1+TRACKS.length)%TRACKS.length; mState.prog=0; renderTracks(win); };
  renderTracks(win);
}
function renderTracks(win){
  if(!win.isConnected) return;
  var rows=win.querySelectorAll('.track');
  rows.forEach(function(r,i){ r.classList.toggle('playing', i===mState.idx&&mState.playing); });
  win.querySelector('#mPlay').textContent=mState.playing?'⏸':'▶';
  var disc=win.querySelector('#mDisc'); if(disc) disc.classList.toggle('spin',mState.playing);
  var nt=win.querySelector('#mNowTitle'), ns=win.querySelector('#mNowSub');
  if(nt){ nt.textContent=TRACKS[mState.idx].t; ns.textContent=TRACKS[mState.idx].a+(mState.playing?' · 播放中':' · 已暂停'); }
  win.querySelector('#mEq').classList.toggle('on',mState.playing);
  win.querySelector('#mProgFill').style.width=mState.prog+'%';
}
function setPlaying(win,on){
  mState.playing=on;
  if(mState.timer){clearInterval(mState.timer); mState.timer=null;}
  if(on){ mState.timer=setInterval(function(){ mState.prog+=1.4; if(mState.prog>=100){mState.prog=0; mState.idx=(mState.idx+1)%TRACKS.length;} renderTracks(win); if(!win.isConnected){clearInterval(mState.timer);} },300); }
  renderTracks(win);
}

/* ---- terminal ---- */

/* ---- terminal ---- */
function focusTerm(win){ var i=win.querySelector('#termIn'); if(i) setTimeout(function(){i.focus();},60); }
function initTerm(win){
  var input=win.querySelector('#termIn'), out=win.querySelector('#termOut');
  win.querySelector('.win-body').addEventListener('click',function(){ input.focus(); });
  input.addEventListener('keydown',function(e){
    if(e.key!=='Enter') return;
    var cmd=input.value.trim(); input.value='';
    print('<span class="tp">'+SITE.user+'@bench</span>:<span style="color:#8ab8ff">~</span>$ '+escapeHtml(cmd));
    runCmd(cmd.toLowerCase());
  });
  function print(html){ var d=document.createElement('div'); d.className='tline'; d.innerHTML=html; out.appendChild(d); win.querySelector('.win-body').scrollTop=1e6; }
  function runCmd(cmd){
    var parts=cmd.split(/\s+/), c=parts[0];
    if(c==='help') print('可用命令：<span class="tc">whoami</span> · <span class="tc">ls</span> · <span class="tc">neofetch</span> · <span class="tc">open &lt;应用&gt;</span>（about/projects/lab/ledger/writing/route/music/watch/guestbook/quotes）· <span class="tc">date</span> · <span class="tc">uptime</span> · <span class="tc">sudo</span> · <span class="tc">clear</span>');
    else if(c==='whoami') print(SITE.whoami);
    else if(c==='ls') print('抽屉-作品/&nbsp;&nbsp;抽屉-文件/&nbsp;&nbsp;抽屉-放下的/&nbsp;&nbsp;写作/&nbsp;&nbsp;账本.csv&nbsp;&nbsp;远行计划.txt');
    else if(c==='neofetch') print('<span class="tc">'+SITE.user+'@bench</span>\nOS: night-workbench\nRenderer: three.js r160\nShell: 一张桌子\nMood: 夜里比较有灵感');
    else if(c==='date') print(new Date().toLocaleString('zh-CN',{hour12:false}));
    else if(c==='uptime') print('本页面 uptime 从你打开算起。');
    else if(c==='sudo') print('<span style="color:#f87171">权限不足：</span>人不能 sudo 自己。喝杯水，站起来走两步。');
    else if(c==='clear') out.innerHTML='';
    else if(c==='open'&&parts[1]){ var t=parts[1]; if(appById[t]){ print('正在打开 '+appById[t].name+'…'); setTimeout(function(){openApp(t);},250);} else print('没有这个应用：'+escapeHtml(t)); }
    else if(c==='') {}
    else print('command not found: '+escapeHtml(c)+' —— 敲 <span class="tc">help</span> 看看菜单');
  }
}
function escapeHtml(s){return s.replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];});}

/* ---- guestbook ----
   Demo storage: the browser's localStorage, so the template runs as static files.
   Swap load()/save() for your own API (see README "接后端"). */
var GB_KEY='nwb-guestbook';
function gbRead(){ try{ return JSON.parse(localStorage.getItem(GB_KEY)||'[]'); }catch(e){ return []; } }
function gbWrite(items){ try{ localStorage.setItem(GB_KEY,JSON.stringify(items.slice(0,50))); return true; }catch(e){ return false; } }
function initGuestbook(win){
  var list=win.querySelector('#gbList'), form=win.querySelector('#gbForm'), hint=win.querySelector('#gbHint');
  var nameIn=win.querySelector('#gbName'), msgIn=win.querySelector('#gbMsg');
  function render(){
    var items=gbRead().concat((window.BENCH_DATA||{}).sampleNotes||[]);
    list.innerHTML='';
    if(!items.length){ list.innerHTML='<p style="font-size:13px;color:var(--ink-3)">还没有留言，来做第一个。</p>'; return; }
    items.forEach(function(g){
      var d=document.createElement('div'); d.className='gb-item';
      var head=document.createElement('div'); head.className='gb-head';
      var n=document.createElement('span'); n.className='gb-name'; n.textContent=g.name;
      var t=document.createElement('span'); t.className='gb-ts'; t.textContent=g.ts?new Date(g.ts*1000).toLocaleString('zh-CN',{hour12:false}):'示例';
      head.appendChild(n); head.appendChild(t);
      var m=document.createElement('div'); m.className='gb-msg'; m.textContent=g.msg;
      d.appendChild(head); d.appendChild(m); list.appendChild(d);
    });
  }
  render();
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var name=nameIn.value.trim(), msg=msgIn.value.trim();
    if(!name||!msg){ hint.textContent='名字和留言都得写。'; return; }
    var items=gbRead(); items.unshift({name:name,msg:msg,ts:Math.floor(Date.now()/1000)});
    hint.textContent=gbWrite(items)?'留上了（只存在你这台设备的浏览器里）。':'这个浏览器存不了。';
    msgIn.value=''; render();
  });
}

/* ---- toast ---- */
var toastTimer=null;
var toastTimer=null;
function toast(msg){ var t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.remove('show');},2600); }

window.toast=toast;
window.openApp=openApp;
