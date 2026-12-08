// ============================================================
// entities.js — Player, Enemy, Villager, Drop (loot di tanah)
// ============================================================
import Phaser from 'phaser';
import { ENEMIES, ITEMS, JOBS, TILE } from './data.js';
import { sfx } from './sfx.js';
import { entityDepth, feetOf } from './gfx/depth.js';

export const BOND_THRESHOLDS = [0, 100, 300, 600, 1000];
export function bondRank(xp) {
  let r = 1;
  for (let i = 1; i < BOND_THRESHOLDS.length; i++) if (xp >= BOND_THRESHOLDS[i]) r = i + 1;
  return Math.min(5, r);
}
// nama rank (M8) — dipakai dialog, panel hubungan, dan toast
export const BOND_RANK_NAMES = ['Kenalan Baru', 'Teman', 'Akrab', 'Dekat', 'Kekasih'];
export function bondRankName(xp) {
  return BOND_RANK_NAMES[bondRank(xp) - 1];
}

// ------------------------------------------------------------
export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'player');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(entityDepth(feetOf(this)));
    this.body.setSize(16, 16);
    this.body.setOffset(4, 14);
    this.speed = 170;
    this.speedMul = 1; // 1 = normal, <1 saat di tanah rawa (Ashen Fen)
    this.nextAttack = 0;
    this.nextDash = 0;
    this.dashUntil = 0;
    this.dashDir = { x: 1, y: 0 };
    this.invulnUntil = 0;
    this.aimAngle = -Math.PI / 2;
    this.movedDist = 0;
    this.keys = scene.input.keyboard.addKeys('W,A,S,D,SHIFT');
    this.cursors = scene.input.keyboard.createCursorKeys();
  }

  moveVector() {
    let x = 0,
      y = 0;
    const k = this.keys,
      c = this.cursors;
    if (k.A.isDown || c.left.isDown) x -= 1;
    if (k.D.isDown || c.right.isDown) x += 1;
    if (k.W.isDown || c.up.isDown) y -= 1;
    if (k.S.isDown || c.down.isDown) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  update(time, delta) {
    const dt = delta / 1000;
    const mv = this.moveVector();
    if (time < this.dashUntil) {
      this.setVelocity(this.dashDir.x * 540, this.dashDir.y * 540);
    } else {
      this.setVelocity(mv.x * this.speed * this.speedMul, mv.y * this.speed * this.speedMul);
      if (mv.x !== 0 || mv.y !== 0) {
        this.movedDist += this.speed * dt;
        this.lastDir = { x: mv.x, y: mv.y };
      }
    }
    if (mv.x < 0) this.setFlipX(true);
    else if (mv.x > 0) this.setFlipX(false);
    this.setDepth(entityDepth(feetOf(this)));
    // regen dari charm (di luar combat kasar: selalu jalan, kecil)
    const st = this.scene.state;
    const s = st.getStats(time / 1000);
    if (s.regen > 0 && st.player.hp < st.player.maxHp) {
      st.player.hp = Math.min(st.player.maxHp, st.player.hp + ((st.player.maxHp * s.regen) / 100) * dt);
    }
  }

  tryDash(time) {
    if (time < this.nextDash) return false;
    const mv = this.lastDir || this.moveVector();
    if (mv.x === 0 && mv.y === 0) return false;
    this.nextDash = time + 1500;
    this.dashUntil = time + 160;
    this.dashDir = mv;
    this.invulnUntil = time + 320;
    sfx.play('dash');
    return true;
  }
}

