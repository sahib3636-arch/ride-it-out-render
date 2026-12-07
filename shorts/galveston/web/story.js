// Shot plan for "Galveston Hurricane / Isaac Cline" — timed to voice.wav
// (35.42 s, 1063 frames). Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts,
// one take. 79 words, ~134 wpm. DO NOT speed the voice up; the shots are built
// to the full 35.42 s. Timing: whisper_words.json (Whisper word timestamps).
// Word frames (Whisper, exact): "On" f0-5 | "8" f5-13 | "September" f13-24 |
// "1900," f24-47 | "Galveston's" f60-80 | "weatherman" f80-95 | "watched" f95-102 |
// "the" f102-112 | "sea" f112-119 | "come" f119-129 | "for" f129-138 | "his" f138-143 |
// "own" f143-151 | "house." f151-161 | "Isaac" f185-197 | "Cline," f197-206 |
// "38," f215-224 | "had" f239-244 | "written" f244-250 | "no" f250-260 |
// "cyclone" f260-279 | "could" f279-284 | "materially" f284-298 | "injure" f298-314 |
// "the" f314-323 | "city." f323-330 | "That" f353-362 | "morning" f362-371 |
// "he" f371-379 | "drove" f379-384 | "a" f384-388 | "horse" f388-394 | "cart" f394-403 |
// "along" f403-410 | "the" f410-416 | "beach," f416-427 | "warning" f433-442 |
// "people" f442-451 | "toward" f451-461 | "higher" f461-469 | "ground." f469-481 |
// "That" f508-512 | "evening," f512-520 | "water" f530-538 | "rose" f538-547 |
// "four" f547-558 | "feet" f558-570 | "in" f570-575 | "seconds" f575-586 |
// "at" f586-596 | "his" f596-601 | "stilt" f601-607 | "house." f607-616 |
// "Around" f644-649 | "8:30," f649-670 | "it" f683-685 | "collapsed." f685-692 |
// "Of" f722-723 | "about" f723-728 | "fifty" f728-736 | "inside," f736-748 |
// "eighteen" f763-769 | "survived." f769-790 | "His" f790-821 | "pregnant" f821-830 |
// "wife," f830-840 | "Cora," f847-856 | "drowned." f862-866 | "At" f897-900 |
// "least" f900-904 | "6,000" f904-942 | "died." f942-965 | "Galveston" f966-979 |
// "built" f979-985 | "the" f985-992 | "17-foot" f992-1011 | "seawall" f1011-1026 |
// "he'd" f1026-1036 | "opposed." f1036-1046 | tail 1047-1062 (0.53 s hold on the seawall).
// Cuts are at word starts or pauses, never mid-word. Every shot >= 60 f (min 62 f, S6).
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// Characters are flat 2D stick figures (bean head, dot eyes, thick outline) in a
// painted 3D world — Cline in a 1900 dark suit + tie + spectacles, his three
// daughters small (s 0.55, unnamed — the fact pack names no daughters). All named
// persons deceased (fact pack, living-person check 7 Dec 2026).
// Stations (world coords, DECK=2): the city (x -45..45, z -35..15, sea north);
// the office interior (x 60-76, z -8..4); the topo island (centre (-70,-52),
// dark sea x -130..-30, z -80..-20); the beach (x 55..125, z 10..40, sea z -2..12);
// the stilt house at (-70,20), platform y 5; the night sea (same dark sea as topo);
// the seawall (x -40..40, z -30..10, wall along z -26).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1063, DECK = 2;
export const SHOTS = [
  { id: 'city', a: 0, b: 94, light: 'stormDay', drift: 1 },
  { id: 'office', a: 95, b: 184, light: 'office', drift: 0.4 },
  { id: 'desk', a: 185, b: 278, light: 'office', drift: 0.25 },
  { id: 'topo', a: 279, b: 352, light: 'stormTop', drift: 0.5 },
  { id: 'beach', a: 353, b: 507, light: 'stormDay', drift: 1 },
  { id: 'street', a: 508, b: 569, light: 'stormDark', drift: 1 },
  { id: 'stilthouse', a: 570, b: 643, light: 'dusk', drift: 0.5 },
  { id: 'interior', a: 644, b: 721, light: 'interiorNight', drift: 0.4 },
  { id: 'collapse', a: 722, b: 789, light: 'nightStorm', drift: 1 },
  { id: 'nightwater', a: 790, b: 896, light: 'nightSea', drift: 0.5 },
  { id: 'plank', a: 897, b: 965, light: 'nightSea', drift: 0.4 },
  { id: 'seawall', a: 966, b: 1062, light: 'dayClear', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 1046; // the kicker lands on "opposed." — a quiet hold on the seawall
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // grey-green storm day over the flat island city and the beach
  stormDay: { az: 200, el: 45, sky: '#5a6a5e', ground: '#6a6a58', hemi: 1.7, sun: '#d8dcc8', sunI: 1.4, fog: '#7a8a7a', fogNear: 30, fogFar: 220,
    skyTop: '#4a5a52', skyHor: '#8a9a88', sat: 0.95, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#c8dcd0', vig: 0.28, shadowExt: 40 },
  // warm lamplit office interior (shots 2, 3)
  office: { az: 140, el: 45, sky: '#4a4038', ground: '#3a3028', hemi: 1.2, sun: '#ffe0b0', sunI: 1.6, fog: '#5a4a3a', fogNear: 8, fogFar: 60,
    skyTop: '#2a241e', skyHor: '#6a5a48', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // grey storm from above (the topo island, shot 4)
  stormTop: { az: 200, el: 60, sky: '#3a4448', ground: '#4a4a42', hemi: 1.8, sun: '#c8ccd0', sunI: 1.2, fog: '#5a6468', fogNear: 40, fogFar: 260,
    skyTop: '#2a3238', skyHor: '#6a7478', sat: 0.9, waterDeep: '#2a4a44', waterShal: '#4a6a58', glint: '#c8d8d8', vig: 0.26, shadowExt: 40 },
  // dark storm street (shot 6)
  stormDark: { az: 200, el: 30, sky: '#2a3238', ground: '#3a3a34', hemi: 1.4, sun: '#a8b8c0', sunI: 1.0, fog: '#4a5458', fogNear: 20, fogFar: 160,
    skyTop: '#1e242e', skyHor: '#4a5a64', sat: 0.9, waterDeep: '#1e2e34', waterShal: '#3a5a58', glint: '#b8c8d0', vig: 0.3, shadowExt: 30 },
  // purple-grey dusk at the stilt house (shot 7)
  dusk: { az: 250, el: 15, sky: '#5a4a58', ground: '#4a4038', hemi: 1.6, sun: '#e8a878', sunI: 1.8, fog: '#7a6a72', fogNear: 30, fogFar: 200,
    skyTop: '#2a2438', skyHor: '#c88868', sat: 1.0, waterDeep: '#1e2832', waterShal: '#3a4a58', glint: '#e8c8a0', vig: 0.28, shadowExt: 30 },
  // dark interior lit by one lamp (shot 8)
  interiorNight: { az: 140, el: 45, sky: '#241c18', ground: '#2a2018', hemi: 1.0, sun: '#ffb060', sunI: 1.4, fog: '#3a2c20', fogNear: 6, fogFar: 40,
    skyTop: '#181210', skyHor: '#4a3828', sat: 1.0, waterDeep: '#1e2832', waterShal: '#3a4a58', glint: '#ffb060', vig: 0.3, shadowExt: 10 },
  // black night storm (shot 9, the collapse)
  nightStorm: { az: 200, el: 40, sky: '#141a24', ground: '#1e2028', hemi: 1.1, sun: '#b8c4d8', sunI: 0.7, fog: '#242c38', fogNear: 20, fogFar: 160,
    skyTop: '#0e1220', skyHor: '#2a3444', sat: 0.9, waterDeep: '#0e1a24', waterShal: '#1e3238', glint: '#c8d8e8', vig: 0.32, shadowExt: 30 },
  // dark night sea, moonlit (shots 10, 11)
  nightSea: { az: 200, el: 50, sky: '#10141f', ground: '#1a1e28', hemi: 2.0, sun: '#d8e0f0', sunI: 1.6, fog: '#1e2632', fogNear: 25, fogFar: 200,
    skyTop: '#0a0e1a', skyHor: '#2a3648', sat: 0.9, waterDeep: '#1c3038', waterShal: '#2a4a58', glint: '#d8e8f8', vig: 0.3, shadowExt: 40 },
  // bright daylight over the debris field and the seawall (shot 12)
  dayClear: { az: 200, el: 55, sky: '#7ab0d8', ground: '#c9b078', hemi: 1.8, sun: '#fff0c8', sunI: 2.2, fog: '#a8c8d8', fogNear: 40, fogFar: 300,
    skyTop: '#4a90c8', skyHor: '#c8e0e8', sat: 1.05, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.22, shadowExt: 40 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress values ----------
// swirlK: the storm swirl drifts toward the island (f279-320) then bounces off (f320-352).
// cartX: the horse cart travels east along the beach (f353-507). waterK: the interior
// water line jumps upward on "collapsed" (f670-692). tiltK: the stilt house shudders
// at the end of shot 7. collapseK: the house tilts and breaks apart (f730-780).
export const swirlX = (f) => f < 320 ? lerp(-95, -72, ramp(f, 279, 320)) : lerp(-72, -88, ramp(f, 320, 352));
export const swirlRot = (f) => (f - 279) * 0.06;
export const cartX = (f) => lerp(78, 100, ramp(f, 353, 507));
export const cartWalk = (f) => walk(f, 353, 4.3, 0.9);
export const beachWalk = (f) => walk(f, 353, 0.8, 0.7);
export const beachWalkZ = (f) => lerp(24, 30, ramp(f, 353, 507));
export const beachWalkZ2 = (f) => lerp(25, 27, ramp(f, 353, 507)); // the townsfolk walk inland (+z) — kept near the cart's lane so they stay in frame
export const streetWalk = (f) => walk(f, 508, 0.9, 0.7);
export const streetWalkZ = (f) => lerp(-4, 3, ramp(f, 508, 569));
export const waterK = (f) => smooth(ramp(f, 670, 692));
export const tiltK = (f) => smooth(ramp(f, 620, 643));
export const collapseK = (f) => smooth(ramp(f, 730, 780));

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  city: [
    { f: 0, pos: [30, 14, 30], look: [-10, 2, -25], fov: 55 },
    { f: 94, pos: [30, 13.9, 29.9], look: [-10, 2, -25], fov: 54 },
  ],
  // FIX ROUND (Galveston S2): pulled back and raised so the desk and the red
  // rug fall out of / below the frame; the window fills the frame and Cline
  // (left third, in profile) looks out at the sea + stilt house beyond it.
  office: [
    { f: 95, pos: [68, 3.7, -1.5], look: [68, 3.85, -6.5], fov: 42 }, // ROUND 4: camera north again (z -1.0 -> -1.5) — from z -1.0 the desk's far edge was still a brown corner at the bottom-right; from z -1.5 it is 27.5 deg below, out of the 20 deg frame. Cline moved east (x 67.2 -> 67.6) so he stays in frame from the nearer camera
    { f: 184, pos: [68, 3.7, -0.4], look: [68, 3.55, -6.5], fov: 42 },
  ],
  // close on Cline writing at the desk; barometer + weather map on the wall behind.
  // The camera looks slightly UP so the "ISAAC CLINE, 38" board on the lintel
  // (fixed at (69, 4.7, -7.85)) sits inside the frame.
  // FIX ROUND (Galveston S3): pulled back and widened (fov 56) so the
  // barometer (west wall) and the weather map (east wall) both fit; the floor
  // band is dressed with papers / a wastebasket / books (world_gv.inc).
  desk: [
    { f: 185, pos: [69.5, 3.6, 5.5], look: [68.5, 3.0, -5.5], fov: 60 }, // ROUND 2: pulled back (z 4.5 -> 5.5) + widened (fov 56 -> 60) — the barometer, map and name board were all cut at the frame edges
    { f: 278, pos: [69.5, 3.55, 4.4], look: [68.5, 3.0, -5.5], fov: 56 },
  ],
  // steep high angle over the island (~50 deg down), never true top-down
  topo: [
    { f: 279, pos: [-70, 22, -30], look: [-70, 2, -50], fov: 50 },
    { f: 352, pos: [-70, 21.5, -30.5], look: [-70, 2, -50], fov: 49 },
  ],
  // tracking side-on: the camera rides with the cart — computed from cartX
  // in camAt (the static keys would lag the linear cartX under smootherstep)
  beach: [
    { f: 353, pos: [77, 4.5, 42], look: [79.2, 3.2, 22], fov: 56 },
    { f: 507, pos: [99, 4.5, 42], look: [101.2, 3.2, 22], fov: 56 },
  ],
  // FIX ROUND (Galveston S6): centred on x 0 (the walkers were centred on
  // x -2 and the north-row house at x -9 was cut at the left edge — the x 0
  // house is now the one in frame, the x -9 house out of frame entirely).
  street: [
    { f: 508, pos: [0, 6, 7], look: [0, 2.2, -14], fov: 58 },
    { f: 569, pos: [0, 5.9, 6.9], look: [0, 2.2, -14], fov: 57 },
  ],
  // low angle on the stilt house from the south, water at its stilts
  // FIX ROUND (Galveston S7): pulled back and widened so the roof fits fully
  // and the lamp post + curb at the street corner read.
  stilthouse: [
    { f: 570, pos: [-70, 5.4, 42], look: [-69, 5.5, 16], fov: 56 },
    { f: 643, pos: [-70, 5.35, 41.9], look: [-69, 5.5, 16], fov: 56 },
  ],
  // inside the room, looking at the north wall + the water line
  // FIX ROUND (Galveston S8): lowered so the foreground table (moved west,
  // shrunk, dressed) no longer fills the bottom 40% as empty brown; the
  // flood plane fills the lower frame and the water line sits at eye level.
  interior: [
    { f: 644, pos: [-67.5, 7.5, 27], look: [-70, 5.0, 15], fov: 58 }, // ROUND 2: higher (y 5.9 -> 7.5) so the flood surface reads as a broad band, not an edge-on sliver; moved east (x -70 -> -67.5) so the STAIRS — the real foreground obstruction, not the table — leave the frame; the water line now sits behind the figures' chests
    { f: 721, pos: [-67.5, 7.45, 26.9], look: [-70, 5.0, 15], fov: 57 },
  ],
  // wide on the house breaking apart in black waves
  // FIX ROUND (Galveston S9): pulled back and widened (fov 60) so the roof's
  // east end fits; the three figures are on the steps, larger (s 0.6).
  collapse: [
    { f: 722, pos: [-70, 8, 44], look: [-69.5, 5, 18], fov: 60 },
    { f: 789, pos: [-70, 7.9, 43.9], look: [-69.5, 5, 18], fov: 60 },
  ],
  // steep high angle over the night water (~50 deg down)
  nightwater: [
    { f: 790, pos: [-70, 14, -28], look: [-70, 4, -52], fov: 48 },
    { f: 896, pos: [-70, 13.5, -28.5], look: [-70, 4, -52], fov: 47 },
  ],
  // close-up, low: Cline + three girls on the plank
  plank: [
    { f: 897, pos: [-98, 3.6, -44], look: [-98, 2.9, -52], fov: 44 },
    { f: 965, pos: [-98, 3.55, -44.1], look: [-98, 2.9, -52], fov: 43 },
  ],
  // slow push-in on the seawall + tiny Cline
  // FIX ROUND (Galveston S12): high camera looking down over the wall so a
  // wide band of sea + horizon shows beyond it (a low camera hides the flat
  // sea behind the 5.2 m wall); the buttresses are moved inward (world_gv.inc).
  seawall: [
    { f: 966, pos: [0, 15, -6], look: [0, 4.5, -35], fov: 48 },
    { f: 1062, pos: [0, 14, -2], look: [0, 4.5, -35], fov: 48 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  // the beach camera rides the cart exactly (cartX is linear; the smootherstep
  // keys would lag it by up to 2 m mid-shot and push the horse out of frame)
  if (S.id === 'beach') {
    const cx = cartX(f);
    // FIX ROUND (Galveston S5): lower + closer + tighter (fov 52) so the rig
    // fills the frame instead of a thin middle band; the beach is dressed
    // with dunes / grass / debris / gulls / clouds (world_gv.inc).
    const c0 = { pos: [cx - 1, 3.4, 38], look: [cx + 1.0, 2.6, 24], fov: 60, roll: 0 }; // ROUND 4: look cx+1.2 -> cx+1.0, fov 58 -> 60 — the third townsfolk's card edge was still 0.075 m past the frame; the wider frame + the townsfolk pulled in to cartX+4.7 gives a 0.2 m margin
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
    case 'city': return { focus: dist(C.pos, [-8, 4, -20]), cinf: 0 };
    case 'office': return { focus: dist(C.pos, [68, 3.2, -5.5]), cinf: 8 };
    case 'desk': return { focus: dist(C.pos, [69.5, 3, -3.5]), cinf: 10 };
    case 'topo': return { focus: dist(C.pos, [-70, 2, -50]), cinf: 0 };
    case 'beach': return { focus: dist(C.pos, [cartX(f) + 1.2, 2.8, 24]), cinf: 6 };
    case 'street': return { focus: dist(C.pos, [0, 3, -10]), cinf: 0 };
    case 'stilthouse': return { focus: dist(C.pos, [-70, 5.5, 20]), cinf: 6 };
    case 'interior': return { focus: dist(C.pos, [-70, 6.2, 18]), cinf: 8 };
    case 'collapse': return { focus: dist(C.pos, [-70, 5, 20]), cinf: 0 };
    case 'nightwater': return { focus: dist(C.pos, [-70, 2, -50]), cinf: 0 };
    case 'plank': return { focus: dist(C.pos, [-98, 2.9, -52]), cinf: 10 };
    case 'seawall': return { focus: dist(C.pos, [0, 5, -26]), cinf: 0 };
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
    swirlX: S.id === 'topo' ? swirlX(f) : -95,
    swirlRot: S.id === 'topo' ? swirlRot(f) : 0,
    cartX: cartX(f), cartWalk: cartWalk(f),
    beachWalk: beachWalk(f), beachWalkZ: beachWalkZ(f), beachWalkZ2: beachWalkZ2(f),
    streetWalk: streetWalk(f), streetWalkZ: streetWalkZ(f),
    waterK: S.id === 'interior' ? waterK(f) : 0,
    tiltK: S.id === 'stilthouse' ? tiltK(f) : 0,
    collapseK: S.id === 'collapse' ? collapseK(f) : 0,
    foamK: Math.sin(f * 0.15), waveK: Math.sin(f * 0.2),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
// FIX ROUND (Galveston S10): lying figures on planks — a separate draw path
// (T.lieFront draws the figure horizontal on the canvas; a card cannot be
// pitched, so rotating the card cannot lie a figure down).
const RL = (T, who, o, pos, extra = {}) => ({ key: 'lie' + who + JSON.stringify(o), draw: (p) => T.lieFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'stormDay' ? '#d8dcd0' : S.light === 'office' ? '#ffe0b0' : S.light === 'stormTop' ? '#c8ccd0' : S.light === 'stormDark' ? '#a8b8c0' : S.light === 'dusk' ? '#e8c8b0' : S.light === 'interiorNight' ? '#ffb060' : S.light === 'nightStorm' ? '#b8c4d8' : S.light === 'nightSea' ? '#c8d4e8' : '#ffffff';
  switch (S.id) {
    case 'office': {
      // FIX ROUND (Galveston S2): Cline in PROFILE at the window's left third,
      // pointing right toward the stilt house beyond the glass (romanFront
      // dispatches to profileFront on opts.profile). The flat green backdrop
      // is replaced by a painted sea view (world_gv.inc).
      const id = idl(f, 21);
      const stress = f >= 95 && f <= 161 ? 1 : 0;
      out.push(R(T, 'cline', { seed: 21, profile: true, L: 'hang', R: 'point', expr: 'shock',
        headTilt: q(id.headTilt - 6 + stress * 2, 1), bob: 0, tilt: 0, blink: blinkAt(f, 21) },
        [67.6, DECK, -5.5], { tint })); // ROUND 4: x 67.2 -> 67.6 — the nearer S2 camera pushed him to the frame's left edge; 0.4 m east keeps him at 5.7 deg left
      break;
    }
    case 'desk': {
      // Cline seated at the desk, writing his claim. The pen hand bobs as he writes.
      // FIX ROUND (Galveston S3): R 'write' — the hand rests on the desk with
      // a pen on the paper (the old 'reach' hand sat at head height).
      const id = idl(f, 22);
      out.push(R(T, 'cline', { seed: 22, L: 'hang', R: 'write', expr: 'calm',
        headTilt: q(id.headTilt - 8, 1), bob: q(id.bob + 0.004 * Math.sin(f * 0.5), 3), tilt: q(id.tilt + 6, 1), blink: blinkAt(f, 22) },
        [69.5, DECK - 0.5, -3.2], { tint }));
      break;
    }
    case 'beach': {
      // Cline rides the cart: left hand on the reins, right arm waving at the
      // people ahead. The wave (wv) swings as he warns them (f433-481).
      const id = idl(f, 23);
      out.push(R(T, 'cline', { seed: 23, L: 'belly', R: 'wave', wv: q(Math.sin(f * 0.3) * 1.2, 2), expr: 'stern',
        headTilt: q(id.headTilt - 4, 1), bob: q(id.bob + 0.01 * Math.abs(Math.sin(W.cartWalk.phase * Math.PI * 2)), 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 23) },
        [W.cartX - 0.3, DECK + 0.85, 24], { tint, blob: false }));
      // Three townsfolk ahead of the cart, walking inland (+z) away from the sea.
      const w = W.beachWalk;
      [['townM', 31, 0], ['townF', 32, 0.6], ['townM2', 33, 1.0]].forEach(([who, seed, dx]) => { // ROUND 6: group pulled toward the cart (base +3.5 -> +3.0) + tighter spread (0/0.7/1.3 -> 0/0.6/1.0) — the frame's right edge is at ~cartX+4.9, not +5.2, so the third at +4.8 was still cut
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + (seed === 32 ? 0.5 : seed === 33 ? 0.25 : 0), 3), lift: 60,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.7, 2), expr: 'shock',
          headTilt: q(id2.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [W.cartX + 3.0 + dx, DECK, W.beachWalkZ2 + dx * 0.5], { tint })); // ROUND 6: base +3.5 -> +3.0 — the townsfolk group sat too far right for the frame
      });
      // FIX ROUND (Galveston S5): two more townsfolk ahead, small in the
      // background at the water's edge, walking inland — "more townsfolk ahead"
      // without widening the side-on frame (a fourth foreground figure cannot fit).
      const bgZ = lerp(13, 19, ramp(f, 353, 507));
      [['townM2', 34, 1.0], ['crowdF', 35, 4.0]].forEach(([who, seed, dx]) => { // ROUND 5: background second dx 5.0 -> 4.0 — at cartX+5.0 her body was cut by the frame edge (frame ends ~cartX+5.2 at the rig's depth)
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + 0.3, 3), lift: 55,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'shock',
          headTilt: q(id2.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [W.cartX + dx, DECK, bgZ + (dx > 2 ? 2 : 0)], { tint, s: 0.8 }));
      });
      break;
    }
    case 'street': {
      // Four townsfolk walk inland (+z), away from the waves, through the thin
      // sheet of water on the street.
      const w = W.streetWalk;
      [[-2, 'townM', 41, 0], [-0.7, 'townF', 42, 1], [0.7, 'townM2', 43, 2], [2, 'crowdF', 44, 3]].forEach(([x, who, seed, i]) => { // FIX ROUND (Galveston S6): centred on the look axis (x 0), not x -2 — the group was 2 m west of it
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + i * 0.25, 3), lift: 55,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'shock',
          headTilt: q(id2.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, W.streetWalkZ - 5 + i * 0.4], { tint }));
      });
      break;
    }
    case 'interior': {
      // Six figures shelter inside the stilt house, standing in the rising water.
      // They shift and bob as the water rises and the room shudders.
      const spots = [[-71.8, 'townM', 51, 'shock'], [-71.1, 'townF', 52, 'shock'], [-70.4, 'townM2', 53, 'strain'], [-69.7, 'crowdM', 54, 'shock'], [-69.0, 'crowdF', 55, 'sad'], [-68.4, 'child', 56, 'shock']]; // ROUND 3: spread wider (0.7 m apart, was 0.6) — from the east camera the figures foreshortened into a clump
      spots.forEach(([x, who, seed, expr]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr,
          headTilt: q(id2.headTilt - 6, 1), bob: q(id2.bob + W.waterK * 0.01 * Math.sin(f * 0.3 + seed), 3), tilt: q(id2.tilt + W.waterK * 4, 1), blink: blinkAt(f, seed) },
          [x, 5.0, 18.0 + (seed % 3) * 0.8], { tint, blob: false }));
      });
      break;
    }
    case 'collapse': {
      // FIX ROUND (Galveston S9): three LARGER figures (s 0.6) standing ON the
      // steps in front of the house — one per step, staggered x — not tiny
      // figures hidden behind planks in the water. Step i's surface is at
      // world y 5.0 - 0.55i - 0.6*collapseK, z 22.7 + 0.45i.
      const k = W.collapseK;
      const spots = [[-70.6, 'townM', 61, 1], [-70, 'townF', 62, 2], [-69.4, 'townM2', 63, 3]];
      spots.forEach(([x, who, seed, i]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'belly', R: 'belly', expr: 'shock',
          headTilt: q(id2.headTilt, 1), bob: q(0.02 * Math.sin(f * 0.4 + seed), 3), tilt: q(6 * Math.sin(f * 0.25 + seed), 1), blink: blinkAt(f, seed) },
          [x, 5.0 - 0.55 * i - 0.6 * k, 22.7 + 0.45 * i], { tint, blob: false, s: 0.7 })); // ROUND 2: s 0.6 -> 0.7 — the step figures read but were small
      });
      break;
    }
    case 'nightwater': {
      // FIX ROUND (Galveston S10): five figures LYING FLAT on dedicated planks
      // (lieFront draws them horizontal on the canvas — a standing card on the
      // water read as figures standing ON the water). s 1.3 so the 1.6 m figure
      // fits the 1.35 m card width; y follows the planks' swell (phase 0.5).
      const plankY = 2.2 + 0.06 * Math.sin(f * 0.3 + 0.5);
      const spots = [[-74, -50, 'townM', 71], [-70, -55, 'townF', 72], [-66, -51, 'townM2', 73], [-72, -57, 'crowdM', 74], [-68, -59, 'crowdF', 75]];
      spots.forEach(([x, z, who, seed]) => {
        const id2 = idl(f, seed);
        out.push(RL(T, who, { seed, expr: 'sad',
          headTilt: q(id2.headTilt, 1), blink: blinkAt(f, seed) },
          [x, plankY - 1.15, z], { tint, blob: false, shadow: false, s: 1.3 }));
      });
      break;
    }
    case 'plank': {
      // Cline + his three daughters cling to a plank. He looks back at the empty water.
      // The cards ride the same swell as the plank (plankGroup y = baseY + 0.08*sin(f*0.25)).
      const plankY = 2.375 + 0.08 * Math.sin(f * 0.25);
      const id = idl(f, 81);
      out.push(R(T, 'cline', { seed: 81, L: 'belly', R: 'belly', expr: 'sad',
        headTilt: q(id.headTilt - 10, 1), bob: q(0.015 * Math.sin(f * 0.3), 3), tilt: q(id.tilt - 4, 1), blink: blinkAt(f, 81) },
        [-99.0, plankY, -52.0], { tint, blob: false }));
      const girls = [['girl1', 82, -98.2, -51.6], ['girl2', 83, -97.4, -52.2], ['girl3', 84, -98.6, -52.5]];
      girls.forEach(([who, seed, x, z]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'belly', R: 'belly', expr: 'sad',
          headTilt: q(id2.headTilt - 4, 1), bob: q(0.015 * Math.sin(f * 0.3 + seed), 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, plankY, z], { tint, blob: false, s: 0.55 }));
      });
      break;
    }
    case 'seawall': {
      // Tiny Cline stands at the foot of the new seawall.
      const id = idl(f, 91);
      out.push(R(T, 'cline', { seed: 91, L: 'hang', R: 'hang', expr: 'calm',
        headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 91) },
        [0, DECK, -20], { tint })); // ROUND 2: x 3 -> 0 — Cline sat off-centre at the bottom-right; he is small by design ("tiny Cline") but centred now
      break;
    }
    default:
      break;
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // No fx cards: rain, waves, foam and smoke are 3D in worldState.
  return [];
};
