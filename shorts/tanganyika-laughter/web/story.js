// Shot plan for "Tanganyika Laughter Epidemic" — timed to voice.wav (34.01 s, 1020 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 74 words, 2.18 wps, 131 wpm.
// DO NOT speed the voice up; the shots are built to the full 34.01 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-52 | S2 75-138 | S3 142-238 | S4 255-275 | S5 288-292 |
// S6 307-319 | S7 337-360 | S8 371-454 | S9 470-515 | S10 535-554 | S11 574-602 |
// S12 613-679 | S13 700-754 | S14 763-789 | S15 802-849 | S16 868-904 | S17 926-939 |
// S18 966-1006 | tail 1007-1019.
// NOTE: steep high angles (~30-35 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson, emu-war field
// shot). The laughter is STRAINED / involuntary, never joyful: squeezed-shut eyes, pained
// brows, wide-open mouths, tear streaks, clutching sides, doubled-over tilts, slumped
// figures (FACE.strain / FACE.faint, O.tears in roman.js). No names are invented for the
// three girls — none are recorded in any source; the story is carried by the school.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1020, DECK = 2;
export const SHOTS = [
  { id: 'school', a: 0, b: 74, light: 'day' },
  { id: 'close', a: 75, b: 141, light: 'class' },
  { id: 'top', a: 142, b: 254, light: 'class' },
  { id: 'symptoms', a: 255, b: 336, light: 'class' },
  { id: 'spread', a: 337, b: 469, light: 'class' },
  { id: 'gate', a: 470, b: 534, light: 'day' },
  { id: 'road', a: 535, b: 612, light: 'day' },
  { id: 'village', a: 613, b: 699, light: 'day' },
  { id: 'padlock', a: 700, b: 801, light: 'day' },
  { id: 'map', a: 802, b: 925, light: 'day' },
  { id: 'empty', a: 926, b: 1019, light: 'soft' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };
// involuntary laugh: alternating tilt + bob, phased per girl so a ripple runs desk to desk
const laugh = (f, seed, amp = 1, t0 = 0) => {
  const ph = f * 0.32 + seed * 1.7, k = smooth(ramp(f, t0, t0 + 18));
  return { tilt: q(amp * 7 * Math.sin(ph) * k, 1), bob: q(amp * 0.035 * Math.abs(Math.sin(ph)) * k, 3), headTilt: q(amp * 5 * Math.sin(ph + 1) * k, 1), k };
};

// "1962," f28-52 — the date plaque is up all of shot 1 | "laughing" f169-184 — the laugh
// starts, front row first | "tears," f262-275 | "fainting." f307-319 — the slumped girl
// goes limp | "95" f371-382 — the wall chart is up | "18 March." f504-515 — the gate
// pulls shut ~f520 | "home." f549-554 | "Nshamba." f670-679 | "reopened" f711-725 —
// the padlock swings off, the door opens f715 | "June." f783-789 — the lock clicks f785 |
// "1,000" f868-894 | "died." f927-939 | "why." f994-1006.
export const LAUGH_F = 169, GATE_F = 520, DOOR_F = 715, LOCK_F = 785, STING_F = 966;
export const JAM_F = LOCK_F; // kept name: main.js imports JAM_F (padlock click kick here)

// ---------- lights ----------
export const LIGHTS = {
  // tropical day on Lake Victoria: hard sun, blue sky, green ground
  day: { az: 130, el: 55, sky: '#b8d4e8', ground: '#7aa64c', hemi: 1.15, sun: '#fff2d0', sunI: 2.4, fog: '#cfe0b8', fogNear: 60, fogFar: 500,
    skyTop: '#3a90d8', skyHor: '#d8e8f2', sat: 1.06, waterDeep: '#2f6f8f', waterShal: '#5fa8bf', glint: '#e9f6ff', vig: 0.22, shadowExt: 30 },
  // classroom daylight: bright, warm-neutral, through the windows (steeper sun than
  // v1 so the desk shadows fall short on the north wall instead of a hard band)
  class: { az: 120, el: 50, sky: '#e8dcc0', ground: '#8a7a5a', hemi: 1.25, sun: '#fff0c8', sunI: 2.0, fog: '#c9b48a', fogNear: 20, fogFar: 300,
    skyTop: '#d8e8f2', skyHor: '#f2e8d0', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.24, shadowExt: 12 },
  // empty classroom, late afternoon: low golden sun through the window
  soft: { az: 250, el: 28, sky: '#e8c890', ground: '#8a6a48', hemi: 1.15, sun: '#ffb46c', sunI: 2.5, fog: '#d8b078', fogNear: 20, fogFar: 300,
    skyTop: '#7a8ab8', skyHor: '#f2c890', sunDisc: '#ffd8a0', sunSize: 0.008, sat: 1.08, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.26, shadowExt: 12 },
};
const _hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const _mixHex = (a, b, t) => '#' + _hex(a).map((v, i) => Math.round(lerp(v, _hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
// World: school exterior + lake (0,2,0); classroom (60,2,-30); school gate (-60,2,20);
// dirt road home (60,2,-60); Nshamba village (-60,2,-30); school door close-up (60,2,60);
// painted ground map (0,2,60).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. The classroom ceiling is gated off in the
// steep top shot only (main.js), so the room reads as a dollhouse from above.
const CAMS = {
  // wide on the mission school: whitewashed building, red roof, cross on the gable,
  // the lake visible to the left of the building. Camera 22 m off, fov 56 -> the 7 m
  // building spans about half the frame, the lake + canoes + far shore read beside it.
  school: [
    { f: 0, pos: [6, 6, 22], look: [-2, 3.5, -2], fov: 56 },
    { f: 74, pos: [5.6, 6, 21.4], look: [-2, 3.5, -2], fov: 55 },
  ],
  // close-up on the front row: three girls at their desks, nervous, before the laugh.
  // Camera 7.2 m off, fov 56, centred between the girls (60.75) and the board (60) so
  // all three girls AND the board text fit (round C: round B cut one girl and the "K").
  close: [
    { f: 75, pos: [60.4, 4.3, -24.8], look: [60.4, 3.8, -31.5], fov: 56 },
    { f: 141, pos: [60.4, 4.3, -25.1], look: [60.4, 3.8, -31.5], fov: 56 },
  ],
  // steep high angle (~34 deg down) over the classroom: rows of desks, the teacher at the
  // blackboard, the three front desks glowing. Camera 14 m off, fov 54.
  top: [
    { f: 142, pos: [60, 10, -17], look: [60, 2, -29.5], fov: 54 },
    { f: 254, pos: [60, 10, -17.3], look: [60, 2, -29.5], fov: 54 },
  ],
  // medium on the symptoms: doubled over, slumped, wiping tears — three girls across
  // the front rows. Camera 7.5 m off, fov 52 (round B: pulled back so all three fit).
  symptoms: [
    { f: 255, pos: [60, 4.4, -23.8], look: [60, 3.4, -30.5], fov: 52 },
    { f: 336, pos: [60, 4.4, -24.1], look: [60, 3.4, -30.5], fov: 52 },
  ],
  // wide lateral track along the desk rows: the laughter ripples desk to desk, the wall
  // chart above the blackboard. Camera drifts west->east across the room front.
  spread: [
    { f: 337, pos: [56.5, 4.3, -24.5], look: [59, 3.2, -30], fov: 54 },
    { f: 469, pos: [63.5, 4.3, -24.5], look: [61, 3.2, -30], fov: 54 },
  ],
  // tracking from the NORTH side of the gate, looking south: the girls walk TOWARD the
  // camera through the gate, the yard wall behind them as background (round B: the
  // south-side camera was blocked by that wall). The gate is pulled shut behind the
  // last of them (~f520). Camera east of the gate line, fov 52.
  gate: [
    { f: 470, pos: [-54.5, 4.6, 10], look: [-60.5, 3.2, 19.5], fov: 52 },
    { f: 534, pos: [-54.8, 4.6, 10.5], look: [-60.5, 3.2, 19.5], fov: 52 },
  ],
  // wide low angle on the dirt road home: girls walking with bundles, laughing mid-stride,
  // the hut village far ahead. Camera tracks the girls (look z follows their walk).
  road: [
    { f: 535, pos: [66, 4.2, -47], look: [60, 3, -54.5], fov: 52 },
    { f: 612, pos: [65.5, 4.2, -47.5], look: [60, 3, -57], fov: 51 },
  ],
  // wide on Nshamba village: round thatched huts, ~12 villagers doubled over laughing
  // between the huts. Camera 16 m off, fov 56 (round C: closer than round B so the
  // villagers fill more of the frame; the south-row huts no longer block the square).
  village: [
    { f: 613, pos: [-52, 6, -18], look: [-61, 2.8, -31], fov: 56 },
    { f: 699, pos: [-52.5, 6, -18.5], look: [-61, 2.8, -31], fov: 56 },
  ],
  // close-up on the school door: padlock + chain swing off, the door opens (f715), then
  // the chain loops back on and the lock clicks shut (f785). Camera 6.5 m off, fov 46.
  padlock: [
    { f: 700, pos: [60, 4.2, 66.5], look: [60, 3.6, 60], fov: 46 },
    { f: 801, pos: [60, 4.2, 66.2], look: [60, 3.6, 60], fov: 46 },
  ],
  // steep high angle (~34 deg down) over the painted ground map: a slow pan across the
  // 14 tiny schools. Camera 14 m off, fov 52.
  map: [
    { f: 802, pos: [0, 10, 72], look: [-2, 2, 60], fov: 52 },
    { f: 925, pos: [0, 10, 72], look: [2, 2, 60], fov: 52 },
  ],
  // held wide on the empty classroom: chairs askew, desks bare, sunlight through the
  // window, dust motes drifting. Camera 8 m off, fov 52.
  empty: [
    { f: 926, pos: [60, 4.6, -22.5], look: [60, 3.2, -30], fov: 52 },
    { f: 1019, pos: [60, 4.6, -22.8], look: [60, 3.2, -30], fov: 51 },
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
  // impact kicks: the padlock clicks shut (f785), the kicker sting (f966)
  const kicks = [{ f: LOCK_F, a: 0.04 }, { f: STING_F, a: 0.04 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'school': return { focus: dist(C.pos, [-2, 3.5, -2]), cinf: 0 };
    case 'close': return { focus: dist(C.pos, [60, 3.8, -31]), cinf: 8 };
    case 'top': return { focus: dist(C.pos, [60, 2, -29.5]), cinf: 0 };
    case 'symptoms': return { focus: dist(C.pos, [60, 3.4, -30.5]), cinf: 8 };
    case 'spread': return { focus: dist(C.pos, [60, 3.2, -30]), cinf: 0 };
    case 'gate': return { focus: dist(C.pos, [-60.5, 3.2, 19.5]), cinf: 0 };
    case 'road': return { focus: dist(C.pos, [60, 3, -62]), cinf: 0 };
    case 'village': return { focus: dist(C.pos, [-60, 3, -31]), cinf: 0 };
    case 'padlock': return { focus: dist(C.pos, [60, 3.6, 60]), cinf: 8 };
    case 'map': return { focus: dist(C.pos, [0, 2, 60]), cinf: 0 };
    case 'empty': return { focus: dist(C.pos, [60, 3.2, -30]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const sway = f; // grass sway phase (raw frame, used with sin in main.js)
  const gateSwing = f < GATE_F ? 0 : smooth(ramp(f, GATE_F, 534)); // the gate is pulled shut behind the last girl
  const doorOpen = f < DOOR_F ? 0 : f < 740 ? smooth(ramp(f, DOOR_F, 740)) : f < 760 ? 1 : 1 - smooth(ramp(f, 760, 782)); // the door opens (reopen 21 May), then closes again (June)
  const chainOff = f < 712 ? 0 : f < 735 ? smooth(ramp(f, 712, 735)) : f < 758 ? 1 : 1 - smooth(ramp(f, 758, 785)); // the chain + padlock swing off, then loop back on
  const schoolWalk = walk(f, 0, 1.1); // the girls cross the yard west->east (shot 1)
  const gateWalk = walk(f, 470, 2.8); // the girls hurry out through the gate (shot 6)
  const roadWalk = walk(f, 535, 1.1); // the girls walk home along the dirt road (shot 7)
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, sway, gateSwing, doorOpen, chainOff, schoolWalk, gateWalk, roadWalk, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
// classroom desk layout: 3 rows (z -31.4 / -29.8 / -28.2) x 6 desks (x 56.25 + i*1.5).
// Girls stand NORTH of their desks (z = deskZ - 0.55) so the desk occludes their legs:
// they read as seated at the desk, facing the camera (the flat-style convention).
const DESK_X = [56.25, 57.75, 59.25, 60.75, 62.25, 63.75];
const DESK_Z = [-31.4, -29.8, -28.2];
const GIRL_OUTFITS = ['schoolgirl', 'schoolgirl2', 'schoolgirl3'];

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'soft' ? '#ffd8b0' : S.light === 'class' ? '#fff2d8' : '#ffffff';
  switch (S.id) {
    case 'school': {
      // four girls in uniform walk across the yard in a line, west->east, before the episode
      const W = worldAt(f).schoolWalk;
      for (let i = 0; i < 4; i++) {
        const seed = 11 + i, ph = ((W.phase + i * 0.13) % 1);
        const id = idl(f, seed);
        const who = ['schoolgirl0', 'schoolgirl20', 'schoolgirl30', 'schoolgirl0'][i];
        out.push(R(T, who, { seed, walk: true, step: q(ph, 3), L: 'swing', R: 'swing', sw: q(Math.sin(ph * Math.PI * 2) * 0.5, 2),
          expr: 'neutral', headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(1.2 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, seed) },
          [1.5 + W.dist - i * 1.1, DECK, 5.5 + (i % 2) * 0.8], { tint }));
      }
      break;
    }
    case 'close': {
      // three girls at the front-row desks, nervous — the laugh has not started yet
      // (it starts at f169, in the next shot). One hand to her mouth, one clutching her
      // stomach, one wiping at her eyes.
      const poses = [
        { who: 'schoolgirl', seed: 21, x: 59.25, L: 'cheek', R: 'hang', expr: 'nervous' },
        { who: 'schoolgirl2', seed: 22, x: 60.75, L: 'belly', R: 'belly', expr: 'nervous' },
        { who: 'schoolgirl3', seed: 23, x: 62.25, L: 'cheek', R: 'cheek', expr: 'nervous' },
      ];
      for (const g of poses) {
        const id = idl(f, g.seed);
        out.push(R(T, g.who, { seed: g.seed, L: g.L, R: g.R, expr: g.expr,
          headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(2 + id.tilt, 1), blink: blinkAt(f, g.seed) },
          [g.x, DECK, -31.95], { tint }));
      }
      break;
    }
    case 'top': {
      // all 18 girls at their desks + the teacher at the blackboard. The laugh starts at
      // the front row (f161) and ripples down the rows (row B f190, row C f215).
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        const seed = 30 + r * 6 + c, t0 = 161 + r * 28 + c * 4;
        const lf = laugh(f, seed, 1, t0);
        const id = idl(f, seed);
        out.push(R(T, GIRL_OUTFITS[(r + c) % 3], { seed, L: 'belly', R: 'belly', expr: lf.k > 0.4 ? 'strain' : 'nervous',
          headTilt: q(lf.headTilt + id.headTilt, 1), bob: q(lf.bob + id.bob, 3), tilt: q(lf.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [DESK_X[c], DECK, DESK_Z[r] - 0.55], { tint }));
      }
      // the teacher at the blackboard, pointing, trying to restore order
      const idt = idl(f, 50);
      out.push(R(T, 'teacher', { seed: 50, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(-6 + idt.headTilt + 2 * Math.sin(f * 0.15), 1), bob: idt.bob, tilt: q(2 + idt.tilt, 1), blink: blinkAt(f, 50) },
        [60, DECK, -32.7], { tint }));
      break;
    }
    case 'symptoms': {
      // doubled over clutching her side | slumped across her desk, fainted | wiping tears
      const id1 = idl(f, 61), lf1 = laugh(f, 61, 0.8, 255);
      out.push(R(T, 'schoolgirl', { seed: 61, L: 'belly', R: 'belly', expr: 'strain',
        headTilt: q(-12 + lf1.headTilt + id1.headTilt, 1), bob: q(lf1.bob + id1.bob, 3), tilt: q(32 + lf1.tilt + id1.tilt, 1), blink: blinkAt(f, 61) },
        [59, DECK, -31.95], { tint }));
      const id2 = idl(f, 62), limp = smooth(ramp(f, 307, 319)); // she goes limp on "fainting."
      out.push(R(T, 'schoolgirl2', { seed: 62, L: 'hang', R: 'hang', expr: 'faint',
        headTilt: q(18 + limp * 8 + id2.headTilt, 1), bob: id2.bob, tilt: q(30 + limp * 6 + id2.tilt, 1), blink: blinkAt(f, 62) },
        [60.25, DECK, -30.5], { tint }));
      const id3 = idl(f, 63), lf3 = laugh(f, 63, 0.7, 255);
      out.push(R(T, 'schoolgirl3', { seed: 63, L: 'cheek', R: 'hang', expr: 'strain',
        headTilt: q(-6 + lf3.headTilt + id3.headTilt, 1), bob: q(lf3.bob + id3.bob, 3), tilt: q(8 + lf3.tilt + id3.tilt, 1), blink: blinkAt(f, 63) },
        [61.5, DECK, -31.95], { tint }));
      // the teacher, arms up, trying to restore order
      const idt = idl(f, 50);
      out.push(R(T, 'teacher', { seed: 50, L: 'up', R: 'up', expr: 'nervous',
        headTilt: q(-6 + idt.headTilt, 1), bob: idt.bob, tilt: q(2 + idt.tilt, 1), blink: blinkAt(f, 50) },
        [60, DECK, -32.7], { tint }));
      break;
    }
    case 'spread': {
      // the whole class laughing, the ripple running desk to desk — staggered laugh phases
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        const seed = 30 + r * 6 + c, t0 = 337 + (r * 6 + c) * 5;
        const lf = laugh(f, seed, 1, t0);
        const id = idl(f, seed);
        out.push(R(T, GIRL_OUTFITS[(r + c) % 3], { seed, L: 'belly', R: 'belly', expr: 'strain',
          headTilt: q(lf.headTilt + id.headTilt, 1), bob: q(lf.bob + id.bob, 3), tilt: q(lf.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [DESK_X[c], DECK, DESK_Z[r] - 0.55], { tint }));
      }
      const idt = idl(f, 50);
      out.push(R(T, 'teacher', { seed: 50, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(-6 + idt.headTilt + 2 * Math.sin(f * 0.15), 1), bob: idt.bob, tilt: q(2 + idt.tilt, 1), blink: blinkAt(f, 50) },
        [60, DECK, -32.7], { tint }));
      break;
    }
    case 'gate': {
      // four girls with bundles hurry out through the gate in two pairs; the gate is
      // pulled shut behind the last pair (~f520). They are still laughing as they leave.
      const W = worldAt(f).gateWalk;
      const pairs = [
        { z0: 23.5, xs: [-60.8, -59.4], seeds: [71, 72] },
        { z0: 21.8, xs: [-60.6, -59.6], seeds: [73, 74] },
      ];
      for (const pr of pairs) for (let i = 0; i < 2; i++) {
        const seed = pr.seeds[i], ph = ((W.phase + seed * 0.11) % 1);
        const lf = laugh(f, seed, 0.6, 470);
        const id = idl(f, seed);
        out.push(R(T, GIRL_OUTFITS[i % 3], { seed, walk: true, step: q(ph, 3), bundle: true, L: 'belly', R: 'belly', expr: 'strain',
          headTilt: q(lf.headTilt + id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + lf.bob + id.bob, 3), tilt: q(lf.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [pr.xs[i], DECK, pr.z0 - W.dist], { tint }));
      }
      break;
    }
    case 'road': {
      // five girls walk home along the dirt road with bundles, laughing mid-stride;
      // the hut village lies far ahead
      const W = worldAt(f).roadWalk;
      for (let i = 0; i < 5; i++) {
        const seed = 81 + i, ph = ((W.phase + i * 0.17) % 1);
        const lf = laugh(f, seed, 0.7, 535);
        const id = idl(f, seed);
        out.push(R(T, GIRL_OUTFITS[i % 3], { seed, walk: true, step: q(ph, 3), bundle: true, L: 'belly', R: 'belly', expr: 'strain',
          headTilt: q(lf.headTilt + id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + lf.bob + id.bob, 3), tilt: q(lf.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [58.6 + i * 0.7, DECK, -54 - ((i * 0.37) % 1) * 0.6 - W.dist], { tint }));
      }
      break;
    }
    case 'village': {
      // ~12 villagers, mostly young, doubled over laughing between the huts
      const V = [
        // [outfit, seed, x, z, tiltBase, poseL, poseR, laughAmp] — round B: all inside
        // the centre square (x -64.5..-58.5, z -33.5..-26.5) so the pulled-back camera
        // sees the whole laughing group with no hut between it and the camera
        ['schoolgirl', 91, -63, -28, 24, 'belly', 'belly', 1],
        ['schoolgirl2', 92, -61, -29.5, 18, 'belly', 'belly', 0.9],
        ['schoolgirl3', 93, -59, -28.5, 26, 'belly', 'belly', 1],
        ['villagerF', 94, -64.5, -31, 12, 'cheek', 'hang', 0.7],
        ['schoolgirl', 95, -62, -32.5, 20, 'belly', 'belly', 0.9],
        ['schoolgirl2', 96, -59.5, -31, 28, 'belly', 'belly', 1],
        ['villager', 97, -58.5, -30.5, 14, 'hang', 'belly', 0.7],
        ['schoolgirl3', 98, -63.5, -30, 22, 'belly', 'belly', 0.9],
        ['schoolgirl', 99, -60.5, -27.5, 16, 'cheek', 'hang', 0.8],
        ['villagerF', 100, -61.5, -26.5, 30, 'belly', 'belly', 1],
        ['schoolgirl2', 101, -64, -33, 10, 'hang', 'cheek', 0.6],
        ['villager', 102, -59, -33.5, 15, 'belly', 'hang', 0.7],
      ];
      for (const [who, seed, x, z, tiltB, LP, RP, amp] of V) {
        const lf = laugh(f, seed, amp, 613);
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: LP, R: RP, expr: 'strain',
          headTilt: q(lf.headTilt + id.headTilt, 1), bob: q(lf.bob + id.bob, 3), tilt: q(tiltB + lf.tilt + id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'padlock': {
      // nobody on screen: the padlock, chain and door tell it (3D props in main.js)
      break;
    }
    case 'map': {
      // nobody on screen: the painted map + tiny schools tell it (3D props in main.js)
      break;
    }
    case 'empty': {
      // nobody on screen: the empty classroom in silence (3D props in main.js)
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'school' || S.id === 'road' || S.id === 'village' || S.id === 'gate') {
    // warm dust drifting in the tropical air — the outdoors is never a still image.
    // Round C: the gate puff sat on the camera sightline at head height and covered a
    // girl; it moves to the west edge, near the ground, at half scale. The road puff
    // moves onto the road ahead of the girls (it was half out of frame at the left edge).
    const k = q(0.3 + 0.2 * Math.sin(f * 0.05), 2);
    const spots = { school: [-3, 3.4, -6, 1], road: [62.5, 2.3, -60, 0.6], village: [-62, 3.4, -33, 1], gate: [-64, 2.8, 14, 0.6] };
    const sp = spots[S.id];
    out.push(FX('dust-' + k, (p) => T.fxDust(p, k, '#e8dcc4'), [sp[0], sp[1], sp[2]], sp[3]));
  }
  if (S.id === 'close' || S.id === 'top' || S.id === 'symptoms' || S.id === 'spread' || S.id === 'empty') {
    // dust motes drifting in the window light over the classroom
    const k = q(0.15 + 0.1 * Math.sin(f * 0.04), 2);
    out.push(FX('motes-' + k, (p) => T.fxDust(p, k, '#fff2c8'), [62, 4.6, -29], 0.45));
  }
  return out;
};
