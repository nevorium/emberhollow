// ============================================================
// TitleScene.js — menu utama
// ============================================================
import Phaser from 'phaser';
import { makeTextures } from '../gfx.js';
import { preloadAssets } from '../gfx/loader.js';
import { sfx } from '../sfx.js';
import { hasSave, clearSave } from '../state.js';
import { HELP_TEXT } from '../data.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  preload() {
    preloadAssets(this);
  }

  create() {
    makeTextures(this);
    sfx.unlock(this);
    this.add.image(480, 270, 'title_bg').setDisplaySize(960, 540);

    this.add
      .text(480, 90, 'EMBERHOLLOW', {
        fontFamily: 'monospace',
        fontSize: '52px',
        color: '#ffd968',
        stroke: '#3a2a10',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.add
      .text(480, 140, 'Jelajahi • Farming • Loot • Rekrut Villager • Jinakkan Slime Queen', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#cfe0ff',
      })
      .setOrigin(0.5);
    this.add
      .text(
        480,
        162,
        'Game web Phaser.js — gerak bebas per-piksel di atas tile, hotbar + inventaris + armor + senjata',
        {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#9aa4c0',
        }
      )
      .setOrigin(0.5);

    const btn = (y, label, cb, w = 260) => {
      const cont = this.add.container(480, y);
      const g = this.add.graphics();
      cont.add(g);
      const draw = (hover) => {
        g.clear();
        g.fillStyle(hover ? 0x3a4670 : 0x2a3350, 1);
        g.fillRect(-w / 2, -18, w, 36);
        g.lineStyle(2, hover ? 0xffd968 : 0x5a6a9a, 1);
        g.strokeRect(-w / 2, -18, w, 36);
      };
      draw(false);
      const t = this.add
        .text(0, 0, label, { fontFamily: 'monospace', fontSize: '16px', color: '#e8ecf5' })
        .setOrigin(0.5);
      cont.add(t);
      cont.setSize(w, 36);
      cont.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -18, w, 36), Phaser.Geom.Rectangle.Contains);
      cont.on('pointerover', () => {
        draw(true);
        sfx.play('ui');
      });
      cont.on('pointerout', () => draw(false));
      cont.on('pointerdown', () => {
        sfx.play('ui');
        cb();
      });
    };

    let y = 230;
    if (hasSave()) {
      btn(y, '▶ Lanjutkan (Ada Save)', () => this.scene.start('game', { mode: 'load' }));
      y += 48;
      btn(y, ' Game Baru (Hapus Save)', () => {
        clearSave();
        this.scene.start('game', { mode: 'new' });
      });
      y += 48;
    } else {
      btn(y, '▶ Mulai Game Baru', () => this.scene.start('game', { mode: 'new' }));
      y += 48;
    }
    btn(y, ' Cara Main', () => this._toggleHelp());
    y += 48;

    this.add
      .text(
        480,
        520,
        'WASD gerak • Klik serang/interaksi • E inventaris • B build • C craft • 1-9 hotbar • Shift dash • T offer peace',
        {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#7a86a8',
        }
      )
      .setOrigin(0.5);

    this.helpCont = null;
  }

  _toggleHelp() {
    if (this.helpCont) {
      this.helpCont.destroy();
      this.helpCont = null;
      return;
    }
    const cont = this.add.container(480, 300).setScrollFactor(0);
    const g = this.add.graphics();
    cont.add(g);
    g.fillStyle(0x0a0e18, 0.95);
    g.fillRect(-360, -190, 720, 380);
    g.lineStyle(2, 0xffd968, 1);
    g.strokeRect(-360, -190, 720, 380);
    cont.add(
      this.add
        .text(0, -172, ' BANTUAN — Kontrol & Cara Main', {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: '#ffd968',
        })
        .setOrigin(0.5, 0)
    );
    let y = -145;
    for (const [k, v] of HELP_TEXT) {
      cont.add(this.add.text(-345, y, k, { fontFamily: 'monospace', fontSize: '11px', color: '#ffd968' }));
      cont.add(
        this.add.text(-160, y, v, { fontFamily: 'monospace', fontSize: '10px', color: '#e8ecf5' }).setWordWrapWidth(495)
      );
      y += 26;
    }
    this.helpCont = cont;
    sfx.play('ui');
  }
}
