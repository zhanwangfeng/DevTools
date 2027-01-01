---
name: vertical-promo-video
description: 为网页项目制作 B站 / 抖音 竖屏高清介绍视频（1080×1920、神经网络语音 zh-CN-XiaoxiaoNeural、精准对齐烧录字幕 + 外挂 SRT）。通过在真实网页上添加 ?promo=1 演示模式，用确定性时间轴逐帧录制真实交互，再与配音、字幕合成。当用户要求「录制介绍视频」「做竖屏宣传片」「发 B站/抖音的演示视频」「给网页配 xiaoxiao 语音和字幕」时使用。
---

# 竖屏网页介绍视频制作

## 用途

以已验证的「围棋思想家 · 知识问答」介绍视频为规范，把网页项目制作成 1080×1920 竖屏、30fps、带 `zh-CN-XiaoxiaoNeural` 配音与同步字幕的高清视频。画面来自真实网页及其真实数据/交互（不另画假 UI），首帧与片尾一致，可直接发布 B 站与抖音。

## 核心流程

1. **写 `promo/script.json`**：从 `assets/templates/script.json` 复制。规划 55–75 秒、8–12 个段落，每段给出 `scene`、`text`（Xiaoxiao 朗读全文）和 `sub`（1–2 行屏幕字幕）。字幕文案与画面/演示题目必须一致。
2. **生成语音与时间轴**：`python3 scripts/make_audio.py --dir <项目>/promo`（只改第 N 段时加 `--only N`）。逐段 TTS → 48kHz WAV 精确拼接 → 输出 `timeline.js`、`audio/voiceover.wav`、`<slug>.srt`。场景边界自动跟随配音时长。
3. **接入 `?promo=1` 演示模式**：按 `references/promo-mode.md`，以 `assets/templates/promo.css`、`assets/templates/promo.js` 为基线，在目标网页加入两行 opt-in 引入；用固定种子随机选出目标演示题目，驱动真实 DOM 点击；暴露 `window.__promoSeek(t)`。普通访问不受影响。
4. **先预览后全量渲染**：后台启动 `python3 -m http.server 18765 --bind 127.0.0.1`，运行 `node scripts/render.js --dir <项目>/promo --slug <slug> --preview 0 3 8 ...` 逐场景检查；确认后去掉 `--preview` 全量渲染。脚本自动完成 H.264/AAC 编码与 `-16 LUFS` 响度归一化。
5. **验收与修订**：按 `references/workflow.md` 第 6 步检查分辨率/帧率/响度/首尾帧/SRT。用户直接改 SRT 时，以改后文案回写 `script.json` 并重算时长；换演示题目时改种子匹配条件与旁白对应段落。

## 固定规范

- 画幅 1080×1920、30fps、H.264 `crf 17 / yuv420p / high@4.2`，AAC 192k 48kHz，`+faststart`；字幕烧录进画面，同时交付外挂 `.srt`。
- 语音 `zh-CN-XiaoxiaoNeural`，语速 `+6%`；段间静音 0.42s，开头 0.55s、结尾 1.30s；响度 `loudnorm=I=-16:TP=-1.5:LRA=11`。
- 顶部安全区 150px、底部 380px；字幕条位于 `bottom:200px`，40px 粗体白字深色圆角底。
- 首帧封面使用最后一帧内容（配音开始前渲染 `renderOutro(1)`，无字幕、同章节标签）。
- 禁用一切 CSS 过渡/动画；seek 确定性、单向提交用幂等标志；种子搜索期间 stub `fetch` 并恢复 `Math.random`。

## 资源

- `scripts/make_audio.py`：语音、时间轴、SRT 生成器（支持 `--only N` 单段重做）。
- `scripts/render.js`：Playwright 逐帧截图 + ffmpeg 合成与响度归一化（支持 `--preview`、`--crf`、`--no-normalize`）。
- `references/workflow.md`：完整 SOP、验收命令、修订对照与已知坑。
- `references/promo-mode.md`：`?promo=1` 模式布局、确定性 seek、种子选场景与场景编排规范。
- `assets/templates/`：`script.json`（真实示例脚本）、`promo.css`、`promo.js`（已验证基线模板）。
