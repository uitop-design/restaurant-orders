import { notFound } from '@/lib/errors';
import { handle, json } from '@/lib/http';
import { getOrder } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const order = await getOrder(id);
    if (!order) throw notFound('Order');
    return json({ order });
  });
}
