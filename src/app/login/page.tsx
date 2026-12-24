import { redirect } from 'next/navigation';
import { login } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { currentViewer } from '@/lib/session';

export const metadata = { title: 'Log in' };
export default async function Login() {
  if (await currentViewer()) redirect('/trips');
  return (
    <main className="login"><div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Ghar Beyond" width={514} height={441} />
      <p className="tagline" lang="hi">जहाँ से हर सफ़र शुरू होता है।</p>
      <h1>Log in</h1>
      <ActionForm action={login} submit="Log in" busy="Logging in">
        <div className="field w12"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required autoFocus /></div>
        <div className="field w12"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      </ActionForm>
      <p className="muted small" style={{ marginTop: 'var(--s4)' }}>Forgot it? The owner of your agency can set a new one.</p>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="login-photo" src="/trek.jpg" alt="Trekkers crossing a snow slope in the Himalayas" width={1600} height={1067} /></main>
  );
}
