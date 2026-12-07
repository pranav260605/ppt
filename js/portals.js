// Six floating glass portals in CSS 3D. Portal 1 shows the forest world itself (the same art the zoom starts from),
// so when it is entered the picture simply keeps growing until it IS the world.
import { PORTALS } from './config.js';
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
export class Portals {
  constructor(root) { this.root = root; this.items = []; this.shake = {}; this.W = 1; this.H = 1; }
  build() {
    this.root.innerHTML = ''; this.items = [];
    PORTALS.forEach((p, i) => {
      const el = document.createElement('div'); el.className = 'portal' + (p.active ? ' active' : '');
      el.innerHTML = `<canvas width="640" height="480"></canvas><div class="plabel"><b>${p.title}</b><i>${p.sub}</i></div>${p.active ? '<i class="ptag">ENTER</i>' : ''}`;
      this.root.appendChild(el); this.items.push({ el, cv: el.querySelector('canvas'), h: 0 });
    });
  }
  layout(W, H) {
    this.W = W; this.H = H; this.pw = .27 * W; this.ph = this.pw * H / W; this.dx = .325 * W; this.dy = this.ph * 1.3;
    this.items.forEach(it => { it.el.style.width = this.pw + 'px'; it.el.style.height = this.ph + 'px'; it.el.style.margin = `${-this.ph / 2}px 0 0 ${-this.pw / 2}px`; });
  }
  paint(world) {
    this.items.forEach((it, i) => {
      const cv = it.cv, c = cv.getContext('2d'); cv.height = Math.round(cv.width * this.H / this.W);
      const src = i === 0 ? world.arts[0] : world.nebula(PORTALS[i].hue, i); if (src) c.drawImage(src, 0, 0, cv.width, cv.height);
      if (i === 0) { c.fillStyle = 'rgba(0,0,0,0)'; }
    });
  }
  lock(i, t) { this.shake[i] = t; }
  /** reveal 0..1 (fly-in), enter 0..1 (dive into chosen), hover index, dwell 0..1 */
  update(t, { reveal = 1, enter = 0, chosen = 0, hover = -1, dwell = 0 }) {
    const cover = this.W / this.pw;
    this.items.forEach((it, i) => {
      const col = i % 3, row = (i / 3) | 0, bx = (col - 1) * this.dx, by = (row - .5) * this.dy;
      const r = ease(clamp((reveal * 1.8 - i * .16) / .62));
      it.h += ((hover === i ? 1 : 0) - it.h) * .18;
      let X = bx, Y = by + Math.sin(t * .9 + i * 1.3) * this.H * .008, Z = -2000 * (1 - r) + Math.sin(t * .8 + i) * 18 + it.h * 70;
      let RX = (row - .5) * 6 + Math.sin(t * .5 + i) * 1.2, RY = (col - 1) * -10 + Math.cos(t * .6 + i) * 1.5, sc = 1 + .06 * it.h + .03 * (hover === i ? dwell : 0), op = r;
      const sh = this.shake[i]; if (sh !== undefined) { const q = t - sh; if (q < .5) X += Math.sin(q * 60) * (1 - q * 2) * 10; else delete this.shake[i]; }
      if (enter > 0) {
        const q = ease(enter);
        if (i === chosen) {
          X = lerp(X, 0, q); Y = lerp(Y, 0, q); Z = lerp(Z, 0, q); RX = lerp(RX, 0, q); RY = lerp(RY, 0, q); sc = lerp(sc, cover, q); op = 1;
          it.el.style.borderRadius = lerp(14, 0, q) + 'px'; it.el.querySelector('.plabel').style.opacity = 1 - clamp(q * 3);
          it.el.style.borderColor = `rgba(255,233,168,${1 - q})`; it.el.style.boxShadow = `0 0 ${40 * (1 - q)}px rgba(255,220,120,${.6 * (1 - q)})`;
        } else { Z -= 1100 * q; X *= 1 + q * .9; Y *= 1 + q * .9; op = r * (1 - clamp(q * 1.4)); }
      }
      const s = it.el.style; s.opacity = op; s.visibility = op < .01 ? 'hidden' : 'visible';
      s.transform = `translate3d(${X}px,${Y}px,${Z}px) rotateX(${RX}deg) rotateY(${RY}deg) scale(${sc})`;
      if (enter === 0) s.filter = `brightness(${1 + .25 * it.h})`;
    });
  }
  reset() { this.items.forEach(it => { const s = it.el.style; s.borderRadius = ''; s.borderColor = ''; s.boxShadow = ''; s.filter = ''; it.el.querySelector('.plabel').style.opacity = 1; }); }
  rect(i) { return this.items[i].el.getBoundingClientRect(); }
  hide(h) { this.root.style.display = h ? 'none' : ''; }
}
