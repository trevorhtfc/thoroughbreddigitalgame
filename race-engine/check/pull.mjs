// Does taking a pull from a wide draw into a hot pace pay? (owner, 24 Nov 2026.) Hot cards on the round course; the
// wide-drawn front-runners and prominent horses that can settle, with WIDE_PULL off and on.   node check/pull.mjs  (COURSE=newmarket)
import { runRace, makeRandom } from "../engine.js";
import { data, RACES, COURSE } from "./data.mjs";
const H = data.settings.horse, B = data.settings.balance, KEYS = Object.keys(RACES).filter((k) => RACES[k].course !== "straight");
function run(pull) {
  B.WIDE_PULL = pull; let c = 0, pl = 0, w = 0, half = 0, pulled = 0;
  for (const key of KEYS) for (let s = 0; s < 120; s++) {
    const R = RACES[key], r = makeRandom("pt" + key + s), n = r.int(10, 17), start = data.stalls.starts[R.start];
    // a hot card: half the field front-runners or prominent
    const runners = Array.from({ length: n }, () => ({ rating: r.int(96, 105), style: H.STYLES[r.chance(0.6) ? r.int(0, 2) : r.int(2, 4)], flex: H.FLEX[r.choice([0.3, 0.5, 0.2])], temperament: r.chance(0.3) ? "keen" : "calm" }));
    const { result } = runRace({ course: R.course, distance: R.distance, start: R.start, going: "Good", seed: "pt" + key + s }, runners, data, { timeline: false });
    const rank = runners.map((_, k) => [start.stalls[k].fromInsideRail, k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    for (const p of result.placed) {
      const h = runners[p.runner], d = rank.indexOf(p.runner);
      if (d < 0.6 * n || H.STYLES.indexOf(h.style) > 1 || h.flex === "set" || h.temperament === "keen") continue;
      c++; pl += (p.place - 1) / (n - 1); w += p.place === 1; half += p.place <= n / 2; pulled += p.tookPull;
    }
  }
  return `wide-drawn front/prominent that can settle: ${c} runs, took a pull ${(100 * pulled / c).toFixed(0)}%, won ${(100 * w / c).toFixed(1)}%, front half ${(100 * half / c).toFixed(0)}%, avg place out of 10 ${(1 + 9 * pl / c).toFixed(2)}`;
}
console.log(COURSE, "hot cards. no pulling:", run([0, 0, 0, 0]));
console.log(COURSE, "hot cards. pulling:   ", run([0, 0, 0.5, 0.8]));
