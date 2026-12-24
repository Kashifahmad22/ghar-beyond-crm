import type { NextRequest } from 'next/server';
import { getAgency } from '@/lib/agency';
import { one } from '@/lib/db';
import { today } from '@/lib/format';
import { pdfResponse } from '@/lib/pdf-response';
import { publicPrice } from '@/lib/pricing';
import { getQuote } from '@/lib/quotes';
import { requireViewer } from '@/lib/session';
import { Itinerary } from '@/pdf/itinerary';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const v = await requireViewer();
  const id = Number((await params).id);
  const q = Number.isSafeInteger(id) ? await getQuote(v.agencyId, id) : undefined;
  if (!q) return new Response('Not found', { status: 404 });
  const customer = await one('select name, phone from customers where id=$1', [q.customer_id]);
  const doc = Itinerary({ a: await getAgency(v.agencyId), q: { ...q, price: publicPrice(q.price), customer, made_on: today() } });
  return pdfResponse(doc, `${q.number} ${customer.name}`, req.nextUrl.searchParams.has('download'));
}
