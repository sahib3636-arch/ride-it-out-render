# PLAN.md — SS Sultana / Captain J. Cass Mason, the boat that carried too many
Voice: Zeno, gemini-3.8-flash-tts, 35.43 s, 79 words, ~134 wpm, −14.00 LUFS (voice.wav measured by parent run).
Total frames = 1063 (round(35.43×30)), f0000–f1062. NEVER speed up the VO; shots built to the real VO.
Script: ~/workspace/ride-it-out/shorts/sultana/script.md (gate PASS, 79 words).
Fact pack: ~/workspace/ride-it-out/shorts/sultana-fact-pack-2026-12-06.md (approved facts only).
Whisper: ~/workspace/ride-it-out/shorts/sultana/whisper_words.json (83 tokens, all in order) — ground truth.

## Timing (Whisper word timestamps — exact)
S1 0–85 "At about 2 a.m. on 27 April 1865," |
S2 110–164 "the steamboat Sultana exploded." |
S3 194–326 "More than 2,100 Union soldiers freed from prison camps crowded a boat" |
S4 326–359 "licensed for 376." |
S5 410–519 "Captain J. Cass Mason, paid per head, wanted every man." |
S6 542–632 "A leaking boiler got a thin patch hammered over the bulge." |
S7 656–682 "Mason pressed on upriver." |
S8 703–746 "About seven miles north of Memphis," |
S9 762–790 "three boilers burst." |
S10 790–895 "More than 1,100 died — some say 1,800." |
S11 923–931 "Mason, too." |
S12 967–980 "Nobody was punished." |
S13 999–1054 "The country watched Lincoln's funeral train." | tail 1054–1062.
Pauses: 85–110, 164–194, 359–410, 519–542, 632–656, 682–703, 746–762, 846–868, 895–923, 931–967, 980–999.
Word frames (whisper): "At" 0–4, "about" 4–9, "2" 9–19, "a" 19–23, ".m." 23–32, "on" 34–37,
"27" 37–46, "April" 46–63, "1865," 63–85, "the" 110–113, "steamboat" 113–128,
"Sultana" 128–147, "exploded." 147–164, "More" 194–198, "than" 198–202, "2" 202–209,
",100" 209–217, "Union" 217–236, "soldiers," 236–251, "freed" 263–266, "from" 266–276,
"prison" 276–282, "camps," 282–292, "crowded" 302–315, "a" 315–320, "boat" 320–326,
"licensed" 326–339, "for" 339–349, "376." 349–359, "Captain" 410–421, "J." 421–427,
"Cass" 432–437, "Mason," 437–445, "paid" 461–467, "per" 467–474, "head," 474–481,
"wanted" 492–498, "every" 498–510, "man." 510–519, "A" 542–544, "leaking" 544–551,
"boiler" 551–560, "got" 560–571, "a" 571–574, "thin" 574–581, "patch" 581–595,
"hammered" 595–605, "over" 605–616, "the" 616–620, "bulge." 620–632, "Mason" 656–656,
"pressed" 656–664, "on" 664–673, "upriver." 673–682, "About" 703–710, "seven" 710–720,
"miles" 720–727, "north" 727–735, "of" 735–741, "Memphis," 741–746, "three" 762–767,
"boilers" 767–784, "burst." 784–790, "More" 790–814, "than" 814–819, "1" 819–824,
",100" 824–838, "died." 838–846, "Some" 868–868, "say" 868–874, "1" 874–883,
",800." 883–895, "Mason" 923–923, "too." 923–931, "Nobody" 967–967, "was" 967–973,
"punished." 973–980, "The" 999–1000, "country" 1000–1007, "watched" 1007–1016,
"Lincoln's" 1016–1034, "funeral" 1034–1039, "train." 1039–1054.

## Shots (12 — cuts at phrase starts, word starts or pauses, never mid-word)
DEVIATION (documented): the model's 30.0 s list gave shots 2 and 8–11 only 2.0 s and
did not fit the real phrase boundaries (the tail "Mason, too. Nobody was punished.
The country watched Lincoln's funeral train." is only 140 f for three shots).
Retimed to the real VO: shot 7 takes the pause + "Mason pressed on upriver."
(71 f, the wheel tracking shot); shot 8 takes "About seven miles north of
Memphis," (60 f, the burst itself is NOT shown from shore — it is shown close
in shot 9); shot 9 takes "three boilers burst. More than 1,100 died." (84 f,
the flash lands on "burst", f784-790); shot 10 takes "Some say 1,800. Mason,
too." (85 f, the death-toll text appears with "Some say 1,800"); shot 11 takes
the pause + "Nobody was punished." (68 f, the hat floats alone); shot 12 takes
"The country watched Lincoln's funeral train." + tail (64 f). Every shot is
>= 60 f. Shot 3 (deck crowd) takes "More than 2,100 Union soldiers ... crowded
a boat" and shot 4 (below deck) takes "licensed for 376." + the pause.

