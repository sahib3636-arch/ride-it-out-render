# PLAN — SS Eastland / Captain Harry Pedersen
# Voice: Zeno, 37.72 s, 79 words (~126 wpm), −14.00 LUFS. NEVER speed up the VO.
# Total frames = 1132 (f0000–f1131), 1080×1920, 30 fps.
# Whisper word timings: ~/workspace/ride-it-out/shorts/eastland/whisper_words.json
# (Whisper mis-transcriptions noted: "Peterson" for Pedersen, "Willamette" for
# Wilmette — the script text is authoritative; only the timings are used.)
# Script: ~/workspace/ride-it-out/shorts/eastland/script.md (gate PASS, 79 words)
# Facts: ~/workspace/ride-it-out/shorts/eastland-fact-pack-2026-12-07.md (approved only)
# Living-person check 7 Dec 2026: Captain Harry Pedersen d. decades ago (b. c. 1858,
# 57 in July 1915); Joseph Erickson d. 1915–16; all named persons deceased — CLEAR.

## Retimed shots (cuts at word starts, never mid-word; Whisper frames exact)
| # | id | frames | dur | words covered |
|---|---|---|---|---|
| 1 | river | 0–145 | 4.87 s | "On Saturday, 24 July 1915, the steamer Eastland capsized" |
| 2 | rope | 146–228 | 2.77 s | "in Chicago, still tied to her dock." |
| 3 | walkers | 229–363 | 4.50 s | "About 2,500 Western Electric employees and families boarded for a picnic." |
| 4 | deck | 364–462 | 3.30 s | "But the 275-foot ship was top-heavy:" |
| 5 | lifeboats | 463–531 | 2.30 s | "11 lifeboats, 37 rafts," |
| 6 | cutaway | 532–621 | 3.00 s | "15–20 tons of added concrete." |
| 7 | roll | 622–703 | 2.73 s | "At about 7:30 a.m., she rolled onto her" |
| 8 | topdown | 704–775 | 2.40 s | "side, 844 people" |
| 9 | stairwell | 776–843 | 2.27 s | "died, many trapped below." |
| 10 | captain | 844–919 | 2.53 s | "Captain Harry Pedersen walked across the hull to" |
| 11 | bench | 920–993 | 2.47 s | "safety. Nobody was punished." |
| 12 | wilmette | 994–1131 | 4.60 s | "The ship became USS Wilmette, a Navy gunboat until 1946." |

# Deviations from the Arena 30 s shot list (real VO is 37.72 s, not 30 s):
# - S1/S2 split: S1 ends on "capsized" (f146, "in"); S2 (rope close-up) covers
#   "in Chicago, still tied to her dock." — the rope literally illustrates the line.
# - S7/S8 cut at "side," (f704): the roll shot ends "...onto her"; the top-down
#   opens as "side," lands — the hull IS on her side in the top-down. S8's
#   "844 people died" text appears during "side, 844 people", 0.6 s before the
#   word "died" is spoken (title card for the death toll, not a subtitle).
# - S8/S9 cut at "died," (f776): the stairwell covers "died, many trapped below."
#   — the stairwell IS the "trapped below" visual. Sentence 6 ("844 people died,
#   many trapped below.") is only 92 f, so the S8/S9 split borrows "side," from
#   sentence 5 and "died," from sentence 6; no shot is under 68 f.
# - S10/S11 cut at "safety." (f920): the bench opens as "safety" lands — an
#   editorial cut (captain walks free -> empty bench -> "Nobody was punished.").
#   Sentence 8 ("Nobody was punished.") is only 0.68 s of speech, so S11 borrows
#   "safety." from sentence 7; S10 keeps "Captain Harry Pedersen walked across
#   the hull to" (76 f) and S11 gets 74 f.
# - S7's "wall clock in a corner inset" is rendered as a clock on a post on the
#   wharf (per the gate note); the 7:30 time is in the narration.
# - Every shot >= 60 f (min 68 f, S9). No shot merged. Tail hold f1115–1131
#   (0.57 s) on the Wilmette after "1946." ends.

