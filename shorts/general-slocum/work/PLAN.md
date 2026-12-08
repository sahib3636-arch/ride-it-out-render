# PLAN — The General Slocum / Captain William Van Schaick
# Voice: Zeno, 31.62 s, 79 words (~150 wpm), −14.01 LUFS / −1.00 dBTP. NEVER speed up the VO.
# Total frames = 949 (f0000–f0948), 1080×1920, 30 fps.
# Whisper word timings: ~/workspace/ride-it-out/shorts/general-slocum/whisper_words.json
# (Whisper mis-transcriptions noted: "lamproom." for Lamp Room; "Sheik" for
#  Schaick; ".m.," for a.m. — the script text is authoritative; only the timings are used.)
# Script: ~/workspace/ride-it-out/shorts/general-slocum/script.md (gate PASS, 79 words)
# Facts: ~/workspace/ride-it-out/shorts/general-slocum-fact-pack-2026-12-08.md (approved only)
# Living-person check 8 Dec 2026: Captain William Henry Van Schaick b. 7 Dec 1837,
# d. 8 Dec 1927, aged 90 — DECEASED. All other named persons long deceased — CLEAR.
# Fact-pack rules baked into the build: death toll ONLY as "an estimated 1,021";
# NO 957 figure; NO age 68 for Van Schaick (he was 66); NO insurance-motive claim;
# NO pardon year 1912 / NO "served four years"; NO name for the 12-year-old boy;
# NO iron bars stated as fact; NO more than ~30 figures in any frame.

## Retimed shots (cuts at word starts or in pauses, never mid-word; Whisper frames exact)
| # | id | frames | dur | words covered |
|---|---|---|---|---|
| 1 | pier | 0–93 | 3.13 s | "On Wednesday, 15 June 1904," |
| 2 | deck | 94–259 | 5.53 s | "the steamer General Slocum left Manhattan with a church picnic, mostly women and children." |
| 3 | lamproom | 260–357 | 3.27 s | "At about 10 a.m., fire began in the Lamp Room." |
| 4 | crew | 358–449 | 3.07 s | "The crew had never drilled. The hoses burst." |
| 5 | lifeboats | 450–511 | 2.07 s | "The lifeboats were tied fast." |
| 6 | dust | 512–596 | 2.83 s | "The life preserver's cork had turned to dust." |
| 7 | map | 597–676 | 2.67 s | "Captain Van Schaick raced for North Brother Island," |
| 8 | burningship | 677–741 | 2.17 s | "and the wind fanned the flames." |
| 9 | grounded | 742–814 | 2.43 s | "An estimated 1,021 people died." |
| 10 | prison | 815–881 | 2.23 s | "Only the captain went to prison." + pause |
| 11 | street | 882–948 | 2.23 s | (pause) "Little Germany never recovered." + tail |

# Mid-shot still frames: 47, 176, 308, 425, 480, 554, 636, 709, 778, 848, 915.
# (Round F: S4 moved 403 → 425 — the burst is gated at f407, so f403 predates
#  the spray; f425 is full burst, burstK = 1.0.)
# End-state check frames: f0511 (S5 lifeboats lashed), f0596 (S6 dust fully spilled),
# f0676 (S7 steamer at the island), f0741 (S8 flames full), f0814 (S9 grounded hull).

# Deviations from the Arena 30 s shot list (real VO is 31.62 s, not 30 s):
# - S1/S2 split sentence 1 at "the" (f94): S1 is the hook wide with the date text,
#   S2 is the deck tracking shot over "the steamer General Slocum left Manhattan...".
# - S7/S8 split sentence 7 at "and" (f676): S7 is the map over "Captain Van Schaick
#   raced for North Brother Island,", S8 is the burning ship over "and the wind
#   fanned the flames." — the flames belong to the ship shot, not the map.
# - S11 is 67 f, NOT 1 s: the S10/S11 boundary is moved into the pause after
#   "prison." (f882, word "Little" starts f898) so the kicker shot is >= 60 f.
#   This is the gate's required fix for the writer's 1 s S11.
# - S10 covers "Only the captain went to prison." plus the 23 f pause after it.

