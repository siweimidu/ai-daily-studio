/**
 * Page 1: Full liquid-glass-swarm-cursors Showcase + Adaptive Editorial Directory
 *
 * Implements the full siweimidu/liquid-glass-swarm-cursors collaborative rebuild choreography:
 *   - Phase 1 (0..1.05s): Top/Left Liquid Glass Rulers slide in; a 28-cursor crystal arrow swarm
 *     drags a full-page optical Liquid Glass Marquee Selection Box (`W × H` pill + 4 corner handles)
 *     framing the entire layout!
 *   - Phase 2 (0.85..3.9s): Collaborative Box-Drag Rebuild — snap alignment guides lock to each
 *     adaptive 1/2/3-col row card while crystal arrows draw liquid-glass bounding boxes with live
 *     `W × H` badges, type titles character-by-character, and emit crystal ripples!
 *   - Phase 3 (allDone..+0.95s): All crystal arrow cursors sweep in curved flock formation directly
 *     behind Claude大小姐 (1805, 935, below mascotLayer z=42) and vanish cleanly!
 *   - Strictly PURE liquid-glass arrow cursors ONLY (zero pen/cross/ibeam) + Page 1 only!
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

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.atlas = null;
      this.colsCount = 1;
      this.allDoneMs = 3900;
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

      // 1. Sleek Top & Left Liquid Glass Rulers + Snap Alignment Guides
      this.rulerTop = document.createElement("div");
      this.rulerTop.className = "lg-ruler-top";
      this.rulerTop.innerHTML = buildRulerH();
      this.layer.appendChild(this.rulerTop);

      this.rulerLeft = document.createElement("div");
      this.rulerLeft.className = "lg-ruler-left";
      this.rulerLeft.innerHTML = buildRulerV();
      this.layer.appendChild(this.rulerLeft);

      this.guideV = document.createElement("div");
      this.guideV.className = "lg-guide-v";
      this.layer.appendChild(this.guideV);

      this.guideH = document.createElement("div");
      this.guideH.className = "lg-guide-h";
      this.layer.appendChild(this.guideH);

      // 2. Full-Page Liquid Glass Marquee Selection Box (Phase 1 showpiece!)
      this.marqueeBox = document.createElement("div");
      this.marqueeBox.className = "lg-marquee-box";
      this.marqueeBox.innerHTML =
        `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
        `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
        `<div class="lg-dim-badge" id="lgMarqueeDim">0 × 0</div>`;
      this.layer.appendChild(this.marqueeBox);
      this.marqueeDim = this.marqueeBox.querySelector("#lgMarqueeDim");

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 3. Editorial Masthead (Noto Serif SC)
      const { dotted, cnFull } = formatMastheadDates(this.ep);
      const brandTitle = this.ep.channelTitle || "AI 日报";
      const masthead = document.createElement("div");
      masthead.className = "lg-masthead";
      masthead.innerHTML =
        `<div class="lg-eyebrow-row">` +
          `<span>AI 日报 · AI DAILY</span>` +
          `<span class="lg-eyebrow-rule"></span>` +
          `<span>${this._esc(dotted)}</span>` +
        `</div>` +
        `<div class="lg-title-row">` +
          `<div class="lg-main-title">${this._esc(brandTitle)}</div>` +
          `<div class="lg-date-right">${this._esc(cnFull)}</div>` +
        `</div>`;
      inner.appendChild(masthead);
      this.mastheadEl = masthead;

      // 4. Section Heading ("本期看点")
      const secHd = document.createElement("div");
      secHd.className = "lg-section-hd";
      secHd.textContent = "本期看点";
      inner.appendChild(secHd);
      this.secHdEl = secHd;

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
      let maxEnd = 2200;
      const rowW = this.colsCount === 1 ? 1380 : (this.colsCount === 2 ? 872 : 577);
      const rowH = this.colsCount === 1 ? 84 : (this.colsCount === 2 ? 68 : 56);

      items.forEach((it, idx) => {
        const colIdx = Math.min(this.colsCount - 1, Math.floor(idx / perCol));
        const rowInCol = idx - colIdx * perCol;
        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-row-pill">${rowW} × ${rowH}</span>` +
          `<span class="lg-toc-num">${this._esc(it.num)}</span>` +
          `<span class="lg-toc-title"></span>` +
          `<span class="lg-toc-time">${this._esc(it.timeStr)}</span>`;

        const titleEl = row.querySelector(".lg-toc-title");
        colEls[colIdx].appendChild(row);

        // Start rows right as full-page marquee completes (~820ms)
        const stepMs = Math.min(240, Math.round(2300 / Math.max(n, 1)));
        const appearMs = 820 + idx * stepMs;
        const typeDur = Math.min(840, Math.max(440, it.title.length * 22));
        maxEnd = Math.max(maxEnd, appearMs + typeDur + 120);

        this.rowEls.push({
          el: row,
          titleEl,
          fullTitle: it.title,
          idx,
          colIdx,
          rowInCol,
          appearMs,
          typeDur,
          rowW,
          rowH,
        });
      });

      this.allDoneMs = maxEnd;
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // 6. Pure Liquid Glass Arrow Swarm Canvas (strictly Page 1 only)
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-swarm-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.ctx = this.canvas.getContext("2d");
      this.layer.appendChild(this.canvas);
    }

    _initFlock() {
      // 24 pure crystal arrow companions that swarm during marquee selection & card assembly
      this.flock = [];
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        this.flock.push({
          id: i,
          spawnX: 960 + Math.cos(angle) * 1040,
          spawnY: 500 + Math.sin(angle) * 620,
          orbitPhase: i * 0.93,
          orbitRad: 14 + (i % 4) * 10,
          targetRowIdx: i % Math.max(1, this.rowEls.length),
          edgeBias: (i % 3) * 0.38,
        });
      }
    }

    _measureRowBox(r) {
      const layerRect = this.layer.getBoundingClientRect();
      const rowRect = r.el.getBoundingClientRect();
      const titleRect = r.titleEl.getBoundingClientRect();
      if (rowRect.width > 10 && layerRect.width > 10) {
        const sx = 1920 / layerRect.width;
        const sy = 1024 / layerRect.height;
        return {
          x: (titleRect.left - layerRect.left) * sx,
          y: (titleRect.top - layerRect.top + titleRect.height * 0.52) * sy,
          w: Math.max(120, titleRect.width * sx),
          rowLeft: (rowRect.left - layerRect.left) * sx,
          rowTop: (rowRect.top - layerRect.top) * sy,
          rowW: rowRect.width * sx,
          rowH: rowRect.height * sy,
        };
      }
      const colW = r.rowW;
      const baseLeft = this.colsCount === 1 ? 270 : (72 + r.colIdx * (colW + (this.colsCount === 2 ? 32 : 22)));
      const gap = this.colsCount === 1 ? 16 : (this.colsCount === 2 ? 11 : 9);
      return {
        x: baseLeft + 74,
        y: 234 + r.rowInCol * (r.rowH + gap) + r.rowH * 0.5,
        w: colW - 180,
        rowLeft: baseLeft,
        rowTop: 234 + r.rowInCol * (r.rowH + gap),
        rowW: colW,
        rowH: r.rowH,
      };
    }

    render(localMs, totalIntroMs) {
      const dur = Math.max(4600, totalIntroMs || 10000);
      const gatherStart = this.allDoneMs;
      const gatherDur = 960;
      const gatherEnd = gatherStart + gatherDur;

      // 1. Liquid Glass Rulers: slide in at 0..280ms, fade out cleanly once arrows vanish
      const rulerAlpha =
        S.smoothstep(0, 260, localMs) *
        (1 - S.smoothstep(gatherStart + 180, gatherEnd - 80, localMs));
      this.rulerTop.style.opacity = rulerAlpha.toFixed(3);
      this.rulerLeft.style.opacity = rulerAlpha.toFixed(3);

      // 2. Phase 1 Full-Page Liquid Glass Marquee Selection Sweep (60ms .. 1180ms)
      const mqDrag = S.easeOutExpo(S.clamp((localMs - 60) / 760, 0, 1));
      const mqFade =
        S.smoothstep(50, 160, localMs) *
        (1 - S.smoothstep(860, 1220, localMs));
      const mqL = 62;
      const mqT = 36;
      const mqW = Math.round(1796 * mqDrag);
      const mqH = Math.round(780 * mqDrag);
      this.marqueeBox.style.left = `${mqL}px`;
      this.marqueeBox.style.top = `${mqT}px`;
      this.marqueeBox.style.width = `${Math.max(40, mqW)}px`;
      this.marqueeBox.style.height = `${Math.max(40, mqH)}px`;
      this.marqueeBox.style.opacity = mqFade.toFixed(3);
      this.marqueeDim.textContent = `${mqW} × ${mqH}`;

      // 3. Masthead & Section heading reveal as marquee sweeps over them
      const mSp = S.spring01(Math.max(0, localMs - 140) / 1000, 14, 0.78);
      this.mastheadEl.style.opacity = S.smoothstep(140, 420, localMs).toFixed(3);
      this.mastheadEl.style.transform = `translate3d(0, ${((1 - mSp) * 14).toFixed(2)}px, 0)`;
      this.secHdEl.style.opacity = S.smoothstep(360, 620, localMs).toFixed(3);

      // 4. Overflow Auto-Scroll to bottom when items exceed viewport
      const vpH = this.viewport.clientHeight || 650;
      const trH = this.track.scrollHeight || vpH;
      const maxScroll = Math.max(0, trH - vpH + 14);
      let scrollY = 0;
      if (maxScroll > 4) {
        const scrollStart = Math.min(dur * 0.44, gatherEnd + 180);
        const scrollEnd = Math.max(scrollStart + 1200, dur - 900);
        const u = S.easeInOutCubic(S.clamp((localMs - scrollStart) / (scrollEnd - scrollStart), 0, 1));
        scrollY = maxScroll * u;
      }
      this.track.style.transform = `translate3d(0, ${(-scrollY).toFixed(2)}px, 0)`;

      // 5. Row cards box-drag crystallize + typing reveal + active snap guides
      const rowStates = [];
      let newestActiveBox = null;
      for (const r of this.rowEls) {
        const dt = localMs - r.appearMs;
        const op = S.smoothstep(0, 190, dt);
        const sp = S.spring01(Math.max(0, dt) / 1000, 15, 0.80);
        r.el.style.opacity = op.toFixed(3);
        // Box-drag horizontal expansion feel on entrance
        const scaleX = 0.92 + 0.08 * S.easeOutCubic(S.clamp(dt / 260, 0, 1));
        r.el.style.transform = `translate3d(0, ${((1 - sp) * 10).toFixed(2)}px, 0) scaleX(${scaleX.toFixed(4)})`;
        r.el.style.transformOrigin = "left center";

        const frac = S.clamp((dt - 40) / r.typeDur, 0, 1);
        const chars = Math.round(r.fullTitle.length * S.easeOutCubic(frac));
        r.titleEl.textContent = r.fullTitle.slice(0, chars);

        const isTyping = dt >= 0 && frac < 0.99;
        r.el.classList.toggle("is-glass-active", isTyping);
        const st = { r, dt, frac, isTyping };
        rowStates.push(st);
        if (isTyping) newestActiveBox = this._measureRowBox(r);
      }

      // Snap alignment guides lock onto the newest active row card edge!
      if (newestActiveBox && localMs < gatherStart) {
        this.guideV.style.left = `${newestActiveBox.rowLeft.toFixed(1)}px`;
        this.guideV.style.opacity = "0.78";
        this.guideH.style.top = `${newestActiveBox.rowTop.toFixed(1)}px`;
        this.guideH.style.opacity = "0.78";
      } else if (mqFade > 0.05) {
        this.guideV.style.left = `${(mqL + mqW).toFixed(1)}px`;
        this.guideV.style.opacity = (mqFade * 0.85).toFixed(3);
        this.guideH.style.top = `${(mqT + mqH).toFixed(1)}px`;
        this.guideH.style.opacity = (mqFade * 0.85).toFixed(3);
      } else {
        this.guideV.style.opacity = "0";
        this.guideH.style.opacity = "0";
      }

      // 6. Render full 24-arrow Liquid Glass Swarm + wireframe flashes + crystal ripples!
      this._renderShowcaseCanvas(localMs, mqL, mqT, mqW, mqH, mqFade, rowStates, gatherStart, gatherDur);
    }

    _renderShowcaseCanvas(localMs, mqL, mqT, mqW, mqH, mqFade, rowStates, gatherStart, gatherDur) {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.clearRect(0, 0, 1920, 1024);

      const gatherEnd = gatherStart + gatherDur;
      if (localMs > gatherEnd + 40) return;

      const atlas = this.atlas;
      const mascotX = 1805;
      const mascotY = 935;

      // Crystal click ripples + brief wireframe box snap flashes on newly built cards
      for (const st of rowStates) {
        const age = st.dt / 1000;
        if (age > 0 && age < 0.65) {
          const box = this._measureRowBox(st.r);
          if (box.y < 120 || box.y > 890) continue;
          const u = age / 0.65;
          const rad = 10 + S.easeOutCubic(u) * 42;
          ctx.save();
          ctx.globalAlpha = (1 - u) * 0.55;
          ctx.beginPath();
          ctx.arc(box.rowLeft + 18, box.y, rad, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
          ctx.lineWidth = 2.0;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(box.rowLeft + 18, box.y, rad * 0.68, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(200, 85, 53, 0.32)";
          ctx.lineWidth = 1.0;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Lead Marquee Drag Arrow at bottom-right corner of the Full-Page Marquee Box!
      if (mqFade > 0.04 && atlas) {
        const sprite = atlas.get("arrow", "light", true);
        const drawSz = (atlas.size + atlas.pad * 2) * 1.32;
        const off = atlas.pad * 1.32;
        ctx.save();
        ctx.globalAlpha = mqFade;
        ctx.drawImage(sprite, mqL + mqW - off, mqT + mqH - off, drawSz, drawSz);
        ctx.restore();
      }

      // 24 Pure Liquid Glass Arrow Swarm:
      // - Phase 1 (0..820ms): rush in from edges onto marquee corners & Masthead title
      // - Phase 2 (820..gatherStart): every arrow snaps tightly onto its assigned card's typed text!
      // - Phase 3 (gatherStart..gatherEnd): all arrows swoop in formation behind Claude大小姐 & vanish!
      const charPx = this.colsCount === 1 ? 27 : (this.colsCount === 2 ? 21 : 17);

      for (const ag of this.flock) {
        const st = rowStates[ag.targetRowIdx] || rowStates[0];
        if (!st) continue;
        const box = this._measureRowBox(st.r);
        const textSpan = Math.min(box.w - 16, Math.max(40, st.r.fullTitle.length * charPx * 0.88));
        const rowAnchorX = box.x + textSpan * S.easeOutCubic(st.frac) - ag.edgeBias * 42;
        const rowAnchorY = box.y + ((ag.id % 2 === 0) ? -4 : 5);

        let drawX, drawY, scale = 1.08, alpha = 1.0, pressed = false;

        if (localMs < 820) {
          // Phase 1: dramatic swarm rush onto the marquee box & header
          const rushU = S.easeOutExpo(S.clamp((localMs - ag.id * 14) / 680, 0, 1));
          const mqTargetX = mqL + ((ag.id % 6) / 5) * Math.max(180, mqW);
          const mqTargetY = mqT + ((Math.floor(ag.id / 6)) / 3) * Math.max(120, mqH);
          drawX = S.lerp(ag.spawnX, mqTargetX, rushU);
          drawY = S.lerp(ag.spawnY, mqTargetY, rushU);
          alpha = S.smoothstep(0, 140, localMs - ag.id * 10);
          pressed = rushU > 0.65;
        } else if (localMs <= gatherStart) {
          // Phase 2: tightly anchored on actual text cards as they type!
          const snapU = S.easeOutCubic(S.clamp((localMs - 820) / 360, 0, 1));
          const mqTargetX = mqL + ((ag.id % 6) / 5) * 1796;
          const mqTargetY = mqT + ((Math.floor(ag.id / 6)) / 3) * 780;
          drawX = S.lerp(mqTargetX, rowAnchorX, snapU);
          drawY = S.lerp(mqTargetY, rowAnchorY, snapU);
          pressed = st.isTyping && (Math.sin(localMs * 0.05 + ag.id) > 0.25);
          // Only show duplicate helper arrows on rows that have already appeared!
          alpha = st.dt >= -80 ? S.smoothstep(-80, 120, st.dt) : 0;
        } else {
          // Phase 3: ALL arrows sweep along curved arcs behind Claude大小姐 & vanish!
          const delay = (ag.id % 8) * 28;
          const gu = S.clamp((localMs - gatherStart - delay) / (gatherDur - 240), 0, 1);
          const ge = S.easeInOutCubic(gu);
          const ctrlX = S.lerp(rowAnchorX, mascotX, 0.52) + 95 + (ag.id % 5) * 20;
          const ctrlY = S.lerp(rowAnchorY, mascotY, 0.34) - 55;
          const inv = 1 - ge;
          drawX = inv * inv * rowAnchorX + 2 * inv * ge * ctrlX + ge * ge * mascotX;
          drawY = inv * inv * rowAnchorY + 2 * inv * ge * ctrlY + ge * ge * mascotY;
          scale = S.lerp(1.08, 0.32, ge);
          alpha = 1 - S.smoothstep(0.72, 1.0, gu);
        }

        if (alpha <= 0.01 || drawY < 20 || drawY > 1015) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (atlas) {
          // Strictly PURE liquid-glass arrow ONLY!
          const sprite = atlas.get("arrow", "light", pressed);
          const drawSz = (atlas.size + atlas.pad * 2) * scale;
          const off = atlas.pad * scale;
          ctx.drawImage(sprite, drawX - off, drawY - off, drawSz, drawSz);
        }
        ctx.restore();
      }
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
