# 输出规格

## 文件

| 路径 | 内容 |
|---|---|
| `cards169/<NN>_<slug>.png` | 1920×1080 成品，直接放进 16:9 视频 |
| `cards_raw/<NN>_<slug>.png` | 原始推文卡片（1200 宽，白底，可再排版） |
| `data/<tweet_id>.json` | 已翻译的渲染输入（fxtwitter JSON） |
| `index.md` | 逐条索引 + 缺口说明 |
| `manifest.json` | 结构化结果 |
| `contact_sheet.png` | 全部卡片缩略总览 |
| `<out>.zip` | 以上全部打包 |

## 画布

- 成品画布：**1920×1080**（16:9）
- 卡片缩放：最大 `1800×1000`，等比居中；白底 `#ffffff` + 8px 阴影 + 16px 圆角
- 原始卡片：默认 1200px 宽（`--width 600 --scale 2`）
- 主题：`light`；布局：`single`；语言：`zh-CN`

## 命名

`<两位序号>_<标题 slug>.png`，例如 `04_qwen4_35b_a3b.png`。

## 中文卡片

- 正文、引用文字：中文（**由 AI 模型翻译**，不用接口）
- 保留：人名、@handle、产品型号（Qwen4-35B-A3B / FLUX 3.1 / GPT-6.2 Astra 等）、URL
- 引用媒体的英文视频/图片：移除（`quote.media = None`）
- 主帖媒体：保留（产品截图/图表），但高度超 1400 时 `--no-media`
- **日期护栏**：只收当天/最近 N 天（config.max_age_days，默认 3）的帖子；旧帖一律不采用。
- **榜单类**：直接用榜单/基准截图（`benchmark_image`）做 1920×1080 卡片，不做推文卡。
- **视频**：必须是带封面预览图的静态图（`video_to_poster` 自动取 thumbnail），不能空白。
