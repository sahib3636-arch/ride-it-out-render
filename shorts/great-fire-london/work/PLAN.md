# PLAN — Great Fire of London / Samuel Pepys
# Voice: Zeno, 31.72 s, 80 words (~151 wpm), −14.00 LUFS. NEVER speed up the VO.
# Total frames = 975 (f0000–f0974), 1080×1920, 30 fps: 31.72 s of VO + a 0.78 s
# silent tail hold on the cheese (the parent pads the VO with 0.78 s silence).
# Whisper word timings are unchanged.
# Whisper word timings: ~/workspace/ride-it-out/shorts/great-fire-london/whisper_words.json
# Script: ~/workspace/ride-it-out/shorts/great-fire-london/script.md (gate PASS, 80 words)
# Facts: ~/workspace/ride-it-out/shorts/great-fire-london-fact-pack-2026-12-06.md (approved only)

## Retimed shots (cuts at word starts / pauses, never mid-word)
| # | id | frames | dur | words covered |
|---|---|---|---|---|
| 1 | lane | 0–96 | 3.20 s | "At about 1 a.m. on Sunday 2 September 1666," |
| 2 | bakery | 97–194 | 3.27 s | "a spark in a Pudding Lane bakery set London alight." |
| 3 | roofs | 195–258 | 2.13 s | pause + "Samuel Pepys, 33," |
| 4 | whitehall | 259–374 | 3.87 s | "told King Charles II only pulling down houses could stop it." |
| 5 | order | 375–438 | 2.13 s | "The King ordered it." (+ both pauses) |
| 6 | pulldown | 439–562 | 4.13 s | "In four days the fire took about 13,200 houses," |
| 7 | steeples | 563–634 | 2.40 s | "87 churches and old St Paul's." |
| 8 | six | 635–773 | 4.63 s | "Officially, six died. The true toll is unknown, likely higher." |
| 9 | garden | 774–849 | 2.53 s | "On the evening of 4 September, Pepys buried his Parmesan." (to "his") |
| 10 | navyoffice | 850–914 | 2.17 s | "Parmesan." + "The fire stopped short." |
| 11 | cheese | 915–974 | 2.00 s | "He dug it up." + 0.78 s silent tail hold on the cheese |

# Cut moves (fix round, 6 Dec 2026): S4/S5 cut f381 → f375 (12.52 s, the exact
# word boundary between "stop" and "it."); S11 extended to f974 for the 0.78 s
# silent tail hold (liftK reaches 1 at f945 and HOLDS to f974).

## Documented deviations from the 11-shot list (real VO vs the ~30.5 s draft)
- None remaining. The fix round (6 Dec 2026) removed both under-2 s deviations:
  shot 5 is now 64 f (2.13 s) after the S4/S5 cut moved f381 → f375, and shot 11
  is now 60 f (2.00 s) after the 0.78 s silent tail hold was added (f915–974).
- No shot was merged; all 11 shots from the gate-passed list are built.

