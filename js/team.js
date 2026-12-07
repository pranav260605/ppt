// Three character-introduction stops. Every portrait lives in WORLD space at its zoom level: small and far while we
// approach (emerging from the central window), full size when the camera arrives, then it flies past us.
// New: each person is a living portrait (their supplied talking video). A small sequencer plays the people of a stop
// one after the other (never two at once), shows their words in #caption, and holds the zoom until they are done.
import { PAIRS, PEOPLE, CLIPS, TIMING, PHOTOS, resolveAssign } from './teamContent.js';
import { K } from './world.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function photo(id, hue, name) {                       // listed photo if present, else a generated placeholder
  return new Promise((res) => {
    const fallback = () => {
      const c = document.createElement('canvas'); c.width = 480; c.height = 540; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 480, 540); g.addColorStop(0, `hsl(${hue},70%,28%)`); g.addColorStop(1, `hsl(${hue + 40},60%,8%)`); x.fillStyle = g; x.fillRect(0, 0, 480, 540);
      x.fillStyle = `hsla(${hue},80%,70%,.25)`; x.beginPath(); x.arc(240, 220, 90, 0, 6.283); x.fill(); x.beginPath(); x.ellipse(240, 470, 170, 150, 0, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '700 120px Segoe UI, sans-serif'; x.textAlign = 'center'; x.fillText(name[0], 240, 260);
      res({ src: c.toDataURL(), placeholder: true });
    };
    if (!PHOTOS[id]) return fallback();
    const im = new Image(); im.onload = () => res({ src: PHOTOS[id], placeholder: false }); im.onerror = fallback; im.src = PHOTOS[id];
  });
}

export class Team {
  constructor(root, caption) {
    this.root = root; this.cap = caption; this.pairs = []; this.W = 1; this.H = 1;
    this.order = [];                 // flat speaking order: [{id, k, j}]
    this.cur = null;                 // running sequence state
    this.hold = null;                // zoom level to hold the camera at while someone is speaking (else null)
    this.flash = 0;                  // >0 for a moment after a stop finishes (main shows a hint)
    this.vol = 1; this.muted = false; this.unlockPending = false; this.hidden = true;
    this.assign = resolveAssign();
    this.onSpeaking = () => {};      // (bool) -> main ducks the synthesised ambience
  }
  async build() {
    this.root.innerHTML = ''; this.pairs = []; this.order = []; this.cur = null; this.hold = null;
    const map = this.assign.map;
    for (let k = 0; k < PAIRS.length; k++) {
      const pair = document.createElement('div'); pair.className = 'pair'; pair.style.display = 'none';
      pair.innerHTML = `<div class="chap">CHAPTER 0${k + 1}</div>`; const people = [];
      for (let j = 0; j < 2; j++) {
        const id = PAIRS[k][j], P = PEOPLE[id], clip = map[id] && CLIPS.includes(map[id]) ? map[id] : null;
        const el = document.createElement('div'); el.className = 'person'; el.style.setProperty('--hue', P.hue);
        const letters = [...P.name].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join('');
        el.innerHTML = `<div class="arch"><img alt="${P.name}">${clip ? `<video playsinline preload="none" poster="assets/team/posters/${clip}.jpg"></video>` : ''}<b class="ph">${clip ? '' : 'PLACEHOLDER'}</b><i class="tagc">${P.tag}</i></div>
          <div class="pinfo"><h3 class="pname">${letters}</h3><div class="prole">${P.role}</div><p class="pdesc">${P.lines.join('<br>')}</p><div class="eq"><u></u><u></u><u></u><u></u></div></div>`;
        pair.appendChild(el);
        const item = { id, k, j, el, clip, video: el.querySelector('video'), src: clip ? `assets/team/${clip}.mp4` : null, failed: false, loaded: false, P };
        if (item.video) this._wire(item);
        people.push(item); this.order.push(item);
        photo(id, P.hue, P.name).then(r => { el.querySelector('img').src = r.src; if (r.placeholder && !clip) el.dataset.ph = '1'; });
      }
      this.root.appendChild(pair); this.pairs.push({ el: pair, people, state: 'idle', at: k + 1 });
    }
    this.order.forEach((it, i) => it.n = i);
  }
  _wire(it) {
    const v = it.video; v.muted = this.muted; v.volume = this.vol; v.disablePictureInPicture = true;
    v.addEventListener('loadedmetadata', () => { it.loaded = true; v.style.objectPosition = v.videoHeight > v.videoWidth ? '50% 12%' : '50% 30%'; });
    v.addEventListener('error', () => { it.failed = true; });
    v.addEventListener('ended', () => { it.ended = true; });
  }
  layout(W, H) { this.W = W; this.H = H; }

