// ============================================================
// ui.js — HUD, hotbar, panel inventaris/equipment/storage/crafting/
// build/dialog, drag & drop antar slot, tooltip, toast, banner tutorial.
// Semua UI scrollFactor(0) (layar tetap), koordinat = screen + camera scroll.
// ============================================================
import Phaser from 'phaser';
import {
  ITEMS,
  RECIPES,
  BUILDINGS,
  INV_SLOTS,
  HOTBAR_SLOTS,
  STORAGE_SLOTS,
  HELP_TEXT,
  JOBS,
  DIALOG,
  PHASES,
  DAY_LEN,
  REGIONS,
  regionIdAtPixel,
  PEDDLER,
  DATE_CHOICES,
  DATE_MIN_RANK,
  PARTNER_RANK,
  BOND_RANKS,
} from './data.js';
import { bondRank, bondRankName, BOND_THRESHOLDS } from './entities.js';
import { COMPANION, canInvite, expeditionLine } from './party.js';
import { sellPrice } from './trade.js';
import { sfx } from './sfx.js';
import { settingLabel, cycleSetting } from './feel.js';
import { xpNeeded } from './state.js';

const C = {
  panel: 0x12182b,
  panelA: 0.97,
  border: 0x4a5a8a,
  slot: 0x1c2438,
  slotBorder: 0x35406b,
  selBorder: 0xffd968,
  btn: 0x2a3350,
  btnHover: 0x3a4670,
  btnBorder: 0x5a6a9a,
  text: '#e8ecf5',
  dim: '#9aa4c0',
  good: '#8ce87f',
  bad: '#e06a6a',
  gold: '#ffd968',
  pink: '#ff9ad5',
};
const TXT = (size = 12, color = C.text) => ({ fontFamily: 'monospace', fontSize: `${size}px`, color });

function rr(g, x, y, w, h, r, fill, line, lw = 2) {
  g.fillStyle(fill, 1);
  g.fillRect(x, y, w, h);
  if (line) {
    g.lineStyle(lw, line, 1);
    g.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
  }
}

