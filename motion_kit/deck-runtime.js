/**
 * Master Deterministic Video Deck Runtime (deck-runtime.js)
 * Exposes `window.AIDailyDeck` for both 60fps interactive `showcase.html`
 * and headless Chromium parallel frame capture (`ai_daily_studio/render/fast_render.py`).
 */
(function (global) {
  "use strict";

  const S = global.MotionSpring;
  const SLIDE_TRANSITION_MS = 460;

  const BG_MOBIUS_SVG = `<svg class="ad-bg-mobius" viewBox="0 0 1920 1080" fill="none"><path d="M1675.8 397.9L1685.1 422.1L1690.8 447.1L1692.6 473.0L1690.6 499.5L1684.6 526.5L1674.6 553.7L1660.5 581.1L1642.4 608.3L1620.4 635.2L1594.4 661.5L1564.6 687.1L1531.2 711.8L1494.4 735.3L1454.4 757.4L1411.4 778.0L1365.7 796.9L1317.8 813.8L1267.8 828.8L1216.3 841.5L1163.6 852.0L1110.1 860.1L1056.2 865.8L1002.2 869.1L948.7 869.9L896.0 868.3L844.5 864.3L794.5 858.0L746.3 849.4L700.3 838.8L656.7 826.1L615.7 811.5L577.6 795.2L542.6 777.4L510.7 758.1L482.1 737.6L456.8 716.1L434.8 693.7L416.3 670.5L401.1 646.8L389.3 622.7L380.7 598.4L375.4 574.0L373.1 549.6L373.8 525.5L377.3 501.6L383.6 478.2L392.5 455.4L403.8 433.2L417.3 411.7L433.0 391.0L450.7 371.3L470.2 352.4L491.3 334.6L513.9 317.9L537.9 302.2L563.1 287.7L589.3 274.4L616.4 262.2L644.3 251.3L672.8 241.6L701.8 233.1L731.1 225.9L760.8 219.9L790.5 215.2L820.3 211.7L850.0 209.4L879.5 208.4L908.7 208.5L937.5 209.8L965.9 212.3L993.7 215.9L1020.9 220.6L1047.4 226.4L1073.1 233.3L1098.0 241.2L1121.9 250.1L1144.9 260.0L1166.9 270.9L1187.8 282.6L1207.5 295.2L1226.1 308.7L1243.5 322.9L1259.5 338.0L1274.3 353.7L1287.7 370.1L1299.7 387.2L1310.3 404.9L1319.4 423.2L1326.9 441.9L1333.0 461.2L1337.4 480.9L1340.3 500.9L1341.5 521.3L1341.1 541.9L1339.0 562.7L1335.2 583.7L1329.6 604.8L1322.4 625.9L1313.4 647.0L1302.7 667.9L1290.2 688.6L1276.0 709.1L1260.1 729.2L1242.5 748.9L1223.3 768.1L1202.5 786.6L1180.1 804.4L1156.2 821.5L1131.0 837.6L1104.4 852.8L1076.6 866.9L1047.7 879.9L1017.8 891.6L987.1 902.0L955.7 911.0L923.7 918.6L891.3 924.6L858.8 929.0L826.2 931.8L793.7 932.9L761.7 932.3L730.1 930.0L699.4 925.9L669.5 920.1L640.8 912.6L613.4 903.4L587.4 892.5L563.2 880.0L540.8 866.0L520.3 850.5L502.0 833.6L486.0 815.5L472.3 796.1L461.0 775.6L452.3 754.1L446.2 731.7L442.7 708.5L442.0 684.7L443.9 660.4L448.6 635.7L456.0 610.8L466.0 585.7L478.7 560.5L493.9 535.5L511.7 510.7L531.9 486.3L554.5 462.3L579.3 438.8L606.3 416.1L635.4 394.1L666.3 373.0L699.1 352.8L733.6 333.7L769.5 315.8L806.9 299.0L845.5 283.5L885.1 269.4L925.7 256.7L967.0 245.5L1008.9 235.9L1051.3 227.8L1093.8 221.3L1136.4 216.5L1178.9 213.5L1221.0 212.1L1262.6 212.5L1303.5 214.7L1343.5 218.7L1382.4 224.5L1419.9 232.0L1455.9 241.3L1490.1 252.4L1522.4 265.1L1552.4 279.6L1580.1 295.7L1605.2 313.3L1627.6 332.5L1646.9 353.0L1663.0 374.9Z" stroke="rgba(155, 138, 118, 0.34)" stroke-width="2.0" stroke-dasharray="10 8"/><path d="M1586.7 414.4L1594.4 437.4L1599.0 461.2L1600.3 485.7L1598.3 510.7L1593.0 536.1L1584.3 561.7L1572.2 587.4L1556.7 613.0L1537.9 638.3L1515.8 663.2L1490.5 687.5L1462.1 711.1L1430.8 733.7L1396.7 755.1L1360.1 775.3L1321.1 794.1L1280.1 811.3L1237.3 826.8L1192.9 840.4L1147.4 852.2L1100.9 862.0L1053.8 869.7L1006.5 875.3L959.2 878.7L912.4 880.0L866.2 879.2L820.9 876.2L777.0 871.2L734.6 864.1L694.0 855.2L655.4 844.3L619.0 831.8L585.1 817.6L553.7 802.0L525.0 784.9L499.0 766.6L476.0 747.3L455.9 726.9L438.7 705.8L424.5 683.9L413.3 661.6L405.0 638.8L399.7 615.7L397.2 592.5L397.4 569.3L400.4 546.2L405.9 523.2L414.0 500.6L424.5 478.4L437.2 456.7L452.1 435.5L469.1 415.1L487.9 395.3L508.6 376.4L530.9 358.4L554.7 341.2L579.9 325.1L606.4 309.9L634.0 295.9L662.7 282.9L692.2 271.0L722.5 260.3L753.4 250.8L784.8 242.5L816.6 235.4L848.7 229.6L881.0 225.0L913.3 221.6L945.5 219.5L977.6 218.7L1009.3 219.1L1040.7 220.8L1071.5 223.7L1101.8 227.9L1131.3 233.3L1160.0 240.0L1187.8 247.8L1214.5 256.8L1240.1 267.0L1264.5 278.3L1287.6 290.6L1309.3 304.1L1329.5 318.6L1348.2 334.0L1365.1 350.4L1380.3 367.7L1393.7 385.9L1405.2 404.8L1414.7 424.4L1422.1 444.7L1427.5 465.6L1430.7 487.0L1431.8 508.9L1430.6 531.0L1427.2 553.5L1421.4 576.1L1413.4 598.8L1403.2 621.5L1390.6 644.0L1375.8 666.3L1358.8 688.3L1339.7 709.8L1318.4 730.7L1295.1 751.0L1269.9 770.5L1242.8 789.1L1214.1 806.8L1183.8 823.3L1152.0 838.6L1119.0 852.6L1084.9 865.2L1049.8 876.4L1014.0 886.1L977.6 894.1L941.0 900.5L904.1 905.2L867.4 908.1L830.9 909.3L795.0 908.7L759.7 906.4L725.4 902.3L692.2 896.4L660.3 888.9L629.9 879.7L601.1 868.8L574.2 856.5L549.2 842.7L526.3 827.5L505.7 810.9L487.4 793.2L471.5 774.4L458.1 754.6L447.3 734.0L439.0 712.5L433.4 690.4L430.4 667.8L430.1 644.7L432.4 621.3L437.2 597.7L444.7 574.1L454.6 550.5L467.0 527.0L481.8 503.7L498.9 480.9L518.3 458.4L539.7 436.5L563.2 415.2L588.6 394.7L615.8 374.9L644.7 356.0L675.2 338.1L707.1 321.2L740.3 305.4L774.7 290.7L810.2 277.3L846.6 265.1L883.7 254.3L921.5 244.8L959.7 236.7L998.2 230.0L1037.0 224.8L1075.7 221.1L1114.3 219.0L1152.5 218.4L1190.3 219.4L1227.5 221.9L1263.9 226.1L1299.2 231.8L1333.5 239.1L1366.4 247.9L1397.9 258.3L1427.7 270.2L1455.7 283.6L1481.6 298.5L1505.5 314.7L1527.0 332.3L1546.0 351.1L1562.4 371.1L1576.0 392.2Z" stroke="rgba(155, 138, 118, 0.20)" stroke-width="1.35" stroke-dasharray="6 9"/><path d="M1504.4 429.6L1510.3 449.3L1514.1 469.6L1515.7 490.3L1515.1 511.4L1512.2 532.9L1507.0 554.5L1499.5 576.2L1489.8 598.0L1477.8 619.7L1463.5 641.2L1447.0 662.5L1428.3 683.3L1407.4 703.7L1384.6 723.6L1359.8 742.7L1333.1 761.1L1304.6 778.6L1274.6 795.2L1243.0 810.6L1210.1 825.0L1176.0 838.1L1140.9 850.0L1104.9 860.5L1068.2 869.5L1031.1 877.2L993.6 883.3L956.1 887.9L918.6 891.0L881.3 892.5L844.5 892.4L808.4 890.8L773.0 887.7L738.6 883.0L705.3 876.9L673.3 869.4L642.7 860.4L613.7 850.2L586.3 838.7L560.8 826.0L537.1 812.1L515.3 797.2L495.6 781.4L478.0 764.7L462.5 747.2L449.2 729.0L438.0 710.1L429.1 690.8L422.4 671.0L417.9 650.9L415.6 630.4L415.4 609.8L417.4 589.2L421.5 568.4L427.6 547.8L435.7 527.3L445.7 507.0L457.6 487.0L471.2 467.3L486.6 448.0L503.7 429.2L522.3 411.0L542.4 393.3L564.0 376.2L586.8 359.9L610.9 344.2L636.1 329.4L662.4 315.3L689.7 302.2L717.8 289.9L746.8 278.5L776.4 268.1L806.6 258.6L837.3 250.2L868.4 242.8L899.9 236.4L931.5 231.1L963.3 226.9L995.1 223.8L1026.9 221.8L1058.4 221.0L1089.7 221.2L1120.7 222.6L1151.2 225.2L1181.1 228.8L1210.3 233.6L1238.9 239.6L1266.5 246.6L1293.2 254.8L1318.8 264.0L1343.3 274.3L1366.5 285.7L1388.4 298.1L1408.9 311.4L1427.8 325.8L1445.1 341.0L1460.7 357.2L1474.5 374.2L1486.4 391.9L1496.4 410.4Z" stroke="rgba(155, 138, 118, 0.22)" stroke-width="1.4" stroke-dasharray="4 10"/><path d="M1333.0 461.2L1675.8 397.9M1341.1 511.0L1692.2 460.0M1339.0 562.7L1684.6 526.5M1326.2 615.4L1652.0 594.7M1302.7 667.9L1594.4 661.5M1268.3 719.2L1513.2 723.7M1223.3 768.1L1411.4 778.0M1168.4 813.1L1293.0 821.6M1104.4 852.8L1163.6 852.0M1032.9 885.9L1029.2 867.7M955.7 911.0L896.0 868.3M875.1 927.0L770.1 854.0M793.7 932.9L656.7 826.1M714.6 928.1L559.7 786.5M640.8 912.6L482.1 737.6M575.1 886.5L425.2 682.2M520.3 850.5L389.3 622.7M478.8 805.9L373.9 561.8M452.3 754.1L377.3 501.6M442.0 696.7L397.8 444.2M448.6 635.7L433.0 391.0M472.0 573.1L480.6 343.4M511.7 510.7L537.9 302.2M566.6 450.5L602.7 268.2M635.4 394.1L672.8 241.6M716.1 343.1L745.9 222.8M806.9 299.0L820.3 211.7M905.3 262.9L894.1 208.3M1008.9 235.9L965.9 212.3M1115.1 218.7L1034.2 223.4M1221.0 212.1L1098.0 241.2M1323.6 216.5L1156.0 265.3M1419.9 232.0L1207.5 295.2M1506.5 258.5L1251.7 330.3M1580.1 295.7L1287.7 370.1M1637.6 342.6L1315.0 414.0" stroke="rgba(155, 138, 118, 0.14)" stroke-width="1.1" stroke-dasharray="4 6"/></svg>`;

  class AIDailyDeckController {
    constructor() {
      this.ep = null;
      this.tl = null;
      this.stage = null;
      this.bentoCache = new Map();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
    }

    init(episodeData, options) {
      this.ep = episodeData || {};
      this.opts = options || {};
      this.tl = this._buildTimeline(this.ep);

      const stage = document.getElementById("ad-stage") || document.body;
      this.stage = stage;
      stage.innerHTML = "";
      stage.classList.add("ad-stage");

      // Faint dashed geometric arcs background matching 1:1 AI Daily Studio ref_bento_4x2.png
      stage.insertAdjacentHTML("beforeend", BG_MOBIUS_SVG);

      // Scene containers
      this.introLayer = document.createElement("div");
      this.bentoLayer = document.createElement("div");
      this.bentoPrevLayer = document.createElement("div");
      this.popupLayer = document.createElement("div");
      this.outroLayer = document.createElement("div");
      this.chromeLayer = document.createElement("div");
      this.mascotLayer = document.createElement("div");

      [
        this.introLayer,
        this.bentoPrevLayer,
        this.bentoLayer,
        this.popupLayer,
        this.outroLayer,
        this.chromeLayer,
        this.mascotLayer,
      ].forEach((el) => {
        el.style.cssText = "position:absolute;inset:0;pointer-events:none;";
        stage.appendChild(el);
      });

      this.introCtrl = new global.LiquidGlassIntro(this.introLayer, this.ep, this.tl);
      this.popupCtrl = new global.EvidencePopup(this.popupLayer);
      this.leaderboardCtrl = new global.LeaderboardScene(this.outroLayer, this.ep);
      this.chromeCtrl = new global.DeckChrome(this.chromeLayer, this.ep, this.tl);
      this.mascotCtrl = new global.KelaodeMascotRig(this.mascotLayer, {
        basePath: this.opts.mascotBasePath || "../mascot_kit",
        presets: this.ep.mascotPresets || global.MASCOT_PRESETS || null,
        festival: this.ep.festival || "auto",
        dateStr: this.ep.date || "",
        size: 204,
        inlineAssets: this.ep.inlineMascotAssets || null,
      });

      this.bentoCache.clear();
      this.activeNewsIdx = -1;
      this.activePrevIdx = -1;
      this.seek(0);
      return this.tl;
    }

    _buildTimeline(ep) {
      if (ep.timeline && ep.timeline.segments && ep.timeline.totalMs) {
        return ep.timeline;
      }
      const segments = [];
      let cursor = 0;
      const introDur = ep.introDurationMs || 7200;
      segments.push({
        id: "intro",
        type: "intro",
        startMs: cursor,
        endMs: cursor + introDur,
        category: "预告",
        shortLabel: "预告",
        cues: ep.introCues || [
          { startMs: 250, endMs: 2800, text: `各位观众早上好，今天是${ep.todayLabel || "12月9日"}` },
          { startMs: 3000, endMs: introDur - 250, text: "欢迎收看本期 AI 资讯，接下来请看详细报道" },
        ],
      });
      cursor += introDur;

      (ep.news || []).forEach((n, idx) => {
        const dur = n.durationMs || 8500;
        const cues = n.cues || [{ startMs: 150, endMs: dur - 150, text: n.headline || "", cardIndex: 0 }];
        const inferredPopups = cues
          .filter((c) => c && c.popup && typeof c.popup === "object")
          .map((c) => ({
            startMs: (c.startMs || 0) + 120,
            endMs: Math.max((c.startMs || 0) + 700, (c.endMs || dur - 150) - 120),
            evidence: c.popup,
          }));
        segments.push({
          id: n.id || `news_${idx + 1}`,
          type: "news",
          newsIndex: idx,
          brand: n.brand || "",
          shortLabel: n.shortLabel || n.brand || `#${idx + 1}`,
          category: n.category || "要闻",
          mood: n.mood || "talk_nod",
          startMs: cursor,
          endMs: cursor + dur,
          cues,
          popups: (n.popups && n.popups.length)
            ? n.popups
            : (inferredPopups.length ? inferredPopups : (n.evidence ? [{ startMs: Math.round(dur * 0.38), endMs: dur - 450, evidence: n.evidence }] : [])),
        });
        cursor += dur;
      });

      const lbDur = ep.outroDurationMs || 6800;
      segments.push({
        id: "leaderboard",
        type: "leaderboard",
        startMs: cursor,
        endMs: cursor + lbDur,
        category: "模型榜",
        shortLabel: "模型榜",
        mood: "outro_bye",
        cues: ep.outroCues || [
          { startMs: 300, endMs: 3400, text: "最后看 Artificial Analysis 当日模型智能指数榜" },
          { startMs: 3600, endMs: lbDur - 300, text: "今天的资讯播送完了，喜欢的话点个赞关注一下，我们明天见" },
        ],
      });
      cursor += lbDur;
      return { totalMs: cursor, segments };
    }

    getDurationMs() {
      return this.tl ? this.tl.totalMs : 0;
    }

    _findSegment(tMs) {
      const segs = this.tl.segments;
      for (let i = 0; i < segs.length; i++) {
        if (tMs >= segs[i].startMs && tMs < segs[i].endMs) {
          return { seg: segs[i], idx: i };
        }
      }
      const last = segs[segs.length - 1];
      return { seg: last, idx: segs.length - 1 };
    }

    _getOrMountBento(container, newsIndex, cacheKey) {
      const item = (this.ep.news || [])[newsIndex];
      if (!item) return null;
      const key = `${cacheKey}:${newsIndex}`;
      let ctrl = this.bentoCache.get(key);
      if (!ctrl || (cacheKey === "main" && this.activeNewsIdx !== newsIndex) || (cacheKey === "prev" && this.activePrevIdx !== newsIndex)) {
        ctrl = new global.BentoScene(container, item);
        this.bentoCache.set(key, ctrl);
        if (cacheKey === "main") this.activeNewsIdx = newsIndex;
        if (cacheKey === "prev") this.activePrevIdx = newsIndex;
      }
      return ctrl;
    }

    seek(ms) {
      if (!this.tl) return;
      const tMs = S.clamp(ms, 0, this.tl.totalMs);
      const { seg, idx } = this._findSegment(tMs);
      const localMs = tMs - seg.startMs;

      this.introLayer.style.display = "none";
      this.bentoLayer.style.display = "none";
      this.bentoPrevLayer.style.display = "none";
      this.outroLayer.style.display = "none";

      let dimProgress = 0;
      let popupActive = false;

      if (seg.type === "intro") {
        this.introLayer.style.display = "block";
        const exitFade = localMs > (seg.endMs - seg.startMs - 340)
          ? 1 - S.smoothstep(seg.endMs - seg.startMs - 340, seg.endMs - seg.startMs, localMs)
          : 1;
        this.introLayer.style.opacity = exitFade.toFixed(3);
        this.introCtrl.render(localMs, seg.endMs - seg.startMs);
        this.popupCtrl.render(null, -1, 0);
      } else if (seg.type === "news") {
        this.bentoLayer.style.display = "block";
        const mainCtrl = this._getOrMountBento(this.bentoLayer, seg.newsIndex, "main");

        // Exact 1:1 AI Daily Studio transition: previous news dissolves out right-to-left with blur
        // while new headline + cards bloom in (NO horizontal 1920px slide!)
        const EXIT_TRANS_MS = 340;
        const prevSeg = idx > 0 ? this.tl.segments[idx - 1] : null;
        if (prevSeg && prevSeg.type === "news" && localMs < EXIT_TRANS_MS) {
          this.bentoPrevLayer.style.display = "block";
          const prevCtrl = this._getOrMountBento(this.bentoPrevLayer, prevSeg.newsIndex, "prev");
          if (prevCtrl && prevCtrl.renderExit) {
            prevCtrl.renderExit(localMs / EXIT_TRANS_MS);
          }
        }

        let activePop = null;
        for (const p of (seg.popups || [])) {
          if (localMs >= p.startMs && localMs <= p.endMs) {
            activePop = p;
            break;
          }
        }
        if (activePop) {
          popupActive = true;
          dimProgress = this.popupCtrl.render(activePop.evidence, localMs - activePop.startMs, activePop.endMs - activePop.startMs);
        } else {
          this.popupCtrl.render(null, -1, 0);
        }

        let activeCardIdx = -1;
        for (const c of (seg.cues || [])) {
          if (localMs >= c.startMs && localMs <= c.endMs && c.cardIndex != null) {
            activeCardIdx = c.cardIndex;
            break;
          }
        }
        if (mainCtrl) mainCtrl.render(localMs, activeCardIdx, dimProgress);
      } else if (seg.type === "leaderboard" || seg.type === "outro") {
        this.outroLayer.style.display = "block";
        this.leaderboardCtrl.render(localMs);
        this.popupCtrl.render(null, -1, 0);
      }

      let captionText = "";
      let captionOpacity = 0;
      let speaking = false;
      let cueMood = null;
      for (const c of (seg.cues || [])) {
        if (localMs >= c.startMs && localMs <= c.endMs) {
          captionText = c.text || "";
          speaking = true;
          if (c.mood) cueMood = c.mood;
          const fadeIn = S.smoothstep(c.startMs, c.startMs + 130, localMs);
          const fadeOut = 1 - S.smoothstep(c.endMs - 130, c.endMs, localMs);
          captionOpacity = Math.min(fadeIn, fadeOut);
          break;
        }
      }

      // Smart default per-phase mood fallback if cue didn't override
      const defaultMood = seg.type === "intro"
        ? (localMs < 2400 ? "wave_hi" : "idle_tea")
        : (seg.type === "leaderboard" || seg.type === "outro")
          ? (localMs < 3200 ? "proud_smug" : "outro_bye")
          : (seg.mood || "talk_nod");

      this.chromeCtrl.render(tMs, seg, captionText, captionOpacity);
      this.mascotCtrl.render(tMs, {
        mood: cueMood || defaultMood,
        speaking,
        popupActive,
        sceneType: seg.type,
        sceneElapsedMs: localMs,
        dateStr: this.ep.date || "",
        festival: this.ep.festival || "auto",
      });
    }
  }

  global.AIDailyDeck = new AIDailyDeckController();
})(typeof window !== "undefined" ? window : globalThis);
