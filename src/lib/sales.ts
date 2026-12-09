import { prisma } from './prisma';

export interface SalesLine {
  name: string;
  quantity: number;
  revenueCents: number;
}

export interface HourBucket {
  hour: number;
  orderCount: number;
  revenueCents: number;
}

export interface DailySales {
  date: string;
  orderCount: number;
  cancelledCount: number;
  openCount: number;
  revenueCents: number;
  averageTicketCents: number;
  itemsSold: number;
  averagePrepMinutes: number | null;
  topItems: SalesLine[];
  byCategory: SalesLine[];
  byHour: HourBucket[];
}

export interface DaySummary {
  date: string;
  orderCount: number;
  revenueCents: number;
}

function addTo(map: Map<string, SalesLine>, name: string, quantity: number, revenueCents: number) {
  const line = map.get(name) ?? { name, quantity: 0, revenueCents: 0 };
  line.quantity += quantity;
  line.revenueCents += revenueCents;
  map.set(name, line);
}

const byRevenue = (a: SalesLine, b: SalesLine) =>
  b.revenueCents - a.revenueCents || b.quantity - a.quantity;

/**
 * Sales for one service day. Every order that was not cancelled counts as a sale,
 * including tickets still in the kitchen.
 */
export async function getDailySales(date: string): Promise<DailySales> {
  const orders = await prisma.order.findMany({
    where: { serviceDate: date },
    include: {
      items: { include: { menuItem: { select: { category: { select: { name: true } } } } } },
    },
  });

  const sold = orders.filter((order) => order.status !== 'CANCELLED');
  const items = new Map<string, SalesLine>();
  const categories = new Map<string, SalesLine>();
  const hours = new Map<number, HourBucket>();
  let revenueCents = 0;
  let itemsSold = 0;
  let prepTotalMs = 0;
  let prepCount = 0;

  for (const order of sold) {
    revenueCents += order.subtotalCents;
    const hour = order.createdAt.getHours();
    const bucket = hours.get(hour) ?? { hour, orderCount: 0, revenueCents: 0 };
    bucket.orderCount += 1;
    bucket.revenueCents += order.subtotalCents;
    hours.set(hour, bucket);

    if (order.readyAt) {
      prepTotalMs += order.readyAt.getTime() - order.createdAt.getTime();
      prepCount += 1;
    }
    for (const item of order.items) {
      itemsSold += item.quantity;
      addTo(items, item.name, item.quantity, item.lineTotalCents);
      addTo(
        categories,
        item.menuItem?.category.name ?? 'Removed items',
        item.quantity,
        item.lineTotalCents,
      );
    }
  }

  return {
    date,
    orderCount: sold.length,
    cancelledCount: orders.length - sold.length,
    openCount: sold.filter((order) => order.status !== 'SERVED').length,
    revenueCents,
    averageTicketCents: sold.length ? Math.round(revenueCents / sold.length) : 0,
    itemsSold,
    averagePrepMinutes: prepCount ? Math.round(prepTotalMs / prepCount / 60000) : null,
    topItems: [...items.values()].sort(byRevenue).slice(0, 8),
    byCategory: [...categories.values()].sort(byRevenue),
    byHour: [...hours.values()].sort((a, b) => a.hour - b.hour),
  };
}

/** Revenue for the latest days that had orders, newest first. */
export async function getRecentDays(limit = 7): Promise<DaySummary[]> {
  const rows = await prisma.order.groupBy({
    by: ['serviceDate'],
    where: { status: { not: 'CANCELLED' } },
    _count: { _all: true },
    _sum: { subtotalCents: true },
    orderBy: { serviceDate: 'desc' },
    take: limit,
  });
  return rows.map((row) => ({
    date: row.serviceDate,
    orderCount: row._count._all,
    revenueCents: row._sum.subtotalCents ?? 0,
  }));
}
