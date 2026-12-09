"""Shared JSON, hashing, date, and HTTP helpers."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

WEEKDAYS_ZH = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]


def read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def write_json(path: Path, data: Any) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


def date_labels(date_str: str) -> dict[str, str]:
    dt = datetime.strptime(date_str, "%Y-%m-%d")
    nxt = dt + timedelta(days=1)
    return {
        "date": date_str,
        "mmdd": dt.strftime("%m-%d"),
        "dateBadge": f"{dt.strftime('%m-%d')} AI资讯",
        "todayLabel": f"{dt.month}月{dt.day}日 {WEEKDAYS_ZH[dt.weekday()]}",
        "tomorrowLabel": f"{nxt.month}月{nxt.day}日 {WEEKDAYS_ZH[nxt.weekday()]}",
    }
