"""Procedural Royalty-Free 48kHz Stereo WAV Synthesizer for AI Daily Broadcasts.

Generates:
  1. audio_kit/bgm/morning_lofi_110bpm_loop.wav (32 bars @ 110 BPM = 69.818s exact seamless loop)
     - Warm Rhodes electric piano (Gmaj7 -> A6 -> Bm7 -> Dmaj7)
     - Gentle nylon pluck arpeggio motif
     - Round sub-bass + soft lo-fi kick / brushed snare / shaker groove
     - Broadcast vocal-carve EQ filter (-3.5 dB @ 2.2 kHz, gentle 7.5 kHz warmth rolloff)
  2. audio_kit/bgm/morning_lofi_ambient_loop.wav (drifting pad + Rhodes loop for deep tech sections)
  3. audio_kit/sfx/*.wav (8 clean UI / transition / glass / CTA / sparkle sound effects)
"""
from __future__ import annotations

import math
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
BGM_DIR = ROOT / "bgm"
SFX_DIR = ROOT / "sfx"
SR = 48000


def write_stereo_wav(path: Path, left: np.ndarray, right: np.ndarray, peak_db: float = -3.0) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = float(max(np.max(np.abs(left)), np.max(np.abs(right)), 1e-9))
    target = 10.0 ** (peak_db / 20.0)
    gain = min(target / peak, 4.0) if peak > 0 else 1.0
    l = np.clip(left * gain, -0.98, 0.98)
    r = np.clip(right * gain, -0.98, 0.98)
    interleaved = np.empty(len(l) * 2, dtype=np.int16)
    interleaved[0::2] = (l * 32767.0).astype(np.int16)
    interleaved[1::2] = (r * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(interleaved.tobytes())


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def apply_biquad_eq(x: np.ndarray, f0: float, q: float, gain_db: float, kind: str = "peaking") -> np.ndarray:
    """Apply gentle frequency-domain EQ curve using power-of-2 FFT for 100x speedup."""
    n = len(x)
    n_fft = 1 << (n - 1).bit_length()
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    X = np.fft.rfft(x, n=n_fft)
    if kind == "lowpass":
        mag = 1.0 / np.sqrt(1.0 + (freqs / max(f0, 20.0)) ** 4)
    elif kind == "highpass":
        mag = 1.0 / np.sqrt(1.0 + (max(f0, 20.0) / np.maximum(freqs, 1.0)) ** 4)
    else:
        dist = (np.log2(np.maximum(freqs, 20.0) / f0)) * q
        db = gain_db * np.exp(-0.5 * dist * dist)
        mag = 10.0 ** (db / 20.0)
    return np.fft.irfft(X * mag, n=n_fft)[:n].astype(np.float32)


def synth_rhodes_note(freq: float, dur: float, vel: float = 0.7) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    attack = np.minimum(1.0, t / 0.012)
    body_env = np.exp(-t * 1.45)
    tine_env = np.exp(-t * 9.5)
    sig = (
        0.78 * np.sin(2 * np.pi * freq * t) * body_env
        + 0.16 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 2.8)
        + 0.12 * np.sin(2 * np.pi * freq * 4.0 * t) * tine_env
    )
    release = np.minimum(1.0, (dur - t) / 0.04)
    return (sig * attack * np.maximum(0.0, release) * vel).astype(np.float32)


