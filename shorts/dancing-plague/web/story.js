// Shot plan for "Dancing Plague of 1518" — timed to voice.wav (31.03 s, 931 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 77 words, ~149 wpm.
// DO NOT speed the voice up; the shots are built to the full 31.03 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO).
// Phrases (frames): S1 0-21 | S2 33-52 | S3 70-159 | S4 177-233 | S5 253-267 |
// S6 273-312 | S7 341-385 | S8 410-507 | S9 532-617 | S10 648-673 | S11 697-760 |
// S12 768-793 | S13 811-834 | S14 854-862 | S15 883-917 | tail 918-930.
// Cuts are at pauses or exact word boundaries, never mid-word. Shot 7/8 splits
// "and | paid" and shot 9/10 splits "sent | dancers" at word boundaries so every
// shot stays >=60 frames (Antikythera/Percy precedent: mid-phrase splits at word
// boundaries). Shot 11 is exactly 60 frames (2.0 s) — the gate-required fix.
// NOTE: steep high angles (~30-35 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 931, DECK = 2;
export const SHOTS = [
  { id: 'street', a: 0, b: 69, light: 'street' },
  { id: 'woman', a: 70, b: 159, light: 'street' },
  { id: 'feet', a: 160, b: 233, light: 'feet' },
  { id: 'crowd', a: 234, b: 312, light: 'street' },
  { id: 'chronicle', a: 313, b: 385, light: 'chronicle' },
  { id: 'doctors', a: 386, b: 507, light: 'doctors' },
  { id: 'council', a: 508, b: 597, light: 'market' },
  { id: 'stage', a: 598, b: 673, light: 'market' },
  { id: 'ban', a: 674, b: 734, light: 'market' },
  { id: 'hill', a: 735, b: 810, light: 'hill' },
  { id: 'empty', a: 811, b: 870, light: 'street' },
  { id: 'physician', a: 871, b: 930, light: 'market' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "In" f0-4 | "mid-July," f4-21 | "1518," f33-52 | "woman" f78-84, "stepped" f84-93,
// "danced," f150-159 | "music" f188-198, "stop." f223-233 | "Within" f253-256,
// "week," f261-267 | "thirty" f282-292 ("30"), "joined" f300-307 | "Chronicles" f341
// (zero-duration), "50" f350-363, "400." f373-385 | "Doctors" f410-420, "blood" f457-467,
// "prescribed" f473-481, "dancing." f497-507 | "council" f533-540, "stages" f551-565,
// "paid" f598-605, "musicians." f605-617 | "more" f649-655, "joined." f663-673 |
// "banned" f702-706, "music" f706-720, "sent" f729-735 | "dancers" f735-742,
// "Vitus" f768-774, "pray." f788-793 | "By" f811-826, "September," f826-834 |
// "ended." f857-862 | "cure" f885-892, "problem." f910-917.
export const STING_F = 905;
export const JAM_F = STING_F; // main.js imports JAM_F (the kicker sting here)

// ---------- lights ----------
export const LIGHTS = {
  // bright summer day over Strasbourg: warm sun, blue sky, long-ish shadows
  street: { az: 210, el: 35, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.1, sun: '#fff0c0', sunI: 2.2, fog: '#a8c0d0', fogNear: 30, fogFar: 400,
    skyTop: '#5a90c8', skyHor: '#c8dcec', sat: 1.05, waterDeep: '#5a7a8a', waterShal: '#8aaaba', glint: '#ffd8a0', vig: 0.24, shadowExt: 16 },
  // the feet close-up: same summer day, but the sun sinks across the shot so the
  // shadow lengthens (lightFor overrides el per frame — see below)
  feet: { az: 210, el: 32, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.1, sun: '#fff0c0', sunI: 2.2, fog: '#a8c0d0', fogNear: 30, fogFar: 400,
    skyTop: '#5a90c8', skyHor: '#c8dcec', sat: 1.05, waterDeep: '#5a7a8a', waterShal: '#8aaaba', glint: '#ffd8a0', vig: 0.24, shadowExt: 16 },
  // the chronicle desk: warm candle-lit interior, dim hemi, warm sun low
  chronicle: { az: 150, el: 45, sky: '#4a3a28', ground: '#3a2c1c', hemi: 1.0, sun: '#ffd8a0', sunI: 2.0, fog: '#6a5a44', fogNear: 15, fogFar: 200,
    skyTop: '#3a2c20', skyHor: '#8a6a4a', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.26, shadowExt: 10 },
  // the physicians' room: bright summer interior, daylight through the east window
  doctors: { az: 120, el: 60, sky: '#e8dcc0', ground: '#8a7a5a', hemi: 1.25, sun: '#fff0c8', sunI: 2.2, fog: '#c9b48a', fogNear: 20, fogFar: 300,
    skyTop: '#d8e8f2', skyHor: '#f2e8d0', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.24, shadowExt: 12 },
  // the market square: bright summer day, same family as street, sun further west
  market: { az: 230, el: 38, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.1, sun: '#fff0c0', sunI: 2.2, fog: '#a8c0d0', fogNear: 30, fogFar: 400,
    skyTop: '#5a90c8', skyHor: '#c8dcec', sat: 1.05, waterDeep: '#5a7a8a', waterShal: '#8aaaba', glint: '#ffd8a0', vig: 0.24, shadowExt: 16 },
  // the hill path to the chapel: golden late afternoon, low warm sun, long shadows
  hill: { az: 250, el: 25, sky: '#e8c890', ground: '#8a7a4a', hemi: 1.0, sun: '#ffd890', sunI: 2.2, fog: '#d8b890', fogNear: 30, fogFar: 400,
    skyTop: '#7a90c0', skyHor: '#f2d8a0', sat: 1.05, waterDeep: '#5a7a8a', waterShal: '#8aaaba', glint: '#ffd890', vig: 0.26, shadowExt: 16 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // the feet close-up: the sun sinks across the shot (el 32 -> 18) so her shadow
  // lengthens on the cobbles while her feet keep moving
  if (S.id === 'feet') L.el = lerp(32, 18, smooth(ramp(f, 160, 233)));
  // QC FIX (3 Dec 2026): candlelight breathing / cloud drift — a slow global
  // brightness sway so the two frozen shots never sit still. Small (±3% of the
  // hemisphere light in the chronicle room, ±2% in the doctors room) so it reads
  // as candlelight / passing cloud, not a pulse.
  if (S.id === 'chronicle') L.hemi = 1.0 + 0.03 * Math.sin(f * 0.35 + 1);
  else if (S.id === 'doctors') L.hemi = 1.25 + 0.03 * Math.sin(f * 0.11 + 0.5);
  return L;
};

// ---------- cameras ----------
// World: the street (0,2,0, shots 1-4, 11); the scriptorium (30,2,0, shot 5);
// the physicians' room (0,2,60, shot 6); the market square (60,2,0, shots 7-9, 12);
// the hill + chapel (60,2,60, shot 10).
// Interiors are 3-walled sets (open to the south where the camera sits) with floors
// extending under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the street: half-timbered houses both sides, church tower east, a few
  // townsfolk going about their business. Camera ~13 m off, fov 55, slow push-in.
  street: [
    { f: 0, pos: [-9, 5.5, 13], look: [4, 2.5, -2], fov: 55 },
    { f: 69, pos: [-8, 5.2, 12], look: [4.5, 2.5, -2], fov: 54 },
  ],
  // medium: one woman steps from the south edge into the street's centre and begins
  // to dance. Camera ~7 m off, fov 48, drifting closer as she starts dancing.
  woman: [
    { f: 70, pos: [2.5, 3.4, 7.5], look: [-1, 2.8, 1], fov: 48 },
    { f: 159, pos: [1.8, 3.2, 6.5], look: [0, 2.8, 0], fov: 47 },
  ],
  // close-up, low: her feet still moving on the cobbles, her arms swinging above.
  // Round E: much lower and closer (1.35 m, camera at y 2.12 looking at y 2.3)
  // so the feet are LARGE in the lower half, clearly mid-step, the dress cropped
  // at the top of the frame and the cobbles filling the foreground. Round D's
  // 2.6 m camera left the feet two small ovals under a dress filling 60% of the frame.
  feet: [
    { f: 160, pos: [0.55, 2.12, 1.35], look: [0, 2.3, 0], fov: 38 },
    { f: 233, pos: [0.5, 2.12, 1.3], look: [0, 2.3, 0], fov: 38 },
  ],
  // medium-wide: the street now holds ~30 dancers in loose rows; neighbours watch
  // from the doorways. Round E: the camera moved in and down and widened (round B
  // left ~45% empty cobbles at the bottom and half-cut figures at both edges);
  // the rows are re-spaced tighter (story.js CROWD_ROWS) so all 30 dancers fit.
  crowd: [
    { f: 234, pos: [0, 3.4, 8.2], look: [0, 3.1, -0.5], fov: 56 },
    { f: 312, pos: [0, 3.35, 8.0], look: [0, 3.1, -0.5], fov: 56 },
  ],
  // close-up on the chronicle book: the open book fills the frame, quill beside it,
  // two columns of tally marks, "50 to 400" on the page. Round B: the camera is
  // higher and closer, looking DOWN at the pages (round A shot them at a glancing
  // angle and the text foreshortened to nothing).
  chronicle: [
    { f: 313, pos: [30, 4.6, 3.0], look: [30, 2.85, 0], fov: 42 },
    { f: 385, pos: [30, 4.55, 2.9], look: [30, 2.85, 0], fov: 42 },
  ],
  // medium interior: two robed physicians beside the bed; one points at the window
  // with bright summer sun. Round C: the camera pulled back and widened (round B
  // half-cut both physicians at the frame edges) and the window moved west so it
  // is actually in frame (round B: it sat at x 3.2, past the right edge).
  doctors: [
    { f: 386, pos: [0, 3.4, 64.5], look: [0, 3.1, 57.5], fov: 52 },
    { f: 507, pos: [0, 3.35, 64.3], look: [0, 3.1, 57.5], fov: 52 },
  ],
  // wide: council members in the guildhall doorway; outside, carpenters hammer a
  // wooden platform in the market square. Round E: the camera centred on the market
  // axis (round C's x 57 camera put the east carpenter out of frame), widened to
  // fov 58 and looking up so the carpenters (now at x 58.3/61.7, clear of the
  // council's sightlines) and the council (forward on the steps at z -4.4) all fit
  // and the dirt foreground shrinks to under a quarter of the frame.
  council: [
    { f: 508, pos: [60, 4.0, 9.5], look: [60, 3.6, -0.5], fov: 58 },
    { f: 597, pos: [60, 3.95, 9.3], look: [60, 3.6, -0.5], fov: 58 },
  ],
  // medium-wide on the stage: drummer, fiddler, piper and horn player; dancers
  // crowd the platform; onlookers join in at the edges. Round E: the camera moved
  // in and down and widened (the dirt was ~30% of the frame), the dancer rows
  // pulled inward (the leftmost dancer was half-cut), and the musicians raised
  // onto a taller riser (top y 3.38) with enlarged instruments at face height so
  // they read above the dancers' heads instead of hiding behind them.
  stage: [
    { f: 598, pos: [60, 3.3, 7.2], look: [60, 3.3, -0.5], fov: 52 },
    { f: 673, pos: [60, 3.3, 7.0], look: [60, 3.3, -0.5], fov: 52 },
  ],
  // medium: workers pull planks off the stage; a council member holds up a stop-hand
  // next to a silent drum. Round B: the camera pulled back and centred (round A had
  // the council member huge at the right edge and the workers half-cut at the left).
  ban: [
    { f: 674, pos: [60, 4.2, 8.0], look: [60, 2.8, 0.5], fov: 50 },
    { f: 734, pos: [60, 4.15, 7.8], look: [60, 2.8, 0.5], fov: 50 },
  ],
  // wide: dancers walk single file up the hill path toward the small stone chapel.
  // Round B: the camera moved to the south-west so the file reads diagonally (round
  // A shot straight up the path and the walkers overlapped into a bunch).
  // Round E take 2: the take-1 camera (58.5, 3.8, 68, due south, looking
  // straight up the path) put the lead walker half-cut at the right edge and
  // the big pines head-on over the chapel. The round B camera was south-west
  // of the chapel looking north-east, so the file reads diagonally — this
  // keeps that diagonal (camera ~20 m south-west, low, fov 48) and moves the
  // trees/bushes to flank the chapel instead of standing in front of it.
  hill: [
    { f: 735, pos: [50, 6.0, 68], look: [60, 6.0, 53], fov: 48 },
    { f: 810, pos: [50.1, 6.0, 67.8], look: [60, 6.0, 53], fov: 48 },
  ],
  // medium: the same street, now still and empty; a calendar page flips to autumn
  // on "By September,". Camera from the west end, fov 50.
  empty: [
    { f: 811, pos: [-7, 3.8, 8.5], look: [2, 2.5, -1], fov: 50 },
    { f: 870, pos: [-6.8, 3.75, 8.3], look: [2, 2.5, -1], fov: 50 },
  ],
  // medium-close: the lone physician beside the bare market platform, scratching his
  // head; a single drum sits abandoned in the foreground. Camera ~6 m off, fov 46.
  physician: [
    { f: 871, pos: [57.5, 3.4, 6.8], look: [60.5, 2.8, 0], fov: 46 },
    { f: 930, pos: [57.6, 3.35, 6.6], look: [60.5, 2.8, 0], fov: 46 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  const K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // QC FIX (3 Dec 2026): the chronicle + doctors shots froze (freezedetect found
  // 3 windows >=0.5 s) because the smootherstep drift above has ~zero velocity at
  // the shot starts and the shots have no other motion. Add a LINEAR drift (constant
  // velocity from frame 0 of the shot) plus a slow vertical sway, so the image never
  // stops moving. The moves are framing-safe: NO push-in (the book text / the
  // physicians + window already sit at the frame edges — a zoom would cut them),
  // only a lateral arc + vertical drift + a small look drift. The LINEAR vertical
  // look drift is the main carrier (a sine sway alone has ~zero velocity at its
  // turning points — round 1 still dipped to 0.68 in f492-496 where the sway
  // peaked), so the sway is kept small and the linear drift does the work.
  if (S.id === 'chronicle') {
    const u = clamp((f - 313) / 72);
    c.pos = [c.pos[0] + 0.2 * u, c.pos[1] - 0.2 * u + 0.06 * Math.sin((f - 313) * 0.09), c.pos[2] - 0.1 * u];
    c.look = [c.look[0] + 0.05 * u, c.look[1] - 0.22 * u, c.look[2]];
    c.fov -= 0.3 * u;
  } else if (S.id === 'doctors') {
    const u = clamp((f - 386) / 121);
    c.pos = [c.pos[0] + 0.05 * u, c.pos[1] - 0.15 * u + 0.08 * Math.sin((f - 386) * 0.07), c.pos[2] - 0.25 * u];
    c.look = [c.look[0] + 0.05 * u, c.look[1] - 0.35 * u, c.look[2]];
    c.fov -= 0.5 * u;
  }
  // impact kick: the kicker sting on "problem." (f905)
  const kicks = [{ f: STING_F, a: 0.03 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'street': return { focus: dist(C.pos, [0, 2.5, 0]), cinf: 0 };
    case 'woman': return { focus: dist(C.pos, [0, 3, 0]), cinf: 8 };
    case 'feet': return { focus: dist(C.pos, [0, 2.1, 0]), cinf: 8 };
    case 'crowd': return { focus: dist(C.pos, [0, 2.5, 0]), cinf: 0 };
    case 'chronicle': return { focus: dist(C.pos, [30, 2.6, 0]), cinf: 8 };
    case 'doctors': return { focus: dist(C.pos, [0, 3.2, 58]), cinf: 8 };
    case 'council': return { focus: dist(C.pos, [62, 3, 0]), cinf: 0 };
    case 'stage': return { focus: dist(C.pos, [60, 3, 0]), cinf: 0 };
    case 'ban': return { focus: dist(C.pos, [60, 2.8, 0]), cinf: 8 };
    case 'hill': return { focus: dist(C.pos, [60, 4.5, 58]), cinf: 0 };
    case 'empty': return { focus: dist(C.pos, [2, 2.5, -1]), cinf: 0 };
    case 'physician': return { focus: dist(C.pos, [60.5, 2.8, 0]), cinf: 8 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- dance helpers ----------
// A dance cycle is 18 frames (~0.6 s): legs step via walk:true, arms alternate
// 'up'/'wave'/'hang' on a 4-step quantised phase so the card key changes only 4x
// per cycle (30 dancers x a redraw per frame would be wasteful).
// phase: 0..1 over the cycle; seed offsets each dancer.
const dancePhase = (f, seed) => (((f - 70 + seed * 7.3) % 18 + 18) % 18) / 18;
const dancePose = (f, seed) => {
  const ph = dancePhase(f, seed), pq = Math.floor(ph * 4) / 4;
  const arms = pq === 0 ? ['up', 'wave'] : pq === 0.25 ? ['wave', 'up'] : pq === 0.5 ? ['up', 'hang'] : ['hang', 'up'];
  return { L: arms[0], R: arms[1], step: q(ph, 2), tilt: q(pq < 0.5 ? 3 : -3, 1), bob: q(0.02 * Math.sin(ph * Math.PI * 2), 3), wv: q(f * 0.3, 1) };
};
// the hill rises northward from the path's foot (z=66, y=2) to the chapel (z=54, y~6.2)
export const hillY = (z) => 2 + Math.max(0, 66 - z) * 0.35;

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  // the lead woman: steps in from the south edge (f70-105), then dances in place.
  // The approach is 2.1 m in 35 frames, so the walk speed is 1.8 m/s — the legs
  // match the body's travel, no foot-sliding.
  const approachK = smooth(ramp(f, 70, 105));
  const womanX = lerp(-1.5, 0, approachK), womanZ = lerp(1.5, 0, approachK);
  const dancing = f >= 105;
  // the candle on the chronicle desk flickers — fast and multi-frequency, so its
  // derivative is never ~0 for long (QC FIX: the old single-sine flicker had
  // near-stationary beats and the flame sat at the frame edge, mostly out of frame)
  const candleK = 0.8 + 0.15 * Math.sin(f * 0.35) + 0.1 * Math.sin(f * 0.83 + 1.3);
  // the chronicler draws a fresh tally mark across the chronicle shot (LINEAR, so
  // the quill never stops moving — QC FIX, see the writeStroke in main.js)
  const writeK = ramp(f, 313, 385);
  // the patient breathes under the blanket (period ~90 f) and the window sunlight
  // shimmers (period ~57 f) — QC FIX: the doctors room sat still between gestures
  const breathK = 0.5 + 0.5 * Math.sin(f * 0.07 + 1);
  const winK = 0.5 + 0.5 * Math.sin(f * 0.11 + 0.5);
  // the carpenters hammer: two hammers alternating, ~2 strikes per second
  const hammerK = Math.sin(f * 0.42);
  // the musicians play: a beat every ~15 frames; the drumsticks and the fiddle bow
  // move on it, and the stage dancers step on it
  const beat = Math.sin(f * 0.42);
  // the stage planks come off in the ban shot (f697-734): each plank lifts and tips
  const plankK = smooth(ramp(f, 697, 734));
  // the hill walkers climb the path (they start spread along it and keep walking)
  const hillWalk = walk(f, 735, 0.55);
  // the calendar page flips to autumn on "By September," (f811-834)
  const pageFlip = smooth(ramp(f, 811, 834));
  // the lone physician scratches his head through the kicker
  const scratchK = Math.sin(f * 0.6);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, womanX, womanZ, approachK, dancing, candleK, writeK, breathK, winK, hammerK, beat, plankK, hillWalk, pageFlip, scratchK, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

// the crowd: 30 dancers in loose rows across the street (shot 4), plus 3 watchers
// in the north doorways. Rows recede in depth so the whole crowd fits the frame.
// Round E: the rows are much tighter (0.54–0.70 m spacing — the cards overlap, the
// heads stay distinct) so all 30 dancers fit the portrait frame with the round E
// camera; the old 1.1–1.3 m spacing left the outer dancers half-cut at both edges.
const CROWD_OUTFITS = ['dancer', 'townF', 'townF2', 'townM', 'townM2'];
const CROWD_ROWS = [
  { z: -2.6, n: 9, xs: [-2.72, -2.04, -1.36, -0.68, 0, 0.68, 1.36, 2.04, 2.72] },
  { z: -1.0, n: 8, xs: [-2.31, -1.65, -0.99, -0.33, 0.33, 0.99, 1.65, 2.31] },
  { z: 0.6, n: 7, xs: [-1.83, -1.22, -0.61, 0, 0.61, 1.22, 1.83] },
  { z: 2.2, n: 6, xs: [-1.35, -0.81, -0.27, 0.27, 0.81, 1.35] },
];

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'chronicle' ? '#ffd8b0' : S.light === 'hill' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'street': {
      // townsfolk going about their business: five walkers crossing the street in
      // both directions, two chatting by the well. All idle-bob and blink.
      const walkers = [
        { o: 'townM', seed: 21, x0: -6.5, x1: 6, z: -1.5, f0: 0, sp: 0.9 },
        { o: 'townF', seed: 22, x0: 5.5, x1: -6, z: 0.8, f0: 0, sp: 0.8 },
        { o: 'townM2', seed: 23, x0: -2.5, x1: 8, z: 2.2, f0: 0, sp: 1.0 }, // round E: x0 -5 -> -2.5, he was half-cut at the left edge at f35
        { o: 'townF2', seed: 24, x0: 4, x1: -9, z: -2.8, f0: 0, sp: 0.85 },
        { o: 'townM', seed: 25, x0: -8, x1: 3, z: 1.5, f0: 0, sp: 0.95 },
      ];
      for (const w of walkers) {
        const wk = walk(f, w.f0, w.sp);
        const dir = Math.sign(w.x1 - w.x0);
        const x = w.x0 + dir * wk.dist;
        if (x < -12 || x > 12) continue;
        const id = idl(f, w.seed);
        out.push(R(T, w.o, { seed: w.seed, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, w.seed) },
          [x, DECK, w.z], { tint, flip: dir < 0 }));
      }
      // two townsfolk chatting by the well
      for (const [seed, o, x, z, yaw] of [[26, 'townF', -6.5, -3.2, 0.4], [27, 'townM2', -5.6, -3.4, -0.5]]) {
        const id = idl(f, seed);
        out.push(R(T, o, { seed, L: 'hang', R: 'hip', expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, yaw }));
      }
      break;
    }
    case 'woman': {
      // she steps in from the south edge (walk, f70-105), then dances in place
      // (f105-159): arms swinging, feet stepping, tired face — the dance is
      // involuntary, never joyful.
      const id = idl(f, 31);
      if (!W.dancing) {
        const wk = walk(f, 70, 1.8);
        out.push(R(T, 'dancer', { seed: 31, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'nervous',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
          [W.womanX, DECK, W.womanZ], { tint }));
      } else {
        const dp = dancePose(f, 31);
        out.push(R(T, 'dancer', { seed: 31, walk: true, step: dp.step, L: dp.L, R: dp.R, wv: dp.wv, expr: 'tired', lift: 40,
          headTilt: q(id.headTilt, 1), bob: dp.bob, tilt: q(dp.tilt + id.tilt, 1), blink: blinkAt(f, 31) },
          [0, DECK, 0], { tint }));
      }
      break;
    }
    case 'feet': {
      // close-up, low: her feet still moving on the cobbles, her arms keep swinging
      // above the frame edge. Same dance cycle as shot 2, continuing.
      const id = idl(f, 31);
      const dp = dancePose(f, 31);
      out.push(R(T, 'dancer', { seed: 31, walk: true, step: dp.step, L: dp.L, R: dp.R, wv: dp.wv, expr: 'tired', lift: 40,
        headTilt: q(id.headTilt, 1), bob: dp.bob, tilt: q(dp.tilt + id.tilt, 1), blink: blinkAt(f, 31) },
        [0, DECK, 0], { tint }));
      break;
    }
    case 'crowd': {
      // ~30 dancers in loose rows, each stepping in their own phase; three
      // neighbours watch from the north doorways, shocked.
      let i = 0;
      for (const row of CROWD_ROWS) for (const x of row.xs) {
        const seed = 100 + i;
        const dp = dancePose(f, seed);
        const id = idl(f, seed);
        const o = CROWD_OUTFITS[i % CROWD_OUTFITS.length];
        out.push(R(T, o, { seed, walk: true, step: dp.step, L: dp.L, R: dp.R, wv: dp.wv, expr: 'tired', lift: 40,
          headTilt: q(id.headTilt, 1), bob: dp.bob, tilt: q(dp.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, row.z], { tint }));
        i++;
      }
      for (const [seed, o, x, z] of [[41, 'townM', -3.0, -4.6], [42, 'townF', 0.5, -4.6], [43, 'townM2', 3.3, -4.6]]) { // round E: pulled in from x -6/5/8, the outer watchers were out of frame
        const id = idl(f, seed);
        out.push(R(T, o, { seed, L: 'hang', R: 'cheek', expr: 'shock',
          headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'chronicle': {
      // nobody on screen: the open chronicle book and the candle tell it (3D props in main.js)
      break;
    }
    case 'doctors': {
      // two robed physicians beside the bed; the patient lies in bed, flushed and
      // exhausted, head on the propped pillow. One physician points at the bright
      // window on "blamed overheated blood" (f433-467).
      // QC FIX (3 Dec 2026): this shot froze at its start (f386-402) and mid-shot
      // (f480-496) — the arm rose only at f433 and otherwise the room sat still.
      // Now the pointer steps toward the window and raises his arm from f386, both
      // physicians keep shifting their weight, the patient breathes and stirs, and
      // the west physician thinks (hand to cheek) in f484+.
      // the pointer stands on the EAST side and points with his RIGHT arm (image
      // right = east, toward the bright window on the north wall). Round E: he moved
      // west to x 0.6 (round D's x 1.0 left the pointing hand cut at the right edge)
      // and the window moved west to x 1.7 in main.js so it is fully in frame.
      const id = idl(f, 51);
      // the pointer takes ONE slow step toward the window (0.25 m, f386-430) while he
      // raises his arm: hang -> lift -> up -> point, so the arm is up by f408 and the
      // raise spans the old freeze window. The step phase is half the step progress
      // (0.25 m at stride 0.25 m = half a walk cycle), so the legs plant exactly as
      // the step ends and never walk in place afterwards.
      const stepK = ramp(f, 386, 430);
      const raiseK = ramp(f, 386, 408);
      let rArm = 'hang';
      if (f >= 394 && f < 401) rArm = 'lift';
      else if (f >= 401 && f < 408) rArm = 'up';
      else if (f >= 408) rArm = 'point';
      out.push(R(T, 'physician', { seed: 51, walk: true, step: q(0.5 * stepK, 3), L: 'hang', R: rArm, expr: 'stern',
        headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * 0.5 * stepK) + id.bob, 3),
        tilt: q(id.tilt + 3 * raiseK, 1), blink: Math.max(blinkAt(f, 51), (f >= 388 && f < 392) ? 1 : 0) },
        [0.6 + 0.25 * stepK + 0.03 * Math.sin(f * 0.09 + 1), DECK, 58.5], { tint, yaw: -0.5 }));
      const id2 = idl(f, 52);
      // the west physician takes one slow step toward the bed (0.2 m, f386-425) and
      // turns to watch the patient; late in the shot he thinks, hand to his cheek.
      const westK = ramp(f, 386, 425);
      out.push(R(T, 'physician', { seed: 52, walk: true, step: q(0.5 * westK, 3), L: 'hang', R: f >= 484 ? 'cheek' : 'belly', expr: 'stern',
        headTilt: q(id2.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * 0.5 * westK) + id2.bob, 3),
        tilt: q(id2.tilt, 1), blink: Math.max(blinkAt(f, 52), (f >= 490 && f < 494) ? 1 : 0) },
        [-1.2 + 0.2 * westK + 0.03 * Math.sin(f * 0.09 + 3), DECK, 58.5], { tint, yaw: 0.5 - 0.15 * westK }));
      // the patient LYING in bed (round E: she stood upright behind the bed and the
      // red bed read as a podium). The card is scaled to 0.62 and sunk so only her
      // head and upper shoulders show above the blanket mound — head centre y ~3.45,
      // chin ~3.29, the blanket sightline cuts the card at ~3.12 — with the propped
      // pillow (main.js) behind her head she reads as reclining under the blanket,
      // red flushed face visible. The card's lower half is hidden inside the bed
      // frame and the blanket mound.
      const id3 = idl(f, 53);
      // she breathes (a slow rise/fall) and stirs as they prescribe more dancing:
      // her head turns toward them through the old mid-shot freeze (f480-496).
      const stirK = ramp(f, 473, 500);
      out.push(R(T, 'patient', { seed: 53, L: 'hang', R: 'hang', expr: 'faint',
        headTilt: q(6 + id3.headTilt - 4 * ramp(f, 480, 508), 1), bob: id3.bob, tilt: q(-4 + id3.tilt, 1),
        blink: Math.max(blinkAt(f, 53), (f >= 482 && f < 486) ? 1 : 0) },
        [0.1, 2.45 + 0.03 * Math.sin(f * 0.07) + 0.03 * stirK, 57.15], { tint, ground: 2.6, blob: false, s: 0.7 }));
      break;
    }
    case 'council': {
      // three council members in the guildhall doorway, stern; two carpenters hammer
      // the platform in the square, arms rising and falling with the hammer beat.
      // Round E: the council stepped forward onto the steps' foot (z -4.4) so they
      // are bigger and clear of the doorway; the carpenters moved to x 58.3/61.7 —
      // outside the council's sightlines from the centred camera, both fully in
      // frame (round C's x 57.5/62.5 put the east carpenter out of frame and the
      // west one half-cut at the left edge).
      for (const [seed, x, z, yaw] of [[61, 58.6, -4.4, 0], [62, 60, -4.4, 0], [63, 61.4, -4.4, 0]]) {
        const id = idl(f, seed);
        out.push(R(T, 'council', { seed, L: 'hang', R: 'belly', expr: 'stern',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, yaw }));
      }
      for (const [seed, o, x, z, ph] of [[64, 'workA', 58.3, 2.6, 0], [65, 'workB', 61.7, 2.6, Math.PI]]) {
        const id = idl(f, seed);
        const up = Math.sin(f * 0.42 + ph) > 0;
        out.push(R(T, o, { seed, L: up ? 'lift' : 'hang', R: 'hang', expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'stage': {
      // four musicians on the stage (drummer, fiddler, piper, horn player) playing
      // on the beat; six dancers crowd the platform; two onlookers join in at the
      // edges on "And more people joined." (f648-673).
      const beatUp = W.beat > 0;
      const id = idl(f, 71);
      out.push(R(T, 'musician', { seed: 71, L: beatUp ? 'lift' : 'hang', R: beatUp ? 'lift' : 'hang', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: q(0.02 * W.beat + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 71) },
        [58.4, 3.38, -1.0], { tint, ground: 3.38 })); // the drummer, behind his drum on the tall riser
      const id2 = idl(f, 72);
      out.push(R(T, 'musician2', { seed: 72, L: 'belly', R: beatUp ? 'lift' : 'belly', expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: q(0.02 * W.beat + id2.bob, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, 72) },
        [59.6, 3.38, -1.0], { tint, ground: 3.38 })); // the fiddler, bowing
      const id3 = idl(f, 73);
      out.push(R(T, 'musician', { seed: 73, L: 'belly', R: 'belly', expr: 'neutral',
        headTilt: q(id3.headTilt, 1), bob: q(0.02 * W.beat + id3.bob, 3), tilt: q(id3.tilt, 1), blink: blinkAt(f, 73) },
        [60.7, 3.38, -1.0], { tint, ground: 3.38 })); // the piper, pipe at his mouth
      const id4 = idl(f, 74);
      out.push(R(T, 'musician2', { seed: 74, L: 'hang', R: beatUp ? 'lift' : 'hang', expr: 'neutral',
        headTilt: q(id4.headTilt, 1), bob: q(0.02 * W.beat + id4.bob, 3), tilt: q(id4.tilt, 1), blink: blinkAt(f, 74) },
        [61.7, 3.38, -1.0], { tint, ground: 3.38 })); // the horn player, horn raised
      // six dancers crowding the platform, stepping on the beat — two rows (front
      // z 1.2, back z 0.4) pulled inward (round E: the front row's west dancer was
      // half-cut at the left edge), so the musicians on the tall riser at the back
      // (z -1.0, top y 3.38) show above them with their instruments at face height.
      const stageDancers = [[59.2, 1.2], [60.0, 1.2], [60.8, 1.2], [59.6, 0.4], [60.4, 0.4], [61.2, 0.4]];
      let i = 0;
      for (const [x, z] of stageDancers) {
        const seed = 80 + i;
        const dp = dancePose(f, seed);
        const idi = idl(f, seed);
        const o = CROWD_OUTFITS[i % CROWD_OUTFITS.length];
        out.push(R(T, o, { seed, walk: true, step: dp.step, L: dp.L, R: dp.R, wv: dp.wv, expr: 'tired', lift: 40,
          headTilt: q(idi.headTilt, 1), bob: dp.bob, tilt: q(dp.tilt + idi.tilt, 1), blink: blinkAt(f, seed) },
          [x, 2.45, z], { tint, ground: 2.45 }));
        i++;
      }
      // two onlookers join in at the edges on "And more people joined." — they walk
      // in from the sides (f598-648) and start dancing (f648+)
      for (const [seed, o, x0, x1, z] of [[91, 'townF', 55.5, 57.2, 2.2], [92, 'townM', 64.5, 62.8, 2.2]]) {
        const joinK = smooth(ramp(f, 598, 648));
        const x = lerp(x0, x1, joinK);
        const idi = idl(f, seed);
        if (joinK < 1) {
          const wk = walk(f, 598, 1.02);
          out.push(R(T, o, { seed, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'neutral',
            headTilt: q(idi.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + idi.bob, 3), tilt: q(idi.tilt, 1), blink: blinkAt(f, seed) },
            [x, DECK, z], { tint, flip: x0 > x1 }));
        } else {
          const dp = dancePose(f, seed);
          out.push(R(T, o, { seed, walk: true, step: dp.step, L: dp.L, R: dp.R, wv: dp.wv, expr: 'tired', lift: 40,
            headTilt: q(idi.headTilt, 1), bob: dp.bob, tilt: q(dp.tilt + idi.tilt, 1), blink: blinkAt(f, seed) },
            [x1, DECK, z], { tint }));
        }
      }
      break;
    }
    case 'ban': {
      // two workers pull planks off the stage (the planks lift in main.js); a council
      // member holds up a stop-hand next to the silent drum.
      for (const [seed, o, x, z] of [[101, 'workA', 59.2, 0.8], [102, 'workB', 60.8, 0.8]]) {
        const id = idl(f, seed);
        const pull = Math.sin(f * 0.3 + seed) > 0;
        out.push(R(T, o, { seed, L: pull ? 'lift' : 'reach', R: 'hang', expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, 2.45, z], { tint, ground: 2.45 }));
      }
      const id = idl(f, 103);
      out.push(R(T, 'council', { seed: 103, L: 'up', R: 'hang', expr: 'stern',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 103) },
        [60, DECK, 2.6], { tint }));
      break;
    }
    case 'hill': {
      // dancers walk single file up the hill path toward the chapel; a priest waits
      // at the chapel door. The walkers start spread along the path and climb slowly.
      // dancers walk single file up the hill path toward the chapel; a priest waits
      // at the chapel door. Round B: the path x values tightened (single file) and
      // the top walker moved down from the door (round A bunched them at the door).
      const path = [[59.6, 66], [59.9, 63.5], [60.1, 61], [59.8, 58.5], [60.2, 56.5], [60.0, 55.5]];
      for (let i = 0; i < path.length; i++) {
        const seed = 110 + i;
        const [px, pz0] = path[i];
        const z = pz0 - W.hillWalk.dist * 0.5;
        const y = hillY(Math.max(54, z));
        const wk = walk(f, 735, 0.55);
        const id = idl(f, seed);
        const o = CROWD_OUTFITS[i % CROWD_OUTFITS.length];
        out.push(R(T, o, { seed, walk: true, step: q(wk.phase + i * 0.13, 3), L: 'swing', R: 'swing', sw: q(Math.sin((wk.phase + i * 0.13) * Math.PI * 2) * 0.8, 2), expr: 'tired',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * (wk.phase + i * 0.13)) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [px, y, Math.max(54, z)], { tint, ground: y }));
      }
      const idp = idl(f, 120);
      out.push(R(T, 'priest', { seed: 120, L: 'hang', R: 'belly', expr: 'calm',
        headTilt: q(idp.headTilt, 1), bob: idp.bob, tilt: q(idp.tilt, 1), blink: blinkAt(f, 120) },
        [61.5, hillY(54), 54.2], { tint, ground: hillY(54) }));
      break;
    }
    case 'empty': {
      // nobody on screen: the still, empty street and the flipping calendar page
      // tell it (3D props in main.js). A few leaves drift down (fxAt).
      break;
    }
    case 'physician': {
      // the lone physician beside the bare market platform, scratching his head
      // ('temple' + the confusion swirl); a single drum sits abandoned in the
      // foreground (3D prop in main.js).
      const id = idl(f, 131);
      out.push(R(T, 'physician', { seed: 131, L: 'temple', R: 'hang', expr: 'tired', swirl: q(W.scratchK * 0.5, 2),
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 131) },
        [59.5, DECK, 2.2], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  if (S.id === 'empty') {
    // a few autumn leaves drift down over the empty street
    for (let i = 0; i < 3; i++) {
      const fall = ((f - 811 + i * 23) % 60) / 60;
      const lx = -2 + i * 2.5 + Math.sin(f * 0.05 + i * 2) * 0.4;
      out.push(FX('leaf-' + i + '-' + Math.floor(fall * 8), (p) => T.fxLeaf(p, i % 2 ? '#c98a3a' : '#a85a2a'), [lx, 6 - fall * 4, -1 + i * 0.8], 0.5));
    }
  }
  return out;
};
