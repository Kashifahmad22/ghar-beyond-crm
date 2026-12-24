import { expect, test } from 'vitest';
import { brandCss, contrast, currentBrand, LOGO, pickColours, shades } from '../src/lib/brand';

const agencies: [string, string][] = [['#002b5b', '#fb8000'], ['#ffee00', '#111111'], ['#ffffff', '#ffffff'], ['#000000', '#000000'], ['#d81b60', '#00e5ff'], ['#7cb342', '#5e35b1']];
test.each(agencies)('every text stays readable for %s with %s', (color_primary, color_accent) => {
  const s = shades({ color_primary, color_accent });
  for (const [text, on] of [['#ffffff', s.navy], ['#ffffff', s.deep], ['#ffffff', s['navy-2']], [s.soft, s.navy], [s.soft, s['navy-2']], [s.soft, s.deep], [s.deep, s.orange], [s.deep, s.gold], [s.gold, s['navy-2']],
    [s.blue, '#ffffff'], [s.blue, s.wash], [s.muted, '#ffffff'], [s.muted, s.wash], [s.muted, s['wash-2']], [s.ink, s.wash], [s.navy, s['wash-2']]]) expect(contrast(text, on), `${text} on ${on}`).toBeGreaterThanOrEqual(4.5);
});
test('field edges can be seen', () => agencies.forEach(([color_primary, color_accent]) => expect(contrast(shades({ color_primary, color_accent })['rule-strong'], '#ffffff')).toBeGreaterThan(3)));
test('the logo keeps its exact colours', () => expect(shades(LOGO)).toMatchObject({ navy: '#002b5b', orange: '#fb8000' }));
test('only the untouched old pair becomes the logo pair', () => {
  expect(currentBrand({ color_primary: '#0B1F33', color_accent: '#f28c38' })).toEqual(LOGO);
  expect(currentBrand({ color_primary: '#0b1f33', color_accent: '#123456' }).color_primary).toBe('#0b1f33');
});
test('the style holds colours only', () => expect(brandCss(LOGO)).toMatch(/^html:root\{(--[a-z0-9-]+:#[0-9a-f]{6};?)+\}$/));
test('a new logo gives its own colours', () => {
  const dots = (n: number, ...c: number[]) => Array.from({ length: n }, () => c).flat();
  const px = Uint8Array.from([...dots(500, 255, 255, 255, 255), ...dots(90, 0, 80, 40, 255), ...dots(40, 230, 30, 60, 255), ...dots(900, 9, 9, 200, 0)]);
  expect(pickColours(px)).toEqual({ color_primary: '#005028', color_accent: '#e61e3c' });
  expect(pickColours(Uint8Array.from(dots(50, 255, 255, 255, 255)))).toBeNull();
});
