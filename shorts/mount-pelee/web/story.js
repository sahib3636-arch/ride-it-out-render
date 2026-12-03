// Shot plan for "Mount Pelée / Ludger Sylbaris" — timed to voice.wav (35.00 s, 1050 frames).
// Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take. 79 words, ~135 wpm.
// DO NOT speed the voice up; the shots are built to the full 35.00 s.
// Timing: work/phrases.json (Whisper words on the Zeno VO).
// Phrases (frames): S1 0-42 | S2 58-108 | S3 109-133 | S4 159-174 | S5 184-227 |
// S6 237-245 | S7 262-324 | S8 345-452 | S9 471-517 | S10 528-559 | S11 581-745 |
// S12 763-787 | S13 794-847 | S14 864-879 | S15 886-935 | S16 959-996 | S17 1002-1038 | tail 1039-1049.
// Cuts are at pauses or exact word boundaries, never mid-word. Three mid-phrase
// splits at word boundaries (Antikythera/Percy/Dancing-Plague precedent):
// 1->2 "St." | "Pierre" (f109), 7->8 "hour" | "killed" (f679), 9->10 "his" | "cries" (f823).
// NOTE: steep high angles (~30-55 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// NO dust motes anywhere (Percy round A/B: fxDust reads as white clouds).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1050, DECK = 2;
export const SHOTS = [
  { id: 'town', a: 0, b: 108, light: 'town' },
  { id: 'roofs', a: 109, b: 174, light: 'roofs' },
  { id: 'bar', a: 175, b: 245, light: 'bar' },
  { id: 'corridor', a: 246, b: 324, light: 'corridor' },
  { id: 'celldoor', a: 325, b: 452, light: 'celldoor' },
  { id: 'prison', a: 453, b: 527, light: 'prison' },
  { id: 'volcano', a: 528, b: 678, light: 'volcano' },
  { id: 'cloud', a: 679, b: 745, light: 'cloud' },
  { id: 'rubble', a: 746, b: 822, light: 'rubble' },
  { id: 'rescue', a: 823, b: 885, light: 'rescue' },
  { id: 'circus', a: 886, b: 958, light: 'circus' },
  { id: 'ruins', a: 959, b: 1049, light: 'ruins' },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

// "On" f0-5 | "8" f5-14 | "May" f14-22 | "1902," f22-43 | "volcano" f65-76 |
// "erased" f76-94 | "St." f94-109 | "Pierre" f110-119 | "minutes." f127-134 |
// "The" f159-163 | "night" f163-166 | "before," f166-174 | "sailor" f184-194 |
// "Ludger" f194-212 | "Sylbaris" f212-227 | "27," f237-245 | "was" f263-269 |
// "locked" f269-279 | "solitary" f285-296 | "brawl." f317-324 | "His" f346-350 |
// "windowless" f350-365 | "stone" f365-372 | "cell's" f372-382 | "grating" f395-409 |
// "Pelée" f442-452 | "At" f471-482 | "7" f482-491 | ".52" f491-507 | "AM," f507-518 |
// "Pelée" f529-538 | "tore" f538-547 | "open." f547-560 | "black" f584-591 |
// "cloud" f591-601 | "670" f616-629 | "kilometers" f629-659 | "hour" f672-679 |
// "killed" f679-695 | "30,000" f703-734 | "people." f734-746 | "Four" f763-771 |
// "later," f776-787 | "rescuers" f794-809 | "heard" f809-817 | "his" f817-823 |
// "cries" f823-829 | "rubble." f842-848 | "Pardoned," f865-879 | "he" f886-895 |
// "toured" f902-909 | "Barnum" f916-927 | "Bailey." f931-935 | "safest" f960-971 |
// "building" f971-985 | "St." f991-997 | "Pierre" f1002-1007 | "prison." f1030-1039.
export const STING_F = 1030;
export const JAM_F = STING_F; // main.js imports JAM_F (the kicker sting here)

// ---------- lights ----------
export const LIGHTS = {
  // bright Caribbean morning over Saint-Pierre: warm sun, blue sky
  town: { az: 140, el: 45, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.15, sun: '#fff0c0', sunI: 2.4, fog: '#a8c0d0', fogNear: 40, fogFar: 500,
    skyTop: '#4a80c8', skyHor: '#c8dcec', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.22, shadowExt: 20 },
  // deep dusk blue over the rooftops: the night before the eruption (round B:
  // the street was a black void — hemi/sun raised so the cobbles read)
  roofs: { az: 250, el: 12, sky: '#7a6a8a', ground: '#6a5a5a', hemi: 1.5, sun: '#ff9a5a', sunI: 2.2, fog: '#5a4a6a', fogNear: 30, fogFar: 400,
    skyTop: '#1a1a3a', skyHor: '#e88a5a', sat: 1.05, waterDeep: '#2a3a4a', waterShal: '#4a5a6a', glint: '#ff9a5a', vig: 0.3, shadowExt: 16 },
  // the night bar: warm lantern, dim hemi
  bar: { az: 150, el: 40, sky: '#3a2c20', ground: '#3a2c1c', hemi: 0.9, sun: '#ffb860', sunI: 1.6, fog: '#5a4a34', fogNear: 12, fogFar: 150,
    skyTop: '#2a2018', skyHor: '#6a4a2a', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffb860', vig: 0.28, shadowExt: 8 },
  // the stone corridor: lantern-lit, warm dim
  corridor: { az: 120, el: 30, sky: '#4a3a28', ground: '#3a2c1c', hemi: 0.95, sun: '#ffd8a0', sunI: 1.8, fog: '#6a5a44', fogNear: 12, fogFar: 150,
    skyTop: '#3a2c20', skyHor: '#8a6a4a', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8b0', vig: 0.26, shadowExt: 10 },
  // the cell door: dim interior, a cool sliver of light through the grating
  // (round B: hemi/sun raised — the door was a black rectangle)
  celldoor: { az: 90, el: 15, sky: '#6a5a5a', ground: '#5a4a40', hemi: 1.4, sun: '#c8d8e8', sunI: 2.6, fog: '#4a4238', fogNear: 10, fogFar: 120,
    skyTop: '#2a262e', skyHor: '#5a4a3a', sat: 1.0, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#c8d8e8', vig: 0.3, shadowExt: 8 },
  // the prison cutaway: bright day
  prison: { az: 160, el: 50, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.15, sun: '#fff0c0', sunI: 2.4, fog: '#a8c0d0', fogNear: 40, fogFar: 500,
    skyTop: '#4a80c8', skyHor: '#c8dcec', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.22, shadowExt: 20 },
  // the volcano: bright morning; the cloud darkens the frame itself
  volcano: { az: 120, el: 40, sky: '#8ab4d8', ground: '#8a7a5a', hemi: 1.15, sun: '#fff0c0', sunI: 2.4, fog: '#a8c0d0', fogNear: 40, fogFar: 500,
    skyTop: '#4a80c8', skyHor: '#c8dcec', sat: 1.08, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.22, shadowExt: 20 },
  // the cloud race: day, slightly hazy
  cloud: { az: 130, el: 35, sky: '#9a9a8a', ground: '#7a7a6a', hemi: 1.0, sun: '#e8d8b0', sunI: 2.0, fog: '#a8a8a0', fogNear: 30, fogFar: 400,
    skyTop: '#6a8ab8', skyHor: '#c8c8b8', sat: 0.95, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#e8d8b0', vig: 0.24, shadowExt: 18 },
  // the rubble field: pale overcast, low saturation
  rubble: { az: 140, el: 50, sky: '#b8b8b0', ground: '#8a8a80', hemi: 1.1, sun: '#e8e8e0', sunI: 1.8, fog: '#b0b0a8', fogNear: 30, fogFar: 400,
    skyTop: '#8a9ab0', skyHor: '#d0d0c8', sat: 0.9, waterDeep: '#5a6a7a', waterShal: '#8a9aaa', glint: '#e8e8e0', vig: 0.22, shadowExt: 18 },
  // the rescuers: overcast-warm day
  rescue: { az: 150, el: 45, sky: '#c0b8a8', ground: '#8a7a6a', hemi: 1.1, sun: '#f0d8a0', sunI: 2.0, fog: '#b8b0a0', fogNear: 30, fogFar: 400,
    skyTop: '#8a9ab0', skyHor: '#e0d0b0', sat: 0.95, waterDeep: '#5a6a7a', waterShal: '#8a9aaa', glint: '#f0d8a0', vig: 0.24, shadowExt: 18 },
  // the circus tent: warm lantern interior
  circus: { az: 150, el: 45, sky: '#5a4028', ground: '#4a3822', hemi: 1.0, sun: '#ffd8a0', sunI: 2.0, fog: '#7a5a3a', fogNear: 12, fogFar: 150,
    skyTop: '#4a3018', skyHor: '#a87a48', sat: 1.05, waterDeep: '#5a6a4a', waterShal: '#8a9a6a', glint: '#ffd8a0', vig: 0.26, shadowExt: 8 },
  // the cell door in the ruins: soft golden late light
  ruins: { az: 230, el: 20, sky: '#d8b890', ground: '#8a7a5a', hemi: 1.0, sun: '#ffd890', sunI: 2.2, fog: '#d8b890', fogNear: 30, fogFar: 400,
    skyTop: '#7a90c0', skyHor: '#f2d8a0', sat: 1.05, waterDeep: '#5a6a7a', waterShal: '#8a9aaa', glint: '#ffd890', vig: 0.26, shadowExt: 16 },
};
export const lightFor = (S, f) => {
  const L = { ...LIGHTS[S.light] };
  // the bar + corridor lanterns breathe (slow global brightness sway, ±3%)
  if (S.id === 'bar') L.hemi = 0.9 + 0.03 * Math.sin(f * 0.35 + 1);
  else if (S.id === 'corridor') L.hemi = 0.95 + 0.03 * Math.sin(f * 0.29 + 2);
  // the cell door's grating sliver: a slow cloud-passing pulse on the cool light
  else if (S.id === 'celldoor') L.sunI = 2.6 + 0.25 * Math.sin(f * 0.11 + 0.5);
  // the volcano shot darkens as the cloud blasts out (f560-678)
  else if (S.id === 'volcano') { const k = smooth(ramp(f, 560, 678)); L.hemi = 1.15 - 0.25 * k; L.sunI = 2.4 - 0.8 * k; }
  return L;
};

// ---------- cameras ----------
// World: the town (0,2,0, shots 1-2) + rubble (same station, shots 9, 12);
// the bar (30,2,0, shot 3); the corridor (60,2,0, shot 4); the cell (90,2,0, shot 5);
// the prison cutaway (120,2,0, shot 6); the volcano (0,2,60, shots 7-8);
// the rescue pile (60,2,60, shot 10); the circus tent (90,2,60, shot 11).
// Interiors are 3-walled sets (open to the south where the camera sits) with floors
// extending under the camera — the YWS interior pattern.
const CAMS = {
  // wide on Saint-Pierre: red roofs, harbour boats in the lower foreground, Pelée
  // looming behind with a thin plume. Round B: camera pulled back + lowered so
  // the harbour shows and the church tower (x11) reads at the right edge.
  town: [
    { f: 0, pos: [0, 7.5, 28], look: [3, 4.5, -6], fov: 58 },
    { f: 108, pos: [0, 7.2, 26.5], look: [3, 4.5, -6], fov: 57 },
  ],
  // steep high angle on the rooftops at dusk: the black shadow spreads across them.
  // Round B: camera centred (x 0) and look tilted down so the well reads in frame.
  roofs: [
    { f: 109, pos: [0, 22, 16], look: [0, 2, -4], fov: 55 },
    { f: 174, pos: [0, 21.5, 15.5], look: [0, 2, -4], fov: 54 },
  ],
  // medium in the night bar: Sylbaris stands still as the guard grips his arm;
  // the notice "LUDGER SYLBARIS, 27" hangs above the counter behind them.
  bar: [
    { f: 175, pos: [30, 3.8, 7], look: [30, 3.2, -1], fov: 50 },
    { f: 245, pos: [30, 3.75, 6.8], look: [30, 3.2, -1], fov: 49 },
  ],
  // side tracking along the corridor: computed from the walk in camAt (below) so
  // the camera stays glued to the walking pair.
  corridor: [
    { f: 246, pos: [54.2, 3.6, 7], look: [56.5, 3.2, 0], fov: 48 },
    { f: 324, pos: [57.1, 3.6, 7], look: [59.4, 3.2, 0], fov: 48 },
  ],
  // close-up on the iron cell door: the door fills the frame, the key turns.
  celldoor: [
    { f: 325, pos: [90, 3.6, 1.5], look: [90, 3.8, -4], fov: 40 },
    { f: 452, pos: [90, 3.55, 1.3], look: [90, 3.8, -4], fov: 38 },
  ],
  // wide side view of the half-buried prison: Pelée small on the far left, the
  // grating on the building's east face (right side, away from Pelée). Round B:
  // the camera looked northwest and showed the long south face — moved east so
  // the east face (door + grating) reads.
  prison: [
    { f: 453, pos: [132, 4.5, 7], look: [120, 3.4, -0.5], fov: 50 },
    { f: 527, pos: [131.8, 4.45, 6.8], look: [120, 3.4, -0.5], fov: 50 },
  ],
  // low angle, wide: Pelée's summit splits, the black cloud blasts sideways.
  // The "7:52 AM" signpost stands in the foreground at the foot of the volcano.
  // Round B: camera pulled back to z80 so the whole volcano + cloud read (it
  // sat inside the tiny house at (0.5,58) before).
  volcano: [
    { f: 528, pos: [0, 3.5, 80], look: [0, 18, 28], fov: 56 },
    { f: 678, pos: [0, 4, 79], look: [0, 17, 28], fov: 55 },
  ],
  // wide tracking, following the cloud as it races over the green slopes toward
  // the town; tiny houses flatten in its path. Computed from the cloud in camAt.
  // Round B: pulled back + up, looking at the cloud's lower edge so the slopes
  // + houses show (it looked straight up at a black ball before).
  cloud: [
    { f: 679, pos: [0, 10, 78], look: [0, 8, 52], fov: 58 },
    { f: 745, pos: [0, 10, 76], look: [0, 8, 50], fov: 57 },
  ],
  // steep high angle: Saint-Pierre flat grey rubble, one stone block standing.
  rubble: [
    { f: 746, pos: [0, 20, 14], look: [0, 2, 2], fov: 55 },
    { f: 822, pos: [0, 19.5, 13.5], look: [0, 2, 2], fov: 54 },
  ],
  // medium on the rubble pile: one rescuer cups his ear, another points down.
  // Round B: look shifted right so the digger (moved in to x62) stays in frame.
  rescue: [
    { f: 823, pos: [56, 4, 66], look: [60.5, 3, 60], fov: 50 },
    { f: 885, pos: [56.2, 3.95, 65.8], look: [60.5, 3, 60], fov: 49 },
  ],
  // medium-wide inside the striped tent: Sylbaris in a plain suit steps onto the
  // small stage; seated watchers in the foreground. Camera inside the tent.
  // Round B: camera off-axis (x86.5) so the central pole goes right-of-centre
  // and Sylbaris reads left of it (the pole hid him dead centre before).
  circus: [
    { f: 886, pos: [86.5, 4.8, 68], look: [90, 3.8, 55], fov: 50 },
    { f: 958, pos: [86.5, 4.75, 67.8], look: [90, 3.8, 55], fov: 49 },
  ],
  // close-up, slow push-in: the same stone cell door and grating, standing alone
  // in the ruins, soft light falling on it.
  ruins: [
    { f: 959, pos: [2, 3.4, 3.5], look: [2, 3.4, -2], fov: 40 },
    { f: 1049, pos: [2, 3.35, 3.2], look: [2, 3.4, -2], fov: 36 },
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
  // the image never stops moving. The moves are framing-safe (lateral arc + vertical
  // drift + a small look drift, no push-in on text/edge shots); the linear vertical
  // look drift is the main carrier (a sine sway alone has ~zero velocity at its
  // turning points), so the sway is kept small and the linear drift does the work.
  const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
  c.pos = [c.pos[0] + 0.18 * u, c.pos[1] - 0.12 * u + 0.05 * Math.sin((f - S.a) * 0.09), c.pos[2] - 0.1 * u];
  c.look = [c.look[0] + 0.05 * u, c.look[1] - 0.2 * u, c.look[2]];
  // the corridor camera tracks the walking pair exactly (computed from the same
  // walk() the actors use, so it can never drift off them). Round B: it sat
  // 7 m south of the pair, so they read small over 40% empty floor — round B
  // went to 3 m and they filled the frame (Sylbaris half-cut at the left edge);
  // round C: 4.5 m south, centred on the pair, so both read at ~55% height.
  if (S.id === 'corridor') {
    const wk = walk(f, 246, 1.1), midX = 56.5 + wk.dist - 0.4;
    c.pos = [midX, 3.5 - 0.12 * u + 0.05 * Math.sin((f - 246) * 0.09), 4.5 - 0.1 * u];
    c.look = [midX, 3.2 - 0.2 * u, -1.5];
    c.fov = 48;
  }
  // the cloud camera follows the cloud's leading edge (same cloudPos() worldAt uses).
  // Round B: it looked at the cloud's centre from below, so the frame was sky +
  // black ball — now it looks at the cloud's lower edge, so the slopes + houses
  // below read.
  if (S.id === 'cloud') {
    const cp = cloudPos(f);
    c.look = [cp[0], cp[1] - 10 - 0.2 * u, cp[2] - 4];
  }
  // impact kick: the kicker sting on "prison." (f1030)
  const kicks = [{ f: STING_F, a: 0.03 }];
  for (const k of kicks) { const d = f - k.f; if (d >= 0 && d < 7) { const s = (d % 2 ? -1 : 1) * k.a * (1 - d / 7); c.look = [c.look[0], c.look[1] + s * 3, c.look[2] + s * 2]; c.roll = (c.roll || 0) + s * 20; } }
  c.flash = 0;
  return c;
};

// ---------- lens ----------
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  switch (S.id) {
    case 'town': return { focus: dist(C.pos, [0, 4, 0]), cinf: 0 };
    case 'roofs': return { focus: dist(C.pos, [0, 4, 0]), cinf: 0 };
    case 'bar': return { focus: dist(C.pos, [30, 3.2, 0]), cinf: 8 };
    // round B: cinf 2 + focus on the walking pair (they are 3 m from the camera
    // now, so cinf 8 blurred them)
    case 'corridor': return { focus: dist(C.pos, [56.5 + walk(f, 246, 1.1).dist - 0.4, 3.4, 0]), cinf: 2 };
    case 'celldoor': return { focus: dist(C.pos, [90, 3.8, -4]), cinf: 12 };
    case 'prison': return { focus: dist(C.pos, [120, 3, 0]), cinf: 0 };
    case 'volcano': return { focus: dist(C.pos, [0, 20, 28]), cinf: 0 };
    case 'cloud': return { focus: dist(C.pos, [4, 12, 52]), cinf: 0 };
    case 'rubble': return { focus: dist(C.pos, [0, 2, 0]), cinf: 0 };
    case 'rescue': return { focus: dist(C.pos, [60, 3, 60]), cinf: 8 };
    // round B: cinf 0 — the watchers sit 7 m out and the stage 13 m out, so any
    // cinf blurred the foreground faces into giant blobs
    case 'circus': return { focus: dist(C.pos, [90, 3.6, 56]), cinf: 0 };
    case 'ruins': return { focus: dist(C.pos, [2, 3.4, -2]), cinf: 10 };
  }
  return { focus: 10, cinf: 0 };
};

// ---------- cloud path ----------
// The black cloud: erupts from the summit in shot 7 (grows + blasts sideways),
// races south over the slopes in shot 8. Shared by worldAt (placement) and camAt
// (the cloud camera follows its leading edge).
export const cloudPos = (f) => {
  if (f < 679) { const k = smooth(ramp(f, 528, 678)); return [lerp(0, 8, k), lerp(36, 28, k), lerp(22, 34, k)]; }
  const k = smooth(ramp(f, 679, 745)); return [lerp(8, 0, k), lerp(28, 10, k), lerp(34, 54, k)];
};
export const cloudScale = (f) => {
  if (f < 679) return lerp(0.25, 1.3, smooth(ramp(f, 528, 678)));
  // round B: 1.3→2.2 filled the whole frame with one black ball at 24 m
  return lerp(1.0, 1.6, smooth(ramp(f, 679, 745)));
};

// ---------- world state ----------
// Plain progress values consumed by worldState() in main.js.
export const worldAt = (f) => {
  const S = shotAt(f);
  // the black shadow spreads across the dusk rooftops (shot 2, from frame 0)
  const shadowK = smooth(ramp(f, 109, 174));
  // lantern flicker — fast and multi-frequency, so its derivative is never ~0
  const lanternK = 0.8 + 0.15 * Math.sin(f * 0.35) + 0.1 * Math.sin(f * 0.83 + 1.3);
  // the key turns in the cell-door lock (shot 5): a quarter-turn with a jiggle
  const keyK = smooth(ramp(f, 340, 420));
  const keyJig = 0.05 * Math.sin(f * 1.1) * (f >= 340 && f <= 420 ? 1 : 0);
  // the volcano summit splits open (shot 7)
  const splitK = smooth(ramp(f, 528, 580));
  // the black cloud: position + scale (shared helpers above)
  const cloudP = cloudPos(f), cloudS = cloudScale(f);
  // the tiny houses at the volcano's foot flatten as the cloud passes them
  // (shot 8): house i (z 50..58) flattens f690+i*12 .. f705+i*12
  const flatten = [0, 1, 2, 3, 4].map((i) => smooth(ramp(f, 690 + i * 12, 705 + i * 12)));
  // Sylbaris steps onto the circus stage (shot 11): walks f886-935, stands + bows
  const stepK = smooth(ramp(f, 886, 935));
  const bowK = smooth(ramp(f, 935, 958));
  // smoke wisps rising from the rubble (shot 9): two slow rising loops
  const wispK = ((f - 746) % 90) / 90;
  // the Pelée plume sways (shot 1) and the palm fronds sway (shots 1, 6)
  const swayK = Math.sin(f * 0.07);
  // id: worldState() in main.js gates several effects on S.id — worldAt MUST return it (YWS bug:
  // worldAt never returned id, so every S.id gate was dead while value-gated effects worked fine).
  return { id: shotAt(f).id, shadowK, lanternK, keyK, keyJig, splitK, cloudP, cloudS, flatten, stepK, bowK, wispK, swayK, helmet: false };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'roofs' ? '#c8b8d8' : S.light === 'bar' || S.light === 'corridor' ? '#ffd8b0' : S.light === 'circus' ? '#ffe0b0' : S.light === 'ruins' ? '#ffe0b0' : S.light === 'celldoor' ? '#d8d8e0' : '#ffffff';
  switch (S.id) {
    case 'town': {
      // townsfolk going about their business on a calm morning: five walkers
      // crossing the street in both directions, two chatting by the harbour.
      const walkers = [
        { o: 'townM', seed: 21, x0: -8, x1: 8, z: -1.5, sp: 0.9 },
        { o: 'townF', seed: 22, x0: 7, x1: -8, z: 0.8, sp: 0.8 },
        { o: 'townM2', seed: 23, x0: -4, x1: 9, z: 2.2, sp: 1.0 },
        { o: 'townF2', seed: 24, x0: 5, x1: -9, z: -2.8, sp: 0.85 },
        { o: 'townM', seed: 25, x0: -9, x1: 4, z: 1.5, sp: 0.95 },
      ];
      for (const w of walkers) {
        const wk = walk(f, 0, w.sp);
        const dir = Math.sign(w.x1 - w.x0);
        const x = w.x0 + dir * wk.dist;
        if (x < -12 || x > 12) continue;
        const id = idl(f, w.seed);
        out.push(R(T, w.o, { seed: w.seed, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, w.seed) },
          [x, DECK, w.z], { tint, flip: dir < 0 }));
      }
      // two townsfolk chatting by the harbour quay
      for (const [seed, o, x, z, yaw] of [[26, 'townF', 6, 9.5, 0.4], [27, 'townM2', 7, 9.8, -0.5]]) {
        const id = idl(f, seed);
        out.push(R(T, o, { seed, L: 'hang', R: 'hip', expr: 'neutral',
          headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK, z], { tint, yaw }));
      }
      break;
    }
    case 'roofs': {
      // nobody on screen: the dusk rooftops and the spreading shadow tell it.
      break;
    }
    case 'bar': {
      // Sylbaris stands still as the guard grips his arm; the bartender wipes a
      // glass behind the counter. The grip: the guard's right arm reaches to
      // Sylbaris's shoulder; Sylbaris is nervous, the guard stern.
      const id = idl(f, 31);
      out.push(R(T, 'sylbaris', { seed: 31, L: 'hang', R: 'hang', expr: 'nervous',
        headTilt: q(id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
        [29, DECK, 0], { tint }));
      const id2 = idl(f, 32);
      const grip = Math.sin(f * 0.3) > 0 ? 'reach' : 'hang';
      out.push(R(T, 'guard', { seed: 32, L: 'hang', R: grip, expr: 'stern',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, 32) },
        [30.2, DECK, 0.3], { tint, yaw: -0.4 }));
      // the bartender behind the counter, wiping a glass (arm waves, head turns)
      const id3 = idl(f, 33);
      out.push(R(T, 'townM2', { seed: 33, L: 'belly', R: f % 30 < 15 ? 'wave' : 'belly', expr: 'neutral',
        headTilt: q(id3.headTilt + 4 * Math.sin(f * 0.1), 1), bob: id3.bob, tilt: q(id3.tilt, 1), blink: blinkAt(f, 33) },
        [32.5, DECK, -4.2], { tint, yaw: 0.3 }));
      break;
    }
    case 'corridor': {
      // the guard leads Sylbaris east along the stone corridor by lantern light.
      // Both walk at 1.1 m/s from f246; the guard is 0.8 m ahead. The camera
      // tracks them (camAt computes from the same walk()).
      const wk = walk(f, 246, 1.1);
      const guardX = 56.5 + wk.dist, sylX = guardX - 0.8;
      const id = idl(f, 31);
      out.push(R(T, 'sylbaris', { seed: 31, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'nervous',
        headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
        [sylX, DECK, 0.4], { tint }));
      const id2 = idl(f, 32);
      out.push(R(T, 'guard', { seed: 32, walk: true, step: q((wk.phase + 0.5) % 1, 3), L: 'swing', R: 'swing', sw: q(Math.sin((wk.phase + 0.5) * Math.PI * 2) * 0.8, 2), expr: 'stern',
        headTilt: q(id2.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id2.bob, 3), tilt: q(id2.tilt, 1), blink: blinkAt(f, 32) },
        [guardX, DECK, -0.4], { tint }));
      break;
    }
    case 'celldoor': {
      // nobody on screen: the iron door, the turning key and the grating tell it.
      break;
    }
    case 'prison': {
      // nobody on screen: the half-buried prison and the volcano tell it.
      break;
    }
    case 'volcano': {
      // nobody on screen: the splitting summit and the blasting cloud tell it.
      break;
    }
    case 'cloud': {
      // nobody on screen: the racing cloud and the flattening houses tell it.
      break;
    }
    case 'rubble': {
      // nobody on screen: the flat grey rubble and the one standing stone block.
      break;
    }
    case 'rescue': {
      // three rescuers on the rubble pile. One cups a hand to his ear on "cries"
      // (f823+), another points down at the stones, the third digs.
      // the listener: hand to his ear, head tilted, listening hard
      const id = idl(f, 41);
      const listen = f >= 823;
      out.push(R(T, 'rescuer', { seed: 41, L: 'hang', R: listen ? 'cheek' : 'hang', expr: listen ? 'nervous' : 'neutral',
        headTilt: q((listen ? -8 : 0) + id.headTilt, 1), bob: id.bob, tilt: q(id.tilt, 1), blink: blinkAt(f, 41) },
        [58.8, 3.4, 60.5], { tint, ground: 3.4 }));
      // the pointer: arm rises to point down at the stones on "from the rubble."
      const id2 = idl(f, 42);
      const pointK = ramp(f, 829, 848);
      out.push(R(T, 'rescuer2', { seed: 42, L: 'hang', R: pointK > 0.5 ? 'point' : 'hang', expr: 'stern',
        headTilt: q(id2.headTilt, 1), bob: id2.bob, tilt: q(id2.tilt + 3 * pointK, 1), blink: blinkAt(f, 42) },
        [60.5, 3.4, 59.8], { tint, ground: 3.4, yaw: 0.3 }));
      // the digger: arms alternate lift/reach as he digs at the stones
      // (round B: moved in from x61.5 — he was half-cut at the frame's right edge)
      const id3 = idl(f, 43);
      const dig = Math.sin(f * 0.4) > 0;
      out.push(R(T, 'rescuer3', { seed: 43, L: dig ? 'lift' : 'reach', R: dig ? 'hang' : 'lift', expr: 'neutral',
        headTilt: q(id3.headTilt, 1), bob: q(id3.bob + 0.03 * Math.sin(f * 0.4), 3), tilt: q(id3.tilt + 4 * Math.sin(f * 0.4), 1), blink: blinkAt(f, 43) },
        [62, 3.4, 60.5], { tint, ground: 3.4, yaw: -0.4 }));
      break;
    }
    case 'circus': {
      // Sylbaris in a plain suit steps onto the small stage (f900-935), then
      // stands and bows. Six watchers sit on the benches, watching.
      const id = idl(f, 31);
      const sx = 90, sz = lerp(57.5, 55.8, W.stepK), sy = lerp(DECK, 2.9, W.stepK);
      if (W.stepK < 1) {
        const wk = walk(f, 886, 1.04); // 1.7 m in 49 f at 1.04 m/s — legs match the travel
        out.push(R(T, 'sylbarisSuit', { seed: 31, walk: true, step: q(wk.phase, 3), L: 'swing', R: 'swing', sw: q(Math.sin(wk.phase * Math.PI * 2) * 0.8, 2), expr: 'calm',
          headTilt: q(id.headTilt, 1), bob: q(0.04 * Math.cos(4 * Math.PI * wk.phase) + id.bob, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 31) },
          [sx, sy, sz], { tint, ground: sy }));
      } else {
        out.push(R(T, 'sylbarisSuit', { seed: 31, L: 'hang', R: 'hang', expr: 'relief',
          headTilt: q(id.headTilt + 6 * W.bowK, 1), bob: id.bob, tilt: q(id.tilt + 8 * W.bowK, 1), blink: blinkAt(f, 31) },
          [sx, sy, sz], { tint, ground: sy }));
      }
      // four watchers on the bench, leaning in, a couple clapping (round B: six
      // at z63.5 sat 3 m from the camera and filled the frame edges as giant
      // blurs — four at z61, inside the camera's field of view)
      const watchers = [
        { o: 'townF', seed: 51, x: 87, z: 61 }, { o: 'townM', seed: 52, x: 88, z: 61 },
        { o: 'townF2', seed: 53, x: 89, z: 61 }, { o: 'townM2', seed: 54, x: 90, z: 61 },
      ];
      for (const w of watchers) {
        const idi = idl(f, w.seed);
        const clap = (w.seed % 2 === 0) && f >= 935;
        out.push(R(T, w.o, { seed: w.seed, L: clap ? 'belly' : 'hang', R: clap ? (Math.sin(f * 0.5) > 0 ? 'belly' : 'up') : 'hang',
          expr: clap ? 'smile' : 'neutral', headTilt: q(idi.headTilt, 1), bob: idi.bob, tilt: q(idi.tilt, 1), blink: blinkAt(f, w.seed) },
          [w.x, DECK, w.z], { tint }));
      }
      break;
    }
    case 'ruins': {
      // nobody on screen: the cell door standing alone in the ruins tells it.
      break;
    }
  }
  return out;
};

// ---------- 2D effects ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [];
  // NO dust motes (Percy round A/B: fxDust reads as white clouds).
  if (S.id === 'volcano' && f >= 560) {
    // embers rising from the splitting summit
    for (let i = 0; i < 5; i++) {
      const t = ((f - 560 + i * 17) % 60) / 60;
      out.push(FX('ember' + i + '-' + Math.floor(t * 8), (p) => T.fxSparks(p, t),
        [-1.5 + i * 0.8, 34 + t * 8, 24 + Math.sin(i * 2.1) * 1.5], 0.5));
    }
  }
  if (S.id === 'ruins') {
    // a single leaf drifts down past the door in the ruins
    const fall = ((f - 959) % 90) / 90;
    out.push(FX('leaf-' + Math.floor(fall * 8), (p) => T.fxLeaf(p, '#c98a3a'),
      [3.5 + Math.sin(f * 0.05) * 0.4, 7 - fall * 5, -1], 0.5));
  }
  return out;
};
