'use client';
import { Building2, Ellipsis, FileText, Luggage, Package, Settings, Tags, UserRound, UsersRound, UserRoundCog, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';

const ICONS: Record<string, LucideIcon> = { '/trips': Luggage, '/invoices': FileText, '/customers': UsersRound, '/rates': Tags, '/packages': Package, '/team': UserRoundCog, '/settings': Settings, '/agencies': Building2, '/account': UserRound };
type Links = [string, string][];
const Icon = ({ of }: { of: string }) => { const I = ICONS[of]; return <I size={20} strokeWidth={1.75} aria-hidden />; };

export function Nav({ links }: { links: Links }) {
  const path = usePathname();
  return <nav className="nav" aria-label="Main">{links.map(([href, t]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>{t}</Link>)}</nav>;
}
/** On a phone the menu sits under the thumb: the daily screens as tabs, the rest behind More. */
export function TabBar({ links, more, children }: { links: Links; more: Links; children: ReactNode }) {
  const path = usePathname(), box = useRef<HTMLDetailsElement>(null);
  const close = () => { if (box.current) box.current.open = false; };
  useEffect(close, [path]);
  useEffect(() => {
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) close(); };
    document.addEventListener('click', away); document.addEventListener('keydown', away);
    return () => { document.removeEventListener('click', away); document.removeEventListener('keydown', away); };
  }, []);
  const on = (h: string) => (path.startsWith(h) ? 'page' : undefined);
  return (
    <nav className="tabbar" aria-label="Menu">
      {links.map(([h, t]) => <Link key={h} href={h} aria-current={on(h)}><Icon of={h} />{t}</Link>)}
      <details ref={box}><summary data-on={more.some(([h]) => on(h)) || undefined}><Ellipsis size={20} strokeWidth={1.75} aria-hidden />More</summary>
        <div className="more">{more.map(([h, t]) => <Link key={h} href={h} aria-current={on(h)} onClick={close}><Icon of={h} />{t}</Link>)}{children}</div></details>
    </nav>
  );
}
