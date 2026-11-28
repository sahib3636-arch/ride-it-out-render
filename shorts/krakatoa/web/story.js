// Shot plan for "Krakatoa" — timed to voice.mp3 (19.05 s, 30 fps, 572 frames).
// Sentence times (frames): S1 11-106 "At 10:02 AM on 27 August 1883, Krakatoa exploded." |
// S2 121-192 "On Rodrigues, 3,000 miles away, people heard the blast." |
// S3 201-234 "But the sound was not the story." |
// S4 244-313 "The explosion shoved a pressure wave through the air, and it did not stop." |
// S5 323-343 "It crossed oceans." | S6 350-371 "It crossed continents." |
// S7 379-405 "It circled the entire Earth." |
// S8 418-479 "Barometers in about 50 cities around the world recorded it." |
// S9 492-555 "One volcano, and the whole planet had logged the blast." | tail 556-571 freeze.
import { idle, blinkAt, q } from './motion.js';

export const FPS = 30, TOTAL = 572, DECK = 2;
export const SHOTS = [
  { id: 'blast', a: 0, b: 106, light: 'day' },
  { id: 'beach', a: 107, b: 200, light: 'day' },
  { id: 'ear', a: 201, b: 243, light: 'day' },
  { id: 'wave', a: 244, b: 322, light: 'golden' },
  { id: 'track', a: 323, b: 378, light: 'day' },
  { id: 'circle', a: 379, b: 417, light: 'day' },
  { id: 'desks', a: 418, b: 491, light: 'day' },
  { id: 'globe', a: 492, b: 571, light: 'day' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
// idle life, quantised so the card canvas redraws only on visible change
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// ---------- lights ----------
export const LIGHTS = {
  day: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  golden: { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
    skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.12, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
    glint: '#ffe2a8', vig: 0.26, shadowExt: 18 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'blast') L.shadowExt = 45;
  if (S.id === 'beach') L.shadowExt = 25;
  if (S.id === 'ear') L.shadowExt = 8;
  if (S.id === 'wave') L.shadowExt = 45;
  if (S.id === 'track') L.shadowExt = 40;
  if (S.id === 'circle') L.shadowExt = 30;
  if (S.id === 'desks') L.shadowExt = 14;
  if (S.id === 'globe') L.shadowExt = 30;
  return L;
};

// ---------- cameras ----------
// keys: { f, pos, look, fov, roll }. Smootherstep glides between keys; every hold creeps.
// World: volcano island (0,2,-30), beach men (x -4..4, z -12), globe (60,12,-20), desks (x -57.6..-52.4, z 5), terrain strip x 14..60 z -25.
const CAMS = {
  blast: [
    { f: 0, pos: [0, 7, 32], look: [0, 12, -30], fov: 50 },
    { f: 60, pos: [0, 7.2, 31], look: [0, 12, -30], fov: 49 },
    { f: 106, pos: [0, 7.5, 30], look: [0, 12.2, -30], fov: 48 },
  ],
  beach: [
    { f: 107, pos: [0, 5, 0], look: [0, 3.3, -12], fov: 47 },
    { f: 200, pos: [0, 4.9, -0.4], look: [0, 3.3, -12], fov: 47 },
  ],
  // f201: true face close-up — head 0.53 m (headBlob a=118, card 2.25 m/1000u), centre y 3.55.
  // fov 26 at d 2.4 m: head 0.53/(2*2.4*tan13) = 0.49 of frame height; the hand-to-ear
  // sits at +0.28 m from centre, so 50% is the geometric max before it clips the edge.
  // Low camera looking up ~29 deg so the sky, not the volcano slope, is behind his head;
  // pull back to the old wide framing by f243.
  ear: [
    { f: 201, pos: [0, 2.7, -9.8], look: [0, 3.55, -12], fov: 26 },
    { f: 243, pos: [0, 4.6, -2.5], look: [0, 3.6, -12], fov: 40 },
  ],
  // pull back and up, far south of the cone, looking down ~25 deg across the sea:
  // the ring's near + far arcs curve across the water, the cone sits small in the top third
  wave: [
    { f: 244, pos: [0, 4.6, -2.5], look: [0, 3.6, -12], fov: 40 },
    { f: 280, pos: [0, 30, 55], look: [0, 2, -2], fov: 40 },
    { f: 322, pos: [0, 34, 72], look: [0, 2, 0], fov: 42 },
  ],
  // high (y 18) and tilted down ~35 deg so the strip's TOP surface, not its side wall, is in frame.
  // The track ends at x=40 / look 44: any further east and the globe station (x=60, r=6, 12 m
  // tall) enters the frame's top-right corner, so the ring and the features are compressed west.
  track: [
    { f: 323, pos: [24, 18, -2], look: [28, 2, -25], fov: 46 },
    { f: 378, pos: [40, 18, -2], look: [44, 2, -25], fov: 46 },
  ],
  circle: [
    { f: 379, pos: [60, 50, -13], look: [60, 12, -20], fov: 42 },
    { f: 417, pos: [60, 46, -13], look: [60, 12, -20], fov: 42 },
  ],
  desks: [
    { f: 418, pos: [-55, 3.7, 8.6], look: [-55, 3.4, 5.5], fov: 40 },
    { f: 455, pos: [-55, 3.7, 8.4], look: [-55, 3.4, 5.5], fov: 39 },
    { f: 456, pos: [-55, 4.6, 19], look: [-55, 3, 5], fov: 50 },
    { f: 491, pos: [-55, 4.4, 18.6], look: [-55, 3, 5], fov: 49 },
  ],
  // closer + narrower (fov 40) so the globe fills the frame and the terrain-strip cities
  // fall out of frame / behind the globe; slight up-tilt at the end keeps the strip top out
  globe: [
    { f: 492, pos: [60, 12.5, -8], look: [60, 12, -20], fov: 40 },
    { f: 530, pos: [60, 12.8, -3], look: [60, 12.3, -20], fov: 40 },
    { f: 571, pos: [60, 11.5, 1], look: [60, 13, -20], fov: 40 },
  ],
};
const KICKS = [{ f: 95, a: 0.05 }];
export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // impact flip-shake on the explosion
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // white flash ONLY on the explosion (f95-100)
  c.flash = f >= 95 && f < 101 ? (1 - (f - 95) / 6) * 0.9 : 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'blast': return { focus: dist(C.pos, [0, 12, -30]), cinf: 0 };
    case 'beach': return { focus: dist(C.pos, [0, 3.2, -12]), cinf: 4 };
    case 'ear': return { focus: dist(C.pos, [0, 3.6, -12]), cinf: 12 };
    case 'wave': return { focus: dist(C.pos, [0, 3, -30]), cinf: 0 };
    case 'track': return { focus: dist(C.pos, [38, 4, -25]), cinf: 0 };
    case 'circle': return { focus: dist(C.pos, [60, 12, -20]), cinf: 0 };
    case 'desks': return f < 456 ? { focus: dist(C.pos, [-55, 3.5, 5.5]), cinf: 10 } : { focus: dist(C.pos, [-55, 3, 5]), cinf: 4 };
    case 'globe': return { focus: dist(C.pos, [60, 12, -20]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const boom = f < 95 ? 0 : smooth(ramp(f, 95, 106)); // 0..1, stays 1 (volcano stays blown apart)
  let ring = 0; // pressure-wave ring radius (m), centred on the volcano — capped at 30 in shot 4 so the near arc never swamps the frame, then 30→44 across the track shot (44 keeps the ring's crossing point with the camera, which must end at x=40 so the globe stays out of frame)
  if (f >= 201 && f <= 243) ring = lerp(0, 15, smooth(ramp(f, 201, 243)));
  else if (f >= 244 && f <= 322) ring = lerp(15, 30, smooth(ramp(f, 244, 322)));
  else if (f >= 323 && f <= 378) ring = lerp(30, 44, smooth(ramp(f, 323, 378)));
  else if (f > 378) ring = 44;
  const globeRing = f < 323 ? 1 : f <= 417 ? lerp(1, 6.5, smooth(ramp(f, 323, 417))) : 6.5; // gold ring growing out of the globe
  const wrap = f < 379 ? 0 : smooth(ramp(f, 379, 417)); // second ring closing the circle, 0..1
  const needle = f < 460 ? -0.5 : f < 479 ? -0.5 + (f - 460) / 19 * 1.4 + 0.08 * Math.sin(f * 2.2) : 0.9; // barometer needle jump on "recorded"
  const pins = f >= 492;
  return { boom, ring, globeRing, wrap, needle, pins };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'golden' ? '#ffe2c8' : '#ffffff';
  switch (S.id) {
    case 'beach': {
      // 5 villagers on the sand; all snap heads toward the sea on "heard" (f~165-173)
      const snap = f < 165 ? 0 : f < 173 ? (f - 165) / 8 : 1;
      const shock = f >= 173;
      for (const [who, seed, x] of [['civA', 11, -2], ['civB', 12, -1], ['civC', 13, 0], ['workA', 14, 1], ['workB', 15, 2]]) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, expr: shock ? 'shock' : 'neutral', look: q(snap * 0.8, 2), headTilt: q(-6 * snap + id.headTilt, 1), bob: q(id.bob + (f >= 168 && f < 174 ? 0.03 : 0), 3), tilt: id.tilt, blink: blinkAt(f, seed) }, [x, DECK, -12], { tint }));
      }
      break;
    }
    case 'ear': {
      // one man, hand cupped to his ear, listening
      const id = idl(f, 51);
      out.push(R(T, 'civA', { seed: 51, L: 'hang', R: 'cheek', expr: 'squint', look: 0.4, headTilt: q(-8 + id.headTilt, 1), bob: id.bob, tilt: id.tilt, blink: blinkAt(f, 51) }, [0, DECK, -12], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'blast' && f >= 95) {
    // dark smoke plume rising off the blown cone
    const k = q(clamp((f - 95) / 45, 0, 0.85), 2);
    out.push(FX('smoke1-' + k, (p) => T.fxDust(p, k, '#4a4038'), [0, 15, -30], 8));
    out.push(FX('smoke2-' + k, (p) => T.fxDust(p, q(Math.max(0, k - 0.15), 2), '#5a4a3a'), [-4, 17, -30], 6));
    out.push(FX('smoke3-' + k, (p) => T.fxDust(p, q(Math.max(0, k - 0.25), 2), '#3a3230'), [4, 18, -30], 7));
  }
  if (S.id === 'beach') {
    // faint smoke still rising from the volcano behind the beach
    out.push(FX('smokeB', (p) => T.fxDust(p, 0.85, '#4a4038'), [0, 15, -30], 8));
  }
  return out;
};