## Per-shot plan
| # | Setting / light | Camera | Characters / poses / expressions | Effects & motion |
|---|---|---|---|---|
| 1 | Pudding Lane at night; leaning timber houses, bakery window glowing orange. Light: night | Wide, from street level, slow drift. pos (10,4.8,-0.5) look (-7,4.2,-4) fov 56 | 3 townsfolk running west away from the bakery (walk cycle, fast); handcart, barrels, crates dressing the cobbles | Bakery window glow flickers (bigger orange window + radial glow); smoke rises from the bakery chimney; clouds drift; moon. Text: "SUNDAY 2 SEPTEMBER 1666" (sky title). |
| 2 | Bakery interior, night. Brick oven with a real recessed mouth (dark interior, embers, brick surround), plank beside it, table with dough/loaves, sacks, barrel, shelf. Light: nightFire | Close-up, level. pos (68,3.1,0.8) look (67.8,3.1,-6.2) fov 50 | None (oven close-up) | Layered flame tongues with inner glow in the oven mouth; sparks land on the plank; fire glow pulses. |
| 3 | Rooftops of London, painted grid, orange glow spreading from one spot. Light: fire | Steep high angle (~55 deg down). pos (0,31,13) look (0,2,-6) fov 52 | None | Glow plane grows with spreadK (roofGlow); bigger flames + smoke at the centre house; a far row of houses closes the top of the frame. |
| 4 | Whitehall room: floor, walls, ceiling, window with orange glow, long table with papers + candles, throne, pictures, chandelier, rug. Light: interior | Medium, side-on. pos (62.5,3.7,1.5) look (69.5,3.1,-5) fov 50 | Pepys standing, R point toward window, expr stern; King seated on throne, expr stern | Candle flames flicker; Pepys's pointing arm + head bob on "only pulling down houses"; window glow pulses. |
| 5 | Same room, King's raised hand, orange window glow behind him. Light: interior | Close-up. pos (69.4,3.5,-1.8) look (70.4,3.4,-5.8) fov 36 | King seated 1.5 m west of the throne centre, R arm 'upHand' — a visible open palm against the orange window glow, expr stern; throne is a backdrop | Candle flicker; window glow; King's hand rises on "ordered". |
| 6 | Narrow timber street, strong east wind bending flames; workmen with hooks pull at one house front. Light: fire | Tracking side-on, x -16→-4. pos (-16,4.5,4)→(-4,4.5,4), look (-8,4,-4)→(-2,4,-4) fov 55 | 3 workmen pulling (reach arms, strain — gritted teeth, not grins) | Tall flames (2.0–2.4) at the house fronts lean west with the wind (lean 0.35 rad) and flicker, rising above the workmen; smoke columns drift west; house front tilts with pullK; embers/sparks. Text: "13,200 HOUSES". |
| 7 | Row of church steeples + big dome-less old St Paul's against a red sky. Light: fire | Raised, looking down more. pos (0,7,14) look (0,8,-22) fov 55 | None | Tall flames at the church bases (in front of the nave fronts), smoke columns rising and drifting; birds cross the red sky; low ruined walls + rubble dress the foreground. |
| 8 | Ashy street; six blanket-covered shapes in a receding row along z, ruined house edges at the sides, a broken cart, a horizon of smoke and ruins. Light: ash | Higher, looking down the row. pos (0,8,7) look (0,2,-3) fov 52 | None — the six shapes are 3D blanket mounds (elongated domes, 1.8 m, head + feet bulges, cloth-fold bunches), tasteful, no faces, no gore | Thin smoke wisps drift; embers glow in the ash; fog fades the horizon ruins. |
| 9 | Garden at dusk; Pepys + Sir William Penn lower a round Parmesan wheel into a pit; orange glow over the garden wall. Light: dusk | Eye-level, looking slightly up. pos (48,3.2,7.5) look (48,3.4,-1.5) fov 48 | Pepys (reach/lift, strain) + Penn (reach, strain); 3D hands grip the wheel as it lowers | Cheese wheel lowers into the pit's mouth (cheeseK 785–825); soil mound + clods; wall glow pulses; foreground bushes frame the bottom edge. Text: "EVENING, 4 SEPTEMBER" (fully in frame). |
| 10 | Navy Office house on Seething Lane stands intact; flames + cleared ground stop at its edge, ruins behind. Light: duskFire | Wide, slow push-in. pos (-14,7,5)→(-2,6,1.5) look (14,4,-7) fov 50 | 1 workman walking the cleared strip with a hook over his shoulder | 3D flame tongues flank the house on the cleared strip (west pair at the ruined stubs, east pair at a ruined stub, one small mid-strip); smoke drifts; strip dressed with a broken cart, crates, barrels, rubble; camera push-in. |
| 11 | Close-up: soil-covered hands lift the Parmesan wheel out of the dirt. Hold on the cheese. Light: dusk | Close-up. pos (47.8,3.4,2.6) look (48,2.4,-1) fov 40 | No cards — two 3D hands grip the wheel: palms on the rim, fingers lying on the top surface, forearms angling up-outward (they exit the frame at the top/sides) | Wheel + hands rise out of the pit (liftK, 2.05 → 2.90) and HOLD at the top for the 0.78 s silent tail; soil clods on the wheel; garden wall glow behind. |

## World layout (DECK = 2, y = ground)
- Street set (shots 1, 6, 10): cobbled street along x, x -45..45, z -14..14; timber
  houses both sides (z -8 north row, z +8 south row); bakery house at (-6,2,-8).
- Roof grid (shot 3): simple houses x -28..28, z -28..12, step 8.
- Bakery interior (shot 2): x 60..76, z -8..4.
- Whitehall interior (shots 4, 5): x 60..76, z -8..4 (same footprint, different set).
- Steeples (shot 7): churches at z -22, x -18..18; old St Paul's at (0,2,-24).
- Ash street (shot 8): pale ash plane x -30..30, z -20..20; six mounds in a
  receding row along z (x 0, z 1..-7.5), long axes along x; ruined house edges
  at (±3.5,-8/-7), broken cart at (2,-4), horizon ruins at z -25..-28.
- Garden (shots 9, 11): x 40..56, z -10..10; pit at (48,2,-1).
- Navy Office (shot 10): intact house at (18,2,-8) in the street set; ruins
  (burnt stubs x -12..0) + cleared dirt strip (x 2..14); flames flank the house
  ON the strip (x 3–4.5 west, x 20–21.5 east, one mid-strip at x 12); a ruined
  stub at (22,-4).

