---
name: cover-studio
description: 为 AI 日报 / AI 快讯生成可直接发布的视频封面与图文封面。内置「灵感港·报纸头版」「橘鸦·极简圆阵」与「报纸风双图标（duo）」三套主版式，支持 16:9、16:10、4:3、1:1、3:4、6:7、9:16 七种画幅；内置手绘日期票据、AI日报报头、可调数量的品牌图标圆阵、10 张信息底纹背景、1450+ 品牌图标与自动排版脚本。当用户要做封面、封面图、缩略图、头图、日报封面、B站/小红书/抖音/视频号封面，或要把一条 AI 资讯标题变成一张成品封面时使用。
---

# cover-studio

一条标题生成一张封面。三套主版式、7 种画幅、10 张信息底纹背景、完整品牌图标库。

## 一条命令出图

```bash
node scripts/render.mjs --data content/review-20.json --out out/review
```

输出 `out/review/<id>.png`。`--scale 1.5` 控制像素倍率（默认 1.5）。

## 画幅

每条数据用 `"ratio"` 指定：

| ratio | 比例 | 母版 | 1.5x 输出 |
|---|---|---|---|
| `169` | 16:9 | 1920×1080 | 2880×1620 |
| `1610` | 16:10 | 1920×1200 | 2880×1800 |
| `43` | 4:3 | 1440×1080 | 2160×1620 |
| `11` | 1:1 | 1080×1080 | 1620×1620 |
| `34` | 3:4 | 1080×1440 | 1620×2160 |
| `67` | 6:7 | 1080×1260 | 1620×1890 |
| `916` | 9:16 | 1080×1920 | 1620×2880 |

不传 `ratio` 时默认 16:9。

## 风格别名（用户口头说法）

- **简洁风** → 使用 `swiss` 版式（后 10 张：大字品牌名 + 右侧大圆阵）。
- **报纸风** → 使用 `press` 版式（前 10 张：日期票据 + 报头 + 左侧大图标 + 右侧超大标题）。
- **报纸风默认背景**：用户没有指定背景时，默认用 `17-skeuomorphism`（拟物化）。
- **双图标 / 双图** → 使用 `duo` 版式（报纸风双图标：居中报头 + 上下两组「品牌图标 + 黄字黑边大标题」，默认背景 `17-skeuomorphism`）。
- 命令行对应：`--style 简洁风` / `--style 报纸风` / `--style 双图标`。

## 主版式（三选一）

| layout | 视觉来源 | 骨架 |
|---|---|---|
| `press` | 灵感港·报纸头版 | 满幅信息底纹 + 纸边、左上橙色票据日期 +「AI日报｜第X期」报头、左侧巨型品牌图标、右侧超大两行黄底黑描边标题；**无图标圆阵、无页脚** |
| `swiss` | 橘鸦·极简圆阵 | 信息底纹上覆主题色渐变（左下主题色 → 中间白 → 右上主题色）、橙色票据日期 + 同一报头、左侧黑色品牌名 + 品牌色产品名 + 高亮条、右侧 3×3 大圆阵 |
| `duo` | 报纸风双图标 | 满幅信息底纹、左上橙色票据日期 + 居中「AI日报｜第X期」报头、上下等分两组，每组「左侧大品牌图标 + 右侧黄字黑描边大标题」；**无圆阵** |

**硬性约束（两套都适用）**

1. `press`：保留左上橙色票据日期 +「AI日报 | 第X期」报头 + 单个巨型图标 + 2–3 行超大标题；**不得出现图标圆阵和页脚**。
2. `swiss`：必须出现橙色票据日期 +「AI日报 | 第X期」报头 + 右侧 1–9 枚品牌图标圆阵（数量由 `icons` 决定）。
3. 报头不得被标题或图标遮挡；报头必须完整可读。
4. `swiss` 圆阵按 1–9 枚的固定对称结构排布，第一枚为主图标；圆环描边颜色取对应图标的品牌色（DeepSeek 蓝、Gemini 蓝、GPT 黑、Claude 棕等），无映射时回退品牌蓝 `#1f6bff`。
5. `press` 标题最多 3 行（长英文品牌名可拆成两行 + 中文动作一行）、每行建议 ≤8 个汉字；**如果 2 行排下来字号被压到 130px 以下，必须把最长的一行拆成 3 行，保证字清晰大方**；`swiss` 品牌名与产品名各 1 行。
6. 所有封面只能写「AI日报」，禁止出现「AI早报」「AI快讯」字样。

