/* 赞助位注入与可见曝光上报（支持 home_banner / homepage / category / tool_sidebar）
   没有生效赞助时容器保持 hidden，页面不留空位；曝光通过 IntersectionObserver 可见后 sendBeacon 上报。 */
(function () {
  "use strict";
  var boxes = document.querySelectorAll(".sponsor-block");
  if (!boxes.length || !window.fetch) return;
  var lang = window.__LANG__ || "zh";
  var reported = {};

  function sendImp(id, slot) {
    var key = id + ":" + slot;
    if (reported[key]) return;
    reported[key] = true;
    var payload = "sponsor_id=" + encodeURIComponent(id) +
      "&slot=" + encodeURIComponent(slot) +
      "&lang=" + encodeURIComponent(lang) +
      "&page=" + encodeURIComponent(location.pathname || "/");
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([payload], { type: "application/x-www-form-urlencoded" });
        navigator.sendBeacon("/api/sponsor-imp.php", blob);
      } else {
        fetch("/api/sponsor-imp.php", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: payload,
          keepalive: true,
          credentials: "omit"
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function observeCards(root) {
    var cards = root.querySelectorAll("[data-sponsor-id]");
    if (!cards.length) return;
    if (typeof IntersectionObserver !== "function") {
      Array.prototype.forEach.call(cards, function (el) {
        sendImp(el.getAttribute("data-sponsor-id"), el.getAttribute("data-sponsor-slot") || "");
      });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (ent) {
        if (ent.isIntersecting && ent.intersectionRatio >= 0.3) {
          var el = ent.target;
          sendImp(el.getAttribute("data-sponsor-id"), el.getAttribute("data-sponsor-slot") || "");
          io.unobserve(el);
        }
      });
    }, { threshold: 0.3 });
    Array.prototype.forEach.call(cards, function (el) { io.observe(el); });
  }

  Array.prototype.forEach.call(boxes, function (box) {
    var slot = box.getAttribute("data-slot");
    if (!slot) return;
    var cat = box.getAttribute("data-category") || "";
    var url = "/api/slots.php?slot=" + encodeURIComponent(slot) + "&lang=" + encodeURIComponent(lang) +
      (cat ? "&category=" + encodeURIComponent(cat) : "");
    fetch(url, { credentials: "omit" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !j.html) return;
        var grid = box.querySelector(".grid");
        if (!grid) return;
        grid.innerHTML = j.html;
        box.hidden = false;
        observeCards(grid);
      })
      .catch(function () {});
  });
})();
