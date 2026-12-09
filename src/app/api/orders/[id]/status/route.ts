import { handle, json, readJson } from '@/lib/http';
import { changeOrderStatus } from '@/lib/orders';
import { statusChangeSchema } from '@/lib/validation';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const { status } = await readJson(req, statusChangeSchema);
    return json({ order: await changeOrderStatus(id, status) });
  });
}
