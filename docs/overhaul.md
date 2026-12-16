# Overhaul Visual Emberhollow — status pengerjaan

Dokumen ini memetakan **Blueprint Full Overhaul** ke pekerjaan nyata di repo.
Prinsipnya: **gameplay tidak boleh rusak** — semua perubahan bersifat tambahan
atau backward-compatible, key tekstur tidak pernah diganti namanya, dan save lama
tetap bisa dimuat.

| Milestone                          | Isi                                                                      | Status                                    |
| ---------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------- |
| **M0** Baseline & safeguards       | screenshot baseline, build + smoke hijau, audit texture key, save compat | ✅ selesai                                |
| **M1** Asset foundation            | palet, manifest, loader + fallback, validator, pixel-perfect             | 🟡 fondasi selesai — menunggu PNG batch A |
| **M2** World & character rendering | tile upgrade, depth sort, animasi                                        | 🟡 depth sort & fase warna selesai        |
| **M3** UI/UX redesign              | tema kayu/parchment, komponen, panel                                     | ⬜ belum                                  |
| **M4** Atmosphere & game feel      | lighting, weather, VFX boss                                              | 🟡 tint fase + game feel selesai          |
| **M5** Responsive & QA             | tablet/mobile, accessibility, profil performa                            | 🟡 toggle aksesibilitas selesai           |

---

## M0 — Baseline & safeguards (selesai)

- Smoke test menjadi **103 assertion** (dari 96) dan tetap **0 gagal**.
- Screenshot baseline baru: `shots/24-day-palette.png`, `25-night-palette.png`,
  `26-fen-palette.png`, `27-dungeon-palette.png`.
- Audit texture key: **116 file** (129 aset logis; 15 tile digabung jadi 2 strip)
  tercatat di `src/gfx/manifest.js`. Key tidak berubah, jadi save & seluruh kode
  lama tetap valid.
- Save compatibility diuji di smoke test (`save tersimpan & valid`, `status partner
ikut tersimpan`, `companion tersimpan di save`).

## M1 — Asset foundation (fondasi selesai)

### Yang sudah ada di repo

| Berkas                        | Isi                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/gfx/palette.js`          | palet resmi (forest/leaf/meadow/…), warna semantik (outline, damage, healing, rare), ramp terrain/nature/building/character. **183 literal warna di `gfx.js` sekarang mengambil dari sini** |
| `src/gfx/manifest.js`         | `ASSET_MANIFEST` 116 file: key, path, ukuran final, grup                                                                                                                                    |
| `src/gfx/loader.js`           | `preloadAssets(scene)` + `verifyTextureSizes()` + `assetSummary()`                                                                                                                          |
| `src/gfx/assets-available.js` | hasil scan (sekarang kosong → semua prosedural)                                                                                                                                             |
| `src/gfx/depth.js`            | band depth: ground 0 · world 4 · entity 4.0004 · fx 7 · bar 9 · UI 90+                                                                                                                      |
| `tools/scan-assets.mjs`       | validator + generator daftar aset                                                                                                                                                           |
| `assets/`                     | folder kosong siap diisi (`environments`, `characters`, `buildings`, `items`, `portraits`, `effects`, `sprites`, `ui`)                                                                      |

### Alur memasukkan aset baru

```bash
# 1. taruh PNG sesuai path & ukuran di manifest (mis. assets/characters/player.png, 24x32)
npm run assets:scan     # validasi ukuran/alpha, tulis src/gfx/assets-available.js
npm run dev             # PNG langsung dipakai; key lain tetap prosedural
npm run smoke           # regresi
```

`npm run assets:check` = validasi saja (exit 1 kalau ada ukuran salah / file yatim),
cocok untuk CI. Loader punya `loaderror` handler: satu file rusak tidak mematikan
game, hanya jatuh ke fallback prosedural.

### Pixel-perfect & renderer

- `pixelArt: true`, `antialias: false`, `roundPixels: true`, background dari palet
  (`#24392D`) — sprite tidak blur / geser setengah piksel saat kamera bergerak.
- Tidak ada perubahan ukuran logis sprite, collider, atau pivot → hitbox aman.

## M2 — Depth sorting (selesai untuk prop & karakter)

Sebelumnya pohon/batu/semak selalu di belakang karakter (depth 0). Sekarang:

- prop & bangunan memakai **titik kaki** (`y + tinggi/2`) → pemain bisa berjalan
  **di belakang** pohon yang lebih "bawah" dan **di depan** pohon yang lebih "atas".
- karakter memakai band yang sama + offset kecil (`4.0004`) supaya selalu menang
  tipis di baris yang sama.
- dungeon: dunia desa disembunyikan (`_setVillageVisible(false)`) dan prop dungeon
  ikut depth-sort, jadi lantai dungeon tidak lagi tertimpa pohon desa.
- konsekuensi performa: 1 panggilan `setDepth` per karakter/musuh per frame
  (angka kecil, tidak mengubah jumlah objek).

## M4 — Suasana per fase (mulai)

