import { handle, json } from '@/lib/http';
import { getMenu } from '@/lib/menu';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handle(async () => json({ categories: await getMenu() }));
}
