// =====================================================================================================================
// Thoroughbred: the flow pieces from the owner's phone and iPad review (15 Nov 2026).
// Owner: "the horses in your stable are at the moment super confusing so they need tidying up so it's either collapsible
// or something. Once entered they should be out the way. You should be able to develop at all stages.. see your team
// members at all stages as well.. I also need key pop ups of key headlines at each stage."
//   - horse rows: one tidy line per horse that opens up for its details; entered horses folded away at the foot
//   - your team: a Team button in the bar opens your cards from anywhere
//   - key headlines: the first time a step's place is opened in a game, its key points pop up (the "i" in the sheet's
//     header brings them back)
// Loaded after js/ui.js (it uses UI, render, phase and the screens' pieces from js/ui-parts.js and js/ui-team.js).
// =====================================================================================================================

/* ================= Horse rows: tidy, collapsible, entered horses out of the way ================= */
UI.hx = {};            // which horses are opened up
UI.showEnt = false;    // the entered horses' group, folded away until asked for
// developing is open at every stage until race week (at the races the training is over)
const canDev = h => h.age < 4 && S.step <= 3 && !atAscot();
function hrow(h, race, canAct, opts = {}) {
  const now = ratingAt(h, h.age), here = !!race && S.entries[race.id] === h.id, inRace = race ? clashFor(h, race) : null, runs = runsOf(h);
  const open = !!UI.hx[h.id];
  let verdict = "", act = "", cant = false;
  if (race) {
    const why = whyNot(h, race), c = why ? null : check(h, race);
    if (why || !c.ok) { cant = true; verdict = `<span class="hr-v no">${esc2(why || c.why)}</span>`; }
    else verdict = `<span class="hr-v">${rkChip(c)}<small>${rankText(c)}${c.steps ? ` · ${tripCost(h, race, c)}` : ""}${c.ground ? ` · ${c.ground > 0 ? "+" : "−"}${Math.abs(c.ground)} going` : ""}${teamNote(c)}</small></span>`;
    if (canAct) act = here ? `<button class="tb-btn ghost sm" data-unpick="${race.id}">Take out</button>`
      : !cant ? `<button class="tb-btn sm" data-pick="${h.id}" data-race="${race.id}">${inRace ? "Move here" : "Enter"}</button>` : "";
    // too young for this race: develop it from right here, then enter it
    if (!act && canDev(h) && h.age < race.ages[0]) act = `<button class="tb-btn ghost sm" data-develop="${h.id}">Develop to ${h.age + 1}YO</button>`;
  }
  const T = S.targets || {}, targets = RACES.filter(r => T[r.id] === h.id);
  const tags = [];
  if (here) tags.push(`<span class="hr-tag here">Your runner here</span>`);
  (race ? (inRace ? [inRace] : []) : runs).forEach(r => tags.push(`<span class="hr-tag in">Entered: ${raceTag(r)}</span>`));
  if (!here && !runs.length) targets.forEach(r => tags.push(`<span class="hr-tag tg" title="Flagged in your race planner">⚑ ${raceTag(r)}</span>`));
  if (opts.train && typeof jobsOn === "function" && teamOn()) jobsOn(h).forEach(j => tags.push(`<span class="hr-tag jb">${JOB_INFO[j.k].name}</span>`));
  const dev = canDev(h) ? `<button class="tb-btn ghost sm" data-develop="${h.id}" title="Develop to ${h.age + 1}: its rating and best trip change, and there's no going back">Develop to ${h.age + 1}YO</button>` : "";
  const today = race && goingKnown() ? CARD.going[race.day] : null;
  return `<article class="hr ${open ? "open" : ""} ${here ? "here" : ""} ${cant ? "cant" : ""}" ${opts.plan ? `data-plandrop="${h.id}"` : ""}>
    <div class="hr-top"><button class="hr-tog" type="button" data-hx="${h.id}" aria-expanded="${open}" aria-label="${esc2(h.name)}: ${open ? "hide" : "show"} details">
      <img class="hr-por" src="img/p${String(h.portrait || 1).padStart(2, "0")}.webp" alt="">
      <span class="hr-id"><b class="hr-nm">${esc2(h.name)}</b>
        <small><i class="hr-sx ${h.sex}">${h.sex === "F" ? "♀" : "♂"}</i>${h.age}YO · ${tripText(tripAt(h, h.age))}${h.style ? `<span class="hr-st"> · ${styleTag(h)}</span>` : ""}</small></span>
      <span class="hr-rt"><b>${now}</b><small>Rating</small></span>
      <span class="hr-chev" aria-hidden="true"></span>
    </button>${!race && dev ? `<button class="hr-dev" type="button" data-develop="${h.id}" title="Develop to ${h.age + 1}: its rating and best trip change, and there's no going back"><b>Develop</b><small>to ${h.age + 1}YO</small></button>` : ""}</div>
    ${verdict || tags.length || act ? `<div class="hr-line">${verdict}<span class="hr-tags">${tags.join("")}</span><span class="hr-acts">${act}</span></div>` : ""}
    ${open ? `<div class="hr-more">
      <div class="hr-facts"><div class="hc2-track">${[2, 3, 4].map(a => `<span class="${a < h.age ? "past" : a === h.age ? "now" : ""} ${a === h.peakAge ? "pk" : ""}">${a}YO</span>`).join("")}</div>
        <em>Projected peak ${h.peakAge}YO</em><span class="hr-by">by ${esc2(h.sire)} out of ${esc2(h.dam)}</span></div>
      <div class="hc2-prof">${profileHTML(h, race)}</div>
      <div class="hk-ground" aria-label="Going it likes">${GROUND_ORDER.map(g => `<span class="${h.grounds.includes(g) ? "on g-" + g : ""} ${g === today ? "today" : ""}">${g}</span>`).join("")}</div>
      ${race ? entryNote(h, race, inRace, here) : ""}
      ${opts.plan ? targetBox(h, race) : ""}
      ${opts.train ? jobStrip(h) : ""}
      <div class="hr-acts2">${race && !act.includes("data-develop") ? dev : ""}<button class="tb-btn ghost sm" data-card="${h.id}">See its card</button></div>
    </div>` : ""}
  </article>`;
}
// The list: colts, then fillies; youngest first, best first; in a race, your runner leads. Horses already entered (in a
// race that rules this one out, or anywhere when there's no race) are folded away at the foot.
function horseRows(list, race, canAct, opts = {}) {
  const taken = h => race ? !!clashFor(h, race) && S.entries[race.id] !== h.id : runsOf(h).length > 0;
  const free = list.filter(h => !taken(h)), rest = list.filter(taken);
  const score = h => { if (!race) return ratingAt(h, h.age); const c = whyNot(h, race) ? null : check(h, race); return c && c.ok ? 1000 + c.day : ratingAt(h, h.age) - 1000; };
  const order = a => a.slice().sort((x, y) => (race ? (S.entries[race.id] === y.id) - (S.entries[race.id] === x.id) || score(y) - score(x) : x.age - y.age || score(y) - score(x)) || x.name.localeCompare(y.name));
  const group = (hs) => {
    if (race) return `<div class="hr-list">${order(hs).map(h => hrow(h, race, canAct, opts)).join("")}</div>`;
    return ["C", "F"].map(sx => { const g = hs.filter(h => h.sex === sx); return g.length ? `<h3 class="hr-h">${sx === "C" ? "♂ Colts" : "♀ Fillies"}<span>${g.length}</span></h3><div class="hr-list">${order(g).map(h => hrow(h, race, canAct, opts)).join("")}</div>` : ""; }).join("");
  };
  const anyOpen = list.some(h => UI.hx[h.id]);
  return `<div class="hr-wrap">
    <div class="hr-tools"><span>${race ? `${free.filter(h => { const c = whyNot(h, race) ? null : check(h, race); return c && c.ok; }).length} of your horses can run in this race` : `Tap a horse for its details${list.some(canDev) ? " and to develop it" : ""}`}</span>${anyOpen ? `<button type="button" class="hr-fold" data-hxall="0">Close all</button>` : ""}</div>
    ${free.length ? group(free) : `<p class="tb-empty">${rest.length ? "Every horse is entered." : "No horses yet."}</p>`}
    ${rest.length ? `<div class="hr-ent ${UI.showEnt ? "on" : ""}"><button type="button" class="hr-entbtn" data-showent="1" aria-expanded="${UI.showEnt}"><b>${race ? "Entered in another race" : "Entered"}</b><span>${rest.length}</span><em>${UI.showEnt ? "Hide" : "Show"}</em></button>
      ${UI.showEnt ? `<div class="hr-list">${order(rest).map(h => hrow(h, race, canAct, opts)).join("")}</div>` : ""}</div>` : ""}
  </div>`;
}

