# Rework Aset Emberhollow — Daftar Aset & Prompt

> Dokumen kerja untuk **rework hampir semua visual** di Emberhollow.
> Semua tekstur sekarang digambar **prosedural** di `src/gfx.js` (canvas, tanpa file gambar).
> Target: ganti jadi file PNG asli (`assets/*.png`), tetap pixel-art, ukuran **persis** sama,
> supaya logika game tidak perlu diubah.

- Total aset logis: **129** (10 tile dunia · 5 tile dungeon · 14 prop alam · 9 bangunan · 11 karakter · 3 senjata-tangan · 7 musuh · 8 prop dungeon · 49 ikon item · 9 portrait · 4 FX)
- Total **file PNG**: **116** — 15 tile digabung jadi 2 strip (`tiles.png` 352×32 dan `tiles-dungeon.png` 192×32).
- Sumber kebenaran ukuran & path: **`src/gfx/manifest.js`**. Setelah PNG ditaruh di `assets/`, jalankan `npm run assets:scan`.
- Semua prompt ditulis **bahasa Inggris** (model gambar jauh lebih patuh), instruksi tetap bahasa Indonesia.
- Gambar dikirim balik → aku yang **cut, trim, downscale, rename, pasang, tes**.

---

## 0. Cara pakai dokumen ini

1. Pilih **satu kartu prompt** di bawah (mis. `B5-1`), copy prompt-nya.
2. Ganti bagian `{{DESKRIPSI}}` dengan deskripsi dari tabel di kartu itu.
3. Generate **1 gambar per kartu** (kecuali sheet: ikuti jumlah sel di kartu).
4. Simpan dengan nama yang tertulis di kartu, mis. `B5-1_player.png`, lalu kirim ke aku.
5. Aku potong per sel → `assets/<key>.png` → build ulang + smoke test + screenshot pembanding.

Boleh dikirim bertahap per batch; prioritas ada di bagian 6.

---

## 1. Aturan teknis (WAJIB — kalau dilanggar, hasilnya tidak bisa dipasang)

| Aturan | Detail |
|---|---|
| Skala gambar | Generate di **4× ukuran akhir** (kolom "4×" di tabel). Aku yang downscale nearest-neighbor → tajam. |
| Latar | **Flat magenta `#FF00FF`** penuh (bukan hijau — nanti nabrak rumput). Tanpa bayangan, tanpa gradasi latar. |
| Jangan resize manual | Kirim ukuran asli hasil generator. Jangan di-`save for web`, jangan dikompres jadi JPG. Format **PNG**. |
| Tanpa teks | Tidak boleh ada tulisan, angka, label, watermark, signature, border/frame. |
| Subjek utuh | Subjek tidak boleh kepotong tepi gambar; sisakan padding ≥32 px (di skala 4×). |
| Pivot | Objek berdiri: **kaki menyentuh dasar sel**, badan center horizontal. Objek rebah (batu, akar, chest): center. |
| Outline | 1 px (jadi 4 px di skala 4×) outline **coklat tua `#2a1f18`**, bukan hitam pekat. |
| Palet | Maks ±24 warna per gambar, warna earthy/desaturated. Cahaya dari **kiri-atas**. |
| Tanpa AA | Hard edge, tanpa anti-aliasing, tanpa blur, tanpa glow, tanpa dithering acak. |
| Sudut pandang | **Top-down 3/4** (kamera miring ±30°, lihat atap & depan sekaligus). Bukan isometric, bukan side-view. |

### 1a. Prefix prompt global (tempel di awal SETIAP prompt)

```
STYLE: cozy fantasy pixel art in 16-bit SNES style, top-down 3/4 view, crisp hard-edged pixels,
limited palette of about 24 desaturated earthy colors, soft ambient light from the upper left,
1px warm dark-brown outline (#2a1f18), no anti-aliasing, no gradients, no blur, no glow,
no dithering noise, no text, no watermark, no frame, flat solid magenta background (#FF00FF)
with no shadows.
```

### 1b. Negative prompt (tempel di kolom negative)

```
blurry, smooth vector art, 3d render, photorealistic, isometric, side view, front orthographic,
text, letters, numbers, watermark, signature, ui frame, border, drop shadow, glow, bloom,
gradient background, transparent checkerboard, multiple subjects overlapping, cropped, blurry edges
```

### 1c. Tabel ukuran akhir (1×) — patokan potong

