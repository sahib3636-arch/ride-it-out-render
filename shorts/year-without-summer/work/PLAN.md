# The Year Summer Never Came — shot plan (PLAN.md)
Short #2, idea 2. Script: `../script.txt` (78 words, gate PASS).
Voice: `voice.wav` / `voice.mp3` — **Gemini TTS, voice Zeno, model gemini-3.8-flash-tts, one take**.
Duration **36.61 s, 1099 frames @30fps, 2.13 words/s (127.8 wpm)** — the slow pace the user demanded after the Krakatoa voiceover was rejected as too fast. DO NOT speed the voice up; the shots are built to the full 36.61 s.
Timing: `~/workspace/ride-it-out/shorts/year-without-summer/zeno-test/whisper/phrases.json` (Whisper words on the Zeno VO — pauses fall at sentence ends; true speech starts f0, last word ends f1080, 18 frames of trailing silence).
Supersedes the Kokoro-timed plan (32.10 s, 963 frames, same 11 shots and geometry — only frame timing changed). The stills rounds below were shot on the Kokoro timing; the geometry fixes they drove still stand.
Stills before full render. No captions. Max 1 text element per frame (3 total, all approved).

## Sentence times (verified, Zeno)
| # | frames | seconds | sentence |
|---|--------|---------|----------|
| S1 | 0-174 | 0.00-5.80 | April 1815: Mount Tambora erupts, the largest eruption in recorded history. |
| S2 | 196-227 | 6.54-7.56 | Ash fills the sky. |
| S3 | 247-388 | 8.24-12.94 | By June 1816, snow falls in New England and crops fail across Europe. |
| S4 | 415-588 | 13.84-19.60 | At Lake Geneva, rain traps Lord Byron, Percy Shelley, Mary Shelley and Doctor Polidori indoors. |
| S5 | 612-713 | 20.40-23.78 | Byron proposes a contest: each writes a ghost story. |
| S6 | 745-927 | 24.82-30.90 | Mary, eighteen, bored and sleepless, has a waking dream: a young scientist bringing a creature to life. |
| S7 | 956-1009 | 31.88-33.64 | Frankenstein, published 1818. |
| S8 | 1031-1080 | 34.36-36.00 | A volcano's winter made the monster. |
| tail | 1081-1098 | 36.00-36.61 | trailing silence / freeze hold |

Key words: "erupts" f79-103 (boom f77, 2 frames before) | "snow falls" f297-319 | "crops fail" f349-369 | "Lake Geneva" f417-430 | "rain traps" f452-466 | "Byron proposes" f612-637 | "dream" f834-848 | "life." f921-927 (twitch f919) | "Frankenstein" f956 | "1818" f986-1009 | "monster." f1074-1080.

## Shots (11) — all ≥2 s
| id | frames | words | setting | light | camera | action / effects / SFX cue |
|----|--------|-------|---------|-------|--------|------------------------------|
| erupt | 0-174 | S1 | Tambora island, wide low angle | day | low wide, slow push-in; kick + white flash f77-82 on "erupts" | Cone volcano centre-frame, ash column rises after the boom (fxDust dark). Text: "APRIL 1815" (one element, bottom-centre). SFX: deep boom f77 + debris crash. |
| ashsky | 175-246 | S2 | pale sky, ash spreading | ash | wide, looking up, slow tilt up | Big dark ash-cloud billboard grows across the sky and covers the sun; ash drift FX. SFX: low whoosh f175. |
| field | 247-348 | S3a | New England corn field | cold | close-up on corn stalks, slow push-in | Snowflakes settle on green corn; snow ground fades in, caps appear on stalks. Flash f247-250 (time jump 1815→1816). Text: "JUNE 1816". SFX: snowfall hush f247. |
| farmer | 349-414 | S3b | crop rows | cold | tracking alongside the farmer | Farmer walks the rows (walk(), 1.1 m/s), stops f394, head bows at the withered crops. SFX: soft thud on the stop f394. |
| villa | 415-492 | S4a | Villa Diodati by Lake Geneva | rain | wide, slow creep | Villa + lake in pouring rain (scrolling rain plane). SFX: rain bed f415-599. |
| window | 493-599 | S4b | villa window, interior | warm | close-up through the window gap | Four writers at the window (Byron dark cape, Percy blond/teal, Mary purple dress/tired, Polidori grey/moustache), watching the rain. SFX: rain continues. |
| table | 600-744 | S5 | interior, table by fireplace | warm | steep high angle (NOT true top-down — cards are vertical billboards and vanish edge-on from above) | Four around the table; Byron raises one finger (arm 'up', grin) as he proposes the contest; fireplace flame flickers, embers rise. SFX: fireplace crackle f600-744. |
| bed | 745-848 | S6a | Mary's bedroom | night | close-up on the bed, window with rain behind | Mary lies along the bed (card roll 80°, head west on the pillow, eyes open, 'tired'); blanket over her lower half; rain streaks on the window. SFX: rain returns f745-848. |
| dream | 849-955 | S6b | dream bubble | dream | close-up on the bubble + lab table | Bubble ring frames the scientist leaning over the table; the creature lies on it, hand twitches f919 (2 frames before "life.") with a small puff. SFX: dream sting f849 + ting on the twitch. |
| desk | 956-1030 | S7 | desk | warm | close-up on the desk | Book slides onto the desk f956-971 (thud f962); Mary behind the desk reaches toward it. Flash f956-959 (time jump →1818). Text: "1818". SFX: book thud. |
| closing | 1031-1098 | S8 + tail | Tambora silhouette | dusk | wide, slow pull-out, freeze on the silhouette for the tail | Volcano smokes in silhouette; the ash cloud above takes the shape of the creature's head and shoulders (creatureAsh billboard). SFX: low sting f1031. |

