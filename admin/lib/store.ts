/**
 * Tiny key-value store. Production: Upstash Redis over REST (Vercel KV / Upstash
 * integration sets UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN).
 * Tests: in-memory.
 */
export interface Store {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  incrby(key: string, by: number, ttlSeconds?: number): Promise<number>;
  lpush(key: string, value: unknown, keep?: number): Promise<void>;
  lrange<T = unknown>(key: string, start: number, stop: number): Promise<T[]>;
}

export class MemoryStore implements Store {
  private data = new Map<string, unknown>();
  async get<T>(key: string) { return (this.data.has(key) ? structuredClone(this.data.get(key)) : null) as T | null; }
  async set(key: string, value: unknown) { this.data.set(key, structuredClone(value)); }
  async del(key: string) { this.data.delete(key); }
  async incrby(key: string, by: number) { const v = Number(this.data.get(key) ?? 0) + by; this.data.set(key, v); return v; }
  async lpush(key: string, value: unknown, keep = 200) {
    const list = (this.data.get(key) as unknown[] | undefined) ?? [];
    list.unshift(structuredClone(value)); this.data.set(key, list.slice(0, keep));
  }
  async lrange<T>(key: string, start: number, stop: number) {
    const list = (this.data.get(key) as T[] | undefined) ?? [];
    return structuredClone(list.slice(start, stop < 0 ? undefined : stop + 1));
  }
}

export class UpstashStore implements Store {
  constructor(private url: string, private token: string) {}
  private async cmd(...args: (string | number)[]) {
    const res = await fetch(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`store ${args[0]} failed: ${res.status}`);
    return ((await res.json()) as { result: unknown }).result;
  }
  async get<T>(key: string) { const r = await this.cmd("GET", key); return r == null ? null : (JSON.parse(String(r)) as T); }
  async set(key: string, value: unknown, ttl?: number) {
    if (ttl) await this.cmd("SET", key, JSON.stringify(value), "EX", ttl); else await this.cmd("SET", key, JSON.stringify(value));
  }
  async del(key: string) { await this.cmd("DEL", key); }
  async incrby(key: string, by: number, ttl?: number) {
    const v = Number(await this.cmd("INCRBY", key, by));
    if (ttl && v === by) await this.cmd("EXPIRE", key, ttl);
    return v;
  }
  async lpush(key: string, value: unknown, keep = 200) { await this.cmd("LPUSH", key, JSON.stringify(value)); await this.cmd("LTRIM", key, 0, keep - 1); }
  async lrange<T>(key: string, start: number, stop: number) {
    const r = (await this.cmd("LRANGE", key, start, stop)) as string[];
    return r.map((x) => JSON.parse(x) as T);
  }
}

let cached: Store | null = null;
export function getStore(): Store {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Store is not configured (UPSTASH_REDIS_REST_URL / _TOKEN)");
  cached = new UpstashStore(url, token);
  return cached;
}
export function setStoreForTests(s: Store) { cached = s; }
