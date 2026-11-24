# Sound for cut 25 (the two-minute version, with a whip and a hit on each action title). Sound for cut 23: a real score and narration (owner, 19 Nov: "less like just steps with little dinging noises").
# The story score (audio/score_story) cut to the picture's chapters, the race score (audio/score_races) from the boom,
# its crescendo cut dead at the photograph and its fanfare on the result; the narrator's lines (audio/narration, split by
# split_vo.py) laid on the subtitles, the music dipping under him; the race calls (audio/calls) distant in the gallery,
# close in the race; the game's own crowd, off, hooves and finish under it all. No pad, no chimes.
import subprocess, os, wave, json
import numpy as np
M = "/home/claude/mkt/"; A = M + "audio/"; OUT = M + "out26/main"; SND = "/tmp/site/assets/sound/"; SR = 44100
import v26, v25, v24, v22, v15
DUR = [c[0] for c in v26.CUT]; ST = np.concatenate([[0], np.cumsum(DUR)[:-1]]); TOTAL = float(sum(DUR))
N = int(TOTAL * SR) + SR
def load(p):
    w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768
    return x.reshape(-1, 2)
MUS = np.zeros((N, 2)); VO = np.zeros((N, 2)); FX = np.zeros((N, 2))
VON = np.zeros((N, 2)); VOC = np.zeros((N, 2))                           # the same voices kept apart: narration / commentary (for stems)
COMSRC = ("calls", "calls2", "callsd", "comfin22", "comdist22", "auct22")
def place(buf, src, s0, s1, at, fi=0.02, fo=0.02, vol=1.0):
    seg = src[int(s0 * SR):int(s1 * SR)].copy(); n = len(seg)
    e = np.ones(n)
    a = int(fi * SR); b = int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a) ** 1.0
    if b: e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b))
    i0 = int(at * SR); n = min(n, N - i0)
    buf[i0:i0 + n] += seg[:n] * e[:n, None] * vol

# ---- the story score, cut to the chapters
S = load(A + "score_story_st.wav")
def sc(k): return ST[k]
X = 1.2
T_HIT = ST[v26.I_NM] + v26.T_DROP; T_TITLE = T_HIT + 0.1          # the boom and THOROUGHBRED land together now
CH = [(34.3, T_TITLE), (68.6, ST[v26.I_BREED]), (102.9, ST[v26.I_ZIPY]), (164.5, ST[v26.I_LIGHTS])]   # (score from, film at): the old score now enters on THOROUGHBRED
EDIT = []
for k, (s0, at) in enumerate(CH):
    nxt = CH[k + 1][1] if k + 1 < len(CH) else ST[v26.I_RACE] - 0.2
    EDIT.append((max(0, s0 - (X / 2 if k else 0)), s0 + (nxt - at) + (X / 2 if k + 1 < len(CH) else 0), at - (X / 2 if k else 0)))
for k, (s0, s1, at) in enumerate(EDIT):
    place(MUS, S, s0, s1, at, fi=X if k else 1.4, fo=X if k < len(EDIT) - 1 else 1.4, vol=1.05)
# ---- the opening: the new piece, cut so its big entry lands on NEWMARKET and its last chord ends on the hit
BED = os.environ.get("MUSIC", "full")                                   # full = the warm bed across the whole film (default); old = the Runway scores; or an opening test (see beds.py)
if BED not in ("full", "old"):
    import beds
    MUS[:int(v26.STARTS[v26.I_BREED] * SR)] = 0                         # no old score before BREED in a test
    bed = beds.make(BED, T_TITLE + 6.0, T_HIT, T_TITLE, v26.T_TXT, ST[v26.I_GAL]); place(MUS, bed, 0, len(bed) / SR, 0.0, fi=0.3, fo=3.0, vol=1.6)
    g_op = 0
