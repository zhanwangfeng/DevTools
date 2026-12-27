---
name: bilibili-quiz-builder
description: 指定一个 B 站 UP 主名字（或 mid）和时间段，按步骤抓取该 UP 主的视频元数据与中文 AI 字幕，统计规律，生成趣味知识问答题库与可交互答题网页（含随机抽题、题卡顺序作答、答题后相关统计、赞/踩反馈、头图放大）。当用户要求「为某个 UP 主做一套 B 站知识问答 / 年度回顾答题网页」「抓取某 UP 主某年视频生成题库网页」时使用。
---

# B 站 UP 主趣味问答网页生成器

## 用途

以「围棋思想家 2026」这套成熟问答为模板，把流程固化为可复用的步骤：输入 UP 主名字（或 mid）与时间段 → 抓取该时间段的全部视频元数据 + 中文 AI 字幕 → 基于真实数据统计出题 → 生成完整的静态网页（前端 + 题库 + 相关统计 + PHP 反馈后端）。

## 输入与产出

- 输入：UP 主名字或 mid、时间段（`--start YYYY-MM-DD --end YYYY-MM-DD`，或 `--year YYYY`）、可选头图。
- 产出目录（例如 `games/<slug>_quiz/`）：
  - `index.html` 首页与答题界面（模板来自 `assets/index.html`）
  - `css/style.css` 页面样式（模板来自 `assets/css/style.css`）
  - `assets/js/quiz.js` 答题逻辑（模板来自 `assets/js/quiz.js`，通用无需改动）
  - `assets/js/questions.js`（可合并题库）、`questions_1000.js` 分类题库（含 `GO_QUIZ_VIDEO_MAP`）
  - `assets/js/insights.js` 相关统计表 + 题干词条计数（由 `scripts/build_insights.py` 生成）
  - `assets/texture/` 头图
  - `api/feedback.php` 赞/踩统计接口 + 根目录 `storage/` 数据目录（`$storageDir = dirname(__DIR__) . '/storage'`）
  - 数据目录 `data/bilibili-<slug>/`：`videos_<tag>_list.json`、`videos_<tag>.jsonl`、`.csv`、`subtitles_<tag>.txt`

## 工作流程

### 第 1 步：确认输入与 Cookies

1. 确认 UP 主名字/mid 与时间段；用 md5 或拼音生成目录 slug 与数据 tag。
2. 检查 B 站登录 Cookie：默认读 `/tmp/bili_decoded_cookies.json`，可用环境变量 `BILI_COOKIES_JSON` 指定。若无 Cookie，先引导用户从本机 Chrome 解密导出（视频列表与字幕接口需要登录态，未登录会触发风控 `-352`）。
3. 若用户只给了名字，脚本会通过 `x/web-interface/search/type?search_type=uploader` 解析 mid；若重名，列出候选让用户确认。

### 第 2 步：抓取视频列表与详情/字幕

运行 `scripts/fetch_bili.py`（封装了 WBI 签名、风控退避、断点续传）：

```bash
python3 scripts/fetch_bili.py --name "围棋思想家" --year 2026 --out-dir data/bilibili-go-2026
# 或指定 mid 与日期区间：
python3 scripts/fetch_bili.py --mid 518286441 --start 2026-01-01 --end 2026-12-31 --out-dir data/bilibili-go-2026
```

- 阶段 A 通过 `x/space/wbi/arc/search` 分页拉取时间段内的 `bvid` 列表，写入 `videos_<tag>_list.json`（含 `meta` 合集信息）。
- 阶段 B 对每条视频调用 `x/web-interface/wbi/view`（元数据/统计）、`x/player/wbi/v2`（字幕列表）、字幕 JSON，逐条追加写入 `videos_<tag>.jsonl`，最后重建 CSV 与可读字幕 TXT。
- 失败条目记入 `fetch_errors.jsonl`；重跑会跳过已完成的 `bvid`。`--rebuild-only` 只重建 CSV/TXT。
- 抓取速度由 `--pace` 控制（默认 0.35s），遇风控自动指数退避并刷新 WBI key。
- 文件标签 `<tag>`：用 `--year` 时为年份（如 `2026`），只用 `--start/--end` 时默认取起始年月（如 `202601`），也可显式 `--tag` 指定。后续步骤须沿用同一 `<tag>`。

### 第 3 步：统计与出题

读取 `videos_<tag>.jsonl` 与字幕文本，先做全量统计（条数、时长、字幕行/字数、播放/点赞/投币/收藏/评论/转发/弹幕、月份/小时档/星期、单日分布、合集排行、标题关键词、高频口播与台词、首句、时段—内容分布等），再按 `references/question-design.md` 的 18 种题型出题。

