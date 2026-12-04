// Shot plan for "Vasa — the warship that sank on her maiden voyage" — timed to voice.wav (34.85 s, 1046 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 80 words, ~138 wpm.
// DO NOT speed the voice up; the shots are built to the full 34.85 s.
// Timing: work/phrases.json (silence-align; no Whisper on this machine — word
// frames below are syllable-share estimates inside each phrase, good to ~±4 f).
// Phrases (frames): S1 0-62 | S2 72-173 | S3 182-209 | S4 217-259 | S5 278-376 |
// S6 388-450 | S7 460-511 | S8 527-553 | S9 560-607 | S10 626-659 | S11 674-693 |
// S12 708-749 | S13 763-794 | S14 820-886 | S15 896-955 | S16 971-1032 | tail 1033-1045.
// Cuts are at pauses or exact phrase starts, never mid-word.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
// Ship coordinates: the Vasa group sits at (shipX, 2 + sinkY, -8), long axis along x,
// bow east (+x), stern west (-x, gilded). Roll about the long axis = rotation.x:
// positive rotation.x leans the mast tops south (+z, toward the quay/camera).
// Deck men and mast clingers are placed through shipPoint() so they ride the roll.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1046, DECK = 2;
export const SHOTS = [
  { id: 'quay', a: 0, b: 71, light: 'harbour', drift: 1 },
  { id: 'sail', a: 72, b: 181, light: 'harbour', drift: 1 },
  { id: 'map', a: 182, b: 259, light: 'harbour', drift: 0.4 },
  { id: 'test', a: 260, b: 387, light: 'harbour', drift: 1 },
  { id: 'skid', a: 388, b: 459, light: 'harbour', drift: 0.25 },
  { id: 'lean', a: 460, b: 526, light: 'harbour', drift: 1 },
  { id: 'gunport', a: 527, b: 607, light: 'harbour', drift: 0.25 },
  { id: 'gust', a: 608, b: 707, light: 'gust', drift: 1 },
  { id: 'flood', a: 708, b: 794, light: 'gust', drift: 1 },
  { id: 'raise', a: 795, b: 886, light: 'harbour', drift: 1 },
  { id: 'museum', a: 887, b: 970, light: 'museum', drift: 1 },
  { id: 'stern', a: 971, b: 1045, light: 'stern', drift: 0.4 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// Word frames (syllable-share estimates inside each phrase):
// "On" f0-8 | "10" f8-18 | "August" f18-32 | "1628," f32-62 | "Sweden's" f72-92 |
// "flagship" f92-110 | "Vasa" f110-122 | "sank" f122-134 | "on" f134-140 | "her" f140-146 |
// "maiden" f146-158 | "voyage," f158-173 | "in" f182-186 | "calm" f186-194 |
// "weather," f194-209 | "just" f217-224 | "over" f224-232 | "a" f232-236 |
// "kilometre" f236-248 | "out." f248-259 | "In" f278-284 | "a" f284-288 |
// "stability" f288-306 | "test," f306-316 | "thirty" f316-328 | "men" f328-336 |
// "ran" f336-344 | "across" f344-356 | "her" f356-362 | "deck." f362-376 |
// "After" f388-398 | "three" f398-410 | "crossings" f410-428 | "the" f428-434 |
// "test" f434-442 | "stopped," f442-450 | "fearing" f460-472 | "she'd" f472-480 |
// "capsize" f480-492 | "at" f492-496 | "the" f496-500 | "quay." f500-511 |
// "She" f527-533 | "sailed" f533-543 | "anyway," f543-553 | "gunports" f560-574 |
// "open" f574-584 | "for" f584-590 | "a" f590-594 | "salute." f594-607 |
// "One" f626-632 | "gust" f632-642 | "heeled" f642-652 | "her;" f652-659 |
// "she" f674-680 | "recovered." f680-693 | "The" f708-714 | "next" f714-724 |
// "flooded" f724-736 | "her;" f736-749 | "about" f763-772 | "thirty" f772-784 |
// "died." f784-794 | "Raised" f820-834 | "after" f834-846 | "333" f846-864 |
// "years," f864-886 | "she" f896-902 | "draws" f902-912 | "a" f912-916 |
// "million" f916-928 | "visitors" f928-942 | "yearly:" f942-955 | "the" f971-977 |
// "ship" f977-986 | "that" f986-994 | "lasted" f994-1006 | "about" f1006-1016 |
// "twenty" f1016-1026 | "minutes." f1026-1032.
export const STING_F = 1026; // the kicker lands on "minutes."
export const JAM_F = STING_F; // main.js imports JAM_F

// ---------- lights ----------
export const LIGHTS = {
  // Stockholm harbour, calm August day: bright blue sky, warm sun, flat water
  harbour: { az: 140, el: 45, sky: '#8ab4d8', ground: '#7a8a5a', hemi: 1.15, sun: '#fff0c0', sunI: 2.4, fog: '#a8c0d0', fogNear: 60, fogFar: 600,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.22, shadowExt: 30 },
  // the two gust shots: the same day, a shade greyer and windier
  gust: { az: 160, el: 40, sky: '#7a9ab8', ground: '#6a7a5a', hemi: 1.1, sun: '#ffe8b0', sunI: 2.2, fog: '#9ab0c0', fogNear: 60, fogFar: 600,
    skyTop: '#4a6a94', skyHor: '#b8c8d8', sat: 1.05, waterDeep: '#2c5c7c', waterShal: '#4a9ab4', glint: '#d8ecf8', vig: 0.24, shadowExt: 30 },
  // the Vasa Museum hall: warm interior light, skylights above
  museum: { az: 150, el: 50, sky: '#5a4a34', ground: '#4a3a28', hemi: 1.1, sun: '#ffe0b0', sunI: 2.0, fog: '#7a6a4a', fogNear: 12, fogFar: 150,
    skyTop: '#3a2c20', skyHor: '#a87a48', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffe0b0', vig: 0.26, shadowExt: 12 },
  // the gilded stern, backlit: low sun from the east, behind the stern
  stern: { az: 80, el: 15, sky: '#6a5a44', ground: '#4a3a28', hemi: 1.3, sun: '#ffd890', sunI: 2.0, fog: '#8a7a54', fogNear: 12, fogFar: 150,
    skyTop: '#4a3a28', skyHor: '#c8a868', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd890', vig: 0.28, shadowExt: 12 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // the museum skylights breathe very slightly (never a still image)
  if (S.id === 'museum' || S.id === 'stern') L.hemi = L.hemi + 0.02 * Math.sin(f * 0.2 + 1);
  return L;
};

// ---------- ship transform ----------
// The Vasa group origin is at the waterline centre (shipX, 2 + sinkY, -8).
// Roll about the long (x) axis: positive rotation.x leans the mast tops south (+z).
// shipPoint maps a ship-local point (lx, ly above waterline, lz off centreline)
// to world coords under the current roll — actors ride the deck/masts with it.
export const shipX = (f) => {
  if (f < 72) return 0; // at anchor in shot 1
  if (f < 182) return lerp(-4, 4, smooth(ramp(f, 72, 181))); // warped along the waterfront in shot 2
  if (f < 527) return 4; // back at the quay for the test (shots 3-6)
  if (f < 608) return 4; // sails out in shot 7 (same anchorage)
  return 4; // she sank ~1 km out, but the set stays put — the camera sells the distance
};
export const heelK = (f) => {
  // shot 4: the deck tilts a little each way with the running men (±0.06 rad)
  if (f >= 260 && f <= 387) return 0.06 * Math.sin(2 * Math.PI * (f - 260) / 85);
  // shot 5: the deck is sharply tilted as the men skid to a halt
  if (f >= 388 && f <= 459) return lerp(0.06, 0.16, smooth(ramp(f, 388, 410)));
  // shot 6: the ship leans toward the quay
  if (f >= 460 && f <= 526) return 0.14;
  // shot 7: upright, guns run out for the salute
  if (f >= 527 && f <= 607) return 0.02;
  // shot 8: the first gust heels her to port, then she recovers (spring overshoot)
  if (f >= 608 && f <= 707) {
    const k1 = smooth(ramp(f, 626, 655)); // heel on "One gust heeled her"
    const k2 = smooth(ramp(f, 660, 700)); // recover on "she recovered"
    return lerp(0.02, 0.34, k1) * (1 - k2) + 0.02 * k2 + 0.03 * Math.sin((f - 660) * 0.25) * k2 * (1 - k2);
  }
  // shot 9: the second gust floods her — heel grows past the point of no return
  if (f >= 708 && f <= 794) return lerp(0.05, 0.75, smooth(ramp(f, 708, 762)));
  return 0.02;
};
export const sinkY = (f) => {
  if (f < 740) return 0;
  if (f <= 794) return lerp(0, -1.6, smooth(ramp(f, 740, 794))); // she goes down in shot 9; the masts stay above
  return -1.6;
};
export const shipPoint = (f, lx, ly, lz) => {
  const th = heelK(f), sy = sinkY(f), sx = shipX(f);
  const cy = ly * Math.cos(th) - lz * Math.sin(th);
  const cz = ly * Math.sin(th) + lz * Math.cos(th);
  return [sx + lx, 2 + sy + cy, -8 + cz];
};

// ---------- the stability test (shot 4) ----------
// 30 men run across the upper deck (port <-> starboard, along z). They ran as a
// group: one shared sine with small per-man phase offsets. Three crossings in the
// shot (period 85 f = 1.5 periods over 128 f). Deck local: x lanes -7.5..7.5,
// z amplitude 1.8 m about the centreline (deck is 4.6 m wide). Lanes -5.5..0.8:
// clear of the stern castle (local x < -5.8) and inside the test camera's frame.
const RUN_LANES = [];
for (let i = 0; i < 30; i++) RUN_LANES.push({ x: -5.5 + (i % 10) * 0.7, row: Math.floor(i / 10), ph: (i * 0.37) % 0.5 - 0.25, seed: 101 + i });
export const runPhase = (f) => 2 * Math.PI * (f - 260) / 85;
export const runZ = (f, lane) => 1.8 * Math.sin(runPhase(f) + lane.ph);
export const runStep = (f, lane) => ((f - 260) / 85 + lane.ph / (2 * Math.PI)) % 1;

// ---------- cameras ----------
// Stations (world coords, DECK=2): the harbour (0,2,-8) — quay z 0..16, water north,
// Södermalm bluffs z -55..-70; the cranes (60,2,-6); the museum hall (120,2,0).
// Interiors are 3-walled sets (open to the south where the camera sits) with floors
// extending under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the harbour: the Vasa at the quay, gilded stern glinting, calm sky.
  // The "10 August 1628" signpost stands in the foreground on the quay (shot 1 only).
  quay: [
    { f: 0, pos: [0, 7, 26], look: [1, 5, -8], fov: 56 },
    { f: 71, pos: [0, 6.8, 25.5], look: [1, 5, -8], fov: 55 },
  ],
  // medium, side tracking at water level: the Vasa glides along the waterfront
  // (warped from x -4 to +4); the camera tracks her (computed from shipX).
  // A small crowd waves from the quay.
  sail: [
    { f: 72, pos: [-20, 5, 14], look: [-3, 5, -8], fov: 54 },
    { f: 181, pos: [-12, 5, 14], look: [5, 5, -8], fov: 54 },
  ],
  // steep high angle on the chart table: the painted harbour map fills the frame,
  // a dotted route runs from the quay to the bluffs, "Just over 1 km" reads whole.
  // A sailor leans over the table, pointing. ~50 deg down, never true top-down.
  map: [
    { f: 182, pos: [-6, 8.5, 13], look: [-6, 2.9, 8.5], fov: 48 },
    { f: 259, pos: [-6, 8.3, 12.7], look: [-6, 2.9, 8.5], fov: 47 },
  ],
  // medium-wide, fixed from the fore mast: diagonally down the upper deck, thirty
  // men sprint rail to rail as the deck tilts each way. The camera sits by the fore
  // mast (local x 6) looking west along the deck so the lanes read in depth and the
  // tall stern castle stays at the far end, out of the sightline.
  test: [
    { f: 260, pos: [16, 8.5, 2], look: [0, 4.2, -8], fov: 52 },
    { f: 387, pos: [16, 7.9, 1.8], look: [0, 4.2, -8], fov: 51 },
  ],
  // close-up, low angle on the deck: two sailors skid to a halt on the tilted
  // deck; a bucket slides across the planks and a rope swings. The camera looks
  // over the south rail from the starboard quarter, 7 m back so both men fit
  // (the 9:16 frame is only 0.42x the distance wide). Ship is at shipX=4 here,
  // so the men (local x 0.5) stand at world x 4.5.
  skid: [
    { f: 388, pos: [12, 5.5, 2], look: [11.5, 4.2, -8.5], fov: 44 },
    { f: 459, pos: [12, 5.45, 1.9], look: [11.5, 4.2, -8.5], fov: 43 },
  ],
  // wide, low angle from the quay: the ship leans toward the quay; three sailors
  // in the foreground clap hands to their faces, Fleming and Hansson behind them.
  lean: [
    { f: 460, pos: [-1, 3.3, 12], look: [1, 3.4, -8], fov: 50 },
    { f: 526, pos: [-1, 3.25, 11.8], look: [1, 3.4, -8], fov: 49 },
  ],
  // extreme close-up on an open lower gunport: a bronze cannon run out, a puff of
  // salute smoke drifting up, the waterline just below the opening. The camera
  // sits 4 m off the hull's south side so the 0.7 m gunport fills the frame.
  // Ship is at shipX=4 here, so the hero gunport (local x 2) is at world x 6.
  gunport: [
    { f: 527, pos: [8.5, 3.2, -1], look: [6, 2.6, -5.7], fov: 38 },
    { f: 607, pos: [8.5, 3.15, -1.1], look: [6, 2.6, -5.7], fov: 37 },
  ],
  // high wide from the Södermalm bluffs: a gust drawn as pale streaks, the Vasa
  // leans to port, then swings back upright. Camera high on the bluffs, ~30 deg down.
  // Round L: lowered + pulled back (was y 16, z -38) so the deck tilt and mast
  // lean read against the quay/horizon at peak heel; fov widened to 60 so the
  // bow still fits — the round-D too-close camera cut the ship.
  gust: [
    { f: 608, pos: [6, 12, -42], look: [4, 3, -8], fov: 60 },
    { f: 707, pos: [6, 11.8, -41.5], look: [4, 3, -8], fov: 59 },
  ],
  // medium, water level: a stronger gust hits, water pours through the open
  // gunports as the ship tips, masts still above the surface; men cling to the
  // masts and small rowboats pull toward them.
  // Round L: camera raised + look raised (was y 7, look y 3) so the frame's
  // bottom edge rises off the empty quay cobbles; pulled in slightly so the
  // heeled ship, jets, clingers and rowboat fill the frame. Round L2: look
  // raised to 7 and fov widened to 58 so the fore/mizzen mast clingers clear
  // the top corners.
  flood: [
    { f: 708, pos: [11.5, 8, 12.5], look: [4.5, 7, -8], fov: 60 },
    { f: 794, pos: [11.5, 7.9, 12.3], look: [4.5, 7, -8], fov: 59 },
  ],
  // tilt-up on the raising: cranes lift a muddy, dripping hull out of the harbour.
  // The "333 years" signpost stands at the dockside (shot 10 only).
  raise: [
    { f: 795, pos: [60, 7, 12], look: [60, 4, -4], fov: 56 },
    { f: 886, pos: [60, 6.9, 11.8], look: [60, 4, -4], fov: 55 },
  ],
  // wide, high angle, slow push-in on the museum hall: the preserved hull on its
  // cradles, a line of visitors filing past along the rope barrier. The camera sits
  // back (z 20, outside the open south side) so the 8-visitor line reads across the frame.
  museum: [
    { f: 887, pos: [120, 8, 20], look: [120, 4.5, -2], fov: 56 },
    { f: 970, pos: [120, 7.8, 19.5], look: [120, 4.5, -2], fov: 55 },
  ],
  // close-up, low angle, backlit on the gilded stern sculptures, with small
  // visitor silhouettes looking up at them. Hold on the last words.
  // Round L: pulled back + look raised (was x 103, look y 4.7, fov 54) so the
  // whole transom, the bigger sculptures and both visitors fit; the west wall
  // is at x 102, so the camera cannot go further back than ~102.5.
  stern: [
    { f: 971, pos: [102.5, 2.8, -2], look: [110.5, 5.0, -2], fov: 58 },
    { f: 1045, pos: [102.5, 2.75, -2.2], look: [110.5, 5.0, -2], fov: 57 },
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
  // QC FIX (Dancing Plague, 3 Dec 2026): smootherstep glides have ~zero velocity at
  // the shot starts, and two shots froze there. Add a LINEAR drift (constant
  // velocity from frame 0 of the shot) plus a slow vertical sway to EVERY shot, so
  // the image never stops moving. Close-ups scale the drift down (S.drift).
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  c.pos = [c.pos[0] + 0.18 * d * u, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  // the sail camera tracks the ship exactly (computed from the same shipX the world uses)
  if (S.id === 'sail') {
    const sx = shipX(f);
    c.pos = [sx - 16, 5 - 0.12 * u + 0.05 * Math.sin((f - 72) * 0.09), 14 - 0.1 * u];
    c.look = [sx + 1, 5 - 0.2 * u, -8];
    c.fov = 54;
  }
  // impact kick: the kicker sting on "minutes." (f1026)
  const kicks = [{ f: STING_F, a: 0.03 }];
  for (const k of kicks) { const d2 = f - k.f; if (d2 >= 0 && d2 < 7) { const s = (d2 % 2 ? -1 : 1) * k.a * (1 - d2 / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // a small roll on the two gust shots: the camera itself feels the wind
  if (S.id === 'gust') c.roll = (c.roll || 0) + 2.5 * Math.sin((f - 608) * 0.08);
  if (S.id === 'flood') c.roll = (c.roll || 0) + 1.5 * Math.sin((f - 708) * 0.1);
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'quay': return { focus: dist(C.pos, [0, 5, -8]), cinf: 0 };
    case 'sail': return { focus: dist(C.pos, [shipX(f), 4.5, -8]), cinf: 0 };
    case 'map': return { focus: dist(C.pos, [-6, 2.9, 8.5]), cinf: 8 };
    case 'test': return { focus: dist(C.pos, [0, 4.2, -8]), cinf: 0 };
    case 'skid': return { focus: dist(C.pos, [11.5, 4.2, -8.5]), cinf: 10 };
    case 'lean': return { focus: dist(C.pos, [1, 3.5, 4.5]), cinf: 2 };
    case 'gunport': return { focus: dist(C.pos, [6, 2.7, -5.7]), cinf: 12 };
    case 'gust': return { focus: dist(C.pos, [4, 4, -8]), cinf: 0 };
    case 'flood': return { focus: dist(C.pos, [4, 3, -8]), cinf: 0 };
    case 'raise': return { focus: dist(C.pos, [60, 6, -4]), cinf: 0 };
    case 'museum': return { focus: dist(C.pos, [120, 4.5, -2]), cinf: 0 };
    case 'stern': return { focus: dist(C.pos, [110.5, 5.0, -2]), cinf: 10 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- rowboats (shot 9) ----------
// Two small boats pull toward the sinking ship from the quay (f708-794).
export const boatPos = (f, i) => {
  const k = smooth(ramp(f, 712, 790));
  if (i === 0) return [lerp(10, 5, k), 1.95, lerp(2, -2.5, k)]; // from the quay, east side
  return [lerp(-8, -4, k), 1.95, lerp(3, -3, k)]; // from the quay, west side
};

// ---------- museum visitors (shot 11) ----------
// Eight visitors file past the hull along the rope barrier (z 6.5, south of the
// barrier), walking west to east at 0.9 m/s from f887. Shared by worldAt (nothing)
// and actorsAt. They start spread x 110..128 so the line reads across the frame.
export const visitorX = (f, i) => 110 + i * 2.6 + (f - 887) * 0.03;

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  const sx = shipX(f), heel = heelK(f), sink = sinkY(f);
  // the sails billow: a slow scale pulse, stronger in the gust shots
  const billow = 1 + 0.03 * Math.sin(f * 0.18) + (S.id === 'gust' || S.id === 'flood' ? 0.05 * Math.sin(f * 0.5) : 0);
  // the salute smoke (shot 7): a puff at the hero gunport on "gunports" (f560),
  // drifting up and fading over ~45 frames
  const smokeK = f >= 560 && f <= 607 ? ramp(f, 560, 607) : 0;
  // the gust streaks (shot 8): pale streaks crossing the frame, fastest at the heel
  const gustK = S.id === 'gust' ? 0.5 + 0.5 * Math.sin((f - 608) * 0.12) : 0;
  // the flood (shot 9): water jets through the lower gunports grow with the heel.
  // Round L: fast fade-in (full by f720, the mid-jets representative) and a long
  // fade-out (to f790) so the jets stay visible across most of the shot.
  const floodK = S.id === 'flood' ? smooth(ramp(f, 712, 720)) * (1 - smooth(ramp(f, 755, 790))) : 0;
  // the raising (shot 10): the muddy hull rises out of the water on the crane cables
  const raiseK = S.id === 'raise' ? smooth(ramp(f, 820, 886)) : 0;
  // the harbour water shimmers (never a still image); the museum skylight glows
  const shimmerK = Math.sin(f * 0.11);
  // the bucket slides across the tilted deck in shot 5 (f395-430)
  const bucketK = S.id === 'skid' ? smooth(ramp(f, 395, 430)) : 0;
  // the deck rope swings in shot 5 (a pendulum, decaying)
  const ropeK = S.id === 'skid' ? Math.sin((f - 388) * 0.25) * Math.max(0, 1 - (f - 388) / 70) : 0;
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, shipX: sx, heel, sink, billow, smokeK, gustK, floodK, raiseK,
    shimmerK, bucketK, ropeK, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const CROWD = ['sailor', 'sailor2', 'sailor3', 'sailorF', 'sailor2', 'sailor', 'sailor3', 'sailorF'];

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'museum' || S.light === 'stern' ? '#ffe0b0' : S.light === 'gust' ? '#d8d8d0' : '#ffffff';
  switch (S.id) {
    case 'quay': {
      // A few stickmen stand on the quay watching the flagship at anchor.
      const spots = [[3, 5], [4, 6], [5, 5.5], [3.5, 7], [5.5, 6.5]]; // east of the signpost board
      spots.forEach(([x, z], i) => {
        const id = idl(f, 21 + i);
        out.push(R(T, CROWD[i % CROWD.length], { seed: 21 + i, L: 'hang', R: i % 2 ? 'wave' : 'hang', expr: i % 2 ? 'grin' : 'smile',
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 21 + i) },
          [x, DECK, z], { tint }));
      });
      break;
    }
    case 'sail': {
      // A small crowd waves from the quay as the Vasa glides past.
      const spots = [[-11, 2], [-9.7, 3], [-8.4, 2], [-7.1, 3], [-5.8, 2], [-4.5, 3], [-3.2, 2]];
      spots.forEach(([x, z], i) => {
        const id = idl(f, 31 + i);
        const wv = Math.sin(f * 0.5 + i) > 0;
        out.push(R(T, CROWD[i % CROWD.length], { seed: 31 + i, L: 'wave', R: wv ? 'wave' : 'hang', expr: 'grin', wv: f * 0.4,
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31 + i) },
          [x, DECK, z], { tint }));
      });
      break;
    }
    case 'map': {
      // One sailor leans over the chart table, pointing at the dotted route.
      const id = idl(f, 41);
      out.push(R(T, 'sailor', { seed: 41, L: 'hang', R: 'point', expr: 'calm',
        headTilt: q(id.headTilt + 8, 1), bob: id.bob, tilt: q(id.tilt + 3, 1), blink: blinkAt(f, 41) },
        [-7.2, DECK, 6.3], { tint }));
      break;
    }
    case 'test': {
      // Thirty men sprint rail to rail across the upper deck; the deck tilts each way.
      // Positions ride the ship roll through shipPoint (deck local ly=1.8).
      for (const lane of RUN_LANES) {
        const z = runZ(f, lane), step = runStep(f, lane);
        const id = idl(f, lane.seed);
        const pos = shipPoint(f, lane.x, 1.8, z);
        const dir = Math.cos(runPhase(f) + lane.ph) > 0 ? 1 : -1; // running port or starboard
        out.push(R(T, CROWD[lane.seed % CROWD.length], { seed: lane.seed, walk: true, step: q(step, 3),
          L: 'swing', R: 'swing', sw: q(Math.sin(step * Math.PI * 2) * 0.8, 2),
          expr: f > 340 ? 'shock' : 'nervous',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * step) + id.bob, 3),
          tilt: q(id.tilt + dir * 4, 1), blink: blinkAt(f, lane.seed) },
          pos, { tint }));
      }
      break;
    }
    case 'skid': {
      // Two sailors skid to a halt on the sharply tilted deck (feet sliding, arms out).
      for (const [i, lz] of [[0, -0.8], [1, 0.8]]) {
        const id = idl(f, 51 + i);
        const pos = shipPoint(f, 8.5 - i * 2, 1.8, lz); // fore deck, 2 m apart so they read side by side from the south
        out.push(R(T, i ? 'sailor2' : 'sailor', { seed: 51 + i, walk: true, step: q(0.5, 2),
          L: 'up', R: 'up', expr: 'shock',
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt - 8, 1), blink: blinkAt(f, 51 + i) },
          pos, { tint }));
      }
      break;
    }
    case 'lean': {
      // Three sailors in the foreground clap hands to their faces; Fleming and
      // Hansson stand behind them, watching the leaning ship.
      const front = [[-0.8, 4.5], [0.1, 4.5], [0.9, 5]];
      front.forEach(([x, z], i) => {
        const id = idl(f, 61 + i);
        out.push(R(T, CROWD[i], { seed: 61 + i, L: 'cheek', R: 'cheek', expr: 'shock',
          headTilt: q(id.headTilt - 8, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61 + i) },
          [x, DECK, z], { tint }));
      });
      const idA = idl(f, 71), idC = idl(f, 72);
      out.push(R(T, 'admiral', { seed: 71, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(idA.headTilt - 6, 1), bob: idA.bob, tilt: q(idA.tilt, 1), blink: blinkAt(f, 71) },
        [-0.3, DECK, 4], { tint }));
      out.push(R(T, 'captain', { seed: 72, L: 'hang', R: 'hang', expr: 'nervous',
        headTilt: q(idC.headTilt - 6, 1), bob: idC.bob, tilt: q(idC.tilt, 1), blink: blinkAt(f, 72) },
        [0.6, DECK, 4], { tint }));
      break;
    }
    case 'gunport': {
      // Nobody on screen: the open gunport, the run-out cannon and the salute smoke tell it.
      break;
    }
    case 'gust': {
      // Nobody on screen: the gust streaks, the billowing sails and the heeling ship tell it.
      break;
    }
    case 'flood': {
      // Three men cling to the masts as the ship goes down; two rowboats pull
      // toward them with two rowers each. Mast clingers ride the ship roll.
      // Mast tops (ship-local): main (0, 12), fore (6, 10.5), mizzen (-6, 9).
      // Clingers stand a little below the tops so their feet stay on the mast.
      const clingers = [[0, 10.5, 'sailor'], [6, 9, 'sailor2'], [-6, 7.5, 'sailor3']];
      clingers.forEach(([lx, ly, who], i) => {
        const id = idl(f, 81 + i);
        const pos = shipPoint(f, lx, ly, 0);
        out.push(R(T, who, { seed: 81 + i, L: 'up', R: 'up', expr: 'shock',
          headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 81 + i) },
          pos, { tint }));
      });
      for (let b = 0; b < 2; b++) {
        const bp = boatPos(f, b);
        for (let r = 0; r < 2; r++) {
          const id = idl(f, 91 + b * 2 + r);
          out.push(R(T, r ? 'sailor2' : 'sailor', { seed: 91 + b * 2 + r, L: 'swing', R: 'swing',
            sw: q(Math.sin(f * 0.3 + b + r) * 0.8, 2), expr: 'nervous',
            headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 91 + b * 2 + r) },
            [bp[0] - 0.5 + r, bp[1] + 0.1, bp[2]], { tint, s: 0.9 }));
        }
      }
      break;
    }
    case 'raise': {
      // Nobody on screen: the cranes, the cables and the muddy hull tell it.
      break;
    }
    case 'museum': {
      // Eight visitors file past the preserved hull along the rope barrier.
      const kinds = ['visitor', 'visitor2', 'visitorF', 'visitor3', 'visitor', 'visitor2', 'visitorF', 'visitor'];
      kinds.forEach((who, i) => {
        const id = idl(f, 121 + i);
        const x = visitorX(f, i);
        const step = ((f - 887) * 0.03 / 1.6 + i * 0.13) % 1; // one step per 1.6 m at 0.9 m/s
        out.push(R(T, who, { seed: 121 + i, walk: true, step: q(step, 3), L: 'swing', R: 'swing',
          sw: q(Math.sin(step * Math.PI * 2) * 0.8, 2), expr: i % 3 === 0 ? 'smile' : 'calm',
          headTilt: q(id.headTilt - 4, 1), bob: q(0.04 * Math.cos(4 * Math.PI * step) + id.bob, 3),
          tilt: q(id.tilt, 1), blink: blinkAt(f, 121 + i) },
          [x, DECK, 6.5], { tint }));
      });
      break;
    }
    case 'stern': {
      // Two visitor silhouettes look up at the gilded stern sculptures, standing
      // close under the stern (near the camera axis so both stay in frame).
      // Round L: moved 2.5 m west of the transom face (was x 110.5-111, flush
      // with the face at x 111, so the second visitor was half-hidden behind it).
      for (let i = 0; i < 2; i++) {
        const id = idl(f, 131 + i);
        out.push(R(T, i ? 'visitor2' : 'visitor', { seed: 131 + i, L: 'hang', R: 'hang', expr: 'calm',
          headTilt: q(id.headTilt - 12, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 131 + i) },
          [108.5, DECK, -2.5 + i * 1.5], { tint: '#4a4a55' }));
      }
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  // Smoke, gust streaks and flood jets are 3D billboards in worldState.
  return [];
};
