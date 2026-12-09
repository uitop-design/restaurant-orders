import { Redis } from 'ioredis';

const url = process.env.REDIS_URL ?? 'redis://localhost:6379';

const globalForRedis = globalThis as unknown as { redis?: Redis };

/** Shared connection for commands and publishing. */
export const redis = globalForRedis.redis ?? new Redis(url, { maxRetriesPerRequest: 2 });

if (process.env.NODE_ENV !== 'production') globalForRedis.redis = redis;

/** A connection in subscriber mode cannot run other commands, so every stream gets its own. */
export function createSubscriber(): Redis {
  return new Redis(url, { maxRetriesPerRequest: null });
}

export const KEYS = {
  ordersChannel: 'orders:events',
  menuCache: 'menu:v1',
  ticketCounter: (serviceDate: string) => `orders:ticket:${serviceDate}`,
} as const;
