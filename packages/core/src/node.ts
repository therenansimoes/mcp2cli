import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { connectHttp } from "./http.js";
import { assertNever, type McpSource } from "./types.js";

export async function connectSource(source: McpSource): Promise<Client> {
  switch (source.kind) {
    case "http":
      return connectHttp(source.url, { headers: source.headers });
    case "stdio": {
      const client = new Client({ name: "mcp2cli", version: "0.1.0" });
      const transport = new StdioClientTransport({
        command: source.command,
        args: source.args,
        env: source.env,
        cwd: source.cwd,
      });
      try {
        await client.connect(transport);
        return client;
      } catch (error) {
        await client.close().catch(() => undefined);
        throw error;
      }
    }
    default:
      return assertNever(source, "Unsupported MCP source");
  }
}

export async function withSourceClient<T>(
  source: McpSource,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = await connectSource(source);
  try {
    return await fn(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}

export type { McpSource } from "./types.js";
