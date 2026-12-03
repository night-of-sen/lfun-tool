/* 冒烟测试：校验新架构的性能预算、数据质量、导航与语言切换、/explore/ JSON 索引分页筛选、RSS 与安全配置 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const enHome = readFileSync(resolve(ROOT, "index.html"), "utf8");
const zhHome = readFileSync(resolve(ROOT, "zh/index.html"), "utf8");
const zhExplore = readFileSync(resolve(ROOT, "zh/explore/index.html"), "utf8");
const enTool = readFileSync(resolve(ROOT, "tool/ollama/index.html"), "utf8");
const zhTool = readFileSync(resolve(ROOT, "zh/tool/ollama/index.html"), "utf8");
const zhNews = readFileSync(resolve(ROOT, "zh/news/index.html"), "utf8");
const devCat = readFileSync(resolve(ROOT, "category/dev-tools/index.html"), "utf8");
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
check("英文首页体积 < 100 KB", enHome.length < 100 * 1024, true);
check("中文首页体积 < 100 KB", zhHome.length < 100 * 1024, true);
check("dev-tools 分类页体积 < 100 KB", devCat.length < 100 * 1024, true);
check("首页无重复内联 share-row compact", enHome.includes("share-row compact"), false);
check("首页外置 i18n.en.js（非内联词典）", enHome.includes('src="/assets/i18n.en.js'), true);
check("中文首页外置 i18n.zh.js", zhHome.includes('src="/assets/i18n.zh.js'), true);
check("首页首屏渲染 24 张 SSR 卡片", (enHome.match(/<article class="card"/g) || []).length, 24);
check("精简中文索引条数 == 工具总数", zhIndex.length, items.length);
check("精简英文索引条数 == 工具总数", enIndex.length, items.length);
check("PHP 轻量查找表条数 == 工具总数", Object.keys(lookup).length, items.length);

console.log("\n[2] 数据质量与双语纯度");
check("空 usage 工具数 == 0", items.filter((t) => !t.usage || !t.usage.length).length, 0);
check("英文描述含中文字符 == 0", items.filter((t) => /[\u4e00-\u9fff]/.test(t.descEn || "")).length, 0);
check("中文描述缺中文字符 == 0", items.filter((t) => !/[\u4e00-\u9fff]/.test(t.desc || "")).length, 0);
check("不再存在 developer-submissions 分类", items.filter((t) => t.category === "developer-submissions").length, 0);
check("存在再平衡分类 ai-models / dev-frameworks / learning-lists",
  items.some((t) => t.category === "ai-models") &&
  items.some((t) => t.category === "dev-frameworks") &&
  items.some((t) => t.category === "learning-lists"), true);

console.log("\n[3] 导航精简与语言切换精准对切");
check("顶栏导航项精简为 5 项", (enHome.match(/class="nav-item/g) || []).length, 5);
check("移除了全局顶部 Newsletter 横幅", enHome.includes('class="news-top"'), false);
check("移除了 10 秒强弹 Newsletter 弹窗", enHome.includes("data-news-popup"), false);
check("页脚保留 Newsletter 订阅框", enHome.includes('action="/api/subscribe.php"'), true);
check("首页包含在线工具快捷入口", enHome.includes("quick-app-grid"), true);
check("英文详情页语言切换精准指向 /zh/tool/ollama/", enTool.includes('class="btn-ghost lang-switch" href="/zh/tool/ollama/"'), true);
check("中文详情页语言切换精准指向 /tool/ollama/", zhTool.includes('class="btn-ghost lang-switch" href="/tool/ollama/"'), true);
check("中文探索页语言切换精准指向 /explore/", zhExplore.includes('class="btn-ghost lang-switch" href="/explore/"'), true);
check("新闻页侧栏无多余 </span> 闭合标签", zhNews.includes("</span></span></a>"), false);
check("RSS Feed 已生成（en & zh）", existsSync(resolve(ROOT, "news/rss.xml")) && existsSync(resolve(ROOT, "zh/news/rss.xml")), true);

console.log("\n[4] 策展对比页与 301 收敛");
check("策展对比索引页存在", existsSync(resolve(ROOT, "compare/index.html")), true);
check("ollama-vs-vllm 对比页存在", existsSync(resolve(ROOT, "compare/ollama-vs-vllm/index.html")), true);
check("旧无意义对比页 flutter-vs-rustdesk 已下线", existsSync(resolve(ROOT, "compare/flutter-vs-rustdesk/index.html")), false);
check(".htaccess 包含旧对比页 301 规则", ht.includes("flutter-vs-rustdesk"), true);
check(".htaccess 包含 developer-submissions 301 规则", ht.includes("developer-submissions"), true);

console.log("\n[5] 安全与暴露面加固");
check("hostinger-upload.zip 已移除", existsSync(resolve(ROOT, "hostinger-upload.zip")), false);
check("push-to-github.cmd 已移除", existsSync(resolve(ROOT, "push-to-github.cmd")), false);
check(".htaccess 拦截 .zip/.sql/.cmd", ht.includes("zip|cmd|bat|sh|sql"), true);
check(".htaccess 拦截 api/migrations 与内部 data JSON", ht.includes("api/migrations/") && ht.includes("tools-lookup"), true);
check("robots.txt 屏蔽 /admin/ /api/ /go/ /data/", rb.includes("Disallow: /admin/") && rb.includes("Disallow: /api/") && rb.includes("Disallow: /go/") && rb.includes("Disallow: /data/"), true);
check("sitemap 不含 /go/ 跳转器", sm.includes("tools.lfun.cloud/go/"), false);
check("sitemap 含 /explore/ /partner/ /submit/ /compare/",
  sm.includes("/explore/") && sm.includes("/partner/") && sm.includes("/submit/") && sm.includes("/compare/"), true);

console.log("\n[6] 运行 app.js 真实测试 /explore/ 筛选、搜索与分页");
const i18nZhCode = readFileSync(resolve(ROOT, "assets/i18n.zh.js"), "utf8");
function stub(attrs, text) {
  const el = {
    _html: "", _text: text || "", _h: {}, attrs: Object.assign({}, attrs || {}),
    _children: [], hidden: false, value: "",
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; },
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v); },
    addEventListener(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
    dispatch(ev, arg) { (this._h[ev] || []).forEach((f) => f.call(el, arg || { preventDefault() {} })); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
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
globalThis.location = { pathname: "/zh/explore/", search: "", href: "https://tools.lfun.cloud/zh/explore/" };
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
new Function(readFileSync(resolve(ROOT, "app.js"), "utf8"))();
await new Promise((r) => setTimeout(r, 80));

const renderedCards = () => (getEl("grid").innerHTML.match(/<article class="card"/g) || []).length;
check("/explore/ 首屏分页渲染 24 张卡", renderedCards(), 24);
check("/explore/ 总数文案准确", getEl("result-count").textContent, "显示 " + items.length + " / " + items.length + " 个工具");
check("/explore/ 分页条显示总页数", getEl("pager").innerHTML.includes("第 1 / " + Math.ceil(items.length / 24) + " 页"), true);

// 筛选来源：开发者投稿
getEl("source-filter").value = "community";
getEl("source-filter").dispatch("change");
check("筛选社区开发者投稿数", renderedCards(), items.filter((t) => t.approved).length);
getEl("source-filter").value = "all";
getEl("source-filter").dispatch("change");

// 搜索别名“油猴”
getEl("search").value = "油猴";
getEl("search").dispatch("input");
await new Promise((r) => setTimeout(r, 180));
check("搜索中文别名 油猴 命中", renderedCards() >= 1, true);

// 搜索无结果
getEl("search").value = "zzz不存在zzz";
getEl("search").dispatch("input");
await new Promise((r) => setTimeout(r, 180));
check("无结果时卡片为 0", renderedCards(), 0);
check("无结果时空状态显示", getEl("empty").hidden, false);

// 重置
getEl("reset-filters").dispatch("click");
check("重置后恢复 24 张/页", renderedCards(), 24);

console.log("\n结果: " + pass + " 通过 / " + fail + " 失败");
if (fail) process.exit(1);
