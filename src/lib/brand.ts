/** Every colour on screen is worked out here from two colours, the agency's main and accent colour. */
export type Brand = { color_primary: string; color_accent: string };
/** Read from the Ghar Beyond logo: the lettering and the top of the sun. */
export const LOGO: Brand = { color_primary: '#002b5b', color_accent: '#fb8000' };

/** Agencies set up before the logo's colours were used still hold the old starting pair. */
export const currentBrand = <T extends Brand>(a: T): T =>
  a.color_primary.toLowerCase() === '#0b1f33' && a.color_accent.toLowerCase() === '#f28c38' ? { ...a, ...LOGO } : a;

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, share: number) => hex(rgb(a).map((v, i) => v * share + rgb(b)[i] * (1 - share)) as RGB);
const light = (h: string) => rgb(h).map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
function hsl(h: string): RGB {
  const [r, g, b] = rgb(h).map((v) => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (!d) return [0, 0, l];
  return [60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4), d / (1 - Math.abs(2 * l - 1)), l];
}
const fromHsl = (h: number, s: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return hex([f(0), f(8), f(4)]); };
/** Moves a colour towards black or white in small steps until it can be read on the other one. */
const until = (c: string, on: string, min: number, to: string) => { for (let i = 0; i < 60 && contrast(c, on) < min; i++) c = mix(c, to, 0.95); return c; };

export function shades({ color_primary, color_accent }: Brand) {
  const white = '#ffffff';
  const navy = until(color_primary, white, 9, '#000000'), deep = mix(navy, '#000000', 0.82);
  const accent = until(color_accent, deep, 5, white), [h, s, l] = hsl(navy), [ah, as, al] = hsl(accent);
  const tint = (share: number) => mix(navy, white, share);
  return {
    navy, deep, 'navy-2': until(fromHsl(h, s, l + 0.06), white, 8, '#000000'),
    orange: accent, gold: until(fromHsl((ah + 12) % 360, as, al), navy, 5.5, white),
    blue: until(fromHsl(h, s * 0.8, l + 0.17), white, 5.6, '#000000'),
    page: tint(0.06), wash: tint(0.03), 'wash-2': tint(0.08), rule: tint(0.13), 'rule-strong': until(tint(0.5), white, 3.3, '#000000'), soft: mix(white, navy, 0.8),
    ink: mix(navy, '#1a1a1a', 0.6), muted: until(mix(navy, '#8a8f96', 0.45), white, 5.6, '#000000'),
  };
}
export const brandCss = (b: Brand) => `html:root{${Object.entries(shades(b)).map(([k, v]) => `--${k}:${v}`).join(';')}}`;

/** The main and accent colour of a picture (RGBA bytes): its most common dark colour and its most common bright, warm-or-vivid one. */
export function pickColours(px: Uint8ClampedArray | Uint8Array): Brand | null {
  const seen = new Map<number, [number, number, number, number]>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4), e = seen.get(k) ?? [0, 0, 0, 0];
    e[0]++; e[1] += px[i]; e[2] += px[i + 1]; e[3] += px[i + 2]; seen.set(k, e);
  }
  const all = [...seen.values()].map(([n, r, g, b]) => { const c = hex([r / n, g / n, b / n]), [h, s, l] = hsl(c); return { n, c, h, s, l }; });
  const top = (list: typeof all) => list.sort((a, b) => b.n - a.n)[0];
  const main = top(all.filter((x) => x.l < 0.45 && x.s > 0.25)) ?? top(all.filter((x) => x.l < 0.45));
  if (!main) return null;
  const apart = (x: { h: number }) => { const d = Math.abs(x.h - main.h); return Math.min(d, 360 - d) > 30; };
  const vivid = all.filter((x) => x.s > 0.5 && x.l > 0.35 && x.l < 0.75 && apart(x)), size = (l: typeof all) => l.reduce((t, x) => t + x.n, 0);
  const family = vivid.map((x) => vivid.filter((y) => Math.abs(x.h - y.h) < 18)).sort((p, q) => size(q) - size(p))[0] ?? [];
  // a shaded area, like a sun, counts as one colour: its deepest shade that covers a real part of it
  const accent = family.filter((x) => x.n >= size(family) * 0.03).sort((p, q) => light(p.c) - light(q.c))[0] ?? top(family);
  return { color_primary: main.c, color_accent: accent?.c ?? LOGO.color_accent };
}
