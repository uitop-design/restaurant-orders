'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { StreamBadge } from '@/components/StreamBadge';
import { useOrderStream } from '@/hooks/use-order-stream';
import { formatClock } from '@/lib/dates';
import { formatCents } from '@/lib/money';
import type { OrderStatus, OrderView } from '@/lib/types';

const STEPS: { status: OrderStatus; title: string; text: string }[] = [
  { status: 'NEW', title: 'Received', text: 'The kitchen has your order.' },
  { status: 'COOKING', title: 'Cooking', text: 'Your food is being prepared.' },
  { status: 'READY', title: 'Ready', text: 'On its way to your table.' },
  { status: 'SERVED', title: 'Served', text: 'Enjoy your meal!' },
];

function stepTime(order: OrderView, status: OrderStatus): string | null {
  const value = {
    NEW: order.createdAt,
    COOKING: order.cookingAt,
    READY: order.readyAt,
    SERVED: order.servedAt,
    CANCELLED: order.cancelledAt,
  }[status];
  return value ? formatClock(value) : null;
}

export function OrderTracker({ initialOrder }: { initialOrder: OrderView }) {
  const [order, setOrder] = useState(initialOrder);

  const reload = useCallback(async () => {
    const res = await fetch(`/api/orders/${initialOrder.id}`, { cache: 'no-store' });
    if (res.ok) setOrder(((await res.json()) as { order: OrderView }).order);
  }, [initialOrder.id]);

  const stream = useOrderStream(setOrder, { orderId: initialOrder.id, onReconnect: reload });
  const currentIndex = STEPS.findIndex((step) => step.status === order.status);

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-stone-500">Table {order.tableNumber}</p>
          <h1 className="text-3xl font-bold">Order #{order.ticketNumber}</h1>
        </div>
        <StreamBadge state={stream} className="mt-2 text-stone-500" />
      </div>

      {order.status === 'CANCELLED' ? (
        <p className="mt-6 rounded-xl bg-rose-50 p-4 text-rose-700">
          This order was cancelled. Please ask a member of staff for help.
        </p>
      ) : (
        <ol className="mt-6 space-y-3">
          {STEPS.map((step, index) => {
            const done = index <= currentIndex;
            const current = index === currentIndex;
            return (
              <li
                key={step.status}
                className={`flex items-center gap-4 rounded-xl border p-4 ${
                  current ? 'border-orange-400 bg-orange-50' : 'border-stone-200 bg-white'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    done ? 'bg-orange-600 text-white' : 'bg-stone-100 text-stone-400'
                  }`}
                >
                  {index + 1}
                </span>
                <div className="flex-1">
                  <p className={`font-medium ${done ? '' : 'text-stone-400'}`}>{step.title}</p>
                  {current && <p className="text-sm text-stone-600">{step.text}</p>}
                </div>
                <span className="text-sm tabular-nums text-stone-500">
                  {stepTime(order, step.status)}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mt-8 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold">Items</h2>
        <ul className="mt-3 divide-y divide-stone-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-2 text-sm">
              <div>
                <p>
                  {item.quantity}× {item.name}
                </p>
                {item.modifiers.length > 0 && (
                  <p className="text-xs text-stone-500">
                    {item.modifiers.map((modifier) => modifier.name).join(', ')}
                  </p>
                )}
              </div>
              <span className="tabular-nums">{formatCents(item.lineTotalCents)}</span>
            </li>
          ))}
        </ul>
        {order.note && <p className="mt-3 text-sm text-stone-500">Note: {order.note}</p>}
        <p className="mt-3 flex justify-between border-t border-stone-100 pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatCents(order.subtotalCents)}</span>
        </p>
      </section>

      <Link
        href={`/?table=${order.tableNumber}`}
        className="mt-6 inline-block text-sm text-orange-700 hover:underline"
      >
        Order something else
      </Link>
    </div>
  );
}
