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

| Sistem                                                                                                                    | Status |
| ------------------------------------------------------------------------------------------------------------------------- | ------ |
| Peta 144×72 tile / 4608×2304 px, 2 region + gerbang + gerak **bebas kontinu** (tidak snap ke tengah tile)                 | ✅     |
| Hotbar 9 slot (angka 1–9 / klik) + auto-makan kalau slot sama ditekan 2×                                                  | ✅     |
| Inventaris 30 slot, drag & drop antar panel, tooltip, stack                                                               | ✅     |
| Slot equipment: Weapon · Armor · Charm · Axe · Pickaxe (drag untuk equip)                                                 | ✅     |
| Senjata & mekanik serang: arc attack, crit, jangkauan & cooldown per senjata, dash (SHIFT)                                | ✅     |
| Starter kit (50 gold, senjata, tunic, axe, pick, bread, potion, rope, seed, plank/stone/fiber)                            | ✅     |
| Tutorial bertahap 23 langkah (muncul sesuai mekanik baru, ada checklist & tombol lewati)                                  | ✅     |
| Farming: bangun plot → bajak → tanam → tumbuh → panen                                                                     | ✅     |
| Looting: drop item + magnet pickup, drop dari musuh/pohon/batu                                                            | ✅     |
| Rekrut villager (1 rumah = 1 penduduk), job, gift, bond ♥, pujian                                                         | ✅     |
| Villager campuran gender: sebagian perempuan (bisa dipuji/"waifuable"), ada laki-laki                                     | ✅     |
| Bangun bangunan (Workbench, Hut, Storehouse, Farm Plot, Hearth Hall) + ghost preview & validasi tempat                    | ✅     |
| Crafting (Workbench, B/C), resep bertingkat (plank → copper gear → dst.)                                                  | ✅     |
| Day/night 480 detik + siege malam, boss **Slime Queen** yield di ≤15% HP                                                  | ✅     |
| Offer Peace (T) → tame leader → jadi penduduk "Gel Gardener"                                                              | ✅     |
| **Dungeon ROOTMAW BURROW** (M4): pintu masuk di utara plaza, 2 lantai, kamar acak dari chunk 15×11                        | ✅     |
| Kamar: entry · combat · gather (urat bijih) · lucky (peti) · captive (tawanan → penduduk) · shrine (rest) · stairs · boss | ✅     |
| Jam desa **berhenti** di dungeon; gua gelap (vignette) dengan penerangan ambient per kamar                                | ✅     |
| Boss **Tuskarn the Thornhide**: fase 1 charge + hentakan, fase 2 (≤50% HP) panggil boar + root trap                       | ✅     |
| **Artifact Chamber**: setelah Tuskarn tumbang pilih 1 relic permanen (Mossheart Charm / Sprout Compass / Boar Tusk Horn)  | ✅     |
| Bisa keluar kapan saja lewat `E` di tangga/portal; loot dibawa balik ke desa (loop explore → bring back → build)          | ✅     |
| **Region ASHEN FEN** (M6): timur gerbang batu, tanah abu + rawa (gerak melambat 45%), kabut bergerak                      | ✅     |
| Bahan Rank 2: Ashwood Log (pohon mati), Ash Iron Ore (bongkahan besi abu), Fen Reed (gulma rawa)                          | ✅     |
| Musuh Rank 2: Bog Wraith (blink), Cinder Boar (charge), elite **Fen Warden** (slam AoE, bar elite)                        | ✅     |
| Recipe Rank 2: Ashsteel Blade, Fenweave Cloak, Fen Tonic                                                                  | ✅     |
| **Fen Outpost** (waypoint): istirahat = HP penuh + save, lalu fast travel desa ↔ outpost                                  | ✅     |
| Tumbang di Fen → respawn di outpost (kalau sudah terbuka), bukan di desa                                                  | ✅     |
| **PEDDLER MIRA** (M7): NPC pedagang + gerobak di plaza, beli/jual, stok berganti tiap hari                                | ✅     |
| Harga dinamis (±10% per item per hari, deterministik) + markup beli, harga jual naik 12% kalau jalur dagang aktif         | ✅     |
| **Jalur dagang Ashen Fen** (150 gold, butuh Fen Outpost): stok Rank 2 masuk ke pedagang                                   | ✅     |
| **Kontrak kiriman** harian: bawa N barang → gold + XP, langsung diganti kontrak baru                                      | ✅     |
| Pedagang tutup gerobak saat malam, buka lagi saat fajar dengan stok & kontrak baru                                        | ✅     |
| **BOND & PARTNER** (M8): rank ♥ 1–5, jalan sore (+45 kalau cocok, sekali/hari), status partner + buff +5% ATK / +3% CRIT  | ✅     |
| **TEMAN SEPERJALANAN** (M9): villager Rank 3+ ikut berkeliling, serang musuh otomatis, bisa tumbang & bangun sendiri      | ✅     |
| **Ekspedisi harian** (M9): target buruan per hari (deterministik), hadiah gold + XP + Bond                                | ✅     |
| Panel **Hubungan** (`R`): rank, XP ke rank berikutnya, kerja, status tiap villager + hadiah kecil partner tiap fajar      | ✅     |
| Save/load localStorage (`emberhollow_save_v1`), autosave 30 detik                                                         | ✅     |
| **Overhaul visual** (M0–M1): palet terpusat, manifest aset + loader ber-fallback, depth sort kaki, tint fase              | ✅     |