- `PHASES` sekarang punya `tint` + `tintA`; layar dapat overlay **MULTIPLY**:
  fajar biru lembut (0.10), siang netral (0), senja jingga (0.16), malam biru tua (0.42).
- Vignette gelap tetap dipakai untuk dungeon; keterbacaan gameplay tidak dikorbankan.

## M4a — Game feel & kamera (selesai)

Resep diambil dari skill `game-feel` + `camera-systems` (repo
`gamedev-skills/awesome-gamedev-agent-skills`), diterjemahkan ke modul kecil
`src/feel.js` yang **murni** (tanpa Phaser) sehingga bisa dites headless.

### Tabel efek (mengikuti tier skill)

| Tier     | trauma | hit-stop | partikel | flash |
| -------- | ------ | -------- | -------- | ----- |
| `small`  | 0.16   | –        | 3        | –     |
| `medium` | 0.40   | 50 ms    | 9        | 0.45  |
| `large`  | 0.85   | 110 ms   | 18       | 0.80  |

- **Trauma shake**: `trauma` ditambah per event lalu meluruh linear terhadap waktu
  nyata (`decayTrauma`, 1.6/s). Offset getar = dua sinus beda frekuensi
  (`shakeOffset`), dipakai sebagai `followOffset` + `setRotation` kamera, dan
  dipaksa **nol** di bawah trauma 0.002 supaya kamera tidak menyisakan rotasi.
- **Hit-stop**: `this.feel.hitStopUntil = time + ms`; `update()` berhenti lebih awal
  selama durasi itu (gameplay beku) sementara `_updateFeelCamera()` tetap jalan,
  jadi getar tidak ikut membeku. Krit hanya 45 ms → serangan biasa tetap responsif.
- **Squash & stretch**: `scene.squash(sprite, 1.12)` saat ayunan & dash.
- **Partikel**: `p_dust` (12×12) + `p_spark` (8×8, ADD) — dua emitter bersama,
  depth 7.5/7.6 (di atas karakter, di bawah label/UI).
- **Bayangan kontak**: elips tipis di kaki untuk player, villager, companion,
  peddler, dan musuh; depth = `entityDepth(feet) - 0.0006` supaya ikut urutan gambar.
- **Kamera**: `startFollow(lerp 0.16)` + `setDeadzone(140, 90)`.
- **Zoom punch sengaja tidak dipakai**: zoom kamera menskala pixel art (blur) dan
  menggeser pemetaan pointer; look-ahead juga dilepas setelah uji regresi
  menunjukkan `followOffset` konstan membuat kamera "merayap" saat player diam
  sehingga klik dunia bisa meleset. Helper `easeLookAhead()` tetap ada + dites
  untuk dipakai nanti bersama deadzone yang lebih lebar.

### Aksesibilitas (M5 awal)

Menu pause sekarang punya 3 toggle: **Getar Layar**, **Efek Kilat**, **Gerak Minim**.
Nilai disimpan di `state.flags.feel` (ikut save/load) lalu dipakai `effectFor()`
untuk menskala trauma, hit-stop, jumlah partikel, dan flash. Getar OFF = trauma 0.

### Regresi

- Smoke test: **112 assertion, 0 gagal** (9 assertion baru untuk feel/kamera/bayangan
  dan hit-stop; angka manifest naik ke 118 karena 2 tekstur partikel).
- Screenshot: `shots/28-feel-day.png`, `29-feel-burst.png`, `30-feel-night.png`.

## Perbaikan bug yang ikut

1. **`setTutorial()`** selalu memaksa banner tampil walau panel terbuka
   (`setVisible(true)` dobel). Sekarang `setVisible(!anyPanelOpen())`.
2. `_tryPlace()` di smoke helper kini memindahkan ghost ke tile target lebih dulu →
   tes penempatan bangunan tidak lagi flaky karena kamera masih lerp.
3. Prop yang tadinya depth 0 membuat dungeon tertimpa pohon desa — ikut diperbaiki
   oleh depth sort + `_setVillageVisible()`.

## Yang belum (urutan berikutnya)

1. **Batch aset A** (dari `list-asset-rework.md`): karakter, musuh, ikon item, tile,
   bangunan → tinggal kirim PNG, jalankan `npm run assets:scan`.
2. **M2 lanjutan**: variasi tile (5–8 rumput, transisi tepi), animasi karakter
   4 arah (idle/walk/attack), animasi lingkungan (pohon bergoyang, air, asap cerobong,
   kunang-kunang).
3. **M3**: UI theme kayu/parchment/bronze, komponen `Panel/Button/ProgressBar/ItemSlot`,
   HUD event-driven, inventory 6×5 + tab, dialog portrait 96×96, main menu + settings.
4. **M4**: lighting per region (lentera, api unggun, glow peti), weather, VFX combat,
   presentasi boss.
5. **M5**: responsive (tablet/mobile), UI scale, profil performa (getar/kilat/gerak
   minim sudah ada di menu pause).
