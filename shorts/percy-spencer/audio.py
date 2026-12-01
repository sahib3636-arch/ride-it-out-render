"""Emu War — SFX stems only (kit rule: audio.py writes stems, mix.py mixes).

Music bed: DRY by decision. No suitable real recording is at hand and a
synthesised bed is banned (a synth bed was the prime suspect for the static
noise that got Episode 2 rejected). So music.wav is silence; mix.py will
report the music check as FAIL-on-silence, which is expected for a dry mix.

SFX: synthesised event cues only (outback wind, wheat rustle, emu
footfalls/calls, office murmur + map tap, boots + crate thump, water lap,
metal clank + yank, engine rattle + bounce, paper rustle + truck engine,
pencil scratch + lantern hum, paper + cartridge clink, closing sting),
per the kit's audio.py pattern. No continuous bed, no ducking, no tanh.
No fire-crackle-type SFX over the voice.
Times are frame-based from the Zeno voice timings (work/phrases.json, f/30).
"""
import numpy as np, wave

SR = 48000
DUR = 998 / 30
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

def outback_wind(d):
    """Dry outback wind: low band noise with a slow swell, no water wash."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 400) - lp_fast(noise(d), 90)
    swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.25 * t + 0.7)
    env = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return ((x * swell) * env * 0.4).astype(np.float32)

def wheat_rustle(d):
    """Dry wheat stalks brushing: high crackly bursts, irregular."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    base = hp_fast(noise(d), 3000) * 0.12
    for k in range(int(d * 2.2)):
        tk = max(0.0, k / 2.2 + rng.uniform(-0.15, 0.15)); i = int(tk * SR)
        burst = hp_fast(noise(0.18), 3500) * np.exp(-np.arange(int(0.18 * SR)) / SR * 22) * 0.5
        j = min(n, i + len(burst)); s[i:j] += burst[: j - i]
    env = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)
    return ((base + s) * env).astype(np.float32)

def emu_footfalls(n_steps=10, step_gap=0.32):
    """Light quick emu steps on dry dirt: higher, softer thunks, uneven gaps."""
    out = np.zeros(int((n_steps * step_gap + 0.3) * SR), np.float32)
    for k in range(n_steps):
        gap = step_gap * rng.uniform(0.8, 1.25)
        i = int((k * step_gap + rng.uniform(-0.03, 0.03)) * SR)
        tk = thunk(190, 0.09) * 0.4
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

def murmur(d):
    """Indistinct office murmur: low voices, syllabic swell, unintelligible."""
    n = int(d * SR); t = np.arange(n) / SR
    x = lp_fast(noise(d), 320)
    mod = 0.55 + 0.45 * np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 1.3 * t + 1.0)
    env = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3)
    return (x * mod * env * 0.35).astype(np.float32)

def map_tap():
    """A knuckle rapping the wall map: two short taps."""
    out = np.zeros(int(0.5 * SR), np.float32)
    for k, tt in enumerate([0.0, 0.22]):
        i = int(tt * SR)
        tk = thunk(220, 0.08) * 0.7
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

def footsteps(n_steps=4, step_gap=0.45, f0=140):
    """Boot steps on dry ground."""
    out = np.zeros(int((n_steps * step_gap + 0.3) * SR), np.float32)
    for k in range(n_steps):
        i = int(k * step_gap * SR)
        tk = thunk(f0, 0.12) * 0.5
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

def crate_thump():
    """An ammo crate set down hard: low thump + short rumble."""
    th = thunk(65, 0.35); rb = rumble(0.5) * 0.4
    out = rb.copy(); out[:len(th)] += th
    return out.astype(np.float32)

def lap(d=2.4):
    """Water lapping at the dam: slow rhythmic slaps, quiet."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    for k in range(int(d * 1.6)):
        tk = max(0.0, k / 1.6 + rng.uniform(-0.08, 0.08)); i = int(tk * SR)
        slap = lp_fast(noise(0.25), 700) * np.exp(-np.arange(int(0.25 * SR)) / SR * 18) * 0.5
        j = min(n, i + len(slap)); s[i:j] += slap[: j - i]
    return (s * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)).astype(np.float32)

def emu_call(d=0.9):
    """An emu's deep booming call: low pulsing drum, two beats."""
    n = int(d * SR); t = np.arange(n) / SR
    pulse = (np.sin(2 * np.pi * 75 * t) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * t))
             * np.exp(-t * 2.2))
    second = np.zeros(n, np.float32)
    i0 = int(0.45 * SR)
    tt = np.arange(n - i0) / SR
    second[i0:] = (np.sin(2 * np.pi * 68 * tt) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt))
                   * np.exp(-tt * 2.5) * 0.8)
    return ((pulse + second) * 0.5).astype(np.float32)

def clank():
    """Metal on metal: inharmonic ringing + a sharp tick."""
    n = int(0.9 * SR); t = np.arange(n) / SR
    ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k)
               for f, k in [(620, 9), (941, 12), (1473, 16)]) * 0.25
    tick = hp_fast(noise(0.9), 2500) * np.exp(-t * 45) * 0.6
    return (ring + tick).astype(np.float32)

def yank(d=0.5):
    """Hands yanking at a stuck cartridge: a short scrape + a thud."""
    n = int(d * SR); t = np.arange(n) / SR
    scrape = hp_fast(noise(d), 1800) * np.exp(-t * 8) * 0.35
    th = thunk(120, 0.2) * 0.6
    scrape[:len(th)] += th
    return scrape.astype(np.float32)

def engine_rattle(d):
    """An old truck engine idling/puttering: low pulsed putter + rumble."""
    n = int(d * SR); t = np.arange(n) / SR
    putter = (np.sin(2 * np.pi * 55 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * 0.5
              + lp_fast(noise(d), 300) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) * 0.4)
    env = np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)
    return (putter * env).astype(np.float32)

