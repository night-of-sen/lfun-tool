import {
  DOMAIN, LANGS, DEFAULT_LANG, AI_ECOSYSTEM_ORDER, esc, abs,
  homePath, aiHubPath, aiEcoPath, stacksIndexPath, stackPath, rankingsPath,
  explorePath, toolPath, catPath, categoriesPath,
  authorPath, onlinePath, onlineIndexPath, compareIndexPath, comparePath,
  newsPath, newsDayPath, newsRssPath, contentPath
} from "./config.mjs";

function newestDate(list, fallback) {
  let d = "";
  for (const t of list) if (t.pushedAt && t.pushedAt > d) d = t.pushedAt;
  return d || fallback;
}

export function affiliatesMap(ctx) {
  const o = {};
  for (const t of ctx.items) {
    const u = ctx.affiliateOf(t);
    if (u) o[t.id] = u;
  }
  return o;
}

export function sitemapXml(ctx) {
  const urls = [];
  const codeMod = ctx.syncedAt || new Date().toISOString().slice(0, 10);
  const siteMod = newestDate(ctx.items, codeMod);

  const add = (pathsFn, pri, freq, mod) => {
    const pZh = pathsFn("zh");
    const pEn = pathsFn("en");
    for (const l of LANGS) {
      urls.push({ loc: abs(pathsFn(l)), paths: { zh: pZh, en: pEn }, pri, freq, mod });
    }
  };

  // L1 核心中枢与目录支柱页
  add(homePath, "1.0", "daily", siteMod);
  add(aiHubPath, "0.9", "daily", siteMod);
  for (const slug of AI_ECOSYSTEM_ORDER) {
    add((l) => aiEcoPath(l, slug), "0.9", "weekly", newestDate(ctx.byEco[slug] || [], codeMod));
  }
  add(stacksIndexPath, "0.9", "weekly", siteMod);
  add(rankingsPath, "0.9", "daily", siteMod);
  for (const st of ctx.stacks) {
    const stackTools = (st.resolvedTools || []).map((x) => x.tool);
    add((l) => stackPath(l, st.slug), "0.8", "weekly", newestDate(stackTools, codeMod));
  }

  add(explorePath, "0.9", "daily", siteMod);
  add(categoriesPath, "0.8", "weekly", siteMod);
  for (const k of Object.keys(ctx.byCat).sort()) {
    add((l) => catPath(l, k), "0.8", "weekly", newestDate(ctx.byCat[k], codeMod));
  }
  add(onlineIndexPath, "0.9", "monthly", codeMod);
  for (const a of ctx.APPS) {
    add((l) => onlinePath(l, a.id), "0.9", "monthly", codeMod);
  }
  add(compareIndexPath, "0.7", "weekly", siteMod);
  for (const p of ctx.comparePairList) {
    add((l) => comparePath(l, p.a.id, p.b.id), "0.7", "monthly", newestDate([p.a, p.b], codeMod));
  }
  add(newsPath, "0.8", "daily", ctx.newsDays.length ? ctx.newsDays[0].date : codeMod);

  // 高产创作者页（>=5 作品，与 page 构建 noindex 门禁严格 1:1 对齐）
  for (const g of ctx.multiAuthorList) {
    if (!ctx.indexableAuthorSlugs.has(g.slug)) continue;
    add((l) => authorPath(l, g.slug), "0.6", "weekly", newestDate(g.works, codeMod));
  }

  for (const key of ["about", "disclaimer", "partner", "submit"]) {
    add((l) => contentPath(l, key), "0.5", "monthly", codeMod);
  }

  // L2 旗舰深度工具页（Top 380 高价值项目；L3 长尾 & L4 日报归档设 noindex,follow 排除出 Sitemap）
  for (const t of ctx.items) {
    if (!ctx.flagshipIds.has(t.id)) continue;
    add((l) => toolPath(l, t.id), "0.7", "weekly", t.pushedAt || codeMod);
  }

  const body = urls.map((u) => [
    "  <url>",
    "    <loc>" + esc(u.loc) + "</loc>",
    '    <xhtml:link rel="alternate" hreflang="zh-CN" href="' + esc(abs(u.paths.zh)) + '"/>',
    '    <xhtml:link rel="alternate" hreflang="en" href="' + esc(abs(u.paths.en)) + '"/>',
    '    <xhtml:link rel="alternate" hreflang="x-default" href="' + esc(abs(u.paths[DEFAULT_LANG])) + '"/>',
    "    <lastmod>" + u.mod + "</lastmod>",
    "    <changefreq>" + u.freq + "</changefreq>",
    "    <priority>" + u.pri + "</priority>",
    "  </url>"
  ].join("\n")).join("\n");

  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    body + "\n</urlset>\n";
}

export function robotsTxt() {
  return [
    "User-agent: *",
    "Allow: /",
    "",
    "Disallow: /admin/",
    "Disallow: /account/",
    "Disallow: /api/",
    "Disallow: /go/",
    "Disallow: /data/",
    "Disallow: /scripts/",
    "Disallow: /.git/",
    "",
    "Sitemap: " + DOMAIN + "/sitemap.xml",
    ""
  ].join("\n");
}

export function newsRssXml(ctx, lang) {
  const L = ctx.T[lang];
  const feedUrl = abs(newsRssPath(lang));
  const link = abs(newsPath(lang));
  const itemsXml = ctx.newsDays.slice(0, 14).map((d) => {
    const dayUrl = abs(newsDayPath(lang, d.date));
    const rollup = lang === "zh" ? (d.rollupZh || d.rollup || "") : (d.rollupEn || "");
    const headlines = (d.items || []).slice(0, 8).map((it) =>
      "- " + (lang === "zh" && it.zhTitle ? it.zhTitle : it.title) + " (" + it.source + ")"
    ).join("\n");
    const desc = [rollup, headlines].filter(Boolean).join("\n\n");
    const pubDate = new Date(d.date + "T01:00:00Z").toUTCString();
    return [
      "    <item>",
      "      <title>" + esc(d.date + " · " + L.newsColTitle) + "</title>",
      "      <link>" + esc(dayUrl) + "</link>",
      '      <guid isPermaLink="true">' + esc(dayUrl) + "</guid>",
      "      <pubDate>" + pubDate + "</pubDate>",
      "      <description>" + esc(desc) + "</description>",
      "    </item>"
    ].join("\n");
  }).join("\n");

  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
    "  <channel>\n" +
    "    <title>" + esc(L.newsColTitle + " · " + L.siteName) + "</title>\n" +
    "    <link>" + esc(link) + "</link>\n" +
    '    <atom:link href="' + esc(feedUrl) + '" rel="self" type="application/rss+xml"/>\n' +
    "    <description>" + esc(L.newsColDesc) + "</description>\n" +
    "    <language>" + esc(L.htmlLang) + "</language>\n" +
    itemsXml + "\n" +
    "  </channel>\n" +
    "</rss>\n";
}
