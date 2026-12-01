// =====================================================================================================================
// Thoroughbred, the career hub: what happens between the screens (20 Nov 2026). No screen code in here, so it runs in
// Node for testing (game/tools/career_test.js).
//
// THE RULES ARE NOT IN THIS FILE. The horses, what is hidden about them, the trainer's view, race day, the
// handicapper, gallops, the sales and the stud are js/career/rules/rules.js (window.TBRULES, the "Thoroughbred Career"
// prototype's rules), reached through js/career/rules/hub-adapter.js (window.TBJOIN). Read rules/README.md first.
// This file is the HOST: it owns the year (the real calendar, week by week), which races are on offer, entries and
// their fees, the going, the sales through the year, the stud's seasons, the book of money, the post, the goals and
// the owners' table, and it calls the rules in the order the README sets out.
//
// One state object, S, is both the hub's save and the rules' state (TBRULES.init adds its own fields to it).
// Two counters of years live in it, and they are different: S.season is the rules' (it turns on 1 January, when
// horses age), S.yr is the calendar's racing year (it turns in late March, at week 1, and dates are worked out from it).
// Time: the 33 turf weeks of the calendar (23 March to 8 November), then five winter turns of about a month each.
// Within a week time moves DAY BY DAY (owner, 20 Nov: "day by day, with a skip button"): S.day is today's date (the
// calendar's own dates, in the first year's terms). Your runners race on their own days; at the end of the last day
// the week ends (the keep, resting, the training report) and the next begins. The week stays the unit for the keep
// and the rules' resting. ENTRIES are by the day (owner, 22 Nov: "we can enter horses any day"): h.entries is keyed by
// the race's date, so a horse can run twice in a week, but not within two days of another run (tooClose).
// TRAINING RUNS ITSELF (owner, 20 Nov): no gallops to hand out. At the end of each week the assistant trainer works
// the string (autoTrain) and his report comes in at Warren Hill.
// =====================================================================================================================
(function (root) {
"use strict";
const D = root.CAREER_DATA, R = root.TBRULES, J = root.TBJOIN;
J.setup(D);                                                      // the hub's stallions, mares, names and rival owners; weekly turns
// Where the two prototypes differ (the table in rules/README.md) the hub's own way is kept until the owner says
// otherwise: weekly turns, these costs, two gallops a week, one runner a race, sellers and claimers that can lose you
// the horse, the real sales through the year, foal-yearling-in training, this reputation table, the hub's goals.
// The hub also gives one more paddock at each tier than the rules' own table (it starts you with two mares).
[2, 3, 4, 5, 6].forEach((p, i) => { R.TIERS[i + 1].pad = p; });
const TIERS = R.TIERS, GOINGS = R.GOINGS, TRIPN = R.TRIPS;
const COST = { training: 600, mare: 250, young: 120 };         // a month (owner, 20 Nov: "monthly yard outgoings"; was 150/60/30 a week)
// ---------------------------------------------------------------- the yard's facilities (the build order's step 6)
// Owner, 20 Nov: "monthly yard outgoings that start low and grow with facility upgrades you buy to improve training ...
// yard size not fixed by reputation". You start with 6 boxes and 3 paddocks; everything else is bought, once, and then
// costs its upkeep every month. Reputation still decides the trainer's eye, the stallions and who will ride.
const FAC = {
  barn: { n: "A new barn", what: "Four more boxes in the yard.", cost: 40000, up: 350, max: 4 },
  paddock: { n: "More paddocks", what: "Two more paddocks at the stud: room for two more mares and their young.", cost: 25000, up: 200, max: 3 },
  walker: { n: "A horse walker", what: "Horses freshen up faster between runs.", cost: 15000, up: 120, max: 1 },
  stalls: { n: "Practice starting stalls", what: "Green horses learn the job faster, and slow starters are cured sooner.", cost: 8000, up: 60, max: 1 },
  pool: { n: "An equine pool", what: "Injured horses come back sooner.", cost: 35000, up: 300, max: 1 },
  aw: { n: "An all-weather gallop", what: "A serious piece of work every week, whatever the weather: you find out about your horses twice as fast.", cost: 60000, up: 450, max: 1 },
  hill: { n: "An uphill woodchip gallop", what: "Fitter horses: about a pound better on race day.", cost: 90000, up: 600, max: 1 } };
const fac = (S) => (S.fac = S.fac || {});
const yardBoxes = (S) => 6 + 4 * (fac(S).barn || 0), yardPads = (S) => 3 + 2 * (fac(S).paddock || 0);
function buyFacility(S, k) {
  use(S); const f = FAC[k], have = fac(S)[k] || 0; if (!f) return "No such thing";
  if (have >= f.max) return "You have that already"; if (S.cash - f.cost < 0) return `It costs ${money(f.cost)}: more than the bank holds`;
  pay(S, "Facilities", `${f.n} (upkeep ${money(f.up)} a month)`, -f.cost); S.fac[k] = have + 1; use(S);
  news(S, "note", f.n.replace(/^An? /, "").replace(/^./, (c) => c.toUpperCase()) + " at the yard", f.what, "stables"); return null;
}
// Prize money is the calendar's own (the real races' figures): the rules were balanced on it, at these costs.
const REP = { "Group 1": 100, "Group 2": 50, "Group 3": 35, "Listed": 25, "Heritage handicap": 30, "Sales race": 20 };
const REPCLS = { 2: 10, 3: 6, 4: 4, 5: 3, 6: 2 };
const CHIPS = ["Outclassed", "Place chance", "In the mix", "Big chance", "Hard to beat"];

// ---------------------------------------------------------------- the year, from the data
const MEET = D.meetings.map((m, i) => ({ i, date: m[0], course: m[1], name: m[2], kind: m[3], evening: !!m[4], week: m[5], races: [], aw: D.courses[m[1]].surface !== "Turf" }));
const RACES = D.races.map((r, i) => {
  const o = { id: i, m: MEET[r[0]], time: r[1], name: r[2], type: r[3], cls: r[4], band: r[5], ages: r[6], sex: r[7], f: r[8], dist: r[9], straight: !!r[10],
    prize: r[11], lo: r[12], hi: r[13], ratings: r[14], big: !!r[15], note: r[16] };
  o.hcap = o.type === "Handicap" || o.type === "Heritage handicap" || o.type === "Nursery" || o.type === "Group 1 handicap";   // (the Melbourne Cup)
  o.top = o.band ? +o.band.split("-")[1] : null;
  o.m.races.push(o); return o;
});
// RACING ABROAD (step 9): the big days in Ireland, France, Dubai, Japan, America and Australia. Any horse can go (no
// invitations: owner, 23 Nov); the trip costs money (the Japan Cup pays the way) and a long flight takes it out of a horse.
const REGION = {
  Ireland: { n: "Ireland", travel: 2500, long: 0, min: 90 }, France: { n: "France", travel: 4000, long: 0, min: 95 },
  Dubai: { n: "Dubai", travel: 12000, long: 1, min: 105 }, Japan: { n: "Japan", travel: 0, long: 1, min: 110, paid: 1 },
  USA: { n: "America", travel: 15000, long: 1, min: 100 }, Australia: { n: "Australia", travel: 20000, long: 1, min: 100 } };
const abroadOf = (r) => { const c = D.courses[r.m.course]; return c && c.tier === "abroad" ? REGION[c.region] || null : null; };
const travelOf = (r) => { const a = abroadOf(r); return a ? a.travel : 0; };
// asked to run? (a two-year-old: a winner, or rated 85; the Melbourne Cup: a handicap mark in its band)
function inviteWhy(h, r) {
  const a = abroadOf(r); if (!a) return null; const big = (h.big || []).length > 0, best = Math.max(h.or || 0, h.peak || 0);
  if (r.ages === "2yo") return h.wins || best >= 85 ? null : `Not asked: a two-year-old needs a win or a rating of 85 to travel`;
  if (r.hcap) return best >= 100 ? null : `Not asked: a rating of 100 or more gets a run`;
  return best >= a.min || (big && best >= a.min - 10) ? null : `Not asked: ${a.n} wants a rating of ${a.min}${a.min - 10 > 0 ? ` (or a Group or Listed winner rated ${a.min - 10})` : ""}`;
}
const WEEKS = D.weeks, NW = WEEKS.length;
const MEETS_OF = WEEKS.map((w) => MEET.filter((m) => m.week === w.w));
const weekInfo = (w) => WEEKS[w - 1];
const isWinter = (w) => w > 33;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// a calendar date in a later racing year: the same day of the week, 52 weeks on for each year, and a week more whenever
// that has slipped the calendar three or four days early (owner, 30 Nov, in 2033: "I should have the October yearling
// sales but it's showing the December mares": 52 weeks a year had drifted the whole calendar nine days early by then)
const yearShift = (yr) => { const n = (yr == null ? 1 : yr) - 1; return 364 * n + 7 * Math.round(n * 1.2425 / 7); };
function dateOf(iso, yr) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + yearShift(yr || 1)); return d; }
const fmtDay = (iso, yr) => { const d = dateOf(iso, yr); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const fmtSpan = (w, yr) => { const a = dateOf(weekInfo(w).a, yr), b = dateOf(weekInfo(w).b, yr);
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}` : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`; };
const yearOf = (w, yr) => dateOf(weekInfo(w).a, yr).getUTCFullYear();
const money = (n) => (n < 0 ? "−£" : "£") + Math.abs(Math.round(n)).toLocaleString("en-GB");
const ORD = ["", "1st", "2nd", "3rd", "4th"];

// ---------------------------------------------------------------- luck for the hub's own business (the going, the rivals' table); the rules keep their own in S.rs
function rnd(S) { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// point the rules at this game (they play one game at a time)
// ---------------------------------------------------------------- the stud book grows (owner, 23 Nov: "ensure the game
// has the capacity to create more stallions and mares from the game engine"). Each New Year the rival stars who leave
// racing go to stud: the best colts (rated 108+) become stallions in the stud book, at a fee by their class, marked as
// first-season sires until their first crop runs; the fillies join the broodmare pool (the sales' mares and dams). Each
// takes its sire line and family from a sire of its class. They are kept in the save (S.newSires, S.newMares) and laid
// over the data's 45 stallions and 50 mares for that career.
// AGES (owner, 23 Nov: "realistic [ages] for retirement of horses, stallions etc"): the data's stallions are given an age
// at the start of a career (6 to 18, the same every career) and are pensioned at 21 to 24; the data's mares are 4 to 18
// and leave the broodmare pool at 20 to 22. The game's own stallions go to stud at four or five; your own mares breed
// until about twenty, your own stallions stand until about twenty-two.
let BOOK_S = null, BOOK_M = null, BOOK_FOR = null, BOOK_KEY = "";
const studAge = (S, x, kind) => x.age0 != null ? x.age0 + (S.season - x.fresh) : (kind === "s" ? 6 + Math.floor(jhash(x.n, "age") * 13) : 4 + Math.floor(jhash(x.n, "mage") * 15)) + (S.season - (S.season0 || S.season));
const pensionAt = (x, kind) => kind === "s" ? 21 + Math.floor(jhash(x.n, "pen") * 4) : 20 + Math.floor(jhash(x.n, "mpen") * 3);
const inBook = (S, x, kind) => studAge(S, x, kind) < pensionAt(x, kind);
// YOUNG SIRES (owner, 24 Nov: "the new stallions should still be considered variable star ratings ... they can be
// firmed up over the time of the game ... same with new stallions entering in future seasons ... based on their
// performances"). Until his first two-year-olds have raced, a stallion is rated by the market on his own racing; as a
// sire he may turn out a star better or worse. His foals get what he really is (x.ts); the book shows his stars as
// unproven. At the New Year after his first crop's two-year-old season his stars are firmed up, the news says so, and
// his fee follows. The data's young sires, by the year their first crop runs (season 1 is 2026):
const YOUNG_SIRES = { Baaeed: 2026, "Native Trail": 2026, Vadeni: 2026, "Little Big Bear": 2026, "Study Of Man": 2027, Paddington: 2027, Mostahdaf: 2027, "Ace Impact": 2027,
  "Modern Games": 2027, Chaldean: 2027, "King of Steel": 2028, "Auguste Rodin": 2028, "City of Troy": 2028 };
const run1Of = (x) => YOUNG_SIRES[x.n] ? YOUNG_SIRES[x.n] - 2025 : x.run1 != null ? x.run1 : x.fresh != null ? x.fresh + 3 : null;
function trueStars(S, x) {
  if (S.tsKey == null) S.tsKey = String(S.seed); const r = jhash(x.n, "ts" + S.tsKey);
  return clamp(x.stars0 + (r < 0.25 ? -1 : r < 0.75 ? 0 : 1), 1, 5);
}
// the stallions' stars as this career has them: unproven (x.vary, x.ts) or firmed up (S.sireFirm)
function sireStars(S, list) {
  for (const x of list) {
    if (x.stars0 == null) { x.stars0 = x.stars; x.fee0 = x.fee; }
    const run1 = run1Of(x), firm = S.sireFirm && S.sireFirm[x.n];
    if (firm != null) { x.stars = firm; x.fee = x.own ? 0 : R.nice(x.fee0 * SFEE[firm] / SFEE[x.stars0]); delete x.ts; x.vary = 0; }
    else { x.stars = x.stars0; x.fee = x.fee0; if (run1 != null && S.season <= run1) { x.ts = trueStars(S, x); x.vary = 1; } else { delete x.ts; x.vary = 0; } }
  }
}
// at the New Year: the young sires whose first two-year-olds have just had their season
function firmSires(S, rep) {
  S.sireFirm = S.sireFirm || {}; const out = [];
  for (const x of BOOK_S.concat(S.newSires || [], S.studs || [])) { if (S.sireFirm[x.n] != null || run1Of(x) !== S.season - 1 || x.stars0 == null) continue;
    const t = trueStars(S, x); S.sireFirm[x.n] = t; out.push([x, t]); }
  if (!out.length) return; BOOK_KEY = "";
  const say = ([x, t]) => `${x.n}: ${t > x.stars0 ? `better than his own racing promised, up to ${"★".repeat(t)}` : t < x.stars0 ? `disappointing, down to ${"★".repeat(t)}` : `as good as expected, ${"★".repeat(t)}`}`;
  news(S, "stud", out.length === 1 ? `${out[0][0].n}'s first crop has had its season` : "Young sires: the first crops have had their season", out.map(say).join(". ") + ". Their stars and fees are firmed up.", "stud");
  for (const o of out) rep.events.push({ kind: "stud", text: `Young sire ${say(o)}.` });
}
function studBook(S) {
  const d = R.D; if (!d) return; if (!BOOK_S) { BOOK_S = d.stallions.slice(); BOOK_M = d.mares.slice(); }
  if (S.season0 == null && S.season != null) S.season0 = S.season;
  const key = [S.season, (S.newSires || []).length, (S.newMares || []).length, Object.keys(S.sireFirm || {}).length, (S.studs || []).length].join("/");
  if (BOOK_FOR === S && BOOK_KEY === key) return;
  const all = BOOK_S.concat(S.newSires || []), mares = BOOK_M.concat(S.newMares || []);
  d.stallions.length = 0; d.stallions.push(...all.filter((x) => inBook(S, x, "s"))); d.retired = all.filter((x) => !inBook(S, x, "s"));
  d.mares.length = 0; d.mares.push(...mares.filter((x) => inBook(S, x, "m"))); BOOK_FOR = S; BOOK_KEY = key;
  for (const x of S.studs || []) if (x.run1 == null) x.run1 = S.season + 3;   // your own stallions: unproven until their first crop runs
  sireStars(S, all.concat(S.studs || []));
}
const SFEE = [0, 10000, 30000, 75000, 125000, 200000];   // a stallion's fee by his stars (the data's own fee levels)
// The rival stars who retired this New Year (in the rules' list before, not after) go to stud
function toStud(S, before, rep) {
  const now = new Set((S.stars || []).map((x) => x.n)), gone = before.filter((x) => !now.has(x.n)), made = [];
  const rate = (x) => x.base + (x.ag === 2 ? 0.65 : x.ag === 3 ? 0.5 : 0) * 15;   // his rating at the end of his last season
  const sireFor = (stars) => { const L = BOOK_S.filter((st) => Math.abs(st.stars - stars) <= 1); return L[Math.floor(rnd(S) * L.length)] || BOOK_S[0]; };
  // (at most three stallions a year, and stars as the stud book has them: a champion 5, a Group 1 horse 4, a Group horse 3)
  S.newSires = S.newSires || [];
  // the stallions pensioned this New Year (the well-known ones make the news)
  const old = BOOK_S.concat(S.newSires).filter((x) => studAge(S, x, "s") === pensionAt(x, "s") && x.stars >= 3);
  if (old.length) news(S, "stud", old.length === 1 ? `${old[0].n} is pensioned` : `${old.length} stallions pensioned`, (old.length === 1 ? `At ${studAge(S, old[0], "s")}` : old.map((x) => `${x.n}, at ${studAge(S, x, "s")}`).join(", ")) + ". Their stock still runs, and still sells on their names.", "stud");
  const colts = gone.filter((x) => x.sex === "c" && rate(x) >= 110).sort((a, b) => rate(b) - rate(a)).slice(0, 3);
  for (const x of colts) { const r = rate(x), stars = r >= 128 ? 5 : r >= 121 ? 4 : r >= 114 ? 3 : 2, sire = sireFor(stars);
    const st = { line: sire.line, code: sire.code, blocked: [], n: x.n, stars, opt: Math.min(6, x.t), peak: x.ag <= 3 ? "n" : "l", gr: x.g, fee: R.nice(SFEE[stars] * 0.75), fresh: S.season, age0: x.ag + 1, by: sire.n, peakOR: Math.round(r) };
    (S.newSires = S.newSires || []).push(st); made.push(st);
    rep.events.push({ kind: "stud", text: `${x.n} (rated ${Math.round(r)}) retires to stud: ${"★".repeat(stars)}, ${money(st.fee)} a cover.` }); }
  S.newMares = S.newMares || [];
  // and two lesser horses each year (a Group or Listed winner, and a good handicapper), so the cheaper end of the book
  // is renewed too
  for (const [stars, r] of [[2, 106 + rnd(S) * 6], [1, 96 + rnd(S) * 8]]) { const sire = sireFor(stars), n = R.D ? newSireName(S, sire) : "Unknown";
    if (S.used[n] || BOOK_S.some((x) => x.n === n) || S.newSires.some((x) => x.n === n)) continue; S.used[n] = 1;
    const st = { line: sire.line, code: sire.code, blocked: [], n, stars, opt: Math.floor(rnd(S) * 6), peak: "n", gr: [1, 3], fee: SFEE[stars], fresh: S.season, age0: 5, by: sire.n, peakOR: Math.round(r) };
    S.newSires.push(st); made.push(st); }
  const fillies = gone.filter((x) => x.sex === "f").sort((a, b) => rate(b) - rate(a)).slice(0, 3);
  for (const x of fillies) { const r = rate(x), stars = R.starsAt(r), sire = sireFor(stars);
    (S.newMares = S.newMares || []).push({ line: sire.line, code: sire.code, blocked: [], n: x.n, stars, opt: Math.min(6, x.t), peak: "n", gr: x.g, fee: 0, by: sire.n, peakOR: Math.round(r), fresh: S.season, age0: x.ag + 1 }); }
  if (made.length) news(S, "stud", made.length === 1 ? `New at stud: ${made[0].n}` : `${made.length} new stallions at stud`, made.map((st) => `${st.n} (by ${st.by}), rated ${st.peakOR}: ${"★".repeat(st.stars)} at ${money(st.fee)}`).join(". ") + ". Unproven sires: until their first crop has run, each could prove a star better or worse.", "stud");
  if (fillies.length) rep.events.push({ kind: "stud", text: `${fillies.length} of the best fillies have retired to the paddocks: their foals will be in the sales.` });
  studBook(S);
}
const use = (S) => { if (R.S !== S) R.use(S); studBook(S);
  if (S && S.horses) { const b = yardBoxes(S), p = yardPads(S); for (let t = 1; t < R.TIERS.length; t++) { R.TIERS[t].boxes = b; R.TIERS[t].pad = p; } }
  if (S && S.horses) { for (const h of S.horses) if (!h.flex) flexOf(h); for (const h of S.horses) if (!h.k.mat || !h.k.build || !h.k.temp) yardRead(h); for (const y of S.young || []) if (y.age >= 1 && y.k && (!y.k.mat || !y.k.build || !y.k.temp)) yardRead(y); }
  if (S && S.horses && S.jk && !S.past1) { S.past1 = 1; for (const h of S.horses) pastRuns(S, h); }   // (a save from before the earlier runs were given races)
  if (S && S.horses && !S.byDay) { S.byDay = 1; for (const h of S.horses) { const e = h.entries || {}; h.entries = {}; for (const k of Object.keys(e)) { const r = RACES[e[k]]; if (r) h.entries[r.m.date] = r.id; } } }   // (a save from before day entries)
  if (S && S.week && !S.day) { S.day = weekInfo(S.week).a; S.wk = S.wk || { cash0: S.cash, rep0: S.rep, res: [] }; } return S; };   // (a save from before days: today is the week's first day)
const tierOf = (S) => { use(S); return R.tier(); };
const horse = (S, id) => S.horses.find((h) => h.id === id);
const SEXN = { c: "colt", f: "filly", g: "gelding" };
const sexWord = (h) => (h.sex === "f" && h.age >= 5 ? "mare" : h.sex === "c" && h.age >= 5 ? "horse" : SEXN[h.sex]);

// ---------------------------------------------------------------- the book and the post
// Money moves only through the rules (TBRULES.cash), which call back here so every pound is written in the book.
// When the hub knows better than the rules what a payment is for, it says so in NOTE first.
const MONEY = { prize: "Prize money", sale: "Horses sold", stud: "Stud income", cover: "Stud fees", purchase: "Horses bought", fees: "Training fees", race: "Entry fees" };
let NOTE = null;
R.on.money = (amt, why, h) => {
  const S = R.S; if (!S || !S.ledger || !amt) return;
  const n = NOTE || {}, cat = n.cat || MONEY[why] || "Other", hid = n.hid || (h && h.id) || 0;
  const text = n.text || (why === "prize" ? `${h.n}: prize money` : why === "sale" ? `${h.n} sold` : why === "stud" ? `${h.n} retires to stand as a stallion` : why === "cover" ? (amt < 0 ? "A stud fee" : "A stud fee returned") : why === "purchase" ? "Bought at the sales" : cat);
  S.ledger.push({ s: S.yr, w: S.week, cat, text, amt, hid }); if (S.ledger.length > 400) S.ledger.splice(0, S.ledger.length - 400);
  const y = S.year; (amt > 0 ? y.in : y.out)[cat] = ((amt > 0 ? y.in : y.out)[cat] || 0) + Math.abs(amt);
  if (hid && cat === "Entry fees") { const x = horse(S, hid); if (x) x.kept -= amt; }
};
function pay(S, cat, text, amt, hid) { if (!amt) return; use(S); NOTE = { cat, text, hid: hid || 0 }; try { R.cash(amt, "hub"); } finally { NOTE = null; } }
function noted(note, fn) { NOTE = note; try { return fn(); } finally { NOTE = null; } }
function news(S, kind, title, body, go, hid) { S.news.unshift({ s: S.yr, w: S.week, kind, title, body, go: go || null, hid: hid || null, read: false }); if (S.news.length > 80) S.news.length = 80; }

// ---------------------------------------------------------------- a new career
// A horse that joins you with runs behind it (the gift, horses in training from the sales) has only its form figures
// from before: its earlier runs are given real races from last season's calendar to suit it (a maiden or novice until it
// had a mark, then handicaps in its band, near its best trip), the positions its figures say, and its rating run by run
// up to the mark it has now (owner, 24 Nov: "see the race record for our horses for their full career").
const PASTOK = { "2yo": [2, 2], "3yo": [3, 3], "2yo+": [2, 99], "3yo+": [3, 99], "4yo+": [4, 99] };
function pastRuns(S, h) {
  const have = (h.hist || []).length + (h.rec || []).filter((x) => x.past).length, n = (h.form || []).length - have; if (n <= 0 || h.age < 3) return;
  // (the wins in its form are its wins: a horse with a 1 in its form has won, and can't run in a maiden)
  { const w = h.form.filter((p) => p === 1).length, p = h.form.filter((x) => x === 2 || x === 3).length; if (w > h.wins) h.wins = w; if (p > h.pl) h.pl = p; if (h.form.length > h.runs) h.runs = h.form.length; }
  const figs = h.form.slice(0, n), age = h.age - 1, trip = h.gs ? h.gs.trip : h.trip, J = jocks(S).list.filter((j) => j.lv <= 2 && !j.claim);
  // the marks, backwards from the one it has now: a win about 5 lb, a second 2, a third 1, unplaced runs a little off
  const rated = (i) => i >= 2 || figs.slice(0, i).some((p) => p === 1); const orIn = [], orOut = []; let mark = h.or;
  for (let i = n - 1; i >= 0; i--) { const p = figs[i], ch = !rated(i) ? 0 : p === 1 ? 5 : p === 2 ? 2 : p === 3 ? 1 : p >= 6 || p === 0 ? -2 : -1;
    orOut[i] = rated(i + 1) || i === n - 1 ? mark : null; orIn[i] = rated(i) ? mark - ch : null; if (rated(i)) mark -= ch; }
  for (let i = 0; i < n; i++) { if (orOut[i] == null && (figs[i] === 1 || i === 1)) orOut[i] = orIn[i + 1] != null ? orIn[i + 1] : h.or; }
  const used = new Set(), out = [];
  for (let i = 0; i < n; i++) {
    const wk = Math.round(6 + (i + 0.5) * (26 / n)), orx = orIn[i], sexOk = (r) => !(r.sex === "F" && h.sex !== "f") && !(r.sex === "C" && h.sex === "f"), ok = (r) => { const a = PASTOK[r.ages]; return a && age >= a[0] && age <= a[1] && sexOk(r) && R.tripOff(trip, r.f) <= 1; };
    let pool = [];
    for (let w = wk; w <= wk + 2 && !pool.length; w++) pool = weekRaces(w).filter((r) => !used.has(r.id) && ok(r) && (orx == null ? /Maiden|Novice/.test(r.type) : hcapLike(r) && !isClaim(r) && r.top && orx <= r.top && orx >= r.top - 20));
    if (!pool.length) for (let w = wk - 3; w <= wk + 5 && !pool.length; w++) pool = weekRaces(w).filter((r) => !used.has(r.id) && (orx == null ? /Maiden|Novice/.test(r.type) : hcapLike(r) && !isClaim(r)) && sexOk(r) && PASTOK[r.ages] && age >= PASTOK[r.ages][0] && age <= PASTOK[r.ages][1]);
    if (!pool.length) continue;
    const r = pool[Math.floor(rnd(S) * pool.length)], f = figs[i], of = Math.max(f === 0 ? 11 : f + 2, 6 + Math.floor(rnd(S) * 8)), pos = f === 0 ? Math.min(of, 10 + Math.floor(rnd(S) * 3)) : f;
    used.add(r.id);
    const btn = pos === 1 ? -Math.round((0.25 + rnd(S) * 2.5) * 4) / 4 : Math.round(((pos - 1) * (0.9 + rnd(S) * 0.9) + rnd(S)) * 4) / 4;
    const gw = ["Heavy", "Soft", "Good to soft", "Good", "Good to firm"][Math.min(4, Math.max(0, 1 + Math.floor(rnd(S) * 4)))];
    out.push({ past: 1, yr: S.yr - 1, s: S.season - 1, day: r.m.date, rid: r.id, hid: h.id, name: h.n, pos, of, btn, going: r.m.aw ? "Standard" : gw, or0: orx, or1: orOut[i],
      prize: pos <= 4 ? Math.round(r.prize * [1, 0.38, 0.19, 0.09][pos - 1]) : 0, odds: "", jockey: J.length ? J[Math.floor(rnd(S) * J.length)].n : "", jock: "" });
  }
  h.rec = out.concat(h.rec || []);
}
// The trainer's first look (owner, 24 Nov: "on unraced horses and 2yos ... maturity, temperament, build we would
// understand"): a horse in your care, yearling up, is seen every day, so its trainer has a first impression of how
// forward it is, how it's made and how it carries itself before it ever runs; as good as his eye (the reputation tier's
// accuracy), and racing confirms or corrects it. What only racing shows (trip, ground, style, quirks) stays unknown.
const LOOKKEYS = [["mat", ["e", "n", "l"]], ["build", ["gal", "agi", "ver"]], ["temp", ["calm", "even", "hot"]]];
function yardRead(h) { if (!h || !h.k || h.age < 1) return; for (const [key, opts] of LOOKKEYS) if (!h.k[key]) { h.gs[key] = R.guess(h, key, opts); h.k[key] = 1; } }
// what the hub keeps on a horse beside the rules' own record
const extras = (S, h, o) => Object.assign(h, { entries: {}, colour: h.colour || pick(S, ["bay", "bay", "bay", "chestnut", "chestnut", "brown", "grey", "black"]), kept: 0, aw: 0, galloped: false, fromSale: false, joined: [S.yr, S.week] }, o || {});
// a homebred at the stud: a foal (age 0) or a yearling (age 1), waiting to come into training at two
// a rival's horse new to stud: a name from the name maker (js/names.js) on its sire's themes, or the old two-word names
function newSireName(S, sire) {
  if (typeof TBNAMES !== "undefined") { const m = R.D.mares[Math.floor(rnd(S) * R.D.mares.length)], n = TBNAMES.make({ sire: sire.n, dam: m.n, sex: "c", rnd: () => rnd(S) }); if (n) return n; }
  return D.nameA[Math.floor(rnd(S) * D.nameA.length)] + " " + D.nameB[Math.floor(rnd(S) * D.nameB.length)];
}
// NAMING YOUR OWN (owner, 29 Nov: "in the long game you should have the chance to auto name or create your own"): every
// horse arrives with a name from the name maker (js/names.js) on its sire's and dam's themes. Until it first runs (and
// while it isn't entered for a race) you can change it: one of the ideas, more ideas, or your own, checked by the same
// rules (18 characters, letters, spaces and apostrophes, nothing rude, no famous horse, none taken in this career).
// h.nm = 1 once you've chosen (or kept) its name, and it stops asking.
const youngOrHorse = (S, id) => horse(S, id) || S.young.find((y) => y.id === id);
function nameable(S, h) { return !!h && typeof TBNAMES !== "undefined" && (h.runs || 0) === 0 && !Object.keys(h.entries || {}).length; }
const toName = (S) => S.young.filter((y) => y.age >= 1 && !y.nm && nameable(S, y)).concat(S.horses.filter((h) => !h.nm && nameable(S, h)));
function nameTaken(S, n, h) { const u = n.toUpperCase(), same = (x) => x && x !== h && String(x.n).toUpperCase() === u;
  return !!S.used[n] && n !== h.n || S.horses.some(same) || S.young.some(same) || S.mares.some(same) || (S.stars || []).some(same) || (S.newSires || []).some(same) || (S.studs || []).some(same); }
function nameIdeas(S, id, k) { use(S); const h = youngOrHorse(S, id); if (!h || typeof TBNAMES === "undefined") return [];
  return TBNAMES.ideas({ sire: h.sire, dam: h.dam, sex: h.sex === "f" ? "f" : "c", rnd: Math.random, used: { has: (n) => nameTaken(S, n, h) } }, k || 3); }
function nameCheck(S, id, n) { use(S); const h = youngOrHorse(S, id); if (!h || typeof TBNAMES === "undefined") return { ok: false, why: "Can't be named now" };
  const c = TBNAMES.check(n, null, h.sex === "f" ? "f" : "c"); if (!c.ok) return c; if (c.name !== h.n && nameTaken(S, c.name, h)) return { ok: false, why: "Already taken in this career" }; return c; }
function rename(S, id, n) {
  use(S); const h = youngOrHorse(S, id); if (!nameable(S, h)) return "A horse can be renamed only before it first runs, and not while it's entered.";
  const c = nameCheck(S, id, n); if (!c.ok) return c.why;
  if (c.name !== h.n) { const was = h.n; delete S.used[was]; S.used[c.name] = 1; h.n = c.name; news(S, "note", `${was} is now ${c.name}`, `Your ${h.age < 1 ? "foal" : h.age === 1 ? "yearling" : h.age + "-year-old"} by ${h.sire} out of ${h.dam} has a new name.`, "stables", h.id); }
  h.nm = 1; return null;
}
function keepName(S, id) { use(S); const h = youngOrHorse(S, id); if (h) h.nm = 1; }
function bornTo(S, sireName, m, age) { const s = R.sireOf(sireName), y = R.foal(s, m, { bred: 1, cost: Math.round(s.fee * 0.4) }); y.age = age; y.stage = age ? "yearling" : "foal"; return extras(S, y); }
// THE START (owner, 22 Nov: "how do we start that gives you the agency to kick on, and not just be reliant on luck of
// the first horses?"): one honest old handicapper, a gift from your first owner, so there is always something to run;
// £75,000 in the bank, of which £15,000 is kept back for the keep; and the opening sale at Tattersalls (openingSale),
// a catalogue of horses in training with everything known about them shown, dealt so
// there are fair buys at every price. The stud (two mares, a foal, a yearling) is as before.
// (24 Nov: a career starts in week 1, the Lincoln meeting, with the Opening Sale that week; it used to start in week 4)
// THREE WAYS TO START (owner, 30 Nov, of the old start's two modest mares: "hard to afford stallions ... one broodmare
// is fine, plus another horse"; he chose "choose your start"): every yard has the gift handicapper, then
//   racing:   a two-year-old ready to run as well, no stud, £60,000
//   balanced: a two-year-old ready to run, one 3-star mare in foal (no stallion fee this year), £75,000
//   breeder:  two 3-star mares in foal and a yearling, £40,000
const STARTS = {
  racing: { n: "Racing yard", cash: 60000, w: "Two horses in training, no stud: the most money to buy more runners.", two: 1, mares: 0, yearling: 0 },
  balanced: { n: "Balanced", cash: 75000, w: "A runner, a two-year-old and one good mare in foal: race now, breed in time.", two: 1, mares: 1, yearling: 0 },
  breeder: { n: "Breeding stud", cash: 40000, w: "Two good mares in foal and a yearling, but only the old handicapper to race: the long game.", two: 0, mares: 2, yearling: 1 } };
function newGame(seed, stable, kind) {
  const K = STARTS[kind] || STARTS.balanced;
  const S = { v: 2, seed: seed | 0 || 20261120, yr: 1, week: 1, stable: stable || "Your stable", cash: K.cash, start: STARTS[kind] ? kind : "balanced", ledger: [], news: [], trophies: [], going: {}, sale: null, gallops: 0, last: null, rd: null,
    year: { in: {}, out: {}, runs: 0, wins: 0, places: 0, start: K.cash }, stats: { runs: 0, wins: 0 }, rivals: [], goals: [] };
  R.init(S, S.seed); studBook(S);   // (the stud book as it stands at the start of a career, not the last save's)
  S.rivals = D.rivals.map((r) => ({ name: r.name, tier: r.tier, pic: r.pic, pts: Math.round([0, 1500 + rnd(S) * 1500, 620 + rnd(S) * 820, 150 + rnd(S) * 380, 8 + rnd(S) * 110][r.tier]) }));
  // the gift: the rules' honest handicapper with a mark (their other two starters are not used: you buy your own)
  const st = R.starters(), gift = st[0], two = K.two ? st[1] : null; for (const h of st.slice(1)) if (h !== two) delete S.used[h.n];
  extras(S, gift, { gift: 1 }); gift.cost = 0; S.horses.push(gift); pastRuns(S, gift);
  if (two) { extras(S, two, { gift: 1 }); two.cost = 0; S.horses.push(two); }
  // the hub's stud: a mare to cover this spring with a foal at foot, an older mare about to foal, and a yearling
  // (owner, 24 Nov: "a 1* mare in foal to Mehmas? ensure any preset mares follow the rules": the pairings you start with
  // follow the rules: no mare more than a star above the stallion, no stallion more than three above the mare (owner,
  // 24 Nov), no barred pairing, and not the same family)
  const okWith = (m, names) => names.every((n) => { const st = R.sireOf(n); return st && !R.pairProblem(st, m) && R.lotMatch(st, m); });
  const mare = (st, age, names) => { const m = pick(S, R.D.mares.filter((x) => x.stars === st && !S.mares.some((y) => y.n === x.n) && okWith(x, names))); return { id: S.nid++, n: m.n, stars: m.stars, opt: m.opt, peak: m.peak, gr: m.gr, line: m.line, code: m.code, blocked: m.blocked || [], age, cover: null, foals: 1, inFoal: null }; };
  // a mare in foal to a stallion she may go to (a fee she could have been covered at), due this spring
  const inFoal = (m) => { const ok = R.D.stallions.filter((x) => !R.pairProblem(x, m) && R.lotMatch(x, m) && x.fee >= 10000 && x.fee <= 75000 && !YOUNG_SIRES[x.n]); const sr = pick(S, ok.length ? ok : R.D.stallions); m.inFoal = { sire: sr.n, due: 1 }; return m; };
  for (let i = 0; i < K.mares; i++) { const m = mare(3, 7 + i * 3, []); S.mares.push(inFoal(m)); }
  if (K.yearling && S.mares[0]) { const ok = R.D.stallions.filter((x) => !R.pairProblem(x, S.mares[0]) && R.lotMatch(x, S.mares[0]) && x.fee <= 75000 && !YOUNG_SIRES[x.n]); S.young.push(bornTo(S, (pick(S, ok) || R.D.stallions[0]).n, S.mares[0], 1)); }
  S.goals = makeGoals(S);
  startWeek(S, true);
  if (S.sale) freeNames(S, S.sale.lots);
  S.sale = openingSale(S); S.saleSeen = false;
  news(S, "sale", "Welcome to Newmarket", `Your first owner has sent you ${gift.n}, an honest ${gift.age}-year-old rated ${gift.or}. There is ${money(S.cash)} in the bank: ${money(S.cash - S.sale.reserve)} to spend at the Opening Sale at Tattersalls this week, and ${money(S.sale.reserve)} kept back for the keep. ${[two ? `${two.n}, an unraced two-year-old, came with ${gift.sex === "f" ? "her" : "him"}.` : "", S.mares.length ? `At the stud: ${S.mares.map((m) => `${m.n} (${m.stars}★, in foal to ${m.inFoal.sire})`).join(" and ")}${S.young.length ? `, and a yearling by ${S.young[0].sire}` : ""}.` : "No stud yet: the paddocks are empty."].filter(Boolean).join(" ")}`, "tatts");
  return S;
}
function makeGoals(S) {
  const t = tierOf(S);
  return [{ id: "wins", text: `Win ${t + 1} races this season`, need: t + 1 }, { id: "profit", text: "Finish the season with more in the bank than you started", need: 1 },
    t < 5 ? { id: "tier", text: `Become a ${TIERS[t + 1].n}`, need: TIERS[t + 1].rep } : { id: "g1", text: "Win a Group 1", need: 1 }];
}
function goalState(S, g) {
  if (g.id === "wins") return { have: S.year.wins, need: g.need, done: S.year.wins >= g.need };
  if (g.id === "profit") return { have: S.cash - S.year.start, need: 0, done: S.cash > S.year.start, money: true };
  if (g.id === "tier") return { have: S.rep, need: g.need, done: S.rep >= g.need };
  const n = S.trophies.filter((x) => x.s === S.yr && x.type === "Group 1").length; return { have: n, need: 1, done: n >= 1 };
}

// ---------------------------------------------------------------- the going and the sales: set up as a week begins
const GOING_ODDS = { 3: [14, 26, 34, 18, 8], 4: [8, 20, 36, 24, 12], 5: [4, 12, 32, 30, 22], 6: [2, 9, 26, 33, 30], 7: [2, 8, 24, 34, 32], 8: [2, 9, 26, 33, 30],
  9: [5, 13, 32, 30, 20], 10: [10, 20, 34, 24, 12], 11: [18, 28, 32, 16, 6] };
const GOING_FAST = [0, 4, 30, 40, 26], GOING_IRE = (o) => [o[0] + 6, o[1] + 6, o[2], Math.max(0, o[3] - 6), Math.max(0, o[4] - 6)];
function drawGoing(S, m) {
  if (m.aw) return "Standard";
  const reg = D.courses[m.course] && D.courses[m.course].tier === "abroad" ? D.courses[m.course].region : null, mo = GOING_ODDS[+m.date.slice(5, 7)] || GOING_ODDS[4];
  const o = reg === "Ireland" ? GOING_IRE(mo) : reg && reg !== "France" ? GOING_FAST : mo; let u = rnd(S) * 100; const tot = o.reduce((a, b) => a + b, 0); u *= tot / 100;
  for (let i = 0; i < 5; i++) { u -= o[i]; if (u < 0) return GOINGS[i]; } return "Good";
}
// The sales through the year (their usual weeks at Tattersalls), one kind of lot to each (owner, 24 Nov: "keep sales split
// to their types, they are very different"). Each sale has its own standard (owner, 25 Nov: "they're mainly quite poor:
// only one worth me looking at"): q.f weighs the fees of the lots' sires, q.d the dams' stars, so Book 1 is the
// best-bred of the year and Book 3 the bargain basement, whatever the size of your yard. The breeze-ups are forward
// types (q.mat). The horses-in-training sales give a spread of ratings (q.pot: bands of potential, weighted; q.age).
const SALES = {
  4: { name: "The Craven Breeze-Up Sale", lots: [["breeze", 20]], q: { f: { 10000: 15, 30000: 35, 75000: 35, 125000: 13, 200000: 2 }, d: { 2: 30, 3: 40, 4: 25, 5: 5 }, mat: { e: 70, n: 30 } },
    blurb: "The pick of the spring's two-year-olds: forward, ready to run, and each breezed two furlongs against the clock." },
  6: { name: "The Guineas Breeze-Up Sale", lots: [["breeze", 18]], q: { f: { 10000: 40, 30000: 45, 75000: 15 }, d: { 1: 20, 2: 35, 3: 35, 4: 10 }, mat: { e: 50, n: 50 } },
    blurb: "More two-year-olds ready to run, at kinder prices. Each has breezed two furlongs against the clock." },
  16: { name: "The July Sale", lots: [["hit", 22]], q: { pot: [[62, 72, 15], [72, 82, 30], [82, 92, 30], [92, 102, 18], [102, 112, 7]], age: { 2: 20, 3: 45, 4: 35 } },   // (owner, 29 Nov: "all really low rated ... a bit pointless": was 58 to 108, mostly in the 60s)
    blurb: "Horses in training: instant runners with form in the book, from handicappers to a few with black type in them." },
  29: { name: "October Yearling Sale, Book 1", lots: [["yearling", 32, 1]], q: { f: { 75000: 25, 125000: 35, 200000: 40 }, d: { 3: 25, 4: 40, 5: 35 } },
    blurb: "The best-bred yearlings of the year, by the leading sires out of black-type families. They race next season." },
  30: { name: "October Yearling Sale, Book 2", lots: [["yearling", 28, 2]], q: { f: { 30000: 40, 75000: 45, 125000: 15 }, d: { 2: 30, 3: 45, 4: 25 } },
    blurb: "Well-bred yearlings at more reachable prices." },
  31: { name: "October Yearling Sale, Books 3 and 4", lots: [["yearling", 28, 3]], q: { f: { 10000: 60, 30000: 40 }, d: { 1: 40, 2: 40, 3: 20 } },
    blurb: "The bargain books: cheap yearlings, and now and then a good one." },
  32: { name: "The Autumn Horses in Training Sale", lots: [["hit", 26]], q: { pot: [[58, 68, 12], [68, 78, 25], [78, 88, 30], [88, 98, 22], [98, 108, 9], [108, 116, 2]], age: { 2: 30, 3: 35, 4: 25, 5: 10 } },
    blurb: "The big clear-out: horses of every age and rating." },
  34: { name: "The December Foal Sale", lots: [["foal", 22]], q: { f: { 10000: 30, 30000: 35, 75000: 25, 125000: 8, 200000: 2 }, d: { 1: 15, 2: 30, 3: 30, 4: 20, 5: 5 } },
    blurb: "This year's foals: the cheapest way into a well-bred racehorse, two years from the track." },
  35: { name: "The December Mares Sale", lots: [["mare", 22]], q: { st: { 1: 28, 2: 36, 3: 24, 4: 12 }, top: 0.3, fresh: 0.75, inFoal: 0.5 },
    blurb: "Broodmares, many in foal: the stud's shopping week." } };
// the catalogue's order: as at Tattersalls, by the dam's name (a mare by her own)
const damOf = (l) => (l.m ? l.m.n : l.h.dam);
const catOrder = (a, b) => damOf(a).localeCompare(damOf(b)) || lotName(a).localeCompare(lotName(b));
// ---------------------------------------------------------------- the opening sale: the first week's shopping
// Horses in training (ready to run, with a rating and form), in three price bands. In each band one lot is a fair buy (its
// rival buyers are less keen), and one unexposed three-year-old is better than his mark (the trainer's read hints at it).
// Each lot carries a vet's note and the trainer's first read. (25 Nov: 18 lots, rated about 50 to 90, was 12)
function openingSale(S) {
  use(S); const all = [], spare = [];
  const POT = [[55, 66, 4], [66, 76, 6], [76, 86, 5], [86, 96, 3]];
  for (const [lo, hi, n] of POT) for (let i = 0; i < n; i++) { const pot = Math.round(lo + rnd(S) * (hi - lo)), age = 3 + Math.floor(rnd(S) * 3);
    all.push(R.saleHit(pot, age, pot >= 86 ? { 75000: 1, 125000: 1 } : pot >= 72 ? { 30000: 1, 75000: 1 } : { 10000: 1, 30000: 1 }, pot >= 86 ? 5 : 3)); }
  const priced = (l) => { const h = l.h, d = Math.round(R.ability(h, 1) - R.ability(h)); if (d) { h.or -= d; h.peak = h.or; h.perfs = [h.or]; }
    l.guide = R.nice(R.valueOf(h)); l.rmax = l.guide * Math.exp(R.gauss() * 0.2); return l; };
  all.forEach(priced);
  // one unexposed three-year-old is better than his mark: the trainer half sees it
  const un = all.find((l) => l.h.age === 3 && l.guide >= 9000 && l.guide < 30000) || all.find((l) => l.h.age === 3);
  if (un) { const h = un.h; h.runs = 3; h.wins = 0; h.pl = 1; h.form = [5, 3, 4]; h.earn = 1500; h.pot += 7; h.k.pe += 3; un.gem = 1; }
  // in each price band one lot is a fair buy
  for (const [lo, hi] of [[0, 12000], [12000, 30000], [30000, 1e9]]) { const b = all.filter((l) => l.guide >= lo && l.guide < hi && !l.gem); if (b.length) { const f = b[Math.floor(rnd(S) * b.length)]; f.rmax = f.guide * (0.72 + rnd(S) * 0.1); } }
  const lots = all.sort(catOrder);
  lots.forEach((l, i) => { l.kind = "hit"; l.id = i + 1; l.h.colour = coatPick(S); l.vet = vetNote(l.h); l.read = firstRead(l.h, l); l.by = bidderFor(S, l); });
  freeNames(S, spare);
  return { week: S.week, name: "The Opening Sale", blurb: "Horses in training, ready to run, with form and a mark: your first string. Everything known about each lot is in the catalogue. Two-year-olds come at the Craven Breeze-Up in week 4.", lots, opening: 1, reserve: 15000 };
}
const COATS = ["bay", "bay", "bay", "chestnut", "chestnut", "brown", "grey", "black"];
const coatPick = (S) => pick(S, COATS);
// the vet's word on a lot (it tells you its constitution, which is then known)
function vetNote(h) {
  if (h.k) { h.k.con = 2; h.gs.con = h.con; }
  return h.con === "tough" ? "Clean bill of health. Sound as a pound." : h.con === "del" ? "Has had a few niggles. Needs careful handling, and time between races." : "Passed the vet. Nothing to worry about.";
}
// The trainer's first read on a new horse (the build order's step 4): what he thinks of its trip, its potential and
// how it will develop, from what is known so far (a guess is said as a guess)
function firstRead(h, l) {
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", k = h.k, out = [];
  const lo = R.potWord(R.potStar(k.pe + R.SUIT - k.pw)), hi = R.potWord(R.potStar(k.pe + R.SUIT + k.pw));
  out.push(`${k.trip >= 2 ? "A" : "Looks a"} ${R.tripLabel(h.gs.trip)} horse${k.trip >= 2 ? "" : ", I think"}.`);
  if (h.or != null) { const d = R.dayAb(h) - h.or; out.push(l && l.gem ? `I think ${he}'s better than ${his(h)} mark of ${h.or}. Lightly raced, and still learning.` : d >= 4 ? `Could be ahead of ${his(h)} mark.` : d <= -4 ? `${He} has to find a bit to win off ${h.or}.` : `Fairly rated on ${h.or}. ${He} should win a race or two at ${his(h)} level.`); }
  else out.push(lo === hi ? `${lo}, I'd say.` : `Somewhere between ${lo.toLowerCase()} and ${hi.toLowerCase()}.`);
  if (h.age <= 2 && k.mat >= 1) { out.shift(); out.push(twoPlan(h)); }
  else if (h.age === 3 && k.mat >= 1) out.push(h.gs.mat === "e" ? `Maturity: forward, near ${his(h)} best now.` : h.gs.mat === "l" ? `Maturity: backward. A big frame to fill: ${he}'ll be better next year.` : `Maturity: normal. Should keep improving through the season.`);
  return out.join(" ");
}
// A two-year-old's first season, as one plan (owner, 29 Nov: a profile that "makes zero sense": "forward, ready this
// spring" beside "bred for 1m2f-1m4f, start over seven furlongs or a mile"). It is ready when both its body and the
// races allow: its maturity says when it is strong enough (forward April, normal July, backward September), and its trip
// when there are two-year-old races far enough (five furlongs from March, six from May, seven from June, a mile from
// August). The later of the two is when it runs. From the trainer's read of both, never the hidden figures.
const MAT_FROM = { e: [4, "April"], n: [7, "July"], l: [9, "September"] };
const TRIP_FROM = [[3, "March", "five furlongs"], [5, "May", "six furlongs"], [6, "June", "seven furlongs"], [6, "June", "seven furlongs or a mile"]];
// when a horse is at its best, by its maturity, as the rules have it (GAP): every screen says it the same way
const BEST_AT = { e: "four, and close to it at three", n: "four and five", l: "five and six, and still improving at four" };
const CON_SAY = { tough: "over a race in a week, and four or five runs close together before a break", sound: "over a race in a week or two, and three or four runs a fortnight apart before a break", del: "over one race in a week, but two runs close together take a lot out of ~: longer breaks than most" };
function twoPlan(h) {
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), his = h.sex === "f" ? "her" : "his", k = h.k || {}, g = h.gs || {};
  const mat = k.mat ? g.mat : null, trip = g.trip != null ? g.trip : h.trip, guess = k.mat && k.mat < 2 ? " (a first impression)" : "", bred = k.trip >= 2 ? "best over" : "bred for";
  const T = TRIP_FROM[Math.min(3, Math.max(0, trip))], out = [];
  out.push(mat ? `Maturity: ${{ e: "forward", n: "normal", l: "backward" }[mat]}${guess}, so ${he} should be at ${his} best at ${BEST_AT[mat]}.` : `Maturity: not known yet.`);
  out.push(`Trip: ${bred} ${R.tripLabel(trip)}.`);
  if (!mat) { out.push(`${He}'ll start over ${T[2]}${trip >= 3 ? ", the furthest two-year-olds race," : ""} once ${he}'s strong enough.`); return out.join(" "); }
  const M = MAT_FROM[mat], from = M[0] >= T[0] ? M : T, held = T[0] > M[0];
  if (mat === "l") out.push(`${He} needs time to strengthen: a run or two over ${T[2]} in the autumn at most this year.`);
  else if (held) out.push(`${He}'s strong enough early, but two-year-olds don't race that far, so ${his} first run will be over ${T[2]} from about ${T[1]}.`);
  else out.push(`${He}'ll be ready to start over ${T[2]} from about ${from[1]}.`);
  if (trip >= 3) out.push(`${He}'ll step up in trip as ${he} gets older.`);
  return out.join(" ");
}
// the trainer bidding against you for a lot: the bigger the price, the bigger the yard
function bidderFor(S, l) { const T = trainers(S), tier = l.guide >= 60000 ? 1 : l.guide >= 25000 ? 2 : l.guide >= 9000 ? 3 : 4, pool = T.list.filter((t) => Math.abs(t.tier - tier) <= 1);
  return pool[Math.floor(jhash((l.h ? l.h.n : l.m.n) + S.yr, "bid") * pool.length)].n; }
