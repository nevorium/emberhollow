// ============================================================
// gfx.js — semua tekstur digambar procedural via canvas (pixel-art),
// tidak butuh file aset eksternal.
// ============================================================
import { TILE } from './data.js';

function tex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  const c = t.getContext();
  c.imageSmoothingEnabled = false;
  draw(c, w, h);
  t.refresh();
}

const R = (c, x, y, w, h, col) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

// ---------- tileset: 6 slot @32px (slot 0 kosong karena index 0 = tile kosong di Phaser) ----------
// Penting: data tilemap memakai index 1..5 (GID), jadi frame harus digeser satu slot.
function drawTiles(scene) {
  tex(scene, 'tiles', TILE * 6, TILE, (c) => {
    R(c, 0, 0, 32, 32, '#4f9b47'); // slot 0 (tidak dipakai, hanya placeholder)
    c.save();
    c.translate(TILE, 0); // semua tile bergeser +1 slot → GID N = frame N
    // 0 grass
    R(c, 0, 0, 32, 32, '#4f9b47');
    const g1 = [
      [3, 5],
      [12, 3],
      [22, 9],
      [7, 18],
      [18, 22],
      [27, 15],
      [5, 28],
      [24, 27],
      [14, 12],
      [29, 4],
    ];
    for (const [x, y] of g1) R(c, x, y, 2, 2, '#459040');
    // 1 grass2
    R(c, 32, 0, 32, 32, '#54a44d');
    const g2 = [
      [4, 8],
      [16, 5],
      [25, 12],
      [9, 24],
      [20, 20],
      [28, 26],
      [6, 15],
      [13, 29],
    ];
    for (const [x, y] of g2) R(c, 32 + x, y, 2, 2, '#4a9443');
    R(c, 36, 18, 3, 3, '#5fb356');
    R(c, 22, 10, 2, 4, '#5fb356'); // bunga kecil
    // 2 water
    R(c, 64, 0, 32, 32, '#2b62c4');
    for (let y = 4; y < 32; y += 8) {
      R(c, 64 + (y % 16), y, 8, 2, '#4d86dd');
      R(c, 64 + ((y + 8) % 16) + 8, y + 4, 6, 2, '#3a74cf');
    }
    // 3 dirt (plaza / jalan)
    R(c, 96, 0, 32, 32, '#8a6a45');
    const d = [
      [5, 6],
      [14, 3],
      [23, 10],
      [8, 17],
      [19, 23],
      [28, 18],
      [4, 27],
      [16, 13],
      [26, 29],
    ];
    for (const [x, y] of d) R(c, 96 + x, y, 2, 2, '#7a5c3a');
    // 4 tilled soil
    R(c, 128, 0, 32, 32, '#6b4c2e');
    for (let y = 3; y < 32; y += 6) R(c, 128, y, 32, 2, '#59401f');
    for (let x = 4; x < 32; x += 8) R(c, 128 + x, 0, 2, 32, '#5f4526');
    c.restore();
  });
}

// ---------- karakter ----------
function drawPlayer(scene) {
  tex(scene, 'player', 24, 32, (c) => {
    R(c, 8, 2, 8, 8, '#e8b98a'); // kepala
    R(c, 7, 0, 10, 5, '#6b4423'); // rambut
    R(c, 8, 6, 2, 2, '#222');
    R(c, 14, 6, 2, 2, '#222'); // mata
    R(c, 7, 10, 10, 11, '#3f6fd1'); // baju
    R(c, 7, 10, 2, 11, '#35599f');
    R(c, 15, 10, 2, 11, '#35599f'); // lengan
    R(c, 8, 21, 7, 8, '#4a3b6b'); // celana
    R(c, 8, 29, 3, 3, '#2c2438');
    R(c, 13, 29, 3, 3, '#2c2438'); // sepatu
  });
}

