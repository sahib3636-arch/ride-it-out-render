// Shot plan for "SS Eastland / Captain Harry Pedersen" — timed to voice.wav
// (37.72 s, 1132 frames). Voice: Gemini TTS, voice Zeno, model gemini-3.8-flash-tts,
// one take. 79 words, ~126 wpm. DO NOT speed the voice up; the shots are built
// to the full 37.72 s. Timing: whisper_words.json (Whisper word timestamps).
// Word frames (Whisper, exact): "On" f0-4 | "Saturday," f4-13 | "24" f23-26 |
// "July" f26-41 | "1915," f41-66 | "the" f88-92 | "steamer" f92-104 |
// "Eastland," f104-124 | "capsized" f131-146 | "in" f146-152 | "Chicago," f152-161 |
// "still" f173-179 | "tied" f179-189 | "to" f189-194 | "her" f194-197 |
// "dock." f197-203 | "About" f229-233 | "2" f233-244 | ",500" f244-254 |
// "Western" f254-273 | "electric" f273-283 | "employees" f283-297 | "and" f297-307 |
// "families" f307-318 | "boarded" f318-328 | "for" f328-335 | "a" f335-337 |
// "picnic," f337-346 | "but" f364-370 | "the" f370-373 | "275" f373-386 |
// "-foot" f386-415 | "ship" f415-422 | "was" f422-429 | "top" f429-438 |
// "-heavy," f438-446 | "11" f463-468 | "lifeboats," f468-485 | "37" f494-502 |
// "rafts," f502-526 | "15" f532-542 | "to" f542-547 | "20" f547-556 |
// "tons" f556-568 | "of" f568-579 | "added" f579-587 | "concrete." f587-596 |
// "At" f622-634 | "about" f634-638 | "7" f638-647 | ".30" f647-656 | "a" f656-661 |
// ".m.," f661-677 | "she" f677-681 | "rolled" f681-688 | "on" f688-698 |
// "to" f698-701 | "her" f701-704 | "side," f704-715 | "844" f733-748 |
// "people" f748-776 | "died," f776-788 | "many" f800-805 | "trapped" f805-812 |
// "below." f812-826 | "Captain" f844-860 | "Harry" f860-867 | "Peterson" f867-881
// (Whisper mis-hears Pedersen) | "walked" f881-890 | "across" f890-902 |
// "the" f902-908 | "hull" f908-914 | "to" f914-920 | "safety." f920-927 |
// "Nobody" f951-955 | "was" f955-963 | "punished." f963-971 | "The" f994 |
// "ship" f994-1000 | "became" f1000-1008 | "USS" f1008-1022 |
// "Willamette," f1022-1045 (Whisper mis-hears Wilmette) | "a" f1054-1057 |
// "Navy" f1057-1061 | "gunboat" f1061-1079 | "until" f1079-1085 |
// "1946." f1085-1114 | tail 1115-1131 (0.57 s hold on the Wilmette).
// Cuts are at word starts, never mid-word. Every shot >= 60 f (min 68 f, S9).
// Deviations from the Arena 30 s list (see PLAN.md): S1/S2 split at "in" (f146);
// S7/S8 cut at "side," (f704); S8/S9 cut at "died," (f776); S10/S11 cut at
// "safety." (f920). Shot 7's clock is a diegetic clock on a wharf post.
// NOTE: steep high angles (~47 deg down), never true top-down: cards are vertical
// billboards and vanish edge-on from directly above (YWS table-shot lesson).
// Characters are flat 2D stick figures (bean head, dot eyes, thick outline) in a
// painted 3D world — Pedersen in a 1915 navy captain's uniform + peaked cap,
// grey moustache and grey hair; sailors in white caps (oscar). All named
// persons deceased (fact pack, living-person check 7 Dec 2026).
// Stations (world coords, DECK=2): the river + wharf + Eastland (origin, ship
// along x -16..16 at z 0, waterline y 1.5); the cutaway at (-100, DECK, 0);
// the stairwell interior at (60, DECK, -30); the courtroom at (-60, DECK, -30).
import { idle, blinkAt, q, walk } from './motion.js';

