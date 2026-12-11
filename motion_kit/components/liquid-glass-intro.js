/**
 * Page 1: Exact `siweimidu/liquid-glass-swarm-cursors` GIF Rebuild Style + Synced Audio Window
 *
 * Exact timing contract (100% locked to master_mix.py SFX schedule!):
 *   - 0.00–1.10s : Center Floating Apple Liquid Glass Icon Lens + 48-cursor two-wing Boids flock (ZERO typing sound!)
 *   - 1.10–1.95s : 48 crystal arrows burst out & draft real-DOM 1:1 Liquid Glass boxes + construction guides +
 *                  large expanding circular glass ripples (ONLY soft box_press clicks, ZERO typing sound!)
 *   - 1.95–4.95s : STRICT typing window — Masthead (1.95–2.55s) + all 12 cards (2.15–4.95s) type live
 *                  character-by-character, 100% synchronized to groove-audio.js keyboard SFX!
 *   - 5.10–6.10s : All 48 pure crystal arrows swoop behind Claude大小姐 (1805, 935) & vanish cleanly!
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
      if (maj && x > 0) ticks += `<text x="${x + 3}" y="11" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace">${x}</text>`;
    }
    return `<svg width="100%" height="24" viewBox="0 0 1896 24" preserveAspectRatio="none">${ticks}</svg>`;
  }

  function buildRulerV() {
    let ticks = "";
    for (let y = 0; y <= 1000; y += 20) {
      const maj = y % 100 === 0;
      const w = maj ? 10 : 4;
      ticks += `<line x1="24" y1="${y}" x2="${24 - w}" y2="${y}" stroke="rgba(40,36,32,0.42)" stroke-width="1"/>`;
      if (maj && y > 0) ticks += `<text x="11" y="${y + 10}" fill="rgba(40,36,32,0.68)" font-size="9" font-family="IBM Plex Mono, monospace" transform="rotate(-90 11 ${y + 10})">${y}</text>`;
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
    el.innerHTML = `<div class="lg-wf-sheen"></div><div class="lg-dim-badge">0 × 0</div>`;
    parent.appendChild(el);
    return { el, dim: el.querySelector(".lg-dim-badge") };
  }

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.domWfs = [];
      this.colEls = [];
      this.atlas = null;
      this.colsCount = 2;
      this.allDoneMs = 4950;
      this._measured = false;
      this._ensureOpticsDefs();
      this._build();
      this._initFlock();
    }

    _ensureOpticsDefs() {
      const lg = global.__swarmLiquidGlass;
      if (!lg) return;
      if (!document.getElementById("swarm-lg-defs-host")) {
        const cfg = lg.sanitizeConfig({
          preset: "frosted",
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
      this.atlas = lg.createCursorAtlas(1.55);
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

      // 1. Sleek Top & Left Liquid Glass Rulers + 6 Full-Viewport Construction Guides
      this.rulerTop = document.createElement("div");
      this.rulerTop.className = "lg-ruler-top";
      this.rulerTop.innerHTML = buildRulerH();
      this.layer.appendChild(this.rulerTop);

      this.rulerLeft = document.createElement("div");
      this.rulerLeft.className = "lg-ruler-left";
      this.rulerLeft.innerHTML = buildRulerV();
      this.layer.appendChild(this.rulerLeft);

      this.guides = [];
      for (const cls of ["lg-guide-v", "lg-guide-v", "lg-guide-v", "lg-guide-h", "lg-guide-h", "lg-guide-h"]) {
        const g = document.createElement("div");
        g.className = cls;
        this.layer.appendChild(g);
        this.guides.push(g);
      }

      // 2. Signature Center Floating Apple Liquid Glass Icon Lens (Stage 0 opener from github-repo-demo.gif!)
      this.introLens = document.createElement("div");
      this.introLens.className = "lg-intro-lens";
      this.introLens.innerHTML = `<span class="lg-intro-lens-mark">AI<span class="lg-intro-lens-dot">.</span></span>`;
      this.layer.appendChild(this.introLens);

      // 3. Real-DOM-Matched Pure Liquid Glass Overlay Layer (ZERO corner dots!)
      this.wfLayer = document.createElement("div");
      this.wfLayer.className = "lg-wf-layer";
      this.layer.appendChild(this.wfLayer);

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 4. Real HTML Masthead Elements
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
          `<span class="lg-eyebrow-l">${this.eyebrowLeftStr}</span>` +
          `<span class="lg-eyebrow-rule"></span>` +
          `<span class="lg-eyebrow-r">${this.eyebrowRightStr}</span>` +
        `</div>` +
        `<div class="lg-title-row">` +
          `<div class="lg-main-title">${this.brandTitle}</div>` +
          `<div class="lg-date-right">${this.dateRightStr}</div>` +
        `</div>`;
      inner.appendChild(masthead);
      this.mastheadEl = masthead;
      this.eyebrowRow = masthead.querySelector(".lg-eyebrow-row");
      this.eyebrowL = masthead.querySelector(".lg-eyebrow-l");
      this.eyebrowRule = masthead.querySelector(".lg-eyebrow-rule");
      this.eyebrowR = masthead.querySelector(".lg-eyebrow-r");
      this.titleRow = masthead.querySelector(".lg-title-row");
      this.mainTitleEl = masthead.querySelector(".lg-main-title");
      this.dateRightEl = masthead.querySelector(".lg-date-right");

      this.secHdEl = document.createElement("div");
      this.secHdEl.className = "lg-section-hd";
      this.secHdEl.textContent = this.secHdStr;
      inner.appendChild(this.secHdEl);

      // 5. Adaptive 1/2/3-Column Directory
      const items = this._collectItems();
      const n = items.length;
      this.colsCount = n <= 6 ? 1 : (n <= 14 ? 2 : 3);

      this.viewport = document.createElement("div");
      this.viewport.className = "lg-toc-viewport";
      this.track = document.createElement("div");
      this.track.className = `lg-toc-track cols-${this.colsCount}`;

      this.colEls = [];
      for (let c = 0; c < this.colsCount; c++) {
        const col = document.createElement("div");
        col.className = "lg-toc-col";
        this.track.appendChild(col);
        this.colEls.push(col);
      }

      const perCol = Math.ceil(Math.max(1, n) / this.colsCount);
      items.forEach((it, idx) => {
        const colIdx = Math.min(this.colsCount - 1, Math.floor(idx / perCol));
        const rowInCol = idx - colIdx * perCol;

        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-toc-num">${it.num}</span>` +
          `<span class="lg-toc-title">${it.title}</span>` +
          `<span class="lg-toc-time">${it.timeStr}</span>`;
        this.colEls[colIdx].appendChild(row);

        // STRICT timing contract:
        // - Boxes drafted in Stage 1 (1450..2350ms)
        // - Typing happens STRICTLY inside 2150..4950ms (synced 1:1 with master_mix.py!)
        const dragStartMs = 1480 + rowInCol * 135 + colIdx * 70;
        const dragDur = 440;
        const typeStartMs = 2180 + rowInCol * 280 + colIdx * 120;
        const typeDur = Math.min(980, Math.max(620, 4920 - typeStartMs));

        this.rowEls.push({
          el: row,
          numEl: row.querySelector(".lg-toc-num"),
          titleEl: row.querySelector(".lg-toc-title"),
          timeEl: row.querySelector(".lg-toc-time"),
          numStr: it.num,
          fullTitle: it.title,
          timeStr: it.timeStr,
          idx, colIdx, rowInCol,
          dragStartMs, dragDur, typeStartMs, typeDur,
          rect: null,
        });
      });

      this.allDoneMs = 4950;
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // 6. Dynamic Proportional Measurement, Ruler Projection & Alignment Line Canvas
      this.measureCanvas = document.createElement("canvas");
      this.measureCanvas.className = "lg-measure-canvas";
      this.measureCanvas.width = 1920;
      this.measureCanvas.height = 1024;
      this.layer.appendChild(this.measureCanvas);
      this.mctx = this.measureCanvas.getContext("2d");

      // 7. Pure Liquid Glass Crystal Arrow + Large Circular Ripple Canvas
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-cursor-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.layer.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");
    }

    _measureExactDOMBoxes() {
      if (this._measured) return;
      const base = this.layer.getBoundingClientRect();
      if (!base || base.width < 100) return;
      this._measured = true;

      this.track.style.transform = "translate3d(0, 0, 0)";
      this.eyebrowL.textContent = this.eyebrowLeftStr;
      this.eyebrowR.textContent = this.eyebrowRightStr;
      this.mainTitleEl.textContent = this.brandTitle;
      this.dateRightEl.textContent = this.dateRightStr;
      this.secHdEl.textContent = this.secHdStr;
      for (const r of this.rowEls) {
        r.el.style.transform = "none";
        r.numEl.textContent = r.numStr;
        r.titleEl.textContent = r.fullTitle;
        r.timeEl.textContent = r.timeStr;
      }

      const relRect = (el, pad = 0) => {
        const b = el.getBoundingClientRect();
        return {
          x: Math.round(b.left - base.left - pad),
          y: Math.round(b.top - base.top - pad),
          w: Math.max(16, Math.round(b.width + pad * 2)),
          h: Math.max(14, Math.round(b.height + pad * 2)),
        };
      };

      this.wfLayer.innerHTML = "";
      this.domWfs = [];
      const reg = (el, cls, startMs, dragDur, fadeOutMs, fadeDur, pad = 0, scrolls = false) => {
        const rect = relRect(el, pad);
        const box = createWfBox(this.wfLayer, cls);
        this.domWfs.push({ ...rect, box, startMs, dragDur, fadeOutMs, fadeDur, scrolls });
        return rect;
      };

      // Stage 1 (1100..1950ms): Macro DOM containers drafted right after center lens bursts!
      reg(this.viewport, "", 1120, 560, 2950, 340, 8, false);
      reg(this.mastheadEl, "", 1140, 520, 2550, 280, 4, false);
      reg(this.titleRow, "is-row-wf", 1180, 500, 2520, 260, 2, false);
      reg(this.eyebrowRow, "is-leaf-wf", 1200, 400, 2320, 220, 3, false);
      reg(this.mainTitleEl, "", 1220, 480, 2550, 260, 4, false);
      reg(this.dateRightEl, "", 1260, 480, 2580, 260, 4, false);
      reg(this.secHdEl, "is-row-wf", 1300, 420, 2620, 240, 4, false);

      this.colRects = [];
      this.colEls.forEach((col, ci) => {
        this.colRects.push(reg(col, "", 1280 + ci * 90, 580, 3100 + ci * 90, 320, 6, true));
      });

      // Stage 1b & 2: Every real card row + nested child DOM elements
      for (const r of this.rowEls) {
        r.rect = reg(r.el, "is-row-wf", r.dragStartMs, r.dragDur, r.typeStartMs + r.typeDur + 40, 240, 0, true);
        reg(r.numEl, "is-leaf-wf", r.dragStartMs + 120, 260, r.typeStartMs + 240, 200, 3, true);
        reg(r.titleEl, "is-leaf-wf", r.dragStartMs + 160, 320, r.typeStartMs + r.typeDur - 30, 220, 3, true);
        reg(r.timeEl, "is-leaf-wf", r.dragStartMs + 200, 260, r.typeStartMs + r.typeDur + 10, 200, 3, true);
      }
    }

    _initFlock() {
      // 48 pure crystal arrows (exact standard density from liquid-glass-swarm-cursors!)
      this.flock = [];
      const count = 48;
      for (let i = 0; i < count; i++) {
        const wing = i < 24 ? -1 : 1; // Two organic flanking bird-flocks around center lens!
        const localI = i % 24;
        const ang = (localI / 24) * Math.PI * 2 + wing * 0.4;
        const rx = 180 + (localI % 5) * 42;
        const ry = 120 + (localI % 4) * 38;
        this.flock.push({
          id: i,
          wing,
          ang,
          rx,
          ry,
          phase: localI * 0.37,
          macroIdx: i % 9,
          rowIdx: this.rowEls.length > 0 ? (i % this.rowEls.length) : 0,
          gatherDelay: (i % 8) * 32,
          arcLift: -80 - (i % 5) * 45,
        });
      }
    }

    _drawCrystalArrow(ctx, x, y, scale, alpha, rippleProg) {
      if (alpha <= 0.01 || scale <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = S.clamp(alpha, 0, 1);

      // Signature large translucent circular glass ripples from github-repo-demo.gif!
      if (rippleProg > 0 && rippleProg < 1) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rippleProg) * 0.88})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(x, y, 10 + rippleProg * 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(110, 185, 255, ${(1 - rippleProg) * 0.42})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, 22 + rippleProg * 62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.atlas && this.atlas.arrow) {
        const a = this.atlas.arrow;
        ctx.drawImage(a.canvas, x - a.hx * scale, y - a.hy * scale, a.w * scale, a.h * scale);
      } else {
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, 21); ctx.lineTo(5.6, 16.5);
        ctx.lineTo(9.4, 24); ctx.lineTo(12.2, 22.6); ctx.lineTo(8.5, 15.2); ctx.lineTo(15.2, 15.2);
        ctx.closePath();
        ctx.fillStyle = "rgba(255,255,255,0.78)"; ctx.fill();
        ctx.strokeStyle = "rgba(48,58,72,0.74)"; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();
    }

    render(tMs) {
      this._measureExactDOMBoxes();

      const gatherStart = 5100;
      const gatherDur = 920;
      const allVanishedMs = gatherStart + gatherDur + 260;

      // 1. Center Intro Liquid Glass Lens (0..1180ms: pops in, pulses gently, bursts into page!)
      if (tMs < 1220) {
        const popIn = easeOutCubic(tMs / 280);
        const popOut = tMs > 920 ? 1 - easeInOutCubic((tMs - 920) / 280) : 1;
        const sc = (0.55 + 0.45 * popIn) * (tMs > 920 ? 1 + (1 - popOut) * 0.35 : 1);
        this.introLens.style.opacity = (popIn * popOut).toFixed(3);
        this.introLens.style.transform = `scale(${sc.toFixed(3)})`;
      } else {
        this.introLens.style.opacity = "0";
      }

      // 2. Rulers (slide in right as Stage 1 starts at 1050ms, fade out when flock vanishes)
      const rOp = S.clamp((tMs - 1020) / 280, 0, 1) * (tMs > gatherStart ? S.clamp(1 - (tMs - gatherStart) / 600, 0, 1) : 1);
      this.rulerTop.style.opacity = rOp.toFixed(3);
      this.rulerLeft.style.opacity = rOp.toFixed(3);

      // 3. Auto-scroll if directory overflows viewport
      let scrollOffset = 0;
      const trackH = this.track.scrollHeight || 0;
      const vpH = this.viewport.clientHeight || 620;
      const maxScroll = Math.max(0, trackH - vpH + 16);
      if (maxScroll > 8) {
        const sp = easeInOutCubic((tMs - (this.allDoneMs + 320)) / Math.max(1800, Math.min(4800, maxScroll * 5.2)));
        scrollOffset = maxScroll * sp;
        this.track.style.transform = `translate3d(0, ${(-scrollOffset).toFixed(1)}px, 0)`;
      } else {
        this.track.style.transform = "translate3d(0, 0, 0)";
      }

      // 4. All Real-DOM-Matched Pure Liquid Glass Boxes
      for (const wf of this.domWfs) {
        if (tMs < wf.startMs || tMs > wf.fadeOutMs + wf.fadeDur) {
          wf.box.el.style.opacity = "0";
          continue;
        }
        const dp = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
        const fo = tMs > wf.fadeOutMs ? 1 - S.clamp((tMs - wf.fadeOutMs) / wf.fadeDur, 0, 1) : 1;
        const cw = Math.max(12, Math.round(wf.w * dp));
        const ch = Math.max(10, Math.round(wf.h * dp));
        const dy = wf.scrolls ? wf.y - scrollOffset : wf.y;
        wf.box.el.style.left = `${wf.x}px`;
        wf.box.el.style.top = `${dy}px`;
        wf.box.el.style.width = `${cw}px`;
        wf.box.el.style.height = `${ch}px`;
        wf.box.el.style.opacity = (S.clamp(dp * 1.45, 0, 1) * fo).toFixed(3);
        wf.box.el.style.setProperty("--sweep", `${Math.round(((tMs - wf.startMs) / 1350) * 230 - 30)}%`);
        wf.box.dim.textContent = `${cw} × ${ch}`;
      }

      // 5. STRICT Typing Window (1950..4950ms — ZERO text appears before 1950ms!)
      const ebP = S.clamp((tMs - 1950) / 380, 0, 1);
      this.eyebrowRow.style.opacity = ebP > 0 ? "1" : "0";
      this.eyebrowL.textContent = this.eyebrowLeftStr.slice(0, Math.round(this.eyebrowLeftStr.length * S.clamp(ebP * 1.4, 0, 1)));
      this.eyebrowRule.style.transform = `scaleX(${S.clamp((ebP - 0.3) / 0.4, 0, 1).toFixed(3)})`;
      this.eyebrowR.textContent = this.eyebrowRightStr.slice(0, Math.round(this.eyebrowRightStr.length * S.clamp((ebP - 0.5) / 0.5, 0, 1)));

      const mtP = S.clamp((tMs - 1980) / 460, 0, 1);
      this.mainTitleEl.style.opacity = mtP > 0 ? "1" : "0";
      this.mainTitleEl.textContent = this.brandTitle.slice(0, Math.ceil(this.brandTitle.length * mtP));

      const dtP = S.clamp((tMs - 2020) / 520, 0, 1);
      this.dateRightEl.style.opacity = dtP > 0 ? "1" : "0";
      this.dateRightEl.textContent = this.dateRightStr.slice(0, Math.ceil(this.dateRightStr.length * dtP));

      const divAlpha = S.clamp((tMs - 2420) / 260, 0, 1) * 0.14;
      this.titleRow.style.borderBottomColor = `rgba(20, 20, 19, ${divAlpha.toFixed(3)})`;

      const shP = S.clamp((tMs - 2100) / 380, 0, 1);
      this.secHdEl.style.opacity = shP > 0 ? "1" : "0";
      this.secHdEl.textContent = this.secHdStr.slice(0, Math.ceil(this.secHdStr.length * shP));

      for (const r of this.rowEls) {
        if (tMs < r.typeStartMs - 120) {
          r.el.style.opacity = "0";
          r.numEl.textContent = "";
          r.titleEl.textContent = "";
          r.timeEl.textContent = "";
          continue;
        }
        const visP = S.clamp((tMs - (r.typeStartMs - 120)) / 220, 0, 1);
        const tp = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
        r.el.style.opacity = visP.toFixed(3);
        r.numEl.textContent = visP > 0.35 ? r.numStr : "";
        r.titleEl.textContent = tp > 0 ? r.fullTitle.slice(0, Math.max(1, Math.round(r.fullTitle.length * tp))) : "";
        r.timeEl.textContent = tp > 0.75 ? r.timeStr : "";
      }

      // 6. Dynamic Proportional Measurement Lines, Ruler Highlight Projections & Multi-Axis Guides!
      const mctx = this.mctx;
      mctx.clearRect(0, 0, 1920, 1024);
      const gActive = tMs >= 1080 && tMs < 5220;
      const gFade = gActive
        ? S.clamp((tMs - 1080) / 260, 0, 1) * (tMs > 4850 ? S.clamp(1 - (tMs - 4850) / 360, 0, 1) : 1)
        : 0;
      for (const g of this.guides) g.style.opacity = "0";

      if (gFade > 0.01) {
        mctx.save();
        mctx.globalAlpha = gFade;

        const drawDistH = (x1, x2, y, label, color = "#D9573B") => {
          if (x2 - x1 < 8) return;
          mctx.save();
          mctx.strokeStyle = color;
          mctx.lineWidth = 1.25;
          mctx.beginPath();
          mctx.moveTo(x1, y); mctx.lineTo(x2, y);
          mctx.moveTo(x1, y - 5); mctx.lineTo(x1, y + 5);
          mctx.moveTo(x2, y - 5); mctx.lineTo(x2, y + 5);
          mctx.stroke();
          const mx = (x1 + x2) * 0.5;
          mctx.font = "600 10.5px 'IBM Plex Mono', Consolas, monospace";
          const tw = mctx.measureText(label).width + 10;
          mctx.fillStyle = color;
          mctx.beginPath();
          mctx.roundRect(mx - tw * 0.5, y - 9, tw, 18, 4);
          mctx.fill();
          mctx.fillStyle = "#FFFFFF";
          mctx.textAlign = "center";
          mctx.textBaseline = "middle";
          mctx.fillText(label, mx, y + 0.5);
          mctx.restore();
        };

        const drawDistV = (x, y1, y2, label, color = "#D9573B") => {
          if (y2 - y1 < 8) return;
          mctx.save();
          mctx.strokeStyle = color;
          mctx.lineWidth = 1.25;
          mctx.beginPath();
          mctx.moveTo(x, y1); mctx.lineTo(x, y2);
          mctx.moveTo(x - 5, y1); mctx.lineTo(x + 5, y1);
          mctx.moveTo(x - 5, y2); mctx.lineTo(x + 5, y2);
          mctx.stroke();
          const my = (y1 + y2) * 0.5;
          mctx.font = "600 10.5px 'IBM Plex Mono', Consolas, monospace";
          const tw = mctx.measureText(label).width + 10;
          mctx.fillStyle = color;
          mctx.beginPath();
          mctx.roundRect(x - tw * 0.5, my - 9, tw, 18, 4);
          mctx.fill();
          mctx.fillStyle = "#FFFFFF";
          mctx.textAlign = "center";
          mctx.textBaseline = "middle";
          mctx.fillText(label, x, my + 0.5);
          mctx.restore();
        };

        const c0 = this.colRects && this.colRects[0] ? this.colRects[0] : { x: 62, y: 206, w: 889, h: 470 };
        const c1 = this.colRects && this.colRects[1] ? this.colRects[1] : { x: 969, y: 206, w: 889, h: 470 };
        const leftX = c0.x + 6, rightX = c1.x + c1.w - 6;
        const col0R = c0.x + c0.w - 6, col1L = c1.x + 6;

        // 1. Full-canvas blueprint vertical & horizontal proportion guides (solid + dashed)
        mctx.strokeStyle = "rgba(58, 130, 224, 0.34)";
        mctx.lineWidth = 1;
        for (const vx of [leftX, col0R, 960, col1L, rightX]) {
          mctx.setLineDash(vx === 960 ? [5, 5] : []);
          mctx.beginPath(); mctx.moveTo(vx, 24); mctx.lineTo(vx, 1024); mctx.stroke();
        }
        mctx.setLineDash([]);
        mctx.strokeStyle = "rgba(217, 87, 59, 0.34)";
        for (const hy of [40, 144, 198, c0.y + 6, c0.y + c0.h - 6]) {
          mctx.beginPath(); mctx.moveTo(24, hy); mctx.lineTo(1920, hy); mctx.stroke();
        }

        // 2. Top & Left Ruler Highlight Projections (lit coral bands on rulers!)
        mctx.fillStyle = "rgba(217, 87, 59, 0.22)";
        mctx.fillRect(leftX, 0, col0R - leftX, 24);
        mctx.fillRect(col1L, 0, rightX - col1L, 24);
        mctx.fillRect(0, c0.y + 6, 24, c0.h - 12);

        // 3. Margin, Column Gutter, Span & Aspect-Ratio Distance Measurement Lines!
        drawDistH(24, leftX, 340, `${Math.round(leftX - 24)}px`, "#D9573B");
        drawDistH(rightX, 1920, 340, `${Math.round(1920 - rightX)}px`, "#D9573B");
        if (col1L - col0R >= 12) {
          drawDistH(col0R, col1L, 380, `${Math.round(col1L - col0R)}px`, "#D9573B");
        }
        drawDistH(leftX, col0R, c0.y + c0.h + 18, `${Math.round(col0R - leftX)}px · 45.7%`, "#3B82F6");
        drawDistH(col1L, rightX, c1.y + c1.h + 18, `${Math.round(rightX - col1L)}px · 45.7%`, "#3B82F6");
        drawDistV(960, 144, c0.y + 6, `${Math.round(c0.y + 6 - 144)}px`, "#D9573B");

        // 4. Live row-to-row vertical gap measurements & diagonal aspect-ratio proportion hairlines!
        for (let i = 0; i < this.rowEls.length; i++) {
          const r = this.rowEls[i];
          if (!r.rect) continue;
          const ry = r.rect.y - scrollOffset;
          if (tMs >= r.dragStartMs && tMs <= r.typeStartMs + r.typeDur) {
            // Horizontal snap hairline along active row top & bottom
            mctx.strokeStyle = "rgba(217, 87, 59, 0.36)";
            mctx.lineWidth = 1;
            mctx.setLineDash([4, 4]);
            mctx.beginPath();
            mctx.moveTo(24, ry); mctx.lineTo(1920, ry);
            mctx.moveTo(24, ry + r.rect.h); mctx.lineTo(1920, ry + r.rect.h);
            mctx.stroke();
            // Subtle diagonal aspect-ratio proportion cross inside active drafting row
            mctx.strokeStyle = "rgba(58, 130, 224, 0.22)";
            mctx.beginPath();
            mctx.moveTo(r.rect.x, ry); mctx.lineTo(r.rect.x + r.rect.w, ry + r.rect.h);
            mctx.moveTo(r.rect.x + r.rect.w, ry); mctx.lineTo(r.rect.x, ry + r.rect.h);
            mctx.stroke();
            mctx.setLineDash([]);
            // Vertical gap measurement to next row in same column
            const nextR = this.rowEls[i + 1];
            if (nextR && nextR.rect && nextR.colIdx === r.colIdx) {
              const gap = Math.round((nextR.rect.y - scrollOffset) - (ry + r.rect.h));
              if (gap >= 6) {
                drawDistV(r.rect.x + r.rect.w * 0.5, ry + r.rect.h, nextR.rect.y - scrollOffset, `${gap}px`, "#D9573B");
              }
            }
          }
        }
        mctx.restore();
      }

      // 7. Render 48 Pure Liquid Glass Crystal Arrows + Large Circular Ripples
      const ctx = this.ctx;
      ctx.clearRect(0, 0, 1920, 1024);
      if (tMs > allVanishedMs) return;

      const claudeX = 1805, claudeY = 935;
      const macroCount = Math.min(9, this.domWfs.length);

      for (const cur of this.flock) {
        let x = 960, y = 480, scale = 1.0, alpha = 1.0, ripple = 0;

        if (tMs < 1100) {
          // Stage 0: Two organic Boids flocks swirling around the floating center Liquid Glass Lens!
          const p = easeInOutCubic(tMs / 1080);
          const wingCenterX = 960 + cur.wing * (320 - p * 145);
          const wingCenterY = 480 + Math.sin(tMs * 0.004 + cur.wing) * 40;
          const a = cur.ang + tMs * 0.0036 * cur.wing;
          x = wingCenterX + Math.cos(a) * cur.rx * (1 - p * 0.35);
          y = wingCenterY + Math.sin(a) * cur.ry * (1 - p * 0.25);
          alpha = S.clamp(tMs / 180, 0, 1);
          scale = 0.88 + 0.16 * Math.sin(tMs * 0.006 + cur.phase);
        } else if (tMs < 1950 && macroCount > 0) {
          // Stage 1: Burst outward & drag real-DOM Liquid Glass wireframes (with large circular ripples!)
          const wf = this.domWfs[cur.macroIdx % macroCount];
          const dp = easeOutCubic((tMs - wf.startMs) / wf.dragDur);
          const fp = easeOutCubic((tMs - 1080) / 240);
          const sx2 = 960 + cur.wing * 175 + Math.cos(cur.ang + 3.96 * cur.wing) * cur.rx * 0.65;
          const sy2 = 480 + Math.sin(cur.ang + 3.96 * cur.wing) * cur.ry * 0.75;
          x = sx2 + (wf.x + wf.w * dp - sx2) * fp;
          y = sy2 + (wf.y + wf.h * dp - sy2) * fp;
          if (dp > 0.72) ripple = (dp - 0.72) / 0.28;
        } else if (tMs < gatherStart) {
          // Stage 2: Parallel card typing (1950..4950ms — 100% synced with keyboard SFX!)
          const r = this.rowEls[cur.rowIdx];
          if (r && r.rect) {
            const rect = r.rect;
            const approxW = Math.min(rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 20));
            if (tMs < r.typeStartMs) {
              const dp = easeOutCubic((tMs - r.dragStartMs) / r.dragDur);
              x = rect.x + rect.w * dp;
              y = rect.y - scrollOffset + rect.h * (0.2 + 0.8 * dp);
              if (dp > 0.8) ripple = (dp - 0.8) / 0.2;
            } else if (tMs < r.typeStartMs + r.typeDur) {
              const tp = S.clamp((tMs - r.typeStartMs) / r.typeDur, 0, 1);
              x = rect.x + 56 + approxW * tp;
              y = rect.y - scrollOffset + rect.h * 0.55 + Math.sin(tMs * 0.06 + cur.id) * 2.5;
            } else {
              x = rect.x + 56 + approxW + 6;
              y = rect.y - scrollOffset + rect.h * 0.55;
              const aft = tMs - (r.typeStartMs + r.typeDur);
              if (aft < 360) ripple = aft / 360;
            }
          }
        } else {
          // Stage 3: All 48 crystal arrows swoop in synchronized formation behind Claude大小姐 & vanish!
          const r = this.rowEls[cur.rowIdx];
          let sx3 = 960, sy3 = 480;
          if (r && r.rect) {
            const approxW = Math.min(r.rect.w - 130, r.fullTitle.length * (this.colsCount === 1 ? 26 : 20));
            sx3 = r.rect.x + 56 + approxW + 6;
            sy3 = r.rect.y - scrollOffset + r.rect.h * 0.55;
          }
          const gp = easeInOutCubic((tMs - gatherStart - cur.gatherDelay) / gatherDur);
          const inv = 1 - gp;
          const mx = (sx3 + claudeX) * 0.52 + 80;
          const my = Math.min(sy3, claudeY) + cur.arcLift;
          x = inv * inv * sx3 + 2 * inv * gp * mx + gp * gp * claudeX;
          y = inv * inv * sy3 + 2 * inv * gp * my + gp * gp * claudeY;
          scale = Math.max(0.05, 1.0 - gp * 0.85);
          alpha = gp < 0.72 ? 1.0 : Math.max(0, 1 - (gp - 0.72) / 0.28);
        }

        this._drawCrystalArrow(ctx, x, y, scale, alpha, ripple);
      }
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
