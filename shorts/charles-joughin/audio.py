"""Charles Joughin — SFX stems only (kit rule: audio.py writes stems, mix.py mixes).

Music bed: DRY by decision. No suitable real recording is at hand and a
synthesised bed is banned (a synth bed was the prime suspect for the static
noise that got Episode 2 rejected). So music.wav is silence; mix.py will
report the music check as FAIL-on-silence, which is expected for a dry mix.

SFX: synthesised event cues only (sea wind, scrape + ice crack, bunk thud,
marching feet, davit creak, glass clink, chair thumps + splashes, running
steps, ship groan, water rush, lapping, stings), per the kit's audio.py
pattern. No continuous bed, no ducking, no tanh. No fire-crackle-type SFX
over the voice.
Times are frame-based from the Zeno voice timings (work/phrases.json, f/30).
"""
import numpy as np, wave

SR = 48000
DUR = 806 / 30
N = int(DUR * SR)
rng = np.random.default_rng(13)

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

def ting(f0=2093):
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(f0, 4), (f0 * 1.5, 6), (f0 * 2, 8)]) * 0.3).astype(np.float32)

def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.5) * 1.2
    hit = lp_fast(noise(2.0), 900) * np.exp(-t * 6) * 0.8
    return (low + hit).astype(np.float32)

def sea_wind(d):
    """Cold night sea wind + a slow water wash: low band noise, steady."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 400) - lp_fast(noise(d), 90)
    wash = lp_fast(noise(d), 250) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.35 * t))
    env = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return ((x + wash * 0.5) * env * 0.4).astype(np.float32)

def scrape(d=1.6):
    """Steel hull grinding on ice: a low grinding rumble + high ice crackle."""
    n = int(d * SR); t = np.arange(n) / SR
    grind = lp_fast(noise(d), 300) * 2.5 * np.sin(np.pi * t / d) ** 2
    crackle = hp_fast(noise(d), 2500) * np.exp(-t * 4) * 0.5
    for k in range(8):  # ice shards popping off
        tk = rng.uniform(0.05, d * 0.7); i = int(tk * SR)
        pop = hp_fast(noise(0.08), 3000) * np.exp(-np.arange(int(0.08 * SR)) / SR * 40) * 0.7
        j = min(n, i + len(pop)); crackle[i:j] += pop[: j - i]
    return (grind + crackle).astype(np.float32)

def creak(d=1.2):
    """A davit groaning under a lowering boat: a slow pitch-bent wooden groan."""
    n = int(d * SR); t = np.arange(n) / SR
    f = 180 - 60 * t / d
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) ** 2 * 0.5
    s += lp_fast(noise(d), 500) * np.sin(np.pi * t / d) ** 2 * 0.25
    return s.astype(np.float32)

def splash(d=0.7):
    """A chair hitting the sea: a quick burst + a low wash tail."""
    n = int(d * SR); t = np.arange(n) / SR
    burst = hp_fast(noise(d), 1200) * np.exp(-t * 12) * 0.8
    wash = lp_fast(noise(d), 400) * np.exp(-t * 3) * 0.4
    return (burst + wash).astype(np.float32)

def water_rush(d=2.0):
    """The ship sliding down: a rising wash of water + a deep groan under it."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 900)
    env = np.minimum(1, t / 0.3) * (0.5 + 0.5 * np.sin(np.pi * t / d))
    return (x * env * 0.7 + rumble(d) * 0.5).astype(np.float32)

def lap(d=2.4):
    """Cold water lapping while he treads: slow rhythmic slaps, quiet."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    for k in range(int(d * 1.6)):
        tk = max(0.0, k / 1.6 + rng.uniform(-0.08, 0.08)); i = int(tk * SR)
        slap = lp_fast(noise(0.25), 700) * np.exp(-np.arange(int(0.25 * SR)) / SR * 18) * 0.5
        j = min(n, i + len(slap)); s[i:j] += slap[: j - i]
    return (s * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)).astype(np.float32)

def footsteps(n_steps=4, step_gap=0.45, f0=140):
    """Shoe taps on a wood deck floor."""
    out = np.zeros(int((n_steps * step_gap + 0.3) * SR), np.float32)
    for k in range(n_steps):
        i = int(k * step_gap * SR)
        tk = thunk(f0, 0.12) * 0.5
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

# ---------------- stems ----------------
music = np.zeros(N, np.float32)  # DRY: no bed (see header)
sfx = np.zeros(N, np.float32)
F = lambda f: f / 30

place(sfx, sea_wind(3.6), F(0), 0.5)        # night sea wind + wash (S1, f0-109)
place(sfx, scrape(1.6), F(109), 1.0)        # the hull SCRAPES the iceberg on "struck" (f109-123)
place(sfx, rumble(0.9), F(109), 0.5)        # the shudder running through the ship
place(sfx, thunk(110, 0.35), F(198), 0.9)   # the bunk jolt as Joughin "felt it" (f198)
place(sfx, ting(1568), F(200), 0.3)         # the cup slides and ticks on the shelf
place(sfx, footsteps(8, 0.55), F(235), 0.5) # the 13 bakers march (f235-324)
place(sfx, creak(1.2), F(382), 0.8)         # the davit groans as Lifeboat 10 lowers on "left" (f382-412)
place(sfx, ting(2093), F(413), 0.4)         # the glass clinks as it lifts (f413)
place(sfx, thunk(160, 0.2), F(441), 0.5)    # first chair thumps over the rail (f441)
place(sfx, splash(0.7), F(449), 0.6)        # ...and splashes into the sea
place(sfx, thunk(160, 0.2), F(462), 0.5)    # second chair thump
place(sfx, splash(0.7), F(470), 0.6)        # second splash
place(sfx, footsteps(6, 0.35), F(548), 0.6) # Joughin RUNS aft (f548-607)
place(sfx, rumble(1.8), F(548), 0.6)        # the ship groans as the stern rises
place(sfx, water_rush(2.0), F(608), 0.8)    # the ship slides down, water rushes in (f608-670)
place(sfx, lap(2.4), F(671), 0.5)           # cold water lapping while he treads (f671-744)
place(sfx, sting(), F(777), 0.5)            # low sting on "swollen" (f777)
place(sfx, sting(), F(794), 0.85)           # closing sting on "feet." (f794)

def write_wav(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print(f"ok music.wav (silence, dry mix) + sfx.wav, {DUR:.2f}s @ {SR} Hz")
