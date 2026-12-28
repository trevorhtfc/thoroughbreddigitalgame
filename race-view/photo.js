// Thoroughbred race view: photographs of real surfaces, a photographed sky, and wet ground (26 Dec 2026, from the owner's list of
// steps: PBR textures, HDRI sky, wet shaders and rain; "Have you looked at implementing my list"). Test only: ?surf=1&deep=12.
// The pictures are all CC0: tools/textures/pack_photos.py says which, and how they are packed.
import * as THREE from "three";
const q = new URLSearchParams(location.search), num = (k, d) => (q.get(k) === null ? d : Number(q.get(k)));
export const ON = q.get("surf") === "1" && Number(q.get("deep") || 0) >= 12;
// how wet it is: heavy ground in the rain, softer ground after it; quick and good ground dry. (&wet=0..1 to try another)
export const WET = !ON ? 0 : Math.max(0, Math.min(1, num("wet", { Heavy: 1, Softer: 0.55 }[q.get("going")] || 0))), RAIN = WET ? Math.max(0, Math.min(1, num("rain", WET > 0.8 ? 0.8 : 0))) : 0;
const f = (v) => Number(v).toFixed(4);
// The lighter version, for phones, iPads and slower computers: everything still there, done with less work. Settled as the view opens,
// from the same quality setting the race view starts on (High: the full look; anything less: this). &lite=0 or 1 to choose.
const LEVEL = (() => { const at = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, OK = ["high", "medium", "low", "lightest"], m = q.get("quality") || at("tb-quality") || "auto";
  if (OK.includes(m)) return m; const a = at("tb-auto-level"); return OK.includes(a) ? a : (window.devicePixelRatio || 1) > 1.5 ? "medium" : "high"; })();
export const LITE = q.get("surf") === "1" && (q.get("lite") === null ? LEVEL !== "high" : q.get("lite") === "1"), LEAST = LITE && /^low/.test(LEVEL) || (LITE && LEVEL === "lightest");

const READY = [], load = (n, wrapY = true) => { let ok; READY.push(new Promise((r) => { ok = r; })); const t = new THREE.TextureLoader().load("assets/photo/" + (LITE ? "small/" : "") + n + ".webp", ok, undefined, () => { console.error("photo missing: " + n); ok(); });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = wrapY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = LITE ? 2 : 8; t.minFilter = THREE.LinearMipmapLinearFilter; return { value: t }; };
const T = ON ? { wood: load("wood"), siding: load("siding"), plaster: load("plaster"), cloth: load("cloth") } : {};
export const GROUND_U = ON ? { sfPC: load("turf_c"), sfPN: load("turf_n"), ...(WET ? { sfPM: load("mud") } : {}) } : {};
export const SKY_U = ON ? { sfSky: load(WET ? "sky_wet" : "sky_fair", false) } : {};
export const ready = () => Promise.all(READY);

// ---------- The sky ----------
// Turned so the photograph's own sun stands over ours. r: which way; lod: how blurred
const SUN_AT = WET ? 0.5815 : 0.5947;
export const skyFn = (sun) => { const n = Math.atan2(sun[2], sun[0]) / (2 * Math.PI) + 0.5; return `uniform sampler2D sfSky;
  vec3 sfSkyP(vec3 r, float lod) { r = normalize(r); return pow(textureLod(sfSky, vec2(atan(r.z, r.x) * 0.15915494 + ${f(0.5 + SUN_AT - n)}, clamp(asin(clamp(r.y, 0.0, 1.0)) * 0.63661977, 0.003, 0.995)), lod).rgb, vec3(2.2)); }\n`; };

// ---------- The surfaces ----------
// metres one picture covers, how strongly its light and dark show, how strongly its relief does
const SURF = { paint: ["wood", 1.5, 0.85, 0.55], boards: ["siding", 1.7, 0.9, 0.8], render: ["plaster", 2.2, 1.6, 1.5], rail: ["wood", 1.3, 0.75, 0.35], canvas: ["cloth", 0.75, 0.9, 0.5], stone: ["plaster", 1.6, 1.8, 1.4], plain: ["wood", 1.4, 0.5, 0.2], cloth: ["cloth", 0.6, 0.30, 0.25], gloss: ["wood", 1.5, 0.28, 0.25] };
export const surf = (k, boards) => (ON && SURF[k === "paint" && boards ? "boards" : k]) || null;
export const uniforms = (k, boards) => { const s = surf(k, boards) || (ON && k === "crowd" ? ["cloth"] : null); return s ? { sfPh: T[s[0]] } : {}; };
export const HEAD = "uniform sampler2D sfPh;\n";
// (read twice, the second time larger and turned aside, so no two stretches of wall are the same)
export const body = (k, boards) => { const s = surf(k, boards); return s ? `
    { vec2 pu = u / ${f(s[1])}; vec3 p1 = texture2D(sfPh, pu).rgb${s[0] === "siding" ? "" : `, p2 = texture2D(sfPh, pu * 0.41 + vec2(0.37, 0.61)).rgb`}; ${s[0] === "siding" ? "" : "p1 = mix(p1, p2, 0.4);"} float l = p1.r * 2.0; l *= l; c *= clamp(mix(1.0, l, ${f(s[2])}), 0.25, 1.7);
      vec3 T, B; sfFrame(sfNrm, T, B); vec2 pn = (p1.gb * 2.0 - 1.0) * ${f(s[3])}; sfNrm = normalize(sfNrm + T * pn.x + B * pn.y); sfRough = clamp(sfRough + (0.5 - p1.r) * 0.35, 0.08, 1.0); }` : ""; };
