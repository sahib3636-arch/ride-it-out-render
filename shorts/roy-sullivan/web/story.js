// Shot plan for "Roy Sullivan — struck seven times" — timed to voice.wav (32.01 s, 960 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, ~148 wpm.
// DO NOT speed the voice up; the shots are built to the full 32.01 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO).
// Phrases (frames): S1 0-23 | S2 42-62 | S3 69-196 | S4 214-223 | S5 249-266 | S6 285-310 |
// S7 328-345 | S8 349-401 | S9 426-461 | S10 486-504 | S11 513-568 | S12 579-600 |
// S13 613-627 | S14 649-666 | S15 686-707 | S16 730-808 | S17 832-837 | S18 844-891 | S19 913-945 | tail 946-959.
// Cuts are at pauses or exact word boundaries, never mid-word.
// NOTE: steep high angles (~50-60 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 960, DECK = 2;
export const SHOTS = [
  { id: 'tower', a: 0, b: 117, light: 'tower', drift: 1 },
  { id: 'run', a: 118, b: 213, light: 'tower', drift: 1 },
  { id: 'boot', a: 214, b: 284, light: 'boot', drift: 0.25 },
  { id: 'truck', a: 285, b: 348, light: 'truck', drift: 1 },
  { id: 'station', a: 349, b: 425, light: 'station', drift: 1 },
  { id: 'can', a: 426, b: 485, light: 'can', drift: 0.25 },
  { id: 'follow', a: 486, b: 578, light: 'follow', drift: 1 },
  { id: 'stepout', a: 579, b: 648, light: 'stepout', drift: 1 },
  { id: 'pond', a: 649, b: 729, light: 'pond', drift: 1 },
  { id: 'book', a: 730, b: 831, light: 'book', drift: 0.4 },
  { id: 'bear', a: 832, b: 892, light: 'bear', drift: 1 },
  { id: 'branch', a: 893, b: 959, light: 'branch', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "April" f0-8 | "1942," f8-23 | "Shenandoah," f42-62 | "lightning" f69-83 | "torches" f83-94 |
// "fire" f103-109 | "tower" f109-118 | "Ranger" f127-135 | "Roy" f135-145 | "Sullivan" f145-156 |
// "runs" f156-169 | "out" f169-180 | "bolt." f190-197 | "He" f215-218 | "survives." f218-224 |
// "In" f250-253 | "1969," f253-266 | "it" f285-291 | "hits" f291-296 | "truck." f301-311 |
// "In" f329-332 | "1972," f332-345 | "his" f349-363 | "hair" f363-372 | "ignites" f372-388 |
// "indoors." f388-401 | "He" f426-428 | "starts" f428-434 | "carrying" f434-442 | "can" f446-451 |
// "water." f454-461 | "In" f487-489 | "1973," f489-504 | "thinking" f513-535 | "outrun" f544-556 |
// "storm," f560-568 | "he" f580-583 | "steps" f583-590 | "out," f590-601 | "struck" f613-620 |
// "anyway." f620-627 | "In" f650-651 | "1977," f651-667 | "strike" f686-696 | "seven." f696-707 |
// "Guinness" f730-736 | "lists" f736-747 | "only" f758-766 | "person" f766-778 | "struck" f778-788 |
// "seven" f788-801 | "times." f801-808 | "Then," f832-837 | "bear" f849-857 | "tries" f857-868 |
// "steal" f874-879 | "trout." f886-891 | "Roy" f914 | "drives" f914-920 | "off" f929-933 | "branch." f939-945.
export const STING_F = 939;
export const JAM_F = STING_F; // main.js imports JAM_F (the kicker sting here)

// ---------- strike flash ----------
// Five lightning strikes, each a short white flash decaying over ~8 frames.
const STRIKES = [[83, 90], [190, 197], [291, 300], [613, 618], [696, 702]];
export const flashAt = (f) => {
  for (const [a, b] of STRIKES) if (f >= a && f <= b + 8) return Math.max(0, 1 - (f - a) / 8);
  return 0;
};

// ---------- lights ----------
export const LIGHTS = {
  // the lookout tower under a black storm sky: dark slate, dim cool sun
  tower: { az: 200, el: 25, sky: '#3a3a4a', ground: '#2e2e34', hemi: 1.0, sun: '#8a90b0', sunI: 1.2, fog: '#2a2a38', fogNear: 40, fogFar: 500,
    skyTop: '#14141e', skyHor: '#3a3a4a', sat: 1.0, waterDeep: '#2c3c4c', waterShal: '#4a5a6a', glint: '#8a90b0', vig: 0.3, shadowExt: 20 },
  // the boot close-up at the tower base: same storm, a little more ground light so the scorch reads
  boot: { az: 200, el: 25, sky: '#4a4a58', ground: '#3a3a40', hemi: 1.2, sun: '#9aa0c0', sunI: 1.4, fog: '#33333e', fogNear: 20, fogFar: 300,
    skyTop: '#1e1e2a', skyHor: '#4a4a58', sat: 1.0, waterDeep: '#2c3c4c', waterShal: '#4a5a6a', glint: '#9aa0c0', vig: 0.28, shadowExt: 10 },
  // the truck on the mountain road: stormy grey-green day
  truck: { az: 160, el: 30, sky: '#6a6a72', ground: '#5a5a50', hemi: 1.1, sun: '#c8c8b8', sunI: 1.8, fog: '#6a6a72', fogNear: 30, fogFar: 400,
    skyTop: '#4a5a72', skyHor: '#8a8a80', sat: 0.95, waterDeep: '#2c3c4c', waterShal: '#4a5a6a', glint: '#c8c8b8', vig: 0.24, shadowExt: 18 },
  // the ranger station interior: warm lantern + daylight window (hemi lifted to
  // 1.2 — the desk sat in deep shadow at 1.0, cast test f0390)
  station: { az: 150, el: 40, sky: '#4a3826', ground: '#3a2c1c', hemi: 1.2, sun: '#ffd8a0', sunI: 1.8, fog: '#6a5a44', fogNear: 12, fogFar: 150,
    skyTop: '#3a2c20', skyHor: '#8a6a4a', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.26, shadowExt: 8 },
  // the water can on the truck seat: warm daylight in the cab
  can: { az: 140, el: 45, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.1, sun: '#fff0c0', sunI: 2.2, fog: '#a8c0d0', fogNear: 20, fogFar: 300,
    skyTop: '#4a80c8', skyHor: '#c8dcec', sat: 1.05, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#fff0c0', vig: 0.24, shadowExt: 10 },
  // the rear-follow: storm behind (dark west), clear road ahead (east)
  follow: { az: 150, el: 35, sky: '#7a7a80', ground: '#6a6a5a', hemi: 1.05, sun: '#d8c8a0', sunI: 1.9, fog: '#8a8a90', fogNear: 30, fogFar: 400,
    skyTop: '#5a6a8a', skyHor: '#c8c8b8', sat: 1.0, waterDeep: '#2c3c4c', waterShal: '#4a5a6a', glint: '#d8c8a0', vig: 0.24, shadowExt: 18 },
  // stepping out into the storm: dark, flash on the strike
  stepout: { az: 200, el: 25, sky: '#4a4a58', ground: '#3a3a40', hemi: 1.0, sun: '#9aa0c0', sunI: 1.4, fog: '#33333e', fogNear: 30, fogFar: 400,
    skyTop: '#2a2a3a', skyHor: '#55555e', sat: 1.0, waterDeep: '#2c3c4c', waterShal: '#4a5a6a', glint: '#9aa0c0', vig: 0.28, shadowExt: 16 },
  // the pond: bright day, blue sky, calm water
  pond: { az: 140, el: 50, sky: '#8ab4d8', ground: '#7a8a5a', hemi: 1.15, sun: '#fff0c0', sunI: 2.4, fog: '#a8c0d0', fogNear: 40, fogFar: 500,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.22, shadowExt: 20 },
  // the record book: warm desk light
  book: { az: 150, el: 45, sky: '#5a4a34', ground: '#4a3a28', hemi: 1.0, sun: '#ffe0b0', sunI: 2.0, fog: '#7a6a4a', fogNear: 12, fogFar: 150,
    skyTop: '#4a3a28', skyHor: '#a87a48', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffe0b0', vig: 0.26, shadowExt: 8 },
  // the bear at the pond: golden late light
  bear: { az: 200, el: 30, sky: '#c8b890', ground: '#8a7a5a', hemi: 1.05, sun: '#ffd890', sunI: 2.2, fog: '#d8b890', fogNear: 30, fogFar: 400,
    skyTop: '#7a90c0', skyHor: '#f2d8a0', sat: 1.05, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#ffd890', vig: 0.26, shadowExt: 18 },
  // the branch swing: same golden pond light
  branch: { az: 200, el: 30, sky: '#c8b890', ground: '#8a7a5a', hemi: 1.05, sun: '#ffd890', sunI: 2.2, fog: '#d8b890', fogNear: 30, fogFar: 400,
    skyTop: '#7a90c0', skyHor: '#f2d8a0', sat: 1.05, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#ffd890', vig: 0.26, shadowExt: 18 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // the station lantern breathes (slow global brightness sway, ±3%)
  if (S.id === 'station') L.hemi = L.hemi + 0.03 * Math.sin(f * 0.35 + 1);
  // the lightning flash lifts the whole frame for a few frames at each strike
  const fl = flashAt(f);
  if (fl > 0) { L.hemi = L.hemi + 0.4 * fl; L.sunI = L.sunI + 0.6 * fl; }
  return L;
};

// ---------- cameras ----------
// World: the ridge/tower (0,2,0, shots 1-3); the mountain road (30,2,0, shots 4, 6-8);
// the ranger station (60,2,0, shot 5); the pond (90,2,0, shots 9, 11-12);
// the record-book desk (120,2,0, shot 10).
// Interiors are 3-walled sets (open to the south where the camera sits) with floors
// extending under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the lookout tower: ridge, pines, black storm sky. The bolt hits the
  // roof at f83 and the flames climb the frame; the signpost stands in the foreground.
  tower: [
    { f: 0, pos: [0, 7, 24], look: [0.5, 7.5, 0], fov: 56 },
    { f: 117, pos: [0, 6.8, 23], look: [0.5, 7.5, 0], fov: 55 },
  ],
  // medium, side tracking: Roy bolts out of the tower door and runs east; the
  // camera tracks him (computed from the same walk() the actor uses). A second
  // bolt cracks down a few feet behind him at f190. The camera sits back at
  // z12 and west of Roy (rx-1) so the tower reads as a structure behind him,
  // not a timber slab in his face (cast test f0150: the near leg filled the
  // left third and the foreground was empty dirt).
  run: [
    { f: 118, pos: [-1, 4.5, 12], look: [0, 3.4, 1], fov: 48 },
    { f: 213, pos: [4, 4.5, 12], look: [5, 3.4, 1], fov: 48 },
  ],
  // close-up on Roy's boot: the hole burned in it, the scorch line up the leg,
  // a wisp of smoke rising. Roy stands clear of the tower legs (2.5, 3.5) so no
  // leg fills the frame (cast test f0250); the camera is low (near ground
  // level, looking slightly up) and 1.9 m back so both boots fit — the 1.1 m
  // pass cut both boots at the frame edges (the 9:16 frame is only 0.42x the
  // distance wide). Drift is scaled down (S.drift 0.25).
  boot: [
    { f: 214, pos: [3.7, 2.05, 5.0], look: [2.5, 2.15, 3.5], fov: 36 },
    { f: 284, pos: [3.7, 2.03, 4.95], look: [2.5, 2.15, 3.5], fov: 35 },
  ],
  // steep high angle on the mountain road: the truck, the bolt hitting the trees
  // beside it (f291), the cliff edge to the north. The truck drifts toward the
  // cliff over the shot (worldAt truckZ). 47 deg down — inside the 30-55 deg
  // band (the old y20/z10 was 58 deg, too steep).
  truck: [
    { f: 285, pos: [30, 13, 14], look: [30, 2, -3], fov: 52 },
    { f: 348, pos: [30, 15.5, 11.5], look: [30.5, 2, -1], fov: 51 },
  ],
  // medium, eye level, inside the ranger station: Roy flaps his jacket at his
  // burning hair (flame from f372). Desk + map north, stove east, window west.
  station: [
    { f: 349, pos: [60, 3.6, 5.5], look: [60, 3.4, -0.5], fov: 48 },
    { f: 425, pos: [60, 3.55, 5.3], look: [60, 3.4, -0.5], fov: 47 },
  ],
  // extreme close-up on the water can on the truck seat: Roy's hand sets it down
  // beside him (f446). The camera looks north into the cab through the open door.
  can: [
    { f: 426, pos: [33.0, 3.8, 5.0], look: [30.5, 2.9, 0.8], fov: 48 }, // B3: ECU impossible — Roy's billboard (1m wide, 1.2m from any close camera) + the open door block every close angle; medium shot: Roy + cab + can all read
    { f: 485, pos: [32.6, 3.75, 4.7], look: [30.5, 2.9, 0.8], fov: 47 }, // B5: was the old ECU (30.5,3.38,3.35) on the door panel — camera glided into Roy's face by f470
  ],
  // wide, rear-follow: the truck drives east away from the storm; the camera
  // follows from behind (computed from the same truckX the world uses). The
  // dark storm cloud mass hangs high in the sky to the north-west; the road
  // ahead (east) is clear.
  follow: [
    { f: 486, pos: [19, 4.5, 5], look: [28, 3, -1], fov: 54 },
    { f: 578, pos: [31, 4.5, 5], look: [40, 3, -1], fov: 54 },
  ],
  // low angle, medium: Roy steps out of the parked truck and looks up; the bolt
  // hits him at f613, a shoe flies off. The "1973" signpost stands at the roadside.
  stepout: [
    { f: 579, pos: [33, 2.8, 5.5], look: [34.5, 3.8, 0.5], fov: 48 },
    { f: 648, pos: [33, 2.75, 5.3], look: [34.5, 3.8, 0.5], fov: 47 },
  ],
  // wide, high angle on the calm pool: Roy stands fishing at the south edge, rod
  // bent; the bolt hits the top of his head at f696 and his hair smolders after.
  // The look sits near Roy (90,3,3) so he is not pushed to the frame edge by the
  // high camera (the old look at the pool centre left him 17 deg off-axis).
  pond: [
    { f: 649, pos: [93, 8.5, 10.5], look: [90, 3, 3], fov: 54 },
    { f: 729, pos: [93, 8.3, 10], look: [90, 3, 3], fov: 53 },
  ],
  // close-up, flat card: the record-book page fills the frame, the seven tally
  // marks appearing one by one. Desk edge + pencil + the water can below.
  // Round G: pulled back to z 4.8 + fov 48 — the old 3.8 m / fov 42 framed only
  // ±1.04 m of the 2.6 m page, cutting 'LIGHTNING STRIKES' and the tally box at
  // the left edge. At 5.8 m the frame spans ±1.45 m, so the full header, the full
  // tally box (all 7 marks) and the record line all fit with margin.
  book: [
    { f: 730, pos: [120, 4.2, 4.8], look: [120, 3.3, -1], fov: 48 },
    { f: 831, pos: [120, 4.15, 4.8], look: [120, 3.3, -1], fov: 48 },
  ],
  // medium, low at the pond's edge: the bear hauls a trout off Roy's line;
  // Roy's smoking head is in the frame (left). Roy fishes from his spot at
  // (90, 4.5) — the old (90.5, 3.5) put him 13 deg off-axis, half-cut at the
  // left edge (cast test f0860). The look sits west of the pair's midpoint so
  // Roy is not tight to the edge (cast re-check f0860).
  bear: [
    { f: 832, pos: [91, 3.6, 12.5], look: [91.5, 3.1, 2], fov: 52 },
    { f: 892, pos: [91, 3.55, 12.3], look: [91.5, 3.1, 2], fov: 51 },
  ],
  // wide, side: Roy swings the branch (f914) and the bear flees into the trees;
  // his hair still smoldering, he stands alone by the pool. Roy is on the bank
  // at (93, 4.5) — the old (90, 3.5) stood him IN the pond (cast test f0930).
  // The bear flees to (96, -2) so it stays in frame to the end of its run.
  // The camera is pulled back and the look sits between Roy and the bear's
  // flee path so both stay in frame (the old camera hid the bear behind Roy).
  // Higher (y4.5) and closer (11.5 m) than the last pass so the foreground
  // grass does not eat the bottom 40% (cast re-check f0930).
  branch: [
    { f: 893, pos: [92, 4.5, 11.5], look: [93.5, 2.8, 1], fov: 56 },
    { f: 959, pos: [92, 4.4, 11.3], look: [93.5, 2.8, 1], fov: 55 },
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
  // the image never stops moving. The linear vertical look drift is the main carrier
  // (a sine sway alone has ~zero velocity at its turning points), so the sway is kept
  // small and the linear drift does the work. Close-ups scale the drift down (S.drift)
  // so the subject never leaves the frame.
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  c.pos = [c.pos[0] + 0.18 * d * u, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  // the run camera tracks Roy exactly (computed from the same walk() the actor uses)
  if (S.id === 'run') {
    const wk = walk(f, 118, 1.6), rx = wk.dist;
    c.pos = [rx - 1, 4.5 - 0.12 * u + 0.05 * Math.sin((f - 118) * 0.09), 12 - 0.1 * u];
    c.look = [rx, 3.4 - 0.2 * u, 1];
    c.fov = 48;
  }
  // the follow camera tracks the truck (same truckX() the world uses)
  if (S.id === 'follow') {
    const tx = truckX(f);
    c.pos = [tx - 7, 4.5 - 0.12 * u + 0.05 * Math.sin((f - 486) * 0.09), 5 - 0.1 * u];
    c.look = [tx + 2, 3 - 0.2 * u, -1];
    c.fov = 54;
  }
  // impact kick: the kicker sting on "branch." (f939)
  const kicks = [{ f: STING_F, a: 0.03 }];
  for (const k of kicks) { const d2 = f - k.f; if (d2 >= 0 && d2 < 7) { const s = (d2 % 2 ? -1 : 1) * k.a * (1 - d2 / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // the lightning flash washes the frame white for a few frames at each strike
  c.flash = flashAt(f) * 0.15; // C3: was 0.2 — strike peaks (f613/f700) washed out
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'tower': return { focus: dist(C.pos, [0, 8, 0]), cinf: 0 };
    case 'run': return { focus: dist(C.pos, [walk(f, 118, 1.6).dist, 3.4, 1]), cinf: 2 };
    case 'boot': return { focus: dist(C.pos, [2.5, 2.15, 3.5]), cinf: 10 };
    case 'truck': return { focus: dist(C.pos, [30, 2, 0]), cinf: 0 };
    case 'station': return { focus: dist(C.pos, [60, 3.4, 0]), cinf: 8 };
    case 'can': return { focus: dist(C.pos, [30.5, 2.95, 0.2]), cinf: 12 };
    case 'follow': return { focus: dist(C.pos, [truckX(f), 3, 0]), cinf: 0 };
    case 'stepout': return { focus: dist(C.pos, [34, 3.4, 1.5]), cinf: 2 };
    case 'pond': return { focus: dist(C.pos, [90, 3, 4.5]), cinf: 0 };
    case 'book': return { focus: dist(C.pos, [120, 3.3, -1]), cinf: 10 };
    case 'bear': return { focus: dist(C.pos, [91.5, 3.1, 2]), cinf: 2 };
    case 'branch': return { focus: dist(C.pos, [93.5, 2.8, 1]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- truck path ----------
// The truck: parked at x30 in shots 4 + 6, drives east 26->38 in shot 7 (rear-follow),
// parked at x34 in shot 8. Shared by worldAt (placement) and camAt (the follow camera).
export const truckX = (f) => {
  if (f < 486) return 30;
  if (f < 579) return lerp(26, 38, smooth(ramp(f, 486, 578)));
  return 34;
};
export const truckZ = (f) => {
  // shot 4: the truck drifts toward the cliff edge (north, z -1.8) as the bolt hits
  if (f >= 285 && f <= 348) return lerp(0, -1.8, smooth(ramp(f, 291, 348)));
  return 0;
};

// ---------- bear path ----------
// The bear: at the pond's east edge in shot 11, hauling the trout; flees east into
// the trees in shot 12 (f914-959). Shared by worldAt and actorsAt.
export const bearPos = (f) => {
  if (f < 893) return [93, 2, 1.5];
  const k = smooth(ramp(f, 914, 959));
  return [lerp(93, 96, k), 2, lerp(1.5, -2, k)]; // flees to (96,-2) so it stays in frame to the end (the old (100,-6) ran out of frame, cast test f0930)
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  // the tower roof catches fire: flames grow from f94 (on "torches") and burn
  // through shot 2; the smoke rises with them
  const fireK = (f >= 94 && f <= 213) ? smooth(ramp(f, 94, 130)) : 0;
  // lantern flicker — fast and multi-frequency, so its derivative is never ~0
  const lanternK = 0.8 + 0.15 * Math.sin(f * 0.35) + 0.1 * Math.sin(f * 0.83 + 1.3);
  // the lightning bolt: visible during each strike window, positioned per shot
  const boltOn = flashAt(f) > 0;
  let boltPos = [0, 12.5, 0], boltS = 1;
  if (f >= 83 && f <= 98) { boltPos = [0.3, 12, 0.5]; boltS = 1.4; }
  else if (f >= 190 && f <= 205) { boltPos = [walk(f, 118, 1.6).dist - 1.5, 5, 1.5]; boltS = 1.1; }
  else if (f >= 291 && f <= 308) { boltPos = [27.5, 7, -4]; boltS = 1.3; }
  else if (f >= 613 && f <= 626) { boltPos = [34, 6, 1.5]; boltS = 1.0; }
  else if (f >= 696 && f <= 710) { boltPos = [90.5, 6.5, 4.5]; boltS = 1.0; } // C8: x 90->90.5 — the bolt texture's jagged line sits left of the billboard centre, so it struck the far bank left of Roy
  // the truck: position + wheels (spin with distance) + door (open in shots 6 + 8)
  const tX = truckX(f), tZ = truckZ(f);
  const wheelK = (f - 486) * 0.13 * (f >= 486 && f <= 578 ? 1 : 0); // ~4 m/s over a 0.35 m wheel
  const doorK = ((f >= 426 && f <= 485) || (f >= 579 && f <= 648)) ? 0.5 : 0; // C4: both door shots half-open (35°) — the 70° swing crossed Roy's face in stepout (f0613)
  // the water can settles onto the truck seat (shot 6): it drops onto the seat on "can" (f446-461)
  const canK = smooth(ramp(f, 446, 461));
  // the storm cloud churns behind the truck (shot 7): slow scale + opacity breathing
  const cloudK = 0.5 + 0.5 * Math.sin(f * 0.11 + 0.7);
  // the shoe flies off Roy's foot on the strike (shot 8): a parabola + spin, f613-648
  const shoeK = smooth(ramp(f, 613, 648));
  // the fishing rod: bent by the trout from f686 (on "strike"), taut in shot 11,
  // dropped flat on the bank in shot 12
  const rodK = f < 649 ? 0 : f < 686 ? 0.3 : f < 832 ? smooth(ramp(f, 686, 707)) : f < 893 ? 0.9 : 0;
  const rodFlat = f >= 893 ? smooth(ramp(f, 893, 910)) : 0;
  // the trout: jumps at the line in shot 9, is hauled to the bear's mouth in shot 11,
  // flops on the bank in shot 12
  const troutJump = f >= 649 && f < 730 ? Math.max(0, Math.sin((f - 649) * 0.35)) * (f > 686 ? 1 : 0.4) : 0;
  const troutK = smooth(ramp(f, 857, 891)); // 0 at the line, 1 at the bear's mouth
  // the tally marks appear one by one on the record-book page (shot 10)
  const tallyN = f < 730 ? 0 : Math.min(7, Math.floor((f - 730) / 12) + 1);
  // the bear: hauls the trout (head down) in shot 11, runs in shot 12
  const snatchK = f < 832 ? 0 : smooth(ramp(f, 849, 880));
  const bearP = bearPos(f);
  const bearRun = f >= 914 ? walk(f, 914, 2.2).phase : 0;
  // the branch swing (shot 12): Roy winds up and swings on "drives" (f914-935)
  const swingK = smooth(ramp(f, 914, 935));
  // the pines sway (a slow breeze) and the pond water shimmers
  const swayK = Math.sin(f * 0.07);
  // flame flicker phase for Roy's burning hair (shot 5) — quantized in the card key
  const firePh = q(((f * 0.35) % 1 + 1) % 1, 1);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, fireK, lanternK, boltOn, boltPos, boltS, tX, tZ, wheelK, doorK, canK, cloudK,
    shoeK, rodK, rodFlat, troutJump, troutK, tallyN, snatchK, bearP, bearRun, swingK, swayK, firePh, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const RB = (T, o, pos, extra = {}) => ({ key: 'bear' + JSON.stringify(o), draw: (p) => T.bearFront(p, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'tower' || S.light === 'boot' ? '#c8c8d8' : S.light === 'truck' || S.light === 'stepout' ? '#d8d8d0' : S.light === 'station' || S.light === 'book' ? '#ffe0b0' : S.light === 'can' || S.light === 'follow' ? '#fff0d0' : S.light === 'bear' || S.light === 'branch' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'tower': {
      // nobody on screen: the tower, the bolt and the flames tell it.
      break;
    }
    case 'run': {
      // Roy bolts out of the tower door and runs east at 1.6 m/s; the camera
      // tracks him (camAt computes from the same walk()). The second bolt
      // cracks down a few feet behind him on "bolt." (f190) — he flinches.
      const wk = walk(f, 118, 1.6);
      const id = idl(f, 61);
      const struck = f >= 190;
      out.push(R(T, 'roy', { seed: 61, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: struck ? 'shock' : 'nervous',
        headTilt: q(id.headTilt + (struck ? -6 : 0), 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt + 4, 1), blink: blinkAt(f, 61) },
        [wk.dist, DECK, 1.5], { tint }));
      break;
    }
    case 'boot': {
      // Roy stands at the tower base, looking down at his burned boot: the hole
      // in the boot and the scorch strip up the leg (opts.scorch). A wisp of
      // smoke rises from the boot (a billboard in worldState). He stands clear
      // of the tower legs at (2.5, 3.5); no contact blob — the boot IS the
      // contact, and the blob read as a dark band across the frame (cast f0250).
      const id = idl(f, 61);
      out.push(R(T, 'roy', { seed: 61, scorch: true, L: 'hang', R: 'hang', expr: 'relief',
        headTilt: q(id.headTilt + 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [2.5, DECK, 3.5], { tint, blob: false }));
      break;
    }
    case 'truck': {
      // nobody on screen: the truck, the bolt in the trees and the cliff tell it.
      break;
    }
    case 'station': {
      // Roy flaps his jacket at his burning hair (hat off indoors, flame from
      // f372 on "ignites"). His arms alternate lift/wave as he beats at the flames.
      const id = idl(f, 61);
      const burning = f >= 372;
      const flap = Math.sin(f * 0.5) > 0;
      out.push(R(T, 'roy', { seed: 61, nohat: true, hairFire: burning, firePh: W.firePh, L: flap ? 'lift' : 'wave', R: flap ? 'wave' : 'lift', expr: burning ? 'shock' : 'nervous',
        headTilt: q(id.headTilt + (burning ? -4 : 0), 1), bob: id.bob, tilt: q(id.tilt + (burning ? 3 : 0), 1), blink: blinkAt(f, 61) },
        [60, DECK, 0], { tint }));
      break;
    }
    case 'can': {
      // Roy leans into the cab through the open door and sets the water can down
      // on the seat beside him (the can is a 3D prop, worldAt canK). His right
      // hand (belly pose) sits just above the can.
      const id = idl(f, 61);
      out.push(R(T, 'roy', { seed: 61, L: 'hang', R: 'belly', expr: 'calm',
        headTilt: q(id.headTilt + 4, 1), bob: id.bob, tilt: q(id.tilt + 2, 1), blink: blinkAt(f, 61) },
        [30.5, DECK, 1.3], { tint }));
      break;
    }
    case 'follow': {
      // nobody on screen: the driving truck and the storm cloud tell it.
      break;
    }
    case 'stepout': {
      // Roy steps out of the parked truck (two steps south, f579-601), looks up
      // at the sky, and is struck on "struck" (f613): arms thrown up, a shoe
      // flies off (3D, worldAt shoeK).
      const id = idl(f, 61);
      const wk = walk(f, 579, 0.8);
      const rz = Math.min(3.2, 1.2 + wk.dist);
      const struck = f >= 613;
      const out2 = struck ? 'up' : 'hang';
      out.push(R(T, 'roy', { seed: 61, walk: f < 601, step: q(wk.phase, 3), L: struck ? 'up' : 'swing', R: struck ? out2 : 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: struck ? 'shock' : 'calm',
        headTilt: q(id.headTilt + (f >= 601 && !struck ? -10 : struck ? -6 : 0), 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [34, DECK, rz], { tint }));
      break;
    }
    case 'pond': {
      // Roy stands at the south edge of the pool, fishing, rod bent; the bolt
      // hits the top of his head on "seven." (f696) and his hair smolders after.
      const id = idl(f, 61);
      const struck = f >= 696;
      out.push(R(T, 'roy', { seed: 61, smolder: struck, firePh: W.firePh, L: 'belly', R: 'belly', expr: struck ? 'shock' : 'calm',
        headTilt: q(id.headTilt + (struck ? -4 : 0), 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [90, DECK, 4.5], { tint }));
      break;
    }
    case 'book': {
      // nobody on screen: the record-book page and its tally marks tell it.
      break;
    }
    case 'bear': {
      // The bear at the pond's east edge hauls the trout off Roy's line (head
      // down, snatch 0->1); Roy stands at the south edge, his smoking head in
      // the frame, watching. Roy fishes from his spot at (90, 4.5) — the same
      // spot as shot 9, so the two pond shots match.
      const id = idl(f, 61);
      out.push(R(T, 'roy', { seed: 61, smolder: true, firePh: W.firePh, L: 'hang', R: 'hang', expr: 'shock',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [90, DECK, 4.5], { tint }));
      out.push(RB(T, { seed: 71, snatch: q(W.snatchK, 2), tilt: q(2 + 4 * W.snatchK, 1) },
        [W.bearP[0], DECK, W.bearP[2]], { tint, s: 1.0, yaw: -0.5 }));
      break;
    }
    case 'branch': {
      // Roy swings the branch on "drives" (f914-935): the branch (opts.branch)
      // sweeps from raised (-60 deg) to forward (-10 deg); the bear flees east
      // into the trees. His hair is still smoldering; he stands alone by the
      // pool at the end. Roy is on the bank at (93, 4.5) and the branch arm is
      // 'belly' (hand low) — the old 'lift' arm put the branch across his face
      // (cast test f0930).
      const id = idl(f, 61);
      const swing = lerp(-60, -10, W.swingK);
      out.push(R(T, 'roy', { seed: 61, branch: true, branchSwing: q(swing, 1), smolder: true, firePh: W.firePh, L: 'hang', R: 'belly', expr: 'stubborn',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt + 6 * W.swingK, 1), blink: blinkAt(f, 61) },
        [93, DECK, 4.5], { tint }));
      out.push(RB(T, { seed: 71, walk: true, run: true, step: q(W.bearRun, 3), tilt: q(6, 1) },
        [W.bearP[0], DECK, W.bearP[2]], { tint, s: 1.0, yaw: -1.2 }));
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
  // The boot smoke is a billboard in worldState now — the fxSmoke card drew
  // flat grey balloons (cast test f0250).
  return out;
};