else:
    OP = load(A + "score_open_st.wav"); OP_END = 27.68
    g_op = 0.9 * np.sqrt((S[int(110 * SR):int(135 * SR)] ** 2).mean()) / np.sqrt((OP[int(11 * SR):int(27 * SR)] ** 2).mean())
    place(MUS, OP, OP_END - T_HIT, OP_END + 0.05, 0.0, fi=1.2, fo=0.1, vol=0.9 * g_op)
print("opening music gain", round(g_op, 2), "hit", round(T_HIT, 2), "title", round(T_TITLE, 2))
t_b3 = ST[v26.I_ZIPY]
print("story score cuts", [round(e[2], 1) for e in EDIT], "swell at", round(t_b3, 1))

# ---- the race score
R = load(A + "score_races_st.wav"); BAR = 60 / 130 * 4
RS0 = ST[v26.I_RACE]; FZ = ST[v26.I_PHOTO] + v22.T_FREEZE; RES = ST[v26.I_PHOTO] + v22.T_RESULT
fly = RS0 + v24.AT["f_flyby"]
place(MUS, R, 0.0, 4 * BAR + 0.3, RS0 - 0.08, fi=0.0, fo=0.3)                      # the boom and the gallop
a1 = 27.7; d1 = fly - (RS0 + 4 * BAR)
place(MUS, R, a1 - 0.3, a1 + d1 + 0.4, RS0 + 4 * BAR - 0.3, fi=0.3, fo=0.4)          # driving, building
d3 = FZ - fly
place(MUS, R, 138.4 - d3 - 0.4, 138.4 - 0.02, fly - 0.4, fi=0.4, fo=0.03, vol=1.05)    # the crescendo, cut dead at the line
place(MUS, R, 138.4, 154.5, RES - 0.05, fi=0.0, fo=2.0, vol=1.05)                     # the result: the fanfare

if BED == "full":                                                       # the owner's pick (20 Nov): warm strings, a heartbeat, no piano, a low note on the title
    import beds
    MUS[:] = 0
    bed = beds.full2(dict(at={n: float(ST[i]) for n, i in v26.IDX.items()}, txt=v26.T_TXT, word=ST[v26.I_NM] + v26.T_BOOM1, hit=T_HIT, words=ST[v26.I_GAL] + v26.T_WORDS, thread=ST[v26.I_GAL] + v26.T_PAINT,
                           avhit=ST[v26.I_AVE] + v26.AV_NAME + 0.7, R=RS0, fly=fly, FZ=FZ, RES=RES, TOTAL=TOTAL))
    if os.environ.get("BEDONLY"):
        with wave.open("/tmp/bed.wav", "wb") as w_: w_.setnchannels(2); w_.setsampwidth(2); w_.setframerate(SR); w_.writeframes((np.clip(bed, -1, 1) * 32767).astype("<i2").tobytes())
        raise SystemExit
    place(MUS, bed, 0, len(bed) / SR, 0.0, fi=0.3, fo=1.5, vol=1.6)
MUSICFILE = os.environ.get("MUSICFILE", "audio/score_b3_cut.wav")          # owner, 21 Nov 23:26: the third brief's score is the film's music
if MUSICFILE and MUSICFILE != "none":                                       # a whole piece laid under the film as it is, for judging a score in context
    _g = np.sqrt(np.mean(MUS ** 2)) + 1e-9; _P = load(MUSICFILE); MUS[:] = 0
    place(MUS, _P, 0, len(_P) / SR, float(os.environ.get("MUSICAT", "0")), fi=0.05, fo=1.5, vol=1.0)
    MUS *= _g / (np.sqrt(np.mean(MUS ** 2)) + 1e-9)
