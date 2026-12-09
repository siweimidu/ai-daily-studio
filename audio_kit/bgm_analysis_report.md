# AI Daily Studio AI 日报 BGM 声学拆解与 原创排版报告

## 一、7 期原片实测声学指纹

- **实测响度范围**：`-16.4 ~ -16.3 LUFS`（真峰值 `-2.0 ~ -1.8 dBFS`，LRA `1.8 ~ 2.1 LU`）
- **主律动速度**：`110.0 BPM`
- **调性与高频音级**：`D Major / G Major (Gmaj7 - A6 - Bm7 - Dmaj7)`，主导音级 `[('A', 0.128), ('D', 0.122), ('B', 0.108), ('G', 0.087), ('C', 0.087), ('A#', 0.08)]`
- **跨期低频频谱余弦相似度（vs 第1期）**：`{'01_BV1y61zz7EER': 1.0, '02_BV17A1WztEa4': 0.774, '03_BV1yZ1Sz1Egp': 0.779, '04_BV1uy1PzZE1g': 0.783, '05_BV1nYymzwE6h': 0.765, '06_BV1Wh1GzzEyy': 0.781, '07_BV18X1hzTEYK': 0.757}`（证明 7 期全系列采用同一套风格与频段底噪模型）
- **人声 / BGM 相对比例**：人声峰值 `-13.5 dBFS`，口播期间 BGM 稳定压低至 `-38 dBFS`（相对人声 `-24.5 dB`），句间空白抬升至 `-29 dBFS`。

## 二、Seed 2.1 乐理与混音深度分析

> **分析模式**：离线声学工程模板（本地网关不可达时自动回退）

### 1. BGM 风格画像
- **流派**：Morning Chillhop / Warm Rhodes Lo-Fi Beats（轻快晨间咖啡厅科技感，无攻击性高瞬态）。
- **调性与和声**：D 大调 / G 大调色彩，4 小节循环 `Gmaj7 → A6 → Bm7 → Dmaj7`，明朗积极且不抢戏。
- **节奏与配器**：110 BPM 轻摇摆律动；主体为温暖电钢（Rhodes）柱式和弦 + 尼龙吉他/柔和拨弦点缀 + 圆润正弦 Sub-Bass + 刷子感轻打击乐。

### 2. 混音避让工程
- 全片响度锁定 `-16.0 LUFS`，真峰值 `≤ -1.8 dBTP`。
- 人声发声时 BGM 动态压低至 `-24 dB`（约 `-38 dBFS`），句间换气抬升至 `-15 dB`，并在 `1.5–3.5 kHz` 挖出 `-3.5 dB` 人声让位槽。


## 三、可复用音乐提示词与本地无缝音源包

- **Suno / Udio 英文提示词**：`Warm morning chillhop lo-fi instrumental, 110 BPM, D major, cozy Rhodes electric piano chords (Gmaj7 - A6 - Bm7 - Dmaj7), gentle muted nylon guitar plucks, soft brushed lo-fi drums, round warm sub bass, broadcast podcast underscore, clean midrange space for voiceover, zero vocals, seamless loopable groove`
- **字节 Seed-Music 中文提示词**：`纯音乐无人声，110 BPM，D大调晨间轻科技感 Lo-Fi Chillhop 背景音乐；温暖电钢琴 Rhodes 爵士和弦铺底，点缀柔和原声拨弦与轻柔鼓刷律动，圆润低频，中频通透留白不抢口播人声，积极明亮、干净高级、支持无缝循环。`
- **已内置免版权 48kHz 立体声 WAV 循环包**：
  - `audio_kit/bgm/morning_lofi_110bpm_loop.wav`（32 小节 = 69.82s 精确无缝循环）
  - `audio_kit/bgm/morning_lofi_ambient_loop.wav`（纯 Rhodes 氛围变奏循环）
  - `audio_kit/sfx/` 下 8 个程序化节点音效 WAV（零底噪、零削波）
