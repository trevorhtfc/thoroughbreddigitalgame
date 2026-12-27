// The crowd as one body of people (owner, 27 Dec 2026: "something about the collective graphic of the crowd that just is a bit juvenile").
// Put beside his photographs of Ascot and Newmarket, ours was hundreds of separate people, each one solid bright colour from neck to hem,
// evenly spaced, bolt upright and lit to the shoes. A real crowd is mostly dark and neutral with a few colours in it, stands packed at the
// rail and in knots behind, and is dark between the bodies, so it is faces and hats that catch the light. Test look only (?surf=1; &mass=0 without).
const dice = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const bag = (o) => { const a = []; for (const [n, list] of o) for (const c of list) for (let i = 0; i < n; i++) a.push(c); return a; };

// ---- where people stand ----
class Grid {
  constructor(c) { this.c = c; this.m = new Map(); }
  k(x, z) { return Math.floor(x / this.c) * 100003 + Math.floor(z / this.c); }
  put(s) { const k = this.k(s.x, s.z); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(s); }
  near(s, r, fn) { const n = Math.ceil(r / this.c); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const o of this.m.get(this.k(s.x + i * this.c, s.z + j * this.c)) || []) if (o !== s && Math.abs(o.y - s.y) < 1 && (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < r * r && fn(o) === false) return; }
}
// more rows behind the hoardings, wherever a crowd is already standing: eight or nine deep, thinning at the back
export function deepen(spots, units, { ok, lift }) {
  const r = dice(411), g = new Grid(1), add = []; spots.forEach((s) => g.put(s));
  for (const u of units) { if (u.oz > 0) continue;              // (the far side; the stands' bank is packed already)
    const dx = (u.x1 - u.x0) / u.L, dz = (u.z1 - u.z0) / u.L;
    for (let d = 1.0; d < 9.5; d += 0.62) for (let t = 0; t < u.L; t += 0.56) {
      if (r() > (d < 5.5 ? 0.95 : 0.95 - 0.17 * (d - 5.5))) continue;
      const a = t + (r() - 0.5) * 0.3, b = d + (r() - 0.5) * 0.36, s = { x: u.x0 + dx * a + u.ox * b, z: u.z0 + dz * a + u.oz * b, y: 0, seated: false, back: b };
      if (!ok(s.x, s.z)) continue; s.y = lift(s.x, s.z);
      let hit = false, n = 0; g.near(s, 2.6, (o) => { if (o.added) return; n++; if (Math.hypot(o.x - s.x, o.z - s.z) < 0.42) { hit = true; return false; } });
      if (hit || n < 3) continue;
      g.near(s, 0.42, () => { hit = true; return false; }); if (hit) continue;
      s.added = true; add.push(s); g.put(s); } }
  spots.push(...add); return add.length;
}
// behind them, knots of friends: turned in to one another, or side by side watching. Then who is hemmed in, and how everyone leans
export function gather(spots, { loose, ok, lift }) {
  const r = dice(733), g = new Grid(2), left = new Set(); let knots = 0;
  for (const s of spots) if (!s.seated && loose(s)) { left.add(s); g.put(s); }
  for (const s of [...left]) {
    if (!left.has(s)) continue; left.delete(s);
    const want = [1, 2, 2, 3, 3, 4, 4, 5, 6][Math.floor(r() * 9)] - 1, mates = [];
    g.near(s, 3.6, (o) => { if (left.has(o)) mates.push(o); }); mates.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)); mates.length = Math.min(mates.length, want);
    const all = [s, ...mates], n = all.length, line = r() < 0.4, a0 = r() * 6.283, cx = s.x, cz = s.z, to = s.z < 0 ? Math.PI : 0;
    if (n < 2) { s.face = to + (r() - 0.5) * 1.8; continue; }
    knots++;
    all.forEach((o, i) => { left.delete(o); const w = (i - (n - 1) / 2) * 0.52, R = 0.24 + 0.105 * n, a = a0 + (i / n) * 6.283 + (r() - 0.5) * 0.45, x = line ? cx + w : cx + Math.cos(a) * R, z = line ? cz + (r() - 0.5) * 0.34 : cz + Math.sin(a) * R;
      if (!ok(x, z)) return; o.y += lift(x, z) - lift(o.x, o.z); o.x = x; o.z = z; o.face = line ? to + (r() - 0.5) * 0.7 : Math.atan2(x - cx, z - cz) + (r() - 0.5) * 0.7; o.sure = 1; });
  }
  const h = new Grid(1); spots.forEach((s) => h.put(s));
  for (const s of spots) { let n = 0; h.near(s, 1.15, () => { n++; }); s.dens = Math.min(1, n / 6);
    s.lean = [(r() - 0.5) * 0.11 + (s.back !== undefined && s.back < 1.2 ? 0.05 : 0.012), (r() - 0.5) * 0.10]; }
  return knots;
}

