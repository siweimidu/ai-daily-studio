---
name: 搜索 X 贴文并截图渲染
description: 给一批 AI/科技新闻标题，逐条在 X(Twitter) 上搜索对应帖文，按「置信度高 → 官号优先 → 热度高」选帖，翻译成纯中文推文卡片，并合成到 16:9（1920×1080）用于视频。自带 x-post2image 渲染器与多引擎搜索脚本。触发词：搜索 X 贴文、推文截图、推特卡片、X 卡片、资讯配推文截图、把这条新闻的推文截下来、16:9 推文卡片。
version: 1.4.0
---

# 搜索 X 贴文并截图渲染

把「一批新闻标题」变成「每条一张纯中文 X 推文卡片（16:9）」。用于 AI 日报 / 科技资讯视频的配图。

## 0. 输入

用户只需给新闻清单（一行一条即可），例如：

```
DeepSeek 短暂上线并撤回公开风险管理政策
MiniMax 发放额度重置卡
Google Antigravity 向香港和澳门开放，并将支持 Computer Use
```

也支持 JSON（推荐，信息更全，见 `examples/items.example.json`）：

```json
[
  {"title": "Qwen4-35B-A3B 双平台正式开源", "keywords": ["Qwen4", "35B", "A3B"], "official_handles": ["Alibaba_Qwen"]},
  {"title": "Google 发布 MedGemma 2", "keywords": ["MedGemma", "医疗模型"], "official_handles": ["GoogleDeepMind", "GoogleAI"]}
]
```

- `title`：新闻标题（必填）
- `keywords`：可选，用于匹配与打分；不填自动从标题抽取
- `official_handles`：可选，该新闻对应的官方账号（强烈建议填，命中率与置信度最高）
- `queries`：可选，自定义搜索 query（不填自动生成）
- `benchmark_image`：可选，**榜单/基准类**新闻的榜单图片 URL 或本地路径。有该字段则**直接用榜单图片做卡片**，不做推文卡片。
- `note`：可选，备注

## 1. 输出规格（硬性）

- **纯中文卡片**：正文 + 引用推文都翻译成中文；人名、@账号、型号、链接保留原文。
- **16:9**：每张成品 `1920×1080`（原始卡片另存 `cards_raw/`，白底居中 + 阴影）。
- **单条短帖**：禁止长帖 / 长文（X Article）/ 多图堆叠。判定见 §4。
- 交付结构：

```
<out>/
├── cards169/       # 26 张 1920×1080 成品（可直接进视频）
├── cards_raw/      # 原始推文卡片（1200 宽，透明感白底）
├── data/           # 渲染用 JSON（已翻译）
├── index.md        # 逐条索引：新闻/账号/官号/浏览点赞/日期/置信/热度/文件
├── manifest.json
├── contact_sheet.png
└── <out>.zip
```

## 2. 工作流

### 第 1 步：搜索（混合：宿主插件 / 多引擎为主，x-post-reader 为辅）

**搜索顺序（写死）：**

1. **宿主搜索插件（主）**：DSH 的 `web_search` 工具。一次可带最多 10 条 query，直接返回 X 帖的 author / views / likes / status 链接，置信度最高。
   - 每条新闻用 1–2 条 query：中文标题 + 英文实体词 + `site:x.com`。
2. **多引擎 API（主）**：`scripts/xpost_search.py` 的 Firecrawl / Tavily / Brave（第一波，快且命中高）。
   - 主波候选 ≥4 条即停止，不再打辅助源（速度优化）。
   - 不足时才启用第二波：Serply / Jina / Exa。
3. **x-post-reader search（辅）**：免费索引浅，只在以上都不足时兜底，且结果仅作补充候选，不优先。
4. **官号时间线快查（强烈推荐，最快最准）**：已知官方账号时直接拉时间线：
   ```bash
   python scripts/xpost_search.py --handle Alibaba_Qwen --keywords qwen4 35b a3b
   ```
