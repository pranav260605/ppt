import { MP } from './config.js';
// One shared MediaPipe HandLandmarker (two hands). Loaded lazily from the CDN.
export class HandTracker {
  constructor() { this.lm = null; this.ready = false; this.lastTs = 0; this.lastVT = -1; this.delegate = ''; }
  async init() {
    if (this.lm) return;
    const mod = await import(MP.bundle);
    const fs = await mod.FilesetResolver.forVisionTasks(MP.wasm);
    const opts = (d) => ({
      baseOptions: { modelAssetPath: MP.model, delegate: d }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55, minTrackingConfidence: 0.5 });
    try { this.lm = await mod.HandLandmarker.createFromOptions(fs, opts('GPU')); this.delegate = 'GPU'; }
    catch (e) { console.warn('GPU delegate failed, using CPU', e); this.lm = await mod.HandLandmarker.createFromOptions(fs, opts('CPU')); this.delegate = 'CPU'; }
    this.ready = true;
  }
  /** undefined = no new video frame yet; otherwise an array of hands: [{lm:[21 points], label}] */
  detect(video) {
    if (!this.ready || video.readyState < 2 || video.currentTime === this.lastVT) return undefined;
    this.lastVT = video.currentTime;
    let ts = performance.now(); if (ts <= this.lastTs) ts = this.lastTs + 1; this.lastTs = ts;
    const r = this.lm.detectForVideo(video, ts);
    const hd = r.handednesses || r.handedness || [];
    return (r.landmarks || []).map((lm, i) => ({ lm, label: hd[i]?.[0]?.categoryName || '' }));
  }
  close() { this.lm?.close(); this.lm = null; this.ready = false; }
}
