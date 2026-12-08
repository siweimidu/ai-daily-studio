# 搜索 API 清单（config/keys.json）

| 供应商 | 状态 | 用途 | 备注 |
|---|---|---|---|
| Firecrawl | ✅ 实测可用 | 网页/ X 搜索 | `POST /v1/search`，Bearer |
| Tavily | ✅ 实测可用 | 网页搜索 | `POST /search`，api_key |
| Brave | ✅ 实测可用 | 网页搜索 | `X-Subscription-Token` |
| Serply | ✅ 实测可用 | Google 结果 | `X-Api-Key` |
| Jina | ✅ 实测可用 | 搜索 + 网页读取 | `s.jina.ai`，Bearer |
| Exa | ⚠️ 可用但结果少 | 语义搜索 | `x-api-key` |
| x-post-reader search | ⚠️ 辅助 | 免费索引（浅） | `/2/search`，仅主波不足时兜底 |
| Google CSE | ❌ 403 | Google 自定义搜索 | 需在 Google Cloud 启用 Custom Search API |
| feedcoop | ⏸ 待接入 | 聚合搜索 | `open.feedcoopapi.com/search_api/global_search` |
| AnySearch | ⏸ 待接入 | 聚合搜索 | 按官方文档补 endpoint |
| Parallel | ⏸ 待接入 | 搜索 | 端点/参数待确认（实测 422） |
| Keenable | ⏸ 待接入 | 搜索 | 仅存密钥 |
| Outcrawl | ⏸ 待接入 | 抓取/搜索 | 仅存密钥 |
| TinyFish | ⏸ 待接入 | 搜索 | 仅存密钥 |
| SerpBase | ⏸ 待接入 | SERP | 仅存密钥 |
| 知乎 | ⏸ 待接入 | 知乎搜索 | 仅存密钥 |
| Brave Answers | ⏸ 关闭 | 问答 | 可选用 |

## 翻译（不调用接口）

- **不使用任何第三方翻译 API**；由运行本技能的 **AI 模型直接翻译**。
- 流程：`needs_translation.json`（原文）→ AI 写入 `translations.json`（`{原文:译文}`）→ `run.py --translations translations.json` 渲染。

## X 读取（无需 key）

- `https://api.fxtwitter.com/i/status/<id>` — 单帖
- `https://api.fxtwitter.com/2/profile/<handle>/statuses?count=40` — 账号时间线
- 免费、免登录；浏览量/点赞为当时快照。

## 内置 x-post-reader（完整集成）

位置：`scripts/x-post-reader/`（原样打包），封装：`scripts/xpost_reader.py`。

| 能力 | 命令 |
|---|---|
| 单帖全文（含 X Article） | `python scripts/xpost_reader.py tweet <url-or-id>` |
| 展开 thread | `python scripts/xpost_reader.py thread <url-or-id>` |
| 评论区 | `python scripts/xpost_reader.py replies <url-or-id> --count 20` |
| 时间线 / 带图帖 | `timeline <handle>` / `media <handle>` |
| 粉丝 / 关注 / 资料 | `followers` / `following` / `user <handle>` |
| 热门 | `trending --count 20` |
| 搜帖 / 搜人 | `search "<q>"` / `search-users "<q>"` |
| 批量读取 | `batch urls.txt` |
| MCP Server | `python scripts/x-post-reader/mcp/server.py` |

读取主流程（`xpost_read.fetch_tweet`）已采用同款 **fxtwitter → vxtwitter → syndication** 多源兜底。
