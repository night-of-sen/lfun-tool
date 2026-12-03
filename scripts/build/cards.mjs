import { LANG_COLORS, PLATFORM_LABELS, esc, fmtStars, sceneKey, toolPath } from "./config.mjs";

// 精简卡片组件：去除每张卡重复 1,748 次的内联分享 SVG，卡片体积降低 75%+，层次更清晰
export function card(ctx, t, lang) {
  const L = ctx.T[lang];
  const color = LANG_COLORS[t.language] || "#8b949e";
  const owner = t.repo ? t.repo.split("/")[0] : "";
  const initial = (t.name || "?").charAt(0);
  const tier = ctx.deployTier(t);
  const a = ctx.primaryAction(t, lang);

  let badges = "";
  if (t.approved) badges += '<span class="badge community">' + esc(L.communityBadge) + "</span>";
  if (ctx.affiliateOf(t)) badges += '<span class="badge sponsored">' + esc(L.sponsored) + "</span>";
  if (t.archived) badges += '<span class="badge">' + esc(L.archived) + "</span>";
  if (t.caution) badges += '<span class="badge warn">' + esc((L.cautions || {})[t.caution] || t.caution) + "</span>";

  const avatar = t.screenshot_url
    ? '<img class="icon" src="' + esc(t.screenshot_url) + '" alt="" loading="lazy" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
    : (owner
      ? '<img class="icon" src="https://github.com/' + esc(owner) + '.png?size=96" alt="" loading="lazy" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
      : '<span class="icon icon-fallback">' + esc(initial) + "</span>");

  const priceLbl = ctx.priceLabelOf(t, lang);
  const shownTags = (t.tags || []).slice(0, 3);
  const tagsHtml = shownTags.map((x) => '<span class="tag">' + esc(ctx.tagLabel(lang, x)) + "</span>").join("");

  const primaryBtn = a.url
    ? '<a class="btn-primary btn-sm" href="' + esc(a.url) + '" target="_blank" rel="' + ctx.outRel(t) + '">' + esc(a.label) + "</a>"
    : '<span class="btn-secondary btn-sm is-muted">' + esc(a.label) + "</span>";
  const repoBtn = t.repo
    ? '<a class="btn-secondary btn-sm" href="https://github.com/' + esc(t.repo) + '" target="_blank" rel="noopener">' + esc(L.btnRepo) + "</a>"
    : "";

  const starsStat = t.repo
    ? '<span class="stat" title="' + esc(L.specStars) + '">★ <span class="star-n">' + fmtStars(t.stars) + "</span></span>"
    : "";
  const langStat = t.language
    ? '<span class="stat"><i class="lang-dot" style="background:' + color + '"></i>' + esc(t.language) + "</span>"
    : "";

  const plats = (t.platforms || []).filter((p) => PLATFORM_LABELS[p]).slice(0, 3)
    .map((p) => '<span class="tag plat">' + PLATFORM_LABELS[p] + "</span>").join("");

  return '<article class="card" data-id="' + esc(t.id) + '" data-scene="' + sceneKey(t) + '"' +
    (ctx.affiliateOf(t) ? ' data-sponsored="1"' : "") +
    ' data-category="' + esc(t.category) + '" data-stars="' + (t.stars || 0) + '">' +
    '<div class="card-head">' +
      avatar +
      '<div class="card-titles">' +
        '<h3 class="card-name"><a href="' + toolPath(lang, t.id) + '">' + esc(t.name) + "</a>" + badges + "</h3>" +
        (t.repo ? '<div class="card-repo">' + esc(t.repo) + "</div>" : "") +
      "</div>" +
      '<button class="fav" type="button" data-fav="' + esc(t.id) + '" title="' + esc(L.favTitle) + '" aria-label="' + esc(L.favTitle) + '">☆</button>' +
    "</div>" +
    '<p class="card-desc">' + esc(ctx.descOf(t, lang)) + "</p>" +
    '<div class="card-tags-row">' +
      '<span class="tier tier-' + tier + '">' + esc(ctx.tierLabel(t, lang)) + "</span>" +
      (priceLbl ? '<span class="tag price-badge">' + esc(priceLbl) + "</span>" : "") +
      plats +
      tagsHtml +
    "</div>" +
    '<div class="card-foot">' +
      '<div class="card-stats">' +
        '<button class="vote-btn" data-vote="' + esc(t.id) + '" type="button" title="' + esc(L.voteLabel) + '">♡ <span class="vote-n">0</span></button>' +
        starsStat +
        langStat +
      "</div>" +
      '<div class="actions">' + primaryBtn + repoBtn + "</div>" +
    "</div>" +
    "</article>";
}

export function visualHtml(t, lang) {
  const alt = t.name + (lang === "zh" ? " 网站截图" : " website screenshot");
  if (t.screenshot_url) {
    return '<figure class="repo-card-wrap"><img class="repo-card" src="' + esc(t.screenshot_url) +
      '" alt="' + esc(alt) + '" width="1200" height="675" loading="lazy"></figure>';
  }
  const hp = t.homepage || t.work_url || "";
  if (hp) {
    const shot = "https://s0.wp.com/mshots/v1/" + encodeURIComponent(hp) + "?w=1200";
    return '<figure class="repo-card-wrap"><img class="repo-card" src="' + esc(shot) +
      '" alt="' + esc(alt) + '" width="1200" height="675" loading="lazy" referrerpolicy="no-referrer"></figure>';
  }
  if (!t.repo) return "";
  return '<figure class="repo-card-wrap"><img class="repo-card" src="https://opengraph.githubassets.com/1/' +
    esc(t.repo) + '" alt="' + esc(t.name + (lang === "zh" ? " 仓库概览卡片" : " repository card")) +
    '" width="1200" height="675" loading="lazy"></figure>';
}