## Per-shot plan
| # | Setting / light | Camera | Characters / poses / expressions | Effects & motion |
|---|---|---|---|---|
| 1 | Morning Chicago River: Eastland moored at a wooden wharf, brick warehouses + two truss bridges behind, far bank skyline, gulls, clouds. Light: morning | Wide eye-level from the south (river side). pos (0,7.5,56) look (0,4,-10) fov 58 | None (establishing wide) | Water + foam move; gulls drift; clouds drift; camera drift. Foreground rowboat, 3 buoys + foam streaks in the open river. Text: "Chicago River · Sat 24 July 1915" (sky title, tracks camera). |
| 2 | Close-up: thick mooring rope taut around a dock post, hull + portholes behind. Light: morning | Close-up, level, centred on the post at (4,2.9,8.5). pos (5.2,3.6,12.5) look (4.0,3.1,6.0) fov 44 | None | Rope sways slightly; water + foam behind; hull portholes warm; camera drift. |
| 3 | Wharf, side view: workers + families with baskets walk toward the gangplank; ship behind them to the north. Light: morning | Tracking three-quarter from the south-east, camera rides with the walkers. pos (walkX+5,3.9,20) look (walkX+3.4,2.7,11) fov 58 | 14 walkers staggered in x AND z (no straight row), several in profile walking +x with a profile walk cycle, 6 carrying wicker picnic baskets, facing varies, child s 0.7 | Walkers walk (+x, 1.4 m/s, walkX -20 -> -13.7); water + foam move; gulls; camera tracks. |
| 4 | High-angle wide over the midship well deck, packed with ~25 stickmen waving; funnels + deckhouses behind. Light: morning | High angle from the south-east, over the water between ship and wharf. pos (7,15.5,7) look (-2.5,3.5,0.5) fov 54 | 25 on deck (mixed outfits, children s 0.7), R wave (wv swing), expr calm/neutral | Waving arms; idle bob; water + foam below; camera drift. |
| 5 | Medium on the boat deck: lifeboats on davits + stacks of round rafts, high above the waterline. Light: morning | Medium close on the boat deck, looking down at the boats. pos (7,10.5,10) look (4,5,0.5) fov 46 | None | Mast flag sways; water + foam below; camera drift. Lifeboats rebuilt as real boats (pointed bow, open interior, thwarts, mast, davits); rafts round with rope rim + plank decking + centre ring. |
| 6 | Cutaway side view (diagram station): cross-section of the ship on trestles — 4 big gray concrete slabs in the dining room below (the hero), table + chairs for scale, boats + rafts on top, ship leaning slightly, plank yard full of props below. Light: cutaway | Three-quarter from the south-east, looking into the dining room. pos (-84,7,34) look (-101,4.6,0) fov 50 | None | Ship sways almost imperceptibly (top-heavy lean, 0.01 rad); clouds drift; camera drift. Text: "15–20 tons of added concrete" (sky title, tracks camera). |
| 7 | Wide low angle from the wharf: the Eastland rolls onto her side; water sprays; ropes pull tight; wharf clock reads 7:30. Light: morning | From the west, looking east along the ship so the roll reads sideways. pos (-28,9,30) look (5,3,0) fov 56 | 3 tiny figures on the wharf (shock, R upHand) reacting | rollK f640–715 (ship rolls to port, top away from the wharf); spray foam scales up with rollK (flat streaks + vertical spray at the waterline); ropes pivot tight; clock on a post at x -3 reads 7:30 (1.2 m face, dark hands); camera drift + slight shake at the roll. |
| 8 | Steep high angle from the south-east: overturned hull in the river, funnels lying flat, hull bottom up with the red waterline stripe, deckhouses on their side, tiny stickmen on the wharf. Light: morning | Steep high angle from the south-east. pos (32,26,36) look (0,2,0) fov 54 | 4 tiny figures on the wharf (shock) | Overturned hull (rollK = 1); funnels lying flat over the river; foam streaks (not bars) + water move; camera drift. Text: "844 people died" (sky title, tracks camera). |
| 9 | Close-up: dark narrow stairwell INSIDE the ship — complete enclosed space (floor, 4 walls, ceiling), a single stairway up toward a small patch of light (bright doorway). Light: stairwell | Inside, low, looking up the stairs. pos (60,3.1,-26.4) look (60,4.5,-33.5) fov 54 | None (empty stairwell — the trapped are below, unseen) | Lamp glow pulses; dust motes drift in the light shaft (small + dim); hanging lamp + ceiling pipes dress the ceiling; camera drift. NOT a black void. |
| 10 | Tracking low side-on: Captain Pedersen in a cap walks across the exposed side of the hull, away from the camera. Light: morning | Low side-on, tracking, east of him looking west. pos (capX+2,4.2,9) look (capX-1,3.15,0.7) fov 50 | Pedersen (navy uniform, peaked cap, grey moustache, grey hair), walk cycle, expr stern | Captain walks (1.1 m/s); hull side + funnels flat behind; water moves; camera tracks. Roll here is -1.22 rad (70 deg) so the side face reads as a surface. |
| 11 | Close-up: empty judge's bench with a gavel on a pile of papers; panelled wall, empty chair behind, framed certificate above the chair. Light: court | Close-up, higher, looking down at the bench top. pos (-60.2,4.5,-29.0) look (-60.2,3.3,-33.2) fov 44 | None (the bench is EMPTY — nobody was punished) | Dust motes in the light shaft; lamp glow steady; camera drift. Chair: slatted back (posts + slats with open gaps + top rail, no finials/spheres) + burgundy seat pad + armrests; certificate above (targeted fix 7 Dec 2026 — the round-E portrait's sphere head read as a seated judge). |
| 12 | Wide eye-level: the same ship, now navy gray (USS Wilmette), upright at the dock, sailors in white caps lined up on deck, flag flying. Light: morning | Wide eye-level, slow push-in. pos (0,7.5,56) look (0,4,-10) fov 58 | 9 sailors (oscar, white caps) on the well deck + fore/aft decks, expr calm; 1 officer | Flag waves; water + foam move; gulls; camera push-in. Foreground rowboat, 3 buoys + foam streaks in the open river. |

