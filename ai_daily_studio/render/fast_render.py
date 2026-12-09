"""Blazing-Fast Segment-Parallel Chromium CDP + FFmpeg Pipe Video Renderer.

Architecture:
  - Drives `out/index.html` via `window.AIDailyDeck.seek(ms)` over Chrome DevTools WebSocket (`Page.captureScreenshot`).
  - Splits timeline into `workers` frame chunks, each piping raw JPEG frames directly into FFmpeg
    (`h264_nvenc -preset p1` when NVENC GPU is available, or `libx264 -preset veryfast` on Cloud CPU).
  - Caches rendered output via SHA-256 stamp (`index.html + timeline + narration.wav + render params`).
  - Losslessly concatenates ordered chunks (`-c:v copy`) and muxes mastered AAC 192k audio (`-movflags +faststart`).
"""
from __future__ import annotations

import base64
import hashlib
import json
import math
import os
import socket
import struct
import subprocess
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

from ..config import ROOT, find_chrome, find_ffmpeg, load_config
from ..util import read_json


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class _MiniWS:
    """Minimal zero-dependency RFC-6455 WebSocket client for localhost Chrome DevTools CDP."""

    def __init__(self, ws_url: str, timeout: float = 30.0) -> None:
        assert ws_url.startswith("ws://")
        rest = ws_url[5:]
        host_port, path = rest.split("/", 1)
        host, port_s = host_port.split(":")
        self.sock = socket.create_connection((host, int(port_s)), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        req = (
            f"GET /{path} HTTP/1.1\r\n"
            f"Host: {host_port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode("ascii"))
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        self._msg_id = 0

    def _send_text(self, text: str) -> None:
        payload = text.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        n = len(payload)
        if n < 126:
            header.append(0x80 | n)
        elif n < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", n))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", n))
        header.extend(mask)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(header) + masked)

    def _recv_exact(self, n: int) -> bytes:
        chunks = bytearray()
        while len(chunks) < n:
            part = self.sock.recv(n - len(chunks))
            if not part:
                raise EOFError("CDP WebSocket closed")
            chunks.extend(part)
        return bytes(chunks)

    def _recv_frame(self) -> tuple[int, bytes]:
        parts: list[bytes] = []
        first_op = 1
        while True:
            b1, b2 = self._recv_exact(2)
            fin = (b1 & 0x80) != 0
            op = b1 & 0x0F
            if op in (8, 9, 10):
                length = b2 & 0x7F
                if length == 126:
                    (length,) = struct.unpack("!H", self._recv_exact(2))
                elif length == 127:
                    (length,) = struct.unpack("!Q", self._recv_exact(8))
                masked = (b2 & 0x80) != 0
                mask = self._recv_exact(4) if masked else b""
                data = self._recv_exact(length)
                if masked:
                    data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
                return op, data
            if op != 0:
                first_op = op
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F
            if length == 126:
                (length,) = struct.unpack("!H", self._recv_exact(2))
            elif length == 127:
                (length,) = struct.unpack("!Q", self._recv_exact(8))
            mask = self._recv_exact(4) if masked else b""
            data = self._recv_exact(length)
            if masked:
                data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
            parts.append(data)
            if fin:
                return first_op, b"".join(parts)

    def call(self, method: str, params: dict[str, Any] | None = None) -> Any:
        self._msg_id += 1
        cid = self._msg_id
        self._send_text(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            op, data = self._recv_frame()
            if op == 8:
                raise EOFError("CDP closed")
            if op == 9:
                # Ping -> Pong
                self.sock.sendall(bytes([0x8A, 0x80]) + os.urandom(4))
                continue
            if op != 1:
                continue
            msg = json.loads(data.decode("utf-8", "replace"))
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP {method} error: {msg['error']}")
                return msg.get("result") or {}

    def js(self, expr: str) -> Any:
        res = self.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
        if "exceptionDetails" in res:
            raise RuntimeError(f"JS error: {res['exceptionDetails']}")
        return (res.get("result") or {}).get("value")

    def close(self) -> None:
        try:
            self.sock.close()
        except Exception:
            pass


class _HeadlessChrome:
    def __init__(self, chrome_bin: str) -> None:
        self.chrome_bin = chrome_bin
        self.port = 0
        self.user_dir = Path(tempfile.mkdtemp(prefix="aidaily_cdp_"))
        self.proc: subprocess.Popen | None = None
        self.ws: _MiniWS | None = None

    def __enter__(self) -> "_HeadlessChrome":
        cmd = [
            self.chrome_bin,
            "--headless=new",
            f"--user-data-dir={self.user_dir}",
            "--remote-debugging-port=0",
            "--no-first-run",
            "--no-default-browser-check",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--hide-scrollbars",
            "--mute-audio",
            "--force-device-scale-factor=1",
            "--disable-extensions",
            "--disable-notifications",
            "--force-color-profile=srgb",
            "--allow-file-access-from-files",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            "--window-size=1920,1080",
            "about:blank",
        ]
        kw: dict[str, Any] = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL}
        if os.name == "nt":
            kw["creationflags"] = 0x08000000
        self.proc = subprocess.Popen(cmd, **kw)

        port_file = self.user_dir / "DevToolsActivePort"
        deadline = time.time() + 25.0
        while time.time() < deadline:
            if port_file.exists():
                try:
                    line0 = port_file.read_text(encoding="utf-8").splitlines()[0].strip()
                    if line0.isdigit():
                        self.port = int(line0)
                        break
                except Exception:
                    pass
            time.sleep(0.05)
        if not self.port:
            raise RuntimeError("Headless Chrome failed to emit DevToolsActivePort")

        ws_url = None
        while time.time() < deadline:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json/list", timeout=2.0) as r:
                    tabs = json.loads(r.read().decode("utf-8"))
                page = next((t for t in tabs if t.get("type") == "page" and t.get("webSocketDebuggerUrl")), None)
                if page:
                    ws_url = page["webSocketDebuggerUrl"]
                    break
            except Exception:
                time.sleep(0.05)
        if not ws_url:
            raise RuntimeError("Headless Chrome CDP page target not found")
        self.ws = _MiniWS(ws_url, timeout=60.0)
        self.ws.call("Page.enable")
        self.ws.call("Runtime.enable")
        self.ws.call("Emulation.setDeviceMetricsOverride", {"width": 1920, "height": 1080, "deviceScaleFactor": 1, "mobile": False})
        return self

    def __exit__(self, *args) -> None:
        if self.ws:
            try:
                self.ws.call("Browser.close")
            except Exception:
                pass
            self.ws.close()
        if self.proc:
            try:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/F", "/T", "/PID", str(self.proc.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=5)
                else:
                    self.proc.kill()
                    self.proc.wait(timeout=3)
            except Exception:
                pass
        try:
            import shutil
            shutil.rmtree(self.user_dir, ignore_errors=True)
        except Exception:
            pass


