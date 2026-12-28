// The course's trees, bushes and hedges in real leaves (owner, 28 Dec 2026, 00:37: "do you want to just do trees and
// bushes first? just bring all the info and repos etc I gave you and apply them"). Test look only (?surf=1&deep=12);
// &leaves=0 for the trees as they were. What came from where:
//   his ten prompts, 2      photographed CC0 pictures: every branch is built from photographed oak, beech, sycamore and
//                           hornbeam leaves, the trunks wear photographed bark (tools/blender/real_trees)
//   his ten prompts, 1 & 5  lighter trees far off; no two alike in turn, size and green; far woods fading back in layers
//   the rally game          real branch pictures on bent cards; the cut edge thickened with distance so far leaves don't
//                           crumble into dots; far trees as pictures of the near ones; deep shade inside, light at the tips
//   Terrain3D               light passing through a leaf as well as falling on it; one slow wind for all
// The kit's colours: red, how open to the sky a spot is; green, a number for each branch; blue, how near the outside.
import * as THREE from "three";
import { ON as PHOTO, LITE } from "./photo.js";
const q = new URLSearchParams(location.search), num = (k, d) => (q.get(k) === null || q.get(k) === "" ? d : Number(q.get(k)));
export const ON = PHOTO && q.get("leaves") !== "0" && !q.get("trees");
export const KIT = "trees_real", TILE = LITE ? 256 : 384;
const TEX = {}; let READY = null;
// the pictures are fetched before the trees are planted: the shadows and the far trees are taken from them once
export function ready() {
  if (!ON) return Promise.resolve(); if (READY) return READY;
  const L = new THREE.TextureLoader(), get = (k, f, srgb, rep) => L.loadAsync("assets/trees/" + f).then((t) => { t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = LITE ? 2 : 6; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; TEX[k] = t; });
  return (READY = Promise.all([get("leaf", "sprays.webp", true), get("turn", "sprays_n.webp", false), get("bark", "bark.webp", true, true)]));
}
const MATS = {};
function make(name, real, o) { if (!MATS[name]) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); m.name = "real_" + name; Object.assign(m.userData, { real, foliage: true }, real === "leaf" ? { leafCards: true, low: name === "low" } : {}); MATS[name] = m; } return MATS[name]; }
const cut = () => ({ map: TEX.leaf, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true });
export const crown = () => make("crown", "leaf", cut()), low = () => make("low", "leaf", cut()), bark = () => make("bark", "bark", { map: TEX.bark }), core = () => make("core", "core", {});
export const treeMaterial = (base) => (/_crown/.test(base) ? crown() : /_trunk/.test(base) ? bark() : core());
// the hedge's own bank, and boxes under clipped hedges: the dark behind the leaves
export const HEART = new THREE.Color(0.030, 0.042, 0.016);

// thicker cut edges far off: as a picture shrinks its thin leaves average away to nothing, so what is left is made up for
const EDGE = `{ vec2 tx = vec2(TEXSIZE), dx = dFdx(vMapUv) * tx, dy = dFdy(vMapUv) * tx; float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + mip * ${num("lfmip", 0.17).toFixed(2)})); }
LFEDGE
#include <alphatest_fragment>`;
const WIND = `
  { float wt = upTime, wp = lfAt.x * 0.045 + lfAt.z * 0.06, gust = 0.55 + 0.45 * sin(wt * 0.37 + wp * 0.4); vec3 w = vec3(0.93, 0.0, -0.37);
    vec3 mv = w * (0.06 + 0.10 * sin(wt * 1.15 + wp)) * gust + vec3(sin(wt * 3.1 + color.g * 39.0), 0.7 * sin(wt * 3.9 + color.g * 57.0), cos(wt * 2.7 + color.g * 23.0)) * 0.035 * gust;
    transformed += mv * color.b * 0.8; }`;
