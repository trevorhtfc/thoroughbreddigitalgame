// Life for the v2 horse and jockey (30 Nov 2026): the things that make a field of horses look like horses rather than
// copies of one model. Used by horse-v2.js; ?life=0 on the address turns all of it off (the horse exactly as before).
//
//   moving     the mane streams and bounces, the tail waves down its length and swishes under the whip, the ears prick,
//              flick and pin back; the stride shortens and quickens when a horse is going slower than a racing gallop
//              (breaking from the stalls, pulling up after the line) instead of galloping in slow motion; a tiring
//              horse carries its head higher, rolls and wanders; the silks ripple in the wind
//   variety    each horse its own build and shade of coat, a star, stripe, blaze or snip, socks and stockings, dapples
//              on a grey, a hood, sheepskin noseband or cheekpieces now and then, its number on the saddle cloth
//   the ground mud thrown up on soft and heavy ground: on legs, belly, chest, and on the jockeys behind
//
// As in horse-v2.js, everything is driven by the race timeline (speed, effort) or is cosmetic and chosen once from the
// runner's seed: the view still only plays a race back. Nothing here keeps a state that a still could get wrong, bar
// the runner's own clock.
import * as THREE from "three";

export const ON = new URLSearchParams(globalThis.location ? location.search : "").get("life") !== "0";
const OFF = new Set((new URLSearchParams(globalThis.location ? location.search : "").get("lifeoff") || "").split(",").filter(Boolean));   // checking aid: ?lifeoff=mane,tail,ears,stride,marks,number,gear,mud,silks,build,tire,whip
const has = (k) => !OFF.has(k);

const STRIDE = 0.48;                      // seconds, one stride of the gallop clips
const TAIL = ["bone_34", "bone_35", "bone_36", "bone_37", "bone_38", "bone_39", "bone_40"];
const EARS = [["bone_16", "bone_17"], ["tripoHead_6", "tripoHead_7"]];           // right, left: the root and the middle of each
// the legs, as the model's bones: hock or knee, fetlock, hoof (hind left, hind right, fore left, fore right)
const LEGS = [["tripo1_Left_Limb_2", "tripo1_Left_Limb_3", "tripo1_Left_Limb_4"], ["tripo1_Right_Limb_2", "tripo1_Right_Limb_3", "tripo1_Right_Limb_4"],
  ["tripo0_Left_Limb_2", "tripo0_Left_Limb_3", "tripo0_Left_Limb_4"], ["tripo0_Right_Limb_2", "tripo0_Right_Limb_3", "tripo0_Right_Limb_4"]];
// the number on the saddle cloth: where it sits on the model (the cloth behind the jockey's boot), and the sheet of
// numbers it is cut from
// (owner, 1 Dec 2026: "the number is too small and in the corner": now filling the middle of the cloth's open panel, white on navy)
const NUM = { at: [-0.051, 0.333], size: [0.078, 0.078], grid: 8, cell: 128 };
const NARROW = +(new URLSearchParams(globalThis.location ? location.search : "").get("narrow") || 0.86);   // (owner, 4 Dec, of 0.94 / 0.90 / 0.86: "Slimmest for sure")
const GEAR = new URLSearchParams(globalThis.location ? location.search : "").get("gear");
const GREY_DAPPLE = +(new URLSearchParams(globalThis.location ? location.search : "").get("dapple") || 0.4);
const HOODS = ["#b3242a", "#1f3f8f", "#16181c", "#e9e6dc", "#d9b21c", "#1f6b3a", "#6a2a7a"];
const FLIP = ((v) => (v === null ? null : v !== "0"))(new URLSearchParams(globalThis.location ? location.search : "").get("flip"));   // checking aid: ?flip=1 every horse mirrored, 0 none
const SHEEN = Number(new URLSearchParams(globalThis.location ? location.search : "").get("sheen") || 1.4);   // checking aid: ?sheen=0..2
const MUD = "#3d2f20", MUD_DRY = "#7d6a4e";      // wet, and drying paler

const f3 = (v) => `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`;

