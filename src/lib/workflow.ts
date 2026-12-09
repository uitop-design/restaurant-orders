import type { OrderStatus, OrderView } from './types';

/**
 * Tickets move forward through the kitchen. A cook can step one column back
 * when something was moved by mistake; served and cancelled orders are final.
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  NEW: ['COOKING', 'CANCELLED'],
  COOKING: ['READY', 'NEW'],
  READY: ['SERVED', 'COOKING'],
  SERVED: [],
  CANCELLED: [],
};

export const BOARD_STATUSES = ['NEW', 'COOKING', 'READY', 'SERVED'] as const;
export const ACTIVE_STATUSES = ['NEW', 'COOKING', 'READY'] as const;

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  NEW: 'COOKING',
  COOKING: 'READY',
  READY: 'SERVED',
};

export const PREVIOUS_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  COOKING: 'NEW',
  READY: 'COOKING',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  NEW: 'New',
  COOKING: 'Cooking',
  READY: 'Ready',
  SERVED: 'Served',
  CANCELLED: 'Cancelled',
};

export const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  COOKING: 'Start cooking',
  READY: 'Mark ready',
  SERVED: 'Served',
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

type StatusTimestamps = {
  cookingAt?: Date | null;
  readyAt?: Date | null;
  servedAt?: Date | null;
  cancelledAt?: Date | null;
};

const TIMESTAMP_FIELD = {
  COOKING: 'cookingAt',
  READY: 'readyAt',
  SERVED: 'servedAt',
  CANCELLED: 'cancelledAt',
} as const satisfies Partial<Record<OrderStatus, keyof StatusTimestamps>>;

function fieldFor(status: OrderStatus): keyof StatusTimestamps | null {
  return status === 'NEW' ? null : TIMESTAMP_FIELD[status];
}

/** Stamps the time a ticket entered its new column, or clears it when the ticket is moved back. */
export function timestampPatch(from: OrderStatus, to: OrderStatus, now: Date): StatusTimestamps {
  const isStepBack = PREVIOUS_STATUS[from] === to;
  const field = isStepBack ? fieldFor(from) : fieldFor(to);
  if (!field) return {};
  return { [field]: isStepBack ? null : now };
}

/** When the ticket entered its current column. */
export function statusChangedAt(order: OrderView): string {
  switch (order.status) {
    case 'COOKING':
      return order.cookingAt ?? order.createdAt;
    case 'READY':
      return order.readyAt ?? order.createdAt;
    case 'SERVED':
      return order.servedAt ?? order.createdAt;
    case 'CANCELLED':
      return order.cancelledAt ?? order.createdAt;
    default:
      return order.createdAt;
  }
}
