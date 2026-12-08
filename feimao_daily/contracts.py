"""Single-Source-of-Truth Data Contracts & Validation."""
from __future__ import annotations

from typing import Any

CATEGORIES = [
    "要闻",
    "智能体",
    "模型发布",
    "开发生态",
    "产品应用",
    "行业动态",
    "前瞻与传闻",
]

VALID_LAYOUTS = {
    "4x2", "4+3", "3x2", "3+2+1", "3+2", "2x2", "2+1", "3x1", "2x1",
    "wide_table", "checklist",
}

VALID_MOODS = {
    "wave_hi", "idle_tea", "talk_nod", "ecstatic_open_source", "excited_hype",
    "happy_thumbs", "happy_dance", "happy_giggle", "magic_wow", "proud_smug",
    "rich_money", "angry_furious", "pout_angry", "sad_sigh", "sad_broke",
    "sad_frown", "shock_gasp", "shy_surprised", "study_book", "coding_work",
    "eat_token", "think_point", "chat_ramble", "sleepy_tired", "outro_bye",
}


def validate_episode(ep: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not isinstance(ep, dict):
        return ["episode must be a dict"]
    if not ep.get("date"):
        errors.append("missing date")
    news = ep.get("news")
    if not isinstance(news, list) or not news:
        errors.append("news must be a non-empty list")
        return errors
    for idx, item in enumerate(news):
        if not item.get("id"):
            errors.append(f"news[{idx}] missing id")
        if not item.get("headline"):
            errors.append(f"news[{idx}] missing headline")
        if item.get("layout") and item["layout"] not in VALID_LAYOUTS:
            errors.append(f"news[{idx}] invalid layout {item['layout']}")
        if item.get("mood") and item["mood"] not in VALID_MOODS:
            errors.append(f"news[{idx}] invalid mood {item['mood']}")
        cues = item.get("cues") or []
        if not cues:
            errors.append(f"news[{idx}] missing cues")
    return errors
