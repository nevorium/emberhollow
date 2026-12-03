# EMBERHOLLOW — Vertical Slice (Phaser 3 + Vite)

![title](shots/01-title.png)
![gameplay](shots/02-game.png)
![dungeon](shots/06-dungeon-f1.png)
![fen](shots/11-fen.png)

Web game top-down pixel-art: eksplorasi **Greenmeadow Vale** + rawa **Ashen Fen**, bangun desa, lawan siege malam,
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
| Peta 144×72 tile / 4608×2304 px, 2 region + gerbang + gerak **bebas kontinu** (tidak snap ke tengah tile) | ✅ |
| Hotbar 9 slot (angka 1–9 / klik) + auto-makan kalau slot sama ditekan 2× | ✅ |
| Inventaris 30 slot, drag & drop antar panel, tooltip, stack | ✅ |
| Slot equipment: Weapon · Armor · Charm · Axe · Pickaxe (drag untuk equip) | ✅ |
| Senjata & mekanik serang: arc attack, crit, jangkauan & cooldown per senjata, dash (SHIFT) | ✅ |
| Starter kit (50 gold, senjata, tunic, axe, pick, bread, potion, rope, seed, plank/stone/fiber) | ✅ |
| Tutorial bertahap 20 langkah (muncul sesuai mekanik baru, ada checklist & tombol lewati) | ✅ |
| Farming: bangun plot → bajak → tanam → tumbuh → panen | ✅ |
| Looting: drop item + magnet pickup, drop dari musuh/pohon/batu | ✅ |
| Rekrut villager (1 rumah = 1 penduduk), job, gift, bond ♥, pujian | ✅ |
| Villager campuran gender: sebagian perempuan (bisa dipuji/"waifuable"), ada laki-laki | ✅ |
| Bangun bangunan (Workbench, Hut, Storehouse, Farm Plot, Hearth Hall) + ghost preview & validasi tempat | ✅ |
| Crafting (Workbench, B/C), resep bertingkat (plank → copper gear → dst.) | ✅ |
| Day/night 480 detik + siege malam, boss **Slime Queen** yield di ≤15% HP | ✅ |
| Offer Peace (T) → tame leader → jadi penduduk "Gel Gardener" | ✅ |
| **Dungeon ROOTMAW BURROW** (M4): pintu masuk di utara plaza, 2 lantai, kamar acak dari chunk 15×11 | ✅ |
| Kamar: entry · combat · gather (urat bijih) · lucky (peti) · captive (tawanan → penduduk) · shrine (rest) · stairs · boss | ✅ |
| Jam desa **berhenti** di dungeon; gua gelap (vignette) dengan penerangan ambient per kamar | ✅ |
| Boss **Tuskarn the Thornhide**: fase 1 charge + hentakan, fase 2 (≤50% HP) panggil boar + root trap | ✅ |
| **Artifact Chamber**: setelah Tuskarn tumbang pilih 1 relic permanen (Mossheart Charm / Sprout Compass / Boar Tusk Horn) | ✅ |
| Bisa keluar kapan saja lewat `E` di tangga/portal; loot dibawa balik ke desa (loop explore → bring back → build) | ✅ |
| **Region ASHEN FEN** (M6): timur gerbang batu, tanah abu + rawa (gerak melambat 45%), kabut bergerak | ✅ |
| Bahan Rank 2: Ashwood Log (pohon mati), Ash Iron Ore (bongkahan besi abu), Fen Reed (gulma rawa) | ✅ |
| Musuh Rank 2: Bog Wraith (blink), Cinder Boar (charge), elite **Fen Warden** (slam AoE, bar elite) | ✅ |
| Recipe Rank 2: Ashsteel Blade, Fenweave Cloak, Fen Tonic | ✅ |
| **Fen Outpost** (waypoint): istirahat = HP penuh + save, lalu fast travel desa ↔ outpost | ✅ |
| Tumbang di Fen → respawn di outpost (kalau sudah terbuka), bukan di desa | ✅ |
| Save/load localStorage (`emberhollow_save_v1`), autosave 30 detik | ✅ |

GDD lengkap (5 region, merchant, dungeon rank tinggi) belum semua masuk slice ini — struktur datanya sudah
disiapkan untuk ekspansi M7–M9. Milestone M4 (dungeon + boss + artifact) dan **M6 (region kedua: Ashen Fen) selesai**.

## Dungeon: Rootmaw Burrow

Pintu masuk ada di utara plaza (`ROOTMAW BURROW`), dekatkan diri lalu tekan `E`.

- **Generasi kamar**: tiap lantai 6–7 kamar, disusun jalan acak di grid 4×3, tiap kamar 15×11 tile dari
  chunk ASCII (`. ` lantai, `#` dinding, `^` urat bijih, `o` pilar) dan disambung koridor 3 tile.
- **Waktu desa berhenti** selama di dungeon, jadi tidak ada siege yang mengganggu; konsekuensinya produksi
  penduduk hanya jalan 50% (absen dari desa).
- **Boss Tuskarn**: HP 900, tele / charge / rest. Di ≤50% HP masuk fase 2 (charge lebih cepat, panggil boar,
  root trap tumbuh di lantai). Menang → `Tuskarn's Tusk` + pedestal artifact + portal keluar.
