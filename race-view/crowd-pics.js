// The far crowd as pictures of the real racegoers (28 Dec 2026; the owner, of the opening shot on his phone: "The crowd in that opening shot in
// particular looks really poor", "still not clean", "a bit laggy"). Far-off people had been drawn as simple turned pegs, thousands of them, their
// lists sent to the graphics card again every time the camera moved. Now each full racegoer (the ones seen close up) is photographed once, as the
// view opens, from twelve sides and two heights, into two pictures: which cloth is where, and which way it faces. Everyone further off than a few
// yards is one flat card carrying the right view, dressed in their own colours and lit by the same sun. One draw, nothing sent per frame, and
// because pictures average themselves as they shrink, a far crowd is a crowd and not a crackle of dots.
import * as THREE from "three";
const YAWS = 12, PITCH = [7, 30].map((d) => d * Math.PI / 180), TW = 64, TH = 128, COLS = 36;
export const FROM = 0.115, from = (c) => (c.fov < 26 ? 0.24 : FROM);      // (a person this share of the picture's height, or less, is a card)
const S = { cards: null, taken: false, figs: [], uniforms: null };
const f2 = (v) => v.toFixed(5);

// figs: [{ geo (the near figure, with aPart), n, mats, cols, cells, yaws, frock }]
export function build({ figs, scene, look, crowdU, atlasOnly }) {
  const T = figs.length * YAWS * 2, rows = Math.ceil(T / COLS), n = figs.reduce((a, F) => a + F.n, 0);
  const mk = () => { const r = new THREE.WebGLRenderTarget(TW * COLS, TH * rows, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); r.texture.colorSpace = THREE.NoColorSpace; return r; };
  S.rt = [mk(), mk()]; S.figs = figs.map((F, i) => {
    const P = F.geo.attributes.position; let R = 0, y1 = 0; for (let v = 0; v < P.count; v++) { R = Math.max(R, Math.hypot(P.getX(v), P.getZ(v))); y1 = Math.max(y1, P.getY(v)); }
    const H = Math.max(y1 * Math.cos(PITCH[0]) + 2 * R * Math.sin(PITCH[1]) + 0.06, 4 * R * 1.03);      // the card's height in metres; it is half as wide
    return { ...F, H, mid: y1 / 2, first: i * YAWS * 2 };
  });
  S.rows = rows;
  // ---- everyone, once ----
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  const A = { aAt: 4, aSz: 4, aCell: 4, aFg: 4, aK0: 4, aK1: 4, aK2: 4, aK3: 4, aK4: 4, aO0: 3, aO1: 3 }, B = {}; for (const k in A) B[k] = new Float32Array(A[k] * n);
  let o = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), z = new THREE.Vector3();
  for (const F of S.figs) for (const c of F.cells) for (let k = 0; k < c.count; k++, o++) {
    const i = c.start + k; m.fromArray(F.mats, 16 * i); m.decompose(p, q, s); z.set(0, 0, 1).applyQuaternion(q);
    const C = (j) => F.cols[j].subarray(3 * i, 3 * i + 3), M = F.cols[7] ? C(7) : [0, 0, 0];
    B.aAt.set([p.x, p.y, p.z, Math.atan2(z.x, z.z)], 4 * o); B.aSz.set([s.x, s.y, k / c.count, F.frock ? 1 : 0], 4 * o); B.aCell.set([c.sphere.center.x, c.sphere.center.y, c.sphere.center.z, c.sphere.radius], 4 * o); B.aFg.set([F.first, F.H, F.mid, M[2]], 4 * o);
    B.aK0.set([...C(0), M[0]], 4 * o); B.aK1.set([...C(1), M[1]], 4 * o); for (let j = 2; j < 5; j++) B["aK" + j].set([...C(j), 0], 4 * o);
    B.aO0.set(F.cols[5] ? C(5) : [1e4, 0, 1e4], 3 * o); B.aO1.set(F.cols[6] ? C(6) : [1e4, 0, 1e4], 3 * o);
  }
  for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(B[k], A[k]));
  const u = { ...look.U, ...crowdU, pA: { value: S.rt[0].texture }, pB: { value: S.rt[1].texture }, eye0: { value: new THREE.Vector4(0, 0, 0, 1) }, eye1: { value: new THREE.Vector4(0, 0, 0, 0) }, nearM: { value: 11 }, share: { value: 1 }, dots: { value: 1000 } };
  S.uniforms = u;
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, toneMapped: true, vertexShader: `
    attribute vec4 aAt, aSz, aCell, aFg, aK0, aK1, aK2, aK3, aK4; attribute vec3 aO0, aO1;
    uniform vec4 eye0, eye1; uniform float nearM, share, dots, uTime; uniform vec2 uLeader, uPack; uniform sampler2D upSh1, upSh2, upNoise; uniform mat4 upShM1, upShM2; uniform vec4 upShT; uniform vec3 upSun; uniform vec2 upOff; uniform float upTime, upCloudK, upCloudCover;
    varying vec4 vUv; varying vec3 vMix; varying vec3 vK0, vK1, vK2, vK3, vK4, vO0, vO1, vR, vU, vF, vP; varying vec4 vM; varying float vY, vSun, vD;
    // is this person drawn in full by either camera? (the same sum as updateCrowd's)
    bool full(vec4 e) { if (e.w <= 0.0) return false; float dc = distance(aCell.xyz, e.xyz); return dc < nearM || 0.9 / (max(dc - aCell.w, 1.0) * e.w) > ${f2(FROM)}; }
    float map(sampler2D m, mat4 M, vec3 p, float tx, float bias) { vec3 s = (M * vec4(p, 1.0)).xyz * 0.5 + 0.5; if (s.x < 0.006 || s.x > 0.994 || s.y < 0.006 || s.y > 0.994 || s.z > 1.0) return -1.0;
      float l = 0.0; for (int i = 0; i < 4; i++) l += smoothstep(-1.0, 1.0, (textureLod(m, s.xy + (vec2(float(i & 1), float(i >> 1)) - 0.5) * 2.0 * tx, 0.0).r - s.z + bias) / max(bias, 1e-5)); return l * 0.25; }
    vec4 tile(float k, vec2 c) { float col = mod(k, ${COLS}.0), row = floor((k + 0.5) / ${COLS}.0); return vec4((vec2(col, row) + c) / vec2(${COLS}.0, ${rows}.0), 0.0, 0.0); }
    void main() {
      if (aSz.z > share || full(eye0) || full(eye1)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec3 at = aAt.xyz; float seed = fract(sin(dot(at.xz, vec2(12.9898, 78.233))) * 43758.5453);
      float ex = smoothstep(75.0, 15.0, abs(at.x - uLeader.x)) * smoothstep(55.0, 18.0, abs(at.z - uLeader.y)) * step(0.2, seed);
      at.y += ex * step(0.35, seed) * 0.035 * pow(abs(sin(uTime * (5.0 + 2.5 * seed) + seed * 40.0)), 1.6);
      vec3 mid = at + vec3(0.0, aFg.z * aSz.y, 0.0), F = normalize(cameraPosition - mid), R = normalize(vec3(F.z, 0.0, -F.x)), U = cross(F, R);
      { vec4 q = projectionMatrix * viewMatrix * vec4(mid, 1.0); float m = 1.4 * aFg.y; if (q.w < 0.05 || abs(q.x) > q.w + m * projectionMatrix[0][0] || abs(q.y) > q.w + m * projectionMatrix[1][1]) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } }      // (out of the picture: no more sums)
      float el = asin(clamp(F.y, -1.0, 1.0)), hi = step(${f2((PITCH[0] + PITCH[1]) / 2)}, el);
      // which side of them we see; they turn a little to watch the horses
      float face = aAt.w, side = (atan(F.x, F.z) - face) / 6.2831853 * ${YAWS}.0, s0 = floor(side), fr = side - s0;
      vMix = vec3(smoothstep(0.32, 0.68, fr), 0.0, 0.0); vec2 c = position.xy * 0.5 + 0.5;
      float k0 = aFg.x + hi * ${YAWS}.0 + mod(s0 + ${YAWS * 8}.0, ${YAWS}.0), k1 = aFg.x + hi * ${YAWS}.0 + mod(s0 + ${YAWS * 8 + 1}.0, ${YAWS}.0); vUv = vec4(tile(k0, c).xy, tile(k1, c).xy);
      float hh = aFg.y * 0.5; vec3 w = mid + R * position.x * hh * 0.5 * aSz.x + U * position.y * hh * aSz.y;
      vY = (w.y - at.y) / aSz.y; vec3 axis = vec3(at.x, max(w.y, at.y), at.z) + F * 0.30; vP = vec3(w.x, w.y, w.z);
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); vec4 a = projectionMatrix * viewMatrix * vec4(axis, 1.0); gl_Position.z = a.z / a.w * gl_Position.w; vD = gl_Position.w;
      float per = dots * projectionMatrix[1][1] * 0.5 / max(gl_Position.w, 0.1) * aFg.y * aSz.y;      // how many dots tall the card is
      vMix.y = clamp(log2(${TH}.0 / max(per, 1.0)) - 0.35, 0.0, 4.2); vMix.z = seed;
      vK0 = aK0.rgb; vK1 = aK1.rgb; vK2 = aK2.rgb; vK3 = aK3.rgb; vK4 = aK4.rgb; vM = vec4(aK0.w, aK1.w, aFg.w, aSz.w); vO0 = aAt.xyz + aO0; vO1 = aAt.xyz + aO1; vR = R; vU = U; vF = F;
      vec3 sp = at + vec3(0.0, 1.2, 0.0) + upSun * 0.4; float v = map(upSh1, upShM1, sp, upShT.x, upShT.z); if (v < 0.0) { v = map(upSh2, upShM2, sp + upSun * 0.5, upShT.y, upShT.w); if (v < 0.0) v = 1.0; }
      vec2 cp = at.xz + upOff + upTime * vec2(4.6, 1.9); float cl = smoothstep(upCloudCover, upCloudCover + 0.11, textureLod(upNoise, cp / 1500.0, 0.0).r * 0.6 + textureLod(upNoise, cp / 620.0 + 0.31, 0.0).g * 0.4) * upCloudK; vSun = v * (1.0 - cl);
    }`,
  fragmentShader: `
    uniform sampler2D pA, pB; varying vec4 vUv; varying vec3 vMix; varying vec3 vK0, vK1, vK2, vK3, vK4, vO0, vO1, vR, vU, vF, vP; varying vec4 vM; varying float vY, vSun, vD;
    ${look.COMMON.replace("varying vec3 vUpP; varying vec3 vUpN; varying float vUpH;", "#define vUpP vP")}
    float nb(vec3 o) { vec2 a = normalize(upSun.xz), v = o.xz - vP.xz; float al = dot(v, a); if (al < 0.10 || al > 6.0) return 1.0; float la = abs(v.x * a.y - v.y * a.x), y = vP.y + al * upSun.y / length(upSun.xz) - (o.y - 1.80), s = 0.045 + 0.055 * al;
      float hw = y < 1.30 ? 0.22 : mix(0.22, 0.13, smoothstep(1.30, 1.50, y)); return 1.0 - (1.0 - smoothstep(hw - s, hw + s, la)) * (1.0 - smoothstep(1.80 - s, 1.80 + s, y)); }
    void main() {
      vec4 A = mix(textureLod(pA, vUv.xy, vMix.y), textureLod(pA, vUv.zw, vMix.y), vMix.x); if (A.a < 0.42) discard;
      vec4 B = mix(textureLod(pB, vUv.xy, vMix.y), textureLod(pB, vUv.zw, vMix.y), vMix.x); A.rgb /= A.a; B /= A.a;
      float skin = A.g, hat = A.b, cloth = A.r, frock = cloth * vM.w, y = vY + vM.z, rest = max(0.0, 1.0 - A.r - A.g - A.b - B.b - B.a);
      vec2 n2 = B.rg * 2.0 - 1.0; vec3 N = normalize(vR * n2.x + vU * n2.y + vF * sqrt(max(0.02, 1.0 - dot(n2, n2))));
      vec3 c0 = vK0, sk = vK1 * mix(vec3(1.18, 1.14, 1.12), vec3(0.70, 0.60, 0.53), smoothstep(0.10, 0.52, dot(vK1, UPLUM)));
      if (vM.y > 0.5) { float jk = floor(vM.y + 0.5); vec3 jc = jk < 1.5 ? vec3(0.76, 0.70, 0.59) : jk < 2.5 ? vec3(0.030, 0.042, 0.085) : jk < 3.5 ? vec3(0.018, 0.018, 0.021) : jk < 4.5 ? vec3(0.42, 0.36, 0.27) : jk < 5.5 ? c0 * 0.42 : mix(c0, vec3(0.80, 0.76, 0.68), 0.6); c0 = mix(c0, jc, smoothstep(0.96, 1.03, y)); }
      vec3 c = c0 * cloth + sk * skin + vK2 * hat + vK3 * B.b + vec3(0.98, 0.96, 0.92) * B.a + vK4 * rest;
      float lm = dot(c, UPLUM); c *= mix(1.0, 0.79, (cloth + hat) * smoothstep(0.42, 0.85, lm));
      ${look.hemmed.replace("vSfM.x", "vM.x").replace("vUpO.y + vSfM.z", "vY + vM.z")}
      float sfN = min(nb(vO0), nb(vO1)), V = vSun * sfN, nl = max(dot(N, upSun), 0.0);
      vec3 amb = mix(upAmbGnd, upAmbSky, N.y * 0.5 + 0.5), dl = upSunCol * nl * V, L = dl + amb; float D = dot(dl, UPLUM), I = dot(amb, UPLUM); vec3 col = c * L * mix(upShadeTint, upLitTint, smoothstep(0.08, 0.5, D / (D + I + 1e-4)));
      float rim = pow(1.0 - clamp(dot(N, vF), 0.0, 1.0), 3.0) * smoothstep(-0.35, 0.45, dot(N, upSun)) * V; col += c * upSunCol * rim * upRim * 0.62;
      col *= mix(0.7, 1.06, smoothstep(0.0, 1.55, vY)); float far = smoothstep(70.0, 330.0, vD); col = mix(col, vec3(dot(col, UPLUM)) * vec3(1.0, 0.985, 0.97), 0.4 * far);
      { float sV = vSun * mix(1.0, sfN, 0.35), sh = 1.0 - smoothstep(0.0, 0.30, dot(N, upSun)) * sV, up = smoothstep(0.1, 1.2, vY), form = 1.0 + 0.42 * dot(N, normalize(vec3(upSun.x, 0.35, -upSun.z))); col *= mix(1.0, form, sh);
        col *= mix(vec3(1.0), vec3(1.20, 1.05, 0.86), sh); col += c * vec3(0.30, 0.245, 0.155) * sh * mix(0.25, 1.0, sV) * (0.75 - 0.35 * N.y) * form * mix(0.45, 1.0, up) * ${f2(look.bounce)};
        float bk = pow(max(dot(-vF, normalize(upSun * vec3(1.0, 0.4, 1.0))), 0.0), 2.0) * smoothstep(0.10, -0.55, dot(N, upSun)) * sV; col += (mix(pow(c, vec3(1.5)), vec3(0.20, 0.075, 0.04), skin)) * upSunCol * bk * (frock + 0.9 * hat + 0.45 * skin) * 0.55; }
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb = upHazed(gl_FragColor.rgb, vD);
    }` });
  S.cards = new THREE.Mesh(g, mat); S.cards.name = "crowd_pictures"; S.cards.frustumCulled = false; S.cards.visible = false; scene.add(S.cards);
  return S.cards;
}

