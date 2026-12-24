import type { NextRequest } from 'next/server';
import { getAgency } from '@/lib/agency';
import { getInvoice, paymentsOf } from '@/lib/invoices';
import { pdfResponse } from '@/lib/pdf-response';
import { requireViewer } from '@/lib/session';
import { InvoicePdf } from '@/pdf/invoice';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer();
  const id = Number((await params).id);
  const i = Number.isSafeInteger(id) ? await getInvoice(v.agencyId, id) : undefined;
  if (!i) return new Response('Not found', { status: 404 });
  return pdfResponse(InvoicePdf({ a: await getAgency(v.agencyId), i, payments: await paymentsOf(v.agencyId, id) }), `Invoice ${i.number} ${i.data.customer.name}`, req.nextUrl.searchParams.has('download'));
}