// ---------------------------------------------------------------- the sales (the build order's step 7)
// Owner, 23 Nov: "the option to hire a bloodstock agent (maybe even of different standards) to talk about potential";
// "the sales [should show] the correct information: yearlings more pedigree, breeze-ups the time (versus the others
// breezing) and pedigree, horses in training form and pedigree". Owner, 20 Nov: tags (standard, bloodline quality,
// pedigree, build); rival buyers judge by pedigree and bloodline record; a chance to choose what to sell before each
// sale; reputation lifts yearling prices and stallion bookings.
//
// The rival trainers bid on what they can see: the pedigree and the look of a horse (the guide price is made from those).
// What they can't see is the horse's own talent beyond its pedigree (rules: h.res). Your trainer's whisper guesses at it;
// a bloodstock agent guesses better, the better the agent. That is where a bargain is found.
const AGENTS = [null,
  { n: "Tom Rawle", w: "A young agent: keen, cheap, still learning", fee: 400, com: 0.03, noise: 1.3, learn: 0.1 },
  { n: "Harriet Stanhope", w: "An established agent with a good eye", fee: 1200, com: 0.04, noise: 0.7, learn: 0.18 },
  { n: "Sir Anthony Kerr", w: "One of the best judges in the business", fee: 3000, com: 0.05, noise: 0.3, learn: 0.25, tier: 3 }];
