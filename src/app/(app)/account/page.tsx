import { changePassword } from '@/actions/admin';
import { ActionForm, Text } from '@/components/forms';
import { requireViewer } from '@/lib/session';
export const metadata = { title: 'Account' };
export default async function Account() {
  const v = await requireViewer();
  return <><div className="head"><div><h1>{v.name}</h1><p className="muted">{v.email}, {v.role} at {v.agencyName}</p></div></div><div className="sheet narrow"><h2 style={{ marginBottom: 'var(--s4)' }}>Change your password</h2>
    <ActionForm action={changePassword} submit="Change password" reset><Text label="Current password" name="current" type="password" w="w6" required autoComplete="current-password" /><Text label="New password" name="next" type="password" w="w6" required autoComplete="new-password" hint="At least 10 characters." /></ActionForm></div></>;
}