题库 JS 格式（两个文件，均为 `window.GO_QUIZ_*` 全局变量）：
- `questions.js` → `window.GO_QUIZ_QUESTIONS = [ ... ]`：经典趣味题，字段 `id, type, category, difficulty, question, options, answer(下标数组), explanation, basis, source`。
- `questions_1000.js` → `window.GO_QUIZ_VIDEO_MAP`（bvid → {url,title}）、`window.GO_QUIZ_BANK_1000`（分类题，额外含 `typeCode, optionSources, optionMissing`）、`window.GO_QUIZ_CLASSIC_OPTION_SOURCES`、`window.GO_QUIZ_CLASSIC_OPTION_MISSING`。
- 全部题目合并到 `quiz.js` 的 `ALL`，`id` 必须全局唯一。

### 第 4 步：校验题库

```bash
python3 scripts/validate_bank.py --js questions.js questions_1000.js --jsonl data/bilibili-go-2026/videos_<tag>.jsonl
```

检查：ID 唯一、同题干/同「选项+答案」重复、定性选项里混入精确数字泄题、答案下标合法、选项数、解析是否为空。按报告修掉所有问题后再生成网页（这些规则来自实战踩坑，见 `references/question-design.md`）。

### 第 5 步：生成网页

```bash
python3 scripts/build_page.py \
  --out-dir games/<slug>_quiz \
  --up-name "围棋思想家" --year 2026 \
  --data-dir data/bilibili-go-2026 \
  --js questions.js questions_1000.js \
  --hero-img annual-report.jpg
```

若抓取时 `<tag>` 不是年份（如 `--start/--end` 默认生成的 `202601`），须在此传入 `--tag <tag>` 以匹配 `videos_<tag>.jsonl`；`--js` 文件名可任意，模板会自动生成对应的 `<script>` 标签。

脚本会：
1. 由 JSONL + 题库生成 `assets/js/insights.js`（`GO_QUIZ_INSIGHTS` 前 3 排行榜 + `GO_QUIZ_TERM_COUNTS` 题干词条多维度计数）。
2. 用 `assets/index.html` 模板渲染首页（替换 `{{UP_NAME}}`、`{{HERO_IMG}}`、`{{HERO_STATS}}`、`{{INTRO}}`、`{{SCRIPT_TAGS}}` 等占位符），按新目录结构放置 `css/style.css`、`assets/js/quiz.js`、`api/feedback.php`、题库 JS 与 `assets/texture/` 头图，创建根目录 `storage/`。
3. 输出版本号自动递增，避免浏览器缓存旧脚本与样式。

若需要错题回顾的分类/题目关联视频链接，确保 `source.bvid` 存在于 `GO_QUIZ_VIDEO_MAP`；optionSources/optionMissing 可为 null。

### 第 6 步：验证

用浏览器打开 `index.html`（`file://` 即可渲染前端；赞/踩需 PHP 环境），检查：开始答题、随机 20 题无重复、题卡只允许顺序作答、提交后显示「相关统计」且高亮正确项、赞/踩浅绿浅红、头图点击放大并按屏幕高度完整显示居中裁剪、成绩页错题回顾正常。

## 已沉淀的界面与出题要点（务必保留）

- 题型徽章 `[单选]`/`[双选]`/`[三选]`/`[多选]` 放在题目标题**左侧**；题干末尾括号说明如 `（发布与时段类）` 拆成标签徽章。
- 不显示冗余的 `qHint` 提示行。
- 随机 20 题按「去括号标签规范化题干」与「排序后选项+答案」双重去重，避免换汤不换药的重复题。
- 题卡未答题仅首个可点，其余灰化，不允许跳题；已答题可回看。
- 答题后展示「相关统计」：优先按题干实际比较的词动态生成对照表，否则展示对应前 3 排行榜，并高亮正确项；精确数字留在解析里。
- 赞浅绿、踩浅红，选中态用浅色底；开始按钮居中；头图点击放大、按屏幕高度完整显示并居中裁剪左右。
- 出题质量红线与完整题型清单见 `references/question-design.md`，数据字段与 API 细节见 `references/pipeline-notes.md`。

## Resources

- `scripts/fetch_bili.py`：参数化的 B 站视频列表 + 详情/字幕抓取器（WBI 签名、风控退避、断点续传）。
- `scripts/build_insights.py`：从 JSONL + 题库生成 `insights.js`（统计表 + 词条计数）。
- `scripts/validate_bank.py`：题库质量校验（重复、泄题、字段合法性）。
- `scripts/build_page.py`：一键生成网页目录（模板渲染、资源复制、版本号递增）。
- `assets/index.html`、`assets/css/style.css`、`assets/js/quiz.js`、`assets/api/feedback.php`：成熟前端模板、样式与反馈后端（路径与输出目录结构一致）。
- `references/question-design.md`：18 种题型、设计原则、实战踩坑与红线。
- `references/pipeline-notes.md`：B 站 API、WBI 签名、Cookie、JSONL 字段与统计表清单。
