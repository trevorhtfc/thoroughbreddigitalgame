# Three test beds for the opening (owner, 20 Nov: the music is cheesy; wants short options that give the vibe).
# All made here from scratch (no Runway): dark = drones, a pulse, a riser; piano = sparse piano and low strings;
# real = wind, far-off hooves and a low drone.  Each returns stereo audio from 0 to a little after the title.
import numpy as np
from scipy import signal
SR = 44100
def _t(d): return np.arange(int(d * SR)) / SR
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "low", fs=SR, output="sos"), x, axis=0)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, "high", fs=SR, output="sos"), x, axis=0)
def bp(x, f0, f1): return signal.sosfilt(signal.butter(2, [f0, f1], "band", fs=SR, output="sos"), x, axis=0)
def reverb(x, tau=1.1, wet=0.35, seed=1, length=3.5):
    rng = np.random.default_rng(seed); n = int(length * SR); e = np.exp(-np.arange(n) / (tau * SR))
    out = np.zeros((len(x) + n - 1, 2))
    for c in range(2):
        ir = rng.standard_normal(n) * e; ir = lp(ir, 5000); ir /= np.sqrt((ir ** 2).sum())
        out[:, c] = signal.fftconvolve(x[:, c], ir)
    out = out[:len(x)]; return x * (1 - wet) + out * wet * 2.2
def env(n, a, r):
    e = np.ones(n); a = int(a * SR); r = int(r * SR)
    if a: e[:a] = np.linspace(0, 1, a) ** 1.5
    if r: e[-r:] *= np.linspace(1, 0, r) ** 1.5
    return e
def put(buf, sig, at, vol=1.0):
    i = int(at * SR)
    if i >= len(buf): return
    n = min(len(sig), len(buf) - i); s = sig[:n] * vol
    buf[i:i + n] += s if s.ndim == 2 else s[:, None]
def pad(freqs, dur, cut=500, a=2.0, r=2.5, seed=0):
    """Low strings, roughly: a few detuned saws per note, filtered soft, slow in and out."""
    rng = np.random.default_rng(seed); t = _t(dur); out = np.zeros((len(t), 2))
    for f in freqs:
        for k in range(5):
            ff = f * (1 + rng.uniform(-0.006, 0.006)); ph = rng.uniform(0, 1); saw = 2 * ((t * ff + ph) % 1) - 1
            vib = 1 + 0.15 * np.sin(2 * np.pi * rng.uniform(0.15, 0.4) * t + rng.uniform(0, 6))
            pan = rng.uniform(0.25, 0.75); out[:, 0] += saw * vib * (1 - pan); out[:, 1] += saw * vib * pan
    out = lp(out, cut, 2) * env(len(t), a, r)[:, None]; return out / (np.abs(out).max() + 1e-9)
def piano(f, dur=5.0, vel=1.0):
    t = _t(dur); x = np.zeros(len(t)); B = 0.0005
    for k in range(1, 12):
        fk = k * f * np.sqrt(1 + B * k * k)
        if fk > 9000: break
        x += np.sin(2 * np.pi * fk * t + k) * (1 / k ** 1.25) * np.exp(-t * (0.55 + 0.32 * k) * (1 + f / 400))
    att = np.minimum(1, t / 0.006); thump = np.exp(-t * 60) * np.sin(2 * np.pi * 90 * t) * 0.12
    return (x * att + thump) * vel
def sub(f, dur, a=1.5, r=2.0):
    t = _t(dur); return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t + 1)) * env(len(t), a, r)
def riser(dur, seed=5):
    rng = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / n; x = rng.standard_normal(n); y = np.zeros(n); acc = 0.0
    for i in range(n):
        c = 0.01 + 0.25 * t[i] ** 2; acc += c * (x[i] - acc); y[i] = acc
    tone = np.sin(2 * np.pi * np.cumsum(60 + 220 * t ** 2) / SR) * 0.25
    return (y / np.abs(y).max() * 0.8 + tone) * t ** 2.2
NOTE = {"D1": 36.71, "A1": 55.0, "Bb1": 58.27, "D2": 73.42, "F2": 87.31, "G2": 98.0, "A2": 110.0, "Bb2": 116.54, "C3": 130.81, "D3": 146.83, "E3": 164.81,
        "F3": 174.61, "G3": 196.0, "A3": 220.0, "Bb3": 233.08, "C#3": 138.59, "D4": 293.66, "E4": 329.63, "F4": 349.23, "A4": 440.0}
_SEMI = {"C": -9, "C#": -8, "D": -7, "D#": -6, "E": -5, "F": -4, "F#": -3, "G": -2, "G#": -1, "A": 0, "A#": 1, "Bb": 1, "B": 2}
def N(name):
    """A note's pitch from its name, e.g. F#3."""
    return 440.0 * 2 ** ((_SEMI[name[:-1]] + 12 * (int(name[-1]) - 4)) / 12)
