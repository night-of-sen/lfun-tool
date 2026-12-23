#!/usr/bin/env node
// 从 GitHub API 同步星数 / 语言 / 许可证 / 活跃度 / 首页
//
// 用法:
//   node scripts/sync-github.mjs              增量同步（跳过 12 小时内已同步的条目）
//   node scripts/sync-github.mjs --fresh=1    只跳过 1 小时内已同步的
//   node scripts/sync-github.mjs --force      忽略新鲜度，全部重拉
//   node scripts/sync-github.mjs --only=a,b   只同步指定 id（用于新增条目，省配额）
//
// 环境变量 GITHUB_TOKEN 可选，用于提高限额（未认证: core 60 次/小时）
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SRC = resolve(ROOT, "scripts/tools.source.json");
const OUT = resolve(ROOT, "data/tools.json");

const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const APPROVED_ONLY = args.includes("--approved-only");
const freshArg = args.find((a) => a.startsWith("--fresh="));
const FRESH_HOURS = freshArg ? Number(freshArg.split("=")[1]) : 12;
const onlyArg = args.find((a) => a.startsWith("--only="));
const ONLY = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").filter(Boolean)) : null;

const token = process.env.GITHUB_TOKEN || "";
const headers = { "User-Agent": "gh-tools-collection", Accept: "application/vnd.github+json" };
if (token) headers.Authorization = "Bearer " + token;

const source = JSON.parse(await readFile(SRC, "utf8"));
let items = source.items;

// 上次同步结果
const prevMap = {};
try {
  const prev = JSON.parse(await readFile(OUT, "utf8"));
  for (const t of prev.items) prevMap[t.id] = t;
} catch (e) {}

// 真实收录日期回填表：GitHub 工具首次入库的北京时间日期（由 data/tools.json 的 git 历史算出，一次性）。
// 同步时：prev 有 addedAt 用 prev；老工具没有的查回填表；全新工具用本次同步日。
// 回填表不随同步自更新——新工具的 addedAt 写进 data/tools.json 后，下次由 prev 保留。
let ADDED_AT_BACKFILL = {};
try { ADDED_AT_BACKFILL = JSON.parse(await readFile(resolve(ROOT, "scripts/added-at-backfill.json"), "utf8")); } catch (e) {}

// ---- 已通过收录自动上架 ----
// 后台改 approved 的提交由线上接口吐出，本脚本每天构建时合并进来，无需手动改 source.json。
// 接口某天拉不到时，上次已上架的 approved 条目仍保留（不掉线）；下架需手动从 data/tools.json 删除。
// 无仓库的网页提交（work_url）同样由接口吐出，直接进 developer-submissions 分类，不走 GitHub 拉取。
// 环境变量 LFUN_APPROVED_URL 可覆盖接口地址；本地文件路径可用于测试。
const APPROVED_URL = process.env.LFUN_APPROVED_URL || "https://lfun.cloud/api/approved-tools.php";

