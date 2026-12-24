import { notFound } from 'next/navigation';
import { ItemForm } from '@/components/item-form';
import { destinationsOf, ownItem } from '@/lib/catalogue';
import { toForm } from '@/lib/rate-form';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'Edit rate' };
export default async function EditItem({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireOwner();
  const id = Number((await params).id);
  const item = Number.isSafeInteger(id) ? await ownItem(v.agencyId, id) : undefined;
  if (!item) notFound();
  return <><div className="head"><h1>{item.name}</h1></div><div className="sheet"><ItemForm id={id} initial={toForm(item, 100)} destinations={await destinationsOf(v.agencyId)} /></div></>;
}
