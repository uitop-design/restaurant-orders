import { handle, json, readJson } from '@/lib/http';
import { setItemAvailability } from '@/lib/menu';
import { availabilitySchema } from '@/lib/validation';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const { available } = await readJson(req, availabilitySchema);
    return json({ item: await setItemAvailability(id, available) });
  });
}
