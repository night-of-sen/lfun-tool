/* V2 冒烟测试：Style 03 全站统一壳层、零 Emoji、AI 生态/组合栈、L2/L3 索引分层与 Explore 实时引擎测试 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const enHome = readFileSync(resolve(ROOT, "index.html"), "utf8");
const zhHome = readFileSync(resolve(ROOT, "zh/index.html"), "utf8");
const aiHub = readFileSync(resolve(ROOT, "ai-agents/index.html"), "utf8");
const deepseekEco = readFileSync(resolve(ROOT, "ai-agents/deepseek/index.html"), "utf8");
const stackDetail = readFileSync(resolve(ROOT, "stacks/deepseek-local-lab/index.html"), "utf8");
const zhExplore = readFileSync(resolve(ROOT, "zh/explore/index.html"), "utf8");
const enTool = readFileSync(resolve(ROOT, "tool/ollama/index.html"), "utf8");
const zhTool = readFileSync(resolve(ROOT, "zh/tool/ollama/index.html"), "utf8");
const zhNews = readFileSync(resolve(ROOT, "zh/news/index.html"), "utf8");
const devCat = readFileSync(resolve(ROOT, "category/dev-tools/index.html"), "utf8");
const jsonApp = readFileSync(resolve(ROOT, "online/json-format/index.html"), "utf8");
const partnerHtml = readFileSync(resolve(ROOT, "partner/index.html"), "utf8");
const submitHtml = readFileSync(resolve(ROOT, "submit/index.html"), "utf8");
const notFoundHtml = readFileSync(resolve(ROOT, "404.html"), "utf8");
const appJs = readFileSync(resolve(ROOT, "app.js"), "utf8");
const i18nRaw = readFileSync(resolve(ROOT, "scripts/i18n.json"), "utf8");
const ht = readFileSync(resolve(ROOT, ".htaccess"), "utf8");
const rb = readFileSync(resolve(ROOT, "robots.txt"), "utf8");
const sm = readFileSync(resolve(ROOT, "sitemap.xml"), "utf8");
const data = JSON.parse(readFileSync(resolve(ROOT, "data/tools.json"), "utf8"));
const items = data.items;
const zhIndex = JSON.parse(readFileSync(resolve(ROOT, "data/index.zh.json"), "utf8"));
const enIndex = JSON.parse(readFileSync(resolve(ROOT, "data/index.en.json"), "utf8"));
const lookup = JSON.parse(readFileSync(resolve(ROOT, "data/tools-lookup.json"), "utf8"));

let pass = 0, fail = 0;
const brief = (v) => { const s = String(v); return s.length > 70 ? s.slice(0, 70) + "…" : s; };
function check(name, actual, expected) {
  const ok = actual === expected;
  console.log((ok ? "  ok   " : "  FAIL ") + name + "  ->  " + brief(actual) + (ok ? "" : "   (期望 " + brief(expected) + ")"));
  ok ? pass++ : fail++;
}

console.log("\n[1] 性能与瘦身红线");
check("英文首页体积 < 125 KB", enHome.length < 125 * 1024, true);
check("中文首页体积 < 125 KB", zhHome.length < 125 * 1024, true);
check("dev-tools 分类页体积 < 125 KB", devCat.length < 125 * 1024, true);
check("首页外置 i18n.en.js", enHome.includes('src="/assets/i18n.en.js'), true);
check("中文首页外置 i18n.zh.js", zhHome.includes('src="/assets/i18n.zh.js'), true);
const homeMainGrid = enHome.split('id="grid"')[1] || "";
const homeTabGrid = homeMainGrid.split('class="load-more-wrap"')[0] || "";
check("首页 #grid 首屏渲染 24 张 SSR 卡片", (homeTabGrid.match(/<article class="tool-card/g) || []).length, 24);
check("精简中文索引条数 == 工具总数", zhIndex.length, items.length);
check("精简英文索引条数 == 工具总数", enIndex.length, items.length);
check("PHP 轻量查找表条数 == 工具总数", Object.keys(lookup).length, items.length);

console.log("\n[2] 数据质量与 11 AI 生态分布");
check("空 usage 工具数 == 0", items.filter((t) => !t.usage || !t.usage.length).length, 0);
check("英文描述含中文字符 == 0", items.filter((t) => /[\u4e00-\u9fff]/.test(t.descEn || "")).length, 0);
check("中文描述缺中文字符 == 0", items.filter((t) => !/[\u4e00-\u9fff]/.test(t.desc || "")).length, 0);
check("不再存在 developer-submissions 分类", items.filter((t) => t.category === "developer-submissions").length, 0);
const ecosRequired = ["claude-code", "chatgpt", "deepseek", "gemini-qwen", "mcp", "coding-agents", "openclaw", "rag-memory", "workflows", "local-llm", "browser-gui"];
check("11 大 AI Agent 生态均有充足数据", ecosRequired.every((e) => items.some((t) => (t.ecosystems || []).includes(e))), true);

console.log("\n[3] Style 03 统一壳层、零 Emoji 与精准语言切换");
check("首页默认 light 高对比模式", enHome.includes('data-theme="light"') && zhHome.includes('data-theme="light"'), true);
const shellPages = [enHome, zhHome, aiHub, deepseekEco, stackDetail, zhExplore, enTool, devCat, jsonApp, zhNews, partnerHtml, submitHtml];
check("全站 12 类核心页面均具备统一左侧导航与顶栏 ⌘K 搜索",
  shellPages.every((h) => h.includes('id="app-sidebar"') && h.includes('id="cmdk-open"')), true);
const emojiRe = /\p{Extended_Pictographic}/gu;
const buildFiles = readdirSync(resolve(ROOT, "scripts/build")).filter((f) => f.endsWith(".mjs"));
const buildChromeText = buildFiles.map((f) => readFileSync(join(ROOT, "scripts/build", f), "utf8")).join("\n");
check("UI 词典 i18n.json 零 raw emoji", (i18nRaw.match(emojiRe) || []).length, 0);
check("前端引擎 app.js 零 raw emoji", (appJs.match(emojiRe) || []).length, 0);
check("构建模板 scripts/build/*.mjs 与 404.html 零 raw emoji", ((buildChromeText + notFoundHtml).match(emojiRe) || []).length, 0);
check("页脚保留 Newsletter 订阅框", enHome.includes('action="/api/subscribe.php"') && enHome.includes("data-news-form"), true);
check("英文详情页语言切换精准指向 /zh/tool/ollama/", enTool.includes('class="ctrl-btn lang-btn" href="/zh/tool/ollama/"'), true);
check("中文详情页语言切换精准指向 /tool/ollama/", zhTool.includes('class="ctrl-btn lang-btn" href="/tool/ollama/"'), true);
check("中文探索页语言切换精准指向 /explore/", zhExplore.includes('class="ctrl-btn lang-btn" href="/explore/"'), true);
check("RSS Feed 已生成（en & zh）", existsSync(resolve(ROOT, "news/rss.xml")) && existsSync(resolve(ROOT, "zh/news/rss.xml")), true);

console.log("\n[4] AI 生态专题、组合栈与 L2/L3 索引分层");
check("deepseek / chatgpt / claude-code / openclaw / mcp 双语专题页存在",
  ["deepseek", "chatgpt", "claude-code", "openclaw", "mcp"].every((e) =>
    existsSync(resolve(ROOT, "ai-agents", e, "index.html")) &&
    existsSync(resolve(ROOT, "zh/ai-agents", e, "index.html"))
  ), true);
check("DeepSeek 本地组合栈页存在", existsSync(resolve(ROOT, "stacks/deepseek-local-lab/index.html")) && existsSync(resolve(ROOT, "zh/stacks/deepseek-local-lab/index.html")), true);
check("旗舰工具 ollama 可索引 (无 noindex)", !/<meta name="robots"[^>]*noindex/i.test(enTool), true);
const archivedTool = items.find((t) => t.archived);
if (archivedTool) {
  const archHtml = readFileSync(resolve(ROOT, "tool", archivedTool.id, "index.html"), "utf8");
  check("已归档长尾 L3 工具页带 noindex, follow", /<meta name="robots" content="noindex, follow"/i.test(archHtml), true);
}
check(".htaccess 包含 opencode-2 与旧对比页 301 规则", ht.includes("opencode-2") && ht.includes("flutter-vs-rustdesk"), true);

console.log("\n[5] 安全与暴露面加固");
check("hostinger-upload.zip 与 push-to-github.cmd 已移除",
  !existsSync(resolve(ROOT, "hostinger-upload.zip")) && !existsSync(resolve(ROOT, "push-to-github.cmd")), true);
check(".htaccess 拦截 .zip/.sql/.cmd 及内部 data JSON",
  ht.includes("zip|cmd|bat|sh|sql") && ht.includes("tools-lookup"), true);
check("robots.txt 屏蔽 /admin/ /api/ /go/ /data/",
  rb.includes("Disallow: /admin/") && rb.includes("Disallow: /api/") && rb.includes("Disallow: /go/") && rb.includes("Disallow: /data/"), true);
check("sitemap 不含 /go/ 跳转器", sm.includes("lfun.cloud/go/"), false);
check("sitemap 含 /ai-agents/deepseek/ 与 /stacks/deepseek-local-lab/",
  sm.includes("/ai-agents/deepseek/") && sm.includes("/stacks/deepseek-local-lab/"), true);

console.log("\n[6] 运行 app.js 真实测试 /explore/ 筛选、AI 生态筛选与分页");
const i18nZhCode = readFileSync(resolve(ROOT, "assets/i18n.zh.js"), "utf8");
function stub(attrs, text) {
  const el = {
    _html: "", _text: text || "", _h: {}, attrs: Object.assign({}, attrs || {}),
    _children: [], hidden: false, value: "", dataset: {},
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; },
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v); },
    addEventListener(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
    dispatch(ev, arg) { (this._h[ev] || []).forEach((f) => f.call(el, arg || { preventDefault() {} })); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    closest() { return null; },
    focus() {}, blur() {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); },
      toggle(c, on) { if (on === undefined) on = !this._s.has(c); on ? this._s.add(c) : this._s.delete(c); }
    },
    querySelectorAll(sel) {
      const out = [];
      let m, re;
      if (sel === ".chip") {
        re = /<button class="chip[^"]*" type="button" data-(usage|cat)="([^"]+)"/g;
        while ((m = re.exec(this._html))) {
          const e = stub(); e.attrs[m[1] === "usage" ? "data-usage" : "data-cat"] = m[2]; out.push(e);
        }
      } else if (sel === ".scene-btn") {
        return this._children.slice();
      } else if (sel === "button[data-go]") {
        re = /data-go="(\d+)"([^>]*)>/g;
        while ((m = re.exec(this._html))) {
          if (m[2].includes("disabled")) continue;
          const e = stub({ "data-go": m[1] }); out.push(e);
        }
      }
      return out;
    }
  };
  return el;
}

const els = {};
const getEl = (id) => (els[id] = els[id] || stub());
const layoutRoot = stub({ "data-page": "explore" });
const sceneHost = stub();
sceneHost._children = [
  stub({ "data-scene": "all" }, "全部"),
  stub({ "data-scene": "general" }, "通用工具"),
  stub({ "data-scene": "overseas" }, "增长与运营")
];

globalThis.window = globalThis;
globalThis.location = { pathname: "/zh/explore/", search: "", hash: "", href: "https://lfun.cloud/zh/explore/" };
globalThis.history = { replaceState() {} };
globalThis.document = {
  documentElement: { _a: {}, setAttribute(k, v) { this._a[k] = v; }, getAttribute(k) { return this._a[k]; } },
  getElementById: getEl,
  querySelector: (sel) => (sel === '[data-page="explore"]' ? layoutRoot : sel === ".scene-switch" ? sceneHost : null),
  querySelectorAll: () => [],
  createElement: () => stub(),
  addEventListener() {}
};
globalThis.matchMedia = () => ({ matches: false });
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};
globalThis.fetch = async (url) => ({
  ok: true, status: 200,
  json: async () => (url.includes("index.zh.json") ? zhIndex : {})
});
globalThis.__LANG__ = "zh";
globalThis.__ASSET_V__ = "test";
new Function(i18nZhCode)();
new Function(appJs)();
await new Promise((r) => setTimeout(r, 90));

const renderedCards = () => (getEl("grid").innerHTML.match(/<article class="tool-card/g) || []).length;
check("/explore/ 首屏分页渲染 24 张卡", renderedCards(), 24);
check("/explore/ 总数文案准确", getEl("result-count").textContent, "显示 " + items.length + " / " + items.length + " 个工具");
check("/explore/ 分页条显示总页数", getEl("pager").innerHTML.includes("第 1 / " + Math.ceil(items.length / 24) + " 页"), true);

getEl("source-filter").value = "community";
getEl("source-filter").dispatch("change");
const communityCount = items.filter((t) => t.approved).length;
check("筛选社区开发者投稿数", renderedCards(), Math.min(24, communityCount));
getEl("source-filter").value = "all";
getEl("source-filter").dispatch("change");

getEl("eco-filter").value = "deepseek";
getEl("eco-filter").dispatch("change");
const deepseekCount = items.filter((t) => (t.ecosystems || []).includes("deepseek")).length;
check("AI 生态筛选 deepseek 准确命中", renderedCards(), Math.min(24, deepseekCount));
getEl("eco-filter").value = "all";
getEl("eco-filter").dispatch("change");

getEl("search").value = "油猴";
getEl("search").dispatch("input");
await new Promise((r) => setTimeout(r, 180));
check("搜索中文别名 油猴 命中", renderedCards() >= 1, true);

getEl("search").value = "zzz不存在zzz";
getEl("search").dispatch("input");
await new Promise((r) => setTimeout(r, 180));
check("无结果时卡片为 0", renderedCards(), 0);
check("无结果时空状态显示", getEl("empty").hidden, false);

getEl("reset-filters").dispatch("click");
check("重置后恢复 24 张/页", renderedCards(), 24);

console.log("\n结果: " + pass + " 通过 / " + fail + " 失败");
if (fail) process.exit(1);
