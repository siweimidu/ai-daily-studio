# 内容规范

## 标题

- `press`：拆成 2–3 行；第一/二行放主体（品牌/模型，长英文品牌名可拆开），最后一行放动作/版本。
- **2 行字号 <130px 时自动拆成 3 行**，拆最长的那一行；3 行状态下字号仍要尽量大、清晰，不能为了塞下而缩成小字。
- 每行中文 ≤8 字；含英文型号时按视觉宽度判断，最长 1160px。
- 不出现「震惊」「炸裂」「速看」等口水词；不出现书名号。
- 品牌名与型号大小写按官方写法：`GPT-6.1 Terra`、`GLM5.3`、`M3.1 Flash`、`V4.1 Flash`。

## 品牌与图标

- `icon` 使用 `assets/icons/<厂商>/<产品>/symbol-color.png` 的相对路径（不带 `.png`）。
- `press` 的大图标优先用辨识度最高的符号；圆形/方形 appicon 仅在裸符号在底纹上不够醒目时使用（如 Kimi、Qoder）。
- 圆阵第一枚必须是 `icon`；后续 8 枚从 `PUB` 池补足：
  `OpenAI, Anthropic/Claude, Google/Gemini, DeepSeek, Kimi, Qwen, MiniMax, 智谱 AI, xAI/Grok, Meta AI, Mistral, Perplexity, Seedance, Google DeepMind, ChatGPT`。
- 同一张封面内不得出现重复图标；缺图标时用同厂商近似产品，不得留空。
- **智谱默认图标**：`智谱 AI/智谱 AI/symbol-color`（蓝色点阵）；不要默认用 `智谱 AI/ChatGLM` 的大象图标。
- **千问默认图标**：`阿里通义/Qwen/symbol-color`（蓝色三块）；不要默认用紫色 appicon。
- **用户提供图标**：`iconImage`（主图标）或 `icons` 中的文件路径优先，必须原样使用用户图标。

## 日期 / 期号

- **默认日期 = 运行当天**（`Asia/Shanghai`）；用户明确指定日期时才用指定值。
- **期号公式**：`2026-10-01` 记为第 1 期，往后每过一天 +1：
  `issue = floor((date - 2026-10-01) / 1 天) + 1`。
- 例：`2026-11-01` = 第 32 期；`2026-10-20` = 第 20 期。
- 用户明确指定期号时优先使用指定期号；否则由日期自动计算。
- `header` 默认 `AI日报 | 第X期`，日期框显示 `YYYY` + `MM-DD` 两行。

## 自定义背景

- 内置背景用 `bg: "06-artnouveau"` 等 10 个 id。
- 用户上传图片并要求作为背景时，在数据里写 `bgImage: "D:\\\\素材\\\\my-bg.png"`（或相对路径）；`bgImage` 优先级高于 `bg`，会直接替换底图。
- 支持 `png` / `jpg` / `jpeg` / `webp`；文件不存在时回退到 `bg`。

## 语气

- `kicker`：14–22 字，写「发生了什么 + 意义」，不加感叹号。
- `foot`：`AI 日报 · YYYY-MM-DD · 来源已核对`。
- 标题只陈述事实与影响，不预测股价、不写未经证实的传闻。
