// ============================================================
// EMBERHOLLOW — data: item, resep, bangunan, musuh, nama, tutorial
// Semua NAMA in-game pakai Bahasa Inggris (sesuai GDD),
// teks panduan/tutorial pakai Bahasa Indonesia.
// ============================================================

export const TILE = 32;
export const MAP_W = 144; // tiles — 96 meadow + ridge + 72 fen (M6)
export const MAP_H = 72; // tiles
export const VILLAGE_CX = 48; // pusat desa tetap di koordinat lama walau peta melebar
export const VILLAGE_CY = 36;

// GID tile pada tileset 'tiles' (index canvas + 1)
export const GID = {
  GRASS: 1,
  GRASS2: 2,
  WATER: 3,
  DIRT: 4,
  TILLED: 5,
  ASH: 6,
  MARSH: 7,
  RIDGE: 8,
  ASH2: 9,
  MARSH2: 10,
};

// ------------------------------------------------------------
// REGION (M6): Greenmeadow Vale (barat) ↔ Ashen Fen (timur)
// dipisah punggungan batu dengan satu gerbang di jalan utama.
// ------------------------------------------------------------
export const RIDGE_X0 = 68,
  RIDGE_X1 = 71; // kolom punggungan (tile)
export const FEN_X0 = 72; // tile pertama Ashen Fen
export const REGIONS = {
  meadow: {
    id: 'meadow',
    name: 'Greenmeadow Vale',
    rank: 1,
    danger: 'Aman',
    enemies: ['slime', 'boar'],
    enemyLevel: 1,
    hint: 'Padang rumput hijau. Tempat desamu.',
  },
  fen: {
    id: 'fen',
    name: 'Ashen Fen',
    rank: 2,
    danger: 'Berbahaya',
    enemies: ['bog_wraith', 'cinder_boar'],
    enemyLevel: 3,
    hint: 'Rawa abu di timur gerbang. Tanah rawa memperlambat gerakmu.',
  },
};

// region berdasarkan posisi pixel x (dipakai tiap frame)
export function regionIdAtPixel(px) {
  return px >= FEN_X0 * TILE ? 'fen' : 'meadow';
}

export const DAY_LEN = 480; // 1 Village Day = 8 menit (sesuai GDD)
// dark = kekuatan vignette; tint = warna suasana layar (blend MULTIPLY)
export const PHASES = [
  { id: 'dawn', name: 'Fajar', until: 120, dark: 0.35, tint: 0x8ea6d8, tintA: 0.1 },
  { id: 'day', name: 'Siang', until: 360, dark: 0.0, tint: 0xffffff, tintA: 0 },
  { id: 'dusk', name: 'Senja', until: 420, dark: 0.22, tint: 0xe08a50, tintA: 0.16 },
  { id: 'night', name: 'Malam', until: DAY_LEN, dark: 0.8, tint: 0x24356b, tintA: 0.42 },
];

