// Final reveal DOM: title letters, "what we build" chips, BUS line. Driven by one value f (0..1).
import { TITLE, SUBTITLE, WORK, BUS, WOW } from './config.js';
export class Finale {
  constructor(root) { this.root = root; this.f = 0; }
  build() {
    const letters = [...TITLE].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    const chips = WORK.map((w, j) => `<div class="chip" style="--j:${j}"><b>${w.k}</b><i>${w.d}</i></div>`).join('');
    const bus = BUS.map(w => `<span><b>${w[0]}</b>${w.slice(1)}</span>`).join('');
    this.root.innerHTML = `<div class="title">${letters}</div><div class="sub">${SUBTITLE.toUpperCase()}</div><div class="chips">${chips}</div><div class="bus"><div class="row">${bus}</div><div class="wow">${WOW.toUpperCase()}</div></div>`;
    this.chips = [...this.root.querySelectorAll('.chip')];
  }
  update(f) { this.f = f; this.root.style.display = f < .003 ? 'none' : 'block'; this.root.style.setProperty('--f', f); }
  /** chip centres (css px relative to the stage) for the animated connectors */
  centres(stageRect) { return this.chips.map(c => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2 - stageRect.left, y: r.top - stageRect.top }; }); }
}