## Grammar checks
- No two consecutive shots share place+camera: volcano-wide / sky-wide-up / field-close-up / field-tracking / villa-wide / window-close-up / interior-high-angle / bedroom-close-up / dream-close-up / desk-close-up / volcano-wide-dusk. Shots 8-10 are three consecutive close-ups in three different places (bed, dream bubble, desk) — check in the stills that they read as distinct beats. PASS by construction; verify visually.
- Text: 3 elements total, max 1 per frame ("APRIL 1815" shot 1; "JUNE 1816" shot 3; "1818" shot 10). All must read correctly, not mirrored.
- Characters never freeze: idle() on every card, blinkAt blinks, head bob on stressed words ("erupts", "crops fail", "proposes").
- Every hold creeps; no static frame for 4+ frames. Flashes only on the eruption (f74-79) and the two time jumps (f219-222, f784-787).

## World layout (one continuous world, stations along x/z)
- Sea: engine water shader plane at y=0.
- Tambora island centred (0,2,-30): sand disc, volcano cone r=14 h=18, glowing cracks after the boom, ash column FX.
- Ash sky billboard (0,58,-48): grows across shot 2.
- Field station (-55,2,5): corn-ground disc, 35 stalk cones with snow caps, snow-ground disc (fades in), 2 falling-snow billboards.
- Villa station (60,2,-20): grass disc, plaster villa (10×7×6) + pyramid roof, front wall built from pieces with a real window opening (gap x 58..62, y 3..6), dark interior back wall, rain plane at (60,6,-12).
- Interior station (60,2,20): stone floor disc, fireplace (stone + dark firebox + flame billboard + embers), round table + 4 stools.
- Bedroom station (-55,2,-30): plaster floor disc, bed (frame + mattress + pillow + blanket), window with rain plane at (-52.5,4.5,-27).
- Dream station (0,2,20): lab table, dream-bubble billboard (0,6.5,16).
- Desk station (0,2,45): stone floor disc, desk + book (slides on with bookSlide).
- Closing: Tambora island again + creatureAsh billboard (0,36,-40), dusk light.

