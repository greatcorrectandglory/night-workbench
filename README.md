# night-workbench · 夜间工作台

把个人网站做成一张 3D 的夜间工作台：台上每个物件对应一块内容，点一下，内容从那个物件里「长」出来——显示器里是博客，笔记本电脑里是能敲命令的终端，手机里是摘句，工作牌翻过来是自我介绍，抽屉拉开是作品和文件。

**在线演示：<https://greatcorrectandglory.github.io/night-workbench/>**

纯静态文件，无构建步骤，不依赖任何外部字体或 CDN（只用系统字体，three.js 随仓库附带），在国内网络下也能直接打开。

![桌面](docs/desk.png)
![各个物件的展示方式](docs/panels.png)
![手机](docs/mobile.png)

## 快速开始

```sh
git clone https://github.com/greatcorrectandglory/night-workbench
cd night-workbench
python3 -m http.server 8000      # 任何静态服务器都行
# 打开 http://127.0.0.1:8000
```

需要通过 http(s) 访问（ES module 的 importmap 不能用 `file://` 打开）。可以直接放到 GitHub Pages、Nginx 或任何对象存储上。

## 改成你自己的

| 想改什么 | 改哪里 |
|---|---|
| 名字、工作牌正面、作品、文件夹、歌单 | `js/content.js` 的 `SITE` |
| 墙上海报、软木板便签、手机摘句、万用表读数 | `js/content.js` 的 `BENCH_DATA` |
| 每个面板的正文 | `index.html` 里的 `<template id="tpl-…">` |
| 标题、一句话介绍 | `index.html` 的 `#hud` |
| 桌上物件画出来的字（账本、稿纸、终端屏幕、示波器等） | `js/bench.js`，搜对应的中文或英文字样 |
| 哪个物件用哪种展示方式 | `js/panels.js` 的 `APP_MODE` |

海报默认是画出来的占位（色块 + 片名）。要用真图片，给 `posters[i]` 加 `img`——请只用你有权使用的图片。

## 这套做法

### 1. 一物一义，按真实尺寸建模

每个物件只代表一件事，而且这件事和物件本身的用途对得上：显示器 = 博客，笔记本 = 终端，手机 = 摘句，工作牌 = 关于我，抽屉 = 收着的东西（作品 / 文件 / 放下的），软木板 = 留言，唱机 = 音乐，墙上地图 = 远行计划。示波器不该是音乐播放器——意思对不上，人就不知道该点哪儿。

场景按**米**建模（桌面 1.64 × 0.84 m、显示器屏幕 0.53 m 宽、工作牌 54 × 86 mm），整组放大 10 倍显示（`SC = 10`）。真实尺寸让物件之间的比例自然成立，加新东西时也不用猜大小。

### 2. 每个物件有自己的展示方式

点开之后不是统一弹一个框，而是按物件本身的样子呈现（`APP_MODE`）：

| 模式 | 物件 | 呈现 |
|---|---|---|
| `monitor` | 显示器 | 面板就是屏幕：边框、浏览器标签和地址栏、下巴上的电源灯和「放回」 |
| `laptop` | 笔记本 | 屏幕里一个终端窗口，红灯能关，下面是铝合金机身 |
| `phone` | 手机 | 金属边框、灵动岛、状态栏、导航栏、Home 条 |
| `badge` | 工作牌 | 挂绳 + 夹子，正面是工牌，能翻到背面看详细介绍 |
| `drawer` | 抽屉 | 俯视一格拉开的抽屉，黄铜标签，拉手就是「推回」按钮 |
| `paper` / `note` | 稿纸、账本、地图 / 便签 | 一张纸从桌上拿起来 |
| `mini` | 唱机 | 底部一个小播放条，唱机同步转起来 |
| `side` | 测试台、海报墙 | 普通侧边面板，镜头仍对着物件 |

### 3. 从物件里长出来（FLIP）

打开时：

1. 镜头先移到物件跟前（约 760 ms）；
2. `window.__benchRectFor(app)` 把物件包围盒的 8 个角投影到屏幕，得到它此刻在屏幕上的矩形；
3. 面板里的「锚点」元素（`.flip-anchor`，比如显示器的屏幕、工作牌的卡片）先被 transform 缩放平移到那个矩形上，再过渡回原位——看起来就是屏幕从显示器里放大出来。

