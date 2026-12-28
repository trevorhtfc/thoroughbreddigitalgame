// Thoroughbred race view: real surfaces (test, 26 Dec 2026). Loaded only with ?surf=1 on the address; without it the race
// view is exactly as before. The owner sent a clip of a flat toy racing game turned into a rich one in twelve steps ("I want
// this level of graphic uplift in the game"). The gap it showed: our things are one flat colour each. So here every thing
// gets a surface: paint on boards, render on walls, weave and folds in canvas and cloth, scuffs on the rail, hair on the
// horses, standing grass; each surface shines as much as it should; gaps go dark; cloth and grass glow with the sun behind.
// All of it is worked out in the 3D, on the things themselves. Nothing is laid over the finished picture.
//   &sfoff=grass,ao,cloth,coat,...   leave parts out (checking aid)
import * as THREE from "three";
import * as DP from "./deep.js";
import * as PH from "./photo.js"; export const PHOTO = PH;
const D = DP.D;
const q = new URLSearchParams(location.search), OFF = (q.get("sfoff") || "").split(",");
export const has = (k) => !OFF.includes(k);
let MOOD = { shade: [0.17, 0.205, 0.20], bounce: 1 };      // from the day (uplift.js)
let LINKS = null, DAY = {}; export const link = (u) => { LINKS = u; };
export { dust, motion } from "./deep.js"; export const lines = (list, L) => { DP.U.sfLineL.value = L; list.slice(0, 3).forEach((l, i) => DP.U.sfLine.value[i].set(...l)); }; export const DEEP = DP.DEEP;
export const bounce = () => num("bounce", 1.25) * MOOD.bounce;
export const setMood = (L) => { DAY = L; if (L.grade) MOOD = { shade: L.gndShade.map((v, i) => Math.min(1, v / L.gndSun[i] * [0.98, 0.93, 0.78][i])), bounce: L.bounce ?? 1 }; };
const num = (k, d) => (q.get(k) === null ? d : Number(q.get(k)));

// ---------- One detail picture, read at many sizes ----------
// r: soft clouds with detail at every size; g: long ridges (creases, cracks); b: fine speckle; a: cells (pebbles, dabs)
function detailTex(n = 512) {
  let s = 987654321; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const lattice = (c) => { const g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const layer = (c) => { const g = lattice(c), o = new Float32Array(n * n), f = c / n;
    for (let y = 0; y < n; y++) { const v = y * f, y0 = Math.floor(v), fy = v - y0, sy = fy * fy * (3 - 2 * fy), r0 = (y0 % c) * c, r1 = ((y0 + 1) % c) * c;
      for (let x = 0; x < n; x++) { const u = x * f, x0 = Math.floor(u), fx = u - x0, sx = fx * fx * (3 - 2 * fx), a = x0 % c, b = (x0 + 1) % c;
        o[y * n + x] = (g[r0 + a] * (1 - sx) + g[r0 + b] * sx) * (1 - sy) + (g[r1 + a] * (1 - sx) + g[r1 + b] * sx) * sy; } } return o; };
  const R = new Float32Array(n * n), G = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
  let amp = 1, tot = 0; for (let c = 5; c <= 256; c *= 2) { const l = layer(c); for (let i = 0; i < R.length; i++) R[i] += l[i] * amp; tot += amp; amp *= 0.58; }
  let a2 = 1, t2 = 0; for (let c = 7; c <= 224; c *= 2) { const l = layer(c); for (let i = 0; i < G.length; i++) G[i] += (1 - Math.abs(l[i] * 2 - 1)) * a2; t2 += a2; a2 *= 0.5; }
  const C = 40, px = [], py = []; for (let i = 0; i < C * C; i++) { px.push(rnd()); py.push(rnd()); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x * C / n, v = y * C / n, cx = Math.floor(u), cy = Math.floor(v); let m = 9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const id = ((cy + j + C) % C) * C + ((cx + k + C) % C), dx = cx + k + px[id] - u, dy = cy + j + py[id] - v; m = Math.min(m, dx * dx + dy * dy); }
    d[i * 4] = 255 * Math.min(1, Math.max(0, (R[i] / tot - 0.5) * 1.9 + 0.5)); d[i * 4 + 1] = 255 * Math.min(1, Math.max(0, (G[i] / t2 - 0.55) * 1.8 + 0.5));
    d[i * 4 + 2] = 255 * rnd(); d[i * 4 + 3] = 255 * Math.min(1, Math.sqrt(m));
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PH.LITE ? 1 : 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}
const TEX = detailTex();
export const U = { sfTex: { value: TEX }, sfShMap: { value: null }, sfShM: { value: new THREE.Matrix4() }, sfShOn: { value: 0 }, sfShTx: { value: 1 / 4096 } };

// ---------- What each part is made of, from its material's name ----------
const KINDS = { paint: 1, render: 2, roof: 3, metal: 4, glass: 5, canvas: 6, stone: 7, rail: 8, crowd: 9, plain: 10, cloth: 11, gloss: 12, leaf: 13, pane: 14 };
export function kindOf(mat, kind = "") {
  if (mat.userData.sf) return mat.userData.sf;
  if (kind === "crowd") return "crowd";
  if (kind === "tree") return "";
  const n = mat.name || "";
  if (/leaf|hedge|flower|digit|clock_face/.test(n)) return "";
  if (/glass/.test(n)) return "glass";
  if (/roof/.test(n)) return "roof";
  if (/iron|steel|metal|gilt|finial|tyre|hub|_dark|sp_frame/.test(n)) return "metal";
  if (/canvas|stripe|skirt|balloon|acc_/.test(n)) return "canvas";
  if (/wall|podium/.test(n)) return "render";
  if (/steps|deck/.test(n)) return "stone";
  if (/rail_white/.test(n)) return "rail";
  if (/trim|timber|seat|flagpole|board|door|fascia|red|pad|frame/.test(n)) return "paint";
  return "";
}

const WORLD9 = `vec2 g = s.xy / (tx * 2.1), c = floor(g + 0.5), e = g - c; vec3 wx = vec3(0.5 * (0.5 - e.x) * (0.5 - e.x), 0.75 - e.x * e.x, 0.5 * (0.5 + e.x) * (0.5 + e.x)), wy = vec3(0.5 * (0.5 - e.y) * (0.5 - e.y), 0.75 - e.y * e.y, 0.5 * (0.5 + e.y) * (0.5 + e.y)); float l = 0.0; for (int i = 0; i < 9; i++) { int x = i - (i / 3) * 3, y = i / 3; l += wx[x] * wy[y] * smoothstep(-0.5, 0.5, (texture2D(m, (c + vec2(float(x), float(y)) - 1.0) * 2.1 * tx).r - s.z + bias) / max(bias, 1e-5)); } return l; }`;      // (nine fixed points, blended: no speckle)
export const WORLD_SUN = `// the stands' and trees' own shadows: looked up from the plain wall, not its bumps (that tore ragged holes along the edge), and read
// over a wider round, each dot its own way, so the edge is soft and not in steps
float sfWorldMap(sampler2D m, mat4 M, vec3 p, float tx, float bias) { vec3 s = (M * vec4(p, 1.0)).xyz * 0.5 + 0.5; if (s.x < 0.006 || s.x > 0.994 || s.y < 0.006 || s.y > 0.994 || s.z > 1.0) return -1.0;
  ${PH.LITE ? WORLD9 : `float l = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318; for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996 + j, r = sqrt((float(i) + 0.5) / 16.0) * 3.0; l += smoothstep(-0.5, 0.5, (texture2D(m, s.xy + vec2(cos(a), sin(a)) * r * tx).r - s.z + bias) / max(bias, 1e-5)); } return l / 16.0; }`}
float sfWorldSun(vec3 p, vec3 n) { vec3 o = p + n * (0.3 + 0.8 * (1.0 - abs(n.y)) * (1.0 - clamp(dot(n, upSun), 0.0, 1.0))) + upSun * 0.3; float a = sfWorldMap(upSh1, upShM1, o, upShT.x, upShT.z);
  if (a < 0.0) { a = sfWorldMap(upSh2, upShM2, o + n * 0.5 + upSun * 0.5, upShT.y, upShT.w); if (a < 0.0) a = 1.0; } return a * (1.0 - upCloud(p.xz)); }
`;
export const HEAD = `
uniform sampler2D sfTex; uniform sampler2D sfShMap; uniform mat4 sfShM; uniform float sfShOn, sfShTx;
vec3 sfNrm = vec3(0.0, 1.0, 0.0); vec3 sfMir = vec3(0.0); float sfChip = 0.0, sfRough = 0.8, sfSpec = 0.0, sfThru = 0.0, sfV = 1.0, sfCav = 1.0;
vec2 sfUv(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > 0.72 ? p.xz : a.x > a.z ? p.zy : p.xy; }
void sfFrame(vec3 n, out vec3 T, out vec3 B) { vec3 a = abs(n); if (a.y > 0.72) { T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); } else if (a.x > a.z) { T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); } else { T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); } }
// a groove every s metres, w wide: 1 in the groove; drawn no finer than the screen can hold, and faded before it could shimmer
float sfLine(float v, float s, float w, float px) { float f = abs(fract(v / s + 0.5) - 0.5) * s; float e = max(px, w * 0.4); return (1.0 - smoothstep(w * 0.5, w * 0.5 + e, f)) * clamp(w / max(px, w), 0.0, 1.0) * (1.0 - smoothstep(s * 0.25, s * 0.6, px)); }
vec3 sfSkyAt(vec3 r) { return mix(vec3(0.10, 0.13, 0.06), mix(vec3(0.80, 0.86, 0.86), vec3(0.24, 0.46, 0.78), smoothstep(0.05, 0.7, r.y)), smoothstep(-0.06, 0.10, r.y)); }
vec3 sfBump(vec3 nrm, vec3 vp, vec3 P, vec3 grad) { vec3 dx = dFdx(vp), dy = dFdy(vp), r1 = cross(dy, nrm), r2 = cross(nrm, dx); float det = dot(dx, r1);
  vec3 g = sign(det) * (dot(grad, dFdx(P)) * r1 + dot(grad, dFdy(P)) * r2); float L = length(g), m = abs(det) * 1.1; if (L > m) g *= m / L; return normalize(abs(det) * nrm - g); }
float sfGgx(vec3 N, vec3 V, vec3 L, float r) { vec3 H = normalize(V + L); float a = r * r, a2 = a * a, nh = max(dot(N, H), 0.0), nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.05), d = nh * nh * (a2 - 1.0) + 1.0; float k = a * 0.5; return a2 / (3.14159 * d * d) * nl / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); }
`;

