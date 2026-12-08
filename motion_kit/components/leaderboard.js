/**
 * Final Page: Artificial Analysis 模型榜 · 智能指数 (leaderboard.js)
 *
 * Displays live daily Top-10 Intelligence Index fetched from artificialanalysis.ai
 * styled 1:1 in 猫Feimao's warm parchment editorial system (#FAF8F3 card, #C85032 / #3A506B bars),
 * plus bottom farewell bar ("今日播送完毕 · 点赞关注明天见") clicked by a sleek crystal glass cursor
 * while Claude大小姐 waves goodbye on the right!
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  const FALLBACK_MODELS = [
    { rank: 1, name: "Claude Fable 5.2 (max)", creator: "Anthropic", creatorColor: "#cc785c", intelligenceIndex: 64.8, isReasoning: true },
    { rank: 2, name: "GPT-6.2 Astra (max)", creator: "OpenAI", creatorColor: "#1f1f1f", intelligenceIndex: 62.2, isReasoning: true },
    { rank: 3, name: "Gemini 4 Neon (xhigh)", creator: "Google", creatorColor: "#34A853", intelligenceIndex: 61.5, isReasoning: true },
    { rank: 4, name: "Gemini 4 Carbon (high)", creator: "Google", creatorColor: "#34A853", intelligenceIndex: 60.1, isReasoning: true },
    { rank: 5, name: "Claude Opus 5.5 (max)", creator: "Anthropic", creatorColor: "#cc785c", intelligenceIndex: 59.1, isReasoning: true },
  ];

  class LeaderboardScene {
    constructor(containerEl, episode) {
      this.root = containerEl;
      this.ep = episode || {};
      this.lb = this.ep.leaderboard || {};
      this.models = (this.lb.models && this.lb.models.length ? this.lb.models : FALLBACK_MODELS).slice(0, 10);
      this.rows = [];
      this._build();
    }

    _esc(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _build() {
      this.root.innerHTML = "";
      this.wrap = document.createElement("div");
      this.wrap.style.cssText =
        "position:absolute;inset:52px 72px 86px 72px;display:flex;flex-direction:column;align-items:center;z-index:20;";

      // 1. Header Row
      this.headEl = document.createElement("div");
      this.headEl.style.cssText =
        "width:100%;display:flex;align-items:center;justify-content:center;gap:16px;padding:18px 0 14px 0;flex-shrink:0;";
      const dateStr = this.lb.fetchedAt || this.ep.date || "";
      this.headEl.innerHTML =
        `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#C85032" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16M7 16V9m5 7V4m5 12v-6"/></svg>` +
        `<h1 style="font-size:38px;font-weight:800;color:var(--fm-terracotta);letter-spacing:0.01em;">Artificial Analysis 模型榜 · 智能指数</h1>` +
        `<span style="padding:4px 12px;border-radius:999px;background:#EAE2D3;border:1px solid #D5CBB9;font-size:14px;font-weight:700;color:#58504A;">${this._esc(dateStr)} 实时采集</span>`;
      this.wrap.appendChild(this.headEl);

      // 2. Top-10 Leaderboard Card (#FAF8F3 matching 1:1 Bento aesthetic, left-shifted slightly to give mascot room)
      this.card = document.createElement("div");
      this.card.style.cssText =
        "width:1460px;align-self:flex-start;margin-left:20px;border-radius:22px;padding:18px 30px;" +
        "background:var(--fm-card-bg);border:1px solid rgba(255,255,255,0.88);" +
        "box-shadow:0 6px 24px rgba(48,38,28,0.065);display:flex;flex-direction:column;gap:9px;";

      const maxScore = Math.max(70, ...this.models.map((m) => Number(m.intelligenceIndex || 0))) * 1.08;
      this.rows = this.models.map((m, i) => {
        const row = document.createElement("div");
        const isTop3 = i < 3;
        row.style.cssText =
          "display:grid;grid-template-columns:46px 340px 140px 1fr 78px;align-items:center;gap:14px;height:44px;" +
          "padding:0 12px;border-radius:12px;" +
          (i % 2 === 0 ? "background:rgba(234,226,211,0.28);" : "");

        const badgeBg = isTop3 ? "var(--fm-terracotta)" : "#EAE2D3";
        const badgeFg = isTop3 ? "#FFFFFF" : "#48413C";
        const barGrad = isTop3
          ? "linear-gradient(90deg, #DF6D4A 0%, #C85032 100%)"
          : "linear-gradient(90deg, #567191 0%, #3A506B 100%)";
        const pct = Math.min(100, Math.max(8, (Number(m.intelligenceIndex || 0) / maxScore) * 100));
        const tagHtml = m.isOpenWeights
          ? `<span style="margin-left:8px;padding:2px 7px;border-radius:5px;background:rgba(62,107,92,0.12);color:#3E6B5C;font-size:12px;font-weight:700;">开源</span>`
          : "";

        row.innerHTML =
          `<div style="width:34px;height:28px;border-radius:8px;background:${badgeBg};color:${badgeFg};font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center;">${m.rank || i + 1}</div>` +
          `<div style="font-size:19px;font-weight:700;color:var(--fm-ink-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this._esc(m.name)}${tagHtml}</div>` +
          `<div style="display:flex;align-items:center;gap:7px;font-size:15px;font-weight:600;color:#58504A;white-space:nowrap;overflow:hidden;">` +
            `<span style="width:9px;height:9px;border-radius:50%;background:${this._esc(m.creatorColor || "#3A506B")};flex-shrink:0;"></span>` +
            `<span>${this._esc(m.creator || "")}</span>` +
          `</div>` +
          `<div style="height:20px;border-radius:10px;background:#EAE2D3;overflow:hidden;position:relative;">` +
            `<div class="lb-bar-fill" style="height:100%;width:0%;border-radius:10px;background:${barGrad};"></div>` +
          `</div>` +
          `<div class="lb-score-val" style="text-align:right;font-family:var(--fm-font-mono);font-size:19px;font-weight:800;color:${isTop3 ? "var(--fm-terracotta)" : "#3A506B"};">0.0</div>`;

        this.card.appendChild(row);
        return {
          el: row,
          bar: row.querySelector(".lb-bar-fill"),
          scoreEl: row.querySelector(".lb-score-val"),
          targetPct: pct,
          targetScore: Number(m.intelligenceIndex || 0),
          delayMs: 140 + i * 95,
        };
      });

      this.wrap.appendChild(this.card);

      // 3. Compact Editorial Farewell Row (left of Claude大小姐 goodbye corner!)
      this.byeRow = document.createElement("div");
      this.byeRow.style.cssText =
        "position:relative;margin-top:18px;margin-left:-120px;display:flex;align-items:center;justify-content:center;gap:18px;";

      this.byeTitle = document.createElement("div");
      this.byeTitle.style.cssText =
        "font-size:26px;font-weight:800;color:var(--fm-terracotta);padding:8px 20px;border-radius:999px;background:#FAF8F3;border:1px solid #D5CBB9;";
      this.byeTitle.textContent = `今日播送完毕 · ${this.ep.todayLabel || "明日再会"}`;

      this.likeBtn = document.createElement("div");
      this.likeBtn.style.cssText =
        "padding:9px 24px;border-radius:999px;font-size:18px;font-weight:700;background:#FFFFFF;border:1.5px solid #D5CBB9;color:#2B2623;";
      this.likeBtn.textContent = "♡ 点赞";

      this.followBtn = document.createElement("div");
      this.followBtn.style.cssText =
        "padding:9px 24px;border-radius:999px;font-size:18px;font-weight:700;background:var(--fm-terracotta);border:1.5px solid var(--fm-terracotta);color:#FFFFFF;";
      this.followBtn.textContent = "+ 关注";

      // Physical transparent glass arrow cursor for farewell CTA click
      this.cursorSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.cursorSvg.setAttribute("width", "32");
      this.cursorSvg.setAttribute("height", "36");
      this.cursorSvg.setAttribute("viewBox", "0 0 28 36");
      this.cursorSvg.style.cssText = "position:absolute;top:16px;left:360px;pointer-events:none;opacity:0;";
      this.cursorSvg.innerHTML =
        `<path d="M2 2 L2 28 L9 21.5 L14.5 32 L18.8 30 L13.5 19.5 L22.5 19.5 Z" fill="rgba(255,255,255,0.78)" stroke="rgba(68,82,98,0.62)" stroke-width="1.4" stroke-linejoin="round"/>`;

      this.byeRow.appendChild(this.byeTitle);
      this.byeRow.appendChild(this.likeBtn);
      this.byeRow.appendChild(this.followBtn);
      this.byeRow.appendChild(this.cursorSvg);
      this.wrap.appendChild(this.byeRow);

      this.root.appendChild(this.wrap);
    }

    render(elapsedMs) {
      const hSp = S.spring01(elapsedMs / 1000, 14.5, 0.78);
      this.headEl.style.opacity = S.smoothstep(0, 260, elapsedMs).toFixed(3);
      this.headEl.style.transform = `translate3d(0, ${((1 - hSp) * 14).toFixed(2)}px, 0)`;

      const cSp = S.spring01((elapsedMs - 60) / 1000, 13.5, 0.76);
      this.card.style.opacity = S.smoothstep(40, 320, elapsedMs).toFixed(3);
      this.card.style.transform = `translate3d(0, ${((1 - cSp) * 20).toFixed(2)}px, 0)`;

      for (const r of this.rows) {
        const dt = (elapsedMs - r.delayMs) / 1000;
        const al = S.smoothstep(r.delayMs - 40, r.delayMs + 240, elapsedMs);
        const barSp = S.spring01(Math.max(0, dt - 0.08), 9.2, 0.78);
        r.el.style.opacity = al.toFixed(3);
        r.el.style.transform = `translate3d(${((1 - S.smoothstep(0, 0.35, Math.max(0, dt))) * 14).toFixed(2)}px, 0, 0)`;
        r.bar.style.width = `${(r.targetPct * barSp).toFixed(2)}%`;
        r.scoreEl.textContent = (r.targetScore * Math.min(1, barSp)).toFixed(1);
      }

      // Farewell row + CTA click choreography (3.6s Like, 4.55s Follow)
      const byeAl = S.smoothstep(1800, 2350, elapsedMs);
      this.byeRow.style.opacity = byeAl.toFixed(3);

      const liked = elapsedMs >= 3600;
      const followed = elapsedMs >= 4550;
      const flipped = elapsedMs >= 5000;

      if (liked) {
        this.likeBtn.textContent = "♥ 已赞";
        this.likeBtn.style.background = "rgba(200,80,50,0.10)";
        this.likeBtn.style.borderColor = "var(--fm-terracotta)";
        this.likeBtn.style.color = "var(--fm-terracotta)";
      } else {
        this.likeBtn.textContent = "♡ 点赞";
        this.likeBtn.style.background = "#FFFFFF";
        this.likeBtn.style.borderColor = "#D5CBB9";
        this.likeBtn.style.color = "#2B2623";
      }

      if (followed) {
        this.followBtn.textContent = "✓ 已关注";
        this.followBtn.style.background = "#EAE2D3";
        this.followBtn.style.borderColor = "#D5CBB9";
        this.followBtn.style.color = "#2B2623";
      } else {
        this.followBtn.textContent = "+ 关注";
        this.followBtn.style.background = "var(--fm-terracotta)";
        this.followBtn.style.borderColor = "var(--fm-terracotta)";
        this.followBtn.style.color = "#FFFFFF";
      }

      if (flipped) {
        this.byeTitle.textContent = `${this.ep.tomorrowLabel || "明天"} · 不见不散！`;
      } else {
        this.byeTitle.textContent = `今日播送完毕 · ${this.ep.todayLabel || "明日再会"}`;
      }

      if (elapsedMs >= 2900 && elapsedMs <= 5300) {
        const op = S.smoothstep(2900, 3200, elapsedMs) * (1 - S.smoothstep(4950, 5300, elapsedMs));
        const u = S.easeInOutCubic(S.clamp((elapsedMs - 3700) / 800, 0, 1));
        const cx = S.lerp(418, 536, u);
        const cy = 22 - Math.sin(u * Math.PI) * 14;
        this.cursorSvg.style.opacity = op.toFixed(3);
        this.cursorSvg.style.left = `${cx.toFixed(1)}px`;
        this.cursorSvg.style.top = `${cy.toFixed(1)}px`;
      } else {
        this.cursorSvg.style.opacity = "0";
      }
    }
  }

  global.LeaderboardScene = LeaderboardScene;
})(typeof window !== "undefined" ? window : globalThis);
