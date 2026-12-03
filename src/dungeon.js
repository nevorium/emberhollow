// ============================================================
// dungeon.js — Rootmaw Burrow (Rank 1 / Calm).
// Lantai dirakit dari *room chunk* hand-made (pola di bawah) yang
// disusun acak di atas lattice 4x3 lalu disambung koridor 3 tile.
// Tidak ada snapping: semua pergerakan tetap per-piksel seperti desa.
// ============================================================
import { TILE } from './data.js';

// data tile dungeon → frame tileset 'tiles_d' (slot 0 kosong)
export const DGID = { FLOOR: 1, WALL: 2, MOSS: 3, CRACK: 4, PIT: 5 };

export const ROOM_W = 15;
export const ROOM_H = 11;
const CELL_W = 18;
const CELL_H = 14;
export const DUNGEON_COLS = 4;
export const DUNGEON_ROWS = 3;

// ---------- ROOM CHUNK (hand-made, 15x11) ----------
// '#' dinding, '.' lantai, 'o' pilar, '*' puing (dekor), 'm' lumut, 'p' pit
const B = '###############';
const CHUNKS = {
  plain: [
    B,
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    B,
  ],
  pillars: [
    B,
    '#.............#',
    '#..oo.....oo..#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#..oo.....oo..#',
    '#.............#',
    B,
  ],
  rubble: [
    B,
    '#...*.....m...#',
    '#.......*.....#',
    '#..*..........#',
    '#......o......#',
    '#.....o.o.....#',
    '#......o......#',
    '#...*.....*...#',
    '#.m...........#',
    '#.....*....m..#',
    B,
  ],
  cross: [
    B,
    '#....o...o....#',
    '#.............#',
    '#....*....*...#',
    '#.............#',
    '#oo.........oo#',
    '#.............#',
    '#....*....*...#',
    '#.............#',
    '#....o...o....#',
    B,
  ],
  ore: [
    B,
    '#..m........m.#',
    '#....*...*....#',
    '#.............#',
    '#..m..o.o..m..#',
    '#.............#',
    '#....*....*...#',
    '#..m........m.#',
    '#.............#',
    '#..m...*...m..#',
    B,
  ],
  shrine: [
    B,
    '#.............#',
    '#..m.......m..#',
    '#.............#',
    '#.....*.*.....#',
    '#.....*.*.....#',
    '#.............#',
    '#..m.......m..#',
    '#.............#',
    '#.............#',
    B,
  ],
  boss: [
    B,
    '#.............#',
    '#.p.........p.#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.p.........p.#',
    '#.............#',
    B,
  ],
};

const KIND_CHUNKS = {
  entry: ['plain', 'pillars'],
  combat: ['plain', 'pillars', 'rubble', 'cross'],
  gather: ['ore'],
  puzzle: ['rubble', 'cross'],
  lucky: ['plain', 'rubble'],
  captive: ['rubble'],
  shrine: ['shrine'],
  stairs: ['cross'],
  boss: ['boss'],
};

export const ROOM_LABEL = {
  entry: 'Pintu Masuk',
  combat: 'Kamar Tempur',
  gather: 'Urat Bijih',
  puzzle: 'Rune Kuno',
  lucky: 'Lucky Room',
  captive: 'Kamar Tawanan',
  shrine: 'Rest Shrine',
  stairs: 'Tangga Turun',
  boss: 'Sarang Tuskarn',
};

const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

function slotToTile(slot) {
  return { x: 1 + slot.c * CELL_W, y: 1 + slot.r * CELL_H };
}

// random walk di lattice → daftar slot bersambung
function roomWalk(count) {
  const start = { c: 0, r: 1 };
  const used = new Set([`${start.c},${start.r}`]);
  const walk = [start];
  let cur = start;
  let guard = 0;
  while (walk.length < count && guard++ < 400) {
    const opts = [
      { c: cur.c + 1, r: cur.r },
      { c: cur.c, r: cur.r - 1 },
      { c: cur.c, r: cur.r + 1 },
      { c: cur.c - 1, r: cur.r },
    ].filter((o) => o.c >= 0 && o.r >= 0 && o.c < DUNGEON_COLS && o.r < DUNGEON_ROWS && !used.has(`${o.c},${o.r}`));
    if (!opts.length) break;
    // bias ke kanan supaya terasa "masuk lebih dalam"
    const weighted = opts.filter((o) => o.c >= cur.c);
    const next = rnd(weighted.length ? weighted : opts);
    used.add(`${next.c},${next.r}`);
    walk.push(next);
    cur = next;
  }
  return walk;
}