| id | frames | len | words | camera / action |
|---|---|---|---|---|
| hook | 0–109 | 110 | S1 "At about 2 a.m. on 27 April 1865," | Wide, eye-level, from the south-east. Night river under a huge moon; the small steamboat glides north with lit windows. Text: "27 APRIL 1865" |
| blast | 110–193 | 84 | S2 "the steamboat Sultana exploded." | NE 3/4 view from (18, 7, -24), fov 50. The boat's middle bursts on "exploded" (f147): the deck fire burns DURING the blast (fireK = blastK), both smokestacks lean fore/aft, sparks fly, smoke rises. (Round G: a dead-side view put the paddle-wheel box between the camera and the fire.) |
| deck | 194–325 | 132 | S3 "More than 2,100 Union soldiers freed from prison camps crowded a boat" | Steep high angle (~50 deg down, never true top-down). The hurricane deck packed with 25 blue-coated soldiers, shoulder to shoulder; four sit on crates, two lie down. |
| belowdeck | 326–409 | 84 | S4 "licensed for 376." + pause | Medium, low angle, below deck. A sagging ceiling propped with timbers; six soldiers stand tightly packed, looking up. Text: "LICENSED FOR 376" (plaque on the north wall). |
| pilothouse | 410–541 | 132 | S5 "Captain J. Cass Mason, paid per head, wanted every man." + pause | Close-up, inside the pilothouse. Mason at the wheel, stern; a stack of coins on the window sill; three soldiers walk up the gangplank outside the front window. |
| boiler | 542–631 | 90 | S6 "A leaking boiler got a thin patch hammered over the bulge." | Close-up, boiler room, camera (68, 3.6, 25) fov 50 looking at the middle boiler's south end. The boilermaker (68.3, 2, 21.5) hammers the thin grey plate (67.5, 3.1, 20.56) over the bulge; the hammer strikes on "hammered" (f595-605). Coal pile, pipes, firebox door glowing, workbench. |
| wheel | 632–701 | 70 | pause + S7 "Mason pressed on upriver." + pause | Tracking, side. The camera glides north beside the boat, keeping the big paddle wheel centred as it churns the wide brown flood water. |
| memphis | 702–761 | 60 | S8 "About seven miles north of Memphis," | Wide, high angle. A small Memphis shoreline (east bank) with a few lit windows; the boat is a tiny shape far upriver in the dark. |
| boilers | 762–845 | 84 | S9 "three boilers burst." + S10 start "More than 1,100 died." | Close-up, camera (68, 5.0, 29) fov 66. The three boiler ends glow deep red (#a02818) and the bulge grows; the white flash on "burst" (f784-790) is the screen flash only (no plane — round E: the plane read as a grey rectangle); steam jets and fire tongues on the boilers' tops follow. |
| sinking | 846–930 | 85 | S10 tail "Some say 1,800." + S11 "Mason, too." | Wide, eye-level. The burning hull sinks low and lists; 18 stickmen are scattered in the black river, four clinging to planks. Text: "MORE THAN 1,100 — SOME SAY 1,800" |
| hat | 931–998 | 68 | pause + S12 "Nobody was punished." + pause | Close-up, water level. Mason's captain's hat floats alone on dark ripples, lit by orange firelight from the wreck behind it. No body is shown. |
| train | 999–1062 | 64 | S13 "The country watched Lincoln's funeral train." + tail | Wide, static. Daylight. A flat black locomotive, draped in black cloth, rolls across an empty prairie with small black flags. |

Cuts: 1->2 f110 ("the"); 2->3 f194 ("More"); 3->4 f326 ("licensed"); 4->5 f410 ("Captain");
5->6 f542 ("A"); 6->7 f632 (pause); 7->8 f702 (pause); 8->9 f762 ("three");
9->10 f846 ("died." end); 10->11 f931 ("too." end); 11->12 f999 ("The").
Diegetic texts: 3 total, one per frame, never more than one in any frame.

## Key animation cues
- Boat: the Sultana glides north in shot 1 (z 4 -> -2), holds at -2 for the
  blast, sits at 0 for the deck crowd and the sinking, strains upriver
  (z 8 -> -8) in the wheel shot, and is a tiny shape far upriver (z -60) in
  the Memphis shot. Paddle wheels turn while underway, stop after the blast.
- Blast (shot 2): blastK rises on "exploded" (f147-164), decays f164-194;
  the stacks lean fore/aft with it (rotation.x — round E: rotation.z leaned
  them toward/away from the viewer and was invisible); sparks burst at the
  midship; the deck fire burns DURING the blast (fireK = max(blastK, 0.7 in
  the tail)) and through shot 10. Round G fix: fireK was 0 during the blast,
  so the peak frame showed no fire at all.
- Deck (shot 3): 25 soldiers idle and sway; the sitters sit on crates; the
  two lying figures are rolled cards. Smokestacks and the pilothouse frame
  the deck at the north end.
- Below deck (shot 4): soldiers look up at the sagging ceiling (headTilt -4);
  the hanging lantern sways; the plaque "LICENSED FOR 376" is on the north wall.
- Pilothouse (shot 5): Mason stands at the wheel (arm 'reach', stern); the
  coin stack sits on the sill; three soldiers walk up the gangplank outside
  the front window (walk cycle).
- Boiler room (shot 6): the boilermaker's right arm alternates 'up'/'lift'
  with hammerK so the hammer visibly strikes; the firebox door glows on the
  middle boiler's south end; the patch plate sits on the end cap at
  (67.5, 3.1, 20.56), the bulge just behind it at (68, 2.9, 19.9).
- Wheel (shot 7): the camera tracks north with the boat; the paddle wheel
  spins (wheelK); foam churns at the wheel; the banks scroll past.
- Memphis (shot 8): the town's lit windows; the tiny boat far upriver.
- Boilers (shot 9): glowK reddens the boilers to deep red and grows the
  bulge (f762-790); the white flash lands on "burst" (f784-790) and decays
  to f846 (screen flash only, 0.2); steam jets rise from f790 (small, kept
  under the 5.3 m ceiling); fire tongues burn on the boilers' tops.
- Sinking (shot 10): sinkK lowers and lists the hull (f846-931); the fire
  and smoke column grow; 18 soldiers in the water, four on planks.
- Hat (shot 11): the hat bobs on the ripples; orange firelight from behind.
- Train (shot 12): the black-draped funeral train creeps east (trainK);
  the flags stand along the track.

## Stations (world coords, DECK=2)
- River (shots 1, 2, 3, 7, 8, 10, 11): brown water plane x -90..90, z -90..90 at
  y 1.6; grassy banks west (x -90..-22) and east (x 22..90); far ground 2000x2000
  at y 1.5; hills closing the horizon north and south; leafy cottonwoods on
  both banks. Memphis town on the EAST bank (x 30..48, z -14..-45).
- Steamboat: along z, bow at -z (north). Hull 5x2.2x24 at y 1.9; main deck y 3.05;
  white cabin deck y 3.15-4.65; hurricane deck y 4.75 (top 4.85 — the crowd
  deck); pilothouse on the hurricane deck at z -8.5; two smokestacks at z -4
  rising to y 10.45; side paddle wheels at x ±2.9, z 0, radius 2.3.
- Below deck (shot 4): interior set at x 60-76, z -8..4, floor y 2, sagging
  ceiling (slabs to y 4.5 at the centre beam), propping timbers, barrels,
  crates, sacks, hanging lantern. Plaque "LICENSED FOR 376" on the north wall.
- Pilothouse (shot 5): interior set at x 80-92, z -6..6, floor y 2, ceiling
  y 5.2; north wall with a big window opening (x 81.5-88.5, y 2.6-4.4); the
  ship's wheel at (82.5, 3.3, -4.5); coin stack + ledger on the sill; bench,
  lantern, compass binnacle; dock + gangplank outside the window (x 77-87,
  z -14..-6) with dark water beyond.
- Boiler room (shots 6, 9): interior set at x 60-76, z 10..22, floor y 2,
  ceiling y 5.2; three horizontal boilers running fore-aft (axis along z)
  at x 65.5 / 68 / 70.5, y 2.9, ends z 11.5 and 20.5, so their round ends
  face the camera through the open south side; bulge at (68, 2.9, 19.9) +
  thin grey patch plate on the middle boiler's south end cap at (67.5, 3.1,
  20.56); glowing firebox door at (68, 2.35, 20.56); coal pile, pipes,
  workbench, barrels, crate, firebox glow under the boilers. (Round E:
  the boilers ran along x and the nearest one blocked every camera.)
