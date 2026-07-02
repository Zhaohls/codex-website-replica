#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const [targetUrl, outputDir = "site-capture"] = process.argv.slice(2);

if (!targetUrl) {
  console.error("Usage: collect_site_evidence.mjs <url> [output-dir]");
  process.exit(1);
}

async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    console.error("Playwright is required. Install it in the workspace or use the existing playwright skill/runtime.");
    process.exit(1);
  }
}

function safeName(value) {
  return value.replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase() || "page";
}

async function main() {
  const { chromium } = await loadPlaywright();
  await fs.mkdir(outputDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const viewports = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844, isMobile: true },
  ];

  const allResults = [];

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: Boolean(viewport.isMobile),
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const network = [];
    const consoleMessages = [];
    const pageErrors = [];

    page.on("request", (request) => {
      network.push({
        type: "request",
        method: request.method(),
        url: request.url(),
        resourceType: request.resourceType(),
      });
    });
    page.on("response", (response) => {
      network.push({
        type: "response",
        status: response.status(),
        url: response.url(),
        contentType: response.headers()["content-type"] || "",
      });
    });
    page.on("console", (message) => {
      consoleMessages.push({ type: message.type(), text: message.text() });
    });
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });

    await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(1500);

    const base = safeName(viewport.name);
    await page.screenshot({ path: path.join(outputDir, `${base}-top.png`), fullPage: false });

    const metrics = await page.evaluate(() => ({
      title: document.title,
      href: location.href,
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight,
      scripts: [...document.scripts].map((node) => node.src).filter(Boolean),
      stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map((node) => node.href),
      images: [...document.images].map((node) => node.currentSrc || node.src).filter(Boolean),
      videos: [...document.querySelectorAll("video source, video")].map((node) => node.src || node.currentSrc).filter(Boolean),
      anchors: [...document.querySelectorAll("a[href]")].map((node) => node.href).filter(Boolean),
    }));

    if (metrics.scrollHeight > viewport.height * 1.5) {
      await page.evaluate(() => window.scrollTo(0, Math.floor(document.documentElement.scrollHeight / 2)));
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(outputDir, `${base}-mid.png`), fullPage: false });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(outputDir, `${base}-bottom.png`), fullPage: false });
    }

    const result = { viewport, metrics, network, consoleMessages, pageErrors };
    allResults.push(result);
    await fs.writeFile(path.join(outputDir, `${base}-evidence.json`), JSON.stringify(result, null, 2));
    await context.close();
  }

  await fs.writeFile(path.join(outputDir, "evidence.json"), JSON.stringify(allResults, null, 2));
  await browser.close();
  console.log(`Evidence written to ${path.resolve(outputDir)}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

