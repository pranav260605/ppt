// ============================================================================
//  All audio is synthesised here with WebAudio (original, licence-free). Nothing is sampled from any game.
//  Quiet space ambience + a short "game start" jingle + gesture-reactive whoosh / engine hum.
// ============================================================================
export class AudioManager {
  constructor() { this.ctx = null; this.master = null; this.muted = false; this.vol = 1; this.duckF = 1; this.zoomG = null; this.zoomF = null; this.hum = null; this.humG = null; this.humF = null; }
  async start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain(); this.master.gain.value = 0;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this._ambience(); this._zoomWhoosh(); this._engineHum();
    }
    await this.ctx.resume();
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(this._level(), this.ctx.currentTime + 2);
  }
  _level() { return this.muted ? 0 : 0.5 * this.vol * this.duckF; }
  setVolume(v) { this.vol = v; this._apply(0.2); }
  duck(on) { this.duckF = on ? 0.18 : 1; this._apply(0.6); }
  _apply(t) { if (this.master) this.master.gain.setTargetAtTime(this._level(), this.ctx.currentTime, t / 3); }
  setMuted(m) { this.muted = m; this._apply(0.3); }
  _noise(secs = 2) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * secs, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; return s;
  }
  _ambience() {
    const c = this.ctx, g = c.createGain(); g.gain.value = 0.55; g.connect(this.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.connect(g);
    [[55, 'sawtooth', 0.05], [82.41, 'sine', 0.06], [110.5, 'triangle', 0.025]].forEach(([f, t, v]) => {
      const o = c.createOscillator(), og = c.createGain(); o.type = t; o.frequency.value = f; og.gain.value = v;
      o.connect(og); og.connect(lp); o.start(); });
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 120; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const n = this._noise(3), bp = c.createBiquadFilter(), ng = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6; ng.gain.value = 0.012;
    n.connect(bp); bp.connect(ng); ng.connect(g); n.start();
    const lfo2 = c.createOscillator(), lg2 = c.createGain(); lfo2.frequency.value = 0.11; lg2.gain.value = 500; lfo2.connect(lg2); lg2.connect(bp.frequency); lfo2.start();
  }
  _zoomWhoosh() {
    const c = this.ctx, n = this._noise(2), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.8; g.gain.value = 0; n.connect(bp); bp.connect(g); g.connect(this.master); n.start();
    this.zoomG = g; this.zoomF = bp;
  }
  _engineHum() {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 62; o2.type = 'sine'; o2.frequency.value = 124; f.type = 'lowpass'; f.frequency.value = 180; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start();
    this.hum = o; this.humG = g; this.humF = f;
  }
  /** Called every frame. zoom 0..1 (gesture drive), engine 0..1 (expansion) */
  update(zoom, engine) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.zoomG.gain.setTargetAtTime(zoom * 0.22, t, 0.08); this.zoomF.frequency.setTargetAtTime(250 + zoom * 1800, t, 0.1);
    this.humG.gain.setTargetAtTime(engine > 0.01 ? 0.04 + engine * 0.12 : 0, t, 0.2);
    this.humF.frequency.setTargetAtTime(160 + engine * 700, t, 0.2); this.hum.frequency.setTargetAtTime(58 + engine * 40, t, 0.2);
  }
  _tone(f, t0, dur, type = 'sine', vol = 0.12, delay = true) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    if (delay) { const d = c.createDelay(); d.delayTime.value = 0.27; const fb = c.createGain(); fb.gain.value = 0.33; g.connect(d); d.connect(fb); fb.connect(d); d.connect(this.master); }
    o.start(t0); o.stop(t0 + dur + 0.1);
  }
  /** Space-game style start jingle: low sweep + rising arpeggio + shimmer. */
  intro() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + 0.1;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(40, t); o.frequency.exponentialRampToValueAtTime(140, t + 2.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 3.2);
    [220, 277.18, 329.63, 440, 554.37, 659.25, 880].forEach((f, i) => this._tone(f, t + 1.6 + i * 0.16, 1.4, 'triangle', 0.06));
    this._tone(1318.5, t + 3.1, 2.2, 'sine', 0.05); this._tone(1760, t + 3.25, 2.4, 'sine', 0.035);
  }
  hover() { if (this.ctx) this._tone(660, this.ctx.currentTime, 0.25, 'sine', 0.04, false); }
  select() { if (!this.ctx) return; const t = this.ctx.currentTime; this._tone(523.25, t, 0.6, 'triangle', 0.1); this._tone(783.99, t + 0.12, 0.8, 'triangle', 0.1); this._tone(1046.5, t + 0.24, 1.2, 'sine', 0.08); }
  locked() { if (this.ctx) this._tone(160, this.ctx.currentTime, 0.35, 'square', 0.04, false); }
  enter() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = this._noise(2), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(5000, t + 2.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 2.6);
    n.connect(bp); bp.connect(g); g.connect(this.master); n.start(t); n.stop(t + 2.8);
  }
  reveal() { if (!this.ctx) return; const t = this.ctx.currentTime; [130.8, 196, 261.6, 329.6, 392, 523.25].forEach((f, i) => this._tone(f, t + i * 0.05, 4, 'sawtooth', 0.035)); this._tone(1046.5, t + 0.4, 3, 'sine', 0.06); }
}