// leaves in the light: sun on the crown's rounded side, sun coming through the leaves with the light behind them (greener and
// brighter), the sky from above, and the deep shade the crown throws on its own inside
const LIGHT = `
  { vec3 N = normalize(transpose(mat3(viewMatrix)) * normal), V = normalize(vUpP - cameraPosition); float ao = lfAo, tip = lfTip, ns = dot(N, upSun);
    vec3 sunC = vec3(0.0); 
    #if NUM_DIR_LIGHTS > 0
    sunC = directionalLights[0].color * RECIPROCAL_PI;
    #endif
    float vis = lfVis(vUpP + upSun * lfOff), wrap = clamp((ns + 0.28) / 1.28, 0.0, 1.0); wrap *= wrap; float open = smoothstep(0.16, 0.86, ao);
    vec3 alb = diffuseColor.rgb, sky = reflectedLight.indirectDiffuse * mix(0.17, 1.12, pow(ao, 1.2)) * mix(upShadeTint, vec3(1.0), 0.45) * mix(vec3(0.92, 1.12, 0.78), vec3(1.0), smoothstep(0.2, 0.8, ao));
    float through = (0.30 * clamp(-ns, 0.0, 1.0) + 1.25 * pow(clamp(dot(V, upSun), 0.0, 1.0), 4.0)) * (0.25 + 0.75 * tip) * open;
    vec3 thin = pow(alb, vec3(0.80)) * vec3(0.62, 1.0, 0.30);
    outgoingLight = sky * LFSKY + (alb * wrap * mix(0.22, 1.0, open) + thin * through * 0.42) * sunC * vis * upLitTint * LFSUN;
    vec3 H = normalize(upSun - V); outgoingLight += sunC * vis * open * wrap * 0.030 * pow(clamp(dot(N, H), 0.0, 1.0), 14.0); }`;
// (the lighter version reads nine fixed points and blends between them: smooth, no speckle, no squares)
// the crown's shade on itself and on its neighbours: read over a wide round, each dot its own way, so it is dapple, not steps
const VIS = `
float lfMap(sampler2D m, mat4 M, vec3 p, float tx, float bias, float wide) { vec3 s = (M * vec4(p, 1.0)).xyz * 0.5 + 0.5; if (s.x < 0.006 || s.x > 0.994 || s.y < 0.006 || s.y > 0.994 || s.z > 1.0) return -1.0;
 ${LITE ? ` vec2 g = s.xy / (tx * 2.0), c = floor(g + 0.5), e = g - c; vec3 wx = vec3(0.5 * (0.5 - e.x) * (0.5 - e.x), 0.75 - e.x * e.x, 0.5 * (0.5 + e.x) * (0.5 + e.x)), wy = vec3(0.5 * (0.5 - e.y) * (0.5 - e.y), 0.75 - e.y * e.y, 0.5 * (0.5 + e.y) * (0.5 + e.y)); float l = 0.0; for (int i = 0; i < 9; i++) { int x = i - (i / 3) * 3, y = i / 3; l += wx[x] * wy[y] * smoothstep(-1.0, 1.0, (texture2D(m, ((c + vec2(float(x), float(y)) - 1.0) * 2.0 + 0.5) * tx).r - s.z + bias) / max(bias * 2.0, 1e-5)); } return l; }` : ` float l = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318; for (int i = 0; i < LFTAPS; i++) { float a = float(i) * 2.39996 + j, r = sqrt((float(i) + 0.5) / float(LFTAPS)) * wide; l += smoothstep(-1.0, 1.0, (texture2D(m, s.xy + vec2(cos(a), sin(a)) * r * tx).r - s.z + bias) / max(bias * 2.0, 1e-5)); } return l / float(LFTAPS); }`}
float lfVis(vec3 p) { float a = lfMap(upSh1, upShM1, p, upShT.x, upShT.z, 3.2); if (a < 0.0) { a = lfMap(upSh2, upShM2, p + upSun * 0.8, upShT.y, upShT.w, 2.4); if (a < 0.0) a = 1.0; } return a * (1.0 - upCloud(p.xz)); }
`;
const GREENS = `
  { float t = lfTree; lfC *= vec3(0.90, 1.0, 0.94) * mix(vec3(0.80, 0.90, 0.92), vec3(1.03, 1.07, 0.88), t * t * (3.0 - 2.0 * t)) * mix(0.93, 1.07, lfOne); lfC = mix(vec3(dot(lfC, UPLUM)), lfC, 0.94) * LFTONE; }`;