// wet: darker where water soaks in, and shining, most of all on top
export const wetBody = (k) => (WET ? `{ float up = 0.45 + 0.55 * smoothstep(-0.1, 0.7, sfNrm.y); c *= mix(1.0, ${f({ render: 0.74, stone: 0.68, canvas: 0.80, plain: 0.80, paint: 0.88, rail: 0.93, roof: 0.80 }[k] || 0.9)}, ${f(WET)}); sfRough *= 1.0 - ${f(0.5 * WET)} * up; sfSpec += ${f(0.05 * WET)} * up; }` : "");
export const crowdBody = `{ vec3 p1 = texture2D(sfPh, u / 0.34).rgb; float l = p1.r * 2.0; l *= l; diffuseColor.rgb *= mix(1.0, l, 0.36 * (cloth + 0.5 * hat)); }`;

// ---------- The turf ----------
// The photograph gives the blades, their colour one from another, and the dark between them; our own turf keeps its mown lanes, wear
// and shade. w: metres. Two sizes, one turned, so it never shows as a pattern.
export const turf = (blade) => (!ON ? "" : `
    { vec2 a = w / 1.45, b = mat2(0.79, -0.61, 0.61, 0.79) * w / 4.1; vec3 t1 = texture2D(sfPC, a).rgb, t2 = texture2D(sfPC, b).rgb; t1 = t1 * t1 * 4.0; t2 = t2 * t2 * 4.0;
      float nr = 1.0 - smoothstep(4.0, 34.0, gd); vec3 t = mix(t2, t1 * mix(vec3(1.0), t2, 0.35), 0.25 + 0.75 * nr); c *= mix(vec3(1.0), clamp(t, 0.12, 2.4), ${blade ? "0.35" : "0.80"} * mix(0.30, 1.0, low));
      ${blade ? "" : `vec2 n1 = texture2D(sfPN, a).gb * 2.0 - 1.0; c *= clamp(1.0 + dot(vec2(n1.x, -n1.y), normalize(upSun.xz)) * 0.85 * nr, 0.35, 1.6);`} }`);
