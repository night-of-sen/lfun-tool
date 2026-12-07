// AI Agent & Model 生态中枢 (/ai-agents/) + 11 大细分生态着陆页 (/ai-agents/<slug>/)

import {
  PAGE_SIZE,
  AI_ECOSYSTEM_ORDER,
  esc,
  abs,
  homePath,
  aiHubPath,
  aiEcoPath,
  stacksIndexPath,
  explorePath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card, ecoTile, stackCard } from "./cards.mjs";
import { ICONS, ecoIcon } from "./icons.mjs";

const ROLES = [
  ["all", "roleAll"],
  ["mcp", "roleMcp"],
  ["skill", "roleSkill"],
  ["cli", "roleCli"],
  ["workflow", "roleWorkflow"],
  ["runtime", "roleRuntime"],
  ["rag", "roleRag"],
  ["browser", "roleBrowser"],
];

function buildAiFaqs(ctx, lang, ecoSlug = "") {
  const isZh = lang === "zh";
  if (!ecoSlug) {
    return isZh
      ? [
          [
            "Claude Code Skills、MCP 服务器和 DeepSeek/ChatGPT 生态工具如何组合？",
            "Claude Code Skills 与 MCP 基于开放协议工作，既可连接 Anthropic 模型，也可通过 OpenCode、Dify 或 OpenRouter 路由接入 DeepSeek 与 ChatGPT / OpenAI 模型，一次配置跨多模型复用。",
          ],
          [
            "哪些 AI Agent 与模型工具可以免费在本地私有部署？",
            "DeepSeek R1、Qwen 与 Llama 等权重模型可通过 Ollama、llama.cpp 或 vLLM 在本地离线运行；编排与知识库层可搭配 OpenClaw、Open WebUI 与 RAGFlow，全部零闭源锁定。",
          ],
          [
            "在选型 MCP 服务器、Skill 插件或 WorkFlow 时优先看哪些指标？",
            "建议优先确认插件角色（MCP 服务 / 技能包 / 命令行 / 运行时）、部署门槛（在线即用或 Docker 自托管）、开源协议及近期活跃更新日期。",
          ],
        ]
      : [
          [
            "How do Claude Code Skills, MCP servers, and DeepSeek/ChatGPT tools work together?",
            "Agent Skills and Model Context Protocol (MCP) servers follow open interfaces. You can connect the same MCP connectors or SKILL.md workflows across Claude Code, OpenAI Codex, DeepSeek backends, and open runtimes like OpenCode or Dify.",
          ],
          [
            "Which AI agents and models can run completely privately offline?",
            "Local LLM engines like Ollama, llama.cpp, and vLLM run DeepSeek, Qwen, and Llama weights locally, and pair cleanly with OpenClaw, Open WebUI, and RAGFlow without external cloud APIs.",
          ],
          [
            "What signals matter most when picking an AI agent plugin?",
            "Check plugin role (MCP, Skill, CLI, Workflow, or Runtime), deployment tier (ready online vs Docker self-hosted), open-source license, and recent repository activity.",
          ],
        ];
  }
  const label = ctx.ecoLabel(lang, ecoSlug);
  const count = (ctx.byEco[ecoSlug] || []).length;
  return isZh
    ? [
        [
          `${label} 生态当前收录了多少工具？`,
          `本站当前共收录 ${count} 个经过标签校验的 ${label} 生态开源项目、插件或配套运行时，按星标与近期活跃度综合排序。`,
        ],
        [
          `如何快速筛选适合自己的 ${label} 组件？`,
          `可使用上方的插件角色筛选条（如 MCP 服务器、Agent 技能、CLI 客户端、工作流或本地运行时），也可以点击工具右上角对比按钮进行参数横向对比。`,
        ],
        [
          `${label} 工具是否支持与 MCP 或本地大模型配合使用？`,
          `绝大多数主流组件已兼容 MCP 标准协议，并可通过 OpenAI 兼容接口路由至 DeepSeek、Claude、Gemini、Qwen 或本地 Ollama 端点。`,
        ],
      ]
    : [
        [
          `How many tools are indexed in the ${label} ecosystem?`,
          `There are currently ${count} verified open-source tools, plugins, and runtimes tagged under ${label}, ordered by traction and ecosystem compatibility.`,
        ],
        [
          `How should I filter ${label} components by role?`,
          `Use the Plugin Role bar above to switch between MCP Servers, Agent Skills, CLI Tools, Workflows, and Local Runtimes, or queue up to three projects in the floating compare tray.`,
        ],
        [
          `Are ${label} tools compatible with open protocols and local LLMs?`,
          `Most plugins in this catalog support standard MCP connectors and OpenAI-compatible model endpoints across Claude, ChatGPT, DeepSeek, Gemini, Qwen, and Ollama.`,
        ],
      ];
}