const agentOf = (S) => AGENTS[S.agent || 0];
function hireAgent(S, i) {
  use(S); const a = AGENTS[i]; if (!i) { const was = agentOf(S); S.agent = 0; return was ? null : "No agent to let go"; }
  if (!a) return "No such agent"; if (a.tier && R.tier() < a.tier) return `He only works for ${TIERS[a.tier].n}s and bigger`;
  // (owner, 30 Nov: "paid per sale"): an agent is taken on for one sale, his fee paid up front, and goes when it closes
  if (!S.sale) return "Agents are taken on for a sale, and there's none this week"; if (S.agent === i) return null; if (S.cash < a.fee) return `Not enough money for ${a.n}'s fee`;
  S.agent = i; pay(S, "Sales", `${a.n}'s fee for ${S.sale.name}`, -a.fee); return null;
}
// a horse's breeding, in tags a buyer reads at a glance
function lotTags(l, sale) {
  const h = l.h; if (!h) { const m = l.m; return [["Bloodline", ["", "Modest", "Good", "Strong", "Black type", "Elite"][m.stars]], ["Bred for", R.tripLabel(m.opt)]]; }
  const sum = (h.ss || 1) + (h.ds || 1), sire = R.sireOf(h.sire);
  return [["Standard", l.guide >= 90000 ? "Premier" : l.guide >= 35000 ? "Select" : l.guide >= 12000 ? "Standard" : "Bargain"],
    ["Bloodline", sum >= 8 ? "Elite" : sum >= 6 ? "Strong" : sum >= 4 ? "Good" : "Modest"],
    ["Pedigree", R.tripLabel(h.gs.trip != null ? h.gs.trip : h.trip) + (sire ? (sire.peak === "e" ? ", early" : sire.peak === "l" ? ", late maturing" : "") : "")],
    ["Build", R.LAB.build[h.build]]];
}
// a breeze-up time against the others breezing at the same sale
function breezeRank(S, l) {
  const B = (S.sale ? S.sale.lots : []).filter((x) => x.secs).sort((a, b) => a.secs - b.secs), i = B.indexOf(l);
  return i < 0 ? null : { pos: i + 1, of: B.length, off: Math.round((l.secs - B[0].secs) * 100) / 100 };
}
// the agent's word on a lot: what he thinks it could be rated in time, and whether it's worth the money
function agentRead(S, l) {
  const a = agentOf(S); if (!a || !l.h) return null; const h = l.h;
  const z = h.res / 9.5 + (jhash(h.n, "agent" + S.agent) - 0.5) * 3.4 * a.noise, mean = 47 + 7 * (h.ss || 1) + 6.5 * (h.ds || 1);
  // (owner, 26 Nov: "the bars are often different to the agent figures"): the bar is your trainer's estimate (from the
  // pedigree and the look of a horse, or its form); the agent reads the horse itself, closer the better he is. On a horse
  // in training, whose form already says most of it, he only ever narrows what the trainer sees
  const hit = l.kind === "hit", est = hit ? h.k.pe + (h.pot - h.k.pe) * 0.6 + (jhash(h.n, "agentH" + S.agent) - 0.5) * 6 * a.noise : mean + z * 9.5, w = hit ? Math.max(2, Math.round(Math.min(h.k.pw, 4 * a.noise))) : Math.round(9.5 * a.noise * 1.2);
  const lo = Math.round(est - w + R.SUIT), hi = Math.round(est + w + R.SUIT), He = h.sex === "f" ? "She" : "He";   // (said on the ratings' scale: rules SUIT)
  const worth = R.nice(R.yearlingValue(Object.assign({}, h, { looks: 1 })) * Math.exp((est - mean) / 9)), cheap = worth > l.guide * 1.6, dear = worth < l.guide * 0.6;
  const say = (z > 1.2 ? `${He}'s the real thing.` : z > 0.4 ? `I like ${h.sex === "f" ? "her" : "him"} a lot.` : z > -0.4 ? `Nothing wrong with ${h.sex === "f" ? "her" : "him"}.` : `Not for us.`)
    + ` I'd have ${h.sex === "f" ? "her" : "him"} rated about ${lo}–${hi}${l.kind === "hit" ? " at best" : " when fully grown"}.` + (cheap ? " The others are bidding on the pedigree: there's value here." : dear ? " You're paying for the pedigree, not the horse." : "");
  return { lo, hi, z, cheap, dear, say, who: a.n };
}
// the agent's pick of the sale: the lot he rates most for its price
function agentPick(S) { if (!agentOf(S) || !S.sale) return null; let best = null, bv = -1e9; for (const l of S.sale.lots) { if (!l.h || l.done) continue; const r = agentRead(S, l), v = (r.lo + r.hi) / 2 - Math.log(l.guide) * 6; if (v > bv) { bv = v; best = l; } } return best; }
// ---------------------------------------------------------------- selling at the sales: your own lots
// What each sale takes: horses in training at the horses-in-training sales, yearlings at the October books, mares and
// foals in December. A horse is entered from the Tattersalls screen while the sale is on; it goes into the ring at once.
const SALE_KINDS = (def) => new Set(def.lots.map((x) => x[0]));
function sellable(S) {
  if (!S.sale || S.sale.opening) return []; const k = SALE_KINDS(SALES[S.sale.week] || { lots: [] }), out = [];
  if (k.has("hit")) for (const h of S.horses) out.push({ kind: "h", id: h.id, n: h.n, what: `${h.age}yo ${SEXN[h.sex]} in training${h.or != null ? ", rated " + h.or : ""}` });
  if (k.has("yearling")) for (const y of S.young.filter((x) => x.stage === "yearling")) out.push({ kind: "y", id: y.id, n: y.n, what: `Yearling ${y.sex === "f" ? "filly" : "colt"} by ${y.sire}` });
  if (k.has("mare")) for (const m of S.mares) out.push({ kind: "m", id: m.id, n: m.n, what: `Broodmare, ${m.age}yo${m.inFoal ? `, in foal to ${m.inFoal.sire}` : ""}` });
  if (k.has("breeze") && !k.has("hit")) for (const h of S.horses.filter((x) => x.age === 2 && !x.runs)) out.push({ kind: "h", id: h.id, n: h.n, what: `Unraced two-year-old ${SEXN[h.sex]}` });
  if (k.has("breeze")) for (const y of S.young.filter((x) => x.stage === "ready")) out.push({ kind: "y", id: y.id, n: y.n, what: `Two-year-old ${y.sex === "f" ? "filly" : "colt"} by ${y.sire}` });
  if (k.has("foal")) for (const y of S.young.filter((x) => x.stage === "foal")) out.push({ kind: "f", id: y.id, n: y.n, what: `Foal ${y.sex === "f" ? "filly" : "colt"} by ${y.sire}` });
  return out;
}
// Into the ring: the rival trainers bid on the pedigree, the look of it and its form; a homebred from a yard with a
// name fetches more (reputation lifts yearling prices). Below 70% of its value it's bought back in (a small fee).
// (owner, 29 Nov: "it should be prompted before each sale whether we want to enter our horses, with a rough value"):
// everything of yours that a coming sale takes, with what it should fetch there, and whether it's entered
function saleCandidates(S, w) {
  use(S); const out = [], add = (kind, x, mare, what, est) => { const L = salesFor(S, kind, x.id); if (L.some((l) => l.week === w)) out.push({ kind, id: x.id, mare: !!mare, n: x.n, what, est: R.nice(est), entered: consignedFor(S, kind, x.id) === w }); };
  for (const h of S.horses) add("h", h, false, `${h.age}yo ${SEXN[h.sex]}${h.or != null ? ", rated " + h.or : ", unraced"}`, R.valueOf(h));
  for (const y of S.young) { const k = lotKind(S, y.id); add(k, y, false, `${y.stage === "foal" ? "Foal" : y.stage === "yearling" ? "Yearling" : "Two-year-old"} ${y.sex === "f" ? "filly" : "colt"} by ${y.sire}`, R.yearlingValue(y) * (k === "f" ? 0.6 : 1)); }
  for (const m of S.mares) add("m", m, true, `Broodmare, ${m.age}yo, ${m.stars}★${m.inFoal ? `, in foal to ${m.inFoal.sire}` : ""}`, R.mareValue(m));
  return out;
}
function sellAtSale(S, kind, id) {
  use(S); const t = R.tier(), prem = 1 + 0.07 * (t - 1); let x, base, home = false;
  if (kind === "h") { x = horse(S, id); if (!x) return null; base = R.valueOf(x); }
  else if (kind === "m") { x = S.mares.find((m) => m.id === id); if (!x) return null; base = R.mareValue(x); }
  else { x = S.young.find((y) => y.id === id); if (!x) return null; base = R.yearlingValue(x) * (kind === "f" ? 0.6 : 1); home = !!x.bred; }
  const est = R.nice(base * (home ? prem : 1)), price = R.nice(est * Math.exp(R.gauss() * 0.22)), by = bidderFor(S, { guide: price, h: { n: x.n } });
  if (price < est * 0.7) { pay(S, "Sales", `${x.n} bought back in at ${money(price)} (${S.sale.name})`, -Math.round(est * 0.02)); return { out: "bought in", price, est, x }; }
  noted({ cat: "Horses sold", text: `${x.n} sold at ${S.sale.name} to ${by}`, hid: id }, () => R.cash(price, "sale"));
  if (kind === "h") { for (const w of Object.keys(x.entries || {})) withdraw(S, id, w); S.horses = S.horses.filter((y) => y !== x); }
  else if (kind === "m") S.mares = S.mares.filter((m) => m !== x); else S.young = S.young.filter((y) => y !== x);
  delete S.used[x.n];
  return { out: "sold", price, est, x, by, home };
}
// A MARE SOLD OR GIVEN AWAY TODAY (owner, 29 Nov: "an urgent retiring / quick sell of mares: it's not good to have to
// wait a year to sell them, and they might not even sell"): a bloodstock agent finds a private buyer this week, at about
// 70% of what she'd make in the ring, paid at once; or she goes as a riding mare or a companion, for nothing, and the
// paddock is free today.
const mareQuick = (S, m) => R.nice(R.mareValue(m) * 0.7);
function sellMareNow(S, id) {
  use(S); const m = S.mares.find((x) => x.id === id); if (!m) throw new Error("No such mare"); const v = mareQuick(S, m), by = bidderFor(S, { guide: v, h: { n: m.n } });
  unconsign(S, "m", id); S.mares = S.mares.filter((x) => x !== m);
  noted({ cat: "Horses sold", text: `${m.n} sold privately to ${by}`, hid: 0 }, () => R.cash(v, "sale"));
  news(S, "sale", `${m.n} sold privately`, `A private sale through a bloodstock agent: ${money(v)} from ${by}${m.inFoal ? `, with her foal by ${m.inFoal.sire}` : ""}.`, "tatts");
  return { price: v, by };
}
function giveMare(S, id) {
  use(S); const m = S.mares.find((x) => x.id === id); if (!m) throw new Error("No such mare");
  unconsign(S, "m", id); S.mares = S.mares.filter((x) => x !== m);
  news(S, "stud", `${m.n} leaves the stud`, `She goes to a good home${m.age >= 16 ? " to see out her days in a quiet paddock" : " as a riding mare"}. Her paddock is free.`, "stud");
  return true;
}
// Entering ahead (owner, 24 Nov: "from each horse you should be able to enter them into sales from their horse card"):
// a horse, a youngster or a mare is entered for a coming sale of its kind this season, and goes through the ring when that
// sale opens. The result is in the news. Kinds: h in training, b a homebred two-year-old (breeze-ups), y yearling, f foal, m mare.
const SALE_OF = { h: "hit", b: "breeze", y: "yearling", f: "foal", m: "mare" };
function lotKind(S, id, mare) {
  if (mare) return S.mares.some((m) => m.id === id) ? "m" : null;
  if (horse(S, id)) return "h"; const y = S.young.find((x) => x.id === id); if (!y) return null;
  return y.stage === "foal" ? "f" : y.stage === "yearling" ? "y" : "b";
}
function salesFor(S, kind, id) {
  const want = SALE_OF[kind]; if (!want) return []; const h = kind === "h" && id != null && horse(S, id), early = h && h.age === 2 && !h.runs;
  return Object.keys(SALES).map(Number).filter((w) => w >= S.week && (SALE_KINDS(SALES[w]).has(want) || early && SALE_KINDS(SALES[w]).has("breeze")) && !(w === S.week && S.sale && S.sale.opening)).sort((a, b) => a - b)
    .map((w) => ({ week: w, name: SALES[w].name, on: w === S.week && !!S.sale }));
}
const consignKey = (kind, id) => kind + id;
function consignedFor(S, kind, id) { return S.consign ? S.consign[consignKey(kind, id)] || null : null; }
function consign(S, kind, id, week) {
  use(S); if (!salesFor(S, kind, id).some((x) => x.week === week && !x.on)) throw new Error("That sale doesn't take this horse");
  S.consign = S.consign || {}; S.consign[consignKey(kind, id)] = week;
}
function unconsign(S, kind, id) { if (S.consign) delete S.consign[consignKey(kind, id)]; }
// at the start of a sale week: everything entered goes through the ring
function ringConsigned(S) {
  if (!S.consign || !S.sale) return;
  for (const [k, w] of Object.entries(S.consign)) { if (w > S.week) continue; delete S.consign[k]; if (w < S.week) continue;
    const kind = k[0], id = +k.slice(1), now = lotKind(S, id, kind === "m"); if (now !== kind) continue;
    const r = sellAtSale(S, kind === "b" ? "y" : kind, id); if (!r) continue;
    if (r.out === "sold") news(S, "sale", `${r.x.n} sold for ${money(r.price)}`, `Through the ring at ${S.sale.name}, bought by ${r.by}.${r.home ? " A homebred from a yard with a name fetches more." : ""}`, "tatts");
    else news(S, "sale", `${r.x.n} bought back in`, `At ${S.sale.name} the bidding stopped at ${money(r.price)}, short of the ${money(Math.round(r.est * 0.7))} needed. ${r.x.n} comes home.`, "tatts"); }
}
// names of lots nobody of yours bought go back in the hat
const freeNames = (S, lots) => { for (const l of lots) if (l.done !== "you") { if (l.h) delete S.used[l.h.n]; else if (l.m && l.m.made) delete S.used[l.m.n]; } };
// a sale's catalogue: its lots, of its own kind and standard (SALES above)
function makeSale(S, def) {
  use(S); const lots = [], spare = [], q = def.q || {}, taken = new Set(S.mares.map((m) => m.n)), seen = new Set();
  const wp = (w) => { let t = 0; for (const k in w) t += w[k]; let x = rnd(S) * t; for (const k in w) { x -= w[k]; if (x <= 0) return +k; } return +Object.keys(w)[0]; };
  for (const [kind, n] of def.lots) {
    const got = [];
    for (let k = 0; got.length < n && k < n * 4; k++) {
      let l;
      // (owner, 29 Nov: a top-class mare "would very seldom be available and would cost millions") most mares are new to
      // the book, and a five-star mare is in about one December sale in three, the sale's headline lot
      if (kind === "mare") { const top = got.length === 0 && rnd(S) < (q.top || 0); l = R.saleMare(top ? 5 : Math.min(4, wp(q.st)), rnd(S) < (q.fresh || 0));
        if (taken.has(l.m.n)) { if (l.m.made) delete S.used[l.m.n]; continue; } taken.add(l.m.n);
        const m = l.m, r0 = l.guide / R.mareValue(m); m.inFoal = null; if (top) l.top = 1;
        // a new mare's sire was at stud when she was conceived (a daughter of a young sire is young herself)
        if (m.made) { const sAge = (x) => studAge(S, x, "s"); let sr = R.sireOf(m.by);
          if (sr && sAge(sr) - 4 < m.age) { const alt = R.D.stallions.filter((x) => Math.abs(x.stars - m.stars) <= 1 && sAge(x) - 4 >= m.age);
            if (alt.length) { sr = pick(S, alt); m.by = sr.n; m.line = sr.line || ""; m.code = sr.code || ""; } else m.age = Math.max(4, sAge(sr) - 4); } }
        if (rnd(S) < q.inFoal) { const ok = R.D.stallions.filter((x) => x.n !== m.by && R.lotMatch(x, m) && !R.pairProblem(x, m) && x.fee <= [0, 30000, 75000, 125000, 200000, 200000][m.stars]);
          if (ok.length) { const st = pick(S, ok); m.inFoal = { sire: st.n, due: S.yr + 1 }; l.guide = R.nice(R.mareValue(m) * r0); l.rmax = l.guide * Math.exp(R.gauss() * 0.22); } } }
      else if (kind === "hit") { const band = (() => { let t = 0; for (const x of q.pot) t += x[2]; let u = rnd(S) * t; for (const x of q.pot) { u -= x[2]; if (u <= 0) return x; } return q.pot[0]; })();
        const pot = Math.round(band[0] + rnd(S) * (band[1] - band[0])), age = wp(q.age);
        l = R.saleHit(pot, age, pot >= 88 ? { 75000: 1, 125000: 1 } : pot >= 72 ? { 30000: 1, 75000: 1 } : { 10000: 1, 30000: 1 }, pot >= 88 ? 5 : pot >= 72 ? 4 : 3);
        // the rules rate a sale horse as it will be at the season's end: in a spring or summer sale it is rated as it is today
        const h = l.h, d = Math.round(R.ability(h, 1) - R.ability(h)); if (S.week < 30 && d) { h.or -= d; h.peak = h.or; h.perfs = [h.or]; const g = R.valueOf(h); l.rmax *= g / l.guide; l.guide = g; } }
      else { const o = kind === "breeze" ? { mat: rnd(S) * (q.mat.e + q.mat.n) < q.mat.e ? "e" : "n" } : {};
        l = R.saleYearling(q.f, q.d, o); const h = l.h;
        // (owner, 25 Nov: "some of them are rated 25") a breeze-up two-year-old is a forward type, and its breeze is how
        // fast it is now: about 21 to 23 seconds for the two furlongs, quicker the better it is today, sprinters a touch quicker
        if (kind === "breeze") { h.age = 2; R.evid(h, 0.3); h.gs.mat = R.guess(h, "mat", ["e", "n", "l"]); h.k.mat = 1; l.guide = R.nice(l.guide * 1.2); l.rmax *= 1.2;
          l.secs = Math.round((22.35 - (R.ability(h) - 65) / 30 - (h.trip <= 1 ? 0.12 : 0) + R.gauss() * 0.14) * 100) / 100; }
        else if (kind === "foal") { h.age = 0; l.guide = R.nice(l.guide * 0.6); l.rmax *= 0.6; } }
      // one lot to a dam where it can be (a mare has one foal a year); the name never twice
      if (l.h && (seen.has(l.h.n) || seen.has("d|" + l.h.dam) && k < n * 3)) { spare.push(l); continue; } if (l.h) seen.add(l.h.n), seen.add("d|" + l.h.dam);
      l.kind = kind; got.push(l);
    }
    lots.push(...got);
  }
  // (owner, 30 Nov: "how likely would a horse with that potential be at the breeze-ups?") the best-bred horses mostly
  // sell as yearlings or stay home, so the breeze-ups' pedigrees are a notch lower (SALES above); and the buyers watch
  // the clock: the fastest breezers are bid up (the quickest about twice its pedigree price, the first three half as
  // much again), the slow ones go cheaper. A talented horse that breezed slowly is the bargain; one that breezed fast isn't
  { const B = lots.filter((l) => l.secs).sort((a, b) => a.secs - b.secs), n = B.length;
    B.forEach((l, i) => { const f = i === 0 ? 2.1 : i < 3 ? 1.55 : i < n / 4 ? 1.25 : i >= n * 0.75 ? 0.75 : 1; l.rmax *= f; l.guide = R.nice(l.guide * (1 + (f - 1) * 0.6)); }); }
  lots.sort(catOrder);
  lots.forEach((l, i) => { l.id = i + 1; if (l.h) { l.h.colour = coatPick(S); l.read = firstRead(l.h, l); l.vet = l.kind === "hit" || l.kind === "breeze" ? vetNote(l.h) : scopeNote(S, l.h); } l.by = bidderFor(S, l); });
  freeNames(S, spare);
  return { week: S.week, name: def.name, blurb: def.blurb, lots };
}
// a yearling's or a foal's vet's note: the X-rays and the scope, which tell you little about its constitution (that is learned in training)
function scopeNote(S, h) { const r = jhash(h.n, "scope"); return h.con === "del" && r < 0.5 ? "X-rays show a small chip in a hock. The vet doesn't expect it to matter." : r < 0.12 ? "Scoped: a slightly slack palate, which often tightens up with age." : "Scoped and X-rayed. Clean."; }

// ---------------------------------------------------------------- the sale ring (owner, 25 Nov: "the sales are still a bit non-eventy:
// use the auction-style UI from the short game"). The live auction is drawn by ui.js; these are its rules, shared with the
// robots' careers (ringAuto). Five of the rival trainers sit round the ring for each lot, the yards that buy at its
// price; each will go to his own limit (or sits this one out). The one most keen goes to the lot's market value (l.rmax);
// the others stop short of it. Fixed per lot, so leaving the page and coming back can't change who wants it.
const RING_SEATS = [[27, 23], [73, 23], [9, 47], [91, 51], [23, 87]], RING_ME = [77, 86], RING_C = ["#d9b04f", "#e0603f", "#6fa3c0", "#9b7ccc", "#5fb07f"];
const lotTier = (g) => (g >= 60000 ? 1 : g >= 25000 ? 2 : g >= 9000 ? 3 : 4);
function ringSeats(S, l) {
  const T = trainers(S), tier = lotTier(l.guide), key = lotName(l) + S.yr + "|" + S.week;
  const near = T.list.filter((t) => Math.abs(t.tier - tier) <= 1 && t.n !== l.by).sort((a, b) => jhash(key, a.n) - jhash(key, b.n));
  const lead = T.list.find((t) => t.n === l.by) || near.shift(), list = [lead, ...near.slice(0, 4)];
  for (const t of T.list) { if (list.length >= 5) break; if (!list.includes(t)) list.push(t); }
  return list.map((t, i) => { const keen = i === 0 || jhash(key, t.n + "k") < 0.6;
    return { i, n: t.n, sh: t.n.split(" ").slice(-1)[0], c: RING_C[i], seat: RING_SEATS[i], ceil: !keen ? 0 : i === 0 ? l.rmax : l.rmax * (0.5 + 0.42 * jhash(key, t.n + "c")) }; });
}
// the auctioneer's steps (smaller at a cheap lot, as in the real ring), and where he starts (about half the guide)
const ringInc = (p) => (p < 5000 ? 250 : p < 10000 ? 500 : p < 30000 ? 1000 : p < 60000 ? 2000 : p < 120000 ? 5000 : p < 300000 ? 10000 : p < 1000000 ? 25000 : 50000);
const ringOpen = (l) => Math.max(1000, R.nice(l.guide * 0.5));
const ringNext = (l, price) => (price == null ? ringOpen(l) : price + ringInc(price));
// how far you can go on this lot (money and room), and why not if you can't bid at all
function ringCan(S, l) {
  use(S); const toStud = l.kind === "yearling" || l.kind === "foal";
  const full = l.m ? paddocksFree(S) <= 0 : toStud ? youngRoom(S) <= 0 : boxesFree(S) <= 0;
  return { full, to: Math.max(0, S.cash - (S.sale.reserve || 0)), why: full ? (l.m ? "No paddock free" : toStud ? "No room at the stud" : "No box free in the yard") : "" };
}
// into the ring: the lot is marked (a reload now and it has gone to the rivals: ringLost on the next load)
function ringStart(S, lotId) { const l = lotOf(S, lotId); if (!l || l.done) return null; l.ring = 1; return ringSeats(S, l); }
// the rivals settle it between themselves from where it stands (you walked out, or the page closed)
function ringFinish(S, l, price, lead) {
  const seats = ringSeats(S, l); let k = 0;
  for (;;) { const nx = ringNext(l, price), keen = seats.filter((r) => r.i !== lead && r.ceil >= nx); if (!keen.length || ++k > 400) break;
    lead = keen[Math.floor(jhash(lotName(l), "walk" + k) * keen.length)].i; price = nx; }
  return { lead, price };
}
// the hammer: to you (bought), to a rival seat, or not sold
function ringEnd(S, lotId, who, price) {
  use(S); const l = lotOf(S, lotId); if (!l || l.done) return null; delete l.ring;
  if (who === "me") return takeLot(S, l, price);
  if (who == null) { l.done = "out"; l.price = 0; return "unsold"; }
  const seat = ringSeats(S, l)[who]; l.done = "riv"; l.by = seat.n; l.price = price; return "sold";
}
// lots left marked in the ring by a closed page go to the rivals
function ringLost(S) { if (!S.sale) return; for (const l of S.sale.lots) if (l.ring && !l.done) { const r = ringFinish(S, l, null, null); ringEnd(S, l.id, r.lead, r.price); } }
// bought: paid for, and into the yard, the stud or the paddocks
function takeLot(S, l, p) {
  const c = ringCan(S, l); if (c.full) return "full"; if (p > S.cash) return "cash";
  const toStud = l.kind === "yearling" || l.kind === "foal";
  noted({ cat: "Horses bought", text: `${lotName(l)}${l.m ? ", a broodmare" : l.h.age ? `, ${l.h.age}yo ${SEXN[l.h.sex]} by ${l.h.sire}` : `, a foal by ${l.h.sire}`} (${S.sale.name})`, hid: l.h ? l.h.id : 0 }, () => R.cash(-p, "purchase"));
  l.done = "you"; l.price = p;
  if (l.m) { S.mares.push(l.m); return "won"; }
  // (owner, 29 Nov: "I bought a yearling the agent had at about 90-103, and in my yard the trainer only rates it up to
  // about 80"): the agent's read came with the horse in name only. Now your trainer takes it on: his estimate of what the
  // horse could become moves to the agent's, and is as sure as the agent was, and the horse's page keeps the agent's read
  // until it has run
  const rd = agentRead(S, l), h = l.h; h.cost = p; extras(S, h, { fromSale: l.kind !== "hit" }); pastRuns(S, h);
  if (rd) { const mid = (rd.lo + rd.hi) / 2 - R.SUIT; h.k.pe += (mid - h.k.pe) * 0.85; h.k.pw = Math.max(3, Math.min(h.k.pw, (rd.hi - rd.lo) / 2 + 1)); h.agentRd = { lo: rd.lo, hi: rd.hi, who: rd.who }; }
  if (toStud) { h.stage = l.kind; S.young.push(h); } else S.horses.push(h);
  if (l.read) h.read = l.read;
  const a = agentOf(S); if (a) { if (!rd) R.evid(h, a.learn); pay(S, "Sales", `${a.n}'s commission on ${h.n} (${Math.round(a.com * 100)}%)`, -Math.round(p * a.com)); }
  return "won";
}
// a whole auction at once, for a buyer who bids up to a limit (the robots' careers; the same rules as the live ring)
function ringAuto(S, lotId, lim) {
  use(S); const l = lotOf(S, lotId); if (!l || l.done) return null; const c = ringCan(S, l), seats = ringSeats(S, l), top = Math.min(lim, c.full ? 0 : c.to);
  let price = null, lead = null;
  for (let k = 0; k < 400; k++) { const nx = ringNext(l, price), keen = seats.filter((r) => r.i !== lead && r.ceil >= nx);
    if (lead !== "me" && nx <= top) { price = nx; lead = "me"; continue; }
    if (!keen.length) break; lead = keen[Math.floor(rnd(S) * keen.length)].i; price = nx; }
  return ringEnd(S, l.id, lead, price);
}
function startWeek(S, first) {
  use(S); if (S.sale) { ringLost(S); freeNames(S, S.sale.lots); } S.agent = 0;   // (the agent was for that sale)
  J.startWeek(S, S.week);
  if (S.week >= 36) S.prog = 0;                                  // after 1 January the horses are a year older and at the start of that year's growing
  S.going = {}; for (const m of MEETS_OF[S.week - 1]) S.going[m.i] = drawGoing(S, m);
  S.gallops = 0; for (const h of S.horses) h.galloped = false;
  S.day = weekInfo(S.week).a; S.raced = null; S.wk = { cash0: S.cash, rep0: S.rep, res: [] };
  S.sale = SALES[S.week] ? makeSale(S, SALES[S.week]) : null; S.saleSeen = false;
  // sale notices: only this week's sale and next week's stay in the post; the old ones go once a sale is over (results stay)
  const ads = S.news.filter((n) => n.ad), ad = (title, body) => { const was = ads.find((n) => n.title === title); S.news = S.news.filter((n) => !(n.ad && n.title === title)); news(S, "sale", title, body, "tatts"); S.news[0].ad = 1; if (was) S.news[0].read = was.read; };
  S.news = S.news.filter((n) => !n.ad);
  if (S.sale && !first) ad("On this week: " + S.sale.name, S.sale.blurb + " On at Tattersalls now.");
  ringConsigned(S);
  const nx = SALES[S.week + 1]; if (nx) ad("Next week: " + nx.name, nx.blurb + (SALE_KINDS(nx).has("hit") || SALE_KINDS(nx).has("yearling") || SALE_KINDS(nx).has("mare") ? " You can sell your own there too: look over what you might send." : ""));
  // an entry made weeks ago may no longer be allowed (a win since, a new rating, a birthday)
  for (const h of S.horses) for (const [d, rid] of entriesIn(h, S.week)) { const why = whyNot(S, h, RACES[rid]);
    if (why) { withdraw(S, h.id, d); news(S, "note", `${h.n} is out of the ${RACES[rid].name}`, `${why}. The entry fee is back in the bank.`, "stables", h.id); } }
  if (S.week === 1 && !first) futureTurns(S);   // (a new season: last year's future targets become this year's)
  planGoing(S); for (const h of S.horses) planEntries(S, h, true);
}

// ---------------------------------------------------------------- who can run where, and the trainer's view of it
const ageOk = (h, r) => ({ "2yo": h.age === 2, "3yo": h.age === 3, "2yo+": h.age >= 2, "3yo+": h.age >= 3, "4yo+": h.age >= 4 }[r.ages]);
const sexOk = (h, r) => !r.sex || (r.sex === "F" ? h.sex === "f" : r.sex === "C" ? h.sex !== "f" : h.sex !== "g");
const hcapLike = (r) => r.hcap || r.type === "Classified";
// The calendar's conditions, in words (null: none of them stops the horse). The rules have the last word (whyNot).
// Declarations (owner, 24 Nov: "you shouldn't be able to enter horses on the day ... check proper racing rules"): British
// Flat racing declares its runners at 10am two days before the race (48-hour declarations). From then a horse can't be
// entered, and a declared runner can't be taken out by the player (the trainer still pulls one that's lame or on
// ground it can't handle: a non-runner, as in racing).
const DECL = 2;
const declared = (S, r) => !!S.day && dayNo(r.m.date) - dayNo(S.day) < DECL;
function barred(S, h, r) {
  if (S.day && r.m.week === S.week && (r.m.date < S.day || (r.m.date === S.day && S.raced === S.day))) return "Already run";
  if (declared(S, r) && h.entries[r.m.date] !== r.id && r.m.date >= (S.day || "") && !(h.ranOn && h.ranOn.day === r.m.date && h.ranOn.yr === S.yr)) return "Declarations have closed: runners are declared two days before";
  if (!ageOk(h, r)) return "For " + r.ages.replace("yo", "-year-olds");
  if (!sexOk(h, r)) return r.sex === "F" ? "Fillies only" : r.sex === "C" ? "Colts and geldings only" : "No geldings";
  if (r.type === "Maiden" && h.wins) return "Maidens only: has won";
  if (/unraced/.test(r.note) && r.type === "Maiden" && h.runs) return "Unraced horses only";
  if (r.type === "Maiden" && /^(Restricted|Auction)/.test(r.name) && h.cost > 30000) return "For cheaper buys only";
  if (r.type === "Novice" && h.wins > 2) return "Has won too often for a novice";
  if (hcapLike(r) && h.or == null) return "Needs a rating (two runs or a win)";
  if (hcapLike(r) && h.or > r.top) return `Rated too high (${h.or}) for a ${r.band}`;
  if (r.type === "Sales race" && !h.fromSale) return "Only for horses bought at the sales";
  if (/All-Weather Championships Finals/.test(r.m.name) && h.aw < 3) return "Needs three all-weather runs over the winter";
  return null;   // (no invitations to race abroad: owner, 23 Nov "I wouldn't worry about invitations")
}
const goingOf = (S, r) => (r.m.week === S.week ? S.going[r.m.i] : null);
// The rules' copy of a calendar race, with its field of rivals. It is made the first time anyone looks and kept in the
// save (S.cards), so the racecard a player studies is the race that is run.
// (a card dealt before 30 Nov may carry a rival with one of your horses' names: it is renamed, once)
const raceOf = (S, r) => { use(S); const c = J.raceFor(S, r, r.m.aw ? null : goingOf(S, r));
  if (c && c.field && !c.named) { c.named = 1; for (const x of c.field) if (!x.star && R.nameMine(x.n)) x.n = R.rname({ sex: null, used: { has: (q) => c.field.some((y) => y.n === q) || R.nameMine(q) } }); }
  return c; };
function whyNot(S, h, r) { use(S); if (h.inj > 0) return "On the easy list"; return barred(S, h, r) || (R.eligible(h, raceOf(S, r)) ? null : "Not qualified for this race"); }
// the trainer's view (the rules'), with what the hub adds: the entry fee, the claiming price, the going if it is known
// ---------------------------------------------------------------- WEIGHTS: allowances and penalties
// Owner, 23 Nov: "rules around penalties and allowances: Group 1 winners carrying a penalty in lower rated races
// depending on the conditions of the race; also age and sex allowances". Handicaps already weigh every horse by its
// rating (the rules take its mark off its figure), so these are for the other races, as the BHA does:
//   - weight for age: in a race for more than one age, the younger horses get weight from the older ones, most early
//     in the year and over a trip, shrinking through the season (WFA_T: lb at the start of March and lb lost a month;
//     a two-year-old against older horses gets far more). Group 1s and Classics included.
//   - fillies and mares: 3 lb from colts and geldings in races open to both (2 lb as two-year-olds).
//   - penalties: in Group 2, Group 3, Listed and conditions races, a horse that has won a better race this season or
//     last carries extra (PEN); in a novice race, 7 lb for a win, 14 for two. None in Group 1s or handicaps.
// They count in the races (your horse's pounds, h.jx, and the rivals' stars, who have ages and records) and in the
// trainer's chances, and show on the racecards as the weight each runner carries.
const WFA_T = [[5, 8, 1.4], [6, 9, 0.8], [7, 11, 1.0], [8, 12, 1.25], [10, 14, 1.5], [12, 16, 1.5], [14, 18, 1.5], [16, 20, 1.5]];
const monthOf = (d) => +d.slice(5, 7) + (+d.slice(8, 10) - 1) / 31;
function wfa3(f, d) { let row = WFA_T[0]; for (const t of WFA_T) if (f >= t[0] - 0.5) row = t; const m = monthOf(d); return Math.max(0, Math.round(row[1] - row[2] * (Math.max(3, m < 3 ? 3 : m) - 3))); }
const wfa2 = (f, d) => wfa3(f, d) + Math.max(0, Math.round(30 - 1.5 * (monthOf(d) - 5)));
function ageAllow(age, r) {
  if (r.hcap || !/\+$/.test(r.ages)) return 0; const lo = parseInt(r.ages, 10);
  return age === 2 && lo === 2 ? wfa2(r.f, r.m.date) : age === 3 && lo <= 3 ? wfa3(r.f, r.m.date) : 0;
}
const sexAllow = (sex, r) => (r.hcap || sex !== "f" || r.sex === "F" || r.sex === "C" ? 0 : r.ages === "2yo" ? 2 : 3);
const PEN = { "Group 2": { "Group 1": 5, "Group 2": 3 }, "Group 3": { "Group 1": 7, "Group 2": 5, "Group 3": 3 }, Listed: { "Group 1": 7, "Group 2": 7, "Group 3": 5, Listed: 3 },
  Conditions: { "Group 1": 7, "Group 2": 7, "Group 3": 7, Listed: 5, win: 3 } };
const PEN2 = { "Group 2": { "Group 1": 3, "Group 2": 3 }, "Group 3": { "Group 1": 5, "Group 2": 5, "Group 3": 3 }, Listed: { "Group 1": 5, "Group 2": 5, "Group 3": 3, Listed: 3 }, Conditions: { "Group 1": 5, "Group 2": 5, "Group 3": 5, Listed: 3, win: 3 } };
const winKind = (t) => (/^Group [123]$/.test(t) || t === "Listed" ? t : "win");
function penaltyFor(wins, r, n) {
  if (r.hcap) return 0; if (r.type === "Novice") { n = n != null ? n : wins.length; return n >= 2 ? 14 : n ? 7 : 0; }
  if (!wins.length) return 0;
  const t = (r.ages === "2yo" ? PEN2 : PEN)[r.type]; if (!t) return 0;
  let p = 0; for (const w of wins) p = Math.max(p, t[w] != null ? t[w] : t.win || 0); return p;
}
// Owner, 23 Nov, 18:37: "penalties should be exactly on performance, not ratings". So a penalty only ever comes from a race
// actually won this season or last: your horse's from its record; a star's from its wins (s.w), in your races and in the
// Group races run among the rivals each week's end (rivalsRace). The one-off rivals have no record, so carry none.
const winsOf = (S, h) => (h.rec || []).filter((x) => x.pos === 1 && x.yr >= S.yr - 1 && RACES[x.rid]).map((x) => winKind(RACES[x.rid].type));
const starWins = (S, s) => (s.w || []).filter((x) => x.yr >= S.yr - 1 && RACES[x.rid]).map((x) => winKind(RACES[x.rid].type));
// the star in a race by its name (an old save can have two of one name: the one whose age fits the race)
function starOf(S, n, r) { const a = (S.stars || []).filter((q) => q.n === n); if (a.length < 2) return a[0];
  const lo = parseInt(r.ages, 10) || 2, plus = /\+$/.test(r.ages); return a.find((q) => (plus ? q.ag >= lo : q.ag === lo)) || a[0]; }
