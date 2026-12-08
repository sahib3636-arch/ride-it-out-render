// Shot plan for "St. Francis Dam / William Mulholland" — timed to voice.wav
// (34.81 s, 1044 frames). Voice: Gemini TTS, voice Zeno, one take, 80 words,
// -14.03 LUFS. DO NOT speed the voice up. Timing: whisper_words.json.
// Cuts at word starts, never mid-word; every shot >= 60 f (min S9 = 60 f).
// S7 collapse progress starts at f540 (before the f553 cut) at constant rate,
// so the dam is already splitting/bursting on the first S7 frame — no frozen
// opening. Named persons deceased (Mulholland d. 1935, Harnischfeger d. 1928).
// Stations (DECK=2): calendar cabin (60,-30); dam/canyon origin; seep base
// (60,30); clock cabin (-60,-30); powerhouse valley (-60,30); town (120,30);
// pacific shore (120,-30); rock (0,-60); office (-120,30).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1044, DECK = 2;
export const SHOTS = [
  { id: 'calendar', a: 0, b: 102, light: 'cabinMorning', drift: 0.4 },
  { id: 'damface', a: 103, b: 204, light: 'morning', drift: 0.8 },
  { id: 'crest', a: 205, b: 308, light: 'morning', drift: 0.6 },
  { id: 'seep', a: 309, b: 403, light: 'day', drift: 0.5 },
  { id: 'dismiss', a: 404, b: 465, light: 'day', drift: 0.5 },
  { id: 'clock', a: 466, b: 552, light: 'clockNight', drift: 0.4 },
  { id: 'collapse', a: 553, b: 639, light: 'night', drift: 0.8 },
  { id: 'powerhouse', a: 640, b: 745, light: 'floodNight', drift: 0.8 },
  { id: 'town', a: 746, b: 805, light: 'dawn', drift: 0.8 },
  { id: 'pacific', a: 806, b: 891, light: 'dawn', drift: 0.8 },
  { id: 'rock', a: 892, b: 967, light: 'day', drift: 0.6 },
  { id: 'office', a: 968, b: 1043, light: 'officeDim', drift: 0.4 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 993; // "Just" f993 — the kicker
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  cabinMorning: { az: 140, el: 45, sky: '#8a7a62', ground: '#5a4a38', hemi: 1.55, sun: '#ffd9a0', sunI: 1.7, fog: '#8a7a62', fogNear: 8, fogFar: 60,
    skyTop: '#4a5a72', skyHor: '#d8b890', sat: 1.02, waterDeep: '#2a4a5a', waterShal: '#5a8aa8', glint: '#ffe0b0', vig: 0.3, shadowExt: 14 },
  morning: { az: 200, el: 48, sky: '#8ab4d8', ground: '#b8a888', hemi: 1.85, sun: '#fff0c8', sunI: 2.0, fog: '#c8d8e8', fogNear: 60, fogFar: 320,
    skyTop: '#4a90c8', skyHor: '#dcebf2', sat: 1.06, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.2, shadowExt: 70 },
  day: { az: 210, el: 55, sky: '#92b8d8', ground: '#c0aa84', hemi: 1.9, sun: '#fff4d8', sunI: 2.0, fog: '#d0dee8', fogNear: 50, fogFar: 300,
    skyTop: '#5296cc', skyHor: '#e2eef2', sat: 1.06, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#ffffff', vig: 0.2, shadowExt: 50 },
  clockNight: { az: 160, el: 40, sky: '#3a4054', ground: '#2e2a26', hemi: 1.35, sun: '#aebfe0', sunI: 1.1, fog: '#323848', fogNear: 6, fogFar: 45,
    skyTop: '#10182c', skyHor: '#3a4662', sat: 0.95, waterDeep: '#1e3448', waterShal: '#3a5a72', glint: '#c8d8f0', vig: 0.34, shadowExt: 12 },
  night: { az: 150, el: 42, sky: '#46536e', ground: '#33302c', hemi: 1.5, sun: '#bcccE8', sunI: 1.35, fog: '#3c465e', fogNear: 35, fogFar: 260,
    skyTop: '#0e1628', skyHor: '#46536e', sat: 0.96, waterDeep: '#1c3248', waterShal: '#466a84', glint: '#d8e6f8', vig: 0.3, shadowExt: 70 },
  floodNight: { az: 150, el: 40, sky: '#4c5872', ground: '#38342e', hemi: 1.55, sun: '#bccce8', sunI: 1.4, fog: '#424e66', fogNear: 35, fogFar: 260,
    skyTop: '#121c30', skyHor: '#525f7a', sat: 0.97, waterDeep: '#1e364e', waterShal: '#4a708c', glint: '#d8e6f8', vig: 0.3, shadowExt: 70 },
  dawn: { az: 230, el: 22, sky: '#a8a8bc', ground: '#9a8a72', hemi: 1.65, sun: '#ffb888', sunI: 1.7, fog: '#c8b8a8', fogNear: 40, fogFar: 280,
    skyTop: '#6a7aa4', skyHor: '#f0c9a0', sat: 1.0, waterDeep: '#2c546e', waterShal: '#5f8fa8', glint: '#ffe2c0', vig: 0.26, shadowExt: 70 },
  officeDim: { az: 160, el: 40, sky: '#4a4238', ground: '#38302a', hemi: 1.4, sun: '#e8c898', sunI: 1.25, fog: '#463e34', fogNear: 6, fogFar: 45,
    skyTop: '#141a2c', skyHor: '#3c4258', sat: 0.96, waterDeep: '#1e3448', waterShal: '#3a5a72', glint: '#ffe0b0', vig: 0.36, shadowExt: 12 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress (linear where motion must never freeze) ----------
export const collapseK = (f) => ramp(f, 540, 639);       // already moving at f553
export const wave8K = (f) => ramp(f, 620, 745);          // already advancing at f640
export const wave9K = (f) => ramp(f, 730, 805);          // already advancing at f746
export const plumeK = (f) => ramp(f, 790, 891);
export const bowK = (f) => smooth(ramp(f, 968, 1043));
export const crestWalk = (f) => walk(f, 205, 0.85, 0.8);

// ---------- cameras ----------
const CAMS = {
  calendar: [
    { f: 0, pos: [60.2, 4.15, -25.2], look: [60.0, 3.95, -30.5], fov: 52 },
    { f: 102, pos: [60.1, 4.1, -25.7], look: [60.0, 3.95, -30.5], fov: 50 },
  ],
  damface: [
    { f: 103, pos: [1.5, 4.6, 29.5], look: [-0.5, 9.0, -10], fov: 56 },
    { f: 204, pos: [1.2, 4.8, 28.7], look: [-0.5, 9.0, -10], fov: 55 },
  ],
  crest: [ // computed in camAt (rides the walkers)
    { f: 205, pos: [-9, 18.6, 7], look: [-2, 16.4, -6], fov: 52 },
    { f: 308, pos: [-6, 18.6, 7], look: [1, 16.4, -6], fov: 52 },
  ],
  seep: [
    { f: 309, pos: [59.4, 3.7, 39.0], look: [60.2, 3.4, 29.5], fov: 52 },
    { f: 403, pos: [59.55, 3.65, 38.5], look: [60.2, 3.4, 29.5], fov: 51 },
  ],
  dismiss: [
    { f: 404, pos: [56.9, 4.5, 39.2], look: [60.4, 3.4, 30], fov: 52 },
    { f: 465, pos: [57.05, 4.45, 38.8], look: [60.4, 3.4, 30], fov: 51 },
  ],
  clock: [
    { f: 466, pos: [-59.6, 4.3, -25.0], look: [-60.2, 4.05, -30.5], fov: 46 },
    { f: 552, pos: [-59.75, 4.25, -25.6], look: [-60.2, 4.05, -30.5], fov: 44 },
  ],
  collapse: [
    { f: 553, pos: [3.0, 8.6, 25], look: [-1, 7.6, -10], fov: 56 },
    { f: 639, pos: [2.7, 8.8, 24.2], look: [-1, 7.4, -10], fov: 55 },
  ],
  powerhouse: [
    { f: 640, pos: [-43.5, 15.6, 54], look: [-62.5, 3.6, 15], fov: 55 },
    { f: 745, pos: [-44.1, 15.2, 53.2], look: [-62.5, 3.6, 15], fov: 54 },
  ],
  town: [
    { f: 746, pos: [120, 9.0, 53], look: [120, 3.0, 24], fov: 56 },
    { f: 805, pos: [120, 8.6, 52.2], look: [120, 3.0, 24], fov: 55 },
  ],
  pacific: [
    { f: 806, pos: [121.4, 12.2, -21.8], look: [119.6, 0.6, -50], fov: 54 },
    { f: 891, pos: [121.1, 11.9, -22.6], look: [119.6, 0.6, -50], fov: 53 },
  ],
  rock: [
    { f: 892, pos: [0.8, 5.4, -49], look: [-0.3, 4.4, -60], fov: 55 },
    { f: 967, pos: [0.6, 5.2, -49.8], look: [-0.3, 4.4, -60], fov: 54 },
  ],
  office: [
    { f: 968, pos: [-119.8, 4.45, 35.6], look: [-120.3, 3.75, 29.8], fov: 52 },
    { f: 1043, pos: [-119.95, 4.4, 35.1], look: [-120.3, 3.75, 29.8], fov: 51 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  if (S.id === 'crest') {
    const wx = -6.5 + crestWalk(f).dist; // Mulholland x
    const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
    return { pos: [wx - 0.85 + 0.15 * u, 18.75 - 0.1 * u + 0.05 * Math.sin((f - S.a) * 0.09), -0.4],
      look: [wx - 0.85, 17.55 - 0.15 * u, -6.5], fov: 50, roll: 0, flash: 0 };
  }
  const K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: 0 };
  }
  // linear drift + sway on every shot: the image never stops (freeze QC fix)
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  const shake = S.id === 'collapse' ? Math.sin(f * 1.7) * 0.05 * collapseK(f) : 0;
  c.pos = [c.pos[0] + 0.18 * d * u + shake, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  c.roll = c.roll || 0; c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'calendar': return { focus: dist(C.pos, [59.6, 3.9, -30.5]), cinf: 8 };
    case 'damface': return { focus: dist(C.pos, [0, 8, -8]), cinf: 0 };
    case 'crest': return { focus: 9, cinf: 5 };
    case 'seep': return { focus: dist(C.pos, [60.2, 3.1, 30]), cinf: 7 };
    case 'dismiss': return { focus: dist(C.pos, [60.4, 3.4, 30.5]), cinf: 6 };
    case 'clock': return { focus: dist(C.pos, [-60.2, 4.05, -30.5]), cinf: 8 };
    case 'collapse': return { focus: dist(C.pos, [0, 8, -8]), cinf: 0 };
    case 'powerhouse': return { focus: dist(C.pos, [-60, 4, 26]), cinf: 0 };
    case 'town': return { focus: dist(C.pos, [120, 3.5, 30]), cinf: 0 };
    case 'pacific': return { focus: dist(C.pos, [120, 2.6, -34]), cinf: 0 };
    case 'rock': return { focus: dist(C.pos, [0, 4.2, -58]), cinf: 4 };
    case 'office': return { focus: dist(C.pos, [-120.3, 3.5, 29.8]), cinf: 7 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  const S = shotAt(f);
  return { id: S.id, light: S.light,
    collapseK: collapseK(f), wave8K: wave8K(f), wave9K: wave9K(f),
    plumeK: plumeK(f), bowK: S.id === 'office' ? bowK(f) : 0,
    crestDist: crestWalk(f).dist,
    flickerK: 0.75 + 0.25 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1.3),
    shimmerK: Math.sin(f * 0.11), swayK: Math.sin(f * 0.05),
    foamK: Math.sin(f * 0.15), waveK: Math.sin(f * 0.2) };
};

// ---------- actors ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = ['clock', 'collapse', 'powerhouse'].includes(S.id) ? '#bcccE8'
    : S.id === 'office' ? '#e8c898' : S.id === 'dawn' || S.light === 'dawn' ? '#ffd9b8' : '#fff0c8';
  const put = (who, seed, o, pos, extra = {}) => {
    const id = idl(f, seed);
    out.push(R(T, who, { seed, blink: blinkAt(f, seed),
      headTilt: q(id.headTilt + (o.headTilt || 0), 1), bob: o.bob ?? id.bob,
      tilt: q(id.tilt + (o.tilt || 0), 1), ...o, headTilt: q(id.headTilt + (o.headTilt || 0), 1), tilt: q(id.tilt + (o.tilt || 0), 1) },
      pos, { tint, ...extra }));
  };
  switch (S.id) {
    case 'calendar':
      put('keeper', 11, { L: 'hang', R: 'point', expr: 'sad', headTilt: -6 }, [60.62, DECK, -29.3], { flip: true });
      break;
    case 'damface':
      put('keeper', 12, { L: 'hang', R: 'point', expr: 'shock', headTilt: -8 }, [3.4, DECK, 12.5], { s: 1.15, flip: true });
      break;
    case 'crest': {
      const w = crestWalk(f), mx = -6.5 + w.dist;
      put('mulhollandHat', 13, { walk: true, step: q(w.phase, 3), lift: 40, L: 'swing', R: 'point', expr: 'calm',
        sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.04, 3) }, [mx, 16.15, -6.2], { s: 1.05, yaw: 0.45 });
      put('keeper', 14, { walk: true, step: q(w.phase + 0.5, 3), lift: 40, L: 'swing', R: 'swing', expr: 'sad',
        sw: q(Math.sin((w.phase + 0.5) * Math.PI * 2) * 0.6, 2), bob: q(Math.abs(Math.sin((w.phase + 0.5) * Math.PI * 2)) * 0.04, 3) }, [mx - 1.7, 16.15, -5.7], { s: 1.05, yaw: 0.45 });
      break;
    }
    case 'seep':
      put('mulhollandHat', 15, { L: 'hip', R: 'reach', lift: 0.1, expr: 'squint', headTilt: 10, tilt: 7 }, [59.3, DECK, 32.6]);
      put('keeper', 16, { L: 'hang', R: 'point', expr: 'sad', headTilt: 4 }, [60.95, DECK, 32.2], { flip: true });
      put('crew1', 17, { L: 'reach', R: 'reach', lift: 0.2, expr: 'calm', bob: q(Math.abs(Math.sin(f * 0.22)) * 0.03, 3), tilt: 6 }, [57.95, DECK, 29.6], { s: 0.92 });
      put('crew2', 18, { L: 'hang', R: 'hip', expr: 'calm' }, [62.35, DECK, 30.4], { s: 0.92 });
      break;
    case 'dismiss':
      put('mulhollandHat', 19, { L: 'hip', R: 'wave', wv: f * 0.45, expr: 'stubborn', headTilt: -4 }, [58.7, DECK, 34.2], { s: 1.08 });
      put('keeper', 20, { L: 'hang', R: 'hang', expr: 'sad', headTilt: 12, tilt: 3 }, [61.5, DECK, 31.8]);
      put('crew1', 21, { L: 'reach', R: 'reach', lift: 0.2, expr: 'calm', bob: q(Math.abs(Math.sin(f * 0.22)) * 0.03, 3) }, [62.6, DECK, 30.2], { s: 0.9 });
      break;
    case 'town': {
      const run = walk(f, 730, 1.5, 0.9);
      put('crowdM', 22, { walk: true, step: q(run.phase, 3), lift: 70, L: 'swing', R: 'swing', expr: 'shock',
        sw: q(Math.sin(run.phase * Math.PI * 2) * 0.8, 2), bob: q(Math.abs(Math.sin(run.phase * Math.PI * 2)) * 0.06, 3) },
        [118.7, DECK, 35.5 + run.dist * 0.55], { s: 1.08 });
      put('crowdF', 23, { walk: true, step: q(run.phase + 0.4, 3), lift: 70, L: 'swing', R: 'swing', expr: 'shock',
        sw: q(Math.sin((run.phase + 0.4) * Math.PI * 2) * 0.8, 2), bob: q(Math.abs(Math.sin((run.phase + 0.4) * Math.PI * 2)) * 0.06, 3) },
        [121.4, DECK, 37 + run.dist * 0.55], { s: 1.08 });
      break;
    }
    case 'rock':
      put('investigator', 24, { L: 'belly', R: 'write', expr: 'squint', headTilt: 6 }, [1.25, DECK, -55.8]);
      put('investigator2', 25, { L: 'reach', R: 'reach', lift: 0.05, expr: 'sad', headTilt: 14, tilt: 9 }, [-1.35, DECK, -56.6]);
      put('keeper', 26, { L: 'hang', R: 'point', expr: 'sad', headTilt: 4 }, [2.05, DECK, -57.2], { s: 0.9 });
      break;
    case 'office':
      put('mulholland', 27, { L: 'belly', R: 'belly', expr: 'sad',
        headTilt: 8 + W.bowK * 16, tilt: 2 + W.bowK * 6 }, [-120.3, 2.3, 28.55], { s: 1.12 });
      break;
    default:
      break;
  }
  return out;
};

export const fxAt = (f, T) => [];
