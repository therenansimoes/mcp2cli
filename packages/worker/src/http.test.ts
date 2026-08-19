import { describe, expect, it } from "vitest";
import { slugForUrl } from "./http.js";

describe("slugForUrl", () => {
  it("is stable for the same URL", async () => {
    const a = await slugForUrl("https://mcp.example.com/mcp");
    const b = await slugForUrl("https://mcp.example.com/mcp");
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
  });

  it("changes when the URL changes", async () => {
    const a = await slugForUrl("https://mcp.example.com/mcp");
    const b = await slugForUrl("https://mcp.example.com/other");
    expect(a).not.toBe(b);
  });
});
