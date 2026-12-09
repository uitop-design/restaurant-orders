import { type OrderStatus, PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { type PricedMenuItem, priceLine } from '../src/lib/pricing';
import { MENU } from './menu';

const prisma = new PrismaClient();

/**
 * Demo data is anchored to this service day. Kitchen tickets still in progress
 * were placed shortly before 13:06 local time on that day.
 */
const SERVICE_DAY = '2026-12-09';
const UTC_OFFSET = '+02:00';
const HISTORY_DAYS = 6;
const TABLES = 24;

// Small deterministic PRNG so every seed run produces the same restaurant day.
let state = 20261209;
function random(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const chance = (p: number) => random() < p;

function shiftDay(day: string, offset: number): string {
  const date = new Date(`${day}T12:00:00${UTC_OFFSET}`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function at(day: string, time: string): Date {
  const [h, m, s = '00'] = time.split(':');
  return new Date(`${day}T${h.padStart(2, '0')}:${m}:${s}${UTC_OFFSET}`);
}

const addMinutes = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60_000);

interface LineSpec {
  item: PricedMenuItem;
  quantity: number;
  optionIds: string[];
}

interface OrderSpec {
  serviceDate: string;
  tableNumber: number;
  status: OrderStatus;
  note?: string;
  createdAt: Date;
  cookingAt?: Date;
  readyAt?: Date;
  servedAt?: Date;
  cancelledAt?: Date;
  lines: LineSpec[];
}

async function seedMenu(): Promise<Map<string, PricedMenuItem>> {
  for (const [categoryIndex, category] of MENU.entries()) {
    await prisma.category.create({
      data: {
        name: category.name,
        slug: category.slug,
        position: categoryIndex,
        items: {
          create: category.items.map((item, itemIndex) => ({
            name: item.name,
            description: item.description,
            priceCents: item.price,
            available: item.available ?? true,
            position: itemIndex,
            modifierGroups: {
              create: (item.groups ?? []).map((group, groupIndex) => ({
                name: group.name,
                selection: group.selection,
                required: group.required ?? false,
                maxSelected: group.maxSelected ?? null,
                position: groupIndex,
                options: {
                  create: group.options.map((option, optionIndex) => ({
                    name: option.name,
                    priceDeltaCents: option.delta ?? 0,
                    isDefault: option.isDefault ?? false,
                    position: optionIndex,
                  })),
                },
              })),
            },
          })),
        },
      },
    });
  }
  const items = await prisma.menuItem.findMany({
    include: { modifierGroups: { include: { options: true } } },
  });
  return new Map(items.map((item) => [item.name, item]));
}

function randomOptions(item: PricedMenuItem): string[] {
  const ids: string[] = [];
  for (const group of item.modifierGroups) {
    const options = [...group.options].sort((a, b) => a.position - b.position);
    if (group.selection === 'SINGLE') {
      const fallback = options.find((o) => o.isDefault) ?? options[0];
      if (group.required) {
        ids.push(chance(0.65) ? fallback.id : options[between(0, options.length - 1)].id);
      } else if (chance(0.3)) {
        ids.push(options[between(0, options.length - 1)].id);
      }
    } else {
      const limit = group.maxSelected ?? options.length;
      for (const option of options) {
        if (
          ids.length < 20 &&
          chance(0.18) &&
          options.filter((o) => ids.includes(o.id)).length < limit
        ) {
          ids.push(option.id);
        }
      }
    }
  }
  return ids;
}

function randomLines(menu: Map<string, PricedMenuItem>, hour: number): LineSpec[] {
  const weights = new Map(MENU.flatMap((c) => c.items).map((i) => [i.name, i.weight ?? 1]));
  const breakfast = new Set(MENU.find((c) => c.slug === 'breakfast')?.items.map((i) => i.name));
  const pool = [...menu.values()].filter(
    (item) => item.available && (hour < 12 || !breakfast.has(item.name)),
  );
  const total = pool.reduce((sum, item) => sum + (weights.get(item.name) ?? 1), 0);
  const pick = () => {
    let roll = random() * total;
    for (const item of pool) {
      roll -= weights.get(item.name) ?? 1;
      if (roll <= 0) return item;
    }
    return pool[pool.length - 1];
  };

  const lines: LineSpec[] = [];
  const count = between(1, 4);
  for (let i = 0; i < count; i++) {
    const item = pick();
    if (lines.some((line) => line.item.id === item.id)) continue;
    lines.push({
      item,
      quantity: chance(0.75) ? 1 : between(2, 3),
      optionIds: randomOptions(item),
    });
  }
  return lines;
}

/** A finished order: cooked, served, or occasionally cancelled before cooking. */
function finishedOrder(
  menu: Map<string, PricedMenuItem>,
  serviceDate: string,
  createdAt: Date,
): OrderSpec {
  const lines = randomLines(menu, Number(createdAt.toISOString().slice(11, 13)) + 2);
  const base = { serviceDate, tableNumber: between(1, TABLES), createdAt, lines };
  if (chance(0.04)) {
    return { ...base, status: 'CANCELLED', cancelledAt: addMinutes(createdAt, between(1, 4)) };
  }
  const cookingAt = addMinutes(createdAt, between(1, 4) + random());
  const readyAt = addMinutes(cookingAt, between(6, 16) + random());
  const servedAt = addMinutes(readyAt, between(1, 4) + random());
  return { ...base, status: 'SERVED', cookingAt, readyAt, servedAt };
}

function line(
  menu: Map<string, PricedMenuItem>,
  name: string,
  quantity: number,
  options: string[] = [],
): LineSpec {
  const item = menu.get(name);
  if (!item) throw new Error(`Unknown menu item ${name}`);
  const all = item.modifierGroups.flatMap((group) => group.options);
  const optionIds = item.modifierGroups.flatMap((group) => {
    const named = group.options.filter((o) => options.includes(o.name));
    if (named.length > 0 || !group.required) return named.map((o) => o.id);
    return [(group.options.find((o) => o.isDefault) ?? group.options[0]).id];
  });
  for (const optionName of options) {
    if (!all.some((o) => o.name === optionName)) throw new Error(`${name} has no ${optionName}`);
  }
  return { item, quantity, optionIds };
}

/** Tickets on the kitchen display right now: three new, three cooking, two ready. */
function liveTickets(menu: Map<string, PricedMenuItem>): OrderSpec[] {
  const t = (time: string) => at(SERVICE_DAY, time);
  const day = SERVICE_DAY;
  return [
    {
      serviceDate: day,
      tableNumber: 14,
      status: 'NEW',
      createdAt: t('13:04:41'),
      lines: [
        line(menu, 'Classic Beef Burger', 2, ['Medium well', 'Cheddar', 'Sweet potato fries']),
        line(menu, 'Homemade Lemonade', 2, ['Raspberry']),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 3,
      status: 'NEW',
      note: 'Nut allergy at the table',
      createdAt: t('13:02:09'),
      lines: [
        line(menu, 'Salmon Poke Bowl', 1, ['Quinoa']),
        line(menu, 'Caesar Salad', 1, ['Grilled chicken']),
        line(menu, 'Sparkling Water', 2),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 21,
      status: 'NEW',
      createdAt: t('12:58:33'),
      lines: [
        line(menu, 'Mushroom Tagliatelle', 1, ['Truffle oil']),
        line(menu, 'Flat White', 1, ['Oat milk']),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 8,
      status: 'COOKING',
      createdAt: t('12:55:18'),
      cookingAt: t('12:57:02'),
      lines: [
        line(menu, 'Crispy Chicken Burger', 1, ['Jalapeños', 'Fries']),
        line(menu, 'Fries', 1, ['Large']),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 11,
      status: 'COOKING',
      note: 'Burger without pickles',
      createdAt: t('12:49:06'),
      cookingAt: t('12:52:40'),
      lines: [
        line(menu, 'Classic Beef Burger', 1, ['Medium', 'Smoked bacon', 'Fried egg', 'Fries']),
        line(menu, 'Greek Salad', 1),
        line(menu, 'Iced Latte', 2, ['Large', 'Vanilla syrup']),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 5,
      status: 'COOKING',
      createdAt: t('12:43:27'),
      cookingAt: t('12:47:11'),
      lines: [
        line(menu, 'Grilled Salmon', 2),
        line(menu, 'Chocolate Fondant', 2, ['Vanilla ice cream']),
      ],
    },
    {
      serviceDate: day,
      tableNumber: 17,
      status: 'READY',
      createdAt: t('12:44:52'),
      cookingAt: t('12:46:05'),
      readyAt: t('13:00:31'),
      lines: [line(menu, 'Caesar Salad', 1, ['Tiger prawns']), line(menu, 'Fresh Orange Juice', 1)],
    },
    {
      serviceDate: day,
      tableNumber: 2,
      status: 'READY',
      createdAt: t('12:38:14'),
      cookingAt: t('12:40:20'),
      readyAt: t('12:57:44'),
      lines: [
        line(menu, 'Crispy Chicken Burger', 2, ['Cheddar', 'Side salad']),
        line(menu, 'Sweet Potato Fries', 1),
        line(menu, 'Cappuccino', 2),
      ],
    },
  ];
}

function historyOrders(menu: Map<string, PricedMenuItem>): OrderSpec[] {
  const orders: OrderSpec[] = [];
  for (let offset = HISTORY_DAYS; offset >= 1; offset--) {
    const day = shiftDay(SERVICE_DAY, -offset);
    const count = between(30, 44);
    for (let i = 0; i < count; i++) {
      const minute = between(8 * 60, 21 * 60 + 30);
      const createdAt = at(
        day,
        `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}:${String(between(0, 59)).padStart(2, '0')}`,
      );
      orders.push(finishedOrder(menu, day, createdAt));
    }
  }
  // Earlier today: breakfast and the start of lunch, all served by now.
  for (let i = 0; i < 26; i++) {
    const minute = between(8 * 60 + 5, 12 * 60 + 22);
    const createdAt = at(
      SERVICE_DAY,
      `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}:${String(between(0, 59)).padStart(2, '0')}`,
    );
    orders.push(finishedOrder(menu, SERVICE_DAY, createdAt));
  }
  return orders;
}

async function insertOrders(specs: OrderSpec[]): Promise<void> {
  const sorted = [...specs].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const counters = new Map<string, number>();
  for (const spec of sorted) {
    if (spec.lines.length === 0) continue;
    const ticketNumber = (counters.get(spec.serviceDate) ?? 0) + 1;
    counters.set(spec.serviceDate, ticketNumber);

    const lines = spec.lines.map((entry, position) => {
      const priced = priceLine(entry.item, entry.optionIds);
      return {
        menuItemId: entry.item.id,
        position,
        name: entry.item.name,
        quantity: entry.quantity,
        unitPriceCents: priced.unitPriceCents,
        lineTotalCents: priced.unitPriceCents * entry.quantity,
        modifiers: { create: priced.modifiers },
      };
    });

    await prisma.order.create({
      data: {
        serviceDate: spec.serviceDate,
        ticketNumber,
        tableNumber: spec.tableNumber,
        status: spec.status,
        note: spec.note ?? null,
        subtotalCents: lines.reduce((sum, l) => sum + l.lineTotalCents, 0),
        createdAt: spec.createdAt,
        cookingAt: spec.cookingAt ?? null,
        readyAt: spec.readyAt ?? null,
        servedAt: spec.servedAt ?? null,
        cancelledAt: spec.cancelledAt ?? null,
        items: { create: lines },
      },
    });
  }
}

async function resetRedis(days: string[]): Promise<void> {
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: 1,
    lazyConnect: true,
  });
  try {
    await redis.connect();
    await redis.del('menu:v1', ...days.map((day) => `orders:ticket:${day}`));
  } catch (err) {
    console.warn('Redis not reachable, skipped cache reset', err);
  } finally {
    redis.disconnect();
  }
}

async function main() {
  await prisma.order.deleteMany();
  await prisma.category.deleteMany();

  const menu = await seedMenu();
  const specs = [...historyOrders(menu), ...liveTickets(menu)];
  await insertOrders(specs);

  const days = [...new Set(specs.map((spec) => spec.serviceDate))];
  await resetRedis(days);

  const [items, orders] = await Promise.all([prisma.menuItem.count(), prisma.order.count()]);
  console.log(`Seeded ${items} menu items and ${orders} orders across ${days.length} days`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
