"""The Day Beer Drowned a Street — SFX stems only (kit rule: audio.py writes stems, mix.py mixes).

Music bed: DRY by decision. No suitable real recording is at hand and a
synthesised bed is banned (a synth bed was the prime suspect for the static
noise that got Episode 2 rejected). So music.wav is silence; mix.py will
report the music check as FAIL-on-silence, which is expected for a dry mix.

SFX: synthesised event cues only (splash, rumble, crash, scrape, clank, creak,
drip, coin clink, sting), per the kit's audio.py pattern. No continuous bed,
no ducking, no tanh. No fire-crackle-type SFX over the voice.
Times are frame-based from the Zeno voice timings (work/phrases.json, f/30).
"""
import numpy as np, wave

SR = 48000
DUR = 1003 / 30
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

def flow(d):
    """Flowing water: soft band-passed noise, steady, no sharp attacks."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 700) - lp_fast(noise(d), 180)
    env = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return (x * env * 0.45).astype(np.float32)

def splash(d=0.4):
    """A single splash: noise burst with a fast attack and a low gurgle tail."""
    n = int(d * SR); t = np.arange(n) / SR
    s = hp_fast(noise(d), 1200) * np.exp(-t * 8) * 0.7
    s += lp_fast(noise(d), 300) * np.exp(-t * 4) * 0.5 * np.sin(2 * np.pi * 90 * t)
    return s.astype(np.float32)

def scrape(d=0.5):
    """Iron hoop scraping down wood: high band noise sweeping down + a metallic ring."""
    n = int(d * SR); t = np.arange(n) / SR
    x = hp_fast(noise(d), 2500) * np.exp(-t * 2) * 0.5
    ring = np.sin(2 * np.pi * (620 - 300 * t / d) * t) * np.exp(-t * 3) * 0.25
    return (x + ring).astype(np.float32)

def groan(d=1.6):
    """Wood groaning under pressure: low sine bending down + creak ticks."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * (68 - 22 * t / d) * t) * np.exp(-t * 1.2) * 0.8
    s += lp_fast(noise(d), 400) * 0.4 * np.sin(np.pi * t / d) ** 2
    return s.astype(np.float32)

def drip():
    """A single water drip: short high blip with a fast decay."""
    n = int(0.25 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * (1400 - 600 * t / 0.25) * t) * np.exp(-t * 30) * 0.5).astype(np.float32)

def clink():
    """Coin clink: bright metallic ping, two partials."""
    n = int(0.6 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2800, 9), (4200, 12)]) * 0.4).astype(np.float32)

def rustle(d=0.4):
    """Paper rustle: short band noise burst."""
    n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(noise(d), 1800) * np.sin(np.pi * t / d) ** 2 * 0.4).astype(np.float32)

# ---------------- stems ----------------
music = np.zeros(N, np.float32)  # DRY: no bed (see header)
sfx = np.zeros(N, np.float32)
F = lambda f: f / 30

place(sfx, flow(6.2), F(0), 0.55)       # beer flowing down the flooded street (S1, f0-187)
place(sfx, splash(0.4), F(40), 0.6)     # a splash in the flood
place(sfx, splash(0.4), F(120), 0.5)    # another splash
place(sfx, groan(1.2), F(200), 0.5)     # brewery timbers creak as Crick walks in (S2)
place(sfx, scrape(0.5), F(300), 0.55)   # iron hoop scrapes down the vat (f300-315)
place(sfx, thunk(160, 0.3), F(315), 0.9)# hoop CLANKS onto the floor on "slip" (f317)
place(sfx, rustle(0.5), F(360), 0.4)    # quill on paper as Crick starts the note (S3)
place(sfx, groan(1.6), F(480), 0.6)     # the vat groans and bulges (S4a, f480-510)
place(sfx, rumble(1.6), F(540), 1.0)    # the vat BURSTS (f540, 2 f before "burst.")
place(sfx, crash(1.4), F(542), 0.7)     # staves + hoops crash down
place(sfx, whoosh(2.0), F(600), 0.6)    # wave roar as it hits the wall (S5)
place(sfx, crash(1.2), F(611), 0.8)     # the rear wall collapses on "broke" (f611)
place(sfx, splash(0.6), F(650), 0.6)    # wave splashes past the houses
place(sfx, flow(3.9), F(705), 0.4)      # water creeping under the wake-room door (S6)
place(sfx, drip(), F(750), 0.5)         # a drip in the quiet wake room
place(sfx, drip(), F(790), 0.5)         # another drip, on "wake."
place(sfx, rustle(0.4), F(830), 0.5)    # coroner lifts the sheet (S7)
place(sfx, sting(), F(868), 0.5)        # low sting on "God." (f868-875)
place(sfx, clink(), F(927), 0.7)         # coin clink on "back." (f927-935)
place(sfx, clink(), F(935), 0.5)         # a second coin settles
place(sfx, sting(), F(951), 0.85)        # closing sting on "The families got nothing."

def write_wav(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print(f"ok music.wav (silence, dry mix) + sfx.wav, {DUR:.2f}s @ {SR} Hz")
