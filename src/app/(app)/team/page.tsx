import { addUser, resetPassword, setUserActive } from '@/actions/admin';
import { ActionButton, ActionForm, Select, Text } from '@/components/forms';
import { many } from '@/lib/db';
import { requireOwner } from '@/lib/session';
export const metadata = { title: 'Team' };
export default async function Team() {
  const v = await requireOwner();
  const users = await many('select id, name, email, role, active from users where agency_id=$1 order by active desc, role, lower(name)', [v.agencyId]);
  return (
    <>
      <div className="head"><div><h1>Team</h1><p className="muted">Staff can build trips and invoices. They see final prices, never actual rates, markup or commission.</p></div></div>
      <div className="sheet narrow">
      <div className="scroll"><table className="list"><thead><tr><th>Name</th><th>Role</th><th>New password</th><th>Login</th></tr></thead><tbody>{users.map((u) => (
        <tr key={u.id}><td className="l-main"><span className="strong">{u.name}</span><div className="muted small">{u.email}</div></td><td className="l-end">{u.role === 'owner' ? 'Owner' : 'Staff'}</td>
          <td className="l-wide">{u.id !== v.id && <details><summary className="small">Set a new password</summary><ActionForm action={resetPassword.bind(null, u.id)} submit="Set password" reset><Text label="New password" name="password" type="password" autoComplete="new-password" required /></ActionForm></details>}</td>
          <td className="l-tag">{u.id === v.id ? <span className="muted">You</span> : <ActionButton className={u.active ? 'link bad' : 'link'} action={setUserActive.bind(null, u.id, !u.active)} confirm={u.active ? `Stop ${u.name} from logging in?` : undefined}>{u.active ? 'Switch off' : 'Switch on'}</ActionButton>}</td></tr>))}</tbody></table></div>
      <section className="section"><h2>Add someone</h2><ActionForm action={addUser} submit="Add login" reset>
        <Text label="Name" name="name" w="w6" required /><Text label="Email" name="email" type="email" w="w6" required autoComplete="off" /><Text label="First password" name="password" type="password" w="w6" required autoComplete="new-password" hint="At least 10 characters. They can change it." />
        <Select label="Role" name="role" w="w6" value="staff" options={[['staff', 'Staff, no actual rates'], ['owner', 'Owner, sees everything']]} /></ActionForm></section>
      </div>
    </>
  );
}
