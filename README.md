# ride-it-out-render

Render machine for the RIDE IT OUT cartoon Shorts pipeline. The render runs on
GitHub-hosted runners (public repo = free, unlimited Actions minutes on the
standard 4 vCPU / 16 GB Linux runner), because the local machine is too slow
and RAM-starved for frame-by-frame rendering (~11 s/frame locally).

## What this is

A vertical animated cartoon short pipeline: flat 2D bean-head characters
(canvas-drawn "cards" with ink outlines) in a colourful 3D world rendered
with three.js in headless Chromium (Playwright, SwiftShader CPU WebGL), at
1080x1920, 30 fps. Voice is unchanged; music/SFX sit at 50% of the voice
level (-6 dB, gated RMS).

Pipeline: script -> voiceover -> timing (`timing.py`) -> shot plan ->
stills review (`render.mjs` + `sheet.py`) -> sound (`audio.py` stems ->
`mix.py`) -> render (`render.mjs`) -> finish (`finish.sh`).

## Layout

- `engine/` — the renderer: world helpers, cards, ink pass, lens blur, grade
  (`main.js`), painted textures (`paint.js`), cast drawing (`roman.js`).
- `tools/` — `setup.sh` (new project), `render.mjs` (frames),
  `sheet.py` (contact sheets), `timing.py` (word timings), `mix.py`
  (gated-RMS level lock: music exactly -6 dB vs voice, SFX capped),
  `finish.sh` (encode + QA).
- `example/soldier/` — the worked example, "The Soldier Who Never Left"
  (19.7 s, 8 shots).
- `shorts/soldier-test/` — the example built as a working project; the
  workflow renders this by default.

## Run a render

Actions -> `render` -> Run workflow, with inputs:

- `project` — project directory under `shorts/` (default `soldier-test`)
- `frames` — frame range `START-END`, e.g. `0-59`
- `shards` — number of parallel render jobs (frames are split evenly)

The render job installs Node 24, Playwright + Chromium, renders its shard's
frames, and uploads them as an artifact. The assemble job downloads all
shards, builds a contact sheet (`sheet.jpg`) and a test MP4 (`test.mp4`),
and uploads them as the `render-result` artifact. Download it from the
run's Artifacts section.

No secrets are needed. Nothing is published or uploaded anywhere.

## Licences

- three.js r160 (`shorts/soldier-test/web/lib/three.module.js`): MIT,
  Copyright 2010-2023 Three.js Authors.
- Toon Pen library (`toonbase.js`, derived from `toon.ts`): MIT, from
  github.com/mromidev/claude-animated-shorts.
- The engine, tools, and soldier example come from a cartoon-short
  workflow kit shared by its creator (Ricks Clips style stickman Shorts).
  The kit's own licence file was not included in the kit; the engine is
  used here as provided, with attribution above.
- `mix.py` was written for this project (gated-RMS level lock per the
  pipeline spec).

## What is NOT in this repo (deliberately)

No skill docs, no playbook, no reference clips, no scripts, no character
sheets, no voice audio, no credentials, no personal data. Only the render
engine, the tools, and the worked example.
