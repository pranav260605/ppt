// ============================================================================
//  HOLODECK — all editable content lives here. Replace text / photos freely.
// ============================================================================
export const TITLE = 'TECHTECH INNOVATION';          // final reveal heading (change here if the official name differs)
export const SUBTITLE = 'What we are really building';

// MediaPipe Tasks Vision (loaded from a CDN at runtime, nothing to install; internet needed on first load)
export const MP = {
  bundle: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm',
  wasm:   'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
  model:  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
};

// The six opening portals. Only the first one is wired to the journey; the others are "locked" placeholders.
export const PORTALS = [
  { title: 'THE INNOVATION TEAM', sub: 'Enter the journey', active: true, hue: 150 },
  { title: 'SECTOR 02', sub: 'Locked', hue: 265 },
  { title: 'SECTOR 03', sub: 'Locked', hue: 200 },
  { title: 'SECTOR 04', sub: 'Locked', hue: 330 },
  { title: 'SECTOR 05', sub: 'Locked', hue: 30 },
  { title: 'SECTOR 06', sub: 'Locked', hue: 175 },
];

// People, pairs and videos now live in teamContent.js

// Final slide: what the team really builds (all taken from the team's own descriptions).
export const WORK = [
  { k: 'NOVA',            d: 'A meeting bot' },
  { k: 'MEET TOOLS',      d: 'Thumbs-up pops up in Google Meet by itself' },
  { k: 'GESTURE VIDEO',   d: 'Control videos with your hands' },
  { k: 'MUSIC \u2194 MOTION', d: 'Music-to-animation converter' },
  { k: 'SENSOR SOUND',    d: 'Mobile sensors play flute, drum and more' },
  { k: 'CREATIVE AI',     d: 'Claude Rap, mythological AI videos, human-autonomy videos' },
];
export const BUS = ['BIG', 'USABLE', 'SURPRISING'];
export const WOW = 'We chase the wow factor.';

// Feel / sensitivity (the sensitivity slider in the calibration screen scales some of these)
export const TUNING = {
  maxZoomSpeed: 0.55,   // levels per second at full open palm
  engineStageP: 4,      // zoom level where the engine lives
  selectDwell: 0.55,    // seconds of holding the two-finger gesture on a portal
  graceMs: 450,         // a hand may vanish this long without anything changing
};