function normalizeRepo(s) {
  return String(s || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/$/, "").toLowerCase();
}
function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tool";
}
function prettify(repoName) {
  return String(repoName).split(/[-_]+/).map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
}
// topics 关键词 -> 站内 14 个再平衡主分类（与 discover.mjs 同步）
const TOPIC_CAT = [
  [/^(awesome|awesome-list|curated-list|roadmap|interview|tutorial|course|learn|books|cheatsheet|datasets)$/, "learning-lists"],
  [/^(llm-inference|text-to-speech|tts|asr|ocr|diffusion|text-to-image|text-to-video|computer-vision|fine-tuning|speech-recognition|ollama|vllm|pytorch|tensorflow)$/, "ai-models"],
  [/^(ai|llm|gpt|machine-learning|deep-learning|neural|transformer|agent|agents|mcp|autonomous|claude|copilot)/, "ai-agents"],
  [/^(game|gaming|godot|bevy)/, "fun-games"],
  [/^(video|ffmpeg|streaming|webrtc|audio|music|podcast)/, "video-media"],
  [/^(image|photo|screenshot|design|figma|diagram|whiteboard|mermaid|graph)/, "design-creativity"],
  [/^(security|privacy|encryption|password|auth|oauth|login|database|sql|postgres|mysql|vector-database|sqlite|docker|kubernetes|devops|homelab|selfhosted|self-hosted|monitoring|observability|logging|metrics|network|proxy|vpn|dns|wireguard)/, "infra-security"],
  [/^(react|vue|svelte|angular|nextjs|nuxt|astro|django|fastapi|flask|spring|laravel|tailwind|bootstrap|ui|components|css|icons|framework|sdk|library|orm|charts|visualization)/, "dev-frameworks"],
  [/^(editor|ide|neovim|vscode|cli|terminal|shell|tui|command-line|git)/, "dev-tools"],
  [/^(browser|chrome-extension|firefox|downloader|download|form|survey|productivity)/, "productivity"],
  [/^(mobile|ios|android|flutter|react-native|iot|raspberry-pi|arduino|home-assistant|esp32)/, "mobile-iot"],
  [/^(finance|trading|crypto|bitcoin|blockchain|payment|stripe|billing|ecommerce|crm|erp)/, "business-support"],
  [/^(email|smtp|chat|messaging|discord|slack|seo|analytics|marketing)/, "marketing-growth"],
  [/^(documentation|markdown|notes|note-taking|wiki|cms|blog|static-site)/, "writing-knowledge"],
];
function categoryFor(topics) {
  const ts = (topics || []).map((t) => String(t).toLowerCase());
  for (const [re, cat] of TOPIC_CAT) {
    if (ts.some((t) => re.test(t))) return cat;
  }
  return "dev-tools";
}

async function fetchApproved() {
  const local = APPROVED_URL.replace(/^file:\/\//, "");
  if (local.startsWith("/")) {
    try {
      const data = JSON.parse(await readFile(local, "utf8"));
      return parseApprovedItems(data);
    } catch (e) {
      console.log("  已通过清单读取失败: " + e.message);
      if (APPROVED_ONLY) process.exit(1);
      return [];
    }
  }
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const sep = APPROVED_URL.includes("?") ? "&" : "?";
      const url = APPROVED_URL + sep + "_=" + Date.now();
      const res = await fetch(url, {
        headers: { "User-Agent": "lfun-tool-sync", "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = JSON.parse(await res.text());
      return parseApprovedItems(data);
    } catch (e) {
      lastErr = e;
      const reason = (e && e.cause && e.cause.message) ? `${e.message} (${e.cause.message})` : String(e && e.message || e);
      console.log(`  已通过清单拉取第 ${attempt}/3 次失败: ${reason}`);
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2500));
    }
  }
  if (APPROVED_ONLY) {
    console.error("  --approved-only 模式下已通过清单 3 次拉取均失败，中止发布。");
    process.exit(1);
  }
  console.log("  已通过清单拉取失败，本轮只用上次缓存: " + (lastErr ? lastErr.message : "unknown"));
  return [];
}

function parseApprovedItems(data) {
  if (!data || !Array.isArray(data.items)) return [];
  // GitHub 仓库与网页提交都在同一接口里：仓库走 GitHub 拉取分支，无仓库的网页提交走 work_url 直上分支
  return data.items.map((x) => ({
    repo: normalizeRepo(x.repo),
    tier: x.tier || "free",
    name: String(x.name || "").trim(),
    work_url: String(x.work_url || "").trim(),
    oneliner: String(x.oneliner || "").trim(),
    tags: Array.isArray(x.tags) ? x.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3) : [],
    screenshot_url: String(x.screenshot_url || "").trim(),
    video_url: String(x.video_url || "").trim(),
    price_model: String(x.price_model || "").trim(),
    form: String(x.form || "").trim(),
  }));
}

