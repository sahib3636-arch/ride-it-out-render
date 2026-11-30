// Shot plan for "The Baker Who Rode the Titanic Down" — timed to voice.mp3 (26.88 s, 806 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 80 words, 2.98 wps, 179 wpm.
// DO NOT speed the voice up; the shots are built to the full 26.88 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO — pauses fall at sentence ends).
// Sentence times (frames): S1 0-82 | S2 97-135 | S3 153-226 | S4 245-313 | S5 325-361 |
// S6 375-400 | S7 413-427 | S8 436-488 | S9 511-541 | S10 549-588 | S11 601-670 |
// S12 670-754 | S13 777-794 | tail 795-805.
// NOTE: steep high angles, never true top-down: cards are vertical billboards and vanish edge-on
// from directly above (YWS table-shot lesson). Joughin is NEVER drawn lying flat: he sits up in
// the bunk (legs hidden behind the blanket box) and sits wrapped in the blanket (legs hidden
// behind the blanket box). "A drink" only — never whiskey/brandy as fact.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 806, DECK = 2;
export const SHOTS = [
  { id: 'sea', a: 0, b: 73, light: 'night' },
  { id: 'scrape', a: 74, b: 146, light: 'night' },
  { id: 'bunk', a: 147, b: 234, light: 'lamp' },
  { id: 'bakers', a: 235, b: 324, light: 'warm' },
  { id: 'boat', a: 325, b: 412, light: 'night' },
  { id: 'drink', a: 413, b: 487, light: 'lamp' },
  { id: 'chairs', a: 488, b: 547, light: 'night' },
  { id: 'run', a: 548, b: 607, light: 'night' },
  { id: 'ride', a: 608, b: 670, light: 'night' },
  { id: 'tread', a: 671, b: 744, light: 'night' },
  { id: 'rescue', a: 745, b: 805, light: 'dawn' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "struck" f109-123 — the hull scrapes the iceberg f109; "felt" f198-207 — the bunk jolts f198;
// "thirteen" f260-267 — the baker column passes; "Lifeboat" f339-353 — loading;
// "left" f382-386 — the boat lowers f382; "drink," f421-427 — the glass lifts f413;
// "threw" f441-446 — the first chair heaves f441; "rode" f514-520 — rail grip f511;
// "treaded" f605-616 — he slips into the water f655; "swollen" f777-784 — sting f777;
// white flash f745-750 covers the cut from the water to the rescue deck.
export const SCRAPE_F = 109, JOLT_F = 198, LOWER_F = 382, DRINK_F = 413, THROW_F = 441, GRIP_F = 511, SLIP_F = 655, FLASH_F = 745;

// ---------- lights ----------
export const LIGHTS = {
  // night Atlantic: deep navy sky, cold moonlight, dark blue sea
  night: { az: 140, el: 42, sky: '#0a1226', ground: '#0a1420', hemi: 0.85, sun: '#c8d4e8', sunI: 1.3, fog: '#16223a', fogNear: 45, fogFar: 420,
    skyTop: '#060a18', skyHor: '#1c2c4e', sat: 1.0, waterDeep: '#081826', waterShal: '#14324a', glint: '#6a8ab0', vig: 0.3, shadowExt: 30 },
  // cabin lamplight: warm amber, dark wood
  lamp: { az: 120, el: 40, sky: '#2a1e16', ground: '#241a12', hemi: 0.95, sun: '#ffb46c', sunI: 2.1, fog: '#3a2a20', fogNear: 15, fogFar: 200,
    skyTop: '#1e150f', skyHor: '#4a3424', sat: 1.06, waterDeep: '#081826', waterShal: '#14324a', glint: '#ffd8a0', vig: 0.28, shadowExt: 10 },
  // bakery corridor: warm lamps, oven glow
  warm: { az: 120, el: 40, sky: '#3a2a1e', ground: '#2a2018', hemi: 1.05, sun: '#ffc890', sunI: 2.3, fog: '#6a5238', fogNear: 20, fogFar: 300,
    skyTop: '#241a12', skyHor: '#8a6a48', sat: 1.08, waterDeep: '#081826', waterShal: '#14324a', glint: '#ffd8a0', vig: 0.26, shadowExt: 12 },
  // dawn over the Atlantic: pink-orange horizon, the sea turning blue-grey
  dawn: { az: 100, el: 14, sky: '#e8a880', ground: '#4a3a38', hemi: 0.95, sun: '#ffb060', sunI: 2.3, fog: '#d8a080', fogNear: 50, fogFar: 400,
    skyTop: '#5a6a9a', skyHor: '#f0b080', sunDisc: '#ffe8c0', sunSize: 0.006, sat: 1.1, gain: '#ffe8d8', waterDeep: '#16283e', waterShal: '#4a5a72', glint: '#ffd8b0', vig: 0.24, shadowExt: 20 },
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
  // the tread shot: night breaks into dawn over the last 44 frames (f700-744)
  if (S.id === 'tread') return _mixLight(LIGHTS.night, LIGHTS.dawn, smooth(ramp(f, 700, 744)));
  if (S.id === 'drink' && f >= 440) return _mixLight(LIGHTS.lamp, LIGHTS.night, smooth(ramp(f, 440, 470))); // he steps out onto the cold blue deck
  return { ...LIGHTS[S.light] };
};

// ---------- cameras ----------
// World: exterior sea (0,2,0), Titanic along z (bow z=-60, stern z=-20); bunk cabin (60,2,-30);
// bakery corridor (60,2,20); boat deck (-60,2,-30); promenade (-60,2,20); rescue deck (60,2,60).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern.
const CAMS = {
  // wide on the liner from the starboard side: the whole 40 m ship in frame, stars above.
  // Camera 80 m off, fov 50 -> frame ~42 m wide at the ship, so the ship just fits.
  sea: [
    { f: 0, pos: [68, 12, -36], look: [0, 9, -40], fov: 48 },
    { f: 73, pos: [66, 12, -36], look: [0, 9, -40], fov: 47 },
  ],
  // closer on the bow + iceberg: the scrape reads. Camera 18 m off, fov 46 -> frame ±4.4 m.
  scrape: [
    { f: 74, pos: [22, 8, -40], look: [5, 4.5, -55], fov: 50 },
    { f: 146, pos: [21, 8, -41], look: [5, 4.5, -55], fov: 49 },
  ],
  // close-up on Joughin sitting up in his bunk: the bunk runs along the north wall, he sits
  // at x=59.5, z=-31.8; the shelf + cup are above him, the lamp hangs at frame right.
  bunk: [
    { f: 147, pos: [59.5, 4.6, -27], look: [59.5, 4.3, -31.2], fov: 42 },
    { f: 234, pos: [59.5, 4.6, -27.3], look: [59.5, 4.3, -31.2], fov: 42 },
  ],
  // tracking side view down the bakery corridor: the bakers march west-to-east past the camera.
  // Camera 9 m off, fov 50 -> frame ±2.4 m, so ~5 bakers show at once as the column passes.
  bakers: [
    { f: 235, pos: [60, 4.5, 29.5], look: [60, 3.2, 20], fov: 52 },
    { f: 324, pos: [60.5, 4.5, 29.5], look: [60.5, 3.2, 20], fov: 52 },
  ],
  // medium eye level on the boat deck: Lifeboat 10 at its davits centre, Joughin helping
  // figures in; the boat lowers at f382. Camera 10 m off, fov 50 -> frame ±2.6 m.
  boat: [
    { f: 325, pos: [-61, 4.5, -13], look: [-60.5, 3.6, -26.5], fov: 55 },
    { f: 412, pos: [-61, 4.5, -13.5], look: [-60.5, 3.6, -26.5], fov: 55 },
  ],
  // cabin close-up on the drink, then the camera pulls back and pans as he steps out onto
  // the promenade and heaves the first chair. The cabin nook is at the promenade's east end.
  drink: [
    { f: 413, pos: [-54.2, 4.3, 26.5], look: [-54.2, 3.8, 20.5], fov: 44 },
    { f: 440, pos: [-55, 4.5, 26.8], look: [-55.5, 3.7, 20.2], fov: 46 },
    { f: 487, pos: [-58, 4.8, 27], look: [-60.5, 3.5, 19], fov: 46 },
  ],
  // steep high angle on the promenade (30° down — never true top-down, cards stay readable):
  // chairs fly over the north rail, then Joughin runs aft along the tilting deck.
  chairs: [
    { f: 488, pos: [-60, 9, 29], look: [-60.5, 3, 19], fov: 46 },
    { f: 511, pos: [-60, 9, 29], look: [-60.5, 3, 19], fov: 46 },
    { f: 547, pos: [-64, 9, 28], look: [-65.5, 3, 19], fov: 46 },
  ],
  // tracking from behind on the stern: the camera follows Joughin as he climbs out to the rail.
  // The ship's stern face is at z=-20; he grips the rail on its outside (z=-19.3).
  run: [
    { f: 548, pos: [5, 11, -4], look: [0, 9, -20], fov: 48 },
    { f: 607, pos: [4, 12, -3], look: [0, 10.5, -20], fov: 48 },
  ],
  // wide tilted on the rising stern: the ship slides down by the head, Joughin rides the rail.
  ride: [
    { f: 608, pos: [15, 13, 3], look: [0, 9, -20], fov: 50, roll: 6 },
    { f: 670, pos: [14, 13, 2], look: [0, 8, -20], fov: 50, roll: 8 },
  ],
  // close-up at water level: his head and shoulders above the black water, chairs bobbing,
  // Collapsible B with men standing on it at frame right, dawn breaking behind.
  tread: [
    { f: 671, pos: [2, 2.8, 7], look: [-1.5, 1.2, -3.5], fov: 48 },
    { f: 744, pos: [1.8, 2.8, 6.8], look: [-1.8, 1.2, -3.5], fov: 48 },
  ],
  // rescue deck, medium low: Joughin sits wrapped in a blanket on a bench, the swollen feet
  // stick out in the foreground. After the flash (f751+) the camera is on the deck.
  rescue: [
    { f: 745, pos: [60, 4.2, 66.5], look: [60, 2.9, 60.5], fov: 46 },
    { f: 805, pos: [60, 4.2, 66], look: [60, 2.9, 60.5], fov: 46 },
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
  // the stern shots track Joughin's ACTUAL height (6.5 + rise*6.4), so he stays centred
  // instead of drifting to the top of the frame as the stern rises (round A defect)
  if (S.id === 'run' || S.id === 'ride') {
    const rise = worldAt(f).rise;
    const jy = 6.5 + rise * 6.4;
    c = { pos: S.id === 'run' ? [3.5, jy + 2.5, -10] : [3, jy + 1.5, -10], look: [0, jy + 1.2, -19.5], fov: 46, roll: S.id === 'ride' ? 7 : 0 };
  }
  // impact kicks: the scrape (f109), the bunk jolt (f198), the ship's groan as the stern rises
  const kicks = [{ f: SCRAPE_F, a: 0.07 }, { f: JOLT_F, a: 0.05 }, { f: 548, a: 0.04 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  // the 6-frame white flash covering the water -> rescue-deck time jump
  c.flash = (f >= FLASH_F && f < FLASH_F + 6) ? 1 : 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'sea': return { focus: dist(C.pos, [0, 9, -40]), cinf: 0 };
    case 'scrape': return { focus: dist(C.pos, [5, 4.5, -55]), cinf: 8 };
    case 'bunk': return { focus: dist(C.pos, [59.5, 4.3, -31.2]), cinf: 10 };
    case 'bakers': return { focus: dist(C.pos, [60, 3.2, 20]), cinf: 0 };
    case 'boat': return { focus: dist(C.pos, [-60.5, 3.6, -26.5]), cinf: 8 };
    case 'drink': return { focus: dist(C.pos, [-54.2, 3.8, 20.5]), cinf: f < 440 ? 10 : 0 };
    case 'chairs': return { focus: dist(C.pos, [-60, 2.5, 19]), cinf: 0 };
    case 'run': return { focus: dist(C.pos, [0, 9, -20]), cinf: 0 };
    case 'ride': return { focus: dist(C.pos, [0, 9, -20]), cinf: 0 };
    case 'tread': return { focus: dist(C.pos, [-1.5, 1.2, -3.5]), cinf: 10 };
    case 'rescue': return { focus: dist(C.pos, [60, 3, 60]), cinf: 8 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
// Stern-rise geometry: the ship group pivots at midship (0,0,-40); rotation.x = -rise*0.28,
// so the stern rail (20.8 m aft of the pivot) rises ~6.4 m and the bow drops ~5.5 m.
export const worldAt = (f) => {
  const iceberg = f < 74 ? 0 : smooth(ramp(f, 74, SCRAPE_F)); // the iceberg drifts in, meets the bow at f109
  const scrape = f < SCRAPE_F ? 0 : smooth(ramp(f, SCRAPE_F, SCRAPE_F + 7)); // ice chunks tumble after the scrape
  const jolt = f < JOLT_F ? 0 : smooth(ramp(f, JOLT_F, JOLT_F + 6)); // the bunk jolts on "felt"
  const cupSlide = f < JOLT_F ? 0 : smooth(ramp(f, JOLT_F, JOLT_F + 18)); // the cup slides along the shelf
  const lampSwing = f < JOLT_F ? 0 : Math.sin((f - JOLT_F) * 0.25) * Math.exp(-(f - JOLT_F) / 40); // the lamp swings, decaying
  const march = clamp((f - 235) / 89); // the baker column marches west->east
  const lower = f < LOWER_F ? 0 : smooth(ramp(f, LOWER_F, 412)); // Lifeboat 10 lowers away
  const glass = f < DRINK_F ? 0 : smooth(ramp(f, DRINK_F, DRINK_F + 7)); // the glass lifts to his mouth
  const glassDown = f < 428 ? 0 : smooth(ramp(f, 428, 440)); // the glass is set back down
  const throwK = f < THROW_F ? 0 : smooth(ramp(f, THROW_F, THROW_F + 29)); // the first chair heaves over the rail
  const chairsFly = f < 488 ? 0 : clamp((f - 488) / 59); // chairs keep flying over the rail in shot 7
  const tilt = f < 488 ? 0 : smooth(ramp(f, 488, 607)); // the deck tilts, 0 -> 1 over shots 7-8
  const rise = f < 548 ? 0 : smooth(ramp(f, 548, 670)); // the stern rises / the ship slides down by the head
  const slip = f < SLIP_F ? 0 : smooth(ramp(f, SLIP_F, 670)); // Joughin slips off the rail into the water
  const bob = f; // water bobbing phase (raw frame, used with sin in main.js)
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, iceberg, scrape, jolt, cupSlide, lampSwing, march, lower, glass, glassDown, throwK, chairsFly, tilt, rise, slip, bob, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

// the baker column: 13 bakers spaced 0.95 m apart, marching west->east along the corridor
// at z=20, wrapping around so the column keeps passing for the whole shot
export const bakerX = (i, f) => {
  const start = 54.5 + i * 0.95; // the column starts off-frame west
  const x = start + ((f - 235) / 30) * 1.15; // 1.15 m/s march
  return x > 68.5 ? x - 15.5 : x; // wrap: re-enter at the west end
};

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [];
  const tint = S.light === 'lamp' ? '#ffe2c8' : S.light === 'warm' ? '#ffe8c8' : S.light === 'dawn' ? '#ffe0c0' : '#dfe8f4';
  switch (S.id) {
    case 'sea': case 'scrape': {
      // two tiny figures strolling on the liner's boat deck (y=11, on the superstructure top)
      // — the ship is alive, not empty
      for (const [seed, dx, ph] of [[71, -2, 0], [72, 2, 0.5]]) {
        const id = idl(f, seed);
        const wx = dx + Math.sin(f * 0.02 + ph) * 1.2;
        out.push(R(T, 'passenger', { seed, L: 'swing', R: 'swing', sw: q(Math.sin(f * 0.2 + ph), 2), expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [wx, 9.5, -40], { tint, s: 0.9 }));
      }
      break;
    }
    case 'bunk': {
      // Joughin sits UP in his bunk (legs hidden behind the blanket box in front of him),
      // eyes open; on "felt" (f198) he jolts upright, head bobbing, eyes wide
      const k = worldAt(f).jolt;
      const id = idl(f, 61);
      out.push(R(T, 'joughin', { seed: 61, L: 'hang', R: 'hang', expr: k > 0.1 ? 'shock' : 'neutral',
        headTilt: q((k > 0.1 ? -8 : 4) + id.headTilt + k * -6, 1), bob: q(id.bob + k * 0.04, 3),
        tilt: q(-6 + id.tilt + k * 4, 1), blink: blinkAt(f, 61) },
        [59.5, DECK + 0.55, -31.8], { tint, s: 0.82 }));
      break;
    }
    case 'bakers': {
      // thirteen bakers march past carrying stacks of four loaves each (loaves drawn on the
      // card, arms in 'belly' pose holding them); Joughin stands at the east end pointing
      // them up the stairs
      for (let i = 0; i < 13; i++) {
        const x = bakerX(i, f);
        const ph = ((f - 235) / 30 * 1.3 + i * 0.5) % 1;
        const id = idl(f, 70 + i);
        out.push(R(T, 'baker', { seed: 70 + i, walk: true, step: q(ph, 3), lift: 50, L: 'belly', R: 'belly',
          sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: 'stern',
          headTilt: q(-3 + id.headTilt, 1), bob: q(0.05 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
          tilt: q(1.4 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, 70 + i) },
          [x, DECK, 20], { tint, ground: DECK }));
      }
      const idj = idl(f, 61);
      out.push(R(T, 'joughin', { seed: 61, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(-4 + idj.headTilt, 1), bob: idj.bob, tilt: q(4 + idj.tilt, 1), blink: blinkAt(f, 61) },
        [66.8, DECK, 20], { tint }));
      break;
    }
    case 'boat': {
      // Joughin helps two women and a child climb into Lifeboat 10; an officer stands by
      // the davit. The boat lowers f382-412; Joughin stays at the rail watching it go.
      const low = worldAt(f).lower;
      const idj = idl(f, 61);
      // Joughin at the rail, arms reaching to help, then hanging as the boat drops away
      out.push(R(T, 'joughin', { seed: 61, L: low > 0.3 ? 'hang' : 'reach', R: low > 0.3 ? 'hang' : 'reach', lift: q(0.4, 2),
        expr: low > 0.3 ? 'sad' : 'stern', headTilt: q((low > 0.3 ? 6 : -4) + idj.headTilt, 1), bob: idj.bob,
        tilt: q((low > 0.3 ? -4 : 2) + idj.tilt, 1), blink: blinkAt(f, 61) },
        [-57.5, DECK, -26.5], { tint })); // east of the boat, clear of its end wedge
      // the passengers are IN the boat: they lower with it (boat y = 3.4 - low*3.2)
      const boatY = 3.4 - low * 3.2;
      const seats = [[-62.2, 'passengerF', 81, 1], [-61, 'passengerF', 82, 1], [-60, 'child', 83, 0.68]]; // seated in the boat (now at x=-61)
      for (const [px, who, seed, s] of seats) {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr: 'nervous',
          headTilt: q(4 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [px, boatY, -25.2], { tint, s, ground: boatY, blob: false }));
      }
      const ido = idl(f, 84);
      out.push(R(T, 'officer', { seed: 84, L: 'hang', R: 'up', expr: 'stern',
        headTilt: q(-4 + ido.headTilt, 1), bob: ido.bob, tilt: q(3 + ido.tilt, 1), blink: blinkAt(f, 84) },
        [-63.5, DECK, -25.5], { tint })); // beside the west davit, not behind the boat
      break;
    }
    case 'drink': {
      // in the cabin nook: his hand lifts a small glass to his mouth (f413-427), then he
      // sets it down and steps out onto the promenade (f440-487), where he heaves the first
      // chair over the rail (f441-487)
      const g = worldAt(f).glass, gd = worldAt(f).glassDown, tk = worldAt(f).throwK;
      const id = idl(f, 61);
      const walking = f >= 440;
      const wx = lerp(-54.2, -60.5, smooth(ramp(f, 440, 470))); // he walks out to the rail
      const wz = lerp(20.5, 19, smooth(ramp(f, 440, 470)));
      const ph = ((f - 440) / 30 * 1.2) % 1;
      const lifting = g > 0.05 && gd < 0.9;
      out.push(R(T, 'joughin', { seed: 61, walk: walking, step: q(ph, 3), lift: 50,
        L: tk > 0.05 ? 'lift' : 'hang', R: lifting ? 'lift' : (tk > 0.05 ? 'lift' : 'hang'),
        sw: q(Math.sin(Math.PI * 2 * ph), 2), drink: lifting, expr: tk > 0.3 ? 'stern' : 'neutral',
        headTilt: q((lifting ? -6 : -2) + id.headTilt, 1), bob: q(0.05 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
        tilt: q((tk > 0.05 ? 6 : 0) + id.tilt, 1), blink: blinkAt(f, 61) },
        [wx, DECK, wz], { tint, ground: DECK }));
      break;
    }
    case 'chairs': {
      // Joughin heaves chairs over the north rail, then runs aft along the tilting deck
      // as "He rode the ship down" is spoken (f511+)
      const running = f >= 511;
      const rx = lerp(-60.5, -65.5, smooth(ramp(f, 511, 547))); // he runs aft (west) along the deck
      const ph = ((f - 511) / 30 * 1.6) % 1;
      const id = idl(f, 61);
      out.push(R(T, 'joughin', { seed: 61, walk: running, step: q(ph, 3), lift: 55,
        L: running ? 'swing' : 'lift', R: running ? 'swing' : 'lift',
        sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: running ? 'shock' : 'stern',
        headTilt: q((running ? -6 : -2) + id.headTilt, 1), bob: q(0.06 * Math.cos(4 * Math.PI * ph) + id.bob, 3),
        tilt: q((running ? 8 : 4) + 1.6 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, 61) },
        [rx, DECK, 19.5], { tint, ground: DECK }));
      break;
    }
    case 'run': {
      // he climbs to the starboard side and grips the safety rail on the OUTSIDE of the hull;
      // the stern rises under him (pivot at midship: +5.5 m at full rise)
      const rise = worldAt(f).rise;
      const id = idl(f, 61);
      const jy = 6.5 + rise * 6.4; // the rail climbs as the stern rises
      out.push(R(T, 'joughin', { seed: 61, L: 'up', R: 'up', expr: 'shock',
        headTilt: q(-8 + id.headTilt, 1), bob: id.bob, tilt: q(10 + id.tilt, 1), blink: blinkAt(f, 61) },
        [0, jy, -19.2], { tint, ground: jy }));
      // two other small figures run aft on the stern deck behind him
      for (const [seed, dx] of [[91, -3], [92, 3]]) {
        const id2 = idl(f, seed);
        const ph = ((f - 548) / 30 * 1.6 + seed) % 1;
        out.push(R(T, 'passenger', { seed, walk: true, step: q(ph, 3), lift: 55, L: 'swing', R: 'swing',
          sw: q(Math.sin(Math.PI * 2 * ph), 2), expr: 'shock',
          headTilt: q(-4 + id2.headTilt, 1), bob: q(0.06 * Math.cos(4 * Math.PI * ph) + id2.bob, 3),
          tilt: q(6 + id2.tilt, 1), blink: blinkAt(f, seed) },
          [dx, 6.5 + rise * 6.4, -21.5], { tint, ground: 6.5 + rise * 6.4 }));
      }
      break;
    }
    case 'ride': {
      // he stands upright on the rail, riding it like a lift; at the end he slips into the water
      const rise = worldAt(f).rise, slip = worldAt(f).slip;
      const id = idl(f, 61);
      const jy = 6.5 + rise * 6.4 - slip * 14.1; // the rail climbs, then he drops to the water
      const jz = -19.2 + slip * 5; // he drifts away from the hull as he slips in
      out.push(R(T, 'joughin', { seed: 61, L: slip > 0.3 ? 'up' : 'up', R: 'up', expr: slip > 0.3 ? 'shock' : 'relief',
        headTilt: q((slip > 0.3 ? -10 : -6) + id.headTilt, 1), bob: id.bob,
        tilt: q(8 + id.tilt, 1), blink: blinkAt(f, 61) },
        [0, jy, jz], { tint, ground: jy }));
      break;
    }
    case 'tread': {
      // head and shoulders above the black water, treading: soles at y=-1.2 so the water
      // plane hides everything below the surface; arms paddle, head bobs with the swell
      const id = idl(f, 61);
      const bobY = 0.08 * Math.sin(f * 0.22);
      out.push(R(T, 'joughin', { seed: 61, L: 'up', R: 'up', expr: 'tired',
        headTilt: q(6 + id.headTilt, 1), bob: q(id.bob + bobY, 3),
        tilt: q(4 + id.tilt, 1), blink: blinkAt(f, 61) },
        [0, -1.2 + bobY, 0], { tint, s: 1, blob: false }));
      // two men standing on the overturned Collapsible B in the distance (frame right)
      for (const [seed, dx] of [[95, -9], [96, -7]]) {
        const id2 = idl(f, seed);
        out.push(R(T, 'passenger', { seed, L: 'hang', R: 'wave', wv: q(0.2 * Math.sin(f * 0.3), 2), expr: 'tired',
          headTilt: q(-4 + id2.headTilt, 1), bob: q(id2.bob + 0.06 * Math.sin(f * 0.18 + seed), 3),
          tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [dx, 0.6, -8], { tint, s: 0.85 }));
      }
      break;
    }
    case 'rescue': {
      // he sits wrapped in a blanket on the bench (legs hidden behind the blanket box in
      // front of him), calm; the swollen feet are 3D props in main.js, in the foreground
      if (f < FLASH_F + 6) break;
      const id = idl(f, 61);
      out.push(R(T, 'joughin', { seed: 61, L: 'hang', R: 'hang', expr: 'relief',
        headTilt: q(4 + id.headTilt, 1), bob: id.bob, tilt: q(-4 + id.tilt, 1), blink: blinkAt(f, 61) },
        [60, DECK + 0.45, 60], { tint, s: 0.85 }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  if (S.id === 'scrape') {
    // ice chunks + spray where the hull scrapes the berg, growing after f109
    const k = q(clamp((f - SCRAPE_F) / 20, 0, 0.8), 2);
    if (f >= SCRAPE_F) {
      out.push(FX('ice-' + k, (p) => T.fxDust(p, k, '#dfe8f2'), [4, 4, -55], 1.0));
      out.push(FX('ice2-' + k, (p) => T.fxDust(p, q(k * 0.6, 2), '#c8d4e4'), [6, 3, -53], 0.8));
    }
  }
  if (S.id === 'bakers') {
    // steam from the ovens at the corridor's west end — warm, drifting
    const k = q(0.3 + 0.2 * Math.sin(f * 0.05), 2);
    out.push(FX('steam-' + k, (p) => T.fxDust(p, k, '#e8dcc8'), [55, 5, 19], 1.4));
  }
  if (S.id === 'chairs') {
    // splashes where the chairs hit the water below the rail
    const k = q(clamp((f - 500) / 30, 0, 0.9), 2);
    if (f >= 500) out.push(FX('splash-' + k, (p) => T.fxSplash(p, (f % 20) / 20), [-62, 1.5, 13], 1.2));
  }
  if (S.id === 'ride') {
    // spray at the waterline as the stern slides down
    const k = q(clamp((f - 620) / 30, 0, 0.9), 2);
    if (f >= 620) out.push(FX('spray-' + k, (p) => T.fxSplash(p, (f % 18) / 18), [0, 1.5, -14], 2.0));
  }
  return out;
};
