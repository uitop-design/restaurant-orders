'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { formatCents } from '@/lib/money';
import type { CategoryView, MenuItemView, OrderView } from '@/lib/types';
import { CartPanel } from './CartPanel';
import { buildCartLine, CART_STORAGE_KEY, type CartLine } from './cart';
import { ModifierDialog } from './ModifierDialog';

interface Props {
  categories: CategoryView[];
  initialTable: string;
}

export function MenuView({ categories, initialTable }: Props) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [picking, setPicking] = useState<MenuItemView | null>(null);

  useEffect(() => {
    const known = new Set(categories.flatMap((c) => c.items.map((item) => item.id)));
    try {
      const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]') as CartLine[];
      setCart(saved.filter((line) => known.has(line.menuItemId)));
    } catch {
      setCart([]);
    }
    setLoaded(true);
  }, [categories]);

  useEffect(() => {
    if (loaded) localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart, loaded]);

  const addLine = useCallback((item: MenuItemView, optionIds: string[], quantity: number) => {
    const line = buildCartLine(item, optionIds, quantity);
    setCart((current) => {
      const existing = current.find((entry) => entry.key === line.key);
      if (!existing) return [...current, line];
      return current.map((entry) =>
        entry.key === line.key
          ? { ...entry, quantity: Math.min(20, entry.quantity + quantity) }
          : entry,
      );
    });
  }, []);

  const setQuantity = (key: string, quantity: number) => {
    setCart((current) =>
      quantity <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) =>
            line.key === key ? { ...line, quantity: Math.min(20, quantity) } : line,
          ),
    );
  };

  const onPlaced = (order: OrderView) => {
    setCart([]);
    localStorage.removeItem(CART_STORAGE_KEY);
    router.push(`/orders/${order.id}`);
  };

  const closeDialog = useCallback(() => setPicking(null), []);

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-6 lg:grid-cols-[1fr_360px]">
      <div>
        <nav className="sticky top-14 z-10 -mx-5 mb-4 flex gap-2 overflow-x-auto bg-stone-50/95 px-5 py-3 backdrop-blur">
          {categories.map((category) => (
            <a
              key={category.id}
              href={`#${category.slug}`}
              className="whitespace-nowrap rounded-full border border-stone-200 bg-white px-3 py-1 text-sm hover:border-orange-400"
            >
              {category.name}
            </a>
          ))}
        </nav>

        {categories.map((category) => (
          <section key={category.id} id={category.slug} className="mb-8 scroll-mt-28">
            <h2 className="mb-3 text-xl font-semibold">{category.name}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {category.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between rounded-xl border bg-white p-4 ${
                    item.available ? 'border-stone-200' : 'border-stone-100 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-medium">{item.name}</h3>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCents(item.priceCents)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-stone-500">{item.description}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-stone-400">
                      {item.modifierGroups.length > 0 ? 'Customizable' : ''}
                    </span>
                    {item.available ? (
                      <button
                        type="button"
                        onClick={() =>
                          item.modifierGroups.length > 0 ? setPicking(item) : addLine(item, [], 1)
                        }
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-600"
                      >
                        Add
                      </button>
                    ) : (
                      <span className="text-xs font-semibold uppercase text-stone-400">
                        Sold out
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div>
        <CartPanel
          lines={cart}
          initialTable={initialTable}
          onQuantity={setQuantity}
          onPlaced={onPlaced}
        />
      </div>

      {picking && (
        <ModifierDialog
          item={picking}
          onClose={closeDialog}
          onAdd={(optionIds, quantity) => {
            addLine(picking, optionIds, quantity);
            setPicking(null);
          }}
        />
      )}
    </div>
  );
}
