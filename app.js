/* lfun.cloud · Style 03 Zero-Dependency Interactive Engine */
(function () {
  "use strict";

  var L = window.__I18N__ || {};
  var LANG = window.__LANG__ || "en";
  var ASSET_V = window.__ASSET_V__ || "";
  var PAGE_SIZE = 24;
  var USAGE_ORDER = ["online", "selfhost", "desktop", "extension", "mobile", "cli", "lib", "list"];
  var FAV_KEY = "gh-tools:favs";
  var THEME_KEY = "gh-tools:theme";
  var SB_COLLAPSED_KEY = "gh-tools:sb-collapsed";
  var VOTE_KEY = "gh-tools:votes";
  var VOTE_TOKEN_KEY = "gh-tools:vote-token";
  var CMP_KEY = "gh-tools:compare";
  var RECENT_KEY = "gh-tools:recent";

  var SVG_STAR = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-star"/></svg>';
  var SVG_STAR_FILL = '<svg class="ic-sm ic-fill" aria-hidden="true"><use href="/assets/icons.svg#i-starFill"/></svg>';
  var SVG_HEART = '<svg class="ic-xs" aria-hidden="true"><use href="/assets/icons.svg#i-heart"/></svg>';
  var SVG_SCALE = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-scale"/></svg>';
  var SVG_ARROW = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-arrowUpRight"/></svg>';
  var SVG_BOLT = '<svg class="ic" aria-hidden="true"><use href="/assets/icons.svg#i-bolt"/></svg>';
  var SVG_CHECK = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-check"/></svg>';
  var SVG_COPY = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-copy"/></svg>';
  var SVG_CLOSE = '<svg class="ic-sm" aria-hidden="true"><use href="/assets/icons.svg#i-close"/></svg>';

  var LANG_COLORS = {
    TypeScript: "#3178c6", JavaScript: "#f1e05a", Vue: "#41b883", Clojure: "#db5855",
    Java: "#b07219", Scala: "#c22d40", Rust: "#dea584", "C++": "#f34b7d",
    Markdown: "#083fa1", Python: "#3572A5", Go: "#00ADD8", C: "#555555", Ruby: "#701516",
    "C#": "#178600", Dart: "#00B4AB", Swift: "#F05138", Shell: "#89e051",
    PowerShell: "#012456", Kotlin: "#A97BFF", HTML: "#e34c26", PHP: "#4F5D95",
    Elixir: "#6e4a7e", Haskell: "#5e5086"
  };

  var indexCache = null;
  var indexPromise = null;
  var favs = loadSet(FAV_KEY);
  var voted = loadSet(VOTE_KEY);
  var cmpQueue = loadArr(CMP_KEY).slice(0, 3);
  var onFavChangeCallbacks = [];

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtStars(n) { return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n || 0); }
  function langPrefix() { return LANG === "en" ? "" : "/" + LANG; }
  function toolUrl(id) { return langPrefix() + "/tool/" + id + "/"; }
  function catUrl(c) { return langPrefix() + "/category/" + c + "/"; }
  function ecoUrl(e) { return langPrefix() + "/ai-agents/" + e + "/"; }

  function loadSet(key) {
    try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); }
    catch (e) { return new Set(); }
  }
  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) {}
  }
  function loadArr(key) {
    try { var a = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function saveArr(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
  }
  function countText(tpl, n, total) {
    return String(tpl || "{n} / {total}").replace("{n}", String(n)).replace("{total}", String(total));
  }

  function showToast(msg) {
    var box = document.getElementById("toast-box");
    if (!box || !msg) return;
    var el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200);
  }

  window.iconFail = function (img) {
    var span = document.createElement("span");
    span.className = "icon icon-fallback";
    span.textContent = (img.getAttribute("data-initial") || "?").charAt(0);
    if (img.parentNode) img.parentNode.replaceChild(span, img);
  };

  function loadIndex() {
    if (indexCache) return Promise.resolve(indexCache);
    if (indexPromise) return indexPromise;
    var url = "/data/index." + LANG + ".json" + (ASSET_V ? "?v=" + encodeURIComponent(ASSET_V) : "");
    indexPromise = fetch(url, { credentials: "same-origin" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (arr) {
        indexCache = (Array.isArray(arr) ? arr : []).map(function (it) {
          it._q = [it.n, it.r, it.d, (it.ec || []).join(" "), (it.tg || []).join(" "), it.sr || ""].join(" ").toLowerCase();
          return it;
        });
        return indexCache;
      })
      .catch(function () { indexPromise = null; return []; });
    return indexPromise;
  }

  function renderCardHtml(it) {
    var color = LANG_COLORS[it.lg] || "#64748b";
    var isFav = favs.has(it.id);
    var isCmp = cmpQueue.indexOf(it.id) !== -1;
    var isVoted = voted.has(it.id);
    var ecos = (it.ec || []).slice(0, 2);

    var badges = "";
    if (it.ap) badges += '<span class="chip chip-comm">' + esc(L.communityBadge || "Community") + "</span>";
    if (it.sp) badges += '<span class="chip chip-sponsored">' + esc(L.sponsored || "Sponsored") + "</span>";
    if (it.ar) badges += '<span class="chip chip-warn">' + esc(L.archived || "Archived") + "</span>";
    if (it.ca) badges += '<span class="chip chip-warn">' + esc((L.cautions || {})[it.ca] || it.ca) + "</span>";

    var ecoChips = ecos.map(function (slug) {
      var info = (L.ecosystems || {})[slug];
      var lbl = info ? info.short : slug;
      return '<a class="chip chip-eco" href="' + ecoUrl(slug) + '"><span>' + esc(lbl) + "</span></a>";
    }).join("");

    var priceChip = it.pl && it.pm !== "opensource"
      ? '<span class="chip chip-price">' + esc(it.pl) + "</span>" : "";
    var catName = (L.categories || {})[it.c] || it.c;
    var starsHtml = it.st > 0
      ? '<span class="stat-stars">' + SVG_STAR_FILL + "<span>" + fmtStars(it.st) + "</span></span>" : "";
    var langHtml = it.lg
      ? '<span class="stat-lang"><i style="background:' + color + '"></i><span>' + esc(it.lg) + "</span></span>" : "";

    var actBtn = it.au2
      ? '<a class="btn-card-go" href="' + esc(it.au2) + '" target="_blank" rel="' + (it.sp ? "sponsored nofollow noopener" : "noopener") + '" data-try="' + esc(it.id) + '"><span>' + esc(it.al || "Visit") + "</span>" + SVG_ARROW + "</a>"
      : '<a class="btn-card-go" href="' + toolUrl(it.id) + '"><span>' + esc(L.aboutThisTool || "Details") + "</span></a>";

    return '<article class="tool-card fx-card spotlight-card" data-id="' + esc(it.id) + '">' +
      '<div class="card-visual-wrap card-visual-tool" data-visual-kind="tool" data-visual-id="' + esc(it.id) + '" data-visual-name="' + esc(it.n) + '" data-visual-repo="' + esc(it.r || "") + '" data-visual-cat="' + esc(it.c || "") + '"></div>' +
      '<div class="card-head">' +
        '<a class="icon-socket" href="' + toolUrl(it.id) + '" aria-label="' + esc(it.n) + '">' + SVG_BOLT + "</a>" +
        '<div class="card-titles">' +
          '<div class="card-title-row">' +
            '<h3 class="card-title"><a class="scramble-target" href="' + toolUrl(it.id) + '"><span>' + esc(it.n) + "</span></a></h3>" +
            badges +
          "</div>" +
          '<div class="card-repo">' + esc(it.r || "") + "</div>" +
        "</div>" +
        '<div class="card-quick">' +
          '<button type="button" class="icon-btn' + (isCmp ? " on" : "") + '" data-compare-toggle="' + esc(it.id) + '" title="' + esc(L.compareAdd || "Compare") + '">' + SVG_SCALE + "</button>" +
          '<button type="button" class="icon-btn' + (isFav ? " on" : "") + '" data-fav="' + esc(it.id) + '" title="' + esc(L.favTitle || "Save") + '">' + (isFav ? SVG_STAR_FILL : SVG_STAR) + "</button>" +
        "</div>" +
      "</div>" +
      '<p class="card-desc">' + esc(it.d) + "</p>" +
      '<div class="card-meta">' +
        '<a class="chip chip-cat" href="' + catUrl(it.c) + '">' + esc(catName) + "</a>" +
        ecoChips +
        '<span class="chip chip-tier">' + esc(it.tl || "") + "</span>" +
        priceChip +
      "</div>" +
      '<div class="card-foot">' +
        '<div class="card-stats">' +
          '<button type="button" class="vote-btn' + (isVoted ? " on" : "") + '" data-vote="' + esc(it.id) + '">' + SVG_HEART + '<span class="vote-n">0</span></button>' +
          starsHtml + langHtml +
        "</div>" +
        '<div class="card-actions">' + actBtn + "</div>" +
      "</div>" +
    "</article>";
  }

  function renderPager(host, page, totalPages, onPage) {
    if (!host) return;
    if (totalPages <= 1) { host.innerHTML = ""; return; }
    var info = String(L.pageInfo || "Page {p} / {total}")
      .replace("{p}", String(page)).replace("{total}", String(totalPages));
    host.innerHTML =
      '<button class="btn-secondary btn-sm" type="button" data-go="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ">" + esc(L.prevPage || "Prev") + "</button>" +
      '<span class="pager-info">' + esc(info) + "</span>" +
      '<button class="btn-secondary btn-sm" type="button" data-go="' + (page + 1) + '"' + (page >= totalPages ? " disabled" : "") + ">" + esc(L.nextPage || "Next") + "</button>";
    Array.prototype.forEach.call(host.querySelectorAll("button[data-go]"), function (b) {
      b.addEventListener("click", function () {
        var next = Number(b.getAttribute("data-go"));
        if (next >= 1 && next <= totalPages) {
          onPage(next);
          if (window.scrollTo) window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  function sortItems(list, mode) {
    var out = list.slice();
    if (mode === "name") {
      out.sort(function (a, b) { return a.n.localeCompare(b.n, LANG === "en" ? "en" : "zh"); });
    } else if (mode === "updated") {
      out.sort(function (a, b) { return String(b.up || "").localeCompare(String(a.up || "")); });
    } else if (mode === "stars") {
      out.sort(function (a, b) {
        if (!!a.sp !== !!b.sp) return a.sp ? -1 : 1;
        return (b.st || 0) - (a.st || 0);
      });
    } else {
      out.sort(function (a, b) {
        if (!!a.sp !== !!b.sp) return a.sp ? -1 : 1;
        return String(b.ad || "").localeCompare(String(a.ad || ""));
      });
    }
    return out;
  }

  /* ---------- 主题切换（默认 High-Contrast Light Mode） ---------- */
  function initTheme() {
    document.documentElement.setAttribute("data-theme", "light");
    return;
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    document.documentElement.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
    var btn = document.getElementById("theme-btn");
    if (btn) {
      btn.addEventListener("click", function () {
        var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      });
    }
  }

  /* ---------- 统一 App Shell 侧边栏与手风琴 ---------- */
  function initSidebar() {
    var toggleMob = document.getElementById("sidebar-toggle");
    var toggleDesk = document.getElementById("sidebar-collapse");
    var closeBtn = document.getElementById("sidebar-close");
    var backdrop = document.getElementById("sidebar-backdrop");

    if (toggleMob && document.body && document.body.classList) {
      toggleMob.addEventListener("click", function () { document.body.classList.toggle("sidebar-open"); });
    }
    if (toggleDesk) {
      toggleDesk.addEventListener("click", function () {
        var isCol = document.documentElement.getAttribute("data-sb-collapsed") === "1";
        if (isCol) {
          document.documentElement.setAttribute("data-sb-collapsed", "0");
          try { localStorage.removeItem(SB_COLLAPSED_KEY); } catch (e) {}
        } else {
          document.documentElement.setAttribute("data-sb-collapsed", "1");
          try { localStorage.setItem(SB_COLLAPSED_KEY, "1"); } catch (e) {}
        }
      });
    }
    var shut = function () { if (document.body && document.body.classList) document.body.classList.remove("sidebar-open"); };
    if (closeBtn) closeBtn.addEventListener("click", shut);
    if (backdrop) backdrop.addEventListener("click", shut);

    Array.prototype.forEach.call(document.querySelectorAll(".sb-acc-btn"), function (btn) {
      btn.addEventListener("click", function () {
        var grp = btn.closest(".sb-acc");
        if (!grp) return;
        var open = grp.getAttribute("data-open") === "1";
        grp.setAttribute("data-open", open ? "0" : "1");
        btn.setAttribute("aria-expanded", open ? "false" : "true");
      });
    });
  }

  /* ---------- Hero Reactive Dot-Matrix Canvas ---------- */
  function initHeroMatrix() {
    var canvas = document.getElementById("hero-matrix");
    if (!canvas || !canvas.getContext) return;
    var stage = canvas.closest(".hero-stage");
    var ctx = canvas.getContext("2d");
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var pointer = { x: -999, y: -999, active: false };
    var raf = null;

    function resize() {
      var rect = stage ? stage.getBoundingClientRect() : { width: 800, height: 240 };
      canvas.width = Math.max(300, Math.round(rect.width));
      canvas.height = Math.max(160, Math.round(rect.height));
    }
    resize();
    if (window.addEventListener) window.addEventListener("resize", resize);

    if (stage) {
      stage.addEventListener("pointermove", function (ev) {
        var r = canvas.getBoundingClientRect();
        pointer.x = ev.clientX - r.left;
        pointer.y = ev.clientY - r.top;
        pointer.active = true;
      });
      stage.addEventListener("pointerleave", function () { pointer.active = false; });
    }

    function draw() {
      var w = canvas.width, h = canvas.height;
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      ctx.clearRect(0, 0, w, h);
      var gap = 18;
      for (var y = 12; y < h; y += gap) {
        for (var x = 12; x < w; x += gap) {
          var rad = 1.1;
          var alpha = dark ? 0.18 : 0.13;
          var rgb = dark ? "138, 155, 144" : "120, 136, 127";
          if (pointer.active) {
            var dx = x - pointer.x, dy = y - pointer.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 135) {
              var f = 1 - dist / 135;
              rad = 1.1 + f * 3.0;
              alpha = 0.28 + f * 0.72;
              rgb = dark ? "34, 197, 94" : "0, 153, 77";
            }
          }
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(" + rgb + "," + alpha + ")";
          ctx.fill();
        }
      }
      if (!reduced && window.requestAnimationFrame) raf = requestAnimationFrame(draw);
    }
    draw();
  }

  /* ---------- Kinetic Text Scramble on Hover ---------- */
  function initScramble() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/_";
    document.addEventListener("pointerenter", function (ev) {
      var el = ev.target && ev.target.closest ? ev.target.closest(".scramble-target") : null;
      if (!el || el.dataset.scrambling === "1") return;
      var span = el.querySelector("span") || el;
      var orig = span.textContent || "";
      if (!orig || orig.length > 28) return;
      el.dataset.scrambling = "1";
      var step = 0;
      var iv = setInterval(function () {
        step++;
        span.textContent = orig.split("").map(function (ch, idx) {
          if (ch === " " || idx < step) return ch;
          return glyphs[Math.floor(Math.random() * glyphs.length)];
        }).join("");
        if (step >= orig.length) {
          clearInterval(iv);
          span.textContent = orig;
          el.dataset.scrambling = "0";
        }
      }, 22);
    }, true);
  }

  /* ---------- 收藏、对比队列、阅读进度、最近浏览、全球委派 ---------- */
  function syncFavUI() {
    var sbc = document.getElementById("sb-fav-count");
    if (sbc) sbc.textContent = String(favs.size);
    var fc = document.getElementById("fav-count");
    if (fc) fc.textContent = String(favs.size);
    Array.prototype.forEach.call(document.querySelectorAll("[data-fav]"), function (btn) {
      var on = favs.has(btn.getAttribute("data-fav"));
      btn.classList.toggle("on", on);
      btn.innerHTML = on ? SVG_STAR_FILL : SVG_STAR;
    });
  }

  function syncCompareUI() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-compare-toggle]"), function (btn) {
      var id = btn.getAttribute("data-compare-toggle");
      var on = cmpQueue.indexOf(id) !== -1;
      btn.classList.toggle("on", on);
    });
    var tray = document.getElementById("compare-tray");
    var chips = document.getElementById("compare-chips");
    if (!tray || !chips) return;
    if (!cmpQueue.length) { tray.hidden = true; return; }
    tray.hidden = false;
    loadIndex().then(function (all) {
      var byId = {};
      all.forEach(function (x) { byId[x.id] = x; });
      chips.innerHTML = cmpQueue.map(function (id) {
        var t = byId[id];
        return '<span class="cmp-chip"><span>' + esc(t ? t.n : id) + '</span><button type="button" data-compare-toggle="' + esc(id) + '" aria-label="Remove">' + SVG_CLOSE + "</button></span>";
      }).join("");
    });
  }

  function openCompareModal() {
    if (cmpQueue.length < 2) { showToast(L.compareNeedTwo || "Select at least 2 tools"); return; }
    var modal = document.getElementById("compare-modal");
    var body = document.getElementById("compare-body");
    if (!modal || !body) return;
    loadIndex().then(function (all) {
      var byId = {};
      all.forEach(function (x) { byId[x.id] = x; });
      var picked = cmpQueue.map(function (id) { return byId[id]; }).filter(Boolean);
      if (picked.length < 2) return;
      var maxStars = Math.max.apply(null, picked.map(function (x) { return x.st || 1; }));
      body.innerHTML = '<div class="compare-grid">' + picked.map(function (t) {
        var pct = Math.max(12, Math.round(((t.st || 0) / maxStars) * 100));
        var ecos = (t.ec || []).map(function (ek) {
          var e = (L.ecosystems || {})[ek];
          return e ? e.short : ek;
        }).join(", ") || "—";
        return '<div class="cmp-modal-card">' +
          '<div><strong><a href="' + toolUrl(t.id) + '">' + esc(t.n) + '</a></strong><div class="card-repo">' + esc(t.r || "") + "</div></div>" +
          '<p class="card-desc">' + esc(t.d) + "</p>" +
          '<div><div class="spec-row"><span>' + esc(L.specStars || "Stars") + "</span><strong>" + fmtStars(t.st) + "</strong></div>" +
          '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div></div>' +
          '<div class="spec-row"><span>' + esc(LANG === "zh" ? "门槛" : "Tier") + "</span><strong>" + esc(t.tl || "—") + "</strong></div>" +
          '<div class="spec-row"><span>' + esc(L.specLang || "Lang") + "</span><strong>" + esc(t.lg || "—") + "</strong></div>" +
          '<div class="spec-row"><span>' + esc(L.specLicense || "License") + "</span><strong>" + esc(t.lc || "—") + "</strong></div>" +
          '<div class="spec-row"><span>Ecosystems</span><strong>' + esc(ecos) + "</strong></div>" +
          '<a class="btn-secondary btn-sm btn-block" href="' + toolUrl(t.id) + '">' + esc(LANG === "zh" ? "查看详情 →" : "Open detail →") + "</a>" +
        "</div>";
      }).join("") + "</div>";
      modal.hidden = false;
    });
  }

  function initCmdk() {
    var modal = document.getElementById("cmdk-modal");
    var openBtn = document.getElementById("cmdk-open");
    var closeBtn = document.getElementById("cmdk-close");
    var input = document.getElementById("cmdk-input");
    var list = document.getElementById("cmdk-list");
    if (!modal || !input || !list) return;

    function render(q) {
      var query = (q || "").trim().toLowerCase();
      loadIndex().then(function (all) {
        var hits = all.filter(function (t) { return !query || t._q.indexOf(query) !== -1; });
        hits = sortItems(hits, "stars").slice(0, 8);
        list.innerHTML = hits.length
          ? hits.map(function (t, i) {
              return '<a class="cmdk-item' + (i === 0 ? " is-selected" : "") + '" href="' + toolUrl(t.id) + '">' +
                '<div class="cmdk-item-main">' + SVG_BOLT + "<strong>" + esc(t.n) + '</strong><span class="cmdk-item-repo">' + esc(t.r || "") + "</span></div>" +
                '<span class="mono-count">★ ' + fmtStars(t.st) + "</span></a>";
            }).join("")
          : '<div class="app-hint" style="padding:18px;text-align:center;">' + esc(L.cmdkEmpty || "No match") + "</div>";
      });
    }
    function openModal() {
      modal.hidden = false;
      render(input.value);
      setTimeout(function () { input.focus(); }, 20);
    }
    function closeModal() { modal.hidden = true; }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", function (ev) { if (ev.target === modal) closeModal(); });
    input.addEventListener("input", function () { render(input.value); });

    document.addEventListener("keydown", function (ev) {
      var tag = document.activeElement ? document.activeElement.tagName : "";
      var typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault();
        modal.hidden ? openModal() : closeModal();
        return;
      }
      if (ev.key === "/" && !typing && !document.querySelector('[data-page="home"], [data-page="explore"]')) {
        ev.preventDefault();
        openModal();
        return;
      }
      if (ev.key === "Escape") {
        if (!modal.hidden) closeModal();
        var cmpModal = document.getElementById("compare-modal");
        if (cmpModal && !cmpModal.hidden) cmpModal.hidden = true;
        if (document.body && document.body.classList) document.body.classList.remove("sidebar-open");
      }
    });
  }

  function voteToken() {
    try {
      var tk = localStorage.getItem(VOTE_TOKEN_KEY);
      if (!tk) {
        var bytes = new Uint8Array(16);
        if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
        else for (var i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
        tk = Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
        localStorage.setItem(VOTE_TOKEN_KEY, tk);
      }
      return tk;
    } catch (e) { return ""; }
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function bindGlobalDelegation() {
    var cmpOpen = document.getElementById("compare-open");
    var cmpClear = document.getElementById("compare-clear");
    var cmpClose = document.getElementById("compare-modal-close");
    var cmpModal = document.getElementById("compare-modal");
    if (cmpOpen) cmpOpen.addEventListener("click", openCompareModal);
    if (cmpClear) cmpClear.addEventListener("click", function () { cmpQueue = []; saveArr(CMP_KEY, cmpQueue); syncCompareUI(); });
    if (cmpClose) cmpClose.addEventListener("click", function () { if (cmpModal) cmpModal.hidden = true; });
    if (cmpModal) cmpModal.addEventListener("click", function (ev) { if (ev.target === cmpModal) cmpModal.hidden = true; });

    document.addEventListener("click", function (ev) {
      var target = ev.target && ev.target.closest ? ev.target : null;
      if (!target) return;

      var favBtn = target.closest("[data-fav]");
      if (favBtn) {
        var fid = favBtn.getAttribute("data-fav");
        if (favs.has(fid)) favs.delete(fid); else favs.add(fid);
        saveSet(FAV_KEY, favs);
        favBtn.classList.add("animate-pop");
        setTimeout(function () { favBtn.classList.remove("animate-pop"); }, 380);
        syncFavUI();
        onFavChangeCallbacks.forEach(function (fn) { fn(); });
        return;
      }

      var cmpBtn = target.closest("[data-compare-toggle]");
      if (cmpBtn) {
        var cid = cmpBtn.getAttribute("data-compare-toggle");
        var idx = cmpQueue.indexOf(cid);
        if (idx !== -1) cmpQueue.splice(idx, 1);
        else if (cmpQueue.length >= 3) { showToast(L.compareMax || "Max 3 tools"); return; }
        else cmpQueue.push(cid);
        saveArr(CMP_KEY, cmpQueue);
        syncCompareUI();
        return;
      }

      var collectBtn = target.closest("[data-collect-stack]");
      if (collectBtn) {
        var ids = (collectBtn.getAttribute("data-collect-stack") || "").split(",").filter(Boolean);
        ids.forEach(function (id) { favs.add(id); });
        saveSet(FAV_KEY, favs);
        syncFavUI();
        collectBtn.innerHTML = SVG_CHECK + "<span>" + esc(L.stackCollected || "Saved") + "</span>";
        showToast(L.stackCollected || "Saved to favorites");
        return;
      }

      var faqBtn = target.closest(".faq-btn");
      if (faqBtn) {
        var acc = faqBtn.closest(".acc-item");
        if (acc) {
          var isOpen = acc.getAttribute("data-open") === "true";
          acc.setAttribute("data-open", isOpen ? "false" : "true");
          faqBtn.setAttribute("aria-expanded", isOpen ? "false" : "true");
        }
        return;
      }

      var voteBtn = target.closest("[data-vote]");
      if (voteBtn) {
        var vid = voteBtn.getAttribute("data-vote");
        if (!vid || voted.has(vid)) return;
        var fd = new FormData();
        fd.append("tool_id", vid);
        fd.append("voter_token", voteToken());
        fetch("/api/vote.php", { method: "POST", body: fd, credentials: "same-origin" })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok) {
              voted.add(vid); saveSet(VOTE_KEY, voted);
              Array.prototype.forEach.call(document.querySelectorAll('[data-vote="' + vid + '"]'), function (b) {
                b.classList.add("on");
                var num = b.querySelector(".vote-n");
                if (num) num.textContent = String(d.count);
              });
            }
          }).catch(function () {});
        return;
      }

      var copyBtn = target.closest(".copy-btn[data-copy]");
      if (copyBtn) {
        copyText(copyBtn.getAttribute("data-copy") || "", function () {
          copyBtn.innerHTML = SVG_CHECK + "<span>" + esc(LANG === "en" ? "Copied" : "已复制") + "</span>";
          showToast(LANG === "en" ? "Command copied" : "命令已复制");
          setTimeout(function () {
            copyBtn.innerHTML = SVG_COPY + "<span>" + esc(LANG === "en" ? "Copy" : "复制") + "</span>";
          }, 1600);
        });
        return;
      }

      var shareBtn = target.closest("[data-share-copy]");
      if (shareBtn) {
        copyText(shareBtn.getAttribute("data-share-copy") || location.href, function () {
          showToast(L.shareCopied || "Link copied");
        });
        return;
      }

      var tryLink = target.closest("[data-try], .aside-actions .btn-primary");
      if (tryLink && navigator.sendBeacon) {
        var holder = tryLink.closest("[data-id]") || document.querySelector(".detail-main[data-id]");
        var tid = tryLink.getAttribute("data-try") || (holder ? holder.getAttribute("data-id") : "");
        if (tid) {
          var tfd = new FormData();
          tfd.append("tool_id", tid);
          try { navigator.sendBeacon("/api/try.php", tfd); } catch (e) {}
        }
      }
    });

    if (voted.size && window.fetch) {
      voted.forEach(function (id) {
        var els = document.querySelectorAll('[data-vote="' + id + '"]');
        if (!els.length) return;
        Array.prototype.forEach.call(els, function (b) { b.classList.add("on"); });
        fetch("/api/vote.php?tool_id=" + encodeURIComponent(id), { credentials: "same-origin" })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok) {
              Array.prototype.forEach.call(document.querySelectorAll('[data-vote="' + id + '"] .vote-n'), function (n) {
                n.textContent = String(d.count);
              });
            }
          }).catch(function () {});
      });
    }
  }

  function initDetailEnhancements() {
    var detail = document.querySelector(".detail-main[data-id]");
    var prog = document.getElementById("read-progress");
    if (prog && window.addEventListener) {
      window.addEventListener("scroll", function () {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        prog.style.width = h > 0 ? Math.min(100, Math.round((window.scrollY / h) * 100)) + "%" : "0%";
      }, { passive: true });
    }
    if (!detail) return;
    var id = detail.getAttribute("data-id");
    var name = detail.getAttribute("data-name") || id;
    var repo = detail.getAttribute("data-repo") || "";

    // 最近浏览写入 localStorage
    var rec = loadArr(RECENT_KEY).filter(function (x) { return x && x.id !== id; });
    rec.unshift({ id: id, n: name, r: repo });
    saveArr(RECENT_KEY, rec.slice(0, 6));

    if (navigator.sendBeacon) {
      var key = "gh-tools:viewed:" + id;
      try {
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          var fd = new FormData();
          fd.append("tool_id", id);
          navigator.sendBeacon("/api/view.php", fd);
        }
      } catch (e) {}
    }
  }

  function initRecentStrip() {
    var strip = document.getElementById("recent-strip");
    var list = document.getElementById("recent-list");
    if (!strip || !list) return;
    var rec = loadArr(RECENT_KEY);
    if (!rec.length) return;
    strip.hidden = false;
    list.innerHTML = rec.map(function (x) {
      return '<a class="recent-chip fx-card" href="' + toolUrl(x.id) + '">' + SVG_BOLT + "<span>" + esc(x.n) + "</span></a>";
    }).join("");
  }

  function bindNewsletterForms() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-news-form]"), function (form) {
      var msg = form.querySelector("[data-news-msg]");
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        fetch(form.action, { method: "POST", body: new FormData(form), credentials: "same-origin" })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok && d && d.ok, already: !!(d && d.already), err: d && d.error }; }); })
          .then(function (res) {
            if (!msg) return;
            msg.hidden = false;
            if (res.ok) {
              msg.textContent = res.already ? (L.newsAlready || "") : (L.newsOk || "");
              msg.className = "nl-msg ok";
              var inp = form.querySelector("input[type=email]");
              if (inp) inp.value = "";
            } else {
              msg.textContent = res.err || L.newsErr || "";
              msg.className = "nl-msg err";
            }
          })
          .catch(function () {
            if (!msg) return;
            msg.hidden = false;
            msg.textContent = L.newsErr || "";
            msg.className = "nl-msg err";
          });
      });
    });
  }

  function bindOnlineTabs() {
    var host = document.getElementById("online-tabs");
    var grid = document.getElementById("online-grid");
    if (!host || !grid) return;
    Array.prototype.forEach.call(host.querySelectorAll("[data-online-group]"), function (btn) {
      btn.addEventListener("click", function () {
        var grp = btn.getAttribute("data-online-group");
        Array.prototype.forEach.call(host.querySelectorAll("[data-online-group]"), function (b) {
          b.classList.toggle("active", b === btn);
        });
        Array.prototype.forEach.call(grid.querySelectorAll(".app-card"), function (card) {
          card.hidden = grp !== "all" && card.getAttribute("data-group") !== grp;
        });
      });
    });
  }

  /* ---------- 首页逻辑：点阵 Hero 搜索 + 3 步交互向导 + Tab 切换 ---------- */
  function initHomePage() {
    var root = document.querySelector('[data-page="home"]');
    if (!root) return;

    var input = document.getElementById("search");
    var clearBtn = document.getElementById("clear-search");
    var searchStage = document.getElementById("search-stage");
    var searchGrid = document.getElementById("search-grid");
    var searchPager = document.getElementById("search-pager");
    var searchCount = document.getElementById("search-count");
    var showcase = document.getElementById("home-showcase");
    var emptyEl = document.getElementById("empty");
    var emptyText = document.getElementById("empty-text");
    var exitSearch = document.getElementById("exit-search");
    var resetBtn = document.getElementById("reset-filters");
    var homeGrid = document.getElementById("grid");
    var loadMoreBtn = document.getElementById("home-load-more");
    var tabsHost = document.getElementById("home-tabs");

    var state = { query: "", searchPage: 1, tab: "latest", shown: PAGE_SIZE };

    function renderSearch() {
      var active = !!state.query;
      if (searchStage) searchStage.hidden = !active;
      if (showcase) showcase.hidden = active;
      if (!active) return;

      loadIndex().then(function (all) {
        var matched = all.filter(function (it) { return it._q.indexOf(state.query) !== -1; });
        matched = sortItems(matched, "stars");
        var totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        if (state.searchPage > totalPages) state.searchPage = totalPages;
        var slice = matched.slice((state.searchPage - 1) * PAGE_SIZE, state.searchPage * PAGE_SIZE);

        if (searchCount) searchCount.textContent = "(" + matched.length + ")";
        if (searchGrid) searchGrid.innerHTML = slice.map(renderCardHtml).join("");
        if (emptyEl) emptyEl.hidden = matched.length > 0;
        if (emptyText && !matched.length) emptyText.textContent = L.emptyMatch || "";
        syncFavUI(); syncCompareUI();
        renderPager(searchPager, state.searchPage, totalPages, function (p) { state.searchPage = p; renderSearch(); });
      });
    }

    function renderHomeTab() {
      loadIndex().then(function (all) {
        var pool = all;
        if (state.tab === "online") pool = all.filter(function (it) { return (it.u || []).indexOf("online") !== -1; });
        else if (state.tab === "community") pool = all.filter(function (it) { return !!it.ap; });
        pool = sortItems(pool, state.tab === "stars" ? "stars" : "latest");
        if (homeGrid) homeGrid.innerHTML = pool.slice(0, state.shown).map(renderCardHtml).join("");
        if (loadMoreBtn) loadMoreBtn.hidden = state.shown >= pool.length;
        syncFavUI(); syncCompareUI();
      });
    }

    if (input) {
      var timer = null;
      input.addEventListener("input", function () {
        if (clearBtn) clearBtn.hidden = !input.value;
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.query = input.value.trim().toLowerCase();
          state.searchPage = 1;
          renderSearch();
        }, 120);
      });
      document.addEventListener("keydown", function (e) {
        var tag = document.activeElement ? document.activeElement.tagName : "";
        if (e.key === "/" && document.activeElement !== input && tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault(); input.focus();
        }
        if (e.key === "Escape" && document.activeElement === input) {
          input.value = ""; state.query = ""; if (clearBtn) clearBtn.hidden = true; input.blur(); renderSearch();
        }
      });
    }

    function clearAllSearch() {
      state.query = ""; state.searchPage = 1;
      if (input) input.value = "";
      if (clearBtn) clearBtn.hidden = true;
      renderSearch();
    }
    if (clearBtn) clearBtn.addEventListener("click", clearAllSearch);
    if (exitSearch) exitSearch.addEventListener("click", clearAllSearch);
    if (resetBtn) resetBtn.addEventListener("click", clearAllSearch);

    if (tabsHost) {
      Array.prototype.forEach.call(tabsHost.querySelectorAll("[data-tab]"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab") || "latest";
          state.shown = PAGE_SIZE;
          Array.prototype.forEach.call(tabsHost.querySelectorAll("[data-tab]"), function (b) { b.classList.toggle("active", b === btn); });
          renderHomeTab();
        });
      });
    }
    if (loadMoreBtn) loadMoreBtn.addEventListener("click", function () { state.shown += PAGE_SIZE; renderHomeTab(); });

    // 3 步场景向导
    var wiz = document.getElementById("tool-wizard");
    if (wiz) {
      var wState = { goal: "all", tier: "all", eco: "all" };
      var wGrid = document.getElementById("wizard-grid");
      var wCount = document.getElementById("wizard-count");
      var wLink = document.getElementById("wizard-explore-link");

      function runWizard() {
        loadIndex().then(function (all) {
          var pool = all.filter(function (it) {
            if (it.ar) return false;
            if (wState.goal === "coding" && (it.ec || []).indexOf("claude-code") === -1 && (it.ec || []).indexOf("coding-agents") === -1 && it.c !== "dev-tools" && it.c !== "dev-frameworks") return false;
            if (wState.goal === "deepseek" && (it.ec || []).indexOf("deepseek") === -1 && (it.ec || []).indexOf("local-llm") === -1 && it.c !== "ai-models") return false;
            if (wState.goal === "automation" && (it.ec || []).indexOf("chatgpt") === -1 && (it.ec || []).indexOf("workflows") === -1 && (it.ec || []).indexOf("openclaw") === -1) return false;
            if (wState.goal === "infra" && it.c !== "infra-security" && it.c !== "business-support") return false;

            if (wState.tier === "online" && it.tr !== "ready" && it.tr !== "cloud") return false;
            if (wState.tier === "cli" && it.tr !== "install" && it.tr !== "library") return false;
            if (wState.tier === "selfhost" && it.tr !== "onecmd" && it.tr !== "setup") return false;

            if (wState.eco !== "all" && (it.ec || []).indexOf(wState.eco) === -1) return false;
            return true;
          });
          pool = sortItems(pool, "stars");
          if (wCount) wCount.textContent = pool.length + " / " + all.length;
          if (wGrid) wGrid.innerHTML = pool.slice(0, 6).map(renderCardHtml).join("");
          if (wLink) {
            var p = new URLSearchParams();
            if (wState.eco !== "all") p.set("eco", wState.eco);
            if (wState.tier === "online") p.set("usage", "online");
            else if (wState.tier === "selfhost") p.set("usage", "selfhost");
            var qs = p.toString();
            wLink.setAttribute("href", langPrefix() + "/explore/" + (qs ? "?" + qs : ""));
          }
          syncFavUI(); syncCompareUI();
        });
      }

      Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-goal]"), function (b) {
        b.addEventListener("click", function () {
          wState.goal = b.getAttribute("data-wiz-goal");
          Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-goal]"), function (x) { x.classList.toggle("active", x === b); });
          runWizard();
        });
      });
      Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-tier]"), function (b) {
        b.addEventListener("click", function () {
          wState.tier = b.getAttribute("data-wiz-tier");
          Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-tier]"), function (x) { x.classList.toggle("active", x === b); });
          runWizard();
        });
      });
      Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-eco]"), function (b) {
        b.addEventListener("click", function () {
          wState.eco = b.getAttribute("data-wiz-eco");
          Array.prototype.forEach.call(wiz.querySelectorAll("[data-wiz-eco]"), function (x) { x.classList.toggle("active", x === b); });
          runWizard();
        });
      });
    }
  }

  /* ---------- AI Hub 与 AI 细分生态页交互（按插件角色筛选 + Load More） ---------- */
  function initAiDirectoryPage() {
    var sec = document.querySelector("[data-filter-scope]");
    if (!sec) return;
    var scope = sec.getAttribute("data-filter-scope");
    var ecoSlug = sec.getAttribute("data-eco") || "";
    var grid = document.getElementById("dir-grid");
    var countEl = document.getElementById("dir-count");
    var moreBtn = document.getElementById("load-more");
    var role = "all";
    var shown = PAGE_SIZE;

    function renderDir() {
      loadIndex().then(function (all) {
        var pool = all.filter(function (it) {
          if (scope === "ai-hub" && !(it.ec && it.ec.length)) return false;
          if (scope === "eco" && (it.ec || []).indexOf(ecoSlug) === -1) return false;
          if (role !== "all" && it.pr !== role) return false;
          return true;
        });
        pool = sortItems(pool, "stars");
        if (grid) grid.innerHTML = pool.slice(0, shown).map(renderCardHtml).join("");
        if (countEl) countEl.textContent = pool.length + " " + (LANG === "zh" ? "个项目" : "tools");
        if (moreBtn) moreBtn.hidden = shown >= pool.length;
        syncFavUI(); syncCompareUI();
      });
    }

    Array.prototype.forEach.call(sec.querySelectorAll("[data-role-filter]"), function (b) {
      b.addEventListener("click", function () {
        role = b.getAttribute("data-role-filter") || "all";
        shown = PAGE_SIZE;
        Array.prototype.forEach.call(sec.querySelectorAll("[data-role-filter]"), function (x) { x.classList.toggle("active", x === b); });
        renderDir();
      });
    });
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        shown += PAGE_SIZE;
        renderDir();
      });
    }
  }

  /* ---------- 完整筛选工具库 /explore/ ---------- */
  function initExplorePage() {
    var root = document.querySelector('[data-page="explore"]');
    if (!root) return;

    var params = new URLSearchParams(window.location ? window.location.search : "");
    var isFavHash = window.location && window.location.hash === "#fav";
    var state = {
      query: (params.get("q") || "").trim().toLowerCase(),
      scene: params.get("scene") || "all",
      eco: params.get("eco") || "all",
      source: params.get("source") || "all",
      usage: params.get("usage") || "all",
      category: params.get("cat") || "all",
      form: params.get("form") || "all",
      price: params.get("price") || "all",
      sort: params.get("sort") || "latest",
      page: Math.max(1, Number(params.get("page")) || 1),
      onlyFav: isFavHash
    };

    var input = document.getElementById("search");
    var clearBtn = document.getElementById("clear-search");
    var ecoSel = document.getElementById("eco-filter");
    var sortSel = document.getElementById("sort");
    var sourceSel = document.getElementById("source-filter");
    var formSel = document.getElementById("form-filter");
    var priceSel = document.getElementById("price-filter");
    var favToggle = document.getElementById("fav-toggle");
    var resetBtn = document.getElementById("reset-filters");
    var grid = document.getElementById("grid");
    var pager = document.getElementById("pager");
    var emptyEl = document.getElementById("empty");
    var emptyText = document.getElementById("empty-text");
    var rc = document.getElementById("result-count");

    if (input && state.query) { input.value = state.query; if (clearBtn) clearBtn.hidden = false; }
    if (ecoSel) ecoSel.value = state.eco;
    if (sortSel) sortSel.value = state.sort;
    if (sourceSel) sourceSel.value = state.source;
    if (formSel) formSel.value = state.form;
    if (priceSel) priceSel.value = state.price;
    if (favToggle && state.onlyFav) favToggle.classList.add("active");

    var allItems = [];

    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var p = new URLSearchParams();
      if (state.query) p.set("q", state.query);
      if (state.scene !== "all") p.set("scene", state.scene);
      if (state.eco !== "all") p.set("eco", state.eco);
      if (state.source !== "all") p.set("source", state.source);
      if (state.usage !== "all") p.set("usage", state.usage);
      if (state.category !== "all") p.set("cat", state.category);
      if (state.form !== "all") p.set("form", state.form);
      if (state.price !== "all") p.set("price", state.price);
      if (state.sort !== "latest") p.set("sort", state.sort);
      if (state.page > 1) p.set("page", String(state.page));
      var qs = p.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
    }

    function afterScene() {
      return allItems.filter(function (c) {
        if (state.onlyFav && !favs.has(c.id)) return false;
        if (state.scene !== "all" && c.sc !== state.scene) return false;
        if (state.eco !== "all" && (c.ec || []).indexOf(state.eco) === -1) return false;
        if (state.source === "community" && !c.ap) return false;
        if (state.source === "opensource" && !c.r) return false;
        return true;
      });
    }
    function afterUsage() {
      return afterScene().filter(function (c) {
        return state.usage === "all" || (c.u || []).indexOf(state.usage) !== -1;
      });
    }
    function matches(c) {
      if (state.category !== "all" && c.c !== state.category) return false;
      if (state.form !== "all" && c.f !== state.form) return false;
      if (state.price !== "all" && c.pm !== state.price) return false;
      if (state.query && c._q.indexOf(state.query) === -1) return false;
      return true;
    }

    function renderFilters() {
      var sceneHost = document.querySelector(".scene-switch");
      if (sceneHost) {
        var basePool = allItems.filter(function (c) { return !state.onlyFav || favs.has(c.id); });
        var scCounts = { all: basePool.length, general: 0, overseas: 0 };
        basePool.forEach(function (c) { scCounts[c.sc] = (scCounts[c.sc] || 0) + 1; });
        Array.prototype.forEach.call(sceneHost.querySelectorAll(".scene-btn"), function (btn) {
          var key = btn.getAttribute("data-scene");
          if (!btn.getAttribute("data-label")) btn.setAttribute("data-label", btn.textContent.trim());
          btn.innerHTML = esc(btn.getAttribute("data-label")) + ' <span class="chip-n">' + (scCounts[key] || 0) + "</span>";
          btn.classList.toggle("active", state.scene === key);
          if (!btn.getAttribute("data-bound")) {
            btn.setAttribute("data-bound", "1");
            btn.addEventListener("click", function () {
              state.scene = key; state.usage = "all"; state.category = "all"; state.page = 1; render();
            });
          }
        });
      }

      var usageHost = document.getElementById("usage-chips");
      if (usageHost) {
        var uPool = afterScene();
        var uCounts = { all: uPool.length };
        uPool.forEach(function (c) { (c.u || []).forEach(function (u) { uCounts[u] = (uCounts[u] || 0) + 1; }); });
        var order = ["all"].concat(USAGE_ORDER.filter(function (u) { return uCounts[u]; }));
        usageHost.innerHTML = order.map(function (key) {
          var label = key === "all" ? (L.allUsage || "All") : ((L.usages || {})[key] || key);
          return '<button class="chip' + (state.usage === key ? " active" : "") + '" type="button" data-usage="' + key + '">' +
            esc(label) + ' <span class="chip-n">' + (uCounts[key] || 0) + "</span></button>";
        }).join("");
        Array.prototype.forEach.call(usageHost.querySelectorAll(".chip"), function (btn) {
          btn.addEventListener("click", function () {
            state.usage = btn.getAttribute("data-usage"); state.category = "all"; state.page = 1; render();
          });
        });
      }

      var catHost = document.getElementById("chips");
      if (catHost) {
        var cPool = afterUsage();
        var cCounts = {};
        cPool.forEach(function (c) { cCounts[c.c] = (cCounts[c.c] || 0) + 1; });
        var catKeys = Object.keys(L.categories || {}).filter(function (k) { return cCounts[k]; });
        Object.keys(cCounts).forEach(function (k) { if (catKeys.indexOf(k) === -1) catKeys.push(k); });
        catHost.innerHTML = '<button class="chip' + (state.category === "all" ? " active" : "") + '" type="button" data-cat="all">' +
          esc(L.allCategories || "All") + ' <span class="chip-n">' + cPool.length + "</span></button>" +
          catKeys.map(function (k) {
            return '<button class="chip' + (state.category === k ? " active" : "") + '" type="button" data-cat="' + k + '">' +
              esc((L.categories || {})[k] || k) + ' <span class="chip-n">' + cCounts[k] + "</span></button>";
          }).join("");
        Array.prototype.forEach.call(catHost.querySelectorAll(".chip"), function (btn) {
          btn.addEventListener("click", function () {
            state.category = btn.getAttribute("data-cat"); state.page = 1; render();
          });
        });
      }
    }

    function render() {
      renderFilters();
      var visible = sortItems(afterUsage().filter(matches), state.sort);
      var totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;
      var slice = visible.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

      if (grid) grid.innerHTML = slice.map(renderCardHtml).join("");
      if (emptyEl) emptyEl.hidden = visible.length > 0;
      if (emptyText && !visible.length) emptyText.textContent = state.onlyFav ? (L.emptyFav || "") : (L.emptyMatch || "");
      if (rc) rc.textContent = countText(L.countTemplate, visible.length, allItems.length);
      syncFavUI(); syncCompareUI();
      renderPager(pager, state.page, totalPages, function (p) { state.page = p; render(); });
      syncUrl();
    }

    if (input) {
      var timer = null;
      input.addEventListener("input", function () {
        if (clearBtn) clearBtn.hidden = !input.value;
        clearTimeout(timer);
        timer = setTimeout(function () { state.query = input.value.trim().toLowerCase(); state.page = 1; render(); }, 120);
      });
      if (clearBtn) {
        clearBtn.addEventListener("click", function () {
          input.value = ""; state.query = ""; state.page = 1; clearBtn.hidden = true; render(); input.focus();
        });
      }
      document.addEventListener("keydown", function (e) {
        if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
        if (e.key === "Escape" && document.activeElement === input) {
          input.value = ""; state.query = ""; state.page = 1; input.blur(); render();
        }
      });
    }
    if (ecoSel) ecoSel.addEventListener("change", function () { state.eco = this.value; state.page = 1; render(); });
    if (sortSel) sortSel.addEventListener("change", function () { state.sort = this.value; state.page = 1; render(); });
    if (sourceSel) sourceSel.addEventListener("change", function () { state.source = this.value; state.page = 1; render(); });
    if (formSel) formSel.addEventListener("change", function () { state.form = this.value; state.page = 1; render(); });
    if (priceSel) priceSel.addEventListener("change", function () { state.price = this.value; state.page = 1; render(); });
    if (favToggle) {
      favToggle.addEventListener("click", function () {
        state.onlyFav = !state.onlyFav; state.page = 1; favToggle.classList.toggle("active", state.onlyFav); render();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state = { query: "", scene: "all", eco: "all", source: "all", usage: "all", category: "all", form: "all", price: "all", sort: "latest", page: 1, onlyFav: false };
        if (input) input.value = "";
        if (clearBtn) clearBtn.hidden = true;
        if (ecoSel) ecoSel.value = "all";
        if (sortSel) sortSel.value = "latest";
        if (sourceSel) sourceSel.value = "all";
        if (formSel) formSel.value = "all";
        if (priceSel) priceSel.value = "all";
        if (favToggle) favToggle.classList.remove("active");
        render();
      });
    }

    onFavChangeCallbacks.push(function () { if (state.onlyFav) render(); });
    loadIndex().then(function (arr) { allItems = arr; render(); });
  }

  /* ---------- 分类页分页与排序 ---------- */
  function initCategoryPage() {
    var root = document.querySelector('[data-page="category"]');
    if (!root) return;
    var catKey = root.getAttribute("data-category");
    var grid = document.getElementById("grid");
    var pager = document.getElementById("pager");
    var sortSel = document.getElementById("cat-sort");
    var catItems = [];
    var page = 1;
    var sortMode = "stars";

    function render() {
      var sorted = sortItems(catItems, sortMode);
      var totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
      if (page > totalPages) page = totalPages;
      var slice = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      if (grid) grid.innerHTML = slice.map(renderCardHtml).join("");
      syncFavUI(); syncCompareUI();
      renderPager(pager, page, totalPages, function (p) { page = p; render(); });
    }

    if (sortSel) sortSel.addEventListener("change", function () { sortMode = this.value; page = 1; render(); });
    loadIndex().then(function (arr) {
      catItems = arr.filter(function (it) { return it.c === catKey; });
      if (catItems.length > PAGE_SIZE) {
        renderPager(pager, 1, Math.ceil(catItems.length / PAGE_SIZE), function (p) { page = p; render(); });
      }
    });
  }

  function refreshPricing() {
    if (!document.querySelector("[data-price-key]") && !document.getElementById("submit-form")) return;
    fetch("/pricing.json", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (p) {
        var map = {};
        (p.items || []).forEach(function (it) { map[it.key] = it.price; });
        window.__PRICING_MAP__ = map;
        window.__PRICING__ = { fast: map.fast_review, featured: map.spotlight };
        Array.prototype.forEach.call(document.querySelectorAll("[data-price-key]"), function (el) {
          var k = el.getAttribute("data-price-key");
          if (map[k] != null) el.textContent = "$" + map[k];
        });
      }).catch(function () {});
  }

  function bindNewsEcoFilter() {
    var host = document.getElementById("news-eco-filter");
    var list = document.getElementById("news-feed-list");
    if (!host || !list) return;
    Array.prototype.forEach.call(host.querySelectorAll("[data-news-eco]"), function (btn) {
      btn.addEventListener("click", function () {
        var eco = btn.getAttribute("data-news-eco") || "all";
        Array.prototype.forEach.call(host.querySelectorAll("[data-news-eco]"), function (b) {
          b.classList.toggle("active", b === btn);
        });
        Array.prototype.forEach.call(list.querySelectorAll(".news-item"), function (li) {
          var ecos = (li.getAttribute("data-ecos") || "").split(",").filter(Boolean);
          li.hidden = eco !== "all" && ecos.indexOf(eco) === -1;
        });
      });
    });
  }

  function initRankingsPage() {
    var root = document.querySelector("[data-rankings]");
    if (!root) return;
    var lb = {};
    try { lb = JSON.parse(root.getAttribute("data-labels") || "{}"); } catch (e) {}
    var range = "30d", cur = "stars", loaded = {};
    var rangeBar = root.querySelector("[data-rk-range]");
    var note = root.querySelector("[data-rk-note]");
    function panel(k) { return root.querySelector('[data-rk-panel="' + k + '"]'); }
    function show(k) {
      cur = k;
      Array.prototype.forEach.call(root.querySelectorAll("[data-rk-tab]"), function (b) { b.classList.toggle("active", b.getAttribute("data-rk-tab") === k); });
      ["stars", "usage", "votes"].forEach(function (x) { panel(x).hidden = x !== k; });
      rangeBar.hidden = k === "stars";
      if (note) note.textContent = k === "usage" ? (lb.usageNote || "") : "";
      if (k !== "stars") load(k);
    }
    function load(k) {
      var reqRange = range;
      var key = k + reqRange;
      var p = panel(k);
      if (loaded[key]) { p.innerHTML = loaded[key]; return; }
      p.innerHTML = '<li class="rk-empty">' + esc(lb.loading || "") + "</li>";
      Promise.all([
        loadIndex(),
        fetch("/api/rankings.php?type=" + k + "&range=" + reqRange + "&limit=50", { credentials: "same-origin" }).then(function (r) { return r.json(); })
      ]).then(function (res) {
        var map = {};
        res[0].forEach(function (it) { map[it.id] = it; });
        var items = (res[1].items || []).filter(function (r) { return map[r.id]; });
        var prefix = LANG === "zh" ? "/zh" : "";
        var maxVal = items.length ? Math.max(1, k === "usage" ? items[0].score : items[0].votes) : 1;
        var html = items.length ? items.map(function (r, i) {
          var it = map[r.id];
          var num = k === "usage" ? r.score : r.votes;
          var pct = Math.max(8, Math.round((num / maxVal) * 100));
          var val = k === "usage" ? r.score + " " + (lb.usage || "") : r.votes + " " + (lb.votes || "");
          var onCls = voted.has(it.id) ? " on" : "";
          return '<li class="rk-row spotlight-card' + (i < 3 ? " rk-top" : "") + '"><span class="rk-pos">' + (i + 1) + '</span><a class="rk-name" href="' + prefix + "/tool/" + esc(it.id) + '/">' + esc(it.n) + "<small>" + esc(it.r || "") + '</small><span class="lb-bar-track"><span class="lb-bar-pulse" style="width:' + pct + '%"></span></span></a><span class="rk-val"><b>' + esc(val) + '</b></span><button type="button" class="vote-btn' + onCls + '" data-vote="' + esc(it.id) + '">' + SVG_HEART + '<span class="vote-n">' + (k === "votes" ? r.votes : 0) + '</span></button></li>';
        }).join("") : '<li class="rk-empty">' + esc(lb.empty || "") + "</li>";
        loaded[key] = html;
        if (cur === k && range === reqRange) p.innerHTML = html;
      }).catch(function () { if (cur === k && range === reqRange) p.innerHTML = '<li class="rk-empty">' + esc(lb.empty || "") + "</li>"; });
    }
    root.addEventListener("click", function (e) {
      var tb = e.target.closest("[data-rk-tab]");
      if (tb) { show(tb.getAttribute("data-rk-tab")); return; }
      var rb = e.target.closest("[data-range]");
      if (rb) {
        range = rb.getAttribute("data-range");
        Array.prototype.forEach.call(rangeBar.querySelectorAll("[data-range]"), function (b) { b.classList.toggle("active", b === rb); });
        load(cur);
      }
    });
    if (note) note.textContent = "";
    try {
      var initTab = new URLSearchParams(location.search).get("tab");
      if (initTab === "usage" || initTab === "votes" || initTab === "stars") show(initTab);
    } catch (e) {}
  }

  // ===== 分享卡片工作台：4 套 Canvas 模板 + DeepSeek 文案 + 一键分享 =====
  function initShareStudio() {
    var detail = document.querySelector(".detail-main[data-id]");
    if (!detail && !document.querySelector("[data-share-open]")) return;
    var zh = LANG === "zh";
    var T = zh
      ? { title: "分享卡片工作台", tpl: ["硬件规格", "极客渐变", "暗色示波器", "极简杂志"], size: ["方形", "竖版", "横版"], dl: "下载 PNG", cpImg: "复制图片", cpTxt: "复制文案", gen: "重新生成文案", sys: "系统分享", ok: "已复制", fail: "浏览器不支持复制图片，请下载后使用", tmpl: "模板文案（该工具尚未生成预制文案）", ds: "DeepSeek 实时生成", preset: "DeepSeek 预制文案", busy: "生成中…", close: "关闭", note: "小红书、微信、即刻不支持网页直接发帖：请下载图片并复制文案，到 App 内粘贴。" }
      : { title: "Share card studio", tpl: ["Hardware", "Geek gradient", "Dark scope", "Editorial"], size: ["Square", "Portrait", "Wide"], dl: "Download PNG", cpImg: "Copy image", cpTxt: "Copy text", gen: "Regenerate copy", sys: "System share", ok: "Copied", fail: "Image copy unsupported; download instead", tmpl: "Template copy (preset not yet generated)", ds: "Generated by DeepSeek", preset: "DeepSeek preset copy", busy: "Generating…", close: "Close", note: "Xiaohongshu, WeChat and Jike cannot be posted from the web: download the image, copy the text and paste in the app." };
    var info = { id: "", name: "", repo: "", desc: "", stars: 0 };
    var url = location.origin + location.pathname;
    function readInfo(btn) {
      var src = (btn && btn.getAttribute("data-id")) ? btn : detail;
      if (!src) return false;
      info.id = src.getAttribute("data-id") || "";
      info.name = src.getAttribute("data-name") || info.id;
      info.repo = src.getAttribute("data-repo") || "";
      info.desc = src.getAttribute("data-desc") || "";
      info.stars = parseInt(src.getAttribute("data-stars") || "0", 10) || 0;
      url = (btn && btn.getAttribute("data-url")) || (location.origin + location.pathname);
      return info.id !== "";
    }
    var S = { tpl: 0, size: 0, plat: "x", copy: "" };
    var SIZES = [[1080, 1080], [1080, 1350], [1200, 675]];
    var PLATS = [["x", "X"], ["xiaohongshu", zh ? "小红书" : "Xiaohongshu"], ["jike", zh ? "即刻" : "Jike"], ["reddit", "Reddit"], ["linkedin", "LinkedIn"], ["wechat", zh ? "微信" : "WeChat"], ["telegram", "Telegram"]];
    var modal, canvas, ta, srcEl, modalSaveHook = function () {};

    function wrap(ctx, text, x, y, maxW, lh, maxLines) {
      var chars = Array.from(text), line = "", lines = [];
      chars.forEach(function (c) {
        if (ctx.measureText(line + c).width > maxW && line) { lines.push(line); line = c; } else line += c;
      });
      if (line) lines.push(line);
      if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, "…"); }
      lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lh); });
      return y + lines.length * lh;
    }
    function draw() {
      var sz = SIZES[S.size], W = sz[0], H = sz[1];
      canvas.width = W; canvas.height = H;
      var c = canvas.getContext("2d");
      var mono = "ui-monospace, Menlo, Consolas, monospace";
      var sans = 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      var U = Math.min(W, H), pad = Math.round(U * 0.075), t = S.tpl;
      var bg = ["#fafbfa", "#00994d", "#0b1410", "#f5f0e8"][t];
      var ink = ["#18201b", "#ffffff", "#7dffb2", "#1c1a17"][t];
      var sub = ["#5b665f", "rgba(255,255,255,.85)", "#4fb37c", "#6b655c"][t];
      if (t === 1) { var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#00b85c"); g.addColorStop(1, "#006b36"); c.fillStyle = g; } else c.fillStyle = bg;
      c.fillRect(0, 0, W, H);
      if (t === 0 || t === 2) {
        c.fillStyle = t === 0 ? "rgba(0,153,77,.16)" : "rgba(125,255,178,.12)";
        for (var gx = pad; gx < W - pad / 2; gx += 36) for (var gy = pad; gy < H - pad / 2; gy += 36) { c.beginPath(); c.arc(gx, gy, 2.2, 0, 7); c.fill(); }
      }
      if (t === 0) { c.fillStyle = "#18201b"; c.fillRect(pad - 4 + 10, pad - 4 + 10, W - pad * 2 + 8, H - pad * 2 + 8); c.fillStyle = "#fff"; c.fillRect(pad - 4, pad - 4, W - pad * 2 + 8, H - pad * 2 + 8); c.strokeStyle = "#18201b"; c.lineWidth = 4; c.strokeRect(pad - 4, pad - 4, W - pad * 2 + 8, H - pad * 2 + 8); }
      if (t === 2) { c.strokeStyle = "#7dffb2"; c.lineWidth = 3; c.strokeRect(pad / 2, pad / 2, W - pad, H - pad); }
      if (t === 3) { c.fillStyle = "#1c1a17"; c.fillRect(pad, pad, W - pad * 2, 4); }
      var inner = t === 0 ? Math.round(U * 0.032) : 0;
      var x = pad + inner, maxW = W - x * 2, y = pad + inner + Math.round(U * (t === 3 ? 0.045 : 0.025));
      c.textBaseline = "top";
      c.fillStyle = t === 0 ? "#00994d" : sub; c.font = "700 " + Math.round(U * 0.028) + "px " + mono;
      c.fillText(t === 3 ? "OPEN SOURCE PICK" : "[ lfun.cloud ]", x, y);
      y += Math.round(U * 0.085);
      c.fillStyle = ink; c.font = "800 " + Math.round(U * (t === 3 ? 0.092 : 0.086)) + "px " + (t === 3 ? "Georgia, 'Songti SC', serif" : sans);
      y = wrap(c, info.name, x, y, maxW, Math.round(U * 0.105), S.size === 2 ? 1 : 2) + Math.round(U * 0.03);
      c.fillStyle = sub; c.font = "400 " + Math.round(U * 0.038) + "px " + sans;
      wrap(c, info.desc, x, y, maxW, Math.round(U * 0.056), S.size === 2 ? 3 : 6);
      var footBottom = H - pad - inner;
      var by = footBottom - Math.round(U * 0.22);
      c.fillStyle = ink; c.font = "700 " + Math.round(U * 0.07) + "px " + mono;
      var starTxt = info.stars > 0 ? "★ " + (info.stars >= 1000 ? (info.stars / 1000).toFixed(1) + "k" : info.stars) : "";
      if (starTxt) c.fillText(starTxt, x, by);
      c.fillStyle = sub; c.font = "400 " + Math.round(U * 0.03) + "px " + mono;
      if (info.repo) c.fillText(info.repo, x, by + Math.round(U * 0.095));
      c.font = "700 " + Math.round(U * 0.03) + "px " + mono; c.fillStyle = t === 0 ? "#00994d" : ink;
      c.fillText(url.replace(/^https?:\/\//, ""), x, footBottom - Math.round(U * 0.036));
    }
    function toast(m) { if (typeof showToast === "function") showToast(m); }
    function blob() { return new Promise(function (r) { canvas.toBlob(r, "image/png"); }); }
    var copyReq = 0;
    function getCopy(refresh) {
      var rid = ++copyReq;
      srcEl.textContent = T.busy;
      var fd = new FormData();
      fd.append("tool_id", info.id); fd.append("name", info.name); fd.append("desc", info.desc);
      fd.append("repo", info.repo); fd.append("stars", info.stars); fd.append("platform", S.plat); fd.append("lang", LANG);
      if (refresh) fd.append("refresh", "1");
      fetch("/api/share-copy.php", { method: "POST", body: fd, credentials: "same-origin" })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (rid !== copyReq) return;
          if (d && d.ok) {
            ta.value = d.copy;
            srcEl.textContent = d.source === "deepseek" ? T.ds : (d.source === "deepseek_preset" ? T.preset : T.tmpl);
            links();
          }
          else srcEl.textContent = (d && d.error) || "";
        }).catch(function () { if (rid === copyReq) srcEl.textContent = ""; });
    }
    function group(cls, items, key) {
      return items.map(function (it, i) { return '<button type="button" class="chip' + (i === S[key] ? " active" : "") + '" data-sg="' + key + '" data-i="' + i + '">' + esc(it) + "</button>"; }).join("");
    }
    function build() {
      modal = document.createElement("div");
      modal.className = "share-modal";
      modal.innerHTML = '<div class="share-box" role="dialog" aria-modal="true"><div class="share-head"><strong>' + esc(T.title) + '</strong><button type="button" class="ctrl-btn" data-sx>' + esc(T.close) + '</button></div>' +
        '<div class="share-body"><div class="share-preview"><canvas></canvas></div><div class="share-side">' +
        '<div class="share-row" data-g="tpl">' + group("", T.tpl, "tpl") + '</div>' +
        '<div class="share-row" data-g="size">' + group("", T.size, "size") + '</div>' +
        '<div class="share-row" data-g="plat">' + PLATS.map(function (p) { return '<button type="button" class="chip' + (p[0] === S.plat ? " active" : "") + '" data-plat="' + p[0] + '">' + esc(p[1]) + "</button>"; }).join("") + '</div>' +
        '<textarea class="share-ta" rows="7"></textarea><div class="share-src muted"></div>' +
        '<div class="share-row"><button type="button" class="ctrl-btn" data-a="gen">' + esc(T.gen) + '</button><button type="button" class="ctrl-btn" data-a="cptxt">' + esc(T.cpTxt) + '</button><button type="button" class="ctrl-btn" data-a="cpimg">' + esc(T.cpImg) + '</button><button type="button" class="btn-primary" data-a="dl">' + esc(T.dl) + '</button></div>' +
        '<div class="share-row" data-links></div><p class="share-note muted">' + esc(T.note) + "</p></div></div></div>";
      document.body.appendChild(modal);
      canvas = modal.querySelector("canvas"); ta = modal.querySelector("textarea"); srcEl = modal.querySelector(".share-src");
      modal.addEventListener("click", function (e) {
        if (e.target === modal || e.target.closest("[data-sx]")) { modal.hidden = true; return; }
        var sg = e.target.closest("[data-sg]");
        if (sg) {
          var k = sg.getAttribute("data-sg"); S[k] = parseInt(sg.getAttribute("data-i"), 10);
          Array.prototype.forEach.call(sg.parentNode.children, function (b) { b.classList.toggle("active", b === sg); });
          draw(); modalSaveHook(); return;
        }
        var pl = e.target.closest("[data-plat]");
        if (pl) {
          S.plat = pl.getAttribute("data-plat");
          Array.prototype.forEach.call(pl.parentNode.children, function (b) { b.classList.toggle("active", b === pl); });
          getCopy(); links(); modalSaveHook(); return;
        }
        var a = e.target.closest("[data-a]");
        if (!a) return;
        var act = a.getAttribute("data-a");
        if (act === "gen") getCopy(true);
        else if (act === "cptxt") { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(ta.value).then(function () { toast(T.ok); }).catch(function () { ta.select(); document.execCommand("copy"); toast(T.ok); }); } else { ta.select(); document.execCommand("copy"); toast(T.ok); } }
        else if (act === "cpimg") {
          blob().then(function (b) { return navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); })
            .then(function () { toast(T.ok); }).catch(function () { toast(T.fail); });
        } else if (act === "dl") {
          var l = document.createElement("a"); l.download = info.id + "-share.png"; l.href = canvas.toDataURL("image/png"); l.click();
        } else if (act === "sys") {
          blob().then(function (b) {
            var f = new File([b], info.id + ".png", { type: "image/png" });
            var data = { text: ta.value, files: [f] };
            if (navigator.canShare && navigator.canShare(data)) return navigator.share(data);
            return navigator.share({ text: ta.value, url: url });
          }).catch(function () {});
        }
      });
      draw(); links();
    }
    function links() {
      var host = modal.querySelector("[data-links]");
      var t = encodeURIComponent(ta.value || info.name), u = encodeURIComponent(url);
      var map = { x: "https://twitter.com/intent/tweet?text=" + t, reddit: "https://www.reddit.com/submit?url=" + u + "&title=" + encodeURIComponent(info.name), linkedin: "https://www.linkedin.com/sharing/share-offsite/?url=" + u, telegram: "https://t.me/share/url?url=" + u + "&text=" + t };
      var h = map[S.plat] ? '<a class="btn-primary" target="_blank" rel="noopener" href="' + map[S.plat] + '">' + esc((zh ? "打开 " : "Open ") + S.plat) + "</a>" : "";
      if (navigator.share) h += '<button type="button" class="ctrl-btn" data-a="sys">' + esc(T.sys) + "</button>";
      host.innerHTML = h;
    }
    var presetCsrf = "", loggedIn = false, saveT = 0;
    function savePreset() {
      if (!loggedIn) return;
      clearTimeout(saveT);
      saveT = setTimeout(function () {
        var fd = new FormData();
        fd.append("csrf", presetCsrf); fd.append("tpl", S.tpl); fd.append("size", S.size); fd.append("plat", S.plat);
        fetch("/api/share-preset.php", { method: "POST", body: fd, credentials: "same-origin" }).catch(function () {});
      }, 600);
    }
    function loadPreset() {
      return fetch("/api/share-preset.php", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.logged_in) { loggedIn = true; presetCsrf = d.csrf || ""; if (d.preset) { S.tpl = d.preset.tpl | 0; S.size = d.preset.size | 0; S.plat = d.preset.plat || "x"; } }
      }).catch(function () {});
    }
    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-share-open]");
      if (!btn || !readInfo(btn)) return;
      loadPreset().then(function () {
        if (!modal) build();
        else {
          Array.prototype.forEach.call(modal.querySelectorAll("[data-sg]"), function (b) { b.classList.toggle("active", S[b.getAttribute("data-sg")] === (b.getAttribute("data-i") | 0)); });
          Array.prototype.forEach.call(modal.querySelectorAll("[data-plat]"), function (b) { b.classList.toggle("active", b.getAttribute("data-plat") === S.plat); });
          draw(); links();
        }
        modal.hidden = false; getCopy();
      });
    });
    modalSaveHook = savePreset;
    document.addEventListener("input", function (e) { if (modal && e.target === ta) links(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal && !modal.hidden) modal.hidden = true; });
  }

  initTheme();
  initSidebar();
  initHeroMatrix();
  initScramble();
  initCmdk();
  bindGlobalDelegation();
  bindNewsletterForms();
  bindOnlineTabs();
  bindNewsEcoFilter();
  initDetailEnhancements();
  initRecentStrip();
  refreshPricing();
  syncFavUI();
  syncCompareUI();
  initHomePage();
  initAiDirectoryPage();
  initExplorePage();
  initCategoryPage();
  initRankingsPage();
  function initPromoCarousel() {
    var secs = document.querySelectorAll(".promo-network-sec");
    if (!secs.length) return;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    Array.prototype.forEach.call(secs, function (sec) {
      var slides = sec.querySelectorAll("[data-promo-slide]");
      var tabs = sec.querySelectorAll("[data-promo-to]");
      if (slides.length < 2) return;
      var idx = 0, timer = 0, paused = false;
      function go(n) {
        idx = (n + slides.length) % slides.length;
        Array.prototype.forEach.call(slides, function (sl, i) {
          var on = i === idx;
          sl.classList.toggle("is-active", on);
          sl.setAttribute("aria-hidden", on ? "false" : "true");
        });
        Array.prototype.forEach.call(tabs, function (tb, i) {
          var on = i === idx;
          tb.classList.toggle("active", on);
          tb.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }
      function start() {
        if (reduced) return;
        clearInterval(timer);
        timer = setInterval(function () { if (!paused && !document.hidden) go(idx + 1); }, 5500);
      }
      sec.addEventListener("click", function (e) {
        var to = e.target.closest("[data-promo-to]");
        if (to) { go(parseInt(to.getAttribute("data-promo-to"), 10) || 0); start(); return; }
        var dir = e.target.closest("[data-promo-dir]");
        if (dir) { go(idx + (parseInt(dir.getAttribute("data-promo-dir"), 10) || 1)); start(); }
      });
      sec.addEventListener("mouseenter", function () { paused = true; });
      sec.addEventListener("mouseleave", function () { paused = false; });
      sec.addEventListener("focusin", function () { paused = true; });
      sec.addEventListener("focusout", function () { paused = false; });
      window.addEventListener("pagehide", function () { clearInterval(timer); });
      start();
    });
  }

  initShareStudio();
  initPromoCarousel();
})();