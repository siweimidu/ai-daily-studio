"""Automated verification suite for AI Daily Studio."""
from __future__ import annotations

import json
import subprocess
import sys
import wave
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ai_daily_studio.config import load_config, load_search_keys
from ai_daily_studio.contracts import validate_episode
from ai_daily_studio.collect.dedup_rank import classify_category, dedup_and_rank, pick_mood
from ai_daily_studio.collect.leaderboard import fetch_intelligence_index
from ai_daily_studio.collect.rss_collector import load_feed_list
from ai_daily_studio.media.image_scorer import is_tweet_fresh, is_tweet_relevant
from ai_daily_studio.render.build_deck import build_standalone_deck
from ai_daily_studio.publish.bili_pub import _split_comment_chunks, publish_episode
from ai_daily_studio.script.lint import lint_episode, normalize_spoken_text, sanitize_subtitle_text
from ai_daily_studio.search.multi_search import configured_providers


def test_config_and_feeds():
    cfg = load_config(ROOT)
    assert cfg.get("mix.target_lufs") == -16.0
    feeds = load_feed_list(ROOT)
    assert len(feeds) >= 47, f"Expected >=47 RSS/Agent feeds, got {len(feeds)}"
    urls = {f["url"] for f in feeds}
    assert "https://www.ainewslog.com/rss.xml" in urls
    assert "https://daily.juya.uk/rss.xml" in urls
    assert "https://siweimidu.github.io/ai-daily-xmon/feed.xml" in urls


def test_all_17_search_providers_configured():
    status = configured_providers(ROOT)
    assert len(status) == 17
    keys = load_search_keys(ROOT)
    assert len(keys) >= 17


def test_audio_kit_wavs_valid():
    bgm = ROOT / "audio_kit" / "bgm" / "morning_lofi_110bpm_loop.wav"
    assert bgm.exists()
    with wave.open(str(bgm), "rb") as w:
        assert w.getnchannels() == 2
        assert w.getframerate() == 48000
        assert w.getnframes() > 48000 * 60
    sfx_files = list((ROOT / "audio_kit" / "sfx").glob("*.wav"))
    assert len(sfx_files) >= 8


def test_mascot_kit_presets_and_sprites():
    presets = json.loads((ROOT / "mascot_kit" / "presets.json").read_text(encoding="utf-8"))
    fsize = presets["frame_size"]
    assert fsize == 180
    assert len(presets["moods"]) >= 75
    assert len(presets["festivals"]) >= 20
    for stat in ("new_year", "spring_festival", "qingming", "labor_day", "dragon_boat", "mid_autumn", "national_day", "winter_solstice"):
        assert stat in presets["festivals"], f"Missing holiday {stat}"
    for req_mood in ("blessing_lantern", "bloom_blessing", "sad_rub_eyes", "eat_mooncake", "eat_dumpling", "sip_coffee", "read_book", "stomp_angry", "thumbs_up", "smug_proud"):
        assert req_mood in presets["moods"], f"Missing required mood {req_mood}"
    assert (ROOT / "motion_kit" / "core" / "liquid-glass-optics.js").exists(), "Missing liquid-glass-optics.js"
    assert (ROOT / "rust_accel" / "Cargo.toml").exists(), "Missing Rust accelerator crate"
    assert (ROOT / "audio_kit" / "sfx" / "upstream_intro_master.wav").exists(), "Missing upstream intro master WAV"
    intro_js = (ROOT / "motion_kit" / "components" / "liquid-glass-intro.js").read_text(encoding="utf-8")
    for token in ("_measureExactDOMBoxes", "lg-intro-lens", "lg-measure-canvas", "drawDistH", "drawDistV"):
        assert token in intro_js, f"Missing locked Page-1 intro token: {token}"
    assert "lg-handle" not in intro_js, "Corner handle dots must stay removed!"
    mix_py = (ROOT / "ai_daily_studio" / "audio" / "master_mix.py").read_text(encoding="utf-8")
    assert "upstream_intro_master" in mix_py, "Page-1 audio must lock to upstream_intro_master.wav"
    for m, spec in presets["moods"].items():
        sp = ROOT / "mascot_kit" / spec["sprite"]
        assert sp.exists(), f"Missing mood sprite {sp}"
        im = Image.open(sp)
        assert im.mode == "RGBA"
        assert im.size == (fsize * spec["frames"], fsize)
    for f, spec in presets["festivals"].items():
        sp = ROOT / "mascot_kit" / spec["sprite"]
        assert sp.exists(), f"Missing festival sprite {sp}"


