#!/usr/bin/env node
// 双语静态站点编译器：从 templates/*.html + i18n-data.js 编译生成英文根路径与 /zh/ 中文路径 HTML、sitemap.xml 与 robots.txt。

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const TEMPLATES_DIR = path.join(ROOT, "templates");

const SITE_ORIGIN = "https://nexora.usereeve.si";
const ASSET_VER = "20261202-2";
const DEFAULT_VER = "0.1.0";

const LOCALES = [
  {
    code: "en",
    htmlLang: "en",
    hreflang: "en",
    ogLocale: "en_US",
    prefix: "",
    outDir: ROOT,
    toggleLabel: "中文",
    toggleTitle: "切换到简体中文"
  },
  {
    code: "zh",
    htmlLang: "zh-Hans",
    hreflang: "zh-Hans",
    ogLocale: "zh_CN",
    prefix: "/zh",
    outDir: path.join(ROOT, "zh"),
    toggleLabel: "EN",
    toggleTitle: "Switch to English"
  }
];

const PAGES = [
  { file: "index.html", slug: "/", pageId: "home", priority: "1.0" },
  { file: "protocols.html", slug: "/protocols", pageId: "protocols", priority: "0.9" },
  { file: "docs.html", slug: "/docs", pageId: "docs", priority: "0.8" },
  { file: "download.html", slug: "/download", pageId: "download", priority: "0.9" }
];

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function loadI18N() {
  const code = fs.readFileSync(path.join(ROOT, "i18n-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: "i18n-data.js" });
  return sandbox.window.NEXORA_I18N;
}

const I18N = loadI18N();

function interpolate(str) {
  return String(str || "").replace(/\{ver\}/g, DEFAULT_VER);
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

function findMatchingCloseTag(html, tagName, openEndIdx) {
  const lowerTag = tagName.toLowerCase();
  if (VOID_TAGS.has(lowerTag)) return { closeStart: openEndIdx, closeEnd: openEndIdx };
  let depth = 1;
  let pos = openEndIdx;
  const tagRe = new RegExp(`<(/?)(${lowerTag})(?=[\\s/>])[^>]*>`, "gi");
  tagRe.lastIndex = openEndIdx;
  while (depth > 0) {
    const m = tagRe.exec(html);
    if (!m) break;
    const isClose = m[1] === "/";
    const selfClose = !isClose && m[0].endsWith("/>");
    if (isClose) {
      depth -= 1;
      if (depth === 0) return { closeStart: m.index, closeEnd: tagRe.lastIndex };
    } else if (!selfClose) {
      depth += 1;
    }
    pos = tagRe.lastIndex;
  }
  return { closeStart: pos, closeEnd: pos };
}

function replaceDataI18N(html, lang, isHtml) {
  const attrName = isHtml ? "data-i18n-html" : "data-i18n";
  const openRe = new RegExp(`<([a-zA-Z][a-zA-Z0-9-]*)([^>]*\\b${attrName}="([^"]+)"[^>]*)>`, "g");
  let out = "";
  let cursor = 0;
  while (true) {
    openRe.lastIndex = cursor;
    const m = openRe.exec(html);
    if (!m) {
      out += html.slice(cursor);
      break;
    }
    const openEnd = m.index + m[0].length;
    const tag = m[1];
    const key = m[3];
    const val = interpolate((I18N[lang] && I18N[lang][key]) || (I18N.en && I18N.en[key]) || "");
    const { closeStart, closeEnd } = findMatchingCloseTag(html, tag, openEnd);
    out += html.slice(cursor, openEnd);
    out += isHtml ? val : escapeHtml(val);
    out += html.slice(closeStart, closeEnd);
    cursor = closeEnd;
  }
  return out;
}

function pageUrl(locale, slug) {
  return slug === "/" ? `${SITE_ORIGIN}${locale.prefix}/` : `${SITE_ORIGIN}${locale.prefix}${slug}`;
}

function localizedHref(locale, targetFile) {
  const page = PAGES.find((p) => p.file === targetFile);
  if (!page) return `./${targetFile}`;
  if (page.slug === "/") return locale.prefix ? `${locale.prefix}/` : "/";
  return `${locale.prefix}${page.slug}`;
}

fs.mkdirSync(path.join(ROOT, "zh"), { recursive: true });

for (const page of PAGES) {
  const tpl = fs.readFileSync(path.join(TEMPLATES_DIR, page.file), "utf8");
  for (const locale of LOCALES) {
    let html = tpl;
    html = html.replace(/<html\b[^>]*>/i, `<html lang="${locale.htmlLang}" data-theme="dark" data-locale="${locale.code}">`);
    const title = interpolate((I18N.titles[locale.code] && I18N.titles[locale.code][page.pageId]) || "");
    const desc = interpolate((I18N.descriptions[locale.code] && I18N.descriptions[locale.code][page.pageId]) || "");
    const canonical = pageUrl(locale, page.slug);
    const enUrl = pageUrl(LOCALES[0], page.slug);
    const zhUrl = pageUrl(LOCALES[1], page.slug);

    const seoTags = [
      `<title>${escapeHtml(title)}</title>`,
      `<meta name="description" content="${escapeAttr(desc)}" />`,
      `<link rel="canonical" href="${canonical}" />`,
      `<link rel="alternate" hreflang="en" href="${enUrl}" />`,
      `<link rel="alternate" hreflang="zh-Hans" href="${zhUrl}" />`,
      `<link rel="alternate" hreflang="x-default" href="${enUrl}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Nexora" />`,
      `<meta property="og:url" content="${canonical}" />`,
      `<meta property="og:title" content="${escapeAttr(title)}" />`,
      `<meta property="og:description" content="${escapeAttr(desc)}" />`,
      `<meta property="og:locale" content="${locale.ogLocale}" />`
    ].join("\n  ");

    html = html
      .replace(/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/i, seoTags)
      .replace(/\{ver\}/g, DEFAULT_VER);

    html = replaceDataI18N(html, locale.code, true);
    html = replaceDataI18N(html, locale.code, false);

    html = html.replace(
      /(<button\b[^>]*\bid="langToggle"[^>]*>)[\s\S]*?(<\/button>)/,
      (_, openTag, closeTag) => {
        const updatedOpen = openTag.replace(/aria-label="[^"]*"/, `aria-label="${escapeAttr(locale.toggleTitle)}"`);
        return `${updatedOpen}${escapeHtml(locale.toggleLabel)}${closeTag}`;
      }
    );

    html = html
      .replace(/\.\/assets\//g, "/assets/")
      .replace(/\.\/styles\.css(?:\?v=[^"']*)?/g, `/styles.css?v=${ASSET_VER}`)
      .replace(/\.\/i18n-data\.js(?:\?v=[^"']*)?/g, `/i18n-data.js?v=${ASSET_VER}`)
      .replace(/\.\/app\.js(?:\?v=[^"']*)?/g, `/app.js?v=${ASSET_VER}`)
      .replace(/href="\.\/(index|protocols|docs|download)\.html"/g, (_, stem) => `href="${localizedHref(locale, `${stem}.html`)}"`);

    // 审计：全站禁止长破折号，英文版禁止残留中文（除语言切换按钮本身的“中文”）
    if (html.includes("\u2014")) {
      console.error(`FAIL: found em-dash in ${locale.code}/${page.file}`);
      process.exit(1);
    }
    if (locale.code === "en") {
      const stripped = html.replace(/<button\b[^>]*\bid="langToggle"[^>]*>[\s\S]*?<\/button>/g, "");
      const cjkMatch = stripped.match(/\p{Unified_Ideograph}+/gu);
      if (cjkMatch) {
        console.error(`FAIL: found CJK text in English page ${page.file}: ${cjkMatch.slice(0, 5).join(", ")}`);
        process.exit(1);
      }
    }

    const outPath = path.join(locale.outDir, page.file);
    fs.writeFileSync(outPath, html, "utf8");
    console.log(`Built ${path.relative(ROOT, outPath)}`);
  }
}

const today = new Date().toISOString().slice(0, 10);
const urlEntries = [];
for (const page of PAGES) {
  const enUrl = pageUrl(LOCALES[0], page.slug);
  const zhUrl = pageUrl(LOCALES[1], page.slug);
  for (const loc of [enUrl, zhUrl]) {
    urlEntries.push(`  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <priority>${page.priority}</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />
    <xhtml:link rel="alternate" hreflang="zh-Hans" href="${zhUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />
  </url>`);
  }
}

fs.writeFileSync(
  path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urlEntries.join("\n")}\n</urlset>\n`,
  "utf8"
);

fs.writeFileSync(
  path.join(ROOT, "robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
  "utf8"
);
console.log("Generated sitemap.xml and robots.txt");
