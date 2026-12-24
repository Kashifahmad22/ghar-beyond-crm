import { Image, Text, View } from '@react-pdf/renderer';
import type { ReactElement } from 'react';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Agency } from '@/lib/agency';
import { addDays, count, date, duration, linesOf, party, rupees } from '@/lib/format';
import type { PublicPrice, Day, Traveller } from '@/lib/types';
import { ABOUT } from '@/lib/website';
import type { StoredItem } from '@/lib/quotes';
import { Bullets, Heading, Letterhead, MUTED, RULE, s, Section, Sheet, textOn, tint } from './theme';

/** Everything the customer's copy may contain. The price has no breakdown by design. */
export type ItineraryData = {
  number: string; title: string; destination: string; start_date: string; nights: number; adults: number; children: number; pets: string;
  travellers: Traveller[]; items: StoredItem[]; days: Day[]; inclusions: string; exclusions: string; notes: string;
  customer: { name: string; phone: string }; price: PublicPrice; made_on: string;
};

function photoFor(destination: string) {
  const f = path.join(process.cwd(), 'assets/destinations', destination.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') + '.jpg');
  return existsSync(f) ? f : null;
}
const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={{ width: '33.33%', paddingRight: 10, marginBottom: 6 }}><Text style={s.muted}>{label}</Text><Text style={s.bold}>{value}</Text></View>
);
const Cell = ({ w, children, bold }: { w: string; children: string; bold?: boolean }) => <Text style={[{ width: w, paddingRight: 8 }, bold ? s.bold : {}]}>{children}</Text>;
const Row = ({ children, head }: { children: React.ReactNode; head?: boolean }) => (
  <View wrap={false} style={[s.row, { paddingVertical: 5, borderBottomWidth: 0.7, borderBottomColor: RULE }, head ? { color: MUTED, paddingTop: 0 } : {}]}>{children}</View>
);

