// Small DOM helpers: overlay panels, hint, gauges, webcam hand overlay, debug HUD.
export const $ = (s) => document.querySelector(s);
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
export function showPanel(name) {
  const ov = $('#overlay');
  if (!name) { ov.classList.add('hidden'); return; }
  ov.classList.remove('hidden');
  for (const id of ['p-start', 'p-calib', 'p-menu']) $('#' + id).classList.toggle('hidden', id !== name);
}
let hintTimer = 0;
export function hint(text, ms = 0) {
  const h = $('#hint'); if (!text) { h.classList.remove('on'); return; }
  if (h.textContent !== text) h.textContent = text; h.classList.add('on');
  clearTimeout(hintTimer); if (ms) hintTimer = setTimeout(() => h.classList.remove('on'), ms);
}
export function buildChapters() {
  const c = $('#chapters'); c.innerHTML = ''; for (let i = 0; i < 6; i++) c.insertAdjacentHTML('beforeend', '<i><b></b></i>');
}
/** progress 0..6: fills the chapter bars (portals, 3 pairs, engine, final) */
export function setChapters(v) { [...$('#chapters').children].forEach((el, i) => el.firstChild.style.width = Math.max(0, Math.min(1, v - i)) * 100 + '%'); }

export class HandOverlay {
  constructor(cv, video) { this.cv = cv; this.c = cv.getContext('2d'); this.video = video; }
  draw(slots, now) {
    const cv = this.cv, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = this.c; c.clearRect(0, 0, w, h);
    const va = (this.video.videoWidth || 16) / (this.video.videoHeight || 9), fa = w / h;
    let dw = w, dh = h, ox = 0, oy = 0;                                  // object-fit: cover mapping
    if (va > fa) { dw = h * va; ox = (w - dw) / 2; } else { dh = w / va; oy = (h - dh) / 2; }
    c.lineCap = 'round';
    slots.forEach((s, k) => {
      if (!s.present || !s.lm) return;
      const P = s.lm.map(p => ({ x: ox + (1 - p.x) * dw, y: oy + p.y * dh }));
      const hot = s.pose === 'open' || s.pose === 'two';
      c.strokeStyle = hot ? 'rgba(160,240,255,.95)' : 'rgba(80,200,255,.5)'; c.lineWidth = hot ? 2.2 : 1.3; c.shadowColor = '#45d7ff'; c.shadowBlur = hot ? 12 : 4;
      c.beginPath(); for (const [a, b] of BONES) { c.moveTo(P[a].x, P[a].y); c.lineTo(P[b].x, P[b].y); } c.stroke();
      c.shadowBlur = 8; c.fillStyle = '#e8fbff'; for (const i of [4, 8, 12, 16, 20]) { c.beginPath(); c.arc(P[i].x, P[i].y, hot ? 3.4 : 2.4, 0, 6.283); c.fill(); }
      if (hot) {                                                        // pulse ring = "gesture recognised"
        const pc = P[9], r = 14 + 6 * Math.sin(now / 160 + k); c.strokeStyle = 'rgba(120,235,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(pc.x, pc.y, r, 0, 6.283); c.stroke();
      }
    });
  }
}
