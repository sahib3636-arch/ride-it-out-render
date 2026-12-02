// Shot plan for "Antikythera mechanism" — timed to voice.wav (34.44 s, 1033 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 78 words, ~136 wpm.
// DO NOT speed the voice up; the shots are built to the full 34.44 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO).
// Phrases (frames): S1 0-12 | S2 28-136 | S3 153-204 | S4 213-241 | S5 264-291 |
// S6 323-375 | S7 390-422 | S8 446-462 | S9 480-565 | S10 583-607 | S11 633-717 |
// S12 738-792 | S13 805-849 | S14 849-918 | S15 940-1017 | tail 1018-1032.
// Cuts are at pauses or exact word boundaries, never mid-word. Shot 6/7 split
// "spotted | gearwheels" at a word boundary so shot 6 stays >=60 frames (Percy
// precedent: shots 3/4 and 10/11 split mid-phrase at word boundaries).
// NOTE: steep high angles (~30-35 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1033, DECK = 2;
export const SHOTS = [
  { id: 'storm', a: 0, b: 136, light: 'storm' },
  { id: 'lee', a: 137, b: 204, light: 'storm' },
  { id: 'descent', a: 205, b: 291, light: 'sea' },
  { id: 'statue', a: 292, b: 375, light: 'sea' },
  { id: 'deck', a: 376, b: 462, light: 'storm' },
  { id: 'store', a: 463, b: 522, light: 'museum' },
  { id: 'stais', a: 523, b: 607, light: 'museum' },
  { id: 'study', a: 608, b: 717, light: 'study' },
  { id: 'desk', a: 718, b: 804, light: 'deskLight' },
  { id: 'gears', a: 805, b: 939, light: 'gears' },
  { id: 'hall', a: 940, b: 1032, light: 'hall' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "1900," f3-12 | "storm" f30-38 | "Antikythera." f109-136 | "Stadiatis" f160-182 — the dive |
// "dived" f182-194, "first," f194-204 | "dead" f223-231, "bodies." f231-241 |
// "marble" f273-280, "statues." f280-291 | "lump" f337-343, "came" f343-351, "up" f351-357, "1901," f361-375 — the lump rises |
// "noticed." f412-422 | "1902," f450-462 | "spotted" f508-523 | "gear" f523-535, "wheels" f535-544 — the point |
// "1959," f589-607 | "Derek" f633 (zero-duration), "Price" f645-654 | "Sun" f694-701, "Moon." f709-717 |
// "shoebox" f759-774, "case:" f783-792 | "thirty" f814-826, "gears," f835-849 |
// "predicting" f849-871, "eclipses" f871-900 (as "a eclipse is"), "decades" f891-900, "ahead." f900-918 — the Moon slides over the Sun |
// "Nothing" f940-946 | "thousand" f991-1002, "years." f1002-1017.
export const SPLASH_F = 195, STING_F = 1005;
export const JAM_F = SPLASH_F; // main.js imports JAM_F (the dive-splash kick here)

// ---------- lights ----------
export const LIGHTS = {
  // the storm off Antikythera: dark grey-blue sky, low pale sun, heavy fog, the sea
  // dark and choppy (waterDeep/Shal are the storm-sea colours)
  storm: { az: 200, el: 35, sky: '#5a6a7a', ground: '#3a4a5a', hemi: 0.9, sun: '#c8d0d8', sunI: 1.4, fog: '#5a6a78', fogNear: 30, fogFar: 400,
    skyTop: '#3a4a5e', skyHor: '#7a8a9a', sat: 1.0, waterDeep: '#16303e', waterShal: '#2a5a6e', glint: '#9ab8c8', vig: 0.28, shadowExt: 14 },
  // underwater at the wreck: blue-green, dim, close fog so the sand fades to blue
  sea: { az: 90, el: 70, sky: '#2a6a7a', ground: '#1a4a5a', hemi: 0.8, sun: '#9ad8e8', sunI: 1.2, fog: '#2a6a7e', fogNear: 8, fogFar: 45,
    skyTop: '#1a5a6e', skyHor: '#3a7a8a', sat: 1.05, waterDeep: '#1a4a5e', waterShal: '#2a6a7e', glint: '#b8e8f0', vig: 0.26, shadowExt: 12 },
  // the museum storeroom: warm indoor daylight through the windows (Percy lab preset)
  museum: { az: 120, el: 62, sky: '#e8dcc0', ground: '#8a7a5a', hemi: 1.25, sun: '#fff0c8', sunI: 2.0, fog: '#c9b48a', fogNear: 20, fogFar: 300,
    skyTop: '#d8e8f2', skyHor: '#f2e8d0', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.24, shadowExt: 12 },
  // the 1959 study at night: dim blue hemi, warm lamp sun low in the west.
  // Round D: sun from the SOUTH (az 180) through the open side — az 250 put the
  // desk and bookshelf in the west wall's shadow, so they read as black slabs.
  study: { az: 180, el: 50, sky: '#2a2a4a', ground: '#3a2a1a', hemi: 1.2, sun: '#ffb46c', sunI: 2.2, fog: '#4a3a4a', fogNear: 20, fogFar: 300,
    skyTop: '#1a1a3a', skyHor: '#6a4a5a', sunDisc: '#ffd8a0', sunSize: 0.008, sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.26, shadowExt: 12 },
  // the desk top-down (shot 9): same night study but lit bright and warm by the lamp,
  // so the diagram sheet, case and fragment read instead of going black
  deskLight: { az: 250, el: 55, sky: '#2a2a4a', ground: '#3a2a1a', hemi: 1.4, sun: '#ffd8a0', sunI: 2.6, fog: '#4a3a4a', fogNear: 10, fogFar: 100,
    skyTop: '#1a1a3a', skyHor: '#6a4a5a', sunDisc: '#ffd8a0', sunSize: 0.008, sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.22, shadowExt: 6 },
  // inside the gears case: bright warm close-up light, tight shadows
  gears: { az: 120, el: 65, sky: '#e8dcc0', ground: '#8a7a5a', hemi: 1.3, sun: '#fff0c8', sunI: 2.4, fog: '#c9b48a', fogNear: 10, fogFar: 100,
    skyTop: '#d8e8f2', skyHor: '#f2e8d0', sat: 1.06, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.2, shadowExt: 6 },
  // the long museum hall: soft cool daylight. Round B: the water plane seen through
  // the window is blue-grey (distant sea), not the green it was in v1
  hall: { az: 130, el: 55, sky: '#d8e4ee', ground: '#9a948a', hemi: 1.2, sun: '#fff4e0', sunI: 2.0, fog: '#c8c4bc', fogNear: 20, fogFar: 300,
    skyTop: '#a8c8e8', skyHor: '#e8eef2', sat: 1.05, waterDeep: '#5a7a8a', waterShal: '#8aaaba', glint: '#ffd8a0', vig: 0.22, shadowExt: 14 },
};
const _hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const _mixHex = (a, b, t) => '#' + _hex(a).map((v, i) => Math.round(lerp(v, _hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras ----------
// World: the sea + boat (0,2,0, shots 1-2, 5); the seabed (60,2,0, shots 3-4);
// the museum storeroom (0,2,60, shots 6-7); the study (60,2,60, shots 8-9);
// the gears case (120,2,0, shot 10); the museum hall (120,2,60, shot 11).
// Rooms are 3-walled sets (open to the south where the camera sits) with floors extending
// under the camera — the YWS interior pattern. The boat deck is at y=1.6 (the water
// plane is at y=0); the seabed sand floor is at y=2.
const CAMS = {
  // wide on the storm: the small boat tosses on dark waves, the crew hang on, the
  // rocky island at the frame's right edge. Camera ~12 m off, fov 54, slow push-in
  // toward the boat (the next shot tracks with it into the lee).
  // Round B: pulled back (z 13.5) and widened (fov 58) — v1 cropped the port crew
  // half out of frame at the left edge.
  storm: [
    { f: 0, pos: [-1, 5.5, 13.5], look: [1.5, 3, -2], fov: 58 },
    { f: 136, pos: [-0.8, 5.2, 12.5], look: [1.8, 2.9, -2], fov: 57 },
  ],
  // tracking, side: the boat glides east into the island's lee (the rocking eases as
  // it goes); Elias climbs over the side and dives on "dived first" (f182-204).
  // Round B: the end keyframe pans further east and closer, so Elias's dive at the
  // boat's east end stays in frame (v1 left him half-cut at the right edge).
  lee: [
    { f: 137, pos: [-2, 4.2, 9], look: [0, 3, -1], fov: 52 },
    { f: 204, pos: [2.5, 4.5, 8.5], look: [4.2, 2.6, -0.5], fov: 54 },
  ],
  // medium, underwater: Elias sinks down the rope to the seabed, bubbles rising,
  // the sand and a marble statue coming into view below. Round B: pulled well back
  // and up — v1 had Elias's helmet filling the frame top, cut off.
  descent: [
    { f: 205, pos: [57, 8, 10], look: [59, 3.5, -2], fov: 52 },
    { f: 291, pos: [57.5, 7, 9], look: [59.5, 3, -2], fov: 52 },
  ],
  // close-up on the statue: a pale marble figure lies on the sand, arm outstretched;
  // Elias's helmeted silhouette freezes beside it; the corroded lump rises past him
  // on the winch rope on "came up" (f343-357). Round B: pulled back and the look
  // shifted east so Elias (at 61.3) is in frame — v1 cropped him out entirely.
  // Round D: pulled back and the look shifted west — round C cut the statue's feet
  // and the arm tip at the left edge.
  statue: [
    { f: 292, pos: [59.5, 4, 3.8], look: [60.5, 2.7, -2.5], fov: 44 },
    { f: 375, pos: [59.5, 3.9, 3.6], look: [60.7, 2.7, -2.8], fov: 44 },
  ],
  // FIX ROUND (3 Dec, parent stills gate): the deck is shot ALONG its length, not
  // from the side. The frame is portrait, so the boat's 4.4 m deck runs up the
  // frame (bow near at bottom-right, stern far at top-left); the lump + bronze
  // arm sit dead centre on the planks, one crew at each end of the deck. The
  // camera is ~40 deg down — steep enough to read as top-down on the deck, but
  // not so steep that the crew cards (vertical billboards) vanish edge-on. The
  // rigging stays are hidden in this shot only (main.js worldState): from the
  // side they crossed the right crewman's face.
  // 2nd pass: the camera moved east and less far south (was [8.2, 6.2, 2.8]) —
  // from the south the hull's side filled the bottom third; from further along
  // the boat's axis the south hull reads edge-on and the deck fills the frame
  // to the bottom edge, with sea only at the corners.
  deck: [
    { f: 376, pos: [8.6, 6.4, 1.6], look: [3.3, 1.7, -0.1], fov: 50 },
    { f: 462, pos: [8.5, 6.3, 1.5], look: [3.3, 1.7, -0.1], fov: 50 },
  ],
  // FIX ROUND: closer and lower than round B (was pos [0.5, 4.5, 67], look
  // [1, 3.5, 55] — the floor filled the bottom half and the lump was tiny).
  // The camera now sits just south of the room at Stais's eye height, looking
  // level at the shelves: shelves + lump fill the frame, the floor is only the
  // bottom ~25%, and Stais (who now walks at z 56.5 from x 3.6) crosses
  // mid-frame instead of hugging the right edge. The shelf-keeper is gone
  // (he was half-cut at the left edge in every framing that fits the lump).
  // 2nd pass: camera a touch lower (was y 3.0, look 3.5) so the floor band
  // drops to ~25% of the frame. 3rd pass: lower still (y 2.7, look 3.7) — the
  // 2nd pass still left ~30% floor.
  store: [
    { f: 463, pos: [1.8, 2.7, 61.5], look: [0.9, 3.7, 54.7], fov: 52 },
    { f: 522, pos: [1.8, 2.7, 61.4], look: [0.9, 3.7, 54.7], fov: 52 },
  ],
  // close-up: Stais leans in toward the lump; a round toothed gear edge shows in the
  // crust; he points at it on "gearwheels" (f523-544). "1902" on the shelf label.
  // Round C: look shifted east (0.3) — round B had Stais's right side cut at the edge.
  stais: [
    { f: 523, pos: [0.5, 3.5, 59.5], look: [0.3, 3.1, 55.5], fov: 46 },
    { f: 607, pos: [0.5, 3.45, 59.3], look: [0.3, 3.1, 55.5], fov: 46 },
  ],
  // medium: the study at night. Price sits at his desk under the lamp, holding a
  // magnifier to a bronze fragment; bookshelves and the night window behind him.
  // "1959" on the wall calendar above his head. Camera ~6 m off, fov 50.
  study: [
    { f: 608, pos: [60, 3.8, 61.8], look: [60, 3.4, 56], fov: 50 },
    { f: 717, pos: [60, 3.75, 61.6], look: [60, 3.4, 56], fov: 50 },
  ],
  // steep high angle (~39 deg down) over the desk: a sheet shows hand-drawn circles
  // for the Sun and Moon, linked by a gear sketch; the small wooden case sits beside
  // it. Camera ~6 m off, fov 50.
  desk: [
    { f: 718, pos: [60, 6.8, 60.8], look: [60, 2.9, 56], fov: 50 },
    { f: 804, pos: [60, 6.7, 60.6], look: [60, 2.9, 56], fov: 50 },
  ],
  // extreme close-up inside the shoebox-sized wooden case: a cluster of bronze gears
  // turns; a small dial shows the Moon sliding over the Sun on "eclipses" (f871-900).
  // FIX ROUND: much closer, lower and steeper than round D (was pos [120, 2.9, 2.4],
  // fov 42 — the case was a small band between blank wall and empty floor). The
  // camera is now ~1.5 m from the case at ~47 deg down with a narrow fov, so the
  // open case fills the frame, the table fills the rest, and only a sliver of
  // floor shows at the top. The dial is tilted back 35 deg in main.js so it
  // faces this camera instead of reading edge-on, and the Sun/Moon sit ON the
  // dial face (they were in a vertical plane that cut through the tilted face,
  // which is what half-hid them — not the lid).
  gears: [
    { f: 805, pos: [120, 3.23, 0.98], look: [120, 2.05, -0.1], fov: 36 },
    { f: 939, pos: [120, 3.2, 0.96], look: [120, 2.05, -0.1], fov: 36 },
  ],
  // wide, static: a long empty hall holds one pedestal with the case on it. Through
  // the tall window the Sun and Moon swap places again and again while the case stays
  // alone. Round B: pulled back and up, fov 54 — the rug was filling the bottom third.
  hall: [
    { f: 940, pos: [123, 4.8, 67], look: [123, 3.4, 56], fov: 54 },
    { f: 1032, pos: [123, 4.7, 66.8], look: [123, 3.4, 56], fov: 54 },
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
  // impact kicks: the dive splash (f195), the kicker sting on "years." (f1005)
  const kicks = [{ f: SPLASH_F, a: 0.03 }, { f: STING_F, a: 0.03 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f), W = worldAt(f);
  switch (S.id) {
    case 'storm': return { focus: dist(C.pos, [W.boatX, 3, -1]), cinf: 0 };
    case 'lee': return { focus: dist(C.pos, [W.boatX, 2.5, 0]), cinf: 0 };
    case 'descent': return { focus: dist(C.pos, [58, 4, -1]), cinf: 8 };
    case 'statue': return { focus: dist(C.pos, [60, 2.6, -2.5]), cinf: 8 };
    case 'deck': return { focus: dist(C.pos, [W.boatX, 1.7, 0]), cinf: 8 };
    case 'store': return { focus: dist(C.pos, [0, 3, 55]), cinf: 0 };
    case 'stais': return { focus: dist(C.pos, [0.4, 3.2, 56]), cinf: 8 };
    case 'study': return { focus: dist(C.pos, [60, 3.4, 57]), cinf: 8 };
    case 'desk': return { focus: dist(C.pos, [60, 2.9, 56]), cinf: 8 };
    case 'gears': return { focus: dist(C.pos, [120, 2.5, 0]), cinf: 10 };
    case 'hall': return { focus: dist(C.pos, [123, 3.2, 58]), cinf: 0 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  // the boat: at x=0 in the storm, gliding east into the island's lee in shot 2,
  // at anchor in the lee (x=3.5) for the deck shot
  const boatX = S.id === 'storm' ? 0 : S.id === 'lee' ? lerp(0, 3.5, smooth(ramp(f, 137, 204))) : S.id === 'deck' ? 3.5 : 0;
  // the rocking: hard in the storm, easing as the boat reaches the lee, gentle at anchor
  const rockK = S.id === 'storm' ? 1 : S.id === 'lee' ? lerp(1, 0.25, smooth(ramp(f, 137, 204))) : S.id === 'deck' ? 0.15 : 0;
  // Elias dives on "dived first" (f182-204): over the rail and into the water
  const diveK = smooth(ramp(f, 182, 204));
  // Elias sinks down the rope to the seabed (f205-280), then stands on the sand
  const descendK = S.id === 'descent' || S.id === 'statue' ? smooth(ramp(f, 205, 280)) : 0;
  const eliasY = lerp(7.5, 2.0, descendK);
  // the corroded lump rises past Elias on the winch rope on "came up" (f343-375)
  const lumpRise = smooth(ramp(f, 343, 375));
  // the deck crew glance at the lump, then turn away (f390-430)
  const crewTurn = S.id === 'deck' ? smooth(ramp(f, 390, 430)) : 0;
  // Stais walks in from the east (f463-522) to the lump's shelf. FIX ROUND: he
  // starts at x 3.6 (was 5) and walks at z 56.5 (was 58.5), closer to the
  // shelves — with the closer store camera he crosses mid-frame instead of
  // hugging the right edge, and arrives at the lump by the end of the shot.
  const staisWalk = walk(f, 463, 2.1);
  const staisX = Math.max(0.9, 3.6 - staisWalk.dist);
  // Stais leans in and points at the gear edge on "gearwheels" (f523-544)
  const leanK = smooth(ramp(f, 523, 560));
  const pointK = smooth(ramp(f, 523, 535));
  // the gears turn through shot 10 (and a little before, so they are already moving)
  const gearTurn = f * 0.12;
  // the Moon slides over the Sun on the eclipse dial on "eclipses" (f871-918).
  // FIX ROUND: the slide ends at 0.165 (was 0.18) so the Moon stays fully on
  // the dial face instead of hanging 1 cm past its right rim at the end.
  const moonSlide = smooth(ramp(f, 871, 918));
  // the hall Sun and Moon swap places again and again (period ~45 frames)
  const swapPh = f * 0.14;
  const sunX = 123 + 2.2 * Math.sin(swapPh), sunY = 6 + 0.8 * Math.cos(swapPh);
  const moonX = 123 - 2.2 * Math.sin(swapPh), moonY = 6 - 0.8 * Math.cos(swapPh);
  // the study lamp glows warm and flickers faintly
  const lampK = 0.85 + 0.15 * Math.sin(f * 0.3);
  // the magnifier bobs slightly as Price studies the fragment
  const magBob = Math.sin(f * 0.25) * 0.02;
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, boatX, rockK, diveK, descendK, eliasY, lumpRise, crewTurn, staisX, staisWalk, leanK, pointK, gearTurn, moonSlide, sunX, sunY, moonX, moonY, lampK, magBob, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'study' ? '#ffd8b0' : S.light === 'sea' ? '#b8e0e8' : S.light === 'storm' ? '#d8e0e8' : '#ffffff';
  switch (S.id) {
    case 'storm': {
      // the crew hang on as the boat tosses: one at the tiller, one gripping the rail,
      // Elias by the mast ready to dive. All lean with the roll.
      const roll = Math.sin(f * 0.5) * 6 * W.rockK;
      const id = idl(f, 11);
      out.push(R(T, 'crew', { seed: 11, L: 'hang', R: 'hang', expr: 'nervous',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(roll + id.tilt, 1), blink: blinkAt(f, 11) },
        [W.boatX - 1.2, 1.6, 0.3], { tint, ground: 1.6 }));
      const id2 = idl(f, 12);
      out.push(R(T, 'crew', { seed: 12, L: 'hang', R: 'hang', expr: 'nervous',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(-roll + id2.tilt, 1), blink: blinkAt(f, 12) },
        [W.boatX + 1.2, 1.6, -0.4], { tint, ground: 1.6 }));
      const id3 = idl(f, 13);
      out.push(R(T, 'elias', { seed: 13, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id3.headTilt, 1), bob: id3.bob, tilt: q(roll * 0.5 + id3.tilt, 1), blink: blinkAt(f, 13) },
        [W.boatX + 0.2, 1.6, 0.2], { tint, ground: 1.6 }));
      break;
    }
    case 'lee': {
      // the boat glides into the lee; the rocking eases. Elias climbs over the east
      // rail and dives on "dived first" (f182-204) — he drops from the deck into the
      // water at the boat's east end, no contact blob once he is over the side.
      const roll = Math.sin(f * 0.5) * 6 * W.rockK;
      const id = idl(f, 11);
      out.push(R(T, 'crew', { seed: 11, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(roll + id.tilt, 1), blink: blinkAt(f, 11) },
        [W.boatX - 1.2, 1.6, 0.3], { tint, ground: 1.6 }));
      const id2 = idl(f, 12);
      out.push(R(T, 'crew', { seed: 12, L: 'point', R: 'hang', expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(-roll + id2.tilt, 1), blink: blinkAt(f, 12) },
        [W.boatX + 1.0, 1.6, -0.4], { tint, ground: 1.6 }));
      const id3 = idl(f, 13);
      const diveX = lerp(W.boatX + 0.2, W.boatX + 2.0, W.diveK); // round B: 2.0 not 2.4, so the dive stays in frame
      const diveY = lerp(1.6, 0.7, W.diveK);
      const diveZ = lerp(0.2, 0.8, W.diveK);
      out.push(R(T, 'elias', { seed: 13, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id3.headTilt, 1), bob: id3.bob, tilt: q(10 * W.diveK + id3.tilt, 1), blink: blinkAt(f, 13) },
        [diveX, diveY, diveZ], { tint, ground: 1.6, blob: W.diveK < 0.5 }));
      break;
    }
    case 'descent': {
      // Elias sinks down the rope to the seabed, arms at his sides, bubbles rising;
      // the rope sways gently. Round B: x 58.35, 0.35 m east of the rope, so the rope
      // no longer crosses his face (v1 had it dead centre, through his viewport).
      const id = idl(f, 13);
      const sway = Math.sin(f * 0.08) * 0.15;
      out.push(R(T, 'elias', { seed: 13, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: 0, tilt: q(sway + id.tilt, 1), blink: blinkAt(f, 13) },
        [58.35 + sway, W.eliasY, -1], { tint, blob: false }));
      break;
    }
    case 'statue': {
      // Elias stands on the sand beside the statue, frozen, staring at it; the lump
      // rises past him on the winch rope behind. Round B: x 61.3 (was 61.8) — v1
      // cropped him out of the frame entirely.
      const id = idl(f, 13);
      out.push(R(T, 'elias', { seed: 13, L: 'hang', R: 'hang', expr: 'shock',
        headTilt: q(-4 + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 13) },
        [61.3, 2, -1.8], { tint, ground: 2 }));
      break;
    }
    case 'deck': {
      // two crew on the deck glance at the lump, then turn away and go back to work —
      // the lump sits ignored between them. FIX ROUND: the camera now shoots ALONG
      // the deck (bow near at bottom-right, stern far at top-left), so the crew
      // stand at the deck's ends — one near the stern, one near the bow — instead
      // of either side of the mast, where the mast and the rigging cut across them.
      const id = idl(f, 11);
      const yaw1 = q(0.6 * W.crewTurn, 2);
      out.push(R(T, 'crew', { seed: 11, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 11) },
        [W.boatX - 1.5, 1.6, 0.5], { tint, ground: 1.6, yaw: yaw1 }));
      const id2 = idl(f, 12);
      const yaw2 = q(-0.6 * W.crewTurn, 2);
      out.push(R(T, 'crew', { seed: 12, L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 12) },
        [W.boatX + 1.35, 1.6, -0.35], { tint, ground: 1.6, yaw: yaw2 }));
      break;
    }
    case 'store': {
      // Stais walks in from the east, brisk, toward the lump's shelf. FIX ROUND:
      // the shelf-keeper is gone — with the closer store camera he was half-cut
      // at the left edge in every framing that fits the lump, and Stais's walk
      // plus the shelves carry the shot's movement.
      const ph = (W.staisWalk.phase + 0) % 1;
      const id = idl(f, 21);
      out.push(R(T, 'stais', { seed: 21, walk: true, step: q(ph, 3), L: 'hang', R: 'hang', expr: 'neutral',
        headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * ph) + id.bob, 3), tilt: q(1.2 * Math.sin(Math.PI * 2 * ph) + id.tilt, 1), blink: blinkAt(f, 21) },
        [W.staisX, DECK, 56.5], { tint }));
      break;
    }
    case 'stais': {
      // Stais leans in toward the lump on the shelf and points at the toothed gear
      // edge showing in the crust on "gearwheels" (f523-544). Round D: he points
      // with his LEFT arm (L: 'point') — the right arm points east, away from the lump.
      const id = idl(f, 21);
      const lean = q(12 * W.leanK, 1);
      const arm = W.pointK > 0.5 ? 'point' : 'hang';
      out.push(R(T, 'stais', { seed: 21, L: arm, R: 'hang', expr: 'shock',
        headTilt: q(-6 + id.headTilt, 1), bob: id.bob, tilt: q(lean + id.tilt, 1), blink: blinkAt(f, 21) },
        [0.6, DECK, 56.5], { tint })); // round C: x 0.6 (was 0.9) — his right side was cut at the frame edge
      break;
    }
    case 'study': {
      // Price sits at his desk under the lamp, holding a magnifier to a bronze
      // fragment; he looks up at the camera on "showed" (f654-667).
      const id = idl(f, 31);
      const lookUp = lerp(8, 0, smooth(ramp(f, 654, 667)));
      out.push(R(T, 'price', { seed: 31, L: 'hang', R: 'belly', expr: 'neutral', magnifier: 1, magBob: q(W.magBob, 3),
        headTilt: q(lookUp + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
        [60, DECK, 56.3], { tint }));
      break;
    }
    case 'desk': {
      // nobody on screen: the diagram sheet and the wooden case tell it (3D props in main.js)
      break;
    }
    case 'gears': {
      // nobody on screen: the turning gears and the eclipse dial tell it (3D props in main.js)
      break;
    }
    case 'hall': {
      // nobody on screen: the lone case on its pedestal, the Sun and Moon swapping
      // through the window, tell it (3D props in main.js)
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  // NO dust motes (Percy round A/B: fxDust reads as white clouds). The scenes carry
  // their own motion (waves, rocking, bubbles, walks, turning gears, Sun/Moon cycle).
  if (S.id === 'lee' && f >= 190 && f <= 215) {
    // the splash as Elias hits the water on "dived" — anchored at the waterline
    // beside the boat's east end (the fxSplash canvas centre sits above the FX
    // origin, so the origin goes low, at the water surface)
    const k = q((f - 190) / 25, 2);
    out.push(FX('splash-' + k, (p) => T.fxSplash(p, 1 - k), [W.boatX + 2.2, 0.2, 0.8], 1.6)); // round C: scale 1.6 (was 0.8) — the splash read as a white speck
  }
  return out;
};
