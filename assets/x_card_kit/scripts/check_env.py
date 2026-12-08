#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""check_env.py — 检查 Node / Chrome / Pillow / 渲染器是否就绪"""
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDERER = os.path.join(ROOT, "scripts", "x-post2image", "x-post2image.mjs")


def find_node():
    for p in (os.environ.get("DSH_NODE"), os.environ.get("NODE_EXE"),
              r"C:\Users\35238\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe",
              shutil.which("node")):
        if p and os.path.exists(p):
            return p
    return None


def main():
    ok = True
    print("Python:", sys.version.split()[0])
    try:
        import PIL
        print("Pillow:", PIL.__version__)
    except Exception as e:
        ok = False
        print("Pillow: MISSING ->", e)
    node = find_node()
    print("Node:", node or "MISSING")
    if not node:
        ok = False
    chrome_paths = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    ]
    chrome = next((p for p in chrome_paths if os.path.exists(p)), None)
    print("Chrome:", chrome or "MISSING")
    if not chrome:
        ok = False
    if node and os.path.exists(RENDERER):
        r = subprocess.run([node, RENDERER, "--doctor"], capture_output=True, text=True, timeout=120)
        print("Renderer doctor:\n" + (r.stdout or r.stderr))
        if r.returncode != 0:
            ok = False
    print("RESULT:", "OK" if ok else "NOT READY")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
