// Builds js/names.js (the horse name maker, window.TBNAMES) from src/names/: engine.js with its data put in.
// The data: banks.js (word banks by theme), famous.js (famous people, landmarks, places, the big stables' styles),
// block.js (famous horses never given, rude words), parents.json (each stallion's and mare's themes and words, from the
// owner's naming sheet). Then run tools/build.py and tools/build_career.py so the pages pick up the new version.
//   node game/tools/build_names.js
const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../src/names");
const banks = require(path.join(dir, "banks.js")), block = require(path.join(dir, "block.js")), F = require(path.join(dir, "famous.js"));
const B = {}; for (const k of Object.keys(banks)) if (!["GENDER", "OF"].includes(k)) B[k] = banks[k];
const DATA = { famous: { people: F.PEOPLE, landmarks: F.LANDMARKS, places: F.PLACES, placeAdj: F.PLACE_ADJ, styles: F.STYLES, stableStyle: F.STABLE_STYLE },
  banks: B, gender: banks.GENDER, of: banks.OF, parents: JSON.parse(fs.readFileSync(path.join(dir, "parents.json"), "utf8")), block: [...block], rude: block.RUDE };
const src = fs.readFileSync(path.join(dir, "engine.js"), "utf8").replace("/*__DATA__*/null", JSON.stringify(DATA));
fs.writeFileSync(path.join(__dirname, "../js/names.js"), src);
console.log("js/names.js", Math.round(src.length / 1024), "KB");
