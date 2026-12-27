# 数据管线与 API 参考

## Cookie 与风控

- 视频列表、详情与字幕接口需要 B 站登录态；从本机 Chrome 解密 Cookie 存为 JSON 字典，默认路径 `/tmp/bili_decoded_cookies.json`，可用 `BILI_COOKIES_JSON` 覆盖。
- 请求头需带 `User-Agent` 与 `Referer: https://www.bilibili.com/`。
- 风控码：`-352, -412, -509, -799, -1200, 412, 503, -403`；命中后指数退避（2s→20s）并刷新 WBI mixin key，最多重试 5 次。

## WBI 签名

- `GET https://api.bilibili.com/x/web-interface/nav` 的 `data.wbi_img.img_url` 与 `sub_url` 取文件名（去扩展名）拼接，按固定 64 位 `MIXIN_TAB` 重排取前 32 位得 `mixin_key`。
- 参数附加 `wts = int(time.time())`，按 key 排序、过滤 `!'()*`，URL 编码后拼接 `&`，追加 `mixin_key` 做 MD5 得 `w_rid`。

## 主要接口

| 用途 | 接口 | 关键参数 |
|---|---|---|
| 名字解析 mid | `/x/web-interface/search/type` | `search_type=uploader`, `keyword` |
| UP 主视频列表 | `/x/space/wbi/arc/search` | `mid`, `pn`, `ps=30`, `order=pubdate`, `platform=web` |
| 视频详情与统计 | `/x/web-interface/wbi/view` | `bvid` |
| 字幕列表 | `/x/player/wbi/v2` | `bvid`, `cid`, `qn=0`, `fnval=0` |
| 字幕正文 | 上一步返回的 `subtitle.subtitles[].subtitle_url` | 直接 GET JSON，`body[].content` |

- 中文字幕优先级：`ai-zh` > `zh-CN` > `zh-Hans` > `zh`。
- 发布时间按 UTC+8 格式化为 `YYYY-MM-DD HH:MM:SS`。

## JSONL 记录字段（每条视频一行）

```
bvid, aid, cid, title, description, pubdate, publish_time, duration,
duration_str, owner_mid, owner_name, tname, pic, url,
stat: {view, danmaku, reply, favorite, coin, share, like, evaluation},
season: {season_id, season_title, ep_num},
subtitle_languages, subtitle_lan, subtitle_status,
subtitle_line_count, subtitle_char_count, subtitle_lines, subtitle_text
```

- `subtitle_status`：`ok` / `no_subtitle` / `empty` / `timeline_mismatch`。
- `season.season_title` 为合集名；无合集时前端按「无合集」处理。

## insights.js 数据表（由 build_insights.py 生成）

`window.GO_QUIZ_INSIGHTS` 为 `{key: {title, cols, rows}}`，排序类表只保留前 3 行：
- `collections` 合集规模排行（条数、平均播放；「无合集」标注不计入排名）
- `months`、`hours`、`weekdays`、`daily`、`minutes`
- `top_view/like/coin/favorite/reply/share/danmaku`、`top_duration`、`top_sub_lines`、`top_sub_chars`、`top_title_len`
- `subtitle_lines_phrases`、`subtitle_keywords`、`title_keywords`、`opening`、`subtitle_coverage`、`hour_collections`、`series_opening`

`window.GO_QUIZ_TERM_COUNTS`：题库所有 `「词」` 在 5 个维度的计数 `title / titleVideos / sub / line / subVideos`，供前端按题干实际比较的词动态生成对照表。
