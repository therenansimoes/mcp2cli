import { describe, expect, it } from "vitest";
import { localCliUrlPolicy, parseUpstreamUrl, publicRemoteUrlPolicy } from "./ssrf.js";

describe("parseUpstreamUrl", () => {
  it("accepts https URLs on the public worker policy", () => {
    const url = parseUpstreamUrl("https://mcp.example.com/mcp", publicRemoteUrlPolicy());
    expect(url.hostname).toBe("mcp.example.com");
  });

  it("rejects http and private hosts on the public worker policy", () => {
    const policy = publicRemoteUrlPolicy();
    expect(() => parseUpstreamUrl("http://mcp.example.com/mcp", policy)).toThrow(/https/);
    expect(() => parseUpstreamUrl("https://127.0.0.1/mcp", policy)).toThrow(/blocked/);
    expect(() => parseUpstreamUrl("https://localhost/mcp", policy)).toThrow(/blocked/);
    expect(() => parseUpstreamUrl("https://192.168.0.5/mcp", policy)).toThrow(/blocked/);
    expect(() => parseUpstreamUrl("https://10.0.0.8/mcp", policy)).toThrow(/blocked/);
    expect(() => parseUpstreamUrl("https://169.254.169.254/mcp", policy)).toThrow(/blocked/);
    expect(() => parseUpstreamUrl("https://user:pass@mcp.example.com/mcp", policy)).toThrow(
      /credentials/,
    );
  });

  it("allows localhost over http for the local CLI", () => {
    const url = parseUpstreamUrl("http://127.0.0.1:3000/mcp", localCliUrlPolicy());
    expect(url.port).toBe("3000");
  });
});
