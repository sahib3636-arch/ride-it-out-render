// Shot plan for "SS Sultana — Captain J. Cass Mason, the boat that carried too many"
// Timed to voice.wav (35.43 s, 1063 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, ~134 wpm.
// DO NOT speed the voice up; the shots are built to the full 35.43 s.
// Timing: work/PLAN.md (Whisper word timestamps from
// ~/workspace/ride-it-out/shorts/sultana/whisper_words.json, ground truth).
// Phrases (frames): S1 0-85 | S2 110-164 | S3 194-326 | S4 326-359 | S5 410-519 |
// S6 542-632 | S7 656-682 | S8 703-746 | S9 762-790 | S10 790-895 | S11 923-931 |
// S12 967-980 | S13 999-1054 | tail 1054-1062.
// Cuts are at phrase starts, word starts or pauses, never mid-word. Every shot >= 60 f.
// DEVIATION (PLAN.md): the model's 30.0 s list did not fit the real phrase
// boundaries — shot 7 takes the pause + "Mason pressed on upriver." (71 f);
// shot 8 takes "About seven miles north of Memphis," (60 f); shot 9 is the
// boiler close-up carrying "three boilers burst. More than 1,100 died."
// (84 f, the flash lands on "burst" at f784-790); shot 10 takes
// "Some say 1,800. Mason, too." (85 f, the death-toll text appears with
// "Some say 1,800"); shot 11 takes the pause + "Nobody was punished."
// (68 f, the hat floats alone); shot 12 takes "The country watched
// Lincoln's funeral train." + tail (64 f).
// GEOGRAPHY (fact pack): the Mississippi runs north-south. The Sultana
// heads NORTH (upriver, -z) from Vicksburg toward St. Louis; Memphis is
// on the EAST (+x) bank. The explosion is about seven miles NORTH of
// Memphis, at about 2 a.m. on 27 April 1865, in spring flood.
// The boat must read as an 1865 SIDE-WHEEL STEAMBOAT: white three-deck
// superstructure, black hull, two tall black smokestacks, big side paddle
// wheels, rows of lit windows — NOT a modern ship, NOT a sailboat.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are
// vertical billboards and vanish edge-on from directly above (YWS table-shot lesson).
// No crowd over 30: shot 3 has 25 soldiers on deck; shot 10 has 18 in the water.
// Mason's death is NOT staged: shot 11 shows only his floating hat, never his body.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1063, DECK = 2;
export const SHOTS = [
  { id: 'hook', a: 0, b: 109, light: 'night', drift: 1 },
  { id: 'blast', a: 110, b: 193, light: 'blast', drift: 0.4 },
  { id: 'deck', a: 194, b: 325, light: 'night', drift: 1 },
  { id: 'belowdeck', a: 326, b: 409, light: 'interior', drift: 0.4 },
  { id: 'pilothouse', a: 410, b: 541, light: 'interior', drift: 0.4 },
  { id: 'boiler', a: 542, b: 631, light: 'interior', drift: 0.4 },
  { id: 'wheel', a: 632, b: 701, light: 'night', drift: 1 },
  { id: 'memphis', a: 702, b: 761, light: 'night', drift: 1 },
  { id: 'boilers', a: 762, b: 845, light: 'fire', drift: 0.4 },
  { id: 'sinking', a: 846, b: 930, light: 'fire', drift: 1 },
  { id: 'hat', a: 931, b: 998, light: 'fire', drift: 0.5 },
  { id: 'train', a: 999, b: 1062, light: 'day', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// Word frames (Whisper, exact):
// "At" 0-4 | "about" 4-9 | "2" 9-19 | "a" 19-23 | ".m." 23-32 | "on" 34-37 |
// "27" 37-46 | "April" 46-63 | "1865," 63-85 | "the" 110-113 | "steamboat" 113-128 |
// "Sultana" 128-147 | "exploded." 147-164 | "More" 194-198 | "than" 198-202 |
// "2" 202-209 | ",100" 209-217 | "Union" 217-236 | "soldiers," 236-251 |
// "freed" 263-266 | "from" 266-276 | "prison" 276-282 | "camps," 282-292 |
// "crowded" 302-315 | "a" 315-320 | "boat" 320-326 | "licensed" 326-339 |
// "for" 339-349 | "376." 349-359 | "Captain" 410-421 | "J." 421-427 |
// "Cass" 432-437 | "Mason," 437-445 | "paid" 461-467 | "per" 467-474 |
// "head," 474-481 | "wanted" 492-498 | "every" 498-510 | "man." 510-519 |
// "A" 542-544 | "leaking" 544-551 | "boiler" 551-560 | "got" 560-571 |
// "a" 571-574 | "thin" 574-581 | "patch" 581-595 | "hammered" 595-605 |
// "over" 605-616 | "the" 616-620 | "bulge." 620-632 | "Mason" 656-656 |
// "pressed" 656-664 | "on" 664-673 | "upriver." 673-682 | "About" 703-710 |
// "seven" 710-720 | "miles" 720-727 | "north" 727-735 | "of" 735-741 |
// "Memphis," 741-746 | "three" 762-767 | "boilers" 767-784 | "burst." 784-790 |
// "More" 790-814 | "than" 814-819 | "1" 819-824 | ",100" 824-838 |
// "died." 838-846 | "Some" 868-868 | "say" 868-874 | "1" 874-883 |
// ",800." 883-895 | "Mason" 923-923 | "too." 923-931 | "Nobody" 967-967 |
// "was" 967-973 | "punished." 973-980 | "The" 999-1000 | "country" 1000-1007 |
// "watched" 1007-1016 | "Lincoln's" 1016-1034 | "funeral" 1034-1039 | "train." 1039-1054.
export const STING_F = 1054; // the kicker lands on "train." — a quiet hold, no camera kick
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // Night on the Mississippi: dark blue sky, huge pale moon, dim light, brown flood water
  night: { az: 235, el: 20, sky: '#0a1220', ground: '#1a2030', hemi: 1.15, sun: '#d8e0f0', sunI: 1.5, fog: '#141c2c', fogNear: 40, fogFar: 260,
    skyTop: '#060a18', skyHor: '#2a3a55', sat: 1.0, waterDeep: '#241a10', waterShal: '#5a4630', glint: '#c8d8e8', vig: 0.26, shadowExt: 30,
    sunSize: 0, sunDisc: '#000000' },
  // The blast: DARK night sky (fix round H: the pale flash-washed sky bleached
  // the whole frame beige). The flash is a brief LOCAL burst (blastK + the
  // burst tongues), not a whole-sky wash; the firelight warms the horizon only.
  blast: { az: 200, el: 50, sky: '#0a1220', ground: '#1a2030', hemi: 1.15, sun: '#ffb060', sunI: 2.0, fog: '#14100c', fogNear: 40, fogFar: 220,
    skyTop: '#060a18', skyHor: '#4a2a1a', sat: 1.0, waterDeep: '#241a10', waterShal: '#5a4630', glint: '#ffb060', vig: 0.26, shadowExt: 40 },
  // Warm interior light: below deck, pilothouse, boiler room
  interior: { az: 140, el: 45, sky: '#2a1c12', ground: '#1e140c', hemi: 1.1, sun: '#ffcc88', sunI: 1.6, fog: '#3a2818', fogNear: 8, fogFar: 60,
    skyTop: '#1e140c', skyHor: '#5a4028', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffcc88', vig: 0.28, shadowExt: 12 },
  // Fire light: night sky gone orange-black, fire glow, dark river
  // FIX (round H4): was sun '#ffb060', hemi '#ff9a50' — so saturated orange
  // that the boilers read as bright red logs. Now a paler firelight
  // ('#ffc080' / '#e8b088'), so the boilers read as warm iron and the
  // flames (emissive orange) still read as fire.
  fire: { az: 200, el: 40, sky: '#1a0e08', ground: '#241610', hemi: 1.0, sun: '#ffc080', sunI: 1.8, fog: '#2a1a12', fogNear: 30, fogFar: 220,
    skyTop: '#0e0604', skyHor: '#4a2a1a', sat: 1.0, waterDeep: '#2a1a0c', waterShal: '#5a3a1e', glint: '#ffb060', vig: 0.28, shadowExt: 40 },
  // Pale prairie day: the funeral train crossing empty country
  day: { az: 140, el: 48, sky: '#7ab8e8', ground: '#6a6a4a', hemi: 1.2, sun: '#fff0c0', sunI: 2.4, fog: '#c0ccd4', fogNear: 45, fogFar: 280,
    skyTop: '#5a80b8', skyHor: '#d8e2e8', sat: 1.05, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- state ----------
// blastK: the midship blast in shot 2 — rises on "exploded" (f147-164), decays f164-194.
// stackK: the two smokestacks tilt outward with the blast (shot 2).
// fireK: the deck fire after the blast (shot 2 tail, shot 10).
// hammerK: the boilermaker's hammer cycle in shot 6 (0..1, strikes on "hammered" f595-605).
// wheelK: the paddle wheel's rotation phase in shot 7 (boat straining upriver).
// upriverK: the boat's northward progress in shot 7 (z 8 -> -8).
// flashK: the boilers' white flash — rises on "burst" (f784-790), decays f790-846 (shot 9).
// glowK: the three boilers glow red and bulge in shot 9 (f762-846).
// sinkK: the burning hull sinks low in shot 10 (f846-931).
// trainK: the funeral train's slow creep east in shot 12.
export const blastK = (f) => {
  if (f >= 147 && f <= 164) return smooth(ramp(f, 147, 158));
  if (f >= 164 && f <= 194) return 1 - smooth(ramp(f, 164, 194));
  return 0;
};
export const stackK = (f) => blastK(f);
export const fireK = (f) => {
  const S = shotAt(f);
  if (S.id === 'blast') return Math.max(blastK(f), f >= 164 ? 0.7 : 0);
  if (S.id === 'sinking') return 1;
  return 0;
};
export const hammerK = (f) => {
  const S = shotAt(f);
  if (S.id !== 'boiler') return 0;
  return (Math.sin((f - 542) * 0.55) + 1) / 2;
};
export const wheelK = (f) => (f - 632) * 0.12;
export const upriverK = (f) => smooth(ramp(f, 632, 702));
export const flashK = (f) => {
  if (f >= 784 && f <= 790) return smooth(ramp(f, 784, 788));
  if (f >= 790 && f <= 820) return 1 - smooth(ramp(f, 790, 820));
  return 0;
};
export const glowK = (f) => {
  const S = shotAt(f);
  if (S.id !== 'boilers') return 0;
  return smooth(ramp(f, 762, 790));
};
export const sinkK = (f) => {
  const S = shotAt(f);
  if (S.id !== 'sinking') return 0;
  return smooth(ramp(f, 846, 931));
};
export const trainK = (f) => smooth(ramp(f, 999, 1062));

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // wide, eye-level, from the south-east: the night river under a huge moon,
  // the small steamboat gliding north with lit windows, the date title above.
  // FIX (round H2): was (19,9,31) fov 55 — the stern was still cut at the
  // left edge. Pulled back so the whole boat is in frame.
  hook: [
    { f: 0, pos: [23, 10, 37], look: [-1, 4, -2], fov: 52 },
    { f: 109, pos: [22.8, 9.9, 36.5], look: [-1, 4, -2], fov: 51 },
  ],
  // FIX (round H2): was (14,11,-16) — too close, the stacks and the boat
  // were cut at the edges. Pulled back toward the round-G framing.
  blast: [
    { f: 110, pos: [17, 9, -21], look: [0, 4.5, -1], fov: 50 },
    { f: 193, pos: [16.9, 8.9, -20.8], look: [0, 4.5, -1], fov: 49 },
  ],
  // steep high angle (~50 deg down, never true top-down): the hurricane deck
  // packed with about 25 blue-coated soldiers, shoulder to shoulder, some
  // sitting on crates, two lying down; smokestacks and cabin walls at the edges.
  deck: [
    { f: 194, pos: [0, 24, 15], look: [0, 4.8, -2], fov: 56 },
    { f: 325, pos: [0, 24.5, 14.5], look: [0, 4.8, -2], fov: 55 },
  ],
  // medium, low angle, below deck: a sagging ceiling propped with timbers,
  // soldiers standing tightly packed, barrels and sacks. The plaque
  // "LICENSED FOR 376" sits on the wall above the timbers.
  belowdeck: [
    { f: 326, pos: [72, 3.8, 8], look: [66, 3.2, -1], fov: 56 },
    { f: 409, pos: [71.9, 3.75, 7.9], look: [66, 3.2, -1], fov: 55 },
  ],
  // close-up, inside the pilothouse: Mason at the wheel, a stack of coins
  // on the sill, soldiers lining up on the gangplank outside the front window.
  // FIX (round H2): was (89.5,4,1.5) in the SE corner looking at (85,3.2,-5.5)
  // — Mason (82.5,-2.5) was 26 deg off-axis, out of frame. Now in the SW
  // corner looking NE at Mason and the wheel, so both are in frame.
  // FIX (round H4): was look (84,3.2,-4.5) — a gangplank soldier was cut at
  // the left edge and the floor foreground was ~35% empty. Now look
  // (83,3.6,-5): the soldier is in frame, and looking up shrinks the floor.
  pilothouse: [
    { f: 410, pos: [81, 4.0, 1.5], look: [83, 3.6, -5], fov: 56 },
    { f: 541, pos: [81.1, 3.95, 1.4], look: [83, 3.6, -5], fov: 55 },
  ],
  // FIX (round H2): was (68,4.0,29) look (68,3.3,18) — the floor band was
  // ~30% empty. Closer and looking up a touch, so the floor and ceiling
  // bands shrink; the coal lumps are bigger, so the floor reads dressed.
  boiler: [
    { f: 542, pos: [68, 4.2, 28], look: [68, 3.5, 18], fov: 58 },
    { f: 631, pos: [68, 4.15, 27.8], look: [68, 3.5, 18], fov: 57 },
  ],
  // FIX (round H2): was look y 2.8 — the smokestacks' tops were cut at the
  // top edge. Now look y 3.4, so the stacks are in frame.
  // FIX (round H4): was look y 3.4 — the smokestack tops (y 9, 20 deg up)
  // sat exactly on the top edge and were cut. Now look y 4.5 (level), so
  // the top edge is 25 deg up and the stacks are fully in frame.
  wheel: [
    { f: 632, pos: [14, 4.5, 12], look: [2.5, 4.5, 8], fov: 50 },
    { f: 701, pos: [14, 4.5, -4], look: [2.5, 4.5, -8], fov: 49 },
  ],
  // FIX (round H2): was (-28,11,-80) — over the WEST BANK (x -90..-22), so
  // the foreground was a green bank slope hiding the hull. Now (-16,11,-82),
  // over the river channel, looking SE at the boat with the town beyond it.
  // FIX (round H4): that still put the west-bank grass across the bottom
  // 55% and cut the boat at the right edge — boat (x 0) and town (x 30-48)
  // are too far apart for any close camera. Now a distant camera over the
  // channel centre (0,12,-120) looking at (15,3,-55), fov 75: the boat
  // reads whole, the water's-edge houses and the west town are in frame,
  // and the bottom is river water, not bank grass.
  // FIX (round H5): that made the boat a speck (120 m back) and the bottom
  // was still bank grass. The boat's side (26 m, along z) reads from the
  // south-west, with the town beyond it to the east. Now (-15,6,-110)
  // look (15,3,-55) fov 80: the boat's side is ~55% of the frame, the
  // water's-edge houses and the west town are in frame, and the camera is
  // over the channel, so the bottom is river water.
  // FIX (round H6): that camera (z -110) sat SOUTH of the north hills
  // (z -90/-95, rising to y 9), so the hills filled the bottom 60% and
  // only the stack tops peeked over. Now (-15,6,-80), north of the hills,
  // looking NE at the boat's side with the town beyond it.
  memphis: [
    { f: 702, pos: [-15, 6, -80], look: [8, 3, -55], fov: 80 },
    { f: 761, pos: [-15, 6, -79], look: [8, 3, -55], fov: 79 },
  ],
  // FIX (round H5): was (68,4.2,24) — 4.5 m from the end cap, so one boiler
  // filled the frame. Back to the H3 distance (68,4.5,28) with the paler
  // fire light + darker boilerMat (the H3 framing was good; only the red
  // colour was wrong), fov 58.
  boilers: [
    { f: 762, pos: [68, 4.5, 28], look: [68, 3.5, 18.5], fov: 58 },
    { f: 845, pos: [68, 4.45, 27.8], look: [68, 3.5, 18.5], fov: 57 },
  ],
  // FIX (round H2): was (17,5,25) — the men in the water read as floating
  // heads (too far, too small). Closer, so the men read chest-deep.
  sinking: [
    { f: 846, pos: [16, 4.6, 23], look: [-2, 2.9, -2], fov: 57 },
    { f: 930, pos: [15.8, 4.55, 22.5], look: [-2, 2.9, -2], fov: 56 },
  ],
  // FIX (round H2): was (2.5,2.4,6.0) look (0,2.0,-8) — the hat (6 m away,
  // 15 deg off-axis) was cut at the left edge. Now further back (z 8) and
  // west (x 1.5), so the hat is 7.7 deg off-axis and fully in frame.
  hat: [
    { f: 931, pos: [1.5, 2.6, 8.0], look: [0, 2.0, -8], fov: 46 },
    { f: 998, pos: [1.4, 2.55, 7.9], look: [0, 2.0, -8], fov: 45 },
  ],
  // wide, static: daylight. A flat black locomotive, draped in black cloth,
  // rolls across an empty prairie with small black flags.
  // FIX (round H): closer and lower with a tighter fov, so the train fills
  // the frame and the sky is not a big empty band; the flags are now cream.
  train: [
    { f: 999, pos: [7, 3.4, 13], look: [-11, 3.0, 0], fov: 48 },
    { f: 1062, pos: [6.9, 3.35, 12.5], look: [-11, 3.0, 0], fov: 47 },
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
  // the boilers' white flash washes the boilers shot (f784-820); the blast
  // flash washes the blast shot (f147-194). Both are capped (round A: the
  // uncapped flash whitewashed the whole frame). FIX (round H): blast cap
  // trimmed to 0.15 — the sky stays dark night, the flash is local.
  c.flash = (S.id === 'boilers' ? flashK(f) * 0.2 : S.id === 'blast' ? blastK(f) * 0.15 : 0);
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, [0, 3, 0]), cinf: 0 };
    case 'blast': return { focus: dist(C.pos, [0, 4, -1]), cinf: 8 };
    case 'deck': return { focus: dist(C.pos, [0, 4.8, 0]), cinf: 0 };
    case 'belowdeck': return { focus: dist(C.pos, [66, 3.2, -1]), cinf: 8 };
    case 'pilothouse': return { focus: dist(C.pos, [82.5, 3.2, -4]), cinf: 10 };
    case 'boiler': return { focus: dist(C.pos, [67.9, 3.0, 20.3]), cinf: 10 };
    case 'wheel': return { focus: dist(C.pos, [0, 3, -2]), cinf: 0 };
    case 'memphis': return { focus: dist(C.pos, [12, 2, -35]), cinf: 0 };
    case 'boilers': return { focus: dist(C.pos, [68, 2.9, 20.5]), cinf: 12 };
    case 'sinking': return { focus: dist(C.pos, [0, 3, 0]), cinf: 0 };
    case 'hat': return { focus: dist(C.pos, [0, 1.7, 0]), cinf: 12 };
    case 'train': return { focus: dist(C.pos, [-14, 3, 0]), cinf: 0 };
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
  // light: worldState() also reads S.light (moon visibility, cloud colours) — it was
  // NEVER returned either (fix round H: the moon was invisible in every shot).
  return { id: shotAt(f).id, light: shotAt(f).light, blastK: blastK(f), stackK: stackK(f), fireK: fireK(f),
    hammerK: hammerK(f), wheelK: wheelK(f), upriverK: upriverK(f), flashK: flashK(f),
    glowK: glowK(f), sinkK: sinkK(f), trainK: trainK(f),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

// Deck-crowd layout (shot 3): 25 Union soldiers on the hurricane deck
// (y 4.85), rows across the deck, shoulder to shoulder. Four sit on crates
// (s 0.72, feet on the crate tops at y 5.6); two lie down (roll ~1.35,
// drawn as standing figures rotated — reads as a body from the steep high
// angle). The pilothouse stands at z -9.5..-7.5, the stacks at z -4.
const DECK_SOLDIERS = [
  // standing rows (19)
  [-1.8, -6.5, 11], [-0.9, -6.5, 12], [0, -6.5, 13], [0.9, -6.5, 14], [1.8, -6.5, 15],
  [-1.8, -3.5, 16], [-0.9, -3.5, 17], [0, -3.5, 18], [0.9, -3.5, 19], [1.8, -3.5, 20],
  [-1.8, -0.5, 21], [-0.9, -0.5, 22], [0, -0.5, 23], [0.9, -0.5, 24], [1.8, -0.5, 25],
  [-1.8, 2.5, 26], [-0.9, 2.5, 27], [0.9, 2.5, 28], [1.8, 2.5, 29],
  // sitting on crates (4)
  [-1.5, 5.5, 31], [1.5, 5.5, 32], [-1.5, 8, 33], [1.5, 8, 34],
  // lying down (2)
  [-0.3, 8, 35], [0.9, 8, 36],
];
// Below-deck layout (shot 4): 10 soldiers standing tightly packed (y 2).
// FIX (round H): was 6 — only 3 read in frame, hidden behind the timbers.
// The four extra men stand in the open floor between the posts.
// FIX (round H2): the 10 men were spread across the room, and most sat
// behind posts or outside the frame. Now they stand in a staggered group in
// the open centre (x 63-71, z -2.5..3), clear of every post sightline.
const BELOW_SOLDIERS = [
  [65, 1.5, 41], [68, 1.5, 42], [71, 1.5, 43], [66, -0.5, 44], [69, -0.5, 45],
  [65, -2.5, 46], [68, -2.5, 47], [71, -2.5, 48], [63, 0, 49], [70, 3, 50],
];
// Gangplank line (shot 5): 3 soldiers walking up the plank outside the pilothouse
// window, climbing from the dock (y 2.0) toward the boat (y 2.4).
const GANG_SOLDIERS = [
  [80.5, 2.0, -9.5, 51], [82, 2.2, -10.5, 52], [83.5, 2.4, -11.5, 53],
];
// River survivors (shot 10): 18 soldiers scattered in the black river (y 1.7),
// four of them clinging to planks (on 3D plank boxes at y 1.75).
const RIVER_SPOTS = [
  [-8, 6, 61], [-5, 10, 62], [-2, 4, 63], [1, 9, 64], [4, 5, 65], [7, 11, 66],
  [-10, -3, 67], [-6, -6, 68], [-3, -2, 69], [2, -5, 70], [6, -3, 71], [9, -7, 72],
  [-4, 13, 73], [3, 14, 74], [-9, -10, 75], [8, -11, 76], [0, 12, 77], [11, 2, 78],
  [8, 12, 79], [10, 9, 80], // FIX (round H2): two more men near the camera (south-east), so the foreground water has men in it, not just floating heads far away
];
const PLANK_SPOTS = [[-5, 10], [4, 5], [-3, -2], [8, -11]];

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'fire' ? '#e8c8a8' : S.light === 'interior' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'hook': {
      // Landscape only: the river, the moon and the steamboat tell it.
      break;
    }
    case 'blast': {
      // Nobody on screen: the bursting midship, the tilting stacks and the fire tell it.
      break;
    }
    case 'deck': {
      // 25 blue-coated soldiers packed on the hurricane deck. Standing rows
      // idle and sway; the sitters sit on crates (s 0.72); the two lying
      // figures are rolled cards (roll ~1.35) on the deck planks.
      for (const [x, z, seed] of DECK_SOLDIERS) {
        const id = idl(f, seed);
        const lying = seed >= 35;
        const sitting = seed >= 31 && seed <= 34;
        out.push(R(T, 'union', { seed, L: 'hang', R: 'hang', expr: lying ? 'dazed' : sitting ? 'tired' : 'calm',
          headTilt: q(id.headTilt - 2, 1), bob: lying ? 0 : id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, sitting ? 5.6 : 4.85, z], { tint, s: sitting ? 0.72 : 1, roll: lying ? 1.35 : 0, blob: !lying }));
      }
      break;
    }
    case 'belowdeck': {
      // Six soldiers stand tightly packed under the sagging deck, looking
      // up at the timbers (headTilt -4), tired and still.
      for (const [x, z, seed] of BELOW_SOLDIERS) {
        const id = idl(f, seed);
        out.push(R(T, 'union', { seed, L: 'hang', R: 'hang', expr: 'tired',
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'pilothouse': {
      // Mason stands at the wheel (arm 'reach' toward it, stern), the coin
      // stack on the sill beside him; outside the front window three
      // soldiers walk up the gangplank (walk cycle, 'swing' arms).
      const idM = idl(f, 81);
      out.push(R(T, 'mason', { seed: 81, L: 'reach', R: 'reach', expr: 'stern',
        headTilt: q(idM.headTilt - 2, 1), bob: idM.bob, tilt: q(idM.tilt, 1), blink: blinkAt(f, 81) },
        [82.5, DECK, -2.5], { tint }));
      for (const [x, y, z, seed] of GANG_SOLDIERS) {
        const w = walk(f, 410 + (seed - 51) * 12, 1.1, 0.8);
        out.push(R(T, 'union', { seed, L: 'swing', R: 'swing', sw: Math.sin(w.phase * Math.PI * 2), expr: 'calm',
          bob: q(0.02 * Math.abs(Math.sin(w.phase * Math.PI * 2)), 3), blink: blinkAt(f, seed) },
          [x, y, z], { tint }));
      }
      break;
    }
    case 'boiler': {
      // The boilermaker hammers the patch: the LEFT arm alternates 'up'
      // and 'lift' with hammerK so the hammer visibly strikes (the patch is
      // on the viewer's left of him); the right arm steadies ('belly').
      // Sweat and strain: 'pained' expression.
      // FIX (round H): hammer: W.hammerK draws a real hammer in the raised
      // hand (romanFront) — before this the hand was empty.
      // FIX (round H2): was (68.3, 21.5) — dead in front of the patch, hiding
      // it. Now (69.5, 21.5), east of the patch, so the patch is clear and
      // his raised LEFT hand (viewer's left) reaches across to strike it.
      const up = W.hammerK > 0.5;
      out.push(R(T, 'boilermaker', { seed: 91, L: up ? 'up' : 'lift', R: 'belly', expr: 'pained',
        headTilt: q(idl(f, 91).headTilt - 2, 1), bob: idl(f, 91).bob, tilt: q(idl(f, 91).tilt, 1), blink: blinkAt(f, 91), hammer: W.hammerK },
        [69.5, DECK, 21.5], { tint }));
      break;
    }
    case 'wheel': {
      // Nobody on screen: the churning paddle wheel and the flood water tell it.
      break;
    }
    case 'memphis': {
      // Nobody on screen: the shoreline, the lit windows and the tiny boat tell it.
      break;
    }
    case 'boilers': {
      // Nobody on screen: the glowing, bulging boilers and the flash tell it.
      break;
    }
    case 'sinking': {
      // 18 soldiers scattered in the black river, four clinging to planks
      // (standing on the 3D plank boxes at y 1.75). FIX (round H): the men
      // NOT on planks stand chest-deep in the water (feet y 0.45, so the
      // waterline at y 1.6 cuts them at the chest) instead of standing ON it.
      for (const [x, z, seed] of RIVER_SPOTS) {
        const id = idl(f, seed);
        const onPlank = PLANK_SPOTS.some(([px, pz]) => px === x && pz === z);
        // FIX (round H4): was y 0.45, s 0.9 — only heads + dark shoulders
        // above the water, still reading as floating heads. Now y 0.65
        // (upper chest above the waterline) and s 1.0, so the torso reads.
        out.push(R(T, 'union', { seed, L: onPlank ? 'reach' : 'up', R: onPlank ? 'reach' : 'up', expr: 'tired',
          headTilt: q(id.headTilt - 2, 1), bob: onPlank ? 0 : id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, onPlank ? 1.75 : 0.65, z], { tint, s: onPlank ? 1 : 1.0, blob: false }));
      }
      break;
    }
    case 'hat': {
      // Nobody on screen: the captain's hat floating alone tells it.
      break;
    }
    case 'train': {
      // Nobody on screen: the black-draped funeral train crossing the prairie tells it.
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  // Orange sparks burst at the midship blast on "exploded" (f147-194).
  // Small tight cards at the blast point only (Halifax lesson: big spread
  // cards read as floating confetti).
  if (S.id === 'blast' && W.blastK > 0) {
    for (let i = 0; i < 4; i++) {
      out.push({ key: `spark${i}${Math.floor(f / 3)}`, draw: (p) => T.fxSparks(p, f * 0.35 + i * 2.1),
        x: -0.1 + i * 0.08, y: 3.5 + (i % 2) * 0.2, z: -0.1 + i * 0.07, s: 0.35 + i * 0.05, order: 3 });
    }
  }
  // Steam jets from the burst boilers in shot 9 (f790-846): small white puffs.
  if (S.id === 'boilers' && f >= 790) {
    for (let i = 0; i < 3; i++) {
      out.push({ key: `steam${i}${Math.floor(f / 4)}`, draw: (p) => T.fxPuff(p, f * 0.3 + i * 1.7),
        x: 64.5 + i * 1.5, y: 4.2 + (i % 2) * 0.3, z: 14.5, s: 0.5 + i * 0.1, order: 3 });
    }
  }
  return out;
};