// the height of each surface (metres, drawn a little deep so it reads), for its bumps
const HEIGHT = {
  paint: `float sfH(vec2 u, float px) { float g = texture2D(sfTex, vec2(u.x * 0.35, u.y * 3.1)).g; return -0.010 * BRD * sfLine(u.y, 0.19, 0.016, px) + 0.0016 * g + 0.0022 * texture2D(sfTex, u * 0.9).r; }`,
  render: `float sfH(vec2 u, float px) { return 0.010 * texture2D(sfTex, u * 0.42).r + 0.0045 * texture2D(sfTex, u * 2.3).r - 0.012 * max(sfLine(u.y, 0.62, 0.018, px), sfLine(u.x + floor(u.y / 0.62 + 0.5) * 0.62, 1.24, 0.018, px)) * 0.55; }`,
  roof: `float sfH(vec2 u, float px) { return 0.022 * sfLine(u.x, 0.62, 0.05, px) + 0.006 * texture2D(sfTex, u * vec2(0.5, 0.12)).r; }`,
  metal: `float sfH(vec2 u, float px) { return 0.0015 * texture2D(sfTex, u * 3.0).r; }`,
  glass: `float sfH(vec2 u, float px) { return 0.010 * texture2D(sfTex, u * 0.16).r; }`,
  canvas: `float sfH(vec2 u, float px) { return 0.055 * texture2D(sfTex, u * vec2(0.22, 0.07)).g + 0.018 * texture2D(sfTex, u * vec2(0.9, 0.35)).r + 0.0012 * (sin(u.x * 900.0) * sin(u.y * 900.0)) * (1.0 - smoothstep(0.0008, 0.003, px)) - 0.010 * sfLine(u.x, 1.4, 0.03, px); }`,
  stone: `float sfH(vec2 u, float px) { return 0.006 * texture2D(sfTex, u * 0.8).r + 0.004 * texture2D(sfTex, u * 4.0).a; }`,
  rail: `float sfH(vec2 u, float px) { return 0.0024 * texture2D(sfTex, u * vec2(0.5, 2.2)).r + 0.0008 * texture2D(sfTex, u * vec2(3.0, 11.0)).g; }`,
  plain: `float sfH(vec2 u, float px) { return 0.003 * texture2D(sfTex, u).r; }`,
  // (festival.js: taut canvas with a few soft creases, well-kept gloss paint, clipped leaves)
  cloth: `float sfH(vec2 u, float px) { return 0.034 * texture2D(sfTex, u * vec2(0.31, 0.11)).g + 0.006 * texture2D(sfTex, u * 1.1).r; }`,
  gloss: `float sfH(vec2 u, float px) { return 0.0016 * texture2D(sfTex, u * vec2(0.5, 2.0)).r; }`,
  leaf: `float sfH(vec2 u, float px) { return 0.0; }`,
  pane: `float sfH(vec2 u, float px) { return 0.0; }`,
};
// and its colour, shine and dirt. c: the colour so far
const LOOK = {
  // painted boards: brush marks, a little chalkiness, dirt lying in the joints, rain marks running down from the ledges
  paint: `float w = texture2D(sfTex, u * 0.33).r, run = texture2D(sfTex, vec2(u.x * 1.7, u.y * 0.11)).r, sp = texture2D(sfTex, u * 2.7).r;
    c *= mix(vec3(1.0), vec3(1.10, 1.09, 1.07), BRD) * (0.92 + 0.13 * w + 0.05 * (sp - 0.5)); c *= 1.0 - 0.50 * BRD * sfLine(u.y, 0.19, 0.016, px) * vert;
    c = mix(c, c * vec3(0.70, 0.66, 0.57), 0.26 * smoothstep(0.60, 0.90, run) * vert);
    c = mix(c, vec3(dot(c, UPLUM)) * vec3(0.60, 0.55, 0.46), 0.5 * smoothstep(0.80, 0.93, texture2D(sfTex, u * 0.8 + 0.3).r * 0.7 + 0.3 * sp));
    sfRough = 0.42 + 0.25 * sp; sfSpec = 0.045;`,
  render: `float w = texture2D(sfTex, u * 0.17).r, m = texture2D(sfTex, u * 1.3).r, run = texture2D(sfTex, vec2(u.x * 1.1, u.y * 0.09)).r;
    float jn = max(sfLine(u.y, 0.62, 0.018, px), sfLine(u.x + floor(u.y / 0.62 + 0.5) * 0.62, 1.24, 0.018, px));
    float bl = texture2D(sfTex, vec2(floor((u.x + floor(u.y / 0.62 + 0.5) * 0.62) / 1.24 + 0.5) * 0.37, floor(u.y / 0.62 + 0.5) * 0.61)).b;
    c *= mix(vec3(0.93, 0.80, 0.62), vec3(1.10, 0.98, 0.80), w) * (0.92 + 0.16 * m) * (0.965 + 0.07 * bl); c *= 1.0 - 0.26 * jn * vert;
    c = mix(c, c * vec3(0.66, 0.63, 0.56), 0.42 * smoothstep(0.55, 0.85, run) * vert); sfRough = 0.9; sfSpec = 0.02;`,
  roof: `float w = texture2D(sfTex, u * vec2(0.4, 0.08)).r, m = texture2D(sfTex, u * 1.9).r;
    c *= 0.80 + 0.34 * w + 0.10 * (m - 0.5); c *= 1.0 - 0.30 * sfLine(u.x + 0.03, 0.62, 0.05, px); c = mix(c, c * vec3(0.78, 0.84, 0.66), 0.4 * smoothstep(0.6, 0.9, texture2D(sfTex, u * 0.7).r)); sfRough = 0.46; sfSpec = 0.05;`,
  metal: `c *= 0.85 + 0.3 * texture2D(sfTex, u * 1.6).r; sfRough = 0.36; sfSpec = 0.07;`,
  glass: `float pane = texture2D(sfTex, floor(u / vec2(1.1, 1.5)) * vec2(0.173, 0.311)).b; c *= 0.55 + 0.5 * pane; sfRough = 0.10; sfSpec = 0.10; sfNrm = normalize(sfNrm + (pane - 0.5) * 0.05);`,
  canvas: `float w = texture2D(sfTex, u * 0.4).r, st = texture2D(sfTex, u * 0.13 + 0.4).r;
    c *= 0.90 + 0.18 * w; c *= 1.0 - 0.20 * sfLine(u.x, 1.4, 0.03, px); c = mix(c, c * vec3(0.80, 0.77, 0.68), 0.5 * smoothstep(0.58, 0.9, st)); sfRough = 0.74; sfSpec = 0.03; sfThru = 0.55;`,
  stone: `c *= 0.80 + 0.32 * texture2D(sfTex, u * 0.5).r + 0.10 * (texture2D(sfTex, u * 6.0).b - 0.5) * (1.0 - smoothstep(0.01, 0.04, px)); sfRough = 0.88; sfSpec = 0.02;`,
  // the running rail: glossy white plastic, scuffed along its length, splashed with turf and earth low down, a joint every bay
  rail: `float sc = texture2D(sfTex, vec2(u.x * 0.55, u.y * 4.5)).g, w = texture2D(sfTex, u * 0.7).r, low = 1.0 - smoothstep(0.15, 0.95, vUpP.y), mud = texture2D(sfTex, u * 2.6).r * 0.6 + texture2D(sfTex, u * 7.0).a * 0.4;
    c *= 0.95 + 0.07 * w; c = mix(c, c * vec3(0.72, 0.70, 0.64), 0.30 * smoothstep(0.62, 0.95, sc)); c = mix(c, vec3(0.16, 0.15, 0.065), smoothstep(0.66 - 0.16 * low, 0.90 - 0.14 * low, mud) * (0.05 + 0.50 * low));
    c *= 1.0 - 0.5 * sfLine(vUpP.x, 2.4, 0.012, px); sfRough = 0.30 + 0.3 * w; sfSpec = 0.05;`,
  plain: `c *= 0.88 + 0.24 * texture2D(sfTex, u * 0.7).r; sfRough = 0.8; sfSpec = 0.02;`,
  cloth: `float w = texture2D(sfTex, u * 0.23).r, st = texture2D(sfTex, u * 0.09 + 0.4).r; c *= 0.94 + 0.11 * w; c = mix(c, c * vec3(0.86, 0.84, 0.78), 0.40 * smoothstep(0.58, 0.88, st)); c *= mix(vec3(0.74, 0.71, 0.60), vec3(1.0), smoothstep(-0.05, 0.42, vUpP.y - 0.25 * texture2D(sfTex, u * 0.9).r)); sfRough = 0.60; sfSpec = 0.035; sfThru = 0.42;`,
  gloss: `float w = texture2D(sfTex, u * 0.4).r, sp = texture2D(sfTex, u * 2.3).r; c *= 0.93 + 0.10 * w; c = mix(c, c * vec3(0.80, 0.77, 0.69), 0.30 * smoothstep(0.62, 0.92, sp * 0.5 + w * 0.5)); sfRough = 0.34 + 0.2 * sp; sfSpec = 0.05;`,
  pane: `float pn = texture2D(sfTex, floor(u / vec2(1.0, 1.15) + 0.35) * vec2(0.173, 0.311)).b * 0.45 + 0.28; vec3 gr = reflect(normalize(vUpP - cameraPosition), normalize(sfNrm + (pn - 0.5) * 0.06)); c *= 0.35 + 0.35 * pn; sfMir = sfSkyAt(vec3(gr.x, abs(gr.y) + 0.12, gr.z)) * (0.10 + 0.65 * pow(1.0 - abs(gr.y), 1.0) * pow(1.0 - abs(dot(normalize(vUpP - cameraPosition), sfNrm)), 3.0) + 0.10 * pn); sfRough = 0.08; sfSpec = 0.05;`,
  leaf: `c *= 0.80 + 0.40 * texture2D(sfTex, vUpP.xz * 0.9 + vUpP.y * 0.7).r; sfRough = 0.45; sfSpec = 0.035; sfThru = 0.50;`,
};
// 3: what shines and what doesn't
const SHINE = {
  rail: `sfRough = mix(0.16 + 0.35 * texture2D(sfTex, u * 1.7).r, 0.85, sfChip); sfSpec = mix(0.10, 0.015, sfChip);`,
  board: `sfRough = 0.20 + 0.45 * texture2D(sfTex, u * 0.8).r; sfSpec = 0.075;`,
  roof: `sfRough = 0.26 + 0.4 * texture2D(sfTex, u * 0.7).r; sfSpec = 0.09;`,
  paint: `sfRough = 0.30 + 0.45 * texture2D(sfTex, u * 0.6).r; sfSpec = 0.06;`,
  metal: `sfRough = 0.22; sfSpec = 0.16;`,
  glass: D(7) ? `{ vec3 gv = normalize(vUpP - cameraPosition), gr = reflect(gv, normalize(sfNrm + vec3(0.0, (texture2D(sfTex, u * 0.09).r - 0.5) * 0.10, 0.0))); vec2 cq = gr.xz / (abs(gr.y) + 0.22) * 0.10; float cl = smoothstep(0.50, 0.66, texture2D(sfTex, cq).r * 0.7 + texture2D(sfTex, cq * 3.0).r * 0.3);
    vec3 sk = mix(vec3(0.72, 0.80, 0.86), vec3(0.20, 0.40, 0.66), smoothstep(0.02, 0.6, gr.y)); sk = mix(sk, vec3(1.0, 0.95, 0.88), cl * smoothstep(0.0, 0.2, gr.y)); vec3 ld = mix(vec3(0.16, 0.24, 0.09), vec3(0.10, 0.15, 0.07), texture2D(sfTex, gr.xz * 1.7).r); sfMir = mix(ld, sk, smoothstep(-0.03, 0.05, gr.y)) * (0.40 + 0.60 * pow(1.0 - abs(dot(gv, sfNrm)), 2.0)); c *= 0.35; sfRough = 0.08; sfSpec = 0.04; }` : `sfSpec = 0.14;`,
};
// the crowd: cloth cut to a body, in each figure's own space (vUpO), with its own weave: plain, herringbone, check, stripe
export const TOUCH = DP.DEEP >= 12 && q.get("touch") !== "0";
export const MASS = TOUCH && q.get("mass") !== "0" ? await import("./crowd-mass.js") : null;      // the crowd as one body of people
const CROWD = `
  { vec3 c = diffuseColor.rgb; float px = length(fwidth(vUpO)); vec2 u = vec2(abs(vUpO.z) > abs(vUpO.x) ? vUpO.x : vUpO.z, vUpO.y);
    float sp = floor(vSfPart + 0.4), coat = step(sp, 0.5) + step(8.5, sp) * step(sp, 9.5) + step(6.5, sp) * step(sp, 7.5), frock = step(10.5, sp), hat = step(1.5, sp) * step(sp, 2.5), skin = step(0.5, sp) * step(sp, 1.5);
    float cloth = coat + frock, fold = sfFold(vUpO); c *= mix(1.0, mix(0.95 + 0.10 * fold, 0.90 + 0.20 * fold, frock), cloth);
    if (frock > 0.5) c *= 1.0 + 0.13 * sin(atan(vUpO.x, vUpO.z) * 9.0 + vUpSeed * 40.0) * smoothstep(1.0, 0.45, vUpO.y);      // skirts hang in soft folds
    /*JACKET*/
    float fine = 1.0 - smoothstep(0.003, 0.010, px), mid = 1.0 - smoothstep(0.010, 0.030, px), pick = fract(vUpSeed * 7.31);
    // coats: plain, herringbone, check, pinstripe
    float her = abs(fract(u.y * 30.0 + abs(fract(u.x * 14.0) - 0.5) * 2.0) - 0.5) * 2.0, chk = max(sfLine(u.x, 0.07, 0.008, px), sfLine(u.y, 0.07, 0.008, px)), pin = sfLine(u.x, 0.03, 0.0025, px);
    float pat = pick < 0.25 ? mix(0.92, 1.06, her) : pick < 0.38 ? 1.0 - 0.18 * chk : pick < 0.5 ? 1.0 + 0.30 * pin : 1.0;
    c *= mix(1.0, pat, coat * fine);
    // dresses: plain, spots, flowers, broad stripes
    if (frock > 0.5) { vec2 g = u * (pick < 0.16 ? 26.0 : 17.0); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 gi = floor(g), gf = fract(g) - 0.5; float r1 = fract(sin(dot(gi, vec2(12.99, 78.23)) + vUpSeed * 9.0) * 43758.5), aa = px * 22.0 + 0.04;
      float spot = 1.0 - smoothstep(0.20 - aa, 0.20 + aa, length(gf)); float an = atan(gf.y, gf.x), fl = 1.0 - smoothstep(-aa, aa, length(gf + (r1 - 0.5) * 0.3) - 0.13 - 0.13 * fract(r1 * 7.7) - 0.03 * cos(5.0 * an + r1 * 6.0));
      float st = smoothstep(-aa, aa, abs(fract(atan(vUpO.x, vUpO.z) * 3.5) - 0.5) - 0.25);
      vec3 white = vec3(0.86, 0.84, 0.79), deep = c * c * 0.9 + vec3(0.02, 0.01, 0.02), petal = mix(white, mix(vec3(0.72, 0.24, 0.27), vec3(0.24, 0.40, 0.26), step(0.8, r1)), step(0.5, r1));
      c = pick < 0.16 ? mix(c, dot(c, vec3(0.333)) > 0.55 ? deep : white, spot * mid) : pick < 0.42 ? mix(c, petal, 0.85 * fl * mid * step(0.2, r1)) : pick < 0.52 ? mix(c, white, 0.55 * st * mid) : c; }
    c *= 1.0 + (texture2D(sfTex, u * 7.0).b - 0.5) * 0.10 * (cloth + hat) * fine;
    c = mix(c, c * vec3(1.06, 0.92, 0.87), skin * 0.45 * smoothstep(0.35, 0.7, textureLod(sfTex, vUpO.xy * 3.0 + vUpSeed, 2.0).r));
    /*FACE*/
    diffuseColor.rgb = c; sfRough = cloth > 0.5 ? (frock > 0.5 && pick > 0.72 ? 0.46 : 0.90) : hat > 0.5 ? 0.48 : 0.60; sfSpec = hat > 0.5 ? 0.045 : cloth > 0.5 ? (frock > 0.5 && pick > 0.72 ? 0.045 : 0.012) : 0.022; }`;