// ---------- once, when the model is loaded ----------
// Reads what the shaders and the bone work need off the model as it stands at rest, and adds two things to it: a
// "middle of the stride" pose (the gallop's own average), which the gallop is blended with to shorten the stride, and
// the sheet of saddle-cloth numbers.
export function prepare(proto) {
  const scene = proto.gltf.scene;
  scene.updateMatrixWorld(true);
  const L = { ok: true };
  // the model's vertices are stored as whole numbers: this turns them back into the model's own units
  let q = null;
  scene.traverse((o) => { if (o.isSkinnedMesh) { const e = o.matrixWorld.elements, k = [e[0], e[12], e[13], e[14]]; if (!q) q = k; else if (k.some((x, i) => Math.abs(x - q[i]) > 1e-6 * Math.abs(q[i]) + 1e-9)) L.ok = false; } });
  if (!q || !L.ok) { console.warn("horse life: the model's parts are not stored alike; life is off"); return (proto.life = null); }
  L.q = q;
  // which way is sideways, up and forwards for each bone we turn, in the bone's own terms, as the model stands
  const axes = {}, _q = new THREE.Quaternion(), _p = new THREE.Vector3();
  const local = (name) => {
    const b = scene.getObjectByName(name); if (!b) return null;
    b.getWorldQuaternion(_q).invert();
    return { side: new THREE.Vector3(0, 0, 1).applyQuaternion(_q), up: new THREE.Vector3(0, 1, 0).applyQuaternion(_q), fwd: new THREE.Vector3(1, 0, 0).applyQuaternion(_q) };
  };
  for (const n of [...TAIL, ...EARS.flat(), "tripoRoot"]) axes[n] = local(n);
  L.axes = axes;
  L.legs = LEGS.map((names) => names.map((n) => { const b = scene.getObjectByName(n); return b ? b.getWorldPosition(_p).clone() : new THREE.Vector3(9, 9, 9); }));
  // the middle of the stride: every bone held at its average through the gallop
  const g = proto.clips.gallop_v2;
  if (g) {
    const tracks = g.tracks.map((t) => {
      const n = t.getValueSize(), v = t.values, m = new Array(n).fill(0), keys = v.length / n;
      for (let k = 0; k < keys; k++) {
        let sign = 1;
        if (n === 4) { let d = 0; for (let j = 0; j < 4; j++) d += v[j] * v[k * 4 + j]; if (d < 0) sign = -1; }      // quaternions: all on the same side first
        for (let j = 0; j < n; j++) m[j] += sign * v[k * n + j];
      }
      const len = n === 4 ? Math.hypot(...m) : keys;
      const mean = m.map((x) => x / len);
      return new t.constructor(t.name, [0, STRIDE], [...mean, ...mean]);
    });
    proto.clips.gallop_mean = new THREE.AnimationClip("gallop_mean", STRIDE, tracks);
  }
  // the numbers, 1 to 64, as a mask (drawn white on the navy cloth)
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas"); c.width = c.height = NUM.grid * NUM.cell;
    const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let i = 0; i < NUM.grid * NUM.grid; i++) {
      const s = String(i + 1); x.font = `700 ${s.length > 1 ? 92 : 112}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
      x.fillText(s, (i % NUM.grid + 0.5) * NUM.cell, (Math.floor(i / NUM.grid) + 0.54) * NUM.cell);
    }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace;
    L.numbers = t;
  }
  return (proto.life = L);
}

// ---------- the shaders ----------
const NOISE = `
float lifeHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lifeNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lifeHash(i), lifeHash(i + vec3(1, 0, 0)), f.x), mix(lifeHash(i + vec3(0, 1, 0)), lifeHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(lifeHash(i + vec3(0, 0, 1)), lifeHash(i + vec3(1, 0, 1)), f.x), mix(lifeHash(i + vec3(0, 1, 1)), lifeHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// mud: thrown from in front and below, so it lands on what faces forwards and what is low; blobs and flecks
float lifeMudAt(vec3 P, vec3 Nb, float mud, float seed) {
  if (mud <= 0.002) return 0.0;
  float low = clamp((0.36 - P.y) * 3.2, 0.0, 1.0), front = clamp(Nb.x * 0.9 + 0.1, 0.0, 1.0);
  float w = clamp(low * 0.75 + front * 0.6 * (0.45 + low) + front * step(0.43, P.y) * 0.3, 0.0, 1.0);   // (the jockey's and the horse's faces take it too)
  float n = lifeNoise(P * 115.0 + seed) * 0.6 + lifeNoise(P * 390.0 + seed * 2.0) * 0.4;         // spots and fine flecks
  float thr = 1.0 - mud * w * 0.8;
  float far = smoothstep(0.004, 0.012, length(fwidth(P)));       // too small on screen to hold the flecks: an even tint instead
  return mix(smoothstep(thr, thr + 0.05, n + 0.04), clamp((0.62 - thr) * 1.6, 0.0, 1.0), far);
}`;
const VARY = "varying vec3 vLifeP; varying vec3 vLifeN;";

function vertexMain(L) {
  const [qs, qx, qy, qz] = L.q;
  return {
    head: `${VARY}\nuniform vec4 lifeFlow;`,
    body: `
    { // the model as it was made (not as it is posed), in its own units: where on the horse this is
      vLifeP = position * ${qs.toExponential(8)} + vec3(${qx.toFixed(6)}, ${qy.toFixed(6)}, ${qz.toFixed(6)}); vLifeN = normal;
      vec3 P = vLifeP; float go = lifeFlow.x, ph = lifeFlow.y * 6.2831853, sd = lifeFlow.z;
      vec3 d = vec3(0.0);
      ${has("mane") ? `// the mane: each hair's own height above the crest of the neck is how far it is free to move
      float crest = 0.43 + (P.x - 0.14) * 0.48;
      float hgt = clamp((P.y - crest + 0.028) / 0.075, 0.0, 1.0);
      float mane = color.g * smoothstep(0.125, 0.165, P.x) * (1.0 - smoothstep(0.405, 0.43, P.x)) * hgt * step(abs(P.z), 0.06) * step(0.395, P.y);
      float along = (P.x - 0.14) / 0.27;                                     // withers 0 .. poll 1
      float lift = sin(ph - along * 3.4 + sd);                                // a wave running back down the neck each stride
      d += mane * vec3(-(0.010 + 0.018 * go) - 0.010 * go * lift, -(0.016 * go) + 0.012 * go * lift + 0.004 * sin(ph * 2.0 + along * 7.0 + sd * 3.0) * go,
                       0.012 * go * sin(ph * 1.0 - along * 5.0 + sd * 1.7) + 0.006 * (1.0 - go) * sin(lifeFlow.w * 1.3 + along * 4.0 + sd));` : ""}
      ${has("tail") ? `// the tail's hair beyond its bones: a finer flutter, more towards the end
      float tl = color.g * smoothstep(-0.25, -0.31, P.x) * step(0.2, P.y); float tk = clamp((-0.25 - P.x) / 0.22, 0.0, 1.0);
      d += tl * tk * tk * go * vec3(0.0, 0.007 * sin(ph * 2.0 - tk * 7.0 + sd * 2.0), 0.004 * sin(ph * 0.7 - tk * 4.0 + sd));   // (3 Dec) hardly any sideways flutter` : ""}
      transformed += d / ${qs.toExponential(8)};
    }`,
  };
}

function fragmentMain(L) {
  const A = L.legs;
  return {
    head: `${VARY}
uniform vec4 lifeSocks; uniform vec4 lifeFace; uniform vec4 lifeGrey; uniform vec4 lifeGear; uniform vec3 lifeGearCol;
uniform vec4 lifeNum; uniform sampler2D lifeNumTex; uniform float lifeMud; uniform vec4 lifeFlow; uniform float lifeFlip;
const vec3 LIFE_KNEE[4] = vec3[4](${A.map((l) => f3(l[0])).join(", ")});
const vec3 LIFE_FET[4] = vec3[4](${A.map((l) => f3(l[1])).join(", ")});
const vec3 LIFE_HOOF[4] = vec3[4](${A.map((l) => f3(l[2])).join(", ")});
${NOISE}`,
    // works on c (the colour so far), zm (the zones: r coat, g points, b the jockey's face), l (the grey texture's light)
    body: `
          { vec3 P = vLifeP; vec3 Nb = normalize(vLifeN);
            float lum = clamp(mix(1.0, l / 0.56, 0.65), 0.3, 1.25);
            float px = length(fwidth(P));                         // how much of the horse one dot of the screen covers: fine patterns fade before they shimmer
            vec3 white = vec3(0.88, 0.86, 0.82) * lum * 0.9;
            float coatZ = zm.r, hairZ = clamp(zm.r + zm.g, 0.0, 1.0);
            ${has("marks") ? `
            if (lifeGrey.x > 0.0) {                              // a grey's dapples: paler rings on the quarters, barrel and shoulder
              vec2 g = vec2(P.x + P.z * 0.35, P.y + abs(P.z) * 0.8) * lifeGrey.y; vec2 gi = floor(g), gf = fract(g); float f1 = 9.0;
              for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j));
                vec2 r = o + vec2(lifeHash(vec3(gi + o, 3.1)), lifeHash(vec3(gi + o, 7.7))) * 0.8 + 0.1 - gf; f1 = min(f1, dot(r, r)); }
              float ring = smoothstep(0.0, 0.62, sqrt(f1));     // 0 in the middle of a dapple, 1 on the darker net between
              float where = smoothstep(0.16, 0.26, P.y) * (1.0 - smoothstep(0.30, 0.40, P.x)) * (0.55 + 0.45 * lifeNoise(P * 9.0 + 2.0));
              c *= mix(1.0, mix(1.0 + 0.24 * lifeGrey.x, 1.0 - 0.44 * lifeGrey.x, mix(ring, 0.45, smoothstep(0.012, 0.03, px))), where * coatZ);
              c *= 1.0 - lifeGrey.z * coatZ * mix(smoothstep(0.7, 0.8, lifeNoise(P * 260.0)) * 0.55, 0.07, smoothstep(0.0025, 0.007, px));       // flea-bitten: fine dark flecks
              c = mix(c, c * 0.62, lifeGrey.w * hairZ * (smoothstep(0.24, 0.14, P.y) * 0.8 + smoothstep(0.44, 0.47, P.x) * step(P.y, 0.46)));   // darker knees, hocks and muzzle on a younger grey
            }
            float sock = 0.0;                                     // socks and stockings: white from the hoof up, to a ragged edge
            for (int i = 0; i < 4; i++) { float h = lifeSocks[i]; if (h > 0.0) {
              vec3 fa = LIFE_FET[i], ab = LIFE_KNEE[i] - fa, ah = LIFE_HOOF[i] - fa;
              float t = dot(P - fa, ab) / dot(ab, ab), d = length(P - (fa + ab * clamp(t, -0.2, 1.3)));
              float t2 = clamp(dot(P - fa, ah) / dot(ah, ah), 0.0, 1.5), d2 = length(P - (fa + ah * t2));
              float edge = h + (lifeNoise(P * 130.0 + float(i) * 5.0) - 0.5) * 0.16;
              sock = max(sock, max(step(d, 0.05) * (1.0 - smoothstep(edge - 0.05, edge, t)), step(d2, 0.04))); } }
            c = mix(c, white, sock * hairZ);
            { vec2 q = P.xy - vec2(0.399, 0.55); float s = dot(q, vec2(0.532, -0.847)) / 0.1654;     // down the face: 0 the forehead, 1 the nostrils
              float onHead = step(0.375, P.x) * step(0.36, P.y) * coatZ, facing = smoothstep(0.1, 0.45, dot(Nb.xy, vec2(0.847, 0.532)));
              float wob = lifeNoise(P * 150.0 + 7.0) - 0.5, az = abs(P.z) + wob * 0.006;
              float star = step(1e-4, lifeFace.x) * (1.0 - smoothstep(lifeFace.x * 0.75, lifeFace.x, length(vec2((s - 0.2) * 0.1654, P.z)) + wob * 0.006));
              float stripe = step(1e-4, lifeFace.y) * (1.0 - smoothstep(lifeFace.y * 0.7, lifeFace.y, az)) * smoothstep(0.14, 0.22, s) * (1.0 - smoothstep(lifeFace.z - 0.1, lifeFace.z, s));
              float snip = step(1e-4, lifeFace.w) * (1.0 - smoothstep(lifeFace.w * 0.7, lifeFace.w, length(vec2((s - 0.9) * 0.1654, P.z)) + wob * 0.004));
              c = mix(c, white, max(star, max(stripe, snip)) * onHead * facing);
              ${has("gear") ? `
              float fr = dot(q, vec2(0.847, 0.532));               // in from the front of the face (0 the ridge of the nose, minus inwards)
              float hood = lifeGear.x * onHead * (1.0 - smoothstep(0.50, 0.55, s));                    // a hood: ears to below the eyes
              c = mix(c, lifeGearCol * mix(0.8, 1.1, lum), hood);
              float fleece = 0.86 + 0.2 * lifeNoise(P * 500.0);
              float band = lifeGear.y * step(0.39, P.x) * step(P.y, 0.52) * coatZ * (1.0 - smoothstep(0.045, 0.06, abs(s - 0.66))) * smoothstep(-0.05, -0.035, fr);   // a sheepskin noseband
              float cheek = lifeGear.z * onHead * smoothstep(0.02, 0.027, abs(P.z)) * smoothstep(0.26, 0.3, s) * (1.0 - smoothstep(0.56, 0.6, s)) * smoothstep(-0.062, -0.055, fr) * (1.0 - smoothstep(-0.034, -0.027, fr));   // cheekpieces
              c = mix(c, vec3(0.93, 0.91, 0.85) * fleece, max(band, cheek));` : ""}
            }` : ""}
            ${has("number") ? `
            { vec2 nuv = (P.xy - vec2(${NUM.at[0].toFixed(4)}, ${NUM.at[1].toFixed(4)})) / vec2(${NUM.size[0].toFixed(4)}, ${NUM.size[1].toFixed(4)});     // its number, on the cloth, the right way round on both sides
              // scraps of the cloth beside his boot that the model's marking misses: anything white and untinted within the cloth's own bounds
              float scrap = step(-0.09, P.x) * step(P.x, 0.17) * step(0.293, P.y) * step(P.y, 0.418) * step(0.035, abs(P.z)) * (1.0 - clamp(zm.r + zm.g + zm.b, 0.0, 1.0)) * smoothstep(0.30, 0.50, l);
              c = mix(c, vec3(0.0065, 0.012, 0.048) * (0.5 + 0.75 * l), scrap * (1.0 - clothM)); numM = max(numM, scrap);
              float on = lifeNum.z * numM * (1.0 - clamp(zm.r + zm.g + zm.b, 0.0, 1.0)) * step(0.05, abs(P.z)) * step(0.0, nuv.x) * step(nuv.x, 1.0) * step(0.0, nuv.y) * step(nuv.y, 1.0);
              if ((P.z < 0.0) != (lifeFlip > 0.5)) nuv.x = 1.0 - nuv.x;
              float ink = texture2D(lifeNumTex, lifeNum.xy + vec2(clamp(nuv.x, 0.0, 1.0), 1.0 - clamp(nuv.y, 0.0, 1.0)) * ${(1 / NUM.grid).toFixed(5)}).r;
              c = mix(c, vec3(0.90), ink * on); }` : ""}
            ${has("mud") ? `c = mix(c, mix(vec3(${new THREE.Color(MUD).toArray().map((x) => x.toFixed(4)).join(", ")}), vec3(${new THREE.Color(MUD_DRY).toArray().map((x) => x.toFixed(4)).join(", ")}), smoothstep(0.35, 0.75, lifeNoise(P * 60.0 + 4.0))), lifeMudAt(P, Nb, lifeMud, lifeFlow.z) * 0.9);` : ""}
          }`,
  };
}

function vertexSilks(L) {
  const [qs, qx, qy, qz] = L.q;
  return {
    head: `${VARY}\nuniform vec4 lifeFlow; uniform float lifeFlip;`,
    body: `
    { vLifeP = position * ${qs.toExponential(8)} + vec3(${qx.toFixed(6)}, ${qy.toFixed(6)}, ${qz.toFixed(6)}); vLifeN = normal;
      #ifdef USE_MAP
        // a mirrored horse and jockey (see runner(), below): the silks' picture is read mirrored, so a sash, halves and
        // quarters still fall the way the owner's colours have them (body: round the chest's middle; sleeves: swapped)
        if (lifeFlip > 0.5 && distance(vMapUv, vec2(0.82, 0.745)) > 0.17) vMapUv.x = (vMapUv.y < 0.5 ? 0.5 : 0.67) - vMapUv.x;
      #endif
      ${has("silks") ? `// the silks in the wind: ripples running back over the jacket and sleeves (never the cap, which is a helmet)
      vec3 P = vLifeP; float go = lifeFlow.x;
      float cloth = (1.0 - step(distance(uv, vec2(0.82, 0.745)), 0.17)) * smoothstep(0.445, 0.50, P.y);
      float a = dot(P, vec3(150.0, 55.0, 95.0)) + lifeFlow.w * 24.0 + lifeFlow.z * 9.0;
      float rip = sin(a) * (0.6 + 0.4 * sin(a * 0.37 + 1.3)) + 0.5 * sin(a * 2.3 + lifeFlow.w * 9.0);
      transformed += normalize(objectNormal) * (rip * cloth * go * 0.0038 / ${qs.toExponential(8)});
      #ifdef USE_COLOR
        vColor.rgb *= 1.0 + rip * cloth * go * 0.13;            // light and shade moving with them
      #endif` : ""}
    }`,
  };
}
const fragmentSilks = () => ({
  head: `${VARY}\nuniform float lifeMud; uniform vec4 lifeFlow;\n${NOISE}`,
  body: has("mud") ? `\n{ vec3 P = vLifeP; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(${new THREE.Color(MUD).toArray().map((x) => x.toFixed(4)).join(", ")}), vec3(${new THREE.Color(MUD_DRY).toArray().map((x) => x.toFixed(4)).join(", ")}), smoothstep(0.35, 0.75, lifeNoise(P * 60.0 + 4.0))), lifeMudAt(P, normalize(vLifeN), lifeMud, lifeFlow.z) * 0.92); }` : "",
});

// called by horse-v2.js's materials from onBeforeCompile; 'slot' is the marker horse-v2 leaves in its own fragment code
export function patch(shader, L, kind, U) {
  Object.assign(shader.uniforms, U);
  const v = kind === "main" ? vertexMain(L) : vertexSilks(L), f = kind === "main" ? fragmentMain(L) : fragmentSilks();
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\n" + v.head).replace("#include <skinning_vertex>", "#include <skinning_vertex>\n" + v.body);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\n" + f.head).replace("/*LIFE*/", f.body);
  // a groomed coat's soft sheen: the hair catches the light where the body turns away from the eye (never a hard shine)
  if (kind === "main" && has("sheen")) shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
    { float lifeRim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
      diffuseColor.rgb *= 1.0 + ${SHEEN.toFixed(2)} * lifeRim * vColor.r * smoothstep(-0.2, 0.5, normal.y); }`);
}
export const cacheKey = () => "-life" + [...OFF].sort().join("");

