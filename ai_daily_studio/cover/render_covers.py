"""Dual 16:9 (2880x1620) & 4:3 (2160x1620) Cover Generator wrapping assets/cover_studio."""
from __future__ import annotations

import os
import re
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

from ..config import ROOT, find_chrome, load_config
from ..util import write_json


def _match_verified_icon(brand: str, icons_root: Path) -> str:
    """Resolve exact `<Vendor>/<Product>/<variant>` path inside assets/cover_studio/assets/icons."""
    if not icons_root.exists():
        return "OpenAI/OpenAI/symbol-color"
    aliases = {
        "openai": "OpenAI/OpenAI",
        "chatgpt": "OpenAI/OpenAI",
        "codex": "OpenAI/OpenAI",
        "anthropic": "Anthropic/Claude",
        "claude": "Anthropic/Claude",
        "google": "Google/Gemini",
        "gemini": "Google/Gemini",
        "deepmind": "Google/DeepMind",
        "deepseek": "DeepSeek/DeepSeek",
        "qwen": "Qwen/Qwen",
        "alibaba": "Qwen/Qwen",
        "grok": "xAI/Grok",
        "xai": "xAI/Grok",
        "nvidia": "NVIDIA/NVIDIA",
        "kimi": "Kimi/Kimi",
        "minimax": "MiniMax/MiniMax",
        "github": "GitHub/GitHub",
        "antigravity": "Google/Gemini",
        "cursor": "Cursor/Cursor",
    }
    def _pick_svg(prod_dir: Path, prefix: str) -> str | None:
        if not prod_dir.exists():
            return None
        for v in ("symbol-color", "icon-color", "color", "wordmark-color", "symbol", "tile-light"):
            for ext in (".svg", ".png", ".webp"):
                if (prod_dir / f"{v}{ext}").exists():
                    return f"{prefix}/{v}"
        files = sorted(list(prod_dir.glob("*.svg")) + list(prod_dir.glob("*.png")))
        if files:
            return f"{prefix}/{files[0].stem}"
        return None

    low = (brand or "").strip().lower()
    cand_prefix = aliases.get(low)
    if cand_prefix:
        picked = _pick_svg(icons_root / cand_prefix, cand_prefix)
        if picked:
            return picked

    # Fallback: scan icons_root/<Vendor>/<Product>/<variant>.svg
    for vendor_dir in icons_root.iterdir():
        if not vendor_dir.is_dir():
            continue
        if low and (low in vendor_dir.name.lower() or vendor_dir.name.lower() in low):
            for prod_dir in vendor_dir.iterdir():
                if prod_dir.is_dir():
                    picked = _pick_svg(prod_dir, f"{vendor_dir.name}/{prod_dir.name}")
                    if picked:
                        return picked
    return "OpenAI/OpenAI/symbol-color"


def _wrap_headline(text: str, max_units: float = 10.5, max_lines: int = 2) -> list[str]:
    """Concise punchy cover headline wrapper preserving ASCII tokens."""
    clean = str(text or "").replace("！", "").replace("!", "").strip()
    tokens = re.findall(r"[A-Za-z0-9\.\-%\+]+|.", clean)
    lines: list[str] = []
    cur = ""
    cur_u = 0.0
    for tok in tokens:
        if tok == " " and not cur:
            continue
        u = len(tok) * (0.56 if tok.isascii() else 1.0)
        if cur and cur_u + u > max_units:
            lines.append(cur.strip())
            cur = "" if tok == " " else tok
            cur_u = 0.0 if tok == " " else u
            if len(lines) >= max_lines:
                break
        else:
            cur += tok
            cur_u += u
    if cur.strip() and len(lines) < max_lines:
        lines.append(cur.strip())
    return lines[:max_lines] if lines else ["AI 日报"]


