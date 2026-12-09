"""Anti-AI-Flavor Linter, Rumor Attribution Gate & Dual-Track Spoken-Text Normalizer.

Enforces editorial broadcast script rules:
  - Per-item ideal length: 4-6 concise spoken sentences (80-130 chars, <=35 syllables/sentence)
  - Strict anti-AI-cliché & anti-clickbait blacklist + zero exclamation marks
  - Mandatory rumor/leak attribution: unconfirmed rumors/leaks MUST include explicit qualifiers
    ("据爆料" / "网传" / "据知情人士" / "尚未官宣" / "目前仍属传闻" / "以官方发布为准")
  - Advises >=1 concrete metric/number and availability boundary per news item
"""
from __future__ import annotations

import re
from typing import Any

BANNED_AI_WORDS = [
    "首先", "其次", "此外", "值得一提的是", "毫无疑问", "不得不说",
    "总而言之", "综上所述", "让我们拭目以待", "杀疯", "颠覆了",
    "开启了新纪元", "重磅来袭", "史诗级", "遥遥领先", "震惊全网",
    "值得注意的是", "不难看出", "归根结底", "毫无疑问的是", "王炸", "吊打",
]

RUMOR_TRIGGERS = ("爆料", "传闻", "泄露", "流出", "疑似", "未官宣", "内部消息", "偷跑", "小道消息")
RUMOR_QUALIFIERS = ("据爆料", "网传", "据知情人士", "尚未官宣", "目前仍属传闻", "暂未官宣", "以官方发布为准", "尚未证实", "据传")


def _syllable_count(text: str) -> int:
    cn = len(re.findall(r"[\u4e00-\u9fff]", text))
    en_words = len(re.findall(r"[A-Za-z0-9]+", text))
    return cn + en_words * 2


TRAILING_PUNCT_RE = re.compile(r"[。，、；：！？.,;:!?…—～~\-·]+$")


def sanitize_subtitle_text(text: str) -> str:
    """Strip any trailing punctuation from display subtitles (trailing spaces allowed, never punctuation)."""
    s = str(text or "").strip()
    while TRAILING_PUNCT_RE.search(s):
        s = TRAILING_PUNCT_RE.sub("", s).rstrip()
    return s


def normalize_spoken_text(text: str) -> str:
    """Convert percentages, decimals, versions, and common symbols into natural Mandarin TTS speech."""
    s = str(text or "").strip()
    s = re.sub(r"(\d+(?:\.\d+)?)\s*%", lambda m: f"百分之{m.group(1)}", s)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*[xX×]\b", lambda m: f"{m.group(1)}倍", s)
    s = re.sub(r"\bv(\d+)\.(\d+)(?:\.(\d+))?", lambda m: "v " + "点".join(g for g in m.groups() if g), s)
    s = s.replace("！", "，").replace("!", "，").strip("， ")
    return re.sub(r"\s+", " ", s)


def lint_episode(ep: dict[str, Any]) -> dict[str, Any]:
    issues: list[str] = []
    warnings: list[str] = []

    for idx, item in enumerate(ep.get("news") or [], 1):
        cues = item.get("cues") or []
        headline = str(item.get("headline") or "")
        cat = str(item.get("category") or "")
        full_narration = " ".join(str(c.get("text") or "") for c in cues)

        for bad in BANNED_AI_WORDS:
            if bad in full_narration:
                issues.append(f"条{idx} 含禁词「{bad}」")
        if "！" in full_narration or "!" in full_narration:
            issues.append(f"条{idx} 含感叹号（播报稿禁用感叹号）")

        # Rumor / leak attribution hard gate
        is_rumor_topic = ("前瞻" in cat or "传闻" in cat or any(k in (headline + full_narration) for k in RUMOR_TRIGGERS))
        if is_rumor_topic and not any(q in full_narration for q in RUMOR_QUALIFIERS):
            issues.append(f"条{idx} 涉及爆料/传闻但未明确标注限定词（须包含「据爆料/网传/尚未官宣/目前仍属传闻」等）")

        # Sentence count guidance (ideal 4-6 sentences per news item)
        if len(cues) < 4 or len(cues) > 6:
            warnings.append(f"条{idx} 共 {len(cues)} 句（推荐每条 4-6 句，客观精炼说人话）")

        # Concrete metric check
        if not re.search(r"\d", full_narration):
            warnings.append(f"条{idx} 缺少具体数字/参数/价格口径")

        for c_idx, c in enumerate(cues, 1):
            t = str(c.get("text") or "").strip()
            if TRAILING_PUNCT_RE.search(t):
                warnings.append(f"条{idx}-句{c_idx} 结尾含标点符号（渲染字幕时将自动剔除）")
            syl = _syllable_count(t)
            if len(t) > 54:
                issues.append(f"条{idx}-句{c_idx} 字幕超长({len(t)}字 > 54字安全上限)，请拆句避免溢出")
            elif syl > 42 or len(t) > 48:
                warnings.append(f"条{idx}-句{c_idx} 偏长({len(t)}字/{syl}音节)，建议压在 35 音节以内")
            if not c.get("spokenText"):
                c["spokenText"] = normalize_spoken_text(t)

    return {
        "ok": len(issues) == 0,
        "issues": issues,
        "warnings": warnings,
    }