## 第三版式 · 报纸风双图标（duo）

一套封面 = 居中报头「AI日报 | 第X期」+ 左上橙色日期票据 + 上下等分两组，每组「左侧品牌图标 + 右侧黄字黑描边大标题」，满版、默认不加衬底。

- 上组 `a`、下组 `b`，位置固定（a 在上、b 在下）**不许调换**；每组一枚品牌图标。
- 每组标题 2–3 行（`lines` 数组；单句会自动折成两行；超过 3 行截断）。**两组统一字号**，装不下就改断行，绝不挤压字形。
- 黄字 `#ffc21a` + 黑描边，描边默认 front 0.16 / halo 0.10 倍字号（`tune` 可调）；图标尽量大。
- **16:9 建议每组 2 行**（3 行会顶到报头）；**4:3 可每组 3 行**（字更大）。

```json
{
  "id": "duo-40",
  "layout": "duo",
  "ratio": "both",
  "bg": "17-skeuomorphism",
  "issue": "40",
  "tune": { "headFrac": 0.235, "iconH": 0.34, "iconMaxW": 0.24, "strokeFront": 0.16, "strokeHalo": 0.10, "gapK": 1.55 },
  "a": { "icon": "Google/Google DeepMind/symbol-color", "lines": ["上组第一行", "上组第二行"] },
  "b": { "icon": "Google/Gemini/symbol-color", "lines": ["下组第一行", "下组第二行"] }
}
```

- `ratio:"both"` 一次出 16:9 + 4:3 两张；也可写 `"169"` 或 `"43"`。
- `tune.iconH`（图标高度占画布比例，默认 0.40，越大图标越大、字相应变小）、`iconMaxW`、`gapK`（行距）、`strokeFront`/`strokeHalo`（描边粗细）、`maxSize`（字号上限，防止短文本被放大到顶爆出界）、`headFrac`（报头占高，越小标题区越靠上、需配合把报头压小避免贴报头）。
- 图标路径 `assets/icons/<厂商>/<产品>/symbol-color`，如 `Google/Google DeepMind/symbol-color`、`Google/Gemini/symbol-color`、`DeepSeek/DeepSeek/symbol-color`。
- **顶部为「报纸头版」式**：左侧大日期票（日期字号≈报头级、带橙色边框与内细线、逆时针 -3.5°）、右侧超大「AI日报｜第X期」铺满整条；日期票与报头的**几何中心自动对齐同一水平线**（仅 duo 生效，press/swiss 不受影响）。
- 16:9 每组建议 2 行、4:3 可 3 行；`headFrac≈0.235` 让正文在超大报头之下留出间距；`maxSize` 可限制字号上限防短文案顶爆。

## 数据格式

```json
{
  "id": "press-06-openai",
  "layout": "press",
  "ratio": "169",
  "bg": "06-artnouveau",
  "bgImage": "D:\\\\素材\\\\my-bg.png",
  "titleLines": ["OpenAI 发布", "GPT-6.1 Terra"],
  "icon": "OpenAI/OpenAI/symbol-color",
  "heroIcon": "OpenAI/OpenAI/symbol-color",
  "brand": "OpenAI",
  "product": "GPT-6.1 Terra",
  "tone": "#10a37f",
  "kicker": "AI 日报 · 新模型进入新阶段",
  "foot": "AI 日报 · 2026-10-27 · 来源已核对"
}
```

- `icon` 用于圆阵第一枚；`heroIcon` 只影响 `press` 的大图标（可省略）。
- `icons` 是附加图标数组，长度 + 1 决定圆阵数量（1–9）；不传则默认 9 个。
- `iconImage` 是用户提供的单枚图标文件路径，优先级最高，必须按用户图标执行；`icons` 里也可以直接写图片路径。
- `brand` / `product` / `tone` / `kicker` 只用于 `swiss`。
- `titleLines` 只用于 `press`，不要给 `swiss` 使用。
- `bgImage` 是用户自定义背景（绝对路径或相对路径），存在时覆盖 `bg`。
- **日期默认取运行当天**（Asia/Shanghai）；**期号默认以 2026-10-01 为第 1 期，每过一天 +1**。用户明确给出 `date` / `issue` 时才使用指定值。

