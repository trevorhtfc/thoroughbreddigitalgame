// Thoroughbred race view: the owner's clip taken step by step (26 Dec 2026, 19:09: "That video I sent which indicated a series of
// steps to make a game more realistic I don't feel we've really acted on Any of it"). Test only: ?surf=1&deep=1..11, each step
// added to those before it; &deep=11 is all of them. Without &deep nothing here runs.
//   1 noise and wear   2 relief   3 shine   4 dark gaps   5 soft shadows   6 light through cloth and grass   7 reflections in glass
//   8 edge light   9 mist, shafts of light and dust   10 glow   11 film tone        (the clip's water ripples have no place on a racecourse)
import * as THREE from "three";
import * as PH from "./photo.js";
const q = new URLSearchParams(location.search);
export const DEEP = Math.max(0, Math.min(12, Number(q.get("deep") || 0) | 0));
export const D = (n) => DEEP >= n;
const num = (k, d) => (q.get(k) === null ? d : Number(q.get(k)));
const { max, min } = Math;

export const U = { sfK: { value: 0.0012 }, sfDust: { value: null }, sfDustR: { value: new THREE.Vector4(0, 0, 1, 1) } };

// ---------- 5: soft shadows ----------
// A shadow is sharp where a hoof meets the ground and softens with the height of what casts it: first how far above the ground the
// thing in the way is, then that much blur.
export const SOFT = `
  float sfSoftSun(vec3 p, float jit) { if (sfShOn < 0.5) return 1.0; vec4 c = sfShM * vec4(p, 1.0); vec3 s = c.xyz / c.w; float dot1 = min(0.75 * length(fwidth(s.xy)), 0.003); if (s.x < 0.01 || s.x > 0.99 || s.y < 0.01 || s.y > 0.99 || s.z > 1.0) return 1.0;
    float zr = s.z - 0.0006, bz = 0.0, bn = 0.0; for (int i = 0; i < 20; i++) { float a = (float(i) + jit) * 2.39996, r = i < 9 ? sqrt((float(i) + 0.5) / 9.0) * 0.0013 : sqrt((float(i) - 8.0) / 11.0) * 0.0050; float d = unpackRGBAToDepth(texture2D(sfShMap, s.xy + vec2(cos(a), sin(a)) * r)); if (d < zr) { bz += d; bn += 1.0; } }
    if (bn < 0.5) return 1.0; float far = (zr - bz / bn) * 399.0, w = clamp(far * ${PH.WET ? "0.30" : "0.026"} / 90.0, max(0.00060, dot1), 0.0050), l = 0.0;
    for (int i = 0; i < 22; i++) { float a = (float(i) + jit) * 2.39996, r = sqrt((float(i) + 0.5) / 22.0) * w; l += step(zr, unpackRGBAToDepth(texture2D(sfShMap, s.xy + vec2(cos(a), sin(a)) * r))); }
    float e = min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y)); return mix(1.0, l / 22.0, smoothstep(0.01, 0.06, e) * smoothstep(0.0, 2.0, bn)); }`;
export const JIT = "fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))";

// ---------- 1 and 2: the turf ----------
// Read at the size it is on screen, so it never shimmers, for the ground and for the blades standing on it alike.
export const TURF_HEAD = `uniform float sfK;
  vec4 sfT(vec2 w, float f, float gd) { return textureLod(sfTex, w * f, max(0.0, log2(max(gd * sfK * f * 512.0 * 2.2, 1e-4)))); }
  float sfHt(vec2 w, float gd) { return 0.34 * sfT(w, 0.041, gd).r + 0.15 * sfT(w, 0.16, gd).r + 0.055 * sfT(w, 0.62, gd).r + 0.020 * sfT(w, 2.3, gd).r; }
  // a galloped-on course: hoof cuts, each a horseshoe pressed in the turf with a lip of earth pushed up behind it
  vec2 sfHoof(vec2 w, float amount) { vec2 g = w * vec2(1.35, 1.9), id = floor(g), f = fract(g) - 0.5; float h1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 57.31), h3 = fract(h1 * 131.7);
    f += (vec2(h2, h3) - 0.5) * 0.42; vec2 m = f / vec2(1.35, 1.9); float an = (h3 - 0.5) * 0.7; m = mat2(cos(an), -sin(an), sin(an), cos(an)) * m; float r = length(m * vec2(0.85, 1.0));
    float cup = 1.0 - smoothstep(0.055, 0.085, r), ringA = smoothstep(0.052, 0.068, r) * (1.0 - smoothstep(0.080, 0.105, r)) * smoothstep(-0.05, 0.04, m.x); float on = step(1.0 - amount, h1); return vec2(cup, ringA) * on; }`;
