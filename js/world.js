// ============================================================================
//  World renderer (Canvas 2D). Infinite zoom = nested circular windows:
//  level i is drawn, then level i+1 is drawn (scaled by F) clipped inside its round window, recursively.
//  Camera zoom z (in levels): level floor(z) is drawn at scale exp(K*frac) so the picture flows continuously.
// ============================================================================
import { makeArt, makeNebula, LEVELS, HOLE, F, GLOW } from './art.js';
export const K = Math.log(1 / F);
const OMEGA = 0.22;                         // swirl (radians per level)
const rnd = (a, b) => a + Math.random() * (b - a);
export class World {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.arts = []; this.ready = false; this.W = 2; this.H = 2;
    this.stars = Array.from({ length: 320 }, () => ({ x: rnd(-1, 1), y: rnd(-1, 1), d: rnd(.15, 1), ph: rnd(0, 6.28) }));
    this.motes = Array.from({ length: 90 }, () => ({ a: rnd(0, 6.283), r: Math.random(), s: rnd(.5, 1.6) }));
    this.nebulas = [];
  }
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.W = this.cv.width = Math.max(2, Math.round(cssW * dpr)); this.H = this.cv.height = Math.max(2, Math.round(cssH * dpr));
  }
  async buildArts(progress = () => {}) {
    this.ready = false; const aw = Math.round(this.W * 1.2), ah = Math.round(this.H * 1.2); this.arts = [];
    for (let i = 0; i < LEVELS; i++) { this.arts[i] = makeArt(i, aw, ah); progress((i + 1) / LEVELS); await new Promise(r => setTimeout(r, 0)); }
    this.ready = true;
  }
  nebula(hue, i) { return this.nebulas[i] ||= makeNebula(Math.round(this.W * .4), Math.round(this.H * .3), hue, i + 1); }

  /** Deep-space backdrop used for the opening and the portals. intro 0..1 fades the stars in, warp 0..1 streaks them. */
  space(t, intro = 1, warp = 0) {
    const c = this.ctx, W = this.W, H = this.H; c.save();
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#02030a'); bg.addColorStop(1, '#071231'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    [[.2, .3, 'rgba(110,60,230,', .5], [.82, .62, 'rgba(0,170,255,', .4], [.5, .95, 'rgba(0,255,190,', .22]].forEach(([x, y, col, a], i) => {
      const cx = W * (x + Math.sin(t * .05 + i) * .03), cy = H * (y + Math.cos(t * .04 + i) * .03), r = H * (.7 + .1 * Math.sin(t * .1 + i));
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col + (a * intro) + ')'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    // planet with ring (bottom left)
    const px = W * .14, py = H * .86, pr = H * .2 * Math.min(1, .6 + intro * .4);
    c.globalAlpha = intro; let g = c.createRadialGradient(px - pr * .3, py - pr * .35, pr * .1, px, py, pr); g.addColorStop(0, '#3a6bd0'); g.addColorStop(.6, '#101b4a'); g.addColorStop(1, '#02030a');
    c.globalCompositeOperation = 'source-over'; c.fillStyle = g; c.beginPath(); c.arc(px, py, pr, 0, 6.283); c.fill();
    c.strokeStyle = 'rgba(120,200,255,.35)'; c.lineWidth = pr * .04; c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * .45, -.35, 0, 6.283); c.stroke();
    c.strokeStyle = 'rgba(120,200,255,.18)'; c.lineWidth = pr * .1; c.beginPath(); c.ellipse(px, py, pr * 1.45, pr * .38, -.35, 0, 6.283); c.stroke();
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
    // stars (twinkle, parallax drift, warp streaks)
    const cx = W / 2, cy = H / 2;
    for (const s of this.stars) {
      const tw = .55 + .45 * Math.sin(t * 2 + s.ph); const sx = cx + (s.x * W * .6) * (1 + warp * 4 * s.d), sy = cy + (s.y * H * .6) * (1 + warp * 4 * s.d);
      const a = tw * intro * s.d; c.strokeStyle = `rgba(200,225,255,${a})`; c.fillStyle = c.strokeStyle;
      if (warp > .02) { c.lineWidth = s.d * 1.6; c.beginPath(); c.moveTo(sx, sy); c.lineTo(cx + (sx - cx) * (1 - warp * .35), cy + (sy - cy) * (1 - warp * .35)); c.stroke(); }
      else { const z = s.d * 2.2 * (H / 700); c.fillRect(sx, sy, z, z); }
    }
    c.restore();
  }

  /** The infinite zoom. z in [0, LEVELS-1]. */
  tunnel(z, t, alpha = 1, speed = 0, dt = .016) {
    if (!this.ready) return;
    const c = this.ctx, W = this.W, H = this.H, n = Math.min(Math.floor(z), LEVELS - 1), frac = z - n;
    c.save(); c.globalAlpha = alpha; c.translate(W / 2, H / 2); c.rotate(OMEGA * frac); c.scale(Math.exp(K * frac), Math.exp(K * frac));
    this._lvl(n, 0); c.restore();
    this._motes(z, t, speed, dt, alpha);
  }
  _lvl(i, d) {
    const c = this.ctx, W = this.W, H = this.H, hole = HOLE * H;
    c.drawImage(this.arts[i], -W / 2, -H / 2, W, H);
    if (i < LEVELS - 1 && d < 4) {
      c.save(); c.beginPath(); c.arc(0, 0, hole, 0, 6.283); c.clip(); c.scale(F, F); c.rotate(-OMEGA); this._lvl(i + 1, d + 1); c.restore();
      const g = c.createRadialGradient(0, 0, hole * .9, 0, 0, hole * 1.14), col = GLOW[i];
      g.addColorStop(0, col + '00'); g.addColorStop(.45, col + '88'); g.addColorStop(1, col + '00');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(0, 0, hole * 1.14, 0, 6.283); c.fill(); c.restore();
    }
  }
  /** drifting light motes; they stream outward faster while zooming (parallax feel) */
  _motes(z, t, speed, dt, alpha) {
    const c = this.ctx, W = this.W, H = this.H, cx = W / 2, cy = H / 2, hue = 50 + Math.min(1, z / 3.2) * 140;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      m.r += dt * (.02 + speed * 1.2) * m.s; if (m.r > 1) { m.r = .02; m.a = rnd(0, 6.283); }
      const r = m.r * m.r * H * .75, x = cx + Math.cos(m.a + t * .03) * r * 1.25, y = cy + Math.sin(m.a + t * .03) * r;
      const s = (1.5 + m.r * 5) * (H / 800); c.fillStyle = `hsla(${hue},90%,75%,${Math.sin(Math.PI * m.r) * .55 * alpha})`; c.beginPath(); c.arc(x, y, s, 0, 6.283); c.fill();
    }
    c.restore();
  }
  /** Soft cinematic vignette over everything */
  vignette(strength = .5) {
    const c = this.ctx, W = this.W, H = this.H, g = c.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, H * 1.0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,10,${strength})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
}