/* ================= Your team, from anywhere ================= */
function teamStatus(c) {
  try {
    if (c.role === "Trainer") { const t = jobsTotal(); return t ? `${jobsLeft()} of ${t} job${t === 1 ? "" : "s"} left` : "Working on every horse"; }
    if (c.role === "Jockey") { const n = ridesOf(c.code).length; return `Booked for ${n} of ${JOCKEY_RIDES[c.tier]} rides${n ? ": " + ridesOf(c.code).map(shortRace).join(", ") : ""}`; }
    switch (c.kind) {
      case "elite": return handOn() ? `${upgradesLeft()} upgrade${upgradesLeft() === 1 ? "" : "s"} left` : "";
      case "stallion": return ownedStallion() ? `Your stallion: ${ownedStallion()} · ${ownedFreeLeft()} free nomination${ownedFreeLeft() === 1 ? "" : "s"} left` : "Choose your stallion at the National Stud";
      case "pedigree": if (PEDIGREE_LOOKS[c.tier] >= 99) return "Knows every unproven stallion"; return `${pedigreeLeft()} question${pedigreeLeft() === 1 ? "" : "s"} left`;
      case "vet": return `${vetLeft()} report${vetLeft() === 1 ? "" : "s"} left`;
      case "private": return S.team.used.private ? "Used" : "Not used yet";
      case "scout": return scoutState().briefed ? `Briefed for ${scoutRaces().length} race${scoutRaces().length === 1 ? "" : "s"}` : "Brief him at Tattersalls";
    }
  } catch (e) {}
  return "";
}
function openTeamPop() {
  const mine = teamCards();
  const body = !mine.length
    ? `<p class="kp-p">Your team is drafted at the Jockey Club before the stud opens: an owner, a trainer and a jockey, from six points.</p>`
    : TEAM_ROLES.map(role => { const cs = mine.filter(c => c.role === role); return cs.length ? `<h3 class="kp-h ${ROLE_CLS[role]}">${role}${cs.length > 1 ? "s" : ""}</h3>
        <div class="kp-cards">${cs.map(c => { const st = teamOn() ? teamStatus(c) : ""; return tcard(c, { cls: "sm", extra: st ? `<p class="tc-do">${esc2(st)}</p>` : "" }); }).join("")}</div>` : ""; }).join("");
  kpShow(`<div class="kp-k">${teamOn() ? `${teamPoints()} of ${TEAM_POINTS} points` : "Being drafted"}</div><h2 id="kpT">Your team</h2>${body}
    <div class="kp-b"><button class="tb-btn" type="button" data-kpok="1">Close</button></div>`, "wide");
}