// shade on the people themselves: whoever stands between them and the sun, and their own hat brim over the face
const OTHERS = `
  float sfNeighbour(vec3 o) { vec2 a = normalize(upSun.xz), v = o.xz - vUpP.xz; float al = dot(v, a); if (al < 0.10 || al > 6.0) return 1.0; float la = abs(v.x * a.y - v.y * a.x), y = vUpP.y + al * upSun.y / length(upSun.xz) - (o.y - 1.80), s = 0.025 + 0.055 * al;      // y: how high up them this ray passes
    float hw = y < 1.30 ? 0.22 : mix(0.22, 0.13, smoothstep(1.30, 1.50, y)); return 1.0 - (1.0 - smoothstep(hw - s, hw + s, la)) * (1.0 - smoothstep(1.80 - s, 1.80 + s, y)); }
  float sfBrim() { if (sfHat.y < 0.05 || vUpO.y > sfHat.x - 0.004 || vUpO.y < sfHat.x - 0.62) return 1.0; float t = (sfHat.x - vUpO.y) / max(vSunO.y, 0.08); vec2 h = vUpO.xz + vSunO.xz * t - sfHat.zw; float s = 0.010 + 0.05 * t; return smoothstep(sfHat.y - s, sfHat.y + s, length(h)); }`;
// skin that full sun doesn't bleach, and on the lighter figures, which have no face of their own, eyes under a brow, a nose and a mouth
const FACE = `if (skin > 0.5) { float lk = dot(c, vec3(0.3, 0.59, 0.11)); c *= mix(vec3(1.18, 1.14, 1.12), vec3(0.70, 0.60, 0.53), smoothstep(0.10, 0.52, lk)); } { float lm = dot(c, vec3(0.3, 0.59, 0.11)); c *= mix(1.0, ${MASS ? "0.79" : "0.74"}, (cloth + hat) * smoothstep(0.42, 0.85, lm)); }
    if (skin > 0.5 && sfFaceAt.x > 0.0) { vec3 p = vUpO; float fr = 1.0 - smoothstep(sfFaceAt.z + 0.035, sfFaceAt.z + 0.075, p.z), g = px * 0.45, y = p.y - sfFaceAt.x;
      float eye = (1.0 - smoothstep(0.6, 1.5, length(vec2(abs(p.x) - sfFaceAt.y, y) / (vec2(0.0150, 0.0085) + g)))) * 0.0150 / (0.0150 + g * 0.6), brow = (1.0 - smoothstep(0.5, 1.5, length(vec2(abs(p.x) - sfFaceAt.y, y - 0.017) / (vec2(0.022, 0.006) + g)))) * 0.012 / (0.012 + g);
      float mouth = (1.0 - smoothstep(0.5, 1.4, length(vec2(p.x, y + 0.062) / (vec2(0.021, 0.0065) + g)))) * 0.012 / (0.012 + g), nose = (1.0 - smoothstep(0.4, 1.4, length(vec2(p.x, y + 0.036) / (vec2(0.012, 0.007) + g)))) * 0.012 / (0.012 + g);
      c *= 1.0 - fr * sfPaint * (0.80 * eye + 0.42 * brow + 0.30 * nose); c = mix(c, c * vec3(0.72, 0.40, 0.38), fr * sfPaint * 0.8 * mouth); c *= mix(1.0, 0.80, 1.0 - smoothstep(-0.02, 0.02, p.y - (sfFaceAt.x - 0.105)) ); }`;
const FOLD = `float sfFold(vec3 p) { vec2 k = vec2(p.x * 1.5 + p.z * 1.1 + vUpSeed * 3.0, p.y * 0.42 + p.z * 0.3); return textureLod(sfTex, k, 3.4).g * 0.6 + textureLod(sfTex, k * vec2(2.1, 1.9) + 0.4, 3.0).r * 0.4; }`;
const PERTURB = `{ vec3 T, B; sfFrame(sfNrm, T, B); float e = max(0.004, px * 0.9); float h0 = sfH(u, px), hx = sfH(u + vec2(e, 0.0), px), hy = sfH(u + vec2(0.0, e), px); sfNrm = normalize(sfNrm - (T * (hx - h0) + B * (hy - h0)) / e * SFBUMP); }`;

const SPEC = `
  if (sfSpec > 0.0) { vec3 sV = normalize(cameraPosition - vUpP); float fr = pow(1.0 - max(dot(sfNrm, sV), 0.0), 5.0), F = sfSpec + (1.0 - sfRough) * 0.55 * fr;
    outgoingLight += upSunCol * min(sfGgx(sfNrm, sV, upSun, max(sfRough, 0.12)), 14.0) * F * sfV * 1.6;
    outgoingLight += sfSkyAt(reflect(-sV, sfNrm)) * F * mix(1.0, 0.25, sfRough) * sfAmbK; }
  if (sfThru > 0.0) { vec3 sV = normalize(vUpP - cameraPosition); float through = max(dot(-sfNrm, upSun), 0.0) * 0.7 + 0.3 * pow(max(dot(sV, upSun), 0.0), 4.0);
    outgoingLight += diffuseColor.rgb * diffuseColor.rgb * upSunCol * through * sfThru * ${D(6) ? "2.6" : "1.35"}; }
  outgoingLight += sfMir;`;

