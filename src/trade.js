// ============================================================
// trade.js — logika dagang (M7): stok harian Peddler, harga yang
// berubah tiap hari, jalur dagang Ashen Fen, dan kontrak kiriman.
// Modul murni (tanpa Phaser) supaya gampang dites & di-seed.
// ============================================================
import { ITEMS } from './data.js';

// stok dasar (selalu bisa muncul)
export const SHOP_BASE = [
  'bread',
  'minor_potion',
  'rope',
  'wheat_seed',
  'plank',
  'stone_brick',
  'copper_ingot',
  'boar_hide',
  'leather',
  'wood_sword',
  'leather_vest',
  'clover_charm',
];

// stok tambahan kalau jalur dagang Ashen Fen sudah dibuka
export const SHOP_ROUTE = ['ash_wood', 'ash_ore', 'fen_reed', 'fen_tonic', 'ashsteel_blade', 'fenweave_cloak'];

export const ROUTE_COST = 150; // gold untuk membuka jalur dagang

// PRNG deterministik (LCG) — hasil sama untuk seed yang sama
export function rng(seed) {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const sellOf = (key) => (ITEMS[key] && ITEMS[key].sell) || 1;

// harga beli dari merchant (markup + gejolak harian ±10%)
export function buyPrice(key, day, tradeRoute = false) {
  const wob = 0.9 + rng(hashStr(key) + day * 31)() * 0.2;
  const markup = tradeRoute ? 1.85 : 2.25;
  return Math.max(1, Math.round(sellOf(key) * markup * wob));
}

// harga jual ke merchant (jalur dagang bikin lebih untung)
export function sellPrice(key, day, tradeRoute = false) {
  const wob = 0.9 + rng(hashStr(key) + day * 57)() * 0.2;
  const rate = tradeRoute ? 1.12 : 1.0;
  return Math.max(1, Math.round(sellOf(key) * rate * wob));
}

// stok hari itu: 7 barang dasar (acak tapi deterministik) + 4 barang rute
export function dailyStock(day, tradeRoute = false, fenUnlocked = false) {
  const r = rng(day * 1013 + 7);
  const base = [...SHOP_BASE];
  // Fisher-Yates dengan PRNG
  for (let i = base.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  const picks = base.slice(0, 7);
  if (fenUnlocked && !picks.includes('fen_reed')) picks.push('fen_reed');
  const out = picks.map((key) => ({
    key,
    n: 2 + Math.floor(r() * 5),
    price: buyPrice(key, day, tradeRoute),
  }));
  if (tradeRoute) {
    // bahan Rank 2 inti selalu ada, sisanya bergilir
    const must = ['ash_wood', 'ash_ore'];
    const rest = ['fen_reed', 'fen_tonic', 'ashsteel_blade', 'fenweave_cloak'].filter((k) => !must.includes(k));
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    for (const key of [...must, ...rest.slice(0, 2)]) {
      if (out.some((o) => o.key === key)) continue;
      out.push({ key, n: 1 + Math.floor(r() * 3), price: buyPrice(key, day, true) });
    }
  }
  // barang Rank 2 (jalur dagang) ditaruh paling atas biar selalu kelihatan
  out.sort((a, b) => (SHOP_ROUTE.includes(b.key) ? 1 : 0) - (SHOP_ROUTE.includes(a.key) ? 1 : 0));
  return out;
}

// kontrak kiriman: bawa N barang ke merchant, dibayar gold + XP
export const ORDER_POOL = [
  { key: 'wood', min: 8, max: 14, fen: false },
  { key: 'stone', min: 8, max: 14, fen: false },
  { key: 'berry', min: 5, max: 9, fen: false },
  { key: 'slime_gel', min: 4, max: 7, fen: false },
  { key: 'copper_ore', min: 5, max: 8, fen: false },
  { key: 'raw_meat', min: 4, max: 7, fen: false },
  { key: 'ash_wood', min: 6, max: 10, fen: true },
  { key: 'ash_ore', min: 5, max: 8, fen: true },
  { key: 'fen_reed', min: 6, max: 10, fen: true },
  { key: 'wisp_essence', min: 3, max: 5, fen: true },
];

export function makeOrder(day, fenUnlocked = false) {
  const pool = ORDER_POOL.filter((o) => !o.fen || fenUnlocked);
  const r = rng(day * 7919 + 13);
  const o = pool[Math.floor(r() * pool.length)];
  const n = o.min + Math.floor(r() * (o.max - o.min + 1));
  const gold = Math.round(sellOf(o.key) * n * 2.4);
  const xp = 12 + Math.round(n * 2.5);
  return { key: o.key, n, gold, xp, day, name: ITEMS[o.key].name };
}

// barang di inventaris yang bisa dijual (buang yang tidak punya harga)
export function sellableList(countFn, keys) {
  return keys.filter((k) => ITEMS[k] && ITEMS[k].sell > 0 && countFn(k) > 0).map((k) => ({ key: k, n: countFn(k) }));
}
