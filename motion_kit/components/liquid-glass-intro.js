/**
 * Page 1: Editorial Overview Directory + Liquid Glass Swarm Cursors (liquid-glass-intro.js)
 *
 * Strictly scoped to Page 1 (intro):
 *   1. Masthead Header: "AI 日报 · AI DAILY — YYYY.MM.DD" + "AI 日报" + "YYYY 年 M 月 D 日 · 星期X"
 *   2. "本期看点" 2-Column Numbered Directory (column-major 01..N_left | N_left+1..N)
 *      with 3.5px terracotta left rail, terracotta index, crisp title & real mm:ss timestamps.
 *   3. Automatic smooth scroll-to-bottom whenever item count overflows single-page height.
 *   4. Integrates siweimidu/liquid-glass-swarm-cursors (`window.__swarmLiquidGlass`):
 *      - Real RGB chromatic-dispersion SVG optical defs (`#swarm-lg-wide`, `#swarm-lg-pill`)
 *      - Multi-facet crystal glass cursor atlas (`arrow`, `cross`, `ibeam`, `pen`)
 *      - Deterministic swarm flock + click ripples + typing caret reveal (typing SFX only, no extra music)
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
    const raw = String(ep.date || "2026-12-09");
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

  class LiquidGlassIntro {
    constructor(containerEl, episode, timeline) {
      this.root = containerEl;
      this.ep = episode || {};
      this.tl = timeline || null;
      this.rowEls = [];
      this.swarmAgents = [];
      this.atlas = null;
      this._ensureOpticsDefs();
      this._build();
      this._initSwarm();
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

      const inner = document.createElement("div");
      inner.className = "lg-cover-inner";
      this.layer.appendChild(inner);

      // 1. Editorial Masthead (Exact 1:1 Image 4)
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

      // 2. Section Heading ("本期看点")
      const secHd = document.createElement("div");
      secHd.className = "lg-section-hd";
      secHd.textContent = "本期看点";
      inner.appendChild(secHd);
      this.secHdEl = secHd;

      // 3. 2-Column Numbered Directory Viewport & Track (Exact 1:1 Image 1 + Auto-Scroll)
      this.viewport = document.createElement("div");
      this.viewport.className = "lg-toc-viewport";
      this.track = document.createElement("div");
      this.track.className = "lg-toc-track";
      const colL = document.createElement("div");
      colL.className = "lg-toc-col";
      const colR = document.createElement("div");
      colR.className = "lg-toc-col";

      const items = this._collectItems();
      const leftCount = Math.ceil(items.length / 2);
      this.rowEls = [];

      items.forEach((it, idx) => {
        const isRight = idx >= leftCount;
        const rowInCol = isRight ? (idx - leftCount) : idx;
        const row = document.createElement("div");
        row.className = "lg-toc-row";
        row.innerHTML =
          `<span class="lg-toc-num">${this._esc(it.num)}</span>` +
          `<span class="lg-toc-title"></span>` +
          `<span class="lg-toc-time">${this._esc(it.timeStr)}</span>`;

        const titleEl = row.querySelector(".lg-toc-title");
        (isRight ? colR : colL).appendChild(row);

        const appearMs = 260 + idx * Math.min(260, Math.round(2800 / Math.max(items.length, 1)));
        const typeDur = Math.min(820, Math.max(360, it.title.length * 22));
        this.rowEls.push({
          el: row,
          titleEl,
          fullTitle: it.title,
          idx,
          isRight,
          rowInCol,
          appearMs,
          typeDur,
        });
      });

      this.track.appendChild(colL);
      this.track.appendChild(colR);
      this.viewport.appendChild(this.track);
      inner.appendChild(this.viewport);

      // Floating optical glass status pill
      this.glassPill = document.createElement("div");
      this.glassPill.className = "lg-glass-pill";
      this.layer.appendChild(this.glassPill);

      // 4. Liquid Glass Swarm Cursors Canvas (strictly inside Page 1 layer!)
      this.canvas = document.createElement("canvas");
      this.canvas.className = "lg-swarm-canvas";
      this.canvas.width = 1920;
      this.canvas.height = 1024;
      this.ctx = this.canvas.getContext("2d");
      this.layer.appendChild(this.canvas);
    }

    _initSwarm() {
      // Deterministic crystal swarm flock inspired by siweimidu/liquid-glass-swarm-cursors
      const shapes = ["arrow", "cross", "ibeam", "pen", "arrow", "arrow", "ibeam", "cross", "arrow", "pen", "arrow", "ibeam"];
      this.swarmAgents = shapes.map((shape, i) => ({
        id: i,
        shape,
        phase: i * 1.17 + 0.35,
        orbitX: 190 + ((i * 271) % 1540),
        orbitY: 160 + ((i * 193) % 680),
        ampX: 90 + (i % 4) * 55,
        ampY: 50 + (i % 3) * 42,
        speed: 0.42 + (i % 5) * 0.11,
      }));
    }

    _rowTargetPos(rowObj, scrollY) {
      // Approximate deterministic stage coordinates of each row strip
      const colX = rowObj.isRight ? 976 : 72;
      const baseTop = 224 + rowObj.rowInCol * 70 - scrollY;
      return { x: colX + 64, y: baseTop + 30, width: 860 };
    }

    render(localMs, totalIntroMs) {
      const dur = Math.max(4000, totalIntroMs || 9000);

      // 1. Masthead & Section heading crisp fade-in
      const mSp = S.spring01(localMs / 1000, 14, 0.78);
      this.mastheadEl.style.opacity = S.smoothstep(0, 260, localMs).toFixed(3);
      this.mastheadEl.style.transform = `translate3d(0, ${((1 - mSp) * 14).toFixed(2)}px, 0)`;
      this.secHdEl.style.opacity = S.smoothstep(140, 380, localMs).toFixed(3);

      // 2. Overflow auto-scroll to bottom when rows exceed viewport height
      const vpH = this.viewport.clientHeight || 660;
      const trH = this.track.scrollHeight || vpH;
      const maxScroll = Math.max(0, trH - vpH + 12);
      let scrollY = 0;
      if (maxScroll > 4) {
        const scrollStart = Math.min(dur * 0.42, 3400);
        const scrollEnd = Math.max(scrollStart + 1200, dur - 900);
        const u = S.easeInOutCubic(S.clamp((localMs - scrollStart) / (scrollEnd - scrollStart), 0, 1));
        scrollY = maxScroll * u;
      }
      this.track.style.transform = `translate3d(0, ${(-scrollY).toFixed(2)}px, 0)`;

      // 3. Row strip entrance + typing reveal + active optical glass highlight
      let activeRow = null;
      let activeTypedFrac = 0;

      for (const r of this.rowEls) {
        const dt = localMs - r.appearMs;
        const op = S.smoothstep(0, 220, dt);
        const sp = S.spring01(Math.max(0, dt) / 1000, 15, 0.80);
        r.el.style.opacity = op.toFixed(3);
        r.el.style.transform = `translate3d(0, ${((1 - sp) * 12).toFixed(2)}px, 0)`;

        const frac = S.clamp((dt - 40) / r.typeDur, 0, 1);
        const chars = Math.round(r.fullTitle.length * S.easeOutCubic(frac));
        r.titleEl.textContent = r.fullTitle.slice(0, chars);

        const isTyping = dt >= 0 && frac < 0.99;
        r.el.classList.toggle("is-glass-active", isTyping);
        if (isTyping) {
          activeRow = r;
          activeTypedFrac = frac;
        }
      }

      // 4. Floating optical glass pill indicator near active row
      if (activeRow) {
        const pos = this._rowTargetPos(activeRow, scrollY);
        const pillX = Math.min(1700, pos.x + 120 + activeTypedFrac * 360);
        const pillY = Math.max(150, Math.min(820, pos.y - 44));
        this.glassPill.style.left = `${pillX.toFixed(1)}px`;
        this.glassPill.style.top = `${pillY.toFixed(1)}px`;
        this.glassPill.style.opacity = "0.94";
        this.glassPill.textContent = `#${String(activeRow.idx + 1).padStart(2, "0")} · ${(activeTypedFrac * 100).toFixed(0)}%`;
      } else {
        this.glassPill.style.opacity = "0";
      }

      // 5. Render deterministic Liquid Glass Swarm Cursors + Crystal Ripples on Canvas (Page 1 only!)
      this._renderSwarmCanvas(localMs, dur, activeRow, activeTypedFrac, scrollY);
    }

    _renderSwarmCanvas(localMs, dur, activeRow, activeTypedFrac, scrollY) {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.clearRect(0, 0, 1920, 1024);

      // Gentle entrance & clean fade-out right before Page 2
      const swarmAlpha =
        S.smoothstep(60, 320, localMs) *
        (1 - S.smoothstep(dur - 480, dur - 80, localMs));
      if (swarmAlpha <= 0.01) return;

      const tSec = localMs / 1000;
      ctx.save();
      ctx.globalAlpha = swarmAlpha;

      // Expanding crystal ripples at each newly crystallized row
      for (const r of this.rowEls) {
        const age = (localMs - r.appearMs) / 1000;
        if (age > 0 && age < 0.65) {
          const pos = this._rowTargetPos(r, scrollY);
          const u = age / 0.65;
          const rad = 8 + S.easeOutCubic(u) * 44;
          ctx.save();
          ctx.globalAlpha = swarmAlpha * (1 - u) * 0.48;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
          ctx.lineWidth = 2.0 * (1 - u * 0.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rad * 0.72, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(200, 85, 53, 0.28)";
          ctx.lineWidth = 1.0;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw crystal glass swarm cursors from siweimidu/liquid-glass-swarm-cursors atlas
      const atlas = this.atlas;
      const activePos = activeRow ? this._rowTargetPos(activeRow, scrollY) : null;

      for (const ag of this.swarmAgents) {
        let x, y, shape = ag.shape, pressed = false;
        if (ag.id === 0 && activePos) {
          // Lead typing cursor tracks the active row title edge smoothly
          x = activePos.x + 42 + activeTypedFrac * Math.min(540, activeRow.fullTitle.length * 20);
          y = activePos.y;
          shape = "ibeam";
          pressed = Math.sin(localMs * 0.045) > 0.35;
        } else if (ag.id === 1 && activePos) {
          // Companion pointer frames the active row card
          x = activePos.x - 10 + Math.sin(tSec * 2.4) * 14;
          y = activePos.y + 8 + Math.cos(tSec * 2.1) * 10;
          shape = "arrow";
          pressed = activeTypedFrac < 0.22;
        } else {
          // Ambient crystal swarm gliding gracefully across Page 1
          const a = tSec * ag.speed + ag.phase;
          x = ag.orbitX + Math.cos(a) * ag.ampX + Math.sin(a * 0.63) * 42;
          y = ag.orbitY + Math.sin(a * 1.15) * ag.ampY;
          x = S.clamp(x, 60, 1840);
          y = S.clamp(y, 70, 880);
          pressed = Math.sin(a * 2.7) > 0.86;
        }

        if (atlas) {
          const sprite = atlas.get(shape, "light", pressed);
          const drawSz = (atlas.size + atlas.pad * 2) * 1.12;
          const off = atlas.pad * 1.12;
          ctx.drawImage(sprite, x - off, y - off, drawSz, drawSz);
        } else {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  global.LiquidGlassIntro = LiquidGlassIntro;
})(typeof window !== "undefined" ? window : globalThis);
