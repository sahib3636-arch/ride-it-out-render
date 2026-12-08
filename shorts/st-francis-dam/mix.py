#!/usr/bin/env python3
"""mix.py — St. Francis Dam / William Mulholland (Historical Jarvis).

DRY MIX. Voice direct, no music, no SFX.
Cue table: 12 shots, 1044 frames @ 30 fps = 34.80 s. Voice 34.81 s,
-14.03 LUFS / -0.87 dBTP, NEVER sped up, never re-encoded or re-limited:
the master assembly takes voice.wav direct.
Usage: python3 mix.py voice.wav [out.wav]
Verifies duration/loudness and writes a BIT-IDENTICAL copy (default mix.wav).
"""
import hashlib
import json
import shutil
import subprocess
import sys
import os

FPS = 30
TOTAL_FRAMES = 1044
VIDEO_S = TOTAL_FRAMES / FPS          # 34.80 s
VOICE_S = 34.81
STING_F = 993                         # kicker lands on "Just"

# (shot, first_frame, last_frame, narration, diegetic_text_or_None)
CUES = [
    (1,    0,  102, "March 12, 1928: dam keeper Tony Harnischfeger", "MARCH 12, 1928"),
    (2,  103,  204, "reports muddy water leaking from the St. Francis Dam.", "ST. FRANCIS DAM"),
    (3,  205,  308, "William Mulholland, self-taught builder of Los Angeles's aqueduct,", None),
    (4,  309,  403, "inspects for about two hours. He blames nearby road construction", None),
    (5,  404,  465, "and dismisses it.", None),
    (6,  466,  552, "About twelve hours later, at 11:57 p.m.,", "11:57"),
    (7,  553,  639, "the dam collapses. 12.4 billion", None),
    (8,  640,  745, "gallons race to the Pacific, demolishing a powerhouse and", None),
    (9,  746,  805, "wrecking over a thousand houses.", None),
    (10, 806,  891, "More than 400 people die. Investigators", None),
    (11, 892,  967, "find the site's rock unsuitable.", None),
    (12, 968, 1043, "Mulholland: 'Just fasten it on me.'", None),
]

MUSIC_CUES = []   # none — dry mix
SFX_CUES = []     # none — dry mix


def check_cues():
    """Cue table must tile the video exactly, no gaps, no overlaps."""
    assert CUES[0][1] == 0, "first shot must start at frame 0"
    assert CUES[-1][2] == TOTAL_FRAMES - 1, "last shot must end at frame 1043"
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