def detect_encoder(ffmpeg_bin: str, preferred: str = "auto") -> str:
    if preferred != "auto":
        return preferred
    try:
        r = subprocess.run(
            [
                ffmpeg_bin, "-hide_banner", "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=256x256:d=0.1",
                "-c:v", "h264_nvenc", "-f", "null", "-",
            ],
            capture_output=True, timeout=6,
        )
        if r.returncode == 0:
            return "h264_nvenc"
    except Exception:
        pass
    return "libx264"


def _render_chunk(index_html: Path, start_frame: int, end_frame: int, fps: int,
                  part_mp4: Path, chrome_bin: str, ffmpeg_bin: str,
                  encoder: str, jpeg_q: int, crf: int, nvenc_preset: str, x264_preset: str) -> dict[str, Any]:
    for enc_try in ([encoder, "libx264"] if "nvenc" in encoder else [encoder]):
        cmd = [
            ffmpeg_bin, "-hide_banner", "-nostdin", "-y",
            "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
        ]
        if "nvenc" in enc_try:
            cmd += ["-c:v", enc_try, "-preset", nvenc_preset, "-cq", str(crf), "-pix_fmt", "yuv420p", "-r", str(fps)]
        else:
            cmd += ["-c:v", "libx264", "-preset", x264_preset, "-crf", str(crf), "-threads", "4", "-pix_fmt", "yuv420p", "-r", str(fps)]
        cmd += ["-movflags", "+faststart", str(part_mp4)]

        log_path = part_mp4.with_suffix(".log")
        log_f = open(log_path, "w", encoding="utf-8")
        kw: dict[str, Any] = {"stdin": subprocess.PIPE, "stdout": subprocess.DEVNULL, "stderr": log_f}
        if os.name == "nt":
            kw["creationflags"] = 0x08000000
        proc = subprocess.Popen(cmd, **kw)
        assert proc.stdin is not None
        try:
            with _HeadlessChrome(chrome_bin) as br:
                assert br.ws is not None
                br.ws.call("Page.navigate", {"url": index_html.resolve().as_uri()})
                for _ in range(120):
                    if br.ws.js("document.readyState === 'complete' && !!(window.__DECK_READY__ && window.AIDailyDeck)"):
                        break
                    time.sleep(0.05)
                br.ws.js("document.fonts.ready.then(() => new Promise(r => setTimeout(r, 150)))")
                for f_idx in range(start_frame, end_frame):
                    ms = round(f_idx * 1000.0 / fps)
                    br.ws.js(f"(async()=>{{window.AIDailyDeck.seek({ms});await new Promise(r=>requestAnimationFrame(r));return 1}})()")
                    shot = None
                    for cap_try in range(4):
                        try:
                            shot = br.ws.call("Page.captureScreenshot", {"format": "jpeg", "quality": jpeg_q, "optimizeForSpeed": True})
                            break
                        except RuntimeError:
                            if cap_try == 3:
                                raise
                            time.sleep(0.18)
                    proc.stdin.write(base64.b64decode(shot["data"]))
        except BrokenPipeError:
            proc.kill()
            log_f.close()
            if enc_try != "libx264":
                continue
            raise
        except Exception:
            proc.kill()
            log_f.close()
            raise
        finally:
            try:
                proc.stdin.close()
            except Exception:
                pass
        code = proc.wait()
        log_f.close()
        ok = code == 0 and part_mp4.exists() and part_mp4.stat().st_size > 10_000
        if ok:
            return {"part": str(part_mp4), "frames": end_frame - start_frame, "ok": ok, "code": code, "encoder": enc_try}
        if enc_try != "libx264":
            continue
        return {"part": str(part_mp4), "frames": end_frame - start_frame, "ok": False, "code": code, "encoder": enc_try}
    return {"part": str(part_mp4), "frames": end_frame - start_frame, "ok": False, "code": 1}


