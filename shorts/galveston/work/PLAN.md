# PLAN — Galveston Hurricane / Isaac Cline
# Voice: Zeno, 35.42 s, 79 words (~134 wpm), −14.00 LUFS. NEVER speed up the VO.
# Total frames = 1063 (f0000–f1062), 1080×1920, 30 fps.
# Whisper word timings: ~/workspace/ride-it-out/shorts/galveston/whisper_words.json
# Script: ~/workspace/ride-it-out/shorts/galveston/script.md (gate PASS, 79 words)
# Facts: ~/workspace/ride-it-out/shorts/galveston-fact-pack-2026-12-07.md (approved only)
# Living-person check 7 Dec 2026: Isaac Cline d. 1955, Cora Cline d. 1900, Joseph Cline d. 1955 — CLEAR.

## Retimed shots (cuts at word starts, never mid-word; Whisper frames exact)
| # | id | frames | dur | words covered |
|---|---|---|---|---|
| 1 | city | 0–94 | 3.17 s | "On 8 September 1900, Galveston's weatherman" |
| 2 | office | 95–184 | 3.00 s | "watched the sea come for his own house." |
| 3 | desk | 185–278 | 3.13 s | "Isaac Cline, 38, had written no cyclone" |
| 4 | topo | 279–352 | 2.47 s | "could materially injure the city." |
| 5 | beach | 353–507 | 5.17 s | "That morning he drove a horse cart along the beach, warning people toward higher ground." |
| 6 | street | 508–569 | 2.07 s | "That evening, water rose four feet" |
| 7 | stilthouse | 570–643 | 2.47 s | "in seconds at his stilt house." |
| 8 | interior | 644–721 | 2.60 s | "Around 8:30 it collapsed." |
| 9 | collapse | 722–789 | 2.27 s | "Of about fifty inside, eighteen survived." |
| 10 | nightwater | 790–896 | 3.57 s | "His pregnant wife Cora drowned." |
| 11 | plank | 897–965 | 2.30 s | "At least 6,000 died." |
| 12 | seawall | 966–1062 | 3.23 s | "Galveston built the 17-foot seawall he'd opposed." |

# Deviations from the Arena 30 s shot list (real VO is 35.42 s, not 30 s):
# - Shot 3 now covers "Isaac Cline, 38, had written no cyclone" (f185-278); shot 4
#   (top-down storm swirl) covers "could materially injure the city." (f279-352) —
#   the swirl bouncing off the island visualises the belief. No shot merged.
# - Shot 6/7 split: S6 covers "That evening, water rose four feet" (street, water
#   sheet); S7 covers "in seconds at his stilt house." (exterior dusk, 25TH & Q).
# - Shot 8 (interior, water line jumping) covers "Around 8:30 it collapsed."
#   (the line jumps + the room shudders as "collapsed" lands); shot 9 (wide
#   collapse) covers "Of about fifty inside, eighteen survived."
# - Shot 10 (top-down night water) covers "His pregnant wife Cora drowned.";
#   shot 11 (Cline + three girls on the plank, looking back at empty water)
#   covers "At least 6,000 died."; shot 12 (seawall coda) covers the kicker.
# - Every shot >= 60 f (min 62 f, S6). No under-2 s deviations.