// ------------------------------------------------------------
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, type, level = 1, raid = false) {
    const d = ENEMIES[type];
    super(scene, x, y, d.tex);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(entityDepth(y + d.h / 2));
    this.type = type;
    this.def = d;
    this.raid = raid;
    this.level = level;
    this.maxHp = Math.round(d.hp * (1 + 0.12 * (level - 1)) * (d.boss ? 1 : 1));
    this.hp = this.maxHp;
    this.atk = Math.round(d.atk * (1 + 0.08 * (level - 1)));
    this.body.setSize(d.w, d.h);
    this.body.setOffset((this.width - d.w) / 2, (this.height - d.h) / 2);
    this.hitUntil = 0;
    this.nextAct = 0;
    this.state = 'wander';
    this.stateUntil = 0;
    this.summonT = 6000;
    this.yielded = false;
    this.bar = scene.add.graphics().setDepth(9);
    // aura khas musuh Ashen Fen biar kebaca di tanah abu
    const glowCol = { bog_wraith: 0x5fc0b0, cinder_boar: 0xe0702a, fen_warden: 0xe0702a }[type];
    if (glowCol) {
      this.glow = scene.add
        .circle(x, y + 8, type === 'fen_warden' ? 24 : 15, glowCol, 0.18)
        .setDepth(3)
        .setBlendMode(Phaser.BlendModes.ADD);
      if (type === 'bog_wraith')
        scene.tweens.add({ targets: this.glow, alpha: 0.05, duration: 900, yoyo: true, repeat: -1 });
    }
  }

  hit(dmg, fromX, fromY, crit) {
    if (this.hp <= 0) return false;
    this.hp -= dmg;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => {
      if (this.active) this.clearTint();
    });
    const ang = Math.atan2(this.y - fromY, this.x - fromX);
    this.setVelocity(Math.cos(ang) * (crit ? 320 : 220), Math.sin(ang) * (crit ? 320 : 220));
    this.scene.time.delayedCall(120, () => {
      if (this.active && !this.def.boss) this.setVelocity(0, 0);
    });
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.scene.onEnemyKilled(this, false);
    this.bar.destroy();
    if (this.aura) this.aura.destroy();
    if (this.glow) this.glow.destroy();
    this.destroy();
  }

  update(time, delta) {
    const scene = this.scene;
    const p = scene.player;
    if (this.hp <= 0) return;
    if (this.aura) this.aura.setPosition(this.x, this.y);
    if (this.glow) this.glow.setPosition(this.x, this.y + 8);
    this.setDepth(entityDepth(this.y + this.displayHeight / 2));
    const dt = delta;
    const dist = Phaser.Math.Distance.Between(this.x, this.y, p.x, p.y);

    // bar HP
    this.bar.clear();
    if (this.def.boss || this.def.elite || this.maxHp > 80 || this.hp < this.maxHp) {
      const w = this.def.boss ? 60 : 28;
      this.bar.fillStyle(0x000000, 0.65);
      this.bar.fillRect(this.x - w / 2, this.y - this.displayHeight / 2 - 10, w, 5);
      const ratio = Math.max(0, this.hp / this.maxHp);
      this.bar.fillStyle(this.def.boss ? 0xc05ae0 : 0x5ec24e, 1);
      this.bar.fillRect(this.x - w / 2 + 1, this.y - this.displayHeight / 2 - 9, (w - 2) * ratio, 3);
    }

    if (this.yielded) {
      this.setVelocity(0, 0);
      return;
    }

    if (this.type === 'slime') {
      if (time >= this.nextAct && dist < 420) {
        this.nextAct = time + 750 + Math.random() * 350;
        const ang = Math.atan2(p.y - this.y, p.x - this.x);
        scene.tweens.add({
          targets: this,
          x: this.x + Math.cos(ang) * 34,
          y: this.y + Math.sin(ang) * 34,
          duration: 260,
          ease: 'Quad.out',
        });
      }
    } else if (this.type === 'boar' || this.type === 'cinder_boar') {
      if (this.state === 'wander' || this.state === 'chase') {
        if (dist < 260) {
          this.state = 'tele';
          this.stateUntil = time + 480;
          this.setTint(0xff8866);
        } else this.setVelocity((p.x > this.x ? 1 : -1) * this.def.speed * 0.4, 0);
      }
      if (this.state === 'tele' && time >= this.stateUntil) {
        this.clearTint();
        this.state = 'charge';
        this.stateUntil = time + 420;
        const ang = Math.atan2(p.y - this.y, p.x - this.x);
        this.setVelocity(Math.cos(ang) * 340, Math.sin(ang) * 340);
      } else if (this.state === 'charge' && time >= this.stateUntil) {
        this.state = 'rest';
        this.stateUntil = time + 900;
        this.setVelocity(0, 0);
      } else if (this.state === 'rest' && time >= this.stateUntil) {
        this.state = 'wander';
      }
    } else if (this.type === 'queen') {
      // jalan pelan ke player + summon slime
      if (dist > 120) {
        const ang = Math.atan2(p.y - this.y, p.x - this.x);
        this.setVelocity(Math.cos(ang) * this.def.speed, Math.sin(ang) * this.def.speed);
      } else this.setVelocity(0, 0);
      this.summonT -= dt;
      if (this.summonT <= 0 && scene.enemies.countActive() < 14) {
        this.summonT = 6500;
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * Math.PI * 2;
          scene.spawnEnemy('slime', this.x + Math.cos(a) * 40, this.y + Math.sin(a) * 40, this.level, true);
        }
        scene.floatText(this.x, this.y - 30, '...!', '#cf9ff5');
      }
      // yield check
      if (!this.yielded && this.hp <= this.maxHp * 0.15) {
        this.yielded = true;
        this.setVelocity(0, 0);
        scene.onQueenYielded(this);
      }
    } else if (this.type === 'bog_wraith') {
      // melayang mengejar + kadang berkedip dekat player
      if (dist < 460) {
        const ang = Math.atan2(p.y - this.y, p.x - this.x);
        this.setVelocity(Math.cos(ang) * this.def.speed * 0.75, Math.sin(ang) * this.def.speed * 0.75);
        if (time >= this.nextAct) {
          this.nextAct = time + 2600 + Math.random() * 900;
          if (dist > 70 && dist < 300) {
            const hop = 40 + Math.random() * 30;
            this.setAlpha(0.35);
            scene.tweens.add({
              targets: this,
              x: this.x + Math.cos(ang) * hop,
              y: this.y + Math.sin(ang) * hop,
              alpha: 0.9,
              duration: 220,
            });
          }
        }
        this.y += Math.sin(time / 220) * 0.15;
      } else this.setVelocity(0, 0);
    } else if (this.type === 'fen_warden') {
      // elite lambat: kejar kalau player dekat (leash: tidak mengejar sampai desa)
      if (dist < 430) this.aggro = true;
      if (this.aggro && dist > 620) this.aggro = false;
      if (!this.aggro) {
        this.setVelocity(0, 0);
        return;
      }
      if (dist > 58) {
        const ang = Math.atan2(p.y - this.y, p.x - this.x);
        this.setVelocity(Math.cos(ang) * this.def.speed, Math.sin(ang) * this.def.speed);
      } else this.setVelocity(0, 0);
      if (dist < 150 && time >= this.nextAct) {
        this.nextAct = time + 2500;
        this.setTint(0xffbb66);
        scene.time.delayedCall(360, () => {
          if (!this.active) return;
          this.clearTint();
          scene.bossStomp(this);
        });
      }
    } else if (this.type === 'tuskarn') {
      // ---- BOSS DUNGEON: 2 fase (charge + stomp, lalu root trap & summon) ----
      if (!this.phase) this.phase = 1;
      if (this.phase === 1 && this.hp <= this.maxHp * 0.5) {
        this.phase = 2;
        scene.onBossPhase(this, 2);
      }
      const teleMs = this.phase === 2 ? 620 : 900;
      const restMs = this.phase === 2 ? 620 : 950;
      const chargeSpd = this.phase === 2 ? 430 : 350;

      if (this.state === 'wander' || this.state === 'chase') {
        if (dist < 560) {
          this.state = 'tele';
          this.stateUntil = time + teleMs;
          this.setVelocity(0, 0);
          this.setTint(0xffaa66);
          scene.floatText(this.x, this.y - 46, 'GRRRAAH!', '#ffcc66');
          sfx.play('chop');
        } else {
          this.setVelocity((p.x > this.x ? 1 : -1) * this.def.speed, 0);
        }
      }
      if (this.state === 'tele' && time >= this.stateUntil) {
        this.clearTint();
        this.state = 'charge';
        this.stateUntil = time + 560;
        this.chargeAng = Math.atan2(p.y - this.y, p.x - this.x);
        this.setVelocity(Math.cos(this.chargeAng) * chargeSpd, Math.sin(this.chargeAng) * chargeSpd);
        sfx.play('dash');
      } else if (this.state === 'charge' && time >= this.stateUntil) {
        this.setVelocity(0, 0);
        this.state = 'rest';
        this.stateUntil = time + restMs;
        // hentakan AoE saat berhenti
        scene.bossStomp(this);
      } else if (this.state === 'rest' && time >= this.stateUntil) {
        this.state = 'wander';
        if (this.phase === 2 && Math.random() < 0.7) {
          scene.spawnRootTrap(p.x + (Math.random() * 80 - 40), p.y + (Math.random() * 80 - 40));
        }
      }
    }
  }
}