def make(kind, T, hit, title, txt=4.4, gal=9.2):
    n = int(T * SR); out = np.zeros((n, 2)); rng = np.random.default_rng(11)
    if kind == "dark":
        # a low drone that breathes; a deeper note under NEWMARKET; a slow pulse through the paintings; a riser into the hit
        d = pad([NOTE["D1"], NOTE["D2"], NOTE["A2"]], hit + 0.1, cut=260, a=4.0, r=0.08, seed=1)
        d *= (0.55 + 0.45 * np.sin(2 * np.pi * 0.07 * _t(hit + 0.1) + 4.2))[:, None]; put(out, d, 0, 0.55)
        put(out, sub(NOTE["D1"], hit - txt + 0.05, a=0.6, r=0.06), txt, 0.5)
        put(out, np.sin(2 * np.pi * 46 * _t(1.6) * (1 - 0.2 * _t(1.6))) * np.exp(-_t(1.6) * 3.0), txt, 0.7)          # a soft low knock on the name
        air = bp(rng.standard_normal((int((hit - 1) * SR), 2)), 2500, 6000) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * _t(hit - 1)))[:, None]
        put(out, air * env(len(air), 5, 1.5)[:, None], 1.0, 0.035)
        k = 0; t0 = gal
        while t0 < hit - 0.3:                                                    # the pulse: steady, a little stronger each time
            v = 0.22 + 0.5 * (t0 - gal) / (hit - gal); tt = _t(0.7)
            put(out, np.sin(2 * np.pi * 52 * tt * (1 - 0.25 * tt)) * np.exp(-tt * 9), t0, v)
            if k % 2 == 1: put(out, bp(rng.standard_normal((int(0.25 * SR), 2)), 300, 1200) * np.exp(-_t(0.25) * 22)[:, None], t0, 0.05)
            t0 += 0.95; k += 1
        hi = pad([NOTE["D4"], NOTE["A4"]], hit - gal - 4, cut=1800, a=6.0, r=0.1, seed=3); put(out, hi, gal + 4, 0.10)      # a thin high line, growing
        put(out, riser(3.2), hit - 3.2, 0.5)
        put(out, pad([NOTE["D1"], NOTE["D2"]], T - title, cut=220, a=1.2, r=1.5, seed=7), title, 0.4)
        out = reverb(out, tau=1.6, wet=0.3)
    elif kind == "piano":
        # a few piano notes with space round them, low strings underneath that grow towards the hit
        seq = [(0.5, ["D2", "D3"], 0.7), (2.6, ["A3"], 0.45), (txt, ["D2", "A2", "F3", "D4"], 1.0), (txt + 2.3, ["E4"], 0.4), (txt + 3.6, ["F4"], 0.45),
               (gal, ["Bb1", "Bb2", "D3", "F3"], 0.85), (gal + 2.1, ["D4"], 0.4), (gal + 4.1, ["G2", "D3", "Bb3"], 0.8), (gal + 6.0, ["A3"], 0.4),
               (gal + 7.9, ["A1", "A2", "E3", "C#3"], 0.9), (gal + 9.6, ["D2", "D3", "A3"], 0.9), (gal + 11.3, ["E4"], 0.35), (gal + 12.0, ["F4"], 0.45), (gal + 12.6, ["A4"], 0.55)]
        pn = np.zeros((n, 2))
        for at, notes, vel in seq:
            for j, nm in enumerate(notes): put(pn, piano(NOTE[nm], 6.0, vel * (0.9 if j else 1.0)), at + 0.012 * j, 0.22)
        put(pn, piano(NOTE["D1"] * 2, 7.0, 1.0), title, 0.3); put(pn, piano(NOTE["D3"], 7.0, 0.8), title, 0.2); put(pn, piano(NOTE["A3"], 7.0, 0.6), title + 0.02, 0.15)
        st = np.zeros((n, 2))
        for at, to, notes in [(1.5, gal + 0.8, ["D2", "A2", "D3"]), (gal, gal + 4.9, ["Bb1", "F2", "D3"]), (gal + 4.1, gal + 8.7, ["G2", "D3", "Bb3"]),
                              (gal + 7.9, hit + 0.05, ["A1", "E3", "A3"]), (gal + 9.6, hit + 0.05, ["D2", "A2", "D3", "F3"])]:
            put(st, pad([NOTE[x] for x in notes], to - at, cut=700, a=min(2.5, (to - at) * 0.45), r=0.08 if abs(to - hit) < 0.1 else 1.6, seed=len(notes) + int(at)), at, 0.22)
        swell = np.interp(np.arange(n) / SR, [0, gal, hit - 0.01, hit, T], [0.5, 0.75, 1.5, 0, 0]); st *= swell[:, None]
        out = reverb(pn, tau=1.5, wet=0.4) + reverb(st, tau=1.2, wet=0.3, seed=2)
    elif kind == "real":
        # mostly air: wind over the Heath, a low drone you feel more than hear, the hit
        w = rng.standard_normal((int((hit + 0.05) * SR), 2)); tt = _t(hit + 0.05)
        wind = bp(w, 180, 900) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.09 * tt + 1) * np.sin(2 * np.pi * 0.031 * tt + 2))[:, None] + 0.35 * bp(w, 900, 2600) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.13 * tt))[:, None]
        put(out, wind * env(len(wind), 2.5, 0.08)[:, None], 0, 0.12)
        put(out, pad([NOTE["D1"], NOTE["D2"]], hit + 0.05, cut=180, a=5.0, r=0.06, seed=2), 0, 0.35)
        put(out, np.sin(2 * np.pi * 44 * _t(1.8) * (1 - 0.2 * _t(1.8))) * np.exp(-_t(1.8) * 2.6), txt, 0.6)
        put(out, riser(2.4, seed=9), hit - 2.4, 0.3)
        put(out, pad([NOTE["D1"], NOTE["D2"]], T - title, cut=180, a=1.2, r=1.5, seed=7), title, 0.3)
        out = reverb(out, tau=1.2, wet=0.2)
    elif kind in ("warm", "bright", "drive"):
        # the hopeful set (owner, 20 Nov 08:18: the first three were too ominous; "they don't need to be sad"): D major throughout
        Q = 0.95; ch = [(0.0, "D"), (gal, "G"), (gal + 4 * Q, "D/F#"), (gal + 8 * Q, "A")]          # home, lift, home, then held breath before the hit
        CH = {"D": ["D2", "A2", "D3", "F#3", "A3"], "G": ["G2", "D3", "G3", "B3"], "D/F#": ["F#2", "D3", "A3", "D4"], "A": ["A2", "E3", "A3", "C#4", "E4"]}
        st = np.zeros((n, 2))
        for i, (at, c) in enumerate(ch):
            to = ch[i + 1][0] + 1.2 if i + 1 < len(ch) else hit + 0.05
            put(st, pad([N(x) for x in CH[c]], to - at, cut=900 if kind != "warm" else 650, a=min(2.2, (to - at) * 0.4), r=0.08 if i + 1 == len(ch) else 1.6, seed=20 + i), at, 0.2)
        st *= np.interp(np.arange(n) / SR, [0, txt - 0.3, txt + 0.4, gal, hit - 0.01, hit, T], [0.25, 0.4, 0.75, 0.8, 1.6, 0, 0])[:, None]
        put(st, pad([N("D5"), N("A5")], hit - gal, cut=3000, a=6.0, r=0.08, seed=31), gal, 0.05)                 # light, high, growing: the lift
        pn = np.zeros((n, 2))
        def chord_at(t0):
            c = [c for a_, c in ch if a_ <= t0][-1]; return CH[c]
        if kind == "warm":
            # warm and open: the strings carry it, with a soft low heartbeat and one bell-like note on each new chord
            for at, c in ch: put(pn, piano(N(CH[c][0]) , 6.0, 0.7), at + (txt if at == 0 else 0), 0.2); put(pn, piano(N(CH[c][-1]) * 2, 5.0, 0.5), at + (txt if at == 0 else 0) + 0.02, 0.1)
            t0 = gal
            while t0 < hit - 0.3:
                tt = _t(0.6); put(st, np.sin(2 * np.pi * 62 * tt * (1 - 0.2 * tt)) * np.exp(-tt * 10), t0, 0.12 + 0.2 * (t0 - gal) / (hit - gal)); t0 += Q
        elif kind == "bright":
            # a simple rising piano tune over the strings: proud, a bit of sunrise in it
            tune = [(0.6, "A3", .5), (2.0, "D4", .5), (3.3, "F#4", .55), (txt, "A4", .9), (txt + 1.5 * Q, "F#4", .5), (txt + 2.5 * Q, "A4", .55), (txt + 3.5 * Q, "D5", .7),
                    (gal, "B4", .8), (gal + Q, "A4", .5), (gal + 2 * Q, "G4", .5), (gal + 3 * Q, "B4", .6), (gal + 4 * Q, "A4", .8), (gal + 5 * Q, "F#4", .5), (gal + 6 * Q, "A4", .55), (gal + 7 * Q, "D5", .7),
                    (gal + 8 * Q, "E5", .85), (gal + 9 * Q, "C#5", .55), (gal + 10 * Q, "E5", .6), (gal + 11 * Q, "A5", .75), (gal + 12 * Q, "E5", .6), (gal + 13 * Q, "A5", .8)]
            for at, nm, vel in tune:
                if at < hit - 0.2: put(pn, piano(N(nm), 5.0, vel), at, 0.2)
            for at, c in ch:
                t1 = at + (txt if at == 0 else 0)
                for j, nm in enumerate(CH[c][:3]): put(pn, piano(N(nm), 6.0, 0.8), t1 + 0.012 * j, 0.17)
        else:
            # driving: a quick, light repeated figure that builds, with a beat under it: the race is coming
            E8 = Q / 4; t0 = txt; k = 0
            while t0 < hit - 0.1:
                c = chord_at(t0); notes = [c[1], c[2], c[-1], c[2]]; nm = notes[k % 4]; g = (t0 - txt) / (hit - txt)
                if t0 >= gal or k % 2 == 0:
                    tt = _t(0.9); p = piano(N(nm) * 2, 0.9, 0.5 + 0.4 * g) * np.exp(-tt * 3.5); put(pn, p, t0, 0.16)
                    if t0 > gal + 6 * Q: put(pn, piano(N(nm) * 4, 0.7, 0.3 + 0.3 * g) * np.exp(-_t(0.7) * 5), t0, 0.07)
                if t0 >= gal and k % 4 == 0:
                    tt = _t(0.5); put(st, np.sin(2 * np.pi * 58 * tt * (1 - 0.3 * tt)) * np.exp(-tt * 12), t0, 0.16 + 0.22 * g)
                t0 += E8; k += 1
            for at, c in ch: put(pn, piano(N(CH[c][0]), 6.0, 0.9), at + (txt if at == 0 else 0), 0.2)
        # after the pause, the title: the home chord, open and warm
        put(st, pad([N(x) for x in ["D2", "A2", "D3", "F#3", "A3", "D4"]], T - title, cut=900, a=1.0, r=2.0, seed=40), title, 0.32)
        put(pn, piano(N("D2"), 7.0, 1.0), title, 0.28); put(pn, piano(N("A3"), 7.0, 0.7), title + 0.015, 0.16); put(pn, piano(N("F#4"), 7.0, 0.7), title + 0.03, 0.16); put(pn, piano(N("D5"), 6.0, 0.6), title + 0.045, 0.12)
        out = reverb(pn, tau=1.3, wet=0.35) + reverb(st, tau=1.2, wet=0.3, seed=2)
    out[int(hit * SR):int((title - 0.05) * SR)] *= np.linspace(1, 0, int((title - 0.05) * SR) - int(hit * SR))[:, None] ** 6 * 0.3     # the pause is a real pause
    return out / (np.abs(out).max() + 1e-9) * 0.5