const finish = (f) => f.replaceAll("LFSKY", num("lfsky", 1.0).toFixed(3)).replaceAll("LFSUN", num("lfsun", 0.84).toFixed(3)).replaceAll("LFTONE", num("lftone", 1.0).toFixed(3)).replaceAll("LFTAPS", "10").replaceAll("TEXSIZE", "2048.0, 1024.0");

// called by uplift.js for each of these materials, f being the fragment shader with the look's shared code already in it
export function shade(sh, f, mat) {
  const real = mat.userData.real, leaf = real === "leaf", flat = real === "flat", R = (a, b) => { if (!f.includes(a)) console.warn("foliage: missing", a); f = f.replace(a, b); };
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLf; varying float vLfT; " + (flat ? "attribute vec4 aLf; varying vec4 vLfF;" : "uniform float upTime;"))
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 lfAt = vec3(0.0);
      #ifdef USE_INSTANCING
      lfAt = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #endif
      ${flat ? "vLf = vec3(1.0); vLfF = aLf; vLfT = color.r;" : `vLf = color.rgb; vLfT = fract(sin(dot(floor(lfAt.xz * ${mat.userData.low ? "0.045" : "8.0"}), vec2(12.9898, 78.233))) * 43758.5453);`}
      ${leaf ? WIND : ""}`);
  R("#include <common>", "#include <common>\nvarying vec3 vLf; varying float vLfT; " + (flat ? "varying vec4 vLfF; uniform sampler2D lfTurn;" : leaf ? "uniform sampler2D lfTurn;" : ""));
  if (flat) {
    sh.uniforms.lfTurn = { value: mat.userData.turn };
    R("#include <map_fragment>", "vec4 lfM = texture2D(map, vMapUv), lfN = texture2D(lfTurn, vMapUv); diffuseColor = vec4(1.0, 1.0, 1.0, lfM.a);");
    R("#include <alphatest_fragment>", EDGE.replace("TEXSIZE", mat.userData.size).replace("LFEDGE", "{ vec3 cn = cross(dFdx(vUpP), dFdy(vUpP)); diffuseColor.a *= smoothstep(0.05, 0.22, abs(dot(normalize(cn), normalize(vUpP - cameraPosition)))); }      // (seen on edge a picture is a thin upright line)")); 
    R("#include <color_fragment>", `vec3 lfC = lfM.rgb / max(lfM.a, 0.02); lfC *= lfC; float lfAo = clamp(lfN.a / max(lfM.a, 0.02), 0.0, 1.0), lfOne = 0.5, lfTip = 0.45, lfTree = vLfT, lfOff = 2.5; ${GREENS} diffuseColor.rgb = lfC;`);
    R("#include <normal_fragment_begin>", `vec3 lfO = normalize(lfN.rgb / max(lfM.a, 0.02) * 2.0 - 1.0); { vec3 ax = vLfF.z > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), wv = normalize(cameraPosition - vUpP); vec3 lv = vec3(wv.x * vLfF.x - wv.z * vLfF.y, 0.0, wv.x * vLfF.y + wv.z * vLfF.x); if (dot(lv, ax) < 0.0) lfO -= 2.0 * dot(lfO, ax) * ax; }
      vec3 normal = normalize(mat3(viewMatrix) * vec3(lfO.x * vLfF.x + lfO.z * vLfF.y, lfO.y, -lfO.x * vLfF.y + lfO.z * vLfF.x)); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;`);
  } else if (leaf) {
    sh.uniforms.lfTurn = { value: TEX.turn };
    R("#include <alphatest_fragment>", EDGE.replace("LFEDGE", "{ vec3 cn = cross(dFdx(vUpP), dFdy(vUpP)); diffuseColor.a *= smoothstep(0.08, 0.34, abs(dot(normalize(cn), normalize(vUpP - cameraPosition)))); }      // (a card seen on edge is a sliver, not a branch)"));
    R("#include <color_fragment>", `vec3 lfC = diffuseColor.rgb; float lfAo = vLf.r, lfOne = vLf.g, lfTip = vLf.b, lfTree = ${mat.userData.low ? "0.28 + 0.44 * vLfT" : "vLfT"}, lfOff = ${mat.userData.low ? "0.5" : "1.1"}; ${GREENS} diffuseColor.rgb = lfC;`);
    // (a card has no back: it is a branch of a round crown, and is lit as that from either side; each leaf then turns its own way)
    R("#include <normal_fragment_begin>", `vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; float faceDirection = 1.0;
      ${LITE ? "" : `{ vec3 lt = texture2D(lfTurn, vMapUv).xyz * 2.0 - 1.0; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); float dt = s0.x * s1.y - s1.x * s0.y; vec3 T = normalize((q0 * s1.y - q1 * s0.y) * sign(dt)), B = -normalize((q1 * s0.x - q0 * s1.x) * sign(dt)); normal = normalize(normal + (T * lt.x + B * lt.y) * ${num("lfturn", 0.85).toFixed(2)}); }`}`);
  } else if (real === "bark") R("#include <color_fragment>", "float lfAo = vLf.r, lfTip = 0.0, lfOff = 0.6; diffuseColor.rgb *= mix(vec3(1.15, 1.2, 1.1), vec3(1.6, 1.5, 1.4), vLfT);");
  else R("#include <color_fragment>", `float lfAo = 0.30, lfTip = 0.0, lfOff = 0.6; diffuseColor.rgb = ${`vec3(${HEART.r.toFixed(3)}, ${HEART.g.toFixed(3)}, ${HEART.b.toFixed(3)})`};`);
  R("void main() {", VIS + "\nvoid main() {");
  R("#include <opaque_fragment>", LIGHT + "\n#include <opaque_fragment>");
  sh.fragmentShader = finish(f);
}

// ---------- The far trees' pictures ----------
// Two of each view: the leaves' colour (its square root, so the darks keep their steps), and which way each part faces with how
// open it is to the sky, so a tree far off is lit by the same sun as a near one.
export function takers() {
  const vs = "attribute vec4 color; varying vec2 vU; varying vec3 vN, vC; void main() { vU = uv; vN = normal; vC = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", M = {};
  for (const wood of [0, 1]) for (const turn of [0, 1]) M["" + wood + turn] = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: wood ? TEX.bark : TEX.leaf } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D m; varying vec2 vU; varying vec3 vN, vC; void main() { vec4 t = texture2D(m, vU); ${wood ? "" : "if (t.a < 0.42) discard;"} gl_FragColor = ${turn ? "vec4(normalize(vN) * 0.5 + 0.5, vC.r)" : `vec4(sqrt(t.rgb * ${wood ? "1.0" : "mix(0.93, 1.07, vC.g)"}), 1.0)`}; }` });
  return M;
}
export const flatMaterial = (a, b, size) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: a, alphaTest: 0.5, alphaToCoverage: true }); m.name = "real_flat"; Object.assign(m.userData, { real: "flat", flatTrees: true, leafCards: true, turn: b, size }); return m; };
// what stands in for each part when the sun's shadow pictures are taken: leaves let the light between them
let DEPTH = null; export const depth = () => (DEPTH ||= new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, map: TEX.leaf, alphaTest: 0.4 }));

// Which trees are worth their full crown: those standing by the course. The rest wear the light one. (metres from the rails)
export const NEAR = LITE ? 34 : 70, LEAN = ON && LITE;
