---
name: ai-daily-studio
description: End-to-end AI Daily video production system with 1:1 AI Daily Studio Bento & Popup motion library, Liquid Glass Intro, Claude大小姐 animated mascot rig, 110 BPM Lo-Fi audio pack, 46+ RSS + 17 search APIs, parallel Chromium CDP renderer, dual 16:9/4:3 cover studio, 9-gate QA, and cloud Bilibili auto-publisher.
---

# AI Daily Studio (AI 可复用总控技能)

任何 AI 智能体均可按以下两条标准路径直接复用本工程：

## 路径 A：仅复用动效/人物/音乐库（注入自定义 `episode.json`）
1. 按 [motion_kit/episode.schema.json](motion_kit/episode.schema.json) 生成包含 `news`（每条含 `layout`, `cards`, `cues`, `popups`, `mood`）的 `episode.json`。
2. 执行：
   ```bash
   python -m ai_daily_studio run --episode-json path/to/episode.json --ep-dir episodes/custom-run --publish dry-run
   ```
   系统会自动完成：**双轨读音校验 → 并发配音 → 110 BPM Lo-Fi 混音母带 → 4 路并行 1080p 渲染 → 16:9/4:3 双封面 → 9 项质检与 `review.html` 交付包**。

## 路径 B：每日全自动无人值守出片（本地或 GitHub Actions 云端）
```bash
python -m ai_daily_studio run --date YYYY-MM-DD --workers 4 --publish private
```
依次自动完成：46+ RSS/Agent + B 站置顶采集 → 17 路搜索 API 补图与 X 推文抓卡 → 去 AI 味写稿 → 并发 TTS → 混音 → 极速渲染 → 双封面 → 9 项 QA → `biliup` 投稿 + 双封面绑定 + 时间轴评论置顶。
