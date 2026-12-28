// Thoroughbred race view: the V2 look (11 Nov 2026). Loaded only with ?uplift=... on the address; without it the race
// view is exactly as before. Everything here is PART OF THE 3D SCENE: the light, the shadows, the ground's shading, the
// sky dome, real planting. No picture filter and no extra full-screen pass; it moves with the cameras like the rest.
//
// The big change: the world is RELIT. Blender's baked light is kept only as soft "how open to the sky is this spot"
// shading; the sun itself is worked out here, with real cast shadows from the stand, the site pieces and the trees
// (two shadow pictures taken once from the sun as the view opens, then only looked up: nothing extra is drawn each
// frame). So the sun can stand anywhere, and a "look" is just a short list of numbers: where the sun is, its colour,
// the sky, the haze. Same course, same models, any time of day or weather.
//
//   ?uplift=afternoon   (or 1) Royal afternoon: fresh blue sky, a clear warm sun, lilac shade
//   ?uplift=golden      Golden hour: a low sun raking along the stand, long shadows across the turf
//   ?uplift=storm       Storm light: the stand and the turf lit against a dark slate sky, sun patches drifting through
//   ?uplift=mist        Misty morning: silver light, the far side fading into layers of haze
//   &upoff=a,b,...      leave parts out: heath, plants, clouds (their shadows), sky, relight, crowd, turf, wear
//   &cloudAt=x,z        slide the cloud shadows (metres), for composing a still
import * as THREE from "three";
import * as FOL from "./foliage.js"; export const FOLIAGE = FOL;
import * as PHOTO from "./photo.js";      // (does nothing unless ?surf=1&deep=12)

const q = new URLSearchParams(location.search);
const OFF = (q.get("upoff") || "").split(",");
export const has = (k) => !OFF.includes(k);

// A look: all the light there is. Colours of light are linear; sky and haze colours are as they should appear.
//   sun: from the course towards the sun (x east, y up, z south; the stand faces -z)
//   sunCol: the sun's light on a surface facing it; ambSky / ambGnd: the sky's light from above, the ground's from below
//   gndSun / gndShade: what the (unlit) ground's own colours are multiplied by in the sun and in shadow
//   litTint / shadeTint: a last warm / cool push on the sunlit and shaded sides of things; rim: a thread of sunlight
//   round the edges of figures against the light
//   haze: amount (0..1), starts at (m), builds over (m), how much thicker and warmer towards the sun
const LOOKSET = {
  afternoon: {
    label: "Royal afternoon", sun: [-110, 104.5, -49.5],
    sunCol: [1.12, 1.03, 0.88], ambSky: [0.33, 0.38, 0.56], ambGnd: [0.36, 0.33, 0.27],
    gndSun: [1.03, 1.02, 0.97], gndShade: [0.5, 0.54, 0.76], litTint: [1.06, 1.03, 0.95], shadeTint: [0.86, 0.89, 1.06], rim: 0.22,
    sky: { horizon: "#f6ecdb", mid: "#bfdaf0", top: "#6ea4dc", glow: [1.0, 0.84, 0.62], cover: 0.53, edge: "#ffffff", base: "#b9c3de", thick: 0.5 },
    haze: [0.3, 120, 900, 0.5], hazeCol: "#d7dce8", hazeSun: "#f2e9da", exposure: 1.0, clouds: 0.9, catcher: ["#2a2f52", 0.46],
    crowdShade: [0.46, 0.47, 0.66],
  },
  golden: {
    label: "Golden hour", sun: [-1, 0.24, -0.22],
    sunCol: [1.9, 1.18, 0.56], ambSky: [0.25, 0.3, 0.52], ambGnd: [0.42, 0.3, 0.2],
    gndSun: [1.2, 1.04, 0.7], gndShade: [0.3, 0.36, 0.68], litTint: [1.1, 1.0, 0.86], shadeTint: [0.78, 0.84, 1.12], rim: 0.9,
    sky: { horizon: "#ffd9a8", mid: "#f3c9c0", top: "#7f9bd2", glow: [1.0, 0.72, 0.38], cover: 0.56, edge: "#ffe2c2", base: "#b79bbd", thick: 0.6 },
    haze: [0.34, 70, 600, 1.4], hazeCol: "#cbbfd2", hazeSun: "#ffd29a", exposure: 1.0, clouds: 0.0, catcher: ["#2b2452", 0.6],
    crowdShade: [0.38, 0.38, 0.62],
  },
  storm: {
    label: "Storm light", sun: [-0.85, 0.45, -0.35],
    sunCol: [1.5, 1.34, 1.05], ambSky: [0.2, 0.24, 0.34], ambGnd: [0.26, 0.27, 0.22],
    gndSun: [1.12, 1.1, 0.92], gndShade: [0.4, 0.44, 0.58], litTint: [1.06, 1.04, 0.96], shadeTint: [0.84, 0.88, 1.04], rim: 0.35,
    sky: { horizon: "#c9cfd6", mid: "#69758e", top: "#3b4560", glow: [1.0, 0.9, 0.7], cover: 0.38, edge: "#aab3c4", base: "#353d52", thick: 1.0 },
    haze: [0.36, 90, 700, 0.6], hazeCol: "#8e97aa", hazeSun: "#d6d3c8", exposure: 1.0, clouds: 1.0, cloudCover: 0.46, catcher: ["#1e2440", 0.55],
    crowdShade: [0.42, 0.44, 0.6],
  },
  mist: {
    label: "Misty morning", sun: [0.8, 0.3, -0.5],
    sunCol: [0.8, 0.72, 0.6], ambSky: [0.5, 0.52, 0.57], ambGnd: [0.4, 0.4, 0.37],
    gndSun: [1.0, 0.98, 0.93], gndShade: [0.7, 0.73, 0.82], litTint: [1.04, 1.02, 0.97], shadeTint: [0.93, 0.95, 1.03], rim: 0.5,
    sky: { horizon: "#ece6dc", mid: "#dfe2e6", top: "#b9c6d6", glow: [1.0, 0.86, 0.66], cover: 0.75, edge: "#f4f1ec", base: "#d2d6dc", thick: 0.3 },
    haze: [0.92, 15, 170, 0.6], hazeTop: 0.35, hazeCol: "#dcdcdc", hazeSun: "#f6e3c4", exposure: 1.0, clouds: 0.0, catcher: ["#3a4058", 0.3],
    crowdShade: [0.62, 0.63, 0.74],
  },
};
// The soft look (owner's choices in the landscape workshop, 11 Nov 2026; see claude/landscape-workshop-handover.md):
// a low warm sun and a lot of soft sky light, a clear sky graded from straw at the horizon to pale teal overhead, a light
// straw haze; the ground one soft brushed surface (a fine grain, and a nap of soft light and dark clouds like brushed
// suede); the trees graded dark at the foot to light at the crown, paler and flatter with distance. No bushes.
LOOKSET.soft = {
  label: "Soft afternoon", brushed: 0.32, trees: true, sun: [-0.25, 0.55, -0.85],
  sunCol: [1.2, 1.08, 0.82], ambSky: [0.52, 0.56, 0.5], ambGnd: [0.44, 0.41, 0.31],
  gndSun: [1.04, 1.02, 0.94], gndShade: [0.6, 0.67, 0.64], litTint: [1.04, 1.02, 0.96], shadeTint: [0.92, 0.96, 0.98], rim: 0.12,
  // (owner, 12 Nov: "the sky is a little too yellow": the horizon and the haze eased from straw towards cream; they were
  // #efecc6 / #dde5cb, glow 0.5 0.45 0.3, haze #efecc6 and #f3edc6)
  sky: { horizon: "#ebebd6", mid: "#dae5d2", top: "#b4d4cc", glow: [0.42, 0.42, 0.33], cover: 2, edge: "#ffffff", base: "#ffffff", thick: 0 },
  // (14 Nov, "a tiny bit grey": the haze thinner, 0.6 to 0.46, and reaching full a little further off, 520 to 600 m)
  haze: [Number(q.get("hazek") || 0.46), 70, 600, 0.15], hazeTop: 0.8, hazeCol: "#e9ebd8", hazeSun: "#eeecd4", exposure: 1.0, clouds: 0.0, catcher: ["#3a4a40", 0.36],
  crowdShade: [0.6, 0.64, 0.62],
};
// The course as a model on a table: the same world under a warm lamp, cut to a board with a painted edge, standing on
// a wooden table with the game's own cards beside it. For the moments either side of a race (the board comes alive,
// the camera dives in; afterwards it lifts back out to the table and the cards).
LOOKSET.table = {
  label: "The board on the table", table: true, sun: [0.5, 0.8, -0.42],
  sunCol: [1.3, 1.12, 0.86], ambSky: [0.4, 0.37, 0.36], ambGnd: [0.34, 0.29, 0.22],
  gndSun: [1.06, 1.02, 0.92], gndShade: [0.46, 0.47, 0.6], litTint: [1.06, 1.02, 0.94], shadeTint: [0.88, 0.89, 1.02], rim: 0.2,
  sky: { room: true, horizon: "#4a372a", mid: "#241b15", top: "#120e0b", glow: [0.5, 0.36, 0.2], cover: 2, edge: "#000000", base: "#000000", thick: 0 },
  haze: [0.0, 100, 900, 0], hazeCol: "#2b211a", hazeSun: "#2b211a", exposure: 1.0, clouds: 0.0, catcher: ["#2a2a40", 0.5],
  crowdShade: [0.5, 0.5, 0.62], heather: 0.15,
  props: { cards: [-200, -590, 4.04], cover: [-640, -110, 4.35], board: [1380, -1420, 3.0] },   // [x, z, turn]
};
const LOOK_ID = LOOKSET[q.get("uplift")] ? q.get("uplift") : "soft";      // (the game's look since 12 Nov 2026; the others by name)
// ---------- The weather (owner, 14 Nov 2026) ----------
// The soft look came out "a little too cold... Chernobyl vibes": a greenish sky, a grey-green veil of haze, blue-green
// trees. And the weather is to vary (another chat is building that). So the soft look is now a FAMILY: the same ground,
// trees, hedges and pile, under one of a few kinds of day. Each kind of day is a short list here: its light, sky and
// haze, and the colours of the grass and the leaves under it. Nothing else in the file knows which day it is.
//   fair      (the default) half-way between the cool look and the fine day
//   fine      a warm clear afternoon: soft blue overhead, a warm horizon, clear air, warm greens
//   cool      the look as it was live from 12 to 14 Nov: a pale hazy sun, sage greens
//   overcast  a bright grey day: no real sun, pale even light, cooler sage greens (close to the look before 14 Nov)
//   rain      a wet day: a low slate sky, the far side sunk in mist, deep wet greens (the look only: no falling rain)
//   summer    a summer's day, for quick ground: the fine day with a stronger sun and a bluer sky
// HOW IT IS CHOSEN: by the race's going (DAY_BY_GOING, below: Heavy rain, Softer overcast, Good fair, Quicker fine,
// Quick summer). &weather=fair|fine|cool|overcast|rain|summer on the race view's address names a day outright. With
// neither, "fair". To add a kind of day, add an entry; every field is optional and falls back to the soft look's own.
const WEATHER = {
  fine: {
    label: "Fine", sunCol: [1.3, 1.13, 0.84], ambSky: [0.44, 0.5, 0.58], ambGnd: [0.47, 0.43, 0.31],
    gndSun: [1.03, 1.01, 0.9], gndShade: [0.4, 0.46, 0.58], litTint: [1.06, 1.03, 0.95], shadeTint: [0.9, 0.94, 1.03], rim: 0.16,
    sky: { horizon: "#f6ecd4", mid: "#d3e6ea", top: "#8fc0de", glow: [0.62, 0.5, 0.3], cover: 2, edge: "#ffffff", base: "#ffffff", thick: 0 },
    haze: [0.34, 90, 720, 0.3], hazeCol: "#f0e8d4", hazeSun: "#f8e9c6", vivid: [1.2, 1.15], crowdShade: [0.44, 0.48, 0.58],
    grass: { turf: "#86b56a", roughA: "#9cc478", roughB: "#bad28a", lawn: "#a6ca80", sand: "#edc886", leaf: ["#3f6c45", "#6b9d57", "#b6d187"], leafFar: "#c9d6ae", heart: "#2e5138",
      bank: ["#a0c07c", "#97b973", "#a8be78", "#bfc784", "#cbca8c"] },
  },
  overcast: {
    label: "Overcast", sunCol: [0.62, 0.6, 0.54], ambSky: [0.86, 0.9, 0.88], ambGnd: [0.5, 0.48, 0.42],
    gndSun: [0.97, 0.98, 0.95], gndShade: [0.8, 0.84, 0.84], litTint: [1.01, 1.01, 0.99], shadeTint: [0.96, 0.98, 0.99], rim: 0.04,
    sky: { horizon: "#ecebdf", mid: "#e2e6e0", top: "#cfd8d7", glow: [0.2, 0.2, 0.18], cover: 2, edge: "#ffffff", base: "#ffffff", thick: 0 },
    haze: [0.5, 70, 560, 0.05], hazeCol: "#e6e9df", hazeSun: "#eaebde", vivid: [1.15, 1.1], catcher: ["#3a4a42", 0.24],   // (catcher: the field's own shadows, fainter with no real sun)
    grass: { turf: "#8ab374", roughA: "#98c47c", roughB: "#b5d08c", lawn: "#a9c98c", sand: "#d8c69a", leaf: ["#3d6e58", "#62996a", "#a6cb92"], leafFar: "#bfd0b4", heart: "#2b4d40",
      bank: ["#9cbc80", "#93b578", "#a2ba7c", "#b6c388", "#c0c690"] },
  },
  rain: {
    label: "Rain", sunCol: [0.3, 0.3, 0.3], ambSky: [0.74, 0.8, 0.84], ambGnd: [0.42, 0.42, 0.4],
    gndSun: [0.84, 0.87, 0.86], gndShade: [0.74, 0.78, 0.8], litTint: [1.0, 1.0, 1.0], shadeTint: [0.95, 0.97, 1.0], rim: 0.0,
    sky: { horizon: "#cfd4cf", mid: "#b3bcbe", top: "#8d999f", glow: [0.08, 0.08, 0.08], cover: 2, edge: "#ffffff", base: "#ffffff", thick: 0 },
    haze: [0.72, 40, 400, 0.0], hazeCol: "#c6cdca", hazeSun: "#c9cfcb", exposure: 0.97, vivid: [1.25, 1.15], catcher: ["#3a4444", 0.16],
    grass: { turf: "#6fa05f", roughA: "#84ad6c", roughB: "#9dbb7a", lawn: "#8db374", sand: "#c0ae86", leaf: ["#2e5943", "#4c8155", "#83ab74"], leafFar: "#a9b9a8", heart: "#24433a",
      bank: ["#84a86c", "#7ba164", "#88a668", "#9aad72", "#a3b078"] },
  },
};
// The look as it was live from 12 to 14 Nov (with the brighter grass of the 14th): kept as one end of the scale.
WEATHER.cool = {
  label: "Cool", sunCol: [1.2, 1.08, 0.82], ambSky: [0.52, 0.56, 0.5], ambGnd: [0.44, 0.41, 0.31],
  gndSun: [1.04, 1.02, 0.94], gndShade: [0.44, 0.5, 0.56], litTint: [1.04, 1.02, 0.96], shadeTint: [0.92, 0.96, 0.98], rim: 0.12,
  sky: { horizon: "#ebebd6", mid: "#dae5d2", top: "#b4d4cc", glow: [0.42, 0.42, 0.33], cover: 2, edge: "#ffffff", base: "#ffffff", thick: 0 },
  crowdShade: [0.46, 0.5, 0.56],
  haze: [0.52, 70, 560, 0.15], hazeCol: "#e9ebd8", hazeSun: "#eeecd4", vivid: [1.0, 1.0],
  grass: { ...WEATHER.overcast.grass, sand: "#e5c88e" },
};
// A day part-way between two others: every number and colour taken that far from a towards b.
function between(a, b, k) {
  const hex = (s) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
  const mix = (x, y) => {
    if (typeof x === "number" && typeof y === "number") return x + (y - x) * k;
    if (hex(x) && hex(y)) { const c = new THREE.Color(x).lerp(new THREE.Color(y), k); return "#" + c.getHexString(); }
    if (Array.isArray(x) && Array.isArray(y)) return x.map((v, i) => mix(v, y[i]));
    if (x && y && typeof x === "object" && typeof y === "object") return Object.fromEntries(Object.keys(y).map((key) => [key, key in x ? mix(x[key], y[key]) : y[key]]));
    return y;
  };
  return mix(a, b);
}
// The default day (owner, 14 Nov, shown the look as it was beside the fine day: "maybe somewhere between the two as
// default?"): fair, half-way from the cool look to the fine day. &warm=0..1 moves it, for trying.
WEATHER.fair = { ...between(WEATHER.cool, WEATHER.fine, Number(q.get("warm") || 0.5)), label: "Fair" };
// A summer's day, for quick ground (owner, 14 Nov: "quick more summer weather"): the fine day pushed a little. A stronger
// sun and deeper shade, a bluer sky, clearer air, and grass a shade drier.
WEATHER.summer = {
  ...WEATHER.fine, label: "Summer", sunCol: [1.42, 1.22, 0.88], gndSun: [1.06, 1.03, 0.9], gndShade: [0.38, 0.44, 0.58], rim: 0.2,
  sky: { ...WEATHER.fine.sky, horizon: "#f5ecd6", mid: "#c6e0ea", top: "#7db5de", glow: [0.68, 0.54, 0.32] },
  haze: [0.28, 100, 800, 0.32], catcher: ["#33443c", 0.44],
  grass: { ...WEATHER.fine.grass, turf: "#8fb768", roughA: "#a6c676", roughB: "#c6d488", lawn: "#aecb7e" },
};
// A crisp day (22 to 24 Dec 2026): the owner sent a clip of a more realistic racing game ("I'm keen we
// don't go too far this way that we lose our stylistic take"). Measured on it: the turf is a third darker than ours, so the
// horses and silks stand off it, and shade is deep and cool. Here: deeper turf, a clearer sun, real shade, soft clouds, less haze.
WEATHER.crisp = {
  ...WEATHER.fine, label: "Crisp", tufts: true, sunCol: [1.5, 1.3, 0.96], ambSky: [0.34, 0.41, 0.54], ambGnd: [0.36, 0.35, 0.25],
  gndSun: [0.77, 0.80, 0.65], gndShade: [0.22, 0.26, 0.32], litTint: [1.06, 1.02, 0.94], shadeTint: [0.84, 0.9, 1.05], rim: 0.24,
  sky: { horizon: "#eef0e6", mid: "#bcdcec", top: "#74aedb", glow: [0.6, 0.5, 0.34], puffs: true, cover: 0.45, edge: "#ffffff", base: "#dfe6ee", thick: 0.4 },
  haze: [0.24, 140, 1000, 0.3], hazeCol: "#dfe8e6", hazeSun: "#f4ecd8", vivid: [1.12, 1.1], crowdShade: [0.36, 0.41, 0.54], catcher: ["#22332c", 0.55],
  grass: { ...WEATHER.fine.grass, turf: "#84a562", roughA: "#98b56c", roughB: "#b4c480", lawn: "#a0ba76", sand: "#dfc08a", bank: ["#9ab274", "#90aa6a", "#a2b272", "#b8bf80", "#c4c488"] },
};
// WHICH DAY A RACE GETS: by its going (owner, 14 Nov: "heavy is obviously greyer and quick more summer weather"; and
// the fair day as the default, which Good ground keeps). The going is on the race view's address (&going=...: the game
// puts it there as it opens a race, game/js/ui-parts.js and lab.js); &weather=... on the address still names a day outright.
// (24 Dec 2026, owner: "looks a bit crisper which is good": every dry day takes the crisp look; the old fair, fine and
// summer days are still there by name)
const DAY_BY_GOING = { Heavy: "rain", Softer: "overcast", Good: "crisp", Quicker: "crispfine", Quick: "crispsummer" };
// quicker ground: a warmer sun; quick ground: a summer's day, bluer above, the grass a shade drier
WEATHER.crispfine = { ...WEATHER.crisp, label: "Crisp, fine", sunCol: [1.54, 1.31, 0.93], litTint: [1.08, 1.03, 0.92], hazeSun: "#f6ead0",
  sky: { ...WEATHER.crisp.sky, cover: 0.49, horizon: "#f3eddc", glow: [0.66, 0.53, 0.33] } };
WEATHER.crispsummer = { ...WEATHER.crispfine, label: "Crisp, summer", sunCol: [1.6, 1.35, 0.94],
  sky: { ...WEATHER.crispfine.sky, cover: 0.53, mid: "#b4d9ec", top: "#68a6d8" },
  grass: { ...WEATHER.crisp.grass, turf: "#8fa864", roughA: "#a5b86e", roughB: "#c2c982", lawn: "#aabd78" } };
// The day for the real-surfaces test (26 Dec, ?surf=1): the crisp day with the sun lower and ahead of the field, so it rakes across
// every surface, runs along backs and rails, and comes through the flags and tents; the shade deeper; the air thicker far off.
WEATHER.real = { ...WEATHER.crisp, label: "Real surfaces", sun: [-0.62, 0.44, -0.66], exposure: 1.10, sunCol: [2.4, 1.86, 1.12], ambSky: [0.215, 0.275, 0.41], ambGnd: [0.23, 0.21, 0.13],
  gndSun: [0.96, 0.89, 0.56], gndShade: [0.17, 0.205, 0.165], litTint: [1.09, 1.02, 0.89], shadeTint: [0.76, 0.86, 1.10], rim: 0.95,
  sky: { ...WEATHER.crisp.sky, horizon: "#f6e6c8", mid: "#a9cbe2", top: "#4a88c0", glow: [1.5, 1.08, 0.55], cover: 0.40, base: "#aebccd", thick: 0.8, real: true },
  haze: [0.46, 50, 520, 1.1], hazeCol: "#cfdce2", hazeSun: "#fbe3b4", crowdShade: [0.24, 0.27, 0.38], catcher: ["#15231c", 0.68], grass: { ...WEATHER.crisp.grass, sand: "#c9ab78" } };
