import Link from 'next/link';
import type { ReactNode } from 'react';
import { logout } from '@/actions/admin';
import { Nav, TabBar } from '@/components/nav';
import { isHostOwner, isOwner } from '@/lib/auth';
import { requireViewer } from '@/lib/session';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const v = await requireViewer();
  const daily: [string, string][] = [['/trips', 'Trips'], ['/invoices', 'Invoices'], ['/customers', 'Customers']];
  const rest: [string, string][] = [];
  if (isOwner(v)) { daily.push(['/rates', 'Rates']); rest.push(['/packages', 'Packages'], ['/team', 'Team'], ['/settings', 'Settings']); }
  if (isHostOwner(v)) rest.push(['/agencies', 'Agencies']);
  return (
    <>
      <header className="topbar"><div className="topbar-in">
        <Link className="brand" href="/trips">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {v.isHost && <img src="/logo.png" alt="" width={514} height={441} />}<span>{v.agencyName}</span>
        </Link>
        <Nav links={[...daily, ...rest]} />
        <div className="who"><Link href="/account">{v.name}</Link><form action={logout}><button>Log out</button></form></div>
      </div></header>
      <main>{children}</main>
      <TabBar links={daily} more={[...rest, ['/account', 'Account']]}><form action={logout}><button>Log out</button></form></TabBar>
    </>
  );
}
