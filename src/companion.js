// ============================================================
// companion.js — teman seperjalanan (M9). Bukan penduduk yang kerja
// di desa: dia ikut player, menyerang musuh terdekat, bisa tumbang,
// lalu bangun sendiri. Semua state disimpan di d.villager (bond/dst).
// ============================================================
import { COMPANION, companionStats } from './party.js';
import { bondRank } from './entities.js';
import { sfx } from './sfx.js';

export class Companion {
  constructor(scene, villagerData) {
    this.scene = scene;
    this.d = villagerData;
    const st = scene.state;
    const rank = bondRank(villagerData.bondXp);
    const stats = companionStats(rank, st.player.level);
    this.rank = rank;
    this.maxHp = stats.hp;
    this.hp = stats.hp;
    this.atk = stats.atk;
    this.crit = stats.crit;
    this.downed = false;
    this.reviveAt = 0;
    this.nextAtk = 0;
    this.invulnUntil = 0;
    this.hudT = 0;
    this.swingT = 0;
    const tex = villagerData.tex || 'vill_1';
    const x = scene.player.x - 34,
      y = scene.player.y + 18;
    this.spr = scene.add.sprite(x, y, tex).setDepth(6);
    this.spr.setFlipX(true);
    this.nameText = scene.add
      .text(x, y - 26, villagerData.name.split(' ')[0], {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#ff9ad5',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.bar = scene.add.graphics().setDepth(9);
    this.swing = scene.add.image(x, y, 'swing').setDepth(8).setVisible(false).setAlpha(0.8);
    this._syncHud(true);
  }

  get x() {
    return this.spr.x;
  }
  get y() {
    return this.spr.y;
  }

  destroy() {
    this.spr.destroy();
    this.nameText.destroy();
    this.bar.destroy();
    this.swing.destroy();
    this.scene.ui.setCompanion(null);
    this.destroyed = true;
  }

  // teleport ke sisi player (dipakai saat masuk dungeon / fast travel)
  warpToPlayer() {
    if (!this.spr.active) return;
    const p = this.scene.player;
    this.spr.setPosition(p.x - 34, p.y + 18);
  }

  hurt(dmg) {
    if (this.downed || this.hp <= 0) return;
    this.hp -= dmg;
    this.spr.setTintFill(0xff7777);
    this.scene.time.delayedCall(90, () => this.spr.active && this.spr.clearTint());
    this.scene.floatText(this.spr.x, this.spr.y - 20, `-${dmg}`, '#ff9ad5');
    if (this.hp <= 0) this._down();
    this._syncHud(true);
  }

  _down() {
    this.hp = 0;
    this.downed = true;
    this.reviveAt = this.scene.time.now + COMPANION.reviveMs;
    this.spr.setAlpha(0.4);
    this.spr.setTint(0x8888aa);
    this.scene.ui.toast(`${this.d.name} tumbang! Dia akan bangun sendiri sebentar lagi.`, '#e06a6a', 3400);
  }

  revive(full = false) {
    this.downed = false;
    this.hp = Math.round(this.maxHp * (full ? 1 : 0.45));
    this.spr.setAlpha(1);
    this.spr.clearTint();
    this.scene.floatText(this.spr.x, this.spr.y - 24, 'BANGUN!', '#8ce87f');
    this._syncHud(true);
  }

  _syncHud(force) {
    const now = this.scene.time.now;
    if (!force && now < this.hudT) return;
    this.hudT = now + 120;
    this.scene.ui.setCompanion({
      name: this.d.name,
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: this.maxHp,
      downed: this.downed,
      rank: this.rank,
    });
  }

  update(time, delta) {
    if (!this.spr.active) return;
    const scene = this.scene;
    const p = scene.player;
    const dt = delta / 1000;

    // ---- ikut player (lerp halus, nyusul kalau kejauhan) ----
    const tx = p.x - 34,
      ty = p.y + 18;
    const dx = tx - this.spr.x,
      dy = ty - this.spr.y;
    const dist = Math.hypot(dx, dy);
    if (dist > COMPANION.teleportDist) {
      this.spr.setPosition(tx, ty);
    } else if (dist > 6) {
      const step = Math.min(dist, COMPANION.speed * dt * (dist > 90 ? 1.5 : 1));
      this.spr.x += (dx / dist) * step;
      this.spr.y += (dy / dist) * step;
      if (Math.abs(dx) > 2) this.spr.setFlipX(dx < 0);
    }

    // ---- tumbang ----
    if (this.downed) {
      if (time >= this.reviveAt) this.revive();
      this.nameText.setPosition(this.spr.x, this.spr.y - 26);
      this._syncHud();
      return;
    }

    // ---- kena serang musuh yang nempel ----
    if (time >= this.invulnUntil) {
      for (const e of scene.enemies.getChildren()) {
        if (!e.active || e.hp <= 0 || e.yielded) continue;
        const d = Math.hypot(e.x - this.spr.x, e.y - this.spr.y);
        if (d < 22) {
          this.invulnUntil = time + 700;
          this.hurt(Math.max(1, Math.round(e.atk * 0.55)));
          break;
        }
      }
    }

    // ---- serang musuh terdekat ----
    if (time >= this.nextAtk) {
      let target = null,
        bd = COMPANION.range;
      for (const e of scene.enemies.getChildren()) {
        if (!e.active || e.hp <= 0 || e.yielded) continue;
        const d = Math.hypot(e.x - this.spr.x, e.y - this.spr.y);
        if (d < bd) {
          bd = d;
          target = e;
        }
      }
      if (target) {
        this.nextAtk = time + COMPANION.cd;
        const ang = Math.atan2(target.y - this.spr.y, target.x - this.spr.x);
        this.spr.setFlipX(target.x < this.spr.x);
        this.swing.setPosition(this.spr.x + Math.cos(ang) * 16, this.spr.y + Math.sin(ang) * 16);
        this.swing.setRotation(ang).setVisible(true).setAlpha(0.85).setScale(0.9);
        scene.tweens.add({
          targets: this.swing,
          alpha: 0,
          scale: 1.15,
          duration: 170,
          onComplete: () => this.swing.setVisible(false),
        });
        const crit = Math.random() * 100 < this.crit;
        const dmg = Math.round(this.atk * (0.9 + Math.random() * 0.25) * (crit ? 1.6 : 1));
        scene.time.delayedCall(70, () => {
          if (!target.active || target.hp <= 0) return;
          target.hit(dmg, this.spr.x, this.spr.y, crit);
          scene.floatText(target.x, target.y - 18, `${crit ? 'CRIT ' : ''}-${dmg}`, '#ffb2e0');
          sfx.play(crit ? 'crit' : 'hit');
        });
      }
    }

    // ---- bar HP di atas kepala + nama ----
    this.nameText.setPosition(this.spr.x, this.spr.y - 26);
    this.bar.clear();
    if (this.hp < this.maxHp) {
      const w = 26;
      this.bar.fillStyle(0x000000, 0.6);
      this.bar.fillRect(this.spr.x - w / 2, this.spr.y - 34, w, 4);
      this.bar.fillStyle(0xff9ad5, 1);
      this.bar.fillRect(this.spr.x - w / 2 + 1, this.spr.y - 33, (w - 2) * Math.max(0, this.hp / this.maxHp), 2);
    }
    this._syncHud();
  }
}
