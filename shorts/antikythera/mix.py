#!/usr/bin/env python3
"""mix.py — gated-RMS level lock for the cartoon-audio-short kit.

Usage: python3 mix.py voice.mp3 music.wav sfx.wav [out.wav]

Per SKILL.md (cartoon-audio-short):
  - Music sits at exactly 50% of the voice's gated RMS (-6.0 dB).
  - SFX sit at 50% or slightly less, with peaks capped at 0.7x the voice peak.
  - Only one linear gain plus a peak limiter goes on the whole mix.
  - No ducking or compression that would change this ratio.

Gated RMS: the voice is split into 20 ms frames; frames whose RMS is more
than 40 dB below the loudest frame are treated as silence and excluded.
The gated RMS is the RMS of the samples in the kept frames only, so long
pauses between sentences do not drag the level down.

Inputs may be mp3 or wav (any sample rate / channels); they are decoded with
ffmpeg to mono 16-bit PCM at the voice's sample rate. Nothing is pip-installed.
"""
import subprocess
import sys
import tempfile
import os
import wave

import numpy as np

GATE_DB = 40.0        # frames >40 dB below the loudest frame are gated out
FRAME_S = 0.020       # 20 ms frames for the gate
TARGET_RATIO = 0.5    # -6.0206 dB
SFX_PEAK_CAP = 0.7    # SFX peak <= 0.7x voice peak
OUT_PEAK = 0.99       # final peak limiter ceiling


