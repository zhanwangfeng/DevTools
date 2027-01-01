# ?promo=1 竖屏演示模式规范

目标：不改动正常网页交互，只在 `?promo=1` 时把真实网页以 1080×1920 竖屏画布、确定性时间轴呈现，供逐帧录制。

## 1. 最小侵入接入

在目标 `index.html` 中加两行（不计版本号即可）：

```html
<link rel="stylesheet" href="css/promo.css?v=1">
...
<script src="promo/timeline.js"></script>
<script src="assets/js/promo.js?v=1"></script>
```

`promo.js` 首行判断 `location.search.indexOf('promo=1') < 0` 直接返回；所有 CSS 规则限定在 `body.promo-mode` 下，由 `promo.js` 添加该 class。这样普通用户访问零影响。

## 2. 画布与安全区

| 项 | 规范 |
|---|---|
| 画布 | 固定 `1080×1920`，`body { overflow-y:auto; scrollbar-width:none }`（保留 `window.scrollTo` 能力） |
| 顶部安全区 | `padding-top: 150px`，章节标签 `top: 76px; left: 60px` |
| 左右留白 | `padding-left/right: 48px` |
| 底部安全区 | `padding-bottom: 380px`；字幕条 `bottom: 200px; left/right: 54px` |
| 字幕样式 | `40px / 700 / line-height 1.48`，`rgba(28,26,22,.88)` 圆角底，`#fffdf8` 文字，单行或双行，按 `\n` 拆 `<span class="line">` |
| 字号缩放 | h1 44、正文 .sub 23、题干 .qtext 33、选项 .opt 26、标签 .badge 20、按钮 28、统计数字 30（相对桌面约 1.6–1.8×） |
| 动画 | `body.promo-mode *, *::before, *::after { transition:none !important; animation:none !important; }` |

使用 `assets/templates/promo.css` 作为基线；其中横版头图在竖屏封面卡片中用 `background-size:auto 100%; background-position:49.5% center` 居中裁切展示。

## 3. 确定性 seek 控制器

`assets/templates/promo.js` 提供完整骨架。核心契约：

- `window.__promoSeek(t)`：给定秒数 `t`，把页面精确设置到该时刻状态，与调用顺序/历史无关（除不可逆点击标志外）。
- 数据来自 `window.PROMO_TIMELINE`：含 `duration / fps / width / height / scenes[{name,start,end}] / segments / subs[{start,end,text}]`。
- `sceneInfo(t)` 定位当前场景与归一化进度 `p ∈ [0,1]`；统一缓动 `ease(p)=1-(1-p)^3`、`lerp(a,b,p)`。
- `renderSubtitle(t)` 按 `subs` 显示字幕；无字幕时给容器加 `.empty` 隐藏。
- `showOnly(which)` 在 `hook / start / quiz / outro` 间切换 `#viewStart`、`#viewQuiz`、`#promoHook`、`#promoOutro`。
- 首帧封面：若 `t < T.segments[0].start`，隐藏字幕、清空光标、调用 `renderOutro(1)`（与片尾最后一帧完全一致的渲染函数）；`renderOutro` 在 `p >= 0.99` 时钳制为 `1` 并关闭呼吸缩放，保证首尾像素一致。

## 4. 真实 UI 的确定性状态

不要另画一套假界面。通过固定 PRNG 搜索种子，让真实应用内的数据落在想要的演示状态：

```js
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
var realRandom = Math.random, realFetch = window.fetch;
window.fetch = function () { return new Promise(function () {}); }; // 搜索期间不发网络请求
for (var k = 1; k <= 20000; k++) {
  Math.random = mulberry32((k * 2654435761) >>> 0);
  document.getElementById('startBtn').click();
  if (/* 目标题干 / 徽章匹配 */) { seed = k; break; }
}
Math.random = realRandom;
window.fetch = realFetch;
```

- 种子搜索条件要同时校验题干与题号（不同题库可能存在 `id=1`），并留足上限（如 20000）。
- 选项点击、提交、展开统计、题卡开关都直接调用真实按钮/元素；`submit()` 等单向动作用 `submitted` 位保证幂等。
- 章节标签与光标动画由 seek 计算：`setCursor(el, p, press)` 用 `getBoundingClientRect()` 做插值移动，光标为 SVG 箭头 + 绿色脉冲圆环。

## 5. 场景编排模板

一段 60 秒介绍可按以下节奏（每场景 3–9 秒）：

1. `hook`：年度/主题封面（头图慢推 + 核心数字弹入）。
2. `report`：真实首页头图与引言，轻微高亮。
3. `stats`：数据卡片依次浮入，强调关键 3 项。
4. `home`：回到首页总览，光标移向并开始按钮并按下。
5. `quiz`：真实答题页，标签/题干/选项依次淡入，光标出现。
6. `answer`：选中目标选项并移向确认作答。
7. `feedback`：正确反馈 + 统计依据 + 相关统计/视频链接展开。
8. `palette`：隐藏反馈聚焦题卡，展示顺序作答与回看。
9. `outro`：结尾功能卡 + CTA，最后一帧同时作为首帧封面。

## 6. 与时间的绑定

`scenes` 由 `segments` 中每个场景首次出现的 `start` 自动生成，`end` 取下一场景 `start`；因此改写旁白并重算音频时长后，镜头切换会自动跟随配音，无需手工改时间轴。字幕行按段内字符权重分配，若用户编辑了 SRT 文案，只需把文案同步到 `script.json` 重新生成。