// ------------------------------------------------------------
// ITEM
// type: material | food | gear(weapon/armor/charm) | tool | seed | misc
// ------------------------------------------------------------
export const ITEMS = {
  // --- material rank 1 ---
  wood: {
    name: 'Wood Log',
    icon: 'i_wood',
    type: 'material',
    stack: 99,
    sell: 2,
    desc: 'Kayu dari pohon. Bahan dasar bangunan & resep.',
  },
  stone: {
    name: 'Stone Chunk',
    icon: 'i_stone',
    type: 'material',
    stack: 99,
    sell: 2,
    desc: 'Batu pecah dari boulder.',
  },
  fiber: {
    name: 'Plant Fiber',
    icon: 'i_fiber',
    type: 'material',
    stack: 99,
    sell: 1,
    desc: 'Serat rumput. Bikin rope & cloth.',
  },
  copper_ore: {
    name: 'Copper Ore',
    icon: 'i_copperore',
    type: 'material',
    stack: 99,
    sell: 4,
    desc: 'Bijih tembaga dari batu berurat.',
  },
  berry: {
    name: 'Wild Berry',
    icon: 'i_berry',
    type: 'material',
    stack: 99,
    sell: 2,
    desc: 'Buah liar dari semak. Bisa dimakan/dijam.',
  },
  feather: {
    name: 'Feather',
    icon: 'i_feather',
    type: 'material',
    stack: 99,
    sell: 2,
    desc: 'Bulu Meadow Fowl. Dipakai untuk charm.',
  },
  // --- olahan ---
  plank: {
    name: 'Plank',
    icon: 'i_plank',
    type: 'material',
    stack: 99,
    sell: 3,
    desc: 'Papan olahan. Bahan utama bangunan.',
  },
  stone_brick: {
    name: 'Stone Brick',
    icon: 'i_brick',
    type: 'material',
    stack: 99,
    sell: 5,
    desc: 'Bata batu. Bangunan kokoh.',
  },
  copper_ingot: {
    name: 'Copper Ingot',
    icon: 'i_ingot',
    type: 'material',
    stack: 99,
    sell: 8,
    desc: 'Tembaga lebur. Bahan senjata rank 2.',
  },
  leather: {
    name: 'Leather',
    icon: 'i_leather',
    type: 'material',
    stack: 99,
    sell: 6,
    desc: 'Kulit olahan. Bikin armor.',
  },
  cloth: {
    name: 'Cloth',
    icon: 'i_cloth',
    type: 'material',
    stack: 99,
    sell: 5,
    desc: 'Kain. Bahan Peace Offering & hadiah.',
  },
  rope: {
    name: 'Plain Rope',
    icon: 'i_rope',
    type: 'material',
    stack: 99,
    sell: 4,
    desc: 'Tali. Dipakai untuk tame & resep.',
  },
  // --- drop musuh ---
  slime_gel: {
    name: 'Slime Gel',
    icon: 'i_gel',
    type: 'material',
    stack: 99,
    sell: 3,
    desc: 'Gel dari Moss Slime. Bahan potion.',
  },
  raw_meat: {
    name: 'Raw Meat',
    icon: 'i_meat',
    type: 'material',
    stack: 99,
    sell: 3,
    desc: 'Daging mentah. Masak dulu sebelum dimakan.',
  },
  boar_hide: {
    name: 'Boar Hide',
    icon: 'i_hide',
    type: 'material',
    stack: 99,
    sell: 4,
    desc: 'Kulit Tuskboar. Jadi leather di workbench.',
  },
  // --- biji & hasil farm ---
  wheat: { name: 'Wheat', icon: 'i_wheat', type: 'material', stack: 99, sell: 2, desc: 'Gandum. Bahan roti & bibit.' },
  wheat_seed: {
    name: 'Wheat Seed',
    icon: 'i_seed',
    type: 'seed',
    stack: 99,
    sell: 1,
    desc: 'Bibit gandum. Tanam di Farm Plot yang sudah dibajak.',
  },
  // --- makanan / konsumsi ---
  bread: {
    name: 'Bread',
    icon: 'i_bread',
    type: 'food',
    stack: 20,
    sell: 4,
    heal: 25,
    desc: 'Roti. Heal +25 HP. Makan: pilih di hotbar lalu tekan angkanya lagi.',
  },
  berry_jam: {
    name: 'Berry Jam',
    icon: 'i_jam',
    type: 'food',
    stack: 20,
    sell: 6,
    heal: 10,
    desc: 'Selai berry. Hadiah Loved beberapa villager.',
  },
  grilled_meat: {
    name: 'Grilled Meat',
    icon: 'i_grilled',
    type: 'food',
    stack: 20,
    sell: 7,
    heal: 15,
    buff: { atkPct: 5, dur: 300 },
    desc: 'Daging panggang. Heal +15 HP & +5% ATK 5 menit.',
  },
  minor_potion: {
    name: 'Minor Healing Draught',
    icon: 'i_potion',
    type: 'food',
    stack: 10,
    sell: 12,
    heal: 40,
    desc: 'Ramuan penyembuh. Heal +40 HP.',
  },
  peace_basket: {
    name: 'Peace Offering Basket',
    icon: 'i_basket',
    type: 'misc',
    stack: 5,
    sell: 0,
    desc: 'Keranjang perdamaian. Dipakai saat siege leader yield (HP ≤ 15%) untuk Offer Peace.',
  },
  // --- senjata ---
  wood_sword: {
    name: 'Wooden Sword',
    icon: 'i_wsword',
    type: 'weapon',
    slot: 'weapon',
    atk: 9,
    range: 48,
    cd: 0.45,
    stack: 1,
    sell: 10,
    desc: 'Pedang kayu. Combo cepat.',
  },
  copper_sword: {
    name: 'Copper Sword',
    icon: 'i_csword',
    type: 'weapon',
    slot: 'weapon',
    atk: 16,
    range: 52,
    cd: 0.4,
    stack: 1,
    sell: 30,
    desc: 'Pedang tembaga. Seimbang.',
  },
  copper_spear: {
    name: 'Copper Spear',
    icon: 'i_spear',
    type: 'weapon',
    slot: 'weapon',
    atk: 13,
    range: 74,
    cd: 0.55,
    stack: 1,
    sell: 28,
    desc: 'Tombak: jangkauan panjang, lebih lambat.',
  },
  // --- armor & charm ---
  cloth_tunic: {
    name: 'Cloth Tunic',
    icon: 'i_tunic',
    type: 'armor',
    slot: 'armor',
    def: 2,
    stack: 1,
    sell: 8,
    desc: 'Pakaian kain. DEF +2.',
  },
  leather_vest: {
    name: 'Leather Vest',
    icon: 'i_vest',
    type: 'armor',
    slot: 'armor',
    def: 6,
    stack: 1,
    sell: 25,
    desc: 'Rompi kulit. DEF +6.',
  },
  clover_charm: {
    name: 'Clover Charm',
    icon: 'i_charm',
    type: 'charm',
    slot: 'charm',
    crit: 8,
    stack: 1,
    sell: 20,
    desc: 'Jimat semanggi. +8% Crit.',
  },
  mossheart: {
    name: 'Mossheart Charm',
    icon: 'i_mossheart',
    type: 'charm',
    slot: 'charm',
    crit: 5,
    regen: 1,
    stack: 1,
    sell: 80,
    desc: 'Artifact dari Slime Queen. +5% Crit & regen 1% HP/detik di luar combat.',
  },
  sprout_compass: {
    name: 'Sprout Compass',
    icon: 'i_compass',
    type: 'charm',
    slot: 'charm',
    crit: 3,
    regen: 0.5,
    goldPct: 20,
    stack: 1,
    sell: 90,
    desc: 'Artifact Rootmaw. +20% gold dari musuh & node, regen kecil.',
  },
  boar_tusk_horn: {
    name: 'Boar Tusk Horn',
    icon: 'i_horn',
    type: 'charm',
    slot: 'charm',
    atkPct: 12,
    crit: 3,
    stack: 1,
    sell: 90,
    desc: 'Artifact Rootmaw. +12% damage serangan (dash terasa lebih menggigit).',
  },
  tuskarn_tusk: {
    name: "Tuskarn's Tusk",
    icon: 'i_tusk',
    type: 'material',
    stack: 99,
    sell: 140,
    desc: 'Bahan boss Rootmaw Burrow. Untuk reforge gear Rank 1.',
  },
  // --- material Ashen Fen (M6) ---
  ash_wood: {
    name: 'Ashwood Log',
    icon: 'i_ashwood',
    type: 'material',
    stack: 99,
    sell: 3,
    desc: 'Kayu hangus dari pohon mati Ashen Fen. Ringan tapi rapuh.',
  },
  ash_ore: {
    name: 'Ash Iron Ore',
    icon: 'i_ashore',
    type: 'material',
    stack: 99,
    sell: 6,
    desc: 'Bijih besi abu dari bongkahan vulkanik Fen.',
  },
  fen_reed: {
    name: 'Fen Reed',
    icon: 'i_reed',
    type: 'material',
    stack: 99,
    sell: 2,
    desc: 'Gulma rawa yang lentur. Bahan anyaman & racikan.',
  },
  wisp_essence: {
    name: 'Wisp Essence',
    icon: 'i_wisp',
    type: 'material',
    stack: 99,
    sell: 9,
    desc: 'Sisa cahaya dari Bog Wraith. Dingin kalau disentuh.',
  },
  cinder_shard: {
    name: 'Cinder Shard',
    icon: 'i_cinder',
    type: 'material',
    stack: 99,
    sell: 14,
    desc: 'Pecahan bara dari Cinder Boar. Masih hangat.',
  },
  warden_sigil: {
    name: 'Warden Sigil',
    icon: 'i_sigil',
    type: 'misc',
    stack: 5,
    sell: 60,
    desc: 'Segel Fen Warden. Bukti kamu pernah menaklukkan rawa.',
  },
  fen_tonic: {
    name: 'Fen Tonic',
    icon: 'i_tonic',
    type: 'food',
    stack: 10,
    sell: 18,
    heal: 55,
    desc: 'Ramuan rawa: heal +55 HP. Rasanya seperti lumpur dingin.',
  },
  ashsteel_blade: {
    name: 'Ashsteel Blade',
    icon: 'i_ashblade',
    type: 'weapon',
    slot: 'weapon',
    atk: 26,
    range: 56,
    cd: 0.36,
    stack: 1,
    sell: 120,
    desc: 'Pedang besi abu. Gear Rank 2 — lebih cepat & keras dari copper.',
  },
  fenweave_cloak: {
    name: 'Fenweave Cloak',
    icon: 'i_cloak',
    type: 'armor',
    slot: 'armor',
    def: 10,
    stack: 1,
    sell: 110,
    desc: 'Jubah anyaman rawa. DEF +10, tahan hawa Fen.',
  },
  // --- tool belt ---
  axe_basic: {
    name: 'Basic Axe',
    icon: 'i_axe',
    type: 'tool',
    slot: 'axe',
    power: 1,
    stack: 1,
    sell: 8,
    desc: 'Kapak dasar. Tebang pohon (klik pohon).',
  },
  pick_basic: {
    name: 'Basic Pickaxe',
    icon: 'i_pick',
    type: 'tool',
    slot: 'pick',
    power: 1,
    stack: 1,
    sell: 8,
    desc: 'Belian dasar. Tambang boulder (klik batu).',
  },
  axe_copper: {
    name: 'Copper Axe',
    icon: 'i_caxe',
    type: 'tool',
    slot: 'axe',
    power: 2,
    stack: 1,
    sell: 25,
    desc: 'Kapak tembaga. Tebang lebih cepat.',
  },
  pick_copper: {
    name: 'Copper Pickaxe',
    icon: 'i_cpick',
    type: 'tool',
    slot: 'pick',
    power: 2,
    stack: 1,
    sell: 25,
    desc: 'Belian tembaga. Tambang lebih cepat.',
  },
};