关闭时反过来：缩回物件的矩形，镜头再回到全景。抽屉多一步：先只有面板「飞」出来，再用 `clip-path` 从前沿往里露出内容，像真的往外拉；关上时先推回去再缩回桌子。

### 4. 镜头对着屏幕的法线

显示器、笔记本、手机这三种「屏幕类」物件，镜头放在屏幕中心沿法线方向、按视野算好的距离上，让 3D 屏幕正对观众，再让 2D 面板从它里面长出来，两者的透视才接得上。

### 5. 取景

- 横屏和竖屏用不同的取景点集合，竖屏把整张桌子都框进来；
- 横屏给左上角的标题留出位置（相机 view offset）；
- 雾的远近跟着取景距离走（`fog.near/far` 按距离比例设），否则手机上镜头一拉远，整个场景就黑了。

### 6. 手机上的坑

- **「点了没反应」**：手机上点一下，面板打开后浏览器又补发一次 click，正好落在面板后面那层透明的暗幕上，暗幕当成「点空白处关闭」——面板一闪就没了。修法：面板出场动画期间暗幕 `pointer-events: none`，并且打开后 650 ms 内不响应点暗幕关闭。
- **点不准**：叠在一起的抽屉在手机上只有 30 px 左右高。触摸时没点中，就在手指周围 11 / 22 px 两圈里找最近的物件（`pickNear`）；小物件（工作牌）额外加一个看不见的大点击盒。
- 区分拖动和点按：移动超过 9 px 或按住超过 700 ms 不算点。

### 7. 性能

- 居中面板盖住场景、镜头也停稳之后，4 帧只渲染 1 帧；
- 像素比上限：手机 1.5、桌面 2；
- 桌上所有的字、屏幕内容都是 canvas 贴图，字体加载完后统一重画一次。

### 8. 降级

- WebGL 不可用或 three.js 加载失败：`body.bench-fail`，底部导航移到屏幕中间当菜单，面板直接淡入；
- `prefers-reduced-motion`：不做镜头动画和 FLIP，面板淡入；
- 只用系统字体栈（苹方 / 微软雅黑 / 思源 / 宋体），不请求任何外部资源。

## 接后端

模板是纯静态的，两处「活数据」先用浏览器本地存储演示：

- **留言板**：`js/panels.js` 里的 `gbRead / gbWrite` 存在 `localStorage`；软木板上的便签来自 `BENCH_DATA.notes()`。换成你的接口：让 `notes` 返回 `fetch('/api/guestbook').then(r => r.json())`，并把 `initGuestbook` 的提交改成 POST。
- **访客计数**（万用表读数）：`BENCH_DATA.visits` 返回数字或 Promise，换成你的统计接口即可。

## 目录

```
index.html            外壳 + 各面板正文（<template>）
css/workbench.css     面板基础样式、工作台外壳、各物件皮肤
js/content.js         你的内容（SITE、BENCH_DATA）
js/panels.js          面板层：APP_MODE、打开/关闭、FLIP、终端、留言、播放条
js/bench.js           3D 工作台：建模、灯光、取景、拾取、动画
vendor/               three.js r160 及两个 addon（MIT，见 vendor/LICENSE-three.txt）
dev/tests/            playwright-core 截图与触摸测试
```

`bench.js` 和 `panels.js` 之间只通过几个全局函数说话：`openApp(id)`、`closePanel()`、`__panelOpenId()`、`toast(msg)`、`mState`，以及反方向的 `__benchRectFor(app)`、`__benchFocusFor(app)`、`__benchHome()`。

## 测试

用本机 Chrome + playwright-core，无头模式下用 swiftshader 软件渲染：

```sh
python3 -m http.server 8400 &
cd dev/tests && npm ci
WAITMS=15000 node modes.js 1280 800 ./shots/d- about,projects,browser,terminal,quotes
WAITMS=20000 node modes.js 390 844 ./shots/m- about,projects
node tapapp.js projects files ledger about   # 真实触摸点按
node fallback.js                             # 屏蔽 three.js，检查降级
node switch.js                               # 连续切换各种模式
```

swiftshader 很慢（一帧要几百毫秒），只能看到动画的最终状态；想检查中间帧，可以用 `document.getAnimations()` 暂停 CSS 过渡再手动设 `currentTime`（见 `drawer.js`）。连续点按之间要等镜头停稳。动画快慢最终要在真机上看。

## 许可

MIT，见 [LICENSE](LICENSE)。`vendor/` 下的 three.js 文件同为 MIT，版权归 three.js authors。