def bounce(d=2.0):
    """A truck bouncing over ruts: irregular thumps + rumble."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    tk = 0.0
    while tk < d - 0.2:
        i = int(tk * SR)
        th = thunk(95, 0.18) * 0.7
        j = min(n, i + len(th)); s[i:j] += th[: j - i]
        tk += rng.uniform(0.28, 0.55)
    return (s + rumble(d) * 0.35).astype(np.float32)

def paper_rustle(d=1.0):
    """Newspaper being lifted and shaken: dry crackly bursts."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    for k in range(int(d * 6)):
        tk = max(0.0, k / 6 + rng.uniform(-0.05, 0.05)); i = int(tk * SR)
        burst = hp_fast(noise(0.12), 2800) * np.exp(-np.arange(int(0.12 * SR)) / SR * 30) * 0.6
        j = min(n, i + len(burst)); s[i:j] += burst[: j - i]
    env = np.minimum(1, t / 0.08) * np.minimum(1, (d - t) / 0.2)
    return (s * env).astype(np.float32)

def pencil_scratch(d=1.8):
    """Pencil writing: short high scratch strokes in bursts."""
    n = int(d * SR); t = np.arange(n) / SR
    s = np.zeros(n, np.float32)
    for k in range(int(d * 5)):
        tk = max(0.0, k / 5 + rng.uniform(-0.06, 0.06)); i = int(tk * SR)
        stroke = hp_fast(noise(0.22), 4000) * np.exp(-np.arange(int(0.22 * SR)) / SR * 14) * 0.35
        j = min(n, i + len(stroke)); s[i:j] += stroke[: j - i]
    env = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3)
    return (s * env).astype(np.float32)

def lantern_hum(d):
    """A lantern's faint hum: quiet 120 Hz with a slow flicker."""
    n = int(d * SR); t = np.arange(n) / SR
    flicker = 0.75 + 0.25 * np.sin(2 * np.pi * 0.9 * t)
    env = np.minimum(1, t / 0.5) * np.minimum(1, (d - t) / 0.5)
    return (np.sin(2 * np.pi * 120 * t) * flicker * env * 0.06).astype(np.float32)

def cartridge_clink():
    """Brass cartridges tinkling: two bright high tings."""
    out = np.zeros(int(1.0 * SR), np.float32)
    for k, (tt, f0) in enumerate([(0.0, 3200), (0.18, 2637)]):
        i = int(tt * SR)
        tk = ting(f0) * 0.5
        j = min(len(out), i + len(tk)); out[i:j] += tk[: j - i]
    return out

# ---------------- stems ----------------
music = np.zeros(N, np.float32)  # DRY: no bed (see header)
sfx = np.zeros(N, np.float32)
F = lambda f: f / 30

# Shot 1 — wheat (f0-130): outback wind + wheat rustle
place(sfx, outback_wind(4.33), F(0), 0.4)
place(sfx, wheat_rustle(4.0), F(5), 0.5)
# Shot 2 — field (f131-236): emu footfalls among the scattered emus
place(sfx, emu_footfalls(10, 0.32), F(140), 0.6)
place(sfx, emu_footfalls(8, 0.36), F(185), 0.5)
# Shot 3 — office (f237-300): murmur + map tap on "soldiers." (~f268)
place(sfx, murmur(2.0), F(240), 0.7)
place(sfx, map_tap(), F(268), 0.8)
# Shot 4 — camp (f301-410): boots + crate thump on "Lewis guns," (~f345)
place(sfx, footsteps(5, 0.5), F(305), 0.5)
place(sfx, crate_thump(), F(345), 0.7)
place(sfx, ting(1568), F(347), 0.2)          # a cartridge ticks on the crate
# Shot 5 — dam (f411-487): water lap + emu calls
place(sfx, lap(2.4), F(415), 0.5)
place(sfx, emu_call(0.9), F(430), 0.6)
place(sfx, emu_call(0.9), F(460), 0.5)
# Shot 6 — jam (f488-548): metal clank + yank on "jammed" (f501)
place(sfx, clank(), F(501), 0.5)
place(sfx, yank(0.5), F(505), 0.5)
place(sfx, emu_footfalls(6, 0.3), F(520), 0.5)  # emus scatter off behind the gun
# Shot 7 — truck (f549-608): engine rattle + bounce over the ruts
place(sfx, engine_rattle(1.9), F(550), 0.7)
place(sfx, bounce(1.9), F(550), 0.6)
# Shot 8 — gate (f609-700): paper rustle on "Ridiculed," (f609) + truck engine
place(sfx, paper_rustle(1.0), F(609), 0.5)
place(sfx, engine_rattle(2.6), F(630), 0.4)  # the truck turns back and drives off
# Shot 9 — tent (f701-760): pencil scratch + lantern hum
place(sfx, pencil_scratch(1.8), F(705), 0.7)
place(sfx, lantern_hum(1.9), F(705), 0.8)
# Shot 10 — report (f761-876): paper + cartridge clink on "986" (~f766)
place(sfx, paper_rustle(0.7), F(766), 0.6)
place(sfx, cartridge_clink(), F(768), 0.7)
# Shot 11 — dusk (f877-997): low sting on "Ten" (f877) + dusk wind
place(sfx, sting(), F(877), 0.5)
place(sfx, outback_wind(3.9), F(880), 0.35)

def write_wav(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())

write_wav("music.wav", music)
write_wav("sfx.wav", sfx)
print(f"ok music.wav (silence, dry mix) + sfx.wav, {DUR:.2f}s @ {SR} Hz")
