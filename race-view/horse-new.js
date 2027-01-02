// The new racehorse for the 3D race (1 Jan 2027), behind a private switch: ?horse=new on the race view's own address, or
// on the address of the game that opens it. Without the switch nothing here is loaded and horse-v2.js runs as before.
// It answers to the same calls as horse-v2.js (loadHorse, makeRunner, chooseLevels), so the page treats both alike.
//
// The model is true size (one unit is a metre, about 16 hands) and faces +x, like the v2 horse, so the page's own
// heading turns it: half round on Ascot's straight, and with the track on the bends.
// Made by "working files/race gallop" in the 3D models folder: pack.py (the shapes) and pictures.py (the pictures).
// His jockey is in jockey-new.js (&rider=0 leaves him off).
import * as THREE from "three";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import "./assets/model-new/coat-recipe.js";
import { loadJockey, jockeyMaps, seat, makeJockey } from "./jockey-new.js";
const RECIPE = globalThis.COAT_RECIPE;

const Q = new URLSearchParams(globalThis.location ? location.search : "");
const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
// A phone or tablet takes the small pictures (about 14 MB of graphics memory against 56) and never the close version, which
// has four times the points to move. Checking aids: &horsepics=small|full, &horseclose=0|1
const RIDER = Q.get("rider") !== "0";
const SMALL = Q.get("horsepics") ? Q.get("horsepics") === "small" : TOUCH;
const CLOSE = Q.get("horseclose") ? Q.get("horseclose") === "1" : !TOUCH;
let GLOSS = 0; export const setGloss = (k) => { GLOSS = k; };

// ---------- the stride ----------
// Ground covered by one stride of each clip, metres, for a horse of the model's own size. "Gallop" is the one Trevor
// approved on 31 December, upright and short: it is kept for a horse getting into its stride or pulling up.
const STRIDE = { Gallop: 5.37, "Race gallop": 7.0, "Race gallop, driven": 7.3 };
const WALK = 1.62, STAND = "Stand - quiet mix";
const sm = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
// speed in m/s, effort 0..3, tired 0..1 -> how much of each gallop, the ground a stride covers, and strides a second
export function strideFor(v, effort, tire = 0, size = 1) {
  const race = sm(v, 9.5, 14) * (1 - 0.35 * tire), driven = clamp(0.6 * Math.min(1, effort / 2) + 0.4 * sm(v, 15, 18.5), 0, 1);
  const w = { Gallop: 1 - race, "Race gallop": race * (1 - driven), "Race gallop, driven": race * driven };
  let ground = 0; for (const k in w) ground += w[k] * STRIDE[k] * size;
  // slower than a canter a horse takes shorter strides, not slow-motion ones
  const r = Math.min(1, v / (9.5 * size)), reach = Math.sqrt(Math.max(r, 0.03));
  return { w, reach: r < 1 ? reach : 1, ground: ground * (r < 1 ? reach : 1), rate: v / (ground * (r < 1 ? reach : 1)) };
}

