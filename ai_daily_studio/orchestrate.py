"""Full 8-Stage End-to-End Pipeline Orchestrator."""
from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from .audio.master_mix import master_episode_audio
from .audio.tts_engine import synthesize_episode_tts
from .collect.bili_pinned import collect_bili_pinned
from .collect.dedup_rank import dedup_and_rank
from .collect.leaderboard import fetch_intelligence_index
from .collect.rss_collector import collect_rss
from .config import ROOT, load_config
from .contracts import validate_episode
from .cover.render_covers import generate_covers
from .media.image_scorer import enrich_item_media
from .publish.bili_pub import publish_episode
from .qa.qa_runner import run_qa
from .render.build_deck import build_standalone_deck
from .render.fast_render import render_episode_video
from .review.build_review import write_deliverables_and_review
from .script.writer import build_episode_from_items
from .util import read_json, write_json


def run_collect(date_str: str, limit: int | None = None, include_bili: bool = True,
                root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    ep_dir = r / cfg.get("paths.episodes", "episodes") / date_str
    ep_dir.mkdir(parents=True, exist_ok=True)

    window_h = float(cfg.get("collect.max_window_hours", 36.0))
    top_n = int(limit or cfg.get("collect.top_n", 14))

    rss_res = collect_rss(window_hours=window_h, root=r)
    bili_res = collect_bili_pinned(window_hours=24.0, root=r) if include_bili else {"ups_checked": 0, "items": [], "errors": []}
    all_raw = list(rss_res["items"]) + list(bili_res["items"])
    ranked = dedup_and_rank(
        all_raw,
        top_n=top_n,
        seen_days=int(cfg.get("collect.seen_days", 4)),
        root=r,
        target_date=date_str,
        max_age_hours=window_h,
    )

    payload = {
        "date": date_str,
        "stats": {
            "rss_feeds_total": rss_res["feeds_total"],
            "rss_feeds_ok": rss_res["feeds_ok"],
            "rss_items": rss_res["items_raw"],
            "bili_items": len(bili_res["items"]),
            "ranked_count": len(ranked),
        },
        "items": ranked,
    }
    write_json(ep_dir / "raw_collected.json", payload)
    return payload


def _ensure_leaderboard(episode: dict[str, Any], root: Path) -> None:
    """Attach live Artificial Analysis Intelligence Index Top-10 if missing."""
    lb = episode.get("leaderboard") or {}
    if not lb.get("models"):
        try:
            lb = fetch_intelligence_index(top_n=10, root=root)
            episode["leaderboard"] = lb
        except Exception:
            return
    top_models = lb.get("models") or []
    if top_models and not episode.get("outroCues"):
        top1 = top_models[0]
        episode["outroCues"] = [
            {
                "text": f"最后看 Artificial Analysis 最新智能指数榜，{top1['name']} 以 {top1['intelligenceIndex']} 分位居榜首",
                "spokenText": f"最后看 Artificial Analysis 最新智能指数榜，{top1['name']} 以 {top1['intelligenceIndex']} 分位居榜首",
                "mood": "proud_smug",
            },
            {
                "text": "今天的 AI 资讯就播送完了，喜欢的话记得点个赞关注一下，我们明天见",
                "spokenText": "今天的 AI 资讯就播送完了，喜欢的话记得点个赞关注一下，我们明天见",
                "mood": "outro_bye",
            },
        ]


def run_from_episode_json(ep_dir: Path, episode: dict[str, Any], episode_num: int = 45,
                          fps: int | None = None, workers: int | None = None,
                          publish_mode: str = "dry-run", root: Path | None = None) -> dict[str, Any]:
    """Execute TTS -> Master Mix -> Build Deck -> Parallel Render -> Covers -> QA -> Review -> Publish."""
    r = Path(root or ROOT)
    t0 = time.time()
    _ensure_leaderboard(episode, r)
    errs = validate_episode(episode)
    if errs:
        raise ValueError(f"Episode validation errors: {errs}")

    ep_dir.mkdir(parents=True, exist_ok=True)
    write_json(ep_dir / "episode.json", episode)

    tts_res = synthesize_episode_tts(ep_dir, episode, root=r)
    mix_res = master_episode_audio(ep_dir, root=r)
    index_path = build_standalone_deck(ep_dir, episode, root=r)
    ren_res = render_episode_video(ep_dir, fps=fps, workers=workers, root=r)
    cov_res = generate_covers(ep_dir, episode, episode_num=episode_num, root=r)
    qa_res = run_qa(ep_dir, root=r)
    deliv_res = write_deliverables_and_review(ep_dir)

    pub_res: dict[str, Any] = {"skipped": True}
    if publish_mode in ("dry-run", "private", "public"):
        if qa_res.get("ok"):
            pub_res = publish_episode(
                ep_dir,
                public=(publish_mode == "public"),
                dry_run=(publish_mode == "dry-run"),
                root=r,
            )
        else:
            pub_res = {"ok": False, "blocked_by_qa": qa_res.get("hard_failures")}

    summary = {
        "ok": bool(qa_res.get("ok")),
        "elapsed_s": round(time.time() - t0, 2),
        "episode_dir": str(ep_dir),
        "index_html": str(index_path),
        "tts_cues": len(tts_res.get("cues") or []),
        "audio": mix_res,
        "render": ren_res,
        "covers": cov_res,
        "qa": qa_res,
        "deliverables": deliv_res,
        "publish": pub_res,
    }
    write_json(ep_dir / "out" / "run_summary.json", summary)
    return summary


def run_full_pipeline(date_str: str, limit: int | None = None, episode_num: int = 45,
                      use_llm: bool = True, enable_search: bool = True,
                      fps: int | None = None, workers: int | None = None,
                      publish_mode: str = "dry-run", root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    ep_dir = r / cfg.get("paths.episodes", "episodes") / date_str
    ep_dir.mkdir(parents=True, exist_ok=True)

    collected = run_collect(date_str, limit=limit, root=r)
    items = collected.get("items") or []
    if not items:
        raise RuntimeError("No items collected across RSS/Bilibili feeds.")

    media_dir = ep_dir / "out" / "media"
    with ThreadPoolExecutor(max_workers=6) as pool:
        media_results = list(pool.map(
            lambda args: enrich_item_media(
                args[1], media_dir, args[0] + 1,
                enable_search=enable_search, root=r, target_date=date_str,
            ),
            enumerate(items),
        ))
    write_json(ep_dir / "out" / "evidence_audit.json", media_results)

    episode = build_episode_from_items(date_str, items, media_results=media_results, use_llm=use_llm, root=r)
    return run_from_episode_json(
        ep_dir, episode, episode_num=episode_num, fps=fps, workers=workers, publish_mode=publish_mode, root=r
    )
