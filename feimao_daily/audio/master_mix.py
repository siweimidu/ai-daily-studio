"""Broadcast Audio Mastering: NumPy Voice Placement + Dynamic BGM Ducking + SFX + EBU R128 (-16 LUFS)."""
from __future__ import annotations

import json
import re
import subprocess
import wave
from pathlib import Path
from typing import Any

import numpy as np

from ..config import ROOT, find_ffmpeg, load_config
from ..util import read_json

SR = 48000


def _load_wav_stereo(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as w:
        ch = w.getnchannels()
        rate = w.getframerate()
        raw = w.readframes(w.getnframes())
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        stereo = np.stack([x, x], axis=1)
    else:
        stereo = x.reshape(-1, ch)[:, :2]
    if rate != SR and len(stereo) > 1:
        n_new = int(round(len(stereo) * SR / rate))
        t_old = np.linspace(0.0, 1.0, len(stereo), endpoint=False)
        t_new = np.linspace(0.0, 1.0, n_new, endpoint=False)
        l = np.interp(t_new, t_old, stereo[:, 0])
        r = np.interp(t_new, t_old, stereo[:, 1])
        stereo = np.stack([l, r], axis=1).astype(np.float32)
    return stereo


def _write_wav_stereo(path: Path, stereo: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(stereo, -0.99, 0.99) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def _place(buf: np.ndarray, sig: np.ndarray, start_sample: int, gain: float = 1.0) -> None:
    if start_sample >= len(buf) or start_sample + len(sig) <= 0:
        return
    src_s = max(0, -start_sample)
    dst_s = max(0, start_sample)
    length = min(len(sig) - src_s, len(buf) - dst_s)
    if length > 0:
        buf[dst_s : dst_s + length] += sig[src_s : src_s + length] * gain


def _measure_loudnorm(wav_path: Path, target_lufs: float, target_tp: float, ffmpeg_bin: str) -> dict[str, Any]:
    r = subprocess.run(
        [
            ffmpeg_bin, "-hide_banner", "-nostdin", "-i", str(wav_path),
            "-af", f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=7:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    m = re.search(r"\{[\s\S]*?\}", r.stderr or "")
    if m:
        try:
            return json.loads(m.group(0))
        except Exception:
            pass
    return {}


def master_episode_audio(ep_dir: Path, root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    ffmpeg_bin = find_ffmpeg(r)
    out_dir = ep_dir / "out"

    tl = read_json(out_dir / "timeline.json")
    manifest = read_json(out_dir / "voice-manifest.json")
    if not tl or not manifest:
        raise RuntimeError("Missing timeline.json or voice-manifest.json")

    total_ms = int(tl["totalMs"])
    n_samples = int(round((total_ms / 1000.0) * SR))

    voice_buf = np.zeros((n_samples, 2), dtype=np.float32)
    speech_mask = np.zeros(n_samples, dtype=np.float32)

    for cue in manifest.get("cues") or []:
        f = out_dir / cue["file"]
        if not f.exists():
            continue
        sig = _load_wav_stereo(f)
        s0 = int(round((cue["atMs"] / 1000.0) * SR))
        _place(voice_buf, sig, s0, gain=1.0)
        e0 = min(n_samples, s0 + len(sig))
        if e0 > s0:
            speech_mask[max(0, s0) : e0] = 1.0

    # Smooth sidechain envelope on BGM: -24 dB under speech, -14 dB during gaps
    win = int(SR * 0.18)
    kernel = np.ones(win, dtype=np.float32) / win
    smooth_speech = np.convolve(speech_mask, kernel, mode="same")
    duck_under = 10.0 ** (float(cfg.get("mix.bgm_under_voice_db", -24.0)) / 20.0)
    duck_pause = 10.0 ** (float(cfg.get("mix.bgm_pause_db", -14.0)) / 20.0)
    bgm_env = duck_pause * (1.0 - smooth_speech) + duck_under * smooth_speech

    # Fade out BGM gently over final 1.2s
    fade_n = min(n_samples, int(SR * 1.2))
    if fade_n > 0:
        bgm_env[-fade_n:] *= np.linspace(1.0, 0.15, fade_n, dtype=np.float32)

    bgm_path = cfg.path_of("mix.bgm_loop", "audio_kit/bgm/morning_lofi_110bpm_loop.wav")
    bgm_buf = np.zeros((n_samples, 2), dtype=np.float32)
    if bgm_path.exists():
        loop = _load_wav_stereo(bgm_path)
        pos = 0
        while pos < n_samples:
            take = min(len(loop), n_samples - pos)
            bgm_buf[pos : pos + take] = loop[:take]
            pos += take
        bgm_buf *= bgm_env[:, None]

    # Timeline-aligned SFX
    sfx_dir = r / "audio_kit" / "sfx"
    sfx_buf = np.zeros((n_samples, 2), dtype=np.float32)
    sfx_cache: dict[str, np.ndarray] = {}

    def _sfx(name: str) -> np.ndarray | None:
        if name not in sfx_cache:
            p = sfx_dir / f"{name}.wav"
            if p.exists():
                sfx_cache[name] = _load_wav_stereo(p)
            else:
                return None
        return sfx_cache[name]

    if (s := _sfx("intro_chime")) is not None:
        _place(sfx_buf, s, int(0.05 * SR), gain=0.22)

    for seg in tl.get("segments") or []:
        st_s = seg["startMs"] / 1000.0
        if seg["type"] == "news":
            if (s := _sfx("page_slide")) is not None:
                _place(sfx_buf, s, int(st_s * SR), gain=0.24)
            for p in seg.get("popups") or []:
                ps = (seg["startMs"] + p["startMs"]) / 1000.0
                pe = (seg["startMs"] + p["endMs"]) / 1000.0
                if (si := _sfx("card_pop_in")) is not None:
                    _place(sfx_buf, si, int(ps * SR), gain=0.22)
                if (so := _sfx("card_pop_out")) is not None:
                    _place(sfx_buf, so, int(max(0.0, pe - 0.14) * SR), gain=0.18)
        elif seg["type"] in ("outro", "leaderboard"):
            if (sp_in := _sfx("page_slide")) is not None:
                _place(sfx_buf, sp_in, int(st_s * SR), gain=0.22)
            if (sc := _sfx("cta_click")) is not None:
                _place(sfx_buf, sc, int((st_s + 3.60) * SR), gain=0.26)
                _place(sfx_buf, sc, int((st_s + 4.55) * SR), gain=0.26)
            if (sp := _sfx("outro_sparkle")) is not None:
                _place(sfx_buf, sp, int((st_s + 4.95) * SR), gain=0.25)

    pre_wav = out_dir / "narration_pre.wav"
    final_wav = out_dir / "narration.wav"
    _write_wav_stereo(pre_wav, voice_buf + bgm_buf + sfx_buf)

    target_lufs = float(cfg.get("mix.target_lufs", -16.0))
    target_tp = float(cfg.get("mix.target_tp", -1.8))
    stats = _measure_loudnorm(pre_wav, target_lufs, target_tp, ffmpeg_bin)

    if stats.get("input_i") is not None:
        flt = (
            f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=7:"
            f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
            f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
            f"offset={stats['target_offset']}:linear=true"
        )
    else:
        flt = f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=7"

    subprocess.run(
        [ffmpeg_bin, "-y", "-v", "error", "-i", str(pre_wav), "-af", flt, "-ar", str(SR), "-ac", "2", "-sample_fmt", "s16", str(final_wav)],
        check=True,
    )
    pre_wav.unlink(missing_ok=True)
    post = _measure_loudnorm(final_wav, target_lufs, target_tp, ffmpeg_bin)
    return {
        "ok": final_wav.exists(),
        "file": str(final_wav),
        "duration_s": round(n_samples / SR, 3),
        "target_lufs": target_lufs,
        "measured_lufs": float(post["input_i"]) if post.get("input_i") else None,
        "measured_tp": float(post["input_tp"]) if post.get("input_tp") else None,
    }
