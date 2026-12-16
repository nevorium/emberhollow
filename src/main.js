import Phaser from 'phaser';
import TitleScene from './scenes/TitleScene.js';
import GameScene from './scenes/GameScene.js';
import { PAL } from './gfx/palette.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  // pixel-perfect: tanpa smoothing, sprite tidak geser setengah piksel
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  backgroundColor: PAL.semantic.bg,
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene],
  fps: { target: 60 },
};

window.__game = new Phaser.Game(config);
