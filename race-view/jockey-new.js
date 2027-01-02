// The new jockey, for the new horse only (?horse=new). Made from the jockey Trevor approved on 1 January 2027: three versions
// (12,000, 4,100 and 1,500 triangles), one pair of pictures, one material, and his own six movements.
//
// He is not stuck to the horse. His body keeps its own steady line, as in the approved movements, while the horse works under
// him; then his feet are put in the irons and his hands on the reins, and his knees, hips, elbows and shoulders take up the
// difference. So he fits every gallop, the walk and standing still. Only joints move: his limbs never change length.
import * as THREE from "three";

const SHEET = 1024, BASE = "assets/model-new/", clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
// (the same spread of skin tones as the v2 jockeys)
const SKIN = [[1.22, 1.17, 1.12], [1.1, 1.06, 1.03], [1, 1, 1], [1, 1, 1], [0.84, 0.78, 0.72], [0.6, 0.53, 0.46], [0.4, 0.34, 0.28]];
const LOCK = ["Saddle", "Iron left", "Iron right", "LeftFoot", "LeftToeBase", "RightFoot", "RightToeBase"];
const LIMBS = [["LeftArm", "LeftForeArm", "LeftHand"], ["RightArm", "RightForeArm", "RightHand"], ["LeftUpLeg", "LeftLeg", "LeftFoot"], ["RightUpLeg", "RightLeg", "RightFoot"]];
const CARRIED = { LeftArm: ["Helper 04"], RightArm: ["Helper 09"], LeftHand: ["Whip", "Helper 02", "Helper 05"] };       // what goes along with each joint
// The reins run taut from the bit to his hands, as on the approved pair: how far along each joint is, how much it sags, how far out it lies
const REIN = { 8: [0.982, -0.001, 0.04], 7: [0.857, -0.017, 0.12], 6: [0.714, -0.022, 0.15], 5: [0.58, -0.03, 0.16], 4: [0.4375, -0.026, 0.12], 3: [0.295, -0.022, 0.07], 2: [0.152, -0.017, 0.06] };
const REINS = ["hold", "left 8", "left 7", "left 6", "left 5", "left 4", "left 3", "left 2", "right 8", "right 7", "right 6", "right 5", "right 4", "right 3", "right 2"].map((n) => [("Gear rein " + n).replace(/ /g, "_"), n === "hold" ? [1, 0, 0] : REIN[n.slice(-1)].map((x, i) => (i === 2 && n[0] === "l" ? -x : x)), n[0] === "r" ? 1 : 0]);

