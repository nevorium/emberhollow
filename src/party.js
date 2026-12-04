// ============================================================
// party.js — teman seperjalanan (M9): stat companion, aturan ikut,
// dan ekspedisi harian. Modul murni (tanpa Phaser) biar gampang dites.
// ============================================================
import { rng } from './trade.js';

// pengaturan dasar companion
export const COMPANION = {
  followDist: 42, // jarak ideal di belakang player
  teleportDist: 260, // kalau ketinggalan sejauh ini → nyusul (biar tidak nyangkut)
  speed: 250, // px/detik
  range: 86, // jangkauan serangan
  cd: 850, // cooldown serangan (ms)
  hpBase: 34,
  hpPerRank: 18,
  hpPerLevel: 6,
  atkBase: 5,
  atkPerRank: 3.5,
  atkPerLevel: 1.3,
  critBase: 4,
  critPerRank: 2,
  reviveMs: 15000, // bangun sendiri setelah tumbang
  bondPerKill: 3, // bond naik kalau berkelahi bareng
  minRank: 3, // bond minimal untuk diajak
};

// stat companion dari rank bond + level player
export function companionStats(rank, level) {
  const hp = Math.round(COMPANION.hpBase + rank * COMPANION.hpPerRank + level * COMPANION.hpPerLevel);
  const atk = Math.round(COMPANION.atkBase + rank * COMPANION.atkPerRank + level * COMPANION.atkPerLevel);
  return {
    hp,
    atk,
    crit: COMPANION.critBase + rank * COMPANION.critPerRank,
    range: COMPANION.range,
    cd: COMPANION.cd,
  };
}

export function canInvite(rank, recruited, alreadyOut) {
  if (alreadyOut) return { ok: false, reason: 'sudah' };
  if (!recruited) return { ok: false, reason: 'belumRekrut' };
  if (rank < COMPANION.minRank) return { ok: false, reason: 'rank' };
  return { ok: true, reason: '' };
}

// ------------------------------------------------------------
// Ekspedisi harian: satu target buruan per hari, ditentukan seed hari
// ------------------------------------------------------------
export const EXPEDITION_KINDS = [
  { id: 'slime', name: 'Slime', minRank: 1 },
  { id: 'boar', name: 'Boar', minRank: 1 },
  { id: 'bog_wraith', name: 'Bog Wraith', minRank: 2, needFen: true },
  { id: 'cinder_boar', name: 'Cinder Boar', minRank: 3, needFen: true },
];

export function makeExpedition(day, rank, opts = {}) {
  const r = rng(day * 977 + 13 + rank);
  const pool = EXPEDITION_KINDS.filter((k) => k.minRank <= rank && (!k.needFen || opts.fen));
  const kind = pool[Math.floor(r() * pool.length)] || EXPEDITION_KINDS[0];
  const n = 3 + rank + Math.floor(r() * 3); // 4–11 ekor
  const gold = Math.round((16 + n * 7) * (1 + rank * 0.1));
  const xp = 12 + n * 5;
  return { day, kind: kind.id, name: kind.name, n, got: 0, gold, xp, done: false };
}

// apakah bunuh musuh tipe ini dihitung untuk ekspedisi?
export function expeditionCounts(exp, type) {
  if (!exp || exp.done) return false;
  return exp.kind === 'any' || exp.kind === type;
}

// label siap dipakai UI
export function expeditionLine(exp) {
  if (!exp) return 'Belum ada ekspedisi.';
  if (exp.done) return `Ekspedisi selesai: ${exp.n}× ${exp.name} — hadiah sudah diambil.`;
  return `Ekspedisi hari ${exp.day}: bunuh ${exp.n}× ${exp.name} (${exp.got}/${exp.n}) → ${exp.gold}g, ${exp.xp} XP`;
}