function renderFaqBlock(ctx, lang, faqs) {
  const t = ctx.T[lang];
  const rows = faqs
    .map(
      ([q, a], i) => `<article class="acc-item" data-open="${i === 0 ? "true" : "false"}">
  <button type="button" class="faq-btn" aria-expanded="${i === 0 ? "true" : "false"}">
    <span>${esc(q)}</span>
    <span class="faq-chev">${ICONS.chevronRight}</span>
  </button>
  <div class="faq-body"><p>${esc(a)}</p></div>
</article>`
    )
    .join("");
  return `<section class="section-block reveal-box">
  <div class="sec-head">
    <h2 class="sec-title"><span class="mono-idx">[FAQ]</span> ${esc(t.faqHeading)}</h2>
  </div>
  <div class="faq-list">${rows}</div>
</section>`;
}

export function aiHubPage(ctx, lang) {
  const t = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = aiHubPath(lang);
  const crumbs = [
    { name: t.navHome, url: homePath(lang) },
    { name: t.navAiHub, url: rel },
  ];

  // 去重汇集 11 个 AI 生态的全部项目，按 star 排序
  const seen = new Set();
  const aiItems = [];
  for (const slug of AI_ECOSYSTEM_ORDER) {
    for (const item of ctx.byEco[slug] || []) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        aiItems.push(item);
      }
    }
  }
  aiItems.sort((a, b) => (b.stars || 0) - (a.stars || 0));

  const faqs = buildAiFaqs(ctx, lang);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: t.aiHubTitle,
      description: t.aiHubDesc,
      url: abs(rel),
    },
    breadcrumbJsonLd(crumbs),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];

  const archSvg = `<div class="arch-map reveal-box">
    <div class="arch-col">
      <div class="arch-col-label">${esc(isZh ? "01. 大模型与宿主入口" : "01. Foundation Hosts")}</div>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "claude-code"))}">${ecoIcon("claude-code")}<span>Claude Code & Skills</span><span class="mono-count">${(ctx.byEco["claude-code"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "chatgpt"))}">${ecoIcon("chatgpt")}<span>ChatGPT / OpenAI</span><span class="mono-count">${(ctx.byEco["chatgpt"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "deepseek"))}">${ecoIcon("deepseek")}<span>DeepSeek R1 / V3</span><span class="mono-count">${(ctx.byEco["deepseek"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "gemini-qwen"))}">${ecoIcon("gemini-qwen")}<span>Gemini / Qwen</span><span class="mono-count">${(ctx.byEco["gemini-qwen"] || []).length}</span></a>
    </div>
    <div class="arch-bridge" aria-hidden="true">
      <svg viewBox="0 0 80 220" class="arch-wires">
        <path d="M0 30 C 40 30, 40 110, 80 110" class="wire-flow"/>
        <path d="M0 85 C 40 85, 40 110, 80 110" class="wire-flow"/>
        <path d="M0 140 C 40 140, 40 110, 80 110" class="wire-flow"/>
        <path d="M0 195 C 40 195, 40 110, 80 110" class="wire-flow"/>
      </svg>
    </div>
    <div class="arch-col">
      <div class="arch-col-label">${esc(isZh ? "02. 插件协议与编排层" : "02. Protocols & Workflows")}</div>
      <a class="arch-node arch-node-core" href="${esc(aiEcoPath(lang, "mcp"))}">${ecoIcon("mcp")}<span>MCP Servers</span><span class="mono-count">${(ctx.byEco["mcp"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "workflows"))}">${ecoIcon("workflows")}<span>Workflows & Prompts</span><span class="mono-count">${(ctx.byEco["workflows"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "rag-memory"))}">${ecoIcon("rag-memory")}<span>RAG & Memory</span><span class="mono-count">${(ctx.byEco["rag-memory"] || []).length}</span></a>
    </div>
    <div class="arch-bridge" aria-hidden="true">
      <svg viewBox="0 0 80 220" class="arch-wires">
        <path d="M0 110 C 40 110, 40 35, 80 35" class="wire-flow"/>
        <path d="M0 110 C 40 110, 40 90, 80 90" class="wire-flow"/>
        <path d="M0 110 C 40 110, 40 145, 80 145" class="wire-flow"/>
        <path d="M0 110 C 40 110, 40 198, 80 198" class="wire-flow"/>
      </svg>
    </div>
    <div class="arch-col">
      <div class="arch-col-label">${esc(isZh ? "03. 执行终端与本地引擎" : "03. Runtimes & GUIs")}</div>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "coding-agents"))}">${ecoIcon("coding-agents")}<span>Cursor / OpenCode</span><span class="mono-count">${(ctx.byEco["coding-agents"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "openclaw"))}">${ecoIcon("openclaw")}<span>OpenClaw Agent</span><span class="mono-count">${(ctx.byEco["openclaw"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "local-llm"))}">${ecoIcon("local-llm")}<span>Ollama / Local LLM</span><span class="mono-count">${(ctx.byEco["local-llm"] || []).length}</span></a>
      <a class="arch-node" href="${esc(aiEcoPath(lang, "browser-gui"))}">${ecoIcon("browser-gui")}<span>Browser / GUI</span><span class="mono-count">${(ctx.byEco["browser-gui"] || []).length}</span></a>
    </div>
  </div>`;

  const rolePills = ROLES.map(
    ([rk, key], i) =>
      `<button type="button" class="pill-btn${i === 0 ? " active" : ""}" data-role-filter="${esc(rk)}">${esc(t[key])}</button>`
  ).join("");

  const ecoGrid = AI_ECOSYSTEM_ORDER.map((slug) => ecoTile(ctx, slug, lang)).join("");
  const stackPreview = ctx.stacks.slice(0, 4).map((st) => stackCard(ctx, st, lang)).join("");
  const topCards = aiItems
    .slice(0, PAGE_SIZE)
    .map((item, idx) => card(ctx, item, lang, { rank: idx + 1 }))
    .join("");

  return `${head(ctx, { lang, title: t.aiHubTitle, desc: t.aiHubDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "ai", crumbs })}
  <section class="hero-stage fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="pulse-dot"></span><span>[AI-ECOSYSTEMS] · ${aiItems.length} ${esc(isZh ? "个已标注智能体与插件项目" : "VERIFIED AGENT & PLUGIN TOOLS")}</span></div>
      <h1 class="hero-h1">${esc(t.navAiHub)}</h1>
      <p class="hero-lead">${esc(t.aiHubDesc)}</p>
      <div class="hero-actions">
        <a class="btn-primary" href="${esc(stacksIndexPath(lang))}">${ICONS.stacks}<span>${esc(t.navStacks)} (${ctx.stacks.length})</span></a>
        <a class="btn-secondary" href="${esc(explorePath(lang))}?cat=ai-agents">${ICONS.compass}<span>${esc(t.exploreAll)}</span></a>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="sec-head">
      <div>
        <h2 class="sec-title"><span class="mono-idx">[01]</span> ${esc(t.aiArchHeading)}</h2>
        <p class="sec-sub">${esc(t.aiArchSub)}</p>
      </div>
    </div>
    ${archSvg}
  </section>

  <section class="section-block">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[02]</span> ${esc(t.aiEcoHeading)}</h2>
      <span class="mono-count">11 ${esc(isZh ? "个细分生态" : "ecosystems")}</span>
    </div>
    <div class="eco-grid">${ecoGrid}</div>
  </section>

  <section class="section-block">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[03]</span> ${esc(t.stacksTitle)}</h2>
      <a class="sec-more" href="${esc(stacksIndexPath(lang))}">${esc(t.quickOnlineMore)} →</a>
    </div>
    <div class="stack-grid">${stackPreview}</div>
  </section>

  <section class="section-block" data-filter-scope="ai-hub" data-total="${aiItems.length}">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[04]</span> ${esc(isZh ? "按插件角色浏览全网 AI Agent 与模型插件" : "Browse AI Agent Tools by Plugin Role")}</h2>
      <span class="mono-count" id="dir-count">${aiItems.length} ${esc(isZh ? "个项目" : "tools")}</span>
    </div>
    <div class="filter-bar">
      <div class="pill-group" role="tablist">${rolePills}</div>
    </div>
    <div class="card-grid" id="dir-grid" data-scope="ai-hub">${topCards}</div>
    ${
      aiItems.length > PAGE_SIZE
        ? `<div class="load-more-wrap"><button type="button" class="btn-secondary" id="load-more" data-scope="ai-hub">${esc(t.loadMore)}</button></div>`
        : ""
    }
  </section>

  ${renderFaqBlock(ctx, lang, faqs)}
${shellEnd(ctx, { lang })}`;
}

