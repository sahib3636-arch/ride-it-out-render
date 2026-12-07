# PLAN — The Children's Blizzard / Minnie Freeman
# Voice: Zeno, 28.07 s, 79 words (~169 wpm), −14.00 LUFS. NEVER speed up the VO.
# Total frames = 843 (f0000–f0842), 1080×1920, 30 fps.
# Whisper word timings: ~/workspace/ride-it-out/shorts/childrens-blizzard/whisper_words.json
# (Whisper mis-transcriptions noted: "Mini" for Minnie; "Near" and "Nebraska," have
#  zero duration — the script text is authoritative; only the timings are used.)
# Script: ~/workspace/ride-it-out/shorts/childrens-blizzard/script.md (gate PASS, 79 words)
# Facts: ~/workspace/ride-it-out/shorts/childrens-blizzard-fact-pack-2026-12-08.md (approved only)
# Living-person check 8 Dec 2026: Minnie Mae Freeman d. 1 Nov 1943 in Chicago;
# songwriter William Vincent deceased — CLEAR. No living person is depicted.
# Fact-pack rules baked into the build: NO distance stated for the walk; NO rope/twine
# claimed as settled fact; NONE of the 13 children named; NO claim Freeman carried the
# youngest; the 1,000 death toll is NOT used.

## Retimed shots (cuts at word starts, never mid-word; Whisper frames exact)
| # | id | frames | dur | words covered |
|---|---|---|---|---|
| 1 | prairie | 0–145 | 4.87 s | "On Thursday, January 12, 1888, a warm morning turned deadly." |
| 2 | classroom | 146–225 | 2.67 s | "An Arctic front hit the Great Plains, and temperatures fell to" |
| 3 | cloudwall | 226–297 | 2.40 s | "20 below zero within hours." + pause |
| 4 | thermometer | 298–359 | 2.07 s | "In Mira Valley, Nebraska, wind ripped the" |
| 5 | door | 360–435 | 2.53 s | "door off a sod schoolhouse and tore off its roof." |
| 6 | roofpeel | 436–502 | 2.23 s | (25 f pause) "Minnie Freeman, nineteen, led" |
| 7 | minnie | 503–575 | 2.43 s | "all 13 pupils through the whiteout, in" |
| 8 | line | 576–635 | 2.00 s | "a line, to a farmhouse." + pause |
| 9 | topdown | 636–707 | 2.40 s | "Near Plainview, another teacher lost all three of her pupils." |
| 10 | plainview | 708–780 | 2.43 s | (pause) "That year, a popular song honored" |
| 11 | sheetmusic | 781–842 | 2.07 s | "her: 'Thirteen Were Saved.'" + tail |

# Mid-shot still frames: 72, 185, 261, 328, 397, 469, 539, 605, 671, 744, 811.
# End-state check frames: f0359 (S4 frost full), f0430 (S5 door flat + roof lifted).

# Deviations from the Arena 30 s shot list (real VO is 28.07 s, not 30 s):
# - S4 thermometer bridges into sentence 3: it is an insert showing the cold arriving
#   at Mira Valley as the wind hits; the red-line plunge + frost span the shot
#   (f298–330 plunge, f310–359 frost).
# - S5 door covers "and tore off its roof" — the roof lifts from outside at the end
#   of S5 (roofK f410–435); S6 continues the peel from inside.
# - S6 opens on the 25 f pause after "roof." (f436–460) before "Minnie Freeman" lands.
# - S9 top-down plays over sentence 5 (contrast: Minnie's line safe, reaching the
#   farmhouse, while the narration tells of the Plainview loss).
# - S10 Plainview teacher plays over the pause + "That year, a popular song honored"
#   (the lonely teacher as the song is introduced; the kicker lands on S11).
# - S11 starts at "her." (f781) so "Thirteen Were Saved" lands on the sheet music.
# - This mapping was the only one that keeps all 11 shots >= 60 f: sentence 4 is
#   only 151 f for S7+S8+S9; sentences 5+6 are 207 f for S9+S10+S11. No shot merged.
# - Tail hold f830–842 (0.43 s) on the sheet music after "Saved." ends.