GDD lengkap (5 region, merchant, dungeon rank tinggi) belum semua masuk slice ini — struktur datanya sudah
disiapkan untuk ekspansi M10+. Milestone **M4** (dungeon + boss + artifact), **M6** (region kedua: Ashen Fen),
**M7** (pedagang + jalur dagang + kontrak), **M8** (bond, kencan, partner), dan **M9** (teman
seperjalanan + ekspedisi harian) **selesai**.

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

|          | Greenmeadow Vale (Rank 1)                    | Ashen Fen (Rank 2)                                          |
| -------- | -------------------------------------------- | ----------------------------------------------------------- |
| Tanah    | rumput, kolam                                | tanah abu, rawa (lambat), kubangan                          |
| Musuh    | Moss Slime, Tuskboar                         | Bog Wraith, Cinder Boar, **Fen Warden** (elite)             |
| Bahan    | Wood, Stone, Copper Ore, Fiber               | Ashwood, Ash Iron Ore, Fen Reed, Wisp Essence, Cinder Shard |
| Bangunan | Workbench / Hut / Storehouse / Farm / Hearth | **Fen Outpost** (waypoint)                                  |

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

## Dagang: Peddler Mira (M7)

Peddler Mira mangkal di plaza (kanan Hearth Hall) dengan gerobak. `E` di dekatnya membuka panel dagang:

- **BELI** — 7 barang dasar bergilir tiap hari (plank, potion, rope, gear, ingot, dst) + `Fen Reed` kalau outpost
  sudah terbuka. Harga = `sell × 2.25 × gejolak(0.9–1.1)`, turun jadi `× 1.85` kalau jalur dagang aktif.
  Stok tiap barang 2–7 dan **berkurang** saat kamu beli (reset tiap fajar).
- **JUAL** — 9 barang paling berharga di tasmu, dibayar `sell × gejolak`, +12% kalau jalur dagang aktif.
- **Jalur dagang** (150 gold, syarat: Fen Outpost terbuka) — kafilah Ashen Fen mulai masuk: Ashwood, Ash Iron
  Ore, Fen Reed, Fen Tonic, Ashsteel Blade, Fenweave Cloak.
- **Kontrak** — tiap hari satu permintaan (mis. 10 Wood Log → 48g + 37 XP). Bawa barangnya, tekan **Serahkan**;
  kontrak baru langsung dibuat. Kontrak Fen (ash/reed/wisp) hanya muncul kalau outpost terbuka.