export const TURF = (sun) => `{ float gd = distance(cameraPosition, vec3(w.x, 0.0, w.y)), onG = ONTURF, amt = mix(0.07, 1.0, 1.0 - smoothstep(0.008, 0.030, gd * sfK));      // (bold underfoot, gentler from a TV camera: a well-kept course, not camouflage)
    float mac = sfT(w, 0.017, gd).r, mid = sfT(w, 0.083, gd).r, sm1 = sfT(w, 0.37, gd).r, fin = sfT(w, 1.7, gd).r, stk = sfT(w * vec2(0.22, 1.0), 0.55, gd).r;
    vec3 g0 = diffuseColor.rgb, c = g0; float L0 = dot(c, UPLUM);
    c *= mix(vec3(1.0), mix(vec3(0.68, 0.76, 0.64), vec3(1.15, 1.12, 0.98), smoothstep(0.28, 0.72, mac * 0.45 + mid * 0.55)), 0.18 + 0.67 * amt);                    // lush and tired ground, in big soft shapes
    c = mix(c, L0 * vec3(1.62, 1.34, 0.72), 0.36 * amt * smoothstep(0.58, 0.78, mid * 0.45 + sm1 * 0.55));                               // dry, strawy patches
    c = mix(c, c * vec3(0.46, 0.66, 0.42), 0.45 * amt * smoothstep(0.58, 0.74, sfT(w + 37.0, 0.21, gd).r));                                // clover and thicker growth
    c *= mix(1.0, 0.74 + 0.52 * fin, amt);
    // worn most where they race: near either rail, in streaks along the course
    float e1 = 0.25 * (texture2D(upSite, (w + vec2(0.0, 5.0) - upArea.xy) / (upArea.zw - upArea.xy)).b + texture2D(upSite, (w - vec2(0.0, 5.0) - upArea.xy) / (upArea.zw - upArea.xy)).b + texture2D(upSite, (w + vec2(5.0, 0.0) - upArea.xy) / (upArea.zw - upArea.xy)).b + texture2D(upSite, (w - vec2(5.0, 0.0) - upArea.xy) / (upArea.zw - upArea.xy)).b);
    float race = clamp(0.30 + 1.5 * (1.0 - e1), 0.0, 1.0) * smoothstep(0.30, 0.62, stk * 0.6 + mid * 0.4), near = 1.0 - smoothstep(16.0, 46.0, gd);
    vec2 hf = sfHoof(w, 0.62 * race) * near; float scuff = race * smoothstep(0.50, 0.72, stk * 0.55 + fin * 0.45);
    vec3 earth = vec3(0.120, 0.082, 0.040) * (0.7 + 0.6 * fin);
    c = mix(c, earth * 1.15 + c * 0.25, 0.55 * scuff * amt); c = mix(c, earth * 0.62, 0.85 * hf.x); c = mix(c, earth * 1.9, 0.75 * hf.y);
    ${D(2) ? `// the ground's own shape under a low sun: every hollow in shade, every rise catching it
    float ex = max(0.10, gd * sfK * 3.0), h0 = sfHt(w, gd), hx = sfHt(w + vec2(ex, 0.0), gd), hz = sfHt(w + vec2(0.0, ex), gd); vec3 rn = normalize(vec3(-(hx - h0) / ex * 2.1, 1.0, -(hz - h0) / ex * 2.1));
    float rl = clamp(dot(rn, upSun) / max(upSun.y, 0.2), 0.0, 2.2); c *= mix(vec3(1.0), mix(vec3(0.46, 0.54, 0.55), vec3(1.0), smoothstep(0.0, 1.0, rl)) * (1.0 + 0.50 * max(rl - 1.0, 0.0)), 0.10 + 0.70 * amt);` : ""}
#ifdef USE_MAP
    { float la = dot(textureLod(map, vMapUv, 2.0).rgb, UPLUM), lb = dot(textureLod(map, vMapUv, 6.5).rgb, UPLUM); c *= mix(1.0, clamp(pow(la / max(lb, 1e-3), 1.5), 0.78, 1.25), 0.85 * (1.0 - 0.7 * amt)); }      // the mown lanes kept plain to see
#endif
    ${PH.turf(false)}
    diffuseColor.rgb = mix(g0, c, onG); }`;