// ---------- one runner ----------
const _qa = new THREE.Quaternion(), _col = { h: 0, s: 0, l: 0 };
const turn = (bone, saved, axis, angle) => { if (bone && axis && angle) bone.quaternion.multiply(_qa.setFromAxisAngle(axis, angle)); };
const sm = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
// a slow, smooth wander between -1 and 1 that never repeats in a race
const drift = (t, a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.31 + b * 1.7) * 0.4;

export function runner(proto, obj, { coat, seed, number, rnd, uniforms, hood = null }) {
  const L = proto.life;
  const r = rnd;
  // --- chosen once ---
  const body = new THREE.Color(coat.body), pts = new THREE.Color(coat.points);
  const S = THREE.SRGBColorSpace;                               // (shades are judged and set as the eye sees them)
  body.getHSL(_col, S);
  const grey = _col.s < 0.12 && _col.l > 0.34, chestnut = !grey && _col.s > 0.5 && _col.l > 0.36;
  if (has("build")) {                                           // its own shade of the coat
    if (grey) { const k = r(); body.setHSL(_col.h, _col.s * 0.8, 0.36 + 0.42 * k, S); if (k > 0.7 && r() < 0.6) pts.setHSL(0, 0, 0.66 + 0.18 * r(), S); else pts.setHSL(0, 0, 0.2 + 0.3 * r() * (0.4 + k), S); }   // steel grey to nearly white
    else { body.setHSL(_col.h + (r() - 0.5) * 0.016, clamp(_col.s * (0.9 + 0.2 * r()), 0, 1), clamp(_col.l * (0.86 + 0.28 * r()), 0, 1), S); }
  }
  uniforms.coatCol.value.copy(body); uniforms.pointsCol.value.copy(pts);
  // (owner, 3 Dec: "I also think the whole horse model could be narrowed widths wise.. just to reduce how stocky they
  // are") every horse NARROW of the model's width, each still a little lighter or stockier than the next
  const size = has("build") ? 0.965 + r() * 0.07 : 1, width = (has("build") ? 0.96 + r() * 0.09 : 1) * NARROW;   // taller or smaller, lighter or stockier
  // Two horses in five are the model's mirror image: they lead with the other leg, the mane falls on the other side,
  // and the jockey carries his stick in his left hand. (The silks and the number are un-mirrored in the shaders.)
  const flip = has("flip") && (FLIP === null ? r() < 0.4 : FLIP);
  obj.scale.set(3 * size, 3 * size * (0.99 + r() * 0.02), 3 * size * width * (flip ? -1 : 1));
  // white on the face and legs: more of it on chestnuts, none to see on a grey
  const U = uniforms;
  U.lifeSocks = { value: new THREE.Vector4(0, 0, 0, 0) }; U.lifeFace = { value: new THREE.Vector4(0, 0, 0, 0) };
  U.lifeGrey = { value: new THREE.Vector4(0, 0, 0, 0) }; U.lifeGear = { value: new THREE.Vector4(0, 0, 0, 0) }; U.lifeGearCol = { value: new THREE.Color(HOODS[Math.floor(r() * HOODS.length)]) };
  // (owner, 3 Dec: "The boomers also should match the primary colour of the jockey") the hood, visor or blinkers in the
  // main colour of the silks (the colour is still drawn above, so every other choice about the horse stays the same)
  if (hood) { try { U.lifeGearCol.value.set(hood); } catch (e) {} }
  U.lifeNum = { value: new THREE.Vector4(0, 0, 0, 0) }; U.lifeNumTex = { value: L.numbers || null };
  U.lifeFlip = { value: flip ? 1 : 0 }; U.lifeMud = { value: 0 }; U.lifeFlow = { value: new THREE.Vector4(1, 0, r() * 6.283, 0) };
  const flashy = (chestnut ? 0.62 : 0.4) + (r() - 0.5) * 0.3;
  if (grey) {
    const k = 1 - sm(body.getHSL(_col, S).l, 0.5, 0.76);            // the darker the grey, the stronger the dapples
    // (owner, 3 Dec: "The dappled greys are also too spotty, it's not subtle enough they look like dalmatians") the dapples
    // at GREY_DAPPLE of their old strength, the flea-bitten flecks at half, and the rings' edges softer (in the shader)
    U.lifeGrey.value.set(Math.min(1, 0.25 + k) * (0.65 + 0.35 * r()) * GREY_DAPPLE, 20 + r() * 9, (r() < 0.3 ? 0.5 + 0.5 * r() : 0) * 0.5, k * r());
  } else {
    const face = r();
    if (face < flashy) {
      const kind = r();
      if (kind < 0.36) U.lifeFace.value.set(0.007 + r() * 0.011, 0, 0, 0);                                        // a star
      else if (kind < 0.52) U.lifeFace.value.set(0.008 + r() * 0.008, 0.0035 + r() * 0.003, 0.55 + r() * 0.4, r() < 0.4 ? 0.007 : 0);   // star and stripe
      else if (kind < 0.66) U.lifeFace.value.set(0, 0.004 + r() * 0.004, 0.6 + r() * 0.45, 0);                    // a stripe
      else if (kind < 0.92) U.lifeFace.value.set(0.012, 0.009 + r() * 0.01, 1.2, 0);                             // a blaze
      else U.lifeFace.value.set(0, 0, 0, 0.006 + r() * 0.006);                                                    // a snip
    }
    const legs = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) if (r() < flashy * (i < 2 ? 0.62 : 0.45)) { const k = r(); legs[i] = k < 0.25 ? 0.02 : k < 0.8 ? 0.3 + r() * 0.3 : 0.75 + r() * 0.3; }   // hind legs more often
    U.lifeSocks.value.set(...legs);
  }
  { const g = r(), k = r();                                       // headgear: most go without
    if (g < 0.09) U.lifeGear.value.x = 1; else if (g < 0.2) U.lifeGear.value.y = 1; else if (g < 0.28) U.lifeGear.value.z = 1;
    if (k < 0) U.lifeGear.value.w = 1; }
  if (GEAR === "hood") U.lifeGear.value.set(1, 0, 0, 0);                  // checking aid: ?gear=hood, every horse in a hood
  if (number && number <= NUM.grid * NUM.grid && L.numbers) U.lifeNum.value.set(((number - 1) % NUM.grid) / NUM.grid, Math.floor((number - 1) / NUM.grid) / NUM.grid, 1, 0);

  // --- the bones it turns itself, after the clips have had their say ---
  const bone = (n) => obj.getObjectByName(n);
  const tail = TAIL.map((n) => ({ b: bone(n), ax: L.axes[n], saved: new THREE.Quaternion() })).filter((x) => x.b && x.ax);
  const ears = EARS.map((pair) => pair.map((n) => ({ b: bone(n), ax: L.axes[n], saved: new THREE.Quaternion() })).filter((x) => x.b && x.ax));
  const root = { b: bone("tripoRoot"), ax: L.axes.tripoRoot, saved: new THREE.Quaternion() };
  const touched = [...tail, ...ears.flat(), ...(root.b && root.ax ? [root] : [])];
  let dirty = false;
  const me = { a: r() * 6.283, b: r() * 6.283, c: r() * 6.283, tailCarry: r(), earBusy: 0.3 + r() * 0.7, earBias: r(), whipEvery: 3 + Math.floor(r() * 3), whipAt: Math.floor(r() * 5) };
  let clock = r() * 40, swish = 0, swishAt = 4 + r() * 10, lastWhip = 0;
  const deg = Math.PI / 180;

  return {
    size, grey, flip, uniforms: U,
    // the stride for this speed: how fast the clips run, and how much of the full gallop's reach (0..1). At a racing
    // gallop the stride is as it was. Slower than that, a horse takes shorter strides only a little less often, so
    // it never gallops in slow motion: 60% of racing speed is about 78% of the reach at 78% of the rate.
    stride(v) {
      const ratio = v / (14.6 * size);
      if (!has("stride")) return { rate: clamp(ratio, 0.3, 1.45), reach: 1 };
      if (ratio >= 1) return { rate: Math.min(1.45, ratio), reach: 1 };
      const rate = Math.max(0.42, Math.pow(Math.max(ratio, 0.01), 0.5));
      return { rate, reach: clamp(ratio / rate, 0, 1) };
    },
    // how often the stick comes down while the timeline says "the whip": a stroke, then a few strides riding with
    // hands and heels, as jockeys do (and as the rules make them), instead of every other stride all the way home
    whip(loops) { return !has("whip") || (loops + me.whipAt) % me.whipEvery === 0 ? 1 : 0; },   // loops: times the whip clip (two strides) has come round
    before() { if (dirty) { for (const x of touched) x.b.quaternion.copy(x.saved); dirty = false; } },
    // after the clips: step = seconds of the race gone by (0 in a held still), v m/s, e the effort 0..3 as he is riding
    // now, phase = how far through the stride (0..1), tire 0..1, mud 0..1; far: drawn at its lightest detail level
    after(step, v, e, phase, { tire = 0, mud = 0 } = {}, far = false) {
      clock += step;
      const go = sm(v, 2, 13), ph = phase * 6.283, t = clock;
      U.lifeFlow.value.x = go; U.lifeFlow.value.y = phase; U.lifeFlow.value.w = t; U.lifeMud.value = mud;
      if (far) return;                                          // too small on screen for the rest to show
      for (const x of touched) x.saved.copy(x.b.quaternion);
      dirty = true;
      if (has("tail") && tail.length) {
        // under the whip, and now and then for no reason, a swish: a quick sideways flick that runs down the tail
        if (e > 2.5 && t - lastWhip > 1.2) { lastWhip = t; swishAt = t; }
        if (go < 0.2 && t > swishAt + 9 + me.tailCarry * 14) swishAt = t;     // (3 Dec) the odd swish only when standing or walking
        const sw = t - swishAt, flick = sw >= 0 && sw < 0.7 ? Math.sin(sw / 0.7 * Math.PI) : 0;
        tail.forEach((x, i) => {
          const k = i / (tail.length - 1);
          // (1 Dec 2026: the high carriers flew their tails like flags, 50 degrees up; a galloping horse's tail streams out about level)
          const carry = -(0.5 + 1.8 * me.tailCarry) * go * (1 - k * 0.5) + tire * 5 * k;                              // carried out behind at speed; a tired horse's tail drops
          const wave = (0.6 + 1.4 * k) * go * Math.sin(ph - k * 2.2 + me.a) + (1 - go) * 1.5 * drift(t, 0.8, me.a + k);   // lifting and falling a little with the stride, lagging down it (3 Dec: gentler)
          // (owner, 3 Dec: "The horses tails are now flicking around like they're muscles are moving them rather than the
          // sort of natural blowing as they run its wagging like a dog") no sway with the stride and no swishes for no
          // reason: at a gallop the tail is blown out behind and only drifts slowly in the air; under the stick, one soft swish
          const side = (0.4 + 1.2 * k) * drift(t, 0.3, me.b + k * 0.8) * 0.6 * (0.4 + 0.6 * (1 - go)) + flick * (1.5 + 3.5 * k) * Math.sin(sw / 0.7 * Math.PI * 0.5 - k * 1.2);
          turn(x.b, x.saved, x.ax.side, (carry + wave) * deg);
          turn(x.b, x.saved, x.ax.up, side * deg);
        });
      }
      if (has("ears") && ears.length) {
        // pricked when he is doing it easily, flat back when he is driven; each ear flicks back to listen on its own
        const pin = sm(e, 1.3, 2.5) * 0.75 + tire * 0.25;
        ears.forEach((pair, s) => {
          const n = drift(t, 0.9 * me.earBusy + 0.3, me.c + s * 2.4), flickBack = sm(n, 0.45 - me.earBias * 0.3, 0.8);
          const back = Math.max(pin, flickBack * 0.7 * (1 - pin)) * 46 - (1 - pin) * 6 * (1 - flickBack);
          const out = (s ? -1 : 1) * (flickBack * 10 + pin * 8);
          pair.forEach((x, j) => { turn(x.b, x.saved, x.ax.side, back * (j ? 0.35 : 0.65) * deg); turn(x.b, x.saved, x.ax.fwd, out * (j ? 0.3 : 0.7) * deg); });
        });
      }
      if (has("tire") && root.b && root.ax && tire > 0.01) {
        // a tired horse rolls from side to side with each stride and wanders off a straight line
        turn(root.b, root.saved, root.ax.fwd, tire * 2.4 * Math.sin(ph * 0.5 + me.a) * deg);
        turn(root.b, root.saved, root.ax.up, tire * 1.8 * drift(t, 1.1, me.b) * deg);
      }
    },
  };
}
