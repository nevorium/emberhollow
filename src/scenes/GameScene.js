// ============================================================
// GameScene.js — pengikat utama: movement bebas, combat, gather,
// farming, villager, siklus hari & siege malam, save/load.
// ============================================================
import Phaser from 'phaser';
import { makeTextures } from '../gfx.js';
import { preloadAssets } from '../gfx/loader.js';
import { sfx } from '../sfx.js';
import { GameState, saveGame, loadSave, applyStarterKit } from '../state.js';
import {
  ITEMS,
  RECIPES,
  BUILDINGS,
  ENEMIES,
  TILE,
  GID,
  MAP_W,
  MAP_H,
  JOBS,
  GIFTS,
  DIALOG,
  NAMES,
  genSettlerName,
  genLeaderName,
  DAY_LEN,
  PHASES,
  REGIONS,
  regionIdAtPixel,
  FEN_X0,
  PEDDLER,
  DATE_PREFS,
  DATE_CHOICES,
  DATE_MIN_RANK,
  PARTNER_RANK,
} from '../data.js';
import { entityDepth, worldDepth } from '../gfx/depth.js';
import { effectFor, decayTrauma, shakeOffset, normalizeSettings, FEEL_DEFAULTS } from '../feel.js';
import { Companion } from '../companion.js';
import { COMPANION, canInvite, makeExpedition, expeditionCounts, companionStats } from '../party.js';
import { buildWorld, restoreBuildings, placeBuildingSprite, updateCropSprite, canPlace } from '../world.js';
import { Player, Enemy, Villager, Drop, bondRank, BOND_THRESHOLDS } from '../entities.js';
import { UI } from '../ui.js';
import { Tutorial } from '../tutorial.js';
import { DGID, ROOM_LABEL } from '../dungeon.js';
import { dailyStock, sellPrice, makeOrder, ROUTE_COST } from '../trade.js';
import {
  buildFloor,
  teardownDungeon,
  purgeDungeonColliders,
  updateDungeon,
  interactProp,
  roomCleared,
  openChest,
} from '../dungeon-runtime.js';