def test_script_linter_and_spoken_normalization():
    assert "百分之71.8" in normalize_spoken_text("通过率 71.8%")
    assert "3.7倍" in normalize_spoken_text("达到 3.7x")
    assert sanitize_subtitle_text("今天一口气带来 12 条动态。") == "今天一口气带来 12 条动态"
    assert sanitize_subtitle_text("分层修图、开源发布，") == "分层修图、开源发布"
    assert sanitize_subtitle_text("Qwen3.8 提速 3.15 倍……！") == "Qwen3.8 提速 3.15 倍"
    bad_ep = {
        "date": "2026-12-09",
        "news": [{"id": "n1", "headline": "测试", "cues": [{"text": "首先，这个模型杀疯了！"}]}],
    }
    res = lint_episode(bad_ep)
    assert not res["ok"]
    assert len(res["issues"]) >= 2
    rumor_bad = {
        "date": "2026-12-09",
        "news": [{"id": "n2", "category": "前瞻与传闻", "headline": "爆料某新模型即将发布", "cues": [{"text": "某新模型下周发布，参数达到 100B。"}]}],
    }
    assert not lint_episode(rumor_bad)["ok"], "Unqualified rumor must fail lint"


def test_dedup_rank_and_mood():
    assert classify_category("OpenAI Codex Agent 新增功能") == "智能体"
    assert pick_mood("Antigravity 4倍扣费封号事故", root=ROOT) == "angry_furious"
    assert pick_mood("DeepSeek 宣布全面开源权重", root=ROOT) == "ecstatic_open_source"
    assert pick_mood("某服务宣布停服下线非常遗憾", root=ROOT) == "sad_sigh"
    assert pick_mood("API 宣布大幅涨价收费", root=ROOT) == "sad_broke"
    ranked = dedup_and_rank(
        [
            {"title": "OpenAI 发布 Codex Cloud 2.0 新版，延迟降低 40%", "url": "https://openai.com/1", "source": "ainewslog", "publishedAt": "2026-12-10T08:00:00+08:00", "images": []},
            {"title": "OpenAI 发布 Codex Cloud 2.0 新版本上线，延迟降低 40%", "url": "https://github.com/openai/codex", "source": "juya", "publishedAt": "2026-12-10T09:00:00+08:00", "images": ["https://b.com/i.png"]},
            {"title": "半年前的旧新闻：Seedance 2.0 API 开放排队测试", "url": "https://x.com/vista8/status/1", "source": "RSS", "publishedAt": "2026-04-17T05:27:07+00:00", "images": []},
        ],
        top_n=5,
        seen_days=0,
        root=ROOT,
        target_date="2026-12-10",
        max_age_hours=48.0,
        min_confidence=55.0,
    )
    assert len(ranked) == 1, f"Stale news must be rejected; got {len(ranked)}"
    assert len(ranked[0]["sources"]) == 2
    assert ranked[0]["confidence"] >= 75.0
    assert ranked[0]["verifiedDate"] == "2026-12-10"


