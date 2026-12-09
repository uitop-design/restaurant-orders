'use client';

import { type FormEvent, useState } from 'react';
import { formatCents } from '@/lib/money';
import { MAX_TABLE_NUMBER, type OrderView } from '@/lib/types';
import type { CartLine } from './cart';

interface Props {
  lines: CartLine[];
  initialTable: string;
  onQuantity: (key: string, quantity: number) => void;
  onPlaced: (order: OrderView) => void;
}

export function CartPanel({ lines, initialTable, onQuantity, onPlaced }: Props) {
  const [table, setTable] = useState(initialTable);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const subtotal = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const tableNumber = Number(table);
    if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > MAX_TABLE_NUMBER) {
      setError(`Enter a table number from 1 to ${MAX_TABLE_NUMBER}`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNumber,
          note: note.trim() || undefined,
          items: lines.map((line) => ({
            menuItemId: line.menuItemId,
            quantity: line.quantity,
            optionIds: line.optionIds,
          })),
        }),
      });
      const data = (await res.json()) as { order?: OrderView; error?: { message: string } };
      if (!res.ok || !data.order) {
        setError(data.error?.message ?? 'Could not place the order');
        return;
      }
      onPlaced(data.order);
    } catch {
      setError('Network error, please try again');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
      <h2 className="flex items-baseline justify-between text-lg font-semibold">
        Your order
        <span className="text-sm font-normal text-stone-400">{count} items</span>
      </h2>

      {lines.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-400">
          Pick something from the menu to get started.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-stone-100">
          {lines.map((line) => (
            <li key={line.key} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{line.name}</p>
                {line.optionLabels.length > 0 && (
                  <p className="text-xs text-stone-500">{line.optionLabels.join(', ')}</p>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    aria-label={`One less ${line.name}`}
                    className="h-6 w-6 rounded-full border border-stone-200 leading-none"
                    onClick={() => onQuantity(line.key, line.quantity - 1)}
                  >
                    −
                  </button>
                  <span className="tabular-nums">{line.quantity}</span>
                  <button
                    type="button"
                    aria-label={`One more ${line.name}`}
                    className="h-6 w-6 rounded-full border border-stone-200 leading-none"
                    onClick={() => onQuantity(line.key, line.quantity + 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <p className="text-sm font-medium tabular-nums">
                {formatCents(line.unitPriceCents * line.quantity)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-4 space-y-3 border-t border-stone-100 pt-4">
        <div className="flex items-center justify-between text-base font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatCents(subtotal)}</span>
        </div>
        <label className="block text-sm">
          <span className="font-medium">Table number</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_TABLE_NUMBER}
            value={table}
            onChange={(event) => setTable(event.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            placeholder="e.g. 12"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium">Note for the kitchen</span>
          <textarea
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
            placeholder="Allergies, no onions..."
          />
        </label>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={lines.length === 0 || submitting}
          className="w-full rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          {submitting ? 'Sending to kitchen...' : 'Place order'}
        </button>
      </form>
    </aside>
  );
}
