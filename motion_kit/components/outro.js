/**
 * Interactive Liquid Glass Outro Scene (outro.js)
 *
 * 1:1 Choreography + Liquid Glass Upgrade:
 *   0.0s -> 1.0s: Frosted Liquid Glass card blooms with "今日播送完毕" + Today's Date Pill
 *   1.0s -> 2.3s: Clean champagne glass pointer glides smoothly to click "♡ 点赞" -> "♥ 已赞" (heart burst!)
 *   2.3s -> 3.4s: Pointer glides to "+ 关注" -> "✓ 已关注"
 *   3.4s -> 5.5s: Title flips with spring to "明天见", date advances +1 day ("AI资讯 · 不见不散！"),
 *                 warm deterministic confetti particles bloom while Claude大小姐 waves goodbye!
 */
(function (global) {
  "use strict";

  const S = global.FeimaoSpring;

  class OutroScene {
    constructor(containerEl, episode) {
      this.root = containerEl;
      this.ep = episode || {};
      this.confetti = this._genConfetti();
      this._build();
    }

    _genConfetti() {
      const rng = S.mulberry32(20261209);
      const colors = ["#B83B28", "#D97757", "#F4B942", "#52A889", "#E85D75"];
      const list = [];
      for (let i = 0; i < 34; i++) {
        const ang = -Math.PI * 0.85 + rng() * Math.PI * 0.7;
        const spd = 160 + rng() * 340;
        list.push({
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          rot0: rng() * 360,
          vrot: (rng() - 0.5) * 420,
          w: 9 + rng() * 8,
          h: 6 + rng() * 6,
          c: colors[i % colors.length],
        });
      }
      return list;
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
      this.layer = document.createElement("div");
      this.layer.style.cssText =
        "position:absolute;inset:48px 0 92px 0;display:flex;align-items:center;justify-content:center;z-index:20;overflow:hidden;";

      // Confetti canvas behind card
      this.confCanvas = document.createElement("canvas");
      this.confCanvas.width = 1920;
      this.confCanvas.height = 940;
      this.confCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;";
      this.confCtx = this.confCanvas.getContext("2d");
      this.layer.appendChild(this.confCanvas);

      // Liquid Glass center card (shifted slightly left so Claude大小姐 stands elegantly on right!)
      this.card = document.createElement("div");
      this.card.style.cssText =
        "position:relative;z-index:2;width:720px;padding:48px 56px;border-radius:32px;transform:translateX(-110px);" +
        "background:rgba(255,253,249,0.74);backdrop-filter:blur(28px) saturate(165%);-webkit-backdrop-filter:blur(28px) saturate(165%);" +
        "border:1.5px solid rgba(255,255,255,0.94);box-shadow:var(--lg-shadow);" +
        "display:flex;flex-direction:column;align-items:center;text-align:center;";

      this.titleEl = document.createElement("div");
      this.titleEl.style.cssText =
        "font-size:56px;font-weight:900;color:#2B2623;letter-spacing:0.04em;line-height:1.15;margin-bottom:20px;";
      this.titleEl.textContent = "今日播送完毕";
      this.card.appendChild(this.titleEl);

      this.datePill = document.createElement("div");
      this.datePill.style.cssText =
        "padding:9px 26px;border-radius:999px;background:#B83B28;color:#FFFDF9;font-size:19px;font-weight:700;" +
        "box-shadow:0 6px 20px rgba(184,59,40,0.28);margin-bottom:28px;";
      this.datePill.textContent = `📅 ${this.ep.todayLabel || "12月9日 周三"}`;
      this.card.appendChild(this.datePill);

      const btnRow = document.createElement("div");
      btnRow.style.cssText = "display:flex;gap:18px;align-items:center;justify-content:center;";

      this.likeBtn = document.createElement("div");
      this.likeBtn.style.cssText =
        "padding:12px 30px;border-radius:999px;font-size:20px;font-weight:700;" +
        "background:rgba(255,255,255,0.88);border:1.5px solid rgba(43,38,35,0.14);color:#2B2623;";
      this.likeBtn.textContent = "🤍 点赞";

      this.followBtn = document.createElement("div");
      this.followBtn.style.cssText =
        "padding:12px 30px;border-radius:999px;font-size:20px;font-weight:700;" +
        "background:#B83B28;border:1.5px solid #B83B28;color:#FFFDF9;";
      this.followBtn.textContent = "+ 关注";

      btnRow.appendChild(this.likeBtn);
      btnRow.appendChild(this.followBtn);
      this.card.appendChild(btnRow);

      // Minimal champagne pointer inside card
      this.pointer = document.createElement("div");
      this.pointer.style.cssText =
        "position:absolute;width:24px;height:24px;border-radius:50%;pointer-events:none;" +
        "background:radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F4D2B8 65%, #D97757 100%);" +
        "border:2px solid #FFFFFF;box-shadow:0 4px 16px rgba(184,59,40,0.35);opacity:0;";
      this.card.appendChild(this.pointer);

      this.layer.appendChild(this.card);
      this.root.appendChild(this.layer);
    }

    render(elapsedMs) {
      const spIn = S.spring01(elapsedMs / 1000, 12.5, 0.72);
      const alpha = S.smoothstep(0, 400, elapsedMs);
      this.card.style.opacity = alpha.toFixed(3);
      this.card.style.transform = `translate3d(-110px, ${((1 - spIn) * 32).toFixed(2)}px, 0) scale(${(0.92 + 0.08 * spIn).toFixed(4)})`;

      // Button states + pointer trajectory
      const liked = elapsedMs >= 1450;
      const followed = elapsedMs >= 2650;
      const flipped = elapsedMs >= 3350;

      if (liked) {
        const lSp = S.spring01((elapsedMs - 1450) / 1000, 18.0, 0.55);
        this.likeBtn.textContent = "❤️ 已赞";
        this.likeBtn.style.background = "rgba(184,59,40,0.12)";
        this.likeBtn.style.borderColor = "rgba(184,59,40,0.35)";
        this.likeBtn.style.color = "#B83B28";
        this.likeBtn.style.transform = `scale(${(1 + Math.sin(Math.min(1, (elapsedMs - 1450) / 220) * Math.PI) * 0.10 * lSp).toFixed(4)})`;
      } else {
        this.likeBtn.textContent = "🤍 点赞";
        this.likeBtn.style.background = "rgba(255,255,255,0.88)";
        this.likeBtn.style.borderColor = "rgba(43,38,35,0.14)";
        this.likeBtn.style.color = "#2B2623";
        this.likeBtn.style.transform = "scale(1)";
      }

      if (followed) {
        const fSp = S.spring01((elapsedMs - 2650) / 1000, 18.0, 0.55);
        this.followBtn.textContent = "✓ 已关注";
        this.followBtn.style.background = "rgba(43,38,35,0.08)";
        this.followBtn.style.borderColor = "rgba(43,38,35,0.18)";
        this.followBtn.style.color = "#2B2623";
        this.followBtn.style.transform = `scale(${(1 + Math.sin(Math.min(1, (elapsedMs - 2650) / 220) * Math.PI) * 0.09 * fSp).toFixed(4)})`;
      } else {
        this.followBtn.textContent = "+ 关注";
        this.followBtn.style.background = "#B83B28";
        this.followBtn.style.borderColor = "#B83B28";
        this.followBtn.style.color = "#FFFDF9";
        this.followBtn.style.transform = "scale(1)";
      }

      if (flipped) {
        const flipAge = (elapsedMs - 3350) / 1000;
        const flipSp = S.spring01(flipAge, 14.0, 0.65);
        this.titleEl.textContent = "明天见";
        this.titleEl.style.transform = `translateY(${((1 - flipSp) * 18).toFixed(1)}px) scale(${(0.9 + 0.1 * flipSp).toFixed(3)})`;
        this.datePill.textContent = `📅 ${this.ep.tomorrowLabel || "12月10日 周四"}  AI资讯 · 不见不散！`;
      } else {
        this.titleEl.textContent = "今日播送完毕";
        this.titleEl.style.transform = "none";
        this.datePill.textContent = `📅 ${this.ep.todayLabel || "12月9日 周三"}`;
      }

      // Pointer glide between Like (x:275, y:235) and Follow (x:445, y:235)
      if (elapsedMs > 700 && elapsedMs < 3300) {
        const pOp = S.smoothstep(700, 1000, elapsedMs) * (1 - S.smoothstep(2950, 3300, elapsedMs));
        const uMove = S.easeInOutCubic(S.clamp((elapsedMs - 1650) / 850, 0, 1));
        const px = S.lerp(275, 445, uMove);
        const py = S.lerp(235, 235, uMove) - Math.sin(uMove * Math.PI) * 18;
        this.pointer.style.opacity = pOp.toFixed(3);
        this.pointer.style.left = `${px.toFixed(1)}px`;
        this.pointer.style.top = `${py.toFixed(1)}px`;
      } else {
        this.pointer.style.opacity = "0";
      }

      // Deterministic confetti burst after flip (3.35s+)
      const ctx = this.confCtx;
      ctx.clearRect(0, 0, 1920, 940);
      if (flipped) {
        const dt = (elapsedMs - 3350) / 1000;
        const cx0 = 850;
        const cy0 = 330;
        const g = 340;
        const fade = 1 - S.smoothstep(1.8, 3.0, dt);
        if (fade > 0.01) {
          for (const p of this.confetti) {
            const x = cx0 + p.vx * dt;
            const y = cy0 + p.vy * dt + 0.5 * g * dt * dt;
            const rot = (p.rot0 + p.vrot * dt) * (Math.PI / 180);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.translate(x, y);
            ctx.rotate(rot);
            ctx.fillStyle = p.c;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
          }
        }
      }
    }
  }

  global.OutroScene = OutroScene;
})(typeof window !== "undefined" ? window : globalThis);
