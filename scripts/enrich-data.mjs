#!/usr/bin/env node
// 数据清洗、分类再平衡、usage/form 回填与双语描述净化脚本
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

// 开发者投稿的明确功能分类映射（不再把「开发者提交」当主分类，改为社区来源标签）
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
  // 明显属于大模型推理、模型权重、训练微调、视觉/语音/视频生成引擎的项目拆入 ai-models
  if (/\b(inference|ollama|vllm|llama\.cpp|llama-cpp|ggml|gguf|mlx|sglang|tensorrt|transformers|diffusers|stable-diffusion|comfyui|whisper|tts|text-to-speech|speech-to-text|voice cloning|voice-cloning|asr|ocr|image generation|video generation|fine-tun|finetun|lora|qlora|unsloth|qwen|deepseek|llama|gemma|mistral|wan2|ltx-|trellis|dinov|yolo|gfpgan|sam2|flux|kokoro|bark|f5-tts|chatterbox|voxcpm|open-webui|gpt4all|jan|localai|lm-studio|pytorch|tensorflow|keras|jax|onnx)\b/i.test(text)) {
    // 排除纯 agent/mcp/claude-code 编排框架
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
    // 排除终端工具/编辑器/IDE/CLI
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
  if (isLearningOrList(t)) {
    return "learning-lists";
  }
  if (t.category === "ai-agents" && isAiModel(t)) {
    return "ai-models";
  }
  if (t.category === "dev-tools" && isDevFramework(t)) {
    return "dev-frameworks";
  }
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

  // Browser extension / userscript
  if (/\b(chrome extension|browser extension|firefox extension|edge extension|userscript|tampermonkey|violentmonkey|ublock|webextension|add-on|addon)\b/i.test(text) ||
      tags.some((x) => /^(chrome-extension|browser-extension|firefox-extension|userscript|extension)$/.test(x))) {
    out.add("extension");
  }

  // Mobile app
  if (/\b(android app|ios app|mobile app|apk|ipa|f-droid|iphone|ipad|react native app|flutter app)\b/i.test(text) ||
      (t.category === "mobile-iot" && /\b(android|ios|kotlin|swift|apk|mobile)\b/i.test(text) && !/\b(framework|sdk|library|esp32|arduino|zigbee|home-assistant)\b/i.test(text))) {
    out.add("mobile");
  }

  // Self-hosted / server / web platform
  if (hasDocker ||
      /\b(self-hosted|selfhost|docker|kubernetes|k8s|homelab|web ui|webui|dashboard|cms|wiki|erp|crm|helpdesk|media server|home server|reverse proxy|database|analytics platform|monitoring|status page|password manager|cloud storage|chat server|forum|git server|workflow automation|low-code|no-code|open-source alternative to)\b/i.test(text) ||
      tags.some((x) => /^(self-hosted|selfhosted|docker|homelab|server|web-app|cms|wiki|dashboard|monitoring|database)$/.test(x))) {
    out.add("selfhost");
  }

  // CLI / terminal / MCP / coding agent CLI
  if (/\b(cli|command-line|command line|terminal|tui|shell|zsh|bash|fish|tmux|neovim|vim|curl|grep|find|ls|cat|git|package manager|cli tool|coding agent|claude code|codex|mcp server|mcp-server)\b/i.test(text) ||
      tags.some((x) => /^(cli|terminal|tui|shell|command-line|mcp|neovim|vim|cli-tool)$/.test(x))) {
    out.add("cli");
  }

  // Desktop app / GUI / Game
  if (/\b(desktop app|desktop client|electron|tauri|macos|windows|linux app|cross-platform app|gui|ide|code editor|text editor|browser|media player|video editor|image editor|screenshot|screen recorder|launcher|file manager|emulator|game engine|open-source game|2d game|3d game|fps|rpg|debloat|optimizer|window manager)\b/i.test(text) ||
      t.category === "fun-games" ||
      tags.some((x) => /^(desktop|electron|tauri|macos|windows|gui|editor|ide|browser|game|emulator)$/.test(x))) {
    out.add("desktop");
  }

  // Online / Web app (only when non-GitHub, non-docs live site)
  const hp = (t.homepage || t.work_url || "").toLowerCase();
  const hasRealWebHp = hp && !/github\.com|github\.io\/.*docs|readthedocs|npmjs\.com|pypi\.org|crates\.io|pkg\.go\.dev|huggingface\.co\/papers|arxiv\.org/.test(hp);
  if (t.form === "web" || t.approved ||
      (hasRealWebHp && /\b(online|web app|webapp|browser-based|in your browser|playground|hosted|saas|live demo|web tool|generator|converter|visualizer|whiteboard|canvas|diagram)\b/i.test(text))) {
    out.add("online");
  }

  // Library / Framework / SDK / Model / Skill
  if (t.category === "dev-frameworks" ||
      /\b(framework|library|sdk|package|crate|module|toolkit|engine|runtime|compiler|parser|orm|driver|component|ui kit|css|icon|font|plugin|skill|skills|agent framework|api|model|weights|pytorch|tensorflow|inference|fine-tuning|benchmark|dataset)\b/i.test(text) ||
      tags.some((x) => /^(library|framework|sdk|package|component|plugin|api|model|llm|machine-learning|deep-learning|skills|agent-skills)$/.test(x))) {
    out.add("lib");
  }

  // Clean fallback so 0 tools are left with empty usage
  if (out.size === 0) {
    if (hasRealWebHp && !t.repo) out.add("online");
    else if (t.language === "Markdown" || !t.language) out.add("list");
    else if (["Shell", "PowerShell", "Dockerfile", "Makefile", "Vim Script", "Lua"].includes(t.language)) out.add("cli");
    else out.add("lib");
  }

  return [...out];
}