# ------------------------------------------------------------------ the chosen bed, across the whole film
# Owner, 20 Nov 08:44: "warm is best… not sure I like the piano… definitely no piano on the THOROUGHBRED text, just a
# low 'bum' kind of thing".  So: warm strings in D major, a soft heartbeat, no piano anywhere; one low note on the title.
VOI = {"D": ["D2", "A2", "D3", "F#3", "A3"], "G": ["G2", "D3", "G3", "B3"], "D/F#": ["F#2", "D3", "A3", "D4"], "A": ["A2", "E3", "A3", "C#4", "E4"],
       "A/C#": ["C#3", "E3", "A3", "E4"], "G/B": ["B2", "D3", "G3", "B3"], "Asus": ["A2", "D3", "E3", "A3"], "Dsus": ["D2", "G2", "A2", "D3"],
       "Dhi": ["D2", "A2", "D3", "F#3", "A3", "D4", "F#4"], "Ahi": ["A2", "E3", "A3", "C#4", "E4", "A4"]}
def bum(vol=1.0, dur=4.0):
    """The low 'bum': one deep, soft-edged note that hangs and dies away (with enough upper body to be heard on a phone)."""
    t = _t(dur); f = 36.71 * (1 + 0.5 * np.exp(-t * 14)); ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t * 1.1) + 0.55 * np.sin(2 * ph) * np.exp(-t * 1.5) + 0.3 * np.sin(3 * ph) * np.exp(-t * 2.2) + 0.12 * np.sin(4 * ph) * np.exp(-t * 3.5)
    return x * np.minimum(1, t / 0.012) * vol
