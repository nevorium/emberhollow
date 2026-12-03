// ============================================================
// tutorial.js — panduan step-by-step: tiap mekanik baru muncul
// ada langkahnya sendiri (sesuai permintaan user).
// ============================================================
import { TUTORIAL } from './data.js';

export class Tutorial {
  constructor(scene, state, ui) {
    this.scene = scene;
    this.state = state;
    this.ui = ui;
    this.idx = Math.min(state.tutorialStep || 0, TUTORIAL.length);
    this.progress = {}; // event yang sudah terjadi pada step berjalan
    this.doneAt = 0;
    this.refresh();
  }

  get step() {
    return TUTORIAL[this.idx] || null;
  }

  // dipanggil saat event terjadi (mis. 'wood_gained', 'placed:workbench')
  notify(ev) {
    const st = this.step;
    if (!st) return;
    if (st.event === ev || (st.events && st.events.includes(ev))) {
      this.progress[ev] = true;
      if (st.complete) {
        if (ev === st.complete) this.advance();
        else this.refresh();
      } else {
        this.advance();
      }
    }
  }

  // untuk step berbasis check (dipoll tiap frame)
  update(ctx) {
    const st = this.step;
    if (st && st.check && st.check(ctx)) this.advance();
  }

  advance() {
    this.idx++;
    this.state.tutorialStep = this.idx;
    this.progress = {};
    this.refresh();
  }

  skip() {
    this.idx = TUTORIAL.length;
    this.state.tutorialStep = this.idx;
    this.refresh();
    this.ui.toast('Tutorial dilewati. Selamat bermain!', '#ffd968');
  }

  refresh() {
    const st = this.step;
    if (!st) {
      this.ui.setTutorial(null);
      if (!this.doneAt) {
        this.doneAt = this.scene.time.now;
        this.ui.toast(
          'Tutorial selesai! Sekarang eksplorasi bebas: farming, loot, rekrut villager, dan kalahkan Slime Queen saat malam.',
          '#8ce87f'
        );
      }
      return;
    }
    this.ui.setTutorial(st, this.progress, this.idx, TUTORIAL.length, () => this.skip());
  }
}