## Engine notes
- `web/main.js`: world replaced between `// ---------- world ----------` and `// ---------- cards ----------`; worldState(S, f) consumes worldAt values (boom, ashSpread, snow, rainVilla, rainBed, fire, dream, bookSlide, ashShape, twitch). DECK=2.
- `web/story.js`: SHOTS/camAt/dofAt/worldAt/actorsAt/fxAt rewritten for the 11 shots. BOOM_F=74, TWITCH_F=775.
- `web/roman.js`: new outfits byron/percy/mary/polidori/farmer/scientist/creature + FACE.tired. After any cast edit: `cat web/toonbase.js web/roman.js > web/toon.js`.
- `web/paint.js`: new painters snowGround, cornGround, fireGlow, bookCover, rainStreaks, ashCloud, creatureAsh, dreamBubble, snowflakes.
- `web/motion.js`: use camFromKeys/idle/blinkAt/walk/q; story.js inlines its own camera keys (Krakatoa style).
- Narrow vertical frame: horizontal half-width = d·tan(hfov/2), hfov from vfov and 0.5625 aspect. At 4 m and fov 40 that is ±0.8 m — stage characters in depth, keep faces clear of rails/posts, camera out of roofs/bushes, foreground props >2 m away.
- Timing gotcha (fixed in the venv, not in the kit): faster-whisper fails two ways on this machine — (1) huggingface_hub chokes on the runtime's proxy env vars (InvalidURL ':1]'), fix is `HF_HUB_OFFLINE=1 env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY -u all_proxy -u ALL_PROXY -u no_proxy -u NO_PROXY`; (2) the venv's PyAV rejects the `metadata_errors` kwarg — fix is work/whisper_timing.py, which patches av.open before delegating to timing.whisper_words(). Run timing as: `HF_HUB_OFFLINE=1 env -u ... ~/workspace/explainer-shorts/whisper-env/bin/python work/whisper_timing.py voice.mp3 work`.
- Voice venv: ~/workspace/voice/kokoro-venv (torch 2.15.0+cpu, kokoro, soundfile). Kokoro model + faster-whisper model are cached in ~/.cache/huggingface/hub — no download needed.

## Stills to render (after the build)
`node render.mjs stills/a "0,74,110,180,250,315,385,455,550,655,745,775,825,915,962"` then `python3 sheet.py stills/a stills/sheet_a.jpg`. Inspect every frame: APRIL 1815 legible, eruption reads, ash cloud spreads, snow on corn legible + JUNE 1816, farmer walk/stop reads, villa + rain reads, four writers distinguishable at the window, Byron's raised finger reads at the table, Mary in bed reads (lying, not standing), dream bubble + scientist + creature read, book + 1818 legible, creature-shaped ash reads in the closing shot, no frozen holds, no hero hidden behind props.

## Stills rounds 2–5 (all inspected at full size)

Round 2 (`stills/sheet_b.jpg`, 14 frames, 6.85 s/frame) — PASS: erupt f0/f110, bed f655 (Mary visible lying on the bed), desk f825 (1818 legible), closing f915/f962 (creature-ash reads, clouds dimmed). Still FAILING — 7 items, fixed in round 3:
1. Ash sky (f180): ash billboard rendered as a small dark blob of overlapping circles against flat grey — fxDust rings read as soap bubbles.
2. Field (f250): only ONE stalk visible — a single green cone dead centre; the other 20 stalks invisible.
3. Farmer (f315): farmer OUT OF FRAME (left edge) — camera keys did not track his walk position.
4. Window (f455): NO figures visible — the villa body box (10x7x6 at z -25..-19) is SOLID and filled the window gap; the four figures at z=-21 were inside the box.
5. Table (f550): figures still small (~15-20% of frame height); Byron's raised finger needed a full-size check.
6. Dream (f745/f775): bubble barely visible (only a faint arc) — the 10 m bubble was wider than the frame at 12.5 m.
7. Desk (f825): the volcano peeked in behind Mary at the top-right.

Round 3 (`stills/sheet_c.jpg`, 11 frames, 7.07 s/frame) — fixes applied: (1) ash billboard bigger (40x20) and denser (42 puffs, alpha .95); (2) field rows z>9 removed, camera back to z=13, fov 45; (3) farmer camera tightened; (4) villa door moved to the left wall piece x=56.5; (5) table camera lowered to y=7, 9 m out; (6) Mary-in-bed INVISIBLE — root cause: card `roll` is in RADIANS in drawActors, roll:80 spun the card ~13 turns; fixed to roll:1.4 (also affected the creature); (7) dream station moved to x=10; (8) desk station moved to x=-10. Plus: JUNE 1816 plaque moved to (-55,4.6,7.5), 1818 plaque to (-10,4.6,40); white clouds dimmed to 0.45 opacity in dusk/night/ash; dream bubble ring thickened (lineWidth 16) + faint fill; night light brightened (hemi 0.95, sunI 1.1).
Result: field f250, farmer f315, villa f385, bed f655, desk f825, closing f915 all PASS. Still failing — round 4:
- f180 ashsky: STILL a faint grey wash — the fxDust cards were the soap-bubble rings; the ashSky billboard alone is too faint (ashSpread 0.42 mid-ramp x 0.95 opacity).
- f250 field: reads as a field now, but stalks are thin cones (r=0.14) — only the centre one reads clearly.
- f315 farmer: in frame now but the camera keys still drift him to the edge.
- f455 window: figures visible but small, with a black void above them (gap y 3..6, heads only y 3..4.3).
- f550 table: reads well, but Percy/Polidori are half out of frame at the edges; the fireGlow billboard floats above the fireplace like an orange balloon.
- f745 dream: bubble ring is a big arc on the left, scientist pushed to the bottom-left corner, half out of frame — the eastward look shift (12,4.5,19) pushed him out.
- f825 desk: reads well, but the volcano still peeks behind Mary at the top-right.

