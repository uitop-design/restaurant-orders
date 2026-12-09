import { AdminTabs } from '@/components/admin/AdminTabs';
import { AvailabilityToggle } from '@/components/admin/AvailabilityToggle';
import { loadMenu } from '@/lib/menu';
import { formatCents } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminMenuPage() {
  const categories = await loadMenu();
  const soldOut = categories.flatMap((c) => c.items).filter((item) => !item.available).length;

  return (
    <main className="mx-auto max-w-4xl px-5 py-6">
      <AdminTabs active="menu" />
      <p className="mb-4 text-sm text-stone-500">
        Sold out items stay on the guest menu but cannot be ordered. {soldOut} marked sold out.
      </p>
      {categories.map((category) => (
        <section key={category.id} className="mb-6 rounded-xl border border-stone-200 bg-white">
          <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">{category.name}</h2>
          <ul className="divide-y divide-stone-100">
            {category.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-2.5">
                <div>
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-stone-500">
                    {formatCents(item.priceCents)}
                    {item.modifierGroups.length > 0 &&
                      ` · ${item.modifierGroups.map((group) => group.name).join(', ')}`}
                  </p>
                </div>
                <AvailabilityToggle itemId={item.id} initial={item.available} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