function drawVillagers(scene) {
  const skins = ['#e8b98a', '#d9a06e', '#c98a5b', '#f0c9a0', '#b87a4e', '#e5b48c', '#caa27a', '#f2d3b3'];
  const hair = ['#2e2018', '#5b3a1e', '#8a5a2b', '#c9a227', '#7a7a7a', '#3d3d3d', '#a33f2c', '#e0d0b0'];
  const cloth = ['#b04a5a', '#4a7ab0', '#5aa06a', '#b08a3e', '#8a5aa0', '#c46a3a', '#4aa0a0', '#a05a8a'];
  for (let i = 0; i < 8; i++) {
    const female = i % 2 === 1;
    tex(scene, `vill_${i}`, 24, 32, (c) => {
      const skin = skins[i],
        hc = hair[(i * 3) % 8],
        cl = cloth[(i * 5) % 8];
      R(c, 8, 3, 8, 8, skin);
      if (female) {
        R(c, 6, 1, 12, 4, hc);
        R(c, 6, 5, 2, 8, hc);
        R(c, 16, 5, 2, 8, hc);
        R(c, 7, 0, 10, 3, hc);
      } else {
        R(c, 7, 0, 10, 4, hc);
        R(c, 7, 4, 2, 3, hc);
        R(c, 15, 4, 2, 3, hc);
      }
      R(c, 9, 7, 2, 2, '#222');
      R(c, 13, 7, 2, 2, '#222');
      if (female) {
        // dress
        R(c, 7, 11, 10, 6, cl);
        R(c, 6, 17, 12, 9, cl);
        R(c, 5, 26, 14, 3, cl);
        R(c, 7, 11, 2, 6, shade(cl));
        R(c, 15, 11, 2, 6, shade(cl));
      } else {
        R(c, 7, 11, 10, 10, cl);
        R(c, 7, 11, 2, 10, shade(cl));
        R(c, 15, 11, 2, 10, shade(cl));
        R(c, 8, 21, 7, 8, '#4a3b6b');
        R(c, 8, 29, 3, 3, '#2c2438');
        R(c, 13, 29, 3, 3, '#2c2438');
      }
    });
  }
}
function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, v - 40);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------- musuh ----------
function drawEnemies(scene) {
  tex(scene, 'e_slime', 26, 20, (c) => {
    R(c, 3, 6, 20, 12, '#5ec24e');
    R(c, 5, 3, 16, 14, '#6fd65e');
    R(c, 8, 2, 10, 4, '#8ce87f');
    R(c, 8, 9, 3, 4, '#123');
    R(c, 15, 9, 3, 4, '#123');
    R(c, 11, 14, 4, 2, '#2c7a28');
  });
  tex(scene, 'e_boar', 34, 24, (c) => {
    R(c, 6, 8, 22, 12, '#7a5230');
    R(c, 24, 6, 8, 10, '#8a5f38'); // badan + kepala
    R(c, 30, 10, 4, 5, '#9c6f42'); // moncong
    R(c, 28, 8, 2, 3, '#fff');
    R(c, 32, 8, 2, 3, '#fff'); // taring
    R(c, 26, 7, 2, 2, '#111'); // mata
    R(c, 8, 4, 4, 5, '#5e3d22');
    R(c, 16, 4, 4, 5, '#5e3d22'); // telinga
    R(c, 8, 20, 4, 4, '#4a2f1a');
    R(c, 20, 20, 4, 4, '#4a2f1a'); // kaki
    R(c, 4, 8, 3, 8, '#5e3d22'); // ekor samping
  });
  tex(scene, 'e_queen', 44, 36, (c) => {
    R(c, 6, 12, 32, 22, '#9a5fd0');
    R(c, 9, 7, 26, 27, '#b07ae8');
    R(c, 14, 4, 16, 6, '#cf9ff5');
    // mahkota
    R(c, 16, 0, 12, 5, '#f2c531');
    R(c, 16, 0, 3, 3, '#f2c531');
    R(c, 21, 0, 2, 4, '#f2c531');
    R(c, 26, 0, 2, 3, '#f2c531');
    R(c, 19, 1, 2, 2, '#e04848');
    R(c, 24, 1, 2, 2, '#48c7e0');
    R(c, 14, 18, 5, 6, '#1a1030');
    R(c, 26, 18, 5, 6, '#1a1030');
    R(c, 15, 19, 2, 2, '#fff');
    R(c, 27, 19, 2, 2, '#fff');
    R(c, 19, 27, 7, 3, '#6a3a9a'); // mulut senyum
    R(c, 10, 24, 4, 3, '#d08ae8');
    R(c, 31, 24, 4, 3, '#d08ae8'); // pipi
  });
  tex(scene, 'vill_queen', 30, 30, (c) => {
    // slime queen versi jinak (penduduk)
    R(c, 4, 8, 22, 20, '#9a5fd0');
    R(c, 7, 4, 16, 24, '#b07ae8');
    R(c, 11, 2, 8, 4, '#cf9ff5');
    R(c, 11, 0, 8, 4, '#f2c531');
    R(c, 9, 13, 4, 5, '#1a1030');
    R(c, 18, 13, 4, 5, '#1a1030');
    R(c, 12, 21, 6, 2, '#6a3a9a');
    R(c, 6, 18, 3, 2, '#d08ae8');
    R(c, 22, 18, 3, 2, '#d08ae8');
  });
}

