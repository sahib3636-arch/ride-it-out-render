// Shot plan for "The General Slocum / Captain William Van Schaick" — timed to voice.wav
// (31.62 s, 949 frames). Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts,
// one take. 79 words, ~150 wpm. DO NOT speed the voice up; the shots are built
// to the full 31.62 s. Timing: whisper_words.json (Whisper word timestamps).
// Word frames (Whisper, exact): "On" f0 | "Wednesday," f7 | "15" f28 | "June" f34 |
// "1904," f52 | "the" f94 | "steamer" f98 | "General" f112 | "Slocum" f121 |
// "left" f142 | "Manhattan" f150 | "with" f161 | "a" f176 | "church" f178 |
// "picnic," f184 | "mostly" f205 | "women" f213 | "and" f223 | "children." f227 |
// "At" f260 | "about" f265 | "10" f269 | "a" f278 | ".m.," f284 | "fire" f298 |
// "began" f304 | "in" f314 | "the" f323 | "lamproom." f325 | "The" f358 |
// "crew" f361 | "had" f367 | "never" f373 | "drilled." f379 | "The" f407 |
// "hoses" f409 | "burst." f417 | "The" f450 | "lifeboats" f451 | "were" f464 |
// "tied" f470 | "fast." f476 | "The" f512 | "life" f513 | "preserver's" f517 |
// "cork" f535 | "had" f544 | "turned" f552 | "to" f560 | "dust." f565 |
// "Captain" f597 | "Van" f608 | "Sheik" f615 (Whisper mis-hears Schaick) |
// "raced" f625 | "for" f638 | "North" f643 | "Brother" f649 | "Island," f658 |
// "and" f676 | "the" f682 | "wind" f684 | "fanned" f689 | "the" f704 |
// "flames." f709 | "An" f742 | "estimated" f745 | "1" f754 | ",021" f767 |
// "people" f780 | "died." f802 | "Only" f815 | "the" f842 | "captain" f847 |
// "went" f855 | "to" f864 | "prison." f868 | "Little" f898 | "Germany" f902 |
// "never" f910 | "recovered." f925 | tail 935-948 (0.43 s hold on the street).
// Cuts are at word starts (or in pauses), never mid-word. Every shot >= 60 f
// (min 62 f, S5). Deviations from the Arena 30 s list (see PLAN.md):
// - S1/S2 split sentence 1 at "the" (f94): S1 is the hook wide with the date text,
//   S2 is the deck tracking shot over the rest of sentence 1.
// - S7/S8 split sentence 7 at "and" (f676): S7 is the map over "Captain Van Schaick
//   raced for North Brother Island,", S8 is the burning ship over "and the wind
//   fanned the flames."
// - S11 is 67 f, NOT 1 s: the S10/S11 boundary sits in the pause after "prison."
//   (f882; "Little" starts f898) so the kicker shot is >= 60 f — the gate's fix.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above. S7 uses a 3D steamer model on
// the map, not cards. S9's hull is a 3D beached model, not a card.
// Characters are flat 2D stick figures (bean head, dot eyes, thick outline) in a
// painted 3D world — Captain Van Schaick, 66, in a navy uniform; 1904 crew,
// picnickers, mothers and children in Sunday clothes. All named persons deceased
// (fact pack, living-person check 8 Dec 2026: Van Schaick d. 8 Dec 1927 — CLEAR).
// Stations (world coords, DECK=2): the East River + pier + steamer at the origin;
// the Lamp Room interior at (60, DECK, -30); the preserver deck corner at
// (60, DECK, 30); the chart map at (0, DECK, -60); the island shore at
// (-60, DECK, -30); the prison cell at (-60, DECK, 30); the Little Germany
// street at (120, DECK, 30).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 949, DECK = 2;
export const SHOTS = [
  { id: 'pier', a: 0, b: 93, light: 'morning', drift: 1 },
  { id: 'deck', a: 94, b: 259, light: 'morning', drift: 1 },
  { id: 'lamproom', a: 260, b: 357, light: 'lamproom', drift: 0.4 },
  { id: 'crew', a: 358, b: 449, light: 'fireDeck', drift: 0.6 },
  { id: 'lifeboats', a: 450, b: 511, light: 'fireDeck', drift: 0.5 },
  { id: 'dust', a: 512, b: 596, light: 'closeup', drift: 0.4 },
  { id: 'map', a: 597, b: 676, light: 'map', drift: 0.5 },
  { id: 'burningship', a: 677, b: 741, light: 'fireDay', drift: 1 },
  { id: 'grounded', a: 742, b: 814, light: 'shoreDay', drift: 0.8 },
  { id: 'prison', a: 815, b: 881, light: 'cell', drift: 0.4 },
  { id: 'street', a: 882, b: 948, light: 'street', drift: 0.6 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 925; // the kicker lands on "recovered." — a quiet hold on the empty street
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // bright June morning over the East River, 1904
  morning: { az: 200, el: 50, sky: '#7ab0d8', ground: '#c9c2b0', hemi: 1.8, sun: '#fff0c8', sunI: 2.0, fog: '#c8d8e8', fogNear: 50, fogFar: 300,
    skyTop: '#4a90c8', skyHor: '#d8e8f0', sat: 1.05, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.22, shadowExt: 60 },
  // warm orange deck light once the fire has taken hold
  fireDeck: { az: 200, el: 45, sky: '#c8a888', ground: '#8a7a68', hemi: 1.6, sun: '#ffb060', sunI: 1.8, fog: '#d8b898', fogNear: 20, fogFar: 150,
    skyTop: '#7a6a58', skyHor: '#e8c8a0', sat: 1.0, waterDeep: '#4a5a68', waterShal: '#7a8a92', glint: '#ffe0b0', vig: 0.28, shadowExt: 40 },
  // dim warm Lamp Room interior, lit by the growing flame
  lamproom: { az: 140, el: 50, sky: '#5a4a38', ground: '#4a3a28', hemi: 1.4, sun: '#ffb060', sunI: 1.6, fog: '#5a4a38', fogNear: 6, fogFar: 40,
    skyTop: '#2a2018', skyHor: '#7a5a40', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffb060', vig: 0.3, shadowExt: 10 },
  // warm close-up light for the life-preserver shot
  closeup: { az: 140, el: 50, sky: '#6a5a48', ground: '#5a4a38', hemi: 1.5, sun: '#ffe0b0', sunI: 1.8, fog: '#6a5a48', fogNear: 8, fogFar: 60,
    skyTop: '#3a2a20', skyHor: '#8a6a48', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // bright chart light for the map shot — skyHor blue, not cream: the top of
  // the frame looks past the table to the horizon and must read as sky (round A)
  map: { az: 200, el: 60, sky: '#d8e0e8', ground: '#c8b898', hemi: 2.0, sun: '#fff8e0', sunI: 1.6, fog: '#d8d0c0', fogNear: 30, fogFar: 200,
    skyTop: '#6a90b8', skyHor: '#c8d8e8', sat: 1.0, waterDeep: '#3a6a8a', waterShal: '#6a9ab8', glint: '#ffffff', vig: 0.2, shadowExt: 50 },
  // orange-tinged daylight for the burning ship at full speed
  fireDay: { az: 200, el: 45, sky: '#b89878', ground: '#8a7a68', hemi: 1.7, sun: '#ff9a40', sunI: 1.9, fog: '#c8a888', fogNear: 25, fogFar: 180,
    skyTop: '#6a5a48', skyHor: '#e8b898', sat: 1.0, waterDeep: '#3a4a58', waterShal: '#6a7a82', glint: '#ffd0a0', vig: 0.26, shadowExt: 50 },
  // clear daylight on the island shore after the fire
  shoreDay: { az: 200, el: 50, sky: '#8aa8c8', ground: '#b8a888', hemi: 1.8, sun: '#ffe8c0', sunI: 1.8, fog: '#c8d8e8', fogNear: 30, fogFar: 200,
    skyTop: '#5a80a8', skyHor: '#d8e8e8', sat: 1.0, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.24, shadowExt: 50 },
  // cold dim prison cell, one shaft of light from the high window.
  // hemi 1.4: round B's floor was nearly black.
  cell: { az: 160, el: 40, sky: '#4a4a52', ground: '#3a3630', hemi: 1.4, sun: '#c8c8d8', sunI: 1.4, fog: '#4a4a52', fogNear: 6, fogFar: 40,
    skyTop: '#2a2a30', skyHor: '#5a5a62', sat: 0.95, waterDeep: '#2a3a44', waterShal: '#4a5a62', glint: '#c8c8d8', vig: 0.32, shadowExt: 10 },
  // late-afternoon golden light on the empty Little Germany street
  street: { az: 220, el: 35, sky: '#c8a878', ground: '#9a8a72', hemi: 1.5, sun: '#ffb060', sunI: 1.7, fog: '#d8b898', fogNear: 25, fogFar: 150,
    skyTop: '#8a7a68', skyHor: '#e8c898', sat: 1.0, waterDeep: '#3a4a58', waterShal: '#6a7a82', glint: '#ffe0b0', vig: 0.28, shadowExt: 40 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress values ----------
// flameK: the Lamp Room flame creeps up from the straw (S3, f260-357).
// burstK: the rotten hose bursts and sprays sideways (S4, f407-425, then steady).
// dustK: pale cork dust spills from the split life preserver (S6, f535-596).
// mapShipK: the little burning steamer streaks along the chart route (S7, f597-676).
// shipX: the burning steamer speeds +x along the river (S8, f677-741).
// bowK: the old captain bows his head in his cell (S10, f815-881).
// leafK: a single leaf drifts across the empty street (S11, f882-948).
// deckWalk: the picnickers' walk along the deck (S2, f94-259).
export const flameK = (f) => smooth(ramp(f, 260, 357));
export const burstK = (f) => smooth(ramp(f, 407, 425));
export const dustK = (f) => smooth(ramp(f, 535, 596));
export const mapShipK = (f) => smooth(ramp(f, 597, 676));
export const shipX = (f) => lerp(-28, 10, ramp(f, 677, 741));
export const bowK = (f) => smooth(ramp(f, 815, 881));
export const leafK = (f) => smooth(ramp(f, 882, 948));
export const deckWalk = (f) => walk(f, 94, 0.5, 0.8);
export const deckX = (f) => lerp(-13, -5, ramp(f, 94, 259));

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // wide from the pier: the steamer docked broadside, picnickers waving.
  // Closer still (z 14.5): round B left a third of the frame empty river.
  pier: [
    { f: 0, pos: [1.5, 4.6, 14.5], look: [0, 3.6, -5], fov: 54 },
    { f: 93, pos: [1.5, 4.55, 14.4], look: [0, 3.6, -5], fov: 53 },
  ],
  // on the deck, tracking along the south walkway past the picnickers.
  // HIGH camera (y 11.5) looking down: the sightline from y 11.5 clears the
  // lifeboat tops (~y 4.7) to the walkers' FEET — round F: at y 7.5 the boats
  // hid everyone below the shoulders and the children entirely. Computed
  // from deckX in camAt.
  deck: [
    { f: 94, pos: [-13, 11.5, 3.0], look: [-5, 3.5, -3.4], fov: 56 },
    { f: 259, pos: [-5, 11.45, 3.0], look: [3, 3.5, -3.4], fov: 55 },
  ],
  // close-up inside the Lamp Room: the straw pile + flame fill the frame.
  // Round B's framing was the best (round C moved too close and the flames
  // were cut at the left edge, the smoke a grey wash).
  lamproom: [
    { f: 260, pos: [60, 3.8, -26.8], look: [59.0, 3.0, -31.8], fov: 55 },
    { f: 357, pos: [60, 3.75, -26.9], look: [59.0, 3.0, -31.8], fov: 54 },
  ],
  // medium, eye level on the forward deck: the frozen crew + the burst hose.
  // Shot from the BOW side (camera east of the crew): round B shot over the
  // lifeboat at x 8 and only the crew's heads showed above it. Pulled back
  // (round C was too close: the nearest crewman filled the frame and the
  // fourth was cut at the right edge).
  crew: [
    { f: 358, pos: [14.5, 5.5, 2.5], look: [10, 4.2, -3.5], fov: 52 },
    { f: 449, pos: [14.5, 5.45, 2.4], look: [10, 4.2, -3.5], fov: 51 },
  ],
  // low angle up the rail: the lashed lifeboats + the straining crewman.
  // Round F: the crew now stands IN THE GAP between the boats at x 0 and
  // x 4 (crewman x 2.0, watchers 2.7/3.3) so no boat hides them, and the
  // camera is higher/closer and aimed at them, clear of the paddle box.
  lifeboats: [
    { f: 450, pos: [-2, 5.4, 2.5], look: [3.0, 4.2, -3.0], fov: 56 },
    { f: 511, pos: [-2, 5.35, 2.4], look: [3.0, 4.2, -3.0], fov: 55 },
  ],
  // extreme close-up: mother + child + the splitting preserver fill the frame.
  // Higher and steeper (round B: the preserver overlapped the child's face
  // in projection) — the extra down-angle separates chest from face.
  // Look x 60.0 (round C: the mother's head was cut at the left edge).
  dust: [
    { f: 512, pos: [60, 4.0, 33.5], look: [60.0, 2.85, 30.2], fov: 36 },
    { f: 596, pos: [60, 3.95, 33.4], look: [60.0, 2.85, 30.2], fov: 35 },
  ],
  // steep high angle (~61 deg down) over the chart, camera OVER the map:
  // the table fills the frame. Backed off slightly from round C (y 20, z -50)
  // so the island label fits the narrow portrait frame (round C cut the R).
  map: [
    { f: 597, pos: [0, 20, -50], look: [2, 2, -60], fov: 51 },
    { f: 676, pos: [0, 19.9, -50.1], look: [2, 2, -60], fov: 50 },
  ],
  // wide tracking from the south bank, riding the burning ship.
  // Computed from shipX in camAt.
  burningship: [
    { f: 677, pos: [-42, 6, 8], look: [-28, 4, -5], fov: 54 },
    { f: 741, pos: [-4, 5.9, 8], look: [10, 4, -5], fov: 53 },
  ],
  // wide high angle over the island shore: the beached blackened hull, the
  // tugs, the survivors being helped onto the beach.
  grounded: [
    { f: 742, pos: [-46, 13, -8], look: [-60, 3, -25], fov: 54 },
    { f: 814, pos: [-46, 12.9, -8.1], look: [-60, 3, -25], fov: 53 },
  ],
  // medium, static, through the cell bars: the old captain on his cot.
  // Camera slightly higher/further back so his torso shows above the cot
  // (round A: only his head cleared the mattress).
  prison: [
    { f: 815, pos: [-60, 3.8, 34.2], look: [-60.3, 3.2, 28.5], fov: 50 },
    { f: 881, pos: [-60, 3.75, 34.1], look: [-60.3, 3.2, 28.5], fov: 49 },
  ],
  // wide, slow push-in down the empty Little Germany street. DIAGONAL view
  // (round A: a straight-on shot put the church wall flat across the frame
  // and hid the houses) — the north houses line the left, the church closes
  // the street, the child's hat lies in the road.
  street: [
    { f: 882, pos: [106, 5.2, 27], look: [128, 3.6, 30.5], fov: 56 },
    { f: 948, pos: [107.5, 5.1, 27.2], look: [128, 3.6, 30.5], fov: 55 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  // the deck camera rides deckX exactly (deckX is linear; the smootherstep
  // keys would lag it and push the group out of frame).
  if (S.id === 'deck') {
    const dx = deckX(f);
    const c0 = { pos: [dx, 11.5, 3.0], look: [dx + 8, 3.5, -3.4], fov: 56, roll: 0 };
    const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
    c0.pos = [c0.pos[0] + 0.18 * u, c0.pos[1] - 0.12 * u + 0.05 * Math.sin((f - S.a) * 0.09), c0.pos[2] - 0.1 * u];
    c0.look = [c0.look[0] + 0.05 * u, c0.look[1] - 0.2 * u, c0.look[2]];
    c0.flash = 0;
    return c0;
  }
  // the burning-ship camera rides shipX exactly.
  if (S.id === 'burningship') {
    const sx = shipX(f);
    const c0 = { pos: [sx - 11, 5.0, 6], look: [sx + 2, 4.0, -5], fov: 54, roll: 0 };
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
    case 'pier': return { focus: dist(C.pos, [0, 4, -5]), cinf: 0 };
    case 'deck': return { focus: dist(C.pos, [deckX(f) + 4, 4.2, -3.2]), cinf: 6 };
    case 'lamproom': return { focus: dist(C.pos, [59.0, 3.0, -31.8]), cinf: 10 };
    case 'crew': return { focus: dist(C.pos, [10, 4.2, -3.5]), cinf: 6 };
    case 'lifeboats': return { focus: dist(C.pos, [3, 4.2, -3.0]), cinf: 8 };
    case 'dust': return { focus: dist(C.pos, [60.0, 2.85, 30.2]), cinf: 10 };
    case 'map': return { focus: dist(C.pos, [2, 2, -60]), cinf: 0 };
    case 'burningship': return { focus: dist(C.pos, [shipX(f), 4, -5]), cinf: 0 };
    case 'grounded': return { focus: dist(C.pos, [-60, 3, -25]), cinf: 0 };
    case 'prison': return { focus: dist(C.pos, [-60.3, 3, 28.5]), cinf: 4 };
    case 'street': return { focus: dist(C.pos, [120, 3.4, 30]), cinf: 0 };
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
    flameK: S.id === 'lamproom' ? flameK(f) : 0,
    burstK: S.id === 'crew' ? burstK(f) : 0,
    dustK: S.id === 'dust' ? dustK(f) : 0,
    mapShipK: S.id === 'map' ? mapShipK(f) : 0,
    shipX: shipX(f),
    bowK: S.id === 'prison' ? bowK(f) : 0,
    leafK: S.id === 'street' ? leafK(f) : 0,
    deckWalk: deckWalk(f), deckX: deckX(f),
    foamK: Math.sin(f * 0.15), waveK: Math.sin(f * 0.2),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
// The picnickers, in rotation so no two neighbours share a coat: varied 1904
// Sunday clothes, children of mixed sizes. No names are verified for the
// passengers (fact pack) — they are never named, only counted.
const PASSENGERS = [
  ['picnicM', 1.0], ['picnicF', 1.0], ['mother', 1.0], ['child1904', 0.68],
  ['child1904R', 0.72], ['picnicM2', 1.0], ['picnicF2', 1.0], ['child1904G', 0.64],
  ['mother2', 1.0], ['child1904B', 0.7], ['picnicM', 1.0], ['child1904R', 0.66],
];
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'morning' ? '#fff0c8' : S.light === 'fireDeck' || S.light === 'fireDay' ? '#ffb060' : S.light === 'lamproom' || S.light === 'closeup' ? '#ffe0b0' : S.light === 'street' ? '#ffb060' : S.light === 'cell' ? '#c8c8d8' : '#e8e0d0';
  switch (S.id) {
    case 'pier': {
      // Four picnickers on the pier, waving at the steamer. Near the pier's
      // south edge (z 2.8), tightened so all four fit (round C: the leftmost
      // was cut at the frame edge).
      const pierFolk = [
        [-2.6, 'picnicM', 11, 'wave', 'calm', 1.0],
        [-0.8, 'picnicF', 12, 'wave', 'calm', 1.0],
        [1.2, 'child1904', 13, 'wave', 'calm', 0.68],
        [3.0, 'mother', 14, 'wave', 'calm', 1.0],
      ];
      pierFolk.forEach(([x, who, seed, arm, expr, s]) => {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: arm, expr, wv: f * 0.2,
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, 2.8], { tint, s }));
      });
      break;
    }
    case 'deck': {
      // ~12 picnickers in a loose line along the south walkway, walking
      // slowly +x as the camera tracks past them. Two children wave.
      // Spacing 1.0 m (round F: 1.45 m spread the line over 16 m, so only
      // ~7 fit the portrait frame; 1.15 m still left the last two cut at
      // the right edge — 1.0 m fits all 12).
      const w = W.deckWalk;
      PASSENGERS.forEach(([who, s], i) => {
        const seed = 21 + i;
        const id = idl(f, seed);
        const px = -9 + i * 1.0 + w.dist;
        const waving = who.startsWith('child') && i % 4 === 1;
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + i * 0.11, 3), lift: 55,
          L: waving ? 'wave' : 'swing', R: 'swing', sw: q(Math.sin((w.phase + i * 0.11) * Math.PI * 2) * 0.6, 2),
          expr: 'calm', profile: true, wv: f * 0.2,
          headTilt: q(id.headTilt - 4, 1), bob: q(Math.abs(Math.sin((w.phase + i * 0.11) * Math.PI * 2)) * 0.05, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [px, 3.4, -3.6 + (i % 3) * 0.35 - 0.35], { tint, s }));
      });
      break;
    }
    case 'crew': {
      // Four crew frozen on the forward deck (the BOW deck, x 9.2-11.2 —
      // clear of the lifeboats); one holds the limp hose, one points at the
      // flames. They flinch as the hose bursts (f407).
      const crewPos = [
        [9.2, 'reach', 'shock', 31], [9.9, 'point', 'shock', 32],
        [10.6, 'hang', 'sad', 33], [11.2, 'hang', 'shock', 34],
      ];
      crewPos.forEach(([x, arm, expr, seed]) => {
        const id = idl(f, seed);
        const flinch = W.burstK > 0 ? Math.sin(f * 0.8) * 2 * W.burstK : 0;
        out.push(R(T, 'crewman', { seed, L: 'hang', R: arm, expr, lift: 0.15,
          headTilt: q(id.headTilt - 6 + flinch, 1), bob: id.bob, tilt: q(id.tilt + flinch, 1), blink: blinkAt(f, seed) },
          [x, 3.4, -3.5], { tint }));
      });
      break;
    }
    case 'lifeboats': {
      // One crewman strains at the lashed rope; two crew watch behind him.
      // Round F: the crew stands IN THE GAP between the boats at x 0 and
      // x 4 (the old x 3.6/5.2/6.0 put all three directly behind the boat
      // at x 4, so only heads showed). Spread 0.9 m apart so the watchers
      // do not hide behind the crewman (round F first pass: they bunched).
      const id = idl(f, 41);
      out.push(R(T, 'crewman', { seed: 41, L: 'reach', R: 'reach', lift: 0.15, expr: 'strain',
        headTilt: q(id.headTilt - 8, 1), bob: q(Math.abs(Math.sin(f * 0.35)) * 0.02, 3), tilt: q(id.tilt + 8, 1), blink: blinkAt(f, 41) },
        [1.8, 3.4, -2.9], { tint }));
      [[2.7, 42, 'sad'], [3.6, 43, 'sad']].forEach(([x, seed, expr]) => {
        const id2 = idl(f, seed);
        out.push(R(T, 'crewman', { seed, L: 'hang', R: 'hang', expr,
          headTilt: q(id2.headTilt - 6, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, 3.4, -3.4], { tint }));
      });
      break;
    }
    case 'dust': {
      // The mother buckles the canvas preserver onto the child; the canvas
      // splits and pale dust spills. Mother kneels — the deck rail in front
      // of her hides her lower legs, so she reads as kneeling.
      const idm = idl(f, 51);
      out.push(R(T, 'mother', { seed: 51, L: 'belly', R: 'belly', expr: 'sad',
        headTilt: q(idm.headTilt - 8, 1), bob: idm.bob, tilt: q(idm.tilt + 6, 1), blink: blinkAt(f, 51) },
        [59.7, 2, 30.4], { tint }));
      const idc = idl(f, 52);
      out.push(R(T, 'child1904', { seed: 52, L: 'hang', R: 'hang', expr: 'shock',
        headTilt: q(idc.headTilt - 6, 1), bob: idc.bob, tilt: q(idc.tilt, 1), blink: blinkAt(f, 52) },
        [60.3, 2, 30.0], { tint, s: 0.62 }));
      break;
    }
    case 'burningship': {
      // Two crew silhouettes near the wheelhouse of the racing, burning ship,
      // close to the look centre (round B: at the stern they were out of the
      // narrow portrait frame). They read from the waist up behind the boat.
      const sx = W.shipX;
      [[sx - 1, 61, 'shock'], [sx - 1.8, 62, 'sad']].forEach(([x, seed, expr]) => {
        const id = idl(f, seed);
        out.push(R(T, 'crewman', { seed, L: 'hang', R: 'point', expr,
          headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, 3.4, -3.2], { tint }));
      });
      break;
    }
    case 'grounded': {
      // Survivors helped onto the beach by two rescuers; one survivor wades.
      const idr = idl(f, 71);
      out.push(R(T, 'rescuer', { seed: 71, L: 'reach', R: 'reach', lift: 0.15, expr: 'calm',
        headTilt: q(idr.headTilt - 4, 1), bob: idr.bob, tilt: q(idr.tilt, 1), blink: blinkAt(f, 71) },
        [-58.5, DECK, -18.5], { tint }));
      const idr2 = idl(f, 72);
      out.push(R(T, 'rescuer', { seed: 72, L: 'hang', R: 'reach', lift: 0.15, expr: 'calm',
        headTilt: q(idr2.headTilt - 4, 1), bob: idr2.bob, tilt: q(idr2.tilt, 1), blink: blinkAt(f, 72) },
        [-61.5, DECK, -19.5], { tint }));
      [[-59.5, 'child1904', 73, 0.66, 'sad'], [-60.5, 'picnicF', 74, 1.0, 'sad'], [-57.5, 'picnicM', 75, 1.0, 'tired']].forEach(([x, who, seed, s, expr]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr,
          headTilt: q(id2.headTilt - 6, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, -18.8], { tint, s }));
      });
      break;
    }
    case 'prison': {
      // The old captain sits on his cot behind the bars, in the ANGULAR
      // middle of the gap between the bars at -60.55 and -60.00. Round F:
      // x -60.28 was dead centre in world x, but the bars sit 2.4 m in
      // front of him, so in projection the -60.00 bar fell on the right
      // edge of his face; x -60.50 centres his head between the bars as
      // the camera sees them (clearance ~2.2 deg each side).
      const id = idl(f, 81);
      out.push(R(T, 'vanschaick', { seed: 81, L: 'hang', R: 'hang', expr: 'sad',
        headTilt: q(id.headTilt - 8 - W.bowK * 10, 1), bob: id.bob, tilt: q(id.tilt + W.bowK * 4, 1), blink: blinkAt(f, 81) },
        [-60.50, 1.7, 28.6], { tint }));
      break;
    }
    default:
      break;
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // No fx cards: fire, smoke, dust, wind streaks and the leaf are 3D in worldState.
  return [];
};
