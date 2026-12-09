import { notFound } from 'next/navigation';
import { OrderTracker } from '@/components/orders/OrderTracker';
import { getOrder } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  return <OrderTracker initialOrder={order} />;
}
