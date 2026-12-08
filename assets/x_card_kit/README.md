# 搜索 X 贴文并截图渲染

给一批新闻标题 → 自动搜 X(Twitter) → 选官号/高热度短帖 → 翻成纯中文推文卡片 → 合成 16:9（1920×1080）。

## 一分钟上手

1. 把新闻清单保存成 `items.json`：
   ```json
   [
     {"title": "Qwen4-35B-A3B 双平台正式开源", "keywords": ["Qwen4", "35B-A3B"], "official_handles": ["Alibaba_Qwen"]},
     {"title": "Google 发布 MedGemma 2", "keywords": ["MedGemma"], "official_handles": ["GoogleDeepMind", "GoogleAI"]}
   ]
   ```
2. 运行：
   ```powershell
   .\scripts\run.ps1 -Input .\examples\items.example.json -Out .\output\run1
   ```
3. 打开 `output\run1\`：`cards169\` 是成品，`contact_sheet.png` 是总览，`index.md` 是索引，`run1.zip` 是整包。

## 目录结构

```
搜索 X 贴文并截图渲染/
├── SKILL.md                 # 技能说明（agent 读这个）
├── README.md
├── config/keys.json         # 搜索 API 密钥 + 官号表 + 默认参数
├── scripts/
│   ├── run.py               # 端到端流水线
│   ├── run.ps1              # Windows 启动器（自动找 Python/Node）
│   ├── xpost_search.py      # 多引擎搜索 + 官号时间线
│   ├── xpost_read.py        # 抓帖/短帖判定/评分（fxtwitter→vxtwitter→syndication 多源）
│   ├── xpost_translate.py   # 中文翻译（正文+引用）
│   ├── xpost_render.py      # 渲染 + 16:9 合成 + 索引 + 打包
│   ├── xpost_reader.py      # 内置 x-post-reader CLI 包装（thread/replies/timeline/trending…）
│   ├── x-post-reader/       # 完整内置 x-post-reader（SKILL + xpost.py + MCP server）
│   ├── check_env.py         # 环境自检
│   └── x-post2image/        # 内置渲染器（v2.2.0，无需另装）
├── references/
│   ├── selection-rules.md
│   ├── output-spec.md
│   └── api-endpoints.md
└── examples/items.example.json
```

## 核心规则

- **搜索混合**：宿主 `web_search` / 多引擎 API 为主，**x-post-reader 的 search 只作辅助**（免费索引浅）。
- **日期护栏**：只截当天/最近 N 天（默认 3 天）的帖子，**严禁旧帖**（如往月 11-12）。
- **翻译由 AI 模型直接完成**，不调用任何翻译接口（生成 needs_translation.json → 写 translations.json → `--translations` 重跑）。
- **置信度高**：只截明确对应新闻的帖子。
- **官号优先**：官方认证账号 > 高热度中文帖。
- **不允许长帖**：正文 ≤700 字、图片/视频 ≤2、卡片 ≤1700px。
- **16:9**：全部输出 1920×1080。
- **纯中文**：正文 + 引用都翻译；人名/型号/链接保留原文。

详见 `SKILL.md`。
