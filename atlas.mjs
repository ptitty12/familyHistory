// Store each scan once. The signed-in reader fetches individual images while
// the offline download restores the original inline JPEGs, one at a time.
const jpeg = 'data:image/jpeg;base64,';
const slot = /\/scans\/(\d+)\.jpg/g;

export function splitAtlas(input, saveScan) {
  if (input.includes('/scans/')) throw new Error('Use the offline atlas with embedded JPEGs.');
  let count = 0;
  const html = input.replace(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g, (_, encoded) => {
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.readUInt16BE(0) !== 0xffd8 || bytes.toString('base64') !== encoded) {
      throw new Error('Invalid JPEG in the atlas.');
    }
    saveScan(++count, bytes);
    return '/scans/' + count + '.jpg';
  });
  if (!count || html.includes(jpeg)) throw new Error('Expected embedded JPEG scans.');
  return { html, count, size: Buffer.byteLength(input) };
}

export async function* offlineAtlas(html, readScan) {
  let offset = 0;
  for (const match of html.matchAll(slot)) {
    yield html.slice(offset, match.index) + jpeg;
    yield (await readScan(Number(match[1]))).toString('base64');
    offset = match.index + match[0].length;
  }
  yield html.slice(offset);
}
