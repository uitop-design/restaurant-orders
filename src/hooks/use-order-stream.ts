'use client';

import { useEffect, useRef, useState } from 'react';
import type { OrderEvent, OrderView } from '@/lib/types';

export type StreamState = 'connecting' | 'live' | 'offline';

interface Options {
  /** Only receive changes for this order. */
  orderId?: string;
  /** Called when the connection comes back after a drop, to reload anything missed meanwhile. */
  onReconnect?: () => void;
}

export function useOrderStream(
  onOrder: (order: OrderView) => void,
  { orderId, onReconnect }: Options = {},
): StreamState {
  const [state, setState] = useState<StreamState>('connecting');
  const onOrderRef = useRef(onOrder);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onOrderRef.current = onOrder;
    onReconnectRef.current = onReconnect;
  });

  useEffect(() => {
    const url = orderId
      ? `/api/orders/stream?orderId=${encodeURIComponent(orderId)}`
      : '/api/orders/stream';
    const source = new EventSource(url);
    let dropped = false;

    source.onopen = () => {
      setState('live');
      if (dropped) onReconnectRef.current?.();
      dropped = false;
    };
    source.onerror = () => {
      setState('offline');
      dropped = true;
    };
    source.addEventListener('order', (message: MessageEvent<string>) => {
      try {
        const event = JSON.parse(message.data) as OrderEvent;
        onOrderRef.current(event.order);
      } catch {
        // ignore malformed frames
      }
    });

    return () => source.close();
  }, [orderId]);

  return state;
}