export const FISTS = { atk: 4, range: 38, cd: 0.5 };

// ------------------------------------------------------------
// RESEP (station: workbench)
// ------------------------------------------------------------
export const RECIPES = [
  { id: 'plank', out: { key: 'plank', n: 3 }, cost: { wood: 2 }, name: 'Plank ×3' },
  { id: 'brick', out: { key: 'stone_brick', n: 2 }, cost: { stone: 2 }, name: 'Stone Brick ×2' },
  { id: 'leather', out: { key: 'leather', n: 1 }, cost: { boar_hide: 2 }, name: 'Leather' },
  { id: 'cloth', out: { key: 'cloth', n: 1 }, cost: { fiber: 3 }, name: 'Cloth' },
  { id: 'rope', out: { key: 'rope', n: 1 }, cost: { fiber: 3 }, name: 'Plain Rope' },
  { id: 'ingot', out: { key: 'copper_ingot', n: 1 }, cost: { copper_ore: 2, wood: 1 }, name: 'Copper Ingot' },
  { id: 'wsword', out: { key: 'wood_sword', n: 1 }, cost: { plank: 2, rope: 1 }, name: 'Wooden Sword' },
  {
    id: 'csword',
    out: { key: 'copper_sword', n: 1 },
    cost: { copper_ingot: 3, plank: 1, leather: 1 },
    name: 'Copper Sword',
  },
  {
    id: 'spear',
    out: { key: 'copper_spear', n: 1 },
    cost: { copper_ingot: 2, plank: 2, rope: 1 },
    name: 'Copper Spear',
  },
  { id: 'vest', out: { key: 'leather_vest', n: 1 }, cost: { leather: 4, rope: 2 }, name: 'Leather Vest' },
  {
    id: 'charm',
    out: { key: 'clover_charm', n: 1 },
    cost: { copper_ingot: 1, feather: 2, fiber: 1 },
    name: 'Clover Charm',
  },
  {
    id: 'ashblade',
    out: { key: 'ashsteel_blade', n: 1 },
    cost: { ash_ore: 6, ash_wood: 4, copper_ingot: 3 },
    name: 'Ashsteel Blade',
  },
  {
    id: 'fencloak',
    out: { key: 'fenweave_cloak', n: 1 },
    cost: { fen_reed: 8, cloth: 4, wisp_essence: 2 },
    name: 'Fenweave Cloak',
  },
  { id: 'tonic', out: { key: 'fen_tonic', n: 1 }, cost: { fen_reed: 2, berry: 2 }, name: 'Fen Tonic' },
  { id: 'caxe', out: { key: 'axe_copper', n: 1 }, cost: { plank: 2, copper_ingot: 3 }, name: 'Copper Axe' },
  { id: 'cpick', out: { key: 'pick_copper', n: 1 }, cost: { plank: 2, copper_ingot: 3 }, name: 'Copper Pickaxe' },
  { id: 'seed', out: { key: 'wheat_seed', n: 2 }, cost: { wheat: 1 }, name: 'Wheat Seed ×2' },
  { id: 'bread', out: { key: 'bread', n: 1 }, cost: { wheat: 2 }, name: 'Bread' },
  { id: 'jam', out: { key: 'berry_jam', n: 1 }, cost: { berry: 3 }, name: 'Berry Jam' },
  { id: 'grilled', out: { key: 'grilled_meat', n: 1 }, cost: { raw_meat: 1, wood: 1 }, name: 'Grilled Meat' },
  { id: 'potion', out: { key: 'minor_potion', n: 1 }, cost: { berry: 2, slime_gel: 1 }, name: 'Minor Healing Draught' },
  {
    id: 'basket',
    out: { key: 'peace_basket', n: 1 },
    cost: { bread: 2, berry_jam: 1, cloth: 1 },
    name: 'Peace Offering Basket',
  },
];

