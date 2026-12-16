// ============================================================
// depth.js — satu sumber urutan gambar (z-order).
// Dunia memakai "band" sempit supaya tidak bentrok dengan depth UI
// yang sudah dipakai ratusan tempat (90, 100, 190, 200, 300, 400).
//
//   ground 0 ── tilemap
//   decor  1 ── plot, stump, panel dunia
//   world  4 ── prop & bangunan (diurutkan dari posisi kaki)
//   entity 4.0004 ── karakter (selalu sedikit di depan prop di baris yang sama)
//   fx     7..9 ── senjata di tangan, bar HP, hati, nama
//   UI    90+ ── dark overlay, HUD, panel, toast
// ============================================================
export const DEPTH = {
  ground: 0,
  decor: 1,
  shadow: 3,
  world: 4,
  entity: 4.0004,
  fx: 7,
  bar: 9,
  overlay: 90,
  hud: 100,
  panel: 200,
  toast: 300,
};

// y maksimum dunia = 2304 px → band world 4.00 … 5.84 (aman di bawah 7)
const SCALE = 0.0008;

// depth untuk prop/bangunan berdasarkan titik kaki (y + tinggi/2)
export function worldDepth(feetY) {
  return DEPTH.world + Math.max(0, feetY) * SCALE;
}

// depth untuk karakter (player, villager, musuh, companion)
export function entityDepth(feetY) {
  return DEPTH.entity + Math.max(0, feetY) * SCALE;
}

// titik kaki sprite (origin 0.5, 0.5) → y + displayHeight/2
export function feetOf(spr) {
  const h = spr.displayHeight || spr.height || 0;
  return spr.y + h / 2;
}