## World layout (DECK = 2, y = ground)
- River station (S1–S5, S7, S8, S10, S12): river water plane x -90..90, z -60..80 at y 1.6 (0.1 m above the far ground at y 1.5, so the two planes never z-fight); wooden wharf x -40..40, z 8..16, top y 2.3, dock posts along z 8.5 (plus a post at x 4 for the S2 close-up); ship moored at z 0, 32 m long (x -16..16), hull centre y 1.75, main deck y 3.5, boat deck y ~6.7, funnels to y ~10; brick warehouses north z -28..-45; truss bridges at x -22 and +22 spanning the river; far bank skyline z -58.
- Ship group origin at (0, 1.6, 0) (waterline); roll = rotation.x, 0 -> -1.4 rad (top toward -z, away from the wharf, port side down); settles y 1.6 -> 0.8. In the captain shot the roll is -1.22 rad (70 deg) so the exposed side face reads as a surface from the low camera; Pedersen stands on it at y 3.15, z 0.85. Gangplank at x -10 (wharf y 2.3 -> deck y 3.5), hidden once rollK > 0.05. Mooring ropes pivot at the dock posts, tighten with rollK.
- Wilmette group: same ship build in navy gray, same position, visible only S12 (eastlandGroup hidden then); flag on the aft mast waves.
- Cutaway station (S6) at (-100, DECK, 0): 24 m cross-section ship on wooden trestles, dining room with 4 big gray concrete slabs (3.2 x 0.7 x 1.5 m, proud of the bottom plate) + table + chairs on a pale floor against a cream back wall, 3 lifeboats + 2 round rafts on top, lean -0.08 rad; plank yard below with trestle shadows, barrels, crates, sawhorses, plank stacks, workbench + tools, rope coil, ladder up the hull.
- Stairwell station (S9) at (60, DECK, -30): room x 56..64, z -34..-26, floor y 2, ceiling y 5.8; 9 steps rising north to a bright doorway (x 59.3..60.7, y 4.6..5.8) with an UNLIT pale light plane behind; wainscot, handrail, wall lamp, pipes, ceiling beams offset from the centreline.
- Courtroom station (S11) at (-60, DECK, -30): room x -66..-54, z -34..-26, floor y 2, ceiling y 5.6; judge's bench (2.6 m) against the north wall, gavel on papers, empty high-back chair (back at z -33.7, in front of the wall), panelled walls, brass lamp.