export function aiEcoPage(ctx, lang, ecoSlug) {
  const t = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = aiEcoPath(lang, ecoSlug);
  const label = ctx.ecoLabel(lang, ecoSlug);
  const desc = ctx.ecoDesc(lang, ecoSlug);
  const items = ctx.byEco[ecoSlug] || [];
  const crumbs = [
    { name: t.navHome, url: homePath(lang) },
    { name: t.navAiHub, url: aiHubPath(lang) },
    { name: label, url: rel },
  ];

  const pageTitle = isZh
    ? `${label} (${items.length} 款开源插件与工具) · ${t.siteName}`
    : `${label} (${items.length} Open-Source Plugins & Tools) · ${t.siteName}`;
  const pageDesc = isZh
    ? `${desc}。浏览 ${items.length} 个精选 ${label} 生态开源工具、MCP 与配套栈。`
    : `${desc}. Browse ${items.length} curated open-source ${label} plugins, MCP connectors, and runtimes.`;

  const faqs = buildAiFaqs(ctx, lang, ecoSlug);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: pageTitle,
      description: pageDesc,
      url: abs(rel),
    },
    breadcrumbJsonLd(crumbs),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ];

  const ecoIds = new Set(items.map((x) => x.id));
  const matchingStacks = ctx.stacks.filter((st) =>
    (st.tools || []).some((node) => ecoIds.has(node.id))
  );

  const otherEcoChips = AI_ECOSYSTEM_ORDER.map((slug) => {
    const active = slug === ecoSlug ? " active" : "";
    return `<a class="eco-pill${active}" href="${esc(aiEcoPath(lang, slug))}">${ecoIcon(slug)}<span>${esc(ctx.ecoShort(lang, slug))}</span><span class="mono-count">${(ctx.byEco[slug] || []).length}</span></a>`;
  }).join("");

  const rolePills = ROLES.map(
    ([rk, key], i) =>
      `<button type="button" class="pill-btn${i === 0 ? " active" : ""}" data-role-filter="${esc(rk)}">${esc(t[key])}</button>`
  ).join("");

  const ssrCards = items
    .slice(0, PAGE_SIZE)
    .map((item, idx) => card(ctx, item, lang, { rank: idx + 1 }))
    .join("");

  const stacksHtml = matchingStacks.length
    ? `<section class="section-block">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[STACKS]</span> ${esc(isZh ? "包含本生态组件的实战组合栈" : "Recommended Playbook Stacks")}</h2>
        <a class="sec-more" href="${esc(stacksIndexPath(lang))}">${esc(t.quickOnlineMore)} →</a>
      </div>
      <div class="stack-grid">${matchingStacks.slice(0, 4).map((st) => stackCard(ctx, st, lang)).join("")}</div>
    </section>`
    : "";

  return `${head(ctx, { lang, title: pageTitle, desc: pageDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "ai", activeEco: ecoSlug, crumbs })}
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="icon-badge">${ecoIcon(ecoSlug)}</span><span>[${esc(ecoSlug.toUpperCase())}] · ${items.length} ${esc(isZh ? "个相关开源项目" : "TOOLS")}</span></div>
      <h1 class="hero-h1">${esc(label)}</h1>
      <p class="hero-lead">${esc(desc)}</p>
    </div>
  </section>

  <div class="eco-strip">${otherEcoChips}</div>

  <section class="section-block" data-filter-scope="eco" data-eco="${esc(ecoSlug)}" data-total="${items.length}">
    <div class="filter-bar">
      <div class="pill-group" role="tablist">${rolePills}</div>
      <span class="mono-count" id="dir-count">${items.length} ${esc(isZh ? "个项目" : "tools")}</span>
    </div>
    <div class="card-grid" id="dir-grid" data-scope="eco" data-eco="${esc(ecoSlug)}">${ssrCards}</div>
    ${
      items.length > PAGE_SIZE
        ? `<div class="load-more-wrap"><button type="button" class="btn-secondary" id="load-more" data-scope="eco" data-eco="${esc(ecoSlug)}">${esc(t.loadMore)}</button></div>`
        : ""
    }
  </section>

  ${stacksHtml}
  ${renderFaqBlock(ctx, lang, faqs)}
${shellEnd(ctx, { lang })}`;
}
