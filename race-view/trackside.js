// Thoroughbred race view: the edge of the home straight (owner, 26 Dec 2026, from photographs of Ascot and Newmarket: "lets make
// this the default way to interface the edge along the home straights where we have a crowd behind across all courses"; "use the
// Thoroughbred Branding of course for the adverts. we dont need the mesh. just the rail and the adverts").
// Behind the running rail, a clear strip, then a low unbroken line of our own hoardings, then the crowd. It is worked out from each
// course's own rails and people, so nothing is placed by hand: hoardings stand wherever the straight has a crowd behind it.
// Every few boards along, one of the course's own (owner, same day: "we could also add branding for each course? intermittently as
// well?"): its name and colour, drawn here, so a real course raced on a stand-in track still carries its own name.
// ?edge=0 leaves it out (checking aid).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const EDGE_ON = new URLSearchParams(location.search).get("edge") !== "0";
export const SET = 0.62, STAND = 1.2;            // metres behind the rail: the face of the hoardings; the nearest anyone stands
const H = 0.94, FOOT = 0.03, BAYS = 2;          // a hoarding: how high, how far off the ground, how many 2.4 m bays of rail long
// the order they repeat in. 0-3: assets/course/ad-boards.png (navy, white club, green, cream club); 4, 5: the course's own two
const ORDER = [0, 1, 4, 2, 3, 0, 5, 2], PLAIN = [0, 1, 2, 3];

