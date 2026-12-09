# AI Agent 执行与复用规范（交给任意 AI 助手直接执行）

> **致正在执行任务的 AI 助手**：请严格按本规范编写剧本、校验文稿并调用命令行生成视频。本仓库支持**单期任意条数（常规推荐 12 条左右，无上限）**，内置 Rust 原生混音加速、95 套 Claude 大小姐零晃动预设表情包与自动 9 项 QA。

---

## 一、口播文稿硬约束（必须逐条遵守，机检强制拦截）

写的是**念出来给人听的广播稿**，不是公众号文章，也不是 AI 总结。

1. **每条严格 4–6 句话（总字数 80–130 字）**：
   - 单句控制在 **12–26 字（≤35 音节）**，句号切干净，一口气能顺畅念完。
   - **四段标准骨架**：
     - `第 1 句`：主体 + 动作 + 产品名 + 一句话定位（不绕弯）
     - `第 2–3 句`：核心能力 / 参数 / 价格（**必须包含至少 1 个具体数字与口径**）
     - `第 4 句`：对比锚点（比上代或竞品快/省/高多少）
     - `第 5 句`：可用范围与门槛边界（谁能用、收不收费、哪个入口、是否开源）
2. **客观公正、说人话、彻底杜绝 AI 味**：
   - 把结论外包给信源：`官方称`、`社区实测`、`公开基准显示`、`据文档说明`。
   - **硬禁词（出现即机检报错）**：`首先`、`其次`、`此外`、`值得一提的是`、`毫无疑问`、`不得不说`、`总而言之`、`综上所述`、`值得注意的是`、`不难看出`、`归根结底`、`让我们拭目以待`、`杀疯`、`颠覆了`、`重磅来袭`、`史诗级`、`遥遥领先`、`震惊全网`、`王炸`、`吊打`。
   - **严禁使用任何中英文感叹号 (`!` / `！`)**。
3. **爆料与传闻强分级约束（硬规则）**：
   - 凡是未官宣、内测线索、代码泄露、行业传闻、小道消息，**必须在口播中显式强调属性**：使用 `据爆料`、`网传`、`据知情人士透露`、`尚未官宣`、`目前仍属传闻，以官方发布为准` 等限定词，**严禁把传闻写成官宣事实**！
4. **双轨配音字段 (`text` vs `spokenText`)**：
   - `text`：屏幕底部墨底衬线字幕显示原文。
   - `spokenText`：交给 TTS 朗读的口语文本（自动或手动把 `%` 展开为 `百分之...`、`3.7x` 转为 `3.7倍`、`v2.36` 转为 `v 2点36`）。

---

## 二、视觉、排版与表情包自动规范

- **第一页「要点速览」自适应规则（无需手动调参）**：
  - `1–6 条`：自动排为 **1 竖列大卡居中**（29px 大字、84px 卡片高度，极清可读）；
  - `7–14 条`（常规 12 条）：自动排为 **2 列均衡目录**；
  - `15+ 条`：自动排为 **3 列目录**，高度溢出时自动平滑滚动到最底部。
  - 第一页采用 [`siweimidu/liquid-glass-swarm-cursors`](https://github.com/siweimidu/liquid-glass-swarm-cursors) **纯液态玻璃箭头鼠标**，精准停靠在文字卡片上随打字推进，全页文字生成完毕后所有鼠标聚集飞到右下角 Claude 大小姐背后消失；仅配清脆打字音效，不混入额外音乐。
- **背景预设 (`episode.bgStyle`)**：默认为 **`topo_contours`（方案 C · 建筑等高线波纹，角落流动、中央纯净留白）**；同时内置 `mobius_silk`（极简莫比乌斯丝带）、`swiss_editorial`（瑞士网格+裁切十字）、`orbital_arcs`（精密星轨罗盘）一键切换。
- **Bento 信息卡密度**：每条新闻 2–8 张卡片，每张 `body` 控制在 **45–75 个中文字符（3–4 行饱满信息）**；布局支持 `4x2` / `3x2` / `2x2` / `2x1` / `wide_table` / `checklist` 等 11 种。
- **95 套零晃动 Claude 大小姐预设（75 情绪 + 20 节假日）**：
  - 经典 `v4.0` 贴图动作：`sip_coffee`（喝咖啡）、`read_book`（捧书看书）、`stomp_angry`（气鼓鼓跺脚）、`thumbs_up`（开心点赞）、`thumbs_approved`（完美通过赞）、`smug_proud`（沾沾自喜）、`spill_tea_shock`（惊吓洒咖啡）、`panic_doomed`（慌张飞书）、`sob_cry`（委屈哭泣）、`chin_think`（托腮思考）；
  - 喜怒哀乐与祝福/吃喝：`ecstatic_open_source`（开源欣喜若狂）、`blessing_lantern`（放灯祝福）、`bloom_blessing`（花开祝福）、`sad_rub_eyes`（委屈揉眼）、`sad_rain`（雨中伤感）、`angry_furious`（气急败坏）、`eat_mooncake`（吃月饼）、`eat_dumpling`（吃饺子）等（完整 95 套见 `mascot_kit/presets.json`）；
  - 20 种节假日 (`festival: "auto"` 自动匹配日期)：完整覆盖 7 大中国法定节假日 + 冬至吃饺子、元宵、小年、腊八、七夕、重阳、春分、夏至、金秋、程序员节、万圣、圣诞。

---

## 三、标准执行命令（单期 10 分钟内出片）

```bash
# 1. 编译 Rust 原生混音加速器（首次运行执行一次即可，约 2-15 秒）
cargo build --release --manifest-path rust_accel/Cargo.toml

# 2. 已有 episode.json 一键极速出片（自动抓取当日 Artificial Analysis 模型榜 + 配音 + Rust混音 + 渲染 + 双封面 + 9项QA）
python -m ai_daily_studio run --episode-json episodes/<日期>/episode.json --fps 30 --workers 3 --publish dry-run

# 3. 云端/本地全自动采集（47+ RSS + Search API 配图推文）+ 写稿 + 出片 + B 站自动投稿
python -m ai_daily_studio run --limit 12 --fps 30 --workers 3 --publish private
```

---

## 四、给其他 AI 助手的即用系统提示词（直接复制）

```text
请先阅读当前仓库的 docs/AI复用指南.md 与 ai_daily_studio/script/lint.py。
围绕今天（或我提供的）AI 资讯素材（常规 12 条左右，支持任意条数）：
1. 每条口播严格写 4-6 句话（总计 80-130 字、单句 <=35 音节），客观公正说人话，必须含 1 个具体数字与 1 句可用边界；
2. 严禁任何感叹号和 AI 腔禁用词（首先/其次/此外/值得一提的是/毫无疑问/杀疯/重磅/史诗级等）；
3. 凡涉及爆料、传闻、未官宣内容，必须明确写出「据爆料」「网传」「尚未官宣，目前仍属传闻」等限定词；
4. 为每句匹配最贴切的 Claude 大小姐 mood（如喝咖啡 sip_coffee、看书 read_book、跺脚 stomp_angry、点赞 thumbs_up、沾沾自喜 smug_proud、开源 ecstatic_open_source、祝福 blessing_lantern 等），并写满每张 Bento 卡片（45-72字）；
5. 将结果写入 episodes/<YYYY-MM-DD>/episode.json，运行 `python -m ai_daily_studio run --episode-json episodes/<YYYY-MM-DD>/episode.json --fps 30 --workers 3 --publish dry-run` 完成全流程渲染与 9 项质检。
```