export async function loadJockey(small) {
  const r = await fetch(BASE + "jockey.bin"); if (!r.ok) throw new Error("jockey " + r.status);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const TYPES = { float32: Float32Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, int16: Int16Array }, arr = ([o, size, type]) => new TYPES[type](buf, 4 + n + o, size);
  const levels = ["near", "mid", "far"].map((k) => {
    if (small && k === "near") return null;
    const L = head.levels[k], g = new THREE.BufferGeometry(), set = (name, a, s, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
    set("position", arr(L.position), 3); set("normal", arr(L.normal), 3, true); set("uv", arr(L.uv), 2, true); set("skinIndex", arr(L.skinIndex), 4); set("skinWeight", arr(L.skinWeight), 4, true); set("silk", arr(L.silk), 1, true);
    set("silkUv", arr(L.silkUv), 2, true); g.setIndex(new THREE.BufferAttribute(arr(L.index), 1)); return g;
  });
  // his cloth's own sheet: for each dot of it, the place in a set of colours that belongs there (13-bit steps along each row; 0 is bare)
  const rs = await fetch(BASE + "jockey-silks.bin"); if (!rs.ok) throw new Error("jockey silks " + rs.status);
  const d = new Uint8Array(await new Response(rs.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), N2 = SHEET * SHEET, map = new Uint16Array(N2 * 2);
  for (let c = 0; c < 2; c++) for (let y = 0, i = 0, o = c * 2 * N2; y < SHEET; y++) for (let x = 0, v = 0; x < SHEET; x++, i++) { v = (v + d[o + i] + (d[o + N2 + i] << 8)) & 65535; map[i * 2 + c] = v; }
  const order = head.order, nj = order.length - 3, at = Object.fromEntries(order.map((n, i) => [n, i])), moves = {}, A = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Vector3(), CQ = new THREE.Quaternion();
  for (const [k, m] of Object.entries(head.moves)) {
    const p = arr(m.p), q = Float32Array.from(arr(m.q), (x) => x / 32767), all = order.length, M = moves[k] = { frames: m.frames, strides: m.strides, all, p, q, free: arr(m.free), lp: new Float32Array(m.frames * LOCK.length * 3), lq: new Float32Array(m.frames * LOCK.length * 4), hands: new Float32Array(m.frames * 12), hold: new Float32Array(m.frames * 3) };
    for (let f = 0; f < m.frames; f++) {
      const rel = (b, c) => { C.fromArray(p, (f * all + c) * 3); CQ.fromArray(q, (f * all + c) * 4).normalize().invert(); A.fromArray(p, (f * all + b) * 3).sub(C).applyQuaternion(CQ); Q.fromArray(q, (f * all + b) * 4).normalize().premultiply(CQ); };
      LOCK.forEach((n, i) => { rel(at[n], nj); A.toArray(M.lp, (f * LOCK.length + i) * 3); Q.toArray(M.lq, (f * LOCK.length + i) * 4); });
      ["LeftHand", "RightHand"].forEach((n, i) => { rel(at[n], nj); A.toArray(M.hands, f * 12 + i * 6); rel(at[n], nj + 1); A.toArray(M.hands, f * 12 + i * 6 + 3); });
      for (let j = 0; j < 3; j++) M.hold[f * 3 + j] = p[(f * all + nj + 2) * 3 + j] - p[(f * all + at.RightHand) * 3 + j];
    }
  }
  return { levels, map, moves, nj, at, head0: head.head0.map((a) => new THREE.Vector3(...a)) };
}
// Where the horse's chest and neck are in each gait, measured once on the horse itself, so he sits over the right place in all of them
export function seat(jock, obj, mixer, actions, gaits) {
  obj.scale.set(1, 1, 1); obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0);
  const chest = obj.getObjectByName("Chest"), neck = obj.getObjectByName("Neck1"), M = jock.moves.early, { nj } = jock, set = (k, t) => { for (const n in actions) actions[n].setEffectiveWeight(n === k ? 1 : 0); actions[k].time = t * actions[k].getClip().duration; mixer.update(0); obj.updateMatrixWorld(true); };
  set("Gallop", 0); const from = (i) => new THREE.Matrix4().makeTranslation(M.p[i * 3], M.p[i * 3 + 1], M.p[i * 3 + 2]);
  const off = new THREE.Vector3().setFromMatrixPosition(chest.matrixWorld).sub(new THREE.Vector3().fromArray(M.p, nj * 3));
  const fix = { off, chest: chest.matrixWorld.clone().invert().multiply(from(nj).premultiply(new THREE.Matrix4().makeTranslation(off.x, off.y, off.z))), neck: null, gaits: {} };
  { const q = new THREE.Quaternion().fromArray(M.q, (nj + 1) * 4); fix.neck = neck.matrixWorld.clone().invert().multiply(from(nj + 1).premultiply(new THREE.Matrix4().makeTranslation(off.x, off.y, off.z)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))); }
  const T = new THREE.Matrix4(), look = (k) => { const s = [0, 0, 0], N = 14; for (let i = 0; i < N; i++) { set(k, i / N); const e = T.multiplyMatrices(chest.matrixWorld, fix.chest).elements; s[0] += e[12] / N; s[1] += e[13] / N; s[2] += Math.atan2(e[1], e[0]) / N; } return s; };
  for (const k of gaits) fix.gaits[k] = look(k); fix.own = fix.gaits.Gallop; return fix;
}