5. **脚本侧统一入口**：
   ```bash
   python scripts/xpost_search.py --query "Qwen4-35B-A3B site:x.com" --providers firecrawl,tavily,brave,serply,jina,exa,xpost_reader
   ```
   不传 `--providers` 时自动按「主波 primary → 辅助 secondary」两波执行。

> 可用的搜索供应商（`config/keys.json` 已内置密钥）：Firecrawl、Tavily、Brave、Serply、Jina、Exa 默认开启；Google CSE、feedcoop、AnySearch、Parallel、Keenable、Outcrawl、TinyFish、SerpBase、知乎 已存密钥，按各自文档补 endpoint 后可启用。

### 内置 x-post-reader（`scripts/x-post-reader/`，已集成）

本技能已完整内置 **x-post-reader**（免登录、免 API key，走 fxtwitter/vxtwitter/syndication）：

- **读取主流程**：`xpost_read.py` 的 `fetch_tweet()` 使用与其相同的**多源兜底**（fxtwitter → vxtwitter → syndication），单帖抓取更稳。
- **扩展能力**（需要看评论 / 展开线程 / 批量读取时）：
  ```bash
  python scripts/xpost_reader.py tweet <url-or-id>          # 单帖全文（含 X Article）
  python scripts/xpost_reader.py thread <url-or-id>         # 展开 thread
  python scripts/xpost_reader.py replies <url-or-id> --count 20   # 评论区
  python scripts/xpost_reader.py timeline <handle> --count 20     # 时间线
  python scripts/xpost_reader.py media <handle>             # 带图帖
  python scripts/xpost_reader.py followers / following <handle>
  python scripts/xpost_reader.py user <handle>
  python scripts/xpost_reader.py trending --count 20
  python scripts/xpost_reader.py search "<query>" --count 20
  python scripts/xpost_reader.py search-users "<query>"
  python scripts/xpost_reader.py batch urls.txt
  ```
- 也可直接作为 MCP Server 使用：`python scripts/x-post-reader/mcp/server.py`。
- **它的 `search` 只作辅助**：免费索引浅、经常空结果；搜帖以宿主 `web_search` / 多引擎 API 为主，x-post-reader 的 search 仅在主波候选不足时兜底。

### 第 2 步：选帖（置信度 → 官号 → 热度）

按以下优先级选 **1 条**：

1. **置信度**：帖子必须明确对应这条新闻（不是泛泛相关）。优先新闻主体自己的账号。
2. **官号**：公司/产品/作者官方认证账号。
3. **热度**：官方没有合适短帖时，选高浏览量/点赞的中文帖（≥10 万浏览为高，≥1 万为中高）。
4. **短帖**（硬约束）：见 §4。

内置评分（`scripts/xpost_read.py`）：官号 +100、认证 +20、浏览量对数 +、点赞对数 +、关键词命中 +、2 天内 +15、正文>700 字 −35、图片/视频>2 −25。

### 第 3 步：翻译成纯中文（由 AI 大模型直接翻译，不调用接口）

- **不使用任何翻译 API**（MyMemory/Google 等一律不用）；由运行本技能的 **AI 模型（agent 或你自己）直接翻译**。
- 流程：
  1. 先跑一次流水线，会生成 `needs_translation.json`（需要翻译的正文/引用原文清单）；
  2. AI 模型把中文译文写进 `translations.json`，格式 `{ "英文原文": "中文译文", ... }`；
  3. 用 `--translations translations.json` 重跑，即用你的译文渲染。
- **正文和引用都要翻**；引用里的英文视频/图片一律去掉（`quote.media = None`），保证卡片文字全中文。
- 已是中文的帖子自动跳过。
- 术语处理：产品型号（Qwen4-35B-A3B / FLUX 3.1 / GPT-6.2 Astra 等）、人名、@handle、URL 保留原文。

### 第 4 步：渲染

