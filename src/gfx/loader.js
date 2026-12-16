// ============================================================
// loader.js — memuat PNG dari assets/ kalau tersedia, tanpa pernah
// merusak build: key yang belum punya PNG tetap digambar prosedural
// oleh src/gfx.js (fallback).
//
// Alur:
//   1. tools/scan-assets.mjs memindai assets/ → assets-available.js
//   2. scene.preload() memanggil preloadAssets(this)
//   3. create() memanggil makeTextures(this) seperti biasa;
//      tex() otomatis skip key yang sudah dimuat dari PNG.
// ============================================================
import { ASSET_MANIFEST } from './manifest.js';
import { AVAILABLE } from './assets-available.js';

// daftar key yang punya PNG valid (hasil scan)
export function availableKeys() {
  return Object.keys(AVAILABLE);
}

export function hasAsset(key) {
  return !!AVAILABLE[key] && !!ASSET_MANIFEST[key];
}

// dipanggil dari Scene.preload()
export function preloadAssets(scene) {
  for (const key of availableKeys()) {
    const meta = ASSET_MANIFEST[key];
    if (!meta) continue;
    scene.load.image(key, meta.path);
  }
  // jangan biarkan satu file rusak mematikan game: laporkan & lanjut
  scene.load.on('loaderror', (file) => {
    console.warn(`[assets] gagal memuat ${file && file.key} — pakai fallback prosedural`);
    delete AVAILABLE[file && file.key];
  });
}

// ringkasan untuk panel debug / test
export function assetSummary() {
  const total = Object.keys(ASSET_MANIFEST).length;
  const loaded = availableKeys().filter((k) => ASSET_MANIFEST[k]).length;
  return { total, loaded, procedural: total - loaded };
}

// cek ukuran tekstur setelah dimuat (dipakai smoke test)
export function verifyTextureSizes(scene, keys = availableKeys()) {
  const bad = [];
  for (const key of keys) {
    const meta = ASSET_MANIFEST[key];
    const t = scene.textures.exists(key) ? scene.textures.get(key) : null;
    if (!meta || !t) continue;
    if (t.source[0].width !== meta.w || t.source[0].height !== meta.h) {
      bad.push({ key, want: `${meta.w}x${meta.h}`, got: `${t.source[0].width}x${t.source[0].height}` });
    }
  }
  return bad;
}