// ------------------------------------------------------------
// BANGUNAN (menu Build, tombol B)
// w/h dalam tile
// ------------------------------------------------------------
export const BUILDINGS = {
  workbench: {
    name: 'Workbench',
    icon: 'b_workbench',
    w: 2,
    h: 1,
    cost: { plank: 10 },
    desc: 'Buka menu crafting (C / klik).',
  },
  hut: {
    name: 'Hut',
    icon: 'b_hut',
    w: 2,
    h: 2,
    cost: { plank: 20, stone: 10, fiber: 15 },
    desc: 'Rumah: +1 slot penduduk (1 rumah = 1 penduduk).',
  },
  farm_plot: {
    name: 'Farm Plot',
    icon: 'b_plot',
    w: 1,
    h: 1,
    cost: { plank: 8, fiber: 5 },
    desc: 'Bajak (klik), tanam bibit, lalu panen.',
  },
  storehouse: {
    name: 'Storehouse',
    icon: 'b_storehouse',
    w: 2,
    h: 2,
    cost: { plank: 20, stone: 10 },
    desc: 'Storage desa 60 slot (klik untuk membuka).',
  },
  hearth_hall: {
    name: 'Hearth Hall',
    icon: 'b_hearth',
    w: 3,
    h: 3,
    cost: {},
    desc: 'Pusat desa. Sudah terpasang di awal.',
  },
};

export const STORAGE_SLOTS = 60;
export const INV_SLOTS = 30;
export const HOTBAR_SLOTS = 9;

// ------------------------------------------------------------
// MUSUH
// ------------------------------------------------------------
export const ENEMIES = {
  slime: {
    name: 'Moss Slime',
    tex: 'e_slime',
    hp: 30,
    atk: 6,
    speed: 70,
    xp: 8,
    gold: [2, 5],
    w: 22,
    h: 16,
    drops: [
      { key: 'slime_gel', chance: 0.7, n: [1, 2] },
      { key: 'berry', chance: 0.15, n: [1, 1] },
    ],
  },
  boar: {
    name: 'Tuskboar',
    tex: 'e_boar',
    hp: 55,
    atk: 10,
    speed: 95,
    xp: 15,
    gold: [4, 9],
    w: 28,
    h: 18,
    drops: [
      { key: 'raw_meat', chance: 0.9, n: [1, 2] },
      { key: 'boar_hide', chance: 0.6, n: [1, 1] },
      { key: 'fiber', chance: 0.3, n: [1, 2] },
    ],
  },
  bog_wraith: {
    name: 'Bog Wraith',
    tex: 'e_wraith',
    hp: 95,
    atk: 13,
    speed: 82,
    xp: 26,
    gold: [8, 16],
    w: 26,
    h: 28,
    region: 'fen',
    drops: [
      { key: 'wisp_essence', chance: 0.8, n: [1, 2] },
      { key: 'fen_reed', chance: 0.4, n: [1, 2] },
    ],
  },
  cinder_boar: {
    name: 'Cinder Boar',
    tex: 'e_cinder',
    hp: 150,
    atk: 18,
    speed: 108,
    xp: 38,
    gold: [14, 26],
    w: 32,
    h: 24,
    region: 'fen',
    charge: true,
    drops: [
      { key: 'cinder_shard', chance: 0.7, n: [1, 2] },
      { key: 'raw_meat', chance: 0.9, n: [1, 2] },
      { key: 'ash_ore', chance: 0.3, n: [1, 1] },
    ],
  },
  fen_warden: {
    name: 'Fen Warden',
    tex: 'e_warden',
    hp: 420,
    atk: 22,
    speed: 70,
    xp: 160,
    gold: [60, 95],
    w: 40,
    h: 44,
    region: 'fen',
    elite: true,
    drops: [
      { key: 'warden_sigil', chance: 1, n: [1, 1] },
      { key: 'wisp_essence', chance: 1, n: [2, 3] },
      { key: 'ash_ore', chance: 0.8, n: [2, 4] },
    ],
  },
  tuskarn: {
    name: 'Tuskarn the Thornhide',
    tex: 'e_tuskarn',
    hp: 900,
    atk: 18,
    speed: 78,
    xp: 400,
    gold: [140, 220],
    w: 52,
    h: 36,
    boss: true,
    dungeonBoss: true,
    drops: [
      { key: 'tuskarn_tusk', chance: 1, n: [1, 1] },
      { key: 'boar_hide', chance: 1, n: [2, 3] },
      { key: 'copper_ingot', chance: 0.6, n: [1, 2] },
      { key: 'raw_meat', chance: 1, n: [2, 4] },
    ],
  },
  queen: {
    name: 'Slime Queen',
    tex: 'e_queen',
    hp: 520,
    atk: 14,
    speed: 55,
    xp: 250,
    gold: [80, 140],
    w: 38,
    h: 30,
    boss: true,
    drops: [
      { key: 'slime_gel', chance: 1, n: [4, 6] },
      { key: 'mossheart', chance: 0.35, n: [1, 1] },
      { key: 'peace_basket', chance: 0.5, n: [1, 1] },
    ],
  },
};

