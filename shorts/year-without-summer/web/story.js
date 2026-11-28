// Shot plan for "The Year Summer Never Came" — timed to voice.mp3 (36.61 s, 1099 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 78 words, 2.13 wps, 127.8 wpm.
// DO NOT speed the voice up; the shots are built to the full 36.61 s. (Supersedes the Kokoro-timed
// plan: 32.10 s, 963 frames. Same 11 shots and geometry — only the frame timing changed.)
// Timing: zeno-test/whisper/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-174 "April 1815: Mount Tambora erupts, the largest eruption in recorded history." |
// S2 196-227 "Ash fills the sky." | S3 247-388 "By June 1816, snow falls in New England and crops fail across Europe." |
// S4 415-588 "At Lake Geneva, rain traps Lord Byron, Percy Shelley, Mary Shelley and Doctor Polidori indoors." |
// S5 612-713 "Byron proposes a contest: each writes a ghost story." |
// S6 745-927 "Mary, eighteen, bored and sleepless, has a waking dream: a young scientist bringing a creature to life." |
// S7 956-1009 "Frankenstein, published 1818." | S8 1031-1080 "A volcano's winter made the monster." | tail 1081-1098.
// NOTE: the table shot uses a steep high angle, not true top-down: cards are vertical billboards and
// would be edge-on (invisible) from directly above.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1099, DECK = 2;
export const SHOTS = [
  { id: 'erupt', a: 0, b: 174, light: 'day' },
  { id: 'ashsky', a: 175, b: 246, light: 'ash' },
  { id: 'field', a: 247, b: 348, light: 'cold' },
  { id: 'farmer', a: 349, b: 414, light: 'cold' },
  { id: 'villa', a: 415, b: 492, light: 'rain' },
  { id: 'window', a: 493, b: 599, light: 'warm' },
  { id: 'table', a: 600, b: 744, light: 'warm' },
  { id: 'bed', a: 745, b: 848, light: 'night' },
  { id: 'dream', a: 849, b: 955, light: 'dream' },
  { id: 'desk', a: 956, b: 1030, light: 'warm' },
  { id: 'closing', a: 1031, b: 1098, light: 'dusk' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "erupts" starts f79 (word 2.62-3.44s) — boom 2 frames before the word; "life." starts f921 — twitch 2 frames before
export const BOOM_F = 77, TWITCH_F = 919;

// ---------- lights ----------
export const LIGHTS = {
  day: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 18 },
  ash: { az: 140, el: 40, sky: '#d8d0c0', ground: '#6a625a', hemi: 1.0, sun: '#fff0d8', sunI: 1.5, fog: '#b8b0a0', fogNear: 60, fogFar: 700,
    skyTop: '#8a90a0', skyHor: '#d8d0c0', sat: 0.9, waterDeep: '#4a5a66', waterShal: '#6a7a80', glint: '#e8e0d0', vig: 0.3, shadowExt: 30 },
  cold: { az: 140, el: 40, sky: '#d8e4f0', ground: '#8a8a7a', hemi: 1.1, sun: '#fff4e0', sunI: 2.0, fog: '#d0dce8', fogNear: 60, fogFar: 800,
    skyTop: '#7aa0d0', skyHor: '#d8e4f0', sat: 1.0, waterDeep: '#3a6a8c', waterShal: '#7ab0c4', glint: '#f0f8ff', vig: 0.22, shadowExt: 18 },
  rain: { az: 140, el: 35, sky: '#8a9aa8', ground: '#6a6a5a', hemi: 0.95, sun: '#d8dce0', sunI: 1.0, fog: '#7a8898', fogNear: 50, fogFar: 600,
    skyTop: '#4a5a70', skyHor: '#8a9aa8', sat: 0.95, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#c8d4de', vig: 0.28, shadowExt: 25 },
  warm: { az: 120, el: 40, sky: '#c8a070', ground: '#7a6a52', hemi: 1.0, sun: '#ffb46c', sunI: 2.2, fog: '#b08a68', fogNear: 40, fogFar: 500,
    skyTop: '#6a4a3a', skyHor: '#c8a070', sat: 1.1, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#ffd8a0', vig: 0.26, shadowExt: 14 },
  night: { az: 140, el: 30, sky: '#3a4a6a', ground: '#4a4a52', hemi: 0.95, sun: '#8aa0c8', sunI: 1.1, fog: '#2a3648', fogNear: 40, fogFar: 400,
    skyTop: '#1a2a4a', skyHor: '#3a4a6a', sat: 0.9, waterDeep: '#2a3a4a', waterShal: '#4a5a6a', glint: '#a8b8d8', vig: 0.32, shadowExt: 12 },
  dream: { az: 140, el: 40, sky: '#a8b8d8', ground: '#7a7a8a', hemi: 1.0, sun: '#e8e8ff', sunI: 1.4, fog: '#8a9ab8', fogNear: 40, fogFar: 500,
    skyTop: '#5a6a9a', skyHor: '#a8b8d8', sat: 1.05, waterDeep: '#3a4a5a', waterShal: '#5a6a7a', glint: '#e0e8ff', vig: 0.24, shadowExt: 14 },
  dusk: { az: 100, el: 12, sky: '#7a5a5a', ground: '#5a4a44', hemi: 0.8, sun: '#ff8a4a', sunI: 1.6, fog: '#7a5a5a', fogNear: 50, fogFar: 600,
    skyTop: '#3a2a4a', skyHor: '#c86a4a', sat: 1.05, waterDeep: '#3a3a4a', waterShal: '#6a4a4a', glint: '#ffb08a', vig: 0.3, shadowExt: 30 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'erupt' || S.id === 'closing') L.shadowExt = 45;
  if (S.id === 'window' || S.id === 'table' || S.id === 'bed' || S.id === 'dream' || S.id === 'desk') L.shadowExt = 10;
  if (S.id === 'field' || S.id === 'farmer') L.shadowExt = 20;
  return L;
};

// ---------- cameras ----------
// World: Tambora island (0,2,-30); field (-55,2,5); villa (60,2,-20), window gap x 58..62 z -19;
// interior table (60,2,20); bedroom bed (-55,2,-30); dream table (0,2,20); desk (0,2,45).
const CAMS = {
  erupt: [
    { f: 0, pos: [0, 7, 32], look: [0, 12, -30], fov: 50 },
    { f: 174, pos: [0, 7.5, 30], look: [0, 12.2, -30], fov: 48 },
  ],
  // looking up at the ash sky: the ash billboard sits at (0,58,-48)
  ashsky: [
    { f: 175, pos: [0, 4, 14], look: [0, 40, -40], fov: 48 },
    { f: 246, pos: [0, 4.5, 14], look: [0, 48, -42], fov: 46 },
  ],
  // close-up on the corn stalks at the field's south edge (camera back at z=13 so no stalk sits on the lens)
  field: [
    { f: 247, pos: [-55, 3.6, 13], look: [-55, 2.9, 5], fov: 45 },
    { f: 348, pos: [-55, 3.5, 12.5], look: [-55, 2.9, 5], fov: 44 },
  ],
  farmer: [
    { f: 349, pos: [-55.5, 3, 9], look: [-56, 3, 5], fov: 38 },
    { f: 414, pos: [-54.8, 3, 9], look: [-55.5, 3, 5], fov: 38 },
  ],
  villa: [
    { f: 415, pos: [60, 7, 2], look: [60, 5, -20], fov: 48 },
    { f: 492, pos: [60, 6.8, 1], look: [60, 5, -20], fov: 47 },
  ],
  // four heads/shoulders through the window gap (x 58..62, y 3..5); figures at z=-21
  window: [
    { f: 493, pos: [60, 4.3, -10], look: [60, 4.2, -20], fov: 40 },
    { f: 599, pos: [60, 4.3, -10.4], look: [60, 4.2, -20], fov: 40 },
  ],
  // steep high angle (not true top-down — cards are vertical billboards and vanish edge-on from above);
  // low enough (y 7.5, 10 m out, fov 44) that all four figures fit inside the frame
  table: [
    { f: 600, pos: [60, 7.5, 30], look: [60, 3, 19.5], fov: 44 },
    { f: 744, pos: [60, 7.3, 29.5], look: [60, 3, 19.5], fov: 44 },
  ],
  // Mary lies along the bed (head west at the pillow, feet east); window with rain behind, north
  bed: [
    { f: 745, pos: [-52, 4.2, -25.5], look: [-55, 2.9, -30.5], fov: 42 },
    { f: 848, pos: [-52.2, 4.1, -25.8], look: [-55, 2.9, -30.5], fov: 42 },
  ],
  // bubble (16,5,20) encloses the scientist + creature table at (16,2,20); camera closer (9 m) so the figures read ~33% of frame height
  dream: [
    { f: 849, pos: [16, 4.8, 29], look: [16, 4.2, 20], fov: 44 },
    { f: 955, pos: [16, 4.9, 28.5], look: [16, 4.2, 20], fov: 44 },
  ],
  desk: [
    { f: 956, pos: [-10, 3.8, 49.5], look: [-10, 3, 45], fov: 40 },
    { f: 1030, pos: [-10, 3.7, 49], look: [-10, 3, 45], fov: 39 },
  ],
  closing: [
    { f: 1031, pos: [0, 7, 32], look: [0, 14, -30], fov: 50 },
    { f: 1098, pos: [0, 7.5, 34], look: [0, 15, -30], fov: 51 },
  ],
};
const KICKS = [{ f: BOOM_F, a: 0.05 }];
export const camAt = (f) => {
  const S = shotAt(f), K = CAMS[S.id];
  let c;
  if (f <= K[0].f) c = { ...K[0] };
  else if (f >= K[K.length - 1].f) c = { ...K[K.length - 1] };
  else for (let i = 0; i < K.length - 1; i++) if (f >= K[i].f && f <= K[i + 1].f) {
    const t = smooth((f - K[i].f) / (K[i + 1].f - K[i].f)), a = K[i], b = K[i + 1];
    c = { pos: lerp3(a.pos, b.pos, t), look: lerp3(a.look, b.look, t), fov: lerp(a.fov, b.fov, t), roll: lerp(a.roll || 0, b.roll || 0, t) };
  }
  // impact flip-shake on the eruption
  for (const k of KICKS) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // farmer shot: the camera tracks the farmer from the NORTH side (rows are south of him, so shooting
  // from the south puts stalks between lens and farmer and the keys drift him out of frame) — dynamic, not keyed
  if (S.id === 'farmer') {
    const fx = -58 + Math.min(walk(f, 349, 1.1, 0.8).dist, 1.65);
    c.pos = [fx + 0.8, 4.2, -1.5]; c.look = [fx, 3.1, 5]; c.fov = 38;
  }
  // white flash on the eruption + short flashes on the two time jumps (1815->1816, ->1818)
  let flash = 0;
  if (f >= BOOM_F && f < BOOM_F + 6) flash = (1 - (f - BOOM_F) / 6) * 0.9;
  else if (f >= 247 && f < 251) flash = (1 - (f - 247) / 4) * 0.5;
  else if (f >= 956 && f < 960) flash = (1 - (f - 956) / 4) * 0.5;
  c.flash = flash;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'erupt': return { focus: dist(C.pos, [0, 12, -30]), cinf: 0 };
    case 'ashsky': return { focus: dist(C.pos, [0, 40, -40]), cinf: 0 };
    case 'field': return { focus: dist(C.pos, [-55, 2.8, 5]), cinf: 10 };
    case 'farmer': return { focus: dist(C.pos, [-56, 3, 5]), cinf: 6 };
    case 'villa': return { focus: dist(C.pos, [60, 5, -20]), cinf: 0 };
    case 'window': return { focus: dist(C.pos, [60, 4.2, -20]), cinf: 10 };
    case 'table': return { focus: dist(C.pos, [60, 2.5, 20]), cinf: 0 };
    case 'bed': return { focus: dist(C.pos, [-55, 2.9, -30]), cinf: 10 };
    case 'dream': return { focus: dist(C.pos, [16, 4.2, 20]), cinf: 8 };
    case 'desk': return { focus: dist(C.pos, [-10, 3, 45]), cinf: 10 };
    case 'closing': return { focus: dist(C.pos, [0, 14, -30]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const boom = f < BOOM_F ? 0 : smooth(ramp(f, BOOM_F, BOOM_F + 10)); // 0..1, stays 1 (volcano stays blown apart)
  const ashSpread = f < 175 ? 0 : f <= 246 ? smooth(ramp(f, 175, 246)) : 1; // ash cloud grows across shot 2
  const snow = f < 247 ? 0 : f <= 348 ? smooth(ramp(f, 247, 348)) : 1; // snow covers the field across shot 3
  const rainVilla = f >= 415 && f <= 599;
  const rainBed = f >= 745 && f <= 848;
  const fire = f >= 600 && f <= 744 ? 1 : 0;
  const dream = f >= 849 && f <= 955 ? 1 : 0;
  const bookSlide = f < 956 ? 0 : smooth(ramp(f, 956, 971)); // book slides onto the desk at the start of shot 10
  const ashShape = f < 1031 ? 0 : smooth(ramp(f, 1031, 1051)); // creature-shaped ash fades in for the closing shot
  const twitch = f >= TWITCH_F && f < TWITCH_F + 6 ? Math.sin((f - TWITCH_F) / 6 * Math.PI) : 0; // creature hand twitch pulse
  return { boom, ashSpread, snow, rainVilla, rainBed, fire, dream, bookSlide, ashShape, twitch, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'warm' ? '#ffe2c8' : S.light === 'night' ? '#c8d0e8' : S.light === 'dusk' ? '#ffc8a0' : '#ffffff';
  switch (S.id) {
    case 'farmer': {
      // walks along the rows, stops near the end of the shot, head bows at the failed crops
      const w = walk(f, 349, 1.1, 0.8);
      const stopped = f >= 394;
      const x = -58 + Math.min(w.dist, 1.65);
      const id = idl(f, 61);
      out.push(R(T, 'farmer', { seed: 61, L: 'hang', R: stopped ? 'belly' : 'hang', expr: stopped ? 'stern' : 'neutral',
        headTilt: q((stopped ? 10 : 0) + id.headTilt, 1), bob: id.bob, tilt: id.tilt, blink: blinkAt(f, 61), step: stopped ? 0 : w.phase },
        [x, DECK, 5], { tint }));
      break;
    }
    case 'window': {
      // four writers at the window, watching the rain — distinct outfits/hair, left to right
      const cast = [['byron', 71, 58.6, 'squint'], ['percy', 72, 59.5, 'neutral'], ['mary', 73, 60.5, 'tired'], ['polidori', 74, 61.4, 'neutral']];
      for (const [who, seed, x, expr] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, expr, headTilt: q(id.headTilt, 1), bob: id.bob, tilt: id.tilt, blink: blinkAt(f, seed) }, [x, DECK, -21], { tint }));
      }
      break;
    }
    case 'table': {
      // around the table by the fireplace; Byron raises one finger as he proposes the contest
      const cast = [
        ['byron', 71, [60, 17.8], { L: 'hang', R: 'up', expr: 'grin', headTilt: -4 }],
        ['percy', 72, [62.2, 20], { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8 }],
        ['mary', 73, [60, 22.2], { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8 }],
        ['polidori', 74, [57.8, 20], { L: 'hang', R: 'hang', expr: 'nervous', headTilt: -8 }],
      ];
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, bob: id.bob, tilt: id.tilt, blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
    case 'bed': {
      // Mary lies along the bed, head west on the pillow, eyes open; blanket covers her lower half.
      // NOTE: card roll is in RADIANS (drawActors sets mesh.rotation directly) — 80° = 1.4 rad. A bare 80 spins the card ~13 turns and hides her.
      const id = idl(f, 73);
      out.push(R(T, 'mary', { seed: 73, expr: 'tired', headTilt: q(id.headTilt, 1), bob: 0, tilt: 0, blink: blinkAt(f, 73) },
        [-53.8, 2.85, -30], { tint, roll: 1.4, blob: false, shadow: false }));
      break;
    }
    case 'dream': {
      // scientist leans over the lab table; the creature lies on it, hand twitching
      const sid = idl(f, 81);
      out.push(R(T, 'scientist', { seed: 81, L: 'hang', R: 'reach', expr: 'shock', tilt: q(10 + sid.tilt, 1), headTilt: q(-6 + sid.headTilt, 1), bob: sid.bob, blink: blinkAt(f, 81) },
        [16, DECK, 21.5], { tint }));
      const tw = worldAt(f).twitch;
      out.push(R(T, 'creature', { seed: 82, expr: 'shock', bob: 0, tilt: 0, blink: 0 },
        [16, 3.0 + tw * 0.08, 20], { tint, roll: 1.4, s: 0.7, blob: false, shadow: false }));
      break;
    }
    case 'desk': {
      // Mary behind the desk, reaching toward the book as it slides on
      const id = idl(f, 73);
      out.push(R(T, 'mary', { seed: 73, L: 'hang', R: 'reach', expr: 'neutral', headTilt: q(id.headTilt, 1), bob: id.bob, tilt: id.tilt, blink: blinkAt(f, 73) },
        [-10, DECK, 43.6], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'erupt' && f >= BOOM_F) {
    // dark ash column rising off the blown cone
    const k = q(clamp((f - BOOM_F) / 45, 0, 0.85), 2);
    out.push(FX('ash1-' + k, (p) => T.fxDust(p, k, '#3a3430'), [0, 16, -30], 9));
    out.push(FX('ash2-' + k, (p) => T.fxDust(p, q(Math.max(0, k - 0.15), 2), '#4a423c'), [-4, 18, -30], 7));
    out.push(FX('ash3-' + k, (p) => T.fxDust(p, q(Math.max(0, k - 0.25), 2), '#2e2826'), [4, 19, -30], 8));
  }
  if (S.id === 'ashsky') {
    // no FX here: fxDust circles render as soap bubbles at this scale — the ashSky billboard alone carries the shot
  }
  if (S.id === 'table') {
    // embers rising from the fireplace
    const k = q(0.3 + 0.2 * Math.sin(f * 0.5), 2);
    out.push(FX('ember-' + k, (p) => T.fxDust(p, k, '#e87020'), [60, 3.4, 14.2], 1.2));
  }
  if (S.id === 'dream' && f >= TWITCH_F) {
    // small puff as the creature's hand twitches
    const k = q(clamp((f - TWITCH_F) / 10, 0, 0.6), 2);
    out.push(FX('twitch-' + k, (p) => T.fxDust(p, k, '#c8c8c8'), [17.2, 3.2, 20], 0.8));
  }
  return out;
};