def decode(path):
    """Decode any ffmpeg-readable audio file to mono float32 numpy, return (x, sr)."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp = tf.name
    try:
        r = subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "1",
             "-ar", "48000", "-sample_fmt", "s16", tmp],
            capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError(f"ffmpeg failed on {path}: {r.stderr.strip()}")
        with wave.open(tmp, "rb") as w:
            sr = w.getframerate()
            n = w.getnframes()
            pcm = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768.0
        return pcm, sr
    finally:
        os.unlink(tmp)


def frame_rms(x, sr):
    """Per-frame RMS (20 ms frames, last frame zero-padded)."""
    fl = max(1, int(round(FRAME_S * sr)))
    nfr = (len(x) + fl - 1) // fl
    padded = np.zeros(nfr * fl)
    padded[:len(x)] = x
    frames = padded.reshape(nfr, fl)
    return np.sqrt(np.mean(frames ** 2, axis=1))


def gated_rms(x, sr):
    """RMS over frames louder than (loudest frame - GATE_DB). Returns (rms, kept_frac)."""
    fr = frame_rms(x, sr)
    peak = fr.max() if len(fr) else 0.0
    if peak <= 0:
        return 0.0, 0.0
    thresh = peak * 10 ** (-GATE_DB / 20)
    keep = fr >= thresh
    if not keep.any():
        return 0.0, 0.0
    fl = max(1, int(round(FRAME_S * sr)))
    nfr = (len(x) + fl - 1) // fl
    padded = np.zeros(nfr * fl)
    padded[:len(x)] = x
    frames = padded.reshape(nfr, fl)
    kept = frames[keep]
    return float(np.sqrt(np.mean(kept ** 2))), float(keep.mean())


def dbfs(v):
    return 20 * np.log10(v) if v > 0 else float("-inf")


def fit_length(x, n):
    if len(x) >= n:
        return x[:n]
    return np.concatenate([x, np.zeros(n - len(x))])


def main():
    if len(sys.argv) < 4:
        print(__doc__)
        sys.exit(2)
    voice_path, music_path, sfx_path = sys.argv[1:4]
    out_path = sys.argv[4] if len(sys.argv) > 4 else "mix.wav"

    voice, sr = decode(voice_path)
    music, _ = decode(music_path)
    sfx, _ = decode(sfx_path)
    n = len(voice)
    music = fit_length(music, n)
    sfx = fit_length(sfx, n)

    v_rms, v_kept = gated_rms(voice, sr)
    v_peak = float(np.max(np.abs(voice))) if n else 0.0
    if v_rms <= 0 or v_peak <= 0:
        print("error: voice is silent, cannot set levels")
        sys.exit(1)

    # --- music: scale so its gated RMS is exactly 50% of the voice gated RMS
    m_rms, _ = gated_rms(music, sr)
    if m_rms <= 0:
        m_gain = 0.0
        print("warning: music stem is silent, gain 0")
    else:
        m_gain = (TARGET_RATIO * v_rms) / m_rms
    music_s = music * m_gain

    # --- sfx: scale to 50% gated RMS, then cap peaks at 0.7x voice peak
    s_rms, _ = gated_rms(sfx, sr)
    if s_rms <= 0:
        s_gain = 0.0
        print("warning: sfx stem is silent, gain 0")
    else:
        s_gain = (TARGET_RATIO * v_rms) / s_rms
    sfx_s = sfx * s_gain
    s_peak = float(np.max(np.abs(sfx_s))) if n else 0.0
    cap = SFX_PEAK_CAP * v_peak
    if s_peak > cap > 0:
        s_gain *= cap / s_peak
        sfx_s = sfx * s_gain
        s_peak = float(np.max(np.abs(sfx_s)))

    # --- assemble: one linear gain + peak limiter only (ratios preserved)
    mix = voice + music_s + sfx_s
    mix_peak = float(np.max(np.abs(mix))) if n else 0.0
    lin_gain = 1.0
    if mix_peak > OUT_PEAK:
        lin_gain = OUT_PEAK / mix_peak
        mix = mix * lin_gain
    # re-measure after the final gain. The gain is common to every stem, so
    # ratios are preserved — but the reference must be the gained voice too.
    v_rms_f = v_rms * lin_gain
    v_peak_f = v_peak * lin_gain
    m_rms_f, _ = gated_rms(music_s * lin_gain, sr)
    s_rms_f, _ = gated_rms(sfx_s * lin_gain, sr)
    s_peak_f = float(np.max(np.abs(sfx_s * lin_gain))) if n else 0.0

    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())

    print(f"voice : gated RMS {dbfs(v_rms):7.2f} dBFS  peak {dbfs(v_peak):7.2f} dBFS  "
          f"({v_kept * 100:.1f}% of frames kept)")
    print(f"music : gated RMS {dbfs(m_rms_f):7.2f} dBFS  "
          f"{dbfs(m_rms_f / v_rms_f) if m_rms_f > 0 else float('-inf'):6.2f} dB vs voice  "
          f"(target -6.02 dB, gain {m_gain:.4f})")
    print(f"sfx   : gated RMS {dbfs(s_rms_f):7.2f} dBFS  "
          f"{dbfs(s_rms_f / v_rms_f) if s_rms_f > 0 else float('-inf'):6.2f} dB vs voice  "
          f"peak {dbfs(s_peak_f):7.2f} dBFS = {s_peak_f / v_peak_f:.3f}x voice peak "
          f"(cap 0.700x, gain {s_gain:.4f})")
    print(f"mix   : peak {dbfs(float(np.max(np.abs(mix)))):7.2f} dBFS  "
          f"final linear gain {lin_gain:.4f}  wrote {out_path} "
          f"({len(pcm) / sr:.2f} s @ {sr} Hz)")
    # hard checks, printed for the operator to confirm
    m_db = dbfs(m_rms_f / v_rms_f) if m_rms_f > 0 else float("-inf")
    ok_music = abs(m_db - (-6.0206)) <= 0.1
    ok_sfx = (s_rms_f <= TARGET_RATIO * v_rms_f * 1.001) and (s_peak_f <= SFX_PEAK_CAP * v_peak_f * 1.001)
    print(f"check : music -6.0 dB vs voice: {'PASS' if ok_music else 'FAIL'} "
          f"({m_db:.2f} dB); sfx <= -6 dB and peak <= 0.7x: {'PASS' if ok_sfx else 'FAIL'}")
    sys.exit(0 if (ok_music and ok_sfx) else 1)


if __name__ == "__main__":
    main()