## Per-shot plan
| # | Setting / light | Camera | Characters / poses / expressions | Effects & motion |
|---|---|---|---|---|
| 1 | Wide: bright June morning at the East 3rd Street recreation pier. The paddle steamer General Slocum docked at the pier, white hull, two funnels, paddle boxes, flags; wooden pier with posts, crates, barrels, a handcart; East River behind, Manhattan rooftops + a church spire across the water; sky, clouds. Light: morning | Wide from the pier, eye-level. pos (0,5.2,26) look (0,4.5,-6) fov 54 | 4 picnickers on the pier (mothers + children, Sunday clothes, picnic baskets, one waving) | Picnickers wave; flags flutter; river shimmer; paddle wheel turns slowly; camera drift. Text: "15 June 1904" (sky title, tracks camera). |
| 2 | On the steamer's deck, side tracking: white deckhouse, rail, lifeboat davits, funnels, flag; river + Manhattan skyline sliding past. Light: morning | HIGH tracking along the deck (round F: camera y 11.5, look y 3.5, fov 56 — the sightline from y 11.5 clears the lifeboat tops, ~y 4.7, to the walkers' FEET; at y 7.5 the boats hid everyone below the shoulders and the children entirely). pos rides deckX | ~12 stickmen in Sunday clothes in a loose line, 1.0 m apart (round F: 1.45 m spread the line over 16 m, only ~7 fit the portrait frame): mothers, children, a few men, picnic baskets, a small flag; one child waves | Group walks along the deck (walk cycles); flag flutters; river/wake slides past; camera tracks. The wooden deck reads as deck (planks visible along the walkway). |
| 3 | Close-up inside the forward cabin / Lamp Room: wooden walls, floor, ceiling, shelves with lamp-oil cans, coiled rope, straw pile, oily rags; a small orange flame creeping up from the straw. Light: lamproom (warm, dim) | Close-up, static, slight push-in | None | Flame grows (flameK f260–357, tongues scale up, glow brightens); smoke wisps rise; straw smoulders; camera drift. Fire must read as FIRE: orange tongues + yellow core + smoke + glow. |
| 4 | Medium, eye level on deck: four crew stickmen frozen, one holding a limp hose; the hose bursts and sprays water sideways; flames glow behind them through the deckhouse doorway. Light: fireDeck (warm orange from the fire) | Medium, eye level. pos on deck facing the crew | 4 crew (dark shirts, caps): one holds the hose (shock), one points (shock), two frozen (shock/sad); captain's silhouette at the wheelhouse behind | Hose burst: water spray fan (white-blue streaks) erupts at f407 ("burst."); mid-shot still at f425 (round F: f403 predated the burst, so no spray showed). The 4th crewman's arm is 'hang', NOT 'temple' (round F: the 'temple' pose draws a cuckoo swirl glyph next to the head — a stray orange spiral in the frame). Flames flicker behind; crew flinch; camera drift. |
| 5 | Low-angle medium on deck: lifeboats line the rail, lashed with thick rope, paint daubed at the seams; one crew stickman pulls at a rope; it does not move. Light: fireDeck | Higher/closer, aimed at the crew in the gap (round F: camera (-2, 5.4, 2.5) look (3.0, 4.2, -3.0) fov 56 — the old (-4, 4.2, 3.5) put the boat at x 4 dead centre in front of the crew). | 1 crew pulling the rope (strain, lean) at x 1.8, 2 crew behind watching (sad) at x 2.7/3.6 — ALL THREE STAND IN THE GAP between the boats at x 0 and x 4 (round F: x 3.6/5.2/6.0 put them directly behind the boat at x 4, only heads showed). | Rope stays taut (no give): the thick pull rope (r 0.07, lashRopeGroup, S5-only) runs from the crewman's hands over the top of the boat at x 4, with two wraps across that boat's top; the davit lashing ropes are r 0.05 (round F: 0.028 was invisible); paint daubs are 0.5×0.32 red-brown #9a4a28 (round F: the old daubs were #e8e0d0, the same colour as the white boats, so invisible). The crewman strains (lean + bob); flames flicker behind the deckhouse; smoke drifts; camera drift. |
| 6 | Extreme close-up: a mother's hands buckle a canvas life preserver onto a child; the canvas splits and PALE DUST spills out between her fingers. Light: closeup (warm deck light) | Extreme close-up, level, on the mother + child | Mother (long dress, hair bun, sad) leaning over the child, arms in 'belly' buckling — she reads as kneeling because the bulwark hides her lower legs; child (small, shock) standing | Dust spill: pale tan dust puffs drift DOWN from the split canvas (dustK f535–596), landing as a pale pile on the deck; the split in the canvas widens; mother flinches; camera drift. Dust must read as DUST (pale tan, slow, powdery), NOT water (no blue, no streaks). |
| 7 | Top-down map-style (~50 deg down): the river painted like a chart — parchment map plane with the East River, Manhattan shore, dotted route, the island marked. A small burning steamer streaks along the route toward the island. Light: map (bright chart light) | Steep high angle from the south. pos (0,34,22) look (0,2,-6) fov 51 | None (the steamer is a 3D model) | Steamer moves along the dotted route (round G: CONSTANT-rate run starting 80 f before the cut — k≈0.50 at f597, so the steamer is fully in frame with flames + smoke from the first frame; it follows the DRAWN route as a bezier, bow yawing with the tangent, and stops with its bow ~0.2 m off the island's south shore at f676); flames + smoke trail behind it; wind lines streak; camera drift. Text: "North Brother Island" — drawn ON the map canvas, large, legible (round G: label moved 15 px north + route ends ~2.6 m short, so the arriving steamer's bow/flame/mast/smoke clear both lines at f676). |
| 8 | Wide, tracking: the ship speeds along the river, flames streaming backward from bow to stern; wind lines drawn blowing across the water; smoke billowing. Light: fireDay | Wide tracking from the south bank, riding the ship | None on deck (figures are small, in the fire glow) — 2 crew silhouettes at the wheelhouse | Ship moves +x (shipK f677–741); flames stream backward (tongues angled aft, scale up); smoke billows; wind streaks (fxSpeed) blow across the water; wake churns; camera tracks. |
| 9 | Wide, high angle: the blackened hull sits GROUNDED just off the island shore — beached on sand, tilted, waterline visible, NOT sunk. Tugs sit nearby, a few small survivors helped onto the beach. Light: shoreDay | Wide high angle from the south-east | 3 survivors on the beach (helped by 2 rescuers), 1 survivor wading | Hull sits on sand (beach under it, not water); smoke wisps from the wreck; tugs bob; rescuers help survivors ashore; waves lap; camera drift. Text: "≈1,021 died (estimated)" (sky title, tracks camera). |
| 10 | Medium, static: a lone old captain stickman sits on a cot behind painted cell bars — stone cell, small high window, cot, blanket, tin cup. Light: cell (cold, dim) | Medium, static, through the bars | Captain Van Schaick, 66, grey hair + moustache, grey prison clothes, sad, seated on the cot (cot hides his legs) at x -60.50 (round F: -60.28 was dead centre between the bars in WORLD x, but the bars sit 2.4 m in front of him, so in projection the -60.00 bar fell on the right edge of his face; -60.50 is the ANGULAR middle of the gap, ~2.2 deg clear each side) | Bars read as PRISON (vertical iron bars + stone walls + small window, not a fence); the captain bows his head slowly; a shaft of light moves; camera drift. |
| 11 | Wide, slow push-in: an empty Little Germany street — cobblestones, row houses with SHUT doors, a church door CLOSED, a lamp post, a fallen leaf drifting; ONE child's hat lies in the road. Light: street (late-afternoon, quiet) | Wide, slow push-in down the street | None — the street is EMPTY | A single leaf drifts across the cobbles; the hat sits in the road (visible, centre frame); a curtain twitches in one window; camera push-in. The street must read as EMPTY/DESERTED. The church reads as a CHURCH (round F): the CLOSED door + round window + gold cross + two dark windows all sit on the WEST face (local x -2.5) — the face the camera sees. The old door/window were on the north face (local z -3.05), which the camera sees edge-on, so the church was a blank brick wall. |