// ---------- 1 to 3: paint, plaster, boards ----------
export const WEAR = !D(1) ? {} : {
  // the rail: chipped back to the grey under the paint, green at the joints, splashed with turf along its foot
  rail: `{ float ch = texture2D(sfTex, u * vec2(1.7, 4.6) + 0.13).r * 0.58 + texture2D(sfTex, u * vec2(6.6, 16.0)).r * 0.42, fd = 1.0 - smoothstep(0.004, 0.016, px), chip = smoothstep(0.715, 0.735, ch) * fd, lip = smoothstep(0.69, 0.715, ch) * fd - chip, run = texture2D(sfTex, vec2(u.x * 2.4, u.y * 0.22)).r;
    float jt = 1.0 - smoothstep(0.0, 0.16, abs(fract(vUpP.x / 2.4 + 0.5) - 0.5) * 2.4), up = smoothstep(0.25, 0.95, sfNrm.y);
    c *= mix(vec3(0.80, 0.79, 0.74), vec3(1.02), texture2D(sfTex, u * 0.31).r); c = mix(c, vec3(0.29, 0.27, 0.24) * (0.7 + 0.6 * sp0), chip); c *= 1.0 + 0.12 * lip;
    c = mix(c, c * vec3(0.52, 0.56, 0.36), 0.50 * smoothstep(0.50, 0.78, run + 0.24 * jt) * (0.45 + 0.55 * jt)); c = mix(c, c * vec3(0.60, 0.62, 0.50), 0.55 * up * smoothstep(0.45, 0.7, texture2D(sfTex, u * 1.3).r));
    float mu = texture2D(sfTex, u * 1.9 + 0.4).r * 0.55 + texture2D(sfTex, u * 6.0).a * 0.45, lw = 1.0 - smoothstep(0.05, 1.05, vUpP.y); c = mix(c, vec3(0.105, 0.085, 0.038) * (0.8 + 0.5 * sp0), smoothstep(0.62 - 0.24 * lw, 0.70 - 0.20 * lw, mu) * (0.18 + 0.72 * lw)); sfChip = chip; }`,
  // printed boards: sun-faded panels, scuffs, creases where they are pinned, mud thrown up from the course
  board: `{ float f = texture2D(sfTex, u * 0.21).r, sc = texture2D(sfTex, u * vec2(1.3, 6.0)).g, mu = texture2D(sfTex, u * 1.5 + 0.7).r * 0.5 + texture2D(sfTex, u * 5.0).a * 0.5, lw = 1.0 - smoothstep(0.05, 0.85, vUpP.y);
    c = mix(c, vec3(dot(c, UPLUM)) * 1.12 + 0.02, 0.20 * f); c *= 0.80 + 0.32 * f; c = mix(c, c * 1.25 + 0.03, 0.35 * smoothstep(0.66, 0.86, sc)); c = mix(c, vec3(0.115, 0.092, 0.042) * (0.8 + 0.5 * sp0), smoothstep(0.72 - 0.20 * lw, 0.80 - 0.15 * lw, mu) * (0.08 + 0.62 * lw)); c *= 1.0 - 0.30 * lw * lw; }`,
  // boarding and render: soot under the ledges, rain runs, patches made good, damp rising at the foot
  paint: `{ float rn = texture2D(sfTex, vec2(u.x * 0.9, u.y * 0.07)).r, r2 = texture2D(sfTex, vec2(u.x * 3.1, u.y * 0.13) + 0.3).r, pt = texture2D(sfTex, u * 0.12 + 0.6).r, fl = texture2D(sfTex, u * 0.9 + 0.2).r * 0.55 + texture2D(sfTex, u * 3.7).r * 0.45;
    c *= mix(vec3(0.78, 0.76, 0.71), vec3(1.06, 1.05, 1.02), pt); c = mix(c, c * vec3(0.50, 0.47, 0.40), 0.42 * smoothstep(0.50, 0.78, rn * 0.6 + r2 * 0.4) * vert); c = mix(c, vec3(0.34, 0.30, 0.25), 0.22 * smoothstep(0.665, 0.70, fl)); }`,
  render: `{ float rn = texture2D(sfTex, vec2(u.x * 0.7, u.y * 0.05)).r, r2 = texture2D(sfTex, vec2(u.x * 2.7, u.y * 0.11) + 0.3).r, pt = texture2D(sfTex, u * 0.075 + 0.6).r;
    c *= vec3(1.14, 1.25, 1.42) * mix(vec3(0.93, 0.92, 0.89), vec3(1.06, 1.05, 1.03), pt); c = mix(c, c * vec3(0.66, 0.64, 0.60), 0.34 * smoothstep(0.50, 0.76, rn * 0.6 + r2 * 0.4) * vert);
    }`,
  roof: `{ float rn = texture2D(sfTex, u * vec2(0.8, 0.06)).r, ru = texture2D(sfTex, u * 0.5 + 0.2).r * 0.6 + texture2D(sfTex, u * 2.4).r * 0.4; c *= mix(vec3(0.76, 0.76, 0.74), vec3(1.06), rn); c = mix(c, vec3(0.30, 0.15, 0.075) * (0.7 + 0.6 * ru), 0.16 * smoothstep(0.60, 0.75, ru)); }`,
  canvas: `{ float st = texture2D(sfTex, u * 0.19 + 0.1).r * 0.6 + texture2D(sfTex, u * 0.8).r * 0.4, rn = texture2D(sfTex, u * vec2(1.4, 0.16)).r; c *= mix(vec3(0.88, 0.87, 0.84), vec3(1.04), st); c = mix(c, c * vec3(0.78, 0.75, 0.69), 0.35 * smoothstep(0.58, 0.80, rn)); }`,
  stone: `{ float st = texture2D(sfTex, u * 0.23).r, sp2 = texture2D(sfTex, u * 1.1 + 0.4).r; c *= mix(vec3(0.62, 0.60, 0.55), vec3(1.12, 1.10, 1.05), st); c = mix(c, c * 0.55, 0.5 * smoothstep(0.6, 0.72, sp2)); }`,
};

