/* ==========================================================================
   PanoramicBackground — 60fps Aurora Silk Canvas + Multi-Layer Parallax
   + Light Palette Switcher (Aurora Sky / Mint Breeze / Peach Bloom)
   + FX Intensity Toggle (Full Panoramic / Calm Soft)
   + Hero 3D Tilt & Morphing Scramble Title
   ========================================================================== */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;

  var PALETTE_KEY = "lfun:palette";
  var FX_KEY = "lfun:fx";
  var VALID_PALETTES = { aurora: 1, mint: 1, peach: 1 };
  var PALETTE_RGB = {
    aurora: { primary: [79, 70, 229], secondary: [14, 165, 233], base: [100, 116, 139] },
    mint:   { primary: [5, 150, 105], secondary: [13, 148, 136], base: [100, 116, 139] },
    peach:  { primary: [225, 29, 72], secondary: [249, 115, 22], base: [120, 113, 108] }
  };

  var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function loadStr(k, fb) {
    try { return localStorage.getItem(k) || fb; } catch (e) { return fb; }
  }
  function saveStr(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  var curPalette = loadStr(PALETTE_KEY, "aurora");
  if (!VALID_PALETTES[curPalette]) curPalette = "aurora";
  var curMode = loadStr(FX_KEY, prefersReduced ? "calm" : "full");
  if (curMode !== "full" && curMode !== "calm") curMode = prefersReduced ? "calm" : "full";

  var engine = window.__LFUN_FX__ = {
    palette: curPalette,
    mode: curMode,
    rafId: 0,
    morphTimer: 0,
    destroyed: false
  };

  function applyPalette(pal) {
    if (!VALID_PALETTES[pal]) pal = "aurora";
    engine.palette = pal;
    document.documentElement.setAttribute("data-palette", pal);
    document.body.setAttribute("data-palette", pal);
    saveStr(PALETTE_KEY, pal);
    var btns = document.querySelectorAll("[data-set-palette]");
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute("data-set-palette") === pal;
      btns[i].classList.toggle("active", active);
      btns[i].setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function applyMode(mode) {
    engine.mode = mode === "calm" ? "calm" : "full";
    document.body.classList.toggle("fx-calm", engine.mode === "calm");
    saveStr(FX_KEY, engine.mode);
    var lbl = document.getElementById("fxModeLabel");
    var btn = document.getElementById("fxModeToggleBtn");
    var isZh = (window.__LANG__ || document.documentElement.lang || "").indexOf("zh") === 0;
    if (lbl) {
      lbl.textContent = engine.mode === "full"
        ? (isZh ? "炫技全景" : "Panoramic")
        : (isZh ? "轻盈柔和" : "Calm Soft");
    }
    if (btn) {
      btn.setAttribute("aria-pressed", engine.mode === "full" ? "true" : "false");
      btn.classList.toggle("is-calm", engine.mode === "calm");
    }
    var heroCard = document.getElementById("heroPanoramicCard");
    if (heroCard && engine.mode === "calm") heroCard.style.transform = "";
  }

  function initPanoramicBackground() {
    applyPalette(engine.palette);
    applyMode(engine.mode);

    var cleanups = [];
    function on(target, evt, fn, opt) {
      if (!target) return;
      target.addEventListener(evt, fn, opt);
      cleanups.push(function () { target.removeEventListener(evt, fn, opt); });
    }

    // Palette buttons
    var palBtns = document.querySelectorAll("[data-set-palette]");
    for (var p = 0; p < palBtns.length; p++) {
      (function (b) {
        on(b, "click", function () {
          applyPalette(b.getAttribute("data-set-palette"));
        });
      })(palBtns[p]);
    }

    // FX mode toggle
    var fxBtn = document.getElementById("fxModeToggleBtn");
    on(fxBtn, "click", function () {
      applyMode(engine.mode === "full" ? "calm" : "full");
    });

    // Respect OS reduced-motion changes live
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      var onMq = function (e) { if (e.matches) applyMode("calm"); };
      if (mq.addEventListener) {
        mq.addEventListener("change", onMq);
        cleanups.push(function () { mq.removeEventListener("change", onMq); });
      }
    }

    var canvas = document.getElementById("fxDotCanvas");
    var ctx = canvas ? canvas.getContext("2d") : null;
    var cursorAura = document.getElementById("cursorAura");
    var progressBar = document.getElementById("scrollProgressBar");
    var heroCard = document.getElementById("heroPanoramicCard");
    var orbs = Array.prototype.slice.call(document.querySelectorAll(".aurora-orb"));
    var floaters = Array.prototype.slice.call(document.querySelectorAll("[data-parallax-depth]"));

    var width = window.innerWidth;
    var height = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    var mouse = { x: width * 0.5, y: height * 0.35, tx: width * 0.5, ty: height * 0.35, active: false };
    var smoothScrollY = window.scrollY || 0;
    var ripples = [];
    var sparks = [];
    var moteCount = width < 640 ? 16 : 34;
    var motes = [];
    for (var mi = 0; mi < moteCount; mi++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.5 + Math.random() * 3.6,
        vy: 0.18 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.22
      });
    }

    window.spawnLuminousBurst = function (bx, by, count) {
      if (engine.mode !== "full") return;
      count = count || 14;
      var pal = PALETTE_RGB[engine.palette] || PALETTE_RGB.aurora;
      ripples.push({ x: bx, y: by, r: 0, maxR: 340, alpha: 0.62 });
      if (ripples.length > 6) ripples.shift();
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        var spd = 2.1 + Math.random() * 4.2;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.3,
          alpha: 0.9,
          color: (i % 2 === 0) ? pal.secondary : pal.primary
        });
      }
      if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
    };

    function resizeCanvas() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    on(window, "resize", resizeCanvas, { passive: true });
    on(window, "mousemove", function (e) {
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
      mouse.active = true;
    }, { passive: true });
    on(window, "mouseleave", function () { mouse.active = false; });
    on(window, "click", function (e) {
      if (engine.mode !== "full") return;
      window.spawnLuminousBurst(e.clientX, e.clientY, 12);
    }, { passive: true });

    // Hero 3D Panoramic Tilt & Specular Sheen
    if (heroCard) {
      on(heroCard, "mousemove", function (e) {
        if (engine.mode !== "full") return;
        var rect = heroCard.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        heroCard.style.setProperty("--hero-mx", x + "px");
        heroCard.style.setProperty("--hero-my", y + "px");
        var rx = ((y / Math.max(1, rect.height)) - 0.5) * -3.0;
        var ry = ((x / Math.max(1, rect.width)) - 0.5) * 3.0;
        heroCard.style.transform = "perspective(1200px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
      });
      on(heroCard, "mouseleave", function () { heroCard.style.transform = ""; });
    }

    // Magnetic pull on shimmer buttons
    var shimmerBtns = document.querySelectorAll(".btn-shimmer, .btn-primary");
    for (var bi = 0; bi < shimmerBtns.length; bi++) {
      (function (btn) {
        on(btn, "mousemove", function (e) {
          if (engine.mode !== "full") return;
          var rect = btn.getBoundingClientRect();
          var dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
          var dy = (e.clientY - (rect.top + rect.height / 2)) * 0.20;
          btn.style.transform = "translate3d(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px, 0) scale(1.015)";
        });
        on(btn, "mouseleave", function () { btn.style.transform = ""; });
      })(shimmerBtns[bi]);
    }

    // Main 60fps loop
    function renderFrame(now) {
      if (engine.destroyed) return;
      var t = now * 0.001;
      var isFull = engine.mode === "full";

      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      var targetScrollY = window.scrollY || 0;
      smoothScrollY += (targetScrollY - smoothScrollY) * 0.14;

      // 1. Top Scroll Progress Beam
      if (progressBar) {
        var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        var pct = Math.min(100, Math.max(0, (smoothScrollY / maxScroll) * 100));
        progressBar.style.width = pct.toFixed(2) + "%";
      }

      // 2. Ambient Cursor Aura
      if (cursorAura && isFull && mouse.active) {
        cursorAura.style.transform = "translate3d(" + (mouse.x - 170).toFixed(1) + "px, " + (mouse.y - 170).toFixed(1) + "px, 0)";
      }

      // 3. Multi-layer Parallax for Orbs & Floating Glass Prisms
      var nx = (mouse.x / Math.max(1, width)) - 0.5;
      var ny = (mouse.y / Math.max(1, height)) - 0.5;

      if (isFull) {
        for (var oi = 0; oi < orbs.length; oi++) {
          var depth = (oi + 1) * 18;
          var sy = -smoothScrollY * (0.04 + oi * 0.018);
          var mx = nx * depth * (oi % 2 === 0 ? 1 : -1);
          var my = ny * depth * (oi % 2 === 0 ? 1 : -1);
          orbs[oi].style.marginLeft = mx.toFixed(1) + "px";
          orbs[oi].style.marginTop = (my + sy * 0.35).toFixed(1) + "px";
        }
        for (var fi = 0; fi < floaters.length; fi++) {
          var el = floaters[fi];
          var d = parseFloat(el.getAttribute("data-parallax-depth") || "0.2");
          var phase = parseFloat(el.getAttribute("data-float-phase") || "0");
          var idleY = Math.sin(t * 1.15 + phase) * 10;
          var idleR = Math.cos(t * 0.75 + phase) * 2.4;
          var px = nx * d * 90;
          var py = ny * d * 70 - smoothScrollY * d * 0.16 + idleY;
          el.style.transform = "translate3d(" + px.toFixed(1) + "px, " + py.toFixed(1) + "px, 0) rotate(" + idleR.toFixed(2) + "deg)";
        }
      }

      // 4. Canvas Rendering
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        var pal = PALETTE_RGB[engine.palette] || PALETTE_RGB.aurora;

        if (isFull) {
          // 3 Flowing Silk Aurora Ribbons
          for (var rb = 0; rb < 3; rb++) {
            ctx.beginPath();
            var baseY = height * (0.20 + rb * 0.28) - ((smoothScrollY * (0.05 + rb * 0.02)) % (height * 0.45));
            for (var rx = -40; rx <= width + 40; rx += 36) {
              var ry = baseY +
                Math.sin(rx * 0.0032 + t * (0.55 + rb * 0.18) + rb * 2.1) * (38 + rb * 12) +
                Math.cos(rx * 0.0018 - t * 0.42 + ny * 3.0) * 24;
              if (rx === -40) ctx.moveTo(rx, ry);
              else ctx.lineTo(rx, ry);
            }
            var grad = ctx.createLinearGradient(0, baseY - 60, width, baseY + 60);
            var c1 = rb % 2 === 0 ? pal.primary : pal.secondary;
            var c2 = rb % 2 === 0 ? pal.secondary : pal.primary;
            grad.addColorStop(0, "rgba(" + c1[0] + "," + c1[1] + "," + c1[2] + ",0)");
            grad.addColorStop(0.32, "rgba(" + c1[0] + "," + c1[1] + "," + c1[2] + ",0.075)");
            grad.addColorStop(0.68, "rgba(" + c2[0] + "," + c2[1] + "," + c2[2] + ",0.075)");
            grad.addColorStop(1, "rgba(" + c2[0] + "," + c2[1] + "," + c2[2] + ",0)");
            ctx.strokeStyle = grad;
            ctx.lineWidth = 44 + rb * 14;
            ctx.lineCap = "round";
            ctx.stroke();
          }

          // Rising Pastel Bokeh Motes
          for (var m = 0; m < motes.length; m++) {
            var mt = motes[m];
            mt.y -= mt.vy;
            mt.x += Math.sin(t * 0.8 + mt.phase) * 0.28;
            if (mt.y < -12) { mt.y = height + 12; mt.x = Math.random() * width; }
            var mc = m % 2 === 0 ? pal.primary : pal.secondary;
            ctx.beginPath();
            ctx.arc(mt.x + nx * 24, mt.y, mt.r, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(" + mc[0] + "," + mc[1] + "," + mc[2] + "," + mt.alpha.toFixed(3) + ")";
            ctx.fill();
          }
        }

        // Click Spark Burst Particles
        for (var si = sparks.length - 1; si >= 0; si--) {
          var sp = sparks[si];
          sp.x += sp.vx; sp.y += sp.vy;
          sp.vx *= 0.94; sp.vy *= 0.94; sp.alpha *= 0.93;
          if (sp.alpha < 0.02) {
            sparks.splice(si, 1);
          } else {
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * sp.alpha + 0.5, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(" + sp.color[0] + "," + sp.color[1] + "," + sp.color[2] + "," + sp.alpha.toFixed(3) + ")";
            ctx.fill();
          }
        }

        // Click Shockwave Ripples
        for (var ri = ripples.length - 1; ri >= 0; ri--) {
          var rp = ripples[ri];
          rp.r += 7.5;
          rp.alpha *= 0.962;
          if (rp.r >= rp.maxR || rp.alpha < 0.01) {
            ripples.splice(ri, 1);
          } else {
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
            ctx.strokeStyle = "rgba(" + pal.primary[0] + "," + pal.primary[1] + "," + pal.primary[2] + "," + (rp.alpha * 0.32).toFixed(3) + ")";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        // Magnetic Dot Matrix (adaptive spacing on mobile)
        var spacing = width < 640 ? 44 : 34;
        var scrollOffsetY = (smoothScrollY * 0.24) % spacing;
        var scrollOffsetX = (smoothScrollY * 0.06) % spacing;
        var radius = isFull ? 165 : 85;
        var nearDots = [];

        for (var gx = -spacing; gx <= width + spacing; gx += spacing) {
          for (var gy = -spacing; gy <= height + spacing; gy += spacing) {
            var x = gx - scrollOffsetX;
            var y = gy - scrollOffsetY;

            var wave = Math.sin(x * 0.011 + t * 1.15) * 3.0 + Math.cos(y * 0.011 - t * 0.9) * 3.0;
            x += wave * (isFull ? 0.65 : 0.22);
            y += Math.cos(x * 0.009 + t * 0.85) * (isFull ? 2.4 : 0.9);

            var dotSize = 1.15;
            var mix = 0;

            if (mouse.active) {
              var dx = x - mouse.x;
              var dy = y - mouse.y;
              var dist = Math.hypot(dx, dy);
              if (dist < radius && dist > 0.01) {
                var force = Math.pow(1 - dist / radius, 2);
                var push = force * (isFull ? 18 : 6);
                x += (dx / dist) * push;
                y += (dy / dist) * push;
                dotSize += force * (isFull ? 2.1 : 0.8);
                mix = force;
                if (isFull && dist < 128 && nearDots.length < 22) {
                  nearDots.push({ x: x, y: y, force: force });
                }
              }
            }

            for (var rIdx = 0; rIdx < ripples.length; rIdx++) {
              var rp2 = ripples[rIdx];
              var rdx = x - rp2.x;
              var rdy = y - rp2.y;
              var rdist = Math.hypot(rdx, rdy);
              var band = Math.abs(rdist - rp2.r);
              if (band < 42 && rdist > 0.01) {
                var rpush = (1 - band / 42) * 14 * rp2.alpha;
                x += (rdx / rdist) * rpush;
                y += (rdy / rdist) * rpush;
                mix = Math.min(1, mix + (1 - band / 42) * rp2.alpha);
                dotSize += (1 - band / 42) * 1.4 * rp2.alpha;
              }
            }

            var cr = Math.round(pal.base[0] + (pal.primary[0] - pal.base[0]) * mix);
            var cg = Math.round(pal.base[1] + (pal.primary[1] - pal.base[1]) * mix);
            var cb = Math.round(pal.base[2] + (pal.primary[2] - pal.base[2]) * mix);
            var alpha = 0.14 + mix * 0.62;

            ctx.beginPath();
            ctx.arc(x, y, dotSize, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(" + cr + "," + cg + "," + cb + "," + alpha.toFixed(3) + ")";
            ctx.fill();
          }
        }

        // Luminous Constellation Filaments around Cursor
        if (isFull && mouse.active && nearDots.length > 1) {
          for (var i = 0; i < nearDots.length; i++) {
            var a = nearDots[i];
            ctx.beginPath();
            ctx.moveTo(mouse.x, mouse.y);
            ctx.lineTo(a.x, a.y);
            ctx.strokeStyle = "rgba(" + pal.secondary[0] + "," + pal.secondary[1] + "," + pal.secondary[2] + "," + (a.force * 0.24).toFixed(3) + ")";
            ctx.lineWidth = 0.85;
            ctx.stroke();

            for (var j = i + 1; j < nearDots.length; j++) {
              var b = nearDots[j];
              var d2 = Math.hypot(a.x - b.x, a.y - b.y);
              if (d2 < 68) {
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = "rgba(" + pal.primary[0] + "," + pal.primary[1] + "," + pal.primary[2] + "," + ((1 - d2 / 68) * 0.16).toFixed(3) + ")";
                ctx.lineWidth = 0.7;
                ctx.stroke();
              }
            }
          }
        }
      }

      engine.rafId = requestAnimationFrame(renderFrame);
    }

    engine.rafId = requestAnimationFrame(renderFrame);

    // Hero 3D Blur-Flip + Character Scramble Rotator
    var wordEl = document.getElementById("heroMorphWord");
    var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/{}#*+";
    window.__lfunScrambleText = function (el, finalText, durationMs) {
      if (!el || engine.mode !== "full") {
        if (el) el.textContent = finalText;
        return;
      }
      durationMs = durationMs || 420;
      var start = performance.now();
      function step(now) {
        var p = Math.min(1, (now - start) / durationMs);
        var locked = Math.floor(p * finalText.length);
        var out = "";
        for (var i = 0; i < finalText.length; i++) {
          if (i < locked || finalText[i] === " ") out += finalText[i];
          else out += GLYPHS[(i + Math.floor(now / 36)) % GLYPHS.length];
        }
        el.textContent = out;
        if (p < 1 && !engine.destroyed) requestAnimationFrame(step);
        else el.textContent = finalText;
      }
      requestAnimationFrame(step);
    };

    if (wordEl) {
      var rawPhrases = wordEl.getAttribute("data-phrases") || "";
      var phrases = rawPhrases.split("|").map(function (s) { return s.trim(); }).filter(Boolean);
      if (phrases.length > 1) {
        var mIdx = 0;
        engine.morphTimer = setInterval(function () {
          if (engine.mode !== "full" || document.hidden) return;
          mIdx = (mIdx + 1) % phrases.length;
          var nextText = phrases[mIdx];
          wordEl.classList.add("morph-out");
          setTimeout(function () {
            if (engine.destroyed) return;
            wordEl.classList.remove("morph-out");
            wordEl.classList.add("morph-in");
            window.__lfunScrambleText(wordEl, nextText, 380);
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                wordEl.classList.remove("morph-in");
              });
            });
          }, 320);
        }, 3600);
      }
    }

    function destroy() {
      engine.destroyed = true;
      if (engine.rafId) cancelAnimationFrame(engine.rafId);
      if (engine.morphTimer) clearInterval(engine.morphTimer);
      for (var i = 0; i < cleanups.length; i++) cleanups[i]();
      cleanups.length = 0;
    }

    engine.destroy = destroy;
    window.addEventListener("pagehide", destroy);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPanoramicBackground);
  } else {
    initPanoramicBackground();
  }
})();
