"""Concurrent TTS Engine (Bailian -> Edge-TTS 12x parallel) + SHA-256 Cache + SRT & Timeline Alignment."""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import subprocess
import urllib.request
import wave
from pathlib import Path
from typing import Any

from ..config import ROOT, find_ffmpeg, find_ffprobe, load_config
from ..script.lint import sanitize_subtitle_text
from ..util import read_json, write_json


def _wav_duration(path: Path) -> float:
    if not path.exists():
        return 0.0
    try:
        with wave.open(str(path), "rb") as w:
            return w.getnframes() / float(w.getframerate() or 48000)
    except Exception:
        return 0.0


def _to_wav_48k_mono(src: Path, dst: Path, ffmpeg_bin: str) -> float:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [ffmpeg_bin, "-y", "-v", "error", "-i", str(src), "-ac", "1", "-ar", "48000", "-sample_fmt", "s16", str(dst)],
        check=True,
    )
    return _wav_duration(dst)


def _detect_http_proxy() -> str | None:
    for k in ("HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"):
        v = (os.environ.get(k) or "").strip()
        if v:
            return v
    proxies = urllib.request.getproxies()
    for k in ("https", "http"):
        v = (proxies.get(k) or "").strip()
        if v:
            return v
    return None


def _windows_sapi_fallback(text: str, out_wav: Path) -> bool:
    """Offline Windows System.Speech fallback when speech.platform.bing.com is unreachable."""
    if os.name != "nt":
        return False
    try:
        out_wav.parent.mkdir(parents=True, exist_ok=True)
        safe_txt = text.replace("'", "''").replace("\r", " ").replace("\n", " ")
        safe_out = str(out_wav).replace("'", "''")
        ps = (
            "Add-Type -AssemblyName System.Speech; "
            "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            "$zh = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'zh*' } | Select-Object -First 1; "
            "if ($zh) { $s.SelectVoice($zh.VoiceInfo.Name) }; "
            "$s.Rate = 2; "
            f"$s.SetOutputToWaveFile('{safe_out}'); "
            f"$s.Speak('{safe_txt}'); "
            "$s.Dispose();"
        )
        r = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps],
            capture_output=True, timeout=30,
        )
        return r.returncode == 0 and out_wav.exists() and out_wav.stat().st_size > 1024
    except Exception:
        return False


async def _edge_synth_one(text: str, voice: str, rate: str, volume: str, out_mp3: Path) -> bool:
    import edge_tts

    proxy = _detect_http_proxy()
    attempts: list[str | None] = [proxy, None, proxy, None] if proxy else [None, None, None]
    last_err: Exception | None = None
    for idx, px in enumerate(attempts):
        try:
            kwargs: dict[str, Any] = {"text": text, "voice": voice, "rate": rate, "volume": volume}
            if px:
                kwargs["proxy"] = px
            comm = edge_tts.Communicate(**kwargs)
            await asyncio.wait_for(comm.save(str(out_mp3)), timeout=22.0)
            if out_mp3.exists() and out_mp3.stat().st_size > 512:
                return True
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(0.5 * (idx + 1))
    if last_err:
        print(f"[tts] edge-tts unreachable ({last_err}), switching to local Windows SAPI fallback", flush=True)
    return False


def _bailian_synth_one(text: str, key: str, model: str, voice: str, rate: float, volume: int, out_mp3: Path) -> bool:
    if not key:
        return False
    try:
        payload = {
            "model": model,
            "input": {"text": text},
            "parameters": {"voice": voice, "speech_rate": rate, "volume": volume, "format": "mp3"},
        }
        req = urllib.request.Request(
            "https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=25) as r:
            body = json.loads(r.read().decode("utf-8", "replace"))
        audio_url = ((body.get("output") or {}).get("audio") or {}).get("url")
        if not audio_url:
            return False
        with urllib.request.urlopen(audio_url, timeout=25) as ar:
            out_mp3.write_bytes(ar.read())
        return out_mp3.exists() and out_mp3.stat().st_size > 512
    except Exception:
        return False


def _fmt_srt_time(ms: int) -> str:
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d},{rem:03d}"