// ---------- joint shapes ----------
// The shapes that keep the folded joints bony (16 to 31 of them). Left to three.js every point of the coat works through
// all of them, which took half the frame on a laptop; each only moves the skin round its own joint, so here every point
// has a short list of the shapes that do move it. Same result, far less work, and a fraction of the graphics memory.
const SHAPES = 32, WIDE = 1024;
function listShapes(mesh) {
  const g = mesh.geometry, P = g.morphAttributes.position, N = g.morphAttributes.normal; if (!P) return;
  const n = g.attributes.position.count, at = new Float32Array(n * 2), list = []; let most = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < P.length; k++) {
    const d = [P[k].getX(i), P[k].getY(i), P[k].getZ(i)], m = N ? [N[k].getX(i), N[k].getY(i), N[k].getZ(i)] : [0, 0, 0];
    if (!(d[0] || d[1] || d[2] || m[0] || m[1] || m[2])) continue;
    if (!at[i * 2 + 1]) at[i * 2] = list.length / 8; most = Math.max(most, ++at[i * 2 + 1]); list.push(...d, k, ...m, 0);
  }
  const high = Math.max(1, Math.ceil(list.length / 4 / WIDE)), data = new Uint16Array(WIDE * high * 4); for (let i = 0; i < list.length; i++) data[i] = THREE.DataUtils.toHalfFloat(list[i]);
  const tex = new THREE.DataTexture(data, WIDE, high, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true; tex.name = "joint shapes";
  g.setAttribute("shapesAt", new THREE.BufferAttribute(at, 2)); g.morphAttributes = {}; g.userData.shapes = tex; g.userData.shapeStats = { points: n, entries: list.length / 8, most, MB: data.byteLength / 1e6 };
}
function withShapes(s, J, shadow) {
  Object.assign(s.uniforms, J);
  s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
    attribute vec2 shapesAt; uniform highp sampler2D tShapes; uniform float uShapes[${SHAPES}]; vec3 shapeMove;
    void shapes(inout vec3 n){ shapeMove=vec3(0.); int a=int(shapesAt.x+.5)*2,c=int(shapesAt.y+.5);
      for(int j=0;j<c;j++){ int q=a+j*2; vec4 d=texelFetch(tShapes,ivec2(q%${WIDE},q/${WIDE}),0); float w=uShapes[int(d.w+.5)]; if(w!=0.){ shapeMove+=d.xyz*w; n+=texelFetch(tShapes,ivec2((q+1)%${WIDE},(q+1)/${WIDE}),0).xyz*w; } } }`);
  s.vertexShader = shadow ? s.vertexShader.replace("#include <morphtarget_vertex>", "{vec3 n=vec3(0.);shapes(n);transformed+=shapeMove;}")
    : s.vertexShader.replace("#include <morphnormal_vertex>", "shapes(objectNormal);").replace("#include <morphtarget_vertex>", "transformed+=shapeMove;");
}

// ---------- loading ----------
async function open(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  return new Promise((ok, no) => new GLTFLoader().parse(buf, "", ok, no));
}
export async function loadHorse(_loadModel, _dir, tex) {
  const dir = "assets/model-new", pic = (n, srgb) => { const t = tex(`${dir}/${n}-${SMALL ? "small" : "full"}.webp`, srgb); t.anisotropy = SMALL ? 2 : 4; return t; };
  const [gltf, near, jock] = await Promise.all([open(dir + "/new-horse.bin"), CLOSE ? open(dir + "/new-horse-close.bin").catch((e) => { console.warn("close horse missing:", e.message); return null; }) : null, RIDER ? loadJockey(SMALL).catch((e) => { console.warn("jockey missing:", e.message); return null; }) : null]);
  const maps = { coat: pic("coat", false), marks: pic("markings", false), regions: pic("regions", false), relief: pic("relief", false), tack: pic("tack", true), shine: pic("tack-shine", false), hair: pic("hair", true), strands: pic("strands", false) };
  if (jock) jock.maps = jockeyMaps(tex, SMALL);
  maps.strands.format = THREE.RedFormat; maps.strands.anisotropy = SMALL ? 4 : 8;
  maps.marks.generateMipmaps = false; maps.marks.minFilter = THREE.LinearFilter;      // (its numbers jump where face meets neck: read singly, never blended)
  const clips = {};
  for (const c of gltf.animations) clips[c.name] = c;
  if (near) {                                                     // the close version joins the same skeleton
    const names = near.scene.getObjectByProperty("isSkinnedMesh", true).skeleton.bones.map((b) => b.name), root = gltf.scene.getObjectByName("Level_mid").parent, one = gltf.scene.getObjectByProperty("isSkinnedMesh", true).skeleton;
    if (names.some((n, i) => one.bones[i].name !== n)) throw new Error("close horse: bones don't match");
    const L = near.scene.getObjectByName("Level_near"); root.add(L);
    L.traverse((o) => { if (o.isSkinnedMesh) o.bind(one, o.bindMatrix); });
    for (const c of near.animations) if (clips[c.name]) clips[c.name].tracks.push(...c.tracks);
  }
  const coatOf = []; gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.material.name === "Horse coat light") coatOf.push(o); });
  for (const o of coatOf) { combCoat(o); const k = ["near", "mid", "far"].findIndex((n) => { let p = o; while (p && p.name !== "Level_" + n) p = p.parent; return !!p; }); growMane(o, ...MANE[Math.max(0, k)]); }
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh && o.material.name === "Horse hair") dropCurtain(o); });
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !o.userData.mane) listShapes(o); });
  // the middle of the stride: each gallop's own average pose, for the short strides of a horse only just moving
  const g = clips.Gallop;
  clips.mean = new THREE.AnimationClip("mean", 1, g.tracks.map((t) => {
    const n = t.getValueSize(), v = t.values, m = new Array(n).fill(0), at = t.times, span = at[at.length - 1] - at[0] || 1;
    for (let k = 0; k < at.length; k++) {
      const share = at.length < 2 ? 1 : ((at[Math.min(k + 1, at.length - 1)] - at[Math.max(k - 1, 0)]) / 2) / span; let sign = 1;
      if (t instanceof THREE.QuaternionKeyframeTrack) { let d = 0; for (let j = 0; j < 4; j++) d += v[j] * v[k * 4 + j]; if (d < 0) sign = -1; }
      for (let j = 0; j < n; j++) m[j] += sign * v[k * n + j] * share;
    }
    if (t instanceof THREE.QuaternionKeyframeTrack) { const len = Math.hypot(...m); for (let j = 0; j < 4; j++) m[j] /= len; }
    return new t.constructor(t.name, [0], m);
  }));
  return { gltf, clips, maps, jock };
}

// ---------- coats ----------
// The game says each horse's coat as two colours (bay, brown, chestnut, black, grey). Each becomes one of the ten
// approved coats; where there are several that fit, the horse's own seed picks, so it is the same in every race.
const COATS = { bay: ["Bay (approved)", "Bright bay", "Bay (approved)"], brown: ["Dark bay"], chestnut: ["Chestnut", "Chestnut", "Golden chestnut", "Liver chestnut"], black: ["Black"], grey: ["Light grey", "Dapple grey", "Steel grey"] };
export function coatName(coat, r = 0) {
  const c = new THREE.Color(coat.body).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const kind = c.s < 0.15 ? (c.l > 0.3 ? "grey" : "black") : c.s > 0.5 && c.l > 0.36 ? "chestnut" : c.l < 0.25 ? "brown" : "bay";
  return { kind, name: COATS[kind][Math.floor(r * COATS[kind].length) % COATS[kind].length] };
}
function markings(kind, r) {
  const m = { seed: 1 + Math.floor(r() * 40) }; if (kind === "grey") return m;
  const flashy = (kind === "chestnut" ? 0.62 : 0.4) + (r() - 0.5) * 0.3, face = r(), sort = r(), a = r(), b = r();
  if (face < flashy) {
    if (sort < 0.4) m.starSize = 0.014 + a * 0.012;
    else if (sort < 0.65) Object.assign(m, { starSize: 0.016 + a * 0.008, stripeWidth: 0.006 + b * 0.004, stripeEnd: 0.28 + a * 0.12 });
    else if (sort < 0.9) Object.assign(m, { stripeWidth: 0.016 + a * 0.009, stripeEnd: 0.44 });
    else m.snipSize = 0.012 + a * 0.005;
  }
  for (const k of ["legHL", "legHR", "legFL", "legFR"]) { const on = r() < flashy * (k[3] === "H" ? 0.62 : 0.45), h = r(); if (on) m[k] = h < 0.3 ? 0.2 + h * 0.2 : 0.3 + h * 0.25; }
  return m;
}

// ---------- hair ----------
// What made the coat look like plastic: one even, white shine over a surface with no hairs in it. So the coat has
// a picture of its combed hairs (strands.py; one number a dot, 6 MB full, 1.4 MB small) and every point knows which way its hair lies:
// the light runs along the hairs, broken up strand by strand and coloured by the coat, as on a real groomed horse.
// KEEP IN STEP with lie() in strands.py
function hairLie(x, y, out) {
  const s = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fx = 0.737, fy = -0.676, nx = -0.9715, ny = -0.237;                                    // down the face; along the neck to the withers
  const a = s(0.45, 0.85, x), h = (x - 1.24) * fx + (y - 1.80) * fy, b = s(-0.02, 0.14, h) * s(1.0, 1.2, x), c = s(0.98, 0.80, y);
  let dx = -1 * (1 - a) + nx * 0.9 * a, dy = (-0.22 - 0.75 * s(-0.1, -0.75, x) - 0.25 * s(1.25, 0.95, y)) * (1 - a) + (ny * 0.9 - 0.42) * a;
  dx += (fx - dx) * b; dy += (fy - dy) * b; dx += (-0.1 - dx) * c; dy += (-1 - dy) * c; const l = Math.hypot(dx, dy) || 1; out[0] = dx / l; out[1] = dy / l; return out;
}
// the standing place of every point, metres (the file keeps them as whole numbers, scaled back by the bones)
function standing(mesh) { mesh.updateWorldMatrix(true, true); const s = mesh.skeleton; return new THREE.Matrix4().multiplyMatrices(s.bones[0].matrixWorld, s.boneInverses[0]); }
function combCoat(mesh) {
  const P = mesh.geometry.attributes.position, M = standing(mesh), v = new THREE.Vector3(), d = [0, 0], out = new Int8Array(P.count * 4);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); hairLie(v.x, v.y, d); out[i * 4] = d[0] * 127; out[i * 4 + 1] = d[1] * 127; }
  mesh.geometry.setAttribute("hairLie", new THREE.BufferAttribute(out, 4, true));
}
// light on hair: narrow along the hair, wide across it; 'k' is this hair's own tilt. Two parts, as in real hair: a pale glint
// off the surface, and a broader one that has been through the hair and come out in its colour
export const LOOK = { tone: 0.030, glint: 0.018, glow: 0.10, along: 0.22, across: 0.46, tilt: 0.030, sky: 0.36, relief: 2.0 };
const num = (k) => LOOK[k].toFixed(4);
const HAIR_LIGHT = () => `
  vec3 hairT; float hairK;
  vec3 hairShine(vec3 L, vec3 V, vec3 N, vec3 base) {
    vec3 T = normalize(hairT - N * dot(N, hairT)), B = cross(N, T), H = normalize(L + V); float h = max(dot(N, H), 0.05), t = dot(T, H) / h, b = dot(B, H) / h;
    float f = 1.0 + 6.0 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
    float t1 = (t - 0.04 + hairK * ${num("tilt")}) / ${num("along")}, t2 = (t + 0.10 + hairK * ${num("tilt")} * 1.6) / (${num("along")} * 1.7), c = b / ${num("across")};
    float one = exp(-t1 * t1 - c * c), two = exp(-t2 * t2 - c * c * 0.5);
    return (vec3(${num("glint")}) * one * f + base * ${num("glow")} * two) * (1.0 + 0.30 * clamp(hairK, -1.5, 1.8)) / (4.0 * ${num("along")} * ${num("across")} * max(dot(N, V), 0.25));
  }\n`;
const litAsHair = () => HAIR_LIGHT() + THREE.ShaderChunk.lights_physical_pars_fragment.replace("irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material )", "irradiance * hairShine( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor )");

// ---------- mane ----------
// Strips of hair rooted along the crest. Standing, they fall over to the off side; at the gallop the air lifts them and streams
// them back, and every stride's nod runs out along them to the tips. All worked out on the graphics chip from a few numbers a horse.
const MANE = [[400, 7], [215, 5], [68, 4]];
// the file's own mane is a flat curtain stuck to the off side: taken out, as the living one replaces it (the forelock stays)
function dropCurtain(mesh) {
  const g = mesh.geometry, P = g.attributes.position, U = g.attributes.uv, M = standing(mesh), v = new THREE.Vector3(), off = new Uint8Array(P.count), ix = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); off[i] = U.getX(i) < 0.5 && v.x > 0.3 && (v.x < 1.2 || (v.x < 1.31 && v.y < 2.0)) ? 1 : 0; }
  for (let i = 0; i < g.index.count; i += 3) { const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2); if (!(off[a] && off[b] && off[c])) ix.push(a, b, c); }
  g.setIndex(ix);
}
function growMane(mesh, count, rows, seed = 5) {
  const P = mesh.geometry.attributes.position, M = standing(mesh), SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight, v = new THREE.Vector3(), r = seeded(seed), pts = [];
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); if (v.x > 0.38 && v.x < 1.37 && Math.abs(v.z) < 0.03) pts.push([v.x, v.y, v.z, i]); }
  const X0 = 0.50, X1 = 1.325, N = 29, top = [];
  for (let k = 0; k <= N; k++) { const x = X0 + (X1 - X0) * k / N; let y = -1; for (const p of pts) if (Math.abs(p[0] - x) < 0.035) y = Math.max(y, p[1] - Math.abs(p[2]) * 0.5); top.push(y); }
  for (let j = 0; j < 3; j++) for (let k = 1; k < N; k++) top[k] = (top[k - 1] + 2 * top[k] + top[k + 1]) / 4;
  const at = (x) => { const f = clamp((x - X0) / (X1 - X0), 0, 1) * N, k = Math.min(N - 1, f | 0); return top[k] + (top[k + 1] - top[k]) * (f - k); };
  const inv = M.clone().invert(), unit = inv.getMaxScaleOnAxis(), n = count * rows * 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), hair = new Float32Array(n * 4), uv = new Float32Array(n * 2), wild = new Float32Array(n * 3), lock = [], si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), ix = [];
  for (let c = 0, q = 0; c < count; c++) {
    const x = X0 + (X1 - X0) * ((c + r()) / count), L = Math.floor(x / 0.034 + 0.35 * Math.sin(x * 61)), K = lock[L] ??= [r(), r(), (L + 0.5) * 0.034 + (r() - 0.5) * 0.02];   // hair moves in locks, not one by one
    const e = 0.03, slope = (at(x + e) - at(x - e)) / (2 * e), l = Math.hypot(1, slope), z = (r() - 0.5) * 0.022, y = at(x) - 0.015 - Math.abs(z) * 0.25, wisp = c % 3 === 1;       // every third one is a thin, longer wisp
    let near = 1e9, i = 0; for (const p of pts) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (d < near) { near = d; i = p[3]; } }
    const long = (0.10 + 0.07 * sm(x, 0.50, 0.74) - 0.08 * sm(x, 1.08, 1.29))      /* shorter over the poll, and right up between the ears */ * (0.60 + r() * 0.5) * (wisp ? 1.28 : 1) + 0.008, half = (wisp ? 0.0035 : 0.006 + r() * 0.006) * Math.sqrt(400 / count), col = Math.floor(r() * 4) / 8, a = K[0] * 0.72 + r() * 0.28, b = K[1] * 0.7 + r() * 0.3;
    for (let k = 0; k < rows; k++) for (let s = 0; s < 2; s++, q++) {
      const t = k / (rows - 1); v.set(x, y, z).applyMatrix4(inv); pos.set([v.x, v.y, v.z], q * 3); nor.set([-slope / l, 1 / l, 0], q * 3);
      hair.set([t, (s * 2 - 1) * half, long, a], q * 4); wild.set([b, z / 0.011, clamp(x - K[2], -0.03, 0.03) * 0.8], q * 3); uv.set([col + 0.006 + s * (wisp ? 0.045 : 0.113), 0.13 + t * 0.86], q * 2);
      for (let j = 0; j < 4; j++) { si[q * 4 + j] = SI.getComponent(i, j); sw[q * 4 + j] = SW.getComponent(i, j); }
      if (k && s) ix.push(q - 3, q - 2, q - 1, q - 2, q, q - 1);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", pos, 3], ["normal", nor, 3], ["hair", hair, 4], ["wild", wild, 3], ["uv", uv, 2], ["skinWeight", sw, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setIndex(ix); g.userData.unit = unit;
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name: "Mane" })); m.name = "Mane"; m.userData.mane = true; m.bind(mesh.skeleton, mesh.bindMatrix); mesh.parent.add(m);
}
const MANE_SHAPE = `
  attribute vec4 hair; attribute vec3 wild; uniform vec4 uMane; uniform float uUnit; varying vec3 vLie; varying float vAlong; vec3 maneMove, maneLie, maneOut;
  // uMane: how hard the air streams it 0..1, place in the stride 0..1, seconds, strength of the stride
  void mane(vec3 n) {
    vec3 back = vec3(-n.y, n.x, 0.), side = vec3(0., 0., 1.), d; float w = uMane.x, t = hair.x, r = hair.w; maneMove = vec3(0.);
    for (int i = 0; i < 4; i++) { float u = t * (float(i) + .5) / 4.;
      float beat = sin(6.2832 * (uMane.y - u * .42 + r * .10 - .15)), flick = sin(uMane.z * (9. + 5. * wild.x) - u * 5. + r * 40.) + .6 * sin(uMane.z * 17. - u * 8. + wild.x * 50.);
      float over = mix(min(.5 + 4.6 * u, 2.38 + (wild.x - .5) * .25), .10 + (r - .35) * 1.1 + wild.y * .15 + .55 * u, w) + uMane.w * (.38 * beat * u + .20 * flick * u * w);          // upright 0, fallen over the neck 3
      float flow = mix(.15, .50 + .55 * u + (wild.x - .5) * .5, w) - uMane.w * (.42 * beat * (.35 + u) + .16 * flick * u * w);
      d = (cos(over) * n + sin(over) * side) * cos(flow) + back * sin(flow); maneMove += d; }
    maneMove *= t * hair.z / 4.; maneMove += back * wild.z * t * t; maneLie = d; float a = (wild.x - .5) * 1.6; vec3 face = normalize(side * cos(a) + (n * .5 - back * .5) * sin(a)), wide = normalize(cross(d, face) + 1e-4);
    maneMove += wide * hair.y * (1. - .78 * t * t); maneOut = normalize(n * .8 + side * (wild.y * .5 + sin(over_side(t, w)) * .6)); maneMove *= uUnit; }
`.replace("sin(over_side(t, w))", "(1. - w) * 2.");
function maneMaterial(maps, mane, blow) {
  const m = new THREE.MeshStandardMaterial({ name: "new horse mane", map: maps.hair, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.42 }), u = { value: new THREE.Vector3(...mane) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { u_mane: u, uMane: blow, uUnit: blow.unit });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + MANE_SHAPE).replace("#include <beginnormal_vertex>", "mane(normal); vec3 objectNormal = maneOut;")
      .replace("#include <begin_vertex>", "vec3 transformed = position + maneMove; vAlong = hair.x;").replace("#include <skinnormal_vertex>", "#include <skinnormal_vertex>\n vLie = normalMatrix * (skinMatrix * vec4(maneLie, 0.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 u_mane; varying vec3 vLie; varying float vAlong;").replace("#include <lights_physical_pars_fragment>", litAsHair())
      .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0") + "\nhairT = normalize(vLie);")
      .replace("#include <map_fragment>", "vec4 hairTex=texture2D(map,vMapUv); vec2 hp=fwidth(vMapUv)*vec2(textureSize(map,0)); float hl=max(0.,log2(max(hp.x,hp.y))); diffuseColor.a*=hairTex.a*(1.+.22*hl)*(1.-smoothstep(.3,1.,vAlong)*(.95-.6*clamp(hairTex.r/.0085,0.,1.5))); hairK=clamp(hairTex.r/.0085-1.,-1.,2.); diffuseColor.rgb=u_mane*clamp(hairTex.r/.0085,.4,2.2)*mix(.45,.85,vAlong);")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor=diffuseColor.rgb*.5+.004;material.specularF90=.15;");
  };
  m.customProgramCacheKey = () => "horse-new-mane" + JSON.stringify(LOOK); return m;
}

// ---------- number cloths ----------
// A colour for every number, as used on racecourses in many countries, so no two of the first twenty are alike: [cloth, number]
export const CLOTHS = [["#c4161c", "#fff"], ["#f4f2ec", "#111"], ["#1747a6", "#fff"], ["#f2cf1d", "#111"], ["#0b7a3b", "#fff"], ["#16171a", "#f2cf1d"], ["#ee6a12", "#111"], ["#f29bbb", "#111"], ["#2fb7c4", "#111"], ["#5a2a86", "#fff"],
  ["#8f959b", "#c4161c"], ["#9bd02c", "#111"], ["#5f3a1e", "#fff"], ["#7a1230", "#f2cf1d"], ["#c9b583", "#111"], ["#8fc3ea", "#c4161c"], ["#14244d", "#fff"], ["#1d4d33", "#f2cf1d"], ["#2b3a8c", "#c9b583"], ["#d0269a", "#f2cf1d"]];
function clothTexture(number, flip) {
  const [cloth, ink] = CLOTHS[(number - 1) % CLOTHS.length], c = document.createElement("canvas"); c.width = 256; c.height = 128;
  const x = c.getContext("2d"), s = String(number); x.fillStyle = cloth; x.fillRect(0, 0, 256, 128); x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `700 72px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
  for (const u of [0.365, 0.635]) { x.save(); x.translate(u * 256, 63); x.scale((flip ? -1 : 1) * (s.length > 1 ? 0.62 : 0.85), 1); x.fillText(s, 0, 0); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.name = "cloth-" + number; return t;
}

// ---------- materials ----------
const MARKS_AT = `vec3 marksAt(vec2 uv){ivec2 z=textureSize(tMark,0)-1;vec2 p=uv*vec2(z+1)-.5;ivec2 i=ivec2(floor(p));vec2 f=fract(p);
  vec3 a=texelFetch(tMark,clamp(i,ivec2(0),z),0).rgb,b=texelFetch(tMark,clamp(i+ivec2(1,0),ivec2(0),z),0).rgb,c=texelFetch(tMark,clamp(i+ivec2(0,1),ivec2(0),z),0).rgb,d=texelFetch(tMark,clamp(i+1,ivec2(0),z),0).rgb;
  vec2 s=max(max(a.xy,b.xy),max(c.xy,d.xy))-min(min(a.xy,b.xy),min(c.xy,d.xy));
  return max(s.x,s.y)>.06?(f.y<.5?(f.x<.5?a:b):(f.x<.5?c:d)):mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}\n`;
// the day's gloss, as on the v2 horse (horse-v2.js -> GLOSS): sky along the top line, grass underneath
const gloss = (hide, hair = false) => !GLOSS ? "#include <opaque_fragment>" : `{
  vec3 gN = inverseTransformDirection(normalize(normal), viewMatrix), gV = inverseTransformDirection(normalize(vViewPosition), viewMatrix), gR = reflect(-gV, gN); float nv = clamp(dot(gN, gV), 0.0, 1.0);
  vec3 sky = mix(vec3(0.03, 0.045, 0.015), vec3(0.62, 0.76, 0.95), smoothstep(0.25, 0.85, gR.y)); float body = smoothstep(-0.55, 0.75, gN.y);
  float dim = mix(1.0, mix(0.46, 1.0, body), ${(GLOSS * hide).toFixed(2)}); outgoingLight *= dim; reflectedLight.directDiffuse *= dim;      // (the sun's share is dimmed with it: in the stand's shade uplift.js takes that share back out)
  outgoingLight += sky * ${hair ? `mix(vec3(0.35), diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 0.02), 0.62) * clamp(1.0 + 0.5 * hairK, 0.3, 1.9) * ${num("sky")} *` : ""} (0.05 + 0.26 * pow(1.0 - nv, 4.0)) * mix(0.35, 1.0, body) * ${(GLOSS * hide).toFixed(2)}; }
  #include <opaque_fragment>`;
