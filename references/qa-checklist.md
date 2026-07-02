# Website Replica QA Checklist

Use this checklist before declaring a replica complete.

## Visual

- Capture source and local screenshots for desktop and mobile at the same viewport sizes.
- Check top, mid-scroll, bottom, and every important interactive state.
- Verify fonts, spacing, z-index layering, sticky/fixed elements, cursor states, and responsive breakpoints.
- For videos and canvas/WebGL, verify the rendered pixels are nonblank after load and after interaction.

## Network

- Final local run should have zero failed responses.
- Final local run should have zero unexpected external requests unless the user approved CDN usage.
- Confirm MIME types for `.js`, `.css`, `.wasm`, `.glb`, `.gltf`, `.hdr`, `.webp`, `.mp4`, fonts, and SVG.
- For media/video, confirm range requests work when the browser sends `Range`.

## Runtime

- No page errors or app-breaking console errors.
- Benign warnings may remain, but list them if visible in QA logs.
- Test scroll-driven animation, route fallback, hover/click states, menus, tabs, sliders, video loops, and 3D controls.
- If framework data payloads are localized, test reloads on deep routes.

## Completion Report

Include:

- Local server URL.
- Main output directory and important files.
- Source URL and viewport sizes checked.
- Remaining gaps, if any.
- Final counts for failed responses, external requests, visible broken images, and console/page errors.