const REACH = 46;
const DUNGEON_PROP_KINDS = new Set([
  'portal',
  'stairs',
  'chest',
  'vein',
  'dungeon_bush',
  'shrine',
  'cage',
  'hen',
  'rune',
  'pedestal',
]);

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  init(data) {
    this.mode = (data && data.mode) || 'new';
  }

  preload() {
    // PNG di assets/ (kalau ada) — key yang belum ada tetap prosedural
    preloadAssets(this);
  }

  create() {
    makeTextures(this);
    sfx.unlock(this);

    this.state = new GameState();
    if (this.mode === 'load') {
      const raw = loadSave();
      if (raw) this.state.deserialize(raw);
      else applyStarterKit(this.state);
    } else {
      applyStarterKit(this.state);
    }

    // ---------- world ----------
    this.plots = [];
    const { cx, cy } = buildWorld(this, this.state);
    restoreBuildings(this, this.state);

    // ---------- player ----------
    const px = this.hearth.x + 60,
      py = this.hearth.y + 80;
    if (this.mode === 'new' || !this.state.player.x) {
      this.state.player.x = px;
      this.state.player.y = py;
    }
    this.player = new Player(this, this.state.player.x, this.state.player.y);
    this.physics.add.collider(this.player, this.groundLayer);
    this.physics.add.collider(this.player, this.trees);
    this.physics.add.collider(this.player, this.rocks);
    this.physics.add.collider(this.player, this.solids);

    // tangan (senjata)
    this.hand = this.add.image(this.player.x + 10, this.player.y, 'hand_sword').setDepth(8);
    this.swingFx = this.add.image(this.player.x, this.player.y, 'swing').setDepth(8).setVisible(false).setAlpha(0.9);

    // ---------- groups ----------
    this.enemies = this.add.group();
    this.dropsGroup = this.add.group();
    this.physics.add.overlap(this.player, this.enemies, (p, e) => this._touchEnemy(e));

    // ---------- villagers ----------
    this.villagerEnts = [];
    this.companion = null;
    if (this.mode === 'new' || this.state.villagers.length === 0) {
      // 2 wanderer awal di plaza
      for (let i = 0; i < 2; i++) {
        const rng = () => Math.random();
        // desa awal selalu campuran: 1 perempuan (bisa didekati) + 1 laki-laki
        const gender = i === 0 ? 'f' : 'm';
        const n = genSettlerName(rng, gender);
        const prefs = this._randomPrefs();
        const texIdx = gender === 'f' ? 1 : 0;
        this._addVillager({
          id: `w${Date.now()}_${i}`,
          name: n.name,
          gender: n.gender,
          species: 'settler',
          job: 'none',
          bondXp: 0,
          recruited: false,
          prefs,
          x: this.hearth.x + (i === 0 ? -70 : 70),
          y: this.hearth.y + 40 + i * 30,
          tex: `vill_${texIdx}`,
          portrait: `portrait_${texIdx}`,
          lastComplimentDay: 0,
          lastDateDay: 0,
          lastLine: DIALOG.recruit,
        });
      }
    } else {
      for (const d of this.state.villagers) this._addVillager(d);
    }

    // ---------- UI & tutorial ----------
    this.ui = new UI(this, this.state);
    this.tutorial = new Tutorial(this, this.state, this.ui);
    this._applyHandTexture();

    // ---------- kamera & malam ----------
    this.cameras.main.setBounds(0, 0, this.mapW, this.mapH);
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.roundPixels = true;
    // deadzone: player bebas bergerak sedikit sebelum kamera ikut (skill camera-systems)
    this.cameras.main.setDeadzone(140, 90);

    // ---------- game feel (trauma shake, hit-stop, partikel, flash) ----------
    this.feel = { trauma: 0, hitStopUntil: 0 };
    this._shadows = new Map();
    this.feelSet = normalizeSettings(this.state.flags && this.state.flags.feel);
    this.emitDust = this.add
      .particles(0, 0, 'p_dust', {
        lifespan: { min: 320, max: 560 },
        speed: { min: 26, max: 96 },
        scale: { start: 1.2, end: 0.1 },
        alpha: { start: 0.95, end: 0 },
        gravityY: -22,
        rotate: { min: -90, max: 90 },
        emitting: false,
      })
      .setDepth(7.5);
    this.emitSpark = this.add
      .particles(0, 0, 'p_spark', {
        lifespan: { min: 200, max: 380 },
        speed: { min: 90, max: 240 },
        scale: { start: 1.3, end: 0 },
        alpha: { start: 1, end: 0 },
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(7.6);
    this.dark = this.add.image(0, 0, 'dark').setScrollFactor(0).setDepth(90).setDisplaySize(1700, 1000);
    // suasana per fase (fajar/siang/senja/malam) — tint layar penuh, tidak menutupi gameplay
    this.phaseTint = this.add
      .rectangle(0, 0, 960, 540, 0xffffff, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(91)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);

    // ---------- state runtime ----------
    this._canPlacePub = (type, tx, ty) => canPlace(this, type, tx, ty); // untuk test/debug
    this.placement = null;
    this.raidActive = false;
    this.peaceTarget = null;
    this.lastPhase = this.state.phase().id;
    this.ambientT = 10000;
    this.autosaveT = 30000;
    this.dead = false;
    this.queenSpawned = false;
    this.cropCheckT = 0;

    // ---------- dungeon (M4) ----------
    this.villageW = this.mapW;
    this.villageH = this.mapH;
    this.inDungeon = false;
    this.dungeonFloor = 0;
    this.dungeon = null;
    this.dungeonProps = null;
    this.boss = null;
    this._rootTraps = [];
    this._villagePos = null;
    this._dungeonEnteredAt = 0;

    // ---------- region (M6) ----------
    this.region = regionIdAtPixel(this.player.x);
    this.regionT = 0;
    this.fenWarden = null;

    // ---------- input ----------
    this.input.on('pointerdown', (p) => {
      if (p.rightButtonDown()) {
        this._cancelPlacement();
        return;
      }
      if (!p.leftButtonDown()) return;
      if (this.ui.isUIPoint(p)) return; // isUIPoint menerima koordinat LAYAR (UI scrollFactor 0)
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      if (this.placement) {
        this._tryPlace(wp);
        return;
      }
      this._contextAction(wp);
    });
    this.input.keyboard.on('keydown', (e) => {
      if (/^Digit[1-9]$/.test(e.code)) this._hotbarKey(parseInt(e.code.slice(5)) - 1);
      else if (e.code === 'KeyE') this._interactKey();
      else if (e.code === 'KeyB') this.ui.openBuild();
      else if (e.code === 'KeyC') this.ui.openCrafting();
      else if (e.code === 'KeyT') this._tryPeace();
      else if (e.code === 'KeyR') this.ui.openBond();
      else if (e.code === 'Space') {
        e.preventDefault();
        const wp = this.cameras.main.getWorldPoint(this.input.mousePointer.x, this.input.mousePointer.y);
        this._attack(Math.atan2(wp.y - this.player.y, wp.x - this.player.x));
      } else if (e.code === 'Escape') this._escapeKey();
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---------- timers ----------
    this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        this.ui.updateHUD();
        this.ui.refreshAll();
      },
    });
    this.time.addEvent({
      delay: 30000,
      loop: true,
      callback: () => {
        if (this.inDungeon) return; // dungeon tidak diautosave (posisi tak valid di dunia desa)
        saveGame(this.state);
        this.ui.toast('Autosave tersimpan.', '#9aa4c0', 1500);
      },
    });

    // ---------- Peddler Mira + gerobak (M7) ----------
    this._spawnPeddler();

    // ---------- Fen Warden (elite region 2) ----------
    if (!this.state.flags.wardenSlain) {
      const wx = (FEN_X0 + 44) * TILE,
        wy = 16 * TILE;
      this.fenWarden = this.spawnEnemy('fen_warden', wx, wy, 3, false);
      if (this.fenWarden) this.fenWarden.homeX = wx;
    }

    // teman seperjalanan yang tersimpan di save (M9)
    this._restoreCompanion();

    this.ui.toast(
      this.mode === 'new'
        ? 'Selamat datang di Emberhollow! Ikuti tutorial di atas. '
        : 'Save dimuat. Selamat datang kembali!',
      '#ffd968',
      4000
    );
    if (this.mode === 'new') saveGame(this.state);
  }

  // ==========================================================
  update(time, delta) {
    const dt = delta / 1000;
    // kamera tetap hidup saat hit-stop / mati, supaya getarnya tidak ikut membeku
    this._updateFeelCamera(time, dt);
    if (this.dead) return;
    // hit-stop: gameplay dibekukan beberapa ms, efek tetap jalan
    if (time < this.feel.hitStopUntil) return;
    const st = this.state;

    this.player.update(time, delta);
    if (this.player.keys.SHIFT.isDown && this.player.tryDash(time)) {
      this.emitDust.emitParticleAt(this.player.x, this.player.y + 10, 7);
      this.squash(this.player, 0.92);
    }

    // musuh
    this.enemies.getChildren().forEach((e) => e.update(time, delta));
    // villager
    this.villagerEnts.forEach((v) => v.update(time, delta));
    // teman seperjalanan (M9)
    if (this.companion) this.companion.update(time, delta);
    // bayangan kontak (grounding) — digambar tepat di bawah kaki
    this._syncShadows();
    // drops magnet
    this._updateDrops(delta);
    // bush regrow
    this.bushes.getChildren().forEach((b) => {
      const d = b.getData('regrowAt');
      if (d && time >= d) {
        b.setTexture(b.getData('kind') === 'reed' ? 'reed' : 'bush');
        b.setData('regrowAt', 0);
        b.setData('hp', b.getData('maxHp'));
      }
    });
    // crops
    this.cropCheckT -= delta;
    if (this.cropCheckT <= 0) {
      this.cropCheckT = 500;
      this._updateCrops((dt * 500) / 16.666);
    }

    const cam = this.cameras.main;
    if (this.inDungeon) {
      // DI DUNGEON: waktu desa berhenti (GDD §3 — Village Clock pause), tidak ada raid
      updateDungeon(this, time, delta);
      this._updateRootTraps(time);
      this.dark.setPosition(this.player.x - cam.scrollX, this.player.y - cam.scrollY);
      this.dark.setAlpha(0.38);
      this.ui.setHint(this._dungeonHint());
    } else {
      // waktu & fase
      const prevPhase = st.phase().id;
      st.advanceTime(dt);
      const ph = st.phase();
      if (ph.id !== prevPhase) this._onPhaseEnter(ph);
      this.lastPhase = ph.id;
      // darkness follows player (screen coords)
      this.dark.setPosition(this.player.x - cam.scrollX, this.player.y - cam.scrollY);
      this.dark.setAlpha(ph.dark);
      this.phaseTint.setFillStyle(ph.tint ?? 0xffffff, ph.tintA ?? 0);

      // ---------- region (M6): label + efek tanah ----------
      const rid = regionIdAtPixel(this.player.x);
      if (rid !== this.region) {
        this.region = rid;
        this._onRegionChange(rid);
      }
      // tanah rawa memperlambat gerak (Ashen Fen)
      const ptx = Math.floor(this.player.x / TILE),
        pty = Math.floor(this.player.y / TILE);
      const tHere = this.groundLayer.getTileAt(ptx, pty);
      this.onMarsh = !!(tHere && (tHere.index === GID.MARSH || tHere.index === GID.MARSH2));
      this.player.speedMul = this.onMarsh ? 0.55 : 1;
      // bar elite (Fen Warden) saat dekat
      const elite = this.enemies
        .getChildren()
        .find((e) => e.active && e.def.elite && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 640);
      if (elite) this.ui.showBoss(`${elite.def.name} — ELITE (Rank 2)`, elite.hp, elite.maxHp);
      else if (!this.boss) this.ui.hideBoss();

      // kabut fen bergerak pelan
      if (this.region === 'fen' && this.fenMist) {
        for (const m of this.fenMist) {
          m.x += m.getData('spd') * dt;
          if (m.x > (MAP_W - 1) * TILE) m.x = FEN_X0 * TILE;
        }
      }

      // ambient spawn (siang) — tabel musuh mengikuti region
      this.ambientT -= delta;
      if (this.ambientT <= 0) {
        this.ambientT = this.region === 'fen' ? 13000 : 18000;
        const reg = REGIONS[this.region];
        const cap = this.region === 'fen' ? 5 : 4;
        if ((ph.id === 'day' || ph.id === 'dawn') && this.enemies.countActive() < cap && !this.raidActive) {
          const a = Math.random() * Math.PI * 2;
          const d = 380 + Math.random() * 200;
          const x = this.player.x + Math.cos(a) * d,
            y = this.player.y + Math.sin(a) * d;
          if (regionIdAtPixel(x) === this.region) {
            const type = reg.enemies[Math.floor(Math.random() * reg.enemies.length)];
            this.spawnEnemy(type, x, y, reg.enemyLevel, false);
          }
        }
      }
    }

    // penempatan ghost
    if (this.placement) {
      const wp = cam.getWorldPoint(this.input.mousePointer.x, this.input.mousePointer.y);
      const tx = Math.floor(wp.x / TILE),
        ty = Math.floor(wp.y / TILE);
      const def = BUILDINGS[this.placement.type];
      this.placement.ghost.setPosition((tx + def.w / 2) * TILE, (ty + def.h / 2) * TILE);
      const ok = canPlace(this, this.placement.type, tx, ty);
      this.placement.ghost.setTint(ok ? 0x88ff88 : 0xff6666);
      this.placement.tx = tx;
      this.placement.ty = ty;
      this.placement.ok = ok;
      this.ui.setHint(`Klik untuk menaruh ${def.name} • klik kanan/Esc batal`);
    }

    // tutorial
    this.tutorial.update({
      moved: this.player.movedDist,
      equippedAll: ['weapon', 'armor', 'axe', 'pick'].every((k) => st.equipment[k]),
      hotbarSwitches: st.flags.hotbarSwitches || 0,
    });
    this.ui.updateHighlight(time);
    if (!this.inDungeon) this._updateHint();

    // hand weapon follow
    const aim = this._aimAngle();
    this.hand.setPosition(this.player.x + Math.cos(aim) * 12, this.player.y + 6 + Math.sin(aim) * 8);
    this.hand.setRotation(aim + Math.PI / 2);

    // peace prompt follow
    if (this.peaceTarget) this.ui.showPeace(true, st.countItem('peace_basket') > 0);
  }

  _aimAngle() {
    const cam = this.cameras.main;
    const wp = cam.getWorldPoint(this.input.mousePointer.x, this.input.mousePointer.y);
    return Math.atan2(wp.y - this.player.y, wp.x - this.player.x);
  }

  // ==========================================================
  // INTERAKSI KONTEKS (klik kiri)
  // ==========================================================
  _contextAction(wp) {
    const p = this.player;
    // cari node terdekat dari klik yang masih dalam reach player
    const nodes = [
      ...this.trees.getChildren(),
      ...this.rocks.getChildren(),
      ...this.bushes.getChildren(),
      ...this.plots,
      ...this.dropsGroup.getChildren(),
      ...(this.inDungeon && this.dungeonProps ? this.dungeonProps.getChildren() : []),
    ];
    let best = null,
      bestD = 60;
    for (const n of nodes) {
      if (!n.active) continue;
      const dClick = Math.hypot(n.x - wp.x, n.y - wp.y);
      const dPlayer = Math.hypot(n.x - p.x, n.y - p.y);
      if (dClick < bestD && dPlayer < REACH + 14) {
        best = n;
        bestD = dClick;
      }
    }
    if (best) {
      const kind = best.getData('kind');
      if (kind === 'tree') this._chop(best);
      else if (kind === 'rock') this._mine(best);
      else if (kind === 'bush' || kind === 'reed') this._pickBush(best);
      else if (kind === 'plot') this._plotInteract(best.getData('b'));
      else if (best instanceof Drop) this._collectDrop(best);
      else if (this.inDungeon && DUNGEON_PROP_KINDS.has(kind)) interactProp(this, best);
      return;
    }
    this._attack(Math.atan2(wp.y - p.y, wp.x - p.x));
  }

  _attack(angle) {
    const now = this.time.now;
    const st = this.state;
    const stats = st.getStats(now / 1000);
    if (now < this.player.nextAttack) return;
    this.player.nextAttack = now + stats.cd * 1000;
    // animasi swing
    this.swingFx.setPosition(
      this.player.x + Math.cos(angle) * (stats.range * 0.6),
      this.player.y + Math.sin(angle) * (stats.range * 0.6)
    );
    this.swingFx.setRotation(angle);
    this.swingFx.setVisible(true);
    this.tweens.add({
      targets: this.swingFx,
      alpha: 0,
      scale: 1.25,
      duration: 160,
      onComplete: () => this.swingFx.setVisible(false),
    });
    this.swingFx.setAlpha(0.9);
    this.swingFx.setScale(1);
    // juice: debu di kaki + badan merenggang searah ayunan
    this.squash(this.player, 1.12);
    this.emitDust.emitParticleAt(this.player.x - Math.cos(angle) * 8, this.player.y + 10, 3);
    this.time.delayedCall(60, () => {
      let hitAny = false;
      this.enemies.getChildren().forEach((e) => {
        if (!e.active || e.hp <= 0 || e.yielded) return;
        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (d > stats.range + 14) return;
        const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        let diff = Math.abs(ea - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.15) {
          hitAny = true;
          let dmg = stats.atk * (1 + stats.atkPct / 100) * (0.9 + Math.random() * 0.3);
          const crit = Math.random() * 100 < stats.crit;
          if (crit) dmg *= 1.6;
          dmg = Math.round(dmg);
          e.hit(dmg, this.player.x, this.player.y, crit);
          this.floatText(e.x, e.y - 18, (crit ? 'CRIT ' : '') + `-${dmg}`, crit ? '#ffd968' : '#fff');
          sfx.play(crit ? 'crit' : 'hit');
          this.feedback(crit ? 'medium' : 'small', e.x, e.y - 8);
          // hit-stop cuma di pukulan crit biar serangan biasa tetap responsif
          if (crit) this.feel.hitStopUntil = Math.max(this.feel.hitStopUntil, this.time.now + 45);
        }
      });
      if (!hitAny) sfx.play('dash');
    });
  }

  _touchEnemy(e) {
    if (this.dead || e.yielded || e.hp <= 0) return;
    const now = this.time.now;
    if (now < this.player.invulnUntil) return;
    this.player.invulnUntil = now + 550;
    const stats = this.state.getStats(now / 1000);
    const raw = e.atk * (e.def.boss ? 1 : 1);
    const dmg = Math.max(1, Math.round(raw * (1 - stats.def / (stats.def + 30))));
    this._damagePlayer(dmg, e.x, e.y);
  }

  // ==========================================================
  // BAYANGAN KONTAK — elips lembut di kaki, ikut kedalaman sprite
  // ==========================================================
  _syncShadows() {
    const list = [this.player, this.companion];
    if (this.peddler && this.peddler.visible) list.push(this.peddler);
    if (this.villagerEnts) list.push(...this.villagerEnts);
    if (this.enemies) list.push(...this.enemies.getChildren());
    const live = new Set();
    for (const e of list) {
      if (!e || !e.active) continue;
      live.add(e);
      let sh = this._shadows.get(e);
      if (!sh) {
        const wide = e.def && e.def.boss ? 40 : 17;
        sh = this.add.ellipse(e.x, e.y, wide, 5, 0x181008, 0.19);
        this._shadows.set(e, sh);
      }
      const feet = e.y + (e.displayHeight || 26) / 2 - 2;
      sh.setPosition(e.x, feet + 1);
      sh.setDepth(entityDepth(feet) - 0.0006);
      sh.setScale(e.displayWidth && e.displayWidth > 26 ? 1.5 : 1, 1);
    }
    for (const [e, sh] of this._shadows) {
      if (!live.has(e) || !e.active) {
        sh.destroy();
        this._shadows.delete(e);
      }
    }
  }

  // ==========================================================
  // GAME FEEL — trauma shake, hit-stop, partikel, squash
  // ==========================================================
  feedback(tier, x, y, opts = {}) {
    const fx = effectFor(tier, this.feelSet);
    this.feel.trauma = Math.min(1, this.feel.trauma + fx.trauma);
    if (fx.hitStop > 0) this.feel.hitStopUntil = Math.max(this.feel.hitStopUntil, this.time.now + fx.hitStop);
    if (fx.particles > 0 && this.emitDust) {
      this.emitDust.emitParticleAt(x, y, fx.particles);
      if (tier !== 'small') this.emitSpark.emitParticleAt(x, y - 4, Math.ceil(fx.particles / 2));
    }
    if (fx.flash > 0) {
      this.cameras.main.flash(70, 255, 236, 200, null, undefined, 0, false);
    }
    // catatan: sengaja TIDAK memakai zoom punch — kamera zoom menggeser
    // pemetaan pointer & bikin pixel art ikut menskala (blur).
    if (opts.squash) this.squash(opts.squash, tier === 'large' ? 1.16 : 1.08);
  }

  // squash & stretch singkat; dipakai saat menyerang / kena hit
  squash(target, amount = 1.1) {
    if (!target || !target.active) return;
    target.setScale(amount, 2 - amount);
    this.tweens.add({
      targets: target,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Quad.easeOut',
    });
  }

  _updateFeelCamera(time, dt) {
    if (!this.player || !this.cameras || !this.cameras.main) return;
    const cam = this.cameras.main;
    // trauma meluruh terhadap waktu nyata, lalu getar diterapkan sebagai
    // follow-offset (tidak menyentuh scrollX manual, jadi pemetaan pointer aman)
    this.feel.trauma = decayTrauma(this.feel.trauma, Math.min(dt, 0.05));
    const sh = shakeOffset(this.feel.trauma, time);
    cam.setFollowOffset(sh.x, sh.y);
    cam.setRotation(sh.rot);
    // look-ahead sengaja tidak dipakai: follow-offset konstan membuat kamera
    // "merayap" saat player berhenti dan menggeser presisi pointer.
  }

  _damagePlayer(dmg, fromX, fromY) {
    const st = this.state;
    st.player.hp -= dmg;
    sfx.play('hurt');
    this.player.setTintFill(0xff5555);
    this.time.delayedCall(120, () => this.player.clearTint());
    const ang = Math.atan2(this.player.y - fromY, this.player.x - fromX);
    this.player.setVelocity(Math.cos(ang) * 260, Math.sin(ang) * 260);
    this.time.delayedCall(150, () => {
      if (!this.dead) this.player.setVelocity(0, 0);
    });
    this.floatText(this.player.x, this.player.y - 24, `-${dmg}`, '#e06a6a');
    this.feedback('medium', this.player.x, this.player.y - 18);
    if (st.player.hp <= 0) this._die();
  }

  // ==========================================================
  // DAGANG (M7) — Peddler Mira, jalur dagang, kontrak
  // ==========================================================
  _spawnPeddler() {
    const px = this.hearth.x + 150,
      py = this.hearth.y + 26;
    this.peddler = this.add.image(px, py, 'npc_peddler').setDepth(entityDepth(py + 17));
    this.peddlerCart = this.add.image(px + 46, py + 4, 'b_cart').setDepth(worldDepth(py + 4 + 17));
    this.peddlerName = this.add
      .text(px, py - 26, PEDDLER.name, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffd968',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({ targets: this.peddler, y: py - 2, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this._setPeddlerOpen(true);
    if (!this.state.flags.order) this.ensureOrder();
  }
  _setPeddlerOpen(open) {
    this.peddlerOpen = open;
    if (!this.peddler) return;
    this.peddler.setVisible(open);
    this.peddlerName.setVisible(open);
    this.peddlerCart.setVisible(open);
  }
  nearPeddler() {
    if (!this.peddler || !this.peddlerOpen) return false;
    return Math.hypot(this.peddler.x - this.player.x, this.peddler.y - this.player.y) < 72;
  }
  shopStock() {
    const st = this.state;
    const day = st.time.day;
    const b = st.flags.shopBought;
    const bought = b && b.day === day ? b.buys : {};
    return dailyStock(day, !!st.flags.tradeRoute, !!st.flags.fenOutpost)
      .map((r) => ({ ...r, n: r.n - (bought[r.key] || 0) }))
      .filter((r) => r.n > 0);
  }
  _markBought(key) {
    const st = this.state;
    const day = st.time.day;
    if (!st.flags.shopBought || st.flags.shopBought.day !== day) st.flags.shopBought = { day, buys: {} };
    st.flags.shopBought.buys[key] = (st.flags.shopBought.buys[key] || 0) + 1;
  }
  buyItem(key) {
    const st = this.state;
    const row = this.shopStock().find((r) => r.key === key);
    if (!row || row.n <= 0) return false;
    if (st.gold < row.price) {
      this.ui.toast(`Gold kurang: ${ITEMS[key].name} ${row.price}g (kamu ${st.gold}g).`, '#e06a6a', 2600);
      return false;
    }
    st.gold -= row.price;
    st.addItem(key, 1);
    this._markBought(key);
    sfx.play('coin');
    this.floatText(this.peddler.x, this.peddler.y - 30, `-${row.price}g`, '#ffd968');
    this.ui.toast(`Beli ${ITEMS[key].name} — ${row.price}g.`, '#ffd968', 2200);
    this.ui.refreshAll();
    return true;
  }
  sellItem(key) {
    const st = this.state;
    if (st.countItem(key) <= 0) return false;
    const price = sellPrice(key, st.time.day, !!st.flags.tradeRoute);
    st.removeItem(key, 1);
    st.gold += price;
    st.stats.traded = (st.stats.traded || 0) + 1;
    sfx.play('coin');
    this.floatText(this.peddler.x, this.peddler.y - 30, `+${price}g`, '#8ce87f');
    this.ui.refreshAll();
    return true;
  }
  openTradeRoute() {
    const st = this.state;
    if (st.flags.tradeRoute) return false;
    if (!st.flags.fenOutpost) {
      this.ui.toast('Jalur dagang butuh Fen Outpost terbuka dulu (timur gerbang).', '#e06a6a', 3500);
      return false;
    }
    if (st.gold < ROUTE_COST) {
      this.ui.toast(`Butuh ${ROUTE_COST} gold untuk membuka jalur dagang.`, '#e06a6a', 3000);
      return false;
    }
    st.gold -= ROUTE_COST;
    st.flags.tradeRoute = true;
    sfx.play('level');
    this.cameras.main.flash(240, 90, 70, 30);
    this.ui.toast('JALUR DAGANG TERBUKA! Kafilah Ashen Fen mulai menjual bahan Rank 2.', '#ffd968', 5000);
    this.ui.refreshAll();
    return true;
  }
  // wrapper untuk panel (refresh panel setelah aksi)
  _rerenderShop() {
    if (this.ui.panels.shop) {
      this.ui.closePanel('shop');
      this.ui.openShop();
    }
  }
  buyShopRow(key) {
    const ok = this.buyItem(key);
    this._rerenderShop();
    return ok;
  }
  sellShopRow(key) {
    const ok = this.sellItem(key);
    this._rerenderShop();
    return ok;
  }
  buyTradeRoute() {
    const ok = this.openTradeRoute();
    this._rerenderShop();
    return ok;
  }
  deliverShopOrder() {
    const ok = this.deliverOrder();
    this._rerenderShop();
    return ok;
  }

  ensureOrder() {
    const st = this.state;
    if (st.flags.order && st.flags.order.day === st.time.day) return st.flags.order;
    st.flags.order = makeOrder(st.time.day, !!st.flags.fenOutpost);
    return st.flags.order;
  }
  deliverOrder() {
    const st = this.state;
    const o = st.flags.order;
    if (!o) return false;
    if (st.countItem(o.key) < o.n) {
      this.ui.toast(`Kontrak belum cukup: ${ITEMS[o.key].name} ${st.countItem(o.key)}/${o.n}.`, '#e06a6a', 2800);
      return false;
    }
    st.removeItem(o.key, o.n);
    st.gold += o.gold;
    st.addXp(o.xp);
    st.flags.ordersDone = (st.flags.ordersDone || 0) + 1;
    sfx.play('level');
    this.ui.toast(`Kontrak selesai: +${o.gold}g, +${o.xp} XP.`, '#8ce87f', 4000);
    this.floatText(this.peddler.x, this.peddler.y - 34, `+${o.gold}g`, '#ffd968');
    st.flags.order = makeOrder(st.time.day, !!st.flags.fenOutpost);
    this.ui.refreshAll();
    return true;
  }
  dailyTrade() {
    this.state.flags.shopBought = { day: this.state.time.day, buys: {} };
    this.ensureOrder();
    this._setPeddlerOpen(true);
    this.ui.toast(`${PEDDLER.name}: ${PEDDLER.titles[0]}`, '#ffd968', 4200);
  }

  // ==========================================================
  // REGION (M6) — Greenmeadow Vale ↔ Ashen Fen
  // ==========================================================
  _onRegionChange(id) {
    const r = REGIONS[id];
    if (!r) return;
    sfx.play('bell');
    if (id === 'fen') {
      this.ui.toast(
        `${r.name} — Rank ${r.rank} (${r.danger}). ${r.hint} Cari Fen Outpost di dekat gerbang.`,
        '#cf9ff5',
        5500
      );
      this.state.flags.visitedFen = true;
      this.tutorialNotify('fen_entered');
      this.cameras.main.flash(260, 40, 60, 55);
    } else {
      this.ui.toast(`${r.name} — kembali ke desa.`, '#9fe0a0', 3000);
    }
  }
  // istirahat di outpost: buka waypoint + HP penuh + save
  useOutpost() {
    const st = this.state;
    const first = !st.flags.fenOutpost;
    st.flags.fenOutpost = true;
    st.player.hp = st.player.maxHp;
    saveGame(st);
    sfx.play(first ? 'tame' : 'harvest');
    this.floatText(this.player.x, this.player.y - 34, '+HP penuh', '#8ce87f');
    if (first) {
      this.tutorialNotify('outpost_used');
      this.ui.toast(
        'FEN OUTPOST terbuka! Istirahat = HP penuh + save. Jalur cepat desa ↔ outpost aktif.',
        '#8ce87f',
        5000
      );
    } else {
      this.ui.toast('Istirahat di Fen Outpost: HP penuh & save.', '#8ce87f', 2600);
    }
    this.ui.refreshAll();
    return true;
  }
  // E di outpost: pertama kali = buka + istirahat, sesudahnya = panel travel
  openOutpost() {
    const first = !this.state.flags.fenOutpost;
    this.useOutpost();
    this.ui.openTravel();
    if (first) this.tutorialNotify('outpost_used');
    return true;
  }
  // jalur cepat antar waypoint (butuh outpost terbuka)
  fastTravel(where) {
    const st = this.state;
    if (!st.flags.fenOutpost) {
      this.ui.toast('Fen Outpost belum terbuka. Temukan dulu di timur gerbang.', '#e06a6a', 3500);
      return false;
    }
    const target = where === 'outpost' ? this.outpost : this.hearthSprite;
    if (!target) return false;
    this.ui.closePanel('travel');
    this.ui.closePanel('village');
    this.player.setPosition(target.x, target.y + 54);
    this.player.setVelocity(0, 0);
    this.player.invulnUntil = this.time.now + 1200;
    st.player.x = this.player.x;
    st.player.y = this.player.y;
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.region = regionIdAtPixel(this.player.x);
    saveGame(st);
    this.ui.toast(where === 'outpost' ? 'Teleport → Fen Outpost.' : 'Teleport → Hearth Hall.', '#9fd8ff', 2600);
    return true;
  }

  _die() {
    if (this.dead) return;
    this.dead = true;
    sfx.play('death');
    const st = this.state;
    st.player.hp = 0;
    this.overlay = this.add.container(480, 270).setScrollFactor(0).setDepth(400);
    const g = this.add.graphics();
    this.overlay.add(g);
    g.fillStyle(0x000000, 0.65);
    g.fillRect(-480, -270, 960, 540);
    this.overlay.add(
      this.add
        .text(0, -20, 'Kamu tumbang...', { fontFamily: 'monospace', fontSize: '28px', color: '#e06a6a' })
        .setOrigin(0.5)
    );
    this.overlay.add(
      this.add
        .text(0, 16, 'Desa menjagamu. Kamu terbangun di Hearth Hall (kehilangan 10% gold).', {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#e8ecf5',
        })
        .setOrigin(0.5)
    );
    this.time.delayedCall(2600, () => {
      this.overlay.destroy();
      const loss = Math.floor(st.gold * 0.1);
      st.gold -= loss;
      st.player.hp = Math.floor(st.player.maxHp * 0.5);
      if (this.inDungeon) this.leaveDungeon('kamu tumbang di dungeon');
      const inFen = !this.inDungeon && regionIdAtPixel(this.player.x) === 'fen';
      if (inFen && st.flags.fenOutpost && this.outpost) {
        st.player.x = this.outpost.x;
        st.player.y = this.outpost.y + 54;
      } else {
        st.player.x = this.hearth.x + 60;
        st.player.y = this.hearth.y + 80;
      }
      this.region = regionIdAtPixel(st.player.x);
      this.player.setPosition(st.player.x, st.player.y);
      this.player.setVelocity(0, 0);
      this.player.invulnUntil = this.time.now + 3000;
      // usir musuh raid
      this.enemies.getChildren().forEach((e) => {
        if (e.raid) {
          e.bar.destroy();
          e.destroy();
        }
      });
      this.peaceTarget = null;
      this.ui.showPeace(false);
      if (this.companion) this.dismissCompanion(true);
      this.dead = false;
      this.ui.toast(`Kamu pingsan... (-${loss} gold)`, '#e06a6a');
      saveGame(st);
    });
  }

  // ==========================================================
  // GATHER: tebang / tambang / petik
  // ==========================================================
  _chop(tree) {
    const st = this.state;
    if (!st.equipment.axe) {
      this.ui.toast('Butuh kapak! Equip Basic Axe ke slot AXE (E → klik kapak).', '#e06a6a');
      return;
    }
    const power = ITEMS[st.equipment.axe.key].power || 1;
    let hp = tree.getData('hp') - power;
    tree.setData('hp', hp);
    sfx.play('chop');
    this.tweens.add({ targets: tree, x: tree.x + (Math.random() < 0.5 ? -3 : 3), duration: 60, yoyo: true });
    tree.setTexture('tree_hit');
    this.time.delayedCall(90, () => {
      if (tree.active) tree.setTexture('tree');
    });
    this.floatText(tree.x, tree.y - 30, `-${power}`, '#c9a86a');
    if (hp <= 0) {
      const fen = tree.getData('fen');
      tree.destroy();
      st.destroyed.push(tree.getData('id'));
      this.add.image(tree.x, tree.y + 8, 'stump').setDepth(worldDepth(tree.y + 14));
      if (fen) {
        this._dropItem(tree.x, tree.y - 10, 'ash_wood', 2 + (Math.random() < 0.4 ? 1 : 0));
        if (Math.random() < 0.35) this._dropItem(tree.x + 10, tree.y, 'fen_reed', 1);
        this.state.addXp(3);
      } else {
        const wood = 2 + (Math.random() < 0.4 ? 1 : 0);
        this._dropItem(tree.x, tree.y - 10, 'wood', wood);
        if (Math.random() < 0.3) this._dropItem(tree.x + 10, tree.y, 'fiber', 1);
        this.state.addXp(2);
        this.tutorialNotify('wood_gained');
      }
    }
  }

  _mine(rock) {
    const st = this.state;
    if (!st.equipment.pick) {
      this.ui.toast('Butuh pickaxe! Equip ke slot PICKAXE.', '#e06a6a');
      return;
    }
    const power = ITEMS[st.equipment.pick.key].power || 1;
    let hp = rock.getData('hp') - power;
    rock.setData('hp', hp);
    sfx.play('mine');
    this.tweens.add({ targets: rock, y: rock.y - 3, duration: 70, yoyo: true });
    this.floatText(rock.x, rock.y - 22, `-${power}`, '#a5a5ae');
    if (hp <= 0) {
      const id = rock.getData('id');
      const fen = rock.getData('fen');
      const rx = rock.x,
        ry = rock.y;
      rock.destroy();
      st.destroyed.push(id);
      if (fen) {
        this._dropItem(rx, ry - 8, 'ash_ore', 2 + (Math.random() < 0.5 ? 1 : 0));
        if (Math.random() < 0.35) this._dropItem(rx + 12, ry, 'cinder_shard', 1);
        this.state.addXp(4);
      } else {
        this._dropItem(rx, ry - 8, 'stone', 2);
        if (Math.random() < 0.65) this._dropItem(rx + 12, ry, 'copper_ore', 1 + (Math.random() < 0.3 ? 1 : 0));
        this.state.addXp(3);
        this.tutorialNotify('stone_gained');
      }
    }
  }

  _pickBush(bush) {
    // gulma rawa: panen fen_reed, tumbuh lagi seperti semak
    if (bush.getData('kind') === 'reed') {
      if (bush.getData('hp') <= 0) {
        this.ui.toast('Gulma ini baru tumbuh lagi nanti.');
        return;
      }
      bush.setData('hp', bush.getData('hp') - 1);
      sfx.play('harvest');
      this._dropItem(bush.x, bush.y - 8, 'fen_reed', 1 + (Math.random() < 0.5 ? 1 : 0));
      if (bush.getData('hp') <= 0) {
        bush.setTexture('reed_empty');
        bush.setData('regrowAt', this.time.now + 45000);
      }
      return;
    }
    if (bush.getData('hp') <= 0) {
      this.ui.toast('Semak ini baru tumbuh lagi nanti.');
      return;
    }
    bush.setData('hp', bush.getData('hp') - 1);
    sfx.play('harvest');
    if (bush.getData('hp') <= 0) {
      bush.setTexture('bush_empty');
      bush.setData('regrowAt', this.time.now + 60000);
      this._dropItem(bush.x, bush.y - 8, 'berry', 1 + (Math.random() < 0.5 ? 1 : 0));
    } else {
      this._dropItem(bush.x, bush.y - 8, 'berry', 1);
    }
  }

  // ==========================================================
  // FARMING
  // ==========================================================
  _plotInteract(b) {
    const st = this.state;
    const crop = b.crop;
    if (!crop) return;
    if (crop.state === 'empty') {
      crop.state = 'tilled';
      sfx.play('plant');
      this.floatText(b.spr.x, b.spr.y - 20, 'Dibajak!', '#c9a86a');
      this.tutorialNotify('tilled');
    } else if (crop.state === 'tilled') {
      const sel = st.hotbar[st.selectedSlot];
      if (sel && sel.key === 'wheat_seed') {
        st.removeItem('wheat_seed', 1);
        crop.state = 'growing';
        crop.t = 0;
        sfx.play('plant');
        this.floatText(b.spr.x, b.spr.y - 20, 'Ditahanam ', '#8ce87f');
        this.tutorialNotify('planted');
      } else {
        this.ui.toast('Pilih WHEAT SEED di hotbar (angka 4) lalu klik plot.', '#ffd968');
      }
    } else if (crop.state === 'growing') {
      this.ui.toast('Masih tumbuh...');
    } else if (crop.state === 'ready') {
      crop.state = 'empty';
      const wheat = 1 + (Math.random() < 0.5 ? 1 : 0);
      st.addItem('wheat', wheat);
      if (Math.random() < 0.35) st.addItem('wheat_seed', 1);
      sfx.play('harvest');
      this.floatText(b.spr.x, b.spr.y - 20, `+${wheat} Wheat`, '#e8c84e');
      st.stats.harvested++;
      this.tutorialNotify('harvested');
    }
    updateCropSprite(this, b);
    this.ui.refreshAll();
  }

  _updateCrops(dtMs) {
    const dt = dtMs / 1000;
    for (const b of this.state.buildings) {
      if (b.type !== 'farm_plot' || !b.crop) continue;
      if (b.crop.state === 'growing') {
        b.crop.t += dt;
        if (b.crop.t >= 60) {
          b.crop.state = 'ready';
          this.floatText(b.spr.x, b.spr.y - 20, 'Siap panen! ', '#e8c84e');
        }
        updateCropSprite(this, b);
      }
    }
  }

  // ==========================================================
  // LOOT
  // ==========================================================
  _dropItem(x, y, key, n) {
    const d = new Drop(this, x + (Math.random() * 16 - 8), y + (Math.random() * 10 - 5), key, n);
    this.dropsGroup.add(d);
  }
  _updateDrops(delta) {
    const p = this.player;
    this.dropsGroup.getChildren().forEach((d) => {
      if (!d.active) return;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < 90 && dist > 0.001) {
        // makin dekat makin cepat, TAPI langkah dibatasi jarak supaya tidak overshoot/berosilasi
        const speed = (2.5 + (90 - dist) * 0.35) * (delta / 16.666);
        const step = Math.min(dist, speed);
        d.x += ((p.x - d.x) / dist) * step;
        d.y += ((p.y - d.y) / dist) * step;
      }
      if (dist < 24) this._collectDrop(d);
    });
  }
  _collectDrop(d) {
    const added = this.state.addItem(d.key, d.n);
    if (added > 0) {
      sfx.play('pickup');
      this.floatText(this.player.x, this.player.y - 26, `+${added} ${ITEMS[d.key].name}`, '#8ce87f');
      if (added < d.n) this.ui.toast('Sebagian masuk Storehouse (inventaris penuh).', '#9aa4c0');
    }
    d.destroy();
    this.ui.refreshAll();
  }

  spawnEnemy(type, x, y, level = 1, raid = false) {
    // ---- di dungeon: tilemap-nya lain (dinding batu, bukan air) ----
    if (this.inDungeon) {
      const e = new Enemy(this, x, y, type, level, raid);
      this.enemies.add(e);
      if (this.dungeonLayer) this.physics.add.collider(e, this.dungeonLayer);
      if (this.dungeonProps) this.physics.add.collider(e, this.dungeonProps);
      if (e.def.dungeonBoss) {
        e.setScale(1.3);
        e.setDepth(8);
        const aura = this.add.circle(e.x, e.y, 26, 0xd05ae0, 0.16).setDepth(3);
        aura.setBlendMode(Phaser.BlendModes.ADD);
        e.aura = aura;
        sfx.play('bell');
        this.ui.toast(`${e.def.name} bangkit dari sarangnya!`, '#e6a6ff', 4000);
      }
      return e;
    }
    // pastikan di tile bukan air
    let tx = Phaser.Math.Clamp(Math.floor(x / TILE), 2, MAP_W - 3);
    let ty = Phaser.Math.Clamp(Math.floor(y / TILE), 2, MAP_H - 3);
    let tries = 0;
    const bad = (i) => i === GID.WATER || i === GID.RIDGE;
    while (this.groundLayer.getTileAt(tx, ty) && bad(this.groundLayer.getTileAt(tx, ty).index) && tries < 20) {
      tx = Phaser.Math.Clamp(tx + Math.floor(Math.random() * 5 - 2), 2, MAP_W - 3);
      ty = Phaser.Math.Clamp(ty + Math.floor(Math.random() * 5 - 2), 2, MAP_H - 3);
      tries++;
    }
    const e = new Enemy(this, tx * TILE + 16, ty * TILE + 16, type, level, raid);
    this.enemies.add(e);
    this.physics.add.collider(e, this.groundLayer);
    this.physics.add.collider(e, this.trees);
    this.physics.add.collider(e, this.rocks);
    this.physics.add.collider(e, this.solids);
    if (e.def.boss) {
      this.ui.toast(`${e.def.name} muncul! Turunkan HP sampai ≤15% lalu tekan T!`, '#cf9ff5', 5000);
      sfx.play('bell');
    }
    return e;
  }

  onEnemyKilled(e, byPeace) {
    const st = this.state;
    st.stats.kills++;
    if (e.type === 'fen_warden') {
      st.flags.wardenSlain = true;
      this.fenWarden = null;
      sfx.play('bell');
      this.ui.toast('FEN WARDEN TUMBANG! Segel rawa aman — Warden Sigil masuk tas.', '#cf9ff5', 5000);
      this.cameras.main.flash(300, 80, 60, 120);
    }
    this.tutorialNotify('kill');
    this._onCompanionKill(e);
    // gold
    let g = e.def.gold[0] + Math.floor(Math.random() * (e.def.gold[1] - e.def.gold[0] + 1));
    const goldPct = st.getStats(this.time.now / 1000).goldPct || 0;
    if (goldPct > 0) g = Math.round(g * (1 + goldPct / 100));
    st.gold += g;
    // drops: drop boss yang pasti (chance 1) langsung masuk tas, sisanya jatuh di tanah
    for (const dr of e.def.drops) {
      const n = dr.n[0] + Math.floor(Math.random() * (dr.n[1] - dr.n[0] + 1));
      if ((e.def.boss || e.def.elite) && dr.chance >= 1) {
        st.addItem(dr.key, n);
        this.floatText(this.player.x, this.player.y - 40, `+${n} ${ITEMS[dr.key].name}`, '#ffd968');
      } else if (Math.random() < dr.chance) {
        this._dropItem(e.x, e.y, dr.key, n);
      }
    }
    // xp
    const lv = st.addXp(e.def.xp);
    if (lv > 0) {
      this.ui.toast(`LEVEL UP! Lv ${st.player.level} — Max HP +12, heal penuh, +2 ATK`, '#ffd968', 4000);
      sfx.play('level');
      this.floatText(this.player.x, this.player.y - 34, `LEVEL ${st.player.level}!`, '#ffd968');
    }
    this.floatText(e.x, e.y - 24, `+${g}g`, '#ffd968');
    if (e.def.dungeonBoss) {
      this._onTuskarnSlain(e);
    } else if (e.def.boss) {
      this.ui.toast('Slime Queen tumbang! (Jika ingin menjinakkannya, biarkan HP ≤15% lalu tekan T)', '#cf9ff5', 5000);
    }
    // progres kamar dungeon
    if (this.inDungeon && e.roomRef) {
      const rm = e.roomRef;
      rm.enemies = rm.enemies.filter((x) => x !== e);
      if (rm.enemies.filter((x) => x.active).length === 0) roomCleared(this, rm);
    }
  }

  // ==========================================================
  // ITEM: pindah slot, equip, pakai, craft
  // ==========================================================
  moveItem(from, to) {
    const ui = this.ui,
      st = this.state;
    const A = ui.slotItem(from),
      B = ui.slotItem(to);
    if (!A) return;
    sfx.play('ui');
    if (to.kind === 'equip') {
      const def = ITEMS[A.key];
      if (!def.slot || def.slot !== to.equipSlot) {
        ui.toast(`${def.name} tidak cocok untuk slot ${to.equipSlot.toUpperCase()}`, '#e06a6a');
        return;
      }
      const old = st.equipment[to.equipSlot];
      st.equipment[to.equipSlot] = { key: A.key, n: 1 };
      ui.setSlotItem(from, old || null);
      this._onEquipChanged();
    } else if (from.kind === 'equip') {
      st.equipment[from.equipSlot] = B || null;
      ui.setSlotItem(to, { key: A.key, n: 1 });
      this._onEquipChanged();
    } else {
      if (B && B.key === A.key && (ITEMS[A.key].stack || 1) > 1) {
        const max = ITEMS[A.key].stack;
        const move = Math.min(A.n, max - B.n);
        B.n += move;
        A.n -= move;
        if (A.n <= 0) ui.setSlotItem(from, null);
      } else {
        ui.setSlotItem(from, B || null);
        ui.setSlotItem(to, A);
      }
    }
    ui.refreshAll();
  }

  equipItem(slot) {
    const ui = this.ui,
      st = this.state;
    const it = ui.slotItem(slot);
    if (!it) return;
    const def = ITEMS[it.key];
    if (!def.slot) return;
    const old = st.equipment[def.slot];
    st.equipment[def.slot] = { key: it.key, n: 1 };
    if (slot.kind === 'equip') {
      /* sudah di equip */
    } else {
      const left = it.n - 1;
      ui.setSlotItem(slot, left > 0 ? { key: it.key, n: left } : null);
      if (old)
        ui.setSlotItem(slot, old); // pasang kembali yang lama kalau slot tadi non-equip
      else if (old) st.addItem(old.key, 1);
    }
    if (old && slot.kind === 'equip') {
      /* swap */
    }
    sfx.play('ui');
    this._onEquipChanged();
    ui.refreshAll();
    this.tutorialNotify(`equipped:${it.key}`);
  }

  _onEquipChanged() {
    this._applyHandTexture();
    if (this.state.equipment.weapon) this.tutorialNotify(`equipped:${this.state.equipment.weapon.key}`);
  }
  _applyHandTexture() {
    const w = this.state.equipment.weapon;
    if (!w) {
      this.hand.setVisible(false);
      return;
    }
    this.hand.setVisible(true);
    this.hand.setTexture(
      w.key === 'copper_sword' ? 'hand_sword_copper' : w.key === 'copper_spear' ? 'hand_spear' : 'hand_sword'
    );
  }

  useItem(slot) {
    const ui = this.ui,
      st = this.state;
    const it = ui.slotItem(slot);
    if (!it) return;
    const def = ITEMS[it.key];
    if (def.type !== 'food') return;
    const now = this.time.now;
    if (def.heal) {
      const before = st.player.hp;
      st.player.hp = Math.min(st.player.maxHp, st.player.hp + def.heal);
      this.floatText(this.player.x, this.player.y - 26, `+${Math.round(st.player.hp - before)} HP`, '#8ce87f');
    }
    if (def.buff) st.buffs.push({ atkPct: def.buff.atkPct, until: now / 1000 + def.buff.dur });
    const left = it.n - 1;
    ui.setSlotItem(slot, left > 0 ? { key: it.key, n: left } : null);
    sfx.play('eat');
    this.ui.toast(`Nyam... ${def.name}`, '#8ce87f', 1500);
    this.tutorialNotify('consumed');
    ui.refreshAll();
  }

  craft(recipeId) {
    const r = RECIPES.find((x) => x.id === recipeId);
    const st = this.state;
    if (!r || !st.hasItems(r.cost)) return;
    st.payCost(r.cost);
    st.addItem(r.out.key, r.out.n);
    st.stats.crafted++;
    sfx.play('craft');
    this.ui.toast(`Dibuat: ${r.name}`, '#8ce87f');
    this.floatText(this.player.x, this.player.y - 26, `+${r.out.n} ${ITEMS[r.out.key].name}`, '#8ce87f');
    this.tutorialNotify('crafted');
    if (this.ui.panels.craft) {
      this.ui.closePanel('craft');
      this.ui.openCrafting();
    }
    this.ui.refreshAll();
  }

  // ==========================================================
  // BUILD / PLACEMENT
  // ==========================================================
  startPlacement(type) {
    this._cancelPlacement();
    const def = BUILDINGS[type];
    const ghost = this.add.image(0, 0, def.icon).setAlpha(0.65).setDepth(5);
    this.placement = { type, ghost, tx: 0, ty: 0, ok: false };
    this.ui.toast(`Menaruh ${def.name} — klik tanah di sekitar desa.`, '#9aa4c0', 2500);
  }
  _cancelPlacement() {
    if (this.placement) {
      this.placement.ghost.destroy();
      this.placement = null;
      this.ui.setHint('');
    }
  }
  _tryPlace(wp) {
    const pl = this.placement;
    if (!pl || !pl.ok) {
      if (pl) this.ui.toast('Tidak bisa menaruh di sini (harus tanah desa, tidak bertumpuk).', '#e06a6a');
      return;
    }
    const st = this.state;
    const def = BUILDINGS[pl.type];
    if (!st.hasItems(def.cost)) {
      this.ui.toast('Bahan tidak cukup!', '#e06a6a');
      return;
    }
    st.payCost(def.cost);
    const b = { id: `b${Date.now()}_${Math.floor(Math.random() * 1e6)}`, type: pl.type, tx: pl.tx, ty: pl.ty };
    st.buildings.push(b);
    placeBuildingSprite(this, b);
    sfx.play('build');
    this.ui.toast(` ${def.name} dibangun!`, '#8ce87f');
    this.tutorialNotify(`placed:${pl.type}`);
    this._cancelPlacement();
    this.ui.refreshAll();
    saveGame(st);
  }

  // ==========================================================
  // HOTBAR & INTERAKSI E
  // ==========================================================
  _hotbarKey(i) {
    const st = this.state;
    const it = st.hotbar[i];
    if (st.selectedSlot === i && it && ITEMS[it.key].type === 'food') {
      this.useItem(this.ui.hotSlots[i]);
      return;
    }
    if (st.selectedSlot !== i) {
      st.flags.hotbarSwitches = (st.flags.hotbarSwitches || 0) + 1;
      sfx.play('ui');
    }
    st.selectedSlot = i;
    this.ui.refreshAll();
  }
  onHotbarClickSlot(i) {
    this._hotbarKey(i);
  }

  _escapeKey() {
    if (this.placement) {
      this._cancelPlacement();
      return;
    }
    if (this.ui.anyPanelOpen()) {
      this.ui.closeAllPanels();
      return;
    }
    this.ui.openPause();
  }

  _interactKey() {
    if (this.ui.isPanelOpen('dialog')) {
      this.ui.closePanel('dialog');
      return;
    }
    const p = this.player;

    // ---- DUNGEON: properti terdekat ----
    if (this.inDungeon) {
      let bestP = null,
        bpd = 70;
      for (const pr of this.dungeonProps.getChildren()) {
        if (!pr.active) continue;
        const d = Math.hypot(pr.x - p.x, pr.y - p.y);
        if (d < bpd) {
          bpd = d;
          bestP = pr;
        }
      }
      if (bestP) {
        interactProp(this, bestP);
        return;
      }
      this.ui.openInventory();
      return;
    }

    // target interaksi terdekat: pedagang (M7) vs villager — hint & aksi pakai fungsi yang sama
    const t = this._interactTarget();
    if (t && t.kind === 'peddler') {
      this.ui.openShop();
      return;
    }
    if (t && t.kind === 'villager') {
      this.ui.openDialog(t.v);
      return;
    }
    let bd = 56;
    // bangunan terdekat → aksi bangunan
    let bestB = null;
    bd = 64;
    for (const s of this.solids.getChildren()) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bd) {
        bd = d;
        bestB = s;
      }
    }
    if (bestB) {
      const t = bestB.getData('btype');
      if (t === 'burrow') {
        this.enterDungeon(1);
        return;
      }
      if (t === 'workbench') {
        this.ui.openCrafting();
        return;
      }
      if (t === 'storehouse') {
        this.ui.openStorage();
        return;
      }
      if (t === 'hearth_hall') {
        this.ui.openVillage();
        return;
      }
      if (t === 'outpost') {
        this.openOutpost();
        return;
      }
      if (t === 'waystone') {
        const r = REGIONS[regionIdAtPixel(this.player.x)];
        this.ui.toast(`${r.name} — Rank ${r.rank} (${r.danger}). ${r.hint}`, '#c8d2dc', 4000);
        return;
      }
    }
    // kalau tidak ada yang bisa diinteraksi → buka/tutup inventaris
    this.ui.openInventory();
  }

  // siapa yang paling dekat & bisa diinteraksi (dipakai hint + tombol E)
  _interactTarget() {
    const p = this.player;
    const pd = this.nearPeddler() ? Math.hypot(this.peddler.x - p.x, this.peddler.y - p.y) : Infinity;
    let bestV = null,
      bd = 56;
    for (const v of this.villagerEnts) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d < bd) {
        bd = d;
        bestV = v;
      }
    }
    // berdiri tepat di gerobak (<40 px) selalu pedagang; selain itu yang terdekat menang
    if (bestV && bd < Math.min(pd, 40)) return { kind: 'villager', d: bd, v: bestV };
    if (pd < Infinity) return { kind: 'peddler', d: pd };
    if (bestV) return { kind: 'villager', d: bd, v: bestV };
    return null;
  }

  _updateHint() {
    if (this.placement) return; // sudah di-set
    const p = this.player;
    const t = this._interactTarget();
    if (t && t.kind === 'peddler') {
      const route = this.state.flags.tradeRoute ? 'jalur dagang terbuka' : 'beli / jual / kontrak';
      this.ui.setHint(`E — ${PEDDLER.name} (${route})`);
      return;
    }
    let bestV = null,
      bd = 56;
    for (const v of this.villagerEnts) {
      const d = Math.hypot(v.x - p.x, v.y - p.y);
      if (d < bd) {
        bd = d;
        bestV = v;
      }
    }
    if (bestV) {
      this.ui.setHint(`E — Bicara dengan ${bestV.d.name}`);
      return;
    }
    let bestB = null;
    bd = 64;
    for (const s of this.solids.getChildren()) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bd) {
        bd = d;
        bestB = s;
      }
    }
    if (bestB) {
      const t = bestB.getData('btype');
      const label = {
        workbench: 'Workbench (E/C — crafting)',
        storehouse: 'Storehouse (E — storage)',
        hearth_hall: 'Hearth Hall (E — info desa)',
        burrow: 'Masuk ROOTMAW BURROW (dungeon Rank 1)',
        outpost: 'Fen Outpost — istirahat & jalur cepat',
        waystone: 'Batu batas region',
      }[t];
      if (label) {
        this.ui.setHint(`E — ${label}`);
        return;
      }
    }
    if (this.onMarsh) {
      this.ui.setHint('Tanah rawa — gerakmu melambat. Hindari bertarung di sini.');
      return;
    }
    const sel = this.state.hotbar[this.state.selectedSlot];
    if (sel && sel.key === 'wheat_seed') {
      this.ui.setHint('Klik Farm Plot yang sudah dibajak untuk menanam');
      return;
    }
    this.ui.setHint('');
  }

  // ==========================================================
  // VILLAGER
  // ==========================================================
  _randomPrefs() {
    const pool = [...GIFTS];
    const loved = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const liked = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const disliked = pool[0];
    return { loved, liked, disliked };
  }
  _addVillager(d) {
    if (!d.datePref) d.datePref = DATE_PREFS[Math.floor(Math.random() * DATE_PREFS.length)].id;
    const v = new Villager(this, d);
    this.villagerEnts.push(v);
    if (!this.state.villagers.includes(d)) this.state.villagers.push(d);
    return v;
  }
  villagerTalk(v) {
    const pool = v.d.gender === 'f' ? DIALOG.talkF : DIALOG.talkM;
    const line = pool[Math.floor(Math.random() * pool.length)];
    v.d.bondXp += 5;
    v.refreshHearts();
    this.ui.setDialogLine(line);
  }
  villagerRecruit(v) {
    const st = this.state;
    if (st.residentCount() >= st.houseCapacity()) {
      this.ui.toast(DIALOG.noHouse, '#e06a6a');
      return;
    }
    v.d.recruited = true;
    v.d.lastLine = DIALOG.recruited;
    v.refreshHearts();
    sfx.play('tame');
    this.ui.toast(`${v.d.name} resmi menjadi penduduk! Atur job-nya (E → Job).`, '#8ce87f', 4000);
    this.ui.setDialogLine(DIALOG.recruited);
    this.tutorialNotify('recruited');
    saveGame(st);
  }
  villagerGift(v, key) {
    const st = this.state;
    if (st.removeItem(key, 1) <= 0) return;
    const p = v.d.prefs;
    let xp = 5,
      line = DIALOG.neutral;
    if (p.loved === key) {
      xp = 40;
      line = DIALOG.loved;
    } else if (p.liked === key) {
      xp = 20;
      line = DIALOG.liked;
    } else if (p.disliked === key) {
      xp = -10;
      line = DIALOG.disliked;
    }
    const before = bondRank(v.d.bondXp);
    v.d.bondXp = Math.max(0, v.d.bondXp + xp);
    v.refreshHearts();
    const after = bondRank(v.d.bondXp);
    sfx.play('gift');
    this.ui.toast(
      `${line} (Bond ${xp >= 0 ? '+' : ''}${xp}${after > before ? ` — Rank naik! ♥${after}` : ''})`,
      xp < 0 ? '#e06a6a' : '#ff9ad5',
      3500
    );
    this.floatText(v.x, v.y - 46, `♥ ${xp >= 0 ? '+' : ''}${xp}`, '#ff9ad5');
    this.tutorialNotify('gifted');
  }
  villagerCompliment(v) {
    const st = this.state;
    if (v.d.lastComplimentDay === st.time.day) {
      this.ui.toast('Sudah dipuji hari ini.', '#9aa4c0');
      return;
    }
    v.d.lastComplimentDay = st.time.day;
    const pool = v.d.gender === 'f' ? DIALOG.complimentF : DIALOG.complimentM;
    const line = pool[Math.floor(Math.random() * pool.length)];
    const before = bondRank(v.d.bondXp);
    v.d.bondXp += 15;
    v.refreshHearts();
    sfx.play('gift');
    this.ui.toast(`${line} (Bond +15${bondRank(v.d.bondXp) > before ? ' — Rank naik!' : ''})`, '#ff9ad5', 3500);
    this.floatText(v.x, v.y - 46, '♥ +15', '#ff9ad5');
    this.ui.setDialogLine(line);
  }
  // ---------- M8: jalan sore & partner ----------
  villagerDate(v, choiceId) {
    const st = this.state;
    const rank = bondRank(v.d.bondXp);
    if (rank < DATE_MIN_RANK) {
      this.ui.toast(DIALOG.dateTooLow, '#9aa4c0', 2600);
      return false;
    }
    if (v.d.lastDateDay === st.time.day) {
      this.ui.toast(DIALOG.dateToday, '#9aa4c0', 2600);
      return false;
    }
    v.d.lastDateDay = st.time.day;
    const pref = v.d.datePref || 'gift';
    const matched = choiceId === pref;
    const gain = matched ? 45 : 15;
    v.d.bondXp += gain;
    const choice = DATE_CHOICES.find((c) => c.id === choiceId);
    v.d.lastLine = matched ? `${choice.line} ${DIALOG.dateGreat}` : `${choice.line} ${DIALOG.dateOk}`;
    v.refreshHearts();
    sfx.play(matched ? 'level' : 'gift');
    this.ui.toast(
      `${v.d.name}: ${matched ? DIALOG.dateGreat : DIALOG.dateOk} (Bond +${gain}${matched ? ' — cocok!' : ''})`,
      matched ? '#ff9ad5' : '#c8d2dc',
      4200
    );
    this.floatText(v.x, v.y - 48, `♥ +${gain}`, '#ff9ad5');
    this.tutorialNotify('date_done');
    this.ui.refreshAll();
    return true;
  }
  villagerAskPartner(v) {
    const st = this.state;
    if (v.d.gender !== 'f') {
      this.ui.toast(DIALOG.partnerNo, '#e06a6a', 3000);
      return false;
    }
    if (v.d.partner) {
      this.ui.toast(DIALOG.partnerAlready, '#ff9ad5', 2600);
      return false;
    }
    if (bondRank(v.d.bondXp) < PARTNER_RANK) {
      this.ui.toast(DIALOG.partnerNeedRank, '#e06a6a', 3000);
      return false;
    }
    v.d.partner = true;
    st.flags.partnerId = v.d.id;
    st.player.hp = st.player.maxHp;
    v.refreshHearts();
    sfx.play('tame');
    this.cameras.main.flash(260, 120, 60, 90);
    this.ui.toast(`${v.d.name}: ${DIALOG.partnerYes} ${DIALOG.partnerBuff}`, '#ff9ad5', 6000);
    this.floatText(v.x, v.y - 52, '♥ PARTNER ♥', '#ff9ad5');
    this.tutorialNotify('partner_made');
    saveGame(st);
    this.ui.refreshAll();
    return true;
  }
  partnerVillager() {
    return this.state.villagers.find((v) => v && v.partner) || null;
  }
  // hadiah kecil dari partner tiap fajar (kalau bond-nya sudah partner)
  dailyPartnerGift() {
    const p = this.partnerVillager();
    if (!p) return false;
    const pool = ['bread', 'berry_jam', 'fen_tonic', 'minor_potion'];
    const key =
      p.prefs && p.prefs.loved && ITEMS[p.prefs.loved] ? p.prefs.loved : pool[Math.floor(Math.random() * pool.length)];
    const n = 1;
    this.state.addItem(key, n);
    this.ui.toast(`${p.name} meninggalkan ${n}× ${ITEMS[key].name} di depan pintu. ♥`, '#ff9ad5', 4200);
    this.state.flags.partnerGifts = (this.state.flags.partnerGifts || 0) + 1;
    return true;
  }

  // ---------- M9: teman seperjalanan & ekspedisi ----------
  companionVillager() {
    const id = this.state.flags.companionId;
    if (!id) return null;
    return this.state.villagers.find((v) => v && v.id === id) || null;
  }
  joinCompanion(v) {
    const st = this.state;
    const rank = bondRank(v.d.bondXp);
    const chk = canInvite(rank, v.d.recruited, !!this.companion);
    if (!chk.ok) {
      const msg =
        chk.reason === 'rank'
          ? DIALOG.compNeedRank
          : chk.reason === 'sudah'
            ? DIALOG.compBusy
            : chk.reason === 'belumRekrut'
              ? DIALOG.compNeedRecruit
              : DIALOG.compNeedRank;
      this.ui.toast(msg, '#e06a6a', 3000);
      return false;
    }
    st.flags.companionId = v.d.id;
    v.d.companion = true;
    this.companion = new Companion(this, v.d);
    // villager-nya "pergi" dari desa selama ikut
    v.setVisible(false);
    v.hearts.setVisible(false);
    v.nameText.setVisible(false);
    this.ensureExpedition(rank);
    sfx.play('tame');
    this.ui.toast(`${v.d.name}: ${DIALOG.compJoined}`, '#ff9ad5', 4200);
    this.ui.setDialogLine(DIALOG.compJoined);
    this.tutorialNotify('companion_join');
    saveGame(st);
    this.ui.refreshAll();
    return true;
  }
  dismissCompanion(silent = false) {
    const st = this.state;
    const id = st.flags.companionId;
    if (!id) return false;
    const ent = this.villagerEnts.find((x) => x.d.id === id);
    if (ent) {
      ent.setVisible(true);
      ent.hearts.setVisible(true);
      ent.nameText.setVisible(true);
      ent.d.companion = false;
      ent.setPosition(this.hearth.x - 40, this.hearth.y + 60);
    }
    if (this.companion) {
      this.companion.destroy();
      this.companion = null;
    }
    st.flags.companionId = null;
    if (!silent) this.ui.toast(DIALOG.compLeave, '#9aa4c0', 3000);
    saveGame(st);
    this.ui.refreshAll();
    return true;
  }
  _restoreCompanion() {
    const d = this.companionVillager();
    if (!d) return;
    const ent = this.villagerEnts.find((x) => x.d.id === d.id);
    if (ent) {
      ent.setVisible(false);
      ent.hearts.setVisible(false);
      ent.nameText.setVisible(false);
    }
    d.companion = true;
    this.companion = new Companion(this, d);
    this.ensureExpedition(bondRank(d.bondXp));
  }
  ensureExpedition(rank) {
    const st = this.state;
    const exp = st.flags.expedition;
    if (exp && exp.day === st.time.day) return exp;
    st.flags.expedition = makeExpedition(st.time.day, Math.max(1, rank || 1), {
      fen: !!st.flags.fenOutpost || st.player.level >= 3,
    });
    return st.flags.expedition;
  }
  dailyParty() {
    const p = this.companionVillager();
    if (!p) return;
    this.ensureExpedition(bondRank(p.bondXp));
    if (this.companion) this.companion.revive(true);
    this.ui.toast(`Ekspedisi baru hari ini — cek panel Hubungan (R).`, '#ff9ad5', 3200);
  }
  // dipanggil tiap kali musuh mati: bond companion naik + hitung ekspedisi
  _onCompanionKill(e) {
    if (!this.companion || !e) return;
    const st = this.state;
    const d = this.companion.d;
    const before = bondRank(d.bondXp);
    d.bondXp += COMPANION.bondPerKill;
    const after = bondRank(d.bondXp);
    if (after > before) {
      const up = companionStats(after, st.player.level);
      const ratio = this.companion.maxHp > 0 ? this.companion.hp / this.companion.maxHp : 1;
      this.companion.rank = after;
      this.companion.maxHp = up.hp;
      this.companion.atk = up.atk;
      this.companion.crit = up.crit;
      this.companion.hp = Math.min(up.hp, Math.round(up.hp * ratio) + 10);
      this.ui.toast(`${d.name} makin akrab! Bond Rank ${after} — dia jadi lebih kuat.`, '#ff9ad5', 3600);
    }
    const ent = this.villagerEnts.find((x) => x.d.id === d.id);
    if (ent) ent.refreshHearts();
    const exp = st.flags.expedition;
    if (!expeditionCounts(exp, e.type)) return;
    exp.got += 1;
    if (exp.got >= exp.n) {
      exp.done = true;
      st.gold += exp.gold;
      st.addXp(exp.xp);
      d.bondXp += 15;
      sfx.play('level');
      this.ui.toast(`${DIALOG.expDone} ${exp.n}× ${exp.name}: +${exp.gold}g, +${exp.xp} XP, Bond +15`, '#8ce87f', 5200);
      this.floatText(this.player.x, this.player.y - 46, `EKSPEDISI SELESAI +${exp.gold}g`, '#8ce87f');
      saveGame(st);
    } else {
      this.ui.toast(`Ekspedisi ${exp.name}: ${exp.got}/${exp.n}`, '#9aa4c0', 1600);
    }
    this.ui.refreshAll();
  }

  villagerSetJob(v, job) {
    v.d.job = job;
    sfx.play('ui');
    this.ui.toast(`${v.d.name} sekarang menjadi ${JOBS[job].name}.`, '#8ce87f');
    this.ui.setDialogLine(`${JOBS[job].desc}`);
  }
  villagerJob(v) {
    const st = this.state;
    const job = v.d.job;
    if (job === 'lumberjack') {
      // tebang pohon terdekat dari desa
      let best = null,
        bd = 300;
      for (const t of this.trees.getChildren()) {
        if (!t.active) continue;
        const d = Math.hypot(t.x - this.hearth.x, t.y - this.hearth.y);
        if (d < bd) {
          bd = d;
          best = t;
        }
      }
      if (best) {
        this.tweens.add({ targets: v, x: best.x + 20, y: best.y, duration: 900, ease: 'Sine.inOut' });
        this.time.delayedCall(950, () => {
          if (best.active) {
            let hp = best.getData('hp') - 1;
            best.setData('hp', hp);
            this.tweens.add({ targets: best, x: best.x + 3, duration: 60, yoyo: true });
            if (hp <= 0) {
              best.destroy();
              st.destroyed.push(best.getData('id'));
              this.add.image(best.x, best.y + 8, 'stump').setDepth(worldDepth(best.y + 14));
              st.addItem('wood', 1);
              this.floatText(v.x, v.y - 40, '+1 Wood', '#c9a86a');
            }
          }
        });
      }
    } else if (job === 'farmer') {
      const plots = st.buildings.filter((b) => b.type === 'farm_plot');
      for (const b of plots) {
        if (!b.crop) continue;
        if (b.crop.state === 'ready') {
          b.crop.state = 'empty';
          st.addItem('wheat', 1 + (Math.random() < 0.4 ? 1 : 0));
          this.floatText(b.spr.x, b.spr.y - 20, '+Wheat', '#e8c84e');
          updateCropSprite(this, b);
          break;
        } else if (b.crop.state === 'tilled' && st.countItem('wheat_seed') > 0) {
          st.removeItem('wheat_seed', 1);
          b.crop.state = 'growing';
          b.crop.t = 0;
          updateCropSprite(this, b);
          break;
        } else if (b.crop.state === 'empty') {
          b.crop.state = 'tilled';
          updateCropSprite(this, b);
          break;
        }
      }
    } else if (job === 'guard') {
      let best = null,
        bd = 320;
      for (const e of this.enemies.getChildren()) {
        if (!e.active || e.yielded) continue;
        const d = Math.hypot(e.x - this.hearth.x, e.y - this.hearth.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best) {
        const d2 = Math.hypot(best.x - v.x, best.y - v.y);
        if (d2 > 30) this.tweens.add({ targets: v, x: best.x, y: best.y, duration: Math.min(1200, d2 * 6) });
        else {
          if (!v.atkT || this.time.now > v.atkT) {
            v.atkT = this.time.now + 800;
            best.hit(6 + Math.random() * 4, v.x, v.y, false);
            this.floatText(best.x, best.y - 18, '-8', '#fff');
            sfx.play('hit');
          }
        }
      }
    } else if (job === 'gardener') {
      st.addItem('slime_gel', 1);
      this.floatText(v.x, v.y - 40, '+1 Slime Gel', '#8ce87f');
    }
  }

  // ==========================================================
  // SIKLUS HARI & SIEGE
  // ==========================================================
  _onPhaseEnter(ph) {
    const st = this.state;
    if (ph.id === 'dusk') {
      this.ui.toast('Senja... raid akan datang saat malam! Siapkan senjata & Peace Offering.', '#ffb060', 5000);
      sfx.play('bell');
    } else if (ph.id === 'night') {
      this._startRaid();
    } else if (ph.id === 'dawn') {
      this._endRaid();
      this.ui.toast(`☀ Hari ${st.time.day} — desa selamat dari raid!`, '#8ce87f', 4000);
      this.dailyTrade();
      this.dailyPartnerGift();
      this.dailyParty();
    } else if (ph.id === 'night' && this.peddlerOpen) {
      this._setPeddlerOpen(false);
      this.ui.toast('Peddler Mira menutup gerobak sampai fajar.', '#9aa4c0', 3000);
    }
  }

  _startRaid() {
    const st = this.state;
    this.raidActive = true;
    st.siegeCount++;
    this.queenSpawned = false;
    const level = Math.min(1 + st.siegeCount + st.grudge, 40);
    const n = 6 + 2 * level;
    this.ui.toast(`⚠ RAID MALAM! ${n} musuh datang dari tepi peta!`, '#e06a6a', 5000);
    sfx.play('bell');
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 420 + Math.random() * 180;
      const x = Phaser.Math.Clamp(this.hearth.x + Math.cos(a) * d, 60, this.mapW - 60);
      const y = Phaser.Math.Clamp(this.hearth.y + Math.sin(a) * d, 60, this.mapH - 60);
      this.spawnEnemy(i < Math.floor(n * 0.25) ? 'boar' : 'slime', x, y, level, true);
    }
    this.time.delayedCall(25000, () => {
      if (this.raidActive && !this.queenSpawned) {
        this.queenSpawned = true;
        const a = Math.random() * Math.PI * 2;
        const x = Phaser.Math.Clamp(this.hearth.x + Math.cos(a) * 480, 60, this.mapW - 60);
        const y = Phaser.Math.Clamp(this.hearth.y + Math.sin(a) * 480, 60, this.mapH - 60);
        this.spawnEnemy('queen', x, y, level, true);
      }
    });
  }

  _endRaid() {
    this.raidActive = false;
    this.enemies.getChildren().forEach((e) => {
      if (e.raid && e.active) {
        if (e.type === 'queen' && !e.yielded) {
          this.state.grudge++;
          this.ui.toast('Slime Queen kabur... dia akan kembali lebih kuat malam depan!', '#cf9ff5', 4000);
        }
        e.bar.destroy();
        e.destroy();
      }
    });
    this.peaceTarget = null;
    this.queenSpawned = false;
    this.ui.showPeace(false);
  }

  onQueenYielded(q) {
    this.peaceTarget = q;
    this.ui.showPeace(true, this.state.countItem('peace_basket') > 0);
    this.ui.toast('Queen yield! Tekan T untuk OFFER PEACE!', '#cf9ff5', 6000);
    sfx.play('bell');
  }

  _tryPeace() {
    const q = this.peaceTarget;
    if (!q || !q.active) return;
    const st = this.state;
    if (st.countItem('peace_basket') <= 0) {
      this.ui.toast('Butuh PEACE OFFERING BASKET! Craft: 2 Bread + 1 Berry Jam + 1 Cloth.', '#e06a6a', 4000);
      return;
    }
    st.removeItem('peace_basket', 1);
    const chance = Math.min(0.95, 0.75 - 0.05 * st.grudge);
    if (Math.random() < chance) {
      this._tameQueen(q);
    } else {
      st.grudge++;
      this.ui.toast(
        'Perdamaian ditolak... Queen kabur! (Datang lagi malam depan, -5% peluang per grudge)',
        '#e06a6a',
        4000
      );
      q.bar.destroy();
      q.destroy();
      this.peaceTarget = null;
      this.ui.showPeace(false);
    }
    this.ui.refreshAll();
  }

  _tameQueen(q) {
    const st = this.state;
    const rng = () => Math.random();
    const name = genLeaderName(rng);
    q.bar.destroy();
    q.destroy();
    this.peaceTarget = null;
    this.ui.showPeace(false);
    const d = {
      id: `q${Date.now()}`,
      name: `${name} — Gel Sovereign`,
      gender: 'f',
      species: 'slime',
      job: 'gardener',
      bondXp: 0,
      recruited: true,
      prefs: this._randomPrefs(),
      x: q.x,
      y: q.y,
      tex: 'vill_queen',
      portrait: 'portrait_queen',
      lastComplimentDay: 0,
      lastLine: 'Akhirnya... damai. Aku akan bekerja untuk desamu, Tamer. ♥',
    };
    this._addVillager(d);
    sfx.play('tame');
    this.ui.toast(`TAMED! ${d.name} bergabung sebagai penduduk (Gel Gardener)!`, '#ff9ad5', 6000);
    this.tutorialNotify('queen_tamed');
    saveGame(st);
  }

  // ==========================================================
  // DUNGEON: Rootmaw Burrow (M4)
  // ==========================================================
  // dunia desa disembunyikan saat di dungeon (prop sekarang punya depth sendiri)
  _setVillageVisible(vis) {
    for (const g of [this.trees, this.rocks, this.bushes, this.solids]) if (g) g.setVisible(vis);
    if (this.groundLayer) this.groundLayer.setVisible(vis);
    for (const p of this.plots || []) p.setVisible(vis);
    for (const m of this.fenMist || []) m.setVisible(vis);
    if (this.fenTint) this.fenTint.setVisible(vis);
    if (this.peddler) {
      const on = vis && this.peddlerOpen;
      this.peddler.setVisible(on);
      this.peddlerCart.setVisible(on);
      this.peddlerName.setVisible(on);
    }
  }

  enterDungeon(floor = 1) {
    if (this.inDungeon) return;
    if (this.raidActive) {
      this.ui.toast('Desa sedang diserang! Selesaikan raid dulu sebelum masuk dungeon.', '#e06a6a', 4000);
      return;
    }
    this._villagePos = { x: this.player.x, y: this.player.y };
    this.inDungeon = true;
    this.dungeonFloor = floor;
    this._dungeonEnteredAt = this.time.now;
    this._rootTraps = [];
    this.ui.closeAllPanels();
    this._cancelPlacement();
    // musuh desa dibersihkan (desa "aman" selama kita di bawah tanah)
    purgeDungeonColliders(this);
    this.enemies.getChildren().forEach((e) => {
      if (e.bar) e.bar.destroy();
      e.destroy();
    });
    buildFloor(this, floor);
    this._setVillageVisible(false);
    if (this.companion) this.companion.warpToPlayer();
    this.tutorialNotify('dungeon_entered');
    this.ui.refreshAll();
  }

  dungeonDescend() {
    if (!this.inDungeon) return;
    if (this.dungeonFloor >= 2) {
      this.ui.toast('Ini lantai terdalam Rootmaw Burrow (Rank 1 = 2 lantai).', '#9aa4c0', 3000);
      return;
    }
    purgeDungeonColliders(this);
    this.enemies.getChildren().forEach((e) => {
      if (e.bar) e.bar.destroy();
      e.destroy();
    });
    this.dungeonFloor = 2;
    buildFloor(this, 2);
    if (this.companion) this.companion.warpToPlayer();
    sfx.play('bell');
    this.tutorialNotify('dungeon_floor2');
  }

  leaveDungeon(reason = '') {
    if (!this.inDungeon) return;
    const back = this._villagePos || { x: this.hearth.x + 60, y: this.hearth.y + 80 };
    const awayMs = this.time.now - this._dungeonEnteredAt;
    this.enemies.getChildren().forEach((e) => {
      if (e.bar) e.bar.destroy();
      e.destroy();
    });
    teardownDungeon(this);
    this.inDungeon = false;
    this.dungeonFloor = 0;
    this.dungeon = null;
    this.mapW = this.villageW;
    this.mapH = this.villageH;
    this.cameras.main.setBounds(0, 0, this.villageW, this.villageH);
    this.physics.world.setBounds(0, 0, this.villageW, this.villageH);
    this.player.setPosition(back.x, back.y);
    this.player.setVelocity(0, 0);
    if (this.companion) this.companion.warpToPlayer();
    this.state.player.x = back.x;
    this.state.player.y = back.y;
    this.dark.setAlpha(this.state.phase().dark);
    this._setVillageVisible(true);
    if (this.peddler) this._setPeddlerOpen(this.peddlerOpen === true);
    const away = this._awayProduction(awayMs);
    this.ui.toast(
      `${reason ? reason.toUpperCase() + ' — ' : ''}kembali ke desa.${away ? ' ' + away : ''}`,
      away ? '#8ce87f' : '#9aa4c0',
      4500
    );
    saveGame(this.state);
    this.ui.refreshAll();
  }

  // village tidak tidur: pekerja menghasilkan 50% selama kita di dungeon (GDD §0)
  _awayProduction(ms) {
    const mins = ms / 60000;
    const workers = this.state.villagers.filter((v) => v.recruited && v.job && v.job !== 'none');
    if (!workers.length || mins <= 0) return '';
    const st = this.state;
    const gains = {};
    const add = (k, n) => {
      if (n <= 0) return;
      st.addItem(k, n);
      gains[k] = (gains[k] || 0) + n;
    };
    for (const w of workers) {
      const units = Math.min(6, Math.max(1, Math.round(mins * 0.5)));
      if (w.job === 'lumberjack') add('wood', units);
      else if (w.job === 'farmer') add('wheat', units);
      else if (w.job === 'gardener') add('slime_gel', units);
      else if (w.job === 'guard') add('fiber', units);
    }
    const txt = Object.entries(gains)
      .map(([k, n]) => `+${n} ${ITEMS[k].name}`)
      .join(', ');
    return txt ? `Away production 50%: ${txt}.` : '';
  }

  _dungeonHint() {
    const p = this.player;
    let best = null,
      bd = 70;
    if (this.dungeonProps) {
      for (const pr of this.dungeonProps.getChildren()) {
        if (!pr.active) continue;
        const d = Math.hypot(pr.x - p.x, pr.y - p.y);
        if (d < bd) {
          bd = d;
          best = pr;
        }
      }
    }
    if (best) {
      const k = best.getData('kind');
      const label = {
        portal: 'Keluar dari dungeon (kembali ke desa)',
        stairs: 'Turun ke lantai 2',
        chest: 'Buka peti',
        vein: 'Tambang bijih (butuh pickaxe)',
        dungeon_bush: 'Petik semak',
        shrine: 'Istirahat & pulihkan HP',
        cage: 'Bebaskan tawanan',
        hen: 'Tangkap Meadow Hen (butuh rope)',
        rune: 'Nyalakan rune kuno',
        pedestal: 'Ambil ARTIFACT',
      }[k];
      return label ? `E — ${label}` : '';
    }
    return 'Klik musuh untuk menyerang • SHIFT dash • E di tangga untuk keluar';
  }

  _updateRootTraps(time) {
    if (!this._rootTraps || !this._rootTraps.length) return;
    const p = this.player;
    for (const t of this._rootTraps) {
      if (!t.spr || !t.spr.active) continue;
      if (t.used) continue;
      if (time < t.armed) continue;
      if (Math.hypot(t.spr.x - p.x, t.spr.y - p.y) < 34) {
        t.used = true;
        const dmg = 8 + this.dungeonFloor * 2;
        this._damagePlayer(dmg, t.spr.x, t.spr.y);
        this.floatText(t.spr.x, t.spr.y - 12, 'AKAR!', '#a8d06a');
        this.tweens.add({ targets: t.spr, alpha: 0, duration: 400, onComplete: () => t.spr.destroy() });
      }
    }
    this._rootTraps = this._rootTraps.filter((t) => t.spr && t.spr.active && !t.used);
  }

  spawnRootTrap(x, y) {
    const spr = this.add.image(x, y, 'd_root').setDepth(3).setAlpha(0);
    this.tweens.add({ targets: spr, alpha: 1, duration: 260 });
    this._rootTraps.push({ spr, armed: this.time.now + 500, used: false });
  }

  onBossPhase(e, phase) {
    if (phase !== 2) return;
    this.ui.toast('TUSKARN MARAH! Fase 2: memanggil Tuskboar & menebar akar.', '#ff8080', 4500);
    this.feedback('large', e.x, e.y);
    sfx.play('bell');
    const rm = e.roomRef;
    for (let i = 0; i < 2; i++) {
      const a = Math.PI / 2 + i * Math.PI;
      const boar = this.spawnEnemy(
        'boar',
        e.x + Math.cos(a) * 70,
        e.y + Math.sin(a) * 50,
        2 + this.dungeonFloor,
        false
      );
      if (boar && rm) {
        boar.roomRef = rm;
        rm.enemies.push(boar);
      }
    }
    for (let i = 0; i < 2; i++) {
      this.spawnRootTrap(this.player.x + (Math.random() * 90 - 45), this.player.y + (Math.random() * 90 - 45));
    }
  }

  bossStomp(e) {
    const d = Math.hypot(this.player.x - e.x, this.player.y - e.y);
    const ring = this.add.circle(e.x, e.y, 24, 0xffbb66, 0.28).setDepth(5);
    this.tweens.add({
      targets: ring,
      radius: 110,
      alpha: 0,
      duration: 340,
      onComplete: () => ring.destroy(),
    });
    this.feedback('medium', e.x, e.y);
    sfx.play('chop');
    if (d < 108) this._damagePlayer(Math.round(e.atk * 1.1), e.x, e.y);
  }

  _onTuskarnSlain(e) {
    const st = this.state;
    st.flags.tuskarnKills = (st.flags.tuskarnKills || 0) + 1;
    st.flags.dungeonCleared = true;
    this.ui.hideBoss();
    this.boss = null;
    this.tutorialNotify('tuskarn_slain');
    sfx.play('level');
    this.feedback('large', e.x, e.y);
    const rm = e.roomRef;
    if (rm) {
      const px = (rm.cx + 0.5) * TILE;
      const py = (rm.cy + 0.5) * TILE;
      const ped = this.dungeonProps.create(px, py - 20, 'd_pedestal');
      ped.setDepth(4);
      ped.setData({ kind: 'pedestal', roomRef: rm });
      ped.body.setSize(24, 20);
      ped.refreshBody();
      const portal = this.dungeonProps.create(px + 90, py + 40, 'd_stairs');
      portal.setDepth(4);
      portal.setData({ kind: 'portal' });
      portal.body.setSize(30, 20);
      portal.refreshBody();
    }
    this.ui.toast('TUSKARN TUMBANG! Ambil ARTIFACT di pedestal, lalu keluar lewat tangga.', '#ffd968', 6000);
  }

  openArtifactChoice() {
    const owned = this.state.flags.artifacts || [];
    const all = ['mossheart', 'sprout_compass', 'boar_tusk_horn'];
    let pool = all.filter((k) => !owned.includes(k));
    if (pool.length < 2) pool = all.slice();
    // pilih 2 unik
    const choices = [];
    while (choices.length < 2 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      choices.push(pool.splice(i, 1)[0]);
    }
    this.ui.openArtifactChoice(choices, (key) => this.pickArtifact(key));
  }

  pickArtifact(key) {
    const st = this.state;
    st.addItem(key, 1);
    st.flags.artifacts = [...(st.flags.artifacts || []), key];
    sfx.play('tame');
    this.ui.toast(`ARTIFACT DIDAPAT: ${ITEMS[key].name}! Equip di slot CHARM (E → drag).`, '#cf9ff5', 6000);
    this.tutorialNotify('artifact_picked');
    saveGame(st);
    this.ui.refreshAll();
  }

  // ==========================================================
  // UTIL
  // ==========================================================
  floatText(x, y, str, color = '#fff') {
    const t = this.add
      .text(x, y, str, { fontFamily: 'monospace', fontSize: '12px', color })
      .setOrigin(0.5)
      .setDepth(20);
    t.setStroke('#000', 3);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }
  tutorialNotify(ev) {
    this.tutorial.notify(ev);
  }

  saveAndQuit() {
    const pos = this.inDungeon && this._villagePos ? this._villagePos : { x: this.player.x, y: this.player.y };
    this.state.player.x = pos.x;
    this.state.player.y = pos.y;
    this.state.player.hp = Math.max(1, this.state.player.hp);
    saveGame(this.state);
    this.scene.start('title');
  }
  resetToMenu() {
    try {
      localStorage.removeItem('emberhollow_save_v1');
    } catch (e) {}
    this.scene.start('title');
  }
}
