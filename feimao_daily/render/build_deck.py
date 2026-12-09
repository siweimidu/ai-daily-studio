"""Build self-contained standalone `out/index.html` embedding motion_kit, mascot_kit sprites, and episode data."""
from __future__ import annotations

import base64
import json
import urllib.parse
from pathlib import Path
from typing import Any

from ..config import ROOT
from ..util import read_json, write_json


def _b64_data_uri(path: Path, mime: str) -> str:
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def _resolve_local_path(url: str, root: Path) -> Path | None:
    if not url or url.startswith(("http://", "https://", "data:")):
        return None
    if url.startswith("file://"):
        parsed = urllib.parse.urlparse(url)
        raw = urllib.parse.unquote(parsed.path)
        if raw.startswith("/") and len(raw) > 2 and raw[2] == ":":
            raw = raw[1:]
        cand = Path(raw)
        return cand if cand.exists() else None
    p = Path(url)
    if p.exists():
        return p
    rp = root / url
    return rp if rp.exists() else None


def _inline_local_images(ep: dict[str, Any], root: Path | None = None) -> dict[str, Any]:
    """Deep-copy episode and inline any local imageUrl paths as base64 data URIs."""
    r = Path(root or ROOT)
    cloned = json.loads(json.dumps(ep, ensure_ascii=False))

    def _inline_ev(ev: Any) -> None:
        if not isinstance(ev, dict):
            return
        u = str(ev.get("imageUrl") or "")
        fp = _resolve_local_path(u, r)
        if fp is not None:
            mime = "image/png" if fp.suffix.lower() == ".png" else "image/jpeg"
            ev["imageUrl"] = _b64_data_uri(fp, mime)

    for n in cloned.get("news") or []:
        for p in n.get("popups") or []:
            _inline_ev(p.get("evidence"))
        for c in n.get("cues") or []:
            _inline_ev(c.get("popup"))
    for seg in (cloned.get("timeline") or {}).get("segments") or []:
        for p in seg.get("popups") or []:
            _inline_ev(p.get("evidence"))
        for c in seg.get("cues") or []:
            _inline_ev(c.get("popup"))
    return cloned


def build_standalone_deck(ep_dir: Path, episode: dict[str, Any], root: Path | None = None) -> Path:
    r = Path(root or ROOT)
    out_dir = ep_dir / "out"
    out_dir.mkdir(parents=True, exist_ok=True)

    mk = r / "motion_kit"
    mascot_dir = r / "mascot_kit"
    presets = read_json(mascot_dir / "presets.json", {}) or {}

    # Inline every sprite sheet referenced at episode/item/cue level + defaults
    used_moods = {"wave_hi", "idle_tea", "talk_nod", "proud_smug", "outro_bye"}
    for c in (episode.get("introCues") or []) + (episode.get("outroCues") or []):
        if c.get("mood"):
            used_moods.add(str(c["mood"]))
    for n in episode.get("news") or []:
        if n.get("mood"):
            used_moods.add(str(n["mood"]))
        for c in n.get("cues") or []:
            if c.get("mood"):
                used_moods.add(str(c["mood"]))

    inline_sprites: dict[str, str] = {}
    for m_id in used_moods:
        spec = (presets.get("moods") or {}).get(m_id)
        if spec:
            sp = mascot_dir / spec["sprite"]
            if sp.exists():
                inline_sprites[spec["sprite"]] = _b64_data_uri(sp, "image/png")

    fest = episode.get("festival")
    if fest == "auto":
        mmdd = str(episode.get("date") or "")[5:10]
        for fid, fspec in (presets.get("festivals") or {}).items():
            ds = fspec.get("dates") or []
            if len(ds) == 2 and ds[0] <= mmdd <= ds[1]:
                sp = mascot_dir / fspec["sprite"]
                if sp.exists():
                    inline_sprites[fspec["sprite"]] = _b64_data_uri(sp, "image/png")
    elif fest and fest in (presets.get("festivals") or {}):
        fspec = presets["festivals"][fest]
        sp = mascot_dir / fspec["sprite"]
        if sp.exists():
            inline_sprites[fspec["sprite"]] = _b64_data_uri(sp, "image/png")

    ep_clean = _inline_local_images(episode, root=r)
    ep_clean["mascotPresets"] = presets
    ep_clean["inlineMascotAssets"] = inline_sprites

    css_tokens = (mk / "core" / "tokens.css").read_text(encoding="utf-8")
    css_lg = (mk / "components" / "liquid-glass.css").read_text(encoding="utf-8")

    # Point local font URLs cleanly to assets/fonts via file:// URI
    fonts_dir = (r / "assets" / "fonts").resolve().as_uri()
    font_css = (
        f'@font-face {{ font-family: "MiSans"; src: url("{fonts_dir}/MiSans-Medium.ttf"); font-weight: 500; }}\n'
        f'@font-face {{ font-family: "MiSans"; src: url("{fonts_dir}/MiSans-Bold.ttf"); font-weight: 700; }}\n'
        f'@font-face {{ font-family: "MiSans"; src: url("{fonts_dir}/MiSans-Heavy.ttf"); font-weight: 900; }}\n'
    )

    js_parts = [
        (mk / "core" / "spring.js").read_text(encoding="utf-8"),
        (mk / "core" / "liquid-glass-filter.js").read_text(encoding="utf-8"),
        (mascot_dir / "kelaode-rig.js").read_text(encoding="utf-8"),
        (mk / "components" / "liquid-glass-intro.js").read_text(encoding="utf-8"),
        (mk / "components" / "bento-grid.js").read_text(encoding="utf-8"),
        (mk / "components" / "evidence-popup.js").read_text(encoding="utf-8"),
        (mk / "components" / "chrome.js").read_text(encoding="utf-8"),
        (mk / "components" / "leaderboard.js").read_text(encoding="utf-8"),
        (mk / "components" / "outro.js").read_text(encoding="utf-8"),
        (mk / "deck-runtime.js").read_text(encoding="utf-8"),
    ]

    html = (
        "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n<meta charset=\"UTF-8\"/>\n"
        f"<title>{ep_clean.get('dateBadge', 'AI 日报')}</title>\n"
        f"<style>\n{font_css}\n{css_tokens}\n{css_lg}\n</style>\n</head>\n<body>\n"
        "<div id=\"fm-stage\" class=\"fm-stage\"></div>\n"
        "<script>\n"
        + "\n;\n".join(js_parts)
        + "\nwindow.__EPISODE_DATA__ = " + json.dumps(ep_clean, ensure_ascii=False) + ";\n"
        "window.addEventListener('DOMContentLoaded', () => {\n"
        "  window.FeimaoDeck.init(window.__EPISODE_DATA__);\n"
        "  window.__DECK_READY__ = true;\n"
        "});\n"
        "</script>\n</body>\n</html>\n"
    )
    index_path = out_dir / "index.html"
    index_path.write_text(html, encoding="utf-8")
    write_json(out_dir / "episode.built.json", episode)
    return index_path