// ---- the photographs: every figure, every side, in two drawings (which cloth is where; which way it faces) ----
export function take(renderer) {
  if (S.taken || !S.cards) return; S.taken = true;
  const sc = new THREE.Scene(), cam = new THREE.Camera(), was = renderer.getRenderTarget(), auto = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
  const mats = [0, 1].map((w) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { fig: { value: new THREE.Vector4() } }, uniformsNeedUpdate: true, vertexShader: `
    attribute float aPart, aK; attribute vec3 normal2; uniform vec4 fig, at; varying vec3 vN; varying float vPt;
    void main() { float yw = mod(aK, ${YAWS}.0) * ${f2(2 * Math.PI / YAWS)}, el = aK < ${YAWS}.0 ? ${f2(PITCH[0])} : ${f2(PITCH[1])}; vec3 F = vec3(sin(yw) * cos(el), sin(el), cos(yw) * cos(el)), R = vec3(cos(yw), 0.0, -sin(yw)), U = cross(F, R);
      vec3 p = position - vec3(0.0, fig.z, 0.0); vec2 c = vec2(dot(p, R) / (fig.y * 0.25), dot(p, U) / (fig.y * 0.5)); float k = fig.x + aK, cl = mod(k, ${COLS}.0), rw = floor((k + 0.5) / ${COLS}.0);
      gl_Position = vec4(((vec2(cl, rw) + c * 0.5 + 0.5 - at.xy) / at.zw) * 2.0 - 1.0, -dot(p, F) / 3.0, 1.0); vN = vec3(dot(normal, R), dot(normal, U), dot(normal, F)); vPt = aPart; }`,
    fragmentShader: `varying vec3 vN; varying float vPt; void main() { float p = floor(vPt + 0.4); vec3 n = normalize(vN); if (n.z < 0.0) n = -n; float w0 = p < 0.5 || p > 10.5 ? 1.0 : p > 8.5 && p < 9.5 ? 0.72 : 0.0, w1 = p > 0.5 && p < 1.5 ? 1.0 : p > 9.5 && p < 10.5 ? 0.55 : 0.0, w2 = p > 1.5 && p < 2.5 ? 1.0 : 0.0, w3 = p > 2.5 && p < 3.5 ? 1.0 : 0.0, k = p > 4.5 && p < 5.5 ? 0.80 : p > 6.5 && p < 7.5 ? 0.17 : p > 7.5 && p < 8.5 ? 0.57 : 0.0;
      gl_FragColor = ${w ? "vec4(n.xy * 0.5 + 0.5, w3, k)" : "vec4(w0, w1, w2, 1.0)"}; }` }));
  const ks = new Float32Array(YAWS * 2).map((_, i) => i), geos = S.figs.map((F) => { const g = new THREE.InstancedBufferGeometry(); g.index = F.geo.index; for (const a of ["position", "normal", "aPart"]) g.setAttribute(a, F.geo.attributes[a]); g.setAttribute("aK", new THREE.InstancedBufferAttribute(ks, 1)); g.instanceCount = YAWS * 2; return g; });
  renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
  // Half a row at a time on one small sheet, twice the size, then shrunk into its place. (28 Dec: drawn whole, with four looks at every edge, the working
  // surfaces came to 400 MB that were never given back, and his iPhone closed the page)
  const at = { value: new THREE.Vector4(0, 0, COLS / 2, 1) }, sheet = new THREE.WebGLRenderTarget(TW * COLS, TH * 2, { depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); sheet.texture.colorSpace = THREE.NoColorSpace;
  const put = new THREE.ShaderMaterial({ uniforms: { t: { value: sheet.texture } }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: "uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D(t, vUv); }" }), sq = new THREE.Scene(), qm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), put); qm.frustumCulled = false; sq.add(qm);
  for (const w of [0, 1]) {
    const rt = S.rt[w], made = S.figs.map((F, i) => { const mt = mats[w].clone(); mt.uniforms = { fig: { value: new THREE.Vector4(F.first, F.H, F.mid, 0) }, at }; const me = new THREE.Mesh(geos[i], mt); me.frustumCulled = false; sc.add(me); return me; });
    for (let y = 0; y < S.rows; y++) for (const x of [0, COLS / 2]) { const a = y * COLS + x, b = a + COLS / 2, last = y === S.rows - 1 && x > 0; at.value.set(x, y, COLS / 2, 1);
      made.forEach((me, i) => { const f = S.figs[i].first; me.visible = f < b && f + YAWS * 2 > a; });
      renderer.setRenderTarget(sheet); renderer.clear(); renderer.render(sc, cam);
      rt.texture.generateMipmaps = last; rt.viewport.set(x * TW, y * TH, TW * COLS / 2, TH); renderer.setRenderTarget(rt); renderer.render(sq, cam); }
    rt.viewport.set(0, 0, rt.width, rt.height); for (const me of made) { sc.remove(me); me.material.dispose(); } }
  sheet.dispose(); put.dispose(); mats.forEach((m) => m.dispose());
  renderer.setRenderTarget(was); renderer.setClearColor(col, al); renderer.autoClear = auto;
  S.cards.visible = true;
}
export function frame(cam, cam2, nearM, share, dots) {
  if (!S.uniforms) return; const u = S.uniforms, t = (c) => Math.tan(THREE.MathUtils.degToRad(c.fov) / 2) * from(c) / FROM;      // (a long lens sweeps over the heads of thousands just under its picture: they stay cards)
  u.eye0.value.set(cam.position.x, cam.position.y, cam.position.z, t(cam)); if (cam2) u.eye1.value.set(cam2.position.x, cam2.position.y, cam2.position.z, t(cam2)); else u.eye1.value.w = 0; u.nearM.value = nearM; u.share.value = share; u.dots.value = dots;
}
export const sheet = () => S.rt;
