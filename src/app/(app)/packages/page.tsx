import Link from 'next/link';
import { many } from '@/lib/db';
import { duration } from '@/lib/format';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'Packages' };
export default async function Packages() {
  const v = await requireOwner();
  const rows = await many('select id, title, destination, nights from packages where agency_id=$1 order by lower(destination), nights', [v.agencyId]);
  return <><div className="head"><div><h1>Packages</h1><p className="muted">Ready-made outlines for new trips. They hold no prices.</p></div><Link className="btn go" href="/packages/new">New package</Link></div><div className="sheet">
    {!rows.length ? <div className="empty"><h2>No packages of your own yet</h2><p>Add one here, or upload an old itinerary under Rates and Gemini makes it into a package.</p></div> :
      <div className="scroll"><table className="list"><thead><tr><th>Package</th><th>Destination</th><th>Length</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="l-main"><Link className="strong" href={`/packages/${r.id}`}>{r.title}</Link></td><td className="l-sub">{r.destination}</td><td className="l-meta">{duration(r.nights)}</td></tr>)}</tbody></table></div>}</div></>;
}
