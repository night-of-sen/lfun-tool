import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  ROOT, AI_ECOSYSTEM_ORDER, FLAGSHIP_LIMIT, ADS_RISK_IDS,
  TIER_LABELS, PLATFORM_LABELS, has, sceneKey, authorSlug
} from "./config.mjs";

const CJK_RE = /[\u4e00-\u9fff]/;

// 同名分叉长尾仓（默认归入 L3 noindex，防止同站关键词互相蚕食）
const SECONDARY_CLONE_RE = /^(skills-(?:[2-9]|10)|agent-skills-[2-9]|awesome-claude-skills-[2-9]|claude-code-2|how-to-live-better|marketing-skills|dsh-desktop-2|awesome-gpt-image-2-2|cli-2)$/;

export async function loadSiteData() {
  const h = createHash("sha1");
  for (const f of ["styles.css", "app.js", "online.js", "sponsors.js", "scripts/i18n.json", "scripts/build/icons.mjs"]) {
    try { h.update(await readFile(join(ROOT, f))); } catch (e) {}
  }
  const ASSET_V = h.digest("hex").slice(0, 8);

  const rawData = JSON.parse(await readFile(join(ROOT, "data/tools.json"), "utf8"));
  const T = JSON.parse(await readFile(join(ROOT, "scripts/i18n.json"), "utf8"));
  const PRICING = JSON.parse(await readFile(join(ROOT, "scripts/pricing.json"), "utf8"));
  const AFFILIATES = JSON.parse(await readFile(join(ROOT, "scripts/affiliates.json"), "utf8"));
  const PAGES = JSON.parse(await readFile(join(ROOT, "scripts/pages.json"), "utf8"));
  const APPS = JSON.parse(await readFile(join(ROOT, "scripts/apps.json"), "utf8"));

  let readmes = {};
  try { readmes = JSON.parse(await readFile(join(ROOT, "data/readmes.json"), "utf8")); } catch (e) {}
  let readmesZh = {};
  try { readmesZh = JSON.parse(await readFile(join(ROOT, "data/readmes-zh.json"), "utf8")); } catch (e) {}
  let descZh = {};
  try { descZh = JSON.parse(await readFile(join(ROOT, "data/desc-zh.json"), "utf8")); } catch (e) {}
  let toolLeads = {};
  try { toolLeads = JSON.parse(await readFile(join(ROOT, "scripts/tool-leads.json"), "utf8")).items || {}; } catch (e) {}
  let newsData = { days: [] };
  try { newsData = JSON.parse(await readFile(join(ROOT, "data/news.json"), "utf8")); } catch (e) {}
  let ALIASES = {};
  try { ALIASES = JSON.parse(await readFile(join(ROOT, "scripts/aliases.json"), "utf8")); } catch (e) {}
  let curatedPairsRaw = [];
  try { curatedPairsRaw = JSON.parse(await readFile(join(ROOT, "scripts/comparisons.json"), "utf8")).pairs || []; } catch (e) {}
  let stacksRaw = [];
  try { stacksRaw = JSON.parse(await readFile(join(ROOT, "scripts/stacks.json"), "utf8")).stacks || []; } catch (e) {}

  const items = rawData.items || [];
  const syncedAt = (rawData.generatedAt || "").slice(0, 10);
  const newsDays = Array.isArray(newsData.days) ? newsData.days : [];

  const itemsById = new Map();
  const titleKeyCount = {};
  for (const t of items) {
    if (AFFILIATES[t.id]) {
      t.affiliate_url = AFFILIATES[t.id];
      t.affiliate_enabled = true;
    }
    const r = readmes[t.id];
    t.dockerCmd = r && r.docker ? r.docker : "";
    itemsById.set(t.id, t);
    const k = (t.name || "") + "\0" + (t.category || "");
    titleKeyCount[k] = (titleKeyCount[k] || 0) + 1;
  }

  // 校验并加载 8 套组合栈
  const stacks = stacksRaw.map((st) => ({
    ...st,
    resolvedTools: (st.tools || [])
      .map((entry) => ({ ...entry, tool: itemsById.get(entry.id) }))
      .filter((entry) => !!entry.tool)
  })).filter((st) => st.resolvedTools.length >= 2);

  // 工具归属组合栈反向映射
  const stacksByTool = new Map();
  for (const st of stacks) {
    for (const entry of st.resolvedTools) {
      if (!stacksByTool.has(entry.tool.id)) stacksByTool.set(entry.tool.id, []);
      stacksByTool.get(entry.tool.id).push(st);
    }
  }

  function titleNeedsOwner(t) {
    const k = (t.name || "") + "\0" + (t.category || "");
    return (titleKeyCount[k] || 0) > 1;
  }

  function descOf(t, lang) {
    if (lang === "en") return t.descEn || (toolLeads[t.id] && toolLeads[t.id].en) || t.desc || "";
    return t.desc || descZh[t.id] || (toolLeads[t.id] && toolLeads[t.id].zh) || t.descEn || "";
  }
  function leadOf(t, lang) {
    const l = toolLeads[t.id];
    return l ? (l[lang] || "") : "";
  }

  // 严格双语纯度：中文页绝不回退渲染整段英文 README（根治 431 个混语页被 Google 降权问题）
  function readmeOf(t, lang) {
    if (lang === "zh") {
      const zh = readmesZh[t.id];
      return (zh && CJK_RE.test(zh)) ? zh : "";
    }
    const r = readmes[t.id];
    const sum = r && r.summary ? String(r.summary) : "";
    if (!sum) return "";
    const cjkCount = (sum.match(/[\u4e00-\u9fff]/g) || []).length;
    return cjkCount > sum.length * 0.25 ? "" : sum;
  }

  function catLabel(lang, k) { return (T[lang].categories || {})[k] || k; }
  function ecoLabel(lang, slug) {
    const e = (T[lang].ecosystems || {})[slug];
    return e ? e.name : slug;
  }
  function ecoShort(lang, slug) {
    const e = (T[lang].ecosystems || {})[slug];
    return e ? e.short : slug;
  }
  function ecoDesc(lang, slug) {
    const e = (T[lang].ecosystems || {})[slug];
    return e ? e.desc : "";
  }
  function tagLabel(lang, tag) {
    if (lang !== "en") return tag;
    return (T.tagTranslations && T.tagTranslations[tag]) || tag;
  }
  function affiliateOf(t) { return (t.affiliate_enabled && t.affiliate_url) ? t.affiliate_url : ""; }
  function goPathFor(id) { return "/go/" + id + "/"; }
  function outRel(t) { return affiliateOf(t) ? "sponsored nofollow noopener" : "noopener"; }

  function baseAction(t, lang) {
    const L = T[lang];
    const repoUrl = t.repo ? "https://github.com/" + t.repo : "";
    const releases = repoUrl ? repoUrl + "/releases" : "";
    if (t.cloud) return { label: lang === "zh" ? "云版" : "Cloud", url: t.cloud };
    if (has(t, "online")) {
      const hp = t.homepage || t.work_url || "";
      return hp ? { label: L.btnOnline, url: hp } : { label: L.btnNoOnline, url: "" };
    }
    if (has(t, "extension")) return { label: L.btnAddon, url: t.homepage || t.work_url || releases };
    if (has(t, "desktop") || has(t, "cli")) return { label: L.btnDownload, url: releases || t.homepage || t.work_url || "" };
    if (has(t, "selfhost")) return { label: L.btnDeploy, url: t.homepage || t.work_url || releases || repoUrl };
    if (has(t, "lib")) return { label: L.btnDocs, url: t.homepage || t.work_url || repoUrl };
    return { label: L.btnRepo, url: repoUrl || t.homepage || t.work_url || "" };
  }

  function primaryAction(t, lang) {
    const act = baseAction(t, lang);
    if (affiliateOf(t) && act.url) return { label: act.label, url: goPathFor(t.id), sponsored: true };
    return act;
  }

  function formOf(t) {
    if (t.form) return t.form;
    const u = t.usage || [];
    if (u.includes("extension")) return "extension";
    if (u.includes("mobile")) return "mobile";
    if (u.includes("desktop")) return "desktop";
    if (u.includes("online")) return "web";
    if (u.includes("lib")) return "api";
    if (u.includes("list")) return "template";
    if (u.includes("selfhost")) return "web";
    return "";
  }

  function priceKeyOf(t) {
    if (t.price_model) return t.price_model;
    if (t.repo) return "opensource";
    return "";
  }

  function priceLabelOf(t, lang) {
    const L = T[lang];
    const k = priceKeyOf(t);
    if (!k) return "";
    return { free: L.priceFree, freemium: L.priceFreemium, paid: L.pricePaid, opensource: L.priceOpenSource }[k] || "";
  }

  function authorOf(t) {
    if (t.author_name) return t.author_name;
    if (t.repo) return t.repo.split("/")[0];
    return "";
  }

  function deployTier(t) {
    if (has(t, "online") && (t.homepage || t.work_url)) return "ready";
    if (t.cloud) return "cloud";
    if (has(t, "list")) return "resource";
    if (has(t, "desktop") || has(t, "cli") || has(t, "extension") || has(t, "mobile")) return "install";
    if (has(t, "lib")) return "library";
    if (has(t, "selfhost")) {
      const r = readmes[t.id];
      return r && r.docker ? "onecmd" : "setup";
    }
    if (has(t, "online")) return "ready";
    return "setup";
  }

  function tierLabel(t, lang) { return TIER_LABELS[lang][deployTier(t)]; }

  // 创作者聚合（>=3 个作品建页；>=5 个作品进入 Sitemap 索引）
  const authorMap = {};
  for (const x of items) {
    const name = authorOf(x);
    if (!name) continue;
    const slug = authorSlug(name);
    if (!authorMap[slug]) authorMap[slug] = { slug, name, works: [] };
    authorMap[slug].works.push(x);
  }
  const allAuthors = Object.values(authorMap);
  const multiAuthorList = allAuthors.filter((g) => g.works.length >= 3);
  const multiAuthorSlugs = new Set(multiAuthorList.map((g) => g.slug));
  const indexableAuthorSlugs = new Set(allAuthors.filter((g) => g.works.length >= 5).map((g) => g.slug));

  // 策展横向对比
  const comparePairList = [];
  const compareToolIds = new Set();
  for (const [idA, idB] of curatedPairsRaw) {
    if (ADS_RISK_IDS.has(idA) || ADS_RISK_IDS.has(idB)) continue;
    const a = itemsById.get(idA);
    const b = itemsById.get(idB);
    if (a && b) {
      comparePairList.push({ a, b, category: a.category });
      compareToolIds.add(a.id);
      compareToolIds.add(b.id);
    }
  }

  // L2 旗舰深度页筛选门禁：确保进入 Google Sitemap 的工具页全为高价值、非重复、非归档、非广告高敏项目
  const flagshipCandidates = items.filter((t) => {
    if (t.archived) return false;
    if (ADS_RISK_IDS.has(t.id)) return false;
    if (SECONDARY_CLONE_RE.test(t.id)) return false;
    const hasZh = !!(t.desc && CJK_RE.test(t.desc));
    const hasEn = !!(t.descEn && !CJK_RE.test(t.descEn));
    return hasZh && hasEn;
  }).map((t) => {
    const score =
      (t.approved ? 500000 : 0) +
      (stacksByTool.has(t.id) ? 200000 : 0) +
      (compareToolIds.has(t.id) ? 150000 : 0) +
      (affiliateOf(t) ? 100000 : 0) +
      (readmesZh[t.id] ? 15000 : 0) +
      (readmes[t.id] && readmes[t.id].summary ? 8000 : 0) +
      (t.dockerCmd ? 5000 : 0) +
      (t.stars || 0);
    return { t, score };
  }).sort((a, b) => b.score - a.score);

  const flagshipIds = new Set(flagshipCandidates.slice(0, FLAGSHIP_LIMIT).map((x) => x.t.id));

  // 按分类 & 按 11 大 AI Agent 生态预分组
  const catRankMap = new Map();
  const byCat = {};
  for (const t of items) (byCat[t.category] = byCat[t.category] || []).push(t);
  for (const k of Object.keys(byCat)) {
    const sorted = byCat[k].slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
    byCat[k] = sorted;
    sorted.forEach((t, idx) => catRankMap.set(t.id, idx + 1));
  }

  const byEco = {};
  for (const slug of AI_ECOSYSTEM_ORDER) byEco[slug] = [];
  for (const t of items) {
    for (const slug of (t.ecosystems || [])) {
      if (byEco[slug]) byEco[slug].push(t);
    }
  }
  for (const slug of AI_ECOSYSTEM_ORDER) {
    byEco[slug].sort((a, b) => (b.stars || 0) - (a.stars || 0));
  }

  function buildClientI18nJs(lang) {
    const payload = {
      ...T[lang],
      tierLabels: TIER_LABELS[lang]
    };
    return "window.__I18N__=" + JSON.stringify(payload) + ";\n";
  }

  function buildSearchIndex(lang) {
    return items.map((t) => {
      const a = primaryAction(t, lang);
      const tagsShown = (t.tags || []).slice(0, 3).map((x) => tagLabel(lang, x));
      const extraTokens = [];
      if (lang === "zh") {
        if (t.descEn) extraTokens.push(t.descEn);
        (t.tags || []).forEach((x) => { const e = tagLabel("en", x); if (e && e !== x) extraTokens.push(e); });
      } else {
        if (t.desc) extraTokens.push(t.desc);
        (t.tags || []).forEach((x) => extraTokens.push(x));
      }
      (t.tags || []).slice(3).forEach((x) => extraTokens.push(tagLabel(lang, x)));
      (ALIASES[t.id] || []).forEach((x) => extraTokens.push(x));
      if (t.language) extraTokens.push(t.language);
      (t.platforms || []).forEach((p) => { if (PLATFORM_LABELS[p]) extraTokens.push(PLATFORM_LABELS[p]); });
      (t.ecosystems || []).forEach((ek) => extraTokens.push(ek + " " + ecoLabel(lang, ek)));

      return {
        id: t.id,
        n: t.name,
        r: t.repo || "",
        d: descOf(t, lang),
        c: t.category,
        ec: t.ecosystems || [],
        pr: t.pluginRole || "",
        sc: sceneKey(t),
        u: t.usage || [],
        f: formOf(t),
        pm: priceKeyOf(t),
        pl: priceLabelOf(t, lang),
        pt: (t.platforms || []).filter((p) => PLATFORM_LABELS[p]),
        tg: tagsShown,
        st: t.stars || 0,
        lg: t.language || "",
        lc: t.license || "",
        up: t.pushedAt || "",
        ad: t.addedAt || t.pushedAt || "",
        au: authorOf(t),
        tr: deployTier(t),
        tl: tierLabel(t, lang),
        sp: affiliateOf(t) ? 1 : 0,
        ap: t.approved ? 1 : 0,
        ar: t.archived ? 1 : 0,
        ca: t.caution || "",
        al: a.label,
        au2: a.url,
        sr: extraTokens.join(" ").toLowerCase()
      };
    });
  }

  function buildLookupMap() {
    const out = {};
    for (const t of items) {
      const target = t.cloud || t.homepage || t.work_url || (t.repo ? "https://github.com/" + t.repo : "");
      out[t.id] = {
        name: t.name,
        repo: t.repo || "",
        category: t.category,
        stars: t.stars || 0,
        desc: descOf(t, "zh"),
        descEn: descOf(t, "en"),
        target
      };
    }
    return out;
  }

  return {
    ASSET_V, T, PRICING, AFFILIATES, PAGES, APPS, ALIASES,
    items, itemsById, syncedAt, newsDays, readmes, byCat, byEco, catRankMap,
    stacks, stacksByTool, flagshipIds,
    allAuthors, multiAuthorList, multiAuthorSlugs, indexableAuthorSlugs,
    comparePairList, compareToolIds,
    titleNeedsOwner, descOf, leadOf, readmeOf,
    catLabel, ecoLabel, ecoShort, ecoDesc, tagLabel,
    affiliateOf, goPathFor, outRel, baseAction, primaryAction,
    formOf, priceKeyOf, priceLabelOf, authorOf, deployTier, tierLabel,
    buildClientI18nJs, buildSearchIndex, buildLookupMap
  };
}
