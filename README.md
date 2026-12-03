# EMBERHOLLOW — Vertical Slice (Phaser 3 + Vite)

![title](shots/01-title.png)
![gameplay](shots/02-game.png)

Web game top-down pixel-art: eksplorasi padang **Greenmeadow Vale**, bangun desa, lawan siege malam,
dan rekrut pemimpin monster jadi penduduk. Dibuat dengan **Phaser 3** (bukan grid-locked: gerak bebas per-piksel di atas tile map).

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # produksi ke dist/
npm run preview  # serve hasil build
npm run smoke    # uji otomatis end-to-end (butuh Chromium; dev server harus hidup)
```

## Yang sudah jalan (semua teruji otomatis)

| Sistem | Status |
|---|---|
| Tile map 96×72 + gerak **bebas kontinu** (tidak snap ke tengah tile) | ✅ |
| Hotbar 9 slot (angka 1–9 / klik) + auto-makan kalau slot sama ditekan 2× | ✅ |
| Inventaris 30 slot, drag & drop antar panel, tooltip, stack | ✅ |
| Slot equipment: Weapon · Armor · Charm · Axe · Pickaxe (drag untuk equip) | ✅ |
| Senjata & mekanik serang: arc attack, crit, jangkauan & cooldown per senjata, dash (SHIFT) | ✅ |
| Starter kit (50 gold, senjata, tunic, axe, pick, bread, potion, rope, seed, plank/stone/fiber) | ✅ |
| Tutorial bertahap 15 langkah (muncul sesuai mekanik baru, ada checklist & tombol lewati) | ✅ |
| Farming: bangun plot → bajak → tanam → tumbuh → panen | ✅ |
| Looting: drop item + magnet pickup, drop dari musuh/pohon/batu | ✅ |
| Rekrut villager (1 rumah = 1 penduduk), job, gift, bond ♥, pujian | ✅ |
| Villager campuran gender: sebagian perempuan (bisa dipuji/"waifuable"), ada laki-laki | ✅ |
| Bangun bangunan (Workbench, Hut, Storehouse, Farm Plot, Hearth Hall) + ghost preview & validasi tempat | ✅ |
| Crafting (Workbench, B/C), resep bertingkat (plank → copper gear → dst.) | ✅ |
| Day/night 480 detik + siege malam, boss **Slime Queen** yield di ≤15% HP | ✅ |
| Offer Peace (T) → tame leader → jadi penduduk "Gel Gardener" | ✅ |
| Save/load localStorage (`emberhollow_save_v1`), autosave 30 detik | ✅ |

GDD lengkap (5 region, dungeon, merchant, artifact) belum masuk slice ini — struktur datanya sudah disiapkan
untuk ekspansi M4–M9.

## Kontrol

| Tombol | Aksi |
|---|---|
| `WASD` / panah | Gerak bebas |
| `SHIFT` | Dash |
| Klik kiri | Serang / tebang / tambang / ambil loot / interaksi |
| `SPASI` | Serang ke arah kursor |
| `E` | Interaksi (villager, bangunan) — kalau tidak ada target: buka inventaris |
| `B` | Menu bangun |
| `C` | Menu crafting (di dekat Workbench) |
| `T` | Offer Peace ke leader yang sudah yield |
| `1`–`9` | Pilih/pakai slot hotbar |
| `ESC` | Tutup panel / batal |
| Klik kanan | Batal penempatan bangunan |

## Arsitektur

```
src/
  main.js            Phaser.Game config (960×540, pixelArt, Arcade)
  data.js            Konstanta & konten: ITEMS, RECIPES, BUILDINGS, ENEMIES, TUTORIAL, dialog (ID)
  gfx.js             Semua tekstur digambar prosedural (canvas) — tanpa file aset
  sfx.js             SFX WebAudio (oscillator), unlock pada input pertama
  state.js           GameState: inv/hotbar/storage/equipment/gold/buffs/waktu/buildings/villagers + save
  tutorial.js        Mesin tutorial berbasis event/check
  entities.js        Player (gerak per-piksel), Enemy (AI, boss yield), Villager, Drop
  world.js           Gen tilemap, dekorasi statis, collider, penempatan bangunan, canPlace()
  ui.js              HUD, hotbar, panel (inv/equip/storage/craft/build/dialog/village), drag & drop
  scenes/TitleScene.js  Judul, Lanjutkan/Hapus save, Cara Main
  scenes/GameScene.js   Game loop: combat, gathering, farming, siege, tame, save
tools/smoke-test.mjs Uji otomatis headless (30 assertion: gerak, drag-equip, chop/mine, build, craft, farm, rekrut, save)
```

Catatan teknis penting:
- Posisi karakter adalah float (`x=1720.4999…`), tile map hanya latar + blokir air; tabrakan pakai sprite statis → **tidak ada snapping**.
- UI memakai `scrollFactor(0)`, jadi hit-test memakai koordinat layar; slot dihitung absolut lewat rantai container (`UI.slotAbs`).