// ---- what they wear ----
const TAILS = bag([[5, ["#17181c", "#1c1d22", "#202127"]], [2, ["#2b2d35", "#3a3c44"]], [2, ["#7f8186", "#9a9b9d"]]]);
const TOPPER = bag([[4, ["#17171a", "#1e1e21", "#232327"]], [1, ["#8b8986", "#a09d97"]]]);
const SUIT = bag([[4, ["#20283c", "#262d3f", "#2b2d33"]], [3, ["#3a3d45", "#4b5059", "#2f3a52"]], [3, ["#6b7078", "#6a5442", "#545c4b"]], [2, ["#b8a888", "#cfc4ac", "#8b7a62", "#7488a2"]]]);
const VEST = ["#d8d0bc", "#c9c4b6", "#c3c7ca", "#b9c6d0", "#cdbf9d", "#e4dfd2"];
const TIE = bag([[3, ["#5c2430", "#2a3654", "#3b3f48", "#6d6f74"]], [2, ["#8a8c93", "#7f3a40", "#4b6a86"]], [1, ["#b98a3e", "#9c5f78", "#587a63", "#b5b0a4"]]]);
const HATG = bag([[3, ["#ded0ae", "#cdbb93"]], [2, ["#5a4a3d", "#4a4c52", "#6e6a64"]], [1, ["#2a2c33", "#e6dcc6"]]]);
// the ladies: [dress, how often]. Quiet first, then soft colours, then dark, and one in seven or so that sings
const FROCK = bag([[3, ["#e9dfcd", "#e2c3bb", "#ded2be"]], [3, ["#aec6d6", "#d3a3a6", "#a9bda4", "#e0cd9c", "#b7a5c4"]], [2, ["#7f9fbe", "#c08ca0", "#cf9f82", "#86a58c", "#24304a"]], [1, ["#1d1e23", "#2f4640", "#5a2a37", "#37435e"]], [2, ["#c4454f", "#d57560", "#2f66a8", "#cc7196", "#dcb04a", "#3d8a78", "#7f62a4"]]]);
const LHAT = ["#efe7d6", "#e4d7bb", "#d9c69c", "#f4efe4", "#1d1d21", "#2c3650", "#e6bfc0", "#c3d3dd", "#d9d3a8", "#d98f94"];
const mixHex = (a, b, t) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = n(a), q = n(b); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const R = dice(1207), pick = (a) => a[Math.floor(R() * a.length)];
export function dress(lady, top) {
  if (!lady) return top ? { clothes: pick(TAILS), hat: pick(TOPPER), trim: pick(VEST), jacket: 0 } : { clothes: pick(SUIT), hat: pick(HATG), trim: pick(TIE), jacket: 0 };
  // dressed as a set: hat, belt and bag chosen to go with the dress; nearly half wear a short jacket over it
  const c = pick(FROCK), m = R(), hat = m < 0.38 ? mixHex(c, "#f3ecdf", 0.28) : pick(LHAT), trim = m < 0.6 ? hat : pick(["#efe7d6", "#1f2026", "#2a3654", "#cdb48a", "#7f3a40"]);
  return { clothes: c, hat, trim, jacket: R() < 0.46 ? 1 + Math.floor(R() * 6) : 0 };
}

// ---- how the light falls on them ---- (vSfM: x how hemmed in, y which jacket)
export const JACKET = `if (vSfM.y > 0.5 && (frock > 0.5 || sp < 0.5)) { float jk = floor(vSfM.y + 0.5), je = 0.006 + px, hem = 0.98 + 0.05 * fract(vUpSeed * 13.7);
      vec3 jc = jk < 1.5 ? vec3(0.76, 0.70, 0.59) : jk < 2.5 ? vec3(0.030, 0.042, 0.085) : jk < 3.5 ? vec3(0.018, 0.018, 0.021) : jk < 4.5 ? vec3(0.42, 0.36, 0.27) : jk < 5.5 ? c * 0.42 : mix(c, vec3(0.80, 0.76, 0.68), 0.6);
      float open = smoothstep(-je, je, abs(vUpO.x) - 0.018 - max(0.0, vUpO.y - 1.12) * 0.16) + step(0.0, vUpO.z); c = mix(c, jc, smoothstep(-je, je, vUpO.y - hem) * min(open, 1.0)); }`;
export const HEMMED = `{ float dn = vSfM.x, y = vUpO.y; c *= mix(1.0, mix(0.20, 1.0, smoothstep(0.45, 1.40, y)), 0.86 * dn); c *= mix(1.0, 1.07, dn * skin); }`;
