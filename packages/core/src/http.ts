import {
  Client,
  SSEClientTransport,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type { ConnectHttpOptions } from "./types.js";

const CLIENT_INFO = { name: "mcp2cli", version: "0.1.0" };

async function connectWith(
  createTransport: () => StreamableHTTPClientTransport | SSEClientTransport,
): Promise<Client> {
  const client = new Client(CLIENT_INFO);
  try {
    await client.connect(createTransport());
    return client;
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

export async function connectHttp(url: string, options: ConnectHttpOptions = {}): Promise<Client> {
  const requestInit: RequestInit | undefined = options.headers
    ? { headers: options.headers }
    : undefined;
  const transportOptions = {
    requestInit,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  };

  try {
    return await connectWith(
      () => new StreamableHTTPClientTransport(new URL(url), transportOptions),
    );
  } catch (streamError) {
    try {
      return await connectWith(() => new SSEClientTransport(new URL(url), transportOptions));
    } catch (sseError) {
      const streamMsg = streamError instanceof Error ? streamError.message : String(streamError);
      const sseMsg = sseError instanceof Error ? sseError.message : String(sseError);
      throw new Error(`Failed to connect to MCP at ${url} (streamable HTTP: ${streamMsg}; SSE: ${sseMsg})`);
    }
  }
}

export async function withHttpClient<T>(
  url: string,
  options: ConnectHttpOptions,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = await connectHttp(url, options);
  try {
    return await fn(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}
