import { renderToBuffer, type DocumentProps } from '@react-pdf/renderer';
import type { ReactElement } from 'react';
export async function pdfResponse(doc: ReactElement<DocumentProps>, name: string, download: boolean) {
  const body = await renderToBuffer(doc);
  const file = name.replace(/[^A-Za-z0-9 _-]+/g, '-').trim() + '.pdf';
  return new Response(new Uint8Array(body), { headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store', 'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${file}"` } });
}
