#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const [targetUrl, outputDir = "site-mirror"] = process.argv.slice(2);

if (!targetUrl) {
  console.error("Usage: build_static_mirror.mjs <url> [output-dir]");
  process.exit(1);
}

const rootUrl = new URL(targetUrl);
const fetched = new Map();

const ATTR_RE = /\b(?:src|href|poster|data-src|data-href)=["']([^"']+)["']/gi;
const SRCSET_RE = /\b(?:srcset|data-srcset)=["']([^"']+)["']/gi;
const CSS_URL_RE = /url\(\s*(['"]?)(?!data:|blob:|#)([^'")]+)\1\s*\)/gi;
const IMPORT_RE = /@import\s+(?:url\()?["']([^"']+)["']\)?/gi;

function shouldSkip(raw) {
  return !raw || raw.startsWith("#") || raw.startsWith("mailto:") || raw.startsWith("tel:") || raw.startsWith("javascript:") || raw.startsWith("data:") || raw.startsWith("blob:");
}

function isSameOrigin(url) {
  return url.origin === rootUrl.origin;
}

function localPathFor(url) {
  const decoded = decodeURIComponent(url.pathname);
  let pathname = decoded.endsWith("/") ? `${decoded}index.html` : decoded;
  if (!path.extname(pathname)) pathname = `${pathname}/index.html`;
  const querySuffix = url.search ? `__q_${Buffer.from(url.search).toString("base64url").slice(0, 24)}` : "";
  const ext = path.extname(pathname);
  const withoutExt = pathname.slice(0, -ext.length);
  return path.normalize(path.join(outputDir, `${withoutExt}${querySuffix}${ext}`));
}

function localRefFor(url, fromFile) {
  const local = localPathFor(url);
  let rel = path.relative(path.dirname(fromFile), local).split(path.sep).join("/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel;
}

async function fetchText(url) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return { text: await response.text(), contentType: response.headers.get("content-type") || "" };
}

async function fetchBuffer(url) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    contentType: response.headers.get("content-type") || "",
  };
}

function resolveUrl(raw, base) {
  if (shouldSkip(raw)) return null;
  try {
    return new URL(raw, base);
  } catch {
    return null;
  }
}

function collectHtmlUrls(html, baseUrl) {
  const urls = new Set();
  for (const match of html.matchAll(ATTR_RE)) {
    const url = resolveUrl(match[1], baseUrl);
    if (url && isSameOrigin(url)) urls.add(url.href);
  }
  for (const match of html.matchAll(SRCSET_RE)) {
    for (const candidate of match[1].split(",")) {
      const raw = candidate.trim().split(/\s+/)[0];
      const url = resolveUrl(raw, baseUrl);
      if (url && isSameOrigin(url)) urls.add(url.href);
    }
  }
  return [...urls].map((href) => new URL(href));
}

function collectCssUrls(css, baseUrl) {
  const urls = new Set();
  for (const match of css.matchAll(CSS_URL_RE)) {
    const url = resolveUrl(match[2], baseUrl);
    if (url && isSameOrigin(url)) urls.add(url.href);
  }
  for (const match of css.matchAll(IMPORT_RE)) {
    const url = resolveUrl(match[1], baseUrl);
    if (url && isSameOrigin(url)) urls.add(url.href);
  }
  return [...urls].map((href) => new URL(href));
}

function rewriteHtml(html, baseUrl, htmlFile) {
  let out = html.replace(ATTR_RE, (full, raw) => {
    const url = resolveUrl(raw, baseUrl);
    if (!url || !isSameOrigin(url)) return full;
    return full.replace(raw, localRefFor(url, htmlFile));
  });
  out = out.replace(SRCSET_RE, (full, raw) => {
    const rewritten = raw.split(",").map((candidate) => {
      const parts = candidate.trim().split(/\s+/);
      const url = resolveUrl(parts[0], baseUrl);
      if (!url || !isSameOrigin(url)) return candidate.trim();
      parts[0] = localRefFor(url, htmlFile);
      return parts.join(" ");
    }).join(", ");
    return full.replace(raw, rewritten);
  });
  return out;
}

function rewriteCss(css, baseUrl, cssFile) {
  return css
    .replace(CSS_URL_RE, (full, quote, raw) => {
      const url = resolveUrl(raw, baseUrl);
      if (!url || !isSameOrigin(url)) return full;
      return `url("${localRefFor(url, cssFile)}")`;
    })
    .replace(IMPORT_RE, (full, raw) => {
      const url = resolveUrl(raw, baseUrl);
      if (!url || !isSameOrigin(url)) return full;
      return full.replace(raw, localRefFor(url, cssFile));
    });
}

async function writeFile(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

async function mirrorAsset(url, referrer = rootUrl.href) {
  if (fetched.has(url.href)) return;
  fetched.set(url.href, true);

  const file = localPathFor(url);
  try {
    const { buffer, contentType } = await fetchBuffer(url.href);
    const isCss = contentType.includes("text/css") || file.endsWith(".css");
    const isHtml = contentType.includes("text/html") || file.endsWith(".html");

    if (isCss) {
      const css = buffer.toString("utf8");
      const childUrls = collectCssUrls(css, url.href);
      await writeFile(file, rewriteCss(css, url.href, file));
      await Promise.all(childUrls.map((child) => mirrorAsset(child, url.href)));
    } else if (isHtml) {
      const html = buffer.toString("utf8");
      const childUrls = collectHtmlUrls(html, url.href);
      await writeFile(file, rewriteHtml(html, url.href, file));
      await Promise.all(childUrls.map((child) => mirrorAsset(child, url.href)));
    } else {
      await writeFile(file, buffer);
    }
  } catch (error) {
    console.warn(`Failed ${url.href} from ${referrer}: ${error.message}`);
  }
}

async function main() {
  await fs.mkdir(outputDir, { recursive: true });
  const rootFile = path.join(outputDir, "index.html");
  const { text: html } = await fetchText(rootUrl.href);
  const urls = collectHtmlUrls(html, rootUrl.href);
  await writeFile(rootFile, rewriteHtml(html, rootUrl.href, rootFile));
  await Promise.all(urls.map((url) => mirrorAsset(url)));
  await fs.writeFile(path.join(outputDir, "mirror-manifest.json"), JSON.stringify({
    source: rootUrl.href,
    generatedAt: new Date().toISOString(),
    fetched: [...fetched.keys()].sort(),
  }, null, 2));
  console.log(`Mirror written to ${path.resolve(outputDir)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

