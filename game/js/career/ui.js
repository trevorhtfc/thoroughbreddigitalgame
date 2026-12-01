// =====================================================================================================================
// Thoroughbred, the career hub: the screens (prototype, 20 Nov 2026). The host is js/career/core.js (window.CAREER);
// the rules behind it are js/career/rules/rules.js (window.TBRULES). The horse sheet, the entry choices,
// the sale ring, the stallion list and race day are the "Thoroughbred Career" prototype's screens
// (js/career/rules/reference/ui.js), redrawn in the hub's look.
//
// How it is laid out:
//   - The Newmarket board is home. Each place on it is a part of the stable, and a tap goes straight to its screen.
//   - The same screens are on the five-way bar (Map, Calendar, Horses, Money, More), so nothing is ever more than a tap away.
//   - The card on the board ("this week") lists what needs doing, each line a shortcut, and holds the one gold button
//     that moves the week on. With runners, that button goes to race day: the racecard, the race, the result, one race
//     at a time; then the week in full.
//   - A screen is one of the game's sheets; a choice (which horse, which stallion) slides up over it.
// Everything is drawn from the state by render(); every tap is a data-act handled in ACT below.
// NEVER show a horse's hidden numbers (pot, ability(), mat, trip, gr, build, temp, con): screens read h.k, h.gs and view().
// =====================================================================================================================
(() => {
"use strict";
const C = window.CAREER, B = window.BOARD, D = window.CAREER_DATA, R = window.TBRULES, LAB = R.LAB;
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = C.money, T = () => C.TIERS[C.tierOf(S)];
const ico = (n) => `<svg viewBox="0 0 512 512" aria-hidden="true">${window.ICON[n] || ""}</svg>`;
const ARR = `<svg class="arr" viewBox="0 0 10 16" aria-hidden="true"><path d="M1.6 0 0 1.6 6.4 8 0 14.4 1.6 16l8-8z"/></svg>`;
const BACK = `<svg viewBox="0 0 10 16"><path d="M8.4 0 10 1.6 3.6 8 10 14.4 8.4 16l-8-8z"/></svg>`;
const STAR = `<path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.9 4.8 17.6l1-5.8L1.5 7.7l5.9-.8z"/>`;
const NAVI = { map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3 3 5.5v15.5l6-2.5 6 2.5 6-2.5V3l-6 2.500L9 3zm0 2.200 6 2.500v11.100l-6-2.500V5.200zM5 6.900l2-.800v11.100l-2 .800V6.900zm14 10.200-2 .800V6.800l2-.800v11.100z"/></svg>`,
  more: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h7v6H4V5zm9 0h7v6h-7V5zM4 13h7v6H4v-6zm9 0h7v6h-7v-6z"/></svg>` };

// ---------------------------------------------------------------- the saves (this browser only): up to four careers
// Owner, 23 Nov: "people need to be able to start new games, save games etc from a menu". Each career has its own save
// (tb-career-s-<id>) and a line in the list (tb-career-slots: stable, season, date, bank, colours, when saved). The game
// saves as it goes; the start screen (drawStart) lists the careers: carry on with one, start another, delete one.
const OLD = "tb-career-hub-2", SLOTS = "tb-career-slots", SKEY = (id) => "tb-career-s-" + id, MAXS = 6;
function putSlots(x) { try { localStorage.setItem(SLOTS, JSON.stringify(x)); } catch (e) {} }
const meta = (id, s) => ({ id, stable: s.stable, yr: s.yr, day: s.day, cash: s.cash, rep: s.rep, horses: (s.horses || []).length, colours: s.colours || null, saved: Date.now() });
function slots() {
  let x = null; try { x = JSON.parse(localStorage.getItem(SLOTS) || "null"); } catch (e) {}
  if (!x || !Array.isArray(x.list)) { x = { list: [], cur: null };   // (the single save before 23 Nov becomes the first career)
    try { const t = localStorage.getItem(OLD); if (t) { const id = "c" + Date.now().toString(36); localStorage.setItem(SKEY(id), t); localStorage.removeItem(OLD); x.list.push(meta(id, JSON.parse(t))); x.cur = id; } } catch (e) {}
    putSlots(x); }
  return x;
}
function loadSlot(id) { try { const t = localStorage.getItem(SKEY(id)); if (t) { const s = JSON.parse(t); if (s && s.v === 2 && s.horses && s.cards) return C.use(s); } } catch (e) {} return null; }
let CUR = null, saveWarned = false;
function save() {
  if (!CUR) return;
  try { localStorage.setItem(SKEY(CUR), JSON.stringify(S)); const x = slots(), m = meta(CUR, S), i = x.list.findIndex((q) => q.id === CUR); if (i >= 0) { m.cloud = x.list[i].cloud; x.list[i] = m; } else x.list.unshift(m); x.cur = CUR; putSlots(x); saveWarned = false; cloudSoon(); }
  catch (e) { if (!saveWarned) { saveWarned = true; toast("This device's storage is full, so the career can't be saved. Delete an old career from the main menu.", true); } }
}
// Careers in your account (js/signin.js; owner, 23 Nov: "introduce log in"): signed in, a career is copied up a little
// after each save, when the page is put away and on going back to the main menu; the start screen lists the account's
// careers with this device's and brings one down to play. No signal: it carries on here and catches up later.
const SIGN = window.TBSIGN;
let cloudT = null, cloudBusy = false;
function cloudSoon(ms) { if (!SIGN || !SIGN.signed() || !CUR) return; clearTimeout(cloudT); cloudT = setTimeout(cloudNow, ms == null ? 20000 : ms); }
async function cloudNow() {
  clearTimeout(cloudT); if (!SIGN || !SIGN.signed() || !CUR || cloudBusy) return; cloudBusy = true;
  const id = CUR, m = meta(id, S); let ok = false; try { ok = await SIGN.cloudPut(id, m, S); } catch (e) {} cloudBusy = false;
  if (ok) { const x = slots(), e = x.list.find((q) => q.id === id); if (e) { e.cloud = e.saved; putSlots(x); } }
}
addEventListener("visibilitychange", () => { if (document.hidden) cloudNow(); });
let S = C.newGame((Date.now() % 2147483647) | 0);   // (a stand-in under the start screen until a career is chosen)
const UI = { sheet: null, tab: {}, horse: null, lot: null, tile: "trip", calWeek: S.week, meet: {}, picker: null, dockShut: false, big: "g1", report: null, rd: null, after: null, key: "" };

// ---------------------------------------------------------------- the places and the five ways in
const WHOLE = [724, 560, 1448];
const PLACE = {
  jockey: { title: "The Racing Calendar", kicker: "The Jockey Club", medal: `<span class="jc">JC</span>`, tabs: [["week", "This week"], ["season", "Season"], ["big", "Big races"], ["results", "Results"], ["rankings", "Rankings"], ["trainers", "Trainers"], ["jockeys", "Jockeys"]] },
  stables: { title: "Your Horses", kicker: "Your stables", medal: ico("stable") },
  warren: { title: "Training Reports", kicker: "Warren Hill", medal: `<span class="hz"></span>` },
  tatts: { title: "The Sales", kicker: "Tattersalls", medal: ico("gavel") },
  stud: { title: "The Stud", kicker: "National Stud", medal: ico("horse-head"), tabs: [["mares", "Mares"], ["yearlings", "Yearlings"], ["foals", "Foals"]] },   // (owner, 24 Nov: in separate tabs)
  palace: { title: "The Hall of Fame", kicker: "Palace House", medal: ico("greek-temple"), tabs: [["fame", "Hall of fame"], ["money", "Money"], ["rep", "Reputation"]] },
  races: { title: "This Week's Runners", kicker: "To the races", medal: `<span class="hz"></span>` },
  more: { title: "Newmarket", kicker: "Everything in one place", medal: `<span class="hz"></span>`, pic: WHOLE },
  news: { title: "The Post", kicker: "News from the yard", medal: ico("scroll-unfurled"), pic: WHOLE },
  raceday: { title: "Race day", kicker: "", medal: ico("checkered-flag"), pic: [1110, 330, 520] },
  report: { title: "The Week's Racing", kicker: "", medal: ico("checkered-flag"), pic: [1110, 330, 520] },
};
const NAV = [["map", "Map", NAVI.map], ["jockey", "Calendar", ico("calendar")], ["stables", "Horses", ico("horse-head")], ["palace", "Money", ico("two-coins")], ["more", "More", NAVI.more]];

// ---------------------------------------------------------------- small pieces
const he = (h) => (h.sex === "f" ? "she" : "he"), him = (h) => (h.sex === "f" ? "her" : "him"), his = (h) => (h.sex === "f" ? "her" : "his"), He = (h) => (h.sex === "f" ? "She" : "He");
const ordinal = (n) => (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");
const hash = (s) => { let x = 7; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x >>> 0; };
// DAYS SINCE THE LAST RUN (owner, 25 Nov: "make it nice and clear how many days since each horse's last run, (28) for
// example"), as a racecard shows it: a small figure after the name. Dates are in the first year's terms plus 364 a season.
const absDay = (iso, yr) => Math.round(new Date(iso + "T12:00:00Z") / 864e5) + C.yearShift(yr == null ? 1 : yr);   // (yr 0: last season, before the career)
function daysOff(h, iso) { const runs = (h.rec || []).filter((x) => x.day); if (!runs.length) return null;
  const last = runs.reduce((a, x) => (absDay(x.day, x.yr) > absDay(a.day, a.yr) ? x : a)); const d = absDay(iso || S.day, S.yr) - absDay(last.day, last.yr); return d >= 0 ? d : null; }
// a rival on a racecard: a star from its record; anyone else (no record kept) a steady figure for that race
function rivalOff(x, r) {
  if (x.star) { const st = (S.stars || []).find((q) => q.n === x.n), L = st && (st.rec || []).filter((q) => C.RACES[q.rid] && q.rid !== r.id);
    if (L && L.length) { const last = L.reduce((a, q) => (absDay(C.RACES[q.rid].m.date, q.yr) > absDay(C.RACES[a.rid].m.date, a.yr) ? q : a)), d = absDay(r.m.date, S.yr) - absDay(C.RACES[last.rid].m.date, last.yr); if (d > 0) return d; } }
  if (!x.fm || /^-+$/.test(String(x.fm))) return null;
  const u = hash(x.n + "|" + r.id) % 1000 / 1000; return 7 + Math.round(u < 0.7 ? u / 0.7 * 28 : 28 + (u - 0.7) / 0.3 * 140);
}
const dsl = (d) => (d == null ? "" : ` <span class="dsl" title="Days since the last run">${d}</span>`);
const lastRan = (h, iso) => { const d = h.runs || (h.rec || []).length ? daysOff(h, iso) : null; return d == null ? "" : ` · <span class="dslt">${d === 0 ? "ran today" : d === 1 ? "ran yesterday" : `${d} days since the last run`}</span>`; };
const dslH = (h, iso) => (h.runs || (h.rec || []).length ? dsl(daysOff(h, iso)) : "");
const starTxt = (n) => "★".repeat(n) + "☆".repeat(5 - n);
// potential, from the trainer's estimate only: gold is what he is sure of, pale what the horse might be
const potOf = (h) => ({ lo: R.potStar(h.k.pe + R.SUIT - h.k.pw), hi: R.potStar(h.k.pe + R.SUIT + h.k.pw) });   // (on the ratings' scale: rules SUIT)
const AB = [40, 146], abX = (v) => Math.max(0, Math.min(100, (v - AB[0]) / (AB[1] - AB[0]) * 100));
// (owner, 24 Nov, with Starters Orders' horse stats: "a full solid bar up to current ability, extending further for
// potential ability, with the line for the current rating overlaid"): solid green from nothing up to what the horse can
// run to now; a lighter green on to what it could become, fading out where the trainer isn't sure; the official
// rating a black line across it
// (owner, 24 Nov, 10:53: "a small marker for every 10 or so, 140 max down to 70, to contextualise it, on the stables
// cards too; gradients to show potential against current, and a gradient zone that tightens up as we learn the true
// ability"): one fill, solid green up to what it can surely run to now, shading into the lighter green across the
// trainer's doubt about that, the lighter green on to what it should become, fading out across the doubt about that;
// as gallops and runs narrow the doubt, the shaded zones close up. The official rating is the black line; the scale
// is marked every 10.
const TICKS = [50, 60, 70, 80, 90, 100, 110, 120, 130, 140];
function abilityBar(h, big, withScale, potOnly, ag) {
  const k = h.k, now = R.dayAb(h), pe = k.pe + R.SUIT, dn = Math.max(1, k.pw * 0.3), pot = Math.max(now + dn, pe), dp = Math.max(1.5, k.pw * 0.9);
  const G = "var(--tb-green)", L = "#a9cfb4", pc = (v) => abX(v).toFixed(1) + "%";
  const young = h.age < 2 || !!potOnly, Z = "rgba(169,207,180,0)";
  const grad = young ? `linear-gradient(90deg, ${Z} 0%, ${Z} ${pc(pe - dp * 1.3)}, ${L} ${pc(pe - dp * 0.35)}, ${L} ${pc(pe + dp * 0.35)}, ${Z} ${pc(pe + dp * 1.3)})`
    : `linear-gradient(90deg, ${G} 0%, ${G} ${pc(now - dn)}, ${L} ${pc(now + dn)}, ${L} ${pc(Math.max(now + dn, pot - dp * 0.5))}, rgba(169,207,180,0) ${pc(pot + dp)})`;
  const ticks = TICKS.map((v) => `<span class="tk${v % 20 === 0 ? " maj" : ""}" style="left:${pc(v)}"></span>`).join("");
  const bar = `<span class="abar${big ? " big" : ""}" title="Solid green: what ${he(h)} can run to now. Lighter green: what ${he(h)} could become. The shaded edges are what the trainer isn't sure of yet.${h.or != null ? " Black line: rated " + h.or + "." : ""}">
    <span class="fill" style="background:${grad}"></span>${ticks}${ag ? `<span class="agr" style="left:${pc(ag.lo)};width:${(abX(ag.hi) - abX(ag.lo)).toFixed(1)}%"></span>` : ""}${h.or != null ? `<span class="or" style="left:${pc(h.or)}">${big ? `<i>${h.or}</i>` : ""}</span>` : ""}</span>`;
  const scale = `<div class="ascale n">${TICKS.map((v) => `<span style="left:${pc(v)}">${v}</span>`).join("")}</div>`;
  if (!big) return withScale ? bar + scale : bar;
  const marks = [[62, "Handicap"], [97, "Listed"], [118, "Group 1"]];
  return `<div class="abig">${bar}${scale}<div class="ascale w">${marks.map(([v, t]) => `<span style="left:${pc(v)}">${t}</span>`).join("")}</div>
    <div class="akey">${young ? "" : `<span><i class="k now"></i>Can run to now</span>`}<span><i class="k pot"></i>Could become</span><span><i class="k soft"></i>Not sure yet</span>${ag ? `<span><i class="k ag"></i>Agent's read</span>` : ""}${h.or != null ? `<span><i class="k or"></i>Rated ${h.or}</span>` : ""}</div></div>`;
}
const starsHtml = (h, big) => abilityBar(h, big);
// (owner, 24 Nov: "the ability bar ... is the key item telling you how good your horse is ... make that bolder, and bring
// the best trip and ground more prominent: these are primary traits")
function ability(h) {
  return `<div class="abl"><div class="abh"><i>Ability</i><b>${pword(h)}</b></div>${abilityBar(h, false, true).replace('class="abar"', 'class="abar mid"')}</div>`;
}
const GW = ["Heavy", "Softer", "Good", "Quicker", "Quick"];
function tripRead(h) { const k = h.k; return k.trip ? { v: R.tripLabel(h.gs.trip), sure: k.trip >= 2 } : null; }
function groundRead(h) { const k = h.k; if (!k.gh) return null; const [a, b] = k.gh; return { v: a === b ? GW[a] : `${GW[a]} to ${GW[b].toLowerCase()}`, sure: !!k.gsure }; }
const readTxt = (x, none) => (x ? `${esc(x.v)}${x.sure ? "" : "<u>?</u>"}` : `<em>${none}</em>`);
function primary(h) {
  return `<div class="prim"><div><i>Best trip</i><b>${readTxt(tripRead(h), "Not known")}</b></div><div><i>Ground</i><b>${readTxt(groundRead(h), "Not known")}</b></div></div>`;
}
const starsOld = (h, big) => { const p = potOf(h), a = Math.min(5, Math.floor(p.lo + 0.25)), b = Math.min(5, Math.max(a, Math.ceil(p.hi - 0.25)));
  return `<span class="kstars${big ? " big" : ""}" title="Potential: gold is sure, pale is possible">${[1, 2, 3, 4, 5].map((i) => `<svg viewBox="0 0 20 20" class="${i <= a ? "s1" : i <= b ? "s2" : "s0"}">${STAR}</svg>`).join("")}</span>`; };
const pword = (h) => { const p = potOf(h), a = R.potWord(p.lo), b = R.potWord(p.hi); return a === b ? a : p.hi - p.lo > 2.6 ? "Could be anything" : a + " to " + b.toLowerCase(); };
// how many weeks until a horse is ready to run again (75), by its constitution (rules REC, an easy week, the walker)
const readyIn = (h) => { if (h.fresh >= 75 || h.inj > 0) return 0; const wk = R.recOf(h) + R.EASY_REC + (C.fac(S).walker ? 8 : 0), lr = (R.LOAD_REC[h.con] || 6) * (h.rk || 1);
  let f = h.fresh, l = h.load || 0; for (let w = 1; w <= 12; w++) { l = Math.max(0, l - lr - 4); f = Math.min(100 - Math.max(0, l - R.LOAD_FREE), f + wk); if (f >= 75) return w; } return 12; };
const freshHtml = (h) => `<span class="fresh ${h.fresh < 50 ? "low" : h.fresh < 75 ? "mid" : ""}"><span class="barx"><span style="width:${h.fresh}%"></span></span>${h.inj > 0 ? `Off ${h.inj} wk` : h.fresh >= 90 ? "Fresh" : h.fresh >= 75 ? "Ready" : h.fresh >= 50 ? "A bit flat" : "Tired"}${readyIn(h) ? ` · ready in ${readyIn(h) === 1 ? "a week" : readyIn(h) + " weeks"}` : ""}</span>`;
const formLine = (h) => `<span class="hform"><i>Form</i>${h.form.length ? `<b>${C.formFigs(h, 10).replace(/1/g, "<em>1</em>")}</b>` : `<b class="un">Unraced</b>`}</span>`;
const formHtml = (h) => (h.form.length ? `<span class="form" title="Form: latest on the right, 0 for tenth or worse, a dash between seasons">${C.formFigs(h, 8).replace(/1/g, "<em>1</em>")}</span>` : `<span class="form" style="color:#9d978a;font-weight:700">Unraced</span>`);
// ---- stallions and mares: every name opens its card (owner, 24 Nov)
function bloodOf(n) {
  if (!n) return null; const s = R.sireOf(n); if (s) return { kind: "s", x: s };
  const m = S.mares.find((q) => q.n === n) || (S.newMares || []).find((q) => q.n === n) || (S.sale && (S.sale.lots || []).map((l) => l.m).find((q) => q && q.n === n)) || R.D.mares.find((q) => q.n === n);
  return m ? { kind: "m", x: m } : null;
}
// a star's name opens his career (owner, 24 Nov: "full career records for the stars")
const stl = (n) => `<span class="blink" role="link" tabindex="0" data-act="star" data-n="${esc(n)}">${esc(n)}</span>`;
const bl = (n) => (n && bloodOf(n) ? `<span class="blink" role="link" tabindex="0" data-act="blood" data-n="${esc(n)}">${esc(n)}</span>` : esc(n || ""));
const pips = (n) => { let o = ""; for (let i = 1; i <= 5; i++) o += `<svg class="${i <= n ? "" : "off"}"><use href="#pip"/></svg>`; return `<span class="pips" role="img" aria-label="${n} star">${o}</span>`; };
// (owner, 26 Nov: "unproven stallions should have the same could be up, down or equal star rating"): until his first crop
// has raced, a stallion's stars are a range a star either side of the market's view, the middle one most likely
const uRange = (n) => [Math.max(1, n - 1), Math.min(5, n + 1)];
const pipsU = (n) => { const [a, b] = uRange(n); let o = ""; for (let i = 1; i <= 5; i++) o += `<svg class="${i <= a ? "" : i <= b ? "mb" : "off"}"><use href="#pip"/></svg>`; return `<span class="pips u" role="img" aria-label="${a} to ${b} stars, unproven">${o}</span><span class="hc-vary">${a}–${b}★ · unproven</span>`; };
const sirePips = (name, n) => { const x = R.sireOf(name); return x && x.vary ? pipsU(x.stars) : pips(x ? x.stars : n); };
const sireTxt = (name, n) => { const x = R.sireOf(name); if (x && x.vary) { const [a, b] = uRange(x.stars); return `${a}–${b}★, unproven`; } return starTxt(x ? x.stars : n); };
const PEAKW = { e: "early", n: "with time", l: "late" };
// the cards' star (the main game's #pip symbol)
if (typeof document !== "undefined" && document.body && !document.getElementById("pip")) document.body.insertAdjacentHTML("afterbegin", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="pip" viewBox="0 0 40 40"><g fill="currentColor"><path d="M20 5 L35 20 L20 35 L5 20Z"/><circle cx="20" cy="3.6" r="3.2"/><circle cx="20" cy="36.4" r="3.2"/><circle cx="3.6" cy="20" r="3.2"/><circle cx="36.4" cy="20" r="3.2"/></g><circle cx="20" cy="20" r="4" fill="#fffdf7"/></symbol></svg>`);
function bloodCard(b) {
  const x = b.x, s = b.kind === "s";
  return `<div class="hc ${s ? "s" : "m"} bcard"><div class="hc-top"><span class="hc-l">${s ? "S" : "M"}</span><span class="hc-n">${esc(x.n)}</span></div>
    <div class="hc-b"><div class="hc-r">${s && x.vary ? pipsU(x.stars) : pips(x.stars)}${s ? `<span class="hc-fee">${x.own ? "Yours" : money(x.fee)}</span>` : x.age ? `<span class="hc-pk"><b>${x.age}</b> years old</span>` : ""}</div>
    <div class="hc-trip"><b>${R.tripLabel(Math.min(6, x.opt))}</b></div>
    <div class="hc-meta"><span><b>${esc(x.line || "–")} | ${esc(x.code || "–")}</b></span><span>Stock peak <b>${PEAKW[x.peak] || "with time"}</b></span></div>
    <div class="hc-g">${R.groundLabel(x.gr)}</div></div></div>`;
}
function bloodFacts(b) {
  const x = b.x, out = [];
  if (b.kind === "s") {
    if (x.by) out.push(`By ${bl(x.by)}.`); if (x.peakOR) out.push(`Raced to a rating of ${x.peakOR}.`);
    if (x.vary) { const r1 = C.run1Of(x); out.push(`Unproven as a sire: ${r1 > S.season ? `his first crop runs in ${2025 + r1}` : "his first two-year-olds are running this season"}. His stars are the market's view of his own racing; his stock could prove a star better or worse, and his stars are firmed up after their first season.`); }
    out.push(`His stock are best at ${R.tripLabel(Math.min(6, x.opt))}, ${R.groundLabel(x.gr).toLowerCase()}, and come to hand ${PEAKW[x.peak] || "with time"}.`);
    out.push(x.own ? "He stands at your stud: free to your mares." : `A cover costs ${money(x.fee)}.`);
  } else {
    if (x.peakOR) out.push(`Raced to a rating of ${x.peakOR}.`); if (x.foals) out.push(`${x.foals} foal${x.foals > 1 ? "s" : ""} so far.`);
    if (x.inFoal) out.push(`In foal to ${bl(x.inFoal.sire)}.`);
    out.push(`${["", "A modest family", "A winning family", "A good family", "A black-type family", "A top-class family"][x.stars] || "A family"}: her foals tend to stay ${R.tripLabel(Math.min(6, x.opt))} and like ${R.groundLabel(x.gr).toLowerCase()}.`);
    if (S.mares.some((q) => q === x)) out.push("One of your broodmares.");
  }
  if (x.line) out.push(`Sire line ${esc(x.line)}, family ${esc(x.code)}. An outcross (a different line) breeds a little better; the same line, and above all the same family, a little worse.`);
  return `<p class="lede" style="margin:4px 4px 10px">${out.join(" ")}</p>`;
}
const who = (h) => `${h.age}yo ${C.sexWord(h)} · by ${bl(h.sire)}`;
const PORT = { bay: [1, 3, 9], chestnut: [8, 10], brown: [7, 11], grey: [4, 12], black: [2, 5, 6] };
const portOf = (h) => { const l = PORT[h.colour] || PORT.bay; return String(l[(h.id || 0) % l.length]).padStart(2, "0"); };
// (owner, 24 Nov: "the pic is in a little circle and is a bit small") the horse's own portrait, framed, on its card and page
const hpic = (h, big) => `<span class="hpic${big ? " big" : ""}"><img src="img/p${portOf(h)}.webp" alt="" loading="lazy"></span>`;
const coat = (h) => `<span class="coat pt ${h.colour || "bay"}"><img src="img/p${portOf(h)}.webp" alt="" loading="lazy"></span>`;
const rated = (h) => `<span class="mark"><b>${h.or != null ? h.or : "–"}</b><i>${h.or != null ? "Rating" : "No rating"}</i></span>`;
function typeChip(r) {
  const t = r.type;
  if (t === "Group 1") return `<span class="chip g1">Group 1</span>`;
  if (t === "Group 2" || t === "Group 3") return `<span class="chip g2">${t}</span>`;
  if (t === "Listed") return `<span class="chip l">Listed</span>`;
  if (t === "Heritage handicap") return `<span class="chip hh">Heritage handicap</span>`;
  if (t === "Handicap" || t === "Nursery") return `<span class="chip h">${t === "Nursery" ? "Nursery" : "Handicap"} ${r.band} · Class ${r.cls}</span>`;
  if (t === "Seller" || t === "Claimer") return `<span class="chip s">${t} · Class ${r.cls}</span>`;
  if (t === "Sales race") return `<span class="chip s">Sales race</span>`;
  if (t === "Classified") return `<span class="chip h">Classified ${r.band}</span>`;
  return `<span class="chip m">${t} · Class ${r.cls}</span>`;
}
const SEXT = { F: " fillies", C: " colts & geldings", CF: " colts & fillies", "": "" };
const cond = (r) => `${r.dist} · ${r.ages}${SEXT[r.sex]} · ${r.lo}–${r.hi} runners`;
const abroadChip = (m) => { const r = m.races[0], a = r && C.abroadOf(r); return a ? `<span class="chip abroad">${esc(a.n)}</span>` : ""; };
// the race's conditions in a line: weight for age, the fillies' allowance, the penalties
function conditions(r) {
  if (r.hcap) return "a handicap: each horse carries weight by its rating, the top-rated the most.";
  const out = [], plus = /\+$/.test(r.ages), lo = parseInt(r.ages, 10);
  if (plus) { const a3 = C.wfa3(r.f, r.m.date); if (lo === 2) out.push(`two-year-olds get ${C.wfa2(r.f, r.m.date)}lb from older horses${a3 ? `, three-year-olds ${a3}lb` : ""}`); else if (lo === 3 && a3) out.push(`three-year-olds get ${a3}lb from older horses`); }
  if (r.sex !== "F" && r.sex !== "C") out.push(`fillies get ${r.ages === "2yo" ? 2 : 3}lb`);
  const T = (r.ages === "2yo" ? { "Group 2": "Group 1 and 2 winners carry 3lb", "Group 3": "Group 1 and 2 winners carry 5lb, Group 3 winners 3lb", Listed: "Group winners carry 5lb, Listed winners 3lb", Conditions: "Group winners carry 5lb, other winners 3lb" }
    : { "Group 2": "Group 1 winners carry 5lb, Group 2 winners 3lb", "Group 3": "Group 1 winners carry 7lb, Group 2 winners 5lb, Group 3 winners 3lb", Listed: "Group 1 and 2 winners carry 7lb, Group 3 winners 5lb, Listed winners 3lb", Conditions: "Group winners carry 7lb, Listed winners 5lb, other winners 3lb" })[r.type];
  if (T) out.push(`${T} (wins this season or last)`); if (r.type === "Novice") out.push("winners carry 7lb, double winners 14lb");
  if (r.type === "Group 1" && !out.length) out.push("level weights");
  return out.length ? out.join("; ").replace(/^./, (c) => c.toUpperCase()) + "." : "";
}
// the weight a runner carries on the card (core.js carried: level weights, less its allowances and plus any penalty; a
// handicap's from its rating), with the reason underneath
function wtCell(r, race, x) {
  const mine = !!x.you, who = mine ? C.horse(S, x.hid) || x : x, w = C.carried(S, r, race, who, mine);
  const short = w.why.map((t) => t.replace(/lb for age/, "lb age").replace(/lb fillies' allowance/, "lb filly").replace(/lb penalty.*/, "lb pen").replace(/lb out of the handicap/, "lb out"));
  return `<span class="wt"><b>${w.text}</b>${short.length ? `<i>${esc(short.join(" · "))}</i>` : ""}</span>`;
}
const kindChip = (m) => abroadChip(m) + (m.kind === "Festival" ? `<span class="chip fest">Festival</span>` : m.kind === "Premier" ? `<span class="chip prem">Premier</span>` : m.kind === "Feature" ? `<span class="chip prem">Feature race</span>` : "")
  + (m.evening ? `<span class="chip eve">Evening</span>` : "") + (m.aw ? `<span class="chip aw">All-weather</span>` : "");
// the trainer's chance chip, and how the trip, the ground and the track fit (✓ suits, ~ so-so, ✕ against, ? untested;
// an outlined mark is only a guess)
const chipHtml = (v) => `<span class="ch k${v.lv}">${v.label}${v.unsure ? " ?" : ""}</span>`;
const tick = (label, f, guess) => `<span class="tk ${{ y: "ok", m: "so", n: "no", q: "q" }[f]}${guess ? " gs" : ""}"><i>${{ y: "✓", m: "~", n: "✕", q: "?" }[f]}</i>${label}</span>`;
const fitRow = (v) => tick("Trip", v.fit.trip, v.fit.tripq) + tick(v.going && v.going !== "Standard" ? v.going : "Ground", v.fit.gr, v.fit.grq) + tick("Track", v.fit.tr, v.fit.trq);
const revs = (r) => (r && r.length ? `<div class="revs">${r.map((x, i) => `<span class="rev" style="animation-delay:${i * 0.15}s"><i>${esc(x[0])}</i>${esc(x[1])}</span>`).join("")}</div>` : "");
// colours: a rival's are the owner's own artwork; yours are a stand-in until the stable has colours of its own
const slk = (x, h) => (x.you ? `<img class="slk me" style="height:${h}px;width:${Math.round(h * 0.76)}px" src="${myIcon()}" alt="">` : `<img class="slk" style="height:${h}px;width:${Math.round(h * 0.76)}px" src="img/silks/${(D.rivals[x.s] || D.rivals[0]).pic}.webp" alt="">`);
// a rival runner's trainer, with a mark when his yard is in or out of form (the last fortnight)
const trainerTag = (x) => { if (x.you) return ""; const t = C.trainerOf(S, x), f = C.trainerForm(S, t); return `${esc(t.n)}${f.hot ? ` <span class="tform hot">in form</span>` : f.cold ? ` <span class="tform cold">out of form</span>` : ""}`; };
// (owner, 24 Nov: "you have given each colours names? Remove these": the rival owners are shown by their colours only)
const ownerOf = (x) => (x.you ? S.stable : "");
const day = (iso) => C.fmtDay(iso, S.yr);
const weekName = (w) => C.weekInfo(w).label;
const entriesOpen = (w) => w >= S.week && w <= S.week + 3;
const trackOf = (m) => (m.course === "Newmarket" ? (m.date >= "2026-06-20" && m.date <= "2026-08-31" ? "Newmarket (July Course)" : "Newmarket (Rowley Mile)") : m.course);
const lengths = (x) => (x < 0.08 ? "a nose" : x < 0.15 ? "a short head" : x < 0.3 ? "a head" : x < 0.6 ? "a neck" : x >= 20 ? "a distance" : (() => { const q = Math.round(x * 2) / 2, w = Math.floor(q); return (w ? w : "") + (q - w ? "½" : "") + (q > 1 ? " lengths" : " length"); })());
function toast(text, bad) { const t = $("toast"); t.textContent = text; t.className = "tb-toast show" + (bad ? " error" : ""); clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = "tb-toast"), 2600); }
// the trainer's one line on a horse
// (owner, 24 Nov: "the trainer comments should be more specific to this horse: a late developer, let him strengthen up")
// (owner, 26 Nov: "the messaging is often muddled, such as forward and sharp but bred to want a trip so no rush: we need
// language that doesn't muddle the horse's traits"): one trait to a sentence, each named, so maturity (when a horse is
// ready, and when it is at its best) is never confused with trip (how far it wants to race)
function unracedNote(h) {
  const k = h.k, g = h.gs, H = He(h), mat = k.mat ? g.mat : null, guess = k.mat && k.mat < 2 ? " (my first impression)" : "";
  if (h.age <= 2) return C.twoPlan(h).replace("(a first impression)", "(my first impression)");
  const trip = k.trip ? g.trip : h.trip, sure = k.trip >= 2 ? "best over" : "bred for";
  const m = mat === "l" ? `Maturity: backward${guess}. Still filling out: ${he(h)}'ll be at ${his(h)} best at ${bestAt(h, "l")}.` : mat === "e" ? `Maturity: forward${guess}. ${H}'s near the finished article: at ${his(h)} best at ${bestAt(h, "e")}.` : mat === "n" ? `Maturity: normal${guess}. ${H} should keep improving, and be at ${his(h)} best at ${bestAt(h, "n")}.` : `Maturity: not known yet.`;
  return `${m} Trip: ${sure} ${R.tripLabel(trip)}.`;
}
function note(h) {
  if (h.inj > 0) return `On the easy list. Back in ${h.inj} week${h.inj > 1 ? "s" : ""}.`;
  if (h.fresh < 50) return `${He(h)} needs a rest. Run ${him(h)} now and we risk an injury.`;
  if (h.fresh < 75) return `A bit flat after ${his(h)} last run. Another week off would do ${him(h)} good.`;
  if (h.runs === 0) return unracedNote(h);
  if (h.or == null) return `One more run and the handicapper gives ${him(h)} a rating.`;
  const d = R.dayAb(h) - h.or; if (d >= 5 && C.formStory(S, h)) return `Better than ${his(h)} mark of ${h.or}. Get the conditions right and ${he(h)}'s well treated.`;
  if (d >= 5) return h.craft < 3 || h.age <= 2 ? `Better than ${his(h)} rating of ${h.or}. It'll show as ${he(h)} learns the job.` : `I think ${he(h)} is ahead of ${his(h)} rating. Strike while we can.`;
  if (d <= -5) return `The handicapper has ${him(h)} in his grip. Easier races, or wait for ${his(h)} ground.`;
  if (h.form[h.form.length - 1] === 1) return "In great heart since winning.";
  if (h.age <= 3 && h.k.mat === 2 && h.gs.mat !== "e") return `Still growing up. ${He(h)} improves with every week.`;
  return ["Working well and ready to go.", "Eating up and bouncing.", "Same as ever. Honest as the day."][h.id % 3];
}

// ---------------------------------------------------------------- money you can see leaving and arriving
function tumble(amt) {
  const el = document.querySelector(".cs.bank"); if (!el || !amt) return;
  const r = el.getBoundingClientRect(), L = $("tumble"), tag = document.createElement("div");
  tag.className = "ktag " + (amt < 0 ? "out" : "in"); tag.textContent = (amt > 0 ? "+" : "") + money(amt);
  tag.style.top = r.bottom + 4 + "px"; tag.style.right = Math.max(6, innerWidth - r.right) + "px"; L.appendChild(tag); setTimeout(() => tag.remove(), 2300);
  if (amt < 0) for (let i = 0, n = Math.min(26, 3 + Math.round(Math.sqrt(-amt) / 9)); i < n; i++) { const c = document.createElement("i"); c.className = "coin";
    c.style.left = r.left + r.width * (0.2 + Math.random() * 0.6) + "px"; c.style.top = r.bottom - 6 + "px"; c.style.setProperty("--x", (Math.random() * 120 - 60).toFixed(0) + "px");
    c.style.setProperty("--y", (180 + Math.random() * 240).toFixed(0) + "px"); c.style.setProperty("--d", (0.8 + Math.random() * 0.8).toFixed(2) + "s"); c.style.animationDelay = (i * 0.03).toFixed(2) + "s"; L.appendChild(c); setTimeout(() => c.remove(), 2200); }
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}
// do something to the game, show the money moving, save, redraw
function act(fn) { const before = S.cash, out = fn(); const d = S.cash - before; save(); render(); if (d) tumble(d); return out; }
// On race day the results are already in the save, so the bank and the reputation shown are held back to the races
// that have been watched: the bar must not give a result away.
function seen() {
  const rd = S.rd; if (!rd) return { cash: S.cash, rep: S.rep };
  let cash = rd.cash0, rep = rd.rep0;
  rd.res.forEach((x, i) => { if (i < rd.i || (i === rd.i && UI.rd && UI.rd.stage === "result")) { cash += x.mine[0].prize + (x.hub.claimed || 0); rep += x.mine[0].rep; } });
  return { cash, rep };
}
const tierFor = (rep) => { let t = 1; for (let i = 2; i <= 5; i++) if (rep >= C.TIERS[i].rep) t = i; return t; };

// ---------------------------------------------------------------- the bar, the five ways in, the board
function drawBar() {
  const wk = C.weekInfo(S.week), cost = C.monthlyBill(S), now = seen(), t = tierFor(now.rep), nx = C.TIERS[t + 1];
  const p = nx ? Math.round((now.rep - C.TIERS[t].rep) / (nx.rep - C.TIERS[t].rep) * 100) : 100;
  $("brandWhere").textContent = S.stable;
  const bs = $("brandSilk"), u = S.colours ? myIcon(72) : ""; bs.hidden = !u; if (u && bs.getAttribute("src") !== u) bs.src = u; bs.previousElementSibling.hidden = !!u;
  $("stats").innerHTML = `<button class="cs" data-act="open" data-sheet="jockey" type="button" aria-label="The calendar"><b>${day(S.day)}</b><i>${wk.label} · ${C.dateOf(S.day, S.yr).getUTCFullYear()}</i></button>
    <button class="cs bank ${now.cash < 0 ? "kneg" : ""}" data-act="open" data-sheet="palace" data-tab="money" type="button" aria-label="Money"><b>${money(now.cash)}</b><i>${money(cost.total)} a month</i></button>
    <button class="cs krep" data-act="open" data-sheet="palace" data-tab="rep" type="button" aria-label="Reputation"><span class="kring" style="--p:${p}"><span>${t}</span></span><span class="t"><b>${C.TIERS[t].n}</b><i>${nx ? `${now.rep} of ${nx.rep}` : `${now.rep} points`}</i></span></button>`;
}
function badges() {
  const td = C.todos(S), n = (k) => { const x = td.find((q) => q.k === k); return x ? x.n || 1 : 0; }, unread = S.news.filter((x) => !x.read).length;
  return { td, stables: 0, warren: n("report"), tatts: n("sale") ? "Sale on" : 0, stud: n("cover") + n("box"), races: C.runners(S).length, money: n("bank") ? "!" : 0, unread };
}
function drawNav() {
  const b = badges(), dot = { stables: b.stables, palace: b.money, more: (b.warren ? 1 : 0) + (b.tatts ? 1 : 0) + (b.stud ? 1 : 0) + (b.unread ? 1 : 0) };
  const on = UI.sheet ? (NAV.some((n) => n[0] === UI.sheet) ? UI.sheet : "more") : "map";
  $("nav").innerHTML = NAV.map(([id, label, svg]) => `<button type="button" data-act="${id === "map" ? "close" : "open"}" data-sheet="${id}"${id === "palace" ? ' data-tab="money"' : ""} class="${on === id ? "on" : ""}">${svg}<span>${label}</span>${dot[id] && !S.rd ? `<i class="dot">${dot[id]}</i>` : ""}</button>`).join("");
}
function drawBoard() {
  const b = badges(), tag = { stables: b.stables && `${b.stables} ready to run`, warren: b.warren && "New report", tatts: b.tatts && "Sale on", stud: b.stud && `${b.stud} to do`, races: b.races && `${b.races} runner${b.races > 1 ? "s" : ""}` };
  const st = {}; for (const id of ["warren", "palace", "jockey", "tatts", "stables", "stud", "races"]) st[id] = tag[id] ? "next" : "open";
  B.states = st; B.setStates(st); UI.tags = tag;
  for (const id of Object.keys(tag)) { const el = id === "races" ? $("races") : B.stage.querySelector(`.loc[data-id="${id}"]`), nt = el && el.querySelector(".nexttag"); if (nt && tag[id]) nt.textContent = tag[id]; }
}
// On a phone the board fills the space between the bar and this week's card (so the card never hides a place) and
// slides sideways. A place off the side that needs something gets a pointer at the edge: a tap slides the board to it.
let dockH = -1;
function fitBoard() {
  const phone = matchMedia("(max-width: 860px)").matches, h = phone ? (UI.sheet ? dockH : $("dock").offsetHeight) : -2;
  if (h === dockH) return; dockH = h;
  document.documentElement.style.setProperty("--dock-h", h + "px"); B.fit(); centre(); drawEdges();
}
function centre() { if (B.view.classList.contains("pan")) B.view.scrollLeft = (UI.panX || 800) * B.scale - B.view.clientWidth / 2; }
function drawEdges() {
  const box = $("edges"), v = B.view; if (!v.classList.contains("pan") || UI.sheet) { box.innerHTML = ""; return; }
  const r = v.getBoundingClientRect(), tags = UI.tags || {}, L = [], Rr = [];
  for (const id of Object.keys(tags)) { if (!tags[id]) continue; const p = B.placeOf(id), x = p.at[0] * B.scale - v.scrollLeft, y = r.top + p.at[1] * B.scale;
    if (x < 30) L.push({ id, y, p }); else if (x > r.width - 30) Rr.push({ id, y, p }); }
  const side = (list, cls) => { list.sort((a, b) => a.y - b.y); let last = -99; return list.map((e) => { const y = Math.min(r.bottom - 34, Math.max(r.top + 8, e.y - 15, last + 36)); last = y;
    return `<button type="button" class="edge ${cls}" style="top:${y.toFixed(0)}px" data-act="pan" data-id="${e.id}">${cls === "l" ? "‹ " : ""}${esc(e.p.title)}${cls === "r" ? " ›" : ""}</button>`; }).join(""); };
  box.innerHTML = side(L, "l") + side(Rr, "r");
}
B.view.addEventListener("scroll", () => { UI.panX = (B.view.scrollLeft + B.view.clientWidth / 2) / B.scale; requestAnimationFrame(drawEdges); }, { passive: true });
addEventListener("resize", () => { dockH = -1; setTimeout(fitBoard, 60); });
// a tap on a place goes straight to its screen (the board's own preview card is not used here)
B.onChoose = (id) => { if (!id) return; B.choose(null); open(id); };
B.cardFor = (id) => ({ title: (PLACE[id] || {}).title || "" });

// ---------------------------------------------------------------- this week: the card on the board
const TDI = { route: "horse-head", enter: "horse-head", sale: "gavel", report: "stopwatch", cover: "horseshoe", box: "stable", bank: "two-coins", name: "quill-ink" };
// The gold button: today's racing if you have runners, else the next day (on the last day of a week, its end)
function goLabel() { const n = C.todayRunners(S).length;
  if (S.rd) return "Back to the races";
  if (n) return `To the races <small>${n} runner${n > 1 ? "s" : ""} today</small>`;   // (owner, 24 Nov)
  if (C.lastDay(S)) return S.week === C.NW ? "The new season" : C.isWinter(S.week) ? "End of the month" : "End of the week";
  return `Next day <small>${day(C.addDays(S.day, 1))}</small>`; }
// The skip button: straight to the next thing that matters (your next race day, or the week's end and its report)
function skipLabel() {
  if (S.rd || C.todayRunners(S).length || C.lastDay(S)) return "";
  const n = C.nextMoment(S); if (n.day === C.addDays(S.day, 1) && n.why === "race") return "";
  return n.why === "race" ? `Skip to ${day(n.day)}<small>${esc(n.h.n)} runs</small>` : `Skip to ${C.isWinter(S.week) ? "month" : "week"}'s end<small>${day(n.day)}</small>`;
}
// THE SALES (owner, 25 Nov: "the narrative of when the sales are needs to be clearer, at the moment it's too easy to miss"):
// the dock always says which sale is on now, or which is coming and when (up to a month ahead), at the top, in gold.
function saleRow() {
  if (S.sale) { const left = S.sale.lots.filter((l) => !l.done).length, end = C.weekInfo(S.week).b;
    return `<li class="salerow"><button type="button" data-act="open" data-sheet="tatts"><span class="ic sale">${ico("gavel")}</span><span class="tx"><b>On now at Tattersalls: ${esc(S.sale.name)}</b><span>${left ? `${left} lot${left > 1 ? "s" : ""} to bid on` : "Every lot sold"}${end ? ` · closes ${day(end)}` : ""}</span></span>${ARR}</button></li>`; }
  const w = Object.keys(C.SALES).map(Number).sort((a, b) => a - b).find((x) => x > S.week); if (!w || w > S.week + 4) return "";
  const x = C.SALES[w], n = w - S.week;
  return `<li class="salerow next"><button type="button" data-act="open" data-sheet="tatts"><span class="ic sale">${ico("gavel")}</span><span class="tx"><b>${n === 1 ? "Next week" : `In ${n} weeks`}: ${esc(x.name)}</b><span>${C.fmtSpan(w, S.yr)} · ${esc(x.blurb)}</span></span>${ARR}</button></li>`;
}
function drawDock() {
  const wk = C.weekInfo(S.week), b = badges(), run = C.runners(S), rows = [];
  if (S.rd) rows.push(`<li><button type="button" data-act="open" data-sheet="raceday"><span class="ic run">${ico("checkered-flag")}</span><span class="tx"><b>At the races</b><span>Race ${S.rd.i + 1} of ${S.rd.res.length}</span></span>${ARR}</button></li>`);
  else {
    const today = C.todayRunners(S);
    if (today.length) rows.push(`<li><button type="button" data-act="open" data-sheet="races"><span class="ic run">${ico("checkered-flag")}</span><span class="tx"><b>Race day: ${today.length} runner${today.length > 1 ? "s" : ""} today</b><span>${today.map((x) => esc(x.h.n) + " at " + x.r.m.course + ", " + x.r.time).join(" · ")}</span></span>${ARR}</button></li>`);
    else if (run.length) rows.push(`<li><button type="button" data-act="open" data-sheet="races"><span class="ic run">${ico("checkered-flag")}</span><span class="tx"><b>${run.length} runner${run.length > 1 ? "s" : ""} this week</b><span>${run.map((x) => esc(x.h.n) + " · " + day(x.r.m.date) + " at " + x.r.m.course).join(" · ")}</span></span>${ARR}</button></li>`);
    const sr = saleRow(); if (sr) rows.unshift(sr);
    for (const t of b.td.filter((t) => t.k !== "enter" && (t.k !== "sale" || t.act))) rows.push(`<li><button type="button" ${t.act ? `data-act="${t.act}"${t.hid ? ` data-h="${t.hid}"` : ""}${t.rid ? ` data-r="${t.rid}"` : ""}` : t.hid ? `data-act="openHorse" data-h="${t.hid}"` : `data-act="open" data-sheet="${t.go}"`}${t.go === "palace" ? ' data-tab="money"' : ""}><span class="ic">${ico(TDI[t.k])}</span><span class="tx"><b>${esc(t.text)}</b><span>${esc(t.sub)}</span></span>${ARR}</button></li>`);
    if (b.unread) rows.push(`<li><button type="button" data-act="open" data-sheet="news"><span class="ic quiet">${ico("scroll-unfurled")}</span><span class="tx"><b>${b.unread} new in the post</b><span>${esc(S.news.find((x) => !x.read).title)}</span></span>${ARR}</button></li>`);
    if (!rows.length) rows.push(`<li><button type="button" data-act="open" data-sheet="jockey"><span class="ic quiet">${ico("calendar")}</span><span class="tx"><b>Nothing needs doing</b><span>Look ahead in the calendar, or move on.</span></span>${ARR}</button></li>`);
  }
  // on a computer the card is a column beside the board, with room for the week's note and the string at a glance
  const str = S.rd ? "" : S.horses.map((h) => { const r = C.nextEntry(S, h);
    return `<button type="button" data-act="openHorse" data-h="${h.id}">${coat(h)}<span class="tx"><b>${esc(h.n)}${dslH(h)}</b><span class="${r ? "go" : ""}">${h.inj > 0 ? `Off for ${h.inj} week${h.inj > 1 ? "s" : ""}` : r ? `Runs ${day(r.m.date)} · ${esc(r.m.course)} · ${r.dist}` : h.fresh < 75 ? "Resting after a run" : "Ready · no race entered"}</span></span><span class="rtg">${h.or != null ? h.or : "–"}</span></button>`; }).join("");
  $("dock").className = "dock" + (UI.dockShut ? " shut" : "");
  $("dock").innerHTML = `<button class="dock-h" type="button" data-act="dock" aria-expanded="${!UI.dockShut}"><span class="t"><span class="k">${wk.label} · ${C.fmtSpan(S.week, S.yr)} · ${wk.phase}</span><b>${esc(wk.title)}</b></span>
      <span class="count">${rows.length}</span><span class="chev">${ARR}</span></button>
    ${wk.note ? `<p class="dock-note">${esc(wk.note)}</p>` : ""}
    <ul class="todo">${rows.slice(0, 5).join("")}</ul>
    <div class="dock-str">${S.rd ? "" : `<div class="k">Your string · ${S.horses.length} of ${T().boxes} boxes</div>${str || `<p class="dock-note">No horses in training.</p>`}`}</div>
    <div class="dock-go">${skipLabel() ? `<button class="ghostb skipb" type="button" data-act="skip">${skipLabel()}</button>` : ""}<button class="gold" type="button" data-act="advance">${goLabel()}${ARR}</button></div>`;
}

// ---------------------------------------------------------------- sheets
function open(id, tab, extra) {
  if (S.rd) id = "raceday";                                      // race day is watched through before anything else
  if (id === "map") return close();
  if (!PLACE[id]) id = "more";
  UI.sheet = id; UI.horse = null; UI.lot = null; UI.picker = null; UI.tile = "trip"; if (tab) UI.tab[id] = tab;
  if (id === "raceday" && !UI.rd) UI.rd = { stage: "card" };
  if (id === "jockey" && !extra) UI.calWeek = S.week;
  if (id === "tatts") S.saleSeen = true;
  if (id === "news") { UI.postFresh = new Set(S.news.filter((n) => !n.read)); UI.postAll = false; S.news.forEach((n) => (n.read = true)); save(); setTimeout(drawNav, 0); }
  Object.assign(UI, extra || {}); render(); $("shBody").scrollTop = 0;
}
function close() { if (S.rd) return open("raceday"); UI.sheet = null; UI.horse = null; UI.lot = null; UI.picker = null; render(); }
function drawSheet() {
  const id = UI.sheet, wrap = $("sheetWrap");
  document.body.classList.toggle("sheet-open", !!id); B.covered = !!id; B.setInPlace(id && B.placeOf(id) ? id : null);
  if (!id) { wrap.hidden = true; return; }
  const P = PLACE[id], tab = UI.tab[id] || (P.tabs && P.tabs[0][0]);
  wrap.hidden = false;
  let kicker = P.kicker, title = P.title;
  if (id === "report" && UI.report) kicker = `${weekName(UI.report.week)} · ${C.fmtSpan(UI.report.week, UI.report.yr)}`;
  if (id === "raceday" && S.rd) { const x = S.rd.res[S.rd.i], r = C.RACES[x.hub.rid]; kicker = `Race ${S.rd.i + 1} of ${S.rd.res.length} · ${day(r.m.date)} · ${trackOf(r.m)}`; title = r.name; }
  $("shKicker").textContent = kicker; $("shTitle").textContent = title; $("shMedal").innerHTML = P.medal;
  const pl = B.placeOf(id); B.paintPic($("shPic"), P.pic || (pl && pl.pic) || WHOLE, 0.72);
  $("shCloseT").textContent = id === "report" ? "Close" : "Back to the map"; $("shCloseT").parentNode.hidden = id === "raceday";
  const tabs = $("shTabs"); tabs.hidden = !P.tabs || !!UI.horse;
  if (P.tabs) tabs.innerHTML = P.tabs.map(([k, l]) => `<button type="button" data-act="tab" data-tab="${k}" class="${k === tab ? "on" : ""}">${l}</button>`).join("");
  const key = [id, tab, UI.horse, UI.lot, UI.calWeek, S.rd ? S.rd.i + (UI.rd || {}).stage : ""].join("/"), body = $("shBody"), keep = key === UI.key ? body.scrollTop : 0; UI.key = key;
  const foot = $("shFoot"); foot.hidden = true; foot.innerHTML = "";
  $("main").innerHTML = SCREEN[id](tab);
  body.scrollTop = keep;
  for (const el of $("main").querySelectorAll("[data-pic]")) { const q = B.placeOf(el.dataset.pic); B.paintPic(el, (q && q.pic) || WHOLE, 0.5); }
  if (UI.scrollTo) { const el = $("main").querySelector(UI.scrollTo); if (el) el.scrollIntoView({ block: "center" }); UI.scrollTo = null; }
  if (UI.after) { const f = UI.after; UI.after = null; f(); }
  wireLots();
}
function wireLots() {
  const lc = $("lcar");
  if (lc) { const step = () => (lc.children[0] ? lc.children[0].offsetWidth + 12 : 1), i0 = +lc.dataset.i || 0;
    lc.scrollLeft = i0 * step();
    lc.addEventListener("scroll", () => { const i = Math.max(0, Math.min(lc.children.length - 1, Math.round(lc.scrollLeft / step()))), n = $("lcN"); if (n) n.textContent = `${i + 1} of ${lc.children.length}`; UI.carI = +lc.children[i].dataset.l; }, { passive: true }); }
  const pg = $("main").querySelector(".catpg");
  if (pg && UI.lot) { let x0 = null, y0 = 0;
    pg.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    pg.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6 || e.target.closest(".abar,.tripb,.ctabs")) return;
      const b = $("main").querySelector(`.lpnav .lcb[aria-label="${dx < 0 ? "The next lot" : "The lot before"}"]`); if (b && !b.disabled) ACT.lot({ l: b.dataset.l }); }, { passive: true }); }
}
function footer(html) { const f = $("shFoot"); f.hidden = false; f.innerHTML = html; }
const SCREEN = {};