// Each set of colours is redrawn once onto the jockey's own clothes, dot by dot, so the edges are crisp and the pattern runs on across every
// fold and seam. The game's ready-made silks and the ones players make both start from the same flat picture, so both come through here.
// A few sets are finished by hand on the flat picture first, to match Trevor's menu pictures (the shared pictures stay as they are, for the current jockey).
// The flat picture is 1024: his body across the top (waist at y 0, collar at 481; chest middle at x 256, back middle at 768), then a sleeve each (outside of the arm at both edges), then the cap.
const BRAID = { doha: 0, qatar: 0, royal: 1 }, GOLD = "#efc71b";
function finish(x, silk) {
  const at = (px, py) => { const d = x.getImageData(px, py, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; }, loop = (cx, cy, a, b) => { x.beginPath(); x.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2); x.stroke(); }, dot = (cx, cy, r, c, tall = r) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, r, tall, 0, 0, Math.PI * 2); x.fill(); };
  const three = silk.spec ? silk.spec.body && silk.spec.body.p === "three spots" : silk.id === "liberty-lane" || silk.id === "swingalong";
  if (three) {      // three whole spots on his chest and three on his back (the lowest pair used to run together round his side)
    const ground = at(256, 24), spot = at(256, 240); x.fillStyle = ground; x.fillRect(0, 0, 1024, 512);
    for (const m of [256, 768]) for (const k of [-1, 0, 1]) dot(m + (m < 512 ? k : -k) * 125, 236 + k * 130, 76, spot, 53);
  }
  if (!silk.spec && silk.id in BRAID) {
    x.fillStyle = at(4, 4); x.fillRect(0, 0, 1024, 500); x.strokeStyle = GOLD; x.lineWidth = 8;
    for (const m of [256, 768]) for (const h of [0.17, 0.37, 0.57, 0.77]) { const y = h * 481; for (const k of [-1, 0, 1]) loop(m + k * 80, y, 40, 22); for (const k of [-0.5, 0.5]) loop(m + k * 80, y, 11, 38); }
    const cx = 840, cy = 763, cap = at(cx, cy - 60); dot(cx, cy + 76, 66, cap); dot(cx, cy + 80, 24, GOLD);      // (one small spot on the front of his cap)
    if (BRAID[silk.id]) {
      for (const m of [256 + 190, 768 - 190]) { x.fillStyle = GOLD; x.fillRect(m - 3, 0, 6, 500); }
      for (const x0 of [41, 379]) { x.save(); x.beginPath(); x.rect(x0 - 30, 520, 326, 480); x.clip(); x.lineWidth = 7;
        for (const e of [x0, x0 + 266]) { for (const k of [-1, 1]) { loop(e, 815 + k * 30, 13, 28); loop(e + k * 30, 815, 28, 13); } dot(e + 30, 918, 10, GOLD); }
        x.fillStyle = GOLD; x.fillRect(x0 - 30, 888, 326, 7); x.fillRect(x0 - 30, 940, 326, 7); x.restore(); }
    }
  }
}
const silkCache = new Map();
function dress(src, map, flip, small, silk) {
  const S = 1024, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0, S, S); finish(x, silk);
  const a = x.getImageData(0, 0, S, S).data, img = x.createImageData(SHEET, SHEET), o = img.data, seen = [0, 0, 0, 0], bare = [];
  for (let i = 0, n = SHEET * SHEET; i < n; i++) {
    if (!map[i * 2 + 1]) { bare.push(i); continue; }
    let u = (map[i * 2] - 0.5) / 8192; const v = (map[i * 2 + 1] - 0.5) / 8192;
    if (flip) u = v < 0.5 ? (1.5 - u) % 1 : u < 0.335 ? u + 0.33 : u < 0.65 ? u - 0.33 : 1.64 - u;      // (a mirrored horse: his colours still read the right way round)
    const px = u * S - 0.5, py = Math.min(S - 1.001, Math.max(0, v * S - 0.5)), x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0, xa = (x0 + S) % S, xb = (x0 + 1) % S, A = (y0 * S + xa) * 4, B = (y0 * S + xb) * 4, k = i * 4;
    for (let j = 0; j < 3; j++) o[k + j] = (a[A + j] * (1 - fx) + a[B + j] * fx) * (1 - fy) + (a[A + S * 4 + j] * (1 - fx) + a[B + S * 4 + j] * fx) * fy;
    o[k + 3] = 255; if (!(i & 63)) { for (let j = 0; j < 3; j++) seen[j] += o[k + j]; seen[3]++; }
  }
  for (const i of bare) { const k = i * 4; for (let j = 0; j < 3; j++) o[k + j] = seen[j] / seen[3]; o[k + 3] = 255; }      // (the gaps between pieces take the middling colour, so nothing foreign creeps in from far off)
  c.width = c.height = SHEET; x.putImageData(img, 0, 0);
  const f = document.createElement("canvas"); f.width = f.height = SHEET; const e = f.getContext("2d"); e.drawImage(c, 0, 0); e.globalAlpha = 1 / 2; e.drawImage(c, 0.5, 0.5); e.globalAlpha = 1 / 3; e.drawImage(c, -0.5, -0.5); x.drawImage(f, 0, 0); f.width = f.height = 1; if (!small) return c;      // (half a dot of softening, so slanting edges do not look sawn)
  const h = document.createElement("canvas"); h.width = h.height = SHEET / 2; const g = h.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, SHEET / 2, SHEET / 2); c.width = c.height = 1; return h;      // (phones: a quarter of the memory)
}
function silkTexture(silk, map, flip, small) {
  const own = silk.spec && globalThis.SilksPaint ? silk.spec : null, id = (own ? "own:" + globalThis.SilksPaint.encode(own) : silk.id) + (flip ? " flipped" : "");
  if (!silkCache.has(id)) {
    const blank = document.createElement("canvas"); blank.width = blank.height = small ? SHEET / 2 : SHEET; const t = new THREE.CanvasTexture(blank); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; silkCache.set(id, t);
    const on = (src) => { t.image = dress(src, map, flip, small, silk); t.needsUpdate = true; };
    if (own) on(globalThis.SilksPaint.texture(own, 1024, "v2")); else new THREE.ImageLoader().load(`assets/silks-3d-v2/${silk.id}.png`, on);      // (through three's own loading, so the race waits for it)
  }
  return silkCache.get(id);
}
export function jockeyMaps(tex, small) { const k = small ? "small" : "full", a = tex(`${BASE}jockey-${k}.webp`, true), b = tex(`${BASE}jockey-relief-${k}.webp`, false); a.anisotropy = b.anisotropy = small ? 2 : 4; return { kit: a, relief: b, small }; }
function material(maps, silk, tone) {
  const m = new THREE.MeshStandardMaterial({ name: "new jockey", map: maps.kit, normalMap: maps.relief, roughness: 1, metalness: 0, side: THREE.DoubleSide }); m.normalScale.set(1, -1);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSilk: { value: silk }, skinTone: { value: new THREE.Vector3(...tone) } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float silk; attribute vec2 silkUv; varying float vSilk; varying vec2 vSilkUv;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSilk = silk; vSilkUv = silkUv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tSilk; uniform vec3 skinTone; varying float vSilk; varying vec2 vSilkUv;")
      .replace("#include <map_fragment>", "vec4 kit = texture2D(map, vMapUv); vec3 cloth = texture2D(tSilk, vSilkUv).rgb; cloth *= mix(0.5, 1.0, smoothstep(0.05, 0.95, max(cloth.r, max(cloth.g, cloth.b)))); diffuseColor.rgb = vSilk > 0.5 ? cloth * min(kit.rgb / 0.8, 1.05) : kit.rgb * mix(vec3(1.0), skinTone, clamp(kit.a * 2.5 - 1.5, 0.0, 1.0));")
      // The race picture's film curve bleaches strong colours (racing red came out coral). His cloth keeps the brightness that curve gives, but most of its own colour.
      .replace("#include <tonemapping_fragment>", "vec3 dyed = max(gl_FragColor.rgb, 0.0);\n#include <tonemapping_fragment>\n#ifdef TONE_MAPPING\nif (vSilk > 0.5) { const vec3 EYE = vec3(0.2126, 0.7152, 0.0722); dyed *= dot(gl_FragColor.rgb, EYE) / max(dot(dyed, EYE), 1e-4); float top = max(dyed.r, max(dyed.g, dyed.b)); if (top > 0.9) dyed *= (0.9 + 0.1 * (1.0 - exp((0.9 - top) * 2.0))) / top; gl_FragColor.rgb = mix(gl_FragColor.rgb, dyed, 0.85); }\n#endif")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(texture2D(normalMap, vNormalMapUv).b, 0.3, 1.0);")
      .replace("#include <normal_fragment_maps>", THREE.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\( normalMap, vNormalMapUv \)\.xyz \* 2\.0 - 1\.0;/, "vec3 mapN = vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));"));
  };
  m.customProgramCacheKey = () => "jockey-new"; return m;
}

