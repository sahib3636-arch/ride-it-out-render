"""Krakatoa short — SFX stems only (kit rule: audio.py writes stems, mix.py mixes).

Music bed: DRY by decision. No suitable real recording is at hand — the only
ambience file in the workspace is the pilot's Wikimedia rain+thunder bed,
which is the wrong mood for a volcano/ocean/globe story, and a synthesised
hiss/noise bed is banned (a synth bed was the prime suspect for the static
noise that got Episode 2 rejected). So music.wav is silence; mix.py will
report the music check as FAIL-on-silence, which is expected for a dry mix.

SFX: synthesised event cues only (boom, rumble, whoosh, ting, sting), per the
kit's audio.py pattern. No continuous bed, no ducking, no tanh.
Times are frame-based from work/phrases.json (f/30).
"""
import numpy as np, wave

SR = 48000
DUR = 572 / 30
N = int(DUR * SR)
rng = np.random.default_rng(7)

def lp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def place(buf, sig, t0, gain=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if i < N and j > i: buf[i:j] += sig[: j - i] * gain

def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)

def thunk(f0=90, d=0.3):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 14)
            + lp_fast(noise(d), 1200) * np.exp(-t * 30) * 0.5).astype(np.float32)

def rumble(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp_fast(noise(d), 160) * 3 * np.minimum(1, t / 0.15) * np.exp(-t / (d * 0.45))
    return s.astype(np.float32)

def crash(d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n, np.float32)
    for k in range(14):
        tk = rng.uniform(0, d * 0.6); i = int(tk * SR); g = thunk(rng.uniform(60, 160), 0.35) * rng.uniform(0.3, 0.9)
        s[i:i + len(g)] += g[: n - i]
    s += lp_fast(noise(d), 2500) * np.exp(-t * 3) * 0.25
    return s

def ting():
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2093, 4), (3136, 6), (4186, 8)]) * 0.3).astype(np.float32)

def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.5) * 1.2
    hit = lp_fast(noise(2.0), 900) * np.exp(-t * 6) * 0.8
    return (low + hit).astype(np.float32)

def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)

# ---------------- stems ----------------
music = np.zeros(N, np.float32)  # DRY: no bed (see header)
sfx = np.zeros(N, np.float32)
F = lambda f: f / 30

place(sfx, rumble(1.6), F(95), 1.0)     # explosion boom on "exploded" (S1 ends f106)
place(sfx, crash(1.4), F(97), 0.7)      # debris crash
place(sfx, whoosh(0.5), F(170), 0.5)    # beach head-snap on "heard"
place(sfx, whoosh(0.6), F(201), 0.5)    # ring starts rippling (S3)
place(sfx, rumble(2.3), F(244), 0.9)    # pressure wave rolls out (S4)
place(sfx, whoosh(0.6), F(323), 0.5)    # ring sweeps oceans (S5)
place(sfx, whoosh(0.6), F(350), 0.5)    # ring sweeps continents (S6)
place(sfx, ting(), F(410), 0.55)        # circle closes (S7 ends f405)
place(sfx, ting(), F(465), 0.55)        # barometer needle jumps on "recorded"
place(sfx, sting(), F(492), 0.85)       # twist sting on "One volcano" (S9)

def write_wav(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print(f"ok music.wav (silence, dry mix) + sfx.wav, {DUR:.2f}s @ {SR} Hz")