function pickKinds(n, floor) {
  const kinds = ['entry'];
  const pool = ['combat', 'combat', 'combat', 'gather', 'gather', 'puzzle', 'lucky', 'captive', 'shrine'];
  const cap = { combat: 3, gather: 2, puzzle: 1, lucky: 1, captive: 1, shrine: 1 };
  const used = {};
  for (let i = 1; i < n - 1; i++) {
    const avail = pool.filter((k) => (used[k] || 0) < cap[k]);
    const k = avail[Math.floor(Math.random() * avail.length)] || 'combat';
    used[k] = (used[k] || 0) + 1;
    kinds.push(k);
  }
  // kamar terakhir = tangga (lantai 1) atau sarang boss (lantai 2)
  kinds.push(floor >= 2 ? 'boss' : 'stairs');
  // jamin ada rest shrine tepat sebelum boss
  if (floor >= 2 && n >= 4) kinds[n - 2] = 'shrine';
  // jamin minimal 1 urat bijih & 1 kamar tempur
  if (!kinds.includes('gather') && n >= 4) kinds[2] = 'gather';
  if (!kinds.includes('combat') && n >= 4) kinds[3] = 'combat';
  // jamin selalu ada 1 kamar harta (peti) biar reward-nya kerasa
  if (!kinds.includes('lucky') && n >= 5) kinds[Math.min(n - 2, 4)] = 'lucky';
  return kinds;
}

export function generateFloor(floor = 1) {
  const cols = DUNGEON_COLS;
  const rows = DUNGEON_ROWS;
  const w = 2 + cols * CELL_W;
  const h = 2 + rows * CELL_H;
  const grid = Array.from({ length: h }, () => Array(w).fill(DGID.WALL));

  const count = floor >= 2 ? 6 + (Math.random() < 0.5 ? 1 : 0) : 6 + Math.floor(Math.random() * 2);
  const walk = roomWalk(count);
  const kinds = pickKinds(walk.length, floor);

  const rooms = walk.map((slot, i) => {
    const kind = kinds[i];
    const chunkName = rnd(KIND_CHUNKS[kind] || ['plain']);
    const chunk = CHUNKS[chunkName];
    const { x, y } = slotToTile(slot);
    return {
      i,
      slot,
      kind,
      chunk: chunkName,
      x,
      y,
      w: ROOM_W,
      h: ROOM_H,
      cx: x + Math.floor(ROOM_W / 2),
      cy: y + Math.floor(ROOM_H / 2),
      cleared: false,
      enemies: [],
    };
  });

  // 1) ukir isi kamar sesuai chunk
  for (const rm of rooms) {
    const chunk = CHUNKS[rm.chunk];
    for (let ry = 0; ry < ROOM_H; ry++) {
      for (let rx = 0; rx < ROOM_W; rx++) {
        const ch = chunk[ry][rx];
        const gx = rm.x + rx;
        const gy = rm.y + ry;
        if (ch === '#') grid[gy][gx] = DGID.WALL;
        else if (ch === 'o') grid[gy][gx] = DGID.WALL;
        else if (ch === 'm') grid[gy][gx] = DGID.MOSS;
        else if (ch === 'p') grid[gy][gx] = DGID.PIT;
        else if (ch === '*') grid[gy][gx] = DGID.CRACK;
        else grid[gy][gx] = Math.random() < 0.15 ? DGID.MOSS : DGID.FLOOR;
      }
    }
  }

  // 2) koridor 3 tile antar kamar berurutan
  const carveH = (x1, x2, cy) => {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) {
      for (let dy = -1; dy <= 1; dy++) {
        const gy = cy + dy;
        if (grid[gy] && grid[gy][x] === DGID.WALL) grid[gy][x] = DGID.FLOOR;
      }
    }
  };
  const carveV = (y1, y2, cx) => {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx;
        if (grid[y] && grid[y][gx] === DGID.WALL) grid[y][gx] = DGID.FLOOR;
      }
    }
  };
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1];
    const b = rooms[i];
    if (a.slot.r === b.slot.r) {
      carveH(a.cx, b.cx, a.cy);
    } else {
      carveV(a.cy, b.cy, a.cx);
      carveH(a.cx, b.cx, b.cy);
    }
  }

  // 3) bersihkan area tengah tiap kamar (biar tidak ada pilar menutup pintu)
  for (const rm of rooms) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gy = rm.cy + dy;
        const gx = rm.cx + dx;
        if (grid[gy][gx] === DGID.WALL) grid[gy][gx] = DGID.FLOOR;
      }
    }
  }

  return {
    floor,
    w,
    h,
    grid,
    rooms,
    start: rooms[0],
    stairs: rooms.find((r) => r.kind === 'stairs') || null,
    boss: rooms.find((r) => r.kind === 'boss') || null,
    pxW: w * TILE,
    pxH: h * TILE,
  };
}

// loot chest sederhana (dipakai scene)
export const CHEST_LOOT = [
  { key: 'gold', n: [20, 60] },
  { key: 'rope', n: [1, 2] },
  { key: 'minor_potion', n: [1, 2] },
  { key: 'copper_ingot', n: [1, 2] },
  { key: 'slime_gel', n: [2, 4] },
  { key: 'feather', n: [2, 4] },
  { key: 'copper_sword', n: [1, 1] },
];
