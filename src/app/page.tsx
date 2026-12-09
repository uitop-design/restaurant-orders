import { MenuView } from '@/components/menu/MenuView';
import { getMenu } from '@/lib/menu';

export const dynamic = 'force-dynamic';

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const [{ table }, categories] = await Promise.all([searchParams, getMenu()]);
  const initialTable = table && /^\d{1,2}$/.test(table) ? table : '';
  return <MenuView categories={categories} initialTable={initialTable} />;
}
