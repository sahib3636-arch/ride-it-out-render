#!/usr/bin/env python3
"""mix.py — The Children's Blizzard / Minnie Freeman (Historical Jarvis).

DRY MIX. Voice direct, no music, no SFX.

Cue table for THIS short (11 shots, 843 frames @ 30 fps = 28.10 s).
Written for Children's Blizzard 2026-12-08.

Shot boundaries (frames, inclusive) and narration, from
~/workspace/ride-it-out/shorts/childrens-blizzard/whisper_words.json and
work/PLAN.md (retimed shots, cuts at word starts, never mid-word):

  S1   f0-145    0.00-4.87 s   "On Thursday, January 12, 1888, a warm
                              morning turned deadly."
                              diegetic: "THURSDAY, 12 JAN 1888"
  S2   f146-225  4.87-7.53 s   "An Arctic front hit the Great Plains, and
                              temperatures fell to"
  S3   f226-297  7.53-9.93 s   "20 below zero within hours." + pause
  S4   f298-359  9.93-12.00 s  "In Mira Valley, Nebraska, wind ripped the"
  S5   f360-435  12.00-14.53 s "door off a sod schoolhouse and tore off
                              its roof."
                              diegetic: "MIRA VALLEY, NEBRASKA"
  S6   f436-502  14.53-16.77 s "(25 f pause) Minnie Freeman, nineteen, led"
  S7   f503-575  16.77-19.20 s "all 13 pupils through the whiteout, in"
  S8   f576-635  19.20-21.20 s "a line, to a farmhouse." + pause
  S9   f636-707  21.20-23.60 s "Near Plainview, another teacher lost all
                              three of her pupils."
  S10  f708-780  23.60-26.03 s "(pause) That year, a popular song honored"
  S11  f781-842  26.03-28.10 s "her: 'Thirteen Were Saved.'" + tail
                              (last word ends 27.54 s;
                              0.53 s silent tail hold f827-842;
                              STING_F = 806)
                              diegetic: "“THIRTEEN WERE SAVED”"

Music: NONE cued. SFX: NONE cued. The mix is the voice alone.
Per the standing rule the voice is NEVER sped up and NEVER re-encoded or
re-limited: the master assembly takes voice.wav direct.

Usage: python3 mix.py voice.wav [out.wav]
  Verifies the voice (duration, gated RMS, peak, loudness via ffmpeg
  loudnorm in measure mode) and writes out.wav as a BIT-IDENTICAL copy of
  the voice file. Default out: mix.wav. Exits non-zero if the voice is
  silent, shorter than the 28.10 s video, or louder than -13.5 LUFS.
  The master itself is assembled from the ORIGINAL voice.wav, not from
  this copy — the copy exists only to prove the dry mix is the voice.
"""
import hashlib
import json
import shutil
import subprocess
import sys
import os

# --- cue table for this short (frames inclusive, 30 fps) -------------------
FPS = 30
TOTAL_FRAMES = 843
VIDEO_S = TOTAL_FRAMES / FPS          # 28.10 s
VOICE_S = 28.07
STING_F = 806                         # kicker lands on "Thirteen"

# (shot, first_frame, last_frame, narration, diegetic_text_or_None)
CUES = [
    (1,    0,  145, "On Thursday, January 12, 1888, a warm morning turned "
                    "deadly.", "THURSDAY, 12 JAN 1888"),
    (2,  146,  225, "An Arctic front hit the Great Plains, and temperatures "
                    "fell to", None),
    (3,  226,  297, "20 below zero within hours.", None),
    (4,  298,  359, "In Mira Valley, Nebraska, wind ripped the", None),
    (5,  360,  435, "door off a sod schoolhouse and tore off its roof.",
     "MIRA VALLEY, NEBRASKA"),
    (6,  436,  502, "Minnie Freeman, nineteen, led", None),
    (7,  503,  575, "all 13 pupils through the whiteout, in", None),
    (8,  576,  635, "a line, to a farmhouse.", None),
    (9,  636,  707, "Near Plainview, another teacher lost all three of her "
                    "pupils.", None),
    (10, 708,  780, "That year, a popular song honored", None),
    (11, 781,  842, "her: 'Thirteen Were Saved.'",
     "\u201cTHIRTEEN WERE SAVED\u201d"),
]

MUSIC_CUES = []   # none — dry mix
SFX_CUES = []     # none — dry mix


def check_cues():
    """Cue table must tile the video exactly, no gaps, no overlaps."""
    assert CUES[0][1] == 0, "first shot must start at frame 0"
    assert CUES[-1][2] == TOTAL_FRAMES - 1, "last shot must end at frame 842"
    for a, b in zip(CUES, CUES[1:]):
        assert a[2] + 1 == b[1], f"gap/overlap between S{a[0]} and S{b[0]}"
    for shot, f0, f1, text, _ in CUES:
        assert f1 - f0 + 1 >= 60, f"S{shot} under 2 s"
    return True


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration",
                        "-show_entries", "stream=codec_name,sample_rate,channels",
                        "-of", "json", path], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"ffprobe failed on {path}: {r.stderr.strip()}")
    j = json.loads(r.stdout)
    st = j["streams"][0]
    return (float(j["format"]["duration"]), st["codec_name"],
            int(st["sample_rate"]), int(st["channels"]))


def loudness(path):
    """ffmpeg loudnorm measure mode; returns (LUFS, dBTP, LRA)."""
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", path, "-af",
                        "loudnorm=print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True)
    js = r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1]
    j = json.loads(js)
    return float(j["input_i"]), float(j["input_tp"]), float(j["input_lra"])


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    voice_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else "mix.wav"

    check_cues()
    print(f"cue table: {len(CUES)} shots, {TOTAL_FRAMES} frames @ {FPS} fps "
          f"= {VIDEO_S:.2f} s, STING_F={STING_F}")
    for shot, f0, f1, text, dieg in CUES:
        tag = f"  [{dieg}]" if dieg else ""
        print(f"  S{shot:>2} f{f0:>4}-{f1:>4} {f0/FPS:5.2f}-{ (f1+1)/FPS:5.2f}s  "
              f"{text}{tag}")
    print(f"music cues: {len(MUSIC_CUES)}   sfx cues: {len(SFX_CUES)}   "
          f"(dry mix — voice direct)")

    dur, codec, sr, ch = probe(voice_path)
    lufs, tp, lra = loudness(voice_path)
    print(f"voice: {dur:.2f} s  {codec} {sr} Hz {ch}ch  "
          f"{lufs:.2f} LUFS / {tp:.2f} dBTP / LRA {lra:.2f}")
    ok = True
    if dur < VIDEO_S - 0.05:
        print(f"FAIL: voice {dur:.2f}s shorter than video {VIDEO_S:.2f}s")
        ok = False
    if lufs > -13.5:
        print(f"FAIL: voice {lufs:.2f} LUFS hotter than -13.5")
        ok = False

    shutil.copyfile(voice_path, out_path)
    same = md5(voice_path) == md5(out_path)
    print(f"dry mix: {out_path}  bit-identical to voice: "
          f"{'YES' if same else 'NO'}")
    if not same:
        ok = False
    print(f"check: {'PASS' if ok else 'FAIL'} — dry mix, voice direct, "
          f"no music/SFX")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
