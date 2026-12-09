import type { Prisma } from '@prisma/client';
import { ApiError } from './errors';
import type { OrderItemModifierView } from './types';

export type PricedMenuItem = Prisma.MenuItemGetPayload<{
  include: { modifierGroups: { include: { options: true } } };
}>;

export interface PricedLine {
  unitPriceCents: number;
  modifiers: OrderItemModifierView[];
}

/**
 * Prices one cart line on the server: base price plus every chosen option.
 * Client-side totals are only a preview, this is what the guest pays.
 */
export function priceLine(item: PricedMenuItem, optionIds: string[]): PricedLine {
  const wanted = new Set(optionIds);
  const modifiers: OrderItemModifierView[] = [];
  let unitPriceCents = item.priceCents;
  let matched = 0;

  const groups = [...item.modifierGroups].sort((a, b) => a.position - b.position);
  for (const group of groups) {
    const picked = group.options
      .filter((option) => wanted.has(option.id))
      .sort((a, b) => a.position - b.position);
    matched += picked.length;

    if (group.required && picked.length === 0) {
      throw new ApiError(
        422,
        'OPTION_REQUIRED',
        `Choose ${group.name.toLowerCase()} for ${item.name}`,
      );
    }
    const limit = group.selection === 'SINGLE' ? 1 : group.maxSelected;
    if (limit !== null && picked.length > limit) {
      throw new ApiError(
        422,
        'TOO_MANY_OPTIONS',
        `${item.name}: pick at most ${limit} for ${group.name.toLowerCase()}`,
      );
    }
    for (const option of picked) {
      unitPriceCents += option.priceDeltaCents;
      modifiers.push({
        groupName: group.name,
        name: option.name,
        priceDeltaCents: option.priceDeltaCents,
      });
    }
  }

  if (matched !== wanted.size) {
    throw new ApiError(422, 'INVALID_OPTION', `Some options do not belong to ${item.name}`);
  }

  return { unitPriceCents, modifiers };
}