function starWon(S, n, r) { const s = starOf(S, n, r); if (!s) return; s.w = (s.w || []).filter((x) => x.yr >= S.yr - 1); s.w.push({ yr: S.yr, rid: r.id }); }
// the week's Group races with no runner of yours, run among the rivals by the rules' own sums (figure, ground, weights and
// the same luck), so the stars win and lose them for real and carry what they've won
function rivalsRace(S) {
  const done = new Set((S.results || []).filter((x) => x.yr === S.yr).map((x) => x.rid));
  for (const r of RACES) {
    if (r.m.week !== S.week || !/^Group [123]$/.test(r.type) || done.has(r.id)) continue;
    const race = weighed(S, r, raceOf(S, r)), g = race.g; if (!race.field.some((x) => x.star)) continue;
    const run = race.field.map((x) => ({ x, p: x.ab + (g == null ? 0 : R.groundMod(x.g, g)) + R.gauss(() => rnd(S)) * 4.5 })).sort((a, b) => b.p - a.p);
    run.forEach((y, i) => { if (!y.x.star) return; const st = starOf(S, y.x.n, r); if (!st) return; (st.fm = st.fm || []).push(i > 8 ? 0 : i + 1); (st.rec = st.rec || []).push({ yr: S.yr, rid: r.id, pos: i + 1, of: run.length }); if (!i) starWon(S, st.n, r); });
  }
}
const PENT = { "Group 1": "Group 1", "Group 2": "Group 2", "Group 3": "Group 3", Listed: "Listed", win: "race" };
// a runner's weight: lb it gets (+) or gives (-), and why. who: your horse, or a field entry (a star has an age, sex and record)
function weightOf(S, r, who, mine) {
  let age, sex, wins;
  let n; if (mine) { age = who.age; sex = who.sex; wins = winsOf(S, who); n = who.wins || 0; }
  else { const s = who.star && starOf(S, who.n, r);
    if (s) { age = s.ag; sex = s.sex; wins = starWins(S, s); }
    else { const u = jhash(who.n, "age"), lo = parseInt(r.ages, 10) || 3; age = /\+$/.test(r.ages) ? (lo === 2 ? (u < 0.15 ? 2 : u < 0.4 ? 3 : 4) : lo === 3 ? (u < 0.3 ? 3 : 4) : lo) : lo;
      sex = r.sex === "F" ? "f" : r.sex === "C" ? "c" : jhash(who.n, "sex") < 0.25 ? "f" : "c"; wins = []; } }
  const a = ageAllow(age, r), x = sexAllow(sex, r), p = penaltyFor(wins, r, n), why = [];
  if (a) why.push(`${a}lb for age`); if (x) why.push(`${x}lb fillies' allowance`); if (p) why.push(`${p}lb penalty${r.type === "Novice" ? "" : `: a ${PENT[wins.reduce((m, w) => ((r.ages === "2yo" ? PEN2 : PEN)[r.type] && ((r.ages === "2yo" ? PEN2 : PEN)[r.type][w] || 0) > ((r.ages === "2yo" ? PEN2 : PEN)[r.type][m] || 0) ? w : m), wins[0])]} winner`}`);
  return { adj: a + x - p, allow: a + x, pen: p, why, age, sex };
}
// the weight carried, in stones and pounds: level weights from the race's base, a handicap from its top weight
const BASE_LB = (r) => (/\+$/.test(r.ages) ? 133 : 128);
const stLb = (lb) => `${Math.floor(lb / 14)}-${lb % 14}`;
function carried(S, r, race, who, mine) {
  if (race.cap != null) { const ors = race.field.map((x) => x.or || 0).concat(mine ? [] : [who.or || 0]), top = Math.max(...ors, mine ? who.or || 0 : 0), or = who.or || 0;
    const lb = Math.max(112, 136 - (top - or)); return { lb, text: stLb(lb), why: or && 136 - (top - or) < 112 ? [`${112 - (136 - (top - or))}lb out of the handicap`] : [] }; }
  const w = weightOf(S, r, who, mine), lb = BASE_LB(r) - w.allow + w.pen; return { lb, text: stLb(lb), why: w.why };
}
// the race with the stars' weights in their figures (the stored card is left as it is)
function weighed(S, r, race) {
  if (race.cap != null || r.hcap) return race;
  return Object.assign({}, race, { field: race.field.map((x) => (x.star ? Object.assign({}, x, { ab: x.ab + weightOf(S, r, x, false).adj }) : x)) });
}
function view(S, h, r) { useLuck(); h.jx = expectedAdj(S, h, r) + (fac(S).hill ? 1 : 0) + weightOf(S, r, h, true).adj; let v; try { v = R.view(h, weighed(S, r, raceOf(S, r))); } finally { delete h.jx; } return Object.assign({}, v, { key: v.lv, chip: v.label, fee: entryFee(r), claim: isClaim(r) ? claimPrice(r) : 0, going: goingOf(S, r) }); }
// Sellers and claimers: every runner is for sale at the race's set price. A horse too good for the race wins it and
// is very likely bought by another stable.
function standard(r) { if (hcapLike(r)) return { hi: r.top }; const m = /(\d+)\D+(\d+)/.exec(r.ratings); if (m) return { hi: +m[2] }; return { hi: ({ 1: 100, 2: 92, 3: 86, 4: 80, 5: 74, 6: 66 }[r.cls] || 74) - (r.ages === "2yo" ? 6 : 0) }; }
const isClaim = (r) => r.type === "Claimer" || r.type === "Seller";
const claimPrice = (r) => Math.round(5000 * Math.exp((standard(r).hi - 4 - 60) / 13) / 500) * 500;
const entryFee = (r) => Math.max(30, Math.round(r.prize * 0.01 / 10) * 10);
const weekRaces = (w) => MEETS_OF[w - 1].flatMap((m) => m.races);
// the races a horse could run in over the coming weeks: soonest first, and in each week the best chance first, with
// sellers and claimers (where the horse can be lost) last
function options(S, h, weeksAhead) {
  use(S); const out = []; if (h.inj > 0) return out;
  for (let k = 0; k <= (weeksAhead || 0); k++) { const w = S.week + k; if (w > NW) break;
    for (const r of weekRaces(w)) if (!barred(S, h, r) && (h.entries[r.m.date] === r.id || !tooClose(S, h, r)) && R.eligible(h, raceOf(S, r))) out.push({ r, v: view(S, h, r) }); }
  const sc = (v) => v.win + v.pl * 0.05;
  return out.sort((a, b) => a.r.m.week - b.r.m.week || (a.v.claim ? 1 : 0) - (b.v.claim ? 1 : 0) || sc(b.v) - sc(a.v) || b.r.prize - a.r.prize);
}
// ---------------------------------------------------------------- THE LEVEL (owner, 30 Nov: "better race planning is
// needed": season targets, a better race finder, and a smarter trainer who pitches each run at the right level)
// A race's par: about what it takes to be placed in it, on the rating scale (two-year-olds' races ten lower)
const PAR = { "Group 1": 116, "Group 1 handicap": 104, "Group 2": 111, "Group 3": 107, Listed: 102 };
function racePar(r) { if (hcapLike(r) || r.type === "Nursery" || r.type === "Heritage handicap") return r.top - 6; const p = PAR[r.type]; if (p) return p - (r.ages === "2yo" ? 10 : 0); return standard(r).hi - 8; }
// what a horse can run to as the trainer sees it: his estimate, or his last run's figure (less 2 lb), the better
function levelRating(S, h) { use(S); const last = (h.perfs || []).length && h.runs ? h.perfs[h.perfs.length - 1] - 2 : -Infinity; return Math.round(Math.max(R.dayAb(h), last)); }
const LEVELS = [[116, "Group 1 races"], [110, "Group 2 and Group 3 races"], [105, "Group 3 and Listed races"], [99, "Listed races and the top handicaps (0-105)"],
  [88, "the better handicaps (0-95 to 0-105)"], [76, "mid-grade handicaps (0-80 to 0-90)"], [0, "the lower handicaps (0-75 and below)"]];
