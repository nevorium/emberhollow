// ============================================================
// state.js — model data game: inventaris, hotbar, equipment,
// storage, gold, statistik player, bangunan, villager, waktu.
// + save/load ke localStorage.
// ============================================================
import { ITEMS, INV_SLOTS, HOTBAR_SLOTS, STORAGE_SLOTS, FISTS, DAY_LEN, PHASES } from './data.js';

const SAVE_KEY = 'emberhollow_save_v1';

export function xpNeeded(level) {
  return Math.round(30 * Math.pow(level, 1.5));
}

export class GameState {
  constructor() {
    this.inv = Array(INV_SLOTS).fill(null); // {key, n}
    this.hotbar = Array(HOTBAR_SLOTS).fill(null);
    this.storage = Array(STORAGE_SLOTS).fill(null); // storehouse
    this.equipment = { weapon: null, armor: null, charm: null, axe: null, pick: null };
    this.gold = 0;
    this.player = { x: 0, y: 0, hp: 100, maxHp: 100, level: 1, xp: 0, baseAtk: 0, baseDef: 0 };
    this.buffs = []; // {atkPct, until}
    this.buildings = []; // {id, type, tx, ty, crop?}
    this.villagers = []; // lihat entities.js
    this.destroyed = []; // id obstacle yang sudah hancur
    this.time = { day: 1, t: 20 }; // mulai pagi
    this.siegeCount = 0;
    this.grudge = 0;
    this.tutorialStep = 0;
    this.selectedSlot = 0;
    this.flags = {}; // progress tutorial / event (moved, hotbarSwitches, dst.)
    this.stats = { kills: 0, crafted: 0, harvested: 0 };
  }

  // ---------- inventory helpers ----------
  static maxStack(key) {
    return ITEMS[key].stack ?? 1;
  }

  countItem(key) {
    let n = 0;
    for (const s of [...this.inv, ...this.hotbar, ...this.storage]) if (s && s.key === key) n += s.n;
    for (const k of Object.keys(this.equipment)) {
      const e = this.equipment[k];
      if (e && e.key === key) n += 1;
    }
    return n;
  }

  // tambah item: inventaris dulu, lalu storage (overflow pouch ala GDD)
  addItem(key, n = 1) {
    let left = n;
    const containers = [this.inv, this.hotbar, this.storage];
    for (const c of containers) {
      if (left <= 0) break;
      const max = GameState.maxStack(key);
      // gabung stack yang ada
      for (const s of c) {
        if (left <= 0) break;
        if (s && s.key === key && s.n < max) {
          const add = Math.min(max - s.n, left);
          s.n += add;
          left -= add;
        }
      }
      // slot kosong
      for (let i = 0; i < c.length && left > 0; i++) {
        if (!c[i]) {
          const add = Math.min(max, left);
          c[i] = { key, n: add };
          left -= add;
        }
      }
    }
    return n - left; // jumlah yang benar-benar masuk
  }

  removeItem(key, n = 1) {
    let left = n;
    const containers = [this.hotbar, this.inv, this.storage];
    for (const c of containers) {
      for (let i = c.length - 1; i >= 0 && left > 0; i--) {
        const s = c[i];
        if (s && s.key === key) {
          const take = Math.min(s.n, left);
          s.n -= take;
          left -= take;
          if (s.n <= 0) c[i] = null;
        }
      }
      if (left <= 0) break;
    }
    return n - left;
  }

  hasItems(cost) {
    return Object.entries(cost).every(([k, v]) => this.countItem(k) >= v);
  }
  payCost(cost) {
    for (const [k, v] of Object.entries(cost)) this.removeItem(k, v);
  }

  // ---------- equipment & statistik ----------
  getStats(now = 0) {
    const w = this.equipment.weapon ? ITEMS[this.equipment.weapon.key] : null;
    const a = this.equipment.armor ? ITEMS[this.equipment.armor.key] : null;
    const ch = this.equipment.charm ? ITEMS[this.equipment.charm.key] : null;
    let atkPct = 0;
    this.buffs = this.buffs.filter((b) => b.until > now);
    for (const b of this.buffs) atkPct += b.atkPct;
    // partner (M8) memberi buff permanen
    const partner = this.villagers ? this.villagers.find((v) => v && v.partner) : null;
    const pAtk = partner ? 5 : 0,
      pCrit = partner ? 3 : 0;
    const base = {
      atk: (w ? w.atk : FISTS.atk) + 2 * (this.player.level - 1),
      def: (a ? a.def : 0) + this.player.baseDef,
      crit: 5 + (ch ? ch.crit : 0) + pCrit,
      range: w ? w.range : FISTS.range,
      cd: w ? w.cd : FISTS.cd,
      regen: ch && ch.regen ? ch.regen : 0,
      goldPct: ch && ch.goldPct ? ch.goldPct : 0,
      atkPct: atkPct + pAtk,
      partner: partner ? partner.name : null,
    };
    return base;
  }