Round 4 (`stills/sheet_d.jpg`, 7 frames, 7.46 s/frame) — fixes applied:
- Ash sky: removed both fxDust ash cards (they were the bubble rings); ash light sky made PALE (skyHor '#d8d0c0', skyTop '#8a90a0') so the dark cloud reads against it; ashSky billboard 60x30 at (0,45,-40); opacity ramp `min(1, ashSpread*2.2)*0.95` (full darkness by mid-shot); puffs darkened to rgba(30,28,26,1); 'ash' dropped from the cloud-dimming list.
- Field stalks: r=0.22, h=1.8, x step 1.0 (15/row, 3 rows = 45 stalks), caps r=0.24 h=0.4 at y=3.6.
- Farmer camera: DYNAMIC tracking in camAt (not keyed) — pos (fx+0.8, 4.2, -1.5), look (fx, 3.1, 5), fov 38, shot from the NORTH so stalk rows sit behind him.
- Villa body: shrunk to (10,7,3) at (60,5.5,-25) (z -26.5..-23.5, north of the figures); roof at (60,10.6,-25); back wall to z=-23.2.
- Table camera: pos (60,7.5,30), fov 44 (all four figures in frame).
- FireGlow billboard: (60,2.7,14.15), 1.2x1.2 — inside the firebox opening, not above the fireplace.
- Dream bubble: 6x6 at (10,5,14); dream look angled east (12,4.5,19).
- Desk: backdrop wall (4x4 plaster at (-10,4,42.5)) + 1818 plaque moved onto it (2.5x0.625 at (-10,4.9,42.7)).
Result: ashsky f180, window f455, table f550, desk f825, closing f915 all PASS. Still failing — round 5:
- f745 dream: bubble ring now fully visible but FLOATS above the table like a disconnected halo (bubble at z=14, table at z=20 — different depths); scientist small and tucked in the bottom-left corner.

Round 5 (`stills/sheet_e.jpg`, 2 frames, 12.51 s/frame) — fixes applied: dream bubble moved to (16,5,20), directly above the lab table at the same depth so the ring encloses scientist + creature; dream station moved to x=16 (table, bubble, actors, twitch FX) so the volcano is out of frame; camera closer — pos (16,4.8,29), look (16,4.2,20), fov 44; dof focus (16,4.2,20). Result: f745 + f775 (twitch) both PASS — bubble ring encloses the scene, scientist ~35% of frame height with shocked expression, creature on the table, twitch dust puff visible at f775. The volcano cone still shows at the left edge as a distant mountain — reads as landscape, accepted.

FINAL (`stills/sheet_final.jpg`, 11 frames: 110,180,250,315,385,455,550,655,745,825,915, 7.28 s/frame) — ALL 11 SHOTS PASS. Stills gate complete. Ready for GitHub push + Actions render (NOT done by this build — parent agent's call).

## Zeno re-time stills (28 Nov 2026, after the voice swap to Gemini Zeno)
`stills/sheet_zeno.jpg`, 12 frames: 110,210,300,380,450,550,670,790,900,921,990,1060 (7.50 s/frame). All 11 shots PASS on the stretched plan: eruption + APRIL 1815 legible, ash cloud reads, JUNE 1816 + snow-capped stalks legible, farmer in frame walking, villa + rain reads, four writers distinct at the window, table reads with all four in frame, Mary lying in bed reads, dream bubble encloses scientist + creature, twitch puff visible at f921. ONE FIX: desk f990 — the "1818" plaque was clipped by the frame top (digits cut). Moved the plaque down in `web/main.js` (y 4.9 → 4.5, still on the backdrop wall above Mary's head). Re-rendered f990 + f1030 (`stills/zeno2/`): "1818" fully legible with margin. Stills gate complete for the Zeno plan. Ready for GitHub push + Actions render.