const approvedList = await fetchApproved();
const existingRepos = new Set(items.map((t) => (t.repo || "").toLowerCase()));
const existingIds = new Set(items.map((t) => t.id));
function uniqueId(base) {
  let id = base, n = 2;
  while (existingIds.has(id)) id = base + "-" + n++;
  return id;
}
const approvedIds = new Set();
function pushApprovedSkeleton({ id, name, repo, category, desc, tags, usage, scene, cloud, seed, homepage, descEn, pushedAt, submitted, screenshot_url, video_url, price_model, form }) {
  items.push({
    id, name, repo, category, desc: desc || "", tags: tags || [],
    usage: usage || [], platforms: [], caution: "", scene: scene || "", cloud: cloud || "",
    seed: seed || { stars: 0, language: "", license: "" },
    homepage: homepage ?? null, descEn: descEn || "", pushedAt: pushedAt || "", _approved: true,
    _web: submitted === true,
    screenshot_url: screenshot_url || "", video_url: video_url || "",
    price_model: price_model || "", form: form || "",
  });
  if (repo) existingRepos.add(repo.toLowerCase());
  existingIds.add(id);
  approvedIds.add(id);
}

// 网页提交判定：有作品链接、且仓库为空或不是 GitHub 仓库形态（非 github.com 的完整 URL）
function isWebSubmission(a) {
  if (!a.work_url) return false;
  if (!a.repo) return true;
  return a.repo.includes("://");
}
for (const a of approvedList) {
  if (isWebSubmission(a)) continue; // 网页提交走下面的 work_url 直上分支，不消耗 GitHub 拉取
  if (!a.repo || existingRepos.has(a.repo)) continue;
  const repoName = a.repo.split("/")[1] || "tool";
  pushApprovedSkeleton({ id: uniqueId(slugify(repoName)), name: prettify(repoName), repo: a.repo, category: "dev-tools" });
}
// 网页提交自动上架：无仓库的 approved 提交由 work_url 直接上架，统一进 developer-submissions 分类。
// 卡片只放云版按钮，不写星数/语言/许可证等无法核实的数据；不消耗 GitHub API 配额。
const WEB_CAT = "developer-submissions";
const webHomepages = new Set();
const sourceHomepages = new Set(items.map((t) => (t.homepage || "").toLowerCase()).filter(Boolean));
const prevWebByHomepage = {};
for (const p of Object.values(prevMap)) {
  if (p && p.approved === true && p.submitted === true && p.homepage) prevWebByHomepage[p.homepage.toLowerCase()] = p;
}
for (const a of approvedList) {
  if (!isWebSubmission(a)) continue;
  const hp = a.work_url.trim();
  const key = hp.toLowerCase();
  if (!hp || webHomepages.has(key) || sourceHomepages.has(key)) continue;
  webHomepages.add(key);
  const prev = prevWebByHomepage[key];
  pushApprovedSkeleton({
    id: prev ? prev.id : uniqueId(slugify(a.name || "web-tool")),
    name: a.name || "Web Tool", repo: "", category: WEB_CAT,
    desc: a.oneliner || "", tags: a.tags || [], usage: ["online"],
    cloud: hp, seed: { stars: 0, language: "", license: "" },
    homepage: hp, descEn: a.oneliner || "", pushedAt: "",
    screenshot_url: a.screenshot_url, video_url: a.video_url,
    price_model: a.price_model, form: a.form,
    submitted: true,
  });
}
// 上次已上架的 approved 条目：接口漏掉时也保留（仓库与网页提交都保留）
for (const p of Object.values(prevMap)) {
  if (!p || p.approved !== true) continue;
  if (!p.repo && !p.submitted) continue;
  if (p.repo && existingRepos.has(String(p.repo).toLowerCase())) continue;
  if (!p.repo && p.homepage && webHomepages.has(p.homepage.toLowerCase())) continue;
  pushApprovedSkeleton({
    id: p.id, name: p.name, repo: p.repo || "", category: p.category || WEB_CAT,
    desc: p.desc, tags: p.tags, usage: p.usage, scene: p.scene, cloud: p.cloud,
    seed: { stars: p.stars || 0, language: p.language || "", license: p.license || "" },
    homepage: p.homepage, descEn: p.descEn, pushedAt: p.pushedAt,
    screenshot_url: p.screenshot_url, video_url: p.video_url,
    price_model: p.price_model, form: p.form,
    submitted: p.submitted === true,
  });
}
console.log("  已通过收录合并: 接口 " + approvedList.length + " 条，本轮上架条目 " + approvedIds.size + " 个");

