import type { Client } from "@modelcontextprotocol/client";
import type { McpCatalog, ToolCatalogEntry } from "./types.js";

const DEFAULT_DESC_CHARS = 96;

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function oneLine(text: string, maxChars = DEFAULT_DESC_CHARS): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxChars) {
    return collapsed;
  }
  return `${collapsed.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

export async function loadCatalog(client: Client): Promise<McpCatalog> {
  const info = client.getServerVersion();
  const tools: ToolCatalogEntry[] = [];
  let cursor: string | undefined;
  do {
    const page = await client.listTools(cursor ? { cursor } : undefined);
    for (const tool of page.tools) {
      tools.push({
        name: tool.name,
        description: tool.description ?? "",
        inputSchema: tool.inputSchema,
      });
    }
    cursor = page.nextCursor;
  } while (cursor);

  const instructions = client.getInstructions();
  return {
    serverName: info?.name ?? "mcp",
    serverVersion: info?.version,
    instructions: instructions || undefined,
    tools,
  };
}

export function renderHelp(catalog: McpCatalog): string {
  const header = [
    `MCP ${catalog.serverName}${catalog.serverVersion ? ` ${catalog.serverVersion}` : ""}`,
    `${catalog.tools.length} tools. Fetch a schema before calling.`,
    "",
  ];
  const rows = catalog.tools.map((tool) => {
    const desc = oneLine(tool.description || "(no description)");
    return `${tool.name.padEnd(24, " ")} ${desc}`;
  });
  return [...header, ...rows, ""].join("\n");
}

export function fullSchemaDump(catalog: McpCatalog): string {
  return JSON.stringify(
    {
      serverName: catalog.serverName,
      serverVersion: catalog.serverVersion,
      instructions: catalog.instructions,
      tools: catalog.tools,
    },
    null,
    2,
  );
}

export function findTool(catalog: McpCatalog, name: string): ToolCatalogEntry {
  const tool = catalog.tools.find((entry) => entry.name === name);
  if (!tool) {
    const known = catalog.tools.map((entry) => entry.name).join(", ") || "(none)";
    throw new Error(`Unknown tool "${name}". Known: ${known}`);
  }
  return tool;
}

export function tokenComparison(catalog: McpCatalog): {
  helpTokens: number;
  fullTokens: number;
  savedRatio: number;
} {
  const helpTokens = estimateTokens(renderHelp(catalog));
  const fullTokens = estimateTokens(fullSchemaDump(catalog));
  const savedRatio = fullTokens === 0 ? 0 : 1 - helpTokens / fullTokens;
  return { helpTokens, fullTokens, savedRatio };
}