// called by uplift.js for everything it lights: f is the fragment shader so far
export function lit(sh, f, mat, kind, baked) {
  const boards = /^gs_/.test(mat.name || "");              // (only the stand has faces big enough for boards: a flagpole drawn in planks looks like a stack of tins)
  const k = kindOf(mat, kind); if (!k || !has(k)) return f;
  Object.assign(sh.uniforms, U, PH.SKY_U, PH.uniforms(k, boards));
  if (k === "crowd") {
    const HD = mat.userData.head, LIT = TOUCH && HD;
    if (LIT) { Object.assign(sh.uniforms, { sfHat: { value: HD.hat }, sfFaceAt: { value: HD.face }, sfPaint: { value: mat.userData.painted ? 1 : 0 } }); f = f.replace("#include <common>", "#include <common>\nvarying vec3 vOc0, vOc1, vSunO;" + (MASS ? " varying vec3 vSfM;" : "") + " uniform vec4 sfHat, sfFaceAt; uniform float sfPaint;").replace("/*SFV*/", " float sfN = min(min(sfNeighbour(vOc0), sfNeighbour(vOc1)), sfBrim());/*SFV*/ sfV *= mix(1.0, sfN, 0.35); upV *= sfN;"); }
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vUpO; varying float vUpSeed; varying float vSfPart;" + (LIT ? " attribute vec3 aC5, aC6; " + (MASS ? "attribute vec3 aC7; varying vec3 vSfM; " : "") + "uniform vec3 upSun; varying vec3 vOc0, vOc1, vSunO;" : ""))
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUpO = position; vSfPart = aPart; vUpSeed = fract(sin(dot(vec2(instanceMatrix[3][0], instanceMatrix[3][2]), vec2(12.9898, 78.233))) * 43758.5453);" + (LIT ? `
      { vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); vOc0 = ip + aC5; vOc1 = ip + aC6; ${MASS ? "vSfM = aC7;" : ""} vSunO = normalize(transpose(mat3(instanceMatrix)) * upSun); vSunO.xz = vSunO.xz * mat2(tC, -tS, tS, tC); }` : ""));
    f = f.replace("#include <common>", "#include <common>\nvarying vec3 vUpO; varying float vUpSeed; varying float vSfPart;");
    f = f.replace("diffuseColor.rgb *= vPartCol;", "diffuseColor.rgb *= vPartCol;\n" + (PH.ON ? CROWD.replace("/*JACKET*/", LIT && MASS ? MASS.JACKET : "").replace("/*FACE*/", LIT ? FACE + (MASS ? "\n" + MASS.HEMMED : "") : "").replace("diffuseColor.rgb = c; sfRough", "diffuseColor.rgb = c; " + PH.crowdBody + " sfRough") : CROWD));
    f = f.replace("void main() {", FOLD + (LIT ? OTHERS : "") + "\nvoid main() {");
    f = f.replace(/([^,\w])upRim( ?\*)/g, "$1(upRim * RIMK)$2").replace(/(\* ?)upRim\b/g, "$1(upRim * RIMK)").replaceAll("RIMK", D(8) ? "0.62" : "0.32");     // (a full thread of sun round every racegoer looked like a drawn outline)
    f = f.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { if (vSfPart < 0.5 || vSfPart > 6.5) { float e = 0.012, f0 = sfFold(vUpO); vec3 gr = vec3(sfFold(vUpO + vec3(e, 0.0, 0.0)) - f0, sfFold(vUpO + vec3(0.0, e, 0.0)) - f0, sfFold(vUpO + vec3(0.0, 0.0, e)) - f0) / e; float fpx = length(fwidth(vUpO)); normal = sfBump(normal, -vViewPosition, vUpO, gr * (vSfPart > 10.5 ? 0.016 : 0.010) * (1.0 - 0.7 * smoothstep(0.003, 0.014, fpx))); }
        // the last sliver of a figure turns away from the eye and faces the low sun behind it: single dots there flared white, like a drawn outline
        vec3 ev = normalize(vViewPosition); normal = normalize(normal + ev * 1.6 * max(0.0, 0.42 - dot(normal, ev)));
        sfNrm = normalize(transpose(mat3(viewMatrix)) * normal); }`);
  } else {
    const body = `
  { vec3 c = diffuseColor.rgb; sfNrm = normalize(vUpN); if (!gl_FrontFacing) sfNrm = -sfNrm; float px = length(fwidth(vUpP)); float vert = 1.0 - smoothstep(0.55, 0.8, abs(sfNrm.y)); vec2 u = sfUv(vUpP, sfNrm);
    ${PH.LITE && PH.surf(k, boards) ? "" : PERTURB.replace("SFBUMP", ((D(2) ? ({ canvas: 0.32, render: 1.7, paint: 1.6, cloth: 0.17, gloss: 0.7, leaf: 0.0, pane: 0.0 })[k] || 2.6 : 1.0) * num("bump", 1)).toFixed(2))}
    ${LOOK[k].replaceAll("BRD", boards && !PH.ON ? "1.0" : "0.0")}
    ${mat.name === "edge_face" && DP.WEAR.board ? "{ float sp0 = texture2D(sfTex, u * 9.0).r;" + DP.WEAR.board + "}" : DP.WEAR[k] ? "{ float sp0 = texture2D(sfTex, u * 9.0).r;" + DP.WEAR[k] + "}" : ""}
    ${mat.name === "edge_face" ? "" : PH.body(k, boards)}
    ${D(3) ? SHINE[mat.name === "edge_face" ? "board" : k] || "" : ""}
    ${PH.wetBody(k)}
    diffuseColor.rgb = c; }`;
    f = f.replace("void main() {", HEIGHT[k].replaceAll("BRD", boards && !PH.ON ? "1.0" : "0.0") + "\nvoid main() {");
    if (baked) f = f.replace("#include <specularmap_fragment>", body + "\n#include <specularmap_fragment>");
    else f = f.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + body + "\nnormal = normalize(mat3(viewMatrix) * sfNrm);");
  }
  // The light the sunny ground throws back: people with the sun behind them stand facing bright sand and turf, so their fronts
  // are lit warmly from below and before, not left in blue shade.
  if (k === "crowd") f = f.replace("#include <opaque_fragment>", `{ float sh = 1.0 - smoothstep(0.0, 0.30, dot(sfNrm, upSun)) * sfV, up = smoothstep(0.1, 1.2, vUpO.y);
      // (more of it from the open side, over the course, so faces and coats keep a light side and a dark side)
      float form = 1.0 + 0.42 * dot(sfNrm, normalize(vec3(upSun.x, 0.35, -upSun.z))); outgoingLight *= mix(1.0, form, sh);
      outgoingLight *= mix(vec3(1.0), vec3(1.20, 1.05, 0.86), sh); outgoingLight += diffuseColor.rgb * vec3(0.30, 0.245, 0.155) * sh * mix(0.25, 1.0, sfV) * (0.75 - 0.35 * sfNrm.y) * form * mix(0.45, 1.0, up) * ${(num("bounce", 1.25) * MOOD.bounce).toFixed(2)}; }
      #include <opaque_fragment>`);
  if (k === "crowd" && D(6)) f = f.replace("#include <opaque_fragment>", `{ vec3 sV = normalize(vUpP - cameraPosition); float part = floor(vSfPart + 0.4), thin = part > 10.5 ? 1.0 : part > 1.5 && part < 2.5 ? 0.9 : part > 0.5 && part < 1.5 ? 0.45 : 0.0;
      float bk = pow(max(dot(sV, normalize(upSun * vec3(1.0, 0.4, 1.0))), 0.0), 2.0) * smoothstep(0.10, -0.55, dot(sfNrm, upSun)) * sfV; outgoingLight += (part < 1.5 ? vec3(0.20, 0.075, 0.04) : pow(diffuseColor.rgb, vec3(1.5))) * upSunCol * bk * thin * 0.55; }
      #include <opaque_fragment>`);
  if (mat.name === "edge_face") f = f.replace("#include <opaque_fragment>", `{ float sh = 1.0 - smoothstep(0.0, 0.30, dot(sfNrm, upSun)) * sfV;      // (the hoardings catch the same light off the course)
      outgoingLight *= mix(vec3(1.0), vec3(1.16, 1.05, 0.90), sh); outgoingLight += diffuseColor.rgb * vec3(0.40, 0.35, 0.25) * sh * ${MOOD.bounce.toFixed(2)}; }
      #include <opaque_fragment>`);
  if (k === "crowd" && q.get("sfdebug") === "crowd") f = f.replace("#include <opaque_fragment>", "outgoingLight = vec3(sfV, max(dot(sfNrm, upSun), 0.0), 0.3);\n#include <opaque_fragment>");
  f = f.replace("#include <opaque_fragment>", SPEC.replace("sfAmbK", baked ? "0.8 * min(dot(reflectedLight.indirectDiffuse, UPLUM) * 2.2 + 0.15, 1.0)" : "0.75") + "\n#include <opaque_fragment>");
  return f.replace("#include <common>", "#include <common>\n" + (PH.ON ? PH.skyFn(DAY.sun) + (PH.surf(k, boards) || k === "crowd" ? PH.HEAD : "") + HEAD.replace(/vec3 sfSkyAt\(vec3 r\) \{.*\}\n/, "vec3 sfSkyAt(vec3 r) { return mix(vec3(0.10, 0.13, 0.06), sfSkyP(r, 3.0), smoothstep(-0.06, 0.04, r.y)); }\n") : HEAD));
}
export const nameKey = (mat) => (/^gs_/.test(mat.name || "") ? "b" : "");
export const key = "-sf" + (DP.DEEP ? "d" + DP.DEEP : "") + OFF.join("") + (q.get("bump") || "");

// ---------- Horses and jockeys ----------
// The coat: short hair lying back along the body, veins and muscle caught by the light, sweat darkening the neck and the
// flanks, and turf thrown up on legs and belly. The silks: satin, creased by the wind and the crouch, with stitching.
const BUMP = `vec3 sfBump(vec3 nrm, vec3 vp, vec3 P, vec3 grad) { vec3 dx = dFdx(vp), dy = dFdy(vp), r1 = cross(dy, nrm), r2 = cross(nrm, dx); float det = dot(dx, r1);
  vec3 g = sign(det) * (dot(grad, dFdx(P)) * r1 + dot(grad, dFdy(P)) * r2); float L = length(g), m = abs(det) * 1.1; if (L > m) g *= m / L; return normalize(abs(det) * nrm - g); }`;