- **Jam kerja**: malam gerobak ditutup (panel menolak), fajar berikutnya stok & kontrak baru + toast kafilah.

Semua angka dagang ada di `src/trade.js` (fungsi murni, PRNG LCG yang di-seed hari) jadi stok & harga
selalu sama untuk hari yang sama — enak buat dites dan tidak "gacha" tiap buka panel.

![peddler](shots/15-peddler.png)
![shop](shots/16-shop.png)
![trade route](shots/17-trade-route.png)

## Hubungan & Partner (M8)

Desa awal selalu diisi **satu villager perempuan dan satu laki-laki** (sisanya acak saat kamu merekrut orang
hilang di Rootmaw). Semua villager bisa direkrut, dikasih hadiah, dan diberi kerja — tapi hanya yang
**perempuan** yang bisa didekati, diajak jalan, dan dijadikan partner.

| Rank | Nama         | XP   |
| ---- | ------------ | ---- |
| 1    | Kenalan Baru | 0    |
| 2    | Teman        | 100  |
| 3    | Akrab        | 300  |
| 4    | Dekat        | 600  |
| 5    | Kekasih      | 1000 |

- **Bicara** +5, **Hadiah** (loved +40 / liked +20 / netral +5 / benci −10), **♥ Pujian** +15 sekali per hari.
- **Ajak Jalan** (muncul di Rank 2+, sekali per villager per hari) → pilih satu dari empat kegiatan
  (bunga, masak, jelajah Ashen Fen, bantu kerja). Kegiatan yang **cocok** dengan `datePref` villager itu
  memberi **Bond +45**, meleset tetap **+15**. Preferensi tiap villager diacak saat dia lahir.
- **Jadi Partner** (perempuan, Rank 5) → status `partner` tersimpan di save, HP penuh saat itu juga,
  buff permanen **+5% ATK** dan **+3% CRIT** masuk lewat `state.getStats()`, plus **hadiah kecil tiap fajar**
  (barang loved-nya, atau roti/jam/tonik) yang jatuh ke tas.
- Panel **Hubungan** (`R`, atau tombol di panel desa) menampilkan semua villager: rank ♥ + XP menuju rank
  berikutnya, kerja, dan status ("bisa didekati" / "siap dipacari" / "♥ PARTNER"). Villager laki-laki
  tertulis "teman kerja".

Angka rank, preferensi, dan pilihan kencan ada di `src/data.js` (`BOND_RANKS`, `DATE_PREFS`, `DATE_CHOICES`,
`DATE_MIN_RANK`, `PARTNER_RANK`, `PARTNER_BONUS`); logikanya `scene.villagerDate()` dan
`scene.villagerAskPartner()`. Sekalian dibetulkan: hati ♥ dan nama villager sekarang **ikut bergerak**
(sebelumnya cuma benar saat spawn, karena villager berjalan lewat tween).

![jalan sore](shots/18-date.png)
![panel hubungan](shots/19-bond.png)
![partner](shots/20-partner.png)

## Teman Seperjalanan & Ekspedisi (M9)

Villager yang sudah direkrut dan sudah **Bond Rank 3** bisa diajak keluar desa. Buka dialognya, tekan
**IKUT JALAN** — dia keluar dari desa (ent-nya disembunyikan, job-nya berhenti) dan muncul di belakangmu
sebagai companion. Tekan **PULANG** di dialog yang sama untuk mengembalikannya.

- Mengikuti player dengan jarak ~42 px; kalau ketinggalan lebih dari 260 px dia langsung menyusul
  (biar tidak nyangkut di dinding dungeon).
- **Menyerang sendiri**: musuh terdekat dalam 86 px, tiap 850 ms. Musuh yang menempel (≤22 px) juga melukainya.
- **Tumbang** saat HP 0 (sprite memudar) → bangun sendiri setelah **15 detik** dengan 45% HP.
  Kalau kamu mati, dia otomatis pulang ke desa.
