import { Text, View } from '@react-pdf/renderer';
import type { Agency } from '@/lib/agency';
import { addDays, date, duration, linesOf, party, rupees } from '@/lib/format';
import type { Invoice, Payment } from '@/lib/invoices';
import { Heading, Letterhead, RULE, s, Sheet, textOn } from './theme';

const Money = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 4 }, bold ? s.bold : {}]}><Text>{label}</Text><Text>{value}</Text></View>
);

export function InvoicePdf({ a, i, payments }: { a: Agency; i: Invoice; payments: Payment[] }) {
  const d = i.data, paid = payments.reduce((n, p) => n + p.amount, 0), on = textOn(a.color_primary);
  return (
    <Sheet a={a} title={`Invoice ${i.number}`}>
      <Letterhead a={a} right={<><Text style={s.bold}>Invoice {i.number}</Text><Text style={s.muted}>{date(i.issued_on)}</Text></>} />
      {i.status === 'cancelled' && <Text style={{ marginTop: 12, padding: 8, backgroundColor: '#fdecea', color: '#9b1c1c', fontWeight: 700 }}>This invoice is cancelled.</Text>}
      <View style={{ marginTop: 16, padding: 22, backgroundColor: a.color_primary, color: on }}>
        <Text style={s.h1}>{d.gstin ? 'Tax invoice' : 'Invoice'}</Text><Text style={{ marginTop: 6, fontSize: 11 }}>{d.title}</Text>
      </View>
      <View style={[s.section, s.row, { gap: 24 }]}>
        <View style={{ flex: 1 }}><Heading a={a}>Billed to</Heading>
          <Text style={s.bold}>{d.customer.name}</Text>
          {[d.customer.address, d.customer.state, d.customer.phone, d.customer.email, d.customer.gstin && `GSTIN ${d.customer.gstin}`].filter(Boolean).map((l) => <Text key={l}>{l}</Text>)}
        </View>
        <View style={{ flex: 1 }}><Heading a={a}>From</Heading>
          <Text style={s.bold}>{a.name}</Text>
          {[a.address, a.state, d.gstin && `GSTIN ${d.gstin}`, d.gstin && `Place of supply: ${d.customer.state || a.state}`].filter(Boolean).map((l) => <Text key={l}>{l}</Text>)}
        </View>
      </View>
      <View style={s.section}>
        <View style={[s.row, s.muted, { paddingBottom: 5, borderBottomWidth: 0.7, borderBottomColor: RULE }]}>
          <Text style={{ flex: 1 }}>Description</Text>{d.gstin ? <Text style={{ width: 70 }}>SAC</Text> : null}<Text style={{ width: 90, textAlign: 'right' }}>Amount</Text>
        </View>
        <View style={[s.row, { paddingVertical: 9, borderBottomWidth: 0.7, borderBottomColor: RULE }]}>
          <View style={{ flex: 1, paddingRight: 16 }}>
            <Text style={s.bold}>Tour package, {d.destination}</Text>
            <Text>{date(d.start_date)} to {date(addDays(d.start_date, d.nights))}, {duration(d.nights)}, for {party(d.adults, d.children)}</Text>
            <Text style={s.muted}>Quotation {d.quote_number}.{d.includes.length ? ` Includes ${d.includes.join('; ')}.` : ''}</Text>
          </View>
          {d.gstin ? <Text style={{ width: 70 }}>{d.sac}</Text> : null}<Text style={{ width: 90, textAlign: 'right' }}>{rupees(d.taxable)}</Text>
        </View>
        <View wrap={false} style={{ width: 240, alignSelf: 'flex-end', marginTop: 8 }}>
          {d.cgst + d.sgst > 0 && <><Money label={`CGST ${d.gstRate / 2}%`} value={rupees(d.cgst)} /><Money label={`SGST ${d.gstRate / 2}%`} value={rupees(d.sgst)} /></>}
          {d.igst > 0 && <Money label={`IGST ${d.gstRate}%`} value={rupees(d.igst)} />}
          {d.roundOff !== 0 && <Money label="Round off" value={rupees(d.roundOff)} />}
          <View style={{ borderTopWidth: 2, borderTopColor: a.color_accent, marginTop: 4, paddingTop: 4, fontSize: 12 }}><Money bold label="Total" value={rupees(d.total)} /></View>
          {paid > 0 && <Money label="Received" value={rupees(paid)} />}
          {i.status === 'issued' && <Money bold label="Balance due" value={rupees(d.total - paid)} />}
        </View>
      </View>
      {payments.length > 0 && <View style={s.section}><Heading a={a}>Payments received</Heading>
        {payments.map((p) => <Money key={p.id} label={[date(p.paid_on), p.method, p.note].filter(Boolean).join(', ')} value={rupees(p.amount)} />)}</View>}
      {a.payment_details.trim() ? <View style={s.section} wrap={false}><Heading a={a}>How to pay</Heading>{linesOf(a.payment_details).map((l) => <Text key={l}>{l}</Text>)}</View> : null}
      {a.cancellation.trim() ? <View style={s.section}><Heading a={a}>Cancellation policy</Heading>{linesOf(a.cancellation).map((l) => <Text key={l}>{l}</Text>)}</View> : null}
    </Sheet>
  );
}