const HU = `vec3 an = abs(normalize(vLifeN)); vec2 hu = an.z > 0.55 ? P.xy : an.y > 0.6 ? P.xz : P.zy;`;
export const COAT = {
  head: `uniform sampler2D sfTex; ${BUMP}
    float sfMus(vec3 p) { return textureLod(sfTex, vec2(p.x * 1.9 + p.z * 0.9, p.y * 2.3 - p.z * 0.7), 5.2).r; }`,
  colour: `{ vec3 P = vLifeP; float hide = clamp(vColor.r + vColor.g, 0.0, 1.0) * (1.0 - vColor.b); ${HU} float px = length(fwidth(P)), fine = 1.0 - smoothstep(0.0016, 0.006, px);
      float hair = texture2D(sfTex, hu * vec2(7.0, 52.0)).g, blot = textureLod(sfTex, hu * 2.1 + 0.2, 2.5).r;
      diffuseColor.rgb *= mix(1.0, (1.0 + 0.16 * (hair - 0.5) * fine) * (0.86 + 0.12 * blot), hide);
      // brown coats: deep and red-brown, not orange. The low sun is warm already, so the coat gives some of that back; greys are left alone
      float brown = hide * smoothstep(0.02, 0.10, diffuseColor.r - diffuseColor.b) * (1.0 - smoothstep(0.42, 0.62, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.52, 0.62), brown); diffuseColor.rgb *= 1.0 - 0.22 * brown * (1.0 - smoothstep(0.24, 0.40, P.y));
      float sweat = smoothstep(0.52, 0.74, blot) * hide * smoothstep(0.22, 0.32, P.y); diffuseColor.rgb *= 1.0 - 0.18 * sweat;
      float low = 1.0 - smoothstep(0.02, 0.27, P.y), spl = texture2D(sfTex, hu * 13.0).r * 0.6 + texture2D(sfTex, hu * 30.0).a * 0.4;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.075, 0.034), smoothstep(0.78 - 0.24 * low, 0.86 - 0.18 * low, spl) * (0.10 + 0.55 * low)); }`,
  normal: `{ vec3 P = vLifeP; float hide = clamp(vColor.r + vColor.g, 0.0, 1.0) * (1.0 - vColor.b); float e = 0.006, f0 = sfMus(P); vec3 gr = vec3(sfMus(P + vec3(e, 0.0, 0.0)) - f0, sfMus(P + vec3(0.0, e, 0.0)) - f0, sfMus(P + vec3(0.0, 0.0, e)) - f0) / e;
      normal = sfBump(normal, -vViewPosition, P, gr * mix(0.012 * step(0.30, dot(diffuseColor.rgb, vec3(0.333))), 0.007, hide)); }`,
  shine: true,
};
export const SILK = {
  head: `uniform sampler2D sfTex; ${BUMP}
    float sfCr(vec3 p) { vec2 k = vec2(p.x * 1.7 + p.y * 1.1, p.z * 2.0 - p.y * 0.6); return textureLod(sfTex, k * vec2(1.0, 2.0), 4.0).g * 0.65 + textureLod(sfTex, k.yx * vec2(3.4, 2.4) + 0.3, 3.8).r * 0.35; }`,
  colour: `{ vec3 P = vLifeP; float cap = 1.0 - smoothstep(0.16, 0.18, distance(vMapUv, vec2(0.82, 0.745))), cr = mix(sfCr(P), 0.5, cap);
      diffuseColor.rgb *= 0.84 + 0.32 * cr; vec2 mu = vec2(P.x + P.y * 0.5, P.z + P.y); float mud = texture2D(sfTex, mu * 17.0).r * 0.55 + texture2D(sfTex, mu * 36.0).a * 0.45;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.088, 0.04), 0.65 * smoothstep(0.83, 0.90, mud)); }`,
  normal: `{ vec3 P = vLifeP; float cap = 1.0 - smoothstep(0.16, 0.18, distance(vMapUv, vec2(0.82, 0.745))), e = 0.005, f0 = sfCr(P); vec3 gr = vec3(sfCr(P + vec3(e, 0.0, 0.0)) - f0, sfCr(P + vec3(0.0, e, 0.0)) - f0, sfCr(P + vec3(0.0, 0.0, e)) - f0) / e;
      normal = sfBump(normal, -vViewPosition, P, gr * 0.075 * (1.0 - cap)); }`,
};
export function horse(shader, kind) {
  if (!has("coat")) return;
  const S = kind === "silks" ? SILK : COAT; shader.uniforms.sfTex = U.sfTex;
  let f = shader.fragmentShader.replace("#include <common>", "#include <common>\n" + S.head);
  f = kind === "silks" ? f.replace("#include <alphamap_fragment>", S.colour + "\n#include <alphamap_fragment>") : f.replace("#include <alphamap_fragment>", S.colour + "\n#include <alphamap_fragment>");
  f = f.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + S.normal);
  f = f.replace("mix(0.58, 0.44, vColor.r)", "mix(0.56, 0.40, vColor.r)");      // a groomed coat, a little sleeker
  shader.fragmentShader = f;
}

// ---------- Standing grass ----------
// Racing turf is left about four inches long. Near the camera it is now real blades, tens of thousands of tufts laid out round
// the camera as it moves, each blade the colour of the ground it grows from (so the mown lanes, wear and shadows carry
// through it), dark at the foot, pale at the tip, bright with the sun behind it, stirred by the wind. Further off it hands
// over to the painted grass.
let GRASS = null;
// (owner, 27 Dec, 23:57: "you can see in the distance the changing", and "white flecks". The blades stopped dead at their furthest ring, so new ones
// kept popping up ahead; and far off each sunlit tip was one bright dot. Now they sink into the painted turf over the second half of their reach,
// lose their bright tips as they go, and are never drawn narrower than a dot of the screen)
const REACH = PH.LEAST || q.get("fewblades") === "1" ? 5.6 : PH.LITE ? 26 : 56;
export function grass({ scene, make, ground, sun, catcher, groundY }) {
  if (!has("grass")) return;
  // where the ground's own picture lies: a straight line from place to picture
  const P = ground.geometry.attributes.position, UV = ground.geometry.attributes.uv; const v = new THREE.Vector3(); let lo = [1e9, 1e9, 0, 0], hi = [-1e9, -1e9, 0, 0], pts = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(ground.matrixWorld); pts.push([v.x, v.z, UV.getX(i), UV.getY(i)]); }
  const by = (k, f) => pts.reduce((a, b) => (f(b[k], a[k]) ? b : a)), x0 = by(0, (a, b) => a < b), x1 = by(0, (a, b) => a > b), z0 = by(1, (a, b) => a < b), z1 = by(1, (a, b) => a > b);
  const sx = (x1[2] - x0[2]) / (x1[0] - x0[0]), sz = (z1[3] - z0[3]) / (z1[1] - z0[1]), ox = x0[2] - sx * x0[0], oz = z0[3] - sz * z0[1];
  // a tuft: blades of two bends each, leaning out from its middle
  const tuft = (n, spread, seed) => { let s = seed; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); const p = [], a = [], ix = [];
    for (let b = 0; b < n; b++) { const an = rnd() * 6.283, r = Math.sqrt(rnd()) * spread, bx = Math.cos(an) * r, bz = Math.sin(an) * r, f = rnd() * 6.283, ln = 0.25 + rnd() * 0.75, h = 0.55 + rnd() * 0.6, k = p.length / 3, tone = rnd();
      for (const [y, w] of [[0, 1], [0.5, 0.78], [1, 0]]) for (const sd of w ? [-1, 1] : [0]) { p.push(bx, y * h, bz); a.push(sd * w, f, ln, tone); }
      ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4); }
    return { p, a, ix }; };
  const group = new THREE.Group(); group.name = "sf_grass";
  const rings = PH.LEAST || q.get("fewblades") === "1" ? [[4.6, 0.12, 5, 0.08, 0.0050, 0, 5.6]] : PH.LITE ? [[4.6, 0.115, 5, 0.075, 0.0040, 0, 5.6], [13.5, 0.25, 6, 0.16, 0.0100, 4.8, 16.5], [21.5, 0.50, 6, 0.30, 0.020, 14, 26]]      // (lighter: a third of the blades, each a little broader)
    : [[5.5, 0.085, 6, 0.060, 0.0032, 0, 6.6], [17.3, 0.145, 8, 0.10, 0.0060, 5.6, 21], [46, 0.36, 8, 0.24, 0.016, 18, 56]];   // half-width, spacing, blades a tuft, its spread, blade half-width, from, to (m)
  rings.forEach(([R, gap, nb, spread, bw, from, to], ri) => {
    const T = tuft(nb, spread, 77 + ri), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute("aB", new THREE.Float32BufferAttribute(T.a, 4)); g.setIndex(T.ix);
    const n = Math.floor(2 * R / gap), off = new Float32Array(n * n * 2); let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { off[k++] = i * gap; off[k++] = j * gap; }
    g.setAttribute("aO", new THREE.InstancedBufferAttribute(off, 2)); g.instanceCount = n * n;
    const m = make(); m.side = THREE.DoubleSide; const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
    const period = n * gap;
    m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); Object.assign(sh.uniforms, U, { sfCat: { value: catcher ? new THREE.Vector4(catcher.color.r, catcher.color.g, catcher.color.b, catcher.opacity) : new THREE.Vector4(0, 0, 0, 0.5) } });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
          attribute vec4 aB; attribute vec2 aO; uniform vec4 upArea; uniform sampler2D upSite, sfTex, upFolk; uniform float upTime; ${LINKS.upWear ? "uniform sampler2D upWear; uniform vec4 upWearArea;" : ""} varying float vSfT, vSfTone, vSfFade; varying vec3 vSfN, vSfW; vec3 sfRoot; ${PH.LOWFN}`)
        .replace("#include <begin_vertex>", `
          vec2 fw = normalize(vec2(-viewMatrix[0][2], -viewMatrix[2][2]) + 1e-5), mid = cameraPosition.xz + fw * ${(to * 0.59).toFixed(3)};     // (the patch lies ahead of the camera, not all round it: half the grass for the same picture)
          vec2 cell = mod(aO - mid, ${period.toFixed(4)}) - ${(period / 2).toFixed(4)}; vec2 c0 = mid + cell; vec2 id = floor(c0 / ${gap.toFixed(4)} + 0.5);
          float r1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), r2 = fract(sin(dot(id, vec2(39.346, 11.135))) * 24634.6345), r3 = fract(r1 * 91.7 + r2 * 13.3);
          c0 += (vec2(r1, r2) - 0.5) * ${(gap * 0.95).toFixed(4)}; float ca = cos(r3 * 6.283), sa = sin(r3 * 6.283); mat2 R = mat2(ca, sa, -sa, ca);
          float dist = distance(c0, cameraPosition.xz); vec4 site = textureLod(upSite, (c0 - upArea.xy) / (upArea.zw - upArea.xy), 0.0);
          float ah = dot(normalize(c0 - cameraPosition.xz), fw);
          float vkeep = step(0.5, site.b + step(site.r * 64.0, 2.4 * r2 * r2 + 0.5)), vtall = 1.0; ${VERGE_BLADES}
          float keep = vkeep * step(${from.toFixed(2)} + ${(from ? 1.0 : 0).toFixed(1)} * r1, dist) * step(dist, ${to.toFixed(2)} - ${(ri === rings.length - 1 ? 0.01 : to * 0.16).toFixed(2)} * r2) * step(0.52, max(ah, step(dist, 1.2)));
          float big = textureLod(sfTex, c0 * 0.55, 0.0).r, H = 0.085 * mix(0.62, 1.30, big) * mix(0.8, 1.15, r1) * vtall * keep * ${ri === 2 ? "0.9" : "1.0"};
          ${D(1) ? `{ float edg = smoothstep(0.02, 0.30, site.b) * (1.0 - smoothstep(0.50, 0.97, site.b)), tf = textureLod(sfTex, c0 * 0.21, 1.0).r, wr = textureLod(sfTex, c0 * vec2(0.121, 0.55), 1.0).r; H *= (0.55 + 0.95 * tf) * mix(1.0, 0.45, smoothstep(0.50, 0.66, wr)) * (1.0 + 2.2 * edg * r2); }` : ""} ${PH.bladeWet}
          ${D(12) && LINKS.upWear ? `H *= 1.0 - 0.72 * smoothstep(0.10, 0.55, textureLod(upWear, (c0 - upWearArea.xy) / (upWearArea.zw - upWearArea.xy), 0.0).r) * smoothstep(0.34, 0.60, textureLod(sfTex, c0 * 0.37, 1.0).r);      // (trodden down in patches where the field has just run)` : ""}
          float far = smoothstep(${(REACH * (PH.LITE ? 0.10 : 0.16)).toFixed(2)}, ${(REACH * (PH.LITE ? 0.55 : 0.80)).toFixed(2)}, dist), sfDot = dist * 2.0 / (projectionMatrix[1][1] * 800.0), bwide = max(${bw.toFixed(5)}, 0.62 * sfDot); H *= 1.0 - smoothstep(${(REACH * 0.36).toFixed(2)}, ${(REACH * 0.98).toFixed(2)}, dist);
          vec2 at = R * position.xz; float y = position.y, f = aB.y + r3 * 6.283; vec2 side = vec2(cos(f), sin(f)), out2 = vec2(-side.y, side.x);
          float wind = sin(upTime * 1.7 + dot(c0, vec2(0.7, 0.4)) + r1 * 2.0) * 0.5 + sin(upTime * 3.9 + dot(c0, vec2(-1.3, 2.1))) * 0.22;
          vec2 lean = out2 * aB.z * 0.62 * y * y + vec2(0.16 + 0.12 * wind, 0.05) * y * y;
          vec3 toC = cameraPosition - vec3(c0.x, 0.0, c0.y); vec2 face = normalize(vec2(-toC.z, toC.x)); side = normalize(mix(side, face * sign(dot(face, side) + 1e-4), 0.55));
          vec3 transformed = vec3(c0.x + at.x + side.x * aB.x * bwide + lean.x * H, 0.012 + y * H * (1.0 - 0.22 * dot(lean, lean)), c0.y + at.y + side.y * aB.x * bwide + lean.y * H);
          sfRoot = vec3(c0.x + at.x, 0.0, c0.y + at.y); vSfT = y; vSfTone = fract(aB.w + r2); vSfN = normalize(vec3(out2.x, 0.55, out2.y)); vSfW = transformed; vSfFade = far;`)
        .replace("vec3 transformed = vec3( position );", "")
        .replace(/\{ vUpP = \(modelMatrix[^}]*\}/, "{ vUpP = sfRoot; vUpN = vec3(0.0, 1.0, 0.0); vUpH = 0.0; }")
        .replace(/\{ vDetW = [^}]*\}/, "{ vDetW = sfRoot.xz; }");
      sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(${ox.toFixed(7)} + ${sx.toFixed(9)} * sfRoot.x, ${oz.toFixed(7)} + ${sz.toFixed(9)} * sfRoot.z);\n#endif`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
          uniform sampler2D sfShMap; uniform mat4 sfShM; uniform float sfShOn, sfShTx; uniform vec4 sfCat; varying float vSfT, vSfTone, vSfFade; varying vec3 vSfN, vSfW;
          #include <packing>
          ${D(5) ? DP.SOFT : ""}
          float sfSun(vec3 p) { if (sfShOn < 0.5) return 1.0; vec4 c = sfShM * vec4(p, 1.0); vec3 s = c.xyz / c.w; if (s.x < 0.002 || s.x > 0.998 || s.y < 0.002 || s.y > 0.998 || s.z > 1.0) return 1.0;
            float l = 0.0; for (int j = 0; j < 4; j++) l += step(s.z - 0.0009, unpackRGBAToDepth(texture2D(sfShMap, s.xy + vec2(float(j & 1) - 0.5, float(j >> 1) - 0.5) * sfShTx * 2.2))); return l * 0.25; }`)
        .replace("#include <opaque_fragment>", `
          { float t = clamp(vSfT, 0.0, 1.0); vec3 V = normalize(cameraPosition - vSfW); float lit = ${D(5) ? `sfSoftSun(vSfW + upSun * 0.05, ${DP.JIT})` : "sfSun(vSfW + upSun * 0.05)"};
            float back = pow(max(dot(-V, normalize(upSun + vec3(0.0, -0.25, 0.0))), 0.0), 2.5);
            float calm = smoothstep(5.0, 22.0, distance(vSfW, cameraPosition)), front = smoothstep(0.02, 0.50, dot(V, upSun));
            // (28 Dec: with the sun behind the camera, blades further off were single pale dots, a scatter of white flecks: their tips now ease into the turf)
            vec3 shade = mix(mix(vec3(0.40, 0.46, 0.34), vec3(0.72, 0.76, 0.66), calm * 0.7), mix(vec3(1.34, 1.27, 0.98), vec3(1.06, 1.05, 0.95), calm) * (1.0 - ${PH.LITE ? "0.42" : "0.18"} * front), pow(t, 0.8)); ${PH.LITE ? "shade = mix(shade, vec3(0.80, 0.84, 0.76), 0.45 * front);" : ""} shade *= mix(0.86, 1.16, clamp(vSfTone, 0.0, 1.0)); shade = mix(shade, vec3(0.86, 0.90, 0.80), 0.75 * (1.0 - lit));
            vec3 g = outgoingLight * mix(shade, vec3(0.97), clamp(vSfFade, 0.0, 1.0)); float nearer = 1.0 - clamp(vSfFade, 0.0, 1.0);${PH.LITE ? " g *= mix(vec3(1.0), vec3(0.60, 0.68, 0.56), front);" : " g *= mix(vec3(1.0), mix(vec3(0.88, 0.92, 0.85), vec3(0.40, 0.52, 0.36), calm), front);"}${PH.LITE ? " g *= mix(1.0, 0.86, clamp(vSfFade, 0.0, 1.0));" : ""} g = mix(g, g * vec3(1.35, 1.10, 0.62), step(0.86, vSfTone) * 0.55 * t * nearer);
            g *= 1.0 + ${D(6) ? "1.5" : "0.75"} * back * t * lit * nearer * vec3(1.15, 1.10, 0.55);
            vec3 Hh = normalize(V + upSun); g += upSunCol * 0.05 * pow(max(dot(normalize(vSfN), Hh), 0.0), 18.0) * t * lit * nearer;
            outgoingLight = g * mix(vec3(${MOOD.shade.map((v) => v.toFixed(3)).join(", ")}), vec3(1.0), lit); ${q.get("sfdebug") === "lit" ? "outgoingLight = vec3(lit, t, 0.0);" : ""} }
          #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => pk.call(m) + "|sfgrass" + ri;
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh);
  });
  scene.add(group); GRASS = { group };
}
// where the course meets the trodden ground: the site map is coarse there and left a pale smear along the foot of the rail. The
// turf now runs right up to it and breaks up into bare patches (for the ground and for the blades standing on it alike)
export const EDGE = (turf, on) => `{ float em = texture2D(sfTex, w * 0.9).r * 0.6 + texture2D(sfTex, w * 3.1).r * 0.4, eo = ${on}, eb = smoothstep(0.004, 0.10, eo) * (1.0 - smoothstep(0.80, 1.0, eo));
    float eg = smoothstep(0.10, 0.34, eo + (em - 0.5) * 0.5); vec3 worn = ${turf} * vec3(1.02, 0.86, 0.62) * (0.62 + 0.5 * em);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(worn, ${turf} * (0.80 + 0.36 * em), eg), eb * 0.92); }`;