// Four kinds of light to choose between (26 Dec 2026; the owner: "theres still something in just the lighting and the atmosphere
// and textures that just still doesnt feel of the high quality that im after"). Only by name: &surf=1&weather=goldmist and so on.
// grade: saturation, warmth, hue, brightness, contrast. bounce: the light the sunny ground throws up on people and boards.
// The day for the step-by-step test (&deep=...): a low sun ahead of the field, clear enough air to see the stands, real darks.
// (26 Dec, 21:19, the owner on the clip: "the light is a bit too yellow and could be a little crisper": whiter sun, clear blue-white
// horizon, about half the haze and dust, less glow, tighter shadows)
WEATHER.deep = { ...WEATHER.real, label: "Step by step", sun: [-0.84, 0.36, -0.40], exposure: 1.06, sunCol: [2.80, 2.42, 1.86], ambSky: [0.20, 0.25, 0.36], ambGnd: [0.205, 0.20, 0.155],
  gndSun: [0.99, 0.965, 0.72], gndShade: [0.165, 0.20, 0.19], litTint: [1.06, 1.02, 0.95], shadeTint: [0.80, 0.87, 1.04], rim: 1.1,
  sky: { ...WEATHER.real.sky, horizon: "#dbe5e8", mid: "#a3c3da", top: "#3f7cb6", glow: [0.62, 0.56, 0.45], cover: 0.40, edge: "#fffdf8", base: "#aab6c3", thick: 0.8 },
  haze: [0.32, 90, 560, 0.4], hazeTop: 0.9, hazeCol: "#c2d2db", hazeSun: "#e3e6e2", grass: { ...WEATHER.real.grass, turf: "#668f50" }, grade: [1.10, 0.0, -1, 1.05, 1.15], bounce: 1.0,
  air: [0.24, 0.28, 0.34], sunny: [1.42, 1.32, 1.14], thick: 0.0012 };
// The same under a wet sky (soft and heavy going, &deep=12): a photographed grey sky, hardly any sun, light from all round, soft faint shadows, damp air
WEATHER.deepwet = { ...WEATHER.deep, label: "Wet ground", exposure: 1.06, sunCol: [0.95, 0.95, 0.96], ambSky: [0.50, 0.545, 0.62], ambGnd: [0.27, 0.275, 0.25],
  gndSun: [0.66, 0.68, 0.60], gndShade: [0.40, 0.44, 0.44], litTint: [1.0, 1.0, 1.0], shadeTint: [0.92, 0.96, 1.03], rim: 0.35,
  sky: { ...WEATHER.deep.sky, horizon: "#c6cdd1", mid: "#b9c1c8", top: "#9aa5af", glow: [0.10, 0.10, 0.10] },
  haze: [0.75, 40, 420, 0.1], hazeTop: 0.95, hazeCol: "#b9c2c8", hazeSun: "#c6cbcd", crowdShade: [0.52, 0.56, 0.62], catcher: ["#26322f", 0.34], grade: [1.08, 0.0, -1, 1.05, 1.12], bounce: 0.35,
  air: [0.40, 0.43, 0.47], sunny: [0.30, 0.30, 0.31], thick: 0.0030 };
WEATHER.goldmist = { ...WEATHER.real, label: "Golden haze", sun: [-0.86, 0.30, -0.40], exposure: 1.06, sunCol: [2.9, 1.85, 0.92], ambSky: [0.27, 0.275, 0.34], ambGnd: [0.27, 0.215, 0.135],
  gndSun: [1.0, 0.85, 0.50], gndShade: [0.235, 0.235, 0.185], litTint: [1.12, 1.0, 0.83], shadeTint: [0.90, 0.89, 0.99], rim: 1.2,
  sky: { ...WEATHER.real.sky, horizon: "#f5e5cb", mid: "#dcd6c8", top: "#93b0c6", glow: [0.85, 0.58, 0.32], cover: 0.42, edge: "#fff4e0", base: "#cfc6ba", thick: 0.6 },
  haze: [1.5, 14, 210, 1.0], hazeTop: 1.0, hazeCol: "#e2dbcc", hazeSun: "#fbe4bb", grass: { ...WEATHER.real.grass, turf: "#7f9a55" }, grade: [1.08, 0.03, -2, 1.04, 1.16], bounce: 1.1 };
WEATHER.storm = { ...WEATHER.real, label: "Sun against a dark sky", sun: [0.74, 0.46, 0.30], exposure: 1.0, sunCol: [2.35, 1.86, 1.2], ambSky: [0.17, 0.205, 0.27], ambGnd: [0.19, 0.18, 0.12],
  gndSun: [1.0, 0.94, 0.60], gndShade: [0.135, 0.165, 0.155], litTint: [1.10, 1.03, 0.88], shadeTint: [0.78, 0.86, 1.06], rim: 0.5,
  sky: { ...WEATHER.real.sky, horizon: "#8c989e", mid: "#62717d", top: "#3d4b5d", glow: [0.2, 0.18, 0.12], cover: 0.24, edge: "#8a959d", base: "#46525f", thick: 1.0 },
  haze: [0.85, 60, 460, 0.0], hazeTop: 0.9, hazeCol: "#7f8c94", hazeSun: "#8f989a", grass: { ...WEATHER.real.grass, turf: "#71944e" }, grade: [1.08, 0.04, -3, 1.05, 1.18], bounce: 0.6 };
WEATHER.pearl = { ...WEATHER.real, label: "Soft pearly English day", sun: [-0.36, 0.80, -0.44], exposure: 1.10, sunCol: [1.2, 1.08, 0.90], ambSky: [0.50, 0.53, 0.58], ambGnd: [0.36, 0.335, 0.265],
  gndSun: [0.72, 0.72, 0.57], gndShade: [0.44, 0.46, 0.39], litTint: [1.04, 1.01, 0.96], shadeTint: [0.96, 0.96, 1.0], rim: 0.3,
  sky: { ...WEATHER.real.sky, horizon: "#f3ecdd", mid: "#e0e1dc", top: "#b7c5cd", glow: [0.45, 0.4, 0.3], cover: 0.30, edge: "#fbf7ee", base: "#cdd1d2", thick: 0.4 },
  haze: [1.05, 20, 330, 0.2], hazeTop: 1.0, hazeCol: "#e3e1d8", hazeSun: "#f2ead9", crowdShade: [0.5, 0.53, 0.58], catcher: ["#26352e", 0.4], grass: { ...WEATHER.real.grass, turf: "#76965a" }, grade: [1.04, 0.05, -2, 1.04, 1.16], bounce: 0.5 };
WEATHER.telly = { ...WEATHER.real, label: "Clear, as on television", sun: [0.48, 0.70, 0.40], exposure: 1.0, sunCol: [2.0, 1.8, 1.44], ambSky: [0.22, 0.27, 0.36], ambGnd: [0.22, 0.215, 0.14],
  gndSun: [0.78, 0.82, 0.56], gndShade: [0.13, 0.16, 0.14], litTint: [1.05, 1.02, 0.95], shadeTint: [0.82, 0.89, 1.05], rim: 0.2,
  sky: { ...WEATHER.real.sky, horizon: "#d5e4ec", mid: "#93bfe0", top: "#3b79ba", glow: [0.4, 0.36, 0.28], cover: 0.44, edge: "#ffffff", base: "#b4c2d0", thick: 0.7 },
  haze: [0.34, 90, 800, 0.0], hazeTop: 0.85, hazeCol: "#c9d8e0", hazeSun: "#dbe4e4", grass: { ...WEATHER.real.grass, turf: "#5f8740" }, grade: [1.10, 0.02, -2, 1.04, 1.20], bounce: 0.6 };
// overcast and rain keep their own soft light and colours, with the same standing grass
// (24 Dec, after the owner on the live game: "It doesn't look much different": the soft days had been left too pale) A grey
// sky still, but with cloud you can see, deeper wet grass and proper soft shade under the horses, people and trees
Object.assign(WEATHER.overcast, { tufts: true, gndSun: [0.76, 0.79, 0.72], gndShade: [0.5, 0.55, 0.57], litTint: [1.02, 1.01, 0.98], shadeTint: [0.9, 0.94, 1.0], rim: 0.1,
  vivid: [1.2, 1.14], crowdShade: [0.5, 0.54, 0.62], catcher: ["#26352e", 0.44], haze: [0.36, 90, 800, 0.05],
  sky: { ...WEATHER.overcast.sky, horizon: "#e6e8e0", mid: "#cdd6d8", top: "#a9b9c1", puffs: true, cover: 0.4, edge: "#eef0ec", base: "#c9d1d4", thick: 0.5 },
  grass: { ...WEATHER.overcast.grass, turf: "#7ca361", roughA: "#8bb16c", roughB: "#a6c07c", lawn: "#97b878" } });
Object.assign(WEATHER.rain, { tufts: true, gndSun: [0.68, 0.71, 0.69], gndShade: [0.48, 0.53, 0.56], shadeTint: [0.9, 0.94, 1.0], crowdShade: [0.5, 0.55, 0.62], catcher: ["#26322f", 0.34],
  haze: [0.6, 50, 480, 0.0], sky: { ...WEATHER.rain.sky, puffs: true, cover: 0.38, edge: "#c3cbcc", base: "#9aa5aa", thick: 0.5 } });
const WEATHER_ID = LOOK_ID !== "soft" ? "fair" : WEATHER[q.get("weather")] ? q.get("weather") : q.get("surf") === "1" ? (Number(q.get("deep")) > 0 ? (PHOTO.WET ? "deepwet" : "deep") : "real") : DAY_BY_GOING[q.get("going")] || "crisp";
const LOOK = LOOK_ID === "soft" ? { ...LOOKSET.soft, ...WEATHER[WEATHER_ID] } : LOOKSET[LOOK_ID];
export const gloss = LOOK_ID !== "soft" ? 0 : /^crisp/.test(WEATHER_ID) ? 1 : /overcast|rain/.test(WEATHER_ID) ? 0.55 : 0;   // how much of the sky the horses' coats mirror on this day
export const weatherId = LOOK_ID === "soft" ? WEATHER_ID : null, weathers = Object.fromEntries(Object.entries(WEATHER).map(([k, v]) => [k, v.label]));
// the colours of the grass and leaves (the other looks take the overcast day's, which were the soft look's own)
const GC = LOOK.grass || WEATHER.overcast.grass;
// how much the ground's and the leaves' colour is deepened before the view's film curve (AgX) pales it: 1 = not at all
const GSAT = Number(q.get("gsat") || (LOOK.vivid ? LOOK.vivid[0] : 1)), LSAT = Number(q.get("lsat") || (LOOK.vivid ? LOOK.vivid[1] : 1));
// ---------- The ground, by the going (owner, 14 Nov 2026) ----------
// "More wear left on the track" on heavier ground; then, on a first version that left a brown band behind the field:
// "it needs to be more patchy and sort of indented prints rather than strips". So the turf where the field has
// galloped (the wear map: see wearSetup, below) is marked with HOOF PRINTS, in patches: small dark ovals pressed into
// the grass, thick in some places and thin in others, never an even band. For each going:
//   gain: how much one horse's passing marks the map; dens: how thickly the prints lie where it is fully marked;
//   size: a print's size against a real hoof (soft ground takes a bigger, deeper print); cut: how dark a print is, and
//   col: the earth's colour in it (pale and dry on quick ground); halo: trodden earth round each print (soft ground);
//   torn: bigger ragged divots among the prints; old: prints already there from earlier races.
// (the kick-back itself, clods and dust, is in final-furlong.html: KICK_GOING.  &upoff=wear for none of this.)
const WEAR_BY_GOING = {
  Heavy:   { gain: 1.5, dens: 0.92, size: 1.2,  cut: 0.92, col: "#4b3a27", halo: 0.42, torn: 0.5,  old: 0.14 },
  Softer:  { gain: 1.2, dens: 0.72, size: 1.08, cut: 0.82, col: "#574531", halo: 0.26, torn: 0.25, old: 0.09 },
  Good:    { gain: 0.7, dens: 0.42, size: 0.95, cut: 0.5,  col: "#586040", halo: 0.06, torn: 0,    old: 0.05 },
  Quicker: { gain: 0.5, dens: 0.24, size: 0.9,  cut: 0.36, col: "#a8a678", halo: 0,    torn: 0,    old: 0.03 },
  Quick:   { gain: 0.4, dens: 0.2,  size: 0.9,  cut: 0.32, col: "#bdb489", halo: 0,    torn: 0,    old: 0.02 },
};
let WEARK = null;                  // the going's entry, once the race view has said which going it is (init)
export const lookId = LOOK_ID, looks = Object.fromEntries(Object.entries(LOOKSET).map(([k, v]) => [k, v.label]));

const M = 3;                       // metres per pixel of the site map
const RIDE = 5;                    // the mown verge beside the rail, metres
const LOW = 24;                    // within this of the rail only low planting (the tracking car films from 12 m inside it)
const v3 = (a) => new THREE.Vector3(...a), disp = (hex) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };
const TUFT_STEPS = { high: 8, medium: 5, low: 0, lightest: 0 };      // how finely the standing grass is looked for, by picture quality (none: its grain only)
export const setQuality = (level) => { U.upTuftN.value = Number(q.get("tuftn") || (TUFT_STEPS[level] ?? 5)); };
const U = {
  upTuftN: { value: 5 },
  upTime: { value: 0 }, upSite: { value: null }, upNoise: { value: null }, upCrowd: { value: null },
  upArea: { value: new THREE.Vector4() }, upCrowdArea: { value: new THREE.Vector4(0, 0, -1, -1) }, upFolk: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })() }, upOff: { value: new THREE.Vector2() },
  upSun: { value: v3(LOOK.sun).normalize() }, upSunCol: { value: v3(LOOK.sunCol) }, upAmbSky: { value: v3(LOOK.ambSky) }, upAmbGnd: { value: v3(LOOK.ambGnd) },
  upGndSun: { value: v3(LOOK.gndSun) }, upGndShade: { value: v3(LOOK.gndShade) }, upLitTint: { value: v3(LOOK.litTint) }, upShadeTint: { value: v3(LOOK.shadeTint) },
  upCrowdShade: { value: v3(LOOK.crowdShade) }, upRim: { value: LOOK.rim }, upCloudK: { value: has("clouds") ? LOOK.clouds : 0 }, upCloudCover: { value: LOOK.cloudCover || 0.49 },
  upHaze: { value: new THREE.Vector4(...LOOK.haze) }, upHazeTop: { value: LOOK.hazeTop ?? 0.85 }, upHazeCol: { value: disp(LOOK.hazeCol) }, upHorizon: { value: disp(LOOK.sky.horizon) }, upHazeSun: { value: disp(LOOK.hazeSun) },
  upSh1: { value: null }, upSh2: { value: null }, upShM1: { value: new THREE.Matrix4() }, upShM2: { value: new THREE.Matrix4() },
  upShT: { value: new THREE.Vector4(1, 1, 0.001, 0.001) },     // texel size of each shadow picture, then each one's depth allowance
};
let DETAIL = null;                 // real surfaces (surfaces.js, ?surf=1): given by the race view; without it nothing changes
export const setDetail = (d) => { DETAIL = d; d.setMood(LOOK); d.link(U); };
export const grade = LOOK.grade || null;
let BOARD = null;                  // the table look: the board's edges [x0, z0, x1, z1], and the planes that cut the ground to it
let S = null;                      // { x0, z0, W, H, data } the site map; N = { size, data } the noise
let N = null, CTX = null;

// ---------- Noise: one small tileable image, read at several sizes (in the shaders and here, so both agree) ----------
function makeNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const lattice = (period, seed) => {
    const g = new Float32Array(period * period);
    let s = seed >>> 0;
    for (let i = 0; i < g.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s / 4294967296; }
    return (u, v) => {                                   // u, v in 0..1, wraps
      const x = u * period, y = v * period, i = Math.floor(x), j = Math.floor(y);
      let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const i0 = ((i % period) + period) % period, i1 = (i0 + 1) % period, j0 = ((j % period) + period) % period, j1 = (j0 + 1) % period;
      return (g[j0 * period + i0] * (1 - a) + g[j0 * period + i1] * a) * (1 - b) + (g[j1 * period + i0] * (1 - a) + g[j1 * period + i1] * a) * b;
    };
  };
  const ch = [
    [[4, 0.6, 11], [8, 0.28, 12], [16, 0.12, 13]],       // r: big soft shapes
    [[4, 0.55, 21], [8, 0.3, 22], [16, 0.15, 23]],       // g: another set
    [[16, 0.5, 31], [32, 0.3, 32], [64, 0.2, 33]],       // b: fine
    [[6, 0.55, 41], [12, 0.3, 42], [24, 0.15, 43]],      // a: middling
  ].map((oct) => oct.map(([p, w, s]) => [lattice(p, s), w]));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + 0.5) / size, v = (j + 0.5) / size;
    for (let c = 0; c < 4; c++) {
      let x = 0; for (const [f, w] of ch[c]) x += f(u, v) * w;
      data[(j * size + i) * 4 + c] = Math.max(0, Math.min(255, Math.round((0.5 + (x - 0.5) * 1.7) * 255)));   // stretched to use the range
    }
  }
  return { size, data };
}
function noiseAt(c, u, v) {                              // as the shader's texture2D(upNoise, uv)[c], 0..1
  const n = N.size, x = u * n - 0.5, y = v * n - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
  const at = (ii, jj) => N.data[((((jj % n) + n) % n) * n + (((ii % n) + n) % n)) * 4 + c] / 255;
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

// ---------- The site map: for every 3 m of the site, how far it is from the turf, and whether it is infield heath ----------
function makeSite(COURSE, dressing) {
  const surf = COURSE.track.surface, ring = surf[0];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= 120; x1 += 120; z0 -= 120; z1 += 120;
  const W = Math.ceil((x1 - x0) / M), H = Math.ceil((z1 - z0) / M);
  const raster = (draw) => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.fillStyle = "#fff"; g.strokeStyle = "#fff";
    draw(g, (poly) => { poly.forEach(([x, z], i) => (i ? g.lineTo((x - x0) / M, (z - z0) / M) : g.moveTo((x - x0) / M, (z - z0) / M))); g.closePath(); });
    const d = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) out[i] = d[i * 4] > 127 ? 1 : 0;
    return out;
  };
  const turf = raster((g, path) => { g.beginPath(); for (const r of surf) path(r); g.fill("evenodd"); });
  const infield = raster((g, path) => { g.beginPath(); for (const r of surf.slice(1)) path(r); g.fill(); });
  // the festival inside the home straight keeps its own ground: 32 m round every piece that stands there
  const festival = raster((g) => { for (const p of (dressing && dressing.pieces) || []) { g.beginPath(); g.arc((p.x - x0) / M, (p.z - z0) / M, 32 / M, 0, Math.PI * 2); g.fill(); } });
  // distance from the turf (two sweeps, 3-4 chamfer: within a few per cent of true)
  const BIG = 1e6, d = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) d[i] = turf[i] ? 0 : BIG;
  const pass = (dir) => {
    const [ja, jb, js, ia, ib, is] = dir > 0 ? [0, H, 1, 0, W, 1] : [H - 1, -1, -1, W - 1, -1, -1];
    for (let j = ja; j !== jb; j += js) for (let i = ia; i !== ib; i += is) {
      const k = j * W + i; let v = d[k];
      const jj = j - js, ii = i - is;
      if (ii >= 0 && ii < W) v = Math.min(v, d[j * W + ii] + 3);
      if (jj >= 0 && jj < H) {
        v = Math.min(v, d[jj * W + i] + 3);
        if (ii >= 0 && ii < W) v = Math.min(v, d[jj * W + ii] + 4);
        const i2 = i + is; if (i2 >= 0 && i2 < W) v = Math.min(v, d[jj * W + i2] + 4);
      }
      d[k] = v;
    }
  };
  pass(1); pass(-1);
  // and, on the turf, how far from the infield (the inside rail): the worn strip the field runs along
  const turfD = d.slice();
  for (let i = 0; i < W * H; i++) d[i] = infield[i] ? 0 : BIG;
  pass(1); pass(-1);
  const inner = d.slice(); d.set(turfD);
  // heath = infield, off the festival; its edge softened over a few metres
  const heath = new Float32Array(W * H);
  const zone = COURSE.zones && COURSE.zones.grandstand;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = x0 + (i + 0.5) * M, z = z0 + (j + 0.5) * M;
    const stands = zone && x > zone.from - 40 && x < zone.to && z > 0 && z < zone.farEdge + 30;
    heath[k] = (infield[k] || (LOOK.table && !turf[k] && !stands)) && !festival[k] ? 1 : 0;
  }
  const blur = (src) => {
    const t = new Float32Array(W * H), o = new Float32Array(W * H), R = 3;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let k = -R; k <= R; k++) { const ii = i + k; if (ii >= 0 && ii < W) { s += src[j * W + ii]; n++; } } t[j * W + i] = s / n; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let k = -R; k <= R; k++) { const jj = j + k; if (jj >= 0 && jj < H) { s += t[jj * W + i]; n++; } } o[j * W + i] = s / n; }
    return o;
  };
  const soft = blur(heath);
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    data[i * 4] = Math.min(255, Math.round((d[i] / 3) * M / 64 * 255));       // r: metres from the turf / 64
    data[i * 4 + 1] = Math.round(soft[i] * 255);                              // g: heath
    data[i * 4 + 2] = turf[i] * 255;                                          // b: on the turf
    data[i * 4 + 3] = Math.min(255, Math.round((inner[i] / 3) * M / 32 * 255));   // a: metres from the infield / 32
  }
  return { x0, z0, x1: x0 + W * M, z1: z0 + H * M, W, H, data };
}
function siteAt(x, z) {                                   // { dist (m), heath 0..1 }, as the shader reads the map
  const fx = (x - S.x0) / M - 0.5, fz = (z - S.z0) / M - 0.5, i = Math.max(0, Math.min(S.W - 2, Math.floor(fx))), j = Math.max(0, Math.min(S.H - 2, Math.floor(fz)));
  const a = Math.max(0, Math.min(1, fx - i)), b = Math.max(0, Math.min(1, fz - j));
  const at = (c, ii, jj) => S.data[(jj * S.W + ii) * 4 + c] / 255;
  const lerp = (c) => (at(c, i, j) * (1 - a) + at(c, i + 1, j) * a) * (1 - b) + (at(c, i, j + 1) * (1 - a) + at(c, i + 1, j + 1) * a) * b;
  return { dist: lerp(0) * 64, heath: lerp(1) };
}
// the same reads the ground shader makes, so the planting sits where the ground is painted for it
const ROT = [0.8, -0.6, 0.6, 0.8];
const fields = (x, z) => {
  const n1 = noiseAt(1, x / 520, z / 520), n2 = noiseAt(3, x / 230 + 0.17, z / 230 + 0.17);
  const rx = (ROT[0] * x + ROT[2] * z) / 61, rz = (ROT[1] * x + ROT[3] * z) / 61, n3 = noiseAt(2, rx, rz);
  const path = Math.abs(noiseAt(0, x / 700 + 0.5, z / 700 + 0.5) - 0.5);
  return { n1, n2, n3, heather: n2 * 0.75 + n3 * 0.25, path };
};