```bash
# 单张（--data 是已翻译的 fxtwitter JSON）
node scripts/x-post2image/x-post2image.mjs --data data/123.json --out raw.png \
  --theme light --layout single --lang zh-CN
# 过高时去媒体
node ... --no-media
```

- 主题固定 `light`，布局固定 `single`，语言 `zh-CN`。
- 渲染后量高度：> `max_card_height`（1400）自动 `--no-media`；仍 > `hard_max_card_height`（1700）判为长帖，换候选或标缺口。
- 合成：`scripts/xpost_render.py` 的 `composite()` → 1920×1080 白底居中。

### 第 5 步：交付与验收

- 生成 `index.md`（含缺口说明，**缺口不造假**）。
- `contact_sheet.png` 总览。
- 打包 `<out>.zip`。

## 3. 搜索标准（写死）

| 维度 | 要求 |
|---|---|
| 置信度 | 必须能明确对应这条新闻；只沾边不用 |
| 官号 | 优先官方认证账号（见 `config/keys.json → official_handles`） |
| 热度 | 官号无合适短帖时，选浏览量/点赞最高的中文帖 |
| 时效 | 优先 2 天内；超过 7 天需在备注标注 |
| 语言 | 卡片最终为中文（翻译后） |
| 来源 | 只用真实存在的 x.com/<handle>/status/<id>，禁止编造 |

## 4. 格式限制（硬约束：不允许截图长帖子）

### 日期护栏（硬约束，安全护栏）

- **帖子发布日期必须是当天 / 最近 N 天**（`config.max_age_days`，默认 **3**，即当天及前 3 天）。
- **严禁使用旧帖**：往月、上周、隔很久的帖子（例如 11-12、11-11）一律判「过期旧帖」，必须换帖或标缺口。
- 找不到当天/近期帖时，**宁可标缺口，也不用旧帖凑数**；缺口写明原因。
- 渲染前 `xpost_read.is_short()` 会按 `created_at` 自动拦截超期帖。

### 长帖限制

出现任一情况即判定为「长帖」，**不得截图**，换下一条候选或标缺口：

- 正文长度 > **700 字符**
- 图片/视频 > **2 个**
- `is_note_tweet = true`（X 长文）
- `twitter_card` 为 article（长文章）
- 渲染高度 > **1700px**（含媒体；先尝试 `--no-media`，仍超则判长帖）

### 榜单/基准类：直接放榜单图片（硬约束）

- 凡是**榜单类 / 跑分榜 / 基准测试**新闻（如 Artificial Analysis Intelligence Index、各模型跑分榜），**不要做软件/推文卡片**，直接使用找到的**榜单/基准截图**本身。
- 做法：把榜单图片 URL 写进 `item.benchmark_image`（或本地路径），流水线会用 `image_card()` 把榜单图做成 1920×1080 卡片（顶部带新闻标题）。
- 榜单图若来自某条官号/评分账号推文的配图（如 @ArtificialAnlys 的图），取其**原始图片**使用。

### 翻译：所有内容都要中文（硬约束）

- **正文、引用内容、引用里的文字、视频文案，全部翻译成中文**；不得残留英文/日文段落。
- 翻译由 AI 模型完成（见第 3 步），不调用接口。

### 视频：必须显示预览图（硬约束）

- 任何视频类媒体（video / gif / animated）**必须有封面预览图**，不能是空白播放器。
- 渲染前 `video_to_poster()` 会自动把视频媒体替换为其封面图（`thumbnail_url`）作为静态预览；无封面时用 `--no-media` 或换帖。
- **封面是空白帧时**（渲染出空盒子）：用 **ffmpeg 抽取视频第 2–5 秒真实帧**作为预览图（`ffmpeg -ss 2 -i video.mp4 -frames:v 1 out.jpg`），把该帧以可访问 URL（本地 `http.server` 或图床）写入媒体；实在抽不到再 `--no-media`。**不允许留空盒子。**

同时：