def test_tweet_freshness_and_relevance_gates():
    stale_tw = {
        "url": "https://x.com/vista8/status/2045011149473931292",
        "author": "向阳乔木",
        "handle": "vista8",
        "text": "终于！火山引擎开放 Seedance 2.0 API",
        "created_at": "Fri Apr 17 05:27:07 +0000 2026",
    }
    ok_stale, reason = is_tweet_fresh(stale_tw, target_date="2026-12-10", max_age_days=3)
    assert not ok_stale and "stale_" in reason, f"Expected stale rejection, got {(ok_stale, reason)}"

    fresh_tw = {
        "url": "https://x.com/github/status/2130398686069035060",
        "author": "GitHub",
        "handle": "github",
        "text": "Copilot Fusion Max ranks 1 on Terminal-Bench-Science 0.1 leaderboard with 78.1%",
        "created_at": "Wed Dec 09 14:20:00 +0000 2026",
    }
    ok_fresh, vdate = is_tweet_fresh(fresh_tw, target_date="2026-12-10", max_age_days=3)
    assert ok_fresh and vdate == "2026-12-09", f"Expected fresh accept, got {(ok_fresh, vdate)}"
    assert is_tweet_relevant({"brand": "GitHub", "title": "GitHub Copilot Fusion Max 登顶榜首"}, fresh_tw)
    assert not is_tweet_relevant({"brand": "Databricks", "title": "Databricks Agent Bricks Sandbox"}, fresh_tw)


def test_comment_chunk_splitting():
    lines = [f"{i:02d}:00 " + ("测试标题占位文字" * 6) for i in range(40)]
    chunks = _split_comment_chunks(lines, limit=1000)
    assert len(chunks) >= 2
    assert all(len("\n".join(c)) <= 1000 for c in chunks)


def test_leaderboard_live_fetch():
    lb = fetch_intelligence_index(top_n=10, root=ROOT)
    models = lb.get("models") or []
    assert len(models) == 10, f"Expected 10 leaderboard models, got {len(models)}"
    scores = [float(m["intelligenceIndex"]) for m in models]
    assert all(s > 0 for s in scores)
    assert scores == sorted(scores, reverse=True), "Leaderboard scores must be descending"
    assert all(m.get("name") and m.get("creator") for m in models)


def test_motion_kit_files_and_leaderboard_scene():
    required = [
        ROOT / "motion_kit" / "core" / "tokens.css",
        ROOT / "motion_kit" / "core" / "spring.js",
        ROOT / "motion_kit" / "components" / "chrome.js",
        ROOT / "motion_kit" / "components" / "liquid-glass.css",
        ROOT / "motion_kit" / "components" / "liquid-glass-intro.js",
        ROOT / "motion_kit" / "components" / "bento-grid.js",
        ROOT / "motion_kit" / "components" / "evidence-popup.js",
        ROOT / "motion_kit" / "components" / "leaderboard.js",
        ROOT / "motion_kit" / "deck-runtime.js",
    ]
    for p in required:
        assert p.exists(), f"Missing motion_kit file: {p}"
    ep_dir = ROOT / "episodes" / "2026-12-09-demo"
    built = json.loads((ep_dir / "out" / "episode.built.json").read_text(encoding="utf-8"))
    assert len((built.get("leaderboard") or {}).get("models") or []) >= 5
    html_text = (ep_dir / "out" / "index.html").read_text(encoding="utf-8")
    assert "LeaderboardScene" in html_text
    assert "Artificial Analysis" in html_text


def test_demo_episode_artifacts_and_qa():
    ep_dir = ROOT / "episodes" / "2026-12-09-demo"
    ep = json.loads((ep_dir / "episode.json").read_text(encoding="utf-8"))
    assert validate_episode(ep) == []

    qa_path = ep_dir / "out" / "qa.json"
    if qa_path.exists():
        qa = json.loads(qa_path.read_text(encoding="utf-8"))
        assert qa["ok"] is True, f"QA failed: {qa}"
        pub = publish_episode(ep_dir, dry_run=True, root=ROOT)
        assert pub["ok"] is True
        assert pub["cover43_size"][0] / pub["cover43_size"][1] >= 1.2


if __name__ == "__main__":
    passed = 0
    for name, fn in sorted(list(globals().items())):
        if name.startswith("test_") and callable(fn):
            fn()
            print(f"PASS  {name}")
            passed += 1
    print(f"\nALL {passed} TESTS PASSED!")
