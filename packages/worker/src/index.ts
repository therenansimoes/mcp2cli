import {
  findTool,
  loadCatalog,
  parseUpstreamUrl,
  publicRemoteUrlPolicy,
  renderHelp,
  tokenComparison,
  withHttpClient,
  type McpCatalog,
} from "@mcp2cli/core";
import {
  addCommandFor,
  buildLocalFiles,
  localContext,
  renderToolSchema,
  slashFilename,
} from "@mcp2cli/gen";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { landingHtml, resultHtml } from "./html.js";
import { clientIp, json, passthroughHeaders, slugForUrl, text } from "./http.js";
import { CATALOG_TTL_MS, getServer, putServer, rateLimit, type StoredServer } from "./store.js";

export type Env = {
  MCP2CLI: KVNamespace;
};

const app = new Hono<{ Bindings: Env }>();
app.use("*", cors({ origin: "*", allowHeaders: ["Authorization", "Content-Type"] }));

async function readUrl(request: Request): Promise<string> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || !("url" in body) || typeof (body as { url: unknown }).url !== "string") {
      throw new Error("JSON body must be { url: string }");
    }
    return (body as { url: string }).url;
  }
  const form = await request.formData();
  const url = form.get("url");
  if (typeof url !== "string" || !url) {
    throw new Error("Missing url");
  }
  return url;
}

async function loadLiveCatalog(
  url: string,
  headers: Record<string, string> | undefined,
): Promise<McpCatalog> {
  return withHttpClient(url, { headers }, loadCatalog);
}

async function catalogFor(
  kv: KVNamespace,
  slug: string,
  server: StoredServer,
  headers: Record<string, string> | undefined,
): Promise<McpCatalog> {
  const fresh =
    !headers &&
    server.catalog &&
    server.catalogFetchedAt &&
    Date.now() - server.catalogFetchedAt < CATALOG_TTL_MS;
  if (fresh) {
    return server.catalog as McpCatalog;
  }
  const catalog = await loadLiveCatalog(server.url, headers);
  if (!headers) {
    await putServer(kv, slug, {
      ...server,
      catalog,
      catalogFetchedAt: Date.now(),
    });
  }
  return catalog;
}

function sourceFor(url: string) {
  return { kind: "http" as const, url };
}

function conversionPayload(origin: string, slug: string, catalog: McpCatalog, url: string) {
  const source = sourceFor(url);
  const files = buildLocalFiles(localContext(catalog, source));
  const add = addCommandFor(source);
  return {
    runtime: "local" as const,
    slug,
    serverName: catalog.serverName,
    sourceUrl: url,
    add,
    writeTo: ".mcp2cli",
    howTo:
      "Write `files` under `.mcp2cli/`, disable the live MCP, use SKILL.md. mcp2cli call talks to sourceUrl. This converter is not a proxy.",
    bundle: `${origin}/s/${slug}/bundle.json`,
    files,
  };
}

app.get("/", (c) => c.html(landingHtml(new URL(c.req.url).origin)));

