// ============================================================
// world.js — generate tilemap (gerak bebas per-piksel, tile hanya
// alas & penghalang), pohon/batu/bush, plaza desa, penempatan
// bangunan, dan state farm plot.
// ============================================================
import Phaser from 'phaser';
import { TILE, MAP_W, MAP_H, GID, BUILDINGS } from './data.js';

export function buildWorld(scene, state) {
  const W = MAP_W * TILE,
    H = MAP_H * TILE;
  scene.worldW = W;
  scene.worldH = H;

  // ---------- grid ----------
  const grid = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      const border = x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2;
      row.push(border ? GID.WATER : Math.random() < 0.5 ? GID.GRASS : GID.GRASS2);
    }
    grid.push(row);
  }
  // kolam air acak
  const ponds = 7;
  for (let i = 0; i < ponds; i++) {
    const cx = 6 + Math.floor(Math.random() * (MAP_W - 12));
    const cy = 6 + Math.floor(Math.random() * (MAP_H - 12));
    const r = 2 + Math.floor(Math.random() * 3);
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (x > 1 && y > 1 && x < MAP_W - 2 && y < MAP_H - 2 && (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 1)
          grid[y][x] = GID.WATER;
      }
  }
  const cx = Math.floor(MAP_W / 2),
    cy = Math.floor(MAP_H / 2);
  // plaza desa (dirt)
  for (let y = cy - 6; y <= cy + 6; y++)
    for (let x = cx - 8; x <= cx + 8; x++) {
      if ((x - cx) ** 2 / 64 + (y - cy) ** 2 / 36 <= 1) grid[y][x] = GID.DIRT;
    }
  // jalan
  for (let x = 2; x < MAP_W - 2; x++) {
    grid[cy][x] = GID.DIRT;
    if (grid[cy + 1]) grid[cy + 1][x] = GID.DIRT;
  }
  for (let y = 2; y < MAP_H - 2; y++) {
    grid[y][cx] = GID.DIRT;
    if (grid[y][cx + 1]) grid[y][cx + 1] = GID.DIRT;
  }

  const map = scene.make.tilemap({ data: grid, tileWidth: TILE, tileHeight: TILE });
  map.addTilesetImage('tiles');
  const ground = map.createLayer(0, 'tiles', 0, 0);
  ground.setDepth(0);
  ground.setCollision([GID.WATER], true, true);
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
  const onPath = (x, y) => Math.abs(y - cy) <= 2 || Math.abs(x - cx) <= 2;

  const burrowX = cx + 1,
    burrowY = cy - 9;
  const nearBurrow = (x, y) => Math.abs(x - burrowX) < 4 && Math.abs(y - burrowY) < 4;
  const tryPlace = (tx, ty, fn) => {
    if (tx < 3 || ty < 3 || tx >= MAP_W - 3 || ty >= MAP_H - 3) return;
    if (grid[ty][tx] === GID.WATER || inPlaza(tx, ty) || onPath(tx, ty) || nearBurrow(tx, ty)) return;
    if (grid[ty] && grid[ty][tx] === GID.DIRT) return;
    fn(tx, ty);
  };

  for (let i = 0; i < 420; i++) {
    const tx = 3 + Math.floor(Math.random() * (MAP_W - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `t${oid++}`;
      if (destroyed.has(id)) return;
      const t = scene.trees.create(tx * TILE + 16, ty * TILE + 20, 'tree');
      t.setData({ id, kind: 'tree', hp: 3, maxHp: 3 });
      t.body.setSize(18, 14);
      t.body.setOffset(9, 32);
      t.refreshBody();
    });
  }
  for (let i = 0; i < 120; i++) {
    const tx = 3 + Math.floor(Math.random() * (MAP_W - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `r${oid++}`;
      if (destroyed.has(id)) return;
      const r = scene.rocks.create(tx * TILE + 15, ty * TILE + 12, 'rock');
      r.setData({ id, kind: 'rock', hp: 4, maxHp: 4 });
      r.body.setSize(24, 16);
      r.body.setOffset(3, 6);
      r.refreshBody();
    });
  }
  for (let i = 0; i < 110; i++) {
    const tx = 3 + Math.floor(Math.random() * (MAP_W - 6));
    const ty = 3 + Math.floor(Math.random() * (MAP_H - 6));
    tryPlace(tx, ty, () => {
      const id = `b${oid++}`;
      if (destroyed.has(id)) return;
      const b = scene.bushes.create(tx * TILE + 13, ty * TILE + 11, 'bush');
      b.setData({ id, kind: 'bush', hp: 2, maxHp: 2, regrowAt: 0 });
    });
  }

  // ---------- Hearth Hall di plaza ----------
  scene.hearth = { type: 'hearth_hall', tx: cx - 1, ty: cy - 2 };
  const hh = scene.solids.create(cx * TILE + TILE * 1.5, (cy - 0.5) * TILE, 'b_hearth');
  hh.setData({ kind: 'building', btype: 'hearth_hall' });
  hh.body.setSize(TILE * 2.6, TILE * 2.2);
  hh.body.setOffset(TILE * 0.2, TILE * 0.9);
  hh.refreshBody();
  scene.hearthSprite = hh;
  scene.hearth.x = hh.x;
  scene.hearth.y = hh.y;

  // ---------- pintu masuk dungeon: Rootmaw Burrow ----------
  // ditaruh di utara plaza, di atas jalan utama
  const bx = burrowX * TILE + TILE * 0.5;
  const by = burrowY * TILE + TILE * 0.5;
  const burrow = scene.solids.create(bx, by, 'b_burrow');
  burrow.setDepth(3);
  burrow.setData({ kind: 'building', btype: 'burrow' });
  burrow.body.setSize(TILE * 2.0, TILE * 0.9);
  burrow.body.setOffset((burrow.width - TILE * 2.0) / 2, burrow.height - TILE * 1.1);
  burrow.refreshBody();
  scene.burrow = burrow;
  // tandai tanah di sekitarnya agar tidak ketutup pohon/batu
  for (let yy = burrowY - 1; yy <= burrowY + 1; yy++) {
    for (let xx = burrowX - 1; xx <= burrowX + 2; xx++) {
      const g = scene.groundLayer.getTileAt(xx, yy);
      if (g && g.index !== GID.WATER) scene.groundLayer.putTileAt(GID.DIRT, xx, yy);
    }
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