function cleanBilingualDesc(t) {
  const lead = leads[t.id];
  // 1. 补齐中文描述（写进 desc-zh.json，保持 tools.json 和 desc-zh.json 都干净）
  const hasGoodZh = t.desc && CJK_RE.test(t.desc);
  if (!hasGoodZh) {
    if (descZh[t.id] && CJK_RE.test(descZh[t.id])) {
      t.desc = descZh[t.id];
    } else if (lead && lead.zh && CJK_RE.test(lead.zh)) {
      t.desc = lead.zh;
      descZh[t.id] = lead.zh;
    }
  }
  // 2. 清理英文描述里的中文字符（167 条历史污染）
  if (!t.descEn || CJK_RE.test(t.descEn)) {
    if (lead && lead.en && !CJK_RE.test(lead.en)) {
      t.descEn = lead.en;
    } else if (t.descEn && CJK_RE.test(t.descEn)) {
      // 尝试提取双语描述中的英文部分
      const stripped = t.descEn
        .replace(/:[a-z0-9_+-]+:/gi, "")
        .replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/^[\s\-—–|·:,./]+|[\s\-—–|·:,./]+$/g, "")
        .trim();
      if (stripped.length >= 20) t.descEn = stripped;
    }
  }
  // 清理 descEn 开头的 GitHub emoji shortcode 如 :octocat: :books:
  if (t.descEn) {
    t.descEn = t.descEn.replace(/^(:[a-z0-9_+-]+:\s*)+/i, "").trim();
  }
}

let catChanged = 0, usageFilled = 0, zhFixed = 0, enFixed = 0;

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

  // 同步回 tools.source.json，确保下次 sync-github 不会把清洗成果覆盖掉
  const sItem = srcById.get(t.id);
  if (sItem) {
    sItem.category = t.category;
    sItem.usage = t.usage;
    if (t.desc && (!sItem.desc || !CJK_RE.test(sItem.desc))) sItem.desc = t.desc;
    if (t.descEn && (!sItem.descEn || CJK_RE.test(sItem.descEn))) sItem.descEn = t.descEn;
  }
}

await writeFile(TOOLS_PATH, JSON.stringify(data, null, 2) + "\n", "utf8");
await writeFile(SRC_PATH, JSON.stringify(src, null, 2) + "\n", "utf8");
await writeFile(DESC_ZH_PATH, JSON.stringify(descZh, null, 2) + "\n", "utf8");

// 统计结果
const byCat = {};
let emptyUsage = 0, remainingEnWithZh = 0, remainingZhWithoutZh = 0;
for (const t of data.items) {
  byCat[t.category] = (byCat[t.category] || 0) + 1;
  if (!t.usage || !t.usage.length) emptyUsage++;
  if (!t.descEn || CJK_RE.test(t.descEn)) remainingEnWithZh++;
  if (!t.desc || !CJK_RE.test(t.desc)) remainingZhWithoutZh++;
}

console.log("数据清洗完成:");
console.log("  分类重平衡:", catChanged, "条");
console.log("  usage 回填:", usageFilled, "条（剩余空 usage:", emptyUsage + "）");
console.log("  中文简介补齐:", zhFixed, "条（剩余缺中文:", remainingZhWithoutZh + "）");
console.log("  英文简介净化:", enFixed, "条（剩余含中文:", remainingEnWithZh + "）");
console.log("  新分类分布:", byCat);