// ---------------------------------------------------------------- the calendar (the Jockey Club)
function raceRow(r, m) {
  const mine = S.horses.find((h) => h.entries[m.date] === r.id), past = m.week < S.week || (m.week === S.week && (m.date < S.day || (m.date === S.day && S.raced === S.day))), canSee = !past && entriesOpen(m.week);
  let a = "";
  if (mine) a = `<span class="kmine"><span>✓ ${esc(mine.n)}</span>${past || C.declared(S, r) ? (past ? "" : `<i class="decl">Declared</i>`) : `<button type="button" data-act="withdraw" data-h="${mine.id}" data-r="${r.id}" aria-label="Withdraw ${esc(mine.n)}">×</button>`}</span>`;
  else if (canSee) a = `<button class="btn sm ${S.horses.some((h) => !h.inj && !C.barred(S, h, r)) ? "" : "line"}" type="button" data-act="pickRace" data-r="${r.id}">${S.horses.some((h) => !h.inj && !C.barred(S, h, r)) ? "Enter" : "Field"}</button>`;
  return `<div class="krace ${r.big && r.type !== "Handicap" ? "big" : ""}" id="race-${r.id}"><span class="tm">${r.time}</span><div class="krt"><b>${esc(r.name)}</b><div class="ln">${typeChip(r)}<span>${cond(r)}</span></div></div><span class="pz">${money(r.prize)}</span><span class="act">${a}</span></div>`;
}
function meetRow(m) {
  const openIt = !!UI.meet[m.i], can = m.week >= S.week ? S.horses.filter((h) => !h.inj && m.races.some((r) => !C.barred(S, h, r))).length : 0, inn = S.horses.filter((h) => h.entries[m.date] != null && C.RACES[h.entries[m.date]].m === m).length;
  const big = m.races.filter((r) => r.big && r.type !== "Handicap" && r.type !== "Conditions").map((r) => r.name);
  const going = m.week === S.week ? `<span class="chip kgoing">${S.going[m.i]}</span>` : "";
  return `<div class="meet ${openIt ? "open" : ""} ${m.kind === "Festival" ? "fest" : ""}" id="meet-${m.i}"><button type="button" data-act="meet" data-m="${m.i}" aria-expanded="${openIt}">
      <div class="mt"><b>${esc(trackOf(m))}</b><i>${esc(m.name)}${big.length ? " · " + esc(big.slice(0, 3).join(", ")) : ""}</i><div class="cps">${bigChip(m)}${kindChip(m)}${going}<span class="chip">${m.races.length} races</span></div></div>
      ${inn ? `<span class="can in">${inn} entered</span>` : can && entriesOpen(m.week) ? `<span class="can">${can} can run</span>` : ""}<svg class="chv" viewBox="0 0 10 16" aria-hidden="true"><path d="M1.6 0 0 1.6 6.4 8 0 14.4 1.6 16l8-8z"/></svg></button>
    ${openIt ? `<div class="kraces">${m.races.map((r) => raceRow(r, m)).join("")}</div>` : ""}</div>`;
}
SCREEN.jockey = (tab) => {
  if (tab === "season") return seasonView();
  if (tab === "big") return bigView();
  if (tab === "results") return resultsView();
  if (tab === "jockeys") return jockeysView();
  if (tab === "trainers") return trainersView();
  if (tab === "rankings") return rankView();
  const w = UI.calWeek, wk = C.weekInfo(w), ms = C.MEETS_OF[w - 1], days = {};
  for (const m of ms) (days[m.date] = days[m.date] || []).push(m);
  const rel = w === S.week ? "This week" : w < S.week ? "Already run" : w === S.week + 1 ? "Next week" : `In ${w - S.week} weeks`;
  return `<div class="wkbar"><button class="nv" type="button" data-act="calWeek" data-w="${w - 1}" ${w <= 1 ? "disabled" : ""} aria-label="The week before">${BACK}</button>
      <div class="w"><i>${wk.label} · ${C.fmtSpan(w, S.yr)} · ${rel}</i><b>${esc(wk.title)}</b></div>
      ${w !== S.week ? `<button class="btn sm line now" type="button" data-act="calWeek" data-w="${S.week}">Today</button>` : ""}
      <button class="nv" type="button" data-act="calWeek" data-w="${w + 1}" ${w >= C.NW ? "disabled" : ""} aria-label="The week after"><svg viewBox="0 0 10 16"><path d="M1.6 0 0 1.6 6.4 8 0 14.4 1.6 16l8-8z"/></svg></button></div>
    ${wk.note ? `<p class="lede">${esc(wk.note)}</p>` : ""}
    ${w > S.week + 3 ? tip("entries", "When entries open", "Entries open three weeks before a race. You can look as far ahead as you like.") : ""}
    ${Object.keys(days).sort().map((d) => `<div class="kday">${day(d)}</div>${days[d].map(meetRow).join("")}`).join("")}`;
};
function seasonView() {
  let html = `<p class="lede">The racing year: <b>33 weeks on the turf</b> from the Lincoln to the November Handicap, then winter on the all-weather. Tap a week to see its meetings.</p>`, phase = "";
  for (const wk of C.WEEKS) {
    if (wk.phase !== phase) { phase = wk.phase; html += `<div class="phase">${phase}</div>`; }
    const mine = S.horses.filter((h) => C.entriesIn(h, wk.w).length).length;
    html += `<button class="wk ${wk.w < S.week ? "past" : wk.w === S.week ? "now" : ""}" type="button" data-act="calWeek" data-w="${wk.w}" data-tab="week" id="wk-${wk.w}"><span class="n"><b>${wk.label}</b><i>${C.fmtSpan(wk.w, S.yr)}</i></span>
      <span class="t"><b>${esc(wk.title)}</b>${wk.g1.length ? `<i>${esc(wk.g1.join(" · "))}</i>` : ""}<span>${wk.n} meetings${wk.winter ? " over the month" : ""}</span></span>
      ${C.SALES[wk.w] ? `<span class="ksale">${ico("gavel")}Sale</span>` : ""}${mine ? `<span class="kmine">${mine} entered</span>` : ""}${wk.w === S.week ? `<span class="ktag">Now</span>` : ""}</button>`;
  }
  return html;
}
const BIGF = [["g1", "Group 1", (r) => r.type === "Group 1" || r.type === "Group 1 handicap"], ["abroad", "Abroad", (r) => !!C.abroadOf(r)], ["g23", "Group 2 and 3", (r) => r.type === "Group 2" || r.type === "Group 3"], ["l", "Listed", (r) => r.type === "Listed"], ["hh", "Heritage handicaps", (r) => r.type === "Heritage handicap"], ["s", "Sales races", (r) => r.type === "Sales race"]];
function bigView() {
  const f = BIGF.find((x) => x[0] === UI.big) || BIGF[0], list = C.RACES.filter(f[2]);
  return `<div class="kfilters">${BIGF.map(([k, l]) => `<button type="button" data-act="big" data-k="${k}" class="${k === f[0] ? "on" : ""}">${l}</button>`).join("")}</div>
    <p class="lede">${list.length} races through the year. Tap one to see its meeting.</p>
    ${list.map((r) => { const w = r.m.week, d = w - S.week, won = S.trophies.some((t) => t.race === r.name); return `<button class="bigr ${d < 0 ? "past" : ""}" type="button" data-act="goRace" data-r="${r.id}"><span class="d">${day(r.m.date)}<br>${d < 0 ? "Run" : d === 0 ? "This week" : `In ${d} wk`}</span>
      <span class="t"><b>${esc(r.name)}${won ? ` <span class="ktg">Won</span>` : ""}</b><i>${esc(r.m.course)} · ${r.dist} · ${r.ages}${SEXT[r.sex]}</i></span><span class="pz">${money(r.prize)}</span></button>`; }).join("")}`;
}