// ------------------------------------------------------------
// NAMA (semua English, sesuai GDD §21)
// ------------------------------------------------------------
export const NAMES = {
  settlerM: [
    'Aldric',
    'Bram',
    'Cedric',
    'Dorian',
    'Edmund',
    'Finn',
    'Gareth',
    'Hugh',
    'Jasper',
    'Kit',
    'Percy',
    'Quinn',
    'Rowan',
    'Nolan',
    'Wilf',
    'Jory',
    'Moss',
    'Hollis',
    'Dale',
    'Fenn',
  ],
  settlerF: [
    'Isolde',
    'Lena',
    'Mabel',
    'Nell',
    'Odette',
    'Sage',
    'Tamsin',
    'Una',
    'Wren',
    'Hazel',
    'Ivy',
    'Lark',
    'Piper',
    'Thea',
    'Yvaine',
    'Ada',
    'Beryl',
    'Clara',
    'Elsie',
    'Greta',
  ],
  surname: [
    'Applewood',
    'Barley',
    'Brook',
    'Cartwright',
    'Cobb',
    'Dunmore',
    'Fletcher',
    'Goodfellow',
    'Hartley',
    'Ironside',
    'Larkin',
    'Marsh',
    'Millwright',
    'Nettle',
    'Oakheart',
    'Quill',
    'Redfern',
    'Stonebridge',
    'Thatcher',
    'Underhill',
    'Wickham',
    'Woodrow',
    'Yarrow',
    'Ashby',
    'Bramble',
    'Dewberry',
    'Elderwick',
    'Foxglove',
  ],
  leaderF: [
    'Aveline',
    'Briar',
    'Celestine',
    'Dahlia',
    'Elara',
    'Freya',
    'Gwen',
    'Hestia',
    'Isla',
    'Juniper',
    'Lyria',
    'Mira',
    'Nyx',
    'Ophelia',
    'Petra',
    'Rosalind',
    'Seraphine',
    'Tilda',
    'Vesper',
    'Willow',
    'Yara',
    'Zinnia',
  ],
  slimeEpithet: ['Dewdrop', 'Gelheart', 'Puddlecrown', 'Glimmerjelly', 'Softmelt'],
  animal: [
    'Biscuit',
    'Pepper',
    'Clover',
    'Pudding',
    'Nutmeg',
    'Waffles',
    'Button',
    'Maple',
    'Peanut',
    'Truffle',
    'Dumpling',
    'Marshmallow',
    'Pickle',
    'Bean',
    'Cocoa',
    'Sprout',
  ],
};

export function genSettlerName(rng, forceGender = null) {
  const g = forceGender ? (forceGender === 'f' ? 'settlerF' : 'settlerM') : rng() < 0.5 ? 'settlerM' : 'settlerF';
  const pool = NAMES[g];
  return {
    name: `${pool[Math.floor(rng() * pool.length)]} ${NAMES.surname[Math.floor(rng() * NAMES.surname.length)]}`,
    gender: g === 'settlerM' ? 'm' : 'f',
  };
}

export function genLeaderName(rng) {
  const g = NAMES.leaderF[Math.floor(rng() * NAMES.leaderF.length)];
  const e = NAMES.slimeEpithet[Math.floor(rng() * NAMES.slimeEpithet.length)];
  return `${g} ${e}`;
}

// ------------------------------------------------------------
// VILLAGER: job, hadiah, dialog
// ------------------------------------------------------------
export const JOBS = {
  none: { name: 'Pengangguran', desc: 'Belum diberi kerja.' },
  lumberjack: { name: 'Lumberjack', desc: 'Menebang pohon di dekat desa → Wood Log ke penyimpanan.' },
  farmer: { name: 'Farmer', desc: 'Merawat Farm Plot: menanam & memanen.' },
  guard: { name: 'Guard', desc: 'Menyerang musuh yang mendekati desa.' },
  gardener: { name: 'Gel Gardener', desc: 'Membuat Slime Gel secara berkala.' },
};

