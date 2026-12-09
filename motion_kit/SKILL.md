---
name: aidaily-motion-kit
description: 1:1 猫AI Daily Studio deterministic motion library upgraded with Liquid Glass Intro, analytical spring physics, 11 Bento grid layouts, 9 evidence popup templates, and Claude大小姐 animated mascot rig.
---

# AI Daily Studio 可复用动效库 (`motion_kit`)

任何 AI 只需要输出一份符合 `episode.schema.json` 的 JSON，即可通过 `window.AIDailyDeck.init(episode)` + `window.AIDailyDeck.seek(ms)` 渲染出 **1920×1080 60fps/30fps 确定性成片**。

## 核心组件清单

1. **Liquid Glass 液态玻璃速览开场 (`components/liquid-glass-intro.js`)**：
   - 使用 Canvas2D 流体焦散光斑 + `backdrop-filter: blur(26px) saturate(165%)` + 1px 高光描边 + 极简香槟光点 Hermite 轨迹与同心玻璃水波，彻底替代花哨的彩色鼠标箭头。
2. **全 11 种 Bento 网格布局 (`components/bento-grid.js`)**：
   - `4x2`, `4+3`, `3x2`, `3+2+1`, `3+2`, `2x2`, `2+1`, `3x1`, `2x1`, `wide_table`, `checklist`。
   - 支持随口播 `cardIndex` 实时点亮当前卡片边框并微幅抬升。
3. **全 9 种证据弹窗卡 (`components/evidence-popup.js`)**：
   - `x_tweet`, `web_article`, `official_docs`, `github_pr`, `dark_cli_log`, `benchmark_chart`, `markdown_table`, `diagram_compare`, `device_promo`。
   - 支持同容器内 `focus` 缩放平移 + 黄色荧光笔扫亮，以及同条目下多张弹窗顺序切换。
4. **Claude大小姐动态伴播库 (`../mascot_kit/kelaode-rig.js`)**：
   - 9 种播报情绪（`idle_tea` / `talk_nod` / `happy_thumbs` / `study_book` / `proud_smug` / `pout_angry` / `shock_gasp` / `think_point` / `outro_bye`）+ 7 种节日限定（春节/元旦/情人节/中秋/1024/万圣节/圣诞节）。
   - 弹窗时自动避让缩小，片尾自动滑向中右谢幕挥手。
5. **免版权伴奏与音效库 (`../audio_kit/`)**：
   - 110 BPM D 大调晨间 Lo-Fi Rhodes 循环 + 8 个节点音效 WAV。
