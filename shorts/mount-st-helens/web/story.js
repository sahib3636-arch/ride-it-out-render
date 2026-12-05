// Shot plan for "Mount St. Helens — the man who refused to leave the volcano"
// (Harry R. Truman) — timed to voice.wav (35.33 s, 1060 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, ~134 wpm.
// DO NOT speed the voice up; the shots are built to the full 35.33 s.
// Timing: work/PLAN.md (faster-whisper word timestamps; subtitle timing uses
// phrase boundaries only). Word frames below are the Whisper timings (exact).
// Phrases (frames): S1 0-255 | S2 283-392 | S3 414-510 | S4 532-653 |
// S5 679-799 | S6 817-901 | S7 929-1001 | S8 1031-1050 | tail 1051-1059.
// Cuts are at phrase starts, word starts or pauses, never mid-word.
// NOTE: steep high angles (~50 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// DEVIATION (PLAN.md): the model's 30.12 s list gave shots 7 and 8 only 1.54 s
// and 1.94 s. Retimed to the real VO: shot 7 takes "At 8:32 a.m., a 5.1
// earthquake" (86 f), shot 8 "dropped the north face." + pause (61 f), and
// shot 12 starts on "of" (f991) so it is 69 f. Every shot is >= 60 f.
// GEOGRAPHY (fact pack): the volcano stands SOUTH of Spirit Lake; the lodge is
// on the lake's north shore and the blast raced NORTH over it. So the valley
// is laid out with the volcano at z +48 (south), the lake at z 22..34, the
// lodge at z 8, and the cameras north of the action looking SOUTH — the
// volcano's north flank faces the camera, and the blast comes toward us.
// Truman is NOT President Harry S. Truman: Harry Randall Truman, a lodge
// keeper. Nothing in the visuals may imply the presidency.
// No dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
// The volcano must read as MOUNT ST. HELENS: a steep cone with a snow cap,
// green forested flanks, Spirit Lake at its foot, the lodge on the lake
// shore — NOT a generic triangle.
// Stations (world coords, DECK=2): the valley — ground x -80..80, z -60..80;
// the volcano cone (0,2,48); Spirit Lake (x -30..30, z 22..34); the log lodge
// (0,2,8) facing north; the lake road east-west at z 16; the seismograph
// interior set (x 60-72, z -8..4); Johnston's hilltop post (0,2,-24);
// the forest (x -40..40, z -30..-5); the cutaway set (x -70..-58, z -8..4).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1060, DECK = 2;
export const SHOTS = [
  { id: 'hook', a: 0, b: 109, light: 'day', drift: 1 },
  { id: 'porch', a: 110, b: 179, light: 'day', drift: 0.4 },
  { id: 'road', a: 180, b: 254, light: 'day', drift: 1 },
  { id: 'map', a: 255, b: 391, light: 'day', drift: 1 },
  { id: 'reporter', a: 392, b: 453, light: 'day', drift: 0.4 },
  { id: 'quote', a: 454, b: 531, light: 'day', drift: 0.4 },
  { id: 'seismo', a: 532, b: 617, light: 'interior', drift: 0.4 },
  { id: 'slide', a: 618, b: 678, light: 'day', drift: 1 },
  { id: 'johnston', a: 679, b: 816, light: 'day', drift: 0.5 },
  { id: 'trees', a: 817, b: 928, light: 'ash', drift: 1 },
  { id: 'cutaway', a: 929, b: 990, light: 'ash', drift: 0.4 },
  { id: 'plain', a: 991, b: 1059, light: 'ash', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const easeIn = (t) => { t = clamp(t); return t * t * t; };
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// Word frames (faster-whisper, exact):
// "On" f0-5 | "18" f5-13 | "May" f13-25 | "1980," f25-47 | "a" f56-59 |
// "Washington" f59-71 | "volcano" f71-85 | "blew" f85-98 | "sideways," f98-109 |
// "and" f133-137 | "Harry" f137-142 | "Truman," f142-153 | "83," f164-169 |
// "had" f191-195 | "refused" f195-203 | "to" f203-214 | "leave" f214-220 |
// "his" f220-226 | "Spirit" f226-236 | "Lake" f236-243 | "Lodge." f243-255 |
// "Mount" f283-287 | "St." f287-293 | "Helens" f297-307 | "woke" f307-314 |
// "in" f314-322 | "March" f322-329 | "after" f329-339 | "123" f339-361 |
// "quiet" f361-382 | "years." f382-392 | "Truman" f414-422 | "told" f422-430 |
// "reporters," f430-440 | "if" f454-459 | "the" f459-461 | "mountain" f461-466 |
// "goes," f466-475 | "I'm" f487-493 | "going" f493-496 | "with" f496-505 |
// "it." f505-510 | "At" f532-536 | "8" f536-542 | ".32" f542-558 | "a" f558-564 |
// ".m.," f564-578 | "a" f578-580 | "5" f580-589 | ".1" f589-606 |
// "earthquake" f606-618 | "dropped" f618-631 | "the" f631-640 | "north" f640-644 |
// "face." f644-653 | "Volcanologist" f679-692 | "David" f692-704 | "Johnston" f704-714 |
// "radioed," f714-728 | "Vancouver," f767-770 | "this" f789-790 | "is" f790-794 |
// "it." f794-799 | "The" f817-826 | "blast" f826-833 | "flattened" f833-850 |
// "230" f850-860 | "square" f860-888 | "miles." f888-901 | "Truman's" f929-938 |
// "lodge" f938-946 | "lay" f946-954 | "under" f954-961 | "150" f961-970 |
// "feet" f970-991 | "of" f991-995 | "debris." f995-1001 | "The" f1031 |
// "mountain" f1031-1035 | "kept" f1035-1045 | "him." f1045-1050.
export const STING_F = 1050; // the kicker lands on "him." — a quiet hold, no camera kick
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // Bright May morning in the Cascades: blue sky, warm sun, green valley
  day: { az: 140, el: 50, sky: '#7ab8e8', ground: '#6a6a5a', hemi: 1.2, sun: '#fff0c0', sunI: 2.6, fog: '#a8c8d8', fogNear: 45, fogFar: 280,
    skyTop: '#3f80d4', skyHor: '#c3e0e8', sat: 1.08, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
  // Warm interior light: the seismograph room
  interior: { az: 140, el: 45, sky: '#3a2c20', ground: '#2a2018', hemi: 1.1, sun: '#ffe0b0', sunI: 1.8, fog: '#4a3828', fogNear: 8, fogFar: 60,
    skyTop: '#2a2018', skyHor: '#6a5238', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // Grey blast light: the sky gone ash-grey, dim sun, grey fog — shots 10-12
  ash: { az: 200, el: 40, sky: '#8a8a86', ground: '#5a5a56', hemi: 1.4, sun: '#d8d0c0', sunI: 1.6, fog: '#9a9a94', fogNear: 30, fogFar: 220,
    skyTop: '#5a5a60', skyHor: '#b8b4a8', sat: 0.9, waterDeep: '#5a5a56', waterShal: '#7a7a74', glint: '#d8d8d0', vig: 0.26, shadowExt: 40 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- volcano state ----------
// bulgeK: the north flank swells in stages through the map shot (0 intact, 1 full bulge).
// slideK: the whole north face slips down as one slab (shot 8, f618-665).
// blastK: the sideways blast cloud bursts from the north flank (shot 1).
// fallK / waveK: the forest topples and the grey wave sweeps north (shot 10).
// needleK: the seismograph needle's scribble amplitude (shot 7, ramps with the quake).
export const bulgeK = (f) => smooth(ramp(f, 283, 391));
export const quakeK = (f) => smooth(ramp(f, 300, 390));
export const blastK = (f) => smooth(ramp(f, 15, 100));
export const slideK = (f) => smooth(ramp(f, 618, 665));
export const needleK = (f) => smooth(ramp(f, 575, 617));
export const fallK = (f) => smooth(ramp(f, 830, 920));
export const waveK = (f) => smooth(ramp(f, 817, 900));
export const drumSpin = (f) => f * 0.05; // the seismograph drum turns slowly
export const smokeK = (f) => (shotAt(f).id === 'plain' ? 1 : shotAt(f).id === 'hook' ? 0.25 : 0);

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // wide, slow push-in, straight-on from the north: the green Cascade valley,
  // Spirit Lake, the volcano blasting a grey cloud sideways (north) from its
  // flank; the small lodge on the lake shore. Centred on the cone axis so
  // the 44 m base fits the portrait frame (an off-axis camera cut its base).
  hook: [
    { f: 0, pos: [2, 12, -52], look: [-1, 12, 30], fov: 58 },
    { f: 109, pos: [2, 11.8, -50], look: [-1, 12, 30], fov: 57 },
  ],
  // medium, eye level: Truman on the log-lodge porch, arms crossed, facing a
  // uniformed officer who points down the road. The volcano shoulders rise
  // over the roof behind them. FIX (parent gate): camera pulled back so the
  // officer's pointing arm stays in frame (it was clipped at the right edge).
  porch: [
    { f: 110, pos: [0, 3.8, -5.2], look: [0, 3.4, 4.5], fov: 52 },
    { f: 179, pos: [0, 3.75, -5.3], look: [0, 3.4, 4.5], fov: 51 },
  ],
  // tracking, sideways: the camera slides west-to-east along the lake road
  // past the striped roadblock barrier and the parked patrol car, the look
  // sweeping from the barrier to the small lodge.
  road: [
    { f: 180, pos: [-26, 7, 30], look: [-14, 3, 16], fov: 52 },
    { f: 254, pos: [-4, 7, 30], look: [0, 3.5, 8], fov: 51 },
  ],
  // steep high angle (~54 deg down, never true top-down): the valley as a
  // diorama — mountain, lake, lodge. Zigzag quake marks ripple out and the
  // north flank swells in stages. No cards in this shot (pure 3D).
  map: [
    { f: 255, pos: [0, 64, -38], look: [0, 2, 18], fov: 52 },
    { f: 391, pos: [0, 65, -37], look: [0, 2, 18], fov: 51 },
  ],
  // medium, two-shot: the reporter (notepad in hand, mic) faces Truman on the
  // porch. The reporter stands nearer the camera, Truman behind him.
  // FIX (parent gate): Truman stood AT the wall plane (z 5.5 = the lodge wall's
  // front face) so the wall clipped the right half of his card — he read as
  // bisected by the frame edge. He is now 1.2 m in front of the wall, and the
  // camera is pulled back + widened so both figures fit with margin.
  reporter: [
    { f: 392, pos: [0.1, 3.6, -2.5], look: [0, 3.4, 5], fov: 50 },
    { f: 453, pos: [0.1, 3.55, -2.6], look: [0, 3.4, 5], fov: 49 },
  ],
  // close-up: Truman's face, chin up, mouth open mid-sentence; the mountain
  // sits small and calm behind him, a microphone at the lower edge.
  quote: [
    { f: 454, pos: [0, 3.6, -2], look: [0, 4.2, 1], fov: 38 },
    { f: 531, pos: [0, 3.55, -2.1], look: [0, 4.2, 1], fov: 37 },
  ],
  // close-up: a seismograph on a table — the drum turns, the needle scribbles
  // wildly across the paper. "8:32 a.m." plaque on the wall behind it.
  // FIX (parent gate): camera pulled back 0.7 m so the paper roll and lamp
  // stay in frame.
  seismo: [
    { f: 532, pos: [66, 3.6, 4.2], look: [66, 3.0, -2], fov: 46 },
    { f: 617, pos: [66, 3.55, 4.1], look: [66, 3.0, -2], fov: 45 },
  ],
  // wide, low angle, from the east: the mountain's whole north face slips down
  // as one grey slab toward the lake.
  // FIX (parent gate): the old camera was close enough that the 20 m slab
  // filled 63% of the frame. Pulled back and raised so the whole cone, the
  // (now smaller) slab and the lake read together.
  slide: [
    { f: 618, pos: [68, 18, -28], look: [0, 11, 40], fov: 56 },
    { f: 678, pos: [68, 18.2, -27.5], look: [0, 11, 40], fov: 55 },
  ],
  // medium close-up, slow push-in: Johnston at the hilltop post, radio mic at
  // his mouth, mouth wide open; the volcano looms behind him.
  // FIX (parent gate): the old camera was 14 m away, so Johnston filled ~15%
  // of the frame (a wide, not the listed medium close-up) and his mic read as
  // floating. Camera now ~5.5 m away: he fills ~44% of the frame height.
  johnston: [
    { f: 679, pos: [0, 4.6, -29.5], look: [0, 4.3, -24], fov: 50 },
    { f: 816, pos: [0, 4.65, -29.2], look: [0, 4.35, -24], fov: 49 },
  ],
  // high angle from the north-east (~25 deg down): rows of pine trees all
  // topple in the same direction as a grey wave sweeps across the forest.
  // FIX (parent gate): the old steep top-down view foreshortened the falling
  // trees to grey discs (they tip straight at a northern camera) and the wave
  // was 34 m away and invisible. From the north-east the tipping reads in
  // profile and the wave wall is close and visible.
  trees: [
    { f: 817, pos: [30, 14, -52], look: [-2, 2, -14], fov: 55 },
    { f: 928, pos: [30, 14.2, -51], look: [-2, 2, -14], fov: 54 },
  ],
  // medium, side-on cross-section: the lodge in cutaway under a thick grey
  // debris layer; a tall measuring pole beside it marked "150 ft" at the top.
  cutaway: [
    { f: 929, pos: [-58, 4.5, 10], look: [-64, 3, -3], fov: 48 },
    { f: 990, pos: [-58, 4.45, 10.1], look: [-64, 3, -3], fov: 47 },
  ],
  // wide, slow push-in: a bare grey plain, no lodge or lake in sight; the
  // shorter mountain smokes on the horizon.
  plain: [
    { f: 991, pos: [0, 6, -30], look: [0, 8, 48], fov: 56 },
    { f: 1059, pos: [0, 5.9, -28], look: [0, 8, 48], fov: 55 },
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
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'hook': return { focus: dist(C.pos, [0, 14, 48]), cinf: 0 };
    case 'porch': return { focus: dist(C.pos, [0, 3.4, 5]), cinf: 8 };
    case 'road': return { focus: dist(C.pos, [-10, 3, 16]), cinf: 0 };
    case 'map': return { focus: dist(C.pos, [0, 2, 20]), cinf: 0 };
    case 'reporter': return { focus: dist(C.pos, [0, 3.4, 5]), cinf: 8 };
    case 'quote': return { focus: dist(C.pos, [0, 3.6, 1]), cinf: 10 };
    case 'seismo': return { focus: dist(C.pos, [66, 3, -2]), cinf: 12 };
    case 'slide': return { focus: dist(C.pos, [0, 12, 30]), cinf: 0 };
    case 'johnston': return { focus: dist(C.pos, [0, 4.5, -24]), cinf: 8 };
    case 'trees': return { focus: dist(C.pos, [0, 2, -14]), cinf: 0 };
    case 'cutaway': return { focus: dist(C.pos, [-64, 3.4, -2]), cinf: 0 };
    case 'plain': return { focus: dist(C.pos, [0, 8, 48]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  const shimmerK = Math.sin(f * 0.11);
  const swayK = Math.sin(f * 0.05);
  const flickerK = 0.75 + 0.25 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1.3);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, bulgeK: bulgeK(f), quakeK: quakeK(f), blastK: blastK(f),
    slideK: slideK(f), needleK: needleK(f), fallK: fallK(f), waveK: waveK(f),
    drumSpin: drumSpin(f), smokeK: smokeK(f),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'ash' ? '#c8c4bc' : S.light === 'interior' ? '#ffe0b0' : '#ffffff';
  switch (S.id) {
    case 'hook': {
      // Landscape only: the volcano, the lake and the lodge tell it.
      break;
    }
    case 'porch': {
      // Truman on the lodge porch, arms crossed, stubborn; the officer points
      // down the road. Two cats sit on the porch (3D meshes in worldState).
      const id = idl(f, 21);
      out.push(R(T, 'truman', { seed: 21, L: 'cross', R: 'cross', expr: 'stubborn',
        headTilt: q(id.headTilt - 3, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 21) },
        [1.3, DECK, 3.2], { tint }));
      const idO = idl(f, 22);
      out.push(R(T, 'guard', { seed: 22, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(idO.headTilt - 2, 1), bob: idO.bob, tilt: q(idO.tilt, 1), blink: blinkAt(f, 22) },
        [-1.2, DECK, 3.2], { tint }));
      break;
    }
    case 'road': {
      // The officer stands by the barrier, waving traffic back; the lodge
      // waits at the end of the road.
      const id = idl(f, 31);
      out.push(R(T, 'guard', { seed: 31, L: 'hang', R: 'wave', wv: f * 0.35, expr: 'stern',
        headTilt: q(id.headTilt - 2, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
        [-8, DECK, 16.5], { tint }));
      break;
    }
    case 'map': {
      // Diorama only: no cards (a top-down card would vanish edge-on).
      break;
    }
    case 'reporter': {
      // The reporter faces Truman on the porch, notepad in his right hand
      // (opts.notebook needs the 'belly' arm), the mic a 3D mesh at his side.
      const id = idl(f, 41);
      out.push(R(T, 'reporter', { seed: 41, L: 'hang', R: 'belly', notebook: true, expr: 'calm',
        headTilt: q(id.headTilt - 2, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 41) },
        [0.9, DECK, 4.2], { tint }));
      const idT = idl(f, 42);
      out.push(R(T, 'truman', { seed: 42, L: 'cross', R: 'cross', expr: 'stubborn',
        headTilt: q(idT.headTilt - 3, 1), bob: idT.bob, tilt: q(idT.tilt, 1), blink: blinkAt(f, 42) },
        [-0.2, DECK, 4.3], { tint }));
      break;
    }
    case 'quote': {
      // Truman close-up, chin up (headTilt -8), mouth open mid-sentence
      // (FACE.shock reads as speaking at this size); the mountain sits small
      // and calm behind him, a microphone at the lower edge (3D mesh).
      // Head bobs on the stressed words: "mountain" f461, "going" f493.
      const id = idl(f, 51);
      const stress = (f >= 461 && f <= 470) || (f >= 493 && f <= 502) ? -0.02 : 0;
      out.push(R(T, 'truman', { seed: 51, L: 'cross', R: 'cross', expr: 'shock',
        headTilt: q(id.headTilt - 8, 1), bob: q(id.bob + stress, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 51) },
        [0, DECK, 1], { tint }));
      break;
    }
    case 'seismo': {
      // Nobody on screen: the scribbling needle tells it.
      break;
    }
    case 'slide': {
      // Nobody on screen: the sliding face tells it.
      break;
    }
    case 'johnston': {
      // Johnston at the hilltop post, radio mic at his mouth (3D mesh at his
      // raised hand), mouth wide open on "Vancouver, Vancouver! This is it!"
      // (f767-799). His head bobs on "Vancouver" f767 and "it!" f794.
      const id = idl(f, 61);
      const shouting = f >= 767 && f <= 799;
      const stress = (f >= 767 && f <= 775) || (f >= 794 && f <= 799) ? -0.02 : 0;
      out.push(R(T, 'johnston', { seed: 61, L: 'hang', R: 'reach', lift: 0.35, expr: shouting ? 'shock' : 'stern',
        headTilt: q(id.headTilt - 6, 1), bob: q(id.bob + stress, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 61) },
        [0, 2.7, -24], { tint }));
      break;
    }
    case 'trees': {
      // Nobody on screen: the falling forest tells it.
      break;
    }
    case 'cutaway': {
      // Nobody on screen: the buried lodge tells it. (The fact pack forbids
      // staging Truman's last moments.)
      break;
    }
    case 'plain': {
      // Nobody on screen: the bare plain tells it.
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  // Ash, blast, smoke and the grey wave are 3D billboards in worldState.
  return [];
};