## World layout (DECK = 2, y = ground)
- River station (S1, S2, S4, S5, S8, S9): East River water plane (riverMat, y 1.9, animated shimmer in worldState), wooden pier at the origin (S1), the steamer General Slocum (hull, paddle boxes, two funnels, deckhouse, rail, davits, lifeboats, flag) — docked at the pier for S1/S2/S4/S5, moving +x for S8, grounded at the island for S9 (separate beached copy at the island station). Manhattan skyline backdrop (low brick buildings + church spire) across the river; sky, clouds.
- Lamp Room station (S3) at (60, DECK, -30): room x 56..64, z -34..-26, floor y 2, ceiling y 5.2; shelves with lamp-oil cans, coiled rope, straw pile, oily rags; flame tongues + glow + smoke.
- Preserver station (S6) at (60, DECK, 30): a deck corner — rail, deckhouse wall, life preserver canvas prop, dust puffs; mother + child cards close to camera.
- Map station (S7) at (0, DECK, -60): a big parchment chart plane (river, shores, dotted route, island label drawn on the canvas) + a small 3D burning steamer model that moves along the route.
- Island shore station (S9) at (-60, DECK, -30): sand beach, grass bank, trees, the blackened hull beached on the sand, two tugs in the water, survivors on the beach.
- Cell station (S10) at (-60, DECK, 30): room x -64..-56, z 26..34, stone walls, floor, ceiling, cot, blanket, tin cup, small high window, iron bars across the front.
- Street station (S11) at (120, DECK, 30): cobbled street, row houses both sides, church with closed door, lamp post, child's hat in the road.
- Continuity: the steamer is white + clean in S1/S2, smoky in S4/S5, ablaze in S7/S8, blackened + grounded in S9. Flames/smoke are gated per shot in worldState.

