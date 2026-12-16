// ============================================================
// feel.js — game feel (juice) ala skill "game-feel":
// trauma-based screen shake, hit-stop, partikel, flash, dan
// pengaturan aksesibilitas (kurangi getar / kilat / gerak).
//
// Semua fungsi di sini murni (tanpa Phaser) supaya bisa dites
// headless lewat smoke test.
// ============================================================

// tier event → kekuatan efek. Angka mengikuti tabel skill game-feel:
// small 0.10–0.20 trauma tanpa hit-stop, medium 0.30–0.50 + 40–60 ms,
// large 0.70–1.00 + 100–150 ms.
export const TIERS = {
  small: { trauma: 0.16, hitStop: 0, particles: 3, flash: 0, zoom: 0 },
  medium: { trauma: 0.4, hitStop: 50, particles: 9, flash: 0.45, zoom: 0 },
  large: { trauma: 0.85, hitStop: 110, particles: 18, flash: 0.8, zoom: 0.02 },
};

export const FEEL_DEFAULTS = { shake: 1, flash: 1, reduceMotion: false };

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// trauma turun linear terhadap waktu nyata (bukan frame)
export function decayTrauma(trauma, dtSec, rate = 1.6) {
  return Math.max(0, trauma - rate * dtSec);
}

// getar kamera dari trauma: dua gelombang sinus berbeda frekuensi,
// hasilnya deterministik (bisa dites) tapi terasa acak.
export function shakeOffset(trauma, tMs, maxOffset = 14, maxRoll = 0.012) {
  if (trauma <= 0.002) return { x: 0, y: 0, rot: 0 }; // benar-benar diam, tanpa sisa rotasi
  const t = trauma * trauma; // kuadrat biar getar kecil tidak berisik
  const a = tMs / 1000;
  const x = Math.sin(a * 47.3) * Math.sin(a * 11.7) * maxOffset * t;
  const y = Math.sin(a * 39.1 + 1.7) * Math.cos(a * 13.3) * maxOffset * 0.6 * t;
  const rot = Math.sin(a * 31.7) * maxRoll * t;
  return { x, y, rot };
}

// gabungkan pengaturan aksesibilitas dengan tier
export function effectFor(tier, settings = FEEL_DEFAULTS) {
  const base = TIERS[tier] || TIERS.small;
  const reduce = settings.reduceMotion ? 0.35 : 1;
  return {
    trauma: clamp01(base.trauma * (settings.shake === 0 ? 0 : settings.shake) * reduce),
    hitStop: Math.round(base.hitStop * reduce),
    particles: Math.round(base.particles * reduce),
    flash: settings.flash === 0 ? 0 : base.flash * reduce,
    zoom: base.zoom * reduce,
  };
}

// look-ahead kamera: vektor tujuan yang di-ease (1 - exp(-rate*dt)),
// supaya arah balik badan tidak "menyentak".
export function easeLookAhead(cur, target, dtSec, rate = 6) {
  const k = 1 - Math.exp(-rate * dtSec);
  return { x: cur.x + (target.x - cur.x) * k, y: cur.y + (target.y - cur.y) * k };
}

// pengaturan disimpan di save (flags) supaya awet antar sesi
export function normalizeSettings(raw) {
  const s = raw || {};
  return {
    shake: typeof s.shake === 'number' ? clamp01(s.shake) : 1,
    flash: typeof s.flash === 'number' ? clamp01(s.flash) : 1,
    reduceMotion: !!s.reduceMotion,
  };
}

export function cycleSetting(settings, key) {
  const next = { ...settings };
  if (key === 'reduceMotion') next.reduceMotion = !next.reduceMotion;
  else next[key] = next[key] > 0 ? 0 : 1;
  return normalizeSettings(next);
}

export function settingLabel(settings, key) {
  if (key === 'shake') return `Getar Layar: ${settings.shake > 0 ? 'ON' : 'OFF'}`;
  if (key === 'flash') return `Efek Kilat: ${settings.flash > 0 ? 'ON' : 'OFF'}`;
  return `Gerak Minim: ${settings.reduceMotion ? 'ON' : 'OFF'}`;
}
