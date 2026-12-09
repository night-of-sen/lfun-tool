/* ==========================================================================
   TopicCardVisual — 1-to-1 Topic-Accurate Animated Mini-UI SVG Renderer
   Supports KPIs, 11 AI Ecosystems, Playbook Stacks, Curated Tools +
   14-Domain Auto-Generated Fallbacks, and 20 Browser Utilities.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof window === "undefined" || typeof document === "undefined") return;

  var seq = 0;
  function escXml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function svgWrap(bg1, bg2, inner, vb) {
    var uid = "tv" + (++seq);
    vb = vb || "0 0 320 130";
    return (
      '<svg class="card-svg-art" viewBox="' + vb + '" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">' +
      '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="320" y2="130" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="' + bg1 + '"/><stop offset="100%" stop-color="' + bg2 + '"/></linearGradient>' +
      '<pattern id="' + uid + 'd" width="16" height="16" patternUnits="userSpaceOnUse">' +
      '<circle cx="2" cy="2" r="0.85" fill="#94A3B8" fill-opacity="0.22"/></pattern></defs>' +
      '<rect width="320" height="130" fill="url(#' + uid + ')"/><rect width="320" height="130" fill="url(#' + uid + 'd)"/>' +
      inner + "</svg>"
    );
  }

  function pill(x, y, w, h, text, fill, stroke, txtColor, fs) {
    fill = fill || "#FFFFFF"; stroke = stroke || "#E2E8F0"; txtColor = txtColor || "#334155"; fs = fs || 9.5;
    return (
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (h / 2) + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1"/>' +
      '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + fs * 0.35) + '" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="' + fs + '" font-weight="600" fill="' + txtColor + '">' + escXml(text) + "</text>"
    );
  }

  function winBox(x, y, w, h, title, accent, body) {
    return (
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="rgba(255,255,255,0.92)" stroke="#E2E8F0" stroke-width="1"/>' +
      '<circle cx="' + (x + 12) + '" cy="' + (y + 11) + '" r="2.5" fill="#FDA4AF"/>' +
      '<circle cx="' + (x + 21) + '" cy="' + (y + 11) + '" r="2.5" fill="#FCD34D"/>' +
      '<circle cx="' + (x + 30) + '" cy="' + (y + 11) + '" r="2.5" fill="#6EE7B7"/>' +
      '<text x="' + (x + 40) + '" y="' + (y + 14) + '" font-family="ui-monospace, Menlo, monospace" font-size="8.5" font-weight="600" fill="#64748B">' + escXml(title) + "</text>" +
      '<line x1="' + x + '" y1="' + (y + 21) + '" x2="' + (x + w) + '" y2="' + (y + 21) + '" stroke="#F1F5F9" stroke-width="1"/>' +
      (body || "")
    );
  }

  function renderKpiArt(key) {
    if (key === "kpi_hub") {
      return svgWrap("#EEF2FF", "#E0F2FE",
        '<path d="M74 62 Q160 28 246 62" stroke="#6366F1" stroke-width="1.6" class="svg-flow"/>' +
        '<path d="M74 62 Q160 98 246 62" stroke="#0EA5E9" stroke-width="1.6" class="svg-flow"/>' +
        pill(26, 48, 72, 26, "Claude", "#FFFFFF", "#C7D2FE", "#4338CA", 10) +
        pill(124, 24, 72, 26, "MCP Hub", "#4F46E5", "#4F46E5", "#FFFFFF", 10) +
        pill(122, 82, 76, 26, "DeepSeek", "#FFFFFF", "#BAE6FD", "#0369A1", 10) +
        pill(222, 48, 72, 26, "Ollama", "#FFFFFF", "#A7F3D0", "#047857", 10)
      );
    }
    if (key === "kpi_dir") {
      return svgWrap("#F0F9FF", "#EEF2FF", winBox(34, 16, 252, 98, "github.com/directory", "#0EA5E9",
        pill(46, 46, 54, 19, "★ Stars", "#FFFBEB", "#FDE68A", "#B45309", 8.5) +
        pill(106, 46, 56, 19, "AI Agents", "#EEF2FF", "#C7D2FE", "#4338CA", 8.5) +
        pill(168, 46, 48, 19, "CLI", "#F0FDF4", "#BBF7D0", "#15803D", 8.5) +
        pill(222, 46, 52, 19, "Web", "#F0F9FF", "#BAE6FD", "#0369A1", 8.5) +
        '<rect x="46" y="74" width="160" height="8" rx="4" fill="#E2E8F0"/>' +
        '<rect x="46" y="88" width="110" height="8" rx="4" fill="#CBD5E1"/>' +
        '<rect x="224" y="74" width="50" height="22" rx="6" fill="#0EA5E9"/>' +
        '<text x="249" y="88" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="700" fill="#FFF">Open</text>'
      ));
    }
    if (key === "kpi_stacks") {
      return svgWrap("#F5F3FF", "#EEF2FF",
        '<path d="M98 64 H126 M194 64 H222" stroke="#8B5CF6" stroke-width="2" class="svg-flow"/>' +
        pill(22, 48, 76, 32, "Ollama", "#FFFFFF", "#DDD6FE", "#6D28D9", 10) +
        pill(126, 48, 68, 32, "Dify", "#7C3AED", "#7C3AED", "#FFFFFF", 10) +
        pill(222, 48, 76, 32, "RAGFlow", "#FFFFFF", "#C7D2FE", "#4338CA", 10)
      );
    }
    return svgWrap("#ECFDF5", "#F0FDFA", winBox(36, 16, 248, 98, "local://zero-upload", "#10B981",
      '<text x="48" y="56" font-family="ui-monospace, monospace" font-size="10" fill="#0F766E">{ "status": <tspan fill="#059669" font-weight="700">"instant"</tspan>, "upload": <tspan fill="#0284C7" font-weight="700">false</tspan> }</text>' +
      pill(48, 72, 66, 22, "JSON", "#ECFDF5", "#A7F3D0", "#047857", 9) +
      pill(122, 72, 72, 22, "Base64", "#F0F9FF", "#BAE6FD", "#0369A1", 9) +
      pill(202, 72, 68, 22, "JWT", "#FFF1F2", "#FECDD3", "#BE123C", 9)
    ));
  }

  function renderEcoVisual(slug) {
    var map = {
      "claude-code": svgWrap("#FFFBEB", "#FFF7ED", winBox(24, 14, 272, 102, "claude-code · SKILL.md + hooks", "#D97706",
        '<path d="M106 72 H136 M206 72 H226" stroke="#F59E0B" stroke-width="1.6" class="svg-flow"/>' +
        pill(36, 58, 70, 28, "SKILL.md", "#FEF3C7", "#FCD34D", "#92400E", 9.5) +
        pill(136, 58, 70, 28, "Hooks", "#FFFFFF", "#FDE68A", "#B45309", 9.5) +
        pill(226, 58, 58, 28, "Memory", "#FFF7ED", "#FDBA74", "#C2410C", 9)
      )),
      "chatgpt": svgWrap("#ECFDF5", "#F0FDFA", winBox(28, 16, 264, 98, "codex · prompt playbook", "#10B981",
        '<rect x="42" y="48" width="146" height="20" rx="10" fill="#ECFDF5" stroke="#A7F3D0"/>' +
        '<text x="54" y="61" font-family="system-ui, sans-serif" font-size="9" font-weight="600" fill="#047857">Generate agent stack...</text>' +
        '<rect x="128" y="76" width="150" height="24" rx="10" fill="#10B981"/>' +
        '<text x="203" y="91" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" font-weight="600" fill="#FFF">OpenAI-compatible</text>'
      )),
      "deepseek": svgWrap("#EFF6FF", "#EEF2FF", winBox(26, 16, 268, 98, "deepseek-r1 · reasoning chain", "#2563EB",
        pill(38, 48, 74, 22, "<think>", "#DBEAFE", "#93C5FD", "#1D4ED8", 9) +
        '<path d="M114 59 H142" stroke="#3B82F6" stroke-width="1.6" class="svg-flow"/>' +
        pill(144, 48, 136, 22, "R1 Local Runtime", "#2563EB", "#2563EB", "#FFFFFF", 9) +
        '<rect x="38" y="80" width="242" height="10" rx="5" fill="#E0E7FF"/>' +
        '<rect x="38" y="80" width="175" height="10" rx="5" fill="#3B82F6"/>'
      )),
      "gemini-qwen": svgWrap("#F0F9FF", "#F5F3FF",
        '<path d="M160 65 L72 40 M160 65 L248 40 M160 65 L72 92 M160 65 L248 92" stroke="#38BDF8" stroke-width="1.5" class="svg-flow"/>' +
        pill(122, 50, 76, 30, "Gemini", "#0284C7", "#0284C7", "#FFFFFF", 10) +
        pill(34, 28, 66, 22, "CLI", "#FFFFFF", "#BAE6FD", "#0369A1", 9) +
        pill(220, 28, 66, 22, "Vision", "#FFFFFF", "#DDD6FE", "#6D28D9", 9) +
        pill(34, 80, 66, 22, "Audio", "#FFFFFF", "#C7D2FE", "#4338CA", 9) +
        pill(220, 80, 66, 22, "Qwen", "#FFFFFF", "#A7F3D0", "#047857", 9)
      ),
      "mcp": svgWrap("#EEF2FF", "#F5F3FF",
        '<path d="M160 65 L68 38 M160 65 L252 38 M160 65 L68 94 M160 65 L252 94" stroke="#6366F1" stroke-width="1.6" class="svg-flow"/>' +
        pill(116, 49, 88, 32, "MCP Server", "#4F46E5", "#4F46E5", "#FFFFFF", 10) +
        pill(28, 26, 70, 22, "GitHub", "#FFFFFF", "#C7D2FE", "#3730A3", 9) +
        pill(222, 26, 70, 22, "Chrome", "#FFFFFF", "#C7D2FE", "#3730A3", 9) +
        pill(28, 82, 70, 22, "Postgres", "#FFFFFF", "#DDD6FE", "#5B21B6", 9) +
        pill(222, 82, 70, 22, "Files", "#FFFFFF", "#DDD6FE", "#5B21B6", 9)
      ),
      "coding-agents": svgWrap("#F8FAFC", "#EEF2FF", winBox(24, 15, 272, 100, ".cursorrules · IDE diff", "#4F46E5",
        '<rect x="36" y="45" width="248" height="17" rx="4" fill="#DCFCE7"/>' +
        '<text x="44" y="57" font-family="ui-monospace, monospace" font-size="9" fill="#15803D">+ async function runAgent(ctx) {</text>' +
        '<rect x="36" y="66" width="248" height="17" rx="4" fill="#FEE2E2"/>' +
        '<text x="44" y="78" font-family="ui-monospace, monospace" font-size="9" fill="#B91C1C">- // legacy manual pipeline</text>' +
        '<text x="44" y="100" font-family="ui-monospace, monospace" font-size="8.5" fill="#6366F1">AI Diff Applied · +42 -8</text>'
      )),
      "openclaw": svgWrap("#FFF1F2", "#FFF7ED",
        '<path d="M104 65 H130 M190 65 H216" stroke="#F43F5E" stroke-width="1.6" class="svg-flow"/>' +
        pill(20, 50, 84, 30, "NanoClaw", "#FFFFFF", "#FECDD3", "#BE123C", 9.5) +
        pill(130, 47, 60, 36, "Claw", "#E11D48", "#E11D48", "#FFFFFF", 10.5) +
        pill(216, 50, 84, 30, "ZeroClaw", "#FFFFFF", "#FED7AA", "#C2410C", 9.5)
      ),
      "rag-memory": svgWrap("#ECFEFF", "#EFF6FF",
        '<path d="M96 65 H122 M198 65 H224" stroke="#0891B2" stroke-width="1.6" class="svg-flow"/>' +
        pill(20, 49, 76, 32, "PDF / OCR", "#FFFFFF", "#A5F3FC", "#0E7490", 9.5) +
        pill(122, 49, 76, 32, "[0.82, .41]", "#0891B2", "#0891B2", "#FFFFFF", 9) +
        pill(224, 49, 76, 32, "Vector DB", "#FFFFFF", "#BAE6FD", "#0369A1", 9.5)
      ),
      "workflows": svgWrap("#F5F3FF", "#FDF4FF",
        '<path d="M88 45 L160 65 L232 45 M88 88 L160 65 L232 88" stroke="#9333EA" stroke-width="1.6" class="svg-flow"/>' +
        pill(30, 34, 68, 22, "n8n", "#FFFFFF", "#E9D5FF", "#7E22CE", 9.5) +
        pill(30, 76, 68, 22, "Dify", "#FFFFFF", "#F5D0FE", "#A21CAF", 9.5) +
        pill(126, 51, 68, 28, "Orchestr.", "#7C3AED", "#7C3AED", "#FFFFFF", 9) +
        pill(222, 34, 72, 22, "LangGraph", "#FFFFFF", "#DDD6FE", "#6D28D9", 8.5) +
        pill(222, 76, 72, 22, "CrewAI", "#FFFFFF", "#E9D5FF", "#7E22CE", 9)
      ),
      "local-llm": svgWrap("#F0FDFA", "#ECFDF5", winBox(26, 16, 268, 98, "ollama · vllm · offline GPU", "#0D9488",
        '<text x="40" y="54" font-family="ui-monospace, monospace" font-size="9.5" font-weight="600" fill="#0F766E">$ ollama run deepseek-r1</text>' +
        '<rect x="40" y="64" width="238" height="10" rx="5" fill="#CCFBF1"/>' +
        '<rect x="40" y="64" width="192" height="10" rx="5" fill="#14B8A6"/>' +
        '<text x="40" y="92" font-family="ui-monospace, monospace" font-size="9" fill="#059669">78.4 tok/s · 100% Local Offline</text>'
      )),
      "browser-gui": svgWrap("#FDF2F8", "#FFF1F2", winBox(26, 16, 268, 98, "browser-use · UI-TARS", "#DB2777",
        '<rect x="42" y="48" width="120" height="44" rx="8" fill="#FCE7F3" stroke="#FBCFE8"/>' +
        '<rect x="174" y="48" width="104" height="22" rx="8" fill="#EC4899"/>' +
        '<text x="226" y="62" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" font-weight="700" fill="#FFF">AI Click</text>' +
        '<rect x="174" y="76" width="104" height="16" rx="6" fill="#F8FAFC" stroke="#E2E8F0"/>'
      ))
    };
    return map[slug] || renderKpiArt("kpi_hub");
  }

  function renderStackVisual(slug, toolsStr) {
    var items = (toolsStr || "").split("|").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 4);
    if (!items.length) return renderKpiArt("kpi_stacks");
    var paletteList = [
      ["#EFF6FF", "#EEF2FF", "#2563EB", "#DBEAFE", "#1D4ED8"],
      ["#FFFBEB", "#FFF7ED", "#D97706", "#FEF3C7", "#92400E"],
      ["#ECFDF5", "#F0FDFA", "#059669", "#D1FAE5", "#047857"],
      ["#EEF2FF", "#F5F3FF", "#4F46E5", "#E0E7FF", "#3730A3"],
      ["#FFF1F2", "#FFF7ED", "#E11D48", "#FFE4E6", "#BE123C"],
      ["#ECFEFF", "#EFF6FF", "#0891B2", "#CFFAFE", "#0E7490"]
    ];
    var hash = 0;
    for (var i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) % 997;
    var th = paletteList[hash % paletteList.length];
    var coords = items.length <= 3
      ? [[18, 52, 86], [117, 52, 86], [216, 52, 86]]
      : [[18, 34, 128], [174, 34, 128], [18, 76, 128], [174, 76, 128]];
    var lines = items.length <= 3
      ? '<path d="M104 66 H117 M203 66 H216" stroke="' + th[2] + '" stroke-width="1.8" class="svg-flow"/>'
      : '<path d="M146 48 H174 M238 62 V76 M174 90 H146" stroke="' + th[2] + '" stroke-width="1.6" class="svg-flow"/>';
    var nodes = "";
    for (var j = 0; j < items.length; j++) {
      var c = coords[j];
      var lbl = items[j].length > 15 ? items[j].slice(0, 14) + "..." : items[j];
      nodes += pill(c[0], c[1], c[2], 28, lbl, j === 0 ? th[2] : "#FFFFFF", j === 0 ? th[2] : th[3], j === 0 ? "#FFFFFF" : th[4], 9);
    }
    return svgWrap(th[0], th[1], lines + nodes);
  }

  var DOMAIN_THEMES = {
    "ai-agents":        ["#EEF2FF", "#F5F3FF", "#4F46E5", "#E0E7FF", "#3730A3", "AI Agent Pipeline"],
    "llms":             ["#F0FDFA", "#ECFDF5", "#0D9488", "#CCFBF1", "#0F766E", "LLM Runtime"],
    "dev-tools":        ["#F8FAFC", "#EEF2FF", "#4F46E5", "#E0E7FF", "#3730A3", "Dev & CLI"],
    "frameworks":       ["#F0F9FF", "#EEF2FF", "#0284C7", "#BAE6FD", "#0369A1", "UI & Framework"],
    "infra-security":   ["#ECFDF5", "#EFF6FF", "#059669", "#D1FAE5", "#047857", "Infra & Shield"],
    "design":           ["#FDF2F8", "#FFF1F2", "#DB2777", "#FCE7F3", "#BE185D", "Design Studio"],
    "video-media":      ["#FFF7ED", "#FFF1F2", "#EA580C", "#FFEDD5", "#C2410C", "Media Engine"],
    "writing-knowledge":["#FFFBEB", "#F8FAFC", "#D97706", "#FEF3C7", "#92400E", "Knowledge Base"],
    "productivity":     ["#ECFEFF", "#F0F9FF", "#0891B2", "#CFFAFE", "#0E7490", "Workflow Suite"],
    "marketing-growth": ["#FFF1F2", "#FFF7ED", "#E11D48", "#FFE4E6", "#BE123C", "Growth Stack"],
    "business":         ["#EFF6FF", "#F8FAFC", "#2563EB", "#DBEAFE", "#1D4ED8", "Business Desk"],
    "mobile-iot":       ["#F0FDF4", "#ECFEFF", "#16A34A", "#DCFCE7", "#15803D", "Mobile & IoT"],
    "games-fun":        ["#F5F3FF", "#FDF2F8", "#7C3AED", "#EDE9FE", "#6D28D9", "Interactive Engine"],
    "learning-lists":   ["#FFFBEB", "#EEF2FF", "#4F46E5", "#E0E7FF", "#4338CA", "Curated Guide"]
  };

  function renderToolVisual(id, name, repo, cat) {
    var curated = {
      adguardhome: svgWrap("#ECFDF5", "#EFF6FF", winBox(24, 15, 272, 100, "AdGuard Home · DNS Shield", "#10B981",
        pill(36, 48, 92, 26, "99.4% Blocked", "#ECFDF5", "#6EE7B7", "#047857", 9) +
        pill(138, 48, 66, 26, "DNS 12ms", "#EFF6FF", "#93C5FD", "#1D4ED8", 9) +
        pill(212, 48, 72, 26, "0 Ads", "#FFFFFF", "#CBD5E1", "#334155", 9) +
        '<rect x="36" y="84" width="248" height="10" rx="5" fill="#E2E8F0"/><rect x="36" y="84" width="218" height="10" rx="5" fill="#10B981"/>'
      )),
      chatwoot: svgWrap("#EFF6FF", "#F0F9FF", winBox(24, 15, 272, 100, "Chatwoot · Omni-Channel Desk", "#0284C7",
        '<rect x="38" y="46" width="156" height="20" rx="10" fill="#F1F5F9"/>' +
        '<text x="50" y="59" font-family="system-ui, sans-serif" font-size="8.5" fill="#334155">Hi, need help with order #402</text>' +
        '<rect x="132" y="72" width="150" height="24" rx="10" fill="#0284C7"/>' +
        '<text x="207" y="87" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8.5" font-weight="600" fill="#FFF">Resolved via Live Chat</text>'
      )),
      ollama: svgWrap("#F0FDFA", "#ECFDF5", winBox(24, 15, 272, 100, "ollama · local LLM engine", "#0D9488",
        '<text x="38" y="54" font-family="ui-monospace, monospace" font-size="9.5" font-weight="600" fill="#0F766E">$ ollama run deepseek-r1</text>' +
        '<rect x="38" y="66" width="244" height="10" rx="5" fill="#CCFBF1"/><rect x="38" y="66" width="198" height="10" rx="5" fill="#14B8A6"/>' +
        '<text x="38" y="94" font-family="ui-monospace, monospace" font-size="8.5" fill="#059669">Local GPU · OpenAI API Ready</text>'
      )),
      dify: svgWrap("#F5F3FF", "#EEF2FF",
        '<path d="M88 65 H122 M198 65 H230" stroke="#4F46E5" stroke-width="1.8" class="svg-flow"/>' +
        pill(18, 49, 70, 32, "Prompt", "#FFFFFF", "#C7D2FE", "#4338CA", 9.5) +
        pill(122, 49, 76, 32, "Dify Flow", "#4F46E5", "#4F46E5", "#FFFFFF", 9.5) +
        pill(230, 49, 72, 32, "Agent API", "#ECFDF5", "#A7F3D0", "#047857", 9.5)
      ),
      n8n: svgWrap("#FFF1F2", "#FFF7ED",
        '<path d="M90 65 H122 M198 65 H230" stroke="#E11D48" stroke-width="1.8" class="svg-flow"/>' +
        pill(18, 49, 72, 32, "Webhook", "#FFFFFF", "#FECDD3", "#BE123C", 9.5) +
        pill(122, 49, 76, 32, "n8n Node", "#E11D48", "#E11D48", "#FFFFFF", 9.5) +
        pill(230, 49, 72, 32, "Action", "#FFFFFF", "#FED7AA", "#C2410C", 9.5)
      ),
      opencode: svgWrap("#F8FAFC", "#EEF2FF", winBox(24, 15, 272, 100, "opencode · terminal agent", "#4F46E5",
        '<rect x="36" y="45" width="248" height="17" rx="4" fill="#DCFCE7"/>' +
        '<text x="44" y="57" font-family="ui-monospace, monospace" font-size="9" fill="#15803D">+ refactor(agent): wire MCP tool</text>' +
        '<text x="44" y="80" font-family="ui-monospace, monospace" font-size="8.5" fill="#475569">Tests passing · 0 warnings</text>'
      )),
      "build-your-own-x": svgWrap("#EEF2FF", "#FFFBEB", winBox(24, 15, 272, 100, "build-your-own-x · from scratch", "#4F46E5",
        pill(38, 46, 72, 22, "Git", "#EEF2FF", "#C7D2FE", "#3730A3", 9) +
        pill(118, 46, 76, 22, "Database", "#FFFBEB", "#FDE68A", "#92400E", 9) +
        pill(202, 46, 80, 22, "Compiler", "#ECFDF5", "#A7F3D0", "#047857", 9) +
        '<text x="38" y="92" font-family="ui-monospace, monospace" font-size="8.5" fill="#64748B">Learn by building core systems</text>'
      ))
    };
    if (curated[id]) return curated[id];

    var th = DOMAIN_THEMES[cat] || DOMAIN_THEMES["dev-tools"];
    var title = (repo || id || "").slice(0, 28);
    var dispName = (name || id || "").slice(0, 22);
    return svgWrap(th[0], th[1], winBox(24, 15, 272, 100, title, th[2],
      '<text x="38" y="56" font-family="system-ui, sans-serif" font-size="11.5" font-weight="700" fill="#0F172A">' + escXml(dispName) + "</text>" +
      pill(38, 70, 118, 22, th[5], th[3], th[2], th[4], 8.5) +
      '<path d="M168 81 H268" stroke="' + th[2] + '" stroke-width="1.6" stroke-opacity="0.45" class="svg-flow"/>' +
      '<circle cx="272" cy="81" r="4" fill="' + th[2] + '"/>'
    ));
  }

  function renderSisterVisual(id) {
    if (id === "globalfacthub") {
      return svgWrap("#EEF2FF", "#ECFDF5", winBox(20, 14, 280, 102, "globalfacthub.com · GEO + SEO + AIO", "#4F46E5",
        pill(32, 46, 74, 22, "ChatGPT OK", "#ECFDF5", "#6EE7B7", "#047857", 8.5) +
        pill(114, 46, 76, 22, "Perplexity", "#EEF2FF", "#C7D2FE", "#4338CA", 8.5) +
        pill(198, 46, 88, 22, "AI Overview", "#F0F9FF", "#BAE6FD", "#0369A1", 8.5) +
        '<rect x="32" y="78" width="254" height="10" rx="5" fill="#E0E7FF"/>' +
        '<rect x="32" y="78" width="216" height="10" rx="5" fill="#4F46E5"/>' +
        '<text x="32" y="103" font-family="ui-monospace, monospace" font-size="8.5" fill="#4338CA">Auto-Fix Patch Ready · 8 AI Engines</text>'
      ));
    }
    return svgWrap("#FDF2F8", "#EEF2FF", winBox(20, 14, 280, 102, "synthplay.games · HTML5 & WebGL", "#E11D48",
      '<polygon points="62,48 62,92 100,70" fill="#E11D48" fill-opacity="0.88"/>' +
      pill(116, 46, 78, 22, "WebGL 60FPS", "#FFE4E6", "#FDA4AF", "#BE123C", 8.5) +
      pill(202, 46, 84, 22, "Zero Install", "#ECFDF5", "#A7F3D0", "#047857", 8.5) +
      '<path d="M116 84 H274" stroke="#E11D48" stroke-width="1.8" class="svg-flow"/>' +
      '<text x="116" y="102" font-family="ui-monospace, monospace" font-size="8.5" fill="#6D28D9">Instant Sandbox · 100% Free Publish</text>'
    ));
  }

  function renderOnlineVisual(id) {
    var map = {
      "json-format": svgWrap("#EEF2FF", "#F8FAFC", winBox(24, 14, 272, 102, "JSON Formatter · Live", "#4F46E5",
        '<text x="38" y="52" font-family="ui-monospace, monospace" font-size="9" fill="#4F46E5">{ "valid": <tspan fill="#059669" font-weight="700">true</tspan>,</text>' +
        '<text x="48" y="69" font-family="ui-monospace, monospace" font-size="9" fill="#0284C7">"indent": <tspan fill="#D97706">2</tspan>, "minify": <tspan fill="#7C3AED">"ready"</tspan> }</text>' +
        pill(38, 80, 74, 20, "Format", "#4F46E5", "#4F46E5", "#FFFFFF", 8.5) +
        pill(120, 80, 68, 20, "Minify", "#FFFFFF", "#CBD5E1", "#475569", 8.5)
      )),
      "base64": svgWrap("#F0F9FF", "#EEF2FF",
        '<path d="M126 65 H194" stroke="#0284C7" stroke-width="1.8" class="svg-flow"/>' +
        pill(22, 48, 104, 34, '"Hello AI"', "#FFFFFF", "#BAE6FD", "#0369A1", 10) +
        pill(194, 48, 104, 34, "SGVsbG8=", "#0284C7", "#0284C7", "#FFFFFF", 10)
      ),
      "timestamp": svgWrap("#FFFBEB", "#FFF7ED", winBox(24, 14, 272, 102, "Unix Timestamp Converter", "#D97706",
        pill(38, 46, 114, 24, "1796695200", "#FEF3C7", "#FCD34D", "#92400E", 9.5) +
        '<path d="M156 58 H172" stroke="#D97706" stroke-width="1.6" class="svg-flow"/>' +
        pill(176, 46, 106, 24, "2026-12-08", "#FFFFFF", "#FDE68A", "#B45309", 9.5) +
        '<text x="38" y="92" font-family="ui-monospace, monospace" font-size="8.5" fill="#B45309">UTC ISO-8601 <-> Local Time</text>'
      )),
      "image-compress": svgWrap("#ECFDF5", "#F0FDFA", winBox(24, 14, 272, 102, "Canvas Image Compressor", "#10B981",
        '<rect x="38" y="46" width="114" height="48" rx="8" fill="#E2E8F0"/>' +
        '<text x="95" y="73" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="#475569">2.4 MB</text>' +
        '<rect x="166" y="46" width="114" height="48" rx="8" fill="#D1FAE5" stroke="#34D399"/>' +
        '<text x="223" y="69" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#047857">380 KB</text>' +
        '<text x="223" y="83" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8" fill="#059669">-84% Local</text>'
      )),
      "regex": svgWrap("#F5F3FF", "#EEF2FF", winBox(24, 14, 272, 102, "Regex Tester · /[A-Z]\\w+/g", "#7C3AED",
        '<text x="38" y="56" font-family="ui-monospace, monospace" font-size="9" fill="#475569">Match: </text>' +
        pill(82, 43, 56, 20, "Claude", "#EDE9FE", "#C4B5FD", "#6D28D9", 8.5) +
        pill(144, 43, 66, 20, "DeepSeek", "#EDE9FE", "#C4B5FD", "#6D28D9", 8.5) +
        pill(216, 43, 56, 20, "Ollama", "#EDE9FE", "#C4B5FD", "#6D28D9", 8.5) +
        '<text x="38" y="88" font-family="ui-monospace, monospace" font-size="8.5" fill="#7C3AED">3 matches highlighted live</text>'
      )),
      "jwt": svgWrap("#FFF1F2", "#EEF2FF", winBox(24, 14, 272, 102, "JWT Local Decoder", "#E11D48",
        pill(36, 48, 72, 24, "HEADER", "#FFE4E6", "#FDA4AF", "#BE123C", 8.5) +
        pill(116, 48, 84, 24, "PAYLOAD", "#E0E7FF", "#A5B4FC", "#4338CA", 8.5) +
        pill(208, 48, 76, 24, "SIGN OK", "#ECFDF5", "#A7F3D0", "#047857", 8.5) +
        '<text x="38" y="92" font-family="ui-monospace, monospace" font-size="8.5" fill="#64748B">alg: HS256 · verified locally</text>'
      )),
      "diff": svgWrap("#F8FAFC", "#ECFDF5", winBox(24, 14, 272, 102, "Text Diff · Side-by-Side", "#059669",
        '<rect x="36" y="45" width="248" height="17" rx="4" fill="#FEE2E2"/>' +
        '<text x="44" y="57" font-family="ui-monospace, monospace" font-size="9" fill="#B91C1C">- old_config = "v1"</text>' +
        '<rect x="36" y="67" width="248" height="17" rx="4" fill="#DCFCE7"/>' +
        '<text x="44" y="79" font-family="ui-monospace, monospace" font-size="9" fill="#15803D">+ new_config = "v2-aurora"</text>'
      )),
      "cron": svgWrap("#EFF6FF", "#F5F3FF", winBox(24, 14, 272, 102, "Cron Schedule Parser", "#4F46E5",
        pill(38, 46, 110, 24, "23 2 * * *", "#EEF2FF", "#C7D2FE", "#3730A3", 9.5) +
        pill(156, 46, 124, 24, "Daily 02:23 UTC", "#ECFDF5", "#A7F3D0", "#047857", 9) +
        '<text x="38" y="92" font-family="ui-monospace, monospace" font-size="8.5" fill="#64748B">Next 5 runs computed locally</text>'
      ))
    };
    if (map[id]) return map[id];
    return svgWrap("#ECFDF5", "#F0F9FF", winBox(26, 14, 268, 102, "local://" + (id || "tool"), "#0EA5E9",
      pill(40, 48, 108, 24, (id || "utility").toUpperCase(), "#EEF2FF", "#C7D2FE", "#4338CA", 9) +
      pill(156, 48, 120, 24, "Zero Upload", "#ECFDF5", "#A7F3D0", "#047857", 9) +
      '<text x="40" y="94" font-family="ui-monospace, monospace" font-size="8.5" fill="#64748B">100% browser-local execution</text>'
    ));
  }

  function hydrateVisuals(root) {
    root = root || document;
    var nodes = root.querySelectorAll("[data-visual-kind]:not([data-visual-done])");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      el.setAttribute("data-visual-done", "1");
      var kind = el.getAttribute("data-visual-kind");
      var id = el.getAttribute("data-visual-id") || "";
      var svg = "";
      if (kind === "kpi") svg = renderKpiArt(id);
      else if (kind === "eco") svg = renderEcoVisual(id);
      else if (kind === "stack") svg = renderStackVisual(id, el.getAttribute("data-visual-tools") || "");
      else if (kind === "sister") svg = renderSisterVisual(id);
      else if (kind === "online") svg = renderOnlineVisual(id);
      else svg = renderToolVisual(id, el.getAttribute("data-visual-name") || "", el.getAttribute("data-visual-repo") || "", el.getAttribute("data-visual-cat") || "");
      el.innerHTML = svg + '<div class="card-visual-mist" aria-hidden="true"></div>';
    }
  }

  window.hydrateTopicVisuals = hydrateVisuals;

  function init() {
    hydrateVisuals(document);
    var mo = null;
    var timer = 0;
    if ("MutationObserver" in window) {
      mo = new MutationObserver(function () {
        if (timer) return;
        timer = setTimeout(function () {
          timer = 0;
          hydrateVisuals(document);
        }, 50);
      });
      var main = document.querySelector(".app-main, main") || document.body;
      mo.observe(main, { childList: true, subtree: true });
    }
    window.addEventListener("pagehide", function () {
      if (mo) mo.disconnect();
      if (timer) clearTimeout(timer);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
