import '@fontsource-variable/dm-sans';
import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: { default: 'Ghar Beyond CRM', template: '%s, Ghar Beyond CRM' }, robots: { index: false, follow: false }, icons: '/favicon.png' };
export default function Root({ children }: { children: ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
