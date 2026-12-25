// Pure-Node deterministic PKZIP builder for Firefox AMO submission
// Uses POSIX forward-slash paths strictly (required by Mozilla AMO Linux validators).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST_DIR = resolve(ROOT, "dist");
const OUT_ZIP = resolve(DIST_DIR, "gaszero-rescue-firefox.zip");

const FILES_TO_PACKAGE = [
  "manifest.json",
  "src/popup.html",
  "src/popup.css",
  "src/popup.js",
  "icons/icon-48.png",
  "icons/icon-96.png",
  "icons/icon-128.png",
  "LICENSE",
  "PRIVACY.md",
];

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

function buildZip(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  // Deterministic DOS timestamp: 2026-01-01 00:00:00
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of entries) {
    const posixName = entry.name.replace(/\\/g, "/");
    const nameBuf = Buffer.from(posixName, "utf8");
    const rawBuf = entry.data;
    const crc = crc32(rawBuf);
    const deflated = deflateRawSync(rawBuf, { level: 9 });

    const useDeflate = deflated.length < rawBuf.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : rawBuf;

    // Local File Header (30 bytes + filename)
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // signature
    local.writeUInt16LE(20, 4);         // version needed to extract (2.0)
    local.writeUInt16LE(0x0800, 6);     // general purpose bit flag (UTF-8)
    local.writeUInt16LE(method, 8);     // compression method
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(payload.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);         // extra field length

    localChunks.push(local, nameBuf, payload);

    // Central Directory File Header (46 bytes + filename)
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);   // signature
    central.writeUInt16LE(0x0314, 4);       // version made by (Unix, 2.0)
    central.writeUInt16LE(20, 6);           // version needed
    central.writeUInt16LE(0x0800, 8);       // UTF-8 flag
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(payload.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);           // extra len
    central.writeUInt16LE(0, 32);           // comment len
    central.writeUInt16LE(0, 34);           // disk start
    central.writeUInt16LE(0, 36);           // internal attrs
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // Unix rw-r--r--
    central.writeUInt32LE(offset, 42);      // relative offset of local header

    centralChunks.push(central, nameBuf);

    offset += local.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);

  // End of Central Directory Record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirBuf, eocd]);
}

const entries = [];
for (const rel of FILES_TO_PACKAGE) {
  const fullPath = resolve(ROOT, rel);
  if (!existsSync(fullPath)) {
    throw new Error(`Missing required file for Firefox package: ${rel}`);
  }
  entries.push({
    name: rel,
    data: readFileSync(fullPath),
  });
}

mkdirSync(DIST_DIR, { recursive: true });
const zipBuf = buildZip(entries);
writeFileSync(OUT_ZIP, zipBuf);
console.log(`Packaged ${entries.length} files -> ${OUT_ZIP} (${zipBuf.length} bytes)`);
