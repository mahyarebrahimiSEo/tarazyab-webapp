/**
 * Dual-Mode Store Adapter:
 * - Production: Real IORedis client with connection pooling, retries, and high-performance TTL
 * - Localhost / Fallback: Fast In-Memory TTL Map for zero-dependency development
 */

import Redis from "ioredis";
import { env } from "./env.config";

interface ICacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  del(key: string): Promise<void>;
  acquireLock(key: string, ttlMs?: number): Promise<boolean>;
  releaseLock(key: string): Promise<void>;
  getStats(): Promise<{ mode: string; activeKeys?: number; memoryEstimateKb?: number; status?: string }>;
}

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

class MemoryStore implements ICacheStore {
  private store = new Map<string, CacheEntry>();

  private cleanupIfExpired(key: string) {
    const item = this.store.get(key);
    if (item && item.expiresAt !== null && Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return item ?? null;
  }

  async get(key: string): Promise<string | null> {
    const entry = this.cleanupIfExpired(key);
    return entry ? entry.value : null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expiresAt });
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const current = await this.get(key);
    const next = current ? Number(current) + 1 : 1;
    await this.set(key, String(next), ttlSeconds);
    return next;
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async acquireLock(key: string, ttlMs = 2000): Promise<boolean> {
    const existing = this.cleanupIfExpired(key);
    if (existing) return false;
    this.store.set(key, { value: "1", expiresAt: Date.now() + ttlMs });
    return true;
  }

  async releaseLock(key: string): Promise<void> {
    this.store.delete(key);
  }

  async getStats() {
    const now = Date.now();
    let activeKeys = 0;
    for (const [k, v] of this.store.entries()) {
      if (v.expiresAt !== null && now > v.expiresAt) {
        this.store.delete(k);
      } else {
        activeKeys++;
      }
    }
    return {
      mode: "In-Memory Local Adapter (Redis-Compatible)",
      activeKeys,
      memoryEstimateKb: Math.max(12, Math.round(activeKeys * 0.4 + 12)),
    };
  }
}

class RedisStore implements ICacheStore {
  private client: Redis;

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 100, 3000),
      enableReadyCheck: true,
    });
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.set(key, value, "EX", ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const result = await this.client.incr(key);
    if (result === 1) {
      await this.client.expire(key, ttlSeconds);
    }
    return result;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async acquireLock(key: string, ttlMs = 2000): Promise<boolean> {
    const res = await this.client.set(`lock:${key}`, "1", "PX", ttlMs, "NX");
    return res === "OK";
  }

  async releaseLock(key: string): Promise<void> {
    await this.client.del(`lock:${key}`);
  }

  async getStats() {
    const info = await this.client.info("server");
    return {
      mode: "Active Production Redis Cluster",
      status: this.client.status,
      activeKeys: await this.client.dbsize(),
    };
  }
}

export const cacheStore: ICacheStore =
  env.REDIS_URL && env.REDIS_URL.startsWith("redis://")
    ? new RedisStore(env.REDIS_URL)
    : new MemoryStore();
