import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const publicDir = path.join(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });

// CRC32 lookup table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crc = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Deterministic 16x16 voxel grass + diamond emblem art
function sampleVoxelPixel(gx, gy) {
  // Border highlight / shadow
  const isTopEdge = gy === 0;
  const isBottomEdge = gy === 15;
  const isLeftEdge = gx === 0;
  const isRightEdge = gx === 15;

  // Grass overhang profile
  const grassBottom = [4, 5, 4, 6, 5, 4, 5, 7, 6, 4, 5, 6, 4, 5, 4, 4][gx];
  let r = 122;
  let g = 83;
  let b = 55;

  if (gy <= grassBottom) {
    // Grass layer
    const hash = ((gx * 73 + gy * 139) % 11) - 5;
    r = gy <= 1 ? 114 : 90;
    g = gy <= 1 ? 196 : 168;
    b = gy <= 1 ? 82 : 66;
    if (gy === grassBottom) {
      r -= 16;
      g -= 22;
      b -= 14;
    }
    r += hash;
    g += hash;
    b += hash;
  } else {
    // Dirt texture
    const cell = (gx * 37 + gy * 97) % 17;
    if (cell < 3) {
      r = 92;
      g = 60;
      b = 38;
    } else if (cell > 13) {
      r = 144;
      g = 100;
      b = 67;
    } else if (cell === 7) {
      r = 108;
      g = 108;
      b = 112;
    }
  }

  // Centered emerald/diamond core badge in middle (gx 6..9, gy 8..11)
  if (gx >= 6 && gx <= 9 && gy >= 8 && gy <= 11) {
    const inner = gx >= 7 && gx <= 8 && gy >= 9 && gy <= 10;
    const corner = (gx === 6 || gx === 9) && (gy === 8 || gy === 11);
    if (!corner) {
      if (inner) {
        r = 166;
        g = 248;
        b = 238;
      } else {
        r = 49;
        g = 214;
        b = 198;
      }
    }
  }

  // Subtle pixel block bevel
  if (isTopEdge || isLeftEdge) {
    r += 18;
    g += 18;
    b += 18;
  } else if (isBottomEdge || isRightEdge) {
    r -= 24;
    g -= 24;
    b -= 24;
  }

  return [
    Math.max(0, Math.min(255, r)),
    Math.max(0, Math.min(255, g)),
    Math.max(0, Math.min(255, b)),
    255,
  ];
}

function renderIcon(size, safeMarginRatio) {
  const buf = Buffer.alloc(size * size * 4);
  const margin = Math.round(size * safeMarginRatio);
  const innerSize = size - margin * 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      if (x < margin || x >= margin + innerSize || y < margin || y >= margin + innerSize) {
        // Full-bleed dark forest background for maskable safe-zone
        const shade = ((Math.floor(x / 16) + Math.floor(y / 16)) % 2) * 4;
        buf[idx] = 19 + shade;
        buf[idx + 1] = 34 + shade;
        buf[idx + 2] = 24 + shade;
        buf[idx + 3] = 255;
      } else {
        const gx = Math.min(15, Math.floor(((x - margin) * 16) / innerSize));
        const gy = Math.min(15, Math.floor(((y - margin) * 16) / innerSize));
        const [r, g, b, a] = sampleVoxelPixel(gx, gy);
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = a;
      }
    }
  }
  return encodePng(size, size, buf);
}

const targets = [
  { file: 'apple-touch-icon.png', size: 180, margin: 0.06 },
  { file: 'pwa-192x192.png', size: 192, margin: 0 },
  { file: 'pwa-512x512.png', size: 512, margin: 0 },
  { file: 'pwa-maskable-512x512.png', size: 512, margin: 0.15 },
];

for (const t of targets) {
  const png = renderIcon(t.size, t.margin);
  fs.writeFileSync(path.join(publicDir, t.file), png);
  console.log(`Generated ${t.file} (${png.length} bytes)`);
}