## Characters (roman.js additions)
- pedersen: 1915 ship's captain, 57 — navy uniform #1e2e4a, peaked cap #1e2e4a, grey hair, grey moustache (O.cap + O.moustache + O.hair, as officer/spencer patterns).
- Reused: worker (1915 flat cap + apron), townM/townM2/crowdM/crowdM2 (townsmen), townF/townF2/crowdF/crowdF2 (women in dresses), family, child (s 0.7), oscar (Navy sailor, white cap) for the S12 sailors, officer (navy + peaked cap) for the S12 officer.

## On-screen text (3 total, one per frame, never more)
1. "Chicago River · Sat 24 July 1915" — shot 1, sky title tracking the camera.
2. "15–20 tons of added concrete" — shot 6, sky title tracking the camera.
3. "844 people died" — shot 8, sky title tracking the camera.
# Shot 7's clock is diegetic (a clock on a post on the wharf, hands at 7:30) —
# it is a prop, not a text element, and the 7:30 time is in the narration.

## Quality bar
Complete environments everywhere (walls/floor/ceiling indoors; ground/sky/horizon outdoors). Multiple props per shot. At least one moving element per shot (water, foam, gulls, clouds, walkers, waving, roll, spray, lamp flicker, dust, flag, camera drift on every shot). No frozen dioramas. Bar: the kit's soldier-test demo. Shot 9 must be a complete enclosed stairwell, not a black void.

