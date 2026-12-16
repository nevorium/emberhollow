// ============================================================
// world.js — generate tilemap (gerak bebas per-piksel, tile hanya
// alas & penghalang), pohon/batu/bush, plaza desa, penempatan
// bangunan, dan state farm plot.
// ============================================================
import Phaser from 'phaser';
import { TILE, MAP_W, MAP_H, GID, BUILDINGS, VILLAGE_CX, VILLAGE_CY, RIDGE_X0, RIDGE_X1, FEN_X0 } from './data.js';
import { worldDepth } from './gfx/depth.js';

// depth prop/bangunan dari titik kaki (biar karakter bisa lewat di belakang/depan)
const sortDepth = (spr) => spr.setDepth(worldDepth(spr.y + (spr.displayHeight || spr.height || 0) / 2));

export function buildWorld(scene, state) {
  const W = MAP_W * TILE,
    H = MAP_H * TILE;
  scene.worldW = W;
  scene.worldH = H;

  // ---------- grid dasar: meadow di barat, ridge, Ashen Fen di timur ----------
  const grid = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      const border = x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2;
      if (border) row.push(GID.WATER);
      else if (x >= RIDGE_X0 && x <= RIDGE_X1) row.push(GID.RIDGE);
      else if (x >= FEN_X0) row.push(Math.random() < 0.5 ? GID.ASH : GID.ASH2);
      else row.push(Math.random() < 0.5 ? GID.GRASS : GID.GRASS2);
    }
    grid.push(row);
  }
  const cx = VILLAGE_CX,
    cy = VILLAGE_CY;

  // kolam air meadow
  for (let i = 0; i < 7; i++) {
    const px = 6 + Math.floor(Math.random() * (RIDGE_X0 - 12));
    const py = 6 + Math.floor(Math.random() * (MAP_H - 12));
    const r = 2 + Math.floor(Math.random() * 3);
    for (let y = py - r; y <= py + r; y++)
      for (let x = px - r; x <= px + r; x++) {
        if (x > 1 && y > 1 && x < RIDGE_X0 - 1 && y < MAP_H - 2 && (x - px) ** 2 + (y - py) ** 2 <= r * r + 1)
          grid[y][x] = GID.WATER;
      }
  }
  // rawa fen (bisa dilewati — bikin lambat)
  for (let i = 0; i < 16; i++) {
    const px = FEN_X0 + 4 + Math.floor(Math.random() * (MAP_W - FEN_X0 - 10));
    const py = 5 + Math.floor(Math.random() * (MAP_H - 12));
    const r = 2 + Math.floor(Math.random() * 3);
    for (let y = py - r; y <= py + r; y++)
      for (let x = px - r; x <= px + r; x++) {
        if (x > FEN_X0 && y > 1 && x < MAP_W - 2 && y < MAP_H - 2 && (x - px) ** 2 + (y - py) ** 2 <= r * r + 1)
          grid[y][x] = Math.random() < 0.5 ? GID.MARSH : GID.MARSH2;
      }
  }
  // beberapa kubangan air di fen
  for (let i = 0; i < 4; i++) {
    const px = FEN_X0 + 8 + Math.floor(Math.random() * (MAP_W - FEN_X0 - 16));
    const py = 8 + Math.floor(Math.random() * (MAP_H - 18));
    const r = 2 + Math.floor(Math.random() * 2);
    for (let y = py - r; y <= py + r; y++)
      for (let x = px - r; x <= px + r; x++) {
        if (x > FEN_X0 && y > 1 && x < MAP_W - 2 && y < MAP_H - 2 && (x - px) ** 2 + (y - py) ** 2 <= r * r)
          grid[y][x] = GID.WATER;
      }
  }

  // plaza desa (dirt)
  for (let y = cy - 6; y <= cy + 6; y++)
    for (let x = cx - 8; x <= cx + 8; x++) {
      if ((x - cx) ** 2 / 64 + (y - cy) ** 2 / 36 <= 1) grid[y][x] = GID.DIRT;
    }
  // jalan utama (barat–timur menembus gerbang, utara–selatan di desa)
  for (let x = 2; x < MAP_W - 2; x++) {
    grid[cy][x] = GID.DIRT;
    if (grid[cy + 1]) grid[cy + 1][x] = GID.DIRT;
  }
  for (let y = 2; y < MAP_H - 2; y++) {
    grid[y][cx] = GID.DIRT;
    if (grid[y][cx + 1]) grid[y][cx + 1] = GID.DIRT;
  }
  // di Ashen Fen jalan menyempit jadi 1 tile (jejak lama), bukan jalan lebar
  for (let x = FEN_X0; x < MAP_W - 2; x++) if (grid[cy + 1]) grid[cy + 1][x] = Math.random() < 0.5 ? GID.ASH : GID.ASH2;
  // gerbang punggungan: 3 baris terbuka tepat di jalan utama
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = RIDGE_X0; x <= RIDGE_X1; x++) if (grid[y] && grid[y][x] !== undefined) grid[y][x] = GID.DIRT;

  const map = scene.make.tilemap({ data: grid, tileWidth: TILE, tileHeight: TILE });
  map.addTilesetImage('tiles');
  const ground = map.createLayer(0, 'tiles', 0, 0);
  ground.setDepth(0);
  ground.setCollision([GID.WATER, GID.RIDGE], true, true);
  scene.groundLayer = ground;
  scene.mapW = W;
  scene.mapH = H;

  // ---------- obstacle groups ----------
  scene.trees = scene.physics.add.staticGroup();
  scene.rocks = scene.physics.add.staticGroup();
  scene.bushes = scene.physics.add.staticGroup();
  scene.solids = scene.physics.add.staticGroup(); // bangunan kokoh

  const destroyed = new Set(state.destroyed);
  let oid = 0;
  const inPlaza = (x, y) => Math.hypot(x - cx, y - cy) < 7.5;
  const onPath = (x, y) =>
    x < RIDGE_X0 && (Math.abs(y - cy) <= 2 || Math.abs(x - cx) <= 2 || Math.abs(x - RIDGE_X0) <= 2);
  const inCity = (x, y) => x < RIDGE_X0;

  const burrowX = cx + 1,
    burrowY = cy - 9;
  const nearBurrow = (x, y) => Math.abs(x - burrowX) < 4 && Math.abs(y - burrowY) < 4;
  const tryPlace = (tx, ty, fn) => {
    if (tx < 3 || ty < 3 || tx >= MAP_W - 3 || ty >= MAP_H - 3) return;
    if (grid[ty][tx] === GID.WATER || grid[ty][tx] === GID.RIDGE || grid[ty][tx] === GID.DIRT) return;
    if (inCity(tx, ty) && (inPlaza(tx, ty) || onPath(tx, ty) || nearBurrow(tx, ty))) return;
    fn(tx, ty);
  };

  // ---------- Greenmeadow: pohon / batu / semak ----------
  for (let i = 0; i < 420; i++) {
    const tx = 3 + Math.floor(Math.random() * (RIDGE_X0 - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `t${oid++}`;
      if (destroyed.has(id)) return;
      const t = scene.trees.create(tx * TILE + 16, ty * TILE + 20, 'tree');
      sortDepth(t);
      t.setData({ id, kind: 'tree', hp: 3, maxHp: 3 });
      t.body.setSize(18, 14);
      t.body.setOffset(9, 32);
      t.refreshBody();
    });
  }
  for (let i = 0; i < 120; i++) {
    const tx = 3 + Math.floor(Math.random() * (RIDGE_X0 - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `r${oid++}`;
      if (destroyed.has(id)) return;
      const r = scene.rocks.create(tx * TILE + 15, ty * TILE + 12, 'rock');
      sortDepth(r);
      r.setData({ id, kind: 'rock', hp: 4, maxHp: 4 });
      r.body.setSize(24, 16);
      r.body.setOffset(3, 6);
      r.refreshBody();
    });
  }
  for (let i = 0; i < 110; i++) {
    const tx = 3 + Math.floor(Math.random() * (RIDGE_X0 - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `b${oid++}`;
      if (destroyed.has(id)) return;
      const b = scene.bushes.create(tx * TILE + 13, ty * TILE + 11, 'bush');
      sortDepth(b);
      b.setData({ id, kind: 'bush', hp: 2, maxHp: 2, regrowAt: 0 });
    });
  }

  // ---------- Ashen Fen: pohon mati / besi abu / gulma rawa ----------
  const fenX = () => FEN_X0 + 3 + Math.floor(Math.random() * (MAP_W - FEN_X0 - 8));
  for (let i = 0; i < 90; i++) {
    const tx = fenX(),
      ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `d${oid++}`;
      if (destroyed.has(id)) return;
      const t = scene.trees.create(tx * TILE + 16, ty * TILE + 22, 'tree_dead');
      sortDepth(t);
      t.setData({ id, kind: 'tree', fen: true, hp: 2, maxHp: 2 });
      t.body.setSize(16, 12);
      t.body.setOffset(12, 40);
      t.refreshBody();
    });
  }
  for (let i = 0; i < 70; i++) {
    const tx = fenX(),
      ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `a${oid++}`;
      if (destroyed.has(id)) return;
      const r = scene.rocks.create(tx * TILE + 15, ty * TILE + 13, 'rock_ash');
      sortDepth(r);
      r.setData({ id, kind: 'rock', fen: true, hp: 3, maxHp: 3 });
      r.body.setSize(24, 16);
      r.body.setOffset(3, 7);
      r.refreshBody();
    });
  }
  for (let i = 0; i < 110; i++) {
    const tx = fenX(),
      ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `f${oid++}`;
      if (destroyed.has(id)) return;
      const b = scene.bushes.create(tx * TILE + 14, ty * TILE + 14, 'reed');
      sortDepth(b);
      b.setData({ id, kind: 'reed', fen: true, hp: 2, maxHp: 2, regrowAt: 0 });
      b.body.setSize(20, 12);
      b.body.setOffset(4, 20);
      b.refreshBody();
    });
  }

  // ---------- kabut Ashen Fen (dekor bergerak) ----------
  scene.fenMist = [];
  for (let i = 0; i < 22; i++) {
    const mx = (FEN_X0 + Math.random() * (MAP_W - FEN_X0 - 2)) * TILE;
    const my = (2 + Math.random() * (MAP_H - 4)) * TILE;
    const m = scene.add
      .image(mx, my, 'mist')
      .setDepth(6)
      .setAlpha(0.22)
      .setScale(0.9 + Math.random() * 0.9);
    m.setBlendMode(Phaser.BlendModes.SCREEN);
    m.setData({ spd: 6 + Math.random() * 10 });
    scene.fenMist.push(m);
  }
  scene.fenTint = scene.add
    .rectangle(FEN_X0 * TILE, 0, (MAP_W - FEN_X0) * TILE, H, 0x3a4a44, 0.12)
    .setOrigin(0)
    .setDepth(4)
    .setBlendMode(Phaser.BlendModes.MULTIPLY);

  // ---------- Hearth Hall di plaza ----------
  scene.hearth = { type: 'hearth_hall', tx: cx - 1, ty: cy - 2 };
  const hh = scene.solids.create(cx * TILE + TILE * 1.5, (cy - 0.5) * TILE, 'b_hearth');
  hh.setData({ kind: 'building', btype: 'hearth_hall' });
  hh.body.setSize(TILE * 2.6, TILE * 2.2);
  hh.body.setOffset(TILE * 0.2, TILE * 0.9);
  hh.refreshBody();
  sortDepth(hh);
  scene.hearthSprite = hh;
  scene.hearth.x = hh.x;
  scene.hearth.y = hh.y;

  // ---------- pintu masuk dungeon: Rootmaw Burrow ----------
  const bx = burrowX * TILE + TILE * 0.5;
  const by = burrowY * TILE + TILE * 0.5;
  const burrow = scene.solids.create(bx, by, 'b_burrow');
  burrow.setData({ kind: 'building', btype: 'burrow' });
  burrow.body.setSize(TILE * 2.0, TILE * 0.9);
  burrow.body.setOffset((burrow.width - TILE * 2.0) / 2, burrow.height - TILE * 1.1);
  burrow.refreshBody();
  sortDepth(burrow);
  scene.burrow = burrow;
  for (let yy = burrowY - 1; yy <= burrowY + 1; yy++) {
    for (let xx = burrowX - 1; xx <= burrowX + 2; xx++) {
      const g = scene.groundLayer.getTileAt(xx, yy);
      if (g && g.index !== GID.WATER) scene.groundLayer.putTileAt(GID.DIRT, xx, yy);
    }
  }

  // ---------- gerbang batu antar region ----------
  const gateY = (cy + 0.5) * TILE;
  // pilar penanda ditaruh di dinding atas & bawah lorong (tidak menghalangi jalan)
  const postX = (RIDGE_X0 + 2) * TILE;
  const w1 = scene.solids.create(postX, (cy - 2.1) * TILE, 'b_waystone').setScale(1.15);
  w1.setData({ kind: 'building', btype: 'waystone' });
  w1.body.setSize(TILE * 0.7, TILE * 0.9);
  w1.body.setOffset(w1.width / 2 - 10, w1.height - TILE);
  w1.refreshBody();
  sortDepth(w1);
  const w2 = scene.solids.create(postX, (cy + 3.1) * TILE, 'b_waystone').setScale(1.15);
  w2.setData({ kind: 'building', btype: 'waystone' });
  w2.body.setSize(TILE * 0.7, TILE * 0.9);
  w2.body.setOffset(w2.width / 2 - 10, w2.height - TILE);
  w2.refreshBody();
  sortDepth(w2);
  scene.gate = { x: (RIDGE_X0 + 0.5) * TILE, y: gateY, tx: RIDGE_X0, ty: cy };

  // ---------- Fen Outpost (waypoint) ----------
  const opTx = FEN_X0 + 5,
    opTy = cy - 4;
  const op = scene.solids.create((opTx + 0.5) * TILE, (opTy + 0.5) * TILE, 'b_outpost');
  op.setData({ kind: 'building', btype: 'outpost' });
  op.body.setSize(TILE * 1.6, TILE * 1.0);
  op.body.setOffset((op.width - TILE * 1.6) / 2, op.height - TILE * 1.3);
  op.refreshBody();
  sortDepth(op);
  scene.outpost = op;
  for (let yy = opTy; yy <= opTy + 1; yy++) {
    for (let xx = opTx - 1; xx <= opTx + 1; xx++) {
      const g = scene.groundLayer.getTileAt(xx, yy);
      if (g && g.index !== GID.WATER && g.index !== GID.RIDGE) scene.groundLayer.putTileAt(GID.DIRT, xx, yy);
    }
  }
  // bersihkan obstacle di sekitar outpost
  for (const grp of [scene.trees, scene.rocks, scene.bushes]) {
    grp.getChildren().forEach((o) => {
      if (Math.hypot(o.x - op.x, o.y - op.y) < TILE * 2.4) o.destroy();
    });
  }

  return { cx, cy, ground };
}