export class UI {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.slots = []; // semua slot (inv/hot/equip/storage)
    this.panels = {}; // name -> {cont, w, h}
    this.drag = null;
    this.lastClick = { slot: null, t: 0 };
    this.tooltip = null;
    this.highlightG = null;
    this.highlightFn = null;
    this.tutActive = false;
    this._buildHUD();
    this._buildTutorialBanner();
    this._buildToasts();
    this._buildPeacePrompt();
    this._buildBossBar();
    this._buildPanels();
    this._bindInput();
    this.refreshAll();
  }

  // ================= HUD =================
  _buildHUD() {
    const s = this.scene;
    this.hud = s.add.container(0, 0).setScrollFactor(0).setDepth(100);
    // HP bar
    this.hpBg = s.add.graphics();
    this.hud.add(this.hpBg);
    this.hpText = s.add.text(12, 22, '', TXT(11)).setScrollFactor(0);
    this.hud.add(this.hpText);
    this.xpBg = s.add.graphics();
    this.hud.add(this.xpBg);
    this.xpText = s.add.text(12, 40, '', TXT(10, C.dim)).setScrollFactor(0);
    this.hud.add(this.xpText);
    // companion (M9)
    this.compBg = s.add.graphics();
    this.hud.add(this.compBg);
    this.compText = s.add.text(12, 66, '', TXT(10, C.pink)).setScrollFactor(0).setVisible(false);
    this.hud.add(this.compText);
    this.compData = null;
    // gold
    this.goldIcon = s.add.image(0, 0, 'i_coin').setScale(1.2).setScrollFactor(0);
    this.hud.add(this.goldIcon);
    this.goldText = s.add.text(0, 0, '', TXT(13, C.gold)).setScrollFactor(0);
    this.hud.add(this.goldText);
    // clock
    this.clockText = s.add.text(480, 10, '', TXT(12, '#cfe0ff')).setOrigin(0.5, 0).setScrollFactor(0);
    this.hud.add(this.clockText);
    this.phaseText = s.add.text(480, 26, '', TXT(10, C.dim)).setOrigin(0.5, 0).setScrollFactor(0);
    this.hud.add(this.phaseText);
    // hint interaksi
    this.hintText = s.add.text(480, 470, '', TXT(12, C.gold)).setOrigin(0.5).setScrollFactor(0).setDepth(100);
    this.hud.add(this.hintText);
    // hotbar
    this.hotbarCont = s.add
      .container(480, 540 - 30)
      .setScrollFactor(0)
      .setDepth(100);
    this.hotSlots = [];
    const size = 40,
      gap = 4;
    const total = HOTBAR_SLOTS * (size + gap) - gap;
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const x = -total / 2 + i * (size + gap);
      const slot = this._makeSlot('hot', i, x, 0, size);
      slot.keyTxt = s.add.text(x - size / 2 + 3, -size / 2 + 2, String(i + 1), TXT(9, C.dim)).setScrollFactor(0);
      this.hotbarCont.add(slot.cont);
      this.hotbarCont.add(slot.keyTxt);
      this.hotSlots.push(slot);
    }
    this.updateHUD();
  }

  _slotBg(g, size, selected) {
    g.clear();
    g.fillStyle(C.slot, 1);
    g.fillRect(-size / 2, -size / 2, size, size);
    g.lineStyle(selected ? 3 : 1.5, selected ? C.selBorder : C.slotBorder, 1);
    g.strokeRect(-size / 2, -size / 2, size, size);
  }

  _makeSlot(kind, index, x, y, size, equipSlot = null) {
    const s = this.scene;
    const cont = s.add.container(x, y).setScrollFactor(0).setDepth(110);
    const bg = s.add.graphics();
    cont.add(bg);
    this._slotBg(bg, size, false);
    const icon = s.add
      .image(0, 0, '')
      .setScale((size / 16) * 0.92)
      .setVisible(false);
    cont.add(icon);
    const count = s.add
      .text(size / 2 - 4, size / 2 - 4, '', TXT(11, '#fff'))
      .setOrigin(1)
      .setVisible(false);
    count.setStroke('#000', 3);
    cont.add(count);
    cont.setSize(size, size);
    cont.setInteractive(new Phaser.Geom.Rectangle(-size / 2, -size / 2, size, size), Phaser.Geom.Rectangle.Contains);
    const slot = { cont, bg, icon, count, kind, index, equipSlot, size, keyTxt: null };
    this.slots.push(slot);
    return slot;
  }

  slotItem(slot) {
    const st = this.state;
    if (slot.kind === 'inv') return st.inv[slot.index];
    if (slot.kind === 'hot') return st.hotbar[slot.index];
    if (slot.kind === 'storage') return st.storage[slot.index];
    if (slot.kind === 'equip') return st.equipment[slot.equipSlot];
    return null;
  }
  setSlotItem(slot, item) {
    const st = this.state;
    if (slot.kind === 'inv') st.inv[slot.index] = item;
    else if (slot.kind === 'hot') st.hotbar[slot.index] = item;
    else if (slot.kind === 'storage') st.storage[slot.index] = item;
    else if (slot.kind === 'equip') st.equipment[slot.equipSlot] = item;
  }

  refreshSlot(slot) {
    if (!slot || !slot.icon || !slot.icon.scene) return; // slot dari panel yang sudah ditutup
    const it = this.slotItem(slot);
    if (it) {
      slot.icon.setTexture(ITEMS[it.key].icon).setVisible(true);
      const max = ITEMS[it.key].stack || 1;
      slot.count.setText(max > 1 ? String(it.n) : '').setVisible(true);
    } else {
      slot.icon.setVisible(false);
      slot.count.setVisible(false);
    }
    this._slotBg(slot.bg, slot.size, slot.kind === 'hot' && this.state.selectedSlot === slot.index);
  }

  // HUD teman seperjalanan (M9)
  setCompanion(data) {
    this.compData = data;
    this.updateHUD();
  }

  refreshAll() {
    for (const s of this.slots) this.refreshSlot(s);
    this.updateHUD();
  }

  updateHUD() {
    const s = this.scene,
      st = this.state;
    // HP
    this.hpBg.clear();
    rr(this.hpBg, 10, 10, 184, 14, 3, 0x000000, C.border, 1);
    const hpRatio = Math.max(0, st.player.hp / st.player.maxHp);
    this.hpBg.fillStyle(hpRatio > 0.35 ? 0x5ec24e : 0xe05555, 1);
    this.hpBg.fillRect(12, 12, 180 * hpRatio, 10);
    this.hpText.setText(`HP ${Math.ceil(st.player.hp)}/${st.player.maxHp} • Lv ${st.player.level}`).setPosition(12, 26);
    // XP
    this.xpBg.clear();
    rr(this.xpBg, 10, 42, 184, 8, 3, 0x000000, C.border, 1);
    const need = xpNeeded(st.player.level);
    this.xpBg.fillStyle(0x4a7ab0, 1);
    this.xpBg.fillRect(12, 44, 180 * Math.min(1, st.player.xp / need), 4);
    this.xpText.setText(`XP ${st.player.xp}/${need}`).setPosition(12, 52);
    // companion
    this.compBg.clear();
    if (this.compData) {
      const c = this.compData;
      const ratio = c.maxHp > 0 ? Math.max(0, c.hp / c.maxHp) : 0;
      rr(this.compBg, 10, 78, 150, 7, 2, 0x000000, C.slotBorder, 1);
      this.compBg.fillStyle(c.downed ? 0x8a5a5a : 0xff9ad5, 1);
      this.compBg.fillRect(11, 79, 148 * ratio, 5);
      this.compText
        .setVisible(true)
        .setText(`${c.name.split(' ')[0]} ♥${c.rank}  ${c.downed ? 'TUMBANG' : `${c.hp}/${c.maxHp}`}`);
    } else {
      this.compText.setVisible(false);
    }
    // gold
    this.goldIcon.setPosition(948 - 60, 16);
    this.goldText.setText(String(st.gold)).setPosition(948 - 44, 8);
    // clock / info dungeon
    if (s.inDungeon) {
      this.clockText.setText(`ROOTMAW BURROW — Lantai ${s.dungeonFloor}/2`);
      const kindCount = s.dungeon ? s.dungeon.rooms.filter((r) => r.cleared).length : 0;
      const total = s.dungeon ? s.dungeon.rooms.length : 0;
      this.phaseText.setText(
        `Waktu desa berhenti • kamar dibersihkan ${kindCount}/${total} • E di tangga untuk keluar`
      );
    } else {
      const ph = st.phase();
      const remain = Math.max(0, ph.until - st.time.t);
      const mm = Math.floor(remain / 60),
        ss = Math.floor(remain % 60);
      const rNow = REGIONS[regionIdAtPixel(s.player.x)];
      this.clockText.setText(
        `${rNow ? rNow.name : ''} · Hari ${st.time.day} — ${ph.name} ${mm}:${String(ss).padStart(2, '0')}`
      );
      this.phaseText.setText(
        ph.id === 'night' ? 'BAHAYA: musuh bermunculan!' : ph.id === 'dusk' ? 'Senja... raid akan datang!' : ''
      );
    }
  }

  setHint(t) {
    this.hintText.setText(t || '');
  }

  // ================= toast =================
  _buildToasts() {
    this.toastCont = this.scene.add.container(950, 152).setScrollFactor(0).setDepth(190); // di bawah panel (200), di atas banner
    this.toasts = [];
  }
  toast(text, color = C.text, dur = 3200) {
    const t = this.scene.add
      .text(0, this.toasts.length * 24, text, TXT(12, color))
      .setOrigin(1, 0)
      .setScrollFactor(0);
    t.setStroke('#000', 3);
    this.toastCont.add(t);
    this.toasts.push(t);
    this.scene.tweens.add({
      targets: t,
      alpha: 0,
      delay: dur,
      duration: 600,
      onComplete: () => {
        t.destroy();
        this.toasts = this.toasts.filter((x) => x !== t);
        this._relayoutToasts();
      },
    });
  }
  _relayoutToasts() {
    this.toasts.forEach((t, i) => t.setY(i * 24));
  }

  // ================= banner tutorial =================
  _buildTutorialBanner() {
    const s = this.scene;
    this.tutCont = s.add.container(480, 8).setScrollFactor(0).setDepth(150).setVisible(false); // di bawah panel (200)
    this.tutBg = s.add.graphics();
    this.tutCont.add(this.tutBg);
    this.tutTitle = s.add.text(0, 6, '', TXT(12, C.gold)).setOrigin(0.5, 0);
    this.tutCont.add(this.tutTitle);
    this.tutText = s.add.text(0, 24, '', TXT(11, C.text)).setOrigin(0.5, 0).setWordWrapWidth(600);
    this.tutCont.add(this.tutText);
    this.tutSkip = null;
  }
  setTutorial(step, progress, idx, total, onSkip) {
    const c = this.tutCont;
    this.tutActive = !!step;
    if (!step) {
      c.setVisible(false);
      return;
    }
    // jangan tampilkan banner saat panel penuh terbuka (biar judul panel tidak tertutup)
    c.setVisible(!this.anyPanelOpen());
    this.tutTitle.setText(`TUTORIAL ${idx + 1}/${total} — ${step.title}`);
    let txt = step.text;
    if (step.events) {
      const done = step.events.filter((e) => progress[e]).map((e) => `✓ ${e}`);
      const todo = step.events.filter((e) => !progress[e]).map((e) => `• ${e}`);
      txt += '\n' + [...done, ...todo].join(' ');
    }
    this.tutText.setText(txt);
    const h = 30 + this.tutText.height + 14;
    this.tutBg.clear();
    rr(this.tutBg, -320, 0, 640, h, 8, C.panel, C.gold, 2);
    this.tutBg.fillStyle(C.panel, C.panelA);
    if (this.tutSkip) {
      this.tutSkip.destroy();
      this.tutSkip = null;
    }
    const b = this._button(300, h - 18, 56, 16, 'Lewati', () => onSkip(), { size: 9 });
    this.tutCont.add(b);
    c.setY(8);
  }

  // ================= peace prompt =================
  _buildPeacePrompt() {
    const s = this.scene;
    this.peaceCont = s.add.container(480, 420).setScrollFactor(0).setDepth(260).setVisible(false);
    const g = s.add.graphics();
    this.peaceCont.add(g);
    rr(g, -260, -18, 520, 36, 8, 0x3a1a4a, 0xcf9ff5, 2);
    this.peaceText = s.add.text(0, -8, '', TXT(13, '#e8c8ff')).setOrigin(0.5, 0);
    this.peaceCont.add(this.peaceText);
  }
  showPeace(show, hasBasket) {
    this.peaceCont.setVisible(show);
    if (show)
      this.peaceText.setText(
        hasBasket
          ? 'Queen yield! Tekan T — OFFER PEACE (Peace Offering Basket ✓)'
          : ' Queen yield! Tekan T — tapi butuh PEACE OFFERING BASKET (craft dari Bread+Berry Jam+Cloth)'
      );
  }

  // ================= highlight =================
  setHighlight(fn) {
    this.highlightFn = fn;
    if (!fn && this.highlightG) {
      this.highlightG.destroy();
      this.highlightG = null;
    }
  }
  updateHighlight(time) {
    if (!this.highlightFn) return;
    if (!this.highlightG) {
      this.highlightG = this.scene.add.graphics().setScrollFactor(0).setDepth(400);
    }
    const r = this.highlightFn();
    if (!r) {
      this.highlightG.clear();
      return;
    }
    const cam = this.scene.cameras.main;
    const a = 0.5 + 0.5 * Math.sin(time / 180);
    this.highlightG.clear();
    this.highlightG.lineStyle(3, 0xffd968, a);
    this.highlightG.strokeRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h);
  }

  // ================= boss bar (dungeon) =================
  _buildBossBar() {
    const s = this.scene;
    this.bossCont = s.add.container(480, 112).setScrollFactor(0).setDepth(105).setVisible(false);
    this.bossName = s.add.text(0, -14, '', TXT(12, '#f0c0ff')).setOrigin(0.5, 0);
    this.bossBg = s.add.graphics();
    this.bossCont.add(this.bossBg);
    this.bossCont.add(this.bossName);
  }
  showBoss(name, hp, maxHp) {
    if (!this.bossCont) return;
    this.bossCont.setVisible(true);
    this.bossName.setText(`${name}   ${Math.max(0, Math.ceil(hp))}/${maxHp}`);
    const w = 420,
      h = 12,
      x = -w / 2,
      y = 2;
    const g = this.bossBg;
    g.clear();
    rr(g, x - 3, y - 3, w + 6, h + 6, 4, 0x140a1c, C.border, 1);
    g.fillStyle(0x2a1a34, 1);
    g.fillRect(x, y, w, h);
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    g.fillStyle(0xd05ae0, 1);
    g.fillRect(x, y, w * ratio, h);
    g.fillStyle(0xf7b0ff, 1);
    g.fillRect(x, y, w * ratio, 3);
  }
  hideBoss() {
    if (this.bossCont) this.bossCont.setVisible(false);
  }

  // ================= tombol =================
  _button(x, y, w, h, label, cb, opts = {}) {
    const s = this.scene;
    const size = opts.size || 12;
    const cont = s.add.container(x, y).setScrollFactor(0);
    const g = s.add.graphics();
    cont.add(g);
    rr(g, -w / 2, -h / 2, w, h, 5, opts.disabled ? 0x222838 : C.btn, opts.disabled ? 0x333a4d : C.btnBorder, 1.5);
    const t = s.add.text(0, 0, label, TXT(size, opts.disabled ? '#667' : opts.color || C.text)).setOrigin(0.5);
    cont.add(t);
    cont.setSize(w, h);
    if (!opts.disabled) {
      cont.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains);
      cont.on('pointerover', () => {
        g.clear();
        rr(g, -w / 2, -h / 2, w, h, 5, C.btnHover, C.selBorder, 1.5);
        sfx.play('ui');
      });
      cont.on('pointerout', () => {
        g.clear();
        rr(g, -w / 2, -h / 2, w, h, 5, C.btn, C.btnBorder, 1.5);
      });
      cont.on('pointerdown', () => {
        sfx.play('ui');
        cb();
      });
    }
    cont.btnText = t;
    cont.btnG = g;
    return cont;
  }

  _panel(name, w, h, title) {
    this.closePanel(name);
    const s = this.scene;
    if (this.tutCont && this.tutActive) this.tutCont.setVisible(false);
    const cont = s.add.container(480, 270).setScrollFactor(0).setDepth(200);
    const bg = s.add.graphics();
    cont.add(bg);
    rr(bg, -w / 2, -h / 2, w, h, 10, C.panel, C.border, 2);
    bg.fillStyle(C.panel, C.panelA);
    const t = s.add.text(-w / 2 + 12, -h / 2 + 8, title, TXT(14, C.gold));
    cont.add(t);
    const close = this._button(w / 2 - 24, -h / 2 + 20, 26, 20, '✕', () => this.closePanel(name));
    cont.add(close);
    this.panels[name] = { cont, w, h };
    return cont;
  }
  closePanel(name) {
    if (this.panels[name]) {
      this.panels[name].cont.destroy();
      delete this.panels[name];
    }
    // buang slot milik panel yang sudah hancur, kalau tidak refreshAll() akan error
    this.slots = this.slots.filter((s) => s && s.cont && s.cont.active && s.cont.scene);
    if (this.drag && !this.drag.from.cont.active) {
      this.drag.img.destroy();
      this.drag = null;
    }
    if (name === 'inv') this.closePanel('storage');
    if (this.tutCont && this.tutActive && !this.anyPanelOpen()) this.tutCont.setVisible(true);
  }
  closeAllPanels() {
    for (const k of Object.keys(this.panels)) this.closePanel(k);
  }
  isPanelOpen(name) {
    return !!this.panels[name];
  }
  anyPanelOpen() {
    return Object.keys(this.panels).length > 0;
  }

  panelContains(name, p) {
    const pn = this.panels[name];
    if (!pn) return false;
    return Math.abs(p.x - pn.cont.x) <= pn.w / 2 && Math.abs(p.y - pn.cont.y) <= pn.h / 2;
  }
  isUIPoint(p) {
    for (const name of Object.keys(this.panels)) if (this.panelContains(name, p)) return true;
    if (
      this.tutCont.visible &&
      Math.abs(p.x - this.tutCont.x) <= 320 &&
      p.y >= this.tutCont.y &&
      p.y <= this.tutCont.y + 120
    )
      return true;
    const s = this.slotAt(p);
    return !!s;
  }
  // posisi LAYAR absoult sebuah slot (jumlah transform seluruh rantai container induk)
  slotAbs(s) {
    let x = 0,
      y = 0,
      o = s.cont;
    while (o) {
      x += o.x;
      y += o.y;
      o = o.parentContainer;
    }
    return { x, y };
  }
  slotAt(p) {
    for (let i = this.slots.length - 1; i >= 0; i--) {
      const s = this.slots[i];
      if (!s || !s.cont || !s.cont.active) continue;
      if (!s.cont.visible || (s.cont.parentContainer && !s.cont.parentContainer.visible)) continue;
      const a = this.slotAbs(s);
      if (Math.abs(p.x - a.x) <= s.size / 2 && Math.abs(p.y - a.y) <= s.size / 2) return s;
    }
    return null;
  }

  // ================= input: drag & drop, klik, tooltip =================
  _bindInput() {
    const s = this.scene;
    s.input.on('pointerdown', (p) => this._onDown(p));
    s.input.on('pointermove', (p) => this._onMove(p));
    s.input.on('pointerup', (p) => this._onUp(p));
  }
  // UI scrollFactor(0) → koordinat getBounds() langsung = koordinat layar (tanpa scroll kamera)
  _uiPoint(p) {
    return { x: p.x, y: p.y };
  }

  _onDown(p) {
    const up = this._uiPoint(p);
    const slot = this.slotAt(up);
    if (slot) {
      const it = this.slotItem(slot);
      if (it) {
        this.drag = {
          from: slot,
          key: it.key,
          n: it.n,
          img: this.scene.add.image(p.x, p.y, ITEMS[it.key].icon).setScale(2).setScrollFactor(0).setDepth(600),
          moved: false,
        };
      }
      this._downAt = up;
      this._downSlot = slot;
    }
    // tooltip
    if (slot && this.slotItem(slot)) this._showTooltip(p, this.slotItem(slot));
  }
  _onMove(p) {
    if (this.drag) {
      this.drag.img.setPosition(p.x, p.y);
      if (this._downAt && Math.hypot(p.x - this._downAt.x, p.y - this._downAt.y) > 6) this.drag.moved = true;
    }
    // tooltip follow / hover
    const up = this._uiPoint(p);
    const slot = this.slotAt(up);
    if (slot && this.slotItem(slot)) this._showTooltip(p, this.slotItem(slot));
    else this._hideTooltip();
  }
  _onUp(p) {
    if (this.drag) {
      const up = this._uiPoint(p);
      const target = this.slotAt(up);
      const d = this.drag;
      d.img.destroy();
      if (target && target !== d.from) {
        this.scene.moveItem(d.from, target);
      } else if (!d.moved && d.from) {
        // klik (bukan drag): aksi cepat
        this._clickSlot(d.from);
      }
      this.drag = null;
    }
    this._hideTooltip();
  }

  _clickSlot(slot) {
    if (slot.kind === 'hot') {
      this.scene.onHotbarClickSlot(slot.index);
      return;
    }
    const it = this.slotItem(slot);
    if (!it) return;
    const def = ITEMS[it.key];
    const now = this.scene.time.now;
    if (this.lastClick.slot === slot && now - this.lastClick.t < 350) {
      this.lastClick = { slot: null, t: 0 };
      this._quickAction(slot, it, def);
    } else {
      this.lastClick = { slot, t: now };
      // klik sekali: makanan langsung dimakan, gear langsung equip (praktis)
      if (def.type === 'food') this._quickAction(slot, it, def);
      else if (['weapon', 'armor', 'charm', 'tool'].includes(def.type)) this._quickAction(slot, it, def);
    }
  }
  _quickAction(slot, it, def) {
    if (def.type === 'food') this.scene.useItem(slot);
    else if (def.slot) this.scene.equipItem(slot);
  }

  _showTooltip(p, it) {
    const def = ITEMS[it.key];
    if (!this.tooltip) {
      this.tooltip = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(500);
      this.ttBg = this.scene.add.graphics();
      this.tooltip.add(this.ttBg);
      this.ttTitle = this.scene.add.text(0, 0, '', TXT(12, C.gold)).setScrollFactor(0);
      this.tooltip.add(this.ttTitle);
      this.ttBody = this.scene.add.text(0, 0, '', TXT(10, C.text)).setScrollFactor(0).setWordWrapWidth(240);
      this.tooltip.add(this.ttBody);
    }
    let extra = '';
    if (def.atk) extra += `ATK ${def.atk} • Range ${def.range} • CD ${def.cd}s\n`;
    if (def.def) extra += `DEF +${def.def}\n`;
    if (def.crit) extra += `CRIT +${def.crit}%\n`;
    if (def.regen) extra += `Regen ${def.regen}% HP/dtk\n`;
    if (def.power) extra += `Power ${def.power}\n`;
    if (def.heal) extra += `Heal +${def.heal} HP\n`;
    if (def.buff) extra += `Buff +${def.buff.atkPct}% ATK ${def.buff.dur / 60} mnt\n`;
    if (def.sell) extra += `Jual: ${def.sell} gold\n`;
    const typeLabel =
      {
        weapon: 'Senjata',
        armor: 'Armor',
        charm: 'Charm',
        tool: 'Tool',
        food: 'Makanan (klik untuk makan)',
        seed: 'Bibit',
        material: 'Material',
        misc: 'Item',
      }[def.type] || def.type;
    this.ttTitle.setText(`${def.name} ×${it.n} [${typeLabel}]`);
    this.ttBody.setText(`${def.desc || ''}\n${extra}`.trim());
    const w = 260,
      h = 24 + this.ttBody.height + 8;
    this.ttBg.clear();
    rr(this.ttBg, 0, 0, w, h, 6, 0x0a0e18, C.border, 1.5);
    this.ttBg.fillStyle(0x0a0e18, 0.95);
    this.ttTitle.setPosition(8, 6);
    this.ttBody.setPosition(8, 24);
    let x = p.x + 16,
      y = p.y + 16;
    if (x + w > 950) x = p.x - w - 10;
    if (y + h > 530) y = p.y - h - 10;
    this.tooltip.setPosition(x, y);
    this.tooltip.setVisible(true);
  }
  _hideTooltip() {
    if (this.tooltip) this.tooltip.setVisible(false);
  }

  // ================= panel: INVENTARIS + EQUIPMENT =================
  _buildPanels() {
    /* panel dibuat saat dibuka */
  }

  openInventory() {
    const s = this.scene,
      st = this.state;
    if (this.panels.inv) {
      this.closePanel('inv');
      sfx.play('ui');
      return;
    }
    this.closeAllPanels();
    const w = 740,
      h = 440;
    const cont = this._panel('inv', w, h, 'INVENTARIS & EQUIPMENT (E untuk tutup)');
    // --- equipment slots (kiri) ---
    const eqDefs = [
      ['weapon', 'WEAPON'],
      ['armor', 'ARMOR'],
      ['charm', 'CHARM'],
      ['axe', 'AXE'],
      ['pick', 'PICKAXE'],
    ];
    let y = -h / 2 + 50;
    for (const [slot, label] of eqDefs) {
      const sl = this._makeSlot('equip', 0, -w / 2 + 60, y, 44, slot);
      cont.add(sl.cont);
      const lb = s.add
        .text(-w / 2 + 92, y, label, TXT(10, C.dim))
        .setOrigin(0, 0.5)
        .setScrollFactor(0);
      cont.add(lb);
      y += 54;
    }
    // stats
    const stats = st.getStats(s.time.now / 1000);
    const stTxt = s.add
      .text(-w / 2 + 24, y + 4, '', TXT(10, C.text))
      .setOrigin(0, 0)
      .setScrollFactor(0);
    cont.add(stTxt);
    this.invStatsText = stTxt;
    this._refreshInvStats(stats);
    // --- grid inventaris 6x5 ---
    const gx = -w / 2 + 190,
      gy = -h / 2 + 56,
      size = 44,
      gap = 6;
    for (let i = 0; i < INV_SLOTS; i++) {
      const col = i % 6,
        row = Math.floor(i / 6);
      const sl = this._makeSlot(
        'inv',
        i,
        gx + col * (size + gap) + size / 2,
        gy + row * (size + gap) + size / 2,
        size,
        null,
        'inv'
      );
      cont.add(sl.cont);
    }
    const hint = s.add
      .text(
        -w / 2 + 24,
        h / 2 - 46,
        'Seret item antar slot • klik = pakai/equip • klik 2× = aksi cepat',
        TXT(10, C.dim)
      )
      .setScrollFactor(0)
      .setWordWrapWidth(330);
    cont.add(hint);
    // tombol storage & crafting
    const bStore = this._button(w / 2 - 200, h / 2 - 24, 120, 24, 'Storage', () => this.openStorage());
    const bCraft = this._button(w / 2 - 64, h / 2 - 24, 132, 24, 'Crafting (C)', () => this.openCrafting(), {
      disabled: !st.hasWorkbench(),
    });
    cont.add(bStore);
    cont.add(bCraft);
    sfx.play('ui');
    this.scene.tutorialNotify('inv_opened');
    this.refreshAll();
  }

  _refreshInvStats(stats) {
    if (!this.invStatsText) return;
    const partnerLine = stats.partner ? `\n♥ Partner: ${stats.partner} (+5% ATK, +3% CRIT)` : '';
    this.invStatsText.setText(
      `ATK ${Math.round(stats.atk * (1 + stats.atkPct / 100))}${stats.atkPct ? ` (+${stats.atkPct}%)` : ''} DEF ${stats.def} CRIT ${stats.crit}%\nRange ${stats.range} • HP ${this.state.player.maxHp}${partnerLine}`
    );
  }

  openStorage() {
    const st = this.state;
    if (!st.hasStorehouse()) {
      this.toast('Belum ada Storehouse — bangun dulu (menu B).', C.bad);
      return;
    }
    if (this.panels.storage) {
      this.closePanel('storage');
      return;
    }
    const w = 300,
      h = 460;
    const cont = this._panel('storage', w, h, 'STOREHOUSE (60 slot)');
    cont.setX(480 + 250);
    const size = 40,
      gap = 4;
    const gx = -w / 2 + size / 2 + 8,
      gy = -h / 2 + 50;
    for (let i = 0; i < STORAGE_SLOTS; i++) {
      const col = i % 6,
        row = Math.floor(i / 6);
      const sl = this._makeSlot('storage', i, gx + col * (size + gap), gy + row * (size + gap), size);
      cont.add(sl.cont);
    }
    sfx.play('ui');
    this.refreshAll();
  }

  // ================= panel: CRAFTING =================
  openCrafting() {
    const st = this.state;
    if (!st.hasWorkbench()) {
      this.toast('Butuh Workbench (menu B) untuk crafting.', C.bad);
      return;
    }
    if (this.panels.craft) {
      this.closePanel('craft');
      return;
    }
    this.closeAllPanels();
    const w = 620,
      h = 330;
    const cont = this._panel('craft', w, h, ' WORKBENCH — Crafting (C / klik untuk tutup)');
    const cols = 2,
      colW = (w - 40) / 2;
    RECIPES.forEach((r, i) => {
      const col = i % cols,
        row = Math.floor(i / cols);
      const x = -w / 2 + 16 + col * colW;
      const y = -h / 2 + 44 + row * 30;
      const icon = this.scene.add
        .image(x + 12, y + 11, ITEMS[r.out.key].icon)
        .setScale(1.4)
        .setScrollFactor(0);
      cont.add(icon);
      const can = st.hasItems(r.cost);
      const costStr = Object.entries(r.cost)
        .map(([k, v]) => {
          const have = st.countItem(k);
          return `${ITEMS[k].name.split(' ')[0]} ${have}/${v}`;
        })
        .join(', ');
      const name = this.scene.add.text(x + 28, y, `${r.name}`, TXT(11, can ? C.text : C.dim)).setScrollFactor(0);
      const cost = this.scene.add.text(x + 28, y + 13, costStr, TXT(9, can ? C.good : C.bad)).setScrollFactor(0);
      cont.add(name);
      cont.add(cost);
      const b = this._button(x + colW - 34, y + 11, 56, 20, 'Buat', () => this.scene.craft(r.id), {
        size: 10,
        disabled: !can,
      });
      cont.add(b);
    });
    sfx.play('ui');
    this.refreshAll();
  }

  // ================= panel: BUILD =================
  openBuild() {
    if (this.panels.build) {
      this.closePanel('build');
      return;
    }
    this.closeAllPanels();
    const s = this.scene,
      st = this.state;
    const w = 380,
      h = 300;
    const cont = this._panel('build', w, h, 'BUILD — pilih bangunan lalu klik tanah (B / Esc batal)');
    let y = -h / 2 + 48;
    for (const [key, b] of Object.entries(BUILDINGS)) {
      if (key === 'hearth_hall') continue;
      const can = st.hasItems(b.cost);
      const costStr = Object.entries(b.cost)
        .map(([k, v]) => `${v} ${ITEMS[k].name.split(' ')[0]}`)
        .join(', ');
      const icon = s.add
        .image(-w / 2 + 26, y + 14, b.icon)
        .setScale(1.5)
        .setScrollFactor(0);
      cont.add(icon);
      const nm = s.add.text(-w / 2 + 48, y, b.name, TXT(12, can ? C.text : C.dim)).setScrollFactor(0);
      const cs = s.add
        .text(-w / 2 + 48, y + 15, `${costStr} — ${b.desc}`, TXT(9, can ? C.good : C.bad))
        .setScrollFactor(0)
        .setWordWrapWidth(210);
      cont.add(nm);
      cont.add(cs);
      const btn = this._button(
        w / 2 - 40,
        y + 14,
        64,
        22,
        'Bangun',
        () => {
          s.startPlacement(key);
          this.closePanel('build');
        },
        { size: 10, disabled: !can }
      );
      cont.add(btn);
      y += 56;
    }
    sfx.play('ui');
  }

  // ================= panel: ARTIFACT (1 dari 2) =================
  openArtifactChoice(options, onPick) {
    this.closeAllPanels();
    const s = this.scene;
    const w = 620,
      h = 300;
    const cont = this._panel('artifact', w, h, 'ARTIFACT CHAMBER — pilih satu relic');
    cont.add(
      s.add
        .text(
          -w / 2 + 20,
          -h / 2 + 40,
          'Relic ini permanen untuk save-mu. Yang tidak dipilih bisa didapat di run berikutnya.',
          TXT(10, C.dim)
        )
        .setScrollFactor(0)
        .setWordWrapWidth(w - 40)
    );
    const cardW = 250,
      cardH = 150;
    options.forEach((key, i) => {
      const def = ITEMS[key];
      const cx = -cardW - 8 + i * (cardW + 16);
      const g = s.add.graphics();
      rr(g, cx, -10, cardW, cardH, 8, C.slot, C.border, 1.5);
      cont.add(g);
      cont.add(
        s.add
          .image(cx + cardW / 2, 26, def.icon)
          .setScale(2.6)
          .setScrollFactor(0)
      );
      cont.add(
        s.add
          .text(cx + 12, 56, def.name, TXT(12, C.gold))
          .setScrollFactor(0)
          .setWordWrapWidth(cardW - 24)
      );
      cont.add(
        s.add
          .text(cx + 12, 74, def.desc || '', TXT(9, C.dim))
          .setScrollFactor(0)
          .setWordWrapWidth(cardW - 24)
      );
      const btn = this._button(cx + cardW / 2, 18 + cardH - 26, 140, 24, `Ambil`, () => {
        this.closePanel('artifact');
        onPick(key);
      });
      cont.add(btn);
    });
    sfx.play('ui');
  }

  // ================= panel: DIALOG villager =================
  openDialog(v) {
    if (this.panels.dialog) {
      this.closePanel('dialog');
      return;
    }
    const s = this.scene;
    this.dialogV = v;
    this.dialogMode = 'main';
    const w = 700,
      h = 200;
    const cont = this._panel('dialog', w, h, '');
    cont.setY(540 - h / 2 - 8);
    this.dialogCont = cont;
    this._renderDialog();
    sfx.play('ui');
  }
  _renderDialog() {
    const s = this.scene,
      v = this.dialogV,
      st = this.state;
    const cont = this.dialogCont;
    // bersihkan konten lama (kecuali bg & title & close)
    cont.removeAll(true);
    const bg = s.add.graphics();
    cont.add(bg);
    rr(bg, -350, -100, 700, 200, 10, C.panel, C.border, 2);
    bg.fillStyle(C.panel, C.panelA);
    const close = this._button(350 - 24, -100 + 20, 26, 20, '✕', () => this.closePanel('dialog'));
    cont.add(close);
    // portrait
    const port = s.add.image(-310, -40, v.d.portrait).setScale(1.6).setScrollFactor(0);
    cont.add(port);
    rr(s.add.graphics().setScrollFactor(0), 0, 0, 0, 0, 0, 0, 0); // noop guard
    // nama & info
    const genderIcon = v.d.gender === 'f' ? '[F]' : '[M]';
    const info = s.add.text(-260, -80, `${v.d.name} ${genderIcon}`, TXT(14, C.gold)).setScrollFactor(0);
    cont.add(info);
    const jobName = JOBS[v.d.job]?.name || '—';
    const sub = s.add
      .text(
        -260,
        -62,
        `${v.d.recruited ? `Penduduk • Job: ${jobName}` : 'Wanderer (belum direkrut)'} • ♥${bondRank(v.d.bondXp)} ${bondRankName(v.d.bondXp)}${v.d.partner ? ' • PARTNER' : ''}`,
        TXT(10, C.dim)
      )
      .setScrollFactor(0);
    cont.add(sub);
    // hearts
    for (let i = 0; i < 5; i++) {
      const rank = bondRank(v.d.bondXp);
      cont.add(s.add.image(-260 + i * 16, -46, i < rank ? 'i_heart' : 'i_heart_empty').setScrollFactor(0));
    }
    // teks dialog
    const txt = s.add.text(-260, -28, this._dialogText(), TXT(11, C.text)).setScrollFactor(0).setWordWrapWidth(560);
    cont.add(txt);
    // tombol
    const rankNow = bondRank(v.d.bondXp);
    const canComp = v.d.recruited && rankNow >= COMPANION.minRank && !v.d.companion;
    const isComp = !!v.d.companion;
    // hitung jumlah tombol dulu biar lebarnya menyesuaikan (maks 8 tombol)
    const nBtn =
      3 +
      (v.d.gender === 'f' ? 1 : 0) +
      (rankNow >= DATE_MIN_RANK ? 1 : 0) +
      (v.d.gender === 'f' && rankNow >= PARTNER_RANK && !v.d.partner ? 1 : 0) +
      (canComp || isComp ? 1 : 0) +
      1;
    const bw = Math.min(88, Math.floor(684 / Math.max(1, nBtn)) - 6),
      bh = 24,
      by = 100 - 34;
    let bx = -350 + 8;
    const addBtn = (label, cb, opts) => {
      const b = this._button(bx + bw / 2, by, bw, bh, label, cb, opts);
      cont.add(b);
      bx += bw + 6;
    };
    if (this.dialogMode === 'main') {
      addBtn('Bicara', () => {
        s.villagerTalk(v);
        this._renderDialog();
      });
      addBtn('Hadiah', () => {
        this.dialogMode = 'gift';
        this._renderDialog();
      });
      if (v.d.recruited)
        addBtn('Job', () => {
          this.dialogMode = 'job';
          this._renderDialog();
        });
      else {
        const cap = st.houseCapacity(),
          used = st.residentCount();
        addBtn(`Rekrut (${used}/${cap})`, () => s.villagerRecruit(v), { disabled: used >= cap });
      }
      // "waifuable": hanya villager perempuan yang bisa dipuji/didekati (male tetap bisa direkrut, dikasih hadiah, & kerja)
      if (v.d.gender === 'f')
        addBtn('♥ Pujian', () => s.villagerCompliment(v), { disabled: v.d.lastComplimentDay === st.time.day });
      // M8: jalan sore (rank 2+) & jadi partner (perempuan, rank 5)
      const rank = rankNow;
      if (rank >= DATE_MIN_RANK) {
        addBtn(
          'Ajak Jalan',
          () => {
            this.dialogMode = 'date';
            this._renderDialog();
          },
          { disabled: v.d.lastDateDay === st.time.day, size: 9 }
        );
      }
      if (v.d.gender === 'f' && rank >= PARTNER_RANK && !v.d.partner) {
        addBtn('Jadi Partner', () => s.villagerAskPartner(v), { size: 8, color: 0xd05ae0 });
      }
      // M9: ajak jadi teman seperjalanan (Rank 3+), atau suruh pulang
      if (canComp) {
        addBtn('Ikut Jalan', () => s.joinCompanion(v), { size: 9, color: 0x2f5a4a });
      } else if (isComp) {
        addBtn(
          'Pulang',
          () => {
            s.dismissCompanion();
            this.closePanel('dialog');
          },
          { size: 9, color: 0x5a3a2f }
        );
      }
      addBtn('Tutup', () => this.closePanel('dialog'));
    } else if (this.dialogMode === 'gift') {
      const foods = ['bread', 'berry_jam', 'grilled_meat', 'wheat', 'berry'];
      let gx = -350 + 8;
      let any = false;
      for (const f of foods) {
        const n = st.countItem(f);
        if (n <= 0) continue;
        any = true;
        const b = this._button(
          gx + 55,
          by,
          110,
          bh,
          `${ITEMS[f].name} ×${n}`,
          () => {
            s.villagerGift(v, f);
            this.closePanel('dialog');
          },
          { size: 9 }
        );
        cont.add(b);
        gx += 118;
      }
      if (!any) {
        cont.add(s.add.text(-340, by, 'Tidak ada bahan hadiah di inventaris.', TXT(10, C.bad)).setScrollFactor(0));
      }
      addBtn('← Kembali', () => {
        this.dialogMode = 'main';
        this._renderDialog();
      });
    } else if (this.dialogMode === 'date') {
      DATE_CHOICES.forEach((c, i) => {
        const b = this._button(
          -342 + i * 132 + 62,
          by,
          124,
          26,
          c.label,
          () => {
            s.villagerDate(v, c.id);
            this.dialogMode = 'main';
            this._renderDialog();
          },
          { size: 9 }
        );
        cont.add(b);
      });
      cont.add(
        this._button(
          300,
          by,
          88,
          24,
          '← Kembali',
          () => {
            this.dialogMode = 'main';
            this._renderDialog();
          },
          { size: 9 }
        )
      );
    } else if (this.dialogMode === 'job') {
      let jx = -350 + 8;
      for (const [jk, j] of Object.entries(JOBS)) {
        if (jk === 'none') continue;
        const b = this._button(
          jx + 55,
          by,
          110,
          bh,
          j.name,
          () => {
            s.villagerSetJob(v, jk);
            this._renderDialog();
          },
          { size: 9 }
        );
        cont.add(b);
        jx += 118;
      }
      addBtn('← Kembali', () => {
        this.dialogMode = 'main';
        this._renderDialog();
      });
    }
  }
  _dialogText() {
    const v = this.dialogV;
    if (this.dialogMode === 'gift')
      return 'Pilih hadiah: villager punya Loved / Liked / Disliked — reaksi & Bond XP berbeda. (Lihat toast setelah memberi.)';
    if (this.dialogMode === 'date')
      return 'Ajak dia jalan sore. Pilih kegiatan yang paling cocok dengan kesukaannya — cocok = Bond +45, meleset = +15. Sekali per hari.';
    if (this.dialogMode === 'job')
      return 'Pilih pekerjaan untuk villager ini. Lumberjack → kayu, Farmer → urus Farm Plot, Guard → serang musuh, Gel Gardener → Slime Gel.';
    return v.d.lastLine || DIALOG.recruit;
  }
  setDialogLine(line) {
    if (this.dialogV) {
      this.dialogV.d.lastLine = line;
      if (this.panels.dialog) this._renderDialog();
    }
  }

  // ================= panel: VILLAGE (Hearth Hall) =================
  openVillage() {
    if (this.panels.village) {
      this.closePanel('village');
      return;
    }
    this.closeAllPanels();
    const s = this.scene,
      st = this.state;
    const w = 460,
      h = 320;
    const cont = this._panel('village', w, h, 'HEARTH HALL — Desa');
    const cap = st.houseCapacity(),
      used = st.residentCount();
    cont.add(
      s.add
        .text(
          -w / 2 + 16,
          -h / 2 + 40,
          `Rumah: ${used}/${cap} terisi (1 rumah = 1 penduduk) • Hari ${st.time.day} • Siege bertahan: ${st.siegeCount}`,
          TXT(11, C.text)
        )
        .setScrollFactor(0)
    );
    let y = -h / 2 + 70;
    if (st.villagers.length === 0) {
      cont.add(
        s.add
          .text(
            -w / 2 + 16,
            y,
            'Belum ada penduduk. Rekrut Wanderer (E di dekat NPC) atau tame Slime Queen saat malam (T).',
            TXT(10, C.dim)
          )
          .setScrollFactor(0)
          .setWordWrapWidth(420)
      );
    }
    for (const v of st.villagers) {
      const rank = bondRank(v.bondXp);
      const line = s.add
        .text(
          -w / 2 + 16,
          y,
          `${v.recruited ? '' : ''} ${v.name} — ${JOBS[v.job]?.name || '—'} — ♥${rank}`,
          TXT(10, v.recruited ? C.text : C.dim)
        )
        .setScrollFactor(0);
      cont.add(line);
      y += 20;
    }
    cont.add(
      s.add
        .text(-w / 2 + 16, h / 2 - 30, 'Tips: jaga desa saat malam. Bangun Hut (B) untuk slot baru.', TXT(10, C.gold))
        .setScrollFactor(0)
    );
    cont.add(this._button(w / 2 - 130, -h / 2 + 48, 150, 22, 'Hubungan (R)', () => this.openBond()));
    if (st.flags.fenOutpost) {
      cont.add(
        this._button(w / 2 - 130, -h / 2 + 22, 150, 22, 'Travel → Fen Outpost', () => this.scene.fastTravel('outpost'))
      );
    }
    sfx.play('ui');
  }

  // ================= panel: HUBUNGAN (M8) =================
  openBond() {
    if (this.panels.bond) {
      this.closePanel('bond');
      return;
    }
    this.closeAllPanels();
    const s = this.scene,
      st = this.state;
    const w = 600,
      h = 400;
    const cont = this._panel('bond', w, h, 'HUBUNGAN — daftar villager (R)');
    const partner = st.villagers.find((v) => v && v.partner);
    cont.add(
      s.add
        .text(
          -w / 2 + 16,
          -h / 2 + 40,
          partner
            ? `Partner: ${partner.name} ♥ — buff +5% ATK, +3% CRIT, hadiah tiap fajar.`
            : 'Belum ada partner. Naikkan ♥ sampai Rank 5 lalu "Jadi Partner" (villager perempuan).',
          TXT(10, partner ? C.good : C.dim)
        )
        .setScrollFactor(0)
    );
    cont.add(s.add.text(-w / 2 + 16, -h / 2 + 60, 'Nama', TXT(9, C.gold)).setScrollFactor(0));
    cont.add(s.add.text(-w / 2 + 220, -h / 2 + 60, 'Bond', TXT(9, C.gold)).setScrollFactor(0));
    cont.add(s.add.text(-w / 2 + 360, -h / 2 + 60, 'Kerja', TXT(9, C.gold)).setScrollFactor(0));
    cont.add(s.add.text(-w / 2 + 462, -h / 2 + 60, 'Status', TXT(9, C.gold)).setScrollFactor(0));
    let y = -h / 2 + 80;
    if (st.villagers.length === 0) {
      cont.add(
        s.add.text(-w / 2 + 16, y, 'Belum ada villager. Rekrut Wanderer di plaza.', TXT(10, C.dim)).setScrollFactor(0)
      );
    }
    st.villagers.slice(0, 10).forEach((v) => {
      const rank = bondRank(v.bondXp);
      const next = BOND_THRESHOLDS[rank] ?? null;
      cont.add(
        s.add
          .image(-w / 2 + 14, y + 7, v.portrait || 'portrait_0')
          .setScale(0.6)
          .setScrollFactor(0)
      );
      const nm = v.name.length > 19 ? `${v.name.slice(0, 18)}…` : v.name;
      cont.add(
        s.add
          .text(-w / 2 + 34, y, `${nm} [${v.gender === 'f' ? 'F' : 'M'}]${v.recruited ? '' : ' *'}`, TXT(10, C.text))
          .setScrollFactor(0)
      );
      cont.add(s.add.text(-w / 2 + 220, y, `♥${rank} ${bondRankName(v.bondXp)}`, TXT(10, C.pink)).setScrollFactor(0));
      cont.add(
        s.add.text(-w / 2 + 220, y + 12, next ? `${v.bondXp}/${next} XP` : 'maksimal', TXT(8, C.dim)).setScrollFactor(0)
      );
      cont.add(s.add.text(-w / 2 + 360, y, JOBS[v.job]?.name || '—', TXT(10, C.text)).setScrollFactor(0));
      const status =
        st.flags.companionId === v.id
          ? 'sedang ikut'
          : v.partner
            ? '♥ PARTNER'
            : v.gender === 'f' && rank >= PARTNER_RANK
              ? 'siap dipacari'
              : v.gender === 'f'
                ? 'bisa didekati'
                : 'teman kerja';
      cont.add(s.add.text(-w / 2 + 462, y, status, TXT(9, v.partner ? C.good : C.dim)).setScrollFactor(0));
      y += 26;
    });
    // ekspedisi harian (M9)
    const exp = st.flags.expedition;
    const compV = st.flags.companionId ? st.villagers.find((vv) => vv.id === st.flags.companionId) : null;
    cont.add(
      s.add
        .text(
          -w / 2 + 16,
          h / 2 - 100,
          `${compV ? `Teman seperjalanan: ${compV.name} — HP & serangan otomatis, Bond +3 tiap kill.` : 'Belum ada teman seperjalanan. Tombol IKUT JALAN ada di dialog villager Rank 3+.'}\n${expeditionLine(exp)}`,
          TXT(9, compV ? C.pink : C.dim)
        )
        .setScrollFactor(0)
        .setWordWrapWidth(w - 40)
    );
    cont.add(
      s.add
        .text(
          -w / 2 + 16,
          h / 2 - 58,
          'Tips: hadiah "Loved" +40, pujian +15/hari, jalan sore +45 kalau cocok. Tanda * = belum direkrut. Laki-laki tetap bisa direkrut, dikasih hadiah, kerja, & diajak pergi.',
          TXT(9, C.dim)
        )
        .setScrollFactor(0)
        .setWordWrapWidth(w - 170)
    );
    cont.add(this._button(w / 2 - 60, h / 2 - 38, 96, 22, 'Tutup', () => this.closePanel('bond'), { size: 9 }));
    sfx.play('ui');
    this.refreshAll();
  }

  // ================= panel: SHOP (Peddler Mira, M7) =================
  openShop() {
    const sc = this.scene;
    if (sc.peddlerOpen === false) {
      this.toast('Peddler Mira sudah menutup gerobak. Kembali saat fajar.', C.bad);
      return;
    }
    if (this.panels.shop) {
      this.closePanel('shop');
      return;
    }
    this.closeAllPanels();
    const s = this.scene,
      st = this.state;
    const w = 680,
      h = 424;
    const cont = this._panel('shop', w, h, `${PEDDLER.name.toUpperCase()} — jalur dagang`);
    const left = -w / 2 + 16,
      colW = (w - 44) / 2,
      right = 4;
    const route = st.flags.tradeRoute
      ? 'TERBUKA'
      : st.flags.fenOutpost
        ? 'belum (bisa dibuka)'
        : 'belum (butuh Fen Outpost)';
    const info = s.add
      .text(
        left,
        -h / 2 + 40,
        `Gold ${st.gold}g • Hari ${st.time.day} • Jalur dagang: ${route} • Kontrak selesai: ${st.flags.ordersDone || 0}`,
        TXT(10, C.dim)
      )
      .setScrollFactor(0);
    cont.add(info);
    const hdr = (x, txt) => cont.add(s.add.text(x, -h / 2 + 62, txt, TXT(11, C.gold)).setScrollFactor(0));
    hdr(left, 'BELI — stok hari ini');
    hdr(right + w / 2 - colW, 'JUAL — barangmu');
    // garis pemisah
    const line = s.add.graphics();
    line.lineStyle(1, C.border, 0.55);
    line.lineBetween(right - 8, -h / 2 + 58, right - 8, h / 2 - 92);
    cont.add(line);

    const stock = sc.shopStock();
    const rowH = 25;
    stock.slice(0, 9).forEach((row, i) => {
      const y = -h / 2 + 82 + i * rowH;
      cont.add(s.add.image(left + 9, y + 8, ITEMS[row.key].icon).setScrollFactor(0));
      cont.add(
        s.add
          .text(left + 22, y, `${ITEMS[row.key].name}`, TXT(10, st.gold >= row.price ? C.text : C.dim))
          .setScrollFactor(0)
      );
      cont.add(s.add.text(left + 22, y + 12, `stok ${row.n}`, TXT(8, C.dim)).setScrollFactor(0));
      cont.add(
        s.add
          .text(left + colW - 96, y + 2, `${row.price}g`, TXT(10, C.gold))
          .setOrigin(1, 0)
          .setScrollFactor(0)
      );
      cont.add(
        this._button(left + colW - 52, y + 8, 52, 20, 'Beli', () => this.scene.buyShopRow(row.key), {
          size: 9,
          disabled: st.gold < row.price,
        })
      );
    });

    // jual: 9 barang paling berharga yang kamu punya
    const sellables = Object.keys(ITEMS)
      .filter((k) => ITEMS[k].sell > 0 && st.countItem(k) > 0)
      .sort((a, b) => ITEMS[b].sell * st.countItem(b) - ITEMS[a].sell * st.countItem(a))
      .slice(0, 9);
    if (sellables.length === 0) {
      cont.add(
        s.add
          .text(right + w / 2 - colW + 6, -h / 2 + 82, 'Belum ada barang yang bisa dijual.', TXT(10, C.dim))
          .setScrollFactor(0)
      );
    }
    sellables.forEach((key, i) => {
      const y = -h / 2 + 82 + i * rowH;
      const x0 = right + w / 2 - colW + 6;
      const price = sellPrice(key, st.time.day, !!st.flags.tradeRoute);
      cont.add(s.add.image(x0 + 9, y + 8, ITEMS[key].icon).setScrollFactor(0));
      cont.add(s.add.text(x0 + 22, y, ITEMS[key].name, TXT(10, C.text)).setScrollFactor(0));
      cont.add(s.add.text(x0 + 22, y + 12, `punya ${st.countItem(key)}`, TXT(8, C.dim)).setScrollFactor(0));
      cont.add(
        s.add
          .text(x0 + colW - 96, y + 2, `+${price}g`, TXT(10, C.good))
          .setOrigin(1, 0)
          .setScrollFactor(0)
      );
      cont.add(this._button(x0 + colW - 52, y + 8, 52, 20, 'Jual', () => this.scene.sellShopRow(key), { size: 9 }));
    });

    // kontrak
    const o = st.flags.order;
    const boxY = h / 2 - 88;
    const g = s.add.graphics();
    rr(g, left, boxY, w - 32, 46, 6, C.slot, C.border, 1);
    cont.add(g);
    if (o) {
      const have = st.countItem(o.key);
      cont.add(
        s.add
          .text(
            left + 10,
            boxY + 6,
            `KONTRAK HARI INI: bawa ${o.n}× ${ITEMS[o.key].name} → ${o.gold}g + ${o.xp} XP`,
            TXT(10, C.gold)
          )
          .setScrollFactor(0)
      );
      cont.add(
        s.add
          .text(
            left + 10,
            boxY + 22,
            have >= o.n ? `Siap diserahkan (kamu punya ${have}).` : `Kurang ${o.n - have} lagi (kamu punya ${have}).`,
            TXT(9, have >= o.n ? C.good : C.dim)
          )
          .setScrollFactor(0)
      );
      cont.add(
        this._button(w / 2 - 90, boxY + 23, 76, 20, 'Serahkan', () => this.scene.deliverShopOrder(), {
          size: 9,
          disabled: have < o.n,
        })
      );
    }
    // tombol bawah
    const by = h / 2 - 26;
    if (!st.flags.tradeRoute) {
      const canRoute = !!st.flags.fenOutpost && st.gold >= 150;
      cont.add(
        this._button(left + 86, by, 172, 22, 'Buka Jalur Dagang (150g)', () => this.scene.buyTradeRoute(), {
          size: 9,
          disabled: !canRoute,
        })
      );
    } else {
      cont.add(
        s.add
          .text(left + 6, by - 6, 'Jalur dagang aktif: harga jual +12%, stok Rank 2 tersedia.', TXT(9, C.good))
          .setScrollFactor(0)
      );
    }
    cont.add(this._button(w / 2 - 60, by, 96, 22, 'Tutup (Esc)', () => this.closePanel('shop'), { size: 9 }));
    sfx.play('ui');
    this.scene.tutorialNotify('shop_opened');
    this.refreshAll();
  }

  // ================= panel: TRAVEL (Fen Outpost) =================
  openTravel() {
    if (this.panels.travel) {
      this.closePanel('travel');
      return;
    }
    this.closeAllPanels();
    const s = this.scene,
      st = this.state;
    const w = 440,
      h = 250;
    const cont = this._panel('travel', w, h, 'FEN OUTPOST — jalur cepat');
    cont.add(
      s.add
        .text(
          -w / 2 + 18,
          -h / 2 + 42,
          'Api unggun penjaga rawa. Istirahat memulihkan HP penuh dan menyimpan progress. Jalur cepat menghubungkan outpost ini dengan Hearth Hall di desa.',
          TXT(10, C.dim)
        )
        .setScrollFactor(0)
        .setWordWrapWidth(w - 36)
    );
    cont.add(
      s.add
        .text(
          -w / 2 + 18,
          -h / 2 + 92,
          `HP ${Math.ceil(st.player.hp)}/${st.player.maxHp} • Gold ${st.gold} • Sigil ${st.countItem('warden_sigil')}`,
          TXT(11, C.gold)
        )
        .setScrollFactor(0)
    );
    cont.add(
      this._button(0, 8, 250, 28, 'Istirahat (HP penuh + save)', () => {
        this.scene.useOutpost();
        this.closePanel('travel');
      })
    );
    cont.add(this._button(0, 48, 250, 28, 'Teleport → Hearth Hall', () => this.scene.fastTravel('hearth')));
    cont.add(this._button(0, 88, 140, 24, 'Tutup', () => this.closePanel('travel')));
    sfx.play('ui');
  }

  // ================= panel: PAUSE & HELP =================
  openPause() {
    if (this.panels.pause) {
      this.closePanel('pause');
      return;
    }
    this.closeAllPanels();
    const s = this.scene;
    const w = 340,
      h = 380;
    const cont = this._panel('pause', w, h, '⏸ PAUSE');
    const mk = (label, cb, y) => cont.add(this._button(0, y, 220, 30, label, cb));
    mk('▶ Lanjutkan', () => this.closePanel('pause'), -128);
    mk('Simpan & Menu', () => this.scene.saveAndQuit(), -92);
    mk('Bantuan', () => this.openHelp(), -56);
    // aksesibilitas game feel (skill game-feel): getar, kilat, gerak minim
    const feel = this.scene.feelSet;
    for (const [key, dy] of [
      ['shake', -14],
      ['flash', 22],
      ['reduceMotion', 58],
    ]) {
      mk(
        settingLabel(feel, key),
        () => {
          this.scene.feelSet = cycleSetting(this.scene.feelSet, key);
          if (this.state.flags) this.state.flags.feel = { ...this.scene.feelSet };
          if (key === 'shake' && !this.scene.feelSet.shake) this.scene.feel.trauma = 0;
          this.closePanel('pause');
          this.openPause();
        },
        dy
      );
    }
    mk(
      'Hapus Save (menu baru)',
      () => {
        if (confirm('Hapus save dan kembali ke menu?')) this.scene.resetToMenu();
      },
      98
    );
    sfx.play('ui');
  }
  openHelp() {
    this.closePanel('help');
    const s = this.scene;
    const w = 560,
      h = 420;
    const cont = this._panel('help', w, h, ' BANTUAN — Kontrol & Cara Main');
    let y = -h / 2 + 44;
    for (const [k, v] of HELP_TEXT) {
      cont.add(s.add.text(-w / 2 + 16, y, k, TXT(11, C.gold)).setScrollFactor(0));
      cont.add(
        s.add
          .text(-w / 2 + 150, y, v, TXT(10, C.text))
          .setScrollFactor(0)
          .setWordWrapWidth(390)
      );
      y += 24;
    }
    cont.add(
      s.add
        .text(
          -w / 2 + 16,
          h / 2 - 34,
          'Tujuan: jelajahi 2 region, farming, loot, rekrut villager (♥ Bond naik dari hadiah), taklukkan Rootmaw Burrow, jinakkan Slime Queen.',
          TXT(10, C.text)
        )
        .setScrollFactor(0)
        .setWordWrapWidth(520)
    );
  }
}
