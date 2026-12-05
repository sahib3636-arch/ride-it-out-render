// Shot plan for "Hindenburg disaster — the biggest airship ever built burned
// in about half a minute" — timed to voice.wav (32.74 s, 982 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 80 words, ~147 wpm.
// DO NOT speed the voice up; the shots are built to the full 32.74 s.
// Timing: work/phrases.json (faster-whisper word timestamps; subtitle timing uses
// phrase boundaries only). Word frames below are the Whisper timings (exact).
// Phrases (frames): P1 0-164 | P2 182-304 | P3 325-442 | P4 464-612 |
// P5 634-686 | P6 709-841 | P7 841-906 | P8 925-973 | tail 974-981.
// Cuts are at phrase starts, word starts or pauses, never mid-word.
// NOTE: steep high angles (~50-55 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// DEVIATION (PLAN.md): the model's 30.0 s list gave shots 6, 9 and 10 2.0 s each,
// but the real VO compresses P3b to 45 f, P5 to 53 f and P6a to 57 f. Each is
// extended through the following pause so every shot is >= 60 f.
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
// The airship is a RIGID AIRSHIP: long silver hull, cruciform tail fin
// (swastika-free), four engine gondolas with prop discs, control car, mooring
// mast — NOT a blimp. No logos, no swastika anywhere.
// Stations (world coords, DECK=2): the Lakehurst field (0,2,-10) — ground
// x -80..80, z -60..60; the mooring mast (16,2,-10); the hangar (0,2,-48);
// the control-car interior set (x 60-72, z -8..4); the Manhattan street grid
// (x -70..-30, z -30..10); the lounge interior set (x -70..-58, z -8..4);
// the Presto table (0,2,28); Morrison at (6,2,-2).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 982, DECK = 2;
export const SHOTS = [
  { id: 'arrive', a: 0, b: 79, light: 'dusk', drift: 1 },
  { id: 'hull', a: 80, b: 164, light: 'dusk', drift: 1 },
  { id: 'pruss', a: 165, b: 236, light: 'interior', drift: 0.4 },
  { id: 'manhattan', a: 237, b: 304, light: 'day', drift: 1 },
  { id: 'mast', a: 305, b: 397, light: 'dusk', drift: 1 },
  { id: 'tailfire', a: 398, b: 463, light: 'duskFire', drift: 0.4 },
  { id: 'lounge', a: 464, b: 547, light: 'interior', drift: 0.4 },
  { id: 'drop', a: 548, b: 633, light: 'duskFire', drift: 1 },
  { id: 'burn', a: 634, b: 708, light: 'duskFire', drift: 1 },
  { id: 'presto', a: 709, b: 774, light: 'dusk', drift: 0.25 },
  { id: 'morrison', a: 775, b: 841, light: 'duskFire', drift: 0.5 },
  { id: 'skeleton', a: 842, b: 981, light: 'night', drift: 1 },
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
// "On" f0-5 | "6" f5-14 | "May," f14-23 | "1937," f27-53 | "the" f62-65 |
// "Hindenburg," f65-79 | "largest" f90-98 | "airship" f98-110 | "ever" f110-118 |
// "built," f118-127 | "arrived" f136-142 | "over" f142-149 | "New" f149-153 |
// "Jersey." f153-164 | "Captain" f182-190 | "Pruss," f190-200 | "delayed" f209-217 |
// "by" f217-224 | "storms," f224-236 | "flew" f248-250 | "over" f250-256 |
// "Manhattan," f256-264 | "crowds" f283-287 | "looking" f287-298 | "up." f298-304 |
// "At" f325-329 | "7" f329-336 | ".25" f336-352 | "pm," f352-365 | "above" f374-377 |
// "Lakehurst," f377-397 | "flames" f407-413 | "burst" f413-422 | "from" f422-431 |
// "the" f431-435 | "tail." f435-442 | "Acrobat" f464-475 | "Joseph" f475-485 |
// "Späh" f485-499 | "smashed" f499-514 | "a" f514-520 | "window" f520-527 |
// "with" f527-533 | "his" f533-536 | "camera," f536-547 | "dropped" f556-560 |
// "about" f560-568 | "20" f568-578 | "feet," f578-586 | "and" f595-596 |
// "tried" f596-602 | "to" f602-606 | "roll." f606-612 | "62" f634-651 |
// "of" f651-661 | "97" f661-671 | "lived." f671-686 | "Radio" f709-718 |
// "man" f718-723 | "Herbert" f723-734 | "Morrison's" f734-754 | "recording," f754-765 |
// "aired" f775-778 | "next" f778-786 | "day," f786-794 | "caught" f800-804 |
// "Oh," f804-813 | "the" f813-822 | "humanity!" f822-841 | "The" f841-843 |
// "fire" f843-870 | "took" f870-875 | "about" f875-884 | "thirty" f884-893 |
// "seconds." f893-906 | "The" f925-928 | "airship" f928-938 | "age" f938-946 |
// "ended" f946-959 | "that" f959-965 | "night." f965-973.
export const STING_F = 973; // the kicker lands on "night." — a quiet hold, no camera kick
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // Lakehurst at dusk: purple-orange sky, low warm sun, the field in warm shadow
  // FIX ROUND: hemi raised (the mast/drop foregrounds rendered near-black)
  // ROUND 2: hemi 1.5->1.9 — the mast/drop foregrounds STILL rendered near-black
  // (the ship's shadow + the toon shadow floor); ground lightened to match
  // ROUND 4: the shadowed foregrounds (s05, s08) stayed dark because the hemi
  // is NOT quantized by the toon gradient — only its level and colour matter.
  // Hemi 1.9->2.4 and a brighter sky colour lift the ship-shadowed grass to a
  // readable mid-green without washing out the sun-lit areas
  dusk: { az: 250, el: 18, sky: '#a8889a', ground: '#6a5248', hemi: 2.4, sun: '#ffc890', sunI: 2.4, fog: '#c89078', fogNear: 60, fogFar: 320,
    skyTop: '#3a2a5a', skyHor: '#e8a06a', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.26, shadowExt: 40 },
  // the same dusk, lit orange by the burning ship
  // FIX ROUND: hemi raised (the burn/drop/morrison foregrounds sat in a black hull shadow)
  // ROUND 2: hemi 1.5->1.9, same near-black foreground problem as dusk
  duskFire: { az: 250, el: 18, sky: '#c09878', ground: '#6a4638', hemi: 2.8, sun: '#ff9040', sunI: 3.0, fog: '#c87850', fogNear: 50, fogFar: 300,
    skyTop: '#2a1a3a', skyHor: '#e87838', sat: 1.1, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffb060', vig: 0.28, shadowExt: 40 },
  // warm interior light: the control car and the passenger lounge
  interior: { az: 140, el: 45, sky: '#3a2c20', ground: '#2a2018', hemi: 1.1, sun: '#ffe0b0', sunI: 1.8, fog: '#4a3828', fogNear: 8, fogFar: 60,
    skyTop: '#2a2018', skyHor: '#6a5238', sat: 1.05, waterDeep: '#2c4a3a', waterShal: '#4a6a4a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
  // Manhattan by day: bright blue sky, warm sun (the flyover was in daylight)
  day: { az: 140, el: 50, sky: '#7ab8e8', ground: '#6a6a5a', hemi: 1.2, sun: '#fff0c0', sunI: 2.6, fog: '#a8c8d8', fogNear: 45, fogFar: 280,
    skyTop: '#3f80d4', skyHor: '#c3e0e8', sat: 1.08, waterDeep: '#2c6c5a', waterShal: '#5aae8c', glint: '#effaff', vig: 0.22, shadowExt: 30 },
  // night over the burnt field: dark blue, LOW light — the round-A field
  // rendered bright green at hemi 0.6 / sunI 0.7, which did not read as night
  // FIX ROUND: lifted (hemi 0.4/sunI 0.45 left the skeleton shot a flat dark-green
  // void top and bottom) and the sky lightened so it reads as night, not a void
  // ROUND 2: hemi 0.7->0.9 — the skeleton field still read as a flat dark void
  night: { az: 200, el: 40, sky: '#1a2238', ground: '#23232e', hemi: 1.1, sun: '#c8d4f0', sunI: 0.8, fog: '#2c3550', fogNear: 25, fogFar: 200,
    skyTop: '#141c34', skyHor: '#3a4a6a', sat: 1.0, waterDeep: '#1a2a3a', waterShal: '#2a4a5a', glint: '#c8dcf0', vig: 0.3, shadowExt: 40 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- airship state ----------
// One airship group, repositioned per shot. shipY: hull-centre height.
// fireK: 0 intact, 1 fully burning (flames at the tail + along the hull).
// sagK: 0 rigid, 1 slumped to the ground. smokeK: thin smoke columns.
export const shipState = (f) => {
  const S = shotAt(f);
  switch (S.id) {
    case 'arrive': return { pos: [0, 16, -10], yaw: 0.65, fireK: 0, sagK: 0, smokeK: 0, visible: true };
    case 'hull': return { pos: [0, 16, -10], yaw: 0, fireK: 0, sagK: 0, smokeK: 0, visible: true };
    case 'mast': return { pos: [-2, 11, -10], yaw: 0, fireK: 0, sagK: 0, smokeK: 0, visible: true };
    case 'tailfire': return { pos: [0, 14, -10], yaw: 0, fireK: smooth(ramp(f, 398, 420)), sagK: 0, smokeK: 0.3 * smooth(ramp(f, 398, 430)), visible: true };
    case 'drop': return { pos: [0, 8, -10], yaw: 0, fireK: 1, sagK: 0.15, smokeK: 0.6, visible: true };
    case 'burn': return { pos: [0, 6.5, -10], yaw: 0, fireK: 1, sagK: smooth(ramp(f, 634, 680)), smokeK: 1, visible: true };
    case 'morrison': return { pos: [-4, 7, -14], yaw: 0.15, fireK: 0.9, sagK: 0.8, smokeK: 0.7, visible: true };
    default: return { pos: [0, 16, -10], yaw: 0, fireK: 0, sagK: 0, smokeK: 0, visible: false };
  }
};
export const airshipPos = (f) => shipState(f).pos;
export const propSpin = (f) => f * 0.9;

// ---------- Späh's drop (shot 8) ----------
// Hangs from the window ledge f548-575, lets go f576, falls with gravity ease
// f576-610, lands and tucks into a roll f610-633 (card roll animates to lying).
export const spahY = (f) => {
  if (f < 576) return 7.2;
  if (f > 610) return 2.0;
  return lerp(7.2, 2.0, easeIn((f - 576) / 34));
};
export const spahRoll = (f) => {
  if (f < 600) return 0;
  // ROUND G (s08): the old roll (610-633, -1.0) was only -0.42 rad at the
  // f620 still, so Späh read as a man leaning, feet planted — not a tumble.
  // The roll now starts at f600, as he tucks for the landing (the word
  // "roll" is f606-612), runs f600-630 and ends at -1.35 rad (77 deg, flat
  // on the grass for the last 3 frames only): the f617 still catches him
  // 46 deg diagonal, mid-tumble, head low, arms tucked.
  return lerp(0, -1.35, smooth(ramp(f, 600, 630)));
};
// the ground-crew runner crosses x -8 -> -3.5 over f560-633 (walk phase from walk())
// ROUND G (s08): the old end (x 2) ran him out of the right edge of the
// reframed shot; the first fix (x 0.5) put him on top of Späh at the still,
// hiding the tumble behind him. He now stops beside Späh's landing point
// (x -3.5, 1.5 m left of Späh's feet), in frame for the whole shot, clear
// of Späh at every frame.
export const runnerX = (f) => lerp(-8, -3.5, ramp(f, 560, 633));
export const runnerWalk = (f) => walk(f, 552.5, 1.6, 0.8); // ROUND 2 (s08): the old start put the walk phase at exactly 0 at f620 (both feet down, standing) — shifted 7.5 frames so f620 catches him mid-stride (phase 0.25, one foot fully up)

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  // wide: the huge silver Hindenburg floats over the flat Lakehurst field at
  // dusk; tiny ground crew below; the hangar and the mooring mast behind it.
  // The ship is yawed ~37 deg (a three-quarter view) so its 46 m length fits
  // the frame at fov 58; side-on it would be cut at both ends.
  arrive: [
    { f: 0, pos: [0, 12, 58], look: [0, 13, -10], fov: 58 },
    { f: 79, pos: [0, 11.9, 57.8], look: [0, 13, -10], fov: 57 },
  ],
  // medium, side tracking: the camera slides along the hull from the tail
  // toward the nose, past the fin and the engine gondolas, to show its length.
  // Round B: the camera was 16 m off the hull (a wall of fabric filled the
  // frame); at 26 m the hull's curve, the gondolas and the sky all read.
  // FIX ROUND (s02): tightened to 23.5 m / fov 47 so the hull fills more of the
  // frame; the lower field is now dressed (crates, bushes, windsock, crew)
  hull: [
    { f: 80, pos: [-26, 13.5, 13.5], look: [-18, 14, -10], fov: 47 },
    { f: 164, pos: [-4, 13.5, 13.5], look: [4, 14, -10], fov: 46 },
  ],
  // medium, control-car interior: Pruss in a peaked cap at the window, dark
  // storm clouds painted behind the glass; wheel and levers beside him.
  // Round B: the camera was 7.5 m back (half the frame was empty floor and
  // ceiling); at 5.5 m Pruss fills the frame with the wheel and levers at the
  // edges.
  // FIX ROUND (s03): tightened to fov 47 and Pruss moved 1 m toward the
  // camera — the figure is larger and less wall/floor is empty
  pruss: [
    { f: 165, pos: [66, 3.4, -1.0], look: [66, 3.25, -6], fov: 47 },
    { f: 236, pos: [66, 3.35, -1.1], look: [66, 3.25, -6], fov: 46 },
  ],
  // steep high angle (~35 deg down): a Manhattan street grid; ~20 stickmen in
  // the road, faces tipped up, the airship's long shadow across the pavement.
  // Round B: at 50 deg down the south-row roofs filled the bottom half and the
  // crowd were dots; lower and further south, the street faces read.
  // FIX ROUND (s04): the camera is lower and closer (18 m up, z 8) so the
  // crowd's upturned faces read, and the south-row buildings moved to z 26 so
  // their roofs no longer fill the foreground — the street fills the frame
  // ROUND 2: that camera still looked down 39 deg — the crowd were heads seen
  // from above, no faces, and the shadow read as a plain band. Now near eye
  // level (6.5 m, looking slightly down at the crowd 11-14 m away) so the
  // tipped-back faces and pointing arms read, with the airship's belly at the
  // top edge and its shadow crossing the foreground street
  manhattan: [
    { f: 237, pos: [-50, 6.5, 9], look: [-50, 5.5, -8], fov: 58 },
    { f: 304, pos: [-50, 6.4, 8.9], look: [-50, 5.5, -8], fov: 57 },
  ],
  // wide, low angle: the ship hangs low near the mooring mast; a clock-face
  // shape sits in the sky above it with "7:25 pm" below the clock.
  // Round B: the camera was 32 m off the ship (the hull filled the frame, the
  // nose and the mast were cut, and the clock sat exactly on the hull's top
  // edge so it was half-hidden). Pulled back to 48 m: the nose + mast + clock
  // all fit, the tail is out of frame (shot 2 already showed the length).
  mast: [
    { f: 305, pos: [-16, 6, 28], look: [10, 11, -12], fov: 56 },
    { f: 397, pos: [-16, 5.95, 27.9], look: [10, 11, -12], fov: 55 },
  ],
  // close-up: the tail, just forward of the fin; flat orange flame shapes burst
  // out against the grey fabric. The fin stays in frame at the left edge.
  // FIX ROUND (s06): tightened to fov 40 so the money shot fills the frame and
  // less flat field shows at the bottom
  tailfire: [
    { f: 398, pos: [-27, 15.5, 2.5], look: [-16, 14, -8], fov: 40 },
    { f: 463, pos: [-27, 15.45, 2.4], look: [-16, 14, -8], fov: 39 },
  ],
  // medium, interior: in a passenger lounge, Späh swings a small movie camera
  // into the window glass; shards drawn as simple triangles.
  // Round B: the look was aimed past Späh (the passenger was out of frame and
  // the furniture sat outside the frame); re-aimed at Späh with the window.
  // FIX ROUND (s07): Späh moved to the window itself (he stood 3.9 m from it,
  // so the camera could never read as in his hands); the camera re-aimed on
  // him at the glass and tightened to fov 48
  lounge: [
    { f: 464, pos: [-64.5, 3.7, -0.5], look: [-60.8, 3.3, -6.8], fov: 48 },
    { f: 547, pos: [-64.5, 3.65, -0.6], look: [-60.8, 3.3, -6.8], fov: 47 },
  ],
  // tracking, side-on, moving down: Späh hangs from the window ledge, lets go,
  // drops, tucks into a tumble on the grass; a ground-crew stickman runs in.
  // Camera computed from spahY (see camAt override below).
  // ROUND G (s08): reframed tighter — camera z 8->7.5, fov 50->46, and the
  // camera now rides 4.0 m above Späh (was 2.5) looking nearly level at
  // sy+3.8 (was sy-0.5): the window band sits ~13% down the frame, Späh's
  // feet ~82%, and the bottom edge cuts the ground at z ~-1.3, so the empty
  // foreground is ~18% of the frame (was ~55%). fov 46 (not 43): at 43 the
  // prop disc's left edge fell out of frame while the runner's right edge
  // needed the width — 46 fits both with the camera shifted 0.2 m left.
  drop: [
    { f: 548, pos: [-2.2, 11.2, 7.5], look: [-2.2, 11.0, -6.5], fov: 46 },
    { f: 633, pos: [-2.2, 6.0, 7.5], look: [-2.2, 5.8, -6.5], fov: 46 },
  ],
  // wide: the burning frame slumps to the ground; a few stickmen leap from
  // windows and ground crew pull others clear (fewer than 30 figures).
  // FIX ROUND (s09): tightened to fov 56 and pulled in so the wreck fills more
  // of the frame and less flat field shows at the bottom
  burn: [
    { f: 634, pos: [12, 9, 30], look: [0, 5, -10], fov: 56 },
    { f: 708, pos: [12, 8.9, 29.8], look: [0, 5, -10], fov: 55 },
  ],
  // close-up, level with the table: a Presto disc recorder with a spinning disc
  // and a stylus; engineer Nehlsen stands behind the table, his hand on it.
  // Round D: the set moved north of the fence (z 22) and the camera raised to
  // y 4.2 — the disc sits only 0.075 above the base top, so a lower camera
  // cannot see it over the base's front edge.
  // ROUND 2 (s10): Nehlsen stood at the frame's left edge, half cut — the look
  // shifts 0.5 m left so he is fully in frame beside the table
  presto: [
    { f: 709, pos: [0, 4.2, 28.5], look: [-0.5, 2.9, 22], fov: 48 },
    { f: 774, pos: [0, 4.18, 28.4], look: [-0.5, 2.9, 22], fov: 47 },
  ],
  // medium: Morrison at the field's edge, one hand on the microphone, mouth
  // wide open, the fire glowing orange behind him.
  morrison: [
    { f: 775, pos: [6, 3.9, 6.5], look: [6, 3.4, -4], fov: 50 },
    { f: 841, pos: [6, 3.85, 6.4], look: [6, 3.4, -4], fov: 49 },
  ],
  // steep high angle (~52 deg down), slow pull-out: the burnt skeleton lies on
  // the empty dark field, a few tiny figures, thin smoke.
  // Round B: at 40 m up the rings were a thin scribble and the hangar showed as
  // a black slab at the top edge; lower and closer (the skeleton is 22 m long
  // now), and the hangar moved west out of this camera's frame.
  // ROUND 2 (s12): at 30 m up the three figures were ~60 px specks and the
  // wreck read as a black blob — closer and lower (22 m up, 16 m out, 42 deg
  // down) so the figures read at ~200 px and the far field/horizon shows
  skeleton: [
    { f: 842, pos: [0, 22, 16], look: [0, 2, -6], fov: 58 },
    { f: 981, pos: [0, 24, 17.5], look: [0, 2, -6], fov: 56 },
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
  // the drop camera tracks Späh exactly (computed from spahY)
  // ROUND G (s08): tighter reframe — see CAMS.drop. The camera rides 4.0 m
  // above Späh and looks nearly level (sy+3.8), so the window band, Späh and
  // the runner fill the frame and the near foreground is cut to ~18%.
  // fov 46 + camera x -2.2 keeps the prop disc's left edge AND the runner
  // inside the frame at the still (at fov 43 one of them was always cut).
  if (S.id === 'drop') {
    const sy = spahY(f);
    c.pos = [-2.2 + 0.18 * u, sy + 4.0 - 0.12 * u + 0.05 * Math.sin((f - 548) * 0.09), 7.5 - 0.1 * u];
    c.look = [-2.2 + 0.05 * u, sy + 3.8 - 0.2 * u, -6.5];
    c.fov = 46;
  }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'arrive': return { focus: dist(C.pos, [0, 14, -10]), cinf: 0 };
    case 'hull': return { focus: dist(C.pos, [C.look[0], 15, -10]), cinf: 0 };
    case 'manhattan': return { focus: dist(C.pos, [-50, 2, -10]), cinf: 0 };
    case 'mast': return { focus: dist(C.pos, [2, 11, -10]), cinf: 0 };
    case 'tailfire': return { focus: dist(C.pos, [-16, 14, -8]), cinf: 10 };
    case 'lounge': return { focus: dist(C.pos, [-63, 3, -4]), cinf: 6 };
    case 'drop': return { focus: dist(C.pos, [-2, spahY(f), -6.5]), cinf: 6 };
    case 'burn': return { focus: dist(C.pos, [0, 5, -10]), cinf: 0 };
    case 'presto': return { focus: dist(C.pos, [-0.5, 2.9, 22]), cinf: 12 }; // ROUND 2: focus follows the shifted look (Nehlsen fully in frame)
    case 'morrison': return { focus: dist(C.pos, [6, 3.4, -2]), cinf: 8 };
    case 'skeleton': return { focus: dist(C.pos, [0, 2, -10]), cinf: 0 };
    case 'pruss': return { focus: dist(C.pos, [66, 3.3, -6]), cinf: 8 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  const sh = shipState(f);
  // the clouds drift; the field grass sways (a slow breeze); the fire flickers
  const shimmerK = Math.sin(f * 0.11);
  const swayK = Math.sin(f * 0.05);
  const flickerK = 0.75 + 0.25 * Math.sin(f * 0.9) * Math.sin(f * 0.37 + 1.3);
  // the Manhattan airship shadow slides slowly across the pavement
  // ROUND 2: the 16 m slide carried the shadow out of the frame's narrow
  // centre — an 8 m slide keeps it crossing the foreground street
  const shadowX = S.id === 'manhattan' ? lerp(-54, -46, ramp(f, 237, 304)) : -50;
  // the lounge window shards: they burst out at the smash (f505) and fall
  // ROUND 4: the ramp started at f505, so at the s07 still (f505) shardK was
  // exactly 0 and the cracks never rendered in the still. Now 500→530, so the
  // cracks are visible at the still (a 5-frame / 0.17 s earlier start, invisible
  // in the video — the camera is still swinging in at that point)
  const shardK = S.id === 'lounge' ? smooth(ramp(f, 500, 530)) : 0;
  // Späh's camera swing: winds up, then swings into the glass at f505
  const swingK = S.id === 'lounge' ? smooth(ramp(f, 480, 505)) : 0;
  // the Presto disc spins (one revolution per ~2 s)
  const discSpin = f * 0.55;
  // the mooring mast's windsock flutters
  const sockK = Math.sin(f * 0.4);
  // the landing dust puff at Späh's landing point (drop shot, from f606)
  // ROUND G (s08): the ramp started at f610, so at the f617 still the puff
  // was only dustK 0.3 and barely read. It now starts 4 frames before
  // touchdown (f606, as he tucks in) and is dustK 0.70 at f617 — visible
  // in the still, and the 0.13 s early start is invisible in motion.
  const dustK = S.id === 'drop' ? smooth(ramp(f, 606, 624)) : 0;
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, fireK: sh.fireK, sagK: sh.sagK, smokeK: sh.smokeK,
    shipX: sh.pos[0], shipY: sh.pos[1], shipZ: sh.pos[2], shipYaw: sh.yaw, shipVisible: sh.visible,
    propSpin: propSpin(f), spahY: spahY(f), spahRoll: spahRoll(f),
    runnerX: runnerX(f), runnerWalk: runnerWalk(f), shadowX, shardK, swingK,
    discSpin, sockK, flickerK, shimmerK, swayK, dustK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'night' ? '#b8c4d8' : S.light === 'interior' ? '#ffe0b0' : S.light === 'duskFire' ? '#ffd8b0' : '#ffffff';
  switch (S.id) {
    case 'arrive': {
      // Tiny ground-crew stickmen stand below the ship, faces tipped up.
      const crew = [[-8, 'crew1'], [-4, 'crew2'], [0, 'crew3'], [4, 'crew1'], [8, 'crew2']];
      crew.forEach(([x, who], i) => {
        const id = idl(f, 11 + i);
        out.push(R(T, who, { seed: 11 + i, L: 'hang', R: 'hang', expr: 'calm',
          headTilt: q(id.headTilt - 10, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11 + i) },
          [x, DECK, -2 + (i % 2) * 2], { tint }));
      });
      break;
    }
    case 'hull': {
      // FIX ROUND (s02): ground crew walk the mid-field below the hull so the
      // tracking pass has ground interest, not flat empty grass. They walk the
      // DISTANT band (z -20..-18) — the camera looks nearly level, so the near
      // field (z 2..8) falls below the frame's bottom edge, and at z -14 the
      // crew sat on the bottom edge itself (only one showed, half cut)
      // ROUND 4: only crew2 showed — at z -18..-20 the portrait frame spans
      // x -12..+3, so the crew at x -24..-8 fell off the left edge. Now
      // x -16..-2, all three inside the span
      // ROUND 5: two showed, crew0 still off the left edge (x -14.3 vs the
      // frame's -12.3 edge at that depth). Shifted 3 m right: x -13..+1
      for (let i = 0; i < 3; i++) {
        const w = walk(f, 80 + i * 12, 1.2, 0.8);
        const id = idl(f, 15 + i);
        out.push(R(T, ['crew1', 'crew2', 'crew3'][i], { seed: 15 + i, walk: true, step: q(w.phase, 3), lift: 55,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'calm',
          headTilt: q(id.headTilt - 10, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 15 + i) },
          [-13 + i * 7 + w.dist, DECK, -20 + (i % 2) * 2], { tint }));
      }
      break;
    }
    case 'pruss': {
      // Captain Pruss in a peaked cap at the window, storm clouds behind the
      // glass. FIX ROUND (s03): his L arm is 'hang' now — the old 'belly' pose
      // drew a dark loop at his waist — and he stands 1 m closer to the camera
      const id = idl(f, 21);
      out.push(R(T, 'pruss', { seed: 21, L: 'hang', R: 'hang', expr: 'stern',
        headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 21) },
        [66, DECK, -5], { tint }));
      break;
    }
    case 'manhattan': {
      // About 20 Manhattan onlookers stand in the road, faces tipped up; a few
      // point at the sky. Varied outfits so the crowd reads apart.
      // FIX ROUND (s04): heads tipped further back (-14) and every 4th figure
      // points, so the upturned faces read at the new lower camera
      const kinds = ['crowdM', 'crowdF', 'crowdM2', 'crowdF2'];
      for (let i = 0; i < 20; i++) {
        const x = -58 + (i % 10) * 1.8 + (i % 3) * 0.5;
        const z = -12 + Math.floor(i / 10) * 3.5 + (i % 2) * 0.8;
        const who = kinds[i % 4];
        const id = idl(f, 31 + i);
        out.push(R(T, who, { seed: 31 + i, L: 'hang', R: i % 4 === 0 ? 'point' : 'hang', expr: 'shock',
          headTilt: q(id.headTilt - 14, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31 + i) },
          [x, DECK, z], { tint }));
      }
      break;
    }
    case 'mast': {
      // Four ground crew by the mast base, faces tipped up at the low ship.
      const crew = [[13, 'crew1'], [15, 'crew2'], [18, 'crew3'], [20, 'crew1']];
      crew.forEach(([x, who], i) => {
        const id = idl(f, 51 + i);
        out.push(R(T, who, { seed: 51 + i, L: 'hang', R: 'hang', expr: 'calm',
          headTilt: q(id.headTilt - 10, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 51 + i) },
          [x, DECK, -6], { tint }));
      });
      // FIX ROUND (s05): two more crew walk the foreground field
      for (let i = 0; i < 2; i++) {
        const w = walk(f, 305 + i * 20, 1.1, 0.8);
        const id = idl(f, 56 + i);
        out.push(R(T, ['crew2', 'crew3'][i], { seed: 56 + i, walk: true, step: q(w.phase, 3), lift: 55,
          L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'calm',
          headTilt: q(id.headTilt - 10, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 56 + i) },
          [-8 + i * 6 + w.dist, DECK, 16 - i * 2], { tint }));
      }
      break;
    }
    case 'tailfire': {
      // Nobody on screen: the burning tail tells it.
      break;
    }
    case 'lounge': {
      // Späh swings his movie camera into the window glass (the camera itself
      // is a 3D mesh at his raised hands, worldState positions it). BOTH arms
      // lift so both hands are on the camera; a seated passenger watches, shocked.
      // FIX ROUND (s07): Späh stood 3.9 m from the window, so the camera could
      // never read as in his hands — he stands at the glass now, both hands up
      const id = idl(f, 61);
      out.push(R(T, 'spah', { seed: 61, L: 'lift', R: 'lift', expr: 'strain',
        headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt + 4, 1), blink: blinkAt(f, 61) },
        [-60.3, DECK, -6.6], { tint }));
      const idP = idl(f, 62);
      out.push(R(T, 'passengerF', { seed: 62, L: 'hang', R: 'hang', expr: 'shock',
        headTilt: q(idP.headTilt - 4, 1), bob: idP.bob, tilt: q(idP.tilt, 1), blink: blinkAt(f, 62) },
        [-62.3, 1.3, -6.2], { tint }));
      break;
    }
    case 'drop': {
      // Späh hangs from the window ledge, lets go, drops, tucks into a roll on
      // the grass. Arms 'up' while he hangs, tucked ('belly') once he lands;
      // the roll is the card rotation.
      // ROUND G (s08): the tuck starts at f600 with the roll (he tucks in
      // mid-air for the landing), not at f610 — the old f610 switch left him
      // upright with arms up through the whole fall. The blob shadow stays
      // tied to the landing (f610), not the tuck.
      const id = idl(f, 71);
      const tucked = f >= 600;
      const landed = f >= 610;
      out.push(R(T, 'spah', { seed: 71, L: tucked ? 'belly' : 'up', R: tucked ? 'belly' : 'up', expr: 'shock',
        headTilt: q(id.headTilt - 4, 1), bob: 0, tilt: 0, blink: blinkAt(f, 71) },
        [-2, W.spahY, -6.5], { tint, roll: W.spahRoll, blob: landed }));
      // a ground-crew stickman runs toward him, mid-stride
      // ROUND 2 (s08): lift 55 raised the foot 0.12 m (~6 px at this scale) — a
      // run needs lift 110 (0.25 m) plus a forward lean to read as a stride
      // ROUND G (s08): lift 110 still read as flat-footed in the f620 still —
      // the front-facing card's lifted foot is a thin vertical line, so the
      // lift must be gross to read. Now lift 170 (0.38 m), lean 13 deg, and
      // a harder arm pump (sw 0.9), at the tighter framing where the runner
      // is ~25% of the frame tall.
      const w = W.runnerWalk;
      out.push(R(T, 'crew1', { seed: 72, walk: true, step: q(w.phase, 3), lift: 170, L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.9, 2), expr: 'shock',
        headTilt: q(id.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(13, 1), blink: blinkAt(f, 72) },
        [W.runnerX, DECK, -4], { tint }));
      // two crew stand watching at the field edge
      [[-8, 'crew2', 73], [4, 'crew3', 74]].forEach(([x, who, seed]) => {
        const i2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr: 'shock',
          headTilt: q(i2.headTilt - 6, 1), bob: i2.bob, tilt: q(i2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, -2], { tint }));
      });
      break;
    }
    case 'burn': {
      // The burning frame slumps; a few stickmen leap from the windows (mid-air,
      // arms up) and ground crew pull others clear. 16 figures total (< 30).
      // Leapers: at the hull surface just outside the broken windows, tilted,
      // dropping through the shot — nobody stands calmly on top of the hull.
      // FIX ROUND (s09): the old leapers at z -5.5, y 4-5.8 projected onto the
      // hull's top and read as standing on it like a stage
      const leapers = [[-10, 4.6, 'crowdM'], [-6, 3.6, 'passengerF'], [-2, 4.8, 'crowdF'], [2, 3.4, 'crowdM2'], [6, 4.2, 'crowdF2'], [10, 3.8, 'crowdM']];
      leapers.forEach(([x, y, who], i) => {
        const id = idl(f, 81 + i);
        const fallY = y - 1.2 * smooth(ramp(f, 640 + i * 6, 690 + i * 6));
        out.push(R(T, who, { seed: 81 + i, L: 'up', R: 'up', expr: 'shock',
          headTilt: q(id.headTilt - 4, 1), bob: 0, tilt: q(id.tilt + (i % 2 ? 12 : -12), 1), blink: blinkAt(f, 81 + i) },
          [x, fallY, -6.5], { tint, blob: false }));
      });
      // Ground crew pulling passengers clear, in pairs along the field.
      const pairs = [[-8, 'crew1', 'crowdF'], [-3, 'crew2', 'passengerF'], [3, 'crew3', 'crowdM'], [8, 'crew1', 'crowdF2']];
      pairs.forEach(([x, cwho, pwho], i) => {
        const idC = idl(f, 91 + i * 2), idP = idl(f, 92 + i * 2);
        out.push(R(T, cwho, { seed: 91 + i * 2, L: 'reach', R: 'hang', expr: 'strain',
          headTilt: q(idC.headTilt - 4, 1), bob: idC.bob, tilt: q(idC.tilt + 3, 1), blink: blinkAt(f, 91 + i * 2) },
          [x - 0.7, DECK, -1], { tint }));
        out.push(R(T, pwho, { seed: 92 + i * 2, L: 'hang', R: 'hang', expr: 'shock',
          headTilt: q(idP.headTilt - 4, 1), bob: idP.bob, tilt: q(idP.tilt, 1), blink: blinkAt(f, 92 + i * 2) },
          [x + 0.7, DECK, -1], { tint }));
      });
      // two more figures run in from the field edge
      [[-14, 'crew2', 99], [14, 'crew3', 100]].forEach(([x, who, seed]) => {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: 'swing', R: 'swing', sw: q(Math.sin(f * 0.3 + seed) * 0.5, 2), expr: 'shock',
          headTilt: q(id.headTilt - 4, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, 0], { tint }));
      });
      break;
    }
    case 'presto': {
      // Engineer Nehlsen at the table, his hand resting on the Presto recorder
      // (the recorder itself is a 3D mesh; his 'reach' arm lands on it).
      // FIX ROUND (s10): he stood BEHIND the table with his torso hidden and
      // his legs showing below it, floating — he stands at the table's side
      // now, full figure on the ground, hand reaching to the recorder
      const id = idl(f, 111);
      out.push(R(T, 'nehlsen', { seed: 111, L: 'hang', R: 'reach', expr: 'calm',
        headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt + 3, 1), blink: blinkAt(f, 111) },
        [-1.6, DECK, 21.2], { tint }));
      break;
    }
    case 'morrison': {
      // Morrison at the field's edge, one hand on the microphone (a 3D mic on a
      // stand beside him — the stand moved to his side so his reach hand lands
      // on it), mouth wide open, the fire glowing behind him.
      // FIX ROUND (s11): his old 'belly' arm drew a loop at his waist and his
      // hand was nowhere near the mic; plus a second figure at the field's edge
      const id = idl(f, 121);
      out.push(R(T, 'morrison', { seed: 121, L: 'reach', lift: 0.15, R: 'hang', expr: 'shock',
        headTilt: q(id.headTilt - 6, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 121) },
        [6, DECK, -2], { tint }));
      const id2 = idl(f, 122);
      // ROUND 3 (s11): the second figure stood at (10.5, 0) — outside the
      // morrison camera's narrow frame. Now at the field's right edge, in frame
      out.push(R(T, 'crew2', { seed: 122, L: 'hang', R: 'hang', expr: 'shock',
        headTilt: q(id2.headTilt - 8, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 122) },
        [7.5, DECK, -2], { tint }));
      break;
    }
    case 'skeleton': {
      // A few tiny figures stand around the burnt skeleton on the empty field.
      // FIX ROUND (s12): the old figures at x ±12 were outside the steep
      // camera's frame — only one was ever visible. Three figures now stand in
      // front of the wreck, in frame; one points at it
      [[-5, 'crew1', 131, 'hang'], [1, 'crew2', 132, 'point'], [7, 'crew3', 133, 'hang']].forEach(([x, who, seed, arm]) => {
        const id = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: arm, expr: 'sad',
          headTilt: q(id.headTilt - 8, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, -2], { tint }));
      });
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  // Flames, smoke, shards and the airship shadow are 3D billboards in worldState.
  return [];
};
