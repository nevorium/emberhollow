// ============================================================
// sfx.js — efek suara kecil via WebAudio oscillator (tanpa file audio)
// ============================================================
let ctx = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

const PRESETS = {
  hit:     { type: 'square',   f0: 220, f1: 90,  dur: 0.08, vol: 0.12 },
  crit:    { type: 'square',   f0: 520, f1: 160, dur: 0.12, vol: 0.16 },
  hurt:    { type: 'sawtooth', f0: 160, f1: 60,  dur: 0.18, vol: 0.14 },
  chop:    { type: 'triangle', f0: 320, f1: 180, dur: 0.06, vol: 0.14 },
  mine:    { type: 'square',   f0: 140, f1: 90,  dur: 0.09, vol: 0.14 },
  pickup:  { type: 'sine',     f0: 760, f1: 1180, dur: 0.09, vol: 0.12 },
  eat:     { type: 'sine',     f0: 300, f1: 500, dur: 0.12, vol: 0.12 },
  craft:   { type: 'triangle', f0: 440, f1: 660, dur: 0.12, vol: 0.12 },
  build:   { type: 'square',   f0: 180, f1: 240, dur: 0.15, vol: 0.14 },
  plant:   { type: 'sine',     f0: 500, f1: 380, dur: 0.10, vol: 0.10 },
  harvest: { type: 'sine',     f0: 620, f1: 900, dur: 0.12, vol: 0.12 },
  ui:      { type: 'sine',     f0: 600, f1: 600, dur: 0.04, vol: 0.07 },
  level:   { type: 'square',   f0: 440, f1: 880, dur: 0.25, vol: 0.12 },
  gift:    { type: 'sine',     f0: 520, f1: 780, dur: 0.18, vol: 0.12 },
  tame:    { type: 'triangle', f0: 392, f1: 784, dur: 0.5, vol: 0.14 },
  death:   { type: 'sawtooth', f0: 200, f1: 40,  dur: 0.6,  vol: 0.16 },
  bell:    { type: 'sine',     f0: 880, f1: 880, dur: 0.5,  vol: 0.12 },
  dash:    { type: 'sine',     f0: 300, f1: 700, dur: 0.10, vol: 0.08 },
};

export const sfx = {
  unlock(scene) {
    scene.input.once('pointerdown', ensure);
    scene.input.keyboard.on('keydown', ensure);
  },
  play(name) {
    if (!ctx || ctx.state !== 'running') return;
    const p = PRESETS[name];
    if (!p) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + p.dur);
    gain.gain.setValueAtTime(p.vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + p.dur + 0.02);
  },
};
