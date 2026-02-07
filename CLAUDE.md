# Excalidraw Viewer

Local MCP server that replaces the official Excalidraw MCP App for Claude Code CLI.
Pushes diagrams to a browser viewer via WebSocket for live animated rendering.

## Architecture

- `server.mjs` — Single Node.js process running:
  - MCP server via StdioServerTransport (stdin/stdout for Claude Code)
  - HTTP server on `localhost:3456` (serves viewer.html)
  - WebSocket server on same port (pushes elements to browser)
- `viewer.html` — Self-contained HTML loading Excalidraw from esm.sh CDN
  - SVG animation phase: element-by-element with LERP camera panning
  - Interactive phase: full Excalidraw React editor after animation

## Key Constraints

- All logging must go to stderr (stdout is reserved for MCP stdio protocol)
- The RECALL_CHEAT_SHEET in server.mjs must match the original exactly — it's what Claude uses to learn the Excalidraw format
- viewer.html must be fully self-contained (no build step, no bundler)
- WebSocket message format: `{ type: "elements", elements: [...] }`

## Running

```bash
npm install
claude mcp add -s user excalidraw -- node server.mjs
```

## Testing

```bash
node server.mjs  # stderr shows server ready messages, open localhost:3456 in browser
```
