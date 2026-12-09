import { toServiceDate } from '@/lib/dates';
import { handle, json } from '@/lib/http';
import { getDailySales } from '@/lib/sales';
import { serviceDateSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return handle(async () => {
    const raw = new URL(req.url).searchParams.get('date');
    const date = raw ? serviceDateSchema.parse(raw) : toServiceDate(new Date());
    return json({ sales: await getDailySales(date) });
  });
}
