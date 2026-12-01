const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(d: Date): { date: number; time: number } {
  const date = ((Math.max(0, d.getUTCFullYear() - 1980) & 0x7f) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const time = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2);
  return { date, time };
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function zipText(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

const U16 = (v: number): number[] => [v & 0xff, (v >>> 8) & 0xff];
const U32 = (v: number): number[] => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];

export function buildStoreZip(entries: ZipEntry[], now = new Date()): Uint8Array {
  const { date: dosDate, time: dosTime } = dosDateTime(now);
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = zipText(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const lfh: number[] = [
      0x50, 0x4b, 0x03, 0x04,
      ...U16(20),
      ...U16(0x0800),
      ...U16(0),
      ...U16(dosTime),
      ...U16(dosDate),
      ...U32(crc),
      ...U32(size),
      ...U32(size),
      ...U16(nameBytes.length),
      ...U16(0)
    ];
    const lfhBytes = new Uint8Array(lfh);
    chunks.push(lfhBytes, nameBytes, entry.data);

    const cd: number[] = [
      0x50, 0x4b, 0x01, 0x02,
      ...U16(20), ...U16(20),
      ...U16(0x0800),
      ...U16(0),
      ...U16(dosTime),
      ...U16(dosDate),
      ...U32(crc),
      ...U32(size),
      ...U32(size),
      ...U16(nameBytes.length),
      ...U16(0), ...U16(0),
      ...U16(0), ...U16(0),
      ...U32(0),
      ...U32(offset)
    ];
    central.push(new Uint8Array(cd), nameBytes);

    offset += lfhBytes.length + nameBytes.length + size;
  }

  const centralStart = offset;
  let centralSize = 0;
  for (const c of central) centralSize += c.length;

  const eocd: number[] = [
    0x50, 0x4b, 0x05, 0x06,
    ...U16(0), ...U16(0),
    ...U16(entries.length), ...U16(entries.length),
    ...U32(centralSize),
    ...U32(centralStart),
    ...U16(0)
  ];

  const total = centralStart + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of [...chunks, ...central, new Uint8Array(eocd)]) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