export const FPS = 30, TOTAL = 1132, DECK = 2;
export const SHOTS = [
  { id: 'river', a: 0, b: 145, light: 'morning', drift: 1 },
  { id: 'rope', a: 146, b: 228, light: 'morning', drift: 0.4 },
  { id: 'walkers', a: 229, b: 363, light: 'morning', drift: 1 },
  { id: 'deck', a: 364, b: 462, light: 'morning', drift: 1 },
  { id: 'lifeboats', a: 463, b: 531, light: 'morning', drift: 0.5 },
  { id: 'cutaway', a: 532, b: 621, light: 'cutaway', drift: 0.5 },
  { id: 'roll', a: 622, b: 703, light: 'morning', drift: 1 },
  { id: 'topdown', a: 704, b: 775, light: 'morning', drift: 0.5 },
  { id: 'stairwell', a: 776, b: 843, light: 'stairwell', drift: 0.4 },
  { id: 'captain', a: 844, b: 919, light: 'morning', drift: 1 },
  { id: 'bench', a: 920, b: 993, light: 'court', drift: 0.4 },
  { id: 'wilmette', a: 994, b: 1131, light: 'morning', drift: 1 },
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const idl = (f, seed) => { const o = idle(f, seed); return { bob: q(o.bob, 3), tilt: q(o.tilt, 1), headTilt: q(o.headTilt, 1) }; };

export const STING_F = 1114; // the kicker lands on "1946." — a quiet hold on the Wilmette
export const JAM_F = STING_F;

// ---------- lights ----------
export const LIGHTS = {
  // bright July morning over the Chicago River
  morning: { az: 200, el: 50, sky: '#7ab0d8', ground: '#8a7a5a', hemi: 1.8, sun: '#fff0c8', sunI: 2.0, fog: '#a8c8d8', fogNear: 40, fogFar: 300,
    skyTop: '#4a90c8', skyHor: '#c8e0e8', sat: 1.05, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.22, shadowExt: 60 },
  // neutral bright light for the cutaway diagram
  cutaway: { az: 200, el: 55, sky: '#8ab0d8', ground: '#9a8a6a', hemi: 1.9, sun: '#fff0c8', sunI: 2.0, fog: '#b8c8d8', fogNear: 40, fogFar: 300,
    skyTop: '#5a90c8', skyHor: '#d8e8e8', sat: 1.0, waterDeep: '#2a5a78', waterShal: '#5a9ab8', glint: '#e8f8ff', vig: 0.22, shadowExt: 60 },
  // dark stairwell interior, lit by one dim lamp + the bright doorway above
  stairwell: { az: 140, el: 45, sky: '#241c18', ground: '#2a2018', hemi: 1.1, sun: '#ffb060', sunI: 1.3, fog: '#3a2c20', fogNear: 6, fogFar: 40,
    skyTop: '#181210', skyHor: '#4a3828', sat: 1.0, waterDeep: '#1e2832', waterShal: '#3a4a58', glint: '#ffb060', vig: 0.3, shadowExt: 10 },
  // warm wood-panelled courtroom
  court: { az: 140, el: 50, sky: '#4a4038', ground: '#3a3028', hemi: 1.3, sun: '#ffe0b0', sunI: 1.6, fog: '#5a4a3a', fogNear: 8, fogFar: 60,
    skyTop: '#2a241e', skyHor: '#6a5a48', sat: 1.0, waterDeep: '#2a4a44', waterShal: '#4a7a6a', glint: '#ffe0b0', vig: 0.28, shadowExt: 12 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- progress values ----------
// rollK: the Eastland rolls to port (top away from the wharf). FIX ROUND
// (round E): the roll started too late — at f680 (42% through the old
// f655-715 ramp) the ship still read as upright from the south-west camera
// (f690/f700/f710 verification frames). The roll now starts at f640, as
// "7:30 a.m." is spoken, so the mid-shot frame shows a strong list, and
// the S7 camera moved west so the lean reads sideways, not foreshortened.
// sprayK: water spray / foam around the hull, follows the roll (starts
// with it now, f655, so spray is visible at the waterline mid-roll).
// walkX: the wharf walkers travel +x toward the gangplank (f229-363). capX:
// Pedersen walks -x across the exposed hull side (f844-919).
export const rollK = (f) => smooth(ramp(f, 640, 715));
export const sprayK = (f) => smooth(ramp(f, 655, 720));
export const walkX = (f) => lerp(-20, -13.7, ramp(f, 229, 363));
export const walkersWalk = (f) => walk(f, 229, 1.4, 0.8);
export const capX = (f) => lerp(-6, -9, ramp(f, 844, 919));
export const capWalk = (f) => walk(f, 844, 1.1, 0.8);

// ---------- cameras ----------
// Framing rule: horizontal half-width = d * tan(hfov/2), hfov = 2*atan(tan(vfov/2)*0.5625).
const CAMS = {
  river: [
    { f: 0, pos: [0, 7.5, 56], look: [0, 4, -10], fov: 58 },
    { f: 145, pos: [0, 7.4, 55.9], look: [0, 4, -10], fov: 57 },
  ],
  // close on the mooring rope around the dock post, hull + portholes behind.
  // Centred on the post at (4, 2.9, 8.5) (round A: the post was out of frame
  // left; round B: the rope circled a post that did not exist — now built).
  rope: [
    { f: 146, pos: [5.2, 3.6, 12.5], look: [4.0, 3.1, 6.0], fov: 44 },
    { f: 228, pos: [5.2, 3.55, 12.4], look: [4.0, 3.1, 6.0], fov: 43 },
  ],
  // tracking three-quarter from the south-east: the camera rides with the
  // walkers — computed from walkX in camAt (the static keys would lag the
  // linear walkX under smootherstep). FIX ROUND (round E): the old side-on
  // camera + two straight rows read as a posed lineup; the three-quarter
  // angle + the staggered restage (see actorsAt) read as a crowd walking.
  // FIX ROUND (round E2): closer + lower (z 23 -> 20, y 4.3 -> 3.9) so the
  // ~35% empty water at the bottom shrinks to ~16% and the figures fill
  // more of the frame. fov stays 58 so the end figures keep their margin.
  walkers: [
    { f: 229, pos: [-15, 3.9, 20], look: [-16.6, 2.7, 11], fov: 58 },
    { f: 363, pos: [-8.7, 3.9, 20], look: [-10.3, 2.7, 11], fov: 58 },
  ],
  // high-angle wide over the midship well deck, packed with waving picnickers.
  // From the south-east, over the water between ship and wharf (round B: the
  // east camera looked along the ship and the 5x5 grid read as a single file).
  // FIX ROUND (round E): look shifted east + fov widened — two figures were
  // cut at the right edge, and a wave-crest plane poked a blue triangle into
  // the top-left corner (the crests are foam now, see world_east.inc).
  // FIX ROUND (round E2): shifted 1 m west (camera + look) — the east column
  // of the 5x5 grid was still cut at the right edge in f0413.
  // FIX ROUND (round E3): shifted 1 m further west — one figure (the red
  // sliver at the right edge) was still cut in f0413 (round E2).
  deck: [
    { f: 364, pos: [7, 15.5, 7], look: [-2.5, 3.5, 0.5], fov: 54 },
    { f: 462, pos: [7, 15.4, 6.9], look: [-2.5, 3.5, 0.5], fov: 53 },
  ],
  // medium on the boat deck: lifeboats on davits + stacks of round rafts.
  // FIX ROUND (round E): pulled in close (the old camera left the boats
  // small and the water/sky bands large) — two or three big boats + raft
  // stacks now fill the frame, and the rebuilt boats (pointed bow, open
  // interior, thwarts, davits) read as boats, not white boxes.
  // FIX ROUND (round E2): look dropped to the boats' height (y 6 -> 5) so
  // the boats sit higher in the frame and the top water band shrinks ~36%
  // -> ~23%; fov 48 -> 46.
  lifeboats: [
    { f: 463, pos: [7, 10.5, 10], look: [4, 5, 0.5], fov: 46 },
    { f: 531, pos: [7, 10.4, 9.9], look: [4, 5, 0.5], fov: 45 },
  ],
  // side-on on the cutaway diagram ship. FIX ROUND (round E): the old
  // head-on camera at z 46 left the ship a thin band with ~45% empty beige
  // foreground, and the slabs hid behind the hull's bottom plate. Now a
  // three-quarter view from the south-east (27 deg off the open side) so the
  // camera looks INTO the dining room, the slabs are tall and proud of the
  // bottom plate, and a plank yard + props fill the foreground.
  // FIX ROUND (round E2): closer + lower still (z 38 -> 22, y 7.5 -> 5.5,
  // fov 52 -> 46) so the ship fills ~40% of the height and the yard band
  // shrinks; near-foreground yard props (see world_east.inc) fill the rest.
  // FIX ROUND (round E3): the E2 camera was TOO close — the funnels were cut
  // at the top and the boats/rafts on the roof were out of frame, and the
  // yard was still ~45% empty beige. Back to ~38 m (z 34, y 7, fov 50) so
  // the whole ship (funnels + roof boats) fits, and the yard is filled with
  // a second row of near props + a ladder (see world_east.inc).
  cutaway: [
    { f: 532, pos: [-84, 7, 34], look: [-101, 4.6, 0], fov: 50 },
    { f: 621, pos: [-84, 6.9, 33.9], look: [-101, 4.6, 0], fov: 49 },
  ],
  // wide low angle from the wharf as the ship rolls. FIX ROUND (round E):
  // the old south-west camera foreshortened the roll into invisibility
  // (f690/f700/f710 verification: at 67 deg roll the ship read as a thin
  // black line, funnels hidden behind the deckhouse). Now from the west,
  // looking east along the ship, so the funnels lean sideways in the image
  // and the roll reads. The roll also starts earlier (f640, see rollK).
  // FIX ROUND (round E2): closer + higher (z 44 -> 30, y 5 -> 9) and looking
  // down at the waterline, so the ~40% empty water at the bottom shrinks to
  // ~30% and the wharf + clock + figures fill the lower frame; look shifted
  // east (x 0 -> 3) so the easternmost wharf figure stays in frame.
  // FIX ROUND (round E3): look east again (x 3 -> 5) — the figure at x 6
  // was still cut at the right edge in f0680/f0690 (round E2).
  roll: [
    { f: 622, pos: [-28, 9, 30], look: [5, 3, 0], fov: 56 },
    { f: 703, pos: [-28, 8.9, 29.9], look: [5, 3, 0], fov: 56 },
  ],
  // steep high angle over the overturned hull. FIX ROUND (round E): the old
  // high south camera made the rolled ship project as UPRIGHT — the funnels
  // point north and read as vertical from the south, the deckhouse sits
  // "on top". Now from the south-east, so the funnels lie flat and diagonal,
  // the hull bottom faces up with the red waterline stripe, and the
  // deckhouses lie on their side to the north.
  // FIX ROUND (round E2): pulled in a little (36,30,40 -> 32,26,36, fov
  // 56 -> 54) so the ship + wharf fill more and the empty water bands top
  // and bottom shrink; the rowboat stays in the lower-left foreground.
  topdown: [
    { f: 704, pos: [32, 26, 36], look: [0, 2, 0], fov: 54 },
    { f: 775, pos: [32, 25.9, 35.9], look: [0, 2, 0], fov: 53 },
  ],
  // inside the stairwell, low, looking up the stairs toward the light.
  // Pulled back to the south wall so the stairs do not fill the whole frame
  // (round A: the camera sat inside the stair run). FIX ROUND (round E):
  // camera raised a little + a hanging lamp and ceiling pipes dress the
  // empty ceiling band, and the dust motes are smaller/dimmer/lower so they
  // stop reading as stray squares on the ceiling.
  stairwell: [
    { f: 776, pos: [60, 3.1, -26.4], look: [60, 4.5, -33.5], fov: 54 },
    { f: 843, pos: [60, 3.05, -26.5], look: [60, 4.5, -33.5], fov: 53 },
  ],
  // tracking low side-on: the camera rides with Pedersen — computed from capX
  // in camAt. East of him, looking west, so he sits right of centre and walks
  // left into the open half (round A: he was left of centre, walking out).
  captain: [
    { f: 844, pos: [-4, 4.2, 9], look: [-7, 3.15, 0.7], fov: 50 },
    { f: 919, pos: [-7, 4.2, 9], look: [-10, 3.15, 0.7], fov: 50 },
  ],
  // close-up on the empty judge's bench, higher and looking down so the bench
  // TOP (gavel + papers) reads (round A: the level camera showed only a strip).
  // FIX ROUND (round E): camera lowered a little + a framed portrait above
  // the chair fills the empty wall band, and the chair is rebuilt light
  // (it read as a dark panel).
  bench: [
    { f: 920, pos: [-60.2, 4.5, -29.0], look: [-60.2, 3.3, -33.2], fov: 44 },
    { f: 993, pos: [-60.2, 4.45, -29.1], look: [-60.2, 3.3, -33.2], fov: 43 },
  ],
  // wide eye-level on the Wilmette, slow push-in (mirrors shot 1).
  // FIX ROUND (round E): pulled in a little (same ~45% empty water as S1);
  // the new foreground rowboat, buoys and foam streaks break it up.
  wilmette: [
    { f: 994, pos: [0, 7.5, 56], look: [0, 4, -10], fov: 58 },
    { f: 1131, pos: [0, 6.8, 52], look: [0, 4, -10], fov: 57 },
  ],
};
export const camAt = (f) => {
  const S = shotAt(f);
  // the walkers camera rides the walkers exactly (walkX is linear; the
  // smootherstep keys would lag it and push the group out of frame).
  // Three-quarter from the south-east (round E): the camera sits east of the
  // group's centre, so the walkers are seen at an angle, not head-on.
  if (S.id === 'walkers') {
    const wx = walkX(f);
    const c0 = { pos: [wx + 5, 3.9, 20], look: [wx + 3.4, 2.7, 11], fov: 58, roll: 0 };
    const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
    c0.pos = [c0.pos[0] + 0.18 * u, c0.pos[1] - 0.12 * u + 0.05 * Math.sin((f - S.a) * 0.09), c0.pos[2] - 0.1 * u];
    c0.look = [c0.look[0] + 0.05 * u, c0.look[1] - 0.2 * u, c0.look[2]];
    c0.flash = 0;
    return c0;
  }
  // the captain camera rides Pedersen exactly (east of him, looking west)
  if (S.id === 'captain') {
    const cx = capX(f);
    const c0 = { pos: [cx + 2, 4.2, 9.0], look: [cx - 1.0, 3.15, 0.7], fov: 50, roll: 0 };
    const u = clamp((f - S.a) / Math.max(1, S.b - S.a));
    c0.pos = [c0.pos[0] + 0.18 * u, c0.pos[1] - 0.12 * u + 0.05 * Math.sin((f - S.a) * 0.09), c0.pos[2] - 0.1 * u];
    c0.look = [c0.look[0] + 0.05 * u, c0.look[1] - 0.2 * u, c0.look[2]];
    c0.flash = 0;
    return c0;
  }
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
    case 'river': return { focus: dist(C.pos, [0, 4, 0]), cinf: 0 };
    case 'rope': return { focus: dist(C.pos, [4, 2.8, 8]), cinf: 8 };
    case 'walkers': return { focus: dist(C.pos, [walkX(f) + 3.4, 2.7, 11]), cinf: 6 };
    case 'deck': return { focus: dist(C.pos, [0, 3.5, 0]), cinf: 0 };
    case 'lifeboats': return { focus: dist(C.pos, [4, 5.0, 0.5]), cinf: 8 };
    case 'cutaway': return { focus: dist(C.pos, [-101, 4.6, 0]), cinf: 0 };
    case 'roll': return { focus: dist(C.pos, [5, 3, 0]), cinf: 0 };
    case 'topdown': return { focus: dist(C.pos, [0, 2, 0]), cinf: 0 };
    case 'stairwell': return { focus: dist(C.pos, [60, 4.5, -31]), cinf: 8 };
    case 'captain': return { focus: dist(C.pos, [capX(f), 3.15, 0.85]), cinf: 8 };
    case 'bench': return { focus: dist(C.pos, [-60, 3.3, -33]), cinf: 10 };
    case 'wilmette': return { focus: dist(C.pos, [0, 4, 0]), cinf: 0 };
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
  return { id: shotAt(f).id, light: S.light,
    rollK: S.id === 'roll' ? rollK(f) : (S.id === 'topdown' || S.id === 'captain' ? 1 : 0),
    // rollA: -1.4 rad (80 deg, fully on her side) except the captain shot,
    // where -1.22 rad (70 deg) leaves the exposed side face readable as a
    // surface from the low tracking camera (round A fix).
    rollA: S.id === 'captain' ? -1.22 : -1.4,
    sprayK: S.id === 'roll' ? sprayK(f) : (S.id === 'topdown' || S.id === 'captain' ? 0.6 : 0),
    walkX: walkX(f), walkersWalk: walkersWalk(f),
    capX: capX(f), capWalk: capWalk(f),
    foamK: Math.sin(f * 0.15), waveK: Math.sin(f * 0.2),
    flickerK, shimmerK, swayK };
};

// ---------- actors (2D cards) ----------
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, who, o), x: pos[0], y: pos[1], z: pos[2], ...extra });

