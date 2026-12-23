/* 站内在线工具 —— 零依赖纯前端实现。所有数据只在浏览器内存里处理，不上传。 */
(function () {
  "use strict";

  var LANG = window.__LANG__ || "zh";
  var T = {
    zh: { copied: "已复制", err: "出错", ok: "没问题", valid: "JSON 校验通过",
          empty: "请先输入内容", badB64: "不是合法的 Base64", badJson: "JSON 解析失败",
          original: "原图", download: "下载", line: "第 {n} 行", chars: "字符" },
    en: { copied: "Copied", err: "Error", ok: "OK", valid: "Valid JSON",
          empty: "Please enter something first", badB64: "Not valid Base64", badJson: "JSON parse failed",
          original: "Original", download: "Download", line: "line {n}", chars: "chars" }
  }[LANG];

  var host = document.querySelector("[data-app]");
  if (!host) return;
  var kind = host.getAttribute("data-app");

  function el(id) { return document.getElementById(id); }
  function val(id) { var e = el(id); return e ? e.value : ""; }
  function setVal(id, v) { var e = el(id); if (e) e.value = v; }
  function qsa(sel, root) { return Array.prototype.slice.call((root || host).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function msg(id, text, type) {
    var e = el(id);
    if (!e) return;
    e.textContent = text || "";
    e.className = "app-msg" + (type ? " " + type : "");
  }
  function copyText(text, btn) {
    var done = function () {
      var old = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", old);
      btn.textContent = T.copied;
      btn.classList.add("done");
      setTimeout(function () { btn.textContent = old; btn.classList.remove("done"); }, 1500);
    };
    var fb = function () {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done)["catch"](fb);
    } else { fb(); }
  }
  function bindCopy(scope) {
    qsa("[data-copy]", scope).forEach(function (btn) {
      if (btn.getAttribute("data-bound")) return;
      btn.setAttribute("data-bound", "1");
      btn.addEventListener("click", function () {
        var target = el(btn.getAttribute("data-copy"));
        var text = target ? (target.getAttribute("data-raw") || target.value || target.textContent || "") : "";
        if (text) copyText(text, btn);
      });
    });
  }
  function bindActions(scope, map) {
    qsa("[data-act]", scope).forEach(function (btn) {
      var act = btn.getAttribute("data-act");
      if (map[act]) btn.addEventListener("click", function () { map[act](btn); });
    });
  }
  function row2(k, v) {
    return '<div class="app-item"><span class="app-k">' + esc(k) + '</span><code class="app-v">' + esc(v) + "</code></div>";
  }

  /* ---------- 1. JSON ---------- */
  function jsonFormat() {
    var src = el("jf-in"), out = el("jf-out");
    function run(mode) {
      var text = src.value.trim();
      out.value = "";
      if (!text) { msg("jf-msg", ""); return; }
      try {
        var obj = JSON.parse(text);
        if (mode === "validate") { msg("jf-msg", T.valid, "ok"); return; }
        if (mode === "minify") { out.value = JSON.stringify(obj); }
        else {
          // 缩进值无效时回退到 2 空格，而不是静默输出压缩结果
          var ind = el("jf-indent").value;
          var gap = ind === "tab" ? "\t" : (Number(ind) > 0 ? Number(ind) : 2);
          out.value = JSON.stringify(obj, null, gap);
        }
        msg("jf-msg", T.ok + " · " + out.value.length + " " + T.chars, "ok");
      } catch (e) {
        var m = /position (\d+)/.exec(e.message);
        var where = "";
        if (m) {
          var pos = Number(m[1]);
          var before = text.slice(0, pos);
          var ln = before.split("\n").length;
          var col = pos - before.lastIndexOf("\n");
          where = " → " + T.line.replace("{n}", String(ln)) + (LANG === "zh" ? "，第 " + col + " 列" : ", col " + col);
        }
        msg("jf-msg", T.badJson + ": " + e.message + where, "err");
      }
    }
    bindActions(host, {
      format: function () { run("format"); },
      minify: function () { run("minify"); },
      validate: function () { run("validate"); },
      clear: function () { src.value = ""; out.value = ""; msg("jf-msg", ""); }
    });
  }

  /* ---------- 2. Base64 ---------- */
  function b64Encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "", CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  }
  function b64Decode(b64) {
    var bin = atob(String(b64).replace(/\s+/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function base64App() {
    var src = el("b64-in"), out = el("b64-out");
    function run(dir) {
      var text = src.value;
      if (!text.trim()) { setVal("b64-out", ""); msg("b64-msg", ""); return; }
      try {
        out.value = dir === "encode" ? b64Encode(text) : b64Decode(text);
        msg("b64-msg", T.ok, "ok");
      } catch (e) { out.value = ""; msg("b64-msg", T.badB64, "err"); }
    }
    bindActions(host, {
      encode: function () { run("encode"); },
      decode: function () { run("decode"); },
      swap: function () { var a = src.value; src.value = out.value; out.value = a; }
    });
  }

  /* ---------- 3. 哈希 ---------- */
  function hexOf(buf) {
    var b = new Uint8Array(buf), s = "";
    for (var i = 0; i < b.length; i++) s += ("0" + b[i].toString(16)).slice(-2);
    return s;
  }
  function hashApp() {
    var src = el("hs-in"), out = el("hs-out");
    var boxes = qsa("[data-alg]"), timer = null;
    function run() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var text = src.value;
        if (!text) { out.innerHTML = ""; return; }
        var algs = boxes.filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-alg"); });
        if (!algs.length) { out.innerHTML = ""; return; }
        var buf = new TextEncoder().encode(text);
        Promise.all(algs.map(function (a) {
          return crypto.subtle.digest(a, buf).then(function (d) { return row2(a, hexOf(d)); });
        })).then(function (rows) { out.innerHTML = rows.join(""); });
      }, 150);
    }
    src.addEventListener("input", run);
    boxes.forEach(function (c) { c.addEventListener("change", run); });
  }

  /* ---------- 4. 时间戳 ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDate(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
           pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function timestampApp() {
    var nowEl = el("ts-now"), src = el("ts-in"), out = el("ts-out");
    function tick() { var ms = Date.now(); nowEl.textContent = Math.floor(ms / 1000) + " (s) · " + ms + " (ms)"; }
    tick(); setInterval(tick, 1000);
    function toDate() {
      var v = src.value.trim();
      if (!v) { out.value = ""; return; }
      var n = Number(v);
      if (isNaN(n)) { out.value = T.err; return; }
      var ms = v.length <= 10 ? n * 1000 : n;
      var d = new Date(ms);
      out.value = (LANG === "zh" ? "本地时间" : "Local") + ": " + fmtDate(d) + "\n" +
                  "UTC: " + d.toISOString() + "\n" +
                  (LANG === "zh" ? "秒" : "Seconds") + ": " + Math.floor(ms / 1000) + "\n" +
                  (LANG === "zh" ? "毫秒" : "Millis") + ": " + ms;
    }
    function toTs() {
      var v = src.value.trim();
      if (!v) { out.value = ""; return; }
      var d = new Date(v.replace(" ", "T"));
      if (isNaN(d.getTime())) { out.value = T.err; return; }
      out.value = (LANG === "zh" ? "秒" : "Seconds") + ": " + Math.floor(d.getTime() / 1000) + "\n" +
                  (LANG === "zh" ? "毫秒" : "Millis") + ": " + d.getTime();
    }
    bindActions(host, {
      toDate: toDate, toTs: toTs,
      useNow: function () { src.value = String(Math.floor(Date.now() / 1000)); toDate(); }
    });
  }

  /* ---------- 5. 图片压缩 ---------- */
  function human(n) {
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(2) + " MB";
  }
  function imageCompressApp() {
    var fileEl = el("ic-file"), out = el("ic-out"), qEl = el("ic-q"), wEl = el("ic-w"), qv = el("ic-qv");
    qEl.addEventListener("input", function () { qv.textContent = Number(qEl.value).toFixed(2); });
    fileEl.addEventListener("change", function () {
      out.innerHTML = "";
      Array.prototype.slice.call(fileEl.files || []).forEach(process);
    });
    function process(file) {
      var item = document.createElement("div");
      item.className = "app-item img-item";
      item.innerHTML = '<span class="app-k">' + esc(file.name) + '</span><span class="app-v">' +
        esc(T.original) + " " + human(file.size) + " · " + (LANG === "zh" ? "处理中…" : "working…") + "</span>";
      out.appendChild(item);
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var maxW = Number(wEl.value) || 0;
        var scale = (maxW && img.width > maxW) ? maxW / img.width : 1;
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        var type = /png/i.test(file.type) ? "image/jpeg" : (file.type || "image/jpeg");
        cv.toBlob(function (blob) {
          if (!blob) { item.querySelector(".app-v").textContent = T.err; return; }
          var saved = Math.max(0, Math.round((1 - blob.size / file.size) * 100));
          var dl = URL.createObjectURL(blob);
          var ext = type === "image/jpeg" ? ".jpg" : (type === "image/webp" ? ".webp" : ".png");
          item.className = "app-item img-item done";
          item.innerHTML =
            '<span class="app-k">' + esc(file.name) + "</span>" +
            '<span class="app-v">' + human(file.size) + " → <strong>" + human(blob.size) + "</strong>" +
            (saved > 0 ? "  （-" + saved + "%）" : "") + " · " + cv.width + "×" + cv.height + "</span>" +
            '<img class="img-preview" src="' + dl + '" alt="">' +
            '<a class="app-btn" href="' + dl + '" download="' + esc(file.name.replace(/\.[^.]+$/, "")) + ext + '">' + esc(T.download) + "</a>";
        }, type, Number(qEl.value));
      };
      img.onerror = function () { item.querySelector(".app-v").textContent = T.err; };
      img.src = url;
    }
  }

  /* ---------- 6. 颜色 ---------- */
  function hexToRgb(hex) {
    var h = String(hex).trim().replace(/^#/, "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    var to = function (x) { return ("0" + Math.round(x * 255).toString(16)).slice(-2); };
    return "#" + to(f(0)) + to(f(8)) + to(f(4));
  }
  function colorApp() {
    var pick = el("cl-pick"), input = el("cl-in"), out = el("cl-out"), scale = el("cl-scale");
    function render(hex) {
      var rgb = hexToRgb(hex);
      if (!rgb) { out.innerHTML = '<div class="app-item"><code class="app-v">' + esc(T.err) + "</code></div>"; return; }
      var hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
      out.innerHTML = row2("HEX", hex.toLowerCase()) +
        row2("RGB", "rgb(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ")") +
        row2("HSL", "hsl(" + hsl.h + ", " + hsl.s + "%, " + hsl.l + "%)");
      scale.innerHTML = [5, 15, 25, 40, 50, 60, 75, 85, 95].map(function (l) {
        var c = hslToHex(hsl.h, hsl.s, l);
        return '<div class="swatch" style="background:' + c + '" title="' + c + '"></div>';
      }).join("");
    }
    input.addEventListener("input", function () {
      var v = input.value.trim();
      var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v);
      if (m) {
        v = "#" + [m[1], m[2], m[3]].map(function (x) { return ("0" + Number(x).toString(16)).slice(-2); }).join("");
        input.value = v;
      }
      if (!/^#/.test(v)) v = "#" + v;
      if (hexToRgb(v)) { pick.value = v; render(v); }
    });
    pick.addEventListener("input", function () { input.value = pick.value; render(pick.value); });
    render(pick.value);
  }

  /* ---------- 7. 命名风格 ---------- */
  function splitWords(s) {
    return String(s)
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .replace(/[_\-.]+/g, " ")
      .replace(/\s+/g, " ")
      .trim().split(" ").filter(Boolean)
      .map(function (w) { return w.toLowerCase(); });
  }
  function caseApp() {
    var src = el("cc-in"), out = el("cc-out");
    function run() {
      var w = splitWords(src.value);
      if (!w.length) { out.innerHTML = ""; return; }
      var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
      out.innerHTML = [
        ["camelCase", w[0] + w.slice(1).map(cap).join("")],
        ["PascalCase", w.map(cap).join("")],
        ["snake_case", w.join("_")],
        ["kebab-case", w.join("-")],
        ["CONSTANT_CASE", w.join("_").toUpperCase()],
        ["Title Case", w.map(cap).join(" ")]
      ].map(function (s) { return row2(s[0], s[1]); }).join("");
    }
    src.addEventListener("input", run);
  }

  /* ---------- 8. 密码 ---------- */
  function passwordApp() {
    var out = el("pw-out"), lenEl = el("pw-len"), lenV = el("pw-lenv"), countEl = el("pw-count");
    lenEl.addEventListener("input", function () { lenV.textContent = lenEl.value; });
    var POOLS = { up: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", low: "abcdefghijklmnopqrstuvwxyz",
                  num: "0123456789", sym: "!@#$%^&*()-_=+[]{};:,.?" };
    var AMB = "0O1lI|'\"";
    function rand(max) {
      var limit = Math.floor(4294967296 / max) * max;
      var a = new Uint32Array(1);
      do { crypto.getRandomValues(a); } while (a[0] >= limit);
      return a[0] % max;
    }
    function run() {
      var pool = "";
      Object.keys(POOLS).forEach(function (k) {
        var box = el("pw-" + k);
        if (box && box.checked) pool += POOLS[k];
      });
      if (el("pw-amb").checked) {
        pool = pool.split("").filter(function (c) { return AMB.indexOf(c) === -1; }).join("");
      }
      if (!pool) { out.innerHTML = '<div class="app-item"><code class="app-v">' + esc(T.empty) + "</code></div>"; return; }
      var len = Number(lenEl.value), count = Number(countEl.value) || 5;
      var lines = [];
      for (var i = 0; i < count; i++) {
        var p = "";
        for (var j = 0; j < len; j++) p += pool.charAt(rand(pool.length));
        lines.push(p);
      }
      out.setAttribute("data-raw", lines.join("\n"));
      out.innerHTML = lines.map(function (p) { return '<div class="app-item"><code class="app-v">' + esc(p) + "</code></div>"; }).join("");
    }
    bindActions(host, { gen: run });
    run();
  }

  /* ---------- 9. URL ---------- */
  function urlApp() {
    var src = el("ue-in"), out = el("ue-out");
    function mode() {
      var r = qsa('input[name="ue-mode"]').filter(function (x) { return x.checked; })[0];
      return r ? r.value : "component";
    }
    function run(dir) {
      var text = src.value;
      if (!text) { out.value = ""; return; }
      try {
        if (dir === "encode") out.value = mode() === "full" ? encodeURI(text) : encodeURIComponent(text);
        else out.value = mode() === "full" ? decodeURI(text) : decodeURIComponent(text);
      } catch (e) { out.value = T.err + ": " + e.message; }
    }
    bindActions(host, { encode: function () { run("encode"); }, decode: function () { run("decode"); } });
  }

  /* ---------- 10. 文本对比 ---------- */
  function diffApp() {
    function lcs(a, b) {
      var n = a.length, m = b.length, dp = [], i, j;
      for (i = 0; i <= n; i++) { var r = new Array(m + 1); for (j = 0; j <= m; j++) r[j] = 0; dp.push(r); }
      for (i = n - 1; i >= 0; i--) {
        for (j = m - 1; j >= 0; j--) {
          dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
      var out = [], x = 0, y = 0;
      while (x < n && y < m) {
        if (a[x] === b[y]) { out.push([" ", a[x]]); x++; y++; }
        else if (dp[x + 1][y] >= dp[x][y + 1]) { out.push(["-", a[x]]); x++; }
        else { out.push(["+", b[y]]); y++; }
      }
      while (x < n) out.push(["-", a[x++]]);
      while (y < m) out.push(["+", b[y++]]);
      return out;
    }
    function run() {
      var a = val("df-a").split("\n"), b = val("df-b").split("\n");
      var box = el("df-out");
      if (a.length > 2000 || b.length > 2000) { box.innerHTML = '<div class="diff-line">' + esc(T.err) + "</div>"; return; }
      var add = 0, del = 0, rows = [];
      lcs(a, b).forEach(function (p) {
        if (p[0] === "+") add++;
        if (p[0] === "-") del++;
        rows.push('<div class="diff-line ' + (p[0] === "+" ? "add" : p[0] === "-" ? "del" : "same") + '">' +
          '<span class="diff-sign">' + (p[0] === " " ? "&nbsp;" : p[0]) + "</span>" + esc(p[1]) + "</div>");
      });
      box.innerHTML = '<div class="diff-stat">+' + add + " / -" + del + "</div>" + rows.join("");
    }
    bindActions(host, {
      diff: run,
      clear: function () { setVal("df-a", ""); setVal("df-b", ""); el("df-out").innerHTML = ""; }
    });
  }

  /* ---------- 11. Markdown ---------- */
  var MD_PREFIX = String.fromCharCode(92) + "u";
  function mdInline(t) {
    return t
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/~~([^~]+)~~/g, "<del>$1</del>")
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function splitRow(l) {
    return l.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map(function (c) { return c.trim(); });
  }
  function mdRender(src) {
    var s = String(src).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var lines = s.split("\n"), html = [], i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*```/.test(line)) {
        var code = []; i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++;
        html.push("<pre><code>" + code.join("\n") + "</code></pre>");
        continue;
      }
      var h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) { html.push("<h" + h[1].length + ">" + mdInline(h[2]) + "</h" + h[1].length + ">"); i++; continue; }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html.push("<hr>"); i++; continue; }
      if (/^>\s?/.test(line)) {
        var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, "")); i++; }
        html.push("<blockquote>" + mdInline(q.join(" ")) + "</blockquote>");
        continue;
      }
      if (line.indexOf("|") !== -1 && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
        var head = splitRow(line); i += 2;
        var rows = [];
        while (i < lines.length && lines[i].indexOf("|") !== -1 && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        html.push("<table><thead><tr>" + head.map(function (c) { return "<th>" + mdInline(c) + "</th>"; }).join("") +
          "</tr></thead><tbody>" + rows.map(function (r) {
            return "<tr>" + r.map(function (c) { return "<td>" + mdInline(c) + "</td>"; }).join("") + "</tr>";
          }).join("") + "</tbody></table>");
        continue;
      }
      var li = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(line);
      if (li) {
        var ordered = /\d/.test(li[1]), items = [];
        while (i < lines.length) {
          var m = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
          if (!m) break;
          var task = /^\[([ xX])\]\s+(.*)$/.exec(m[2]);
          if (task) {
            items.push('<li class="task"><input type="checkbox" disabled' + (task[1].toLowerCase() === "x" ? " checked" : "") + ">" + mdInline(task[2]) + "</li>");
          } else items.push("<li>" + mdInline(m[2]) + "</li>");
          i++;
        }
        html.push((ordered ? "<ol>" : "<ul>") + items.join("") + (ordered ? "</ol>" : "</ul>"));
        continue;
      }
      if (/^\s*$/.test(line)) { i++; continue; }
      var para = [];
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,6}\s|>|\s*```|\s*([-*+]|\d+[.)])\s)/.test(lines[i])) { para.push(lines[i]); i++; }
      html.push("<p>" + mdInline(para.join(" ")) + "</p>");
    }
    return html.join("\n");
  }
  function markdownApp() {
    var src = el("md-in"), out = el("md-out");
    var timer = null;
    function run() {
      clearTimeout(timer);
      timer = setTimeout(function () { out.innerHTML = mdRender(src.value); }, 120);
    }
    src.addEventListener("input", run);
  }

  /* ---------- 12. 正则 ---------- */
  function regexApp() {
    var pat = el("re-pat"), fl = el("re-flags"), src = el("re-in");
    function run() {
      var text = src.value, p = pat.value;
      if (!p) { msg("re-msg", ""); el("re-out").innerHTML = ""; el("re-hl").innerHTML = esc(text); return; }
      var re;
      try { re = new RegExp(p, fl.value); }
      catch (e) { msg("re-msg", e.message, "err"); el("re-out").innerHTML = ""; el("re-hl").innerHTML = esc(text); return; }
      var matches = [], m, guard = 0, global = fl.value.indexOf("g") !== -1;
      if (global) {
        re.lastIndex = 0;
        while ((m = re.exec(text)) !== null && guard++ < 5000) {
          matches.push({ index: m.index, full: m[0], groups: Array.prototype.slice.call(m, 1) });
          if (m.index === re.lastIndex) re.lastIndex++;
        }
      } else {
        m = re.exec(text);
        if (m) matches.push({ index: m.index, full: m[0], groups: Array.prototype.slice.call(m, 1) });
      }
      msg("re-msg", matches.length + (LANG === "zh" ? " 个匹配" : " match(es)"), matches.length ? "ok" : "err");
      var hl = "", last = 0;
      matches.forEach(function (mm) {
        hl += esc(text.slice(last, mm.index)) + "<mark>" + esc(mm.full) + "</mark>";
        last = mm.index + mm.full.length;
      });
      hl += esc(text.slice(last));
      el("re-hl").innerHTML = hl || '<span class="app-hint">' + (LANG === "zh" ? "（无内容）" : "(nothing)") + "</span>";
      el("re-out").innerHTML = matches.slice(0, 40).map(function (mm, i) {
        var g = mm.groups.map(function (v, j) { return "$" + (j + 1) + "=" + (v === undefined ? "—" : v); }).join("  ");
        return row2("#" + (i + 1) + " @" + mm.index, mm.full + (g ? "    " + g : ""));
      }).join("");
    }
    ["re-pat", "re-flags", "re-in"].forEach(function (id) { el(id).addEventListener("input", run); });
    run();
  }

  /* ---------- 13. 字数统计 ---------- */
  function countCJK(t) {
    var n = 0;
    for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); if (c >= 0x4e00 && c <= 0x9fff) n++; }
    return n;
  }
  function wordCountApp() {
    var src = el("wc-in"), out = el("wc-out");
    function run() {
      var t = src.value;
      var cjk = countCJK(t);
      var words = (t.match(/[A-Za-z][A-Za-z'-]*/g) || []).length;
      var lines = t ? t.split("\n").length : 0;
      var paras = t.trim() ? t.split(/\n\s*\n/).filter(function (x) { return x.trim(); }).length : 0;
      var mins = cjk / 400 + words / 220;
      var readTxt = mins < 1 ? (LANG === "zh" ? "不到 1 分钟" : "under 1 min")
        : (LANG === "zh" ? Math.ceil(mins) + " 分钟" : Math.ceil(mins) + " min");
      var zh = LANG === "zh";
      out.innerHTML =
        row2(zh ? "总字符" : "Characters", t.length) +
        row2(zh ? "不含空格" : "No spaces", t.replace(/\s/g, "").length) +
        row2(zh ? "中文字符" : "CJK chars", cjk) +
        row2(zh ? "英文单词" : "Words", words) +
        row2(zh ? "行数" : "Lines", lines) +
        row2(zh ? "段落" : "Paragraphs", paras) +
        row2(zh ? "预计阅读" : "Read time", readTxt);
    }
    src.addEventListener("input", run);
  }

  /* ---------- 14. 文本批处理 ---------- */
  function randInt(max) {
    var limit = Math.floor(4294967296 / max) * max, a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= limit);
    return a[0] % max;
  }
  function textToolsApp() {
    var src = el("tt-in"), out = el("tt-out");
    function cur() { return (out.value || src.value).split("\n"); }
    function put(a) { out.value = a.join("\n"); }
    bindActions(host, {
      dedupe: function () { var seen = {}; put(cur().filter(function (l) { var k = l.trim(); if (seen[k]) return false; seen[k] = 1; return true; })); },
      sort: function () { put(cur().slice().sort(function (a, b) { return a.localeCompare(b, "zh"); })); },
      sortDesc: function () { put(cur().slice().sort(function (a, b) { return b.localeCompare(a, "zh"); })); },
      trim: function () { put(cur().map(function (l) { return l.trim(); })); },
      dropEmpty: function () { put(cur().filter(function (l) { return l.trim(); })); },
      shuffle: function () {
        var a = cur().slice();
        for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1); var tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
        put(a);
      }
    });
  }

  /* ---------- 15. JWT ---------- */
  function b64urlDecode(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function rowPre(k, v) {
    return '<div class="app-item pre"><span class="app-k">' + esc(k) + "</span><pre class=\"app-pre\">" + esc(v) + "</pre></div>";
  }
  function jwtApp() {
    var src = el("jwt-in"), out = el("jwt-out");
    function run() {
      var t = src.value.trim();
      out.innerHTML = ""; msg("jwt-msg", "");
      if (!t) return;
      var parts = t.split(".");
      if (parts.length < 2) { msg("jwt-msg", LANG === "zh" ? "不是有效的 JWT（至少要有两段）" : "Not a valid JWT", "err"); return; }
      try {
        var head = JSON.parse(b64urlDecode(parts[0]));
        var body = JSON.parse(b64urlDecode(parts[1]));
        out.innerHTML = rowPre("Header", JSON.stringify(head, null, 2)) + rowPre("Payload", JSON.stringify(body, null, 2));
        if (body.exp) {
          var left = body.exp * 1000 - Date.now();
          msg("jwt-msg", left > 0
            ? (LANG === "zh" ? "有效，还有 " + Math.round(left / 60000) + " 分钟过期" : "Valid, " + Math.round(left / 60000) + " min left")
            : (LANG === "zh" ? "已于 " + new Date(body.exp * 1000).toLocaleString() + " 过期" : "Expired at " + new Date(body.exp * 1000).toISOString()),
            left > 0 ? "ok" : "err");
        } else {
          msg("jwt-msg", LANG === "zh" ? "解析成功（这个 token 没有 exp 字段）" : "Decoded (no exp claim)", "ok");
        }
      } catch (e) { msg("jwt-msg", T.err + ": " + e.message, "err"); }
    }
    src.addEventListener("input", run);
  }

  /* ---------- 16. 进制转换 ---------- */
  function numberBaseApp() {
    var src = el("nb-in"), from = el("nb-from"), out = el("nb-out");
    function run() {
      var raw = src.value.trim().replace(/^0[bxo]/i, "");
      if (!raw) { out.innerHTML = ""; return; }
      var n = parseInt(raw, Number(from.value));
      if (isNaN(n)) { out.innerHTML = row2("—", T.err); return; }
      var zh = LANG === "zh";
      out.innerHTML =
        row2("HEX", "0x" + n.toString(16).toUpperCase()) +
        row2("DEC", String(n)) +
        row2("OCT", "0o" + n.toString(8)) +
        row2("BIN", "0b" + n.toString(2)) +
        row2(zh ? "32 位有符号" : "int32", String(n | 0)) +
        row2(zh ? "32 位无符号" : "uint32", String(n >>> 0));
    }
    src.addEventListener("input", run);
    from.addEventListener("change", run);
    run();
  }

  /* ---------- 17. 转义 ---------- */
  function escapeApp() {
    var src = el("es-in"), out = el("es-out");
    var bs = String.fromCharCode(92);
    var uniRe = new RegExp(bs + bs + "u([0-9a-fA-F]{4})", "g");
    bindActions(host, {
      htmlEnc: function () {
        out.value = src.value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      },
      htmlDec: function () {
        out.value = src.value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
      },
      uniEnc: function () {
        var s = "";
        for (var i = 0; i < src.value.length; i++) {
          var c = src.value.charCodeAt(i);
          s += (c > 126 || c < 32) ? MD_PREFIX + ("000" + c.toString(16)).slice(-4) : src.value.charAt(i);
        }
        out.value = s;
      },
      uniDec: function () {
        out.value = src.value.replace(uniRe, function (_, hex) { return String.fromCharCode(parseInt(hex, 16)); });
      },
      jsonStr: function () {
        var j = JSON.stringify(src.value);
        out.value = j.slice(1, -1);
      }
    });
  }

  /* ---------- 18. CSV ↔ JSON ---------- */
  function parseCSV(text) {
    var clean = String(text).replace(new RegExp("^" + String.fromCharCode(0xFEFF)), "");
    var rows = [], row = [], field = "", inQ = false;
    for (var i = 0; i < clean.length; i++) {
      var ch = clean.charAt(i);
      if (inQ) {
        if (ch === '"') {
          if (clean.charAt(i + 1) === '"') { field += '"'; i++; } else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (ch !== "\r") field += ch;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || (r[0] || "").trim() !== ""; });
  }
  function csvCell(v) {
    var s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvJsonApp() {
    var src = el("cj-in"), out = el("cj-out");
    bindActions(host, {
      csv2json: function () {
        var rows = parseCSV(src.value);
        if (rows.length < 2) { msg("cj-msg", LANG === "zh" ? "至少需要表头 + 一行数据" : "Need a header and at least one row", "err"); out.value = ""; return; }
        var head = rows[0];
        var list = rows.slice(1).map(function (r) {
          var o = {};
          head.forEach(function (k, i) { o[k.trim()] = r[i] === undefined ? "" : r[i]; });
          return o;
        });
        out.value = JSON.stringify(list, null, 2);
        msg("cj-msg", list.length + (LANG === "zh" ? " 行 → JSON 数组" : " rows → JSON"), "ok");
      },
      json2csv: function () {
        var data;
        try { data = JSON.parse(src.value); } catch (e) { msg("cj-msg", e.message, "err"); out.value = ""; return; }
        if (!Array.isArray(data) || !data.length) { msg("cj-msg", LANG === "zh" ? "需要一个非空 JSON 数组" : "Need a non-empty JSON array", "err"); out.value = ""; return; }
        var keys = [];
        data.forEach(function (o) { Object.keys(o).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); }); });
        var lines = [keys.map(csvCell).join(",")];
        data.forEach(function (o) { lines.push(keys.map(function (k) { return csvCell(o[k]); }).join(",")); });
        out.value = lines.join("\n");
        msg("cj-msg", data.length + (LANG === "zh" ? " 条 → CSV" : " records → CSV"), "ok");
      }
    });
  }

  /* ---------- 19. 图片格式转换 ---------- */
  function imageConvertApp() {
    var fileEl = el("icv-file"), out = el("icv-out"), tEl = el("icv-type"), qEl = el("icv-q"), wEl = el("icv-w"), qv = el("icv-qv");
    qEl.addEventListener("input", function () { qv.textContent = Number(qEl.value).toFixed(2); });
    fileEl.addEventListener("change", function () {
      out.innerHTML = "";
      Array.prototype.slice.call(fileEl.files || []).forEach(process);
    });
    function process(file) {
      var item = document.createElement("div");
      item.className = "app-item img-item";
      item.innerHTML = '<span class="app-k">' + esc(file.name) + "</span><span class=\"app-v\">" +
        (LANG === "zh" ? "处理中…" : "working…") + "</span>";
      out.appendChild(item);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var maxW = Number(wEl.value) || 0;
        var scale = (maxW && img.width > maxW) ? maxW / img.width : 1;
        var cv = document.createElement("canvas");
        cv.width = Math.round(img.width * scale);
        cv.height = Math.round(img.height * scale);
        var ctx = cv.getContext("2d");
        if (tEl.value === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (blob) {
          if (!blob) { item.querySelector(".app-v").textContent = T.err; return; }
          var dl = URL.createObjectURL(blob);
          var ext = tEl.value === "image/webp" ? ".webp" : (tEl.value === "image/jpeg" ? ".jpg" : ".png");
          item.className = "app-item img-item done";
          item.innerHTML =
            '<span class="app-k">' + esc(file.name) + "</span>" +
            '<span class="app-v">' + human(file.size) + " → <strong>" + human(blob.size) + "</strong> · " +
            cv.width + "×" + cv.height + " · " + ext.slice(1).toUpperCase() + "</span>" +
            '<img class="img-preview" src="' + dl + '" alt="">' +
            '<a class="app-btn" href="' + dl + '" download="' + esc(file.name.replace(/\.[^.]+$/, "")) + ext + '">' + esc(T.download) + "</a>";
        }, tEl.value, Number(qEl.value));
      };
      img.onerror = function () { item.querySelector(".app-v").textContent = T.err; };
      img.src = url;
    }
  }

  /* ---------- 20. Cron ---------- */
  function parseCronField(expr, min, max) {
    var set = {};
    String(expr).split(",").forEach(function (part) {
      var step = 1, body = part;
      var slash = part.indexOf("/");
      if (slash !== -1) { body = part.slice(0, slash); step = Number(part.slice(slash + 1)) || 1; }
      var lo, hi;
      if (body === "*" || body === "") { lo = min; hi = max; }
      else if (body.indexOf("-") !== -1) { var seg = body.split("-"); lo = Number(seg[0]); hi = Number(seg[1]); }
      else { lo = hi = Number(body); }
      if (isNaN(lo) || isNaN(hi)) return;
      for (var v = lo; v <= hi; v += step) if (v >= min && v <= max) set[v] = 1;
    });
    return set;
  }
  function cronApp() {
    var src = el("cr-in"), out = el("cr-out");
    var NAMES = LANG === "zh"
      ? ["分钟", "小时", "日", "月", "星期"]
      : ["minute", "hour", "day", "month", "weekday"];
    var WD = LANG === "zh"
      ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    function describe(part, idx) {
      var f = String(part).trim();
      if (f === "*") return LANG === "zh" ? "每" + NAMES[idx] : "every " + NAMES[idx];
      if (f.indexOf("/") !== -1 && f.indexOf("*") === 0) return (LANG === "zh" ? "每 " : "every ") + f.split("/")[1] + " " + NAMES[idx];
      return f;
    }
    function run() {
      var raw = src.value.trim();
      out.innerHTML = ""; msg("cr-msg", "");
      var parts = raw.split(/\s+/);
      if (parts.length !== 5) { msg("cr-msg", LANG === "zh" ? "需要 5 段：分 时 日 月 周" : "Need 5 fields: min hour day month weekday", "err"); return; }
      var mins = parseCronField(parts[0], 0, 59), hrs = parseCronField(parts[1], 0, 23);
      var dom = parseCronField(parts[2], 1, 31), mon = parseCronField(parts[3], 1, 12);
      var wd = parseCronField(parts[4].replace(/7/g, "0"), 0, 6);
      if (!Object.keys(mins).length || !Object.keys(hrs).length) { msg("cr-msg", LANG === "zh" ? "表达式无法解析" : "Cannot parse", "err"); return; }
      var zh = LANG === "zh";
      out.innerHTML = parts.map(function (p, i) { return row2(NAMES[i], describe(p, i)); }).join("");
      // 接下来 5 次
      var next = [], d = new Date();
      d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
      for (var i = 0; i < 527040 && next.length < 5; i++) {
        var m = d.getMinutes(), h = d.getHours(), day = d.getDate(), mo = d.getMonth() + 1, w = d.getDay();
        if (mins[m] && hrs[h] && dom[day] && mon[mo] && wd[w]) next.push(new Date(d.getTime()));
        d.setMinutes(d.getMinutes() + 1);
      }
      if (next.length) {
        out.innerHTML += row2(zh ? "接下来 5 次" : "Next 5 runs",
          next.map(function (x) { return fmtDate(x) + " " + WD[x.getDay()]; }).join("\n"));
        msg("cr-msg", zh ? "解析成功" : "Parsed", "ok");
      } else {
        msg("cr-msg", zh ? "未来一年内没有匹配时间" : "No match within a year", "err");
      }
    }
    src.addEventListener("input", run);
    bindActions(host, { });
    qsa("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () { src.value = b.getAttribute("data-preset"); run(); });
    });
    run();
  }

