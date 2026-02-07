# Excalidraw Viewer for Claude Code

A local MCP server that lets you see Excalidraw diagrams drawn by Claude Code in your browser with live animated rendering.

The official Excalidraw MCP server renders diagrams inline in Claude.ai/Desktop via MCP Apps, but Claude Code CLI has no GUI. This replacement server pushes diagrams to a browser viewer via WebSocket so you can watch them draw in real time.

## How It Works

```
Claude Code  --(stdio/MCP)-->  server.mjs  --(WebSocket)-->  Browser viewer
                                   |
                            HTTP :3456 serves viewer.html
```

1. Claude calls `read_me` to get the Excalidraw element format reference
2. Claude calls `create_view` with an elements JSON array
3. The server auto-opens your browser on the first call
4. Elements stream to the browser and animate one-by-one with camera panning
5. After animation completes, the viewer switches to a full interactive Excalidraw editor

## Setup

```bash
npm install
claude mcp add -s user excalidraw -- node /path/to/excalidraw-viewer/server.mjs
```

Then restart Claude Code and ask it to draw something.

## Files

| File | Description |
|------|-------------|
| `server.mjs` | MCP server (stdio) + HTTP server (`:3456`) + WebSocket server |
| `viewer.html` | Self-contained browser viewer with SVG animation and interactive editor |
| `package.json` | Dependencies: `@modelcontextprotocol/sdk`, `ws`, `zod` |

## Viewer Features

- Animated element-by-element rendering (~80ms per element, adaptive for large diagrams)
- Smooth LERP camera panning between `cameraUpdate` viewports
- Auto-reconnect on WebSocket disconnect (2s retry)
- Dark theme support via `prefers-color-scheme`
- Switches to full interactive Excalidraw editor after animation completes
- Connection status indicator

## MCP Tools

- **`read_me`** -- Returns the Excalidraw element format cheat sheet (color palette, element types, camera sizing, examples)
- **`create_view`** -- Accepts a JSON array of Excalidraw elements, validates it, and broadcasts to all connected browser viewers