def synth_pluck_note(freq: float, dur: float, vel: float = 0.45) -> np.ndarray:
    n = int(round(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    attack = np.minimum(1.0, t / 0.005)
    env = np.exp(-t * 5.2)
    sig = 0.72 * np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 8.0)
    return (sig * attack * env * vel).astype(np.float32)


def place_loop_wrapped(buf_l: np.ndarray, buf_r: np.ndarray, start_idx: int, sig: np.ndarray, pan: float = 0.0) -> None:
    """Wrap-around placement so bar 32 decays seamlessly into bar 1 with zero boundary click!"""
    total = len(buf_l)
    g_l = math.sqrt(0.5 * (1.0 - pan))
    g_r = math.sqrt(0.5 * (1.0 + pan))
    idx = (start_idx + np.arange(len(sig))) % total
    np.add.at(buf_l, idx, sig * g_l)
    np.add.at(buf_r, idx, sig * g_r)


def build_bgm_loops() -> None:
    bpm = 110.0
    beat_s = 60.0 / bpm
    bar_s = 4.0 * beat_s
    bars = 16  # 16 bars = 34.909s (repeated twice -> 32 bars = 69.818s)
    # Build 32 bars for richer A/B variation
    bars = 32
    total_samples = int(round(bars * bar_s * SR))
    l_ch = np.zeros(total_samples, dtype=np.float32)
    r_ch = np.zeros(total_samples, dtype=np.float32)
    l_amb = np.zeros(total_samples, dtype=np.float32)
    r_amb = np.zeros(total_samples, dtype=np.float32)

    # Chord progression in D Major / G Major (warm uplifting tech chillhop)
    # Gmaj7 -> A6 -> Bm7 -> Dmaj7 (4-bar cycle x 8)
    chords = [
        ("Gmaj7", 43, [55, 59, 62, 66, 69]),   # G2 bass + G3 B3 D4 F#4 A4
        ("A6",    45, [57, 61, 64, 66, 69]),   # A2 bass + A3 C#4 E4 F#4 A4
        ("Bm7",   47, [59, 62, 66, 69, 73]),   # B2 bass + B3 D4 F#4 A4 C#5
        ("Dmaj7", 50, [54, 57, 61, 64, 69]),   # D3 bass + F#3 A3 C#4 E4 A4
    ]
    rng = np.random.default_rng(20261209)

    for bar in range(bars):
        name, bass_midi, voicing = chords[bar % 4]
        bar_start = int(round(bar * bar_s * SR))
        # Subtle Rhodes comping: beat 1 (long) + beat 3.5 gentle anticipation on even bars
        hits = [(0.0, bar_s * 0.92, 0.24)]
        if bar % 2 == 1:
            hits.append((2.75 * beat_s, beat_s * 1.15, 0.14))
        for offset_s, dur_s, vel in hits:
            for k, m in enumerate(voicing):
                note = synth_rhodes_note(midi_to_hz(m), dur_s, vel * (0.95 - 0.07 * k))
                pan = -0.25 + 0.12 * k
                place_loop_wrapped(l_ch, r_ch, bar_start + int(round(offset_s * SR)), note, pan=pan)
                place_loop_wrapped(l_amb, r_amb, bar_start + int(round(offset_s * SR)), note * 0.95, pan=pan)

        # Warm round sub-bass on beat 1 & beat 2.5
        for b_off, b_dur, b_vel in [(0.0, beat_s * 2.2, 0.34), (2.5 * beat_s, beat_s * 1.3, 0.22)]:
            t_b = np.arange(int(round(b_dur * SR)), dtype=np.float32) / SR
            f_b = midi_to_hz(bass_midi)
            bass_sig = (
                0.85 * np.sin(2 * np.pi * f_b * t_b) + 0.15 * np.sin(2 * np.pi * 2 * f_b * t_b)
            ) * np.minimum(1.0, t_b / 0.015) * np.exp(-t_b * 1.4) * b_vel
            place_loop_wrapped(l_ch, r_ch, bar_start + int(round(b_off * SR)), bass_sig, pan=0.0)
            place_loop_wrapped(l_amb, r_amb, bar_start + int(round(b_off * SR)), bass_sig * 0.7, pan=0.0)

        # Gentle nylon pluck arpeggio in B-section (bars 8..23 and 24..31)
        if bar >= 4:
            arp_steps = [0.5, 1.5, 2.25, 3.0, 3.5]
            for j, st in enumerate(arp_steps):
                m_note = voicing[(j + bar) % len(voicing)] + 12
                plk = synth_pluck_note(midi_to_hz(m_note), 0.55, vel=0.12)
                place_loop_wrapped(l_ch, r_ch, bar_start + int(round(st * beat_s * SR)), plk, pan=0.28 if j % 2 == 0 else -0.28)

        # Lo-Fi soft drum groove (kick on 1, 2.5; brushed rim/snare on 2, 4; 8th shaker)
        for k_off in (0.0, 2.5 * beat_s):
            tk = np.arange(int(0.18 * SR), dtype=np.float32) / SR
            f_env = 48.0 + 72.0 * np.exp(-tk * 38.0)
            kick = np.sin(2 * np.pi * np.cumsum(f_env) / SR) * np.exp(-tk * 16.0) * 0.28
            place_loop_wrapped(l_ch, r_ch, bar_start + int(round(k_off * SR)), kick, pan=0.0)

        for s_off in (1.0 * beat_s, 3.0 * beat_s):
            ts = np.arange(int(0.11 * SR), dtype=np.float32) / SR
            noise = rng.normal(0, 1, len(ts)).astype(np.float32)
            snare = (0.35 * np.sin(2 * np.pi * 195 * ts) * np.exp(-ts * 32.0) + 0.65 * noise * np.exp(-ts * 28.0)) * 0.13
            place_loop_wrapped(l_ch, r_ch, bar_start + int(round(s_off * SR)), snare, pan=0.08)

        for h_idx in range(8):
            h_off = h_idx * 0.5 * beat_s
            th = np.arange(int(0.045 * SR), dtype=np.float32) / SR
            shaker = rng.normal(0, 1, len(th)).astype(np.float32) * np.exp(-th * 95.0) * (0.045 if h_idx % 2 == 0 else 0.025)
            place_loop_wrapped(l_ch, r_ch, bar_start + int(round(h_off * SR)), shaker, pan=-0.18 if h_idx % 2 == 0 else 0.18)

    # Apply broadcast vocal-space EQ carve & warm lowpass (single combined spectral pass!)
    for idx in range(2):
        sig = l_ch if idx == 0 else r_ch
        sig = apply_biquad_eq(sig, f0=38.0, q=0.7, gain_db=0.0, kind="highpass")
        sig = apply_biquad_eq(sig, f0=2300.0, q=1.2, gain_db=-3.5, kind="peaking")
        sig = apply_biquad_eq(sig, f0=7800.0, q=0.7, gain_db=0.0, kind="lowpass")
        if idx == 0:
            l_ch = sig
        else:
            r_ch = sig

        sig_a = l_amb if idx == 0 else r_amb
        sig_a = apply_biquad_eq(sig_a, f0=38.0, q=0.7, gain_db=0.0, kind="highpass")
        sig_a = apply_biquad_eq(sig_a, f0=2300.0, q=1.2, gain_db=-3.5, kind="peaking")
        sig_a = apply_biquad_eq(sig_a, f0=7800.0, q=0.7, gain_db=0.0, kind="lowpass")
        if idx == 0:
            l_amb = sig_a
        else:
            r_amb = sig_a

    write_stereo_wav(BGM_DIR / "morning_lofi_110bpm_loop.wav", l_ch, r_ch, peak_db=-4.0)
    write_stereo_wav(BGM_DIR / "morning_lofi_ambient_loop.wav", l_amb, r_amb, peak_db=-5.0)


def build_sfx_pack() -> None:
    rng = np.random.default_rng(42)

    # 1. intro_chime: crystal glass bell two-note D5 -> A5
    t = np.arange(int(0.85 * SR), dtype=np.float32) / SR
    c1 = np.sin(2 * np.pi * midi_to_hz(74) * t) * np.exp(-t * 5.0) * np.minimum(1.0, t / 0.008)
    t2 = np.maximum(0.0, t - 0.14)
    mask2 = (t >= 0.14).astype(np.float32)
    c2 = (np.sin(2 * np.pi * midi_to_hz(81) * t2) + 0.25 * np.sin(2 * np.pi * midi_to_hz(93) * t2)) * np.exp(-t2 * 4.2) * np.minimum(1.0, t2 / 0.008) * mask2
    write_stereo_wav(SFX_DIR / "intro_chime.wav", 0.55 * c1 + 0.45 * c2, 0.45 * c1 + 0.55 * c2, peak_db=-6.0)

    # 2. glass_ripple: soft liquid water-glass shimmer
    t = np.arange(int(0.45 * SR), dtype=np.float32) / SR
    f_sweep = 620.0 + 380.0 * (1.0 - np.exp(-t * 14.0))
    rip = np.sin(2 * np.pi * np.cumsum(f_sweep) / SR) * np.exp(-t * 11.0) * np.minimum(1.0, t / 0.01)
    write_stereo_wav(SFX_DIR / "glass_ripple.wav", rip, rip * 0.92, peak_db=-8.0)

    # 3. page_slide: silky filtered air whoosh (0.36s)
    t = np.arange(int(0.36 * SR), dtype=np.float32) / SR
    env = np.sin(np.pi * t / 0.36) ** 1.6
    n = rng.normal(0, 1, len(t)).astype(np.float32)
    # Band-limit to warm airy 300-1800 Hz
    n = apply_biquad_eq(n, 320.0, 0.7, 0.0, "highpass")
    n = apply_biquad_eq(n, 1650.0, 0.7, 0.0, "lowpass") * env
    write_stereo_wav(SFX_DIR / "page_slide.wav", n, np.roll(n, 140), peak_db=-9.0)

    # 4. card_pop_in: crisp wooden/bubble pop (0.16s)
    t = np.arange(int(0.16 * SR), dtype=np.float32) / SR
    f_p = 320.0 + 540.0 * np.exp(-t * 48.0)
    pop_in = np.sin(2 * np.pi * np.cumsum(f_p) / SR) * np.exp(-t * 28.0) * np.minimum(1.0, t / 0.004)
    write_stereo_wav(SFX_DIR / "card_pop_in.wav", pop_in, pop_in, peak_db=-7.0)

    # 5. card_pop_out: downward soft pop (0.14s)
    t = np.arange(int(0.14 * SR), dtype=np.float32) / SR
    f_po = 520.0 * np.exp(-t * 18.0) + 180.0
    pop_out = np.sin(2 * np.pi * np.cumsum(f_po) / SR) * np.exp(-t * 32.0) * np.minimum(1.0, t / 0.004)
    write_stereo_wav(SFX_DIR / "card_pop_out.wav", pop_out, pop_out, peak_db=-9.0)

    # 6. highlight_sweep: gentle highlighter brush tick (0.22s)
    t = np.arange(int(0.22 * SR), dtype=np.float32) / SR
    ns = rng.normal(0, 1, len(t)).astype(np.float32)
    ns = apply_biquad_eq(ns, 1100.0, 1.5, 4.0, "peaking")
    ns = apply_biquad_eq(ns, 2800.0, 0.7, 0.0, "lowpass") * np.sin(np.pi * t / 0.22)
    write_stereo_wav(SFX_DIR / "highlight_sweep.wav", ns, ns, peak_db=-12.0)

    # 7. cta_click: clean modern UI button click (0.09s)
    t = np.arange(int(0.09 * SR), dtype=np.float32) / SR
    clk = (np.sin(2 * np.pi * 1180 * t) + 0.5 * np.sin(2 * np.pi * 2360 * t)) * np.exp(-t * 75.0)
    write_stereo_wav(SFX_DIR / "cta_click.wav", clk, clk, peak_db=-7.0)

    # 8. outro_sparkle: uplifting D-major pentatonic arpeggio chime (1.2s)
    t = np.arange(int(1.25 * SR), dtype=np.float32) / SR
    sl = np.zeros_like(t)
    sr_arr = np.zeros_like(t)
    for k, m in enumerate([74, 78, 81, 86, 93]):  # D5 F#5 A5 D6 A6
        off = k * 0.095
        tk = np.maximum(0.0, t - off)
        mask = (t >= off).astype(np.float32)
        tone = np.sin(2 * np.pi * midi_to_hz(m) * tk) * np.exp(-tk * 4.5) * np.minimum(1.0, tk / 0.006) * mask
        pan = -0.35 + 0.175 * k
        sl += tone * math.sqrt(0.5 * (1.0 - pan))
        sr_arr += tone * math.sqrt(0.5 * (1.0 + pan))
    write_stereo_wav(SFX_DIR / "outro_sparkle.wav", sl, sr_arr, peak_db=-6.0)


def main() -> None:
    build_bgm_loops()
    build_sfx_pack()
    print("[audio_kit] Generated 2 BGM loops + 8 SFX WAV files in", ROOT)


if __name__ == "__main__":
    main()