/* 批次 A（开发类）在线工具 handlers —— 纯前端、零依赖、原创实现。
   id -> 函数名映射：
   qr-code-generator     -> qrCodeApp
   uuid-generator        -> uuidApp
   yaml-json-converter   -> yamlJsonApp
   xml-formatter         -> xmlApp
   sql-formatter         -> sqlApp
   subnet-calculator     -> subnetApp
   meta-tag-generator    -> metaTagApp
   robots-txt-generator  -> robotsApp
   css-gradient-generator-> gradientApp
   box-shadow-generator  -> boxShadowApp
   依赖闭包 helper：el, val, setVal, qsa, esc, msg, bindActions, row2, LANG, host */

/* ---------- QR 二维码（byte mode / ECC M / 版本 1-10，原创实现） ---------- */
function qrCodeApp() {
  // [总码字, 每块ECC码字, 块数, 数据码字, 余数位, 对齐图案中心]
  var TABLE = [
    null,
    [26, 10, 1, 16, 0, []],
    [44, 16, 1, 28, 7, [6, 18]],
    [70, 26, 1, 44, 7, [6, 22]],
    [100, 18, 2, 64, 7, [6, 26]],
    [134, 24, 2, 86, 7, [6, 30]],
    [172, 16, 4, 108, 7, [6, 34]],
    [196, 18, 4, 124, 0, [6, 22, 38]],
    [242, 22, 4, 154, 0, [6, 24, 42]],
    [292, 22, 5, 182, 0, [6, 26, 46]],
    [346, 26, 5, 216, 0, [6, 28, 50]]
  ];
  // GF(256) 表，原多项式 0x11d
  var EXP = [], LOG = [], i, x;
  for (i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
  function rsGenPoly(n) {
    var poly = [1], j, k;
    for (j = 0; j < n; j++) {
      var next = [];
      for (k = 0; k < poly.length + 1; k++) next[k] = 0;
      for (k = 0; k < poly.length; k++) {
        next[k] ^= gmul(poly[k], EXP[j]);       // 乘以 alpha^j
        next[k + 1] ^= poly[k];                  // 乘以 x
      }
      poly = next;
    }
    return poly; // 低次到高次，最高次系数为 1
  }
  function rsEcc(data, n) {
    var gen = rsGenPoly(n), res = [], j, k;
    for (j = 0; j < n; j++) res[j] = 0;
    for (j = 0; j < data.length; j++) {
      var factor = data[j] ^ res.shift();
      res.push(0);
      for (k = 0; k < n; k++) res[k] ^= gmul(gen[n - 1 - k], factor);
    }
    return res;
  }
  function buildCodewords(bytes, ver) {
    var t = TABLE[ver], dataCw = t[3], eccPer = t[1], blocks = t[2];
    var bits = [];
    function pushBits(v, len) { for (var j = len - 1; j >= 0; j--) bits.push((v >>> j) & 1); }
    pushBits(4, 4);                              // byte mode 0100
    pushBits(bytes.length, ver >= 10 ? 16 : 8);
    for (i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    var cap = dataCw * 8;
    var term = Math.min(4, cap - bits.length);
    for (i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var pads = [0xec, 0x11], pi = 0;
    while (bits.length < cap) { pushBits(pads[pi % 2], 8); pi++; }
    var data = [];
    for (i = 0; i < dataCw; i++) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      data.push(b);
    }
    // 分块 + ECC + 交织
    var shortLen = Math.floor(dataCw / blocks), longCount = dataCw % blocks;
    var blockData = [], blockEcc = [], pos = 0, bi;
    for (bi = 0; bi < blocks; bi++) {
      var len = shortLen + (bi >= blocks - longCount ? 1 : 0);
      var chunk = data.slice(pos, pos + len); pos += len;
      blockData.push(chunk);
      blockEcc.push(rsEcc(chunk, eccPer));
    }
    var out = [], maxLen = shortLen + 1;
    for (i = 0; i < maxLen; i++)
      for (bi = 0; bi < blocks; bi++)
        if (i < blockData[bi].length) out.push(blockData[bi][i]);
    for (i = 0; i < eccPer; i++)
      for (bi = 0; bi < blocks; bi++) out.push(blockEcc[bi][i]);
    return out;
  }
  function buildMatrix(bytes, ver) {
    var size = 17 + 4 * ver;
    var m = [], fn = [], r, c;
    for (r = 0; r < size; r++) { m.push([]); fn.push([]); for (c = 0; c < size; c++) { m[r].push(0); fn[r].push(false); } }
    function setFn(rr, cc, v) { if (rr >= 0 && rr < size && cc >= 0 && cc < size) { m[rr][cc] = v; fn[rr][cc] = true; } }
    // 定位图案 + 分隔符
    function finder(top, left) {
      for (var dr = -1; dr <= 7; dr++) for (var dc = -1; dc <= 7; dc++) {
        var rr = top + dr, cc = left + dc;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        var dark = (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
                   (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
                   (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        setFn(rr, cc, dark ? 1 : 0);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    // 时序图案
    for (i = 8; i < size - 8; i++) { setFn(6, i, i % 2 === 0 ? 1 : 0); setFn(i, 6, i % 2 === 0 ? 1 : 0); }
    // 对齐图案
    var centers = TABLE[ver][5];
    for (var a = 0; a < centers.length; a++) for (var b2 = 0; b2 < centers.length; b2++) {
      var cr = centers[a], cc2 = centers[b2];
      var lastC = centers.length - 1;
      if ((a === 0 && b2 === 0) || (a === 0 && b2 === lastC) || (a === lastC && b2 === 0)) continue; // 与定位图案重叠
      for (var dr2 = -2; dr2 <= 2; dr2++) for (var dc2 = -2; dc2 <= 2; dc2++) {
        var dark2 = Math.max(Math.abs(dr2), Math.abs(dc2)) !== 1;
        setFn(cr + dr2, cc2 + dc2, dark2 ? 1 : 0);
      }
    }
    // 格式信息预留 + 暗模块
    for (i = 0; i < 9; i++) { if (!fn[8][i]) setFn(8, i, 0); if (!fn[i][8]) setFn(i, 8, 0); }
    for (i = 0; i < 8; i++) { setFn(8, size - 1 - i, 0); setFn(size - 1 - i, 8, 0); }
    setFn(size - 8, 8, 1);
    // 版本信息（>=7）
    if (ver >= 7) {
      var rem = ver;
      for (i = 0; i < 12; i++) rem = (rem << 1) ^ (((rem >>> 11) & 1) ? 0x1f25 : 0);
      var vinfo = (ver << 12) | (rem & 0xfff);
      for (i = 0; i < 18; i++) {
        var bit = (vinfo >>> i) & 1;
        setFn(Math.floor(i / 3), size - 11 + (i % 3), bit);
        setFn(size - 11 + (i % 3), Math.floor(i / 3), bit);
      }
    }
    // 数据位流
    var codewords = buildCodewords(bytes, ver);
    var bits = [];
    for (i = 0; i < codewords.length; i++)
      for (var j = 7; j >= 0; j--) bits.push((codewords[i] >>> j) & 1);
    for (i = 0; i < TABLE[ver][4]; i++) bits.push(0);
    function maskBit(mask, rr, cc) {
      switch (mask) {
        case 0: return (rr + cc) % 2 === 0;
        case 1: return rr % 2 === 0;
        case 2: return cc % 3 === 0;
        case 3: return (rr + cc) % 3 === 0;
        case 4: return (Math.floor(rr / 2) + Math.floor(cc / 3)) % 2 === 0;
        case 5: return ((rr * cc) % 2) + ((rr * cc) % 3) === 0;
        case 6: return (((rr * cc) % 2) + ((rr * cc) % 3)) % 2 === 0;
        default: return (((rr + cc) % 2) + ((rr * cc) % 3)) % 2 === 0;
      }
    }
    function placeData(mask) {
      var idx = 0, upward = true;
      for (var col = size - 1; col > 0; col -= 2) {
        if (col === 6) col = 5;
        for (var s = 0; s < size; s++) {
          var rr = upward ? size - 1 - s : s;
          for (var dc3 = 0; dc3 < 2; dc3++) {
            var cc3 = col - dc3;
            if (fn[rr][cc3]) continue;
            var bit = idx < bits.length ? bits[idx++] : 0;
            if (maskBit(mask, rr, cc3)) bit ^= 1;
            m[rr][cc3] = bit;
          }
        }
        upward = !upward;
      }
    }
    function placeFormat(mask) {
      var data5 = mask; // ECC M 指示位 00 << 3 | mask
      var rem2 = data5;
      for (var j = 0; j < 10; j++) rem2 = (rem2 << 1) ^ (((rem2 >>> 9) & 1) ? 0x537 : 0);
      var fmt = ((data5 << 10) | (rem2 & 0x3ff)) ^ 0x5412;
      function bitAt(k) { return (fmt >>> k) & 1; }
      for (var j2 = 0; j2 <= 5; j2++) m[8][j2] = bitAt(14 - j2);
      m[8][7] = bitAt(8); m[8][8] = bitAt(7); m[7][8] = bitAt(6);
      for (var j3 = 9; j3 < 15; j3++) m[14 - j3][8] = bitAt(14 - j3);
      for (var j4 = 0; j4 < 8; j4++) m[size - 1 - j4][8] = bitAt(14 - j4);
      for (var j5 = 8; j5 < 15; j5++) m[8][size - 15 + j5] = bitAt(14 - j5);
      m[size - 8][8] = 1;
    }
    function penalty() {
      var score = 0, rr, cc, run, last;
      // 规则1：同色连续 >=5
      for (rr = 0; rr < size; rr++) {
        run = 1; last = m[rr][0];
        for (cc = 1; cc < size; cc++) {
          if (m[rr][cc] === last) run++;
          else { if (run >= 5) score += run - 2; run = 1; last = m[rr][cc]; }
        }
        if (run >= 5) score += run - 2;
      }
      for (cc = 0; cc < size; cc++) {
        run = 1; last = m[0][cc];
        for (rr = 1; rr < size; rr++) {
          if (m[rr][cc] === last) run++;
          else { if (run >= 5) score += run - 2; run = 1; last = m[rr][cc]; }
        }
        if (run >= 5) score += run - 2;
      }
      // 规则2：2x2 同色块
      for (rr = 0; rr < size - 1; rr++) for (cc = 0; cc < size - 1; cc++)
        if (m[rr][cc] === m[rr][cc + 1] && m[rr][cc] === m[rr + 1][cc] && m[rr][cc] === m[rr + 1][cc + 1]) score += 3;
      // 规则3：类定位图案
      var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function matchPat(get, start) {
        var ok1 = true, ok2 = true;
        for (var k = 0; k < 11; k++) { var v = get(start + k); if (v !== pat1[k]) ok1 = false; if (v !== pat2[k]) ok2 = false; }
        return ok1 || ok2;
      }
      for (rr = 0; rr < size; rr++) for (cc = 0; cc + 11 <= size; cc++)
        if (matchPat(function (k) { return m[rr][k]; }, cc)) score += 40;
      for (cc = 0; cc < size; cc++) for (rr = 0; rr + 11 <= size; rr++)
        if (matchPat(function (k) { return m[k][cc]; }, rr)) score += 40;
      // 规则4：深色比例
      var dark = 0;
      for (rr = 0; rr < size; rr++) for (cc = 0; cc < size; cc++) dark += m[rr][cc];
      var pct = dark * 100 / (size * size);
      score += Math.floor(Math.abs(pct - 50) / 5) * 10;
      return score;
    }
    var bestMask = 0, bestScore = Infinity, bestMatrix = null;
    for (var mask = 0; mask < 8; mask++) {
      placeData(mask);
      placeFormat(mask);
      var sc = penalty();
      if (sc < bestScore) {
        bestScore = sc; bestMask = mask;
        bestMatrix = m.map(function (row) { return row.slice(); });
      }
    }
    return { matrix: bestMatrix, size: size, version: ver, mask: bestMask };
  }
  function encode(text) {
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(text));
    for (var ver = 1; ver <= 10; ver++) {
      var capBits = TABLE[ver][3] * 8;
      var need = 4 + (ver >= 10 ? 16 : 8) + bytes.length * 8;
      if (need <= capBits) return buildMatrix(bytes, ver);
    }
    return null;
  }
  var canvas = el("qr-canvas");
  function draw() {
    var text = val("qr-in").trim();
    if (!text) { msg("qr-msg", LANG === "zh" ? "请输入文本或网址" : "Enter text or a URL", "err"); return; }
    var res = encode(text);
    if (!res) {
      msg("qr-msg", LANG === "zh" ? "内容太长（上限约 213 字节），请缩短后再试" : "Too long (max ~213 bytes), please shorten it", "err");
      return;
    }
    var px = Number(val("qr-size")) || 320;
    var quiet = 4, total = res.size + quiet * 2;
    var scale = Math.max(1, Math.floor(px / total));
    var dim = scale * total;
    canvas.width = dim; canvas.height = dim;
    canvas.style.width = dim + "px"; canvas.style.height = dim + "px";
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#000000";
    for (var r = 0; r < res.size; r++) for (var c = 0; c < res.size; c++)
      if (res.matrix[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    canvas.setAttribute("data-ready", "1");
    msg("qr-msg", (LANG === "zh" ? "已生成" : "Done") + " · " + dim + "×" + dim + "px · " +
      (LANG === "zh" ? "版本 " : "Version ") + res.version, "ok");
  }
  bindActions(host, {
    generate: draw,
    download: function () {
      if (!canvas.getAttribute("data-ready")) { draw(); if (!canvas.getAttribute("data-ready")) return; }
      var a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "qrcode.png";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    },
    clear: function () {
      setVal("qr-in", ""); msg("qr-msg", "");
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.removeAttribute("data-ready");
    }
  });
  el("qr-in").addEventListener("input", function () { if (val("qr-in").trim()) draw(); });
  el("qr-size").addEventListener("change", function () { if (canvas.getAttribute("data-ready")) draw(); });
  if (val("qr-in").trim()) draw();
}

/* ---------- UUID 生成器 ---------- */
function uuidApp() {
  function oneUuid() {
    var b = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 0x0f) | 0x40; // version 4
    b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
    var hex = "";
    for (var j = 0; j < 16; j++) hex += ("0" + b[j].toString(16)).slice(-2);
    return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" +
           hex.slice(16, 20) + "-" + hex.slice(20);
  }
  function generate() {
    var n = parseInt(val("uu-count"), 10);
    if (isNaN(n) || n < 1) n = 1;
    if (n > 500) n = 500;
    var upper = el("uu-upper").checked, hyphens = el("uu-hyphen").checked;
    var lines = [];
    for (var i = 0; i < n; i++) {
      var u = oneUuid();
      if (!hyphens) u = u.replace(/-/g, "");
      if (upper) u = u.toUpperCase();
      lines.push(u);
    }
    setVal("uu-out", lines.join("\n"));
    msg("uu-msg", (LANG === "zh" ? "已生成 " : "Generated ") + n + " UUID", "ok");
  }
  bindActions(host, {
    generate: generate,
    clear: function () { setVal("uu-out", ""); msg("uu-msg", ""); }
  });
  generate();
}

/* ---------- YAML <-> JSON ---------- */
function yamlJsonApp() {
  function stripComment(s) {
    var inS = false, inD = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS && s[i - 1] !== "\\") inD = !inD;
      else if (ch === "#" && !inS && !inD && (i === 0 || s[i - 1] === " " || s[i - 1] === "\t"))
        return s.slice(0, i).replace(/\s+$/, "");
    }
    return s;
  }
  function parseScalar(s, lineNo) {
    s = s.trim();
    if (s === "" || s === "~" || s === "null" || s === "Null" || s === "NULL") return null;
    if (s === "true" || s === "True" || s === "TRUE") return true;
    if (s === "false" || s === "False" || s === "FALSE") return false;
    if (/^-?(0|[1-9]\d*)$/.test(s)) return parseInt(s, 10);
    if (/^-?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)$/.test(s) || /^-?\d+\.\d+$/.test(s)) return parseFloat(s);
    if (s[0] === '"' && s[s.length - 1] === '"' && s.length >= 2) {
      try { return JSON.parse(s); } catch (e) { throw new Error("line " + lineNo + ": bad quoted string"); }
    }
    if (s[0] === "'" && s[s.length - 1] === "'" && s.length >= 2)
      return s.slice(1, -1).replace(/''/g, "'");
    if (s[0] === "[" && s[s.length - 1] === "]") {
      var inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return splitFlow(inner, lineNo).map(function (p) { return parseScalar(p, lineNo); });
    }
    if (s[0] === "{" && s[s.length - 1] === "}") {
      var inner2 = s.slice(1, -1).trim(), obj = {};
      if (!inner2) return obj;
      splitFlow(inner2, lineNo).forEach(function (p) {
        var idx = findColon(p);
        if (idx < 0) throw new Error("line " + lineNo + ": bad flow mapping");
        obj[String(parseScalar(p.slice(0, idx), lineNo))] = parseScalar(p.slice(idx + 1), lineNo);
      });
      return obj;
    }
    return s;
  }
  function splitFlow(s, lineNo) {
    var parts = [], depth = 0, inS = false, inD = false, cur = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS && s[i - 1] !== "\\") inD = !inD;
      else if (!inS && !inD) {
        if (ch === "[" || ch === "{") depth++;
        if (ch === "]" || ch === "}") depth--;
        if (ch === "," && depth === 0) { parts.push(cur); cur = ""; continue; }
      }
      cur += ch;
    }
    if (cur.trim() !== "" || parts.length) parts.push(cur);
    return parts;
  }
  function findColon(s) {
    var inS = false, inD = false, depth = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS && s[i - 1] !== "\\") inD = !inD;
      else if (!inS && !inD) {
        if (ch === "[" || ch === "{") depth++;
        else if (ch === "]" || ch === "}") depth--;
        else if (ch === ":" && depth === 0 && (i === s.length - 1 || s[i + 1] === " " || s[i + 1] === "\t")) return i;
      }
    }
    return -1;
  }
  function parseYaml(text) {
    var rawLines = text.replace(/\r\n?/g, "\n").split("\n");
    var lines = [];
    for (var i = 0; i < rawLines.length; i++) {
      var raw = rawLines[i];
      if (/^\s*$/.test(raw)) continue;
      var noComment = stripComment(raw);
      if (/^\s*$/.test(noComment)) continue;
      var content = noComment.replace(/^\s+/, "");
      if (content === "---" || content === "...") continue;
      var indent = noComment.length - content.length;
      if (raw.indexOf("\t") >= 0 && /^\s*\t/.test(raw))
        throw new Error("line " + (i + 1) + ": tabs are not allowed for indentation");
      lines.push({ indent: indent, content: content.replace(/\s+$/, ""), no: i + 1 });
    }
    if (!lines.length) return null;
    var pos = 0;
    function parseBlock(indent) {
      if (pos >= lines.length) return null;
      var first = lines[pos];
      if (first.indent < indent) return null;
      if (first.content === "-" || first.content.indexOf("- ") === 0) return parseSeq(indent);
      if (findColon(first.content) >= 0) return parseMap(indent);
      // 纯标量（单行）
      pos++;
      return parseScalar(first.content, first.no);
    }
    function parseSeq(indent) {
      var arr = [];
      while (pos < lines.length) {
        var line = lines[pos];
        if (line.indent !== indent || !(line.content === "-" || line.content.indexOf("- ") === 0)) break;
        var rest = line.content === "-" ? "" : line.content.slice(2);
        if (rest === "") {
          pos++;
          if (pos < lines.length && lines[pos].indent > indent) arr.push(parseBlock(lines[pos].indent));
          else arr.push(null);
        } else if (findColon(rest) >= 0 && rest[0] !== "{" && rest[0] !== "[") {
          // "- key: value" —— 把该行改写为虚拟映射行
          lines[pos] = { indent: indent + 2, content: rest, no: line.no };
          arr.push(parseMap(indent + 2));
        } else if (rest === "-" || rest.indexOf("- ") === 0) {
          lines[pos] = { indent: indent + 2, content: rest, no: line.no };
          arr.push(parseSeq(indent + 2));
        } else {
          pos++;
          arr.push(parseScalar(rest, line.no));
        }
      }
      return arr;
    }
    function parseMap(indent) {
      var obj = {};
      while (pos < lines.length) {
        var line = lines[pos];
        if (line.indent !== indent) break;
        var idx = findColon(line.content);
        if (idx < 0) throw new Error("line " + line.no + ": expected 'key: value'");
        var key = String(parseScalar(line.content.slice(0, idx), line.no));
        var rest = line.content.slice(idx + 1).trim();
        pos++;
        if (rest === "|" || rest === ">" || rest === "|-" || rest === ">-") {
          // 块标量：收集更深缩进的行（此处 lines 已去空行，近似处理）
          var parts = [];
          while (pos < lines.length && lines[pos].indent > indent) { parts.push(lines[pos].content); pos++; }
          obj[key] = parts.join(rest[0] === ">" ? " " : "\n");
        } else if (rest !== "") {
          obj[key] = parseScalar(rest, line.no);
        } else if (pos < lines.length && lines[pos].indent > indent) {
          obj[key] = parseBlock(lines[pos].indent);
        } else if (pos < lines.length && lines[pos].indent === indent &&
                   (lines[pos].content === "-" || lines[pos].content.indexOf("- ") === 0)) {
          obj[key] = parseSeq(indent); // 序列可与键同缩进
        } else {
          obj[key] = null;
        }
      }
      return obj;
    }
    var result = parseBlock(lines[0].indent);
    if (pos < lines.length)
      throw new Error("line " + lines[pos].no + ": unexpected indentation or content");
    return result;
  }
  function yamlScalar(v) {
    if (v === null || v === undefined) return "null";
    if (typeof v === "boolean" || typeof v === "number") return String(v);
    var s = String(v);
    if (s === "" || /^(true|false|null|~|[-+]?\d|[-+]?\.\d)/i.test(s) ||
        /[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^\s|\s$/.test(s) || s.indexOf("\n") >= 0)
      return JSON.stringify(s);
    return s;
  }
  function toYaml(v, indent) {
    var pad = "";
    for (var i = 0; i < indent; i++) pad += " ";
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      return v.map(function (item) {
        if (item !== null && typeof item === "object") {
          var sub = toYaml(item, indent + 2);
          return pad + "- " + sub.slice(indent + 2);
        }
        return pad + "- " + yamlScalar(item);
      }).join("\n");
    }
    if (v !== null && typeof v === "object") {
      var keys = Object.keys(v);
      if (!keys.length) return "{}";
      return keys.map(function (k) {
        var val2 = v[k];
        if (val2 !== null && typeof val2 === "object" &&
            !(Array.isArray(val2) && !val2.length) && !(typeof val2 === "object" && !Array.isArray(val2) && !Object.keys(val2).length))
          return pad + yamlScalar(k) + ":\n" + toYaml(val2, indent + 2);
        if (val2 !== null && typeof val2 === "object")
          return pad + yamlScalar(k) + ": " + (Array.isArray(val2) ? "[]" : "{}");
        return pad + yamlScalar(k) + ": " + yamlScalar(val2);
      }).join("\n");
    }
    return pad + yamlScalar(v);
  }
  function run(dir) {
    var text = val("yj-in");
    if (!text.trim()) { setVal("yj-out", ""); msg("yj-msg", LANG === "zh" ? "请先输入内容" : "Enter something first", "err"); return; }
    try {
      if (dir === "toJson") {
        setVal("yj-out", JSON.stringify(parseYaml(text), null, 2));
      } else {
        setVal("yj-out", toYaml(JSON.parse(text), 0));
      }
      msg("yj-msg", LANG === "zh" ? "转换成功" : "Converted", "ok");
    } catch (e) {
      setVal("yj-out", "");
      var m = /line (\d+)/.exec(e.message);
      var where = m ? (LANG === "zh" ? "（第 " + m[1] + " 行）" : " (line " + m[1] + ")") : "";
      msg("yj-msg", (LANG === "zh" ? "解析失败" : "Parse failed") + where + ": " + e.message, "err");
    }
  }
  bindActions(host, {
    toJson: function () { run("toJson"); },
    toYaml: function () { run("toYaml"); },
    swap: function () { var a = val("yj-in"); setVal("yj-in", val("yj-out")); setVal("yj-out", a); },
    clear: function () { setVal("yj-in", ""); setVal("yj-out", ""); msg("yj-msg", ""); }
  });
}

