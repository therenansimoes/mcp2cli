export type CliCommand =
  | "add"
  | "help"
  | "schema"
  | "call"
  | "skill"
  | "slash"
  | "curl"
  | "tokens";

export type ParsedCli = {
  command: CliCommand | "usage";
  positionals: string[];
  json?: string;
  outDir?: string;
  config?: string;
  headers: string[];
};

const COMMANDS = new Set<CliCommand>([
  "add",
  "help",
  "schema",
  "call",
  "skill",
  "slash",
  "curl",
  "tokens",
]);

function isCommand(value: string): value is CliCommand {
  return COMMANDS.has(value as CliCommand);
}

export function parseArgv(argv: string[]): ParsedCli {
  const headers: string[] = [];
  const rest: string[] = [];
  let json: string | undefined;
  let outDir: string | undefined;
  let config: string | undefined;
  let i = 0;
  while (i < argv.length) {
    const arg = argv[i]!;
    if (arg === "--") {
      rest.push(...argv.slice(i + 1));
      break;
    }
    if (arg === "--json") {
      json = argv[i + 1];
      i += 2;
      continue;
    }
    if (arg.startsWith("--json=")) {
      json = arg.slice("--json=".length);
      i += 1;
      continue;
    }
    if (arg === "--out") {
      outDir = argv[i + 1];
      i += 2;
      continue;
    }
    if (arg === "--config") {
      config = argv[i + 1];
      i += 2;
      continue;
    }
    if (arg === "--header") {
      const value = argv[i + 1];
      if (!value) {
        throw new Error("--header requires Name: value");
      }
      headers.push(value);
      i += 2;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      return { command: "usage", positionals: [], headers };
    }
    rest.push(arg);
    i += 1;
  }

  const [maybeCommand, ...positionals] = rest;
  if (!maybeCommand) {
    return { command: "usage", positionals: [], json, outDir, config, headers };
  }
  if (!isCommand(maybeCommand)) {
    throw new Error(`Unknown command "${maybeCommand}". Try mcp2cli help`);
  }
  return { command: maybeCommand, positionals, json, outDir, config, headers };
}

export function usage(): string {
  return `mcp2cli — progressive-disclosure MCP

Usage:
  mcp2cli add <https-url>
  mcp2cli add -- <command> [args...]
  mcp2cli help
  mcp2cli schema <tool>
  mcp2cli call <tool> --json '{...}'
  mcp2cli skill [--out .mcp2cli]
  mcp2cli slash [--out .mcp2cli]
  mcp2cli curl
  mcp2cli tokens

Options:
  --out DIR          Write config/skill/slash files (default .mcp2cli)
  --config FILE      Config path (default: walk up for .mcp2cli/config.json)
  --header "K: V"    HTTP header for remote MCPs (repeatable)
  --json JSON        Arguments for call

Replace the live MCP with the generated local skill. Help/schemas are files;
mcp2cli call talks to the original MCP (stdio or its URL). No hosted proxy.
`;
}
