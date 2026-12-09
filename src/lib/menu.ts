import type { Prisma } from '@prisma/client';
import { notFound } from './errors';
import { prisma } from './prisma';
import { KEYS, redis } from './redis';
import type { CategoryView, MenuItemView } from './types';

const MENU_CACHE_TTL_SECONDS = 60;

const menuItemInclude = {
  modifierGroups: {
    orderBy: { position: 'asc' },
    include: { options: { orderBy: { position: 'asc' } } },
  },
} satisfies Prisma.MenuItemInclude;

type MenuItemRecord = Prisma.MenuItemGetPayload<{ include: typeof menuItemInclude }>;

function toMenuItemView(item: MenuItemRecord): MenuItemView {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    priceCents: item.priceCents,
    available: item.available,
    modifierGroups: item.modifierGroups.map((group) => ({
      id: group.id,
      name: group.name,
      selection: group.selection,
      required: group.required,
      maxSelected: group.maxSelected,
      options: group.options.map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaCents: option.priceDeltaCents,
        isDefault: option.isDefault,
      })),
    })),
  };
}

/** Reads the full menu straight from Postgres. */
export async function loadMenu(): Promise<CategoryView[]> {
  const categories = await prisma.category.findMany({
    orderBy: { position: 'asc' },
    include: { items: { orderBy: { position: 'asc' }, include: menuItemInclude } },
  });
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    items: category.items.map(toMenuItemView),
  }));
}

/** Guest-facing menu, cached in Redis for a minute. Falls back to the database if Redis is down. */
export async function getMenu(): Promise<CategoryView[]> {
  try {
    const cached = await redis.get(KEYS.menuCache);
    if (cached) return JSON.parse(cached) as CategoryView[];
  } catch (err) {
    console.warn('menu cache read failed', err);
  }
  const menu = await loadMenu();
  try {
    await redis.set(KEYS.menuCache, JSON.stringify(menu), 'EX', MENU_CACHE_TTL_SECONDS);
  } catch (err) {
    console.warn('menu cache write failed', err);
  }
  return menu;
}

export async function invalidateMenuCache(): Promise<void> {
  try {
    await redis.del(KEYS.menuCache);
  } catch (err) {
    console.warn('menu cache invalidation failed', err);
  }
}

export async function setItemAvailability(id: string, available: boolean): Promise<MenuItemView> {
  const existing = await prisma.menuItem.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Menu item');
  const item = await prisma.menuItem.update({
    where: { id },
    data: { available },
    include: menuItemInclude,
  });
  await invalidateMenuCache();
  return toMenuItemView(item);
}
