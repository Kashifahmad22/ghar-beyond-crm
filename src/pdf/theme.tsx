import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import path from 'node:path';
import { Children, type ReactNode } from 'react';
import type { Agency } from '@/lib/agency';

const font = (f: string) => path.join(process.cwd(), 'assets/fonts', f);
Font.register({ family: 'DM Sans', fonts: [{ src: font('DMSans_400Regular.ttf') }, { src: font('DMSans_700Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Devanagari', fonts: [{ src: font('NotoSansDevanagari_400Regular.ttf') }, { src: font('NotoSansDevanagari_700Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Playfair', src: font('PlayfairDisplay_600SemiBold.ttf') });
Font.registerHyphenationCallback((w) => [w]);

export const INK = '#263746', MUTED = '#5c6a75', RULE = '#dfe5ea', WASH = '#f5f8fa';
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** White or dark text, whichever reads better on the agency's own colour. */
export const textOn = (hex: string) => (1.05 / (luminance(hex) + 0.05) >= 4.5 ? '#ffffff' : '#14202b');

export const s = StyleSheet.create({
  page: { fontFamily: ['DM Sans', 'Devanagari'], fontSize: 9.5, color: INK, paddingTop: 34, paddingBottom: 58, paddingHorizontal: 40 },
  h1: { fontFamily: ['Playfair', 'Devanagari'], fontSize: 26, lineHeight: 1.15 },
  h2: { fontFamily: ['Playfair', 'Devanagari'], fontSize: 15, lineHeight: 1.2, marginBottom: 7 },
  section: { marginTop: 20 },
  bold: { fontWeight: 700 }, muted: { color: MUTED },
  row: { flexDirection: 'row' },
  footer: { position: 'absolute', left: 40, right: 40, bottom: 22, paddingTop: 7, borderTopWidth: 0.7, borderTopColor: RULE, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: MUTED },
});

export const logoSrc = (a: Agency) => (a.logo ? { data: a.logo, format: a.logo_mime === 'image/png' ? ('png' as const) : ('jpg' as const) } : null);

export function Letterhead({ a, right }: { a: Agency; right: ReactNode }) {
  const logo = logoSrc(a);
  return (
    <View style={[s.row, { justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 2, borderBottomColor: a.color_accent }]}>
      <View style={[s.row, { alignItems: 'center', gap: 12, maxWidth: 330 }]}>
        {logo && <Image src={logo} style={{ height: 58, width: 68, objectFit: 'contain' }} />}
        <View style={{ flexShrink: 1 }}>
          <Text style={{ fontFamily: ['Playfair', 'Devanagari'], fontSize: 17, lineHeight: 1.2, color: a.color_primary }}>{a.name}</Text>
          {a.tagline ? <Text style={[s.muted, { fontSize: 8.5 }]}>{a.tagline}</Text> : null}
        </View>
      </View>
      <View style={{ textAlign: 'right', maxWidth: 190 }}>{right}</View>
    </View>
  );
}
export const Heading = ({ a, children }: { a: Agency; children: ReactNode }) => <Text style={[s.h2, { color: a.color_primary }]}>{children}</Text>;

/** A headed section whose heading never stands alone at the foot of a page. */
export function Section({ a, title, children }: { a: Agency; title: string; children: ReactNode }) {
  const [first, ...rest] = Children.toArray(children);
  return <View style={s.section}><View wrap={false}><Heading a={a}>{title}</Heading>{first}</View>{rest}</View>;
}
export const Bullets = ({ a, items }: { a: Agency; items: readonly string[] }) => (
  <View style={{ gap: 3 }}>
    {items.map((t, i) => (
      <View key={i} style={[s.row, { gap: 7 }]} wrap={false}>
        <View style={{ width: 4, height: 4, marginTop: 5, backgroundColor: a.color_accent }} />
        <Text style={{ flex: 1 }}>{t}</Text>
      </View>
    ))}
  </View>
);
export function Sheet({ a, title, children }: { a: Agency; title: string; children: ReactNode }) {
  return (
    <Document title={title} author={a.name}>
      <Page size="A4" style={s.page}>
        {/* Line height stays off the page itself: with it there, react-pdf drops the footer. */}
        <View style={{ lineHeight: 1.45 }}>{children}</View>
        <View style={s.footer} fixed>
          <Text style={{ maxWidth: 420 }}>{[a.phone, a.email, a.website].filter(Boolean).join('   ')}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
