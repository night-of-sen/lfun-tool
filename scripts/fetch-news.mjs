// 开源与 AI Agent 每日雷达抓取器：聚合高信噪比 AI/开源动态 + 生态自动打标 + 站内工具双向关联，写入 data/news.json
// 设计原则：任何一步失败都不阻塞构建——源挂了记 failures 继续跑，没有 DEEPSEEK_API_KEY 跳过摘要，脚本永远 exit 0。
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BEIJING = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);

// 高信噪比 AI Agent 与开源生态资讯源（替换掉与工具导航弱相关的泛科技源）
const SOURCES = [
  { name: "OpenAI", url: "https://openai.com/news/rss.xml", filter: false },
  { name: "Hugging Face", url: "https://huggingface.co/blog/feed.xml", filter: false },
  { name: "GitHub Blog", url: "https://github.blog/feed/", filter: true },
  { name: "Simon Willison", url: "https://simonwillison.net/atom/everything/", filter: true },
  { name: "Hacker News", url: "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30", filter: true, type: "algolia" },
];

const AI_WORDS = [
  "ai", "llm", "gpt", "claude", "gemini", "copilot", "deepseek", "openai", "anthropic",
  "mcp", "openclaw", "codex", "cursor", "opencode", "ollama", "vllm", "qwen", "llama",
  "mistral", "rag", "agent", "agents", "workflow", "n8n", "dify", "diffusion", "whisper",
  "open-source", "open source", "github", "cli", "sdk", "model", "models", "skill", "skills"
];
const AI_RE = new RegExp("\\b(" + AI_WORDS.map(function (w) {
  return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}).join("|") + ")\\b", "i");

const ECO_RULES = [
  ["claude-code", /claude|anthropic|skill/i],
  ["chatgpt", /chatgpt|openai|\bgpt\b|gpt-?4|codex/i],
  ["deepseek", /deepseek/i],
  ["gemini-qwen", /gemini|qwen|\bgemma\b/i],
  ["mcp", /\bmcp\b|model[-_\s]?context[-_\s]?protocol/i],
  ["coding-agents", /cursor|opencode|windsurf|aider|cline|copilot|coding[-_\s]?agent/i],
  ["openclaw", /openclaw|nanoclaw|zeroclaw/i],
  ["rag-memory", /\brag\b|firecrawl|ragflow|mem0|vector|embedding/i],
  ["workflows", /\bn8n\b|\bdify\b|langgraph|langchain|crewai|autogen|workflow/i],
  ["local-llm", /ollama|\bvllm\b|llama|gguf|mlx|hugging\s?face|whisper|diffusion|local/i],
  ["browser-gui", /browser[-_\s]?use|computer[-_\s]?use|gui[-_\s]?agent|playwright/i]
];

function tagEcosystems(text) {
  var out = [];
  for (var i = 0; i < ECO_RULES.length; i++) {
    if (ECO_RULES[i][1].test(text)) out.push(ECO_RULES[i][0]);
  }
  return out.slice(0, 3);
}

const PER_SOURCE = 5;
const TOTAL_CAP = 20;
const KEEP_DAYS = 30;

function decode(s) {
  return (s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
}

function pickTag(block, tags) {
  for (var i = 0; i < tags.length; i++) {
    var m = block.match(new RegExp("<" + tags[i] + "[^>]*>([\\s\\S]*?)</" + tags[i] + ">", "i"));
    if (m) return decode(m[1]);
  }
  return "";
}

function pickLink(block) {
  var m = block.match(/<link[^>]*href="([^"]+)"/i);
  if (m) return m[1].trim();
  return pickTag(block, ["link"]);
}

function parseFeed(xml, source) {
  var out = [];
  var blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    var title = pickTag(b, ["title"]);
    var link = pickLink(b);
    var dateRaw = pickTag(b, ["pubDate", "updated", "published", "dc:date"]);
    var d = dateRaw ? new Date(dateRaw) : null;
    if (!title || !link) continue;
    out.push({
      title: title,
      link: link,
      source: source.name,
      date: d && !isNaN(d) ? d.toISOString().slice(0, 10) : BEIJING,
      ts: d && !isNaN(d) ? d.getTime() : 0,
    });
  }
  return pickItems(out, source);
}

