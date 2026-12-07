// AI 每日日报 (/news/ 可索引) 与历史归档日报 (/news/<date>/ 设置 noindex,follow 避免稀释抓取配额)

import {
  esc,
  abs,
  homePath,
  toolPath,
  newsPath,
  newsDayPath,
  newsRssPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, shareButtons, breadcrumbJsonLd } from "./layout.mjs";
import { ICONS } from "./icons.mjs";

function newsItemHtml(it, lang) {
  const title = lang === "zh" && it.zhTitle ? it.zhTitle : it.title;
  const sum = lang === "zh" ? it.zh : it.en;
  return `<li class="news-item fx-card">
  <h3><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(title)}</a></h3>
  <p class="news-meta">${esc(it.source)} · ${esc(it.date)}</p>
  ${sum ? `<p class="news-sum">${esc(sum)}</p>` : ""}
</li>`;
}

function newsToolsHtml(ctx, day, lang) {
  const out = [];
  if (day.toolsNew && day.toolsNew.length) {
    out.push(`<section class="detail-main fx-card news-tools-box"><h2>${esc(ctx.T[lang].newsToolsNew)}</h2><ul class="news-tools">${day.toolsNew
      .map(
        (t) =>
          `<li><a href="${esc(toolPath(lang, t.id))}">${esc(t.name)}</a> <span class="mono-count">★ ${t.stars || 0}</span></li>`
      )
      .join("")}</ul></section>`);
  }
  if (day.toolsTrending && day.toolsTrending.length) {
    out.push(`<section class="detail-main fx-card news-tools-box"><h2>${esc(ctx.T[lang].newsTrending)}</h2><ul class="news-tools">${day.toolsTrending
      .map(
        (t) =>
          `<li><a href="${esc(toolPath(lang, t.id))}">${esc(t.name)}</a> <span class="mono-count">★ ${t.stars || 0} (+${t.gain || 0})</span></li>`
      )
      .join("")}</ul></section>`);
  }
  return out.join("\n");
}

function newsDaySections(ctx, day, lang) {
  const L = ctx.T[lang];
  const parts = [];
  const rollup = lang === "zh" ? day.rollupZh || day.rollup : day.rollupEn;
  if (rollup) {
    parts.push(`<section class="detail-main fx-card news-rollup"><h2>${esc(L.newsRollup)}</h2><p>${esc(rollup)}</p></section>`);
  }
  if (day.items && day.items.length) {
    parts.push(`<section class="section-block"><h2 class="sec-title"><span class="mono-idx">[FEED]</span> ${esc(L.newsItems)}</h2><ul class="news-list">${day.items.map((it) => newsItemHtml(it, lang)).join("\n")}</ul></section>`);
  } else {
    parts.push(`<p>${esc(L.newsEmpty)}</p>`);
  }
  const tools = newsToolsHtml(ctx, day, lang);
  if (tools) parts.push(tools);
  if (day.failures && day.failures.length) {
    parts.push(`<p class="news-meta">${esc(L.newsFailures)}: ${esc(day.failures.join(", "))}</p>`);
  }
  return parts.join("\n");
}

function archiveStripHtml(ctx, lang, currentDate) {
  return ctx.newsDays
    .map((d) => {
      const cnt = d.items ? d.items.length : 0;
      const active = d.date === currentDate ? " active" : "";
      return `<a class="eco-pill${active}" href="${esc(newsDayPath(lang, d.date))}"><span>${esc(d.date)}</span><span class="mono-count">${cnt}</span></a>`;
    })
    .join("");
}

export function newsIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const rel = newsPath(lang);
  const latest = ctx.newsDays[0] || null;
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.navNews, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: L.newsColTitle,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: L.newsColDesc,
    },
    breadcrumbJsonLd(crumbs),
  ];

  const body = latest ? `<h2 class="sec-title"><span class="mono-idx">[${esc(latest.date)}]</span> ${esc(L.todayNew)}</h2>\n${newsDaySections(ctx, latest, lang)}` : `<p>${esc(L.newsEmpty)}</p>`;

  return `${head(ctx, { lang, title: `${L.newsColTitle} · ${L.siteName}`, desc: L.newsColDesc, rel, ogType: "article", jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "news", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <div class="hero-kicker"><span class="pulse-dot"></span><span>[DAILY-DIGEST] · ${latest ? esc(latest.date) : ""}</span></div>
    <h1 class="hero-h1">${esc(L.newsColTitle)}</h1>
    <p class="hero-lead">${esc(L.newsColDesc)}</p>
    <div class="hero-actions">
      <a class="btn-secondary" href="${esc(newsRssPath(lang))}">${ICONS.rss}<span>${esc(L.rssLabel)}</span></a>
      ${shareButtons(ctx, lang, abs(rel), L.newsColTitle)}
    </div>
  </div>
</section>
<div class="eco-strip">${archiveStripHtml(ctx, lang, latest ? latest.date : "")}</div>
${body}
${shellEnd(ctx, { lang })}`;
}

export function newsDayPage(ctx, lang, day) {
  const L = ctx.T[lang];
  const rel = newsDayPath(lang, day.date);
  const h1 = `${day.date} ${L.newsColTitle}`;
  const desc = `${day.date} ${L.newsColDesc}`;
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.navNews, url: newsPath(lang) },
    { name: day.date, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: h1,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: desc,
      datePublished: day.date,
    },
    breadcrumbJsonLd(crumbs),
  ];

  return `${head(ctx, { lang, title: `${h1} · ${L.siteName}`, desc, rel, ogType: "article", jsonLd, noindex: true })}
${shellStart(ctx, { lang, rel, activeNav: "news", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <div class="hero-kicker"><span>[ARCHIVE] · ${esc(day.date)}</span></div>
    <h1 class="hero-h1">${esc(h1)}</h1>
    <p class="hero-lead">${esc(L.newsColDesc)}</p>
    <div class="hero-actions">
      <a class="btn-secondary" href="${esc(newsPath(lang))}">← ${esc(L.newsBack)}</a>
      <a class="btn-secondary" href="${esc(newsRssPath(lang))}">${ICONS.rss}<span>${esc(L.rssLabel)}</span></a>
    </div>
  </div>
</section>
<div class="eco-strip">${archiveStripHtml(ctx, lang, day.date)}</div>
${newsDaySections(ctx, day, lang)}
${shellEnd(ctx, { lang })}`;
}
