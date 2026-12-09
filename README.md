# AI Daily Studio — 原创 AI 日报自动化视频工坊（Rust 加速 + 液态玻璃游标 + 84 预设伴播）

一套 **原创极速本地渲染（Rust 原生音频混音加速 + 6 路并发 Chrome CDP & NVENC）+ GitHub Actions 云端全自动运行 + B 站自动四步投稿** 的 AI 日报自动化视频生产系统与可复用动效资产库。

> **核心视觉与工程特性**
> 1. **第一页「要点速览」**：顶部报头（`AI 日报 · AI DAILY — YYYY.MM.DD`）+「本期看点」双栏编号条状目录（砖红左竖条 + 真实 `mm:ss` 时间码 + 条目溢出自动平滑滚动到底部），并集成 [`siweimidu/liquid-glass-swarm-cursors`](https://github.com/siweimidu/liquid-glass-swarm-cursors) 液态玻璃多切面游标与光学折射（**仅限第一页、仅配打字音效不加背景音乐**，全片背景音乐仍为视频专属 BGM）。
> 2. **莫比乌斯环虚线背景 + 墨底衬线字幕 + 极简无干扰顶栏**：采用 3D 参数化莫比乌斯环（Möbius strip）虚线背景；移除顶部进度条与右上角水印；字幕采用 `#141413` 墨底横幅 + 左侧 `#E0895F` 砖红竖线 + `Noto Serif SC` 典雅衬线体。
> 3. **右下角零晃动 Claude 大小姐全情绪伴播（95 套预设）**：`75` 种喜怒哀乐/喝咖啡(`sip_coffee`)/捧书看书(`read_book`)/气鼓鼓跺脚(`stomp_angry`)/开心点赞(`thumbs_up`)/沾沾自喜(`smug_proud`)/祝福/悲伤难过/吃月饼/吃饺子等动作逐句联动 + `20` 种节日限定装扮（完整覆盖元旦、春节、清明、劳动、端午、中秋吃月饼、国庆舞狮全部 7 大国家法定节假日 + 冬至吃饺子、元宵、小年、腊八、七夕、重阳、程序员节、万圣、圣诞等）。
> 4. **实时 Artificial Analysis 模型榜 + Rust 原生加速 + 模板预设**：末页自动抓取当日 Artificial Analysis **Intelligence Index Top 10**；内置 `rust_accel/` 零依赖 Rust 原生混音加速器（`daily-accel`）与 `config/presets/` 模板预设，**提供素材 ≤10 分钟出片，云端全自动采集出片 ≤15 分钟**。

---

## 快速目录导航

| 目录 / 文件 | 用途说明 |
| :--- | :--- |
| `rust_accel/` | **Rust 原生加速核心 (`daily-accel`)**：零外部依赖，释放多核与 LLVM `-O3`，毫秒级完成 48kHz 立体声动态避让混音与首屏打字音效合成 |
| `motion_kit/` | **原创可复用动效库**：零构建依赖 JS/CSS（`liquid-glass-optics.js` + 双栏溢出自滚目录 + 莫比乌斯环背景 + 11 种 Bento 网格 + 墨底衬线字幕 + 实时模型榜） |
| `mascot_kit/` | **Claude 大小姐 84 套透明精灵表**：`180×180` 12 帧乒乓无缝循环（64 情绪 + 20 节日）+ `KelaodeMascotRig` |
| `audio_kit/` | **BGM 与节点音效库**：110 BPM 晨间 Lo-Fi 无缝循环背景音乐 + 8 枚打字/转场/弹窗音效 |
| `ai_daily_studio/` | **全自动 8 段式视频流水线**：47+ RSS/Search API 采集 → 选图 → 去 AI 味双轨写稿 → 并发配音 → Rust 混音 → 6 路 Chrome CDP + NVENC 极速渲染 → 双封面 → 9 项 QA → B 站 4 步投稿 |
| `config/presets/` | **开箱即用预设模板**：`preset_daily_standard.json` / `preset_dense_20items.json` / `preset_holiday_special.json` |
| `docs/使用教程.md` | **完整人工使用教程**（动效库调用、84 套表情包、Rust 编译、本地 CLI 与云端 Actions 配置） |
| `docs/AI复用指南.md` | **AI Agent 专属复用规范**（可直接复制给 AI 助手的 Prompt 与 `episode.json` Schema） |

---

## 30 秒快速开始

### 1. 编译 Rust 原生加速器（推荐，约 2-15 秒）
```bash
cargo build --release --manifest-path rust_accel/Cargo.toml
./rust_accel/target/release/daily-accel bench
```

### 2. 浏览器 60fps 实时预览动效库
```bash
python -m http.server 8000
# 访问 http://localhost:8000/motion_kit/showcase.html
```

### 3. 本地极速出片（Python 3.12 + FFmpeg + Chrome）
```bash
pip install -r requirements.txt

# ① 探测 17 个搜索源连通性
python -m ai_daily_studio probe-search

# ② 拉取 Artificial Analysis 当日模型智能指数 Top 10
python -m ai_daily_studio leaderboard --top 10

# ③ 从已有 episode.json 一键极速生成成片、双封面、9 项 QA 与交付包
python -m ai_daily_studio run --episode-json episodes/2026-12-09-demo/episode.json --fps 30 --workers 6 --publish dry-run

# ④ 全自动采集 + 写稿 + 配音 + Rust 混音 + 渲染 + B 站自动投稿（仅自己可见测试）
python -m ai_daily_studio run --limit 12 --fps 30 --workers 6 --publish private
```

---

## GitHub Actions 云端每日自动执行与投稿

工作流位于 [`.github/workflows/daily-ai-news.yml`](.github/workflows/daily-ai-news.yml)，支持 **每日北京时间 07:00 (`cron: "0 23 * * *"`) 自动运行** 与手动 `workflow_dispatch` 触发：
- 自动编译 `rust_accel` 原生加速器，拉取 47+ RSS 与当日热点，15 分钟内完成全自动渲染与 B 站 4 步投稿（视频 + 双封面 + 简介 + 置顶时间轴评论）。
- 仅将 `secrets/*.example.json` 模板纳入版本控制，请勿将真实 API Key 或 Cookie 提交到公开仓库。