- 成品必须能放进 **16:9**：统一输出 `1920×1080`，卡片按最大 `1800×1000` 等比缩放居中。
- 卡片宽度基准 1200px（600 CSS × 2 倍），保证 1080p 视频里文字清晰。
- 引用贴也必须翻中文；引用里的英文视频/图片去掉。

## 5. 快速开始（端到端）

```bash
# 1) 准备 items.json（见 examples/items.example.json）
# 2) 先跑一遍（会生成 needs_translation.json 列出需翻译的原文）
python scripts/run.py --input items.json --out output/run1 \
  --providers firecrawl,tavily,brave,serply,jina --workers 4
# 3) AI 模型把中文译文写进 translations.json（{"原文":"译文"}）
# 4) 带译文重跑（渲染纯中文卡片）
python scripts/run.py --input items.json --out output/run1 \
  --providers firecrawl,tavily,brave,serply,jina --workers 4 \
  --translations translations.json
# 5) 结果在 output/run1/（cards169、cards_raw、index.md、contact_sheet.png、run1.zip）
```

### 速度优化（已内置）

- **混合搜索两波制**：Firecrawl/Tavily/Brave 主波先跑，候选 ≥4 条直接跳过 Serply/Jina/Exa/x-post-reader，请求量减半。
- **官号时间线快查**优先于全网搜索（一次请求拿 40 条，15 分钟缓存，跨条目复用）。
- **多引擎并发**（`search_workers=12`）+ **多条新闻并发**（`--item-workers 4`）+ **候选并发抓取**（8 线程）+ **渲染并发**（`--workers 4`）。
- **缓存**：搜索/时间线/帖文 JSON/翻译结果缓存（30 分钟），重跑不重复请求。
- **断点复用**：已有同名成品直接跳过渲染。
- 实测：单条约 **12–20 秒**（冷启动），缓存命中约 **8–12 秒**；20 条并发（4 条同跑）约 **2–4 分钟**。

## 6. 环境要求

- Node 18+（渲染器），Chrome/Chromium（截图）。
- Python 3.10+ 且安装 **Pillow**（合成 16:9）。
- 本机代理：`config/keys.json → proxy`（默认 `http://127.0.0.1:7897`，境外 API 必须走）。
- 自检：
  ```bash
  python scripts/check_env.py
  ```

## 7. 验收清单

- [ ] 每条新闻都有 PNG，或明确标缺口（缺口写原因）
- [ ] 每张卡片文字全中文（正文 + 引用；人名/型号/链接除外）
- [ ] 每张成品 1920×1080
- [ ] 无长帖：正文 ≤700 字、媒体 ≤2、卡片高度 ≤1700px
- [ ] 官号优先；非官号已标热度与备注
- [ ] `index.md` 含 status 链接对应信息与缺口
- [ ] zip 张数与新闻条数对得上、可打开

## 8. 常见问题

| 现象 | 处理 |
|---|---|
| 搜索无结果 | 换英文实体词 / 加 `site:x.com` / 用官号时间线 |
| Google CSE 403 | 需在 Google Cloud 启用 Custom Search API |
| 翻译失败 | MyMemory 限流；重试或由宿主模型直接翻译后写入 `--data` JSON |
| 卡片过高 | `--no-media`；仍高则换更短的候选或标长帖缺口 |
| 渲染报错 | `node scripts/x-post2image/x-post2image.mjs --doctor` 检查 Chrome |

## 9. 原则

- **不造假**：没有真实帖就标缺口，不用相似内容冒充。
- **日期护栏**：只截当天/最近 N 天（默认 3），**严禁旧帖**（往月/上周），找不到就标缺口。
- **翻译由 AI 模型完成**，不调用翻译接口。
- **官号优先**：官方一手 > 高热度转载 > 一般账号。
- **短帖优先**：宁可换一条，也不截长帖。
- **纯中文**：正文与引用都翻；产品截图/品牌图内的英文属原始画面，不改动。