  // ------------------------------------------------------------ audio controls
  setAudio(vol, muted) { this.vol = vol; this.muted = muted; this.order.forEach(it => { if (it.video) { it.video.volume = vol; it.video.muted = muted; } }); }

  // ------------------------------------------------------------ loading / releasing (never all six at once)
  prime(it) { if (!it || !it.video || it.failed || it.video.getAttribute('src')) return; it.video.preload = 'auto'; it.video.src = it.src; it.video.load(); }
  release(it) { if (!it || !it.video || !it.video.getAttribute('src')) return; it.video.pause(); it.video.removeAttribute('src'); it.video.load(); it.loaded = false; it.ended = false; }

  _nextClip(n) { for (let i = n + 1; i < this.order.length; i++) if (this.order[i].video) return this.order[i]; return null; }

  // ------------------------------------------------------------ sequencing
  _start(k) {
    const pr = this.pairs[k]; pr.state = 'run'; this.cur = { k, idx: 0, step: 'pre', t: 0, it: null, tried: false };
    pr.people.forEach(p => this.prime(p)); this.prime(this._nextClip(pr.people[1].n));          // both of this stop + the very next video
    this.hold = pr.at; this._setSpeaker(null);
  }
  _speakStart(c) {
    const it = c.it = this.pairs[c.k].people[c.idx]; c.step = 'speak'; c.t = 0; c.tried = false; c.dur = it.P.holdSecs || 6; c.hasVideo = false; it.ended = false;
    this._setSpeaker(it); this.prime(this._nextClip(it.n));
    if (it.video && !it.failed) {
      this.prime(it); const v = it.video;
      try { v.currentTime = 0; } catch (e) { /* not seekable yet */ }
      c.hasVideo = true; c.waitT = 0;
      const p = v.play();
      if (p && p.catch) p.catch((err) => {
        if (err && err.name === 'NotAllowedError') {            // autoplay with sound refused -> play silently, un-mute on first click/key
          v.muted = true; this.unlockPending = true; v.play().catch(() => { it.failed = true; });
        } else it.failed = true;
      });
    }
  }
  _setSpeaker(it) {
    this.pairs.forEach(pr => { pr.el.classList.toggle('has-speaker', !!it && pr.people.includes(it)); pr.people.forEach(p => p.el.classList.toggle('speaking', p === it)); });
    this.onSpeaking(!!it);
    if (!it) this._caption('', '');
  }
  _caption(name, text) {
    const c = this.cap; if (!c) return;
    if (c.dataset.t === text && c.dataset.n === name) return; c.dataset.t = text; c.dataset.n = name;
    c.classList.toggle('on', !!text); if (text) { c.querySelector('b').textContent = name; c.querySelector('p').textContent = text; }
  }
  _captionFor(c, progress, tSec) {
    const P = c.it.P, cues = P.cues && P.cues.length ? P.cues : null;
    if (cues) { let line = ''; for (const q of cues) if (tSec >= q.t) line = q.text; return line; }
    const n = P.lines.length; return P.lines[Math.min(n - 1, Math.floor(clamp(progress, 0, .999) * n))];
  }
  _finishSpeak(c) { c.step = 'gap'; c.t = 0; const it = c.it; if (it.video) it.video.pause(); this._setSpeaker(null); c.it = it; }
  _finishStop() {
    const c = this.cur; if (!c) return; this.pairs[c.k].state = 'done'; this.cur = null; this.hold = null; this._setSpeaker(null); this.flash = 4;
  }
  /** Called every frame while in the journey. p = camera level, dt = seconds (0 when paused). */
  tick(p, dt, paused) {
    this.flash = Math.max(0, this.flash - dt);
    if (!this.cur && !paused) {                                // start a stop when the camera has arrived
      for (const pr of this.pairs) if (pr.state === 'idle' && Math.abs(p - pr.at) < .3) { this._start(pr.at - 1); break; }
    }
    // release videos of stops that are far behind us (keeps at most ~3 decoders alive)
    this.pairs.forEach((pr, k) => { if (!(this.cur && this.cur.k === k) && Math.abs(p - pr.at) > 1.3) pr.people.forEach(x => this.release(x)); });
    const c = this.cur; if (!c) return;
    if (paused) { if (c.it && c.it.video) c.it.video.pause(); return; }
    if (c.step === 'speak' && c.it && c.hasVideo && c.it.video.paused && !c.it.video.ended && !c.it.failed && !c.it.ended && c.t > .2) c.it.video.play().catch(() => {});
    c.t += dt;
    if (c.step === 'pre') { if (c.t >= TIMING.enterPause) this._speakStart(c); return; }
    if (c.step === 'speak') {
      const it = c.it, v = it.video; let prog, sec;
      if (c.hasVideo && !it.failed) {
        const d = v.duration && isFinite(v.duration) ? v.duration : 10; sec = v.currentTime; prog = sec / d;
        const started = !v.paused || it.ended || sec > 0;
        if (!started) { c.waitT += dt; if (c.waitT > 6) it.failed = true; c.t = 0; }                // still buffering: wait (max 6 s) — timers do not run
        if (it.ended || v.ended || (v.duration && sec >= v.duration - .05)) return this._finishSpeak(c);
        if (c.t > (v.duration || 10) + TIMING.endedGrace + c.waitT) return this._finishSpeak(c);     // safety net
      } else { sec = c.t; prog = c.t / c.dur; if (c.t >= c.dur) return this._finishSpeak(c); }
      this._caption(it.P.name, this._captionFor(c, prog, sec));
      return;
    }
    if (c.step === 'gap') {
      const last = c.idx >= 1;
      if (c.t >= (last ? TIMING.endPause : TIMING.gapPause)) { if (last) this._finishStop(); else { c.idx++; c.step = 'pre'; c.t = TIMING.enterPause - .15; } }
    }
  }
  get busy() { return !!this.cur; }
  /** keyboard "next" while somebody speaks: skip to the end of the current introduction */
  skip() { const c = this.cur; if (!c) return false; if (c.step === 'speak') this._finishSpeak(c); else if (c.step === 'pre') { c.t = 99; } else if (c.step === 'gap') c.t = 99; return true; }
  /** leave the current stop immediately (e.g. user went back); it counts as done so it does not replay by surprise */
  abort() { const c = this.cur; if (!c) return; this.pairs[c.k].people.forEach(p => p.video && p.video.pause()); this._finishStop(); this.flash = 0; }
  /** replay the stop the camera is standing at */
  replay(p) {
    if (this.cur) return false; const k = Math.round(p) - 1; if (k < 0 || k >= this.pairs.length || Math.abs(p - this.pairs[k].at) > .25) return false;
    this.pairs[k].state = 'idle'; return true;
  }
  /** can the replay button be shown? */
  canReplay(p) { if (this.cur) return false; const k = Math.round(p) - 1; return k >= 0 && k < this.pairs.length && Math.abs(p - this.pairs[k].at) < .2 && this.pairs[k].state === 'done'; }
  unlock() { if (!this.unlockPending) return; this.unlockPending = false; this.order.forEach(it => { if (it.video) it.video.muted = this.muted; }); }
  reset() { this.abort(); this.pairs.forEach(pr => { pr.state = 'idle'; pr.people.forEach(x => this.release(x)); }); this.flash = 0; this._setSpeaker(null); }