export function Itinerary({ a, q }: { a: Agency; q: ItineraryData }) {
  const photo = photoFor(q.destination), on = textOn(a.color_primary), about = a.is_host && ABOUT[q.destination.trim().toLowerCase()];
  const stays = q.items.filter((i) => i.kind === 'hotel').sort((x, y) => x.day - y.day);
  const rides = q.items.filter((i) => i.kind === 'vehicle').sort((x, y) => x.day - y.day);
  const others = q.items.filter((i) => i.kind === 'other');
  const lists = [['What is included', [...linesOf(q.inclusions), ...others.map((o) => o.label)]], ['What is not included', linesOf(q.exclusions)]] as const;
  return (
    <Sheet a={a} title={`${q.title}, ${q.number}`}>
      <Letterhead a={a} title="Itinerary" facts={[['Quotation', q.number], ['Date', date(q.made_on)]]} />
      <View style={{ marginTop: 12, flexDirection: 'row', backgroundColor: a.color_primary, minHeight: photo ? 140 : 84 }} wrap={false}>
        <View style={{ flex: 1, paddingHorizontal: 20, paddingVertical: 14, justifyContent: 'center', color: on }}>
          <Text style={s.h1}>{q.title}</Text>
          {about && <Text style={{ marginTop: 5, fontSize: 10, lineHeight: 1.4 }}>{about}</Text>}
          <Text style={{ marginTop: 5, fontSize: 10, lineHeight: 1.4 }}>{duration(q.nights)}</Text>
          <Text style={{ fontSize: 10, lineHeight: 1.4 }}>Prepared for {q.customer.name}</Text>
        </View>
        {photo && <View style={{ width: 215 }}><Image src={photo} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} /></View>}
      </View>
      <View style={[s.row, { flexWrap: 'wrap', marginTop: 12 }]}>
        <Fact label="Destination" value={q.destination} />
        <Fact label="Starts" value={date(q.start_date, true)} />
        <Fact label="Ends" value={date(addDays(q.start_date, q.nights), true)} />
        <Fact label="Travellers" value={party(q.adults, q.children)} />
        {rides[0] && <Fact label="Transport" value={rides[0].label} />}
        {q.pets ? <Fact label="Pets" value={q.pets} /> : null}
      </View>
      {q.travellers.length > 0 && <Text style={s.muted}>{q.travellers.map((t) => [t.name, t.gender, t.age && `${t.age} yrs`].filter(Boolean).join(', ')).join('; ')}</Text>}

      {q.days.length > 0 && <Section a={a} title="Day by day">
        {q.days.map((d, n) => (
          <View key={n} wrap={false} style={[s.row, { gap: 12, paddingVertical: 6, borderTopWidth: 0.7, borderTopColor: RULE }]}>
            <View style={{ width: 74 }}><Text style={[s.bold, { color: a.color_primary }]}>Day {n + 1}</Text><Text style={[s.muted, { fontSize: 8, lineHeight: 1.4 }]}>{date(addDays(q.start_date, n), true)}</Text></View>
            <View style={{ flex: 1 }}><Text style={[s.bold, { fontSize: 10, lineHeight: 1.4 }]}>{d.title}</Text><Text>{d.description}</Text></View>
          </View>
        ))}
      </Section>}

      {stays.length > 0 && <Section a={a} title="Where you stay">
        {[<Row head key="head"><Cell w="38%">Hotel</Cell><Cell w="32%">Room and meals</Cell><Cell w="18%">Check in</Cell><Cell w="12%">Nights</Cell></Row>,
        ...stays.map((h) => (
          <Row key={h.id}>
            <View style={{ width: '38%', paddingRight: 8 }}>
              <Text style={s.bold}>{h.label}</Text>
              <Text style={s.muted}>{[h.info?.area, h.info?.stars && `${h.info.stars} star`].filter(Boolean).join(', ')}</Text>
            </View>
            <View style={{ width: '32%', paddingRight: 8 }}>
              <Text>{h.info?.option}</Text>
              <Text style={s.muted}>{[count(h.qty, 'room'), h.extraAdults + h.childBed > 0 && count(h.extraAdults + h.childBed, 'extra bed')].filter(Boolean).join(', ')}</Text>
            </View>
            <Cell w="18%">{date(addDays(q.start_date, h.day - 1))}</Cell><Cell w="12%">{String(h.units)}</Cell>
          </Row>
        ))].reduce<ReactElement[]>((rows, r, n) => (n === 1 ? [<View key="first">{rows[0]}{r}</View>] : [...rows, r]), [])}
      </Section>}

      {rides.length > 0 && <Section a={a} title="How you travel">
        {rides.map((v) => {
          const daily = v.option?.includes('"day"');
          return (
            <Row key={v.id}>
              <View style={{ width: '70%', paddingRight: 8 }}>
                <Text style={s.bold}>{v.qty > 1 ? `${v.qty} x ` : ''}{v.label}</Text>
                <Text style={s.muted}>{[v.info?.seats && `${v.info.seats} seats`, !/^Per /.test(v.info?.option ?? '') && v.info?.option].filter(Boolean).join(', ')}</Text>
              </View>
              <Cell w="30%">{daily && v.units > 1 ? `Day ${v.day} to day ${v.day + v.units - 1}` : `Day ${v.day}`}</Cell>
            </Row>
          );
        })}
      </Section>}

      <View wrap={false} style={[s.section, { backgroundColor: tint(a.color_primary), paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <View><Text style={[s.bold, { fontSize: 11, lineHeight: 1.4 }]}>Total for {party(q.adults, q.children)}</Text>
          <Text style={s.muted}>{q.price.gst > 0 ? `${rupees(q.price.taxable)} plus ${q.price.gstRate}% GST of ${rupees(q.price.gst)}, rounded` : duration(q.nights)}</Text></View>
        <Text style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2, color: a.color_primary }}>{rupees(q.price.total)}</Text>
      </View>
      <View wrap={lists.some(([, l]) => l.length > 20)} style={[s.section, s.row, { gap: 24 }]}>
        {lists.map(([title, items]) => items.length > 0 && <View key={title} style={{ flex: 1 }}><Heading a={a}>{title}</Heading><Bullets a={a} items={items} /></View>)}
      </View>

      {q.notes ? <View style={s.section}><Heading a={a}>Please note</Heading><Text>{q.notes}</Text></View> : null}
      {([['Documents to carry', a.documents], ['Cancellation policy', a.cancellation], ['Terms and conditions', a.terms]] as const).map(([t, body]) =>
        body.trim() ? <Section key={t} a={a} title={t}>{linesOf(body).map((l, n) => <View key={n} style={{ marginBottom: 3 }}><Bullets a={a} items={[l]} /></View>)}</Section> : null)}
    </Sheet>
  );
}
