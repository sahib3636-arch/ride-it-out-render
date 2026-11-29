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
  // villa (shot 5): pull back so the house sits in its setting (lawn, lake, trees) instead of filling
  // the whole frame — was pos (60,7,2), the 10 m villa filled the 11 m frame and there was no context
  villa: [
    { f: 415, pos: [60, 8, 10], look: [60, 4.5, -20], fov: 48 },
    { f: 492, pos: [60, 7.8, 9], look: [60, 4.5, -20], fov: 47 },
  ],
  // four heads/shoulders through the window gap (x 58..62, y 3..5); figures at z=-21
  window: [
    { f: 493, pos: [60, 4.3, -10], look: [60, 4.2, -20], fov: 40 },
    { f: 599, pos: [60, 4.3, -10.4], look: [60, 4.2, -20], fov: 40 },
  ],
  // steep high angle (not true top-down — cards are vertical billboards and vanish edge-on from above);
  // pulled back (was y 7.5, z 30, fov 44) so Percy/Polidori are no longer at the frame edges
  table: [
    { f: 600, pos: [60, 7.8, 32], look: [60, 3, 19.5], fov: 46 },
    { f: 744, pos: [60, 7.6, 31.5], look: [60, 3, 19.5], fov: 46 },
  ],
  // Mary lies along the bed (head west at the pillow, feet east); window with rain behind, north
  // reframed (was pos (-52,4.2,-25.5) look (-55,2.9,-30.5) fov 42 — the window at x=-52.5 was 2.5 m right of the
  // look point and out of the narrow frame; the chest and bedside table were at the frame edges too)
  // fov 48 (was 44): Mary moved west to -54.4 so her feet land on the mattress, and that put her head
  // at the left frame edge (clipped in fix-bed8) — widening the frame 10% brings her head fully in with
  // margin, and the window's right edge too, without moving the camera or the set
  bed: [
    { f: 745, pos: [-52, 4.5, -24.5], look: [-55, 3.5, -31], fov: 48 },
    { f: 848, pos: [-52.2, 4.4, -24.8], look: [-55, 3.5, -31], fov: 48 },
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
  // slow DELIBERATE pull-out (was pos (0,7,32)→(0,7.5,34), fov 50→51 — a 2 m drift over 68 f, essentially a still)
  closing: [
    { f: 1031, pos: [0, 7, 28], look: [0, 14, -30], fov: 46 },
    { f: 1098, pos: [0, 9, 40], look: [0, 15, -30], fov: 54 },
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
  // farmer shot: the camera tracks the farmer on a DIAGONAL (rebuilt 29 Nov — the old due-north
  // tracking shot made his sideways walk read as a glide). Camera south-east of him, looking
  // north-west: he walks left-to-right across the frame and slightly toward the lens, stalks
  // streaming past behind him. Rows are south of him, so shooting from the north keeps the lens clear.
  if (S.id === 'farmer') {
    const fx = -58 + Math.min(walk(f, 349, 1.1, 0.8).dist, 1.65);
    // steeper down-angle (was y 4.0 -> look 3.0, ~10°): the old near-horizontal view across flat
    // ground made the ink pass paint a black band on the grazing plane — looking down ~18° keeps
    // the ground steep in frame and the horizon covered by the hills/trees
    c.pos = [fx + 2.0, 4.4, -0.5]; c.look = [fx, 2.9, 5]; c.fov = 38; // look AT the farmer (was fx-0.4: he sat left of frame)
  }
  // white flash on the two time jumps only (1815->1816, ->1818) — the boom flash (f77-82, 0.9)
  // was a 3-frame whiteout that hid the eruption and made the lava cracks pop in when it ended
  let flash = 0;
  if (f >= 247 && f < 251) flash = (1 - (f - 247) / 4) * 0.5;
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
  const glow = f < BOOM_F ? 0 : smooth(ramp(f, BOOM_F, BOOM_F + 30)); // lava glow builds SLOWLY (30 f) — the squash is sudden, the glow is not (was tied to the 10 f boom ramp and popped in when the flash ended)
  const ashSpread = f < 175 ? 0 : f <= 246 ? smooth(ramp(f, 175, 246)) : 1; // ash cloud grows across shot 2
  const snow = f < 247 ? 0 : f <= 348 ? smooth(ramp(f, 247, 348)) : 1; // snow covers the field across shot 3
  const rainVilla = f >= 415 && f <= 599;
  const rainBed = f >= 745 && f <= 848;
  const fire = f >= 600 && f <= 744 ? 1 : 0;
  const dream = f >= 849 && f <= 955 ? 1 : 0;
  const bookSlide = f < 956 ? 0 : smooth(ramp(f, 956, 971)); // book slides onto the desk at the start of shot 10
  const ashShape = f < 1031 ? 0 : smooth(ramp(f, 1031, 1051)); // creature-shaped ash fades in for the closing shot
  const twitch = f >= TWITCH_F && f < TWITCH_F + 6 ? Math.sin((f - TWITCH_F) / 6 * Math.PI) : 0; // creature hand twitch pulse
  // id: worldState() in main.js gates several effects on S.id ('ashsky' sun/flakes, 'bed' candle glow/wall wash,
  // 'villa' near rain) — worldAt NEVER returned it, so S.id was undefined and every one of those effects was
  // silently dead (opacity 0 / visible false) while the S.ashSpread/S.rainVilla value-gated effects worked fine.
  // That is why the ash sun never appeared in any render (byte-identical f185 frames across 5 attempts).
  return { id: shotAt(f).id, boom, glow, ashSpread, snow, rainVilla, rainBed, fire, dream, bookSlide, ashShape, twitch, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'warm' ? '#ffe2c8' : S.light === 'night' ? '#c8d0e8' : S.light === 'dusk' ? '#ffc8a0' : '#ffffff';
  switch (S.id) {
    case 'farmer': {
      // REBUILD 29 Nov: a real walk. Old walk was 1 step cycle in 45 frames with 30-unit lift,
      // no bob/sway/arm swing, and the feet were buried under the snow disc (y=2.06 vs sole 2.00).
      // New: 2 step cycles (1.4 steps/s, 0.79 m stride — a snow trudge), lift 55, body bob,
      // torso sway, arm swing, feet planted on the snow (y=2.07, blob ground 2.07).
      const w = walk(f, 349, 1.1, 0.8);
      const stopped = f >= 394;
      const x = -58 + Math.min(w.dist, 1.65);
      const ph = stopped ? 0 : ((f - 349) / 30 * 1.4) % 1; // step phase, 2 cycles over the walk
      const sw = Math.sin(Math.PI * 2 * ph); // arm swing
      const id = idl(f, 61);
      // after the stop: a settling dip (not a freeze) + the bow ramps in over 10 frames + a slow head shake
      const settle = stopped ? 0.02 * Math.exp(-(f - 394) / 8) * Math.cos((f - 394) * 0.5) : 0;
      const bowIn = stopped ? smooth(ramp(f, 394, 404)) : 0;
      const shake = stopped ? 3 * Math.sin((f - 394) * 0.25) * (1 - bowIn * 0.5) : 0;
      out.push(R(T, 'farmer', { seed: 61, walk: !stopped, step: q(ph, 3), lift: 55,
        L: stopped ? 'belly' : 'swing', R: stopped ? 'belly' : 'swing', sw: q(sw, 2),
        expr: stopped ? 'stern' : 'neutral',
        headTilt: q((stopped ? 12 * bowIn : 0) + shake + id.headTilt, 1),
        bob: q(stopped ? settle : 0.05 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
        tilt: q(stopped ? 0 : 1.6 * sw + id.tilt, 1), blink: blinkAt(f, 61) },
        [x, 2.07, 5], { tint, ground: 2.07 }));
      break;
    }
    case 'window': {
      // four writers at the window, watching the rain — they ACT across the 3.5 s (was four
      // frozen heads in a black void: no blinks, turns or gestures). Staggered phases:
      // Byron watches the rain, then turns and gestures at it; Percy leans on the sill, then
      // thinks; Mary rests her head, then looks up, bored; Polidori fidgets, then touches the glass.
      const t = f - 493;
      const byron = t < 35 ? { L: 'hang', R: 'hang', expr: 'squint', headTilt: -4, tilt: 0 }
        : t < 70 ? { L: 'hang', R: 'point', expr: 'squint', headTilt: 5, tilt: 2 }
        : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -6, tilt: -2 };
      const percy = t < 40 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -6, tilt: 4 }
        : t < 75 ? { L: 'hang', R: 'cheek', expr: 'neutral', headTilt: 3, tilt: 2 }
        : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8, tilt: 0 };
      const mary = t < 45 ? { L: 'hang', R: 'cheek', expr: 'tired', headTilt: 8, tilt: 3 }
        : t < 80 ? { L: 'hang', R: 'hang', expr: 'tired', headTilt: -3, tilt: 0 }
        : { L: 'hang', R: 'hang', expr: 'tired', headTilt: 5, tilt: 2 };
      const polidori = t < 30 ? { L: 'hang', R: 'temple', expr: 'nervous', headTilt: -5, tilt: 0 }
        : t < 65 ? { L: 'hang', R: 'reach', expr: 'nervous', headTilt: 2, tilt: 3, lift: 0.2 }
        : { L: 'hang', R: 'cheek', expr: 'nervous', headTilt: -4, tilt: 0 };
      const cast = [['byron', 71, 58.6, byron], ['percy', 72, 59.5, percy], ['mary', 73, 60.5, mary], ['polidori', 74, 61.4, polidori]];
      for (const [who, seed, x, o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, lift: o.lift || 0, headTilt: q(o.headTilt + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, -21], { tint }));
      }
      break;
    }
    case 'table': {
      // around the table by the fireplace — the writers ACT across the 4.8 s (was a frozen
      // tableau: all 'hang', one raised finger, no writing/gestures/turns). Phases are
      // staggered per writer so the pose changes land as a sequence of actions, not one jump.
      // Byron proposes (finger up, then points at the group, then leans back to listen);
      // Percy reaches for a paper, then thinks (hand to chin); Mary writes, then looks up
      // at Byron, bored/sleepless; Polidori thinks (temple), reaches for his cup, listens.
      const t = f - 600;
      const byron = t < 55 ? { L: 'hang', R: 'up', expr: 'grin', headTilt: -4, tilt: 0 }
        : t < 100 ? { L: 'hang', R: 'point', expr: 'grin', headTilt: 2, tilt: 3 }
        : { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -6, tilt: -3 };
      const percy = t < 40 ? { L: 'hang', R: 'hang', expr: 'neutral', headTilt: -8, tilt: 0 }
        : t < 90 ? { L: 'hang', R: 'reach', expr: 'neutral', headTilt: -4, tilt: 6, lift: 0.3 }
        : { L: 'hang', R: 'cheek', expr: 'tired', headTilt: 4, tilt: 2 };
      const mary = t < 80 ? { L: 'hang', R: 'reach', expr: 'neutral', headTilt: 6, tilt: 5, lift: 0.3 }
        : t < 115 ? { L: 'hang', R: 'hang', expr: 'tired', headTilt: -2, tilt: 0 }
        : { L: 'hang', R: 'hang', expr: 'tired', headTilt: -5, tilt: -2 };
      const polidori = t < 50 ? { L: 'hang', R: 'temple', expr: 'nervous', headTilt: -6, tilt: 0 }
        : t < 100 ? { L: 'hang', R: 'reach', expr: 'nervous', headTilt: 2, tilt: 4, lift: 0.2 }
        : { L: 'hang', R: 'cheek', expr: 'nervous', headTilt: -4, tilt: 0 };
      const cast = [
        ['byron', 71, [59.3, 17.8], byron], // x 59.3 (was 60): the fireplace is centred on x=60, so Byron stood in front of the flames and they read as a crown on his head
        ['percy', 72, [61.8, 20], percy],      // pulled in from 62.2 — was at the frame's right edge
        ['mary', 73, [60, 22.2], mary],
        ['polidori', 74, [58.2, 20], polidori], // pulled in from 57.8 — was half cut off at the left edge
      ];
      for (const [who, seed, [x, z], o] of cast) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, ...o, lift: o.lift || 0, headTilt: q(o.headTilt + id.headTilt * 0.5, 1), bob: id.bob, tilt: q(o.tilt + id.tilt, 1), blink: blinkAt(f, seed) }, [x, DECK, z], { tint }));
      }
      break;
    }
    case 'bed': {
      // Mary lies along the bed, head west on the pillow, eyes open; blanket covers her lower half.
      // NOTE: card roll is in RADIANS (drawActors sets mesh.rotation directly) — 80° = 1.4 rad. A bare 80 spins the card ~13 turns and hides her.
      // BREATHING + RESTLESS TOSS (was frozen, bob 0, tilt 0): she breathes slowly, and at f~790 she tosses —
      // head turns to the other side, her whole body shifts and rolls a little — then settles and keeps breathing
      // (the first toss only changed headTilt 14° on a lying card — invisible; the body tilt + position shift is what reads)
      // WHOLE BODY ON THE BED (29 Nov, user verdict on the rebuild): she was half disappearing into the bed —
      // her feet sat exactly at the mattress's east edge (x -53.8 = mattress end) so her legs ran out of frame and
      // her feet dangled below the mattress top, and the 3D blanket box (same purple as her dress) merged with
      // her torso and hid her lower half. Now: feet point moved west to -54.4 (feet land 0.55 m inside the
      // mattress east edge and in frame; head stays on the pillow), and the blanket is a FLAT layer on the
      // mattress under her (main.js), not a box she sinks into.
      const id = idl(f, 73);
      const toss = smooth(ramp(f, 790, 800)); // 0 before the toss, 1 after
      const breathe = 0.03 * Math.sin(f * 0.4);
      out.push(R(T, 'mary', { seed: 73, expr: 'tired', headTilt: q(6 - toss * 14 + id.headTilt, 1), tilt: q(toss * 6, 1),
        bob: q(breathe, 3), blink: blinkAt(f, 73) },
        [-54.4 + toss * 0.15, 2.85 + breathe * 0.5 + toss * 0.03, -30], { tint, roll: 1.4, blob: false, shadow: false }));
      break;
    }
    case 'dream': {
      // scientist leans over the lab table; the creature lies on it, hand twitching
      // TWITCH CHOREOGRAPHY (was: creature frozen, scientist's arm never lowered, only a grey puff):
      // tw = the 6-frame sine pulse at f919-924 (the jerk); alive = 0->1 over f919-939 (stays alive after)
      const tw = worldAt(f).twitch;
      const alive = f < TWITCH_F ? 0 : smooth(ramp(f, TWITCH_F, TWITCH_F + 20));
      const sid = idl(f, 81);
      // scientist: leans in (tilt 10) -> RECOILS at the twitch (tilt -18, R arm UP) -> leans in further (tilt 20) to look
      // (was 'shield' for the recoil — shield crosses the arm over the body, invisible at 9 m; 'up' raises the hand clear)
      const sciTilt = q(10 - tw * 28 + alive * 10, 1);
      const sciHead = q(-6 + tw * 16 - alive * 6, 1);
      const sciR = tw > 0.4 && alive < 0.5 ? 'up' : 'reach';
      out.push(R(T, 'scientist', { seed: 81, L: 'hang', R: sciR, expr: 'shock', tilt: sciTilt, headTilt: sciHead, bob: sid.bob, blink: blinkAt(f, 81) },
        [16.5, DECK, 21.5], { tint })); // x 16.5 (was 16) — he no longer stands dead-centre in front of the creature
      // creature: lifeless until the twitch, then the arm JERKS up (reach + lift), the head snaps toward
      // the scientist, the body lifts — and it STAYS alive (arm half-raised, head turned, breathing)
      // WHOLE BODY ON THE TABLE (29 Nov, user verdict on the rebuild): the creature was half hidden behind
      // the table's front face — its card centre sat at y 3.0, only 0.04 above the tabletop (2.96), so the
      // torso's lower half (its vertical extent is ~0.3 m either side of the centre after the 80° roll) sat
      // inside/behind the tabletop slab and the table's front edge cut it in half. Raised to 3.3: the torso's
      // lowest point now rests just on the tabletop (2.96 + ~0.3), so the full body — head, torso, legs, feet —
      // sits visibly ON the table above the tabletop line instead of sinking into it.
      // V4 (29 Nov, user: "Frankenstein is flying above the table!"): 3.3 overshot — the body hovered with a
      // visible gap under it. Lowered to 3.15: between the sinking 3.0 and the floating 3.3; the torso's
      // lowest point must visibly touch the tabletop, no gap, no sinking.
      // V4b: 3.15 closed most of the gap (torso's lowest point + lower foot touch the tabletop) but a thin
      // sliver of background still showed under the torso's middle. Lowered to 3.10 — one 0.05 step.
      const lift = tw * 1.2 + alive * 0.6; // bigger arm raise (was 0.8/0.4 — a 0.3 m hand lift is invisible at 9 m)
      out.push(R(T, 'creature', { seed: 82, R: 'reach', lift: q(lift, 2), expr: 'shock',
        headTilt: q(tw * -12 + alive * -8, 1), tilt: q(tw * 4 + alive * 2, 1),
        bob: q(alive * 0.02 * Math.sin(f * 0.3), 3), blink: 0 },
        [16, 3.10 + tw * 0.2 + alive * 0.05, 20], { tint, roll: 1.4, s: 0.9, blob: false, shadow: false })); // s 0.9 (was 0.7 — an unreadable green blob)
      break;
    }
    case 'desk': {
      // Mary behind the desk — her hand REACHES for the book as it arrives, and her expression changes
      // (was: R='reach' + expr 'neutral' the whole shot, arm already out while the book slid in by itself,
      //  nothing caused it; and she never changed expression)
      // f956-965: the book slides in; she watches, bored/sleepless (tired), arm down
      // f965-980: the book arrives; her hand reaches out and touches it, the idea strikes (shock)
      // f980-1030: her hand rests on the book, she leans in, grinning — she's got the story
      const id = idl(f, 73);
      const reach = smooth(ramp(f, 965, 980)); // 0 → 1 as her hand goes out
      // lift is NEGATIVE: 'reach' draws the hand up-right by default (lift>0 raises it); the book is on the desk
      // BELOW her shoulder, so her hand must go DOWN to touch it. But the book (z=45) sits IN FRONT of her card
      // (z=43.6), so a hand below the book's top (y 3.24) is hidden behind the book — lift -1.2 buried it.
      // Lift -0.8 puts her hand just at the book's top edge, visible resting on the cover.
      const expr = f < 975 ? 'tired' : f < 985 ? 'shock' : 'grin';
      out.push(R(T, 'mary', { seed: 73, L: 'hang', R: reach > 0.05 ? 'reach' : 'hang', lift: q(reach * -0.8, 2),
        expr, headTilt: q(id.headTilt + reach * -4, 1), bob: id.bob, tilt: q(id.tilt + reach * 6, 1), blink: blinkAt(f, 73) },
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
  if (S.id === 'erupt' && f < BOOM_F) {
    // pre-eruption smoke: the volcano was already smoking — a slow grey plume rising off the
    // crater and drifting with the wind, so the opening 2.5 s is not a still image
    const k = q(0.3 + 0.1 * Math.sin(f * 0.4), 2);
    const rise = (f % 60) / 60 * 3; // rises 3 m over 2 s, wraps
    out.push(FX('smoke-' + k + '-' + q(rise, 1), (p) => T.fxDust(p, k, '#8a857e'), [1.5 + Math.sin(f * 0.1) * 2, 20 + rise, -30], 2.5));
    out.push(FX('smoke2-' + k + '-' + q(rise, 1), (p) => T.fxDust(p, q(k * 0.8, 2), '#9a948c'), [-2 + Math.sin(f * 0.1 + 2) * 2, 21 + ((f + 30) % 60) / 60 * 3, -30], 2));
  }
  // (the eruption column itself is now a single ashCloud billboard in main.js — the 3 fxDust
  // cards read as a flower of overlapping circles at 10 m, and rose out of the frame)
  if (S.id === 'villa') {
    // chimney smoke: grey puffs rising off the chimney (63, 12.5, -25) and drifting with the wind
    const k = q(0.3 + 0.1 * Math.sin(f * 0.4), 2);
    const rise = (f % 60) / 60 * 2.5;
    out.push(FX('chimney-' + k + '-' + q(rise, 1), (p) => T.fxDust(p, k, '#9a948c'), [63 + Math.sin(f * 0.1) * 1.5, 12.5 + rise, -25], 2));
    out.push(FX('chimney2-' + k + '-' + q(rise, 1), (p) => T.fxDust(p, q(k * 0.8, 2), '#8a857e'), [63.5 + Math.sin(f * 0.1 + 2) * 1.5, 13.5 + ((f + 30) % 60) / 60 * 2.5, -25], 1.6));
  }
  if (S.id === 'ashsky') {
    // no FX here: fxDust circles render as soap bubbles at this scale — the ashSky billboard alone carries the shot
  }
  if (S.id === 'table') {
    // embers glowing inside the firebox (was at y 3.4, s 1.2 — it floated ABOVE the firebox
    // on the fireplace face as an orange flower/cloud; fxDust draws a ring of 7 ellipses)
    const k = q(0.3 + 0.2 * Math.sin(f * 0.5), 2);
    out.push(FX('ember-' + k, (p) => T.fxDust(p, k, '#e87020'), [60, 2.6, 14.3], 0.6));
  }
  if (S.id === 'dream' && f >= TWITCH_F) {
    // small dust puff as the creature's hand jerks (secondary — the twitch itself is the creature's
    // arm/head/body movement now, not the puff; was s 0.8, the only visible twitch)
    const k = q(clamp((f - TWITCH_F) / 10, 0, 0.6), 2);
    out.push(FX('twitch-' + k, (p) => T.fxDust(p, k, '#c8c8c8'), [15.5, 3.50, 20], 0.5)); // at the creature's raised hand (was x 17.2, beside the candle, disconnected from the creature; y 3.50, was 3.7 — lowered with the creature, 3.3 → 3.10, so it stays at the raised hand)
  }
  return out;
};
