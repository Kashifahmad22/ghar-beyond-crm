import type { MetadataRoute } from 'next';
import { LOGO, shades } from '@/lib/brand';

/** Lets a phone add the app to its home screen and open it full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ghar Beyond CRM', short_name: 'Ghar Beyond', start_url: '/trips', display: 'standalone', background_color: shades(LOGO).deep, theme_color: shades(LOGO).deep,
    icons: [192, 512].flatMap((n) => (['any', 'maskable'] as const).map((purpose) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))),
  };
}
