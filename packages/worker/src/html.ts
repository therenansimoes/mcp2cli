function styles(): string {
  return `
    :root {
      color-scheme: dark;
      --bg: #0b0d10;
      --fg: #e8edf2;
      --muted: #8b98a5;
      --line: #24303a;
      --accent: #7dffb3;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      background:
        radial-gradient(1200px 500px at 10% -10%, #163028 0%, transparent 55%),
        var(--bg);
      color: var(--fg);
    }
    main {
      max-width: 760px;
      margin: 0 auto;
      padding: 72px 24px 96px;
    }
    h1 { font-size: 28px; letter-spacing: -0.04em; margin: 0 0 8px; }
    p, li { color: var(--muted); line-height: 1.5; }
    form { display: flex; gap: 8px; margin: 32px 0 16px; }
    input, button {
      font: inherit;
      border-radius: 0;
      border: 1px solid var(--line);
      padding: 12px 14px;
    }
    input {
      flex: 1;
      background: #12161b;
      color: var(--fg);
    }
    button {
      background: var(--accent);
      color: #062016;
      font-weight: 700;
      cursor: pointer;
    }
    pre, code.block {
      display: block;
      background: #12161b;
      border: 1px solid var(--line);
      padding: 14px;
      white-space: pre-wrap;
      color: var(--fg);
      overflow: auto;
    }
    a { color: var(--accent); }
    .files { color: var(--muted); font-size: 13px; }
  `;
}

export function landingHtml(origin: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>mcp2cli</title>
  <style>${styles()}</style>
</head>
<body>
  <main>
    <h1>mcp2cli</h1>
    <p>Paste an MCP URL. The site <strong style="color:var(--fg)">converts</strong> it into a local replacement: a short skill, on-disk help/schemas, and a CLI that talks to the <em>original</em> MCP. This host is not in the runtime path.</p>
    <form method="post" action="/convert">
      <input name="url" type="url" required placeholder="https://example.com/mcp" />
      <button type="submit">Convert</button>
    </form>
    <p>Agents: <code style="color:var(--fg)">POST /convert</code> with <code style="color:var(--fg)">{"url":"https://…/mcp"}</code>. The JSON includes <code style="color:var(--fg)">add</code> and a <code style="color:var(--fg)">files</code> map to write under <code style="color:var(--fg)">.mcp2cli/</code>.</p>
    <p>https only. Private/stdio MCPs: run <code style="color:var(--fg)">mcp2cli add -- &lt;command&gt;</code> on your machine. Origin: ${origin}</p>
  </main>
</body>
</html>`;
}

export function resultHtml(opts: {
  serverName: string;
  addCommand: string;
  sourceUrl: string;
  fileNames: string[];
  bundleUrl: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${opts.serverName} — local replacement</title>
  <style>${styles()}</style>
</head>
<body>
  <main>
    <h1>Local replacement</h1>
    <p>${opts.serverName} is converted. Write the files locally (or run the command). After that, your machine talks to <code style="color:var(--fg)">${opts.sourceUrl}</code>. This converter is done.</p>
    <pre>${opts.addCommand}</pre>
    <p>Or fetch the bundle and write it under <code style="color:var(--fg)">.mcp2cli/</code>:</p>
    <pre>curl -sS ${opts.bundleUrl}</pre>
    <p class="files">Files: ${opts.fileNames.join(", ")}</p>
    <p><a href="/">Convert another</a></p>
  </main>
</body>
</html>`;
}