// ------------------------------------------------------------
export class Villager extends Phaser.GameObjects.Sprite {
  constructor(scene, data) {
    super(scene, data.x, data.y, data.tex);
    scene.add.existing(this);
    this.setDepth(entityDepth(data.y + 16));
    this.d = data;
    this.nameText = scene.add
      .text(0, -26, data.name, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#fff',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.hearts = scene.add.container(0, -38).setDepth(8);
    this.wanderT = 0;
    this.tx = data.x;
    this.ty = data.y;
    this.jobT = 3000;
    this.refreshHearts();
  }

  refreshHearts() {
    this.hearts.removeAll(true);
    if (!this.d.recruited) return;
    const rank = bondRank(this.d.bondXp);
    for (let i = 0; i < 5; i++) {
      const h = this.scene.add.image(i * 12 - 24, 0, i < rank ? 'i_heart' : 'i_heart_empty').setScale(0.9);
      this.hearts.add(h);
    }
    // penanda partner (M8)
    if (this.d.partner) {
      const big = this.scene.add.image(0, -12, 'i_heart').setScale(1.35);
      this.hearts.add(big);
      this.scene.tweens.add({ targets: big, y: -17, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  setPos(x, y) {
    this.setPosition(x, y);
    this.nameText.setPosition(x, y - 26);
    this.hearts.setPosition(x, y - 38);
  }

  update(time, delta) {
    const scene = this.scene;
    // hati & nama harus ikut gerak (villager berjalan lewat tween, bukan setPos)
    if (this.hearts.y !== this.y - 38 || this.hearts.x !== this.x) this.hearts.setPosition(this.x, this.y - 38);
    if (this.nameText.y !== this.y - 26 || this.nameText.x !== this.x) this.nameText.setPosition(this.x, this.y - 26);
    this.setDepth(entityDepth(feetOf(this)));
    if (!this.d.recruited) {
      // wander di sekitar plaza
      this.wanderT -= delta;
      if (this.wanderT <= 0) {
        this.wanderT = 2500 + Math.random() * 3000;
        const a = Math.random() * Math.PI * 2;
        const r = 40 + Math.random() * 110;
        const cx = scene.hearth.x,
          cy = scene.hearth.y;
        this.tx = Phaser.Math.Clamp(cx + Math.cos(a) * r, 40, scene.worldW - 40);
        this.ty = Phaser.Math.Clamp(cy + Math.sin(a) * r, 40, scene.worldH - 40);
        scene.tweens.add({ targets: this, x: this.tx, y: this.ty, duration: 2200, ease: 'Sine.inOut' });
      }
      return;
    }
    // sedang ikut bertualang (M9): tidak kerja di desa, ent-nya juga disembunyikan
    if (this.d.companion) return;
    // job
    this.jobT -= delta;
    if (this.jobT <= 0) {
      const job = this.d.job;
      this.jobT = job === 'lumberjack' ? 6000 : job === 'farmer' ? 5000 : job === 'gardener' ? 12000 : 4000;
      scene.villagerJob(this);
    }
  }
}

// ------------------------------------------------------------
export class Drop extends Phaser.GameObjects.Image {
  constructor(scene, x, y, key, n) {
    super(scene, x, y, ITEMS[key].icon);
    scene.add.existing(this);
    this.setDepth(3);
    this.key = key;
    this.n = n;
    this.setScale(1.6);
    scene.tweens.add({ targets: this, y: y - 5, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
}
