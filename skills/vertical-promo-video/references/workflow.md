# 竖屏宣传视频制作 SOP

## 环境与前置检查

```bash
which ffmpeg ffprobe python3 node
python3 -c "import edge_tts; print(edge_tts.__version__)"
node -e "console.log(require.resolve('playwright'))"   # 找不到时按 render.js 的候选路径
ls /Applications | grep -i chrome
```

依赖：`edge-tts`（`zh-CN-XiaoxiaoNeural`）、Node `playwright` + Google Chrome、`ffmpeg`/`ffprobe`。无需联网字幕服务，仅 TTS 需要联网。

## 标准产出与目录约定

在目标网页项目下建立 `promo/`：

```
promo/
├── script.json               # 旁白 + 字幕 + 场景映射（唯一内容源）
├── make_audio.py             # 生成语音、timeline.js、SRT
├── render.js                 # Playwright 逐帧截图 → ffmpeg 合成
├── timeline.js               # 自动生成，window.PROMO_TIMELINE
├── audio/seg_NN.mp3|wav      # 分段缓存（改一段只重跑一段）
├── audio/voiceover.wav       # 48kHz 立体声母带
├── <slug>.srt                # 外挂字幕（可交给用户/edit）
└── <slug>_vertical.mp4       # 最终交付（烧录字幕 + 配音）
```

网页侧配套：`css/promo.css`、`assets/js/promo.js`、`index.html` 两行引入，详见 `promo-mode.md`。

## 第 1 步：写 script.json

从 `assets/templates/script.json` 复制修改。规范：

- 时长 55–75 秒、8–12 个段落，每段 3–7 秒，`scene` 与 `promo.js` 的场景名一一对应。
- `text` 是 Xiaoxiao 实际朗读的完整句子；`sub` 是 1–2 行屏幕字幕（每行 ≤ 20 字），按段内文字长度比例分配时长。
- 字幕中的数字、专名与画面/题库保持一致；旁白所述功能必须在演示画面中真实出现（避免说“原视频直达”却演示无链接的题）。
- 若用户直接修改了 SRT：把改后的字幕行原样写回 `sub`，并同步调整 `text` 使朗读与字幕一致，**以 SRT 文案为准重新计算时长**，不要沿用旧时间戳。

## 第 2 步：生成语音与精确时间轴

```bash
python3 <skill>/scripts/make_audio.py --dir <project>/promo
# 仅重做某一段（例如用户只改了第 2 条字幕）：
python3 <skill>/scripts/make_audio.py --dir <project>/promo --only 2
```

流程为逐段 TTS → 48kHz 立体声 WAV → 按 `head` / `gap` / `tail` 静音精确拼接（按采样数，非估算）→ 由真实时长生成 `timeline.js` 与 `<slug>.srt`。默认 `zh-CN-XiaoxiaoNeural`、`rate=+6%`、`head=0.55`、`gap=0.42`、`tail=1.30`。

## 第 3 步：配置 ?promo=1 演示模式

按 `promo-mode.md` 接入真实网页，确保正常访问行为完全不变。重点：

- 禁用所有 CSS transition/animation，保证任意时间 `t` 的 seek 幂等、无拖影。
- 用固定种子的 `Math.random` 选出目标演示题目/状态，驱动真实 DOM 点击。
- 首帧封面 = 片尾最后一帧（配音开始前渲染 `renderOutro(1)`，无字幕、同章节标签），片尾最后 1% 冻结以保证像素一致。

## 第 4 步：预览校验（必做）

```bash
cd <project> && python3 -m http.server 18765 --bind 127.0.0.1   # 用 run_in_background: true
node <skill>/scripts/render.js --dir <project>/promo --slug <slug> --preview 0 3 8 15 22 30 38 45 58
```

逐张检查每个场景的：文字清晰度、字幕是否遮挡内容、是否落在安全区、题目/选项/反馈是否与旁白一致、首帧与最后一帧是否一致。此时修改成本最低；确认后再全量渲染。

## 第 5 步：全量渲染

保持本地 HTTP 服务运行，勿在同一轮后台启动后立刻关闭：

```bash
node <skill>/scripts/render.js --dir <project>/promo --slug <slug> --url http://127.0.0.1:18765/index.html?promo=1
```

固定参数：1080×1920、30fps、PNG 逐帧管道输入、H.264 `libx264 -preset medium -crf 17 -pix_fmt yuv420p -profile:v high -level 4.2`、AAC 192k 48kHz、`-shortest -movflags +faststart`，随后自动执行 `loudnorm=I=-16:TP=-1.5:LRA=11`（`-c:v copy`，不二次编码画面）。60 秒视频约需 5 分钟、约 6–8 MB。

## 第 6 步：验收清单

```bash
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_type,codec_name,width,height,r_frame_rate -of default=noprint_wrappers=1 promo/<slug>_vertical.mp4
ffmpeg -v info -i promo/<slug>_vertical.mp4 -af volumedetect -f null - 2>&1 | grep -E "mean_volume|max_volume"
ffmpeg -y -v error -i promo/<slug>_vertical.mp4 -vf "select=eq(n\,0)" -frames:v 1 /tmp/first.png
ffmpeg -y -v error -i promo/<slug>_vertical.mp4 -vf "select=eq(n\,<nb_frames-1>)" -frames:v 1 /tmp/last.png
ffmpeg -v info -i /tmp/first.png -i /tmp/last.png -lavfi psnr -f null - 2>&1 | grep PSNR
```

通过标准：1080×1920 / 30fps / H.264 + AAC；响度 mean ≈ -19 dB、max ≈ -2 dB 不过载；首帧与尾帧 PSNR > 40 dB（或 PNG md5 一致）；SRT 文案与用户最终确认版一致；抽帧目视无截断、无字幕压字。

## 第 7 步：常见修订对照

| 用户诉求 | 改动位置 |
|---|---|
| 改 SRT 文案 / 调时长 | `promo/script.json` 的 `sub`（必要时 `text`）→ `make_audio.py`（可 `--only N`）→ 重渲染 |
| 换演示题目 | `promo.js` 里种子搜索条件与点击的选项下标、取消/调整无匹配时的 `details.insight` 处理 → 同步改 `script.json` 对应段落 → 重渲染 |
| 首帧改成指定画面 | `promo.js` 开头 `t < T.segments[0].start` 分支改调用目标渲染函数（保持与片尾一致） |
| 改开场/结尾卡片文案 | `promo.js` 注入的 `promoHook` / `promoOutro` HTML 与 `css/promo.css` |

## 已知坑

- 本地 `http.server` 放在 `&` 中可能随命令结束被回收，导致下一条命令 `ERR_CONNECTION_REFUSED`；应使用后台任务运行并在渲染结束后停止。
- 种子搜索期间 stub `fetch`（返回永不 resolve 的 Promise）并恢复 `Math.random`、`window.fetch`，否则会发出数百次无效请求或污染后续随机。
- `submit()`、`finish()` 等单向状态切换用 `submitted` 布尔位 + 单调递增 seek 处理，避免回退时状态错乱。
- `css/promo.css` 中图片路径以 CSS 文件为基准，跨目录引用写 `../assets/...`。
- 拦截 `hm.baidu.com`、`googlesyndication` 等外部广告/统计请求，避免截图抖动和隐私外泄。
- `-shortest` 可能因音频长度比最后一帧略短裁掉 1 帧，属正常；验收时按实际 `nb_frames - 1` 取尾帧。