- Prairie (shot 12): grass ground 400x400 at y 2; track east-west at z 0;
  black funeral train (loco + tender + 3 black-draped cars) creeping east
  from x -14; small black flags on poles along the track; fence; bare trees.
- Hat (shot 11): the captain's hat at (0, 1.68, 0) on the river; fire glow
  plane behind it at z -14.

## Cast (web/roman.js — new outfits)
- mason: Captain J. Cass Mason — navy coat, peaked cap, dark moustache (no beard — not verified).
- union: Union soldier, 1865 — dark blue coat, blue forage cap.
- boilermaker: Vicksburg boilermaker — brown work shirt, apron, dark cap, moustache.
- Mason's death is NOT staged: shot 11 shows only his floating hat, never his body.

## Build notes
- Cards are vertical billboards: steep high angles ~50 deg down max, never true top-down
  (YWS table-shot lesson). Framing checks use horizontal/vertical half-fov separately.
- The boat must read as an 1865 SIDE-WHEEL STEAMBOAT: white superstructure,
  black hull, two tall black smokestacks, big side paddle wheels, rows of lit
  windows — NOT a modern ship, NOT a sailboat.
- worldAt() MUST return id (YWS bug lesson). blastK/stackK/fireK/hammerK/wheelK/
  upriverK/flashK/glowK/sinkK/trainK in the story.js import.
