// ============================================================
// dungeon-runtime.js — menjalankan dungeon di dalam GameScene:
// bangun lantai (tilemap + collider), isi tiap kamar sesuai tipe,
// interaksi properti (peti, shrine, kandang, rune, tangga, pedestal),
// dan transisi lantai / keluar kembali ke desa.
// ============================================================
import Phaser from 'phaser';
import { TILE, ITEMS, genSettlerName } from './data.js';
import { generateFloor, DGID, CHEST_LOOT, ROOM_LABEL } from './dungeon.js';
import { sfx } from './sfx.js';
import { worldDepth } from './gfx/depth.js';

const T = TILE;

function addProp(scene, x, y, tex, kind, data = {}) {
  const p = scene.dungeonProps.create(x, y, tex);
  p.setDepth(worldDepth(y + (p.displayHeight || 24) / 2));
  p.setData({ kind, ...data });
  if (p.body) {
    p.body.setSize(Math.min(p.width, T * 0.9), Math.min(p.height, T * 0.7));
    p.refreshBody();
  }
  return p;
}

function addGlow(scene, x, y, color = 0xcf9ff5) {
  const g = scene.add.circle(x, y, 26, color, 0.16).setDepth(3);
  scene.tweens.add({ targets: g, alpha: 0.05, scale: 1.25, duration: 1200, yoyo: true, repeat: -1 });
  return g;
}

export function buildFloor(scene, floor) {
  teardownDungeon(scene);

  const d = generateFloor(floor);
  scene.dungeon = d;
  scene.dungeonFloor = floor;

  const map = scene.make.tilemap({ data: d.grid, tileWidth: T, tileHeight: T });
  map.addTilesetImage('tiles_d');
  const layer = map.createLayer(0, 'tiles_d', 0, 0);
  layer.setDepth(0);
  layer.setCollision([DGID.WALL], true, true);
  scene.dungeonMap = map;
  scene.dungeonLayer = layer;
  scene.dungeonCollider = scene.physics.add.collider(scene.player, layer);

  if (!scene.dungeonProps) {
    scene.dungeonProps = scene.physics.add.staticGroup();
  } else {
    scene.dungeonProps.clear(true, true);
  }
  if (!scene._propsCollider) scene._propsCollider = scene.physics.add.collider(scene.player, scene.dungeonProps);

  scene.cameras.main.setBounds(0, 0, d.pxW, d.pxH);
  scene.physics.world.setBounds(0, 0, d.pxW, d.pxH);
  scene.mapW = d.pxW;
  scene.mapH = d.pxH;

  const sx = (d.start.cx + 0.5) * T;
  const sy = (d.start.cy + 0.5) * T;
  scene.player.setPosition(sx, sy);
  scene.player.setVelocity(0, 0);
  scene.state.player.x = sx;
  scene.state.player.y = sy;

  for (const rm of d.rooms) {
    spawnRoomContent(scene, rm);
    // penerangan ambient tiap kamar (biar kamar kebaca, bukan gelap rata)
    const light = scene.add.circle((rm.cx + 0.5) * T, (rm.cy + 0.5) * T, T * 3.4, 0xffd9a0, 0.05).setDepth(1);
    light.setBlendMode(Phaser.BlendModes.ADD);
    rm.light = light;
  }

  scene.ui.toast(
    `ROOTMAW BURROW — Lantai ${floor} • ${d.rooms.length} kamar (Rank 1 · Calm). Waktu desa berhenti.`,
    '#cf9ff5',
    4500
  );
  return d;
}

// buang semua collider yang menunjuk layer dungeon (kalau tidak, physics world
// akan crash tiap frame setelah layer dihancurkan)
export function purgeDungeonColliders(scene) {
  const layer = scene.dungeonLayer;
  if (!layer) return;
  const world = scene.physics.world;
  const list = world && world.colliders ? world.colliders.getActive() : [];
  for (const c of [...list]) {
    if (!c || !c.world) continue; // sudah dihancurkan
    if (c.object1 === layer || c.object2 === layer) c.destroy();
  }
  scene.dungeonCollider = null;
}

export function teardownDungeon(scene) {
  purgeDungeonColliders(scene);
  if (scene.dungeonLayer) {
    scene.dungeonLayer.destroy();
    scene.dungeonLayer = null;
  }
  if (scene.dungeonMap) {
    scene.dungeonMap.destroy();
    scene.dungeonMap = null;
  }
  if (scene.dungeonProps) scene.dungeonProps.clear(true, true);
  if (scene._rootTraps) {
    scene._rootTraps.forEach((r) => r && r.destroy && r.destroy());
    scene._rootTraps = [];
  }
  scene.boss = null;
  scene.ui.hideBoss();
}

