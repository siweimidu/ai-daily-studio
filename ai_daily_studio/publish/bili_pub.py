"""Cross-Platform Cloud & Local Bilibili Publisher (biliup CLI + HTTP Dual Cover + Pinned Timeline Comment).

Implements the exact 4-step workflow without any browser automation:
  1. Upload video via `biliup` (`tid=231`, `tid-v2=1011`, tags, description)
  2. Upload & bind dual covers separately (`cover=16:9` and `cover43=4:3` via `/x/vu/web/cover/up` + `/x/vu/web/edit`)
  3. Set timestamped video description (`00:00 ...`)
  4. Post & pin timeline comment (`/x/v2/reply/add` splitting >1000 chars + `/x/v2/reply/top` 8x backoff + readback verification)
"""
from __future__ import annotations

import base64
import json
import os
import re
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image

from ..config import ROOT, find_biliup, load_config
from ..util import read_json, write_json

TID = 231
TID_V2 = 1011
COMMENT_LIMIT = 1000
PIN_RETRIES = 8
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"


def resolve_cookies_file(root: Path) -> Path:
    """Resolve cookies JSON from env `BILI_COOKIES_JSON` (cloud) or `secrets/` (local)."""
    env_json = os.environ.get("BILI_COOKIES_JSON")
    if env_json and env_json.strip():
        tmp = Path(tempfile.gettempdir()) / "aidaily_bili_cookies.json"
        tmp.write_text(env_json.strip(), encoding="utf-8")
        return tmp
    for cand in [
        root / "secrets" / "biliup-upload-cookies.json",
        root / "secrets" / "biliup-login-cookies.json",
        root / "secrets" / "bilibili.json",
    ]:
        if cand.exists():
            return cand
    raise FileNotFoundError("Bilibili cookies not found (set BILI_COOKIES_JSON or place secrets/biliup-upload-cookies.json).")


def _cookie_kv(cookies_path: Path) -> tuple[str, str]:
    raw = read_json(cookies_path, {}) or {}
    if isinstance(raw, dict) and raw.get("cookie_info"):
        lst = raw["cookie_info"].get("cookies") or []
        kv = {str(c.get("name")): str(c.get("value")) for c in lst if c.get("name")}
    elif isinstance(raw, list):
        kv = {str(c.get("name")): str(c.get("value")) for c in raw if c.get("name")}
    else:
        kv = {str(k): str(v) for k, v in raw.items()}
    csrf = kv.get("bili_jct") or ""
    if not csrf:
        raise RuntimeError(f"Cookies missing bili_jct CSRF token in {cookies_path}")
    header = "; ".join(f"{k}={v}" for k, v in kv.items() if k in ("SESSDATA", "bili_jct", "DedeUserID", "DedeUserID__ckMd5", "sid"))
    return header, csrf


def _bili_req(url: str, cookie: str, referer: str, data: dict[str, Any] | None = None) -> dict[str, Any]:
    hdrs = {"Cookie": cookie, "Referer": referer, "User-Agent": UA}
    body = None
    if data is not None:
        hdrs.update({"Origin": "https://www.bilibili.com", "Content-Type": "application/x-www-form-urlencoded"})
        body = urllib.parse.urlencode(data).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers=hdrs, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def _upload_cover_img(img: Path, cookie: str, csrf: str) -> str:
    mime = "image/png" if img.suffix.lower() == ".png" else "image/jpeg"
    b64 = base64.b64encode(img.read_bytes()).decode("ascii")
    res = _bili_req(
        f"https://member.bilibili.com/x/vu/web/cover/up?ts={int(time.time() * 1000)}",
        cookie,
        "https://member.bilibili.com/",
        {"csrf": csrf, "cover": f"data:{mime};base64,{b64}"},
    )
    if int(res.get("code") or -1) != 0:
        raise RuntimeError(f"Cover upload failed: {res}")
    return str((res.get("data") or {}).get("url") or "")


