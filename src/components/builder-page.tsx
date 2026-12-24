import { STATES } from '@/lib/agency';
import { isOwner, type Viewer } from '@/lib/auth';
import { choicesFor } from '@/lib/catalogue';
import { many } from '@/lib/db';
import { Builder, type PackageChoice, type TripForm } from './builder';

export async function BuilderPage({ viewer: v, id, initial, customerId }: { viewer: Viewer; id?: number; initial: TripForm; customerId?: number }) {
  const [choices, packages, customers] = await Promise.all([
    choicesFor(v.agencyId),
    many<PackageChoice>('select id, title, destination, nights, days, inclusions, exclusions from packages where agency_id=$1 or agency_id in (select id from agencies where is_host) order by lower(title)', [v.agencyId]),
    many('select id, name, phone from customers where agency_id=$1 order by lower(name)', [v.agencyId]),
  ]);
  return <Builder id={id} initial={initial} customerId={customerId} customers={customers} choices={choices} packages={packages} states={STATES} owner={isOwner(v)} />;
}
