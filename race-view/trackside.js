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
        const to = STAND + Math.max(0, off) * (DEEP - STAND) / DEEP, g = groundY(s.x, s.z); s.x += u.ox * (to - off); s.z += u.oz * (to - off); s.y += groundY(s.x, s.z) - g; moved.add(s); } } }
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