// the trainer's word on where the horse should run next, and why, from his rating and how his last run went
function levelOf(S, h) {
  use(S); const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", his = h.sex === "f" ? "her" : "his";
  const P = levelRating(S, h), Q = P + (h.age === 2 ? 10 : 0), lab = LEVELS.find(([v]) => Q >= v)[1];
  if (!h.runs) return { P, Q, text: `${He} hasn't run yet: a maiden or a novice first${h.age === 2 ? ", to learn" : ""}. ${h.k.pw <= 8 ? `At home ${he}'s working like a horse rated about ${P}.` : ""}`.trim(), step: 0 };
  const rec = (h.rec || []).filter((x) => RACES[x.rid]); const lr = rec.length ? rec[rec.length - 1] : null, lrace = lr && RACES[lr.rid], lpar = lrace ? racePar(lrace) + (lrace.ages === "2yo" ? 10 : 0) : null;
  let step = 0, why = "";
  if (lr && lpar != null) {
    if (lr.pos === 1 && lpar <= Q - 3) { step = 1; why = `${He} won ${theRace(lrace)} with something to spare, and ${he}'s better than that grade.`; }
    else if (lr.pos === 1) { why = `${He} won at ${his} level last time.`; }
    else if (lr.pos > 3 && lr.btn >= 4 && lpar >= Q + 3) { step = -1; why = `${theRace(lrace).replace(/^t/, "T")} was too hot: beaten ${Math.round(lr.btn)} lengths.`; }
    else if (lr.pos <= 3) why = `${He} ran well in ${theRace(lrace)}.`;
  }
  const nov = h.wins <= 2 && Q >= 95 ? ` ${He}'s too good for novice races now: they'd be easy, but they won't help ${his} rating or ${his} value.` : "";
  const word = step > 0 ? `Step ${him} up: ${lab}.` : step < 0 ? `Drop ${him} back to ${lab}.` : `Keep ${him} to ${lab}.`;
  return { P, Q, step, text: `${why ? why + " " : ""}${h.or != null ? `Rated ${h.or}` : `Running to about ${P}`}: ${word[0].toLowerCase() + word.slice(1)}${nov}`, lab };
}
// is a race at the horse's level? (from 12 lb below to 4 above what he can run to)
const atLevel = (S, h, r, lv) => { const L = lv || levelOf(S, h), p = racePar(r) + (r.ages === "2yo" ? 10 : 0); return p >= L.Q - 12 && p <= L.Q + 4; };
// THE RACE FINDER: every race open to the horse from now to 'weeks' ahead (eligible as things stand), soonest first
function finderList(S, h, weeks) { use(S); const out = []; if (h.inj > 0) return out;
  for (let w = S.week; w <= Math.min(NW, S.week + weeks); w++) for (const r of weekRaces(w)) if (!barred(S, h, r) && (h.entries[r.m.date] === r.id || !tooClose(S, h, r)) && R.eligible(h, raceOf(S, r))) out.push({ r, v: view(S, h, r) });
  return out.sort((a, b) => a.r.m.date.localeCompare(b.r.m.date) || b.r.prize - a.r.prize); }
// a horse's entries: [date, race id], soonest first (all of them, or those in one week)
const entryList = (h) => Object.entries(h.entries || {}).sort((a, b) => a[0].localeCompare(b[0])).map(([d, rid]) => [d, +rid]);
const entriesIn = (h, w) => entryList(h).filter(([d, rid]) => RACES[rid] && RACES[rid].m.week === w);
// its next race from today on (this week's first, else the soonest later one), or null
const nextEntry = (S, h) => { const e = entryList(h).find(([d, rid]) => RACES[rid].m.week > S.week || (RACES[rid].m.week === S.week && d >= S.day)); return e ? RACES[e[1]] : null; };
const dayGap = (a, b) => Math.round(Math.abs(new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 864e5);
// a run within two days of another (entered or just run) is too soon
function tooClose(S, h, r) {
  for (const [d, rid] of entryList(h)) if (d !== r.m.date && RACES[rid].m.week >= r.m.week - 1 && RACES[rid].m.week <= r.m.week + 1 && dayGap(d, r.m.date) <= 2) return `Too soon after ${his(h)} run on ${fmtDay(d, S.yr)}`;
  if (h.ranOn && h.ranOn.yr === S.yr && dayGap(h.ranOn.day, r.m.date) <= 2 && h.ranOn.day < r.m.date) return `Too soon after ${his(h)} run on ${fmtDay(h.ranOn.day, S.yr)}`;
  return null;
}
const his = (h) => (h.sex === "f" ? "her" : "his");
function enter(S, hid, rid) {
  const h = horse(S, hid), r = RACES[rid]; if (!h || !r) return "No such race";
  if (r.m.week < S.week) return "That race has been run";
  const why = whyNot(S, h, r); if (why) return why;
  const other = S.horses.find((x) => x !== h && x.entries[r.m.date] === rid); if (other) return `${other.n} already runs for you in this race`;   // (one runner a race, for now)
  const close = tooClose(S, h, r); if (close) return close;
  if (h.entries[r.m.date] != null && declared(S, RACES[h.entries[r.m.date]])) return `${h.n} is declared for ${RACES[h.entries[r.m.date]].name} that day`;
  if (h.entries[r.m.date] != null) withdraw(S, hid, r.m.date);
  h.entries[r.m.date] = rid; pay(S, "Entry fees", `${h.n}: ${r.name}, ${r.m.course}`, -entryFee(r), h.id); if (travelOf(r)) pay(S, "Travel", `${h.n} to ${abroadOf(r).n}: ${r.name}`, -travelOf(r), h.id); autoBook(S, h, r); return null;
}
function withdraw(S, hid, day) {
  const h = horse(S, hid), rid = h && h.entries[day]; if (rid == null) return;
  delete h.entries[day]; if (h.book) delete h.book[day]; pay(S, "Entry fees", `${h.n} withdrawn: ${RACES[rid].name} (fee back)`, entryFee(RACES[rid]), h.id);
  if (travelOf(RACES[rid])) pay(S, "Travel", `${h.n} stays at home: ${RACES[rid].name} (travel back)`, travelOf(RACES[rid]), h.id);
}
// ---------------------------------------------------------------- SEASON PLANS
// Owner, 23 Nov: "associate horses to annual paths, maybe with trainer recommendation, based on development, ground etc.
// ie a soft ground horse more in the autumn; also based on a horse's resilience how much racing they might need".
// The trainer lays out the rest of the year's races for a horse from what he knows of it (its guessed trip, ground,
// maturity, constitution and build, and what he thinks it can run to as it develops), not from the hidden truth:
//   - how many runs and how far apart: from its constitution (tough 8 a season, three weeks or so; delicate 4, a month+)
//   - when: a forward two-year-old starts in May, a backward one in August; a soft-ground horse is kept for the spring
//     and the autumn (the going odds by month), a fast-ground horse for the summer
//   - where: races at the level he expects it to be at by then, the main target first; an unrated horse has two
//     non-handicap runs to earn a mark before handicaps
// Three ways: the trainer's plan (recommended), Aim high (fewer runs, bigger races), Keep busy (more runs, races to win).
// Following one, the yard enters each race as its entries open (three weeks ahead); if one can't be made (a win since,
// a new mark, a knock) the trainer re-plans the rest. Entries already made are kept in the plan.
const PLANS = [["plan", "The trainer's plan"], ["high", "Aim high"], ["busy", "Keep busy"]];
// the least time between runs in a plan (the load of racing does the rest: a few runs close together, then a break)
const CON_GAP = { tough: 9, sound: 13, del: 20 }, CON_RUNS = { tough: 8, sound: 6, del: 4 };
const MONTHN = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const progOfWeek = (w) => Math.max(0, Math.min(1, (w - 1) / 32));
const dayNo = (d) => Math.round(new Date(d + "T12:00:00Z") / 864e5);
function raceBand(r) { const m = /(\d+)\D+(\d+)/.exec(r.ratings || ""); if (m) return [+m[1], +m[2]]; const hi = standard(r).hi; return [hi - 18, hi]; }
// the trainer's guess at its ground (k.gh: a range of going) against the usual going in a month: lb on average
// (against its own average over the turf season, so a soft-ground horse's autumn stands out even though most days are good)
function groundRaw(gh, month) { const o = GOING_ODDS[month] || GOING_ODDS[4]; let x = 0; for (let i = 0; i < 5; i++) x += (o[i] / 100) * R.groundMod(gh, i); return x; }
function groundSuit(h, month) { const gh = (h.k && h.k.gh) || [1, 3]; let avg = 0; for (let m = 4; m <= 10; m++) avg += groundRaw(gh, m) / 7; return groundRaw(gh, month) - avg; }
const groundWant = (h) => { const gh = (h.k && h.k.gh) || [1, 3], mid = (gh[0] + gh[1]) / 2; return gh[1] - gh[0] >= 3 ? "any" : mid <= 1.5 ? "soft" : mid >= 2.8 ? "fast" : "good"; };
// what the trainer thinks it can run to in week w (its mark and his view of it today, plus the growing still to come)
function planRating(S, h, w) {
  const g = (h.gs && h.gs.mat) || "n", hh = Object.assign({}, h, { mat: g }), est = R.dayAb(h), base = h.or != null ? (h.or + est) / 2 : est;
  return base + Math.max(0, R.ability(hh, progOfWeek(w)) - R.ability(hh, progOfWeek(S.week)));
}
function planStart(S, h) {
  let d = dayNo(S.day) + (S.raced === S.day ? 1 : 0) + Math.ceil(h.inj || 0) * 7 + (h.fresh < 80 ? Math.ceil((80 - h.fresh) / 15 * 7) : 0);
  if (h.ranOn && h.ranOn.yr === S.yr) d = Math.max(d, dayNo(h.ranOn.day) + 12);
  if (h.age === 2) { const g = (h.gs && h.gs.mat) || "n", y = S.day.slice(0, 4); d = Math.max(d, dayNo(`${y}-${{ e: "05-01", n: "06-20", l: "08-08" }[g]}`)); }
  return d;
}
const PLAN_MEMO = new Map();
function planFor(S, h, kind) {
  use(S); kind = kind || "plan";
  const tgts = routeRaces(S, h, S.yr), tset = new Set(tgts.map((r) => r.id)), tgt = mainOf(tgts), fut = mainOf(routeRaces(S, h, S.yr + 1)), from0 = routeStart(S, h);
  const key = [h.id, kind, JSON.stringify(h.route || ""), S.yr, S.day, S.raced, h.runs, h.wins, h.or, h.inj, Math.round(h.fresh / 10), h.k.trip, (h.k.gh || []).join(","), JSON.stringify(h.entries), S.horses.map((x) => (x.plan ? x.plan.rids.join(".") : "")).join("|")].join("/");
  if (PLAN_MEMO.has(key)) return PLAN_MEMO.get(key); if (PLAN_MEMO.size > 300) PLAN_MEMO.clear();
  const con = (h.gs && h.gs.con) || "sound", gap = Math.round(CON_GAP[con] * (kind === "high" ? 1.25 : kind === "busy" ? 0.8 : 1));
  const start = Math.max(planStart(S, h), from0), endW = kind === "busy" ? NW : Math.max(33, ...tgts.map((r) => r.m.week)), /* (the turf season; keeping busy goes on through the winter's all-weather) */ weeksLeft = Math.max(0, (dayNo(weekInfo(endW).b || weekInfo(endW).a) - start) / 7);
  let K = Math.round(CON_RUNS[con] * Math.min(1, weeksLeft / 30) * (kind === "high" ? 0.75 : kind === "busy" ? 1.35 : 1)); if (fut && kind !== "busy") K = Math.round(K * 0.8); K = Math.max(weeksLeft > 2 ? 1 : 0, Math.min(K, 12));
  const trip = h.gs ? h.gs.trip : h.trip, tripSure = h.k.trip >= 2, build = h.k.build >= 1 && h.gs ? h.gs.build : null, rated = h.or != null;
  const taken = new Set(); for (const x of S.horses) if (x !== h) { for (const rid of Object.values(x.entries || {})) taken.add(+rid); if (x.plan && x.plan.yr === S.yr) for (const rid of x.plan.rids) taken.add(rid); }
  const mine = new Set(Object.entries(h.entries || {}).filter(([d]) => d >= S.day).map(([, rid]) => +rid));
  const cands = [], pw = kind === "high" ? 0.9 : kind === "busy" ? 0.42 : 0.62;
  for (let w = S.week; w <= endW && K; w++) for (const r of weekRaces(w)) {
    const isT = tset.has(r.id), fixed = mine.has(r.id) || isT; if (!fixed && (taken.has(r.id) || dayNo(r.m.date) < start)) continue;
    if (!fixed && (barredPlan(S, h, r) || isClaim(r))) continue;
    // (owner, 30 Nov: "better race planning") at his level: no novice or maiden for a horse of 95 or more, and a race
    // far below him (14 lb or more) only counts for half: an easy win that does nothing for his rating or his value
    const lp = racePar(r) + (r.ages === "2yo" ? 10 : 0), LQ = levelRating(S, h) + (h.age === 2 ? 10 : 0);
    if (!fixed && h.runs && LQ >= 95 && /^(Novice|Maiden)/.test(r.type)) continue;
    const tf = R.tripOff(R.tripAt(trip, h.age, J.progOf(r.m.week)), r.f); if (!fixed && tf > (tripSure ? 0.55 : 1.05)) continue;
    const P = planRating(S, h, w), [lo, hi] = raceBand(r), hc = hcapLike(r), mo = +r.m.date.slice(5, 7);
    if (!fixed && hc && Math.round(P) > r.top + 2) continue;
    // a handicap: an improver has the edge on its mark; below the band it is out of the handicap, carrying lb it can't
    // get. A level-weights race: what it can run to against the band's better horses.
    let edge = hc ? Math.min(4, 0.5 * Math.max(0, P - (rated ? h.or : P))) + 1 - 1.2 * Math.max(0, lo - P) : P - (lo + 0.6 * (hi - lo));
    const gs = r.m.aw ? ((h.aw || 0) >= 2 || kind === "busy" ? 0 : -1.5) : groundSuit(h, mo), tk = build ? R.trackMod(build, R.ctype(r.m.course), (h.prof || {})[R.ctype(r.m.course)] || 0) : 0;
    edge += gs * 1.4 - tf * 6 + tk;   // (the track counts in full: owner, 1 Dec, #11)
    const ch = 1 / (1 + Math.exp(-edge / 4.5)); if (!fixed && ch < (kind === "high" ? 0.06 : kind === "busy" ? 0.2 : 0.11)) continue;
    const sc = Math.pow(ch, kind === "busy" ? 2.5 : kind === "high" ? 1 : 1.6) * Math.pow(r.prize, pw) * (r.m.aw && kind !== "busy" ? 0.8 : 1) * (fut && !hcapLike(fut) && hc && kind !== "busy" ? 0.6 : 1) * (travelOf(r) ? r.prize / (r.prize + travelOf(r) * 3) : 1) * (abroadOf(r) && abroadOf(r).long && kind !== "high" ? 0.85 : 1);
    cands.push({ r, d: dayNo(r.m.date), hc, sc: (fixed ? sc + 1e7 : sc) * (!fixed && h.runs && lp < LQ - 14 ? 0.5 : 1), fixed, tgt: isT, ch, gs, P, edge });
  }
  cands.sort((a, b) => a.d - b.d || b.sc - a.sc);
  // the best set of up to K races, each at least `gap` days after the one before (a classic chain by day)
  // (weeks standing idle cost a little: a trainer keeps a horse busy unless the ground or the level says wait)
  const scs = cands.filter((c) => !c.fixed).map((c) => c.sc).sort((a, b) => a - b), med = scs.length ? scs[scs.length >> 1] : 1, idle = med * (kind === "high" ? 0.05 : 0.11), NEG = -Infinity;
  const n = cands.length, dp = Array.from({ length: n }, () => new Float64Array(K + 1).fill(NEG)), from = Array.from({ length: n }, () => new Int32Array(K + 1).fill(-1));
  // (a target with time for a run before it gets one: no going there cold)
  const tc = cands.find((c) => c.tgt), prepOk = tc && !(h.ranOn && h.ranOn.yr === S.yr && tc.d - dayNo(h.ranOn.day) <= 56) && cands.some((c) => !c.tgt && c.d <= tc.d - Math.round(gap * 1.3));
  for (let i = 0; i < n; i++) { const c = cands[i];
    if (rated || !c.hc || c.fixed) dp[i][1] = c.sc - idle * Math.max(0, (c.d - start - 10) / 7) - (c.tgt && prepOk ? 5e6 : 0);
    // (into the big target: a longer break than usual, so it goes there fresh)
    for (let j = 0; j < i; j++) { const q = cands[j], need = c.tgt || q.tgt ? Math.round(gap * 1.3) : c.fixed || q.fixed ? 3 : gap; /* (and a break after it) */ if (c.d - q.d < need) continue; const pen = idle * Math.max(0, (c.d - q.d - 1.8 * gap) / 7) + (c.tgt ? Math.max(med * 0.5, idle) * 3 * Math.max(0, (c.d - q.d - 1.3 * gap - 7) / 7) : 0);   // (the last run before a target: three or four weeks out)
      for (let k = 2; k <= K; k++) { if (dp[j][k - 1] === NEG) continue; if (!rated && !c.fixed && c.hc && k <= 2) continue; const v = dp[j][k - 1] + c.sc - pen; if (v > dp[i][k]) { dp[i][k] = v; from[i][k] = j; } } } }
  let bi = -1, bk = 0, bv = NEG; for (let i = 0; i < n; i++) for (let k = 1; k <= K; k++) if (dp[i][k] > bv) { bv = dp[i][k]; bi = i; bk = k; }
  const chain = []; for (let i = bi, k = bk; i >= 0 && k >= 1; i = from[i][k], k--) chain.unshift(cands[i]);
  const out = { kind, tgts, tgt: tgt ? { r: tgt, c: chain.find((c) => c.r === tgt) || cands.find((c) => c.r === tgt) || null } : null, name: PLANS.find((x) => x[0] === kind)[1], list: chain.map((c, i) => ({ r: c.r, fixed: c.fixed && !c.tgt, tgt: c.tgt, why: planWhy(S, h, c, i, chain) })), gap, runs: chain.length };
  out.fut = fut; out.say = planSay(S, h, out, con); PLAN_MEMO.set(key, out); return out;
}
// the hub's barred() for a race weeks ahead: the rating rules are left to the plan (a mark may come by then)
function barredPlan(S, h, r) {
  if (!ageOk(h, r) || !sexOk(h, r)) return true;
  if (r.type === "Maiden" && h.wins) return true; if (/unraced/.test(r.note) && r.type === "Maiden" && h.runs) return true;
  if (r.type === "Maiden" && /^(Restricted|Auction)/.test(r.name) && h.cost > 30000) return true;
  if (r.type === "Novice" && h.wins > 2) return true; if (r.type === "Sales race" && !h.fromSale) return true;
  if (/All-Weather Championships Finals/.test(r.m.name)) return true;
  if (S.day && r.m.week === S.week && (r.m.date < S.day || (r.m.date === S.day && S.raced === S.day))) return true;
  return false;
}
function planWhy(S, h, c, i, chain) {
  const r = c.r, mo = +r.m.date.slice(5, 7), out = [], prev = chain[i - 1], hasT = chain.some((x) => x.tgt), big = chain.reduce((a, x) => (x.r.prize > a.r.prize ? x : a), chain[0]), nx = chain[i + 1];
  if (c.tgt) out.push(c.r.id === (mainOf(chain.filter((x) => x.tgt).map((x) => x.r)) || {}).id ? "The big target" : "On the route");
  else if (c.fixed) out.push("Already entered");
  if (!hasT && c === big && chain.length > 1 && r.prize >= 20000) out.push("The main target");
  if (nx && nx.tgt && !c.tgt) out.push(`The last run before ${theRace(nx.r)}`);
  if (!h.runs && i === 0) out.push(r.type === "Maiden" || r.type === "Novice" ? "A first run, to learn" : "A first run");
  else if (r.type === "Maiden" && !h.wins) out.push("A maiden to win");
  if (/^(Group|Listed)/.test(r.type) && (!prev || !/^(Group|Listed)/.test(prev.r.type) || (prev.r.cls || 9) > (r.cls || 9))) out.push(`A step up to ${r.type === "Listed" ? "Listed class" : r.type}`);
  if (!r.m.aw && c.gs >= 0.8 && (groundWant(h) === "soft" || groundWant(h) === "fast")) out.push(groundWant(h) === "soft" ? `${MONTHN[mo]}: softer ground likely` : `${MONTHN[mo]}: fast ground likely`);
  if (r.m.aw && groundWant(h) !== "any" && groundWant(h) !== "good") out.push("All-weather: the ground can't go wrong");
  if (prev) { const wk = Math.round((c.d - dayNo(prev.r.m.date)) / 7); if (wk >= 6) out.push(`${wk} weeks off before it`); }
  return out.slice(0, 2).join(" · ");
}
function planSay(S, h, p, con) {
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", out = [];
  if (p.fut) out.push(`Next season ${theRace(p.fut)} is the aim, so we won't over-race ${him} this year${!hcapLike(p.fut) && h.or == null ? "" : !hcapLike(p.fut) ? ", and we'll keep to the better races" : ""}.`);
  if (p.tgt) { const t = p.tgt.r, e = stageEdge(S, h, t, S.yr), d = fmtDay(t.m.date, S.yr);
    out.push(`It all builds to ${theRace(t)} at ${t.m.course} on ${d}: ${e >= 2 ? `${he} should be right in the mix` : e >= -3 ? `${he}'ll need to find a few pounds, but ${he} could be` : e >= -10 ? `a big ask, ${he}'d need about ${Math.round(-e)} lb more` : `a dream for now, with about ${Math.round(-e)} lb to find, but young horses improve`}.`); }
  if (!p.runs) return h.age === 2 ? `${He} isn't ready: ${he} needs time to grow${h.gs && h.gs.trip >= 4 ? " and wants a trip" : ""}. Give ${him} this year and start next season.` : h.inj > 0 ? `${He} needs to get over the knock first. Nothing suits after that this year.` : `Nothing suits ${him} for the rest of the year. Give ${him} the winter.`;
  out.push(con === "tough" ? `${He}'s tough and thrives on racing: ${he} can run every week or two for a spell, then a short break.` : con === "del" ? `${He}'s delicate: two quick runs at most, then a long break, so only the races that matter.` : `${He} can back up two weeks apart three or four times, then wants three or four weeks off.`);
  if (!h.k.con) out.push(`(I'm still learning how much racing ${he} can take.)`);
  const gw = groundWant(h);
  if (gw === "soft") out.push(`${He} wants it soft, so the plan leans on the spring and the autumn, with a break in high summer.`);
  else if (gw === "fast") out.push(`${He} wants fast ground: the summer is ${h.sex === "f" ? "her" : "his"} time.`);
  else if (gw === "any") out.push(`Not fussy about the ground.`);
  else out.push(`Happiest on good ground: no need to dodge much.`);
  const mat = h.gs && h.gs.mat;
  if (h.age === 2) out.push(mat === "e" ? "Forward: we can start early." : mat === "l" ? `A big frame to fill: we start late and let ${him} grow.` : `We'll start in the summer.`);
  else if (h.age === 3 && mat === "l") out.push(`Still improving: ${he} should be at ${h.sex === "f" ? "her" : "his"} best in the autumn.`);
  if (h.or == null) out.push("Two runs first to earn a rating, then handicaps if that's the level.");
  if (h.k.trip < 2) out.push(`We don't know the trip for sure, so the first runs will tell us.`);
  return out.join(" ");
}
// ROUTES (owner, 23 Nov: "a season big target and a future big target"; then: "not super specific ... more a mood
// board of big targets and then a mapped out route", e.g. a late-developing Derby horse: a maiden late as a 2yo or early
// as a 3yo, a Derby trial, the Derby; a more forward one: Camelot's debut, a 2yo Group 1, the Guineas, the Derby).
// The assistant trainer suggests routes from the real pattern of races, matched to what he knows of the horse (its age,
// sex, guessed trip and maturity, and the level he expects); you follow one and edit it: swap a race for one of its
// alternatives, drop it, or add any big race this season or next. A route is h.route = { id, n, stages }, each stage
// { yr, rid, alts } (a race) or { yr, step: "debut", from, to, txt }. This season's races are the season plan's targets;
// next season's go easier on this year; when the new season starts its races become the plan's targets.
const RT = (id, n, who, st, say) => ({ id, n, who, st, say });
const D1 = (from, to, txt) => ({ y: 0, step: "debut", from, to, txt });
const ROUTES = [
  // two-year-olds: this season and next
  RT("camelot", "The Camelot route", { age: 2, sex: "c", trip: [2, 5], mat: "en" }, [D1("07-01", "08-31", "A debut in the summer"), { y: 0, pick: ["Futurity Trophy", "Royal Lodge Stakes", "Breeders' Cup Juvenile Turf", "Autumn Stakes", "Zetland Stakes"] }, { y: 1, pick: ["2000 Guineas Stakes", "Craven Stakes"] }, { y: 1, pick: ["The Derby"] }],
    "Forward enough for a Group 1 as a two-year-old, with the stamina for Epsom: Camelot's route. A debut, the Futurity, the Guineas, then the Derby."),
  RT("guineas", "The Guineas route", { age: 2, sex: "c", trip: [1, 3], mat: "en" }, [D1("06-01", "07-31", "A debut in early summer"), { y: 0, pick: ["Champagne Stakes", "Solario Stakes", "Vintage Stakes", "Superlative Stakes", "Acomb Stakes"] }, { y: 0, pick: ["Dewhurst Stakes", "National Stakes", "Prix Jean-Luc Lagardère", "Futurity Trophy", "Royal Lodge Stakes"] }, { y: 1, pick: ["Craven Stakes", "Greenham Stakes"] }, { y: 1, pick: ["2000 Guineas Stakes"] }, { y: 1, pick: ["St James's Palace Stakes", "Jersey Stakes"] }],
    "A miler with speed: a summer debut, a Group race, the Dewhurst, a spring trial and the Guineas."),
  RT("lateDerby", "The late Derby route", { age: 2, sex: "c", trip: [3, 6], mat: "nl" }, [D1("09-15", "10-31", "A maiden late in the year, or wait till spring"), { y: 1, pick: ["Dante Stakes", "Chester Vase", "Derby Trial Stakes", "Classic Trial", "Dee Stakes", "Newmarket Stakes"] }, { y: 1, pick: ["The Derby"] }, { y: 1, pick: ["Irish Derby", "King George VI and Queen Elizabeth Stakes", "Eclipse Stakes", "Great Voltigeur Stakes"] }, { y: 1, pick: ["Prix de l'Arc de Triomphe", "Irish Champion Stakes", "Champion Stakes"] }],
    "A big, backward type who wants a trip: give him time. A maiden late on, a Derby trial in the spring, then Epsom."),
  RT("leger", "The St Leger route", { age: 2, sex: null, trip: [5, 7], mat: "nl" }, [D1("09-15", "10-31", "A run or two in the autumn to learn"), { y: 1, pick: ["Queen's Vase", "King Edward VII Stakes", "Bahrain Trophy", "Chester Vase"] }, { y: 1, pick: ["Great Voltigeur Stakes", "Gordon Stakes"] }, { y: 1, pick: ["St Leger Stakes", "Irish St Leger"] }],
    "A real stayer in the making: patience this year, then Royal Ascot, York and the Leger."),
  RT("sprint2", "The juvenile sprint route", { age: 2, sex: "c", trip: [0, 1], mat: "e" }, [D1("05-01", "06-05", "An early debut"), { y: 0, pick: ["Coventry Stakes", "Norfolk Stakes", "Windsor Castle Stakes"] }, { y: 0, pick: ["Gimcrack Stakes", "Phoenix Stakes", "Prix Morny", "July Stakes", "Richmond Stakes", "Mill Reef Stakes"] }, { y: 0, pick: ["Middle Park Stakes"] }, { y: 1, pick: ["Commonwealth Cup", "Sandy Lane Stakes"] }],
    "Quick and forward: out early, Royal Ascot, York, the Middle Park, and the Commonwealth Cup next year."),
  RT("sprint2f", "The juvenile sprint route", { age: 2, sex: "f", trip: [0, 1], mat: "e" }, [D1("05-01", "06-05", "An early debut"), { y: 0, pick: ["Queen Mary Stakes", "Albany Stakes", "Windsor Castle Stakes"] }, { y: 0, pick: ["Lowther Stakes", "Phoenix Stakes", "Prix Morny", "Duchess of Cambridge Stakes", "Princess Margaret Stakes"] }, { y: 0, pick: ["Cheveley Park Stakes"] }, { y: 1, pick: ["Commonwealth Cup", "Sandy Lane Stakes"] }],
    "Quick and forward: out early, the Queen Mary, the Lowther, the Cheveley Park, and the Commonwealth Cup next year."),
  RT("guineasF", "The 1000 Guineas route", { age: 2, sex: "f", trip: [1, 3], mat: "en" }, [D1("06-15", "08-15", "A summer debut"), { y: 0, pick: ["May Hill Stakes", "Prestige Stakes", "Sweet Solera Stakes"] }, { y: 0, pick: ["Fillies' Mile", "Moyglare Stud Stakes", "Prix Marcel Boussac", "Breeders' Cup Juvenile Fillies Turf", "Rockfel Stakes"] }, { y: 1, pick: ["Nell Gwyn Stakes", "Fred Darling Stakes"] }, { y: 1, pick: ["1000 Guineas Stakes"] }, { y: 1, pick: ["Coronation Stakes"] }],
    "A filly with a turn of foot: a summer debut, the May Hill, the Fillies' Mile, a spring trial and the Guineas."),
  RT("oaks", "The Oaks route", { age: 2, sex: "f", trip: [3, 6], mat: "nl" }, [D1("09-15", "10-31", "A maiden late in the year, or wait till spring"), { y: 1, pick: ["Musidora Stakes", "Cheshire Oaks", "Oaks Trial Stakes", "Pretty Polly Stakes"] }, { y: 1, pick: ["The Oaks"] }, { y: 1, pick: ["Irish Oaks", "Yorkshire Oaks", "Ribblesdale Stakes"] }, { y: 1, pick: ["Prix Vermeille", "Yorkshire Oaks"] }],
    "She'll be better with time and a trip: a maiden late on, an Oaks trial, then Epsom."),
  // three-year-olds
  RT("mile3", "The miler's year", { age: 3, sex: "c", trip: [1, 3] }, [{ y: 0, pick: ["2000 Guineas Stakes", "Poule d'Essai des Poulains", "Craven Stakes", "Greenham Stakes"] }, { y: 0, pick: ["St James's Palace Stakes", "Irish 2000 Guineas", "Jersey Stakes"] }, { y: 0, pick: ["Sussex Stakes", "Thoroughbred Stakes"] }, { y: 0, pick: ["Prix Jacques le Marois", "Prix du Moulin"] }, { y: 0, pick: ["Queen Elizabeth II Stakes", "Breeders' Cup Mile", "Joel Stakes"] }],
    "The milers' road: the Guineas, Royal Ascot, Goodwood, Deauville and the QEII or the Breeders' Cup."),
  RT("mile3f", "The fillies' mile year", { age: 3, sex: "f", trip: [1, 3] }, [{ y: 0, pick: ["1000 Guineas Stakes", "Poule d'Essai des Pouliches", "Nell Gwyn Stakes", "Fred Darling Stakes"] }, { y: 0, pick: ["Coronation Stakes", "Irish 1000 Guineas", "Prix de Diane", "Sandringham Stakes"] }, { y: 0, pick: ["Falmouth Stakes", "Nassau Stakes", "Prix Jacques le Marois"] }, { y: 0, pick: ["Matron Stakes", "Sun Chariot Stakes"] }, { y: 0, pick: ["Breeders' Cup Filly & Mare Turf", "Prix de l'Opéra", "Sun Chariot Stakes"] }],
    "The Guineas, the Coronation, the Falmouth and the Sun Chariot."),
  RT("derby3", "The Derby route", { age: 3, sex: "c", trip: [3, 5] }, [{ y: 0, pick: ["Dante Stakes", "Chester Vase", "Derby Trial Stakes", "Classic Trial", "Dee Stakes"] }, { y: 0, pick: ["The Derby", "Prix du Jockey Club"] }, { y: 0, pick: ["Irish Derby", "Eclipse Stakes", "King George VI and Queen Elizabeth Stakes"] }, { y: 0, pick: ["King George VI and Queen Elizabeth Stakes", "International Stakes", "Irish Champion Stakes"] }, { y: 0, pick: ["Prix de l'Arc de Triomphe", "Champion Stakes", "Breeders' Cup Turf", "Japan Cup"] }],
    "A trial, Epsom, the Curragh, the summer's big races and the Arc."),
  RT("oaks3", "The Oaks route", { age: 3, sex: "f", trip: [3, 5] }, [{ y: 0, pick: ["Musidora Stakes", "Cheshire Oaks", "Oaks Trial Stakes"] }, { y: 0, pick: ["The Oaks", "Prix de Diane"] }, { y: 0, pick: ["Irish Oaks", "Yorkshire Oaks", "Nassau Stakes"] }, { y: 0, pick: ["Prix Vermeille", "Yorkshire Oaks"] }, { y: 0, pick: ["Prix de l'Arc de Triomphe", "Champions Fillies' and Mares' Stakes", "Breeders' Cup Filly & Mare Turf"] }],
    "A trial, Epsom, the Curragh or York, Longchamp in September and the Arc."),
  RT("leger3", "The St Leger route", { age: 3, sex: null, trip: [4, 7] }, [{ y: 0, pick: ["Queen's Vase", "King Edward VII Stakes", "Chester Vase"] }, { y: 0, pick: ["Great Voltigeur Stakes", "Gordon Stakes", "Bahrain Trophy"] }, { y: 0, pick: ["St Leger Stakes", "Irish St Leger"] }, { y: 0, pick: ["Melbourne Cup", "Champions Long Distance Cup"] }, { y: 1, pick: ["Gold Cup"] }],
    "Royal Ascot, York, the Leger, Flemington in November, and the Gold Cup as a four-year-old."),
  RT("sprint3", "The sprinter's year", { age: 3, sex: null, trip: [0, 1] }, [{ y: 0, pick: ["Pavilion Stakes", "Sandy Lane Stakes"] }, { y: 0, pick: ["Commonwealth Cup"] }, { y: 0, pick: ["July Cup", "Prix Maurice de Gheest"] }, { y: 0, pick: ["Sprint Cup", "Flying Five Stakes", "Prix de l'Abbaye"] }, { y: 0, pick: ["Champions Sprint Stakes", "Breeders' Cup Turf Sprint"] }],
    "The Commonwealth Cup, the July Cup, the autumn sprints at home or abroad."),
  // older horses
  RT("mile4", "The milers' year", { age: 4, sex: null, trip: [2, 3] }, [{ y: 0, pick: ["Dubai Turf", "Lockinge Stakes"] }, { y: 0, pick: ["Lockinge Stakes", "Queen Anne Stakes"] }, { y: 0, pick: ["Queen Anne Stakes", "Sussex Stakes"] }, { y: 0, pick: ["Sussex Stakes", "Prix Jacques le Marois"] }, { y: 0, pick: ["Queen Elizabeth II Stakes", "Breeders' Cup Mile"] }], "Dubai in March, Newbury, Royal Ascot, Goodwood or Deauville, and the QEII or the Breeders' Cup."),
  RT("middle4", "The middle-distance year", { age: 4, sex: null, trip: [4, 5] }, [{ y: 0, pick: ["Dubai Sheema Classic", "Tattersalls Gold Cup", "Coronation Cup", "Prince of Wales's Stakes"] }, { y: 0, pick: ["Coronation Cup", "Prince of Wales's Stakes", "Eclipse Stakes"] }, { y: 0, pick: ["Eclipse Stakes", "Grand Prix de Saint-Cloud", "King George VI and Queen Elizabeth Stakes"] }, { y: 0, pick: ["King George VI and Queen Elizabeth Stakes", "International Stakes", "Irish Champion Stakes"] }, { y: 0, pick: ["Prix de l'Arc de Triomphe", "Champion Stakes"] }, { y: 0, pick: ["Japan Cup", "Breeders' Cup Turf"] }], "Meydan in March, the summer's Group 1s, the Arc, and Tokyo or the Breeders' Cup to finish."),
  RT("stay4", "The Cup route", { age: 4, sex: null, trip: [6, 7] }, [{ y: 0, pick: ["Dubai Gold Cup", "Gold Cup"] }, { y: 0, pick: ["Gold Cup", "Goodwood Cup"] }, { y: 0, pick: ["Goodwood Cup", "Irish St Leger"] }, { y: 0, pick: ["Prix du Cadran", "Champions Long Distance Cup", "Irish St Leger"] }, { y: 0, pick: ["Melbourne Cup"] }], "The stayers' crown: the Gold Cup, Goodwood, the autumn Cups and the Melbourne Cup."),
  RT("sprint4", "The sprinter's year", { age: 4, sex: null, trip: [0, 1] }, [{ y: 0, pick: ["Al Quoz Sprint", "Queen Elizabeth II Jubilee Stakes"] }, { y: 0, pick: ["Queen Elizabeth II Jubilee Stakes", "King Charles III Stakes"] }, { y: 0, pick: ["July Cup", "Prix Maurice de Gheest"] }, { y: 0, pick: ["Nunthorpe Stakes", "Sprint Cup", "Flying Five Stakes"] }, { y: 0, pick: ["Prix de l'Abbaye", "Champions Sprint Stakes", "Breeders' Cup Turf Sprint"] }], "Meydan in March, Royal Ascot, the July Cup, the late-summer sprints and the autumn's at home or abroad."),
];
const GRADE = (r) => ({ "Group 1": 5, "Group 1 handicap": 4, "Group 2": 4, "Group 3": 3, Listed: 2 }[r.type] || 0);
const byName = new Map(); for (const r of RACES) if (!byName.has(r.name) || GRADE(r) > GRADE(byName.get(r.name))) byName.set(r.name, r);
// how a race at yr suits the horse: lb above (or below) the field, and the word for it
function stageEdge(S, h, r, yr) {
  const P = yr > S.yr ? futureRating(S, h, r.m.week) : planRating(S, h, r.m.week), [lo, hi] = raceBand(r), hc = hcapLike(r);
  // (a handicap the horse is in the band for is realistic: that is what the handicapper's weights are for)
  return hc ? 2 - 1.2 * Math.max(0, lo - P) : P - (lo + 0.6 * (hi - lo));
}
const edgeWord = (e) => (e >= 2 ? "Realistic" : e >= -3 ? "A stretch" : e >= -10 ? "A big ask" : "Dreaming");
// can it run in this race in that season? (a year older next season; not past; not already run)
function canStage(S, h, r, yr) {
  if (!r || yr < S.yr || yr > S.yr + 1) return false;
  if (yr === S.yr) return !(r.m.week < S.week || r.m.date < S.day || (h.rec || []).some((x) => x.yr === S.yr && x.rid === r.id) || barredPlan(S, h, r));
  return !barredPlan(Object.assign({}, S, { day: null }), Object.assign({}, h, { age: ageNext(S, h), wins: h.wins }), r);
}
// a route template made real for this horse: each stage the first race it can run in (the rest are its alternatives)
function makeRoute(S, h, t) {
  const stages = []; let last = null;
  for (const st of t.st) { const yr = S.yr + st.y;
    if (st.step) { if (h.runs || yr !== S.yr) continue; const ys = S.day.slice(0, 4); if (`${ys}-${st.to}` < S.day) continue; stages.push({ yr, step: st.step, from: st.from, to: st.to, txt: st.txt }); continue; }
    const ok = st.pick.map((n) => byName.get(n)).filter((r) => r && canStage(S, h, r, yr) && (!last || yr > last.yr || r.m.date > last.r.m.date));
    if (!ok.length) continue; stages.push({ yr, rid: ok[0].id, alts: ok.map((r) => r.id) }); last = { yr, r: ok[0] };
  }
  return { id: t.id, n: t.n, say: t.say, stages };
}
// for a horse below pattern class: the handicap ladder, the richest handicaps that should suit it as it improves, a
// month or so apart (a two-year-old: its debut, then the autumn nurseries)
function handicapRoute(S, h) {
  const trip = h.gs ? h.gs.trip : h.trip, start = Math.max(planStart(S, h), h.age === 2 ? dayNo(`${S.day.slice(0, 4)}-08-01`) : 0), opts = [];
  for (let w = S.week; w <= 33; w++) for (const r of weekRaces(w)) {
    if (!hcapLike(r) || isClaim(r) || barredPlan(S, h, r) || dayNo(r.m.date) < start || R.tripOff(R.tripAt(trip, h.age, J.progOf(r.m.week)), r.f) > (h.k.trip >= 2 ? 0.55 : 1.05)) continue;
    const P = planRating(S, h, w); if (Math.round(P) > r.top + 2) continue; const e = stageEdge(S, h, r, S.yr); if (e < -1) continue; opts.push({ r, e });
  }
  opts.sort((a, b) => b.r.prize - a.r.prize || b.e - a.e); const pick = [];
  for (const o of opts) { if (pick.length >= 4) break; if (pick.some((p) => Math.abs(dayNo(p.r.m.date) - dayNo(o.r.m.date)) < 28)) continue; pick.push(o); }
  pick.sort((a, b) => a.r.m.date.localeCompare(b.r.m.date));
  const st = pick.map((o) => ({ yr: S.yr, rid: o.r.id, alts: [o.r.id] }));
  if (h.age === 2 && !h.runs) { const g = (h.gs && h.gs.mat) || "n"; st.unshift({ yr: S.yr, step: "debut", from: { e: "05-15", n: "06-20", l: "08-10" }[g], to: "09-30", txt: "A debut, then two more runs for a mark" }); }
  return { id: "hcaps", n: h.age === 2 ? "The nursery route" : "The handicap ladder", say: h.age === 2 ? "Not a pattern horse, but a nice one to win races with: three runs for a mark, then the better nurseries in the autumn." : "Not a pattern horse yet, so climb the handicap ladder: the richest handicaps that should suit as he improves, a month or so apart.", stages: st };
}
function routeFit(S, h, t, rt) {
  const races = rt.stages.filter((x) => x.rid != null); if (races.length < 2) return -1e9;
  const trip = h.gs ? h.gs.trip : h.trip, w = t ? t.who : null, td = w ? Math.max(0, w.trip[0] - trip, trip - w.trip[1]) : 0, mat = h.k.mat >= 1 && h.gs ? h.gs.mat : null;
  const main = races.reduce((a, x) => (RACES[x.rid].prize > RACES[a.rid].prize ? x : a), races[0]), e = stageEdge(S, h, RACES[main.rid], main.yr);
  rt.edge = e; rt.word = edgeWord(e);
  return -td * (h.k.trip >= 2 ? 4 : 2) + (w && w.mat && mat ? (w.mat.includes(mat) ? 2 : -2.5) : 0) + Math.max(-15, Math.min(4, e)) * 0.45 + races.length * 0.1;
}
// the assistant trainer's routes for a horse: the best fits first (★ the first)
function routesFor(S, h) {
  use(S); if (h.age < 2) return [];
  const sx = h.sex === "f" ? "f" : "c", band = h.age >= 4 ? 4 : h.age, out = [];
  // (owner, 24 Nov: "I shouldn't have a Derby route for a 59-rated horse ... they need to be semi-realistic": a big-race
  // route is only offered when its big race is within reach, never one the trainer would call dreaming)
  for (const t of ROUTES) { if (t.who.age !== band || (t.who.sex && t.who.sex !== sx)) continue; const rt = makeRoute(S, h, t); rt.fit = routeFit(S, h, t, rt); if (rt.fit > -1e8 && rt.edge >= -10) out.push(rt); }
  { const hr = handicapRoute(S, h); hr.fit = routeFit(S, h, null, hr) + 1; if (hr.fit > -1e8) out.push(hr); }
  out.sort((a, b) => b.fit - a.fit); return out.slice(0, 3);
}
// the route's races in a season (still to come, and that it can still run in), and the richest of them
function routeOf(h) {
  if (h.target != null || h.future) {   // (the single targets of 23 Nov, morning: onto a route)
    h.route = h.route || { id: "own", n: "Your own route", stages: [] };
    if (h.target != null) h.route.stages.push({ yr: null, rid: h.target, alts: [h.target], fix: 1 }); if (h.future) h.route.stages.push({ yr: h.future.yr, rid: h.future.rid, alts: [h.future.rid] });
    delete h.target; delete h.future;
  }
  return h.route || null;
}
function routeRaces(S, h, yr) {
  const rt = routeOf(h); if (!rt) return []; for (const x of rt.stages) if (x.yr == null) x.yr = S.yr;
  return rt.stages.filter((x) => x.rid != null && x.yr === yr && canStage(S, h, RACES[x.rid], yr)).map((x) => RACES[x.rid]);
}
const theRace = (r) => "the " + r.name.replace(/^The /, "");   // ("the Dante", "the Derby": never "the The Derby")
const mainOf = (list) => (list.length ? list.reduce((a, r) => (r.prize > a.prize ? r : a), list[0]) : null);
// a debut step in the route this season holds the first run back to its window
function routeStart(S, h) { const rt = routeOf(h); if (!rt || h.runs) return 0; const st = rt.stages.find((x) => x.step && x.yr === S.yr); return st ? dayNo(`${S.day.slice(0, 4)}-${st.from}`) : 0; }
function sortStages(rt) { rt.stages.sort((a, b) => a.yr - b.yr || (a.rid != null ? RACES[a.rid].m.date : a.from ? "0000-" + a.from : "") .localeCompare(b.rid != null ? RACES[b.rid].m.date : b.from ? "0000-" + b.from : "")); }
function changed(S, h) { if (onPlan(S, h)) { replan(S, h); planEntries(S, h); } }
// follow a route (and the trainer's plan built round it, if not on a plan already); edit it; stop it
function followRoute(S, hid, id) {
  use(S); const h = horse(S, hid); if (!h) return "No such horse"; const rt = routesFor(S, h).find((x) => x.id === id); if (!rt) return "That route doesn't suit any more";
  h.route = { id: rt.id, n: rt.n, stages: rt.stages.map((x) => Object.assign({}, x)) }; changed(S, h); return null;
}
function routeSwap(S, hid, i) { const h = horse(S, hid), st = h && h.route && h.route.stages[i]; if (!st || !st.alts || st.alts.length < 2) return "No other race for this step";
  const ok = st.alts.filter((rid) => canStage(S, h, RACES[rid], st.yr)); const at = ok.indexOf(st.rid); st.rid = ok[(at + 1) % ok.length]; sortStages(h.route); changed(S, h); return null; }
function routeDrop(S, hid, i) { const h = horse(S, hid); if (!h || !h.route) return null; h.route.stages.splice(i, 1); if (!h.route.stages.length) delete h.route; changed(S, h); return null; }
function routeAdd(S, hid, rid, yr) { use(S); const h = horse(S, hid); if (!h) return "No such horse"; const r = RACES[rid]; if (!canStage(S, h, r, yr)) return "Not a race this horse can run in";
  routeOf(h); h.route = h.route || { id: "own", n: "Your own route", stages: [] };
  if (h.route.stages.some((x) => x.rid === rid && x.yr === yr)) return null; h.route.stages.push({ yr, rid, alts: [rid] }); sortStages(h.route); changed(S, h); return null; }
// THE ROUTE'S PROMPTS (owner, 23 Nov: "the stables page / race planner should be tuned to the routes, with little
// prompts of when to enter horses"). For a horse on a route but not on a plan (a plan enters by itself):
//   enter: a route race whose entries are open (three weeks ahead) and not yet made
//   prep:  the next route race three to six weeks away, no run in a month and nothing entered before it
//   debut: an unraced horse whose route's debut window is open
function nextStage(S, h) { const rt = routeOf(h); if (!rt) return null; for (const r of routeRaces(S, h, S.yr)) if (!(h.entries[r.m.date] === r.id)) return r; return null; }
function routePrompts(S) {
  use(S); const out = [];
  for (const h of S.horses) { const rt = routeOf(h); if (!rt || onPlan(S, h) || h.inj > 0) continue;
    const races = routeRaces(S, h, S.yr), r = races.find((x) => h.entries[x.m.date] !== x.id);
    if (r && r.m.week <= S.week + 3) { const why = whyNot(S, h, r) || tooClose(S, h, r); out.push({ k: "enter", h, r, why, text: `Entries are open: ${theRace(r)}`, sub: `${h.n} · ${fmtDay(r.m.date, S.yr)} at ${r.m.course}. On ${h.sex === "f" ? "her" : "his"} route.${why ? " " + why + "." : ""}` }); continue; }
    if (r) { const d = dayNo(r.m.date) - dayNo(S.day), last = h.ranOn && h.ranOn.yr === S.yr ? dayNo(S.day) - dayNo(h.ranOn.day) : 999, before = entryList(h).some(([dd]) => dd >= S.day && dd < r.m.date);
      if (d >= 21 && d <= 42 && last >= 28 && !before && (h.runs || !rt.stages.some((x) => x.step && x.yr === S.yr))) { out.push({ k: "prep", h, r, text: `A run before ${theRace(r)}`, sub: `${h.n}: three or four weeks out is ideal, so ${h.sex === "f" ? "she" : "he"} goes there fit.` }); continue; } }
    const st = !h.runs && rt.stages.find((x) => x.step && x.yr === S.yr), ys = S.day.slice(0, 4);
    if (st && `${ys}-${st.from}` <= S.day && S.day <= `${ys}-${st.to}` && !entryList(h).some(([dd]) => dd >= S.day)) out.push({ k: "debut", h, text: `${h.n}'s debut window is open`, sub: `${st.txt}. Find a maiden or novice.` });
  }
  return out;
}
function routeClear(S, hid) { const h = horse(S, hid); if (h) { delete h.route; changed(S, h); } }
// (the planner's view of the route: the main race this season and the next)
function targetOf(S, h) { return mainOf(routeRaces(S, h, S.yr)); }
function futureOf(S, h) { return mainOf(routeRaces(S, h, S.yr + 1)); }
// big races it could aim at this year: Group and Listed races, the big handicaps and anything worth £25,000+
// (next season: the big races only, for the horse a year older, rated on what the trainer expects by then)
const ageNext = (S, h) => h.age + (S.week < 36 ? 1 : 0);
function futureRating(S, h, w) {
  const g = (h.gs && h.gs.mat) || "n", hh = Object.assign({}, h, { mat: g }), est = R.dayAb(h), base = h.or != null ? (h.or + est) / 2 : est;
  return base + Math.max(0, R.ability(Object.assign({}, hh, { age: ageNext(S, h) }), progOfWeek(w)) - R.ability(hh, progOfWeek(S.week)));
}
function targetOptions(S, h, future) {
  use(S); const out = [], trip = h.gs ? h.gs.trip : h.trip, start = planStart(S, h), hx = future ? Object.assign({}, h, { age: ageNext(S, h) }) : h;
  for (let w = future ? 1 : S.week; w <= NW; w++) for (const r of weekRaces(w)) {
    const bigOne = (r.big || r.prize >= 25000 || /^(Group|Listed)/.test(r.type)) && !/^(Maiden|Novice)/.test(r.type);
    if (!(bigOne || (!future && r.prize >= 12000)) || isClaim(r) || (future ? barredPlan(Object.assign({}, S, { day: null }), hx, r) : barredPlan(S, h, r) || dayNo(r.m.date) < start)) continue;
    if (R.tripOff(R.tripAt(trip, hx.age, J.progOf(r.m.week)), r.f) > (h.k.trip >= 2 ? 0.55 : 1.05)) continue;
    const P = future ? futureRating(S, h, w) : planRating(S, h, w), [lo, hi] = raceBand(r), hc = hcapLike(r);
    if (hc && Math.round(P) > r.top + 2) continue;
    const edge = hc ? 1 - 1.2 * Math.max(0, lo - P) : P - (lo + 0.6 * (hi - lo));
    if (!bigOne && edge < -3) continue;   // (the better-class handicaps only where it fits)
    out.push({ r, edge, grp: edge >= 2 ? 0 : edge >= -3 ? 1 : edge >= -10 ? 2 : 3, word: edge >= 2 ? "Realistic" : edge >= -3 ? "A stretch" : edge >= -10 ? "A big ask" : "Dreaming" });
  }
  // the ones it could win first; the dreams last (the best of them only)
  out.sort((a, b) => a.grp - b.grp || a.r.m.date.localeCompare(b.r.m.date));
  const dreams = out.filter((x) => x.grp === 3).sort((a, b) => b.r.prize - a.r.prize).slice(0, 10);
  return out.filter((x) => x.grp < 3).concat(dreams.sort((a, b) => a.r.m.date.localeCompare(b.r.m.date)));
}
function setTarget(S, hid, rid) { return rid == null ? null : routeAdd(S, hid, rid, S.yr); }
function setFuture(S, hid, rid) { return rid == null ? null : routeAdd(S, hid, rid, S.yr + 1); }
// the new season: the route's races this year become the plan's targets, and a horse that was on a plan goes on one again
function futureTurns(S) {
  for (const h of S.horses) {
    const k = h.plan && h.plan.yr === S.yr - 1 ? h.plan.k : null, now = routeRaces(S, h, S.yr), main = mainOf(now);
    if (main) news(S, "note", `${h.n}'s year: ${theRace(main)}`, `On ${h.sex === "f" ? "her" : "his"} route: ${now.map((r) => r.name).join(", ")}. ${k ? "The trainer has planned the year around it." : "Choose a plan on " + (h.sex === "f" ? "her" : "his") + " page and it will be built around it."}`, "stables", h.id);
    if (k || main) followPlan(S, h.id, k || "plan");
  }
}
const onPlan = (S, h) => !!(h.plan && h.plan.yr === S.yr);
// follow a plan: keep it on the horse and make the entries already open
function followPlan(S, hid, kind) {
  use(S); const h = horse(S, hid); if (!h) return "No such horse"; const p = planFor(S, h, kind);
  if (!p.list.length) return "Nothing suits for the rest of the year.";
  h.plan = { k: kind, yr: S.yr, rids: p.list.map((x) => x.r.id), why: Object.fromEntries(p.list.map((x) => [x.r.id, x.why])) }; planEntries(S, h); return null;
}
function dropPlan(S, hid) { const h = horse(S, hid); if (h) delete h.plan; }
// (a target that is run, or barred since, is cleared by targetOf)
// the entries a plan needs this week (entries open three weeks ahead); a race that can't be made re-plans the rest
function planEntries(S, h, quiet) {
  if (!onPlan(S, h)) return; let tries = 0;
  for (;;) { let bad = null;
    for (const rid of h.plan.rids) { const r = RACES[rid]; if (r.m.week > S.week + 3 || r.m.week < S.week || r.m.date < S.day || h.entries[r.m.date] === rid) continue;
      if (h.entries[r.m.date] != null) withdraw(S, h.id, r.m.date);
      const err = enter(S, h.id, rid); if (err) { bad = { r, err }; break; } }
    if (!bad) return;
    if (h.route && h.route.stages.some((x) => x.rid === bad.r.id && x.yr === S.yr)) { h.route.stages = h.route.stages.filter((x) => !(x.rid === bad.r.id && x.yr === S.yr)); news(S, "note", `${theRace(bad.r).replace(/^t/, "T")} is off ${h.n}'s route`, `${bad.err}. The trainer has planned the rest of the year without it.`, "stables", h.id); }
    replan(S, h, bad.r.id);
    if (!quiet || tries === 0) news(S, "note", `A change of plan for ${h.n}`, `${bad.err} for the ${bad.r.name}, so the trainer has re-planned the rest of ${h.sex === "f" ? "her" : "his"} year.`, "stables", h.id);
    if (++tries > 3) return;
  }
}
// the rest of the year planned again (the races already run stay in the plan, for the record)
function replan(S, h, drop) {
  const k = h.plan.k, miss = new Set(h.plan.miss || []), why0 = h.plan.why; if (drop != null) miss.add(drop);
  const keep = h.plan.rids.filter((x) => RACES[x].m.date < S.day || (RACES[x].m.date === S.day && S.raced === S.day)); delete h.plan; const np = planFor(S, h, k);
  const why = Object.assign({}, why0); for (const x of np.list) why[x.r.id] = x.why;
  h.plan = { k, yr: S.yr, rids: keep.concat(np.list.map((x) => x.r.id).filter((x) => !miss.has(x))), miss: [...miss], why };
}
// the going is known as the week begins: a planned run on ground the trainer thinks is wrong is called off
function planGoing(S) {
  for (const h of S.horses) { if (!onPlan(S, h)) continue;
    for (const [d, rid] of entriesIn(h, S.week)) { const r = RACES[rid], g = GOINGS.indexOf(S.going[r.m.i]); if (r.m.aw || g < 0 || d < S.day || !h.plan.rids.includes(rid)) continue;
      if (R.groundMod((h.k && h.k.gh) || [1, 3], g) > -5) continue;
      withdraw(S, h.id, d); replan(S, h, rid);
      news(S, "note", `${h.n} won't run at ${r.m.course}`, `The going is ${S.going[r.m.i].toLowerCase()}: too ${g < 2 ? "soft" : "quick"} for ${h.sex === "f" ? "her" : "him"}. The trainer has taken ${h.sex === "f" ? "her" : "him"} out of the ${r.name} (fee back) and moved the plan on.`, "stables", h.id); } }
}
// "Trainer's picks": every fresh horse without a race this week goes where the trainer would send it (the rules'
// autoPick), from the races the hub allows: never a seller or claimer with a horse worth more than the race's price
function trainerPicks(S) {
  use(S); const made = [];
  for (const h of S.horses) {
    if (h.inj > 0 || h.fresh < 75 || onPlan(S, h) || entriesIn(h, S.week).some(([d]) => d >= S.day)) continue;   // (a horse on a plan runs to the plan)
    const worth = R.valueOf(h), list = weekRaces(S.week).filter((r) => !barred(S, h, r) && !tooClose(S, h, r) && entryFee(r) <= Math.max(300, S.cash * 0.02) && !(isClaim(r) && worth > claimPrice(r) * 1.15) && !S.horses.some((y) => y !== h && y.entries[r.m.date] === r.id));
    useLuck(); const p = R.autoPick(h, list.map((r) => raceOf(S, r))); if (!p) continue;
    const r = RACES[p.id]; if (!enter(S, h.id, r.id)) made.push({ h, r, v: view(S, h, r) });
  }
  return made;
}

// ---------------------------------------------------------------- rival trainers (owner, 23 Nov: "are we going to have rival trainers?"; "go for whatever you want")
// The opposition's horses are trained by 26 invented trainers, from the big Newmarket and Irish yards down to the small
// northern and West Country ones. Each owner (data.js -> rivals) has its horses with one or two of them. A trainer has a
// base, a size (tier 1 the biggest), something he's known for, specialist courses, and a season's runners, winners and
// prize money (the big yards' racing away from your races goes on week by week; winners in your races count exactly).
// You are on the same table: the Trainers' Championship, by prize money.
const TRAINERS = [
  ["Charles Hawtrey", "Newmarket", 1, "big"], ["Declan Fitzmaurice", "Co. Tipperary", 1, "big"], ["Sir Richard Ashby", "Newmarket", 1, "stay"], ["Henry Lacklan", "Lambourn", 1, "2yo"], ["Julian Ferrars", "Newmarket", 1, "big"],
  ["Isabel Crowther", "Newmarket", 2, "2yo"], ["Marcus Teague", "Lambourn", 2, "hcap"], ["Patrick Quill", "Middleham", 2, "sprint"], ["Alastair Rennard", "Malton", 2, "2yo"], ["Sophie Whitcombe", "Epsom", 2, "hcap"],
  ["George Ancell", "Newmarket", 2, "stay"], ["Ruairi Dempsey", "Co. Kildare", 2, "big"],
  ["Tom Brereton", "Malton", 3, "sprint"], ["Fiona Gaskell", "Hambleton", 3, "hcap"], ["Neil Arkwright", "Middleham", 3, "stay"], ["Guy Pemberton", "Marlborough", 3, "2yo"], ["Laura Sinden", "Newmarket", 3, "hcap"],
  ["Callum Doig", "Ayrshire", 3, "sprint"], ["Owen Prothero", "Monmouthshire", 3, "aw"], ["Rob Hesketh", "Cheshire", 3, "hcap"],
  ["Dennis Bramall", "Yorkshire", 4, "aw"], ["Jo Kettlewell", "Lincolnshire", 4, "hcap"], ["Barry Toms", "Kent", 4, "sprint"], ["Wendy Lusted", "Somerset", 4, "stay"], ["Stan Pugh", "Shropshire", 4, "aw"], ["Kevin Mayall", "Northumberland", 4, "hcap"]];
const TSPEC = { big: "Group races", stay: "stayers", "2yo": "two-year-olds", hcap: "big handicaps", sprint: "sprinters", aw: "the all-weather" };
const TNORTH = /Middleham|Malton|Hambleton|Ayrshire|Yorkshire|Northumberland|Cheshire/;
// the big owners' trainers, as racing knows them; the rest by size
const TOWN = { "Godolphin": ["Charles Hawtrey", "Julian Ferrars"], "Ballydoyle Navy": ["Declan Fitzmaurice"], "Ballydoyle Orange": ["Declan Fitzmaurice"], "Ballydoyle Purple": ["Declan Fitzmaurice"], "Ballydoyle Pink": ["Declan Fitzmaurice"],
  "Judmonte": ["Sir Richard Ashby", "Henry Lacklan"], "Shadwell": ["Henry Lacklan"], "Aga Khan": ["Julian Ferrars", "Ruairi Dempsey"], "Qatar": ["Isabel Crowther", "Charles Hawtrey"], "Desert Crown": ["George Ancell"], "Liberty Lane": ["Marcus Teague"] };
const TP = [0, 0.2, 0.15, 0.115, 0.08], TRUNS = [0, 26, 16, 9, 5], TPRIZE = [0, 52000, 16000, 7000, 3800];
function trainers(S) {
  if (S.tr) return S.tr;
  const list = TRAINERS.map(([n, base, tier, spec], i) => {
    const courses = Object.keys(D.courses).filter((c) => !/\(AW\)/.test(c) && (TNORTH.test(base) ? JREG(c) !== "S" : JREG(c) !== "N"));
    return { id: i + 1, n, base, tier, spec, f: 0.85 + jhash(n, "tform") * 0.3, courses: [courses[Math.floor(jhash(n, "tc") * courses.length)]], s: {}, wk: [] }; });
  const own = {};
  D.rivals.forEach((r, i) => { const named = TOWN[r.name]; if (named) { own[i] = named.map((n) => list.findIndex((t) => t.n === n) + 1); return; }
    const pool = list.filter((t) => Math.abs(t.tier - Math.min(4, r.tier)) <= (r.tier >= 4 ? 0 : 1) && t.tier >= Math.min(4, r.tier));
    const a = pool[Math.floor(jhash(r.name, "t1") * pool.length)], b = pool[Math.floor(jhash(r.name, "t2") * pool.length)];
    own[i] = [...new Set([a.id, (jhash(r.name, "t3") < 0.4 ? b : a).id])]; });
  S.tr = { list, own };
  for (const t of list) trainerWeeks(S, t, 0, 33, 1), trainerWeeks(S, t, 0, 17, 0.4);   // last season's figures
  return S.tr;
}
// a rival runner's trainer: one of its owner's trainers, the same one every time for the same horse
function trainerOf(S, x) { const T = trainers(S), ids = T.own[x.s] || [1]; return T.list[ids[Math.floor(jhash(x.n, "who") * ids.length)] - 1]; }
// a trainer's runners, winners and prize money over some weeks of a racing year; the last two weeks are kept for his form
function trainerWeeks(S, t, yr, weeks, k) {
  const n = Math.round(TRUNS[t.tier] * weeks * k * (0.8 + rnd(S) * 0.4)), p = Math.min(0.3, TP[t.tier] * t.f);
  const w = Math.max(0, Math.min(n, Math.round(n * p + R.gauss() * Math.sqrt(n * p * (1 - p))))), pr = Math.round(w * TPRIZE[t.tier] * (0.6 + rnd(S) * 0.8) * (k < 1 ? 0.35 : 1));
  const a = (t.s[yr] = t.s[yr] || [0, 0, 0]); a[0] += n; a[1] += w; a[2] += pr;
  if (yr === S.yr && weeks <= 4) { t.wk.unshift([n, w]); t.wk.length = Math.min(t.wk.length, 2); }
}
// in form? (the last fortnight against his season)
function trainerForm(S, t) { const r = t.wk.reduce((a, x) => a + x[0], 0), w = t.wk.reduce((a, x) => a + x[1], 0), p = TP[t.tier] * t.f;
  return { runs: r, wins: w, hot: w >= 3 && w / r >= p * 1.6, cold: r >= 12 && w / r <= p * 0.3 }; }
// the Trainers' Championship this season: everyone's prize money, and yours
function trainersTable(S) {
  const T = trainers(S), yr = S.yr, mine = (S.results || []).filter((x) => x.yr === yr);
  const rows = T.list.map((t) => { const a = t.s[yr] || [0, 0, 0]; return { t, n: t.n, runs: a[0], wins: a[1], prize: a[2] }; });
  rows.push({ you: true, n: S.stable, runs: mine.length, wins: mine.filter((x) => x.pos === 1).length, prize: mine.reduce((a, x) => a + (x.prize || 0), 0) });
  return rows.sort((a, b) => b.prize - a.prize || b.wins - a.wins);
}

// ---------------------------------------------------------------- jockeys (the build order's step 5)
// Owner, 20 Nov: "book from who's available when entering, fees, retainers, apprentices, regular riders; best jockeys
// tied to retaining stables"; reputation decides who will ride for you. The names are invented.
// lv: 1-5 (the race engine's JOCKEY_LEVELS: how well a rider finds a way through, and here a pound a level either side
// of 3); claim: an apprentice's allowance in lb (counts for half, not in Group or Listed races); ret: the rival stable
// that retains him (free to ride for you only when they have no runner); tier: your reputation tier before he'll ride
// for you (one less in Listed and Group races).
// (owner, 30 Nov: "jockey names as abbreviations of real jockeys, e.g. R Moore", with this season's table of riders and
// apprentices) the riders carry real jockeys' names as the racecard prints them, at a level from their wins and strike
// rate; the apprentices claim their allowance; a few lesser riders are made up in the same style
const JOCKS = [
  ["W Buick", 5, 0, "Charles Hawtrey", 4], ["R Moore", 5, 0, "Declan Fitzmaurice", 4], ["O Murphy", 5, 0, "Sir Richard Ashby", 4],
  ["J Doyle", 4, 0, "Henry Lacklan", 3], ["T Marquand", 4, 0, "Isabel Crowther", 3], ["C Fallon", 4, 0, null, 3], ["J Hart", 4, 0, null, 3], ["D Tudhope", 4, 0, null, 2], ["S Osborne", 4, 0, null, 2],
  ["C Lee", 3, 0, null, 1], ["L Morris", 3, 0, null, 1], ["D Allan", 3, 0, null, 1], ["D Probert", 3, 0, null, 1], ["C Beasley", 3, 0, null, 1], ["J Mitchell", 3, 0, null, 1], ["P Mulrennan", 3, 0, null, 1], ["S De Sousa", 3, 0, null, 1],
  ["L Young", 2, 7, null, 1], ["H Vigors", 2, 5, null, 1], ["J Dickson", 2, 5, null, 1], ["J Callan", 3, 3, null, 1],
  ["M Cole", 2, 0, null, 1], ["D Fryer", 1, 0, null, 1], ["G Lusk", 1, 0, null, 1]];
// the old names (careers saved before 30 Nov are renamed: the same rider, the same record)
const JOCKS_WAS = ["Rory Delahaye", "William Saxby", "Ciaran Moorcroft", "Tom Ashwell", "Daniel Pryce", "Rachel Turnbull", "Luke Fennimore", "Jack Galbraith", "Oisin Malloy", "Callum Rennie", "Kieran Shawcross",
  "Ben Thorne", "Paddy Kerrigan", "Josh Varley", "Sam Wedderburn", "Megan Holt", "Graham Lyle", "Billy Garrod", "Ellie Mackie", "Harry Dunne", "Aisling Ward", "Martin Cole", "Dean Fryer", "Gavin Lusk"];
// the other fifty, in JMORE's order (2 champions, 7 top jockeys, 17 journeymen, 8 apprentices, 16 lesser riders); null
// is a made-up name
const JREAL = ["B Loughnane", "R Ryan", "M Ghiani", "D Egan", "H Crouch", "C Rodriguez", "R Havlin", "K Shoemark", "O Orr",
  "R Hornby", "R Scott", "R Dawson", "J Watson", "D Muscutt", "F Marsh", "S Levey", "L Edmunds", "C Hutchinson", "S James", "H Davies", "J Mason", "K Stott", "PJ McDonald", "G Wood", "C Bishop", null,
  null, null, "W Fentiman", "M Paetel", "R Elliott", "A Lewis", "J Nicholls", "C Whiteley"];
// (owner, 22 Nov: "we need more jockeys if we're going to cover all the levels of racing") fifty more, made up from these
// lists in a fixed order, so every career has the same weighing room: 2 champions, 7 top jockeys, 17 journeymen,
// 8 apprentices, 16 lesser riders. Some of the best are retained by the big rival stables.
const JFIRST = ["Aidan", "Brendan", "Conor", "Declan", "Ewan", "Finn", "George", "Hamish", "Isaac", "Jake", "Kyle", "Liam", "Mark", "Niall", "Owen", "Peter", "Robbie", "Shane", "Toby", "Victor",
  "Amy", "Bethany", "Ciara", "Danielle", "Erin", "Freya", "Grace", "Isla", "Jodie", "Kate", "Lucy", "Nina", "Orla", "Rosie", "Tara", "Zoe"];
const JLAST = ["Ainsley", "Brockway", "Catterall", "Farrant", "Gilsenan", "Hargreave", "Ilsley", "Jessop", "Kinnear", "Lomax", "Mayhew", "Nuttall", "Orchard", "Pickering", "Quayle", "Ransome", "Stirk", "Tolley",
  "Upton", "Vosper", "Whitlock", "Yeardley", "Aldred", "Birtles", "Cundall", "Dobbie", "Esmond", "Furness", "Goodall", "Hebden", "Iddon", "Jowett", "Kettle", "Lancett", "Moffat", "Nesbitt", "Ormerod",
  "Prentice", "Rimmer", "Sowerby", "Ullyett", "Venn", "Barclay", "Haldane", "Sefton", "Coyle", "Brannigan", "Duggan", "Egerton", "Fairlie", "Kilbane", "Lavery", "McAteer", "O'Hare", "Quigley", "Scully", "Tierney"];
const JMORE = [[5, 0, "Julian Ferrars", 4], [5, 0, null, 4], [4, 0, "George Ancell", 3], [4, 0, "Marcus Teague", 3], [4, 0, null, 3], [4, 0, null, 3], [4, 0, null, 2], [4, 0, null, 2], [4, 0, null, 2],
  ...Array(17).fill([3, 0, null, 1]), [2, 7, null, 1], [2, 7, null, 1], [2, 5, null, 1], [2, 5, null, 1], [2, 5, null, 1], [3, 3, null, 1], [3, 3, null, 1], [2, 3, null, 1],
  ...Array(8).fill([2, 0, null, 1]), ...Array(8).fill([1, 0, null, 1])];
const JFEE = [0, 80, 100, 130, 190, 300];                      // a ride, £ (plus a share of the prize: 8% of a win, 4% of a place)
const JRET = [0, 0, 0, 650, 1700, 3900];                       // a month to retain one (first call on all your horses)
const JWORD = ["", "Lesser rider", "Lightweight", "Journeyman", "Top jockey", "Champion jockey"];
const JP = [0, 0.045, 0.075, 0.11, 0.16, 0.21];                // a ride's chance of winning, by level (before his own form)
const JRIDES = [0, 3, 4, 7, 9, 10];                            // rides a turf week, by level (apprentices 6)
// the courses in each half of the country (the calendar's regions): a northern rider is busier on a southern day
const JREG = (co) => { const g = (D.courses[co] || {}).region; return g === "North" || g === "Scotland" ? "N" : g === "Midlands" ? "*" : "S"; };
const jhash = (a, b) => { let x = 2166136261; for (const c of a + "|" + b) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0) / 4294967296; };
// every rider's name in the weighing room's order (JOCKN), and what it was before 30 Nov (JOCKO)
const JOCKN = [], JOCKO = [];
{ const u = new Set(), uo = new Set(); JOCKS.forEach(([n], i) => { JOCKN.push(n); u.add(n); JOCKO.push(JOCKS_WAS[i]); uo.add(JOCKS_WAS[i]); });
  let k = 0, ko = 0; JMORE.forEach((x, i) => { let o; do { o = JFIRST[(ko * 7 + 3) % JFIRST.length] + " " + JLAST[(ko * 11 + 5) % JLAST.length]; ko++; } while (uo.has(o)); uo.add(o); JOCKO.push(o);
    let n = JREAL[i]; if (!n) do { n = JFIRST[(k * 7 + 3) % JFIRST.length][0] + " " + JLAST[(k * 11 + 5) % JLAST.length]; k++; } while (u.has(n)); u.add(n); JOCKN.push(n); }); }
// a career saved before 30 Nov: its riders take their new names, and every record of them follows
function jockRename(S) {
  if (!S.jk || S.jk.n4) return; S.jk.n4 = 1; const map = {};
  for (const j of S.jk.list) { const n = JOCKN[j.id - 1]; if (n && n !== j.n) { map[j.n] = n; j.n = n; } }
  const fix = (x) => { if (x && map[x.jockey]) x.jockey = map[x.jockey]; };
  for (const h of S.horses || []) (h.rec || []).forEach(fix); (S.results || []).forEach(fix); for (const h of S.hof || []) fix(h);
}
function jocks(S) {
  if (S.jk && S.jk.v === 2) jockRename(S);
  if (S.jk && S.jk.v === 2) { if (!S.jk.byT) { S.jk.byT = 1; const m = { "Godolphin": "Charles Hawtrey", "Ballydoyle Navy": "Declan Fitzmaurice", "Judmonte": "Sir Richard Ashby", "Shadwell": "Henry Lacklan", "Qatar": "Isabel Crowther", "Aga Khan": "Julian Ferrars", "Desert Crown": "George Ancell", "Liberty Lane": "Marcus Teague" }; for (const j of S.jk.list) if (j.ret && m[j.ret]) j.ret = m[j.ret]; } return S.jk; }
  const old = S.jk, list = [], used = new Set(), courses = Object.keys(D.courses).filter((c) => !/\(AW\)/.test(c));
  const add = (n, lv, claim, ret, tier) => {
    const id = list.length + 1, h = jhash(n, "base"), base = lv >= 5 ? "*" : h < 0.42 ? "N" : h < 0.84 ? "S" : "*";
    const mine = courses.filter((c) => base === "*" || JREG(c) === base || JREG(c) === "*"), spec = [mine[Math.floor(jhash(n, "c1") * mine.length)]];
    if (jhash(n, "c2") < 0.45) { const c2 = mine[Math.floor(jhash(n, "c3") * mine.length)]; if (c2 !== spec[0]) spec.push(c2); }
    const f = 0.85 + jhash(n, "form") * 0.3;                    // his own form: strike rate, and up to about half a pound either way
    list.push({ id, n, lv, claim, ret, tier, base, spec, f, s: {}, rides: 0, wins: 0, mine: 0, myWins: 0 }); used.add(n); };
  JOCKS.forEach(([n, lv, claim, ret, tier]) => add(n, lv, claim, ret, tier));
  JOCKN.slice(JOCKS.length).forEach((n, i) => { const [lv, claim, ret, tier] = JMORE[i]; add(n, lv, claim, ret, tier); });
  const J = { v: 2, byT: 1, list, ret: old ? old.ret : null, by: old ? old.by : {} };
  if (old) for (const o of old.list) { const j = list[o.id - 1]; if (j) Object.assign(j, { mine: o.mine, myWins: o.myWins, claim: o.claim, lv: o.lv }); }
  // last season's figures, so strike rates mean something from the first day
  for (const j of list) jockWeeks(S, j, 0, 33, 1), jockWeeks(S, j, 0, 17, 0.6);
  return (S.jk = J);
}
// a jockey's rides and winners over some weeks of the racing year yr (everyone else's rides; yours are added on the day)
function jockWeeks(S, j, yr, weeks, k) {
  const n = Math.round((j.claim ? 6 : JRIDES[j.lv]) * weeks * k * (0.8 + rnd(S) * 0.4)), p = Math.min(0.3, (JP[j.lv] + (j.claim ? 0.01 : 0)) * j.f);
  const w = Math.max(0, Math.round(n * p + R.gauss() * Math.sqrt(n * p * (1 - p))));
  const t = (j.s[yr] = j.s[yr] || [0, 0]); t[0] += n; t[1] += Math.min(n, w); j.rides += n; j.wins += Math.min(n, w);
}
// strike rate: this season once he has 25 rides, else last season (with the season it's from)
function strike(j, yr) { const a = j.s[yr], b = j.s[yr - 1]; const t = a && a[0] >= 25 ? [a, "this season"] : b ? [b, "last season"] : a ? [a, "this season"] : null; return t ? { rides: t[0][0], wins: t[0][1], pct: t[0][0] ? t[0][1] / t[0][0] : 0, when: t[1] } : { rides: 0, wins: 0, pct: 0, when: "" }; }
const jockOf = (S, id) => jocks(S).list.find((j) => j.id === id);
// Can this jockey ride this horse in this race? null if so, else why not (in words)
function jockWhy(S, j, r, h) {
  const J = jocks(S), big = /^(Group|Listed)/.test(r.type), t = R.tier();
  if (J.ret === j.id) return null;                                  // yours: first call
  const other = S.horses.find((x) => x !== h && x.entries && x.entries[r.m.date] != null && (x.book || {})[r.m.date] === j.id && RACES[x.entries[r.m.date]].m.course !== r.m.course);
  if (other) return `Rides ${other.n} at ${RACES[other.entries[r.m.date]].m.course} that day`;
  if (j.ret && jhash(j.n, r.m.date) < 0.75) return `Rides for ${j.ret} that day`;
  const far = j.base !== "*" && JREG(r.m.course) !== "*" && JREG(r.m.course) !== j.base && !big;
  if (!j.ret && jhash(j.n, r.m.date + r.m.course) < (j.lv >= 4 ? 0.35 : 0.2) + (far ? 0.4 : 0)) return far ? `Riding ${j.base === "N" ? "in the north" : "in the south"} that day` : "Booked elsewhere that day";
  if (t < j.tier - (big ? 1 : 0)) return j.lv === 5 ? "Only rides for the top yards" : "Wants a bigger yard first";
  return null;
}
// what he's worth to the horse in this race, in pounds (rating points)
function jockAdj(S, j, r, h) {
  const big = /^(Group|Listed)/.test(r.type), knows = (jocks(S).by[h.id] || {})[j.id] >= 2;
  return (j.lv - 3) + (!big && j.claim ? j.claim * 0.3 : 0) + (knows ? 0.5 : 0) + (j.spec.includes(r.m.course) ? 0.5 : 0) + (j.f - 1) * 2;
}
// the riders free for a run, best first (yours, then the horse's regular rider, then by ability and cost)
function jockOptions(S, h, r) {
  const J = jocks(S), by = J.by[h.id] || {};
  return J.list.map((j) => ({ j, why: jockWhy(S, j, r, h), adj: jockAdj(S, j, r, h), fee: JFEE[j.lv], knows: (by[j.id] || 0) >= 2, rode: by[j.id] || 0 }))
    .sort((a, b) => (a.why ? 1 : 0) - (b.why ? 1 : 0) || (J.ret === b.j.id) - (J.ret === a.j.id) || b.adj - a.adj || a.fee - b.fee);
}
// the pounds the trainer expects from the rider: the booked one if free, else the best free
function expectedAdj(S, h, r) { const b = bookedFor(S, h, r); if (b && !jockWhy(S, b, r, h)) return jockAdj(S, b, r, h); const o = jockOptions(S, h, r).find((x) => !x.why); return o ? o.adj : 0; }
// book the best free rider for an entry (on entering, and again on the day if he's no longer free)
function autoBook(S, h, r) {
  const o = jockOptions(S, h, r).filter((x) => !x.why), regular = o.find((x) => x.rode >= 2 && x.adj >= o[0].adj - 1);
  const best = o.find((x) => jocks(S).ret === x.j.id) || regular || o[0];
  (h.book = h.book || {})[r.m.date] = best ? best.j.id : null; return best ? best.j : null;
}
function bookJockey(S, hid, rid, jid) {
  const h = horse(S, hid), r = RACES[rid], j = jockOf(S, jid); if (!h || !r || !j) return "No such jockey";
  const why = jockWhy(S, j, r, h); if (why) return why;
  (h.book = h.book || {})[r.m.date] = j.id; return null;
}
const bookedFor = (S, h, r) => { const id = (h.book || {})[r.m.date]; return id ? jockOf(S, id) : null; };
// retain a jockey: first call on all your horses, for a weekly fee (one at a time)
function retainJockey(S, jid) {
  const J = jocks(S), j = jockOf(S, jid); if (!j) return "No such jockey";
  if (jid == null || J.ret === jid) { J.ret = null; return null; }
  if (j.ret) return `Retained by ${j.ret}`; if (j.lv < 3) return "Not worth a retainer";
  if (R.tier() < j.tier) return "He won't sign for a yard your size yet";
  J.ret = j.id; return null;
}

// ---------------------------------------------------------------- the race engine: every race as the 3D race view runs it
// When the engine has loaded (window.ENGINE: the race view's own engine and course files, loaded by career.html, and
// by the robot test in Node), it runs each race: the rules hand it every runner's figure on the day, it runs the race
// with its own pace, traffic and luck, and the rules settle on its result. The 3D view is then sent exactly the same
// race (the course, the start, the going, the seed and the runners), so the race watched is the race recorded.
// Without the engine (it failed to load), the rules' own roll decides, as before.
const ENG = () => (root.ENGINE && root.ENGINE.courses && root.ENGINE.runRace ? root.ENGINE : null);
// the race engine has more luck in it than the rules' own roll, so the trainer's chances allow for more (see TBRULES.luck)
const ENGINE_LUCK = +(root.ENGINE_LUCK || 1.35);
const useLuck = () => R.luck(ENG() ? ENGINE_LUCK : 1);
// The course each meeting races on in 3D: its own when it has been built (Ascot, York, Newmarket's Rowley Mile and the
// July Course so far), else its stand-in from the calendar (data.js -> courses -> standin, followed until a built one
// turns up: Goodwood runs at Ascot, Epsom at York, Kempton at Sandown and so on to Ascot), else Ascot.
const BUILT = ["ascot", "newmarket", "newmarket-july", "york", "goodwood", "epsom", "sandown", "chester", "doncaster", "newbury"];
// the 3D course for a meeting: its own build, else its generic course (owner, 23 Nov: "any course that hasn't been built
// needs to use a generic course for now"); null if that isn't loaded yet (the page loads it: ENGINE_LOAD, coursesSoon)
function courseKey(m) {
  if (m.course === "Newmarket") return m.date.slice(5) >= "06-20" && m.date.slice(5) <= "08-31" ? "newmarket-july" : "newmarket";
  const k = m.course.toLowerCase().replace(/[^a-z]+/g, "-"); if (BUILT.includes(k)) return k;
  return (D.courses[m.course] && D.courses[m.course].generic) || "gen-park-l-big";
}
function engineCourse(m) { const E = ENG(); if (!E) return null; const k = courseKey(m); return E.courses[k] ? k : null; }
// the courses your next runs need (so the page can load them before race day)
function coursesSoon(S) { const out = new Set(); for (const h of S.horses) for (const [d, rid] of entryList(h)) if (RACES[rid].m.week <= S.week + 1) out.add(courseKey(RACES[rid].m)); return [...out]; }
// the course's start nearest the race's trip (the straight course for a race on the straight, where there is one)
function engineStart(k, r) {
  const V = ENG().courses[k].view.races, want = r.f * 201.168; let best = null, bd = 1e9;
  for (const [key, v] of Object.entries(V)) { if (key.startsWith("_") || key === "long" || key === "mile" && V["1m"]) continue;
    const d = Math.abs(v.distance - want) + ((v.course === "straight") === !!r.straight ? 0 : 60); if (d < bd) { bd = d; best = key; } }
  return best;
}
const STYLE3D = { F: "front", P: "prominent", M: "midfield", H: "holdup" };
const PACE3D = { slow: "slow", even: "even", strong: "fast", fast: "fast" };
// The engine's race for a calendar race, and its decider for the rules. Returns null when the engine can't run it.
// ---------------------------------------------------------------- the talk before the race (owner, 24 Nov: "a pre-race
// conversation with the jockey, tuned around their knowledge of the horse if they've ridden it before, possible race
// tactics, the horse's traits"). The instruction (h.instr[date]: F lead, P track the pace, M midfield, H hold up; none:
// leave it to him) is how he rides in the race: the rules and the race engine run the horse in that style. Asked to ride
// a horse against its nature it costs (about 1.5 lb a step from its own way of running; a keen horse held up or a lazy
// one sent on a little more); left to him he rides it as it likes.
const STY = ["F", "P", "M", "H"];
// RUNNING STYLES THAT FLEX (owner, 24 Nov, the tracker #7: "running styles should flex: some horses are versatile;
// training, or trying something in a race, could unlock it"). Each horse has its own way of racing (h.style) and a
// flexibility: rigid (2 lb a step to ride it another way), adaptable (1.2 lb) or versatile (half a pound). A style it has
// run well in (in the first three, or beaten under three lengths) is learned (h.styles): no cost from then on. Schooling
// at home can teach a versatile or adaptable horse the next style along. A keen horse held up pays a pound more until it
// has learned to settle.
const FLEXW = { rigid: 2, adapt: 1.2, vers: 0.5 }, FLEXN = { rigid: "set in its ways", adapt: "adaptable", vers: "versatile" };
function flexOf(h) { if (!h.flex) { const x = jhash(h.n, "flex"), hot = h.temp === "hot" ? 0.15 : 0; h.flex = x < 0.3 + hot ? "rigid" : x < 0.8 ? "adapt" : "vers"; } return h.flex; }
const styleKnown = (h, st) => st === h.style || (h.styles || []).includes(st);
function instrCost(h, st) { if (!st || styleKnown(h, st)) return 0; let c = FLEXW[flexOf(h)] * Math.abs(STY.indexOf(st) - STY.indexOf(h.style)); if (h.temp === "hot" && st === "H") c += 1; return Math.round(c * 10) / 10; }
// after a run ridden another way: learned if it went well; the jockey says how it went
function styleLesson(S, h, ins, m, btn) {
  if (!ins || styleKnown(h, ins)) return ""; const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), good = m.pos <= 3 || btn < 3;
  const way = { F: "making the running", P: "tracking the pace", M: "in midfield", H: "held up" }[ins];
  h.k.flex = Math.max(h.k.flex || 0, 1);
  if (good) { (h.styles = h.styles || []).push(ins); h.k.flex = 2; return ` ${He} took to it ${way}: ${he} can race that way now.`; }
  return flexOf(h) === "rigid" ? ` ${He} didn't take to being ridden ${way}: ${he}'s set in ${h.sex === "f" ? "her" : "his"} ways.` : ` ${He} wasn't happy ${way} today. Another go might be different.`;
}
// how the race should be run, from the runners' known styles (the jockey's read of the field)
function paceGuess(S, h, r) {
  const f = raceOf(S, r).field, st = f.map((x) => x.st).concat([h.instr && h.instr[r.m.date] || h.style]), n = st.length, fr = st.filter((x) => x === "F").length / n;
  return fr >= 0.28 ? "fast" : fr <= 0.1 ? "slow" : "even";
}
// THE YARD'S PRIVATE WORD (owner, 29 Nov, of a horse that kept running below his ability and was then favourite for the
// hardest race of his career: "he probably wouldn't be favourite, but we would secretly be confident of a good run";
// "tie training, jockey reports etc all together so the narrative makes sense"). The betting goes on the form book (the
// rules' pubFig); your trainer goes on the gallops, his estimate of what the horse can run to now, over today's trip as
// he reads it. Seven pounds or more apart, he says so, to you only.
function stableWord(S, h, r) {
  use(S); const pf = R.pubFig(h); if (pf == null || !h.k) return null;
  const tNow = R.tripAt(h.k.trip ? h.gs.trip : h.trip, h.age, S.prog), today = R.dayAb(h) + R.tripMod(tNow, r.f), d = today - pf, hc = hcapLike(r);
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", st = formStory(S, h);
  if (d >= 7) return { kind: "up", d: Math.round(d), text: `Between ourselves: ${he}'s working at home like a horse rated about ${Math.round(today)}, and the form book has ${him} at about ${Math.round(pf)}${hc && h.or != null ? `, racing off ${h.or}` : ""}.${st && st.main ? ` ${st.main}` : ""} The market goes on the form, so ${he}'ll be a bigger price than ${he} should be. I'm quietly confident of a good run.` };
  if (d <= -7) return { kind: "down", d: Math.round(d), text: `Between ourselves: ${he}'s not working as well as ${his0(h)} form says. I'd not expect too much today.` };
  return null;
}
const his0 = (h) => (h.sex === "f" ? "her" : "his");
// THE FORM STORY: a horse's last five runs against his work at home, and what held each run back that fell short of it
const WHY = { trip: (x) => (x.drag.short ? "the trip was too short" : "the trip was too far"), gr: () => "the ground was wrong", tr: () => "the track didn't suit", green: () => "greenness",
  fresh: () => "not fresh enough (run too soon after the last)", pace: () => "the pace of the race was against", temp: () => "boiled over beforehand", q: () => "missed the break",
  trouble: (x) => `trouble in running (about ${x.lost} length${x.lost === 1 ? "" : "s"} lost)`, none: () => "no clear reason: an off day" };
