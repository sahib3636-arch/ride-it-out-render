// Shot plan for "Juliane Koepcke — the girl who fell two miles and walked out of
// the jungle" — timed to voice.wav (29.62 s, 889 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 78 words, ~158 wpm.
// DO NOT speed the voice up; the shots are built to the full 29.62 s.
// Timing: work/phrases.json (faster-whisper word timestamps; subtitle timing uses
// phrase boundaries only). Word frames below are the Whisper timings (exact).
// Phrases (frames): S1 0-141 | S2 160-293 | S3 311-370 | S4 394-432 | S5 450-535 |
// S6 562-628 | S7 646-809 | S8 810-875 | tail 876-888.
// Cuts are at phrase starts, word starts or pauses, never mid-word.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
// DEVIATION (PLAN.md): shots 11 and 12 are 59 f and 53 f — the real VO gives
// P7c+P8 only 102 frames for the two shots, and word-boundary cuts are kept.
// Stations (world coords, DECK=2): the jungle (0,2,0) — ground x -50..50, z -35..35;
// the creek (z 6, x -25..25); the river (z -20..-30); the hut (18,2,-14); the cabin
// interior set (x 70-86, z 2-14); the scientist clearing (-20,2,-20).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 889, DECK = 2;
export const SHOTS = [
  { id: 'storm', a: 0, b: 159, light: 'storm', drift: 1 },
  { id: 'cabin', a: 160, b: 219, light: 'cabin', drift: 0.4 },
  { id: 'falling', a: 220, b: 310, light: 'jungle', drift: 1 },
  { id: 'floor', a: 311, b: 370, light: 'jungle', drift: 0.4 },
  { id: 'search', a: 371, b: 433, light: 'canopy', drift: 1 },
  { id: 'creek', a: 434, b: 499, light: 'jungle', drift: 0.6 },
  { id: 'prod', a: 500, b: 561, light: 'jungle', drift: 0.25 },
  { id: 'hut', a: 562, b: 628, light: 'jungle', drift: 1 },
  { id: 'doorway', a: 629, b: 715, light: 'jungle', drift: 0.5 },
  { id: 'fuel', a: 716, b: 776, light: 'jungle', drift: 0.25 },
  { id: 'canoe', a: 777, b: 835, light: 'jungle', drift: 1 },
  { id: 'scientist', a: 836, b: 888, light: 'jungle', drift: 0.4 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// Word frames (faster-whisper, exact):
// "On" f0-5 | "24" f5-17 | "December" f17-30 | "1971," f30-56 | "LANSA" f69-77 |
// "Flight" f77-82 | "508" f82-103 | "broke" f103-110 | "apart" f110-119 |
// "in" f119-125 | "a" f125-127 | "thunderstorm," f127-141 | "and" f160-164 |
// "Juliane" f164-179 | "Koepcke," f179-190 | "17," f197-205 | "fell" f220-222 |
// "two" f222-234 | "miles," f234-245 | "strapped" f265-270 | "to" f270-275 |
// "her" f275-278 | "row" f278-283 | "of" f283-287 | "seats." f287-293 |
// "She" f311-318 | "woke" f318-322 | "alone," f322-331 | "one" f343-349 |
// "sandal" f349-364 | "gone." f364-370 | "Search" f394-398 | "planes" f398-407 |
// "never" f407-416 | "spotted" f416-425 | "her." f425-432 | "She" f450-456 |
// "followed" f456-463 | "her" f463-468 | "parents'" f468-478 | "rule," f478-484 |
// "follow" f500-510 | "water" f510-520 | "downstream." f520-535 |
// "After" f562-569 | "about" f569-575 | "nine" f575-582 | "days," f582-590 |
// "she" f590-597 | "reached" f597-607 | "a" f607-610 | "lumbermen's" f610-626 |
// "hut." f626-628 | "On" f646-649 | "3" f649-653 | "January," f653-667 |
// "three" f671-677 | "lumbermen" f677-689 | "found" f689-697 | "her," f697-706 |
// "poured" f716-720 | "gasoline" f720-731 | "on" f731-740 | "her" f740-745 |
// "maggot-infested" f745-766 | "wound," f766-776 | "and" f787-789 | "canoed" f789-801 |
// "her" f801-803 | "out." f803-809 | "She" f810-830 | "later" f830-836 |
// "studied" f836-847 | "the" f847-851 | "forest" f851-860 | "that" f860-866 |
// "caught" f866-871 | "her." f871-875.
export const STING_F = 875; // the kicker lands on "her." — a quiet hold, no camera kick
export const JAM_F = STING_F;

// ---------- lightning ----------
// Storm flashes in shot 1 (f12, f55, f100, f140) and through the cabin windows
// in shot 2 (f170, f200): sharp attack, 8-frame decay.
const FLASHES = [12, 55, 100, 140, 170, 200];
export const lightningK = (f) => {
  let k = 0;
  for (const a of FLASHES) if (f >= a && f <= a + 8) k = Math.max(k, 1 - (f - a) / 8);
  return k;
};

// ---------- lights ----------
export const LIGHTS = {
  // Christmas Eve thunderstorm over the Amazon: night-blue, dark sky, low light
  storm: { az: 200, el: 50, sky: '#1a2238', ground: '#1a2416', hemi: 0.7, sun: '#c8d4f0', sunI: 0.6, fog: '#232c44', fogNear: 40, fogFar: 300,
    skyTop: '#0a1024', skyHor: '#2a3550', sat: 1.0, waterDeep: '#1a2a3a', waterShal: '#2a4a5a', glint: '#c8dcf0', vig: 0.3, shadowExt: 40 },
  // the Electra cabin: warm interior light, night outside the windows
  cabin: { az: 140, el: 45, sky: '#3a2c20', ground: '#2a2018', hemi: 1.0, sun: '#ffe0b0', sunI: 1.6, fog: '#4a3828', fogNear: 8, fogFar: 60,
    skyTop: '#2a2018', skyHor: '#6a5238', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // the Amazon by day: bright blue sky, warm sun, green jungle
  jungle: { az: 140, el: 50, sky: '#7ab8e8', ground: '#4a6a3a', hemi: 1.2, sun: '#fff0c0', sunI: 2.6, fog: '#a8c8a0', fogNear: 45, fogFar: 280,
    skyTop: '#3f80d4', skyHor: '#c3e0c8', sat: 1.08, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
  // high above the canopy: the same day, hazier (the search plane shot)
  canopy: { az: 140, el: 50, sky: '#7ab8e8', ground: '#4a6a3a', hemi: 1.2, sun: '#fff0c0', sunI: 2.6, fog: '#a8c8a0', fogNear: 30, fogFar: 200,
    skyTop: '#3f80d4', skyHor: '#c3e0c8', sat: 1.08, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // lightning: the storm light spikes on each flash (the plane is lit by it)
  const lk = lightningK(f);
  if (lk > 0) {
    L.hemi = L.hemi + 1.5 * lk; L.sunI = L.sunI + 4 * lk;
    // keep the sky dark blue on a flash (the plane is lit, the night is not washed out)
    L.skyTop = '#1c2a4a'; L.skyHor = '#4a5a78';
  }
  return L;
};

// ---------- falling seats (shot 3) ----------
// The row of three seats falls from y 55 to y 14 over the shot, with a slight
// tumble. The camera tracks it down. seatY is the single source of truth,
// shared by worldAt (seat group transform) and actorsAt (Juliane riding it).
export const seatY = (f) => lerp(55, 14, smooth(ramp(f, 220, 310)));
export const seatRoll = (f) => 0.12 * Math.sin((f - 220) * 0.06) * smooth(ramp(f, 220, 240));
export const seatPos = (f) => [0, seatY(f), 0];

// ---------- search plane (shot 5) ----------
// A tiny plane crosses the canopy eastward, x -16 -> 16, at y 30 (linear: a steady crossing).
export const planeX = (f) => lerp(-16, 16, ramp(f, 371, 433));

// ---------- canoe (shot 11) ----------
// The canoe glides downriver (east, +x) past the bank trees, x -8 -> 8.
export const canoeK = (f) => smooth(ramp(f, 777, 835));
export const canoePos = (f) => [lerp(-8, 8, canoeK(f)), 2.0, -22];
export const boatPos = (f) => canoePos(f); // main.js imports boatPos

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
// At 5 m and fov 48 the frame is only ±1.25 m wide — stage characters in depth.
const CAMS = {
  // wide, night sky over the Amazon: the Electra crosses the frame through the
  // storm, lit by lightning flashes; the dark canopy lies below; the date title
  // card hangs in the sky. The plane flies east (x -12 -> 12 over the shot).
  // Look tilted down (y 44) so the canopy below is in the frame's lower third.
  // Camera pulled back (z 36) so the 24.9 m plane (scale 0.7) fits with margin.
  storm: [
    { f: 0, pos: [0, 54, 36], look: [0, 44, -25], fov: 58 },
    { f: 159, pos: [0, 53.8, 35.5], look: [0, 44, -25], fov: 57 },
  ],
  // medium, cabin interior: Juliane buckled in the middle seat of a row of three,
  // eyes wide, gripping the armrests; rain streaks on the windows, lightning outside.
  // Camera inside the set (x 70-86, z 2-14), 5.2 m from the seats.
  cabin: [
    { f: 160, pos: [78.5, 4.2, 13.2], look: [78, 3.2, 8], fov: 50 },
    { f: 219, pos: [78.5, 4.15, 13.1], look: [78, 3.2, 8], fov: 49 },
  ],
  // steep high angle (~50 deg down) tracking the falling seat row: the row falls
  // from y 55 to y 14, the green canopy rushes up below it. Camera computed from
  // seatY (see camAt override below).
  falling: [
    { f: 220, pos: [3, 62, 5], look: [0, 55, 0], fov: 50 },
    { f: 310, pos: [3, 21, 5], look: [0, 14, 0], fov: 49 },
  ],
  // close-up, low: she lies on the forest floor on her side, one eye swollen shut,
  // one sandal; leaf litter and ferns around her, nobody else beside her.
  // Camera south of her so her body runs east-west across the frame (roll -1.35
  // puts her head east of her feet); look at the body's midpoint; pulled back so
  // her feet are not cut at the left edge.
  floor: [
    { f: 311, pos: [0.5, 3.8, 5.0], look: [-0.5, 2.25, -0.4], fov: 50 },
    { f: 370, pos: [0.45, 3.75, 4.95], look: [-0.5, 2.25, -0.4], fov: 49 },
  ],
  // high-angle wide (~24 deg down): a tiny search plane crosses an unbroken green
  // canopy; no wreckage visible anywhere. Camera tilted up from the old steep
  // look so the plane (y 30) sits ~17 deg above the look axis, in frame.
  search: [
    { f: 371, pos: [0, 34, 26], look: [0, 18, -10], fov: 56 },
    { f: 433, pos: [0, 33.8, 25.8], look: [0, 18, -10], fov: 55 },
  ],
  // medium, low at the creek: she kneels at the water; the thought bubble with her
  // parents and the downstream arrow hangs above her head. Round E: sunk lower
  // (soles 1.2 — the kit's cards have no kneel pose, so the seated trick is used:
  // only head, shoulders and the reaching arm show above the bank, reading as
  // crouched/kneeling at the water instead of standing). Camera lowered to match.
  creek: [
    { f: 434, pos: [3, 4.3, 13], look: [0, 2.9, 7], fov: 52 },
    { f: 499, pos: [2.95, 4.25, 12.9], look: [0, 2.9, 7], fov: 51 },
  ],
  // close-up, low at the creek: her hand holds the sandal, prodding the creek bed
  // ahead; ripples spread on the water. Round E: she kneels AT the water's edge
  // (z 6.9, was 7.2) so her hanging hand meets the sandal at the water (the sandal
  // sat 0.37 m east of her hand and read as lying alone); look re-aimed at hand +
  // sandal + ripples.
  prod: [
    { f: 500, pos: [2.6, 3.4, 11.5], look: [0.3, 2.3, 6.85], fov: 44 },
    { f: 561, pos: [2.55, 3.35, 11.4], look: [0.3, 2.3, 6.85], fov: 43 },
  ],
  // wide, from the south: the river bank, the lumbermen's hut with its thatch roof,
  // the moored canoe, Juliane a small figure at the door; the "ABOUT 9 DAYS" sign.
  // Lowered + closer than round A (the hut was small, the foreground bare).
  hut: [
    { f: 562, pos: [17, 5, 2], look: [17.5, 3.2, -13.5], fov: 54 },
    { f: 628, pos: [17, 4.95, 1.9], look: [17.5, 3.2, -13.5], fov: 53 },
  ],
  // medium, at the hut doorway: three lumbermen stand in the doorway and find her
  // sitting inside. Round E: pulled in close and low (was 5.75 m back at fov 48 —
  // the jamb men were half-cut by the door jambs, the top quarter was empty wall
  // and the bottom third empty dirt). At 2.75 m / fov 52 the door fills the frame,
  // the men fit with their faces clear of the jambs, and the dirt is a thin strip.
  doorway: [
    { f: 629, pos: [18, 3.0, -9.0], look: [18, 3.0, -13], fov: 52 },
    { f: 715, pos: [18, 2.95, -9.1], look: [18, 3.0, -13], fov: 51 },
  ],
  // close-up, low at the hut door: a lumberman's hand tips a fuel can over her arm;
  // tiny dots mark the maggots — subtle, not graphic. She lies east-west (feet west,
  // head east); lumber1 stands west of her arm so his reaching right hand lands on
  // the can above her arm; his head is cut by the close-up (fine). Pulled back a
  // little so more of her body is in frame.
  fuel: [
    { f: 716, pos: [19.0, 3.9, -10.0], look: [17.8, 2.5, -13.8], fov: 44 },
    { f: 776, pos: [18.95, 3.85, -10.1], look: [17.8, 2.5, -13.8], fov: 43 },
  ],
  // tracking side, from the north bank: the canoe glides downriver past the bank
  // trees; three lumbermen and Juliane aboard. Round E: closer + tilted up
  // (was 12 m back looking down — the river filled the bottom half as a flat blue
  // void). Now the treeline fills the top, the crew sits mid-frame, and the water
  // is a dressed band with the wake, leaves and current streaks.
  canoe: [
    { f: 777, pos: [-8, 3.8, -30], look: [-8, 4.0, -22], fov: 50 },
    { f: 835, pos: [8, 3.8, -30], look: [8, 4.0, -22], fov: 50 },
  ],
  // low-angle wide, under the huge trees: adult Juliane with a notebook stands in
  // the scientist's clearing; the research-station sign reads "DR JULIANE DILLER,
  // ZOOLOGIST". Hold on the last words. Round E: Diller moved east (was dead on
  // the sign post's line and bisected by it) and the look lowered so her feet are
  // in frame — the kicker must read whole, notebook included.
  scientist: [
    { f: 836, pos: [-20, 3.0, -13], look: [-20, 5.5, -22], fov: 56 },
    { f: 888, pos: [-20, 2.95, -13.1], look: [-20, 5.5, -22], fov: 55 },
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
  // the image never stops moving. Close-ups scale the drift down (S.drift).
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  const d = S.drift ?? 1;
  c.pos = [c.pos[0] + 0.18 * d * u, c.pos[1] - 0.12 * d * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * d * u];
  c.look = [c.look[0] + 0.05 * d * u, c.look[1] - 0.2 * d * u, c.look[2]];
  // the falling camera tracks the seat row exactly (computed from seatY)
  if (S.id === 'falling') {
    const sy = seatY(f);
    c.pos = [3 + 0.18 * u, sy + 7 - 0.12 * u + 0.05 * Math.sin((f - 220) * 0.09), 5 - 0.1 * u];
    c.look = [0 + 0.05 * u, sy - 0.2 * u, 0];
    c.fov = 50;
  }
  // the canoe camera tracks the canoe exactly (computed from canoePos)
  if (S.id === 'canoe') {
    const cx = canoePos(f)[0];
    c.pos = [cx + 0.18 * u, 3.8 - 0.12 * u + 0.05 * Math.sin((f - 777) * 0.09), -30 - 0.1 * u];
    c.look = [cx + 0.05 * u, 4.0 - 0.2 * u, -22];
    c.fov = 50;
  }
  // the storm camera shakes very slightly on each lightning flash
  if (S.id === 'storm' && lightningK(f) > 0.6) c.roll = (c.roll || 0) + 0.6 * lightningK(f);
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'storm': return { focus: dist(C.pos, [0, 55, -45]), cinf: 0 };
    case 'cabin': return { focus: dist(C.pos, [78, 3.2, 8]), cinf: 8 };
    case 'falling': return { focus: dist(C.pos, [0, seatY(f), 0]), cinf: 0 };
    case 'floor': return { focus: dist(C.pos, [-0.5, 2.25, -0.4]), cinf: 10 };
    case 'search': return { focus: dist(C.pos, [0, 18, -10]), cinf: 0 };
    case 'creek': return { focus: dist(C.pos, [0, 3, 7.5]), cinf: 6 };
    case 'prod': return { focus: dist(C.pos, [0.3, 2.3, 6.85]), cinf: 12 };
    case 'hut': return { focus: dist(C.pos, [17.5, 3.2, -13.5]), cinf: 0 };
    case 'doorway': return { focus: dist(C.pos, [18, 3.0, -13]), cinf: 6 };
    case 'fuel': return { focus: dist(C.pos, [17.8, 2.5, -13.8]), cinf: 12 };
    case 'canoe': return { focus: dist(C.pos, canoePos(f)), cinf: 0 };
    case 'scientist': return { focus: dist(C.pos, [-18.5, 3.5, -20.5]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  // the canopy sways (a slow breeze); the creek/river shimmer (never a still image)
  const shimmerK = Math.sin(f * 0.11);
  const swayK = Math.sin(f * 0.05);
  // rain in the storm shots (1-3); the propellers spin; the Electra crosses in shot 1
  const rainK = S.id === 'storm' || S.id === 'cabin' || S.id === 'falling' ? 1 : 0;
  const propSpin = f * 0.9;
  // the Electra crosses x -12 -> 12 over shot 1 (24.9 m long at scale 0.7, ~81 m out:
  // it stays in frame the whole crossing, nose never cut)
  const electraX = S.id === 'storm' ? lerp(-12, 12, f / 159) : 0;
  // the ripples at the sandal prod point (shot 7): rings expand f505-561
  const rippleK = S.id === 'prod' ? ramp(f, 505, 561) : 0;
  // the fuel pour (shot 10): in f730-745, out f760-776
  const pourK = S.id === 'fuel' ? smooth(ramp(f, 730, 745)) * (1 - smooth(ramp(f, 760, 776))) : 0;
  // the thought bubble bobs gently above her head (shot 6)
  const bubbleK = Math.sin(f * 0.08);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, lightningK: lightningK(f), rainK, propSpin, electraX,
    planeX: planeX(f), canoeK: canoeK(f), canoeX: canoePos(f)[0], rippleK, pourK,
    bubbleK, shimmerK, swayK, seatY: seatY(f), seatRoll: seatRoll(f), helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'storm' ? '#b8c4d8' : S.light === 'cabin' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'storm': {
      // Nobody on screen: the Electra, the lightning and the canopy tell it.
      break;
    }
    case 'cabin': {
      // Juliane buckled in the middle seat, eyes wide, gripping the armrests.
      // Seated trick (round B): her card sits BEHIND the seat back (z 7.4, the back
      // is at z 7.62) and raised so her face clears the back top (3.5); the back +
      // the solid seat pedestal hide her body, only head + shoulders show above it.
      const id = idl(f, 11);
      out.push(R(T, 'juliane', { seed: 11, L: 'belly', R: 'belly', expr: 'shock',
        headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [78, 2.3, 7.4], { tint }));
      break;
    }
    case 'falling': {
      // Juliane strapped into the falling row of seats, riding the seat transform.
      // Round C: she sits IN the row (sy + 0.3, as in the cabin) — at sy - 0.65
      // her torso dangled below the seats in round B.
      const id = idl(f, 21);
      const sy = W.seatY;
      out.push(R(T, 'juliane', { seed: 21, L: 'belly', R: 'belly', expr: 'shock',
        headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 21) },
        [0, sy + 0.3, 0.3], { tint, roll: W.seatRoll }));
      break;
    }
    case 'floor': {
      // She lies on the forest floor on her side (card rolled -1.35 rad), one eye
      // swollen shut, one sandal, alone. Feet at the pivot (-1.5, 2, 0); the body
      // extends along the ground from there. Blob shadow off (she lies on it).
      const id = idl(f, 31);
      out.push(R(T, 'juliane', { seed: 31, L: 'hang', R: 'hang', expr: 'dazed',
        swollenEye: true, headTilt: q(id.headTilt, 1), bob: 0, tilt: 0, blink: blinkAt(f, 31) },
        [-1.5, 2.0, 0], { tint, roll: -1.35, blob: false }));
      break;
    }
    case 'search': {
      // Nobody on screen: the tiny search plane and the unbroken canopy tell it.
      break;
    }
    case 'creek': {
      // Juliane kneels at the creek (soles below the bank, legs hidden), reaching
      // toward the water; the thought bubble hangs above her head (a 3D billboard).
      // Round E: soles 1.2 (was 1.55) — the kit's cards have no kneel pose, so she
      // is sunk until only head, shoulders and the reaching arm show above the
      // bank, which reads as crouched/kneeling at the water. She sits SOUTH of
      // the near bank (z 8.4), on the ground at the water's edge.
      const id = idl(f, 41);
      out.push(R(T, 'juliane', { seed: 41, L: 'hang', R: 'reach', expr: 'tired',
        swollenEye: true, headTilt: q(id.headTilt + 8, 1), bob: id.bob, tilt: q(id.tilt + 3, 1), blink: blinkAt(f, 41) },
        [0, 1.2, 8.4], { tint }));
      break;
    }
    case 'prod': {
      // Same kneel, closer: her hand holds the sandal, prodding the creek bed.
      // The sandal itself is a 3D mesh at her hand (worldState positions it).
      // Round E: she kneels at the water's edge (z 6.9, was 7.2) so her hanging
      // hand (0.76 m above the soles, y 2.31) meets the sandal (0.30, 2.2, 6.75),
      // which dips its toe into the visible water (z <= 6.8).
      const id = idl(f, 51);
      out.push(R(T, 'juliane', { seed: 51, L: 'hang', R: 'hang', expr: 'tired',
        swollenEye: true, headTilt: q(id.headTilt + 10, 1), bob: id.bob, tilt: q(id.tilt + 3, 1), blink: blinkAt(f, 51) },
        [0, 1.55, 6.9], { tint }));
      break;
    }
    case 'hut': {
      // Juliane a small figure at the hut door, seen from the river bank.
      const id = idl(f, 61);
      out.push(R(T, 'juliane', { seed: 61, L: 'hang', R: 'hang', expr: 'tired',
        swollenEye: true, headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [18, 2, -12.8], { tint }));
      break;
    }
    case 'doorway': {
      // Three lumbermen stand in the hut doorway; Juliane sits inside, visible
      // between them (seated trick: soles below the hut floor). Round E: the two
      // jamb men stood BEHIND the wall segments (x 16.8/19.2) and were half-cut
      // by the jambs — they now stand INSIDE the 2 m door opening (17.5/18.5),
      // the third deeper inside at centre (18.0, -13.5, visible in the gap
      // between them), and she sits centred on the mat. The jamb men point in
      // at her (L/R 'point').
      const spots = [
        [17.5, -12.3, 'lumber1', 'hang', 'point'],
        [18.5, -12.3, 'lumber2', 'point', 'hang'],
        [18.0, -13.5, 'lumber3', 'hang', 'hang'],
      ];
      spots.forEach(([x, z, who, Lp, Rp], i) => {
        const id = idl(f, 71 + i);
        out.push(R(T, who, { seed: 71 + i, L: Lp, R: Rp,
          expr: i === 1 ? 'shock' : 'calm',
          headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 71 + i) },
          [x, DECK, z], { tint }));
      });
      const idJ = idl(f, 74);
      out.push(R(T, 'juliane', { seed: 74, L: 'hang', R: 'hang', expr: 'tired',
        swollenEye: true, headTilt: q(idJ.headTilt - 4, 1), bob: idJ.bob, tilt: q(idJ.tilt, 1), blink: blinkAt(f, 74) },
        [18.3, 1.3, -14.2], { tint }));
      break;
    }
    case 'fuel': {
      // Juliane lies at the hut door (same lying trick as shot 4, feet west, head
      // east); lumber1 stands west of her arm, his reaching right hand on the fuel
      // can above her arm (a 3D mesh, worldState positions it at his hand).
      const id = idl(f, 81);
      out.push(R(T, 'juliane', { seed: 81, L: 'hang', R: 'hang', expr: 'pained',
        swollenEye: true, headTilt: q(id.headTilt, 1), bob: 0, tilt: 0, blink: blinkAt(f, 81) },
        [17.0, 2.0, -13.5], { tint, roll: -1.35, blob: false }));
      const idL = idl(f, 82);
      out.push(R(T, 'lumber1', { seed: 82, L: 'hang', R: 'reach', expr: 'calm',
        headTilt: q(idL.headTilt - 6, 1), bob: idL.bob, tilt: q(idL.tilt, 1), blink: blinkAt(f, 82) },
        [17.4, DECK, -13.9], { tint }));
      break;
    }
    case 'canoe': {
      // Three lumbermen and Juliane aboard the gliding canoe (seated trick: soles
      // below the canoe floor, torsos above the gunwale). Round E: soles at y 1.72
      // (was 2.0) — with the new dugout's gunwale at 2.64 they sit LOW inside the
      // hull, torsos above the rim, instead of standing upright on a raft.
      const cx = W.canoeX;
      const seats = [[-1.2, 'lumber1', 91], [-0.4, 'lumber2', 92], [0.4, 'lumber3', 93], [1.2, 'juliane', 94]];
      seats.forEach(([dx, who, seed]) => {
        const id = idl(f, seed);
        const isJ = who === 'juliane';
        out.push(R(T, who, { seed, L: 'hang', R: isJ ? 'hang' : 'swing', sw: isJ ? 0 : q(Math.sin(f * 0.3 + seed) * 0.5, 2),
          expr: isJ ? 'tired' : 'calm', swollenEye: isJ ? true : undefined,
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [cx + dx, 1.72, -22], { tint }));
      });
      break;
    }
    case 'scientist': {
      // Adult Juliane — Dr Juliane Diller, zoologist — with her notebook, under
      // the huge rainforest trees. Same bean-head stick figure, grown up.
      // Round E: moved east to (-18.5, -20.5) — at (-20, -20) she stood dead on
      // the sign post's line and the post bisected her, hiding her right half and
      // half the notebook. The sign stays at (-20.2, -18.5), fully legible.
      const id = idl(f, 101);
      out.push(R(T, 'diller', { seed: 101, L: 'hang', R: 'belly', expr: 'calm', notebook: true,
        headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 101) },
        [-18.5, DECK, -20.5], { tint }));
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  // Rain, speed lines, ripples and the thought bubble are 3D billboards in worldState.
  return [];
};