- **Bond naik +3 tiap musuh yang mati** selama dia ikut. Rank naik = stat naik (max HP & ATK) seketika.
- HUD kiri-atas menampilkan nama, rank ♥, dan bar HP companion; ikut masuk dungeon & ikut keluar.
- Stat: `HP = 34 + 18×rank + 6×level`, `ATK = 5 + 3.5×rank + 1.3×level`, `CRIT = 4 + 2×rank`.

**Ekspedisi harian** dibuat saat companion pertama ikut dan diganti tiap fajar (seed = hari + rank, jadi
selalu sama untuk hari yang sama): misal _bunuh 7× Slime → 85g + 47 XP_. Buruan Rank 2+ (Bog Wraith,
Cinder Boar) hanya muncul kalau Fen Outpost sudah terbuka. Selesai → gold + XP + Bond +15, dan di panel
Hubungan (`R`) status villager berubah jadi "sedang ikut".

Angka & fungsi murni ada di `src/party.js` (`COMPANION`, `companionStats`, `makeExpedition`,
`expeditionCounts`, `canInvite`), sedangkan AI-nya di `src/companion.js`; pengikatnya
`scene.joinCompanion()` / `scene.dismissCompanion()` / `scene._onCompanionKill()`.

![companion](shots/21-companion.png)
![ekspedisi](shots/22-expedition.png)
![companion di dungeon](shots/23-companion-dungeon.png)

## Overhaul Visual (M0–M2, M4a)

Visual sekarang punya fondasi yang siap diisi aset PNG tanpa mengubah gameplay:

- **Palet terpusat** — `src/gfx/palette.js` (forest/leaf/meadow/wood/stone/cream + warna
  semantik). 183 warna di `src/gfx.js` sudah mengambil dari palet ini, jadi ganti suasana
  cukup di satu tempat.
- **Manifest aset** — `src/gfx/manifest.js` mendaftar **116 file** (key, path, ukuran final).
  Key identik dengan tekstur prosedural, jadi save & kode lama tidak pernah rusak.
- **Loader ber-fallback** — `src/gfx/loader.js`: PNG di `assets/` dipakai kalau ada,
  kalau belum tetap digambar prosedural. Satu file rusak tidak mematikan game.
- **Validator** — `npm run assets:scan` memeriksa ukuran & alpha PNG, menolak file
  salah ukuran, lalu menulis `src/gfx/assets-available.js`. `npm run assets:check` untuk CI.
- **Pixel-perfect** — `antialias: false`, `roundPixels: true`, tanpa mengubah collider.
- **Depth sort kaki** — pohon/batu/bangunan diurutkan dari titik kaki, jadi karakter bisa
  lewat di belakang/depan objek; dungeon menyembunyikan dunia desa.
- **Suasana fase** — overlay warna per fase (fajar biru lembut, senja jingga, malam biru tua)
  tanpa mengorbankan keterbacaan.
- **Game feel** — `src/feel.js`: trauma shake, hit-stop 50/110 ms, squash & stretch,
  debu + percikan saat memukul/dash, bayangan kontak di kaki, dan kamera dengan deadzone.
- **Aksesibilitas** — menu pause punya toggle **Getar Layar / Efek Kilat / Gerak Minim**
  yang ikut tersimpan di save.

Detail rencana & status: `docs/overhaul.md`. Daftar 129 aset + prompt produksi:
`list-asset-rework.md`.

![game feel](shots/29-feel-burst.png)
![hari](shots/24-day-palette.png)
![malam](shots/25-night-palette.png)
![dungeon](shots/27-dungeon-palette.png)

## Kontrol

