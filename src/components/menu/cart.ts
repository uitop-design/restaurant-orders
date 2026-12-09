import type { MenuItemView } from '@/lib/types';

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  optionIds: string[];
  optionLabels: string[];
  unitPriceCents: number;
  quantity: number;
}

export const CART_STORAGE_KEY = 'restaurant-orders:cart';

/** Preview price for the cart; the server prices the order again on checkout. */
export function buildCartLine(item: MenuItemView, optionIds: string[], quantity: number): CartLine {
  const chosen = new Set(optionIds);
  const options = item.modifierGroups.flatMap((group) =>
    group.options.filter((option) => chosen.has(option.id)),
  );
  const sortedIds = options.map((option) => option.id).sort();
  return {
    key: [item.id, ...sortedIds].join(':'),
    menuItemId: item.id,
    name: item.name,
    optionIds: sortedIds,
    optionLabels: options.map((option) => option.name),
    unitPriceCents: item.priceCents + options.reduce((sum, o) => sum + o.priceDeltaCents, 0),
    quantity,
  };
}

export function defaultSelection(item: MenuItemView): Record<string, string[]> {
  return Object.fromEntries(
    item.modifierGroups.map((group) => {
      const defaults = group.options.filter((option) => option.isDefault).map((o) => o.id);
      if (defaults.length === 0 && group.required && group.options[0]) {
        return [group.id, [group.options[0].id]];
      }
      return [group.id, group.selection === 'SINGLE' ? defaults.slice(0, 1) : defaults];
    }),
  );
}
