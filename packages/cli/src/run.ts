import path from "node:path";
import {
  assertNever,
  findTool,
  fullSchemaDump,
  loadCatalog,
  localCliUrlPolicy,
  parseUpstreamUrl,
  renderHelp,
  tokenComparison,
  type McpCatalog,
  type McpSource,
} from "@mcp2cli/core";
import { withSourceClient } from "@mcp2cli/core/node";
import { renderCurl, renderSkill, renderSlash, renderToolSchema, slashFilename, buildLocalFiles, localContext } from "@mcp2cli/gen";
import {
  defaultOutDir,
  findConfigFile,
  loadConfig,
  mergeHeaders,
  parseSourceFromAddArgs,
  withHeaders,
  writeText,
} from "./config.js";
import { parseArgv, usage, type ParsedCli } from "./parse.js";

function resolveSource(parsed: ParsedCli): { source: McpSource; outDir: string } {
  const headers = mergeHeaders(parsed.headers);
  if (parsed.config) {
    const config = loadConfig(parsed.config);
    return {
      source: withHeaders(config.source, headers),
      outDir: parsed.outDir ?? path.dirname(parsed.config),
    };
  }
  const found = findConfigFile();
  if (!found) {
    throw new Error("No .mcp2cli/config.json found. Run mcp2cli add first.");
  }
  const config = loadConfig(found);
  return {
    source: withHeaders(config.source, headers),
    outDir: parsed.outDir ?? path.dirname(found),
  };
}

function assertHttpUrl(source: McpSource): void {
  if (source.kind === "http") {
    parseUpstreamUrl(source.url, localCliUrlPolicy());
  }
}

async function catalogFor(source: McpSource): Promise<McpCatalog> {
  assertHttpUrl(source);
  return withSourceClient(source, loadCatalog);
}

function writeBundle(outDir: string, catalog: McpCatalog, source: McpSource): void {
  const files = buildLocalFiles(localContext(catalog, source));
  for (const [rel, contents] of Object.entries(files)) {
    writeText(path.join(outDir, rel), contents);
  }
}

export async function runCli(argv: string[], io = { log: console.log, error: console.error }): Promise<number> {
  let parsed: ParsedCli;
  try {
    parsed = parseArgv(argv);
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    io.error(usage());
    return 1;
  }

  try {
    switch (parsed.command) {
      case "usage":
        io.log(usage());
        return 0;
      case "help":
        if (!parsed.config && !findConfigFile()) {
          io.log(usage());
          return 0;
        }
        {
          const { source } = resolveSource(parsed);
          io.log(renderHelp(await catalogFor(source)));
          return 0;
        }
      case "add": {
        const source = parseSourceFromAddArgs(parsed.positionals);
        const headers = mergeHeaders(parsed.headers);
        const connected = withHeaders(source, headers);
        const catalog = await catalogFor(connected);
        const outDir = parsed.outDir ?? defaultOutDir();
        writeBundle(outDir, catalog, source);
        io.log(`Wrote ${catalog.tools.length} tools to ${outDir}`);
        io.log(`Skill: ${path.join(outDir, "SKILL.md")}`);
        return 0;
      }
      case "schema": {
        const name = parsed.positionals[0];
        if (!name) {
          throw new Error("mcp2cli schema <tool>");
        }
        const { source } = resolveSource(parsed);
        const catalog = await catalogFor(source);
        io.log(renderToolSchema(findTool(catalog, name)));
        return 0;
      }
      case "call": {
        const name = parsed.positionals[0];
        if (!name) {
          throw new Error("mcp2cli call <tool> --json '{...}'");
        }
        let args: Record<string, unknown> = {};
        if (parsed.json) {
          const parsedJson: unknown = JSON.parse(parsed.json);
          if (!parsedJson || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
            throw new Error("--json must be a JSON object");
          }
          args = parsedJson as Record<string, unknown>;
        }
        const { source } = resolveSource(parsed);
        assertHttpUrl(source);
        const result = await withSourceClient(source, (client) =>
          client.callTool({ name, arguments: args }),
        );
        io.log(JSON.stringify(result, null, 2));
        return 0;
      }
      case "skill": {
        const { source, outDir } = resolveSource(parsed);
        const catalog = await catalogFor(source);
        const files = buildLocalFiles(localContext(catalog, source));
        writeText(path.join(outDir, "SKILL.md"), files["SKILL.md"] ?? renderSkill({ catalog }));
        io.log(files["SKILL.md"] ?? "");
        return 0;
      }
      case "slash": {
        const { source, outDir } = resolveSource(parsed);
        const catalog = await catalogFor(source);
        const slashDir = path.join(outDir, "slash");
        for (const tool of catalog.tools) {
          writeText(path.join(slashDir, slashFilename(tool.name)), renderSlash({ catalog }, tool));
        }
        io.log(`Wrote ${catalog.tools.length} slash commands to ${slashDir}`);
        return 0;
      }
      case "curl": {
        const { source } = resolveSource(parsed);
        const catalog = await catalogFor(source);
        io.log(renderCurl({ catalog, cliName: "mcp2cli" }));
        return 0;
      }
      case "tokens": {
        const { source } = resolveSource(parsed);
        const catalog = await catalogFor(source);
        const { helpTokens, fullTokens, savedRatio } = tokenComparison(catalog);
        io.log(
          JSON.stringify(
            {
              tools: catalog.tools.length,
              helpTokens,
              fullSchemaTokens: fullTokens,
              savedPercent: Math.round(savedRatio * 100),
              helpChars: renderHelp(catalog).length,
              fullChars: fullSchemaDump(catalog).length,
            },
            null,
            2,
          ),
        );
        return 0;
      }
      default:
        return assertNever(parsed.command, "Unhandled command");
    }
  } catch (error) {
    io.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

export { usage };