## Characters (roman.js additions)
- vanschaick: Captain William Van Schaick, 66 — navy uniform, peaked cap, grey hair, grey moustache (S10, seated on the cot; S4 silhouette at the wheelhouse reuses the same outfit).
- crewman: 1904 deck crew — dark work shirt, flat cap (S4 x4, S5 x3).
- mother: 1904 mother — long dark dress, hair bun, white apron (S6; S2 picnic line reuses mother/picnicF).
- picnicM: 1904 gentleman — dark coat, straw boater (cap), moustache (S1/S2).
- picnicF: 1904 lady — long dress, wide hat (cap), (S1/S2).
- child1904 / child1904R / child1904G: children in Sunday clothes, varied coat colours (S1/S2/S6).
- rescuer: island rescuer — work shirt, cap (S9).
- Reuse existing: child, childR, childG, childB2 (blizzard pupil variants) for extra children.

## On-screen text (3 total, one per frame, never more)
1. "15 June 1904" — shot 1, sky title tracking the camera.
2. "North Brother Island" — shot 7, drawn ON the map canvas (large, legible).
3. "≈1,021 died (estimated)" — shot 9, sky title tracking the camera.
# The lifeboats' rope/paint, the preserver canvas, the cell bars carry NO text.
# The map's "EAST RIVER" label is small chart lettering on the canvas — part of
# the map drawing, not a text element; keep it small and subordinate to the island label.

## Quality bar
Complete environments everywhere (walls/floor/ceiling indoors; ground/sky/horizon outdoors). Multiple props per shot. At least one moving element per shot (waving, walking, flame growth, hose burst, rope strain, dust spill, steamer move, fire stream, tugs bobbing, head bow, leaf drift, camera drift on every shot). No frozen dioramas. Bar: the kit's soldier-test demo. Gate watches: S6 dust must read as dust not water; S7 island label legible + steamer visible; S9 hull beached not sunk; S10 bars read as prison not fence; S11 street empty/deserted with the hat visible; crowds <= ~30 figures per frame; fire reads as fire (orange flame, smoke, glow) in S3, S4, S7, S8, S9.
