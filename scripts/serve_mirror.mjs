#!/usr/bin/env node
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const [rootArg = ".", portArg = "4179"] = process.argv.slice(2);
const root = path.resolve(rootArg);
const port = Number(portArg);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".wasm": "application/wasm",
  ".hdr": "application/octet-stream",
  ".exr": "application/octet-stream",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function stripAssetSuffix(value) {
  return value.replace(/&(?:w|q|dpr|rect|fit|auto|fm|ixlib|ixid)=[^&]*/g, "");
}

function safeJoin(requestPath) {
  const decoded = decodeURIComponent(requestPath);
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const file = path.join(root, normalized);
  if (!file.startsWith(root)) return null;
  return file;
}

async function resolveFile(url) {
  if (url.pathname === "/_vercel/image") {
    const raw = url.searchParams.get("url");
    if (!raw) return null;
    try {
      const assetUrl = new URL(raw, "http://local");
      return safeJoin(stripAssetSuffix(assetUrl.pathname));
    } catch {
      return safeJoin(stripAssetSuffix(raw));
    }
  }

  let file = safeJoin(url.pathname);
  if (!file) return null;

  try {
    const stat = await fsp.stat(file);
    if (stat.isDirectory()) return path.join(file, "index.html");
    return file;
  } catch {
    const clean = safeJoin(stripAssetSuffix(url.pathname));
    if (clean && clean !== file) {
      try {
        await fsp.access(clean);
        return clean;
      } catch {
        return path.join(root, "index.html");
      }
    }
    return path.join(root, "index.html");
  }
}

function sendRange(req, res, file, stat, contentType) {
  const range = req.headers.range;
  if (!range) return false;
  const match = /bytes=(\d*)-(\d*)/.exec(range);
  if (!match) return false;
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : stat.size - 1;
  if (start >= stat.size || end >= stat.size || start > end) {
    res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
    res.end();
    return true;
  }
  res.writeHead(206, {
    "Content-Type": contentType,
    "Content-Length": end - start + 1,
    "Content-Range": `bytes ${start}-${end}/${stat.size}`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(file, { start, end }).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://local");
    const file = await resolveFile(url);
    if (!file) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const stat = await fsp.stat(file);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const contentType = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    if (sendRange(req, res, file, stat, contentType)) return;

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(file).pipe(res);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(error.stack || error.message);
  }
});

server.listen(port, () => {
  console.log(`Serving ${root} at http://localhost:${port}`);
});

