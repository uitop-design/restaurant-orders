import { KEYS, redis } from './redis';
import type { OrderEvent } from './types';

/** Fans an order change out to every open kitchen display and guest status page. */
export async function publishOrderEvent(event: OrderEvent): Promise<void> {
  try {
    await redis.publish(KEYS.ordersChannel, JSON.stringify(event));
  } catch (err) {
    // The order is already saved; screens catch up on their next reconnect.
    console.error('order event publish failed', err);
  }
}

export function parseOrderEvent(raw: string): OrderEvent | null {
  try {
    const event = JSON.parse(raw) as OrderEvent;
    return event?.order?.id ? event : null;
  } catch {
    return null;
  }
}
