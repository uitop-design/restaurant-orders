'use client';

import { useCallback, useMemo, useState } from 'react';
import { StreamBadge } from '@/components/StreamBadge';
import { useNow } from '@/hooks/use-now';
import { useOrderStream } from '@/hooks/use-order-stream';
import { formatClock } from '@/lib/dates';
import type { OrderStatus, OrderView } from '@/lib/types';
import { BOARD_STATUSES, STATUS_LABEL } from '@/lib/workflow';
import { TicketCard } from './TicketCard';

const SERVED_ON_BOARD = 8;

const HEADER_DOT: Record<(typeof BOARD_STATUSES)[number], string> = {
  NEW: 'bg-sky-400',
  COOKING: 'bg-amber-400',
  READY: 'bg-emerald-400',
  SERVED: 'bg-slate-500',
};

type OrderMap = Record<string, OrderView>;

const toMap = (orders: OrderView[]): OrderMap =>
  Object.fromEntries(orders.map((order) => [order.id, order]));

export function KitchenBoard({ initialOrders }: { initialOrders: OrderView[] }) {
  const [orders, setOrders] = useState<OrderMap>(() => toMap(initialOrders));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  const upsert = useCallback((order: OrderView) => {
    setOrders((current) => ({ ...current, [order.id]: order }));
  }, []);

  const reload = useCallback(async () => {
    const res = await fetch('/api/orders', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as { orders: OrderView[] };
    setOrders(toMap(data.orders));
  }, []);

  const stream = useOrderStream(upsert, { onReconnect: reload });

  const columns = useMemo(() => {
    const all = Object.values(orders);
    return BOARD_STATUSES.map((status) => {
      const inColumn = all.filter((order) => order.status === status);
      const tickets =
        status === 'SERVED'
          ? inColumn
              .sort((a, b) => (b.servedAt ?? '').localeCompare(a.servedAt ?? ''))
              .slice(0, SERVED_ON_BOARD)
          : inColumn.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return { status, tickets };
    });
  }, [orders]);

  const move = async (order: OrderView, to: OrderStatus) => {
    setBusyId(order.id);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: to }),
      });
      const data = (await res.json()) as { order?: OrderView; error?: { message: string } };
      if (res.ok && data.order) {
        upsert(data.order);
      } else {
        setError(data.error?.message ?? 'Could not update the ticket');
        if (res.status === 409) await reload();
      }
    } catch {
      setError('Network error, try again');
    } finally {
      setBusyId(null);
    }
  };

  const openCount = columns
    .filter((column) => column.status !== 'SERVED')
    .reduce((total, column) => total + column.tickets.length, 0);

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col px-5 py-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-baseline gap-4">
          <h1 className="text-2xl font-bold text-white">Kitchen</h1>
          <p className="text-sm text-slate-400">{openCount} open tickets</p>
        </div>
        <div className="flex items-center gap-5">
          {error && <p className="text-sm text-rose-300">{error}</p>}
          <StreamBadge state={stream} className="text-slate-300" />
          <p className="font-mono text-2xl font-semibold tabular-nums text-white">
            {now === null ? '--:--' : formatClock(now)}
          </p>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-4 gap-4">
        {columns.map((column) => (
          <section key={column.status} className="flex flex-col rounded-xl bg-slate-950/60 p-3">
            <h2 className="mb-3 flex items-center justify-between text-sm font-semibold uppercase tracking-wider text-slate-300">
              <span className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${HEADER_DOT[column.status]}`} />
                {STATUS_LABEL[column.status]}
              </span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                {column.tickets.length}
              </span>
            </h2>
            <div className="flex flex-col gap-3">
              {column.tickets.map((order) => (
                <TicketCard
                  key={order.id}
                  order={order}
                  now={now}
                  busy={busyId === order.id}
                  onMove={move}
                />
              ))}
              {column.tickets.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-600">No tickets</p>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
