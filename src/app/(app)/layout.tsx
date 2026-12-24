import Link from 'next/link';
import type { ReactNode } from 'react';
import { logout } from '@/actions/admin';
import { Nav } from '@/components/nav';
import { isHostOwner, isOwner } from '@/lib/auth';
import { requireViewer } from '@/lib/session';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const v = await requireViewer();
  const links: [string, string][] = [['/trips', 'Trips'], ['/invoices', 'Invoices'], ['/customers', 'Customers']];
  if (isOwner(v)) links.push(['/rates', 'Rates'], ['/packages', 'Packages'], ['/team', 'Team'], ['/settings', 'Settings']);
  if (isHostOwner(v)) links.push(['/agencies', 'Agencies']);
  return (
    <>
      <header className="topbar"><div className="topbar-in">
        <Link className="brand" href="/trips">{v.agencyName}</Link>
        <Nav links={links} />
        <div className="who"><Link href="/account">{v.name}</Link><form action={logout}><button>Log out</button></form></div>
      </div></header>
      <main>{children}</main>
    </>
  );
}
