// ============================================================================
//  Gesture engine: landmarks -> confirmed poses -> smoothed control values.
//  Not single-frame: every pose needs a short hold, values are smoothed,
//  hands may vanish for a grace period, and the two hands have separate slots.
// ============================================================================
import { TUNING } from './config.js';
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
export const POSE = { NONE: 'none', OPEN: 'open', TWO: 'two', POINT: 'point', FIST: 'fist', OTHER: 'other' };
const HOLD = { open: 120, two: 160, point: 90, fist: 100, other: 160, none: 0 };   // ms a pose must persist to be confirmed

function analyse(lm, aspect, thr) {
  const P = lm.map(p => ({ x: (1 - p.x) * aspect, y: p.y }));       // mirrored, aspect-corrected (for distances)
  const w = P[0];
  const ratio = (tip, pip) => D(P[tip], w) / Math.max(1e-6, D(P[pip], w));
  const r = [ratio(8, 6), ratio(12, 10), ratio(16, 14), ratio(20, 18)];   // index, middle, ring, pinky
  const ext = r.map(v => v > thr);
  const extScore = r.map(v => clamp((v - 1.0) / 0.45));
  const palmW = Math.max(1e-6, D(P[5], P[17]));
  const spread = clamp((D(P[8], P[20]) / palmW - 1.2) / 1.0);
  const open = avg(extScore) * (0.7 + 0.3 * spread);                 // 0..1, bigger = more open / more spread
  const n = ext.filter(Boolean).length;
  let pose = POSE.OTHER;
  if (n === 4) pose = POSE.OPEN;
  else if (ext[0] && ext[1] && !ext[2] && !ext[3]) pose = POSE.TWO;
  else if (ext[0] && !ext[1] && !ext[2] && !ext[3]) pose = POSE.POINT;
  else if (n === 0) pose = POSE.FIST;
  const idx = [0, 5, 9, 13, 17];
  return { pose, open,
    palm: { x: avg(idx.map(i => 1 - lm[i].x)), y: avg(idx.map(i => lm[i].y)) },     // normalised, mirrored (0..1)
    tip: { x: 1 - lm[8].x, y: lm[8].y } };
}
const mkSlot = () => ({ present: false, lastSeen: -1e9, pose: POSE.NONE, cand: POSE.NONE, since: 0, raw: POSE.NONE,
  palm: { x: .5, y: .5 }, tip: { x: .5, y: .5 }, open: 0, lm: null });

export class Gestures {
  constructor() {
    this.sens = 1; this.aspect = 16 / 9;
    this.slots = [mkSlot(), mkSlot()];            // [0] = hand on the left of the picture, [1] = right
    this.zoomT = 0; this.zoom = 0;                // open-palm drive 0..1 (target / smoothed)
    this.expandT = 0; this.expand = 0; this.bothHands = false; this.bothSince = 0;
    this.pointer = { x: .5, y: .5, active: false, last: -1e9 };
    this.twoActive = false; this.anyHand = false;
    this.seen = { open: false, two: false, both: false };
  }
  get thr() { return 1.18 + (1 - this.sens) * 0.12; }

