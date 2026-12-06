// Shot plan for "Great Fire of London / Samuel Pepys" — timed to voice.wav
// (31.72 s, 975 frames). Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts,
// one take. 80 words, ~151 wpm. DO NOT speed the voice up; the shots are built
// to the full 31.72 s + a 0.78 s silent tail hold (the parent pads the VO with
// 0.78 s silence after the last word; Whisper timings unchanged). Timing:
// whisper_words.json (Whisper word timestamps).
// Word frames (Whisper, exact): "At" f0-4 | "about" f4-8 | "1" f8-16 | "a" f16-19 |
// ".m." f19-28 | "on" f29-31 | "Sunday" f31-41 | "2" f41-50 | "September" f50-67 |
// "1666," f67-97 | "a" f114-115 | "spark" f115-125 | "in" f125-132 | "a" f132-135 |
// "putting" f135-142 | "lane" f142-151 | "bakery" f151-163 | "set" f163-174 |
// "London" f174-185 | "alive." f185-195 | "Samuel" f214-223 | "Peeps," f223-236 |
// "33," f240-256 | "told" f266-272 | "King" f272-281 | "Charles" f281-293 |
// "II" f293-307 | "only" f307-326 | "pulling" f326-338 | "down" f338-344 |
// "houses" f344-359 | "could" f359-367 | "stop" f367-376 | "it." f376-380 |
// "The" f395-398 | "king" f398-404 | "ordered" f404-415 | "it." f415-422 |
// "In" f439-442 | "four" f442-448 | "days," f448-455 | "the" f467-469 |
// "fire" f469-478 | "took" f478-484 | "about" f484-490 | "13" f490-504 |
// ",200" f504-536 | "houses," f536-551 | "87" f563-573 | "churches" f573-590 |
// "and" f590-603 | "old" f603-608 | "St." f608-616 | "Paul's." f622-634 |
// "Officially" f649-662 | "six" f662-672 | "died." f672-682 | "The" f697-700 |
// "true" f700-706 | "toll" f706-713 | "is" f713-719 | "unknown," f719-728 |
// "likely" f742-748 | "higher." f748-759 | "On" f773-787 | "the" f787-790 |
// "evening" f790-797 | "of" f797-802 | "four" f802-806 | "September," f806-821 |
// "Peeps" f829-833 | "buried" f833-843 | "his" f843-849 | "Parmesan." f849-865 |
// "The" f884-887 | "fire" f887-895 | "stopped" f895-903 | "short." f903-914 |
// "He" f928-931 | "dug" f931-935 | "it" f935-939 | "up." f939-944 | tail 945-951.
// Cuts are at word starts or pauses, never mid-word.
// FIX ROUND (6 Dec 2026): the S4/S5 cut moved f381 -> f375 (12.52 s, the exact
// word boundary between "stop" and "it."). Total frames 952 -> 975 (f0000-f0974):
// S11 holds the cheese for a 0.78 s silent tail (liftK reaches 1 at f945 and
// stays there — ramp() clamps — so the wheel HOLDS at the top for f945-974).
// S5 is now 64 f (2.13 s) and S11 60 f (2.00 s): both clear the 2 s rule, so
// the old under-2 s deviations are gone.
// NOTE: steep high angles (~48-55 deg down), never true top-down: cards are
// vertical billboards and vanish edge-on from directly above (YWS table-shot
// lesson). Shots 3 and 8 have no cards, but the steep angle keeps the depth.
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
// Characters are flat 2D stick figures (bean head, dot eyes, thick outline) in
// a painted 3D world — Pepys in 17th-century dress, King Charles II with a
// crown, Sir William Penn as the neighbour in shot 9. Shot 8: six small
// blanket-covered shapes in a neat line on a bare ashy street, ground fading
// to empty blank space beyond them (the six recorded deaths; tasteful, no gore,
// no faces). All named persons deceased (fact pack, living-person check 6 Dec).
// Stations (world coords, DECK=2): the Pudding Lane street (x -45..45, z -14..14);
// the bakery interior (x 60-76, z -8..4); the Whitehall room (x 60-76, z -8..4);
// the rooftop grid (x -28..28, z -28..12); the steeples (z -22, x -18..18);
// the ash street (x -30..30, z -20..20); the garden (x 40..56, z -10..10,
// pit at (48,2,-1)); the Navy Office house at (18,2,-8) in the street set.
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 975, DECK = 2;
export const SHOTS = [
  { id: 'lane', a: 0, b: 96, light: 'night', drift: 1 },
  { id: 'bakery', a: 97, b: 194, light: 'nightFire', drift: 0.4 },
  { id: 'roofs', a: 195, b: 258, light: 'fire', drift: 1 },
  { id: 'whitehall', a: 259, b: 374, light: 'interior', drift: 0.4 },
  { id: 'order', a: 375, b: 438, light: 'interior', drift: 0.25 },
  { id: 'pulldown', a: 439, b: 562, light: 'fire', drift: 1 },
  { id: 'steeples', a: 563, b: 634, light: 'fire', drift: 0.5 },
  { id: 'six', a: 635, b: 773, light: 'ash', drift: 0.5 },
  { id: 'garden', a: 774, b: 849, light: 'dusk', drift: 0.5 },
  { id: 'navyoffice', a: 850, b: 914, light: 'duskFire', drift: 1 },
  { id: 'cheese', a: 915, b: 974, light: 'dusk', drift: 0.25 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const easeIn = (t) => { t = clamp(t); return t * t * t; };
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 944; // the kicker lands on "up." — a quiet hold on the cheese
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // night on Pudding Lane: dark blue sky, pale moon, the bakery window glowing
  night: { az: 200, el: 40, sky: '#1a2238', ground: '#23232e', hemi: 1.1, sun: '#c8d4f0', sunI: 0.8, fog: '#2c3550', fogNear: 25, fogFar: 200,
    skyTop: '#141c34', skyHor: '#3a4a6a', sat: 1.0, waterDeep: '#1a2a3a', waterShal: '#2a4a5a', glint: '#c8dcf0', vig: 0.3, shadowExt: 40 },
  // the bakery interior at night: dark, lit by the oven mouth and one candle
  nightFire: { az: 200, el: 40, sky: '#241a16', ground: '#2a2018', hemi: 1.3, sun: '#ff9040', sunI: 1.6, fog: '#3a2820', fogNear: 8, fogFar: 60,
    skyTop: '#1a1410', skyHor: '#5a3a28', sat: 1.05, waterDeep: '#1a2a3a', waterShal: '#2a4a5a', glint: '#ffb060', vig: 0.3, shadowExt: 12 },
  // the burning city: red-orange smoky sky, the fire itself the sun
  fire: { az: 250, el: 18, sky: '#c09878', ground: '#6a4638', hemi: 2.4, sun: '#ff9040', sunI: 3.0, fog: '#c87850', fogNear: 45, fogFar: 280,
    skyTop: '#3a1a1a', skyHor: '#e87838', sat: 1.1, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffb060', vig: 0.28, shadowExt: 40 },
  // warm candlelit interior: Whitehall, the King giving the order
  interior: { az: 140, el: 45, sky: '#3a2c20', ground: '#2a2018', hemi: 1.1, sun: '#ffe0b0', sunI: 1.8, fog: '#4a3828', fogNear: 8, fogFar: 60,
    skyTop: '#2a2018', skyHor: '#6a5238', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // the ashy street: pale grey, low saturation — the ground fades to blank
  ash: { az: 200, el: 50, sky: '#8a8a86', ground: '#6a6a64', hemi: 1.6, sun: '#e8e0d0', sunI: 1.2, fog: '#b8b4ac', fogNear: 18, fogFar: 48,
    skyTop: '#8a8a86', skyHor: '#c8c4bc', sat: 0.9, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#e8e0d0', vig: 0.2, shadowExt: 30 },
  // the garden at dusk: purple-orange sky, low warm sun
  dusk: { az: 250, el: 18, sky: '#a8889a', ground: '#6a5248', hemi: 1.9, sun: '#ffc890', sunI: 2.2, fog: '#c89078', fogNear: 40, fogFar: 240,
    skyTop: '#3a2a5a', skyHor: '#e8a06a', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.26, shadowExt: 30 },
  // dusk lit orange by the fire at the street's edge
  duskFire: { az: 250, el: 18, sky: '#c09878', ground: '#6a4638', hemi: 2.4, sun: '#ff9040', sunI: 2.8, fog: '#c87850', fogNear: 40, fogFar: 240,
    skyTop: '#2a1a3a', skyHor: '#e87838', sat: 1.1, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffb060', vig: 0.28, shadowExt: 30 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress values ----------
// glowK: the orange glow spreading across the rooftops (shot 3) — 0 at the
// bakery, 1 across the grid. pullK: the house front the workmen haul at
// (shot 6) tilts 0 -> 1 as they pull. cheeseK: the Parmesan wheel lowers into
// the pit (shot 9). liftK: the wheel + hands rise out of the pit (shot 11).
// windK: the east wind bending the flames (shot 6 = 1, elsewhere a breeze).
export const glowK = (f) => smooth(ramp(f, 195, 258));
export const pullK = (f) => smooth(ramp(f, 460, 540));
export const cheeseK = (f) => smooth(ramp(f, 785, 825)); // FIX ROUND 2: the wheel reaches the pit by f825, so at f0811 it is just above the rim, not floating 0.5 m up
export const liftK = (f) => smooth(ramp(f, 918, 945)); // reaches 1 at f945 and
// HOLDS there to f974 (ramp clamps): the 0.78 s silent tail hold on the cheese
// the two fleeing townsfolk in shot 1 run west down the lane (walk phase from walk())
export const fleeWalk = (f) => walk(f, 0, 2.2, 0.9);
export const fleeX = (f) => lerp(-2, -14, ramp(f, 0, 96));
// the workman with a hook walks the cleared strip (shot 10)
// (the bucket runner was cut: at the tracking camera's narrow frame he never
// stayed near the look axis — the flames, smoke, tilting front and workmen
// carry the motion in shot 6)
export const stripWalk = (f) => walk(f, 850, 1.2, 0.8);
export const stripX = (f) => lerp(2, 10, ramp(f, 850, 914));

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // FIX ROUND: camera moved forward/down and aimed at the bakery so the
  // bakery reads bigger, with the fleeing townsfolk still on the look axis;
  // the foreground cobbles are dressed with a cart + barrels + crates (see
  // streetGroup) instead of a bare polka-dot plane.
  lane: [
    { f: 0, pos: [10, 4.8, -0.5], look: [-7, 4.2, -4], fov: 56 },
    { f: 96, pos: [10, 4.75, -0.6], look: [-7, 4.2, -4], fov: 55 },
  ],
  // FIX ROUND 2: the widened camera shrank the oven and left the floor bare
  // in the centre (the barrel was a giant cut-off cylinder at right). Now
  // tighter + closer (fov 50): the oven fills the frame, the plank + sacks +
  // table + barrel read at mid-ground, the floor band is dressed.
  bakery: [
    { f: 97, pos: [68, 3.1, 0.8], look: [67.8, 3.1, -6.2], fov: 50 },
    { f: 194, pos: [68, 3.08, 0.75], look: [67.8, 3.1, -6.2], fov: 49 },
  ],
  // FIX ROUND: lower + closer so the far ground band at the top of the frame
  // is houses and smoke, not a plain brown strip; the centre flames are
  // bigger and the spread glow is stronger (see roofGroup / worldState).
  roofs: [
    { f: 195, pos: [0, 31, 13], look: [0, 2, -6], fov: 52 },
    { f: 258, pos: [0, 30.5, 12.5], look: [0, 2, -6], fov: 51 },
  ],
  // medium, side-on: the Whitehall room — Pepys standing, pointing toward the
  // window, facing the King seated on his throne; the orange fire glow in the
  // window behind the King. Tight cluster: Pepys 6 m out, the King 12 m out,
  // the throne framing him (the first staging left the King tiny behind the
  // table, the throne reading as a red cabinet).
  whitehall: [
    { f: 259, pos: [62.5, 3.7, 1.5], look: [69.5, 3.1, -5], fov: 50 },
    { f: 374, pos: [62.5, 3.65, 1.4], look: [69.5, 3.1, -5], fov: 49 },
  ],
  // FIX ROUND: tighter and more frontal on the King, so the throne is a
  // backdrop behind him instead of a giant red box at frame left, and the
  // empty rug band is cropped out at the bottom. The King sits 1.5 m west of
  // the throne centre (70.0) so his raised open hand lands against the orange
  // window glow, clear of the throne back (x 70.9-72.1, top 3.85) — the ray
  // through the hand misses the throne and hits the window opening.
  order: [
    { f: 375, pos: [69.4, 3.5, -1.8], look: [70.4, 3.4, -5.8], fov: 36 },
    { f: 438, pos: [69.4, 3.45, -1.9], look: [70.4, 3.4, -5.8], fov: 35 },
  ],
  // tracking, side-on: the camera slides east along the narrow timber street
  // past the workmen hauling at a house front, flames bent by the east wind.
  // The look moves slower than the camera (the workmen stay near the axis).
  pulldown: [
    { f: 439, pos: [-16, 4.5, 4], look: [-8, 4, -4], fov: 55 },
    { f: 562, pos: [-4, 4.5, 4], look: [-2, 4, -4], fov: 55 },
  ],
  // FIX ROUND: raised + moved in, looking down more, so the dark empty
  // foreground shrinks to ~20% and the churches fill the frame; the base
  // flames now sit in FRONT of the nave fronts (they were hidden behind them)
  // and the black edge slabs are re-dressed as low ruined walls (see
  // steepleGroup).
  steeples: [
    { f: 563, pos: [0, 7, 14], look: [0, 8, -22], fov: 55 },
    { f: 634, pos: [0, 6.95, 13.9], look: [0, 8, -22], fov: 54 },
  ],
  // FIX ROUND 2: the diagonal row was too wide for the portrait frame (only
  // 3 of 6 mounds were visible) and the camera was too low. Now higher and
  // looking down a RECEDING row along z: each mound's long axis is along x,
  // seen side-on, near ones big, far ones small, horizon ruins at the top.
  six: [
    { f: 635, pos: [0, 8, 7], look: [0, 2, -3], fov: 52 },
    { f: 773, pos: [0, 7.9, 6.9], look: [0, 2, -3], fov: 51 },
  ],
  // FIX ROUND 2: the old camera still clipped the title board (its top sat
  // above the frame) and left ~35% empty lawn. Now eye-level, looking
  // slightly UP: the board sits fully in frame at the top, the men + pit +
  // wheel fill the middle, the lawn is ~30% and dressed at the bottom edge.
  garden: [
    { f: 774, pos: [48, 3.2, 7.5], look: [48, 3.4, -1.5], fov: 48 },
    { f: 849, pos: [48, 3.18, 7.4], look: [48, 3.4, -1.5], fov: 47 },
  ],
  // FIX ROUND 2: the old push-in made the house a giant blank box and the
  // flames (at the ruins west of the strip) were behind-left, out of frame.
  // Now pulled back + up: the house reads at ~50% of frame height, the strip
  // and the flanking flames are in frame, the street dressing is not cut.
  navyoffice: [
    { f: 850, pos: [-14, 7, 5], look: [14, 4, -7], fov: 50 },
    { f: 914, pos: [-2, 6, 1.5], look: [14, 4, -7], fov: 50 },
  ],
  // FIX ROUND 2: the old camera was so close that the forearms (angling
  // toward the lens) filled the bottom corners as giant skin wedges. Now
  // pulled back: the wheel + hands fill the frame and the forearms (now
  // angling up-outward) exit at the top/sides, not at the lens.
  cheese: [
    { f: 915, pos: [47.8, 3.4, 2.6], look: [48, 2.4, -1], fov: 40 },
    { f: 974, pos: [47.8, 3.35, 2.5], look: [48, 2.4, -1], fov: 39 },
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
    case 'lane': return { focus: dist(C.pos, [-6, 4.5, -8]), cinf: 0 };
    case 'bakery': return { focus: dist(C.pos, [68, 3, -6]), cinf: 10 };
    case 'roofs': return { focus: dist(C.pos, [0, 2, -8]), cinf: 0 };
    case 'whitehall': return { focus: dist(C.pos, [69.5, 3.1, -5]), cinf: 6 };
    case 'order': return { focus: dist(C.pos, [70.0, 3.4, -5.8]), cinf: 10 };
    case 'pulldown': return { focus: dist(C.pos, [-4, 4, -4]), cinf: 0 };
    case 'steeples': return { focus: dist(C.pos, [0, 10, -22]), cinf: 0 };
    case 'six': return { focus: dist(C.pos, [0, 2, -2]), cinf: 0 };
    case 'garden': return { focus: dist(C.pos, [48, 2.8, -1]), cinf: 6 };
    case 'navyoffice': return { focus: dist(C.pos, [10, 4, -6]), cinf: 0 };
    case 'cheese': return { focus: dist(C.pos, [48, 2.3, -1]), cinf: 12 };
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
  // the King's hand rises on "ordered" (f404-415)
  const handK = S.id === 'order' ? smooth(ramp(f, 404, 415)) : S.id === 'whitehall' ? 0 : 0;
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, light: S.light,
    glowK: S.id === 'roofs' ? glowK(f) : S.id === 'lane' ? 0.15 : 0,
    pullK: S.id === 'pulldown' ? pullK(f) : 0,
    cheeseK: S.id === 'garden' ? cheeseK(f) : 0,
    liftK: S.id === 'cheese' ? liftK(f) : 0,
    windK: S.id === 'pulldown' ? 1 : S.id === 'steeples' ? 0.4 : 0.15,
    fireK: S.id === 'lane' ? 0.3 : S.id === 'bakery' ? 0.9 : S.id === 'roofs' ? 0.8 : S.id === 'pulldown' ? 1 : S.id === 'steeples' ? 0.85 : S.id === 'navyoffice' ? 0.9 : S.id === 'six' ? 0.1 : 0,
    smokeK: S.id === 'lane' ? 0.4 : S.id === 'roofs' ? 0.8 : S.id === 'pulldown' ? 1 : S.id === 'steeples' ? 0.9 : S.id === 'navyoffice' ? 0.8 : S.id === 'six' ? 0.3 : S.id === 'garden' ? 0.3 : 0,
    handK, flickerK, shimmerK, swayK,
    fleeX: fleeX(f), fleeWalk: fleeWalk(f),
    stripX: stripX(f), stripWalk: stripWalk(f) };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'night' ? '#b8c4d8' : S.light === 'nightFire' ? '#ffd8b0' : S.light === 'interior' ? '#ffe0b0' : S.light === 'ash' ? '#d8d4cc' : S.light === 'fire' || S.light === 'duskFire' ? '#ffd8b0' : '#ffffff';
  switch (S.id) {
    case 'lane': {
      // Three townsfolk flee west down the lane, away from the bakery. They run
      // just north of the street centre (z -1..1.6) so they stay near the
      // camera's look axis through the shot.
      const w = W.fleeWalk;
      [['townM', 11, 0, 0], ['townF', 12, 1.6, 1.2], ['townM2', 13, 0.8, 2.0]].forEach(([who, seed, dz, dx]) => {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + (seed === 12 ? 0.5 : seed === 13 ? 0.25 : 0), 3), lift: 110,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.9, 2), expr: 'shock',
          headTilt: q(id.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(10, 1), blink: blinkAt(f, seed) },
          [W.fleeX + dx, DECK, -1 + dz], { tint }));
      });
      break;
    }
    case 'whitehall': {
      // Pepys stands left, one arm pointing toward the window, facing the King.
      // His pointing arm + head bob land on "only pulling down houses" (f307-359).
      const id = idl(f, 21);
      const stress = f >= 307 && f <= 359 ? 1 : 0;
      out.push(R(T, 'pepys', { seed: 21, L: 'hang', R: 'point', expr: 'stern',
        headTilt: q(id.headTilt - 6 + stress * 2, 1), bob: id.bob, tilt: q(id.tilt + stress * 2, 1), blink: blinkAt(f, 21) },
        [66.5, DECK, -3.5], { tint }));
      // The King sits on his throne (card sunk 0.5 so his legs read as seated
      // behind the throne's front — the Halifax lounge-passenger trick).
      const idK = idl(f, 22);
      out.push(R(T, 'king', { seed: 22, L: 'hang', R: 'hang', expr: 'stern',
        headTilt: q(idK.headTilt - 4, 1), bob: idK.bob, tilt: q(idK.tilt, 1), blink: blinkAt(f, 22) },
        [71.5, DECK - 0.5, -5.8], { tint }));
      // No courtier: the narrow frame has no clean spot for a third figure —
      // the back-wall spots put him directly behind Pepys, the table-end spot
      // leaves him half out of frame. Pepys + the King carry the shot.
      break;
    }
    case 'order': {
      // The King, close: his right hand rises as he gives the order ("ordered"
      // f404-415) — the 'upHand' pose sweeps the arm up beside his head and
      // draws a VISIBLE open palm, framed against the orange window glow.
      // FIX ROUND: the old 'up' pose ended beside his head as a stray dark
      // line; the King also sits 1.5 m west (70.0) so the hand lands on the glow.
      // The switch fires at handK > 0.3 so the hand is already up at the
      // mid-shot still (f409, handK 0.45).
      const idK = idl(f, 22);
      const raised = W.handK > 0.3;
      out.push(R(T, 'king', { seed: 22, L: 'hang', R: raised ? 'upHand' : 'lift', expr: 'stern',
        headTilt: q(idK.headTilt - 6, 1), bob: idK.bob, tilt: q(idK.tilt, 1), blink: blinkAt(f, 22) },
        [70.0, DECK - 0.5, -5.8], { tint }));
      break;
    }
    case 'pulldown': {
      // Three workmen haul at the house front with hooks (reach arms, strain).
      // They stand at z -3.5, on the camera's look axis through the shot.
      const pullers = [[-7, 'worker', 31], [-5.5, 'worker', 32], [-4, 'worker', 33]];
      pullers.forEach(([x, who, seed], i) => {
        const id = idl(f, seed);
        // they lean into the pull in turn, straining with pullK
        const lean = 6 + 6 * W.pullK + (i === 1 ? 2 * Math.sin(f * 0.25) : 0);
        out.push(R(T, who, { seed, L: 'reach', R: 'reach', expr: 'strain',
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(lean, 1), blink: blinkAt(f, seed) },
          [x, DECK, -3.5], { tint }));
      });
      break;
    }
    case 'garden': {
      // Pepys and Sir William Penn dig the pit; the Parmesan wheel is lowered in.
      // FIX ROUND: both men stand closer to the pit (z -0.2) so their reach
      // arms land on the wheel, and the 3D hands grip the wheel as it lowers
      // (worldState shows cheeseHands in this shot too). 'strain' is now a
      // gritted-teeth grimace, not a grin (roman.js FACE.strain).
      const id = idl(f, 41);
      out.push(R(T, 'pepys', { seed: 41, L: 'hang', R: 'reach', expr: 'strain',
        headTilt: q(id.headTilt - 8, 1), bob: id.bob, tilt: q(id.tilt + 8, 1), blink: blinkAt(f, 41) },
        [47.0, DECK, -0.2], { tint }));
      const idP = idl(f, 42);
      out.push(R(T, 'penn', { seed: 42, L: 'reach', R: 'hang', expr: 'strain',
        headTilt: q(idP.headTilt - 8, 1), bob: idP.bob, tilt: q(idP.tilt + 6, 1), blink: blinkAt(f, 42) },
        [49.0, DECK, -0.2], { tint }));
      break;
    }
    case 'navyoffice': {
      // A workman walks the cleared strip with a hook over his shoulder.
      // He walks at z -2, on the camera's look axis through the shot.
      const w = W.stripWalk;
      out.push(R(T, 'worker', { seed: 51, walk: true, step: q(w.phase, 3), lift: 55,
        L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'calm',
        headTilt: q(idl(f, 51).headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(idl(f, 51).tilt, 1), blink: blinkAt(f, 51) },
        [W.stripX, DECK, -2], { tint }));
      break;
    }
    default:
      break;
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  // Sparks over the bakery oven: two starburst cards drifting up off the plank.
  // FIX ROUND: bigger (s 0.7) and re-aimed onto the plank's new spot (66.9),
  // so they read as sparks landing on the plank instead of faint crosses on
  // the brick.
  if (S.id === 'bakery') {
    for (let i = 0; i < 2; i++) {
      const ph = ((f - 97) / 30 + i * 0.5) % 1;
      out.push({ key: `spark${i}${q(ph, 2)}`, draw: (p) => T.fxSparks(p, q(ph, 2)),
        x: 66.9 + i * 0.5, y: 2.6 + ph * 1.2, z: -5.9, s: 0.7, tint: '#ffffff', blob: false });
    }
  }
  return out;
};