| Kelompok | Ukuran 1× | Ukuran generate (4×) |
|---|---|---|
| Tile dunia/dungeon | 32×32 | 128×128 |
| Karakter (player, villager, peddler, ratu slime) | 24×32 / 26×34 / 30×30 | 96×128 / 104×136 / 120×120 |
| Musuh | 26×20 … 72×58 | ×4 |
| Ikon item | 16×16 | 64×64 |
| Portrait | 48×48 | 192×192 |
| Bangunan | 32×32 … 96×88 | ×4 |
| Prop alam | 20×14 … 40×56 | ×4 |
| FX | 64×64 / 256×256 / 960×540 | sesuai kartu |

---

## 2. Format kirim balik

- Nama file: `B<n>-<nomor>_<slug>.png` → contoh `B5-1_player.png`, `B8-3_food.png`.
- Kalau satu gambar berisi beberapa objek (sheet), susun **satu baris kiri→kanan** sesuai urutan di tabel kartu, jarak antar objek seragam, semua objek ukuran visual mirip, dan **tidak saling menempel**.
- Sertakan catatan singkat kalau ada objek yang meleset urutannya — aku bisa menyesuaikan manual.
- Kalau satu objek gagal 3×, lanjut objek berikutnya; nanti aku bikin versi fallback dari yang sudah ada.

---

## 3. Batch & kartu prompt

### B1 — Tileset dunia (10 tile, 32×32) · prioritas P0

Semua tile harus **seamless** (bisa disambung kiri-kanan/atas-bawah tanpa garis). Ini yang paling sulit untuk AI, jadi ekspektasinya: aku akan tambal jahitan secara manual. Minta tekstur **rata & low-contrast** (jangan ada batu besar/objek menonjol di satu tile).

| # | GID | key | Nama | Catatan gameplay |
|---|---|---|---|---|
| 1 | 1 | `tile_grass` | Rumput | alas utama desa/hutan |
| 2 | 2 | `tile_grass2` | Rumput variasi | variasi acak biar tidak kotak; 1–2 kuntum bunga |
| 3 | 3 | `tile_water` | Air | **collision** — sungai/danau |
| 4 | 4 | `tile_dirt` | Tanah/plaza | jalan, plaza desa |
| 5 | 5 | `tile_tilled` | Tanah garapan | plot farming (ada alur cangkul) |
| 6 | 6 | `tile_ash` | Tanah abu (Ashen Fen) | region 2, abu hangat + kerak |
| 7 | 7 | `tile_marsh` | Rawa | **slow 45%** — air keruh + rumput rawa |
| 8 | 8 | `tile_ridge` | Punggung batu | **collision** — pemisah region (batu padat) |
| 9 | 9 | `tile_ash2` | Abu variasi | variasi `tile_ash` |
| 10 | 10 | `tile_marsh2` | Rawa variasi | variasi `tile_marsh` |

**Prompt (satu gambar, 10 kotak dalam satu baris, tiap kotak 128×128, ada jarak 16 px antar kotak, urutan persis di atas):**

```
A horizontal row of 10 seamless top-down terrain tiles for a 2D RPG, each tile 128x128 pixels,
separated by 16px of flat magenta gaps, in this exact left-to-right order:
(1) lush green grass with tiny darker grass tufts,
(2) the same grass with two small white wildflowers,
(3) deep blue river water with soft small ripples,
(4) packed brown dirt path with small pebbles,
(5) tilled farming soil with neat parallel furrows,
(6) warm grey volcanic ash ground with cracked crust,
(7) murky swamp marsh, dark teal water with reeds and bubbles,
(8) solid grey rock ridge, cracked stone wall top,
(9) ash ground variation with a few white ash flecks,
(10) marsh variation with darker water and lily pads.
Tiles must tile seamlessly and stay low-contrast so props can sit on top. No objects taller than the tile.
```

`negative`: prefix negative + `seam lines, visible tile borders, grass blades crossing edges, flowers in every tile, bright saturated colors, single focal rock`

### B2 — Tileset dungeon Rootmaw Burrow (5 tile, 32×32) · P0

| # | GID | key | Nama |
|---|---|---|---|
| 1 | 1 | `tile_d_floor` | Lantai batu (harus lebih terang dari dinding biar kamar kebaca) |
| 2 | 2 | `tile_d_wall` | Dinding batu (collision) |
| 3 | 3 | `tile_d_moss` | Lantai berlumut |
| 4 | 4 | `tile_d_crack` | Lantai retak |
| 5 | 5 | `tile_d_pit` | Jurang gelap (collision) |

