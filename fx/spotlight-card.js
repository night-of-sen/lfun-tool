/* ==========================================================================
   SpotlightCard — Rotating Holographic Prism Border + Specular Foil Glare
   + 3D Elastic Micro-Tilt + Staggered Cascade + Scroll Reveal & Eyebrow Decode
   ========================================================================== */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;

  var CARD_SELECTOR = [
    ".spotlight-card",
    ".tool-card",
    ".eco-tile",
    ".stack-card",
    ".online-tile",
    ".rk-mini",
    ".rk-row",
    ".kpi-bento"
  ].join(",");

  function isFullMode() {
    var fx = window.__LFUN_FX__;
    if (fx && fx.mode) return fx.mode === "full";
    return !document.body.classList.contains("fx-calm");
  }

  function bindCard(card, idx) {
    if (!card.classList.contains("spotlight-card")) {
      card.classList.add("spotlight-card");
    }
    if (!card.querySelector(".card-foil-glare")) {
      var glare = document.createElement("div");
      glare.className = "card-foil-glare";
      glare.setAttribute("aria-hidden", "true");
      card.insertBefore(glare, card.firstChild);
    }
    if (!card.dataset.cascadeDone) {
      card.dataset.cascadeDone = "1";
      card.style.setProperty("--stagger", String(idx % 12));
      card.classList.add("card-cascade");
    }
    if (card.dataset.dynBound) return;
    card.dataset.dynBound = "1";

    card.addEventListener("mousemove", function (e) {
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var px = (x / Math.max(1, rect.width)) * 100;
      var py = (y / Math.max(1, rect.height)) * 100;
      card.style.setProperty("--mouse-x", x.toFixed(1) + "px");
      card.style.setProperty("--mouse-y", y.toFixed(1) + "px");
      card.style.setProperty("--glare-x", (100 - px).toFixed(1) + "%");
      card.style.setProperty("--glare-y", (100 - py).toFixed(1) + "%");
      if (isFullMode() && !card.classList.contains("rk-row")) {
        var strength = card.classList.contains("tilt-card") ? 7.0 : 4.2;
        var rx = ((y / Math.max(1, rect.height)) - 0.5) * -strength;
        var ry = ((x / Math.max(1, rect.width)) - 0.5) * strength;
        card.style.transform =
          "perspective(880px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg) translateY(-4px) scale(1.01)";
      }
    }, { passive: true });

    card.addEventListener("mouseleave", function () {
      card.style.transform = "";
    });
  }

  function attachCardDynamics(root) {
    root = root || document;
    var cards = root.querySelectorAll(CARD_SELECTOR);
    for (var i = 0; i < cards.length; i++) {
      bindCard(cards[i], i);
    }
  }

  window.attachCardDynamics = attachCardDynamics;

  function initSpotlightModule() {
    attachCardDynamics(document);

    // Scroll reveal + Eyebrow scramble decode + heading beam underline
    var sections = document.querySelectorAll(".reveal-box, .reveal-section, .section-block");
    var io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          if (!entry.isIntersecting) continue;
          var target = entry.target;
          target.classList.add("is-visible");
          var eyebrow = target.querySelector(".mono-idx, [data-eyebrow-scramble]");
          if (eyebrow && !eyebrow.dataset.decoded && typeof window.__lfunScrambleText === "function") {
            eyebrow.dataset.decoded = "1";
            window.__lfunScrambleText(eyebrow, eyebrow.textContent, 440);
          }
          io.unobserve(target);
        }
      }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });

      for (var s = 0; s < sections.length; s++) {
        sections[s].classList.add("reveal-section");
        io.observe(sections[s]);
      }
    } else {
      for (var s2 = 0; s2 < sections.length; s2++) {
        sections[s2].classList.add("is-visible");
      }
    }

    // Watch dynamically rendered grids (Home tabs, Explore, Category, Rankings)
    var mo = null;
    var timer = 0;
    if ("MutationObserver" in window) {
      mo = new MutationObserver(function () {
        if (timer) return;
        timer = setTimeout(function () {
          timer = 0;
          attachCardDynamics(document);
        }, 60);
      });
      var main = document.querySelector(".app-main, main") || document.body;
      mo.observe(main, { childList: true, subtree: true });
    }

    window.addEventListener("pagehide", function () {
      if (io) io.disconnect();
      if (mo) mo.disconnect();
      if (timer) clearTimeout(timer);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSpotlightModule);
  } else {
    initSpotlightModule();
  }
})();