// ---------- obstacle alam ----------
function drawNature(scene) {
  tex(scene, 'tree', 36, 48, (c) => {
    R(c, 14, 28, 8, 20, '#6b4423');
    R(c, 14, 28, 3, 20, '#7d5330');
    c.fillStyle = '#2e6b2e';
    c.beginPath();
    c.arc(18, 16, 14, 0, 7);
    c.fill();
    c.fillStyle = '#3d8a3a';
    c.beginPath();
    c.arc(12, 20, 9, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(24, 20, 9, 0, 7);
    c.fill();
    c.fillStyle = '#55a84e';
    c.beginPath();
    c.arc(16, 12, 7, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(23, 15, 5, 0, 7);
    c.fill();
  });
  tex(scene, 'tree_hit', 36, 48, (c) => {
    R(c, 14, 28, 8, 20, '#6b4423');
    c.fillStyle = '#2e6b2e';
    c.beginPath();
    c.arc(18, 16, 14, 0, 7);
    c.fill();
    c.fillStyle = '#55a84e';
    c.beginPath();
    c.arc(20, 13, 6, 0, 7);
    c.fill();
    R(c, 4, 6, 5, 5, '#fff');
    R(c, 26, 22, 6, 4, '#ffef9a');
  });
  tex(scene, 'stump', 20, 14, (c) => {
    R(c, 2, 6, 16, 8, '#6b4423');
    R(c, 4, 4, 12, 4, '#8a5f38');
    R(c, 6, 5, 3, 2, '#5e3d22');
    R(c, 11, 5, 3, 2, '#5e3d22');
  });
  tex(scene, 'rock', 30, 24, (c) => {
    R(c, 3, 8, 24, 14, '#8d8d96');
    R(c, 6, 4, 18, 8, '#a5a5ae');
    R(c, 9, 6, 6, 3, '#c2c2ca');
    R(c, 3, 18, 24, 4, '#6f6f78');
    R(c, 20, 6, 3, 3, '#7b7b84');
    R(c, 8, 12, 3, 3, '#7b7b84');
    // urat tembaga
    R(c, 12, 10, 4, 2, '#e08a3c');
    R(c, 16, 14, 3, 2, '#e08a3c');
  });
  tex(scene, 'bush', 26, 22, (c) => {
    c.fillStyle = '#2e6b2e';
    c.beginPath();
    c.arc(9, 12, 8, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(17, 12, 8, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(13, 7, 7, 0, 7);
    c.fill();
    c.fillStyle = '#3d8a3a';
    c.beginPath();
    c.arc(11, 10, 4, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(18, 11, 4, 0, 7);
    c.fill();
    R(c, 7, 12, 3, 3, '#d33b3b');
    R(c, 15, 14, 3, 3, '#d33b3b');
    R(c, 12, 7, 3, 3, '#e05555');
    R(c, 20, 9, 2, 2, '#d33b3b');
  });
  tex(scene, 'bush_empty', 26, 22, (c) => {
    c.fillStyle = '#2e6b2e';
    c.beginPath();
    c.arc(9, 12, 8, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(17, 12, 8, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(13, 7, 7, 0, 7);
    c.fill();
    c.fillStyle = '#3d8a3a';
    c.beginPath();
    c.arc(11, 10, 4, 0, 7);
    c.fill();
  });
}

// ---------- bangunan ----------
function drawBuildings(scene) {
  tex(scene, 'b_hearth', 96, 88, (c) => {
    R(c, 8, 40, 80, 44, '#9a9aa2');
    R(c, 4, 36, 88, 8, '#7c7c86');
    R(c, 8, 40, 80, 6, '#b5b5bd');
    c.fillStyle = '#8a4a2a';
    c.beginPath();
    c.moveTo(2, 42);
    c.lineTo(48, 8);
    c.lineTo(94, 42);
    c.closePath();
    c.fill();
    c.fillStyle = '#a85f38';
    c.beginPath();
    c.moveTo(10, 42);
    c.lineTo(48, 14);
    c.lineTo(86, 42);
    c.closePath();
    c.fill();
    R(c, 40, 56, 16, 28, '#5e3d22');
    R(c, 42, 58, 5, 5, '#f2c531');
    R(c, 70, 10, 10, 18, '#8d8d96');
    R(c, 68, 8, 14, 4, '#6f6f78');
    R(c, 72, 2, 6, 6, '#cfcfd6');
    R(c, 16, 52, 12, 10, '#bfe3ff');
    R(c, 66, 52, 12, 10, '#bfe3ff');
  });
  tex(scene, 'b_hut', 64, 60, (c) => {
    R(c, 6, 26, 52, 32, '#b99a6b');
    R(c, 6, 26, 52, 5, '#a8895c');
    c.fillStyle = '#7a4a26';
    c.beginPath();
    c.moveTo(2, 28);
    c.lineTo(32, 4);
    c.lineTo(62, 28);
    c.closePath();
    c.fill();
    R(c, 26, 36, 12, 22, '#5e3d22');
    R(c, 12, 34, 9, 9, '#bfe3ff');
    R(c, 43, 34, 9, 9, '#bfe3ff');
  });
  tex(scene, 'b_workbench', 48, 40, (c) => {
    R(c, 4, 20, 40, 8, '#8a5f38');
    R(c, 6, 28, 6, 10, '#6b4423');
    R(c, 36, 28, 6, 10, '#6b4423');
    R(c, 8, 14, 32, 6, '#a8763f');
    R(c, 12, 8, 6, 8, '#9aa2ad');
    R(c, 30, 6, 4, 10, '#c2c2ca');
    R(c, 36, 10, 8, 3, '#e08a3c');
  });
  tex(scene, 'b_storehouse', 64, 52, (c) => {
    R(c, 4, 14, 56, 36, '#9a7648');
    R(c, 4, 14, 56, 5, '#b08a52');
    R(c, 4, 14, 18, 36, '#8a6840');
    R(c, 30, 14, 4, 36, '#6b4f2c');
    R(c, 44, 14, 16, 36, '#8a6840');
    c.fillStyle = '#6e4a2a';
    c.beginPath();
    c.moveTo(2, 16);
    c.lineTo(32, 0);
    c.lineTo(62, 16);
    c.closePath();
    c.fill();
    R(c, 28, 32, 8, 6, '#f2c531');
  });
  tex(scene, 'b_plot', 32, 32, (c) => {
    R(c, 0, 0, 32, 32, '#6b4c2e');
    for (let y = 3; y < 32; y += 6) R(c, 0, y, 32, 2, '#59401f');
  });
  // tanaman
  tex(scene, 'crop_0', 32, 32, (c) => {
    R(c, 0, 0, 32, 32, 'rgba(0,0,0,0)');
    R(c, 14, 22, 4, 10, '#3d8a3a');
    R(c, 12, 20, 4, 4, '#55a84e');
    R(c, 16, 20, 4, 4, '#55a84e');
  });
  tex(scene, 'crop_1', 32, 32, (c) => {
    R(c, 0, 0, 32, 32, 'rgba(0,0,0,0)');
    R(c, 13, 14, 3, 18, '#4a9a3f');
    R(c, 17, 16, 3, 16, '#4a9a3f');
    R(c, 10, 18, 4, 6, '#55a84e');
    R(c, 19, 12, 4, 6, '#55a84e');
  });
  tex(scene, 'crop_2', 32, 32, (c) => {
    R(c, 0, 0, 32, 32, 'rgba(0,0,0,0)');
    R(c, 12, 10, 3, 22, '#d8b23a');
    R(c, 18, 12, 3, 20, '#d8b23a');
    R(c, 8, 16, 3, 16, '#c9a52e');
    R(c, 22, 18, 3, 14, '#c9a52e');
    R(c, 10, 6, 7, 6, '#e8c84e');
    R(c, 17, 8, 7, 6, '#e8c84e');
    R(c, 6, 12, 6, 5, '#e0bc40');
    R(c, 21, 14, 6, 5, '#e0bc40');
  });
}

// ---------- item icon 16x16 ----------

// ---------- dungeon Rootmaw Burrow ----------
function drawDungeon(scene) {
  // tileset dungeon: slot 0 dummy, 1 lantai, 2 dinding, 3 lantai berlumut, 4 lantai retak, 5 pit
  tex(scene, 'tiles_d', TILE * 6, TILE, (c) => {
    R(c, 0, 0, 32, 32, '#4a4038'); // slot 0 (tidak dipakai)
    // 1 lantai batu (lebih terang biar kamar kebaca)
    R(c, 32, 0, 32, 32, '#7a6e60');
    for (const [x, y] of [
      [3, 4],
      [12, 2],
      [21, 7],
      [6, 14],
      [17, 11],
      [26, 18],
      [9, 24],
      [20, 27],
      [28, 25],
      [14, 29],
    ]) {
      R(c, 32 + x, y, 3, 2, '#6f6457');
    }
    R(c, 32, 0, 32, 1, '#8c8070');
    R(c, 32, 15, 32, 1, '#5f564b');
    R(c, 47, 0, 1, 32, '#5f564b');
    // 2 dinding batu (gelap + bingkai atas terang = jelas mana tembok)
    R(c, 64, 0, 32, 32, '#221c18');
    for (let y = 0; y < 32; y += 8) {
      R(c, 64, y, 32, 1, '#100c0a');
      for (let x = y % 16 === 0 ? 0 : 8; x < 32; x += 16) R(c, 64 + x, y, 1, 8, '#100c0a');
      R(c, 64, y + 1, 32, 2, '#332a23');
    }
    R(c, 64, 0, 32, 2, '#4a3d31');
    // 3 lantai berlumut
    R(c, 96, 0, 32, 32, '#4f5a48');
    for (const [x, y] of [
      [4, 6],
      [14, 3],
      [23, 10],
      [8, 18],
      [18, 21],
      [26, 27],
      [11, 27],
    ])
      R(c, 96 + x, y, 4, 3, '#5f6d52');
    R(c, 96, 0, 32, 1, '#63705a');
    // 4 lantai retak
    R(c, 128, 0, 32, 32, '#584d44');
    c.strokeStyle = '#40372f';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(128, 4);
    c.lineTo(140, 12);
    c.lineTo(134, 22);
    c.lineTo(150, 30);
    c.moveTo(140, 12);
    c.lineTo(156, 8);
    c.lineTo(158, 18);
    c.stroke();
    // 5 pit (lubang)
    R(c, 160, 0, 32, 32, '#221d19');
    R(c, 160, 0, 32, 4, '#3a322b');
    R(c, 160, 28, 32, 4, '#3a322b');
    R(c, 160, 0, 4, 32, '#3a322b');
    R(c, 188, 0, 4, 32, '#3a322b');
  });

  // entrance di dunia luar
  tex(scene, 'b_burrow', 72, 56, (c) => {
    R(c, 2, 26, 68, 28, '#5a4a30');
    R(c, 8, 18, 56, 12, '#6b5936');
    // lubang
    R(c, 16, 22, 40, 30, '#1b1510');
    R(c, 20, 26, 32, 22, '#0d0a07');
    R(c, 24, 44, 24, 6, '#2b2014');
    // akar
    R(c, 10, 16, 4, 14, '#3f3118');
    R(c, 58, 14, 4, 18, '#3f3118');
    R(c, 30, 10, 3, 10, '#3f3118');
    R(c, 44, 8, 3, 12, '#3f3118');
    R(c, 12, 40, 8, 3, '#3f3118');
    // tanduk penanda
    R(c, 30, 2, 4, 8, '#e6ddc8');
    R(c, 40, 2, 4, 8, '#e6ddc8');
  });

  // peti
  tex(scene, 'd_chest', 30, 26, (c) => {
    R(c, 2, 10, 26, 14, '#8a5f38');
    R(c, 2, 6, 26, 8, '#a5733f');
    R(c, 2, 10, 26, 2, '#6b4527');
    R(c, 12, 10, 6, 8, '#e8c84e');
    R(c, 13, 12, 4, 4, '#c9a227');
    R(c, 2, 22, 26, 2, '#5e3d22');
  });
  tex(scene, 'd_chest_open', 30, 26, (c) => {
    R(c, 2, 12, 26, 12, '#8a5f38');
    R(c, 2, 2, 26, 8, '#a5733f');
    R(c, 6, 12, 18, 8, '#3a2a18');
    R(c, 8, 14, 14, 4, '#e8c84e');
  });
  // shrine istirahat
  tex(scene, 'd_shrine', 34, 40, (c) => {
    R(c, 4, 34, 26, 6, '#6b6158');
    R(c, 8, 28, 18, 8, '#7d7268');
    R(c, 12, 10, 10, 20, '#8e8478');
    R(c, 14, 14, 6, 12, '#a89d90');
    R(c, 15, 16, 4, 4, '#8ce87f');
    R(c, 13, 6, 8, 6, '#cf9ff5');
    R(c, 15, 2, 4, 5, '#e8d8ff');
  });
  // tangga turun
  tex(scene, 'd_stairs', 44, 36, (c) => {
    R(c, 2, 4, 40, 30, '#14100c');
    for (let i = 0; i < 5; i++) {
      R(c, 4 + i * 2, 6 + i * 5, 36 - i * 4, 5, i % 2 ? '#9a8c7a' : '#b3a68f');
      R(c, 4 + i * 2, 6 + i * 5, 36 - i * 4, 1, '#cfc3a8');
    }
    R(c, 2, 2, 40, 3, '#cfc3a8');
    R(c, 2, 33, 40, 2, '#6b6158');
  });
  // pedestal artifact
  tex(scene, 'd_pedestal', 28, 40, (c) => {
    R(c, 4, 34, 20, 6, '#6b6158');
    R(c, 7, 24, 14, 10, '#7d7268');
    R(c, 9, 10, 10, 14, '#8e8478');
    R(c, 11, 6, 6, 6, '#cf9ff5');
    R(c, 12, 7, 4, 4, '#f0e0ff');
    R(c, 10, 2, 8, 4, '#e8d8ff');
  });
  // kandang tawanan
  tex(scene, 'd_cage', 38, 38, (c) => {
    R(c, 2, 2, 34, 34, 'rgba(0,0,0,0)');
    R(c, 2, 2, 34, 3, '#8a8a92');
    R(c, 2, 32, 34, 3, '#8a8a92');
    for (let x = 4; x < 36; x += 6) R(c, x, 4, 2, 29, '#9a9aa2');
    R(c, 14, 12, 10, 12, '#3a2c22');
    R(c, 16, 14, 6, 8, '#d9a06e');
  });
  // root trap
  tex(scene, 'd_root', 34, 18, (c) => {
    c.strokeStyle = '#5a3f20';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(2, 14);
    c.quadraticCurveTo(10, 2, 17, 10);
    c.quadraticCurveTo(24, 18, 32, 6);
    c.stroke();
    R(c, 4, 12, 4, 4, '#6b4c2e');
    R(c, 15, 6, 4, 5, '#6b4c2e');
    R(c, 26, 6, 4, 4, '#6b4c2e');
  });
  // ayam liar (lucky room)
  tex(scene, 'd_hen', 22, 20, (c) => {
    R(c, 6, 8, 12, 10, '#f0f0e0');
    R(c, 14, 4, 8, 9, '#f7f7ea');
    R(c, 19, 6, 3, 3, '#e8a33e');
    R(c, 18, 4, 2, 2, '#e04848');
    R(c, 16, 8, 2, 2, '#222');
    R(c, 8, 18, 3, 2, '#d9a06e');
    R(c, 13, 18, 3, 2, '#d9a06e');
    R(c, 3, 6, 4, 8, '#e8e8d8');
  });
  // boss Tuskarn
  tex(scene, 'e_tuskarn', 72, 58, (c) => {
    R(c, 8, 22, 50, 26, '#6b4a2c'); // badan
    R(c, 10, 18, 46, 10, '#7c5834');
    // duri di punggung
    for (const x of [16, 26, 36, 46]) {
      R(c, x, 10, 5, 10, '#c9b06a');
      R(c, x + 1, 6, 3, 6, '#e0cb8a');
    }
    // kepala
    R(c, 48, 26, 20, 20, '#7c5834');
    R(c, 60, 34, 12, 10, '#8a5f38');
    R(c, 66, 36, 4, 5, '#9c6f42');
    R(c, 60, 29, 3, 3, '#111');
    R(c, 55, 28, 3, 3, '#e04848');
    // taring besar
    R(c, 62, 38, 4, 10, '#f2ecd8');
    R(c, 66, 34, 3, 8, '#f2ecd8');
    R(c, 58, 44, 4, 8, '#e8e0c8');
    // kaki
    R(c, 12, 46, 8, 10, '#4a3018');
    R(c, 24, 47, 8, 9, '#4a3018');
    R(c, 38, 47, 8, 9, '#4a3018');
    R(c, 50, 46, 8, 10, '#4a3018');
    // akar di badan (phase marker)
    R(c, 14, 30, 20, 3, '#4f6a34');
    R(c, 30, 24, 3, 12, '#4f6a34');
  });
}

const ICONS = {
  i_wood: (c) => {
    R(c, 2, 6, 12, 5, '#7a5230');
    R(c, 3, 5, 4, 7, '#9c6f42');
    R(c, 4, 6, 2, 4, '#5e3d22');
  },
  i_stone: (c) => {
    R(c, 3, 6, 10, 7, '#9a9aa2');
    R(c, 5, 4, 7, 4, '#b5b5bd');
    R(c, 4, 10, 9, 3, '#7c7c86');
  },
  i_fiber: (c) => {
    R(c, 4, 3, 2, 10, '#7fbf5a');
    R(c, 8, 2, 2, 12, '#6aa84a');
    R(c, 11, 5, 2, 8, '#8fd06a');
  },
  i_copperore: (c) => {
    R(c, 3, 5, 10, 8, '#8d8d96');
    R(c, 5, 3, 7, 4, '#a5a5ae');
    R(c, 5, 7, 3, 3, '#e08a3c');
    R(c, 9, 10, 3, 2, '#e08a3c');
  },
  i_ingot: (c) => {
    R(c, 2, 6, 12, 5, '#e08a3c');
    R(c, 2, 6, 12, 2, '#f0a860');
    R(c, 4, 8, 3, 2, '#b56a28');
  },
  i_tusk: (c) => {
    R(c, 4, 12, 3, 3, '#c9b06a');
    c.fillStyle = '#f2ecd8';
    c.beginPath();
    c.moveTo(5, 13);
    c.lineTo(12, 1);
    c.lineTo(14, 3);
    c.lineTo(8, 14);
    c.closePath();
    c.fill();
  },
  i_compass: (c) => {
    R(c, 2, 2, 12, 12, '#6b6158');
    R(c, 3, 3, 10, 10, '#2b2620');
    R(c, 7, 4, 2, 8, '#e8c84e');
    R(c, 4, 7, 8, 2, '#cf9ff5');
  },
  i_horn: (c) => {
    c.fillStyle = '#e6ddc8';
    c.beginPath();
    c.moveTo(2, 13);
    c.lineTo(11, 2);
    c.lineTo(14, 5);
    c.lineTo(5, 15);
    c.closePath();
    c.fill();
    R(c, 1, 12, 3, 3, '#8a5f38');
  },
  i_plank: (c) => {
    R(c, 2, 5, 12, 6, '#c9a86a');
    R(c, 2, 5, 12, 2, '#dcbd80');
    R(c, 6, 5, 1, 6, '#a8895c');
    R(c, 10, 5, 1, 6, '#a8895c');
  },
  i_brick: (c) => {
    R(c, 2, 4, 12, 9, '#9a9aa2');
    R(c, 2, 7, 5, 2, '#7c7c86');
    R(c, 8, 4, 1, 3, '#7c7c86');
    R(c, 10, 7, 4, 2, '#7c7c86');
    R(c, 5, 10, 8, 1, '#7c7c86');
  },
  i_leather: (c) => {
    R(c, 3, 4, 10, 9, '#8a5f38');
    R(c, 5, 6, 6, 5, '#9c6f42');
    R(c, 3, 4, 10, 2, '#6b4423');
  },
  i_hide: (c) => {
    R(c, 3, 5, 10, 7, '#7a5230');
    R(c, 5, 3, 3, 3, '#5e3d22');
    R(c, 9, 9, 3, 3, '#5e3d22');
    R(c, 4, 7, 2, 2, '#a8763f');
    R(c, 10, 6, 2, 2, '#a8763f');
  },
  i_rope: (c) => {
    c.strokeStyle = '#c9a86a';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(8, 8, 5, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(8, 8, 2, 0, 7);
    c.stroke();
  },
  i_gel: (c) => {
    R(c, 4, 5, 8, 8, '#6fd65e');
    R(c, 5, 3, 6, 3, '#8ce87f');
    R(c, 6, 8, 2, 2, '#123');
    R(c, 9, 8, 2, 2, '#123');
  },
  i_meat: (c) => {
    R(c, 3, 6, 10, 5, '#c94a4a');
    R(c, 4, 5, 8, 2, '#e06a6a');
    R(c, 5, 11, 6, 2, '#e8b98a');
  },
  i_feather: (c) => {
    R(c, 7, 2, 3, 12, '#e8e8f0');
    R(c, 4, 5, 3, 7, '#c8c8d8');
    R(c, 10, 5, 3, 7, '#c8c8d8');
  },
  i_berry: (c) => {
    R(c, 4, 6, 4, 4, '#d33b3b');
    R(c, 9, 5, 4, 4, '#e05555');
    R(c, 6, 10, 4, 4, '#c22f2f');
    R(c, 8, 3, 2, 2, '#3d8a3a');
  },
  i_wheat: (c) => {
    R(c, 5, 4, 2, 10, '#d8b23a');
    R(c, 9, 6, 2, 8, '#c9a52e');
    R(c, 4, 2, 4, 4, '#e8c84e');
    R(c, 8, 4, 4, 4, '#e8c84e');
  },
  i_seed: (c) => {
    R(c, 4, 9, 3, 3, '#e8c84e');
    R(c, 8, 8, 3, 3, '#d8b23a');
    R(c, 6, 12, 3, 2, '#c9a52e');
    R(c, 10, 11, 2, 2, '#e8c84e');
  },
  i_cloth: (c) => {
    R(c, 3, 4, 10, 9, '#e8e4d8');
    R(c, 3, 7, 10, 1, '#c8c4b8');
    R(c, 7, 4, 1, 9, '#c8c4b8');
    R(c, 3, 10, 10, 1, '#c8c4b8');
  },
  i_bread: (c) => {
    R(c, 3, 6, 10, 6, '#d8a860');
    R(c, 4, 4, 8, 3, '#e8c080');
    R(c, 5, 7, 2, 2, '#b8884a');
    R(c, 9, 9, 2, 2, '#b8884a');
  },
  i_jam: (c) => {
    R(c, 4, 5, 8, 9, '#8a3a7a');
    R(c, 5, 3, 6, 3, '#c9c9d1');
    R(c, 5, 8, 6, 4, '#b05aa0');
  },
  i_grilled: (c) => {
    R(c, 3, 6, 10, 5, '#7a4a26');
    R(c, 4, 5, 8, 2, '#9c6f42');
    R(c, 5, 8, 2, 2, '#5e3d22');
    R(c, 9, 8, 2, 2, '#5e3d22');
  },
  i_potion: (c) => {
    R(c, 6, 2, 4, 3, '#c9c9d1');
    R(c, 4, 5, 8, 9, '#c94a4a');
    R(c, 5, 7, 6, 5, '#e06a6a');
  },
  i_basket: (c) => {
    R(c, 3, 6, 10, 8, '#b08a52');
    R(c, 3, 6, 10, 2, '#c9a86a');
    R(c, 6, 4, 4, 3, '#8a6840');
    R(c, 5, 8, 2, 6, '#8a6840');
    R(c, 9, 8, 2, 6, '#8a6840');
  },
  i_wsword: (c) => {
    R(c, 7, 1, 3, 9, '#c9c9d1');
    R(c, 4, 10, 9, 2, '#8a6840');
    R(c, 7, 12, 3, 3, '#5e3d22');
    R(c, 8, 2, 1, 7, '#e8e8f0');
  },
  i_csword: (c) => {
    R(c, 7, 1, 3, 9, '#f0a860');
    R(c, 4, 10, 9, 2, '#8a6840');
    R(c, 7, 12, 3, 3, '#5e3d22');
    R(c, 8, 2, 1, 7, '#ffd9a0');
  },
  i_spear: (c) => {
    R(c, 7, 2, 2, 12, '#8a6840');
    R(c, 6, 0, 4, 4, '#f0a860');
    R(c, 7, 3, 2, 8, '#c9a86a');
  },
  i_tunic: (c) => {
    R(c, 4, 3, 8, 10, '#d8d4c8');
    R(c, 4, 3, 2, 4, '#b8b4a8');
    R(c, 10, 3, 2, 4, '#b8b4a8');
    R(c, 6, 7, 4, 6, '#c8c4b8');
  },
  i_vest: (c) => {
    R(c, 4, 3, 8, 10, '#8a5f38');
    R(c, 4, 3, 2, 5, '#6b4423');
    R(c, 10, 3, 2, 5, '#6b4423');
    R(c, 6, 8, 4, 5, '#9c6f42');
  },
  i_charm: (c) => {
    R(c, 7, 1, 2, 4, '#c9a86a');
    R(c, 5, 6, 3, 3, '#3d8a3a');
    R(c, 8, 6, 3, 3, '#3d8a3a');
    R(c, 6, 9, 3, 3, '#55a84e');
    R(c, 9, 9, 3, 3, '#55a84e');
  },
  i_mossheart: (c) => {
    R(c, 7, 1, 2, 3, '#c9a86a');
    c.fillStyle = '#5ec24e';
    c.beginPath();
    c.arc(8, 9, 5, 0, 7);
    c.fill();
    R(c, 6, 7, 2, 2, '#8ce87f');
  },
  i_axe: (c) => {
    R(c, 7, 3, 2, 11, '#8a6840');
    R(c, 4, 2, 8, 5, '#9aa2ad');
    R(c, 4, 2, 3, 3, '#c2c2ca');
  },
  i_pick: (c) => {
    R(c, 7, 4, 2, 10, '#8a6840');
    R(c, 3, 2, 10, 3, '#9aa2ad');
    R(c, 3, 2, 3, 5, '#9aa2ad');
    R(c, 10, 2, 3, 5, '#9aa2ad');
  },
  i_caxe: (c) => {
    R(c, 7, 3, 2, 11, '#8a6840');
    R(c, 4, 2, 8, 5, '#e08a3c');
    R(c, 4, 2, 3, 3, '#f0a860');
  },
  i_cpick: (c) => {
    R(c, 7, 4, 2, 10, '#8a6840');
    R(c, 3, 2, 10, 3, '#e08a3c');
    R(c, 3, 2, 3, 5, '#e08a3c');
    R(c, 10, 2, 3, 5, '#e08a3c');
  },
  i_coin: (c) => {
    R(c, 3, 3, 10, 10, '#f2c531');
    R(c, 5, 5, 6, 6, '#ffd968');
    R(c, 7, 6, 2, 3, '#c9a227');
  },
  i_heart: (c) => {
    R(c, 2, 3, 5, 4, '#e04848');
    R(c, 9, 3, 5, 4, '#e04848');
    R(c, 2, 5, 12, 3, '#e04848');
    R(c, 4, 8, 8, 3, '#e04848');
    R(c, 6, 11, 4, 3, '#e04848');
    R(c, 7, 14, 2, 2, '#e04848');
  },
  i_heart_empty: (c) => {
    R(c, 2, 3, 5, 4, '#5a4a55');
    R(c, 9, 3, 5, 4, '#5a4a55');
    R(c, 2, 5, 12, 3, '#5a4a55');
    R(c, 4, 8, 8, 3, '#5a4a55');
    R(c, 6, 11, 4, 3, '#5a4a55');
    R(c, 7, 14, 2, 2, '#5a4a55');
  },
};

function drawIcons(scene) {
  for (const [key, fn] of Object.entries(ICONS)) tex(scene, key, 16, 16, fn);
}

// ---------- fx & ui ----------
function drawFx(scene) {
  tex(scene, 'swing', 64, 64, (c) => {
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(32, 32, 26, -1.2, 1.2);
    c.stroke();
    c.strokeStyle = 'rgba(255,240,180,0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(32, 32, 20, -1.0, 1.0);
    c.stroke();
  });
  tex(scene, 'dark', 512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 40, 256, 256, 256);
    g.addColorStop(0, 'rgba(4,6,22,0)');
    g.addColorStop(0.45, 'rgba(4,6,22,0.25)');
    g.addColorStop(0.75, 'rgba(4,6,22,0.72)');
    g.addColorStop(1, 'rgba(2,4,16,0.95)');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  });
  // pedang di tangan
  tex(scene, 'hand_sword', 20, 20, (c) => {
    R(c, 9, 2, 3, 12, '#c9c9d1');
    R(c, 6, 13, 9, 2, '#8a6840');
    R(c, 9, 15, 3, 4, '#5e3d22');
    R(c, 10, 3, 1, 10, '#f0f0f8');
  });
  tex(scene, 'hand_sword_copper', 20, 20, (c) => {
    R(c, 9, 2, 3, 12, '#f0a860');
    R(c, 6, 13, 9, 2, '#8a6840');
    R(c, 9, 15, 3, 4, '#5e3d22');
    R(c, 10, 3, 1, 10, '#ffd9a0');
  });
  tex(scene, 'hand_spear', 20, 20, (c) => {
    R(c, 9, 1, 2, 15, '#8a6840');
    R(c, 8, 0, 4, 4, '#f0a860');
  });
  // potret wajah villager (48x48)
  for (let i = 0; i < 8; i++) {
    const female = i % 2 === 1;
    tex(scene, `portrait_${i}`, 48, 48, (c) => {
      R(c, 0, 0, 48, 48, ['#2a2440', '#33305a', '#3a2a4a', '#2a3a4a'][i % 4]);
      const skins = ['#e8b98a', '#d9a06e', '#c98a5b', '#f0c9a0', '#b87a4e', '#e5b48c', '#caa27a', '#f2d3b3'];
      const hair = ['#2e2018', '#5b3a1e', '#8a5a2b', '#c9a227', '#7a7a7a', '#3d3d3d', '#a33f2c', '#e0d0b0'];
      R(c, 12, 10, 24, 26, skins[i]); // wajah
      c.fillStyle = hair[(i * 3) % 8];
      if (female) {
        R(c, 9, 6, 30, 12, hair[(i * 3) % 8]);
        R(c, 9, 16, 5, 20, hair[(i * 3) % 8]);
        R(c, 34, 16, 5, 20, hair[(i * 3) % 8]);
      } else {
        R(c, 10, 6, 28, 8, hair[(i * 3) % 8]);
        R(c, 10, 12, 4, 6, hair[(i * 3) % 8]);
        R(c, 34, 12, 4, 6, hair[(i * 3) % 8]);
      }
      R(c, 18, 24, 4, 4, '#222');
      R(c, 27, 24, 4, 4, '#222');
      R(c, 20, 32, 9, 3, '#b06a6a');
    });
  }
  tex(scene, 'portrait_queen', 48, 48, (c) => {
    R(c, 0, 0, 48, 48, '#2a1a3a');
    c.fillStyle = '#b07ae8';
    c.beginPath();
    c.arc(24, 26, 17, 0, 7);
    c.fill();
    c.fillStyle = '#cf9ff5';
    c.beginPath();
    c.arc(24, 20, 10, 0, 7);
    c.fill();
    R(c, 17, 4, 14, 6, '#f2c531');
    R(c, 20, 2, 3, 4, '#f2c531');
    R(c, 26, 2, 2, 4, '#f2c531');
    R(c, 18, 24, 4, 5, '#1a1030');
    R(c, 27, 24, 4, 5, '#1a1030');
    R(c, 19, 25, 2, 2, '#fff');
    R(c, 28, 25, 2, 2, '#fff');
    R(c, 21, 33, 7, 3, '#6a3a9a');
  });
  // background title
  tex(scene, 'title_bg', 960, 540, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, '#141b3d');
    g.addColorStop(0.6, '#3a2a5e');
    g.addColorStop(1, '#1c2b1c');
    c.fillStyle = g;
    c.fillRect(0, 0, 960, 540);
    c.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = (i * 137) % 960,
        y = (i * 89) % 260;
      c.globalAlpha = 0.3 + ((i * 7) % 10) / 14;
      c.fillRect(x, y, 2, 2);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#e8e4c8';
    c.beginPath();
    c.arc(800, 80, 34, 0, 7);
    c.fill();
    c.fillStyle = '#141b3d';
    c.beginPath();
    c.arc(788, 72, 30, 0, 7);
    c.fill();
    c.fillStyle = '#15301a';
    c.beginPath();
    c.moveTo(0, 420);
    c.quadraticCurveTo(240, 330, 480, 410);
    c.quadraticCurveTo(720, 480, 960, 400);
    c.lineTo(960, 540);
    c.lineTo(0, 540);
    c.fill();
    c.fillStyle = '#1d3d22';
    c.beginPath();
    c.moveTo(0, 460);
    c.quadraticCurveTo(300, 390, 600, 460);
    c.quadraticCurveTo(800, 510, 960, 450);
    c.lineTo(960, 540);
    c.lineTo(0, 540);
    c.fill();
    // pohon & musuh kecil hiasan
    c.fillStyle = '#0e2412';
    c.beginPath();
    c.arc(120, 430, 26, 0, 7);
    c.fill();
    c.fillRect(116, 440, 8, 40);
    c.beginPath();
    c.arc(880, 440, 30, 0, 7);
    c.fill();
    c.fillRect(876, 452, 8, 40);
    c.fillStyle = '#5ec24e';
    c.beginPath();
    c.arc(300, 500, 12, 0, 7);
    c.fill();
    c.fillStyle = '#7a5230';
    c.fillRect(600, 495, 24, 12);
    c.fillRect(620, 490, 8, 8);
  });
}

export function makeTextures(scene) {
  drawTiles(scene);
  drawPlayer(scene);
  drawVillagers(scene);
  drawEnemies(scene);
  drawNature(scene);
  drawBuildings(scene);
  drawDungeon(scene);
  drawIcons(scene);
  drawFx(scene);
}
