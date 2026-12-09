import { handle, json, readJson } from '@/lib/http';
import { createOrder, getKitchenBoard } from '@/lib/orders';
import { createOrderSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Kitchen board: open tickets plus the latest served ones. */
export async function GET() {
  return handle(async () => json({ orders: await getKitchenBoard() }));
}

export async function POST(req: Request) {
  return handle(async () => {
    const input = await readJson(req, createOrderSchema);
    const order = await createOrder(input);
    return json({ order }, 201);
  });
}
