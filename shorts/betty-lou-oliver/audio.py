"""The Woman Who Fell Seventy-Five Stories — SFX stems only (kit rule: audio.py writes stems, mix.py mixes).

Music bed: DRY by decision. No suitable real recording is at hand and a
synthesised bed is banned (a synth bed was the prime suspect for the static
noise that got Episode 2 rejected). So music.wav is silence; mix.py will
report the music check as FAIL-on-silence, which is expected for a dry mix.

SFX: synthesised event cues only (wind, rumble, crash, thud, ting, snap, whoosh,
saw, footsteps, sting), per the kit's audio.py pattern. No continuous bed,
no ducking, no tanh. No fire-crackle-type SFX over the voice.
Times are frame-based from the Zeno voice timings (work/phrases.json, f/30).
"""
import numpy as np, wave

SR = 48000
DUR = 1044 / 30
N = int(DUR * SR)
rng = np.random.default_rng(11)

def lp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def hp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (f / cutoff) ** 2 / (1 + (f / cutoff) ** 2); return np.fft.irfft(X, len(x)).astype(np.float32)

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

def ting(f0=2093):
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(f0, 4), (f0 * 1.5, 6), (f0 * 2, 8)]) * 0.3).astype(np.float32)

def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.5) * 1.2
    hit = lp_fast(noise(2.0), 900) * np.exp(-t * 6) * 0.8
    return (low + hit).astype(np.float32)

def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)

def wind(d):
    """Soft morning wind: low band noise, steady, no sharp attacks."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 400) - lp_fast(noise(d), 90)
    env = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return (x * env * 0.4).astype(np.float32)

def fall_whoosh(d=2.6):
    """A falling rush: band noise swelling then holding, with a rising edge."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 1100)
    env = np.minimum(1, t / 0.4) * (0.6 + 0.4 * np.sin(np.pi * t / d))
    return (x * env * 0.7).astype(np.float32)

def snap_crack():
    """Six cables snapping: a sharp metallic crack + a whip tail."""
    n = int(0.5 * SR); t = np.arange(n) / SR
    s = hp_fast(noise(0.5), 3000) * np.exp(-t * 25) * 0.9
    s += np.sin(2 * np.pi * (900 - 500 * t / 0.5) * t) * np.exp(-t * 12) * 0.4
    return s.astype(np.float32)

def saw(d=1.4):
    """A hand saw biting metal: rhythmic high scrape ticks."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    for k in range(int(d * 6)):
        tk = k / 6; i = int(tk * SR)
        tick = hp_fast(noise(0.12), 2200) * np.exp(-np.arange(int(0.12 * SR)) / SR * 30) * 0.5
        j = min(n, i + len(tick)); s[i:j] += tick[: j - i]
    return (s * np.sin(np.pi * t / d) ** 2).astype(np.float32)

def footsteps(n_steps=4, step_gap=0.45):
    """Soft shoe taps on a corridor floor."""
    out = np.zeros(int((n_steps * step_gap + 0.3) * SR), np.float32)
    for k in range(n_steps):
        i = int(k * step_gap * SR)
        tk = thunk(140, 0.12) * 0.5
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

# ---------------- stems ----------------
music = np.zeros(N, np.float32)  # DRY: no bed (see header)
sfx = np.zeros(N, np.float32)
F = lambda f: f / 30

place(sfx, wind(4.9), F(0), 0.5)        # foggy Manhattan morning wind (S1, f0-147)
place(sfx, rumble(1.2), F(161), 1.0)    # the bomber HITS the tower on "hits" (f161)
place(sfx, crash(1.4), F(163), 0.8)     # steel + glass crash as the hole opens
place(sfx, thunk(110, 0.35), F(327), 0.9)  # Betty is THROWN from her car (f327)
place(sfx, rumble(0.8), F(327), 0.5)    # the impact shudder through the hallway
place(sfx, ting(1568), F(471), 0.4)     # soft ting as Oscar appears in the thought bubble
place(sfx, footsteps(3, 0.5), F(558), 0.5)  # rescuers' steps as they carry Betty in (S5)
place(sfx, snap_crack(), F(637), 0.9)   # the cables SNAP on "snap." (f637)
place(sfx, fall_whoosh(2.6), F(681), 0.8)  # the car drops — rising fall whoosh (f681-750)
place(sfx, rumble(1.0), F(857), 0.4)    # soft air-cushion whoosh on "cushion" (f857)
place(sfx, thunk(70, 0.5), F(879), 0.7) # muffled landing thud on "landing." (f879)
place(sfx, saw(1.4), F(900), 0.5)       # saw biting the mangled roof (basement, f900-945)
place(sfx, footsteps(4, 0.45), F(917), 0.5)  # Betty's steps as she walks again (f917+)
place(sfx, sting(), F(989), 0.5)        # low sting on "record" (f989-998)
place(sfx, sting(), F(1029), 0.85)      # closing sting on the kicker's last word

def write_wav(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print(f"ok music.wav (silence, dry mix) + sfx.wav, {DUR:.2f}s @ {SR} Hz")
