// ============================================================
// scan-assets.mjs — validasi + registrasi aset PNG.
//
//   npm run assets:scan            → validasi & tulis src/gfx/assets-available.js
//   npm run assets:scan -- --check → validasi saja (exit 1 kalau ada masalah)
//
// Yang diperiksa:
//   - ukuran px PNG == manifest (src/gfx/manifest.js)
//   - punya alpha channel (tidak ada latar magenta yang nyangkut)
//   - nama file ada di manifest (tidak ada file "yatim")
//   - file tidak kosong
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { ASSET_LIST, ASSET_MANIFEST } from '../src/gfx/manifest.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHECK_ONLY = process.argv.includes('--check');
const OUT = path.join(ROOT, 'src/gfx/assets-available.js');

// baca header PNG tanpa dependency: signature + IHDR
function readPng(file) {
  const buf = fs.readFileSync(file);
  const sig = buf.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') return { error: 'bukan PNG' };
  if (buf.subarray(12, 16).toString('ascii') !== 'IHDR') return { error: 'tidak ada IHDR' };
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25]; // 4/6 = ada alpha
  return { w, h, bitDepth, colorType, alpha: colorType === 4 || colorType === 6, size: buf.length };
}

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else if (ent.name.toLowerCase().endsWith('.png')) acc.push(p);
  }
  return acc;
}

const files = walk(path.join(ROOT, 'assets'));
const byPath = new Map(files.map((f) => [path.relative(ROOT, f).replaceAll('\\', '/'), f]));

const found = {};
const problems = [];
const warnings = [];

for (const meta of ASSET_LIST) {
  const abs = path.join(ROOT, meta.path);
  if (!fs.existsSync(abs)) continue;
  const info = readPng(abs);
  if (info.error) {
    problems.push(`${meta.key}: ${info.error} (${meta.path})`);
    continue;
  }
  if (info.w !== meta.w || info.h !== meta.h) {
    problems.push(`${meta.key}: ukuran ${info.w}x${info.h}, harusnya ${meta.w}x${meta.h} (${meta.path})`);
    continue;
  }
  if (!info.alpha) warnings.push(`${meta.key}: tidak punya alpha channel (latar tidak transparan?)`);
  if (info.size < 200) warnings.push(`${meta.key}: file sangat kecil (${info.size} B) — mungkin kosong`);
  found[meta.key] = true;
  byPath.delete(meta.path);
}

for (const p of byPath.keys()) {
  const key = path.basename(p, '.png').replaceAll('-', '_');
  warnings.push(`file tidak ada di manifest: ${p}${ASSET_MANIFEST[key] ? ' (nama mirip key: ' + key + ')' : ''}`);
}

const loaded = Object.keys(found).length;
const total = ASSET_LIST.length;

console.log(`Aset PNG terdaftar: ${loaded}/${total}`);
if (loaded) console.log('  ' + Object.keys(found).sort().join(', '));
if (warnings.length) {
  console.log(`\nPeringatan (${warnings.length}):`);
  for (const w of warnings) console.log('  ~ ' + w);
}
if (problems.length) {
  console.log(`\nMasalah (${problems.length}):`);
  for (const p of problems) console.log('  x ' + p);
}

if (CHECK_ONLY) {
  process.exit(problems.length ? 1 : 0);
}

const body = `// ============================================================
// assets-available.js — DIGENERATE OTOMATIS oleh tools/scan-assets.mjs
// Jangan diedit manual. Isinya: key → true untuk PNG yang benar-benar
// ada di folder assets/ dan ukurannya cocok dengan manifest.
//
// Selama objek ini kosong, game memakai tekstur prosedural (src/gfx.js).
// Jalankan \`npm run assets:scan\` setiap kali menambah/mengganti PNG.
// ============================================================
export const AVAILABLE = ${JSON.stringify(found, null, 2)};

export default AVAILABLE;
`;
fs.writeFileSync(OUT, body);
console.log(`\n→ ${path.relative(ROOT, OUT)} diperbarui (${loaded} aset).`);
if (problems.length) process.exit(1);
