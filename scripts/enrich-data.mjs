#!/usr/bin/env node
// 数据清洗、去重、分类再平衡、11 大 AI Agent 插件生态标注、usage/form 回填与双语描述净化脚本
// 幂等执行：既可一次性清洗存量，也接入 CI 在 sync-github 之后自动补齐新发现条目
import { readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOOLS_PATH = resolve(ROOT, "data/tools.json");
const SRC_PATH = resolve(ROOT, "scripts/tools.source.json");
const DESC_ZH_PATH = resolve(ROOT, "data/desc-zh.json");
const READMES_PATH = resolve(ROOT, "data/readmes.json");
const LEADS_PATH = resolve(ROOT, "scripts/tool-leads.json");

const data = JSON.parse(await readFile(TOOLS_PATH, "utf8"));
const src = JSON.parse(await readFile(SRC_PATH, "utf8"));
let descZh = {};
try { descZh = JSON.parse(await readFile(DESC_ZH_PATH, "utf8")); } catch (e) {}
let readmes = {};
try { readmes = JSON.parse(await readFile(READMES_PATH, "utf8")); } catch (e) {}
let leads = {};
try { leads = JSON.parse(await readFile(LEADS_PATH, "utf8")).items || {}; } catch (e) {}

const CJK_RE = /[\u4e00-\u9fff]/;

// 0. 合并/去重明确因组织改名而重复入库的项目（opencode: sst/opencode -> anomalyco/opencode）
function dedupeList(list) {
  const hasPrimary = list.some((t) => t.id === "opencode");
  const secondary = list.find((t) => t.id === "opencode-2");
  if (hasPrimary && secondary) {
    const out = [];
    for (const t of list) {
      if (t.id === "opencode-2") continue;
      if (t.id === "opencode") {
        t.repo = secondary.repo || "anomalyco/opencode";
        if (secondary.stars > (t.stars || 0)) t.stars = secondary.stars;
      }
      out.push(t);
    }
    return { list: out, removed: 1 };
  }
  return { list, removed: 0 };
}

const d1 = dedupeList(data.items || []);
data.items = d1.list;
const d2 = dedupeList(src.items || []);
src.items = d2.list;

const COMMUNITY_CAT_MAP = {
  "mangatranslate": "design-creativity",
  "what-time-zone-am-i": "productivity",
  "foxphone": "mobile-iot",
  "repostit-clips": "video-media"
};

function combinedText(t) {
  return [
    t.id || "",
    t.name || "",
    t.repo || "",
    t.descEn || "",
    t.desc || "",
    (t.tags || []).join(" ")
  ].join(" ").toLowerCase();
}

function isLearningOrList(t) {
  const id = (t.id || "").toLowerCase();
  const repo = (t.repo || "").toLowerCase();
  const desc = ((t.descEn || "") + " " + (t.desc || "")).toLowerCase();
  const tags = (t.tags || []).map((x) => String(x).toLowerCase());
  if ((t.usage || []).includes("list")) return true;
  if (/^awesome[-_]|[-_]awesome$|public-apis|free-programming|build-your-own|cs-notes|javaguide|python-100-days|33-js-concepts|system-design|coding-interview|developer-roadmap|you-dont-know-js|the-art-of-command|for-beginners|cheatsheet|roadmap|interview|books$|papers$|datasets?$|curated-list|hello-agents|learn-/.test(id)) return true;
  if (/(^|\/)(awesome|awesome-|free-programming|coding-interview|system-design|developer-roadmap)/.test(repo)) return true;
  if (tags.some((x) => /^(awesome|awesome-list|curated-list|roadmap|interview|tutorial|course|books|cheatsheet|datasets|learning|education|prompts|study|清单|教程|面试|学习|资料)$/.test(x))) return true;
  if (/\b(curated list|awesome list|free books|interview preparation|interview guide|study plan|roadmap to|collection of .* lists|prompts? collection|for beginners|step-by-step tutorial|from scratch course|exercises dataset)\b/i.test(desc)) return true;
  if (!t.language && /\b(list|collection|guide|handbook|notes|cookbook|resources|curriculum)\b/i.test(desc)) return true;
  if (t.language === "Markdown" && !/\b(mcp|skill|agent|cli|plugin|extension)\b/i.test(id + " " + desc)) return true;
  return false;
}

function isAiModel(t) {
  const text = combinedText(t);
  const tags = (t.tags || []).map((x) => String(x).toLowerCase());
  if (/\b(inference|ollama|vllm|llama\.cpp|llama-cpp|ggml|gguf|mlx|sglang|tensorrt|transformers|diffusers|stable-diffusion|comfyui|whisper|tts|text-to-speech|speech-to-text|voice cloning|voice-cloning|asr|ocr|image generation|video generation|fine-tun|finetun|lora|qlora|unsloth|qwen|deepseek|llama|gemma|mistral|wan2|ltx-|trellis|dinov|yolo|gfpgan|sam2|flux|kokoro|bark|f5-tts|chatterbox|voxcpm|open-webui|gpt4all|jan|localai|lm-studio|pytorch|tensorflow|keras|jax|onnx)\b/i.test(text)) {
    if (!/\b(mcp-server|claude-code|coding-agent|browser-use|agent-framework|multi-agent)\b/i.test(text)) {
      return true;
    }
  }
  if (tags.some((x) => /^(llm-inference|text-to-speech|tts|asr|ocr|diffusion|text-to-image|text-to-video|computer-vision|deep-learning|machine-learning|pytorch|tensorflow|fine-tuning|speech-recognition|voice)$/.test(x))) {
    return true;
  }
  return false;
}

function isDevFramework(t) {
  const text = combinedText(t);
  const tags = (t.tags || []).map((x) => String(x).toLowerCase());
  if (/\b(framework|ui library|component library|components|react|vue|svelte|angular|nextjs|next\.js|nuxt|astro|remix|django|fastapi|flask|spring|laravel|rails|express|nestjs|hono|elysia|gin|fiber|actix|axum|tailwind|bootstrap|shadcn|radix|chakra|ant-design|element-ui|echarts|chart\.js|d3|three\.js|pixi|gsap|framer|motion|orm|prisma|drizzle|typeorm|graphql|trpc|zod|redux|zustand|axios|lodash|dayjs|sharp|ffmpeg\.wasm|wasm|sdk|library for|toolkit for|javascript library|python library|rust crate|go library|ui kit|css framework|icon|icons|font-awesome|tabler-icons|lucide|normalize\.css)\b/i.test(text)) {
    if (!/\b(editor|ide|terminal|neovim|vim|vscode|shell|cli tool|command-line tool|package manager|debugger|git client)\b/i.test(text)) {
      return true;
    }
  }
  if (tags.some((x) => /^(framework|library|sdk|ui|components|react|vue|css|icons|web-framework|backend|frontend|orm|state-management|visualization|charts|animation)$/.test(x))) {
    return true;
  }
  return false;
}

function rebalanceCategory(t) {
  if (t.category === "developer-submissions") {
    return COMMUNITY_CAT_MAP[t.id] || "productivity";
  }
  if (isLearningOrList(t)) return "learning-lists";
  if (t.category === "ai-agents" && isAiModel(t)) return "ai-models";
  if (t.category === "dev-tools" && isDevFramework(t)) return "dev-frameworks";
  return t.category || "dev-tools";
}

function inferUsage(t) {
  const existing = Array.isArray(t.usage) ? t.usage.filter(Boolean) : [];
  if (existing.length > 0) return existing;

  const text = combinedText(t);
  const tags = (t.tags || []).map((x) => String(x).toLowerCase());
  const r = readmes[t.id] || {};
  const hasDocker = !!(r.docker || t.dockerCmd);
  const out = new Set();

  if (t.category === "learning-lists" || isLearningOrList(t)) {
    out.add("list");
    return [...out];
  }

  if (/\b(chrome extension|browser extension|firefox extension|edge extension|userscript|tampermonkey|violentmonkey|ublock|webextension|add-on|addon)\b/i.test(text) ||
      tags.some((x) => /^(chrome-extension|browser-extension|firefox-extension|userscript|extension)$/.test(x))) {
    out.add("extension");
  }
  if (/\b(android app|ios app|mobile app|apk|ipa|f-droid|iphone|ipad|react native app|flutter app)\b/i.test(text) ||
      (t.category === "mobile-iot" && /\b(android|ios|kotlin|swift|apk|mobile)\b/i.test(text) && !/\b(framework|sdk|library|esp32|arduino|zigbee|home-assistant)\b/i.test(text))) {
    out.add("mobile");
  }
  if (hasDocker ||
      /\b(self-hosted|selfhost|docker|kubernetes|k8s|homelab|web ui|webui|dashboard|cms|wiki|erp|crm|helpdesk|media server|home server|reverse proxy|database|analytics platform|monitoring|status page|password manager|cloud storage|chat server|forum|git server|workflow automation|low-code|no-code|open-source alternative to)\b/i.test(text) ||
      tags.some((x) => /^(self-hosted|selfhosted|docker|homelab|server|web-app|cms|wiki|dashboard|monitoring|database)$/.test(x))) {
    out.add("selfhost");
  }
  if (/\b(cli|command-line|command line|terminal|tui|shell|zsh|bash|fish|tmux|neovim|vim|curl|grep|find|ls|cat|git|package manager|cli tool|coding agent|claude code|codex|mcp server|mcp-server)\b/i.test(text) ||
      tags.some((x) => /^(cli|terminal|tui|shell|command-line|mcp|neovim|vim|cli-tool)$/.test(x))) {
    out.add("cli");
  }
  if (/\b(desktop app|desktop client|electron|tauri|macos|windows|linux app|cross-platform app|gui|ide|code editor|text editor|browser|media player|video editor|image editor|screenshot|screen recorder|launcher|file manager|emulator|game engine|open-source game|2d game|3d game|fps|rpg|debloat|optimizer|window manager)\b/i.test(text) ||
      t.category === "fun-games" ||
      tags.some((x) => /^(desktop|electron|tauri|macos|windows|gui|editor|ide|browser|game|emulator)$/.test(x))) {
    out.add("desktop");
  }

  const hp = (t.homepage || t.work_url || "").toLowerCase();
  const hasRealWebHp = hp && !/github\.com|github\.io\/.*docs|readthedocs|npmjs\.com|pypi\.org|crates\.io|pkg\.go\.dev|huggingface\.co\/papers|arxiv\.org/.test(hp);
  if (t.form === "web" || t.approved ||
      (hasRealWebHp && /\b(online|web app|webapp|browser-based|in your browser|playground|hosted|saas|live demo|web tool|generator|converter|visualizer|whiteboard|canvas|diagram)\b/i.test(text))) {
    out.add("online");
  }
  if (t.category === "dev-frameworks" ||
      /\b(framework|library|sdk|package|crate|module|toolkit|engine|runtime|compiler|parser|orm|driver|component|ui kit|css|icon|font|plugin|skill|skills|agent framework|api|model|weights|pytorch|tensorflow|inference|fine-tuning|benchmark|dataset)\b/i.test(text) ||
      tags.some((x) => /^(library|framework|sdk|package|component|plugin|api|model|llm|machine-learning|deep-learning|skills|agent-skills)$/.test(x))) {
    out.add("lib");
  }

  if (out.size === 0) {
    if (hasRealWebHp && !t.repo) out.add("online");
    else if (t.language === "Markdown" || !t.language) out.add("list");
    else if (["Shell", "PowerShell", "Dockerfile", "Makefile", "Vim Script", "Lua"].includes(t.language)) out.add("cli");
    else out.add("lib");
  }

  return [...out];
}

// 11 大 AI Agent 与模型插件生态识别规则
const ECO_RULES = [
  ["claude-code", /claude[-_\s]?code|claude[-_\s]?skill|anthropic|ccusage|claude[-_\s]?mem|claude[-_\s]?squad|claude[-_\s]?router|superpowers/i],
  ["chatgpt", /chatgpt|openai|\bgpt\b|gpt-?4|codex|whisper/i],
  ["deepseek", /deepseek/i],
  ["gemini-qwen", /gemini|qwen|\bgemma\b/i],
  ["mcp", /\bmcp\b|model[-_\s]?context[-_\s]?protocol|fastmcp|smithery|context7/i],
  ["coding-agents", /cursor|opencode|windsurf|aider|cline|openhands|swe[-_\s]?agent|coding[-_\s]?agent|copilot|cc[-_\s]?switch|spec[-_\s]?kit/i],
  ["openclaw", /openclaw|nanoclaw|zeroclaw|claw[-_\s]?code|\bclaw\b/i],
  ["rag-memory", /\brag\b|firecrawl|ragflow|mem0|memos|mempalace|docling|\bocr\b|scrapling|graphrag|vector[-_\s]?database|crawler/i],
  ["workflows", /\bn8n\b|\bdify\b|coze|langgraph|langchain|crewai|autogen|metagpt|flowise|langflow|voltagent|multi[-_\s]?agent|workflow/i],
  ["local-llm", /ollama|\bvllm\b|llama[-._]?cpp|open[-_\s]?webui|comfyui|sd[-_\s]?webui|cherry[-_\s]?studio|\bjan\b|gpt4all|unsloth|sglang|localai|gguf|mlx|whisper|\btts\b|text-to-speech|diffusion|transformers|lmstudio/i],
  ["browser-gui", /browser[-_\s]?use|computer[-_\s]?use|stagehand|gui[-_\s]?agent|autoglm|ui[-_\s]?tars|page[-_\s]?agent/i]
];

function inferEcosystems(t) {
  const txt = combinedText(t);
  const matched = [];
  for (const [slug, re] of ECO_RULES) {
    if (re.test(txt)) matched.push(slug);
  }
  return matched;
}

function inferPluginRole(t, ecosystems) {
  const txt = combinedText(t);
  if (!ecosystems.length && t.category !== "ai-agents" && t.category !== "ai-models") return "";
  if (ecosystems.includes("mcp") || /\bmcp\b|model[-_\s]?context[-_\s]?protocol/i.test(txt)) return "mcp";
  if (ecosystems.includes("browser-gui")) return "browser";
  if (/\bskills?\b|slash[-_\s]?command|subagent|prompts?|awesome-claude|harness|rules/i.test(txt)) return "skill";
  if (ecosystems.includes("workflows") || /\b(n8n|dify|langgraph|crewai|autogen|flowise|langflow|coze)\b/i.test(txt)) return "workflow";
  if (ecosystems.includes("local-llm") || /\b(ollama|vllm|llama\.cpp|open-webui|comfyui|whisper|tts)\b/i.test(txt)) return "runtime";
  if (ecosystems.includes("rag-memory") || /\b(rag|firecrawl|ragflow|mem0|memos|ocr)\b/i.test(txt)) return "rag";
  if (ecosystems.includes("coding-agents") || (t.usage || []).includes("cli")) return "cli";
  return "";
}

const CAT_ZH_FALLBACK = {
  "ai-agents": "AI 智能体与插件", "ai-models": "AI 模型与推理", "dev-tools": "开发工具",
  "dev-frameworks": "开发框架与组件", "infra-security": "运维安全与自托管", "design-creativity": "设计与图形",
  "video-media": "音视频处理", "writing-knowledge": "写作与知识库", "productivity": "效率工具",
  "marketing-growth": "增长与营销", "business-support": "商业与团队协作", "mobile-iot": "移动与物联网",
  "fun-games": "游戏与趣味", "learning-lists": "学习资料与清单"
};
const CAT_EN_FALLBACK = {
  "ai-agents": "AI agent & plugin", "ai-models": "AI model & inference", "dev-tools": "developer",
  "dev-frameworks": "framework & library", "infra-security": "infrastructure & security", "design-creativity": "design & visual",
  "video-media": "video & audio", "writing-knowledge": "writing & knowledge", "productivity": "productivity",
  "marketing-growth": "marketing & growth", "business-support": "business & support", "mobile-iot": "mobile & IoT",
  "fun-games": "game & creative", "learning-lists": "curated learning resource"
};

function cleanBilingualDesc(t) {
  const lead = leads[t.id];
  const hasGoodZh = t.desc && CJK_RE.test(t.desc);
  if (!hasGoodZh) {
    if (descZh[t.id] && CJK_RE.test(descZh[t.id])) {
      t.desc = descZh[t.id];
    } else if (lead && lead.zh && CJK_RE.test(lead.zh)) {
      t.desc = lead.zh;
      descZh[t.id] = lead.zh;
    } else if (t.descEn && CJK_RE.test(t.descEn.slice(0, 160))) {
      t.desc = t.descEn.slice(0, 160);
      descZh[t.id] = t.desc;
    } else {
      const catZh = CAT_ZH_FALLBACK[t.category] || "开源工具";
      t.desc = t.descEn
        ? `开源${catZh}项目：${t.descEn.slice(0, 120)}`
        : `${t.name} 开源${catZh}项目（${t.repo || t.id}）`;
      descZh[t.id] = t.desc;
    }
  }
  const enFallbackName = String(t.repo || t.name || t.id)
    .replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() || t.id;
  if (!t.descEn || CJK_RE.test(t.descEn)) {
    if (lead && lead.en && !CJK_RE.test(lead.en)) {
      t.descEn = lead.en;
    } else if (t.descEn && CJK_RE.test(t.descEn)) {
      const stripped = t.descEn
        .replace(/:[a-z0-9_+-]+:/gi, "")
        .replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/^[\s\-—–|·:,./]+|[\s\-—–|·:,./]+$/g, "")
        .trim();
      if (stripped.length >= 20) {
        t.descEn = stripped;
      } else {
        const catEn = CAT_EN_FALLBACK[t.category] || "open-source";
        t.descEn = `Open-source ${catEn} project (${enFallbackName}).`;
      }
    } else {
      const catEn = CAT_EN_FALLBACK[t.category] || "open-source";
      t.descEn = `Open-source ${catEn} project (${enFallbackName}).`;
    }
  }
  if (t.descEn) {
    t.descEn = t.descEn.replace(/^(:[a-z0-9_+-]+:\s*)+/i, "").trim();
  }
}

