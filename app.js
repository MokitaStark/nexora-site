// Nexora Official Website Interactive Runtime (https://nexora.usereeve.si)
(() => {
  const htmlEl = document.documentElement;
  const themeToggle = document.getElementById("themeToggle");
  const langToggle = document.getElementById("langToggle");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  const navbar = document.querySelector(".navbar");
  const scrollBar = document.querySelector(".scroll-progress");

  const THEME_KEY = "nexora-theme";

  function applyTheme(next) {
    htmlEl.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  }

  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") applyTheme(saved);
  } catch { /* ignore */ }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const cur = htmlEl.getAttribute("data-theme") === "light" ? "light" : "dark";
      applyTheme(cur === "light" ? "dark" : "light");
    });
  }

  function currentLocale() {
    const attr = htmlEl.getAttribute("data-locale");
    if (attr === "zh" || attr === "en") return attr;
    return /^\/zh(\/|$)/.test(window.location.pathname) ? "zh" : "en";
  }

  function buildLocalizedPath(targetLang) {
    let p = window.location.pathname || "/";
    p = p.replace(/^\/zh(?=\/|$)/, "") || "/";
    if (p === "/index.html") p = "/";
    else if (p.endsWith(".html")) p = p.slice(0, -5);
    if (!p.startsWith("/")) p = `/${p}`;
    const suffix = `${window.location.search || ""}${window.location.hash || ""}`;
    if (targetLang === "zh") return p === "/" ? `/zh/${suffix}` : `/zh${p}${suffix}`;
    return `${p}${suffix}`;
  }

  if (langToggle) {
    langToggle.addEventListener("click", () => {
      const target = currentLocale() === "zh" ? "en" : "zh";
      try {
        document.cookie = `nexora_lang=${encodeURIComponent(target)}; path=/; max-age=31536000; SameSite=Lax`;
      } catch { /* ignore */ }
      window.location.assign(buildLocalizedPath(target));
    });
  }

  if (mobileMenuBtn && navLinks) {
    mobileMenuBtn.addEventListener("click", () => {
      navLinks.classList.toggle("open");
    });
    document.addEventListener("click", (ev) => {
      if (!navLinks.contains(ev.target) && !mobileMenuBtn.contains(ev.target)) {
        navLinks.classList.remove("open");
      }
    });
  }

  function updateScroll() {
    const top = window.scrollY || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (scrollBar) scrollBar.style.transform = `scaleX(${Math.min(1, Math.max(0, top / maxScroll))})`;
    if (navbar) navbar.classList.toggle("scrolled", top > 20);
  }
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  function showToast(msg) {
    let el = document.getElementById("nexoraToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "nexoraToast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  // Bento Spotlight Tracking
  document.querySelectorAll(".bento-cell").forEach((cell) => {
    cell.addEventListener("mousemove", (ev) => {
      const rect = cell.getBoundingClientRect();
      cell.style.setProperty("--mx", `${ev.clientX - rect.left}px`);
      cell.style.setProperty("--my", `${ev.clientY - rect.top}px`);
    });
  });

  // Hero Workbench Mode & Tab Switching
  const wbModeButtons = document.querySelectorAll("[data-wb-target]");
  const wbPanes = document.querySelectorAll("[data-wb-pane]");
  function activateWorkbenchPane(id) {
    wbModeButtons.forEach((btn) => btn.classList.toggle("active", btn.getAttribute("data-wb-target") === id));
    wbPanes.forEach((pane) => pane.classList.toggle("active", pane.getAttribute("data-wb-pane") === id));
  }
  wbModeButtons.forEach((btn) => {
    btn.addEventListener("click", () => activateWorkbenchPane(btn.getAttribute("data-wb-target")));
  });

  // Live Signal Topology Route Selector & Workbench Sync
  const topoChips = document.querySelectorAll("[data-topo-route]");
  const topoBranches = document.querySelectorAll("[data-topo-branch]");
  const topoPackets = document.querySelectorAll("[data-topo-packet]");
  const topoNodes = document.querySelectorAll("[data-topo-node]");
  const topoReadout = document.getElementById("topoReadout");

  const topoReadoutMap = {
    en: {
      all: "ACTIVE PATH: All 4 signal routes online · Explicit rules & .mrs always evaluated first",
      reality: "ACTIVE PATH: Cursor -> RULE-SET ai_proxy_mrs (0.02ms) -> VLESS REALITY Vision (42ms)",
      anytls: "ACTIVE PATH: utun L3 -> PROCESS-NAME dev (0.03ms) -> AnyTLS UoT v2 Pool (36ms)",
      ss22: "ACTIVE PATH: Mixed :2333 -> GEOIP/MATCH Fallback -> SS 2022 BLAKE3 EIH (58ms)",
      direct: "ACTIVE PATH: curl 192.168.0.0/16 -> inline LAN CIDR (no-resolve) -> DIRECT Native (1ms)"
    },
    zh: {
      all: "活跃路径: 4 条出站通道在线 · 自定义规则与 .mrs 规则集始终最先匹配",
      reality: "活跃路径: Cursor -> RULE-SET ai_proxy_mrs (0.02ms) -> VLESS REALITY Vision (42ms)",
      anytls: "活跃路径: utun L3 -> 进程规则匹配 (0.03ms) -> AnyTLS UoT v2 多路复用 (36ms)",
      ss22: "活跃路径: Mixed :2333 -> 默认分流兜底 -> SS 2022 BLAKE3 EIH (58ms)",
      direct: "活跃路径: curl 内网/直连 -> inline CIDR (no-resolve) -> 原生直连放行 (1ms)"
    }
  };

  function setTopoRoute(route) {
    if (!topoChips.length) return;
    const isAll = !route || route === "all";
    topoChips.forEach((chip) => {
      chip.classList.toggle("active", chip.getAttribute("data-topo-route") === (isAll ? "all" : route));
    });
    topoBranches.forEach((pathEl) => {
      const match = isAll || pathEl.getAttribute("data-topo-branch") === route;
      pathEl.classList.toggle("is-active", match);
      pathEl.classList.toggle("is-dim", !match);
    });
    topoPackets.forEach((pktEl) => {
      const match = isAll || pktEl.getAttribute("data-topo-packet") === route;
      pktEl.classList.toggle("is-dim", !match);
    });
    topoNodes.forEach((nodeEl) => {
      const match = isAll || nodeEl.getAttribute("data-topo-node") === route;
      nodeEl.classList.toggle("is-dim", !match);
    });
    if (topoReadout) {
      const loc = currentLocale();
      topoReadout.textContent = (topoReadoutMap[loc] || topoReadoutMap.en)[isAll ? "all" : route];
    }
  }

  topoChips.forEach((chip) => {
    chip.addEventListener("click", () => setTopoRoute(chip.getAttribute("data-topo-route")));
  });
  topoNodes.forEach((nodeEl) => {
    nodeEl.addEventListener("click", () => setTopoRoute(nodeEl.getAttribute("data-topo-node")));
  });

  // Five-Mode Segmented Control in Workbench Preview
  const segBtns = document.querySelectorAll("[data-routing-mode]");
  const statusModeText = document.getElementById("wbStatusMode");
  const modeToTopo = {
    split: "all",
    proxy: "ss22",
    global: "reality",
    tun: "anytls",
    direct: "direct"
  };
  const modeHints = {
    en: {
      split: "Split · Rules First",
      proxy: "Proxy · All via Auto Select",
      global: "Global · HK-Edge-01",
      tun: "TUN · L3 Transparent NIC",
      direct: "Direct · Native Bypass"
    },
    zh: {
      split: "分流模式 · 规则始终优先",
      proxy: "代理模式 · 默认走策略组",
      global: "全局代理 · HK-Edge-01",
      tun: "TUN 虚拟网卡 · L3 透明接管",
      direct: "直连模式 · 原生直连放行"
    }
  };
  segBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-routing-mode");
      segBtns.forEach((b) => b.classList.toggle("active", b === btn));
      const loc = currentLocale();
      if (statusModeText) statusModeText.textContent = (modeHints[loc] || modeHints.en)[mode] || mode;
      if (modeToTopo[mode]) setTopoRoute(modeToTopo[mode]);
      showToast(loc === "zh" ? `已切换核心调度模式：${btn.textContent.trim()}` : `Switched core mode: ${btn.textContent.trim()}`);
    });
  });

  // Interactive Node Card Selection & Delay Probe Simulation
  const nodeCards = document.querySelectorAll(".wb-node-card");
  nodeCards.forEach((card) => {
    card.addEventListener("click", () => {
      nodeCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      const name = card.getAttribute("data-node-name") || "Node";
      const loc = currentLocale();
      showToast(loc === "zh" ? `已切换出口节点至 ${name}` : `Selected outbound node: ${name}`);
    });
  });

  const pingBtn = document.getElementById("wbBatchPingBtn");
  if (pingBtn) {
    pingBtn.addEventListener("click", () => {
      const delays = document.querySelectorAll(".wb-node-card .delay-text");
      delays.forEach((el) => {
        const ms = 28 + Math.floor(Math.random() * 140);
        el.textContent = `${ms}ms`;
        el.classList.toggle("is-mid", ms > 110);
      });
      const loc = currentLocale();
      showToast(loc === "zh" ? "已完成全组并行真实测速并刷新延迟" : "Batch delay probe completed across group");
    });
  }

  // Interactive Log One-Click Add Rule Simulation
  document.querySelectorAll("[data-add-rule]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ruleText = btn.getAttribute("data-add-rule");
      const loc = currentLocale();
      showToast(loc === "zh" ? `已置顶并去重添加规则：${ruleText}` : `Prepended deduplicated rule: ${ruleText}`);
    });
  });

  const refreshMrsBtn = document.getElementById("wbRefreshMrsBtn");
  if (refreshMrsBtn) {
    refreshMrsBtn.addEventListener("click", () => {
      const loc = currentLocale();
      showToast(
        loc === "zh"
          ? "已同步全部 .mrs 二进制规则集，当前共加载 44,194 条目"
          : "Synced all native .mrs binary rule-sets (44,194 entries loaded)"
      );
    });
  }

  const copyCurlBtn = document.getElementById("wbCopyCurlBtn");
  if (copyCurlBtn) {
    copyCurlBtn.addEventListener("click", async () => {
      const cmd = "curl -x http://127.0.0.1:2333 -H 'Accept: application/json' https://api.openai.com/v1/models";
      try { await navigator.clipboard.writeText(cmd); } catch { /* ignore */ }
      const loc = currentLocale();
      showToast(loc === "zh" ? "已复制 cURL 调试命令到剪贴板" : "Copied cURL command to clipboard");
    });
  }

  // Interactive Sparkline Breathing Subtle Animation
  const downBars = document.querySelectorAll("#wbDownSpark .wb-spark-bar");
  const upBars = document.querySelectorAll("#wbUpSpark .wb-spark-bar");
  if (downBars.length && upBars.length) {
    setInterval(() => {
      downBars.forEach((b) => { b.style.height = `${18 + Math.floor(Math.random() * 32)}px`; });
      upBars.forEach((b) => { b.style.height = `${10 + Math.floor(Math.random() * 24)}px`; });
    }, 1800);
  }

  // Rule Simulator Logic (Home & Protocols)
  const simInput = document.getElementById("simInput");
  const simRunBtn = document.getElementById("simRunBtn");
  const simOutTarget = document.getElementById("simOutTarget");
  const simOutRule = document.getElementById("simOutRule");
  const simOutSource = document.getElementById("simOutSource");
  const simOutAction = document.getElementById("simOutAction");

  function evaluateRuleSim(raw) {
    const loc = currentLocale();
    const input = (raw || "").trim() || "api.openai.com";
    let proc = "";
    let target = input;
    if (input.includes(":") && !input.startsWith("[") && !/^(\d{1,3}\.){3}\d{1,3}:\d+$/.test(input)) {
      const idx = input.indexOf(":");
      proc = input.slice(0, idx).trim();
      target = input.slice(idx + 1).trim() || "api.anthropic.com";
    }
    const cleanHost = target.replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].toLowerCase();

    if (proc && /^(curl|claude|codex|cursor)$/i.test(proc)) {
      return {
        target: `${proc} -> ${cleanHost}`,
        rule: `PROCESS-NAME,${proc}`,
        source: loc === "zh" ? "内置进程规则表 (0.04 ms)" : "Process Rule Matcher (0.04 ms)",
        action: loc === "zh" ? "Proxy -> AI-Relay (AnyTLS)" : "Proxy -> AI-Relay (AnyTLS)"
      };
    }
    if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fe80)/i.test(cleanHost) || cleanHost.endsWith(".local")) {
      return {
        target: cleanHost,
        rule: `IP-CIDR,${cleanHost.includes(".") ? "192.168.0.0/16" : "::1/128"},no-resolve`,
        source: loc === "zh" ? "Clash inline LAN 规则 (no-resolve)" : "Clash inline LAN CIDR (no-resolve)",
        action: "DIRECT"
      };
    }
    if (/(doubleclick|googlesyndication|adservice|analytics)\./i.test(cleanHost)) {
      return {
        target: cleanHost,
        rule: "RULE-SET,ads_mrs (DOMAIN-SUFFIX)",
        source: loc === "zh" ? "Mihomo 原生 .mrs LOUDS Trie (0.02 ms)" : "Native .mrs LOUDS Trie (0.02 ms)",
        action: "REJECT"
      };
    }
    if (/(openai|chatgpt|anthropic|claude|github|githubusercontent|google|gstatic)\./i.test(cleanHost)) {
      return {
        target: cleanHost,
        rule: `RULE-SET,ai_proxy_mrs (+.${cleanHost.split(".").slice(-2).join(".")})`,
        source: loc === "zh" ? "Mihomo 原生 .mrs 二进制规则集 (0.03 ms)" : "Native .mrs Binary DomainSet (0.03 ms)",
        action: loc === "zh" ? "Proxy -> JP-Reality-01 (VLESS)" : "Proxy -> JP-Reality-01 (VLESS)"
      };
    }
    if (/\.(cn|baidu\.com|qq\.com|taobao\.com|bilibili\.com)$/i.test(cleanHost)) {
      return {
        target: cleanHost,
        rule: "GEOIP,CN / .mrs direct_cn",
        source: loc === "zh" ? "本地 GeoIP + .mrs 直连集合 (0.03 ms)" : "Local GeoIP + .mrs Direct Set (0.03 ms)",
        action: "DIRECT"
      };
    }
    return {
      target: cleanHost,
      rule: "MATCH (Final Fallback)",
      source: loc === "zh" ? "默认兜底策略 (分流模式)" : "Mode Fallback (Split)",
      action: loc === "zh" ? "Auto Select (SS 2022)" : "Auto Select (SS 2022)"
    };
  }

  function runRuleSim(value) {
    if (!simOutTarget) return;
    const res = evaluateRuleSim(value);
    simOutTarget.textContent = res.target;
    simOutRule.textContent = res.rule;
    simOutSource.textContent = res.source;
    simOutAction.textContent = res.action;
  }

  if (simInput) {
    simInput.addEventListener("input", () => runRuleSim(simInput.value));
    simInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") runRuleSim(simInput.value); });
    runRuleSim(simInput.value);
  }
  if (simRunBtn && simInput) {
    simRunBtn.addEventListener("click", () => runRuleSim(simInput.value));
  }
  document.querySelectorAll("[data-sim-preset]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = chip.getAttribute("data-sim-preset");
      if (simInput) simInput.value = val;
      runRuleSim(val);
    });
  });

  // FAQ Accordion
  document.querySelectorAll(".faq-q").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      if (item) item.classList.toggle("open");
    });
  });

  // Download Page OS Detection & Live Release Check
  if (document.body.getAttribute("data-page") === "download") {
    const ua = navigator.userAgent || "";
    const plat = (navigator.platform || "").toLowerCase();
    let targetId = "";
    if (/mac|darwin/i.test(plat) || /Mac OS X/i.test(ua)) {
      targetId = /intel|x86_64/i.test(ua) ? "dl-mac-x64" : "dl-mac-arm64";
    } else if (/win/i.test(plat) || /Windows/i.test(ua)) {
      targetId = /arm64|aarch64/i.test(ua) ? "dl-win-arm64" : "dl-win-x64";
    }
    if (targetId) {
      const card = document.getElementById(targetId);
      if (card) {
        card.classList.add("is-detected");
        const badge = card.querySelector(".dl-detected-badge");
        if (badge) badge.hidden = false;
      }
    }

    const copyVerifyBtn = document.getElementById("dlCopyVerifyBtn");
    const verifyCmdEl = document.getElementById("dlVerifyCmd");
    if (copyVerifyBtn && verifyCmdEl) {
      copyVerifyBtn.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(verifyCmdEl.textContent.trim()); } catch { /* ignore */ }
        const loc = currentLocale();
        showToast(loc === "zh" ? "已复制 SHA-256 校验命令" : "Copied SHA-256 verify command");
      });
    }

    fetch("/api/latest-release")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !data.version) return;
        document.querySelectorAll(".live-version-num").forEach((el) => {
          el.textContent = data.version;
        });
      })
      .catch(() => { /* ignore in local static preview */ });
  }
})();