export const GIFTS = ['bread', 'berry_jam', 'grilled_meat'];

// ------------------------------------------------------------
// BOND (M8): rank, pilihan kencan, syarat partner
// ------------------------------------------------------------
export const BOND_RANKS = [
  { rank: 1, name: 'Kenalan Baru', desc: 'Namamu mulai ia ingat.' },
  { rank: 2, name: 'Teman', desc: 'Sudah boleh diajak jalan sore (R untuk daftar hubungan).' },
  { rank: 3, name: 'Akrab', desc: 'Ia mulai menunggu kedatanganmu tiap hari.' },
  { rank: 4, name: 'Dekat', desc: 'Pipinya memerah setiap kamu menyapa.' },
  { rank: 5, name: 'Kekasih', desc: 'Villager perempuan bisa dijadikan partner.' },
];

// hal yang disukai saat jalan sore — dipilih acak per villager
export const DATE_PREFS = [
  { id: 'gift', label: 'hadiah kecil' },
  { id: 'food', label: 'makanan enak' },
  { id: 'adventure', label: 'petualangan' },
  { id: 'work', label: 'kerja bersama' },
];

// tiga pilihan saat kencan; satu cocok dengan datePref villager
export const DATE_CHOICES = [
  { id: 'gift', label: 'Bunga & pujian', line: 'Bunga liar dari padang? Manis sekali... ♥' },
  { id: 'food', label: 'Masak bersama', line: 'Kamu masak? Aku mau mencoba suapan pertamamu!' },
  { id: 'adventure', label: 'Jelajah Ashen Fen', line: 'Rawa itu menakutkan... tapi seru kalau bersamamu!' },
  { id: 'work', label: 'Bantu kerja', line: 'Kerja bareng kamu ternyata tidak melelahkan. ♥' },
];

// syarat
export const DATE_MIN_RANK = 2;
export const PARTNER_RANK = 5;
export const PARTNER_BONUS = { atkPct: 5, crit: 3 };

export const PEDDLER = {
  name: 'Peddler Mira',
  titles: [
    'Kafilah dari Ashen Fen mampir! Stok baru, harga baru.',
    'Barang Rank 2 datang dari outpost timur — asal jalurnya terbuka.',
  ],
};

export const DIALOG = {
  talkM: [
    'Desa ini jadi hidup semenjak kamu datang.',
    'Aku dengar ada gua di hutan utara. Katanya banyak loot.',
    'Jangan lupa makan. Aku masak roti kalau ada gandum.',
    'Malam itu bahaya. Slime bermunculan saat gelap.',
  ],
  talkF: [
    'Hari yang indah untuk membangun sesuatu, ya?',
    'Aku menyimpan resep lama nenekku. Mau kuberitahu?',
    'Kalau kamu beri aku hadiah yang kusuka, aku akan lebih giat bekerja!',
    'Pernah lihat Slime Queen? Aku mimpi buruk karenanya...',
  ],
  complimentF: [
    'E-eh?! ...Terima kasih. Kamu membuatku tersipu! ♥',
    'Kata orang desa, kamu memang selalu tahu kata yang tepat. ♥',
    'Kalau setiap hari ada yang memujiku seperti itu... ah, lupakan! ♥',
  ],
  complimentM: [
    'Haha, terima kasih! Ayo kita bangun desa ini lebih besar.',
    'Hei, pujian seperti itu membuat hari-hariku!',
  ],
  recruit: 'Kamu mau tinggal di sini dan bekerja untuk desa? Aku butuh bantuan!',
  recruited: 'Baik! Aku akan bekerja sekuat tenaga untukmu!',
  loved: 'Ini... yang kusuka! Terima kasih! ♥♥',
  liked: 'Enak juga! Terima kasih!',
  neutral: 'Hmm, lumayan. Terima kasih.',
  disliked: 'Uh... ini tidak cocok untukku. Tapi terima kasih...',
  noHouse: 'Maaf, belum ada rumah kosong untukku...',
  dateAsk: 'Mau jalan sore ini? Aku sudah selesai kerja.',
  dateTooLow: 'Kita belum cukup dekat untuk itu...',
  dateToday: 'Kita sudah jalan hari ini. Besok lagi, ya?',
  dateGreat: 'Hari yang sempurna. Aku tidak ingin pulang. ♥♥',
  dateOk: 'Terima kasih sudah menemaniku. Lumayan menyenangkan!',
  partnerAsk: 'Kamu... benar-benar mau menjadikanku partner?',
  partnerNo: 'Hanya villager perempuan yang bisa dijadikan partner.',
  partnerNeedRank: 'Kita perlu lebih dekat dulu (Bond Rank 5).',
  partnerAlready: 'Kita sudah bersama, bukan? ♥',
  partnerYes: 'Ya! Mulai sekarang aku di sisimu. ♥',
  partnerBuff: 'Partner-mu menemanimu: +5% ATK, +3% CRIT.',
  // M9 — teman seperjalanan & ekspedisi
  compInvite: 'Mau aku ikut berkeliling? Aku sudah siap kalau kamu mau.',
  compJoined: 'Ayo! Aku ikut di belakangmu. Jangan terlalu jauh, ya.',
  compLeave: 'Aku pulang ke desa dulu. Panggil lagi kalau butuh.',
  compNeedRank: 'Kita belum cukup akrab untuk pergi bersama (butuh Bond Rank 3).',
  compNeedRecruit: 'Rekrut dia jadi penduduk dulu sebelum diajak pergi.',
  compBusy: 'Ada yang sudah menemanimu. Suruh dia pulang dulu.',
  compDown: 'Aduh... aku tumbang. Sebentar, aku bangun lagi!',
  expNew: 'Ekspedisi hari ini: bunuh musuh buruan, aku ikut menghitung.',
  expDone: 'Ekspedisi kelar! Ini upah untuk kita berdua.',
};