export const actorsAt = (f, T) => {
  const S = shotAt(f), W = worldAt(f), out = [];
  const tint = S.light === 'morning' ? '#fff0c8' : S.light === 'cutaway' ? '#ffffff' : S.light === 'stairwell' ? '#ffb060' : '#ffe0b0';
  switch (S.id) {
    case 'walkers': {
      // Fourteen workers + families walk the wharf toward the gangplank (x -10).
      // FIX ROUND (round E): the old two straight rows read as a posed lineup
      // facing the camera. Now the figures are staggered in x AND z (no straight
      // row), several are drawn in profile (opts.profile — the card still faces
      // the camera, the figure faces +x, the walking direction, with a profile
      // walk cycle), several carry wicker picnic baskets (opts.basket), and the
      // facing varies (a.yaw). The camera rides three-quarter from the
      // south-east (see camAt). [who, seed, dx, dz, yaw, profile, basket, armL, s]
      const w = W.walkersWalk;
      const walkers = [
        ['worker', 11, 1.1, 13.8, 0.35, false, true, 'belly', 1],
        ['townM', 12, 1.8, 12.7, 0.5, true, false, 'swing', 1],
        ['townF', 13, 2.6, 13.5, 0, true, false, 'swing', 1],
        ['child', 14, 3.2, 12.9, -0.3, false, false, 'swing', 0.7],
        ['crowdM', 15, 3.9, 13.9, 0.4, true, true, 'belly', 1],
        ['townM2', 16, 4.6, 12.8, 0, false, false, 'swing', 1],
        ['family', 17, 5.3, 13.6, 0.3, true, false, 'swing', 1],
        ['townF2', 21, 1.3, 11.2, -0.35, false, true, 'belly', 1],
        ['crowdM2', 22, 2.1, 10.7, 0.45, true, false, 'swing', 1],
        ['worker', 23, 2.9, 11.6, 0, false, true, 'belly', 1],
        ['townF', 24, 3.7, 10.8, -0.3, true, false, 'swing', 1],
        ['crowdF2', 25, 4.4, 11.4, 0.35, false, true, 'belly', 1],
        ['child', 26, 5.0, 10.9, 0, false, false, 'swing', 0.7],
        ['crowdF', 27, 5.8, 11.8, -0.4, false, true, 'belly', 1],
      ];
      walkers.forEach(([who, seed, dx, dz, yaw, profile, basket, armL, s], i) => {
        const id2 = idl(f, seed);
        // profileFront ignores opts.bob, so the bob goes on the position for
        // profile figures and in opts for front-facing ones (as before).
        const bob = q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3);
        out.push(R(T, who, { seed, walk: true, step: q(w.phase + i * 0.13, 3), lift: 55,
          L: armL, R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'calm',
          profile, basket,
          headTilt: q(id2.headTilt - 4, 1), bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [W.walkX + dx, DECK + 0.3 + (profile ? bob : 0), dz], { tint, s, yaw }));
      });
      break;
    }
    case 'deck': {
      // Twenty-five picnickers pack the midship well deck (x -4..4, z -1.8..1.8)
      // in a 5x5 grid, waving. The fore/aft decks are under the high-angle
      // camera and out of frame, so the whole crowd stands in the well deck.
      const spots = [];
      const gridWho = ['worker', 'townF', 'townM', 'crowdF', 'child', 'townM2', 'crowdM', 'townF2', 'family', 'worker', 'crowdM2', 'townF', 'child', 'townM', 'crowdF2', 'townF2', 'worker', 'crowdM', 'townM2', 'family', 'child', 'townF', 'crowdF', 'townM', 'worker'];
      let gi = 0;
      for (let gx = -3.5; gx <= 3.5; gx += 1.75) for (let gz = -1.8; gz <= 1.8; gz += 0.9) {
        spots.push([gx, gz, gridWho[gi % gridWho.length], 31 + gi]); gi++;
      }
      spots.forEach(([x, z, who, seed], i) => {
        const id2 = idl(f, seed);
        const waving = i % 3 !== 2;
        out.push(R(T, who, { seed, L: 'hang', R: waving ? 'wave' : 'hang', wv: q(Math.sin(f * 0.3 + seed) * 1.2, 2), expr: 'calm',
          headTilt: q(id2.headTilt - 4, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK + 1.5, z], { tint, s: who === 'child' ? 0.7 : 1 }));
      });
      break;
    }
    case 'roll': {
      // Three tiny figures on the wharf react as the ship rolls.
      [[-6, 'townM', 61], [0, 'townF', 62], [6, 'crowdM', 63]].forEach(([x, who, seed]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'upHand', expr: 'shock',
          headTilt: q(id2.headTilt - 8, 1), bob: id2.bob, tilt: q(id2.tilt + 4, 1), blink: blinkAt(f, seed) },
          [x, DECK + 0.3, 12], { tint }));
      });
      break;
    }
    case 'topdown': {
      // Four tiny figures stand on the wharf, looking at the overturned hull.
      [[-8, 'townM', 71], [-2, 'townF', 72], [4, 'crowdM', 73], [9, 'worker', 74]].forEach(([x, who, seed]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr: 'shock',
          headTilt: q(id2.headTilt - 6, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK + 0.3, 12], { tint }));
      });
      break;
    }
    case 'captain': {
      // Captain Pedersen walks across the exposed side of the hull, away from
      // the camera. At the captain shot's -70 deg roll the exposed side face
      // sits at world y ~3.15, z ~0.85 (ship settles to y 0.8; see PLAN.md).
      // He walks -x.
      const w = W.capWalk;
      const id = idl(f, 81);
      out.push(R(T, 'pedersen', { seed: 81, walk: true, step: q(w.phase, 3), lift: 55,
        L: 'swing', R: 'swing', sw: q(Math.sin(w.phase * Math.PI * 2) * 0.6, 2), expr: 'stern',
        headTilt: q(id.headTilt - 4, 1), bob: q(Math.abs(Math.sin(w.phase * Math.PI * 2)) * 0.05, 3), tilt: q(id.tilt, 1), blink: blinkAt(f, 81) },
        [W.capX, 3.15, 0.85], { tint, blob: false }));
      break;
    }
    case 'wilmette': {
      // Nine sailors in white caps lined up on the Wilmette's well deck and
      // fore/aft decks — clear of the deckhouses (round A: the old spots
      // stood inside the deckhouses and were invisible) — plus one officer.
      const spots = [[-3.5, 'oscar', 91], [-2, 'oscar', 92], [-0.5, 'oscar', 93], [1, 'oscar', 94], [2.5, 'oscar', 95], [13, 'oscar', 96], [14.5, 'oscar', 97], [-13, 'oscar', 98], [-14.5, 'oscar', 99]];
      spots.forEach(([x, who, seed]) => {
        const id2 = idl(f, seed);
        out.push(R(T, who, { seed, L: 'hang', R: 'hang', expr: 'calm',
          headTilt: q(id2.headTilt - 4, 1), bob: id2.bob, tilt: q(id2.tilt, 1), blink: blinkAt(f, seed) },
          [x, DECK + 1.5, 0.5], { tint }));
      });
      const id3 = idl(f, 100);
      out.push(R(T, 'officer', { seed: 100, L: 'hang', R: 'hang', expr: 'calm',
        headTilt: q(id3.headTilt - 4, 1), bob: id3.bob, tilt: q(id3.tilt, 1), blink: blinkAt(f, 100) },
        [12.5, DECK + 1.5, 0.5], { tint }));
      break;
    }
    default:
      break;
  }
  return out;
};

// ---------- 2D effects ----------
export const fxAt = (f, T) => {
  // No fx cards: water, foam, spray and smoke are 3D in worldState.
  return [];
};
