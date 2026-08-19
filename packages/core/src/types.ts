export type HttpHeaders = Record<string, string>;

export type HttpMcpSource = {
  kind: "http";
  url: string;
  headers?: HttpHeaders;
};

export type StdioMcpSource = {
  kind: "stdio";
  command: string;
  args: string[];
  env?: Record<string, string>;
  cwd?: string;
};

export type McpSource = HttpMcpSource | StdioMcpSource;

export type ToolCatalogEntry = {
  name: string;
  description: string;
  inputSchema: unknown;
};

export type McpCatalog = {
  serverName: string;
  serverVersion?: string;
  instructions?: string;
  tools: ToolCatalogEntry[];
};

export type ConnectHttpOptions = {
  headers?: HttpHeaders;
  fetch?: typeof fetch;
};

export function assertNever(value: never, message: string): never {
  throw new Error(`${message}: ${String(value)}`);
}
