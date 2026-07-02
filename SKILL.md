---
name: website-replica
description: Capture and recreate public or user-authorized websites as local learning/static replicas. Use when Codex is asked to clone, mirror, reproduce, crawl, capture, localize, or QA a website from a URL, including Nuxt/Next/Vite/SPAs, motion-heavy landing pages, WebGL/Three.js sites, video backgrounds, GLB/HDR assets, or existing local mirrors.
---

# Website Replica

## Overview

Create faithful local website replicas by capturing source evidence first, localizing assets, adapting framework/runtime assumptions, and verifying with screenshot/network QA. This skill is for public or user-authorized targets and local learning, archiving, redesign, or implementation reference.

## Scope Rules

- Work only on public pages, user-owned sites, or targets the user is authorized to inspect. Do not bypass login, paywalls, bot protections, DRM, or access controls.
- Prefer local/offline replicas for study and development. Do not present a copied site as the original brand or deploy it publicly without rights.
- Preserve user changes in an existing mirror. Do not delete generated assets unless you know they are obsolete.
- If exact assets cannot be obtained, recreate the visual intent with clearly named replacement assets and report the gap.

## Workflow

1. Define the target and output.
   - Pick a project directory under the current workspace.
   - Record target URL, viewport sizes, key interactions, and success criteria.
   - If Product Design is explicitly requested, use its context/design QA workflow alongside this skill.

2. Capture source evidence.
   - Use Playwright/browser tooling for screenshots, scroll states, console logs, network requests, and interaction states.
   - Run `scripts/collect_site_evidence.mjs` when a quick evidence bundle is useful.
   - Save raw screenshots and network logs before editing code.

3. Identify the implementation strategy.
   - Static HTML/CSS: mirror HTML, stylesheets, scripts, images, fonts, video, and CSS `url(...)` assets.
   - Nuxt/Next/Vite/SPAs: capture framework chunks, route payloads, data JSON, fonts, image optimizer URLs, and configure SPA fallback.
   - WebGL/Three.js: capture GLB/GLTF, Draco/WASM, HDR/EXR, textures, shader files, workers, and blob-backed assets.
   - Motion-heavy pages: preserve GSAP/Lenis/Framer/scroll timelines or rebuild equivalent behavior after visual capture.

4. Build the local mirror.
   - Use `scripts/build_static_mirror.mjs` for a first-pass same-origin static mirror.
   - Rewrite absolute URLs, asset URLs in CSS, and framework base paths to local files.
   - Add a local server when routes, MIME types, range requests, SPA fallback, or image optimizer compatibility are needed.
   - Keep external requests at zero for final QA unless the user explicitly wants CDN usage.

5. Verify and iterate.
   - Start the local server with `scripts/serve_mirror.mjs` or a project-specific server.
   - Compare source and local screenshots across desktop and mobile.
   - Exercise major interactions such as scroll, nav, tab/state changes, WebGL controls, hover/click effects, and video loops.
   - Read `references/qa-checklist.md` before final QA.

6. Report the result.
   - Provide the local URL, key files, what was mirrored, known gaps, and QA status.
   - Mention any external requests, missing assets, visual differences, or browser warnings that remain.

## Bundled Scripts

Use these as accelerators, not as a substitute for inspecting the target.

```bash
node scripts/collect_site_evidence.mjs https://example.com /path/to/capture
node scripts/build_static_mirror.mjs https://example.com /path/to/mirror
node scripts/serve_mirror.mjs /path/to/mirror 4179
```

### `collect_site_evidence.mjs`

Creates desktop/mobile screenshots, a network log, console log, page metadata, and basic link/asset discovery. Requires Playwright.

### `build_static_mirror.mjs`

Creates a baseline same-origin mirror by fetching the target HTML, linked CSS/JS/media/font assets, and CSS `url(...)` dependencies, then rewriting references to local paths. Complex SPAs often need manual follow-up.

### `serve_mirror.mjs`

Serves a mirror with static MIME types, SPA fallback, byte-range support for media, and a lightweight `/_vercel/image?url=...` compatibility path for already-localized assets.
