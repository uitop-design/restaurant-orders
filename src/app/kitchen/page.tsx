import type { Metadata } from 'next';
import { KitchenBoard } from '@/components/kitchen/KitchenBoard';
import { getKitchenBoard } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Kitchen · Restaurant Orders' };

export default async function KitchenPage() {
  const orders = await getKitchenBoard();
  return (
    <main className="bg-slate-900 text-slate-100">
      <KitchenBoard initialOrders={orders} />
    </main>
  );
}