function pickItems(out, source) {
  if (source.filter) out = out.filter(function (it) { return AI_RE.test(it.title); });
  out.sort(function (a, b) { return b.ts - a.ts; });
  var cutoff = Date.now() - 72 * 3600 * 1000;
  var fresh = out.filter(function (it) { return it.ts >= cutoff; });
  var picked = fresh.length ? fresh.slice(0, PER_SOURCE) : out.slice(0, 2);
  return picked.map(function (it) {
    return { title: it.title, link: it.link, source: it.source, date: it.date, ts: it.ts };
  });
}

function parseAlgolia(data, source) {
  var hits = (data && Array.isArray(data.hits)) ? data.hits : [];
  var out = [];
  for (var i = 0; i < hits.length; i++) {
    var h = hits[i];
    var title = (h.title || "").trim();
    var link = h.url || (h.objectID ? "https://news.ycombinator.com/item?id=" + h.objectID : "");
    var d = h.created_at ? new Date(h.created_at) : null;
    if (!title || !link) continue;
    out.push({
      title: title,
      link: link,
      source: source.name,
      date: d && !isNaN(d) ? d.toISOString().slice(0, 10) : BEIJING,
      ts: d && !isNaN(d) ? d.getTime() : 0,
    });
  }
  return pickItems(out, source);
}

async function fetchOne(source) {
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 15000);
  try {
    var res = await fetch(source.url, {
      signal: ctrl.signal,
      headers: { "user-agent": "Mozilla/5.0 (compatible; tools.lfun.cloud radar bot)" },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    if (source.type === "algolia") return parseAlgolia(await res.json(), source);
    return parseFeed(await res.text(), source);
  } finally {
    clearTimeout(timer);
  }
}

async function aiSummaries(items) {
  var key = process.env.DEEPSEEK_API_KEY || "";
  if (!key || items.length === 0) return null;
  try {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 60000);
    var res;
    try {
      res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + key,
        },
        body: JSON.stringify({
          model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
          messages: [
            {
              role: "system",
              content: "你是中英双语 AI Agent 与开源工具雷达编辑。只根据给定的标题和链接写内容，绝不编造标题里没有的事实；翻译只翻译不发挥。输出 JSON：{\"summaries\":[{\"link\":\"原链接\",\"zhTitle\":\"中文翻译标题\",\"zh\":\"一句话中文摘要，不超过 40 字\",\"en\":\"One-line English summary, under 20 words\"}],\"rollupZh\":\"2-3 句中文今日 AI 与开源要闻总览\",\"rollupEn\":\"2-3 sentence English daily AI & open-source highlights\"}。",
            },
            {
              role: "user",
              content: items.map(function (it) {
                return "- " + it.title + " | " + it.link + " | " + it.source;
              }).join("\n"),
            },
          ],
          response_format: { type: "json_object" },
          temperature: 0.3,
        }),
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error("DeepSeek HTTP " + res.status);
    var data = await res.json();
    var text = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content : "";
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.summaries)) return null;
    return parsed;
  } catch (e) {
    console.log("  AI 摘要跳过：" + (e.message || e));
    return null;
  }
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (e) {
    return fallback;
  }
}

var newsItems = [];
var failures = [];
for (var s = 0; s < SOURCES.length; s++) {
  try {
    var got = await fetchOne(SOURCES[s]);
    console.log("  " + SOURCES[s].name + "：" + got.length + " 条");
    newsItems = newsItems.concat(got);
  } catch (e) {
    console.log("  " + SOURCES[s].name + " 抓取失败：" + (e.message || e));
    failures.push(SOURCES[s].name);
  }
}

// 跨天链接去重：排除过去 3 天已收录过的新闻链接
var existingNews = await readJson(join(ROOT, "data", "news.json"), { days: [] });
var recentLinks = {};
(existingNews.days || []).filter(function (d) { return d.date !== BEIJING; }).slice(0, 3)
  .forEach(function (d) {
    (d.items || []).forEach(function (it) { if (it.link) recentLinks[it.link] = true; });
  });

