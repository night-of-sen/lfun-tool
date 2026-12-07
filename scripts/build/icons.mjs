// 全站统一极简几何 SVG 精灵图系统（外置 /assets/icons.svg，零 Emoji + 全主题颜色跟随）

function sym(paths) {
  return String(paths)
    .replaceAll('fill="var(--icon-tint, none)"', 'fill="currentColor" fill-opacity="0.14"')
    .replaceAll('fill="var(--icon-tint, currentColor)"', 'fill="currentColor" fill-opacity="0.14"');
}

const SYMBOLS = {
  brandMark: '<rect x="3" y="3" width="7" height="7" rx="1" fill="currentColor" fill-opacity="0.22"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 17.5h7M17.5 14v7"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" fill-opacity="0.14"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8"/>',
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14 14 7.8 16.2 10 10 16.2 7.8" fill="currentColor" fill-opacity="0.14"/>',
  agentHub: '<circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.14"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="M6.7 7.3L9.8 10M17.3 7.3L14.2 10M6.7 16.7L9.8 14M17.3 16.7L14.2 14"/>',
  stacks: '<rect x="4" y="4" width="16" height="4.5" rx="1" fill="currentColor" fill-opacity="0.14"/><rect x="4" y="10" width="16" height="4.5" rx="1"/><rect x="4" y="16" width="16" height="4.5" rx="1"/>',
  bolt: '<polygon points="13 2 4.5 13.5 11.5 13.5 10.5 22 19.5 10.5 12.5 10.5 13 2" fill="currentColor" fill-opacity="0.14"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1" fill="currentColor" fill-opacity="0.14"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  scale: '<path d="M12 3v18M5 7h14"/><path d="M5 7l-2.5 6h5L5 7z"/><path d="M19 7l-2.5 6h5L19 7z"/><path d="M8 21h8"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><rect x="6.5" y="7.5" width="5" height="5" fill="currentColor" fill-opacity="0.14"/><path d="M14 8h4M14 11.5h4M6.5 16h11.5"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  shield: '<path d="M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6l7-3z" fill="currentColor" fill-opacity="0.14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
  star: '<polygon points="12 3 14.9 8.8 21.2 9.7 16.6 14.1 17.7 20.4 12 17.4 6.3 20.4 7.4 14.1 2.8 9.7 9.1 8.8 12 3"/>',
  starFill: '<polygon points="12 3 14.9 8.8 21.2 9.7 16.6 14.1 17.7 20.4 12 17.4 6.3 20.4 7.4 14.1 2.8 9.7 9.1 8.8 12 3" fill="currentColor"/>',
  heart: '<path d="M12 20.2s-7-4.3-8.8-8.7C1.7 8 4 4.6 7.5 4.6c2 0 3.6 1.1 4.5 2.5.9-1.4 2.5-2.5 4.5-2.5 3.5 0 5.8 3.4 4.3 6.9-1.8 4.4-8.8 8.7-8.8 8.7z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15H4a1.5 1.5 0 0 1-1.5-1.5V4.5A1.5 1.5 0 0 1 4 3h9a1.5 1.5 0 0 1 1.5 1.5V5"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  arrowUpRight: '<path d="M7 17L17 7"/><path d="M8 7h9v9"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
  menu: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.4 14.8A8.5 8.5 0 0 1 9.2 3.6a8.5 8.5 0 1 0 11.2 11.2z"/>',
  rss: '<path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.2" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="1.5" fill="currentColor" fill-opacity="0.14"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  filter: '<polygon points="3 5 21 5 14 13 14 19 10 21 10 13 3 5"/>',
  fileText: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',

  // 11 大 AI Agent 插件生态专属图标
  "claude-code": '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5L4.2 16.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor" fill-opacity="0.14"/>',
  "chatgpt": '<polygon points="12 3 19.8 7.5 19.8 16.5 12 21 4.2 16.5 4.2 7.5" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="3"/>',
  "deepseek": '<circle cx="9.5" cy="12" r="5.5" fill="currentColor" fill-opacity="0.14"/><path d="M13 8.2a5.5 5.5 0 0 1 0 7.6M16.5 6a9 9 0 0 1 0 12"/>',
  "gemini-qwen": '<path d="M12 3c1.3 4.8 4.2 7.7 9 9-4.8 1.3-7.7 4.2-9 9-1.3-4.8-4.2-7.7-9-9 4.8-1.3 7.7-4.2 9-9z" fill="currentColor" fill-opacity="0.14"/>',
  "mcp": '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M10 12H5.5M18.5 12H14"/>',
  "coding-agents": '<rect x="3" y="4" width="18" height="16" rx="1.5" fill="currentColor" fill-opacity="0.14"/><polyline points="7 9 10 12 7 15"/><line x1="12" y1="15" x2="17" y2="15"/>',
  "openclaw": '<path d="M12 4v6M6 6l3 5M18 6l-3 5"/><path d="M7 14c0 3.3 2.2 6 5 6s5-2.7 5-6H7z" fill="currentColor" fill-opacity="0.14"/>',
  "rag-memory": '<ellipse cx="12" cy="6" rx="7" ry="3" fill="currentColor" fill-opacity="0.14"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  "workflows": '<rect x="3" y="4" width="6" height="5" rx="1"/><rect x="15" y="4" width="6" height="5" rx="1"/><rect x="9" y="15" width="6" height="5" rx="1" fill="currentColor" fill-opacity="0.14"/><path d="M6 9v2.5h12V9M12 11.5V15"/>',
  "local-llm": '<rect x="4" y="4" width="16" height="16" rx="1.5" fill="currentColor" fill-opacity="0.14"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>',
  "browser-gui": '<rect x="3" y="4" width="18" height="16" rx="1.5"/><line x1="3" y1="9" x2="21" y2="9"/><polygon points="10 12 17 15 13.5 16 12.5 19.5 10 12" fill="currentColor" fill-opacity="0.14"/>',

  // 在线工具专属几何符号
  "on-json-format": '<path d="M8 4c-2 0-3 1-3 3v3c0 1.2-.8 2-2 2 1.2 0 2 .8 2 2v3c0 2 1 3 3 3"/><path d="M16 4c2 0 3 1 3 3v3c0 1.2.8 2 2 2-1.2 0-2 .8-2 2v3c0 2-1 3-3 3"/>',
  "on-base64": '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M7 10h2v4H7zM12 10h4M12 14h5"/>',
  "on-hash": '<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>',
  "on-image-compress": '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="8.5" cy="9" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
  "on-color": '<circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="3"/>',
  "on-case-convert": '<path d="M4 17l4-10 4 10M5.5 14h5M15 11h5l-5 6h5"/>',
  "on-url-encode": '<path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.1 0L4.1 13.8a5 5 0 0 0 7.1 7.1l1.5-1.5"/>',
  "on-diff": '<rect x="3" y="4" width="8" height="16" rx="1"/><rect x="13" y="4" width="8" height="16" rx="1"/><path d="M5.5 9h3M15.5 9h3M17 7.5v3M5.5 14h3"/>',
  "on-markdown": '<rect x="2.5" y="5" width="19" height="14" rx="1.5"/><path d="M6 15V9l3 3.5L12 9v6M16.5 9v6M14.5 13l2 2 2-2"/>',
  "on-regex": '<circle cx="7" cy="17" r="2"/><path d="M12 5v10M7.7 7.5l8.6 5M16.3 7.5l-8.6 5"/>',
  "on-word-count": '<path d="M4 6h16M4 10h12M4 14h16M4 18h10"/>',
  "on-text-tools": '<path d="M4 7V4h16v3M12 4v16M9 20h6"/>',
  "on-jwt": '<polygon points="12 2 20 7 20 17 12 22 4 17 4 7 12 2" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="12" r="2.5"/>',
  "on-number-base": '<rect x="4" y="5" width="6" height="14" rx="1"/><rect x="14" y="5" width="6" height="14" rx="1"/><path d="M17 8v8"/>',
  "on-escape": '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="13" y1="4" x2="11" y2="20"/>',
  "on-csv-json": '<rect x="3" y="4" width="18" height="16" rx="1.5"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/>',
  "on-image-convert": '<rect x="3" y="5" width="13" height="11" rx="1.5"/><path d="M16 9h3a2 2 0 0 1 2 2v8H8v-3"/>',
  "on-cron": '<rect x="3" y="5" width="18" height="16" rx="1.5"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><circle cx="12" cy="15" r="2"/>'
};

