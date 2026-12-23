import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const DOMAIN = (process.argv.find((a) => /^https?:\/\//.test(a)) || process.env.SITE_DOMAIN || "https://lfun.cloud").replace(/[/]+$/, "");
export const LANGS = ["zh", "en"];
export const DEFAULT_LANG = "en";
export const PAGE_SIZE = 24;
export const FLAGSHIP_LIMIT = 380; // L2 高质量可索引旗舰工具上限（控制全站 Sitemap 在 ~960 个高质量页）

export const AI_ECOSYSTEM_ORDER = [
  "claude-code",
  "chatgpt",
  "deepseek",
  "gemini-qwen",
  "mcp",
  "coding-agents",
  "openclaw",
  "rag-memory",
  "workflows",
  "local-llm",
  "browser-gui"
];

// AdSense 政策高敏工具隔离名单（视频下载器、翻墙代理、安全渗透、疑似盗版/绕过检测、粗口名称）
// 策略：保留站内详情页但移除广告脚本、设 noindex 退出 Sitemap、不进入首页/排行榜推荐位
export const ADS_RISK_IDS = new Set([
  "yt-dlp",
  "youtube-dl",
  "you-get",
  "iptv",
  "awesome-zhuiju-free",
  "awesome-hacking",
  "hackingtool",
  "payloadsallthethings",
  "fucking-algorithm",
  "v2rayn",
  "v2rayng",
  "shadowsocks-windows",
  "fanqiang",
  "3x-ui",
  "strix",
  "hacker-scripts",
  "seal",
  "turnitout-humanizer"
]);

export function s(v) { return v == null ? "" : String(v); }
export function esc(v) {
  return s(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
export function fmtStars(n) { return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n || 0); }
export function has(t, u) { return (t.usage || []).indexOf(u) !== -1; }
export function sceneKey(t) { return t.scene || "general"; }
export function authorSlug(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "unknown";
}

export function langPrefix(lang) { return lang === DEFAULT_LANG ? "" : "/" + lang; }
export function otherLang(lang) { return lang === "en" ? "zh" : "en"; }
export function abs(p) { return DOMAIN + p; }

export function homePath(lang) { return lang === DEFAULT_LANG ? "/" : "/" + lang + "/"; }
export function aiHubPath(lang) { return langPrefix(lang) + "/ai-agents/"; }
export function aiEcoPath(lang, slug) { return langPrefix(lang) + "/ai-agents/" + slug + "/"; }
export function rankingsPath(lang) { return langPrefix(lang) + "/rankings/"; }
export function stacksIndexPath(lang) { return langPrefix(lang) + "/stacks/"; }
export function stackPath(lang, slug) { return langPrefix(lang) + "/stacks/" + slug + "/"; }
export function explorePath(lang) { return langPrefix(lang) + "/explore/"; }
export function toolPath(lang, id) { return langPrefix(lang) + "/tool/" + id + "/"; }
export function catPath(lang, key) { return langPrefix(lang) + "/category/" + key + "/"; }
export function categoriesPath(lang) { return langPrefix(lang) + "/categories/"; }
export function authorPath(lang, slug) { return langPrefix(lang) + "/author/" + slug + "/"; }
export function onlinePath(lang, id) { return langPrefix(lang) + "/online/" + id + "/"; }
export function onlineIndexPath(lang) { return langPrefix(lang) + "/online/"; }
export function compareIndexPath(lang) { return langPrefix(lang) + "/compare/"; }
export function comparePath(lang, x, y) { return langPrefix(lang) + "/compare/" + x + "-vs-" + y + "/"; }
export function newsPath(lang) { return langPrefix(lang) + "/news/"; }
export function newsDayPath(lang, date) { return langPrefix(lang) + "/news/" + date + "/"; }
export function newsRssPath(lang) { return langPrefix(lang) + "/news/rss.xml"; }
export function contentPath(lang, key) { return langPrefix(lang) + "/" + key + "/"; }

export const LANG_COLORS = {
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Vue: "#41b883", Clojure: "#db5855",
  Java: "#b07219", Scala: "#c22d40", Rust: "#dea584", "C++": "#f34b7d",
  Markdown: "#083fa1", Python: "#3572A5", Go: "#00ADD8", C: "#555555", Ruby: "#701516",
  "C#": "#178600", Dart: "#00B4AB", Swift: "#F05138", Shell: "#89e051",
  PowerShell: "#012456", Kotlin: "#A97BFF", HTML: "#e34c26", PHP: "#4F5D95",
  Elixir: "#6e4a7e", Haskell: "#5e5086"
};

export const PLATFORM_LABELS = { windows: "Win", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" };
export const PLATFORM_WORD = {
  zh: { windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" },
  en: { windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iOS" }
};

export const TIER_LABELS = {
  zh: { ready: "打开就能用", cloud: "官方云版", onecmd: "一条命令部署", setup: "需要自己配置", install: "需下载安装", library: "开发库/框架", resource: "清单/资料" },
  en: { ready: "Ready to use", cloud: "Official cloud", onecmd: "One-command deploy", setup: "Self-host setup", install: "Download & install", library: "Library / SDK", resource: "Guide / List" }
};

export const TIER_DESC = {
  zh: {
    ready: "有官方在线版，点开就能用，不用安装也不用部署。",
    cloud: "厂商提供托管版，注册后即可使用，不用自己部署。免费额度或试用期以厂商为准。",
    onecmd: "需要一台自己的服务器，但 README 里有可直接执行的 Docker 命令，复制粘贴就能跑起来。",
    setup: "需要一台自己的服务器，而且要配置数据库、环境变量、域名或邮件等，建议先看官方部署文档。",
    install: "下载安装到本机或命令行使用，不需要服务器。",
    library: "开发库、框架或模型组件，安装到项目里通过代码调用。",
    resource: "清单、教程或资料集合，不用安装也不用部署，打开仓库直接查阅。"
  },
  en: {
    ready: "There is an official hosted version — open it and go. No install, no deployment.",
    cloud: "The vendor offers a hosted version: sign up and use it without deploying anything. Free tier or trial depends on the vendor.",
    onecmd: "You need your own server, but the README has a copy-paste Docker command that gets it running.",
    setup: "You need your own server plus database, environment variables, domain or mail configuration. Read the official deployment docs first.",
    install: "Download and install locally or via CLI. No server needed.",
    library: "A library, framework, or model component — install it into your project and call it from code.",
    resource: "A curated list, guide, or reference collection. Nothing to install — just open and browse."
  }
};

export const USAGE_WORD = {
  zh: { online: "在线即用", selfhost: "自托管部署", desktop: "桌面客户端", cli: "命令行", lib: "作为开发库引用", list: "当清单查阅", extension: "装到浏览器", mobile: "移动应用" },
  en: { online: "online use", selfhost: "self-hosting", desktop: "a desktop app", cli: "CLI use", lib: "use as a library", list: "reading the list", extension: "installing an add-on", mobile: "a mobile app" }
};

export const ONLINE_APP_META = {
  "json-format": { group: "dev", featured: true, relCat: "dev-tools" },
  "csv-json": { group: "dev", featured: false, relCat: "dev-tools" },
  "regex": { group: "dev", featured: true, relCat: "dev-tools" },
  "cron": { group: "dev", featured: false, relCat: "infra-security" },
  "timestamp": { group: "dev", featured: true, relCat: "dev-tools" },
  "number-base": { group: "dev", featured: false, relCat: "dev-tools" },
  "base64": { group: "crypto", featured: true, relCat: "infra-security" },
  "hash": { group: "crypto", featured: false, relCat: "infra-security" },
  "jwt": { group: "crypto", featured: true, relCat: "infra-security" },
  "password": { group: "crypto", featured: false, relCat: "infra-security" },
  "url-encode": { group: "crypto", featured: false, relCat: "dev-tools" },
  "escape": { group: "crypto", featured: false, relCat: "dev-tools" },
  "markdown": { group: "text", featured: false, relCat: "writing-knowledge" },
  "diff": { group: "text", featured: false, relCat: "dev-tools" },
  "word-count": { group: "text", featured: false, relCat: "writing-knowledge" },
  "text-tools": { group: "text", featured: false, relCat: "writing-knowledge" },
  "case-convert": { group: "text", featured: false, relCat: "dev-tools" },
  "image-compress": { group: "media", featured: true, relCat: "design-creativity" },
  "image-convert": { group: "media", featured: false, relCat: "design-creativity" },
  "color": { group: "media", featured: false, relCat: "design-creativity" },
  "qr-code-generator": { group: "dev", featured: false, relCat: "dev-tools" },
  "uuid-generator": { group: "dev", featured: false, relCat: "dev-tools" },
  "yaml-json-converter": { group: "dev", featured: false, relCat: "dev-tools" },
  "xml-formatter": { group: "dev", featured: false, relCat: "dev-tools" },
  "sql-formatter": { group: "dev", featured: false, relCat: "dev-tools" },
  "subnet-calculator": { group: "dev", featured: false, relCat: "infra-security" },
  "meta-tag-generator": { group: "dev", featured: false, relCat: "dev-tools" },
  "robots-txt-generator": { group: "dev", featured: false, relCat: "dev-tools" },
  "css-gradient-generator": { group: "media", featured: false, relCat: "design-creativity" },
  "box-shadow-generator": { group: "media", featured: false, relCat: "design-creativity" },
  "image-resizer": { group: "media", featured: false, relCat: "design-creativity" },
  "image-cropper": { group: "media", featured: false, relCat: "design-creativity" },
  "favicon-generator": { group: "media", featured: false, relCat: "design-creativity" },
  "exif-viewer": { group: "media", featured: false, relCat: "design-creativity" },
  "audio-recorder": { group: "media", featured: false, relCat: "design-creativity" },
  "webcam-test": { group: "media", featured: false, relCat: "design-creativity" },
  "signature-pad": { group: "media", featured: false, relCat: "design-creativity" },
  "lorem-ipsum-generator": { group: "text", featured: false, relCat: "writing-knowledge" },
  "slug-generator": { group: "text", featured: false, relCat: "writing-knowledge" },
  "sort-lines": { group: "text", featured: false, relCat: "writing-knowledge" },
  "find-and-replace": { group: "text", featured: false, relCat: "writing-knowledge" },
  "morse-code-translator": { group: "text", featured: false, relCat: "writing-knowledge" },
  "unit-converter": { group: "dev", featured: false, relCat: "dev-tools" },
  "age-calculator": { group: "text", featured: false, relCat: "writing-knowledge" },
  "bmi-calculator": { group: "text", featured: false, relCat: "writing-knowledge" },
  "percentage-calculator": { group: "dev", featured: false, relCat: "dev-tools" },
  "loan-calculator": { group: "dev", featured: false, relCat: "dev-tools" },
  "date-calculator": { group: "dev", featured: false, relCat: "dev-tools" },
  "pomodoro-timer": { group: "text", featured: false, relCat: "writing-knowledge" },
  "typing-speed-test": { group: "text", featured: false, relCat: "writing-knowledge" }
};
