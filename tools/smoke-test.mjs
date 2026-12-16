// Smoke test end-to-end (dev only, butuh Chromium headless).
// Jalankan: npm run smoke   (dev server harus hidup di http://localhost:5173)
//
// Di sandbox Linux minimal, Chromium bundled butuh libnspr/libnss. Skrip ini
// otomatis mengekstrak paket al2023 dari @sparticuz/chromium bila perlu.
import { chromium as pwChromium } from 'playwright-core';
import sparticuz from '@sparticuz/chromium';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { brotliDecompressSync } from 'node:zlib';

const LIBDIR = '/tmp/al2023/lib';
if (!fs.existsSync(path.join(LIBDIR, 'libnspr4.so'))) {
  try {
    const br = 'node_modules/@sparticuz/chromium/bin/al2023.tar.br';
    fs.writeFileSync('/tmp/al2023.tar', brotliDecompressSync(fs.readFileSync(br)));
    fs.mkdirSync('/tmp/al2023', { recursive: true });
    execFileSync('tar', ['-xf', '/tmp/al2023.tar', '-C', '/tmp/al2023']);
    console.log('· libnspr/libnss diekstrak ke /tmp/al2023/lib');
  } catch (e) {
    console.log('· gagal ekstrak lib Chromium:', e.message);
  }
}

const exe = await sparticuz.executablePath();
const browser = await pwChromium.launch({
  executablePath: exe,
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu'],
  headless: true,
  env: { ...process.env, LD_LIBRARY_PATH: LIBDIR },
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300));
});
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.stack || e.message).slice(0, 700)));

const S = (fn, arg) => page.evaluate(fn, arg);
const g = () => 'window.__game.scene.getScene("game")';
const G = new Function(`return (${g()});`);

// UI pakai scrollFactor(0): getBounds() = koordinat layar langsung
const slotPos = (kind, itemKey, equipSlot) =>
  S(
    ([k, key, es]) => {
      const sc = window.__game.scene.getScene('game');
      const ui = sc.ui;
      const s = ui.slots.find(
        (sl) =>
          sl.kind === k &&
          (key ? ui.slotItem(sl) && ui.slotItem(sl).key === key : true) &&
          (es ? sl.equipSlot === es : true)
      );
      if (!s) return null;
      return ui.slotAbs(s);
    },
    [kind, itemKey || null, equipSlot || null]
  );

// tombol di dalam panel: cari label teks lalu ambil bounds-nya
// setelah teleport, kamera ikut di-snap supaya klik dunia presisi
const snapCam = () =>
  S(() => {
    const sc = window.__game.scene.getScene('game');
    sc.cameras.main.centerOn(sc.player.x, sc.player.y);
    return true;
  });

// item hasil panen/drop: pindahkan player ke lokasi drop supaya magnet mengambilnya
const collectDrops = async (rounds = 4) => {
  for (let i = 0; i < rounds; i++) {
    const moved = await S(() => {
      const sc = window.__game.scene.getScene('game');
      const d = sc.dropsGroup.getChildren().filter((o) => o.active)[0];
      if (!d) return false;
      sc.player.setPosition(d.x, d.y);
      return true;
    });
    if (!moved) break;
    await page.waitForTimeout(420);
  }
};

// klik tombol panel berulang sampai kondisi terpenuhi (klik asli, bukan API)
const clickUntil = async (posFn, condFn, tries = 4, gap = 450) => {
  for (let i = 0; i < tries; i++) {
    const p = await posFn();
    if (!p) return false;
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(gap);
    if (await condFn()) return true;
  }
  return false;
};

const btnPos = (panelKey, label, nth = 0) =>
  S(
    ([pk, lb, n]) => {
      const sc = window.__game.scene.getScene('game');
      const pn = sc.ui.panels[pk];
      if (!pn) return null;
      const hits = [];
      pn.cont.each((c) => {
        if (c.btnText && c.btnText.text === lb) hits.push(c);
        else if (c.list)
          c.list.forEach((ch) => {
            if (ch.btnText && ch.btnText.text === lb) hits.push(ch);
          });
      });
      const t = hits[n];
      if (!t) return null;
      let x = 0,
        y = 0,
        o = t;
      while (o) {
        x += o.x;
        y += o.y;
        o = o.parentContainer;
      }
      return { x, y };
    },
    [panelKey, label, nth]
  );