  /** Call whenever a NEW camera frame was analysed. hands = [{lm}] (may be empty). */
  ingest(hands, now) {
    const fs = hands.map(h => ({ ...analyse(h.lm, this.aspect, this.thr), lm: h.lm }));
    let targets = [];
    if (fs.length >= 2) {
      fs.sort((a, b) => a.palm.x - b.palm.x); targets = [[0, fs[0]], [1, fs[fs.length - 1]]];
    } else if (fs.length === 1) {
      const f = fs[0]; const live = this.slots.map(s => s.present && now - s.lastSeen < TUNING.graceMs);
      let i = 1;
      if (live[0] && live[1]) i = Math.abs(f.palm.x - this.slots[0].palm.x) < Math.abs(f.palm.x - this.slots[1].palm.x) ? 0 : 1;
      else if (live[0]) i = Math.abs(f.palm.x - this.slots[0].palm.x) < 0.3 ? 0 : 1;
      else if (live[1]) i = Math.abs(f.palm.x - this.slots[1].palm.x) < 0.3 ? 1 : 0;
      targets = [[i, f]];
    }
    for (const [i, f] of targets) {
      const s = this.slots[i];
      if (!s.present) { s.palm = { ...f.palm }; s.tip = { ...f.tip }; s.open = f.open; }
      s.present = true; s.lastSeen = now; s.raw = f.pose; s.lm = f.lm;
      const a = 0.5;
      s.palm.x += (f.palm.x - s.palm.x) * a; s.palm.y += (f.palm.y - s.palm.y) * a;
      s.tip.x += (f.tip.x - s.tip.x) * 0.45; s.tip.y += (f.tip.y - s.tip.y) * 0.45;
      s.open += (f.open - s.open) * 0.5;
      if (f.pose !== s.cand) { s.cand = f.pose; s.since = now; }
      if (s.cand !== s.pose && now - s.since >= HOLD[s.cand]) s.pose = s.cand;
    }
  }

  /** Call every frame. */
  step(now, dt) {
    for (const s of this.slots) {
      if (s.present && now - s.lastSeen > TUNING.graceMs) { s.present = false; s.pose = POSE.NONE; s.cand = POSE.NONE; s.raw = POSE.NONE; s.lm = null; }
    }
    const live = this.slots.filter(s => s.present);
    this.anyHand = live.length > 0;
    // --- open palm zoom drive (only a CONFIRMED open palm counts; closed / neutral = 0) ---
    let t = 0;
    for (const s of live) if (s.pose === POSE.OPEN) t = Math.max(t, clamp((s.open - 0.3) / 0.45));
    this.zoomT = t;
    this.zoom += (t - this.zoom) * (1 - Math.exp(-(t > this.zoom ? 8 : 5) * dt));
    if (this.zoom < 0.01 && t === 0) this.zoom = 0;
    // --- two hands: horizontal separation of the palms ---
    const both = this.slots[0].present && this.slots[1].present;
    if (both && !this.bothHands) this.bothSince = now;
    this.bothHands = both;
    if (both) {
      const d = Math.abs(this.slots[1].palm.x - this.slots[0].palm.x);
      const d0 = 0.14, d1 = 0.52 / this.sens;
      this.expandT = clamp((d - d0) / (d1 - d0));
    }                                                  // one hand lost: keep the last value (no jump / no reset)
    this.expand += (this.expandT - this.expand) * (1 - Math.exp(-7 * dt));
    // --- pointer (index fingertip while POINT or TWO) + selection gesture ---
    let ps = null;
    for (const s of live) if (s.pose === POSE.POINT || s.pose === POSE.TWO) ps = s;
    this.twoActive = live.some(s => s.pose === POSE.TWO);
    if (ps) { this.pointer.x = ps.tip.x; this.pointer.y = ps.tip.y; this.pointer.active = true; this.pointer.last = now; }
    else if (now - this.pointer.last > 250) this.pointer.active = false;
    // --- calibration flags ---
    if (live.some(s => s.pose === POSE.OPEN)) this.seen.open = true;
    if (this.twoActive) this.seen.two = true;
    if (both && now - this.bothSince > 600) this.seen.both = true;
  }
  poseLabel() {
    const live = this.slots.filter(s => s.present);
    if (!live.length) return 'NO HAND';
    if (live.some(s => s.pose === POSE.TWO)) return 'TWO FINGERS';
    if (live.some(s => s.pose === POSE.OPEN)) return this.bothHands ? 'BOTH HANDS' : 'OPEN PALM';
    if (live.some(s => s.pose === POSE.POINT)) return 'POINT';
    if (live.some(s => s.pose === POSE.FIST)) return 'FIST / HOLD';
    return 'TRACKING';
  }
  reset() { this.slots = [mkSlot(), mkSlot()]; this.zoom = this.zoomT = this.expand = this.expandT = 0; this.bothHands = false; }
}