export const GROUND_HEAD = (sun) => (!ON ? "" : `uniform sampler2D sfPC, sfPN;\n` + (WET ? `uniform sampler2D sfPM; ${skyFn(sun)} vec3 sfPudC = vec3(0.0); float sfPud = 0.0;\n` + LOW : ""));
// where water lies: only on the trodden ground beside the course, and little of it. Never on the course: a first try had mud and standing
// water there (the owner: "that muddy one is way ott youd never race with that"). The course on heavy ground is dark, damp turf, cut up a little
const LOW = `float sfLow(vec2 w) { return textureLod(sfTex, w * 0.043, 1.0).r * 0.52 + textureLod(sfTex, w * vec2(0.13, 0.24) + 0.4, 1.0).r * 0.34 + textureLod(sfTex, w * 0.9, 1.0).r * 0.14; }\n`;
export const LOWFN = WET ? LOW : "";
const TH = () => f(0.715);                 // (the owner, 23:35: "dont make the ground where the crowd is too puddly though": damp earth, and only a rare small pool)
export const bladeWet = WET ? `H *= ${f(1 - 0.18 * WET)};` : "";      // (beaten down a little)
export const wetGround = (blade) => (!WET ? "" : `
    { float gd = distance(cameraPosition, vec3(w.x, 0.0, w.y)), lo = sfLow(w), th = ${TH("onW")}; vec3 c = diffuseColor.rgb; float L0 = dot(c, UPLUM);
      c = mix(vec3(L0), c, ${f(1 - 0.16 * WET)}) * mix(vec3(1.0), mix(vec3(0.62, 0.60, 0.58), vec3(0.74, 0.74, 0.80), onW), ${f(WET)});
      ${blade ? "" : `vec3 pm = texture2D(sfPM, w / 2.1).rgb; float ml = pm.r * 2.0, near = 1.0 - smoothstep(30.0, 120.0, gd), hoof = 0.0;
      float mud = smoothstep(th - 0.15, th - 0.015, lo + (pm.r - 0.5) * 0.10) * ${f(0.20 + 0.15 * WET)} * (1.0 - onW); vec2 mn = (pm.gb * 2.0 - 1.0); vec3 mc = vec3(0.092, 0.068, 0.040) * ml * ml * clamp(1.0 + dot(vec2(mn.x, -mn.y), normalize(upSun.xz)) * 0.8, 0.4, 1.7);
      c = mix(c, mc, mud);
      sfPud = smoothstep(th - 0.012, th + 0.030, lo + (pm.r - 0.5) * 0.03) * (1.0 - onW);
      // rings where drops land, each its own time and place, and a shiver of wind
      vec2 rn = vec2(0.0); for (int i = 0; i < ${LITE ? 1 : 3}; i++) { vec2 g = w * (3.1 + float(i) * 1.3) + float(i) * 7.7, id = floor(g), fr = fract(g) - 0.5; float h1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 57.31), tt = fract(upTime * (0.9 + 0.5 * h2) + h1); fr -= (vec2(h2, fract(h1 * 131.7)) - 0.5) * 0.5; float d = length(fr), r = tt * 0.42; rn += normalize(fr + 1e-4) * sin((d - r) * 46.0) * exp(-abs(d - r) * 22.0) * (1.0 - tt) * step(h2, ${f(RAIN)}); }
      rn *= 1.0 - smoothstep(9.0, 30.0, gd); rn += (textureLod(sfTex, w * 0.6 + upTime * 0.03, 1.0).rg - 0.5) * 0.10;
      vec3 vd = normalize(vec3(w.x, vUpP.y, w.y) - cameraPosition), nn = normalize(vec3(rn.x * 0.16, 1.0, rn.y * 0.16)), rr = reflect(vd, nn); rr.y = abs(rr.y); float fz = 0.03 + 0.97 * pow(1.0 - max(dot(-vd, nn), 0.0), 4.0);
      sfPudC = mix(mc * 0.30, sfSkyP(rr, 1.0) * 0.80, clamp(fz * 1.25, 0.0, 1.0));
      // a film of water over trodden mud, catching the sky low down
      sfPud = max(sfPud, mud * 0.25 * pow(1.0 - max(-vd.y, 0.0), 6.0));`}
      diffuseColor.rgb = c; }`);
export const PUDDLE = WET ? "outgoingLight = mix(outgoingLight, sfPudC, sfPud);\n#include <opaque_fragment>" : "#include <opaque_fragment>";

// ---------- Rain ----------
// Some thousands of streaks in a box that moves with the camera, falling at about 9 m a second on a little wind. They are in the scene,
// so they pass behind whatever stands in front of them; kept thin and pale, and fewer right before the eye.
let RAINM = null;
export function rain(scene) {
  if (!RAIN) return; const N = Math.round((LITE ? 5000 : 11000) * RAIN), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  let s = 4242; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = rnd(); g.setAttribute("aR", new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { t: { value: 0 }, px: { value: 0.001 }, far: { value: 1 } },
    vertexShader: `attribute vec4 aR; uniform float t, px, far; varying float vA; void main() { vec3 B = vec3(34.0, 15.0, 34.0) * far, v = vec3(1.3, -9.2, 0.7) * (0.88 + 0.24 * aR.w); vec3 p = aR.xyz * B + v * t; vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vec3 c = cameraPosition + vec3(fw.x, fw.y * step(1.5, far), fw.z) * 15.0 * far; p = mod(p - c, B) - B * 0.5 + c;
      vec3 d = normalize(v), e = normalize(p - cameraPosition), sd = normalize(cross(d, e)); float z = max(dot(p - cameraPosition, fw), 0.05), w = max(0.0022, z * px * 0.62); p += d * position.y * (0.26 + 0.22 * aR.w) + sd * position.x * w;
      vA = min(1.0, 0.0075 / w) * smoothstep(1.2 * far, 3.5 * far, z) * (1.0 - smoothstep(16.0 * far, 32.0 * far, z) * 0.5) * step(0.02, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying float vA; void main() { gl_FragColor = vec4(vec3(0.90, 0.92, 0.95), 0.40 * vA); }` });
  RAINM = new THREE.Mesh(g, m); RAINM.frustumCulled = false; RAINM.renderOrder = 60; RAINM.name = "sf_rain"; scene.add(RAINM);
}
export function rainAt(t, k) { if (RAINM) { RAINM.material.uniforms.t.value = t; RAINM.material.uniforms.px.value = k; RAINM.material.uniforms.far.value = Math.max(1, Math.min(6, 0.0011 / k)); } /* a long lens looks through rain further off */ }