def generate_covers(ep_dir: Path, episode: dict[str, Any], episode_num: int = 45,
                    root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    cs_dir = r / "assets" / "cover_studio"
    icons_root = cs_dir / "assets" / "icons"
    cover_out = ep_dir / "out" / "covers"
    cover_out.mkdir(parents=True, exist_ok=True)

    news = episode.get("news") or []
    top_a = news[0] if len(news) > 0 else {"brand": "OpenAI", "headline": "AI 日报最新进展"}
    top_b = news[1] if len(news) > 1 else top_a

    date_raw = str(episode.get("date") or "2026-12-09")
    dt = datetime.strptime(date_raw, "%Y-%m-%d")
    date_ticket = f"{dt.month}.{dt.day}"
    icon_a = _match_verified_icon(top_a.get("brand", ""), icons_root)
    icon_b = _match_verified_icon(top_b.get("brand", ""), icons_root)
    theme = str(cfg.get("cover.theme", "17-skeuomorphism"))
    scale = float(cfg.get("cover.scale", 1.5))

    lines_a_16 = top_a.get("coverLines") or _wrap_headline(top_a.get("headline", ""), 10.5, 2)
    lines_b_16 = top_b.get("coverLines") or _wrap_headline(top_b.get("headline", ""), 10.5, 2)
    lines_a_43 = top_a.get("coverLines") or _wrap_headline(top_a.get("headline", ""), 8.5, 3)
    lines_b_43 = top_b.get("coverLines") or _wrap_headline(top_b.get("headline", ""), 8.5, 3)

    items = [
        {
            "id": "cover-16x9",
            "layout": "duo",
            "ratio": "169",
            "bg": theme,
            "date": date_ticket,
            "issue": str(episode_num),
            "tune": {"headFrac": 0.235, "iconH": 0.34, "iconMaxW": 0.24, "leftFrac": 0.006, "gapFrac": 0.006, "rightFrac": 0.018, "gapK": 1.55, "maxSize": 118},
            "a": {"icon": icon_a, "lines": lines_a_16},
            "b": {"icon": icon_b, "lines": lines_b_16},
        },
        {
            "id": "cover-4x3",
            "layout": "duo",
            "ratio": "43",
            "bg": theme,
            "date": date_ticket,
            "issue": str(episode_num),
            "tune": {"headFrac": 0.235, "iconH": 0.38, "iconMaxW": 0.27, "leftFrac": 0.006, "gapFrac": 0.006, "rightFrac": 0.016, "gapK": 1.55, "maxSize": 102},
            "a": {"icon": icon_a, "lines": lines_a_43},
            "b": {"icon": icon_b, "lines": lines_b_43},
        },
    ]
    data_json = cover_out / "cover_spec.json"
    write_json(data_json, items)

    env = dict(os.environ)
    try:
        chrome_bin = find_chrome()
        env["CHROME_PATH"] = chrome_bin
        env["PUPPETEER_EXECUTABLE_PATH"] = chrome_bin
    except FileNotFoundError:
        pass

    render_js = cs_dir / "scripts" / "render.mjs"
    res = subprocess.run(
        ["node", str(render_js.resolve()), "--data", str(data_json.resolve()), "--out", str(cover_out.resolve()), "--scale", str(scale)],
        cwd=str(cs_dir), env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    c16 = cover_out / "cover-16x9.png"
    c43 = cover_out / "cover-4x3.png"
    c43_alt = cover_out / "cover-4x3_43.png"
    if c43_alt.exists():
        c43_alt.replace(c43)
    if not c16.exists() or not c43.exists() or c16.stat().st_size < 10_000 or c43.stat().st_size < 10_000:
        raise RuntimeError(f"Cover render failed (rc={res.returncode}): {res.stdout}\n{res.stderr}")

    sim_path = cover_out / "cover_43_sim.png"
    im43 = Image.open(c43).convert("RGBA")
    w, h = im43.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    grad_h = int(h * 0.22)
    for y in range(h - grad_h, h):
        a = int(175 * ((y - (h - grad_h)) / max(grad_h, 1)))
        draw.line([(0, y), (w, y)], fill=(0, 0, 0, a))
    draw.rounded_rectangle([w - 220, h - 88, w - 28, h - 24], radius=14, fill=(0, 0, 0, 170))
    draw.text((w - 196, h - 70), "05:30 · HD", fill=(255, 255, 255, 235))
    Image.alpha_composite(im43, overlay).convert("RGB").save(sim_path)

    return {
        "ok": True,
        "cover16": str(c16),
        "cover43": str(c43),
        "cover43_sim": str(sim_path),
        "icons": [icon_a, icon_b],
        "size16": list(Image.open(c16).size),
        "size43": list(Image.open(c43).size),
    }