const RELIEF = THREE.ShaderChunk.normal_fragment_maps.replace("mapN.xy *= normalScale;", "mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale;");
const TEXT = RECIPE.body.replaceAll("vUv", "vMapUv").replaceAll("tCoat", "map").replace("texture2D(tMark,vMapUv).rgb", "marksAt(vMapUv)");

function coatMaterial(maps, name, marks, joints) {
  const c = RECIPE.coats[name], U = { tMark: { value: maps.marks }, tReg: { value: maps.regions }, tStrand: { value: maps.strands } };
  for (const [k, v] of Object.entries({ ...RECIPE.cols, ...c.cols })) U["u_" + k] = { value: new THREE.Vector3(...v) };
  for (const [k, v] of Object.entries({ ...RECIPE.vals, ...c.vals, approved: 0, ...marks })) U["u_" + k] = { value: v };
  const m = new THREE.MeshStandardMaterial({ name: "new horse coat", map: maps.coat, normalMap: maps.relief, roughness: 0.52, metalness: 0, side: THREE.DoubleSide }); m.normalScale.setScalar(LOOK.relief);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); withShapes(s, joints, false);
    s.vertexShader = s.vertexShader.replace("#include <common>", "attribute vec4 hairLie; varying vec3 vLie;\n#include <common>").replace("#include <skinnormal_vertex>", "#include <skinnormal_vertex>\n vLie = normalMatrix * (skinMatrix * vec4(hairLie.xyz, 0.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tMark,tReg,tStrand;varying vec3 vLie;float coatWhite;\n" + RECIPE.uniforms + MARKS_AT).replace("#include <lights_physical_pars_fragment>", litAsHair())
      .replace("#include <map_fragment>", `vec3 coatOut;{${TEXT}}\nhairK=(texture2D(tStrand,vMapUv).r-.5)*6.5;diffuseColor.rgb=coatOut*mix(1.,texture2D(normalMap,vNormalMapUv).b,.6)*exp(hairK*${num("tone")});`)
      .replace("#include <normal_fragment_maps>", RELIEF + "\nhairT = normalize(vLie);").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor=diffuseColor.rgb*.35+.008;").replace("#include <opaque_fragment>", gloss(1, true));
  };
  m.customProgramCacheKey = () => "horse-new-coat" + GLOSS + JSON.stringify(LOOK); return m;
}
function coatShadow(joints) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => withShapes(s, joints, true); m.customProgramCacheKey = () => "horse-new-shadow"; return m;
}
function hairMaterial(maps, mane) {
  const u = { value: new THREE.Vector3(...mane) }, m = new THREE.MeshStandardMaterial({ name: "new horse hair", map: maps.hair, alphaTest: 0.5, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.u_mane = u;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 u_mane;")
      .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"))
      .replace("#include <map_fragment>", "vec4 hairTex=texture2D(map,vMapUv);diffuseColor.a*=hairTex.a;diffuseColor.rgb=u_mane*clamp(hairTex.r/.0085,.35,2.2)*.76;").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularColor=diffuseColor.rgb*.5+.005;material.specularF90=.25;");
  };
  m.customProgramCacheKey = () => "horse-new-hair"; return m;
}
function tackMaterial(maps, cloth) {       // the tack's blue trim takes the cloth's colour
  const u = { value: new THREE.Color(cloth) }, m = new THREE.MeshStandardMaterial({ name: "new horse tack", map: maps.tack, roughnessMap: maps.shine, metalnessMap: maps.shine, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.clothCol = u;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 clothCol;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n{ vec3 t = diffuseColor.rgb; float blue = smoothstep(0.35, 0.7, (t.b - max(t.r, t.g)) / max(t.b, 0.02)) * smoothstep(0.03, 0.1, t.b); diffuseColor.rgb = mix(t, clothCol * clamp(t.b / 0.26, 0.4, 1.2), blue); }");
  };
  m.customProgramCacheKey = () => "horse-new-tack"; return m;
}

// ---------- one runner ----------
function seeded(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const NAMES = ["near", "mid", "far"], BALL = new THREE.Sphere(new THREE.Vector3(0.3, 1.1, 0), 2.4);
export function makeRunner(proto, { coat, silk = null, texLoader = null, seed = 1, castShadow = true, number = 0, look = null }) {
  const own = seeded((look == null ? seed : look) + 101), rnd = seeded(seed + 17), { maps } = proto;
  const obj = SkeletonUtils.clone(proto.gltf.scene), size = 0.965 + own() * 0.07, width = 0.97 + own() * 0.06, flip = own() < 0.4;      // two in five are mirrored: they lead with the other leg
  obj.scale.set(size, size, size * width * (flip ? -1 : 1));
  const { kind, name } = coatName(coat, own()), mane = RECIPE.coats[name].mane, n = Math.max(1, number || seed), [cloth] = CLOTHS[(n - 1) % CLOTHS.length];
  const joints = { tShapes: { value: null }, uShapes: { value: new Array(SHAPES).fill(0) } }, shadow = coatShadow(joints);
  const mats = { "Horse coat light": coatMaterial(maps, name, markings(kind, own), joints), "Horse hair": hairMaterial(maps, mane), "Tail core": new THREE.MeshStandardMaterial({ name: "new horse tail", color: new THREE.Color(mane[0] * 0.47, mane[1] * 0.47, mane[2] * 0.47), roughness: 0.6, side: THREE.DoubleSide }),
    Gear: tackMaterial(maps, cloth), "Number cloth front": new THREE.MeshStandardMaterial({ name: "new horse cloth", map: clothTexture(n, flip), roughness: 0.72, metalness: 0, side: THREE.DoubleSide }) };
  const blow = { value: new THREE.Vector4(0, 0, rnd() * 20, 1), unit: { value: 1 } }; mats.Mane = maneMaterial(maps, mane, blow);
  let skeleton = null; const levels = NAMES.map((l) => obj.getObjectByName("Level_" + l) || null);
  obj.traverse((o) => { if (!o.isSkinnedMesh) return; skeleton ??= o.skeleton; o.skeleton = skeleton; o.material = mats[o.material.name]; o.castShadow = castShadow; o.receiveShadow = true; o.boundingSphere = BALL; o.frustumCulled = false; if (o.userData.mane) { o.castShadow = false; blow.unit.value = o.geometry.userData.unit; } if (o.geometry.userData.shapes) o.customDepthMaterial = shadow; });
  const coats = levels.map((L) => { let c = null; if (L) L.traverse((o) => { if (o.geometry && o.geometry.userData.shapes) c = o; }); return c; });
  const mixer = new THREE.AnimationMixer(obj), actions = {};
  for (const [k, c] of Object.entries(proto.clips)) { const a = actions[k] = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); }
  let rider = null, strides = { early: 0, ask: 0, finish: 0, whip: 0, look: 0, salute: 0 };
  if (proto.jock && silk && texLoader) {
    if (!proto.seat) { const o = SkeletonUtils.clone(proto.gltf.scene), m = new THREE.AnimationMixer(o), a = {}; for (const [k, c] of Object.entries(proto.clips)) { a[k] = m.clipAction(c); a[k].play(); } proto.seat = seat(proto.jock, o, m, a, [...Object.keys(STRIDE), "mean", "Walk", STAND]); }
    rider = makeJockey(proto.jock, proto.seat, proto.jock.maps, { obj, silk, load: texLoader, flip, rnd: seeded(seed + 53), castShadow });
  }
  const gaitNow = () => { const g = {}; for (const k in actions) g[k] = actions[k].getEffectiveWeight(); return g; };
  // how he rides: quiet, push, drive, and the whip for two strides in every four to six, driving between
  const R = { e: 0, whip: 0, gate: 0, rest: Math.floor(rnd() * 3), hit: false, up: 0, salute: 0, glance: 0, side: false, next: 4 + rnd() * 12 };
  const nextStride = () => { for (const k in strides) strides[k]++; if (R.hit) { if (strides.whip >= 2) { R.hit = false; R.rest = 2 + Math.floor(rnd() * 3); } } else if (R.whip > 0.3 && --R.rest <= 0) { R.hit = true; strides.whip = 0; } if (R.side && strides.look >= 3) { R.side = false; R.next = 6 + rnd() * 14; } };
  const ridden = (dt, v, eff, step, ease, extra) => {
    R.e += (clamp(eff, 0, 3) - R.e) * Math.min(1, dt * 2.5); const e = R.e, near = (a, b, s) => a + (b - a) * Math.min(1, dt * s), run = sm(v, 1, 6); R.whip = clamp(e - 2, 0, 1); R.gate = near(R.gate, R.hit ? 1 : 0, 8); R.up = near(R.up, ease * run, 1.8); R.salute = near(R.salute, extra && extra.salute && run > 0.5 ? 1 : 0, 2.6); if (R.salute < 0.02) strides.salute = 0;
    R.next -= step; if (!R.side && R.next < 0 && e < 0.5 && run > 0.9 && R.up < 0.1) { R.side = true; strides.look = 0; } R.glance = near(R.glance, R.side && e < 1 ? 1 : 0, 9);
    const w = { early: Math.max(0, 1 - e), ask: Math.max(0, 1 - Math.abs(e - 1)), finish: clamp(e - 1, 0, 1), whip: 0, look: 0, salute: 0 }; w.whip = w.finish * (R.whip > 0.02 || R.hit ? R.gate : 0); w.finish -= w.whip; w.look = w.early * R.glance; w.early -= w.look; if (R.up > 0) { const k = 1 - R.up; w.early += (w.ask + w.finish + w.whip) * R.up; w.ask *= k; w.finish *= k; w.whip *= k; } if (R.salute > 0.01) { for (const k in w) w[k] *= 1 - R.salute; w.salute = R.salute; } return w;
  };
  const cadence = 0.985 + own() * 0.03, GAITS = Object.keys(STRIDE), _v = new THREE.Vector3();
  let phase = rnd(), walk = rnd(), idle = rnd() * 20, effort = 0, level = 1, now = strideFor(0, 0);
  const setLevel = (k) => { level = k; if (rider) rider.setLevel(k); const shown = levels[k] || levels[1]; for (const L of levels) if (L) L.visible = L === shown; const c = coats[levels.indexOf(shown)]; if (c) { joints.tShapes.value = c.geometry.userData.shapes; joints.uShapes.value = c.morphTargetInfluences; } };
  setLevel(1);
  const pose = () => { for (const k of GAITS) actions[k].time = phase * actions[k].getClip().duration; actions.Walk.time = walk * actions.Walk.getClip().duration; actions[STAND].time = idle % actions[STAND].getClip().duration; if (rider) rider.before(); mixer.update(0); };
  return {
    obj, mixer, actions, rider, kind: "new", life: { size, flip, coat: name }, look: { cadence },
    get level() { return level; }, get stride() { return now; }, get phase() { return phase; },
    setTime(t) { phase = (((t / 0.48) % 1) + 1) % 1; },
    // the same call as the v2 horse: speed m/s, effort 0..3, step = seconds of the race gone by, extra.tire 0..1
    update(dt, v, eff, camera, step = dt, ease = 0, extra) {
      effort += (Math.min(3, eff) - effort) * Math.min(1, dt * 1.3);            // the horse answers its rider a beat later
      const e = clamp(effort, 0, 3), slow = 1 - sm(v, 0.3, 4.5), still = 1 - sm(v, 0.1, 0.8);
      now = strideFor(v, e, (extra && extra.tire) || 0, size);
      for (const k of GAITS) actions[k].setEffectiveWeight(now.w[k] * now.reach * (1 - slow));
      actions.mean.setEffectiveWeight((1 - now.reach) * (1 - slow)); actions.Walk.setEffectiveWeight(slow * (1 - still)); actions[STAND].setEffectiveWeight(slow * still);
      const was = phase; phase = (phase + step * Math.min(3, now.rate)) % 1; if (phase < was) nextStride(); blow.value.set(sm(v, 2.5, 13), phase, (blow.value.z + step) % 1000, sm(v, 1, 9)); walk = (walk + step * Math.min(1.5, v / (WALK * size * 1.1333)) * cadence) % 1; idle += step;
      pose(); if (rider) rider.pose(ridden(dt, v, eff, step, ease, extra), phase, strides, gaitNow(), R.up);
      if (camera) { const f = this.screenFrac(camera), want = f > (level === 0 ? 0.17 : 0.21) ? 0 : f < (level === 2 ? 0.075 : 0.06) ? 2 : 1; if (want !== level) setLevel(want); }
    },
    hold(p, v = 16, eff = 0, tire = 0, ride = null, up = 0) { effort = eff; now = strideFor(v, eff, tire, size); for (const k in actions) actions[k].setEffectiveWeight(now.w[k] || 0); phase = p; blow.value.set(sm(v, 2.5, 13), p, p * 0.45, sm(v, 1, 9)); pose(); if (rider) { const k = Math.min(1, eff), d = clamp(eff - 1, 0, 1), m = ride ? { [ride[0]]: 1 } : { early: 1 - k, ask: k * (1 - d), finish: d }; rider.pose(m, p, ride ? { [ride[0]]: ride[1] || 0 } : {}, gaitNow(), up); } },      // checking aid: one moment of the stride
    screenFrac(camera) { obj.getWorldPosition(_v); return 2.0 / (2 * Math.max(0.1, _v.distanceTo(camera.position)) * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)); },
    setLevel,
  };
}

export function chooseLevels(list, camera, { close = 4, far = 0.06 } = {}) {
  const sized = list.map((r, i) => [r.screenFrac(camera), i]).sort((a, b) => b[0] - a[0]); close = Math.min(close, 2);      // (the close version is heavier than v2's: two at most)
  sized.forEach(([f, i], k) => {
    const r = list[i], cur = r.level; let lv = f < (cur === 2 ? far * 1.25 : far) ? 2 : 1;
    if (k < close && f > (cur === 0 ? 0.17 : 0.21)) lv = 0;
    if (lv !== cur) r.setLevel(lv);
  });
}
