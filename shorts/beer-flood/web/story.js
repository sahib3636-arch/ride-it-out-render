// Shot plan for "The Day Beer Drowned a Street" — timed to voice.wav (33.42 s, 1003 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 80 words, 2.39 wps, 143.6 wpm.
// DO NOT speed the voice up; the shots are built to the full 33.42 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-162 | S2 188-349 | S3 364-466 | S4 486-551 | S5 575-685 |
// S6 705-800 | S7 823-875 | S8 891-935 | S9 951-991 | tail 992-1002.
// NOTE: steep high angles, never true top-down: cards are vertical billboards and vanish edge-on
// from directly above (YWS table-shot lesson).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1003, DECK = 2;
export const SHOTS = [
  { id: 'street', a: 0, b: 187, light: 'day' },
  { id: 'brewery', a: 188, b: 262, light: 'day' },
  { id: 'band', a: 263, b: 349, light: 'day' },
  { id: 'desk', a: 350, b: 466, light: 'warm' },
  { id: 'platform', a: 467, b: 526, light: 'day' },
  { id: 'burst', a: 527, b: 599, light: 'day' },
  { id: 'wall', a: 600, b: 704, light: 'day' },
  { id: 'wake', a: 705, b: 822, light: 'warm' },
  { id: 'inquest', a: 823, b: 882, light: 'warm' },
  { id: 'office', a: 883, b: 942, light: 'warm' },
  { id: 'closing', a: 943, b: 1002, light: 'day' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "slip" starts f317 — hoop drops 2 frames before; "burst." starts f542 — burst 2 frames before;
// "broke" starts f611 — wall collapses on the word.
export const SLIP_F = 315, BURST_F = 540, WALL_F = 611;

// ---------- lights ----------
export const LIGHTS = {
  day: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  warm: { az: 120, el: 40, sky: '#c8a070', ground: '#7a6a52', hemi: 1.0, sun: '#ffb46c', sunI: 2.2, fog: '#b08a68', fogNear: 40, fogFar: 500,
    skyTop: '#6a4a3a', skyHor: '#c8a070', sat: 1.1, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#ffd8a0', vig: 0.26, shadowExt: 14 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'street' || S.id === 'wall' || S.id === 'closing') L.shadowExt = 30;
  if (S.id === 'wall') L.az = 5; // sun from the east, behind the camera: the south-row houses'
  // shadows fall west along the row instead of across the southern half of the street (the huge
  // hard-edged foreground shadow), and nothing casts a band across the wave's east face
  if (S.id === 'brewery' || S.id === 'band' || S.id === 'platform' || S.id === 'burst') L.shadowExt = 12;
  if (S.id === 'desk' || S.id === 'wake' || S.id === 'inquest' || S.id === 'office') L.shadowExt = 10;
  return L;
};

// ---------- cameras ----------
// World: street (0,2,0), brewery (60,2,-30), desk (60,2,20), wake (-60,2,-30),
// inquest (-60,2,20), office (0,2,45). Rooms are 3-walled sets (north + sides, open to the
// south where the camera sits) with floors extending under the camera — the YWS interior pattern.
const CAMS = {
  // looking west down New Street from the east end: brewery wall at the far end, houses both sides
  street: [
    { f: 0, pos: [14, 4.5, 0], look: [-6, 3.5, 0], fov: 48 },
    { f: 187, pos: [13, 4.5, 0], look: [-6, 3.5, 0], fov: 47 },
  ],
  // brewery wide from the south: camera pulled back to z=-13, fov 54 — the 7 m vat filled the
  // whole frame at z=-18/fov 48 (frame only 4.8 m wide at the vat face) and Crick walked out of
  // frame; at 17.5 m the vat fills ~70% of the width and Crick reads small, as designed
  brewery: [
    { f: 188, pos: [60, 5.5, -13], look: [60, 4.5, -31], fov: 54 },
    { f: 262, pos: [60, 5.5, -14], look: [60, 4.5, -31], fov: 53 },
  ],
  // close-up on the vat's south face; Crick at frame left watching the hoop (was at (58,-26),
  // 2 m off-axis at 4.5 m — out of frame; now on the look axis at 8 m)
  band: [
    { f: 263, pos: [55.5, 5, -19], look: [60, 5, -30.5], fov: 44 },
    { f: 349, pos: [55.5, 5, -19.3], look: [60, 5, -30.5], fov: 44 },
  ],
  // steep high angle on the desk (not true top-down); camera lowered to y=7.2 so Crick's
  // writing arm reads instead of being hidden behind the desk top
  desk: [
    { f: 350, pos: [60, 7.2, 28], look: [60, 2.8, 20], fov: 44 },
    { f: 466, pos: [60, 7.1, 27.5], look: [60, 2.8, 20], fov: 43 },
  ],
  // medium side-on: camera shifted east so Crick (on the platform at x=55.5) is centred — the
  // old look point (56.5,4,-28) put him 4° off-axis and the barrel stack hid his lower body
  platform: [
    { f: 467, pos: [54, 4.5, -19.5], look: [56, 4, -28], fov: 42 },
    { f: 526, pos: [54.2, 4.5, -19.8], look: [56, 4, -28], fov: 42 },
  ],
  // wide low angle: pulled back to z=-14, fov 52 — at z=-19 the flying hoops (7.2 m across)
  // filled the frame as giant arcs and the wave read as flat floor
  burst: [
    { f: 527, pos: [56, 4.5, -14], look: [60, 4.5, -31], fov: 52 },
    { f: 599, pos: [56, 4.8, -15], look: [60, 4.5, -31], fov: 52 },
  ],
  // tracking side view from the street: the old camera (10,5,9) sat INSIDE the south-row house
  // at (8,8) — the frame was that house's interior brick wall. Now in the street (z=2).
  // Round 5: fov 50 -> 56 (a pull-back: the wave filled the whole frame at f700) and the wave
  // now ends at x=-12, so the street, the houses and the fallen wall read in depth.
  wall: [
    { f: 600, pos: [18, 5.5, 2], look: [-14, 4, 0], fov: 56 },
    { f: 704, pos: [19, 5.5, 2], look: [-14, 4, 0], fov: 56 }, // round 4: was dollying IN to (16,5.5,2) while the wave advanced — the two motions met and the wave filled the frame; now the camera holds/pulls back
  ],
  // steep high angle on the wake table; door on the north wall, water creeps in from behind the table
  wake: [
    { f: 705, pos: [-60, 8, -22], look: [-60, 2.8, -30], fov: 44 },
    { f: 822, pos: [-60, 7.8, -22.5], look: [-60, 2.8, -30], fov: 43 },
  ],
  // medium eye level down the inquest table; coroner at the north end
  inquest: [
    { f: 823, pos: [-60, 4.5, 28], look: [-60, 3.5, 20], fov: 42 },
    { f: 882, pos: [-60, 4.4, 27.6], look: [-60, 3.5, 20], fov: 42 },
  ],
  // close-up on the office counter; camera lowered and tilted up — the old y=4.2 camera left
  // the bottom 40% of the frame as empty floor below the counter
  office: [
    { f: 883, pos: [0, 3.6, 52], look: [0, 3.2, 45], fov: 40 },
    { f: 942, pos: [0, 3.5, 51.5], look: [0, 3.2, 45], fov: 40 },
  ],
  // slow DELIBERATE pull-back over the muddy street; families hold the final frame. The camera
  // stays IN the street (z=2) — the old path to (17,8.5,11) drifted behind the south-row houses
  closing: [
    { f: 943, pos: [12, 6, 2], look: [-4, 3.5, 0], fov: 46 },
    { f: 1002, pos: [15, 7, 2], look: [-4, 3.5, 0], fov: 50 }, // round 3: end closer so the families read bigger in the final frame
  ],
};
const KICKS = [{ f: BURST_F, a: 0.05 }, { f: WALL_F, a: 0.04 }];
export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // impact flip-shakes on the burst and the wall collapse
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0; // no flashes in this short — no time jumps, and the burst must be seen, not hidden
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'street': return { focus: dist(C.pos, [0, 3, 0]), cinf: 0 };
    case 'brewery': return { focus: dist(C.pos, [57, 3, -26]), cinf: 0 };
    case 'band': return { focus: dist(C.pos, [60, 5.5, -28]), cinf: 10 };
    case 'desk': return { focus: dist(C.pos, [60, 2.8, 20]), cinf: 0 };
    case 'platform': return { focus: dist(C.pos, [56, 4, -27]), cinf: 8 };
    case 'burst': return { focus: dist(C.pos, [60, 5, -31]), cinf: 0 };
    case 'wall': return { focus: dist(C.pos, [-14, 4, 0]), cinf: 0 };
    case 'wake': return { focus: dist(C.pos, [-60, 2.8, -30]), cinf: 0 };
    case 'inquest': return { focus: dist(C.pos, [-60, 3.5, 20]), cinf: 8 };
    case 'office': return { focus: dist(C.pos, [0, 3, 45]), cinf: 10 };
    case 'closing': return { focus: dist(C.pos, [-4, 3.5, 0]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const slip = f < 300 ? 0 : f <= 330 ? smooth(ramp(f, 300, 330)) : 1; // hoop slides down the vat f300-330, drops on "slip"
  const bulge = f >= 467 && f <= 526 ? 0.5 + 0.5 * Math.sin((f - 467) * 0.18) : 0; // vat bows out slowly on the platform
  const burst = f < BURST_F ? 0 : smooth(ramp(f, BURST_F, BURST_F + 12)); // vat splits, stays split
  const waveBrew = f < BURST_F ? 0 : f <= 599 ? smooth(ramp(f, BURST_F, 599)) : 1; // wave surges out of the brewery
  const waveStreet = f < 600 ? 0 : f <= 704 ? smooth(ramp(f, 600, 704)) : 1; // wave rolls down New Street
  const wallFall = f < WALL_F ? 0 : smooth(ramp(f, WALL_F, WALL_F + 34)); // rear wall cracks and collapses
  const creep = f < 705 ? 0 : f <= 822 ? smooth(ramp(f, 705, 822)) : 1; // water creeps under the wake-room door
  const coinSlide = f < 900 ? 0 : smooth(ramp(f, 900, 935)); // coin bag slides across the office counter
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, slip, bulge, burst, waveBrew, waveStreet, wallFall, creep, coinSlide, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'warm' ? '#ffe2c8' : '#ffffff';
  switch (S.id) {
    case 'street': {
      // three neighbours on their doorsteps, watching the flood roll in — they ACT: one points
      // down the street at the beer, one shields his eyes, one holds her shawl and shakes her head
      const t = f;
      const a = t < 90 ? { L: 'hang', R: 'point', expr: 'shock', headTilt: -4, tilt: 0 }
        : { L: 'hang', R: 'hang', expr: 'shock', headTilt: -6, tilt: -2 };
      const b = t < 60 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8, tilt: 4 }
        : t < 130 ? { L: 'hang', R: 'temple', expr: 'nervous', headTilt: 2, tilt: 2 }
        : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -6, tilt: 0 };
      const c = t < 80 ? { L: 'hang', R: 'cheek', expr: 'sad', headTilt: 8, tilt: 3 }
        : { L: 'hang', R: 'hang', expr: 'sad', headTilt: -3, tilt: 0 };
      // three neighbours WADING in the flood — all at d>=12 m from the camera so none is cut
      // at the frame edges (the mourner at (6,2) was half out of frame at 8 m)
      const cast = [['family', 91, [2, -2], a], ['worker', 92, [-4, 2], b], ['mourner', 93, [0, 2.5], c]];
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, headTilt: q(o.headTilt + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
    case 'brewery': {
      // Crick WALKS left-to-right in front of the vat (walk(), 1.1 m/s), then stops and looks up
      const w = walk(f, 188, 1.1, 0.8);
      const stopped = f >= 240;
      const x = 57 + Math.min(w.dist, 3); // walk path INSIDE the frame (frame at z=-25 is x 56..64)
      const ph = stopped ? 0 : ((f - 188) / 30 * 1.4) % 1;
      const sw = Math.sin(Math.PI * 2 * ph);
      const id = idl(f, 61);
      const settle = stopped ? 0.02 * Math.exp(-(f - 240) / 8) * Math.cos((f - 240) * 0.5) : 0;
      out.push(R(T, 'crick', { seed: 61, walk: !stopped, step: q(ph, 3), lift: 55,
        L: stopped ? 'hang' : 'swing', R: stopped ? 'hang' : 'swing', sw: q(sw, 2),
        expr: 'neutral',
        headTilt: q((stopped ? -8 : 0) + id.headTilt, 1),
        bob: q(stopped ? settle : 0.05 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
        tilt: q(stopped ? 0 : 1.6 * sw + id.tilt, 1), blink: blinkAt(f, 61) },
        [x, 2.07, -25], { tint, ground: 2.07 }));
      // worker hauling a barrel across the back of the room (east to west)
      const w2 = walk(f, 195, 0.9, 0.8);
      const x2 = 65 - Math.min(w2.dist, 4);
      const ph2 = ((f - 195) / 30 * 1.2) % 1;
      const id2 = idl(f, 62);
      out.push(R(T, 'worker', { seed: 62, walk: true, step: q(ph2, 3), lift: 50, L: 'belly', R: 'belly',
        sw: q(Math.sin(Math.PI * 2 * ph2), 2), expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: q(0.05 * Math.cos(4 * Math.PI * ph2) + id2.bob, 3),
        tilt: q(1.4 * Math.sin(Math.PI * 2 * ph2) + id2.tilt, 1), blink: blinkAt(f, 62) },
        [x2, 2.07, -34], { tint, ground: 2.07 }));
      // worker at the ladder, reaching up
      const id3 = idl(f, 63);
      out.push(R(T, 'worker', { seed: 63, L: 'hang', R: 'reach', lift: 0.4, expr: 'neutral',
        headTilt: q(-6 + id3.headTilt, 1), bob: id3.bob, tilt: q(id3.tilt, 1), blink: blinkAt(f, 63) },
        [63.5, DECK, -27], { tint }));
      break;
    }
    case 'band': {
      // Crick watches the hoop: calm, then his eyes widen as it slides (shock from f300), head follows it down
      const slipK = worldAt(f).slip;
      const id = idl(f, 61);
      const expr = slipK > 0.15 ? 'shock' : 'neutral';
      out.push(R(T, 'crick', { seed: 61, L: 'hang', R: slipK > 0.5 ? 'point' : 'hang', expr,
        headTilt: q(-2 + slipK * 14 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt + slipK * 4, 1), blink: blinkAt(f, 61) },
        [59, DECK, -26.5], { tint }));
      const id2 = idl(f, 63);
      out.push(R(T, 'worker', { seed: 63, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 63) },
        [61.5, DECK, -32], { tint }));
      break;
    }
    case 'desk': {
      // Crick leans over the desk and WRITES: his arm moves in small writing strokes, head bowed,
      // then he sits back and looks at the note (f440+) with a small satisfied nod
      const t = f - 350;
      const id = idl(f, 61);
      const writing = t < 90;
      const wob = writing ? 0.12 * Math.sin(t * 0.9) : 0; // quill strokes
      const expr = t < 90 ? 'neutral' : 'relief';
      out.push(R(T, 'crick', { seed: 61, L: 'hang', R: 'reach', lift: q(-0.6 + wob, 2), expr,
        headTilt: q((writing ? 10 : -2) + id.headTilt, 1), bob: id.bob, tilt: q((writing ? 8 : 0) + id.tilt, 1), blink: blinkAt(f, 61) },
        [60, DECK, 18.9], { tint }));
      break;
    }
    case 'platform': {
      // Crick on the platform HOLDING the note (both hands to his chest), watching the vat bulge;
      // a worker below looks up, worried, and backs away a step as the vat groans
      const id = idl(f, 61);
      out.push(R(T, 'crick', { seed: 61, L: 'belly', R: 'belly', expr: 'nervous',
        headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [55.5, 3.2, -27], { tint, ground: 3.2 }));
      const t = f - 467;
      const back = t < 25 ? 0 : Math.min((t - 25) / 30, 1) * 0.8; // worker backs away after f492
      const id2 = idl(f, 62);
      out.push(R(T, 'worker', { seed: 62, L: 'hang', R: 'hang', expr: 'nervous',
        headTilt: q(-8 + id2.headTilt, 1), bob: id2.bob, tilt: q(-2 + id2.tilt, 1), blink: blinkAt(f, 62) },
        [57.5 + back, DECK, -24.5], { tint }));
      break;
    }
    case 'burst': {
      // Crick RECOILS from the burst (tilt back, arm up, shock), then turns to run;
      // the worker RUNS south past the platform (walk, fast)
      const tw = worldAt(f).burst;
      const id = idl(f, 61);
      out.push(R(T, 'crick', { seed: 61, L: 'hang', R: tw > 0.3 ? 'up' : 'hang', expr: tw > 0.1 ? 'shock' : 'nervous',
        headTilt: q(-6 + tw * 10 + id.headTilt, 1), bob: id.bob, tilt: q(-14 * tw + id.tilt, 1), blink: blinkAt(f, 61) },
        [55.5, 3.2, -27], { tint, ground: 3.2 }));
      if (f >= 540) {
        const w = walk(f, 540, 2.2, 0.9);
        const x2 = 62 - Math.min(w.dist, 6); // round 3: the old start (64) put him 17° off-axis at f560, half cut by the frame's right edge
        const ph2 = ((f - 540) / 30 * 2.2) % 1;
        const id2 = idl(f, 62);
        out.push(R(T, 'worker', { seed: 62, walk: true, step: q(ph2, 3), lift: 70, L: 'swing', R: 'swing',
          sw: q(Math.sin(Math.PI * 2 * ph2), 2), expr: 'shock',
          headTilt: q(id2.headTilt, 1), bob: q(0.06 * Math.cos(4 * Math.PI * ph2) + id2.bob, 3),
          tilt: q(2 * Math.sin(Math.PI * 2 * ph2) + id2.tilt, 1), blink: blinkAt(f, 62) },
          [x2, 2.07, -25], { tint, ground: 2.07 }));
      }
      break;
    }
    case 'wall': {
      // Eleanor in the street looks up in shock as the wall cracks (no death shown — the shot
      // cuts before impact); two neighbours RUN east along the street away from the wave.
      // Round 5b: she was at (-9.5,-5.2) — inside the fallen north segment's footprint, so the
      // fallen wall hid her body for f640-f700 (only her head showed, crowded by the rubble).
      // She now stands clear in the middle of the street, east of the fallen segments' reach.
      const id = idl(f, 94);
      const shockK = worldAt(f).wallFall > 0.05 ? 1 : 0;
      out.push(R(T, 'eleanor', { seed: 94, L: 'hang', R: shockK ? 'up' : 'belly', expr: shockK ? 'shock' : 'neutral',
        headTilt: q((shockK ? -10 : 6) + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 94) },
        [-7, DECK, 0], { tint }));
      for (const [seed, f0, x0] of [[95, 615, -6], [96, 630, -4]]) {
        if (f < f0) continue;
        const w = walk(f, f0, 2.0, 0.9);
        const x = x0 + Math.min(w.dist, 12);
        const ph = ((f - f0) / 30 * 2.0) % 1;
        const idr = idl(f, seed);
        out.push(R(T, 'family', { seed, walk: true, step: q(ph, 3), lift: 65, L: 'swing', R: 'swing',
          sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: 'shock',
          headTilt: q(idr.headTilt, 1), bob: q(0.06 * Math.cos(4 * Math.PI * ph) + idr.bob, 3),
          tilt: q(2 * Math.sin(Math.PI * 2 * ph) + idr.tilt, 1), blink: blinkAt(f, seed) },
          [x, 2.07, seed === 95 ? 2.5 : -2.5], { tint, ground: 2.07 }));
      }
      break;
    }
    case 'wake': {
      // five mourners around the table in dark clothes — they ACT across the 3.9 s (never a frozen
      // tableau): heads bow, one wipes her eyes, one reaches to steady the coffin lid, one turns
      // to the door as the water comes in
      const t = f - 705;
      const cast = [
        ['mourner', 71, [-61.3, -28.6], t < 50 ? { L: 'hang', R: 'hang', expr: 'sad', headTilt: 10, tilt: 4 }
          : { L: 'hang', R: 'cheek', expr: 'sad', headTilt: 6, tilt: 2 }],
        ['mourner', 72, [-58.7, -28.6], t < 70 ? { L: 'hang', R: 'hang', expr: 'sad', headTilt: 12, tilt: 3 }
          : { L: 'hang', R: 'cheek', expr: 'sad', headTilt: 4, tilt: 0 }], // round 5: was R:'temple' — the temple pose draws a white "cuckoo swirl" beside the head, and at (-58.7,-28.6) it sat half off the frame's right edge as a stray spiral (f800); 'cheek' (wiping her eyes) draws no swirl
        ['family', 73, [-61.3, -31.4], t < 60 ? { L: 'hang', R: 'hang', expr: 'sad', headTilt: 8, tilt: 2 }
          : { L: 'hang', R: 'reach', expr: 'sad', headTilt: 2, tilt: 5, lift: 0.2 }],
        ['mourner', 74, [-58.7, -31.4], t < 80 ? { L: 'hang', R: 'hang', expr: 'sad', headTilt: 10, tilt: 3 }
          : { L: 'hang', R: 'hang', expr: 'sad', headTilt: -6, tilt: -2 }],
        ['family', 75, [-60, -33], t < 55 ? { L: 'hang', R: 'hang', expr: 'sad', headTilt: 12, tilt: 4 }
          : { L: 'hang', R: 'point', expr: 'sad', headTilt: -4, tilt: 2 }],
      ];
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, lift: o.lift || 0, headTilt: q(o.headTilt + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
    case 'inquest': {
      // coroner in a wig holds up the sheet; the jurors turn to listen, one nods, one shakes his head
      const t = f - 823;
      const idc = idl(f, 81);
      out.push(R(T, 'coroner', { seed: 81, L: 'hang', R: 'up', expr: 'stern',
        headTilt: q(-4 + idc.headTilt, 1), bob: idc.bob, tilt: q(idc.tilt, 1), blink: blinkAt(f, 81) },
        [-60, DECK, 17.5], { tint }));
      const cast = [
        ['juror', 82, [-62.2, 20], t < 30 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: 0, tilt: 0 }
          : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8, tilt: -3 }],
        ['juror', 83, [-62.2, 23], t < 45 ? { L: 'hang', R: 'hang', expr: 'stern', headTilt: 4, tilt: 2 }
          : { L: 'hang', R: 'cheek', expr: 'stern', headTilt: 2, tilt: 0 }],
        ['juror', 84, [-57.8, 20], t < 35 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -4, tilt: 0 }
          : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -10, tilt: -2 }],
        ['juror', 85, [-57.8, 23], t < 50 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: 6, tilt: 3 }
          : { L: 'hang', R: 'hang', expr: 'stern', headTilt: -2, tilt: 0 }],
      ]; // juror 86 REMOVED — he sat at (-60,25.5), 2.5 m from the camera, his head filling the frame
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, headTilt: q(o.headTilt + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
    case 'office': {
      // the clerk reaches for the coin bag as it slides across the counter toward him, then
      // lifts it (f920+) and nods — the bag's slide is a 3D prop in main.js, keyed to coinSlide
      const id = idl(f, 61);
      const slide = worldAt(f).coinSlide;
      const reach = slide > 0.1 ? 1 : 0;
      out.push(R(T, 'crick', { seed: 61, L: 'hang', R: reach ? 'reach' : 'hang', lift: q(reach * -0.5, 2),
        expr: slide > 0.8 ? 'relief' : 'neutral',
        headTilt: q(id.headTilt + reach * -4, 1), bob: id.bob, tilt: q(id.tilt + reach * 5, 1), blink: blinkAt(f, 61) },
        [0, DECK, 43.4], { tint }));
      break;
    }
    case 'closing': {
      // three family members stand in the mud with EMPTY OPEN HANDS — one slowly shakes his head,
      // one looks down at her empty hands, one looks up at the ruined houses
      const cast = [
        ['family', 91, [-2, 1.5], { L: 'hang', R: 'hang', expr: 'sad', headTilt: 10, tilt: 3 }],
        ['mourner', 92, [1.5, -1.5], { L: 'hang', R: 'hang', expr: 'sad', headTilt: 12, tilt: 2 }],
        ['family', 93, [4, 2], { L: 'hang', R: 'hang', expr: 'sad', headTilt: -6, tilt: -2 }],
      ];
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        const shake = who === 'family' && seed === 91 ? 3 * Math.sin((f - 943) * 0.12) : 0;
        out.push(R(T, who, { seed, ...o, headTilt: q(o.headTilt + shake + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  // street foam FX REMOVED (round 1): the fxDust puffs at s=1.2 read as giant white clouds that
  // covered the date plaque — the floodFoam plane already carries the foam
  if (S.id === 'burst') {
    // burstpuff FX REMOVED (round 1): fxDust at s=2.5 read as soap bubbles; the staves, hoops
    // and wave carry the burst — no FX card at all
  }
  if (S.id === 'wall') {
    // dust clouds where the wall comes down
    const k = q(clamp((f - WALL_F) / 20, 0, 0.7), 2);
    if (f >= WALL_F) {
      out.push(FX('walldust-' + k, (p) => T.fxDust(p, k, '#a89a88'), [-14, 4, 0], 3));
      out.push(FX('walldust2-' + k, (p) => T.fxDust(p, q(k * 0.8, 2), '#8a7a68'), [-12, 3, 3], 2));
    }
  }
  // Wake wisp REMOVED (round 5): the faint fxDust wisp at (-60,4.6,-30) sat directly on the
  // central mourner's head like a chef's hat in every frame and never read as candle smoke.
  // The wake shot keeps its motion from the mourners' acting, the creeping water and the
  // flickering candle glow — no wisp card at all.
  return out;
};