// ---------- Finishing: mist and light shafts, glow, film ----------
export function finish(renderer, COMc, base) {
  const half = (t = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(1, 1, { type: t, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const vol = half(), hdr = half(), mips = [0, 1, 2, 3, 4, 5].map(() => half()), ups = [0, 1, 2, 3, 4].map(() => half());
  const vs = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", quad = new THREE.PlaneGeometry(2, 2);
  const mk = (fs, u) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: fs }), s = new THREE.Scene(), me = new THREE.Mesh(quad, m); me.frustumCulled = false; s.add(me); return { s, u }; };
  const X = base.links, w = { value: new THREE.Vector2() };
  // the mist: walked through a step at a time from the eye, asking at each step whether the sun reaches it. Where a horse, a rail, a
  // tree or a tent stands in the way there is a dark shaft, and where it doesn't the air is lit
  const V = mk(`#include <packing>
    ${COMc} uniform sampler2D sfShMap, upSh1, upNoise, sfDust; uniform mat4 sfShM, upShM1; uniform vec4 sfDustR; uniform vec3 upSun, air, sunny; uniform float sfShOn, upTime, thick;
    float vis(vec3 p) { float v = 1.0; vec4 c = sfShM * vec4(p, 1.0); vec3 s = c.xyz / c.w; if (sfShOn > 0.5 && s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) v = step(s.z - 0.0008, unpackRGBAToDepth(texture2D(sfShMap, s.xy)));
      vec3 t = (upShM1 * vec4(p, 1.0)).xyz * 0.5 + 0.5; if (t.x > 0.0 && t.x < 1.0 && t.y > 0.0 && t.y < 1.0 && t.z < 1.0) v *= step(t.z - 0.003, texture2D(upSh1, t.xy).r); return v; }
    void main() { vec3 P = pos(vUv); float D = min(-P.z, 320.0); vec3 ro = cm[3].xyz, rd = mat3(cm) * vec3((vUv * 2.0 - 1.0) * th, -1.0); float len = length(rd); vec3 dir = rd / len; float dist = D * len;
      float mu = dot(dir, upSun), g = 0.78, hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.18, ph = 0.10 + hg;
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 L = vec3(0.0); float T = 1.0, t0 = 0.0;
      for (int i = 0; i < 26; i++) { float k = (float(i) + 1.0) / 26.0, t1 = dist * k * k, t = mix(t0, t1, jit), dt = t1 - t0; t0 = t1; vec3 p = ro + dir * t; float y = max(p.y, 0.0);
        float n = texture2D(upNoise, p.xz * 0.011 + vec2(upTime * 0.004, y * 0.03)).r * 0.6 + texture2D(upNoise, p.xz * 0.043 + vec2(y * 0.11, upTime * 0.01)).g * 0.4;
        float den = thick * (exp(-y / 5.5) * (0.35 + 1.5 * smoothstep(0.30, 0.72, n)) + 0.16);
        vec2 du = (p.xz - sfDustR.xy) / sfDustR.zw; if (du.x > 0.0 && du.x < 1.0 && du.y > 0.0 && du.y < 1.0) { vec4 d = texture2D(sfDust, du); den += d.r * 0.10 * exp(-y / (0.35 + 1.6 * d.g)) * (0.25 + 1.6 * smoothstep(0.32, 0.70, texture2D(upNoise, p.xz * 0.13 + vec2(y * 0.35, upTime * 0.03)).g)); }
        float a = 1.0 - exp(-den * dt); L += T * a * (air + sunny * ph * vis(p) + (du.x > 0.0 && du.x < 1.0 ? vec3(0.05, 0.035, 0.015) : vec3(0.0))); T *= 1.0 - a; if (T < 0.02) break; }
      gl_FragColor = vec4(L, T); }`, { ...base.u, ...X, sfDust: U.sfDust, sfDustR: U.sfDustR, air: { value: new THREE.Vector3(...(base.mood.air || [0.30, 0.34, 0.40])) }, sunny: { value: new THREE.Vector3(...(base.mood.sunny || [1.9, 1.45, 0.88])) }, thick: { value: num("fog", base.mood.thick || 0.0034) } });
  const H = mk(`uniform sampler2D tC, tA, tV; ${COMc}
    void main() { vec4 c = texture2D(tC, vUv); float z = lin(vUv), s = 0.0, w = 0.0; vec4 v = vec4(0.0); float vw = 0.0;
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 o = vUv + vec2(float(i), float(j)) / res; float k = exp(-abs(lin(o) - z) / (0.012 * z + 0.02)) * exp(-float(i * i + j * j) * 0.12); s += texture2D(tA, o).r * k; w += k;
        vec2 o2 = vUv + vec2(float(i), float(j)) * 2.0 / res; float k2 = exp(-abs(lin(o2) - z) / (0.03 * z + 0.05)) * exp(-float(i * i + j * j) * 0.16) + 1e-4; v += texture2D(tV, o2) * k2; vw += k2; }
      float a = s / max(w, 1e-4); ${D(4) ? "a = pow(a, 1.45);" : ""} vec3 l = pow(max(c.rgb, 0.0), vec3(2.2)); float lum = dot(l, vec3(0.3, 0.59, 0.11)); a = mix(a, 1.0, 0.22 * smoothstep(0.35, 1.0, lum));
      l *= mix(mix(vec3(0.05, 0.055, 0.085), vec3(1.0), a), vec3(1.0), pow(a, 1.2));
      l = l / (1.055 - min(l, vec3(1.0)));                                                      // (back to light as bright as it was: the sky by the sun many times white)
      ${D(9) ? "v /= vw; l = l * v.a + v.rgb;" : ""} gl_FragColor = vec4(min(l, vec3(24.0)), 1.0); }`, { ...base.u, tV: { value: vol.texture } });
  const src = { value: null }, down = mk(`uniform sampler2D s; uniform vec2 px; uniform float first; varying vec2 vUv; vec3 g(vec2 o) { vec3 c = texture2D(s, vUv + o * px).rgb; if (first > 0.5) { float l = dot(c, vec3(0.3, 0.59, 0.11)); c *= smoothstep(1.4, 5.0, l); c = min(c, vec3(9.0)); } return c; }
    void main() { gl_FragColor = vec4(g(vec2(0.0)) * 0.25 + (g(vec2(1.0, 1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, -1.0))) * 0.125 + (g(vec2(2.0, 0.0)) + g(vec2(-2.0, 0.0)) + g(vec2(0.0, 2.0)) + g(vec2(0.0, -2.0))) * 0.0625, 1.0); }`, { s: src, px: w, first: { value: 0 } });
  const s2 = { value: null }, up = mk(`uniform sampler2D s, t; uniform vec2 px; varying vec2 vUv; void main() { vec3 c = texture2D(s, vUv).rgb * 4.0; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0); c += texture2D(s, vUv + d * px).rgb * 2.0; c += texture2D(s, vUv + (i < 2 ? vec2(d.x * (i == 0 ? 1.4 : -1.4), 0.0) : vec2(0.0, i == 2 ? 1.4 : -1.4)) * px).rgb; } gl_FragColor = vec4(c / 16.0 + texture2D(t, vUv).rgb, 1.0); }`, { s: src, t: s2, px: w });
  const out = mk(`uniform sampler2D tH, tB; varying vec2 vUv; vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() { vec3 c = texture2D(tH, vUv).rgb; ${D(10) ? `c += texture2D(tB, vUv).rgb * ${num("glow", 0.026).toFixed(3)};` : ""}
      ${D(11) ? `c = aces(c * ${num("exp", 0.56).toFixed(3)}); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, ${num("sat", 1.0).toFixed(3)});` : "c = c * 1.055 / (1.0 + c);"} c = pow(max(c, 0.0), vec3(1.0 / 2.2));
      c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`, { tH: { value: hdr.texture }, tB: { value: ups[0].texture } });
  return { size(W, H_) { vol.setSize(max(1, W >> 1), max(1, H_ >> 1)); hdr.setSize(W, H_); mips.forEach((m, i) => m.setSize(max(1, W >> (i + 1)), max(1, H_ >> (i + 1)))); ups.forEach((m, i) => m.setSize(max(1, W >> (i + 1)), max(1, H_ >> (i + 1)))); },
    draw(cam) { const R = (s, t) => { renderer.setRenderTarget(t); renderer.render(s, cam); };
      if (D(9)) R(V.s, vol); R(H.s, hdr);
      if (D(10)) { let p = hdr; mips.forEach((m, i) => { src.value = p.texture; w.value.set(1 / p.width, 1 / p.height); down.u.first.value = i ? 0 : 1; R(down.s, m); p = m; });
        let b = mips[5]; for (let i = 4; i >= 0; i--) { src.value = b.texture; s2.value = mips[i].texture; w.value.set(1 / b.width, 1 / b.height); R(up.s, ups[i]); b = ups[i]; } }
      R(out.s, null); } };
}