def render_episode_video(ep_dir: Path, fps: int | None = None, workers: int | None = None,
                         force: bool = False, root: Path | None = None) -> dict[str, Any]:
    r = Path(root or ROOT)
    cfg = load_config(r)
    out_dir = ep_dir / "out"
    index_html = out_dir / "index.html"
    tl = read_json(out_dir / "timeline.json")
    if not index_html.exists() or not tl:
        raise RuntimeError("Missing out/index.html or out/timeline.json")

    fps = int(fps or cfg.get("render.fps", 30))
    workers = int(workers or cfg.get("render.workers", 4))
    jpeg_q = int(cfg.get("render.jpeg_quality", 88))
    crf = int(cfg.get("render.crf", 19))
    nvenc_preset = str(cfg.get("render.nvenc_preset", "p1"))
    x264_preset = str(cfg.get("render.x264_preset", "veryfast"))

    total_s = float(tl["totalSeconds"])
    total_frames = max(1, int(round(total_s * fps)))
    audio_wav = out_dir / "narration.wav"
    dst = out_dir / "renders" / "成片.mp4"
    dst.parent.mkdir(parents=True, exist_ok=True)

    narr_sig = f"{audio_wav.stat().st_mtime_ns}:{audio_wav.stat().st_size}" if audio_wav.exists() else "noaudio"
    cache_key = hashlib.sha256(
        index_html.read_bytes() + f"|{fps}|{jpeg_q}|{crf}|{total_frames}|{narr_sig}".encode("utf-8")
    ).hexdigest()
    stamp = dst.with_suffix(".stamp")
    if not force and dst.exists() and stamp.exists() and stamp.read_text(encoding="utf-8").strip() == cache_key:
        return {"ok": True, "cached": True, "file": str(dst), "frames": total_frames, "fps": fps, "seconds": 0.0}

    chrome_bin = find_chrome()
    ffmpeg_bin = find_ffmpeg(r)
    encoder = detect_encoder(ffmpeg_bin, str(cfg.get("render.encoder", "auto")))

    t0 = time.time()
    n_workers = min(max(1, workers), max(1, total_frames // 24))
    chunk = math.ceil(total_frames / n_workers)
    jobs = [(k, k * chunk, min(total_frames, (k + 1) * chunk)) for k in range(n_workers) if k * chunk < total_frames]
    parts = [dst.with_name(f"part_{k:02d}.mp4") for k, _, _ in jobs]

    results: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        futs = [
            pool.submit(
                _render_chunk, index_html, a, b, fps, parts[idx],
                chrome_bin, ffmpeg_bin,
                (encoder if idx < 2 else "libx264"),
                jpeg_q, crf, nvenc_preset, x264_preset
            )
            for idx, (k, a, b) in enumerate(jobs)
        ]
        for fut in as_completed(futs):
            results.append(fut.result())

    results.sort(key=lambda x: x["part"])
    if not all(x["ok"] for x in results):
        raise RuntimeError(f"Chunk render failed: {results}")

    concat_txt = dst.with_name("concat.txt")
    concat_txt.write_text(
        "\n".join("file '" + Path(x["part"]).name + "'" for x in results) + "\n",
        encoding="utf-8",
    )
    tmp_out = dst.with_name("成片.tmp.mp4")
    mux_cmd = [ffmpeg_bin, "-hide_banner", "-nostdin", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt)]
    if audio_wav.exists():
        mux_cmd += ["-i", str(audio_wav), "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    else:
        mux_cmd += ["-c:v", "copy"]
    mux_cmd += ["-movflags", "+faststart", str(tmp_out)]
    subprocess.run(mux_cmd, check=True)
    tmp_out.replace(dst)
    stamp.write_text(cache_key, encoding="utf-8")

    # Cleanup temp parts
    for p in parts:
        p.unlink(missing_ok=True)
        p.with_suffix(".log").unlink(missing_ok=True)
    concat_txt.unlink(missing_ok=True)

    elapsed = round(time.time() - t0, 2)
    return {
        "ok": True,
        "cached": False,
        "file": str(dst),
        "bytes": dst.stat().st_size,
        "frames": total_frames,
        "fps": fps,
        "workers": len(jobs),
        "encoder": encoder,
        "seconds": elapsed,
        "render_fps": round(total_frames / max(elapsed, 0.1), 1),
    }
