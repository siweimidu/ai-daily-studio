/**
 * Page 1: 6-Stage From-Scratch Architectural Rebuild × User's Liquid Glass Swarm Style
 *
 * Follows the exact collaborative from-scratch construction logic:
 *   Stage 0 (0.00–0.62s): 100% blank canvas + 24 pure crystal arrows converge in a swirl
 *   Stage 1 (0.55–1.55s): Simultaneous multi-box Liquid Glass wireframes drag from 0×0 → W×H
 *                         (eyebrow, main title, right date, section heading, left/right columns)
 *   Stage 2 (1.35–2.35s): Live multi-cursor typing of Masthead + divider snap + column frames lock
 *   Stage 3 (2.10–3.35s): Parallel card-slot Liquid Glass wireframe drafting inside every column
 *   Stage 4 (3.05–5.10s): Parallel multi-cursor live typing across cards + wireframe-to-card solidify
 *   Stage 5 (5.20–6.30s): Synchronized flock swoop directly behind Claude大小姐 (1805, 935) & vanish!
 *
 * Strictly PURE Liquid Glass crystal arrow cursors ONLY (zero rainbow, zero pen/cross/ibeam).
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;
  const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  function fmtMmSs(ms) {
    const totalSec = Math.max(0, Math.round((ms || 0) / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatMastheadDates(ep) {
    const raw = String(ep.date || "2026-12-10");
    const dotted = raw.replace(/-/g, ".");
    const m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      const dt = new Date(Date.UTC(y, mo - 1, d));
      const wd = WEEKDAYS[dt.getUTCDay()] || "";
      return { dotted, cnFull: `${y} 年 ${mo} 月 ${d} 日 · ${wd}` };
    }
    return { dotted, cnFull: ep.dateBadge || raw };
  }

  function buildRulerH() {
    let ticks = "";
    for (let x = 0; x <= 1896; x += 20) {
      const maj = x % 100 === 0;
      const h = maj ? 10 : 4;
      ticks += `<line x1="${x}" y1="24" x2="${x}" y2="${24 - h}" stroke="rgba(40,36,32,0.42)" stroke-width="1"/>`;
      if (maj && x > 0) {
        ticks += `<text x="${x + 3}" y="11" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace">${x}</text>`;
      }
    }
    return `<svg width="100%" height="24" viewBox="0 0 1896 24" preserveAspectRatio="none">${ticks}</svg>`;
  }

  function buildRulerV() {
    let ticks = "";
    for (let y = 0; y <= 1000; y += 20) {
      const maj = y % 100 === 0;
      const w = maj ? 10 : 4;
      ticks += `<line x1="24" y1="${y}" x2="${24 - w}" y2="${y}" stroke="rgba(40,36,32,0.42)" stroke-width="1"/>`;
      if (maj && y > 0) {
        ticks += `<text x="11" y="${y + 10}" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace" transform="rotate(-90 11 ${y + 10})">${y}</text>`;
      }
    }
    return `<svg width="24" height="100%" viewBox="0 0 24 1000" preserveAspectRatio="none">${ticks}</svg>`;
  }

  function easeOutCubic(p) {
    const t = S.clamp(p, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(p) {
    const t = S.clamp(p, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function createWfBox(parent, extraClass = "") {
    const el = document.createElement("div");
    el.className = `lg-wf-box ${extraClass}`.trim();
    el.innerHTML =
      `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
      `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
      `<div class="lg-dim-badge">0 × 0</div>`;
    parent.appendChild(el);
    return { el, dim: el.querySelector(".lg-dim-badge") };
  }

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.structWfs = [];
      this.atlas = null;
      this.colsCount = 1;
      this.allDoneMs = 5200;
      this._ensureOpticsDefs();
      this._build();
      this._initFlock();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _ensureOpticsDefs() {
      const lg = global.__swarmLiquidGlass;
      if (!lg) return;
      if (!document.getElementById("swarm-lg-defs-host")) {
        const cfg = lg.sanitizeConfig({
          preset: "clear",
          theme: "light",
          refraction: true,
          dispersion: true,
          ripples: true,
          musicOn: false,
          typingOn: true,
        });
        const host = document.createElement("div");
        host.id = "swarm-lg-defs-host";
        host.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;pointer-events:none;";
        host.innerHTML = lg.createDefsMarkup(cfg);
        document.body.appendChild(host);
      }
      this.atlas = lg.createCursorAtlas(1.5);
    }

    _collectItems() {
      const news = this.ep.news || [];
      const segMap = new Map();
      if (this.tl && Array.isArray(this.tl.segments)) {
        for (const seg of this.tl.segments) {
          if (seg.type === "news") segMap.set(seg.id, seg.startMs);
        }
      }
      return news.map((n, i) => {
        const startMs = segMap.has(n.id) ? segMap.get(n.id) : (7200 + i * 12000);
        const title = String(n.tocSummary || n.headline || "").trim();
        return {
          idx: i + 1,
          num: String(i + 1).padStart(2, "0"),
          title,
          timeStr: fmtMmSs(startMs),
        };
      });
    }

    _build() {
      this.root.innerHTML = "";
      this.layer = document.createElement("div");
      this.layer.className = "lg-intro-layer";
      this.root.appendChild(this.layer);

      // 1. Sleek Top & Left Liquid Glass Rulers + Dual Snap Alignment Guides
      this.rulerTop = document.createElement("div");
      this.rulerTop.className = "lg-ruler-top";
      this.rulerTop.innerHTML = buildRulerH();
      this.layer.appendChild(this.rulerTop);

      this.rulerLeft = document.createElement("div");
      this.rulerLeft.className = "lg-ruler-left";
      this.rulerLeft.innerHTML = buildRulerV();
      this.layer.appendChild(this.rulerLeft);

      this.guideV1 = document.createElement("div");
      this.guideV1.className = "lg-guide-v";
      this.layer.appendChild(this.guideV1);

      this.guideV2 = document.createElement("div");
      this.guideV2.className = "lg-guide-v";
      this.layer.appendChild(this.guideV2);

      this.guideH1 = document.createElement("div");
      this.guideH1.className = "lg-guide-h";
      this.layer.appendChild(this.guideH1);

      this.guideH2 = document.createElement("div");
      this.guideH2.className = "lg-guide-h";
      this.layer.appendChild(this.guideH2);

      // 2. Wireframe Overlay Layer for Stage 1 (Masthead + Columns Simultaneous Multi-Box Drafting)
      this.wfLayer = document.createElement("div");
      this.wfLayer.className = "lg-wf-layer";
      this.layer.appendChild(this.wfLayer);

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 3. Editorial Masthead (Starts 100% empty at t=0, built live in Stage 1-2!)
      const { dotted, cnFull } = formatMastheadDates(this.ep);
      this.brandTitle = String(this.ep.channelTitle || "AI 日报");
      this.eyebrowLeftStr = "AI 日报 · AI DAILY";
      this.eyebrowRightStr = dotted;
      this.dateRightStr = cnFull;
      this.secHdStr = "本期看点";

      const masthead = document.createElement("div");
      masthead.className = "lg-masthead";
      masthead.innerHTML =
        `<div class="lg-eyebrow-row">` +
          `<span class="lg-eyebrow-l"></span>` +
          `<span class="lg-eyebrow-rule"></span>` +
          `<span class="lg-eyebrow-r"></span>` +
        `</div>` +
        `<div class="lg-title-row">` +
          `<div class="lg-main-title"></div>` +
          `<div class="lg-date-right"></div>` +
        `</div>`;
      inner.appendChild(masthead);
      this.eyebrowRow = masthead.querySelector(".lg-eyebrow-row");
      this.eyebrowL = masthead.querySelector(".lg-eyebrow-l");
      this.eyebrowRule = masthead.querySelector(".lg-eyebrow-rule");
      this.eyebrowR = masthead.querySelector(".lg-eyebrow-r");
      this.titleRow = masthead.querySelector(".lg-title-row");
      this.mainTitleEl = masthead.querySelector(".lg-main-title");
      this.dateRightEl = masthead.querySelector(".lg-date-right");

      // 4. Section Heading ("本期看点")
      this.secHdEl = document.createElement("div");
      this.secHdEl.className = "lg-section-hd";
      inner.appendChild(this.secHdEl);

      // 5. Adaptive 1/2/3-Column Directory
      const items = this._collectItems();
      const n = items.length;
      this.colsCount = n <= 6 ? 1 : (n <= 14 ? 2 : 3);

      this.viewport = document.createElement("div");
      this.viewport.className = "lg-toc-viewport";
      this.track = document.createElement("div");
      this.track.className = `lg-toc-track cols-${this.colsCount}`;

      const colEls = [];
      for (let c = 0; c < this.colsCount; c++) {
        const col = document.createElement("div");
        col.className = "lg-toc-col";
        this.track.appendChild(col);
        colEls.push(col);
      }

      const perCol = Math.ceil(Math.max(1, n) / this.colsCount);
      this.rowEls = [];
      const rowW = this.colsCount === 1 ? 1380 : (this.colsCount === 2 ? 872 : 577);
      const rowH = this.colsCount === 1 ? 84 : (this.colsCount === 2 ? 68 : 56);
      const gapY = this.colsCount === 1 ? 16 : (this.colsCount === 2 ? 11 : 9);
      const colW = rowW;
      const colGap = this.colsCount === 2 ? 32 : (this.colsCount === 3 ? 22 : 0);
      const colOriginX = this.colsCount === 1 ? 270 : 72;

      // Stage 1 Structural Wireframe Boxes (simultaneously drafted by crystal arrows from 550ms..1550ms!)
      const colHeight = Math.min(540, perCol * (rowH + gapY) - gapY + 12);
      const structSpecs = [
        { id: "eyebrow", x: 72, y: 40, w: 380, h: 30, startMs: 580, dragDur: 520, fadeOutMs: 1780, fadeDur: 240 },
        { id: "title",   x: 72, y: 74, w: 320, h: 68, startMs: 620, dragDur: 640, fadeOutMs: 2150, fadeDur: 260 },
        { id: "date",    x: 1460, y: 86, w: 388, h: 48, startMs: 660, dragDur: 600, fadeOutMs: 2180, fadeDur: 260 },
        { id: "sechd",   x: 72, y: 162, w: 184, h: 44, startMs: 740, dragDur: 520, fadeOutMs: 2300, fadeDur: 240 },
      ];
      for (let c = 0; c < this.colsCount; c++) {
        structSpecs.push({
          id: `col_${c}`,
          x: colOriginX + c * (colW + colGap) - 8,
          y: 214,
          w: colW + 16,
          h: colHeight + 12,
          startMs: 700 + c * 90,
          dragDur: 760,
          fadeOutMs: 2850,
          fadeDur: 340,
        });
      }
      this.structWfs = structSpecs.map((sp) => ({
        ...sp,
        box: createWfBox(this.wfLayer),
      }));

      // Build Card Rows (Stage 3 wireframe drag: 2100..3350ms, Stage 4 parallel typing: 3050..5050ms)
      let maxTypeEnd = 4600;
      items.forEach((it, idx) => {
        const colIdx = Math.min(this.colsCount - 1, Math.floor(idx / perCol));
        const rowInCol = idx - colIdx * perCol;
        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-row-pill">${rowW} × ${rowH}</span>` +
          `<span class="lg-toc-num"></span>` +
          `<span class="lg-toc-title"></span>` +
          `<span class="lg-toc-time"></span>`;

        const pillEl = row.querySelector(".lg-row-pill");
        const numEl = row.querySelector(".lg-toc-num");
        const titleEl = row.querySelector(".lg-toc-title");
        const timeEl = row.querySelector(".lg-toc-time");
        colEls[colIdx].appendChild(row);

        // Parallel across columns! Row 0 of col 0 & col 1 drag almost together, cascading downward cleanly
        const dragStartMs = 2120 + rowInCol * 145 + colIdx * 65;
        const dragDur = 480;
        const typeStartMs = dragStartMs + 360;
        const typeDur = Math.min(920, Math.max(540, it.title.length * 26));
        maxTypeEnd = Math.max(maxTypeEnd, typeStartMs + typeDur + 120);

        this.rowEls.push({
          el: row,
          pillEl,
          numEl,
          titleEl,
          timeEl,
          numStr: it.num,
          fullTitle: it.title,
          timeStr: it.timeStr,
          idx,
          colIdx,
          rowInCol,
          dragStartMs,
          dragDur,
          typeStartMs,
          typeDur,
          rowW,
          rowH,
          gapY,
          colOriginX,
          colW,
          colGap,
        });
      });

      this.allDoneMs = Math.max(5050, Math.min(5450, maxTypeEnd));
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // 6. Pure Liquid Glass Crystal Arrow Canvas
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-cursor-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.layer.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");
    }

    _rowRect(r) {
      const x = r.colOriginX + r.colIdx * (r.colW + r.colGap);
      const y = 222 + r.rowInCol * (r.rowH + r.gapY);
      return { x, y, w: r.rowW, h: r.rowH };
    }

    _initFlock() {
      // 24 pure crystal arrows: converge from edges -> draft masthead & columns -> draft cards -> type -> swoop behind Claude!
      this.flock = [];
      const count = 24;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.3;
        const dist = 760 + (i % 3) * 180;
        const spawnX = 960 + Math.cos(ang) * dist;
        const spawnY = 480 + Math.sin(ang) * (dist * 0.56);
        const swirlR = 45 + (i % 5) * 28;
        this.flock.push({
          id: i,
          spawnX,
          spawnY,
          swirlAng: ang,
          swirlR,
          structIdx: i % Math.max(1, this.structWfs.length),
          rowIdx: this.rowEls.length > 0 ? (i % this.rowEls.length) : 0,
          gatherDelay: (i % 6) * 42,
          arcLift: -90 - (i % 5) * 44,
        });
      }
    }

    _drawCrystalArrow(ctx, x, y, scale, alpha, rippleProg) {
      if (alpha <= 0.01 || scale <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = S.clamp(alpha, 0, 1);

      if (rippleProg > 0 && rippleProg < 1) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rippleProg) * 0.85})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 5 + rippleProg * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.atlas && this.atlas.arrow) {
        const a = this.atlas.arrow;
        const w = a.w * scale;
        const h = a.h * scale;
        ctx.drawImage(a.canvas, x - a.hx * scale, y - a.hy * scale, w, h);
      } else {
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 21);
        ctx.lineTo(5.6, 16.5);
        ctx.lineTo(9.4, 24);
        ctx.lineTo(12.2, 22.6);
        ctx.lineTo(8.5, 15.2);
        ctx.lineTo(15.2, 15.2);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,0.74)";
        ctx.fill();
        ctx.strokeStyle = "rgba(48,58,72,0.72)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    render(tMs) {
      const gatherStart = this.allDoneMs + 160;
      const gatherDur = 920;
      const allVanishedMs = gatherStart + gatherDur + 260;

      // ── 1. Sleek Top & Left Liquid Glass Rulers (fade in during Stage 0, fade out as flock vanishes) ──
      const rIn = S.clamp((tMs - 160) / 360, 0, 1);
      const rOut = tMs > gatherStart ? S.clamp(1 - (tMs - gatherStart) / 600, 0, 1) : 1;
      const rulerOp = rIn * rOut;
      this.rulerTop.style.opacity = rulerOp.toFixed(3);
      this.rulerLeft.style.opacity = rulerOp.toFixed(3);

      // ── 2. Stage 1 (550..1550ms): Simultaneous Multi-Box Liquid Glass Wireframes ──
      for (const wf of this.structWfs) {
        if (tMs < wf.startMs || tMs > wf.fadeOutMs + wf.fadeDur) {
          wf.box.el.style.opacity = "0";
          continue;
        }
        const dragP = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
        const curW = Math.max(12, Math.round(wf.w * dragP));
        const curH = Math.max(12, Math.round(wf.h * dragP));
        const fadeOutP = tMs > wf.fadeOutMs ? 1 - S.clamp((tMs - wf.fadeOutMs) / wf.fadeDur, 0, 1) : 1;
        wf.box.el.style.left = `${wf.x}px`;
        wf.box.el.style.top = `${wf.y}px`;
        wf.box.el.style.width = `${curW}px`;
        wf.box.el.style.height = `${curH}px`;
        wf.box.el.style.opacity = (S.clamp(dragP * 1.4, 0, 1) * fadeOutP).toFixed(3);
        wf.box.dim.textContent = `${curW} × ${curH}`;
      }

      // ── 3. Stage 2 (1300..2350ms): Live Masthead Typing & Divider Snap ──
      // Eyebrow (1300..1760ms)
      const ebP = S.clamp((tMs - 1300) / 460, 0, 1);
      this.eyebrowRow.style.opacity = ebP > 0 ? "1" : "0";
      this.eyebrowL.textContent = this.eyebrowLeftStr.slice(0, Math.round(this.eyebrowLeftStr.length * S.clamp(ebP * 1.4, 0, 1)));
      this.eyebrowRule.style.transform = `scaleX(${S.clamp((ebP - 0.3) / 0.4, 0, 1).toFixed(3)})`;
      this.eyebrowR.textContent = this.eyebrowRightStr.slice(0, Math.round(this.eyebrowRightStr.length * S.clamp((ebP - 0.5) / 0.5, 0, 1)));

      // Main Title ("AI 日报", 1420..2020ms)
      const mtP = S.clamp((tMs - 1420) / 560, 0, 1);
      this.mainTitleEl.style.opacity = mtP > 0 ? "1" : "0";
      this.mainTitleEl.textContent = this.brandTitle.slice(0, Math.ceil(this.brandTitle.length * mtP));

      // Right Date ("2026 年 12 月 10 日 · 星期四", 1460..2120ms)
      const dtP = S.clamp((tMs - 1460) / 640, 0, 1);
      this.dateRightEl.style.opacity = dtP > 0 ? "1" : "0";
      this.dateRightEl.textContent = this.dateRightStr.slice(0, Math.ceil(this.dateRightStr.length * dtP));

      // Divider rule under masthead snaps in at 1980ms
      const divAlpha = S.clamp((tMs - 1960) / 280, 0, 1) * 0.11;
      this.titleRow.style.borderBottomColor = `rgba(20, 20, 19, ${divAlpha.toFixed(3)})`;

      // Section Heading ("本期看点", 1720..2200ms)
      const shP = S.clamp((tMs - 1720) / 460, 0, 1);
      this.secHdEl.style.opacity = shP > 0 ? "1" : "0";
      this.secHdEl.textContent = this.secHdStr.slice(0, Math.ceil(this.secHdStr.length * shP));

      // ── 4. Stage 3 & Stage 4: Parallel Card Wireframe Drafting + Multi-Cursor Live Typing ──
      let activeGuideX1 = null, activeGuideY1 = null;
      let activeGuideX2 = null, activeGuideY2 = null;

      for (const r of this.rowEls) {
        if (tMs < r.dragStartMs) {
          r.el.style.opacity = "0";
          r.el.classList.remove("is-drafting");
          r.numEl.textContent = "";
          r.titleEl.textContent = "";
          r.timeEl.textContent = "";
          continue;
        }
        const dragP = easeOutCubic((tMs - r.dragStartMs) / r.dragDur);
        const typeP = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
        const isDrafting = typeP < 1;

        r.el.style.opacity = S.clamp(dragP * 1.35, 0, 1).toFixed(3);
        if (dragP < 1) {
          const sx = 0.08 + 0.92 * dragP;
          const sy = 0.35 + 0.65 * dragP;
          r.el.style.transform = `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          r.pillEl.textContent = `${Math.round(r.rowW * dragP)} × ${Math.round(r.rowH * dragP)}`;
        } else {
          r.el.style.transform = "scale(1, 1)";
          r.pillEl.textContent = `${r.rowW} × ${r.rowH}`;
        }

        if (isDrafting) {
          r.el.classList.add("is-drafting");
          const rect = this._rowRect(r);
          if (r.colIdx === 0) {
            activeGuideX1 = rect.x;
            activeGuideY1 = rect.y;
          } else {
            activeGuideX2 = rect.x;
            activeGuideY2 = rect.y;
          }
        } else {
          r.el.classList.remove("is-drafting");
        }

        r.numEl.textContent = dragP > 0.45 ? r.numStr : "";
        const charCount = typeP > 0 ? Math.min(r.fullTitle.length, Math.max(1, Math.round(r.fullTitle.length * typeP))) : 0;
        r.titleEl.textContent = r.fullTitle.slice(0, charCount);
        r.timeEl.textContent = typeP > 0.72 ? r.timeStr : "";
      }

      // Snap Alignment Guides (active during Stage 1 structural draft & Stage 3-4 card draft)
      if (tMs >= 580 && tMs < 2050) {
        const gOp = Math.sin(S.clamp((tMs - 580) / 1470, 0, 1) * Math.PI) * 0.85;
        this.guideV1.style.left = "72px";
        this.guideV1.style.opacity = gOp.toFixed(3);
        this.guideV2.style.left = this.colsCount >= 2 ? "976px" : "1452px";
        this.guideV2.style.opacity = gOp.toFixed(3);
        this.guideH1.style.top = "142px";
        this.guideH1.style.opacity = gOp.toFixed(3);
        this.guideH2.style.top = "214px";
        this.guideH2.style.opacity = gOp.toFixed(3);
      } else if (activeGuideX1 !== null || activeGuideX2 !== null) {
        this.guideV1.style.left = `${activeGuideX1 ?? 72}px`;
        this.guideV1.style.opacity = activeGuideX1 !== null ? "0.72" : "0";
        this.guideH1.style.top = `${activeGuideY1 ?? 222}px`;
        this.guideH1.style.opacity = activeGuideY1 !== null ? "0.72" : "0";
        this.guideV2.style.left = `${activeGuideX2 ?? 976}px`;
        this.guideV2.style.opacity = activeGuideX2 !== null ? "0.72" : "0";
        this.guideH2.style.top = `${activeGuideY2 ?? 222}px`;
        this.guideH2.style.opacity = activeGuideY2 !== null ? "0.72" : "0";
      } else {
        this.guideV1.style.opacity = "0";
        this.guideV2.style.opacity = "0";
        this.guideH1.style.opacity = "0";
        this.guideH2.style.opacity = "0";
      }

      // ── 5. Auto-scroll if directory overflows viewport height ──
      let scrollOffset = 0;
      const trackH = this.track.scrollHeight || 0;
      const vpH = this.viewport.clientHeight || 620;
      const maxScroll = Math.max(0, trackH - vpH + 16);
      if (maxScroll > 8) {
        const scrollStart = this.allDoneMs + 320;
        const scrollDur = Math.max(1800, Math.min(4800, maxScroll * 5.2));
        const sp = easeInOutCubic((tMs - scrollStart) / scrollDur);
        scrollOffset = maxScroll * sp;
        this.track.style.transform = `translate3d(0, ${(-scrollOffset).toFixed(1)}px, 0)`;
      } else {
        this.track.style.transform = "translate3d(0, 0, 0)";
      }

      // ── 6. Render 24 Pure Liquid Glass Crystal Arrows Across All 6 Stages ──
      const ctx = this.ctx;
      ctx.clearRect(0, 0, 1920, 1024);
      if (tMs > allVanishedMs) return;

      const claudeX = 1805;
      const claudeY = 935;

      for (const cur of this.flock) {
        let x = cur.spawnX;
        let y = cur.spawnY;
        let scale = 1.0;
        let alpha = 1.0;
        let ripple = 0;

        // Stage 0 (0..620ms): Rush in from edges and swirl tightly near center!
        if (tMs < 620) {
          const p = easeOutCubic(tMs / 560);
          const ang = cur.swirlAng + p * 1.45;
          const cx = 960 + Math.cos(ang) * cur.swirlR;
          const cy = 460 + Math.sin(ang) * (cur.swirlR * 0.65);
          x = cur.spawnX + (cx - cur.spawnX) * p;
          y = cur.spawnY + (cy - cur.spawnY) * p;
          alpha = S.clamp(tMs / 160, 0, 1);
          scale = 0.85 + 0.18 * p;
        }
        // Stage 1 & 2 (620..2120ms): Drag structural wireframes + type Masthead live!
        else if (tMs < 2120) {
          const wf = this.structWfs[cur.structIdx];
          const swirlX = 960 + Math.cos(cur.swirlAng + 1.45) * cur.swirlR;
          const swirlY = 460 + Math.sin(cur.swirlAng + 1.45) * (cur.swirlR * 0.65);

          if (tMs < wf.startMs + wf.dragDur) {
            // Drag bottom-right corner of assigned wireframe box
            const dragP = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
            const targetX = wf.x + wf.w * dragP;
            const targetY = wf.y + wf.h * dragP;
            const flyP = easeOutCubic((tMs - 600) / 220);
            x = swirlX + (targetX - swirlX) * flyP;
            y = swirlY + (targetY - swirlY) * flyP;
            if (dragP > 0.85) ripple = (dragP - 0.85) / 0.15;
          } else {
            // Type inside masthead elements or trace column rails
            if (wf.id === "title") {
              const tp = S.clamp((tMs - 1420) / 560, 0, 1);
              x = 76 + tp * 205;
              y = 104 + Math.sin(tMs * 0.045) * 3;
            } else if (wf.id === "date") {
              const tp = S.clamp((tMs - 1460) / 640, 0, 1);
              x = 1480 + tp * 340;
              y = 108 + Math.sin(tMs * 0.04) * 2.5;
            } else if (wf.id === "eyebrow") {
              const tp = S.clamp((tMs - 1300) / 460, 0, 1);
              x = 74 + tp * 330;
              y = 54;
            } else if (wf.id === "sechd") {
              const tp = S.clamp((tMs - 1720) / 460, 0, 1);
              x = 74 + tp * 130;
              y = 182;
            } else {
              // Column framing cursors glide down column top edge ready for Stage 3
              const cp = easeInOutCubic((tMs - (wf.startMs + wf.dragDur)) / 650);
              x = wf.x + 18 + (cur.id % 4) * (wf.w * 0.22);
              y = wf.y + 16 + cp * 180;
            }
          }
        }
        // Stage 3 & 4 (2120ms..gatherStart): Drag card wireframes & type titles in parallel!
        else if (tMs < gatherStart) {
          const r = this.rowEls[cur.rowIdx];
          if (r) {
            const rect = this._rowRect(r);
            const approxW = Math.min(rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 21));
            if (tMs < r.dragStartMs) {
              // Hover just above top-left corner ready to drag
              x = rect.x + 10;
              y = rect.y - scrollOffset + 6;
            } else if (tMs < r.dragStartMs + r.dragDur) {
              // Drag card wireframe box from top-left to bottom-right!
              const dp = easeOutCubic((tMs - r.dragStartMs) / r.dragDur);
              x = rect.x + rect.w * dp;
              y = rect.y - scrollOffset + rect.h * (0.25 + 0.75 * dp);
              if (dp > 0.85) ripple = (dp - 0.85) / 0.15;
            } else if (tMs < r.typeStartMs + r.typeDur) {
              // Track live typing caret along the title!
              const tp = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
              x = rect.x + 56 + approxW * tp;
              y = rect.y - scrollOffset + rect.h * 0.56 + Math.sin(tMs * 0.055 + cur.id) * 2.5;
            } else {
              // Rest cleanly at right end of completed title with tiny crystal click ripple
              x = rect.x + 56 + approxW + 6;
              y = rect.y - scrollOffset + rect.h * 0.56;
              const after = tMs - (r.typeStartMs + r.typeDur);
              if (after < 240) ripple = after / 240;
            }
          }
        }
        // Stage 5 (gatherStart..allVanishedMs): Synchronized flock swoop behind Claude大小姐 & vanish!
        else {
          const r = this.rowEls[cur.rowIdx];
          let startX = 960, startY = 480;
          if (r) {
            const rect = this._rowRect(r);
            const approxW = Math.min(rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 21));
            startX = rect.x + 56 + approxW + 6;
            startY = rect.y - scrollOffset + rect.h * 0.56;
          }
          const gp = easeInOutCubic((tMs - gatherStart - cur.gatherDelay) / gatherDur);
          const midX = (startX + claudeX) * 0.52 + 80;
          const midY = Math.min(startY, claudeY) + cur.arcLift;
          const inv = 1 - gp;
          x = inv * inv * startX + 2 * inv * gp * midX + gp * gp * claudeX;
          y = inv * inv * startY + 2 * inv * gp * midY + gp * gp * claudeY;
          scale = Math.max(0.05, 1.0 - gp * 0.84);
          alpha = gp < 0.72 ? 1.0 : Math.max(0, 1 - (gp - 0.72) / 0.28);
        }

        this._drawCrystalArrow(ctx, x, y, scale, alpha, ripple);
      }
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