// the ground under the blades: earth and shade between them, where they stand
export const GROUND = `{ float gd = distance(cameraPosition.xz, w), gn = 1.0 - smoothstep(${(REACH * 0.16).toFixed(1)}, ${(REACH * 0.80).toFixed(1)}, gd); float gt = texture2D(sfTex, w * 1.9).r;
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.56, 0.61, 0.48), vec3(0.84, 0.88, 0.74), gt), onT * gn * SFG);
    // the trodden ground beside the course: grit, scuffs, bent straw, blades of grass coming through
    float sd = (1.0 - onT) * (1.0 - smoothstep(0.02, 0.10, diffuseColor.g - diffuseColor.r)); float a1 = texture2D(sfTex, w * 0.31).r, a2 = texture2D(sfTex, w * 1.7).r, a3 = texture2D(sfTex, w * 6.0).a, a4 = texture2D(sfTex, w * vec2(2.2, 9.0)).g;
    vec3 so = diffuseColor.rgb * (0.66 + 0.40 * a1 + 0.26 * a2) * (0.86 + 0.22 * a3); so = mix(so, so * vec3(0.62, 0.78, 0.42), 0.65 * smoothstep(0.55, 0.75, a1 * 0.5 + a2 * 0.5)); so *= 1.0 + 0.22 * (a4 - 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, so, sd); }`.replace("SFG", has("grass") ? "1.0" : "0.0");

// The ground beside the course, away from the crowds (owner, 28 Dec 2026, 01:56: "the areas to the track edges away from the crowds need some
// work.. its too contrasting to the course and should be better blended"). It was one flat, pale yellow-green up to the rail, with straw patches.
// Now it starts as the course's own green and drifts over some 35 m into a slightly drier meadow, with the same photographed turf, thicker and thinner
// growth, and long uneven grass along the foot of the rail. Where people stand it stays the worn lawn. (&verge=0 as before)
export const VERGE_ON = D(12) && q.get("verge") !== "0";
export const VERGE = (turf, rough, on, blade) => (!VERGE_ON ? "" : `{ float onV = ${on}, inV = 1.0 - smoothstep(0.80, 1.0, onV); if (inV > 0.003) { vec3 c = diffuseColor.rgb; float L0 = dot(c, UPLUM), d = sm.r * 64.0;
    float veg = smoothstep(0.14, 0.38, (max(c.r, c.g) - c.b) / max(L0, 0.02)), ppl = smoothstep(0.12, 0.74, (texture2D(sfTex, w * 0.043).r - 0.5) * 0.55 + (texture2D(sfTex, w * 0.23).r - 0.5) * 0.30 + texture2D(upFolk, (w - upArea.xy) / (upArea.zw - upArea.xy)).r); ${blade ? "if (onV < 0.5 && veg < 0.35) discard;" : ""}
    float gd = distance(cameraPosition, vec3(w.x, 0.0, w.y)), low = max(smoothstep(0.07, 0.24, cameraPosition.y / gd), 1.0 - smoothstep(10.0, 30.0, gd)), mac = sfT(w, 0.0061, gd).r, mid = sfT(w, 0.031, gd).r, cl = sfT(w, 0.19, gd).r, fin = sfT(w, 1.3, gd).r;
    { float fr = smoothstep(60.0, 220.0, gd); cl = mix(cl, 0.5, fr); mid = mix(mid, 0.5, 0.75 * smoothstep(180.0, 600.0, gd)); }      // (from high up and far off the small patches shrink to a repeating pattern: they ease away)
    float out1 = smoothstep(1.0, 36.0, d + (mid - 0.5) * 26.0 + (cl - 0.5) * 7.0), lush = smoothstep(0.30, 0.70, mac * 0.5 + mid * 0.5), tall = 1.0 - smoothstep(0.7, 3.4, d + (cl - 0.5) * 3.4);
    vec3 near = ${turf} * 0.73, far = mix(${turf}, ${rough}, 0.42) * 0.82; vec3 g = mix(near, far, out1);
    g *= mix(vec3(0.80, 0.86, 0.76), vec3(1.14, 1.10, 1.00), lush); g = mix(g, dot(g, UPLUM) * vec3(1.46, 1.24, 0.62), 0.30 * out1 * smoothstep(0.52, 0.72, cl * 0.5 + (1.0 - mac) * 0.5));      // greener and drier ground, in big soft shapes
    g *= mix(1.0, 0.80 + 0.40 * cl, 0.65) * (0.84 + 0.32 * fin);
    g *= mix(vec3(1.0), vec3(0.74, 0.80, 0.66) * (0.78 + 0.5 * fin), tall * 0.85);      // the long grass by the rail: darker at its foot
#ifdef USE_MAP
    { float la = dot(textureLod(map, vMapUv, 1.0).rgb, UPLUM), lb = dot(textureLod(map, vMapUv, 5.5).rgb, UPLUM); g *= mix(1.0, clamp(la / max(lb, 1e-3), 0.72, 1.15), 0.5); }
#endif
    c = g; ${blade ? "" : PH.turf(false).replaceAll("* mix(0.30, 1.0, low)", "* mix(0.30, 1.0, low) * (1.0 - smoothstep(50.0, 170.0, gd))")} diffuseColor.rgb = mix(diffuseColor.rgb, c, inV * veg * (1.0 - ppl)); } }`);