```
A horizontal row of 5 seamless top-down dungeon stone tiles, each 128x128 pixels, 16px magenta gaps,
left to right: (1) clean light grey stone floor slabs, (2) dark rough stone wall, (3) stone floor with
green moss patches in the cracks, (4) stone floor with a large crack and rubble, (5) bottomless dark pit
with broken stone edge. Underground palette: cool grey-brown, damp, low light, subtle.
```

`negative`: prefix negative + `torch, lava, crystals, mushrooms, bright blue, tile borders`

### B3 — Prop alam (14 objek) · P0

| # | key | Ukuran 1× | Deskripsi |
|---|---|---|---|
| 1 | `tree` | 36×48 | pohon rindang desa (bisa ditebang) |
| 2 | `tree_hit` | 36×48 | pohon sama, **versi kena tebasan** (daun rontok, 2 bekas tebasan) |
| 3 | `tree_dead` | 40×56 | pohon mati/kerdil di Ashen Fen (bisa ditebang) |
| 4 | `tree_dead_hit` | 40×56 | versi kena tebasan dari `tree_dead` |
| 5 | `rock` | 30×24 | batu tambang (bisa ditambang) |
| 6 | `rock_ash` | 32×28 | batu tambang berlapis abu (Fen) |
| 7 | `stump` | 20×14 | tunggul sisa tebangan |
| 8 | `bush` | 26×22 | semak berry (bisa dipetik) |
| 9 | `bush_empty` | 26×22 | semak berry habis dipetik |
| 10 | `reed` | 28×36 | fen reed (Fen, bisa dipetik) |
| 11 | `reed_empty` | 28×36 | fen reed habis dipetik |
| 12 | `crop_0` | 32×32 | tanaman muda (sprout) |
| 13 | `crop_1` | 32×32 | tanaman setengah tumbuh |
| 14 | `crop_2` | 32×32 | tanaman siap panen (gandum) |

**Prompt (satu gambar per objek — pakai tabel di atas untuk `{{DESKRIPSI}}`, nama file `B3-<n>_<key>.png`):**

```
A single {{DESKRIPSI}}, game asset sprite, isolated object, {{UKURAN4x}} pixel canvas,
object centered horizontally with its base touching the bottom edge, flat magenta background.
```

Contoh terisi: `a lush green leafy deciduous tree with a thick brown trunk` / `384x512 pixel canvas`… → `B3-1_tree.png`.

`negative`: prefix negative + `shadow under object, ground tile, grass patch around base, multiple trees`

### B4 — Bangunan (9 objek) · P0

Bangunan dilihat dari **depan-atas** (atap terlihat, dinding depan terlihat), gaya sama untuk semua: kayu + batu + atap genting, hangat.

| # | key | 1× | Deskripsi |
|---|---|---|---|
| 1 | `b_workbench` | 48×40 | meja kerja kayu dengan perkakas, palu, papan |
| 2 | `b_hut` | 64×60 | rumah penduduk kecil: dinding kayu, atap jerami, pintu, jendela, cerobong |
| 3 | `b_storehouse` | 64×52 | gudang: dinding papan, atap miring, pintu lebar, peti di depan |
| 4 | `b_hearth` | 96×88 | balai desa besar (Hearth Hall): batu + kayu, pintu dobel, bendera kecil, cerobong asap |
| 5 | `b_plot` | 32×32 | petak tanah garapan kosong dengan pematang |
| 6 | `b_burrow` | 72×56 | mulut gua Rootmaw Burrow: batu besar, akar, gerbang kayu tua, tengkorak kecil |
| 7 | `b_outpost` | 64×56 | pos jaga Fen: tenda/kemah kulit + api unggun + tiang bendera |
| 8 | `b_waystone` | 32×44 | batu penanda (waystone) berukir, berlumut, ada celah bercahaya |
| 9 | `b_cart` | 48×34 | gerobak pedagang: roda kayu, muatan karung & peti |

```
A single {{DESKRIPSI}}, cozy fantasy village building sprite, front-facing top-down 3/4 view,
{{UKURAN4x}} pixel canvas, base of the building touching the bottom edge, centered horizontally,
flat magenta background, no ground shadow.
```

`negative`: prefix negative + `ground tile, path, fence, people, animals, smoke cloud, night lighting`

### B5 — Karakter (11 sprite) · P0

