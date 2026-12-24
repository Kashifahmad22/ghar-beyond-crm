import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import path from 'node:path';
import { Children, type ReactNode } from 'react';
import type { Agency } from '@/lib/agency';

const font = (f: string) => path.join(process.cwd(), 'assets/fonts', f);
Font.register({ family: 'DM Sans', fonts: [{ src: font('DMSans_400Regular.ttf') }, { src: font('DMSans_700Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Devanagari', fonts: [{ src: font('NotoSansDevanagari_400Regular.ttf') }, { src: font('NotoSansDevanagari_700Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Playfair', fonts: [
  { src: font('PlayfairDisplay_600SemiBold.ttf') }, { src: font('PlayfairDisplay_800ExtraBold.ttf'), fontWeight: 800 },
] });
Font.register({ family: 'Playfair Italic', src: font('PlayfairDisplay_600SemiBold_Italic.ttf') });
Font.registerHyphenationCallback((w) => [w]);

export const INK = '#263746', MUTED = '#566572', RULE = '#dbe3e9';
/** A light wash of the agency's own colour, for panels. */
export const tint = (hex: string, strength = 0.06) =>
  '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * strength).toString(16).padStart(2, '0')).join('');
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** White or dark text, whichever reads better on the agency's own colour. */
export const textOn = (hex: string) => (1.05 / (luminance(hex) + 0.05) >= 4.5 ? '#ffffff' : '#14202b');
/** The agency's accent, darkened just until it reads as small text on white. */
export const accentText = (hex: string) => {
  let c = hex;
  while (1.05 / (luminance(c) + 0.05) < 4.5) c = '#' + [1, 3, 5].map((i) => Math.floor(parseInt(c.slice(i, i + 2), 16) * 0.94).toString(16).padStart(2, '0')).join('');
  return c;
};

export const s = StyleSheet.create({
  page: { fontFamily: ['DM Sans', 'Devanagari'], fontSize: 9, color: INK, paddingTop: 30, paddingBottom: 50, paddingHorizontal: 36 },
  h1: { fontFamily: ['Playfair', 'Devanagari'], fontSize: 26, lineHeight: 1.15 },
  h2: { fontFamily: ['Playfair', 'Devanagari'], fontSize: 13, lineHeight: 1.2, marginBottom: 5 },
  section: { marginTop: 15 },
  bold: { fontWeight: 700 }, muted: { color: MUTED },
  row: { flexDirection: 'row' },
  footer: { position: 'absolute', left: 36, right: 36, bottom: 20, paddingTop: 6, borderTopWidth: 0.7, borderTopColor: RULE, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: MUTED },
});

export const logoSrc = (a: Agency) => (a.logo ? { data: a.logo, format: a.logo_mime === 'image/png' ? ('png' as const) : ('jpg' as const) } : null);

/** The top of every document: who it is from on the left, what it is on the right. */
export function Letterhead({ a, title, facts }: { a: Agency; title: string; facts: [string, string][] }) {
  const logo = logoSrc(a);
  return (
    <View style={[s.row, { justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: 11, borderBottomWidth: 2, borderBottomColor: a.color_accent }]}>
      <View style={[s.row, { alignItems: 'center', gap: 11, width: 315 }]}>
        {logo && <Image src={logo} style={{ height: 60, width: 68, objectFit: 'contain' }} />}
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: ['Playfair', 'Devanagari'], fontSize: 20, fontWeight: 800, lineHeight: 1.15, color: a.color_primary }}>{a.name}</Text>
          {a.tagline ? <Text style={{ fontFamily: ['Playfair Italic', 'Devanagari'], fontWeight: 700, fontSize: 10.5, lineHeight: 1.4, marginTop: 1, color: accentText(a.color_accent) }}>{a.tagline}</Text> : null}
          {a.address ? <Text style={{ fontSize: 8, lineHeight: 1.35, marginTop: 4 }}>{a.address}</Text> : null}
          {a.gstin ? <Text style={{ fontSize: 8, lineHeight: 1.35 }}>GSTIN {a.gstin}</Text> : null}
        </View>
      </View>
      <View style={{ width: 178 }}>
        <Text style={{ fontFamily: ['Playfair', 'Devanagari'], fontSize: 20, lineHeight: 1.2, textAlign: 'right', color: a.color_primary, marginBottom: 5 }}>{title}</Text>
        {facts.map(([k, v]) => <View key={k} style={[s.row, { justifyContent: 'space-between' }]}><Text style={s.muted}>{k}</Text><Text style={s.bold}>{v}</Text></View>)}
      </View>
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
        <View style={{ width: 4, height: 4, marginTop: 4, backgroundColor: a.color_accent }} />
        <Text style={{ flex: 1 }}>{t}</Text>
      </View>
    ))}
  </View>
);
export function Sheet({ a, title, children }: { a: Agency; title: string; children: ReactNode }) {
  return (
    <Document title={title} author={a.name}>
      <Page size="A4" style={s.page}>
        {/* Not on the page itself, or react-pdf drops the footer. The font size must stand beside it: line height is worked out from the size on the same element. */}
        <View style={{ fontSize: 9, lineHeight: 1.4 }}>{children}</View>
        <View style={s.footer} fixed>
          <Text style={{ maxWidth: 420 }}>{[a.phone, a.email, a.website].filter(Boolean).join('   ')}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
