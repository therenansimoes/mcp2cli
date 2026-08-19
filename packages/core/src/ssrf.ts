const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.goog",
  "kubernetes.default",
  "kubernetes.default.svc",
]);

function stripBrackets(hostname: string): string {
  return hostname.replace(/^\[/, "").replace(/\]$/, "");
}

function ipv4ToInt(ip: string): number | undefined {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return undefined;
  }
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return undefined;
    }
    const octet = Number(part);
    if (octet > 255) {
      return undefined;
    }
    n = (n << 8) + octet;
  }
  return n >>> 0;
}

function isPrivateIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  if (n === undefined) {
    return false;
  }
  const a = n >>> 24;
  const b = (n >>> 16) & 0xff;
  if (a === 0 || a === 10 || a === 127) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true;
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  return false;
}

function isPrivateIpv6(host: string): boolean {
  const h = host.toLowerCase();
  if (h === "::" || h === "::1" || h === "0:0:0:0:0:0:0:0" || h === "0:0:0:0:0:0:0:1") {
    return true;
  }
  if (h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) {
    return true;
  }
  if (h.includes(".")) {
    const mapped = h.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mapped?.[1] && isPrivateIpv4(mapped[1])) {
      return true;
    }
  }
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const host = stripBrackets(hostname).toLowerCase().replace(/\.$/, "");
  if (BLOCKED_HOSTS.has(host)) {
    return true;
  }
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) {
    return true;
  }
  return false;
}

export type UrlPolicy = {
  allowHttp: boolean;
  allowPrivateHosts: boolean;
};

export function parseUpstreamUrl(raw: string, policy: UrlPolicy): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid MCP URL");
  }

  if (url.username || url.password) {
    throw new Error("MCP URL must not include credentials");
  }

  if (url.protocol === "http:") {
    if (!policy.allowHttp) {
      throw new Error("Only https:// MCP URLs are allowed");
    }
  } else if (url.protocol !== "https:") {
    throw new Error("MCP URL must be http(s)");
  }

  if (!policy.allowPrivateHosts && isBlockedHostname(url.hostname)) {
    throw new Error("MCP URL points to a blocked or private host");
  }

  return url;
}

export function publicRemoteUrlPolicy(): UrlPolicy {
  return { allowHttp: false, allowPrivateHosts: false };
}

export function localCliUrlPolicy(): UrlPolicy {
  return { allowHttp: true, allowPrivateHosts: true };
}