// ---------------------------------------------------------------- your horses (the stables)
const weeksTo = (r) => { const w = r.m.week - 3 - S.week; return w <= 0 ? "now" : w === 1 ? "next week" : w <= 8 ? `in ${w} weeks` : "three weeks before"; };
function planLine(h) {
  const nx = C.nextEntry(S, h), rid = nx && nx.m.week === S.week ? nx.id : null;
  if (h.inj > 0) return `<div class="plan"><div class="p"><b>On the easy list</b>Back in ${h.inj} week${h.inj > 1 ? "s" : ""}.</div></div>`;
  if (rid != null) { const r = C.RACES[rid], v = C.view(S, h, r);
    const jk = C.bookedFor(S, h, r);
    return `<div class="plan run"><div class="p"><b>Runs ${day(r.m.date)} at ${esc(r.m.course)}</b>${esc(r.name)} · ${r.dist} · ${money(r.prize)}<button class="jrow" type="button" data-act="pickJock" data-h="${h.id}" data-r="${r.id}">${jk ? `Ridden by <b>${esc(jk.n)}</b>${jk.claim ? ` (${jk.claim}lb)` : ""}` : "No jockey booked"} · change</button></div>${chipHtml(v)}${C.declared(S, r) ? `<span class="declt">Declared</span>` : `<button class="x" type="button" data-act="withdraw" data-h="${h.id}" data-r="${r.id}" aria-label="Withdraw">×</button>`}</div>`; }
  const later = nx, pn = C.onPlan(S, h) && planNext(h), pr = C.routePrompts(S).find((x) => x.h === h);
  if (pr && !later) return `<div class="plan run"><div class="p"><b>${esc(pr.text)}</b>${esc(pr.sub)}</div>${pr.k === "enter" && !pr.why ? `<button class="btn sm" type="button" data-act="enter" data-h="${h.id}" data-r="${pr.r.id}">Enter</button>` : pr.k === "enter" ? "" : `<button class="btn sm" type="button" data-act="pickHorse" data-h="${h.id}">Find a race</button>`}</div>`;
  const ns = !pn && C.nextStage(S, h), rt = C.routeOf(h), deb = rt && !h.runs && rt.stages.find((x) => x.step && x.yr === S.yr);
  if (deb && !later) return `<div class="plan"><div class="p"><b>On ${his(h)} route: ${esc(deb.txt.toLowerCase())}</b>From ${C.fmtDay(S.day.slice(0, 4) + "-" + deb.from, S.yr)}. Then ${ns ? esc(C.theRace(ns)) : "the route"}.</div><button class="btn sm line" type="button" data-act="horse" data-h="${h.id}" data-t="plan">The route</button></div>`;
  if (ns && !later) return `<div class="plan"><div class="p"><b>On ${his(h)} route: ${esc(C.theRace(ns))}</b>${day(ns.m.date)} at ${esc(ns.m.course)}. Entries open ${weeksTo(ns)}.</div><button class="btn sm line" type="button" data-act="pickHorse" data-h="${h.id}">Find a race</button></div>`;
  if (pn && !later) return `<div class="plan"><div class="p"><b>On the season plan</b>Next: ${day(pn.m.date)}, ${esc(pn.name)}, ${esc(pn.m.course)}. Entered three weeks before.</div><button class="btn sm line" type="button" data-act="horse" data-h="${h.id}" data-t="plan">The plan</button></div>`;
  const lt = later ? `Entered ${day(later.m.date)}: ${esc(later.name)}, ${esc(later.m.course)}` : h.fresh < 75 ? "Resting. Freshness comes back week by week." : "Fresh and ready.";
  return `<div class="plan"><div class="p"><b>${later ? "Nothing this week" : "No race entered"}</b>${lt}</div><button class="btn sm" type="button" data-act="pickHorse" data-h="${h.id}">Find a race</button></div>`;
}
// ---------------------------------------------------------------- the season plan (owner, 23 Nov: "annual paths ... with trainer recommendation")
const planNext = (h) => { const id = h.plan.rids.find((rid) => C.RACES[rid].m.date >= S.day && !(h.rec || []).some((x) => x.yr === S.yr && x.rid === rid)); return id != null ? C.RACES[id] : null; };
function planRow(h, r, why, status) {
  return `<button class="bigr plr ${status.cls || ""}" type="button" data-act="goRace" data-r="${r.id}"><span class="d">${day(r.m.date)}</span>
    <span class="t"><b>${esc(r.name)}</b><i>${esc(r.m.course)} · ${r.dist}${r.hcap && r.band ? ` · ${esc(r.band)}` : r.name.includes(r.type) ? "" : ` · ${esc(r.type)}`}${why ? ` · <em>${esc(why)}</em>` : ""}</i></span><span class="pz">${status.t || money(r.prize)}</span></button>`;
}
function planStatus(h, rid) {
  const r = C.RACES[rid], run = (h.rec || []).find((x) => x.yr === S.yr && x.rid === rid);
  if (run) return { cls: "past", t: run.pos === 1 ? "Won" : `${run.pos}${ordinal(run.pos)} of ${run.of}` };
  if (r.m.date < S.day) return { cls: "past", t: "Missed" };
  if (h.entries[r.m.date] === rid) return { cls: "in", t: "Entered" };
  return {};
}
// THE ROUTE BOARD: the big targets across this season and next, as a mood board. The assistant trainer's routes
// (★ his pick) to choose from; once one is chosen each stage can be swapped for an alternative or dropped, and any big
// race added. The season plan below is built around this season's races.
const SEASONW = (y) => (y === S.yr ? "This season" : "Next season");
const short = (d, yr) => C.fmtDay(d, yr).replace(/^\w+ /, "");
const WN = ["Realistic", "A stretch", "A big ask", "Dreaming"];
function stageCard(h, x, i, edit) {
  const nx = x.yr !== S.yr ? `<small>next season</small>` : "", xs = (sw) => (edit ? `<span class="x">${sw}<button type="button" data-act="routeDrop" data-h="${h.id}" data-i="${i}" aria-label="Drop">×</button></span>` : "");
  if (x.step) return `<div class="rrow step"><span class="d">${short(S.day.slice(0, 4) + "-" + x.from, S.yr)}${nx}</span><span class="t"><b>${esc(x.txt)}</b><i>until ${short(S.day.slice(0, 4) + "-" + x.to, S.yr)}</i></span>${xs("")}</div>`;
  const r = C.RACES[x.rid], ok = C.canStage(S, h, r, x.yr), run = x.yr === S.yr && (h.rec || []).find((q) => q.yr === S.yr && q.rid === r.id), w = C.edgeWord(C.stageEdge(S, h, r, x.yr));
  return `<div class="rrow ${run ? "done" : !ok ? "gone" : ""} ${/^Group 1/.test(r.type) ? "g1" : ""}"><span class="d">${short(r.m.date, x.yr)}${nx}</span><span class="t"><b>${esc(r.name)}</b><i>${esc(r.m.course)} · ${r.dist} · ${esc(r.type)}</i></span>
    <span class="w w${WN.indexOf(w)}">${run ? (run.pos === 1 ? "Won" : `${run.pos}${ordinal(run.pos)}`) : ok ? w : "Gone"}</span>${xs(x.alts && x.alts.length > 1 ? `<button type="button" data-act="routeSwap" data-h="${h.id}" data-i="${i}">Swap</button>` : "")}</div>`;
}
function routeBoard(h) {
  const rt = C.routeOf(h), sugg = C.routesFor(S, h), add = `<div class="radd"><button type="button" data-act="pickTarget" data-h="${h.id}" data-f="">+ A race this season</button><button type="button" data-act="pickTarget" data-h="${h.id}" data-f="1">+ Next season</button></div>`;
  if (rt && !UI.routeLook) return `<div class="route on"><div class="rh"><span><i>${his(h)} route</i><b>${esc(rt.n)}</b></span></div>
      <div class="rlist">${rt.stages.map((x, i) => stageCard(h, x, i, true)).join("")}</div>${add}
      <div class="rfoot">${sugg.length ? `<button type="button" data-act="routeLook" data-k="${sugg[0].id}">Other routes</button>` : ""}<button type="button" data-act="routeClear" data-h="${h.id}">Drop the route</button></div></div>`;
  if (!sugg.length) return `<div class="route"><div class="rh"><span><i>Season targets</i><b>Nothing big for now</b></span></div><p class="pk-note">Your trainer doesn't see a big race within reach yet. Add one yourself if you like.</p>${add}</div>`;
  const look = sugg.find((x) => x.id === UI.routeLook) || sugg[0], others = sugg.filter((x) => x !== look);
  return `<div class="route"><div class="rh"><span><i>${look === sugg[0] ? "Your trainer suggests" : "Another way"}</i><b>${esc(look.n)}</b></span></div>
    <p class="rsay">${esc(look.say)}</p>
    <div class="rlist">${look.stages.map((x, i) => stageCard(h, x, i, false)).join("")}</div>
    <div class="rows"><button class="btn" type="button" data-act="routeGo" data-h="${h.id}" data-k="${look.id}">Use this route</button></div>
    ${others.length || rt ? `<div class="rfoot"><span>Or:</span>${others.map((x) => `<button type="button" data-act="routeLook" data-k="${x.id}">${esc(x.n)}</button>`).join("")}${rt ? `<button type="button" data-act="routeLook" data-k="">Keep ${esc(rt.n.toLowerCase())}</button>` : ""}</div>` : ""}</div>`;
}
function tgtBox(h, r, fut, label, empty) {
  const yr = fut ? S.yr + 1 : S.yr;
  return `<div class="tgt ${r ? "on" : ""} ${fut ? "fut" : ""}">${r ? `<span class="t"><i>${label}</i><b>${esc(r.name)}</b><small>${C.fmtDay(r.m.date, yr)} · ${esc(r.m.course)} · ${r.dist} · ${money(r.prize)}</small></span>
      <span class="b"><button class="btn sm line" type="button" data-act="pickTarget" data-h="${h.id}" data-f="${fut}">Change</button><button class="btn sm line" type="button" data-act="setTarget" data-h="${h.id}" data-r="" data-f="${fut}">Clear</button></span>`
    : `<span class="t"><i>${label}</i><small>${empty}</small></span><span class="b"><button class="btn sm ${fut ? "line" : ""}" type="button" data-act="pickTarget" data-h="${h.id}" data-f="${fut}">Set a target</button></span>`}</div>`;
}
function planSection(h) {
  if (h.age < 2) return "";
  const on = C.onPlan(S, h), look = UI.planK || (on ? null : "plan"), tg = C.targetOf(S, h), fu = C.futureOf(S, h);
  const cut = (list) => { const n = UI.planAll ? list.length : Math.min(list.length, 4); return { show: list.slice(0, n), more: list.length - n }; };
  const moreBtn = (m) => (m > 0 ? `<button class="plmore" type="button" data-act="planAll">Show all ${m} more run${m === 1 ? "" : "s"}</button>` : "");
  // (owner, 30 Nov: "better race planning": season targets, a race finder, a trainer who pitches each run right)
  const L = C.levelOf(S, h);
  let b = `<div class="sec"><h2>Where next</h2><span>your trainer</span></div><div class="panel lvl"><p class="quote" style="margin:0">“${esc(L.text)}”</p>
      <div class="rows" style="margin-top:10px"><button class="btn line" type="button" data-act="finder" data-h="${h.id}">Every race open to ${him(h)}</button></div></div>
    <div class="sec"><h2>Season targets</h2><span>the big races ${he(h)}'s aimed at, and the way there</span></div>${routeBoard(h)}
    <div class="sec"><h2>Season plan</h2><span>${on ? esc(C.PLANS.find((x) => x[0] === h.plan.k)[1]) : "from your trainer"}</span></div>`;
  if (on && !look) {
    const all = h.plan.rids.filter((rid) => planStatus(h, rid).cls !== "past"), c = cut(all);
    b += `<div class="kraces plist">${c.show.map((rid) => planRow(h, C.RACES[rid], (h.plan.why || {})[rid] || "", planStatus(h, rid))).join("")}</div>${moreBtn(c.more)}
      <div class="rows" style="margin-top:8px"><button class="btn line" type="button" data-act="planLook" data-k="${h.plan.k}">Change the plan</button><button class="btn line" type="button" data-act="planDrop" data-h="${h.id}">Stop the plan</button></div>`;
    return b;
  }
  const p = C.planFor(S, h, look);
  b += `<div class="kfilters">${C.PLANS.map(([k, n]) => `<button type="button" data-act="planLook" data-k="${k}" class="${k === look ? "on" : ""}">${n}${k === "plan" ? " ★" : ""}</button>`).join("")}</div>
    <p class="rsay">${esc(p.say)} <b>${p.runs} run${p.runs === 1 ? "" : "s"}.</b></p>`;
  if (!p.list.length) return b + (on ? `<div class="rows"><button class="btn line" type="button" data-act="planLook" data-k="">Back to the plan</button></div>` : "");
  const c = cut(p.list);
  b += `<div class="kraces plist">${c.show.map((x) => planRow(h, x.r, x.why, x.fixed ? { cls: "in", t: "Entered" } : x.tgt ? { cls: "tg" } : {})).join("")}</div>${moreBtn(c.more)}
    <p class="pk-note">Follow it and the yard makes each entry three weeks ahead, and moves the plan on if the ground or the race goes wrong.</p>
    <div class="rows"><button class="btn" type="button" data-act="planGo" data-h="${h.id}" data-k="${look}">Follow this plan</button>${on ? `<button class="btn line" type="button" data-act="planLook" data-k="">Keep the current plan</button>` : ""}</div>`;
  return b;
}
function horseCard(h) {
  return `<div class="hcard" id="h-${h.id}"><button class="top" type="button" data-act="horse" data-h="${h.id}">${hpic(h)}<span class="id"><b>${esc(h.n)}</b><i>${who(h)}${lastRan(h)}</i>${formLine(h)}</span>${rated(h)}</button>
    <div class="hkey">${ability(h)}${primary(h)}</div>
    <div class="kfacts">${freshHtml(h)}</div><p class="say">“${note(h)}”</p>${planLine(h)}</div>`;
}
SCREEN.stables = () => {
  if (UI.horse) { const h = C.horse(S, UI.horse); if (h) return horseView(h, "mine"); UI.horse = null; }
  const free = C.boxesFree(S);
  return `<div class="sec"><h2>In training</h2><span>${S.horses.length} of ${T().boxes} boxes${free > 0 ? ` · ${free} free` : " · full"}</span></div>
    ${S.horses.length ? `<div class="rows">${S.horses.map(horseCard).join("")}</div>` : `<div class="empty">The yard is empty. Tattersalls is the place to start.</div>`}
    ${tip("bar", "How the bar works", `<b>The bar</b> is the trainer's view of ability: solid green up to what a horse can run to now, lighter green on to what it could become, shaded where the trainer isn't sure yet (gallops and runs close it up), and a black line for its official rating, against a scale marked every 10. <b>Rating</b> is the handicapper's number, earned after two runs or a win. Tap a horse to see everything known about it.`)}
    <div class="sec"><h2>Your yard</h2><span>${T().boxes} boxes · ${T().pad} paddocks · ${money(C.monthlyBill(S).total)} a month</span></div>
    <div class="rows">${Object.entries(C.FAC).map(([k, f]) => { const have = C.fac(S)[k] || 0, done = have >= f.max;
      return `<div class="hcard fac${have ? " have" : ""}"><div class="plan${have ? " run" : ""}"><div class="p"><b>${esc(f.n)}${f.max > 1 && have ? ` · ${have} of ${f.max}` : have ? " ✓" : ""}</b>${esc(f.what)}<i class="facc">${done ? `Upkeep ${money(f.up)} a month` : `${money(f.cost)}, then ${money(f.up)} a month`}</i></div>${done ? "" : `<button class="btn sm" type="button" data-act="buyFac" data-k="${k}" ${S.cash >= f.cost ? "" : "disabled"}>Buy</button>`}</div></div>`; }).join("")}</div>
    <div class="sec"><h2>More</h2></div>
    <div class="brow"><button class="btn sm line" type="button" data-act="open" data-sheet="warren">Training reports${S.report && !S.report.read ? " · new" : ""}</button><button class="btn sm line" type="button" data-act="open" data-sheet="tatts">Buy or sell at Tattersalls</button></div>`;
};
// The horse sheet: nine tiles that fill in as gallops and races teach you, and a plain sentence for each.
const CRAFT = ["Green", "Learning", "Nearly there", "Professional"];
function tiles(h) {
  const k = h.k, g = h.gs, q = (lv, txt) => txt;
  const t = [["mat", "Maturity", q(k.mat, LAB.mat[g.mat]), k.mat],
    ["build", "Build", q(k.build, LAB.build[g.build]), k.build], ["style", "Style", q(k.style, LAB.style[h.style] + ((h.styles || []).length ? ` (+${h.styles.length})` : "")), k.style], ["temp", "Temperament", q(k.temp, LAB.temp[g.temp]), k.temp],
    ["con", "Constitution", q(k.con, LAB.con[g.con]), k.con], ["quirk", "Quirk", k.quirk === 2 ? (h.quirk ? R.QUIRKS[h.quirk] : "None") : "?", k.quirk === 2 ? 2 : 0], ["craft", "Racecraft", CRAFT[Math.min(3, h.craft)], 2]];
  const UNK = { style: "Seen first time out", quirk: "Shows on the racecourse", con: "Shows once racing", mat: "Not known yet", build: "Not known yet", temp: "Not known yet" };
  const val = (x) => (x[3] === 0 ? `<b class="unk">${UNK[x[0]] || "Not known yet"}</b>` : `<b>${x[2]}</b>${x[3] === 1 ? `<small>First impression</small>` : ""}`);
  return `<div class="t9s">${t.map((x) => `<button class="t9 k${x[3]}${UI.tile === x[0] ? " on" : ""}" type="button" data-act="tile" data-k="${x[0]}"><i>${x[1]}</i>${val(x)}</button>`).join("")}</div>`;
}
// the horse page's two primary traits, big, above the other tiles (tap for the trainer's word on each)
function primaryBig(h) {
  const k = h.k, tr = tripRead(h), gr = groundRead(h), sub = (x, lv) => (!x ? "Not known yet" : x.sure ? "Proven" : lv === 1 || !lv ? "Trainer's guess" : "Likely");
  const pips = `<span class="gp">${["H", "S", "G", "Qr", "Qk"].map((l, i) => { const kn = k.gr[i], gu = k.gh ? (R.groundMod(k.gh, i) > 0 ? 2 : R.groundMod(k.gh, i) === 0 ? 1 : 0) : null; return `<u class="${kn != null ? "g" + kn : gu != null ? "h" + gu : ""}">${l}</u>`; }).join("")}</span>`;
  return `<div class="prim big"><button class="${UI.tile === "trip" ? "on" : ""}" type="button" data-act="tile" data-k="trip"><i>Best trip</i><b>${readTxt(tr, "?")}</b><small>${sub(tr, k.trip)}${(() => { if (!tr || h.age < 2) return ""; const t = R.tripAt(h.gs.trip, h.age, S.prog), r = Math.round(t); return r < h.gs.trip ? ` · for now ${R.tripLabel(r)}` : ""; })()}</small></button>
    <button class="${UI.tile === "gr" ? "on" : ""}" type="button" data-act="tile" data-k="gr"><i>Ground</i><b>${readTxt(gr, "?")}</b>${pips}</button></div>`;
}
// THE TRIP, AS THE ABILITY BAR (owner, 30 Nov: "show distances in a similar way to ratings, with current distance,
// future, pedigree prediction ... reality may be somewhere in between"): along a scale from 5f to 2m4f, the pedigree's
// prediction (the sire's and dam's trips, with the spread a foal can have either side), what your trainer thinks the
// horse will want in the end (shaded while it's a guess) and what suits it now (solid: a young horse starts shorter)
const TRIPT = ["5f", "6f", "7f", "1m", "1m2f", "1m4f", "1m6f", "2m", "2½m"];
function tripBar(h) {
  const g = h.gs || {}, k = h.k || {}, sire = R.sireOf(h.sire), dam = bloodOf(h.dam), ped = sire && dam ? (sire.opt + dam.x.opt) / 2 : null;
  const known = k.trip >= 1, sure = k.trip >= 2, end = known ? g.trip : ped != null ? Math.round(ped) : null; if (end == null) return "";
  const now = h.age >= 2 ? R.tripAt(end, h.age, S.prog) : end, X = (v) => (Math.max(0, Math.min(8, v)) / 8 * 100).toFixed(1);
  const band = (a, b, cls) => `<span class="tb ${cls}" style="left:${X(a)}%;width:${(X(b) - X(a)).toFixed(1)}%"></span>`;
  const notes = [];
  if (ped != null) notes.push(`The pedigree says about ${R.tripLabel(Math.round(ped))}. Most foals end up over that or a step shorter; a few go further, or two steps shorter.`);
  if (now < end) notes.push(`For now ${R.tripLabel(now)}: ${he(h)}'ll stretch out as ${he(h)} matures.`);
  if (k.temp >= 1 && g.temp === "hot") notes.push(`Keen: a horse that pulls uses itself up, and the further the trip, the more settling matters (a jockey told to drop ${him(h)} in, or a calm run, helps).`);
  else if (k.temp >= 1 && g.temp === "calm") notes.push(`Settles well: ${he(h)}'ll get every yard ${he(h)}'s bred to.`);
  notes.push(sure ? `Racing has settled it.` : known ? `A guess for now: a run over the trip will confirm it, and the jockey will tell you.` : `Nobody knows yet: the gallops give a first idea and racing settles it.`);
  return `<div class="tripb"><div class="tbar">${ped != null ? band(Math.round(ped) - 1, Math.round(ped) + 1, "ped") : ""}${band(end, end + 1, sure ? "end sure" : "end")}${band(now, now + 1, "now")}
      ${TRIPT.map((t, i) => `<span class="tk" style="left:${X(i)}%"></span>`).join("")}</div>
    <div class="tsc">${TRIPT.map((t, i) => `<span style="left:${X(i)}%">${t}</span>`).join("")}</div>
    <div class="akey"><span><i class="k now"></i>Suits now</span><span><i class="k pot"></i>In the end${sure ? "" : " (a guess)"}</span>${ped != null ? `<span><i class="k pd"></i>The pedigree</span>` : ""}</div>
    <p class="tnote">${esc(notes.join(" "))}</p></div>`;
}
// the kinds of course, as the horse's page shows them
function courseHtml(h) {
  const L = C.courseSuit(S, h), mark = { y: ["ok", "Suits"], f: ["ok", "Fine"], m: ["so", "A little against"], n: ["no", "Doesn't suit"], q: ["q", "Not known"] };
  return `<div class="sec"><h2>Courses</h2><span>which kinds of track suit ${him(h)}</span></div><div class="panel crs">${L.map((x) => `<div class="crow"><span class="cn"><b>${x.name}</b><i>${x.eg.join(", ")}</i></span>
      <span class="cv"><span class="tk ${mark[x.v][0]}"><i>${{ y: "✓", f: "✓", m: "~", n: "✕", q: "?" }[x.v]}</i>${mark[x.v][1]}</span><small>${x.runs ? `${x.runs} run${x.runs > 1 ? "s" : ""}: ${x.w} win${x.w === 1 ? "" : "s"}, ${x.pl} in the first three` : "Not run on one yet"}</small></span>
      <p>${esc(x.text)}</p></div>`).join("")}<p class="pk-note" style="margin:6px 0 0">The race picker and the finder count it: the Track dot on every race is this.</p></div>`;
}
function tileInfo(h, key) {
  const k = h.k, g = h.gs, H = He(h), unk = "Not known yet. Gallops give a first idea; racing settles it.";
  switch (key) {
    case "mat": return k.mat ? { e: `${H} is forward: ready to do ${his(h)} best early.`, n: "A normal developer.", l: `${H} needs time, so go gently early on.` }[g.mat] + ` At ${his(h)} best at ${bestAt(h, g.mat)}.` + (k.mat < 2 ? " That is your trainer's guess." : "") : unk;
    case "trip": { const now = h.age >= 2 ? Math.round(R.tripAt(g.trip, h.age, S.prog)) : g.trip;
      return `${H} is ${k.trip < 2 ? "bred for" : "best over"} ${R.tripLabel(g.trip)}${now < g.trip ? ` in the end. Young horses start shorter and step up: for now ${R.tripLabel(now)} suits ${him(h)} best, and ${he(h)}'ll want further as ${he(h)} gets older` : ""}. A step away from ${now < g.trip ? "what suits now" : "that"} costs about 6 lb, two steps about 16, and more than that ruins ${his(h)} chance.` + (k.trip < 2 ? " A run over the trip will confirm it." : ""); }
    case "gr": return "Heavy, Softer, Good, Quicker, Quick. Solid green means proven on it (worth 5 lb), amber means copes, red means hates it. Outlines are guesses from the pedigree. Each going must be raced on to be sure.";
    case "build": return k.build ? { gal: `A long-striding galloper. Best on big galloping tracks. Sharp and undulating tracks cost ${him(h)} lengths until ${he(h)} learns them.`, agi: `Nimble and balanced. At ${his(h)} best on sharp and undulating tracks.`, ver: "Handles any track." }[g.build] + (k.build < 2 ? " That is a guess from how " + he(h) + " moves." : "") : "Not known yet. A run on a sharp or undulating track will tell you.";
    case "style": { if (!k.style) return "You will see it the first time " + he(h) + " runs.";
      const base = { F: "Likes to lead. Suited by a slow pace, when nobody takes " + him(h) + " on.", P: "Races just behind the leaders. Rarely caught out by the pace.", M: "Sits in midfield. Slightly suited by a strong pace.", H: "Held up at the back. Needs a strong pace to run at." }[h.style];
      const also = (h.styles || []).map((x) => ({ F: "make the running", P: "track the pace", M: "race in midfield", H: "be held up" }[x]));
      const fx = k.flex ? ` ${H} is ${C.FLEXN[C.flexOf(h)]}${C.flexOf(h) === "rigid" ? ": ridden another way it costs about 2 lb a step" : C.flexOf(h) === "vers" ? ": another way costs little, and a run or some schooling soon teaches it" : ": another way costs about a pound a step until " + he(h) + "'s learned it"}.` : ` How readily ${he(h)}'d race another way shows when ${he(h)}'s ridden differently, or schooled.`;
      return base + (also.length ? ` ${H} can also ${also.join(" or ")}: no cost.` : "") + fx; }
    case "temp": return k.temp ? { calm: "Laid-back. Runs to the same level almost every time.", even: "Honest. Usually runs " + his(h) + " race.", hot: "Highly strung. Brilliant one day, flat the next, and dislikes slow paces and big fields." }[g.temp] + (k.temp < 2 ? " A first impression only." : "") : unk;
    case "con": return k.con ? `${LAB.con[g.con]}: ${conSay(h, g.con)}.` + (k.con < 2 ? " A first impression only." : "") : unk;
    case "quirk": return k.quirk === 2 ? R.QDESC[h.quirk || "none"].replace("three fortnights", "six weeks") : "Quirks only show on the racecourse. Some horses have none.";
    default: return ["Green. First time out a horse gives away about 6 lb through inexperience.", "Learning. Still gives away a few pounds.", "Nearly there.", "A professional. Nothing lost to inexperience."][Math.min(3, h.craft)] + " Every run teaches. Schooling on the gallops helps too.";
  }
}
// Every run, latest first: the result, and the jockey's word on how the horse ran (the trip first, then its development).
// Runs from before it joined you (a horse bought in training) come from the rules' own history, without a note.
// the class of a race in words: "Group 1", "Handicap 0-75 · Class 5", "Maiden · Class 4"
const classOf = (r) => (/Group|Listed/.test(r.type) ? r.type : `${r.type}${r.hcap && r.band ? " " + r.band : ""}${r.cls ? " · Class " + r.cls : ""}`);
function recRow(x, showHorse) {
  const r = C.RACES[x.rid], pos = x.pos === 1 ? "Won" : x.pos + ordinal(x.pos);
  return `<div class="krec p${Math.min(x.pos, 4)}"><div class="top"><span class="posn"><b>${x.pos}</b><i>of ${x.of}</i></span><span class="t"><b>${showHorse ? esc(x.name) + " · " : ""}${esc(r.name)}</b>
      <i>${day(x.day)}${x.yr !== S.yr ? (x.yr === S.yr - 1 ? " last season" : ` (season ${x.yr})`) : ""} · ${esc(trackOf(r.m))} · ${r.dist} · ${esc(x.going || "")}</i>
      <i>${esc(classOf(r))}${x.jockey ? ` · ridden by ${esc(x.jockey)}` : ""}</i>
      <i>${x.pos === 1 ? `${pos} by ${lengths(-x.btn)}` : `Beaten ${lengths(x.btn)}${x.winner ? " by " + esc(x.winner) : ""}`}${x.odds ? " · " + x.odds : ""}</i>
      <span class="orl">${x.or0 != null ? `Rated <b>${x.or0}</b> going in` : "No rating going in"}${x.or1 != null ? ` · <b>${x.or1}</b> after${x.or0 != null && x.or1 !== x.or0 ? ` (${x.or1 > x.or0 ? "+" : ""}${x.or1 - x.or0})` : ""}` : ""}</span></span>${x.prize ? `<span class="won">+${money(x.prize)}</span>` : ""}</div>
    ${x.jock ? `<p class="jock"><b>${esc(x.jockey || "The jockey")}:</b> ${esc(x.jock)}</p>` : ""}</div>`;
}
function raceRecord(h) {
  const all = (h.rec || []).slice().reverse(), mine = all.filter((x) => !x.past), past = all.filter((x) => x.past);
  const seen = (h.rec || []).filter((x) => !x.past).length, old = (h.hist || []).slice(0, Math.max(0, (h.hist || []).length - seen)).reverse();
  const pre = Math.max(0, (h.form || []).length - (h.hist || []).length - past.length);   // any runs only its form figures remember
  if (!mine.length && !past.length && !old.length && !pre) return `<div class="empty">Unraced.</div>`;
  return `${mine.length ? `<div class="rows">${mine.map((x) => recRow(x)).join("")}</div>` : ""}
    ${past.length ? `<div class="kday">Before ${he(h)} joined you</div><div class="rows">${past.map((x) => recRow(x)).join("")}</div>` : ""}
    ${old.length ? `<div class="kday">Before ${he(h)} joined you</div><div class="panel"><table class="kv">${old.map((x) => `<tr><td><b>${x.pos === 1 ? "Won" : x.pos + ordinal(x.pos) + " of " + x.of}</b> · ${esc(x.n)}<i>${esc(x.co)} · ${R.fLabel(x.d)} · ${x.g == null ? "All-weather" : R.GOINGS[x.g]}</i></td><td>${x.pr ? money(x.pr) : ""}</td></tr>`).join("")}</table></div>` : ""}
    ${pre ? `<p class="knote">And ${pre} earlier run${pre > 1 ? "s" : ""}: form ${h.form.slice(0, pre).map((p) => (p > 9 ? 0 : p)).join("")}.</p>` : ""}`;
}
// The Trainers' Championship (owner, 23 Nov: rival trainers): everyone by prize money this season, you among them
// The world rankings (step 8): the best racehorses on the handicapper's ratings, in the real rankings' trip groups
function rankView() {
  // as in racing, only the best make the list: 110 and up (two-year-olds 100)
  const g = UI.rk || "all", bar = g === "two" ? 100 : 110, all = C.worldRank(S), list = all.filter((x) => (g === "all" ? x.grp !== "two" : x.grp === g)), top = list.filter((x) => x.r >= bar).slice(0, 40), mine = list.find((x) => x.you);
  const at = mine ? list.indexOf(mine) + 1 : 0, last = bar, inTop = mine && top.includes(mine), sx = (x) => (x.sex === "f" ? "filly" : x.sex === "g" ? "gelding" : "colt");
  const say = !mine ? (S.horses.some((h) => h.or != null) ? "None of your rated horses runs in this group yet." : "None of your horses has a rating yet. Ratings come after two runs or a win.")
    : inTop ? `<b>${esc(mine.n)}</b> is ranked <b>${at}${ordinal(at)}</b>${g === "all" ? " in the world" : ""}.`
    : `Your best here, <b>${esc(mine.n)}</b>, is rated ${mine.r}. The list starts at ${last}: ${last - mine.r} lb to find.`;
  return `<div class="kfilters">${C.RANK_TRIPS.map(([k, l]) => `<button type="button" data-act="rk" data-k="${k}" class="${k === g ? "on" : ""}">${l}</button>`).join("")}</div>
    <p class="lede">The world's best racehorses on ratings${g === "two" ? ": the two-year-olds" : g === "all" ? ", three-year-olds and up" : ""}. ${say}</p>
    <div class="panel"><table class="kv ttab rktab">${top.map((x, i) => { const t = x.you ? null : C.trainerOf(S, x), rv = x.you ? null : D.rivals[x.s] || D.rivals[0];
      return `<tr class="${x.you ? "me" : ""}"><td class="n">${i + 1}</td><td class="s">${x.you ? `<img src="${myIcon()}" alt="">` : `<img src="img/silks/${rv.pic}.webp" alt="">`}</td>
        <td><b>${x.star ? stl(x.n) : esc(x.n)}</b><i>${x.ag}yo ${sx(x)} · ${R.tripLabel(Math.min(6, x.t))} · ${x.you ? esc(S.stable) : esc(t.n)}${x.fm.length ? ` · ${x.fm.slice(-5).join("")}` : ""}</i></td><td class="r"><b>${x.r}</b></td></tr>`; }).join("")}</table></div>
    ${mine && !inTop ? `<div class="kday">Your best</div><div class="panel"><table class="kv ttab rktab"><tr class="me"><td class="n">–</td><td class="s"><img src="${myIcon()}" alt=""></td><td><b>${esc(mine.n)}</b><i>${mine.ag}yo ${sx(mine)} · ${esc(S.stable)}</i></td><td class="r"><b>${mine.r}</b></td></tr></table></div>` : ""}`;
}
function trainersView() {
  const rows = C.trainersTable(S), me = rows.findIndex((x) => x.you);
  return `<p class="lede">The Trainers' Championship: prize money this season. You are <b>${me + 1}${ordinal(me + 1)}</b> of ${rows.length}. Every rival runner on a racecard shows its trainer, and whether the yard is in form.</p>
    <div class="panel"><table class="kv ttab">${rows.map((x, i) => { const t = x.t, f = t ? C.trainerForm(S, t) : null;
      return `<tr class="${x.you ? "me" : ""}"><td><b>${i + 1}. ${esc(x.n)}</b>${f && f.hot ? ` <span class="tform hot">in form</span>` : f && f.cold ? ` <span class="tform cold">out of form</span>` : ""}<i>${t ? `${esc(t.base)} · best with ${C.TSPEC[t.spec]} · dangerous at ${t.courses.map(esc).join(", ")}` : "Your yard"} · ${x.wins} from ${x.runs}${x.runs ? ` (${Math.round(x.wins / x.runs * 100)}%)` : ""}</i></td><td>${money(x.prize)}</td></tr>`; }).join("")}</table></div>`;
}
// a jockey's strike rate, in words: "18% · 74 from 413 last season"
const srText = (j) => { const t = C.strike(j, S.yr); return t.rides ? `${Math.round(t.pct * 100)}% · ${t.wins} from ${t.rides} ${t.when}` : "No rides yet"; };
const an = (w) => (/^[AEIOU]/i.test(w) ? "an " : "a ") + esc(w);
const BASEW = { N: "Based in the north", S: "Based in the south", "*": "Rides all over" };
// The weighing room (owner, 22 Nov: "present jockeys by their strike rate, wins/rides, and any course specialisms"):
// every jockey by strike rate, who retains him, whether he'll ride for you, and your record together
function jockeysView() {
  const J = C.jocks(S), t = T(), mine = J.ret && C.jockOf(S, J.ret);
  const row = (j) => { const own = J.ret === j.id, can = !j.ret && j.lv >= 3 && C.tierOf(S) >= j.tier;
    const t = C.strike(j, S.yr);
    return `<div class="hcard"><div class="top" style="cursor:default"><span class="sr"><b>${t.rides ? Math.round(t.pct * 100) + "%" : "–"}</b><i>${t.wins}/${t.rides}</i></span><span class="id"><b>${esc(j.n)}${own ? ` <span class="ktg">Your jockey</span>` : ""}</b><i>${j.claim ? "Apprentice" : C.JWORD[j.lv]}${j.claim ? `, claims ${j.claim}lb` : ""}${j.ret ? ` · retained by ${esc(j.ret)}` : ""} · ${money(C.JFEE[j.lv])} a ride</i>
      <i>${t.rides ? `${t.wins} winners from ${t.rides} rides ${t.when}` : "No rides yet"} · ${BASEW[j.base]} · course specialist: ${j.spec.map(esc).join(", ")}</i>
      <i>${j.mine ? `${j.myWins} win${j.myWins === 1 ? "" : "s"} from ${j.mine} ride${j.mine === 1 ? "" : "s"} for you` : "Hasn't ridden for you yet"}${C.tierOf(S) < j.tier ? ` · rides for ${an(C.TIERS[j.tier].n)} or bigger${j.lv >= 4 ? ` (${an(C.TIERS[j.tier - 1].n)} in Group and Listed races)` : ""}` : ""}</i></span></div>
      ${own ? `<div class="plan run"><div class="p"><b>First call on all your horses</b>${money(C.JRET[j.lv])} a month retainer, no riding fees.</div><button class="btn sm line" type="button" data-act="retainJock">Release</button></div>`
        : j.lv >= 3 && !j.ret ? `<div class="plan"><div class="p">${can ? `Retain him for ${money(C.JRET[j.lv])} a month: he rides all your horses when he can.` : "Not yet: your yard needs more reputation."}</div><button class="btn sm" type="button" data-act="retainJock" data-j="${j.id}" ${can ? "" : "disabled"}>Retain</button></div>` : ""}</div>`; };
  return `<p class="lede">${mine ? `<b>${esc(mine.n)}</b> is your jockey.` : "You have no retained jockey."} ${J.list.length} jockeys, best strike rate first. A jockey is booked when you enter a horse: your own jockey first, then the horse's regular rider, then the best one free. Change it from the horse's card. Better jockeys are worth a pound or two, a course specialist a little more at his course, and an apprentice's claim helps in handicaps.</p>
    <div class="ctabs mini">${[["sr", "Strike rate"], ["wins", "Winners"], ["fee", "Cheapest"]].map(([k, l]) => `<button type="button" data-act="jsort" data-k="${k}" class="${(UI.jsort || "sr") === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="rows">${J.list.slice().sort((a, b) => { const A = C.strike(a, S.yr), B = C.strike(b, S.yr); return UI.jsort === "wins" ? B.wins - A.wins : UI.jsort === "fee" ? C.JFEE[a.lv] - C.JFEE[b.lv] || B.pct - A.pct : B.pct - A.pct; }).map(row).join("")}</div>`;
}
// the Calendar's Results tab: every run by the yard, latest first
function resultsView() {
  const L = S.results || [];
  if (!L.length) return `<div class="empty"><b>No results yet.</b><br>Every run your horses make is kept here, with the jockey's word on each.</div>`;
  const yrs = [...new Set(L.map((x) => x.yr))];
  return yrs.map((y) => { const list = L.filter((x) => x.yr === y), w = list.filter((x) => x.pos === 1).length;
    return `<div class="sec"><h2>${y === S.yr ? "This season" : "Season " + y}</h2><span>${w} winner${w === 1 ? "" : "s"} from ${list.length} run${list.length === 1 ? "" : "s"}</span></div><div class="rows">${list.map((x) => recRow(x, true)).join("")}</div>`; }).join("");
}
// kind: "mine" (in training), "young" (at the stud) or "lot" (in the sale ring)
const HTABS = [["profile", "Profile"], ["plan", "Route & plan"], ["races", "Races"], ["record", "Record"]];
// How-it-works notes (owner, 24 Nov: "instructions such as the green bar should be able to be seen and then leave the
// screen, with access to ? or something later on"): shown until "Got it", then a small "?" brings them back. Remembered
// on this device for every career.
let TIPS = {}; try { TIPS = JSON.parse(localStorage.getItem("tb-career-tips") || "{}"); } catch (e) { TIPS = {}; }
function tip(k, label, html, cls) {
  if (TIPS[k] && !(UI.tipOpen && UI.tipOpen[k])) return `<button class="tipq" type="button" data-act="tipShow" data-k="${k}"><span>?</span>${label}</button>`;
  return `<p class="${cls || "knote"} tipbox">${html} <button class="tipx" type="button" data-act="tipHide" data-k="${k}">Got it</button></p>`;
}
// enter for a coming sale (the result comes in the news when the sale opens)
function saleBtn(id, mare, sm) {
  const k = C.lotKind(S, id, mare); if (!k) return ""; const w = C.consignedFor(S, k, id), L = C.salesFor(S, k, id);
  if (!w && !L.length) return "";
  return `<button class="btn ${sm ? "sm " : ""}line" type="button" data-act="askSale" data-id="${id}" data-m="${mare ? 1 : ""}">${w ? `Entered for ${esc(C.SALES[w].name)}` : "Enter for a sale"}</button>`;
}

// (owner, 29 Nov: "I can't see how to retire a horse to your own breeding operation"): the way to the stud was only on
// the Record tab. Now a filly or mare of three or more, or a colt good enough to stand, has it on her Profile tab, and the
// stud's Mares page lists the yard's candidates. With every paddock taken it says how to make room.
function studWay(h) {
  if (h.sex === "f" && h.age >= 3) { const free = C.paddocksFree(S), pads = T().pad;
    return `<div class="panel studway"><div><b>Retire ${esc(h.n)} to your stud</b><span>She becomes one of your broodmares, as a ${R.mareStars(h)}-star mare on her peak ability (${(h.runs || 0) >= 3 ? `her best rating, ${R.mPeak(h)}` : `about ${R.mPeak(h)}, your trainer's estimate of her best`}; 80 makes two stars, 93 three, 105 four, 115 five), and you can cover her this spring.${free > 0 ? ` ${free} of your ${pads} paddock${pads === 1 ? "" : "s"} free.` : ` All ${pads} paddocks are taken: sell a mare at the stud, or build more paddocks (Facilities, ${money(C.FAC.paddock.cost)}).`}</span></div>
      <button class="btn" type="button" data-act="retire" data-h="${h.id}" ${free > 0 ? "" : "disabled"}>${free > 0 ? "Retire to the stud" : "No paddock free"}</button></div>`; }
  if (h.sex === "c" && R.canStud(h)) return `<div class="panel studway"><div><b>Retire ${esc(h.n)} to stand at stud</b><span>He covers your own mares free and earns from outside breeders. You get ${money(R.studFee(h))} now.</span></div><button class="btn" type="button" data-act="retire" data-h="${h.id}">Retire to stud</button></div>`;
  return "";
}
function horseView(h, kind, lot) {
  const mine = kind === "mine", stage = h.age < 2 ? (h.age === 1 ? "Yearling" : "Foal") + " " + (h.sex === "f" ? "filly" : "colt") : `${h.age}yo ${C.sexWord(h)}`;
  let b = `<button class="back" type="button" data-act="horse" data-h="">${BACK}${mine ? "All your horses" : kind === "lot" ? "Back to the sale" : "Back to the stud"}</button>
    <div class="hcard"><div class="top" style="cursor:default">${hpic(h, true)}<span class="id"><b>${esc(h.n)}</b><i>${stage}${mine ? lastRan(h) : ""}${h.bred ? " · homebred" : ""} · by ${bl(h.sire)} (${sireTxt(h.sire, h.ss)}) out of ${bl(h.dam)} (${starTxt(h.ds)})</i>${h.age >= 2 ? formLine(h) : ""}</span>${h.age >= 2 ? rated(h) : ""}</div>
      ${mine ? `<div class="kfacts">${freshHtml(h)}</div><p class="say">“${note(h)}”</p>${planLine(h)}` : ""}</div>
    ${mine && h.age >= 2 ? `<div class="htabs">${HTABS.map(([k, n]) => `<button type="button" data-act="htab" data-k="${k}" class="${(UI.htab || "profile") === k ? "on" : ""}">${n}</button>`).join("")}</div>` : ""}`;
  if ((mine || kind === "young") && C.nameable(S, h)) b += nameStrip(h);
  const tab = mine && h.age >= 2 ? UI.htab || "profile" : null;
  if (!tab || tab === "profile") b += `
    ${h.runs ? `<div class="big3"><div><b>${h.or == null ? "–" : h.or}</b><i>Rating</i></div><div><b>${h.runs}·${h.wins}·${h.pl}</b><i>Runs·wins·places</i></div><div><b>${money(h.earn)}</b><i>Prize money</i></div></div>` : ""}
    <div class="panel pot"><div><i>Ability</i><b>${pword(h)}</b></div>${(() => { const ag = kind !== "lot" && h.agentRd && !h.runs ? h.agentRd : null; return abilityBar(h, true, false, false, ag) + (ag ? `<p class="fcw">The gold bracket is ${esc(ag.who)}'s read at the sale: ${ag.lo}–${ag.hi} when fully grown. Your trainer has taken it on.${h.age >= 2 ? ` The solid green is what ${he(h)} can run to now: a young horse is some way short of what ${he(h)}'ll become, and fills out to it by about ${({ e: 3, n: 4, l: 5 })[h.gs.mat || "n"]}.` : ""}</p>` : ""); })()}${h.age < 2 ? tip("potY", "What this shows", `What ${he(h)} could become, as far as anyone can tell from ${his(h)} pedigree and looks. A ${h.age ? "yearling" : "foal"} can't run to anything yet: that starts in training.`, "x") : tip("potH", "How the bar works", `Your trainer's estimate, on the same scale as the ratings. The solid green is what ${he(h)} can run to now when things suit (${his(h)} ground, ${his(h)} trip), the lighter green how far ${he(h)} could go. The shaded edges are what your trainer isn't sure of yet: gallops and runs close them up. The black line is the official rating.`, "x")}</div>
    ${h.read && mine && !(h.rec || []).length && !(h.runs === 0 && h.age <= 2) ? `<p class="quote">“${esc(C.firstRead(h))}”<br><small>Your trainer's read so far</small></p>` : ""}${primaryBig(h)}${tiles(h)}<p class="explain">${tileInfo(h, UI.tile)}</p>${UI.tile === "trip" ? tripBar(h) : ""}${kind !== "lot" && h.age >= 2 ? courseHtml(h) : ""}`;
  if ((!tab || tab === "profile") && mine) { const st = C.formStory(S, h); if (st) b += `<div class="sec"><h2>Form against home work</h2><p>why ${his(h)} runs fall short</p></div><div class="panel"><p style="margin:0 0 6px">${esc(st.main)}</p><p class="dsl" style="margin:0">${esc(st.fix)}${h.or != null && h.or <= R.estAb(h) - 5 ? ` The handicapper only sees the runs, so ${his(h)} mark (${h.or}) has come down: put it right and ${he(h)}'s well treated.` : ""}</p></div>`; }
  if ((!tab || tab === "profile") && kind !== "lot") b += devPanel(h);
  if (mine && (!tab || tab === "profile")) b += studWay(h);
  if (h.big.length && (!tab || tab === "profile" || tab === "record")) b += `<div class="sec"><h2>Big wins</h2></div><div class="panel">${h.big.map(esc).join(", ")}</div>`;
  if (tab === "plan") b += planSection(h);
  if (tab === "races") { const opts = optGroups(h, [4, 2, 2]); b += `<div class="sec"><h2>Races to suit</h2><span>this week and the next two</span></div>${opts || `<div class="empty">${h.inj > 0 ? "Nothing until " + he(h) + " is sound again." : "Nothing suitable in the next three weeks. Look further ahead in the calendar."}</div>`}`; }
  if (h.age >= 2 && (!tab || tab === "record")) b += `<div class="sec"><h2>Race record</h2>${h.runs ? `<span>form ${esc(C.formFigs(h))}</span>` : ""}</div>${raceRecord(h)}`;
  if (mine && (!tab || tab === "record")) { const v = C.valueOf(S, h), stud = R.canStud(h);
    b += `<div class="sec"><h2>Money</h2></div><div class="panel"><table class="kv"><tr><td>Won</td><td class="kpos">${money(h.earn)}</td></tr><tr><td>Bought for</td><td>${money(h.cost)}</td></tr><tr><td>Keep and entry fees with you</td><td>${money(h.kept)}</td></tr></table></div>
    <div class="sec"><h2>Decisions</h2></div><div class="rows"><button class="btn bad" type="button" data-act="askSell" data-h="${h.id}">Sell ${esc(h.n)} · ${money(v)}</button>${saleBtn(h.id)}<button class="btn line" type="button" data-act="retireHome" data-h="${h.id}">Retire from racing, to a new home</button>
    ${h.sex === "f" && h.age >= 3 ? `<button class="btn line" type="button" data-act="retire" data-h="${h.id}" ${C.paddocksFree(S) > 0 ? "" : "disabled"}>Retire her to your stud${C.paddocksFree(S) > 0 ? "" : " (no paddock free)"}</button>` : ""}
    ${h.sex === "c" && stud ? `<button class="btn line" type="button" data-act="retire" data-h="${h.id}">Retire him to stand as a stallion · +${money(R.studFee(h))}</button>` : ""}</div>`; }
  if (kind === "young") b += `<div class="rows" style="margin-top:14px">${h.stage === "ready" ? `<button class="btn" type="button" data-act="toYard" data-h="${h.id}" ${C.boxesFree(S) > 0 ? "" : "disabled"}>${C.boxesFree(S) > 0 ? "Move into the yard" : "No box free"}</button>` : ""}${saleBtn(h.id)}<button class="btn bad" type="button" data-act="askSell" data-h="${h.id}">Sell · ${money(C.youngValue(S, h))}</button></div>`;
  return b;
}

// NAMING (owner, 29 Nov): your horse's name can be changed until it first runs. The strip asks once (until you choose or
// keep a name); after that a small button stays until the first run.
function nameStrip(h) {
  if (h.nm) return `<div class="rows nmrow"><button class="btn sm line" type="button" data-act="nameIt" data-h="${h.id}">${ico("quill-ink")}Change ${his(h)} name</button></div>`;
  return `<div class="panel studway nmway"><div><b>${ico("quill-ink")}Name ${him(h)}</b><span>${esc(h.n)} is ${his(h)} name for now, made from ${his(h)} pedigree. Keep it, or choose another before ${he(h)} first runs.</span></div><button class="btn" type="button" data-act="nameIt" data-h="${h.id}">Choose a name</button></div>`;
}
function nameBody(h) {
  const L = UI.names && UI.names.hid === h.id ? UI.names.list : (UI.names = { hid: h.id, list: C.nameIdeas(S, h.id, 4) }).list;
  return `<div class="kday">Ideas from ${his(h)} pedigree</div>${L.map((n) => `<button class="kopt" type="button" data-act="setName" data-h="${h.id}" data-n="${esc(n)}"><span class="t"><b>${esc(n)}</b></span><span class="r"><small>Use this</small></span></button>`).join("") || `<div class="empty">No ideas left: type your own.</div>`}
    <div class="rows" style="margin-top:8px"><button class="btn line" type="button" data-act="moreNames" data-h="${h.id}">More ideas</button></div>
    <div class="kday">Or your own</div>
    <div class="nmown"><input id="nmIn" class="cmn" data-h="${h.id}" maxlength="18" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Up to 18 letters and spaces"><button class="btn" type="button" data-act="ownName" data-h="${h.id}">Use</button></div>
    <p class="pk-note" id="nmWhy">Letters, spaces and apostrophes; no famous horse and nothing taken in this career.</p>
    <div class="rows" style="margin-top:10px"><button class="btn line" type="button" data-act="keepName" data-h="${h.id}">Keep ${esc(h.n)}</button></div>`;
}

// HOW IT SHOULD DEVELOP (owner, 26 Nov: "the horse's progression worked out in the game engine, and players able to
// understand the forecast and how to meaningfully impact it"): the trainer's forecast (rules: forecast) and what you
// control (rules: devState, RUNCAP): how much racing, racing fresh, a good season, racecraft
// (the same words as the trainer's first read: core BEST_AT, CON_SAY)
const BEST_FROM = { e: 4, n: 4, l: 5 }, BEST_TO = { e: 4, n: 5, l: 6 };   // (rules: BESTAGE, PEAKAGE)
const bestAt = (h, m) => C.BEST_AT[m], conSay = (h, c) => C.CON_SAY[c].replace("~", him(h));
const MATW = { e: "forward", n: "normal", l: "backward" }, AGEW = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
function devPanel(h) {
  const F = R.forecast(h), D = R.devState(h), He2 = He(h), hs = he(h), hm = him(h), hi = his(h);
  const lab = { now: "Now", end: "End of this season", next: `Next season, at ${h.age + 1}`, best: `At ${hi} best`, two: "At two", three: "At three" };
  const box = (p) => `<div class="fcp${p.k === "now" ? " now" : ""}"><i>${lab[p.k]}${p.k === "best" ? ` (at ${AGEW[p.age] || p.age})` : ""}</i><b>${p.v}</b><small>${p.lo}–${p.hi}</small></div>`;
  const it = (cls, t, d) => `<li class="${cls}"><b>${t}</b>${d}</li>`, L = [];
  if (h.age < 2) L.push(it("", "At the stud until two", `Nothing to do yet. Once ${hs}'s in training, how much ${hs} races, how fresh ${hs} is when ${hs} runs and a good season all shape what ${hs} becomes.`));
  else {
    if (D.cap) L.push(it(D.over ? "bad" : D.runs >= D.cap ? "warn" : "ok", `Racing this season: ${D.runs} of about ${D.cap} runs`, D.over ? `${He2}'s been over-raced this year, and it has cost ${hm} for good. No more this season if you can help it.` : `A ${MATW[F.mat]} ${AGEW[h.age]}-year-old shouldn't have more than about ${D.cap} runs a season. Every run past that costs ${hm} a pound for good.`));
    if (D.prePeak) L.push(it(D.hurt || D.over ? "bad" : D.good >= R.DEVGOOD[0] ? "ok" : "", D.hurt || D.over ? "A good season: not this year" : `A good season: ${Math.floor(D.good)} good run${Math.floor(D.good) === 1 ? "" : "s"}${D.good >= R.DEVGOOD[1] ? ", enough for two pounds" : D.good >= R.DEVGOOD[0] ? `, enough for a pound (${R.DEVGOOD[1]} for two)` : ` of the ${R.DEVGOOD[0]} it takes`}`, D.hurt ? `${He2} was injured this year, so this season won't bring ${hm} on.` : D.over ? `Over-raced this year, so this season won't bring ${hm} on.` :
      `Runs made fresh and within ${hi} limit count, and serious gallops a little. Sound all season and not over-raced, ${hs} comes on a pound for good at the New Year (two at ${R.DEVGOOD[1]} good runs).${D.late2 ? ` Or give ${hm} time: three runs or fewer at two, and a backward horse comes on a pound for the patience.` : ""}`));
    else L.push(it("", "Past the age of improving", `From here ${hs} holds ${hi} level for a while, then loses a little each year. A tough horse goes on longest.`));
    L.push(it(h.fresh < 50 ? "bad" : h.fresh < 75 ? "warn" : "ok", "Run fresh", `${h.k.con >= 1 ? `${He2}'s ${LAB.con[h.gs.con].toLowerCase()}${h.k.con < 2 ? " (a first impression)" : ""}: ${conSay(h, h.gs.con)}.${(h.load || 0) > R.LOAD_FREE ? ` ${He2}'s had a busy spell, so ${hs}'s slower to freshen up than usual${readyIn(h) ? `: ready in about ${readyIn(h)} week${readyIn(h) > 1 ? "s" : ""}` : `: go easy for a few weeks to keep ${hm} at ${hi} best`}.` : ""} A hard race or a niggle takes longer. ` : "How quickly " + hs + " gets over a race shows once " + hs + "'s raced. "}A run when ${hs}'s tired risks an injury, and an injury after a hard run can cost ${hm} for good. The freshness bar on ${hi} card shows how ready ${hs} is.`));
    if (h.craft < 3) L.push(it("", `Racecraft: ${CRAFT[h.craft].toLowerCase()}`, `Racing and schooling teach ${hm} the job. Until ${hs}'s a professional, ${hs} runs up to 6 lb below ${hm}self on the day. That isn't lost ability, and it comes back.`));
    if (D.dv) L.push(it("ok", `Come on ${D.dv} lb for good`, `From well-handled seasons so far (up to ${D.max} in all).`));
  }
  return `<div class="sec"><h2>How ${hs} should develop</h2><span>your trainer's forecast</span></div>
    <div class="panel dev"><div class="fc">${F.pts.map(box).join("")}</div>
      <p class="fcw">Two things decide it. <b>Maturity</b> sets <i>when</i>: ${MATW[F.mat]}${F.sureMat ? "" : " is your trainer's guess"}, so ${h.age < 2 || h.age < BEST_FROM[F.mat] ? `${hs} should be at ${hi} best at ${bestAt(h, F.mat)}` : h.age <= BEST_TO[F.mat] ? `${hs}'s at ${hi} best now` : `${hs}'s past ${hi} best`}. <b>Potential</b> sets <i>how far</i>: the lighter green on the bar. The ranges narrow as gallops and runs show more.</p>
      <ul class="dvl">${L.join("")}</ul></div>`;
}
// a horse's options, week by week: the best few of each, with the trainer's chance and how trip, ground and track fit
function optGroups(h, per) {
  const all = C.options(S, h, 2), out = [];
  const L = C.levelOf(S, h);
  for (let w = S.week; w <= S.week + 2 && w <= C.NW; w++) { const all0 = all.filter((o) => o.r.m.week === w); if (!all0.length) continue;
    // (the races at his level first: a Group winner isn't steered into a novice because it's the easiest win)
    const lev = all0.filter((o) => C.atLevel(S, h, o.r, L)), list = lev.concat(all0.filter((o) => !lev.includes(o)));
    const best = list[0].v.claim ? null : list[0]; let rich = null; for (const x of list) if (!x.v.claim && x.v.win >= 0.06 && (!rich || x.v.ev > rich.v.ev)) rich = x; if (rich === best) rich = null;
    const show = list.slice(0, per[w - S.week]); if (rich && !show.includes(rich)) show.push(rich); const cur = list.find((o) => h.entries[o.r.m.date] === o.r.id); if (cur && !show.includes(cur)) show.unshift(cur);
    // (owner, 30 Nov, a Greenham winner offered only £5,000 novices in Royal Ascot week: "I know there are some big 3yo
    // group races") the week's big races he can run in are always shown too, best for him first: up to three Group and
    // Listed races, so the choice between an easy win and a big day is the player's
    const big = list.filter((o) => /^(Group|Listed)/.test(o.r.type) && !o.v.claim && !show.includes(o)).sort((a, b) => b.v.lv - a.v.lv || b.v.ev - a.v.ev).slice(0, 3);
    show.push(...big);
    out.push(`<div class="kday">${w === S.week ? "This week" : w === S.week + 1 ? "Next week" : "In two weeks"} · ${esc(weekPhrase(w))}${list.length > show.length ? ` · ${list.length} open to ${him(h)}` : ""}</div><div class="rows">${show.map((o) => optRow(h, o, h.entries[o.r.m.date] === o.r.id, o === best ? "Best chance" : o === rich ? "Big prize" : big.includes(o) ? "Big race" : "")).join("")}</div>`); }
  return out.join("");
}
function optRow(h, o, cur, tag) {
  const r = o.r, v = o.v;
  return `<button class="kopt ${cur ? "cur" : ""}" type="button" data-act="enter" data-h="${h.id}" data-r="${r.id}"><span class="t"><b>${esc(r.name)}${tag ? ` <span class="ktg">${tag}</span>` : ""}</b><i>${esc(r.m.course)} · ${day(r.m.date)} · ${r.dist} · ${money(r.prize)}</i>
    <span class="ln">${typeChip(r)}${fitRow(v)}</span>${v.claim ? `<i style="color:var(--c-bad)">Every runner is for sale at ${money(v.claim)}</i>` : ""}${v.low ? `<i>Rated below this race: ${he(h)} would carry more than ${his(h)} rating deserves</i>` : ""}</span>
    <span class="r">${chipHtml(v)}<small>${cur ? "Entered ✓" : "Fee " + money(v.fee)}</small></span></button>`;
}

// ---------------------------------------------------------------- the training reports (Warren Hill)
// Training runs itself (owner, 20 Nov): at the end of each week the assistant trainer works the string and reports on
// each horse here: health, fitness, and anything notable on the gallops. A new report lights Warren Hill on the map.
const WORK = { work: "A serious piece of work", school: "Schooled", easy: "An easy week", ran: "Raced this week", quiet: "Steady canters", box: "In the box" };
SCREEN.warren = () => {
  const Rp = S.report;
  if (!Rp) return `<p class="lede">Your assistant trainer works the string every week and reports here: each horse's health, fitness and anything that stood out on the gallops.</p>
    <div class="empty"><b>No report yet.</b><br>The first one comes in at the end of this week.</div>`;
  if (!Rp.read) { Rp.read = true; save(); setTimeout(() => { drawNav(); drawBoard(); drawDock(); }, 0); }
  const rows = Rp.rows.filter((x) => C.horse(S, x.hid)), worth = (x) => x.rev.length || x.kind === "work" || x.kind === "box" ? 0 : 1;
  rows.sort((a, b) => worth(a) - worth(b));
  return `<p class="lede">The assistant trainer's report for <b>${esc(C.weekInfo(Rp.week).label)}, ${esc(C.weekInfo(Rp.week).title)}</b>. ${rows.length ? "Anything worth a look comes first." : ""}</p>
    <div class="rows">${rows.map((x) => { const h = C.horse(S, x.hid);
      return `<div class="hcard"><button class="top" type="button" data-act="openHorse" data-h="${h.id}">${coat(h)}<span class="id"><b>${esc(h.n)}${dslH(h)}</b><i>${who(h)}</i></span>${rated(h)}</button>
        <div class="kfacts"><span class="tk${x.kind === "box" ? " kwarn" : ""}">${esc(x.health)}</span><span class="tk${x.ok || x.kind === "box" ? "" : " kwarn"}">${esc(x.fit)}</span><span class="tk">${WORK[x.kind]}</span></div>
        ${x.text ? `<p class="say">“${esc(x.text)}”</p>` : ""}${x.rev.length ? revs(x.rev) : ""}${x.plan ? `<p class="rplan">${esc(x.plan)}</p>` : ""}</div>`; }).join("") || `<div class="empty">No horses in training.</div>`}</div>
    ${tip("train", "How training works", `Each week every horse gets what it needs: a serious gallop once a fortnight to find out more about it, schooling in between for the green ones, and an easy week for a tired one. Racing teaches most of all. The next report comes in at the end of this ${C.isWinter(S.week) ? "month" : "week"}.`)}`;
};

// ---------------------------------------------------------------- the sales (Tattersalls): the ring, with a rival bidder on every lot
// (a breeze-up two-year-old is seen on the gallop, not in the paddock)
const BZLOOKS = ["Breezed without much fire", "A neat type who breezed well within himself", "Strong and well made, with a lovely action on the gallop", "A real eyecatcher on the gallop"];
const looksOf = (l) => (l.kind === "breeze" ? BZLOOKS : LOOKS)[l.h.looks];
const LOOKS = ["Small and backward", "Plain, but a good walker", "Athletic, with a lovely action", "A real eyecatcher"], WH = ["Not for me.", "Fine. Nothing special.", "I like this one.", "I love this one. Don't lose it."];
const mareLine = (m) => `${starTxt(m.stars)} · ${R.tripLabel(Math.min(6, m.opt))} · ${R.groundLabel(m.gr)}`;
const KINDW = { yearling: "Yearling", breeze: "Two-year-old", foal: "Foal" };
// ---- the catalogue (owner, 25 Nov: "make a nicer log book"): read like a Tattersalls catalogue. The list is one line a
// lot, in catalogue order (by the dam's name); a lot's own page has the consignor, the pedigree and the family, the
// breeze or the form, the vet, your trainer's and your agent's word, and the guide, with the way into the ring.
const CONSIGN = { stud: ["Ashgrove Stud", "Kilcarn Park Stud", "Mount Hollow Stud", "Hazelbrook Farm", "Fern Hill Stud", "Ballyreagh Stud", "Castleton Lodge Stud", "Orchard House Stud", "Windmill Stud", "Ridgeway Farm", "Glebe House Stud", "Thornbury Park"],
  bz: ["Longstone Breeze-Ups", "Kilbride Pinhooking", "Oakmere Stables", "Clonard House", "Brackenhill Farm", "Starfield Breezers"] };
const COATW = { bay: "bay", chestnut: "chestnut", brown: "brown", grey: "grey", black: "black" };
const lotSexW = (l) => (l.m ? "mare" : l.h.sex === "f" ? "filly" : l.h.sex === "g" ? "gelding" : "colt");
const lotKindW = (l) => (l.m ? "Broodmare" : l.kind === "hit" ? `${l.h.age}yo ${lotSexW(l)} in training` : l.kind === "breeze" ? `Two-year-old ${lotSexW(l)}` : l.kind === "foal" ? `Foal, ${lotSexW(l)}` : `Yearling ${lotSexW(l)}`);
function consignor(l) { const n = C.lotName(l), r = C.jhash(n, "cons");
  if (l.kind === "hit") { const T = C.trainers(S).list; return `the yard of ${T[Math.floor(r * T.length)].n}`; }
  if (l.kind === "breeze") return CONSIGN.bz[Math.floor(r * CONSIGN.bz.length)];
  return CONSIGN.stud[Math.floor(r * CONSIGN.stud.length)]; }
// the family, as the catalogue writes it under the 1st dam: her own racing and her best produce, dealt from her stars
// (the same every time for the same mare)
function family(damN, st, m) {
  const r = (k) => C.jhash(damN, "fam" + k), N = (k) => { if (window.TBNAMES) { const L = R.D.stallions, sire = L[Math.floor(r(k + "s") * L.length)]; const n = TBNAMES.make({ sire: sire && sire.n, dam: damN, sex: r(k + "x") < 0.5 ? "c" : "f", rnd: TBNAMES.makeRnd(damN + "|fam|" + k) }); if (n) return n; }
    const A = R.D.NA || ["Silver"], B2 = R.D.NB || ["Arrow"]; return A[Math.floor(r(k + "a") * A.length)] + " " + B2[Math.floor(r(k + "b") * B2.length)]; };
  const own = [[62, 79], [80, 92], [93, 104], [105, 114], [115, 124]][st - 1] || [62, 79], or = Math.round(own[0] + r(1) * (own[1] - own[0])), wins = st <= 1 && r(2) < 0.4 ? 0 : 1 + Math.floor(r(3) * (st + 1));
  const bt = st >= 5 ? "Group" : st >= 4 ? "Listed" : "";
  // a mare new to the book (m.made) has her own racing, and one just out of training has had no foals yet
  if (m && m.made) {
    const rc = m.peakOR == null ? "unraced" : m.wins ? `won ${m.wins} race${m.wins > 1 ? "s" : ""}${bt ? ` including a ${bt === "Group" ? "Group " + (r(4) < 0.4 ? 1 : r(4) < 0.7 ? 2 : 3) : "Listed"} race` : ""}, rated ${m.peakOR}` : `placed, rated ${m.peakOR}`;
    if (m.age <= 6) return `<b>${esc(damN)}</b>, by ${bl(m.by)}, ${rc}. A maiden mare, just out of training: her first foal is still to come.`;
    const n = Math.min(m.age - 5, 1 + Math.floor(r(5) * 5)), w = Math.min(n, Math.floor(n * (0.3 + st * 0.12) + r(6)));
    return `<b>${esc(damN)}</b>, by ${bl(m.by)}, ${rc}. Dam of ${n} runner${n > 1 ? "s" : ""}${w ? `, ${w} winner${w > 1 ? "s" : ""}` : ", none a winner yet"}.`;
  }
  const raced = wins ? `won ${wins} race${wins > 1 ? "s" : ""}${bt ? ` including a ${bt === "Group" ? "Group " + (r(4) < 0.4 ? 1 : r(4) < 0.7 ? 2 : 3) : "Listed"} race` : ""}, rated ${or}` : `placed, rated ${or}`;
  const runners = 1 + Math.floor(r(5) * 5), winners = Math.min(runners, Math.floor(runners * (0.3 + st * 0.12) + r(6)));
  const best = [], bo = [[58, 72], [68, 84], [76, 96], [86, 108], [96, 118]][st - 1] || [60, 75];
  for (let i = 0; i < Math.min(winners, 2); i++) { const v = Math.round(bo[0] + r(7 + i) * (bo[1] - bo[0])); best.push(`<b>${esc(N(i))}</b> (${v >= 110 ? "Group winner, " : v >= 100 ? "Listed winner, " : "won, "}rated ${v})`); }
  const produce = runners === 1 ? (winners ? `Her one runner so far, ${best[0]}, has won.` : "Her one runner so far has yet to win.")
    : `Dam of ${runners} runners${winners ? `, ${winners} winner${winners > 1 ? "s" : ""}, including ${best.join(" and ")}` : ", none a winner yet"}.`;
  return `<b>${esc(damN)}</b> ${raced}. ${produce}`;
}
// the lot's one line in the list: the figure a buyer looks for first, by the kind of sale
function keyFact(l) {
  if (l.m) { const m = l.m; return `${starTxt(m.stars)} · ${m.age}yo${m.inFoal ? ` · in foal to ${esc(m.inFoal.sire)}` : " · empty"}`; }
  const h = l.h;
  if (l.kind === "hit") return `<b>Rated ${h.or}</b> · form ${esc(C.formFigs(h, 6)) || "–"} · ${h.wins} win${h.wins === 1 ? "" : "s"}`;
  if (l.kind === "breeze") { const bz = C.breezeRank(S, l); return `<b>${l.secs.toFixed(2)}s</b> breeze${bz ? ` · ${bz.pos === 1 ? "fastest" : bz.pos + ordinal(bz.pos) + " fastest"} of ${bz.of}` : ""}`; }
  return `${C.lotTags(l)[1][1]} pedigree · ${LOOKS[h.looks].split(",")[0].toLowerCase()}`;
}
const keyFactA = (l) => { const a = l.h && C.agentRead(S, l); return keyFact(l) + (a ? ` · <span class="cka">agent ${a.lo}–${a.hi}</span>` : ""); };
function lotRow(l) {
  const pick = C.agentPick(S) === l, h = l.h, st = l.done === "you" ? `<span class="cst you">Yours · ${money(l.price)}</span>` : l.done === "riv" ? `<span class="cst">Sold · ${money(l.price)}</span>` : l.done === "out" ? `<span class="cst">Not sold</span>` : "";
  const tags = [pick ? `<span class="ctg ag">Agent's pick</span>` : "", h && l.wh === 3 && !l.done ? `<span class="ctg tr">Trainer loves</span>` : "", l.gem && !l.done ? `<span class="ctg tr">Trainer's eye</span>` : ""].join("");
  return `<button class="cat${l.done ? " gone" : ""}${l.done === "you" ? " mine" : ""}" type="button" data-act="lot" data-l="${l.id}"><span class="cno"><i>Lot</i><b>${l.id}</b></span>
    <span class="cmn"><b>${esc(C.lotName(l))}</b><i>${l.m ? `${l.m.age}yo mare` : `${esc(COATW[h.colour] || "bay")} ${lotSexW(l)}${l.kind === "hit" ? `, ${h.age}` : ""}`} · ${l.m ? `${esc(R.tripLabel(Math.min(6, l.m.opt)))} family` : `by ${esc(h.sire)} out of ${esc(h.dam)}`}</i><span class="ck">${keyFactA(l)}</span>${tags || st ? `<span class="ctgs">${st}${tags}</span>` : ""}</span>
    <span class="cg"><b>${money(l.guide)}</b><i>Guide</i></span></button>`;
}
// sort and filter, kept while the sale is on
const CSORT = { lot: "Lot", lo: "Cheapest", hi: "Dearest", fast: "Fastest", or: "Highest rated", ped: "Best bred", st: "Most stars" };
function catOrder() {
  const L = S.sale.lots, k = L[0] && L[0].kind, c = UI.cat || (UI.cat = { s: "lot", f: "all" });
  const own = k === "breeze" ? "fast" : k === "hit" ? "or" : k === "mare" ? "st" : "ped", sorts = ["lot", "lo", "hi", own];
  if (!sorts.includes(c.s)) c.s = "lot";
  const reach = (l) => { const x = C.ringCan(S, l); return !x.full && C.ringOpen(l) <= x.to; };
  const F = { all: () => true, c: (l) => l.h && l.h.sex !== "f", f: (l) => l.h && l.h.sex === "f", reach: (l) => !l.done && reach(l), left: (l) => !l.done };
  const fl = [["all", "All"], ...(k === "mare" ? [] : [["c", "Colts"], ["f", "Fillies"]]), ["reach", "In reach"], ["left", "To come"]];
  if (!F[c.f] || (k === "mare" && (c.f === "c" || c.f === "f"))) c.f = "all";
  const key = { lot: (l) => l.id, lo: (l) => l.guide, hi: (l) => -l.guide, fast: (l) => l.secs, or: (l) => -l.h.or, ped: (l) => -((l.h.ss || 1) + (l.h.ds || 1)) * 1e7 - l.guide, st: (l) => -l.m.stars * 1e7 - l.guide }[c.s];
  return { list: L.filter(F[c.f]).sort((a, b) => key(a) - key(b) || a.id - b.id), sorts, fl, c };
}
function catList() {
  const { list, sorts, fl, c } = catOrder(), cards = c.v !== "list";
  const chips = (arr, cur, act) => arr.map(([v, t]) => `<button type="button" data-act="${act}" data-k="${v}" class="${cur === v ? "on" : ""}">${t}</button>`).join("");
  return `<div class="catbar"><div class="ctabs mini">${chips([["cards", "Cards"], ["list", "List"]], cards ? "cards" : "list", "catView")}<span class="cbsep"></span>${chips(sorts.map((v) => [v, CSORT[v]]), c.s, "catSort")}</div><div class="ctabs mini">${chips(fl, c.f, "catFilt")}</div></div>
    ${!list.length ? `<div class="empty">No lots to show.</div>` : cards ? lotCarousel(list) : `<div class="catlist">${list.map(lotRow).join("")}</div>`}`;
}
// THE CATALOGUE AS CARDS (owner: "slide through each lot like a carousel; a more graphic way to show each horse's
// information"): one big card a lot, swiped across (or the arrows), with what matters at a glance: the picture, the
// sale's own key figure (the rating, the breeze, the pedigree, the mare's class), the trainer's bar, trip and ground,
// and the agent's and trainer's word. The full page is a tap away, and it slides on lot to lot too
function lotCarousel(list) {
  if (UI.carS !== S.sale.name + S.yr) { UI.carS = S.sale.name + S.yr; UI.carI = null; }
  const i = Math.max(0, list.findIndex((l) => l.id === UI.carI));
  return `<div class="lcarw"><div class="lcnav"><button type="button" class="lcb" data-act="carGo" data-d="-1" aria-label="The lot before">‹</button><span id="lcN">${i + 1} of ${list.length}</span><button type="button" class="lcb" data-act="carGo" data-d="1" aria-label="The next lot">›</button></div>
    <div class="lcar" id="lcar" data-i="${i}">${list.map(lotCard).join("")}</div></div>`;
}
function lotCard(l) {
  const h = l.h, m = l.m, pick = C.agentPick(S) === l, ag = h && C.agentRead(S, l), can = !l.done && C.ringCan(S, l);
  const tags = [pick ? `<span class="ctg ag">Agent's pick</span>` : "", h && l.wh === 3 && !l.done ? `<span class="ctg tr">Trainer loves</span>` : "", l.gem && !l.done ? `<span class="ctg tr">Trainer's eye</span>` : "", l.top && !l.done ? `<span class="ctg ag">Headline lot</span>` : ""].join("");
  const st = l.done === "you" ? `<span class="cst you">Yours · ${money(l.price)}</span>` : l.done === "riv" ? `<span class="cst">Sold · ${money(l.price)}</span>` : l.done === "out" ? `<span class="cst">Not sold</span>` : "";
  // the sale's own key figure, big
  let key = "";
  if (m) key = `<div class="lck"><i>Class</i><b>${m.stars}★</b><small>${pips(m.stars).replace('class="pips"', 'class="pips sm"')}</small></div><div class="lck"><i>Her stock</i><b class="sm">${esc(R.tripLabel(Math.min(6, m.opt)))}</b><small>${esc(R.groundLabel(m.gr).toLowerCase())}</small></div>`;
  else if (l.kind === "hit") key = `<div class="lck"><i>Rating</i><b>${h.or}</b><small>${h.runs} runs · ${h.wins} win${h.wins === 1 ? "" : "s"}</small></div><div class="lck"><i>Form</i><b class="sm fm">${esc(C.formFigs(h, 6)) || "–"}</b><small>latest on the right</small></div>`;
  else if (l.kind === "breeze") { const bz = C.breezeRank(S, l); key = `<div class="lck"><i>The breeze</i><b>${l.secs.toFixed(2)}<em>s</em></b><small>two furlongs</small></div><div class="lck"><i>Of ${bz ? bz.of : "?"}</i><b class="sm">${bz ? (bz.pos === 1 ? "Fastest" : bz.pos + ordinal(bz.pos)) : "–"}</b><small>${bz && bz.pos > 1 ? bz.off.toFixed(2) + "s off the best" : "the quickest of the sale"}</small></div>`; }
  else key = `<div class="lck"><i>Sire</i>${sirePips(h.sire, h.ss)}<small>${esc(h.sire)}${(R.sireOf(h.sire) || {}).vary ? " · unproven" : ""}</small></div><div class="lck"><i>Dam</i>${pips(h.ds)}<small>${["", "a modest family", "a winning family", "a good family", "a black-type family", "a top-class family"][h.ds]}</small></div>`;
  const gr = h && h.k.gh ? `<span class="gp">${["H", "S", "G", "Qr", "Qk"].map((x, i) => { const kn = h.k.gr[i], gu = R.groundMod(h.k.gh, i) > 0 ? 2 : R.groundMod(h.k.gh, i) === 0 ? 1 : 0; return `<u class="${kn != null ? "g" + kn : "h" + gu}">${x}</u>`; }).join("")}</span>` : "";
  const tr = h && tripRead(h);
  const say = h ? (l.kind === "hit" ? l.read : `${WH[l.wh]}${h.looks != null ? " " + looksOf(l) + "." : ""}`) : "";
  return `<article class="lcard${l.done ? " gone" : ""}${l.done === "you" ? " mine" : ""}" data-l="${l.id}">
    <header><span class="lcno"><i>Lot</i><b>${l.id}</b></span><span class="lctg">${st}${tags}</span><span class="lcg"><i>Guide</i><b>${money(l.guide)}</b></span></header>
    <div class="lcid">${hpic(h || { id: Math.floor(C.jhash(m.n, "port") * 97), colour: ["bay", "bay", "brown", "chestnut", "grey"][Math.floor(C.jhash(m.n, "coat") * 5)] }, true)}<div><h3>${esc(C.lotName(l))}</h3>
      <p>${m ? `${m.age}-year-old broodmare${m.peakOR ? `, raced to ${m.peakOR}` : ""}</p><p class="lcped">${m.inFoal ? `In foal to <b>${esc(m.inFoal.sire)}</b>` : "Not in foal"}` : `${esc(COATW[h.colour] || "bay")} ${lotSexW(l)}${l.kind === "hit" ? `, ${h.age}` : ""}`}</p>${h ? `<p class="lcped">by <b>${esc(h.sire)}</b><br>out of <b>${esc(h.dam)}</b></p>` : ""}</div></div>
    <div class="lckeys">${key}</div>
    ${h ? `<div class="lcab"><div class="lcabh"><i>${l.kind === "hit" ? "Ability" : "Could become"}</i><b>${pword(h)}</b></div>${abilityBar(h, false, true, !h.runs, ag)}${ag ? `<small class="lcag">${esc(ag.who)}: ${ag.lo}–${ag.hi}${ag.cheap ? " · value here" : ag.dear ? " · paying for the pedigree" : ""}</small>` : ""}</div>
    <div class="lctg2"><div><i>Trip</i><b>${readTxt(tr, "?")}</b></div><div><i>Ground</i>${gr || "<b><em>?</em></b>"}</div></div>` : ""}
    ${say ? `<p class="lcsay">“${esc(say)}”</p>` : ""}
    <div class="lcgo"><button class="btn sm line" type="button" data-act="lot" data-l="${l.id}">The full page</button>${l.done ? "" : `<button class="btn sm ring" type="button" data-act="ring2" data-l="${l.id}" ${can && can.full ? "disabled" : ""}>${ico("gavel")}Into the ring</button>`}</div></article>`;
}
// a lot's page in the catalogue
function lotPage(l) {
  const h = l.h, m = l.m, n = C.lotName(l), box = 100 + Math.floor(C.jhash(n, "box") * 380), barn = "ABCDEFGH"[Math.floor(C.jhash(n, "barn") * 8)];
  const can = C.ringCan(S, l), sire = h ? R.sireOf(h.sire) : null, ag = C.agentRead(S, l), pick = C.agentPick(S) === l, yr = 2025 + S.yr;
  const ord = catOrder().list, oi = ord.indexOf(l), prv = oi > 0 ? ord[oi - 1] : null, nxt = oi >= 0 && oi < ord.length - 1 ? ord[oi + 1] : null;
  let b = `<div class="lpnav"><button class="back" type="button" data-act="lot" data-l="">${BACK}The catalogue</button><span>${oi >= 0 ? `<button type="button" class="lcb" data-act="lot" data-l="${prv ? prv.id : ""}" ${prv ? "" : "disabled"} aria-label="The lot before">‹</button><i>${oi + 1} of ${ord.length}</i><button type="button" class="lcb" data-act="lot" data-l="${nxt ? nxt.id : ""}" ${nxt ? "" : "disabled"} aria-label="The next lot">›</button>` : ""}</span></div>
    <article class="catpg"><header class="cp-top"><span class="cp-lot"><i>Lot</i><b>${l.id}</b></span><span class="cp-con">Consigned by <b>${esc(consignor(l))}</b><br>Barn ${barn}, box ${box} · ${esc(S.sale.name)}</span></header>
    <div class="cp-id">${h ? hpic(h, true) : ""}<div><h3>${esc(n)}</h3><p>${m ? `${[8, 11, 18].includes(m.age) ? "An" : "A"} ${m.age}-year-old broodmare${m.inFoal ? `, in foal to ${bl(m.inFoal.sire)}` : ", not in foal"}` : `A ${esc(COATW[h.colour] || "bay")} ${lotSexW(l)}${l.kind === "hit" ? `, ${h.age} years old` : `, foaled ${yr - h.age}`}`}</p>${l.done ? "" : `<p class="cp-quick"><span>Guide <b>${money(l.guide)}</b></span><button class="btn sm ring" type="button" data-act="ring2" data-l="${l.id}">Into the ring</button></p>`}</div></div>`;
  // the pedigree: sire over dam, as the catalogue sets it out
  if (h) b += `<table class="ped"><tr><th>Sire</th><td><b>${bl(h.sire)}</b> ${sirePips(h.sire, h.ss)}<small>${sire && sire.by ? `by ${bl(sire.by)} · ` : ""}${sire ? `stock best at ${R.tripLabel(Math.min(6, sire.opt))}, ${sire.peak === "e" ? "early types" : sire.peak === "l" ? "late developers" : "improving with time"}${sire.own ? "" : ` · fee ${money(sire.fee)}`}` : ""}</small></td></tr>
      <tr><th>Dam</th><td><b>${bl(h.dam)}</b> ${pips(h.ds)}<small>${["", "a modest family", "a winning family", "a good family", "a black-type family", "a top-class family"][h.ds]}${(() => { const d = bloodOf(h.dam); return d && d.x.line ? ` · ${esc(d.x.line)} | ${esc(d.x.code)}` : ""; })()}</small></td></tr></table>
    <div class="cp-fam"><i>1st dam</i><p>${family(h.dam, h.ds)}</p></div>`;
  else b += `<table class="ped"><tr><th>Class</th><td>${pips(m.stars)}<small>${m.stars}-star mare · her stock ${R.tripLabel(Math.min(6, m.opt))} · ${R.groundLabel(m.gr).toLowerCase()}${m.line ? ` · ${esc(m.line)} | ${esc(m.code)}` : ""}</small></td></tr></table><div class="cp-fam"><i>Her family</i><p>${family(m.n, m.stars, m)}</p></div>${l.top ? `<p class="knote">The sale's headline lot. A mare of this class comes on the market perhaps once in a few years, and the big studs will be bidding.</p>` : ""}${bloodFacts({ kind: "m", x: m })}`;
  // what this sale's buyers look at first
  if (l.kind === "breeze") { const bz = C.breezeRank(S, l), best = S.sale.lots.filter((x) => x.secs).reduce((a, x) => Math.min(a, x.secs), 99);
    b += `<div class="cp-key bz"><div><i>The breeze</i><b>${l.secs.toFixed(2)}s</b><small>two furlongs, on the all-weather</small></div><div><i>Of ${bz.of} breezed</i><b>${bz.pos === 1 ? "Fastest" : bz.pos + ordinal(bz.pos)}</b><small>${bz.pos === 1 ? "the quickest time of the sale" : `${bz.off.toFixed(2)}s off ${best.toFixed(2)}s`}</small></div></div>`; }
  if (l.kind === "hit") b += `<div class="cp-key"><div><i>Rating</i><b>${h.or}</b><small>${h.runs} runs · ${h.wins} win${h.wins === 1 ? "" : "s"} · ${h.pl} placed</small></div><div><i>Form</i><b class="fm">${esc(C.formFigs(h, 8)) || "–"}</b><small>latest on the right</small></div></div>`;
  if (h) b += `<div class="panel pot"><div><i>Your trainer's estimate</i><b>${pword(h)}</b></div>${abilityBar(h, true, false, !h.runs, ag)}
      <p class="fcw">${l.kind === "hit" ? `The bar is your trainer's estimate from ${his(h)} form.` : `The bar is your trainer's estimate of what ${he(h)} could become when fully grown, from the pedigree and the look of ${him(h)}.`} ${ag ? `The gold bracket is ${esc(ag.who)}'s read of the horse ${him(h)}self (${ag.lo}–${ag.hi}): an agent sees what the pedigree can't, so trust it more than the bar${ag.cheap ? ". Here it says the others are bidding on the pedigree: there's value" : ag.dear ? ". Here it says you'd be paying for the pedigree, not the horse" : ""}.` : `A bloodstock agent would read the horse ${him(h)}self, not just the pedigree.`}</p></div>
    ${primaryBig(h)}${tiles(h)}<p class="explain">${tileInfo(h, UI.tile)}</p>${UI.tile === "trip" ? tripBar(h) : ""}`;
  if (l.vet) b += `<p class="kvet cp-vet"><b>The vet:</b> ${esc(l.vet)}</p>`;
  const say = h ? (l.kind === "hit" ? l.read : `${WH[l.wh]}${h.looks != null ? " " + looksOf(l) + "." : ""}${l.read ? " " + l.read : ""}`) : "";
  if (say) b += `<p class="quote">“${esc(say)}”<br><small>Your trainer</small></p>`;
  if (ag) b += `<p class="lagent${ag.cheap ? " good" : ag.dear ? " bad" : ""}"><b>${esc(ag.who)}${pick ? " · his pick of the sale" : ""}:</b> ${esc(ag.say)}</p>`;
  else if (h) b += `<p class="knote">A bloodstock agent would give you a closer read of the talent beyond the pedigree. Hire one below the catalogue.</p>`;
  // the guide and the way in
  b += `<div class="cp-go"><div class="cp-g"><i>Guide</i><b>${money(l.guide)}</b><small>Bidding opens at ${money(C.ringOpen(l))}</small></div>`;
  if (l.done === "you") b += `<div class="cp-st you"><b>Yours for ${money(l.price)}.</b>${m ? " She is in your paddocks." : l.kind === "yearling" || l.kind === "foal" ? " At the stud until two." : " In the yard."}</div>`;
  else if (l.done === "riv") b += `<div class="cp-st">Sold to ${esc(l.by)} for ${money(l.price)}.</div>`;
  else if (l.done === "out") b += `<div class="cp-st">Not sold: nobody bid.</div>`;
  else b += `<button class="btn ring" type="button" data-act="ring2" data-l="${l.id}">${ico("gavel")}Into the ring</button><small class="cp-can">${can.full ? esc(can.why) + ": you can watch, not bid." : `You can bid up to ${money(can.to)}${S.sale.reserve ? ` (${money(S.sale.reserve)} kept back for the keep)` : ""}.`}</small>`;
  return b + `</div></article>`;
}
// ---- the sale ring (owner, 25 Nov: the short game's live auction): the lot walks the ring under the board, five rival
// trainers sit round it, the clock runs to "going once, going twice" and the hammer. C.ringSeats are the rivals and their
// limits; the timing is chance. It sits over everything, so on a phone the board and the sheet under it are hidden
// (body.auc-open) and its two timers stop when it closes.
let A = null;
const aucEl = (id) => A && A.box.querySelector("#" + id);
function aucOpen(id) {
  const l = S.sale && S.sale.lots.find((x) => x.id === id); if (!l || l.done || A) return;
  const can = C.ringCan(S, l), seats = C.ringStart(S, id); save();
  A = { l, seats: seats.map((r) => ({ ...r, wait: null })), price: null, lead: null, last: performance.now(), log: [], call: -1, done: false, to: can.full ? 0 : can.to, why: can.why,
    autoOn: false, ang: Math.random() * 6.28 };
  A.auto = Math.max(C.ringOpen(l), Math.min(A.to, l.guide));
  const box = document.createElement("div"); box.className = "auc"; box.id = "auc"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", `Tattersalls, lot ${l.id}`);
  box.innerHTML = aucHTML(); document.body.appendChild(box); document.body.classList.add("auc-open");
  A.box = box; box.addEventListener("click", aucClick); aucPaint(); A.timer = setInterval(aucTick, 100); A.raf = requestAnimationFrame(aucWalk);
  if (window.TBLOG) TBLOG("ring " + id);
}
function aucHTML() {
  const l = A.l, h = l.h, n = C.lotName(l), sx = lotSexW(l).toUpperCase(), fact = keyFact(l);
  const seat = (r) => `<div class="seat" id="seat-${r.i}" style="left:${r.seat[0]}%;top:${r.seat[1]}%;--c:${r.c}"><span class="seat-bub"></span><span class="seat-dot"></span><span class="seat-tag">${esc(r.sh)}</span></div>`;
  return `<div class="auc-scene"><div class="auc-img" role="img" aria-label="The Tattersalls sale ring from above"></div>
      <div class="auc-board" aria-hidden="true"><div class="ab-l">LOT ${l.id} · ${sx}</div><div class="ab-p" id="abP">—</div><div class="ab-w" id="abW">OPENING</div></div>
      <div class="auc-lot" id="aucLot" aria-hidden="true">LOT ${l.id}</div>
      <svg class="auc-clock" id="aucClock" viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="44"/><circle class="arc" id="abArc" cx="50" cy="50" r="44" stroke-dasharray="276.5" stroke-dashoffset="276.5"/></svg>
      <div class="auc-call" id="aucCall" aria-live="assertive"></div>
      ${A.seats.map(seat).join("")}
      <div class="seat me" id="seat-me" style="left:${C.RING_ME[0]}%;top:${C.RING_ME[1]}%"><span class="seat-bub"></span><img class="silk" src="${myIcon(64)}" alt=""><span class="tri"></span></div>
    </div>
    <div class="auc-panel">
      <div class="auc-top"><h2 class="auc-h">Lot ${l.id} · ${esc(n)}</h2><div class="auc-k">TATTERSALLS · ${esc(S.sale.name.toUpperCase())}</div></div>
      <div class="auc-ped">${h ? `<span><i>S</i><b>${esc(h.sire)}</b> ${sireTxt(h.sire, h.ss)}</span><span><i>D</i><b>${esc(h.dam)}</b> ${starTxt(h.ds)}</span>` : `<span><i>M</i><b>${esc(n)}</b> ${starTxt(l.m.stars)}</span><span>${l.m.inFoal ? `In foal to <b>${esc(l.m.inFoal.sire)}</b>` : "Not in foal"}</span>`}</div>
      <div class="auc-facts"><span>${fact}</span><span>Guide <b>${money(l.guide)}</b></span><span>${A.to ? `You can go to <b>${money(A.to)}</b>` : `<b>${esc(A.why || "No money to bid")}</b>`}</span></div>
      <div class="auc-now" aria-live="polite"><div class="lbl" id="aucLbl">Opening bid</div><div class="big" id="aucBig"></div><div class="who" id="aucWho">No bids yet</div></div>
      <button class="btn auc-bid" type="button" id="aucBid" data-a="bid">Bid</button>
      <div class="auc-auto"><span>Bid for me up to</span><button class="auc-sq" type="button" data-a="minus" aria-label="Lower my limit">−</button><span class="amt" id="autoAmt"></span><button class="auc-sq" type="button" data-a="plus" aria-label="Raise my limit">+</button><button class="auc-on" type="button" id="autoOn" data-a="auto" aria-pressed="false">Off</button></div>
      <ul class="auc-log" id="aucLog"></ul>
      <button class="btn line auc-x" type="button" id="aucLeave" data-a="leave">Leave the ring</button>
    </div>`;
}
function aucClick(e) {
  const b = e.target.closest("[data-a]"); if (!b || !A) return; const k = b.dataset.a;
  if (k === "bid") aucPlace("me");
  else if (k === "leave") aucLeave();
  else if (k === "auto") { A.autoOn = !A.autoOn; aucPaint(); }
  else if (k === "minus" || k === "plus") { const st = C.ringInc(A.auto) * 2; A.auto = Math.max(C.ringOpen(A.l), Math.min(A.to, A.auto + (k === "plus" ? st : -st))); aucPaint(); }
}
const aucNext = () => C.ringNext(A.l, A.price);
const aucTimes = () => (A.price == null ? [3.2, 4.9, 6.3] : [2.2, 3.5, 4.8]);
function aucWalk() {
  if (!A) return; const el = aucEl("aucLot");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !A.done) A.ang += 0.0035;
  if (el) { el.style.left = (49.5 + 19 * Math.cos(A.ang)) + "%"; el.style.top = (51.5 + 13.5 * Math.sin(A.ang)) + "%"; }
  A.raf = requestAnimationFrame(aucWalk);
}
// nearer their limit, the longer a rival hesitates
function rivalWait(r, nx) { const q = nx / r.ceil, x = Math.random(); return Math.min(4.4, q < 0.7 ? 0.4 + x * 0.9 : q < 0.9 ? 0.9 + x * 1.6 : 1.8 + x * 2.5); }
function aucTick() {
  if (!A || A.done) return;
  const e = (performance.now() - A.last) / 1000, nx = aucNext(); let who = null;
  for (const r of A.seats) { if (r.i === A.lead || r.ceil < nx) { r.wait = null; continue; } if (r.wait == null) r.wait = rivalWait(r, nx); if (e >= r.wait && (!who || r.wait < who.wait)) who = r; }
  if (who) return aucPlace(who.i);
  if (A.autoOn && A.lead !== "me" && nx <= A.auto && nx <= A.to && e >= 0.6) return aucPlace("me");
  const T3 = aucTimes(), call = e >= T3[2] ? 3 : e >= T3[1] ? 2 : e >= T3[0] ? 1 : 0;
  if (call !== A.call) { A.call = call; if (call === 3) return aucHammer(); aucCall(call); }
  const arc = aucEl("abArc"); if (arc) arc.setAttribute("stroke-dashoffset", (276.5 * (1 - Math.min(1, e / T3[2]))).toFixed(1));
  aucEl("aucClock").classList.toggle("hot", call >= 2);
}
function aucCall(k) {
  const txt = A.price == null ? ["", `Who'll start me at ${money(C.ringOpen(A.l))}?`, "Anyone at all?", ""][k] : ["", "Going once…", "Going twice…", ""][k];
  const c = aucEl("aucCall"); c.className = "auc-call"; c.textContent = txt; void c.offsetWidth; if (txt) c.classList.add("pop");
}
function aucPlace(id) {
  if (!A || A.done) return; const nx = aucNext();
  if (id === "me" && (nx > A.to || A.lead === "me")) return;
  A.price = nx; A.lead = id; A.last = performance.now(); A.call = -1; A.seats.forEach((r) => (r.wait = null));
  const name = id === "me" ? "You" : A.seats[id].n;
  A.log.unshift(`${money(nx)} · ${name}`); A.log = A.log.slice(0, 6);
  const seat = aucEl("seat-" + id);
  if (seat) { seat.querySelector(".seat-bub").textContent = money(nx); seat.classList.remove("pop"); void seat.offsetWidth; seat.classList.add("pop"); clearTimeout(seat._h); seat._h = setTimeout(() => seat.classList.remove("pop"), 1400); }
  const p = aucEl("abP"); p.classList.remove("flash"); void p.offsetWidth; p.classList.add("flash");
  aucCall(0); aucPaint();
}
function aucPaint() {
  if (!A) return; const nx = aucNext(), me = A.lead === "me", lead = A.lead != null && !me ? A.seats[A.lead] : null;
  aucEl("abP").textContent = money(A.price == null ? C.ringOpen(A.l) : A.price);
  aucEl("abW").textContent = A.done ? (A.lead != null ? "SOLD" : "NOT SOLD") : me ? "BID: YOUR SEAT" : lead ? "BID: " + lead.sh.toUpperCase() : "OPENING";
  aucEl("aucLbl").textContent = A.price == null ? "Opening bid" : "Current bid";
  aucEl("aucBig").textContent = money(A.price == null ? C.ringOpen(A.l) : A.price);
  const w = aucEl("aucWho"); w.className = "who " + (me ? "me" : lead ? "them" : "");
  w.textContent = A.done && me ? "Knocked down to you" : A.done && lead ? `Sold to ${lead.n}` : A.done ? "Not sold" : me ? "You're the top bidder" : lead ? `${lead.n} has it` : "No bids yet";
  const bid = aucEl("aucBid"), can = !A.done && !me && nx <= A.to;
  bid.disabled = !can; bid.textContent = A.done ? "Hammer down" : me ? "You hold the bid" : !A.to ? A.why || "You can't bid" : nx > A.to ? `Can't go to ${money(nx)}` : `Bid ${money(nx)}`;
  aucEl("autoAmt").textContent = money(A.auto);
  const on = aucEl("autoOn"); on.textContent = A.autoOn ? "On" : "Off"; on.classList.toggle("on", A.autoOn); on.setAttribute("aria-pressed", A.autoOn); on.disabled = !A.to;
  const lv = aucEl("aucLeave"); lv.disabled = !A.done && me; lv.textContent = A.done ? "Back to the catalogue" : "Leave the ring";
  aucEl("aucLog").innerHTML = A.log.map((x) => `<li>${esc(x)}</li>`).join("");
  A.seats.forEach((r) => { const s2 = aucEl("seat-" + r.i); if (s2) s2.classList.toggle("out", A.done || (r.i !== A.lead && r.ceil < nx)); });
}
function aucHammer() {
  A.done = true; clearInterval(A.timer);
  const l = A.l, c = aucEl("aucCall"), arc = aucEl("abArc"), n = C.lotName(l); if (arc) arc.setAttribute("stroke-dashoffset", 0);
  const r = C.ringEnd(S, l.id, A.lead, A.price); let msg;
  if (r === "won") { msg = "SOLD!"; A.out = { won: 1, text: `${n} is yours for ${money(A.price)}.` }; }
  else if (r === "unsold") { msg = "Not sold"; A.out = { text: `Nobody bid on lot ${l.id}. ${n} leaves the ring unsold.` }; }
  else { msg = "Sold"; A.out = { text: `Lot ${l.id} sold to ${A.seats[A.lead].n} for ${money(A.price)}.` }; }
  c.className = "auc-call sold"; c.textContent = msg; void c.offsetWidth; c.classList.add("pop");
  if (B.Sound && B.Sound.gavel) B.Sound.gavel();
  A.log.unshift(A.out.won ? `Knocked down to you at ${money(A.price)}` : A.out.text); aucPaint(); save();
  if (A.out.won) { const before = A.price; setTimeout(() => { if (A && A.out && A.out.won) aucClose(); }, 1800); tumble(-before); }
}
// walking out: the rivals settle it between themselves
function aucLeave() {
  if (!A) return; if (A.done) return aucClose(); if (A.lead === "me") return;
  const r = C.ringFinish(S, A.l, A.price, A.lead); A.price = r.price; A.lead = r.lead; aucHammer(); aucClose();
}
function aucClose() {
  if (!A) return; clearInterval(A.timer); cancelAnimationFrame(A.raf);
  const out = A.out; A.box.removeEventListener("click", aucClick); A.box.remove(); A = null; document.body.classList.remove("auc-open");
  if (out) toast(out.text); save(); render();
}
// a bloodstock agent (owner, 23 Nov): three standards; the better he is, the closer his read of a horse's talent
function agentPanel() {
  const cur = C.agentOf(S);
  return `<div class="sec"><h2>Your bloodstock agent</h2><span>${cur ? `${esc(cur.n)} for this sale · ${Math.round(cur.com * 100)}% of what he buys` : "None: your trainer's eye only. Take one on for this sale: a fee now, and a small commission on what he buys"}</span></div>
    <div class="rows">${C.AGENTS.map((a, i) => { if (!a) return ""; const on = S.agent === i, can = !a.tier || C.tierOf(S) >= a.tier;
      return `<div class="hcard fac${on ? " have" : ""}"><div class="plan${on ? " run" : ""}"><div class="p"><b>${esc(a.n)}</b>${esc(a.w)}. He reads each lot's talent beyond its pedigree${a.noise <= 0.35 ? ", very closely" : a.noise <= 0.8 ? ", closely" : ", roughly"}, and what's learned comes with the horse.<i class="facc">${money(a.fee)} for this sale, and ${Math.round(a.com * 100)}% commission${a.tier && !can ? ` · works for ${an(C.TIERS[a.tier].n)} or bigger` : ""}</i></div>
        <button class="btn sm${on ? " line" : ""}" type="button" data-act="hireAgent" data-i="${on ? 0 : i}" ${can ? "" : "disabled"}>${on ? "Let go" : `Hire, ${money(a.fee)}`}</button></div></div>`; }).join("")}</div>`;
}
// your own horses this sale will take (a week's notice of every sale is in the post)
function sellPanel() {
  const L = C.sellable(S); if (!L.length) return "";
  return `<div class="sec"><h2>Sell at this sale</h2><span>the rival trainers bid on pedigree, looks and form; your homebreds fetch more as your name grows</span></div>
    <div class="panel"><table class="kv">${L.map((x) => `<tr><td><b>${esc(x.n)}</b><i>${esc(x.what)}</i></td><td><button class="btn sm bad" type="button" data-act="ring" data-k="${x.kind}" data-id="${x.id}">Into the ring</button></td></tr>`).join("")}</table></div>`;
}
SCREEN.tatts = () => {
  if (UI.lot) { const l = S.sale && S.sale.lots.find((x) => x.id === UI.lot); if (l) return lotPage(l); UI.lot = null; }
  const ahead = Object.keys(C.SALES).map(Number).sort((a, b) => a - b);
  const list = ahead.map((w) => { const d = w - S.week; return `<tr><td><b>${esc(C.SALES[w].name)}</b><i>${weekName(w)} · ${C.fmtSpan(w, S.yr)} · ${C.SALES[w].lots[0][1]} lots · ${esc(C.SALES[w].blurb)}</i></td><td>${d === 0 ? "On now" : d < 0 ? "Next year" : d === 1 ? "Next week" : `In ${d} weeks`}</td></tr>`; }).join("");
  const sell = S.horses.map((h) => `<tr><td><b>${esc(h.n)}</b><i>${who(h)}${h.or != null ? " · rated " + h.or : ""}</i></td><td><button class="btn sm bad" type="button" data-act="askSell" data-h="${h.id}">Sell · ${money(C.valueOf(S, h))}</button></td></tr>`).join("");
  const bf = C.boxesFree(S), pf = C.paddocksFree(S);
  if (!S.sale) return `<div class="empty"><b>No sale at Tattersalls this week.</b><br>The sales come round through the year: the breeze-ups in spring, the yearlings in October, the mares in December.</div>
    <div class="sec"><h2>The sales this year</h2></div><div class="panel"><table class="kv">${list}</table></div>
    <div class="sec"><h2>Sell a horse</h2></div><div class="panel">${sell ? `<table class="kv">${sell}</table>` : `<div class="empty">No horses in training.</div>`}</div>`;
  const left = S.sale.lots.filter((l) => !l.done).length;
  return `<div class="banner cat-cover"><i>Tattersalls · Park Paddocks, Newmarket · ${weekName(S.week)}</i><b>${esc(S.sale.name)}</b><span>${esc(S.sale.blurb)}</span><span class="cc-n">${S.sale.lots.length} lots · ${left} still to come under the hammer</span></div>
    <p class="lede">${S.sale.reserve ? `<b>${money(Math.max(0, S.cash - S.sale.reserve))}</b> to spend (${money(S.sale.reserve)} kept back for the keep)` : `<b>${money(S.cash)}</b> to spend`} · <b>${Math.max(0, bf)}</b> box${bf === 1 ? "" : "es"} free · <b>${pf}</b> paddock${pf === 1 ? "" : "s"} free. Open a lot to read its page, then take it into the ring: the rival trainers bid against you.</p>
    ${catList()}
    ${agentPanel()}${sellPanel()}
    <div class="sec"><h2>The sales this year</h2></div><div class="panel"><table class="kv">${list}</table></div>
    <div class="sec"><h2>Sell a horse</h2></div><div class="panel">${sell ? `<table class="kv">${sell}</table>` : `<div class="empty">No horses in training.</div>`}</div>`;
};

// ---------------------------------------------------------------- the stud (National Stud)
SCREEN.stud = (tab) => {
  if (UI.horse) { const y = S.young.find((x) => x.id === UI.horse); if (y) return horseView(y, "young"); UI.horse = null; }
  const openS = C.coveringOpen(S);
  const mare = (m) => `<div class="hcard"><div class="top" style="cursor:default"><span class="coat bay"><span></span></span><span class="id"><b>${bl(m.n)}</b><i>${m.age}yo broodmare${m.peakOR ? " · raced to a rating of " + m.peakOR : ""}</i></span>
      <span class="mark"><b>${m.stars}★</b><i>Class</i></span></div>
    <div class="kfacts"><span class="tk">${R.tripLabel(Math.min(6, m.opt))} · ${R.groundLabel(m.gr)}</span></div>
    <div class="plan ${m.inFoal ? "run" : ""}"><div class="p">${m.inFoal ? `<b>In foal to ${bl(m.inFoal.sire)}</b>${m.inFoal.due <= S.yr ? "Due this spring." : "Due next spring. The foal races two years after that."}` : `<b>Not in foal</b>${openS ? "The covering season is open until the end of May." : "The covering season opens in February."}`}</div>
      ${!m.inFoal && openS ? `<button class="btn sm" type="button" data-act="pickSire" data-m="${m.id}">Choose a stallion</button>` : ""}</div><div class="rows brow" style="margin:0;padding:10px 14px 14px">${saleBtn(m.id, true, true)}<button class="btn sm line" type="button" data-act="mareGo" data-m="${m.id}">Sell now or let go</button></div></div>`;
  const young = (h) => `<div class="hcard"><button class="top" type="button" data-act="horse" data-h="${h.id}">${coat(h)}<span class="id"><b>${esc(h.n)}</b><i>${h.stage === "foal" ? "Foal" : h.stage === "yearling" ? "Yearling" : "Two-year-old"} ${h.sex === "f" ? "filly" : "colt"} · by ${bl(h.sire)} out of ${bl(h.dam)}</i></span></button>
    <div class="kfacts">${starsHtml(h)}<span class="tk">${h.stage === "foal" ? "Too early to say much" : LOOKS[h.looks]}</span><span class="tk">${h.stage === "foal" ? "Races in two years" : h.stage === "yearling" ? "Comes into training in January" : "Ready for the yard"}</span></div>
    ${h.stage === "ready" ? `<div class="plan"><div class="p"></div><button class="btn sm" type="button" data-act="toYard" data-h="${h.id}" ${C.boxesFree(S) > 0 ? "" : "disabled"}>${C.boxesFree(S) > 0 ? "Move into the yard" : "No box free"}</button></div>` : ""}</div>`;
  const st = S.studs.filter((s) => s.until >= S.season);
  const foals = S.young.filter((h) => h.stage === "foal"), olds = S.young.filter((h) => h.stage !== "foal");
  const pipe = `<div class="pipe"><div><b>${S.mares.length}</b><i>Mares · ${T().pad} paddocks</i></div><div><b>${olds.length}</b><i>Yearlings</i></div><div><b>${foals.length}</b><i>Foals</i></div></div>`;
  if (tab === "foals") return `${pipe}${tip("foals", "About foals", "This year's foals, at foot with their dams. They become yearlings on 1 January and race as two-year-olds the year after.", "lede")}
    <div class="rows">${foals.map(young).join("") || `<div class="empty">No foals this year. Cover your mares in the spring.</div>`}</div>`;
  if (tab === "yearlings") return `${pipe}${tip("yearl", "About yearlings", "Yearlings grow on at the stud and come into training in January as two-year-olds. Sell one at the yearling sales, or keep it.", "lede")}
    <div class="rows">${olds.map(young).join("") || `<div class="empty">No yearlings yet.</div>`}</div>`;
  return `${pipe}
    ${tip("breed", "How breeding works", "Breeding is the cheap way to a star, and the slow one: cover a mare this spring, the foal arrives next spring, and it races as a two-year-old the year after. The foal takes after both parents in class, trip, ground and build.", "lede")}
    <div class="rows">${S.mares.map(mare).join("") || `<div class="empty">No mares. Retire a filly to stud, or buy a mare at the December Mares Sale.</div>`}</div>
    ${(() => { const can = S.horses.filter((h) => h.sex === "f" && h.age >= 3); if (!can.length) return ""; const free = C.paddocksFree(S);
      return `<div class="sec"><h2>From your yard</h2><span>fillies and mares in training who could join the stud${free > 0 ? ` · ${free} paddock${free === 1 ? "" : "s"} free` : " · no paddock free"}</span></div>
      <div class="panel"><table class="kv">${can.map((h) => `<tr><td><b>${esc(h.n)}</b><i>${h.age}yo · ${h.or != null ? "rated " + h.or + " · " : ""}would be a ${R.mareStars(h)}-star mare</i></td><td><button class="btn sm" type="button" data-act="retire" data-h="${h.id}" ${free > 0 ? "" : "disabled"}>Retire to the stud</button></td></tr>`).join("")}</table>${free > 0 ? "" : `<p class="knote" style="margin:10px 0 0">All your paddocks are taken. Sell a mare above, or build more paddocks (Facilities, ${money(C.FAC.paddock.cost)}).</p>`}</div>`; })()}
    ${st.length ? `<div class="sec"><h2>Your stallions</h2></div><div class="panel"><table class="kv">${st.map((s) => `<tr><td><b>${bl(s.n)}</b><i>${starTxt(s.stars)} · ${R.tripLabel(s.opt)} · free to your mares</i></td><td></td></tr>`).join("")}</table></div>` : ""}`;
};

// ---------------------------------------------------------------- the Hall of Fame (Palace House, owner 22 Nov): trophies, legends, money, reputation, goals
SCREEN.palace = (tab) => (tab === "rep" ? repView() : tab === "money" ? moneyView() : goalsView());
function moneyView() {
  const c = C.monthlyBill(S), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), tin = sum(S.year.in), tout = sum(S.year.out), max = Math.max(1, ...Object.values(S.year.in), ...Object.values(S.year.out));
  const runway = c.total ? Math.floor(Math.max(0, S.cash) / c.total) : 99;
  const bars = (o, cls) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="barrow ${cls}"><div class="l"><span>${k}</span><b>${money(v)}</b></div><div class="b"><span style="width:${Math.max(2, v / max * 100)}%"></span></div></div>`).join("") || `<div class="empty">Nothing yet.</div>`;
  const net = (h) => h.earn - h.cost - h.kept;
  const per = S.horses.map((h) => `<tr><td><b>${esc(h.n)}</b><i>Won ${money(h.earn)} · bought for ${money(h.cost)} · keep ${money(h.kept)}</i></td><td class="${net(h) >= 0 ? "kpos" : "kneg"}">${money(net(h))}</td></tr>`).join("");
  const led = S.ledger.slice(-25).reverse().map((l) => `<tr><td>${esc(l.text)}<i>${l.cat} · ${weekName(l.w)}${l.s !== S.yr ? ", last season" : ""}</i></td><td class="${l.amt >= 0 ? "kpos" : "kneg"}">${l.amt > 0 ? "+" : ""}${money(l.amt)}</td></tr>`).join("");
  return `<div class="bankbox"><div class="big ${S.cash < 0 ? "kneg" : ""}"><i>In the bank</i><b>${money(S.cash)}</b></div>
      <div class="side">The yard costs <b>${money(c.total)} a month</b>, paid on the first of the month.<br>${S.cash < 0 ? "<b>Overdrawn:</b> sell a horse or win a race before you bid again." : runway > 12 ? "The bank would last more than a year with no winnings." : `With no winnings the bank lasts about <b>${runway} month${runway === 1 ? "" : "s"}</b>.`}<br>
      ${S.cash !== S.year.start ? `This season: <b>${S.cash - S.year.start >= 0 ? "up" : "down"} ${money(Math.abs(S.cash - S.year.start))}</b>.` : ""}</div></div>
    <div class="sec"><h2>What the yard costs each month</h2></div>
    <div class="panel"><table class="kv">${c.rows.map((r) => `<tr><td>${esc(r.t)}<i>${r.n > 1 ? `${r.n} at ${money(r.each)}` : money(r.each)} a month</i></td><td>${money(r.amt)}</td></tr>`).join("")}<tr class="tot"><td>Each month</td><td>${money(c.total)}</td></tr></table></div>
    <div class="sec"><h2>This season</h2><span>in ${money(tin)} · out ${money(tout)}</span></div>
    <div class="bars"><div class="panel"><b>Money in</b>${bars(S.year.in, "")}</div><div class="panel"><b>Money out</b>${bars(S.year.out, "out")}</div></div>
    <div class="sec"><h2>Horse by horse</h2><span>what each has won, less what it has cost</span></div>
    <div class="panel">${per ? `<table class="kv">${per}</table>` : `<div class="empty">No horses in training.</div>`}</div>
    <div class="sec"><h2>The book</h2><span>the last 25 entries</span></div>
    <div class="panel">${led ? `<table class="kv">${led}</table>` : `<div class="empty">Nothing in the book yet.</div>`}</div>`;
}
function repView() {
  const t = C.tierOf(S), nx = C.TIERS[t + 1], tb = C.table(S), me = tb.findIndex((x) => x.you);
  const rung = (i) => { const x = C.TIERS[i]; return `<div class="rung ${i < t ? "done" : i === t ? "here" : "locked"}"><span class="no">${i < t ? "✓" : i}</span><span class="t"><b>${x.n}</b><i>Stallions up to ${money(x.fee)} · a sharper trainer's eye</i>
      ${i === t && nx ? `<div class="kprog"><span style="width:${Math.round((S.rep - x.rep) / (nx.rep - x.rep) * 100)}%"></span></div>` : ""}</span><span class="pts">${i === t ? S.rep + " pts" : x.rep + " pts"}</span></div>`; };
  const show = new Set([0, 1, 2, me - 2, me - 1, me, me + 1, me + 2].filter((i) => i >= 0 && i < tb.length)); let last = -1, rows = "";
  tb.forEach((x, i) => { if (!show.has(i)) return; if (i - last > 1) rows += `<tr class="gapr"><td colspan="3">⋯</td></tr>`; last = i;
    rows += `<tr class="${x.you ? "you" : ""}"><td>${i + 1}</td><td>${x.pic ? `<img src="img/silks/${x.pic}.webp" alt="">` : x.you ? `<img src="${myIcon()}" alt="">` : ""}${x.you ? `${esc(x.name)} (you)` : ""}</td><td>${x.pts.toLocaleString("en-GB")}</td></tr>`; });
  const above = tb[me - 1];
  return `<p class="lede">Reputation comes from <b>winning and placing</b>, and the bigger the race the more it's worth: a Class 5 handicap 3 points, a Listed race 25, a Group 1 100. ${nx ? `<b>${nx.rep - S.rep} more</b> makes you a ${nx.n}.` : "You are at the top of the ladder."}</p>
    <div class="sec"><h2>The ladder</h2></div><div class="ladder">${[1, 2, 3, 4, 5].map(rung).join("")}</div>
    <div class="sec"><h2>The owners' table</h2><span>${me + 1}${ordinal(me + 1)} of ${tb.length}${above ? ` · ${(above.pts - S.rep).toLocaleString("en-GB")} points to the next` : ""}</span></div>
    <div class="panel"><table class="tbl">${rows}</table></div>`;
}
function goalsView() {
  const goals = S.goals.map((g) => { const st = C.goalState(S, g); return `<div class="goal ${st.done ? "done" : ""}"><span class="bx">${st.done ? "✓" : ""}</span><span class="t">${esc(g.text)}<i>${st.money ? (st.have >= 0 ? "Up " : "Down ") + money(Math.abs(st.have)) + " so far" : `${Math.min(st.have, st.need)} of ${st.need}`}</i></span></div>`; }).join("");
  const tr = S.trophies.map((x) => `<tr><td><b>${esc(x.race)}</b><i>${esc(x.horse)} · ${esc(x.course)} · season ${x.s}</i></td><td>${money(x.prize)}</td></tr>`).join("");
  const hof = S.hof.slice().sort((a, b) => b.peak - a.peak).slice(0, 10).map((x) => `<tr><td><b>${esc(x.n)}</b><i>${x.wins} wins from ${x.runs} · ${money(x.earn)} · ${x.how}${x.big.length ? " · " + x.big.slice(0, 3).map(esc).join(", ") : ""}</i></td><td>${x.peak || "–"}</td></tr>`).join("");
  return `<div class="sec"><h2>The trophy cabinet</h2><span>Group, Listed and heritage wins</span></div>
    <div class="panel">${tr ? `<table class="kv">${tr}</table>` : `<div class="empty">Empty for now. Your first big-race winner goes here.</div>`}</div>
    <div class="sec"><h2>The career so far</h2><span>${(() => { const tb = C.trainersTable(S), i = tb.findIndex((x) => x.you); return `${i + 1}${ordinal(i + 1)} of ${tb.length} in the Trainers' Championship`; })()}</span></div>
    <div class="panel"><table class="kv"><tr><td>Season</td><td>${S.yr}</td></tr><tr><td>Runs</td><td>${S.stats.runs}</td></tr><tr><td>Winners</td><td>${S.stats.wins}</td></tr>
      <tr><td>Best horse you've trained<i>${S.top ? esc(S.top.n) + ". Frankel was 140." : "No rated horse yet"}</i></td><td>${S.top ? S.top.or : "–"}</td></tr></table></div>
    ${hof ? `<div class="sec"><h2>Legends of the yard</h2><span>the good ones who have moved on</span></div><div class="panel"><table class="kv">${hof}</table></div>` : ""}
    <div class="sec"><h2>This season's goals</h2></div><div class="panel">${goals}</div>`;
}

// (owner, 24 Nov: "I like the weeks being characterised by the big meetings, but it needs to be clear what is and isn't
// the big meeting: I entered my horse at Wolves and the runners page says 'your runners for the Lincoln'")
const lcThe = (t) => t.replace(/^The /, "the ");
const weekPhrase = (w) => { const k = C.weekInfo(w); return k.heads.length ? `the week of ${lcThe(k.title)}` : lcThe(k.title); };
const isBig = (m) => C.weekInfo(m.week).heads.includes(`${m.name}, ${m.course}`);
const bigChip = (m) => (isBig(m) ? `<span class="chip fest">The week's big meeting</span>` : "");
// ---------------------------------------------------------------- to the races: this week's runners
SCREEN.races = () => {
  // (owner, 24 Nov: "the To the Races page is an absolute mess, and I somehow withdrew my horse trying to watch the race")
  const run = C.runners(S), today = run.filter((x) => x.r.m.date <= S.day), later = run.filter((x) => x.r.m.date > S.day);
  footer(today.length ? `<span class="f-info">Each race in turn: the racecard, then the race.</span><button class="gold" type="button" data-act="advance">To the races${ARR}</button>`
    : `<span class="f-info">${run.length ? "Your runners race on their own days this week." : "No runners this week."}</span><button class="gold" type="button" data-act="advance">${goLabel()}${ARR}</button>`);
  if (!run.length) return `<div class="empty"><b>No runners this week.</b><br>Enter a horse from its card or from the calendar.</div>
    <div class="rows"><button class="btn line" type="button" data-act="open" data-sheet="jockey">Open the calendar</button></div>`;
  const wk = C.weekInfo(S.week), bigs = wk.heads.map((x) => x.replace(/^The /, "the "));
  const card = ({ h, r }, now) => { const v = C.view(S, h, r), dec = C.declared(S, r);
    return `<div class="hcard rn"><div class="top" style="cursor:default">${hpic(h)}<span class="id"><b>${esc(h.n)}</b><i>${now ? "" : day(r.m.date) + " · "}${r.time} · ${esc(trackOf(r.m))}${lastRan(h, r.m.date)}</i></span>${chipHtml(v)}</div>
      <div class="kfacts">${typeChip(r)}${bigChip(r.m)}<span class="tk">${esc(r.name)} · ${r.dist} · ${money(r.prize)}</span></div>
      <div class="kfacts">${fitRow(v)}${freshHtml(h)}</div>
      <div class="rnf"><span class="rnb">${(() => { const jk = C.bookedFor(S, h, r), today = r.m.date <= S.day; return today && jk ? `<button class="btn sm" type="button" data-act="talk" data-h="${h.id}" data-r="${r.id}">Riding orders for ${esc(jk.n.split(" ").slice(1).join(" "))}</button>` : `<button class="btn sm" type="button" data-act="pickJock" data-h="${h.id}" data-r="${r.id}">${jk ? `${esc(jk.n)} rides` : "Book a jockey"}</button>`; })()}<button class="btn sm line" type="button" data-act="pickRace" data-r="${r.id}">See the field</button></span>${now ? "" : dec ? `<span class="declt">Declared to run</span>` : `<button class="lnk" type="button" data-act="withdraw" data-h="${h.id}" data-r="${r.id}">Withdraw</button>`}</div></div>`; };
  return `${today.length ? `<div class="sec"><h2>Racing today</h2><span>${esc(day(S.day))} · ${esc([...new Set(today.map(({ r }) => trackOf(r.m)))].join(" and "))}</span></div>
      <div class="rows">${today.map((x) => card(x, true)).join("")}</div>` : ""}
    ${later.length ? `<div class="sec"><h2>${today.length ? "Later this week" : "This week"}</h2></div><div class="rows">${later.map((x) => card(x, false)).join("")}</div>` : ""}
    ${bigs.length ? `<p class="knote">The week's big meeting${bigs.length > 1 ? "s are" : " is"} ${esc(bigs.join(" and "))}.</p>` : ""}${tip("decl", "About declarations", "Runners are declared two days before they race, and from then can't be withdrawn. Before that, Withdraw gives the entry fee back.")}`;
};


// ---------------------------------------------------------------- race day: the racecard, the race, the result, one race at a time
const PACE = { fast: "Plenty of front-runners, so expect a strong pace. That suits horses held up.", slow: "No obvious leader, so expect a slow pace. That suits horses ridden near the front.", even: "An even pace looks likely. No excuses for anyone." };
const oddsCls = (t) => { const p = t === "Evens" ? 1 : ((a) => a[0] / a[1])(t.split("/").map(Number)); return p <= 4 ? "" : p <= 10 ? "o2" : p < 25 ? "o3" : "o4"; };
SCREEN.raceday = () => {
  const rd = S.rd; if (!rd) return "";
  const X = rd.res[rd.i], r = C.RACES[X.hub.rid], u = UI.rd = UI.rd || { stage: "card" }, n = rd.res.length, last = rd.i === n - 1, m = X.mine[0];
  const head = `<div class="kfacts rdh">${typeChip(r)}<span class="tk">${r.dist} · ${r.m.aw ? "All-weather" : X.hub.going} · ${R.TYPE[X.ty]} track · ${r.ages}${SEXT[r.sex]} · ${money(r.prize)} to the winner</span></div>`;
  if (u.stage === "card") {
    // (sorted by the betting, never by the finishing order: the result is already in the save)
    const dec = (t) => (t === "Evens" ? 1 : ((a) => a[0] / a[1])(t.split("/").map(Number))), list = X.run.slice().sort((a, b) => dec(a.od) - dec(b.od) || hash(a.n) - hash(b.n));
    footer(`<button class="ghostb" type="button" data-act="rdResult">Just the result</button><button class="gold" type="button" data-act="rdWatch">Watch the race${ARR}</button>`);
    return `${head}${want3D() ? "" : `<p class="knote">The 3D race view is off on this device since the game closed during a race: races run as the quick 2D version. <span class="blink" role="link" tabindex="0" data-act="on3D">Turn 3D back on</span></p>`}<p class="explain"><b>Pace forecast.</b> ${PACE[X.pace]}</p>${m && m.secret ? `<p class="explain"><b>Your trainer.</b> ${esc(m.secret.text)}</p>` : ""}
      <div class="panel rc">${list.map((x) => `<div class="rcl${x.you ? " me" : ""}">${slk(x, 30)}<span class="t"><b>${x.star && !x.you ? stl(x.n) : esc(x.n)}${x.you ? dslH(S.horses.find((y) => y.id === x.hid) || {}, r.m.date) : dsl(rivalOff(x, r))}${x.you ? ` <span class="ktg">Yours</span>` : x.star ? ` <span class="ktg">Star</span>` : ""}</b><span>${x.you ? esc(S.stable) : trainerTag(x)}${x.you && X.jockey ? " · ridden by " + esc(X.jockey) : ""} · ${x.fm ? "form " + esc(String(x.fm).slice(-6)) : "unraced"} · ${LAB.style[x.st]}${x.or != null && X.cap != null ? " · rated " + x.or : ""}</span></span>${wtCell(r, C.raceOf(S, r), x)}<span class="odds ${oddsCls(x.od)}">${x.od}</span></div>`).join("")}</div>`;
  }
  if (u.stage === "run") {
    UI.after = () => playRace(X);
    footer(`<button class="ghostb" style="flex:1" type="button" data-act="rdResult">Skip to the result</button>`);
    return `${head}<div class="rv"><div class="hd"><span id="rvDist">${R.fLabel(X.f)} to run</span><span>${r.m.aw ? "All-weather" : X.hub.going}</span></div><div class="turf go" id="rvTurf"></div><p class="call" id="rvCall">They're going down to the start.</p></div>
      <p class="pk-note" style="text-align:center">A stand-in for the 3D race view.</p>`;
  }
  const top = X.run.slice(0, 4), extra = X.run.filter((x) => x.you && x.pos > 4);
  footer(`${last ? "" : `<button class="ghostb" type="button" data-act="rdAll">Skip the rest</button>`}<button class="gold" type="button" data-act="rdNext">${last ? "Back to the yard" : "Next race"}${ARR}</button>`);
  return `${head}<div class="panel rc">${top.concat(extra).map((x) => `<div class="rcl${x.you ? " me" : ""}"><span class="posb p${x.pos}">${x.pos}${ordinal(x.pos)}</span>${slk(x, 26)}<span class="t"><b>${esc(x.n)}</b><span>${x.you ? esc(S.stable) : trainerTag(x)} · ${x.pos === 1 ? "winner" : lengths(x.btn) + " behind"} · ${x.od}</span></span></div>`).join("")}</div>
    <div class="res1${m.won ? " win" : ""}"><span class="posb big p${m.pos}">${m.pos}${ordinal(m.pos)}</span><span class="t"><b>${esc(X.hub.name)}${m.won ? " wins!" : ""}</b><span>${m.prize ? money(m.prize) + " prize money" : "No prize money"}${m.rep ? " · +" + m.rep + " reputation" : ""}</span></span>
      ${m.orNew != null ? `<span class="mark"><b>${m.orNew}</b><i>${m.orOld == null ? "First rating" : m.orNew > m.orOld ? "Up " + (m.orNew - m.orOld) : m.orNew < m.orOld ? "Down " + (m.orOld - m.orNew) : "Rating"}</i></span>` : ""}</div>
    <p class="quote">“${esc(m.say)}”</p>${X.jock ? `<p class="jock rd"><b>${esc(X.jockey || "The jockey")}:</b> ${esc(X.jock)}</p>` : ""}${X.hub.how ? `<p class="knote">${esc(X.hub.how)} In sellers and claimers every runner is for sale at the set price.</p>` : ""}
    ${m.rev.length ? `<div class="sec"><h2>What you learned</h2></div>${revs(m.rev)}` : ""}`;
};
// the race, drawn from its result: each runner's running style sets where it races early, and its beaten distance where it finishes
function playRace(X) {
  const turf = $("rvTurf"), call = $("rvCall"), dist = $("rvDist"); if (!turf) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { UI.rd.stage = "result"; reveal(); return; }
  const run = X.run, n = run.length, lh = n <= 10 ? 26 : n <= 14 ? 22 : 19, W = turf.clientWidth, order = run.map((x, i) => i).sort((a, b) => hash(run[a].n) % 997 - hash(run[b].n) % 997);
  let rs = hash(X.n) + X.rid; const rr = () => { rs = (rs * 1664525 + 1013904223) | 0; return (rs >>> 0) / 4294967296; };
  const E = { F: [0, 1.2], P: [1.6, 3.2], M: [3.6, 5.6], H: [6, 8.5] }, d = run.map((x) => ({ e: E[x.st][0] + rr() * (E[x.st][1] - E[x.st][0]), g: Math.min(x.btn, 15), a: { F: 0.40, P: 0.45, M: 0.52, H: 0.6 }[x.st] + rr() * 0.07, w: rr() * 6.28 }));
  const gap = (i, t) => { const q = d[i]; let s = (t - q.a) / (1 - q.a); s = s < 0 ? 0 : s > 1 ? 1 : s * s * (3 - 2 * s); return q.e * (1 - s) + q.g * s + 0.3 * Math.sin(q.w + t * 10) * (1 - t); };
  const gaps = (t) => { const g = run.map((x, i) => gap(i, t)), mn = Math.min(...g); return g.map((x) => x - mn); };
  turf.style.height = n * lh + 6 + "px";
  turf.innerHTML = order.map((ri) => `<div class="lane${run[ri].you ? " me" : ""}" style="height:${lh}px"><div class="runner" data-i="${ri}">${run[ri].you ? `<span class="nm">${esc(run[ri].n)}</span>` : ""}${slk(run[ri], lh - 3)}</div></div>`).join("") + `<div class="rpost" id="rvPost"></div>`;
  const els = [...turf.querySelectorAll(".runner")], post = $("rvPost"), X0 = W * 0.72, ppl = (X0 - 24) / 13, DUR = 9000 + (X.f > 10 ? 2000 : 0) + (X.f > 14 ? 1500 : 0);
  const me = run.findIndex((x) => x.you), nameAt = (t, k) => { const g = gaps(t); return run.map((x, i) => [g[i], x]).sort((a, b) => a[0] - b[0])[k][1].n; }, rankAt = (t) => { const g = gaps(t); return g.filter((x) => x < g[me]).length + 1; };
  const where = (t) => { const r = rankAt(t); return r === 1 ? "leads" : r <= Math.max(2, n * 0.3) ? "is up with the pace" : r <= n * 0.65 ? "sits in midfield" : "is held up at the back"; };
  const mn = run[me].n, r85 = rankAt(0.86), fin = run[me].pos;
  const calls = [[0.02, `They're off in the ${X.n}!`], [0.2, `${nameAt(0.2, 0)} leads from ${nameAt(0.2, 1)}. ${mn} ${where(0.2)}.`], [0.5, `Halfway. ${nameAt(0.5, 0)} still in front. ${mn} ${where(0.5)}.`],
    [0.74, rankAt(0.74) > rankAt(0.5) + 1 ? `${mn} is coming under pressure.` : rankAt(0.74) < rankAt(0.5) ? `${mn} is making ground!` : `They're racing now. ${mn} ${where(0.74)}.`],
    [0.88, fin === 1 ? (r85 === 1 ? `${mn} has gone for home!` : `Here comes ${mn}! Flying down the outside!`) : fin <= 3 ? `${mn} is right there with every chance!` : `${nameAt(0.88, 0)} and ${nameAt(0.88, 1)} have it between them.`],
    [1, fin === 1 ? `${mn} wins${run[1] && run[1].btn > 2.5 ? " easily" : run[1] && run[1].btn < 0.4 ? " in a photo" : ""}!` : `${run[0].n} wins. ${mn} is ${fin}${ordinal(fin)}.`]];
  let ci = 0, t0 = 0; const token = UI.rd.token = Math.random();
  function frame(now) {
    if (!UI.rd || UI.rd.token !== token || UI.rd.stage !== "run" || !document.body.contains(turf)) return;
    if (!t0) t0 = now; const t = (now - t0) / DUR, tt = Math.min(1, t), g = gaps(tt), over = t > 1 ? (t - 1) * DUR / 1000 * 150 : 0;
    for (const el of els) { const i = +el.dataset.i; el.style.transform = `translateX(${Math.max(-30, X0 - g[i] * ppl + over - (lh - 3))}px)`; }
    post.style.transform = `translateX(${X0 + (1 - tt) * W * 2.4}px)`;
    while (ci < calls.length && tt >= calls[ci][0]) { call.textContent = calls[ci][1]; ci++; }
    dist.textContent = tt >= 1 ? "Finish" : R.fLabel(Math.max(0.5, Math.round(X.f * (1 - tt) * 2) / 2)) + " to run";
    if (t >= 1) turf.classList.remove("go");
    if (t < 1.22) requestAnimationFrame(frame); else setTimeout(() => { if (UI.rd && UI.rd.token === token && UI.rd.stage === "run") { UI.rd.stage = "result"; reveal(); } }, 500);
  }
  requestAnimationFrame(frame);
}
// ---------------------------------------------------------------- the 3D race view
// The race was run by the race engine when race day began (core.js -> engineFor; the result is already in the save).
// The 3D view (final-furlong.html) is sent the very same race, course, going, seed and runners in stall order, so it
// shows that result. When it can't (no engine, an old save), the 2D stand-in above plays instead.
// Your colours until you choose your own: green and gold, as on the hub's cards.
const MY_SILK = { body: { p: "halved", a: "#3d7153", b: "#b79042" }, sleeves: { p: "plain", a: "#b79042", b: "#b79042" }, cap: { p: "plain", a: "#3d7153", b: "#3d7153" } };
const COAT3D = { bay: ["#7a4a2a", "#1d1714"], brown: ["#4a2e1c", "#17110d"], chestnut: ["#a3552c", "#6a3317"], black: ["#2b2523", "#141110"], grey: ["#a8a6a0", "#6d6b66"] };
const CARDK = { "": "black", o2: "red", o3: "yellow", o4: "blue" };
let watching = null;
// CRASHES (owner, 24 Nov: "the game basically doesn't work, constantly crashing its Safari page"). Safari on a phone
// closes a page that runs out of memory, reloads it, and after two goes shows "A problem repeatedly occurred". So:
// - what the game was doing is noted as it goes (tb-crumb), and a page that closed properly says so (pagehide);
//   a load with no proper close after it is a crash, and the start screen says where it happened;
// - after a crash the game waits on the start screen (no straight-back-in, which made a loop), and a crash while a
//   race was showing in 3D turns the 3D view off on this device (races show as the quick 2D run; it can go back on);
// - on a phone the 3D view opens on Low, and it's shut down properly when you leave it (its memory given back at once).
const crumb = (what) => { try { localStorage.setItem("tb-crumb", JSON.stringify({ t: Date.now(), what })); } catch (e) {} if (window.TBLOG) TBLOG(what); };
addEventListener("pagehide", () => { try { localStorage.setItem("tb-clean", "1"); } catch (e) {} });
const CRASH = (() => { try { const clean = localStorage.getItem("tb-clean"), c = JSON.parse(localStorage.getItem("tb-crumb") || "null"); localStorage.setItem("tb-clean", "0");
  if (clean !== "0" || !c || Date.now() - c.t > 6 * 3600e3) return null;   // (first visit, a proper close, or long ago)
  if (/^watch/.test(c.what)) localStorage.setItem("tb-3d", "off");
  return c; } catch (e) { return null; } })();
const PHONE = document.documentElement.classList.contains("lite");
const want3D = () => { try { return localStorage.getItem("tb-3d") !== "off"; } catch (e) { return true; } };
const can3D = (X) => !!(X.view && X.view.runners && window.ENGINE && !window.__no3d && want3D());
// YOUR STABLE (step 8): the name and colours you choose (S.stable, S.colours), in the bar, on every racecard and in 3D.
// The maker is the live game's (js/colours.js) made to fit the hub's slide-up sheet; the templates, palette and painting
// are race-view/silks-paint.js, shared with the 3D race. Until you choose, the stable's green and gold.
const mySpec = () => (S.colours && window.SilksPaint && SilksPaint.valid(S.colours) ? S.colours : MY_SILK);
const ICON = new Map();
function iconOf(spec, w) {
  if (!window.SilksPaint) return ""; const k = JSON.stringify(spec) + w; if (ICON.has(k)) return ICON.get(k);
  let u = ""; try { u = SilksPaint.icon(spec, w).toDataURL(); } catch (e) {} if (ICON.size > 400) ICON.clear(); ICON.set(k, u); return u;
}
function myIcon(w) { return iconOf(mySpec(), w || 96); }
// the live game's colours and name on this device, as a start (read only: the live game's own are left as they are)
function liveColours() { try { const v = JSON.parse(localStorage.getItem("tb-colours") || "null"); return v && v.spec && window.SilksPaint && SilksPaint.valid(v.spec) ? v.spec : null; } catch (e) { return null; } }
function liveName() { try { const p = JSON.parse(localStorage.getItem("tb-player") || "null"); return (p && p.name) || ""; } catch (e) { return ""; } }
const CM_TABS = [["body", "Jacket", () => SilksPaint.JACKETS], ["sleeves", "Sleeves", () => SilksPaint.SLEEVES], ["cap", "Cap", () => SilksPaint.CAPS]];
function cmBody() {
  const c = UI.cm, spec = c.spec, part = spec[c.tab], list = CM_TABS.find((t) => t[0] === c.tab)[2]();
  const cols = (w) => SilksPaint.PALETTE.map(([name, hex]) => `<button type="button" class="cm-c ${part[w] === hex ? "on" : ""}" data-act="cmCol" data-w="${w}" data-hex="${hex}" style="--c:${hex}" aria-label="${name}" aria-pressed="${part[w] === hex}" title="${name}"></button>`).join("");
  const pats = list.map(([pt, name]) => { const x = JSON.parse(JSON.stringify(spec)); x[c.tab].p = pt; if (pt !== "plain" && x[c.tab].a === x[c.tab].b) x[c.tab].b = SilksPaint.PALETTE.find((q) => q[1] !== x[c.tab].a)[1];
    return `<button type="button" class="cm-p ${part.p === pt ? "on" : ""}" data-act="cmPat" data-p="${esc(pt)}" aria-pressed="${part.p === pt}"><img src="${iconOf(x, 66)}" alt=""><span>${esc(name)}</span></button>`; }).join("");
  return `<div class="cmk">
      <label class="cm-l" for="cmName">Your stable's name</label>
      <input id="cmName" class="cmn" maxlength="24" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="e.g. Warren Hill Stud" value="${esc(c.name)}">
      <p class="cmerr" id="cmErr" role="alert"></p>
      <div class="cmk-show"><img src="${iconOf(spec, 200)}" alt=""><div><p>${esc(SilksPaint.describe(spec))}</p><button class="btn line" type="button" data-act="cmDice">Surprise me</button></div></div>
      <div class="cmk-tabs" role="tablist">${CM_TABS.map(([id, n]) => `<button type="button" role="tab" aria-selected="${c.tab === id}" class="${c.tab === id ? "on" : ""}" data-act="cmTab" data-k="${id}">${n}</button>`).join("")}</div>
      <div class="cm-l">Colour</div><div class="cm-cols">${cols("a")}</div>
      <div class="${part.p === "plain" ? "cm-off" : ""}"><div class="cm-l">Second colour <small>for the pattern</small></div><div class="cm-cols">${cols("b")}</div></div>
      <div class="cm-l">Pattern</div><div class="cm-pats">${pats}</div>
      <div class="rows cm-go"><button class="btn" type="button" data-act="cmSave">${c.first ? "These are my colours" : "Save"}</button></div></div>`;
}
// redraw the maker where it is (the sheet keeps its scroll)
function cmRedraw() { const b = document.querySelector("#picker .pk-b"), y = b ? b.scrollTop : 0; drawPicker(); const b2 = document.querySelector("#picker .pk-b"); if (b2) b2.scrollTop = y; }
document.addEventListener("input", (e) => { if (e.target.id === "cmName" && UI.cm) UI.cm.name = e.target.value; });
document.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.act === "fdCourse") { UI.fd = UI.fd || {}; UI.fd.co = e.target.value; drawPicker(); } });
// the name you type is checked as you go
document.addEventListener("input", (e) => { if (e.target.id !== "nmIn") return; const w = $("nmWhy"), v = e.target.value.trim(); if (!w) return;
  if (!v) { w.textContent = "Letters, spaces and apostrophes; no famous horse and nothing taken in this career."; w.className = "pk-note"; return; }
  const c = C.nameCheck(S, +e.target.dataset.h, v); w.textContent = c.ok ? `${c.name}: that name is free.` : c.why; w.className = "pk-note " + (c.ok ? "good" : "bad"); });
document.addEventListener("keydown", (e) => { if (e.target.id === "nmIn" && e.key === "Enter") { e.preventDefault(); ACT.ownName({ h: e.target.dataset.h }); } });
function watch3D(X) {
  const r = C.RACES[X.hub.rid], V = X.view, rd = S.rd, h = S.horses.find((y) => y.id === X.hub.hid), me = myIcon();
  // (Derby day at Epsom: the crowd in morning dress, top hats and all)
  const derbyDay = /^Epsom/.test(r.m.course || "") && Object.values(C.RACES).some((x) => x.m.date === r.m.date && /^Epsom/.test(x.m.course || "") && /\bDerby\b/.test(x.name) && !/Trial/i.test(x.name));
  const payload = { type: "race", course: V.file, race: V.key, going: V.going, seed: V.seed, handicap: V.handicap, title: r.name, derbyDay,
    courseName: trackOf(r.m), surface: r.m.aw ? "aw" : "turf",
    sound: !!(B.Sound && B.Sound.on),
    kicker: `${day(r.m.date)} · ${trackOf(r.m)} · ${r.time}${rd.res.length > 1 ? ` · Race ${rd.i + 1} of ${rd.res.length}` : ""}`,
    card: { grade: r.type, dist: r.dist, meeting: `${day(r.m.date)}, ${trackOf(r.m)}`, prizes: [1, 0.38, 0.19, 0.09].map((k) => Math.round(r.prize * k)), conditions: r.ages + (SEXT[r.sex] || ""),
      next: "", silkImg: me },   // (no "Next" in the view: Back leads to the result here, with the trainer's word, then the next race)
    runners: V.runners.map((c) => { const x = X.run.find((y) => y.n === c.name) || {}, rv = D.rivals[x.s] || D.rivals[0], col = x.you && h ? h.colour : ["bay", "bay", "bay", "chestnut", "brown", "grey", "chestnut", "black"][hash(c.name) % 8];
      const cl = COAT3D[col] || COAT3D.bay;
      return { ...c, ...(x.you ? { silk: "own", silkSpec: mySpec(), silk2d: me } : { silk: rv.silk, silk2d: `img/silks/${rv.pic}.webp` }), odds: x.od, card: CARDK[oddsCls(x.od || "10/1")], coat: { body: cl[0], points: cl[1] }, mine: !!x.you }; }) };
  const box = document.createElement("div"); box.className = "watch";
  crumb("watching a race in 3D at " + trackOf(r.m));
  box.innerHTML = `<iframe src="final-furlong.html?game=1&going=${encodeURIComponent(V.going)}" title="${esc(r.name)}" allow="fullscreen"></iframe><button class="x" type="button" id="closeWatch"><span class="lg">Back to race day</span><span class="sh">Back</span></button>`;
  document.body.appendChild(box); document.body.classList.add("watching"); if (B.Sound && B.Sound.hush) B.Sound.hush(true);
  watching = { box, frame: box.querySelector("iframe"), payload, sent: false };
  box.querySelector("#closeWatch").onclick = () => closeWatch("result");
  // the 3D view didn't answer: the 2D version instead
  watching.timer = setTimeout(() => { if (watching && !watching.sent) { closeWatch(); UI.rd.stage = "run"; render(); $("shBody").scrollTop = 0; } }, 20000);
}
function closeWatch(then) {
  if (!watching) return; clearTimeout(watching.timer);
  try { watching.frame.contentWindow.__soundStop && watching.frame.contentWindow.__soundStop(); } catch (e) {}
  if (B.Sound && B.Sound.hush) B.Sound.hush(false);
  const fr = watching.frame, bx = watching.box;
  try { fr.contentWindow.__teardown && fr.contentWindow.__teardown(); } catch (e) {}
  try { fr.src = "about:blank"; } catch (e) {} setTimeout(() => bx.remove(), 60);   // (the blank page lets the race view's memory go at once)
  bx.style.display = "none"; watching = null; document.body.classList.remove("watching"); crumb("race day");
  if (then === "result" && UI.rd) { UI.rd.stage = "result"; reveal(); }
  if (then === "next" && UI.rd) { UI.rd.stage = "result"; ACT.rdNext(); if (S.rd && UI.rd && UI.rd.stage === "card") ACT.rdWatch(); }
}
addEventListener("message", (e) => {
  if (!watching || e.source !== watching.frame.contentWindow) return;
  const d = e.data || {};
  if (d.type === "ready") { watching.sent = true; clearTimeout(watching.timer); watching.frame.contentWindow.postMessage(watching.payload, "*"); }
  if (d.type === "back") closeWatch("result");
  if (d.type === "next") closeWatch("next");
  if (d.type === "sound" && B.Sound && B.Sound.set && B.Sound.on !== !!d.on) { B.Sound.set(!!d.on); render(); }
});

// a result comes up: the bar catches up with it, and a winner gets a cheer
function reveal() { const X = S.rd.res[S.rd.i], m = X.mine[0]; render(); $("shBody").scrollTop = 0; tumble(m.prize + (X.hub.claimed || 0)); if (m.won && B.Sound.cheer) B.Sound.cheer(3); }
// race day is over: back to the yard (the results go into the week's book; the bank has already caught up)
function finishDay() { UI.rd = null; C.finishDay(S); save(); UI.sheet = null; render(); }
// the clock has moved (the gold button or skip): a new day, or the week's end and its report
function moved(out, before) {
  if (out.week) { UI.report = out.week; UI.calWeek = S.week; UI.meet = {}; save(); UI.sheet = null; open("report"); tumble(S.cash - before); return; }
  save(); render();
  const el = document.querySelector("#stats .cs"); if (el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }   // the date catches the eye (no toast: it would sit over the gold button)
}

// ---------------------------------------------------------------- the week in full
SCREEN.report = () => {
  const Rp = UI.report; if (!Rp) return "";
  const nextW = C.weekInfo(S.week);
  footer(`<span class="f-info">Next: <b>${nextW.label}, ${esc(nextW.title)}</b></span><button class="gold" type="button" data-act="close">On to ${nextW.label}${ARR}</button>`);
  const prize = Rp.results.reduce((a, r) => a + r.prize, 0), keep = Rp.costs ? Rp.costs.total : 0, claimed = Rp.results.reduce((a, r) => a + (r.claimed || 0), 0), wins = Rp.results.filter((r) => r.pos === 1).length;
  const res = Rp.results.map((r) => { const race = C.RACES[r.rid];
    return `<div class="kres p${r.pos}"><div class="top"><span class="posn"><b>${r.pos}</b><i>of ${r.n}</i></span><span class="t"><b>${esc(r.name)}</b><i>${esc(race.name)} · ${esc(race.m.course)} · ${race.dist} · ${r.going}</i>
        <i>${r.pos === 1 ? `Won by ${lengths(r.gap)}` : `Beaten ${lengths(r.gap)}${r.winner ? ` by ${esc(r.winner.horse)} (${esc(r.winner.trainer || "")})` : ""}`}</i></span><span class="won">${r.prize ? "+" + money(r.prize) : ""}</span></div>
      <div class="say"><q>${esc(r.say)}</q>${r.jock ? `<p class="jock"><b>${esc(r.jockey || "The jockey")}:</b> ${esc(r.jock)}</p>` : ""}<div class="lrn">${r.rev.map((x) => `<span>${esc(x[0])}: ${esc(x[1])}</span>`).join("")}${r.orOld != null && r.orNew !== r.orOld ? `<span>Rating ${r.orOld} → ${r.orNew}</span>` : r.orOld == null && r.orNew != null ? `<span>First rating: ${r.orNew}</span>` : ""}${r.rep ? `<span>+${r.rep} reputation</span>` : ""}</div></div></div>`; }).join("");
  const rv = Rp.review, n = Rp.results.length;
  return `${Rp.tierUp ? `<div class="banner"><i>Your reputation has grown</i><b>You are now a ${C.TIERS[Rp.tierUp].n}</b><span>Better stallions and sale lots · a sharper trainer's eye</span></div>` : ""}
    ${rv ? `<div class="banner"><i>Season ${rv.season} is over</i><b>${rv.wins} winner${rv.wins === 1 ? "" : "s"} from ${rv.runs} runs</b><span>${money(rv.prize)} in prize money · in ${money(rv.in)}, out ${money(rv.out)} · ${rv.goals.filter((g) => g.done).length} of ${rv.goals.length} goals met</span></div>` : ""}
    <div class="sec"><h2>${!n ? "A quiet " + (C.isWinter(Rp.week) ? "month" : "week") : wins ? (wins === 1 ? "A winner" : wins + " winners") : Rp.results.some((r) => r.pos <= 3) ? "In the frame" : "No luck this time"}</h2>${n ? `<span>${n} runner${n > 1 ? "s" : ""}</span>` : ""}</div>
    ${res ? `<div class="rows">${res}</div>` : `<div class="empty">The horses stayed at home and freshened up.</div>`}
    ${Rp.training ? `<div class="sec"><h2>On the gallops</h2></div><div class="brow"><button class="btn sm line" type="button" data-act="open" data-sheet="warren">The assistant trainer's report${ARR}</button></div>` : ""}
    ${Rp.events.length ? `<div class="sec"><h2>From the yard and the stud</h2></div><div class="panel"><table class="kv">${Rp.events.map((e) => `<tr><td>${esc(e.text)}</td><td></td></tr>`).join("")}</table></div>` : ""}
    <div class="sec"><h2>The money</h2></div>
    <div class="panel"><table class="kv"><tr><td>Prize money</td><td class="kpos">${prize ? "+" + money(prize) : "–"}</td></tr>${claimed ? `<tr><td>Horses sold out of their races</td><td class="kpos">+${money(claimed)}</td></tr>` : ""}
      ${keep ? `<tr><td>The month's bill<i>${Rp.costs.rows.map((r) => esc(r.t)).join(", ")}</i></td><td class="kneg">${money(-keep)}</td></tr>` : ""}<tr class="tot"><td>In the bank</td><td>${money(Rp.cashAfter)}</td></tr></table></div>`;
};

// ---------------------------------------------------------------- everything in one place, and the post
SCREEN.more = () => {
  const b = badges(), tile = (id, title, sub, dot) => `<button class="gb" type="button" data-act="open" data-sheet="${id}" data-pic="${id}"><b>${title}</b><i>${sub}</i>${dot ? `<span class="dot">${dot}</span>` : ""}</button>`;
  return `<div class="kgrid">
      ${tile("stables", "Your Horses", `${S.horses.length} in training`, b.stables)}
      ${tile("jockey", "The Calendar", esc(C.weekInfo(S.week).title))}
      ${tile("warren", "Training Reports", S.report && !S.report.read ? "A new report is in" : "The assistant trainer's weekly report", b.warren)}
      ${tile("tatts", "The Sales", S.sale ? "A sale is on" : "Tattersalls", b.tatts ? "!" : 0)}
      ${tile("stud", "The Stud", `${S.mares.length} mares · ${S.young.length} young`, b.stud)}
      ${tile("palace", "The Hall of Fame", `${S.trophies.length} trophies · money and reputation`, b.money)}
      ${tile("races", "To the Races", `${b.races} runner${b.races === 1 ? "" : "s"} this week`, b.races)}
      ${tile("news", "The Post", `${b.unread} unread`, b.unread)}
    </div>
    <div class="sec"><h2>How it works</h2></div>
    <div class="panel"><ul class="howto"><li><b>Rating.</b> The handicapper's number for what a horse has shown on the track. It comes after two runs or a win, and moves after every run.</li>
      <li><b>Handicaps.</b> Every horse carries weight to match its rating, so a horse that is better than its rating has the edge. Young, improving horses often are.</li>
      <li><b>Maidens</b> are for horses yet to win. <b>Listed and Group races</b> are level weights: the best horse usually wins.</li>
      <li><b>Potential stars.</b> Gold is what your trainer is sure of. Pale gold is what the horse might be.</li>
      <li><b>Freshness.</b> Racing takes it, rest restores it. Below the green a horse runs flat, and in the red it can get hurt.</li>
      <li><b>Trip, ground and track.</b> The wrong one costs lengths. You find out by trying.</li></ul></div>
    <div class="sec"><h2>About this prototype</h2></div>
    <div class="panel"><p style="margin:0;font-size:14px;line-height:1.5">The full game, being built. The game is saved in this browser.</p></div>
    <div class="rows" style="margin-top:12px"><button class="btn line" type="button" data-act="colours">Your name and colours</button><button class="btn line" type="button" data-act="sound">Sound: ${B.Sound.on ? "on" : "off"}</button><button class="btn" type="button" data-act="toMenu">Main menu</button><button class="btn line" type="button" data-act="toStart">Your careers</button></div>`;
};
// the post: filters by kind (and by horse), grouped by week, newest first; what was new when you opened it keeps its dot
const POST_K = [["all", "All"], ["horses", "Your horses"], ["sales", "Sales"], ["stud", "Stud"], ["yard", "Yard & bank"]];
const postK = (n) => n.hid || n.kind === "vet" ? "horses" : n.kind === "sale" ? "sales" : n.kind === "stud" ? "stud" : "yard";
const postHorse = (n) => n.hid && S.horses.find((h) => h.id === n.hid) || null;
SCREEN.news = () => {
  if (!S.news.length) return `<div class="empty">Nothing in the post.</div>`;
  const F = UI.post = UI.post || { k: "all", h: null }, fresh = UI.postFresh || new Set();
  const cnt = (k) => S.news.filter((n) => k === "all" || postK(n) === k).length, nu = (k) => S.news.filter((n) => fresh.has(n) && (k === "all" || postK(n) === k)).length;
  const chips = `<div class="fdc pk">${POST_K.filter(([k]) => k === "all" || cnt(k)).map(([k, t]) => `<button type="button" class="${F.k === k ? "on" : ""}" data-act="postK" data-k="${k}">${t}${nu(k) ? ` <em>${nu(k)}</em>` : ""}</button>`).join("")}</div>`;
  // with "Your horses" picked, a row of the horses that have post, to see one horse's story
  let hrow = "";
  if (F.k === "horses") { const seen = []; for (const n of S.news) { const h = postHorse(n); if (h && !seen.includes(h)) seen.push(h); }
    if (seen.length > 1) hrow = `<div class="fdc pk ph"><button type="button" class="${!F.h ? "on" : ""}" data-act="postH" data-h="">Every horse</button>${seen.map((h) => `<button type="button" class="${F.h === h.id ? "on" : ""}" data-act="postH" data-h="${h.id}">${esc(h.n)}</button>`).join("")}</div>`; }
  let list = S.news.filter((n) => F.k === "all" || postK(n) === F.k); if (F.k === "horses" && F.h) list = list.filter((n) => n.hid === F.h);
  const more = !UI.postAll && list.length > 30, shown = more ? list.slice(0, 30) : list;
  const ago = (n) => (S.yr - n.s) * C.NW + S.week - n.w, head = (n) => { const a = ago(n); return a <= 0 ? "This week" : a === 1 ? "Last week" : weekName(n.w) + (n.s !== S.yr ? ", season " + n.s : ""); };
  let out = "", last = null;
  for (const n of shown) {
    const hd = head(n); if (hd !== last) { out += `<div class="pwk">${esc(hd)}</div>`; last = hd; }
    const h = postHorse(n), go = h ? `data-act="openHorse" data-h="${h.id}"` : n.go ? `data-act="open" data-sheet="${n.go}"` : "";
    const where = h ? h.n : n.go && PLACE[n.go] ? PLACE[n.go].title : "";
    out += `<button class="post ${fresh.has(n) ? "" : "read"}" type="button" ${go}><span class="u"></span><span class="t"><b>${esc(n.title)}</b><span>${esc(n.body)}</span>${where ? `<i>${esc(where)} ›</i>` : ""}</span></button>`;
  }
  if (!shown.length) out = `<div class="empty">Nothing here.</div>`;
  return chips + hrow + out + (more ? `<button type="button" class="ghostb pmore" data-act="postAll">Show ${list.length - 30} older</button>` : "");
};

// the jockey's word and the riding orders (the talk sheet, and the declarations brief)
function talkParts(h, r, brief) {
  let head = "", body = "";
    const jk = C.bookedFor(S, h, r), t = C.preRace(S, h, r), cur = (h.instr || {})[r.m.date] || "";
    head = `<i>${day(r.m.date)} · ${esc(trackOf(r.m))} · ${esc(r.name)}</i><b>${jk ? `${esc(jk.n)} on ${esc(h.n)}` : `${esc(h.n)}: no jockey yet`}</b><span>${jk ? (t.rode ? `Has ridden ${him(h)} ${t.rode === 1 ? "once" : t.rode + " times"}` : `A first ride on ${him(h)}`) : "Book one first"}</span>`;
    const opt = [["", "Leave it to me", "Ride the race as it comes"], ["F", "Make the running", "Lead from the start"], ["P", "Track the pace", "Sit just behind the leaders"], ["M", "Midfield", "Settle in the middle of the pack"], ["H", "Hold up", "Drop in at the back, one late run"]];
    // THE TACTICS TALK (owner, 1 Dec: "deliberate tactics with the jockey and assistant trainer"): the jockey's read of the
    // race, the assistant trainer's of the horse, where they agree or not, and each way of riding with what it's worth
    const T = C.tactics(S, h, r), lb = (v) => `${v > 0 ? "+" : "−"}${Math.abs(Math.round(v * 10) / 10)} lb`, jn = jk ? jk.n.split(" ").slice(1).join(" ") : "";
    const plan = (k) => k;   // (the plan's row is the style itself: the horse's usual way is its own row, not "Leave it to me")
    body = `${jk ? `<div class="kday">${esc(jk.n)}</div><p class="quote">“${esc(t.lines.concat([T.jSay]).join(" "))}”</p>` : `<p class="quote">“${esc(t.lines.join(" "))}”</p>`}
      <div class="kday">Your assistant trainer</div><p class="quote">“${esc(T.aSay)}${t.secret ? " " + esc(t.secret.text) : ""}”</p>
      ${jk && T.known ? `<p class="tacv ${T.agreed ? "ok" : "no"}">${T.agreed ? `<b>You're all agreed:</b> ${esc(C.STYW[T.jock].replace("him", him(h)))}.` : `<b>They don't agree.</b> ${esc(jn)} would ${esc(C.STYW[T.jock].replace("him", him(h)))}; your assistant would ${esc(C.STYW[T.ast].replace("him", him(h)))}. Your call.`}</p>` : ""}
      ${jk ? `<div class="kday">How should ${esc(jn)} ride ${him(h)}?</div><div class="rows">${opt.map(([k, n, w]) => { const o = T.opts.find((x) => x.k === (k || T.own)), c = k && h.k.style ? C.instrCost(h, k) : 0;
      const tags = (T.known && plan(T.jock) === k ? ` <span class="ktg">${esc(jn)}'s plan</span>` : "") + (T.known && plan(T.ast) === k ? ` <span class="ktg tr">Trainer's plan</span>` : "") + (k && h.k.style && k === h.style ? ` <span class="ktg">${his(h)} usual way</span>` : "") + (k && h.k.style && k !== h.style && (h.styles || []).includes(k) ? ` <span class="ktg">Learned</span>` : "");
      const sums = T.known && o ? [o.edge ? `the pace ${lb(o.edge)}` : "", c ? `against ${his(h)} nature ${lb(-c)}` : ""].filter(Boolean).join(", ") : c ? `against ${his(h)} nature (about ${Math.round(c)} lb)` : "";
      return `<button class="kopt ${cur === k ? "cur" : ""}" type="button" data-act="instr" data-h="${h.id}" data-r="${r.id}" data-k="${k}"><span class="t"><b>${n}${tags}</b><i>${k ? w : `${w}${T.known ? `: ${his(h)} usual way` : ""}`}${sums ? ` · ${sums}` : ""}</i></span><span class="r"><small>${cur === k ? "Chosen" : ""}</small></span></button>`; }).join("")}</div>` : ""}
      <div class="rows" style="margin-top:10px"><button class="btn line" type="button" data-act="pickJock" data-h="${h.id}" data-r="${r.id}">${jk ? "A different jockey" : "Book a jockey"}</button>${brief ? "" : `<button class=\"btn\" type=\"button\" data-act=\"unpick\">Done</button>`}</div>`;
  return { head, body };
}
// ---------------------------------------------------------------- choices that slide up over a screen
function drawPicker() {
  let p = UI.picker; const wrap = $("pickerWrap");
  // (a choice about a horse or mare that has since gone is dropped)
  if (p && ((p.hid && !C.horse(S, p.hid) && !S.young.some((x) => x.id === p.hid)) || (p.mid && !S.mares.some((x) => x.id === p.mid)))) p = UI.picker = null;
  wrap.hidden = !p; if (!p) return;
  let head = "", body = "";
  if (p.kind === "race") {
    const r = C.RACES[p.rid], w = r.m.week, race = C.raceOf(S, r), hc = race.cap != null;
    const ab = C.abroadOf(r);
    head = `<i>${day(r.m.date)} · ${esc(trackOf(r.m))}${ab ? ` · ${esc(ab.n)}` : ""}</i><b>${esc(r.name)}</b><span>${cond(r)} · ${money(r.prize)} to the winner${ab ? ` · ${ab.paid ? "travel paid by the organisers" : `travel ${money(ab.travel)}`}${ab.long ? ", a long flight" : ""}` : ""}${w === S.week ? " · going " + S.going[r.m.i].toLowerCase() : ""} · ${R.TYPE[race.ty].toLowerCase()} track${hc ? ` · rated ${R.floorOf(race)} to ${race.cap}` : ""}</span>`;
    body = `<div class="kday">Your horses</div>` + (S.horses.map((h) => { const why = C.whyNot(S, h, r);
      if (why) return `<button class="kopt" type="button" disabled><span class="t"><b>${esc(h.n)}${dslH(h, r.m.date)}</b><i>${esc(why)}</i></span></button>`;
      const close = h.entries[r.m.date] === r.id ? null : C.tooClose(S, h, r);
      if (close) return `<button class="kopt" type="button" disabled><span class="t"><b>${esc(h.n)}${dslH(h, r.m.date)}</b><i>${esc(close)}</i></span></button>`;
      const v = C.view(S, h, r), cur = h.entries[r.m.date] === r.id, other = h.entries[r.m.date] != null && !cur ? C.RACES[h.entries[r.m.date]] : null;
      return `<button class="kopt ${cur ? "cur" : ""}" type="button" data-act="${cur ? "withdraw" : "enter"}" data-h="${h.id}" data-r="${r.id}"><span class="t"><b>${esc(h.n)}${dslH(h, r.m.date)}</b><i>${who(h)}${h.or != null ? " · rated " + h.or : ""}</i>
        <span class="ln">${fitRow(v)}${freshHtml(h)}</span>${(() => { const w = C.carried(S, r, race, h, true); return `<i>Would carry ${w.text}${w.why.length ? `: ${esc(w.why.join(", "))}` : ""}</i>`; })()}${other ? `<i>Would switch from the ${esc(other.name)} at ${esc(other.m.course)}</i>` : ""}${v.low ? `<i>Rated below this race</i>` : ""}</span>
        <span class="r">${chipHtml(v)}<small>${cur ? "Entered: tap to withdraw" : "Fee " + money(v.fee)}</small></span></button>`; }).join("") || `<div class="empty">No horses in training.</div>`);
    { const cs = conditions(r); if (cs) body += `<p class="pk-note"><b>Weights:</b> ${cs}</p>`; }
    if (ab) body += `<p class="pk-note"><b>Racing abroad:</b> ${ab.paid ? "the organisers pay the way" : `the trip costs ${money(ab.travel)}, paid with the entry and back if you withdraw`}.${ab.long ? " A long flight home takes something out of a horse: give it time after." : ""}</p>`;
    if (C.isClaim(r)) body += `<p class="pk-note"><b>${r.type}:</b> every runner is for sale at ${money(C.claimPrice(r))}. A horse worth more than that will very likely be bought.</p>`;
    const fld = race.field.slice().sort((a, b) => (b.ab - (hc ? b.or : 0)) - (a.ab - (hc ? a.or : 0)) + ((hash(a.n) % 7) - (hash(b.n) % 7)) * 0.9);
    body += `<div class="kday">The opposition · ${fld.length} runners</div><div class="panel rc">${fld.map((x) => `<div class="rcl">${slk(x, 26)}<span class="t"><b>${x.star ? stl(x.n) : esc(x.n)}${dsl(rivalOff(x, r))}${x.star ? ` <span class="ktg">Star</span>` : ""}</b><span>${x.you ? esc(S.stable) : trainerTag(x)} · ${x.fm ? "form " + esc(String(x.fm).slice(-6)) : "unraced"} · ${LAB.style[x.st]}</span></span>${wtCell(r, race, x)}${hc ? `<span class="mark"><b>${x.or}</b><i>Rating</i></span>` : ""}</div>`).join("")}</div>
      <p class="pk-note">The chip is your trainer's view of the chance, from what you know so far. A ? means untested; an outlined mark is a guess.</p>`;
  } else if (p.kind === "horse") {
    const h = C.horse(S, p.hid), opts = optGroups(h, [6, 4, 4]);
    head = `<i>Fresh ${Math.round(h.fresh)} · ${h.or == null ? "no rating yet" : "rated " + h.or}</i><b>Where does ${esc(h.n)} run?</b><span>The chip is your trainer's view of the chance, from what you know so far. A ? means untested.</span>`;
    body = `<p class="quote" style="margin:0 0 10px">“${esc(C.levelOf(S, h).text)}”</p>` + (opts || `<div class="empty">${h.inj > 0 ? "On the easy list." : "Nothing suitable in the next three weeks."}</div>`);
    body += `<div class="rows" style="margin-top:12px"><button class="btn line" type="button" data-act="finder" data-h="${h.id}">Every race open to ${him(h)}</button></div><p class="pk-note">At ${his(h)} level and best chances first in each week, with the week's big races. The finder has every race to the end of the season.</p>`;
  } else if (p.kind === "finder") {
    // THE RACE FINDER: every race open to him to the end of the season, filtered by when, level, trip and course
    const h = C.horse(S, p.hid); if (!h) { UI.picker = null; return drawPicker(); }
    const F = UI.fd = UI.fd || { w: "month", lv: "level", trip: "suits", ct: "suits", co: "" }, L = C.levelOf(S, h), W = { "3w": 2, month: 4, season: C.NW };
    let list = C.finderList(S, h, W[F.w] || 4);
    const courses = [...new Set(list.map((o) => o.r.m.course))].sort();
    if (F.lv === "level") list = list.filter((o) => C.atLevel(S, h, o.r, L));
    else if (F.lv === "big") list = list.filter((o) => /^(Group|Listed)/.test(o.r.type));
    else if (F.lv === "hcap") list = list.filter((o) => /andicap|Nursery|Classified/.test(o.r.type));
    else if (F.lv === "nov") list = list.filter((o) => /^(Novice|Maiden)/.test(o.r.type));
    if (F.trip === "suits") list = list.filter((o) => o.v.fit.trip !== "n");
    if (F.ct === "suits") list = list.filter((o) => o.v.fit.tr !== "n");
    if (F.co) list = list.filter((o) => o.r.m.course === F.co);
    const chips = (k, opts) => `<div class="fdc">${opts.map(([v, t]) => `<button type="button" class="${F[k] === v ? "on" : ""}" data-act="fdSet" data-k="${k}" data-v="${v}">${t}</button>`).join("")}</div>`;
    head = `<i>${h.or == null ? "No rating yet" : "Rated " + h.or} · ${esc(R.tripLabel(h.gs.trip))}</i><b>Every race for ${esc(h.n)}</b><span>${esc(L.text)}</span>`;
    const shown = list.slice(0, 60); let wk = -1;
    body = chips("w", [["3w", "3 weeks"], ["month", "A month"], ["season", "The season"]]) + chips("lv", [["level", "His level"], ["big", "Group & Listed"], ["hcap", "Handicaps"], ["nov", "Novice & maiden"], ["all", "All"]])
      + chips("trip", [["suits", "Trip suits"], ["any", "Any trip"]]) + chips("ct", [["suits", "Track suits"], ["any", "Any track"]])
      + `<div class="fdc"><select data-act="fdCourse" aria-label="Course"><option value="">Every course</option>${courses.map((c) => `<option ${F.co === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>`
      + `<div class="kday">${list.length} race${list.length === 1 ? "" : "s"}${list.length > shown.length ? `: the first ${shown.length}` : ""}</div>`
      + (shown.map((o) => { const w = o.r.m.week, hd = w !== wk ? (wk = w, `<div class="kday sub">${esc(weekPhrase(w))}</div>`) : "", big = /^(Group|Listed)/.test(o.r.type) || o.r.prize >= 25000;
        return hd + optRow(h, o, h.entries[o.r.m.date] === o.r.id, "") + (big ? `<div class="fdt"><button class="lnk" type="button" data-act="fdTarget" data-h="${h.id}" data-r="${o.r.id}">Make it a season target</button></div>` : ""); }).join("")
        || `<div class="empty">Nothing matches. Try a wider choice.</div>`);
  } else if (p.kind === "jock") {
    const h = C.horse(S, p.hid), r = C.RACES[p.rid], cur = C.bookedFor(S, h, r);
    head = `<i>${p.entered ? "Entered · " : ""}${day(r.m.date)} · ${esc(trackOf(r.m))} · ${esc(r.name)}</i><b>Who rides ${esc(h.n)}?</b><span>A ride costs the fee, plus 8% of a win and 4% of a place.${cur ? ` The trainer has booked ${esc(cur.n)}.` : ""}</span>`;
    body = C.jockOptions(S, h, r).map((o) => { const j = o.j, mine = C.jocks(S).ret === j.id, worth = o.adj >= 0.5 ? `worth about ${Math.round(o.adj)} lb` : o.adj <= -0.5 ? `costs about ${Math.round(-o.adj)} lb` : "";
      return `<button class="kopt ${cur && cur.id === j.id ? "cur" : ""}" type="button" data-act="bookJock" data-h="${h.id}" data-r="${r.id}" data-j="${j.id}" ${o.why ? "disabled" : ""}><span class="t"><b>${esc(j.n)}${mine ? ` <span class="ktg">Your jockey</span>` : ""}${o.knows ? ` <span class="ktg">Knows ${him(h)}</span>` : ""}${j.spec.includes(r.m.course) ? ` <span class="ktg">${esc(r.m.course)} specialist</span>` : ""}</b>
        <i>${j.claim ? "Apprentice" : C.JWORD[j.lv]}${j.claim ? `, claims ${j.claim}lb` : ""} · ${srText(j)}${j.ret ? ` · retained by ${esc(j.ret)}` : ""}${o.rode ? ` · has ridden ${him(h)} ${o.rode} time${o.rode > 1 ? "s" : ""}` : ""}</i>${o.why ? `<i>${esc(o.why)}</i>` : worth ? `<i>${worth}</i>` : ""}</span>
        <span class="r"><small>${cur && cur.id === j.id ? "Booked" : mine ? "No fee" : money(o.fee)}</small></span></button>`; }).join("");
    if (p.entered && cur) body = `<div class="rows" style="margin-bottom:10px"><button class="btn" type="button" data-act="unpick">Keep ${esc(cur.n)}</button></div>` + body;
  } else if (p.kind === "star") {
    const st = (S.stars || []).find((q) => q.n === p.n); if (!st) { UI.picker = p.back || null; drawPicker(); return; }
    const age = st.ag === 4 ? st.yo || 4 : st.ag, sx = st.sex === "f" ? "filly" : st.sex === "g" ? "gelding" : "colt", t = C.trainerOf(S, { s: st.s, n: st.n }), rec = (st.rec || []).filter((x) => C.RACES[x.rid]);
    const yrs = [...new Set(rec.map((x) => x.yr))].sort((a, b) => b - a), wins = rec.filter((x) => x.pos === 1).length, pl = rec.filter((x) => x.pos > 1 && x.pos <= 3).length;
    head = `<i>One of the season's stars</i><b>${esc(st.n)}</b><span>${age}yo ${sx} · ${R.tripLabel(Math.min(6, st.t))} · rated ${Math.round(R.starAb(st))}${t ? " · trained by " + esc(t.n) : ""}</span>`;
    body = (rec.length ? `<div class="big3"><div><b>${rec.length}</b><i>Big races</i></div><div><b>${wins}</b><i>Won</i></div><div><b>${pl}</b><i>Placed</i></div></div>`
      + yrs.map((y) => `<div class="kday">${2025 + y}${y === S.yr ? " · this season" : ""}</div><div class="panel">${rec.filter((x) => x.yr === y).reverse().map((x) => { const r = C.RACES[x.rid];
        return `<div class="krec p${Math.min(x.pos, 4)}"><div class="top"><span class="posn"><b>${x.pos}</b><i>of ${x.of}</i></span><span class="t"><b>${esc(r.name)}</b><i>${C.fmtDay(r.m.date, y)} · ${esc(trackOf(r.m))} · ${r.dist}</i><i>${esc(classOf(r))}</i></span></div></div>`; }).join("")}</div>`).join("")
      : `<p class="lede">No big-race runs yet: the record starts with this career.</p>`)
      + (st.mat || st.con ? `<p class="knote">${st.mat ? `${{ e: "Early-maturing", n: "Normal maturity", l: "Late-maturing" }[st.mat]}: at ${st.sex === "f" ? "her" : "his"} best at ${{ e: "four", n: "five", l: "six" }[st.mat]}. ` : ""}${st.con ? { tough: "Tough: runs often and goes back slowly with age.", sound: "Sound: holds form a year or so past the peak.", del: "Delicate: runs less and goes back quickly once past the peak." }[st.con] : ""}</p>` : "")
      + (st.sex === "g" ? `<p class="knote">A gelding: no stud career, so he races on while he holds his form.</p>` : "")
      + `<div class="rows"><button class="btn line" type="button" data-act="bloodBack">${p.back ? "Back" : "Close"}</button></div>`;
  } else if (p.kind === "blood") {
    const b = bloodOf(p.n); if (!b) { UI.picker = p.back || null; drawPicker(); return; }
    head = `<i>${b.kind === "s" ? "Stallion" : "Broodmare"}</i><b>${esc(p.n)}</b>`;
    body = bloodCard(b) + bloodFacts(b) + `<div class="rows"><button class="btn line" type="button" data-act="bloodBack">${p.back ? "Back" : "Close"}</button></div>`;
  } else if (p.kind === "talk") {
    const h = C.horse(S, p.hid), r = C.RACES[p.rid], tp = talkParts(h, r); head = tp.head; body = tp.body;
  } else if (p.kind === "orders") {
    // RIDING ORDERS (owner, 1 Dec: "jockey instructions are given out on the day of the race"): in the paddock, before
    // the off, a word with each of today's jockeys and how to ride; then to the races
    const L = C.todayRunners(S); if (!L.length) { UI.picker = null; return drawPicker(); }
    const i = Math.min(p.i || 0, L.length - 1), { h, r } = L[i], tp = talkParts(h, r, true), last = i === L.length - 1;
    head = `<i>In the paddock${L.length > 1 ? ` · runner ${i + 1} of ${L.length}` : ""}</i>` + tp.head.replace(/^<i>[^<]*<\/i>/, "");
    body = tp.body + `<div class="rows" style="margin-top:12px">${last ? `<button class="btn" type="button" data-act="ordersGo">Off to the races</button>` : `<button class="btn" type="button" data-act="ordersNext">Next: ${esc(L[i + 1].h.n)}</button>`}${L.length > 1 && !last ? `<button class="btn line" type="button" data-act="ordersGo">Leave the rest to the jockeys</button>` : ""}</div>`;
  } else if (p.kind === "brief") {
    // DECLARATIONS: the race as it will be run, his chance, a word with the jockey, then declare or take him out
    const h = C.horse(S, p.hid), r = C.RACES[p.rid]; if (!h || !r || h.entries[r.m.date] !== r.id) { UI.picker = null; return drawPicker(); }
    const sh = C.raceShape(S, h, r), v = C.view(S, h, r), w = C.carried(S, r, sh.race, h, true), tp = talkParts(h, r, true);
    head = `<i>Declarations · ${day(r.m.date)} · ${esc(trackOf(r.m))}</i><b>${esc(h.n)}: ${esc(r.name)}</b><span>${cond(r)} · ${money(r.prize)} to the winner · declarations close today</span>`;
    const fld = sh.race.field.slice().sort((a, b) => (b.ab - (sh.hc ? b.or : 0)) - (a.ab - (sh.hc ? a.or : 0)) + ((hash(a.n) % 7) - (hash(b.n) % 7)) * 0.9);
    body = `<div class="kday">The race</div><div class="panel brf">
        <p><b>Runners</b><span>${sh.n}, with ${him(h)}</span></p>
        <p><b>Going</b><span>${esc(sh.going)}</span></p>
        <p><b>Pace</b><span>${PACE[sh.pace] ? esc(PACE[sh.pace]) : esc(sh.pace)}${sh.leaders.length ? ` Likely to lead: ${sh.leaders.slice(0, 3).map(esc).join(", ")}${h.k.style && h.style === "F" ? `, and ${him(h)}: a fight for the lead` : ""}.` : h.k.style && h.style === "F" ? ` Nobody else wants to lead: ${he(h)} could get an easy time of it in front.` : " Nobody keen to lead."}</span></p>
        <p><b>Weight</b><span>${esc(h.n)} carries ${w.text}${w.why.length ? `: ${esc(w.why.join(", "))}` : ""}</span></p></div>
      <div class="kday">${his(h)[0].toUpperCase() + his(h).slice(1)} chance</div><div class="kopt" style="cursor:default"><span class="t"><b>Your trainer's view</b><span class="ln">${fitRow(v)}${freshHtml(h)}</span></span><span class="r">${chipHtml(v)}</span></div>
      <div class="kday">The opposition · ${fld.length}</div><div class="panel rc">${fld.slice(0, 8).map((x) => `<div class="rcl">${slk(x, 26)}<span class="t"><b>${x.star ? stl(x.n) : esc(x.n)}${x.star ? ` <span class="ktg">Star</span>` : ""}</b><span>${trainerTag(x)} · ${x.fm ? "form " + esc(String(x.fm).slice(-6)) : "unraced"} · ${LAB.style[x.st] || ""}${sh.hc && x.or != null ? " · rated " + x.or : ""}</span></span></div>`).join("")}</div>
      <div class="kday">The jockey</div>${(() => { const jk = C.bookedFor(S, h, r); return `<div class="kopt" style="cursor:default"><span class="t"><b>${jk ? esc(jk.n) : "No jockey booked yet"}</b><span>${jk ? `You'll give ${esc(jk.n.split(" ").slice(1).join(" "))} ${his(h)} riding orders on the day.` : "Book one now, or the trainer books one before the race."}</span></span></div><div class="rows" style="margin-top:8px"><button class="btn line" type="button" data-act="pickJock" data-h="${h.id}" data-r="${r.id}">${jk ? "A different jockey" : "Book a jockey"}</button></div>`; })()}
      <div class="rows" style="margin-top:12px"><button class="btn" type="button" data-act="declare" data-h="${h.id}" data-r="${r.id}">Declare ${esc(h.n)} to run</button><button class="btn line" type="button" data-act="declOut" data-h="${h.id}" data-r="${r.id}">Take ${him(h)} out</button></div>
      <p class="pk-note">Declared, ${he(h)} runs: from here only the trainer can pull ${him(h)} out (lame, or on ground ${he(h)} can't handle). Left alone, the trainer declares ${him(h)} today.</p>`;
  } else if (p.kind === "msg") {
    head = `<i>${esc(p.k)}</i><b>${esc(p.title)}</b>`;
    body = `<p class="quote">“${esc(p.say)}”</p>${revs(p.rev)}<div class="rows" style="margin-top:14px"><button class="btn" type="button" data-act="unpick">Carry on</button></div>`;
  } else if (p.kind === "sire") {
    const m = S.mares.find((x) => x.id === p.mid), mine = R.sires(), cap = T().fee, all = mine.concat(R.D.stallions.filter((s) => !mine.includes(s)))
      .sort((a, b) => (!!R.pairProblem(a, m)) - (!!R.pairProblem(b, m)) || (a.fee > cap) - (b.fee > cap) || (a.fee > S.cash) - (b.fee > S.cash) || (b.own || 0) - (a.own || 0) || b.stars - a.stars || a.fee - b.fee);
    head = `<i>Choose a stallion</i><b>${esc(m.n)}</b><span>She is ${mareLine(m)}. Stars are class: she can go to a stallion of up to one star below her, or up to three above. An outcross (a different sire line) breeds a little better; the same line, and above all the same family, a little worse. A sire also passes on his trip, his ground and when his stock mature.</span>`;
    const anyFree = all.some((s) => C.freeCover(S, s));
    if (anyFree) head += `<span><b>Your first owner pays for one covering this year</b>, to a stallion standing at up to ${money(C.FREE_COVER)}.</span>`;
    body = all.map((s) => { const bar = R.pairProblem(s, m), lock = !mine.includes(s), free = C.freeCover(S, s), poor = !lock && !free && s.fee > S.cash, note = R.lineNote(s, m);
      return `<button class="kopt" type="button" data-act="cover" data-m="${m.id}" data-s="${esc(s.n)}" ${lock || poor || bar ? "disabled" : ""}><span class="t"><b>${bl(s.n)} <span class="gold5">${"★".repeat(s.stars)}</span>${note && !bar ? ` <span class="ktg">${note}</span>` : ""}${s.vary ? ` <span class="ktg">Unproven sire</span>` : ""}</b><i>${R.tripLabel(s.opt)} · ${R.groundLabel(s.gr)} · stock mature ${{ e: "early", n: "at three", l: "late" }[s.peak]}</i>
        ${bar ? `<i>${esc(bar)}</i>` : lock ? `<i>His book opens at ${(C.TIERS.slice(1).find((t) => t.fee >= s.fee) || C.TIERS[5]).n}</i>` : poor ? `<i>More than the bank holds</i>` : ""}</span><span class="r"><b>${s.own ? "Yours, free" : free && !lock && !bar ? `<s>${money(s.fee)}</s> Paid for` : money(s.fee)}</b></span></button>`; }).join("");
  } else if (p.kind === "sale") {
    const x = p.mare ? S.mares.find((m) => m.id === p.id) : C.horse(S, p.id) || S.young.find((y) => y.id === p.id), k = x && C.lotKind(S, p.id, p.mare);
    if (!k) { UI.picker = null; return drawPicker(); }
    const w = C.consignedFor(S, k, p.id), L = C.salesFor(S, k, p.id);
    head = `<i>Enter for a sale</i><b>${esc(x.n)}</b><span>Entered ahead, ${p.mare ? "she" : x.sex === "f" ? "she" : "he"} goes through the ring when the sale opens. The rival trainers bid on pedigree, looks and form; below 70% of the guide ${p.mare || x.sex === "f" ? "she" : "he"} is bought back in, for a small fee.</span>`;
    body = (L.length ? L.map((l) => l.on
      ? `<button class="kopt" type="button" data-act="ring" data-k="${k === "b" ? "y" : k}" data-id="${p.id}"><span class="t"><b>${esc(l.name)}</b><i>On at Tattersalls this week: into the ring now</i></span><span class="r"><b>Now</b></span></button>`
      : `<button class="kopt${w === l.week ? " on" : ""}" type="button" data-act="consign" data-k="${k}" data-id="${p.id}" data-w="${l.week}"><span class="t"><b>${esc(l.name)}</b><i>${esc(C.fmtSpan(l.week, S.yr))}</i></span><span class="r">${w === l.week ? "Entered" : ""}</span></button>`).join("")
      : `<div class="empty">No sale for ${p.mare ? "a mare" : "this horse"} left this season.</div>`)
      + `<div class="rows" style="margin-top:12px">${w ? `<button class="btn line" type="button" data-act="unconsign" data-k="${k}" data-id="${p.id}">Take out of ${esc(C.SALES[w].name)}</button>` : ""}<button class="btn" type="button" data-act="unpick">Done</button></div>`;
  } else if (p.kind === "mareGo") {
    // (owner, 29 Nov: "an urgent retiring / quick sell of mares") today, not at next December's sale
    const m = S.mares.find((x) => x.id === p.id); if (!m) { UI.picker = null; return drawPicker(); }
    const v = C.mareQuick(S, m), ring = R.mareValue(m), L = C.salesFor(S, "m", m.id);
    head = `<i>${m.stars}★ broodmare, ${m.age}yo</i><b>${esc(m.n)}</b><span>A sale at Tattersalls should fetch about ${money(ring)}, but only in ${L.length ? esc(C.SALES[L[0].week].name) : "next December's sale"}, and below 70% of that she's bought back in. Or settle it today.</span>`;
    body = `<button class="kopt" type="button" data-act="mareSell" data-m="${m.id}"><span class="t"><b>Sell her privately now</b><i>A bloodstock agent finds a buyer this week, at about 70% of her sale value. Paid at once${m.inFoal ? ", foal and all" : ""}.</i></span><span class="r"><b>${money(v)}</b></span></button>
      <button class="kopt" type="button" data-act="mareGive" data-m="${m.id}"><span class="t"><b>Let her go</b><i>${m.age >= 16 ? "Retired to a quiet paddock" : "To a good home as a riding mare"}, for nothing${m.inFoal ? ", with the foal she's carrying" : ""}. The paddock is free today.</i></span><span class="r"><b>£0</b></span></button>
      ${L.length ? `<button class="kopt" type="button" data-act="askSale" data-id="${m.id}" data-m="1"><span class="t"><b>Enter her for a sale</b><i>${esc(C.SALES[L[0].week].name)}: the best price if the bidding goes well</i></span><span class="r"><b>~${money(ring)}</b></span></button>` : ""}
      <div class="rows" style="margin-top:12px"><button class="btn line" type="button" data-act="unpick">Keep her</button></div>`;
  } else if (p.kind === "salePrompt") {
    // the week before a sale: what of yours it takes, a rough value for each, and one tap to enter or take out
    const w = S.week + 1, def = C.SALES[w], L = def ? C.saleCandidates(S, w) : [];
    if (!def) { UI.picker = null; return drawPicker(); }
    head = `<i>Next week at Tattersalls</i><b>${esc(def.name)}</b><span>Enter any of yours and they go through the ring when the sale opens. The values are rough: the rival trainers bid on pedigree, looks and form, and below 70% of it a horse is bought back in.</span>`;
    body = (L.length ? L.map((x) => `<div class="kopt${x.entered ? " on" : ""}" style="cursor:default"><span class="t"><b>${esc(x.n)}</b><i>${esc(x.what)} · about ${money(x.est)}</i></span><span class="r">${x.entered
        ? `<button class="btn sm line" type="button" data-act="unconsign" data-k="${x.kind}" data-id="${x.id}">Take out</button>`
        : `<button class="btn sm" type="button" data-act="consign" data-k="${x.kind}" data-id="${x.id}" data-w="${w}">Enter</button>`}</span></div>`).join("") : `<div class="empty">Nothing of yours for this sale.</div>`)
      + `<div class="rows" style="margin-top:12px"><button class="btn" type="button" data-act="salePromptDone">Done</button></div>`;
  } else if (p.kind === "name") {
    const h = C.horse(S, p.hid) || S.young.find((y) => y.id === p.hid); if (!h || !C.nameable(S, h)) { UI.picker = null; wrap.hidden = true; return; }
    const st = h.age < 1 ? "Foal" : h.age === 1 ? "Yearling" : `${h.age}-year-old`;
    head = `<i>${st} ${h.sex === "f" ? "filly" : h.sex === "g" ? "gelding" : "colt"} · by ${esc(h.sire)} out of ${esc(h.dam)}</i><b>What shall we call ${him(h)}?</b><span>${esc(h.n)} for now. A name can be changed until ${he(h)} first runs.</span>`;
    body = nameBody(h);
  } else if (p.kind === "sell") {
    const h = C.horse(S, p.hid) || S.young.find((x) => x.id === p.hid), v = h.stage ? C.youngValue(S, h) : C.valueOf(S, h);
    head = `<i>Sell</i><b>${esc(h.n)}</b><span>${h.stage ? "From the stud" : who(h)}</span>`;
    body = `<p class="lede" style="margin:6px 4px 12px">This can't be undone. ${h.stage ? "" : "Any entries are withdrawn and their fees returned."}</p>
      <div class="rows"><button class="btn bad" type="button" data-act="sell" data-h="${h.id}">Yes, sell for ${money(v)}</button><button class="btn line" type="button" data-act="unpick">Keep</button></div>`;
  } else if (p.kind === "target") {
    const h = C.horse(S, p.hid), fut = !!p.fut, list = C.targetOptions(S, h, fut), cur = null, GW = ["Realistic", "A stretch", "A big ask", "Dreaming"], yr = fut ? S.yr + 1 : S.yr;
    head = fut ? `<i>Add to the route · next season</i><b>A big race for ${esc(h.n)} next year</b><span>As a ${C.ageNext(S, h)}-year-old. This year goes easier with it in mind.</span>`
      : `<i>Add to the route · this season</i><b>A big race for ${esc(h.n)}</b><span>The plan is built around it: a run before, and a longer break into it so ${he(h)} goes there fresh.</span>`;
    let g = -1; body = (list.length && list[0].grp >= 2 ? `<p class="pk-note" style="margin-top:0">Nothing big is realistic for ${him(h)} yet. These are the stretches and the dreams.</p>` : "") + list.map((o) => { const r = o.r, hd = o.grp !== g ? `<div class="kday">${GW[o.grp]}${o.grp === 3 ? " · the best of them" : ""}</div>` : ""; g = o.grp;
      return hd + `<button class="kopt ${cur && cur.id === r.id ? "cur" : ""}" type="button" data-act="setTarget" data-h="${h.id}" data-r="${r.id}" data-f="${fut ? 1 : ""}"><span class="t"><b>${esc(r.name)}</b><i>${C.fmtDay(r.m.date, yr)} · ${esc(r.m.course)} · ${r.dist} · ${esc(r.type)}${r.ratings ? ` · ${esc(r.ratings)}` : ""}</i></span><span class="r"><b>${money(r.prize)}</b><small>${o.edge >= 2 ? "Should be in the mix" : o.edge >= -3 ? "A few lb to find" : `About ${Math.round(-o.edge)} lb to find`}</small></span></button>`; }).join("")
      || `<div class="empty">No big races ${he(h)} can run in this year.</div>`;
  } else if (p.kind === "colours") {
    if (!UI.cm || !window.SilksPaint) { UI.picker = null; wrap.hidden = true; return; }
    head = `<i>${UI.cm.first ? "A new career" : "Your stable"}</i><b>Your name and colours</b><span>The silks your jockeys wear in every race, in the bar and on every racecard.</span>`;
    body = cmBody();
  } else if (p.kind === "new") {
    head = `<i>A new career</i><b>Start again?</b><span>This career is wiped: horses, money and reputation.</span>`;
    body = `<div class="rows" style="margin-top:8px"><button class="btn bad" type="button" data-act="newGame">Yes, start again</button><button class="btn line" type="button" data-act="unpick">Carry on</button></div>`;
  }
  $("picker").innerHTML = `<header class="pk-h"><div class="t">${head}</div><button class="x" type="button" data-act="unpick" aria-label="Close">×</button></header><div class="pk-b">${body}</div>`;
}

// ---------------------------------------------------------------- every tap
// a second tap within a few seconds confirms (retiring can't be undone)
let ARMED = null; function confirmTwice(d) { const k = JSON.stringify(d); if (ARMED && ARMED.k === k && Date.now() - ARMED.t < 4000) { ARMED = null; return true; } ARMED = { k, t: Date.now() }; toast("Tap again to confirm."); return false; }
const BIDS = { cash: "You can't afford the next bid.", full: "No room for this one.", reserve: "That would dip into the £15,000 kept back for the keep." };
const ACT = {
  open: (d) => open(d.sheet, d.tab), close, tab: (d) => { UI.tab[UI.sheet] = d.tab; if (d.tab === "season") UI.scrollTo = "#wk-" + S.week; render(); if (d.tab !== "season") $("shBody").scrollTop = 0; },
  dock: () => { UI.dockShut = !UI.dockShut; drawDock(); fitBoard(); },
  pan: (d) => { B.panTo(d.id); },
  openHorse: (d) => open("stables", null, { horse: +d.h }),
  calWeek: (d) => { UI.calWeek = Math.max(1, Math.min(C.NW, +d.w)); UI.meet = {}; if (d.tab) UI.tab.jockey = d.tab; render(); $("shBody").scrollTop = 0; },
  meet: (d) => { UI.meet[d.m] = !UI.meet[d.m]; render(); },
  big: (d) => { UI.big = d.k; render(); },
  goRace: (d) => { const r = C.RACES[+d.r]; UI.calWeek = r.m.week; UI.meet = { [r.m.i]: true }; UI.tab.jockey = "week"; UI.scrollTo = "#race-" + r.id; render(); },
  horse: (d) => { UI.horse = +d.h || null; UI.lot = null; UI.planK = null; UI.routeLook = null; UI.planAll = false; UI.htab = d.t || "profile"; UI.tile = "trip"; render(); $("shBody").scrollTop = 0; },
  htab: (d) => { UI.htab = d.k; UI.planAll = false; render(); },
  planAll: () => { UI.planAll = true; render(); },
  lot: (d) => { if (!d.l && UI.lot) UI.carI = UI.lot; UI.lot = +d.l || null; if (UI.lot) UI.carI = UI.lot; UI.tile = "trip"; render(); $("shBody").scrollTop = 0; },
  tile: (d) => { UI.tile = d.k; render(); },
  pickRace: (d) => { UI.picker = { kind: "race", rid: +d.r }; save(); drawPicker(); },
  pickHorse: (d) => { UI.picker = { kind: "horse", hid: +d.h }; save(); drawPicker(); },
  finder: (d) => { UI.picker = { kind: "finder", hid: +d.h }; drawPicker(); },
  postK: (d) => { UI.post = { k: d.k, h: null }; UI.postAll = false; render(); $("shBody").scrollTop = 0; },
  postH: (d) => { UI.post.h = +d.h || null; render(); },
  postAll: () => { UI.postAll = true; render(); },
  fdSet: (d) => { UI.fd = UI.fd || {}; UI.fd[d.k] = d.v; drawPicker(); },
  fdTarget: (d) => { const err = act(() => C.setTarget(S, +d.h, +d.r)); toast(err || "A season target: the plan builds to it."); drawPicker(); },
  blood: (d) => { UI.picker = { kind: "blood", n: d.n, back: UI.picker && UI.picker.kind !== "blood" ? UI.picker : UI.picker && UI.picker.back || null }; drawPicker(); },
  star: (d) => { UI.picker = { kind: "star", n: d.n, back: UI.picker && UI.picker.kind !== "star" ? UI.picker : UI.picker && UI.picker.back || null }; drawPicker(); },
  bloodBack: () => { const p = UI.picker; UI.picker = p && p.back ? p.back : null; drawPicker(); },
  nameIt: (d) => { UI.picker = { kind: "name", hid: +d.h }; UI.names = null; drawPicker(); },
  moreNames: (d) => { UI.names = { hid: +d.h, list: C.nameIdeas(S, +d.h, 4) }; drawPicker(); },
  setName: (d) => { const err = act(() => C.rename(S, +d.h, d.n)); if (err) return toast(err, true); UI.picker = null; UI.names = null; drawPicker(); toast(`Named ${d.n}`); },
  ownName: (d) => { const v = ($("nmIn") || {}).value || "", err = act(() => C.rename(S, +d.h, v)); if (err) { const w = $("nmWhy"); if (w) { w.textContent = err; w.className = "pk-note bad"; } return; } UI.picker = null; UI.names = null; drawPicker(); toast(`Named ${v.trim().replace(/\s+/g, " ")}`); },
  keepName: (d) => { act(() => C.keepName(S, +d.h)); UI.picker = null; UI.names = null; drawPicker(); },
  pickSire: (d) => { UI.picker = { kind: "sire", mid: +d.m }; drawPicker(); },
  askSell: (d) => { UI.picker = { kind: "sell", hid: +d.h }; drawPicker(); },
  colours: (d) => { if (!window.SilksPaint) return toast("The colours maker hasn't loaded. Try again in a moment.", true);
    const first = !!(d && d.first);
    UI.cm = { spec: JSON.parse(JSON.stringify(S.colours || liveColours() || SilksPaint.random())), tab: "body", name: S.stable && S.stable !== "Your stable" ? S.stable : liveName(), first };
    UI.picker = { kind: "colours" }; drawPicker(); },
  cmTab: (d) => { UI.cm.tab = d.k; cmRedraw(); },
  cmCol: (d) => { const part = UI.cm.spec[UI.cm.tab], was = part[d.w]; part[d.w] = d.hex; if (part.a === part.b && part.p !== "plain") part[d.w === "a" ? "b" : "a"] = was; cmRedraw(); },
  cmPat: (d) => { const part = UI.cm.spec[UI.cm.tab]; part.p = d.p; if (part.p !== "plain" && part.a === part.b) part.b = SilksPaint.PALETTE.find((c) => c[1] !== part.a)[1]; cmRedraw(); },
  cmDice: () => { UI.cm.spec = SilksPaint.random(); cmRedraw(); },
  cmSave: () => { const c = UI.cm, err = C.setStable(S, c.name, c.spec); if (err) { const e = $("cmErr"); if (e) { e.textContent = err; $("cmName").focus(); } return; }
    UI.picker = null; UI.cm = null; save(); render(); toast(`${S.stable}: your colours are registered.`); },
  rk: (d) => { UI.rk = d.k; render(); },
  pickTarget: (d) => { UI.picker = { kind: "target", hid: +d.h, fut: !!d.f }; drawPicker(); },
  setTarget: (d) => { const h = C.horse(S, +d.h), rid = d.r === "" ? null : +d.r, fut = !!d.f, err = act(() => (fut ? C.setFuture : C.setTarget)(S, +d.h, rid)); UI.picker = null; if (!C.onPlan(S, h)) UI.planK = "plan"; render();
    UI.routeLook = null; render(); toast(err || (rid == null ? "Done." : `${C.RACES[rid].name} is on ${his(h)} route${fut ? " for next season" : ""}.`), !!err); },
  routeLook: (d) => { UI.routeLook = d.k || null; render(); },
  routeGo: (d) => { const h = C.horse(S, +d.h), err = act(() => C.followRoute(S, +d.h, d.k)); UI.routeLook = null; render(); toast(err || `${h.n}: ${h.route.n}. Edit any race on it, or add your own.`, !!err); },
  routeSwap: (d) => { const err = act(() => C.routeSwap(S, +d.h, +d.i)); if (err) toast(err, true); },
  routeDrop: (d) => { act(() => C.routeDrop(S, +d.h, +d.i)); },
  routeClear: (d) => { if (!confirmTwice(d)) return; act(() => C.routeClear(S, +d.h)); UI.routeLook = null; render(); toast("The route is dropped."); },
  planLook: (d) => { UI.planK = d.k || null; render(); },
  planGo: (d) => { const h = C.horse(S, +d.h), err = act(() => C.followPlan(S, +d.h, d.k)); UI.planK = null; render(); toast(err || `${h.n} is on ${d.k === "plan" ? "the trainer's plan" : d.k === "high" ? "the Aim high plan" : "the Keep busy plan"}. Entries go in three weeks before each race.`, !!err); },
  planDrop: (d) => { const h = C.horse(S, +d.h); act(() => C.dropPlan(S, +d.h)); UI.planK = null; render(); toast(`${h.n} is off the plan. Entries already made stay.`); },
  askNew: () => ACT.toStart(),
  // the front page (Career or Daily Challenge): the career is saved here first, and copied to the account if signed in
  toMenu: async () => { save(); try { sessionStorage.removeItem("tb-career-live"); } catch (e) {} try { await Promise.race([cloudNow(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {} location.href = "index.html?home"; },
  toStart: () => { save(); cloudNow(); try { sessionStorage.removeItem("tb-career-live"); } catch (e) {} UI.picker = null; UI.sheet = null; render(); drawStart(); },
  startGo: async (d) => { const e = (START.cloud || []).find((c) => c.slot === d.id);
    if (e && (d.remote || d.newer)) { toast("Bringing it down from your account…"); const obj = SIGN && (await SIGN.cloudGet(d.id));
      if (!obj) { if (!d.remote) return startCareer(d.id); return toast("Couldn't reach your account just now. Try again with signal.", true); }
      try { localStorage.setItem(SKEY(d.id), JSON.stringify(obj)); const x = slots(), m = Object.assign(meta(d.id, obj), { saved: e.meta.saved || e.updated, cloud: e.meta.saved || e.updated }), i = x.list.findIndex((q) => q.id === d.id); if (i >= 0) x.list[i] = m; else x.list.unshift(m); putSlots(x); }
      catch (err) { return toast("This device's storage is full. Delete a career on it first.", true); } }
    // (25 Nov: the owner's iPhone closed the page a second after Continue, as the map came up over the start screen's
    // memory) on a phone the page reloads straight into the career, so it opens with nothing else held
    if (PHONE) { try { sessionStorage.setItem("tb-career-live", d.id); } catch (err) {} if (window.TBLOG) TBLOG("reload into the career"); location.reload(); return; }
    startCareer(d.id); },
  startNew: () => { START.pick = true; drawStart(true); },
  startKind: (d) => { START.pick = false; startCareer(null, d.k); },
  startBack: () => { START.pick = false; drawStart(true); },
  startDel: (d) => { if (!confirmTwice(d)) return; const x = slots(); x.list = x.list.filter((q) => q.id !== d.id); if (x.cur === d.id) x.cur = null; putSlots(x); try { localStorage.removeItem(SKEY(d.id)); } catch (e) {} if (CUR === d.id) CUR = null; if (SIGN && SIGN.signed()) SIGN.cloudDel(d.id); START.cloud = (START.cloud || []).filter((c) => c.slot !== d.id); drawStart(); toast("That career is deleted."); },
  unpick: () => { UI.picker = null; drawPicker(); },
  tipShow: (d) => { UI.tipOpen = Object.assign({}, UI.tipOpen, { [d.k]: 1 }); render(); },
  tipHide: (d) => { TIPS[d.k] = 1; try { localStorage.setItem("tb-career-tips", JSON.stringify(TIPS)); } catch (e) {} if (UI.tipOpen) delete UI.tipOpen[d.k]; render(); },
  salePrompt: () => { UI.picker = { kind: "salePrompt" }; drawPicker(); },
  salePromptDone: () => { const k = (S.week + 1) + "/" + S.yr; S.salePrompt = Object.assign({}, S.salePrompt, { [k]: 1 }); UI.picker = null; save(); drawPicker(); render(); },
  mareGo: (d) => { UI.picker = { kind: "mareGo", id: +d.m }; drawPicker(); },
  mareSell: (d) => { const r = act(() => C.sellMareNow(S, +d.m)); UI.picker = null; drawPicker(); if (r) toast(`Sold for ${money(r.price)}.`); render(); },
  mareGive: (d) => { act(() => C.giveMare(S, +d.m)); UI.picker = null; drawPicker(); toast("She's gone to a good home. The paddock is free."); render(); },
  askSale: (d) => { UI.picker = { kind: "sale", id: +d.id, mare: !!d.m }; drawPicker(); },
  consign: (d) => { act(() => C.consign(S, d.k, +d.id, +d.w)); toast(`Entered for ${C.SALES[+d.w].name}.`); drawPicker(); render(); },
  unconsign: (d) => { act(() => C.unconsign(S, d.k, +d.id)); toast("Taken out of the sale."); drawPicker(); render(); },
  buyFac: (d) => { const f = C.FAC[d.k], err = act(() => C.buyFacility(S, d.k)); toast(err || `${f.n} for the yard. ${f.what}`, !!err); },
  hireAgent: (d) => { const i = +d.i, a = C.AGENTS[i], err = act(() => C.hireAgent(S, i)); toast(err || (i ? `${a.n} is your agent for this sale. His word is on every lot.` : "Your agent is let go."), !!err); },
  ring: (d) => { const r = act(() => C.sellAtSale(S, d.k, +d.id)); if (!r) return; if (r.out === "sold") { toast(`${r.x.n} sold to ${r.by} for ${money(r.price)}${r.home ? " (a homebred from a yard with a name)" : ""}.`); if (B.Sound.gavel) B.Sound.gavel(); } else toast(`${r.x.n} didn't make ${money(Math.round(r.est * 0.7))} and is bought back in.`, true); },
  retireHome: (d) => { const h = C.horse(S, +d.h); if (!h) return; if (!confirmTwice(d)) return; act(() => C.retireHome(S, +d.h)); UI.horse = null; render(); toast(`${h.n} retires from racing.`); },
  jsort: (d) => { UI.jsort = d.k; render(); },
  pickJock: (d) => { UI.ordersBack = UI.picker && UI.picker.kind === "orders" ? UI.picker : null; UI.picker = { kind: "jock", hid: +d.h, rid: +d.r }; drawPicker(); },
  bookJock: (d) => { const err = act(() => C.bookJockey(S, +d.h, +d.r, +d.j)); UI.picker = UI.ordersBack || null; UI.ordersBack = null; drawPicker(); toast(err || `${C.jockOf(S, +d.j).n} will ride ${C.horse(S, +d.h).n}.`, !!err); },
  retainJock: (d) => { const J = C.jocks(S), was = J.ret, err = act(() => C.retainJockey(S, d.j ? +d.j : null)); toast(err || (J.ret ? `${C.jockOf(S, J.ret).n} is your jockey: first call on all your horses.` : `${C.jockOf(S, was).n} is released.`), !!err); },
  enter: (d) => { const h = C.horse(S, +d.h), r = C.RACES[+d.r]; const err = act(() => C.enter(S, +d.h, +d.r)); const jk = !err && C.bookedFor(S, h, r);
    // (owner, 24 Nov: "we were not able to choose our jockey when entering a race"): on to who rides, the trainer's booking ready
    UI.picker = err ? null : { kind: "jock", hid: h.id, rid: r.id, entered: 1 }; drawPicker(); const dv = !err && R.devState(h), lots = dv && dv.cap && dv.runs + Object.keys(h.entries || {}).length > dv.cap;
    toast(err || `${h.n} is entered: ${r.name}, ${day(r.m.date)}.${lots ? ` Careful: that's more than the ${dv.cap} runs a season ${he(h)} should have, and it will cost ${him(h)} for good.` : jk ? " " + jk.n + " is booked: keep him or choose another." : ""}`, !!err || lots); },
  ordersNext: () => { UI.picker = { kind: "orders", i: (UI.picker.i || 0) + 1 }; drawPicker(); },
  ordersGo: () => { S.ordered = S.day; UI.picker = null; drawPicker(); ACT.advance(); },
  talk: (d) => { UI.picker = { kind: "talk", hid: +d.h, rid: +d.r }; drawPicker(); },
  brief: (d) => { let rid = +d.r; if (!rid) { const x = C.declsDue(S).find((q) => q.h.id === +d.h); rid = x ? x.r.id : 0; } UI.picker = { kind: "brief", hid: +d.h, rid }; drawPicker(); },
  declare: (d) => { const r = C.RACES[+d.r]; C.declare(S, +d.h, r.m.date); UI.picker = null; save(); drawPicker(); render(); toast("Declared to run."); },
  declOut: (d) => { const r = C.RACES[+d.r], h = C.horse(S, +d.h); act(() => C.withdraw(S, +d.h, r.m.date)); C.declare(S, +d.h, r.m.date); UI.picker = null; drawPicker(); render(); toast(`${h.n} is out: the entry fee is back.`); },
  instr: (d) => { act(() => C.setInstr(S, +d.h, +d.r, d.k || null)); UI.picker = UI.picker && UI.picker.kind === "orders" ? UI.picker : { kind: "talk", hid: +d.h, rid: +d.r }; drawPicker(); },
  withdraw: (d) => { const r = C.RACES[+d.r]; if (C.declared(S, r)) { toast("Declared to run: it's too late to withdraw.", true); return; } if (!confirmTwice(d)) return;
    act(() => C.withdraw(S, +d.h, r.m.date)); UI.picker = null; drawPicker(); toast("Withdrawn. The entry fee is back in the bank."); },
  picks: () => { const made = act(() => C.trainerPicks(S)); toast(made.length ? (made.length === 1 ? `The trainer has entered ${made[0].h.n} at ${made[0].r.m.course}.` : `The trainer has entered ${made.length} horses.`) : "The trainer sees nothing worth running for this week."); },
  ring2: (d) => aucOpen(+d.l),
  catView: (d) => { (UI.cat = UI.cat || { s: "lot", f: "all" }).v = d.k; render(); },
  carGo: (d) => { const lc = $("lcar"); if (!lc || !lc.children.length) return; const w = lc.children[0].offsetWidth + 12; lc.scrollBy({ left: +d.d * w, behavior: "smooth" }); },
  catSort: (d) => { (UI.cat = UI.cat || { s: "lot", f: "all" }).s = d.k; render(); },
  catFilt: (d) => { (UI.cat = UI.cat || { s: "lot", f: "all" }).f = d.k; render(); },
  sell: (d) => { UI.picker = null; UI.horse = null; const v = act(() => C.sell(S, +d.h)); toast(`Sold for ${money(v)}.`); },
  retire: (d) => { const h = C.horse(S, +d.h); if (!h) return; if (!confirmTwice(d)) { toast(`Tap again to retire ${h.n} to the stud. ${He(h)} can't race again after this.`); return; } const ok = act(() => C.retire(S, +d.h)); if (!ok) { toast("That can't be done just now.", true); return; } UI.horse = null; toast(`${h.n} has gone to stud.`); open("stud"); },
  toYard: (d) => { const ok = act(() => C.moveToYard(S, +d.h)); UI.horse = null; render(); toast(ok ? "Into the yard." : "No box free.", !ok); },
  cover: (d) => { const err = act(() => C.cover(S, +d.m, d.s)); UI.picker = null; drawPicker(); toast(err || `Covered by ${d.s}. The foal is due next spring.`, !!err); },
  // the gold button: with runners today it goes to race day (every race is settled and saved first); otherwise the next day
  advance: () => { if (S.rd) return open("raceday");
    // wait for the race engine (a moment after the page opens), so the race run is the race the 3D view shows
    if (!window.ENGINE_DONE && !UI.waiting) { UI.waiting = 1; const go = () => { UI.waiting = 0; ACT.advance(); }; addEventListener("engine-ready", go, { once: true }); setTimeout(() => { if (UI.waiting) { removeEventListener("engine-ready", go); window.ENGINE_DONE = 1; go(); } }, 8000); return; }
    if (UI.waiting) return;
    if (C.todayRunners(S).length && !(S.ordered && S.ordered === S.day)) { for (const { h, r } of C.todayRunners(S)) if (!C.bookedFor(S, h, r)) C.autoBook(S, h, r); save(); UI.picker = { kind: "orders", i: 0 }; drawPicker(); return; }
    if (C.todayRunners(S).length) { const rd = C.goRacing(S); save(); if (rd) { UI.rd = { stage: "card" }; open("raceday"); } else finishDay(); return; }
    const before = S.cash; moved(C.nextDay(S), before); },
  // straight on to the next thing that matters: your next race day, or the end of the week and its report
  skip: () => { if (S.rd || C.todayRunners(S).length) return ACT.advance(); const before = S.cash; moved(C.skip(S), before); },
  on3D: () => { try { localStorage.setItem("tb-3d", "on"); } catch (e) {} toast("The 3D race view is back on."); render(); },
  rdWatch: () => { const X = S.rd.res[S.rd.i]; if (can3D(X)) return watch3D(X); UI.rd.stage = "run"; render(); $("shBody").scrollTop = 0; if (B.Sound.hooves) B.Sound.hooves(4); },
  rdResult: () => { UI.rd.stage = "result"; reveal(); },
  rdNext: () => { const rd = S.rd; if (rd.i < rd.res.length - 1) { rd.i++; UI.rd = { stage: "card" }; save(); render(); $("shBody").scrollTop = 0; } else finishDay(); },
  rdAll: () => finishDay(),
  sound: () => { B.Sound.set(!B.Sound.on); render(); },
  newGame: () => startCareer(null),
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el || el.disabled) { if (e.target.id === "pickerWrap") ACT.unpick(); else if (e.target.id === "sheetWrap") close(); return; }
  const f = ACT[el.dataset.act]; if (f) { e.preventDefault(); if (!watching) crumb((UI.sheet ? UI.sheet + ": " : "") + el.dataset.act); f(el.dataset, el); }
});
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (UI.picker) ACT.unpick(); else if (UI.sheet) close(); } });

function render() { C.use(S); if (window.ENGINE_LOAD) window.ENGINE_LOAD(C.coursesSoon(S)); drawBar(); drawNav(); drawBoard(); drawDock(); drawSheet(); drawPicker(); fitBoard(); drawEdges(); }
// ---------------------------------------------------------------- the start screen: your careers, or a new one
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hour${m < 120 ? "" : "s"} ago` : `${Math.round(m / 1440)} day${m < 2880 ? "" : "s"} ago`; };
const START = { cloud: null, asked: 0 };
async function startCloud() {
  if (!SIGN || !SIGN.signed()) { START.cloud = null; return; }
  const L = (t) => window.TBLOG && TBLOG(t); L("cloud: list");
  const list = await SIGN.cloudList(); if (!list) return; START.cloud = list; L("cloud: list back, " + list.length);
  // careers here that the account hasn't got, or has an older copy of: up they go
  const x = slots(); for (const m of x.list) { const c = list.find((q) => q.slot === m.id); if (!c || (m.saved || 0) > ((c.meta && c.meta.saved) || 0) + 1000) { L("cloud: load " + m.id); const s = loadSlot(m.id); L("cloud: put " + m.id); if (s) SIGN.cloudPut(m.id, meta(m.id, s), s).then((ok) => { L("cloud: put done " + ok); if (ok) { const y = slots(), e = y.list.find((q) => q.id === m.id); if (e) { e.cloud = e.saved; putSlots(y); } } }); } }
  if (!$("cstart").hidden) drawStart(true);
}
if (SIGN) SIGN.onChange(() => { START.cloud = null; if (!$("cstart").hidden) drawStart(); });
function drawStart(fromCloud) {
  if (!fromCloud) startCloud();
  const x = slots(), el = $("cstart"), cl = START.cloud || [], full = x.list.length >= MAXS;
  // this device's careers, with the account's: one it hasn't got here, or a newer copy of one it has
  const rows = x.list.map((m) => { const c = cl.find((q) => q.slot === m.id), newer = c && ((c.meta && c.meta.saved) || 0) > (m.saved || 0) + 1000; return Object.assign({}, newer ? c.meta : m, { id: m.id, newer, inAcct: !!c }); });
  for (const c of cl) if (!x.list.some((m) => m.id === c.slot)) rows.push(Object.assign({}, c.meta, { id: c.slot, remote: true, inAcct: true }));
  const card = (m) => `<div class="cs-card ${m.id === x.cur ? "last" : ""} ${m.remote ? "remote" : ""}">${m.colours && window.SilksPaint && SilksPaint.valid(m.colours) ? `<img class="cs-silk" src="${iconOf(m.colours, 96)}" alt="">` : `<span class="cs-silk none"></span>`}
      <span class="t"><b>${esc(m.stable || "Your stable")}</b><i>Season ${m.yr || 1} · ${m.day ? C.fmtDay(m.day, m.yr) : ""} · ${money(m.cash || 0)} · ${m.horses} horse${m.horses === 1 ? "" : "s"}</i><small>Saved ${ago(m.saved)}${m.remote ? " · in your account" : m.newer ? " · a newer copy in your account" : m.inAcct ? " · in your account too" : ""}</small></span>
      <span class="b"><button class="btn" type="button" data-act="startGo" data-id="${m.id}" ${m.remote ? 'data-remote="1"' : ""} ${m.newer ? 'data-newer="1"' : ""}>${m.id === x.cur ? "Continue" : "Play"}</button><button class="btn line sm" type="button" data-act="startDel" data-id="${m.id}">Delete</button></span></div>`;
  el.innerHTML = `<div class="cs-in"><a class="cs-home" href="index.html?home">${BACK}Thoroughbred · Career or Daily Challenge</a>
      <div class="cs-k">Newmarket · season after season</div><h1 class="cs-t"><span>Thoroughbred</span><b>Career <em class="beta">Beta</em></b></h1>
      ${CRASH ? `<p class="cs-crash"><b>The game closed unexpectedly last time.</b> Your career is saved: pick it up below.${/^watch/.test(CRASH.what) ? " The 3D race view is off on this device for now: races show as the quick 2D version, and you can turn 3D back on from race day." : ""}<br><small>Last step: ${esc(CRASH.what)}</small></p>` : ""}
      <p class="cs-lede">Buy, breed and race your own string, from a few boxes in Newmarket to the biggest yard in the land. It saves as you go.</p>
      <div class="cs-acct">${SIGN ? SIGN.chip() : ""}</div>
      ${rows.length ? `<div class="cs-h">Your careers</div><div class="cs-list">${rows.map(card).join("")}</div>` : ""}
      ${START.pick && !full ? `<div class="cs-h">How do you want to start?</div><div class="cs-kinds">${Object.entries(C.STARTS).map(([k, x]) => `<button class="cs-kind" type="button" data-act="startKind" data-k="${k}"><b>${esc(x.n)}</b><span>${esc(x.w)}</span><i>${money(x.cash)} · ${x.two ? "2 horses" : "1 horse"}${x.mares ? ` · ${x.mares} mare${x.mares > 1 ? "s" : ""} in foal` : " · no mares"}${x.yearling ? " · a yearling" : ""}</i></button>`).join("")}</div>
      <div class="cs-go"><button class="btn line" type="button" data-act="startBack">Back</button></div>`
      : `<div class="cs-go"><button class="btn gold" type="button" data-act="startNew" ${full ? "disabled" : ""}>Start a new career</button>${full ? `<p>${MAXS} careers saved: delete one to start another.</p>` : x.list.length ? "" : `<p>Every yard starts with a gift from your first owner, an honest old handicapper. Then choose: a racing yard, a balanced start, or a breeding stud.</p>`}</div>`}
      <p class="names-note">Thoroughbred is a free game made for fun: we make no money from it. Some stallions, mares and jockeys carry the names of real horses and riders. If you would like a name removed, email us at <a href="mailto:Thoroughbredracinggame@gmail.com">Thoroughbredracinggame@gmail.com</a>.</p></div>`;
  el.hidden = false; document.body.classList.add("starting");
}
function startCareer(id, kind) {
  if (id) { const s = loadSlot(id); if (!s) { toast("That save couldn't be opened.", true); return; } S = s; CUR = id; }
  else { if (slots().list.length >= MAXS) return; S = C.newGame((Date.now() % 2147483647) | 0, null, kind); CUR = "c" + Date.now().toString(36); }
  Object.assign(UI, { sheet: null, horse: null, lot: null, picker: null, calWeek: S.week, meet: {}, report: null, rd: null, tab: {}, planK: null, routeLook: null, cm: null });
  if (S.rd) { UI.rd = { stage: "card" }; UI.sheet = "raceday"; }           // a career left in the middle of race day picks it up at the same race
  $("cstart").hidden = true; document.body.classList.remove("starting"); save(); render();
  try { sessionStorage.setItem("tb-career-live", CUR); } catch (e) {}   // (a reload, on a phone short of memory, comes straight back here)
  if (!S.colours && !S.rd) ACT.colours({ first: 1 });   // a career with no colours yet starts by choosing them
}
// (owner, 24 Nov: "the game crashes me out a lot, having to refresh back to the main menu"): a phone short of memory
// reloads the page; the career that was open comes straight back, at the same moment, not the start screen
{ let live = null; try { live = sessionStorage.getItem("tb-career-live"); } catch (e) {}
  render(); if (live && !CRASH && loadSlot(live)) startCareer(live); else drawStart(); }
addEventListener("engine-ready", () => { if (window.TBLOG) TBLOG("engine ready"); render(); });   // the chances allow for the engine's luck once it has loaded
window.CAREER_UI = { get S() { return S; }, UI, open, close, render, ACT };
})();
