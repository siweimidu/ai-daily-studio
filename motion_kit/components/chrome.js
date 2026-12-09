/**
 * Chrome Layer (chrome.js)
 *   - NO top progress bar (removed per clean editorial specification)
 *   - Bottom 56px proportional item strip + 4px terracotta progress rail
 *   - Editorial Black-Banner Serif Subtitle Capsule (exact #141413 bg + left #E0895F bar + Noto Serif SC)
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;

  class DeckChrome {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || { totalMs: 1000, segments: [] };
      this.botSegs = [];
      this._build();
    }

    _build() {
      this.root.innerHTML = "";
      const segs = this.tl.segments || [];

      // 1. Editorial Black-Banner Serif Subtitle Capsule (matching index.html .caption 1:1)
      this.subWrap = document.createElement("div");
      this.subWrap.style.cssText =
        "position:absolute;left:0;right:0;bottom:74px;display:flex;justify-content:center;pointer-events:none;z-index:45;";

      this.subPill = document.createElement("div");
      this.subPill.style.cssText =
        "position:relative;display:flex;align-items:center;justify-content:center;height:76px;" +
        "width:fit-content;max-width:1620px;padding:0 44px;" +
        "background:var(--ad-banner-bg, #141413);color:var(--ad-banner-fg, #F0EEE6);" +
        "border-radius:2px;box-shadow:0 8px 24px rgba(20,20,19,0.20);" +
        "white-space:nowrap;overflow:visible;opacity:0;";

      this.subAccent = document.createElement("span");
      this.subAccent.style.cssText =
        "position:absolute;left:18px;top:50%;transform:translateY(-50%);" +
        "width:4px;height:1.3em;font-size:30px;background:var(--ad-banner-acc, #E0895F);border-radius:1px;";

      this.subTxt = document.createElement("span");
      this.subTxt.style.cssText =
        "font-family:var(--ad-font-serif, 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', Georgia, serif);" +
        "font-weight:600;font-size:30px;line-height:1.3;letter-spacing:0.012em;text-align:center;padding:0 2px;";

      this.subPill.appendChild(this.subAccent);
      this.subPill.appendChild(this.subTxt);
      this.subWrap.appendChild(this.subPill);
      this.root.appendChild(this.subWrap);

      // 2. Bottom Proportional Item Bar (56px tall) + 4px bottom terracotta progress rail
      this.botBar = document.createElement("div");
      this.botBar.style.cssText =
        "position:absolute;left:0;right:0;bottom:0;height:56px;display:flex;align-items:stretch;" +
        "background:var(--ad-bar-bg);border-top:1px solid var(--ad-bar-border);z-index:40;";

      this.botSegs = segs.map((seg, idx) => {
        const isLast = idx === segs.length - 1;
        const dur = Math.max(100, (seg.endMs || 0) - (seg.startMs || 0));
        let lbl = seg.shortLabel || seg.brand || "";
        if (seg.type === "intro") lbl = "本期看点";
        else if (seg.type === "leaderboard") lbl = "模型榜";

        const cell = document.createElement("div");
        const isSmall = seg.type === "intro" || seg.type === "leaderboard";
        cell.style.cssText =
          `position:relative;flex:${dur} 1 0;min-width:${isSmall ? 64 : 66}px;height:55px;` +
          `display:flex;align-items:center;justify-content:center;padding:0 6px;text-align:center;` +
          `font-size:${isSmall ? 15 : 18}px;font-weight:500;line-height:1.15;color:#48413C;background:var(--ad-bar-bg);` +
          `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;` +
          (isLast ? "" : "border-right:1px solid var(--ad-bar-border);");
        cell.textContent = lbl;
        this.botBar.appendChild(cell);
        return { seg, cell };
      });

      this.botProgress = document.createElement("div");
      this.botProgress.style.cssText =
        "position:absolute;left:0;bottom:0;height:4px;width:0%;background:var(--ad-terracotta);pointer-events:none;z-index:50;";
      this.botBar.appendChild(this.botProgress);

      this.root.appendChild(this.botBar);
    }

    render(tMs, activeSeg, captionText, captionOpacity = 1) {
      for (const b of this.botSegs) {
        const on = activeSeg && b.seg.id === activeSeg.id;
        b.cell.style.background = on ? "#FFFFFF" : "var(--ad-bar-bg)";
        b.cell.style.color = on ? "#141413" : "#48413C";
        b.cell.style.fontWeight = on ? "700" : "500";
      }
      const totalPct = S.clamp((tMs / Math.max(1, this.tl.totalMs || 1)) * 100, 0, 100);
      this.botProgress.style.width = `${totalPct.toFixed(2)}%`;

      if (captionText && captionOpacity > 0.01) {
        this.subTxt.textContent = captionText;
        this.subPill.style.opacity = String(captionOpacity.toFixed(3));
      } else {
        this.subPill.style.opacity = "0";
      }
    }
  }

  global.DeckChrome = DeckChrome;
})(typeof window !== "undefined" ? window : globalThis);
