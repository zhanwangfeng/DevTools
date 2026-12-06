# math 目录页面规范

本目录用于数学可视化动图。新增专题或改动现有页面时，按以下规范执行。

## 1. 目录结构

```text
math/
├── index.html              # 目录页
├── AGENTS.md               # 本规范
├── plan.txt                # 后续选题计划
├── circle_area/            # 专题：圆面积推导
├── general_drink_horse/    # 专题：将军饮马
├── water_jug/              # 专题：均分 8 升水
└── <slug>/                 # 新专题
```

- 专题目录用语义化小写英文 slug，多个单词可用连字符，例如 `water_jug`。
- 每个专题只有一个 `index.html`，样式和脚本内联，不额外拆分文件。
- 公共脚本放根目录 `js/`，当前为 `js/welcome-music.js`。

## 2. 专题页结构

页面从上到下固定为四块：

1. `header`：`.badge` 标识 + `h1` 标题 + `.sub` 说明。
2. `section.card.stage`：`.stage-bar`（`#phaseText` 阶段提示 + `.stage-hint` 快捷键说明）+ `.canvas-wrap > canvas#cv`。
3. `section.card.controls`：自动演示、复位、单步按钮（按需）+ 进度条字段。
4. `section.card.result`：公式、实时数值 `#nums`、原理说明 `.why`。

其他约定：

- `body` 的第一个元素是左上角返回链接：`<a href="../" class="nav-back">← 返回</a>`。
- 返回按钮使用 `position:fixed; top:14px; left:14px; z-index:20`，悬停高亮。
- 业务脚本内联在 `</body>` 前；公共音乐脚本放在业务脚本之后。
- 专题页引用根目录资源：`../../js/...`、`../../assets/...`。

## 3. 交互规范

- **自动演示**：按钮文案在 `▶ 自动演示` / `⏸ 暂停动画` 间切换；演示到终点后自动停止并恢复文案，不循环播放。
- **复位**：回到初始状态，清除动画中间态、待执行计时和高亮。
- **进度条 / 单步**：拖动进度条直接跳到对应状态，不播放过渡；单步按钮触发一步动画。
- **键盘**：`Space` 播放/暂停，`←` / `→` 单步或微调；焦点在 `INPUT` 上时不拦截按键。
- 动画结束时停在终点，并显示完成态文案；不要自动回到起点。

## 4. 视觉规范

统一 CSS 变量：

```css
--bg: #0b1020;
--panel: rgba(20,28,48,.78);
--line: rgba(140,170,230,.16);
--ink: #eef3ff;
--muted: #94a4c6;
--a: #5eead4;
--b: #fb923c;
--accent: #7c9cff;
```

- 卡片：`.card` 背景 `var(--panel)`、边框 `var(--line)`、圆角 `18px`、柔和阴影。
- 主按钮用 `var(--a)` 到 `var(--accent)` 的渐变，深色文字；次按钮半透明白底。
- 画布使用 `devicePixelRatio`（上限 2）缩放，监听 `resize` 重绘；容器宽度变化时保持内容居中。
- 移动端 `@media (max-width:640px)`：多列结果区改为单列，隐藏 `.stage-hint`。
- 数学表达用中文表述 + 符号，避免大段公式堆在画布内；画布只放几何元素和关键标注。

## 5. 欢迎弹窗与背景音乐

- **只在专题页接入**；目录页 `math/index.html` 不接音乐、不显示弹窗。
- 专题页 `body` 上加：`data-music-src="../../assets/music/random_bg/"`（背景音乐目录，脚本从中随机播放 mp3）。
- 页面末尾引入：`<script src="../../js/welcome-music.js"></script>`。
- 弹窗文案不写“播放背景音乐”等目的说明，按钮用「开始探索」；用户点击后才开始播放。
- 音乐播完后随机等待 20–40 秒再播下一次；手动暂停会取消待播计时。
- 右下角 `♪` 按钮仅作为声音开关， aria-label / title 用「开启声音」「关闭声音」。

其他目录（如 `games/`）复用同一脚本时，用 `body` 上的 data 属性覆盖文案，默认值保持上表的数学专题文案：

| 属性 | 作用 | 默认值 |
| --- | --- | --- |
| `data-music-src` | 背景音乐目录（相对页面），脚本拼接 `trackNames` 中的 mp3 随机播放；缺省则脚本不执行 | — |
| `data-music-badge` | 弹窗顶部小标签 | `WELCOME` |
| `data-music-title` | 弹窗标题 | `欢迎来到数学动图` |
| `data-music-desc` | 弹窗说明，支持 `<br>` | 数学专题文案 |
| `data-music-enter` | 主按钮文案 | `开始探索` |
| `data-music-toggle` | `off` 时不插入右下角 `♪` 按钮 | `on` |
| `data-music-volume` | 音量 0–1 | `0.5` |
| `data-music-storage-key` | localStorage key，用于持久化音乐开关偏好；缺省则不落盘 | — |

- 页面自带声音开关时设 `data-music-toggle="off"`，改用脚本暴露的 `window.welcomeMusic`（`play` / `setEnabled` / `isEnabled` / `isPlaying`）把音乐并入自己的 UI。
- `setEnabled(on)` 会立即播放/暂停并把偏好写入 `data-music-storage-key` 对应的 key（值 `'true'` / `'false'`）。
- 音乐状态变化会派发 `document` 上的 `wm-music-change` 事件（`event.detail.playing` 为是否在播放，`event.detail.enabled` 为用户开关偏好），供页面同步按钮图标；脚本初始化时也会派发一次，便于页面读取初始状态。

## 6. 目录页规范

- 专题入口统一写在 `math/index.html` 的 `topics` 数组中：

```js
{ href: "<slug>/", name: "专题名", desc: "一句话说明交互和知识点" }
```

- 搜索框只按 `name` 过滤，不做全文搜索。
- 目录页使用站点通用样式：`../css/style.css` 与各主题 CSS；不要改成专题页的内联深色卡片样式。
- 目录页不需要返回按钮，也不需要欢迎弹窗和背景音乐。

## 7. 验收清单

新增或修改专题后逐项确认：

- 目录页能搜索到新专题，点击可进入。
- 专题页左上角返回按钮可回到 `/math/`。
- 自动演示能完整跑完并停在终点，按钮文案恢复。
- 进度条、单步、复位、键盘快捷键均可用。
- 浏览器缩放后画布不变形，移动端布局正常。
- 欢迎弹窗点击后消失，音乐开始播放；暂停/恢复正常。
- 页面无脚本报错。
