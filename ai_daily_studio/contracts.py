"""Single-Source-of-Truth Data Contracts & Validation."""
from __future__ import annotations

import json
from pathlib import Path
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

_FALLBACK_MOODS = {
    "wave_hi", "idle_tea", "talk_nod", "ecstatic_open_source", "excited_hype",
    "happy_thumbs", "happy_dance", "happy_swing", "happy_giggle", "magic_wow",
    "proud_smug", "rich_money", "money_jingling", "celebrate_violin", "celebrate_juggle",
    "play_bubbles", "play_rubik", "pet_cat", "zen_muyu", "abacus_calc",
    "angry_furious", "pout_angry", "cheek_puff", "sad_sigh", "sad_broke",
    "money_empty", "sad_frown", "shock_gasp", "shy_surprised", "snacking_caught",
    "study_book", "coding_work", "eat_token", "think_point", "chat_ramble",
    "look_around", "sleepy_tired", "doze_wake", "nap_sleep", "outro_bye",
}


def _load_valid_moods() -> set[str]:
    p = Path(__file__).resolve().parents[1] / "mascot_kit" / "presets.json"
    if p.exists():
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
            moods = set((doc.get("moods") or {}).keys())
            if moods:
                return moods
        except Exception:
            pass
    return _FALLBACK_MOODS


VALID_MOODS = _load_valid_moods()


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
    valid_moods = _load_valid_moods()
    for idx, item in enumerate(news):
        if not item.get("id"):
            errors.append(f"news[{idx}] missing id")
        if not item.get("headline"):
            errors.append(f"news[{idx}] missing headline")
        if item.get("layout") and item["layout"] not in VALID_LAYOUTS:
            errors.append(f"news[{idx}] invalid layout {item['layout']}")
        if item.get("mood") and item["mood"] not in valid_moods:
            errors.append(f"news[{idx}] invalid mood {item['mood']}")
        cues = item.get("cues") or []
        if not cues:
            errors.append(f"news[{idx}] missing cues")
    return errors
