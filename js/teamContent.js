// ============================================================================
//  HOLODECK — team content. Edit text, order and video assignment here; the engine never needs touching.
// ============================================================================

// 1) The talking videos that were supplied (assets/team/<name>.mp4 + posters/<name>.jpg).
export const CLIPS = ['clip-0003bd5d', 'clip-600438fb', 'clip-813bad9a', 'clip-98b34749', 'clip-c7ce032d', 'clip-9c06fecf'];

// 2) WHICH CLIP IS WHICH PERSON.  The files came from Gemini with random names, so this must be confirmed by a human:
//    open  assign.html  (next to index.html), pick the name for each clip, press Save, then copy the printed block here.
//    Until it is confirmed, the order below is only a PLACEHOLDER GUESS and the start screen shows a warning.
export const ASSIGN = {
  jeevraj:   'clip-0003bd5d',
  hrithik:   'clip-600438fb',
  sujal:     'clip-9c06fecf',
  hithanshu: 'clip-813bad9a',
  pranav:    'clip-98b34749',
  atharva:   'clip-c7ce032d',
};
export const ASSIGN_CONFIRMED = true;      // set to true once ASSIGN above is correct (assign.html also remembers it in this browser)

export const STORE_KEY = 'holodeck.assign.v2';
export function resolveAssign() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (s && s.map) return { map: s.map, confirmed: true, source: 'assign.html (this browser)' };
  } catch (e) { /* ignore */ }
  return { map: ASSIGN, confirmed: ASSIGN_CONFIRMED, source: 'teamContent.js' };
}

// 3) People. `lines` = what each person built (taken from the team's own descriptions, nothing invented).
//    `cues` (optional) = exact spoken words with times, e.g. cues: [{ t: 0.4, text: 'Hi, I am ...' }, { t: 3.2, text: '...' }].
//    If `cues` is empty, the `lines` are revealed one by one while the person speaks (a caption, not a transcript).
//    `audio` (optional) = a separate speech file; leave '' to use the sound inside the video.
//    `holdSecs` = how long a person with NO video stays "on" before the next person.
export const PEOPLE = {
  pranav:    { name: 'PRANAV',    tag: 'MOTION',     role: 'Animation & gestures',  hue: 38,
               lines: ['Animations and a music-to-animation converter.', 'Controls videos with hand gestures.', 'Makes mythological AI videos.'], cues: [], audio: '', holdSecs: 6 },
  jeevraj:   { name: 'JEEVRAJ',   tag: 'NOVA',       role: 'Meeting bot',           hue: 168,
               lines: ['Co-built Nova, a meeting bot, together with Hrithik.'], cues: [], audio: '', holdSecs: 6 },
  sujal:     { name: 'SUJAL',     tag: 'IDEAS',      role: 'Creative ideas',        hue: 285,
               lines: ['Really creative ideas: Claude Rap, a Spotify-style rap.', 'Human-autonomy videos and structures.'], cues: [], audio: '', holdSecs: 6 },
  atharva:   { name: 'ATHARVA',   tag: 'SENSORS',    role: 'Phone sensors to music', hue: 330,
               lines: ['Plays music through mobile sensors.', 'Flute, drum and more come out as sound.'], cues: [], audio: '', holdSecs: 6 },
  hithanshu: { name: 'HITHANSHU', tag: 'MEET TOOLS', role: 'Meeting tools',         hue: 145,
               lines: ['Show a thumbs-up and Google Meet pops up its thumbs-up button automatically.'], cues: [], audio: '', holdSecs: 6 },
  hrithik:   { name: 'HRITHIK',   tag: 'NOVA',       role: 'Meeting bot',           hue: 192,
               lines: ['Co-built Nova, a meeting bot, together with Jeevraj.'], cues: [], audio: '', holdSecs: 6 },
};

// 4) Order of the three zoom stops (left person speaks first, then right). Do not change without a reason.
export const PAIRS = [
  ['jeevraj', 'hrithik'],
  ['sujal', 'hithanshu'],
  ['pranav', 'atharva'],
];

// 3b) Optional still photos for people WITHOUT a video (listed here so the browser never asks for files that do not exist).
//     Example once Sujal's photo is added:  sujal: 'assets/team/sujal.jpg'
export const PHOTOS = {};

export const TIMING = { enterPause: 0.9, gapPause: 0.8, endPause: 1.0, endedGrace: 3 };   // seconds