function formStory(S, h) {
  const runs = (h.rec || []).filter((x) => x.perf != null && x.home != null && x.drag).slice(-5); if (runs.length < 2) return null;
  const below = runs.filter((x) => x.perf <= x.home - 5); if (below.length < 2) return null;
  const tally = {}, egs = {};
  for (const x of below) { let k = null, v = -2; for (const [a, b] of Object.entries(x.drag)) if (a !== "short" && b <= v) { v = b; k = a; }
    if (!k && x.lost >= 1) k = "trouble"; k = k || "none"; const key = k === "trip" ? (x.drag.short ? "tripS" : "tripL") : k; tally[key] = (tally[key] || 0) + 1; egs[key] = x; }
  const order = Object.entries(tally).sort((a, b) => b[1] - a[1]), He = h.sex === "f" ? "She" : "He", he = He.toLowerCase();
  const words = order.map(([k, n]) => `${WHY[k.startsWith("trip") ? "trip" : k](egs[k])}${n > 1 ? ` (${n} runs)` : ""}`);
  const top = order[0][0], fix = { tripS: `Step ${h.sex === "f" ? "her" : "him"} up in trip and ${he} should show it.`, tripL: `Drop ${h.sex === "f" ? "her" : "him"} back in trip and ${he} should show it.`, gr: "Wait for the ground that suits.",
    fresh: "Give more time between runs.", tr: "Pick tracks that suit.", green: "Experience will sort that out.", trouble: "That's racing: the luck should even out.", none: "Sometimes they just don't run their race.", pace: "A truer pace would suit.", temp: "A quieter day, a smaller field, would help.", q: "Ask the jockey to be sharper out of the stalls." }[top] || "";
  const his = h.sex === "f" ? "her" : "his", main = (below.length === runs.length ? `None of ${his} last ${runs.length} runs has shown what ${he} does at home` : `${below.length} of ${his} last ${runs.length} runs fell short of ${his} work at home`) + `: ${words.join("; ")}.`;
  return { n: runs.length, below: below.length, top, words, fix, main };
}
// what the jockey says before the race: what he knows of the horse (from riding it, or from the form book), the race
function preRace(S, h, r) {
  const jk = bookedFor(S, h, r), k = h.k, He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", his = h.sex === "f" ? "her" : "his";
  const rode = jk ? (h.rec || []).filter((x) => x.jockey === jk.n) : [], out = [], pace = paceGuess(S, h, r), g = goingOf(S, r);
  if (!jk) return { rode: 0, lines: ["No jockey booked yet."], pace };
  if (rode.length) { const last = rode[rode.length - 1], lr = RACES[last.rid]; out.push(`I rode ${him} ${rode.length === 1 ? "at " + lr.m.course : rode.length + " times, last at " + lr.m.course}${last.pos === 1 ? ", and won" : `, ${last.pos}${["th", "st", "nd", "rd"][last.pos % 10 > 3 || [11, 12, 13].includes(last.pos % 100) ? 0 : last.pos % 10]}`}.`); }
  else out.push(h.runs ? `I've not sat on ${him}, but I've watched ${his} runs.` : `I've not sat on ${him}, and nobody's seen ${him} on a racecourse yet.`);
  if (k.style) out.push({ F: `${He} likes to be in front, and is happiest making it.`, P: `${He} likes to sit handy, just off the pace.`, M: `${He} likes to be dropped in midfield and brought through.`, H: `${He} wants holding up for one late run.` }[h.style]);
  else out.push(`We'll find out today how ${he} likes to race.`);
  if (k.temp && h.gs.temp === "hot") out.push(`${He}'s keen: I'll need to get ${him} settled early.`); else if (k.temp && h.gs.temp === "calm") out.push(`${He}'s straightforward: does everything you ask.`);
  if (h.k.quirk === 2 && h.quirk === "slowstart") out.push(`${He} can be slow out of the stalls, so don't expect ${him} to lead.`);
  const tNow = R.tripAt(k.trip ? h.gs.trip : h.trip, h.age, S.eng ? S.eng.prog : S.prog), tOff = R.tripOff(tNow, r.f); if (tOff >= 1) out.push(R.fIdx ? `The trip's ${R.fIdx(r.f) < tNow ? "on the short side" : "a bit far"} for ${him}.` : "");
  if (g) { const gi = R.GOINGS.indexOf(g); if (gi >= 0 && k.gr[gi] != null) out.push(k.gr[gi] === 2 ? `${He}'s proven on ${g.toLowerCase()} ground.` : k.gr[gi] === 0 ? `${He} hated ${g.toLowerCase()} ground last time.` : `${He} handles ${g.toLowerCase()} ground.`); }
  // his advice
  let adv = null; if (k.style) { if (pace === "slow" && (h.style === "H" || h.style === "M")) adv = "P"; else if (pace === "fast" && h.style === "F") adv = "P"; }
  // (the pace and how to ride it are the tactics talk now: tactics())
  return { rode: rode.length, lines: out.filter(Boolean), pace, adv, secret: stableWord(S, h, r) };
}
// TACTICS (owner, 1 Dec: "before each race you should deliberate tactics with the jockey and assistant trainer"): both
// read the same race, from what the game really does with a riding order: the pace of the race (a slow one is worth up
// to 3 lb to a front-runner and costs a hold-up horse as much, a fast one the other way round: rules PACE) against the
// cost of riding a horse another way (instrCost). The jockey reads the opposition and likes a tactical move (he counts
// half the cost); the assistant trainer knows the horse, counts it all, and only changes the plan for a clear gain. When
// the pace could go either way (a field near the line between two paces), he says so and keeps to the horse's own way.
const STYW = { F: "make the running", P: "track the pace", M: "settle in midfield", H: "hold him up" };
function tactics(S, h, r) {
  use(S); const race = raceOf(S, r), styles = race.field.map((x) => x.st).concat([h.style]), n = styles.length, fr = styles.filter((x) => x === "F").length / n;
  const pace = fr >= 0.28 ? "fast" : fr <= 0.1 ? "slow" : "even", near = Math.min(Math.abs(fr - 0.28), Math.abs(fr - 0.1)) < 0.5 / n;
  const P = R.PACE[pace], own = h.style, known = !!h.k.style;
  const opts = STY.map((k) => { const edge = known ? P[k] - P[own] : 0, cost = k === own ? 0 : instrCost(h, k); return { k, edge, cost, net: edge - cost }; });
  const best = (w) => { let b = opts.find((o) => o.k === own), bv = 0; for (const o of opts) { const v = o.edge - o.cost * w; if (o.k !== own && v > bv + 0.01) { bv = v; b = o; } } return b; };
  const jo = known ? best(0.5) : null, as = known ? best(1) : null, aso = as && as.k !== own && (near || as.net < 1.5) ? opts.find((o) => o.k === own) : as;
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", his = h.sex === "f" ? "her" : "his";
  const sty = (k) => STYW[k].replace("him", him), STYA = { F: "making the running", P: "tracking the pace", M: "in midfield", H: "held up" }, leaders = race.field.filter((x) => x.st === "F").length;
  const num = (v) => { const x = Math.round(v * 2) / 2; return x === Math.floor(x) ? String(x) : (Math.floor(x) ? Math.floor(x) : "") + "½"; };
  const NUMW = ["No", "Only one", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  const paceW = pace === "fast" ? `${NUMW[Math.min(8, leaders)]} want${leaders === 1 ? "s" : ""} to lead, so they'll go hard up front` : pace === "slow" ? (leaders ? "only one wants to lead, and he won't go fast" : "nothing wants to lead: it could be a crawl") : "there should be an even gallop";
  let jSay, aSay;
  if (!known) { jSay = `Nobody knows yet how ${he} likes to race: I'll ride ${him} as I find ${him}.`; aSay = `We haven't seen ${him} race yet. Let the jockey find out how ${he} goes best.`; }
  else {
    jSay = `${paceW[0].toUpperCase() + paceW.slice(1)}. ` + (jo.k === own ? `That suits ${him} ridden ${his} usual way, ${STYA[own]}.` : `I'd ${sty(jo.k)} today: the pace is worth about ${num(jo.edge)} lb to ${him} that way${jo.cost ? `, even if it's not how ${he} likes to race` : ""}.`);
    const oc = opts.find((o) => o.k === (jo.k === own ? as.k : jo.k));
    if (aso.k !== own) aSay = `${aso.k === jo.k ? "I agree" : `I'd rather ${sty(aso.k)}`}: ${oc.cost && aso.k === jo.k ? `it's not ${his} usual way and it'll cost ${him} about ${num(oc.cost)} lb, but the pace is worth more.` : aso.cost ? `about ${num(aso.net)} lb better than ${his} usual way, all told.` : `${he}'s learned to race that way, so it costs ${him} nothing.`}`;
    else if (jo.k !== own) aSay = near ? `I'd not change ${him}. That field could go either way on pace, and ${he}'s happiest ${STYA[own]}.`
      : `I'd not change ${him}: ${({ F: "making the running", P: "tracking the pace", M: `dropping ${him} into midfield`, H: `holding ${him} up` })[jo.k]} costs ${him} about ${num(oc.cost)} lb, ${oc.edge > oc.cost ? "and the pace gives back only a little more" : oc.edge === oc.cost ? "and the pace only gives that back" : `and the pace gives back only ${num(oc.edge)}`}. ${He}'s best ${STYA[own]}.`;
    else aSay = `Ride ${him} as ${he} likes, ${STYA[own]}.${h.temp === "hot" && h.k.temp ? ` ${He}'s keen: don't fight ${him}, let ${him} settle.` : ""}`;
  }
  return { pace, near, opts, jock: jo ? jo.k : null, ast: aso ? aso.k : null, own, known, jSay, aSay, agreed: !known || jo.k === aso.k };
}
function setInstr(S, hid, rid, st) { const h = horse(S, hid), r = RACES[rid]; if (!h || !r) return; h.instr = h.instr || {}; if (st) h.instr[r.m.date] = st; else delete h.instr[r.m.date]; }
function engineFor(S, r, race, jx) {
  const E = ENG(), k = E && engineCourse(r.m); if (!k) return null;
  const C = E.courses[k], key = engineStart(k, r), V = C.view.races[key], H = C.data.settings.horse;
  if (race.field.length + 1 > C.data.stalls.maxRunners) return null;
  const f = V.distance / 201.168; let rung = 0; H.TRIP_LADDER_FURLONGS.forEach((x, i) => { if (Math.abs(x - f) < Math.abs(H.TRIP_LADDER_FURLONGS[rung] - f)) rung = i; });
  const going = r.m.aw ? "Good" : (goingOf(S, r) || "Good"), hc = race.cap != null;
  const spec = { file: k, key, label: V.label, going, handicap: hc, seed: Math.floor(R.rnd() * 2147483647), draw: null, runners: null, events: null };
  return { spec, decide(run) {
    // the draw: stalls in a seeded random order (spec.draw[stall] = the runner's place in `run`)
    const draw = run.map((x, i) => i); for (let i = draw.length - 1; i > 0; i--) { const j = Math.floor(R.rnd() * (i + 1)); [draw[i], draw[j]] = [draw[j], draw[i]]; }
    const card = draw.map((i) => { const x = run[i], o = { name: x.n, rating: Math.round(x.mean * 10) / 10, style: STYLE3D[x.st] || "midfield", flex: x.you ? ({ rigid: "set", adapt: "adaptable", vers: "versatile" }[flexOf(horse(S, x.hid))] || "adaptable") : "adaptable",
      temperament: x.you && horse(S, x.hid).temp === "hot" ? "keen" : "calm", trip: [H.TRIP_LADDER[rung], H.TRIP_LADDER[rung]] }; if (hc) o.mark = x.or;
      if (x.you && jx) o.jockey = jx.lv;                          // (his pounds are already in the rules' figure: h.jx)
      return o; });
    const { result } = E.runRace({ course: V.course, distance: V.distance, start: V.start, going, seed: spec.seed, handicap: hc }, card, C.data, { timeline: false });
    const out = run.map(() => null); for (const p of result.placed) out[draw[p.runner]] = { pos: p.place, btn: p.behind, form: p.form };
    spec.draw = draw; spec.runners = card; spec.events = result.events.filter((e) => run[draw[e.runner]] && run[draw[e.runner]].you).map((e) => ({ kind: e.kind, toGo: e.toGo, lengths: e.lengths }));
    return { pace: PACE3D[result.pace.run] || "even", out };
  } };
}
// ---------------------------------------------------------------- the jockey's word after a run (owner, 22 Nov: "a jockey
// note feeding back how the horse ran, with a particular focus on distance, development etc"). Written from what the
// rider would feel: the trip first, then how far on the horse is in its development, then the ground and the race.
// It uses the horse's true make-up, as a good jockey's feel would; the rules have just told you the same about the trip.
function jockeyNote(S, h, r, race, m, me, res, craft0, evs) {
  const He = h.sex === "f" ? "She" : "He", he = He.toLowerCase(), him = h.sex === "f" ? "her" : "him", his = h.sex === "f" ? "her" : "his";
  let seed = (h.id * 7919 + h.runs * 131 + r.id) >>> 0; const one = (a) => a[(seed = (seed * 1103515245 + 12345) >>> 0) % a.length];
  const tNow = R.tripAt(h.trip, h.age, S.prog), off = R.tripOff(tNow, r.f), short = R.fIdx(r.f) < tNow, best = R.tripLabel(Math.round(tNow)), won = m.pos === 1, btn = me.btn;
  const mg = won ? (res.run[1] ? res.run[1].btn : 9) : btn, close = won || btn < 1.5, up = m.orNew != null && m.orOld != null ? m.orNew - m.orOld : 0, out = [];
  // the trip, always first
  if (off === 0) out.push(won ? one([`${He} stayed every yard of the ${r.dist}. That's ${his} trip.`, `${r.dist} is ${his} trip: ${he} was strongest at the finish.`, `Spot on at ${r.dist}. ${He} saw it out well.`])
    : close ? one([`The ${r.dist} suits ${him}: ${he} was going on at the finish.`, `${r.dist} is right for ${him}. ${He} kept on all the way to the line.`])
    : one([`The trip was fine. ${r.dist} is about right for ${him}.`, `No problem with the ${r.dist}. ${He} just wasn't quick enough today.`, `${r.dist} is ${his} distance. The others were better on the day.`]));
  else if (short) out.push(off >= 2 ? one([`${He} was outpaced from halfway. ${r.dist} is far too sharp: ${he} wants ${best}.`, `Never going the pace. ${He}'s crying out for ${best}.`])
    : one([`${He} couldn't go the early pace and was only staying on at the end. Step ${him} up to ${best}.`, `Taken off ${his} feet early, then ran on. ${best} will suit ${him} better.`]));
  else out.push(off >= 2 ? one([`${He} didn't get home. Emptied two furlongs out: ${r.dist} is much too far, drop ${him} back to ${best}.`, `${He} didn't stay. ${best} is ${his} trip, not ${r.dist}.`])
    : one([`${He} travelled well but didn't quite see it out. I'd come back to ${best}.`, `Went well for a long way, then the trip found ${him} out. ${best} is ideal.`]));
  // how the race went
  if (won && mg >= 3) out.push(one([`Won with plenty in hand.`, `Hard held. ${He}'s better than this grade.`, `Never came off the bridle.`]));
  else if (won && mg < 0.5) out.push(one([`All out, but ${he} dug in when it mattered.`, `${He} found plenty when headed.`]));
  else if (!won && close) out.push(one([`Ran a big race. Just touched off.`, `Every chance, and just beaten. ${He}'ll win one.`]));
  else if (!won && btn > 8) out.push(one([`Never travelling.`, `Found nothing when I asked ${him}.`, `Struggling a long way out.`]));
  else if (res.pace === "slow" && h.style === "H") out.push(`They went no gallop, and from the back I'd no chance. Ride ${him} handier, or find a race with more pace.`);
  else if ((res.pace === "fast" || res.pace === "strong") && h.style === "F") out.push(`They took each other on in front and went too hard. ${He} paid for it late.`);
  // development, when there's something to say
  if (craft0 === 0) out.push(h.age === 2 ? one([`Very green first time. ${He} will learn a lot from that.`, `${He} didn't know what was happening early on. That will have taught ${him} plenty.`]) : `Green. ${He}'ll be better for the experience.`);
  else if (craft0 === 1) out.push(one([`Still learning the job. ${He}'ll come on for this.`, `Getting the hang of it. There's more to come.`]));
  else if (up >= 4) out.push(one([`${He}'s improving fast.`, `${He} feels a better horse every time.`]));
  else if (h.mat === "l" && h.age <= 3 && seed % 3 === 0) out.push(`${He} still feels a big, backward type. There's more to come as ${he} strengthens.`);
  else if (h.mat === "e" && h.age >= 4 && up <= 0 && seed % 3 === 0) out.push(`${He} feels the finished article. I don't think there's much improvement left in ${him}.`);
  // the ground, if it mattered, and any trouble in running
  if (race.g != null) { const gm = R.groundMod(h.gr, race.g); if (gm > 0 && (race.g <= 1 || race.g === 4)) out.push(`Loved the ground.`); else if (gm < 0) out.push(`${He} couldn't let ${himself(h)} down on that ${R.GOINGS[race.g].toLowerCase()} ground.`); }
  for (const e of evs || []) { if (e.kind === "missed the break") { out.push(`${He} missed the break, which didn't help.`); break; } if (e.kind === "short of room" && e.lengths >= 1) { out.push(m && m.pos > 3 && me && me.btn >= 5 ? `Got shut in late, but we were beaten by then.` : roomCost(e) >= 2 ? `Got shut in at a vital stage: it cost us a couple of lengths.` : `Got a bit shut in, which cost us a length or so.`); break; } }
  return out.slice(0, 3).join(" ");
}
const himself = (h) => (h.sex === "f" ? "herself" : "himself");
// Form figures as racing writes them (owner, 22 Nov): one figure a run, latest on the right, 0 for tenth or worse, and a
// dash between seasons (calendar years, as the racing papers do): "0124-637". The last `n` figures.
function formFigs(h, n) {
  const hist = h.hist || [], extra = Math.max(0, (h.form || []).length - hist.length), parts = [];
  let cur = null, buf = "";
  if (extra) buf = h.form.slice(0, extra).map((p) => (p > 9 ? 0 : p)).join("");
  for (const x of hist) { const f = x.pos > 9 ? 0 : x.pos; if (cur != null && x.s !== cur) { parts.push(buf); buf = ""; } cur = x.s; buf += f; }
  if (buf) parts.push(buf);
  let str = parts.filter(Boolean).join("-");
  if (n && str.replace(/-/g, "").length > n) { let k = 0, i = str.length; while (i > 0 && k < n) { i--; if (str[i] !== "-") k++; } str = str.slice(i).replace(/^-/, ""); }
  return str;
}
// what the 3D race showed about your runner, in the trainer's words (added to his debrief)
// (owner, 29-30 Nov: "still getting these comments, losing 9 lengths, 11 lengths"): the race's figure for a spell short
// of room is the speed the horse wanted and couldn't use. A horse held up saves its energy and runs on once clear, so
// that figure is several times what the trouble really cost (measured over 7,000 runners, about one length in thirty).
// What the rider says is what it cost: a length or so, a couple of lengths at most, and nothing for a horse already beaten.
const roomCost = (e) => (e.lengths >= 4 ? 2 : e.lengths >= 2 ? 1 : 0.5);
const fromHome = (toGo) => (toGo >= 300 ? `${Math.round(toGo / 201.168)}f out` : toGo >= 120 ? "a furlong out" : "close home");
function eventWords(h, evs, m) {
  const He = h.sex === "f" ? "She" : "He", out = [], beaten = m && m.pos > 3 && (m.btn || 0) >= 5;
  for (const e of evs || []) {
    if (e.kind === "missed the break") out.push(`${He} missed the break.`);
    if (e.kind === "short of room" && e.lengths >= 1) { const c = roomCost(e), w = fromHome(e.toGo || 0);
      out.push(beaten ? `${He} was short of room ${w}, but ${he0(h)} was held by then: it made little difference.` : `${He} was short of room ${w}${c >= 2 ? " and it cost a couple of lengths" : c >= 1 ? " and it cost about a length" : ", which cost a little"}.`); }
  }
  return out.join(" ");
}
const he0 = (h) => (h.sex === "f" ? "she" : "he");

// ---------------------------------------------------------------- race day
function runners(S) { return S.horses.flatMap((h) => entriesIn(h, S.week).map(([d, rid]) => ({ h, r: RACES[rid] }))).sort((a, b) => (a.r.m.date + a.r.time).localeCompare(b.r.m.date + b.r.time)); }
// today's runners (and, to be safe, any whose day has gone by without them running)
const todayRunners = (S) => runners(S).filter((x) => x.r.m.date <= S.day);
// ---------------------------------------------------------------- the days
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const lastDay = (S) => S.day >= weekInfo(S.week).b;
// The next day worth stopping on: one of your runners' race days this week (after today), else the week's end
function nextMoment(S) {
  const r = runners(S).find((x) => x.r.m.date > S.day);
  return r ? { day: r.r.m.date, why: "race", h: r.h, r: r.r } : { day: weekInfo(S.week).b, why: "end" };
}
// After race day has been watched: its results go into the week's book, and today is done
function finishDay(S) { if (S.rd) { S.wk.res.push(...S.rd.res); S.rd = null; } S.raced = S.day; }
// One day on. Today's runners race first (the screens open race day); on the last day the week ends and its report
// comes back. Returns { race } | { day } | { week: report }.
function nextDay(S) {
  if (S.rd) return { race: true };
  if (todayRunners(S).length) return { race: true };
  if (lastDay(S)) return { week: endWeek(S) };
  S.day = addDays(S.day, 1); return { day: S.day };
}
// On to the next moment that matters: your next race day this week, or the week's end (and its report)
function skip(S) {
  if (S.rd || todayRunners(S).length) return { race: true };
  const n = nextMoment(S);
  if (n.why === "race") { S.day = n.day; return { day: S.day, to: n }; }
  S.day = n.day; return { week: endWeek(S) };
}
// "Go racing": every race with a runner of yours is run by the rules there and then, and all of it is kept in the save
// (S.rd), so the screens can show the races one at a time and a reload can't run one again. The week has not moved on
// yet: endWeek does that, once the day has been watched.
function goRacing(S) {
  use(S); const run = todayRunners(S), rd = { yr: S.yr, week: S.week, i: 0, cash0: S.cash, rep0: S.rep, res: [] };
  for (const { h, r } of run) {
    delete h.entries[r.m.date]; h.ranOn = { yr: S.yr, day: r.m.date };
    const why = whyNot(S, h, r); if (why) { pay(S, "Entry fees", `${h.n} could not run: ${r.name} (fee back)`, entryFee(r), h.id); if (travelOf(r)) pay(S, "Travel", `${h.n} stays at home: ${r.name} (travel back)`, travelOf(r), h.id); continue; }
    const n0 = S.ledger.length, what = `${r.name}, ${r.m.course}`;
    let jk = bookedFor(S, h, r); if (!jk || jockWhy(S, jk, r, h)) jk = autoBook(S, h, r);
    const jx = jk ? { lv: jk.lv, adj: jockAdj(S, jk, r, h) } : null;
    useLuck(); const race = raceOf(S, r), eng = engineFor(S, r, race, jx), craft0 = h.craft, or0 = h.or, gIdx = race.g;
    const ins = h.instr && h.instr[r.m.date], own = h.style; if (h.instr) delete h.instr[r.m.date];
    h.jx = (jx ? jx.adj : 0) + (fac(S).hill ? 1 : 0) + weightOf(S, r, h, true).adj - instrCost(h, ins); if (ins) h.style = ins;
    const secret = stableWord(S, h, r);
    let res; try { res = R.runRace(weighed(S, r, race), [h], eng ? { decide: eng.decide } : undefined); } finally { delete h.jx; h.style = own; } const m = res.mine[0];
    if (ins && m.rev) for (const x of m.rev) if (x[0] === "Style") x[1] = R.LAB.style[own];   // (what the run showed is its own way of racing)
    { const me0 = res.run.find((y) => y.you) || {}, ls = styleLesson(S, h, ins, m, m.pos === 1 ? 0 : me0.btn || 0); if (ls && !m.inj) m.say += ls; }
    if (eng) { res.view = eng.spec; const w = eventWords(h, eng.spec.events, { pos: m.pos, btn: m.pos === 1 ? 0 : (res.run.find((y) => y.you) || {}).btn }); if (w && !m.inj) m.say += " " + w; }
    if (secret) { m.secret = secret; if (!m.inj && secret.kind === "up") m.say += m.pos <= 2 ? ` That's what ${h.sex === "f" ? "she" : "he"}'s been showing us at home.` : m.pos > 4 ? ` I can't explain that: ${h.sex === "f" ? "she" : "he"} works much better than this at home.` : ""; }
    // the jockey's word, and the run kept in the horse's record and the yard's results
    const me = res.run.find((y) => y.you), jock = jockeyNote(S, h, r, race, m, me, res, craft0, eng && eng.spec.events);
    if (jk) { const J = jocks(S), by = J.by[h.id] = J.by[h.id] || {}, t = (jk.s[S.yr] = jk.s[S.yr] || [0, 0]); by[jk.id] = (by[jk.id] || 0) + 1; jk.rides++; jk.mine++; t[0]++; if (m.pos === 1) { jk.wins++; jk.myWins++; t[1]++; }
      const share = Math.round((m.pos === 1 ? 0.08 : m.pos <= 4 ? 0.04 : 0) * m.prize), fee = J.ret === jk.id ? 0 : JFEE[jk.lv];   // (your retained jockey: no riding fee, the retainer covers it)
      if (fee + share) pay(S, "Jockeys", `${jk.n} rode ${h.n}: ${fee ? "fee " + money(fee) : "retained"}${share ? ` and ${money(share)} of the prize` : ""}`, -(fee + share), h.id); }
    if (h.book) delete h.book[r.m.date];
    const run1 = { jockey: jk ? jk.n : "", yr: S.yr, s: S.season, day: r.m.date, rid: r.id, hid: h.id, name: h.n, pos: m.pos, of: res.run.length, btn: m.pos === 1 ? -(res.run[1] ? res.run[1].btn : 0) : me.btn,
      going: r.m.aw ? "Standard" : (goingOf(S, r) || ""), or0, or1: m.orNew, prize: m.prize, odds: me.od, jock, say: m.say, winner: res.run[0].you ? null : res.run[0].n,
      perf: m.perf, home: m.home, drag: m.drag, lost: eng ? (eng.spec.events || []).filter((e) => e.kind === "short of room" && e.lengths >= 1).reduce((a, e) => a + roomCost(e), 0) : 0, secret: secret ? secret.kind : "" };
    (h.rec = h.rec || []).push(run1); (S.results = S.results || []).unshift(run1); if (S.results.length > 500) S.results.length = 500;
    // a long flight home takes something out of a horse (racing abroad, step 9)
    { const ab = abroadOf(r); if (ab && ab.long) { h.fresh = Math.max(10, h.fresh - 15); m.say += ` The long trip home will take a week or two out of ${h.sex === "f" ? "her" : "him"}.`; } }
    res.jock = jock; res.jockey = jk ? jk.n : "";
    for (let i = n0; i < S.ledger.length; i++) if (S.ledger[i].cat === "Prize money") S.ledger[i].text = `${h.n}: ${m.pos === 1 ? "won" : ORD[m.pos] + " in"} the ${what}`;
    // reputation by the hub's own table (the rules have just given theirs: swap it)
    const base = REP[r.type] || REPCLS[r.cls] || 2, rep = m.pos === 1 ? base : m.pos === 2 ? Math.round(base * 0.4) : m.pos === 3 ? Math.round(base * 0.2) : 0;
    S.rep += rep - m.rep; S.ss.rep += rep - m.rep; m.rep = rep;
    S.year.runs++; S.stats.runs++; if (r.m.aw) h.aw++;
    if (m.pos === 1) { S.year.wins++; S.stats.wins++; } else if (m.pos <= 3) S.year.places++;
    if (m.pos === 1 && REP[r.type]) S.trophies.unshift({ s: S.yr, w: S.week, race: r.name, course: r.m.course, type: r.type, horse: h.n, prize: m.prize });
    const hub = res.hub = { rid: r.id, hid: h.id, name: h.n, going: r.m.aw ? "Standard" : goingOf(S, r) }, first = res.run[0];
    if (!first.you && first.star) starWon(S, first.n, r);
    if (!first.you) { const o = S.rivals[first.s]; if (o) { o.pts += Math.round(base * 0.5); const tw = trainerOf(S, first); hub.winner = { horse: first.n, owner: o.name, pic: o.pic, trainer: tw.n };
      const a = (tw.s[S.yr] = tw.s[S.yr] || [0, 0, 0]); a[1]++; a[2] += r.prize; } }
    for (const y of res.run) if (!y.you) { const ty = trainerOf(S, y), a = (ty.s[S.yr] = ty.s[S.yr] || [0, 0, 0]); a[0]++; }
    if (m.inj) news(S, "vet", `${h.n} is on the easy list`, m.say, "stables", h.id);
    // a seller's winner goes to auction, and any claimer runner can be claimed: a horse worth more than the price usually goes
    if (isClaim(r) && (r.type === "Claimer" || m.pos === 1)) { const cp = claimPrice(r), v = R.valueOf(h);
      if (rnd(S) < clamp(0.1 + (v / cp - 0.8) * 0.9, 0.04, 0.95)) { const to = pick(S, S.rivals.filter((x) => x.tier >= 3)).name;
        for (const w of Object.keys(h.entries)) withdraw(S, h.id, w);
        S.horses = S.horses.filter((x) => x !== h); pay(S, "Horses sold", `${h.n} ${r.type === "Seller" ? "sold at the auction after the seller" : "claimed by another yard"}`, cp);
        hub.claimed = cp; hub.to = to; hub.how = r.type === "Seller" ? `Sold at the auction afterwards to ${to} for ${money(cp)}.` : `Claimed out of the race by ${to} for ${money(cp)}.`;
        news(S, "sale", `${h.n} has left the yard`, hub.how + " In sellers and claimers every runner is for sale at the set price.", "stables"); } }
    rd.res.push(res);
  }
  S.rd = rd.res.length ? rd : null; return S.rd;
}

// ---------------------------------------------------------------- gallops, the sales, selling, the stud
// one gallop a horse a week, from the week's allowance: 'work' (learn about it), 'school' (teach it) or 'easy' (freshen it)
function gallop(S, hid, kind) {
  use(S); const h = horse(S, hid); if (!h || h.galloped || h.inj > 0 || S.gallops >= R.T().gal) return null;
  const out = R.gallop(h, kind); if (!out) return null;
  S.gallops++; h.galloped = true; return { h, text: out.text.replace("An easy fortnight", "An easy week"), rev: out.rev };
}
// The assistant trainer works the string at the end of each week. Each horse gets what it needs: a tired one an easy
// week, a horse that has raced this week a quiet one, and the rest a serious piece of work once a fortnight (the
// rules' pace of finding horses out: "1 a week at tiers 1 and 2, or horses are found out twice as fast") with schooling
// in between for the green ones. His report on each horse (health, fitness, anything notable on the gallops) is kept
// in S.report and comes in at Warren Hill. (Facilities, step 6, will make training better.)
function autoTrain(S) {
  use(S); const ran = new Set(S.wk.res.map((x) => x.hub.hid)), out = [];
  S.wn = (S.wn || 0) + 1;
  for (const h of S.horses) {
    const row = { hid: h.id, name: h.n, kind: "quiet", text: "", rev: [] };
    if (h.inj > 0) row.kind = "box";
    else if (ran.has(h.id)) row.kind = "ran";
    else if (h.fresh < 60) row.kind = "easy";
    else if (S.wn - (h.lw || -9) >= (fac(S).aw ? 1 : 2)) row.kind = "work";
    else if (h.craft < 3 || (h.quirk === "slowstart" && h.k.quirk === 2)) row.kind = "school";
    if (row.kind === "work" || row.kind === "school" || row.kind === "easy") {
      const pe0 = h.k.pe, pw0 = h.k.pw, g = R.gallop(h, row.kind);
      if (g) { row.text = g.text.replace("An easy fortnight", "An easy week"); row.rev = g.rev; if (row.kind === "work") h.lw = S.wn;
        // (owner, 29 Nov: "the training reports tell us very little, usually random words not related to the horses"): what
        // the work showed about this horse, in figures the trainer stands by
        if (row.kind === "work") { const lo = Math.round(h.k.pe + R.SUIT - h.k.pw * 0.6), hi = Math.round(h.k.pe + R.SUIT + h.k.pw * 0.6), d = h.k.pe - pe0;
          row.text += ` ${d >= 2 ? "Better than I thought" : d <= -2 ? "Not quite what I'd hoped" : "About what I expected"}: I'd put ${h.sex === "f" ? "her" : "him"} at ${lo}–${hi} in time${pw0 - h.k.pw >= 1 ? ", and I'm surer of it now" : ""}.`; } }
      else row.kind = "quiet";
    }
    // practice stalls: the green ones are schooled as well, every week they're in the yard
    if (fac(S).stalls && !["ran", "box", "school"].includes(row.kind) && (h.craft < 3 || (h.quirk === "slowstart" && h.k.quirk === 2))) { const g = R.gallop(h, "school"); if (g) { row.text = (row.text ? row.text + " " : "") + g.text; row.rev = row.rev.concat(g.rev); } }
    const He = h.sex === "f" ? "She" : "He", last = h.hist && h.hist[h.hist.length - 1];
    if (row.kind === "ran" && last) row.text = row.text || `${last.pos === 1 ? "Won" : last.pos <= 3 ? `Ran a good race to finish ${last.pos}${["", "st", "nd", "rd"][last.pos]}` : `Finished ${last.pos}${last.pos <= 3 ? "" : "th"} of ${last.of}`} in the ${last.n}. ${He} came out of it ${h.fresh >= 60 ? "well" : "tired, as you'd expect"}.`;
    if (row.kind === "quiet" && !row.text) row.text = h.fresh >= 75 ? `Steady canters to keep ${h.sex === "f" ? "her" : "him"} ticking over: fit and ready to run.` : `Steady canters while ${h.sex === "f" ? "she" : "he"} gets over ${h.sex === "f" ? "her" : "his"} last run.`;
    // and what next: the race ahead, or when he could run
    const nx = nextEntry(S, h);
    row.plan = h.inj > 0 ? "" : nx ? `Next: ${nx.name}, ${nx.m.course}, ${fmtDay(nx.m.date, S.yr)}.` : h.fresh >= 75 ? "No race entered: ready to run now." : "";
    out.push(row);
  }
  return out;
}
// the report's words on health and fitness, once the week's rest has been taken
function fitWords(h) {
  if (h.inj > 0) return { health: `On the easy list: back in about ${h.inj} week${h.inj > 1 ? "s" : ""}.`, fit: "Resting in the box.", ok: false };
  const f = h.fresh;
  return { health: "Sound.", fit: f >= 90 ? "Fit and well. Ready to run." : f >= 75 ? "Fit. Ready to run." : f >= 50 ? "A bit flat after racing. Another week off would help." : "Tired. Needs a rest before running again.", ok: f >= 75 };
}
const boxesFree = (S) => { use(S); return R.boxesFree(); };
const paddocksFree = (S) => { use(S); return R.T().pad - S.mares.length; };
const youngRoom = (S) => { use(S); return R.T().pad * 2 + 2 - S.young.length; };
const lotOf = (S, id) => S.sale && S.sale.lots.find((l) => l.id === id);
const lotName = (l) => (l.m ? l.m.n : l.h.n);
// A bid at the sales (the rules' auction: a rival may bid again). Horses to race need a box; yearlings and foals go
// to the stud until they are two, so they need room there instead.
function bid(S, lotId) {
  use(S); const l = lotOf(S, lotId); if (!l || l.done) return null;
  if (S.sale.reserve && R.nextBid(l) > S.cash - S.sale.reserve) return "reserve";
  const toStud = l.kind === "yearling" || l.kind === "foal"; if (toStud && youngRoom(S) <= 0) return "full";
  const yard = S.horses; if (toStud) S.horses = [];              // (so the rules' "is there a box?" does not apply to one bound for the stud)
  let r; try { r = noted({ cat: "Horses bought", text: `${lotName(l)}${l.m ? ", a broodmare" : l.h.age ? `, ${l.h.age}yo ${SEXN[l.h.sex]} by ${l.h.sire}` : `, a foal by ${l.h.sire}`} (${S.sale.name})`, hid: l.h ? l.h.id : 0 }, () => R.bid(l)); }
  finally { if (toStud) { const got = S.horses; S.horses = yard; S.young.push(...got); } }
  if (r === "won" && l.h) { extras(S, l.h, { fromSale: l.kind !== "hit" }); pastRuns(S, l.h); if (toStud) l.h.stage = l.kind; if (l.read) l.h.read = l.read;
    const a = agentOf(S); if (a) { R.evid(l.h, a.learn); pay(S, "Sales", `${a.n}'s commission on ${l.h.n} (${Math.round(a.com * 100)}%)`, -Math.round(l.price * a.com)); } }
  return r;
}
function pass(S, lotId) { use(S); const l = lotOf(S, lotId); if (l) R.pass(l); }
const valueOf = (S, h) => { use(S); return R.valueOf(h); };
const youngValue = (S, y) => { use(S); return R.nice(R.yearlingValue(y) * (y.stage === "foal" ? 0.6 : 1)); };
function sell(S, hid) {
  use(S); const h = horse(S, hid);
  if (h) { for (const w of Object.keys(h.entries)) withdraw(S, hid, w); return noted({ text: `${h.n} sold` }, () => R.sell(hid)); }
  const j = S.young.findIndex((y) => y.id === hid); if (j < 0) return 0;
  const y = S.young[j], v = youngValue(S, y); S.young.splice(j, 1); pay(S, "Horses sold", `${y.n} sold from the stud`, v); return v;
}
// a filly to your paddocks; a colt who has won a Group race to stand as a stallion (a payment, and free covers for your mares)
function retire(S, hid) {
  use(S); const h = horse(S, hid); if (!h) return false;
  const ent = Object.keys(h.entries); if (!R.retire(hid)) return false;
  for (const w of ent) pay(S, "Entry fees", `${h.n} withdrawn: ${RACES[h.entries[w]].name} (fee back)`, entryFee(RACES[h.entries[w]]));
  if (h.sex === "f") { const m = S.mares[S.mares.length - 1]; m.inFoal = null; news(S, "stud", `${h.n} retires to the stud`, `She joins your broodmares as a ${m.stars}-star mare.`, "stud"); }
  else news(S, "stud", `${h.n} retires to stand as a stallion`, `He covers your own mares free, and outside breeders send theirs, until he is pensioned at about 22.`, "stud");
  return true;
}
// Retire from racing to a new home (any horse; a mare or a colt good enough for stud can go to the stud instead)
function retireHome(S, hid, auto) {
  use(S); const h = horse(S, hid); if (!h) return false;
  for (const w of Object.keys(h.entries || {})) withdraw(S, hid, w);
  if (h.wins >= 4 || h.peak >= 95 || (h.big || []).length) S.hof.push({ n: h.n, peak: h.peak, wins: h.wins, runs: h.runs, earn: h.earn, big: (h.big || []).slice(0, 8), how: "Retired", s: S.season });
  S.horses = S.horses.filter((x) => x !== h);
  if (!auto) news(S, "note", `${h.n} retires from racing`, `${h.wins} win${h.wins === 1 ? "" : "s"} from ${h.runs} run${h.runs === 1 ? "" : "s"}. Off to a new life with a riding home.`, "stables");
  return true;
}
// the covering season: late winter to the end of May. The foal arrives the next spring, is a yearling the January after and comes into training at two.
const coveringOpen = (S) => S.week <= 10 || S.week >= 37;
// (owner, 30 Nov, of the struggle to breed while racing: "not a bad idea") in your first two seasons your first owner pays
// for one covering a year, to a stallion standing at up to £30,000
const FREE_COVER = 30000;
const freeCover = (S, s) => S.yr <= 2 && !(S.freeCov || {})[S.yr] && !s.own && s.fee <= FREE_COVER;
function cover(S, mid, sireName) {
  use(S); const m = S.mares.find((x) => x.id === mid), s = R.sireOf(sireName); if (!m || !s) return "No such mating";
  if (m.inFoal) return "Already in foal"; if (!coveringOpen(S)) return "The covering season is over";
  if (!R.sires().includes(s)) return "His book is closed to you for now";
  const why = R.pairProblem(s, m); if (why) return why;                 // the live game's rule: a mare at most a star above him; some pairings barred
  if (freeCover(S, s)) { (S.freeCov = S.freeCov || {})[S.yr] = 1; news(S, "stud", `${m.n} covered by ${s.n}`, `Your first owner pays the ${money(s.fee)} fee: his one covering for you this year${S.yr < 2 ? ", and there's another next year" : ""}.`, "stud"); }
  else if (!noted({ cat: "Stud fees", text: `${m.n} covered by ${s.n}` }, () => R.setCover(mid, s.n))) return "Not enough in the bank";
  m.cover = null; m.inFoal = { sire: s.n, due: S.yr + (S.week >= 37 ? 2 : 1) }; return null;   // (kept out of the rules' own new-year foaling: the hub foals its mares in the spring)
}
function moveToYard(S, hid) { use(S); const j = S.young.findIndex((h) => h.id === hid); if (j < 0 || R.boxesFree() <= 0) return false; S.young[j].read = firstRead(S.young[j]); const h = S.young.splice(j, 1)[0]; delete h.stage; h.fresh = 100; h.joined = [S.yr, S.week]; S.horses.push(h); return true; }

// ---------------------------------------------------------------- what needs doing, and moving on a week
// The month's bill: the yard's fees for each horse, the stud's keep, the facilities' upkeep and your jockey's retainer
function monthlyBill(S) {
  const rows = [["Training fees", S.horses.length, COST.training], ["Broodmares' keep", S.mares.length, COST.mare], ["Foals and yearlings", S.young.length, COST.young]].filter((r) => r[1]);
  for (const [k, f] of Object.entries(FAC)) { const n = fac(S)[k] || 0; if (n) rows.push([`Upkeep: ${f.n.replace(/^An? /, "").toLowerCase()}`, n, f.up]); }
  const rj = S.jk && S.jk.ret && jockOf(S, S.jk.ret); if (rj) rows.push([`Retainer: ${rj.n}`, 1, JRET[rj.lv]]);
  return { rows: rows.map(([t, n, each]) => ({ t, n, each, amt: n * each })), total: rows.reduce((a, r) => a + r[1] * r[2], 0) };
}
const C_MONTH = (S) => dateOf(S.day, S.yr).toLocaleString("en-GB", { month: "long", timeZone: "UTC" });
const monthKey = (S) => dateOf(S.day || weekInfo(S.week).a, S.yr).toISOString().slice(0, 7);
// DECLARATIONS (owner, 24 Nov, the tracker #9: "a declarations step: see the shape of the race and confirm the entry,
// with a deeper look at the chance: ground, competition, pace"; #6: "jockey conversations before the race, not in the
// preview: discuss tactics with the race set-up"): on declaration day (two days before the race, as British racing
// declares at 10am two days out) each of your entries comes up: the field as it will be, the going, the pace, your
// trainer's word and the jockey's, and you declare him to run or take him out. Left alone, the trainer declares.
function declsDue(S) { use(S); const out = []; if (!S.day) return out;
  for (const h of S.horses) for (const [d, rid] of entryList(h)) { const r = RACES[rid]; if (!r || r.m.week < S.week) continue; const gap = dayNo(d) - dayNo(S.day);
    if (gap === DECL && !(S.decl || {})[S.yr + "|" + h.id + "|" + d]) out.push({ h, r }); }
  return out; }
function declare(S, hid, date) { S.decl = S.decl || {}; S.decl[S.yr + "|" + hid + "|" + date] = 1;
  const keep = Object.keys(S.decl).filter((k) => +k.split("|")[0] >= S.yr - 1); if (keep.length < Object.keys(S.decl).length) { const n = {}; for (const k of keep) n[k] = 1; S.decl = n; } }
// COURSES THAT SUIT (owner, the tracker #11: "note which course types suit or don't, and tie it into the race
// recommendations"): the three kinds of track, as your trainer reads the horse's build, with its record on each and how
// much it has got used to them (a horse learns a kind of track: the cost shrinks by a third a run, to a third of it)
const CT_EG = { g: ["Newmarket", "York", "Doncaster", "Newbury"], s: ["Chester", "Catterick", "Wolverhampton", "Kempton"], u: ["Epsom", "Goodwood", "Brighton", "Beverley"] };
function courseSuit(S, h) { use(S); const b = h.k && h.k.build >= 1 && h.gs ? h.gs.build : null, He = h.sex === "f" ? "She" : "He";
  return ["g", "s", "u"].map((ty) => { const mod = b ? R.trackMod(b, ty, (h.prof || {})[ty] || 0) : null, raw = b ? R.trackMod(b, ty, 0) : null, exp = (h.prof || {})[ty] || 0;
    const runs = (h.rec || []).filter((x) => RACES[x.rid] && R.ctype(RACES[x.rid].m.course) === ty), w = runs.filter((x) => x.pos === 1).length, pl = runs.filter((x) => x.pos <= 3).length;
    const v = mod == null ? (runs.length >= 2 ? (pl / runs.length >= 0.5 ? "y" : "q") : "q") : mod > 0 ? "y" : mod === 0 ? "f" : mod > -3 ? "m" : "n";
    const text = mod == null ? (runs.length ? "Your trainer doesn't know his build yet: the record so far is all there is." : "Not known yet: the build shows on the gallops, the record on the track.")
      : mod > 0 ? `Suits ${h.sex === "f" ? "her" : "him"}: about ${mod} lb better on these.` : mod === 0 && raw === 0 ? "No problem either way." : mod === 0 ? `${He}'s got used to them: no cost now.`
      : `Costs about ${Math.round(-mod)} lb${exp ? `, less than at first: ${h.sex === "f" ? "she" : "he"}'s getting used to them` : ", less as he gets used to them".replace("he", h.sex === "f" ? "she" : "he")}.`;
    return { ty, name: R.TYPE[ty], eg: CT_EG[ty], mod, v, runs: runs.length, w, pl, text }; }); }
// the race as it will be run: the going, the pace and who makes it, the field by the betting
function raceShape(S, h, r) {
  use(S); const race = raceOf(S, r), hc = race.cap != null, g = goingOf(S, r), pace = paceGuess(S, h, r), leaders = race.field.filter((x) => x.st === "F").map((x) => x.n);
  const mo = +r.m.date.slice(5, 7), gw = r.m.aw ? "Standard (all-weather)" : g || `not known till race week: in ${MONTHN[mo]} it's most often ${R.GOINGS[(GOING_ODDS[mo] || [0, 0, 1]).indexOf(Math.max(...(GOING_ODDS[mo] || [0, 0, 1])))].toLowerCase()}`;
  return { race, hc, going: gw, pace, leaders, n: race.field.length + 1 };
}
function todos(S) {
  use(S); const t = [], T = R.T();
  for (const x of declsDue(S)) t.push({ k: "decl", act: "brief", hid: x.h.id, rid: x.r.id, n: 1, text: `Declare ${x.h.n} for ${theRace(x.r)}?`, sub: `Declarations close today (${x.r.m.course}, ${fmtDay(x.r.m.date, S.yr)}): the field, the going and the pace. Riding orders on the day.` });
  if (S.cash < 0) t.push({ k: "bank", go: "palace", text: "The bank is overdrawn", sub: "Sell a horse or win a race: you can't bid until it's cleared." });
  const idle = S.horses.filter((h) => !h.inj && h.fresh >= 75 && !onPlan(S, h) && !nextEntry(S, h) && options(S, h, 0).some((o) => o.v.lv >= 2 || h.or == null));
  if (idle.length) t.push({ k: "enter", go: "stables", n: idle.length, text: idle.length === 1 ? `Find a race for ${idle[0].n}` : `${idle.length} horses are ready to run`, sub: "Fresh, with races to suit this week." });
  if (S.sale) { const left = S.sale.lots.filter((l) => !l.done).length; if (left && !S.saleSeen) t.push({ k: "sale", go: "tatts", n: left, text: S.sale.name, sub: `${left} lots at Tattersalls this week.` }); }
  { const w = S.week + 1, def = SALES[w]; if (def && !(S.salePrompt || {})[w + "/" + S.yr]) { const L = saleCandidates(S, w); if (L.length) t.push({ k: "sale", act: "salePrompt", n: L.length, text: `Enter any for ${def.name}?`, sub: `Next week at Tattersalls. ${L.length} of yours could go, with a rough value for each.` }); } }
  if (S.report && !S.report.read) { const nn = S.report.rows.filter((x) => x.rev.length || x.kind === "work" || x.kind === "box").length;
    t.push({ k: "report", go: "warren", n: 1, text: "The training report is in", sub: `From your assistant trainer${nn ? `: ${nn} thing${nn > 1 ? "s" : ""} worth a look` : ""}. Health, fitness and the week's work.` }); }
  for (const p of routePrompts(S).slice(0, 4)) t.push({ k: "route", go: "stables", hid: p.h.id, n: 1, text: p.text, sub: p.sub });
  const empty = S.mares.filter((m) => !m.inFoal); if (empty.length && coveringOpen(S)) t.push({ k: "cover", go: "stud", n: empty.length, text: empty.length === 1 ? `Choose a stallion for ${empty[0].n}` : `${empty.length} mares to cover`, sub: "The covering season closes at the end of May." });
  { const L = toName(S); if (L.length) t.push({ k: "name", act: "nameIt", hid: L[0].id, n: L.length, text: L.length === 1 ? `Name your ${L[0].age === 1 ? "yearling" : L[0].age >= 2 ? "two-year-old" : "foal"}` : `${L.length} horses to name`, sub: `${L[0].n} is ${L[0].sex === "f" ? "her" : "his"} name for now: keep it, or choose another before ${L[0].sex === "f" ? "she" : "he"} runs.` }); }
  const wait = S.young.filter((h) => h.stage === "ready"); if (wait.length) t.push({ k: "box", go: "stud", n: wait.length, text: `${wait[0].n} is ready for the yard`, sub: R.boxesFree() > 0 ? "A two-year-old waiting at the stud: move it into a box." : "No box free: sell a horse, or sell the youngster." });
  return t;
}
// The week ends: the keep is paid, the horses rest, and the calendar moves on. Returns the week's report for the screen.
function endWeek(S) {
  use(S); if (S.rd) finishDay(S);
  const wk = S.wk || { cash0: S.cash, res: [] }, rep = { yr: S.yr, week: S.week, results: [], costs: null, events: [], tierBefore: R.tier(), cashBefore: wk.cash0 };
  for (const x of wk.res) { const m = x.mine[0], me = x.run.find((y) => y.you);
    rep.results.push({ hid: m.hid, name: x.hub.name, rid: x.hub.rid, pos: m.pos, n: x.run.length, going: x.hub.going, prize: m.prize, gap: m.pos === 1 ? (x.run[1] ? x.run[1].btn : 9) : me.btn, orOld: m.orOld, orNew: m.orNew,
      rev: m.rev, say: x.hub.how || m.say, jock: x.jock || "", jockey: x.jockey || "", rep: m.rep, winner: x.hub.winner || null, claimed: x.hub.claimed || 0 }); }
  const train = autoTrain(S), c = { weeks: isWinter(S.week) ? (S.week === 38 ? 3 : 4) : 1 };
  rivalsRace(S);                                                 // the Group races you weren't in
  J.endWeek(S, c.weeks);                                         // rest: freshness comes back, injuries heal
  for (const h of S.horses) { if (fac(S).walker) h.fresh = Math.min(R.loadCap(h), 100, h.fresh + 8 * c.weeks); if (fac(S).pool && h.inj > 0) h.inj = Math.max(0, h.inj - c.weeks); }
  for (const row of train) { const h = horse(S, row.hid); if (h) Object.assign(row, fitWords(h)); }
  S.report = { yr: S.yr, week: S.week, rows: train, read: false }; rep.training = train.length;
  for (const x of S.rivals) x.pts += Math.round(rnd(S) * [0, 9, 4.5, 2, 0.8][x.tier] * c.weeks);
  for (const j of jocks(S).list) jockWeeks(S, j, S.yr, c.weeks, isWinter(S.week) ? 0.6 : 1);
  for (const t of trainers(S).list) trainerWeeks(S, t, S.yr, c.weeks, isWinter(S.week) ? 0.4 : 1);
  // The safety net (the design map's open question; this is the prototype's answer): more than £25,000 overdrawn and the
  // bank sells for you, youngest stock first; with nothing left to sell, a new backer puts in £20,000
  while (S.cash < -25000) {
    const y = S.young[0], m = !y && S.mares.slice().sort((a, b) => a.stars - b.stars)[0], h = !y && !m && S.horses.slice().sort((a, b) => R.valueOf(a) - R.valueOf(b))[0];
    if (y || h) { const x = y || h, v = sell(S, x.id); rep.events.push({ kind: "bank", text: `The bank has sold ${x.n} for ${money(v)} to cover the overdraft.` }); news(S, "bank", `The bank has sold ${x.n}`, `More than £25,000 overdrawn: ${money(v)} raised.`, "palace"); }
    else if (m) { const v = R.nice(R.mareValue(m) * 0.6); S.mares.splice(S.mares.indexOf(m), 1); pay(S, "Horses sold", `${m.n} sold by the bank`, v);
      rep.events.push({ kind: "bank", text: `The bank has sold the mare ${m.n} for ${money(v)} to cover the overdraft.` }); news(S, "bank", `The bank has sold ${m.n}`, `More than £25,000 overdrawn: ${money(v)} raised.`, "palace"); }
    else { pay(S, "A new backer", "A new backer clears the overdraft and puts in £20,000", 20000 - S.cash); rep.events.push({ kind: "bank", text: "With nothing left to sell, a new backer has cleared the overdraft and put in £20,000. Start again at Tattersalls." });
      news(S, "bank", "A new backer", "The overdraft is cleared and there is £20,000 in the bank. The sales are the place to start again.", "tatts"); }
  }
  // on a week
  const was = S.week;
  if (S.week === NW && S.jk) for (const j of S.jk.list) if (j.claim) { j.claim = j.claim > 5 ? 5 : j.claim > 3 ? 3 : 0; if (!j.claim && j.lv < 3) j.lv = 3; }
  if (S.week === NW) { rep.review = seasonReview(S); S.week = 1; S.yr++; S.cards = {}; S.year = { in: {}, out: {}, runs: 0, wins: 0, places: 0, start: S.cash }; S.goals = makeGoals(S); for (const h of S.horses) h.entries = {};
    const sp = 4000 + 4000 * R.tier(); pay(S, "Sponsor", `Your sponsor's cheque for the new season (${R.T().n})`, sp); rep.events.push({ kind: "bank", text: `A new season: your sponsor's cheque for ${money(sp)} has arrived.` }); S.year.start = S.cash - sp; }
  else S.week++;
  if (S.week === 36) newYear(S, rep);
  if (S.week === 3) for (const h of S.horses) h.aw = 0;
  // the stud: foals arrive in the spring
  if (S.week <= 8) for (const m of S.mares) if (m.inFoal && m.inFoal.due <= S.yr && rnd(S) < 0.3 + S.week * 0.09) {
    const f = bornTo(S, m.inFoal.sire, m, 0); m.inFoal = null; m.foals = (m.foals || 0) + 1; S.young.push(f);
    rep.events.push({ kind: "foal", text: `${m.n} has foaled a ${SEXN[f.sex]} by ${f.sire}.` }); news(S, "stud", `A ${SEXN[f.sex]} foal for ${m.n}`, `By ${f.sire}. ${coveringOpen(S) ? "She can be covered again this spring." : ""}`, "stud"); }
  startWeek(S);
  // a new month: the bill
  if (!S.billed) S.billed = monthKey(S);
  if (monthKey(S) !== S.billed) { S.billed = monthKey(S); const bill = monthlyBill(S); rep.costs = bill;
    for (const row of bill.rows) pay(S, row.t.startsWith("Retainer") ? "Jockeys" : row.t.startsWith("Upkeep") ? "Facilities" : row.t.startsWith("Bloodstock") ? "Sales" : row.t, `${C_MONTH(S)}: ${row.t}${row.n > 1 ? `, ${row.n} × ${money(row.each)}` : ""}`, -row.amt);
    for (const h of S.horses) h.kept += COST.training; }
  const t = R.tier(); if (t > rep.tierBefore) { rep.tierUp = t; news(S, "rep", `You are now a ${TIERS[t].n}`, `Better stallions and sale lots.`, "palace"); }
  rep.cashAfter = S.cash; rep.from = was; S.last = rep; return rep;
}
// go racing and move on, in one step (the robot careers use this; the screens show race day in between)
function advance(S) { for (;;) { if (todayRunners(S).length) { goRacing(S); finishDay(S); } const n = skip(S); if (n.week) return n.week; } }
// 1 January: the rules age every horse and bring on a new crop of rival stars; the hub moves its young stock up a year
function newYear(S, rep) {
  const before = S.mares.slice(), stars0 = (S.stars || []).slice(); R.newYear(); toStud(S, stars0, rep); firmSires(S, rep); studBook(S);
  // the season's handling paid off: horses that came on for a good year (rules: devGain)
  for (const x of S.grew || []) { rep.events.push({ kind: "yard", text: `${x.n} came on for a well-handled season: about ${x.g} lb better for good.` });
    news(S, "note", `${x.n} has come on`, `A sound season, with the right amount of racing and work, has made ${x.n} about ${x.g} lb better for good. It shows in ${x.n}'s ability bar.`, "stables", x.id); }
  S.grew = [];
  for (const m of before) if (!S.mares.includes(m)) { rep.events.push({ kind: "stud", text: `${m.n} has been retired from the paddocks at ${m.age}.` }); news(S, "stud", `${m.n} is retired`, `At ${m.age} her breeding days are over. A paddock is free.`, "stud"); }
  for (const y of S.young) { y.age++; y.stage = y.age >= 2 ? "ready" : "yearling"; }
  for (const y of S.young.filter((x) => x.stage === "ready")) if (R.boxesFree() > 0) { moveToYard(S, y.id); rep.events.push({ kind: "yard", text: `${y.n}, now two, has come into the yard from the stud.` }); }
  rep.events.push({ kind: "year", text: "1 January: every horse is a year older." });
  for (const h of S.horses.slice()) {
    if (h.age >= 13) { retireHome(S, h.id, true); rep.events.push({ kind: "yard", text: `${h.n} has retired from racing at ${h.age}, to a new life with a riding home.` }); }
    else if (h.age === (h.sex === "g" ? 10 : 9)) news(S, "note", `${h.n} is ${h.age} now`, `Few horses improve at ${h.age}. ${h.sex === "f" ? "She could go to the stud, or" : h.sex === "c" && R.canStud(h) ? "He could go to stud, or" : "He could"} retire to a new home, or race on a little longer. Every horse retires from racing at 13.`, "stables", h.id);
  }
  // your stallions' book of outside mares this spring: more mares, and a higher fee, the bigger your name
  const t = R.tier();
  for (const st of S.studs.filter((x) => x.own && x.until >= S.season)) {
    const n = Math.round((6 + 10 * st.stars) * [0, 0.5, 0.7, 1, 1.3, 1.6][t] * (0.85 + rnd(S) * 0.3)), fee = R.nice(st.stars * 3500 * [0, 0.7, 0.85, 1, 1.2, 1.45][t]);
    pay(S, "Stud fees", `${st.n}: ${n} outside mares at ${money(fee)}`, n * fee);
    rep.events.push({ kind: "stud", text: `${st.n} has a book of ${n} outside mares this spring at ${money(fee)} each.` }); news(S, "stud", `${st.n}'s book is full`, `${n} mares from other studs at ${money(fee)} a cover: ${money(n * fee)}. The bigger your name, the more breeders send their mares.`, "stud"); }
  news(S, "note", "New Year: every horse a year older", "Yearlings are now two-year-olds and can come into training. The turf season starts in late March.", "stables");
}
function seasonReview(S) {
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  return { season: S.yr, runs: S.year.runs, wins: S.year.wins, places: S.year.places, in: sum(S.year.in), out: sum(S.year.out), prize: S.year.in["Prize money"] || 0,
    goals: S.goals.map((g) => ({ text: g.text, done: goalState(S, g).done })), tier: tierOf(S), trophies: S.trophies.filter((t) => t.s === S.yr) };
}
// WORLD RANKINGS (step 8, the Jockey Club): the rivals' best horses (the stars who turn up in the big races) and yours,
// by rating, in the four trip groups of the real rankings. Two-year-olds are ranked on their own, as in racing.
const RANK_TRIPS = [["all", "All"], ["sprint", "Sprint"], ["mile", "Mile"], ["middle", "Middle distance"], ["stay", "Staying"], ["two", "Two-year-olds"]];
const tripGroup = (t) => (t <= 1 ? "sprint" : t <= 3 ? "mile" : t <= 5 ? "middle" : "stay");
function worldRank(S) {
  use(S); const out = [];
  for (const s of S.stars || []) out.push({ n: s.n, ag: s.ag === 4 ? s.yo || 4 : s.ag, sex: s.sex, t: s.t, r: Math.round(R.starAb(s)), s: s.s, fm: s.fm || [], star: true });
  for (const h of S.horses) if (h.or != null) out.push({ n: h.n, ag: h.age, sex: h.sex, t: h.gs ? h.gs.trip : h.trip, r: h.or, you: true, id: h.id, fm: [] });
  for (const x of out) x.grp = x.ag === 2 ? "two" : tripGroup(x.t);
  return out.sort((a, b) => b.r - a.r || (a.you ? -1 : 1));
}
// your stable's name and colours (step 8): chosen at the start of a career, changed any time
function setStable(S, name, spec) {
  name = String(name || "").replace(/\s+/g, " ").trim();
  if (name.length < 2) return "Give your stable a name (at least two letters).";
  if (name.length > 24) return "That name is too long (24 letters at most).";
  if (spec) S.colours = spec; S.stable = name; return null;
}
// the owners' table: you among the rival stables
function table(S) { return [...S.rivals.map((r) => ({ name: r.name, pts: r.pts, tier: r.tier, pic: r.pic })), { name: S.stable, pts: S.rep, you: true }].sort((a, b) => b.pts - a.pts); }

root.CAREER = { tactics, STYW, BEST_AT, CON_SAY, use, courseSuit, flexOf, FLEXN, styleKnown, declsDue, declare, raceShape, yearShift, racePar, levelOf, levelRating, atLevel, finderList, canStage, STARTS, freeCover, FREE_COVER, nameable, nameIdeas, nameCheck, rename, keepName, toName, makeSale, stableWord, formStory, jhash, twoPlan, saleCandidates, mareQuick, sellMareNow, giveMare, ringSeats, ringInc, ringOpen, ringNext, ringCan, ringStart, ringFinish, ringEnd, ringLost, ringAuto, RING_ME, catOrder, lotName, damOf, run1Of, lotKind, salesFor, consign, unconsign, consignedFor, preRace, setInstr, instrCost, declared, pastRuns, weightOf, carried, wfa3, wfa2, PEN, courseKey, coursesSoon, abroadOf, travelOf, inviteWhy, REGION, ageNext, PLANS, planFor, targetOf, targetOptions, setTarget, futureOf, setFuture, routesFor, routeOf, followRoute, routePrompts, nextStage, theRace, routeSwap, routeDrop, routeAdd, routeClear, stageEdge, edgeWord, canStage, followPlan, dropPlan, onPlan, worldRank, RANK_TRIPS, setStable, retireHome, studAge, pensionAt, AGENTS, agentOf, hireAgent, lotTags, breezeRank, agentRead, agentPick, sellable, sellAtSale, trainers, trainerOf, trainerForm, trainersTable, TSPEC, strike, JREG, jocks, jockOf, jockOptions, bookJockey, bookedFor, retainJockey, autoBook, JFEE, JRET, JWORD, firstRead, vetNote, formFigs, entryList, entriesIn, nextEntry, tooClose, todayRunners, nextDay, skip, finishDay, nextMoment, lastDay, fitWords, addDays, isClaim, claimPrice, TIERS, TRIPN, GOINGS, CHIPS, COST, SALES, MEET, RACES, WEEKS, NW, MEETS_OF, weekInfo, isWinter, fmtDay, fmtSpan, yearOf, dateOf, money, newGame, tierOf, horse,
  barred, whyNot, raceOf, goingOf, view, options, entryFee, weekRaces, enter, withdraw, trainerPicks, runners, goRacing, endWeek, advance, gallop, boxesFree, paddocksFree, youngRoom, bid, pass, sell, valueOf, youngValue, retire,
  coveringOpen, cover, monthlyBill, FAC, fac, buyFacility, yardBoxes, yardPads, todos, moveToYard, table, goalState, sexWord, rnd };
})(typeof window !== "undefined" ? window : globalThis);
