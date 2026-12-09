import { prisma } from './prisma';
import { KEYS, redis } from './redis';

const COUNTER_TTL_SECONDS = 60 * 60 * 48;

/**
 * Daily ticket numbers (#1, #2, ...) handed out by a Redis counter.
 * If the counter is missing (first order of the day, flushed Redis) it is
 * primed from the highest number already stored for that day.
 */
export async function nextTicketNumber(serviceDate: string): Promise<number> {
  const key = KEYS.ticketCounter(serviceDate);
  if (!(await redis.exists(key))) {
    const last = await prisma.order.aggregate({
      where: { serviceDate },
      _max: { ticketNumber: true },
    });
    await redis.set(key, last._max.ticketNumber ?? 0, 'EX', COUNTER_TTL_SECONDS, 'NX');
  }
  return redis.incr(key);
}
