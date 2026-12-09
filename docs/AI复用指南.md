# AI Agent 复用指南（供 Claude / Gemini / Codex / Cursor 直接读取调用）

如果你是一名正在辅助用户制作新视频、改版或集成此仓库能力的 AI 编程助手，请严格遵循以下协议，可 **100% 免试错** 直接调用全部动效、人物、音频与视频生成管道。

---

## 一、快速接入总览

1. **只生成一期新日报视频**：直接构造符合下方规范的 `episode.json` 文件，然后运行：
   ```bash
   python -m ai_daily_studio run --episode-json path/to/episode.json --fps 30 --workers 4 --publish dry-run
   ```
   > 系统会自动拉取当天的 Artificial Analysis Intelligence Index Top 10 写入最后一页（除非你手动提供了 `episode.leaderboard`）。

2. **只复用前端动效引擎 (`motion_kit` + `mascot_kit`)**：
   按顺序加载以下文件（含 `siweimidu/liquid-glass-swarm-cursors` 光学引擎）：
   - CSS：`motion_kit/core/tokens.css`, `motion_kit/components/liquid-glass.css`
   - JS：`motion_kit/core/spring.js`, `motion_kit/core/liquid-glass-optics.js`, `mascot_kit/kelaode-rig.js`, `motion_kit/components/liquid-glass-intro.js`, `motion_kit/components/bento-grid.js`, `motion_kit/components/evidence-popup.js`, `motion_kit/components/chrome.js`, `motion_kit/components/leaderboard.js`, `motion_kit/deck-runtime.js`
   调用 `const tl = window.AIDailyDeck.init(episodeData, { mascotBasePath: ".../mascot_kit" })`，随后每一帧只需调用 `window.AIDailyDeck.seek(tMs)`。

---

## 二、`episode.json` 权威数据结构

```json
{
  "date": "2026-12-09",
  "dateBadge": "12-09 AI资讯",
  "todayLabel": "12月9日 周三",
  "tomorrowLabel": "12月10日 周四",
  "channelTitle": "AI 日报",
  "watermark": "Claude Daily",
  "festival": "auto",
  "introCues": [
    { "text": "字幕原文（无感叹号）", "spokenText": "把百分号与小数点展开后的配音文稿" }
  ],
  "outroCues": [],
  "news": [
    {
      "id": "news_01",
      "brand": "OpenAI",
      "shortLabel": "OpenAI",
      "category": "智能体",
      "mood": "happy_thumbs",
      "headline": "页面主标题（克制客观，无营销号词汇）",
      "coverLines": ["第一行大字", "第二行亮点"],
      "tocSummary": "用于第一页要点速览玻璃打字的单句摘要（<=38字）",
      "layout": "4x2",
      "cards": [
        { "label": "核心", "body": "..." },
        { "label": "数据", "body": "..." }
      ],
      "cues": [
        { "text": "字幕句子", "spokenText": "读音句子", "cardIndex": 0, "mood": "ecstatic_open_source" }
      ],
      "popups": [
        {
          "evidence": {
            "kind": "x_tweet | benchmark_chart | dark_cli_log | official_docs | web_article | image",
            "author": "OpenAI Developers",
            "handle": "OpenAIDevs",
            "timestamp": "上午 6:49 · 2026-12-09",
            "body": "正文",
            "highlightText": "会自动同步扫过黄色荧光高亮的精确子串"
          }
        }
      ]
    }
  ],
  "titles": [
    { "kind": "daily", "label": "日报式", "text": "..." }
  ]
}
```

### 强校验枚举清单（来自 `ai_daily_studio/contracts.py`）
- `layout`: `"4x2"`, `"4+3"`, `"3x2"`, `"3+2+1"`, `"3+2"`, `"2x2"`, `"2+1"`, `"3x1"`, `"2x1"`, `"wide_table"`, `"checklist"`
- `mood`（支持全条目 `news[i].mood` 与逐句 `cues[j].mood` 动态切换，共 **40 种零晃动 `200×200` 固定锚点表情**）:
  `wave_hi`, `idle_tea`, `talk_nod`, `ecstatic_open_source`, `excited_hype`, `happy_thumbs`, `happy_dance`, `happy_swing`, `happy_giggle`, `magic_wow`, `proud_smug`, `rich_money`, `money_jingling`, `celebrate_violin`, `celebrate_juggle`, `play_bubbles`, `play_rubik`, `pet_cat`, `zen_muyu`, `abacus_calc`, `angry_furious`, `pout_angry`, `cheek_puff`, `sad_sigh`, `sad_broke`, `money_empty`, `sad_frown`, `shock_gasp`, `shy_surprised`, `snacking_caught`, `study_book`, `coding_work`, `eat_token`, `think_point`, `chat_ramble`, `look_around`, `sleepy_tired`, `doze_wake`, `nap_sleep`, `outro_bye`
- `festival`（共 **15 种**，含元旦、春节、清明、劳动、端午、中秋、国庆全部 7 个国家法定节假日）:
  `null`, `"auto"`, `"new_year"`, `"spring_festival"`, `"qingming"`, `"labor_day"`, `"dragon_boat"`, `"mid_autumn"`, `"national_day"`, `"lantern_festival"`, `"valentine"`, `"qixi"`, `"chongyang"`, `"coder_1024"`, `"halloween"`, `"christmas"`, `"laba"`
- **卡片密度与弹窗规范**：
  - 每张 Bento 卡片 `body` 控制在 **45–75 个中文字符（3–4 行完整叙述）**，使卡片内容填充率接近 1:1 原版《AI Daily Studio》（75–88% 满度），避免卡片底部留白过多；
  - 证据弹窗既可直接写在 `news[i].popups[]`，也可直接写在口播句 `cues[j].popup` 中（流水线会自动按口播时段提升并把本地相对路径配图转成 base64 内联）；使用本地图片请用仓库相对 POSIX 路径（如 `episodes/2026-12-09-demo/out/media/item_00_og_1.png`），严禁写入本地用户目录绝对路径；
  - 调用 `ai_daily_studio.media.image_scorer.enrich_item_media(item, media_dir, idx, enable_search=True)` 可自动调度用户配置的 Search API 抓取实测配图、推文与官方文档。
- **口播规范**：禁用「首先/其次/此外/值得一提的是/毫无疑问/总而言之/杀疯/重磅来袭/史诗级/震惊」，严禁使用中文或英文感叹号 `!` / `！`。

---

## 三、给 AI 助手的即用系统提示词（直接复制）

```text
请读取当前项目的 `docs/AI复用指南.md` 与 `ai_daily_studio/contracts.py`。
帮我搜集今天最新的 AI 领域重要动态（优先第一手官方公告/X/GitHub），严格遵守以下规范：
1. 生成 4~8 条高信息密度快讯，按「智能体 / 模型发布 / 开发生态 / 产品应用 / 行业动态 / 前瞻与传闻」分类；
2. 完全杜绝 AI 腔与感叹号，spokenText 需把 %、x、版本号转为自然中文读法；
3. 为每条新闻匹配恰当的 mood（如高兴happy_thumbs、惊呼shock_gasp、吐槽pout_angry、看书study_book）和 1:1 Bento 卡片布局（2x2/3x2/4x2/wide_table）；
4. 写好 episodes/<今天日期>/episode.json（outroCues 可留空由程序自动写入当天 Artificial Analysis 智能指数榜首播报），然后调用 `python -m ai_daily_studio run --episode-json episodes/<今天日期>/episode.json --fps 30 --workers 4 --publish dry-run` 完成全流程渲染与 9 项质检。
```