function useIcon(id, cls = "ic") {
  return `<svg class="${cls}" aria-hidden="true"><use href="/assets/icons.svg#i-${id}"/></svg>`;
}

export const ICONS = {
  brandMark: useIcon("brandMark", "ic-lg"),
  home: useIcon("home"),
  compass: useIcon("compass"),
  agentHub: useIcon("agentHub"),
  stacks: useIcon("stacks"),
  trophy: useIcon("trophy"),
  bolt: useIcon("bolt"),
  grid: useIcon("grid"),
  scale: useIcon("scale", "ic-sm"),
  news: useIcon("news"),
  plus: useIcon("plus"),
  briefcase: useIcon("briefcase"),
  info: useIcon("info"),
  shield: useIcon("shield"),
  search: useIcon("search", "ic-sm"),
  star: useIcon("star", "ic-sm"),
  starFill: useIcon("starFill", "ic-sm ic-fill"),
  heart: useIcon("heart", "ic-xs"),
  copy: useIcon("copy", "ic-sm"),
  check: useIcon("check", "ic-sm"),
  arrowUpRight: useIcon("arrowUpRight", "ic-sm"),
  chevronRight: useIcon("chevronRight", "ic-sm"),
  menu: useIcon("menu"),
  close: useIcon("close", "ic-sm"),
  sun: useIcon("sun", "ic-sm"),
  moon: useIcon("moon", "ic-sm"),
  rss: useIcon("rss", "ic-sm"),
  clock: useIcon("clock", "ic-sm"),
  lock: useIcon("lock", "ic-sm"),
  filter: useIcon("filter", "ic-sm"),
  fileText: useIcon("fileText"),

  "claude-code": useIcon("claude-code"),
  "chatgpt": useIcon("chatgpt"),
  "deepseek": useIcon("deepseek"),
  "gemini-qwen": useIcon("gemini-qwen"),
  "mcp": useIcon("mcp"),
  "coding-agents": useIcon("coding-agents"),
  "openclaw": useIcon("openclaw"),
  "rag-memory": useIcon("rag-memory"),
  "workflows": useIcon("workflows"),
  "local-llm": useIcon("local-llm"),
  "browser-gui": useIcon("browser-gui"),
};