// ---------- The course's own boards ----------
const COLOURS = { ascot: "#6d2f4f", newmarket: "#2f6480", york: "#7c3a45", goodwood: "#a97c2c", epsom: "#3f6c94", sandown: "#a3573d", newbury: "#5d4d86", doncaster: "#873d35", chester: "#2f706c" };
const SPARE = ["#2f6480", "#7c3a45", "#a3573d", "#5d4d86", "#2f706c", "#a97c2c", "#3f6c94", "#6d2f4f"];
export function courseTitle(name = "") { const n = name.replace(/\(.*?\)/g, "").split("·")[0].trim(); return /^The (Park|Tight|Ring|Hill|Downs|American)\b/i.test(n) ? "" : n.toUpperCase(); }      // (a stand-in track's own name is never shown)
async function courseArt(title) {
  try { await Promise.race([document.fonts.load('700 100px "Crimson Pro"', title), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* the fallback serif will do */ }
  const W = 2048, R = 428, c = document.createElement("canvas"); c.width = W; c.height = R * 2; const g = c.getContext("2d");
  let h = 0; for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const col = COLOURS[title.split(" ")[0].toLowerCase()] || SPARE[h % SPARE.length], cream = "#f3ead2", gold = "#c9a14e";
  const text = (t, x, y, size, track, fill, room, font = '"Crimson Pro", Georgia, serif', weight = 700) => { // set letter by letter, so the spacing is ours on every phone; made smaller if it is too long
    const wide = (s) => { g.font = `${weight} ${s}px ${font}`; return [...t].reduce((a, ch) => a + g.measureText(ch).width, 0) + track * s * (t.length - 1); };
    const s = size * Math.min(1, room / wide(size)), w = wide(s); g.font = `${weight} ${s}px ${font}`; g.fillStyle = fill; g.textBaseline = "alphabetic"; let at = x === null ? (W - w) / 2 : x; for (const ch of t) { g.fillText(ch, at, y - (size - s) * 0.3); at += g.measureText(ch).width + track * s; } };
  g.fillStyle = col; g.fillRect(0, 0, W, R); g.strokeStyle = gold; g.lineWidth = 7; g.strokeRect(18, 18, W - 36, R - 36);
  text(title, null, 288, 232, 0.16, cream, W - 260);
  g.fillStyle = cream; g.fillRect(0, R, W, R); g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(18, R + 18, W - 36, R - 36);
  g.lineWidth = 12; g.beginPath(); g.arc(300, R + 214, 134, 0, 7); g.stroke(); g.lineWidth = 5; g.strokeStyle = gold; g.beginPath(); g.arc(300, R + 214, 113, 0, 7); g.stroke();
  g.strokeStyle = col; g.lineWidth = 30; g.lineCap = "butt"; g.beginPath(); g.ellipse(300, R + 210, 54, 66, 0, 2.05, 7.375); g.stroke();                    // a horseshoe, and its nails
  g.fillStyle = cream; for (const a of [2.75, 3.4, 4.05, 5.37, 6.02, 6.67]) { g.beginPath(); g.arc(300 + 54 * Math.cos(a), R + 210 + 66 * Math.sin(a), 5, 0, 7); g.fill(); }
  text(title, 516, R + 226, 190, 0.05, col, W - 516 - 130); text("RACECOURSE", 524, R + 336, 80, 0.32, "#1f2b46", W, '"Jost", "Helvetica Neue", Arial, sans-serif', 500);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

// bays: every bay of running rail laid, [x, z, yaw, length, line, on the straight]; its outside is the bay's own +z.
// people: [{ x, y, z }]: those between the rail and the hoardings step back behind them. Returns the runs of hoarding.
export function plan(bays, people, { groundY, inKit }) {
  const cell = 6, near = new Map(), K = (x, z) => Math.floor(x / cell) + "," + Math.floor(z / cell);
  for (const p of people) { const k = K(p.x, p.z); if (!near.has(k)) near.set(k, []); near.get(k).push(p); }
  // one unit: two bays end to end, and how many people stand within 9 m behind it
  const lines = new Map(); for (const b of bays) { if (!b.straight) continue; if (!lines.has(b.line)) lines.set(b.line, []); lines.get(b.line).push(b); }
  const units = [];
  for (const list of lines.values()) {
    let run = [];
    const flush = () => { // where the crowd is: short gaps are closed, stray bits dropped
      const on = run.map((u) => u.n >= 5 && !u.kit), out = on.slice(); let i = 0;
      while (i < on.length) { if (on[i]) { i++; continue; } let j = i; while (j < on.length && !on[j]) j++; if (i > 0 && j < on.length && j - i <= 7) for (let k = i; k < j; k++) out[k] = !run[k].kit; i = j; }
      i = 0; while (i < out.length) { if (!out[i]) { i++; continue; } let j = i; while (j < out.length && out[j]) j++; if (j - i >= 5) for (let k = i; k < j; k++) { run[k].at = k - i; run[k].last = k === j - 1; units.push(run[k]); } i = j; }
      run = []; };
    for (let i = 0; i + BAYS <= list.length; i += BAYS) {
      const a = list[i], b = list[i + BAYS - 1]; if (b.i - a.i !== BAYS - 1) { flush(); i -= BAYS - 1; continue; }
      const ox = Math.sin(a.yaw), oz = Math.cos(a.yaw), [p, q] = a.flip ? [b, a] : [a, b];
      const x0 = p.x + ox * SET, z0 = p.z + oz * SET, x1 = q.x + Math.cos(q.yaw) * q.L + ox * SET, z1 = q.z - Math.sin(q.yaw) * q.L + oz * SET, L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      const u = { x0, z0, x1, z1, L, ox, oz, n: 0, i: a.i, kit: inKit(x0, z0) || inKit(x1, z1) || inKit((x0 + x1) / 2, (z0 + z1) / 2) };
      const seen = new Set();
      for (let t = 0; t <= 1; t += 0.5) for (let d = 0; d <= 10; d += 5) { const k = K(x0 + dx * L * t + ox * d, z0 + dz * L * t + oz * d); if (seen.has(k)) continue; seen.add(k);
        for (const s of near.get(k) || []) { const rx = s.x - x0, rz = s.z - z0, al = rx * dx + rz * dz, off = rx * ox + rz * oz; if (al >= 0 && al < L && off > -SET && off < 8.5) u.n++; } }
      if (run.length && a.i - run[run.length - 1].i !== BAYS) flush();
      run.push(u);
    }
    flush();
  }
  // everyone who stood between the rail and the hoardings (or right against them) steps back; the first few rows close up behind to make room
  const DEEP = 6.5, moved = new Set();
  for (const u of units) { const dx = (u.x1 - u.x0) / u.L, dz = (u.z1 - u.z0) / u.L;
    const seen = new Set();
    for (let t = 0; t <= 1; t += 0.5) for (const d of [-SET, 1, 3, DEEP - SET]) { const k = K(u.x0 + dx * u.L * t + u.ox * d, u.z0 + dz * u.L * t + u.oz * d); if (seen.has(k)) continue; seen.add(k);
      for (const s of near.get(k) || []) { if (moved.has(s)) continue; const rx = s.x - u.x0, rz = s.z - u.z0, al = rx * dx + rz * dz, off = rx * u.ox + rz * u.oz + SET;
        if (al < -0.01 || al > u.L + 0.01 || off < -0.5 || off > DEEP) continue;
        const to = STAND + Math.max(0, off) * (DEEP - STAND) / DEEP, g = groundY(s.x, s.z); s.x += u.ox * (to - off); s.z += u.oz * (to - off); s.y += groundY(s.x, s.z) - g; s.back = to; moved.add(s); } } }
  // and nobody stands in anybody else
  const at = new Map(), k2 = (x, z) => Math.floor(x / 0.4) + "," + Math.floor(z / 0.4), gone = new Set();
  for (const s of moved) { let hit = false; const cx = Math.floor(s.x / 0.4), cz = Math.floor(s.z / 0.4);
    for (let i = -1; i <= 1 && !hit; i++) for (let j = -1; j <= 1 && !hit; j++) for (const o of at.get((cx + i) + "," + (cz + j)) || []) if ((o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 0.37 * 0.37 && Math.abs(o.y - s.y) < 1) { hit = true; break; }
    if (hit) { gone.add(s); continue; } const k = k2(s.x, s.z); if (!at.has(k)) at.set(k, []); at.get(k).push(s); }
  return { units, moved: moved.size, gone };
}

export async function build(units, { scene, groundY, texLoader, real, name }) {
  const out = []; if (!units.length) return out;
  const tex = texLoader.load("assets/course/ad-boards.png"); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const NL = 4.8, T = 0.05, face = (k, rows) => { // the printed face, read from the course; one in four of the sheet
    const g = new THREE.PlaneGeometry(NL - 0.05, H - 0.05).rotateY(Math.PI).translate(NL / 2, FOOT + H / 2, -T / 2 - 0.006), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 0.01 + (1 - uv.getY(i)) * 0.98) / rows);
    return g; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // the board itself, a cap along its top, a white post at its end and a stay behind
  const back = mergeGeometries([box(NL - 0.02, H, T, NL / 2, FOOT + H / 2, 0), ...[0.7, NL / 2, NL - 0.7].map((x) => box(0.05, H + FOOT, 0.05, x, (H + FOOT) / 2, 0.05))]);
  const trim = mergeGeometries([box(NL, 0.03, 0.07, NL / 2, FOOT + H + 0.008, 0), box(0.075, H + FOOT + 0.035, 0.1, 0, (H + FOOT + 0.035) / 2, 0)]);
  const mBack = new THREE.MeshLambertMaterial({ color: "#5d6a62" }), mTrim = new THREE.MeshStandardMaterial({ color: "#f4f2ea", roughness: 0.9 }), mFace = new THREE.MeshLambertMaterial({ map: tex });
  mFace.name = "edge_face"; if (real) { mTrim.userData.sf = "rail"; mFace.userData.sf = "plain"; }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), sh = new THREE.Matrix4();
  const place = (u) => { const y0 = groundY(u.x0, u.z0), y1 = groundY(u.x1, u.z1), k = (y1 - y0) / NL;
    m.compose(p.set(u.x0, y0, u.z0), q.setFromAxisAngle(up, Math.atan2(-(u.z1 - u.z0), u.x1 - u.x0)), sc.set(u.L / NL, 1, 1)); if (k) m.multiply(sh.set(1, 0, 0, 0, k, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); return m; };
  const add = (geo, mat, list) => { for (let c = 0; c < list.length; c += 24) { const part = list.slice(c, c + 24), o = new THREE.InstancedMesh(geo, mat, part.length); part.forEach((u, i) => o.setMatrixAt(i, place(u))); o.computeBoundingSphere(); o.castShadow = false; o.receiveShadow = true;      /* (with a low sun behind them they laid a black band along the edge of the course) */ o.name = "edge"; scene.add(o); out.push(o); } };
  add(back, mBack, units); add(trim, mTrim, units);
  const title = courseTitle(name), order = title ? ORDER : PLAIN, of = (k) => units.filter((u) => order[u.at % order.length] === k);
  for (const k of PLAIN) add(face(k, 4), mFace, of(k));
  if (title) { const m2 = mFace.clone(); m2.map = await courseArt(title); if (real) m2.userData.sf = "plain"; for (const k of [4, 5]) add(face(k - 4, 2), m2, of(k)); }
  return out;
}

// ---------- The winning line's own boards ----------
// (26 Dec 2026) The five plain panels in the hedge by the post, printed: Thoroughbred's, the course's own, a crest either side of the
// post and on its diamond, and a heading over the race time. Sizes from tools/blender/build_finish_line.py, metres from the foot of the post.
const PX = 300, PANELS = [ // x0, x1, y0, y1, z (towards the track), then where it is on the sheet
  [2.84, 9.06, 1.09, 2.51, -1.385, 0, 0, "club"], [-7.56, -2.94, 1.09, 2.51, -1.385, 0, 436, "course"], [-13.2, -8.8, 2.30, 2.76, -1.385, 0, 872, "time"],
  [-1.96, -0.29, 1.04, 2.11, -1.385, 1400, 436, "crest"], [0.29, 1.96, 1.04, 2.11, -1.385, 1400, 436, "crest"], [-0.85, 0.85, 1.87, 2.83, 0.252, 1400, 768, "diamond"]];
export async function winningLine(kit, { scene, groundY, real, name }) {
  const title = courseTitle(name), W = 2048, HH = 1064, serif = '"Crimson Pro", Georgia, serif', sans = '"Jost", "Helvetica Neue", Arial, sans-serif';
  try { await Promise.race([document.fonts.load('700 100px "Crimson Pro"', "THOROUGHBRED" + title), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* the fallback serif will do */ }
  const c = document.createElement("canvas"); c.width = W; c.height = HH; const g = c.getContext("2d"), navy = "#1f2b46", green = "#1f5c39", cream = "#f3ead2", gold = "#c9a14e";
  const put = (t, cx, y, size, track, fill, room, font = serif, weight = 700) => { const wide = (s) => { g.font = `${weight} ${s}px ${font}`; return [...t].reduce((a, ch) => a + g.measureText(ch).width, 0) + track * s * (t.length - 1); };
    const s = size * Math.min(1, room / wide(size)), w = wide(s); g.font = `${weight} ${s}px ${font}`; g.fillStyle = fill; g.textBaseline = "alphabetic"; let at = cx - w / 2; for (const ch of t) { g.fillText(ch, at, y - (size - s) * 0.3); at += g.measureText(ch).width + track * s; } };
  const crest = (x, y, r, ring, letter) => { g.strokeStyle = ring; g.lineWidth = r * 0.09; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = r * 0.035; g.strokeStyle = gold; g.beginPath(); g.arc(x, y, r * 0.84, 0, 7); g.stroke(); put("T", x, y + r * 0.42, r * 1.28, 0, letter, 1e4); };
  const sheet = (u, v, w, h, col, line) => { g.fillStyle = col; g.fillRect(u, v, w, h); g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(u + 15, v + 15, w - 30, h - 30); };
  const size = (p) => [Math.round((p[1] - p[0]) * PX), Math.round((p[3] - p[2]) * PX)];
  for (const p of PANELS) { const [w, h] = size(p), u = p[5], v = p[6], m = u + w / 2;
    if (p[7] === "club") { sheet(u, v, w, h, navy, gold); crest(u + 205, v + h / 2, 118, cream, cream); put("THOROUGHBRED", m + 150, v + h / 2 + 34, 178, 0.10, cream, w - 480); put("RACING CLUB", m + 150, v + h / 2 + 122, 56, 0.42, gold, w - 480, sans, 500); }
    if (p[7] === "course") { const own = title && (COLOURS[title.split(" ")[0].toLowerCase()] || SPARE[0]); sheet(u, v, w, h, own || green, gold); put(title || "THOROUGHBRED", m, v + h / 2 + 40, 210, 0.16, cream, w - 190); put(title ? "RACECOURSE" : "RACING CLUB", m, v + h / 2 + 132, 58, 0.42, gold, w - 190, sans, 500); }
    if (p[7] === "time") { g.fillStyle = green; g.fillRect(u, v, w, h); put("RACE TIME", m, v + h / 2 + 27, 84, 0.34, cream, w - 120); }
    if (p[7] === "crest" && p[0] < 0) { sheet(u, v, w, h, green, gold); }
    if (p[7] === "diamond") { g.fillStyle = cream; g.fillRect(u, v, w, h); g.strokeStyle = navy; g.lineWidth = 9; g.beginPath(); g.moveTo(u + 34, v + h / 2); g.lineTo(m, v + 20); g.lineTo(u + w - 34, v + h / 2); g.lineTo(m, v + h - 20); g.closePath(); g.stroke(); crest(m, v + h / 2, 78, navy, navy); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const parts = PANELS.map((p) => { const [w, h] = size(p), X = (a) => (p[5] + a * w) / W, Y = (a) => 1 - (p[6] + (1 - a) * h) / HH, ge = new THREE.BufferGeometry();
    const uv = p[7] === "diamond" ? [[0, 0.5], [0.5, 0], [1, 0.5], [0.5, 1]] : [[0.004, 0.01], [0.996, 0.01], [0.996, 0.99], [0.004, 0.99]];
    ge.setAttribute("position", new THREE.Float32BufferAttribute(uv.flatMap(([a, b]) => [p[0] + (p[1] - p[0]) * a, p[2] + (p[3] - p[2]) * b, p[4]]), 3));
    ge.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); ge.setAttribute("uv", new THREE.Float32BufferAttribute(uv.flatMap(([a, b]) => [X(a), Y(b)]), 2)); ge.setIndex([0, 1, 2, 0, 2, 3]); return ge; });
  const mat = new THREE.MeshLambertMaterial({ map: t }); mat.name = "edge_face"; if (real) mat.userData.sf = "plain";
  const o = new THREE.Mesh(mergeGeometries(parts), mat); o.name = "winning_line_boards"; o.receiveShadow = true;
  o.position.set(kit.at[0], groundY(kit.at[0], kit.at[1]), kit.at[1]); o.rotation.y = kit.turn * Math.PI / 180;
  // the race time, lit, in front of the board's fixed figures
  const cc = document.createElement("canvas"); cc.width = 880; cc.height = 208; const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 8; ct.generateMipmaps = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.04).translate(-11, 1.675, -1.325), new THREE.MeshBasicMaterial({ map: ct, toneMapped: true })); face.name = "race_time"; o.add(face);
  CLOCKS.push({ g: cc.getContext("2d"), t: ct, was: "" }); raceTime(0, false, "");
  scene.add(o); return o;
}
// Lit figures of seven bars each, as on the course's own board: minutes, seconds and hundredths, stopped when the winner crosses
const CLOCKS = [], BARS = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" }; let stopped = null;
export function raceTime(t, home, phase, when) {
  if (!CLOCKS.length) return;
  if (phase !== "race") { if (phase === "prelude" || phase === "stalls" || phase === "") { stopped = null; t = 0; } else if (stopped !== null) t = stopped; }
  else if (!home) stopped = null; else if (stopped === null) stopped = when ? when() : t;
  if (stopped !== null) t = stopped;
  const m = Math.floor(t / 60), s = t - m * 60, text = m + ":" + (s < 10 ? "0" : "") + (stopped === null ? s.toFixed(2).slice(0, -1) + "0" : s.toFixed(2)).slice(0);      // (running, it counts in tenths)
  for (const c of CLOCKS) { if (c.was === text) continue; c.was = text; const g = c.g, W = 880, H = 208, h = 142, w = 76, b = 17, y = 33; g.fillStyle = "#14171b"; g.fillRect(0, 0, W, H);
    const wide = [...text].reduce((a, ch) => a + (/\d/.test(ch) ? w + 28 : 42), -28); let x = (W - wide) / 2;
    for (const ch of text) { if (!/\d/.test(ch)) { g.fillStyle = "#ffe9a8"; for (const d of ch === ":" ? [0.3, 0.7] : [0.94]) g.fillRect(x - 5, y + h * d - b / 2, b, b); x += 42; continue; }
      const box = { a: [b * 0.6, 0, w - b * 1.2, b], g: [b * 0.6, (h - b) / 2, w - b * 1.2, b], d: [b * 0.6, h - b, w - b * 1.2, b], f: [0, b * 0.6, b, h / 2 - b * 0.9], b: [w - b, b * 0.6, b, h / 2 - b * 0.9], e: [0, h / 2 + b * 0.3, b, h / 2 - b * 0.9], c: [w - b, h / 2 + b * 0.3, b, h / 2 - b * 0.9] };
      for (const k of "abcdefg") { g.fillStyle = BARS[ch].includes(k) ? "#ffe9a8" : "#22262b"; const r = box[k]; g.fillRect(x + r[0], y + r[1], r[2], r[3]); } x += w + 28; }
    c.t.needsUpdate = true; }
}