/* ---------- XML 格式化 ---------- */
function xmlApp() {
  function parse(text) {
    var doc = new DOMParser().parseFromString(text, "text/xml");
    var err = doc.querySelector("parsererror");
    if (err) throw new Error(err.textContent.replace(/\s+/g, " ").trim().slice(0, 200));
    return doc;
  }
  function escText(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function escAttr(s) { return escText(s).replace(/"/g, "&quot;"); }
  function attrsOf(node) {
    var out = "";
    for (var i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i];
      out += " " + a.name + '="' + escAttr(a.value) + '"';
    }
    return out;
  }
  function serialize(node, indent, depth) {
    var pad = "";
    for (var i = 0; i < depth * indent; i++) pad += " ";
    if (node.nodeType === 9) { // document
      var parts = [];
      for (var j = 0; j < node.childNodes.length; j++)
        parts.push(serialize(node.childNodes[j], indent, 0));
      return parts.filter(Boolean).join("\n");
    }
    if (node.nodeType === 7) return pad + "<?" + node.target + (node.data ? " " + node.data : "") + "?>";
    if (node.nodeType === 8) return pad + "<!--" + node.data + "-->";
    if (node.nodeType === 10) return pad + "<!DOCTYPE " + node.name + ">";
    if (node.nodeType === 4) return pad + "<![CDATA[" + node.data + "]]>";
    if (node.nodeType === 3) return escText(node.data.trim());
    if (node.nodeType !== 1) return "";
    var open = pad + "<" + node.tagName + attrsOf(node);
    var kids = [];
    for (var k = 0; k < node.childNodes.length; k++) {
      var ch = node.childNodes[k];
      if (ch.nodeType === 3 && !ch.data.trim()) continue;
      kids.push(ch);
    }
    if (!kids.length) return open + "/>";
    if (kids.length === 1 && kids[0].nodeType === 3)
      return open + ">" + escText(kids[0].data.trim()) + "</" + node.tagName + ">";
    var innerPad = pad;
    for (var pi2 = 0; pi2 < indent; pi2++) innerPad += " ";
    var inner = kids.map(function (ch) {
      return ch.nodeType === 3
        ? innerPad + escText(ch.data.trim())
        : serialize(ch, indent, depth + 1);
    }).join("\n");
    return open + ">\n" + inner + "\n" + pad + "</" + node.tagName + ">";
  }
  function minifyNode(node) {
    if (node.nodeType === 9) {
      var s = "";
      for (var j = 0; j < node.childNodes.length; j++) s += minifyNode(node.childNodes[j]);
      return s;
    }
    if (node.nodeType === 7) return "<?" + node.target + (node.data ? " " + node.data : "") + "?>";
    if (node.nodeType === 8) return "<!--" + node.data + "-->";
    if (node.nodeType === 10) return "<!DOCTYPE " + node.name + ">";
    if (node.nodeType === 4) return "<![CDATA[" + node.data + "]]>";
    if (node.nodeType === 3) return escText(node.data.trim());
    if (node.nodeType !== 1) return "";
    var open = "<" + node.tagName + attrsOf(node);
    var inner = "";
    for (var k = 0; k < node.childNodes.length; k++) {
      var ch = node.childNodes[k];
      if (ch.nodeType === 3 && !ch.data.trim()) continue;
      inner += minifyNode(ch);
    }
    return inner ? open + ">" + inner + "</" + node.tagName + ">" : open + "/>";
  }
  function run(mode) {
    var text = val("xf-in").trim();
    if (!text) { setVal("xf-out", ""); msg("xf-msg", LANG === "zh" ? "请先输入 XML" : "Enter XML first", "err"); return; }
    try {
      var doc = parse(text);
      if (mode === "validate") {
        setVal("xf-out", "");
        msg("xf-msg", LANG === "zh" ? "XML 合法 ✓" : "Valid XML ✓", "ok");
        return;
      }
      var indent = Number(val("xf-indent")) || 2;
      setVal("xf-out", mode === "minify" ? minifyNode(doc) : serialize(doc, indent, 0));
      msg("xf-msg", LANG === "zh" ? "完成" : "Done", "ok");
    } catch (e) {
      setVal("xf-out", "");
      msg("xf-msg", (LANG === "zh" ? "XML 不合法: " : "Invalid XML: ") + e.message, "err");
    }
  }
  bindActions(host, {
    format: function () { run("format"); },
    minify: function () { run("minify"); },
    validate: function () { run("validate"); },
    clear: function () { setVal("xf-in", ""); setVal("xf-out", ""); msg("xf-msg", ""); }
  });
}

/* ---------- SQL 格式化 ---------- */
function sqlApp() {
  var KEYWORDS = ("SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE JOIN INNER LEFT RIGHT FULL OUTER CROSS ON " +
    "GROUP BY ORDER HAVING LIMIT OFFSET UNION ALL DISTINCT AS AND OR NOT IN IS NULL LIKE BETWEEN EXISTS CASE WHEN THEN ELSE END " +
    "CREATE TABLE PRIMARY KEY FOREIGN REFERENCES ALTER DROP INDEX VIEW ASC DESC COUNT SUM AVG MAX MIN").split(" ");
  function formatSql(sql) {
    // 保护字符串/注释/引用标识符
    var stash = [];
    var work = sql.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\/|`[^`]*`|"(?:[^"]|"")*"/g, function (m) {
      stash.push(m);
      return "\u0001" + (stash.length - 1) + "\u0002";
    });
    work = work.replace(/\s+/g, " ").trim();
    // 关键字大写
    work = work.replace(/\b[a-zA-Z_]+\b/g, function (w) {
      return KEYWORDS.indexOf(w.toUpperCase()) >= 0 ? w.toUpperCase() : w;
    });
    // 子句换行
    var clauses = ["SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET",
                   "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM", "UNION ALL", "UNION"];
    clauses.forEach(function (cl) {
      work = work.replace(new RegExp("\\s+" + cl.replace(/ /g, "\\s+") + "\\b", "g"), "\n" + cl);
    });
    work = work.replace(/\s+((?:INNER|LEFT|RIGHT|FULL|CROSS)\s+JOIN|JOIN)\b/g, "\n  $1");
    work = work.replace(/\s+(AND|OR)\b/g, "\n  $1");
    // SELECT 列逐行（仅顶层逗号的粗略处理：括号深度为 0）
    var lines = work.split("\n").map(function (line) {
      if (line.indexOf("SELECT ") === 0 || line === "SELECT") {
        var body = line.slice(6).trim();
        if (!body) return line;
        var cols = [], depth = 0, cur = "";
        for (var i = 0; i < body.length; i++) {
          var ch = body[i];
          if (ch === "(") depth++;
          if (ch === ")") depth--;
          if (ch === "," && depth === 0) { cols.push(cur.trim()); cur = ""; continue; }
          cur += ch;
        }
        if (cur.trim()) cols.push(cur.trim());
        if (cols.length > 1)
          return "SELECT\n  " + cols.join(",\n  ");
        return "SELECT " + body;
      }
      return line;
    });
    work = lines.join("\n");
    work = work.replace(/\s*;\s*/g, ";\n").replace(/\n{2,}/g, "\n").trim();
    // 还原保护片段
    work = work.replace(/\u0001(\d+)\u0002/g, function (m, n) { return stash[Number(n)]; });
    return work;
  }
  function run() {
    var text = val("sf-in").trim();
    if (!text) { setVal("sf-out", ""); msg("sf-msg", LANG === "zh" ? "请先输入 SQL" : "Enter SQL first", "err"); return; }
    setVal("sf-out", formatSql(text));
    msg("sf-msg", LANG === "zh" ? "格式化完成" : "Formatted", "ok");
  }
  bindActions(host, {
    format: run,
    clear: function () { setVal("sf-in", ""); setVal("sf-out", ""); msg("sf-msg", ""); }
  });
}

/* ---------- 子网计算器 ---------- */
function subnetApp() {
  function ipToInt(parts) {
    return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
  }
  function intToIp(n) {
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  function run() {
    var text = val("sn-in").trim();
    var out = el("sn-out");
    if (!text) { out.innerHTML = ""; msg("sn-msg", LANG === "zh" ? "请输入 IP/CIDR，如 192.168.1.10/24" : "Enter IP/CIDR, e.g. 192.168.1.10/24", "err"); return; }
    var m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\s*\/\s*(\d{1,2}))?$/.exec(text);
    var zh = LANG === "zh";
    if (!m) { out.innerHTML = ""; msg("sn-msg", zh ? "格式不对，应为 192.168.1.10/24" : "Bad format, expected 192.168.1.10/24", "err"); return; }
    var parts = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    for (var i = 0; i < 4; i++)
      if (parts[i] > 255) { out.innerHTML = ""; msg("sn-msg", zh ? "IP 每段须在 0-255" : "Each octet must be 0-255", "err"); return; }
    var cidr = m[5] === undefined ? 24 : Number(m[5]);
    if (cidr > 32) { out.innerHTML = ""; msg("sn-msg", zh ? "CIDR 须在 0-32" : "CIDR must be 0-32", "err"); return; }
    var ip = ipToInt(parts);
    var mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
    var network = (ip & mask) >>> 0;
    var broadcast = (network | (~mask >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - cidr);
    var usable = cidr >= 31 ? total : total - 2;
    var first = cidr >= 31 ? network : network + 1;
    var last = cidr >= 31 ? broadcast : broadcast - 1;
    var wildcard = (~mask) >>> 0;
    var ipClass = parts[0] < 128 ? "A" : parts[0] < 192 ? "B" : parts[0] < 224 ? "C" : parts[0] < 240 ? "D（组播）" : "E（保留）";
    var isPrivate = parts[0] === 10 || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
                    (parts[0] === 192 && parts[1] === 168) || parts[0] === 127;
    out.innerHTML = [
      row2(zh ? "IP 地址" : "IP address", intToIp(ip) + " /" + cidr),
      row2(zh ? "子网掩码" : "Subnet mask", intToIp(mask)),
      row2(zh ? "反掩码" : "Wildcard mask", intToIp(wildcard)),
      row2(zh ? "网络地址" : "Network address", intToIp(network)),
      row2(zh ? "广播地址" : "Broadcast address", intToIp(broadcast)),
      row2(zh ? "可用主机范围" : "Usable host range", intToIp(first) + " – " + intToIp(last)),
      row2(zh ? "可用主机数" : "Usable hosts", usable.toLocaleString("en-US")),
      row2(zh ? "地址总数" : "Total addresses", total.toLocaleString("en-US")),
      row2(zh ? "IP 类别" : "IP class", ipClass + (isPrivate ? (zh ? " · 私有地址" : " · private") : (zh ? " · 公网地址" : " · public")))
    ].join("");
    msg("sn-msg", zh ? "计算完成" : "Done", "ok");
  }
  bindActions(host, {
    calc: run,
    clear: function () { setVal("sn-in", ""); el("sn-out").innerHTML = ""; msg("sn-msg", ""); }
  });
  el("sn-in").addEventListener("input", function () { if (val("sn-in").trim()) run(); });
  if (val("sn-in").trim()) run();
}

/* ---------- Meta 标签生成器 ---------- */
function metaTagApp() {
  function attr(s) { return esc(s); }
  function run() {
    var title = val("mt-title").trim(), desc = val("mt-desc").trim(),
        keywords = val("mt-keywords").trim(), author = val("mt-author").trim(),
        url = val("mt-url").trim(), image = val("mt-image").trim(),
        site = val("mt-site").trim(), type = val("mt-type") || "website";
    var lines = [];
    if (title) lines.push("<title>" + esc(title) + "</title>");
    if (desc) lines.push('<meta name="description" content="' + attr(desc) + '">');
    if (keywords) lines.push('<meta name="keywords" content="' + attr(keywords) + '">');
    if (author) lines.push('<meta name="author" content="' + attr(author) + '">');
    lines.push('<meta name="robots" content="index, follow">');
    if (url) lines.push('<link rel="canonical" href="' + attr(url) + '">');
    if (title || desc || url || image) {
      lines.push("");
      lines.push("<!-- Open Graph -->");
      lines.push('<meta property="og:type" content="' + attr(type) + '">');
      if (title) lines.push('<meta property="og:title" content="' + attr(title) + '">');
      if (desc) lines.push('<meta property="og:description" content="' + attr(desc) + '">');
      if (url) lines.push('<meta property="og:url" content="' + attr(url) + '">');
      if (image) lines.push('<meta property="og:image" content="' + attr(image) + '">');
      if (site) lines.push('<meta property="og:site_name" content="' + attr(site) + '">');
      lines.push("");
      lines.push("<!-- Twitter -->");
      lines.push('<meta name="twitter:card" content="' + (image ? "summary_large_image" : "summary") + '">');
      if (title) lines.push('<meta name="twitter:title" content="' + attr(title) + '">');
      if (desc) lines.push('<meta name="twitter:description" content="' + attr(desc) + '">');
      if (image) lines.push('<meta name="twitter:image" content="' + attr(image) + '">');
    }
    setVal("mt-out", lines.join("\n"));
    var zh = LANG === "zh";
    var hints = [];
    hints.push((zh ? "标题 " : "Title ") + title.length + (zh ? " 字符" : " chars") +
      (title.length > 60 ? (zh ? "（偏长，搜索结果可能截断）" : " (long, may be truncated)") :
       title.length && title.length < 10 ? (zh ? "（偏短）" : " (short)") : ""));
    hints.push((zh ? "描述 " : "Description ") + desc.length + (zh ? " 字符" : " chars") +
      (desc.length > 160 ? (zh ? "（偏长，可能截断）" : " (long, may be truncated)") :
       desc.length && desc.length < 50 ? (zh ? "（偏短，建议 50-160）" : " (short, aim 50-160)") : ""));
    msg("mt-msg", hints.join(" · "), (title.length > 60 || desc.length > 160) ? "err" : "ok");
  }
  ["mt-title", "mt-desc", "mt-keywords", "mt-author", "mt-url", "mt-image", "mt-site"].forEach(function (id) {
    el(id).addEventListener("input", run);
  });
  el("mt-type").addEventListener("change", run);
  bindActions(host, {
    clear: function () {
      ["mt-title", "mt-desc", "mt-keywords", "mt-author", "mt-url", "mt-image", "mt-site"].forEach(function (id) { setVal(id, ""); });
      run();
    }
  });
  run();
}

/* ---------- robots.txt 生成器 ---------- */
function robotsApp() {
  function build() {
    var agent = val("rb-agent").trim() || "*";
    var lines = ["User-agent: " + agent];
    function addPaths(id, directive) {
      val(id).split("\n").forEach(function (p) {
        p = p.trim();
        if (!p) return;
        if (p[0] !== "/" && p !== "*") p = "/" + p;
        lines.push(directive + ": " + p);
      });
    }
    addPaths("rb-disallow", "Disallow");
    addPaths("rb-allow", "Allow");
    var delay = val("rb-delay").trim();
    if (delay !== "") {
      var n = Number(delay);
      if (!isNaN(n) && n >= 0) lines.push("Crawl-delay: " + n);
    }
    var sitemap = val("rb-sitemap").trim();
    if (sitemap) {
      lines.push("");
      sitemap.split("\n").forEach(function (s) {
        s = s.trim();
        if (s) lines.push("Sitemap: " + s);
      });
    }
    return lines.join("\n") + "\n";
  }
  function run() {
    setVal("rb-out", build());
    msg("rb-msg", LANG === "zh" ? "把生成内容保存为网站根目录的 robots.txt" : "Save this as robots.txt in your site root", "ok");
  }
  ["rb-agent", "rb-disallow", "rb-allow", "rb-delay", "rb-sitemap"].forEach(function (id) {
    el(id).addEventListener("input", run);
  });
  bindActions(host, {
    download: function () {
      var blob = new Blob([build()], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "robots.txt";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    },
    clear: function () {
      setVal("rb-agent", "*"); setVal("rb-disallow", ""); setVal("rb-allow", "");
      setVal("rb-delay", ""); setVal("rb-sitemap", ""); run();
    }
  });
  run();
}

/* ---------- CSS 渐变生成器 ---------- */
function gradientApp() {
  function run() {
    var c1 = val("gr-c1") || "#4f46e5", c2 = val("gr-c2") || "#06b6d4";
    var angle = Number(val("gr-angle"));
    if (isNaN(angle)) angle = 90;
    var type = val("gr-type") || "linear";
    var css = type === "radial"
      ? "radial-gradient(circle, " + c1 + ", " + c2 + ")"
      : "linear-gradient(" + angle + "deg, " + c1 + ", " + c2 + ")";
    el("gr-preview").style.background = css;
    el("gr-angle-val").textContent = angle + "°";
    el("gr-angle").disabled = type === "radial";
    setVal("gr-out", "background: " + css + ";");
    msg("gr-msg", c1 + " → " + c2, "ok");
  }
  ["gr-c1", "gr-c2", "gr-angle"].forEach(function (id) {
    el(id).addEventListener("input", run);
  });
  el("gr-type").addEventListener("change", run);
  bindActions(host, {
    swap: function () {
      var a = val("gr-c1"); setVal("gr-c1", val("gr-c2")); setVal("gr-c2", a); run();
    },
    random: function () {
      function rc() {
        var s = "#";
        for (var i = 0; i < 6; i++) s += "0123456789abcdef"[Math.floor(Math.random() * 16)];
        return s;
      }
      setVal("gr-c1", rc()); setVal("gr-c2", rc());
      setVal("gr-angle", String(Math.floor(Math.random() * 361)));
      run();
    }
  });
  run();
}

/* ---------- 盒子阴影生成器 ---------- */
function boxShadowApp() {
  function hexToRgba(hex, alpha) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return "rgba(0, 0, 0, " + alpha + ")";
    var n = parseInt(m[1], 16);
    return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + alpha + ")";
  }
  function run() {
    var x = Number(val("bs-x")) || 0, y = Number(val("bs-y")) || 0,
        blur = Number(val("bs-blur")) || 0, spread = Number(val("bs-spread")) || 0,
        alpha = (Number(val("bs-alpha")) || 0) / 100,
        color = val("bs-color") || "#000000", inset = el("bs-inset").checked;
    el("bs-x-val").textContent = x + "px";
    el("bs-y-val").textContent = y + "px";
    el("bs-blur-val").textContent = blur + "px";
    el("bs-spread-val").textContent = spread + "px";
    el("bs-alpha-val").textContent = Math.round(alpha * 100) + "%";
    var value = (inset ? "inset " : "") + x + "px " + y + "px " + blur + "px " + spread + "px " +
                hexToRgba(color, alpha);
    el("bs-preview").style.boxShadow = value;
    setVal("bs-out", "box-shadow: " + value + ";");
    msg("bs-msg", "", "");
  }
  ["bs-x", "bs-y", "bs-blur", "bs-spread", "bs-alpha", "bs-color"].forEach(function (id) {
    el(id).addEventListener("input", run);
  });
  el("bs-inset").addEventListener("change", run);
  bindActions(host, {
    reset: function () {
      setVal("bs-x", "0"); setVal("bs-y", "8"); setVal("bs-blur", "24");
      setVal("bs-spread", "0"); setVal("bs-alpha", "20"); setVal("bs-color", "#000000");
      el("bs-inset").checked = false;
      run();
    }
  });
  run();
}

/* 批次 B：图片媒体类 10 个工具 handler（原创实现，零依赖纯前端）
   id → 函数名：
   image-resizer        → imageResizerApp
   image-cropper        → imageCropperApp
   favicon-generator    → faviconGeneratorApp
   exif-viewer          → exifViewerApp
   audio-recorder       → audioRecorderApp
   webcam-test          → webcamTestApp
   signature-pad        → signaturePadApp
   lorem-ipsum-generator→ loremIpsumApp
   slug-generator       → slugGeneratorApp
   sort-lines           → sortLinesApp
   依赖宿主 helper：el, val, setVal, qsa, esc, msg, bindActions, row2, LANG */

/* ---------- B1. 图片尺寸调整 ---------- */
function imageResizerApp() {
  var fileEl = el("ir-file"), img = null, fileName = "image";
  function fmtSize(w, h) { return w + " × " + h + " px"; }
  fileEl.addEventListener("change", function () {
    var file = fileEl.files && fileEl.files[0];
    el("ir-out").innerHTML = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) { msg("ir-msg", "请选择图片文件（PNG / JPEG / WebP 等）。", "err"); return; }
    fileName = file.name.replace(/\.[^.]+$/, "") || "image";
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      img = im;
      setVal("ir-w", im.width); setVal("ir-h", im.height);
      msg("ir-info", "原图：" + file.name + " · " + fmtSize(im.width, im.height), "ok");
      msg("ir-msg", "");
    };
    im.onerror = function () { URL.revokeObjectURL(url); msg("ir-msg", "图片读取失败，换一张试试。", "err"); };
    im.src = url;
  });
  function syncFrom(changed) {
    if (!img || !el("ir-keep").checked) return;
    var w = Number(val("ir-w")), h = Number(val("ir-h"));
    if (changed === "w" && w > 0) setVal("ir-h", Math.max(1, Math.round(w * img.height / img.width)));
    if (changed === "h" && h > 0) setVal("ir-w", Math.max(1, Math.round(h * img.width / img.height)));
  }
  el("ir-w").addEventListener("input", function () { syncFrom("w"); });
  el("ir-h").addEventListener("input", function () { syncFrom("h"); });
  bindActions(host, {
    pct: function () {
      if (!img) { msg("ir-msg", "请先选择一张图片。", "err"); return; }
      var p = Number(val("ir-pct"));
      if (!(p > 0)) { msg("ir-msg", "百分比要大于 0。", "err"); return; }
      setVal("ir-w", Math.max(1, Math.round(img.width * p / 100)));
      setVal("ir-h", Math.max(1, Math.round(img.height * p / 100)));
      msg("ir-msg", "已按 " + p + "% 设置为 " + fmtSize(Number(val("ir-w")), Number(val("ir-h"))) + "，点「生成并下载」。", "ok");
    },
    apply: function () {
      if (!img) { msg("ir-msg", "请先选择一张图片。", "err"); return; }
      var w = Math.round(Number(val("ir-w"))), h = Math.round(Number(val("ir-h")));
      if (!(w > 0) || !(h > 0)) { msg("ir-msg", "宽度和高度都要大于 0。", "err"); return; }
      if (w > 20000 || h > 20000) { msg("ir-msg", "尺寸太大了，单边请控制在 20000 px 以内。", "err"); return; }
      var type = val("ir-type") || "image/png";
      var cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      var ctx = cv.getContext("2d");
      if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      cv.toBlob(function (blob) {
        if (!blob) { msg("ir-msg", "生成失败，浏览器可能不支持该格式。", "err"); return; }
        var dl = URL.createObjectURL(blob);
        var ext = type === "image/jpeg" ? ".jpg" : ".png";
        el("ir-out").innerHTML =
          '<div class="app-item img-item done"><span class="app-k">' + esc(fileName + ext) + "</span>" +
          '<span class="app-v">' + fmtSize(img.width, img.height) + " → <strong>" + fmtSize(w, h) + "</strong></span>" +
          '<img class="img-preview" src="' + dl + '" alt="">' +
          '<a class="app-btn" href="' + dl + '" download="' + esc(fileName + "-" + w + "x" + h + ext) + '">下载</a></div>';
        msg("ir-msg", "已生成 " + fmtSize(w, h) + "，点「下载」保存。", "ok");
      }, type, 0.92);
    }
  });
}

/* ---------- B2. 图片裁剪 ---------- */
function imageCropperApp() {
  var fileEl = el("icr-file"), cv = el("icr-cv"), ctx = cv.getContext("2d");
  var img = null, fileName = "image", scale = 1, sel = null, drag = null;
  function draw() {
    if (!img) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    if (!sel) return;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, cv.width, sel.y);
    ctx.fillRect(0, sel.y + sel.h, cv.width, cv.height - sel.y - sel.h);
    ctx.fillRect(0, sel.y, sel.x, sel.h);
    ctx.fillRect(sel.x + sel.w, sel.y, cv.width - sel.x - sel.w, sel.h);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.strokeRect(sel.x, sel.y, sel.w, sel.h);
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1;
    [1, 2].forEach(function (i) {
      ctx.beginPath();
      ctx.moveTo(sel.x + sel.w * i / 3, sel.y); ctx.lineTo(sel.x + sel.w * i / 3, sel.y + sel.h);
      ctx.moveTo(sel.x, sel.y + sel.h * i / 3); ctx.lineTo(sel.x + sel.w, sel.y + sel.h * i / 3);
      ctx.stroke();
    });
    var rw = Math.round(sel.w / scale), rh = Math.round(sel.h / scale);
    msg("icr-msg", "裁剪区域：" + rw + " × " + rh + " px（原图坐标 " +
      Math.round(sel.x / scale) + ", " + Math.round(sel.y / scale) + "）", "ok");
  }
  function fullSel() { sel = { x: 0, y: 0, w: cv.width, h: cv.height }; draw(); }
  fileEl.addEventListener("change", function () {
    var file = fileEl.files && fileEl.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { msg("icr-msg", "请选择图片文件（PNG / JPEG / WebP 等）。", "err"); return; }
    fileName = file.name.replace(/\.[^.]+$/, "") || "image";
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      img = im;
      scale = Math.min(1, 900 / im.width);
      cv.width = Math.max(1, Math.round(im.width * scale));
      cv.height = Math.max(1, Math.round(im.height * scale));
      cv.style.display = "block";
      fullSel();
      msg("icr-msg", "原图 " + im.width + " × " + im.height + " px，在图上拖拽选择要保留的区域。", "ok");
    };
    im.onerror = function () { URL.revokeObjectURL(url); msg("icr-msg", "图片读取失败，换一张试试。", "err"); };
    im.src = url;
  });
  function pos(e) {
    var r = cv.getBoundingClientRect();
    var cx = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
    var cy = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(cv.width, (cx - r.left) * cv.width / r.width)),
      y: Math.max(0, Math.min(cv.height, (cy - r.top) * cv.height / r.height))
    };
  }
  function start(e) { if (!img) return; e.preventDefault(); drag = pos(e); sel = { x: drag.x, y: drag.y, w: 0, h: 0 }; }
  function move(e) {
    if (!drag || !img) return;
    e.preventDefault();
    var p = pos(e), ratio = Number(val("icr-ratio")) || 0;
    var w = p.x - drag.x, h = p.y - drag.y;
    if (ratio > 0) {
      h = Math.abs(w) / ratio * (h < 0 ? -1 : 1);
      if (drag.y + h < 0 || drag.y + h > cv.height) {
        h = (h < 0 ? -drag.y : cv.height - drag.y);
        w = Math.abs(h) * ratio * (w < 0 ? -1 : 1);
      }
    }
    sel = {
      x: Math.min(drag.x, drag.x + w), y: Math.min(drag.y, drag.y + h),
      w: Math.abs(w), h: Math.abs(h)
    };
    draw();
  }
  function end() { drag = null; }
  cv.addEventListener("mousedown", start);
  cv.addEventListener("mousemove", move);
  document.addEventListener("mouseup", end);
  cv.addEventListener("touchstart", start, { passive: false });
  cv.addEventListener("touchmove", move, { passive: false });
  cv.addEventListener("touchend", end);
  bindActions(host, {
    reset: function () {
      if (!img) { msg("icr-msg", "请先选择一张图片。", "err"); return; }
      fullSel();
    },
    download: function () {
      if (!img || !sel || sel.w < 4 || sel.h < 4) {
        msg("icr-msg", "请先选择图片并拖出裁剪区域。", "err"); return;
      }
      var sx = Math.round(sel.x / scale), sy = Math.round(sel.y / scale);
      var sw = Math.max(1, Math.round(sel.w / scale)), sh = Math.max(1, Math.round(sel.h / scale));
      var out = document.createElement("canvas");
      out.width = sw; out.height = sh;
      out.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      out.toBlob(function (blob) {
        if (!blob) { msg("icr-msg", "生成失败，请重试。", "err"); return; }
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fileName + "-crop-" + sw + "x" + sh + ".png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        msg("icr-msg", "已下载裁剪结果 " + sw + " × " + sh + " px。", "ok");
      }, "image/png");
    }
  });
}

/* ---------- B3. Favicon 生成器 ---------- */
function faviconGeneratorApp() {
  var fileEl = el("fv-file"), img = null;
  var SIZES = [16, 32, 48, 180, 192, 512];
  fileEl.addEventListener("change", function () {
    var file = fileEl.files && fileEl.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { msg("fv-msg", "请选择图片文件，或改用文字生成。", "err"); return; }
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      img = im;
      msg("fv-msg", "已载入图片 " + im.width + " × " + im.height + " px，点「生成图标」。" +
        (im.width !== im.height ? "图片不是方形，将居中裁剪为方形。" : ""), "ok");
    };
    im.onerror = function () { URL.revokeObjectURL(url); msg("fv-msg", "图片读取失败，换一张试试。", "err"); };
    im.src = url;
  });
  function makeIcon(size) {
    var cv = document.createElement("canvas");
    cv.width = size; cv.height = size;
    var ctx = cv.getContext("2d");
    var text = val("fv-text").trim();
    if (img && !text) {
      var side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    } else {
      ctx.fillStyle = val("fv-bg") || "#2563eb";
      var r = Math.round(size * 0.18);
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.lineTo(size - r, 0); ctx.quadraticCurveTo(size, 0, size, r);
      ctx.lineTo(size, size - r); ctx.quadraticCurveTo(size, size, size - r, size);
      ctx.lineTo(r, size); ctx.quadraticCurveTo(0, size, 0, size - r);
      ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = val("fv-fg") || "#ffffff";
      ctx.font = "bold " + Math.round(size * (text.length > 1 ? 0.44 : 0.58)) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, size / 2, size / 2 + size * 0.03);
    }
    return cv.toDataURL("image/png");
  }
  bindActions(host, {
    gen: function () {
      var text = val("fv-text").trim();
      if (!img && !text) { msg("fv-msg", "请先上传图片，或输入 1–2 个文字。", "err"); return; }
      var html = "";
      SIZES.forEach(function (size) {
        var url = makeIcon(size);
        html += '<div class="app-item img-item done"><span class="app-k">favicon-' + size + "x" + size + '.png</span>' +
          '<span class="app-v">' + size + " × " + size + "</span>" +
          '<img class="img-preview" src="' + url + '" alt="" style="width:' + Math.min(size, 64) + 'px;height:' + Math.min(size, 64) + 'px">' +
          '<a class="app-btn" href="' + url + '" download="favicon-' + size + "x" + size + '.png">下载</a></div>';
      });
      el("fv-out").innerHTML = html;
      setVal("fv-code",
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n' +
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n' +
        '<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180x180.png">\n' +
        '<!-- PWA manifest 图标用 favicon-192x192.png 与 favicon-512x512.png -->');
      msg("fv-msg", "已生成 " + SIZES.length + " 个尺寸，逐个下载后把引用代码贴进页面 <head>。", "ok");
    }
  });
}

/* ---------- B4. EXIF 查看器（手写 APP1/TIFF 解析） ---------- */
function exifViewerApp() {
  var fileEl = el("ex-file");
  function parseExif(buf) {
    var v = new DataView(buf);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
    var off = 2;
    while (off + 4 <= v.byteLength) {
      var marker = v.getUint16(off);
      if ((marker & 0xFF00) !== 0xFF00) break;
      var len = v.getUint16(off + 2);
      if (marker === 0xFFE1 && off + 10 <= v.byteLength &&
          v.getUint32(off + 4) === 0x45786966 && v.getUint16(off + 8) === 0) {
        return parseTiff(v, off + 10);
      }
      if (marker === 0xFFDA) break;
      off += 2 + len;
    }
    return null;
  }
  function parseTiff(v, base) {
    var little = v.getUint16(base) === 0x4949;
    var u16 = function (o) { return v.getUint16(base + o, little); };
    var u32 = function (o) { return v.getUint32(base + o, little); };
    if (u16(2) !== 42) return null;
    var TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    function readValue(type, count, valueOff) {
      var size = (TYPE_SIZE[type] || 1) * count;
      var o = size <= 4 ? valueOff : u32(valueOff);
      var i, out = [];
      if (type === 2) {
        var s = "";
        for (i = 0; i < count - 1; i++) s += String.fromCharCode(v.getUint8(base + o + i));
        return s.replace(/\0+$/, "").trim();
      }
      for (i = 0; i < count; i++) {
        if (type === 3) out.push(v.getUint16(base + o + i * 2, little));
        else if (type === 4) out.push(v.getUint32(base + o + i * 4, little));
        else if (type === 9) out.push(v.getInt32(base + o + i * 4, little));
        else if (type === 5 || type === 10) {
          var num = type === 5 ? v.getUint32(base + o + i * 8, little) : v.getInt32(base + o + i * 8, little);
          var den = type === 5 ? v.getUint32(base + o + i * 8 + 4, little) : v.getInt32(base + o + i * 8 + 4, little);
          out.push(den ? num / den : 0);
        } else out.push(v.getUint8(base + o + i));
      }
      return count === 1 ? out[0] : out;
    }
    function readIfd(ifdOff, tags) {
      var n = u16(ifdOff), i;
      for (i = 0; i < n; i++) {
        var e = ifdOff + 2 + i * 12;
        var tag = u16(e), type = u16(e + 2), count = u32(e + 4);
        try { tags[tag] = readValue(type, count, e + 8); } catch (err) {}
      }
      return tags;
    }
    var tags = readIfd(u32(4), {});
    if (tags[0x8769]) readIfd(tags[0x8769], tags);
    var gps = {};
    if (tags[0x8825]) readIfd(tags[0x8825], gps);
    return { tags: tags, gps: gps };
  }
  function fmtExposure(x) {
    if (!x) return "";
    return x >= 1 ? x + " 秒" : "1/" + Math.round(1 / x) + " 秒";
  }
  function dmsToDeg(arr, ref) {
    if (!arr || arr.length < 3) return null;
    var d = arr[0] + arr[1] / 60 + arr[2] / 3600;
    if (ref === "S" || ref === "W") d = -d;
    return d;
  }
  fileEl.addEventListener("change", function () {
    var file = fileEl.files && fileEl.files[0];
    el("ex-out").innerHTML = "";
    if (!file) return;
    if (!/jpe?g$/i.test(file.type) && !/\.jpe?g$/i.test(file.name)) {
      msg("ex-msg", "EXIF 只在 JPEG 照片里，请选择 .jpg 文件。", "err"); return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var data = null;
      try { data = parseExif(reader.result); } catch (e) { data = null; }
      if (!data) {
        msg("ex-msg", "这张照片没有 EXIF 信息（可能已被社交平台或修图软件清除），查不到拍摄参数。", "err");
        return;
      }
      var t = data.tags, g = data.gps, rows = "";
      function add(k, val2) { if (val2 !== undefined && val2 !== null && val2 !== "") rows += row2(k, String(val2)); }
      add("相机品牌", t[0x010F]);
      add("相机型号", t[0x0110]);
      add("镜头型号", t[0xA434]);
      add("拍摄时间", t[0x9003] || t[0x0132]);
      if (t[0x829D]) add("光圈", "f/" + Number(t[0x829D]).toFixed(1));
      if (t[0x829A]) add("快门", fmtExposure(Number(t[0x829A])));
      add("ISO", t[0x8827]);
      if (t[0x920A]) add("焦距", Math.round(Number(t[0x920A])) + " mm");
      if (t[0xA002] && t[0xA003]) add("像素尺寸", t[0xA002] + " × " + t[0xA003]);
      add("软件", t[0x0131]);
      var lat = dmsToDeg(g[2], g[1]), lng = dmsToDeg(g[4], g[3]);
      if (lat !== null && lng !== null) {
        add("GPS 坐标", lat.toFixed(6) + ", " + lng.toFixed(6));
        if (g[6] !== undefined) add("海拔", Math.round(Number(g[6])) + " 米");
      }
      if (!rows) {
        msg("ex-msg", "照片里有 EXIF 段，但没有可识别的拍摄参数。", "err");
        return;
      }
      el("ex-out").innerHTML = rows;
      msg("ex-msg", "解析完成：" + file.name + (lat !== null ? "（含 GPS 位置，分享前请注意）" : ""), "ok");
    };
    reader.onerror = function () { msg("ex-msg", "文件读取失败，请重试。", "err"); };
    reader.readAsArrayBuffer(file);
  });
}

/* ---------- B5. 在线录音 ---------- */
function audioRecorderApp() {
  var rec = null, stream = null, chunks = [], timer = null, startedAt = 0;
  var audioCtx = null, analyser = null, rafId = null;
  var wave = el("ar-wave"), wctx = wave.getContext("2d");
  function fmtTime(ms) {
    var s = Math.floor(ms / 1000);
    return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
  }
  function drawWave() {
    rafId = requestAnimationFrame(drawWave);
    wctx.clearRect(0, 0, wave.width, wave.height);
    wctx.fillStyle = "#888";
    if (!analyser) { wctx.fillRect(0, wave.height / 2 - 1, wave.width, 2); return; }
    var data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    wctx.strokeStyle = "#2563eb"; wctx.lineWidth = 2; wctx.beginPath();
    var step = Math.ceil(data.length / wave.width), x, i;
    for (x = 0; x < wave.width; x++) {
      var v = data[Math.min(data.length - 1, x * step)] / 255;
      var y = v * wave.height;
      if (x === 0) wctx.moveTo(x, y); else wctx.lineTo(x, y);
    }
    wctx.stroke();
  }
  function cleanup() {
    if (timer) { clearInterval(timer); timer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; analyser = null; }
    el("ar-stop").disabled = true;
  }
  bindActions(host, {
    start: function () {
      if (rec && rec.state === "recording") { msg("ar-msg", "正在录音中，先点「停止」。", "err"); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
        msg("ar-msg", "当前浏览器不支持录音，请用最新版 Chrome / Edge / Safari，并通过 HTTPS 打开。", "err");
        return;
      }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s; chunks = [];
        var mime = "";
        ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].forEach(function (m) {
          if (!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime = m;
        });
        rec = mime ? new MediaRecorder(s, { mimeType: mime }) : new MediaRecorder(s);
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          var type = rec.mimeType || "audio/webm";
          var ext = type.indexOf("ogg") !== -1 ? ".ogg" : (type.indexOf("mp4") !== -1 ? ".m4a" : ".webm");
          var blob = new Blob(chunks, { type: type });
          var url = URL.createObjectURL(blob);
          el("ar-out").innerHTML =
            '<div class="app-item"><span class="app-k">录音 ' + fmtTime(Date.now() - startedAt) + "</span>" +
            '<audio controls src="' + url + '" style="max-width:100%"></audio>' +
            '<a class="app-btn" href="' + url + '" download="recording' + ext + '">下载 ' + ext.slice(1).toUpperCase() + "</a></div>";
          msg("ar-msg", "录音完成，试听后下载保存（刷新页面会丢失）。", "ok");
          cleanup();
        };
        try {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 2048;
          audioCtx.createMediaStreamSource(s).connect(analyser);
        } catch (e) { analyser = null; }
        rec.start(250);
        startedAt = Date.now();
        el("ar-stop").disabled = false;
        el("ar-time").textContent = "00:00";
        timer = setInterval(function () { el("ar-time").textContent = fmtTime(Date.now() - startedAt); }, 250);
        drawWave();
        msg("ar-msg", "录音中…说完点「停止」。", "ok");
      })["catch"](function () {
        msg("ar-msg", "麦克风权限被拒绝或没有可用麦克风。请在浏览器地址栏的权限设置里允许麦克风后重试。", "err");
      });
    },
    stop: function () {
      if (rec && rec.state === "recording") rec.stop();
      else msg("ar-msg", "还没有开始录音。", "err");
    }
  });
}

/* ---------- B6. 摄像头测试 ---------- */
function webcamTestApp() {
  var video = el("wct-video"), stream = null, resTimer = null;
  function showRes() {
    if (video.videoWidth) {
      el("wct-res").textContent = "分辨率 " + video.videoWidth + " × " + video.videoHeight;
    }
  }
  function stopAll(silent) {
    if (resTimer) { clearInterval(resTimer); resTimer = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    video.srcObject = null;
    video.style.display = "none";
    el("wct-snap").disabled = true;
    el("wct-stop").disabled = true;
    el("wct-res").textContent = "";
    if (!silent) msg("wct-msg", "摄像头已关闭。", "ok");
  }
  bindActions(host, {
    start: function () {
      if (stream) { msg("wct-msg", "摄像头已经开启。", "ok"); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        msg("wct-msg", "当前浏览器不支持摄像头调用，请用最新版浏览器并通过 HTTPS 打开。", "err");
        return;
      }
      navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(function (s) {
        stream = s;
        video.srcObject = s;
        video.style.display = "block";
        el("wct-snap").disabled = false;
        el("wct-stop").disabled = false;
        video.addEventListener("loadedmetadata", showRes);
        resTimer = setInterval(showRes, 1000);
        var track = s.getVideoTracks()[0];
        msg("wct-msg", "摄像头已开启" + (track && track.label ? "：" + track.label : "") + "。画面只在本页显示。", "ok");
      })["catch"](function () {
        msg("wct-msg", "摄像头权限被拒绝或没有可用摄像头。请在浏览器权限设置里允许摄像头后重试。", "err");
      });
    },
    snap: function () {
      if (!stream || !video.videoWidth) { msg("wct-msg", "请先开启摄像头。", "err"); return; }
      var cv = document.createElement("canvas");
      cv.width = video.videoWidth; cv.height = video.videoHeight;
      cv.getContext("2d").drawImage(video, 0, 0);
      cv.toBlob(function (blob) {
        if (!blob) { msg("wct-msg", "拍照失败，请重试。", "err"); return; }
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "webcam-" + cv.width + "x" + cv.height + ".png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        msg("wct-msg", "已拍照并下载 " + cv.width + " × " + cv.height + " px。", "ok");
      }, "image/png");
    },
    stop: function () { stopAll(false); }
  });
}

/* ---------- B7. 电子签名 ---------- */
function signaturePadApp() {
  var cv = el("sig-cv"), ctx = cv.getContext("2d");
  var drawing = false, last = null, hasInk = false;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * cv.width / r.width,
      y: (e.clientY - r.top) * cv.height / r.height
    };
  }
  cv.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    drawing = true; last = pos(e);
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
    ctx.fillStyle = val("sig-color") || "#111111";
    ctx.beginPath();
    ctx.arc(last.x, last.y, Number(val("sig-width")) / 2, 0, Math.PI * 2);
    ctx.fill();
    hasInk = true;
  });
  cv.addEventListener("pointermove", function (e) {
    if (!drawing || !last) return;
    e.preventDefault();
    var p = pos(e);
    var base = Number(val("sig-width")) || 2.5;
    var pressure = (e.pointerType === "pen" && e.pressure > 0) ? e.pressure : 0.5;
    ctx.strokeStyle = val("sig-color") || "#111111";
    ctx.lineWidth = Math.max(0.5, base * (0.4 + pressure * 1.2));
    ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last = p; hasInk = true;
  });
  function endDraw() { drawing = false; last = null; }
  cv.addEventListener("pointerup", endDraw);
  cv.addEventListener("pointercancel", endDraw);
  cv.addEventListener("pointerleave", endDraw);
  bindActions(host, {
    clear: function () {
      ctx.clearRect(0, 0, cv.width, cv.height);
      hasInk = false;
      msg("sig-msg", "已清空，重新签名吧。", "ok");
    },
    download: function () {
      if (!hasInk) { msg("sig-msg", "请先在框里签名，再下载。", "err"); return; }
      cv.toBlob(function (blob) {
        if (!blob) { msg("sig-msg", "生成失败，请重试。", "err"); return; }
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "signature.png";
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        msg("sig-msg", "已下载透明背景签名 PNG。", "ok");
      }, "image/png");
    }
  });
}

/* ---------- B8. Lorem Ipsum 生成器 ---------- */
function loremIpsumApp() {
  var EN = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi architecto beatae vitae dicta explicabo nemo enim ipsam voluptatem quia voluptas aspernatur odit aut fugit consequuntur magni dolores eos qui ratione sequi nesciunt neque porro quisquam numquam eius modi tempora incidunt magnam quaerat").split(" ");
  var ZH = [
    "这是一段用于排版占位的示例文字，正式内容确定后替换即可。",
    "在设计稿阶段，先用假文把版式撑起来，能更早发现行距和留白的问题。",
    "标题与正文的层级关系，要靠字号、字重和间距共同建立。",
    "好的排版让读者几乎感觉不到排版的存在，只觉得读起来顺畅。",
    "段落之间留出呼吸感，长文才不会显得拥挤压抑。",
    "图片与文字的比例决定了页面的节奏，图文混排时尤其要注意。",
    "移动端阅读已经成为主流，字号和行高要为小屏幕做优化。",
    "占位文字的长度最好接近真实内容，避免上线后版式被撑变形。",
    "色彩、字体与间距构成视觉系统，三者保持一致页面才显得专业。",
    "留白不是浪费空间，而是引导视线、突出重点的重要手段。"
  ];
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function enSentence() {
    var n = 6 + Math.floor(Math.random() * 10), words = [], i;
    for (i = 0; i < n; i++) words.push(pick(EN));
    var s = words.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1) + ".";
  }
  function enParagraph() {
    var n = 4 + Math.floor(Math.random() * 4), out = [], i;
    for (i = 0; i < n; i++) out.push(enSentence());
    return out.join(" ");
  }
  function zhParagraph() {
    var n = 4 + Math.floor(Math.random() * 4), out = [], i;
    for (i = 0; i < n; i++) out.push(pick(ZH));
    return out.join("");
  }
  bindActions(host, {
    gen: function () {
      var lang = val("li-lang"), unit = val("li-unit");
      var num = Math.round(Number(val("li-num")));
      if (!(num > 0)) { msg("li-msg", "数量要大于 0。", "err"); return; }
      if (num > 200) num = 200;
      var out = "", i;
      if (unit === "w") {
        if (lang === "zh") {
          var pool = ZH.join("").replace(/[，。、；：]/g, "");
          var chars = [];
          for (i = 0; i < num; i++) chars.push(pool.charAt(Math.floor(Math.random() * pool.length)));
          out = chars.join("");
        } else {
          var words = [];
          for (i = 0; i < num; i++) words.push(pick(EN));
          out = words.join(" ");
          out = out.charAt(0).toUpperCase() + out.slice(1);
        }
      } else if (unit === "s") {
        var sents = [];
        for (i = 0; i < num; i++) sents.push(lang === "zh" ? pick(ZH) : enSentence());
        out = lang === "zh" ? sents.join("") : sents.join(" ");
      } else {
        var paras = [];
        for (i = 0; i < num; i++) paras.push(lang === "zh" ? zhParagraph() : enParagraph());
        if (lang === "en" && num >= 1) paras[0] = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. " + paras[0];
        out = paras.join("\n\n");
      }
      setVal("li-out", out);
      msg("li-msg", "已生成 " + out.length + " 个字符。", "ok");
    }
  });
}

/* ---------- B9. URL Slug 生成器 ---------- */
function slugGeneratorApp() {
  function toSlug(line, keepCjk, sep) {
    var s = String(line).toLowerCase().trim();
    if (s.normalize) s = s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    s = s.replace(/['’]/g, "");
    if (keepCjk) {
      s = s.replace(/[^a-z0-9一-鿿぀-ヿ가-힯]+/g, sep);
    } else {
      s = s.replace(/[^a-z0-9]+/g, sep);
    }
    var escSep = sep === "-" ? "\\-" : "_";
    s = s.replace(new RegExp("^" + escSep + "+|" + escSep + "+$", "g"), "");
    s = s.replace(new RegExp(escSep + "{2,}", "g"), sep);
    return s;
  }
  bindActions(host, {
    gen: function () {
      var input = val("slg-in");
      if (!input.trim()) { msg("slg-msg", "请先输入标题，每行一个。", "err"); setVal("slg-out", ""); return; }
      var keepCjk = val("slg-cjk") === "keep", sep = val("slg-sep") || "-";
      var lines = input.split(/\r?\n/);
      var empty = 0;
      var out = lines.map(function (line) {
        if (!line.trim()) return "";
        var slug = toSlug(line, keepCjk, sep);
        if (!slug) empty++;
        return slug;
      });
      setVal("slg-out", out.join("\n"));
      if (empty > 0) {
        msg("slg-msg", "有 " + empty + " 行生成结果为空（纯中文标题移除中文后无内容），建议补英文关键词或改选「保留」中文。", "err");
      } else {
        msg("slg-msg", "已生成 " + out.filter(function (x) { return x; }).length + " 个 slug。", "ok");
      }
    }
  });
}

/* ---------- B10. 文本行排序 ---------- */
function sortLinesApp() {
  bindActions(host, {
    run: function () {
      var input = val("srt-in");
      if (!input.trim()) { msg("srt-msg", "请先粘贴要处理的文本，每行一条。", "err"); setVal("srt-out", ""); return; }
      var lines = input.split(/\r?\n/);
      var before = lines.length;
      if (el("srt-trim").checked) lines = lines.map(function (s) { return s.trim(); });
      if (el("srt-blank").checked) lines = lines.filter(function (s) { return s !== ""; });
      if (el("srt-dedupe").checked) {
        var seen = {};
        lines = lines.filter(function (s) {
          if (seen[s]) return false;
          seen[s] = 1; return true;
        });
      }
      var mode = val("srt-mode");
      var collator = null;
      try { collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }); } catch (e) {}
      function cmp(a, b) { return collator ? collator.compare(a, b) : (a < b ? -1 : (a > b ? 1 : 0)); }
      if (mode === "asc") lines.sort(cmp);
      else if (mode === "desc") lines.sort(function (a, b) { return cmp(b, a); });
      else if (mode === "len-asc") lines.sort(function (a, b) { return a.length - b.length || cmp(a, b); });
      else if (mode === "len-desc") lines.sort(function (a, b) { return b.length - a.length || cmp(a, b); });
      else if (mode === "reverse") lines.reverse();
      else if (mode === "shuffle") {
        for (var i = lines.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = lines[i]; lines[i] = lines[j]; lines[j] = tmp;
        }
      }
      setVal("srt-out", lines.join("\n"));
      msg("srt-msg", "处理完成：" + before + " 行 → " + lines.length + " 行。", "ok");
    }
  });
}

/* 批次 C：文本与生活计算类 10 个工具 handler（片段，插入 online.js 的 IIFE 内）
 * find-and-replace      -> findReplaceApp
 * morse-code-translator -> morseApp
 * unit-converter        -> unitConverterApp
 * age-calculator        -> ageApp
 * bmi-calculator        -> bmiApp
 * percentage-calculator -> percentageApp
 * loan-calculator       -> loanApp
 * date-calculator       -> dateCalcApp
 * pomodoro-timer        -> pomodoroApp
 * typing-speed-test     -> typingApp
 * 依赖 helper: el, val, setVal, qsa, esc, msg, bindActions, row2, LANG, host
 */

/* ---------- C1. 查找替换 ---------- */
function findReplaceApp() {
  function run() {
    var text = val("fr-in"), find = val("fr-find"), rep = val("fr-rep");
    if (!text) { msg("fr-msg", LANG === "zh" ? "请先输入文本" : "Enter some text first", "err"); return; }
    if (!find) { msg("fr-msg", LANG === "zh" ? "查找内容不能为空" : "Find text cannot be empty", "err"); return; }
    var useRe = el("fr-regex").checked, cs = el("fr-case").checked, word = el("fr-word").checked;
    var pattern = useRe ? find : find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (word) pattern = "\\b(?:" + pattern + ")\\b";
    var re;
    try { re = new RegExp(pattern, "g" + (cs ? "" : "i")); }
    catch (e) { msg("fr-msg", (LANG === "zh" ? "正则表达式有误：" : "Invalid regex: ") + e.message, "err"); return; }
    var count = 0;
    var out = text.replace(re, function () {
      count++;
      if (!useRe) return rep;
      /* 正则模式支持 $1..$9 与 $$ 引用 */
      var args = arguments, whole = args[0];
      return rep.replace(/\$(\$|\d)/g, function (m, g) {
        if (g === "$") return "$";
        var v = args[Number(g)];
        return v == null ? "" : v;
      }) || (rep === "" ? "" : whole && "");
    });
    setVal("fr-out", out);
    if (count === 0) msg("fr-msg", LANG === "zh" ? "没有找到匹配内容" : "No matches found", "err");
    else msg("fr-msg", (LANG === "zh" ? "共替换 " + count + " 处" : count + " replacement(s) made"), "ok");
  }
  bindActions(host, {
    replace: run,
    clear: function () { setVal("fr-in", ""); setVal("fr-out", ""); msg("fr-msg", ""); }
  });
}

/* ---------- C2. 摩尔斯电码 ---------- */
function morseApp() {
  var MAP = {
    A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....",
    I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.",
    Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
    Y: "-.--", Z: "--..",
    "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....",
    "6": "-....", "7": "--...", "8": "---..", "9": "----.", "0": "-----",
    ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--",
    "/": "-..-.", "(": "-.--.", ")": "-.--.-", "&": ".-...", ":": "---...",
    ";": "-.-.-.", "=": "-...-", "+": ".-.-.", "-": "-....-", "_": "..--.-",
    "\"": ".-..-.", "@": ".--.-."
  };
  var REV = {}, k;
  for (k in MAP) REV[MAP[k]] = k;
  var ctx = null, nodes = [], playing = false;

  function encode() {
    var text = val("mc-in").toUpperCase();
    if (!text.trim()) { msg("mc-msg", LANG === "zh" ? "请先输入文本" : "Enter text first", "err"); return; }
    var skipped = [], words = text.split(/\s+/), out = [];
    words.forEach(function (w) {
      var codes = [];
      w.split("").forEach(function (ch) {
        if (MAP[ch]) codes.push(MAP[ch]); else skipped.push(ch);
      });
      if (codes.length) out.push(codes.join(" "));
    });
    setVal("mc-out", out.join(" / "));
    msg("mc-msg", skipped.length
      ? (LANG === "zh" ? "已跳过不支持的字符：" : "Skipped unsupported: ") + skipped.join(" ")
      : "OK", skipped.length ? "err" : "ok");
  }
  function decode() {
    var text = val("mc-in").trim();
    if (!text) { msg("mc-msg", LANG === "zh" ? "请先输入电码" : "Enter Morse code first", "err"); return; }
    var bad = [], out = text.split(/\s*\/\s*/).map(function (w) {
      return w.split(/\s+/).map(function (c) {
        if (!c) return "";
        if (REV[c]) return REV[c];
        bad.push(c); return "�";
      }).join("");
    }).join(" ");
    setVal("mc-out", out);
    msg("mc-msg", bad.length
      ? (LANG === "zh" ? "无法识别的电码：" : "Unrecognized code: ") + bad.join(" ")
      : "OK", bad.length ? "err" : "ok");
  }
  function stop() {
    nodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
    nodes = []; playing = false;
  }
  function play() {
    stop();
    var code = val("mc-out");
    if (!/^[.\-\/ ]+$/.test(code.trim())) {
      /* 结果框不是电码时，先把输入当文本编码再播 */
      encode(); code = val("mc-out");
    }
    if (!code.trim()) { msg("mc-msg", LANG === "zh" ? "没有可播放的电码" : "Nothing to play", "err"); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { msg("mc-msg", LANG === "zh" ? "此浏览器不支持 WebAudio" : "WebAudio not supported", "err"); return; }
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    var unit = 0.09, t = ctx.currentTime + 0.05;
    code.split("").forEach(function (ch) {
      if (ch === "." || ch === "-") {
        var dur = ch === "." ? unit : unit * 3;
        var osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.frequency.value = 600; osc.type = "sine";
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
        gain.gain.setValueAtTime(0.25, t + dur - 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
        nodes.push(osc);
        t += dur + unit;
      } else if (ch === " ") { t += unit * 2; }
      else if (ch === "/") { t += unit * 4; }
    });
    playing = true;
    msg("mc-msg", LANG === "zh" ? "播放中…" : "Playing…", "ok");
    var total = (t - ctx.currentTime) * 1000;
    setTimeout(function () { if (playing) { playing = false; msg("mc-msg", "OK", "ok"); } }, total);
  }
  bindActions(host, { encode: encode, decode: decode, play: play, stop: function () { stop(); msg("mc-msg", LANG === "zh" ? "已停止" : "Stopped"); } });
}

/* ---------- C3. 单位换算 ---------- */
function unitConverterApp() {
  var CATS = {
    length: { base: "m", units: [
      ["mm", "毫米 mm", 0.001], ["cm", "厘米 cm", 0.01], ["m", "米 m", 1],
      ["km", "千米 km", 1000], ["in", "英寸 in", 0.0254], ["ft", "英尺 ft", 0.3048],
      ["yd", "码 yd", 0.9144], ["mi", "英里 mi", 1609.344], ["nmi", "海里", 1852]] },
    weight: { base: "kg", units: [
      ["mg", "毫克 mg", 0.000001], ["g", "克 g", 0.001], ["kg", "千克 kg", 1],
      ["t", "吨 t", 1000], ["oz", "盎司 oz", 0.028349523125],
      ["lb", "磅 lb", 0.45359237], ["jin", "斤", 0.5]] },
    temp: { temp: true, units: [["c", "摄氏度 °C"], ["f", "华氏度 °F"], ["k", "开尔文 K"]] },
    area: { base: "m2", units: [
      ["mm2", "平方毫米 mm²", 0.000001], ["cm2", "平方厘米 cm²", 0.0001],
      ["m2", "平方米 m²", 1], ["ha", "公顷 ha", 10000], ["km2", "平方千米 km²", 1000000],
      ["acre", "英亩 acre", 4046.8564224], ["ft2", "平方英尺 ft²", 0.09290304],
      ["mu", "亩", 666.6666667]] },
    volume: { base: "l", units: [
      ["ml", "毫升 mL", 0.001], ["l", "升 L", 1], ["m3", "立方米 m³", 1000],
      ["tsp", "茶匙 tsp", 0.00492892159375], ["tbsp", "汤匙 tbsp", 0.01478676478125],
      ["cup", "杯 cup", 0.2365882365], ["floz", "液体盎司 fl oz", 0.0295735295625],
      ["gal", "加仑 gal", 3.785411784]] },
    speed: { base: "ms", units: [
      ["ms", "米/秒 m/s", 1], ["kmh", "千米/时 km/h", 0.2777777778],
      ["mph", "英里/时 mph", 0.44704], ["kn", "节 kn", 0.5144444444],
      ["mach", "马赫 Mach", 343]] },
    data: { base: "b", units: [
      ["bit", "比特 bit", 0.125], ["b", "字节 B", 1], ["kb", "KB", 1024],
      ["mb", "MB", 1048576], ["gb", "GB", 1073741824], ["tb", "TB", 1099511627776]] }
  };
  function fmt(n) {
    if (!isFinite(n)) return "";
    if (n === 0) return "0";
    var a = Math.abs(n);
    if (a >= 1e12 || a < 1e-6) return n.toExponential(6).replace(/\.?0+e/, "e");
    return String(Math.round(n * 1e8) / 1e8);
  }
  function toBase(cat, unit, v) {
    if (cat.temp) return unit === "c" ? v : unit === "f" ? (v - 32) * 5 / 9 : v - 273.15;
    for (var i = 0; i < cat.units.length; i++) if (cat.units[i][0] === unit) return v * cat.units[i][2];
    return NaN;
  }
  function fromBase(cat, unit, v) {
    if (cat.temp) return unit === "c" ? v : unit === "f" ? v * 9 / 5 + 32 : v + 273.15;
    for (var i = 0; i < cat.units.length; i++) if (cat.units[i][0] === unit) return v / cat.units[i][2];
    return NaN;
  }
  function fillUnits() {
    var cat = CATS[val("uc-cat")] || CATS.length;
    var opts = cat.units.map(function (u) {
      return '<option value="' + u[0] + '">' + esc(u[1]) + "</option>";
    }).join("");
    el("uc-from").innerHTML = opts;
    el("uc-to").innerHTML = opts;
    el("uc-from").selectedIndex = Math.min(2, cat.units.length - 1);
    el("uc-to").selectedIndex = Math.min(3, cat.units.length - 1);
    convert("a");
  }
  function convert(side) {
    var cat = CATS[val("uc-cat")] || CATS.length;
    var srcId = side === "a" ? "uc-a" : "uc-b";
    var dstId = side === "a" ? "uc-b" : "uc-a";
    var srcUnit = side === "a" ? val("uc-from") : val("uc-to");
    var dstUnit = side === "a" ? val("uc-to") : val("uc-from");
    var raw = val(srcId).trim();
    if (raw === "" || isNaN(Number(raw))) {
      setVal(dstId, ""); el("uc-list").innerHTML = "";
      msg("uc-msg", raw === "" ? "" : (LANG === "zh" ? "请输入有效数字" : "Enter a valid number"), raw === "" ? "" : "err");
      return;
    }
    msg("uc-msg", "");
    var base = toBase(cat, srcUnit, Number(raw));
    setVal(dstId, fmt(fromBase(cat, dstUnit, base)));
    el("uc-list").innerHTML = cat.units.map(function (u) {
      return row2(u[1], fmt(fromBase(cat, u[0], base)));
    }).join("");
  }
  el("uc-cat").addEventListener("change", fillUnits);
  el("uc-from").addEventListener("change", function () { convert("a"); });
  el("uc-to").addEventListener("change", function () { convert("a"); });
  el("uc-a").addEventListener("input", function () { convert("a"); });
  el("uc-b").addEventListener("input", function () { convert("b"); });
  fillUnits();
}

/* ---------- C4. 年龄计算器 ---------- */
function ageApp() {
  var ZODIAC = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];
  var ZODIAC_EN = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  var SIGNS = [
    [1, 19, "摩羯座", "Capricorn"], [2, 18, "水瓶座", "Aquarius"], [3, 20, "双鱼座", "Pisces"],
    [4, 19, "白羊座", "Aries"], [5, 20, "金牛座", "Taurus"], [6, 21, "双子座", "Gemini"],
    [7, 22, "巨蟹座", "Cancer"], [8, 22, "狮子座", "Leo"], [9, 22, "处女座", "Virgo"],
    [10, 23, "天秤座", "Libra"], [11, 22, "天蝎座", "Scorpio"], [12, 21, "射手座", "Sagittarius"],
    [12, 31, "摩羯座", "Capricorn"]];
  function sign(m, d) {
    for (var i = 0; i < SIGNS.length; i++) {
      if (m < SIGNS[i][0] || (m === SIGNS[i][0] && d <= SIGNS[i][1]))
        return LANG === "zh" ? SIGNS[i][2] : SIGNS[i][3];
    }
    return "";
  }
  function calc() {
    var v = val("age-birth");
    if (!v) { msg("age-msg", LANG === "zh" ? "请选择出生日期" : "Pick a birth date", "err"); return; }
    var p = v.split("-"), birth = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var now = new Date(); now.setHours(0, 0, 0, 0);
    if (isNaN(birth.getTime()) || birth > now) {
      msg("age-msg", LANG === "zh" ? "出生日期不能晚于今天" : "Birth date cannot be in the future", "err");
      el("age-out").innerHTML = ""; return;
    }
    msg("age-msg", "");
    var y = now.getFullYear() - birth.getFullYear();
    var m = now.getMonth() - birth.getMonth();
    var d = now.getDate() - birth.getDate();
    if (d < 0) {
      m--;
      d += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }
    if (m < 0) { y--; m += 12; }
    var totalDays = Math.round((now - birth) / 86400000);
    var next = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
    if (next < now) next = new Date(now.getFullYear() + 1, birth.getMonth(), birth.getDate());
    var toNext = Math.round((next - now) / 86400000);
    var zh = LANG === "zh";
    el("age-out").innerHTML =
      row2(zh ? "精确年龄" : "Exact age", zh ? y + " 岁 " + m + " 个月 " + d + " 天" : y + "y " + m + "m " + d + "d") +
      row2(zh ? "总天数" : "Days lived", totalDays.toLocaleString() + (zh ? " 天" : " days")) +
      row2(zh ? "总周数" : "Weeks lived", Math.floor(totalDays / 7).toLocaleString() + (zh ? " 周" : " weeks")) +
      row2(zh ? "下一个生日" : "Next birthday",
        next.getFullYear() + "-" + (next.getMonth() + 1) + "-" + next.getDate() +
        (toNext === 0 ? (zh ? "（就是今天，生日快乐！）" : " (today — happy birthday!)")
                     : (zh ? "（还有 " + toNext + " 天）" : " (in " + toNext + " days)"))) +
      row2(zh ? "生肖" : "Chinese zodiac",
        (zh ? ZODIAC : ZODIAC_EN)[((birth.getFullYear() - 4) % 12 + 12) % 12]) +
      row2(zh ? "星座" : "Star sign", sign(birth.getMonth() + 1, birth.getDate()));
  }
  bindActions(host, { calc: calc });
  el("age-birth").addEventListener("change", calc);
}

/* ---------- C5. BMI 计算器 ---------- */
function bmiApp() {
  function labels() {
    var imp = val("bmi-unit") === "imperial";
    el("bmi-hlabel").textContent = imp ? "身高 (in 英寸)" : "身高 (cm)";
    el("bmi-wlabel").textContent = imp ? "体重 (lb 磅)" : "体重 (kg)";
    el("bmi-h").placeholder = imp ? "如 67" : "如 170";
    el("bmi-w").placeholder = imp ? "如 143" : "如 65";
  }
  function calc() {
    var imp = val("bmi-unit") === "imperial";
    var h = Number(val("bmi-h")), w = Number(val("bmi-w"));
    if (!(h > 0) || !(w > 0)) {
      msg("bmi-msg", LANG === "zh" ? "请输入有效的身高和体重" : "Enter valid height and weight", "err");
      el("bmi-out").innerHTML = ""; return;
    }
    var hm = imp ? h * 0.0254 : h / 100;
    var wk = imp ? w * 0.45359237 : w;
    if (hm < 0.5 || hm > 2.8 || wk < 10 || wk > 500) {
      msg("bmi-msg", LANG === "zh" ? "数值看起来不太对，请检查单位" : "Those numbers look off — check the units", "err");
      return;
    }
    msg("bmi-msg", "");
    var bmi = wk / (hm * hm);
    var zh = LANG === "zh", cat, advice;
    if (bmi < 18.5) { cat = zh ? "偏瘦" : "Underweight"; advice = zh ? "可以适当增重，注意营养均衡" : "Consider gaining a little weight with a balanced diet"; }
    else if (bmi < 24) { cat = zh ? "正常" : "Healthy"; advice = zh ? "保持现在的习惯就好" : "Keep doing what you are doing"; }
    else if (bmi < 28) { cat = zh ? "超重" : "Overweight"; advice = zh ? "适当控制饮食、增加运动" : "Watch portions and move more"; }
    else { cat = zh ? "肥胖" : "Obese"; advice = zh ? "建议制定减重计划，必要时咨询医生" : "Consider a weight-loss plan and medical advice"; }
    var lo = 18.5 * hm * hm, hi = 23.9 * hm * hm;
    var range = imp
      ? (lo / 0.45359237).toFixed(1) + " – " + (hi / 0.45359237).toFixed(1) + " lb"
      : lo.toFixed(1) + " – " + hi.toFixed(1) + " kg";
    el("bmi-out").innerHTML =
      row2("BMI", bmi.toFixed(1)) +
      row2(zh ? "健康区间" : "Category", cat + "（" + advice + "）") +
      row2(zh ? "健康体重范围" : "Healthy weight range", range) +
      row2(zh ? "划分标准" : "Standard", zh ? "中国成人：<18.5 偏瘦 / 18.5–23.9 正常 / 24–27.9 超重 / ≥28 肥胖"
                                             : "Chinese adult ranges: <18.5 / 18.5–23.9 / 24–27.9 / ≥28");
  }
  bindActions(host, { calc: calc });
  el("bmi-unit").addEventListener("change", labels);
  el("bmi-h").addEventListener("input", calc);
  el("bmi-w").addEventListener("input", calc);
  labels();
}

/* ---------- C6. 百分比计算器 ---------- */
function percentageApp() {
  function fmt(n) {
    if (!isFinite(n)) return "?";
    return String(Math.round(n * 10000) / 10000);
  }
  function num(id) {
    var v = val(id).trim();
    return v === "" ? NaN : Number(v);
  }
  function run() {
    var a1 = num("pct-a1"), a2 = num("pct-a2");
    var b1 = num("pct-b1"), b2 = num("pct-b2");
    var c1 = num("pct-c1"), c2 = num("pct-c2");
    el("pct-aout").textContent = isNaN(a1) || isNaN(a2) ? "?" : fmt(a1 * a2 / 100);
    el("pct-bout").textContent = isNaN(b1) || isNaN(b2) || b2 === 0 ? "? %" : fmt(b1 / b2 * 100) + " %";
    if (isNaN(c1) || isNaN(c2) || c1 === 0) el("pct-cout").textContent = "? %";
    else {
      var ch = (c2 - c1) / Math.abs(c1) * 100;
      el("pct-cout").textContent = (ch > 0 ? "+" : "") + fmt(ch) + " %";
    }
    var divZero = (b2 === 0 && !isNaN(b1)) || (c1 === 0 && !isNaN(c2));
    msg("pct-msg", divZero ? (LANG === "zh" ? "除数不能为 0" : "Cannot divide by zero") : "", divZero ? "err" : "");
  }
  ["pct-a1", "pct-a2", "pct-b1", "pct-b2", "pct-c1", "pct-c2"].forEach(function (id) {
    el(id).addEventListener("input", run);
  });
  run();
}

/* ---------- C7. 贷款计算器 ---------- */
function loanApp() {
  function money(n) {
    return n.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function calc() {
    var amt = Number(val("loan-amt")), rate = Number(val("loan-rate")), months = Math.round(Number(val("loan-months")));
    if (!(amt > 0) || !(months > 0) || isNaN(rate) || rate < 0) {
      msg("loan-msg", LANG === "zh" ? "请输入有效的金额、利率和期限" : "Enter valid amount, rate and term", "err");
      el("loan-out").innerHTML = ""; return;
    }
    msg("loan-msg", "");
    var r = rate / 100 / 12, zh = LANG === "zh";
    /* 等额本息 */
    var payPI = r === 0 ? amt / months : amt * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    var totalPI = payPI * months, intPI = totalPI - amt;
    /* 等额本金 */
    var principal = amt / months;
    var firstPP = principal + amt * r;
    var lastPP = principal + principal * r;
    var intPP = r * amt * (months + 1) / 2;
    var totalPP = amt + intPP;
    el("loan-out").innerHTML =
      row2(zh ? "等额本息 · 每月还款" : "Equal installment · monthly", money(payPI) + (zh ? " 元" : "")) +
      row2(zh ? "等额本息 · 总利息" : "Equal installment · interest", money(intPI) + (zh ? " 元" : "")) +
      row2(zh ? "等额本息 · 总还款" : "Equal installment · total", money(totalPI) + (zh ? " 元" : "")) +
      row2(zh ? "等额本金 · 首月还款" : "Equal principal · first month", money(firstPP) + (zh ? " 元" : "")) +
      row2(zh ? "等额本金 · 末月还款" : "Equal principal · last month", money(lastPP) + (zh ? " 元" : "")) +
      row2(zh ? "等额本金 · 每月递减" : "Equal principal · monthly drop", money(principal * r) + (zh ? " 元" : "")) +
      row2(zh ? "等额本金 · 总利息" : "Equal principal · interest", money(intPP) + (zh ? " 元" : "")) +
      row2(zh ? "等额本金 · 总还款" : "Equal principal · total", money(totalPP) + (zh ? " 元" : "")) +
      row2(zh ? "首月对比" : "First-month comparison",
        zh ? "等额本金首月比等额本息多还 " + money(firstPP - payPI) + " 元，但总利息少 " + money(intPI - intPP) + " 元"
           : "Equal principal costs " + money(firstPP - payPI) + " more in month one, but " + money(intPI - intPP) + " less interest overall");
  }
  bindActions(host, { calc: calc });
  ["loan-amt", "loan-rate", "loan-months"].forEach(function (id) {
    el(id).addEventListener("input", calc);
  });
}

/* ---------- C8. 日期计算器 ---------- */
function dateCalcApp() {
  var WEEK = LANG === "zh" ? ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]
                           : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function parse(id) {
    var v = val(id);
    if (!v) return null;
    var p = v.split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtD(d) {
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate() + "（" + WEEK[d.getDay()] + "）";
  }
  function isWork(d) { var w = d.getDay(); return w !== 0 && w !== 6; }
  function diff() {
    var s = parse("date-start"), e = parse("date-end"), zh = LANG === "zh";
    if (!s || !e) { msg("date-msg", zh ? "请选择开始和结束日期" : "Pick both dates", "err"); return; }
    msg("date-msg", "");
    var days = Math.round((e - s) / 86400000);
    var lo = days >= 0 ? s : e, hi = days >= 0 ? e : s;
    var work = 0, cur = new Date(lo);
    while (cur <= hi) { if (isWork(cur)) work++; cur.setDate(cur.getDate() + 1); }
    var abs = Math.abs(days);
    el("date-out").innerHTML =
      row2(zh ? "相差天数" : "Days apart", abs + (zh ? " 天" : " days") + (days < 0 ? (zh ? "（结束早于开始）" : " (end before start)") : "")) +
      row2(zh ? "折合周数" : "In weeks", Math.floor(abs / 7) + (zh ? " 周 " : "w ") + (abs % 7) + (zh ? " 天" : "d")) +
      row2(zh ? "工作日（含起止）" : "Workdays (inclusive)", work + (zh ? " 天" : " days")) +
      row2(zh ? "开始日期" : "Start", fmtD(s)) +
      row2(zh ? "结束日期" : "End", fmtD(e));
  }
  function add() {
    var base = parse("date-base"), zh = LANG === "zh";
    var n = Number(val("date-n"));
    if (!base) { msg("date-msg", zh ? "请选择基准日期" : "Pick a base date", "err"); return; }
    if (val("date-n").trim() === "" || isNaN(n)) { msg("date-msg", zh ? "请输入要加减的天数" : "Enter the number of days", "err"); return; }
    msg("date-msg", "");
    n = Math.round(n);
    var d = new Date(base);
    if (val("date-mode") === "work") {
      var step = n >= 0 ? 1 : -1, left = Math.abs(n);
      while (left > 0) { d.setDate(d.getDate() + step); if (isWork(d)) left--; }
    } else {
      d.setDate(d.getDate() + n);
    }
    el("date-out").innerHTML =
      row2(zh ? "基准日期" : "Base date", fmtD(base)) +
      row2(zh ? "推算结果" : "Result",
        fmtD(d) + (zh ? "（" + (n >= 0 ? "+" : "") + n + (val("date-mode") === "work" ? " 个工作日" : " 天") + "）"
                      : " (" + (n >= 0 ? "+" : "") + n + (val("date-mode") === "work" ? " workdays" : " days") + ")"));
  }
  bindActions(host, { diff: diff, add: add });
}

/* ---------- C9. 番茄钟 ---------- */
function pomodoroApp() {
  var zh = LANG === "zh";
  var phase = "focus", remain = 25 * 60, timer = null, running = false, rounds = 0;
  var origTitle = document.title;
  function mins(id, dflt) {
    var v = Math.round(Number(val(id)));
    return v > 0 ? Math.min(v, 600) : dflt;
  }
  function clockText() {
    var mm = Math.floor(remain / 60), ss = remain % 60;
    return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
  }
  function render() {
    el("pomo-clock").textContent = clockText();
    el("pomo-phase").textContent = phase === "focus"
      ? (zh ? "🍅 专注时间" : "🍅 Focus time")
      : (zh ? "☕ 休息时间" : "☕ Break time");
    el("pomo-rounds").textContent = zh ? "已完成 " + rounds + " 轮" : rounds + " round(s) done";
    el("pomo-toggle").textContent = running ? (zh ? "暂停" : "Pause")
      : (remain < mins(phase === "focus" ? "pomo-focus" : "pomo-break", 25) * 60
          ? (zh ? "继续" : "Resume") : (zh ? "开始" : "Start"));
    if (running) document.title = clockText() + " · " + (phase === "focus" ? (zh ? "专注" : "Focus") : (zh ? "休息" : "Break"));
  }
  function beep() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var ctx = new AC(), t = ctx.currentTime;
    [880, 880, 1320].forEach(function (f, i) {
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = f; osc.type = "sine";
      gain.gain.setValueAtTime(0.0001, t + i * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.25, t + i * 0.25 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.25 + 0.22);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t + i * 0.25); osc.stop(t + i * 0.25 + 0.25);
    });
  }
  function tick() {
    remain--;
    if (remain <= 0) {
      beep();
      if (phase === "focus") {
        rounds++;
        phase = "break";
        remain = mins("pomo-break", 5) * 60;
        msg("pomo-msg", zh ? "专注完成，休息一下 ☕" : "Focus done — take a break ☕", "ok");
      } else {
        phase = "focus";
        remain = mins("pomo-focus", 25) * 60;
        msg("pomo-msg", zh ? "休息结束，开始下一轮 🍅" : "Break over — next round 🍅", "ok");
      }
    }
    render();
  }
  function toggle() {
    if (running) {
      clearInterval(timer); running = false;
      document.title = origTitle;
    } else {
      if (remain <= 0) remain = mins("pomo-focus", 25) * 60;
      timer = setInterval(tick, 1000); running = true;
      msg("pomo-msg", "");
    }
    render();
  }
  function reset() {
    clearInterval(timer); running = false;
    phase = "focus"; rounds = 0;
    remain = mins("pomo-focus", 25) * 60;
    document.title = origTitle;
    msg("pomo-msg", "");
    render();
  }
  bindActions(host, { toggle: toggle, reset: reset });
  ["pomo-focus", "pomo-break"].forEach(function (id) {
    el(id).addEventListener("change", function () { if (!running) reset(); });
  });
  remain = mins("pomo-focus", 25) * 60;
  render();
}

/* ---------- C10. 打字速度测试 ---------- */
function typingApp() {
  var zh = LANG === "zh";
  var TEXTS = [
    "The quick brown fox jumps over the lazy dog while the sun rises slowly over the quiet hills and the river below begins to sparkle in the morning light.",
    "Good tools disappear into the work. When software is fast, simple and honest, people stop thinking about the tool and start thinking about the idea itself.",
    "She opened the old notebook and found a map drawn in blue ink. Every road on the page led to a place she had promised herself she would visit one day.",
    "Learning to type without looking at the keyboard takes patience, but the reward is freedom: your thoughts can finally move as fast as your fingers allow.",
    "The city woke before dawn. Bakers lit their ovens, buses rolled through empty streets, and somewhere a radio played a song that nobody could quite remember.",
    "Small habits compound quietly. Ten focused minutes every day will carry you further than one heroic effort that you never manage to repeat again."
  ];
  var target = "", startAt = 0, timer = null, finished = false;
  function pick() {
    var next;
    do { next = TEXTS[Math.floor(Math.random() * TEXTS.length)]; } while (next === target && TEXTS.length > 1);
    target = next;
  }
  function stats() {
    var typed = val("type-in");
    var correct = 0;
    for (var i = 0; i < typed.length && i < target.length; i++)
      if (typed[i] === target[i]) correct++;
    var acc = typed.length ? Math.round(correct / typed.length * 100) : 100;
    var mins = startAt ? (Date.now() - startAt) / 60000 : 0;
    var wpm = mins > 0 ? Math.round((correct / 5) / mins) : 0;
    return { typed: typed, correct: correct, acc: acc, wpm: wpm, mins: mins };
  }
  function render() {
    var s = stats(), html = "";
    for (var i = 0; i < target.length; i++) {
      var ch = esc(target[i]);
      if (i < s.typed.length)
        html += '<span style="color:' + (s.typed[i] === target[i] ? "#16a34a" : "#dc2626") +
                (s.typed[i] === target[i] ? "" : ";text-decoration:underline") + '">' + ch + "</span>";
      else if (i === s.typed.length)
        html += '<span style="background:rgba(59,130,246,.25)">' + ch + "</span>";
      else html += ch;
    }
    el("type-text").innerHTML = html;
    el("type-stats").textContent = startAt
      ? (zh ? "速度 " + s.wpm + " WPM · 准确率 " + s.acc + "% · 进度 " +
              Math.min(100, Math.round(s.typed.length / target.length * 100)) + "%"
            : s.wpm + " WPM · " + s.acc + "% accuracy · " +
              Math.min(100, Math.round(s.typed.length / target.length * 100)) + "% done")
      : (zh ? "速度 — WPM · 准确率 —" : "— WPM · — accuracy");
  }
  function reset(newText) {
    if (newText) pick();
    startAt = 0; finished = false;
    clearInterval(timer); timer = null;
    setVal("type-in", "");
    msg("type-msg", "");
    render();
    el("type-in").focus();
  }
  function onInput() {
    if (finished) { setVal("type-in", target); return; }
    var typed = val("type-in");
    if (!startAt && typed.length > 0) {
      startAt = Date.now();
      timer = setInterval(render, 500);
    }
    if (typed.length > target.length) setVal("type-in", typed.slice(0, target.length));
    render();
    if (val("type-in").length >= target.length) {
      finished = true;
      clearInterval(timer); timer = null;
      var s = stats();
      var secs = Math.round(s.mins * 60);
      var level = s.wpm >= 70 ? (zh ? "非常快，专业水准！" : "Very fast — professional level!")
        : s.wpm >= 50 ? (zh ? "高于平均，很不错" : "Above average, nice work")
        : s.wpm >= 35 ? (zh ? "接近平均水平" : "Around average")
        : (zh ? "继续练习，速度会涨上来的" : "Keep practicing, speed will come");
      msg("type-msg",
        (zh ? "完成！速度 " + s.wpm + " WPM · 准确率 " + s.acc + "% · 用时 " + secs + " 秒 · " + level
            : "Done! " + s.wpm + " WPM · " + s.acc + "% accuracy · " + secs + "s · " + level), "ok");
      render();
    }
  }
  el("type-in").addEventListener("input", onInput);
  el("type-in").addEventListener("paste", function (e) {
    e.preventDefault();
    msg("type-msg", zh ? "不能粘贴，亲手打才算数 ⌨️" : "No pasting — type it yourself ⌨️", "err");
  });
  bindActions(host, {
    "new": function () { reset(true); },
    restart: function () { reset(false); }
  });
  pick();
  render();
}


  var APPS = {
    "json-format": jsonFormat, "base64": base64App, "hash": hashApp, "timestamp": timestampApp,
    "image-compress": imageCompressApp, "color": colorApp, "case-convert": caseApp,
    "password": passwordApp, "url-encode": urlApp, "diff": diffApp,
    "markdown": markdownApp, "regex": regexApp, "word-count": wordCountApp, "text-tools": textToolsApp,
    "jwt": jwtApp, "number-base": numberBaseApp, "escape": escapeApp, "csv-json": csvJsonApp,
    "image-convert": imageConvertApp, "cron": cronApp,
    "qr-code-generator": qrCodeApp, "uuid-generator": uuidApp, "yaml-json-converter": yamlJsonApp, "xml-formatter": xmlApp, "sql-formatter": sqlApp, "subnet-calculator": subnetApp, "meta-tag-generator": metaTagApp, "robots-txt-generator": robotsApp, "css-gradient-generator": gradientApp, "box-shadow-generator": boxShadowApp, "image-resizer": imageResizerApp, "image-cropper": imageCropperApp, "favicon-generator": faviconGeneratorApp, "exif-viewer": exifViewerApp, "audio-recorder": audioRecorderApp, "webcam-test": webcamTestApp, "signature-pad": signaturePadApp, "lorem-ipsum-generator": loremIpsumApp, "slug-generator": slugGeneratorApp, "sort-lines": sortLinesApp, "find-and-replace": findReplaceApp, "morse-code-translator": morseApp, "unit-converter": unitConverterApp, "age-calculator": ageApp, "bmi-calculator": bmiApp, "percentage-calculator": percentageApp, "loan-calculator": loanApp, "date-calculator": dateCalcApp, "pomodoro-timer": pomodoroApp, "typing-speed-test": typingApp
  };
  if (APPS[kind]) APPS[kind]();
  bindCopy(host);
})();
