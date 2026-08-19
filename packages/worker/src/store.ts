export type StoredServer = {
  url: string;
  catalog?: unknown;
  catalogFetchedAt?: number;
  createdAt: number;
};

export const CATALOG_TTL_MS = 10 * 60 * 1000;

export async function rateLimit(
  kv: KVNamespace,
  key: string,
  limit: number,
  windowSec: number,
): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 1000 / windowSec);
  const id = `rl:${key}:${bucket}`;
  const current = Number((await kv.get(id)) ?? "0");
  if (current >= limit) {
    return false;
  }
  await kv.put(id, String(current + 1), { expirationTtl: windowSec * 2 });
  return true;
}

export async function getServer(kv: KVNamespace, slug: string): Promise<StoredServer | null> {
  const raw = await kv.get(`s:${slug}`);
  if (!raw) {
    return null;
  }
  return JSON.parse(raw) as StoredServer;
}

export async function putServer(kv: KVNamespace, slug: string, server: StoredServer): Promise<void> {
  await kv.put(`s:${slug}`, JSON.stringify(server));
}