export function init(ctx) {
  CTX = ctx; setQuality(ctx.quality);
  WEARK = LOOK.brushed && has("wear") ? WEAR_BY_GOING[ctx.going] || WEAR_BY_GOING.Good : null;
  // A course whose stands face the other way (the July Course) keeps its own sun on the other side of the track:
  // the look's sun follows, so it still falls on the stands' fronts and their shadow lies behind them, off the course.
  if (ctx.VIEW && ctx.VIEW.sun && ctx.VIEW.sun[2] * U.upSun.value.z < 0) U.upSun.value.z *= -1;
  N = makeNoise();
  const nt = new THREE.DataTexture(N.data, N.size, N.size, THREE.RGBAFormat);
  nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter;
  nt.generateMipmaps = true; nt.anisotropy = DETAIL && DETAIL.PHOTO.LITE ? 1 : 8;      /* (28 Dec: read eight times over at every one of some fifteen places in the ground's shader: half the cost of the grass) */ nt.colorSpace = THREE.NoColorSpace; nt.needsUpdate = true;
  U.upNoise.value = nt;
  const off = (q.get("cloudAt") || "").split(",").map(Number);
  if (off.length === 2 && off.every(Number.isFinite)) U.upOff.value.set(off[0], off[1]);
  if (LOOK.table) {
    // The board follows the course: the round course and the stands, with a margin, as one many-sided shape (the
    // straight mile runs off its edge, as on the printed board). Worked out as the tightest outline round them.
    const pts = ctx.COURSE.track.surface[0].filter(([x]) => x < 900).concat([[-290, 215], [900, 215], [900, -40]]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const sorted = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), lo = [], hi = [];
    for (const p of sorted) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of sorted.slice().reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    let hull = lo.slice(0, -1).concat(hi.slice(0, -1));
    // fewer, longer sides: drop corners that barely turn
    for (let again = true; again && hull.length > 5;) {
      again = false;
      for (let i = 0; i < hull.length; i++) {
        const a = hull[(i + hull.length - 1) % hull.length], b = hull[i], c = hull[(i + 1) % hull.length];
        const turn = Math.abs(cross(a, b, c)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) || 1);
        if (turn < 0.2 || Math.hypot(c[0] - b[0], c[1] - b[1]) < 90) { hull.splice(i, 1); again = true; break; }
      }
    }
    // push every side out by d metres: the corners are where neighbouring sides, moved out, meet
    const grow = (poly, d) => {
      const n = poly.length, lines = poly.map((a, i) => { const b = poly[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; return [a[0] + nx * d, a[1] + nz * d, b[0] - a[0], b[1] - a[1]]; });
      return lines.map((l, i) => { const m = lines[(i + n - 1) % n], den = m[2] * l[3] - m[3] * l[2], t = ((l[0] - m[0]) * l[3] - (l[1] - m[1]) * l[2]) / den; return [m[0] + m[2] * t, m[1] + m[3] * t]; });
    };
    const edge = grow(hull, 125), n = edge.length;
    const planes = edge.map((a, i) => { const b = edge[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; return new THREE.Plane(new THREE.Vector3(nx, 0, nz), -(nx * a[0] + nz * a[1])); });
    BOARD = { edge, planes, grow, inside: (x, z, m = 0) => planes.every((p) => p.normal.x * x + p.normal.z * z + p.constant > m) };
    ctx.renderer.localClippingEnabled = true;
  }
  if (has("relight")) {
    // the sun stands where the look says: the view's own sun (the horses', crowd's and trees' light, and the field's
    // moving shadows) follows; the sky's light and the ground's bounce take the look's colours
    ctx.sunOffset.copy(U.upSun.value).multiplyScalar(160);
    const sc = v3(LOOK.sunCol), sp = Math.max(sc.x, sc.y, sc.z);
    ctx.sun.color.setRGB(sc.x / sp, sc.y / sp, sc.z / sp); ctx.sun.intensity = Math.PI * sp;
    const ak = v3(LOOK.ambSky), ap = Math.max(ak.x, ak.y, ak.z), ag = v3(LOOK.ambGnd);
    ctx.hemi.color.setRGB(ak.x / ap, ak.y / ap, ak.z / ap); ctx.hemi.groundColor.setRGB(ag.x / ap, ag.y / ap, ag.z / ap); ctx.hemi.intensity = Math.PI * ap;
    ctx.renderer.toneMappingExposure *= LOOK.exposure;
  }
  // things this file doesn't shade keep the view's plain haze: give it the look's strength and reach
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float fogFactor = ${LOOK.haze[0].toFixed(3)} * (1.0 - exp(-max(vFogDepth - fogNear, 0.0) / fogFar));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif`;
  if (ctx.scene.fog) { ctx.scene.fog.near = LOOK.haze[1]; ctx.scene.fog.far = LOOK.haze[2]; }
  if (has("sky")) newSky(ctx);
  wearSetup(ctx);
  console.log("uplift look:", LOOK_ID, LOOK_ID === "soft" ? "weather " + WEATHER_ID + ", going " + (ctx.going || "?") : "", OFF.filter(Boolean).length ? "without " + OFF.join(",") : "");
}
// the site map needs to know where the festival's pieces stand, so it is made once the course's files are in
function site(dressing) {
  S = makeSite(CTX.COURSE, dressing);
  const st = new THREE.DataTexture(S.data, S.W, S.H, THREE.RGBAFormat);
  st.magFilter = st.minFilter = THREE.LinearFilter; st.colorSpace = THREE.NoColorSpace; st.needsUpdate = true;
  U.upSite.value = st; U.upArea.value.set(S.x0, S.z0, S.x1, S.z1);
}
// A galloping horse leans into a turn, but only by a hint: the whole model tips as one piece, so anything like
// life-size (it was 1.7 times life, up to 17 degrees) reads as a horse falling over (owner, 13 Nov: "really odd").
// Now a third of life and never more than 3 degrees. turn: how fast the course's direction changes, radians a metre.
export const lean = (turn, v) => THREE.MathUtils.clamp(Math.atan((v * v * turn) / 9.81) * LEAN, -0.052, 0.052);
const LEAN = Number(q.get("lean") ?? 0.3);
const _hz = new THREE.Color();
export function update(t, camera) {
  U.upTime.value = t;
  if (camera) for (const m of PILES) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(camera.position) < PILE_FAR + s.radius; }
  if (camera) flatSwitch(camera);
  if (camera && BLADES) bladesFollow(camera);
  // a long lens looks through a lot of air: thin the haze for it, or the far rail washes out (as the view's own haze does)
  if (camera) U.upHaze.value.x = LOOK.haze[0] * THREE.MathUtils.clamp(camera.fov / 26, 0.28, 1) * (LOOK.label === "Wet ground" ? THREE.MathUtils.clamp(camera.fov / 18, 0.4, 1) : 1);      // (27 Dec 2026: a wet day through the longest lens was one grey sheet)
  // things this file doesn't shade (the turf thrown up by hooves) take the view's own haze: keep its colour the look's
  if (CTX.scene.fog) { const h = U.upHazeCol.value; CTX.scene.fog.color.setRGB(h.x, h.y, h.z, THREE.LinearSRGBColorSpace); }
}

// ---------- Shaders ----------
function chain(mat, key, fn) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r); fn(sh); };
  mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : "") + "|up:" + key;
  mat.userData.up = key;
  return mat;
}
const COMMON = `
uniform sampler2D upSite, upNoise, upCrowd, upSh1, upSh2;
uniform mat4 upShM1, upShM2;
uniform vec4 upArea, upCrowdArea, upHaze, upShT;
uniform vec3 upHorizon, upSun, upSunCol, upAmbSky, upAmbGnd, upGndSun, upGndShade, upLitTint, upShadeTint, upCrowdShade, upHazeCol, upHazeSun;
uniform vec2 upOff; uniform float upTime, upCloudK, upCloudCover, upRim, upHazeTop;
varying vec3 vUpP; varying vec3 vUpN; varying float vUpH;
const vec3 UPLUM = vec3(0.3, 0.59, 0.11);
// soft cloud shadows: big shapes a few hundred metres across, drifting with a light wind; 0 in the sun, 1 in shade
float upCloud(vec2 w) {
  vec2 p = w + upOff + upTime * vec2(4.6, 1.9);
  float a = texture2D(upNoise, p / 1500.0).r, b = texture2D(upNoise, p / 620.0 + 0.31).g;
  return smoothstep(upCloudCover, upCloudCover + 0.11, a * 0.6 + b * 0.4) * upCloudK;
}
// Is the sun on this point? The two shadow pictures (the home straight, sharp; the whole course, softer), each read
// nine times round the point so shadows have a soft edge. 1 in the sun, 0 in shadow.
float upMapVis(sampler2D m, mat4 M, vec3 p, float tx, float bias) {
  vec4 c = M * vec4(p, 1.0); vec3 s = c.xyz * 0.5 + 0.5;
  if (s.x < 0.004 || s.x > 0.996 || s.y < 0.004 || s.y > 0.996 || s.z > 1.0) return -1.0;
  float lit = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) lit += step(s.z - bias, texture2D(m, s.xy + vec2(float(i), float(j)) * tx * 1.4).r);
  return lit / 9.0;
}
float upVis(vec3 p, vec3 n) {
  // (26 Dec 2026: walls the sun only grazes looked up their own shadow and came out striped: a wall steps further off itself)
  vec3 o = p + n * (0.3 + 0.8 * (1.0 - abs(n.y)) * (1.0 - clamp(dot(n, upSun), 0.0, 1.0))) + upSun * 0.3;
  float a = upMapVis(upSh1, upShM1, o, upShT.x, upShT.z);
  if (a < 0.0) { a = upMapVis(upSh2, upShM2, o + n * 0.5 + upSun * 0.5, upShT.y, upShT.w); if (a < 0.0) a = 1.0; }
  return a * (1.0 - upCloud(p.xz));
}
// The haze, in place of the view's plain one: it builds with distance, and towards the sun it is thicker and takes
// the sun's colour, so the far side of the course sits back in layers.
vec3 upHazed(vec3 col, float depth) {
  vec3 vd = normalize(vUpP - cameraPosition);
  float s = pow(max(dot(vd, upSun), 0.0), 3.0);
  float f = upHaze.x * (1.0 - exp(-max(depth - upHaze.y, 0.0) / upHaze.z)) * (1.0 + upHaze.w * s);
  f *= mix(1.0, upHazeTop, smoothstep(0.0, 45.0, vUpP.y));          // mist lies low: roofs and tree tops stand clear of it
  col = mix(col, mix(upHazeCol, upHazeSun, s), min(f, 0.96));
  return mix(col, upHorizon, smoothstep(1300.0, 3600.0, depth) * step(0.001, upHaze.x));   // the far ground meets the sky's own horizon
}
`;
const HAZE = `#ifdef USE_FOG
  gl_FragColor.rgb = upHazed(gl_FragColor.rgb, vFogDepth);
#endif`;
const f3 = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(", ")})`;
// The turf close to (30 Nov 2026; owner, of the target still: "it's about getting better texture", "slightly soft grass
// colour", and of a first try at blades, "a bit too fuzzy"). lane: how far the mown lanes are drawn apart (1 = as the
// bake has them) about the brightness ref; near: the size of turf one dot of the screen covers (metres) under which the
// blades show in full, and over which not at all; cell: the two speckles' repeat (metres); speckle, shade, tips: how
// strong the blades' light and dark, the shade between them and their paler tips are; sat, tint: the turf's colour
// softened. Checking aid: &turfk=lane,speckle,shade,tips,sat,r,g,b
const TURF = (() => { const k = (q.get("turfk") || "").split(",").map(Number), v = (i, d) => (Number.isFinite(k[i]) && q.get("turfk") ? k[i] : d);
  return { ref: 0.33, lane: v(0, 2.6), near: [0.02, 0.07], cell: [2.4, 1.0], speckle: v(1, 0.06), shade: v(2, 0.04), tips: v(3, 0.05), sat: v(4, 0.9), tint: [v(5, 1.05), v(6, 1.07), v(7, 1.02)] }; })();
const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
// The ground. which: "turf" (the course's turf beyond the baked ground), "far" (plain grass), "baked" (the baked ground).
// The ground is drawn in its own colours (no lamp on it), so here it is told where the sun reaches it.
export function patchGround(mat, which) {
  const nap = LOOK.brushed || 0;
  const bank = !!(mat.userData && mat.userData.bank);       // a grassy bank (the Dyke): the nap much quieter on its slopes
  const pileU = (mat.userData && mat.userData.pile) || null;   // one layer of the bank's grass pile (see pile(), below)
  const heath = has("heath") && which !== "turf" && !nap, turf = has("turf") && which !== "far" && !nap, crowd = has("crowd"), relight = has("relight");
  const wearK = nap && which !== "far" && !pileU ? WEARK : null;   // how the turf shows wear, on this going
  const blades = !!nap && which !== "far" && !pileU && has("blades");   // the turf's grass close to (&upoff=blades: as before)
  const blade = !!(mat.userData && mat.userData.blade);        // (surfaces.js: real blades, coloured as the ground they grow from)
  const tufts = !!nap && !!LOOK.tufts && !pileU && !bank && !blade;       // grass that stands up (the crisp day), on the course and on the rough ground beyond its rails
  const lawn = (CTX.lawn || [0.5988, 0.7357, 0.4041]);
  const body = `
  { vec2 w = vUpP.xz; float upDbgL = 0.0;
    vec4 sm = texture2D(upSite, (w - upArea.xy) / (upArea.zw - upArea.xy));
    float dist = sm.r * 64.0, off = 1.0 - sm.b;
    float n1 = texture2D(upNoise, w / 520.0).g;
    float n3 = texture2D(upNoise, mat2(0.8, -0.6, 0.6, 0.8) * w / 61.0).b;
    ${pileU ? `
    { // the pile: this layer shows only where a blade reaches up to it (fewer the higher the layer), each blade leaning
      // its own way; deeper at the root, paler and a touch of straw at the tip, and no two blades quite one tone
      if (vUpPile < 0.03) discard;
      vec2 ln = (texture2D(upNoise, w / 9.0).rg - 0.5) * upPile.x * upPile.x * 0.22;
      vec4 st = texture2D(upStrand, (w + ln) / ${Number(q.get("pilecell") || 4.5).toFixed(2)});
      if (st.r < mix(0.2, 0.88, upPile.x)) discard;
      diffuseColor.rgb *= mix(${Number(q.get("pileroot") || 0.62).toFixed(2)}, 1.1, upPile.x) * (0.94 + 0.12 * st.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${f3(lin("#dedaa6"))} * dot(diffuseColor.rgb, UPLUM) / 0.68, ${Number(q.get("piletip") || 0.3).toFixed(2)} * smoothstep(0.45, 1.0, upPile.x)); }` : ""}
    ${relight && which === "baked" ? `
    { // the bake painted soft shadows on this ground for the sun it was baked under: lift them out (the dark at the
      // very foot of things stays), so the look's own sun can lay its shadows
      float bl = dot(diffuseColor.rgb, UPLUM), ref = mix(0.5, 0.17, sm.b);
      diffuseColor.rgb *= clamp(ref / max(bl, 0.04), 1.0, 1.9); }` : ""}
    ${heath ? `
    float n2 = texture2D(upNoise, w / 230.0 + 0.17).a, n4 = texture2D(upNoise, w / 13.0).b;
    float lum = ${which === "baked" ? "clamp(dot(diffuseColor.rgb, UPLUM) / 0.58, 0.0, 1.1)" : "1.0"};
    // the mown verge beside the rail, cut in bands along it; its edge wanders a little
    float ride = 1.0 - smoothstep(${(RIDE - 0.4).toFixed(1)}, ${(RIDE + 0.4).toFixed(1)}, dist + (n3 - 0.5) * 1.6);
    vec3 lawn = ${f3(lawn)} * (1.0 + 0.055 * cos(dist * 3.14159 / 2.5));
    // rough grass in two greens, dappled; straw where it has dried; a blush of heather here and there
    vec3 rough = mix(${f3(lin("#6c8a39"))}, ${f3(lin("#98ab52"))}, smoothstep(0.3, 0.7, n3)) * (0.88 + 0.24 * n4);
    rough = mix(rough, ${f3(lin("#c4b96c"))}, 0.65 * smoothstep(0.55, 0.72, n1 * 0.55 + n4 * 0.45));
    float hz = smoothstep(0.58, 0.66, n2 * 0.75 + n3 * 0.25);
    vec3 heathC = mix(rough, ${f3(lin("#94779f"))}, ${(LOOK.heather ?? 0.5).toFixed(2)} * hz * smoothstep(0.35, 0.6, n4));
    // mown paths winding through it
    float pth = 1.0 - smoothstep(0.011, 0.017, abs(texture2D(upNoise, w / 700.0 + 0.5).r - 0.5));
    heathC = mix(heathC, lawn * 1.03, pth);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(heathC, lawn, ride) * lum, sm.g * step(0.5, off));
    // the foot of the rail: a little shade where the turf meets the ground beside it
    diffuseColor.rgb *= 1.0 - 0.13 * step(0.5, off) * (1.0 - smoothstep(0.0, 1.8, dist));` : ""}
    ${turf ? `{ float onT = ${which === "turf" ? "1.0" : "sm.b"};
      diffuseColor.rgb *= 1.0 + onT * (0.09 * n1 - 0.045);       // nothing big is one flat colour
      // where the field runs, a few metres off the inside rail, the turf is a shade paler and drier
      float inD = sm.a * 32.0, worn = onT * smoothstep(0.3, 1.6, inD) * (1.0 - smoothstep(3.0, 7.5, inD + (n3 - 0.5) * 3.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.07, 0.86), worn * 0.55);
      // and it is cut up by hooves: small dark prints, thickest on that strip, a scatter across the rest
      float print = smoothstep(0.8, 0.87, texture2D(upNoise, w / 6.0 + 0.4).b) * onT * (0.08 + 0.92 * worn);
      diffuseColor.rgb *= 1.0 - 0.22 * print;
      // mown grass answers the light: looking towards the sun it glows paler and warmer, looking away it is deeper
      // and cooler; and it lightens into the distance, as the blades hide the earth between them
      vec3 V = normalize(vec3(cameraPosition.x - w.x, cameraPosition.y, cameraPosition.z - w.y));
      float back = dot(normalize(-V.xz + 1e-5), normalize(upSun.xz)) * 0.5 + 0.5, graze = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.93, 0.965, 1.0), vec3(1.10, 1.07, 0.90), back) * (1.0 + 0.12 * graze), onT * 0.85); }` : ""}
    ${nap ? `{ // the brushed ground: one soft surface. A fine grain; and a nap, the pile lying this way and that after a hand has
      // brushed it: broad soft clouds with wispy edges, finer clouds inside them, faint strokes along the brushing.
      // On the mown turf the same, much quieter, so the lanes still show.
      float onT = ${which === "turf" ? "1.0" : which === "far" ? "0.0" : "sm.b"};
      // its colours: the turf a soft sage (keeping its mown lanes and the bake's shading); the rough ground inside the
      // course a paler sage drifting to straw
      float lum0 = dot(diffuseColor.rgb, UPLUM);
      upDbgL = lum0 * 0.25;
      ${blades ? `// (30 Nov 2026, the graphics overhaul's target still) the mown lanes drawn out: the bake has them, a shade
      // apart; here the light lanes are lighter and the dark ones darker
      float lumT = mix(lum0, ${TURF.ref.toFixed(3)} * pow(max(lum0, 0.001) / ${TURF.ref.toFixed(3)}, ${TURF.lane.toFixed(2)}), onT);` : "float lumT = lum0;"}
      // (owner, 14 Nov: "a tiny bit grey... some of the grass in particular the middle of ascot... a bit more brightness
      // without losing its stylistic charm": the turf a shade fresher (it was #8fad79); the rough ground inside the
      // course greener and lighter (it was #a3bb8a to #b9c694); the nap lifts more than it darkens; less haze)
      diffuseColor.rgb = mix(diffuseColor.rgb, ${f3(lin(q.get("turfc") ? "#" + q.get("turfc") : GC.turf))} * (lumT / 0.33) * 1.03, 0.8 * onT);
      ${which === "turf" ? "float hm = 0.0;" : `float hm = sm.g * step(0.5, off);
      vec3 rough = mix(${f3(lin(q.get("rougha") ? "#" + q.get("rougha") : GC.roughA))}, ${f3(lin(q.get("roughb") ? "#" + q.get("roughb") : GC.roughB))}, smoothstep(0.3, 0.7, n1));
      diffuseColor.rgb = mix(diffuseColor.rgb, rough * clamp(lum0 / ${which === "baked" ? "0.5" : "0.33"}, 0.6, 1.12), hm);`}
      // ground that is neither turf nor rough grass (the festival's trodden ground, the lawns): brushed more lightly
      float upPlain = (1.0 - onT) * (1.0 - hm);
      ${which === "turf" || bank ? "" : `{ // plain ground takes the day's colours too, keeping the bake's light and shade: where the
        // bake is sandy (the festival's trodden ground; it read grey-beige) a warmer, lighter ground with a breath of the
        // lawn in it; where it is plain grass (lawns, the ground outside the course) the day's lawn green. Paths and
        // paving, which are grey in the bake, keep their grey.
        float upWarm = diffuseColor.r / max(diffuseColor.g, 0.01), upChroma = (max(diffuseColor.r, diffuseColor.g) - diffuseColor.b) / max(lum0, 0.05);
        float upSand = upPlain * smoothstep(0.03, 0.12, upChroma) * smoothstep(0.9, 1.0, upWarm);
        float upLawn = upPlain * smoothstep(0.05, 0.16, upChroma) * (1.0 - smoothstep(0.86, 0.96, upWarm));
        // (owner, 14 Nov: "can we warm up the festival ground": from a greenish cream, which came out stone grey, to a
        // warm sand, and taken most of the way to it)
        diffuseColor.rgb = mix(diffuseColor.rgb, ${f3(lin(q.get("sandc") ? "#" + q.get("sandc") : GC.sand))} * (lum0 / 0.62), ${Number(q.get("sandg") || 0.85).toFixed(2)} * upSand) * (1.0 + 0.07 * upSand);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${f3(lin(GC.lawn))} * clamp(lum0 / ${which === "baked" ? "0.5" : "0.64"}, 0.6, 1.15), ${Number(q.get("lawng") || 0.75).toFixed(2)} * upLawn);
        ${DETAIL && DETAIL.MASS && q.get("fest") !== "0" ? `// (27 Dec: behind the rail, a racecourse lawn worn by feet, not a beach: grass, thin and strawy where most people walk, bare only here and there)
        float wg = texture2D(upNoise, w / 37.0).r * 0.5 + texture2D(upNoise, w / 11.0 + 0.3).g * 0.3 + texture2D(upNoise, w / 3.1).b * 0.2, gr = smoothstep(0.36, 0.56, wg);
        vec3 lw = ${f3(lin(GC.lawn))} * (lum0 / 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, mix(lw * vec3(1.10, 0.92, 0.66), lw * vec3(0.90, 0.92, 0.80), gr), upSand * mix(0.48, 0.90, gr));` : ""} }`}
      vec2 wv = w + (texture2D(upNoise, w / 400.0).rg - 0.5) * 28.0;
      float a = texture2D(upNoise, wv / 42.0).r, b = texture2D(upNoise, wv / 13.0 + 0.3).g;
      float st = texture2D(upNoise, vec2(wv.x * 0.25, wv.y * 1.5) / 9.0).a;
      float g1 = texture2D(upNoise, w / 11.0).b, g2 = texture2D(upNoise, w / 3.6 + 0.6).b;
      // (seen edge-on, by a long lens low over the turf, the clouds pile up into stripes: there the turf's nap eases off)
      float upEdge = smoothstep(0.02, 0.16, normalize(vec3(cameraPosition.x - w.x, cameraPosition.y - vUpP.y, cameraPosition.z - w.y)).y);
      // (and far off, where the rough ground's clouds shrink to a repeating ripple, they ease off too)
      float upFarG = 1.0 - 0.6 * smoothstep(350.0, 900.0, distance(cameraPosition.xz, w));
      float k = ${(nap * (bank ? Number(q.get("banknap") || 0.45) : 1)).toFixed(3)} * mix(0.8 * mix(0.55, 1.0, upEdge) * upFarG * ${bank ? "1.0" : "mix(1.0, 0.6, upPlain)"}, 0.45 * mix(${Number(q.get("napfar") || 0.35).toFixed(2)}, 1.0, upEdge), onT), gk = mix(1.0, 0.5, onT);
      ${tufts ? "k *= mix(mix(1.0, 0.6, hm), 0.45, onT); gk *= mix(1.0, 0.5, max(onT, hm));" : ""}   // (tufts: grass shows as grass, so far less painted cloud)
      float tone = mix(1.0 - k * ${Number(q.get("napdark") || 0.65).toFixed(2)}, 1.0 + k * 0.9, smoothstep(0.34, 0.66, a));
      tone *= 1.0 + k * 0.45 * (smoothstep(0.3, 0.7, b) * 2.0 - 1.0);
      tone *= 1.0 + k * 0.25 * (smoothstep(0.3, 0.7, st) * 2.0 - 1.0);
      tone *= 1.0 + gk * (0.08 * (smoothstep(0.3, 0.7, g1) * 2.0 - 1.0) + 0.06 * (smoothstep(0.3, 0.7, g2) * 2.0 - 1.0));
      diffuseColor.rgb *= tone;
      ${blades ? `{ // the turf close to: grass, not felt. Where one dot of the screen covers less than a few centimetres of
        // turf (the long lens on the field, the finish), the blades show: a fine speckle of lighter and darker greens, a
        // few paler tips, a little shade down between them. Further off it melts away into the brushed ground as before
        // (the speckle is a picture that averages itself with distance, so nothing shimmers), and the turf's colour is
        // a shade softer and yellower wherever it is seen.
        vec2 bdx = dFdx(w), bdy = dFdy(w);
        float bfw = sqrt(abs(bdx.x * bdy.y - bdx.y * bdy.x)), bnear = onT * (1.0 - smoothstep(${TURF.near[0].toFixed(3)}, ${TURF.near[1].toFixed(3)}, bfw));
        vec4 b1 = texture2D(upStrand, w / ${TURF.cell[0].toFixed(2)}), b2 = texture2D(upStrand, mat2(0.8, -0.6, 0.6, 0.8) * w / ${TURF.cell[1].toFixed(2)} + 0.37);
        float bs = b1.r * 0.55 + b2.g * 0.45 - 0.5;
        diffuseColor.rgb *= 1.0 + bnear * (${(2 * TURF.speckle).toFixed(3)} * bs - ${TURF.shade.toFixed(3)} * smoothstep(0.7, 0.9, b2.b));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.12, 0.86), bnear * ${TURF.tips.toFixed(3)} * smoothstep(0.72, 0.92, b1.g));
        float bl = dot(diffuseColor.rgb, UPLUM);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(bl), diffuseColor.rgb, ${TURF.sat.toFixed(3)}) * ${f3(TURF.tint)}, onT); }` : ""}
      ${tufts ? `{ // (test, 22-24 Dec) grass that stands up: the eye's line is followed down through the last few
        // centimetres above the ground, and stops at the first blade it meets. So from low down each blade is an upright
        // stroke, pale at the tip and dark at the foot, with no geometry at all. Fades to a fine grain further off.
        vec3 tv = cameraPosition - vec3(w.x, vUpP.y, w.y); float td = length(tv);
        vec2 lean = tv.xz / max(tv.y, 0.05); lean *= min(1.0, 14.0 / max(length(lean), 0.001));
        float upG = (1.0 - onT) * smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.r) * smoothstep(0.03, 0.1, diffuseColor.g - diffuseColor.b);   // any other grass, as green as it is
        float tw = max(onT, 0.8 * max(hm, upG));
        vec2 tx = dFdx(w), ty = dFdy(w); float px = abs(tx.x * ty.y - tx.y * ty.x) / max(max(length(tx), length(ty)), 1e-6);   // the ground one dot of the screen covers, its short side: a long lens far off sees the blades too
        float tn = upTuftN < 1.0 ? 0.0 : tw * (1.0 - smoothstep(0.026, 0.078, px));
        float big = texture2D(upNoise, w / 1.7).b * 0.6 + texture2D(upNoise, w / 0.62 + 0.4).g * 0.4;                    // clumps
        if (tn > 0.01) {
          float H = 0.05 * mix(0.55, 1.35, smoothstep(0.3, 0.7, big)), lod = clamp(log2(px / 0.0117), 0.0, 5.0), hit = 0.0, kind = 0.5;
          for (int i = 0; i < 8; i++) {
            if (float(i) >= upTuftN${DETAIL ? " || td > 45.0" : ""}) break;
            float hh = 1.0 - (float(i) + 0.5) / upTuftN;
            vec4 g = textureLod(upStrand, (w + lean * hh * H) / 1.5, lod);
            float bl = g.r * 0.7 + g.g * 0.3;
            if (bl > 0.52 + 0.42 * hh) { hit = hh; kind = g.b; break; }
          }
          ${DETAIL ? "{ float fr = smoothstep(16.0, 45.0, td); hit *= 1.0 - 0.88 * fr; kind = mix(kind, 0.5, 0.85 * fr); }      // (28 Dec: far off only a rare blade is met, and on a sharper picture each one was a pale speck, which he finds distracting)" : ""}
          float shade = mix(0.62, 1.24, smoothstep(0.0, 0.75, hit)) * mix(0.86, 1.14, kind);
          diffuseColor.rgb *= mix(vec3(1.0), shade * mix(vec3(0.92, 0.98, 0.9), vec3(1.1, 1.05, 0.82), hit * kind), tn);
        }
        { // the grain as it is seen from above or through a long lens: the same speckle, drawn at whatever size a couple of
          // dots of the screen cover, so it is never a blur and never too fine to hold still. Gone by the far distance.
          float ga = tw * smoothstep(0.008, 0.022, px) * (1.0 - smoothstep(0.12, 0.45, px));
          if (ga > 0.01) {
            float oc = log2(max(px, 0.004) / 0.0117) + 1.15, o0 = floor(oc), c0 = 1.5 * exp2(o0), c1 = c0 * 2.0;
            vec4 s0 = textureGrad(upStrand, w / c0, tx / c0, ty / c0), s1 = textureGrad(upStrand, w / c1 + 0.31, tx / c1, ty / c1);
            float g = mix(s0.r * 0.6 + s0.g * 0.4, s1.r * 0.6 + s1.g * 0.4, oc - o0) - 0.5;
            diffuseColor.rgb *= 1.0 + ga * 1.15 * g * mix(vec3(1.0), vec3(1.08, 1.0, 0.8), step(0.0, g)); } }
        float gr = texture2D(upStrand, w / 5.0).r * 0.5 + texture2D(upStrand, w.yx / 13.0).g * 0.5 - 0.5;                 // the grain further off
        diffuseColor.rgb *= 1.0 + tw * (mix(0.85, 0.34, tn / max(tw, 0.01)) * gr + 0.09 * (big - 0.5));   /* (further off: grain, not cloud) */ }` : ""}
      ${wearK ? `{ // the turf where the field has galloped over it (and a scatter of older marks): hoof prints pressed into
        // the grass, in patches. Two scatterings of prints of different spacing laid over each other, so no grid shows;
        // how many of them are there depends on how much the spot has been run over and on a patchiness of its own.
        // Far off the prints are too small to draw one by one: there the patch just takes their average tone.
        float wr = ${WEAR ? "texture2D(upWear, (w - upWearArea.xy) / (upWearArea.zw - upWearArea.xy)).r" : "0.0"};
        float old = ${wearK.old.toFixed(3)} * smoothstep(0.42, 0.8, n3 * 0.6 + g1 * 0.4);
        float W = clamp(wr * ${wearK.gain.toFixed(3)} + old, 0.0, 1.0) * onT;
        float pn = texture2D(upNoise, w / 7.3 + 0.13).a * 0.62 + texture2D(upNoise, mat2(0.6, -0.8, 0.8, 0.6) * w / 2.9).g * 0.38;
        float p = W * mix(0.06, 1.0, smoothstep(0.36, 0.56, pn)) * ${wearK.dens.toFixed(3)};
        // (how much ground one pixel covers, as the side of a square: low over the turf a pixel is long and thin, and
        // a print still shows as a dab; a little way off the prints are drawn a shade bigger so they still read)
        vec2 wdx = dFdx(w), wdy = dFdy(w);
        float fw = sqrt(abs(wdx.x * wdy.y - wdx.y * wdy.x)), fine = 1.0 - smoothstep(0.07, 0.17, fw), grow = clamp(fw / 0.045, 1.0, 1.6);
        vec3 pr = vec3(0.0);
        if (p > 0.004 && fine > 0.0) {
          float blur = 0.5 * max(length(wdx), length(wdy)) * smoothstep(0.05, 0.12, max(length(wdx), length(wdy)));
          pr = upPrints(w, 0.44, p, ${wearK.size.toFixed(2)} * grow, blur);
          vec3 p2 = upPrints(mat2(0.83, 0.56, -0.56, 0.83) * w + 3.7, 0.61, p * 0.9, ${(wearK.size * 1.08).toFixed(2)} * grow, blur);
          pr = vec3(max(pr.x, p2.x), pr.x > p2.x ? pr.y : p2.y, max(pr.z, p2.z));
        }
        vec3 earth = ${f3(lin(wearK.col))};
        ${wearK.torn ? `{ // on soft ground, here and there among the prints, a bigger ragged divot
          float d1 = texture2D(upNoise, w / 2.7 + 0.21).b, d2 = texture2D(upNoise, mat2(0.6, -0.8, 0.8, 0.6) * w / 1.1).b;
          float th = mix(1.0, 0.7, p * ${wearK.torn.toFixed(2)});
          float tn = smoothstep(th, th + 0.05, d1 * 0.6 + d2 * 0.4) * fine;
          pr.x = max(pr.x, tn); pr.y = mix(pr.y, 0.8 + 0.4 * d2, step(pr.x, tn + 0.001)); }` : ""}
        // near to: the prints themselves, and the trodden earth round each; far off: their average over the patch
        float halo = mix(p * 0.55, pr.z, fine) * ${wearK.halo.toFixed(3)};
        float cut = mix(p * p * 0.5, pr.x, fine) * ${wearK.cut.toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, earth * 1.3, halo);
        diffuseColor.rgb = mix(diffuseColor.rgb, earth * mix(1.0, pr.y, fine), cut);
        ${q.get("updebug") === "wear" ? "diffuseColor.rgb = vec3(wr, p, cut);" : ""} }` : ""} }` : ""}
    ${DETAIL && !pileU && nap && which === "baked" ? DETAIL.EDGE(f3(lin(GC.turf)), "sm.b") : ""}
    ${DETAIL && !blade && !pileU && nap ? `{ float onT = ${which === "turf" ? "1.0" : which === "far" ? "0.0" : "sm.b"};` + DETAIL.GROUND + "}" : ""}
    ${DETAIL && nap && (bank || pileU) ? DETAIL.BANK : DETAIL && !pileU && nap && which !== "turf" ? DETAIL.VERGE(f3(lin(GC.turf)), f3(lin(GC.roughA)), which === "far" ? "0.0" : "sm.b", blade) : ""}
    ${DETAIL && !pileU && nap ? (blade && DETAIL.TURFB || DETAIL.TURF).replace("ONTURF", which === "turf" ? "1.0" : which === "far" ? "0.0" : "sm.b").replaceAll("SFWR", wearK && WEAR ? "texture2D(upWear, (w - upWearArea.xy) / (upWearArea.zw - upWearArea.xy)).r" : "0.0") : ""}
    ${DETAIL && !pileU && nap && DETAIL.PHOTO.WET ? `{ float onW = ${which === "turf" ? "1.0" : which === "far" ? "1.0" : "sm.b"};` + DETAIL.PHOTO.wetGround(blade) + "}" : ""}
    ${relight ? `float upV = ${DETAIL && !pileU ? "sfWorldSun" : "upVis"}(vec3(w.x, vUpP.y, w.y), vec3(0.0, 1.0, 0.0));` : `float upV = 1.0 - upCloud(w);`}
    ${DETAIL && !pileU && !blade ? DETAIL.SHADE : ""}
    ${crowd ? `{ vec2 cu = (w - upCrowdArea.xy) / (upCrowdArea.zw - upCrowdArea.xy);        // the people's shadows
      if (cu.x > 0.0 && cu.x < 1.0 && cu.y > 0.0 && cu.y < 1.0) { vec4 cs = texture2D(upCrowd, cu);
        diffuseColor.rgb *= mix(vec3(1.0), upCrowdShade, max(min(cs.r, 1.0) * 0.85 * upV, cs.g * 0.5)); } }` : ""}
    diffuseColor.rgb *= mix(upGndShade, upGndSun, upV);
    ${GSAT !== 1 ? `// (the view's film curve, AgX, drains bright colours towards grey: the ground's colour is deepened to meet it)
    diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, UPLUM)), diffuseColor.rgb, ${GSAT.toFixed(2)}), 0.0);` : ""}
    ${q.get("updebug") === "vis" ? "diffuseColor.rgb = vec3(upV);" : q.get("updebug") === "shade" ? "diffuseColor.rgb = mix(upGndShade, upGndSun, upV);" : q.get("updebug") === "lum" && nap ? "diffuseColor.rgb = vec3(upDbgL);" : ""}
  }`;
  if (q.get("updebug") === "src" && which === "baked") console.log("uplift src:" + body);
  if (BOARD) mat.clippingPlanes = BOARD.planes;              // the table look: the ground stops at the board's edge
  return chain(mat, "ground-" + which + (bank ? "-bank" : "") + (pileU ? "-pile" : "") + LOOK_ID + OFF.join("") + (DETAIL ? DETAIL.key : "") + (blade ? "-blade" : ""), (sh) => {
    Object.assign(sh.uniforms, U);
    if (DETAIL && !pileU) { Object.assign(sh.uniforms, DETAIL.U, { sfK: DETAIL.TURF_U.sfK, sfDust: DETAIL.TURF_U.sfDust, sfDustR: DETAIL.TURF_U.sfDustR, sfLine: DETAIL.TURF_U.sfLine, sfLineL: DETAIL.TURF_U.sfLineL }, DETAIL.PHOTO.GROUND_U, DETAIL.PHOTO.SKY_U); if (DETAIL.PHOTO.WET && !blade && nap) sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", DETAIL.PHOTO.PUDDLE); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D sfTex, upFolk;" + DETAIL.PHOTO.GROUND_HEAD(LOOK.sun) + DETAIL.TURF_HEAD + "\n" + (blade ? "" : DETAIL.SHADE_HEAD)); }
    if (blades || tufts) { sh.uniforms.upStrand = { value: strandTex() }; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D upStrand; uniform float upTuftN;"); }
    if (pileU) {
      sh.uniforms.upPile = pileU; sh.uniforms.upStrand = { value: strandTex() };
      // (the layer stands this much above the ground: nothing at the bank's foot, nothing far from the camera)
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPile; uniform vec3 upPile; varying float vUpPile;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec3 upW0 = (modelMatrix * vec4(transformed, 1.0)).xyz; vUpPile = aPile * (1.0 - smoothstep(upPile.z * 0.6, upPile.z, distance(upW0, cameraPosition))); transformed.y += upPile.y * upPile.x * vUpPile; }");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 upPile; uniform sampler2D upStrand; varying float vUpPile;");
    }
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vUpP; varying vec3 vUpN; varying float vUpH;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n{ vUpP = (modelMatrix * vec4(transformed, 1.0)).xyz; vUpN = vec3(0.0, 1.0, 0.0); vUpH = 0.0; }");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + (DETAIL && !pileU ? COMMON.replace("// The haze, in place of the view's plain one", DETAIL.WORLD_SUN + "// The haze, in place of the view's plain one") : COMMON) + (wearK && WEAR ? "uniform sampler2D upWear; uniform vec4 upWearArea;\n" : "") + (wearK ? PRINTS : ""))
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + body)
      .replace("#include <fog_fragment>", HAZE);
  });
}

// One scattering of hoof prints. The ground is cut into squares (cell metres across); a square has a print in it if
// its own random number is under p; the print sits somewhere in its square, turned its own way, a little bigger or
// smaller than the next. Gives (the print, its tone from toe to heel, the trodden ground round it).
const PRINTS = `
float upHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 upPrints(vec2 w, float cell, float p, float size, float blur) {
  vec2 g = w / cell, id = floor(g);
  float h1 = upHash(id);
  if (h1 > p) return vec3(0.0);
  float h2 = upHash(id + 17.3), h3 = upHash(id + 41.7), h4 = upHash(id + 73.1);
  vec2 d = (fract(g) - 0.5 - (vec2(h2, h3) - 0.5) * 0.42) * cell;
  float a = h4 * 6.2832, c = cos(a), s = sin(a); d = vec2(d.x * c + d.y * s, d.y * c - d.x * s);
  float k = size * (0.85 + 0.35 * h3);
  // a hoof: an oval about 15 cm by 12, pressed deepest at the toe, open and shallow at the heel
  // (blur: half of what one pixel covers on the ground, at its longest. A print smaller than that is drawn as wide as
  // the pixel and as much fainter, which is how it would really look from there, and it does not flicker as the camera moves)
  vec2 rad = vec2(0.078, 0.062) * k + blur;
  float r = length(d / rad);
  float m = (1.0 - smoothstep(0.72, 1.0, r)) * mix(0.55, 1.0, smoothstep(-0.06, 0.02, d.x / k)) * (0.062 * k) / rad.y;
  float tone = mix(1.12, 0.72, smoothstep(-0.05, 0.07, d.x / k));
  return vec3(m, tone, 1.0 - smoothstep(0.9, 2.1, r));
}
`;
// ---------- Track wear: the turf remembers where the field has run ----------
// A picture of the whole course from above, black to begin with (about a metre a pixel; one number a pixel). As the
// race is run, every horse leaves a soft trail in it; the turf's shader reads it and cuts the grass up there, by the
// going (WEAR_BY_GOING). The trail is painted from the race's own timeline, so jumping into the middle of a race (a still,
// a test page) paints everything run so far, and the replay of the finish is run over ground already cut up.
// Nothing is read back from the graphics card and nothing is uploaded: a few dozen dots are drawn into the picture a frame.
let WEAR = null;
function wearSetup({ COURSE, renderer, quality }) {
  if (!WEARK || quality === "lightest") return;
  const ring = COURSE.track.surface[0];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= 12; x1 += 12; z0 -= 12; z1 += 12;
  const most = (quality === "low" ? 2.2e6 : 4.6e6), cap = Math.min(4096, renderer.capabilities.maxTextureSize);
  const mpp = Math.max(Number(q.get("wearm") || 0.8), Math.sqrt((x1 - x0) * (z1 - z0) / most), (x1 - x0) / cap, (z1 - z0) / cap);
  const w = Math.ceil((x1 - x0) / mpp), h = Math.ceil((z1 - z0) / mpp);
  const rt = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  rt.texture.colorSpace = THREE.NoColorSpace;
  const MAX = 4096, R = Math.max(0.85, mpp * 1.25);          // a trail's half width, metres
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(MAX * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { area: { value: new THREE.Vector4(x0, z0, x1, z1) }, px: { value: 2 * R / mpp } },
    vertexShader: "uniform vec4 area; uniform float px; varying float vA; void main(){ vA = position.y; gl_Position = vec4((position.xz - area.xy) / (area.zw - area.xy) * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = px; }",
    fragmentShader: "varying float vA; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float k = max(1.0 - dot(d, d), 0.0); gl_FragColor = vec4(1.0, 1.0, 1.0, vA * k * k); }",
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(pts);
  WEAR = { rt, sc, cam: new THREE.Camera(), geo, pos, n: 0, MAX, R, t: 0, last: null, renderer, mpp };
  U.upWear = { value: rt.texture }; U.upWearArea = { value: new THREE.Vector4(x0, z0, x1, z1) };
  wearReset();
  console.log("uplift wear map:", w, "x", h, "at", mpp.toFixed(2), "m a pixel");
}
function wearFlush(clear) {
  const { renderer, rt, sc, cam, geo } = WEAR;
  if (!WEAR.n && !clear) return;
  const was = renderer.getRenderTarget(), auto = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
  renderer.setRenderTarget(rt);
  if (clear) { renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.setClearColor(col, al); }
  if (WEAR.n) {
    geo.attributes.position.needsUpdate = true; geo.setDrawRange(0, WEAR.n);
    renderer.autoClear = false; renderer.render(sc, cam); renderer.autoClear = auto;
  }
  renderer.setRenderTarget(was);
  WEAR.n = 0;
}
// a fresh course: before the off, and when a still jumps back to an earlier moment
export function wearReset() { if (WEAR && WEAR.used !== false) { WEAR.t = 0; WEAR.last = null; WEAR.n = 0; WEAR.used = false; wearFlush(true); } }
// t: the race clock; at(t): every runner then, as [x, z, speed] in the world. Paints what has been run since last time.
export function wear(t, at) {
  if (!WEAR || t <= WEAR.t + 1e-4) return;
  const STEP = 0.12, sp = WEAR.R * 0.5, a0 = 0.4 / 2.1;      // one horse's passing leaves about 0.4 along the middle of its trail
  let a = WEAR.last || at(WEAR.t);
  for (let ta = WEAR.t; ta < t - 1e-6;) {
    const tb = Math.min(t, ta + STEP), b = at(tb);
    for (let i = 0; i < b.length && i < a.length; i++) {
      const [ax, az] = a[i], [bx, bz, v] = b[i], d = Math.hypot(bx - ax, bz - az);
      if (v < 3 || d < 0.02 || d > 6) continue;                // standing in the stalls, pulling up to a walk, or a jump in the timeline
      const n = Math.max(1, Math.round(d / sp)), k = a0 * (d / n) / sp;
      for (let j = 1; j <= n; j++) {
        if (WEAR.n >= WEAR.MAX) wearFlush(false);
        const f = j / n, o = WEAR.n++ * 3, h = hash2(ax + j, az, 7.7) - 0.5;
        // (x, strength, z): a little to one side or the other of the horse's middle, as its feet fall
        WEAR.pos[o] = ax + (bx - ax) * f + (bz - az) / d * h * 0.5; WEAR.pos[o + 1] = k; WEAR.pos[o + 2] = az + (bz - az) * f - (bx - ax) / d * h * 0.5;
      }
    }
    a = b; ta = tb;
  }
  WEAR.t = t; WEAR.last = a; WEAR.used = true;
  wearFlush(false);
}

// Things lit by the view's own lamps (trees, hedge, boards, crowd, rails, horses): the sun reaches them only where the
// shadow pictures say it does (so the stand's shadow falls across the crowd, and trees shade each other), their sunlit
// and shaded sides take different colours, and a thread of sunlight runs round their edges against the light.
const TONE_LIT = `
  { vec3 upNv = normalize(normal), upNw = normalize(transpose(mat3(viewMatrix)) * upNv);
    float upV = upVis(vUpP, upNw);/*SFV*/
    outgoingLight -= reflectedLight.directDiffuse * (1.0 - upV);
    float upD = dot(reflectedLight.directDiffuse, UPLUM) * upV, upI = dot(reflectedLight.indirectDiffuse, UPLUM);
    float upLit = smoothstep(0.08, 0.5, upD / (upD + upI + 1e-4));
    outgoingLight *= mix(upShadeTint, upLitTint, upLit);
    float upRimK = pow(1.0 - max(dot(upNv, normalize(vViewPosition)), 0.0), 3.0) * smoothstep(-0.35, 0.45, dot(upNw, upSun)) * upV;
    outgoingLight += diffuseColor.rgb * upSunCol * upRimK * upRim; }`;
// Baked scenery (the stand, the site pieces, the finish): Blender's light is kept only as how open each spot is to
// the sky (deep under a balcony: dark; out in the open: full), and the sun is worked out afresh: its angle on each
// wall, with a clean step from shade into light, and its cast shadows. Walls darken a little where they meet the ground.
const TONE_BAKED = `
  { float upL = dot(reflectedLight.indirectDiffuse, UPLUM);
    float upOpen = min(upL / (1.0 + upL / 0.45) / 0.27, 1.1);
    vec3 upN = normalize(vUpN); if (!gl_FrontFacing) upN = -upN;/*SFN*/
    float upNL = dot(upN, upSun);
    float upV = upNL > 0.0 ? upVis(vUpP, upN) : 0.0;/*SFV*/
    float upLit = smoothstep(0.0, 0.28, upNL) * (0.78 + 0.22 * upNL) * upV;
    vec3 upAmb = mix(upAmbGnd, upAmbSky, upN.y * 0.5 + 0.5) * upOpen;
    reflectedLight.indirectDiffuse = (upAmb * mix(upShadeTint, vec3(1.0), upLit) + upSunCol * upLit * mix(0.75, 1.0, min(upOpen, 1.0))) * mix(0.84, 1.0, smoothstep(0.0, 2.6, vUpP.y)); }`;
const TONE_CROWD = `
  { outgoingLight *= mix(0.7, 1.06, smoothstep(0.0, 1.55, vUpH));              // darker towards the feet: the mass has a base
    #ifdef USE_FOG
    float upFar = smoothstep(70.0, 330.0, vFogDepth);                            // far off the speckle calms into a mass
    outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, UPLUM)) * vec3(1.0, 0.985, 0.97), 0.4 * upFar);
    #endif
  }`;
// The trees of the soft look ("C and F" in the workshop): each graded up its height, dark at the foot of the crown to
// light at the top, keeping a little of its own leaf-to-leaf tone; then, further off, paler and flatter, in layers.
const TREE_COL = `
  { if (diffuseColor.g > diffuseColor.r * 0.75) {                                  // leaves (the poplars' yellow tips too), not bark
      float upT = smoothstep(2.4, 10.6, vUpH);
      vec3 upG = mix(${f3(lin(GC.leaf[0]))}, ${f3(lin(GC.leaf[1]))}, smoothstep(0.0, 0.5, upT)); upG = mix(upG, ${f3(lin(GC.leaf[2]))}, smoothstep(0.5, 1.0, upT));
      diffuseColor.rgb = upG * 0.97 * clamp(dot(diffuseColor.rgb, UPLUM) / 0.27, 0.6, 1.35);
      diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, UPLUM)), diffuseColor.rgb, ${LSAT.toFixed(2)}), 0.0); } }`;
// Their form (owner, 11 Nov: "the trees in the 3d look flat again"): under this look's soft light every side of a crown
// was nearly the same tone. Each lobe is modelled again: fuller and warmer on the side towards the sun, deeper and
// cooler away from it, darker underneath where it hangs over the lobe below. Only far off do they ease into flat tones.
const TREE_FAR = `
  { vec3 upTn = normalize(transpose(mat3(viewMatrix)) * normalize(normal));
    float upSide = smoothstep(-0.5, 0.8, dot(upTn, upSun)), upUnder = smoothstep(-0.95, 0.45, upTn.y);
    vec3 upForm = mix(vec3(0.6, 0.67, 0.7), vec3(1.12, 1.08, 0.98), upSide) * mix(0.72, 1.0, upUnder);
    #ifdef USE_FOG
    float upFarT = smoothstep(260.0, 900.0, vFogDepth);
    outgoingLight *= mix(upForm, vec3(0.92), 0.55 * upFarT);
    outgoingLight = mix(outgoingLight, ${f3(lin(GC.leafFar))} * (0.62 + 0.38 * smoothstep(2.4, 10.6, vUpH)), 0.4 * upFarT);
    #else
    outgoingLight *= upForm;
    #endif
  }`;
// Festival canvas: the piece's own pastel (its batch colour) laid on in stripes running up each roof slope, the canvas
// between them left as it is; walls stay plain. The slope is read from the surface itself, so every face of a pointed
// roof gets stripes running up it.
const TENT = `
  { vec3 upCanvas = diffuseColor.rgb;
    #include <color_fragment>
    vec3 upFn = normalize(cross(dFdx(vUpO), dFdy(vUpO))); if (upFn.y < 0.0) upFn = -upFn;
    vec2 upAcross = normalize(vec2(-upFn.z, upFn.x) + 1e-5);
    float upRoof = smoothstep(0.12, 0.3, upFn.y) * (1.0 - smoothstep(0.985, 0.999, upFn.y));
    float upBand = smoothstep(0.42, 0.5, abs(fract(dot(vUpO.xz, upAcross) / ${Number(q.get("stripe") || 1.4).toFixed(2)}) - 0.5) * 2.0);
    diffuseColor.rgb = mix(upCanvas, diffuseColor.rgb, upRoof * upBand); }`;
// the day's air, in screen colour: the haze, and the sky's horizon the far ground fades into (the long views use them)
export function airColours() { return { haze: U.upHazeCol.value, horizon: U.upHorizon.value }; }
// the trees' greens on this day (a wood's canopy beyond the belts, drawn by the race view, is graded in them)
export function leafPalette() { return LOOK.trees ? { leaf: GC.leaf, heart: GC.heart, far: GC.leafFar } : null; }
export const light = () => ({ U, COMMON });      // (the day's light, for things that bring their own shader: crowd-pics.js)
export function patchLit(mat, kind = "") {
  if (mat.userData.up) return mat;
  const relight = has("relight"), crowd = kind === "crowd" && has("crowd"), tree = kind === "tree" && LOOK.trees;
  const baked = mat.isMeshBasicMaterial;                       // baked scenery: unlit colour x Blender's light
  const flat = !!mat.userData.flatTrees;                       // far trees as flat pictures: each point says how high up its tree it is
  const tent = !!mat.userData.tent;                            // festival canvas: striped in its piece's own pastel (see festival())
  return chain(mat, "lit" + kind + (mat.userData.real ? "real" + mat.userData.real + (mat.userData.low ? "low" : "") : "") + (flat ? "flat" : "") + (tent ? "tent" : "") + LOOK_ID + OFF.join("") + (DETAIL ? DETAIL.key + DETAIL.kindOf(mat, kind) + DETAIL.nameKey(mat) : ""), (sh) => {
    Object.assign(sh.uniforms, U);
    if (tent) sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vUpO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvUpO = position;");
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vUpP; varying vec3 vUpN; varying float vUpH;" + (flat ? " attribute float aUpH;" : ""))
      .replace("#include <fog_vertex>", `#include <fog_vertex>
      { vUpP = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz); vUpH = ${flat ? "aUpH" : "position.y"};
        vec3 upn = normal;
        #ifdef USE_BATCHING
          upn = mat3(batchingMatrix) * upn;
        #endif
        #ifdef USE_INSTANCING
          upn = mat3(instanceMatrix) * upn;
        #endif
        vUpN = mat3(modelMatrix) * upn; }`);
    let f = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + COMMON).replace("#include <fog_fragment>", HAZE);
    if (mat.userData.real) { FOL.shade(sh, f, mat); return; }      // (test look: trees, bushes and hedges in real leaves)
    if (relight && baked && mat.lightMap) f = f.replace("reflectedLight.indirectDiffuse *= diffuseColor.rgb;", TONE_BAKED + "\n reflectedLight.indirectDiffuse *= diffuseColor.rgb;");
    if (!baked && tree) f = f.replace("#include <color_fragment>", "#include <color_fragment>\n" + TREE_COL);
    if (tent) f = f.replace("#include <common>", "#include <common>\nvarying vec3 vUpO;").replace("#include <color_fragment>", TENT);
    if (!baked) f = f.replace("#include <opaque_fragment>", (relight ? TONE_LIT : "") + (crowd ? TONE_CROWD : "") + (tree ? TREE_FAR : "") + "\n#include <opaque_fragment>");
    if (DETAIL) { const g = DETAIL.lit(sh, f, mat, kind, baked); if (g !== f) f = g.replace("// The haze, in place of the view's plain one", DETAIL.WORLD_SUN + "// The haze, in place of the view's plain one").replaceAll("/*SFV*/", " sfV = upV;").replaceAll("upVis(vUpP, upNw)", "sfWorldSun(vUpP, normalize(vUpN) * (gl_FrontFacing ? 1.0 : -1.0))").replaceAll("upVis(vUpP, upN)", "sfWorldSun(vUpP, normalize(vUpN) * (gl_FrontFacing ? 1.0 : -1.0))").replaceAll("/*SFN*/", " upN = sfNrm; upOpen = max(pow(min(upOpen, 1.0), 1.5), 0.06);"); }
    sh.fragmentShader = f;
  });
}

// ---------- The soft look's trees ----------
// Trees built as trees (tools/blender/tree_workshop.py, export_soft_trees.py): the crown is a couple of hundred flat
// cards, each carrying a cut-out picture of a clump of leaves, hung along the boughs. They are drawn with that picture
// (anything clearer than its edge is left out), and are otherwise the trees' usual material, so the grading by
// height, the form and the haze all apply.
let CARD_MAT = null;
function cardMat(low = true) {
  if (FOL.ON) return low ? FOL.low() : FOL.crown();
  if (!CARD_MAT) {
    const tex = new THREE.TextureLoader().load("assets/trees/leaf_clumps.png"); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false;
    CARD_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: 0.4 }); CARD_MAT.userData.leafCards = true;
  }
  return CARD_MAT;
}
export function treeMaterial(geo, base, treeMat, under) {
  if (FOL.ON && LOOK.trees && !under) return FOL.treeMaterial(base);
  if (!LOOK.trees || under || !/_crown/.test(base) || !geo.attributes.uv || !geo.attributes.color || geo.attributes.position.count % 8 !== 0 || !geo.userData.cards && !isCards(geo)) return null;
  return cardMat();
}
// the card crowns are told from the old solid ones by their vertex colours: a card's are grey
function isCards(geo) { const c = geo.attributes.color; geo.userData.cards = Math.abs(c.getX(0) - c.getY(0)) < 0.01 && Math.abs(c.getY(0) - c.getZ(0)) < 0.01; return geo.userData.cards; }

// ---------- The low greenery, in the trees' own foliage ----------
// Owner, 12 Nov: "all the greenery should be of the same style". Under the new trees the belts still had the old
// understorey (a smooth dark ball under every tree) and the old hedge (a smooth rounded bank). Both are now the
// trees' clumps of leaves (the kit's thicket_* and tuft_*, tools/blender/export_soft_trees.py).
const firstGeo = (kit, name) => { let g = null; const n = kit.scene.getObjectByName(name); if (n) n.traverse((o) => { if (!g && o.isMesh) g = o.geometry; }); return g; };
const hash2 = (x, z, k) => { const v = Math.sin(x * 12.9898 * k + z * 78.233) * 43758.5453; return v - Math.floor(v); };
// The understorey: which thickets the kit has (none: the game keeps its own).
export function thickets(kit) {
  if (!LOOK.trees || !has("low")) return null;
  const names = ["thicket_a", "thicket_b"].filter((n) => firstGeo(kit, n + "_leaves") && firstGeo(kit, n + "_core"));
  return names.length ? names : null;
}
// One thicket under each of these belt trees: a bank of bushes over a dark heart, turned and sized tree by tree.
// A long hedge or belt planted as one piece is drawn whole however little of it is in view. With the real leaves it is planted in squares, and one
// out of view costs nothing; on the lighter version a square far off keeps every other tuft (28 Dec, for phones).
const PLOTS = [];
function plantOut(inst, { scene, LAYERS }) {
  if (!FOL.ON) { inst.computeBoundingSphere(); scene.add(inst); LAYERS.trees.push(inst); return; }
  const by = new Map(), m = new THREE.Matrix4(); for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, m); const k = Math.floor(m.elements[12] / 130) + "_" + Math.floor(m.elements[14] / 130); if (!by.has(k)) by.set(k, []); by.get(k).push(m.clone()); }
  const small = inst.geometry.index.count / 3 < 60;
  for (const l of by.values()) { const o = new THREE.InstancedMesh(inst.geometry, inst.material, l.length), step = 7, order = []; for (let s = 0; s < step; s++) for (let i = s; i < l.length; i += step) order.push(l[i]); order.forEach((x, i) => o.setMatrixAt(i, x)); o.computeBoundingSphere(); scene.add(o); LAYERS.trees.push(o); if (small && FOL.LEAN) PLOTS.push([o, l.length]); }
  inst.dispose();
}
export function placeThickets(kit, name, ts, { scene, LAYERS, groundY, treeMat }) {
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [part, mat] of [["_leaves", cardMat()], ["_core", FOL.ON ? FOL.core() : treeMat]]) {
    const inst = new THREE.InstancedMesh(firstGeo(kit, name + part), mat, ts.length);
    ts.forEach((t, i) => {
      const h = hash2(t.x, t.z, 3.3), s = (t.s0 || t.s) * (0.9 + 0.3 * h);
      qt.setFromAxisAngle(up, ((t.turn || 0) + 70 + 360 * h) * Math.PI / 180);
      inst.setMatrixAt(i, m4.compose(p.set(t.x, groundY(t.x, t.z) + (t.dy || 0) - 0.2, t.z), qt, sc.set(s, s * (0.85 + 0.3 * hash2(t.x, t.z, 5.1)), s)));
    });
    plantOut(inst, { scene, LAYERS });
  }
}
// The belt hedge: the smooth bank stays as the hedge's dark heart, and tufts of leaves stand all over its top and
// shoulders, so its outline is leaves against the trees behind and the dark shows between them as depth.
const HEDGE_PER = 0.6, WALL_FROM = Number(q.get("hedgewall") || 0.5);   // (3 Dec) see dressHedge
export function dressHedge(mesh, kit, { scene, LAYERS, distToRails, quality }) {
  if (!LOOK.trees || !has("low") || !kit) return;
  const tufts = ["tuft_a", "tuft_b", "tuft_c"].map((n) => firstGeo(kit, n)).filter(Boolean);
  if (!tufts.length) return;
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index, M = mesh.matrixWorld;
  // (owner, 21 Nov: "the hedges are not aligning brightness to trees when in the foreground.. should be rendering the
  // same") the heart was a fixed dark green, never graded or hazed as the trees are. It is now shaded as a tree's leaves
  // (afterBuild gives it the trees' lighting): a neutral grey here, a little lighter up its height, which the trees'
  // grading turns into the same greens as the foot of the crowns behind it, the same form and the same haze far off.
  if (col) { for (let i = 0; i < col.count; i++) { const k = 0.3 + 0.08 * Math.min(Math.max(pos.getY(i) / 3.5, 0), 1); col.setXYZ(i, k, k, k); } col.needsUpdate = true; }
  mesh.material.userData.foliage = true; if (FOL.ON) mesh.material = FOL.core();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  // (tufts to the square metre; fewer on the lighter settings)
  // (owner, 3 Dec: "the low level bushes are still lumpy things rather than matching the graphics of the trees") the
  // smooth bank showed through a thin scatter of tufts (0.34 to the square metre) as plain green lumps. Now HEDGE_PER
  // to the square metre, a little larger and more varied, and the face towards the track dressed from WALL_FROM m up,
  // so the bank is leaves all over, as the trees are, with the dark only as depth between them
  const per = Number(q.get("hedge") || HEDGE_PER) * ({ low: 0.5, lightest: 0.3 }[quality] || 1), LIFT = 5, spots = tufts.map(() => []);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const nTri = (idx ? idx.count : pos.count) / 3;
  for (let t = 0; t < nTri; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); c.fromBufferAttribute(pos, i2).applyMatrix4(M);
    n.subVectors(b, a).cross(e.subVectors(c, a)); const area = n.length() / 2;
    if (area < 1e-6) continue;
    n.multiplyScalar(1 / (area * 2)); if (n.y < 0) n.negate();
    // the top and shoulders all over; of the walls, only the one seen from the track, and only above the boards
    const wall = n.y < 0.3;
    if (wall) {
      e.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      if (!distToRails || e.y < WALL_FROM) continue;
      if (distToRails(e.x + n.x * 2, e.z + n.z * 2) > distToRails(e.x - n.x * 2, e.z - n.z * 2)) n.negate();   // (out of the hedge, towards the track)
      if (distToRails(e.x + n.x * 6, e.z + n.z * 6) > distToRails(e.x, e.z)) continue;
    }
    let k = area * per * (wall ? 1.5 : 1); k = Math.floor(k) + (rnd() < k - Math.floor(k) ? 1 : 0);
    for (; k > 0; k--) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const off = wall ? 0.35 : 0;
      spots[Math.floor(rnd() * tufts.length)].push([a.x + (b.x - a.x) * u + (c.x - a.x) * v + n.x * off, a.y + (b.y - a.y) * u + (c.y - a.y) * v - (wall ? 0.3 : 0), a.z + (b.z - a.z) * u + (c.z - a.z) * v + n.z * off, rnd(), rnd()]);
    }
  }
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let count = 0;
  tufts.forEach((geo, gi) => {
    const list = spots[gi]; if (!list.length) return; count += list.length;
    const inst = new THREE.InstancedMesh(geo, cardMat(), list.length);
    list.forEach(([x, y, z, r1, r2], i) => { const s = 0.9 + 0.8 * r2 * r2; inst.setMatrixAt(i, m4.compose(p.set(x, y - LIFT * s - 0.15, z), qt.setFromAxisAngle(up, r1 * 6.283), sc.set(s, s * (0.85 + 0.3 * r1), s))); });
    plantOut(inst, { scene, LAYERS });
  });
  console.log("uplift: hedge dressed with", count, "tufts");
}

// Clipped hedges that a course lists as plain boxes (Newmarket's enclosures): the same tufts, smaller, along the top
// and down both faces, over the box darkened as the hedge's heart. Returns the heart's colour for the box, or null
// to leave the box as it is (walls and copings, or the old low level with &upoff=low).
export function dressBoxes(colour, list, kit, { scene, LAYERS, groundY, quality }) {
  if (!LOOK.trees || !has("low") || !kit) return null;
  const c = new THREE.Color(colour);
  if (!(c.g > c.r * 1.08 && c.g > c.b * 1.08)) return null;
  const tufts = ["tuft_a", "tuft_b", "tuft_c"].map((n) => firstGeo(kit, n)).filter(Boolean);
  if (!tufts.length) return null;
  const dens = ({ low: 0.6, lightest: 0.4 }[quality] || 1), LIFT = 5, spots = tufts.map(() => []);
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [x, z, L, D, y0, y1, yaw] of list) {
    // (along the hedge and across it, on the ground)
    const ux = Math.cos(yaw), uz = -Math.sin(yaw), vx = -uz, vz = ux, gy = groundY(x, z), h = y1 - y0;
    const size = Math.min(1.6, Math.max(0.8, h));
    const put = (along, across, y) => spots[Math.floor(rnd() * tufts.length)].push([x + ux * along + vx * across, gy + y, z + uz * along + vz * across, rnd(), (0.4 + 0.2 * rnd()) * size]);
    const nTop = Math.max(2, Math.round(L * 1.7 * dens)), nSide = Math.max(2, Math.round(L * 1.2 * dens));
    for (let i = 0; i < nTop; i++) put(((i + rnd()) / nTop - 0.5) * L, (rnd() - 0.5) * D * 0.5, y1 + 0.02);
    for (const side of [-1, 1]) for (let i = 0; i < nSide; i++) put(((i + rnd()) / nSide - 0.5) * L, side * (D / 2 + 0.05), y0 + h * (0.45 + 0.3 * rnd()));
  }
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let count = 0;
  tufts.forEach((geo, gi) => {
    const l = spots[gi]; if (!l.length) return; count += l.length;
    const inst = new THREE.InstancedMesh(geo, cardMat(), l.length);
    l.forEach(([x, y, z, r1, s], i) => inst.setMatrixAt(i, m4.compose(p.set(x, y - LIFT * s - 0.1 * s, z), qt.setFromAxisAngle(up, r1 * 6.283), sc.set(s, s, s))));
    plantOut(inst, { scene, LAYERS });
  });
  console.log("uplift: clipped hedges dressed with", count, "tufts");
  // (owner, 21 Nov: hedges should match the trees' brightness) the box under the tufts takes the green of the foot of
  // the trees' crowns, not the dark heart
  return FOL.ON ? FOL.HEART.clone().multiplyScalar(1.6) : new THREE.Color(GC.leaf[0]).lerp(new THREE.Color(GC.leaf[1]), 0.3);
}

// ---------- The pile ----------
// The owner's ground (option D; treatment 12 on the Dyke sheet) has "a short soft pile of real grass" on the Dyke: broad
// close blades covering the ground, lit exactly as the ground under them, casting no shadows, growing from nothing at
// the bank's foot to full height six metres up it. In Blender that was 400 blades to the square metre; here it is
// drawn as layers: copies of the bank's own surface stacked a few centimetres apart, each showing only where a blade
// reaches that high (a fine speckle picture decides), so close to they read as standing blades and from a distance as
// a soft deep surface with a furred edge. Each layer is the bank's own material, so it takes the same colours, nap,
// shadows and haze. Only near the camera: the bank is cut into lengths, and lengths further off than PILE_FAR are
// not drawn at all. High draws six layers, Medium four, Low and Lightest none (&pile=N to set, &upoff=pile for none).
const PILE_H = Number(q.get("pileh") || 0.3), PILE_FAR = 150, PILE_ROWS = 12, PILES = [];
let STRAND = null;
function strandTex() {
  if (STRAND) return STRAND;
  const n = 128, d = new Uint8Array(n * n * 4);
  let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n * n; i++) { d[i * 4] = Math.floor(rnd() * 256); d[i * 4 + 1] = Math.floor(rnd() * 256); d[i * 4 + 2] = Math.floor(rnd() * 256); d[i * 4 + 3] = 255; }
  STRAND = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  STRAND.wrapS = STRAND.wrapT = THREE.RepeatWrapping; STRAND.magFilter = THREE.LinearFilter; STRAND.minFilter = THREE.LinearMipmapLinearFilter;
  STRAND.generateMipmaps = true; STRAND.anisotropy = DETAIL && DETAIL.PHOTO.LITE ? 1 : 8; STRAND.colorSpace = THREE.NoColorSpace; STRAND.needsUpdate = true;
  return STRAND;
}
// mesh: a bank, built as nr rows of nc points across it, the first point of each row at its foot on the course side.
// make(material) dresses a plain material exactly as the bank's own was dressed.
export function pile(mesh, { nr, nc, scene, LAYERS, quality, make }) {
  if (!LOOK.brushed || !has("pile")) return;
  const layers = Math.min(10, Math.max(0, Math.round(Number(q.get("pile") || ({ high: 6, medium: 4 }[quality] || 0)))));
  if (!layers) return;
  const geo = mesh.geometry, pos = geo.attributes.position, grow = new Float32Array(nr * nc);
  for (let i = 0; i < nr; i++) {
    let d = 0;
    for (let j = 0; j < nc; j++) {
      const a = i * nc + j;
      if (j) d += Math.hypot(pos.getX(a) - pos.getX(a - 1), pos.getZ(a) - pos.getZ(a - 1));
      grow[a] = THREE.MathUtils.smoothstep(d, 0.3, 6.0);
    }
  }
  geo.setAttribute("aPile", new THREE.BufferAttribute(grow, 1));
  const mats = [];
  for (let s = 0; s < layers; s++) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.userData.bank = true; m.userData.pile = { value: new THREE.Vector3((s + 1) / layers, PILE_H, PILE_FAR) };
    mats.push(make(m));
  }
  const v = new THREE.Vector3(), box = new THREE.Box3();
  for (let r0 = 0; r0 + 1 < nr; r0 += PILE_ROWS) {
    const r1 = Math.min(nr - 1, r0 + PILE_ROWS), idx = [];
    for (let i = r0; i < r1; i++) for (let j = 0; j + 1 < nc; j++) { const a = i * nc + j, b = a + nc; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    for (const k of ["position", "color", "aPile"]) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(idx);
    box.makeEmpty();
    for (let i = r0; i <= r1; i++) for (let j = 0; j < nc; j++) box.expandByPoint(v.fromBufferAttribute(pos, i * nc + j));
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 0.5;
    for (const mat of mats) { const m = new THREE.Mesh(g, mat); m.visible = false; scene.add(m); LAYERS.ground.push(m); PILES.push(m); }
  }
  console.log("uplift: pile,", layers, "layers on a bank in", Math.ceil((nr - 1) / PILE_ROWS), "lengths");
}

// A grassy bank's colours by height under the brushed ground (the Dyke; the owner's pick, treatment 12 of the Dyke
// workshop): the ground's own sage at the foot and up the face, a blush of straw towards the crest. Null in the
// other looks, where the course's own ramp stands.
export function bankRamp() {
  if (!LOOK.brushed) return null;
  const k = Number(q.get("bankk") || 1.3);
  return [0, 1.4, 3.2, 4.4, 5.2].map((h, i) => [h, lin(GC.bank[i]).map((v) => v * k)]);
}

// ---------- The festival's colours ----------
// Owner, 14 Nov: "add some pastel colours to the festival tents, marquees etc? Pinks, greens, blues, orangey yellows?
// In stripes etc? Just to bring a bit more colour to the festival." The festival's pieces are drawn in batches, one a
// material, every piece sharing the material's colour (cream canvas, sage stripes, cream flags). Here each piece is
// given its own pastel: the big tops' stripes and the flags take it whole; plain canvas (marquees, pagodas, awnings)
// takes it as stripes up its roofs. Colours go round in order along the course, so neighbours differ and the row
// reads as a set rather than a scatter. &upoff=festival for the plain canvas.
const PASTELS = ["#e58fa3", "#93c48c", "#86b3de", "#f0c765", "#f0a877"];       // pink, green, blue, butter, apricot
// THE RULE, FOR EVERY COURSE (owner, 14 Nov: "apply this colour item to the overall game such it is default into all
// courses current and future"): it goes by the material's name in the shared site kit (site_props), so any course
// that places those pieces gets it without being told, however it places them:
//   ..._stripe  the piece's pastel, whole (the big tops' stripes)
//   ..._flag    the piece's pastel, whole
//   ..._canvas  the piece's pastel as stripes up its roofs; except the pieces in PLAIN_CANVAS, which stay cream
// Only materials whose names begin "sp_" (the site kit): a grandstand's own canvas roof is left alone. A new tent
// added to the kit with these material names is coloured the day it is placed; to keep one cream, add its name to
// PLAIN_CANVAS. A course that bakes its pieces (Ascot) comes through festival(); one that places them live
// (Newmarket) through festivalInstanced().
const PLAIN_CANVAS = { big_top: 1, terrace_deck: 1 };
const canvasKind = (matName) => !/^sp_/.test(matName) ? "" : matName.endsWith("stripe") ? "stripe" : matName.endsWith("flag") ? "flag" : matName.endsWith("canvas") ? "canvas" : "";
// which pastel: pieces of a kind go round the five in order along the course, each kind starting somewhere of its own
const pastelAt = (piece, rank) => PASTELS[((piece.length % PASTELS.length) + 1 + rank) % PASTELS.length];
const overBase = (hex, base, c) => { c.set(hex); return c.setRGB(c.r / Math.max(base.r, 0.02), c.g / Math.max(base.g, 0.02), c.b / Math.max(base.b, 0.02)); };
export function festival(batch, matName, placed) {
  if (LOOK_ID !== "soft" || !has("festival") || !placed.length || !batch.setColorAt) return;
  const kind = canvasKind(matName);
  if (!kind) return;
  const base = batch.material.color.clone(), c = new THREE.Color(), white = new THREE.Color(1, 1, 1);
  const order = placed.slice().sort((a, b) => a[1].x - b[1].x || a[1].z - b[1].z), n = {};
  let any = false;
  for (const [id, p] of order) {
    const rank = (n[p.piece] = (n[p.piece] ?? -1) + 1);
    if (kind === "canvas" && PLAIN_CANVAS[p.piece]) { batch.setColorAt(id, white); continue; }
    batch.setColorAt(id, overBase(pastelAt(p.piece, rank), base, c));
    any = true;
  }
  if (kind === "canvas" && any) batch.material.userData.tent = true;
}
// The same for pieces placed live, one instanced mesh a piece: list holds each copy as [model, piece, x, z, ...].
export function festivalInstanced(inst, matName, piece, list) {
  if (LOOK_ID !== "soft" || !has("festival") || !list.length) return;
  const kind = canvasKind(matName);
  if (!kind || (kind === "canvas" && PLAIN_CANVAS[piece])) return;
  const base = inst.material.color.clone(), c = new THREE.Color();
  const order = list.map((it, i) => [i, it[2], it[3]]).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  order.forEach(([i], rank) => inst.setColorAt(i, overBase(pastelAt(piece, rank), base, c)));
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  if (kind === "canvas") inst.material.userData.tent = true;
}

// ---------- The festival's low planting ----------
// A course may list low planting as a bush the soft tree kit doesn't carry (Ascot's festival: 1,280 of them, in rows).
// They went missing under the soft look, leaving only their shadows as rows of dark dots. Each is now two tufts of the
// trees' own foliage, set low: a soft low hedge, in the one style.
export function shrubs(kit, tree) {
  return LOOK.trees && has("low") && !firstGeo(kit, tree + "_crown_far") && !!firstGeo(kit, "tuft_a");
}
export function placeShrubs(kit, list, { scene, LAYERS, groundY }) {
  const tufts = ["tuft_a", "tuft_b", "tuft_c"].map((n) => firstGeo(kit, n)).filter(Boolean), LIFT = 5, spots = tufts.map(() => []);
  // (test look, real leaves: each one a bush of its own, rounded, with leaves down to the grass)
  const bushes = FOL.ON ? ["bush_a", "bush_b", "bush_c"].map((n) => firstGeo(kit, n)).filter(Boolean) : [];
  if (bushes.length) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), by = bushes.map(() => []);
    for (const t of list) by[Math.floor(hash2(t.x, t.z, 4.3) * bushes.length) % bushes.length].push(t);
    bushes.forEach((geo, b) => { const l = by[b]; if (!l.length) return; const inst = new THREE.InstancedMesh(geo, cardMat(), l.length);
      l.forEach((t, i) => { const h = hash2(t.x, t.z, 1.7), h2 = hash2(t.x, t.z, 7.1), s = 4.9 * t.s / 2.2 * (0.88 + 0.34 * h); inst.setMatrixAt(i, M.compose(P.set(t.x, groundY(t.x, t.z) - 0.04, t.z), Q.setFromAxisAngle(Y, h2 * 6.283), S.set(s, s * (0.8 + 0.3 * h2), s))); });
      plantOut(inst, { scene, LAYERS }); });
    return;
  }
  for (const t of list) {
    const w = 4.9 * t.s;                                    // the bush's width as it was planted
    for (let k = 0; k < 2; k++) {
      const h1 = hash2(t.x, t.z, 1.7 + k), h2 = hash2(t.x, t.z, 4.3 + k), s = (w / 2.9) * (0.85 + 0.3 * h1);
      spots[Math.floor(h2 * tufts.length) % tufts.length].push([t.x + (h1 - 0.5) * w * 0.45, groundY(t.x, t.z) + 0.42 * s, t.z + (h2 - 0.5) * w * 0.45, h1 + h2, s]);
    }
  }
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  tufts.forEach((geo, gi) => {
    const l = spots[gi]; if (!l.length) return;
    const inst = new THREE.InstancedMesh(geo, cardMat(), l.length);
    l.forEach(([x, y, z, r, s], i) => inst.setMatrixAt(i, m4.compose(p.set(x, y - LIFT * s * 0.8, z), qt.setFromAxisAngle(up, r * 6.283), sc.set(s, s * 0.8, s))));
    plantOut(inst, { scene, LAYERS });
  });
  console.log("uplift: low planting,", list.length, "bushes as tufts");
}

// ---------- Far trees as flat pictures ----------
// A tree far from the camera is drawn as two flat pictures of itself standing crossed (8 triangles), in place of its
// crown of leaf cards and its trunk (460 to 840). The pictures are taken here, once, from the kit's own far crown and
// trunk, from the front and from the side, so they are the same tree; they carry only the leaves' own tone, and go
// through the same grading, shading and haze as the real crowns. Trees are grouped by where they stand (squares
// FLAT_CELL metres across): a square whose nearest edge is further than FLAT_AT from the camera shows its pictures,
// a nearer one its real trees, so nothing near the camera is ever flat. &upoff=flat for real trees everywhere;
// &flatat=N to move the distance.
const FLAT_CELL = 120, FLAT_AT = Number(q.get("flatat") || (FOL.LEAN ? 140 : 220)), FLAT_TILE = FOL.ON ? FOL.TILE : 256, FLAT_COLS = 4;
const FLAT = { cells: new Map(), list: [], tiles: null, kit: null, rt: null, mat: null, taken: false };
export function flatTrees(kit) {
  if (!LOOK.trees || !has("flat") || !firstGeo(kit, "oak_a_crown_far")) return null;
  FLAT.kit = kit;
  const cellFor = (id) => { if (!FLAT.cells.has(id)) FLAT.cells.set(id, { cards: [], trees: [], mesh: null, far: false }); return FLAT.cells.get(id); };
  return {
    cellOf: (t, near) => near ? "n" + Math.floor(t.x / 200) + "_" + Math.floor(t.z / 200) : Math.floor(t.x / FLAT_CELL) + "_" + Math.floor(t.z / FLAT_CELL),
    cards: (cell, inst) => cellFor(cell).cards.push(inst),
    tree: (cell, name, t, y, colour) => cellFor(cell).trees.push({ name, x: t.x, y, z: t.z, s: t.s, sy: t.sy || 1, turn: t.turn || 0, c: colour ? colour.clone() : null }),
  };
}
function flatSetup() {
  if (FLAT.tiles) return;
  FLAT.tiles = {};
  const names = [];
  FLAT.kit.scene.traverse((o) => { if (/_crown_far$/.test(o.name)) names.push(o.name.replace("_crown_far", "")); });
  names.sort();
  const rows = Math.ceil(names.length * 2 / FLAT_COLS), box = new THREE.Box3();
  names.forEach((name, i) => {
    const crown = firstGeo(FLAT.kit, name + "_crown_far"), trunk = firstGeo(FLAT.kit, name + "_trunk");
    box.makeEmpty();
    for (const g of [crown, trunk]) if (g) { g.computeBoundingBox(); box.union(g.boundingBox); }
    const R = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.05, y0 = Math.min(0, box.min.y), y1 = box.max.y * 1.03;
    const uv = [0, 1].map((v) => { const k = i * 2 + v; return [(k % FLAT_COLS) / FLAT_COLS, Math.floor(k / FLAT_COLS) / rows, 1 / FLAT_COLS, 1 / rows]; });
    FLAT.tiles[name] = { R, y0, y1, uv, crown, trunk };
  });
  FLAT.rt = new THREE.WebGLRenderTarget(FLAT_TILE * FLAT_COLS, FLAT_TILE * rows, { samples: 4, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  FLAT.rt.texture.anisotropy = 4;
  FLAT.mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: FLAT.rt.texture, alphaTest: 0.35 });
  FLAT.mat.userData.leafCards = true; FLAT.mat.userData.flatTrees = true;
  if (FOL.ON) { FLAT.rt2 = FLAT.rt.clone(); FLAT.rt2.texture.anisotropy = 4; FLAT.mat = FOL.flatMaterial(FLAT.rt.texture, FLAT.rt2.texture, `${FLAT.rt.width}.0, ${FLAT.rt.height}.0`); }
}
// The pictures: each tree's far crown and trunk in their own colours, unlit, on nothing; front view, then side view.
function flatTake(renderer, turn = 0) {
  const leaf = cardMat().map, own = FOL.ON ? FOL.takers() : null;
  if (!leaf.image) return false;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera();
  const leafMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: leaf, alphaTest: 0.4, fog: false });
  const woodMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), plainWood = new THREE.MeshBasicMaterial({ color: "#6b5a48", fog: false });
  const rt = turn ? FLAT.rt2 : FLAT.rt, was = renderer.getRenderTarget(), auto = renderer.autoClear, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
  renderer.autoClear = false;
  rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height);
  renderer.setRenderTarget(rt); renderer.setClearColor(own ? new THREE.Color(0, 0, 0) : new THREE.Color(0.2, 0.23, 0.2), 0); renderer.clear();
  for (const name of Object.keys(FLAT.tiles)) {
    const T = FLAT.tiles[name], parts = [];
    if (T.crown) parts.push(new THREE.Mesh(T.crown, own ? own["0" + turn] : leafMat));
    if (T.trunk) parts.push(new THREE.Mesh(T.trunk, own ? own["1" + turn] : T.trunk.attributes.color ? woodMat : plainWood));
    for (const m of parts) sc.add(m);
    const cy = (T.y0 + T.y1) / 2;
    Object.assign(cam, { left: -T.R, right: T.R, top: T.y1 - cy, bottom: T.y0 - cy, near: 0.5, far: T.R * 4 + 10 }); cam.updateProjectionMatrix();
    T.uv.forEach(([u, v, du, dv], view) => {
      if (view === 0) cam.position.set(0, cy, T.R * 2 + 5); else cam.position.set(T.R * 2 + 5, cy, 0);
      cam.up.set(0, 1, 0); cam.lookAt(0, cy, 0); cam.updateMatrixWorld(true);
      rt.viewport.set(u * rt.width, v * rt.height, du * rt.width, dv * rt.height); rt.scissor.copy(rt.viewport); rt.scissorTest = true;
      renderer.setRenderTarget(rt); renderer.render(sc, cam);
    });
    for (const m of parts) sc.remove(m);
  }
  rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height);
  renderer.setRenderTarget(was); renderer.setClearColor(col, al); renderer.autoClear = auto;
  leafMat.dispose(); woodMat.dispose(); plainWood.dispose();
  if (DETAIL && DETAIL.PHOTO.LITE) spent(renderer, rt);
  return own && !turn ? flatTake(renderer, 1) : true;
}
// a picture taken once and only looked at from then on: give back the surfaces it was drawn on (four times its size), keep the picture
function spent(renderer, rt) { const p = renderer.properties.get(rt), gl = renderer.getContext(); renderer.setRenderTarget(null);
  for (const b of [].concat(p.__webglColorRenderbuffer || [], p.__webglDepthRenderbuffer || [], p.__webglDepthbuffer || [])) if (b) gl.deleteRenderbuffer(b);
  for (const f of [p.__webglMultisampledFramebuffer, p.__webglFramebuffer]) if (f && !Array.isArray(f)) gl.deleteFramebuffer(f); renderer.resetState(); }
function buildFlat({ scene, LAYERS }) {
  if (!FLAT.kit || !FLAT.cells.size) return;
  flatSetup();
  let n = 0;
  for (const cell of FLAT.cells.values()) {
    const trees = cell.trees.filter((t) => FLAT.tiles[t.name]);
    if (!trees.length) continue;
    const N = trees.length * 8, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), col = new Float32Array(N * 3), uph = new Float32Array(N), lf = FOL.ON ? new Float32Array(N * 4) : null, idx = [];
    let k = 0;
    for (const t of trees) {
      const T = FLAT.tiles[t.name], a = t.turn * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), c = t.c || { r: 1, g: 1, b: 1 };
      for (let view = 0; view < 2; view++) {
        const [u0, v0, du, dv] = T.uv[view];
        // the front view lies along the tree's x, the side view along its z (seen from +x, so its left edge is at +z)
        const dx = view === 0 ? 1 : 0, dz = view === 0 ? 0 : -1;
        const corners = [[-1, T.y0, 0, 0], [1, T.y0, 1, 0], [1, T.y1, 1, 1], [-1, T.y1, 0, 1]];
        for (const [side, ly, cu, cv] of corners) {
          const lx = dx * side * T.R, lz = dz * side * T.R;
          pos[k * 3] = t.x + (lx * ca + lz * sa) * t.s; pos[k * 3 + 1] = t.y + ly * t.s * t.sy; pos[k * 3 + 2] = t.z + (-lx * sa + lz * ca) * t.s;
          // (rounded: each edge of the picture faces out and a little up, as the side of a crown does)
          const nx = dx * side * 0.87, nz = dz * side * 0.87;
          nor[k * 3] = nx * ca + nz * sa; nor[k * 3 + 1] = 0.5; nor[k * 3 + 2] = -nx * sa + nz * ca;
          uv[k * 2] = u0 + du * cu; uv[k * 2 + 1] = v0 + dv * cv;
          col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; uph[k] = ly;
          if (lf) { lf.set([ca, sa, view, 0], k * 4); const hx = Math.floor(t.x * 8), hz = Math.floor(t.z * 8), h = Math.sin(hx * 12.9898 + hz * 78.233) * 43758.5453; col[k * 3] = h - Math.floor(h); }
          k++;
        }
        const o = k - 4;
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aUpH", new THREE.BufferAttribute(uph, 1)); if (lf) g.setAttribute("aLf", new THREE.BufferAttribute(lf, 4)); g.setIndex(idx); g.computeBoundingSphere();
    cell.mesh = new THREE.Mesh(g, FLAT.mat); cell.mesh.visible = false;
    scene.add(cell.mesh); LAYERS.trees.push(cell.mesh); FLAT.list.push(cell); n += trees.length;
  }
  console.log("uplift: flat pictures ready for", n, "far trees in", FLAT.list.length, "squares");
}
function flatSwitch(camera) {
  if (!FLAT.list.length) return;
  if (!FLAT.taken) { if (!CTX.renderer || !flatTake(CTX.renderer)) return; FLAT.taken = true; }
  // (a long lens brings a far tree near: how big it is on the screen decides, not only how far away it stands)
  const LENS = FOL.ON ? Math.min(1, Math.max(0.34, Math.tan((camera.fov || 50) * Math.PI / 360) / 0.42)) : 1;
  for (const [o, n] of PLOTS) { const s = o.boundingSphere, d = s.center.distanceTo(camera.position) - s.radius; o.count = d > 220 ? Math.ceil(n * 0.45) : d > 110 ? Math.ceil(n * 0.7) : n; }
  for (const c of FLAT.list) {
    const s = c.mesh.geometry.boundingSphere, d = s.center.distanceTo(camera.position) - s.radius;
    const far = d * LENS > FLAT_AT * (c.far ? 0.94 : 1.06);          // (a little slack, so a square on the line doesn't flicker)
    if (far === c.far) continue;
    c.far = far; c.mesh.visible = far;
    for (const m of c.cards) m.visible = !far;
  }
}

// ---------- Thinning the belts ----------
// Owner, 11 Nov, with a television still of Ascot's real trees: "thin them out a bit at upper levels... they're so
// flumpy at the moment... keep a visual block beyond the track... at upper levels more fragmented and varied to allow
// sky in". The belts were planted solid, crown against crown. In this look the low understorey stays everywhere (the
// block), but only about half the trees keep their crowns, in groups with gaps between, and those that do differ
// more in size and height: separate trees standing out of a hedge of woodland, with sky between them.
// (Tried first and thrown out, the owner's word "horrendous": tops built of loose leaf sprays. No new shapes: the
// same leafy crowns he chose, fewer of them.)
// Returns false where a belt tree should be understorey only.
export function thinBelt(t) {
  if (!LOOK.trees || !has("thin") || !t.belt || t.scrub) return true;
  const h = (k) => { const x = Math.sin(t.x * 12.9898 * k + t.z * 78.233) * 43758.5453; return x - Math.floor(x); };
  const group = noiseAt(0, t.x / 170 + 0.3, t.z / 170 + 0.7) * 0.65 + h(1.3) * 0.35;      // groups about 40 m across
  if (group < Number(q.get("thin") || 0.3)) return false;      // (0.5 for the old solid crowns; the new trees are airy in themselves)
  t.s *= 0.82 + 0.5 * h(2.7); t.sy = (t.sy || 1) * (0.9 + 0.4 * h(4.1));
  return true;
}

// ---------- Sky and clouds ----------
// One dome. The sky's colours run from the horizon up; a soft glow and a small bright disc where the sun is; and a
// layer of cloud painted on it in perspective, so the clouds get smaller and closer together towards the horizon and
// drift with the wind: bright at their thin edges, shaded in their thick middles, as clouds are from below.
function newSky({ scene }) {
  const old = scene.userData.sky, K = LOOK.sky, c = (hex) => new THREE.Color(hex);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    stencilWrite: old.material.stencilWrite, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp,
    uniforms: { c0: { value: c(K.horizon) }, c1: { value: c(K.mid) }, c2: { value: c(K.top) }, glow: { value: v3(K.glow) }, sunDir: U.upSun,
                cEdge: { value: c(K.edge) }, cBase: { value: c(K.base) }, cover: { value: K.cover }, thick: { value: K.thick },
                upNoise: U.upNoise, upTime: U.upTime, ...PHOTO.SKY_U },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 c0, c1, c2, glow, sunDir, cEdge, cBase; uniform float cover, thick, upTime; uniform sampler2D upNoise; varying vec3 vP;
      ${PHOTO.ON ? PHOTO.skyFn(LOOK.sun) : ""}
      void main(){
        vec3 d = normalize(vP); float h = max(d.y, 0.0);
        vec3 c = mix(c0, c1, smoothstep(0.0, 0.2, h)); c = mix(c, c2, smoothstep(0.12, 0.8, h));
        float s = max(dot(d, sunDir), 0.0);
        ${K.room ? "gl_FragColor = vec4(c + glow * 0.25 * pow(s, 3.0), 1.0);\n#include <colorspace_fragment>\nreturn;" : ""}
        c += glow * (0.1 * pow(s, 5.0) + 0.32 * pow(s, 60.0));
        // the cloud layer, a flat sheet high overhead seen in perspective
        vec2 p = d.xz / (h + 0.09) * vec2(0.035, 0.07) + upTime * vec2(0.0006, 0.00025);
        float n = texture2D(upNoise, p).r * 0.68 + texture2D(upNoise, p * 2.3 + 0.37).g * 0.32;
        float a = smoothstep(cover, cover + 0.05, n) * smoothstep(0.015, 0.11, h);
        ${K.puffs ? `{ // small fair-weather clouds with soft broken edges, in rows towards the horizon
          vec2 q = d.xz / (h + 0.16) * 0.085 + upTime * vec2(0.0005, 0.0002);
          n = texture2D(upNoise, q).r * 0.5 + texture2D(upNoise, q * 2.1 + 0.37).g * 0.27 + texture2D(upNoise, q * 4.7 + 0.11).r * 0.15 + texture2D(upNoise, q * 10.3 + 0.7).g * 0.08;
          a = smoothstep(cover, cover + 0.12, n) * smoothstep(0.015, 0.09, h) * 0.96; }` : ""}
        ${K.real ? `float lift = 0.0; { // heaped clouds: hard broken tops where the sun strikes them, grey hollows on the side away from it
          vec2 q = d.xz / (h + 0.16) * 0.075 + upTime * vec2(0.0005, 0.0002); vec2 wq = (texture2D(upNoise, q * 1.7).rg - 0.5) * 0.05; q += wq; vec2 to = normalize(sunDir.xz) * 0.010;
          float N0 = 0.0, N1 = 0.0, am = 0.46, fr = 1.0; for (int i = 0; i < 6; i++) { N0 += am * texture2D(upNoise, q * fr + float(i) * 0.37).r; N1 += am * texture2D(upNoise, (q + to) * fr + float(i) * 0.37).r; am *= 0.56; fr *= 2.17; }
          n = N0; a = smoothstep(cover, cover + 0.10, n) * smoothstep(0.015, 0.09, h); lift = clamp((N0 - N1) * 9.0 + 0.5, 0.0, 1.0); }` : ""}
        vec3 cl = mix(cEdge, cBase, smoothstep(0.0, 0.22, n - cover) * thick);
        ${K.real ? "cl = mix(cBase * vec3(0.92, 0.95, 1.0), cEdge * vec3(1.0, 0.985, 0.95), lift) * mix(1.0, 0.93, smoothstep(0.05, 0.3, n - cover));" : ""}
        cl += glow * 0.35 * pow(s, 4.0) * (1.0 - smoothstep(0.0, 0.2, n - cover));          // lit edges near the sun
        cl = mix(c0, cl, smoothstep(0.02, 0.16, h));                                            // sinking into the horizon
        c = mix(c, cl, a);
        ${PHOTO.ON ? `a = 0.0; c = sfSkyP(d, 0.0); c = mix(c0, c, smoothstep(0.0, ${PHOTO.WET ? "0.10" : "0.07"}, h)); c += glow * (0.05 * pow(s, 8.0) + 0.16 * pow(s, 60.0));      // (a photographed sky in place of the painted one: the horizon still ours, to meet the haze over the trees)` : ""}
        ${Number(q.get("deep")) > 0 && q.get("surf") === "1" ? "c += glow * (0.16 * pow(s, 420.0) + 0.30 * pow(s, 2600.0) + 1.4 * smoothstep(0.99986, 0.999985, s)) * (1.0 - a * 0.85);" : "c += glow * 1.4 * smoothstep(0.9992, 0.99975, s) * (1.0 - a * 0.85);"}                  // the sun itself
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  old.material = mat;
  const was = scene.userData.cloudMat;                     // the solid cloud shapes give way to the painted layer
  scene.traverse((o) => { if (o.isMesh && o.material === was) o.visible = false; });
}

