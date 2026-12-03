/* night-workbench · content.js
 * Everything that is "you" lives here and in the <template>s of index.html.
 * Replace the samples; nothing else needs to change to make the desk yours.
 */
window.SITE = {
  domain: 'example.com',          // shown in the monitor's address bar
  user: 'you',                    // terminal prompt: you@bench
  whoami: '你的名字。用一句话说你是做什么的。',
  badge: {                        // front of the work badge (关于我)
    org: 'NIGHT LAB',
    name: '你的名字',
    role: '你的职业 · 夜班',
    meta: [['工号', '0001'], ['岗位', '写代码'], ['有效期', '长期']]
  },
  projects: [                     // 作品 drawer; act = which object to open from the card
    { n: '这张工作台', y: '持续迭代', d: '把个人网站做成一张能点的桌子', act: 'terminal' },
    { n: '一个周末项目', y: '已上线', d: '一句话说明它解决了什么', act: 'browser' },
    { n: '还在想的点子', y: '筹备中', d: '先记下来，免得忘了', act: null }
  ],
  folders: [                      // 文件 drawer
    { e: '💼', n: '工作', s: '白天', d: '白天在做的事，写一两句。' },
    { e: '🛠️', n: '折腾', s: '晚上', d: '下班后捣鼓的东西。' },
    { e: '✍️', n: '写作', s: '博客', d: '写过的、想写的。' },
    { e: '🧭', n: '远行', s: '长期', d: '一个长期计划。' },
    { e: '🎬', n: '片单', s: '剧与电影', d: '看过的都在墙上的海报里。' }
  ],
  tracks: [                       // turntable / mini player (no audio; it is a pretend player)
    { t: '第一首歌', a: '歌手', d: '3:12', g: '反复听的' },
    { t: '第二首歌', a: '歌手', d: '4:05', g: '反复听的' },
    { t: '第三首歌', a: '另一个歌手', d: '2:58', g: '最近在听' }
  ]
};

window.BENCH_DATA = {
  /* posters on the wall ledge (片单). Without img a printed placeholder is drawn;
     with img (a file you have the rights to) the photo is used. */
  posters: [
    { title: '片名一', sub: '剧 · 2008', color: '#39434f' },
    { title: '片名二', sub: '电影 · 1994', color: '#5a3a2e' },
    { title: '片名三', sub: '剧 · 2019', color: '#2f4a3c' },
    { title: '片名四', sub: '电影 · 2010', color: '#4a3f2a' }
  ],
  /* sticky notes on the cork board: the guestbook. Can be an array or a
     function returning (a promise of) [{name, msg}]. */
  sampleNotes: [
    { name: '路过的人', msg: '桌子好看，台灯能开关！' },
    { name: '朋友', msg: '抽屉里藏了什么？' }
  ],
  notes: function () {
    var mine = [];
    try { mine = JSON.parse(localStorage.getItem('nwb-guestbook') || '[]'); } catch (e) {}
    return mine.concat(window.BENCH_DATA.sampleNotes);
  },
  /* text shown on the phone, rotating every ~9 s */
  quotes: [
    { text: '先做出来，再做好。', from: '某本书', date: '' },
    { text: '把一件小事做透，比把十件事做完更难。', from: '', date: '' },
    { text: '夜里安静，适合把白天想不清的事想清楚。', from: '', date: '' }
  ],
  /* visit counter on the multimeter: a number or a function returning (a promise of) one.
     Default: how many times this browser has opened the page. Point it at your own API. */
  visits: function () {
    try {
      var n = (parseInt(localStorage.getItem('nwb-visits') || '0', 10) || 0) + 1;
      localStorage.setItem('nwb-visits', String(n));
      return n;
    } catch (e) { return null; }
  }
};