const CAT_MAP = {
  "ai-agents": "agentHub",
  "ai-models": "local-llm",
  "dev-tools": "coding-agents",
  "dev-frameworks": "grid",
  "infra-security": "shield",
  "design-creativity": "compass",
  "video-media": "bolt",
  "writing-knowledge": "fileText",
  "productivity": "stacks",
  "marketing-growth": "rss",
  "business-support": "briefcase",
  "mobile-iot": "browser-gui",
  "fun-games": "star",
  "learning-lists": "info",
};

const ONLINE_ALIAS = {
  timestamp: "clock",
  password: "lock",
};

export function ecoIcon(slug) { return ICONS[slug] || ICONS.agentHub; }
export function catIcon(key) { return ICONS[CAT_MAP[key] || "grid"] || ICONS.grid; }
export function onlineIcon(id) {
  if (ONLINE_ALIAS[id]) return useIcon(ONLINE_ALIAS[id]);
  if (SYMBOLS["on-" + id]) return useIcon("on-" + id);
  return ICONS.bolt;
}
export function toolIcon(t) {
  const ecos = t.ecosystems || [];
  if (ecos.length) return ecoIcon(ecos[0]);
  return catIcon(t.category);
}

export function buildIconSpriteSvg() {
  const defs = Object.entries(SYMBOLS)
    .map(([id, paths]) => `<symbol id="i-${id}" viewBox="0 0 24 24">${sym(paths)}</symbol>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${defs}</svg>\n`;
}

// 极简主题绿 SVG Favicon（替代旧 Emoji）
export const FAVICON_DATA_URI = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#00994d"/><rect x="7" y="7" width="7" height="7" rx="1" fill="#ffffff"/><rect x="18" y="7" width="7" height="7" rx="1" fill="none" stroke="#ffffff" stroke-width="2"/><rect x="7" y="18" width="7" height="7" rx="1" fill="none" stroke="#ffffff" stroke-width="2"/><path d="M18 21.5h7M21.5 18v7" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/></svg>'
);
