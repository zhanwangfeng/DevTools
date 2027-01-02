# Mr. Matt 原版音效

## 来源与版权

- 提取自 1996 年原版 Mr. Matt v1.59（32 位共享版）压缩包 `MRMATT32.ZIP`：https://archive.org/download/MRMATT32_ZIP/MRMATT32.ZIP
- 游戏本体版权 © 1996-97 J. Andrzej Wrotniak；音效主要由 Ted Tatman 制作，原版 `MRMATT.HLP` 与 MobyGames 均注明为 public domain。
- 格式统一为 8-bit 单声道 PCM、22050 Hz WAV，保留原版文件名。

## 原版音效对照

文件名顺序与原版 `MRMATT.EXE` 内部音效编号 0–13 一致。

| 文件 | 时长 | 原版触发时机 | 依据 |
| --- | --- | --- | --- |
| `MM_NULL.WAV` | 0.055s | 静音占位（关闭音效或无需发声时使用） | PCM 全 0 |
| `MM_ERROR.WAV` | 0.494s | 无效操作、错误提示（撞墙/非法输入） | 命名、双段蜂鸣波形 |
| `MM_STUP.WAV` | 0.563s | “愚蠢走法”提醒；帮助中可关闭 *stupid moves — prevent moving down from under a stone* | 命名 + 原版帮助文档 |
| `MM_KILL.WAV` | 2.225s | 被落石/箱子砸中，GAME OVER | 命名 + 长音效 |
| `MM_WIN.WAV` | 1.123s | 过关/通关胜利音乐 | 命名 + 长音效（推测） |
| `MM_STON.WAV` | 0.018s | 石头下落 | 作者文档明确：*the sound accompanying a falling stone, mm_ston.wav, should be fairly short, about one-tenth of a second* |
| `MM_BOX.WAV` | 0.118s | 推动箱子（原版有可推、可落、能挡 3 块石头的箱子） | 命名 + 原版帮助文档 |
| `MM_DEBOX.WAV` | 0.182s | 箱子被石头砸毁 | 命名 + 原版帮助文档 |
| `MM_PICK.WAV` | 0.050s | 吃苹果 / 挖草（“镐”式短促声） | 命名 + 作者提到的约 40ms 吃苹果音效 |
| `MM_ALL.WAV` | 1.288s | 吃光本关全部苹果 / 全关通关欢呼音 | 命名 + 长音效（推测） |
| `MM_SNAP.WAV` | 0.385s | 石块/箱子“咔哒”落位、贴合 | 命名 + 渐强包络 |
| `MM_REST.WAV` | 0.385s | 石块/箱子静止、放下；与 `MM_SNAP` 包络互为镜像 | 波形比对 |
| `MM_INP.WAV` | 0.206s | 界面输入/按键确认音 | 命名（input） |
| `MM_TADA.WAV` | 1.446s | 胜利号角（与 `MM_WIN` 的具体分工需实听或进一步反汇编确认） | 命名 + 波形（推测） |

## 本网页的适配

网页版没有原版的「箱子」道具，因此只选用与现有玩法对应的音效，通过 Web Audio 播放，并可在棋盘下方切换开关：

| 音效 | 网页触发时机 |
| --- | --- |
| `MM_PICK.WAV` | 吃掉一个苹果 |
| `MM_STON.WAV` | 石头下落/侧滑一格后，下方不是空地（落地/触底）时；继续下落途中不响 |
| `MM_BOX.WAV` | 左右推动石头；另以低音量、加速播放复用为挖草（0.08 / 1.5x）与走过空地（0.04 / 1.8x）的轻微脚步声，90ms 节流避免连续移动时叠加 |
| `MM_INP.WAV` | 点击上一关/下一关/重开/帮助按钮 |
| `MM_KILL.WAV` | 被石头砸中，GAME OVER |
| `MM_WIN.WAV` | 吃掉最后一个苹果，过关 |

移动被挡住时不播放 `MM_STUP`（避免误触/连续撞墙时的噪音）。未使用的文件（`MM_NULL`、`MM_ERROR`、`MM_STUP`、`MM_DEBOX`、`MM_ALL`、`MM_SNAP`、`MM_REST`、`MM_TADA`）原样保留，便于后续扩展。