Semua karakter **24×32** (peddler 26×34, ratu 30×30). Proporsi chibi ±2 kepala, mata 2×2 px, tanpa senjata di tangan (senjata digambar terpisah di B6). Urutan warna: kulit / rambut / pakaian.

| # | key | 1× | Deskripsi (ganti `{{DESKRIPSI}}`) |
|---|---|---|---|
| 1 | `player` | 24×32 | young adventurer, short brown hair, blue tunic, dark purple trousers, brown boots, small satchel |
| 2 | `vill_0` | 24×32 | male villager, tan skin, dark brown hair, **red** shirt, grey trousers, black boots |
| 3 | `vill_1` | 24×32 | female villager, light skin, chestnut hair in a bun, **red** dress with apron, brown shoes |
| 4 | `vill_2` | 24×32 | male villager, medium skin, black hair, **blue** shirt, brown trousers |
| 5 | `vill_3` | 24×32 | female villager, pale skin, blond hair with braid, **blue** dress |
| 6 | `vill_4` | 24×32 | male villager, warm skin, grey hair, **green** shirt, green cap |
| 7 | `vill_5` | 24×32 | female villager, tan skin, red hair, **green** dress |
| 8 | `vill_6` | 24×32 | male villager, light skin, sandy hair, **yellow** shirt |
| 9 | `vill_7` | 24×32 | female villager, olive skin, white hair, **purple** dress |
| 10 | `npc_peddler` | 26×34 | travelling merchant, bald head, big moustache, brown leather vest, baldric, purple sash, 26x34 base |
| 11 | `vill_queen` | 30×30 | friendly slime queen: gelatinous teal slime with a golden crown, tiny arms, sleepy eyes (tamed, not scary) |

```
A single {{DESKRIPSI}}, full body chibi game character sprite facing the camera, idle standing pose,
{{UKURAN4x}} pixel canvas, feet touching the bottom edge, vertically centered, flat magenta background.
```

`negative`: prefix negative + `weapon, sword, shield, cape, ground shadow, side view, walking pose, multiple characters, detailed face`

### B6 — Senjata di tangan (3 objek, 20×20) · P1

| # | key | Deskripsi |
|---|---|---|
| 1 | `hand_sword` | short iron sword pointing right, steel blade, leather grip |
| 2 | `hand_sword_copper` | copper sword pointing right, reddish-orange blade, bronze guard |
| 3 | `hand_spear` | copper spear pointing right, long shaft, leaf-shaped head |

```
A single {{DESKRIPSI}}, small weapon sprite for a character's hand, horizontal orientation,
{{UKURAN4x}} pixel canvas, centered, flat magenta background.
```

### B7 — Musuh (7 sprite) · P0

| # | key | 1× | Deskripsi |
|---|---|---|---|
| 1 | `e_slime` | 26×20 | small green slime, glossy, two dark eyes, slightly wobbling shape |
| 2 | `e_boar` | 34×24 | wild boar seen from the front-top, brown fur, white tusks, angry eyes |
| 3 | `e_cinder` | 36×26 | cinder boar: boar with charred black hide and glowing orange cracks on its back |
| 4 | `e_wraith` | 28×32 | bog wraith: floating tattered teal ghost, hollow glowing eyes, dripping swamp water, no feet |
| 5 | `e_warden` | 42×48 | fen warden elite: tall gaunt guardian made of moss, root armour and antlers, glowing amber chest rune |
| 6 | `e_queen` | 44×36 | slime queen boss: huge green slime with a jagged crystal crown and an angry mouth |
| 7 | `e_tuskarn` | 72×58 | Tuskarn the Thornhide, dungeon boss: massive armoured boar with bark plates, broken wooden spear in its hide, mossy tusks |

```
A single {{DESKRIPSI}}, 2D game enemy sprite facing the camera, readable silhouette,
{{UKURAN4x}} pixel canvas, base touching the bottom edge, centered, flat magenta background.
```

`negative`: prefix negative + `realistic animal photo, gore, blood, ground shadow, background scenery, weapon held by hero`

### B8 — Ikon item (49 ikon, 16×16) · P0

Dikirim **7 gambar, tiap gambar 7 ikon dalam satu baris** (urutan kiri→kanan persis seperti tabel). Ikon harus kebaca di ukuran 16×16 → bentuk sederhana, 3–5 warna.

