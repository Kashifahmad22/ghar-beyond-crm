import { ItemForm } from '@/components/item-form';
import { destinationsOf } from '@/lib/catalogue';
import { blankItem } from '@/lib/rate-form';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'Add a rate' };
export default async function NewItem({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const v = await requireOwner();
  const { kind: k } = await searchParams;
  const kind = k === 'vehicle' || k === 'activity' ? k : 'hotel';
  return <><div className="head"><h1>Add {kind === 'activity' ? 'an activity' : `a ${kind}`}</h1></div><div className="sheet"><ItemForm id={null} initial={blankItem(kind)} destinations={await destinationsOf(v.agencyId)} /></div></>;
}