// a grassy bank (the Dyke) keeps its own light and dark, its colour brought towards the course's
export const BANK = !VERGE_ON ? "" : "diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, UPLUM) * vec3(0.84, 1.12, 0.42), 0.78) * 0.62;";
// and the blades out there: thick and long by the rail, thinning into the meadow (c0: where the tuft stands)
const VERGE_BLADES = !VERGE_ON ? "" : `{ float vo = 1.0 - smoothstep(0.35, 0.65, site.b), vd = site.r * 64.0, vp = 1.0 - smoothstep(0.10, 0.45, textureLod(upFolk, (c0 - upArea.xy) / (upArea.zw - upArea.xy), 0.0).r), vc = textureLod(sfTex, c0 * 0.19, 1.0).r;
            vkeep = max(vkeep, vo * vp * step(fract(r1 * 7.13 + r2 * 3.1), mix(0.34, 0.95, 1.0 - smoothstep(2.0, 15.0, vd)) * (0.5 + vc)) * step(vd, 40.0)); vtall = mix(1.0, mix(1.05, 2.1, 1.0 - smoothstep(0.6, 3.6, vd + (vc - 0.5) * 3.4)), vo * vp); }`;

// the turf and its soft shadows, for the ground under everything (deep.js)
export const TURFB = DP.TURFB, TURF = D(1) ? DP.TURF() : "", TURF_HEAD = D(1) ? DP.TURF_HEAD : "", TURF_U = DP.U;
export const SHADE = D(5) ? `upV *= sfSoftSun(vec3(w.x, vUpP.y, w.y), ${DP.JIT});` : "", SHADE_HEAD = D(5) ? "#include <packing>\nuniform sampler2D sfShMap; uniform mat4 sfShM; uniform float sfShOn, sfShTx;\n" + DP.SOFT : "";
// ---------- Before each frame ----------
// ---------- What the hooves throw up ----------
// Until now a few round lumps. The owner's rally kit throws thousands of grains from every wheel, each one a sum (where it was born, how it was
// thrown, how the air slows it) worked out on the graphics card, so it costs next to nothing: the same here with torn grass and crumbs of soil,
// off each stride's two pushes, bright where the sun comes through them. Dry ground: mostly grass. Heavy: darker, lower, more earth.
// (27 Dec 2026. ?bits=0 for none, ?bits=2 for twice as many.)
export const BITS = DP.DEEP >= 12 && !PH.LEAST ? num("bits", 1) : 0;
let SPRAY = null;
export function spray(scene, going) {
  if (!BITS || going === "AW") return; const N = PH.LITE ? 7000 : 18000, wet = PH.WET, g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const at = [["aP", 4], ["aV", 4], ["aR", 4]].map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(k * N).fill(n === "aP" ? -1e3 : 0), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
  const u = { upSun: LINKS.upSun, tNow: { value: 0 } };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aP, aV, aR; uniform float tNow; uniform vec3 upSun; varying vec3 vC; varying vec2 vQ; varying float vK;
      void main() { float age = tNow - aP.w, k = mix(1.9, 0.55, aR.x), e = (1.0 - exp(-k * age)) / k, g = 9.8; vec3 p = aP.xyz + vec3(aV.x, 0.0, aV.z) * e; p.y += (aV.y + g / k) * e - g * age / k; float fl = aP.y - 0.04, down = step(p.y, fl + 0.012); p.y = max(p.y, fl + 0.012);
        float life = 1.5, s = aV.w * smoothstep(life, life * 0.8, age) * step(0.0, age) * step(age, life) * mix(1.0, 0.42 * step(aR.z, 0.22), down) * smoothstep(0.5, 1.5, distance(p, cameraPosition));      // (most of it vanishes among the grass where it lands)
        float an = aR.y * 6.283 + age * (aR.z - 0.5) * 34.0 * (1.0 - down), b = aR.w * 6.283 + age * (aR.y - 0.5) * 22.0 * (1.0 - down); vec3 R = vec3(cos(an) * cos(b), sin(b), sin(an) * cos(b)), F = normalize(cross(R, vec3(0.31, 0.9, 0.2) + 0.2 * R.zxy)); if (down > 0.5) { R = vec3(cos(an), 0.05, sin(an)); F = vec3(-sin(an), 0.0, cos(an)); }
        float earth = step(0.5, aR.x); vec2 q = position.xy * vec2(1.0, mix(0.24, 0.72, earth)); vQ = position.xy; vK = earth; vec3 w = p + (R * q.x + F * q.y) * s; vec3 N = normalize(cross(R, F)), V = normalize(cameraPosition - w);
        float nl = abs(dot(N, upSun)), back = pow(max(dot(-V, normalize(upSun)), 0.0), 3.0); vec3 grass = mix(vec3(0.060, 0.120, 0.022), vec3(0.150, 0.215, 0.050), aR.z), soil = mix(vec3(0.060, 0.040, 0.022), vec3(0.150, 0.105, 0.058), aR.w);
        vec3 sunny = ${wet ? "vec3(0.55)" : "vec3(1.7, 1.6, 1.4)"}, sky = ${wet ? "vec3(0.62, 0.66, 0.72)" : "vec3(0.42, 0.50, 0.62)"}; vC = mix(grass * (sky + sunny * (0.30 + 0.55 * nl) ${wet ? "" : "+ vec3(0.75, 0.70, 0.30) * back"}), soil * (sky + sunny * (0.25 + 0.6 * nl)), earth) * mix(1.0, 0.75, down);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying vec2 vQ; varying float vK; void main() { if (mix(abs(vQ.y) + vQ.x * vQ.x * 0.9, dot(vQ, vQ) + 0.25 * vQ.x * vQ.y, vK) > 1.0) discard; gl_FragColor = vec4(vC, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; scene.add(mesh);
  let s = 4711; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  SPRAY = { N, at, u, rnd, i: 0, t: null, owe: 0, mesh, wet };
}
// at: [x, z, dx, dz, speed, ground] for every runner at time t
export function throwUp(at, t) {
  const S = SPRAY; if (!S) return; S.u.tNow.value = t; const first = S.t === null || t < S.t || t - S.t > 0.5, dt = first ? 1.4 : t - S.t; S.t = t; if (dt <= 0 || !at.length) return;
  const { rnd, N } = S, [P, V, R] = S.at, i0 = S.i; let made = 0;
  at.forEach(([x, z, dx, dz, v, gy], h) => { if (v < 7) return; const hop = v / 6.4, rate = (PH.LITE ? 230 : 560) * BITS * Math.min(1, 14 / at.length) * (v / 16) * (S.wet ? 0.8 : 1); let n = Math.floor(rate * dt + rnd());
    while (n-- > 0 && made < N) { const back = rnd() * dt, beat = Math.sin((t - back) * hop * 6.283 + h * 2.1); if (beat < rnd() * 1.2 - 0.2) continue;      // (in bursts, with the stride)
      const hind = rnd() < 0.68, al = (hind ? -1.05 : 0.75) + (rnd() - 0.5) * 0.35 - v * back, sd = (rnd() < 0.5 ? -1 : 1) * (0.10 + rnd() * 0.16), earth = rnd() < (S.wet > 0.8 ? 0.62 : S.wet ? 0.45 : 0.30), i = S.i++ % N;
      const f = v * (0.10 + rnd() * 0.36), sideways = (rnd() - 0.5) * 2.6, up = (1.3 + rnd() * 3.3) * (S.wet ? 0.85 : 1);
      P.array.set([x + dx * al - dz * sd, gy + 0.04, z + dz * al + dx * sd, t - back], 4 * i); V.array.set([dx * f - dz * sideways, up, dz * f + dx * sideways, earth ? 0.009 + rnd() * rnd() * 0.034 : 0.014 + rnd() * 0.022], 4 * i);
      R.array.set([earth ? 0.5 + rnd() * 0.5 : rnd() * 0.49, rnd(), rnd(), rnd()], 4 * i); made++; } });
  if (!made) return; const a = i0 % N, whole = a + made > N; for (const b of S.at) { b.clearUpdateRanges(); if (!whole) b.addUpdateRange(4 * a, 4 * made); b.needsUpdate = true; }
}

// where a figure's hat brim and face are, read from the figure itself: brim height, radius and middle; eye height, how far apart, how far forward
export function head(geo) {
  const P = geo.attributes.position, A = geo.attributes.aPart, pick = (part) => { const o = []; for (let i = 0; i < P.count; i++) { const a = A.getX(i), f = a - Math.floor(a); if (Math.floor(a + 0.4) === part && f > 0.1 && f < 0.4) o.push([P.getX(i), P.getY(i), P.getZ(i)]); } return o; };
  const H = pick(2), E = pick(6), S = pick(1), out = { hat: new THREE.Vector4(0, 0, 0, 0), face: new THREE.Vector4(0, 0, 0, 0) };
  if (H.length) { const mid = (k) => (Math.min(...H.map((p) => p[k])) + Math.max(...H.map((p) => p[k]))) / 2, cx = mid(0), cz = mid(2), r = H.map((p) => Math.hypot(p[0] - cx, p[2] - cz)), R = Math.max(...r), rim = H.filter((_, i) => r[i] > 0.86 * R); out.hat.set(rim.reduce((a, p) => a + p[1], 0) / rim.length, R * 0.96, cx, cz); }
  if (E.length) { const z0 = Math.min(...E.map((p) => p[2])), eyes = E.filter((p) => p[2] < z0 + 0.03 && Math.abs(p[0]) < 0.06); out.face.set(eyes.reduce((a, p) => a + p[1], 0) / eyes.length, eyes.reduce((a, p) => a + Math.abs(p[0]), 0) / eyes.length, z0, S.length ? Math.min(...S.map((p) => p[1])) : 1.4); }
  if (q.get("sfdebug") === "head") console.log("head", JSON.stringify([...out.hat.toArray(), ...out.face.toArray()].map((v) => +v.toFixed(3))), H.length, E.length);
  return out;
}

// ---------- The crowd's shadows ----------
// The racegoers throw none into the shadow pictures (there are thousands of them), so they stood on the lawn like cut-outs. We know where each
// one stands, so each has a flat one of their own: legs, shoulders and hat, laid from their feet away from the sun, softer the further it
// falls, along the slope of the bank, and only where the sun reaches the ground. A grey day: just the sky they shut out round their feet.
// (27 Dec 2026, from looking through Wicked Engine's small shadows. ?touch=0 leaves them out.) n: how many people at most
export function shadows(n, still) {      // still: everybody's in one, laid once; the far ones, too small to see, are left out as it draws
  const wet = PH.WET, g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(3 * n), 3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aGround", at);      // the ground's slope along x and z, and whether they stand on it at all
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    stencilWrite: true, stencilRef: 3, stencilFunc: THREE.GreaterStencilFunc, stencilZPass: THREE.IncrementStencilOp,      // (two deep at most: shadows don't add up, and a packed lawn went black)
    uniforms: { sfShMap: U.sfShMap, sfShM: U.sfShM, sfShOn: U.sfShOn, upSh1: LINKS.upSh1, upShM1: LINKS.upShM1, upSun: LINKS.upSun },
    vertexShader: `attribute vec3 aGround; uniform vec3 upSun; varying vec2 vS; varying vec3 vW; varying float vL;
      void main() { vec3 o = instanceMatrix[3].xyz; float s = length(instanceMatrix[1].xyz), el = max(upSun.y / max(length(upSun.xz), 1e-3), 0.42), L = ${wet ? "0.62" : "1.78 * s / el"}; vec2 a = -normalize(upSun.xz), b = vec2(-a.y, a.x);
        float along = ${wet ? "(position.z * 2.0 - 1.0) * L" : "mix(-0.16, L + 0.12, position.z)"}, across = position.x * ${wet ? "L" : "0.46"}; vec2 d = a * along + b * across; vS = vec2(across, along); vL = L;
        vec3 w = o + vec3(d.x, dot(d, aGround.xy) + 0.025, d.y); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); if (aGround.z < 0.5${still ? " || projectionMatrix[1][1] * 0.9 / max(gl_Position.w, 0.01) < 0.008" : ""}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `#include <packing>
      uniform sampler2D sfShMap, upSh1; uniform mat4 sfShM, upShM1; uniform float sfShOn; varying vec2 vS; varying vec3 vW; varying float vL; ${DP.VIS}
      void main() { ${wet ? "float a = 0.42 * exp(-dot(vS, vS) * 11.0);" : `float t = vS.y / vL, x = abs(vS.x), soft = 0.03 + 0.11 * max(t, 0.0);
        float hw = t < 0.46 ? 0.17 : t < 0.80 ? mix(0.19, 0.25, (t - 0.46) / 0.34) : t < 0.86 ? 0.085 : t < 0.93 ? 0.11 : 0.17;
        float a = (1.0 - smoothstep(hw - soft, hw + soft, x)) * smoothstep(-0.10, 0.0, vS.y) * (1.0 - smoothstep(vL - soft * 2.0, vL + soft, vS.y)) * mix(1.0, 0.72, clamp(t, 0.0, 1.0)); a *= vis(vW + vec3(0.0, 0.05, 0.0));`}
        if (a < 0.10) discard; gl_FragColor = vec4(mix(vec3(1.0), ${wet ? "vec3(0.50, 0.52, 0.56)" : "vec3(0.62, 0.64, 0.71)"}, a), 1.0); }` });
  const inst = new THREE.InstancedMesh(g, m, n); inst.instanceMatrix.setUsage(still ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage); inst.count = 0; inst.frustumCulled = false; inst.castShadow = inst.receiveShadow = false; inst.renderOrder = 1; return { inst, at };
}
export function frame(sun) {
  const s = sun.shadow; U.sfShOn.value = s && s.map ? 1 : 0; if (s && s.map) { U.sfShMap.value = s.map.texture; U.sfShM.value = s.matrix; U.sfShTx.value = 1 / s.mapSize.x; }
}

// ---------- Dark gaps ----------
// Where two things come close, little of the sky's light gets in: under the rail, between people, beneath a saddle, under a
// balcony. Worked out from the depth of the scene itself (how much each point is closed in by what is round it), at two
// sizes: a hand's breadth, and a couple of metres. The picture's colours are otherwise passed on untouched.
let POST = null; const _sz = new THREE.Vector2();
function post(renderer) {
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedInt248Type); depth.format = THREE.DepthStencilFormat;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: num("msaa", PH.LITE ? AA : 4), depthBuffer: true, stencilBuffer: true, depthTexture: depth });
  rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace;      // (drawn exactly as to the screen: the view's own tone and grade)
  const ao = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: false });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2), vs = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const u = { tD: { value: depth }, tC: { value: rt.texture }, tA: { value: ao.texture }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, th: { value: new THREE.Vector2() }, cm: { value: new THREE.Matrix4() } };
  const COM = `uniform mat4 cm; uniform sampler2D tD; uniform vec2 res, nf, th; varying vec2 vUv;
    float lin(vec2 uv) { float d = texture2D(tD, uv).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
    vec3 pos(vec2 uv) { float z = lin(uv); return vec3((uv * 2.0 - 1.0) * th * z, -z); }`;
  const mA = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: COM + `
    float ring(vec3 P, vec3 N, float R, float rot, float maxPx) { float rpx = clamp(R / (P.z * -1.0) / th.y * 0.5 * res.y, 2.0, maxPx), o = 0.0;
      for (int i = 0; i < ${PH.LITE ? 7 : 14}; i++) { float a = (float(i) + rot) * 2.39996, r = sqrt((float(i) + 0.5) / ${PH.LITE ? "7.0" : "14.0"}) * rpx; vec3 S = pos(vUv + vec2(cos(a), sin(a)) * r / res) - P; float d = length(S);
        o += max(dot(S / max(d, 1e-4), N) - 0.10 - 0.0012 * -P.z / R, 0.0) * smoothstep(1.0, 0.25, d / (R * 1.35)); } return o / ${PH.LITE ? "7.0" : "14.0"}; }
    void main() { vec3 P = pos(vUv); if (-P.z > nf.y * 0.5 || -P.z > 260.0) { gl_FragColor = vec4(1.0); return; }
      vec2 e = 1.0 / res; vec3 l = P - pos(vUv - vec2(e.x, 0.0)), r = pos(vUv + vec2(e.x, 0.0)) - P, d = P - pos(vUv - vec2(0.0, e.y)), t = pos(vUv + vec2(0.0, e.y)) - P;
      vec3 N = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t));
      float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float up = smoothstep(0.10, 0.28, (cm * vec4(P, 1.0)).y);      // (down among the grass the blades have their own light and shade: only bigger things darken it)
      if (up < 1.0) N = normalize(mix(normalize(transpose(mat3(cm)) * vec3(0.0, 1.0, 0.0)), N, up));
      float a = ring(P, N, 0.16, rot, 42.0) * ${D(4) ? "1.9" : "1.25"} * up + ring(P, N, 0.75, rot + 0.37, 90.0) * mix(0.9, 1.9, up), b = ring(P, N, 2.6, rot + 0.71, 130.0) * ${D(4) ? "1.15" : "0.7"};
      float k = 1.0 - smoothstep(90.0, 250.0, -P.z); gl_FragColor = vec4(vec3(1.0 - clamp((a + b) * k * 1.55, 0.0, 0.92)), 1.0); }` });
  const mC = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: `uniform sampler2D tC, tA;` + COM + `
    void main() { vec4 c = texture2D(tC, vUv); float z = lin(vUv), s = 0.0, w = 0.0;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 o = vUv + vec2(float(i), float(j)) / res; float k = exp(-abs(lin(o) - z) / (0.012 * z + 0.02)) * exp(-float(i * i + j * j) * 0.12); s += texture2D(tA, o).r * k; w += k; }
      float a = ${has("ao") ? "s / max(w, 1e-4)" : "1.0"};
      float lum = dot(c.rgb, vec3(0.3, 0.59, 0.11)); a = mix(a, 1.0, 0.30 * smoothstep(0.55, 1.0, lum));                 // full sun still reaches into a gap a little
      vec3 tint = mix(vec3(0.12, 0.14, 0.21), vec3(1.0), a);                                                              // shade is cool, never black
      gl_FragColor = vec4(${q.get("sfdebug") === "ao" ? "vec3(a)" : "c.rgb * mix(tint, vec3(1.0), pow(a, 1.2))"}, 1.0); }` });
  const sc = (m) => { const s = new THREE.Scene(); const me = new THREE.Mesh(quad, m); me.frustumCulled = false; s.add(me); return s; };
  const fin = DP.DEEP ? DP.finish(renderer, COM, { u, mood: DAY, links: { sfShMap: U.sfShMap, sfShM: U.sfShM, sfShOn: U.sfShOn, upSh1: LINKS.upSh1, upShM1: LINKS.upShM1, upNoise: LINKS.upNoise, upSun: LINKS.upSun, upTime: LINKS.upTime } }) : null;
  return { rt, ao, cam, u, fin, A: sc(mA), C: sc(mC) };
}
// (28 Dec, the lighter version: the scene is drawn at a share K of the screen's own dots, and enlarged to them by deep.js; the canvas never changes size)
let K = 1; export const setK = (k) => { K = PH.LITE ? Math.min(1, k) : 1; }; export const dots = (renderer) => { renderer.getDrawingBufferSize(_sz); if (K < 1) _sz.multiplyScalar(K).floor(); return _sz; };
let AA = 0; export const smooth = (n) => { AA = n; if (!POST || POST.rt.samples === n) return; POST.rt.samples = n; POST.rt.dispose(); };      // (four looks at every edge: where the device has room for it)
export const SKIP = { finish: false, blades: false };      // (the speed test's switches, final-furlong.html)
export function render(renderer, scene, camera) {
  // (blades stand only round the camera: from a high or long-lens camera none is in the picture, but all were being worked out)
  if (GRASS) GRASS.group.visible = !SKIP.blades && !(PH.LITE && (camera.fov < 26 || camera.position.y > 14));
  if (!POST) POST = post(renderer);
  dots(renderer); const P = POST;
  if (P.rt.width !== _sz.x || P.rt.height !== _sz.y) { P.rt.setSize(_sz.x, _sz.y); P.ao.setSize(PH.LITE ? _sz.x >> 1 : _sz.x, PH.LITE ? _sz.y >> 1 : _sz.y); if (P.fin) P.fin.size(_sz.x, _sz.y); }
  P.u.res.value.copy(_sz); P.u.nf.value.set(camera.near, camera.far); const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2); P.u.th.value.set(t * camera.aspect, t); P.u.cm.value.copy(camera.matrixWorld); DP.U.sfK.value = 2 * t / _sz.y; PH.rainAt(LINKS.upTime.value, DP.U.sfK.value);
  renderer.setRenderTarget(P.rt); renderer.render(scene, camera);
  renderer.setRenderTarget(P.ao); renderer.render(P.A, P.cam);
  if (P.fin && !SKIP.finish) P.fin.draw(P.cam); else { renderer.setRenderTarget(null); renderer.render(P.C, P.cam); }
}