def full(ev):
    """ev: at (scene name -> start time, see v26.NAMES), txt, hit, title, thread, R (race start), fly, FZ (freeze), RES (result), TOTAL."""
    at, txt, hit, title, thread, R, fly, FZ, RES, T = ev["at"], ev["txt"], ev["hit"], ev["title"], ev["thread"], ev["R"], ev["fly"], ev["FZ"], ev["RES"], ev["TOTAL"]
    gal = at["gal"]; jc = at["jc"]; Q = 0.95; n = int((T + 1) * SR); st = np.zeros((n, 2)); rng = np.random.default_rng(5)
    A = lambda k: at[k]
    # the opening builds straight to the boom on THOROUGHBRED; the strings come back as the light reaches the Jockey Club
    segs = [(0, txt + 1.4, "D", 1.6, 650), (txt, hit - 0.6, "G", 1.6, 700), (hit - 1.8, hit + 1.0, "A", 1.6, 750),
            (hit - 0.2, gal + 1.2, "D", 1.6, 700), (gal, gal + 4 * Q + 1.2, "G", 1.6, 650), (gal + 4 * Q, gal + 8 * Q + 1.2, "D/F#", 1.6, 650), (gal + 8 * Q, thread + 1.2, "A/C#", 1.6, 700),
            (thread, A("breed") + 1.2, "D", 1.6, 650), (A("breed"), A("tree") + 1.2, "G", 1.6, 700),
            (A("tree"), A("rev") + 0.9, "D/F#", 1.4, 750),
            (A("rev"), A("rev") + 1.3, "A", 0.8, 800), (A("rev") + 0.75, A("zipt") + 1.2, "Dhi", 1.6, 1000),
            (A("zipt"), A("buy") + 1.2, "A/C#", 1.6, 700), (A("buy"), A("buy") + 3.8, "D/F#", 1.6, 700), (A("buy") + 2.6, A("rev2") + 1.0, "G", 1.4, 700),
            (A("rev2"), A("rev2") + 1.6, "A", 0.8, 800), (A("rev2") + 1.05, A("fold2") + 1.2, "Dhi", 1.6, 1000),
            (A("fold2"), A("yard") + 1.2, "G/B", 1.6, 650), (A("yard"), A("war") + 1.2, "D", 1.6, 650),
            (A("war"), A("war") + 2.8, "A", 1.6, 700), (A("war") + 1.7, A("train") + 1.2, "G", 1.6, 700), (A("train"), A("train") + 3.4, "D/F#", 1.6, 700), (A("train") + 2.2, A("ave") + 1.2, "G", 1.6, 700),
            (A("ave"), A("ave") + 5.7, "Asus", 1.6, 750), (A("ave") + 4.5, A("lights") + 0.9, "A", 0.9, 850),
            (A("pre") - 0.6, R + 0.6, "Dsus", 0.6, 550),
            *[(R + sp_ * f0, R + sp_ * f1 + 1.2, ch_, 1.6, cu_) for sp_ in [fly - R] for f0, f1, ch_, cu_ in ((0, .22, "D", 900), (.22, .44, "G", 900), (.44, .64, "A", 950), (.64, .82, "D/F#", 950), (.82, 1.0, "G", 1000))],
            (fly, fly + 4.0, "A", 1.4, 1100), (fly + 2.85, FZ + 0.03, "Ahi", 0.03, 1300),
            (RES, A("end") + 1.5, "Dhi", 2.0, 1200), (A("end"), T + 0.5, "D", 2.5, 700)]
    for i, (a, b, c, r, cut) in enumerate(segs):
        put(st, pad([N(x) for x in VOI[c]], b - a, cut=cut, a=min(2.0, (b - a) * 0.4), r=r, seed=50 + i), a, 0.2)
    hi = [(gal, thread, 0.04), (A("rev") + 1.05, A("foldg") + 0.6, 0.05), (A("rev2") + 1.05, A("fold2") + 0.6, 0.05), (A("ave") + 3.0, A("lights") + 0.6, 0.05), (fly, FZ + 0.03, 0.09), (RES, A("end") + 1.0, 0.07)]      # the light, high line: the lift
    for i, (a, b, v) in enumerate(hi):
        put(st, pad([N("D5"), N("A5")], b - a, cut=3000, a=min(5.0, (b - a) * 0.6), r=0.05 if abs(b - FZ) < 0.1 or abs(b - hit) < 0.01 else 1.0, seed=80 + i), a, v)
    lev = [(0, .3), (txt - .3, .45), (txt + .4, .8), (hit, 1.05), (hit + 1.4, .8), (jc + 1.2, .6), (gal, .7), (thread, .62), (A("breed"), .7), (A("tree"), .75), (A("rev"), .9), (A("rev") + 1.1, 1.25), (A("foldg"), .85),
           (A("zipt"), .7), (A("rev2"), .8), (A("rev2") + 1.1, 1.2), (A("fold2"), .8), (A("fold2") + .6, .6), (A("yard"), .7), (A("train"), .85), (A("ave"), .8), (A("lights") - 1.4, 1.3), (A("lights"), .7),
           (A("lights") + 1.2, .1), (A("pre"), .3), (R - .05, .45), (R, .7), (fly, 1.0), (FZ - .02, 1.9), (FZ, 0), (RES - .02, 0), (RES, 1.5), (A("end"), 1.0), (A("end") + 1.4, .6), (T, .25)]
    st *= np.interp(np.arange(n) / SR, [a for a, _ in lev], [b for _, b in lev])[:, None]
    def beat(t0, v, f=62):
        tt = _t(0.6); put(st, np.sin(2 * np.pi * f * tt * (1 - 0.2 * tt)) * np.exp(-tt * 10), t0, v)
    t0 = gal
    while t0 < thread: beat(t0, 0.11); t0 += Q                                                          # and softly through the paintings
    t0 = thread + 1.0
    while t0 < A("lights") - 0.2: beat(t0, 0.07 + 0.04 * (t0 - thread) / (A("lights") - thread)); t0 += Q   # steady and soft through breed, buy and train (quieter: it was fighting the effects)
    t0 = A("pre") + 0.3
    while t0 < R - 0.4: beat(t0, 0.16); t0 += Q                                                        # waiting for the off
    t0 = R + Q / 2; k = 0
    while t0 < FZ - 0.05:                                                                              # the race: twice the pace, growing all the way to the line
        g = (t0 - R) / (FZ - R); beat(t0, 0.16 + 0.34 * g, 66)
        if k % 2: put(st, bp(rng.standard_normal((int(0.12 * SR), 2)), 1500, 5000) * np.exp(-_t(0.12) * 40)[:, None], t0 + Q / 4, 0.012 + 0.03 * g)
        t0 += Q / 2; k += 1
    out = reverb(st, tau=1.25, wet=0.3, seed=2)
    # (no pause before the title any more)
    out[int((FZ + 0.03) * SR):int((RES - 0.05) * SR)] *= 0.05                                                                          # and while the photograph is read
    out = np.tanh(out / (np.percentile(np.abs(out), 99.9) + 1e-9) * 1.2) * 0.5
    low = np.zeros((n, 2)); put(low, bum(1.0), title, 0.38); put(low, bum(0.8), A("end") + 0.4, 0.38)                                    # the low 'bum' under THOROUGHBRED, both times
    return (out + low)[:int(T * SR)]

