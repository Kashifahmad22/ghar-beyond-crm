import { notFound } from 'next/navigation';
import { PackageForm } from '@/components/package-form';
import { one } from '@/lib/db';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'Package' };
export default async function EditPackage({ params }: { params: Promise<{ id: string }> }) {
  const v = await requireOwner();
  const id = Number((await params).id);
  const p = Number.isSafeInteger(id) ? await one('select title, destination, nights, days, inclusions, exclusions from packages where agency_id=$1 and id=$2', [v.agencyId, id]) : undefined;
  if (!p) notFound();
  return <><div className="head"><h1 title={p.title}>{p.title}</h1></div><div className="forms"><PackageForm id={id} initial={p} /></div></>;
}