// homepage 三态：null/undefined 从 GitHub 读，"" 表示确认没有，其他写死
function resolveHome(it, gh) {
  if (it.homepage === undefined || it.homepage === null) return gh || "";
  return it.homepage;
}

// 哪些条目还算新鲜，可以不消耗配额
function isFresh(p) {
  if (!p || !p.syncOk || !p.syncedAt) return false;
  const age = Date.now() - Date.parse(p.syncedAt);
  return age >= 0 && age < FRESH_HOURS * 3600 * 1000;
}

const skipped = [];
const fetchList = [];
for (const it of items) {
  if (it._web) { skipped.push(it.id); continue; } // 网页提交不走 GitHub 拉取
  if (APPROVED_ONLY && !it._approved) { skipped.push(it.id); continue; }
  if (ONLY && !ONLY.has(it.id)) { skipped.push(it.id); continue; }
  const p = prevMap[it.id];
  if (!FORCE && !ONLY && isFresh(p)) skipped.push(it.id);
  else fetchList.push(it);
}

console.log(
  "共 " + items.length + " 个条目 | 需请求 " + fetchList.length +
  " | 跳过(缓存新鲜 " + FRESH_HOURS + "h) " + skipped.length +
  (token ? " | 已带 token" : " | 未认证(限额 60/小时)")
);

const fetched = new Map();
async function fetchRepo(repo) {
  const r = await fetch("https://api.github.com/repos/" + repo, { headers });
  if (!r.ok) throw new Error(r.status + " " + (r.status === 403 ? "限流" : r.statusText));
  return r.json();
}

const CONCURRENCY = 4;
for (let i = 0; i < fetchList.length; i += CONCURRENCY) {
  const batch = fetchList.slice(i, i + CONCURRENCY);
  const data = await Promise.all(batch.map((it) => fetchRepo(it.repo).catch((e) => ({ __err: e.message }))));
  for (let j = 0; j < batch.length; j++) {
    fetched.set(batch[j].id, data[j]);
    const d = data[j];
    if (d.__err) console.log("  ✗ " + batch[j].repo + " -> " + d.__err);
    else console.log("  ✓ " + d.full_name + "  " + d.stargazers_count + "★");
  }
  if (i + CONCURRENCY < fetchList.length) await new Promise((r) => setTimeout(r, 900));
}

const now = new Date().toISOString();
let ok = 0, stale = 0, skippedN = 0;

// 已通过条目：拉取成功时按 topics 定分类与标签；新条目拉取失败时本轮不上架（下次重试），
// 已上架过的沿用缓存，不掉线
for (const it of items) {
  if (!it._approved) continue;
  const d = fetched.get(it.id);
  if (d && !d.__err) {
    it.category = categoryFor(d.topics);
    it.tags = (d.topics || []).slice(0, 4);
  }
}
items = items.filter((it) => {
  if (!it._approved) return true;
  if (it._web) return true; // 网页提交无需 GitHub 拉取，不因拉取失败掉线
  if (prevMap[it.id] && prevMap[it.id].approved === true) return true;
  const d = fetched.get(it.id);
  if (!d || d.__err) { console.log("  ✗ 已通过条目拉取失败，本轮不上架: " + it.repo); return false; }
  return true;
});

