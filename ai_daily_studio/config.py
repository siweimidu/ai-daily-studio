"""Configuration, environment-first secret loading, and cross-platform binary discovery."""
from __future__ import annotations

import json
import os
import shutil
import tomllib
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]


def _load_toml(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    return tomllib.loads(path.read_text(encoding="utf-8"))


def _load_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


@dataclass
class StudioConfig:
    root: Path
    data: dict[str, Any]

    def get(self, dotted: str, default: Any = None) -> Any:
        cur: Any = self.data
        for part in dotted.split("."):
            if isinstance(cur, dict) and part in cur:
                cur = cur[part]
            else:
                return default
        return cur

    def path_of(self, dotted: str, fallback: str) -> Path:
        val = str(self.get(dotted) or fallback)
        p = Path(val)
        return p if p.is_absolute() else (self.root / p)


def load_config(root: Path | None = None) -> StudioConfig:
    r = Path(root or ROOT).resolve()
    cfg = _load_toml(r / "config" / "default.toml")
    return StudioConfig(root=r, data=cfg)


def load_search_keys(root: Path | None = None) -> dict[str, str]:
    r = Path(root or ROOT).resolve()
    out = _load_json(r / "secrets" / "search.json", {}) or {}
    env_map = {
        "you_api_key": "YOU_API_KEY",
        "feedcoop_api_key": "FEEDCOOP_API_KEY",
        "jina_api_key": "JINA_API_KEY",
        "google_cse_cx": "GOOGLE_CSE_CX",
        "google_cse_api_key": "GOOGLE_CSE_API_KEY",
        "anysearch_api_key": "ANYSEARCH_API_KEY",
        "exa_api_key": "EXA_API_KEY",
        "tavily_api_key": "TAVILY_API_KEY",
        "keenable_api_key": "KEENABLE_API_KEY",
        "firecrawl_api_key": "FIRECRAWL_API_KEY",
        "parallel_api_key": "PARALLEL_API_KEY",
        "brave_search_api_key": "BRAVE_SEARCH_API_KEY",
        "brave_answers_api_key": "BRAVE_ANSWERS_API_KEY",
        "serpbase_api_key": "SERPBASE_API_KEY",
        "serply_api_key": "SERPLY_API_KEY",
        "outcrawl_api_key": "OUTCRAWL_API_KEY",
        "tinyfish_api_key": "TINYFISH_API_KEY",
        "zhihu_api_key": "ZHIHU_API_KEY",
    }
    for k, env_name in env_map.items():
        if os.environ.get(env_name):
            out[k] = os.environ[env_name].strip()
    return {str(k): str(v) for k, v in out.items() if v}


def find_ffmpeg(root: Path | None = None) -> str:
    for c in [
        os.environ.get("FFMPEG_PATH"),
        shutil.which("ffmpeg"),
        r"D:\ruanjian\ffmpeg\bin\ffmpeg.exe",
    ]:
        if c and Path(c).exists():
            return str(c)
    return shutil.which("ffmpeg") or "ffmpeg"


def find_ffprobe(root: Path | None = None) -> str:
    for c in [
        os.environ.get("FFPROBE_PATH"),
        shutil.which("ffprobe"),
        r"D:\ruanjian\ffmpeg\bin\ffprobe.exe",
    ]:
        if c and Path(c).exists():
            return str(c)
    return shutil.which("ffprobe") or "ffprobe"


def find_chrome() -> str:
    candidates = [
        os.environ.get("CHROME_PATH"),
        os.environ.get("PUPPETEER_EXECUTABLE_PATH"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        shutil.which("google-chrome"),
    ]
    for c in candidates:
        if c and Path(c).exists():
            return str(c)
    raise FileNotFoundError("Chrome/Chromium executable not found; set CHROME_PATH env var.")


def find_biliup(root: Path | None = None) -> str | None:
    r = Path(root or ROOT).resolve()
    exe_name = "biliup.exe" if os.name == "nt" else "biliup"
    for c in [
        os.environ.get("BILIUP_PATH"),
        str(r / "tools" / "biliup" / exe_name),
        r"D:\Code\AI日报-Studio\tools\biliup\biliup.exe",
        shutil.which("biliup"),
    ]:
        if c and Path(c).exists():
            return str(c)
    return shutil.which("biliup")