## Fix rounds
- Round A (stills/a, 12 frames): engine worked, 9.5 s/frame, no page errors. Defects found on full-size inspection: S1/S7/S8/S12 foreground beige (river ended at z 20, far ground showed); S2 post out of frame left; S3 ship out of frame (walkers too far west); S4 wharf filled the bottom third + empty river band at top; S5 funnel filled the frame, boats read as white boxes; S6 slabs hidden behind the hull edge (level camera); S7 clock half cut at the right edge, spray hidden behind the hull; S9 doorway hidden behind the top step, stairs read as a wooden pyramid; S10 captain stood on the deck edge (roll -80 deg made the side face edge-on), small in frame; S11 bench top a thin strip, back panel hid the chair, dust motes read as paper squares on the bench; S12 sailors stood inside the deckhouses (invisible).
- Round B (stills/b): river extended south to z 80; S2 camera centred on the post; walkX -20 -> -13.7; S4 camera from the east (16,17,8); S5 camera pulled back (10,9.5,18); S6 camera raised (y 10); S9 9 steps + nosing strips + ceiling beams, camera pulled to the south wall; S10 roll -1.22 rad for the captain shot, captain at (capX,3.05,0.85), camera east of him; S11 camera higher, back panel removed, bench front detail, papers raised; S12 sailors moved to the well deck + fore/aft decks. New defects: river/far-ground z-fight (both at y 1.5 — S7/S8 foreground beige again, wave crests on beige); S2 rope wrapped around a post that did not exist at x 4; S4 east camera made the 5x5 grid read as a single file; S5 wharf clock blocked the frame; S6 slabs still dim; S9 centre ceiling beam crossed the doorway light; S11 chair back sat inside the 0.2 m north wall (invisible); foam blobs had no baseY (NaN, invisible) — fixed by setting baseY/baseX.
- Round C (stills/c, 8 frames): river raised to y 1.6 (0.1 above the far ground), ship groups + settle + rope math + waterline stripe raised to match; post built at x 4 (light wood); S4 camera to the south-east over the water (8,15,6); S5 camera above the funnel tops (10,13,14); clock moved to x -6; spray scaled down (read as clouds when too big); dust motes shrunk to 0.07 m and dimmed. All 8 re-rendered frames passed on full-size inspection.
- Round D (stills/d, 2 frames): stairwell ceiling beams moved off the centreline (57.5, 59, 61, 62.5) so the doorway light is unobstructed; courtroom chair back moved to z -33.7 (in front of the wall) and panelling strips offset half a metre so none stands in front of the chair. Both passed.
- Round E (stills/e, e2, e3 — 15 + 12 + 4 frames, 7 Dec 2026): the parent's stills-gate FAILED 5 of 12. Root-cause fixes, all verified at full size before the finals were replaced:
  - roman.js: profileFront gained a walk cycle (feet swing along canvas x, bent knee) + a wicker picnic-basket drawing; romanFront routes the basket too. toon.js rebuilt (toonbase + roman, diffs clean).
  - story.js: rollK starts f640 (was f655), sprayK f655 (was f670); walkers restaged (14 figures staggered x AND z, 6 in profile, 6 with baskets, yaw varies); cameras retimed/re-aimed — S3 closer + lower (walkX+5,3.9,20), S4 shifted west twice (7,15.5,7 / look -2.5), S5 look dropped to the boats (4,5,0.5, fov 46), S6 (-84,7,34) look (-101,4.6,0) fov 50 (E2 tried (-90,5.5,22) — too close, funnels + roof boats cut — pulled back), S7 from the west (-28,9,30) look (5,3,0) fov 56 (E2 look x 3 still cut the figure at x 6 — shifted to 5), S8 from the south-east (32,26,36) fov 54.
  - world_east.inc: makeLifeboat (pointed-bow extruded hull, open interior, thwarts, mast, davits) + makeRaft (rope rim, plank decking, centre ring) replace the box-boats and disc-rafts everywhere (steamer 6 + 4x2, cutaway 3 + 2, river rowboat); wave crests + spray + foam streaks switched to foamBlob (no blue body, no flat bars); wharf clock rebuilt bigger (1.2 m face, thick hands, numerals) at (-3,6.4,13.15); vertical spray planes at the waterline (roll shot only); river foreground props — rowboat at (8,22) + 3 buoys + 3 foam streaks, placed INSIDE the S1/S12 9:16 wedge (x ±5 at z 30-40; the first placement at x ±20-30 was out of frame); cutaway yard + trestle shadows + barrels/crates/sawhorses/plank stacks/workbench/rope coil/ladder, dining room pale floor + cream back wall; stairwell hanging lamp + ceiling pipes, dust motes smaller/dimmer/lower (0.05 m, opacity 0.08+0.12); courtroom chair light wood + tan cushion + top rail + finials, portrait rebuilt smaller/warmer (0.64 x 0.9 m, head + robe + collar).
  - worldState: spray planes are long thin streaks (captain shot capped 0.7, dimmer); vertical spray driven only in the roll shot; dust opacity dimmed in both interiors.
  - Verification: f690 (50 deg roll, list reads), f700 (67 deg, ship nearly gone), f710 (S8, overturn reads). Splice checklist passed after every splice (Card, rtColor, inkU, applyLight, placeSun, drawActors, helmetState, renderFrame; node --check on main/story/roman/toon).
  - Results (all 12 finals replaced, sheet rebuilt): S1/S12 foreground water now populated (buoys + foam + rowboat); S3 crowd reads as walking (no figure cut, water ~40% -> ~27%); S4 all 25 figures in frame, blue triangle gone; S5 boats read as BOATS, rafts round, top water band ~36% -> ~23%; S6 slabs are the hero in a lit dining room, whole ship fits, yard is a busy working yard; S7 roll reads and grows (f680 list, f690 50 deg, f700 67 deg), clock 7:30 legible, spray at the waterline, all 3 figures in frame; S8 overturn unambiguous (funnels flat, hull bottom up, red stripe, deckhouses on their side), foam is streaks; S9 ceiling dressed (lamp + pipes), no stray squares; S10 foam is a streak; S11 chair + portrait read; S12 as S1. Shot boundaries unchanged (1132 f, no shot under 60 f); all 3 on-screen texts unchanged and legible.
- Splice incident (round B): re-splicing the .inc files into main.js from the world header to worldState deleted the engine blocks that sit between them (Card class, render targets, applyLight/placeSun). Restored verbatim from the Galveston main.js; the splice boundaries are now header -> cards block and worldState -> helmetState, verified by a checklist after every splice.