async function convert(c: Context<{ Bindings: Env }>) {
  const allowed = await rateLimit(c.env.MCP2CLI, `reg:${clientIp(c.req.raw)}`, 30, 3600);
  if (!allowed) {
    return json({ error: "Rate limit exceeded" }, 429);
  }
  let rawUrl: string;
  try {
    rawUrl = await readUrl(c.req.raw);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }
  let url: URL;
  try {
    url = parseUpstreamUrl(rawUrl, publicRemoteUrlPolicy());
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 400);
  }

  const slug = await slugForUrl(url.href);
  const existing = await getServer(c.env.MCP2CLI, slug);
  const headers = passthroughHeaders(c.req.raw);
  let catalog: McpCatalog;
  try {
    catalog = await loadLiveCatalog(url.href, headers);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 502);
  }

  await putServer(c.env.MCP2CLI, slug, {
    url: url.href,
    catalog: headers ? existing?.catalog : catalog,
    catalogFetchedAt: headers ? existing?.catalogFetchedAt : Date.now(),
    createdAt: existing?.createdAt ?? Date.now(),
  });

  const origin = new URL(c.req.url).origin;
  const payload = conversionPayload(origin, slug, catalog, url.href);
  const wantsHtml = !(c.req.header("content-type") ?? "").includes("application/json");
  if (wantsHtml) {
    return new Response(
      resultHtml({
        serverName: catalog.serverName,
        addCommand: payload.add,
        sourceUrl: url.href,
        fileNames: Object.keys(payload.files),
        bundleUrl: payload.bundle,
      }),
      { headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  return json(payload);
}

app.post("/convert", convert);
app.post("/register", convert);

app.get("/s/:slug", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return json({ error: "Unknown slug" }, 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const origin = new URL(c.req.url).origin;
  const payload = conversionPayload(origin, slug, catalog, server.url);
  const accept = c.req.header("accept") ?? "";
  if (accept.includes("text/html")) {
    return new Response(
      resultHtml({
        serverName: catalog.serverName,
        addCommand: payload.add,
        sourceUrl: server.url,
        fileNames: Object.keys(payload.files),
        bundleUrl: payload.bundle,
      }),
      { headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  return json(payload);
});

app.get("/s/:slug/bundle.json", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return json({ error: "Unknown slug" }, 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  return json(conversionPayload(new URL(c.req.url).origin, slug, catalog, server.url));
});

app.get("/s/:slug/help", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return text("Unknown slug\n", 404);
  }
  try {
    const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
    return text(renderHelp(catalog));
  } catch (error) {
    return text(error instanceof Error ? error.message : String(error), 502);
  }
});

app.get("/s/:slug/skill.md", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return text("Unknown slug\n", 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const files = buildLocalFiles(localContext(catalog, sourceFor(server.url)));
  return text(files["SKILL.md"] ?? "", 200, "text/markdown; charset=utf-8");
});

app.get("/s/:slug/install.md", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return text("Unknown slug\n", 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const files = buildLocalFiles(localContext(catalog, sourceFor(server.url)));
  return text(files["INSTALL.md"] ?? "", 200, "text/markdown; charset=utf-8");
});

app.get("/s/:slug/curl", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return text("Unknown slug\n", 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const files = buildLocalFiles(localContext(catalog, sourceFor(server.url)));
  return text(files["curl.sh"] ?? "");
});

app.get("/s/:slug/config.json", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return json({ error: "Unknown slug" }, 404);
  }
  return text(JSON.stringify({ source: sourceFor(server.url) }, null, 2), 200, "application/json; charset=utf-8");
});

app.get("/s/:slug/tokens", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return json({ error: "Unknown slug" }, 404);
  }
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const stats = tokenComparison(catalog);
  return json({
    tools: catalog.tools.length,
    helpTokens: stats.helpTokens,
    fullSchemaTokens: stats.fullTokens,
    savedPercent: Math.round(stats.savedRatio * 100),
  });
});

app.get("/s/:slug/slash/:name", async (c) => {
  const slug = c.req.param("slug");
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return text("Unknown slug\n", 404);
  }
  const name = c.req.param("name").replace(/\.md$/i, "");
  const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
  const files = buildLocalFiles(localContext(catalog, sourceFor(server.url)));
  const path = `slash/${slashFilename(name)}`;
  const body = files[path] ?? files[`slash/${name}.md`];
  if (!body) {
    return text("Unknown tool\n", 404);
  }
  return text(body, 200, "text/markdown; charset=utf-8");
});

app.get("/s/:slug/tools/:name", async (c) => {
  const slug = c.req.param("slug");
  const allowed = await rateLimit(c.env.MCP2CLI, `get:${clientIp(c.req.raw)}`, 120, 60);
  if (!allowed) {
    return json({ error: "Rate limit exceeded" }, 429);
  }
  const server = await getServer(c.env.MCP2CLI, slug);
  if (!server) {
    return json({ error: "Unknown slug" }, 404);
  }
  try {
    const catalog = await catalogFor(c.env.MCP2CLI, slug, server, passthroughHeaders(c.req.raw));
    return text(renderToolSchema(findTool(catalog, c.req.param("name"))), 200, "application/json; charset=utf-8");
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 404);
  }
});

export default app;
