"""Anti-AI-Flavor Linter & Dual-Track Spoken-Text Normalizer."""
from __future__ import annotations

import re
from typing import Any

BANNED_AI_WORDS = [
    "首先", "其次", "此外", "值得一提的是", "毫无疑问", "不得不说",
    "总而言之", "综上所述", "让我们拭目以待", "杀疯", "颠覆了",
    "开启了新纪元", "重磅来袭", "史诗级", "遥遥领先", "震惊全网",
]

DIGIT_MAP = str.maketrans("0123456789", "零一二三四五六七八九")


def normalize_spoken_text(text: str) -> str:
    """Convert percentages, decimals, versions, and common symbols into natural Mandarin TTS speech."""
    s = str(text or "").strip()
    # Percentages: 71.8% -> 百分之七十一点八 / 71.8
    s = re.sub(r"(\d+(?:\.\d+)?)\s*%", lambda m: f"百分之{m.group(1)}", s)
    # Multipliers: 3.7x / 4x -> 3.7倍
    s = re.sub(r"(\d+(?:\.\d+)?)\s*[xX×]\b", lambda m: f"{m.group(1)}倍", s)
    # Version dots like v2.35 -> v 2点35
    s = re.sub(r"\bv(\d+)\.(\d+)(?:\.(\d+))?", lambda m: "v " + "点".join(g for g in m.groups() if g), s)
    # Remove stray exclamation marks for calm news cadence
    s = s.replace("！", "，").replace("!", "，").strip("， ")
    return re.sub(r"\s+", " ", s)


def lint_episode(ep: dict[str, Any]) -> dict[str, Any]:
    issues: list[str] = []
    warnings: list[str] = []

    for idx, item in enumerate(ep.get("news") or [], 1):
        cues = item.get("cues") or []
        full_narration = " ".join(str(c.get("text") or "") for c in cues)
        for bad in BANNED_AI_WORDS:
            if bad in full_narration:
                issues.append(f"条{idx} 含禁词「{bad}」")
        if "！" in full_narration or "!" in full_narration:
            issues.append(f"条{idx} 含感叹号（播报稿禁用感叹号）")
        for c_idx, c in enumerate(cues, 1):
            t = str(c.get("text") or "").strip()
            if len(t) > 48:
                warnings.append(f"条{idx}-句{c_idx} 偏长({len(t)}字)，建议拆句")
            if not c.get("spokenText"):
                c["spokenText"] = normalize_spoken_text(t)

    return {
        "ok": len(issues) == 0,
        "issues": issues,
        "warnings": warnings,
    }