// ---------- bangunan dari save ----------
export function restoreBuildings(scene, state) {
  for (const b of state.buildings) placeBuildingSprite(scene, b, true);
}

export function placeBuildingSprite(scene, b, fromSave = false) {
  const def = BUILDINGS[b.type];
  const x = (b.tx + def.w / 2) * TILE;
  const y = (b.ty + def.h / 2) * TILE;
  let spr;
  if (b.type === 'farm_plot') {
    spr = scene.add.image(x, y, 'b_plot').setDepth(1);
    spr.setData({ kind: 'plot', b });
    if (!b.crop) b.crop = { state: 'empty', t: 0 };
    updateCropSprite(scene, b);
    scene.plots.push(spr);
  } else {
    spr = scene.solids.create(x, y, def.icon);
    sortDepth(spr);
    spr.setData({ kind: 'building', btype: b.type, b });
    const bw = def.w * TILE * 0.92,
      bh = def.h * TILE * 0.8;
    spr.body.setSize(bw, bh);
    spr.body.setOffset((spr.width - bw) / 2, spr.height - bh - 4);
    spr.refreshBody();
  }
  b.spr = spr;
  return spr;
}

export function updateCropSprite(scene, b) {
  const c = b.crop;
  if (!b.spr) return;
  const tex =
    c.state === 'empty'
      ? 'b_plot'
      : c.state === 'tilled'
        ? 'b_plot'
        : c.state === 'growing'
          ? c.t > 40
            ? 'crop_2'
            : c.t > 20
              ? 'crop_1'
              : 'crop_0'
          : 'crop_2';
  // 'ready' juga crop_2 + efek kilau
  if (c.state === 'tilled' || c.state === 'empty') b.spr.setTexture('b_plot');
  else b.spr.setTexture(tex);
  if (c.state === 'ready') b.spr.setTint(0xfff2a0);
  else b.spr.clearTint();
}

