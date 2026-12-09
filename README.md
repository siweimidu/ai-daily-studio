# Feimao AI Daily Studio (1:1 复刻 + 物理液态玻璃开场 + Claude 大小姐 + 实时 AA 模型榜)

一套 **本地高速渲染 + GitHub Actions 云端全自动运行 + B 站自动四步投稿** 的 AI 日报自动化视频工作流与可复用动效资产库。

> 在 **1:1 像素级还原《猫Feimao》** 内容自适应 Bento 卡片密度（每卡 45–75 字、75–88% 填充率）、100% 实心红橙 `#CD5632` 栏目条 + 4px 底部总进度条、右→左分栏模糊消融翻页、以及宽幅缩放模糊证据弹窗的基础上，完成三项定向升级：
> 1. **第一页「要点速览卡片」**：融合 `DhvanilPatel/swarm-cursors` 多光标协同重构节奏（标尺 + 中线对齐 + 十字选框 + `W × H` 标牌 + `I` 字逐字输入）与 `Kyant0/AndroidLiquidGlass` 物理 SDF 透镜折射（`motion_kit/core/liquid-glass-filter.js` SVG `<feDisplacementMap>` 实时弯曲背景 + 菲涅尔高光），统一高级无色白透液态玻璃风格。
> 2. **右下角伴播人物**：替换为 **零晃动固定锚点动态 Claude 大小姐**（`40` 种喜怒哀乐/开源欣喜若狂/气急败坏/伤心破防/专注编程/狂吃 Token 等精细情绪逐句联动 + `15` 种节日限定装扮——覆盖元旦、春节、清明、劳动、端午、中秋、国庆**全部 7 大中国法定节假日** + 8 个特色节日，含 `200×200` 透明通道精灵表）。
> 3. **最后一页「模型榜智能指数」**：自动通过 Artificial Analysis 官方 API / 实时官网抓取当日 **Intelligence Index Top 10** 排行榜并动画化呈现；内置 17 个搜索 API 自动抓取官方配图、X 推文与网页证据注入弹窗。

---

## 快速目录导航

| 目录 / 文件 | 用途说明 |
| :--- | :--- |
| `motion_kit/` | **1:1 可复用动效库**：独立零依赖 JS/CSS（支持任意前端项目 / `showcase.html` 60fps 实时预览） |
| `mascot_kit/` | **Claude 大小姐动效表情包库**：`200×200` 16 帧乒乓循环透明 PNG 精灵表（40 情绪 + 15 节日含 7 大法定节假日）+ `KelaodeMascotRig` |
| `audio_kit/` | **BGM 与节点音效库**：110 BPM 晨间 Lo-Fi 无缝循环背景音乐 + 8 枚转场/弹窗/点击音效 + Suno/Seed 提示词 |
| `feimao_daily/` | **全自动 8 段式视频流水线**：RSS/搜索采集 → 选图 → 去 AI 味双轨写稿 → 并发配音 → 混音 → 4 路 Chrome CDP + NVENC 极速渲染 → 16:9 & 4:3 双封面 → 9 项 QA → B 站 4 步投稿 |
| `config/` | RSS 源表（47+ 源）、搜索权重与去重配置、声学混音参数 |
| `docs/使用教程.md` | **完整人工使用教程**（动效库单独调用、表情包替换、本地命令行、云端 GitHub Actions 与 Secrets 配置） |
| `docs/AI复用指南.md` | **AI Agent 专属复用规范**（可直接复制给 Claude / Gemini / Codex 的 Prompt 与 `episode.json` Schema） |

---

## 30 秒快速体验

### 1. 直接浏览器预览可复用动效库
用任意本地 HTTP 服务打开项目根目录（如 `npx serve .` 或 `python -m http.server 8000`），访问：
`http://localhost:8000/motion_kit/showcase.html`
支持 60fps 播放/暂停、进度条拖动、40 情绪 / 15 节日实时切换、开场/模型榜跳转。

### 2. 本地命令行运行（Python 3.12 + FFmpeg + Chrome）
```bash
pip install -r requirements.txt

# ① 探测 17 个搜索源连通性
python -m feimao_daily probe-search

# ② 拉取 Artificial Analysis 当日模型智能指数 Top 10
python -m feimao_daily leaderboard --top 10

# ③ 仅从 47+ RSS 与 B 站当日置顶采集候选新闻
python -m feimao_daily collect --limit 12

# ④ 从已有 episode.json 一键生成成片、双封面、9项QA与交付包（含自动拉取 AA 模型榜）
python -m feimao_daily run --episode-json episodes/2026-12-09-demo/episode.json --fps 30 --workers 4 --publish dry-run

# ⑤ 全自动采集 + 写稿 + 配音 + 渲染 + B站投稿（仅自己可见测试）
python -m feimao_daily run --limit 12 --fps 30 --workers 4 --publish private
```

---

## GitHub Actions 云端每日自动执行与投稿

工作流位于 [`.github/workflows/daily-ai-news.yml`](.github/workflows/daily-ai-news.yml)，支持 **每日北京时间 07:00 (`cron: "0 23 * * *"`) 自动运行** 与手动 `workflow_dispatch` 触发：
- 在仓库 **Settings → Secrets and variables → Actions** 中按需填入密钥（见 [`docs/使用教程.md`](docs/使用教程.md) Secrets 对照表）。
- 支持四步全自动发布 B 站：上传视频 → 上传双封面 (`16:9` 主封面 + `4:3` 兼容校验) → 写入 `00:00` 起始时间轴简介 → 发表并置顶时间轴评论。

---

## 许可与致谢
- 伴播形象基础动作与表情灵感源自开源项目 `kelaode-persona-stickers`（详见 [`mascot_kit/NOTICE.md`](mascot_kit/NOTICE.md)，衍生图遵循对应非商共享协议）。
- 仅将 `secrets/*.example.json` 模板纳入版本控制，请勿将真实 API Key 或 B 站 Cookie 提交到公开仓库。
