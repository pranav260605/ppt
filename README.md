# HOLODECK — hand-controlled infinite-zoom presentation

Webcam on the left, a cinematic world on the right, and you fly through it with your hands.
Pure static files (HTML + JS modules + CSS): no build step, no backend, no API keys. Hand tracking is
MediaPipe Tasks Vision running locally in your browser. Works on Windows + Chrome.

## Run it locally (Windows)
Browsers block camera and ES modules from `file://`, so serve the folder:

```powershell
cd holodeck
npx serve .            # needs Node.js;  or:  python -m http.server 8000
```
Open the printed address (e.g. http://localhost:3000) in **Chrome**. (VS Code "Live Server" also works.)
First load needs internet (MediaPipe code + model are fetched from jsDelivr / Google storage, then cached by the browser).

## Put it on GitHub Pages
1. Create a repo, upload **everything in this folder** (keep `.nojekyll`, `index.html` at the root).
2. Repo → Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)` → Save.
3. Open `https://<user>.github.io/<repo>/` (HTTPS = camera allowed). All paths are relative, so sub-folder hosting works.

## Talking videos (NEW) — do this once before presenting
Six Gemini clips are in `assets/team/` (`clip-<id>.mp4`, 10 s each, with their own speech audio). They had random file names, so
**someone must say who is who**: open `assign.html` (e.g. http://localhost:3000/assign.html), play each clip, choose the name, **Save**.
Until that is done the start screen shows a yellow warning and uses a placeholder guess (`ASSIGN` in `js/teamContent.js`).
To make it permanent on any computer paste the block that assign.html prints into `js/teamContent.js` and set `ASSIGN_CONFIRMED = true`.
Sujal has no video yet: he keeps the generated portrait and his text is shown for 6 s. When you get his video, add it to `assets/team/`,
add its name to `CLIPS` and `sujal:` to `ASSIGN` (a still photo goes in `PHOTOS`).

How it plays: when the camera arrives at a stop the zoom is held, person 1 speaks (video + sound), a short pause, person 2 speaks, then
the zoom is released ("open your hand · travel deeper"). Only one video plays at a time; the next one is preloaded and finished stops are released.
Caption: the exact words if you fill `cues` in `teamContent.js`; otherwise the person's contribution lines are shown one by one while they speak.
`↻ REPLAY INTRO` button / `V` replays the stop you are standing at. `→` while someone speaks skips to the end of their intro.

## Edit the words
`js/config.js`: portals, the final "what we build" boxes, BUS line, final title
(`TITLE`), gesture feel (`TUNING`). People, order and video assignment: **`js/teamContent.js`**. Order: Jeevraj + Hrithik → Sujal + Hithanshu → Pranav + Atharva.

## Gestures
| Gesture | What it does |
|---|---|
| **Point** (index finger) | Moves the cursor ring over the six portals |
| **Two fingers** (index + middle, ring + pinky down), hold ~0.5 s on a portal | Selects it. Only the glowing portal opens; the others are locked placeholders |
| **Open palm** (all four fingers up; spread them for more speed) | Flies forward. Speed follows how open the hand is; relax or make a fist to stop. The camera slows softly at each team stop |
| **Fist / neutral** | Camera stays where it is (never navigates) |
| **Both hands**, at the engine | Move apart = engine unfolds, together = it contracts (continuous). Wide enough reveals TECHTECH INNOVATION and what the team builds |

A hand may vanish for 0.45 s without anything changing. Poses need a short hold (0.1–0.16 s) and values are smoothed.

## Keyboard fallback (works any time)
`→` next stage · `←` back · `Space` pause · `R` reset · `V` replay intro · `↑/↓` volume · `Esc` menu (sensitivity, volume, resume, reset) · `D` gesture debug · `F` fullscreen · `M` mute.
Stages: portals → forest → Jeevraj+Hrithik → Sujal+Hithanshu → Pranav+Atharva → engine → final.
Keyboard commands override the gestures for 3 s so a visible hand cannot fight them.

## Live-demo guide
1. Open the page in Chrome, **Start camera & calibrate**, allow the camera. Show open palm, two fingers, both hands until all three are ticked.
2. Raise the sensitivity slider if gestures feel hard to trigger; lower it if they trigger too easily.
3. **Begin presentation** (goes fullscreen, starts the space intro and sound). Sit so your upper body and both hands are visible, soft light on your face, plain background if possible.
4. Point at the glowing portal → hold two fingers → open palm to travel → fist to stop and talk → both hands at the engine.
5. If anything misbehaves: `→`/`←` keys, `Esc` for the menu, `R` to restart.
Sound: original synthesised audio (no Among Us material). Click anywhere / Begin to allow audio; `M` mutes.

## Files
`js/main.js` state machine & loop · `camera.js` webcam · `handTracker.js` MediaPipe · `gestures.js` poses, hold/smoothing, zoom & span values ·
`world.js` + `art.js` infinite-zoom renderer & procedural forest · `portals.js` · `team.js` · `engine.js` + `assets/engine/engine.jpg` · `finale.js` · `audio.js` · `ui.js` · `config.js`.
Customising: change colours/level looks in `art.js` (`PAL`), engine picture = `assets/engine/engine.jpg`.

## Tested / not tested (this hand-over)
Tested in headless Chromium with keyboard control: all three stops play sequentially (one video at a time, H.264+AAC decoded), captions follow the
videos, Sujal's text-only turn, skip, reset, engine + final reveal, no console errors / 404s, autoplay-with-sound after the Begin click.
**Not tested:** real MediaPipe hand detection with a real webcam, audible sound/volume on speakers, real GPU frame rate, deployment on GitHub Pages.
The forest is still the procedural one (no forest reference image was in the upload). Stack is the existing no-build vanilla JS, not React/Vite.

Earlier notes:
See the notes in the chat hand-over: logic and visuals were tested in headless Chromium with a fake webcam and a *mocked* hand tracker;
real MediaPipe detection, real GPU frame rate and the audio were **not** tested.