// ---------- cek bisa menaruh bangunan ----------
export function canPlace(scene, type, tx, ty) {
  const def = BUILDINGS[type];
  const st = scene.state;
  const cx = Math.floor(scene.mapW / TILE / 2),
    cy = Math.floor(scene.mapH / TILE / 2);
  // harus di dalam radius desa dari Hearth Hall
  const hx = scene.hearth.tx,
    hy = scene.hearth.ty;
  for (let y = ty; y < ty + def.h; y++)
    for (let x = tx; x < tx + def.w; x++) {
      if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) return false;
      const g = scene.groundLayer.getTileAt(x, y);
      if (!g || g.index === GID.WATER) return false;
      const d = Math.hypot(x - hx, y - hy);
      if (d > 14) return false; // radius desa
    }
  // cek overlap dengan bangunan & obstacle
  const rect = new Phaser.Geom.Rectangle(tx * TILE, ty * TILE, def.w * TILE, def.h * TILE);
  const check = (o) => {
    if (!o.active) return false;
    const b2 = o.getBounds();
    return Phaser.Geom.Rectangle.Overlaps(rect, b2);
  };
  if (scene.solids.getChildren().some(check)) return false;
  if (scene.trees.getChildren().some(check)) return false;
  if (scene.rocks.getChildren().some(check)) return false;
  return true;
}
