// scripts/gen-share-copy.mjs — 用 GitHub Secrets 的 DEEPSEEK_API_KEY 预制多平台分享文案
//
// 行为（与 gen-leads.mjs 一致：断点续跑、绝不阻塞每日 workflow）：
// - 按星数降序，仅为 data/share-copy.json 中缺失的工具生成预制文案。
// - 没有 DEEPSEEK_API_KEY 时直接跳过并 exit 0；单条失败跳过，下次自动重试。
// - 用法：node scripts/gen-share-copy.mjs [--limit N] [--force] [--dry]
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOOLS_PATH = join(ROOT, "data", "tools.json");
const DESC_ZH_PATH = join(ROOT, "data", "desc-zh.json");
const OUT_PATH = join(ROOT, "data", "share-copy.json");

const MODEL = process.env.DEEPSEEK_MODEL || "deepseek-flash";
const CONCURRENCY = 5;
const TIMEOUT_MS = 60000;
const RETRIES = 2;

const args = process.argv.slice(2);
const force = args.includes("--force");
const dry = args.includes("--dry");
const limitIdx = args.indexOf("--limit");
const limit = limitIdx >= 0 ? parseInt(args[limitIdx + 1], 10) : 150;

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function validBucket(obj, keys) {
  if (!obj || typeof obj !== "object") return false;
  return keys.every((k) => typeof obj[k] === "string" && obj[k].trim().length >= 8 && obj[k].length <= 600);
}

async function callOnce(t, enSrc, zhSrc, key) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key,
      },
      body: JSON.stringify({
        model: MODEL,
        response_format: { type: "json_object" },
        temperature: 0.6,
        messages: [
          {
            role: "system",
            content:
              "你是开源工具社区编辑。只根据给定信息写社媒分享文案，绝不编造功能、数字、对比或排名；不要写链接（程序会自动附带链接）；只输出合法 JSON。",
          },
          {
            role: "user",
            content:
              `工具名：${t.name}\n仓库：${t.repo || ""}\nGitHub Stars：${t.stars || 0}\n分类：${t.category || ""}\n` +
              `英文简介：${enSrc}\n中文简介：${zhSrc}\n\n` +
              `请输出如下结构的 JSON（每条简洁、真实、无链接）：\n` +
              `{"zh":{"x":"X/推特中文简短推荐，120字内，最多2个标签","xiaohongshu":"小红书种草风：吸引人的首行+2-3条简短亮点+3个标签","jike":"即刻口语化短评，80字内","wechat":"微信朋友圈/群分享，2-3句亲切推荐","pro":"适合Reddit/LinkedIn/Telegram的克制中文介绍，100字内"},` +
              `"en":{"x":"Punchy X/Twitter post under 180 chars, max 2 hashtags","reddit":"Understated Reddit post blurb, 2 sentences, no hype","linkedin":"Professional LinkedIn blurb, 2-3 short sentences","telegram":"Short crisp Telegram channel blurb, 1-2 sentences","casual":"Friendly short share blurb, 2 sentences"}}`,
          },
        ],
      }),
    });
    if (!res.ok) throw new Error("DeepSeek HTTP " + res.status);
    const data = await res.json();
    let text = data?.choices?.[0]?.message?.content || "";
    text = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(text);
    const zhKeys = ["x", "xiaohongshu", "jike", "wechat", "pro"];
    const enKeys = ["x", "reddit", "linkedin", "telegram", "casual"];
    if (!validBucket(parsed.zh, zhKeys) || !validBucket(parsed.en, enKeys)) {
      throw new Error("bad JSON shape");
    }
    const clean = (b, keys) => Object.fromEntries(keys.map((k) => [k, b[k].trim()]));
    return { zh: clean(parsed.zh, zhKeys), en: clean(parsed.en, enKeys) };
  } finally {
    clearTimeout(timer);
  }
}

async function genWithRetry(t, enSrc, zhSrc, key) {
  let last = null;
  for (let i = 0; i <= RETRIES; i++) {
    try {
      return await callOnce(t, enSrc, zhSrc, key);
    } catch (e) {
      last = e;
      if (i < RETRIES) await sleep(1000 * Math.pow(2, i));
    }
  }
  throw last;
}

const toolsDoc = JSON.parse(await readFile(TOOLS_PATH, "utf8"));
const tools = (toolsDoc.items || []).slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
let descZh = {};
try { descZh = JSON.parse(await readFile(DESC_ZH_PATH, "utf8")); } catch {}
let outDoc = { generatedAt: "", items: {} };
try {
  const existing = JSON.parse(await readFile(OUT_PATH, "utf8"));
  outDoc.items = existing.items || {};
  outDoc.generatedAt = existing.generatedAt || "";
} catch {}

const todo = [];
for (const t of tools) {
  if (t.archived) continue;
  const enSrc = t.descEn || t.desc || "";
  const zhSrc = t.desc || descZh[t.id] || t.descEn || "";
  if (!enSrc && !zhSrc) continue;
  if (!force && outDoc.items[t.id]?.zh?.x && outDoc.items[t.id]?.en?.x) continue;
  todo.push({ t, enSrc, zhSrc });
  if (todo.length >= limit) break;
}

console.log(`分享预制文案：共 ${tools.length} 工具，已有 ${Object.keys(outDoc.items).length}，本次待生成 ${todo.length} 个`);
if (dry) {
  todo.slice(0, 5).forEach((x) => console.log("  dry:", x.t.id, x.t.stars));
  process.exit(0);
}

const key = process.env.DEEPSEEK_API_KEY || "";
if (!key) {
  console.log("跳过：预制分享文案需要 DEEPSEEK_API_KEY（未设置）");
  process.exit(0);
}

async function save() {
  outDoc.generatedAt = new Date().toISOString();
  await writeFile(OUT_PATH, JSON.stringify(outDoc) + "\n", "utf8");
}

let idx = 0;
let okCount = 0;
const failed = [];
async function worker() {
  while (idx < todo.length) {
    const item = todo[idx++];
    try {
      outDoc.items[item.t.id] = await genWithRetry(item.t, item.enSrc, item.zhSrc, key);
      okCount++;
      if (okCount % 25 === 0) await save();
    } catch (e) {
      failed.push(item.t.id + ": " + (e.message || e));
    }
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(todo.length, 1)) }, () => worker()));
await save();
console.log(`分享预制文案完成：新增 ${okCount} 个，累计 ${Object.keys(outDoc.items).length} 个，失败 ${failed.length} 个`);
failed.slice(0, 10).forEach((f) => console.log("  失败：", f));
process.exit(0);
