import Link from 'next/link';

const TABS = [
  { href: '/admin', label: 'Daily sales', key: 'sales' },
  { href: '/admin/menu', label: 'Menu availability', key: 'menu' },
] as const;

export function AdminTabs({ active }: { active: (typeof TABS)[number]['key'] }) {
  return (
    <nav className="mb-6 flex gap-1 border-b border-stone-200">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
            tab.key === active
              ? 'border-orange-600 text-stone-900'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