// ------------------------------------------------------------
// TUTORIAL — step by step, muncul saat mekanik baru muncul
// event: nama event yang ditunggu; check: fungsi polling
// ------------------------------------------------------------
export const TUTORIAL = [
  {
    id: 'move',
    title: 'Gerak Bebas',
    text: 'Gerak pakai WASD atau Panah. Karaktermu bergerak bebas per-piksel (bukan kaku per-tile seperti kotak-kotaknya), tapi tetap terbentur air & pohon.',
    check: (c) => c.moved > 150,
  },
  {
    id: 'inv',
    title: 'Inventaris',
    text: 'Tekan E untuk membuka inventaris. Di sini ada slot EQUIPMENT (Weapon, Armor, Charm, Axe, Pickaxe) dan 30 slot barang. Arahkan kursor untuk lihat detail item.',
    event: 'inv_opened',
  },
  {
    id: 'equip',
    title: 'Equip Starter Kit',
    text: 'Seret (drag) item ke slot equipment: Wooden Sword → WEAPON, Cloth Tunic → ARMOR, Basic Axe → AXE, Basic Pickaxe → PICKAXE. Klik 2x pada item juga bisa untuk equip.',
    check: (c) => c.equippedAll,
  },
  {
    id: 'hotbar',
    title: 'Hotbar',
    text: 'Hotbar ada di bawah layar (9 slot). Tekan angka 1–9 atau klik slot untuk memilih. Jika slot berisi makanan/ramuan, tekan angkanya lagi untuk memakannya.',
    check: (c) => c.hotbarSwitches >= 2,
  },
  {
    id: 'chop',
    title: 'Menebang Pohon',
    text: 'Pilih kapak sudah ter-equip, lalu KLIK pohon di dekatmu. 3x klik untuk menebang → dapat Wood Log.',
    event: 'wood_gained',
  },
  {
    id: 'mine',
    title: 'Menambang Batu',
    text: 'KLIK boulder (batu besar) untuk menambang dengan pickaxe → Stone Chunk & Copper Ore.',
    event: 'stone_gained',
  },
  {
    id: 'build',
    title: 'Bangun Workbench',
    text: 'Tekan B untuk menu Build, pilih WORKBENCH (10 Plank), lalu klik tanah kosong di dekat plaza desa untuk menaruhnya.',
    event: 'placed:workbench',
  },
  {
    id: 'craft',
    title: 'Crafting',
    text: 'Klik Workbench (atau tekan C di dekatnya) untuk membuka resep. Buat PLANK dulu (2 Wood Log). Klik resep untuk membuat.',
    event: 'crafted',
  },
  {
    id: 'gear',
    title: 'Upgrade Senjata',
    text: 'Tambang Copper Ore → buat COPPER INGOT → buat COPPER SWORD, lalu equip ke slot WEAPON (seret dari inventaris). Senjata menentukan damage & jangkauan serangan.',
    event: 'equipped:copper_sword',
  },
  {
    id: 'eat',
    title: 'Makan & Heal',
    text: 'Saat HP turun, pilih BREAD di hotbar (slot 1) lalu tekan 1 lagi untuk makan (+25 HP). Kamu juga bisa klik 2x item makanan di inventaris.',
    event: 'consumed',
  },
  {
    id: 'farm',
    title: 'Farming',
    text: 'Build FARM PLOT (B), klik plot untuk membajak, pilih WHEAT SEED di hotbar lalu klik plot untuk menanam, tunggu tumbuh, klik lagi saat sudah kuning untuk panen.',
    events: ['placed:farm_plot', 'tilled', 'planted', 'harvested'],
    complete: 'harvested',
  },
  {
    id: 'recruit',
    title: 'Rekrut Villager',
    text: 'Bangun HUT dulu (B → Hut) untuk membuka slot rumah. Dekati NPC yang berkeliaran di plaza, tekan E, lalu pilih REKRUT. 1 rumah = 1 penduduk.',
    event: 'recruited',
  },
  {
    id: 'gift',
    title: 'Hadiah & Bond',
    text: 'Buka dialog villager (E), pilih HADIAH lalu klik makanan yang kusuka (ada yang Loved/Liked/Disliked — lihat reaksinya). Bond naik → ikon ♥ bertambah. Beberapa villager perempuan bisa dipuji (Pujian) 1x per hari.',
    event: 'gifted',
  },
  {
    id: 'combat',
    title: 'Bertarung',
    text: 'KLIK ke arah musuh untuk menyerang (atau tombol SPASI). Lihat jangkauan & cooldown senjata. Musuh mati → loot jatuh, Dekati untuk mengambil. SHIFT untuk dash menghindar.',
    event: 'kill',
  },
  {
    id: 'dungeon',
    title: 'Dungeon: Rootmaw Burrow',
    text: 'Di utara plaza ada lubang besar bertanda: ROOTMAW BURROW (dungeon Rank 1 — Calm). Dekati lalu tekan E untuk masuk. Di dalam ada 2 lantai berisi kamar acak: tempur, tambang, harta, tawanan, shrine istirahat, sampai kamar bos. Waktu desa BERHENTI selama kamu di dungeon.',
    event: 'dungeon_entered',
  },
  {
    id: 'dungeon_boss',
    title: 'Boss: Tuskarn the Thornhide',
    text: "Tuskarn punya 2 fase. Fase 1: garuk tanah (tanda bahaya) lalu CHARGE lurus + hentakan AoE — berhenti menyerang, geser ke samping, lalu pukul saat dia istirahat. Fase 2 (HP ≤50%): dia memanggil 2 Tuskboar dan menebar ROOT TRAP; jangan berhenti bergerak. Kalahkan untuk Tuskarn's Tusk.",
    event: 'tuskarn_slain',
  },
  {
    id: 'artifact',
    title: 'Artifact Chamber',
    text: 'Setelah Tuskarn tumbang, ambil relic di pedestal (E). Kamu memilih 1 dari 2 artifact: simpan sebagai CHARM (equip di slot charm) — efeknya beda dari gear biasa. Artifact yang tidak dipilih tetap bisa didapat di run berikutnya.',
    event: 'artifact_picked',
  },
  {
    id: 'region',
    title: 'Ashen Fen',
    text: 'Jalan ke timur melewati gerbang batu di jalan utama → masuk region kedua, ASHEN FEN. Region ini Rank 2: musuh lebih kuat (Bog Wraith, Cinder Boar) dan tanah RAWA memperlambat gerakmu. Cari pohon mati, bongkahan besi abu, dan gulma rawa untuk bahan Rank 2.',
    event: 'fen_entered',
  },
  {
    id: 'outpost',
    title: 'Fen Outpost',
    text: 'Di dekat gerbang ada Fen Outpost (api unggun). Tekan E di sana untuk istirahat (HP penuh + save) sekaligus membuka jalur cepat. Setelah terbuka, E di Hearth Hall ↔ outpost bisa teleport pulang-pergi.',
    event: 'outpost_used',
  },
  {
    id: 'bond',
    title: 'Jalan Sore & Partner',
    text: 'Naikkan ♥ Bond lewat hadiah & pujian. Bond Rank 2 membuka AJAK JALAN (sekali per hari, pilih topik sesuai kesukaannya untuk bonus besar). Bond Rank 5 pada villager perempuan membuka JADI PARTNER: buff permanen +5% ATK & +3% CRIT, plus hadiah kecil tiap fajar. Tekan R untuk melihat daftar hubungan.',
    event: 'date_done',
  },
  {
    id: 'merchant',
    title: 'Peddler & Jalur Dagang',
    text: 'Peddler Mira mangkal di plaza dengan gerobaknya. Tekan E di dekatnya untuk berdagang: BELI (harga markup, stok berganti tiap hari) dan JUAL (barangmu dibeli gold). Kalau Fen Outpost sudah terbuka, buka JALUR DAGANG (150 gold) supaya dia mulai menjual barang Rank 2 dari Ashen Fen. Jangan lupa cek KONTRAK: bawa N barang, dibayar gold + XP.',
    event: 'shop_opened',
  },
  {
    id: 'companion',
    title: 'Teman Seperjalanan',
    text: 'Villager yang sudah direkrut dan Bond Rank 3+ bisa diajak pergi: buka dialognya lalu tekan IKUT JALAN. Dia mengikuti di belakangmu, menyerang musuh sendiri, dan bisa tumbang (bangun sendiri setelah 15 detik). Tiap bunuh musuh saat dia ikut, Bond-nya naik +3. Cek ekspedisi harian di panel Hubungan (R).',
    event: 'companion_join',
  },
  {
    id: 'siege',
    title: 'Siege Malam & Tame Leader',
    text: 'Saat MALAM, raid datang dari tepi peta: banyak musuh + SLIME QUEEN (boss). Turunkan HP Queen sampai ≤15% (dia akan yield), lalu tekan T untuk OFFER PEACE — butuh Peace Offering Basket (craft dari Bread + Berry Jam + Cloth). Jika sukses, Queen jadi penduduk (Gel Gardener)!',
    event: 'queen_tamed',
  },
];