## 背景 id

`06-artnouveau` `09-memphis` `14-neumorphism` `16-flat` `17-skeuomorphism`
`18-material` `25-nordic` `26-editorial` `28-mono` `29-grid`

全部为信息底纹。对应关系与气质见 [references/styles.md](references/styles.md)。

用户上传图片并指定为背景时，数据里写 `bgImage`（绝对或相对路径），会直接替换 `bg` 的底图。

## 版式与内容规范

- 像素级版式、字号阶梯、安全区：[references/layouts.md](references/layouts.md)
- 标题断行、品牌图标挑选、日期/期号规则：[references/content.md](references/content.md)
- 两套参考文件夹的视觉分析：[references/source-analysis.md](references/source-analysis.md)

## 图标库与圆阵排布

`assets/icons/` 收录 114 个厂商、1450+ 张 PNG，按 `厂商/产品/变体.png` 组织。封面优先用 `symbol-color`，圆阵内避免使用白色透明图标。完整索引见 `assets/icons/manifest.json`。

另有 `assets/icons/devicons/`：1966 个品牌 SVG × 3 套变体（`color` 品牌原色 / `mono` 纯黑 / `white` 白底），共 5898 张，来源 vorillaz/devicons（MIT）。适合 PN​G 库里没有的开发者向品牌（react、docker、github、openai、claude、gemini…），矢量放到多大都不糊。三种写法：

```json
{ "icon": "devicons:openai" }         // color/，品牌原色
{ "icon": "devicons-mono:openai" }    // mono/，纯黑
{ "icon": "devicons-white:docker" }   // white/，白底深色照片上压得住
```

文件名即 slug（不带 `.svg`），同品牌的纯图标版带 `-icon` 后缀（`openai` 带字标、`openai-icon` 只有图形）。也支持直接写 `devicons/color/react.svg`。检索：`grep -i '"name": "keyword' assets/icons/devicons/manifest.json`。

圆阵数量由 `icons` 数组决定，排布必须规则、等距、尽量对称：

| 数量 | 排布 |
|---|---|
| 1 | 中心 1 枚 |
| 2 | 1×2 横排 |
| 3 | 等边三角形，三枚圆心到中心点距离完全相等 |
| 4 | 2×2 方阵 |
| 5 | 2–1–2（两行各 2，中间 1） |
| 6 | 2列×3行 |
| 7 | 3–1–3 |
| 8 | 3–2–3 |
| 9 | 3×3 方阵 |

- 同行/同列的圆间距必须相等，整体尽量保持左右、上下对称。
- **智谱默认图标**：`智谱 AI/智谱 AI/symbol-color`。
- **千问默认图标**：`阿里通义/Qwen/symbol-color`。
- **用户提供图标时，必须使用用户提供的文件**（`iconImage` 或 `icons` 中的路径），不得替换成内置图标。

## 质量门禁

出图后必须检查：

1. 报头是否完整、未被日期框/标题/圆阵遮挡。
2. `swiss` 圆阵数量是否正确、是否对称等距、无重复、无裁切。
3. `press` 标题是否 2–3 行内、黄字黑描边、不压图标。
4. `swiss` 品牌名与产品名是否在对应画幅的安全区内、底部高亮条不越界。
5. 输出尺寸是否与 `ratio` 对应的母版比例一致。

## 环境

- Node 18+，本机 Chrome 或 Edge。
- `puppeteer-core`：复用 hyperframes 依赖；没有则 `npm i -g hyperframes` 或 `npm i puppeteer-core`。
- 字体已内嵌：MiSans Heavy / Bold / Medium、Inkfree。

## 目录

```
cover-studio/
├── template.html          版式模板（CSS + 渲染函数）
├── scripts/render.mjs     JSON → PNG 批处理
├── scripts/chrome.mjs     Chrome 定位与启动
├── content/               各画幅审核数据（review-*.json）
├── assets/backgrounds/    10 张信息底纹原图
├── assets/icons/          1450+ 品牌 PNG + manifest.json
├── assets/icons/devicons/ 1966 品牌 SVG × color/mono/white
├── assets/fonts/          MiSans / Inkfree
└── references/            styles / layouts / content / source-analysis
```