# ---- the narrator, on the subtitles (never overlapping), and the race calls
SRC = {"narration": load(A + "narration_st.wav"), "calls": load(A + "calls_st.wav"), "stable": load(A + "stable_st.wav"), "calls2": load(A + "calls2_st.wav"), "open": load(A + f"open{v26.VOICE}_st.wav")}
if os.path.exists(A + f"mid{v26.VOICE}_st.wav"): SRC["mid"] = load(A + f"mid{v26.VOICE}_st.wav")
SRC["title"] = load(A + "titleA_st.wav")
for _k in ("full22", "comfin22", "comdist22", "auct22"): SRC[_k] = load(A + _k + "_st.wav")          # the 22 Nov recordings                                 # "And home, to the Thoroughbred." in one take
SRC["bb"] = load(A + f"bb{v26.VOICE}_st.wav"); SRC["o3"] = load(A + f"o3{v26.VOICE}_st.wav")
SRC["callsd"] = SRC["calls"]; SRC["tbd"] = np.zeros((int(30 * SR), 2))     # callsd: the distant fragments; tbd: lines not recorded yet (silent)
def distant(x):
    y = x.copy(); n = len(y)
    for d, g in ((0.09, 0.35), (0.21, 0.22), (0.37, 0.12)):
        k = int(d * SR); y[k:] += x[:n - k] * g
    out = np.zeros_like(y); acc = np.zeros(2); lp = np.zeros(2)
    for i in range(n):
        acc += 0.02 * (y[i] - acc); hp = y[i] - acc; lp += 0.35 * (hp - lp); out[i] = lp
    return out