var seen = {};
var deduped = newsItems.filter(function (it) {
  if (seen[it.link]) return false;
  seen[it.link] = true;
  return true;
}).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });

var freshOnly = deduped.filter(function (it) { return !recentLinks[it.link]; });
newsItems = (freshOnly.length >= 3 ? freshOnly : deduped).slice(0, TOTAL_CAP)
  .map(function (it) {
    return {
      title: it.title,
      link: it.link,
      source: it.source,
      date: it.date,
      ecosystems: tagEcosystems(it.title + " " + it.source),
    };
  });

// 本站工具动态：对比昨日快照
var sourceData = await readJson(join(ROOT, "scripts", "tools.source.json"), { items: [] });
var toolsData = await readJson(join(ROOT, "data", "tools.json"), { items: [] });
var toolsById = {};
(toolsData.items || []).forEach(function (t) { toolsById[t.id] = t; });
var snapshot = await readJson(join(ROOT, "data", "news-tools-snapshot.json"), null);
var toolsNew = [];
var toolsTrending = [];
var curStars = {};
(toolsData.items || []).forEach(function (t) { curStars[t.id] = t.stars || 0; });
if (snapshot && Array.isArray(snapshot.ids)) {
  var oldIds = {};
  snapshot.ids.forEach(function (id) { oldIds[id] = true; });
  (sourceData.items || []).forEach(function (it) {
    if (!oldIds[it.id]) {
      var t = toolsById[it.id];
      if (t) toolsNew.push({ id: t.id, name: t.name, repo: t.repo, stars: t.stars || 0 });
    }
  });
  var gains = [];
  Object.keys(curStars).forEach(function (id) {
    var gain = curStars[id] - ((snapshot.stars || {})[id] || 0);
    if (gain > 0 && toolsById[id]) {
      gains.push({ id: id, name: toolsById[id].name, repo: toolsById[id].repo,
        stars: curStars[id], gain: gain });
    }
  });
  gains.sort(function (a, b) { return b.gain - a.gain; });
  toolsTrending = gains.slice(0, 6);
} else {
  console.log("  首次运行：只建快照，本站动态从明日开始");
}
await writeFile(join(ROOT, "data", "news-tools-snapshot.json"),
  JSON.stringify({ date: BEIJING,
    ids: (sourceData.items || []).map(function (it) { return it.id; }),
    stars: curStars }, null, 2) + "\n", "utf8");

// AI 双语摘要（无 key 或失败时自动跳过）
var ai = await aiSummaries(newsItems);
var sumByLink = {};
var rollupZh = null;
var rollupEn = null;
if (ai) {
  ai.summaries.forEach(function (sm) { if (sm.link) sumByLink[sm.link] = sm; });
  rollupZh = ai.rollupZh || null;
  rollupEn = ai.rollupEn || null;
}
newsItems = newsItems.map(function (it) {
  var sm = sumByLink[it.link];
  return {
    title: it.title,
    link: it.link,
    source: it.source,
    date: it.date,
    ecosystems: it.ecosystems || [],
    zhTitle: sm && sm.zhTitle ? sm.zhTitle : null,
    zh: sm && sm.zh ? sm.zh : null,
    en: sm && sm.en ? sm.en : null,
  };
});

var days = Array.isArray(existingNews.days) ? existingNews.days : [];
var today = {
  date: BEIJING,
  items: newsItems,
  toolsNew: toolsNew,
  toolsTrending: toolsTrending,
  rollupZh: rollupZh,
  rollupEn: rollupEn,
  failures: failures,
};
days = [today].concat(days.filter(function (d) { return d.date !== BEIJING; })).slice(0, KEEP_DAYS);

await writeFile(join(ROOT, "data", "news.json"),
  JSON.stringify({ updatedAt: new Date().toISOString(), days: days }, null, 2) + "\n", "utf8");
console.log("已写入 data/news.json：" + BEIJING + " 共 " + newsItems.length + " 条资讯，新增工具 " +
  toolsNew.length + "，星数飙升 " + toolsTrending.length + "，失败源 " + failures.length);