| Tombol         | Aksi                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `WASD` / panah | Gerak bebas                                                                                                                             |
| `SHIFT`        | Dash                                                                                                                                    |
| Klik kiri      | Serang / tebang / tambang / ambil loot / interaksi                                                                                      |
| `SPASI`        | Serang ke arah kursor                                                                                                                   |
| `E`            | Interaksi (villager, Peddler Mira, bangunan, Fen Outpost, prop dungeon, tangga/portal keluar) — kalau tidak ada target: buka inventaris |
| `B`            | Menu bangun                                                                                                                             |
| Timur          | Jalan ke timur lewat gerbang batu → Ashen Fen (Rank 2)                                                                                  |
| `C`            | Menu crafting (di dekat Workbench)                                                                                                      |
| `T`            | Offer Peace ke leader yang sudah yield (Slime Queen)                                                                                    |
| `R`            | Panel hubungan: rank ♥, status partner, kerja villager                                                                                  |
| `1`–`9`        | Pilih/pakai slot hotbar                                                                                                                 |
| `ESC`          | Tutup panel / batal                                                                                                                     |
| Klik kanan     | Batal penempatan bangunan                                                                                                               |

## Arsitektur

```
src/
  main.js            Phaser.Game config (960×540, pixelArt, Arcade)
  data.js            Konstanta & konten: ITEMS, RECIPES, BUILDINGS, ENEMIES, REGIONS, TUTORIAL, dialog (ID)
  gfx/palette.js     Palet warna resmi + warna semantik
  gfx/manifest.js    Daftar 116 aset PNG (key, path, ukuran final)
  gfx/loader.js      Preload PNG + fallback ke tekstur prosedural
  gfx/depth.js       Band depth (ground/world/entity/fx/UI)
  gfx.js             Semua tekstur digambar prosedural (canvas) — tanpa file aset
  sfx.js             SFX WebAudio (oscillator), unlock pada input pertama
  state.js           GameState: inv/hotbar/storage/equipment/gold/buffs/waktu/buildings/villagers + save
  tutorial.js        Mesin tutorial berbasis event/check
  entities.js        Player (gerak per-piksel), Enemy (AI, boss yield), Villager, Drop
  world.js           Gen tilemap 2 region (meadow/fen + ridge + gerbang), dekorasi, outpost, kabut, canPlace()
  trade.js           Logika dagang murni: stok harian, harga dinamis, jalur dagang, kontrak (tanpa Phaser)
  dungeon.js         Generator murni: chunk ASCII kamar, layout lantai, loot peti (tanpa Phaser)
  dungeon-runtime.js Build/teardown tilemap dungeon, isi kamar, interaksi prop, boss gate
  ui.js              HUD, hotbar, panel (inv/equip/storage/craft/build/dialog/village/artifact), boss bar
  scenes/TitleScene.js  Judul, Lanjutkan/Hapus save, Cara Main
  scenes/GameScene.js   Game loop: combat, gathering, farming, siege, tame, save
tools/smoke-test.mjs Uji otomatis headless (74 assertion: gerak, drag-equip, chop/mine, build, craft, farm, rekrut, dungeon, boss, artifact, region fen, outpost, dagang, save)
```

Catatan teknis penting:

- Posisi karakter adalah float (`x=1720.4999…`), tile map hanya latar + blokir air; tabrakan pakai sprite statis → **tidak ada snapping**.
- UI memakai `scrollFactor(0)`, jadi hit-test memakai koordinat layar; slot dihitung absolut lewat rantai container (`UI.slotAbs`).
- Region ditentukan dari koordinat pixel (`regionIdAtPixel`), bukan dari scene terpisah — jadi perpindahan biome mulus tanpa loading.
- Tileset sekarang 11 frame (grass, grass2, water, dirt, tilled, ash, marsh, ridge, ash2, marsh2) — indeks data = nomor frame.
- Harga & stok dagang dihitung dari `(hari, key)` lewat PRNG LCG — bukan `Math.random()`, jadi panel tidak berubah-ubah saat di-refresh.
