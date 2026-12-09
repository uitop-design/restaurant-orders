'use client';

import { useEffect, useState } from 'react';
import { formatCents } from '@/lib/money';
import type { MenuItemView, ModifierGroupView } from '@/lib/types';
import { defaultSelection } from './cart';

interface Props {
  item: MenuItemView;
  onClose: () => void;
  onAdd: (optionIds: string[], quantity: number) => void;
}

function groupHint(group: ModifierGroupView): string {
  if (group.selection === 'SINGLE') return group.required ? 'Choose one' : 'Optional';
  return group.maxSelected ? `Up to ${group.maxSelected}` : 'Any';
}

export function ModifierDialog({ item, onClose, onAdd }: Props) {
  const [selected, setSelected] = useState<Record<string, string[]>>(() => defaultSelection(item));
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggle = (group: ModifierGroupView, optionId: string) => {
    setSelected((current) => {
      const picked = current[group.id] ?? [];
      if (group.selection === 'SINGLE') {
        const keep = picked.includes(optionId) && !group.required;
        return { ...current, [group.id]: keep ? [] : [optionId] };
      }
      if (picked.includes(optionId)) {
        return { ...current, [group.id]: picked.filter((id) => id !== optionId) };
      }
      if (group.maxSelected && picked.length >= group.maxSelected) return current;
      return { ...current, [group.id]: [...picked, optionId] };
    });
  };

  const optionIds = Object.values(selected).flat();
  const unitPrice =
    item.priceCents +
    item.modifierGroups
      .flatMap((group) => group.options)
      .filter((option) => optionIds.includes(option.id))
      .reduce((sum, option) => sum + option.priceDeltaCents, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
      />
      <section
        aria-label={`Customize ${item.name}`}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <h2 className="text-lg font-semibold">{item.name}</h2>
        <p className="mt-1 text-sm text-stone-500">{item.description}</p>

        {item.modifierGroups.map((group) => (
          <fieldset key={group.id} className="mt-5">
            <legend className="flex w-full items-baseline justify-between text-sm font-semibold">
              {group.name}
              <span className="ml-2 text-xs font-normal text-stone-400">{groupHint(group)}</span>
            </legend>
            <div className="mt-2 space-y-1">
              {group.options.map((option) => {
                const checked = (selected[group.id] ?? []).includes(option.id);
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-sm ${
                      checked ? 'border-orange-500 bg-orange-50' : 'border-stone-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type={group.selection === 'SINGLE' ? 'radio' : 'checkbox'}
                        name={group.id}
                        checked={checked}
                        onChange={() => toggle(group, option.id)}
                        className="accent-orange-600"
                      />
                      {option.name}
                    </span>
                    {option.priceDeltaCents !== 0 && (
                      <span className="text-stone-500">+{formatCents(option.priceDeltaCents)}</span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="mt-6 flex items-center gap-3">
          <div className="flex items-center rounded-lg border border-stone-200">
            <button
              type="button"
              className="px-3 py-2 text-lg"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              −
            </button>
            <span className="w-6 text-center tabular-nums">{quantity}</span>
            <button
              type="button"
              className="px-3 py-2 text-lg"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => onAdd(optionIds, quantity)}
            className="flex-1 rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700"
          >
            Add to order · {formatCents(unitPrice * quantity)}
          </button>
        </div>
      </section>
    </div>
  );
}