let catChanged = 0, usageFilled = 0, zhFixed = 0, enFixed = 0, ecoTagged = 0;
const srcById = new Map((src.items || []).map((x) => [x.id, x]));

for (const t of data.items) {
  const oldCat = t.category;
  const oldUsageLen = (t.usage || []).length;
  const hadZh = !!(t.desc && CJK_RE.test(t.desc));
  const hadBadEn = !t.descEn || CJK_RE.test(t.descEn);

  const newCat = rebalanceCategory(t);
  if (newCat !== oldCat) {
    t.category = newCat;
    catChanged++;
  }

  const newUsage = inferUsage(t);
  if (oldUsageLen === 0 && newUsage.length > 0) {
    t.usage = newUsage;
    usageFilled++;
  }

  cleanBilingualDesc(t);
  if (!hadZh && t.desc && CJK_RE.test(t.desc)) zhFixed++;
  if (hadBadEn && t.descEn && !CJK_RE.test(t.descEn)) enFixed++;

  const ecos = inferEcosystems(t);
  t.ecosystems = ecos;
  t.pluginRole = inferPluginRole(t, ecos);
  if (ecos.length) ecoTagged++;

  const sItem = srcById.get(t.id);
  if (sItem) {
    sItem.category = t.category;
    sItem.usage = t.usage;
    sItem.ecosystems = t.ecosystems;
    sItem.pluginRole = t.pluginRole;
    if (t.desc && (!sItem.desc || !CJK_RE.test(sItem.desc))) sItem.desc = t.desc;
    if (t.descEn && (!sItem.descEn || CJK_RE.test(sItem.descEn))) sItem.descEn = t.descEn;
  }
}

await writeFile(TOOLS_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
await writeFile(SRC_PATH, JSON.stringify(src, null, 2) + "\n", "utf8");
await writeFile(DESC_ZH_PATH, JSON.stringify(descZh, null, 2) + "\n", "utf8");

const byEco = {};
for (const t of data.items) {
  for (const e of (t.ecosystems || [])) byEco[e] = (byEco[e] || 0) + 1;
}

console.log("数据清洗与生态标注完成:");
console.log("  去重删除:", d1.removed, "条 (opencode-2)");
console.log("  分类重平衡:", catChanged, "条");
console.log("  usage 回填:", usageFilled, "条");
console.log("  中文简介补齐:", zhFixed, "条, 英文净化:", enFixed, "条");
console.log("  AI 生态标注工具数:", ecoTagged, "条");
console.log("  11 大 AI Agent 生态分布:", byEco);
