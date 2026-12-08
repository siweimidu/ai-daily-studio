# Devicons 开发者图标（SVG）

来源 [vorillaz/devicons](https://github.com/vorillaz/devicons)（MIT，Logo 商标权归各自所有者）。1966 个文件名 × 3 套变体 = 5898 个 SVG。

## 目录

| 目录 | 内容 |
|---|---|
| `color/` | 品牌原色 SVG |
| `mono/` | 纯黑（`fill="currentColor"`） |
| `white/` | 白底版（已把 `currentColor` 固化为 `#ffffff`），压深色/照片背景用 |

文件名即 slug，不含 `.svg`：`react`、`nextjs`、`postgresql`、`github`、`docker`。同品牌的"纯图标（无字标）"版本带 `-icon` 后缀，如 `openai` 是字标、`openai-icon` 是纯图标。

## 在封面数据里怎么引

```json
{ "icon": "devicons:react" }               // color
{ "icon": "devicons-mono:react" }          // 黑
{ "icon": "devicons-white:docker" }        // 白
```

也支持 `devicons/react`（默认彩色）与 `devicons/color/react.svg`；`icons` 数组里可以和原来的 PNG 路径混用。

## 索引

`manifest.json`：`icons[]` 每项含 `name`、`variant`（是否纯图标版）、`codepoint`（图标字体码位）。
