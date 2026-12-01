// Shot plan for "Percy Spencer and the microwave" — timed to voice.wav (31.16 s, 935 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, ~152 wpm.
// DO NOT speed the voice up; the shots are built to the full 31.16 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO).
// Phrases (frames): S1 0-19 | S2 36-186 | S3 198-222 | S4 235-267 | S5 279-302 | S6 316-379 |
// S7 409-460 | S8 471-562 | S9 591-652 | S10 670-704 | S11 715-754 | S12 764-800 | S13 800-922 | tail 923-934.
// Cuts are at pauses or exact word boundaries, never mid-word. Shots 3/4 split "so he | tested
// it" and shots 10/11 split "All Spencer ever got | for inventing..." at word boundaries so
// every shot stays >=60 frames (S3 is only 24 frames of speech; S12 only 36).
// NOTE: steep high angles (~30-35 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 935, DECK = 2;
export const SHOTS = [
  { id: 'lab', a: 0, b: 115, light: 'lab' },
  { id: 'pocket', a: 116, b: 186, light: 'lab' },
  { id: 'react', a: 187, b: 248, light: 'lab' },
  { id: 'popcorn', a: 249, b: 315, light: 'lab' },
  { id: 'egg', a: 316, b: 408, light: 'lab' },
  { id: 'box', a: 409, b: 470, light: 'lab' },
  { id: 'patent', a: 471, b: 590, light: 'lab' },
  { id: 'showroom', a: 591, b: 669, light: 'show' },
  { id: 'truck', a: 670, b: 763, light: 'show' },
  { id: 'counter', a: 764, b: 855, light: 'office' },
  { id: 'desk', a: 856, b: 934, light: 'office' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "melted" f58-72 — the goo drips | "magnetron." ends f186 | "heat," f216-222 — the raised
// eyebrow | "tested" f248-257 — the hand scatters kernels | "Popcorn" f279-291, "popped,"
// f291-302 — kernels pop | "exploded" f328-346 — the yolk bursts | "face." f373-379 |
// "trapped" f409-416 — the box comes down | "filed" f487-495 — the stamp dips |
// "8" f518-525, "October" f525-537, "1945." f537-562 | "Radarange" f599-619 |
// "six" f678-688, "tall," f695-704 — the tilt up the cabinet | "750" f715-724, "pounds,"
// f724-754 — the straining push | "$5 ,000." f771-800 — the banknotes slide |
// "$2" f897-906 — the bill goes up, the plaque appears, the sting lands | "bonus." f906-922.
export const STAMP_F = 490, STING_F = 897;
export const JAM_F = STAMP_F; // main.js imports JAM_F (the stamp-dip kick here)

// ---------- lights ----------
export const LIGHTS = {
  // the Raytheon radar lab: warm indoor daylight through the windows (el 62 so the
  // ceiling-beam shadow falls behind the bench, not as a band across the north wall)
  lab: { az: 120, el: 62, sky: '#e8dcc0', ground: '#8a7a5a', hemi: 1.25, sun: '#fff0c8', sunI: 2.0, fog: '#c9b48a', fogNear: 20, fogFar: 300,
    skyTop: '#d8e8f2', skyHor: '#f2e8d0', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.24, shadowExt: 12 },
  // the bare showroom: bright, cool, hard light on the white cabinet
  show: { az: 130, el: 60, sky: '#d8e4ee', ground: '#9a948a', hemi: 1.2, sun: '#fff4e0', sunI: 2.2, fog: '#c8c4bc', fogNear: 20, fogFar: 300,
    skyTop: '#a8c8e8', skyHor: '#e8eef2', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.22, shadowExt: 12 },
  // the office at the end: warm late light, the desk lamp glow
  office: { az: 250, el: 30, sky: '#e8c890', ground: '#8a6a48', hemi: 1.15, sun: '#ffb46c', sunI: 2.2, fog: '#d8b078', fogNear: 20, fogFar: 300,
    skyTop: '#7a8ab8', skyHor: '#f2c890', sunDisc: '#ffd8a0', sunSize: 0.008, sat: 1.07, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.26, shadowExt: 12 },
};
const _hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const _mixHex = (a, b, t) => '#' + _hex(a).map((v, i) => Math.round(lerp(v, _hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
// World: the Raytheon lab (0,2,0); the showroom (60,2,0); the office (0,2,60).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. The lab ceiling is gated off in the steep
// popcorn shot only (main.js), so the bench reads from above; same for the office ceiling
// in the steep counter shot.
const CAMS = {
  // wide on the lab: Spencer beside the humming magnetron on the bench, the radar set
  // behind him, the "1945" wall sign above. Camera ~11 m off, fov 54, the look shifted
  // west so the radar set, the magnetron and the kettle all fit; slow push-in toward
  // his pocket (the next shot is the pocket close-up).
  lab: [
    { f: 0, pos: [0.5, 4.5, 9.5], look: [-0.5, 3.4, -2.5], fov: 54 },
    { f: 115, pos: [0.3, 4.3, 8.5], look: [-0.3, 3.3, -2.2], fov: 53 },
  ],
  // close-up on the pocket: brown goo drips, the wrapper sags, the magnetron glows behind.
  // Camera ~3.2 m off, fov 44 — tight enough that the pocket fills the frame (round A:
  // the 4.4 m framing showed his whole body and read as a medium shot, not a close-up).
  pocket: [
    { f: 116, pos: [1.0, 3.4, 1.0], look: [0.35, 2.85, -2.2], fov: 44 },
    { f: 186, pos: [0.95, 3.35, 0.8], look: [0.35, 2.8, -2.2], fov: 43 },
  ],
  // medium on Spencer: he looks down at his pocket, then up, calm, one eyebrow raised;
  // at "so he" he turns toward the bench.
  react: [
    { f: 187, pos: [0.5, 3.8, 1.5], look: [0.5, 3.6, -2], fov: 48 },
    { f: 248, pos: [0.5, 3.8, 1.4], look: [0.5, 3.6, -2], fov: 48 },
  ],
  // steep high angle (~29 deg down) over the bench: kernels scattered around the magnetron,
  // a few popping into white puffs. Camera ~7.4 m off, fov 52, pulled back and lowered
  // from round A's 57-deg top-down (which foreshortened the bench into a thin strip and
  // left the frame mostly empty floor and wall). The look is centred between the magnetron
  // and Spencer so he stays in frame (round B: at look x=-0.8 he was half-cut at the edge).
  popcorn: [
    { f: 249, pos: [0, 6.5, 3.0], look: [-0.3, 2.9, -3.5], fov: 52 },
    { f: 315, pos: [0, 6.3, 2.8], look: [-0.3, 2.9, -3.5], fov: 51 },
  ],
  // medium, side-on: the kettle with the magnetron mounted above it, the colleague leaning
  // in to peer inside, the yolk splat bursting at his face. Camera ~5 m off, fov 48.
  egg: [
    { f: 316, pos: [5.5, 3.8, -0.5], look: [2, 3.2, -3.5], fov: 48 },
    { f: 408, pos: [5.4, 3.8, -0.6], look: [2, 3.2, -3.5], fov: 48 },
  ],
  // tracking left to right: Spencer carries the metal box along the bench and sets it over
  // the magnetron. The camera glides with him, fov 50 — high (y=5) and back (z=3.5) so
  // his head clears the carried box (round B: at y=4/z=2.5 the box hid his head).
  box: [
    { f: 409, pos: [-3.8, 5, 3.5], look: [-2.2, 3.0, -3], fov: 50 },
    { f: 470, pos: [0.2, 5, 3.5], look: [-0.8, 3.0, -3], fov: 50 },
  ],
  // close-up, static: the patent form on the desk, the rubber stamp coming down on "filed",
  // the pen in Spencer's hand. Camera ~3.5 m off, fov 48 — the look is centred between
  // the form and Spencer so he stays in frame (round B: at look x=4.1 he was out of frame).
  patent: [
    { f: 471, pos: [4.3, 3.9, 0.8], look: [4.3, 2.95, -3], fov: 48 },
    { f: 590, pos: [4.2, 3.85, 0.6], look: [4.3, 2.95, -3], fov: 47 },
  ],
  // wide, static: the bare showroom, the tall white cabinet with its dial and water-cooling
  // pipe, a small stickman beside it for scale. Camera ~7.5 m off, fov 52.
  showroom: [
    { f: 591, pos: [60, 4.5, 5.5], look: [60, 3.5, -2], fov: 52 },
    { f: 669, pos: [60, 4.4, 5.3], look: [60, 3.5, -2], fov: 51 },
  ],
  // low-angle, tilt up: the cabinet towers over two stickmen straining to push it on a
  // hand truck. Camera low (~3 m), fov 56, pulled back to z=5.5 so both pushers fit
  // (round B: at z=5 they were hidden behind the cabinet's sides).
  truck: [
    { f: 670, pos: [60, 3.0, 5.5], look: [60, 3.8, -1.2], fov: 56 },
    { f: 763, pos: [60, 3.0, 5.3], look: [60, 5.0, -1.2], fov: 56 },
  ],
  // close-up, steep high angle (~49 deg down) over the office desk: the tidy stack of
  // banknotes slides across as the hand pushes it. Camera ~4.1 m off, fov 38 — the desk
  // fills the frame (fix round: at 6.7 m / fov 48 the desk was a thin band, the frame
  // mostly empty floor, and the north-wall silhouette loomed as a black slab). The
  // silhouette is gated off in this shot (main.js worldState), so the frame top is
  // warm plaster wall, not a void.
  counter: [
    { f: 764, pos: [0, 6.0, 58.4], look: [0, 2.88, 55.7], fov: 38 },
    { f: 855, pos: [0, 5.95, 58.3], look: [0, 2.88, 55.7], fov: 38 },
  ],
  // medium, slow pull-back: Spencer alone at his desk holding one tiny bill, the giant
  // Radarange silhouette on the wall behind him. Camera ~5 m off, fov 50.
  desk: [
    { f: 856, pos: [0, 3.8, 60.5], look: [0, 3.4, 56], fov: 50 },
    { f: 934, pos: [0, 4, 62], look: [0, 3.4, 56], fov: 52 },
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
  // impact kicks: the stamp dips (f490), the kicker sting on "$2" (f897)
  const kicks = [{ f: STAMP_F, a: 0.04 }, { f: STING_F, a: 0.04 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'lab': return { focus: dist(C.pos, [0, 3.2, -2.5]), cinf: 0 };
    case 'pocket': return { focus: dist(C.pos, [0.5, 2.75, -2]), cinf: 8 };
    case 'react': return { focus: dist(C.pos, [0.5, 3.6, -2]), cinf: 8 };
    case 'popcorn': return { focus: dist(C.pos, [0, 2.9, -3.5]), cinf: 0 };
    case 'egg': return { focus: dist(C.pos, [2, 3.2, -3.5]), cinf: 8 };
    case 'box': return { focus: dist(C.pos, [0, 3.2, -3]), cinf: 0 };
    case 'patent': return { focus: dist(C.pos, [4.3, 2.95, -3]), cinf: 8 };
    case 'showroom': return { focus: dist(C.pos, [60, 3.5, -2]), cinf: 0 };
    case 'truck': return { focus: dist(C.pos, [60, 4.2, -2]), cinf: 0 };
    case 'counter': return { focus: dist(C.pos, [0, 2.85, 55.8]), cinf: 8 };
    case 'desk': return { focus: dist(C.pos, [0, 3.4, 56]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const POP_T0 = [279, 283, 287, 291, 295, 299]; // the six kernels pop, staggered
export const worldAt = (f) => {
  const sway = f; // grass sway phase (raw frame, used with sin in main.js)
  const gooK = f < 116 ? smooth(ramp(f, 40, 90)) : 1; // the goo drips during shot 1, full by shot 2
  const gooDrop = f < 116 ? 0 : smooth(ramp(f, 130, 165)); // a drop falls from the pocket in shot 2
  const glowK = 0.75 + 0.25 * Math.sin(f * 0.35); // the magnetron glow flickers as it hums
  const pop = POP_T0.map((t0) => smooth(ramp(f, t0, t0 + 8))); // each kernel pops into a puff
  const burst = smooth(ramp(f, 328, 340)); // the egg bursts on "exploded"
  const recoil = smooth(ramp(f, 346, 370)); // the colleague recoils from the splat
  const boxWalk = walk(f, 409, 1.1); // Spencer carries the box east along the bench
  const spencerX = Math.min(-1, -2.3 + boxWalk.dist); // his walk ends at the magnetron (x=-1)
  const boxSet = smooth(ramp(f, 445, 460)); // the box comes down over the magnetron
  const boxX = spencerX + 0.15, boxZ = lerp(-1.0, -3.5, boxSet), boxY = lerp(2.95, 3.335, boxSet); // carried at waist height (2.95) so his whole head clears the box top (round C: at 3.15 only his eyes showed), then lifted onto the bench (top 2.96)
  const wavesK = smooth(ramp(f, 445, 470)); // the wavy lines stay trapped inside the box
  const stampDip = f < 488 ? 0 : f < 490 ? smooth(ramp(f, 488, 490)) : f < 492 ? 1 : 1 - smooth(ramp(f, 492, 496)); // the stamp dips on "filed"
  const stamped = f >= 495 ? 1 : 0; // the red FILED text appears on the form
  const truckRock = smooth(ramp(f, 715, 725)) * (1 - smooth(ramp(f, 755, 763))); // the straining push rocks the truck
  const stackSlide = smooth(ramp(f, 764, 800)); // the banknotes slide across the desk
  const billUp = smooth(ramp(f, 897, 910)); // Spencer holds the tiny bill up on "$2"
  const truckPush = walk(f, 670, 0.7); // the two pushers step in place as they strain
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, sway, gooK, gooDrop, glowK, pop, burst, recoil, spencerX, boxX, boxZ, boxY, boxSet, wavesK, stampDip, stamped, truckRock, stackSlide, billUp, truckPush, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'office' ? '#ffd8b0' : S.light === 'lab' ? '#fff2d8' : '#ffffff';
  switch (S.id) {
    case 'lab': {
      // Spencer beside the magnetron, the goo already dripping from his pocket; a
      // colleague at the far bench points at a dial — the lab is alive, not a diorama.
      const id = idl(f, 11);
      out.push(R(T, 'spencer', { seed: 11, L: 'hang', R: 'hang', expr: 'neutral', goo: q(W.gooK, 2),
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [0.5, DECK, -2], { tint }));
      const id2 = idl(f, 12);
      out.push(R(T, 'colleague', { seed: 12, L: 'hang', R: 'point', expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 12) },
        [-3.2, DECK, -2.0], { tint }));
      break;
    }
    case 'pocket': {
      // the pocket close-up: the goo is fully melted and a drop falls
      const id = idl(f, 11);
      out.push(R(T, 'spencer', { seed: 11, L: 'hang', R: 'hang', expr: 'neutral', goo: 1, gooDrop: q(W.gooDrop, 2),
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [0.5, DECK, -2], { tint }));
      break;
    }
    case 'react': {
      // he looks down at his pocket (f187-215), then up, calm, one eyebrow raised; at
      // "so he" he turns toward the bench (yaw east).
      const id = idl(f, 11);
      const lookDown = f < 215 ? 10 : -2;
      const yaw = q(0.5 * smooth(ramp(f, 235, 248)), 2);
      out.push(R(T, 'spencer', { seed: 11, L: 'cheek', R: 'hang', expr: 'calm',
        headTilt: q(lookDown + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [0.5, DECK, -2], { tint, yaw }));
      break;
    }
    case 'popcorn': {
      // Spencer leans over the bench, reaching to scatter the kernels
      const id = idl(f, 11);
      out.push(R(T, 'spencer', { seed: 11, L: 'reach', R: 'hang', expr: 'neutral', lift: 40,
        headTilt: q(8 + id.headTilt, 1), bob: id.bob, tilt: q(18 + id.tilt, 1), blink: blinkAt(f, 11) },
        [0.5, DECK, -1.2], { tint }));
      break;
    }
    case 'egg': {
      // the colleague leans in to peer into the kettle, squinting; on "exploded" the yolk
      // bursts across his face, he goes shock-wide and recoils. Spencer is NOT in this
      // shot (round A: he was half-cut at the frame's left edge; the script doesn't put
      // him here — the colleague + kettle + burst tell it).
      const id = idl(f, 21);
      const lean = lerp(25, -10, W.recoil);
      out.push(R(T, 'colleague', { seed: 21, L: 'hang', R: 'hang', expr: W.burst > 0.5 ? 'shock' : 'squint', yolk: q(W.burst, 2),
        headTilt: q(-6 + id.headTilt, 1), bob: id.bob, tilt: q(lean + id.tilt, 1), blink: blinkAt(f, 21) },
        [2.9 + W.recoil * 0.3, DECK, -2.9], { tint }));
      break;
    }
    case 'box': {
      // Spencer carries the metal box with both hands, walking east along the bench
      const ph = boxWalkPhase(f);
      const id = idl(f, 11);
      out.push(R(T, 'spencer', { seed: 11, walk: true, step: q(ph, 3), L: 'belly', R: 'belly', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(1.2 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, 11) },
        [W.spencerX, DECK, -1.5], { tint }));
      break;
    }
    case 'patent': {
      // Spencer at the patent desk's east edge, standing beside the desk watching the
      // stamp — arms down (round A: the 'reach' arm read as a long grey tentacle across
      // the desk; the pen on the desk + the stamp + the form tell the shot). At x=4.6
      // so he stays in frame with the tightened camera (round B: at 4.9 he was out).
      const id = idl(f, 11);
      out.push(R(T, 'spencer', { seed: 11, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(4 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [4.6, DECK, -1.4], { tint }));
      break;
    }
    case 'showroom': {
      // one small stickman beside the giant cabinet, pointing up at it for scale
      const id = idl(f, 31);
      out.push(R(T, 'colleague', { seed: 31, L: 'hang', R: 'point', expr: 'neutral',
        headTilt: q(-8 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
        [58.6, DECK, -1], { tint }));
      break;
    }
    case 'truck': {
      // two stickmen straining to push the cabinet on its hand truck, leaning in, stepping
      const W2 = W.truckPush;
      for (let i = 0; i < 2; i++) {
        const seed = 41 + i, ph = ((W2.phase + i * 0.5) % 1);
        const id = idl(f, seed);
        out.push(R(T, 'colleague', { seed, walk: true, step: q(ph, 3), L: 'reach', R: 'reach', expr: 'pained',
          headTilt: q(-4 + id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(22 + id.tilt, 1), blink: blinkAt(f, seed) },
          [59.1 + i * 1.8, DECK, -0.6], { tint }));
      }
      break;
    }
    case 'counter': {
      // nobody on screen: the sliding banknotes tell it (3D props in main.js)
      break;
    }
    case 'desk': {
      // Spencer alone at his desk, holding one tiny bill in front of his torso, a wry
      // smile at the two-dollar bonus (fix round: R 'lift' + the bill drawn at the
      // crown read as a green hat on his head — the bill now sits in the 'belly' hand
      // over his chest and lifts a little on "$2" with billUp)
      const id = idl(f, 11);
      const lookUp = lerp(10, 0, W.billUp); // he looks down at the bill, then up at the camera
      out.push(R(T, 'spencer', { seed: 11, L: 'hang', R: 'belly', expr: 'smile', bill: 1, billUp: q(W.billUp, 2),
        headTilt: q(lookUp + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [0, DECK, 56.8], { tint }));
      break;
    }
  }
  return out;
};
const boxWalkPhase = (f) => { const W = worldAt(f); return ((W.spencerX + 2.3) / 1.3 * 0.8) % 1; };

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  // NO dust motes (round A: the fxDust ring read as a white cloud/blob on the wall in
  // every shot — lab, showroom and office). The scenes carry their own motion (glow
  // flicker, walks, pops, slides, camera moves).
  if (S.id === 'egg' && f >= 328 && f <= 345) {
    // the explosion flash as the egg bursts — anchored to the kettle mouth (the burst
    // canvas centre sits ~1.63 m * scale above the FX origin, so the origin goes low;
    // round A: at y=3.6 it floated as a black asterisk high on the wall; round B: at
    // scale 0.55 it was a touch small, so 0.7 here)
    const k = q((f - 328) / 17, 2);
    out.push(FX('burst-' + k, (p) => T.fxBurst(p, 1 - k, '#ffd94a', 10, 40, 230), [2, 2.35, -3.5], 0.7));
  }
  // NO stamp dust (round A: it read as a white flower above the stamp). The stamp dip +
  // kick + the red FILED text tell the beat.
  return out;
};
