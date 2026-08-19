import { describe, expect, it } from "vitest";
import {
  estimateTokens,
  findTool,
  fullSchemaDump,
  renderHelp,
  tokenComparison,
} from "./catalog.js";
import type { McpCatalog } from "./types.js";

const catalog: McpCatalog = {
  serverName: "github",
  serverVersion: "1.0.0",
  tools: [
    {
      name: "create_issue",
      description: "Create an issue in a repository with title, body, labels, and assignees.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          title: { type: "string" },
          body: { type: "string" },
          labels: { type: "array", items: { type: "string" } },
        },
        required: ["owner", "repo", "title"],
      },
    },
    {
      name: "search_code",
      description: "Search code across GitHub.",
      inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] },
    },
  ],
};

describe("catalog helpers", () => {
  it("renders a short help listing", () => {
    const help = renderHelp(catalog);
    expect(help).toContain("create_issue");
    expect(help).toContain("search_code");
    expect(help).not.toContain("inputSchema");
  });

  it("finds tools by name", () => {
    expect(findTool(catalog, "search_code").name).toBe("search_code");
    expect(() => findTool(catalog, "missing")).toThrow(/Unknown tool/);
  });

  it("help is much smaller than a full schema dump", () => {
    const { helpTokens, fullTokens, savedRatio } = tokenComparison(catalog);
    expect(helpTokens).toBeLessThan(fullTokens);
    expect(savedRatio).toBeGreaterThan(0.2);
    expect(estimateTokens(fullSchemaDump(catalog))).toBe(fullTokens);
  });
});