| Kartu | Urutan ikon (kiri → kanan) |
|---|---|
| `B8-1_material` | wood log · stone chunk · plant fiber · copper ore · copper ingot · plank · stone brick |
| `B8-2_material` | leather · boar hide · rope · slime gel · raw meat · feather · cloth |
| `B8-3_food` | wild berry · wheat · wheat seed · bread · berry jam · grilled meat · healing potion |
| `B8-4_gear` | wooden sword · copper sword · copper spear · basic axe · copper axe · basic pickaxe · copper pickaxe |
| `B8-5_wear` | cloth tunic · leather vest · clover charm · mossheart charm · sprout compass · boar tusk horn · tuskarn's tusk |
| `B8-6_fen` | ashwood log · ash iron ore · fen reed · wisp essence · cinder shard · warden sigil · fen tonic |
| `B8-7_misc` | ashsteel blade · fenweave cloak · peace offering basket · gold coin · red heart · empty heart outline · contract scroll |

```
A horizontal row of 7 inventory item icons for a fantasy RPG, each icon 64x64 pixels, spaced evenly,
order left to right: {{DAFTAR}}.
Each icon is a single readable object, 3 to 5 flat colors, subtle dark outline, seen from the front or
slightly above, centered in its own cell, flat magenta background with generous space between icons.
No frames, no text, no numbers.
```

Isi `{{DAFTAR}}` dari tabel kartu (contoh untuk `B8-4`):
`a wooden sword, a copper sword, a copper spear, a basic iron axe, a copper axe, a basic pickaxe, a copper pickaxe`.

`negative`: prefix negative + `grid lines, cell borders, item frame, glow, sparkles, stacked items, labels`

### B9 — Portrait dialog (9 potret, 48×48) · P1

Dipakai di panel dialog villager (kiri atas). Gaya: **bust shot** (kepala + bahu), latar kotak berwarna gelap solid (bukan magenta — tapi tetap 1 warna rata, aku akan crop).

| # | key | Deskripsi |
|---|---|---|
| 1 | `portrait_0` | male villager, tan skin, dark brown hair, red shirt |
| 2 | `portrait_1` | female villager, light skin, chestnut bun, red dress |
| 3 | `portrait_2` | male villager, black hair, blue shirt |
| 4 | `portrait_3` | female villager, blond braid, blue dress |
| 5 | `portrait_4` | male villager, grey hair and short beard, green shirt |
| 6 | `portrait_5` | female villager, red hair, green dress |
| 7 | `portrait_6` | male villager, sandy hair, yellow shirt |
| 8 | `portrait_7` | female villager, white hair, purple dress |
| 9 | `portrait_queen` | friendly slime queen bust, teal slime, golden crown, warm smile |

```
A single {{DESKRIPSI}}, bust portrait (head and shoulders) for a dialogue box, friendly expression,
facing slightly to the side, {{UKURAN4x}} pixel canvas, centered, flat solid dark navy background
(#2a2440), no border.
```

`negative`: prefix negative + `magenta background, full body, hands, frame, text, props`

### B10 — Prop dungeon (8 objek) · P1

| # | key | 1× | Deskripsi |
|---|---|---|---|
| 1 | `d_chest` | 30×26 | closed wooden dungeon chest with iron bands |
| 2 | `d_chest_open` | 30×26 | the same chest opened, lid up, empty, faint golden inner light |
| 3 | `d_shrine` | 34×40 | small stone shrine with a glowing green orb on top |
| 4 | `d_stairs` | 44×36 | stone stairs descending into darkness (hole in the floor) |
| 5 | `d_pedestal` | 28×40 | stone pedestal with a floating relic above it |
| 6 | `d_cage` | 38×38 | rusty iron cage (empty, prisoner released) |
| 7 | `d_root` | 34×18 | thick twisted root emerging from the ground (hazard, very flat) |
| 8 | `d_hen` | 22×20 | small white chicken pecking the ground |

```
A single {{DESKRIPSI}}, dungeon prop sprite for a 2D RPG, {{UKURAN4x}} pixel canvas,
base touching the bottom edge, centered, flat magenta background, no ground shadow.
```

### B11 — FX & layar judul (4) · P2

| # | key | 1× | Catatan |
|---|---|---|---|
| 1 | `swing` | 64×64 | busur tebasan putih kebiruan, transparan di tengah, kompatibel dengan rotasi |
| 2 | `mist` | 256×256 | kabut lembut yang bisa di-tile di Ashen Fen (alpha rendah, tanpa garis tepi) |
| 3 | `dark` | 512×512 | vignette gelap radial — **boleh tetap prosedural** (tidak perlu digenerate) |
| 4 | `title_bg` | 960×540 | ilustrasi layar judul: desa Emberhollow saat senja, Hearth Hall, gerobak pedagang, siluet hutan |

