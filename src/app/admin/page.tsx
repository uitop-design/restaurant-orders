import Link from 'next/link';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { formatServiceDate, shiftServiceDate, toServiceDate } from '@/lib/dates';
import { formatCents } from '@/lib/money';
import { getDailySales, getRecentDays, type SalesLine } from '@/lib/sales';
import { serviceDateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-stone-400">{hint}</p>}
    </div>
  );
}

function LinesTable({ title, lines }: { title: string; lines: SalesLine[] }) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white">
      <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">{title}</h2>
      {lines.length === 0 ? (
        <p className="px-4 py-6 text-sm text-stone-400">No sales</p>
      ) : (
        <table className="w-full text-sm">
          <tbody className="divide-y divide-stone-100">
            {lines.map((line) => (
              <tr key={line.name}>
                <td className="px-4 py-2">{line.name}</td>
                <td className="px-4 py-2 text-right tabular-nums text-stone-500">
                  {line.quantity}
                </td>
                <td className="px-4 py-2 text-right font-medium tabular-nums">
                  {formatCents(line.revenueCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: rawDate } = await searchParams;
  const parsed = serviceDateSchema.safeParse(rawDate);
  const date = parsed.success ? parsed.data : toServiceDate(new Date());
  const [sales, recent] = await Promise.all([getDailySales(date), getRecentDays()]);
  const peak = Math.max(1, ...sales.byHour.map((bucket) => bucket.revenueCents));

  return (
    <main className="mx-auto max-w-6xl px-5 py-6">
      <AdminTabs active="sales" />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{formatServiceDate(date)}</h1>
          <p className="text-sm text-stone-500">
            Cancelled orders are excluded from revenue
            {sales.openCount > 0 && `, ${sales.openCount} still open in the kitchen`}.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link
            href={`/admin?date=${shiftServiceDate(date, -1)}`}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 hover:border-stone-400"
          >
            ← Previous day
          </Link>
          <form className="flex gap-2">
            <input
              type="date"
              name="date"
              defaultValue={date}
              className="rounded-lg border border-stone-200 bg-white px-3 py-1.5"
            />
            <button type="submit" className="rounded-lg bg-stone-900 px-3 py-1.5 text-white">
              Show
            </button>
          </form>
          <Link
            href={`/admin?date=${shiftServiceDate(date, 1)}`}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 hover:border-stone-400"
          >
            Next day →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat label="Revenue" value={formatCents(sales.revenueCents)} />
        <Stat
          label="Orders"
          value={String(sales.orderCount)}
          hint={`${sales.cancelledCount} cancelled`}
        />
        <Stat label="Average ticket" value={formatCents(sales.averageTicketCents)} />
        <Stat label="Items sold" value={String(sales.itemsSold)} />
        <Stat
          label="Avg prep time"
          value={sales.averagePrepMinutes === null ? '–' : `${sales.averagePrepMinutes} min`}
          hint="order placed to ready"
        />
      </div>

      <section className="mt-6 rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="font-semibold">Revenue by hour</h2>
        {sales.byHour.length === 0 ? (
          <p className="py-6 text-sm text-stone-400">No orders on this day.</p>
        ) : (
          <div className="mt-4 flex h-40 items-end gap-2">
            {sales.byHour.map((bucket) => (
              <div key={bucket.hour} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] tabular-nums text-stone-500">
                  {formatCents(bucket.revenueCents).replace(/\.\d+$/, '')}
                </span>
                <div
                  className="w-full rounded-t bg-orange-500"
                  style={{ height: `${Math.max(4, (bucket.revenueCents / peak) * 110)}px` }}
                  title={`${bucket.orderCount} orders`}
                />
                <span className="text-xs tabular-nums text-stone-500">{bucket.hour}:00</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-[2fr_1fr]">
        <LinesTable title="Top items" lines={sales.topItems} />
        <div className="space-y-6">
          <LinesTable title="By category" lines={sales.byCategory} />
          <section className="rounded-xl border border-stone-200 bg-white">
            <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">Recent days</h2>
            <ul className="divide-y divide-stone-100 text-sm">
              {recent.map((day) => (
                <li key={day.date}>
                  <Link
                    href={`/admin?date=${day.date}`}
                    className={`flex justify-between px-4 py-2 hover:bg-stone-50 ${
                      day.date === date ? 'font-semibold text-orange-700' : ''
                    }`}
                  >
                    <span>{day.date}</span>
                    <span className="tabular-nums">
                      {formatCents(day.revenueCents)} · {day.orderCount}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