// ---------- Planting on the heath ----------
// A bush as a model maker's clump foliage: three or four soft lobes grown together, smooth, carrying its own light
// and shade (darker at the foot and in the folds). About 150 triangles. base/tip: its colours low down and on top.
function clump(seed, base, tip, squash = 0.85) {
  let s = seed * 7919 + 13; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lobes = [];
  for (let k = 0, n = 3 + (seed % 2); k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd() * 1.2, d = k === 0 ? 0 : 0.42 + rnd() * 0.22, r = k === 0 ? 0.62 + rnd() * 0.12 : 0.4 + rnd() * 0.2;
    lobes.push([Math.cos(a) * d, r * 0.5, Math.sin(a) * d, r]);
  }
  const pos = [], nor = [], col = [], A = new THREE.Color(base), B = new THREE.Color(tip), c = new THREE.Color();
  const src = new THREE.IcosahedronGeometry(1, 1).attributes.position;
  lobes.forEach(([cx, cy, cz, r], li) => {
    for (let f = 0; f < src.count; f += 3) {
      if (Math.max(src.getY(f), src.getY(f + 1), src.getY(f + 2)) < -0.45) continue;        // the underside is never seen
      for (let k = 0; k < 3; k++) {
        const nx = src.getX(f + k), ny = src.getY(f + k), nz = src.getZ(f + k);
        const x = cx + nx * r, y = Math.max(0, cy + ny * r) * squash, z = cz + nz * r;
        // shade: the foot, and wherever another lobe crowds this point
        let fold = 1;
        lobes.forEach(([ox, oy, oz, orr], lj) => { if (lj !== li) fold = Math.min(fold, THREE.MathUtils.smoothstep(Math.hypot(x - ox, y / squash - oy, z - oz) / orr, 0.85, 1.5)); });
        const h = THREE.MathUtils.smoothstep(y, 0.05, 0.75);
        c.copy(A).lerp(B, h * h).multiplyScalar((0.62 + 0.38 * h) * (0.7 + 0.3 * fold));
        pos.push(x, y, z); nor.push(nx, ny + 0.35, nz); col.push(c.r, c.g, c.b);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.normalizeNormals();
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
export function plant({ scene, LAYERS, instanceTrees, sunOffset, dressing }) {
  site(dressing);
  if (!has("plants") || !has("heath") || LOOK.brushed) return;
  let s = 20261111; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  // sizes in metres: w = across (a radius of about half that), h = how tall against its width
  const kinds = {
    heather: { geos: [1, 2].map((k) => clump(k, "#6a5a70", "#c3a6c6", 0.7)), w: [0.9, 1.7], tints: ["#ffffff", "#f2e2f4", "#e2cfe0", "#ffeef8"] },
    gorse:   { geos: [3, 4].map((k) => clump(k, "#3c5a2b", "#d0b23e", 1.0)), w: [1.3, 2.4], tints: ["#ffffff", "#f4f0d2", "#dfecd0"] },
    green:   { geos: [5, 6, 7].map((k) => clump(k, "#44612c", "#9db45a", 0.8)), w: [0.8, 1.9], tints: ["#ffffff", "#eaf0d0", "#d4e6cc", "#f4eccb", "#cfe0d4"] },
  };
  const CELL = 160, cells = new Map(), STEP = 5.5;
  const put = (kind, x, z) => {
    const K = kinds[kind], w = K.w[0] + rnd() * (K.w[1] - K.w[0]), v = Math.floor(rnd() * K.geos.length);
    const key = kind + v + ":" + Math.floor(x / CELL) + ":" + Math.floor(z / CELL);
    if (!cells.has(key)) cells.set(key, { geo: K.geos[v], list: [] });
    cells.get(key).list.push([x, z, w, 0.85 + rnd() * 0.35, rnd() * Math.PI * 2, K.tints[Math.floor(rnd() * K.tints.length)]]);
  };
  // bushes come in twos and threes, the way they grow
  const group = (kind, x, z) => { put(kind, x, z); for (let k = 0, n = Math.floor(rnd() * 3); k < n; k++) put(kind, x + (rnd() - 0.5) * 3.4, z + (rnd() - 0.5) * 3.4); };
  for (let z = S.z0; z < S.z1; z += STEP) for (let x = S.x0; x < S.x1; x += STEP) {
    const px = x + (rnd() - 0.5) * STEP, pz = z + (rnd() - 0.5) * STEP, site = siteAt(px, pz);
    if (site.heath < 0.75 || site.dist < RIDE + 2) continue;
    const low = site.dist < LOW;
    const f = fields(px, pz);
    if (f.path < 0.024) continue;                           // the mown paths stay clear
    // thickest in a border 7 to 35 m inside the rail, where the cameras look; thinner out on the open heath
    const r = rnd() / (site.dist < 35 ? 3.2 : 1), hz = THREE.MathUtils.smoothstep(f.heather, 0.58, 0.66);
    const gz = THREE.MathUtils.smoothstep(noiseAt(0, px / 310 + 0.7, pz / 310 + 0.2) * 0.7 + f.n3 * 0.3, 0.56, 0.68);
    if (hz > 0.3 && r < 0.22 * hz) group(rnd() < 0.4 ? "heather" : rnd() < 0.25 && !low ? "gorse" : "green", px, pz);
    else if (gz > 0.3 && r < 0.2 * gz) group(low ? "green" : "gorse", px, pz);
    else if (r < 0.05) group(rnd() < 0.12 ? "heather" : !low && rnd() < 0.25 ? "gorse" : "green", px, pz);
  }
  const mat = patchLit(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  let n = 0;
  for (const { geo, list } of cells.values()) {
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, z, w, tall, turn, tint], i) => {
      inst.setMatrixAt(i, m4.compose(p.set(x, 0, z), qt.setFromAxisAngle(up, turn), sc.set(w, w * tall, w)));
      inst.setColorAt(i, col.set(tint));
    });
    inst.computeBoundingSphere(); scene.add(inst); LAYERS.trees.push(inst); n += list.length;
  }
  // a few clusters of small trees (hawthorn-sized: nothing tall in the middle of the course)
  const small = [], names = ["oak_a", "oak_b", "oak_c", "wide_a", "wide_b"];
  for (let tries = 0, made = 0; tries < 4000 && made < 26; tries++) {
    const x = S.x0 + rnd() * (S.x1 - S.x0), z = S.z0 + rnd() * (S.z1 - S.z0), site = siteAt(x, z);
    if (site.heath < 0.9 || site.dist < 45 || fields(x, z).path < 0.03) continue;
    if (small.some((t) => Math.hypot(t.x - x, t.z - z) < 70)) continue;
    made++;
    for (let k = 0, c = 2 + Math.floor(rnd() * 4); k < c; k++) {
      const tx = x + (rnd() - 0.5) * 16, tz = z + (rnd() - 0.5) * 12, sz = 0.36 + rnd() * 0.24;
      small.push({ x: tx, z: tz, s: sz, tree: names[Math.floor(rnd() * names.length)], turn: rnd() * 360, sy: 0.9 + rnd() * 0.2 });
    }
  }
  if (instanceTrees && small.length) instanceTrees(small);
  console.log("uplift planting:", n, "shrubs,", small.length, "small trees");
}

// The people's shadows, painted once into one image laid over the ground (40 cm a pixel): a soft shadow falling away
// from the sun from each person standing on the ground, and a darker touch at the feet. One lookup in the ground's
// shader; no extra shapes to draw.
// where people are, as one soft picture of the whole site: the ground there is a worn lawn, elsewhere meadow (surfaces.js, VERGE)
function folk(pts) {
  const A = U.upArea.value, W = 1024, k = W / (A.z - A.x), H = Math.max(8, Math.round((A.w - A.y) * k)), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const seen = new Map(); for (let i = 0; i < pts.length; i += 2) { const id = Math.floor(pts[i] / 4) + "," + Math.floor(pts[i + 1] / 4); seen.set(id, [pts[i], pts[i + 1], (seen.get(id)?.[2] || 0) + 1]); }
  g.globalCompositeOperation = "lighter"; const R = 17 * k;
  for (const [x, z, n] of seen.values()) { const px = (x - A.x) * k, pz = (z - A.y) * k, gr = g.createRadialGradient(px, pz, 0, px, pz, R), a = Math.min(0.5, 0.10 + 0.08 * n); gr.addColorStop(0, `rgba(255,0,0,${a})`); gr.addColorStop(0.5, `rgba(255,0,0,${a * 0.55})`); gr.addColorStop(1, "rgba(255,0,0,0)"); g.fillStyle = gr; g.fillRect(px - R, pz - R, 2 * R, 2 * R); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; U.upFolk.value = t;
}
function crowdShadows(figs, share, sunOffset) {
  const pts = [];
  for (const F of figs) for (const c of F.cells) {
    const take = Math.round(c.count * share);
    for (let i = c.start; i < c.start + take; i++) if (F.mats[16 * i + 13] < 0.4) pts.push(F.mats[16 * i + 12], F.mats[16 * i + 14]);
  }
  if (!pts.length) return;
  if (DETAIL && DETAIL.VERGE_ON) folk(pts);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); z0 = Math.min(z0, pts[i + 1]); z1 = Math.max(z1, pts[i + 1]); }
  x0 -= 6; x1 += 6; z0 -= 6; z1 += 6;
  const R = Math.max(0.4, (x1 - x0) / 4096, (z1 - z0) / 4096);
  const c = document.createElement("canvas"); c.width = Math.ceil((x1 - x0) / R); c.height = Math.ceil((z1 - z0) / R);
  const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
  const sp = document.createElement("canvas"); sp.width = sp.height = 32;
  const sg = sp.getContext("2d"), gr = sg.createRadialGradient(16, 16, 1, 16, 16, 15.5);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.7)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  sg.fillStyle = gr; sg.fillRect(0, 0, 32, 32);
  const tint = (col) => { const t = document.createElement("canvas"); t.width = t.height = 32; const tg = t.getContext("2d"); tg.drawImage(sp, 0, 0); tg.globalCompositeOperation = "source-in"; tg.fillStyle = col; tg.fillRect(0, 0, 32, 32); return t; };
  const spR = tint("#ff0000"), spG = tint("#00ff00");
  g.globalCompositeOperation = "lighter";
  const flat = new THREE.Vector2(-sunOffset.x, -sunOffset.z).normalize(), ang = Math.atan2(flat.y, flat.x);
  const L = Math.min(1.7 * Math.hypot(sunOffset.x, sunOffset.z) / Math.max(sunOffset.y, 1), 9) + 0.5;      // a person's shadow, metres
  for (let i = 0; i < pts.length; i += 2) {
    g.setTransform(1, 0, 0, 1, (pts[i] - x0) / R, (pts[i + 1] - z0) / R); g.rotate(ang);
    g.globalAlpha = 0.5; g.drawImage(spR, -0.3 / R, -0.32 / R, L / R, 0.64 / R);        // red: the cast shadow
    g.globalAlpha = 0.45; g.drawImage(spG, -0.36 / R, -0.36 / R, 0.72 / R, 0.72 / R);     // green: the dark touch at the feet
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  U.upCrowd.value = t; U.upCrowdArea.value.set(x0, z0, x0 + c.width * R, z0 + c.height * R);
  console.log("uplift crowd shadows:", pts.length / 2, "people,", c.width, "x", c.height);
}

// ---------- The shadow pictures ----------
// Taken once, from the sun: how far the sun's light gets before it meets the stand, a site piece, a tree or a bush.
// Two of them: the home straight in detail, and the whole course more coarsely. After this nothing is drawn for
// shadows on the scenery: each surface just looks up whether the sun reaches it.
function shadowPictures({ renderer, scene, LAYERS, quality }) {
  const LAYER = 5, dir = U.upSun.value;
  for (const key of ["trees", "buildings"]) for (const root of LAYERS[key]) root.traverse((o) => {
    if (o.isMesh && o.material && !o.material.transparent) o.layers.enable(LAYER);
  });
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const v = new THREE.Vector3();
  const take = (size, [x0, z0, x1, z1], top) => {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 10), C = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    cam.position.copy(C).addScaledVector(dir, 3000); cam.lookAt(C); cam.updateMatrixWorld(true);
    const inv = cam.matrixWorld.clone().invert();
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, n = Infinity, f = -Infinity;
    for (const x of [x0, x1]) for (const y of [0, top]) for (const z of [z0, z1]) {
      v.set(x, y, z).applyMatrix4(inv); l = Math.min(l, v.x); r = Math.max(r, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y); n = Math.min(n, -v.z); f = Math.max(f, -v.z);
    }
    Object.assign(cam, { left: l, right: r, bottom: b, top: t, near: Math.max(1, n - 700), far: f + 4 }); cam.updateProjectionMatrix();
    cam.layers.set(LAYER);
    const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, depthTexture: dt, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const om = scene.overrideMaterial, was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    scene.overrideMaterial = depthMat; renderer.shadowMap.autoUpdate = false;
    // (test look: the light comes between real leaves, so those pieces are drawn with their picture, not as solid cards)
    const swap = []; if (FOL.ON) { scene.overrideMaterial = null; scene.traverse((o) => { if (o.isMesh && o.layers.isEnabled(LAYER)) { swap.push([o, o.material]); o.material = o.material.userData?.real === "leaf" ? FOL.depth() : depthMat; } }); }
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(was); for (const [o, m] of swap) o.material = m;
    scene.overrideMaterial = om; renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = true;
    return { tex: dt, M: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), allow: 0.2 / (cam.far - cam.near) };
  };
  const big = quality === "high" ? 4096 : 2048, wide = BOARD ? big : 2048;
  const a = take(big, [-330, -175, 790, 180], 60), b = take(wide, [S.x0, S.z0, BOARD ? 1000 : S.x1, BOARD ? 260 : S.z1], 45);
  U.upSh1.value = a.tex; U.upShM1.value.copy(a.M); U.upSh2.value = b.tex; U.upShM2.value.copy(b.M);
  U.upShT.value.set(1 / big, 1 / wide, a.allow, b.allow);
}

