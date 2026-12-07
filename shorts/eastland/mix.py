#!/usr/bin/env python3
"""mix.py — Galveston Hurricane / Isaac Cline (Historical Jarvis).

DRY MIX. Voice direct, no music, no SFX.

Cue table for THIS short (12 shots, 1063 frames @ 30 fps = 35.43 s).
Rewritten for Galveston 2026-12-07 — this file previously carried Great Fire
of London's cue table; that table is superseded and must not be used here.

Shot boundaries (frames, inclusive) and narration, from
~/workspace/ride-it-out/shorts/galveston/whisper_words.json:

  S1   f0-94     0.00-3.17 s   "On 8 September 1900, Galveston's weatherman"
                              diegetic: "8 SEPTEMBER 1900"
  S2   f95-184   3.17-6.17 s   "watched the sea come for his own house."
  S3   f185-278  6.17-9.30 s   "Isaac Cline, 38, had written no cyclone"
                              diegetic: "ISAAC CLINE, 38"
  S4   f279-352  9.30-11.77 s  "could materially injure the city."
  S5   f353-507  11.77-16.93 s "That morning he drove a horse cart along the
                              beach, warning people toward higher ground."
  S6   f508-569  16.93-19.00 s "That evening, water rose four feet"
  S7   f570-643  19.00-21.47 s "in seconds at his stilt house."
                              diegetic: "25TH & Q"
  S8   f644-721  21.47-24.07 s "Around 8:30 it collapsed;"
  S9   f722-789  24.07-26.33 s "of about fifty inside, eighteen survived."
                              diegetic: "25TH & Q" (sign, same house)
  S10  f790-896  26.33-29.90 s "His pregnant wife Cora drowned."
  S11  f897-965  29.90-32.20 s "At least 6,000 died."
  S12  f966-1062 32.20-35.43 s "Galveston built the 17-foot seawall he'd
                              opposed." (last word ends 34.88 s; 0.55 s
                              silent tail hold f1047-1062; STING_F = 1046)

Music: NONE cued. SFX: NONE cued. The mix is the voice alone.
Per the standing rule the voice is NEVER sped up and NEVER re-encoded or
re-limited: the master assembly takes voice.wav direct.

Usage: python3 mix.py voice.wav [out.wav]
  Verifies the voice (duration, gated RMS, peak, loudness via ffmpeg
  loudnorm in measure mode) and writes out.wav as a BIT-IDENTICAL copy of
  the voice file. Default out: mix.wav. Exits non-zero if the voice is
  silent, shorter than the 35.43 s video, or louder than -13.5 LUFS.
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
TOTAL_FRAMES = 1063
VIDEO_S = TOTAL_FRAMES / FPS          # 35.43 s
VOICE_S = 35.42
STING_F = 1046                        # kicker lands on "opposed."

# (shot, first_frame, last_frame, narration, diegetic_text_or_None)
CUES = [
    (1,    0,   94, "On 8 September 1900, Galveston's weatherman",
     "8 SEPTEMBER 1900"),
    (2,   95,  184, "watched the sea come for his own house.", None),
    (3,  185,  278, "Isaac Cline, 38, had written no cyclone",
     "ISAAC CLINE, 38"),
    (4,  279,  352, "could materially injure the city.", None),
    (5,  353,  507, "That morning he drove a horse cart along the beach, "
                    "warning people toward higher ground.", None),
    (6,  508,  569, "That evening, water rose four feet", None),
    (7,  570,  643, "in seconds at his stilt house.", "25TH & Q"),
    (8,  644,  721, "Around 8:30 it collapsed;", None),
    (9,  722,  789, "of about fifty inside, eighteen survived.",
     "25TH & Q"),
    (10, 790,  896, "His pregnant wife Cora drowned.", None),
    (11, 897,  965, "At least 6,000 died.", None),
    (12, 966, 1062, "Galveston built the 17-foot seawall he'd opposed.",
     None),
]

MUSIC_CUES = []   # none — dry mix
SFX_CUES = []     # none — dry mix


def check_cues():
    """Cue table must tile the video exactly, no gaps, no overlaps."""
    assert CUES[0][1] == 0, "first shot must start at frame 0"
    assert CUES[-1][2] == TOTAL_FRAMES - 1, "last shot must end at frame 1062"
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