export function spawnRoomContent(scene, rm) {
  const cx = (rm.cx + 0.5) * T;
  const cy = (rm.cy + 0.5) * T;

  if (rm.kind === 'entry') {
    addProp(scene, cx, cy - 6, 'd_stairs', 'portal');
    addGlow(scene, cx, cy - 18, 0x8ce87f);
    return;
  }

  if (rm.kind === 'stairs') {
    addProp(scene, cx, cy, 'd_stairs', 'stairs');
    addGlow(scene, cx, cy - 10, 0x8ce87f);
    return;
  }

  if (rm.kind === 'combat') {
    const n = 2 + (scene.dungeonFloor >= 2 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const e = scene.spawnEnemy(
        Math.random() < 0.65 ? 'slime' : 'boar',
        cx + Math.cos(a) * (T * 2.2),
        cy + Math.sin(a) * (T * 1.6),
        1 + scene.dungeonFloor,
        false
      );
      if (e) {
        e.roomRef = rm;
        rm.enemies.push(e);
      }
    }
    return;
  }

  if (rm.kind === 'gather') {
    const spots = [
      [-T * 2.5, -T * 1.5],
      [T * 2.5, -T * 1.2],
      [0, T * 2.2],
    ];
    for (const [dx, dy] of spots) {
      addProp(scene, cx + dx, cy + dy, 'rock', 'vein', { hp: 3, maxHp: 3, id: `v${Math.random()}` });
    }
    addProp(scene, cx + T * 3.6, cy + T * 1.8, 'bush', 'dungeon_bush');
    return;
  }

  if (rm.kind === 'puzzle') {
    const spots = [
      [-T * 2.5, -T * 1.2],
      [0, -T * 1.8],
      [T * 2.5, -T * 1.2],
    ];
    rm.runes = [];
    spots.forEach(([dx, dy], i) => {
      const p = addProp(scene, cx + dx, cy + dy, 'd_pedestal', 'rune', { runeIdx: i, lit: false, roomRef: rm });
      p.setScale(0.85);
      rm.runes.push(p);
    });
    return;
  }

  if (rm.kind === 'lucky') {
    addProp(scene, cx - T * 1.8, cy, 'd_chest', 'chest', { roomRef: rm });
    addProp(scene, cx + T * 2.2, cy + T * 0.6, 'd_hen', 'hen', { roomRef: rm });
    addGlow(scene, cx + T * 2.2, cy + T * 0.2, 0xe8c84e);
    return;
  }

  if (rm.kind === 'captive') {
    addProp(scene, cx, cy, 'd_cage', 'cage', { roomRef: rm });
    return;
  }

  if (rm.kind === 'shrine') {
    addProp(scene, cx, cy - 4, 'd_shrine', 'shrine', { used: false, roomRef: rm });
    addGlow(scene, cx, cy - 26, 0x8ce87f);
    return;
  }

  if (rm.kind === 'boss') {
    rm.bossPending = true;
    return;
  }
}

// dipanggil tiap frame: aktifkan boss saat pemain masuk kamar boss
export function updateDungeon(scene, time, delta) {
  const d = scene.dungeon;
  if (!d) return;
  for (const rm of d.rooms) {
    if (rm.bossPending && !rm.bossSpawned) {
      const dist = Math.hypot(scene.player.x - (rm.cx + 0.5) * T, scene.player.y - (rm.cy + 0.5) * T);
      if (dist < T * 9) {
        rm.bossSpawned = true;
        const boss = scene.spawnEnemy('tuskarn', (rm.cx + 0.5) * T, (rm.cy - 1.5) * T, 3, false);
        if (boss) {
          boss.roomRef = rm;
          rm.enemies.push(boss);
          scene.boss = boss;
          scene.ui.showBoss(boss.def.name, boss.hp, boss.maxHp);
          scene.ui.toast('TUSKARN THE THORNHIDE menghadang! Fase 1: charge & hentakan.', '#f0c0ff', 5000);
          sfx.play('bell');
          scene.cameras.main.shake(300, 0.005);
        }
      }
    }
  }
  if (scene.boss && scene.boss.active) {
    scene.ui.showBoss(scene.boss.def.name, scene.boss.hp, scene.boss.maxHp);
  }
  // drift debu
  scene._dungeonDust = (scene._dungeonDust || 0) + delta;
}

