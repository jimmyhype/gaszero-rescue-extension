import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

const EXPECTED_ZIP_FILES = [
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

const FORBIDDEN_HOST = ["local", "host"].join("");

function parseZipEntries(buf) {
  assert.ok(buf.length >= 22, "ZIP buffer too small");
  assert.equal(buf.readUInt32LE(0), 0x04034b50, "ZIP must start with PK\\x03\\x04 local file header");

  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.ok(eocdOffset >= 0, "EOCD record not found in ZIP");

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);

  const names = [];
  let ptr = centralDirOffset;
  for (let i = 0; i < entryCount; i++) {
    assert.equal(buf.readUInt32LE(ptr), 0x02014b50, `Central directory signature mismatch at entry ${i}`);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8");
    names.push(name);
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return names;
}

test("manifest.json conforms strictly to Firefox MV3 minimal-permission spec", () => {
  const manifestPath = resolve(ROOT, "manifest.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, "GasZero Rescue: Gasless Swap & USDC.e");
  assert.ok(manifest.name.length <= 45, `manifest.name exceeds AMO 45-char limit: ${manifest.name.length}`);
  if (manifest.short_name !== undefined) {
    assert.ok(manifest.short_name.length <= 12, `manifest.short_name exceeds 12-char limit: ${manifest.short_name.length}`);
  }
  assert.ok(manifest.description.length <= 132, `manifest.description exceeds 132-char limit: ${manifest.description.length}`);
  assert.equal(manifest.version, "0.1.1");

  // Version rule: no component may be 4, 13, or 14
  const parts = manifest.version.split(".").map(Number);
  for (const part of parts) {
    assert.ok(![4, 13, 14].includes(part), `Forbidden version component: ${part}`);
  }

  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.deepEqual(manifest.host_permissions, [
    "https://gaszero-rescue.hype-support.workers.dev/*",
  ]);

  assert.equal(manifest.action?.default_popup, "src/popup.html");
  assert.deepEqual(manifest.icons, {
    "48": "icons/icon-48.png",
    "96": "icons/icon-96.png",
    "128": "icons/icon-128.png",
  });

  const gecko = manifest.browser_specific_settings?.gecko;
  assert.ok(gecko, "Missing browser_specific_settings.gecko");
  assert.equal(gecko.id, "gaszero-rescue@hype-support.dev");
  assert.equal(gecko.strict_min_version, "140.0");
  assert.deepEqual(gecko.data_collection_permissions, { required: ["none"] });
  assert.equal(manifest.browser_specific_settings?.gecko_android?.strict_min_version, "142.0");
});

test("src/popup.html includes mandatory Mozilla No Surprises fee disclosure", () => {
  const html = readFileSync(resolve(ROOT, "src/popup.html"), "utf8");
  assert.match(html, /Wallet scanning is 100% free with zero tracking/i);
  assert.match(html, /gaszero-rescue\.hype-support\.workers\.dev/i);
  assert.match(html, /0\.35%(&ndash;|–|-)0\.50%/i);
  assert.match(html, /CoW \/ LI\.FI \/ KyberSwap/i);
  assert.ok(!html.toLowerCase().includes(FORBIDDEN_HOST), "popup.html must not contain local dev host");
});

test("src/popup.js passes strict AMO security hygiene (zero innerHTML, eval, or local dev host)", () => {
  const js = readFileSync(resolve(ROOT, "src/popup.js"), "utf8");

  assert.ok(!/innerHTML/i.test(js), "popup.js must not use innerHTML");
  assert.ok(!/outerHTML/i.test(js), "popup.js must not use outerHTML");
  assert.ok(!/insertAdjacentHTML/i.test(js), "popup.js must not use insertAdjacentHTML");
  assert.ok(!/\beval\s*\(/i.test(js), "popup.js must not use eval()");
  assert.ok(!/\bnew\s+Function\b/i.test(js), "popup.js must not use new Function");
  assert.ok(!js.toLowerCase().includes(FORBIDDEN_HOST), "popup.js must not contain local dev host");
  assert.ok(js.includes("https://gaszero-rescue.hype-support.workers.dev"), "popup.js must target production Workers URL");
});

test("PNG icon assets exist with valid PNG headers and exact dimensions", () => {
  const expectedSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  for (const size of [48, 96, 128]) {
    const iconPath = resolve(ROOT, "icons", `icon-${size}.png`);
    assert.ok(existsSync(iconPath), `Missing icon-${size}.png`);
    const buf = readFileSync(iconPath);
    assert.ok(buf.length > 100, `icon-${size}.png appears empty`);
    assert.deepEqual(buf.subarray(0, 8), expectedSig, `Invalid PNG signature on icon-${size}.png`);
    assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", `Missing IHDR on icon-${size}.png`);
    assert.equal(buf.readUInt32BE(16), size, `Width mismatch on icon-${size}.png`);
    assert.equal(buf.readUInt32BE(20), size, `Height mismatch on icon-${size}.png`);
  }
});

test("dist/gaszero-rescue-firefox.zip is valid PKZIP with strictly POSIX forward-slash paths", () => {
  const zipPath = resolve(ROOT, "dist", "gaszero-rescue-firefox.zip");
  assert.ok(existsSync(zipPath), "Run `npm run build` before testing — dist/gaszero-rescue-firefox.zip missing");

  const zipBuf = readFileSync(zipPath);
  const entryNames = parseZipEntries(zipBuf);

  for (const name of entryNames) {
    assert.ok(!name.includes("\\"), `ZIP entry contains Windows backslash: ${name}`);
  }

  for (const expected of EXPECTED_ZIP_FILES) {
    assert.ok(entryNames.includes(expected), `ZIP missing required file: ${expected}`);
  }
  assert.equal(entryNames.length, EXPECTED_ZIP_FILES.length, "Unexpected extra files inside ZIP");
});
