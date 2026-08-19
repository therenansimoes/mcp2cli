import { estimateTokens, renderHelp, tokenComparison } from "@mcp2cli/core";
import { describe, expect, it } from "vitest";
import { renderSkill } from "./render.js";

const githubStyleCatalog = {
  serverName: "github",
  serverVersion: "1.0.0",
  instructions: "Use GitHub tools to read and write repositories.",
  tools: [
    {
      name: "create_issue",
      description: "Create an issue in a GitHub repository.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string", description: "Repository owner" },
          repo: { type: "string", description: "Repository name" },
          title: { type: "string" },
          body: { type: "string" },
          labels: { type: "array", items: { type: "string" } },
          assignees: { type: "array", items: { type: "string" } },
        },
        required: ["owner", "repo", "title"],
      },
    },
    {
      name: "list_issues",
      description: "List issues with filters.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          state: { type: "string", enum: ["open", "closed", "all"] },
          labels: { type: "string" },
          per_page: { type: "number" },
        },
        required: ["owner", "repo"],
      },
    },
    {
      name: "create_pull_request",
      description: "Open a pull request.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          title: { type: "string" },
          body: { type: "string" },
          head: { type: "string" },
          base: { type: "string" },
          draft: { type: "boolean" },
        },
        required: ["owner", "repo", "title", "head", "base"],
      },
    },
    {
      name: "search_code",
      description: "Search code across GitHub.",
      inputSchema: {
        type: "object",
        properties: { q: { type: "string" }, per_page: { type: "number" } },
        required: ["q"],
      },
    },
    {
      name: "get_file_contents",
      description: "Read a file from a repository.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          path: { type: "string" },
          ref: { type: "string" },
        },
        required: ["owner", "repo", "path"],
      },
    },
    {
      name: "push_files",
      description: "Push multiple files in one commit.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          branch: { type: "string" },
          message: { type: "string" },
          files: {
            type: "array",
            items: {
              type: "object",
              properties: { path: { type: "string" }, content: { type: "string" } },
            },
          },
        },
        required: ["owner", "repo", "branch", "message", "files"],
      },
    },
    {
      name: "create_or_update_file",
      description: "Create or update a single file.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          path: { type: "string" },
          content: { type: "string" },
          message: { type: "string" },
          branch: { type: "string" },
        },
        required: ["owner", "repo", "path", "content", "message"],
      },
    },
    {
      name: "get_issue",
      description: "Get a single issue by number.",
      inputSchema: {
        type: "object",
        properties: {
          owner: { type: "string" },
          repo: { type: "string" },
          issue_number: { type: "number" },
        },
        required: ["owner", "repo", "issue_number"],
      },
    },
  ],
};

describe("token metric (README)", () => {
  it("keeps always-on skill under 1k tokens vs a full schema dump", () => {
    const { helpTokens, fullTokens, savedRatio } = tokenComparison(githubStyleCatalog);
    const skill = renderSkill({
      catalog: githubStyleCatalog,
      baseUrl: "https://mcp2cli.example/s/demo",
    });
    const alwaysOn = estimateTokens(skill);
    expect(fullTokens).toBeGreaterThan(400);
    expect(alwaysOn).toBeLessThan(1000);
    expect(helpTokens).toBeLessThan(alwaysOn);
    expect(savedRatio).toBeGreaterThan(0.5);
    expect(renderHelp(githubStyleCatalog)).not.toContain("inputSchema");
  });
});
