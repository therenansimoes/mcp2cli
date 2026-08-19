# mcp2cli

Turn any [MCP](https://modelcontextprotocol.io) into a **local replacement**: a short skill, on-disk help/schemas, and a CLI that talks to the **original** MCP.

The hosted site is only a **converter**. People or agents paste an MCP URL; it spills out files plus `mcp2cli add …`. After that, nothing in the runtime path goes through mcp2cli cloud.

MCP clients normally inject **every tool name plus the full JSON Schema** on **every turn**. The replacement keeps always-on context at `--help` size.

## Token savings

Measured on `@modelcontextprotocol/server-everything` (13 tools) via `mcp2cli tokens`:

| What the agent keeps in context | Approx. tokens (`chars / 4`) |
| --- | --- |
| Full `tools/list` dump (live MCP default) | **2266** |
| `help.txt` / `mcp2cli help` | **311** |
| Generated `SKILL.md` (always-on) | **~310** |
| Saved vs full dump | **86%** |

## How it runs (always local)

```text
[converter, optional]  POST /convert { url }
        │
        ▼
  .mcp2cli/SKILL.md     always-on, tiny
  .mcp2cli/help.txt     names + one-liners
  .mcp2cli/slash/*.md   schema, loaded only when needed
  .mcp2cli/config.json  original MCP URL or stdio command
        │
        ▼
  mcp2cli call <tool>  →  original MCP (direct)
```

1. Disable the live MCP in Cursor / Claude Code.
2. Point the agent at `.mcp2cli/SKILL.md`.
3. Optional: copy `slash/*.md` into `.cursor/commands/` so `/tool-name` loads one schema.

## Convert locally (no website)

```bash
npm install
npm run build

# Remote MCP URL
node packages/cli/dist/bin.js add https://example.com/mcp

# Local stdio MCP
node packages/cli/dist/bin.js add -- npx -y @modelcontextprotocol/server-everything

node packages/cli/dist/bin.js help
node packages/cli/dist/bin.js call echo --json '{"message":"hi"}'
node packages/cli/dist/bin.js tokens
```

Auth stays on your machine and is **not** stored in config:

```bash
node packages/cli/dist/bin.js call search --json '{...}' --header "Authorization: Bearer …"
```

## Convert on the hosted site (then leave)

Paste a public `https` MCP URL, or:

```bash
curl -sS -X POST http://localhost:8787/convert \
  -H 'content-type: application/json' \
  -d '{"url":"https://example.com/mcp"}'
```

JSON response (for agents):

- `add` — e.g. `mcp2cli add https://example.com/mcp`
- `writeTo` — `.mcp2cli`
- `files` — map of paths → contents to write
- `runtime` — always `"local"`
- `sourceUrl` — the MCP your CLI will call

Then run `add` (or write `files`) and use the skill. **Do not keep calling the converter to invoke tools.**

```bash
npm run dev:worker
```

Deploy: create a KV namespace, put the id in [`packages/worker/wrangler.jsonc`](packages/worker/wrangler.jsonc), `npx wrangler deploy`.

### Converter security

- `https` only (no private hosts / metadata IPs)
- Rate-limited
- Caches `tools/list` to generate files; does not store `Authorization`
- Stdio and private MCPs: local `mcp2cli add` only

## Packages

| Package | Role |
| --- | --- |
| `@mcp2cli/core` | MCP client (HTTP + stdio), catalog, URL policy |
| `@mcp2cli/gen` | Local skill / slash / install bundle |
| `@mcp2cli/cli` | `mcp2cli` — convert and call locally |
| `@mcp2cli/worker` | Optional converter: URL in, local files out |

## Development

```bash
npm install
npm test
npm run build
```

## License

[MIT](LICENSE) © 2026 Renan Simoes. Anyone may use, copy, modify, and distribute this software.