// ---------- 9: what the hooves throw up ----------
// where dust and torn grass hang behind each horse: r how thick, g how high it has risen. at: [x, z, dx, dz] for each runner, dx dz the way it runs
const DW = 160, DH = 72, DD = new Uint8Array(DW * DH * 4); let DT = null;
export function dust(at, kick = 1) {
  if (!D(9)) return; if (!DT) { DT = new THREE.DataTexture(DD, DW, DH, THREE.RGBAFormat); DT.minFilter = DT.magFilter = THREE.LinearFilter; U.sfDust.value = DT; }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const add = new Float32Array(DW * DH * 2);
  for (const [x, z, dx, dz] of at) for (const k of [2, -16]) { x0 = min(x0, x + dx * k); x1 = max(x1, x + dx * k); z0 = min(z0, z + dz * k); z1 = max(z1, z + dz * k); }
  x0 -= 5; x1 += 5; z0 -= 5; z1 += 5; const w = x1 - x0, h = z1 - z0; U.sfDustR.value.set(x0, z0, w, h);
  for (const [x, z, dx, dz] of at) for (let i = 0; i < 9; i++) { const b = 0.4 + i * 1.7, r = 0.45 + i * 0.22, a = kick * Math.exp(-i * 0.27), cx = x - dx * b, cz = z - dz * b, u = (cx - x0) / w * DW, v = (cz - z0) / h * DH, ru = r / w * DW * 2, rv = r / h * DH * 2;
    for (let q1 = max(0, Math.floor(v - rv)); q1 <= min(DH - 1, v + rv); q1++) for (let p = max(0, Math.floor(u - ru)); p <= min(DW - 1, u + ru); p++) { const e = ((p + 0.5 - u) * w / DW / r) ** 2 + ((q1 + 0.5 - v) * h / DH / r) ** 2, o = (q1 * DW + p) * 2, f = a * Math.exp(-e); add[o] += f; add[o + 1] += f * i / 8; } }
  for (let i = 0; i < DW * DH; i++) { const d = add[i * 2]; DD[i * 4] = min(255, d * 150); DD[i * 4 + 1] = d > 1e-4 ? min(255, add[i * 2 + 1] / d * 255) : 0; }
  DT.needsUpdate = true;
}