const outItems = items.map((it) => {
  const p = prevMap[it.id] || {};
  // 真实收录日期：prev > 回填表 > 本次同步日；GitHub 工具与网页提交同一口径
  const addedAt = p.addedAt || ADDED_AT_BACKFILL[it.id] || now.slice(0, 10);
  const base = {
    id: it.id, name: it.name, repo: it.repo, category: it.category,
    desc: it.desc, tags: it.tags,
    usage: it.usage || ["online"],
    platforms: it.platforms || [],
    caution: it.caution || "",
    scene: it.scene || "",
    cloud: it.cloud || "",
    // 盈利化字段（PRD 模块二）：可空，向后兼容
    affiliate_url: it.affiliate_url || "",
    affiliate_enabled: it.affiliate_enabled === true,
    ...(it._approved ? { approved: true } : {}),
    ...(it._web ? { submitted: true } : {}),
    ...(it.screenshot_url ? { screenshot_url: it.screenshot_url } : {}),
    ...(it.video_url ? { video_url: it.video_url } : {}),
    ...(it.price_model ? { price_model: it.price_model } : {}),
    ...(it.form ? { form: it.form } : {}),
    ...(Array.isArray(it.ecosystems) ? { ecosystems: it.ecosystems } : (Array.isArray(p.ecosystems) ? { ecosystems: p.ecosystems } : {})),
    ...(it.pluginRole ? { pluginRole: it.pluginRole } : (p.pluginRole ? { pluginRole: p.pluginRole } : {})),
    addedAt,
  };
  const d = fetched.get(it.id);

  // 网页提交：无需 GitHub 数据即完整，直接输出，不计入缺数据；收录日期写 addedAt（真实上架日，见上方 base）
  if (it._web) {
    return { ...base,
      homepage: it.homepage || "",
      stars: 0, language: "", license: "",
      archived: false, pushedAt: "",
      descEn: it.descEn || it.desc || "",
      syncOk: true, syncedAt: now,
    };
  }

  if (d && !d.__err) {
    ok++;
    return { ...base,
      homepage: resolveHome(it, d.homepage),
      stars: d.stargazers_count,
      language: d.language || it.seed.language,
      license: d.license && d.license.spdx_id && d.license.spdx_id !== "NOASSERTION" ? d.license.spdx_id : it.seed.license,
      archived: !!d.archived,
      pushedAt: (d.pushed_at || "").slice(0, 10),
      descEn: d.description || it.descEn || "",
      syncOk: true,
      syncedAt: now,
    };
  }

  if (d && d.__err) {
    stale++;
    // 本轮失败 -> 沿用上次结果，并保留上次的 syncOk（不要假装也是失败）
    return { ...base,
      homepage: resolveHome(it, p.homepage),
      stars: p.stars > 0 ? p.stars : it.seed.stars,
      language: p.language || it.seed.language,
      license: p.license || it.seed.license,
      archived: typeof it.archived === "boolean" ? it.archived : !!p.archived,
      pushedAt: p.pushedAt || it.pushedAt || "",
      descEn: p.descEn || it.descEn || "",
      syncOk: p.syncOk === true,
      syncedAt: p.syncedAt || "",
    };
  }

  // 跳过：沿用缓存，只覆盖源文件里可能改过的字段
  skippedN++;
  return { ...base,
    homepage: resolveHome(it, p.homepage),
    stars: p.stars > 0 ? p.stars : it.seed.stars,
    language: p.language || it.seed.language,
    license: p.license || it.seed.license,
    archived: typeof it.archived === "boolean" ? it.archived : !!p.archived,
    pushedAt: p.pushedAt || it.pushedAt || "",
    descEn: p.descEn || it.descEn || "",
    syncOk: p.syncOk === true,
    syncedAt: p.syncedAt || "",
  };
});

outItems.sort((a, b) => (b.stars || 0) - (a.stars || 0));
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({
  generatedAt: now,
  count: outItems.length,
  items: outItems,
}, null, 2), "utf8");

const missing = outItems.filter((t) => !t.syncOk).length;
console.log("");
console.log("结果: 新拉取 " + ok + " / 用缓存 " + skippedN + " / 失败沿用 " + stale);
console.log("仍缺完整数据的条目: " + missing);
if (missing > 0) console.log("提示: 等限额恢复后再跑一次即可补齐（脚本会自动只请求缺的那些）。");
console.log("已写入 -> " + OUT);
