import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertNever, type HttpHeaders, type McpSource } from "@mcp2cli/core";

export type CliConfig = {
  source: McpSource;
};

export function defaultOutDir(cwd = process.cwd()): string {
  return path.join(cwd, ".mcp2cli");
}

export function configPath(outDir: string): string {
  return path.join(outDir, "config.json");
}

export function findConfigFile(startDir = process.cwd()): string | undefined {
  let dir = path.resolve(startDir);
  for (;;) {
    const candidate = configPath(path.join(dir, ".mcp2cli"));
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      return undefined;
    }
    dir = parent;
  }
}

export function loadConfig(filePath: string): CliConfig {
  const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
  if (!parsed || typeof parsed !== "object" || !("source" in parsed)) {
    throw new Error(`Invalid config at ${filePath}`);
  }
  return parsed as CliConfig;
}

export function saveConfig(outDir: string, config: CliConfig): void {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(configPath(outDir), `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

export function writeText(filePath: string, contents: string): void {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, contents.endsWith("\n") ? contents : `${contents}\n`, "utf8");
}

export function parseHeaderFlag(raw: string): [string, string] {
  const idx = raw.indexOf(":");
  if (idx <= 0) {
    throw new Error(`Invalid --header "${raw}". Use Name: value`);
  }
  return [raw.slice(0, idx).trim(), raw.slice(idx + 1).trim()];
}

export function mergeHeaders(flags: string[]): HttpHeaders | undefined {
  if (flags.length === 0) {
    return undefined;
  }
  const headers: HttpHeaders = {};
  for (const flag of flags) {
    const [name, value] = parseHeaderFlag(flag);
    headers[name] = value;
  }
  return headers;
}

export function withHeaders(source: McpSource, headers?: HttpHeaders): McpSource {
  if (!headers) {
    return source;
  }
  switch (source.kind) {
    case "http":
      return { ...source, headers: { ...source.headers, ...headers } };
    case "stdio":
      return source;
    default:
      return assertNever(source, "Unsupported MCP source");
  }
}

export function parseSourceFromAddArgs(positionals: string[]): McpSource {
  if (positionals.length === 0) {
    throw new Error("mcp2cli add requires a URL or a stdio command");
  }
  const first = positionals[0]!;
  if (/^https?:\/\//i.test(first)) {
    if (positionals.length !== 1) {
      throw new Error("HTTP add takes a single URL");
    }
    return { kind: "http", url: first };
  }
  const [command, ...args] = positionals;
  return { kind: "stdio", command: command!, args };
}
