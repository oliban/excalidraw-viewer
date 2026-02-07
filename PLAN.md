# Bundle Excalidraw Locally with esbuild

## Context
The viewer.html loads Excalidraw from esm.sh CDN which is unreliable — the interactive `<Excalidraw>` React editor was removed because the CDN-loaded component rendered broken UI. Bundling locally fixes both the reliability issue and lets us bring back the interactive editor.

## New Features
- **Live status box**: Shows real-time progress — "Connected", "Received N elements", "Animating 5/30...", "Drawing complete"
- **Prompt text area**: Input field in the browser to type next prompt (copy to clipboard for pasting into Claude Code)
- **Interactive editor**: After animation, full Excalidraw editor for editing the diagram

## Plan

### 1. Install dependencies
Add to package.json:
- **dependencies**: `react@18.3.1`, `react-dom@18.3.1`, `@excalidraw/excalidraw@0.18.0`
- **devDependencies**: `esbuild`
- **scripts**: `"build": "node build.mjs"`

### 2. Create `src/viewer.js`
Extract the module code into a standalone JS file that:
- Imports `exportToSvg`, `convertToExcalidrawElements`, `Excalidraw` from `@excalidraw/excalidraw`
- Imports `React` and `createRoot` from `react-dom/client`
- Contains all the animation/rendering/camera logic
- Brings back `switchToInteractive()` — mounts `<Excalidraw>` after animation
- Updates status box during animation
- Calls `window.__onExcalidrawReady(animateElements)` at the end

### 3. Create `build.mjs`
esbuild script: entry `src/viewer.js` → output `dist/viewer.js`, format `iife`, bundle true

### 4. Update `viewer.html`
- Remove importmap + module script, add `<script src="/viewer.js"></script>`
- Add status log box (scrollable, shows timestamped messages)
- Add text area + copy button for prompt input
- Add `<div id="editor-container">` for interactive editor

### 5. Update `server.mjs`
- Add route for `/viewer.js` → serves `dist/viewer.js`
- Add route for serving Excalidraw assets (fonts, etc.)

### Files to create
- `src/viewer.js` — extracted module code + interactive editor
- `build.mjs` — esbuild build script

### Files to modify
- `package.json` — add deps + build script
- `viewer.html` — new UI with status box + prompt area
- `server.mjs` — serve dist/viewer.js
