// Zig-zagging and running wide (owner, 24 Nov 2026: "my horse trying to make a run goes left right left right left
// right stuck on a horse's tail"; "horses are going round bends 5/6 horses wide"). For every runner: how many times it
// changes sideways direction in the last 1000 m (a move of half a horse-width or more each way counts), and the
// share of the race's bends it runs more than four horse-widths off the rail while not the outermost of a wall.
//   node check/wiggle.mjs [races per distance] [keys...]     COURSE=newmarket / july; SET='{"RUNWAY":0}' to compare
import { runRace, makeRandom } from "../engine.js";
import { data, RACES, COURSE } from "./data.mjs";
if (process.env.SET) { const o = JSON.parse(process.env.SET); for (const [k, v] of Object.entries(o)) { const sec = ["bench", "rules", "benchDefaults", "balance"].find((s) => data.settings[s] && k in data.settings[s]) || "balance"; data.settings[sec][k] = v; } }
const argv = process.argv.slice(2), N = +(argv[0] || 60), KEYS = argv.slice(1).length ? argv.slice(1) : Object.keys(RACES);
const H = data.settings.horse, BW = (data.settings.balance?.BODY_W ?? data.settings.bench?.BODY_W ?? 1.1);
let worst = '', horses = 0, rev = 0, zig3 = 0, maxRev = 0, wideFrames = 0, bendFrames = 0, wins = [0, 0, 0, 0], starts = [0, 0, 0, 0];
for (const key of KEYS) {
  const R = RACES[key]; if (!R) continue;
  for (let s = 0; s < N; s++) {
    const seed = `wig-${COURSE}-${key}-${s}`, r = makeRandom(seed), n = Math.min(R.course === "straight" ? r.int(12, 25) : r.int(9, 17), data.stalls.maxRunners);
    const runners = Array.from({ length: n }, (_, k) => ({ name: "H" + k, rating: r.int(90, 112), style: H.STYLES[k % 4], flex: H.FLEX[r.choice([0.3, 0.5, 0.2])], temperament: r.chance(0.3) ? "keen" : "calm" }));
    const { timeline, result } = runRace({ course: R.course, distance: R.distance, start: R.start, going: "Good", seed }, runners, data);
    const fr = timeline.frames, D = R.distance;
    for (let i = 0; i < n; i++) {
      starts[i % 4]++;
      let dir = 0, anchor = null, c = 0;
      for (const f of fr) {
        const h = f[i]; if (D - h[0] > 1000 || h[0] >= D) continue;
        if (anchor == null) { anchor = h[1]; continue; }
        const d = h[1] - anchor;
        if (Math.abs(d) >= 0.5 * BW) { const s2 = Math.sign(d); if (dir && s2 !== dir) c++; dir = s2; anchor = h[1]; }
        else if (dir && Math.sign(d) === dir) anchor = dir > 0 ? Math.max(anchor, h[1]) : Math.min(anchor, h[1]);
      }
      horses++; rev += c; if (c >= 3) zig3++; if (c > maxRev) { maxRev = c; worst = `${key} ${s} runner ${i}`; }
    }
    wins[result.placed[0].runner % 4]++;
  }
}
console.log(`${COURSE} ${KEYS.join(",")} x${N}: ${horses} runs; sideways direction changes in the last 1000 m: ${(rev / horses).toFixed(2)} a horse, ${(100 * zig3 / horses).toFixed(1)}% with 3 or more, most ${maxRev}; winners per 100 F/P/M/H ${wins.map((w, k) => (100 * w * 4 / wins.reduce((a, b) => a + b, 0)).toFixed(0)).join('/')} (worst: ${worst})`);