  // ------------------------------------------------------------ visuals. Pair k lives at p = k+1.
  update(p) {
    this.hidden = false;
    this.pairs.forEach((pr, k) => {
      const at = k + 1, s = Math.exp(K * (p - at));
      const arrive = clamp((p - (at - 1.0)) / .55), leave = clamp((p - (at + .15)) / .5), op = arrive * (1 - leave);
      if (op < .004) { pr.el.style.display = 'none'; if (!(this.cur && this.cur.k === k)) pr.people.forEach(x => x.video && x.video.pause()); return; }
      pr.el.style.display = ''; pr.el.style.setProperty('--a', clamp((p - (at - .8)) / .6));
      pr.el.style.opacity = op;
      pr.el.querySelector('.chap').style.opacity = clamp(1 - Math.abs(p - at) * 2.2);
      const tilt = Math.min(1, Math.abs(Math.log(s)) / 1.1);
      pr.people.forEach((it, j) => {
        const el = it.el, side = j ? 1 : -1, bx = side * .215 * this.W, by = -.01 * this.H;
        el.style.setProperty('--a', clamp((p - (at - .8)) / .6));
        el.style.transform = `translate3d(${bx * s - this.W * .17}px,${by * s - this.H * .34}px,0) rotateY(${-side * (6 + 26 * tilt)}deg) scale(${s})`;
      });
    });
  }
  hideAll() { if (this.hidden) return; this.hidden = true; this.pairs.forEach(p => { p.el.style.display = 'none'; p.people.forEach(x => x.video && x.video.pause()); }); }
}
