// 开源与 AI Agent 每日雷达 (/news/ 可索引主雷达 + /news/<date>/ noindex,follow 历史归档)

import {
  AI_ECOSYSTEM_ORDER,
  esc,
  abs,
  homePath,
  aiHubPath,
  aiEcoPath,
  toolPath,
  newsPath,
  newsDayPath,
  newsRssPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, shareButtons, breadcrumbJsonLd } from "./layout.mjs";
import { card } from "./cards.mjs";
import { ICONS, ecoIcon } from "./icons.mjs";

const ECO_DETECT = [
  ["claude-code", /claude|anthropic|skill/i],
  ["chatgpt", /chatgpt|openai|\bgpt\b|gpt-?4|codex/i],
  ["deepseek", /deepseek/i],
  ["gemini-qwen", /gemini|qwen|\bgemma\b/i],
  ["mcp", /\bmcp\b|model[-_\s]?context[-_\s]?protocol/i],
  ["coding-agents", /cursor|opencode|windsurf|aider|cline|copilot/i],
  ["openclaw", /openclaw|nanoclaw|zeroclaw/i],
  ["rag-memory", /\brag\b|firecrawl|ragflow|mem0|vector/i],
  ["workflows", /\bn8n\b|\bdify\b|langgraph|langchain|crewai|autogen|workflow/i],
  ["local-llm", /ollama|\bvllm\b|llama|gguf|mlx|hugging\s?face|whisper|diffusion|local/i],
  ["browser-gui", /browser[-_\s]?use|computer[-_\s]?use|gui[-_\s]?agent/i],
];

function inferItemEcos(it) {
  if (Array.isArray(it.ecosystems) && it.ecosystems.length) return it.ecosystems;
  const txt = `${it.title || ""} ${it.zhTitle || ""} ${it.source || ""}`;
  const out = [];
  for (const [slug, re] of ECO_DETECT) {
    if (re.test(txt)) out.push(slug);
  }
  return out.slice(0, 3);
}

function newsItemHtml(ctx, it, lang) {
  const title = lang === "zh" && it.zhTitle ? it.zhTitle : it.title;
  const sum = lang === "zh" ? it.zh : it.en;
  const ecos = inferItemEcos(it);
  const ecoBadges = ecos
    .map(
      (slug) =>
        `<a class="chip chip-eco" href="${esc(aiEcoPath(lang, slug))}">${ecoIcon(slug)}<span>${esc(ctx.ecoShort(lang, slug))}</span></a>`
    )
    .join("");

  return `<li class="news-item fx-card" data-ecos="${esc(ecos.join(","))}">
  <div class="news-item-top">
    <p class="news-meta">${esc(it.source)} · ${esc(it.date)}</p>
    ${ecoBadges ? `<div class="news-eco-tags">${ecoBadges}</div>` : ""}
  </div>
  <h3><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(title)}</a></h3>
  ${sum ? `<p class="news-sum">${esc(sum)}</p>` : ""}
</li>`;
}

function radarToolsSection(ctx, day, lang, isIndex) {
  const isZh = lang === "zh";
  const L = ctx.T[lang];

  // 优先展示当日新发现/星数飙升工具；主雷达页若当日快照差值为 0，自动回退展示最新入库与近期活跃高星 AI 工具
  let newTools = (day.toolsNew || []).map((x) => ctx.itemsById.get(x.id)).filter(Boolean);
  let trendingTools = (day.toolsTrending || [])
    .map((x) => ({ tool: ctx.itemsById.get(x.id), gain: x.gain || 0 }))
    .filter((x) => !!x.tool);

  let newLabel = L.newsToolsNew;
  let trendLabel = L.newsTrending;

  if (isIndex && !newTools.length) {
    newLabel = isZh ? "最新入库精选工具" : "Recently Indexed Open-Source Tools";
    newTools = ctx.items
      .filter((t) => !t.archived)
      .slice()
      .sort((a, b) => String(b.addedAt || b.pushedAt || "").localeCompare(String(a.addedAt || a.pushedAt || "")) || (b.stars || 0) - (a.stars || 0))
      .slice(0, 6);
  }
  if (isIndex && !trendingTools.length) {
    trendLabel = isZh ? "近期高活跃 AI Agent 与模型项目" : "Active High-Traction AI Agent Projects";
    trendingTools = ctx.items
      .filter((t) => !t.archived && (t.ecosystems || []).length > 0)
      .slice()
      .sort((a, b) => String(b.pushedAt || "").localeCompare(String(a.pushedAt || "")) || (b.stars || 0) - (a.stars || 0))
      .slice(0, 6)
      .map((tool) => ({ tool, gain: 0 }));
  }

  const out = [];
  if (newTools.length) {
    out.push(`<section class="section-block">
  <div class="sec-head">
    <h2 class="sec-title"><span class="mono-idx">[NEW]</span> ${esc(newLabel)}</h2>
    <a class="sec-more" href="${esc(aiHubPath(lang))}">${esc(L.navAiHub)} →</a>
  </div>
  <div class="card-grid">${newTools.slice(0, 6).map((t) => card(ctx, t, lang)).join("\n")}</div>
</section>`);
  }
  if (trendingTools.length) {
    out.push(`<section class="section-block">
  <div class="sec-head">
    <h2 class="sec-title"><span class="mono-idx">[HOT]</span> ${esc(trendLabel)}</h2>
    <span class="mono-count">${trendingTools.length} ${esc(isZh ? "款项目" : "tools")}</span>
  </div>
  <div class="card-grid">${trendingTools
    .slice(0, 6)
    .map((x, idx) =>
      card(ctx, x.tool, lang, {
        rank: idx + 1,
        stackRole: x.gain > 0 ? `+${x.gain} stars` : "",
      })
    )
    .join("\n")}</div>
</section>`);
  }
  return out.join("\n");
}