## Per-shot plan
| # | Setting / light | Camera | Characters / poses / expressions | Effects & motion |
|---|---|---|---|---|
| 1 | Flat island city, low rooftops, Gulf along the north edge, grey-green sky. Light: stormDay | Wide, from the south-east looking north-west across the city to the sea. pos (30,14,30) look (-10,2,-25) fov 55 | None (city wide) | Clouds drift; sea foam strip pulses; camera drift. Text: "8 SEPTEMBER 1900" (sky title, tracks camera). |
| 2 | Weather Bureau office interior: floor/walls/ceiling, window with the sea + rain beyond, desk, barometer, weather map. Light: office | Medium, Cline between camera and window, sea visible through the window behind him. pos (68,3.3,-1.0) look (68,3.2,-6.5) fov 44 | Cline standing at (68,DECK,-5.5), L hang R point toward the window, expr shock, head bob on "watched" | Rain streaks outside the window; sea plane beyond rises slightly; Cline idle + head turn. |
| 3 | Desk close-up: Cline seated writing, papers + inkwell + lamp, barometer + weather map on the wall behind. Light: office | Close-up, level. pos (72.5,3.8,1.8) look (69.0,3.0,-4.0) fov 46 | Cline seated (DECK-0.5) at (69.5,DECK-0.5,-3.2), L hang R reach (writing), expr calm | Lamp glow flickers gently; pen hand bobs as he writes. Text: "ISAAC CLINE, 38" on a board at (66.8,4.7,-6.5), floating 1.5 m in front of the north wall — the wall mount occluded the text (see BUILD_LOG). |
| 4 | Island from a steep high angle: sand island in dark sea, storm swirl drifting toward it and bouncing off. Light: stormTop | Steep high angle (~50 deg down). pos (-70,22,-30) look (-70,2,-50) fov 50 | None | Swirl group rotates + drifts toward the island then away (swirlK); waves move; clouds drift. |
| 5 | Beach, side view: sand strip, sea to the north, horse cart tracking east, townsfolk ahead walking inland. Light: stormDay | Tracking side-on, camera rides with the cart. pos (cartX-1,4.0,40) look (cartX+1.2,2.8,22) fov 58 | Cline seated on the cart bench, L belly (reins) R wave (waving at the people), expr stern; 3 townsfolk walking inland ahead (cartX+3.5/4.5/5.5, z beachWalkZ2 lerp(25,27) — only the first two are in frame at the right edge) | Horse trot (legs + bob), cart wheels spin, Cline waves (wv), townsfolk walk, waves + foam move. |
| 6 | Street near the Gulf: houses, thin sheet of water on the cobbles, townsfolk walking inland away from the waves. Light: stormDark | Wide, from the street looking north to the sea. pos (-2,6,7) look (-2,2.2,-14) fov 58 | 4 townsfolk walking inland (+z), x [-4,-2.7,-1.3,0] centred on the look axis, expr shock, walk cycle | Rain falls; water sheet rises/ripples; waves at the street end; walkers move. |
| 7 | Stilt house on a street corner at dusk, dark water lapping at its stilts, street sign "25TH & Q". Light: dusk | Wide, low angle from the south. pos (-70,4.8,36) look (-69.3,5.5,16) fov 50 | None (exterior) | Rain; water laps at the stilts (plane y oscillates); house shudders slightly at the end (tiltK). Text: "25TH & Q" (street sign on a post at local (1.5,2.4,6.2) — z 6.2 clears the post's south face, which z-fought and hid the H at z 6). |
| 8 | Inside the stilt house: room with floor/walls/ceiling, painted water line on the wall that jumps upward, stick feet standing in the water. Light: interiorNight | Inside the room, looking at the north wall + water line. pos (-70,6.2,27) look (-70,5.9,15) fov 54 | 6 figures (townM/townF/townM2/crowdM/crowdF/child) standing in the rising water, x -71.5..-68.5, z 18.0+(seed%3)*0.8, expr shock/strain, shifting + bobbing | Water line jumps up on "collapsed" (waterK f670-692); interior water plane rises; lamp swings; room shudders. |
| 9 | Wide: the house tilts and breaks apart in black waves, planks flying. Light: nightStorm | Wide, from the south. pos (-70,7,36) look (-70,5,18) fov 52 | None (figures are in the water as small cards at the house base — 3 tiny figures clinging to planks) | collapseK f730-780: house tilts, roof separates, walls split, debris planks fly outward, black waves surge, rain. |
| 10 | Top-down night water scattered with wreckage and tiny stick figures clinging to it. Light: nightSea | Steep high angle (~50 deg down). pos (-70,14,-28) look (-70,4,-52) fov 48 | 5 tiny figures (s 0.65) clinging to planks, clustered within +-5 m of the look axis, bobbing | Wreckage bobs on the swell; moon at (-75,10,-100); waves move; figures bob. Sea is unlit slate-blue (seaDarkMat MeshBasicMaterial '#2a3f4e'); foam patches are waveCrestMat, not flat white. |
| 11 | Close-up: Cline and three small stick girls cling to a plank; he looks back at the empty water. Light: nightSea | Close-up, low. pos (-98,3.6,-44) look (-98,2.9,-52) fov 44 | Cline (s 1) + 3 girls (s 0.55, dresses, expr sad), all clinging (arms belly), Cline headTilt back toward the empty water | Plank bobs on the swell; water moves; girls bob; faint dawn glow on the horizon; moon at (-75,10,-100) (out of frame in S11, in frame in S10). |
| 12 | Daylight over a flat field of debris. A long pale 17-foot seawall at the sea's edge, tiny Cline beside it. Light: dayClear | Wide, slow push-in. pos (0,8,8) look (0,4.5,-30) fov 52 | Tiny Cline (s 1, far) standing at the seawall base, expr calm | Push-in; waves beyond the wall; clouds drift; debris field dressed. |

## World layout (DECK = 2, y = ground)
- Far ground: sand plane 2000x2000 at y 1.5 under everything (flat island, no hills).
- City (S1, S6): sand ground x -45..45, z -35..15; house rows both sides of a street along x; church + spire at (-20,-18); palms; sea plane z -60..-35 (north edge) with foam strip.
- Office (S2, S3): interior x 60..76, z -8..4, floor y 2, ceiling y 5.4; window on the north wall (x 66..70) with sea + rain outside; desk at (69.5,-3); barometer on the west wall, weather map on the east wall.
- Topo island (S4): sand disc centred (-70,-52) r 20x13; dark sea plane x -130..-30, z -80..-20; storm swirl group above.
- Beach (S5): sand strip x 55..125, z 10..40; sea plane z -2..12; cart travels x 66..108 along z 24.
- Stilt house (S7, S8, S9): house at (-70,20), platform y 5 (3 m stilts), body y 5..8, roof to ~9.5; interior room x -74..-66, z 14..22, open south side; dark water plane around the base y 2.35.
- Night water (S10, S11): same dark sea plane as topo (x -130..-30, z -80..-20); wreckage + tiny figures spread (-100..-40, -70..-35); plank at (-98,-52).
- Seawall (S12): debris field x -40..40, z -30..10; seawall tbox(60,5.2,1.5) along z -26; sea beyond (z < -26); tiny Cline at (2,DECK,-23).

## Characters (roman.js additions)
- cline: 1900 weatherman — dark suit, white shirt + dark red tie, dark hair, moustache, round spectacles (O.glasses, O.tie — reuse spencer's).
- girl1/girl2/girl3: Cline's three daughters, small (s 0.55 in shot 11) — dresses in muted blue/rose/green, dark hair. (Fact pack: do not name them.)
- Reused: townM/townF/townM2 (Mount Pelée versions: brown shirt + straw cap / coral dress / blue shirt), crowdM/crowdF/crowdM2 (1937 onlookers), child (small boy, blue coat).

## On-screen text (3 total, one per frame, never more)
1. "8 SEPTEMBER 1900" — shot 1, sky title tracking the camera.
2. "ISAAC CLINE, 38" — shot 3, sky title tracking the camera.
3. "25TH & Q" — shot 7, diegetic street sign on a post at the corner.

## Quality bar
Complete environments everywhere (walls/floor/ceiling indoors; ground/sky/horizon outdoors). Multiple props per shot. At least one moving element per shot (rain, waves, horse trot, cart wheels, walking figures, swirl drift, water rise, collapse, plank bob, camera drift on every shot). No frozen dioramas. Bar: the kit's soldier-test demo.

## Fix rounds (applied after the first stills)
- Round B: S1/S2/S3/S4/S6/S9/S12 cameras re-framed (see table); night sea brightened; foam ring flattened to a thin ring; topo island made a flat cylinder; tiny houses kept on the disc; swirl tightened; Cline onto the cart bench; S8 figures narrowed; S10 figures bigger (s 0.5) and clustered; moon repositioned per shot.
- Round C: S2 window sea lighter + thinner foam; S5 camera lower/closer; S6 camera pulled north of the south row; S8 camera lower; S9 camera closer; S10 camera closer + moon low on the horizon; night foam patches fainter.
- Round D: S6 walkers centred on the look axis; S10 figures s 0.65; night sea changed to UNLIT MeshBasicMaterial '#2a3f4e' (toon sea would not brighten under the night light); S3 board moved to z -6.5 (decisive test — full text renders); night foam patches rotated; moon (-78,6,-85).
- Round E: S10 figures clustered within +-5 m of the look axis (the +-10 m spread put three outside the 14-degree half-FOV); foam patches switched to waveCrestMat; moon (-75,10,-100) so it fits whole in frame.
- Round F: S5 camera back to z 40, fov 58; townsfolk inland walk shortened to lerp(25,27) so the first two stay in frame (the third is out of frame right — the cart + horse + three people ahead cannot all fit side-on at a readable size).
- Round G: S7 camera pulled back + look shifted east so the roof fits and the "25TH & Q" sign is in frame.
- Round H: S7 sign moved to z 6.2 — its own post (south face at z 6.12) z-fought and hid the H at z 6.
- Parent's stills-gate fix rounds, 7 Dec 2026 (all 12 stills re-verified at full size, PASS):
  - Round 1: S2 real window (sea + stilt-house silhouette, Cline in profile pointing, white bar + brown box removed, rug); S3 writing hand + pen, barometer + map onto the north wall, panelled door, floor dressed (rug/books/paper ball); S4 spiral rebuilt (white/grey bands), island south half dressed (houses/palms/road), all houses in frame; S5 horse rebuilt (head/neck/legs/harness), camera tighter, dunes/tufts/driftwood/gulls/townsfolk added; S8 water line as a dark wet stain rising with waterK, floor water with sheen + lamp reflection + ripple rings, table moved out of frame; S9 sign moved clear of its post, roof fits, figures on the steps at s 0.7; S10 figures lying flat on planks (lieFront), foam as wave-texture patches, moon fully in frame; S12 sea band widened (crests beyond z -45), wall with brick courses + coping + buttresses, sky filled.
  - Round 2: S2 camera look raised (desk corner reduced); S3 wall items enlarged; S4 spiral plane 14 -> 12 m; S5 townsfolk pulled in, clouds lowered, dunes moved into frame; S6 sheen added; S7 lamp glow moved in front of the lamp head; S8 camera moved east (stairs out of frame), water stain widened; S12 block texture repeat 6 -> 3, crests moved beyond z -45.
  - Round 3: S2 camera north (z -0.3 -> -1.0); S3 barometer 0.9 -> 1.3 m, map 1.2 -> 1.8 m, board x 66.8 -> 67.3; S4 spiral 2 arms / 2.2 turns / narrower bands, plane 12 -> 10 m; S5 look cx+1.2, fov 58, third townsfolk +5.0, clouds far north, dunes low + sandMat, tufts/driftwood bigger; S6 sheen opacity 0.25; S7 cornerGlow 2.2x1.4 at opacity 0.85; S8 chairs to the figures' depth, figure spread widened; S12 seawallBlocks rewritten 2x2 large clean blocks, repeat (2,1), buttresses plain warm concrete, clouds far north.
  - Round 4: S2 camera north again (z -1.5) + Cline east (x 67.6) — desk corner gone; S3 board renderOrder 1 + onto the lintel (y 4.85) — the curtain had been drawing over the "I" (billboard renderOrder -1); S5 fov 60, look cx+1.0, third townsfolk +4.7; S6 five foreground foam patches (the stretched sheen was too sparse); S8 chairs to the north wall (z -2.5, x +/-2.8).
  - Rounds 5-6 (S5 only): foreground townsfolk spread (dx 0/0.7/1.3), background second pulled in (+5.0 -> +4.0), then the group pulled toward the cart (base +3.5 -> +3.0, dx 0/0.6/1.0) — the frame's right edge is at ~cartX+4.9, not +5.2.
- Final stills: stills/final/ (12 frames, one per shot, all re-verified at full size 7 Dec 2026). Contact sheet: stills/sheet_final.jpg (1890x960, 7x2).
