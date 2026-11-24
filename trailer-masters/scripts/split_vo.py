# Split a take of N lines into its lines: choose N-1 silent gaps (in order) so the segment lengths best match each line's
# expected length (by its letters), favouring longer gaps. python3 split_vo.py narration lines|com
import numpy as np, wave, json, sys
name, key = sys.argv[1], sys.argv[2]
lines = json.load(open("/home/claude/mkt/vo_lines.json"))[key]
w = wave.open(f"{name}.wav"); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(float) / 32768
hop = int(0.01 * sr); e = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)]); on = e > 0.004
gaps = []; i = 0
while i < len(on):
    if not on[i]:
        j = i
        while j < len(on) and not on[j]: j += 1
        gaps.append((i * 0.01, j * 0.01)); i = j
    else: i += 1
t0 = gaps[0][1] if gaps and gaps[0][0] == 0 else 0.0
t1 = gaps[-1][0] if gaps and gaps[-1][1] >= len(on) * 0.01 - 0.02 else len(on) * 0.01
cand = [g for g in gaps if g[0] > t0 + 0.2 and g[1] < t1 - 0.2 and g[1] - g[0] >= 0.1]
L = [len(s.strip("“”")) + 4 for s in lines]; N = len(lines)
speech = (t1 - t0) - 0.45 * (N - 1); rate = speech / sum(L); exp = [l * rate for l in L]
INF = 1e18; M = len(cand)
# dp[k][j]: best cost with the k-th boundary at candidate j
import math
def seg_cost(a, b, k):  # segment k from time a to b
    d = b - a; return ((d - exp[k]) / (0.35 + 0.25 * exp[k])) ** 2
dp = [[INF] * M for _ in range(N - 1)]; bk = [[-1] * M for _ in range(N - 1)]
for j in range(M): dp[0][j] = seg_cost(t0, cand[j][0], 0) - 3 * (cand[j][1] - cand[j][0])
for k in range(1, N - 1):
    for j in range(k, M):
        best, arg = INF, -1
        for p in range(k - 1, j):
            if dp[k - 1][p] >= INF: continue
            c = dp[k - 1][p] + seg_cost(cand[p][1], cand[j][0], k)
            if c < best: best, arg = c, p
        dp[k][j] = best - 3 * (cand[j][1] - cand[j][0]); bk[k][j] = arg
best, j = INF, -1
for jj in range(M):
    c = dp[N - 2][jj] + seg_cost(cand[jj][1], t1, N - 1)
    if c < best: best, j = c, jj
idx = []; k = N - 2
while k >= 0: idx.append(j); j = bk[k][j]; k -= 1
idx = idx[::-1]
segs = []; s = t0
for j in idx: segs.append([round(s, 2), round(cand[j][0], 2)]); s = cand[j][1]
segs.append([round(s, 2), round(t1, 2)])
json.dump(segs, open(f"{name}_segs.json", "w"))
for (a, b), ln, ex in zip(segs, lines, exp): print(f"{a:7.2f} {b - a:5.2f} (exp {ex:4.2f})  {ln}")
