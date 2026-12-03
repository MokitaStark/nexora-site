// Cloudflare Pages Edge Worker (_worker.js) for https://nexora.usereeve.si
// 负责边缘缓存代理 GitHub Releases 最新版本信息与多语言路由自动跳转。

const RELEASE_REPO = "MokitaStark/nexora-releases";
const FALLBACK_VERSION = "0.2.0";
const UA = "NexoraWebsite/1.0 (+https://nexora.usereeve.si)";

const PAGE_SLUGS = new Set(["/", "/protocols", "/docs", "/download"]);
const BOT_UA_RE = /(bot|crawl|spider|slurp|mediapartners|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|discordbot|applebot|bingpreview)/i;

function jsonResponse(payload, status = 200, cacheControl = "public, max-age=300, stale-while-revalidate=600") {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "Access-Control-Allow-Origin": "*"
    }
  });
}

function normalizeVersion(raw) {
  const m = String(raw || "").trim().match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
  return m ? m[1] : "";
}

async function handleLatestRelease() {
  const headers = { "User-Agent": UA };
  let version = "";
  let publishedAt = null;
  let hasRelease = false;

  // 1. 优先尝试 /releases/latest 重定向头（不消耗 GitHub API 配额）
  try {
    const resp = await fetch(`https://github.com/${RELEASE_REPO}/releases/latest`, {
      method: "HEAD",
      redirect: "manual",
      headers
    });
    const loc = resp.headers.get("location") || "";
    if (loc && !loc.endsWith("/releases")) {
      version = normalizeVersion(loc);
      if (version) hasRelease = true;
    }
  } catch {
    // 继续回退
  }

  // 2. 回退到 GitHub Releases API
  if (!version) {
    try {
      const resp = await fetch(`https://api.github.com/repos/${RELEASE_REPO}/releases/latest`, {
        headers: { ...headers, Accept: "application/vnd.github+json" },
        cf: { cacheTtl: 300, cacheEverything: true }
      });
      if (resp.ok) {
        const data = await resp.json();
        version = normalizeVersion(data.tag_name || data.name);
        publishedAt = data.published_at || null;
        if (version) hasRelease = true;
      }
    } catch {
      // 使用兜底版本
    }
  }

  return jsonResponse({
    version: version || FALLBACK_VERSION,
    hasRelease,
    publishedAt,
    repo: RELEASE_REPO,
    releasesUrl: `https://github.com/${RELEASE_REPO}/releases`
  });
}

function readCookie(cookieHeader, name) {
  if (!cookieHeader) return "";
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx < 0) continue;
    const k = pair.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return pair.slice(idx + 1).trim();
      }
    }
  }
  return "";
}

function prefersChinese(acceptLang) {
  if (!acceptLang) return false;
  const items = acceptLang
    .split(",")
    .map((part) => {
      const [tagPart, qPart] = part.trim().split(";");
      const tag = (tagPart || "").trim().toLowerCase();
      let q = 1;
      if (qPart && qPart.trim().startsWith("q=")) {
        const parsed = parseFloat(qPart.trim().slice(2));
        if (!Number.isNaN(parsed)) q = parsed;
      }
      return { tag, q };
    })
    .filter((item) => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const item of items) {
    if (item.tag === "zh" || item.tag.startsWith("zh-")) return true;
    if (item.tag === "en" || item.tag.startsWith("en-")) return false;
  }
  return false;
}

function withHtmlLocaleHeaders(resp, locale, varyLocale = false) {
  const ct = resp.headers.get("content-type") || "";
  if (!ct.includes("text/html")) return resp;
  const headers = new Headers(resp.headers);
  headers.set("Content-Language", locale === "zh" ? "zh-Hans" : "en");
  if (varyLocale) headers.set("Vary", "Accept-Language, Cookie");
  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers
  });
}

function normalizedRouteSlug(pathname) {
  let p = pathname || "/";
  if (p !== "/" && p.endsWith("/")) p = p.slice(0, -1);
  if (p === "/index.html") return "/";
  if (p.endsWith(".html")) p = p.slice(0, -5);
  return p || "/";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/latest-release") {
      return handleLatestRelease();
    }

    if (request.method === "GET" || request.method === "HEAD") {
      const rawPath = url.pathname || "/";
      if (rawPath === "/zh" || rawPath.startsWith("/zh/")) {
        const resp = await env.ASSETS.fetch(request);
        return withHtmlLocaleHeaders(resp, "zh", false);
      }

      const slug = normalizedRouteSlug(rawPath);
      if (PAGE_SLUGS.has(slug)) {
        const ua = request.headers.get("user-agent") || "";
        if (!BOT_UA_RE.test(ua)) {
          const langCookie = readCookie(request.headers.get("cookie") || "", "nexora_lang");
          const shouldGoZh =
            langCookie === "zh" || (!langCookie && prefersChinese(request.headers.get("accept-language") || ""));
          if (shouldGoZh) {
            const zhTarget = slug === "/" ? "/zh/" : `/zh${slug}`;
            return new Response(null, {
              status: 302,
              headers: {
                Location: `${zhTarget}${url.search}`,
                Vary: "Accept-Language, Cookie",
                "Cache-Control": "private, no-store"
              }
            });
          }
        }
        const resp = await env.ASSETS.fetch(request);
        return withHtmlLocaleHeaders(resp, "en", true);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