export const HELP_TEXT = [
  ['WASD / Panah', 'Gerak (bebas per-piksel, tile cuma alas & benturan)'],
  ['Klik kiri / Spasi', 'Serang ke arah kursor / klik objek (pohon, batu, plot)'],
  ['E', 'Buka inventaris / bicara dengan NPC / interaksi bangunan'],
  ['B', 'Menu Build (Workbench, Hut, Farm Plot, Storehouse)'],
  ['C', 'Buka crafting saat dekat Workbench'],
  ['1–9', 'Pilih slot hotbar; tekan lagi untuk makan/minum jika konsumsi'],
  ['Shift', 'Dash / hindar (i-frames singkat)'],
  ['T', 'Offer Peace saat siege leader yield (butuh Peace Offering Basket)'],
  ['Timur', 'Gerbang batu → Ashen Fen (Rank 2): rawa bikin lambat'],
  ['Peddler', 'E di dekat Peddler Mira: beli/jual, jalur dagang, kontrak'],
  ['R', 'Daftar hubungan: rank ♥, ajak jalan, partner, ekspedisi'],
  ['Ikut Jalan', 'Tombol di dialog villager (Rank 3+): jadikan teman seperjalanan'],
  ['Esc', 'Tutup panel / menu pause (simpan & keluar)'],
  ['Seret item', 'Pindah antar slot inventaris, hotbar, storage, equipment'],
  ['Klik 2x item', 'Equip (senjata/armor/charm/tool) atau makan (makanan)'],
];