def synthesize_episode_tts(ep_dir: Path, episode: dict[str, Any], root: Path | None = None) -> dict[str, Any]:
    """Synthesize every intro/news/outro cue, update exact timestamps in `episode` & emit `voice-manifest.json` + `.srt`."""
    r = Path(root or ROOT)
    cfg = load_config(r)
    ffmpeg_bin = find_ffmpeg(r)
    out_dir = ep_dir / "out"
    voice_dir = out_dir / "voice"
    voice_dir.mkdir(parents=True, exist_ok=True)

    bailian_secret = read_json(r / "secrets" / "bailian-tts.json", {}) or {}
    bailian_key = os.environ.get("BAILIAN_API_KEY") or bailian_secret.get("api_key") or ""
    bailian_model = bailian_secret.get("model") or cfg.get("bailian.model") or "qwen-audio-3.1-tts-flash"
    bailian_voice = bailian_secret.get("voice") or cfg.get("bailian.voice") or "longanlingxin_v3.1"
    bailian_rate = float(bailian_secret.get("rate") or cfg.get("bailian.rate") or 1.35)
    bailian_vol = int(bailian_secret.get("volume") or cfg.get("bailian.volume") or 100)

    edge_voice = str(cfg.get("edge.voice") or "zh-CN-YunyangNeural")
    edge_rate = str(cfg.get("edge.rate") or "+32%")
    edge_vol = str(cfg.get("edge.volume") or "+100%")

    # Collect all cue tasks
    tasks: list[dict[str, Any]] = []
    for idx, c in enumerate(episode.get("introCues") or []):
        tasks.append({"group": "intro", "cue": c, "key": f"intro_{idx:02d}"})
    for ni, n in enumerate(episode.get("news") or []):
        for ci, c in enumerate(n.get("cues") or []):
            tasks.append({"group": n["id"], "cue": c, "key": f"{n['id']}_c{ci:02d}"})
    for idx, c in enumerate(episode.get("outroCues") or []):
        tasks.append({"group": "outro", "cue": c, "key": f"outro_{idx:02d}"})

    async def _run_all():
        sem = asyncio.Semaphore(4)

        async def _worker(t: dict[str, Any]) -> None:
            spoken = str(t["cue"].get("spokenText") or t["cue"].get("text") or "").strip()
            sig = hashlib.sha256(f"{spoken}|{edge_voice}|{edge_rate}|{bailian_voice}".encode("utf-8")).hexdigest()[:16]
            wav_path = voice_dir / f"{t['key']}_{sig}.wav"
            if wav_path.exists() and _wav_duration(wav_path) >= 0.25:
                t["file"] = wav_path
                t["duration"] = _wav_duration(wav_path)
                t["provider"] = "cache"
                return
            mp3_tmp = voice_dir / f"{t['key']}_{sig}.mp3"
            sapi_tmp = voice_dir / f"{t['key']}_{sig}_sapi.wav"
            async with sem:
                ok_bailian = False
                if bailian_key and "YOUR_" not in bailian_key:
                    ok_bailian = await asyncio.to_thread(
                        _bailian_synth_one, spoken, bailian_key, bailian_model, bailian_voice, bailian_rate, bailian_vol, mp3_tmp
                    )
                provider = "bailian" if ok_bailian else "edge"
                src_audio = mp3_tmp
                if not ok_bailian:
                    ok_edge = await _edge_synth_one(spoken, edge_voice, edge_rate, edge_vol, mp3_tmp)
                    if not ok_edge:
                        ok_sapi = await asyncio.to_thread(_windows_sapi_fallback, spoken, sapi_tmp)
                        if not ok_sapi:
                            raise RuntimeError(f"All TTS providers failed for cue {t['key']}")
                        provider = "windows-sapi"
                        src_audio = sapi_tmp
                dur = await asyncio.to_thread(_to_wav_48k_mono, src_audio, wav_path, ffmpeg_bin)
                mp3_tmp.unlink(missing_ok=True)
                sapi_tmp.unlink(missing_ok=True)
                t["file"] = wav_path
                t["duration"] = dur
                t["provider"] = provider

        await asyncio.gather(*(_worker(t) for t in tasks))

    asyncio.run(_run_all())

    # Pack exact sequential cue timing & deterministic timeline segments
    manifest_cues: list[dict[str, Any]] = []
    segments: list[dict[str, Any]] = []
    srt_lines: list[str] = []
    srt_idx = 1
    cursor_ms = 0

    def _layout_cues(cue_list: list[dict[str, Any]], seg_start_ms: int, lead_pad_ms: int, gap_ms: int, tail_pad_ms: int) -> int:
        nonlocal srt_idx
        local = lead_pad_ms
        for c in cue_list:
            matched = next(t for t in tasks if t["cue"] is c)
            dur_ms = max(450, int(round(matched["duration"] * 1000)))
            c["startMs"] = local
            c["endMs"] = local + dur_ms
            abs_s = seg_start_ms + local
            abs_e = abs_s + dur_ms
            clean_disp = sanitize_subtitle_text(c.get("text") or "")
            c["text"] = clean_disp
            manifest_cues.append({
                "key": matched["key"],
                "group": matched["group"],
                "file": str(matched["file"].relative_to(out_dir)),
                "atMs": abs_s,
                "duration": round(matched["duration"], 4),
                "text": clean_disp,
                "spokenText": c.get("spokenText") or "",
                "provider": matched["provider"],
            })
            srt_lines.append(f"{srt_idx}\n{_fmt_srt_time(abs_s)} --> {_fmt_srt_time(abs_e)}\n{clean_disp}\n")
            srt_idx += 1
            local += dur_ms + gap_ms
        return max(local - gap_ms + tail_pad_ms, 1200)

    # 1. Intro (minimum 6.8s so Liquid Glass assembly breathes smoothly!)
    intro_cues = episode.get("introCues") or []
    intro_dur_ms = max(6800, _layout_cues(intro_cues, cursor_ms, lead_pad_ms=650, gap_ms=320, tail_pad_ms=650))
    segments.append({
        "id": "intro", "type": "intro", "startMs": cursor_ms, "endMs": cursor_ms + intro_dur_ms,
        "category": None, "cues": intro_cues,
    })
    cursor_ms += intro_dur_ms

    # 2. News items
    for ni, n in enumerate(episode.get("news") or []):
        cues = n.get("cues") or []
        seg_dur = _layout_cues(cues, cursor_ms, lead_pad_ms=520, gap_ms=260, tail_pad_ms=480)
        # Re-align popups cleanly to the second half of the item duration if relative/unaligned
        # Also promote cue-level `c["popup"]` dicts if segment-level `popups` was omitted
        pops = list(n.get("popups") or [])
        if not pops:
            for c in cues:
                if isinstance(c.get("popup"), dict):
                    c_start = int(c.get("startMs") or 0)
                    c_end = int(c.get("endMs") or (c_start + 1200))
                    pops.append({
                        "startMs": c_start + 120,
                        "endMs": max(c_start + 700, c_end - 120),
                        "evidence": c["popup"],
                    })
        elif pops:
            n_pops = len(pops)
            win_start = min(int(seg_dur * 0.34), cues[min(1, len(cues) - 1)]["startMs"])
            win_total = max(1800, seg_dur - win_start - 360)
            slice_ms = win_total // n_pops
            for pi, p in enumerate(pops):
                if p.get("startMs") is None or p.get("endMs") is None:
                    p["startMs"] = win_start + pi * slice_ms
                    p["endMs"] = win_start + (pi + 1) * slice_ms - 120
        segments.append({
            "id": n["id"], "type": "news", "newsIndex": ni,
            "brand": n.get("brand") or "", "shortLabel": n.get("shortLabel") or n.get("brand") or "",
            "category": n.get("category") or "要闻", "mood": n.get("mood") or "talk_nod",
            "startMs": cursor_ms, "endMs": cursor_ms + seg_dur,
            "cues": cues, "popups": pops,
        })
        cursor_ms += seg_dur

    # 3. Final Leaderboard & Goodbye Segment (minimum 6.8s so Top-10 bars + Like/Follow + Claude goodbye finishes smoothly)
    outro_cues = episode.get("outroCues") or []
    outro_dur_ms = max(6800, _layout_cues(outro_cues, cursor_ms, lead_pad_ms=420, gap_ms=280, tail_pad_ms=950))
    segments.append({
        "id": "leaderboard", "type": "leaderboard", "startMs": cursor_ms, "endMs": cursor_ms + outro_dur_ms,
        "category": "模型榜", "shortLabel": "模型榜", "mood": "outro_bye", "cues": outro_cues,
    })
    cursor_ms += outro_dur_ms

    timeline = {"totalMs": cursor_ms, "totalSeconds": round(cursor_ms / 1000.0, 3), "segments": segments}
    episode["timeline"] = timeline

    manifest = {"totalMs": cursor_ms, "totalSeconds": timeline["totalSeconds"], "cues": manifest_cues}
    write_json(out_dir / "voice-manifest.json", manifest)
    write_json(out_dir / "timeline.json", timeline)
    (out_dir / "subtitles.srt").write_text("\n".join(srt_lines), encoding="utf-8")
    return manifest
