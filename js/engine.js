// ============================================================================
//  The blue engine. Built from the supplied reference picture (sliced into three feathered parts that slide apart
//  as your hands separate) plus live procedural machinery: rotating rings, pistons, energy lines, a pulsing core.
//  If assets/engine/engine.jpg is missing, a fully procedural engine is drawn instead.
//  e = expansion 0..1 (two-hand separation), fin = final reveal 0..1, appear = emergence from the tunnel 0..1.
// ============================================================================
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const CY = 'rgba(70,215,255,', CW = 'rgba(210,250,255,';

export class EngineFX {
  constructor() {
    this.img = null; this.slices = null; this.core = { x: 0, y: 0 };
    this.sparks = Array.from({ length: 80 }, () => ({ u: Math.random(), v: (Math.random() - .5), s: .15 + Math.random() * .5 }));
    const im = new Image(); im.onload = () => { this.img = im; this._slice(im); }; im.onerror = () => {}; im.src = 'assets/engine/engine.jpg';
  }
  _slice(src) {
    // Remove the picture's navy backdrop (levels) and fade its borders so only the machinery remains.
    const im = document.createElement('canvas'); im.width = src.width; im.height = src.height; const ic = im.getContext('2d');
    ic.drawImage(src, 0, 0); const id = ic.getImageData(0, 0, im.width, im.height), d = id.data;
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      const k = (y * im.width + x) * 4, nx = (x / im.width - .5) * 2, ny = (y / im.height - .5) * 2, r = Math.hypot(nx / 1.02, ny / .98);
      const m = clamp((1 - r) / .28);
      for (let j = 0; j < 3; j++) d[k + j] = Math.max(0, Math.min(255, d[k + j] * 1.3 - 40)) * m;
    }
    ic.putImageData(id, 0, 0);
    const w = im.width, h = im.height, B = [[0, .40], [.28, .72], [.60, 1]];
    this.slices = B.map(([b0, b1], k) => {
      const cv = document.createElement('canvas'); cv.width = Math.round((b1 - b0) * w); cv.height = h; const c = cv.getContext('2d');
      c.drawImage(im, b0 * w, 0, (b1 - b0) * w, h, 0, 0, cv.width, h);
      c.globalCompositeOperation = 'destination-in';
      const gx = c.createLinearGradient(0, 0, cv.width, 0), span = b1 - b0;
      const st = (x, a) => gx.addColorStop(clamp((x - b0) / span), `rgba(0,0,0,${a})`);
      if (k === 0) { st(0, 0); st(.06, 1); } else { st(b0, 0); st(b0 + .12, 1); }
      if (k === 2) { st(.94, 1); st(1, 0); } else { st(b1 - .12, 1); st(b1, 0); }
      c.fillStyle = gx; c.fillRect(0, 0, cv.width, h);
      const gy = c.createLinearGradient(0, 0, 0, h); gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(.07, '#000'); gy.addColorStop(.93, '#000'); gy.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gy; c.fillRect(0, 0, cv.width, h);
      return { cv, b0, b1 };
    });
  }
  _ring(c, x, y, rx, ry, rot, a, dash = true, t = 0) {
    c.save(); c.translate(x, y);
    c.lineWidth = Math.max(1.5, rx * .5); c.strokeStyle = `rgba(14,32,48,${a})`; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 6.283); c.stroke();      // dark metal band
    c.globalCompositeOperation = 'lighter'; c.shadowColor = '#3df'; c.shadowBlur = 14; c.lineWidth = 2; c.strokeStyle = CY + a + ')';
    c.beginPath(); c.ellipse(0, 0, rx * 1.35, ry * 1.02, 0, 0, 6.283); c.stroke();
    if (dash) { c.setLineDash([ry * .22, ry * .16]); c.lineDashOffset = -t * 60 * rot; c.lineWidth = 3; c.strokeStyle = CW + a * .8 + ')'; c.beginPath(); c.ellipse(0, 0, rx * 1.35, ry * .86, 0, 0, 6.283); c.stroke(); }
    c.restore();
  }
  _core(c, x, y, r, t, e, fin) {
    c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
    const pu = 1 + .08 * Math.sin(t * 5) + .1 * fin, R = r * pu * (1 + e * .5);
    let g = c.createRadialGradient(0, 0, 0, 0, 0, R * 2.6); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.18, CW + '.8)'); g.addColorStop(.45, CY + '.38)'); g.addColorStop(1, CY + '0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, R * 2.6, 0, 6.283); c.fill();
    c.lineWidth = 2.5; c.shadowColor = '#4df'; c.shadowBlur = 12;
    for (let k = 0; k < 6; k++) { const rr = R * (.5 + k * .14), a0 = t * (k % 2 ? 1.4 : -1.1) + k; c.strokeStyle = CY + (.65 - k * .07) + ')'; c.beginPath(); c.arc(0, 0, rr, a0, a0 + 1.5 + k * .15); c.stroke(); }
    c.restore();
  }
  _lines(c, x0, x1, y, a, t, n = 3, spacing = 6) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const yy = y + (i - (n - 1) / 2) * spacing, g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, CY + '0)'); g.addColorStop(.2, CY + a * .8 + ')'); g.addColorStop(.8, CY + a * .8 + ')'); g.addColorStop(1, CY + '0)');
      c.strokeStyle = g; c.lineWidth = i === (n >> 1) ? 2.2 : 1.2; c.setLineDash([14, 10]); c.lineDashOffset = -t * (50 + i * 15) * (x1 > x0 ? 1 : -1); c.beginPath(); c.moveTo(x0, yy); c.lineTo(x1, yy); c.stroke();
    }
    c.restore();
  }
  _piston(c, x, y, w, h, a, t) {
    c.save(); c.translate(x, y); const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, `rgba(10,24,40,${a})`); g.addColorStop(.5, `rgba(90,130,160,${a})`); g.addColorStop(1, `rgba(10,24,40,${a})`);
    c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h); c.globalCompositeOperation = 'lighter'; c.shadowColor = '#3df'; c.shadowBlur = 10; c.fillStyle = CY + a * (.6 + .3 * Math.sin(t * 4 + x)) + ')'; c.fillRect(-w / 2, -h / 2, w, h * .12); c.fillRect(-w / 2, h / 2 - h * .12, w, h * .12); c.restore();
  }

  draw(c, W, H, t, { appear = 0, e = 0, fin = 0 }) {
    if (appear < .003) return;
    const U = W * .5, sc = lerp(.28, 1, sstep(0, 1, appear)) * lerp(1, .56, fin), cx = W * .5, cy = H * lerp(.5, .385, fin);
    this.core = { x: cx, y: cy };
    c.save(); c.translate(cx, cy); c.scale(sc, sc); c.globalAlpha = clamp(appear * 1.5);
    const iw = U * 1.15, ih = iw * (564 / 997), sep = e * .27 * iw, edge = iw / 2 + sep;
    // --- halo + holographic rings
    c.save(); c.globalCompositeOperation = 'lighter';
    let g = c.createRadialGradient(0, 0, 0, 0, 0, U * 1.15); g.addColorStop(0, CY + (.28 + .12 * Math.sin(t * 2) + .15 * fin) + ')'); g.addColorStop(1, CY + '0)'); c.fillStyle = g; c.fillRect(-U * 1.2, -U * 1.2, U * 2.4, U * 2.4);
    c.lineWidth = 1.5; c.strokeStyle = CY + (.25 + .15 * e) + ')'; c.setLineDash([8, 14]); c.lineDashOffset = -t * 20;
    c.beginPath(); c.ellipse(0, 0, U * (.8 + .22 * e), U * .26, t * .08, 0, 6.283); c.stroke();
    c.beginPath(); c.ellipse(0, 0, U * (.62 + .3 * e), U * .2, -t * .06, 0, 6.283); c.stroke(); c.restore();
    // --- body: reference picture sliced apart (or procedural fallback)
    const gapL = [-.16 * iw - sep, -.16 * iw], gapR = [.16 * iw, .16 * iw + sep];
    if (this.slices) {
      const br = 1 + .012 * Math.sin(t * 2);
      c.save(); c.globalCompositeOperation = 'lighter'; c.scale(br, br);
      this.slices.forEach((s, k) => { const off = (k - 1) * sep; c.drawImage(s.cv, s.b0 * iw - iw / 2 + off, -ih / 2, (s.b1 - s.b0) * iw, ih); });
      c.restore();
    } else {                                                           // procedural fallback body
      c.save(); const bg = c.createLinearGradient(0, -ih * .3, 0, ih * .3); bg.addColorStop(0, '#2a3f55'); bg.addColorStop(.5, '#0c1826'); bg.addColorStop(1, '#2a3f55');
      c.fillStyle = bg; c.fillRect(-iw * .2 - sep * .3, -ih * .26, iw * .4 + sep * .6, ih * .52); c.restore();
      for (let k = 0; k < 4; k++) { const x = (.24 + k * .08) * iw + sep * (k + 1) / 4; this._ring(c, x, 0, 6 + k, ih * (.3 - k * .03), 1, .9, true, t); this._ring(c, -x, 0, 6 + k, ih * (.3 - k * .03), -1, .9, true, t); }
    }
    // --- inner structure revealed in the gaps (grows with e)
    const n = Math.ceil(e * 5 - .001);
    for (const [g0, g1] of [gapL, gapR]) {
      this._lines(c, g0, g1, 0, clamp(e * 3) * .9, t, 5, ih * .045);
      for (let k = 0; k < n; k++) { const x = lerp(g0, g1, (k + .5) / Math.max(1, n)), a = sstep(k * .16, k * .16 + .25, e) * .9; this._ring(c, x, 0, 4 + (k % 2) * 2, ih * (.27 + (k % 3) * .02), k % 2 ? 1 : -1, a, true, t); }
    }
    this._lines(c, -edge - e * .38 * iw, -edge + iw * .05, ih * .02, clamp(e * 2) * .9, t, 3, ih * .06);       // energy streaming outward
    this._lines(c, edge - iw * .05, edge + e * .38 * iw, ih * .02, clamp(e * 2) * .9, t, 3, ih * .06);
    // pistons float up/down as the shell opens
    const pa = sstep(.15, .6, e);
    if (pa > .01) for (let k = -2; k <= 2; k++) {
      const x = k * iw * .17 * (1 + e * .5), up = ih * (.34 + e * .2);
      this._piston(c, x, -up, iw * .045, ih * .22, pa, t); this._piston(c, x * .8, up, iw * .045, ih * .2, pa * .8, t);
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = CY + pa * .35 + ')'; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(x, -up + ih * .11); c.lineTo(x * .8, -ih * .22); c.stroke(); c.restore();
    }
    // --- core + sparks flowing along the shaft
    this._core(c, -.03 * iw, 0, iw * .05, t, e, fin);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      s.u = (s.u + s.s * .004 * (1 + e * 3)) % 1; const x = lerp(-edge * 1.25, edge * 1.25, s.u), y = s.v * ih * .55 * (.3 + e);
      c.fillStyle = CW + (Math.sin(Math.PI * s.u) * .7) + ')'; c.beginPath(); c.arc(x, y, 1.6 + s.s * 2, 0, 6.283); c.fill();
    }
    c.restore(); c.restore();
    // --- beam from the core up to where the title materialises
    if (fin > .01) {
      c.save(); c.globalCompositeOperation = 'lighter'; const top = H * .2, w = U * .05 * (1 + .3 * Math.sin(t * 8));
      const gb = c.createLinearGradient(0, cy, 0, top); gb.addColorStop(0, CY + .7 * fin + ')'); gb.addColorStop(1, CY + '0)'); c.fillStyle = gb; c.fillRect(cx - w / 2, top, w, cy - top);
      for (let i = 0; i < 14; i++) { const u = ((t * .5 + i / 14) % 1), y = lerp(cy, top, u); c.fillStyle = CW + (1 - u) * fin * .9 + ')'; c.beginPath(); c.arc(cx + Math.sin(i * 7 + t * 3) * w, y, 2.2, 0, 6.283); c.fill(); }
      c.restore();
    }
  }
  /** animated connectors from the core to target points (screen px) */
  links(c, targets, a, t) {
    if (a < .01) return; c.save(); c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.6;
    targets.forEach((p, i) => {
      const { x, y } = this.core, mx = (x + p.x) / 2, my = y + (p.y - y) * .35;
      c.strokeStyle = CY + a * .45 + ')'; c.setLineDash([6, 8]); c.lineDashOffset = -t * 40; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, p.x, p.y); c.stroke();
      const u = (t * .35 + i * .17) % 1, qx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * mx + u * u * p.x, qy = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * my + u * u * p.y;
      c.fillStyle = CW + a + ')'; c.beginPath(); c.arc(qx, qy, 3, 0, 6.283); c.fill();
    });
    c.restore();
  }
}
