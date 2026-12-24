'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
/** Checks again every few seconds while Gemini is reading. */
export function Refresher() {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => router.refresh(), 3000); return () => clearInterval(t); }, [router]);
  return null;
}
