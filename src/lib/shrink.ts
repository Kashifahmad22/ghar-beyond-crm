const BIG = 3.5 * 1024 * 1024, SIDE = 3000;

/** A phone photo is often 5 to 12 MB, more than some hosts accept. Rates stay readable at 3000 pixels. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size <= BIG) return file;
  try {
    const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, SIDE / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); // transparent PNGs would turn black
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const small = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', 0.85));
    return small && small.size < file.size ? new File([small], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
