'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function Nav({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return <nav className="nav" aria-label="Main">{links.map(([href, t]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>{t}</Link>)}</nav>;
}
