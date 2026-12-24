import { addAgency, setAgencyActive } from '@/actions/admin';
import { ActionButton, ActionForm, Text } from '@/components/forms';
import { many } from '@/lib/db';
import { requireHostOwner } from '@/lib/session';
export const metadata = { title: 'Agencies' };
export default async function Agencies() {
  await requireHostOwner();
  const rows = await many(`select a.id, a.name, a.active, (select string_agg(email, ', ') from users u where u.agency_id=a.id and u.role='owner') as owners from agencies a where not is_host order by lower(name)`);
  return (
    <>
      <div className="head"><div><h1>Agencies</h1><p className="muted">Each has its own logo, colours, customers and invoices. They can sell your hotels, vehicles and activities at your marked-up price, and never see the actual rate.</p></div></div>
      <div className="sheet narrow">
      {!rows.length ? <div className="empty"><h2>No other agencies yet</h2><p>Add one below and share the login with its owner.</p></div> : <div className="scroll"><table className="list"><thead><tr><th>Agency</th><th>Owner’s login</th><th>Access</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="strong l-main">{r.name}</td><td className="l-sub">{r.owners}</td>
        <td className="l-tag"><ActionButton className={r.active ? 'link bad' : 'link'} action={setAgencyActive.bind(null, r.id, !r.active)} confirm={r.active ? `Switch off ${r.name}? Everyone there is logged out. Their data stays.` : undefined}>{r.active ? 'Switch off' : 'Switch on'}</ActionButton></td></tr>)}</tbody></table></div>}
      <section className="section"><h2>Add an agency</h2><ActionForm action={addAgency} submit="Add agency" reset>
        <Text label="Agency name" name="agency" w="w6" required /><Text label="Owner’s name" name="name" w="w6" required /><Text label="Owner’s email" name="email" type="email" w="w6" required autoComplete="off" /><Text label="First password" name="password" type="password" w="w6" required autoComplete="new-password" hint="At least 10 characters." /></ActionForm></section>
      </div>
    </>
  );
}