// ---------- Once the scene is built ----------
export function afterBuild({ scene, LAYERS, shadowCatcher, crowd, crowdShare = 1, sunOffset, renderer, quality }) {
  buildFlat({ scene, LAYERS });
  if (!S) site(null);
  if (has("crowd") && crowd) crowdShadows(crowd, crowdShare, sunOffset);
  if (has("relight")) {
    if (shadowCatcher) { shadowCatcher.material.color.set(LOOK.catcher[0]); shadowCatcher.material.opacity = LOOK.catcher[1]; }
    // the trees' painted-on shadows go (the real ones take over); the dark touch round each trunk stays
    for (const o of LAYERS.trees) if (o.isInstancedMesh && o.material.transparent && o.material.map && o.material.isMeshBasicMaterial) {
      const half = o.count / 2, m = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < half; i++) o.setMatrixAt(i, m);
      o.instanceMatrix.needsUpdate = true; o.material.color.set(LOOK.catcher[0]);
    }
    if (BOARD) {                                             // everything stops at the board's edge
      scene.traverse((o) => { if (o.isMesh && o !== scene.userData.sky) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && !m.isShaderMaterial) { m.clippingPlanes = BOARD.planes; m.needsUpdate = true; } });
      buildTable({ scene, LAYERS });
    }
    shadowPictures({ renderer, scene, LAYERS, quality });
  }
  const seen = new Set();
  // the trees themselves, not the boards and hedge that share their layer
  const isTree = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return !!(m && m.vertexColors && (m.userData.flatTrees || m.userData.foliage || o.isInstancedMesh && (!m.map || m.userData.leafCards))); };
  const visit = (o, kind) => {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || seen.has(m)) continue; seen.add(m);
      if (m.transparent || m.userData.up || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
      patchLit(m, kind); m.needsUpdate = true;
    }
  };
  for (const key of ["trees", "rails", "buildings", "crowd", "stalls", "horses"]) for (const root of LAYERS[key]) root.traverse((o) => { if (o.isMesh) visit(o, key === "crowd" ? "crowd" : key === "trees" && isTree(o) ? "tree" : ""); });
}

