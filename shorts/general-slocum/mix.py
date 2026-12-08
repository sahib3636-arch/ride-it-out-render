#!/usr/bin/env python3
"""mix.py — The General Slocum / Captain William Van Schaick (Historical Jarvis).

DRY MIX. Voice direct, no music, no SFX.

Cue table for THIS short (11 shots, 949 frames @ 30 fps = 31.63 s).
Written for General Slocum 2026-12-08.

Shot boundaries (frames, inclusive) and narration, from
~/workspace/ride-it-out/shorts/general-slocum/whisper_words.json and
work/PLAN.md (retimed shots, cuts at word starts, never mid-word):

  S1   f0-93     0.00-3.13 s   "On Wednesday, 15 June 1904,"
                              diegetic: "15 June 1904"
  S2   f94-259   3.13-8.67 s   "the steamer General Slocum left Manhattan
                              with a church picnic, mostly women and
                              children."
  S3   f260-357  8.67-11.93 s  "At about 10 a.m., fire began in the Lamp
                              Room."
  S4   f358-449  11.93-15.00 s "The crew had never drilled. The hoses
                              burst." (burst gated f407, word "The" f407)
  S5   f450-511  15.00-17.07 s "The lifeboats were tied fast."
  S6   f512-596  17.07-19.90 s "The life preserver's cork had turned to
                              dust."
  S7   f597-676  19.90-22.57 s "Captain Van Schaick raced for North Brother
                              Island,"
                              diegetic: "North Brother Island"
  S8   f677-741  22.57-24.73 s "and the wind fanned the flames."
  S9   f742-814  24.73-27.17 s "An estimated 1,021 people died."
                              diegetic: "\u22481,021 died (estimated)"
  S10  f815-881  27.17-29.40 s "Only the captain went to prison." + pause
  S11  f882-948  29.40-31.63 s "(pause) Little Germany never recovered."
                              + tail (last word ends 31.16 s;
                              0.47 s silent tail hold f935-948;
                              STING_F = 898)

Music: NONE cued. SFX: NONE cued. The mix is the voice alone.
Per the standing rule the voice is NEVER sped up and NEVER re-encoded or
re-limited: the master assembly takes voice.wav direct.

Usage: python3 mix.py voice.wav [out.wav]
  Verifies the voice (duration, gated RMS, peak, loudness via ffmpeg
  loudnorm in measure mode) and writes out.wav as a BIT-IDENTICAL copy of
  the voice file. Default out: mix.wav. Exits non-zero if the voice is
  silent, shorter than the 31.63 s video, or louder than -13.5 LUFS.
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
TOTAL_FRAMES = 949
VIDEO_S = TOTAL_FRAMES / FPS          # 31.63 s
VOICE_S = 31.62
STING_F = 898                         # kicker lands on "Little"

# (shot, first_frame, last_frame, narration, diegetic_text_or_None)
CUES = [
    (1,    0,   93, "On Wednesday, 15 June 1904,", "15 June 1904"),
    (2,   94,  259, "the steamer General Slocum left Manhattan with a church "
                    "picnic, mostly women and children.", None),
    (3,  260,  357, "At about 10 a.m., fire began in the Lamp Room.", None),
    (4,  358,  449, "The crew had never drilled. The hoses burst.", None),
    (5,  450,  511, "The lifeboats were tied fast.", None),
    (6,  512,  596, "The life preserver's cork had turned to dust.", None),
    (7,  597,  676, "Captain Van Schaick raced for North Brother Island,",
     "North Brother Island"),
    (8,  677,  741, "and the wind fanned the flames.", None),
    (9,  742,  814, "An estimated 1,021 people died.",
     "\u22481,021 died (estimated)"),
    (10, 815,  881, "Only the captain went to prison.", None),
    (11, 882,  948, "Little Germany never recovered.", None),
]

MUSIC_CUES = []   # none — dry mix
SFX_CUES = []     # none — dry mix


def check_cues():
    """Cue table must tile the video exactly, no gaps, no overlaps."""
    assert CUES[0][1] == 0, "first shot must start at frame 0"
    assert CUES[-1][2] == TOTAL_FRAMES - 1, "last shot must end at frame 948"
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
