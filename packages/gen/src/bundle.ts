import { renderHelp, type McpCatalog, type McpSource } from "@mcp2cli/core";
import {
  addCommandFor,
  renderCurl,
  renderInstall,
  renderLocalConfig,
  renderSkill,
  renderSlash,
  slashFilename,
  type RenderContext,
} from "./render.js";

export function localContext(catalog: McpCatalog, source: McpSource): RenderContext {
  return {
    catalog,
    cliName: "mcp2cli",
    source,
    addCommand: addCommandFor(source),
    localDir: ".mcp2cli",
  };
}

/** Files an agent or human writes under `.mcp2cli/`. Runtime never uses the converter. */
export function buildLocalFiles(ctx: RenderContext): Record<string, string> {
  const files: Record<string, string> = {};
  if (ctx.source) {
    files["config.json"] = renderLocalConfig(ctx.source);
  }
  files["SKILL.md"] = renderSkill(ctx);
  files["INSTALL.md"] = renderInstall(ctx);
  files["help.txt"] = renderHelp(ctx.catalog);
  files["curl.sh"] = renderCurl(ctx);
  for (const tool of ctx.catalog.tools) {
    files[`slash/${slashFilename(tool.name)}`] = renderSlash(ctx, tool);
  }
  return files;
}
