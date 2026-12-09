#!/usr/bin/env node
// 静态站点生成器入口：模块化架构（scripts/build/*）
// 用法:
//   node scripts/build-pages.mjs              全量重建
//   node scripts/build-pages.mjs --news-only  仅重建新闻页、RSS 与 Sitemap（供每日新闻定时任务用）
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  ROOT, DOMAIN, LANGS, DEFAULT_LANG, AI_ECOSYSTEM_ORDER,
  homePath, aiHubPath, aiEcoPath, stacksIndexPath, stackPath, rankingsPath,
  explorePath, toolPath, catPath, categoriesPath,
  authorPath, onlinePath, onlineIndexPath, compareIndexPath, comparePath,
  newsPath, newsDayPath, newsRssPath, contentPath
} from "./build/config.mjs";
import { loadSiteData } from "./build/data.mjs";
import { buildIconSpriteSvg } from "./build/icons.mjs";
import { homePage } from "./build/pages-home.mjs";
import { aiHubPage, aiEcoPage } from "./build/pages-ai-hub.mjs";
import { rankingsPage } from "./build/pages-rankings.mjs";
import { stacksIndexPage, stackDetailPage } from "./build/pages-stacks.mjs";
import { explorePage } from "./build/pages-explore.mjs";
import { categoriesIndexPage, categoryPage } from "./build/pages-category.mjs";
import { toolPage } from "./build/pages-tool.mjs";
import { onlineIndexPage, onlineAppPage } from "./build/pages-online.mjs";
import { newsIndexPage, newsDayPage } from "./build/pages-news.mjs";
import { authorPage, contentPage, compareIndexPage, comparePage, partnerPage, submitPage } from "./build/pages-static.mjs";
import { affiliatesMap, sitemapXml, robotsTxt, newsRssXml, llmsTxt } from "./build/seo.mjs";

const NEWS_ONLY = process.argv.includes("--news-only");
const ctx = await loadSiteData();

async function writePage(relPath, html) {
  const dir = join(ROOT, relPath.replace(/^[/]/, ""));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html, "utf8");
}

if (NEWS_ONLY) {
  await rm(join(ROOT, "news"), { recursive: true, force: true });
  await rm(join(ROOT, "zh", "news"), { recursive: true, force: true });
  let count = 0;
  for (const lang of LANGS) {
    await writePage(newsPath(lang), newsIndexPage(ctx, lang));
    count++;
    for (const d of ctx.newsDays) {
      await writePage(newsDayPath(lang, d.date), newsDayPage(ctx, lang, d));
      count++;
    }
    await writeFile(join(ROOT, newsRssPath(lang).replace(/^[/]/, "")), newsRssXml(ctx, lang), "utf8");
  }
  await writeFile(join(ROOT, "sitemap.xml"), sitemapXml(ctx), "utf8");
  console.log("新闻增量重建完成: " + count + " 页 + RSS + sitemap.xml");
  process.exit(0);
}

// 全量清理所有生成目录（含 ai-agents / stacks / news / partner / submit / explore / assets）
const cleanDirs = [
  "ai-agents", "stacks", "rankings", "tool", "explore", "category", "categories", "compare", "online",
  "go", "about", "privacy", "disclaimer", "author", "news", "partner", "submit", "assets"
];
for (const d of cleanDirs) {
  await rm(join(ROOT, d), { recursive: true, force: true });
}
for (const l of LANGS) {
  await rm(join(ROOT, l), { recursive: true, force: true });
}

// 写入外置客户端词典、SVG 精灵图与轻量化搜索索引
await mkdir(join(ROOT, "assets"), { recursive: true });
await mkdir(join(ROOT, "data"), { recursive: true });
await writeFile(join(ROOT, "assets", "icons.svg"), buildIconSpriteSvg(), "utf8");
for (const lang of LANGS) {
  await writeFile(join(ROOT, "assets", "i18n." + lang + ".js"), ctx.buildClientI18nJs(lang), "utf8");
  await writeFile(join(ROOT, "data", "index." + lang + ".json"), JSON.stringify(ctx.buildSearchIndex(lang)), "utf8");
}
await writeFile(join(ROOT, "data", "tools-lookup.json"), JSON.stringify(ctx.buildLookupMap()), "utf8");

let written = 0;
const catKeyList = Object.keys(ctx.byCat).sort();