# ------------------------------------------------------------------ the title hit, made to carry on a phone (owner, 20 Nov 20:30: "really poor")
# A phone's speaker plays almost nothing under about 100 Hz, so the old sub-only boom all but vanished. This one has
# body where a phone can play it: a low drum and a brass-like chord with a fast attack, a crash on top, a long tail.
def trailer_hit(dur=4.5):
    t = _t(dur); n = len(t); rng = np.random.default_rng(21); out = np.zeros((n, 2))
    f = 46 + 70 * np.exp(-t * 9); ph = 2 * np.pi * np.cumsum(f) / SR                  # the drum: a pitch drop with harmonics
    drum = np.tanh(2.2 * np.sin(ph)) * np.exp(-t * 3.2) + 0.5 * np.sin(2 * np.pi * 112 * t) * np.exp(-t * 9)
    out += drum[:, None] * 0.9
    st = pad([N(x) for x in ["D2", "A2", "D3", "F#3", "A3", "D4"]], dur, cut=2600, a=0.012, r=2.6, seed=33)   # the chord: bright at the strike, darkening
    st *= (np.exp(-t * 0.9))[:, None]; st = lp(st, 1400) * 0.6 + st * 0.4 * np.exp(-t * 3)[:, None]
    out += st * 0.75
    cr = bp(rng.standard_normal((n, 2)), 2500, 9000) * np.exp(-t * 2.2)[:, None] * np.minimum(1, t / 0.004)[:, None]   # a crash
    out += cr * 0.18
    out = reverb(out, tau=1.6, wet=0.42, seed=9, length=4.0)
    return out / (np.abs(out).max() + 1e-9) * 0.95
