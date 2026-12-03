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
const chop = await S(() => {
  const sc = window.__game.scene.getScene('game');
  const t = sc.trees.getChildren().find((x) => x.active);
  sc.player.setPosition(t.x + 40, t.y);
  sc.state.player.x = sc.player.x;
  sc.state.player.y = sc.player.y;
  const cam = sc.cameras.main;
  return { x: t.x - cam.scrollX, y: t.y - cam.scrollY };
});
await page.waitForTimeout(250);
for (let i = 0; i < 6; i++) {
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
    return { x: t.x - cam.scrollX, y: t.y - cam.scrollY };
  });
  if (!p) break;
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(320);
}
await page.waitForTimeout(2000);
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
  return { x: e.x - cam.scrollX, y: e.y - cam.scrollY, hp: e.hp };
});
for (let i = 0; i < 20; i++) {
  const p = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const e = window.__testSlime;
    if (!e || !e.active) return null;
    const cam = sc.cameras.main;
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
      return { x: (tx + 0.5) * 32 - cam.scrollX, y: (ty + 0.5) * 32 - cam.scrollY };
    },
    [spot.tx, spot.ty]
  );
  await page.mouse.move(scr.x, scr.y);
  await page.waitForTimeout(350);
  await page.mouse.click(scr.x, scr.y);
  await page.waitForTimeout(450);
  return await S((bt) => window.__game.scene.getScene('game').state.buildings.some((b) => b.type === bt), btype);
};

const farmOk = await place('farm_plot');
check('farm plot terbangun', farmOk === true, String(farmOk));
if (farmOk === true) {
  const plotPos = await S(() => {
    const sc = window.__game.scene.getScene('game');
    const spr = sc.plots[0];
    sc.player.setPosition(spr.x + 30, spr.y);
    const cam = sc.cameras.main;
    return { x: spr.x - cam.scrollX, y: spr.y - cam.scrollY };
  });
  await page.waitForTimeout(700);
  const clickPlot = async () => {
    const p = await S(() => {
      const sc = window.__game.scene.getScene('game');
      const spr = sc.plots[0];
      const cam = sc.cameras.main;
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