## Characters (roman.js additions)
- pepys: 17th-c gentleman — dark brown coat, white cravat (tie), dark hair, moustache.
- king: King Charles II — royal-blue coat, crimson cape, long dark hair, moustache,
  gold crown (new O.crown headgear in roman.js).
- penn: Sir William Penn — dark grey coat, grey hair, grey beard.
- Reused: worker (workmen), townM/townM2/crowdM (fleeing townsfolk, runner).

## On-screen text (3 total, one per frame, never more)
1. "SUNDAY 2 SEPTEMBER 1666" — shot 1, sky title.
2. "13,200 HOUSES" — shot 6, sky title.
3. "EVENING, 4 SEPTEMBER" — shot 9, sky title.

## Quality bar
Complete environments everywhere (walls/floor/ceiling indoors; ground/sky/horizon
outdoors). Multiple props per shot. At least one moving element per shot (flame
flicker, smoke drift, wind-bent flames, walking figures, lowering/rising cheese,
camera drift on every shot). No frozen dioramas. Bar: the kit's soldier-test demo.

## Build revisions (6 Dec 2026, after the first still review)
- Cameras moved into the street / tightened (lane, bakery, whitehall, order, six, navyoffice); steeples re-spaced to x ±6/±12; roofs fov 52.
- "13,200 HOUSES" board tracks the pulldown camera's look axis at 30 m out / 17 m up (sightline must clear the 8.8 m roof ridge); size 9×2.25.
- Flames scaled down (2.0–2.8 → 1.2–1.8); smoke opacity 0.28 → 0.18; cobbles (60,20); ash finer grain (20,20).
- Whitehall restaged (Pepys 66.5/-3.5, King on the throne at 71.5/-5.8, throne back lowered); courtier dropped — no clean spot in the narrow frame.
- S8 mounds taller/rounder, spacing 1.5 m, stubs removed; S10 flames moved to the house's west face; S11 hands rewritten (long fingers flat across the wheel top).
- Bucket runner cut (see BUILD_LOG.md). Shot boundaries unchanged.

## Fix round (6 Dec 2026, parent's stills-gate FAILED 7 of 11 — fixed, re-rendered, all 11 finals verified at full size)
- Timing: S4/S5 cut f381 → f375 (12.52 s, word boundary "stop"/"it."); total 952 → 975 f (0.78 s silent tail hold on the cheese, liftK clamps at 1 from f945); S5 64 f (2.13 s), S11 60 f (2.00 s) — the old under-2 s deviations are gone.
- S2: oven mouth rebuilt with real depth (recessed opening, dark interior, embers, brick surround); layered flame tongues; plank fully in frame with sparks; table/sacks/barrel/bucket at mid-ground; camera tightened (fov 50).
- S5: new 'upHand' arm pose + open-palm hand (roman.js/toon.js) framed against the orange window glow; King moved 1.5 m west of the throne centre; tighter camera, throne as backdrop; rug band cropped.
- S6: FACE.strain mouth "laugh" → "teeth" (the grin was a data bug); pulldown flames made taller (2.0–2.4) so they read through the whole tracking shot.
- S7: camera raised/tilted; base flames moved in front of the nave fronts (taller tongues + glow); black edge slabs re-dressed as low ruined walls with rubble.
- S8: mounds rebuilt as a receding row (long axes along x, side-on), head + feet bulges, cloth-fold bunches on the dome's surface; ruined house edges, broken cart, horizon ruins + spire tower pulled near the axis; embers/smoke repositioned in frame.
- S9: title board fully in frame (eye-level camera looking slightly up); 3D hands grip the wheel as it lowers into the pit's mouth (cheeseK 785–825, wheel ends at 2.05); both men strain; foreground bushes frame the lawn.
- S10: flames moved from behind-left (out of frame) to flank the house ON the cleared strip, with a ruined stub at the strip's east end; camera pulled back so the house is not a giant blank box; strip dressed (broken cart, crates, barrels, rubble); bottom-left blob gone.
- S11: wheel rebuilt as cheese (pale rind, rind speckles, no drum bands); hands rebuilt (palms on the rim, fingers lying on the wheel top, forearms angling up-outward to the shoulders, exiting at the top/sides); pit rebuilt as a shaft with dark interior walls + soil rim; wheel rises out of the pit and HOLDS at the top.
- S1/S3 (watch): lane re-dressed (second handcart, barrels, crates, third townsfolk) + bigger orange bakery window glow; roofs far row + bigger centre flames + spread glow.
- Splice discipline kept: the three .inc files remain verbatim substrings of main.js (verified after every edit round). No GitHub push, no Actions render, no master assembly, no subtitles in this round.