function newsDaySections(ctx, day, lang, isIndex = false) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const parts = [];
  const rollup = isZh ? day.rollupZh || day.rollup : day.rollupEn;

  if (rollup) {
    parts.push(`<section class="detail-main fx-card news-rollup">
  <h2><span class="mono-idx">[BRIEF]</span> ${esc(L.newsRollup)}</h2>
  <p>${esc(rollup)}</p>
</section>`);
  }

  // [01] 站内工具动态雷达（强关联工具卡片，反哺工具详情页内链权重）
  const radarHtml = radarToolsSection(ctx, day, lang, isIndex);
  if (radarHtml) parts.push(radarHtml);

  // [02] AI Agent 生态精选资讯（支持按生态标签即时过滤）
  if (day.items && day.items.length) {
    const usedEcos = new Set();
    day.items.forEach((it) => inferItemEcos(it).forEach((e) => usedEcos.add(e)));
    const ecoFilterPills = usedEcos.size
      ? `<div class="pill-group news-filter-bar" id="news-eco-filter">
        <button type="button" class="pill-btn active" data-news-eco="all">${esc(L.ecoAll)}</button>
        ${AI_ECOSYSTEM_ORDER.filter((e) => usedEcos.has(e))
          .map((e) => `<button type="button" class="pill-btn" data-news-eco="${esc(e)}">${esc(ctx.ecoShort(lang, e))}</button>`)
          .join("")}
      </div>`
      : "";

    parts.push(`<section class="section-block">
  <div class="sec-head">
    <h2 class="sec-title"><span class="mono-idx">[FEED]</span> ${esc(L.newsItems)}</h2>
    <span class="mono-count">${day.items.length} ${esc(isZh ? "条动态" : "items")}</span>
  </div>
  ${ecoFilterPills}
  <ul class="news-list" id="news-feed-list">${day.items.map((it) => newsItemHtml(ctx, it, lang)).join("\n")}</ul>
</section>`);
  } else {
    parts.push(`<p>${esc(L.newsEmpty)}</p>`);
  }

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
  const isZh = lang === "zh";
  const rel = newsPath(lang);
  const latest = ctx.newsDays[0] || null;
  const h1 = isZh ? "开源与 AI Agent 每日雷达" : "AI Agent & Open-Source Daily Radar";
  const lead = isZh
    ? "每日同步 GitHub 高星新项目、星数飙升趋势与 Claude Code / DeepSeek / ChatGPT / MCP 生态动态。"
    : "Daily radar tracking newly discovered high-star GitHub tools, rising AI Agent plugins, and OpenAI / Hugging Face / MCP ecosystem updates.";

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.navNews, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: h1,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: lead,
    },
    breadcrumbJsonLd(crumbs),
  ];

  const body = latest ? newsDaySections(ctx, latest, lang, true) : `<p>${esc(L.newsEmpty)}</p>`;

  return `${head(ctx, { lang, title: `${h1} · ${L.siteName}`, desc: lead, rel, ogType: "article", jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "news", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
  <div class="hero-content">
    <div class="hero-kicker"><span class="pulse-dot"></span><span>[DAILY-RADAR] · ${latest ? esc(latest.date) : ""} · ${ctx.items.length} ${esc(isZh ? "个追踪项目" : "TRACKED TOOLS")}</span></div>
    <h1 class="hero-h1">${esc(h1)}</h1>
    <p class="hero-lead">${esc(lead)}</p>
    <div class="hero-actions">
      <a class="btn-primary" href="${esc(aiHubPath(lang))}">${ICONS.agentHub}<span>${esc(L.navAiHub)}</span></a>
      <a class="btn-secondary" href="${esc(newsRssPath(lang))}">${ICONS.rss}<span>${esc(L.rssLabel)}</span></a>
      ${shareButtons(ctx, lang, abs(rel), h1)}
    </div>
  </div>
</section>
<div class="eco-strip">${archiveStripHtml(ctx, lang, latest ? latest.date : "")}</div>
${body}
${shellEnd(ctx, { lang })}`;
}

export function newsDayPage(ctx, lang, day) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = newsDayPath(lang, day.date);
  const baseTitle = isZh ? "开源与 AI 每日雷达" : "AI & Open-Source Radar";
  const h1 = `${day.date} ${baseTitle}`;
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
    <div class="hero-kicker"><span>[RADAR-ARCHIVE] · ${esc(day.date)}</span></div>
    <h1 class="hero-h1">${esc(h1)}</h1>
    <p class="hero-lead">${esc(L.newsColDesc)}</p>
    <div class="hero-actions">
      <a class="btn-secondary" href="${esc(newsPath(lang))}">← ${esc(L.newsBack)}</a>
      <a class="btn-secondary" href="${esc(newsRssPath(lang))}">${ICONS.rss}<span>${esc(L.rssLabel)}</span></a>
    </div>
  </div>
</section>
<div class="eco-strip">${archiveStripHtml(ctx, lang, day.date)}</div>
${newsDaySections(ctx, day, lang, false)}
${shellEnd(ctx, { lang })}`;
}