Prompt `swing`:
```
A single crescent slash arc effect, pale cyan-white with soft fading tip, thick in the middle and
tapered at both ends, transparent center, 256x256 pixel canvas, flat magenta background.
```
Prompt `mist`:
```
A soft seamless fog texture, 1024x1024, wispy low-contrast white-grey clouds, no visible edges,
tileable, flat magenta background outside the fog blob.
```
Prompt `title_bg`:
```
A wide key art illustration of a cozy fantasy village at dusk, wooden hearth hall with a smoking
chimney in the center, small huts, a merchant cart, lanterns, dense forest silhouette behind,
warm orange sky with two moons, 16-bit pixel art, 1536x864 pixels, no text, no logo.
```

### B12 — UI (opsional, P2)

UI sekarang digambar pakai kode (rounded rect). Kalau mau rework, kirim 4 tekstil 9-slice ini dan aku ubah `src/ui.js` supaya pakai gambar:

| # | key | 1× | Deskripsi |
|---|---|---|---|
| 1 | `ui_panel` | 48×48 | panel bingkai kayu-batu gelap, sudut miring, isi gelap semi-transparan (9-slice, sudut 12 px) |
| 2 | `ui_slot` | 40×40 | kotak slot inventaris, bingkai besi gelap, isi gelap |
| 3 | `ui_slot_sel` | 40×40 | sama tapi bingkai emas menyala (slot terpilih) |
| 4 | `ui_btn` | 96×28 | tombol: bingkai besi, isi biru tua, highlight atas |

```
A single UI game interface element, {{DESKRIPSI}}, 16-bit pixel art, flat colors, no text,
{{UKURAN4x}} pixel canvas, centered, flat magenta background, designed to be stretched as a 9-slice
border (uniform 12px corners, plain center).
```

---

## 4. Yang TIDAK perlu di-rework

| Aset | Alasan |
|---|---|
| `dark` (vignette dungeon) | gradasi radial — lebih bagus & murah dibuat prosedural |
| Semua panel/tombol UI | masih digambar kode; opsional lewat B12 |
| Peta tilemap (layout) | data desain, bukan aset |
| `i_heart`/`i_heart_empty` | kecil & sudah jelas (tetap boleh ikut B8-7 kalau mau) |

---

## 5. Nama file & pemetaan ke kode

Setelah dipotong, file disimpan sebagai `assets/<key>.png` (key persis seperti di tabel, mis. `assets/tree.png`, `assets/i_wood.png`, `assets/vill_3.png`).

Rencana teknis di sisiku (tidak perlu kamu kerjakan):
1. `src/gfx.js` diubah jadi **loader opsional**: kalau `assets/<key>.png` ada → pakai gambar itu, kalau tidak → tetap gambar prosedural (jadi game tidak pernah rusak walau aset baru sebagian).
2. Tile: tileset dirakit ulang jadi satu strip `tiles.png` (11 sel × 32 px) supaya index GID tetap sama.
3. Pivot & ukuran diverifikasi otomatis (assert ukuran px per key) + smoke test 96 assertion tetap hijau.
4. Screenshot pembanding `shots/` diperbarui.

---

## 6. Urutan pengerjaan yang disarankan

| Prioritas | Batch | Kenapa |
|---|---|---|
| **P0** | B1 tile dunia, B2 tile dungeon, B5 karakter, B7 musuh, B8 ikon item | paling terlihat sepanjang permainan |
| **P0** | B4 bangunan, B3 prop alam | menentukan siluet desa |
| **P1** | B9 portrait, B10 prop dungeon, B6 senjata tangan | detail panel & dungeon |
| **P2** | B11 FX & title, B12 UI | polish akhir |

Kalau mau satu gelombang dulu: **B5 + B7 + B8** (karakter, musuh, ikon) sudah langsung mengubah 80% kesan visual.

---

## 7. Checklist sebelum kirim

- [ ] PNG, latar magenta `#FF00FF` rata, tanpa bayangan
- [ ] Subjek utuh, tidak kepotong, padding cukup
- [ ] Ukuran = 4× dari tabel (atau bilang kalau beda — aku scaling manual)
- [ ] Urutan objek dalam sheet sesuai tabel kartu
- [ ] Tanpa teks/label/watermark
- [ ] Nama file `B<n>-<n>_<slug>.png`