export function interactProp(scene, prop) {
  const kind = prop.getData('kind');
  const st = scene.state;
  if (kind === 'portal') {
    scene.leaveDungeon('kembali ke desa');
    return;
  }
  if (kind === 'stairs') {
    scene.dungeonDescend();
    return;
  }
  if (kind === 'chest') {
    openChest(scene, prop);
    return;
  }
  if (kind === 'vein') {
    scene._mine(prop);
    return;
  }
  if (kind === 'dungeon_bush') {
    scene._pickBush(prop);
    return;
  }
  if (kind === 'shrine') {
    if (prop.getData('used')) {
      scene.ui.toast('Shrine ini sudah habis energinya.', '#9aa4c0');
      return;
    }
    prop.setData('used', true);
    prop.setTint(0x777777);
    const heal = Math.round(st.player.maxHp * 0.45);
    st.player.hp = Math.min(st.player.maxHp, st.player.hp + heal);
    sfx.play('level');
    scene.floatText(scene.player.x, scene.player.y - 30, `+${heal} HP`, '#8ce87f');
    scene.ui.toast('Rest Shrine: luka dipulihkan sebagian. Napasmu tenang lagi.', '#8ce87f', 3000);
    scene.ui.refreshAll();
    return;
  }
  if (kind === 'cage') {
    const rng = () => Math.random();
    const n = genSettlerName(rng);
    const d = {
      id: `cap${Date.now()}`,
      name: n.name,
      gender: n.gender,
      species: 'settler',
      job: 'none',
      bondXp: 0,
      recruited: false,
      prefs: scene._randomPrefs(),
      x: scene.hearth.x + (Math.random() * 120 - 60),
      y: scene.hearth.y + 60 + Math.random() * 40,
      tex: `vill_${Math.floor(Math.random() * 8)}`,
      portrait: `portrait_${Math.floor(Math.random() * 8)}`,
      lastComplimentDay: 0,
      lastLine: 'Kamu membebaskanku... terima kasih! Aku akan menunggu di desa.',
    };
    scene.state.villagers.push(d);
    scene._addVillager(d);
    prop.destroy();
    sfx.play('tame');
    scene.ui.toast(`Tawanan dibebaskan: ${d.name} menuju desa dan menunggu di plaza.`, '#8ce87f', 4500);
    scene.tutorialNotify('captive_freed');
    return;
  }
  if (kind === 'hen') {
    if (st.countItem('rope') <= 0) {
      scene.ui.toast('Butuh Plain Rope untuk menangkap ayam ini.', '#ffd968');
      return;
    }
    st.removeItem('rope', 1);
    const ok = Math.random() < 0.75;
    if (ok) {
      st.addItem('feather', 3);
      st.addItem('raw_meat', 1);
      prop.destroy();
      sfx.play('tame');
      scene.ui.toast('Meadow Hen tertangkap! +3 Feather, +1 Raw Meat.', '#8ce87f', 3500);
      scene.tutorialNotify('hen_tamed');
      scene.ui.refreshAll();
    } else {
      sfx.play('hurt');
      scene.ui.toast('Ayamnya lepas! (Rope habis, coba lagi dengan rope lain)', '#e06a6a', 3000);
      scene.ui.refreshAll();
    }
    return;
  }
  if (kind === 'rune') {
    if (prop.getData('lit')) return;
    prop.setData('lit', true);
    prop.setTint(0x9fff9f);
    addGlow(scene, prop.x, prop.y - 18, 0x8ce87f);
    sfx.play('ui');
    const rm = prop.getData('roomRef');
    const lit = rm.runes.filter((r) => r.active && r.getData('lit')).length;
    scene.floatText(prop.x, prop.y - 30, `Rune ${lit}/${rm.runes.length}`, '#8ce87f');
    if (lit >= rm.runes.length && !rm.cleared) {
      rm.cleared = true;
      addProp(scene, (rm.cx + 0.5) * T, (rm.cy + 0.5) * T, 'd_chest', 'chest', { roomRef: rm });
      scene.ui.toast('Semua rune menyala — peti tersembunyi muncul!', '#ffd968', 3500);
      sfx.play('craft');
    }
    return;
  }
  if (kind === 'pedestal') {
    scene.openArtifactChoice();
    return;
  }
}

export function openChest(scene, prop) {
  if (!prop.active) return;
  const st = scene.state;
  const rolls = 2 + Math.floor(Math.random() * 2);
  const got = [];
  for (let i = 0; i < rolls; i++) {
    const loot = CHEST_LOOT[Math.floor(Math.random() * CHEST_LOOT.length)];
    const n = loot.n[0] + Math.floor(Math.random() * (loot.n[1] - loot.n[0] + 1));
    if (loot.key === 'gold') {
      st.gold += n;
      got.push(`${n}g`);
    } else {
      st.addItem(loot.key, n);
      got.push(`${n} ${ITEMS[loot.key].name}`);
    }
  }
  prop.setTexture('d_chest_open');
  prop.disableBody(true, false);
  prop.setData('kind', 'chest_open');
  sfx.play('pickup');
  scene.ui.toast(`Peti terbuka: ${got.join(', ')}`, '#ffd968', 4000);
  scene.tutorialNotify('looted_chest');
  scene.ui.refreshAll();
}

export function roomCleared(scene, rm) {
  if (!rm || rm.cleared) return;
  rm.cleared = true;
  if (rm.kind === 'combat' || rm.kind === 'boss') {
    const gold = rm.kind === 'boss' ? 0 : 12 + Math.floor(Math.random() * 20);
    if (gold > 0) {
      scene.state.gold += gold;
      scene.floatText(scene.player.x, scene.player.y - 30, `+${gold}g kamar bersih`, '#ffd968');
    }
    if (rm.kind === 'combat' && Math.random() < 0.55) {
      addProp(scene, (rm.cx + 0.5) * T, (rm.cy + 0.5) * T, 'd_chest', 'chest', { roomRef: rm });
    }
    scene.ui.toast(
      rm.kind === 'boss' ? 'Sarang Tuskarn tenang...' : `Kamar ${ROOM_LABEL[rm.kind]} dibersihkan!`,
      '#8ce87f',
      2500
    );
  }
}
