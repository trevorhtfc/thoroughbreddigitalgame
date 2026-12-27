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
// more rows behind the hoardings, wherever a crowd is already standing: a dozen deep, thinning at the back
export function deepen(spots, units, { ok, lift }) {
  const r = dice(411), g = new Grid(1), add = []; spots.forEach((s) => g.put(s));
  for (const u of units) { if (u.oz > 0) continue;              // (the far side; the stands' bank is packed already)
    const dx = (u.x1 - u.x0) / u.L, dz = (u.z1 - u.z0) / u.L;
    for (let d = 1.0; d < 13; d += 0.62) for (let t = 0; t < u.L; t += 0.56) {
      if (r() > (d < 7.5 ? 0.97 : 0.97 - 0.15 * (d - 7.5))) continue;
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

// ---- who stands where ---- (set 15, by number: 0-3 top hats, 4-7 other gentlemen, 8-15 ladies, 16-21 seated, 22-26 nobody's hat)
// From his photograph of Ascot (27 Dec): the top hats are together in one enclosure, on the stands' side; elsewhere most men are bare-headed
const SEATED = [[16, 0.9], [17, 0.7], [18, 1.9], [19, 1.0], [20, 0.7], [21, 1.4]];
const REST = [[4, 0.45], [5, 0.25], [6, 0.18], [7, 1.0], [8, 0.8], [9, 0.8], [10, 0.9], [11, 0.4], [12, 0.45], [13, 0.22], [14, 0.8], [15, 0.6], [22, 2.3], [23, 1.9], [24, 1.8], [25, 1.5], [26, 1.4]];
const mix = (l) => { const t = l.reduce((a, b) => a + b[1], 0); return (r) => { r *= t; for (const [k, w] of l) { if ((r -= w) < 0) return k; } return l[0][0]; }; };
const SMART = mix([[0, 3.4], [1, 2.6], [2, 0.9], [3, 0.25], ...REST.map(([k, w]) => [k, w * 0.62])]), GENERAL = mix([[0, 0.7], [1, 0.5], [2, 0.2], [3, 0.05], ...REST]), PLAIN = mix([[0, 0.06], ...REST]), SIT = mix(SEATED), SITPLAIN = mix(SEATED.slice(1));
const W = dice(977);
export const who = (s, formal) => { const r = W(); return s.seated ? (formal ? SIT : SITPLAIN)(r) : !formal ? PLAIN(r) : s.z > 0 ? SMART(r) : GENERAL(r); };

// ---- what they wear ---- (his words: "I do like the colour in the crowd", it is the contrast that was missing. So navy, black and white shirts,
// and among them colour that is really strong, in small touches: a red hat, a pink dress, a flash of orange)
const TAILS = bag([[6, ["#141519", "#191a1f", "#1d1e24"]], [1, ["#2b2d35", "#5a5d66", "#85878c"]]]);
const TOPPER = bag([[4, ["#151518", "#1b1b1e", "#202024"]], [2, ["#77767a", "#9a9894"]]]);
const SUIT = bag([[5, ["#1d2742", "#232f4e", "#1a2036"]], [3, ["#22242a", "#33363e", "#2c3a5c"]], [2, ["#4b5059", "#6b7078", "#3f5478"]], [1, ["#5c4a3b", "#8b7a62", "#b8a888", "#2f4a78"]]]);
const VEST = ["#d8d0bc", "#c9c4b6", "#c3c7ca", "#b9c6d0", "#cdbf9d", "#e4dfd2"];
const TIE = bag([[3, ["#5c2430", "#2a3654", "#8a8c93"]], [2, ["#b3262f", "#2f62b8", "#c43a78"]], [1, ["#d9a02e", "#e06a2a", "#3f8a63", "#8a4fb0"]]]);
const HATG = bag([[3, ["#ded0ae", "#cdbb93"]], [2, ["#5a4a3d", "#4a4c52"]], [1, ["#2a2c33", "#e6dcc6"]]]);
const VIVID = ["#d8202c", "#e0246e", "#e8611c", "#1f56c4", "#efb81c", "#0f8f78", "#7a35a8", "#e2423a", "#d6308c", "#1f8fd0"];
const FROCK = bag([[4, ["#ece6da", "#f2efe8", "#e2c3bb", "#ded2be"]], [2, ["#a9c6dc", "#dca0a8", "#a4c4a4", "#ead08c", "#b8a0d0"]], [4, ["#1b2036", "#17171b", "#26345a"]], [2, ["#2a4640", "#5a2234", "#6a7f9c"]], [1, VIVID]]);
const HAIR = bag([[5, ["#1a1412", "#241a15", "#2e2119"]], [3, ["#3d2a1d", "#4a3322"]], [1, ["#7a5a36", "#5e3320", "#6e6a66", "#96908a"]]]), LHAIR = bag([[3, ["#1c1513", "#2e2119", "#3d2a1d"]], [2, ["#5a3c26", "#7a5632"]], [1, ["#a37c48", "#6a3420", "#85807a"]]]);
const LHAT = bag([[4, ["#efe7d6", "#e4d7bb", "#f6f2ea", "#1a1a1e"]], [3, ["#d9c69c", "#26304c", "#e6bfc0", "#c3d3dd"]], [1, VIVID]]);
const mixHex = (a, b, t) => { const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), p = n(a), q = n(b); return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const R = dice(1207), pick = (a) => a[Math.floor(R() * a.length)];
export function dress(lady, top) {
  const hair = pick(lady ? LHAIR : HAIR);
  if (!lady) return top ? { hair, clothes: pick(TAILS), hat: pick(TOPPER), trim: pick(VEST), jacket: 0 } : { hair, clothes: pick(SUIT), hat: pick(HATG), trim: pick(TIE), jacket: 0 };
  // dressed as a set: hat, belt and bag chosen to go with the dress; nearly half wear a short jacket over it
  const c = pick(FROCK), m = R(), hat = m < 0.38 ? mixHex(c, "#f3ecdf", 0.28) : pick(LHAT), trim = m < 0.6 ? hat : pick(["#efe7d6", "#1f2026", "#2a3654", "#d8202c", "#e0246e", "#cdb48a"]);
  return { hair, clothes: c, hat, trim, jacket: R() < 0.46 ? 1 + Math.floor(R() * 6) : 0 };
}

// ---- how the light falls on them ---- (vSfM: x how hemmed in, y which jacket, z how much lower they sit)
export const JACKET = `if (vSfM.y > 0.5 && (frock > 0.5 || sp < 0.5)) { float jk = floor(vSfM.y + 0.5), je = 0.006 + px, hem = 0.98 + 0.05 * fract(vUpSeed * 13.7);
      vec3 jc = jk < 1.5 ? vec3(0.76, 0.70, 0.59) : jk < 2.5 ? vec3(0.030, 0.042, 0.085) : jk < 3.5 ? vec3(0.018, 0.018, 0.021) : jk < 4.5 ? vec3(0.42, 0.36, 0.27) : jk < 5.5 ? c * 0.42 : mix(c, vec3(0.80, 0.76, 0.68), 0.6);
      float jy = vUpO.y + vSfM.z, open = smoothstep(-je, je, abs(vUpO.x) - 0.018 - max(0.0, jy - 1.12) * 0.16) + step(0.0, vUpO.z); c = mix(c, jc, smoothstep(-je, je, jy - hem) * min(open, 1.0)); }`;
export const HEMMED = `{ float dn = vSfM.x, y = vUpO.y + vSfM.z; c *= mix(1.0, mix(0.20, 1.0, smoothstep(0.45, 1.40, y)), 0.90 * dn); c *= mix(1.0, 0.90, dn * (1.0 - skin)); c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 1.0, 0.95), skin * 0.20); }`;