## Per-shot plan
| # | Setting / light | Camera | Characters / poses / expressions | Effects & motion |
|---|---|---|---|---|
| 1 | Wide: snowy prairie in warm morning sun, sod schoolhouse centre, farmhouse with warm windows at right, windmill at left, fences, drifts, horizon. Light: morning | Eye-level wide from the south. pos (0,5.4,30) look (0,4.2,-2) fov 54 | 1 child (red coat) walks east along the fence in front of the schoolhouse, profile walk cycle | Child walks; windmill turns slowly; clouds drift; camera drift. Text: "THURSDAY, 12 JAN 1888" (sky title, tracks camera). |
| 2 | Classroom interior, complete room: plaster walls, wooden floor, plank ceiling + beam, blackboard on the north wall, two rows of desks with books/slates, stove in the east corner, coat peg on the east wall, window on the west wall with a sun shaft. Light: classroom | From the south wall looking north, medium. pos (60,4.4,-26.5) look (60,3.0,-31.5) fov 56 | Minnie at the blackboard (x 61.6), R point, expr calm; 6 pupils at desks (mixed coats, calm), books + slates on the desks | Minnie points at the board; pupils idle-bob; a dark cloud plane slides across the west window during the shot; camera drift. Blackboard is BLANK (no writing — only 3 text elements in the whole short). |
| 3 | Steep high angle over the prairie: a wall of dark storm cloud rolling in from the north, its shadow sweeping the snow; schoolhouse, farmhouse, fences, drifts below. Light: stormDay | High, ~50 deg down, from the south. pos (0,46,32) look (0,2,-8) fov 54 | None | Cloud wall sweeps south (10 billboards, two rows, lighter grey + softer opacity); shadow band sweeps with it (subtle, 0.08+0.12k); falling snow; camera drift. |
| 4 | Extreme close-up: wooden-cased thermometer on a plaster wall, glass tube, tick marks only (NO numerals), red bulb. Light: thermo | Extreme close-up, level. pos (60,3.8,34.2) look (60,3.8,30.4) fov 38 | None | Red line plunges (scale.y 1 -> 0.17, top 4.7 -> 3.45 m, f298–330); frost creeps over the glass (opacity 0 -> 0.9, f310–359); camera drift. |
| 5 | Exterior schoolhouse in the storm: door on its hinge, roof slabs on eave pivots, fence in front, windmill at left, farmhouse behind. Light: stormDay | From the south-east. pos (11,4.2,24) look (0,3.2,0) fov 52 | None | Door swings on its hinge (phase 1, f360–400), then tumbles and lands flat on the snow (phase 2, f400–435); roof slabs lift at the end (roofK f410–435, rotation +/-0.55 rad, rise 0.7 m, slide 0.7 m); snow falls; camera drift. Text: "MIRA VALLEY, NEBRASKA" (sky title, tracks camera). |
| 6 | Interior of the schoolhouse as the roof peels: sod walls, doorway gap in the south wall, roof slabs on eave pivots peeling overhead, snow pouring in, desks shoved aside/tipped, stove, blackboard, coat pegs, fallen bench, slates, snow pile growing on the floor. Light: interiorStorm | Low, from the south, looking up at Minnie and the huddle. pos (-60,2.9,-26.3) look (-60,4.3,-31.5) fov 60 | Minnie foreground (stern, L reach, lift 0.15), 13 huddled pupils in 3 staggered rows behind her (varied coats red/green/brown/blue/grey, varied expressions shock/sad/tired, varied postures — every child a DISTINCT figure, not a blob) | Roof slabs peel (roofK f436–502, rotation +/-0.55 rad, rise 0.7 m, slide 0.7 m); snow billboards pour in; snow pile grows; interior flakes fall (small, 0.5–1.0 m); Minnie's reach arm extends; camera drift. |
| 7 | Close-up on Minnie inside the roofless schoolhouse, three pupils behind her. Light: interiorStorm | Close-up, level. pos (-60.5,3.9,-26.5) look (-60.5,3.4,-30.8) fov 50 | Minnie (stern, L reach), 3 pupils behind her (green shock centre, blue sad left, blue sad right, at +/-1.0 m) | Snow falls; Minnie's arm holds its reach; blackboard behind; camera drift. |
| 8 | Tracking line through the whiteout: Minnie ahead, 13 small figures in a visible single-file LINE receding diagonally north-west, windmill + farmhouse + bare tree in the storm. Light: whiteout | Tracking from the south, camera rides lineX. pos (lineX+2,4,30) look (lineX-6,2.6,4) fov 54 | Minnie ahead (taller, dark dress, profile walk), 13 pupils trailing at -1.05 m x and -0.6 m z per step (diagonal receding line, profile walk cycles, varied coats) | Line walks east (lineX -14.8 -> -12.4, f576–635); snow falls; camera tracks. The line reads as a LINE, not a cluster. |
| 9 | Top-down over the prairie: dark dots in a line on the white snow from the roofless schoolhouse to the farmhouse. Light: whiteout | Steep high angle from the south. pos (-2,33,19) look (1,2,-7) fov 51 | None (the walkers are the dots) | 14 dark flattened discs (Minnie's largest at the head) + a faint footprint trail; farmhouse window GLOWS warm yellow at the frame edge (fog:false so the whiteout cannot wash it out); schoolhouse roofless with the torn slabs beside it (continuity: roofLiftK = 1, doorK = 1); snow falls; camera drift. |
| 10 | Wide: the Plainview teacher stands alone in the whiteout, three trails of footprints leading away north and filling with snow; distant farmhouse with warm windows at left, windmill at right. Light: whiteout | Eye-level from the south. pos (-25.5,3.8,16) look (-25.5,2.4,-2) fov 48 | Teacher2 alone (dark red-brown dress, expr sad, back to camera — yaw pi; the card is DoubleSide so her sad face reads toward camera, footprints behind her) | Footprints fill with snow (opacity 0.9 -> 0.45, f708–780); snow falls; camera drift. NO children in distress, no bodies — footprints ONLY. |
| 11 | Parlor interior, complete room: upright piano against the north wall, sheet-music cover on a tilted stand, lamp + glow, rug, curtains, framed picture. Light: parlor | Close-up on the sheet music, slow push-in. pos (-60,3.8,30.6) look (-60,3.9,27.5) fov 38 | None | Lamp glow pulses gently; camera push-in (z 30.6 -> 29.6, fov 38 -> 37). The sheet-music canvas is diegetic text: "“THIRTEEN WERE SAVED”" with curly quotes + an ink sketch of Minnie and 13 children. |

## World layout (DECK = 2, y = ground)
- Prairie station (S1, S3, S5, S8, S9, S10): snow ground plane (snowGround texture, y 1.98); sod schoolhouse 7 x 5 m, walls 3 m high, gable roof on eave pivots (ridge along X), door on its own group hinged at the west jamb; farmhouse at (12,-20) with a glowing window on the south wall; distant farmhouses at (-30,-32) and (28,-34); fences; windmill at (-18,-14); bare trees; snow drifts.
- Classroom station (S2) at (60, DECK, -30): room x 56..64, z -34..-26, floor y 2, ceiling y 5.8; blackboard on the north wall (blank); desks in two rows (children stand behind desks, legs hidden by front panels, reading as seated); stove in the east corner; coat peg on the east wall; window on the west wall with a sun shaft and a dark cloud plane sliding across during S2 (out of frame from the S2 camera, kept for continuity).
- Thermometer station (S4) at (60, DECK, 30): wooden case on a plaster wall, glass tube, red line + bulb, frost plane, tick marks only (no numerals).
- Schoolhouse interior station (S6, S7) at (-60, DECK, -30): sod walls, doorway gap in the south wall, roof slabs on eave pivots, snow pile, desks shoved aside/tipped, stove, blackboard, coat pegs, fallen bench, slates.
- Parlor station (S11) at (-60, DECK, 30): upright piano against the north wall, sheet-music stand, lamp + glow, rug, curtains, framed picture (snowGround texture, no text).
- Continuity: doorK = 1 and roofLiftK = 1 for line/topdown/plainview after S5 — the door stays tumbled and the roof stays torn in S8/S9/S10.

## Characters (roman.js additions)
- minnie: 19-year-old teacher — dark slate dress #3f3a4a, brown hair, dark shawl cape.
- teacher2: the Plainview teacher — dark red-brown dress.
- Pupil variants (varied coat colours, no names): childR, childG, childBr, childGr, childY, childP, childO, childB2 (plus the base child outfit).
- PUPILS rotation (13 entries, no names): child, childR, childG, childB2, childBr, childY, childP, childO, childGr, child, childR, childG, childB2; sizes 0.62–0.78.

## On-screen text (3 total, one per frame, never more)
1. "THURSDAY, 12 JAN 1888" — shot 1, sky title tracking the camera.
2. "MIRA VALLEY, NEBRASKA" — shot 5, sky title tracking the camera.
3. "“THIRTEEN WERE SAVED”" — shot 11, diegetic on the sheet-music canvas (curly quotes).
# The thermometer has tick marks only — no numerals, so it is not a text element.
# The blackboard is blank. The sheet-music sketch is a drawing, not text.

## Quality bar
Complete environments everywhere (walls/floor/ceiling indoors; ground/sky/horizon outdoors). Multiple props per shot. At least one moving element per shot (walking, pointing, cloud wall, thermometer plunge, door tumble, roof peel, snow, footprints filling, lamp glow, camera drift on every shot). No frozen dioramas. Bar: the kit's soldier-test demo. Shot 6 must read as 13 DISTINCT children, shot 8 as a single-file LINE, shot 10 as footprints ONLY with the teacher alone.
