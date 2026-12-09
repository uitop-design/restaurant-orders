export const ORDER_STATUSES = ['NEW', 'COOKING', 'READY', 'SERVED', 'CANCELLED'] as const;

/** Tables are numbered 1..N in the dining room. */
export const MAX_TABLE_NUMBER = 40;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface ModifierOptionView {
  id: string;
  name: string;
  priceDeltaCents: number;
  isDefault: boolean;
}

export interface ModifierGroupView {
  id: string;
  name: string;
  selection: 'SINGLE' | 'MULTIPLE';
  required: boolean;
  maxSelected: number | null;
  options: ModifierOptionView[];
}

export interface MenuItemView {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  available: boolean;
  modifierGroups: ModifierGroupView[];
}

export interface CategoryView {
  id: string;
  name: string;
  slug: string;
  items: MenuItemView[];
}

export interface OrderItemModifierView {
  groupName: string;
  name: string;
  priceDeltaCents: number;
}

export interface OrderItemView {
  id: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  modifiers: OrderItemModifierView[];
}

export interface OrderView {
  id: string;
  ticketNumber: number;
  tableNumber: number;
  status: OrderStatus;
  note: string | null;
  subtotalCents: number;
  createdAt: string;
  cookingAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  cancelledAt: string | null;
  items: OrderItemView[];
}

export interface OrderEvent {
  type: 'order.created' | 'order.updated';
  order: OrderView;
}