def riser2(dur=1.6):
    """A swelling breath into the hit: reversed noise and a rising string tone, cut dead at the strike."""
    t = _t(dur); n = len(t); u = t / dur; rng = np.random.default_rng(23)
    nz = bp(rng.standard_normal((n, 2)), 900, 7000) * (u ** 3)[:, None]
    tone = np.zeros((n, 2)); ph = 2 * np.pi * np.cumsum(220 + 220 * u ** 2) / SR
    for k in (1, 2, 3): tone += (np.sin(k * ph) / k)[:, None]
    tone *= (u ** 2.5)[:, None] * 0.25
    return (nz * 0.55 + tone) * 0.8

# ------------------------------------------------------------------ the driving score (owner, 21 Nov 02:02: "more oomph… it doesn't build to anything")
# Part one builds in layers from the Jockey Club to TO THE RACES and is cut dead; part two (the races) is half as fast again.
# The title: the music drives into "Thoroughbred", stops for the word, and one hit lands after it (the "mic drop").
_C = {}
def _mem(key, fn):
    if key not in _C: _C[key] = fn()
    return _C[key]
def stac(f, bright=2400, dur=0.13):
    """A short bowed string note (the repeated-note figure that drives a trailer score)."""
    def mk():
        rng = np.random.default_rng(int(f * 7) % 9973); n = int((dur + 0.35) * SR); t = np.arange(n) / SR; x = np.zeros((n, 2))
        for c in range(2):
            for _ in range(3):
                ff = f * (1 + rng.uniform(-0.005, 0.005)); x[:, c] += 2 * ((t * ff + rng.uniform(0, 1)) % 1) - 1
        e = np.minimum(1, t / 0.005) * np.exp(-np.maximum(0, t - 0.012) / (dur * 0.6))
        return lp(x / 3 * e[:, None], bright)
    return _mem(("st", round(f, 2), bright, dur), mk)
def taiko():
    """A big low drum with enough upper body to be heard on a phone."""
    def mk():
        t = _t(1.0); f = 52 + 80 * np.exp(-t * 24); ph = 2 * np.pi * np.cumsum(f) / SR
        body = np.tanh(2.0 * np.sin(ph)) * np.exp(-t * 6) + 0.55 * np.sin(2.02 * ph) * np.exp(-t * 9) + 0.3 * np.sin(3.1 * ph) * np.exp(-t * 14)
        rng = np.random.default_rng(4); nz = bp(rng.standard_normal((len(t), 2)), 180, 1400) * (np.exp(-t * 30) * np.minimum(1, t / 0.002))[:, None]
        return body[:, None] * np.array([1.0, 1.0]) * 0.8 + nz * 0.6
    return _mem("taiko", mk)
