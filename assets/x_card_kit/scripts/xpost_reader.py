#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
xpost_reader.py — 调用内置 x-post-reader CLI（scripts/x-post-reader/scripts/xpost.py）

支持子命令：
  tweet <url-or-id>            单帖全文（含 X Article / 媒体 / 浏览数）
  thread <url-or-id>           展开线程
  replies <url-or-id> --count 20   评论区
  timeline <handle> --count 20 时间线
  media <handle>               带图帖
  followers / following <handle>
  user <handle>                资料
  trending --count 20          热门
  search "<query>" --count 20  搜帖
  search-users "<query>"       搜人
  batch urls.txt               批量读取

用法示例：
  python scripts/xpost_reader.py thread https://x.com/OpenAI/status/2128275305320399293
  python scripts/xpost_reader.py replies 2128275305320399293 --count 10
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
XP = os.path.join(HERE, "x-post-reader", "scripts", "xpost.py")


def main():
    if not os.path.exists(XP):
        print(f"未找到内置 x-post-reader: {XP}", file=sys.stderr)
        return 2
    return subprocess.call([sys.executable, XP] + sys.argv[1:])


if __name__ == "__main__":
    sys.exit(main())
