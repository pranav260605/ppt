// ============================================================================
//  HOLODECK main: state machine + render loop.
//  phases: boot -> (start/calibration overlays) -> intro -> portals -> enter -> journey (zoom 0..4, engine at 4, final)
// ============================================================================
import { PORTALS, TUNING } from './config.js';
import { World, K } from './world.js';
import { Camera } from './camera.js';
import { HandTracker } from './handTracker.js';
import { Gestures } from './gestures.js';
import { AudioManager } from './audio.js';
import { EngineFX } from './engine.js';
import { Portals } from './portals.js';
import { Team } from './team.js';
import { Finale } from './finale.js';
import { $, showPanel, hint, buildChapters, setChapters, HandOverlay } from './ui.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const P_END = TUNING.engineStageP;

const video = $('#video'), stage = $('#stage');
const world = new World($('#world')), cam = new Camera(video), tracker = new HandTracker(), gest = new Gestures(), audio = new AudioManager();
const engine = new EngineFX(), portals = new Portals($('#portals')), team = new Team($('#team'), $('#caption')), finale = new Finale($('#finale'));
const overlay = new HandOverlay($('#hands'), video);
team.onSpeaking = (on) => audio.duck(on);          // the ambience steps back while someone is talking

const S = {
  phase: 'boot', t: 0, introT: 0, enterT: 0, chosen: 0, p: 0, pGoto: null, e: 0, eT: 0, fin: 0, finLatched: false,
  paused: false, vol: 1, muted: false, kbUntil: 0, sens: 1, dwell: 0, hover: -1, cool: 0, sw: 1, sh: 1, usedZoom: false, usedSpan: false, menu: false, camOn: false, revealed: false,
};
window.__holo = { S, gest, world, portals, team, engine, tracker };   // handy for debugging / tests

// ---------------------------------------------------------------- layout
function layout() {
  const r = stage.getBoundingClientRect(); S.sw = r.width; S.sh = r.height;
  world.resize(r.width, r.height); portals.layout(r.width, r.height); team.layout(r.width, r.height);
}
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(async () => { layout(); await world.buildArts(); portals.paint(world); }, 300); });

// ---------------------------------------------------------------- boot
async function boot() {
  buildChapters(); layout();
  await world.buildArts((v) => { $('#loadbar').style.width = v * 100 + '%'; });
  portals.build(); portals.layout(S.sw, S.sh); portals.paint(world); portals.update(0, { reveal: 0 });
  await team.build(); finale.build(); finale.update(0);
  if (!team.assign.confirmed) $('#assignwarn').classList.remove('hidden');
  $('#loadmsg').textContent = 'Ready.'; $('#btnCam').disabled = false; $('#btnKey').disabled = false;
  S.phase = 'start'; showPanel('p-start');
}
async function startCamera() {
  $('#camerr').textContent = ''; $('#btnCam').disabled = true; $('#loadmsg').textContent = 'Starting camera and loading the hand-tracking model…';
  try {
    await cam.start(); await tracker.init(); S.camOn = true;
    gest.aspect = (video.videoWidth || 16) / (video.videoHeight || 9);
    cam.onLost = () => { S.camOn = false; hint('Camera disconnected — keyboard still works', 6000); };
    $('#loadmsg').textContent = 'Ready.'; showPanel('p-calib'); S.phase = 'calib';
  } catch (e) {
    $('#btnCam').disabled = false; $('#loadmsg').textContent = 'Ready.';
    $('#camerr').textContent = (e && e.name === 'NotAllowedError') ? 'Camera permission was denied. Allow it in Chrome (camera icon in the address bar) and try again, or continue with keyboard only.' : 'Could not start the camera / hand tracker: ' + (e && e.message || e);
  }
}
function begin() {
  showPanel(null); document.body.classList.remove('debug'); S.menu = false;
  audio.start().then(() => audio.intro());
  S.phase = 'intro'; S.introT = 0; S.t = 0; resetJourney(); $('#intro-title').style.opacity = 1;
  portals.hide(false); portals.reset(); portals.update(0, { reveal: 0 });
  if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
}
function resetJourney() { team.reset(); S.p = 0; S.pGoto = null; S.e = S.eT = 0; S.fin = 0; S.finLatched = false; S.dwell = 0; S.hover = -1; S.usedZoom = S.usedSpan = false; gest.reset(); team.hideAll(); finale.update(0); }
function toPortals(skip = false) {
  S.phase = 'portals'; resetJourney(); portals.hide(false); portals.reset(); S.introT = Math.max(S.introT, 7.5); $('#intro-title').style.opacity = 0;
  if (skip) S.revealed = true;
}
function startEnter(i) { team.prime(team.order[0]); S.phase = 'enter'; S.enterT = 0; S.chosen = i; S.dwell = 0; audio.enter(); hint(''); }

