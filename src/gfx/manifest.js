// ============================================================
// manifest.js — daftar resmi aset PNG Emberhollow.
// Key di sini HARUS sama dengan key tekstur yang dipakai game
// (lihat src/gfx.js untuk versi prosedural / fallback).
// Ukuran (w, h) adalah ukuran FINAL 1× — dipakai validator untuk
// menolak gambar yang salah ukuran, sebelum masuk ke build.
//
// Selama PNG belum ada, game tetap memakai gambar prosedural;
// tidak ada key yang boleh diubah namanya (save & kode lama aman).
// ============================================================
import { TILE } from '../data.js';

const list = [];
const add = (group, key, w, h, path) => list.push({ group, key, w, h, path });

// ---------- tile (strip horizontal, 1 sel = 32 px) ----------
add('environments', 'tiles', TILE * 11, TILE, 'assets/environments/tiles.png');
add('environments', 'tiles_d', TILE * 6, TILE, 'assets/environments/tiles-dungeon.png');

// ---------- prop alam ----------
add('environments', 'tree', 36, 48, 'assets/environments/tree.png');
add('environments', 'tree_hit', 36, 48, 'assets/environments/tree-hit.png');
add('environments', 'tree_dead', 40, 56, 'assets/environments/tree-dead.png');
add('environments', 'tree_dead_hit', 40, 56, 'assets/environments/tree-dead-hit.png');
add('environments', 'rock', 30, 24, 'assets/environments/rock.png');
add('environments', 'rock_ash', 32, 28, 'assets/environments/rock-ash.png');
add('environments', 'stump', 20, 14, 'assets/environments/stump.png');
add('environments', 'bush', 26, 22, 'assets/environments/bush.png');
add('environments', 'bush_empty', 26, 22, 'assets/environments/bush-empty.png');
add('environments', 'reed', 28, 36, 'assets/environments/reed.png');
add('environments', 'reed_empty', 28, 36, 'assets/environments/reed-empty.png');
add('environments', 'crop_0', 32, 32, 'assets/environments/crop-0.png');
add('environments', 'crop_1', 32, 32, 'assets/environments/crop-1.png');
add('environments', 'crop_2', 32, 32, 'assets/environments/crop-2.png');
add('environments', 'mist', 256, 256, 'assets/effects/mist.png');

// ---------- bangunan ----------
add('buildings', 'b_workbench', 48, 40, 'assets/buildings/workbench.png');
add('buildings', 'b_hut', 64, 60, 'assets/buildings/hut.png');
add('buildings', 'b_storehouse', 64, 52, 'assets/buildings/storehouse.png');
add('buildings', 'b_hearth', 96, 88, 'assets/buildings/hearth-hall.png');
add('buildings', 'b_plot', 32, 32, 'assets/buildings/farm-plot.png');
add('buildings', 'b_burrow', 72, 56, 'assets/buildings/burrow.png');
add('buildings', 'b_outpost', 64, 56, 'assets/buildings/outpost.png');
add('buildings', 'b_waystone', 32, 44, 'assets/buildings/waystone.png');
add('buildings', 'b_cart', 48, 34, 'assets/buildings/cart.png');

// ---------- karakter ----------
add('characters', 'player', 24, 32, 'assets/characters/player.png');
for (let i = 0; i < 8; i++) add('characters', `vill_${i}`, 24, 32, `assets/characters/villager-${i}.png`);
add('characters', 'npc_peddler', 26, 34, 'assets/characters/peddler.png');
add('characters', 'vill_queen', 30, 30, 'assets/characters/slime-queen.png');
add('characters', 'hand_sword', 20, 20, 'assets/characters/hand-sword.png');
add('characters', 'hand_sword_copper', 20, 20, 'assets/characters/hand-sword-copper.png');
add('characters', 'hand_spear', 20, 20, 'assets/characters/hand-spear.png');

// ---------- musuh ----------
add('characters', 'e_slime', 26, 20, 'assets/characters/enemy-slime.png');
add('characters', 'e_boar', 34, 24, 'assets/characters/enemy-boar.png');
add('characters', 'e_cinder', 36, 26, 'assets/characters/enemy-cinder-boar.png');
add('characters', 'e_wraith', 28, 32, 'assets/characters/enemy-wraith.png');
add('characters', 'e_warden', 42, 48, 'assets/characters/enemy-warden.png');
add('characters', 'e_queen', 44, 36, 'assets/characters/enemy-slime-queen.png');
add('characters', 'e_tuskarn', 72, 58, 'assets/characters/enemy-tuskarn.png');

// ---------- prop dungeon ----------
add('sprites', 'd_chest', 30, 26, 'assets/sprites/chest.png');
add('sprites', 'd_chest_open', 30, 26, 'assets/sprites/chest-open.png');
add('sprites', 'd_shrine', 34, 40, 'assets/sprites/shrine.png');
add('sprites', 'd_stairs', 44, 36, 'assets/sprites/stairs.png');
add('sprites', 'd_pedestal', 28, 40, 'assets/sprites/pedestal.png');
add('sprites', 'd_cage', 38, 38, 'assets/sprites/cage.png');
add('sprites', 'd_root', 34, 18, 'assets/sprites/root-trap.png');
add('sprites', 'd_hen', 22, 20, 'assets/sprites/hen.png');

// ---------- ikon item (16×16) ----------
const ICON_KEYS = [
  'wood',
  'stone',
  'fiber',
  'copperore',
  'ingot',
  'plank',
  'brick',
  'leather',
  'hide',
  'rope',
  'gel',
  'meat',
  'feather',
  'berry',
  'wheat',
  'seed',
  'cloth',
  'bread',
  'jam',
  'grilled',
  'potion',
  'basket',
  'wsword',
  'csword',
  'spear',
  'axe',
  'caxe',
  'pick',
  'cpick',
  'tunic',
  'vest',
  'charm',
  'mossheart',
  'compass',
  'horn',
  'tusk',
  'ashwood',
  'ashore',
  'reed',
  'wisp',
  'cinder',
  'sigil',
  'tonic',
  'ashblade',
  'cloak',
  'coin',
  'heart',
  'heart_empty',
  'contract',
];
for (const k of ICON_KEYS) add('items', `i_${k}`, 16, 16, `assets/items/i_${k}.png`);

// ---------- portrait ----------
for (let i = 0; i < 8; i++) add('portraits', `portrait_${i}`, 48, 48, `assets/portraits/portrait-${i}.png`);
add('portraits', 'portrait_queen', 48, 48, 'assets/portraits/portrait-queen.png');

// ---------- efek & layar judul ----------
add('effects', 'swing', 64, 64, 'assets/effects/swing.png');
add('effects', 'p_dust', 10, 10, 'assets/effects/particle-dust.png');
add('effects', 'p_spark', 8, 8, 'assets/effects/particle-spark.png');
add('effects', 'title_bg', 960, 540, 'assets/effects/title-bg.png');
add('effects', 'dark', 512, 512, 'assets/effects/vignette.png');

// objek map key → entri (dipakai loader & validator)
export const ASSET_MANIFEST = Object.fromEntries(list.map((e) => [e.key, e]));
export const ASSET_LIST = list;
export const ASSET_GROUPS = list.reduce((acc, e) => {
  (acc[e.group] = acc[e.group] || []).push(e);
  return acc;
}, {});
export const ASSET_COUNT = list.length;
