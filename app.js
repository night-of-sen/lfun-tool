/* 开源工具集 —— 轻量化零依赖前端：按需拉取精简索引 + 24 条分页渲染 + 事件委托 */
(function () {
  "use strict";

  var L = window.__I18N__ || {};
  var LANG = window.__LANG__ || "en";
  var ASSET_V = window.__ASSET_V__ || "";
  var PAGE_SIZE = 24;
  var USAGE_ORDER = ["online", "selfhost", "desktop", "extension", "mobile", "cli", "lib", "list"];
  var FAV_KEY = "gh-tools:favs";
  var THEME_KEY = "gh-tools:theme";
  var SIDEBAR_KEY = "gh-tools:sidebar";
  var VOTE_KEY = "gh-tools:votes";
  var VOTE_TOKEN_KEY = "gh-tools:vote-token";

  var LANG_COLORS = {
    TypeScript: "#3178c6", JavaScript: "#f1e05a", Vue: "#41b883", Clojure: "#db5855",
    Java: "#b07219", Scala: "#c22d40", Rust: "#dea584", "C++": "#f34b7d",
    Markdown: "#083fa1", Python: "#3572A5", Go: "#00ADD8", C: "#555555", Ruby: "#701516",
    "C#": "#178600", Dart: "#00B4AB", Swift: "#F05138", Shell: "#89e051",
    PowerShell: "#012456", Kotlin: "#A97BFF", HTML: "#e34c26", PHP: "#4F5D95",
    Elixir: "#6e4a7e", Haskell: "#5e5086"
  };
  var PLAT_LABELS = { windows: "Win", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" };

  var indexCache = null;
  var indexPromise = null;
  var favs = loadSet(FAV_KEY);
  var voted = loadSet(VOTE_KEY);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtStars(n) { return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n || 0); }
  function langPrefix() { return LANG === "en" ? "" : "/" + LANG; }
  function toolUrl(id) { return langPrefix() + "/tool/" + id + "/"; }

  function loadSet(key) {
    try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); }
    catch (e) { return new Set(); }
  }
  function saveSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) {}
  }
  function countText(tpl, n, total) {
    return String(tpl || "{n} / {total}").replace("{n}", String(n)).replace("{total}", String(total));
  }

  window.iconFail = function (img) {
    var span = document.createElement("span");
    span.className = "icon icon-fallback";
    span.textContent = (img.getAttribute("data-initial") || "?").charAt(0);
    if (img.parentNode) img.parentNode.replaceChild(span, img);
  };

  /* ---------- 按需加载精简索引 ---------- */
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
          it._q = [it.n, it.r, it.d, (it.tg || []).join(" "), it.sr || ""].join(" ").toLowerCase();
          return it;
        });
        return indexCache;
      })
      .catch(function () { indexPromise = null; return []; });
    return indexPromise;
  }

  /* ---------- 卡片 HTML 渲染（与构建期 cards.mjs 保持一致） ---------- */
  function renderCardHtml(it) {
    var color = LANG_COLORS[it.lg] || "#8b949e";
    var owner = it.r ? it.r.split("/")[0] : "";
    var initial = (it.n || "?").charAt(0);
    var isFav = favs.has(it.id);
    var isVoted = voted.has(it.id);

    var badges = "";
    if (it.ap) badges += '<span class="badge community">' + esc(L.communityBadge || "Community") + "</span>";
    if (it.sp) badges += '<span class="badge sponsored">' + esc(L.sponsored || "Sponsored") + "</span>";
    if (it.ar) badges += '<span class="badge">' + esc(L.archived || "Archived") + "</span>";
    if (it.ca) badges += '<span class="badge warn">' + esc((L.cautions || {})[it.ca] || it.ca) + "</span>";

    var avatar = it.ss
      ? '<img class="icon" src="' + esc(it.ss) + '" alt="" loading="lazy" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
      : (owner
        ? '<img class="icon" src="https://github.com/' + esc(owner) + '.png?size=96" alt="" loading="lazy" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
        : '<span class="icon icon-fallback">' + esc(initial) + "</span>");

    var plats = (it.pt || []).slice(0, 3).map(function (p) {
      return '<span class="tag plat">' + esc(PLAT_LABELS[p] || p) + "</span>";
    }).join("");
    var tags = (it.tg || []).slice(0, 3).map(function (x) {
      return '<span class="tag">' + esc(x) + "</span>";
    }).join("");

    var rel = it.sp ? "sponsored nofollow noopener" : "noopener";
    var primaryBtn = it.au2
      ? '<a class="btn-primary btn-sm" href="' + esc(it.au2) + '" target="_blank" rel="' + rel + '">' + esc(it.al || "") + "</a>"
      : '<span class="btn-secondary btn-sm is-muted">' + esc(it.al || "") + "</span>";
    var repoBtn = it.r
      ? '<a class="btn-secondary btn-sm" href="https://github.com/' + esc(it.r) + '" target="_blank" rel="noopener">' + esc(L.btnRepo || "Repo") + "</a>"
      : "";
    var starsStat = it.r
      ? '<span class="stat" title="' + esc(L.specStars || "Stars") + '">★ <span class="star-n">' + fmtStars(it.st) + "</span></span>"
      : "";
    var langStat = it.lg
      ? '<span class="stat"><i class="lang-dot" style="background:' + color + '"></i>' + esc(it.lg) + "</span>"
      : "";

    return '<article class="card" data-id="' + esc(it.id) + '" data-scene="' + esc(it.sc || "general") + '"' +
      (it.sp ? ' data-sponsored="1"' : "") +
      ' data-category="' + esc(it.c) + '" data-stars="' + (it.st || 0) + '">' +
      '<div class="card-head">' +
        avatar +
        '<div class="card-titles">' +
          '<h3 class="card-name"><a href="' + toolUrl(it.id) + '">' + esc(it.n) + "</a>" + badges + "</h3>" +
          (it.r ? '<div class="card-repo">' + esc(it.r) + "</div>" : "") +
        "</div>" +
        '<button class="fav' + (isFav ? " on" : "") + '" type="button" data-fav="' + esc(it.id) + '" title="' + esc(L.favTitle || "Save") + '" aria-label="' + esc(L.favTitle || "Save") + '">' + (isFav ? "★" : "☆") + "</button>" +
      "</div>" +
      '<p class="card-desc">' + esc(it.d) + "</p>" +
      '<div class="card-tags-row">' +
        '<span class="tier tier-' + esc(it.tr || "setup") + '">' + esc(it.tl || "") + "</span>" +
        (it.pl ? '<span class="tag price-badge">' + esc(it.pl) + "</span>" : "") +
        plats + tags +
      "</div>" +
      '<div class="card-foot">' +
        '<div class="card-stats">' +
          '<button class="vote-btn' + (isVoted ? " on" : "") + '" data-vote="' + esc(it.id) + '" type="button" title="' + esc(L.voteLabel || "Vote") + '">♡ <span class="vote-n">0</span></button>' +
          starsStat + langStat +
        "</div>" +
        '<div class="actions">' + primaryBtn + repoBtn + "</div>" +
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

  /* ---------- 主题 ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = theme === "dark" ? "☀️" : "🌙";
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(saved || "dark");
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", function () {
        applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
      });
    }
  }

  /* ---------- 收藏、点赞、复制、试用点击（全局事件委托） ---------- */
  function syncFavUI() {
    var fc = document.getElementById("fav-count");
    if (fc) fc.textContent = String(favs.size);
    Array.prototype.forEach.call(document.querySelectorAll("[data-fav]"), function (btn) {
      var on = favs.has(btn.getAttribute("data-fav"));
      btn.textContent = on ? "★" : "☆";
      btn.classList.toggle("on", on);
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
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  var onFavChangeCallbacks = [];

  function bindGlobalDelegation() {
    document.addEventListener("click", function (ev) {
      var target = ev.target && ev.target.closest ? ev.target : null;
      if (!target) return;

      // 收藏
      var favBtn = target.closest("[data-fav]");
      if (favBtn) {
        var fid = favBtn.getAttribute("data-fav");
        if (favs.has(fid)) favs.delete(fid); else favs.add(fid);
        saveSet(FAV_KEY, favs);
        syncFavUI();
        onFavChangeCallbacks.forEach(function (fn) { fn(); });
        return;
      }

      // 点赞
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

      // 复制部署命令
      var copyBtn = target.closest(".copy-btn[data-copy]");
      if (copyBtn) {
        copyText(copyBtn.getAttribute("data-copy") || "", function () {
          var old = copyBtn.textContent;
          copyBtn.textContent = LANG === "en" ? "Copied" : "已复制";
          copyBtn.classList.add("done");
          setTimeout(function () { copyBtn.textContent = old; copyBtn.classList.remove("done"); }, 1600);
        });
        return;
      }

      // 分享复制链接
      var shareBtn = target.closest("[data-share-copy]");
      if (shareBtn) {
        copyText(shareBtn.getAttribute("data-share-copy") || location.href, function () {
          var old = shareBtn.textContent;
          shareBtn.textContent = L.shareCopied || "Copied";
          shareBtn.classList.add("is-copied");
          setTimeout(function () { shareBtn.textContent = old; shareBtn.classList.remove("is-copied"); }, 1600);
        });
        return;
      }

      // 试用点击统计
      var tryLink = target.closest(".card .btn-primary, .aside-actions .btn-primary");
      if (tryLink && navigator.sendBeacon) {
        var holder = tryLink.closest("[data-id]") || document.querySelector(".detail-main[data-id]");
        var tid = holder ? holder.getAttribute("data-id") : "";
        if (tid) {
          var tfd = new FormData();
          tfd.append("tool_id", tid);
          try { navigator.sendBeacon("/api/try.php", tfd); } catch (e) {}
        }
      }
    });

    // 刷新已点赞工具的真实计数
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

  function trackDetailView() {
    var detail = document.querySelector(".detail-main[data-id]");
    if (!detail || !navigator.sendBeacon) return;
    var id = detail.getAttribute("data-id");
    var key = "gh-tools:viewed:" + id;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch (e) { return; }
    var fd = new FormData();
    fd.append("tool_id", id);
    try { navigator.sendBeacon("/api/view.php", fd); } catch (e) {}
  }

  /* ---------- Newsletter 表单 ---------- */
  function bindNewsletterForms() {
    var forms = document.querySelectorAll("[data-news-form]");
    Array.prototype.forEach.call(forms, function (form) {
      var msg = form.querySelector("[data-news-msg]");
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        fetch(form.action, { method: "POST", body: new FormData(form), credentials: "same-origin" })
          .then(function (r) {
            return r.json().then(function (d) {
              return { ok: r.ok && d && d.ok, already: !!(d && d.already), err: d && d.error };
            });
          })
          .then(function (res) {
            if (!msg) return;
            msg.hidden = false;
            if (res.ok) {
              msg.textContent = res.already ? (L.newsAlready || "") : (L.newsOk || "");
              msg.className = "news-msg ok";
              var inp = form.querySelector("input[type=email]");
              if (inp) inp.value = "";
            } else {
              msg.textContent = res.err || L.newsErr || "";
              msg.className = "news-msg err";
            }
          })
          .catch(function () {
            if (!msg) return;
            msg.hidden = false;
            msg.textContent = L.newsErr || "";
            msg.className = "news-msg err";
          });
      });
    });
  }

  /* ---------- 侧边栏 ---------- */
  function bindSidebar() {
    var toggle = document.getElementById("menu-toggle");
    var close = document.getElementById("sidebar-close");
    var backdrop = document.getElementById("sidebar-backdrop");
    if (!toggle || !document.body || !document.body.classList) return;

    var isMobile = function () {
      return !!(window.matchMedia && window.matchMedia("(max-width: 900px)").matches);
    };
    try {
      if (localStorage.getItem(SIDEBAR_KEY) === "closed") document.body.classList.add("sidebar-collapsed");
    } catch (e) {}

    toggle.addEventListener("click", function () {
      if (isMobile()) {
        document.body.classList.toggle("sidebar-open");
      } else {
        var closed = document.body.classList.toggle("sidebar-collapsed");
        try { localStorage.setItem(SIDEBAR_KEY, closed ? "closed" : "open"); } catch (e) {}
      }
    });
    var shut = function () { document.body.classList.remove("sidebar-open"); };
    if (close) close.addEventListener("click", shut);
    if (backdrop) backdrop.addEventListener("click", shut);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") document.body.classList.remove("sidebar-open");
    });
  }

  /* ---------- 在线工具分类 Tab ---------- */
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

  /* ---------- 首页逻辑：即时搜索 + Tab 切换 + 加载更多 ---------- */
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
    var favToggle = document.getElementById("fav-toggle");
    var homeGrid = document.getElementById("grid");
    var loadMoreBtn = document.getElementById("home-load-more");
    var tabsHost = document.getElementById("home-tabs");

    var state = { query: "", onlyFav: false, searchPage: 1, tab: "latest", shown: PAGE_SIZE };

    function renderSearch() {
      var active = !!(state.query || state.onlyFav);
      if (searchStage) searchStage.hidden = !active;
      if (showcase) showcase.hidden = active;
      if (!active) return;

      loadIndex().then(function (all) {
        var matched = all.filter(function (it) {
          if (state.onlyFav && !favs.has(it.id)) return false;
          if (state.query && it._q.indexOf(state.query) === -1) return false;
          return true;
        });
        matched = sortItems(matched, state.query ? "stars" : "latest");
        var totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        if (state.searchPage > totalPages) state.searchPage = totalPages;
        var slice = matched.slice((state.searchPage - 1) * PAGE_SIZE, state.searchPage * PAGE_SIZE);

        if (searchCount) searchCount.textContent = "(" + matched.length + ")";
        if (searchGrid) searchGrid.innerHTML = slice.map(renderCardHtml).join("");
        if (emptyEl) emptyEl.hidden = matched.length > 0;
        if (emptyText && !matched.length) emptyText.textContent = state.onlyFav ? (L.emptyFav || "") : (L.emptyMatch || "");
        renderPager(searchPager, state.searchPage, totalPages, function (p) {
          state.searchPage = p;
          renderSearch();
        });
      });
    }

    function renderHomeTab() {
      loadIndex().then(function (all) {
        var pool = all;
        if (state.tab === "online") pool = all.filter(function (it) { return (it.u || []).indexOf("online") !== -1; });
        else if (state.tab === "community") pool = all.filter(function (it) { return !!it.ap; });
        pool = sortItems(pool, state.tab === "stars" ? "stars" : "latest");
        var slice = pool.slice(0, state.shown);
        if (homeGrid) homeGrid.innerHTML = slice.map(renderCardHtml).join("");
        if (loadMoreBtn) loadMoreBtn.hidden = state.shown >= pool.length;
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
        if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
        if (e.key === "Escape" && document.activeElement === input) {
          input.value = ""; state.query = ""; if (clearBtn) clearBtn.hidden = true; input.blur(); renderSearch();
        }
      });
    }

    function clearAllSearch() {
      state.query = ""; state.onlyFav = false; state.searchPage = 1;
      if (input) input.value = "";
      if (clearBtn) clearBtn.hidden = true;
      if (favToggle) favToggle.classList.remove("active");
      renderSearch();
    }
    if (clearBtn) clearBtn.addEventListener("click", clearAllSearch);
    if (exitSearch) exitSearch.addEventListener("click", clearAllSearch);
    if (resetBtn) resetBtn.addEventListener("click", clearAllSearch);
    if (favToggle) {
      favToggle.addEventListener("click", function () {
        state.onlyFav = !state.onlyFav;
        state.searchPage = 1;
        favToggle.classList.toggle("active", state.onlyFav);
        renderSearch();
      });
    }

    if (tabsHost) {
      Array.prototype.forEach.call(tabsHost.querySelectorAll("[data-tab]"), function (btn) {
        btn.addEventListener("click", function () {
          state.tab = btn.getAttribute("data-tab") || "latest";
          state.shown = PAGE_SIZE;
          Array.prototype.forEach.call(tabsHost.querySelectorAll("[data-tab]"), function (b) {
            b.classList.toggle("active", b === btn);
          });
          renderHomeTab();
        });
      });
    }
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", function () {
        state.shown += PAGE_SIZE;
        renderHomeTab();
      });
    }
    onFavChangeCallbacks.push(function () { if (state.onlyFav) renderSearch(); });
  }

  /* ---------- 完整筛选工具库 /explore/ ---------- */
  function initExplorePage() {
    var root = document.querySelector('[data-page="explore"]');
    if (!root) return;

    var params = new URLSearchParams(window.location ? window.location.search : "");
    var state = {
      query: (params.get("q") || "").trim().toLowerCase(),
      scene: params.get("scene") || "all",
      source: params.get("source") || "all",
      usage: params.get("usage") || "all",
      category: params.get("cat") || "all",
      form: params.get("form") || "all",
      price: params.get("price") || "all",
      sort: params.get("sort") || "latest",
      page: Math.max(1, Number(params.get("page")) || 1),
      onlyFav: false
    };

    var input = document.getElementById("search");
    var clearBtn = document.getElementById("clear-search");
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
    if (sortSel) sortSel.value = state.sort;
    if (sourceSel) sourceSel.value = state.source;
    if (formSel) formSel.value = state.form;
    if (priceSel) priceSel.value = state.price;

    var allItems = [];

    function syncUrl() {
      if (!window.history || !window.history.replaceState) return;
      var p = new URLSearchParams();
      if (state.query) p.set("q", state.query);
      if (state.scene !== "all") p.set("scene", state.scene);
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
        uPool.forEach(function (c) {
          (c.u || []).forEach(function (u) { uCounts[u] = (uCounts[u] || 0) + 1; });
        });
        var order = ["all"].concat(USAGE_ORDER.filter(function (u) { return uCounts[u]; }));
        usageHost.innerHTML = order.map(function (key) {
          var label = key === "all" ? (L.allUsage || "All") : ((L.usages || {})[key] || key);
          return '<button class="chip chip-lg' + (state.usage === key ? " active" : "") + '" type="button" data-usage="' + key + '">' +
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
        state = { query: "", scene: "all", source: "all", usage: "all", category: "all", form: "all", price: "all", sort: "latest", page: 1, onlyFav: false };
        if (input) input.value = "";
        if (clearBtn) clearBtn.hidden = true;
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
      renderPager(pager, page, totalPages, function (p) { page = p; render(); });
    }

    if (sortSel) {
      sortSel.addEventListener("change", function () { sortMode = this.value; page = 1; render(); });
    }
    loadIndex().then(function (arr) {
      catItems = arr.filter(function (it) { return it.c === catKey; });
      if (catItems.length > PAGE_SIZE) {
        renderPager(pager, 1, Math.ceil(catItems.length / PAGE_SIZE), function (p) { page = p; render(); });
      }
    });
  }

  /* ---------- 运行时定价覆盖 ---------- */
  function refreshPricing() {
    if (!document.querySelector("[data-price-key]") && !document.getElementById("submit-form")) return;
    fetch("/pricing.json", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (p) {
        var map = {};
        (p.items || []).forEach(function (it) { map[it.key] = it.price; });
        window.__PRICING_MAP__ = map;
        window.__PRICING__ = { fast: map.fast_review, featured: map.spotlight };
        document.querySelectorAll("[data-price-key]").forEach(function (el) {
          var k = el.getAttribute("data-price-key");
          if (map[k] != null) el.textContent = "$" + map[k];
        });
      }).catch(function () {});
  }

  initTheme();
  bindGlobalDelegation();
  bindNewsletterForms();
  bindSidebar();
  bindOnlineTabs();
  trackDetailView();
  refreshPricing();
  syncFavUI();
  initHomePage();
  initExplorePage();
  initCategoryPage();
})();