/* ================= Key headlines: a pop-up for each step ================= */
const TIPS_OFF = "tb-tips-off";
const tipsOff = () => { try { return localStorage.getItem(TIPS_OFF) === "1"; } catch (e) { return false; } };
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + "s")}`;
const HEADLINES = {
  team: () => ({ place: "jockey", t: "Draft your team", pts: [
    `You have <b>${TEAM_POINTS} points</b>: a Gold card costs 3, Silver 2 and Bronze 1.`,
    "You need at least one <b>owner</b>, one <b>trainer</b> and one <b>jockey</b>. Tap a deck to turn over its top card.",
    "Owners help at the stud and the sales, trainers at Warren Hill, jockeys in the races you book them for.",
    "The <b>Team</b> button at the top shows your cards at any time."] }),
  breed: () => ({ place: "stud", t: "Breed your foals", pts: [
    `You have <b>${money(S.budget)}</b> to build a stable for ${plural(RACES.length, "race")}: room for ${STABLE_CAP} horses.`,
    handOn() ? `Your ${handSize().hi + handSize().mid + handSize().lo} mares are dealt to you from the Weatherbys decks. <b>Tap a mare</b>, then tap a stallion and press <b>Breed</b>.` : `Buy mares at the mares sale, then tap a mare, tap a stallion and press <b>Breed</b>.`,
    "An outcross (a different sire line) adds 1 to 3 to the foal's rating. The same line can take up to 4 off.",
    `Keep money back for Tattersalls: Book 1 lots start at ${money(RESERVES[BOOKS[0].min])}. Once you leave for the sales, the stud is closed.`] }),
  sales: () => ({ place: "tatts", t: "The Yearling Sales", pts: [
    "The lots are yearlings out of the mares nobody bred, each by a stallion drawn at random.",
    "You see the pedigree and whether it's a colt or a filly, but not the yearling itself, until it's knocked down to you.",
    "Bring a lot into the ring and bid against the rival buyers: when the count runs out, the hammer falls.",
    `You have <b>${money(S.budget)}</b> left. This is the last chance to buy before the races.`] }),
  gallops: () => ({ place: "warren", t: "Into training", pts: [
    "Every horse arrives as a 2-year-old. <b>Develop</b> one to 3 or 4 and its rating and best trip change: you only see how once it's done, and there's no going back.",
    "A horse can only run in races for its age, so check the ages on the programme.",
    trainerCards().length && jobsTotal() ? `Your trainer has <b>${plural(jobsLeft(), "job")}</b>: open a horse to give it trip work, settling, ground work or a tune-up.` : "",
    "You can develop horses from <b>Your Stables</b> at any time before race week."].filter(Boolean) }),
  entries: () => ({ place: "jockey", t: "Make your entries", pts: [
    `${W.entryRule}. Pick a race at the top, then enter a horse from the list below it.`,
    "Each horse shows its rating for that race and where that puts it in the field. Each step from its best trip costs 5.",
    jockeyCards().length ? "Book your jockeys for the races they suit. Any rides you leave are booked for you when you go." : "",
    "<b>Fill empty races</b> picks the best free horse for every race still without a runner."].filter(Boolean) }),
  week: () => ({ place: "races", t: W.weekTitle || "Race week", pts: [
    "The going is declared for each day: a horse that likes the ground runs better.",
    "<b>Watch in 3D</b>, or <b>Sim</b> for the result straight away. Both run the very same race.",
    "The pace forecast: lots of front-runners make a fast race that suits horses held up; none makes it slow and tactical.",
    "You can change your entries until the first race is run."] }),
};
function headlineFor(ph) { const f = HEADLINES[ph]; return f ? f() : null; }
// the step's key points, if this sheet is the step's place
function sheetHeadline() { const ph = phase(), H = headlineFor(ph); return H && UI.sheet === H.place && (H.place !== "races" || atAscot()) ? H : null; }
function showHeadline(force) {
  const ph = phase(), H = sheetHeadline(); if (!H) return;
  S.seenTips = S.seenTips || {};
  if (!force && (S.seenTips[ph] || tipsOff() || (typeof tourActive === "function" && tourActive()))) return;
  S.seenTips[ph] = 1; save();
  // (owner, 26 Nov: "not over infoing them": the key points only; the longer explanations sit behind "Tell me more")
  const ch = CHAPTERS[ph] || { step: 5 }, G = PHASE_GUIDE[ph];
  // (each step: its key points, then what's on the screen and how it works; the stud's outcross point is in its guide)
  const pts = ph === "breed" ? H.pts.filter(p => !/outcross/i.test(p)) : H.pts;
  kpShow(`<div class="kp-k">Step ${ch.step} of 5 · ${esc2(SHEET_TITLE[H.place] || "")}</div><h2 id="kpT">${esc2(H.t)}</h2>
    <ol class="kp-l">${pts.map(p => `<li>${p}</li>`).join("")}</ol>${G ? `<details class="gd-more"><summary>Tell me more</summary>${G()}</details>` : ""}
    <div class="kp-b"><button class="tb-btn" type="button" data-kpok="1">Got it <span aria-hidden="true">›</span></button></div>
    <label class="kp-off"><input type="checkbox" data-kpoff="1" ${tipsOff() ? "checked" : ""}><span>Turn off instructions (the <b>i</b> at the top still shows them)</span></label>`);
}
/* ================= Guides: what the races mean, and how mares and stallions work ================= */
// (owner, 25 Nov: "ensure in the jockey club races unveiling there is a pop up with clear descriptions of what the races
// mean what horses qualify etc" and "we need to ensure all the instructions are really clear.. for example we need to
// explain mares.. and stallions and what the cards mean"). Each comes up once by itself (after the draw; as the stud
// opens) and again from its own button.
const gdItem = (what, text) => `<div class="gd-i"><dt>${what}</dt><dd>${text}</dd></div>`;
const gdNo = html => html.replace(/\sdata-(mare|stallion|race|card|ropen|pick)="[^"]*"/g, "");
function raceGuideHTML() {
  const r = RACES.find(x => x.grade === "Group 1") || RACES[0];
  const sexes = [...new Set(RACES.map(x => x.sex || "O"))];
  return `<div class="gd-card" inert aria-hidden="true">${r ? gdNo(raceFace(r)) : ""}</div>
    <dl class="gdl">
      ${gdItem("The grade", `How good the race is. <b>Group 1</b> is the top, then <b>Group 2</b>, <b>Group 3</b> and <b>Listed</b>. A <b>handicap</b> is only for horses rated ${HCAP_MAX} or less, so a top horse can't run in one.`)}
      ${gdItem("The trip", `The race's distance, shown on the bar among every distance in the game, from 5f sprints to staying races of ${isBeginner() ? "16f" : "2 miles"} and more${isBeginner() ? " (a mile is 8f)" : ""}. Each horse has a best trip: every step away from it costs 5 from its rating, and more than 3 steps away it can't run.`)}
      ${gdItem("The age", `<b>2YO</b> races are for 2-year-olds, <b>3YO</b> for 3-year-olds, <b>4YO+</b> for horses of 4 and older. Every horse you breed or buy is a 2-year-old: develop it to 3 or 4 before entries to run in the older races. Developing changes its rating and its best trip.`)}
      ${gdItem("Who can run", `${sexes.includes("O") ? "<b>Open</b> (colts and fillies): any horse. " : ""}<b>Colts</b>: colts only. <b>Fillies</b>: fillies only; <b>F &amp; M</b>: fillies and mares (females of any age the race takes).`)}
      ${gdItem("The rating it needs", `Every race has a minimum rating to run, shown on the race planner (such as <b>105+</b>). The higher your horse's rating on the day, the better its chance against the field.`)}
      ${gdItem("The prize", `What the winner gets. Prize money is its own pot, apart from your budget: it's your score.`)}
      ${gdItem("Runs", `<b>${W.entryRule}.</b>`)}
    </dl>`;
}
function studGuideHTML() {
  const mn = (S.hand && S.hand[0]) || (S.usedMares && S.usedMares[0]);
  const st = STALLIONS.map(x => stallion(x.name)).find(x => x.unproven) || stallion(STALLIONS[0].name);
  const cards = `${mn ? gdNo(mareCard(mn)) : ""}${st ? gdNo(stallionCard(st)) : ""}`;
  return `${cards ? `<div class="gd-cards" inert aria-hidden="true">${cards}</div>` : ""}
    <h3 class="gd-h">On every card</h3>
    <dl class="gdl">
      ${gdItem("Stars", `<b>M</b> is a mare, <b>S</b> a stallion. The stars are ability, from 1 to 5. The better both parents, the better the foal. Mares come from three Weatherbys decks: ${PILES.map(p => `<b>${p.name}</b> (${p.stars.join(" or ")} star${p.stars.length > 1 || p.stars[0] > 1 ? "s" : ""})`).join(", ")}.`)}
      ${gdItem("The trip", isBeginner() ? `The distance the horse is best at, and under it the range it can run (in furlongs: a mile is 8f). A foal's best trip comes from both parents'.` : `The distance the horse is best at, with the shortest and longest it can run either side. A foal's best trip comes from both parents'.`)}
      ${gdItem("Peaks", `The age the line is at its best: <b>2YO</b> types are quick to come to hand, <b>4YO</b> types keep improving. A foal peaks around the parents' average.`)}
      ${gdItem("Line | family", `The sire line and the family (such as <b>${(st && st.sireLine) || "S-Line"} | ${(st && st.sireCode) || "CH"}</b>). An <b>outcross</b>, a stallion from a different line to the mare, adds 1 to 3 to the foal's rating. The <b>same line</b> can take up to 4 off, and the <b>same family</b> up to 7.`)}
      ${gdItem("The going", `The ground the horse likes, from Heavy to Quick. A foal takes after its parents, and a horse runs better on going it likes.`)}
    </dl>
    <h3 class="gd-h">On a stallion's card</h3>
    <dl class="gdl">
      ${gdItem("The fee", `What it costs to send a mare to him, paid from your budget.`)}
      ${gdItem("Unproven", `A young stallion's stars are a guess: he may really be a star better or worse than he looks.`)}
    </dl>
    <h3 class="gd-h">Who can go to whom</h3>
    <dl class="gdl">
      ${gdItem("Stars", `A mare can be at most one star above her stallion, and a stallion at most three above her. Stallions that can't cover the mare you picked are greyed out, with the reason.`)}
      ${gdItem("The foal", `Breed a mare and her foal is yours: a 2-year-old for this season, with a rating, a best trip and the going it likes. You see them as it's born.`)}
    </dl>`;
}
// The other steps' guides (owner, 26 Nov: "please make sure all the instructions are pop ups and super clear in terms of
// giving people the information they need particularly in beginner mode"): each step's key points, then what's on the
// screen and how it works. They come up by themselves the first time at each step (with the key points) and from the
// "i" at the top of the page at any time.
const runsLine = () => MEETING.runsPerMeeting ? "a good horse can run in more than one of your races, once at each meeting" : `each horse runs only once at ${W.where}, so you need a different horse for every race`;
function salesGuideHTML() {
  const need = RACES.length, have = S.stable.length;
  return `<h3 class="gd-h">What a lot shows</h3><dl class="gdl">
      ${gdItem("Lot and sex", `Its number in the catalogue, and whether it's a <b>colt</b> or a <b>filly</b>. Some races are for colts or fillies only.`)}
      ${gdItem("S and M", `Its <b>sire</b> (S, the stallion) and its <b>dam</b> (M, the mare), with their stars, best trips and peak ages: the same as the cards at the stud. Better parents make a better yearling.`)}
      ${gdItem("The match", `<b>Outcross</b> (different sire lines) breeds best, <b>same line</b> a little worse, <b>same family</b> worst.`)}
      ${gdItem("Reserve and guide", `The <b>reserve</b> is the lowest it can sell for; the <b>guide</b> is what it should fetch.`)}
    </dl>
    <h3 class="gd-h">The Books</h3><dl class="gdl">
      ${BOOKS.map(b => gdItem(b.name, `${b.note}: ${b.n === 1 ? "the lots with the most stars between sire and dam, and the dearest" : b.n === 2 ? "useful pedigrees at middling prices" : "the cheapest lots, the fewest stars"}.`)).join("")}
    </dl>
    <h3 class="gd-h">Bidding</h3><dl class="gdl">
      ${gdItem("Into the ring", `Tap <b>Bring into the ring</b> on a lot. Five rival buyers sit round the ring.`)}
      ${gdItem("Bid", `Tap <b>Bid</b> to offer the next price. Every bid starts the clock again; when it runs out, the last bid wins and the hammer falls.`)}
      ${gdItem("Bid for me", `Set a limit and the game bids for you, up to it. <b>Leave the ring</b> to let a lot go.`)}
      ${gdItem("What you get", `You only see the yearling itself (its rating, best trip and going) once it's yours. It joins your string as a 2-year-old.`)}
    </dl>
    <h3 class="gd-h">How many horses</h3><dl class="gdl">
      ${gdItem("Your races", `You have <b>${need} race${need === 1 ? "" : "s"}</b> and <b>${have} horse${have === 1 ? "" : "s"}</b> so far. One horse per race, and ${runsLine()}. Your stable holds ${STABLE_CAP}.`)}
      ${gdItem("Check first", `The <b>race planner</b> shows which races your horses could run and which still need one. This is your last chance to buy: once you leave Tattersalls you can't come back.`)}
    </dl>`;
}
function gallopsGuideHTML() {
  return `<dl class="gdl">
      ${gdItem("Age", `A horse can only run in races for its age: <b>2YO</b> races for 2-year-olds, <b>3YO</b> for 3-year-olds, <b>4YO+</b> for 4 and older. Every horse starts as a 2-year-old.`)}
      ${gdItem("Develop", `<b>Develop</b> a horse to 3 or 4 to run in the older races. Its rating and best trip change as it grows up: most get better until their peak age, and some go further or shorter. You only see how once it's done, and it can't be undone.`)}
      ${gdItem("Peak", `Each horse's card says the age it peaks at. A horse that peaks at 2 is at its best now; one that peaks at 4 keeps improving.`)}
      ${gdItem("Plan it", `A horse's <b>options</b> show every race it could run at each age, with stars for its chance. Flag the ones you like: they go to your race planner, and you can develop a horse there too.`)}
      ${teamOn() && trainerCards().length ? gdItem("Your trainer", `His jobs change a horse for good: a step longer or shorter in trip, settling a keen horse, handling another going, or a tune-up for one race.`) : ""}
    </dl>`;
}
function entriesGuideHTML() {
  return `<dl class="gdl">
      ${gdItem("Enter", `Pick a race, then a horse for it. <b>${W.entryRule}.</b>`)}
      ${gdItem("Its rating here", `The number by each horse is its rating <b>in that race</b>: its rating, less 5 for each step away from its best trip.`)}
      ${gdItem("Where it ranks", `"2nd of 14 on ratings" is where that rating puts it in the field. The top-rated horse doesn't always win, but it's the best guide you have.`)}
      ${gdItem("Stars", `<b>3 stars</b> a strong chance, <b>2</b> a good one, <b>1</b> an outside chance.`)}
      ${gdItem("The going", `Not known until race week. Then a horse gets up to <b>+5</b> on ground it likes, and down to <b>−10</b> on ground it doesn't.`)}
      ${gdItem("Fill empty races", `Puts your best free horse into every race still without a runner.`)}
      ${teamOn() && jockeyCards().length ? gdItem("Your jockeys", `Book them for the races they suit; any rides you leave are booked for you when you go.`) : ""}
    </dl>`;
}
function weekGuideHTML() {
  return `<dl class="gdl">
      ${gdItem("The going", `Declared for each day, from Heavy to Quick. A horse that likes it runs better; one that doesn't, worse.`)}
      ${gdItem("Running styles", `<b>Front-runners</b> go to the front, <b>prominent</b> horses sit just behind, <b>midfield</b> in the pack and <b>hold-up</b> horses at the back, saving their run.`)}
      ${gdItem("The pace", `Lots of front-runners make a fast race, which suits the horses held up. None makes it slow, which suits the ones up front.`)}
      ${gdItem("Watch or sim", `<b>Watch</b> a race in 3D, or <b>Sim</b> it for the result at once. Both are the very same race.`)}
      ${gdItem("Changes", `You can change your entries until the first race is run.`)}
      ${gdItem("Prize money", `Every place in the first few wins prize money. It's your score, and it doesn't come out of your budget.`)}
    </dl>`;
}
function resultGuideHTML() {
  return `<dl class="gdl">
      ${gdItem("Your score", `The prize money your horses won. What you spent doesn't count against it.`)}
      ${gdItem("Titles", `It climbs a ladder of titles, from ${TITLES[TITLES.length - 1].name} to <b>${TITLES[0].name}</b>${isFive() ? " (half the old amounts: five races, half the money)" : ""}. Your titles and winners hang in Palace House.`)}
      ${gdItem("The leaderboard", `Today's card is the same five races for everyone, and your first finish goes on the day's board. A random game goes on the best-ever board.`)}
      ${gdItem("Again", `Start a new season from the cover any time: a random game as often as you like, and a new daily card at midnight.`)}
    </dl>`;
}
const PHASE_GUIDE = { breed: studGuideHTML, sales: salesGuideHTML, gallops: gallopsGuideHTML, entries: entriesGuideHTML, week: weekGuideHTML, standings: resultGuideHTML };
function showGuide(which, pts) {
  const races = which === "races";
  kpShow(`<div class="kp-k">${races ? `The Jockey Club · ${W.where}` : "The National Stud"}</div><h2 id="kpT">${races ? "What the races mean" : "Mares, stallions and their cards"}</h2>
    ${pts && pts.length ? `<ol class="kp-l">${pts.map(p => `<li>${p}</li>`).join("")}</ol>` : ""}
    ${races ? raceGuideHTML() : studGuideHTML()}
    <div class="kp-b"><button class="tb-btn" type="button" data-kpok="1">Got it <span aria-hidden="true">›</span></button></div>`, "gd-kp");
}
// once by itself: after the draw (racesDone), and as the stud first opens
function guideOnce(which, pts) {
  S.seenTips = S.seenTips || {}; const k = "guide-" + which;
  if (S.seenTips[k] || tipsOff() || (typeof tourActive === "function" && tourActive())) return false;
  S.seenTips[k] = 1; save(); showGuide(which, pts); return true;
}
function kpShow(html, cls) {
  kpClose();
  const el = document.createElement("div"); el.id = "kp"; el.className = "kp-wrap";
  el.innerHTML = `<div class="kp ${cls || ""}" role="dialog" aria-modal="true" aria-labelledby="kpT"><button class="kp-x" type="button" data-kpok="1" aria-label="Close">×</button>${html}</div>`;
  el.addEventListener("click", e => { if (e.target === el) kpClose(); });
  document.body.appendChild(el);
  const b = el.querySelector(".kp-b [data-kpok]"); if (b) setTimeout(() => b.focus({ preventScroll: true }), 50);
  if (b) requestAnimationFrame(() => mustRead(scrollerIn(el.querySelector(".kp"), el), b));
}
// Read it before you go on (owner, 15 Nov night: "people want to just skip on without scrolling so where you need people
// to read info make them scroll before they can press next"): the Next button of a panel that scrolls stays locked, saying
// "Scroll down to read on", until the panel has been scrolled to its foot. A panel that fits the screen isn't held up.
function mustRead(scroller, btn) {
  if (!scroller || !btn || btn.dataset.mustRead) return;
  btn.dataset.mustRead = "1";
  const label = btn.innerHTML;
  // (18 Nov: the locked button is never dead: a tap on it scrolls the panel on for you, rather than doing nothing)
  const done = () => { btn.classList.remove("must-read"); btn.removeAttribute("aria-disabled"); btn._mustRead = null; btn.innerHTML = label; scroller.removeEventListener("scroll", check); };
  const check = () => { if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 30) done(); };
  if (scroller.scrollHeight <= scroller.clientHeight + 30) return;
  btn.classList.add("must-read"); btn.setAttribute("aria-disabled", "true"); btn._mustRead = scroller; btn.innerHTML = `Scroll down to read on <span aria-hidden="true">↓</span>`;
  scroller.addEventListener("scroll", check, { passive: true });
}
addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".must-read"); if (!b || !b._mustRead) return;
  e.stopPropagation(); e.preventDefault();
  const sc = b._mustRead; sc.scrollTo({ top: Math.min(sc.scrollHeight, sc.scrollTop + sc.clientHeight * 0.85), behavior: still() ? "auto" : "smooth" });
}, true);
// the element that actually scrolls in a pop-up
const scrollerIn = (...els) => els.find(el => el && el.scrollHeight > el.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) || null;
function kpClose() { const el = document.getElementById("kp"); if (el) el.remove(); }
function paintInfo() { const b = document.getElementById("shInfo"); if (b) b.hidden = !sheetHeadline(); }

// the sheet opens: its step's headline the first time, and the "i" in the header
const _openSheet = openSheet;
openSheet = function (id, o) { _openSheet(id, o); paintInfo(); setTimeout(() => { if (UI.sheet === id && !document.querySelector(".foal-wrap, .tm-reveal, .auc")) showHeadline(); }, 450); };
// the draft's key points come up as the draw's cards are put away
const _closeDeal = closeDeal;
closeDeal = function () { _closeDeal(); setTimeout(() => { if (UI.sheet === "jockey" && phase() === "team") showHeadline(); }, 450); };
const _paintSheet = paintSheet;
paintSheet = function (first) { _paintSheet(first); paintInfo(); };

document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("button, input[data-kpoff]"); if (!t) return;
  const d = t.dataset;
  if (d.kpoff) { setInstr(!t.checked); return; }
  if (d.kpok) { kpClose(); return; }
  if (d.guide) { showGuide(d.guide); return; }
  if (d.teampop) { openTeamPop(); return; }
  if (d.stables) { if (atAscot()) return; if (UI.sheet !== "stables") { closeSheet({ quiet: true }); UI.tab.stables = "string"; openSheet("stables"); } return; }
  if (d.hx) { UI.hx[d.hx] = !UI.hx[d.hx]; render(); return; }
  if (d.hxall) { UI.hx = {}; render(); return; }
  if (d.showent) { UI.showEnt = !UI.showEnt; render(); return; }
  if (t.id === "shInfo") { showHeadline(true); return; }
  if (t.id === "unStallion") { S.selStallion = null; save(); render(); return; }
});
addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("kp")) kpClose(); });
const canDevAny = () => S.stable.some(canDev);

/* ================= Instructions: step by step, on or off ================= */
// (owner, 26–27 Nov: "its about guiding them through not just saying a load of text"; "it should be pop pop pop pop all
// the way through with a next button or a turn off instructions at the top or first page"; "a beginner should basically
// have everything explained in bitesize chunks")
// Instructions are on or off for this device ("tb-instr"; the switch is on the Daily Challenge page, at the top of the
// game and on every bubble). On, a Beginner game is explained as it goes: one bubble at a time pointing at the thing it's
// about, each with Next. Where a bubble asks for a tap, Next does it for you (the first time, as an example; never a
// choice that's yours, such as which stallion), except
// where it can't be undone (leaving the stud or the sales, going to the races): there Next only moves on. On, a Plus game
// has each step's short key points. Off, nothing pops up (the "i" at the top of a page still explains it).
const INSTR_KEY = "tb-instr";
function instrOn() { try { const v = localStorage.getItem(INSTR_KEY); if (v) return v !== "off"; return localStorage.getItem(TIPS_OFF) !== "1"; } catch (e) { return true; } }
function setInstr(on) {
  try { localStorage.setItem(INSTR_KEY, on ? "on" : "off"); localStorage.setItem(TIPS_OFF, on ? "0" : "1"); } catch (e) {}
  if (S) { if (on) { S.tour = S.tour || { on: true, done: {} }; S.tour.on = true; } save(); }
  if (!on) { tourHide(); kpClose(); }
  paintInstr();
}
function paintInstr() {
  const on = instrOn();
  const b = document.getElementById("instrBtn"); if (b) { b.setAttribute("aria-pressed", String(on)); b.querySelector("span").textContent = on ? "Help on" : "Help off"; }
  const m = document.getElementById("menuInstr");
  if (m) m.innerHTML = `<span class="mi-l">Instructions<small>${on ? "Step-by-step help as you play" : "No pop-ups: the i on each page still explains it"}</small></span><span class="mi-b" role="group" aria-label="Instructions"><button type="button" data-instr="on" aria-pressed="${on}">On</button><button type="button" data-instr="off" aria-pressed="${!on}">Off</button></span>`;
}
const tourActive = () => !!(S && S.play === "beginner" && instrOn() && S.tour && S.tour.on);
function tourStart() { if (S && instrOn()) { S.tour = { on: true, done: {} }; save(); } }
function tourEnd() { if (S && S.tour) { S.tour.on = false; save(); } tourHide(); }
const $q = sel => { const els = [...document.querySelectorAll(sel)]; return els.find(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden") || null; };
const $in = (root, sel) => root ? root.querySelector(sel) : null;
const onMap = () => !UI.sheet && !(typeof menuOpen !== "undefined" && menuOpen);
const drawn = () => phase() === "draw" && UI.sheet === "jockey" && D && D.phase === 2;
const firstCard = () => $q("#dealBody .dc.up, #dealBody .dc");
const studOpen = () => UI.sheet === "stud" && S.view !== "plan" && !S.foal && !document.querySelector(".mgrid .mflip-b");
const firstMare = () => $q(".mgrid [data-mare]");
const foalUp = () => !!S.foal && !!document.querySelector(".foal.compact");
const salesOpen = () => UI.sheet === "tatts" && S.view !== "plan" && !document.getElementById("auc") && S.step === 2;
const firstLot = () => $q(".lots .lot");
const auc = () => !!document.getElementById("auc");
const click = el => { if (el) el.click(); };
// each step: when it applies, what it points at, what it says; wait: done by itself once that's true (you did it);
// act: what Next does for you
const TOUR = [
  // ----- the map and the draw
  { id: "map-draw", when: () => phase() === "draw" && onMap(), at: () => $q("#cardGo"), wait: () => UI.sheet === "jockey", act: () => click($q("#cardGo")),
    text: () => `Welcome! Every season starts at the <b>Jockey Club</b>, where your races are drawn. Let's go in.` },
  { id: "d-cards", when: drawn, at: firstCard, text: () => `These are your <b>${RACES.length} races</b>, one a day. Win as many as you can.` },
  { id: "d-grade", when: drawn, at: () => $in(firstCard(), ".rcd-k"), text: () => `The top line says <b>how good the race is</b> (Group 1 is the best, a handicap the most open) and how far it is.` },
  { id: "d-trip", when: drawn, at: () => $in(firstCard(), ".rf-lad"), text: () => `The bar shows the <b>distance</b>: sprints on the left, long races on the right. A horse needs to suit it.` },
  { id: "d-age", when: drawn, at: () => $in(firstCard(), ".rcd-f > div"), text: () => `The <b>age</b> it's for: 2-year-olds, 3-year-olds, or 4 and older.` },
  { id: "d-sex", when: drawn, at: () => $in(firstCard(), ".rcd-sx"), text: () => `<b>Who can run</b>: Open is any horse; some races are only for colts, or only for fillies.` },
  { id: "d-prize", when: drawn, at: () => $in(firstCard(), ".rcd-p"), text: () => `The <b>winner's prize</b>. Prize money is your score.` },
  { id: "d-next", when: drawn, at: () => $q("#dealNext"), wait: () => phase() !== "draw" || !$q("#dealNext"), act: () => click($q("#dealNext")),
    text: () => `Now you need horses to win them. Next, the stud.` },
  // ----- the stud
  { id: "map-stud", when: () => phase() === "breed" && onMap(), at: () => $q("#cardGo"), wait: () => UI.sheet === "stud", act: () => click($q("#cardGo")),
    text: () => `The <b>National Stud</b>: you breed your foals here.` },
  { id: "s-mares", when: () => studOpen() && S.hand.length && !S.selMare && !S.usedMares.length, at: firstMare, text: () => `These are <b>your mares</b>, one from each of the three decks.` },
  { id: "s-stars", when: () => studOpen() && S.hand.length && !S.selMare && !S.usedMares.length, at: () => $in(firstMare(), ".pips"), text: () => `<b>Stars</b>: how good she is, from 1 to 5. Better parents breed better foals.` },
  { id: "s-trip", when: () => studOpen() && S.hand.length && !S.selMare && !S.usedMares.length, at: () => $in(firstMare(), ".hc-trip"), text: () => `Her <b>best distance</b>, and the range she can run. Her foals will take after her.` },
  { id: "s-peak", when: () => studOpen() && S.hand.length && !S.selMare && !S.usedMares.length, at: () => $in(firstMare(), ".hc-pk"), text: () => `<b>Peaks</b>: the age her foals are usually at their best.` },
  { id: "s-tap", when: () => studOpen() && S.hand.length && !S.selMare && !S.usedMares.length, at: firstMare, wait: () => !!S.selMare, act: () => click(firstMare()),
    text: () => `<b>Tap a mare</b> to choose her a stallion. (Next taps this one for you.)` },
  // (owner, 28 Nov: "I wouldn't sort of push people towards a specific match, just offer the process": the guide shows
  // how to choose a stallion, and the player chooses)
  { id: "s-stallions", when: () => UI.sheet === "stud" && S.selMare && !S.selStallion && !S.foal && !S.usedMares.length, at: () => $q(".filters") || $q("[data-stallion]"),
    text: () => `Now choose her a <b>stallion</b>. Filter them by distance here: a foal's best distance comes from both parents.` },
  { id: "s-allowed", when: () => UI.sheet === "stud" && S.selMare && !S.selStallion && !S.foal && !S.usedMares.length, at: () => $q("[data-stallion]:not([disabled])"),
    text: () => `She can go to any stallion that isn't greyed out: a mare can be at most one star above him. Better stars cost more.` },
  { id: "s-match", when: () => UI.sheet === "stud" && S.selMare && !S.selStallion && !S.foal && !S.usedMares.length, at: () => $in($q("[data-stallion]:not([disabled])"), ".ln"),
    text: () => `Each one says how well he matches her: an <b>outcross</b> (a different sire line) breeds best, the <b>same line</b> or <b>same family</b> worse.` },
  { id: "s-fee", when: () => UI.sheet === "stud" && S.selMare && !S.selStallion && !S.foal && !S.usedMares.length, at: () => $in($q("[data-stallion]:not([disabled])"), ".hc-fee"),
    text: () => `His <b>fee</b> comes out of your budget. Keep some back for the sales.` },
  { id: "s-choose", when: () => UI.sheet === "stud" && S.selMare && !S.selStallion && !S.foal && !S.usedMares.length, at: () => $q("[data-stallion]:not([disabled])"), wait: () => !!S.selStallion,
    text: () => `<b>Tap the stallion you want</b> for her.` },
  { id: "s-breed", when: () => UI.sheet === "stud" && S.selMare && S.selStallion && !S.foal && !S.usedMares.length, at: () => $q("#breedFoot") || $q("#breedBtn"), wait: () => !!S.foal || S.usedMares.length > 0, act: () => click($q("#breedFoot") || $q("#breedBtn")),
    text: () => `Happy with him? <b>Breed</b>. (Tap another stallion to change your mind.)` },
  // ----- the foal
  { id: "f-facts", when: foalUp, at: () => $q(".foal .fc-facts") || $q(".foal .cardbox"), text: () => `Your foal! Its <b>rating</b> (the higher the better), its best distance and the going it likes.` },
  { id: "f-card", when: foalUp, at: () => $q(".foal .cardbox"), text: () => `The bars on its card are its rating at each distance: the tallest is where it's best.` },
  { id: "f-opts", when: () => foalUp() && !!$q("#pnOpts .pn-row"), at: () => $q("#pnOpts .pn-row"), text: () => `The races it could run, at each age, best first. The <b>stars</b> show its chance.` },
  { id: "f-flag", when: () => foalUp() && !!$q("#pnOpts .pn-flag"), at: () => $q("#pnOpts .pn-flag"), wait: () => pnFoalFlags().length > 0,
    text: () => `<b>Flag</b> any race you'd like to plan your foal for. The choice is yours; you can change it later.` },
  { id: "f-keep", when: foalUp, at: () => { const k = $q("#keep"); return k && k.parentElement && k.parentElement.querySelectorAll("button").length > 1 ? k.parentElement : k; }, wait: () => !S.foal, act: () => click($q("#keep")),
    text: () => $q("[data-keepdev]") ? `<b>Keep your foal</b>: develop it now for its best race, or decide later. Next keeps it for now.` : `<b>Save your foal</b> to your string.` },
  { id: "p-back", when: () => UI.sheet === "stud" && S.view === "plan" && S.usedMares.length > 0 && S.hand.length > 0 && !S.foal, at: () => $q("#vjob"), wait: () => S.view !== "plan", act: () => click($q("#vjob")),
    text: () => `This is your <b>race planner</b>: your races, and the horses that could run them. Back to the stud for your next mare.` },
  { id: "s-yours", when: () => studOpen() && S.hand.length && S.usedMares.length > 0 && !S.selMare, at: () => firstMare(),
    text: () => `Now breed your other mare${S.hand.length === 1 ? "" : "s"} yourself: tap a mare, tap a stallion, then <b>Breed</b>. More stars cost more.` },
  { id: "s-done", when: () => UI.sheet === "stud" && !S.hand.length && !S.foal && S.step === 1 && !S.confirmSale, at: () => $q("#toSale"),
    text: () => `Every mare is covered. When you're ready, tap <b>On to Tattersalls</b> to buy more horses. You can't come back to the stud after.` },
  // ----- the sales
  { id: "map-tatts", when: () => phase() === "sales" && onMap(), at: () => $q("#cardGo"), wait: () => UI.sheet === "tatts", act: () => click($q("#cardGo")),
    text: () => `<b>Tattersalls</b>: the yearling sales, to buy more horses.` },
  { id: "t-books", when: salesOpen, at: () => $q(".books"), text: () => `The yearlings are sold in three <b>Books</b>: Book 1 has the best pedigrees, and the highest prices.` },
  { id: "t-ped", when: () => salesOpen() && !!firstLot(), at: () => $in(firstLot(), ".ped"), text: () => `Each lot shows its sire (<b>S</b>) and its dam (<b>M</b>), with their stars, as at the stud.` },
  { id: "t-line", when: () => salesOpen() && !!firstLot(), at: () => $in(firstLot(), ".line"), text: () => `How well they match: an <b>outcross</b> (different sire lines) breeds best.` },
  { id: "t-price", when: () => salesOpen() && !!firstLot(), at: () => $in(firstLot(), ".lot-foot"), text: () => `The <b>reserve</b> is the least it can sell for; the <b>guide</b> is what it should make.` },
  { id: "t-ring", when: () => salesOpen() && !!$q("[data-auction]:not([disabled])"), at: () => $q("[data-auction]:not([disabled])"), wait: auc, act: () => click($q("[data-auction]:not([disabled])")),
    text: () => `Bring a lot <b>into the ring</b> to bid for it.` },
  { id: "a-now", when: auc, at: () => $q(".auc-now"), text: () => `The <b>price now</b>, and who has bid it. Five rival buyers sit round the ring.` },
  { id: "a-bid", when: auc, at: () => $q("#aucBid"), text: () => `<b>Bid</b> offers the next price.` },
  { id: "a-clock", when: auc, at: () => $q("#aucClock"), text: () => `Every bid starts the <b>clock</b> again. When it runs out, the last bid wins.` },
  { id: "a-auto", when: auc, at: () => $q(".auc-auto"), text: () => `Or set a limit here and we'll bid for you, up to it.` },
  { id: "a-leave", when: auc, at: () => $q("#aucLeave"), text: () => `<b>Leave the ring</b> to let a lot go.` },
  { id: "t-leave", when: salesOpen, at: () => $q("#toEnter"),
    text: () => `You need a horse for each race (${MEETING.runsPerMeeting ? "a good one can run more than once" : "each runs only once"}). When you have enough, tap here <b>for entries</b>. The sales close behind you.` },
  // ----- entries
  { id: "map-entries", when: () => phase() === "entries" && onMap(), at: () => $q("#cardGo"), wait: () => UI.sheet === "jockey", act: () => click($q("#cardGo")),
    text: () => `Back to the <b>Jockey Club</b> to enter your horses in your races.` },
  { id: "e-fill", when: () => phase() === "entries" && UI.sheet === "jockey" && !entered() && !!$q("#fill"), at: () => $q("#fill"), wait: () => entered() > 0, act: () => click($q("#fill")),
    text: () => `<b>Fill empty races</b> puts your best horse into each race. You can change any of them.` },
  { id: "e-rank", when: () => phase() === "entries" && UI.sheet === "jockey" && entered() > 0, at: () => $q(".en-done .en-in"),
    text: () => `Each runner shows its <b>rating in that race</b> and where that ranks in the field: 1st is the best chance.` },
  { id: "e-go", when: () => phase() === "entries" && UI.sheet === "jockey" && entered() > 0, at: () => $q("#toRaces"),
    text: () => `Happy? Tap here and you're <b>off to the races</b>.` },
  // ----- race week
  { id: "w-going", when: () => phase() === "week" && UI.sheet === "races", at: () => $q(".going-dec"), text: () => `The <b>going</b> for each day. A horse runs better on ground it likes.` },
  { id: "w-pace", when: () => phase() === "week" && UI.sheet === "races" && !!$q(".pacef"), at: () => $q(".pacef"), text: () => `The <b>pace</b>: lots of front-runners make it fast, which suits horses held up at the back.` },
  { id: "w-run", when: () => phase() === "week" && UI.sheet === "races", at: () => $q("[data-watch]:not([disabled])"), text: () => `<b>Watch</b> a race in 3D, or <b>Sim</b> it for the result at once. Good luck!` },
  // ----- the result
  { id: "r-end", when: () => phase() === "standings" && UI.sheet === "races", last: true,
    text: () => `That's your season! Your <b>prize money</b> is your score: it climbs a ladder of titles, and today's card goes on the leaderboard. Keep these instructions on for your next game?` },
];
let tourCur = null, tourRaf = 0, tourPend = null;
function tourEl() {
  let el = document.getElementById("tour");
  if (!el) { el = document.createElement("div"); el.id = "tour"; el.innerHTML = `<div class="tour-ring"></div><div class="tour-bub" role="dialog" aria-live="polite"><p class="tour-t"></p><div class="tour-b"><button class="tour-off" type="button" data-tourskip="1">Turn off instructions</button><span class="tour-r"></span></div></div>`; document.body.appendChild(el); }
  return el;
}
function tourHide() { const el = document.getElementById("tour"); if (el) el.hidden = true; tourCur = null; cancelAnimationFrame(tourRaf); }
function tourPlace() {
  const el = document.getElementById("tour"); if (!el || el.hidden || !tourCur) return;
  const t = tourCur.target, ring = el.querySelector(".tour-ring"), bub = el.querySelector(".tour-bub");
  const vw = innerWidth, vh = innerHeight, bw = Math.min(330, vw - 24);
  bub.style.width = bw + "px";
  if (t && t.isConnected) {
    const r = t.getBoundingClientRect(), pad = 6;
    Object.assign(ring.style, { display: "block", left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
    const bh = bub.offsetHeight, below = vh - r.bottom > bh + 20 || r.top < bh + 20;
    const top = below ? Math.min(vh - bh - 8, r.bottom + 14) : Math.max(8, r.top - bh - 14);
    const left = Math.max(12, Math.min(vw - bw - 12, r.left + r.width / 2 - bw / 2));
    Object.assign(bub.style, { left: left + "px", top: top + "px" });
  } else {
    ring.style.display = "none";
    Object.assign(bub.style, { left: (vw - bw) / 2 + "px", top: Math.max(12, vh * 0.36) + "px" });
  }
  tourRaf = requestAnimationFrame(tourPlace);
}
function tourShow(step) {
  const el = tourEl(); el.hidden = false;
  if (step.auto && !S.tour.done["auto:" + step.id]) { S.tour.done["auto:" + step.id] = 1; save(); step.auto(); }
  const target = step.at ? step.at() : null;
  tourCur = { step, target };
  el.querySelector(".tour-t").innerHTML = step.text();
  el.querySelector(".tour-off").hidden = !!step.last;
  // the count of this stage's bubbles ("2 of 7"), then Next
  const grp = id => ({ "map-draw": "d", "map-stud": "s", "map-tatts": "t", "map-entries": "e", "p-back": "s" })[id] || id.split("-")[0];
  const stage = TOUR.filter(s => grp(s.id) === grp(step.id)), k = stage.indexOf(step) + 1;
  el.querySelector(".tour-r").innerHTML = `${stage.length > 1 ? `<small>${k} of ${stage.length}</small>` : ""}${step.last
    ? `<button class="tb-btn sm ghost" type="button" data-tourlast="off">Turn them off</button><button class="tb-btn sm" type="button" data-tourlast="on">Keep them on</button>`
    : `<button class="tb-btn sm" type="button" data-tournext="1">Next <span aria-hidden="true">›</span></button>`}`;
  if (target) { const r = target.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 110) target.scrollIntoView({ block: "center", behavior: "smooth" }); }
  cancelAnimationFrame(tourRaf); tourPlace();
}
function tourDone(step) { S.tour.done[step.id] = 1; save(); tourHide(); }
function tourTick() {
  if (!tourActive()) { if (tourCur) tourHide(); return; }
  if (document.getElementById("kp") || document.getElementById("ht") || document.getElementById("cm") || UI.cineOn || (UI.dealing && !(D && D.phase === 2))) { if (tourCur) { document.getElementById("tour").hidden = true; tourCur = null; } return; }
  if (tourCur) {
    const st = tourCur.step;
    if (st.wait && st.wait()) { tourDone(st); return; }
    if (!st.when()) { tourHide(); return; }
    const t = st.at ? st.at() : null; if (t !== tourCur.target) tourCur.target = t;
    return;
  }
  const st = TOUR.find(s => !S.tour.done[s.id] && s.when() && (!s.at || s.at() || s.auto));
  if (!st) { tourPend = null; return; }
  if (st.wait && st.wait()) { S.tour.done[st.id] = 1; save(); return; }
  // a bubble waits until the screen has settled (cards dealt, panels slid in)
  if (!tourPend || tourPend.id !== st.id) { tourPend = { id: st.id, n: 0 }; return; }
  if (++tourPend.n < 3) return;
  tourShow(st);
}
setInterval(tourTick, 400);
addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-tournext], [data-tourskip], [data-tourlast], [data-instr], #instrBtn"); if (!t) return;
  e.stopPropagation(); e.preventDefault();
  if (t.id === "instrBtn") { const on = !instrOn(); setInstr(on); toast(on ? "Instructions on: we'll explain each step as you go." : "Instructions off. The i on each page still explains it."); return; }
  if (t.dataset.instr) { setInstr(t.dataset.instr === "on"); return; }
  if (t.dataset.tourskip) { setInstr(false); toast("Instructions off. Turn them back on with Help at the top."); return; }
  if (t.dataset.tourlast) { const st = tourCur && tourCur.step; if (st) tourDone(st); tourEnd(); if (t.dataset.tourlast === "off") setInstr(false); toast(t.dataset.tourlast === "off" ? "Instructions off for your next game. Help at the top turns them on." : "Instructions stay on for your next game."); return; }
  if (!tourCur) return;
  const st = tourCur.step; tourDone(st);
  if (st.act) setTimeout(() => { try { st.act(); } catch (err) {} }, 60);
}, true);
document.addEventListener("DOMContentLoaded", paintInstr); setTimeout(paintInstr, 0);
