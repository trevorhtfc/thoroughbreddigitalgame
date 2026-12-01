// =====================================================================================================================
// Thoroughbred career: THE RULES (horses, discovery, the trainer's view, race day, the handicapper, sales, the stud).
// No screen code, no calendar and no clock of its own: a host game owns the year, the races on offer and the turns,
// and calls in here. Two hosts exist: reference/season16.js (the "Thoroughbred Career" prototype, 16 fortnights) and,
// once joined, the career hub (weekly, on the real calendar). See README.md beside this file.
//
// The state these rules need lives in one plain object E (it can be the host's own save object): rs, nid, used, horses,
// mares, young, studs, stars, rep, cash, season, prog, clock, ss, troph, hof, top. TBRULES.init(E, seed) adds whatever
// is missing; TBRULES.use(E) points the rules at it (call it after loading a save).
// The host keeps two numbers up to date: E.prog (0 at the first turf turn of the year, 1 at the last) and E.clock (a
// count of turns that never goes back). Money and reputation change only through cash() and addRep(), which also call
// TBRULES.on.money / on.rep so a host can keep a ledger.
// =====================================================================================================================
(function (root) {
'use strict';
let D = root.TBDATA || null;                      // stallions, mares, name lists, silks: see README (setData to supply your own)
const setData = d => { D = d; };
const CFG = { tpf: 1 };                           // turns per fortnight: 1 for fortnightly turns, 2 for weekly
const ON = { money: null, rep: null };            // host hooks: (amount, why, horse)
const TRIPS = ['5f', '6f', '7f', '1m', '1m2f', '1m4f', '1m6f', '2m+'], TRIPF = [5, 6, 7, 8, 10, 12, 14, 16];
const GOINGS = ['Heavy', 'Softer', 'Good', 'Quicker', 'Quick'];
// Course type: g galloping, s sharp, u undulating; * all-weather
const COURSE = { Ascot: 'g', Newmarket: 'g', York: 'g', Doncaster: 'g', Newbury: 'g', Sandown: 'g', Haydock: 'g', Epsom: 'u', Goodwood: 'u', Chester: 's', Kempton: 's*', Lingfield: 'u',
  Windsor: 's', Brighton: 'u', Bath: 'g', Pontefract: 'u', Ripon: 's', Thirsk: 's', Catterick: 's', Musselburgh: 's', Hamilton: 'u', Carlisle: 'u', Beverley: 'u', Redcar: 'g', Leicester: 'g',
  Nottingham: 'g', Yarmouth: 'g', Salisbury: 'g', Ayr: 'g', Newcastle: 'g*', Wolverhampton: 's*', Southwell: 's*', Chelmsford: 's*' };
const TYPE = { g: 'Galloping', s: 'Sharp', u: 'Undulating' };
Object.assign(COURSE, { 'The Curragh': 'g', Leopardstown: 'g', ParisLongchamp: 'g', Chantilly: 'g', Deauville: 'g', 'Saint-Cloud': 'g', Meydan: 'g', Tokyo: 'g', Keeneland: 's', Flemington: 'g' });   // (racing abroad, step 9)
Object.assign(COURSE, { 'Chelmsford City': 's*', Chepstow: 'u', 'Ffos Las': 'g', 'Lingfield (turf)': 'u', 'Lingfield (AW)': 's*', Wetherby: 'g' });
const TIERS = [null,
  { n: 'Small Owner', rep: 0, boxes: 4, pad: 1, gal: 2, acc: 0.72, fee: 30000 },
  { n: 'Rising Yard', rep: 40, boxes: 6, pad: 2, gal: 2, acc: 0.78, fee: 75000 },
  { n: 'Established Stable', rep: 180, boxes: 8, pad: 3, gal: 3, acc: 0.84, fee: 125000 },
  { n: 'Leading Owner', rep: 550, boxes: 10, pad: 4, gal: 3, acc: 0.9, fee: 200000 },
  { n: 'Champion Owner', rep: 1500, boxes: 12, pad: 5, gal: 4, acc: 0.95, fee: 200000 }];
// Race classes: label, short chip, reputation for a win, rank (for goals), handicap ceiling
const CLS = {
  S: { l: 'Seller', s: 'Sell', rep: 1, rk: 0 }, MA: { l: 'Auction Maiden', s: 'Mdn', rep: 2, rk: 0 }, M: { l: 'Maiden', s: 'Mdn', rep: 3, rk: 1 }, C6: { l: 'Handicap', s: 'C6', rep: 2, rk: 2, cap: 60 },
  C5: { l: 'Handicap', s: 'C5', rep: 3, rk: 3, cap: 70 }, N: { l: 'Novice', s: 'Nov', rep: 4, rk: 4 }, C4: { l: 'Handicap', s: 'C4', rep: 5, rk: 5, cap: 80 },
  C3: { l: 'Handicap', s: 'C3', rep: 8, rk: 6, cap: 90 }, C: { l: 'Conditions', s: 'Cond', rep: 12, rk: 7 }, C2: { l: 'Handicap', s: 'C2', rep: 14, rk: 8, cap: 105 },
  H: { l: 'Handicap', s: 'Hcap', rep: 20, rk: 9, cap: 105 }, L: { l: 'Listed', s: 'L', rep: 25, rk: 10 }, HH: { l: 'Heritage Handicap', s: 'HH', rep: 35, rk: 11, cap: 110 },
  G3: { l: 'Group 3', s: 'G3', rep: 40, rk: 12 }, G2: { l: 'Group 2', s: 'G2', rep: 60, rk: 13 }, G1: { l: 'Group 1', s: 'G1', rep: 120, rk: 14 } };
const CLASSICS = ['2000 Guineas', '1000 Guineas', 'The Derby', 'The Oaks', 'St Leger'];
const QUIRKS = { battler: 'Loves a battle', slowstart: 'Slow starter', fresh: 'Goes well fresh', bigday: 'Big-day horse', learner: 'Fast learner', needstime: 'Needs time between races', lazyhome: 'Lazy at home' };
const QDESC = { battler: 'Finds extra in a close finish.', slowstart: 'Sometimes misses the break. Schooling can cure it.', fresh: 'Runs best after a break of three fortnights or more.', bigday: 'Raises the game in Group races and heritage handicaps.',
  learner: 'Picks up racecraft and new tracks twice as fast.', needstime: 'Takes longer than most to get over a race.', lazyhome: 'Shows little on the gallops, so work reports undersell this one.', none: 'Straightforward. No quirks.' };
const LAB = { mat: { e: 'Early', n: 'Normal', l: 'Late' }, build: { gal: 'Galloper', agi: 'Agile', ver: 'Versatile' }, style: { F: 'Front-runner', P: 'Prominent', M: 'Midfield', H: 'Hold-up' },
  temp: { calm: 'Laid-back', even: 'Honest', hot: 'Highly strung' }, con: { tough: 'Tough', sound: 'Sound', del: 'Delicate' } };
const GAP = { e: { 2: [15, 8], 3: [6, 2], 4: [1, 0], 5: [2, 2], 6: [5, 5], 7: [9, 9], 8: [13, 13], 9: [17, 17] }, n: { 2: [25, 16], 3: [12, 4], 4: [2, 0], 5: [0, 1], 6: [3, 3], 7: [6, 6], 8: [9, 9], 9: [13, 13] }, l: { 2: [33, 25], 3: [19, 9], 4: [5, 1], 5: [0, 0], 6: [0, 1], 7: [3, 3], 8: [6, 6], 9: [9, 9] } };
// (owner, 24 Nov: "the decline should be set by the breeding and traits: peak ages are set, durable horses who can race
// more often for longer may not decline as much"). The peak comes from maturity (bred from the sire's stock and the dam);
// past it, a tough horse loses ground more slowly than a sound one, a delicate one faster.
const PEAKAGE = { e: 4, n: 5, l: 6 }, AGEING = { tough: 0.6, sound: 1, del: 1.4 };
// HOW A HORSE DEVELOPS (owner, 26 Nov: "a horse's progression worked out within the game engine, and players able to
// understand the forecast and meaningfully impact it"). What a horse can run to is its potential less the ground its
// maturity hasn't made up yet (GAP: a forward type is nearly there at two, a backward one not until four or five). On
// top of that, how it is handled, at two and three:
//  - each season it has a sensible number of runs (RUNCAP, by age and maturity). Every run past that costs a pound for
//    good (h.trim): it has been over-raced;
//  - a run when it is tired risks an injury, and an injury after a tired run can cost it for good too (settle, below);
//  - a good season pays: runs made fresh and within its limit, and serious work on the gallops, add up (h.dvs.g). At
//    the New Year a horse still before its peak, sound all season and not over-raced, comes on a pound or two for good
//    (4 good runs a pound, 7 two, a serious gallop counting a tenth; up to DEVMAX in all). A backward two-year-old given time (three runs or fewer) comes on a pound for it.
// the age a horse is at its best by (within a couple of pounds of its potential: GAP): forward 3, normal 4, backward 5
const BESTAGE = { e: 4, n: 4, l: 5 };   // (the first age with no ground left to make up: GAP)
const RUNCAP = { 2: { e: 7, n: 5, l: 3 }, 3: { e: 10, n: 9, l: 7 } }, DEVMAX = 3, DEVGOOD = [4, 7];
const runCap = h => (RUNCAP[h.age] || {})[h.mat] || null;           // (the real one: screens show the trainer's guess of it)
const dvs = h => h.dvs || (h.dvs = { r: 0, g: 0, over: 0, hurt: 0 });
function devGain(h) {
  const d = dvs(h); if (h.age >= PEAKAGE[h.mat] || d.over || d.hurt || (h.dv || 0) >= DEVMAX) return 0;
  const g = d.g >= DEVGOOD[1] ? 2 : d.g >= DEVGOOD[0] ? 1 : 0, patient = h.age === 2 && h.mat === 'l' && d.r <= 3 ? 1 : 0;
  return Math.min(DEVMAX - (h.dv || 0), Math.max(g, patient));
}
const GREEN = [-6, -3, -1, 0];
const COST = { tough: 26, sound: 30, del: 36 }, SD = { calm: 3.5, even: 4.5, hot: 6.2 };
const BUYERS = ['Lord Marlowe', 'Ashcombe Stud', 'Glenveagh Racing', 'Mrs J. Tate', 'Kildare Lodge', 'The Castlebar Syndicate', 'Harcourt Bloodstock', 'Mr R. Fenwick'];

let S = null;                                    // the game being played
const use = g => { S = g; VC.clear(); return g; };
function init(E, seed) {
  const d = { rs: (seed || (Date.now() & 0x7fffffff)) | 0, cash: 0, rep: 0, season: 1, prog: 0, clock: 0, horses: [], mares: [], young: [], studs: [], stars: [], nid: 1, used: {}, troph: {}, hof: [], top: null };
  for (const k in d) if (E[k] === undefined) E[k] = d[k];
  use(E); if (!E.ss) E.ss = newSeasonStats(); if (!E.stars.length) genStars(); return E;
}
const newSeasonStats = () => ({ runs: 0, wins: 0, prize: 0, rep: 0, fees: 0, w2: 0, best: -1, pat: 0, patPl: 0, g1: 0, classic: 0, tier0: tier() });
function cash(x, why, h) { S.cash += x; if (ON.money) ON.money(x, why, h || null); }
function addRep(n, why, h) { if (!n) return; S.rep += n; if (ON.rep) ON.rep(n, why, h || null); }
// ---------------------------------------------------------------- luck (seeded, so a reload can't re-roll a race)
function rnd() { S.rs = (S.rs + 0x6D2B79F5) | 0; let t = S.rs; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function mk(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = (r = rnd) => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function wpick(w) { let t = 0; for (const k in w) t += w[k]; let x = rnd() * t; for (const k in w) { x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; }
const nice = x => x < 10000 ? Math.round(x / 500) * 500 : x < 50000 ? Math.round(x / 1000) * 1000 : x < 200000 ? Math.round(x / 5000) * 5000 : Math.round(x / 10000) * 10000;

// ---------------------------------------------------------------- small rules
function fIdx(f) { for (let i = 0; i < 7; i++) if (f <= TRIPF[i + 1]) return i + (f - TRIPF[i]) / (TRIPF[i + 1] - TRIPF[i]); return 7 + (f - 16) / 4; }
function fLabel(f) { const m = Math.floor(f / 8), r = f - m * 8, fr = r % 1 ? (Math.floor(r) || '') + '½' : r; return (m ? m + 'm' : '') + (r ? fr + 'f' : ''); }
const tripOff = (t, f) => { const i = fIdx(f); return Math.max(0, t - i, i - (t + 1)); };
// (owner, 30 Nov: "why would this horse be hard to beat when red on trip?" a 7f horse in a 1m3f novice): each step from
// the best trip costs more than the last, as a sprinter simply doesn't get home over a middle distance: one step 6 lb,
// a step and a half 10, two 16, three 32, up to 35
const tripMod = (t, f) => { const o = tripOff(t, f); return -Math.min(35, 6 * o + 4 * Math.max(0, o - 1) ** 2); };
// (owner, 29 Nov: "horses should increase distance as they get older: figured the peak on pedigree is 1m2f, you may start
// over a mile ... they start a bit shorter and gradually progress up"): the trip a horse is best at now, from the one it
// is best at in the end (t, a trip index) by its age and how far through the season it is (p): a two-year-old bred for a
// mile and a quarter or more is best two trips shorter, one bred for 7f to 1m1f one and a half shorter, both stretching a
// little through the year; at three a half shorter (a whole one for a stayer) in the spring; from four, its own. A
// sprinter is a sprinter from the start.
// (owner, 30 Nov: "distance wise listed at 7f-1m: is that the final distance? the races I can enter are not consistently
// green for those", and a Guineas trial winner shown outclassed in the Guineas): the step down was too much and was
// worked out in fractions, which the screens round off. Now a whole step or none: a two-year-old bred for 7f to 1m1f
// starts a step shorter, one bred for 1m2f or more two shorter, each stretching through the year; at three only a
// horse bred for 1m4f or more is still a step shorter in the spring. A miler at three is a miler (the Guineas is his race)
const tripAt = (t, age, p) => { p = p || 0; if (t < 2) return t; const sh = age <= 2 ? Math.min(t - 1, t >= 4 ? 2 - 0.5 * p : 1 - 0.5 * p) : age === 3 ? (t >= 5 ? 1 - 0.6 * p : t >= 4 ? 0.5 * (1 - p) : 0) : 0; return Math.round(t - sh); };
const tripLabel = t => TRIPS[t] + '–' + TRIPS[t + 1];
function groundMod(gr, g) { if (g == null) return 0; const d = g < gr[0] ? gr[0] - g : g > gr[1] ? g - gr[1] : 0; return d === 0 ? 5 : d === 1 ? 0 : d === 2 ? -5 : -10; }
const groundLabel = gr => gr[0] === gr[1] ? GOINGS[gr[0]] + ' only' : GOINGS[gr[0]] + ' to ' + GOINGS[gr[1]];
const TRACK = { gal: { g: 2, s: -6, u: -4 }, agi: { g: -2, s: 3, u: 2 }, ver: { g: 0, s: 0, u: 0 } };
function trackMod(b, ty, prof) { const m = TRACK[b][ty]; return m < 0 ? m * (1 - Math.min(2, prof || 0) / 3) : m; }
const ctype = co => COURSE[co][0], isAW = co => COURSE[co].length > 1;
const freshMod = f => f >= 75 ? 0 : -(75 - f) * 0.2;
const PACE = { slow: { F: 3, P: 1.5, M: -1, H: -3 }, even: { F: 0, P: 0, M: 0, H: 0 }, fast: { F: -3, P: -1, M: 1.5, H: 3 } };
const floorOf = r => r.cap - 20;
const tier = () => { let t = 1; for (let i = 2; i <= 5; i++) if (S.rep >= TIERS[i].rep) t = i; return t; };
const T = () => TIERS[tier()];
function ability(h, p) { if (p == null) p = S.prog; const g = GAP[h.mat][Math.min(9, Math.max(2, h.age))], k = h.age > PEAKAGE[h.mat] ? AGEING[h.con] || 1 : 1; return h.pot - h.trim - k * (g[0] + (g[1] - g[0]) * p); }
const estAb = h => ability(h) + (h.k.pe - h.pot) * 0.8;       // what the trainer thinks the horse can run to today
// ON THE RATINGS' SCALE (owner, 1 Dec: "the notes under Ability are confusing and contradictory"): a rating is what a
// horse runs to when things suit, and its own ground is worth 5 lb on the day (groundMod), so a seasoned horse's mark
// settled about 5 lb above estAb, and every screen that set the two side by side contradicted itself (rated 90, "can
// run to 77 now", "the handicapper has him in his grip"). What the screens and the plans show is estAb on its going
const SUIT = 5, dayAb = h => estAb(h) + SUIT;
// what the public can see (owner, 29 Nov: "he probably wouldn't be favourite, but we would secretly be confident of a good
// run"): the form book, the best two of a horse's last four runs. The betting goes on that, and only a little on what
// the yard knows (a whisper from the gallops); null for a horse with fewer than two runs, priced on its pedigree and looks
const pubFig = h => { const p = (h.perfs || []).slice(-4); if (p.length < 2) return null; const b = p.slice().sort((a, c) => c - a); return (b[0] + b[1]) / 2; };
const he = h => h.sex === 'f' ? 'she' : 'he', him = h => h.sex === 'f' ? 'her' : 'him', his = h => h.sex === 'f' ? 'her' : 'his', He = h => h.sex === 'f' ? 'She' : 'He';
// Names (owner, 29-30 Nov: "a lot better / realistic / varied", "use the names in the bloodlines to inform auto names",
// famous people, places and landmarks "especially for big horses of big stables"): the name maker (js/names.js,
// window.TBNAMES) on this career's own luck. name(): a horse kept in the stud book (one of yours, a sale lot, a new mare),
// never given twice in a career; from its sire's and dam's themes where it has them. rname(): a one-off rival on a
// racecard; a big stable's runner in a Group race (o.s, its colours) mostly takes that stable's style. The old two-word
// names are kept for when the name maker isn't loaded.
const NM = () => (typeof TBNAMES !== 'undefined' ? TBNAMES : null);
const silkStyle = s => { const x = D.silks && D.silks[s]; return x && x.id && NM() ? NM().styleFor(x.id) : null; };
function name(sire, dam, sex, o) {
  const N = NM();
  if (N) { const n = N.make(Object.assign({ sire, dam, sex, rnd, used: S.used }, o || {})); if (n) return n; }
  for (let i = 0; i < 60; i++) { const n = pick(D.NA) + ' ' + pick(D.NB); if (!S.used[n]) { S.used[n] = 1; return n; } } return pick(D.NA) + ' ' + pick(D.NB) + ' ' + ri(2, 9);
}
function rname(o) {
  const N = NM(); o = o || {};
  if (N) { const big = o.top && o.s != null && D.silks[o.s] && D.silks[o.s].t <= 2;
    const n = N.make({ rnd, sex: o.sex || (rnd() < 0.65 ? 'c' : 'f'), used: o.used, grand: big, style: big ? silkStyle(o.s) : null }); if (n) return n; }
  for (let i = 0; i < 30; i++) { const n = pick(D.NA) + ' ' + pick(D.NB); if (!o.used || !o.used.has(n)) return n; }
  return pick(D.NA) + ' ' + pick(D.NB) + ' ' + ri(2, 9);
}
function randGround() { const w = +wpick({ 1: 25, 2: 45, 3: 30 }); const lo = clamp(Math.round(1.6 + gauss() * 1.2), 0, 5 - w); return [lo, lo + w - 1]; }

// ---------------------------------------------------------------- making a horse
// The sire-line effect on a foal (the live game's sireLineModifier, js/rules.js; owner, 23 Nov: "yep", match it): an
// outcross (different sire lines) is a pound to three better; the same line costs up to four; the same line and family
// (close inbreeding) two to seven.
function lineMod(s, m) {
  const sL = s.line, mL = m.line, sC = s.code, mC = m.code;
  if (sL && mL && sL !== mL) return pick([1, 1, 2, 2, 3]);
  if (sL && mL && sC && mC && sC === mC) return pick([-7, -7, -7, -6, -6, -5, -5, -4, -3, -2]);
  if (sL && mL) return pick([-4, -4, -4, -3, -3, -2, -1, 0]);
  return 0;
}
function foal(sire, dam, o = {}) {
  const lm = o.pot != null ? 0 : lineMod(sire, dam), mean = 47 + 7 * (sire.ts || sire.stars) + 6.5 * dam.stars + lm;   // (sire.ts: what an unproven sire really is)
  // (owner, 30 Nov: "a 134-140 rated horse from two 4-star horses for £160k ... is that not all a bit unlikely?") the
  // freak was too common and too freakish (one foal in twenty, up to 20 lb above its breeding): now one in fifty, up to
  // 14 lb, and above 125 a foal's talent is squeezed (half as much again for each pound): a 130-plus horse, a champion,
  // is a once-in-a-few-seasons thing, and most likely from the very best parents
  let res = gauss() * 9.5; if (rnd() < 0.02) res += 6 + rnd() * 8;
  if (o.res != null) res = o.res;
  const raw = o.pot != null ? o.pot : mean + res, pot = clamp(Math.round(o.pot != null || raw <= 125 ? raw : 125 + (raw - 125) * 0.5), 38, 138);
  const trip = o.trip != null ? o.trip : clamp(Math.round((sire.opt + dam.opt) / 2 + gauss() * 0.9 - 0.5), 0, 6);
  const lean = (a, b) => { const x = rnd(); return x < 0.4 ? a : x < 0.7 ? b : null; };
  const pk = lean(sire.peak, dam.peak), matW = { e: { e: 55, n: 35, l: 10 }, n: { e: 25, n: 50, l: 25 }, l: { e: 10, n: 35, l: 55 } };
  // (owner, 29 Nov, of a forward filly bred for 1m2f-1m4f: "a horse whose profile makes zero sense") stayers are seldom
  // early types and sprinters seldom backward: the trip it is bred for leans its maturity (new foals only)
  const tw = trip >= 5 ? { e: 0.35, n: 1, l: 1.6 } : trip >= 4 ? { e: 0.6, n: 1, l: 1.3 } : trip <= 1 ? { e: 1.4, n: 1, l: 0.6 } : { e: 1, n: 1, l: 1 };
  const mw = matW[pk || 'n'], mat = o.mat || wpick({ e: mw.e * tw.e, n: mw.n * tw.n, l: mw.l * tw.l });
  const gsrc = lean(sire.gr, dam.gr); let gr = randGround();
  if (gsrc) { const w = Math.min(3, gsrc[1] - gsrc[0] + 1), lo = clamp(gsrc[0] + (rnd() < 0.25 ? ri(-1, 1) : 0), 0, 5 - w); gr = [lo, lo + w - 1]; }
  const build = o.build || (dam.build && rnd() < 0.45 ? dam.build : wpick(trip >= 4 ? { gal: 45, agi: 20, ver: 35 } : trip <= 1 ? { gal: 25, agi: 40, ver: 35 } : { gal: 35, agi: 30, ver: 35 }));
  const quirk = o.quirk !== undefined ? o.quirk : (dam.quirk && rnd() < 0.15 ? dam.quirk : rnd() < 0.36 ? pick(Object.keys(QUIRKS)) : null);
  const z = res / 9.5 + gauss() * 0.8, looks = z > 1.2 ? 3 : z > 0.3 ? 2 : z > -0.7 ? 1 : 0;
  const sex = o.sex || (rnd() < 0.5 ? 'c' : 'f');
  const h = { id: S.nid++, n: o.n || name(sire.n, dam.n, sex), sex, age: o.age || 1, pot, trim: 0, mat, trip, gr, build, style: pick(['F', 'P', 'M', 'H']),
    temp: o.temp || (dam.temp && rnd() < 0.35 ? dam.temp : wpick({ calm: 30, even: 40, hot: 30 })), con: o.con || (dam.con && rnd() < 0.35 ? dam.con : wpick({ tough: 25, sound: 50, del: 25 })), quirk,
    sire: sire.n, dam: dam.n, ss: sire.stars, ds: dam.stars, cost: o.cost || 0, bred: !!o.bred, looks, res, lm,
    runs: 0, wins: 0, pl: 0, earn: 0, or: null, peak: 0, perfs: [], fresh: 100, craft: 0, prof: { g: 0, s: 0, u: 0 }, inj: 0, last: -9, form: [], hist: [], big: [], g1: 0, grp: 0, entry: null, sr: 0, kv: 0,
    k: { pe: mean + looks * 2.5 - 3, pw: 17, mat: 0, trip: 1, gr: [null, null, null, null, null], gh: sire.gr.slice(), build: 0, style: 0, temp: 0, con: 0, quirk: 0 },
    gs: { mat: null, trip: clamp(Math.round((sire.opt + dam.opt) / 2 - 0.5), 0, 6), build: null, temp: null, con: null } };
  return h;
}
const orStars = or => clamp(Math.round((or - 60) / 11), 1, 5);
const potStar = r => clamp((r - 55) / 14, 0, 5.5);          // rating to stars: 69 = 1, 83 = 2, 97 = 3, 111 = 4, 125 = 5
const potWord = s => s < 1.2 ? 'Modest' : s < 2.1 ? 'Handicapper' : s < 2.9 ? 'Useful' : s < 3.6 ? 'Listed class' : s < 4.3 ? 'Group class' : s < 5 ? 'Top class' : 'Champion';
function evid(h, rate, bias) { const k = h.k; k.pe += (h.pot + (bias || 0) - k.pe) * rate + gauss() * k.pw * 0.07; k.pw = Math.max(3, k.pw * (1 - rate * 0.6)); h.kv++; }
// a guess that is right about as often as your trainer's eye is good
function guess(h, key, opts) { const right = rnd() < T().acc; if (key === 'trip') return right ? h.trip : clamp(h.trip + (rnd() < 0.5 ? -1 : 1), 0, 6); if (right) return h[key]; const o = opts.filter(x => x !== h[key]); return pick(o); }
// the ground guess: the set of goings that fits everything seen so far and is nearest the last guess
function regroundGuess(h) {
  const k = h.k, cands = [];
  for (let w = 1; w <= 3; w++) for (let lo = 0; lo + w - 1 < 5; lo++) { const set = [lo, lo + w - 1]; let ok = true;
    for (let g = 0; g < 5 && ok; g++) if (k.gr[g] != null) { const m = groundMod(set, g); ok = k.gr[g] === 2 ? m === 5 : k.gr[g] === 1 ? m === 0 : m < 0; }
    if (ok) cands.push(set); }
  if (!cands.length) return; const p = k.gh || [2, 3];
  cands.sort((a, b) => Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]) - Math.abs(b[0] - p[0]) - Math.abs(b[1] - p[1]));
  k.gh = cands[0]; k.gsure = cands.length === 1;
}

// ---------------------------------------------------------------- three to start: an honest handicapper who pays his way, a sharp two-year-old colt, a slower-burning filly
function starters() {
  const sire = n => D.stallions.find(s => s.n === n), dam = st => pick(D.mares.filter(m => m.stars === st));
  const a = foal(sire('Kodiac'), dam(1), { age: 3, sex: 'c', pot: 73 + ri(0, 3), mat: 'n', trip: 2, con: 'tough', temp: 'even', quirk: null, build: 'ver', cost: 14000 });
  Object.assign(a, { runs: 5, wins: 1, pl: 2, craft: 3, form: [4, 2, 1, 5, 3], gr: [2, 4] }); a.or = Math.round(ability(a)) - 2; a.peak = a.or; a.perfs = [a.or]; a.earn = 6200;
  Object.assign(a.k, { pe: a.pot + 1, pw: 4, mat: 2, trip: 2, build: 2, style: 2, temp: 2, con: 2, quirk: 2, gr: [null, null, 2, 2, null], gh: [2, 4] }); a.gs = { mat: 'n', trip: 2, build: 'ver', temp: 'even', con: 'tough' };
  const damT = (st, lo, hi) => pick(D.mares.filter(m => m.stars === st && m.opt >= lo && m.opt <= hi));
  const b = foal(sire('Havana Grey'), damT(2, 0, 2), { age: 2, sex: 'c', pot: 83 + ri(0, 5), mat: 'e', trip: ri(0, 1), cost: 22000 });
  const c = foal(sire('Study Of Man'), damT(2, 3, 6), { age: 2, sex: 'f', pot: 74 + ri(0, 8), mat: rnd() < 0.5 ? 'n' : 'l', trip: ri(3, 4), cost: 18000 });
  b.gs.trip = clamp(b.trip + ri(0, 1), 0, 6); c.gs.trip = clamp(c.trip + ri(-1, 0), 0, 6);
  return [a, b, c];
}

// ---------------------------------------------------------------- the rivals' best horses, who turn up again and again in the big races
// a star's peak age: most are at their best at four or five; stayers (and some sprinters) keep improving longer
// A star's maturity and constitution are drawn as a foal's are (stayers more often late-maturing); the peak age comes from
// the maturity, and how fast he goes back after it, how often he runs and how long he stays in training from the constitution
const starMat = t => wpick(t >= 5 ? { e: 15, n: 40, l: 45 } : t <= 1 ? { e: 35, n: 45, l: 20 } : { e: 30, n: 45, l: 25 });
const starTraits = s => { if (!s.mat) s.mat = starMat(s.t); if (!s.con) s.con = wpick({ tough: 25, sound: 50, del: 25 }); s.pk = PEAKAGE[s.mat]; return s; };
const peakAge = t => PEAKAGE[starMat(t)];
function genStars() {
  const old = S.stars || [], out = [];
  for (const s of old) {
    if (s.ag === 2) out.push(Object.assign({}, s, { ag: 3, base: s.base + 9 + gauss() * 3, t: clamp(s.t + (rnd() < 0.6 ? 1 : 0) + (rnd() < 0.3 ? 1 : 0), 0, 6), fm: [] }));
    // (owner, 24 Nov: geldings racing on to 6 or 7, "it depends on the horse's peak age: if they start to dip at 5 they
    // won't carry on till 7"). Each older star has a real age (yo) and a peak age (pk). Colts good enough for stud and
    // fillies mostly retire at four or five; a gelding (sex g: some colts not wanted for stud are gelded at three) races on
    // while he holds his form, improving a little up to his peak, then dropping 2 to 5 lb a year, and is retired as he
    // slips (rarely past eight).
    else if (s.ag === 3) { const stay = s.sex === 'f' ? 0.4 : s.base < 116 ? 0.6 : 0.42; if (rnd() < stay) {
      const gd = s.sex === 'c' && s.base < 116 && rnd() < 0.45;
      out.push(starTraits(Object.assign({}, s, { ag: 4, yo: 4, sex: gd ? 'g' : s.sex, base: s.base + 5 + gauss() * 2, fm: [] }))); } }
    else if (s.ag === 4) { const x = starTraits(Object.assign({}, s)), yo = (s.yo || 4) + 1, past = yo - x.pk;
      const after = { tough: [0.8, 0.55, 0.3, 0.15], sound: [0.6, 0.3, 0.1, 0], del: [0.4, 0.12, 0, 0] }[x.con];
      const stay = s.sex === 'g' ? (yo > 9 ? 0 : past <= 0 ? 0.9 : after[Math.min(3, past - 1)]) : s.sex === 'f' ? (yo === 5 ? 0.35 : yo === 6 ? 0.12 : 0) : (yo === 5 ? 0.35 : yo === 6 ? 0.18 : 0);
      const drop = { tough: 1.2, sound: 2.4, del: 3.6 }[x.con] + Math.abs(gauss()) * 1.2;
      if (rnd() < stay) out.push(Object.assign(x, { yo, base: s.base + (past <= 0 ? 1 + gauss() * 1.2 : -drop), fm: [] })); }
  }
  const band = t => t <= 1 ? 0 : t <= 3 ? 1 : t <= 5 ? 2 : 3, count = (ag, sex, b) => out.filter(s => s.ag === ag && (sex == null || s.sex === sex) && band(s.t) === b).length;
  const mkS = (ag, sex, b) => { const t = [ri(0, 1), ri(2, 3), ri(4, 5), 6][b]; let base = (ag === 2 ? 101 : ag === 3 ? 113 : 120) + gauss() * 3.8; if (rnd() < 0.05) base += 6;
    // (a star's colours and sex are drawn first, so its name can fit them: a big stable's star takes its stable's style)
    const sk = Math.floor(rnd() * D.silks.length), sx = sex || (rnd() < 0.35 ? 'f' : 'c'), taken = { has: q => out.some(y => y.n === q) };
    let n = rname({ top: 1, s: sk, sex: sx, used: taken }); for (let i = 0; i < 20 && out.some(q => q.n === n); i++) n = rname({ top: 1, s: sk, sex: sx, used: taken });   // one name, one star
    const x = { n, s: sk, sex: sx, ag, t, base, g: randGround(), st: pick(['F', 'P', 'M', 'H']), fm: [] };
    starTraits(x);
    if (ag === 4) { if (x.sex === 'c' && rnd() < 0.35) x.sex = 'g';
      x.yo = x.sex === 'g' ? clamp(4 + ri(0, 3), 4, x.pk + (x.con === 'tough' ? 2 : 1)) : 4 + (rnd() < 0.3 ? 1 : 0); if (x.yo > x.pk) x.base -= { tough: 1.2, sound: 2.4, del: 3.6 }[x.con] * (x.yo - x.pk); }
    out.push(x); };
  const want = [[2, 'c', 0, 4], [2, 'c', 1, 4], [2, 'f', 0, 3], [2, 'f', 1, 3], [3, 'c', 0, 3], [3, 'c', 1, 4], [3, 'c', 2, 4], [3, 'c', 3, 2], [3, 'f', 0, 2], [3, 'f', 1, 3], [3, 'f', 2, 3], [4, null, 0, 4], [4, null, 1, 4], [4, null, 2, 5], [4, null, 3, 4]];
  // the older horses who stay on keep their places only while they're among the best of their trip: as many as before
  for (const [ag, sex, b, n] of want) if (ag === 4) { const inB = out.filter(s => s.ag === 4 && band(s.t) === b).sort((x, y) => y.base - x.base); for (const x of inB.slice(n)) out.splice(out.indexOf(x), 1); }
  for (const [ag, sex, b, n] of want) for (let i = count(ag, sex, b); i < n; i++) mkS(ag, sex, b);
  // prefer the big stables' colours for the best of them
  for (const s of out) if (s.base > (s.ag === 2 ? 103 : s.ag === 3 ? 115 : 122)) { const big = D.silks.map((x, i) => [x, i]).filter(x => x[0].t === 1); s.s = pick(big)[1]; }
  S.stars = out;
}
const starAb = s => s.base + (s.ag === 2 ? 0.65 : s.ag === 3 ? 0.5 : 0) * S.prog * 15;

// ---------------------------------------------------------------- the opposition: how good a race is, and who is in it
function std(r) {
  const f = S.prog * 15, two = r.a[1] === 2, three = r.a[0] === 3 && r.a[1] === 3, fl = r.sx === 'F' ? -3 : 0;
  switch (r.cls) {
    case 'S': return { mu: two ? 44 + 0.8 * f : 52, sd: 7 };
    case 'MA': return { mu: 50 + 0.8 * f, sd: 7 };
    case 'M': return two ? { mu: 60 + f + fl, sd: 8, tout: 0.15 } : { mu: 68 + 0.3 * f + fl, sd: 8, tout: 0.1 };
    case 'N': return two ? { mu: 74 + 0.8 * f, sd: 6 } : { mu: 74 + 0.2 * f + fl, sd: 7 };
    case 'C': return two ? { mu: 74 + 0.8 * f, sd: 6 } : { mu: (three ? 91 : 96) + fl, sd: 5 };
    case 'L': return two ? { mu: 90 + 0.5 * f + fl, sd: 5 } : { mu: (three ? 98 + 0.2 * f : 101) + fl, sd: 4 };
    case 'G3': return two ? { mu: 96 + 0.5 * f + fl, sd: 4.5 } : { mu: (three ? 103 + 0.2 * f : 106) + fl, sd: 4 };
    case 'G2': return two ? { mu: 100 + 0.5 * f + fl, sd: 4.5 } : { mu: (three ? 107 + 0.2 * f : 110) + fl, sd: 4 };
    default: return two ? { mu: 106 + 0.4 * f + fl, sd: 4.5 } : { mu: (three ? 112 + 0.25 * f : 115) + fl, sd: 4 };
  }
}
const NRUN = { S: [7, 11], MA: [8, 12], M: [8, 13], N: [7, 10], C6: [9, 14], C5: [9, 14], C4: [9, 14], C3: [9, 14], C2: [10, 15], H: [10, 16], HH: [14, 18], C: [6, 9], L: [7, 11], G3: [7, 10], G2: [6, 9], G1: [7, 12] };
// (owner, 30 Nov, a race card with his horse in it twice: a rival had been given the very name of his runner, and the
// race view, which matches runners by name, drew both in his colours) a rival never takes a name of yours, or one in use
const nameMine = q => !!(S.used && S.used[q]) || S.horses.some(h => h.n === q) || (S.young || []).some(h => h.n === q);
function genField(r) {
  const [a, b] = r.nrun || NRUN[r.cls], n = ri(a, b), out = [], hc = r.cap != null, top = r.cls === 'G1' || r.cls === 'G2' || r.cls === 'G3';
  const silk = () => { if (top || r.cls === 'L') { const t = +wpick(r.cls === 'G1' ? { 1: 50, 2: 30, 3: 15, 4: 5 } : { 1: 30, 2: 30, 3: 25, 4: 15 }); const c = D.silks.map((x, i) => [x, i]).filter(x => x[0].t === t); return pick(c)[1]; } return Math.floor(rnd() * D.silks.length); };
  const form = ab => { let s = []; for (let i = 0; i < 3; i++) s.push(rnd() < 0.2 ? 1 : ri(1, 9) % 10); return s.join(''); };
  if (top) { // the season's stars
    const ag = r.a[1] === 2 ? 2 : r.a[0] === 3 && r.a[1] === 3 ? 3 : 0, p = r.cls === 'G1' ? 0.65 : r.cls === 'G2' ? 0.3 : 0.1, max = r.cls === 'G1' ? 5 : 3;
    for (const s of S.stars) { if (out.length >= max) break; if (ag ? s.ag !== ag : (s.ag === 2 || s.ag < r.a[0])) continue; if (r.sx === 'F' && s.sex !== 'f' || r.sx === 'C' && s.sex === 'f') continue; if (tripOff(s.t, r.f) > 0.5) continue;
      if (rnd() < p * ({ tough: 1.2, del: 0.8 }[s.con] || 1)) out.push({ n: s.n, s: s.s, ab: Math.round(starAb(s) * 10) / 10, g: s.g, st: s.st, fm: s.fm.slice(-3).join('') || form(), star: 1 }); }
  }
  const sd = hc ? null : std(r);
  while (out.length < n) {
    let ab, or = null;
    if (hc) { const lo = r.cap - 14; or = Math.round(lo + Math.pow(rnd(), 0.8) * 14); ab = or + 0.5 + gauss() * 3.5; }
    else { ab = sd.mu + gauss() * sd.sd; if (sd.tout && rnd() < sd.tout) ab += 10; }
    const sk = silk();
    out.push({ n: rname({ top, s: sk, sex: r.sx === 'F' ? 'f' : r.sx === 'C' ? 'c' : null, used: { has: q => out.some(y => y.n === q) || nameMine(q) } }), s: sk, ab: Math.round(ab * 10) / 10, or, g: randGround(), st: pick(['F', 'P', 'M', 'H']), fm: r.cls === 'M' || r.cls === 'MA' ? (rnd() < 0.4 ? '' : '' + ri(2, 9) + (rnd() < 0.5 ? ri(2, 9) : '')) : form() });
  }
  return out;
}
// a host hands over { id, n, co, cls, f, a: [min age, max age], sx: '' | 'F' | 'C', p: prize to the winner in £k, big?, cap?, g, ty, nog? }
// g = the going, 0 Heavy to 4 Quick, null on the all-weather, undefined if not yet known; nrun = [fewest, most] rivals, if the calendar says; ty = 'g' galloping, 's' sharp, 'u' undulating
function prepRace(r) { if (r.cap == null && CLS[r.cls].cap) r.cap = CLS[r.cls].cap; if (r.ty == null) r.ty = COURSE[r.co] ? ctype(r.co) : 'g'; r.field = genField(r); return r; }
function eligible(h, r) {
  if (h.inj > 0 || h.age < r.a[0] || h.age > r.a[1]) return false;
  if (r.sx === 'F' && h.sex !== 'f' || r.sx === 'C' && h.sex === 'f' || r.nog && h.sex === 'g') return false;
  if ((r.cls === 'M' || r.cls === 'MA') && h.wins > 0) return false;
  if (r.cls === 'MA' && h.cost > 30000) return false;
  if (r.cls === 'N' && h.wins > 2) return false;
  if (r.cap != null && (h.or == null || h.or > r.cap)) return false;
  return true;
}
// ---------------------------------------------------------------- the trainer's view of a race (uses only what is known about the horse)
const VC = new Map();
// how much luck the trainer allows for in a race: 1 for the rules' own roll; a host whose own race has more (the race
// engine's pace, traffic and slow starts) widens it with TBRULES.luck(k), so the chances shown stay honest
let LUCK = 1;
function luck(k) { if (k != null && k !== LUCK) { LUCK = k; VC.clear(); } return LUCK; }
function view(h, r) {
  const key = h.id + '|' + r.id + '|' + h.kv + '|' + h.fresh + '|' + S.clock + '|' + r.g + '|' + (h.jx || 0) + (h._ns ? '|n' : ''); let v = VC.get(key); if (v) return v;
  const g = r.g, ty = r.ty, hc = r.cap != null, k = h.k, fit = {}; let m = 0;
  if (k.trip >= 1) { const t = tripMod(tripAt(h.gs.trip, h.age, S.prog), r.f); m += t; fit.trip = t > -1 ? 'y' : t > -5 ? 'm' : 'n'; if (k.trip < 2) fit.tripq = 1; } else fit.trip = 'q';
  if (g === undefined) fit.gr = 'q';
  else if (g === null) fit.gr = 'y';
  else if (k.gr[g] != null) { const t = groundMod(h.gr, g); m += t; fit.gr = t > 0 ? 'y' : t === 0 ? 'm' : 'n'; }
  else if (k.gh) { const t = groundMod(k.gh, g); m += t; fit.gr = t > 0 ? 'y' : t === 0 ? 'm' : 'n'; if (!k.gsure) fit.grq = 1; } else fit.gr = 'q';
  if (k.build >= 1) { const t = trackMod(h.gs.build, ty, h.prof[ty]); m += t; fit.tr = t >= 0 ? 'y' : t > -3 ? 'm' : 'n'; if (k.build < 2) fit.trq = 1; } else fit.tr = 'q';
  m += GREEN[Math.min(3, h.craft)] + freshMod(h.fresh) + (h.jx || 0);   // h.jx: a host's jockey, in pounds (0 if none)
  // (owner, 30 Nov: a Greenham winner rated 107 "outclassed" in the Guineas and every Group race at Ascot: the trainer
  // went only on his estimate of the horse underneath, below what it had just run to) what the horse showed last time
  // counts too: it can run to its last figure, less a couple of pounds
  // (only after a run in the first three: a horse beaten out of the places has shown nothing better than the estimate)
  const lastPos = (h.form || []).length ? h.form[h.form.length - 1] : 0;
  const shown = !h._ns && (h.perfs || []).length && h.runs && lastPos >= 1 && lastPos <= 3 ? Math.min(h.perfs[h.perfs.length - 1] - 2, estAb(h) + 6) : -Infinity;
  const est = Math.max(estAb(h), shown) + m, mine = est - (hc ? Math.max(h.or, floorOf(r)) : 0), rv = r.field.map(x => x.ab + (g == null ? 0 : groundMod(x.g, g)) - (hc ? x.or : 0));
  const R = mk(h.id * 7919 + r.id * 31 + h.kv), N = 140; let win = 0, pl = 0;
  for (let i = 0; i < N; i++) { const me = mine + gauss(R) * 4.8 * LUCK; let ahead = 0; for (let j = 0; j < rv.length && ahead < 3; j++) if (rv[j] + gauss(R) * 4.5 * LUCK > me) ahead++; if (!ahead) win++; if (ahead < 3) pl++; }
  win /= N; pl /= N;
  const unsure = k.pw > 9;
  // (a red dot and 'Hard to beat' side by side reads as nonsense: with the trip, ground or track wrong as far as your
  // trainer knows, he won't call it better than in the mix)
  const red = fit.trip === 'n' || fit.gr === 'n' || fit.tr === 'n';
  const lv = Math.min(red ? 2 : 4, win >= 0.4 ? 4 : win >= 0.22 ? 3 : win >= 0.085 ? 2 : pl >= 0.17 ? 1 : 0), label = lv === 0 && (pl >= 0.06 || win >= 0.02) ? 'Outsider' : ['Outclassed', 'Place chance', 'In the mix', 'Big chance', 'Hard to beat'][lv];   // ('Outsider': a long shot with a chance of a place, not hopeless)
  v = { win, pl, fit, label, lv, unsure, ev: (win + pl * 0.2) * r.p, low: hc && h.or < floorOf(r) }; VC.set(key, v); return v;
}
function options(h, races) { return races.filter(r => eligible(h, r)).map(r => ({ r, v: view(h, r) })).sort((a, b) => b.v.win + b.v.pl * 0.05 - a.v.win - a.v.pl * 0.05); }
function picks(h, races) { const o = options(h, races); if (!o.length) return {}; const best = o[0]; let rich = null; for (const x of o) if (x.v.win >= 0.06 && (!rich || x.v.ev > rich.v.ev)) rich = x; if (rich && rich.r.id === best.r.id) rich = null; return { best, rich, n: o.length }; }
// the trainer's own choice for a horse from the races on offer, or null to stay at home
// (the trainer's own picks keep to his own estimate of the horse: how often he runs it doesn't change with the chips' use of form)
function autoPick(h, races) { if (h.inj > 0 || h.fresh < 75) return null; { const cap = runCap(h); if (cap && dvs(h).r >= cap) return null; } h._ns = 1; let p; try { p = picks(h, races); } finally { delete h._ns; } return p.best && (p.best.v.lv >= 2 || p.best.v.pl >= 0.24 || h.or == null) ? p.best.r : null; }
const horse = id => S.horses.find(h => h.id === id);

// ---------------------------------------------------------------- the gallops: work, school or an easy week
// type: 'work' (learn about the horse), 'school' (teach it) or 'easy' (freshen it). Returns { text, rev } or null if there was nothing to do. The host counts the gallops.
function gallop(h, type) {
  if (h.inj > 0) return null; const k = h.k; let text = '', rev = [];
  if (type === 'easy') { if (h.fresh >= 100 && !(h.load > LOAD_FREE)) return null; h.load = Math.max(0, (h.load || 0) - 4); h.fresh = Math.min(loadCap(h), 100, h.fresh + EASY_REC); text = `An easy fortnight for ${h.n}. ${He(h)} has freshened up nicely.`; }
  else if (type === 'school') {
    if (h.quirk === 'slowstart' && k.quirk === 2) { h.quirk = null; h.cured = 1; text = `Hours in the stalls with ${h.n}. ${He(h)} is jumping out smartly now.`; rev.push(['Quirk', 'Slow starts cured']); }
    // (a versatile or adaptable horse schooled to race another way: the next style along, sometimes)
    else if (h.k.style >= 2 && (h.flex === 'vers' || h.flex === 'adapt') && rnd() < (h.flex === 'vers' ? 0.35 : 0.15) && (() => { const O = ['F', 'P', 'M', 'H'], i = O.indexOf(h.style), c = [O[i - 1], O[i + 1]].filter(x => x && !(h.styles || []).includes(x)); if (!c.length) return false; const st = pick(c); (h.styles = h.styles || []).push(st); h.k.flex = 2; text = `We taught ${h.n} to race ${{ F: 'from the front', P: 'just off the pace', M: 'in the pack', H: 'out the back, settled' }[st]}. ${He(h)} took to it: another string to ${his(h)} bow.`; rev.push(['Style', 'Can now ' + { F: 'make the running', P: 'track the pace', M: 'race midfield', H: 'be held up' }[st]]); return true; })()) {}
    else if (h.craft < 3) { h.craft++; text = h.craft >= 3 ? `${h.n} knows ${his(h)} job now. A proper professional.` : `${h.n} is learning. ${He(h)} worked upsides and didn't flinch.`; rev.push(['Racecraft', h.craft >= 3 ? 'Professional' : 'Improving']); }
    else { const ty = h.prof.s <= h.prof.u ? 's' : 'u'; if (h.prof[ty] >= 2) return null; h.prof[ty]++; text = ty === 's' ? `We schooled ${h.n} round tight turns. ${He(h)} is handling them better.` : `We worked ${h.n} up and down the hill. ${He(h)} is better balanced for it.`; rev.push(['Track', ty === 's' ? 'Better on sharp tracks' : 'Better on undulating tracks']); }
    h.fresh = Math.max(0, h.fresh - 3);
  } else {
    evid(h, 0.3, h.quirk === 'lazyhome' ? -9 : 0); h.fresh = Math.max(0, h.fresh - 6); h.worked = 1; dvs(h).g += 0.1;
    const s = potStar(k.pe), up = [['mat', ['e', 'n', 'l']], ['build', ['gal', 'agi', 'ver']], ['temp', ['calm', 'even', 'hot']], ['con', ['tough', 'sound', 'del']]];
    let done = false;
    for (const [key, opts] of up) if (k[key] === 0) { h.gs[key] = guess(h, key, opts); k[key] = 1; rev.push([{ mat: 'Maturity', build: 'Build', temp: 'Temperament', con: 'Constitution' }[key], LAB[key][h.gs[key]] + '?']); done = true; break; }
    if (!done && k.trip < 2) { const g = guess(h, 'trip'); if (g === h.gs.trip) k.trip = 2, h.gs.trip = h.trip; else h.gs.trip = g; rev.push(['Trip', tripLabel(h.gs.trip) + (k.trip < 2 ? '?' : '')]); done = true; }
    if (!done) for (const [key] of up) if (k[key] === 1) { h.gs[key] = h[key]; k[key] = 2; rev.push([{ mat: 'Maturity', build: 'Build', temp: 'Temperament', con: 'Constitution' }[key], LAB[key][h[key]]]); break; }
    text = s >= 4.3 ? `${h.n} worked like a very good horse this morning. I don't say that often.` : s >= 3.4 ? `${h.n} went past ${his(h)} lead horse without being asked. There's a real engine in there.` : s >= 2.4 ? `A good, honest piece of work from ${h.n}. ${He(h)} will win races.` : s >= 1.4 ? `${h.n} worked fine. Nothing flashy, but ${he(h)} tries.` : `${h.n} was flat out to stay with ${his(h)} lead horse. Small races for ${him(h)}.`;
  }
  h.kv++; return { text, rev };
}

// ---------------------------------------------------------------- race day
const lbPerL = f => f <= 6 ? 3 : f <= 8 ? 2.5 : f <= 12 ? 2 : 1.6;
const LADDER = [[1, 5, '1/5'], [1, 3, '1/3'], [1, 2, '1/2'], [4, 6, '4/6'], [1, 1, 'Evens'], [6, 4, '6/4'], [2, 1, '2/1'], [5, 2, '5/2'], [3, 1, '3/1'], [7, 2, '7/2'], [4, 1, '4/1'], [9, 2, '9/2'], [5, 1, '5/1'], [11, 2, '11/2'], [6, 1, '6/1'], [7, 1, '7/1'], [8, 1, '8/1'], [9, 1, '9/1'], [10, 1, '10/1'], [12, 1, '12/1'], [14, 1, '14/1'], [16, 1, '16/1'], [20, 1, '20/1'], [25, 1, '25/1'], [33, 1, '33/1'], [40, 1, '40/1'], [50, 1, '50/1'], [66, 1, '66/1'], [100, 1, '100/1']];
// THE MARKET (owner, 1 Dec: "my chap 1/5 and all the others 100/1? At Royal Ascot? Seems a bit unlikely"): the betting
// read the form to the pound, so a horse clear on form left a big field all at 50/1 and 100/1. The public can't: it reads
// each runner's chance with more doubt than the race has (MKT_T, was 4.4), and every runner draws some each-way and
// sentimental money (1 - MKT_SURE of the book, shared out), so a big race has a spread of prices behind the favourite
const MKT_T = 6, MKT_SURE = 0.9;
function oddsOf(p) { const d = (1 - p) / Math.max(0.004, p) * 0.87; let b = LADDER[0]; for (const o of LADDER) if (Math.abs(Math.log(o[0] / o[1]) - Math.log(Math.max(0.15, d))) < Math.abs(Math.log(b[0] / b[1]) - Math.log(Math.max(0.15, d)))) b = o; return { t: b[2], d: b[0] / b[1] }; }
// mine = your horses in the race. Returns the whole result: the field in finishing order, and for each of yours the prize, the new rating, the debrief and what was learned
// opts.decide (optional): a host's own race, such as the 3D race view's engine. It is handed `run` (every runner with
// its race-day figure, `mean`, before luck: the rivals' ground and your horse's trip, ground, track, greenness,
// freshness, temperament and quirks already in it, but NOT the pace, which a host's race runs for itself) and returns
// { pace: 'slow' | 'even' | 'fast', out: [{ pos, btn, form }] } in the same order as `run`, where form is the luck on the
// day (points) and btn the lengths behind the winner. The rules then settle the race on that result.
function runRace(r, mine, opts) {
  const g = r.g, ty = r.ty, hc = r.cap != null, decide = opts && opts.decide;
  const run = r.field.map(x => ({ n: x.n, s: x.s, st: x.st, or: x.or, fm: x.fm, star: x.star, mean: x.ab + (g == null ? 0 : groundMod(x.g, g)) }));
  const ctx = {};
  for (const h of mine) run.push({ you: 1, hid: h.id, n: h.n, st: h.style, or: hc ? Math.max(h.or, floorOf(r)) : h.or, low: hc && h.or < floorOf(r), fm: h.form.slice(-3).join('') });
  const n = run.length, fr = run.filter(x => x.st === 'F').length / n;
  let pace = fr >= 0.36 ? 'fast' : fr <= 0.13 ? 'slow' : 'even';
  for (const x of run) {
    if (!x.you) { if (!decide) x.mean += PACE[pace][x.st] * 0.6; continue; }
    const h = horse(x.hid), m = { trip: tripMod(tripAt(h.trip, h.age, S.prog), r.f), gr: groundMod(h.gr, g), tr: trackMod(h.build, ty, h.prof[ty]), green: GREEN[Math.min(3, h.craft)], fresh: freshMod(h.fresh), pace: decide ? 0 : PACE[pace][h.style], temp: 0, q: 0 };
    if (h.temp === 'hot') m.temp = (pace === 'slow' ? -2 : 0) + (n >= 16 ? -2 : 0);
    const c = ctx[h.id] = { m, pre: h.fresh, flags: {} };
    if (h.quirk === 'slowstart' && rnd() < 0.3) { m.q -= 5; c.flags.slow = 1; }
    if (h.quirk === 'fresh' && S.clock - h.last >= 3 * CFG.tpf) { m.q += 3; c.flags.freshq = 1; }
    if (h.quirk === 'bigday' && (r.cls === 'G1' || r.cls === 'G2' || r.cls === 'HH')) { m.q += 3; c.flags.big = 1; }
    x.mean = ability(h) + m.trip + m.gr + m.tr + m.green + m.fresh + m.pace + m.temp + m.q + (h.jx || 0);
  }
  { let tot = 0; for (const x of run) { let v = x.mean; if (x.you) { const pf = pubFig(horse(x.hid)); v = (pf == null ? x.mean : pf + 0.25 * (x.mean - pf)) + gauss() * 2; }
    x.pm = Math.exp((v - (hc ? x.or : 0)) / (MKT_T * LUCK)); tot += x.pm; } for (const x of run) x.od = oddsOf(MKT_SURE * x.pm / tot + (1 - MKT_SURE) / n); }
  if (decide) {
    const d = decide(run, r); pace = d.pace;
    run.forEach((x, i) => { const o = d.out[i]; x.fig = x.mean + o.form; x.pos = o.pos; x.btn = Math.min(40, o.btn); x.sc = -o.btn; });
    for (const x of run) if (x.you) ctx[x.hid].m.pace = PACE[pace][x.st];   // (for the debrief only: the host's race ran the pace)
    run.sort((a, b) => a.pos - b.pos);
    // a battler shows itself in a close finish (the host's race decides it; here it is only seen)
    for (const x of run) if (x.you && horse(x.hid).quirk === 'battler' && x.pos <= 3 && (x.pos === 1 ? (run[1] ? run[1].btn : 9) : x.btn) < 1) ctx[x.hid].flags.battle = 1;
  } else {
    for (const x of run) x.fig = x.mean + gauss() * (x.you ? SD[horse(x.hid).temp] : 4.5);
    for (const x of run) x.sc = x.fig - (hc ? x.or : 0);
    run.sort((a, b) => b.sc - a.sc);
    for (const x of run) if (x.you && run[0] !== x && horse(x.hid).quirk === 'battler' && run[0].sc - x.sc < 2.5) { x.sc += 2.5; x.fig += 2.5; ctx[x.hid].flags.battle = 1; }
    run.sort((a, b) => b.sc - a.sc);
    run.forEach((x, i) => { x.pos = i + 1; x.btn = Math.min(40, (run[0].sc - x.sc) / lbPerL(r.f)); });
  }
  for (const s of S.stars) { const x = run.find(y => y.star && y.n === s.n); if (x) { s.fm.push(x.pos > 9 ? 0 : x.pos); (s.rec = s.rec || []).push({ yr: S.yr, rid: r.id, pos: x.pos, of: run.length }); } }   // (s.rec: the star's whole career, owner 24 Nov)
  const res = { rid: r.id, big: r.big, n: r.n, co: r.co, cls: r.cls, f: r.f, p: r.p, g, ty, pace, a: r.a, sx: r.sx, cap: r.cap, run: run.map(x => ({ n: x.n, s: x.s, st: x.st, or: x.or, fm: x.fm, you: x.you, hid: x.hid, pos: x.pos, btn: Math.round(x.btn * 100) / 100, od: x.od.t, star: x.star })), mine: [] };
  for (const x of run) if (x.you) res.mine.push(settle(horse(x.hid), r, x, run, ctx[x.hid], res));
  return res;
}
// a run's figure from the result: what the runners it finished among are rated, and how far it was in front of them or behind
function resultFig(h, x, run, r, hc) {
  const L = lbPerL(r.f); let sw = 0, sv = 0;
  for (const y of run) { if (y === x) continue;
    const gap = (y.btn - x.btn) * L, w = 1 / (1 + Math.abs(y.btn - x.btn) / 3);
    const base = hc ? h.or : y.or != null ? y.or : y.mean;
    sv += (base + gap) * w; sw += w; }
  return sw ? sv / sw : (h.or != null ? h.or : x.fig);
}
function settle(h, r, x, run, c, res) {
  const g = res.g, ty = res.ty, hc = r.cap != null, pos = x.pos, n = run.length, m = c.m, k = h.k, rev = [], out = { hid: h.id, pos, n, orOld: h.or };
  const share = [1, 0.38, 0.19, 0.09][pos - 1] || 0, prize = Math.round(r.p * 1000 * share), cl = CLS[r.cls];
  const classic = CLASSICS.includes(r.n), rep = Math.round((classic && pos === 1 ? 180 : cl.rep) * ([1, 0.3, 0.15][pos - 1] || 0));
  { const d = dvs(h), cap = runCap(h); d.r++; if (cap && d.r > cap) { d.over++; h.trim += 1; out.over = 1; } else if (c.pre >= 75) d.g++; }
  h.runs++; h.sr++; h.earn += prize; cash(prize, 'prize', h); addRep(rep, 'race', h); if (pos === 1) h.wins++; else if (pos <= 3) h.pl++;
  h.form.push(pos > 9 ? 0 : pos); const ss = S.ss; ss.runs++; ss.prize += prize; ss.rep += rep;
  if (pos === 1) { ss.wins++; if (h.age === 2) ss.w2++; ss.best = Math.max(ss.best, cl.rk); if (cl.rk >= 10 && r.cls !== 'HH') ss.pat++; if (r.cls === 'G1') { ss.g1++; h.g1++; } if (classic) ss.classic++; if (cl.rk >= 12) h.grp++;
    if (r.big && cl.rk >= 9) h.big.push(r.n); if (r.cls === 'G1' || r.cls === 'HH') (S.troph[r.n] = S.troph[r.n] || []).push({ s: S.season, h: h.n }); }
  if (pos <= 3 && cl.rk >= 10) ss.patPl++;
  // the handicapper (owner, 24 Nov: "my horse ran pretty crap but had its rating nudged up: follow realistic handicapping
  // rules on ratings ... where the jockey and trainer think the horse might be is the green line, not the rating"): a run is
  // rated from the result alone, never from what the horse is underneath. Each rival gives a reading: in a handicap, the
  // horse's own mark plus the pounds it beat that rival by (or minus those it was beaten by), the rival having run to its
  // mark; in other races, the rival's known level plus the same. The runners that finished near it count most.
  const perf = resultFig(h, x, run, r, hc); h.perfs.push(Math.round(perf));
  // what held it back, kept with the run (the horse's form story: why its runs fall short of its work at home)
  out.perf = Math.round(perf); out.home = Math.round(estAb(h)); out.drag = { short: fIdx(r.f) < tripAt(h.trip, h.age, S.prog) ? 1 : 0, trip: m.trip, gr: m.gr, tr: m.tr, green: m.green, fresh: m.fresh, pace: m.pace, temp: m.temp, q: c.flags.slow ? -5 : m.q < 0 ? m.q : 0 };
  const close = pos <= 3 || x.btn <= 3;                 // only a run in the first three, or beaten under 3 lengths, can raise a mark
  if (h.or == null) { if (pos === 1 || h.runs >= 2) { const av = h.perfs.reduce((a, b) => a + b, 0) / h.perfs.length; h.or = Math.round(av - 1); if (pos === 1) h.or = Math.max(h.or, Math.round(perf - 3)); } }
  // rises (owner, 29 Nov: "big hikes for coming 3rd ... a consistent rule"): 0.6 of what the run says, and never more than
  // a finishing position earns: a winner up to 10 lb, 2nd up to 5, 3rd 3, 4th 2, 5th 1 (and those only when beaten under 3
  // lengths), nothing for 6th or worse. The reading itself comes from the rivals' marks, so a run in a better race counts more
  else { const d = perf - h.or, RISE = [0, 10, 5, 3, 2, 1]; let ch = d > 0 ? (close || pos <= 3 ? Math.min(RISE[pos] || 0, Math.round(d * 0.6)) : 0) : -Math.min(6, Math.round(-d * 0.5));
    // (owner, 26 Nov: "1 lb for a 17-length defeat and no wins all season is harsh"): as the real handicapper does, a horse
    // beaten a long way comes down a few pounds even when it finished among other also-rans (beaten 6 lengths at least 2 lb,
    // 12 lengths at least 3), and one that keeps being beaten out of the places comes down a pound more each time after
    // the second such run in a row (up to 2 more); it can never go up for being beaten
    if (pos > 3) { const bad = x.btn >= 12 ? 3 : x.btn >= 6 ? 2 : x.btn >= 4 ? 1 : 0; let run = 0; for (let i = h.form.length - 1; i >= 0 && (h.form[i] === 0 || h.form[i] > 3); i--) run++;
      ch = Math.min(ch, -bad) - (bad ? Math.min(2, Math.max(0, run - 2)) : 0); ch = Math.max(ch, -8); }
    if (pos === 1) ch = Math.max(ch, hc ? 2 : 0); h.or += ch; }
  if (h.or != null) { h.or = clamp(h.or, 30, 140); h.peak = Math.max(h.peak, h.or); }
  out.orNew = h.or; out.prize = prize; out.rep = rep;
  // what the run taught us
  if (k.style < 2) { k.style = 2; rev.push(['Style', LAB.style[h.style]]); }
  const tNow = tripAt(h.trip, h.age, S.prog), off = tripOff(tNow, r.f), short = fIdx(r.f) < tNow;
  if (off === 0) { if (k.trip < 2 || h.gs.trip !== h.trip) { rev.push(['Trip', tripLabel(h.trip) + ' confirmed']); } k.trip = 2; h.gs.trip = h.trip; }
  else if (k.trip < 2 || h.gs.trip !== h.trip) { h.gs.trip = h.trip; k.trip = off >= 1.5 ? 2 : Math.max(k.trip, 1); rev.push(['Trip', (short ? 'Wants further: ' : 'Wants shorter: ') + tripLabel(h.trip) + (k.trip < 2 ? '?' : '')]); }
  if (g != null && k.gr[g] == null) { k.gr[g] = m.gr > 0 ? 2 : m.gr === 0 ? 1 : 0; regroundGuess(h); rev.push(['Ground', m.gr > 0 ? 'Acts on ' + GOINGS[g] : m.gr === 0 ? 'Copes with ' + GOINGS[g] : 'Hates ' + GOINGS[g]]); }
  if (k.build < 2 && ty !== 'g') { k.build = 2; h.gs.build = h.build; rev.push(['Build', LAB.build[h.build]]); }
  else if (k.build === 0 && h.runs >= 2) { k.build = 1; h.gs.build = guess(h, 'build', ['gal', 'agi', 'ver']); rev.push(['Build', LAB.build[h.gs.build] + '?']); }
  if (k.con < 2 && h.runs >= 2) { k.con = 2; h.gs.con = h.con; rev.push(['Constitution', LAB.con[h.con]]); }
  if (k.temp < 2 && h.runs >= 3) { k.temp = 2; h.gs.temp = h.temp; rev.push(['Temperament', LAB.temp[h.temp]]); }
  if (k.mat < 2 && h.runs >= 4) { k.mat = 2; h.gs.mat = h.mat; rev.push(['Maturity', LAB.mat[h.mat] + ' developer']); }
  if (k.quirk < 2) { const q = h.quirk, f = c.flags; const show = q && (f.slow || f.freshq || f.big || f.battle || (q === 'needstime' && h.runs >= 1) || (q === 'learner' && h.runs >= 2) || (q === 'lazyhome' && (h.worked || h.runs >= 2)));
    if (show) { k.quirk = 2; rev.push(['Quirk', QUIRKS[q]]); } else if (!q && h.runs >= 4) { k.quirk = 2; rev.push(['Quirk', 'None']); } }
  evid(h, 0.42);
  // wear and tear
  const learn = h.quirk === 'learner' ? 2 : 1; h.craft = Math.min(3, h.craft + learn); const hadProf = h.prof[ty]; h.prof[ty] = Math.min(2, h.prof[ty] + learn);
  h.fresh = Math.max(0, h.fresh - COST[h.con] - (h.quirk === 'needstime' ? 12 : 0) - (g === 0 ? 6 : 0) - (r.f >= 14 ? 4 : 0)); h.last = S.clock;
  // (owner, 30 Nov: "did the horse have a very tough race, little niggles of injury etc ... keen to avoid it just being
  // repetitive"): a hard race (a close finish, a battle) takes more out, a hack-canter win less, a horse beaten a long way
  // a little more; now and then a horse comes back with a niggle (a knock, a bit sore), worth an extra week or so
  { const wm = pos === 1 ? (run[1] ? run[1].btn : 9) : 0, hard = (pos === 1 && wm < 0.75) || (pos > 1 && pos <= 3 && x.btn < 1), easy = pos === 1 && wm >= 3;
    let ld = LOAD[h.con] + (c.pre < 75 ? 8 : 0) + (g === 0 ? 6 : 0) + (r.f >= 14 ? 5 : 0) + (hard ? 10 : 0) + (easy ? -8 : 0) + (pos > 3 && x.btn >= 10 ? 4 : 0);
    if (hard) { h.fresh = Math.max(0, h.fresh - 6); out.hard = 1; }
    if (!out.inj && rnd() < ({ tough: 0.05, sound: 0.08, del: 0.12 }[h.con] || 0.08)) { ld += 14; out.niggle = 1; }
    h.load = (h.load || 0) + ld / rkOf(h); }
  const tired = c.pre < 50; if (rnd() < (tired ? 0.2 : h.con === 'del' ? 0.03 : 0.012)) { h.inj = ri(2, 4) * CFG.tpf; if (tired) h.trim += ri(1, 3); out.inj = h.inj; dvs(h).hurt = 1; }
  // the trainer's debrief
  const won = pos === 1, mg = won ? (run[1] ? run[1].btn : 9) : x.btn, why = [['trip', m.trip], ['gr', m.gr], ['tr', m.tr], ['green', m.green], ['fresh', m.fresh], ['pace', m.pace], ['q', c.flags.slow ? -5 : 0], ['temp', m.temp]].sort((a, b) => a[1] - b[1])[0];
  let t;
  if (out.inj) t = `${He(h)} came back sore${tired ? ' — I ran ' + him(h) + ' when ' + he(h) + ' needed a rest' : ''}. ${He(h)} will be off for about ${Math.round(h.inj * 2 / CFG.tpf)} weeks.`;
  else if (won) t = c.flags.battle ? `${He(h)} refused to be beaten. Loves a scrap, this one.` : mg >= 3 ? (cl.rk >= 10 ? `That was special. ${He(h)} made good horses look ordinary.` : `Never saw another horse. ${He(h)} is better than this grade.`) : mg < 0.5 ? `Got there on the line. I aged ten years, but ${he(h)} did it.` : `Did it nicely. ${He(h)} keeps finding when you ask.`;
  else if (why[1] <= -3) t = { trip: short ? `Outpaced. ${He(h)} is crying out for further.` : `Didn't get home. We need to drop ${him(h)} back in trip.`, gr: `${He(h)} hated the ground. Put a line through that.`, tr: `${He(h)} never got organised round ${r.co}. The track didn't suit.`,
    green: `Still green. ${He(h)} ran about and only got going late. ${He(h)}'ll know more next time.`, fresh: `${He(h)} ran flat. ${He(h)} needs a break.`, pace: res.pace === 'slow' ? `They crawled, and it turned into a sprint. No use to ${him(h)}.` : `They went too hard up front and ${he(h)} paid for it late.`,
    q: `Missed the break and was always on the back foot.`, temp: `${He(h)} boiled over beforehand and ran ${his(h)} race in the paddock.` }[why[0]];
  else if (pos <= 3) t = mg < 1 ? `Beaten a whisker. ${He(h)}'s day is coming.` : `A solid run. ${He(h)} is knocking on the door.`;
  else t = x.btn > 8 ? `No excuses. ${He(h)} wasn't good enough at this level, so we lower our sights.` : `Ran ${his(h)} race. ${He(h)} is about that good in this company.`;
  if (won && m.gr > 0 && g != null && (g <= 1 || g === 4)) t += ` ${He(h)} loved that ground.`;
  if (!out.inj && !won && m.tr < 0 && why[0] !== 'tr' && hadProf < 2 && ty !== 'g') t += ` ${He(h)} will handle the track better next time.`;
  if (out.over) t += ` That was more racing than a young horse should have in a season. It will have cost ${him(h)} a little for good.`;
  if (out.niggle && !out.inj) t += ` ${He(h)}'s come back with a little niggle${pick([': a bit sore behind', ': a knock on a joint', ', a touch stiff'])}: nothing serious, but ${he(h)}'ll want an extra week or so.`;
  else if (out.hard && !out.inj) t += ` That was a hard race: ${he(h)}'ll need a little longer to get over it.`;
  out.say = t; out.rev = rev; out.won = won;
  h.hist.push({ s: S.season, c: S.clock, n: r.n, co: r.co, cls: r.cls, d: r.f, g, pos, of: n, btn: Math.round(mg * 10) / 10, pr: prize });
  if (h.hist.length > 40) h.hist.shift();
  if (h.or != null && (!S.top || h.peak > S.top.or)) S.top = { n: h.n, or: h.peak, s: S.season };
  return out;
}
// a turn goes by: freshness comes back (30 a fortnight) and injuries heal
// (owner, 29 Nov: "freshness should be based on constitution: all mine seem to require the same pattern of racing"): a
// tough horse gets over a race in a week, a sound one in a fortnight, a delicate one in three (REC a week; an easy week
// on the gallops adds EASY_REC). The easy week used to add 30, which put every horse back in a week whatever it was.
// TWO KINDS OF TIREDNESS (owner, 30 Nov: "it's a shame if it's just always 40 days for every horse ... you can do 2
// races 2 weeks apart and then need a longer rest ... most trials are 2 weeks from the race ... back up a few times and
// then get a longer rest"). A run takes the edge off (fresh, back in a week or two) and adds to the load of racing
// (load, which goes slowly, a few points a week); a heavy load holds freshness down (above LOAD_FREE: a point of
// freshness for each point of load), so a horse can back up a few times and then needs a longer break. Run once a
// month and the load never builds. By constitution:
//   tough:  the edge back in a week; four or five runs a week or two apart before a break
//   sound:  the edge back in a week or two; three or four runs a fortnight apart, then three or four weeks off
//   delicate: two quick runs at most, then a long break; even a run a month builds the load slowly
const REC = { tough: 22, sound: 18, del: 14 }, EASY_REC = 8;
const LOAD = { tough: 20, sound: 26, del: 34 }, LOAD_REC = { tough: 8, sound: 6, del: 5 }, LOAD_FREE = 35;
const recOf = h => (REC[h.con] || 18) * rkOf(h);
// (each horse its own pace, within its constitution: about 15% either way, fixed for the horse)
const rkOf = h => { if (h.rk == null) { let x = 2166136261; for (const ch of String(h.n) + '|rk') x = Math.imul(x ^ ch.charCodeAt(0), 16777619); h.rk = Math.round((0.85 + ((x >>> 0) / 4294967296) * 0.3) * 100) / 100; } return h.rk; };
const loadCap = h => 100 - Math.max(0, (h.load || 0) - LOAD_FREE);
function rest() { for (const h of S.horses) { h.load = Math.max(0, (h.load || 0) - (LOAD_REC[h.con] || 6) * rkOf(h) * 2 / CFG.tpf); h.fresh = Math.min(loadCap(h), 100, h.fresh + recOf(h) * 2 / CFG.tpf); if (h.inj > 0) h.inj--; } }

// ---------------------------------------------------------------- selling, retiring, the stud, the sales
// what a horse would fetch (owner, 29 Nov: "a horse that won its first 2 races in maidens was only worth £30k: the value
// should be based on pedigree and actual performance on the track and a little on reputation"): its form (its mark, more
// for a young one with its best to come, and a little for each win), plus what its pedigree is worth while it is young
// (all of it at two, less each year after), and a little more from a yard with a name
function valueOf(h) {
  const af = { 1: 1, 2: 1.3, 3: 1, 4: 0.7, 5: 0.45, 6: 0.3, 7: 0.2 }[Math.min(7, h.age)];
  const sire = sireOf(h.sire), ped = sire ? guideOf(sire, Math.max(1, Math.min(5, h.ds || 1)), h.looks) * 0.8 : 0, pf = ({ 1: 1, 2: 0.6, 3: 0.4, 4: 0.2 }[Math.min(4, h.age)] || 0.1) * (h.runs >= 6 ? 0.3 : h.runs >= 3 ? 0.6 : 1) + (h.sex === 'f' && h.ds >= 3 ? 0.15 : 0);   // (an exposed horse's form says more than its pedigree; a well-bred filly keeps a mare's worth)
  const rep = 1 + 0.05 * (tier() - 1), winsK = 1 + 0.1 * Math.min(3, h.wins || 0);
  let v = h.or != null ? (2000 * Math.exp((Math.max(h.or, h.peak - 6) - 50) / 11) * af * winsK + ped * pf) * rep : Math.max(h.cost * (h.runs ? 0.55 : 0.8), 3500, ped * pf * 0.8);
  if (h.sex === 'f' && h.or >= 88) v *= 1.3; if (h.inj > 0) v *= 0.7;
  return Math.max(1500, nice(v));
}
const studStars = h => h.peak >= 126 ? 5 : h.peak >= 120 ? 4 : h.peak >= 113 ? 3 : h.peak >= 106 ? 2 : 1;
// A MARE'S STARS (owner, 29 Nov: "mare ratings when sent to the breeding shed should be based on their peak ability"): on
// her best rating, the same scale as the sales' mares and the rivals' fillies: under 80 one star, 80 two, 93 three (black
// type), 105 four (Group class), 115 five (Group 1 class). Her pedigree no longer lifts it. A filly who ran fewer than
// three times never showed her best: for her it is the better of her rating and your trainer's estimate of what she'd
// have reached.
const MSTAR = [80, 93, 105, 115], starsAt = v => 1 + MSTAR.filter(x => v >= x).length;
const mPeak = h => Math.round((h.runs || 0) >= 3 ? (h.peak || h.or || 60) : Math.max(h.peak || 0, h.k && h.k.pe || 60));
const mareStars = h => starsAt(mPeak(h));
const canStud = h => h.sex === 'f' ? true : h.sex === 'c' && h.grp > 0;
const studFee = h => nice(valueOf(Object.assign({}, h, { age: 3 })) * 0.5);
function fame(h, how) { if (h.wins >= 4 || h.peak >= 95 || h.big.length) S.hof.push({ n: h.n, peak: h.peak, wins: h.wins, runs: h.runs, earn: h.earn, big: h.big.slice(0, 8), how, s: S.season }); }
function sell(hid) { const h = horse(hid), v = valueOf(h); cash(v, 'sale', h); fame(h, 'Sold'); S.horses = S.horses.filter(x => x !== h); return v; }
function retire(hid) {
  const h = horse(hid);
  const sl = sireOf(h.sire) || {};
  if (h.sex === 'f') { if (S.mares.length >= T().pad) return null; S.mares.push({ id: h.id, n: h.n, stars: mareStars(h), opt: h.trip, peak: h.mat, gr: h.gr, line: sl.line || '', code: sl.code || '', blocked: [], build: h.build, temp: h.temp, con: h.con, quirk: h.quirk, age: h.age, cover: null, peakOR: h.peak, foals: 0 }); fame(h, 'Broodmare'); }
  else { if (!canStud(h)) return null; const fee = studFee(h); cash(fee, 'stud', h); S.studs.push({ n: h.n, stars: studStars(h), opt: h.trip, peak: h.mat, gr: h.gr, line: sl.line || '', code: sl.code || '', fee: 0, own: 1, until: S.season + Math.max(4, 22 - h.age) }); /* (stands until he is about 22) */ fame(h, 'Stallion'); }
  S.horses = S.horses.filter(x => x !== h); return true;
}
// Who may breed with whom: the live game's rules (js/rules.js -> pairProblem, lotMatch; owner, 23 Nov: "ensure matches have
// the same rules regarding star ratings in terms of who's allowed to breed with who"). Your own coverings: a mare can't be
// more than one star above the stallion, and a mare's card can rule some stallions out. A sale lot's parents also never
// share both sire line and family, and the stallion is never more than three stars above the mare (owner, 24 Nov).
function pairProblem(s, m) {
  if (m.stars > s.stars + 1) return `${m.n} is more than one star above him`;
  // (owner, 24 Nov: "mares max 1 star up on the stallion; let's say 3 stars above" the other way)
  if (s.stars > m.stars + 3) return `He is more than three stars above ${m.n}`;
  if ((m.blocked || []).includes(s.n)) return `${m.n} can't be bred with ${s.n}`;
  return '';
}
const lotMatch = (s, m) => !(s.line && s.code && s.line === m.line && s.code === m.code) && m.stars <= s.stars + 1 && s.stars <= m.stars + 3 && !(m.blocked || []).includes(s.n);
// the outcross note, as the live game shows it
const lineNote = (s, m) => !s.line || !m.line ? '' : s.line !== m.line ? 'Outcross' : s.code === m.code ? 'Same family' : 'Same line';
// a lot's sire, by fee, that the dam may be matched with (the dam re-dealt if none will do)
function lotPair(fees, damOf) { for (let k = 0; k < 30; k++) { const dam = damOf(), fee = fees(), ok = D.stallions.filter(s => (fee == null || s.fee === fee) && lotMatch(s, dam)); if (ok.length) return [pick(ok), dam]; } const dam = damOf(); return [pick(D.stallions.filter(s => lotMatch(s, dam))) || pick(D.stallions), dam]; }
const yearlingValue = y => nice(guideOf(sireOf(y.sire) || { fee: 10000 }, y.ds, y.looks) * 0.8);
const sireOf = n => D.stallions.find(s => s.n === n) || S.studs.find(s => s.n === n) || (D.retired || []).find(s => s.n === n);   // (pensioned stallions, for their stock's pedigrees)
function sires() { const cap = T().fee; return S.studs.filter(s => s.until >= S.season).concat(D.stallions.filter(s => s.fee <= cap)); }
function setCover(mid, sn) { const m = S.mares.find(x => x.id === mid), s = sn ? sireOf(sn) : null; if (s && pairProblem(s, m)) return false; if (m.cover) { const o = sireOf(m.cover); cash(o ? o.fee : 0, 'cover'); } m.cover = null; if (s) { if (s.fee > S.cash) return false; cash(-s.fee, 'cover'); m.cover = s.n; } return true; }
const guideOf = (sire, ds, looks) => nice((sire.fee * 0.55 + [0, 3, 8, 20, 45, 90][ds] * 1000) * [0.8, 0.92, 1.08, 1.3][looks == null ? 1 : looks]);
const SALEW = [null, [{ 10000: 55, 30000: 38, 75000: 7 }, { 1: 50, 2: 35, 3: 15 }], [{ 10000: 30, 30000: 45, 75000: 22, 125000: 3 }, { 1: 30, 2: 40, 3: 25, 4: 5 }], [{ 10000: 12, 30000: 35, 75000: 35, 125000: 13, 200000: 5 }, { 1: 15, 2: 30, 3: 35, 4: 15, 5: 5 }],
  [{ 30000: 10, 75000: 30, 125000: 30, 200000: 30 }, { 2: 10, 3: 30, 4: 35, 5: 25 }], [{ 75000: 15, 125000: 35, 200000: 50 }, { 3: 20, 4: 40, 5: 40 }]];
// one lot of each kind (genSale below deals a mixed batch; the career's sales ask for the kind and standard they want:
// fw the weights of the stallions' fees, dw of the dams' stars)
const WHN = [0, 1.1, 0.95, 0.8, 0.65, 0.5];
const whisper = h => { const z = h.res / 10 + gauss() * WHN[tier()]; return z > 0.9 ? 3 : z > 0.2 ? 2 : z > -0.6 ? 1 : 0; };
function saleYearling(fw, dw, o) {
  // (a dam of the stars drawn, or failing that the nearest there is: the sale must never fail to open)
  const damAt = st => { for (let d = 0; d <= 4; d++) { const L = D.mares.filter(m => Math.abs(m.stars - st) === d); if (L.length) return pick(L) || L[0]; } return D.mares[0]; };
  const [sire, dam] = lotPair(() => +wpick(fw), () => damAt(+wpick(dw))), h = foal(sire, dam, o || {});
  const guide = guideOf(sire, dam.stars, h.looks);
  return { ty: 'y', h, guide, wh: whisper(h), rmax: guide * Math.exp(gauss() * 0.28) * [0.8, 0.95, 1.1, 1.35][h.looks], by: pick(BUYERS), price: 0, lead: null, done: null };
}
// a horse in training: you know what you are getting (pot its potential; fw the fees its sire may have stood at)
function saleHit(pot, age, fw, dmax) {
  const [sire, dam] = lotPair(() => +wpick(fw || { 10000: 1, 30000: 1, 75000: 1 }), () => pick(D.mares.filter(m => m.stars <= (dmax || 3)))), h = foal(sire, dam, { age, pot, mat: age === 2 ? pick(['e', 'n']) : pick(['e', 'n', 'l']) });
  h.runs = age === 2 ? ri(1, 4) : ri(4, 9); h.wins = ri(0, Math.min(2, h.runs)); h.pl = ri(1, 3); h.craft = 3; h.or = Math.round(ability(h, 1) + gauss() * 2 - 1); h.peak = h.or; h.perfs = [h.or];
  // (owner, 24 Nov: "horses who have won can't run in maidens": the form figures are its runs, with exactly its wins
  // and places in them, so the record, the form and the count of wins always agree)
  { h.pl = Math.max(0, Math.min(h.pl, h.runs - h.wins)); const f = []; for (let i = 0; i < h.wins; i++) f.push(1); for (let i = 0; i < h.pl; i++) f.push(rnd() < 0.5 ? 2 : 3); while (f.length < h.runs) f.push(rnd() < 0.15 ? 0 : ri(4, 9));
    for (let i = f.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; } h.form = f; } h.earn = h.wins * 6000 + h.pl * 1500;
  Object.assign(h.k, { pe: h.pot + gauss() * 3, pw: 5, mat: 2, trip: 2, build: 2, style: 2, temp: 2, con: 2, quirk: h.quirk ? 1 : 2 }); h.gs = { mat: h.mat, trip: h.trip, build: h.build, temp: h.temp, con: h.con };
  for (let g = h.gr[0]; g <= h.gr[1]; g++) if (rnd() < 0.7) h.k.gr[g] = 2; regroundGuess(h);
  const guide = valueOf(Object.assign({}, h, { age: age + 1 }));
  return { ty: 't', h, guide, rmax: guide * Math.exp(gauss() * 0.22), by: pick(BUYERS), price: 0, lead: null, done: null };
}
// BROODMARE VALUES (owner, 29 Nov: "a 5-star mare would very seldom be available and would cost millions"): what a mare
// makes, by her stars, as at Tattersalls in December: a modest mare a few thousand, a black-type mare six figures, a
// top-class mare (a Group 1 winner or the dam of one) a million and a half. Younger mares make more; past fifteen little.
// In foal, the cover is worth a good part of the stallion's fee on top.
const MAREV = [0, 6000, 20000, 65000, 250000, 1500000];
function mareValue(m) {
  const a = m.age || 8, af = a <= 9 ? 1 : a <= 12 ? 0.8 : a <= 15 ? 0.5 : 0.25, s = m.inFoal && sireOf(m.inFoal.sire);
  return nice(MAREV[clamp(m.stars, 1, 5)] * af * (m.inFoal ? 1.1 : 1) + (m.inFoal && s ? s.fee * 0.45 : 0));
}
// A mare out of training, new to the stud book (owner, 29 Nov: "can the mares sales include new created mares, not just the
// old lot"): her own sire from the book, her racing to match her stars, and her stock's trip, maturity and ground from
// her sire's side. Her name is kept only if she is bought.
function newMare(st) {
  const L = D.stallions.filter(x => Math.abs(x.stars - st) <= 1), sire = pick(L.length ? L : D.stallions);
  const opt = clamp(sire.opt + ri(-1, 1), 0, 6), peak = opt >= 5 ? wpick({ n: 1, l: 2 }) : opt <= 1 ? wpick({ e: 2, n: 1 }) : pick(['e', 'n', 'l']);
  const gr = sire.gr && rnd() < 0.6 ? sire.gr.slice() : randGround(), band = [[62, 79], [80, 92], [93, 104], [105, 114], [115, 124]][st - 1];
  const raced = !(st <= 2 && rnd() < 0.25), or = raced ? ri(band[0], band[1]) : null, wins = !raced ? 0 : st <= 1 && rnd() < 0.4 ? 0 : ri(1, st + 1);
  return { n: name(sire.n, pick(D.mares).n, 'f'), stars: st, opt, peak, gr, line: sire.line || '', code: sire.code || '', blocked: [], by: sire.n, peakOR: or, wins, made: 1 };
}
// a lot in a mares sale: mostly mares new to the book (fresh), otherwise one of the book's own
function saleMare(st, fresh) {
  const pool = D.mares.filter(m => m.stars === st), m0 = fresh || !pool.length ? newMare(st) : pick(pool);
  const m = Object.assign({}, m0, { id: S.nid++, blocked: m0.blocked || [], age: m0.made ? (rnd() < 0.55 ? ri(4, 6) : ri(7, 13)) : ri(4, 10), cover: null, foals: 0 });
  delete m.fee; delete m.fresh; delete m.age0;
  const guide = nice(mareValue(m) * (0.85 + rnd() * 0.3));
  return { ty: 'm', m, guide, rmax: guide * Math.exp(gauss() * 0.22), by: pick(BUYERS), price: 0, lead: null, done: null };
}
function genSale() {
  const t = tier(), [fw, dw] = SALEW[t], lots = [];
  for (let i = 0; i < 8; i++) lots.push(saleYearling(fw, dw));
  lots.sort((a, b) => a.guide - b.guide);
  for (let i = 0; i < 2; i++) { const age = ri(2, 4); lots.push(saleHit(60 + t * 5 + ri(0, 14), age, { 10000: 1, 30000: 1, 75000: 1 })); }
  for (let i = 0; i < 2; i++) lots.push(saleMare(Math.min(4, +wpick(dw)), rnd() < 0.7));
  return lots;
}

// THE FORECAST: what the trainer expects a horse to run to, now and later, from what he knows (his read of its maturity,
// his estimate of its potential): never the horse's hidden figures. Each point { k, age, p, v, lo, hi }.
function forecast(h) {
  const k = h.k, m = k.mat ? h.gs.mat : 'n', unsureM = !k.mat ? 1 : k.mat < 2 ? 0.5 : 0, pk = PEAKAGE[m], ba = BESTAGE[m];
  const at = (age, p) => { const g = GAP[m][Math.min(9, Math.max(2, age))], a = age > pk ? AGEING[k.con ? h.gs.con : 'sound'] || 1 : 1; return k.pe - h.trim - a * (g[0] + (g[1] - g[0]) * p); };
  const w = (age) => Math.max(1.5, k.pw * 0.9) + unsureM * Math.abs(GAP.l[Math.min(9, Math.max(2, age))][0] - GAP.e[Math.min(9, Math.max(2, age))][0]) * 0.35;
  const pts = [], add = (key, age, p) => { if (age < 2 || age > 9) return; const v = at(age, p) + SUIT; pts.push({ k: key, age, p, v: Math.round(v), lo: Math.round(v - w(age)), hi: Math.round(v + w(age)) }); };
  if (h.age < 2) { add('two', 2, 1); add('three', 3, 1); add('best', Math.max(3, ba), 1); return { pts, mat: m, sureMat: k.mat >= 2, peak: ba }; }
  const now = S.prog; add('now', h.age, now);
  if (now < 0.95) add('end', h.age, 1);
  add('next', h.age + 1, 0.5);
  if (ba > h.age + 1) add('best', ba, 1);
  return { pts, mat: m, sureMat: k.mat >= 2, peak: ba };
}
// this season's handling, as the screens show it: runs so far, the sensible number by the trainer's read of its
// maturity, the good runs and work so far toward a good season, and whether it has been over-raced or hurt
function devState(h) { const d = dvs(h), m = h.k.mat ? h.gs.mat : 'n', cap = (RUNCAP[h.age] || {})[m] || null; return { runs: d.r, cap, good: d.g, over: d.over, hurt: d.hurt, dv: h.dv || 0, max: DEVMAX, young: h.age <= 3, prePeak: h.age < PEAKAGE[m], late2: h.age === 2 && m === 'l' }; }
const arriving = () => S.young.filter(y => y.due === S.season + 1);
const boxesFree = () => T().boxes - S.horses.length - arriving().length;
const nextBid = l => nice(l.price ? l.price * 1.08 + 250 : l.guide * 0.4);
function bid(l) {
  if (l.done) return null; const p = nextBid(l); if (p > S.cash) return 'cash';
  if (l.ty === 'm' ? S.mares.length >= T().pad : boxesFree() <= 0) return 'full';
  l.price = p; l.lead = 'you'; const rp = nice(p * 1.08 + 250);
  if (rp <= l.rmax) { l.price = rp; l.lead = 'riv'; return 'raised'; }
  l.done = 'you'; cash(-p, 'purchase');
  if (l.ty === 'm') S.mares.push(l.m); else { l.h.cost = p; S.horses.push(l.h); }
  return 'won';
}
function pass(l) { if (l.done) return; if (!l.lead || l.lead === 'you') { l.price = nice(Math.max(l.guide * 0.4, l.rmax * (0.8 + rnd() * 0.15))); } l.lead = 'riv'; l.done = 'riv'; }
// 1 January: everyone a year older, youngsters due come into training, this winter's coverings become foals, a new crop of rivals
function newYear() {
  const grew = [];
  for (const h of S.horses) { const g = devGain(h); if (g) { h.pot += g; h.dv = (h.dv || 0) + g; h.k.pe += g * 0.8; grew.push({ n: h.n, id: h.id, g }); } h.dvs = { r: 0, g: 0, over: 0, hurt: 0 }; }
  S.grew = grew;
  for (const h of S.horses) { h.age++; h.fresh = 100; h.load = 0; h.inj = 0; h.sr = 0; h.worked = 0; h.kv++; }
  const due = S.young.filter(y => y.due === S.season + 1); for (const y of due) { y.age = 2; S.horses.push(y); } S.young = S.young.filter(y => y.due !== S.season + 1);
  for (const m of S.mares) { m.age++; if (m.cover) { const s = sireOf(m.cover); if (s) { const y = foal(s, m, { bred: 1, cost: Math.round(s.fee * 0.4) }); y.due = S.season + 2; y.age = 0; S.young.push(y); m.foals++; } m.cover = null; } }
  S.mares = S.mares.filter(m => m.age < (m.retireAt || 21));   // broodmares breed until about twenty (was 16)
  S.season++; genStars(); S.ss = newSeasonStats(); VC.clear(); return due;
}

const R = { guess, CFG, on: ON, setData, get D() { return D; }, TRIPS, GOINGS, COURSE, TYPE, TIERS, CLS, CLASSICS, QUIRKS, QDESC, LAB, GREEN, COST, SD, BUYERS,
  use, init, get S() { return S; }, clearViews: () => VC.clear(), luck, newSeasonStats, cash, addRep, rnd, mk, gauss, ri, pick, clamp, wpick, nice,
  pubFig, fIdx, fLabel, tripOff, tripMod, tripLabel, groundMod, tripAt, groundLabel, trackMod, ctype, isAW, freshMod, PACE, floorOf, tier, T, ability, estAb, SUIT, dayAb, potStar, potWord, orStars,
  rname, nameMine, foal, evid, starters, genStars, starAb, std, genField, prepRace, eligible, view, options, picks, autoPick, horse, gallop, runRace, rest,
  pairProblem, lotMatch, lineNote, valueOf, studStars, mareStars, starsAt, mPeak, canStud, studFee, sell, retire, yearlingValue, sireOf, sires, setCover, guideOf, genSale, forecast, devState, REC, LOAD, LOAD_REC, LOAD_FREE, loadCap, EASY_REC, recOf, BESTAGE, RUNCAP, DEVMAX, DEVGOOD, PEAKAGE, GAP, saleYearling, saleHit, saleMare, newMare, mareValue, MAREV, arriving, boxesFree, nextBid, bid, pass, newYear };
root.TBRULES = R; if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