def tick(kind="sn"):
    def mk():
        rng = np.random.default_rng(8 if kind == "sn" else 9)
        if kind == "sn": t = _t(0.14); return bp(rng.standard_normal((len(t), 2)), 1200, 6000) * np.exp(-t * 38)[:, None]
        t = _t(0.05); return hp(rng.standard_normal((len(t), 2)), 7000) * np.exp(-t * 110)[:, None]
    return _mem(("tick", kind), mk)
def softbeat():
    def mk(): tt = _t(0.6); return np.sin(2 * np.pi * 62 * tt * (1 - 0.2 * tt)) * np.exp(-tt * 10)
    return _mem("softbeat", mk)
def bassn(f, dur):
    def mk():
        t = _t(dur); x = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t) + 0.25 * np.sin(6 * np.pi * f * t)
        e = np.minimum(1, t / 0.01) * np.exp(-t * 1.2); k = int(0.08 * SR); e[-k:] *= np.linspace(1, 0, k); return x * e
    return _mem(("bass", round(f, 2), round(dur, 3)), mk)
def cym(dur):
    rng = np.random.default_rng(12); t = _t(dur); return bp(rng.standard_normal((len(t), 2)), 3500, 11000) * ((t / dur) ** 2.5)[:, None]
PROG1 = [("D2", ["D4", "F#4", "A4"]), ("B1", ["B3", "D4", "F#4"]), ("G1", ["B3", "D4", "G4"]), ("A1", ["C#4", "E4", "A4"])]
PAT = [0, 2, 1, 2, 0, 2, 1, 2]
def full2(ev):
    """ev: at (scene name -> start), txt, word (he starts to say Thoroughbred), hit (after the word), words, thread, avhit (TO THE RACES is written),
    R, fly, FZ, RES, TOTAL."""
    at = ev["at"]; A = lambda k: at[k]; T = ev["TOTAL"]; txt, word, hit, avhit = ev["txt"], ev["word"], ev["hit"], ev["avhit"]
    R, fly, FZ, RES, wds, thread = ev["R"], ev["fly"], ev["FZ"], ev["RES"], ev["words"], ev["thread"]
    n = int((T + 1) * SR); st = np.zeros((n, 2)); dr = np.zeros((n, 2))
    def grid(t_min, t_end, beat, prog, gk, roll=2):
        """Beats from about t_min, ending exactly on t_end (bars counted back from the end, so the last bar is the last chord of prog)."""
        gx = [a for a, _ in gk]; gy = [b for _, b in gk]
        nb = int((t_end - t_min) / beat); t0 = t_end - nb * beat
        for b in range(nb):
            tb = t0 + b * beat; g = float(np.interp(tb, gx, gy)); fe = nb - 1 - b; bar = (-1 - fe // 4) % len(prog); pos = 3 - fe % 4
            bn, tones = prog[bar]; v = g ** 0.65; gg = min(g, 1.3)
            if pos == 0 or b == 0:                                          # the held strings under each bar
                L = (4 - pos) * beat
                put(st, pad([N(bn), N(bn) * 2] + [N(x) / 2 for x in tones], L + 1.0, cut=450 + 700 * gg, a=min(0.5, L * 0.3), r=1.0, seed=100 + b), tb, 0.13 * (0.5 + 0.6 * v))
                if g > 0.8: put(st, pad([N(tones[2]) * 2, N(tones[0]) * 2], L + 1.0, cut=3200, a=min(0.8, L * 0.4), r=1.0, seed=300 + b), tb, 0.03 * g)
            if g >= 0.24:                                                   # the repeated-note figure, in quavers; lower and upper octaves join as it grows
                br = int((1300 + 1900 * min(g, 1.2)) / 300) * 300
                for s_ in (0, 1):
                    f = N(tones[PAT[pos * 2 + s_]]); vel = 0.2 * v * (1.0 if s_ == 0 else 0.7) * (1.25 if pos == 0 and s_ == 0 else 1); tt = tb + s_ * beat / 2
                    put(st, stac(f, br), tt, vel)
                    if g > 0.7: put(st, stac(f / 2, br), tt, vel * 0.6)
                    if g > 1.0: put(st, stac(f * 2, 3600), tt, vel * 0.35)
            if (pos == 0 and g > 0.3) or (pos == 2 and g > 0.7) or g > 1.05: put(dr, bassn(N(bn) * 2, beat * 1.7), tb, 0.2 * v)
            if g < 0.5: put(dr, softbeat(), tb, 0.08 + 0.05 * g)             # a soft pulse while it is still quiet
            else:                                                           # then the drums: the bar, the half bar, every beat, every quaver
                if pos == 0 or (pos == 2 and g >= 0.68) or g >= 0.95: put(dr, taiko(), tb, 0.42 * v * (1.15 if pos == 0 else 0.85))
                if g >= 1.15: put(dr, taiko(), tb + beat / 2, 0.25 * v)
                elif g >= 0.68 and pos == 3: put(dr, taiko(), tb + beat / 2, 0.2 * v)
            if g >= 0.6: put(dr, tick("hat"), tb + beat / 2, 0.03 * g); put(dr, tick("hat"), tb, 0.015 * g)
            if fe < roll * 4:                                               # a roll into the end, growing
                for q in range(4):
                    u = 1 - (fe * 4 + (3 - q)) / (roll * 16.0); put(dr, tick("sn"), tb + q * beat / 4, 0.02 + 0.12 * u ** 2)
        return t0
    B1, B2 = 0.6, 0.4
    # the opening: warm and still, then driving into the title
    put(st, pad([N(x) for x in VOI["D"]], txt + 2.2, cut=650, a=2.0, r=1.6, seed=50), 0, 0.2 * 0.45)
    grid(txt + 0.3, hit, B1, [PROG1[2], PROG1[3]], [(txt, 0.45), (hit, 1.05)], roll=1)          # it carries on through the word and stops on the hit after it
    put(dr, cym(1.8), hit - 1.8, 0.10)
    # part one: from the Jockey Club, layer on layer, to TO THE RACES
    jc = A("jc")
    gk = [(jc + .3, .22), (A("gal"), .34), (wds, .46), (wds + 2.5, .62), (thread + 1, .46), (A("breed"), .56), (A("tree"), .62), (A("rev") + .65, .78), (A("foldg") + .5, .6),
          (A("zipt"), .62), (A("books"), .7), (A("buy"), .76), (A("rev2") + .65, .9), (A("fold2") + .5, .72), (A("zipy"), .76), (A("yard"), .82), (A("war"), .88),
          (A("train"), .95), (A("ave"), 1.02), (avhit, 1.4)]
    grid(jc + 0.3, avhit, B1, PROG1, gk, roll=2)
    put(dr, cym(2.6), avhit - 2.6, 0.13)
    for k in ("rev", "rev2"):                                               # each card turning: a drum and a bright lift
        put(dr, taiko(), A(k) + 0.65, 0.3); put(st, pad([N("D5"), N("A5"), N("F#5")], 2.2, cut=3200, a=0.25, r=1.6, seed=71), A(k) + 0.65, 0.05)
    # part two: the races, half as fast again, growing to the line
    P2 = [PROG1[0], PROG1[0], PROG1[1], PROG1[1], PROG1[2], PROG1[2], PROG1[3], PROG1[3]]
    t2 = grid(A("pre"), FZ, B2, P2, [(A("pre"), .5), (R - .5, .7), (R, .9), (fly, 1.1), (FZ, 1.4)], roll=3)
    put(dr, taiko(), t2, 0.5); put(dr, taiko(), R, 0.55)
    put(dr, cym(2.4), FZ - 2.4, 0.13)
    # the result and the close
    put(st, pad([N(x) for x in VOI["Dhi"]], A("end") + 1.5 - RES, cut=1200, a=0.4, r=2.0, seed=90), RES, 0.34)
    put(st, pad([N("D5"), N("A5")], A("end") + 1.0 - RES, cut=3000, a=1.5, r=1.0, seed=91), RES, 0.07)
    put(st, pad([N(x) for x in VOI["D"]], T + 0.5 - A("end"), cut=700, a=1.5, r=2.5, seed=92), A("end"), 0.2)
    out = reverb(st, tau=1.25, wet=0.3, seed=2) + reverb(dr, tau=0.7, wet=0.16, seed=3)
    gate = np.ones(n)
    def cut(a, b, fo=0.05, fi=0.1, lv=0.0):
        i0, i1, i2, i3 = (int(x * SR) for x in (a, a + fo, b, b + fi))
        gate[i0:i1] = np.minimum(gate[i0:i1], np.linspace(1, lv, i1 - i0)); gate[i1:i2] = lv; gate[i2:i3] = np.minimum(gate[i2:i3], np.linspace(lv, 1, i3 - i2))
    cut(hit - 0.03, jc + 0.2, fo=0.03)                                      # silence (and black) after the title has been said
    cut(A("lights") - 0.05, A("pre") - 0.12, fo=0.18)                       # the crescendo is cut as the flags go out; silence over the black
    cut(FZ + 0.03, RES - 0.05, fo=0.03, fi=0.02, lv=0.04)                   # and while the photograph is read
    out *= gate[:, None]
    out = np.tanh(out / (np.percentile(np.abs(out), 99.9) + 1e-9) * 1.2) * 0.5
    hits = np.zeros((n, 2)); th = trailer_hit()
    put(hits, th, hit, 0.55); put(hits, th, avhit, 0.5); put(hits, th, RES, 0.42)
    g2 = np.ones(n); i0, i1 = int((A("lights") - 0.05) * SR), int((A("lights") + 0.13) * SR); g2[i0:i1] = np.linspace(1, 0, i1 - i0); g2[i1:int((A("pre") - 0.1) * SR)] = 0
    hits *= g2[:, None]
    low = np.zeros((n, 2)); put(low, bum(1.0), hit, 0.38); put(low, bum(0.8), A("end") + 0.4, 0.38)
    return (out + hits + low)[:int(T * SR)]
