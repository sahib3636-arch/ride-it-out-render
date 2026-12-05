// Shot plan for "Halifax Explosion — Vincent Coleman, the dispatcher who stayed at his key"
// Timed to voice.wav (30.64 s, 919 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 78 words, ~153 wpm.
// DO NOT speed the voice up; the shots are built to the full 30.64 s.
// Timing: work/PLAN.md (faster-whisper word timestamps; timing.py's silence-align
// phrases differ slightly — the boundaries below use the Whisper word frames).
// Phrases (frames): S1 0-91 | S2 104-185 | S3 186-299 | S4 307-355 | S5 373-412 |
// S6 438-509 | S7 524-569 | S8 588-648 | S9 649-746 | S10 767-798 | S11 799-858 | S12 862-907 | tail 908-918.
// Cuts are at phrase starts, word starts or pauses, never mid-word. Every shot >= 60 f.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// DEVIATION (PLAN.md): the model's 30.0 s list did not fit the real phrase
// boundaries — shot 8 takes "goodbye boys. Mont-Blanc exploded" (61 f, the desk
// flash lands on "exploded"); shot 9 takes "at 9:04:35," + "about 2000 died,"
// (65 f); shot 10 takes "the train was held at" (85 f); shot 11 starts on
// "Rockingham." (60 f) and shot 12 starts on "among" (60 f).
// GEOGRAPHY (fact pack): the Narrows run north-south. Bedford Basin is NORTH
// (z negative), Halifax Harbour SOUTH (z positive). Mont-Blanc heads NORTH toward
// the Basin; Imo heads SOUTH out to sea. The collision is at ~(0,2,0). The
// Richmond station and Pier 6 are on the HALIFAX (west, -x) shore; Dartmouth is
// the EAST (+x) shore. The burning Mont-Blanc drifts WEST toward Pier 6.
// Coleman's last moments are NOT staged beyond what is recorded (he returned to
// the key; likely died instantly at it). The desk flash in shot 8 is the
// explosion's light through the window, not his death on screen.
// The ships must read as 1917 STEAMERS: black hulls, white sheer line, portholes,
// cream superstructures, black funnels with red bands, two masts — NOT modern
// ships, NOT sailboats. No invented signage beyond the 3 approved texts.
// Winter: snow-dusted ground, grey winter sky, cold light.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 919, DECK = 2;
export const SHOTS = [
  { id: 'hook', a: 0, b: 91, light: 'winter', drift: 1 },
  { id: 'collision', a: 92, b: 185, light: 'winter', drift: 0.4 },
  { id: 'drift', a: 186, b: 299, light: 'winter', drift: 1 },
  { id: 'station', a: 300, b: 372, light: 'winter', drift: 0.4 },
  { id: 'walkback', a: 373, b: 437, light: 'interior', drift: 0.5 },
  { id: 'key', a: 438, b: 509, light: 'interior', drift: 0.4 },
  { id: 'train', a: 510, b: 587, light: 'winter', drift: 1 },
  { id: 'desk', a: 588, b: 648, light: 'interior', drift: 0.4 },
  { id: 'blast', a: 649, b: 713, light: 'blast', drift: 1 },
  { id: 'ruins', a: 714, b: 798, light: 'ash', drift: 1 },
  { id: 'rockingham', a: 799, b: 858, light: 'ash', drift: 0.5 },
  { id: 'poles', a: 859, b: 918, light: 'day', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// Word frames (faster-whisper, exact):
// "On" 0-4 | "6th" 4-15 | "December," 15-24 | "1917," 31-52 | "in" 63-66 |
// "Halifax" 66-79 | "Harbor," 79-91 | "a" 104-106 | "French" 106-114 |
// "munitionship" 114-139 | "collided" 139-151 | "with" 151-158 | "a" 158-160 |
// "Norwegian" 160-169 | "ship" 169-185 | "and" 185-191 | "caught" 191-197 |
// "fire." 197-209 | "Railway" 235-242 | "dispatcher" 242-259 | "Vincent" 259-266 |
// "Coleman," 266-278 | "45," 288-299 | "was" 307-308 | "warned" 308-319 |
// "the" 319-325 | "burning" 325-331 | "ship" 331-338 | "would" 338-343 |
// "explode." 343-355 | "He" 373-376 | "turned" 376-380 | "back" 380-386 |
// "to" 386-391 | "his" 391-395 | "telegraph" 395-404 | "key." 404-412 |
// "Train" 438-442 | "number" 442-448 | "10" 448-456 | "with" 456-465 |
// "about" 465-470 | "300" 470-486 | "aboard" 486-496 | "was" 496-503 |
// "due." 503-509 | "He" 524-532 | "sent," 532-538 | "hold" 548-556 |
// "up" 556-560 | "the" 560-563 | "train," 563-569 | "goodbye" 588-592 |
// "boys." 592-602 | "Malblanc" 619-632 | "exploded" 632-649 | "at" 649-657 |
// "904" 657-676 | "-35," 676-691 | "about" 714-722 | "2000" 722-737 |
// "died," 738-746 | "the" 767-771 | "train" 771-779 | "was" 779-790 |
// "held" 790-795 | "at" 795-799 | "Rockingham." 799-811 | "His" 811-839 |
// "last" 839-844 | "message" 844-855 | "was" 855-862 | "among" 862-869 |
// "the" 869-873 | "first," 873-883 | "the" 891-893 | "world" 893-899 | "heard." 899-907.
export const STING_F = 907; // the kicker lands on "heard." — a quiet hold, no camera kick
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // Grey winter morning in Halifax: pale blue-grey sky, cold sun, snow-dusted shores
  // FIX (Halifax fix round): el 42 -> 56, a higher sun = shorter, attached shadows, less slab-black
  winter: { az: 140, el: 56, sky: '#8a9ab0', ground: '#6a6a5a', hemi: 1.3, sun: '#fff2d8', sunI: 2.2, fog: '#b8c4cc', fogNear: 45, fogFar: 280,
    skyTop: '#5a7aa8', skyHor: '#ccd6de', sat: 1.02, waterDeep: '#2c4a5a', waterShal: '#5a7a8a', glint: '#e8f2f8', vig: 0.22, shadowExt: 30 },
  // Warm interior light: the Richmond station office
  interior: { az: 140, el: 45, sky: '#3a2c20', ground: '#2a2018', hemi: 1.1, sun: '#ffe0b0', sunI: 1.8, fog: '#4a3828', fogNear: 8, fogFar: 60,
    skyTop: '#2a2018', skyHor: '#6a5238', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // The blast: flash-washed sky, pale fog, hard light
  blast: { az: 200, el: 50, sky: '#a8a49a', ground: '#6a6560', hemi: 1.5, sun: '#fff8e8', sunI: 3.0, fog: '#c8c0b0', fogNear: 30, fogFar: 220,
    skyTop: '#8a8a86', skyHor: '#e8e0d0', sat: 0.95, waterDeep: '#4a4a48', waterShal: '#7a7a74', glint: '#f2ead8', vig: 0.24, shadowExt: 40 },
  // Grey blast light: the sky gone ash-grey, dim sun, grey fog — shots 10-11
  ash: { az: 200, el: 40, sky: '#8a8a86', ground: '#5a5a56', hemi: 1.4, sun: '#d8d0c0', sunI: 1.6, fog: '#9a9a94', fogNear: 30, fogFar: 220,
    skyTop: '#5a5a60', skyHor: '#b8b4a8', sat: 0.9, waterDeep: '#5a5a56', waterShal: '#7a7a74', glint: '#d8d8d0', vig: 0.26, shadowExt: 40 },
  // Pale winter day, sky clearing: the countryside after the blast
  day: { az: 140, el: 48, sky: '#7ab8e8', ground: '#6a6a5a', hemi: 1.2, sun: '#fff0c0', sunI: 2.4, fog: '#c0ccd4', fogNear: 45, fogFar: 280,
    skyTop: '#5a80b8', skyHor: '#d8e2e8', sat: 1.05, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- walk positions (shot 5, interior) ----------
// The interior set is open on its south side (the camera sits in the opening,
// as in the MSH seismo room). Coleman: walks EAST toward the door f373-395
// (x 69.5 -> 71.0), stops and hesitates f395-415 (x 71.0), turns and walks WEST
// back to the desk f415-437 (x 71.0 -> 63.5). Lovett: walks EAST out the door
// f373-405 (x 68 -> 77.5, out the east door at x 76), gone after.
export const colemanX = (f) => {
  if (f < 373) return 69.5;
  if (f < 395) return lerp(69.5, 71.0, smooth((f - 373) / 22));
  if (f < 415) return 71.0;
  return lerp(71.0, 63.5, smooth((f - 415) / 22));
};
export const lovettX = (f) => {
  if (f < 373) return 68.0;
  if (f < 405) return lerp(68.0, 77.5, smooth((f - 373) / 32));
  return 77.5;
};

// ---------- state ----------
// driftK: the burning Mont-Blanc creeps west toward Pier 6 (shot 3, x 1 -> -7).
// fireK: the deck fire grows from the collision spark (shot 2) through the drift (shot 3).
// sparkK: the spark burst at "collided" (f139-185).
// flashK: the explosion's white flash — rises on "exploded" (f632-648, desk shot),
// decays f649-700 (blast shot, still visible at f681). tapK: the telegraph-key lever dip (shots 6, 8).
// trainK: the steam train's slow creep east (shot 7). smokeK: the blast smoke
// column over the harbour (shots 7, 9, 10, 11). rowK: the rowboats' oar phase.
export const driftK = (f) => smooth(ramp(f, 200, 299));
export const fireK = (f) => (shotAt(f).id === 'collision' ? smooth(ramp(f, 150, 185)) : shotAt(f).id === 'drift' ? 1 : 0);
export const sparkK = (f) => (f >= 139 && f <= 185 ? 1 - (f - 139) / 46 : 0);
export const flashK = (f) => {
  if (f >= 632 && f <= 648) return smooth(ramp(f, 632, 644));
  if (f >= 649 && f <= 700) return 1 - smooth(ramp(f, 649, 700)); // FIX (Halifax fix round): flash still visible at f681
  return 0;
};
export const tapK = (f) => {
  const S = shotAt(f);
  if (S.id === 'key') {
    // slow deliberate taps on "Train" (f438) and "300" (f470)
    const t1 = Math.max(0, Math.sin((f - 438) * 0.9)) * (f < 448 ? 1 : 0);
    const t2 = Math.max(0, Math.sin((f - 470) * 0.9)) * (f >= 470 && f < 480 ? 1 : 0);
    return Math.max(t1, t2);
  }
  if (S.id === 'desk') {
    // taps in rhythm with "goodbye boys" (f588-602), then the hand stops at the flash
    if (f > 632) return 0;
    return Math.max(0, Math.sin((f - 588) * 0.7));
  }
  return 0;
};
export const trainK = (f) => smooth(ramp(f, 510, 587));
export const smokeK = (f) => {
  const S = shotAt(f);
  if (S.id === 'train') return 0.25;
  if (S.id === 'blast') return smooth(ramp(f, 649, 713));
  if (S.id === 'ruins') return 0.8;
  if (S.id === 'rockingham') return 0.35;
  return 0;
};

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // wide, slow push-in, from the south-east over the water looking north-west
  // up the Narrows: grey winter water, both shores, Mont-Blanc and Imo
  // approaching bow-to-bow in the channel, Pier 6 on the west shore. (The
  // Richmond station itself sits too far west to share this frame; it first
  // appears in shot 4.)
  hook: [
    { f: 0, pos: [18, 9, 42], look: [-3, 3.5, -6], fov: 60 },
    { f: 91, pos: [17.8, 8.9, 41], look: [-3, 3.5, -6], fov: 59 },
  ],
  // close-up on the contact point: Imo's prow touching Mont-Blanc's starboard
  // bow; orange sparks fly and a small flame starts on Mont-Blanc's deck.
  collision: [
    { f: 92, pos: [30, 9, 13], look: [0, 3.5, 0], fov: 54 },
    { f: 185, pos: [29.9, 8.9, 12.9], look: [0, 3.5, 0], fov: 53 }, // FIX: pulled back + raised so both ships' superstructures, funnels and masts fit
  ],
  // steep high angle (~50 deg down, never true top-down): the burning
  // Mont-Blanc drifting west toward Pier 6; small rowboats pull away.
  drift: [
    { f: 186, pos: [0, 22, 22], look: [-1, 2, 2], fov: 56 },
    { f: 299, pos: [0, 22.5, 21.5], look: [-1, 2, 2], fov: 55 }, // R3: R2 was too high/steep — the Mont-Blanc filled the frame and the rowboats stayed cut; pulled back south and widened so ships + all three rowboats fit
  ],
  // medium, eye level: at the wooden station door, the sailor gestures at the
  // harbour; Coleman and Lovett listen. The plaque "VINCENT COLEMAN, 45" sits
  // on the station wall above the door.
  station: [
    { f: 300, pos: [-9, 4.2, 19], look: [-21.5, 3.5, 6], fov: 54 },
    { f: 372, pos: [-9.1, 4.15, 19], look: [-21.5, 3.5, 6], fov: 53 }, // R2: pulled back — the close camera cut the plaque and put the fg barrel in the lens
  ],
  // high 3/4, interior: the camera sits south-east of Coleman, looking
  // north-west at the desk, and slides west with him — the room dressing
  // (desk, stove, coat rack, rug, wall clock) stays in frame. FIX (Halifax
  // fix round): the old low side-on track showed bare walls only.
  walkback: [
    { f: 373, pos: [74.5, 3.2, 6], look: [62.5, 2.8, -1], fov: 62 },
    { f: 437, pos: [68.5, 3.2, 6], look: [56.5, 2.8, -1], fov: 62 },
  ], // R3: camera at the room's south-east corner looking along Coleman's path — Coleman large in the foreground, desk centred behind him (R2 left the desk tiny at the far edge)
  // extreme close-up: the 3D hand on the brass telegraph key, the desk around it.
  key: [
    { f: 438, pos: [62.5, 3.85, 1.1], look: [62.3, 3.05, -2.4], fov: 44 },
    { f: 509, pos: [62.5, 3.8, 1.0], look: [62.3, 3.05, -2.4], fov: 43 },
  ],
  // 3/4 diagonal from the south-east, looking north-west along the track:
  // the whole train fits (loco at the right, cars receding west), the
  // platform clock is fully in frame at the right, the platform and a
  // foreground track fill the bottom. FIX (Halifax fix round): the old
  // side-on shot cut the train at the left and left the bottom 45% void.
  train: [
    { f: 510, pos: [14, 5, 33], look: [-11, 4, 18], fov: 56 },
    { f: 587, pos: [14.5, 4.9, 32.5], look: [-11, 4, 18], fov: 55 }, // R3: closer/lower still — the train was a narrow band with 40% snow below
  ],
  // steep high angle (~50 deg down) on the desk: the hand tapping the key, a
  // pencil, a sheet of paper, a wire running out the window. White flash
  // through the window on "exploded" (f632).
  desk: [
    { f: 588, pos: [62.5, 4.4, 0.9], look: [62.6, 2.9, -1.9], fov: 44 },
    { f: 648, pos: [62.5, 4.35, 0.8], look: [62.6, 2.9, -1.9], fov: 43 },
  ],
  // wide, low angle, from the south-east: the white flash and the huge smoke
  // column over the harbour; the tiny station sits in the foreground.
  blast: [
    { f: 649, pos: [14, 5.5, 45], look: [-14, 9, -10], fov: 64 },
    { f: 713, pos: [14, 5.4, 44.5], look: [-14, 10, -10], fov: 63 }, // R2: closer/north — station + pier bigger, less empty water in the foreground
  ],
  // high wide: Richmond after the blast — flat rubble shapes, an empty street,
  // bare ground where the station stood; a few stickmen stand among the ruins.
  ruins: [
    { f: 714, pos: [-10, 7, 26], look: [-20, 2.5, 8], fov: 56 },
    { f: 798, pos: [-10.1, 6.95, 25.5], look: [-20, 2.5, 8], fov: 55 }, // R2: pulled back/up — the close camera made one pile fill the frame and hid two stickmen
  ],
  // medium-wide: the train sits stopped at the small Rockingham station;
  // passengers at the windows look toward distant smoke.
  rockingham: [
    { f: 799, pos: [-95, 9, 58], look: [-36, 5, 16], fov: 64 },
    { f: 858, pos: [-95.1, 8.95, 57.5], look: [-36, 5, 16], fov: 63 }, // R2: look east so the station (moved to x -28) stays in frame clear of the loco
  ],
  // tracking, along the poles: the camera dollies north beside the telegraph
  // line, poles and wires passing, ending on a far-off station. The pos z is
  // driven by the shot progress in camAt (dynamic key below).
  poles: [
    { f: 859, pos: [-14, 5.5, 30], look: [-20, 4.5, -40], fov: 54 },
    { f: 918, pos: [-14, 5.5, 0], look: [-20, 4.5, -40], fov: 53 },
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
  // the walk-back camera tracks Coleman from the room's south-east corner,
  // looking along his path toward the desk (see CAMS.walkback). R3: R2 left
  // the desk tiny at the far edge and the ceiling huge.
  if (S.id === 'walkback') {
    const cx = colemanX(f);
    c.pos = [cx + 5, 3.2, 6];
    c.look = [cx - 7, 2.8, -1];
  }
  // QC FIX (Dancing Plague, 3 Dec 2026): smootherstep glides have ~zero velocity at
  // the shot starts, and two shots froze there. Add a LINEAR drift (constant
  // velocity from frame 0 of the shot) plus a slow vertical sway to EVERY shot, so
  // the image never stops moving. Close-ups scale the drift down (S.drift).
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  c.pos = [c.pos[0] + 0.18 * d * u, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  // the explosion's white flash washes the desk shot (f632-648) and the blast shot (f649-670)
  c.flash = flashK(f) * 0.85;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, [0, 3, 0]), cinf: 0 };
    case 'collision': return { focus: dist(C.pos, [0, 2.4, -1]), cinf: 8 };
    case 'drift': return { focus: dist(C.pos, [0, 2, -4]), cinf: 0 };
    case 'station': return { focus: dist(C.pos, [-19, 3.4, 6]), cinf: 8 };
    case 'walkback': return { focus: dist(C.pos, [colemanX(f), 3, 0]), cinf: 8 };
    case 'key': return { focus: dist(C.pos, [62.5, 2.9, -2]), cinf: 12 };
    case 'train': return { focus: dist(C.pos, [-6, 4, 18]), cinf: 0 };
    case 'desk': return { focus: dist(C.pos, [62.5, 2.8, -2]), cinf: 10 };
    case 'blast': return { focus: dist(C.pos, [-6, 12, -15]), cinf: 0 };
    case 'ruins': return { focus: dist(C.pos, [-24, 2, 6]), cinf: 0 };
    case 'rockingham': return { focus: dist(C.pos, [-46, 4, 29]), cinf: 0 };
    case 'poles': return { focus: dist(C.pos, [-20, 4, -10]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  const shimmerK = Math.sin(f * 0.11);
  const swayK = Math.sin(f * 0.05);
  const flickerK = 0.75 + 0.25 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1.3);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, driftK: driftK(f), fireK: fireK(f), sparkK: sparkK(f),
    flashK: flashK(f), tapK: tapK(f), trainK: trainK(f), smokeK: smokeK(f),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'ash' ? '#c8c4bc' : S.light === 'interior' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'hook': {
      // Landscape only: the harbour, the shores and the two ships tell it.
      break;
    }
    case 'collision': {
      // Nobody on screen: the touching bows, sparks and flame tell it.
      break;
    }
    case 'drift': {
      // Diorama only: no cards (a top-down card would vanish edge-on).
      break;
    }
    case 'station': {
      // The sailor gestures at the harbour (right arm 'point' toward +x, the
      // water); Coleman and Lovett listen at the door, stern and still.
      const idS = idl(f, 41);
      out.push(R(T, 'oscar', { seed: 41, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(idS.headTilt - 2, 1), bob: idS.bob, tilt: q(idS.tilt, 1), blink: blinkAt(f, 41) },
        [-20.3, DECK, 4.5], { tint })); // FIX: feet on the porch, not over the rails
      const idC = idl(f, 42);
      out.push(R(T, 'coleman', { seed: 42, L: 'hang', R: 'hang', expr: 'stern',
        headTilt: q(idC.headTilt - 2, 1), bob: idC.bob, tilt: q(idC.tilt, 1), blink: blinkAt(f, 42) },
        [-20.4, DECK, 6.5], { tint }));
      const idL = idl(f, 43);
      out.push(R(T, 'lovett', { seed: 43, L: 'hang', R: 'hang', expr: 'calm',
        headTilt: q(idL.headTilt - 2, 1), bob: idL.bob, tilt: q(idL.tilt, 1), blink: blinkAt(f, 43) },
        [-20.4, DECK, 8], { tint }));
      break;
    }
    case 'walkback': {
      // Lovett walks east out the door (f373-405); Coleman walks east, stops,
      // turns and walks back west to the desk. 'swing' arms, walk phase from walk().
      if (f <= 405) {
        const w = walk(f, 373, 1.1, 0.8);
        out.push(R(T, 'lovett', { seed: 51, L: 'swing', R: 'swing', sw: Math.sin(w.phase * Math.PI * 2), expr: 'calm',
          bob: q(0.02 * Math.abs(Math.sin(w.phase * Math.PI * 2)), 3), blink: blinkAt(f, 51) },
          [lovettX(f), DECK, 2], { tint }));
      }
      const wC = walk(f, f < 415 ? 373 : 415, 1.1, 0.8);
      const walking = f < 395 || f >= 415;
      out.push(R(T, 'coleman', { seed: 52, L: walking ? 'swing' : 'cross', R: walking ? 'swing' : 'cross',
        sw: walking ? Math.sin(wC.phase * Math.PI * 2) : 0, expr: f >= 395 && f < 415 ? 'stubborn' : 'stern',
        bob: walking ? q(0.02 * Math.abs(Math.sin(wC.phase * Math.PI * 2)), 3) : idl(f, 52).bob,
        tilt: q(idl(f, 52).tilt, 1), blink: blinkAt(f, 52) },
        [colemanX(f), DECK, 2], { tint }));
      break;
    }
    case 'key': {
      // Nobody on screen: the 3D hand on the brass key tells it.
      break;
    }
    case 'train': {
      // Nobody on screen: the creeping train, the clock and the smoke tell it.
      break;
    }
    case 'desk': {
      // Nobody on screen: the tapping hand, the pencil, the paper and the wire tell it.
      break;
    }
    case 'blast': {
      // Nobody on screen: the flash and the smoke column tell it.
      break;
    }
    case 'ruins': {
      // Three stickmen stand among the ruins, looking at the harbour (north-east),
      // tired and still. Small figures in a wide shot.
      const spots = [[-16, 10, 61, 'tired'], [-15, 13, 62, 'sad'], [-14, 6, 63, 'tired']]; // R3: the (-19,13) man sat at the frame's left edge behind a pile — moved onto the open street
      for (const [x, z, seed, expr] of spots) {
        const id = idl(f, seed);
        out.push(R(T, 'townM', { seed, L: 'hang', R: 'hang', expr,
          headTilt: q(id.headTilt - 2, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'rockingham': {
      // Two passengers stand on the platform beside the carriage windows,
      // looking north toward the distant smoke; the conductor stands on the
      // platform. (DEVIATION: the list has them leaning out of the windows —
      // the card system cannot place a figure inside a carriage doorway, so
      // they stand on the platform at the window line instead.)
      const idP = idl(f, 71);
      out.push(R(T, 'passenger', { seed: 71, L: 'hang', R: 'hang', expr: 'stern',
        headTilt: q(idP.headTilt - 3, 1), bob: idP.bob, tilt: q(idP.tilt, 1), blink: blinkAt(f, 71) },
        [-50, DECK, 30.8], { tint }));
      const idF = idl(f, 72);
      out.push(R(T, 'passengerF', { seed: 72, L: 'hang', R: 'hang', expr: 'sad',
        headTilt: q(idF.headTilt - 3, 1), bob: idF.bob, tilt: q(idF.tilt, 1), blink: blinkAt(f, 72) },
        [-54, DECK, 30.8], { tint }));
      const idG = idl(f, 73);
      out.push(R(T, 'guard', { seed: 73, L: 'hang', R: 'hang', expr: 'stern',
        headTilt: q(idG.headTilt - 2, 1), bob: idG.bob, tilt: q(idG.tilt, 1), blink: blinkAt(f, 73) },
        [-46, DECK, 33], { tint }));
      break;
    }
    case 'poles': {
      // Nobody on screen: the passing poles and wires tell it.
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  // Orange sparks burst at the contact point on "collided" (f139-185).
  // fxSparks(p, t) draws a star-burst; three small cards at the bows' touch.
  // FIX (Halifax fix round): small tight sparks at the contact point only
  // (was 3 big cards spread 0.8 m — read as floating confetti).
  if (S.id === 'collision' && W.sparkK > 0) {
    for (let i = 0; i < 4; i++) {
      out.push({ key: `spark${i}${Math.floor(f / 3)}`, draw: (p) => T.fxSparks(p, f * 0.35 + i * 2.1),
        x: -0.1 + i * 0.08, y: 2.5 + (i % 2) * 0.2, z: -0.1 + i * 0.07, s: 0.35 + i * 0.05, order: 3 });
    }
  }
  return out;
};
