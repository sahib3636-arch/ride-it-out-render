// Shot plan for "The Children's Blizzard / Minnie Freeman" — timed to voice.wav
// (28.07 s, 843 frames). Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts,
// one take. 79 words, ~169 wpm. DO NOT speed the voice up; the shots are built
// to the full 28.07 s. Timing: whisper_words.json (Whisper word timestamps).
// Word frames (Whisper, exact): "On" f0 | "Thursday," f5 | "January" f17 |
// "12," f31 | "1888," f50 | "a" f76 | "warm" f81 | "morning" f88 |
// "turned" f101 | "deadly." f112 | "An" f146 | "arctic" f146 | "front" f155 |
// "hit" f163 | "the" f170 | "Great" f175 | "Plains," f179 | "and" f198 |
// "temperatures" f200 | "fell" f209 | "to" f220 | "20" f226 | "below" f235 |
// "zero" f241 | "within" f254 | "hours." f262 | "In" f298 | "Mira" f299 |
// "Valley," f307 | "Nebraska," f327 | "wind" f340 | "ripped" f342 |
// "the" f353 | "door" f360 | "off" f364 | "a" f374 | "sod" f376 |
// "schoolhouse" f383 | "and" f403 | "tore" f410 | "off" f416 | "its" f425 |
// "roof." f428 | "Mini" f461 (Whisper mis-hears Minnie) | "Freeman," f461 |
// "19," f481 | "led" f503 | "all" f509 | "13" f518 | "pupils" f527 |
// "through" f542 | "the" f553 | "whiteout" f556 | "in" f569 | "a" f576 |
// "line" f578 | "to" f587 | "a" f595 | "farmhouse." f598 | "Near" f636 |
// "Plainview," f636 | "another" f653 | "teacher" f659 | "lost" f668 |
// "all" f679 | "three" f688 | "of" f697 | "her" f700 | "pupils." f702 |
// "That" f734 | "year," f740 | "a" f751 | "popular" f752 | "song" f760 |
// "honored" f770 | "her." f781 | "13" f806 | "were" f806 | "saved." f820
// tail 827-842 (0.53 s hold on the sheet music).
// Cuts are at word starts (or in pauses), never mid-word. Every shot >= 60 f
// (min 60 f, S8). Deviations from the Arena 30 s list (see PLAN.md):
// - S4 thermometer bridges into sentence 3 ("In Mira Valley, Nebraska, wind
//   ripped the") — an insert showing the cold arriving at the schoolhouse as
//   the wind hits; the plunge + frost creep span the whole shot.
// - S5 door covers "door off a sod schoolhouse and tore off its roof." — the
//   roof lifts from outside at the end; S6 continues the peel from inside.
// - S6 opens on the 25 f pause after "roof." and covers "Minnie Freeman,
//   nineteen, led" — Minnie among the children as the roof peels.
// - S9 top-down plays over sentence 5 (contrast: Minnie's line safe, reaching
//   the farmhouse, while the narration tells of the Plainview loss).
// - S10 Plainview teacher plays over the pause + "That year, a popular song
//   honored" (the lonely teacher as the song is introduced; the kicker "her:
//   Thirteen Were Saved" lands on S11 sheet music).
// - S11 starts at "her." (f781) so the kicker lands on the sheet music.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are
// vertical billboards and vanish edge-on from directly above (YWS table-shot
// lesson). S9 uses 3D dark dots on the snow instead of cards.
// Characters are flat 2D stick figures (bean head, dot eyes, thick outline) in
// a painted 3D world — Minnie Freeman, 19, in a dark dress + shawl; the 13
// pupils are children of mixed sizes in varied coat colours. All named
// persons deceased (fact pack, living-person check 8 Dec 2026: Minnie Mae
// Freeman d. 1 Nov 1943; William Vincent d. long ago — CLEAR).
// Stations (world coords, DECK=2): the snowy prairie + sod schoolhouse at the
// origin; the classroom interior at (60, DECK, -30); the thermometer wall at
// (60, DECK, 30); the schoolhouse interior (roof peel) at (-60, DECK, -30);
// the parlor piano at (-60, DECK, 30).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 843, DECK = 2;
export const SHOTS = [
  { id: 'prairie', a: 0, b: 145, light: 'morning', drift: 1 },
  { id: 'classroom', a: 146, b: 225, light: 'classroom', drift: 0.5 },
  { id: 'cloudwall', a: 226, b: 297, light: 'stormDay', drift: 0.5 },
  { id: 'thermometer', a: 298, b: 359, light: 'thermo', drift: 0.4 },
  { id: 'door', a: 360, b: 435, light: 'stormDay', drift: 1 },
  { id: 'roofpeel', a: 436, b: 502, light: 'interiorStorm', drift: 0.5 },
  { id: 'minnie', a: 503, b: 575, light: 'interiorStorm', drift: 0.4 },
  { id: 'line', a: 576, b: 635, light: 'whiteout', drift: 1 },
  { id: 'topdown', a: 636, b: 707, light: 'whiteout', drift: 0.5 },
  { id: 'plainview', a: 708, b: 780, light: 'whiteout', drift: 0.5 },
  { id: 'sheetmusic', a: 781, b: 842, light: 'parlor', drift: 0.4 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 820; // the kicker lands on "saved." — a quiet hold on the sheet music
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // warm January morning over the snowy Nebraska prairie
  morning: { az: 200, el: 50, sky: '#7ab0d8', ground: '#c9c2b0', hemi: 1.8, sun: '#fff0c8', sunI: 2.0, fog: '#c8d8e8', fogNear: 50, fogFar: 300,
    skyTop: '#4a90c8', skyHor: '#d8e8f0', sat: 1.05, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.22, shadowExt: 60 },
  // warm classroom interior, morning sun through the window
  classroom: { az: 140, el: 45, sky: '#6a5a48', ground: '#5a4a38', hemi: 1.6, sun: '#ffe0b0', sunI: 2.0, fog: '#6a5a48', fogNear: 8, fogFar: 60,
    skyTop: '#3a2a20', skyHor: '#8a6a48', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // the blizzard front: cold grey-white daylight, visibility closing in
  stormDay: { az: 200, el: 40, sky: '#9aa4ac', ground: '#c8ccd0', hemi: 2.0, sun: '#e8ecf0', sunI: 1.2, fog: '#d8dde2', fogNear: 18, fogFar: 120,
    skyTop: '#6a7680', skyHor: '#d8dde2', sat: 0.95, waterDeep: '#5a6a72', waterShal: '#8a9aa2', glint: '#f0f4f6', vig: 0.25, shadowExt: 40 },
  // full whiteout: near-white fog, almost no horizon
  whiteout: { az: 200, el: 45, sky: '#b8bcc0', ground: '#d8dce0', hemi: 2.2, sun: '#f0f2f4', sunI: 1.0, fog: '#e8ecef', fogNear: 10, fogFar: 55,
    skyTop: '#8a929a', skyHor: '#e8ecef', sat: 0.9, waterDeep: '#7a8a92', waterShal: '#aab6bc', glint: '#f4f6f8', vig: 0.25, shadowExt: 30 },
  // neutral close-up light for the thermometer insert
  thermo: { az: 140, el: 50, sky: '#5a5048', ground: '#4a4038', hemi: 1.5, sun: '#ffe8c0', sunI: 1.6, fog: '#5a5048', fogNear: 6, fogFar: 40,
    skyTop: '#2a241e', skyHor: '#7a6a58', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 10 },
  // cold dim schoolhouse interior, snow light through the torn-off roof
  interiorStorm: { az: 160, el: 60, sky: '#8a94a0', ground: '#6a6a6a', hemi: 2.0, sun: '#d8e0e8', sunI: 1.4, fog: '#8a929a', fogNear: 6, fogFar: 40,
    skyTop: '#7a848e', skyHor: '#a8b0b8', sat: 0.95, waterDeep: '#3a4a52', waterShal: '#5a6a72', glint: '#d8e0e8', vig: 0.3, shadowExt: 10 },
  // warm lamplit parlor for the sheet-music payoff
  parlor: { az: 140, el: 50, sky: '#4a4038', ground: '#3a3028', hemi: 1.3, sun: '#ffe0b0', sunI: 1.6, fog: '#5a4a3a', fogNear: 8, fogFar: 60,
    skyTop: '#2a241e', skyHor: '#6a5a48', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress values ----------
// doorK: the schoolhouse door rips off its hinges and tumbles away (S5, f360-435).
// roofLiftK: the roof starts lifting from outside at the end of S5 (f410-435).
// roofK: the tarpaper-and-sod roof peels off overhead in the interior (S6, f436-502).
// thermoK: the thermometer's red line plunges (S4, f298-330).
// frostK: frost creeps over the thermometer glass (S4, f310-359).
// cloudK: the dark wall of cloud sweeps south across the plains (S3, f226-297).
// lineX: the line of 14 walks +x through the whiteout (S8, f576-635).
// fillK: the Plainview footprints fill with snow (S10, f708-780).
// snowK: falling-snow density per shot (worldState gates the billboards).
export const doorK = (f) => smooth(ramp(f, 360, 435));
export const roofLiftK = (f) => smooth(ramp(f, 410, 435));
export const roofK = (f) => smooth(ramp(f, 436, 502));
export const thermoK = (f) => smooth(ramp(f, 298, 330));
export const frostK = (f) => smooth(ramp(f, 310, 359));
export const cloudK = (f) => smooth(ramp(f, 226, 297));
export const lineX = (f) => lerp(-16, -13.6, ramp(f, 576, 635));
export const lineWalk = (f) => walk(f, 576, 1.2, 0.8);
export const fillK = (f) => smooth(ramp(f, 708, 780));
export const childWalk = (f) => walk(f, 0, 1.2, 0.8);

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  prairie: [
    { f: 0, pos: [0, 5.4, 30], look: [0, 4.2, -2], fov: 54 },
    { f: 145, pos: [0, 5.35, 29.9], look: [0, 4.2, -2], fov: 53 },
  ],
  // inside the classroom, medium, slow push-in toward the desks + blackboard.
  classroom: [
    { f: 146, pos: [60, 4.4, -26.5], look: [60, 3.0, -31.5], fov: 56 },
    { f: 225, pos: [60, 4.3, -26.6], look: [60, 3.0, -31.5], fov: 55 },
  ],
  // high top-down-ish over the plains (~50 deg down): the dark wall of cloud
  // sweeps south, swallowing farms and fences.
  cloudwall: [
    { f: 226, pos: [0, 46, 32], look: [0, 2, -8], fov: 54 },
    { f: 297, pos: [0, 45.9, 31.9], look: [0, 2, -8], fov: 53 },
  ],
  // extreme close-up on the thermometer: it fills the frame.
  thermometer: [
    { f: 298, pos: [60, 3.8, 34.2], look: [60, 3.8, 30.4], fov: 38 },
    { f: 359, pos: [60, 3.8, 34.1], look: [60, 3.8, 30.4], fov: 37 },
  ],
  // wide low angle from the south-east: wind hits the schoolhouse, the door
  // rips off and tumbles away, the roof starts to lift.
  door: [
    { f: 360, pos: [11, 4.2, 24], look: [0, 3.2, 0], fov: 52 },
    { f: 435, pos: [11, 4.15, 23.9], look: [0, 3.2, 0], fov: 51 },
  ],
  // medium interior, tilt up: the roof peels off overhead, snow pours in on
  // the 13 huddled children.
  roofpeel: [
    { f: 436, pos: [-60, 2.9, -26.3], look: [-60, 4.3, -31.5], fov: 60 },
    { f: 502, pos: [-60, 2.85, -26.4], look: [-60, 4.3, -31.5], fov: 59 },
  ],
  // close-up on Minnie's face, jaw set, hand stretched toward the children.
  minnie: [
    { f: 503, pos: [-60.5, 3.9, -26.5], look: [-60.5, 3.4, -30.8], fov: 50 },
    { f: 575, pos: [-60.5, 3.85, -26.6], look: [-60.5, 3.4, -30.8], fov: 49 },
  ],
  // tracking side shot, far back so the whole single-file line fits: Minnie
  // ahead, 13 small figures behind her through the whiteout. Computed from
  // lineX in camAt (the static keys would lag the linear lineX).
  line: [
    { f: 576, pos: [-14, 4, 30], look: [-20, 2.6, 4], fov: 54 },
    { f: 635, pos: [-11.6, 4, 30], look: [-17.6, 2.6, 4], fov: 54 },
  ],
  // steep high angle (~55 deg down): the line reads as dark dots on white,
  // the farmhouse window glowing at the frame edge.
  topdown: [
    { f: 636, pos: [-2, 33, 19], look: [1, 2, -7], fov: 51 },
    { f: 707, pos: [-2, 32.9, 18.9], look: [1, 2, -7], fov: 50 },
  ],
  // wide, static: the Plainview teacher stands alone in the whiteout, three
  // small sets of footprints leading away and filling with snow.
  plainview: [
    { f: 708, pos: [-25.5, 3.8, 16], look: [-25.5, 2.4, -2], fov: 48 },
    { f: 780, pos: [-25.5, 3.75, 15.9], look: [-25.5, 2.4, -2], fov: 47 },
  ],
  // close-up, slow push-in on the sheet-music cover on the parlor piano.
  sheetmusic: [
    { f: 781, pos: [-60, 3.8, 30.6], look: [-60, 3.9, 27.5], fov: 38 },
    { f: 842, pos: [-60, 3.75, 29.6], look: [-60, 3.9, 27.5], fov: 37 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  // the line camera rides the line exactly (lineX is linear; the smootherstep
  // keys would lag it and push the group out of frame).
  if (S.id === 'line') {
    const lx = lineX(f);
    const c0 = { pos: [lx + 2, 4, 30], look: [lx - 6, 2.6, 4], fov: 54, roll: 0 };
    const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
    c0.pos = [c0.pos[0] + 0.18 * u, c0.pos[1] - 0.12 * u + 0.05 * Math.sin((f - S.a) * 0.09), c0.pos[2] - 0.1 * u];
    c0.look = [c0.look[0] + 0.05 * u, c0.look[1] - 0.2 * u, c0.look[2]];
    c0.flash = 0;
    return c0;
  }
  const K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // QC FIX (Dancing Plague, 3 Dec 2026): smootherstep glides have ~zero velocity at
  // the shot starts, and two shots froze there. Add a LINEAR drift (constant
  // velocity from frame 0 of the shot) plus a slow vertical sway to EVERY shot, so
  // the image never stops moving. Close-ups scale the drift down (S.drift).
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  c.pos = [c.pos[0] + 0.18 * d * u, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'prairie': return { focus: dist(C.pos, [0, 3, 0]), cinf: 0 };
    case 'classroom': return { focus: dist(C.pos, [60, 3, -30]), cinf: 8 };
    case 'cloudwall': return { focus: dist(C.pos, [0, 2, -8]), cinf: 0 };
    case 'thermometer': return { focus: dist(C.pos, [60, 3.8, 30.4]), cinf: 10 };
    case 'door': return { focus: dist(C.pos, [0, 3.2, 0]), cinf: 0 };
    case 'roofpeel': return { focus: dist(C.pos, [-60, 3, -30]), cinf: 6 };
    case 'minnie': return { focus: dist(C.pos, [-60.5, 3.4, -30.8]), cinf: 10 };
    case 'line': return { focus: dist(C.pos, [lineX(f) - 7, 2.6, 4]), cinf: 4 };
    case 'topdown': return { focus: dist(C.pos, [1, 2, -7]), cinf: 0 };
    case 'plainview': return { focus: dist(C.pos, [-25, 2.6, 2]), cinf: 6 };
    case 'sheetmusic': return { focus: dist(C.pos, [-60, 3.9, 27.5]), cinf: 10 };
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
  return { id: shotAt(f).id, light: S.light,
    doorK: S.id === 'door' ? doorK(f) : (['line', 'topdown', 'plainview'].includes(S.id) ? 1 : 0),
    roofLiftK: S.id === 'door' ? roofLiftK(f) : (['line', 'topdown', 'plainview'].includes(S.id) ? 1 : 0),
    roofK: S.id === 'roofpeel' || S.id === 'minnie' ? roofK(f) : 0,
    thermoK: S.id === 'thermometer' ? thermoK(f) : 0,
    frostK: S.id === 'thermometer' ? frostK(f) : 0,
    cloudK: S.id === 'cloudwall' ? cloudK(f) : (['door', 'line', 'topdown', 'plainview'].includes(S.id) ? 1 : 0),
    lineX: lineX(f), lineWalk: lineWalk(f),
    childWalk: childWalk(f),
    fillK: S.id === 'plainview' ? fillK(f) : 0,
    foamK: Math.sin(f * 0.15), waveK: Math.sin(f * 0.2),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
// The 13 pupils, in rotation so no two neighbours share a coat: varied coat
// colours, sizes 0.6-0.8, mixed hair. No names are verified for the children
// (fact pack) — they are never named, only counted.
const PUPILS = [
  ['child', 0.72], ['childR', 0.78], ['childG', 0.66], ['childB2', 0.75],
  ['childBr', 0.7], ['childY', 0.62], ['childP', 0.76], ['childO', 0.68],
  ['childGr', 0.74], ['child', 0.64], ['childR', 0.7], ['childG', 0.78],
  ['childB2', 0.66],
];
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'morning' ? '#fff0c8' : S.light === 'classroom' || S.light === 'parlor' ? '#ffe0b0' : S.light === 'thermo' ? '#ffe8c0' : '#d8e0e8';
  switch (S.id) {
    case 'prairie': {
      // One pupil walks east along the path in front of the schoolhouse.
      const w = W.childWalk;
      const id = idl(f, 11);
      out.push(R(T, 'childR', { seed: 11, walk: true, step: q(w.phase, 3), lift: 55,
        L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'calm',
        profile: true,
        headTilt: q(id.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [-6 + w.dist, DECK, 10], { tint, s: 0.75 }));
      break;
    }
    case 'classroom': {
      // Minnie at the blackboard (north wall), pointing; six pupils at desks.
      const idm = idl(f, 21);
      out.push(R(T, 'minnie', { seed: 21, L: 'hang', R: 'point', expr: 'calm',
        headTilt: q(idm.headTilt - 4, 1), bob: idm.bob, tilt: q(idm.tilt, 1), blink: blinkAt(f, 21) },
        [61.6, DECK, -33], { tint }));
      // Pupils stand behind their desks (the desk fronts hide the legs, so
      // they read as seated at their desks).
      const deskPupils = [
        [58, -30.2, 'child', 22, 0.72, 'belly'], [60, -30.2, 'childG', 23, 0.68, 'hang'],
        [62, -30.2, 'childB2', 24, 0.75, 'belly'], [58.5, -32.0, 'childR', 25, 0.7, 'hang'],
        [60.5, -32.0, 'childY', 26, 0.64, 'belly'], [62.5, -32.0, 'childP', 27, 0.72, 'hang'],
      ];
      deskPupils.forEach(([x, z, who, seed, s, arm]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: arm, R: arm === 'belly' ? 'belly' : 'hang', expr: 'calm',
          headTilt: q(id2.headTilt - 4, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, s }));
      });
      break;
    }
    case 'roofpeel': {
      // Minnie among the 13 huddled pupils as the roof peels off overhead.
      // Three staggered rows (x AND z) so all 13 read as DISTINCT figures,
      // not a blob: varied coats, sizes, postures, expressions.
      const idm = idl(f, 31);
      out.push(R(T, 'minnie', { seed: 31, L: 'hang', R: 'reach', lift: 0.15, expr: 'stern',
        headTilt: q(idm.headTilt - 6, 1), bob: idm.bob, tilt: q(idm.tilt + 4, 1), blink: blinkAt(f, 31) },
        [-60.5, DECK, -30.8], { tint }));
      const huddle = [
        // [x, z, pupilIdx, armL, armR, expr]
        [-62.6, -31.6, 0, 'cross', 'cross', 'shock'],
        [-61.4, -31.9, 1, 'belly', 'belly', 'sad'],
        [-60.2, -31.6, 2, 'cross', 'belly', 'tired'],
        [-59.0, -31.9, 3, 'temple', 'belly', 'shock'],
        [-57.8, -31.6, 4, 'belly', 'belly', 'sad'],
        [-62.0, -32.4, 5, 'cross', 'cross', 'sad'],
        [-60.8, -32.7, 6, 'belly', 'temple', 'tired'],
        [-59.6, -32.4, 7, 'cross', 'belly', 'shock'],
        [-58.4, -32.7, 8, 'belly', 'belly', 'sad'],
        [-62.4, -33.0, 9, 'temple', 'belly', 'tired'],
        [-61.2, -33.2, 10, 'cross', 'cross', 'sad'],
        [-60.0, -33.0, 11, 'belly', 'belly', 'shock'],
        [-58.8, -33.2, 12, 'cross', 'temple', 'tired'],
      ];
      huddle.forEach(([x, z, pi, armL, armR, expr], i) => {
        const [who, s] = PUPILS[pi];
        const seed = 41 + i;
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: armL, R: armR, expr,
          headTilt: q(id2.headTilt - 6 + (i % 3) * 3, 1), bob: id2.bob, tilt: q(id2.tilt + (i % 2 ? 3 : -3), 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, s }));
      });
      break;
    }
    case 'minnie': {
      // Close-up: Minnie's face, jaw set, hand stretched out toward the
      // children; three pupils behind her, out of focus.
      const idm = idl(f, 51);
      out.push(R(T, 'minnie', { seed: 51, L: 'hang', R: 'reach', lift: 0.15, expr: 'stern',
        headTilt: q(idm.headTilt - 6, 1), bob: idm.bob, tilt: q(idm.tilt + 3, 1), blink: blinkAt(f, 51) },
        [-60.5, DECK, -30.8], { tint }));
      [[-61.5, -31.6, 'child', 52, 0.72, 'sad'], [-60, -32.2, 'childG', 53, 0.68, 'shock'], [-59.5, -31.6, 'childB2', 54, 0.75, 'sad']].forEach(([x, z, who, seed, s, expr]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'belly', R: 'belly', expr,
          headTilt: q(id2.headTilt - 6, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, s }));
      });
      break;
    }
    case 'line': {
      // Minnie ahead, 13 pupils in a visible single-file LINE through the
      // whiteout — NOT a crowd cluster. The line runs diagonally: Minnie at
      // the head (east, closest to the camera), the pupils trailing
      // north-west behind her, ~1.05 m apart along x, 0.6 m of z per step
      // so the line recedes into the storm (the diagonal foreshortens the
      // ~16 m line to fit the narrow 9:16 frame). All in profile, walking
      // +x, snow-trudge lift.
      const w = W.lineWalk;
      const idm = idl(f, 61);
      out.push(R(T, 'minnie', { seed: 61, walk: true, step: q(w.phase, 3), lift: 55,
        L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'stern',
        profile: true,
        headTilt: q(idm.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(idm.tilt, 1), blink: blinkAt(f, 61) },
        [W.lineX, DECK, 7.5], { tint }));
      PUPILS.forEach(([who, s], i) => {
        const seed = 62 + i;
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + i * 0.13, 3), lift: 55,
          L: 'swing', R: 'swing', sw: q(Math.sin((w.phase + i * 0.13) * Math.PI * 2) * 0.6, 2), expr: i % 3 === 0 ? 'tired' : 'sad',
          profile: true,
          headTilt: q(id2.headTilt - 6, 1), bob: q(Math.abs(Math.sin((w.phase + i * 0.13) * Math.PI * 2)) * 0.05, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [W.lineX - (i + 1) * 1.05, DECK, 7.5 - (i + 1) * 0.6], { tint, s }));
      });
      break;
    }
    case 'plainview': {
      // The Plainview teacher stands ALONE, back to the camera, facing the
      // footprints that lead away north. No children shown in distress.
      const id2 = idl(f, 71);
      out.push(R(T, 'teacher2', { seed: 71, L: 'hang', R: 'hang', expr: 'sad',
        headTilt: q(id2.headTilt - 8, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 71) },
        [-25, DECK, 2], { tint, yaw: Math.PI }));
      break;
    }
    default:
      break;
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // No fx cards: snow, cloud wall and footprints are 3D in worldState.
  return [];
};
