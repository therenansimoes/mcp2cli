import { renderHelp } from "@mcp2cli/core";
import { describe, expect, it } from "vitest";
import { buildLocalFiles, localContext } from "./bundle.js";
import { renderCurl, renderInstall, renderSkill, renderSlash, slashFilename } from "./render.js";
import type { McpCatalog } from "@mcp2cli/core";

const catalog: McpCatalog = {
  serverName: "docs",
  serverVersion: "0.1.0",
  tools: [
    {
      name: "query_docs",
      description: "Query library docs",
      inputSchema: {
        type: "object",
        properties: { libraryId: { type: "string" }, query: { type: "string" } },
        required: ["libraryId", "query"],
      },
    },
  ],
};

describe("generators", () => {
  it("skill is a local replacement, not a hosted proxy", () => {
    const skill = renderSkill({
      catalog,
      source: { kind: "http", url: "https://mcp.example.com/mcp" },
      addCommand: "mcp2cli add https://mcp.example.com/mcp",
    });
    expect(skill).toContain("always local");
    expect(skill).toContain(".mcp2cli/help.txt");
    expect(skill).toContain("mcp2cli call");
    expect(skill).toContain("https://mcp.example.com/mcp");
    expect(skill).not.toContain("libraryId");
    expect(skill).not.toContain("/s/abc/help");
  });

  it("slash command includes the schema for one tool", () => {
    const tool = catalog.tools[0]!;
    const slash = renderSlash({ catalog, cliName: "mcp2cli" }, tool);
    expect(slash).toContain("/query_docs");
    expect(slash).toContain("libraryId");
    expect(slashFilename(tool.name)).toBe("query_docs.md");
  });

  it("curl cheat sheet uses local mcp2cli, not a gateway", () => {
    const curl = renderCurl({ catalog });
    expect(curl).toContain("mcp2cli call query_docs");
    expect(curl).toContain("help.txt");
    expect(curl).not.toContain("https://<gateway>");
  });

  it("install notes say the converter is not in the runtime path", () => {
    const install = renderInstall({
      catalog,
      addCommand: "mcp2cli add https://mcp.example.com/mcp",
      source: { kind: "http", url: "https://mcp.example.com/mcp" },
    });
    expect(install).toContain("Nothing in the critical path goes through a hosted mcp2cli server");
    expect(install).toContain("mcp2cli add https://mcp.example.com/mcp");
  });

  it("local bundle includes config, skill, help, and slash files", () => {
    const files = buildLocalFiles(
      localContext(catalog, { kind: "http", url: "https://mcp.example.com/mcp" }),
    );
    expect(files["config.json"]).toContain("https://mcp.example.com/mcp");
    expect(files["SKILL.md"]).toContain("always local");
    expect(files["help.txt"]).toContain("query_docs");
    expect(files["slash/query_docs.md"]).toContain("libraryId");
  });

  it("help listing does not include schemas", () => {
    expect(renderHelp(catalog)).not.toContain("inputSchema");
  });
});
