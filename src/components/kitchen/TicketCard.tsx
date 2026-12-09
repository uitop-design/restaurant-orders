import { formatClock, formatDuration } from '@/lib/dates';
import type { OrderStatus, OrderView } from '@/lib/types';
import {
  ACTION_LABEL,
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

interface Props {
  order: OrderView;
  now: number | null;
  busy: boolean;
  onMove: (order: OrderView, to: OrderStatus) => void;
}

export function TicketCard({ order, now, busy, onMove }: Props) {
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
