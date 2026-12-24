import { Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import type { Agency } from '@/lib/agency';
import { addDays, date, duration, inWords, linesOf, party, rupees } from '@/lib/format';
import type { Invoice, Payment } from '@/lib/invoices';
import { Bullets, Heading, Letterhead, RULE, s, Section, Sheet, textOn, tint } from './theme';

const Line = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 2 }, bold ? s.bold : {}]}><Text>{label}</Text><Text>{value}</Text></View>
);
const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <View style={s.row}><Text style={[s.muted, { width: 66 }]}>{label}</Text><Text style={{ flex: 1 }}>{children}</Text></View>
);

export function InvoicePdf({ a, i, payments }: { a: Agency; i: Invoice; payments: Payment[] }) {
  const d = i.data, c = d.customer, paid = payments.reduce((n, p) => n + p.amount, 0), left = d.total - paid;
  const live = i.status === 'issued', gst = d.cgst + d.sgst + d.igst, taxed = !!d.gstin;
  // Label and width of each amount column. An unregistered agency has no tax columns.
  const cols: [string, number, string][] = !taxed ? [['Amount', 90, rupees(d.taxable)]] : [
    ['SAC', 46, d.sac], ['Taxable value', 72, rupees(d.taxable)],
    ...(d.igst > 0 ? [[`IGST ${d.gstRate}%`, 68, rupees(d.igst)] as [string, number, string]] : gst > 0 ? [[`CGST ${d.gstRate / 2}%`, 62, rupees(d.cgst)], [`SGST ${d.gstRate / 2}%`, 62, rupees(d.sgst)]] as [string, number, string][] : []),
    ['Amount', 72, rupees(d.taxable + gst)],
  ];
  const cell = (w: number) => ({ width: w, textAlign: 'right' as const });
  return (
    <Sheet a={a} title={`Invoice ${i.number}`}>
      <Letterhead a={{ ...a, gstin: d.gstin }} title={taxed ? 'Tax invoice' : 'Invoice'} facts={[['Invoice no.', i.number], ['Date', date(i.issued_on)], ['Quotation', d.quote_number]]} />
      {!live && <Text style={{ marginTop: 10, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: '#fcebea', color: '#a32020', fontWeight: 700 }}>This invoice is cancelled.</Text>}

      <View style={[s.row, { gap: 24, marginTop: 13 }]}>
        <View style={{ flex: 1 }}><Heading a={a}>Billed to</Heading>
          <Text style={s.bold}>{c.name}</Text>
          {[c.address, [c.phone, c.email].filter(Boolean).join(', '), c.gstin && `GSTIN ${c.gstin}`].filter(Boolean).map((l) => <Text key={l}>{l}</Text>)}
          {taxed && (c.state || a.state) ? <Text>Place of supply: {c.state || a.state}</Text> : null}
        </View>
        <View style={{ flex: 1 }}><Heading a={a}>Trip</Heading>
          <Text style={s.bold}>{d.title}</Text>
          <Fact label="Destination">{d.destination}</Fact>
          <Fact label="Dates">{date(d.start_date)} to {date(addDays(d.start_date, d.nights))}</Fact>
          <Fact label="Travellers">{party(d.adults, d.children)}</Fact>
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <View style={[s.row, s.bold, { gap: 8, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: a.color_primary, color: textOn(a.color_primary), fontSize: 8.5 }]}>
          <Text style={{ flex: 1 }}>Description</Text>{cols.map(([t, w]) => <Text key={t} style={cell(w)}>{t}</Text>)}
        </View>
        <View style={[s.row, { gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 0.7, borderBottomColor: RULE }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.bold}>Tour package, {duration(d.nights)}</Text>
            {d.includes.length > 0 && <Text style={s.muted}>Includes {d.includes.join('; ')}</Text>}
          </View>
          {cols.map(([t, w, v]) => <Text key={t} style={cell(w)}>{v}</Text>)}
        </View>
      </View>

      <View wrap={false} style={[s.row, { gap: 24, marginTop: 10 }]}>
        <View style={{ flex: 1, paddingLeft: 10 }}>
          <Text style={s.muted}>Amount in words</Text><Text style={s.bold}>{inWords(d.total)}</Text>
          {taxed && <Text style={[s.muted, { marginTop: 5 }]}>Tax payable on reverse charge: No</Text>}
        </View>
        <View style={{ width: 210 }}>
          <View style={{ paddingHorizontal: 10 }}>
            {gst > 0 && <><Line label="Taxable value" value={rupees(d.taxable)} /><Line label={`GST ${d.gstRate}%`} value={rupees(gst)} /></>}
            {d.roundOff !== 0 && <Line label="Round off" value={rupees(d.roundOff)} />}
          </View>
          <View style={[s.row, s.bold, { justifyContent: 'space-between', alignItems: 'center', marginTop: 3, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: tint(a.color_primary), borderTopWidth: 1.5, borderTopColor: a.color_accent }]}>
            <Text>Total</Text><Text style={{ fontSize: 13, lineHeight: 1.2, color: a.color_primary }}>{rupees(d.total)}</Text>
          </View>
          {live && paid > 0 && <View style={{ paddingHorizontal: 10, paddingTop: 4 }}><Line label="Received" value={rupees(-paid)} /><Line bold label={left > 0 ? 'Balance due' : 'Paid in full'} value={rupees(left)} /></View>}
        </View>
      </View>

      {payments.length > 0 && <Section a={a} title="Payments received">
        {payments.map((p) => <View key={p.id} style={[s.row, { paddingVertical: 4, borderBottomWidth: 0.7, borderBottomColor: RULE }]}>
          <Text style={{ width: 90 }}>{date(p.paid_on)}</Text><Text style={{ flex: 1 }}>{[p.method, p.note].filter(Boolean).join(', ')}</Text><Text>{rupees(p.amount)}</Text></View>)}
      </Section>}

      <View wrap={false} style={[s.row, s.section, { gap: 24, alignItems: 'flex-end' }]}>
        <View style={{ flex: 1 }}>{live && left > 0 && a.payment_details.trim() ? <><Heading a={a}>How to pay</Heading>{linesOf(a.payment_details).map((l) => <Text key={l}>{l}</Text>)}</> : null}</View>
        <View style={{ width: 170, textAlign: 'right' }}>
          <Text>For {a.name}</Text><View style={{ height: 30, borderBottomWidth: 0.7, borderBottomColor: RULE, marginBottom: 3 }} /><Text style={s.muted}>Authorised signatory</Text>
        </View>
      </View>
      {a.cancellation.trim() ? <Section a={a} title="Cancellation policy">{linesOf(a.cancellation).map((l, n) => <View key={n} style={{ marginBottom: 2 }}><Bullets a={a} items={[l]} /></View>)}</Section> : null}
    </Sheet>
  );
}
