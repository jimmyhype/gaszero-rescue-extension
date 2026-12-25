// Pure-Node PNG icon generator for GasZero Rescue Firefox MV3 Extension
// Generates crisp anti-aliased RGBA PNG icons (48x48, 96x96, 128x128) using Node built-in zlib.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = resolve(__dirname, "..", "icons");
const SIZES = [48, 96, 128];

// IEEE 802.3 CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type: None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

// Geometry helpers in normalized [0..1] x [0..1] icon space
function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function insideRoundedRect(x, y, margin, radius) {
  const min = margin;
  const max = 1 - margin;
  if (x < min || x > max || y < min || y > max) return false;
  const cx = x < min + radius ? min + radius : x > max - radius ? max - radius : x;
  const cy = y < min + radius ? min + radius : y > max - radius ? max - radius : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

// Shield polygon (outer & inner)
const SHIELD_OUTER = [
  [0.5, 0.13],
  [0.82, 0.25],
  [0.82, 0.5],
  [0.76, 0.67],
  [0.64, 0.8],
  [0.5, 0.88],
  [0.36, 0.8],
  [0.24, 0.67],
  [0.18, 0.5],
  [0.18, 0.25],
];

const SHIELD_INNER = [
  [0.5, 0.2],
  [0.75, 0.3],
  [0.75, 0.49],
  [0.7, 0.63],
  [0.6, 0.74],
  [0.5, 0.81],
  [0.4, 0.74],
  [0.3, 0.63],
  [0.25, 0.49],
  [0.25, 0.3],
];

// Lightning bolt polygon (fuel / zero-gas spark)
const BOLT = [
  [0.55, 0.27],
  [0.34, 0.54],
  [0.49, 0.54],
  [0.44, 0.75],
  [0.67, 0.46],
  [0.52, 0.46],
];

function sampleColor(u, v) {
  if (!insideRoundedRect(u, v, 0.03, 0.2)) {
    return [0, 0, 0, 0];
  }
  // Subtle slate border
  if (!insideRoundedRect(u, v, 0.065, 0.17)) {
    return [30, 41, 59, 255]; // #1e293b
  }

  // Obsidian background gradient (#0f172a -> #070b14)
  let r = Math.round(15 - 8 * (u * 0.4 + v * 0.6));
  let g = Math.round(23 - 12 * (u * 0.4 + v * 0.6));
  let b = Math.round(42 - 22 * (u * 0.4 + v * 0.6));

  if (pointInPolygon(u, v, SHIELD_OUTER)) {
    if (pointInPolygon(u, v, SHIELD_INNER)) {
      // Soft emerald glow fill inside shield
      r = 10;
      g = 38;
      b = 34;
    } else {
      // Crisp emerald shield ring (#10b981 -> #059669)
      r = Math.round(16 - 11 * v);
      g = Math.round(185 - 35 * v);
      b = Math.round(129 - 24 * v);
    }
  }

  if (pointInPolygon(u, v, BOLT)) {
    // Vibrant amber/gold lightning bolt (#fbbf24 -> #f59e0b)
    r = Math.round(251 - 6 * v);
    g = Math.round(191 - 33 * v);
    b = Math.round(36 - 25 * v);
  }

  return [r, g, b, 255];
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 4; // 4x4 supersampling for clean anti-aliased edges
  const inv = 1 / (ss * ss);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const [sr, sg, sb, sa] = sampleColor(u, v);
          rAcc += sr * (sa / 255);
          gAcc += sg * (sa / 255);
          bAcc += sb * (sa / 255);
          aAcc += sa;
        }
      }

      const alpha = aAcc * inv;
      const idx = (y * size + x) * 4;
      if (alpha > 0.5) {
        const norm = 255 / alpha;
        rgba[idx] = Math.min(255, Math.round(rAcc * inv * norm));
        rgba[idx + 1] = Math.min(255, Math.round(gAcc * inv * norm));
        rgba[idx + 2] = Math.min(255, Math.round(bAcc * inv * norm));
        rgba[idx + 3] = Math.min(255, Math.round(alpha));
      }
    }
  }

  return encodePng(size, size, rgba);
}

mkdirSync(ICONS_DIR, { recursive: true });
for (const size of SIZES) {
  const outPath = resolve(ICONS_DIR, `icon-${size}.png`);
  const png = renderIcon(size);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
