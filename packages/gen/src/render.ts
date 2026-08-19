import type { McpCatalog, McpSource, ToolCatalogEntry } from "@mcp2cli/core";
import { assertNever } from "@mcp2cli/core";

export type RenderContext = {
  catalog: McpCatalog;
  cliName?: string;
  /** Optional hosted gateway. Local conversion never requires this. */
  baseUrl?: string;
  localDir?: string;
  source?: McpSource;
  addCommand?: string;
};

function cliName(ctx: RenderContext): string {
  return ctx.cliName ?? "mcp2cli";
}

function localDir(ctx: RenderContext): string {
  return ctx.localDir ?? ".mcp2cli";
}

export function sourceLabel(source: McpSource): string {
  switch (source.kind) {
    case "http":
      return source.url;
    case "stdio":
      return [source.command, ...source.args].join(" ");
    default:
      return assertNever(source, "Unsupported MCP source");
  }
}

export function addCommandFor(source: McpSource, bin = "mcp2cli"): string {
  switch (source.kind) {
    case "http":
      return `${bin} add ${source.url}`;
    case "stdio":
      return `${bin} add -- ${source.command} ${source.args.join(" ")}`.trim();
    default:
      return assertNever(source, "Unsupported MCP source");
  }
}

function helpCommand(ctx: RenderContext): string {
  return `cat ${localDir(ctx)}/help.txt`;
}

function schemaCommand(ctx: RenderContext, tool: string): string {
  return `cat ${localDir(ctx)}/slash/${tool}.md`;
}

function callCommand(ctx: RenderContext, tool: string): string {
  return `${cliName(ctx)} call ${tool} --json '{...}'`;
}

export function renderSkill(ctx: RenderContext): string {
  const { catalog } = ctx;
  const name = catalog.serverName;
  const dir = localDir(ctx);
  const bin = cliName(ctx);
  const lines = [
    `---`,
    `name: ${name} via mcp2cli`,
    `description: Local progressive-disclosure replacement for the ${name} MCP. Help and schemas are files; calls go to the original MCP.`,
    `---`,
    ``,
    `# ${name} (mcp2cli)`,
    ``,
    `This replaces the live MCP in the agent. Do not also connect the original MCP.`,
    ``,
    `Runtime is **always local**. A converter site (if any) only generated these files. Calls go to the MCP in \`${dir}/config.json\`, never through a hosted proxy.`,
    ``,
  ];

  if (ctx.source) {
    lines.push(`Upstream: \`${sourceLabel(ctx.source)}\``, ``);
  }

  lines.push(
    `## Discovery`,
    ``,
    `1. List tools: \`${helpCommand(ctx)}\``,
    `2. One schema: \`${schemaCommand(ctx, "<tool>")}\``,
    `3. Invoke (direct to the original MCP): \`${callCommand(ctx, "<tool>")}\``,
    ``,
    `If the upstream MCP needs auth: \`${bin} call … --header "Authorization: Bearer …"\`.`,
    ``,
    `## Rules`,
    ``,
    `- Never paste every inputSchema into the conversation.`,
    `- Only open a slash file for a tool you are about to call.`,
    `- Prefer \`${dir}/help.txt\` over guessing argument names.`,
  );

  if (catalog.tools.length > 0) {
    lines.push(``, `## Tools (names only)`, ``);
    for (const tool of catalog.tools) {
      lines.push(`- \`${tool.name}\``);
    }
  }

  lines.push(
    ``,
    `## Install`,
    ``,
    `\`${ctx.addCommand ?? `${bin} add …`}\` writes this bundle. Then keep using \`${bin}\` against \`${dir}/config.json\`.`,
    ``,
  );
  return lines.join("\n");
}

export function renderSlash(ctx: RenderContext, tool: ToolCatalogEntry): string {
  const schema = JSON.stringify(tool.inputSchema, null, 2);
  return [
    `# /${tool.name}`,
    ``,
    tool.description || "No description.",
    ``,
    `## Schema`,
    ``,
    "```json",
    schema,
    "```",
    ``,
    `## Invoke`,
    ``,
    "```bash",
    callCommand(ctx, tool.name),
    "```",
    ``,
    `If arguments are unclear, run:`,
    ``,
    "```bash",
    schemaCommand(ctx, tool.name),
    "```",
    ``,
  ].join("\n");
}

export function renderCurl(ctx: RenderContext): string {
  const bin = cliName(ctx);
  const lines = [
    `# ${ctx.catalog.serverName} — always local, direct to the MCP`,
    `cat ${localDir(ctx)}/help.txt`,
    `${bin} help`,
    ``,
  ];
  for (const tool of ctx.catalog.tools) {
    lines.push(`# ${tool.name}`);
    lines.push(`cat ${localDir(ctx)}/slash/${tool.name}.md`);
    lines.push(`${bin} call ${tool.name} --json '{}'`);
    lines.push("");
  }
  return lines.join("\n");
}

export function renderInstall(ctx: RenderContext): string {
  const dir = localDir(ctx);
  const bin = cliName(ctx);
  const add = ctx.addCommand ?? `${bin} add <https-url-or -- stdio command>`;
  const upstream = ctx.source ? sourceLabel(ctx.source) : "the original MCP";
  return [
    `# Take this MCP local`,
    ``,
    `Conversion is one-shot. After it, **your computer talks to ${upstream}**. Nothing in the critical path goes through a hosted mcp2cli server.`,
    ``,
    `## Convert`,
    ``,
    "```bash",
    `npm install -g mcp2cli   # or: npx mcp2cli …`,
    add,
    "```",
    ``,
    `That writes \`${dir}/config.json\` (stdio command or the original URL), \`${dir}/SKILL.md\`, \`${dir}/help.txt\`, and \`${dir}/slash/*.md\`.`,
    ``,
    `## Use`,
    ``,
    "```bash",
    `cat ${dir}/help.txt`,
    `cat ${dir}/slash/<tool>.md`,
    `${bin} call <tool> --json '{...}'`,
    "```",
    ``,
    `Disable the live MCP in Cursor/Claude and point the agent at \`${dir}/SKILL.md\`.`,
    ``,
    `Auth stays on your machine: \`${bin} call … --header "Authorization: Bearer …"\`.`,
    ``,
  ].join("\n");
}

export function renderLocalConfig(source: McpSource): string {
  const stored =
    source.kind === "http" ? { kind: "http" as const, url: source.url } : source;
  return `${JSON.stringify({ source: stored }, null, 2)}\n`;
}

export function renderToolSchema(tool: ToolCatalogEntry): string {
  return JSON.stringify(
    {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    },
    null,
    2,
  );
}

export function slashFilename(toolName: string): string {
  return `${toolName.replace(/[^a-zA-Z0-9._-]+/g, "-")}.md`;
}