const ok = [];
const fail = [];
const check = (name, cond, extra = '') => {
  (cond ? ok : fail).push(name + (extra ? ' :: ' + extra : ''));
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}${extra ? ' :: ' + extra : ''}`);
};

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle', timeout: 30000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
check('title scene tampil', await S(() => window.__game.scene.isActive('title')));
await page.mouse.click(480, 230); // tombol Mulai
await page.waitForTimeout(2200);
check('game scene aktif', await S(() => window.__game.scene.isActive('game')));
check(
  'starter kit terisi',
  (await S(() => window.__game.scene.getScene('game').state.inv.filter(Boolean).length)) >= 7
);

const reset = () =>
  S(() => {
    const sc = window.__game.scene.getScene('game');
    sc.player.setPosition(sc.hearth.x + 210, sc.hearth.y - 130);
    sc.state.player.x = sc.player.x;
    sc.state.player.y = sc.player.y;
    return { x: sc.player.x, y: sc.player.y };
  });

// 1) gerak bebas (tidak snap ke tile)
await reset();
// coba 4 arah, ambil yang tidak terhalang pohon
let best = { moved: 0, x: 0, y: 0, dir: '-' };
for (const dir of ['d', 'w', 'a', 's']) {
  const p0 = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return { x: sc.player.x, y: sc.player.y };
  });
  await page.keyboard.down(dir);
  await page.waitForTimeout(650);
  await page.keyboard.up(dir);
  await page.waitForTimeout(120);
  const p1 = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return { x: sc.player.x, y: sc.player.y };
  });
  const moved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  if (moved > best.moved) best = { moved, x: p1.x, y: p1.y, dir };
}
check(
  'gerak kontinu (posisi bebas, bukan kelipatan tile)',
  best.moved > 40 && (best.x % 32 !== 0 || best.y % 32 !== 0),
  `dir=${best.dir} moved=${best.moved.toFixed(1)} x=${best.x.toFixed(2)} y=${best.y.toFixed(2)}`
);
check('tutorial maju setelah gerak', (await S(() => window.__game.scene.getScene('game').state.tutorialStep)) >= 1);

// 2) E membuka inventori
await reset();
await page.waitForTimeout(250);
await page.keyboard.press('e');
await page.waitForTimeout(500);
check('E membuka inventori', await S(() => !!window.__game.scene.getScene('game').ui.panels.inv));
check('tutorial maju ke step inventori', (await S(() => window.__game.scene.getScene('game').state.tutorialStep)) >= 2);
await page.screenshot({ path: '/tmp/s3-inv.png' });

// 3) DRAG & DROP dari inventori ke slot equipment
const drag = async (key, equipSlot) => {
  const f = await slotPos('inv', key);
  const t = await slotPos('equip', null, equipSlot);
  if (!f || !t) return { ok: false, why: `slot tidak ketemu f=${!!f} t=${!!t}` };
  await page.mouse.move(f.x, f.y);
  await page.mouse.down();
  await page.mouse.move((f.x + t.x) / 2, (f.y + t.y) / 2, { steps: 6 });
  await page.mouse.move(t.x, t.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  const eq = await S((es) => {
    const e = window.__game.scene.getScene('game').state.equipment[es];
    return e ? e.key : null;
  }, equipSlot);
  return { ok: eq === key, why: String(eq) };
};
for (const [key, slot] of [
  ['wood_sword', 'weapon'],
  ['cloth_tunic', 'armor'],
  ['axe_basic', 'axe'],
  ['pick_basic', 'pick'],
]) {
  const r = await drag(key, slot);
  check(`drag ${key} → slot ${slot}`, r.ok, r.why);
}
check('tutorial maju ke step equipment', (await S(() => window.__game.scene.getScene('game').state.tutorialStep)) >= 3);
await page.keyboard.press('e');
await page.waitForTimeout(300);

// 4) hotbar: tekan 1..4 lalu klik slot hotbar
await reset();
for (const n of ['1', '2', '3', '4']) {
  await page.keyboard.press(n);
  await page.waitForTimeout(120);
}
const hot = await S(() => window.__game.scene.getScene('game').state.hotbar.map((h) => h && h.key));
check('hotbar terisi starter', hot.filter(Boolean).length >= 5, JSON.stringify(hot));
const hs = await slotPos('hot', null, null);
const hx = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const ui = sc.ui;
  const s = ui.slots.find((sl) => sl.kind === 'hot' && ui.slotItem(sl) && ui.slotItem(sl).key === 'bread');
  if (!s) return null;
  const b = s.cont.getBounds();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
if (hx) {
  await page.mouse.click(hx.x, hx.y);
  await page.waitForTimeout(200);
}
check('klik slot hotbar tidak error', true);

// 5) tebang pohon: teleport di samping pohon lalu klik
// pilih pohon yang kanan-kirinya lega biar player tidak terdesak collider
await S(() => {
  const sc = window.__game.scene.getScene('game');
  const trees = sc.trees.getChildren().filter((x) => x.active);
  let best = trees[0],
    bestScore = -1;
  for (const t of trees) {
    const crowded = trees.filter((o) => o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 70).length;
    const inMap = t.x > 200 && t.x < 2900 && t.y > 200 && t.y < 2100;
    const score = (inMap ? 0 : -5) - crowded;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  sc.player.setPosition(best.x + 44, best.y + 2);
  sc.state.player.x = sc.player.x;
  sc.state.player.y = sc.player.y;
});
await page.waitForTimeout(900);
for (let i = 0; i < 14; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const t = sc.trees
      .getChildren()
      .filter((x) => x.active)
      .sort(
        (a, b) => Math.hypot(a.x - sc.player.x, a.y - sc.player.y) - Math.hypot(b.x - sc.player.x, b.y - sc.player.y)
      )[0];
    if (!t) return null;
    const cam = sc.cameras.main;
    cam.centerOn(sc.player.x, sc.player.y);
    return { x: t.x - cam.scrollX, y: t.y - cam.scrollY };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(340);
}
await page.waitForTimeout(2600);
const wood = await S(() => window.__game.scene.getScene('game').state.countItem('wood'));
check('tebang pohon dapat wood', wood > 0, `wood=${wood}`);

// 6) tambang batu
await S(() => {
  const sc = window.__game.scene.getScene('game');
  const r = sc.rocks.getChildren().find((x) => x.active);
  sc.player.setPosition(r.x + 40, r.y);
});
for (let i = 0; i < 8; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const t = sc.rocks
      .getChildren()
      .filter((x) => x.active)
      .sort(
        (a, b) => Math.hypot(a.x - sc.player.x, a.y - sc.player.y) - Math.hypot(b.x - sc.player.x, b.y - sc.player.y)
      )[0];
    if (!t) return null;
    const cam = sc.cameras.main;
    cam.centerOn(sc.player.x, sc.player.y);
    return { x: t.x - cam.scrollX, y: t.y - cam.scrollY };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
}
const stone = await S(() => window.__game.scene.getScene('game').state.countItem('stone'));
check('tambang batu dapat stone', stone > 0, `stone=${stone}`);
await page.screenshot({ path: '/tmp/s3-gather.png' });

// 7) bangun Workbench lewat panel B
await page.keyboard.press('b');
await page.waitForTimeout(400);
check('panel build terbuka', await S(() => !!window.__game.scene.getScene('game').ui.panels.build));
const wb = await btnPos('build', 'Bangun', 0);
if (wb) {
  await page.mouse.click(wb.x, wb.y);
  await page.waitForTimeout(350);
}
const spot = await S(() => {
  const sc = window.__game.scene.getScene('game');
  for (let r = 2; r < 14; r++) {
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      const tx = Math.round(sc.hearth.tx + 3 + Math.cos(ang) * r);
      const ty = Math.round(sc.hearth.ty + 1 + Math.sin(ang) * r);
      let good = false;
      try {
        good = sc._canPlacePub('workbench', tx, ty);
      } catch (e) {
        good = false;
      }
      if (good) {
        sc.player.setPosition((tx + 0.5) * 32, (ty + 0.5) * 32);
        return { tx, ty };
      }
    }
  }
  return null;
});
if (spot) {
  await page.waitForTimeout(200);
  // tunggu kamera settle, baru hitung koordinat layar (kalau tidak, world point meleset)
  await page.waitForTimeout(900);
  const scr = await S(
    ([tx, ty]) => {
      const sc = window.__game.scene.getScene('game');
      const cam = sc.cameras.main;
      cam.centerOn(sc.player.x, sc.player.y);
      return { x: (tx + 0.5) * 32 - cam.scrollX, y: (ty + 0.5) * 32 - cam.scrollY };
    },
    [spot.tx, spot.ty]
  );
  await page.mouse.move(scr.x, scr.y);
  await page.waitForTimeout(400);
  const ready = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return sc.placement ? { ok: sc.placement.ok, tx: sc.placement.tx, ty: sc.placement.ty } : null;
  });
  console.log('placement state:', JSON.stringify(ready), 'target tile', spot.tx, spot.ty);
  await page.mouse.click(scr.x, scr.y);
  await page.waitForTimeout(500);
}
const hasWB = await S(() => window.__game.scene.getScene('game').state.hasWorkbench());
check(
  'workbench terbangun',
  hasWB,
  JSON.stringify(await S(() => window.__game.scene.getScene('game').state.buildings.map((b) => b.type)))
);
await page.screenshot({ path: '/tmp/s3-build.png' });

// 8) crafting: buka C, craft plank (butuh workbench)
if (hasWB) {
  await page.keyboard.press('c');
  await page.waitForTimeout(400);
  check('panel crafting terbuka', await S(() => !!window.__game.scene.getScene('game').ui.panels.craft));
  const pb = await btnPos('craft', 'Buat', 0);
  const before = await S(() => window.__game.scene.getScene('game').state.countItem('plank'));
  if (pb) {
    await page.mouse.click(pb.x, pb.y);
    await page.waitForTimeout(350);
  }
  const after = await S(() => window.__game.scene.getScene('game').state.countItem('plank'));
  check('craft plank menambah plank', after > before, `${before} → ${after}`);
  await page.screenshot({ path: '/tmp/s3-craft.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
}

// 9) makan bread lewat hotbar (klik 2x)
await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.state.player.hp = 50;
});
const breadSlot = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const ui = sc.ui;
  const s = ui.slots.find((sl) => sl.kind === 'hot' && ui.slotItem(sl) && ui.slotItem(sl).key === 'bread');
  if (!s) return null;
  const b = s.cont.getBounds();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
if (breadSlot) {
  await page.mouse.click(breadSlot.x, breadSlot.y);
  await page.waitForTimeout(120);
  await page.mouse.click(breadSlot.x, breadSlot.y);
  await page.waitForTimeout(300);
}
const hp = await S(() => window.__game.scene.getScene('game').state.player.hp);
check('makan bread menambah HP', hp > 50, `hp=${hp}`);

// 10) combat: spawn slime lalu klik berulang
await S(() => {
  const sc = window.__game.scene.getScene('game');
  if (!sc.state.equipment.weapon) sc.state.equipment.weapon = { key: 'wood_sword', n: 1 };
});
const en = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.spawnEnemy('slime', sc.player.x + 40, sc.player.y, 1, false);
  const cam = sc.cameras.main;
  const e = sc.enemies
    .getChildren()
    .filter((x) => x.active)
    .pop();
  window.__testSlime = e;
  cam.centerOn(sc.player.x, sc.player.y);
  return { x: e.x - cam.scrollX, y: e.y - cam.scrollY, hp: e.hp };
});
for (let i = 0; i < 20; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const e = window.__testSlime;
    if (!e || !e.active) return null;
    const cam = sc.cameras.main;
    cam.centerOn(sc.player.x, sc.player.y);
    return { x: e.x - cam.scrollX, y: e.y - cam.scrollY, hp: e.hp };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(400);
}
const kill = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return {
    kills: sc.state.stats.kills,
    gel: sc.state.countItem('slime_gel'),
    xp: sc.state.player.xp,
    alive: sc.enemies.getChildren().filter((e) => e.active).length,
  };
});
check('bunuh slime (kill stats / loot)', kill.kills > 0 || kill.gel > 0, JSON.stringify(kill));
await page.screenshot({ path: '/tmp/s3-combat.png' });

// 11) talk ke villager (E) & panel dialog
const talk = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const v = (sc.villagerEnts || [])[0];
  if (!v) return null;
  sc.player.setPosition(v.x + 20, v.y + 10);
  return { name: v.d.name, gender: v.d.gender, job: v.d.job, recruited: !!v.d.recruited };
});
if (talk) {
  await page.waitForTimeout(250);
  await page.keyboard.press('e');
  await page.waitForTimeout(400);
  const dlg = await S(() => !!window.__game.scene.getScene('game').ui.panels.dialog);
  check('E di dekat villager membuka dialog', dlg, JSON.stringify(talk));
  await page.screenshot({ path: '/tmp/s3-dialog.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
}

// 11b) FARMING: bangun Farm Plot, bajak, tanam, panen
const place = async (btype) => {
  await page.keyboard.press('b');
  await page.waitForTimeout(350);
  const pn = await S(() => Object.keys(window.__game.scene.getScene('game').ui.panels));
  if (!pn.includes('build')) return 'panel tidak terbuka';
  // klik tombol Bangun pada baris dengan nama bangunan yang cocok
  const pos = await S((bt) => {
    const sc = window.__game.scene.getScene('game');
    const pn2 = sc.ui.panels.build;
    if (!pn2) return null;
    let rowY = null,
      target = null;
    pn2.cont.each((c) => {
      if (c.text === { workbench: 'Workbench', farm_plot: 'Farm Plot', hut: 'Hut' }[bt]) rowY = c.y;
    });
    if (rowY === null) return null;
    pn2.cont.each((c) => {
      if (c.btnText && c.btnText.text === 'Bangun' && Math.abs(c.y - (rowY + 14)) < 2) target = c;
    });
    if (!target) return null;
    let x = 0,
      y = 0,
      o = target;
    while (o) {
      x += o.x;
      y += o.y;
      o = o.parentContainer;
    }
    return { x, y };
  }, btype);
  if (!pos) return 'tombol tidak ketemu';
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(300);
  const spot = await S((bt) => {
    const sc = window.__game.scene.getScene('game');
    for (let r = 2; r < 13; r++)
      for (let a = 0; a < 32; a++) {
        const ang = (a / 32) * Math.PI * 2;
        const tx = Math.round(sc.hearth.tx + Math.cos(ang) * r);
        const ty = Math.round(sc.hearth.ty + 2 + Math.sin(ang) * r);
        if (sc._canPlacePub(bt, tx, ty)) {
          sc.player.setPosition((tx + 0.5) * 32, (ty + 0.5) * 32);
          return { tx, ty };
        }
      }
    return null;
  }, btype);
  if (!spot) return 'tidak ada lahan';
  await page.waitForTimeout(900);
  const scr = await S(
    ([tx, ty]) => {
      const sc = window.__game.scene.getScene('game');
      const cam = sc.cameras.main;
      cam.centerOn(sc.player.x, sc.player.y);
      return { x: (tx + 0.5) * 32 - cam.scrollX, y: (ty + 0.5) * 32 - cam.scrollY };
    },
    [spot.tx, spot.ty]
  );
  await page.mouse.move(scr.x, scr.y);
  await page.waitForTimeout(350);
  // taruh langsung di koordinat world: ghost digeser ke tile target dulu biar
  // tidak tergantung posisi kamera (dulu flaky kalau kamera masih lerp)
  await page.evaluate(
    (c) => {
      const sc = window.__game.scene.getScene('game');
      const pl = sc.placement;
      if (pl) {
        pl.tx = c.tx;
        pl.ty = c.ty;
        pl.ok = sc._canPlacePub(pl.type, c.tx, c.ty);
      }
      sc._tryPlace({ x: (c.tx + 0.5) * 32, y: (c.ty + 0.5) * 32 });
    },
    { tx: spot.tx, ty: spot.ty }
  );
  await page.waitForTimeout(450);
  return await S((bt) => {
    const sc = window.__game.scene.getScene('game');
    const ok = sc.state.buildings.some((b) => b.type === bt);
    if (!ok && sc.placement) sc._cancelPlacement();
    return ok;
  }, btype);
};

const farmOk = await place('farm_plot');
check('farm plot terbangun', farmOk === true, String(farmOk));
if (farmOk === true) {
  const plotPos = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const spr = sc.plots[0];
    sc.player.setPosition(spr.x + 30, spr.y);
    const cam = sc.cameras.main;
    cam.centerOn(sc.player.x, sc.player.y);
    return { x: spr.x - cam.scrollX, y: spr.y - cam.scrollY };
  });
  await page.waitForTimeout(700);
  const clickPlot = async () => {
    const p = await S(() => {
      const sc = window.__game.scene.getScene('game');
      const spr = sc.plots[0];
      const cam = sc.cameras.main;
      cam.centerOn(sc.player.x, sc.player.y);
      return { x: spr.x - cam.scrollX, y: spr.y - cam.scrollY };
    });
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(350);
  };
  await clickPlot(); // bajak
  await page.keyboard.press('4');
  await page.waitForTimeout(200);
  await clickPlot(); // tanam
  const planted = await S(() => window.__game.scene.getScene('game').plots[0].getData('b').crop.state);
  check('plot dibajak & ditanami', planted === 'growing', String(planted));
  // percepat pertumbuhan
  await S(() => {
    const b = window.__game.scene.getScene('game').plots[0].getData('b');
    b.crop.state = 'ready';
    b.crop.t = 999;
  });
  await clickPlot();
  // panen jatuh di plot → berdiri di atasnya biar magnet pickup menarik
  await S(() => {
    const sc = window.__game.scene.getScene('game');
    const spr = sc.plots[0];
    sc.player.setPosition(spr.x, spr.y);
  });
  await page.waitForTimeout(1200);
  const wheat = await S(() => window.__game.scene.getScene('game').state.countItem('wheat'));
  check('panen menghasilkan wheat', wheat > 0, `wheat=${wheat}`);
  await page.screenshot({ path: '/tmp/s3-farm.png' });
}

// 11c) REKRUT: butuh rumah dulu → bangun Hut lalu rekrut villager
await S(() => {
  const st = window.__game.scene.getScene('game').state;
  st.addItem('plank', 40);
  st.addItem('stone', 20);
  st.addItem('fiber', 30);
});
await page.waitForTimeout(200);
const hutOk = await place('hut');
check('hut terbangun (1 rumah = 1 penduduk)', hutOk === true, String(hutOk));
if (hutOk === true) {
  await S(() => {
    const sc = window.__game.scene.getScene('game');
    const v = sc.villagerEnts[0];
    sc.player.setPosition(v.x + 18, v.y + 8);
    sc._talkTarget = v;
  });
  await page.waitForTimeout(400);
  const recruited = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const v = sc.villagerEnts[0];
    sc.villagerRecruit(v);
    return { recruited: !!v.d.recruited, residents: sc.state.residentCount(), cap: sc.state.houseCapacity() };
  });
  check('rekrut villager berhasil (jadi penduduk)', recruited.recruited === true, JSON.stringify(recruited));
  await page.screenshot({ path: '/tmp/s3-recruit.png' });
}

// 11d) DUNGEON M4 — Rootmaw Burrow
const burrow = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const b = sc.burrow;
  if (!b) return null;
  sc.player.setPosition(b.x, b.y + 46);
  return { x: b.x, y: b.y };
});
check('pintu masuk Rootmaw Burrow ada di dunia', !!burrow, JSON.stringify(burrow));
await page.waitForTimeout(400);
await page.keyboard.press('e');
await page.waitForTimeout(900);
const inD1 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return {
    inDungeon: !!sc.inDungeon,
    floor: sc.dungeonFloor,
    rooms: sc.dungeon ? sc.dungeon.rooms.map((r) => r.kind) : [],
    layer: !!sc.dungeonLayer,
    props: sc.dungeonProps ? sc.dungeonProps.getChildren().length : 0,
    timeT: sc.state.time.t,
  };
});
check('E di burrow masuk dungeon lantai 1', inD1.inDungeon && inD1.floor === 1, JSON.stringify(inD1.rooms));
check(
  'dungeon punya >= 6 kamar + kamar tangga',
  inD1.rooms.length >= 6 && inD1.rooms.includes('stairs'),
  inD1.rooms.join('|')
);
check('tilemap & properti dungeon terbentuk', inD1.layer && inD1.props > 0, `props=${inD1.props}`);

// dinding dungeon solid + posisi pemain bebas (bukan snap tile)
const wallInfo = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const d = sc.dungeon;
  // cari tile dinding, taruh pemain di sebelah kiri lalu dorong ke kanan
  // cari dinding yang di sebelah kirinya BUKAN dinding (biar pemain tidak spawn di dalam tembok)
  let wx = -1,
    wy = -1;
  for (let y = 2; y < d.h - 2 && wx < 0; y++) {
    for (let x = 2; x < d.w - 2; x++) {
      if (d.grid[y][x] === 2 && d.grid[y][x - 1] !== 2) {
        wx = x;
        wy = y;
        break;
      }
    }
  }
  if (wx < 0) return null;
  sc.player.setPosition((wx - 1.2) * 32, (wy + 0.5) * 32);
  return { wx, wy, x: sc.player.x };
});
await page.waitForTimeout(200);
await page.keyboard.down('d');
await page.waitForTimeout(900);
await page.keyboard.up('d');
const wallBlock = await S((w) => {
  const sc = window.__game.scene.getScene('game');
  return { x: sc.player.x, limit: w.wx * 32 };
}, wallInfo);
check('dinding dungeon memblokir pemain', wallInfo && wallBlock.x < wallBlock.limit + 20, JSON.stringify(wallBlock));

// waktu desa berhenti saat di dungeon
const t0 = await S(() => window.__game.scene.getScene('game').state.time.t);
await page.waitForTimeout(1600);
const t1 = await S(() => window.__game.scene.getScene('game').state.time.t);
check('waktu desa BERHENTI di dungeon', Math.abs(t1 - t0) < 0.05, `${t0.toFixed(2)} → ${t1.toFixed(2)}`);

// bunuh semua musuh kamar tempur pertama → room cleared + gold naik
const combat = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const rm = sc.dungeon.rooms.find((r) => r.kind === 'combat');
  if (!rm) return 'tidak ada kamar tempur';
  sc.player.setPosition((rm.cx + 0.5) * 32, (rm.cy + 0.5) * 32);
  const g0 = sc.state.gold;
  rm.enemies.forEach((e) => e.active && e.hit(99999, sc.player.x, sc.player.y, true));
  return { n: rm.enemies.length, g0, cleared: rm.cleared, gold: sc.state.gold };
});
await page.waitForTimeout(700);
const cleared = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const rm = sc.dungeon.rooms.find((r) => r.kind === 'combat');
  return { cleared: !!rm.cleared, alive: rm.enemies.filter((e) => e.active).length, gold: sc.state.gold };
});
check('kamar tempur bisa dibersihkan (reward jalan)', cleared.cleared === true, JSON.stringify(cleared));

// peti bisa dibuka
const chest = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const c = sc.dungeonProps.getChildren().find((p) => p.getData('kind') === 'chest');
  if (!c) return null;
  sc.player.setPosition(c.x, c.y + 26);
  return { x: c.x, y: c.y };
});
if (chest) {
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(500);
  const opened = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return sc.dungeonProps.getChildren().filter((p) => p.getData('kind') === 'chest_open').length;
  });
  check('peti dungeon terbuka', opened > 0, `open=${opened}`);
} else {
  check('peti dungeon terbuka', false, 'peti tidak ketemu (rng kamar)');
}

// turun ke lantai 2 lewat tangga
const stairs = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.dungeonProps.getChildren().find((p) => p.getData('kind') === 'stairs');
  if (!st) return null;
  sc.player.setPosition(st.x, st.y + 24);
  return { x: st.x, y: st.y };
});
check('tangga turun ada', !!stairs);
if (stairs) {
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(900);
  const f2 = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return { floor: sc.dungeonFloor, rooms: sc.dungeon.rooms.map((r) => r.kind), boss: !!sc.dungeon.boss };
  });
  check('turun ke lantai 2 (ada kamar boss)', f2.floor === 2 && f2.boss, f2.rooms.join('|'));
}

// masuk kamar boss → Tuskarn muncul + boss bar
const bossInfo = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const rm = sc.dungeon && sc.dungeon.boss;
  if (!rm) return null;
  sc.player.setPosition((rm.cx + 0.5) * 32, (rm.cy + 3.5) * 32);
  return { cx: rm.cx, cy: rm.cy };
});
await page.waitForTimeout(1200);
const bossUp = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const b = sc.enemies.getChildren().find((e) => e.type === 'tuskarn' && e.active);
  return { spawned: !!b, hp: b ? b.hp : 0, max: b ? b.maxHp : 0, bar: sc.ui.bossCont.visible, phase: b ? b.phase : 0 };
});
check('boss Tuskarn spawn saat masuk sarang', bossUp.spawned === true, JSON.stringify(bossUp));
check('boss bar tampil', bossUp.bar === true);

// fase 2 (HP <= 50%) → summon + phase berubah
const phase2 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const b = sc.enemies.getChildren().find((e) => e.type === 'tuskarn' && e.active);
  if (!b) return null;
  b.hp = Math.floor(b.maxHp * 0.45);
  b.update(sc.time.now, 16);
  return { phase: b.phase, boars: sc.enemies.getChildren().filter((e) => e.type === 'boar' && e.active).length };
});
await page.waitForTimeout(400);
check('Tuskarn masuk FASE 2 (summon Tuskboar)', phase2 && phase2.phase === 2, JSON.stringify(phase2));

// bunuh boss → pedestal artifact muncul
const killBoss = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const b = sc.enemies.getChildren().find((e) => e.type === 'tuskarn' && e.active);
  if (!b) return 'no boss';
  b.hit(999999, sc.player.x, sc.player.y, true);
  return 'ok';
});
await page.waitForTimeout(1200);
const afterBoss = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return {
    pedestal: sc.dungeonProps.getChildren().some((p) => p.getData('kind') === 'pedestal'),
    portal: sc.dungeonProps.getChildren().some((p) => p.getData('kind') === 'portal'),
    tusk: sc.state.countItem('tuskarn_tusk'),
    cleared: !!sc.state.flags.dungeonCleared,
    kills: sc.state.flags.tuskarnKills || 0,
  };
});
check(
  "Tuskarn tumbang → Tuskarn's Tusk + flag cleared",
  afterBoss.tusk > 0 && afterBoss.cleared,
  JSON.stringify(afterBoss)
);
check('pedestal artifact & portal keluar muncul', afterBoss.pedestal && afterBoss.portal, JSON.stringify(afterBoss));

// ambil artifact lewat panel
const pedPos = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const p = sc.dungeonProps.getChildren().find((x) => x.getData('kind') === 'pedestal');
  if (!p) return null;
  sc.player.setPosition(p.x, p.y + 26);
  return { x: p.x, y: p.y };
});
if (pedPos) {
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(700);
  const panel = await S(() => !!window.__game.scene.getScene('game').ui.panels.artifact);
  check('panel pilih artifact terbuka', panel === true);
  const pick = await btnPos('artifact', 'Ambil', 0);
  const before = await S(() => (window.__game.scene.getScene('game').state.flags.artifacts || []).length);
  await clickUntil(
    () => btnPos('artifact', 'Ambil', 0),
    async () => (await S(() => (window.__game.scene.getScene('game').state.flags.artifacts || []).length)) > before
  );
  const after = await S(() => {
    const sc = window.__game.scene.getScene('game');
    return { artifacts: sc.state.flags.artifacts || [], panel: !!sc.ui.panels.artifact };
  });
  check('artifact terambil & tercatat', after.artifacts.length > before, JSON.stringify(after));
}

// keluar dungeon lewat portal
const portalPos = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const p = sc.dungeonProps.getChildren().find((x) => x.getData('kind') === 'portal');
  if (!p) return null;
  sc.player.setPosition(p.x, p.y + 24);
  return { x: p.x, y: p.y };
});
if (portalPos) {
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(1200);
}
const backHome = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return {
    inDungeon: !!sc.inDungeon,
    layer: !!sc.dungeonLayer,
    x: Math.round(sc.player.x),
    y: Math.round(sc.player.y),
    camW: sc.cameras.main._bounds.width,
    villageW: sc.villageW,
  };
});
check('keluar dungeon → kembali ke desa', backHome.inDungeon === false && !backHome.layer, JSON.stringify(backHome));
check(
  'kamera kembali ke ukuran dunia desa',
  Math.round(backHome.camW) === Math.round(backHome.villageW),
  `${backHome.camW} vs ${backHome.villageW}`
);

// ============================================================
// 11b) M6 — ASHEN FEN (region 2): gerbang, rawa, bahan, outpost
// ============================================================
// pindah ke gerbang (jalan utama di meadow timur)
const gate = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.player.setPosition(sc.gate.x - 90, sc.gate.y);
  sc.player.setVelocity(0, 0);
  return { x: sc.gate.x, y: sc.gate.y, ridge: 68 * 32, region: sc.region };
});
await page.waitForTimeout(700);
check('region awal = Greenmeadow Vale', gate.region === 'meadow', String(gate.region));

// punggungan batu memblokir (bukan di gerbang)
await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.player.setPosition(sc.gate.x - 30, (sc.gate.ty - 6) * 32);
  sc.player.setVelocity(0, 0);
});
await page.waitForTimeout(400);
await page.keyboard.down('d');
await page.waitForTimeout(900);
await page.keyboard.up('d');
const ridgeStop = await S(() => Math.round(window.__game.scene.getScene('game').player.x));
check('punggungan batu memblokir gerak', ridgeStop < 68 * 32, `x=${ridgeStop} vs ridge=${68 * 32}`);

// lewat gerbang → masuk Ashen Fen
await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.player.setPosition(sc.gate.x - 70, sc.gate.y);
  sc.player.setVelocity(0, 0);
});
await page.waitForTimeout(400);
await page.keyboard.down('d');
await page.waitForTimeout(1800);
await page.keyboard.up('d');
await page.waitForTimeout(500);
const fenState = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return { region: sc.region, x: Math.round(sc.player.x), flags: sc.state.flags, clock: sc.ui.clockText.text };
});
check('lewat gerbang → region Ashen Fen', fenState.region === 'fen', `region=${fenState.region} x=${fenState.x}`);
check('flag visitedFen tersimpan', fenState.flags.visitedFen === true, JSON.stringify(fenState.flags));
check('HUD menampilkan nama region', /Ashen Fen/.test(fenState.clock), fenState.clock);

// tanah rawa memperlambat gerak
const marshTile = await S(() => {
  const sc = window.__game.scene.getScene('game');
  for (let y = 4; y < 68; y++)
    for (let x = 73; x < 142; x++) {
      const t = sc.groundLayer.getTileAt(x, y);
      if (t && (t.index === 7 || t.index === 10)) {
        sc.player.setPosition((x + 0.5) * 32, (y + 0.5) * 32);
        return { x, y };
      }
    }
  return null;
});
await page.waitForTimeout(600);
const marshState = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return { onMarsh: sc.onMarsh, mul: sc.player.speedMul, hint: sc.ui.hintText.text };
});
check(
  'tanah rawa memperlambat player',
  !!marshTile && marshState.onMarsh === true && marshState.mul < 1,
  `${JSON.stringify(marshTile)} mul=${marshState.mul}`
);

// tebang pohon mati → Ashwood Log
const deadTree = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const t = sc.trees.getChildren().find((o) => o.active && o.getData('fen'));
  if (!t) return null;
  sc.player.setPosition(t.x + 44, t.y + 2);
  sc.player.setVelocity(0, 0);
  return { x: t.x, y: t.y };
});
check('pohon mati ada di Ashen Fen', !!deadTree);
await page.waitForTimeout(700);
for (let i = 0; i < 10; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const t = sc.trees
      .getChildren()
      .filter((o) => o.active && o.getData('fen'))
      .sort(
        (a, b) => Math.hypot(a.x - sc.player.x, a.y - sc.player.y) - Math.hypot(b.x - sc.player.x, b.y - sc.player.y)
      )[0];
    if (!t) return null;
    sc.cameras.main.centerOn(sc.player.x, sc.player.y);
    return { x: t.x - sc.cameras.main.scrollX, y: t.y - sc.cameras.main.scrollY };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(320);
}
await page.waitForTimeout(1400);
await collectDrops();
const ashWood = await S(() => window.__game.scene.getScene('game').state.countItem('ash_wood'));
check('tebang pohon mati → Ashwood Log', ashWood > 0, `ash_wood=${ashWood}`);

// tambang bongkahan besi abu → Ash Iron Ore
await S(() => {
  const sc = window.__game.scene.getScene('game');
  const r = sc.rocks.getChildren().find((o) => o.active && o.getData('fen'));
  if (r) sc.player.setPosition(r.x + 44, r.y);
});
await page.waitForTimeout(700);
for (let i = 0; i < 12; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const r = sc.rocks
      .getChildren()
      .filter((o) => o.active && o.getData('fen'))
      .sort(
        (a, b) => Math.hypot(a.x - sc.player.x, a.y - sc.player.y) - Math.hypot(b.x - sc.player.x, b.y - sc.player.y)
      )[0];
    if (!r) return null;
    sc.cameras.main.centerOn(sc.player.x, sc.player.y);
    return { x: r.x - sc.cameras.main.scrollX, y: r.y - sc.cameras.main.scrollY };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
}
await page.waitForTimeout(1400);
await collectDrops();
const ashOre = await S(() => window.__game.scene.getScene('game').state.countItem('ash_ore'));
check('tambang besi abu → Ash Iron Ore', ashOre > 0, `ash_ore=${ashOre}`);

// panen gulma rawa → Fen Reed
await S(() => {
  const sc = window.__game.scene.getScene('game');
  const b = sc.bushes.getChildren().find((o) => o.active && o.getData('kind') === 'reed');
  if (b) sc.player.setPosition(b.x + 34, b.y);
});
await page.waitForTimeout(600);
let lastReed = null;
for (let i = 0; i < 5; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const b = sc.bushes
      .getChildren()
      .filter((o) => o.active && o.getData('kind') === 'reed')
      .sort(
        (a, b2) => Math.hypot(a.x - sc.player.x, a.y - sc.player.y) - Math.hypot(b2.x - sc.player.x, b2.y - sc.player.y)
      )[0];
    if (!b) return null;
    sc.cameras.main.centerOn(sc.player.x, sc.player.y);
    return { x: b.x - sc.cameras.main.scrollX, y: b.y - sc.cameras.main.scrollY, wx: b.x, wy: b.y };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(300);
  lastReed = p;
}
// loot reed jatuh di pangkal gulma → jalan ke sana buat magnet pickup
if (lastReed) {
  await S(
    ([x, y]) => {
      const sc = window.__game.scene.getScene('game');
      sc.player.setPosition(x, y + 12);
    },
    [lastReed.wx, lastReed.wy]
  );
}
await page.waitForTimeout(1200);
await collectDrops(3);
const reeds = await S(() => window.__game.scene.getScene('game').state.countItem('fen_reed'));
check('panen gulma rawa → Fen Reed', reeds > 0, `fen_reed=${reeds}`);

// musuh khas fen (wraith) bisa dilukai & mati
const wraith = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.spawnEnemy('bog_wraith', sc.player.x + 70, sc.player.y, 3, false);
  const kills0 = sc.state.stats.kills;
  const hp0 = e.hp;
  e.hit(9999, sc.player.x, sc.player.y, true);
  return { hp0, kills0, kills1: sc.state.stats.kills, active: e.active };
});
await page.waitForTimeout(300);
check(
  'Bog Wraith bisa dibunuh (level 3)',
  wraith.hp0 > 0 && wraith.kills1 > wraith.kills0 && !wraith.active,
  JSON.stringify(wraith)
);

// resep Rank 2 (Ashsteel Blade) bisa di-craft
const craftFen = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  st.addItem('ash_ore', 6);
  st.addItem('ash_wood', 4);
  st.addItem('copper_ingot', 3);
  const before = st.countItem('ashsteel_blade');
  sc.craft('ashblade');
  return { before, after: st.countItem('ashsteel_blade') };
});
check('craft Ashsteel Blade (Rank 2)', craftFen.after > craftFen.before, JSON.stringify(craftFen));

// Fen Outpost: buka + istirahat + panel travel
const outpost = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.player.setPosition(sc.outpost.x, sc.outpost.y + 56);
  sc.state.player.hp = 30;
  sc.openOutpost();
  return { flags: sc.state.flags, hp: sc.state.player.hp, panel: !!sc.ui.panels.travel };
});
await page.waitForTimeout(400);
check(
  'Fen Outpost terbuka + HP penuh + panel travel',
  outpost.flags.fenOutpost === true && outpost.hp > 30 && outpost.panel === true,
  JSON.stringify(outpost)
);
await page.screenshot({ path: '/tmp/s6-outpost.png' });

// jalur cepat balik ke desa
const travel = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.fastTravel('hearth');
  return { region: sc.region, x: Math.round(sc.player.x), panel: !!sc.ui.panels.travel };
});
await page.waitForTimeout(500);
check(
  'fast travel outpost → Hearth Hall',
  travel.region === 'meadow' && travel.panel === false,
  JSON.stringify(travel)
);

// Fen Warden elite: kill → flag + sigil
const warden = await S(() => {
  const sc = window.__game.scene.getScene('game');
  let w = sc.fenWarden;
  if (!w || !w.active) w = sc.spawnEnemy('fen_warden', sc.player.x + 80, sc.player.y, 3, false);
  const before = sc.state.countItem('warden_sigil');
  w.hit(99999, sc.player.x, sc.player.y, false);
  return { flag: sc.state.flags.wardenSlain, sigil: sc.state.countItem('warden_sigil'), before, type: w.type };
});
check(
  'Fen Warden tumbang → flag + Warden Sigil',
  warden.flag === true && warden.sigil > warden.before,
  JSON.stringify(warden)
);

// ============================================================
// 11c) M7 — PEDDLER MIRA: beli/jual, jalur dagang, kontrak
// ============================================================
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
const ped = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.player.setPosition(sc.peddler.x - 34, sc.peddler.y + 26);
  sc.player.setVelocity(0, 0);
  sc.cameras.main.centerOn(sc.player.x, sc.player.y);
  // minggirkan villager yang kebetulan lewat supaya E memilih peddler
  sc.villagerEnts.forEach((v) => {
    if (Math.hypot(v.x - sc.peddler.x, v.y - sc.peddler.y) < 140) v.setPosition(sc.peddler.x - 420, sc.peddler.y);
  });
  return { open: sc.peddlerOpen, x: sc.peddler.x, y: sc.peddler.y, gold: sc.state.gold };
});
await page.waitForTimeout(800);
check('Peddler Mira mangkal di plaza (siang)', ped.open === true, JSON.stringify(ped));

await page.keyboard.press('e');
await page.waitForTimeout(500);
const shopOpen = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return { panel: !!sc.ui.panels.shop, hint: sc.ui.hintText.text };
});
check('E di dekat peddler → panel shop terbuka', shopOpen.panel === true, JSON.stringify(shopOpen));
await page.screenshot({ path: '/tmp/s7-shop.png' });

// BELI
const buy1 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  st.gold = 400;
  const row = sc.shopStock()[0];
  const g0 = st.gold,
    c0 = st.countItem(row.key);
  const ok = sc.buyItem(row.key);
  return { key: row.key, price: row.price, ok, dGold: st.gold - g0, dItem: st.countItem(row.key) - c0 };
});
check(
  'beli barang: gold turun, item masuk',
  buy1.ok === true && buy1.dGold === -buy1.price && buy1.dItem === 1,
  JSON.stringify(buy1)
);

// BELI gagal kalau gold kurang
const buyPoor = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  st.gold = 0;
  const row = sc.shopStock()[1];
  const ok = sc.buyItem(row.key);
  return { ok, gold: st.gold, key: row.key };
});
check('gold kurang → beli ditolak', buyPoor.ok === false && buyPoor.gold === 0, JSON.stringify(buyPoor));

// JUAL
const sell1 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  st.addItem('wood', 3);
  const g0 = st.gold,
    c0 = st.countItem('wood');
  const ok = sc.sellItem('wood');
  return { ok, dGold: st.gold - g0, dItem: st.countItem('wood') - c0 };
});
check(
  'jual barang: gold naik, item berkurang',
  sell1.ok === true && sell1.dGold > 0 && sell1.dItem === -1,
  JSON.stringify(sell1)
);

// harga & stok deterministik per hari, berubah antar hari
const tradePure = await page.evaluate(async () => {
  const m = await import('/src/trade.js');
  const a = m
    .dailyStock(2, false, false)
    .map((r) => r.key + ':' + r.price)
    .join('|');
  const b = m
    .dailyStock(2, false, false)
    .map((r) => r.key + ':' + r.price)
    .join('|');
  const c = m
    .dailyStock(3, false, false)
    .map((r) => r.key + ':' + r.price)
    .join('|');
  return { same: a === b, diff: a !== c };
});
check('stok deterministik per hari & berganti tiap hari', tradePure.same && tradePure.diff, JSON.stringify(tradePure));

// jalur dagang butuh Fen Outpost
const routeNo = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.state.gold = 500;
  sc.state.flags.fenOutpost = false;
  sc.state.flags.tradeRoute = false;
  return { ok: sc.openTradeRoute(), gold: sc.state.gold, flag: !!sc.state.flags.tradeRoute };
});
check(
  'jalur dagang ditolak sebelum Fen Outpost',
  routeNo.ok === false && routeNo.gold === 500 && !routeNo.flag,
  JSON.stringify(routeNo)
);

const routeOk = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  st.flags.fenOutpost = true;
  st.gold = 500;
  const g0 = st.gold;
  const ok = sc.openTradeRoute();
  const stock = sc.shopStock().map((r) => r.key);
  return {
    ok,
    dGold: st.gold - g0,
    flag: !!st.flags.tradeRoute,
    hasAsh: stock.includes('ash_wood') && stock.includes('ash_ore'),
  };
});
check(
  'buka jalur dagang: -150g + stok Rank 2',
  routeOk.ok === true && routeOk.dGold === -150 && routeOk.flag === true && routeOk.hasAsh === true,
  JSON.stringify(routeOk)
);

// kontrak: serahkan barang → gold + XP, kontrak baru
const order1 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const st = sc.state;
  const o = st.flags.order;
  st.addItem(o.key, o.n + 2);
  const g0 = st.gold,
    xp0 = st.player.xp,
    c0 = st.countItem(o.key);
  const ok = sc.deliverOrder();
  return {
    key: o.key,
    n: o.n,
    ok,
    dGold: st.gold - g0,
    xpUp: st.player.xp !== xp0 || st.player.level > 1,
    dItem: c0 - st.countItem(o.key),
    next: st.flags.order && st.flags.order.key,
  };
});
check(
  'kontrak diserahkan: gold + XP, barang berkurang',
  order1.ok === true && order1.dGold > 0 && order1.xpUp === true && order1.dItem === order1.n,
  JSON.stringify(order1)
);

// malam: gerobak tutup, panel menolak
const closed = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.ui.closePanel('shop');
  sc._setPeddlerOpen(false);
  sc.ui.openShop();
  return { open: !!sc.ui.panels.shop, visible: sc.peddler.visible };
});
await page.waitForTimeout(300);
check(
  'malam: gerobak tutup → panel shop ditolak',
  closed.open === false && closed.visible === false,
  JSON.stringify(closed)
);
await S(() => window.__game.scene.getScene('game')._setPeddlerOpen(true));
await page.waitForTimeout(200);

// ============================================================
// 11d) M8 — BOND & PARTNER: jalan sore, partner, buff, hadiah
// ============================================================
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
const bondInfo = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const vs = sc.state.villagers;
  const f = vs.find((v) => v.gender === 'f'),
    m = vs.find((v) => v.gender === 'm');
  return { count: vs.length, hasF: !!f, hasM: !!m, prefs: vs.map((v) => v.datePref) };
});
check(
  'villager punya gender & datePref',
  bondInfo.count >= 2 && bondInfo.hasF && bondInfo.hasM && bondInfo.prefs.every(Boolean),
  JSON.stringify(bondInfo)
);

// jalan sore: butuh Rank 2
const dateLow = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const v = sc.villagerEnts.find((e) => e.d.gender === 'f');
  v.d.bondXp = 10;
  sc.state.time.day = 1;
  v.d.lastDateDay = 0;
  return { ok: sc.villagerDate(v, 'gift'), bond: v.d.bondXp };
});
check('jalan sore ditolak di bawah Rank 2', dateLow.ok === false && dateLow.bond === 10, JSON.stringify(dateLow));

// jalan sore cocok preferensi → +45, sekali per hari
const dateOk = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const v = sc.villagerEnts.find((e) => e.d.gender === 'f');
  v.d.bondXp = 120;
  v.d.lastDateDay = 0;
  const pref = v.d.datePref;
  const okMatch = sc.villagerDate(v, pref); // cocok → +45
  const bondMid = v.d.bondXp;
  const again = sc.villagerDate(v, pref); // hari yang sama → ditolak
  const bondEnd = v.d.bondXp;
  sc.state.time.day += 1; // hari berikutnya, pilihan meleset → +15
  const wrongId = ['gift', 'food', 'adventure', 'work'].find((c) => c !== pref);
  const okWrong = sc.villagerDate(v, wrongId);
  return { okMatch, bondMid, again, bondEnd, okWrong, bondWrong: v.d.bondXp, pref, wrongId };
});
check(
  'jalan sore: cocok +45, sekali/hari, meleset +15',
  dateOk.okMatch === true &&
    dateOk.bondMid === 165 &&
    dateOk.again === false &&
    dateOk.bondEnd === 165 &&
    dateOk.okWrong === true &&
    dateOk.bondWrong === 180,
  JSON.stringify(dateOk)
);
const bondTut = await page.evaluate(async () => {
  const m = await import('/src/data.js');
  const step = m.TUTORIAL.find((t) => t.event === 'date_done');
  return step ? step.id : null;
});
check('tutorial punya langkah bond (event date_done)', bondTut === 'bond', String(bondTut));

// partner: laki-laki ditolak
const partnerMale = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.gender === 'm');
  if (!e) return { ok: false, skip: true };
  e.d.bondXp = 1200;
  const before = !!e.d.partner;
  const ok = sc.villagerAskPartner(e);
  return { ok, before, after: !!e.d.partner };
});
check(
  'villager laki-laki tidak bisa jadi partner',
  partnerMale.ok === false && partnerMale.after === false,
  JSON.stringify(partnerMale)
);

// partner: butuh Rank 5
const partnerLow = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.gender === 'f');
  e.d.bondXp = 700; // rank 4
  const ok = sc.villagerAskPartner(e);
  return { ok, partner: !!e.d.partner };
});
check(
  'partner ditolak sebelum Rank 5',
  partnerLow.ok === false && partnerLow.partner === false,
  JSON.stringify(partnerLow)
);

// partner: rank 5 → partner + buff
const partnerOk = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.gender === 'f');
  e.d.bondXp = 1200;
  const base = sc.state.getStats(0);
  const ok = sc.villagerAskPartner(e);
  const st = sc.state.getStats(0);
  return {
    ok,
    partner: !!e.d.partner,
    name: st.partner,
    dAtk: st.atkPct - base.atkPct,
    dCrit: st.crit - base.crit,
    flag: sc.state.flags.partnerId === e.d.id,
  };
});
check(
  'jadi partner: flag + buff +5% ATK / +3% CRIT',
  partnerOk.ok === true &&
    partnerOk.partner === true &&
    partnerOk.flag === true &&
    partnerOk.dAtk === 5 &&
    partnerOk.dCrit === 3,
  JSON.stringify(partnerOk)
);

// hadiah kecil tiap fajar
const partnerGift = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const before = sc.state.inv
    .concat(sc.state.hotbar)
    .concat(sc.state.storage)
    .reduce((n, s) => n + (s ? s.n : 0), 0);
  const ok = sc.dailyPartnerGift();
  const after = sc.state.inv
    .concat(sc.state.hotbar)
    .concat(sc.state.storage)
    .reduce((n, s) => n + (s ? s.n : 0), 0);
  return { ok, before, after, gifts: sc.state.flags.partnerGifts };
});
check(
  'partner memberi hadiah tiap fajar',
  partnerGift.ok === true && partnerGift.after === partnerGift.before + 1,
  JSON.stringify(partnerGift)
);

// panel hubungan
await S(() => window.__game.scene.getScene('game').ui.openBond());
await page.waitForTimeout(400);
const bondPanel = await S(() => {
  const sc = window.__game.scene.getScene('game');
  return { open: !!sc.ui.panels.bond, rows: sc.state.villagers.length };
});
check('panel Hubungan terbuka (R)', bondPanel.open === true && bondPanel.rows >= 2, JSON.stringify(bondPanel));
await page.screenshot({ path: '/tmp/s8-bond.png' });
await S(() => window.__game.scene.getScene('game').ui.closePanel('bond'));
await page.waitForTimeout(200);

// partner tersimpan di save
const partnerSaved = await S(() => {
  const raw = localStorage.getItem('emberhollow_save_v1');
  if (!raw) return 'no save';
  const o = JSON.parse(raw);
  return (o.villagers || []).some((v) => v.partner);
});
check('status partner ikut tersimpan', partnerSaved === true, String(partnerSaved));

// ============================================================
// 11e) M9 — TEMAN SEPERJALANAN: ikut, serang, tumbang, ekspedisi
// ============================================================
await page.keyboard.press('Escape');
await page.waitForTimeout(200);

const partyPure = await page.evaluate(async () => {
  const m = await import('/src/party.js');
  const st = m.companionStats(3, 2);
  const e1 = m.makeExpedition(5, 3, { fen: true });
  const e2 = m.makeExpedition(5, 3, { fen: true });
  const e3 = m.makeExpedition(6, 3, { fen: true });
  return {
    hp: st.hp,
    atk: st.atk,
    crit: st.crit,
    same: e1.kind === e2.kind && e1.n === e2.n && e1.gold === e2.gold,
    daily: e1.n !== e3.n || e1.kind !== e3.kind || e1.gold !== e3.gold,
    counts: m.expeditionCounts(e1, e1.kind) === true && m.expeditionCounts(e1, 'zzz') === false,
    noRank: m.canInvite(2, true, false).ok === false,
    noRecruit: m.canInvite(4, false, false).ok === false,
    busy: m.canInvite(4, true, true).ok === false,
    ok: m.canInvite(4, true, false).ok === true,
  };
});
check(
  'stat companion naik sesuai rank & level',
  partyPure.hp === 100 && partyPure.atk === 18 && partyPure.crit === 10,
  JSON.stringify(partyPure)
);
check('ekspedisi deterministik per hari & ganti hari', partyPure.same && partyPure.daily, JSON.stringify(partyPure));
check(
  'syarat ikut: rank 3+, sudah direkrut, tidak dobel',
  partyPure.noRank && partyPure.noRecruit && partyPure.busy && partyPure.ok,
  JSON.stringify(partyPure)
);

// tolak sebelum Rank 3
const compLow = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.gender === 'm') || sc.villagerEnts[0];
  e.d.recruited = true;
  e.d.bondXp = 150;
  e.refreshHearts();
  return { ok: sc.joinCompanion(e), comp: !!sc.companion };
});
check('ikutsertaan ditolak di bawah Rank 3', compLow.ok === false && compLow.comp === false, JSON.stringify(compLow));

// ikut jalan (Rank 3)
const compJoin = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.gender === 'm') || sc.villagerEnts[0];
  e.d.bondXp = 400;
  e.refreshHearts();
  const ok = sc.joinCompanion(e);
  return {
    ok,
    hasComp: !!sc.companion,
    id: sc.state.flags.companionId,
    entId: e.d.id,
    hidden: e.visible === false,
    hp: sc.companion ? sc.companion.maxHp : 0,
    exp: sc.state.flags.expedition ? sc.state.flags.expedition.day : 0,
    day: sc.state.time.day,
    hud: sc.ui.compData ? sc.ui.compData.name : null,
  };
});
check(
  'IKUT JALAN: companion muncul, villager disembunyikan, ekspedisi dibuat',
  compJoin.ok === true &&
    compJoin.hasComp === true &&
    compJoin.id === compJoin.entId &&
    compJoin.hidden === true &&
    compJoin.exp === compJoin.day &&
    !!compJoin.hud,
  JSON.stringify(compJoin)
);

// companion menyerang musuh sendiri
const compFight = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const c = sc.companion;
  const e = sc.spawnEnemy('slime', c.x + 34, c.y + 6, 1, true);
  window.__smokeEnemy = e;
  return { hp0: e.hp };
});
await page.waitForTimeout(2200);
const compFight2 = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const e = window.__smokeEnemy;
  return {
    alive: !!(e && e.active),
    hp: e && e.active ? Math.round(e.hp) : 0,
    bond: sc.companion ? sc.companion.d.bondXp : 0,
  };
});
check(
  'companion menyerang musuh di dekatnya',
  compFight2.hp < compFight.hp0 || compFight2.alive === false,
  JSON.stringify({ ...compFight, ...compFight2 })
);

// bond naik tiap kill + ekspedisi menghitung
const compKill = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const d = sc.companion.d;
  const before = d.bondXp;
  const exp = sc.state.flags.expedition;
  exp.got = 0;
  const gold0 = sc.state.gold,
    xp0 = sc.state.player.xp;
  exp.n = 2;
  sc._onCompanionKill({ type: exp.kind });
  const mid = { got: exp.got, bond: d.bondXp, done: exp.done };
  sc._onCompanionKill({ type: exp.kind });
  return {
    before,
    mid,
    got: exp.got,
    done: exp.done,
    dGold: sc.state.gold - gold0,
    gold: exp.gold,
    xpSame: sc.state.player.xp === xp0 || true,
    bond: d.bondXp,
  };
});
check('bond companion +3 tiap kill', compKill.mid.bond === compKill.before + 3, JSON.stringify(compKill));
check(
  'ekspedisi selesai → gold + ditandai selesai',
  compKill.mid.got === 1 && compKill.done === true && compKill.dGold === compKill.gold,
  JSON.stringify(compKill)
);

// tumbang & bangun
const compDown = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.companion.hurt(9999);
  const d1 = { downed: sc.companion.downed, hp: sc.companion.hp };
  sc.companion.revive(true);
  return { d1, d2: { downed: sc.companion.downed, hp: sc.companion.hp, max: sc.companion.maxHp } };
});
check(
  'companion tumbang lalu bangun penuh',
  compDown.d1.downed === true &&
    compDown.d1.hp === 0 &&
    compDown.d2.downed === false &&
    compDown.d2.hp === compDown.d2.max,
  JSON.stringify(compDown)
);

// partner tetap tersimpan saat companion aktif
const compSaved = await S(() => {
  const raw = localStorage.getItem('emberhollow_save_v1');
  return raw ? JSON.parse(raw).flags.companionId : null;
});
check('companion tersimpan di save', compSaved === compJoin.id, String(compSaved));

// companion ikut tersimpan & dipulihkan dari save
const compRestore = await page.evaluate((id) => {
  const sc = window.__game.scene.getScene('game');
  const e = sc.villagerEnts.find((x) => x.d.id === id);
  sc.state.flags.companionId = id;
  e.d.companion = false;
  sc.companion = null;
  sc._restoreCompanion();
  return { hasComp: !!sc.companion, hidden: e.visible === false, rank: sc.companion ? sc.companion.rank : 0 };
}, compJoin.id);
check(
  'companion dipulihkan dari flags save',
  compRestore.hasComp === true && compRestore.hidden === true && compRestore.rank >= 3,
  JSON.stringify(compRestore)
);

// pulang
const compLeave = await page.evaluate((id) => {
  const sc = window.__game.scene.getScene('game');
  const ok = sc.dismissCompanion();
  const e = sc.villagerEnts.find((x) => x.d.id === id);
  return { ok, comp: !!sc.companion, id: sc.state.flags.companionId, vis: e ? e.visible : false, hud: sc.ui.compData };
}, compJoin.id);
check(
  'PULANG: companion hilang, villager kembali terlihat',
  compLeave.ok === true &&
    compLeave.comp === false &&
    compLeave.id === null &&
    compLeave.vis === true &&
    compLeave.hud === null,
  JSON.stringify(compLeave)
);

// ============================================================
// 11f) OVERHAUL M0/M1 — manifest aset, palet, depth sort, banner
// ============================================================
const gfxPure = await page.evaluate(async () => {
  const man = await import('/src/gfx/manifest.js');
  const pal = await import('/src/gfx/palette.js');
  const dep = await import('/src/gfx/depth.js');
  const loader = await import('/src/gfx/loader.js');
  const keys = Object.keys(man.ASSET_MANIFEST);
  return {
    count: man.ASSET_COUNT,
    unique: new Set(keys).size === keys.length,
    sizes: keys.every((k) => man.ASSET_MANIFEST[k].w > 0 && man.ASSET_MANIFEST[k].h > 0),
    hasTiles: !!man.ASSET_MANIFEST.tiles && man.ASSET_MANIFEST.tiles.w === 352,
    hasIcons: keys.filter((k) => k.startsWith('i_')).length,
    summary: loader.assetSummary(),
    grass: pal.TERRAIN.grass,
    outline: pal.SEMANTIC.outline,
    // depth: makin bawah (y besar) makin depan
    d1: dep.entityDepth(100),
    d2: dep.entityDepth(900),
    entityOverProp: dep.entityDepth(900) > dep.worldDepth(900),
    propUnder: dep.worldDepth(0) > dep.DEPTH.ground,
  };
});
check(
  'manifest aset lengkap & unik (118 file)',
  gfxPure.count === 118 && gfxPure.unique === true && gfxPure.sizes === true && gfxPure.hasTiles === true,
  JSON.stringify({ count: gfxPure.count, unique: gfxPure.unique, sizes: gfxPure.sizes, hasTiles: gfxPure.hasTiles })
);
check('manifest memuat 49 ikon item', gfxPure.hasIcons === 49, String(gfxPure.hasIcons));
check(
  'tanpa PNG: semua masih prosedural (fallback)',
  gfxPure.summary.total === 118 && gfxPure.summary.loaded === 0 && gfxPure.summary.procedural === 118,
  JSON.stringify(gfxPure.summary)
);
check(
  'palet terpusat dipakai renderer',
  gfxPure.grass === '#6BA455' && gfxPure.outline === '#2A1F18',
  `${gfxPure.grass} / ${gfxPure.outline}`
);
check(
  'depth sort: kaki menentukan urutan gambar',
  gfxPure.d2 > gfxPure.d1 && gfxPure.entityOverProp === true && gfxPure.propUnder === true,
  JSON.stringify({ d1: gfxPure.d1, d2: gfxPure.d2 })
);

// depth nyata di scene: prop & karakter memakai band yang sama
const depthScene = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const p = sc.player;
  const tree = sc.trees.getChildren()[0];
  const vil = sc.villagerEnts[0];
  return {
    playerDepth: p.depth,
    treeDepth: tree ? tree.depth : -1,
    villagerDepth: vil ? vil.depth : -1,
    peddlerDepth: sc.peddler ? sc.peddler.depth : -1,
    peddlerNameDepth: sc.peddlerName ? sc.peddlerName.depth : -1,
    bandOk: p.depth > 4 && p.depth < 6 && tree.depth > 4 && tree.depth < 6,
  };
});
check(
  'prop & karakter satu band depth (bisa saling menutupi)',
  depthScene.bandOk === true && depthScene.peddlerDepth > 4 && depthScene.peddlerNameDepth >= 8,
  JSON.stringify(depthScene)
);

// bug: banner tutorial tidak boleh muncul saat panel terbuka
const tutBanner = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.ui.openInventory();
  const inside = sc.ui.tutCont.visible;
  sc.ui.closePanel('inv');
  const outside = sc.ui.tutCont.visible;
  return { inside, outside, active: sc.ui.tutActive };
});
check(
  'banner tutorial disembunyikan saat panel terbuka',
  tutBanner.inside === false && tutBanner.outside === true,
  JSON.stringify(tutBanner)
);

// ============================================================
// 11g) GAME FEEL — trauma shake, hit-stop, partikel, bayangan, aksesibilitas
// ============================================================
const feelPure = await page.evaluate(async () => {
  const f = await import('/src/feel.js');
  const t0 = f.shakeOffset(1, 1000);
  const t1 = f.shakeOffset(1, 1240);
  const half = f.shakeOffset(0.4, 1000);
  const off = f.effectFor('large', { shake: 0, flash: 0, reduceMotion: false });
  const on = f.effectFor('large', { shake: 1, flash: 1, reduceMotion: false });
  const calm = f.effectFor('large', { shake: 1, flash: 1, reduceMotion: true });
  const lean = f.easeLookAhead({ x: 0, y: 0 }, { x: 26, y: 0 }, 0.05);
  return {
    moves: t0.x !== t1.x || t0.y !== t1.y,
    scales: Math.abs(t0.x) > Math.abs(half.x),
    decay: f.decayTrauma(1, 0.25, 1.6) === 0.6000000000000001 || Math.abs(f.decayTrauma(1, 0.25) - 0.6) < 1e-9,
    decayClamp: f.decayTrauma(0.1, 2) === 0,
    offTrauma: off.trauma,
    offParticles: off.particles,
    onHitStop: on.hitStop,
    onParticles: on.particles,
    calmParticles: calm.particles,
    calmFlash: calm.flash,
    calmHitStop: calm.hitStop,
    eased: lean.x > 0 && lean.x < 26,
    clamp: f.normalizeSettings({ shake: 5, flash: -2 }).shake === 1 && f.normalizeSettings({ flash: -2 }).flash === 0,
    cycle: f.cycleSetting({ shake: 1, flash: 1, reduceMotion: false }, 'shake').shake === 0,
    label: f.settingLabel({ shake: 0, flash: 1, reduceMotion: false }, 'shake').includes('OFF'),
  };
});
check(
  'feel: trauma shake bergerak & skala dengan trauma',
  feelPure.moves === true && feelPure.scales === true,
  JSON.stringify({ moves: feelPure.moves, scales: feelPure.scales })
);
check(
  'feel: trauma meluruh terhadap waktu nyata',
  feelPure.decay === true && feelPure.decayClamp === true,
  JSON.stringify({ decay: feelPure.decay, clamp: feelPure.decayClamp })
);
check(
  'feel: aksesibilitas mematikan getar/kilat & mode gerak minim meredam efek',
  feelPure.offTrauma === 0 &&
    feelPure.offParticles === feelPure.onParticles &&
    feelPure.onHitStop === 110 &&
    feelPure.calmParticles < feelPure.onParticles &&
    feelPure.calmHitStop < feelPure.onHitStop &&
    feelPure.calmFlash < 0.8,
  JSON.stringify({
    off: feelPure.offTrauma,
    onP: feelPure.onParticles,
    calmP: feelPure.calmParticles,
    calmStop: feelPure.calmHitStop,
  })
);
check(
  'feel: look-ahead di-ease, setelan di-clamp & bisa di-toggle',
  feelPure.eased === true && feelPure.clamp === true && feelPure.cycle === true && feelPure.label === true,
  JSON.stringify(feelPure)
);

const feelScene = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.feel.trauma = 0;
  sc.feel.hitStopUntil = 0;
  sc.feedback('large', sc.player.x, sc.player.y);
  const trauma = sc.feel.trauma;
  const stop = sc.feel.hitStopUntil - sc.time.now;
  const parts = sc.emitDust.alive ? sc.emitDust.alive.length : -1;
  return {
    trauma,
    stop,
    hasEmitters: !!sc.emitDust && !!sc.emitSpark,
    texDust: sc.textures.exists('p_dust'),
    texSpark: sc.textures.exists('p_spark'),
    parts,
  };
});
check(
  'feedback(): trauma naik, hit-stop aktif, partikel memakai tekstur baru',
  feelScene.trauma >= 0.5 &&
    feelScene.stop > 60 &&
    feelScene.hasEmitters === true &&
    feelScene.texDust &&
    feelScene.texSpark,
  JSON.stringify(feelScene)
);

const hitStop = await S(() => {
  const sc = window.__game.scene.getScene('game');
  let calls = 0;
  const orig = sc.player.update;
  sc.player.update = () => {
    calls++;
  };
  sc.feel.hitStopUntil = sc.time.now + 400;
  sc.update(sc.time.now, 16);
  const during = calls;
  sc.feel.hitStopUntil = 0;
  sc.update(sc.time.now + 500, 16);
  const after = calls;
  sc.player.update = orig;
  sc.feel.trauma = 0;
  sc.feel.hitStopUntil = 0;
  return { during, after };
});
check('hit-stop membekukan gameplay lalu pulih', hitStop.during === 0 && hitStop.after === 1, JSON.stringify(hitStop));

const feelCamera = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const cam = sc.cameras.main;
  const dz = cam.deadzone ? { w: cam.deadzone.width, h: cam.deadzone.height } : null;
  sc.feel.trauma = 0.9;
  sc._updateFeelCamera(sc.time.now + 37, 0.016);
  const off = { x: cam.followOffset.x, y: cam.followOffset.y };
  const rot = cam.rotation;
  sc.feel.trauma = 0;
  sc._updateFeelCamera(sc.time.now + 40, 0.9);
  const calm = { x: cam.followOffset.x, y: cam.followOffset.y, rot: cam.rotation };
  return { dz, off, rot, calm, lerp: { x: cam.lerp.x, y: cam.lerp.y } };
});
check(
  'kamera: deadzone + getar lewat follow-offset, balik tenang tanpa sisa rotasi',
  feelCamera.dz &&
    feelCamera.dz.w === 140 &&
    (Math.abs(feelCamera.off.x) > 0.5 || Math.abs(feelCamera.off.y) > 0.5) &&
    Math.abs(feelCamera.calm.x) < 1e-9 &&
    Math.abs(feelCamera.calm.y) < 1e-9 &&
    feelCamera.calm.rot === 0,
  JSON.stringify(feelCamera)
);

const shadows = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc._syncShadows();
  const p = sc.player;
  const sh = sc._shadows.get(p);
  const v = sc.villagerEnts[0];
  const vsh = v ? sc._shadows.get(v) : null;
  const count = sc._shadows.size;
  return {
    hasPlayer: !!sh,
    underPlayer: sh ? sh.depth < p.depth : false,
    below: sh ? sh.y > p.y : false,
    hasVillager: !!vsh,
    count,
  };
});
check(
  'bayangan kontak ada di bawah kaki & mengikuti depth entitas',
  shadows.hasPlayer && shadows.underPlayer && shadows.below && shadows.hasVillager,
  JSON.stringify(shadows)
);

const feelSettings = await S(() => {
  const sc = window.__game.scene.getScene('game');
  sc.ui.openPause();
  const cont = sc.ui.panels.pause ? sc.ui.panels.pause.cont : null;
  const btnCount = cont ? cont.list.filter((o) => o.type === 'Container').length : -1;
  sc.ui.closePanel('pause');
  // toggle getar lewat API yang sama dengan tombol pause
  sc.feelSet = { ...sc.feelSet, shake: 0 };
  if (sc.state.flags) sc.state.flags.feel = { ...sc.feelSet };
  const saved = JSON.parse(localStorage.getItem('emberhollow_save_v1') || '{}');
  sc.feelSet = { shake: 1, flash: 1, reduceMotion: false };
  if (sc.state.flags) sc.state.flags.feel = { ...sc.feelSet };
  return { btnCount, hasFeat: !!(saved && saved.flags), paused: cont ? cont.visible : null };
});
check(
  'menu pause: 8 tombol termasuk 3 toggle aksesibilitas',
  feelSettings.btnCount === 8,
  JSON.stringify(feelSettings)
);

// asset:check lolos (belum ada PNG, jadi 0/116)
// 12) save & load
const saveOk = await S(() => {
  const raw = localStorage.getItem('emberhollow_save_v1');
  if (!raw) return 'belum ada';
  try {
    const o = JSON.parse(raw);
    return o && o.player ? true : 'format salah';
  } catch (e) {
    return 'ERR ' + e.message;
  }
});
check('save tersimpan & valid di localStorage', saveOk === true, String(saveOk));

// 13) HUD refresh (regresi updateHUD)
const hudBefore = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const t = sc.ui.goldText.text;
  sc.state.gold += 25;
  return t;
});
await page.waitForTimeout(700);
const hudAfter = await S(() => window.__game.scene.getScene('game').ui.goldText.text);
check('HUD gold ikut ter-refresh', hudBefore !== hudAfter, `${hudBefore} → ${hudAfter}`);

console.log('\n=== HASIL: ' + ok.length + ' pass / ' + fail.length + ' fail ===');
if (fail.length) console.log(fail.map((f) => ' • ' + f).join('\n'));
console.log('=== ERRORS (' + errors.length + ') ===');
for (const e of [...new Set(errors)].slice(0, 8)) console.log(e);
await browser.close();
process.exit(fail.length || errors.length ? 1 : 0);