- Smoke is NEUTRAL grey-white only (paleSmoke, no tint) — never pink/pastel.
  Fire is opaque crossed flame tongues (Halifax lesson: textured flame planes
  read as pink triangles). Sparks ARE 2D fx cards (fxSparks) — small and brief.
- Subtitles: NOT burned into any render — parent burns them at finish.
- No invented signage beyond the 3 approved texts. No bribery claim, no
  coal-torpedo claim, no exact death toll (use the range text only).
- Night: dark blue sky, a big pale moon low over the river (a 24 m
  radial-gradient plane at (-35, 12, -38), billboarded with the clouds —
  round D: the sky-shader sun disc + halo was a giant white blob), dim
  light, brown flood water.
- The funeral train is Lincoln's: black-draped loco + cars, small black flags.

## Stills QC (rounds A–G, 6 Dec 2026)
- Round A: blast whiteout (uncapped flash); boiler + boilers cameras blocked
  by the nearest boiler; belowdeck plaque bisected by the centre beam;
  pilothouse lantern a huge yellow ball; Memphis town out of frame; hook moon
  out of frame; hat glow a hard orange rectangle; train too far/small.
- Round B: moon visible but huge/blown; date title cut at the top; blast still
  washed; boiler/boilers still white; belowdeck soldiers at the edge;
  pilothouse coins out of frame; wheel hood a white slab; Memphis too empty.
- Round C: fixed the moon size, hat glow, toll text, pilothouse, deck, train.
  Still failing: blast wash, boiler camera staring into the boiler top,
  boilers whiteout, belowdeck plaque at the edge, date title cut.
- Round D: 3D moon plane (shader disc killed), date title to (-2, 15, -16),
  blast camera pulled back, boiler/boilers cameras look at the patch, boilers
  slimmed to r 0.7, flash planes shrunk, plaque to x 67. Moon still hid behind
  the stacks; blast still hazy; boiler camera still blocked (the sightline
  dived into the middle boiler's top); boilers still pink-white.
- Round E: boiler room re-staged — boilers along z, ends facing south, r 0.9;
  patch on the south end cap; boilermaker at (68.3, 2, 21.5); blast fire
  raised above the cabin roof; stack lean to rotation.x; plaque to (4.0, x
  64.5); moon to (-35, 12, -38), 24 m. Belowdeck plaque FIXED; boiler room
  now reads. Still failing: blast camera too close (stack cut at the edge,
  paddle box hiding the fire), boilers pink wash + flash plane a grey box.
- Round F: blast camera to a longer lens (fov 40); boiler camera tighter;
  boilers flash plane dropped, glow colour deepened to #a02818, screen flash
  0.2, flames moved to the boilers' tops. Boiler shot PASSES; boilers red
  FIXED. Blast still failing: fireK was 0 during the blast (no fire at the
  peak) and the dead-side view put the paddle box in front of the fire.
- Round G: fireK = max(blastK, 0.7 in the tail) so the fire burns during the
  blast; blast camera to a NE 3/4 view (18, 7, -24), fov 50. Blast PASSES
  (flames modest at f152, full by f164; smoke column reads).
- Final stills: stills/final/ (12 frames, f0055–f1030) + stills/c_sheet.jpg.
  All 12 shots pass the quality bar. Least sure: shot 8 Memphis (boat very
  tiny, ~70% empty dark water — deliberate, "seven miles north", but the
  parent may want it tighter) and shot 2 blast (still hazy pale sky; flames
  modest at the mid-shot frame).