// ---------- one jockey ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
export function makeJockey(jock, fix, maps, { obj, silk, load, flip, rnd, castShadow }) {
  const { nj, at, moves, head0 } = jock, bones = head0.map((h, i) => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.name = "jockey " + i; return b; }), skel = new THREE.Skeleton(bones, head0.map((h) => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)));
  const colours = silkTexture(silk, jock.map, flip, maps.small), mat = material(maps, colours, SKIN[Math.floor(rnd() * SKIN.length)]), meshes = jock.levels.map((L) => { if (!L) return null; const m = new THREE.SkinnedMesh(L, mat); m.bindMode = THREE.DetachedBindMode; m.bind(skel, new THREE.Matrix4()); m.castShadow = castShadow; m.receiveShadow = true; m.frustumCulled = false; m.name = "Jockey"; obj.add(m); return m; });
  const P = head0.map(() => new THREE.Vector3()), R = head0.map(() => new THREE.Quaternion()), lp = LOCK.map(() => new THREE.Vector3()), lq = LOCK.map(() => new THREE.Quaternion()), hand = [0, 1, 2, 3].map(() => new THREE.Vector3()), hold = new THREE.Vector3(), goal = [new THREE.Vector3(), new THREE.Vector3()], free = [0, 0];
  const limbs = LIMBS.map((n) => { const i = n.map((x) => at[x]); return { i, a: head0[i[0]].distanceTo(head0[i[1]]), b: head0[i[1]].distanceTo(head0[i[2]]), with: n.map((x) => (CARRIED[x] || []).map((y) => at[y])) }; }), lock = LOCK.map((n) => at[n]);
  const chest = obj.getObjectByName("Chest"), neck = obj.getObjectByName("Neck1"), bits = ["Gear_rein_left_1", "Gear_rein_right_1"].map((n) => obj.getObjectByName(n)), reins = REINS.map(([n, at, side]) => ({ b: obj.getObjectByName(n), at, side, was: new THREE.Vector3(), moved: false })).filter((r) => r.b), irons = ["Gear_stirrup_left", "Gear_stirrup_right"].map((n) => obj.getObjectByName(n)).filter(Boolean);
  const blend = (q, a, o, t, size, w) => {      // adds w of the turn between two moments
    let d = 0; for (let j = 0; j < 4; j++) d += a[o + j] * a[t + j]; const s2 = d < 0 ? -size : size, s1 = 1 - size, x = a[o] * s1 + a[t] * s2, y = a[o + 1] * s1 + a[t + 1] * s2, z = a[o + 2] * s1 + a[t + 2] * s2, k = a[o + 3] * s1 + a[t + 3] * s2, g = q.x * x + q.y * y + q.z * z + q.w * k < 0 ? -w : w; q.set(q.x + x * g, q.y + y * g, q.z + z * g, q.w + k * g);
  };
  const add = (v, a, o, t, k, w) => { v.x += (a[o] * (1 - k) + a[t] * k) * w; v.y += (a[o + 1] * (1 - k) + a[t + 1] * k) * w; v.z += (a[o + 2] * (1 - k) + a[t + 2] * k) * w; };
  function reach(L, T) {      // puts the end of a limb at T: the joint between bends, its bones keep their length
    const [s, e, h] = L.i, S = P[s], E = P[e], H = P[h]; v1.subVectors(T, S); let d = v1.length(); const most = (L.a + L.b) * 0.995; if (d > most) { T.copy(S).addScaledVector(v1, most / d); d = most; } v1.normalize();
    v2.subVectors(E, S); v3.copy(v2).addScaledVector(v1, -v2.dot(v1)).normalize(); const x = (L.a * L.a + d * d - L.b * L.b) / (2 * d); v4.copy(S).addScaledVector(v1, x).addScaledVector(v3, Math.sqrt(Math.max(0, L.a * L.a - x * x)));      // the new elbow or knee
    q1.setFromUnitVectors(v2.normalize(), v5.subVectors(v4, S).normalize()); q2.setFromUnitVectors(v3.subVectors(H, E).normalize(), v5.subVectors(T, v4).normalize());
    R[s].premultiply(q1); for (const i of L.with[0]) { P[i].sub(S).applyQuaternion(q1).add(S); R[i].premultiply(q1); }
    R[e].premultiply(q2); v5.subVectors(T, H); for (const i of L.with[2]) P[i].add(v5); E.copy(v4); H.copy(T);
  }
  let level = 1;
  return {
    meshes, material: mat, silk: colours,
    setLevel(k) { level = k; const on = meshes[k] || meshes[1]; for (const m of meshes) if (m) m.visible = m === on; },
    before() { for (const r of reins) if (r.moved) { r.b.position.copy(r.was); r.moved = false; } },      // (the horse's own movement starts from where it left the reins)
    // ride: { movement: how much }, phase: place in the stride 0..1, strides: whole strides gone by for each movement, gait: how much of each gait the horse is in, up 0..1: standing in his irons
    pose(ride, phase, strides, gait, up = 0) {
      for (const p of P) p.set(0, 0, 0); for (const q of R) q.set(0, 0, 0, 0); for (const p of lp) p.set(0, 0, 0); for (const q of lq) q.set(0, 0, 0, 0); for (const h of hand) h.set(0, 0, 0); hold.set(0, 0, 0); free[0] = free[1] = 0;
      let sum = 0; for (const k in ride) sum += ride[k]; if (sum < 1e-4) { ride = { early: 1 }; sum = 1; }
      for (const k in ride) { const w = ride[k] / sum; if (w < 0.002) continue;
        const M = moves[k], t = ((((strides[k] || 0) % M.strides) + phase) / M.strides) * (M.frames - 1), f = Math.min(M.frames - 2, Math.floor(t)), s = t - f, a = f * M.all, b = a + M.all, nl = LOCK.length;
        for (let i = 0; i < nj; i++) { add(P[i], M.p, (a + i) * 3, (b + i) * 3, s, w); blend(R[i], M.q, (a + i) * 4, (b + i) * 4, s, w); }
        for (let i = 0; i < nl; i++) { add(lp[i], M.lp, (f * nl + i) * 3, ((f + 1) * nl + i) * 3, s, w); blend(lq[i], M.lq, (f * nl + i) * 4, ((f + 1) * nl + i) * 4, s, w); }
        for (let i = 0; i < 4; i++) add(hand[i], M.hands, f * 12 + i * 3, f * 12 + 12 + i * 3, s, w); add(hold, M.hold, f * 3, f * 3 + 3, s, w);
        for (let i = 0; i < 2; i++) free[i] += w * (M.free[f * 2 + i] * (1 - s) + M.free[f * 2 + 2 + i] * s); }
      // over the horse's chest as this gait carries it
      let gx = 0, gy = 0, ga = 0, gs = 0; for (const k in gait) { const g = fix.gaits[k], w = gait[k]; if (!g || !w) continue; gx += g[0] * w; gy += g[1] * w; ga += g[2] * w; gs += w; } const [cx, cy, ca] = fix.own; if (gs < 1e-3) { gx = cx; gy = cy; ga = ca; gs = 1; } gx /= gs; gy /= gs; ga = (ga / gs - ca) * 0.5;
      const cos = Math.cos(ga), sin = Math.sin(ga), ox = fix.off.x, oy = fix.off.y; q1.setFromAxisAngle(Z, ga); const hip = P[at.Hips], hx = hip.x, hy = hip.y, tilt = up * 0.42, tc = Math.cos(tilt), ts = Math.sin(tilt); q2.setFromAxisAngle(Z, tilt);
      for (let i = 0; i < nj; i++) { const p = P[i]; R[i].normalize(); if (up > 0.001) { const x = p.x - hx, y = p.y - hy; p.x = hx + x * tc - y * ts - 0.02 * up; p.y = hy + x * ts + y * tc + 0.13 * up; R[i].premultiply(q2); } const x = p.x + ox - cx, y = p.y + oy - cy; p.x = gx + x * cos - y * sin; p.y = gy + x * sin + y * cos; R[i].premultiply(q1); }
      // the horse's chest and neck now, in his own space
      chest.updateWorldMatrix(true, false); neck.updateWorldMatrix(true, false); m3.copy(obj.matrixWorld).invert(); m1.multiplyMatrices(m3, chest.matrixWorld).multiply(fix.chest); m2.multiplyMatrices(m3, neck.matrixWorld).multiply(fix.neck); const cq = R[nj].setFromRotationMatrix(m1); P[nj].setFromMatrixPosition(m1);
      for (let i = 0; i < 2; i++) { goal[i].copy(hand[i * 2]).applyMatrix4(m1).multiplyScalar(0.5).addScaledVector(v1.copy(hand[i * 2 + 1]).applyMatrix4(m2), 0.5); goal[i].x -= 0.13 * up; goal[i].y += 0.09 * up; goal[i].lerp(P[limbs[i].i[2]], sm(free[i], 0.15, 0.32)); }
      reach(limbs[0], goal[0]); reach(limbs[1], goal[1]);
      for (let i = 0; i < 2; i++) { const L = limbs[2 + i], n = i ? 5 : 3; reach(L, v5.copy(lp[n]).applyMatrix4(m1).clone()); }
      for (let i = 0; i < lock.length; i++) { P[lock[i]].copy(lp[i]).applyMatrix4(m1); R[lock[i]].copy(lq[i].normalize()).premultiply(cq); }
      for (let i = 0; i <= nj; i++) bones[i].matrixWorld.compose(P[i], R[i], ONE);
      for (const b of irons) b.scale.setScalar(0.0001);      // (the horse's own hanging irons: he brings his own)
      if (level < 2 && reins.length) {      // the reins run to his hands
        v1.copy(goal[1]).add(hold); m2.multiplyMatrices(m3, chest.matrixWorld).invert();      // (every rein joint hangs on the chest)
        const end = bits.map((b, k) => { b.updateWorldMatrix(false, false); return (k ? v3 : v2).setFromMatrixPosition(b.matrixWorld).applyMatrix4(m3); });
        const wide = 0.085 * sm(v1.y, 1.62, 1.76);      // (hands held high: the reins pass round the neck, not through it)
        for (const r of reins) { const a = end[r.side], [u, sag, out] = r.at; r.was.copy(r.b.position); r.moved = true; r.b.position.set(a.x + (v1.x - a.x) * u, a.y + (v1.y - a.y) * u + sag, u === 1 ? v1.z : out + Math.sign(out) * wide * Math.sin(Math.PI * u) + v1.z * u * u).applyMatrix4(m2); }
      }
    },
  };
}
