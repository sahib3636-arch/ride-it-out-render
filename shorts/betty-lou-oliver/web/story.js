// Shot plan for "The Woman Who Fell Seventy-Five Stories" — timed to voice.wav (34.79 s, 1044 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, 2.27 wps, 136 wpm.
// DO NOT speed the voice up; the shots are built to the full 34.79 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-217 | S2 250-396 | S3 421-445 | S4 460-525 | S5 558-600 |
// S6 626-652 | S7 676-735 | S8 751-792 | S9 811-885 | S10 900-931 | S11 954-1029 | tail 1030-1043.
// NOTE: steep high angles, never true top-down: cards are vertical billboards and vanish edge-on
// from directly above (YWS table-shot lesson). Betty is NEVER drawn lying flat: carried upright
// (shot 5), crouched gripping the rail (shot 8), helped to her feet (shot 10).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1044, DECK = 2;
export const SHOTS = [
  { id: 'tower', a: 0, b: 147, light: 'fog' },
  { id: 'crash', a: 148, b: 249, light: 'fog' },
  { id: 'hallway', a: 250, b: 396, light: 'warm' },
  { id: 'face', a: 397, b: 525, light: 'warm' },
  { id: 'rescuers', a: 526, b: 600, light: 'warm' },
  { id: 'cables', a: 601, b: 675, light: 'shaft' },
  { id: 'fall', a: 676, b: 750, light: 'shaft' },
  { id: 'carin', a: 751, b: 810, light: 'shaft' },
  { id: 'xsect', a: 811, b: 885, light: 'shaft' },
  { id: 'basement', a: 886, b: 953, light: 'dim' },
  { id: 'hospital', a: 954, b: 1043, light: 'bright' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "hits" f161-171 — the bomber meets the wall f161; "thrown" f327-334 — Betty thrown f327;
// "snap." f637-653 — cables snap f637; "falls" f681-688 — the car drops f681;
// "cushion" f857-870; "walks" f917-922 — Betty helped to her feet; "record" f989-998;
// white flash f1000-1005 covers the cut from the hospital corridor to the dawn tower.
export const CRASH_F = 161, THROW_F = 327, SNAP_F = 637, FALL_F = 681, FLASH_F = 1000;

// ---------- lights ----------
export const LIGHTS = {
  // foggy Manhattan morning: grey sky, fog swallows the tower top (fogFar 115 — the tower
  // crown at ~95 m from the camera fades into grey, reading as FOG, not a missing top)
  fog: { az: 120, el: 38, sky: '#9aa0a8', ground: '#6a6a62', hemi: 1.05, sun: '#e8e0d0', sunI: 1.8, fog: '#a8adb5', fogNear: 45, fogFar: 115,
    skyTop: '#7a828c', skyHor: '#b8bcc2', sat: 1.0, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#e8e8e8', vig: 0.22, shadowExt: 20 },
  warm: { az: 120, el: 40, sky: '#c8a070', ground: '#7a6a52', hemi: 1.0, sun: '#ffb46c', sunI: 2.2, fog: '#b08a68', fogNear: 40, fogFar: 500,
    skyTop: '#6a4a3a', skyHor: '#c8a070', sat: 1.1, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#ffd8a0', vig: 0.26, shadowExt: 14 },
  // the shaft: cold blue-grey dark, one work light; fog close so the shaft fades to black below
  shaft: { az: 90, el: 60, sky: '#3a4048', ground: '#2a2a30', hemi: 0.7, sun: '#c8d0e0', sunI: 1.4, fog: '#2e3238', fogNear: 8, fogFar: 60,
    skyTop: '#23262c', skyHor: '#3a4048', sat: 1.0, waterDeep: '#2a3238', waterShal: '#3a464e', glint: '#c8d8e8', vig: 0.3, shadowExt: 8 },
  dim: { az: 110, el: 45, sky: '#8a7a68', ground: '#5a5048', hemi: 0.85, sun: '#ffc890', sunI: 1.8, fog: '#6a5a48', fogNear: 20, fogFar: 200,
    skyTop: '#4a3a30', skyHor: '#8a7a68', sat: 1.05, waterDeep: '#3a3a40', waterShal: '#4a4a50', glint: '#ffd8a0', vig: 0.28, shadowExt: 12 },
  bright: { az: 140, el: 50, sky: '#d8e8f2', ground: '#8a8a7a', hemi: 1.25, sun: '#fff4e0', sunI: 2.6, fog: '#d8e8f2', fogNear: 40, fogFar: 500,
    skyTop: '#5a9ad4', skyHor: '#d8e8f2', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.18, shadowExt: 16 },
  // dawn over Manhattan: pink-orange horizon, the tower a dark silhouette with lit windows
  dawn: { az: 100, el: 12, sky: '#e8a880', ground: '#6a5a58', hemi: 0.9, sun: '#ffb060', sunI: 2.4, fog: '#d8a080', fogNear: 50, fogFar: 300,
    skyTop: '#7a5a90', skyHor: '#f0b080', sunDisc: '#ffe8c0', sunSize: 0.006, sat: 1.12, gain: '#ffe8d8', waterDeep: '#3a4a5a', waterShal: '#6a5a6a', glint: '#ffd8b0', vig: 0.24, shadowExt: 20 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'hospital' && f >= FLASH_F + 6) return { ...LIGHTS.dawn };
  if (S.id === 'tower' || S.id === 'crash') L.shadowExt = 30;
  if (S.id === 'hallway' || S.id === 'face' || S.id === 'rescuers') L.shadowExt = 10;
  if (S.id === 'cables' || S.id === 'fall' || S.id === 'carin') L.shadowExt = 8;
  // the cross-section dollhouse needs more light than the dark shaft: it must read as a
  // furnished cutaway, not a black void (round A: the back wall was unreadable)
  if (S.id === 'xsect') { L.shadowExt = 8; L.hemi = 1.1; L.sunI = 2.2; }
  if (S.id === 'basement') L.shadowExt = 12;
  return L;
};

// ---------- cameras ----------
// World: exterior (0,2,0) tower at (0,,-32); hallway (60,2,-30); lobby/car (60,2,20);
// shaft cables (-60,2,-30); fall shaft (-60,2,20); cross-section (0,2,60);
// basement (0,2,-60); hospital corridor (60,2,60).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the tower from the south-east: the whole tower in frame, top in fog
  tower: [
    { f: 0, pos: [16, 9, 46], look: [0, 30, -32], fov: 50 },
    { f: 147, pos: [15, 9, 45], look: [0, 30, -32], fov: 49 },
  ],
  // close-up on the impact point (78th-80th floors, y~40): the bomber's nose meets the wall
  crash: [
    { f: 148, pos: [12, 43, -6], look: [0, 40, -26], fov: 42 },
    { f: 249, pos: [11, 43, -7], look: [0, 40, -26], fov: 41 },
  ],
  // medium side view down the 80th-floor hallway: elevator doors on the north wall, Betty
  // by her car at frame left, the hallway running east. Round A: the camera was at z=-21
  // (9 m from the wall, fov 46) — the frame was only ±2.1 m wide, so Betty at x=57.5 and
  // the bench/plant were all out of frame. Now pulled back to z=-16, fov 56 (±4.2 m).
  hallway: [
    { f: 250, pos: [60, 5, -16], look: [60, 3.5, -30], fov: 56 },
    { f: 396, pos: [60, 5, -16.5], look: [60.5, 3.5, -30], fov: 55 },
  ],
  // close-up on Betty leaning against the wall: her face fills the frame, the thought bubble
  // with Oscar floats just above her head at frame right (camera pulled back to 5.2 m so
  // the 1.5 m bubble fits inside the frame — at 3.6 m the frame was only ±0.7 m wide)
  face: [
    { f: 397, pos: [59.8, 4.1, -25.6], look: [60.0, 3.9, -30.8], fov: 40 },
    { f: 525, pos: [59.8, 4.1, -25.9], look: [60.0, 3.9, -30.8], fov: 40 },
  ],
  // medium eye level on the lobby: the open car at centre, rescuers carrying Betty in.
  // Round A: the camera was at z=27.5 while the group started at z=26.2 — 1.3 m away, so
  // a rescuer's cap filled the frame and the car was a brown blur. Now the camera is at
  // z=31 and the group starts at z=25.5 (5.5 m away, the group just fits the frame).
  // Round D: the rescuers at dx ±1.2 were each ~50% cut at the frame edges (frame ±1.43 m
  // at the group, card half-width 0.68 m). Camera pulled back to z=33.5, fov 48, and the
  // rescuers moved inward to dx ±0.85 — both fully in frame with margin at f560.
  rescuers: [
    { f: 526, pos: [60, 4.5, 33.5], look: [60, 3.4, 20], fov: 48 },
    { f: 600, pos: [60, 4.5, 33], look: [60, 3.4, 20], fov: 47 },
  ],
  // extreme close-up on the six cables in the dark shaft. Round A: the camera was 9 m away
  // and the cables (r=0.07, dark iron) were invisible against the shaft wall. Now 6.5 m,
  // fov 46, and the cables are thicker + silver (see main.js cableMat).
  cables: [
    { f: 601, pos: [-60, 6.5, -23.5], look: [-60, 6.5, -30], fov: 46 },
    { f: 675, pos: [-60, 6.5, -24], look: [-60, 6.4, -30], fov: 46 },
  ],
  // tracking vertical: the camera follows the car down the shaft. Round A: the camera keys
  // interpolated with smootherstep while the car fell with gravity ease (t^2) — the car
  // drifted to the top of the frame and was cut off. Now camAt computes the camera from
  // the car's actual y each frame (see below), so the car stays centred.
  fall: [
    { f: 676, pos: [-60, 15, 30], look: [-60, 13.5, 20], fov: 46 },
    { f: 750, pos: [-60, 5, 30], look: [-60, 3.5, 20], fov: 46 },
  ],
  // close-up inside the falling car, through the open door: Betty crouched, gripping the rail.
  // Round A: the camera was 2.8 m from her face — her head filled the frame and her hands
  // and the rail were out of shot. Now pulled back to 3.7 m, fov 44, so her grip reads.
  carin: [
    { f: 751, pos: [60, 3.8, 23.5], look: [60, 2.9, 19.8], fov: 44 },
    { f: 810, pos: [60, 3.8, 23.3], look: [60, 2.9, 19.8], fov: 44 },
  ],
  // cutaway wide on the shaft dollhouse. Round A: the car sat at the frame's bottom edge and
  // the cable coil was cut off. Now pulled back to z=76, look y=7.5, fov 44.
  xsect: [
    { f: 811, pos: [0, 9.5, 76], look: [0, 7.5, 60], fov: 44 },
    { f: 885, pos: [0, 9.5, 75.5], look: [0, 7.5, 60], fov: 44 },
  ],
  // steep high angle on the basement floor: the mangled car centre, rescuers around it
  basement: [
    { f: 886, pos: [0, 10, -50], look: [0, 2.6, -60], fov: 44 },
    { f: 953, pos: [0, 9.8, -50.5], look: [0, 2.6, -60], fov: 43 },
  ],
  // hospital corridor: wide, slow pull-back as Betty walks east toward the window.
  // Round A: the look point was x=64 while Betty walks at x=57.5-59.4 — she was 27° off-axis
  // and out of frame (only the nurse showed). Now the look is x=61.5, centred on her path.
  // At f1006 the camera CUTS (under the flash) to the dawn tower.
  hospital: [
    { f: 954, pos: [54, 4.5, 68], look: [61.5, 3.2, 60], fov: 50 },
    { f: 999, pos: [53, 4.8, 68.5], look: [61.5, 3.2, 60], fov: 52 },
  ],
  dawn: [
    { f: 1006, pos: [16, 9, 46], look: [0, 30, -32], fov: 50 },
    { f: 1043, pos: [15, 9, 45], look: [0, 30, -32], fov: 49 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  let K = CAMS[S.id];
  // hospital: after the flash the camera is on the dawn tower (a hard cut under the flash)
  if (S.id === 'hospital' && f >= FLASH_F + 6) K = CAMS.dawn;
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // the fall shot: the camera tracks the car's ACTUAL y (same gravity ease as worldAt),
  // so the car stays centred instead of drifting out of frame (round A defect)
  if (S.id === 'fall') {
    const fallT = clamp((f - FALL_F) / (750 - FALL_F));
    const carY = 14 - (fallT * fallT) * 10;
    c = { pos: [-60, carY + 1, 30], look: [-60, carY - 0.5, 20], fov: 46, roll: 0 };
  }
  // impact shake on the crash, cable-snap shake, landing thud shake
  const kicks = [{ f: CRASH_F, a: 0.06 }, { f: SNAP_F, a: 0.04 }, { f: 879, a: 0.03 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // handheld shake inside the falling car (shot 8): small fast wobble on look + roll
  if (S.id === 'carin') {
    c.look = [c.look[0] + 0.12 * Math.sin(f * 0.9), c.look[1] + 0.1 * Math.sin(f * 1.3 + 2), c.look[2] + 0.1 * Math.sin(f * 0.7)];
    c.roll = (c.roll || 0) + 1.5 * Math.sin(f * 1.1);
  }
  // the 6-frame white flash covering the hospital -> dawn time jump
  c.flash = (f >= FLASH_F && f < FLASH_F + 6) ? 1 : 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'tower': return { focus: dist(C.pos, [0, 30, -32]), cinf: 0 };
    case 'crash': return { focus: dist(C.pos, [0, 40, -26]), cinf: 8 };
    case 'hallway': return { focus: dist(C.pos, [59, 3, -30]), cinf: 0 };
    case 'face': return { focus: dist(C.pos, [59.8, 3.9, -30.8]), cinf: 10 };
    case 'rescuers': return { focus: dist(C.pos, [60, 3.4, 21]), cinf: 8 };
    case 'cables': return { focus: dist(C.pos, [-60, 6.5, -30]), cinf: 10 };
    case 'fall': { const ft = Math.max(0, Math.min(1, (f - 681) / 69)); return { focus: dist(C.pos, [-60, 14 - ft * ft * 10, 20]), cinf: 0 }; }
    case 'carin': return { focus: dist(C.pos, [60, 3.1, 19.8]), cinf: 10 };
    case 'xsect': return { focus: dist(C.pos, [0, 8, 60]), cinf: 0 };
    case 'basement': return { focus: dist(C.pos, [0, 2.6, -60]), cinf: 0 };
    case 'hospital': return f >= FLASH_F + 6 ? { focus: dist(C.pos, [0, 30, -32]), cinf: 0 } : { focus: dist(C.pos, [59, 3, 60]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const crash = f < CRASH_F ? 0 : smooth(ramp(f, CRASH_F, CRASH_F + 7)); // hole opens on "hits"
  const smoke = f < CRASH_F ? 0 : Math.min(1, (f - CRASH_F) / 60); // smoke grows after the crash
  const plane = f < CRASH_F ? smooth(ramp(f, 0, CRASH_F)) : 1; // bomber glides in, meets the wall at f161
  const throwK = f < THROW_F ? 0 : smooth(ramp(f, THROW_F, THROW_F + 18)); // Betty arcs out of the car
  const bubble = f < 460 ? 0 : smooth(ramp(f, 460, 475)); // thought bubble fades in on "she'd rejoin"
  const fray = f < 601 ? 0 : f < SNAP_F ? smooth(ramp(f, 601, SNAP_F)) : 1; // cables fray strand by strand
  const snap = f < SNAP_F ? 0 : 1; // cables snap f637
  // the car falls with accelerating (gravity) ease: progress 0->1 over f681-750, ease-in squared
  const fallT = clamp((f - FALL_F) / (750 - FALL_F));
  const fall = fallT * fallT;
  const swirl = f < 811 ? 0 : Math.min(1, (f - 811) / 30); // air cushion swirls fade in
  const cut = f < 900 ? 0 : smooth(ramp(f, 900, 945)); // rescuers cut the roof open
  const lift = f < 916 ? 0 : smooth(ramp(f, 916, 945)); // Betty lifted out, helped to her feet
  const walkK = f < 954 ? 0 : clamp((f - 954) / 45); // hospital walk progress
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, crash, smoke, plane, throwK, bubble, fray, snap, fall, swirl, cut, lift, walkK, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'warm' ? '#ffe2c8' : S.light === 'shaft' ? '#d8dce4' : S.light === 'dawn' ? '#ffe0c0' : '#ffffff';
  switch (S.id) {
    case 'hallway': {
      // Betty stands by her open car (frame left), then the impact THROWS her f327: she arcs
      // out of the car, arms flung up, and lands crumpled by the wall; a colleague staggers
      // and steadies himself on the bench as plaster falls
      const k = worldAt(f).throwK;
      const bx = lerp(58, 60, k), bz = lerp(-32.6, -30.6, k);
      const by = DECK + Math.sin(Math.PI * k) * 0.6; // the arc of the throw
      const id = idl(f, 51);
      out.push(R(T, 'betty', { seed: 51, L: k > 0.1 ? 'up' : 'hang', R: k > 0.1 ? 'up' : 'hang',
        expr: k > 0.1 ? 'shock' : 'neutral',
        headTilt: q((k > 0.1 ? -10 : 0) + id.headTilt, 1), bob: id.bob,
        tilt: q(k * 22 + id.tilt, 1), blink: blinkAt(f, 51) },
        [bx, by, bz], { tint, ground: DECK }));
      const id2 = idl(f, 52);
      const stagger = k > 0.3 ? 1 : 0;
      out.push(R(T, 'rescuer', { seed: 52, L: 'hang', R: stagger ? 'up' : 'hang', expr: stagger ? 'shock' : 'neutral',
        headTilt: q((stagger ? -8 : 0) + id2.headTilt, 1), bob: id2.bob, tilt: q(stagger ? -8 : 0 + id2.tilt, 1), blink: blinkAt(f, 52) },
        [63.5, DECK, -28.5], { tint }));
      break;
    }
    case 'face': {
      // Betty leans against the wall, soot-smudged, eyes closed at first, then opening as she
      // hears "Tonight she'd rejoin her sailor husband, Oscar" — she turns toward the bubble
      const id = idl(f, 51);
      const awake = f > 440 ? 1 : 0;
      const look = f > 460 ? 1 : 0;
      out.push(R(T, 'betty', { seed: 51, L: 'hang', R: 'hang', expr: awake ? (look ? 'relief' : 'tired') : 'tired',
        headTilt: q((look ? -6 : 8) + id.headTilt, 1), bob: id.bob, tilt: q(-10 + id.tilt, 1), blink: blinkAt(f, 51) },
        [59.8, DECK, -30.8], { tint }));
      break;
    }
    case 'rescuers': {
      // Two rescuers CARRY Betty (upright, limp, eyes closed) from the lobby into the second
      // car (f558-590), set her down inside it, then step back. Betty is never lying flat.
      const t = f - 526;
      const carry = t < 64 ? smooth(ramp(f, 558, 590)) : 1; // they reach the car on "Rescuers put her"
      const bz = lerp(25.5, 21.2, carry);
      const setDown = t >= 64 ? smooth(ramp(f, 590, 600)) : 0;
      const by = DECK + (1 - setDown) * 0.18; // carried slightly off the floor, then set down
      for (const [seed, dx] of [[53, -0.85], [54, 0.85]]) { // round D: was ±1.2, half-cut at the edges
        const moving = t < 64;
        const ph = ((f - 540) / 30 * 1.1) % 1;
        const idr = idl(f, seed);
        out.push(R(T, 'rescuer', { seed, walk: moving, step: q(ph, 3), lift: 50, L: 'belly', R: 'belly',
          sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: 'stern',
          headTilt: q(-4 + idr.headTilt, 1), bob: q(moving ? 0.05 * Math.cos(4 * Math.PI * ph) + idr.bob : idr.bob, 3),
          tilt: q(moving ? 1.4 * Math.sin(Math.PI * 2 * ph) + idr.tilt : idr.tilt, 1), blink: blinkAt(f, seed) },
          [60 + dx, 2.07, bz + 0.4], { tint, ground: 2.07 }));
      }
      const idb = idl(f, 51);
      out.push(R(T, 'betty', { seed: 51, L: 'hang', R: 'hang', expr: 'tired',
        headTilt: q(6 + idb.headTilt, 1), bob: idb.bob, tilt: q(-14 + idb.tilt, 1), blink: 0 },
        [60, by, bz], { tint, ground: DECK }));
      break;
    }
    case 'carin': {
      // Betty crouched on the car floor, wide-open eyes, both hands reaching down to grip
      // the brass floor rail at her feet (round B: her arms hung at her sides and the rail
      // sat behind her, so the grip never read)
      const id = idl(f, 51);
      out.push(R(T, 'betty', { seed: 51, L: 'reach', R: 'reach', lift: q(-0.4, 2), expr: 'shock',
        headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(-6 + id.tilt, 1), blink: blinkAt(f, 51) },
        [60, DECK, 19.8], { tint, s: 0.78 }));
      break;
    }
    case 'basement': {
      // Two rescuers cut the mangled car's roof open (sawing arm + sparks), then lift Betty
      // out: she STANDS between them, supported, on "walks again" (f917)
      const t = f - 886;
      const id1 = idl(f, 53), id2 = idl(f, 54);
      const saw = t < 40 ? 0.3 * Math.sin(t * 1.4) : 0; // sawing arm rocks back and forth
      out.push(R(T, 'rescuer', { seed: 53, L: 'hang', R: 'reach', lift: q(0.3 + saw, 2), expr: 'stern',
        headTilt: q(-8 + id1.headTilt, 1), bob: id1.bob, tilt: q(6 + id1.tilt, 1), blink: blinkAt(f, 53) },
        [-1.6, DECK, -58.6], { tint }));
      out.push(R(T, 'rescuer', { seed: 54, L: 'belly', R: 'belly', expr: 'stern',
        headTilt: q(-4 + id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 54) },
        [1.6, DECK, -58.6], { tint }));
      const liftK = worldAt(f).lift;
      if (liftK > 0) {
        const idb = idl(f, 51);
        out.push(R(T, 'betty', { seed: 51, L: 'hang', R: 'hang', expr: liftK > 0.7 ? 'relief' : 'tired',
          headTilt: q(4 + idb.headTilt, 1), bob: idb.bob, tilt: q(-4 + idb.tilt, 1), blink: blinkAt(f, 51) },
          [0.3, DECK + (1 - liftK) * 0.5, -59.6], { tint, ground: DECK }));
      }
      break;
    }
    case 'hospital': {
      // Betty walks the corridor with a real walk cycle (both feet + shadow) toward the window;
      // a nurse waits by the window and waves as Betty nears it. After the flash (f1006+)
      // the camera is on the dawn tower — no actors.
      if (f >= FLASH_F + 6) break;
      const w = walk(f, 954, 1.1, 0.8);
      // round D: was 57.5 + min(dist, 1.9) — at f980 she was ~85% left of centre, her card
      // half off the frame (look axis x=61.5, camera looking NE). Now the walk runs
      // 60.0 -> 61.65, so she stays between ~6° left and centre for the whole walk.
      const x = 60.0 + Math.min(w.dist, 1.9); // 1.9 m of corridor in the 46-frame walk
      const ph = ((f - 954) / 30 * 1.4) % 1;
      const id = idl(f, 51);
      out.push(R(T, 'betty', { seed: 51, walk: true, step: q(ph, 3), lift: 55, L: 'swing', R: 'swing',
        sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: 'relief',
        headTilt: q(-2 + id.headTilt, 1), bob: q(0.05 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
        tilt: q(1.6 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, 51) },
        [x, 2.07, 60], { tint, ground: 2.07 }));
      const idn = idl(f, 55);
      const wave = f > 980 ? 0.4 * Math.sin((f - 980) * 0.5) : 0;
      out.push(R(T, 'nurse', { seed: 55, L: 'hang', R: f > 980 ? 'wave' : 'hang', wv: q(wave, 2), expr: 'grin',
        headTilt: q(-4 + idn.headTilt, 1), bob: idn.bob, tilt: q(idn.tilt, 1), blink: blinkAt(f, 55) },
        [65.5, DECK, 60], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'crash') {
    // smoke puffs at the jagged hole, growing after the impact — grey, never white clouds
    const k = q(clamp((f - CRASH_F) / 40, 0, 0.8), 2);
    if (f >= CRASH_F) {
      out.push(FX('smoke-' + k, (p) => T.fxDust(p, k, '#5a5650'), [0.5, 41, -25.5], 2.2));
      out.push(FX('smoke2-' + k, (p) => T.fxDust(p, q(k * 0.7, 2), '#6a655e'), [-1.5, 40, -25.5], 1.6));
    }
  }
  if (S.id === 'face') {
    // Oscar in the thought bubble: a small sailor card inside the bubble ring (the ring
    // itself is a billboard in main.js). He smiles and bobs gently.
    const b = worldAt(f).bubble;
    if (b > 0.05) {
      const id = idl(f, 56);
      out.push(FX('oscar-' + q(b, 2), (p) => T.romanFront(p, 'oscar', { seed: 56, L: 'hang', R: 'wave', wv: q(0.3 * Math.sin(f * 0.3), 2), expr: 'grin',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 56) }),
        [60.35, 4.3, -30.7], 0.32, { alpha: b }));
    }
  }
  if (S.id === 'fall') {
    // speed lines streaking past the car as it drops
    const k = worldAt(f).fall;
    if (k > 0.02) {
      out.push(FX('speed-' + q(k, 2), (p) => T.fxSpeed(p, k), [-60, 9, 21.5], 2.5));
    }
  }
  if (S.id === 'basement') {
    // sparks where the saw bites the roof (f900-945), fading as the cut finishes
    const k = worldAt(f).cut;
    if (k > 0.05 && k < 0.95) {
      out.push(FX('sparks-' + q(k, 2), (p) => T.fxSparks(p, (f % 5) / 5), [0, 4.3, -59.8], 0.8));
    }
  }
  return out;
};
