'use client';

import { useCallback, useMemo, useState } from 'react';
import { StreamBadge } from '@/components/StreamBadge';
import { useNow } from '@/hooks/use-now';
import { useOrderStream } from '@/hooks/use-order-stream';
import { formatClock, formatDuration } from '@/lib/dates';
import type { OrderStatus, OrderView } from '@/lib/types';
import {
  ACTION_LABEL,
  BOARD_STATUSES,
  NEXT_STATUS,
  PREVIOUS_STATUS,
  STATUS_LABEL,
  statusChangedAt,
} from '@/lib/workflow';

const WARN_AFTER_MS = 10 * 60_000;
const LATE_AFTER_MS = 20 * 60_000;

const ACCENT: Record<OrderStatus, string> = {
  NEW: 'border-sky-400',
  COOKING: 'border-amber-400',
  READY: 'border-emerald-400',
  SERVED: 'border-slate-600',
  CANCELLED: 'border-slate-600',
};

const BUTTON: Partial<Record<OrderStatus, string>> = {
  COOKING: 'bg-amber-400 text-slate-950 hover:bg-amber-300',
  READY: 'bg-emerald-400 text-slate-950 hover:bg-emerald-300',
  SERVED: 'bg-slate-200 text-slate-950 hover:bg-white',
};

function waitTone(order: OrderView, waitedMs: number | null): string {
  if (order.status === 'SERVED' || waitedMs === null) return 'text-slate-400';
  if (waitedMs >= LATE_AFTER_MS) return 'text-rose-400';
  if (waitedMs >= WARN_AFTER_MS) return 'text-amber-300';
  return 'text-slate-100';
}

interface TicketProps {
  order: OrderView;
  now: number | null;
  busy: boolean;
  onMove: (order: OrderView, to: OrderStatus) => void;
}

function TicketCard({ order, now, busy, onMove }: TicketProps) {
  const created = Date.parse(order.createdAt);
  const isServed = order.status === 'SERVED';
  const waitedMs = isServed
    ? Date.parse(order.servedAt ?? order.createdAt) - created
    : now === null
      ? null
      : now - created;
  const inStatusMs = now === null ? null : now - Date.parse(statusChangedAt(order));
  const next = NEXT_STATUS[order.status];
  const previous = PREVIOUS_STATUS[order.status];
  const late = !isServed && waitedMs !== null && waitedMs >= LATE_AFTER_MS;

  return (
    <article
      className={`rounded-lg border-l-4 bg-slate-900 p-3 shadow-lg shadow-black/20 ${ACCENT[order.status]} ${
        late ? 'ring-1 ring-rose-500/60' : ''
      } ${isServed ? 'opacity-70' : ''}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xl font-bold leading-none text-white">#{order.ticketNumber}</p>
          <p className="mt-1 text-sm text-slate-300">
            Table {order.tableNumber} · {formatClock(order.createdAt)}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`font-mono text-xl font-semibold tabular-nums ${waitTone(order, waitedMs)}`}
          >
            {waitedMs === null ? '--:--' : formatDuration(waitedMs)}
          </p>
          <p className="text-[11px] uppercase tracking-wide text-slate-500">
            {isServed
              ? `served ${formatClock(order.servedAt ?? order.createdAt)}`
              : `${STATUS_LABEL[order.status].toLowerCase()} ${
                  inStatusMs === null ? '' : formatDuration(inStatusMs)
                }`}
          </p>
        </div>
      </header>

      <ul className="mt-3 space-y-1.5 border-t border-slate-800 pt-2">
        {order.items.map((item) => (
          <li key={item.id} className="text-sm">
            <span className="font-semibold text-white">
              {item.quantity}× {item.name}
            </span>
            {item.modifiers.length > 0 && (
              <span className="block pl-5 text-xs text-slate-400">
                {item.modifiers.map((modifier) => modifier.name).join(', ')}
              </span>
            )}
          </li>
        ))}
      </ul>

      {order.note && (
        <p className="mt-2 rounded bg-amber-400/10 px-2 py-1 text-xs text-amber-200">
          {order.note}
        </p>
      )}

      {(next || previous || order.status === 'NEW') && (
        <footer className="mt-3 flex items-center gap-2">
          {next && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onMove(order, next)}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${BUTTON[next] ?? ''}`}
            >
              {ACTION_LABEL[next]}
            </button>
          )}
          {previous && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onMove(order, previous)}
              className="rounded-md px-2 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
            >
              Back
            </button>
          )}
          {order.status === 'NEW' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Cancel order #${order.ticketNumber}?`)) {
                  onMove(order, 'CANCELLED');
                }
              }}
              className="rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-800 hover:text-rose-300 disabled:opacity-50"
            >
              Cancel
            </button>
          )}
        </footer>
      )}
    </article>
  );
}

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
