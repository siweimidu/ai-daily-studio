# 选帖规则（置信度 / 官号 / 热度）

## 优先级（从高到低）

1. **新闻主体官方账号的原始发布**
   - 如 Qwen 官方 `@Alibaba_Qwen`、OpenAI `@OpenAI`、Anthropic `@AnthropicAI`/`@claudeai`、Google `@GoogleDeepMind`、Microsoft `@MicrosoftAI`、Mistral `@MistralAI`、BFL `@bfl_ai`、Ai2 `@allen_ai`。
2. **新闻当事人/作者的原始帖**
   - 如 StepFun 研究员 `@sheriyuo`、Mistral 联创 `@GuillaumeLample`、Lyra 作者 `@luka0x12`。
3. **高热度媒体/资讯账号**
   - 浏览量 ≥10 万或点赞 ≥1 万，且标题正文明确对应新闻。
4. **一般账号**
   - 仅在没有以上来源时使用，并在 `index.md` 备注「非官方/热度低」。

## 打分（`scripts/xpost_read.py`）

| 项 | 分值 |
|---|---|
| 作者在 official_handles | +100 |
| 认证账号 | +20 |
| 浏览量 log10 | 0–30 |
| 点赞 log10 | 0–20 |
| 关键词命中 | 每个 +14，上限 +42 |
| 2 天内发布 | +15（7 天内 +8） |
| 正文 >700 字 | −35 |
| 图片/视频 >2 | −25 |

## 置信度判定

- **高**：官号原帖，正文明确含新闻主体（产品名/公司/事件）。
- **中高**：认证个人（创始人/研究员/记者）原帖。
- **中**：媒体或高热度账号，内容明确。
- **低 / 缺口**：只有沾边内容或找不到 → `found=false`，写明原因，**不造假**。

## 官方账号表

见 `config/keys.json → official_handles`，可按公司扩展。常见：
OpenAI / Anthropic / Google / Alibaba / DeepSeek / MiniMax / StepFun / ByteDance / Tencent / Microsoft / Mistral / BFL / Ai2 / OpenBMB。