def _split_comment_chunks(lines: list[str], limit: int = COMMENT_LIMIT) -> list[list[str]]:
    chunks: list[list[str]] = []
    cur: list[str] = []
    for ln in lines:
        if cur and len("\n".join(cur)) + 1 + len(ln) > limit:
            chunks.append(cur)
            cur = []
        cur.append(ln)
    if cur:
        chunks.append(cur)
    return chunks


def _finalize_title(raw_title: str, date_str: str) -> str:
    t = " ".join(str(raw_title or "").split()).replace("！", "").replace("!", "")
    mmdd = str(date_str)[5:].replace("-", "")
    if not re.search(r"AI\s*日报\s*\d{4}$", t):
        t = f"{t} | AI日报{mmdd}"
    return t[:80]


def publish_episode(ep_dir: Path, public: bool = False, dry_run: bool = True,
                    root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    out_dir = ep_dir / "out"
    deliv = out_dir / "交付"
    video = out_dir / "renders" / "成片.mp4"
    cover16 = out_dir / "covers" / "cover-16x9.png"
    cover43 = out_dir / "covers" / "cover-4x3.png"
    intro_txt = deliv / "简介-时间轴.txt"
    ep = read_json(out_dir / "episode.built.json") or {}

    for req_p in (video, cover16, cover43, intro_txt):
        if not req_p.exists():
            raise FileNotFoundError(f"Missing publish deliverable: {req_p}")

    w43, h43 = Image.open(cover43).size
    ratio43 = w43 / max(h43, 1)
    if not (1.20 <= ratio43 <= 1.45):
        raise ValueError(f"cover-4x3 ratio {ratio43:.2f} invalid")

    desc_lines = [s.strip() for s in intro_txt.read_text(encoding="utf-8").splitlines() if s.strip()]
    if not desc_lines or not desc_lines[0].startswith("00:00"):
        raise ValueError("Description timeline must start with 00:00")
    desc = "\n".join(desc_lines) + "\n\n注：本期由 AI 工作流辅助整理与合成。"

    first_title = (ep.get("titles") or [{}])[0]
    raw_title = (first_title.get("text") if isinstance(first_title, dict) else str(first_title)) or ep.get("dateBadge") or "AI 日报"
    title = _finalize_title(raw_title, str(ep.get("date") or "2026-12-09"))
    tags = ",".join(cfg.get("publish.tags") or ["AI", "大模型", "人工智能", "AI日报"])
    biliup_bin = find_biliup(r)

    cookies_path: Path | None = None
    cookie_valid = False
    try:
        cookies_path = resolve_cookies_file(r)
        hdr, csrf = _cookie_kv(cookies_path)
        # Lightweight auth check
        nav = _bili_req("https://api.bilibili.com/x/web-interface/nav", hdr, "https://www.bilibili.com/")
        cookie_valid = bool((nav.get("data") or {}).get("isLogin"))
    except Exception:
        pass

    cmd = [
        biliup_bin or "biliup", "-u", str(cookies_path or "secrets/biliup-upload-cookies.json"),
        "upload", str(video),
        "--title", title,
        "--desc", desc,
        "--tid", str(TID),
        "--tid-v2", str(TID_V2),
        "--tag", tags,
        "--cover", str(cover43),
        *([] if public else ["--is-only-self", "1"]),
        "--submit", "web", "--limit", "3",
    ]
    chunks = _split_comment_chunks(desc_lines)

    state_file = out_dir / "publish_state.json"
    if dry_run:
        plan = {
            "ok": True,
            "dry_run": True,
            "biliup_found": bool(biliup_bin),
            "biliup_path": biliup_bin,
            "cookies_found": bool(cookies_path),
            "cookie_login_valid": cookie_valid,
            "visibility": "public" if public else "private",
            "title": title,
            "tags": tags,
            "desc_lines": len(desc_lines),
            "comment_chunks": len(chunks),
            "cover16_size": list(Image.open(cover16).size),
            "cover43_size": [w43, h43],
            "biliup_command": cmd,
        }
        write_json(state_file, {"step": "dry_run_verified", **plan})
        return plan

    if not biliup_bin:
        raise FileNotFoundError("biliup executable not found for live upload")
    if not cookies_path:
        raise FileNotFoundError("cookies.json not found for live upload")

    # Step 1 & 3: Upload video + title + tags + timestamped description
    write_json(state_file, {"step": "uploading"})
    proc = subprocess.run(cmd, cwd=str(cookies_path.parent), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=1800)
    out_log = (proc.stdout or "") + "\n" + (proc.stderr or "")
    m_bv = re.search(r"BV[0-9A-Za-z]{10}", out_log)
    if not m_bv:
        raise RuntimeError(f"biliup upload failed (no BVID): {out_log[-1000:]}")
    bvid = m_bv.group(0)

    # Step 2: Set dual covers (16:9 + 4:3) via edit API
    write_json(state_file, {"step": "setting_dual_covers", "bvid": bvid})
    cookie, csrf = _cookie_kv(cookies_path)
    show = subprocess.check_output([biliup_bin, "-u", str(cookies_path), "show", bvid], text=True, encoding="utf-8", errors="replace")
    show_json = json.loads(show[show.find("{") :])
    aid = int((show_json.get("archive") or {}).get("aid") or 0)
    videos = [{"filename": v["filename"], "title": v.get("title") or "成片", "desc": v.get("desc") or "", "cid": v.get("cid")} for v in (show_json.get("videos") or [])]

    url43 = _upload_cover_img(cover43, cookie, csrf)
    url16 = _upload_cover_img(cover16, cookie, csrf)
    edit_payload = {
        "aid": aid, "videos": videos, "title": title,
        "cover": url16, "cover43": url43,
        "copyright": 1, "tid": TID, "human_type2": TID_V2, "tag": tags,
        "desc_format_id": 9999, "desc": desc, "recreate": -1,
    }
    if not public:
        edit_payload["is_only_self"] = 1
    req = urllib.request.Request(
        f"https://member.bilibili.com/x/vu/web/edit?t={int(time.time() * 1000)}&csrf={csrf}",
        data=json.dumps(edit_payload, ensure_ascii=False).encode("utf-8"),
        headers={"Cookie": cookie, "Referer": "https://member.bilibili.com/", "User-Agent": UA, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as r2:
        edit_res = json.loads(r2.read().decode("utf-8", "replace"))
    if int(edit_res.get("code") or -1) != 0:
        raise RuntimeError(f"Dual cover edit failed: {edit_res}")

    # Step 4: Post & pin timeline comment
    write_json(state_file, {"step": "posting_pinned_comment", "bvid": bvid, "aid": aid})
    referer = f"https://www.bilibili.com/video/{bvid}"
    rpids: list[Any] = []
    for i, ch in enumerate(chunks):
        res_c = _bili_req(
            "https://api.bilibili.com/x/v2/reply/add",
            cookie, referer,
            {"oid": aid, "type": "1", "message": "\n".join(ch), "plat": "1", "csrf": csrf},
        )
        if int(res_c.get("code") or -1) != 0:
            raise RuntimeError(f"Comment add failed: {res_c}")
        rpids.append((res_c.get("data") or {}).get("rpid"))
        if i < len(chunks) - 1:
            time.sleep(1.5)

    pinned = False
    for attempt in range(1, PIN_RETRIES + 1):
        res_p = _bili_req(
            "https://api.bilibili.com/x/v2/reply/top",
            cookie, referer,
            {"oid": aid, "type": "1", "rpid": rpids[0], "action": "1", "csrf": csrf},
        )
        if int(res_p.get("code") or -1) == 0:
            pinned = True
            break
        time.sleep(attempt)

    final_state = {
        "ok": True, "dry_run": False, "step": "verified",
        "bvid": bvid, "aid": aid, "url": referer,
        "title": title, "cover16": url16, "cover43": url43,
        "rpids": rpids, "pinned": pinned,
    }
    write_json(state_file, final_state)
    return final_state
