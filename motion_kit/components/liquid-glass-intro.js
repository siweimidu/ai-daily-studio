/**
 * Page 1: 要点速览卡片 (liquid-glass-intro.js)
 *
 * Upgraded DhvanilPatel/swarm-cursors Collaborative Rebuild + Kyant0/AndroidLiquidGlass Optical Refraction:
 *   - Unified crystal optical glass cursors (`arrow`, `crosshair`, `ibeam`) with ZERO gaudy rainbow chaos
 *   - Phase 1 (0..1.3s): Crosshair agents draw headline Liquid Glass lens box + ticking `W × H` pill
 *   - Phase 2 (1.0..3.6s): Cards crystallize cleanly from crosshair-drawn glass wireframes onto 2 columns
 *   - Phase 3 (1.4..end): Inline optical glass `I`-beam carets type bullets smoothly inside Liquid Glass selection boxes
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;
  const CAT_COLORS = ["#CD5632", "#3A506B", "#7B5E3B", "#3E6B5C"];

  const CAT_ICON_PATHS = [
    `<path d="M12 2v3M7 8h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zm3 4v2m4-2v2M4 12h1m14 0h1"/>`,
    `<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.8"/>`,
    `<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3zm-9 9l9 4.5 9-4.5m-18 4.5L12 21l9-4.5"/>`,
    `<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>`,
  ];

  class LiquidGlassIntro {
    constructor(containerEl, episode) {
      this.root = containerEl;
      this.ep = episode || {};
      this.cards = [];
      this.rows = [];
      if (global.LiquidGlassFilter) global.LiquidGlassFilter.ensure();
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _groupCategories() {
      const order = [];
      const map = new Map();
      for (const n of (this.ep.news || [])) {
        const cat = n.category || "要闻";
        if (!map.has(cat)) {
          map.set(cat, []);
          order.push(cat);
        }
        map.get(cat).push(n);
      }
      return order.map((name) => ({ name, items: map.get(name) }));
    }

    _balanceColumns(categories) {
      const left = [];
      const right = [];
      let wL = 0, wR = 0;
      for (const c of categories) {
        const w = 2 + (c.items ? c.items.length : 1);
        if (wL <= wR) {
          left.push(c);
          wL += w;
        } else {
          right.push(c);
          wR += w;
        }
      }
      return { left, right };
    }

    _buildRulerSvg() {
      let ticks = "";
      for (let x = 20; x <= 1756; x += 20) {
        const major = x % 100 === 0;
        const h = major ? 9 : 4;
        ticks += `<line x1="${x}" y1="22" x2="${x}" y2="${22 - h}" stroke="rgba(255,255,255,0.48)" stroke-width="1"/>`;
        if (major) {
          ticks += `<text x="${x}" y="11" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-size="10" font-family="IBM Plex Mono, monospace">${x}</text>`;
        }
      }
      return `<svg class="lg-ruler-svg" viewBox="0 0 1776 22">${ticks}</svg>`;
    }

    _build() {
      this.root.innerHTML = "";
      this.layer = document.createElement("div");
      this.layer.className = "lg-intro-layer";
      this.root.appendChild(this.layer);

      // 1. Top coordinate ruler + vertical/horizontal snap alignment guides
      this.rulerEl = document.createElement("div");
      this.rulerEl.className = "lg-ruler-bar";
      this.rulerEl.innerHTML = this._buildRulerSvg();
      this.layer.appendChild(this.rulerEl);

      this.alignV = document.createElement("div");
      this.alignV.className = "lg-align-v";
      this.layer.appendChild(this.alignV);

      this.alignH = document.createElement("div");
      this.alignH.className = "lg-align-h";
      this.layer.appendChild(this.alignH);

      // 2. Centered Headline inside AndroidLiquidGlass SDF lens box
      this.headWrap = document.createElement("div");
      this.headWrap.className = "lg-headline-wrap";
      const dateBadge = this.ep.dateBadge || "12-09 AI资讯";
      this.headWrap.innerHTML =
        `<div class="lg-glass-box" id="lgHeadBox">` +
          `<div class="lg-glass-sheen-clip"><div class="lg-glass-sheen" id="lgHeadSheen"></div></div>` +
          `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
          `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
          `<div class="lg-headline-text">${this._esc(dateBadge)}</div>` +
        `</div>` +
        `<div class="lg-dim-pill" id="lgDimPill">340 × 56</div>`;
      this.layer.appendChild(this.headWrap);
      this.headBox = this.headWrap.querySelector("#lgHeadBox");
      this.headSheen = this.headWrap.querySelector("#lgHeadSheen");
      this.dimPill = this.headWrap.querySelector("#lgDimPill");

      // 3. 2-Column Overview Cards
      const cats = this._groupCategories();
      const { left, right } = this._balanceColumns(cats);

      this.gridEl = document.createElement("div");
      this.gridEl.className = "lg-cards-grid";
      const colL = document.createElement("div");
      colL.className = "lg-cat-col";
      const colR = document.createElement("div");
      colR.className = "lg-cat-col";

      this.cards = [];
      this.rows = [];
      let catSeq = 0;

      const mountCol = (list, colEl, colIdx) => {
        list.forEach((cat, rIdx) => {
          const idx = catSeq++;
          const color = CAT_COLORS[idx % CAT_COLORS.length];
          const iconPath = CAT_ICON_PATHS[idx % CAT_ICON_PATHS.length];
          const cardStart = 480 + colIdx * 340 + rIdx * 520;

          const card = document.createElement("div");
          card.className = "lg-cat-card";
          card.innerHTML =
            `<div class="lg-card-lens-draft">` +
              `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
              `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
            `</div>` +
            `<div class="lg-cat-head" style="color:${color};">` +
              `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath}</svg>` +
              `<span>${this._esc(cat.name)}</span>` +
            `</div>` +
            `<ul class="lg-cat-list"></ul>`;

          const ul = card.querySelector(".lg-cat-list");
          (cat.items || []).forEach((it, j) => {
            const raw = String(it.tocSummary || it.headline || "").trim();
            const brand = String(it.brand || "").trim();
            const fullText = (brand && !raw.toLowerCase().startsWith(brand.toLowerCase()))
              ? `${brand}: ${raw}`
              : raw;
            const rowStart = cardStart + 260 + j * 420;
            const rowTypeDur = Math.min(1300, Math.max(660, fullText.length * 34));
            const li = document.createElement("li");
            li.className = "lg-row-wrap";
            li.innerHTML =
              `<div class="lg-row-glass">` +
                `<div class="lg-glass-sheen-clip"><div class="lg-glass-sheen"></div></div>` +
                `<span class="lg-handle tl"></span><span class="lg-handle tr"></span>` +
                `<span class="lg-handle bl"></span><span class="lg-handle br"></span>` +
              `</div>` +
              `<div class="lg-row-text"><span class="lg-row-bullet">•</span><span class="lg-row-typed"></span><span class="lg-inline-caret" style="display:inline-flex;vertical-align:middle;margin-left:3px;opacity:0;"><svg width="14" height="26" viewBox="0 0 14 26" style="filter:drop-shadow(0 3px 5px rgba(34,28,22,0.22));"><rect x="1" y="1" width="12" height="24" rx="4" fill="rgba(255,255,255,0.72)" stroke="rgba(255,255,255,0.98)" stroke-width="1"/><path d="M4 4 H10 M7 4 V22 M4 22 H10" stroke="rgba(48,58,72,0.88)" stroke-width="1.8" stroke-linecap="round"/><path d="M4 4 H10 M7 4 V22 M4 22 H10" stroke="#FFFFFF" stroke-width="0.8" stroke-linecap="round" opacity="0.85"/></svg></span></div>`;
            ul.appendChild(li);

            this.rows.push({
              li,
              glassBox: li.querySelector(".lg-row-glass"),
              sheen: li.querySelector(".lg-glass-sheen"),
              typedEl: li.querySelector(".lg-row-typed"),
              caretEl: li.querySelector(".lg-inline-caret"),
              fullText,
              startMs: rowStart,
              typeDur: rowTypeDur,
            });
          });

          colEl.appendChild(card);
          this.cards.push({
            el: card,
            draftEl: card.querySelector(".lg-card-lens-draft"),
            colIdx,
            rowIdx: rIdx,
            startMs: cardStart,
          });
        });
      };

      mountCol(left, colL, 0);
      mountCol(right, colR, 1);
      this.gridEl.appendChild(colL);
      this.gridEl.appendChild(colR);
      this.layer.appendChild(this.gridEl);

      // 4. Unified High-Luxury Optical Glass Swarm Agents (arrows + crosshairs)
      this.cursorSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.cursorSvg.setAttribute("viewBox", "0 0 1920 972");
      this.cursorSvg.classList.add("lg-cursor-overlay");
      this.cursorSvg.innerHTML =
        `<defs>` +
          `<linearGradient id="lgArrowBody" x1="0%" y1="0%" x2="100%" y2="100%">` +
            `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.90"/>` +
            `<stop offset="45%" stop-color="#EDF4FA" stop-opacity="0.48"/>` +
            `<stop offset="80%" stop-color="#DCE7F3" stop-opacity="0.34"/>` +
            `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.74"/>` +
          `</linearGradient>` +
          `<linearGradient id="lgArrowSpec" x1="0%" y1="0%" x2="100%" y2="85%">` +
            `<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98"/>` +
            `<stop offset="52%" stop-color="#FFFFFF" stop-opacity="0.28"/>` +
            `<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0"/>` +
          `</linearGradient>` +
        `</defs>` +
        `<g id="lgCursorsGroup"></g>`;
      this.layer.appendChild(this.cursorSvg);
      this.cursorsG = this.cursorSvg.querySelector("#lgCursorsGroup");

      this.agents = [
        // Headline crosshair drawer -> drags top-left -> bottom-right of 12-09 AI资讯
        { kind: "crosshair", delay: 0,    endAt: 1350, pts: [{ x: 785, y: 42 }, { x: 1130, y: 108 }, { x: 1125, y: 106 }] },
        // Top-center arrow positioning headline & snapping to 960 center guide
        { kind: "arrow",     delay: 140,  endAt: 6400, pts: [{ x: 740, y: 185 }, { x: 848, y: 118 }, { x: 960, y: 122 }, { x: 1120, y: 142 }, { x: 1020, y: 84 }] },
        // Left-column crosshair builder (draws top & bottom left cards cleanly)
        { kind: "crosshair", delay: 420,  endAt: 2200, pts: [{ x: 92, y: 168 }, { x: 920, y: 310 }, { x: 910, y: 470 }, { x: 840, y: 340 }] },
        // Right-column crosshair builder
        { kind: "crosshair", delay: 780,  endAt: 2600, pts: [{ x: 990, y: 170 }, { x: 1830, y: 310 }, { x: 1820, y: 470 }, { x: 1480, y: 335 }] },
        // Coordinating luxury glass arrow inspecting cards
        { kind: "arrow",     delay: 320,  endAt: 6400, pts: [{ x: 1240, y: 215 }, { x: 1045, y: 126 }, { x: 1180, y: 240 }, { x: 1520, y: 228 }, { x: 1620, y: 340 }] },
        { kind: "arrow",     delay: 820,  endAt: 6400, pts: [{ x: 220, y: 320 }, { x: 520, y: 210 }, { x: 780, y: 218 }, { x: 650, y: 365 }, { x: 420, y: 430 }] },
        { kind: "arrow",     delay: 1350, endAt: 6400, pts: [{ x: 1510, y: 660 }, { x: 1290, y: 490 }, { x: 1090, y: 390 }, { x: 860, y: 310 }, { x: 960, y: 140 }] },
      ];
    }

    _arrowSvg(x, y, angleDeg, scale, opacity, sheenWave) {
      return (
        `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)}) scale(${scale.toFixed(3)})" opacity="${opacity.toFixed(3)}" filter="url(#lg-cursor-shadow)">` +
          `<path d="M2 2 L2 29 L9.5 22 L15 33 L19.5 31 L14 20 L23.5 20 Z" fill="url(#lgArrowBody)" stroke="rgba(64,78,94,0.56)" stroke-width="1.35" stroke-linejoin="round"/>` +
          `<path d="M3.4 4.2 L3.4 25.8 L9.2 20.2 L15.4 30.8 L17.6 29.8 L12.2 18.6 L20.6 18.6 Z" fill="none" stroke="rgba(255,255,255,0.96)" stroke-width="1" stroke-linejoin="round"/>` +
          `<path d="M3.5 4.5 L12.5 17.5 L7.2 19.5 L3.5 14 Z" fill="url(#lgArrowSpec)" opacity="${(0.68 + 0.32 * sheenWave).toFixed(2)}"/>` +
        `</g>`
      );
    }

    _crosshairSvg(x, y, opacity) {
      return (
        `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})" opacity="${opacity.toFixed(3)}" filter="url(#lg-cursor-shadow)">` +
          `<circle cx="0" cy="0" r="14" fill="url(#lgArrowBody)" stroke="rgba(255,255,255,0.96)" stroke-width="1.3"/>` +
          `<circle cx="0" cy="0" r="14" fill="none" stroke="rgba(64,78,94,0.42)" stroke-width="0.9"/>` +
          `<path d="M-11 0 H11 M0 -11 V11" stroke="#3A4654" stroke-width="1.7" stroke-linecap="round"/>` +
          `<circle cx="0" cy="0" r="2.2" fill="#CD5632"/>` +
        `</g>`
      );
    }

    render(tMs, totalIntroMs) {
      const uiIn = S.smoothstep(0, 280, tMs);
      this.rulerEl.style.opacity = uiIn.toFixed(3);
      const settleOut = 1 - S.smoothstep(totalIntroMs - 950, totalIntroMs - 240, tMs);
      this.alignV.style.opacity = (uiIn * settleOut).toFixed(3);
      this.alignH.style.opacity = (S.smoothstep(350, 750, tMs) * settleOut).toFixed(3);

      // Headline drag-draw scaleX/scaleY reveal (0..950ms) + ticking dimensions + optical sheen
      const boxDraw = S.easeOutCubic(S.clamp(tMs / 820, 0, 1));
      const hSp = S.spring01((tMs - 80) / 1000, 14.0, 0.74);
      this.headWrap.style.opacity = S.smoothstep(40, 320, tMs).toFixed(3);
      this.headWrap.style.transform = `translate3d(-50%, ${((1 - hSp) * 14).toFixed(2)}px, 0) scale(${(0.74 + 0.26 * boxDraw).toFixed(4)}, ${(0.82 + 0.18 * boxDraw).toFixed(4)})`;

      const curW = Math.max(48, Math.round(340 * boxDraw));
      const curH = Math.max(18, Math.round(56 * boxDraw));
      this.dimPill.textContent = `${curW} × ${curH}`;
      this.dimPill.style.opacity = (uiIn * settleOut).toFixed(3);
      for (const h of this.headBox.querySelectorAll(".lg-handle")) {
        h.style.opacity = (uiIn * settleOut).toFixed(3);
      }

      const headSheenU = S.clamp((tMs % 3200) / 1350, 0, 1);
      this.headSheen.style.transform = `translateX(${(-160 + headSheenU * 360).toFixed(1)}%)`;

      // Cards crystallize from crosshair-drawn lens wireframe into solid #FAF8F3 glass cards
      for (const c of this.cards) {
        const rel = tMs - c.startMs;
        if (rel < 0) {
          c.el.style.opacity = "0";
          continue;
        }
        const drawU = S.easeOutCubic(S.clamp(rel / 440, 0, 1));
        const draftOp = S.smoothstep(0, 180, rel) * (1 - S.smoothstep(240, 560, rel));
        c.el.style.opacity = S.smoothstep(0, 260, rel).toFixed(3);
        c.el.style.transform = `scale(${(0.84 + 0.16 * drawU).toFixed(4)}, ${(0.76 + 0.24 * drawU).toFixed(4)})`;
        c.draftEl.style.opacity = draftOp.toFixed(3);
      }

      // Inline crystal caret typing + Liquid Glass selection frames
      for (const row of this.rows) {
        const rel = tMs - row.startMs;
        if (rel < 0) {
          row.li.style.opacity = "0";
          row.typedEl.textContent = "";
          row.glassBox.style.opacity = "0";
          if (row.caretEl) row.caretEl.style.opacity = "0";
          continue;
        }
        row.li.style.opacity = S.smoothstep(0, 160, rel).toFixed(3);
        const typeProg = S.easeOutCubic(S.clamp(rel / row.typeDur, 0, 1));
        const chars = Math.max(1, Math.round(row.fullText.length * typeProg));
        row.typedEl.textContent = row.fullText.slice(0, chars);

        const isTyping = rel < row.typeDur + 620;
        const boxOp = isTyping
          ? S.smoothstep(0, 130, rel) * (1 - S.smoothstep(row.typeDur + 240, row.typeDur + 620, rel))
          : 0;
        row.glassBox.style.opacity = (boxOp * settleOut).toFixed(3);
        if (row.caretEl) row.caretEl.style.opacity = (boxOp * settleOut).toFixed(3);
        if (boxOp > 0.02) {
          const su = S.clamp(rel / (row.typeDur + 280), 0, 1);
          row.sheen.style.transform = `translateX(${(-150 + su * 340).toFixed(1)}%)`;
        }
      }

      // Render optical glass swarm cursors
      if (settleOut <= 0.01) {
        this.cursorsG.innerHTML = "";
        return;
      }
      let html = "";
      const sheenWave = 0.5 + 0.5 * Math.sin(tMs * 0.0045);
      for (const ag of this.agents) {
        const local = tMs - ag.delay;
        if (local < 0 || tMs > ag.endAt + 300) continue;
        const inOp = S.smoothstep(0, 220, local);
        const outOp = tMs > ag.endAt ? 1 - S.smoothstep(ag.endAt, ag.endAt + 300, tMs) : 1;
        const op = inOp * outOp * settleOut;
        const dur = Math.max(800, Math.min(ag.endAt, totalIntroMs - 400) - ag.delay);
        const u = S.easeInOutCubic(S.clamp(local / dur, 0, 1));
        const p = S.evalPath2D(ag.pts, u);
        if (ag.kind === "crosshair") {
          html += this._crosshairSvg(p.x, p.y, op);
        } else {
          const pNext = S.evalPath2D(ag.pts, Math.min(1, u + 0.03));
          const tilt = S.clamp((pNext.x - p.x) * 0.35, -14, 14);
          html += this._arrowSvg(p.x, p.y, tilt, 1.18, op, sheenWave);
        }
      }
      this.cursorsG.innerHTML = html;
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
