// ============================================================================
//  Procedural artwork for each zoom level (no image files needed).
//  Levels 0-3: a forest that slowly turns from golden day into a glowing blue night.
//  Level 4: the futuristic "engine room" backdrop. Every level 0-3 has a round window (HOLE) that shows the next level.
// ============================================================================
export const LEVELS = 5;
export const HOLE = 0.2;     // window radius as a fraction of art height
export const F = 0.42;       // scale of the next level inside the window (must be >= 2*HOLE)
export const GLOW = ['#ffe9a8', '#ffcf9a', '#9fd0ff', '#43e8ff', '#43e8ff'];

const PAL = [
  { top: '#74c0ff', bot: '#ffe6b0', sun: '255,236,170', mtn: ['#6a9db8', '#4a8a84'], tree: ['#39866a', '#0f4a35'], mist: '255,244,214', stars: 0, fire: 0 },
  { top: '#2b5b92', bot: '#f6a885', sun: '255,190,140', mtn: ['#4a6a94', '#2f6a73'], tree: ['#217066', '#0a3a3c'], mist: '255,196,170', stars: .25, fire: .3 },
  { top: '#0b1236', bot: '#2f4796', sun: '170,200,255', mtn: ['#1c2c66', '#142550'], tree: ['#17566f', '#06222f'], mist: '110,150,255', stars: 1, fire: 1 },
  { top: '#030a24', bot: '#0a3f78', sun: '80,220,255',  mtn: ['#0a2c60', '#08224a'], tree: ['#0c5782', '#031a2c'], mist: '60,200,255', stars: 1, fire: 1 },
  { top: '#01030c', bot: '#06183a', sun: '80,200,255',  mtn: ['#06183a', '#06183a'], tree: ['#000', '#000'], mist: '40,160,255', stars: 1, fire: 0 },
];
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

function ridge(c, w, h, y0, amp, col, rnd) {
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6]; c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const y = y0 + amp * (Math.sin(x / w * 5 + ph[0]) * .5 + Math.sin(x / w * 13 + ph[1]) * .3 + Math.sin(x / w * 29 + ph[2]) * .2);
    c.lineTo(x, y);
  }
  c.lineTo(w, h); c.fill();
}
function pine(c, x, base, hgt, col, hi) {
  const ww = hgt * .42;
  c.fillStyle = '#0a1a14'; c.fillRect(x - ww * .06, base - hgt * .12, ww * .12, hgt * .14);
  for (let i = 0; i < 3; i++) {                                   // three stacked tiers
    const top = base - hgt * (1 - i * .27), by = top + hgt * (0.42 + i * 0.02), wd = ww * (0.55 + i * .22);
    c.fillStyle = col; c.beginPath(); c.moveTo(x, top); c.lineTo(x + wd, by); c.lineTo(x - wd, by); c.fill();
    c.fillStyle = hi; c.beginPath(); c.moveTo(x, top); c.lineTo(x + wd, by); c.lineTo(x + wd * .25, by); c.fill();
  }
}

export function makeArt(level, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
  const P = PAL[level], rnd = rng(1234 + level * 77), u = h / 900;
  const sky = c.createLinearGradient(0, 0, 0, h * .75); sky.addColorStop(0, P.top); sky.addColorStop(1, P.bot); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  // stars
  if (P.stars) { for (let i = 0; i < 260 * P.stars; i++) { c.fillStyle = `rgba(255,255,255,${.2 + rnd() * .7})`; const s = (rnd() * 1.6 + .4) * u * 1.5; c.fillRect(rnd() * w, rnd() * h * .6, s, s); } }
  // sun / moon glow
  const sx = w * .8, sy = h * .2, sg = c.createRadialGradient(sx, sy, 0, sx, sy, h * .5);
  sg.addColorStop(0, `rgba(${P.sun},.95)`); sg.addColorStop(.12, `rgba(${P.sun},.45)`); sg.addColorStop(1, `rgba(${P.sun},0)`); c.fillStyle = sg; c.fillRect(0, 0, w, h);
  if (level === 4) { return techBackdrop(c, cv, w, h, u); }
  // far mountains + mist + trees
  ridge(c, w, h, h * .46, h * .07, P.mtn[0], rnd); mist(c, w, h * .42, h * .62, P.mist, .35);
  ridge(c, w, h, h * .54, h * .06, P.mtn[1], rnd); mist(c, w, h * .5, h * .7, P.mist, .3);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1), base = h * (.56 + t * .46), hg = h * (.11 + t * .3), n = Math.round(w / (hg * .33));
    const col = mix(P.tree[0], P.tree[1], t), hi = `rgba(${P.sun},${.22 - t * .1})`;
    for (let i = 0; i < n; i++) pine(c, (i + rnd() * .8) * (w / n), base + (rnd() - .5) * h * .03, hg * (.75 + rnd() * .5), col, hi);
    if (r < rows - 1) mist(c, w, base - hg * .5, base + hg * .15, P.mist, .16 * (1 - t));
  }
  const gr = c.createLinearGradient(0, h * .9, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,10,12,.7)'); c.fillStyle = gr; c.fillRect(0, h * .9, w, h * .1);
  // god rays
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) { const a = 1.9 + i * .22 + rnd() * .1; c.fillStyle = `rgba(${P.sun},${.035 + rnd() * .03})`; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * h * 1.6 - h * .08, sy + Math.sin(a) * h * 1.6); c.lineTo(sx + Math.cos(a) * h * 1.6 + h * .08, sy + Math.sin(a) * h * 1.6); c.fill(); }
  // fireflies (night levels)
  for (let i = 0; i < 90 * P.fire; i++) { const x = rnd() * w, y = h * (.45 + rnd() * .5), r = (2 + rnd() * 4) * u; const g = c.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, `rgba(${P.sun},.9)`); g.addColorStop(1, `rgba(${P.sun},0)`); c.fillStyle = g; c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); }
  c.globalCompositeOperation = 'source-over';
  const vg = c.createRadialGradient(w / 2, h / 2, h * .45, w / 2, h / 2, h * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,10,.55)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  return cv;
}
function mist(c, w, y0, y1, rgb, a) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(.5, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(0, y0, w, y1 - y0);
}
function techBackdrop(c, cv, w, h, u) {
  const hz = h * .64;
  const g = c.createRadialGradient(w / 2, hz, 0, w / 2, hz, w * .55); g.addColorStop(0, 'rgba(40,160,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(60,180,255,.22)'; c.lineWidth = 1.5 * u;
  for (let i = -24; i <= 24; i++) { c.beginPath(); c.moveTo(w / 2 + i * w * .02, hz); c.lineTo(w / 2 + i * w * .16, h); c.stroke(); }
  for (let j = 1; j < 14; j++) { const y = hz + Math.pow(j / 14, 2.2) * (h - hz); c.globalAlpha = .1 + j / 40; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.globalAlpha = 1;
  const vg = c.createRadialGradient(w / 2, h / 2, h * .4, w / 2, h / 2, h * 1.05); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,8,.7)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  return cv;
}
/** Soft coloured nebula tile used by the locked portals. */
export function makeNebula(w, h, hue, seed = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), r = rng(seed * 991 + hue);
  c.fillStyle = `hsl(${hue},60%,6%)`; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h, rad = h * (.4 + r() * .5), g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `hsla(${hue + r() * 50 - 20},80%,55%,.45)`); g.addColorStop(1, `hsla(${hue},80%,40%,0)`); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${r() * .8})`; const s = r() * 1.8 + .3; c.fillRect(r() * w, r() * h, s, s); }
  return cv;
}
