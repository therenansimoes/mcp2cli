import { describe, expect, it } from "vitest";
import { parseSourceFromAddArgs } from "./config.js";
import { parseArgv } from "./parse.js";

describe("parseArgv", () => {
  it("prints usage for --help", () => {
    expect(parseArgv(["--help"]).command).toBe("usage");
    expect(parseArgv([]).command).toBe("usage");
  });

  it("parses add with a URL and headers", () => {
    const parsed = parseArgv([
      "add",
      "https://mcp.example.com/mcp",
      "--header",
      "Authorization: Bearer t",
    ]);
    expect(parsed.command).toBe("add");
    expect(parsed.positionals).toEqual(["https://mcp.example.com/mcp"]);
    expect(parsed.headers).toEqual(["Authorization: Bearer t"]);
  });

  it("parses call --json", () => {
    const parsed = parseArgv(["call", "search", "--json", "{\"q\":\"x\"}"]);
    expect(parsed.command).toBe("call");
    expect(parsed.positionals).toEqual(["search"]);
    expect(parsed.json).toBe("{\"q\":\"x\"}");
  });

  it("treats -- as stdio rest args", () => {
    const parsed = parseArgv(["add", "--", "npx", "-y", "server"]);
    expect(parseSourceFromAddArgs(parsed.positionals)).toEqual({
      kind: "stdio",
      command: "npx",
      args: ["-y", "server"],
    });
  });
});

describe("parseSourceFromAddArgs", () => {
  it("accepts a single HTTP URL", () => {
    expect(parseSourceFromAddArgs(["https://x.test/mcp"])).toEqual({
      kind: "http",
      url: "https://x.test/mcp",
    });
  });
});
