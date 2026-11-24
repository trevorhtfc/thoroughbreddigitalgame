# The owner's third brief (Runway piece, 21 Nov 23:18, audio/score_b3.mp3, 131 s, 120 BPM in 4-second phrases) cut to the
# film's marks. python3 score_cut3.py -> audio/score_b3_cut.wav. The score's own silences are used for the film's:
# its 10-12 s gap for the drop after "Thoroughbred", its 74-76 s stop for the cut to black before the races, its
# 124-125 s stop and hit for the photo finish and the result. Edits are whole 4-second phrases, joined just before a phrase.
import sys, subprocess, wave, numpy as np
sys.argv = ["x"]; sys.path.insert(0, "/home/claude/mkt")
import v26, v22
SR = 44100
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "audio/score_b3.mp3", "-ac", "2", "-ar", str(SR), "-f", "s16le", "-"], capture_output=True).stdout
M = np.frombuffer(raw, "<i2").reshape(-1, 2).astype(float) / 32768
D = [c[0] for c in v26.CUT]; ST = np.concatenate([[0], np.cumsum(D)]); S = {n: float(ST[i]) for i, n in enumerate(v26.NAMES)}
TOTAL = float(ST[-1]); out = np.zeros((int((TOTAL + 1) * SR), 2))
DROP = S["nm"] + v26.T_DROP; FZ = S["photo"] + v22.T_FREEZE; RES = S["photo"] + v22.T_RESULT
def put(m0, m1, at, fi=0.03, fo=0.03, vol=1.0):
    seg = M[int(m0 * SR):int(m1 * SR)].copy(); n = len(seg); e = np.ones(n); a, b = int(fi * SR), int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b))
    i = int(at * SR); n = min(n, len(out) - i); out[i:i + n] += seg[:n] * (e[:n] * vol)[:, None]
P = 0.02                                                                # join just before the phrase's first note
# owner, 21 Nov 23:41: (1) TO THE RACES "sounds like someone guillotined the music": now the phrase is let go and the
# score's own single low hit (its 125 s "dum", in E) terminates it; (2) the gallery's phrases needed a progression to
# close the section: the opening phrases are E, E, D, C (0, 4, 8, 12 s), so the gallery now runs E, E, E, D, C and the
# build lifts back to E; (3) the line: the score's own stop (124 s) now lands on the photo freeze instead of being cut.
OFF_N = 81.6 - 74.0                                                     # Newmarket: the score's stop lands as the flags go out
OFF_R2 = FZ - 124.0                                                     # the race: the score's own stop lands on the photo freeze
OFF_R1 = OFF_R2 + 10.0                                                  # five bars (92-102 s) out: the race music starts with the first course shot (00:10)
OFF_R3 = RES - 125.0                                                    # the result: the score's hit and its last bars
put(0.0, 9.85, 0.0, fi=0.0, fo=0.10)                                    # the opening phrases (E, E, D); the name is said in the silence
# owner, 22 Nov 00:31: the low notes in groups of four with proper progressions. The score's opening phrases are E, E, D, C
# (0, 4, 8, 12 s) and E, E (16, 20 s). Group one, the intro: E, E, D (to "Thoroughbred"), then C as the light leaves for
# the Jockey Club (the 4th, a different note). Group two, the paintings: E, E, C, D, climbing C-D into the build's E.
for k, p in enumerate((12.0, 16.0, 20.0, 12.0, 8.0)):                   # C | E, E, C, D ...
    s0 = max(0.0, p - P); put(s0, p + 4.0 - P, S["jc"] + 4.0 * k + (s0 - (p - P)), fi=0.0 if k == 0 else 0.02, fo=0.02)
# owner, 23:51: still not convinced by the TO THE RACES ending. Now the build runs to TO THE RACES and the score's own
# closing figure (its last four hits, 127.0-129.6 s, a deliberate final cadence in E) finishes it, the last hit landing as
# the flags go out (1:22.0), ringing into the black.
# 00:00: "it's just slashed into the other bit of the music". Now no phrase is cut: the build plays its last bar to the
# end (orig 74.0, where the score would stop dead) and the closing figure begins on that next downbeat, as an ending.
FIG = 74.0 + OFF_N                                                      # the downbeat after the build's last bar (1:21.6)
put(24.0 - P, 74.0 - P, 24.0 - P + OFF_N, fi=0.02, fo=0.02)             # the build, every bar complete
put(127.0 - P, 129.2, FIG - P, fi=0.0, fo=0.25)                          # the closing figure, from its own first note, to its natural end
# owner, 23:51: "something in the music to emphasise the first Thoroughbred a tad more": the score's single low hit in E
# (its 125 s "dum") as the word ends and the map goes to black: the opening's D phrase resolves to E on the name.
# (00:00: the extra hit after "Thoroughbred" removed: "I didn't mean stick a random note in")
put(76.0 - P, 92.0 - P, 76.0 - P + OFF_R1, fi=0.0, fo=0.02)             # the races from the black
put(102.0 - P, 124.6, 102.0 - P + OFF_R2, fi=0.02, fo=0.15)             # to the line, ending as the score ends its phrase
put(125.0 - P, len(M) / SR, 125.0 - P + OFF_R3, fi=0.0, fo=1.0)         # the result: the hit, then the last bars
g = np.ones(len(out))
def hush(a, b, fo=0.05, fi=0.02):
    i0, i1, i2, i3 = (int(x * SR) for x in (a, a + fo, b, b + fi)); g[i0:i1] = np.linspace(1, 0, i1 - i0); g[i1:i2] = 0; g[i2:i3] = np.linspace(0, 1, i3 - i2)
# owner, 23:51: more musical alignment on the second card: the music holds its breath while the card turns and comes back
# on the strong beat as its face lands (about 0:55.7), with the low hit under it.
SIL = S["rev2"] + 0.9 - v26.REV_OFF + 0.5                               # the silver card's face lands
out = out * g[:, None]                                                  # (00:00: the silver-card gap and hit removed: they chopped the music)
out = out[:int(TOTAL * SR)]
with wave.open("audio/score_b3_cut.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767).astype("<i2").tobytes())
print("closing figure", round(FIG, 2), "| title hit", round(DROP - 0.1, 2), "| silver", round(SIL, 2), "| races start", round(76 + OFF_R1, 2), "| stop at", round(124 + OFF_R2, 2), "| result hit", round(125 + OFF_R3, 2))
