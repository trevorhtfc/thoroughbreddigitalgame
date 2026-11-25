// Does the draw matter too much on the round course? (owner, 24 Nov 2026: "wide draws are unrealistically ruining a
// horse's chance … the horse should be able to drop in or sit 2 wide or use a bit of early energy to get forwards").
// Draw in thirds by distance from the inside rail; for each: wins per 100 (33 each = even), share in the front half,
// lengths lost to running wide round the bends, by running style.
//   node check/draw.mjs [races per distance] [keys...]    COURSE=newmarket; SET='{...}' to try settings
import { runRace, makeRandom } from "../engine.js";
import { data, RACES, COURSE } from "./data.mjs";
if (process.env.SET) { const o = JSON.parse(process.env.SET); for (const [k, v] of Object.entries(o)) { const sec = ["bench", "rules", "benchDefaults", "balance"].find((s) => data.settings[s] && k in data.settings[s]) || "balance"; data.settings[sec][k] = v; } }
const argv = process.argv.slice(2), N = +(argv[0] || 80);
const KEYS = argv.slice(1).length ? argv.slice(1) : Object.keys(RACES).filter((k) => RACES[k].course !== "straight");
const H = data.settings.horse, ST = H.STYLES;
const T = () => ({ c: [0, 0, 0], w: [0, 0, 0], half: [0, 0, 0], wide: [0, 0, 0], sc: ST.map(() => [0, 0, 0]), sh: ST.map(() => [0, 0, 0]), sw: ST.map(() => [0, 0, 0]) });
const all = T(), per = {};
for (const key of KEYS) {
  const R = RACES[key]; if (!R) continue; const K = (per[key] = T()), start = data.stalls.starts[R.start];
  for (let s = 0; s < N; s++) {
    const seed = `draw-${COURSE}-${key}-${s}`, r = makeRandom(seed), n = Math.min(r.int(9, 17), data.stalls.maxRunners);
    const runners = Array.from({ length: n }, () => ({ rating: r.int(95, 106), style: ST[r.int(0, 4)], flex: H.FLEX[r.choice([0.3, 0.5, 0.2])], temperament: r.chance(0.3) ? "keen" : "calm" }));
    const { result } = runRace({ course: R.course, distance: R.distance, start: R.start, going: "Good", seed }, runners, data, { timeline: false });
    const third = new Array(n);
    runners.map((_, k) => [start.stalls[k].fromInsideRail, k]).sort((a, b) => a[0] - b[0]).forEach(([, k], j) => (third[k] = Math.min(2, Math.floor(3 * j / n))));
    for (const p of result.placed) for (const X of [K, all]) {
      const d = third[p.runner], st = ST.indexOf(runners[p.runner].style), h = p.place <= n / 2 ? 1 : 0;
      X.c[d]++; X.w[d] += p.place === 1; X.half[d] += h; X.wide[d] += p.wideLengths; X.sc[st][d]++; X.sh[st][d] += h; X.sw[st][d] += p.wideLengths;
    }
  }
}
const row = (k, X) => { const tot = X.c.reduce((a, b) => a + b), wt = X.w.reduce((a, b) => a + b);
  return `${k.padEnd(7)} wins/100 ${X.w.map((x, j) => (100 * (x / wt) / (X.c[j] / tot) / 3).toFixed(0)).join(" ")} | front half ${X.half.map((x, j) => (100 * x / X.c[j]).toFixed(0)).join(" ")}% | lengths lost wide ${X.wide.map((x, j) => (x / X.c[j]).toFixed(1)).join(" ")} | front half by style F/P/M/H ${X.sh.map((r, st) => r.map((x, j) => (100 * x / Math.max(1, X.sc[st][j])).toFixed(0)).join(",")).join("  ")} | lost wide ${X.sw.map((r, st) => r.map((x, j) => (x / Math.max(1, X.sc[st][j])).toFixed(1)).join(",")).join("  ")}`; };
console.log(`${COURSE}: draw thirds inside / middle / outside`);
for (const [k, X] of Object.entries(per)) console.log(row(k, X));
console.log(row("ALL", all));
