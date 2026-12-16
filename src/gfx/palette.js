// ============================================================
// palette.js — satu sumber kebenaran warna Emberhollow.
// Arah desain: cozy fantasy, warm & earthy, kontras rendah-menengah
// supaya karakter/musuh/loot tetap kebaca di atas terrain.
// Semua nilai di sini dipakai gfx.js (fallback prosedural) dan nanti
// dipakai juga sebagai acuan saat aset PNG masuk (lihat ASSET_MANIFEST).
// ============================================================

// palet inti (dari blueprint desain)
export const PALETTE = {
  forest: '#253D2D',
  leaf: '#477B43',
  meadow: '#83B85A',
  lightGrass: '#C6D98B',
  wood: '#704A32',
  oak: '#A87346',
  honey: '#D9A967',
  warmLight: '#F0D99B',
  stone: '#394B61',
  silver: '#788B91',
  mist: '#B6C8BA',
  cream: '#E8E5CF',
};

// warna semantik (dipakai UI, damage number, highlight, dsb)
export const SEMANTIC = {
  bg: '#24392D', // latar belakang game
  outline: '#2A1F18', // outline sprite
  shadow: '#1B2A20',
  highlight: '#F0D99B',
  interaction: '#F2C531',
  damage: '#D9534F',
  healing: '#8CCF6A',
  rare: '#B07CE0',
  text: '#E8E5CF',
  textDim: '#A8B3A4',
};

// ------------------------------------------------------------
// Ramp terrain (tile 32×32). Tiap tile punya base + aksen.
// ------------------------------------------------------------
export const TERRAIN = {
  // padang rumput desa/hutan
  grass: '#6BA455',
  grassAlt: '#74AE5C',
  grassDark: '#4E8442',
  grassDot: '#8FC46A',
  // air (sungai/danau)
  water: '#3B6E8C',
  waterMid: '#4C8299',
  waterLight: '#6FA3B6',
  // tanah/plaza
  dirt: '#8A6A47',
  dirtDark: '#75583B',
  // tanah garapan
  soil: '#6E4F31',
  soilMid: '#614528',
  soilDark: '#573C22',
  // Ashen Fen: abu hangat
  ash: '#8B8175',
  ash2: '#847A6E',
  ashMid: '#7C7368',
  ashLight: '#A0968A',
  ashLight2: '#968C7F',
  ashDark: '#6E665B',
  // rawa (slow 45%)
  marsh: '#54634B',
  marsh2: '#50604A',
  marshMid: '#647457',
  marshMid2: '#5F6E54',
  marshReed: '#7C8C63',
  marshReed2: '#75855E',
  marshAlgae: '#7A8A50',
  marshDark: '#3E4A39',
  marshDark2: '#3C4636',
  marshEdge: '#36412F',
  // punggungan batu (collision)
  rock: '#4E5560',
  rockDark: '#3A4049',
  rockMid: '#5E6673',
  rockLight: '#71798A',
};

// ------------------------------------------------------------
// Ramp alam: pohon, semak, batu, reed
// ------------------------------------------------------------
export const NATURE = {
  trunk: '#704A32',
  trunkLight: '#8A5F42',
  leafDark: '#2F5533',
  leafMid: '#3F7342',
  leafLight: '#5E9450',
  stone: '#8B9199',
  stoneMid: '#7B818A',
  stoneLight: '#A9AFB8',
  stoneHi: '#C4C9D0',
  stoneDark: '#6C727B',
  ore: '#D98A45', // urat tembaga
  oreGlow: '#F0B060',
};

// ------------------------------------------------------------
// Ramp bangunan: kayu, papan, atap, plester, batu
// ------------------------------------------------------------
export const BUILD = {
  wood: '#8A6A44',
  woodMid: '#7A5230',
  woodDark: '#5E4529',
  woodLight: '#A8784A',
  plank: '#9C6F42',
  plankDark: '#7A5230',
  roof: '#8C4A3A',
  roofDark: '#6E372B',
  roofLight: '#A85F49',
  plaster: '#B99A6B',
  plasterDark: '#A8895C',
  stone: '#9A9AA2',
  stoneMid: '#8A8A92',
  stoneDark: '#7C7C86',
  stoneLight: '#B5B5BD',
  window: '#BFE3FF',
};

// ------------------------------------------------------------
// Ramp karakter (fallback prosedural; nanti diganti PNG)
// ------------------------------------------------------------
export const CHAR = {
  skin: ['#E8B98A', '#D9A06E', '#C98A5B', '#F0C9A0', '#B87A4E', '#E5B48C', '#CAA27A', '#F2D3B3'],
  hair: ['#2E2018', '#5B3A1E', '#8A5A2B', '#C9A227', '#7A7A7A', '#3D3D3D', '#A33F2C', '#E0D0B0'],
  cloth: ['#B04A5A', '#4A7AB0', '#5AA06A', '#B08A3E', '#8A5AA0', '#C46A3A', '#4AA0A0', '#A05A8A'],
  eye: '#222222',
  boot: '#2C2438',
  trouser: '#4A3B6B',
};

// grup untuk dipakai gfx.js sebagai `PAL.<grup>.<nama>`
export const PAL = {
  semantic: SEMANTIC,
  terrain: TERRAIN,
  nature: NATURE,
  build: BUILD,
  char: CHAR,
  core: PALETTE,
};

export default PAL;