  addXp(n) {
    this.player.xp += n;
    let leveled = 0;
    while (this.player.xp >= xpNeeded(this.player.level) && this.player.level < 40) {
      this.player.xp -= xpNeeded(this.player.level);
      this.player.level++;
      this.player.maxHp += 12;
      leveled++;
    }
    if (leveled > 0) {
      this.player.hp = this.player.maxHp; // heal saat level up
    }
    return leveled;
  }

  // ---------- waktu ----------
  phase() {
    for (const p of PHASES) if (this.time.t < p.until) return p;
    return PHASES[PHASES.length - 1];
  }
  advanceTime(dt) {
    this.time.t += dt;
    if (this.time.t >= DAY_LEN) {
      this.time.t -= DAY_LEN;
      this.time.day++;
    }
  }

  // ---------- rumah / kapasitas ----------
  houseCapacity() {
    return this.buildings.filter((b) => b.type === 'hut').length;
  }
  residentCount() {
    return this.villagers.filter((v) => v.recruited).length;
  }
  hasStorehouse() {
    return this.buildings.some((b) => b.type === 'storehouse');
  }
  hasWorkbench() {
    return this.buildings.some((b) => b.type === 'workbench');
  }

  // ---------- save / load ----------
  serialize() {
    return JSON.stringify({
      v: 1,
      inv: this.inv,
      hotbar: this.hotbar,
      storage: this.storage,
      equipment: this.equipment,
      gold: this.gold,
      player: this.player,
      buffs: this.buffs,
      buildings: this.buildings,
      villagers: this.villagers,
      destroyed: this.destroyed,
      time: this.time,
      siegeCount: this.siegeCount,
      grudge: this.grudge,
      tutorialStep: this.tutorialStep,
      selectedSlot: this.selectedSlot,
      flags: this.flags,
      stats: this.stats,
    });
  }

  deserialize(json) {
    try {
      const d = JSON.parse(json);
      if (!d || d.v !== 1) return false;
      Object.assign(this, {
        inv: d.inv,
        hotbar: d.hotbar,
        storage: d.storage,
        equipment: d.equipment,
        gold: d.gold,
        player: d.player,
        buffs: d.buffs || [],
        buildings: d.buildings,
        villagers: d.villagers,
        destroyed: d.destroyed || [],
        time: d.time,
        siegeCount: d.siegeCount,
        grudge: d.grudge || 0,
        tutorialStep: d.tutorialStep || 0,
        selectedSlot: d.selectedSlot || 0,
        flags: d.flags || {},
        stats: d.stats || { kills: 0, crafted: 0, harvested: 0 },
      });
      return true;
    } catch (e) {
      return false;
    }
  }
}

export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, state.serialize());
    return true;
  } catch (e) {
    return false;
  }
}
export function loadSave() {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch (e) {
    return null;
  }
}
export function hasSave() {
  return !!loadSave();
}
export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
}

// ---------- starter kit (GDD §18) ----------
export function applyStarterKit(st) {
  st.gold = 50;
  st.player.maxHp = 100;
  st.player.hp = 100;
  // item awal masuk inventaris
  st.addItem('plank', 20);
  st.addItem('stone', 10);
  st.addItem('fiber', 15);
  st.addItem('bread', 3);
  st.addItem('minor_potion', 2);
  st.addItem('rope', 2);
  st.addItem('wheat_seed', 4);
  st.addItem('berry', 5);
  // starter gear masuk inventaris (belum ter-equip, tutorial yang mengarahkan)
  st.addItem('wood_sword', 1);
  st.addItem('cloth_tunic', 1);
  st.addItem('axe_basic', 1);
  st.addItem('pick_basic', 1);
  // hotbar: 1 sword? hotbar untuk konsumsi & material; senjata lewat equipment
  st.hotbar[0] = { key: 'bread', n: 3 };
  st.hotbar[1] = { key: 'minor_potion', n: 2 };
  st.hotbar[2] = { key: 'rope', n: 2 };
  st.hotbar[3] = { key: 'wheat_seed', n: 4 };
  st.hotbar[4] = { key: 'berry', n: 5 };
  // keluarkan dari inv agar tidak dobel (addItem mengisi inv; pindahkan manual)
  const moveOut = (key, n) => {
    let left = n;
    for (let i = 0; i < st.inv.length && left > 0; i++) {
      const s = st.inv[i];
      if (s && s.key === key) {
        const t = Math.min(s.n, left);
        s.n -= t;
        left -= t;
        if (s.n <= 0) st.inv[i] = null;
      }
    }
  };
  moveOut('bread', 3);
  moveOut('minor_potion', 2);
  moveOut('rope', 2);
  moveOut('wheat_seed', 4);
  moveOut('berry', 5);
}