for (const lang of LANGS) {
  const homeDir = lang === DEFAULT_LANG ? ROOT : join(ROOT, lang);
  await mkdir(homeDir, { recursive: true });
  await writeFile(join(homeDir, "index.html"), homePage(ctx, lang), "utf8");
  written++;

  // AI Agent & Model Hub + 11 大生态落地页
  await writePage(aiHubPath(lang), aiHubPage(ctx, lang));
  written++;
  for (const slug of AI_ECOSYSTEM_ORDER) {
    await writePage(aiEcoPath(lang, slug), aiEcoPage(ctx, lang, slug));
    written++;
  }

  await writePage(rankingsPath(lang), rankingsPage(ctx, lang));
  written++;

  // 8 套情景组合栈索引与详情页
  await writePage(stacksIndexPath(lang), stacksIndexPage(ctx, lang));
  written++;
  for (const st of ctx.stacks) {
    await writePage(stackPath(lang, st.slug), stackDetailPage(ctx, lang, st));
    written++;
  }

  await writePage(explorePath(lang), explorePage(ctx, lang));
  written++;

  for (const t of ctx.items) {
    await writePage(toolPath(lang, t.id), toolPage(ctx, t, lang));
    written++;
  }

  await writePage(categoriesPath(lang), categoriesIndexPage(ctx, lang));
  written++;

  for (const ck of catKeyList) {
    await writePage(catPath(lang, ck), categoryPage(ctx, lang, ck));
    written++;
  }

  for (const g of ctx.multiAuthorList) {
    await writePage(authorPath(lang, g.slug), authorPage(ctx, g, lang));
    written++;
  }

  await writePage(compareIndexPath(lang), compareIndexPage(ctx, lang));
  written++;
  for (const pr of ctx.comparePairList) {
    await writePage(comparePath(lang, pr.a.id, pr.b.id), comparePage(ctx, lang, pr));
    written++;
  }

  await writePage(onlineIndexPath(lang), onlineIndexPage(ctx, lang));
  written++;
  for (const app of ctx.APPS) {
    await writePage(onlinePath(lang, app.id), onlineAppPage(ctx, lang, app));
    written++;
  }

  for (const pk of ["about", "privacy", "disclaimer"]) {
    await writePage(contentPath(lang, pk), contentPage(ctx, lang, pk));
    written++;
  }
  await writePage(contentPath(lang, "partner"), partnerPage(ctx, lang));
  written++;
  await writePage(contentPath(lang, "submit"), submitPage(ctx, lang));
  written++;

  await writePage(newsPath(lang), newsIndexPage(ctx, lang));
  written++;
  for (const d of ctx.newsDays) {
    await writePage(newsDayPath(lang, d.date), newsDayPage(ctx, lang, d));
    written++;
  }
  await writeFile(join(ROOT, newsRssPath(lang).replace(/^[/]/, "")), newsRssXml(ctx, lang), "utf8");
}

await mkdir(join(ROOT, "go"), { recursive: true });
await writeFile(join(ROOT, "go", "affiliates.json"), JSON.stringify(affiliatesMap(ctx)), "utf8");
await writeFile(join(ROOT, "pricing.json"), JSON.stringify(ctx.PRICING), "utf8");
await writeFile(join(ROOT, "sitemap.xml"), sitemapXml(ctx), "utf8");
await writeFile(join(ROOT, "robots.txt"), robotsTxt(), "utf8");
await writeFile(join(ROOT, "llms.txt"), llmsTxt(ctx), "utf8");

// 同步 404.html 资源指纹
try {
  const nfPath = join(ROOT, "404.html");
  const nfHtml = await readFile(nfPath, "utf8");
  const patched = nfHtml
    .replace(/href="\/styles\.css[^"]*"/, 'href="/styles.css?v=' + ctx.ASSET_V + '"')
    .replace(/src="\/app\.js[^"]*"/, 'src="/app.js?v=' + ctx.ASSET_V + '"');
  if (patched !== nfHtml) await writeFile(nfPath, patched, "utf8");
} catch (e) {}

console.log("生成完成");
console.log("  语言: " + LANGS.join(" / "));
console.log("  工具数: " + ctx.items.length + " (L2 旗舰索引: " + ctx.flagshipIds.size + ")");
console.log("  AI 生态页: " + (AI_ECOSYSTEM_ORDER.length + 1) * LANGS.length);
console.log("  专题组合栈: " + (ctx.stacks.length + 1) * LANGS.length);
console.log("  分类数: " + catKeyList.length);
console.log("  创作者页: " + ctx.multiAuthorList.length * LANGS.length + " (可索引: " + ctx.indexableAuthorSlugs.size * LANGS.length + ")");
console.log("  策展对比页: " + (ctx.comparePairList.length + 1) * LANGS.length);
console.log("  页面总数: " + written);
console.log("  域名: " + DOMAIN);
