'use client';
import { useState } from 'react';
import { pickColours } from '@/lib/brand';
import { Field } from './forms';

/** The logo and the two colours. A new logo fills in its own colours, which can still be changed before saving. */
export function LogoColours({ hasLogo, primary, accent }: { hasLogo: boolean; primary: string; accent: string }) {
  const [c, setC] = useState({ color_primary: primary, color_accent: accent });
  const [found, setFound] = useState(false);
  async function read(file?: File) {
    setFound(false);
    if (!file) return;
    try {
      const img = await createImageBitmap(file), k = Math.min(1, 200 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
      const x = cv.getContext('2d')!; x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, cv.width, cv.height);
      const got = pickColours(x.getImageData(0, 0, cv.width, cv.height).data);
      if (got) { setC(got); setFound(true); }
    } catch { /* not a picture: saving says so */ }
  }
  return <>
    <Field label="Logo" w="w12" hint={found ? 'The two colours below were read from this logo. Change them if you like, then save.' : hasLogo ? 'A logo is set. Choose a file to replace it.' : 'PNG or JPG, up to 2 MB.'}>
      {(id) => <input id={id} name="logo" type="file" accept="image/png,image/jpeg" onChange={(e) => read(e.target.files?.[0])} />}</Field>
    <Field label="Main colour" w="w6">{(id) => <input id={id} type="color" name="color_primary" value={c.color_primary} onChange={(e) => setC({ ...c, color_primary: e.target.value })} />}</Field>
    <Field label="Accent colour" w="w6">{(id) => <input id={id} type="color" name="color_accent" value={c.color_accent} onChange={(e) => setC({ ...c, color_accent: e.target.value })} />}</Field>
  </>;
}