ncall = 0
def _tempo(seg, k):
    with wave.open("/tmp/_tp.wav", "wb") as w_: w_.setnchannels(2); w_.setsampwidth(2); w_.setframerate(SR); w_.writeframes((np.clip(seg, -1, 1) * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/_tp.wav", "-af", f"atempo={k}", "/tmp/_tp2.wav"], check=True); return load("/tmp/_tp2.wav")
_JOIN = {}
for p in v26.PLAN:
    x = SRC[p["src"]]; s1 = v26.CALL2_END[p["s0"]] + 0.5 if p["src"] == "calls2" else p["s1"] + 0.12
    seg = x[int(max(0, p["s0"] - 0.04) * SR):int(s1 * SR)].copy()
    # owner, 21 Nov 10:05: "still a weird gap between 'the' and 'Thoroughbred'". The take was read as two phrases ("to the…" held,
    # then "Thoroughbred." on its own), and each clip carried its own lead-in and tail. Joined as one phrase instead: "to the"
    # a touch quicker (as it would be said running into the name), cut where the vowel ends, "Thoroughbred" from its first sound.
    if p["text"] == v26.N_H:
        seg = np.concatenate([x[int(0.08 * SR):int(1.28 * SR)], _tempo(x[int(1.28 * SR):int(1.70 * SR)], 1.25)])
        k = int(0.02 * SR); seg[-k:] *= np.linspace(1, 0, k)[:, None]
    if p["text"] == v26.N_T:
        seg = x[int(3.165 * SR):int(4.10 * SR)].copy(); k = int(0.006 * SR); seg[:k] *= np.linspace(0, 1, k)[:, None]
        if "end" in _JOIN: p["at"] = _JOIN["end"] - 0.01
    act = np.abs(seg).max(1) > 0.015; rms = np.sqrt((seg[act] ** 2).mean()) if act.any() else 0.1
    if p["src"] == "auct22": seg = distant(seg * (0.07 / rms)) * 0.8                 # the auctioneer, in the room behind the narrator
    elif p["src"] in ("calls2", "callsd", "comdist22"): seg = distant(seg * (0.085 / rms)) * 0.9       # the gallery and the sweep: distant voices, a step behind the narrator
    elif p["src"] in ("calls", "comfin22"): seg *= 0.10 / rms                            # the race commentary, just under the narrator
    else: seg *= 0.125 / rms                                               # every narrator line at the same loudness (owner: it had lost all cohesion)
    if p["text"] == v26.L_D and p["src"] == "mid":                                              # owner: this line sounds mournful. Until it is re-recorded: a touch brisker
        with wave.open("/tmp/_ld.wav", "wb") as w_: w_.setnchannels(2); w_.setsampwidth(2); w_.setframerate(SR); w_.writeframes((np.clip(seg, -1, 1) * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/_ld.wav", "-af", "atempo=1.1", "/tmp/_ld2.wav"], check=True); seg = load("/tmp/_ld2.wav")
    e = np.ones(len(seg)); f = int((0.005 if p["text"] == v26.N_H else 0.1) * SR); e[-f:] = np.linspace(1, 0, f)
    i0 = int(p["at"] * SR); n = min(len(seg), N - i0); VO[i0:i0 + n] += seg[:n] * e[:n, None]
    (VOC if p["src"] in COMSRC else VON)[i0:i0 + n] += seg[:n] * e[:n, None]
    if p["text"] == v26.N_H: _JOIN["end"] = p["at"] + len(seg) / SR; print("join: 'to the' ends", round(_JOIN["end"], 3))
    if p["text"] == v26.N_T: print("join: 'Thoroughbred' from", round(p["at"], 3), "ends", round(p["at"] + len(seg) / SR, 3))
if os.environ.get("VOONLY"):
    with wave.open("/tmp/vo.wav", "wb") as w_: w_.setnchannels(2); w_.setsampwidth(2); w_.setframerate(SR); w_.writeframes((np.clip(VO, -1, 1) * 32767).astype("<i2").tobytes())
    raise SystemExit
# ---- the music dips under every voice
env = np.abs(VO).max(1); win = int(0.25 * SR)
env = np.convolve(env > 0.02, np.ones(win) / win, "same")
duck = 1 - 0.64 * np.clip(env * 1.6, 0, 1)
MUS *= duck[:, None]
# Every narrator line brought to the same level as heard (measured where the voice is actually sounding, so a short line
# with long breaths, like "History is made.", is not left quieter); the race commentator a step under.
for p in v26.PLAN:
    if p["src"] in ("calls2", "callsd", "comdist22", "auct22"): continue
    a0, a1 = int(p["at"] * SR), int((p["at"] + p["s1"] - p["s0"]) * SR)
    w_ = VO[a0:a1]; act = np.abs(w_).max(1) > 0.03
    if act.sum() < SR * 0.1: continue
    tgt = (0.17 if p["at"] > ST[v26.I_PRE] else 0.15) if p["src"] not in ("calls", "comfin22") else 0.13     # part two a touch more (the race is busier)
    _gn = min(2.0, tgt / (np.sqrt(np.mean(w_[act] ** 2)) + 1e-9)); VO[a0:a1] *= _gn; VON[a0:a1] *= _gn; VOC[a0:a1] *= _gn
# owner, 22 Nov 00:31: "the narrator is too quiet in points, especially part two; can barely hear History is made".
# Under every narrator line the music is now held at least 10 dB below the voice (measured line by line), with short
# ramps; part two's lines also get a touch more voice.
for p in v26.PLAN:
    if p["src"] in ("calls2", "callsd", "comdist22", "auct22"): continue
    a0, a1 = int(p["at"] * SR), int((p["at"] + p["s1"] - p["s0"]) * SR)
    if a1 <= a0 or a1 > N: continue
    rv = np.sqrt(np.mean(VO[a0:a1] ** 2)) + 1e-9; rm = np.sqrt(np.mean(MUS[a0:a1] ** 2)) + 1e-9
    want = 3.2 if p["src"] not in ("calls", "comfin22") else 2.0
    if rv / rm < want:
        k = max(0.2, (rv / rm) / want); r = int(0.15 * SR); b0, b1 = max(0, a0 - r), min(N, a1 + r)
        env_ = np.ones(b1 - b0); env_[a0 - b0:a1 - b0] = k
        env_[:a0 - b0] = np.linspace(1, k, a0 - b0); env_[a1 - b0:] = np.linspace(k, 1, b1 - a1)
        MUS[b0:b1] *= env_[:, None]
    if os.environ.get("VOCHECK"): print("VOCHECK", round(p["at"], 1), round(float(np.sqrt(np.mean(VO[a0:a1] ** 2)) / (np.sqrt(np.mean(MUS[a0:a1] ** 2)) + 1e-9)), 2), p["text"][:36])
if os.environ.get("NOMUSIC"): MUS[:] = 0                                  # a copy with voices and effects only, for choosing music against

# ---- a few real sounds, kept: the hammer, the shutter and the hush at the line, the boom
rng = np.random.default_rng(3)
def thud(vol, f, dur=0.5):
    t = np.arange(int(dur * SR)) / SR; return (np.sin(2 * np.pi * f * t * (1 - 0.3 * t)) * np.exp(-t * 9) * vol)[:, None] * [1, 1]
def addfx(sig, at):
    i0 = int(at * SR); n = min(len(sig), N - i0); FX[i0:i0 + n] += sig[:n]
addfx(thud(0.8, 46, 1.2), RS0)                                            # the gates
for k in range(2): addfx(thud(0.25, 52), FZ + 0.2 + k * 0.6)               # held: a heartbeat
n2 = int(0.05 * SR); click = (rng.standard_normal(n2) * np.exp(-np.arange(n2) / (0.004 * SR)) * 0.5)[:, None] * [1, 1]
addfx(click, ST[v26.I_PHOTO] + v22.T_PRINT); addfx(click * 0.7, ST[v26.I_PHOTO] + v22.T_PRINT + 0.06)   # the shutter
if not (MUSICFILE and MUSICFILE != "none"): addfx(thud(0.9, 44, 1.2), RES)             # the result (the music kit has its own hit)
def whoosh(dur, vol):
    n = int(dur * SR); x = rng.standard_normal(n); y = np.zeros(n); acc = 0.0
    for i in range(n):
        c = 0.02 + 0.3 * (i / n); acc += c * (x[i] - acc); y[i] = acc
    e = np.sin(np.pi * np.arange(n) / n) ** 1.5; return (y * e * vol * 3)[:, None] * [1, 1]
for k, hit in (() if (MUSICFILE and MUSICFILE != "none") else ((v26.I_BREED, 0.17), (v26.I_BUY, 0.17), (v26.I_TRAIN, 0.17))):            # each action title: whip in, a hit as the word lands, whip out
    addfx(whoosh(0.4, 0.07), ST[k] - 0.25); addfx(thud(0.42, 58, 0.8), ST[k] + hit)        # (no whoosh out: one sound per word)
def boom():
    """The hit before the title: a deep sub drop, a thump on top, a dark rumble dying away."""
    n = int(2.6 * SR); t = np.arange(n) / SR
    f = 34 + 44 * np.exp(-t * 7); ph = 2 * np.pi * np.cumsum(f) / SR
    sub = np.sin(ph) * np.exp(-t * 4.5) * 1.0 + 0.35 * np.sin(2 * ph) * np.exp(-t * 7)
    nz = rng.standard_normal(n); y = np.zeros(n); acc = 0.0
    for i in range(n): acc += 0.012 * (nz[i] - acc); y[i] = acc
    rum = y / (np.abs(y).max() + 1e-9) * np.exp(-t * 5.5) * 0.5
    x = np.tanh((sub + rum) * 1.6) * 0.95
    return x[:, None] * [1, 1]
import beds as _bd
# (owner, 21 Nov: no hit and no pause on the title any more: the narrator says it, the strings carry on, one low note under it)
def card_land(vol=1.0):
    """A card meeting the board: a soft paper slap and a little low knock."""
    n = int(0.16 * SR); tt = np.arange(n) / SR; x = rng.standard_normal(n); y = np.zeros(n); acc = 0.0
    for i in range(n): acc += 0.35 * (x[i] - acc); y[i] = acc
    slap = (x - y) * np.exp(-tt * 55) * 0.5 + y * np.exp(-tt * 30) * 0.6 + np.sin(2 * np.pi * 150 * tt) * np.exp(-tt * 40) * 0.35
    return (slap * vol)[:, None] * [1, 1]
for sc_name, off, lst in v26.TOSSES:
    base_t = ST[v26.IDX[sc_name]] + (v26.T_PAINT if off is None else off)
    for j, (key, make, x, y, rot, t0) in enumerate(getattr(v26, lst)):
        addfx(card_land(0.2 + 0.03 * (j % 2)), base_t + t0 + v26.T_TOSS * 0.82)           # just the card meeting the board, quietly
for kk in (v26.I_REV, v26.I_REV2): addfx(whoosh(0.5, 0.055), ST[kk] + 0.6 - v26.REV_OFF); addfx(thud(0.38, 70, 0.9), ST[kk] + 1.05 - v26.REV_OFF)   # each card flips
def gavel(vol):
    t = np.arange(int(0.25 * SR)) / SR; x = (np.sin(2 * np.pi * 220 * t) * np.exp(-t * 40) + rng.standard_normal(len(t)) * np.exp(-t * 90) * 0.5) * vol
    return x[:, None] * [1, 1]
addfx(gavel(0.45), ST[v26.I_BUY] + v26.T_GAVEL)
n3 = int(0.05 * SR); tap = (rng.standard_normal(n3) * np.exp(-np.arange(n3) / (0.003 * SR)) * 0.25)[:, None] * [1, 1]
addfx(tap, ST[v26.I_TRAIN] + v26.D_TAP); addfx(thud(0.35, 64, 0.6), ST[v26.I_TRAIN] + v26.D_PULSE)   # the Develop tap, and a soft thump as the rating lands                                          # the hammer, in the app
fz = ST[v26.I_RACE] + v25.AT["m_epsom_fest"]
addfx(thud(0.42, 58, 0.8), ST[v26.I_RACE] + 0.52)   # RACE, as the gates open

_ve = np.convolve(np.abs(VO).max(1) > 0.02, np.ones(int(0.3 * SR)) / int(0.3 * SR), "same")
FX *= (1 - 0.45 * np.clip(_ve * 1.5, 0, 1))[:, None]                    # the effects step back under the narrator too
mx = MUS + VO * 1.0 + FX
peak = np.abs(mx).max(); mx = mx / max(1.0, peak / 0.95)
with wave.open(OUT + "/score.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mx * 32767).astype("<i2").tobytes())
with wave.open(OUT + "/voice_key.wav", "wb") as w:                       # the voices alone: the key that ducks the game's sounds
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(VO, -1, 1) * 32767).astype("<i2").tobytes())

import sys
if 'scoreonly' in sys.argv: sys.exit(0)
# ---- join the scenes and lay in the game's sounds
with open(OUT + "/list.txt", "w") as f:
    for k in range(len(DUR)): f.write(f"file 's{k:02d}.mp4'\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"{OUT}/list.txt", "-c", "copy", f"{OUT}/video.mp4"], check=True)
dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{OUT}/video.mp4"]).decode())
OFF_AT = max(0.0, json.load(open(SND + 'sounds.json')).get('off', {}).get('latchAt', 0.6) - 0.05)
C = v22.CUTS
CUES = [  # (file, offset, at, length, volume, fade in, fade out)
    (OUT + "/score.wav", 0.0, 0.0, dur, 1.0, 0.01, 0.5),
    ("crowd-excited.mp3", 4.0, ST[v26.I_GAL] + 0.1, v26.T_WORDS - 0.1, 0.2, 1.2, 1.6),     # a distant crowd under the echoes
    ("crowd-murmur.mp3",  6.0, ST[v26.I_BUY] - 0.2, DUR[v26.I_BUY] + 0.4, 0.25, 0.8, 1.2),                      # the sale ring
    ("gallop.mp3",        1.5, ST[v26.I_WAR] + v26.T_W1 - 0.4, 2.3, 0.18, 0.6, 0.6),                      # Warren Hill
    ("crowd-murmur.mp3",  3.0, ST[v26.I_PRE] + 0.2, v22.T_PRE + 0.2, 0.26, 1.5, 0.3),           # before the off
    ("off.mp3",           OFF_AT, ST[v26.I_RACE], 5.0, 0.55, 0.01, 1.5),
    ("middle.mp3",        0.0, ST[v26.I_RACE] + 2.0, min(21.5, v24.AT["f_flyby"] - 1.0), 0.45, 1.5, 2.0),   # the crowd and hooves under the score
    ("gallop.mp3",        0.0, ST[v26.I_RACE] + v24.AT["low_rowley"], v24.AT["m_epsom_tatt"] - v24.AT["low_rowley"] + 0.3, 0.32, 0.05, 0.3),
    ("finish.mp3",        37.0 - (FZ - (ST[v26.I_RACE] + v24.AT["f_flyby"] - 1.0)), ST[v26.I_RACE] + v24.AT["f_flyby"] - 1.0, FZ - (ST[v26.I_RACE] + v24.AT["f_flyby"] - 1.0), 0.55, 1.0, 0.1),
    ("crowd-murmur.mp3",  1.0, FZ, RES - FZ, 0.18, 0.1, 0.1),                               # the hush while the photograph is read
    ("finish.mp3",        37.4, RES, dur - RES, 0.6, 0.04, 2.5),                            # the roar, then applause
]
if BED == "real": CUES.append(("gallop.mp3", 0.0, ST[v26.I_GAL] + 5.5, 7.4, 0.14, 3.5, 0.5))      # hooves, far off, coming closer, into the hit
args = ["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/video.mp4"]; filt = []
for k, (f, off, at, ln, vol, fi, fo) in enumerate(CUES):
    args += ["-stream_loop", "-1" if "murmur" in f or "gallop" in f else "0", "-i", f if f.startswith("/") else SND + f]
    filt.append(f"[{k+1}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim={off}:{off+ln},asetpts=PTS-STARTPTS,afade=t=in:d={fi},afade=t=out:st={max(0, ln-fo)}:d={fo},volume={vol},adelay={int(at*1000)}|{int(at*1000)},apad[a{k}]")
# owner, 22 Nov 00:31: the narrator was too quiet in part two: the crowd, hooves and finish roar were never ducked under the
# voice. Now the game's sounds (every cue but the score) step back whenever anyone speaks (keyed from the voices alone).
args += ["-i", OUT + "/voice_key.wav"]; kv = len(CUES) + 1
filt.append("".join(f"[a{k}]" for k in range(1, len(CUES))) + f"amix=inputs={len(CUES) - 1}:normalize=0[game]")
filt.append(f"[{kv}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=4[key]")
filt.append("[game][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400:knee=4[gamed]")
# Loudness in two passes, applied as one fixed gain (linear): the single-pass version rode the level up and down, which
# pulled the closing lines down after the roar ("can barely hear History is made").
TAIL = f"[a0][gamed]amix=inputs=2:normalize=0,atrim=0:{dur},afade=t=out:st={dur-1.5}:d=1.5"
p1 = subprocess.run(["ffmpeg", "-hide_banner", "-nostats"] + args[3:] + ["-filter_complex", ";".join(filt + [TAIL + ",loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json[aout]"]), "-map", "[aout]", "-f", "null", "-"], capture_output=True, text=True)
_j = json.loads(p1.stderr[p1.stderr.rindex("{"):p1.stderr.rindex("}") + 1])
LN = (f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={_j['input_i']}:measured_TP={_j['input_tp']}:measured_LRA={_j['input_lra']}"
      f":measured_thresh={_j['input_thresh']}:offset={_j['target_offset']}:linear=true")
filt.append(TAIL + "," + LN + ",aresample=44100[aout]")
args += ["-filter_complex", ";".join(filt), "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", f"{OUT}/final.tmp.mp4"]
subprocess.run(args, check=True); os.replace(f"{OUT}/final.tmp.mp4", f"{OUT}/final.mp4")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{OUT}/final.mp4", "-vf", "scale=720:1280", "-c:v", "libx264", "-b:v", "600k", "-maxrate", "900k", "-bufsize", "1800k", "-preset", "veryfast", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", M + "web/story26.tmp.mp4"], check=True)
os.replace(M + "web/story26.tmp.mp4", M + "web/story26.mp4")
print("done", dur, os.path.getsize(M + "web/story26.mp4") // 1e6, "MB")

# ---- stems (24 Nov, for the HD master in another chat): STEMS=1 python3 mix26.py
# Each WAV starts at 0:00 and runs the whole film. They are scaled by the final mix's one fixed gain, so the four add up to
# final_mix.wav (apart from the last true-peak limiting).
if os.environ.get("STEMS"):
    SD = M + "stems"; os.makedirs(SD, exist_ok=True)
    from scipy.io import wavfile as _wf
    def wwav(path, x):                                                   # 32-bit float, the film's exact length: nothing clipped
        _wf.write(path, SR, x[:int(round(dur * SR))].astype(np.float32))
    # the game's sounds alone, ducked by the voices exactly as in the film
    ga = ["ffmpeg", "-v", "error", "-y"]; gf = []
    for k, (f, off, at, ln, vol, fi, fo) in enumerate(CUES[1:]):
        ga += ["-stream_loop", "-1" if "murmur" in f or "gallop" in f else "0", "-i", f if f.startswith("/") else SND + f]
        gf.append(f"[{k}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim={off}:{off+ln},asetpts=PTS-STARTPTS,afade=t=in:d={fi},afade=t=out:st={max(0, ln-fo)}:d={fo},volume={vol},adelay={int(at*1000)}|{int(at*1000)},apad[g{k}]")
    ga += ["-i", OUT + "/voice_key.wav"]; nk = len(CUES) - 1
    gf.append("".join(f"[g{k}]" for k in range(nk)) + f"amix=inputs={nk}:normalize=0[game]")
    gf.append(f"[{nk}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=4[key]")
    gf.append(f"[game][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400:knee=4,atrim=0:{dur}[gout]")
    subprocess.run(ga + ["-filter_complex", ";".join(gf), "-map", "[gout]", "-ar", "44100", "-c:a", "pcm_s16le", SD + "/_game.wav"], check=True)
    G = load(SD + "/_game.wav"); n_ = min(N, len(G)); GM = np.zeros((N, 2)); GM[:n_] = G[:n_]
    # the whole final mix as WAV (the same chain as the film's sound)
    fa = ["ffmpeg", "-v", "error", "-y"] + args[4:args.index("-filter_complex")]
    subprocess.run(fa + ["-filter_complex", ";".join(filt), "-map", "[aout]", "-c:a", "pcm_s16le", SD + "/final_mix.wav"], check=True)
    FM = load(SD + "/final_mix.wav")
    pre = (mx + GM)[:min(len(FM), N)]; fm = FM[:len(pre)]
    gain = float(np.dot(fm.ravel(), pre.ravel()) / (np.dot(pre.ravel(), pre.ravel()) + 1e-12))
    sc = gain / max(1.0, peak / 0.95)                                   # mx was scaled by the same peak guard before
    wwav(SD + "/score_alone.wav", MUS * sc); wwav(SD + "/narration_alone.wav", VON * sc); wwav(SD + "/commentary_alone.wav", VOC * sc)
    wwav(SD + "/game_sounds_and_effects_alone.wav", FX * sc + GM * gain)
    os.remove(SD + "/_game.wav")
    print("stems written; final gain", round(20 * np.log10(gain + 1e-12), 2), "dB")
