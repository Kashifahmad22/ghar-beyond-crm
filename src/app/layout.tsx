import '@fontsource-variable/dm-sans';
import '@fontsource-variable/playfair-display';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const viewport: Viewport = { themeColor: '#ffffff', viewportFit: 'cover' };
export const metadata: Metadata = { title: { default: 'Ghar Beyond CRM', template: '%s, Ghar Beyond CRM' }, robots: { index: false, follow: false }, icons: { icon: '/favicon.png', apple: '/icon-180.png' }, appleWebApp: { title: 'Ghar Beyond' } };
export default function Root({ children }: { children: ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