// ---------------------------------------------------------------- stage control (shared by gestures and keyboard)
function nextStage() {
  if (S.phase === 'intro') { S.introT = 7.5; return; }
  if (S.phase === 'portals') return startEnter(0);
  if (S.phase !== 'journey') return;
  if (team.skip()) return;                                   // somebody is introducing themselves: skip to the end of it
  S.pGoto = null; S.kbUntil = performance.now() + 3000;
  if (S.p < P_END - .01) S.pGoto = Math.floor(S.p + .001) + 1; else S.eT = 1;
}
function prevStage() {
  if (S.phase !== 'journey') return;
  team.abort();
  S.pGoto = null; S.kbUntil = performance.now() + 3000;
  if (S.eT > .02) S.eT = 0; else if (S.p > .01) S.pGoto = Math.ceil(S.p - .001) - 1; else toPortals();
}

// ---------------------------------------------------------------- keyboard fallback
addEventListener('keydown', (ev) => {
  if (ev.target && ['INPUT', 'TEXTAREA'].includes(ev.target.tagName) && ev.key !== 'Escape') return;
  const k = ev.key;
  if (k === 'ArrowRight' || k === 'PageDown') { ev.preventDefault(); nextStage(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { ev.preventDefault(); prevStage(); }
  else if (k === ' ') { ev.preventDefault(); S.paused = !S.paused; hint(S.paused ? 'PAUSED' : '', S.paused ? 0 : 1); }
  else if (k === 'r' || k === 'R') { resetAll(); }
  else if (k === 'Escape') { toggleMenu(); }
  else if (k === 'd' || k === 'D') document.body.classList.toggle('debug');
  else if (k === 'f' || k === 'F') toggleFull();
  else if (k === 'm' || k === 'M') toggleMute();
  else if (k === 'ArrowUp') { ev.preventDefault(); setVol(Math.min(1, S.vol + .1)); hint('VOLUME ' + Math.round(S.vol * 100) + '%', 1200); }
  else if (k === 'ArrowDown') { ev.preventDefault(); setVol(Math.max(0, S.vol - .1)); hint('VOLUME ' + Math.round(S.vol * 100) + '%', 1200); }
  else if (k === 'v' || k === 'V') replayIntro();
});
function resetAll() { if (S.phase === 'journey' || S.phase === 'enter' || S.phase === 'portals') { toPortals(true); hint('Reset', 1200); } }
function toggleMenu() { if (S.phase === 'boot' || S.phase === 'start' || S.phase === 'calib') return; S.menu = !S.menu; showPanel(S.menu ? 'p-menu' : null); S.paused = S.menu; }
function applyAudio() { audio.setVolume(S.vol); audio.setMuted(S.muted); team.setAudio(S.vol, S.muted); }
function toggleMute() { S.muted = !S.muted; applyAudio(); hint(S.muted ? 'MUTED' : 'SOUND ON', 1000); }
function setVol(v) { S.vol = +v; $('#vol').value = v; $('#volv').textContent = Math.round(v * 100); applyAudio(); }
function replayIntro() { if (S.phase === 'journey' && team.replay(S.p)) { S.paused = false; $('#replay').classList.add('hidden'); if (S.menu) toggleMenu(); } }
addEventListener('pointerdown', () => team.unlock()); addEventListener('keydown', () => team.unlock());
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }

// ---------------------------------------------------------------- buttons
$('#btnCam').onclick = startCamera;
$('#btnKey').onclick = () => { S.camOn = false; begin(); };
$('#btnBegin').onclick = begin;
$('#mResume').onclick = toggleMenu; $('#mReset').onclick = () => { toggleMenu(); resetAll(); };
$('#mDebug').onclick = () => document.body.classList.toggle('debug'); $('#mFull').onclick = toggleFull; $('#mMute').onclick = toggleMute; $('#mReplay').onclick = replayIntro; $('#replay').onclick = replayIntro; $('#vol').oninput = (e) => setVol(e.target.value);
const setSens = (v) => { S.sens = gest.sens = +v; $('#sensv').textContent = $('#sensv2').textContent = (+v).toFixed(1); $('#sens').value = $('#sens2').value = v; };
$('#sens').oninput = (e) => setSens(e.target.value); $('#sens2').oninput = (e) => setSens(e.target.value);

// ---------------------------------------------------------------- per-phase logic
function updatePortals(dt, now) {
  const pt = gest.pointer; let hover = -1;
  const ret = $('#reticle');
  if (S.camOn && pt.active) {
    const sx = clamp((pt.x - .1) / .8) * S.sw, sy = clamp((pt.y - .1) / .8) * S.sh, sr = stage.getBoundingClientRect();
    ret.style.opacity = 1; ret.style.transform = `translate(${sx}px,${sy}px)`;
    for (let i = 0; i < PORTALS.length; i++) { const r = portals.rect(i); if (sx + sr.left >= r.left - 8 && sx + sr.left <= r.right + 8 && sy + sr.top >= r.top - 8 && sy + sr.top <= r.bottom + 8) { hover = i; break; } }
  } else ret.style.opacity = 0;
  if (hover !== S.hover && hover >= 0) audio.hover();
  S.hover = hover; S.cool = Math.max(0, S.cool - dt);
  if (gest.twoActive && hover >= 0 && S.cool <= 0 && S.camOn) S.dwell += dt / TUNING.selectDwell; else S.dwell = Math.max(0, S.dwell - dt * 2.5);
  ret.style.setProperty('--prog', clamp(S.dwell));
  if (S.dwell >= 1) {
    S.dwell = 0; audio.select();
    if (PORTALS[hover].active) { ret.style.opacity = 0; startEnter(hover); } else { audio.locked(); portals.lock(hover, S.t); S.cool = 1.2; hint('That portal is locked — enter the glowing one', 2500); }
  }
}
function updateJourney(dt, now) {
  // zoom with an open palm (velocity control, proportional, with soft "dwell" near each stop)
  const g = S.camOn && performance.now() > S.kbUntil && !team.busy ? gest.zoom : 0;          // zoom is held while someone speaks
  if (team.hold != null && S.pGoto == null && Math.abs(S.p - team.hold) > .01) S.pGoto = team.hold;
  if (S.p < P_END - .001) {
    if (g > .08) { S.pGoto = null; S.usedZoom = true; }
    const dist = Math.abs(S.p - Math.round(S.p)), mag = (S.p > .5 && Math.round(S.p) <= 3) ? .3 + .7 * sstep(.02, .22, dist) : 1;
    S.p += g * TUNING.maxZoomSpeed * S.sens * mag * dt;
    if (S.pGoto != null) { S.p += (S.pGoto - S.p) * (1 - Math.exp(-3.2 * dt)); if (Math.abs(S.pGoto - S.p) < .004) { S.p = S.pGoto; S.pGoto = null; } }
    S.p = clamp(S.p, 0, P_END);
  } else if (S.pGoto != null && S.pGoto < S.p) { S.p += (S.pGoto - S.p) * (1 - Math.exp(-3.2 * dt)); if (Math.abs(S.pGoto - S.p) < .004) { S.p = S.pGoto; S.pGoto = null; } }
  // two-hand expansion only matters at the engine
  const atEngine = S.p >= P_END - .05;
  if (atEngine && S.camOn && gest.bothHands && performance.now() > S.kbUntil) { S.eT = gest.expand; if (gest.expand > .05) S.usedSpan = true; }
  if (!atEngine) S.eT = 0;
  S.e += (S.eT - S.e) * (1 - Math.exp(-5 * dt));
  const hi = S.e > .82, lo = S.e < .66;
  if (hi) S.finLatched = true; else if (lo) S.finLatched = false;
  S.fin += ((S.finLatched ? 1 : 0) - S.fin) * (1 - Math.exp(-2.4 * dt));
  if (S.fin > .5 && !S.revealed) { S.revealed = true; audio.reveal(); } if (S.fin < .1) S.revealed = false;
  // contextual hint
  if (S.p < .02 && !S.usedZoom) hint(S.camOn ? 'OPEN YOUR HAND  ·  travel deeper' : '→  to travel deeper');
  else if (S.usedZoom && S.p < 1) hint('', 1);
  else if (atEngine && !S.usedSpan && S.e < .1) hint(S.camOn ? 'USE BOTH HANDS  ·  move them apart' : '→  to open the engine');
  else if (S.usedSpan || S.e > .1) hint('', 1);
  if (team.flash > 0 && !team.busy) hint(S.camOn ? 'OPEN YOUR HAND  ·  travel deeper' : '→  to travel deeper');
}

// ---------------------------------------------------------------- main loop
let last = performance.now(), fpsN = 0, fpsT = 0, fps = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; fpsN++; if (now - fpsT > 1000) { fps = fpsN; fpsN = 0; fpsT = now; }
  // --- vision (always runs, even while paused, so the camera feed and overlay stay live)
  if (S.camOn && tracker.ready) { const hs = tracker.detect(video); if (hs !== undefined) gest.ingest(hs, now); }
  else if (!S.camOn) gest.ingest([], now);
  gest.step(now, dt);
  overlay.draw(gest.slots, now);
  const live = !S.paused && ['intro', 'portals', 'enter', 'journey'].includes(S.phase);
  if (live) S.t += dt;
  const c = world.ctx, W = world.W, H = world.H;
  if (S.phase === 'boot' || S.phase === 'start' || S.phase === 'calib') { world.space(performance.now() / 1000, .6 + .4 * Math.sin(now / 3000) * .2 + .2, 0); }
  else {
    if (live && S.phase === 'intro') {
      S.introT += dt;
      if (S.introT > 7) toPortals();
    }
    if (live && S.phase === 'portals') updatePortals(dt, now);
    if (live && S.phase === 'enter') { S.enterT += dt / 2.7; if (S.enterT >= 1) { S.phase = 'journey'; S.p = 0; portals.hide(true); $('#reticle').style.opacity = 0; } }
    if (S.phase === 'journey') team.tick(S.p, live ? dt : 0, !live);
    if (live && S.phase === 'journey') updateJourney(dt, now);

    const intro = sstep(.4, 3.6, S.introT);
    if (S.phase === 'journey') {
      world.tunnel(S.p, S.t, 1, gest.zoom, dt);
      const appear = sstep(3.25, 3.97, S.p);
      engine.draw(c, W, H, S.t, { appear, e: S.e, fin: S.fin });
      if (S.fin > .01) { const k = W / S.sw, tg = finale.centres(stage.getBoundingClientRect()).map(p => ({ x: p.x * k, y: p.y * k })); engine.links(c, tg, S.fin * (finale.f), S.t); }
    } else {
      world.space(S.t, intro, S.phase === 'enter' ? Math.sin(Math.PI * clamp(S.enterT)) * .8 : 0);
      if (S.phase === 'enter') world.tunnel(0, S.t, sstep(.72, 1, S.enterT), 0, dt);
    }
    // DOM scenes
    const reveal = clamp((S.introT - 3.4) / 3.4);
    if (S.phase === 'intro' || S.phase === 'portals' || S.phase === 'enter') {
      portals.update(S.t, { reveal: S.revealed && S.phase !== 'intro' && S.introT >= 7 ? 1 : reveal, enter: S.phase === 'enter' ? S.enterT : 0, chosen: S.chosen, hover: S.hover, dwell: S.dwell });
      if (S.phase === 'intro') $('#intro-title').style.opacity = S.introT < 4 ? 1 : 0;
      if (S.phase === 'portals' && S.introT >= 7 && !S.shownHint) { S.shownHint = true; }
      if (S.phase === 'portals') hint(S.camOn ? 'POINT at the glowing portal  ·  hold TWO FINGERS to enter' : '→  to enter the glowing portal');
    }
    if (S.phase === 'journey') { team.update(S.p); finale.update(S.fin); $('#replay').classList.toggle('hidden', !team.canReplay(S.p)); }
    else if (S.phase !== 'enter') { team.hideAll(); $('#replay').classList.add('hidden'); }
    world.vignette(.45);
  }
  // --- left column feedback
  const poseLbl = S.camOn ? gest.poseLabel() : 'KEYBOARD';
  const chip = $('#poseChip'); if (chip.textContent !== poseLbl) chip.textContent = poseLbl; chip.classList.toggle('on', gest.anyHand && (gest.zoom > .05 || gest.twoActive || gest.bothHands));
  $('#gZoom').style.width = (gest.zoom * 100).toFixed(0) + '%'; $('#gSpan').style.width = (Math.max(S.e, gest.bothHands ? gest.expand : 0) * 100).toFixed(0) + '%';
  setChapters(S.phase === 'journey' ? 1 + Math.min(S.p, 4) + S.fin : S.phase === 'enter' ? .5 + S.enterT * .5 : S.phase === 'portals' ? .5 : 0);
  if (S.phase === 'calib') {
    $('#c-open').classList.toggle('ok', gest.seen.open); $('#c-two').classList.toggle('ok', gest.seen.two); $('#c-both').classList.toggle('ok', gest.seen.both);
  }
  if (document.body.classList.contains('debug')) {
    $('#hud').textContent = `phase ${S.phase}  fps ${fps}\np ${S.p.toFixed(2)}  e ${S.e.toFixed(2)}  fin ${S.fin.toFixed(2)}\nzoom ${gest.zoom.toFixed(2)}  expand ${gest.expand.toFixed(2)}\n` +
      gest.slots.map((s, i) => `hand${i}: ${s.present ? s.pose + '(' + s.raw + ') open ' + s.open.toFixed(2) : '-'}`).join('\n') + `\npointer ${gest.pointer.active ? gest.pointer.x.toFixed(2) + ',' + gest.pointer.y.toFixed(2) : '-'}  two ${gest.twoActive}\ndelegate ${tracker.delegate}`;
  }
  audio.update(S.camOn ? gest.zoom * (S.phase === 'journey' ? 1 : 0) : 0, S.phase === 'journey' ? S.e : 0);
}
boot().then(() => requestAnimationFrame(frame));