// ---------- The board on the table ----------
function buildTable({ scene, LAYERS }) {
  const T = 46, RIM = 40;                                  // the board: 46 m thick at the course's scale, a 40 m printed border
  // nothing stands beyond the board's edge
  const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const o of LAYERS.trees.concat(LAYERS.rails)) if (o.isInstancedMesh) {
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const e = m4.elements; if (!BOARD.inside(e[12], e[14], 10)) o.setMatrixAt(i, zero); }
    o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere();
  }
  const g = new THREE.Group(); scene.add(g);
  const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const inner = BOARD.edge, outer = BOARD.grow(inner, RIM), n = inner.length, sun = U.upSun.value;
  const quad = (pts, uv, mat, order = 0) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(geo, mat); m.renderOrder = order; g.add(m); return m;
  };
  // the printed border round the scenery: cream card, a racing-green line, a fine gold one
  const rimMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvas(64, 256, (c, w, h) => {
    c.fillStyle = "#efe7d3"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#1f4a3a"; c.fillRect(0, h * 0.06, w, h * 0.1); c.fillStyle = "#b99a4e"; c.fillRect(0, h * 0.2, w, h * 0.025);
  }) });
  // the board's sides: layered card on a wooden base, the course's name on a brass plate on the two longest sides
  const sideTex = (plate) => canvas(2048, 128, (c, w, h) => {
    c.fillStyle = "#e9dfc8"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#1f4a3a"; c.fillRect(0, 0, w, h * 0.16); c.fillStyle = "#b99a4e"; c.fillRect(0, h * 0.2, w, h * 0.035);
    c.fillStyle = "#6b4b2e"; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = "rgba(0,0,0,0.18)"; c.fillRect(0, h * 0.76, w, h * 0.03);
    if (plate) {
      const pw = w * plate, ph = h * 0.46, px = (w - pw) / 2, py = h * 0.27;
      c.fillStyle = "#c9ad63"; c.fillRect(px, py, pw, ph); c.strokeStyle = "#8a7335"; c.lineWidth = 3; c.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
      c.save(); c.translate(w / 2, py + ph / 2 + 2); c.scale(pw / 520, 1); c.fillStyle = "#2a2417"; c.font = "600 36px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("THOROUGHBRED  ·  ASCOT", 0, 0); c.restore();
    }
  });
  const lens = outer.map((a, i) => { const b = outer[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); });
  const longest = lens.map((L, i) => [L, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((v) => v[1]);
  for (let i = 0; i < n; i++) {
    const a = inner[i], b = inner[(i + 1) % n], A = outer[i], B = outer[(i + 1) % n];
    quad([[a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [B[0], 0.03, B[1]], [A[0], 0.03, A[1]]], [0, 1, 1, 1, 1, 0, 0, 0], rimMat);
    // the side under it, facing out: lit by how squarely it faces the lamp
    const L = lens[i], ox = (B[1] - A[1]) / L, oz = -(B[0] - A[0]) / L, lit = 0.52 + 0.46 * Math.max(0, (ox * sun.x + oz * sun.z) / Math.hypot(sun.x, sun.z));
    quad([[B[0], 0, B[1]], [A[0], 0, A[1]], [A[0], -T, A[1]], [B[0], -T, B[1]]], [0, 1, 1, 1, 1, 0, 0, 0],
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: sideTex(longest.includes(i) ? Math.min(0.5, 260 / L) : 0), color: new THREE.Color(lit, lit, lit) }));
  }
  // the table: oak boards under the lamp's pool of light
  let cx = 0, cz = 0; for (const [x, z] of outer) { cx += x / n; cz += z / n; }
  const table = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    toneMapped: false, fog: false,
    uniforms: { upNoise: U.upNoise, lamp: { value: new THREE.Vector2(cx - 250, cz - 350) } },
    vertexShader: "varying vec2 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }",
    fragmentShader: `uniform sampler2D upNoise; uniform vec2 lamp; varying vec2 vW;
      void main(){
        vec2 w = mat2(0.94, 0.34, -0.34, 0.94) * vW;                              // the boards run a little askew to the model
        float plank = floor(w.y / 290.0), h = fract(sin(plank * 91.7) * 43758.5);
        vec2 gp = vec2(w.x + h * 3000.0, w.y);
        float grain = texture2D(upNoise, vec2(gp.x / 2600.0, gp.y / 190.0)).b * 0.6 + texture2D(upNoise, vec2(gp.x / 900.0, gp.y / 45.0) + h).b * 0.4;
        vec3 c = mix(vec3(0.42, 0.26, 0.14), vec3(0.64, 0.43, 0.25), grain) * (0.86 + 0.24 * h);
        float gap = min(fract(w.y / 290.0), 1.0 - fract(w.y / 290.0)) * 290.0;
        c *= 0.6 + 0.4 * smoothstep(0.0, 5.0, gap);
        c *= mix(0.16, 1.1, 1.0 - smoothstep(700.0, 3300.0, distance(vW, lamp)));     // the lamp's pool, falling away into the room
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  table.position.y = -T; g.add(table);
  // the board's soft shadow on the table, away from the lamp
  {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const pad = 340, w = x1 - x0 + pad * 2, d = z1 - z0 + pad * 2, k = 512 / Math.max(w, d);
    const tex = canvas(Math.ceil(w * k), Math.ceil(d * k), (c) => {
      c.shadowColor = "#000"; c.shadowBlur = 130 * k; c.fillStyle = "#000"; c.beginPath();
      BOARD.grow(outer, 30).forEach(([x, z], i) => { const px = (x - x0 + pad) * k, py = (z - z0 + pad) * k; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.fill(); c.fill();
    });
    tex.flipY = false;
    const cast = T / Math.max(sun.y, 0.2) * 0.9;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: "#000000", transparent: true, opacity: 0.62, depthWrite: false }));
    // (the plane's picture runs +x east, and with flipY off its first row is its north edge)
    m.geometry.attributes.uv.array.set([0, 0, 1, 0, 0, 1, 1, 1]); m.geometry.attributes.uv.needsUpdate = true;
    m.position.set((x0 + x1) / 2 - sun.x * cast, -T + 0.3, (z0 + z1) / 2 - sun.z * cast); m.renderOrder = 1; g.add(m);
  }
  // the game's own cards, box lid and the Newmarket board laid out beside it
  const SOFT = canvas(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.shadowColor = "#000"; c.shadowBlur = 14; c.fillStyle = "#000"; c.fillRect(16, 16, w - 32, h - 32); });
  const loader = new THREE.TextureLoader(), img = (f) => new Promise((res) => loader.load("assets/table/" + f, (t) => res(t.image), undefined, () => res(null)));
  const lay = (tex, w, h, x, z, turn, lift = 1.5) => {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.14, h * 1.14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: SOFT, color: "#000000", transparent: true, opacity: 0.55, depthWrite: false }));
    shadow.position.set(x - sun.x * 16, -T + 0.5 + lift * 0.1, z - sun.z * 16); shadow.rotation.y = turn; shadow.renderOrder = 2; g.add(shadow);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
    m.position.set(x, -T + lift, z); m.rotation.y = turn; m.renderOrder = 3; g.add(m);
  };
  // where things lie is given in the table look's own terms: across (to the camera's right) and towards the camera
  const P = LOOK.props || {};
  Promise.all(["base.webp", "p01.webp", "p04.webp", "p07.webp", "p10.webp", "cover.jpg", "newmarket-board.webp"].map(img)).then(([base, a, b, c2, d2, cover, nm]) => {
    if (!base) return;
    const card = (portrait) => canvas(750, 1125, (c, w, h) => { c.clearRect(0, 0, w, h); c.drawImage(base, 0, 0, w, h); if (portrait) c.drawImage(portrait, 26, 96, 360, 540); });
    const [kx, kz, kt] = P.cards || [cx, cz - 900, Math.PI];
    [a, b, c2, d2].forEach((pt, i) => { const u = (i - 1.5) * 190, cs = Math.cos(kt), sn = Math.sin(kt); lay(card(pt), 230, 345, kx + u * cs, kz - u * sn + Math.abs(i - 1.5) * 14, kt + (i - 1.5) * -0.12, 1.5 + i * 0.7); });
    if (cover && P.cover) lay(canvas(904, 720, (c, w, h) => c.drawImage(cover, 0, 0, w, h)), 640, 510, ...P.cover, 2);
    if (nm && P.board) lay(canvas(1448, 1086, (c, w, h) => c.drawImage(nm, 0, 0, w, h)), 1500, 1125, ...P.board, 2);
  });
}

// ---------- The turf's blades (30 Nov 2026, the graphics overhaul: "it's about getting better texture") ----------
// Seen by a long lens low over the course, one dot of the screen covers a centimetre of turf across the view but
// fifteen along it, so nothing painted flat on the ground can show as grass: it smears into streaks. Real blades show
// because they stand up. So, over the turf the camera is looking at, a few clear sheets lie just above the ground, each
// a few millimetres higher than the last, and on each the blades that reach that high are dabbed in: a blade is the same
// dab on sheet after sheet, so from the side it stands as a little upright stroke. The sheets only tint what is behind
// them (each blade a deeper green stroke against the paler turf, a little shade in the gaps), so the ground's own colour, its
// mown lanes, the shadows and the weather all show through unchanged, and hooves stand in the grass, not on it.
// Drawn only when the camera is close enough in for the blades to be more than a dot wide (the TV camera's long lens,
// the finish); High four sheets, Medium three, Low and Lightest none. &blades=N to set, &upoff=blades for none.
let BLADES = null;
export function blades({ scene, LAYERS, quality, groundY }) {
  if (!LOOK.brushed || LOOK.tufts || !has("blades") || BLADES) return;     // (tufts: the ground draws its own standing grass)
  const n = Math.min(8, Math.max(0, Math.round(Number(q.get("blades") || ({ high: 4, medium: 3 }[quality] || 0)))));
  if (!n) return;
  const k_ = (q.get("bladek") || "").split(",").map(Number), v = (i, d) => (q.get("bladek") && Number.isFinite(k_[i]) ? k_[i] : d);
  // height: the tallest blades (metres); cell: the picture's repeat (128 blades across it); tip, gap: how much deeper
  // a blade is than the turf behind it, and the shade in the gaps; show: the width of turf a dot of the screen covers under which the blades show in full,
  // and over which not at all
  const P = { height: v(0, 0.04), cell: v(1, 2.2), tip: v(2, 0.2), gap: v(3, 0.08), show: [v(4, 0.022), v(5, 0.05)] };
  const EDGE = (q.get("bladeedge") || "0.4,4.5").split(",").map(Number);   // (3 Dec) the blades thin out past the turf's edge between these distances (m)
  const SIZE = 240, SEG = 24;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const group = new THREE.Group(); group.visible = false; group.name = "turf_blades";
  for (let k = 0; k <= n; k++) {
    const lvl = k / n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { upSite: U.upSite, upArea: U.upArea, upNoise: U.upNoise, upStrand: { value: strandTex() }, upBlade: { value: new THREE.Vector4(lvl, 0.004 + P.height * lvl, 0, 0) } },
      vertexShader: "uniform vec4 upBlade; varying vec3 vW; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); wp.y += upBlade.y; vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }",
      fragmentShader: `uniform sampler2D upSite, upStrand, upNoise; uniform vec4 upArea, upBlade; varying vec3 vW;
        void main() {
          vec2 w = vW.xz, dx = dFdx(w), dy = dFdy(w);
          float across = abs(dx.x * dy.y - dx.y * dy.x) / max(max(length(dx), length(dy)), 1e-6);    // the short side of what one dot covers
          float near = 1.0 - smoothstep(${P.show[0].toFixed(4)}, ${P.show[1].toFixed(4)}, across);
          if (near <= 0.0) discard;
          // (owner, 3 Dec: "we now have a really smooth straight line to the edge.. again unrealistic") the blades no longer stop
          // dead at the edge of the turf: the grass goes on under the rail and out over the verge, thinning away in patches
          // over a few metres, its edge wandering with the ground (EDGE: where it has thinned to nothing, metres)
          vec4 st = texture2D(upSite, (w - upArea.xy) / (upArea.zw - upArea.xy));
          float keep = 1.0;
          if (st.b < 0.5) {
            float nb = texture2D(upNoise, w / 7.0).b, nl = texture2D(upNoise, w / 31.0 + 0.3).g;
            keep = 1.0 - smoothstep(${EDGE[0].toFixed(2)}, ${EDGE[1].toFixed(2)}, st.r * 64.0 + (nl - 0.5) * 3.2 + (nb - 0.5) * 1.4);
            if (keep <= 0.02) discard;
          }
          vec4 s = texture2D(upStrand, w / ${P.cell.toFixed(3)});
          float blade = smoothstep(0.56, 0.68, s.r) * step(1.0 - keep, fract(s.b * 7.0 + s.g * 3.0)), reach = (0.25 + 0.75 * s.g) * mix(1.15, 1.0, keep);   // is there a blade here, and how tall (past the edge, fewer, a touch longer)
          ${k === 0
            ? `gl_FragColor = vec4(vec3(1.0 - ${P.gap.toFixed(3)} * near * keep * (1.0 - blade) * smoothstep(0.35, 0.7, s.b)), 1.0);`
            : `float up = blade * step(upBlade.x, reach) * near;
          if (up <= 0.0) discard;
          gl_FragColor = vec4(vec3(1.0) - vec3(1.0, 0.6, 1.1) * ${P.tip.toFixed(4)} * up * (1.15 - 0.4 * upBlade.x), 1.0);`}
        }`,
      transparent: true, depthWrite: false, toneMapped: false, fog: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -2; group.add(m);   // (before the shadows' clear sheet, which lies 3 cm up and would hide them)
  }
  scene.add(group); if (LAYERS && LAYERS.ground) LAYERS.ground.push(group);
  BLADES = { group, geo, groundY, show: P.show[1], at: [1e9, 1e9], step: SIZE / SEG, _d: new THREE.Vector3() };
}
function bladesFollow(camera) {
  const B = BLADES, d = camera.getWorldDirection(B._d), c = camera.position;
  if (d.y > -0.004) { B.group.visible = false; return; }
  const t = Math.min(-c.y / d.y, 600);
  // the width of turf one dot of the screen covers where the camera is looking: too much, and no blade would show
  const px = (2 * t * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, CTX.dots ? CTX.dots() : CTX.renderer.domElement.height);
  B.group.visible = px < B.show;
  if (!B.group.visible) return;
  const x = Math.round((c.x + d.x * t) / B.step) * B.step, z = Math.round((c.z + d.z * t) / B.step) * B.step;
  if (x === B.at[0] && z === B.at[1]) return;
  B.at = [x, z]; B.group.position.set(x, 0, z);
  if (B.groundY) { const p = B.geo.attributes.position; let any = false;                          // a course that rises and falls: the sheets follow it
    for (let i = 0; i < p.count; i++) { const y = B.groundY(x + p.getX(i), z + p.getZ(i)) || 0; if (y !== p.getY(i)) { p.setY(i, y); any = true; } }
    if (any) p.needsUpdate = true; }
}
