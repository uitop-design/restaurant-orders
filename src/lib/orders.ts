import type { Prisma } from '@prisma/client';
import { toServiceDate } from './dates';
import { ApiError, notFound } from './errors';
import { publishOrderEvent } from './events';
import { sumCents } from './money';
import { type PricedMenuItem, priceLine } from './pricing';
import { prisma } from './prisma';
import { nextTicketNumber } from './tickets';
import type { OrderStatus, OrderView } from './types';
import type { CreateOrderInput } from './validation';
import { ACTIVE_STATUSES, canTransition, STATUS_LABEL, timestampPatch } from './workflow';

/** How many served tickets stay visible in the last kitchen column. */
export const SERVED_ON_BOARD = 8;

const orderInclude = {
  items: { orderBy: { position: 'asc' }, include: { modifiers: true } },
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toOrderView(order: OrderRecord): OrderView {
  return {
    id: order.id,
    ticketNumber: order.ticketNumber,
    tableNumber: order.tableNumber,
    status: order.status,
    note: order.note,
    subtotalCents: order.subtotalCents,
    createdAt: order.createdAt.toISOString(),
    cookingAt: iso(order.cookingAt),
    readyAt: iso(order.readyAt),
    servedAt: iso(order.servedAt),
    cancelledAt: iso(order.cancelledAt),
    items: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
      modifiers: item.modifiers.map((modifier) => ({
        groupName: modifier.groupName,
        name: modifier.name,
        priceDeltaCents: modifier.priceDeltaCents,
      })),
    })),
  };
}

async function loadMenuItems(ids: string[]): Promise<Map<string, PricedMenuItem>> {
  const items = await prisma.menuItem.findMany({
    where: { id: { in: ids } },
    include: { modifierGroups: { include: { options: true } } },
  });
  return new Map(items.map((item) => [item.id, item]));
}

export async function createOrder(input: CreateOrderInput): Promise<OrderView> {
  const menuItems = await loadMenuItems([...new Set(input.items.map((line) => line.menuItemId))]);

  const lines = input.items.map((line, position) => {
    const item = menuItems.get(line.menuItemId);
    if (!item) throw notFound('Menu item');
    if (!item.available) {
      throw new ApiError(409, 'ITEM_UNAVAILABLE', `${item.name} is not available right now`);
    }
    const priced = priceLine(item, line.optionIds);
    return {
      menuItemId: item.id,
      position,
      name: item.name,
      quantity: line.quantity,
      unitPriceCents: priced.unitPriceCents,
      lineTotalCents: priced.unitPriceCents * line.quantity,
      modifiers: { create: priced.modifiers },
    };
  });

  const now = new Date();
  const serviceDate = toServiceDate(now);
  const ticketNumber = await nextTicketNumber(serviceDate);

  const order = await prisma.order.create({
    data: {
      serviceDate,
      ticketNumber,
      tableNumber: input.tableNumber,
      note: input.note || null,
      subtotalCents: sumCents(lines.map((line) => line.lineTotalCents)),
      createdAt: now,
      items: { create: lines },
    },
    include: orderInclude,
  });

  const view = toOrderView(order);
  await publishOrderEvent({ type: 'order.created', order: view });
  return view;
}

export async function getOrder(id: string): Promise<OrderView | null> {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  return order ? toOrderView(order) : null;
}

/** Everything still in the kitchen, oldest first, plus the most recently served tickets. */
export async function getKitchenBoard(): Promise<OrderView[]> {
  const [active, served] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: [...ACTIVE_STATUSES] } },
      orderBy: { createdAt: 'asc' },
      include: orderInclude,
    }),
    prisma.order.findMany({
      where: { status: 'SERVED' },
      orderBy: { servedAt: 'desc' },
      take: SERVED_ON_BOARD,
      include: orderInclude,
    }),
  ]);
  return [...active, ...served].map(toOrderView);
}

export async function changeOrderStatus(id: string, to: OrderStatus): Promise<OrderView> {
  const current = await prisma.order.findUnique({ where: { id }, select: { status: true } });
  if (!current) throw notFound('Order');
  if (!canTransition(current.status, to)) {
    throw new ApiError(
      409,
      'INVALID_TRANSITION',
      `Cannot move a ${STATUS_LABEL[current.status].toLowerCase()} order to ${STATUS_LABEL[to].toLowerCase()}`,
    );
  }

  // Guarded by the status we just read, so two screens tapping at once cannot both win.
  const result = await prisma.order.updateMany({
    where: { id, status: current.status },
    data: { status: to, ...timestampPatch(current.status, to, new Date()) },
  });
  if (result.count === 0) {
    throw new ApiError(409, 'STATUS_CONFLICT', 'Order was just updated on another screen');
  }

  const order = await prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
  const view = toOrderView(order);
  await publishOrderEvent({ type: 'order.updated', order: view });
  return view;
}
