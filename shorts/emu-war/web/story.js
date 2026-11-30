// Shot plan for "The Army That Lost to Birds" — timed to voice.wav (33.26 s, 998 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, 2.38 wps, 143 wpm.
// DO NOT speed the voice up; the shots are built to the full 33.26 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-33 | S2 48-118 | S3 141-231 | S4 242-275 | S5 308-330 |
// S6 341-359 | S7 373-398 | S8 423-480 | S9 494-541 | S10 565-583 | S11 609-618 |
// S12 627-648 | S13 673-697 | S14 718-736 | S15 758-877 | S16 877-930 | S17 946-985 | tail 986-997.
// NOTE: steep high angles (~30 deg down), never true top-down: cards are vertical billboards
// and vanish edge-on from directly above (YWS table-shot lesson). No dead emus are shown:
// the "twelve kills" is told by the jam, not by bodies. The truck gun never fires
// successfully; the emus always outrun/outlast the soldiers.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 998, DECK = 2;
export const SHOTS = [
  { id: 'wheat', a: 0, b: 130, light: 'day' },
  { id: 'field', a: 131, b: 236, light: 'day' },
  { id: 'office', a: 237, b: 300, light: 'warm' },
  { id: 'camp', a: 301, b: 410, light: 'day' },
  { id: 'dam', a: 411, b: 487, light: 'day' },
  { id: 'jam', a: 488, b: 548, light: 'day' },
  { id: 'truck', a: 549, b: 608, light: 'day' },
  { id: 'gate', a: 609, b: 700, light: 'day' },
  { id: 'tent', a: 701, b: 760, light: 'lamp' },
  { id: 'report', a: 761, b: 876, light: 'lamp' },
  { id: 'dusk', a: 877, b: 997, light: 'dusk' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "birds." f108-118 — the lone emu stands calm | "20,000" f141-169 — emus scattered |
// "soldiers." f268-275 — the farmer points at the map | "Meredith" f308 — officer cap reveal |
// "Lewis guns," f345-359 — the guns on the ground | "1,000 emus" f424-453 — the dam mass |
// "jammed" f501-508 — the jam event f501 | "failed." f577-583 — the emu pulls ahead ~f577 |
// "Ridiculed," f609-618 — the newspaper goes up | "withdrew," f636-648 — the truck turns ~f640 |
// "10 December," f723-736 — Meredith writes | "986" f766-792 — report + cartridges |
// "Ten" f877-904 — the kicker sting f877.
export const JAM_F = 501, AHEAD_F = 577, PAPER_F = 609, TURN_F = 640, STING_F = 877;

// ---------- lights ----------
export const LIGHTS = {
  // wheat country day: hard Australian sun, pale blue sky, golden ground
  day: { az: 130, el: 55, sky: '#b8d4e8', ground: '#c9a24a', hemi: 1.15, sun: '#fff2d0', sunI: 2.4, fog: '#d8c890', fogNear: 60, fogFar: 500,
    skyTop: '#4a90d8', skyHor: '#d8e8f2', sat: 1.06, waterDeep: '#4a5240', waterShal: '#7a7050', glint: '#ffe8b0', vig: 0.22, shadowExt: 30 },
  // army office / tent lamplight: warm amber, dark wood and canvas
  warm: { az: 120, el: 40, sky: '#3a2a1e', ground: '#2a2018', hemi: 1.05, sun: '#ffc890', sunI: 2.3, fog: '#6a5238', fogNear: 20, fogFar: 300,
    skyTop: '#241a12', skyHor: '#8a6a48', sat: 1.08, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.26, shadowExt: 12 },
  lamp: { az: 120, el: 40, sky: '#2a1e16', ground: '#241a12', hemi: 0.95, sun: '#ffb46c', sunI: 2.1, fog: '#3a2a20', fogNear: 15, fogFar: 200,
    skyTop: '#1e150f', skyHor: '#4a3424', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.28, shadowExt: 10 },
  // dusk over the wheat: orange horizon, the field turning purple-gold
  dusk: { az: 250, el: 12, sky: '#e8a880', ground: '#6a4a38', hemi: 0.9, sun: '#ff9a50', sunI: 2.0, fog: '#c89068', fogNear: 50, fogFar: 420,
    skyTop: '#3a4a7a', skyHor: '#f0a068', sunDisc: '#ffd8a0', sunSize: 0.008, sat: 1.1, gain: '#ffe8d8', waterDeep: '#4a3a3e', waterShal: '#6a4a52', glint: '#ffd8b0', vig: 0.26, shadowExt: 25 },
};
const _hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const _mixHex = (a, b, t) => '#' + _hex(a).map((v, i) => Math.round(lerp(v, _hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
const _mixLight = (A, B, t) => {
  const L = { ...A };
  for (const k of ['sky', 'ground', 'sun', 'fog', 'skyTop', 'skyHor', 'waterDeep', 'waterShal', 'glint']) L[k] = _mixHex(A[k], B[k], t);
  for (const k of ['hemi', 'sunI', 'fogNear', 'fogFar', 'sat', 'vig', 'shadowExt']) L[k] = lerp(A[k], B[k], t);
  return L;
};
export const lightFor = (S, f) => {
  // the dusk shot: the light deepens over the held wide (f877-997)
  if (S.id === 'dusk') return _mixLight(LIGHTS.day, LIGHTS.dusk, smooth(ramp(f, 877, 997)));
  return { ...LIGHTS[S.light] };
};

// ---------- cameras ----------
// World: wheat field (0,2,0); office (60,2,-30); camp (-60,2,-30); dam (0,2,-60);
// dirt track (60,2,20); farm gate (-60,2,20); tent interior (60,2,60).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the wheat: soldiers aim the tripod gun at the lone emu. Camera 14 m off,
  // fov 50 -> frame ±3.3 m at the action, so gun + soldiers + emu all fit.
  wheat: [
    { f: 0, pos: [3.5, 4.2, 9.5], look: [0, 3.2, 0], fov: 50 },
    { f: 130, pos: [3.2, 4.2, 9.2], look: [0, 3.2, 0], fov: 49 },
  ],
  // steep high angle (~30 deg down) over the field: ~20 emus scattered, flattened patches.
  // Camera 11 m up, 15 m back, fov 52 -> the 18 m flock spread reads without squashing the cards.
  field: [
    { f: 131, pos: [3, 10, 12], look: [0, 2, -2], fov: 52 },
    { f: 236, pos: [4, 10, 11], look: [0, 2, -2], fov: 52 },
  ],
  // medium on the office counter: three farmers lean on it, one points at the wall map.
  office: [
    { f: 237, pos: [60, 4.6, -22], look: [60, 3.5, -31.5], fov: 52 },
    { f: 300, pos: [60, 4.6, -22.3], look: [60, 3.5, -31.5], fov: 52 },
  ],
  // medium on the camp: Meredith in front, two soldiers, two Lewis guns, crates, truck + tent.
  camp: [
    { f: 301, pos: [-54, 5, -18], look: [-60.5, 3.4, -30], fov: 52 },
    { f: 410, pos: [-54.5, 5, -18.5], look: [-60.5, 3.4, -30], fov: 51 },
  ],
  // wide on the dam: ~24 emus crowd the far bank to drink; a soldier crouches behind a
  // bush on the near side. Camera 16 m off, fov 52.
  dam: [
    { f: 411, pos: [0, 6, -44], look: [0, 2.5, -60], fov: 54 },
    { f: 487, pos: [0, 6, -44.5], look: [0, 2.5, -60], fov: 53 },
  ],
  // medium-close on the Lewis gun: the bent cartridge in the breech, the soldier crouched
  // beside it yanking at it. Blurred emus run off behind it. Camera 6 m off, fov 46.
  jam: [
    { f: 488, pos: [3.2, 3.8, -54], look: [0, 2.5, -60], fov: 46 },
    { f: 548, pos: [3, 3.8, -54], look: [0, 2.5, -60], fov: 46 },
  ],
  // tracking side view of the dirt track: the truck bounces along it, the emu runs alongside
  // and pulls ahead. The camera TRACKS the truck (camAt overrides pos/look from worldAt).
  truck: [
    { f: 549, pos: [60, 4.6, 28.5], look: [60, 3, 20], fov: 50 },
    { f: 608, pos: [60, 4.6, 28.5], look: [60, 3, 20], fov: 50 },
  ],
  // medium on the farm gate: the farmer holds up the newspaper; the truck turns back.
  gate: [
    { f: 609, pos: [-55.5, 4.8, 29], look: [-60.5, 3.4, 20], fov: 52 },
    { f: 700, pos: [-56, 4.8, 28.5], look: [-60.5, 3.4, 20], fov: 52 },
  ],
  // medium inside the tent at dusk: Meredith writes at the camp table, the lantern glows.
  tent: [
    { f: 701, pos: [60, 4.4, 66.8], look: [60, 3.0, 61], fov: 46 },
    { f: 760, pos: [60, 4.4, 66.5], look: [60, 3.0, 61], fov: 46 },
  ],
  // steep high angle (~30 deg down) on the camp table: the report + the heap of cartridges.
  report: [
    { f: 761, pos: [60, 6, 65], look: [60, 3.0, 60.8], fov: 46 },
    { f: 876, pos: [60, 6, 64.7], look: [60, 3.0, 60.8], fov: 46 },
  ],
  // held wide on the wheat at dusk: one emu stands tall among spent cartridges while the
  // army truck shrinks into the distance down the road.
  dusk: [
    { f: 877, pos: [5, 4.6, 10], look: [0, 3.2, 0], fov: 54 },
    { f: 997, pos: [4.6, 4.6, 9.6], look: [1, 3.2, -3], fov: 53 },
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
  // impact kicks: the gun jam (f501), the kicker sting (f877)
  const kicks = [{ f: JAM_F, a: 0.06 }, { f: STING_F, a: 0.04 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // the truck shot tracks the truck: the camera rides alongside it (x = 60 + truckX)
  if (S.id === 'truck') {
    const tx = 60 + worldAt(f).truckX;
    c = { pos: [tx, 5, 34], look: [tx - 1.5, 3, 20], fov: 56, roll: 0 }; // round D: fov 56 — the emu's 8 m pull-ahead needs the width
  }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'wheat': return { focus: dist(C.pos, [0, 3.2, 0]), cinf: 0 };
    case 'field': return { focus: dist(C.pos, [0, 2, -2]), cinf: 0 };
    case 'office': return { focus: dist(C.pos, [60, 3.8, -31.5]), cinf: 8 };
    case 'camp': return { focus: dist(C.pos, [-60.5, 3.4, -30]), cinf: 0 };
    case 'dam': return { focus: dist(C.pos, [0, 3, -60]), cinf: 0 };
    case 'jam': return { focus: dist(C.pos, [0, 2.5, -60]), cinf: 8 };
    case 'truck': return { focus: dist(C.pos, [60, 3, 20]), cinf: 0 };
    case 'gate': return { focus: dist(C.pos, [-60.5, 3.4, 20]), cinf: 8 };
    case 'tent': return { focus: dist(C.pos, [60, 3.4, 60.5]), cinf: 10 };
    case 'report': return { focus: dist(C.pos, [60, 2.6, 60.5]), cinf: 8 };
    case 'dusk': return { focus: dist(C.pos, [0, 3.2, 0]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const sway = f; // wheat sway phase (raw frame, used with sin in main.js)
  const jamK = f < JAM_F ? 0 : smooth(ramp(f, JAM_F, JAM_F + 8)); // the gun jams: the cartridge sticks, hands yank
  const yank = f < JAM_F + 4 ? 0 : smooth(ramp(f, JAM_F + 4, JAM_F + 18)); // the soldier yanks at the bent cartridge
  const truckX = lerp(-8, 8, clamp((f - 549) / 59)); // the truck drives west->east along the track (x -8..8 around station centre 60)
  const truckBob = Math.sin(f * 0.9) * 0.06 + Math.sin(f * 0.53) * 0.04; // the truck bounces on the ruts
  const emuLead = f < AHEAD_F ? 0 : smooth(ramp(f, AHEAD_F, 608)); // the emu pulls ahead of the truck
  const paperUp = f < PAPER_F ? 0 : smooth(ramp(f, PAPER_F, PAPER_F + 8)); // the farmer raises the newspaper
  const turn = f < TURN_F ? 0 : smooth(ramp(f, TURN_F, TURN_F + 30)); // the army truck turns back toward the gate
  const turnAway = f < TURN_F + 30 ? 0 : smooth(ramp(f, TURN_F + 30, 700)); // ...and drives off down the road
  const write = Math.sin(f * 0.35); // Meredith's writing hand scratches back and forth
  const lampFlick = 0.5 + 0.12 * Math.sin(f * 0.7) + 0.06 * Math.sin(f * 1.9); // the lantern flickers
  const truckAway = f < 877 ? 0 : smooth(ramp(f, 877, 997)); // the truck shrinks into the distance (dusk shot)
  const emuStep = f; // emu walking phase (raw frame)
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, sway, jamK, yank, truckX, truckBob, emuLead, paperUp, turn, turnAway, write, lampFlick, truckAway, emuStep, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });
const E = (T, o, pos, extra = {}) => ({ key: 'emu' + JSON.stringify(o), draw: (p) => T.emuFront(p, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

// deterministic scatter for the field shot: 20 emus across the wheat (seeded positions)
const FIELD_EMUS = (() => {
  let s = 1234567; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 20 }, (_, i) => ({
    x: -7 + rnd() * 14, z: -11 + rnd() * 18, seed: 100 + i, ph: rnd(), peck: rnd() < 0.45 ? 0.7 : 0, dir: rnd() < 0.5 ? -1 : 1,
  }));
})();
// the dam flock: 24 emus crowded on the far bank (x -9..9, z -63..-59), most drinking
const DAM_EMUS = (() => {
  let s = 7654321; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 24 }, (_, i) => ({
    x: -4.5 + rnd() * 9, z: -62.5 + rnd() * 3, seed: 200 + i, ph: rnd(), peck: rnd() < 0.6 ? 0.8 : 0.15, dir: rnd() < 0.5 ? -1 : 1,
  }));
})();

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'lamp' || S.light === 'warm' ? '#ffe2c8' : S.light === 'dusk' ? '#ffd8b0' : '#ffffff';
  switch (S.id) {
    case 'wheat': {
      // two soldiers flank the tripod Lewis gun, pointing at it / the emu; the lone emu stands calmly
      for (const [who, seed, dx, dz, LP, RP] of [['soldier', 11, -1.6, 1.2, 'hang', 'point'], ['soldier', 12, 1.6, 1.2, 'point', 'hang']]) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: LP, R: RP, expr: 'stern',
          headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(2 + id.tilt, 1), blink: blinkAt(f, seed) },
          [dx, DECK, dz], { tint }));
      }
      const ide = idl(f, 21);
      out.push(E(T, { seed: 21, peck: 0, bob: q(ide.bob, 3), tilt: q(ide.tilt, 1) }, [-2.2, DECK, -1], { tint, s: 1.05 }));
      break;
    }
    case 'field': {
      // ~20 emus scattered across the wheat, walking and pecking in small groups
      for (const e of FIELD_EMUS) {
        const ph = ((f - 131) / 30 * 0.9 + e.ph) % 1;
        const id = idl(f, e.seed);
        out.push(E(T, { seed: e.seed, walk: true, step: q(ph, 3), peck: q(e.peck * (0.4 + 0.3 * Math.sin(f * 0.05 + e.seed)), 2),
          bob: q(0.04 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(1.2 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1) },
          [e.x + Math.sin(f * 0.01 + e.seed) * 0.6, DECK, e.z], { tint, s: 1.15, yaw: e.dir > 0 ? 0 : Math.PI }));
      }
      break;
    }
    case 'office': {
      // three farmers lean on the counter; the middle one points at the wall map on "soldiers."
      const point = f >= 255; // the point lands as "farmers wanted soldiers" is spoken
      const farmers = [[61, 'farmer', -1.4, 'point'], [62, 'farmer2', 0, 'hang'], [63, 'farmer', 1.4, 'hip']];
      for (const [seed, who, dx, pose] of farmers) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: pose === 'point' && point ? 'point' : 'hang', R: pose === 'point' && point ? 'point' : (pose === 'hip' ? 'hip' : 'hang'),
          expr: 'stern', headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(3 + id.tilt, 1), blink: blinkAt(f, seed) },
          [60 + dx, DECK, -30.5], { tint }));
      }
      // the officer listens behind the counter, arms crossed
      const ido = idl(f, 64);
      out.push(R(T, 'meredith', { seed: 64, L: 'cross', R: 'cross', expr: 'neutral',
        headTilt: q(4 + ido.headTilt, 1), bob: ido.bob, tilt: q(-2 + ido.tilt, 1), blink: blinkAt(f, 64) },
        [62, DECK, -32], { tint })); // round B: 62.5 was just outside the right edge
      break;
    }
    case 'camp': {
      // Meredith in front in his peaked cap; two soldiers stand at ease by the Lewis guns
      const idm = idl(f, 71);
      out.push(R(T, 'meredith', { seed: 71, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(-4 + idm.headTilt, 1), bob: idm.bob, tilt: q(4 + idm.tilt, 1), blink: blinkAt(f, 71) },
        [-60.5, DECK, -28.5], { tint }));
      for (const [seed, dx, dz] of [[72, -2.2, 0.8], [73, 2.2, 0.8]]) {
        const id = idl(f, seed);
        out.push(R(T, 'soldier', { seed, L: 'hang', R: 'hang', expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [-60.5 + dx, DECK, -30 + dz], { tint }));
      }
      break;
    }
    case 'dam': {
      // ~24 emus crowd the far bank, most drinking; a soldier crouches behind a bush near side
      for (const e of DAM_EMUS) {
        const ph = ((f - 411) / 30 * 0.7 + e.ph) % 1;
        const id = idl(f, e.seed);
        out.push(E(T, { seed: e.seed, walk: true, step: q(ph, 3), peck: q(e.peck * (0.7 + 0.3 * Math.sin(f * 0.04 + e.seed)), 2),
          bob: q(0.03 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(id.tilt, 1) },
          [e.x + Math.sin(f * 0.008 + e.seed) * 0.4, DECK, e.z], { tint, s: 1.1, yaw: e.dir > 0 ? 0 : Math.PI }));
      }
      const ids = idl(f, 81);
      out.push(R(T, 'soldier', { seed: 81, L: 'hang', R: 'reach', lift: q(0.3, 2), expr: 'squint',
        headTilt: q(-6 + ids.headTilt, 1), bob: ids.bob, tilt: q(6 + ids.tilt, 1), blink: blinkAt(f, 81) },
        [3.5, DECK, -52], { tint }));
      break;
    }
    case 'jam': {
      // blurred emus run off behind the gun, scattering in every direction after the jam
      for (let i = 0; i < 5; i++) {
        const seed = 300 + i;
        const prog = clamp((f - JAM_F) / 45); // the flock scatters after the jam
        const ex = -6 + i * 3 + prog * (i % 2 ? 9 : -9);
        const ph = ((f - JAM_F) / 30 * 2.2 + i * 0.3) % 1;
        const id = idl(f, seed);
        out.push(E(T, { seed, walk: true, run: true, step: q(ph, 3), peck: 0,
          bob: q(0.07 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(8 + id.tilt, 1) },
          [ex, DECK, -64 - (i % 3)], { tint, s: 0.9 }));
      }
      // the soldier crouches beside the gun, yanking at the breech after f501
      const idj = idl(f, 82);
      const yankK = worldAt(f).yank;
      out.push(R(T, 'soldier', { seed: 82, L: 'lift', R: 'lift', expr: yankK > 0.3 ? 'shock' : 'stern',
        headTilt: q(-8 + idj.headTilt + yankK * -4, 1), bob: q(idj.bob + yankK * 0.03, 3),
        tilt: q(8 + idj.tilt, 1), blink: blinkAt(f, 82) },
        [0.9, DECK, -59.2], { tint, s: 0.9 }));
      break;
    }
    case 'truck': {
      // the truck bounces along the track (3D in main.js); a single emu runs alongside
      // and pulls ahead of it from f577
      const W = worldAt(f);
      const ex = 60 + W.truckX - 4.5 + W.emuLead * 8; // starts 4.5 m west (clear of the tray), ends 3.5 m ahead of the cab
      const ph = ((f - 549) / 30 * 2.4) % 1;
      const ide = idl(f, 91);
      out.push(E(T, { seed: 91, walk: true, run: true, step: q(ph, 3), peck: 0,
        bob: q(0.08 * Math.cos(4 * Math.PI * ph) + ide.bob, 3), tilt: q(10 + ide.tilt, 1) },
        [ex, DECK, 15.5], { tint, s: 1.0 })); // round D: 17.5 hid its body behind the tray // round D: 18.5 put it behind the tray, hidden
      // the gunner stands in the truck tray, holding the gun (rides the bounce via ground)
      const idg = idl(f, 92);
      out.push(R(T, 'soldier', { seed: 92, L: 'reach', R: 'reach', lift: q(0.4, 2), expr: 'shock',
        headTilt: q(-6 + idg.headTilt, 1), bob: q(idg.bob + W.truckBob * 0.5, 3),
        tilt: q(4 + idg.tilt, 1), blink: blinkAt(f, 92) },
        [60 + W.truckX - 2.2, DECK + 1.1 + W.truckBob, 20.6], { tint, s: 0.95 })); // round B: was at the cab, at ground level
      break;
    }
    case 'gate': {
      // the farmer holds up the newspaper (3D prop in main.js); two others wave their arms
      const idf = idl(f, 101);
      const up = worldAt(f).paperUp;
      out.push(R(T, 'farmer', { seed: 101, L: up > 0.5 ? 'up' : 'hang', R: up > 0.5 ? 'up' : 'hang', expr: 'stern',
        headTilt: q(-6 + idf.headTilt, 1), bob: idf.bob, tilt: q(2 + idf.tilt, 1), blink: blinkAt(f, 101) },
        [-60.5, DECK, 20], { tint }));
      for (const [seed, who, dx] of [[102, 'farmer2', -2], [103, 'farmer', 2]]) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: 'wave', R: 'wave', wv: q(0.3 * Math.sin(f * 0.3 + seed), 2), expr: 'stern',
          headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(3 + id.tilt, 1), blink: blinkAt(f, seed) },
          [-60.5 + dx, DECK, 20.5], { tint }));
      }
      break;
    }
    case 'tent': {
      // Meredith writes at the camp table; the lantern glows beside him
      const idm = idl(f, 71);
      const wr = worldAt(f).write;
      out.push(R(T, 'meredith', { seed: 71, L: 'hang', R: 'belly', expr: 'neutral',
        headTilt: q(8 + idm.headTilt + wr * 1.5, 1), bob: idm.bob, tilt: q(6 + idm.tilt, 1), blink: blinkAt(f, 71) },
        [59.4, DECK, 62.2], { tint, s: 0.95 })); // round B: seated behind the table he read as a floating head
      break;
    }
    case 'report': {
      // nobody on screen: the report + cartridges tell it (3D props in main.js)
      break;
    }
    case 'dusk': {
      // one emu stands tall among spent cartridges; the truck shrinks away (3D in main.js)
      const ide = idl(f, 21);
      const peckK = 0.25 + 0.25 * Math.sin(f * 0.03); // mostly standing tall, occasional peck — alive, not a statue
      out.push(E(T, { seed: 21, peck: q(peckK, 2), bob: q(ide.bob, 3), tilt: q(ide.tilt, 1) },
        [-1.8, DECK, -1.5], { tint, s: 1.1 })); // round C: -2.5 was cut at the left edge after the pan
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'wheat' || S.id === 'field' || S.id === 'dusk') {
    // heat shimmer / dust drifting over the wheat — the field is never a still image
    const k = q(0.3 + 0.2 * Math.sin(f * 0.05), 2);
    out.push(FX('dust-' + k, (p) => T.fxDust(p, k, '#e8dcc4'), [-3, 3.2, -6], 1.0)); // round B: was a white cotton ball on the fence
  }
  if (S.id === 'dam') {
    // dust rising where the emus crowd the bank + a splash where they drink
    const k = q(clamp((f - 420) / 40, 0, 0.8), 2);
    out.push(FX('damdust-' + k, (p) => T.fxDust(p, k, '#c9b48a'), [-4, 3, -61], 1.4));
    if (f > 440) out.push(FX('damsplash-' + q((f % 20) / 20, 2), (p) => T.fxSplash(p, (f % 20) / 20), [4, 2.5, -61], 0.5)); // round A: s=0.9 read as a blue starburst
  }
  if (S.id === 'truck') {
    // dust cloud billowing behind the bouncing truck
    const k = q(0.4 + 0.3 * Math.sin(f * 0.08), 2);
    const W = worldAt(f);
    out.push(FX('truckdust-' + k, (p) => T.fxDust(p, k, '#c9a06a'), [60 + W.truckX - 5, 3, 20], 1.8)); // round C: -3 hid the emu
  }
  return out;
};
