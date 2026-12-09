"""CLI Entry Point (`python -m ai_daily_studio ...`)."""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .collect.leaderboard import fetch_intelligence_index
from .config import ROOT
from .cover.render_covers import generate_covers
from .orchestrate import run_collect, run_from_episode_json, run_full_pipeline
from .publish.bili_pub import publish_episode
from .qa.qa_runner import run_qa
from .render.fast_render import render_episode_video
from .search.multi_search import probe_all
from .util import read_json

TZ_SH = timezone(timedelta(hours=8))


def _today_sh() -> str:
    return datetime.now(TZ_SH).strftime("%Y-%m-%d")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="ai_daily_studio", description="AI Daily Studio Automated Video Studio")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_probe = sub.add_parser("probe-search", help="Probe all 17 configured search APIs")
    p_probe.add_argument("--query", default="OpenAI Codex")

    p_lb = sub.add_parser("leaderboard", help="Fetch live Artificial Analysis Intelligence Index Top-N")
    p_lb.add_argument("--top", type=int, default=10)

    p_col = sub.add_parser("collect", help="Collect & rank daily RSS + Bilibili pinned items")
    p_col.add_argument("--date", default=_today_sh())
    p_col.add_argument("--limit", type=int, default=14)
    p_col.add_argument("--no-bili", action="store_true")

    p_run = sub.add_parser("run", help="Run full automated pipeline (or from an existing episode.json)")
    p_run.add_argument("--date", default=_today_sh())
    p_run.add_argument("--episode-json", type=Path, default=None, help="Optional pre-built episode.json")
    p_run.add_argument("--ep-dir", type=Path, default=None)
    p_run.add_argument("--limit", type=int, default=12)
    p_run.add_argument("--issue", type=int, default=45)
    p_run.add_argument("--fps", type=int, default=30)
    p_run.add_argument("--workers", type=int, default=4)
    p_run.add_argument("--no-llm", action="store_true")
    p_run.add_argument("--no-search", action="store_true")
    p_run.add_argument("--publish", choices=["skip", "dry-run", "private", "public"], default="dry-run")

    p_ren = sub.add_parser("render", help="Render existing out/index.html to MP4")
    p_ren.add_argument("--ep-dir", type=Path, required=True)
    p_ren.add_argument("--fps", type=int, default=30)
    p_ren.add_argument("--workers", type=int, default=4)
    p_ren.add_argument("--force", action="store_true")

    p_cov = sub.add_parser("cover", help="Generate 16:9 & 4:3 covers for an episode")
    p_cov.add_argument("--ep-dir", type=Path, required=True)
    p_cov.add_argument("--issue", type=int, default=45)

    p_qa = sub.add_parser("qa", help="Run 9-gate QA on an episode")
    p_qa.add_argument("--ep-dir", type=Path, required=True)

    p_pub = sub.add_parser("publish", help="Publish episode to Bilibili (4-step)")
    p_pub.add_argument("--ep-dir", type=Path, required=True)
    p_pub.add_argument("--public", action="store_true")
    p_pub.add_argument("--live", action="store_true", help="Actually upload (otherwise dry-run)")

    args = parser.parse_args(argv)

    if args.cmd == "probe-search":
        res = probe_all(query=args.query, root=ROOT)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "leaderboard":
        res = fetch_intelligence_index(top_n=args.top, root=ROOT)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "collect":
        res = run_collect(args.date, limit=args.limit, include_bili=not args.no_bili, root=ROOT)
        print(json.dumps({"date": res["date"], "stats": res["stats"], "sample": [x["title"] for x in res["items"][:5]]}, ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "run":
        if args.episode_json:
            ep = read_json(args.episode_json)
            if not ep:
                raise RuntimeError(f"Cannot read {args.episode_json}")
            ep_dir = args.ep_dir or args.episode_json.parent
            res = run_from_episode_json(
                ep_dir, ep, episode_num=args.issue, fps=args.fps, workers=args.workers,
                publish_mode=args.publish, root=ROOT,
            )
        else:
            res = run_full_pipeline(
                args.date, limit=args.limit, episode_num=args.issue,
                use_llm=not args.no_llm, enable_search=not args.no_search,
                fps=args.fps, workers=args.workers, publish_mode=args.publish, root=ROOT,
            )
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res.get("ok") else 1

    if args.cmd == "render":
        print(json.dumps(render_episode_video(args.ep_dir, fps=args.fps, workers=args.workers, force=args.force, root=ROOT), ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "cover":
        ep = read_json(args.ep_dir / "episode.json") or {}
        print(json.dumps(generate_covers(args.ep_dir, ep, episode_num=args.issue, root=ROOT), ensure_ascii=False, indent=2))
        return 0

    if args.cmd == "qa":
        res = run_qa(args.ep_dir, root=ROOT)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res.get("ok") else 1

    if args.cmd == "publish":
        res = publish_episode(args.ep_dir, public=args.public, dry_run=not args.live, root=ROOT)
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0 if res.get("ok") else 1

    return 0