- **Artifact** permanen per save, bisa di-equip di slot `CHARM`: Mossheart Charm (+3% crit, regen),
  Sprout Compass (+20% gold, regen), Boar Tusk Horn (+12% damage).

![boss](shots/08-dungeon-boss.png)
![artifact](shots/09-artifact.png)

## Region: Ashen Fen (M6)

Peta sekarang 144×72 tile: **Greenmeadow Vale** (barat, tempat desa) dipisah **punggungan batu** 4 tile dari
**Ashen Fen** (timur). Punggungan hanya bisa ditembus lewat **gerbang** 3 tile di jalan utama — ditandai dua
pilar waystone yang menyala.

| | Greenmeadow Vale (Rank 1) | Ashen Fen (Rank 2) |
|---|---|---|
| Tanah | rumput, kolam | tanah abu, rawa (lambat), kubangan |
| Musuh | Moss Slime, Tuskboar | Bog Wraith, Cinder Boar, **Fen Warden** (elite) |
| Bahan | Wood, Stone, Copper Ore, Fiber | Ashwood, Ash Iron Ore, Fen Reed, Wisp Essence, Cinder Shard |
| Bangunan | Workbench / Hut / Storehouse / Farm / Hearth | **Fen Outpost** (waypoint) |

- **Rawa** (`marsh`): bisa dilewati tapi kecepatan jadi **55%** — hint di bawah layar mengingatkan saat kamu
  berdiri di atasnya. Bertarung di rawa = ide buruk.
- **Fen Warden**: elite 420 HP (521 di level 3) dengan hentakan AoE; bar ungu muncul di atas layar saat kamu dekat.
  Drop pasti: Warden Sigil + Wisp Essence. Leash 430 px, jadi tidak akan mengejar sampai desa.
- **Fen Outpost**: `E` di api unggun → istirahat (HP penuh + save) dan membuka jalur cepat. Setelah terbuka,
  `E` di Hearth Hall punya tombol **Travel → Fen Outpost**, dan panel outpost punya **Teleport → Hearth Hall**.
- **Kabut**: 22 sprite `mist` melayang pelan di area Fen + tint dingin, hanya di region timur (desa tidak ikut gelap).

![gate](shots/10-gate.png)
![fen combat](shots/12-fen-combat.png)
![fen warden](shots/13-fen-warden.png)
![outpost](shots/14-outpost.png)

## Kontrol

| Tombol | Aksi |
|---|---|
| `WASD` / panah | Gerak bebas |
| `SHIFT` | Dash |
| Klik kiri | Serang / tebang / tambang / ambil loot / interaksi |
| `SPASI` | Serang ke arah kursor |
| `E` | Interaksi (villager, bangunan, Fen Outpost, prop dungeon, tangga/portal keluar) — kalau tidak ada target: buka inventaris |
| `B` | Menu bangun |
| Timur | Jalan ke timur lewat gerbang batu → Ashen Fen (Rank 2) |
| `C` | Menu crafting (di dekat Workbench) |
| `T` | Offer Peace ke leader yang sudah yield (Slime Queen) |
| `1`–`9` | Pilih/pakai slot hotbar |
| `ESC` | Tutup panel / batal |
| Klik kanan | Batal penempatan bangunan |

## Arsitektur

```
src/
  main.js            Phaser.Game config (960×540, pixelArt, Arcade)
  data.js            Konstanta & konten: ITEMS, RECIPES, BUILDINGS, ENEMIES, REGIONS, TUTORIAL, dialog (ID)
  gfx.js             Semua tekstur digambar prosedural (canvas) — tanpa file aset
  sfx.js             SFX WebAudio (oscillator), unlock pada input pertama
  state.js           GameState: inv/hotbar/storage/equipment/gold/buffs/waktu/buildings/villagers + save
  tutorial.js        Mesin tutorial berbasis event/check
  entities.js        Player (gerak per-piksel), Enemy (AI, boss yield), Villager, Drop
  world.js           Gen tilemap 2 region (meadow/fen + ridge + gerbang), dekorasi, outpost, kabut, canPlace()
  dungeon.js         Generator murni: chunk ASCII kamar, layout lantai, loot peti (tanpa Phaser)
  dungeon-runtime.js Build/teardown tilemap dungeon, isi kamar, interaksi prop, boss gate
  ui.js              HUD, hotbar, panel (inv/equip/storage/craft/build/dialog/village/artifact), boss bar
  scenes/TitleScene.js  Judul, Lanjutkan/Hapus save, Cara Main
  scenes/GameScene.js   Game loop: combat, gathering, farming, siege, tame, save
tools/smoke-test.mjs Uji otomatis headless (64 assertion: gerak, drag-equip, chop/mine, build, craft, farm, rekrut, dungeon, boss, artifact, region fen, outpost, save)
```

Catatan teknis penting:
- Posisi karakter adalah float (`x=1720.4999…`), tile map hanya latar + blokir air; tabrakan pakai sprite statis → **tidak ada snapping**.
- UI memakai `scrollFactor(0)`, jadi hit-test memakai koordinat layar; slot dihitung absolut lewat rantai container (`UI.slotAbs`).
- Region ditentukan dari koordinat pixel (`regionIdAtPixel`), bukan dari scene terpisah — jadi perpindahan biome mulus tanpa loading.
- Tileset sekarang 11 frame (grass, grass2, water, dirt, tilled, ash, marsh, ridge, ash2, marsh2) — indeks data = nomor frame.
