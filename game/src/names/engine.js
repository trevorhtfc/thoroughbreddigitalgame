// Thoroughbred name maker. One file for both games: window.TBNAMES in the browser, module.exports in Node.
// Data (word banks, parents' themes and words, famous names, blocked names) is put in DATA by tools/build_names.js,
// which writes js/names.js from the files in src/names/. Edit those, then run: node game/tools/build_names.js
(function (root) {
  const DATA = /*__DATA__*/null;
  const { banks: BANKS, gender: GENDER, of: OF, parents: PARENTS, block: BLOCK_LIST, rude: RUDE, famous: FAMOUS } = DATA;
  const STYLES = FAMOUS.styles, STYLE_KEYS = Object.keys(STYLES);
  const THEMES = Object.keys(BANKS);
  const MAX = 18;
  const STOP = new Set(["of", "the", "my", "in", "no", "de", "la", "le", "a", "an", "and", "to", "at", "on", "me", "go", "za", "her", "his", "too", "new", "law", "man", "big"]);
  const norm = (s) => s.toLowerCase().replace(/[^a-z' ]/g, "").replace(/\s+/g, " ").trim();
  const BLOCK = new Set(BLOCK_LIST.map(norm).concat(Object.keys(PARENTS).map(norm)));
  const RUDE_RE = new RegExp("\\b(" + RUDE.join("|") + ")(s|e|ed|er|ing)?\\b", "i");
  const FEM = new Set(GENDER.f.map((w) => w.toLowerCase())), MASC = new Set(GENDER.m.map((w) => w.toLowerCase()));

  // a small seeded random number maker; seed with any string (the day's card, the save's seed and the foal's id)
  function makeRnd(seed) {
    let h = 1779033703 ^ String(seed).length;
    for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
  const weighted = (r, opts) => { let tot = 0; for (const o of opts) tot += o[1]; let x = r() * tot; for (const o of opts) { if ((x -= o[1]) < 0) return o[0]; } return opts[opts.length - 1][0]; };

  // the themes a name points to, for a horse the sheet doesn't know (a horse of yours or a rival's that goes to stud)
  const WORD_THEMES = {};
  for (const t of THEMES) for (const k of ["a", "n", "one"]) for (const w of BANKS[t][k]) (WORD_THEMES[w.toLowerCase()] = WORD_THEMES[w.toLowerCase()] || new Set()).add(t);
  function themesFromName(name) {
    const found = new Map();
    for (const tok of String(name).split(/\s+/)) { const ts = WORD_THEMES[tok.toLowerCase().replace(/'s$/, "")]; if (ts) for (const t of ts) found.set(t, (found.get(t) || 0) + 1); }
    for (const t of THEMES) for (const p of BANKS[t].ph) if (norm(p) === norm(name)) found.set(t, 9);
    return [...found.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0]);
  }
  // a parent's profile: its themes and the words it can lend (the words of its own name too, where they read well)
  const NOT_END = new Set("afar always ancient approved arabian arcane ardent argue bated beyond big blazing blue bright brilliant byzantine chic choose chosen clear cosmic darn defend distant enchant eternal fair fast forever golden grey hidden highland homeward hot human ideal legal little lone lovely loves lucid lucky magic make me modern native nay never new nimble peerless perfect pick polished pure quick royal sculpt secure select sew sharp signed single southern stubborn supreme sweet swelter tempt together too unbeaten valiant vanish waiting wild young nate conjure climb justify authorised showcasing".split(" "));
  const NOT_LEAD = new Set("afar always argue beyond choose chosen conjure climb defend enchant me nay never pick sew tempt select signed approved vanish waiting nate gasp haste too darn bated make loves together justify authorised showcasing sculpt secure".split(" "));
  const OWN_SKIP = new Set("lope auguste rodin shoshoni nouf lora anna emily bronte harry her cop go za my no".split(" "));
  const LEAD_OK = new Set([].concat(...THEMES.map((t) => BANKS[t].a)).map((w) => w.toLowerCase()).concat(("ace amber anchor angel anvil arcade ash avon azure ballad bay bayou beacon bear blade bloom blossom bronze bugle canyon cape caravan castle cherub citadel clover cobalt comet compass coral court crown crystal desert diamond dune eagle ember empress falcon fiesta flamenco forest frontier gala gale glacier glass glen gold grizzly halo harbour havana heather heatwave hurricane iron jewel knight lagoon lantern lava lightning loch magma magnolia maestro marble meadow mermaid midnight midsummer mirage mist moonlight mountain oasis ocean orbit outback outlaw paris peach pearl piazza polaris prairie prism quill radar river rocket rose royal rumba saffron sakura salsa sapphire sea siren silk silver sitar smoke solitaire spartan spring squall star steel stone storm summit swan thunder tide titan topaz torch tower trojan tundra turquoise tuscany velvet venice violin volcano willow wind zephyr zenith fairy fairway sheriff ranch station platform express carriage london kyoto cremona seville castile istanbul athens olympia avalon ithaca sydney alaska babylon arden throne charter scorcher zip excalibur alps").split(" ")));
  const ADJ = new Set([].concat(...THEMES.map((t) => BANKS[t].a)).map((w) => w.toLowerCase()));
  const PROPER = new Set([].concat(BANKS["Far places"].one, BANKS["British & Irish places"].one, BANKS["Myth & Legend"].one, BANKS["Sky & Stars"].one).map((w) => w.toLowerCase()).concat("arthur avalon excalibur lancelot helen troy achilles athena ares aries ithaca babylon havana cuba paris london madrid seville sevilla castile istanbul bosphorus kyoto sydney alaska venice roma athens cremona stratford haworth heathcliff oberon puck polaris vega olympia tuscany titania".split(" ")));
  const odd = (n) => { const ws = n.split(" "); return ws.length === 2 && PROPER.has(ws[1].toLowerCase()) && !ADJ.has(ws[0].toLowerCase()); };
  function split(words) {
    const lead = [], end = [];
    for (const w of words) {
      if (w.includes(" ")) continue; const l = w.toLowerCase();
      const plural = /[^su]s$/.test(l);
      if (!NOT_LEAD.has(l) && !plural && LEAD_OK.has(l)) lead.push(w);
      if (!NOT_END.has(l)) end.push(w);
    }
    return { lead, end };
  }
  function profile(name) {
    const toks = String(name || "").split(/\s+/);
    const own = toks.length > 1 ? toks.filter((w) => w.length > 2 && !STOP.has(w.toLowerCase()) && !OWN_SKIP.has(w.toLowerCase())) : [];
    const p = PARENTS[name];
    const themes = p ? p.t : themesFromName(name);
    const words = [...new Set((p ? p.w : []).concat(own))];
    return Object.assign({ name, themes: themes.length ? themes : [pick(makeRnd(name), THEMES)], words }, split(words));
  }

  // does a name pass the rules? (also used for names the player types)
  function check(name, used, sex) {
    const n = String(name || "").trim().replace(/\s+/g, " ");
    if (n.length < 2) return { ok: false, why: "Too short" };
    if (n.length > MAX) return { ok: false, why: `${MAX} characters at most, spaces included` };
    if (!/^[A-Za-z][A-Za-z' .-]*$/.test(n)) return { ok: false, why: "Letters, spaces and apostrophes only" };
    if (RUDE_RE.test(n)) return { ok: false, why: "That name isn't allowed" };
    if (BLOCK.has(norm(n))) return { ok: false, why: "That name belongs to a famous horse or a horse at stud" };
    if (used && (used.has ? used.has(n.toUpperCase()) || used.has(n) : used[n] || used[n.toUpperCase()])) return { ok: false, why: "Already taken in this game" };
    const ws = norm(n).split(" ");
    if (sex === "f" && ws.some((w) => MASC.has(w))) return { ok: false, why: "Reads as a colt's name" };
    if ((sex === "c" || sex === "g") && ws.some((w) => FEM.has(w))) return { ok: false, why: "Reads as a filly's name" };
    return { ok: true, name: n };
  }
  // two words too alike ("Storm Stormy", "Star Starlit")
  const clash = (n) => { const ws = norm(n).replace(/'s\b/g, "").split(" ").filter((w) => !STOP.has(w)); for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) if (ws[i].slice(0, 4) === ws[j].slice(0, 4)) return true; return false; };
  const single = (w) => !w.includes(" ");
  // words for someone or something that can own a thing ("Siren's Lure", "Falcon's Gift")
  const WHO_LIST = "Siren Muse Poet Mariner Captain Knight Squire Pilgrim Wanderer Voyager Explorer Maestro Bard Fairy Angel Oracle Sheriff Outlaw Judge Warrior Champion Titan Regent Courtier Duke Empress Tailor Jeweller Scholar Thinker Playwright Astronomer Stargazer Guardian Builder Mason Rover Seeker Falcon Fox Hare Eagle Wolf Heron Swan Raven Lark Wren Owl Mermaid Sultana Sovereign Monarch Herald Nomad Wayfarer Minstrel Rascal Rogue Joker Dodger Fiddler Piper Drummer Gambler Admiral Colonel Major Professor Baron".split(" ");
  const WHO = new Set(WHO_LIST.map((w) => w.toLowerCase()).concat(GENDER.f.map((w) => w.toLowerCase()), GENDER.m.map((w) => w.toLowerCase())));

  // the ways a name is put together; each returns a name or null
  function shapes(r, S, D, sex) {
    const tS = () => BANKS[pick(r, S.themes)], tD = () => BANKS[pick(r, D.themes)];
    const pl = (P) => pick(r, P.lead.length ? P.lead : BANKS[P.themes[0]].a), pe = (P) => pick(r, P.end.length ? P.end : BANKS[P.themes[0]].n);
    const oneOf = (P) => pick(r, P.words);
    const sw = () => (r() < 0.5 ? [S, D] : [D, S]);
    const ofLead = () => pick(r, OF.both.concat(sex === "f" ? OF.f : OF.m));
    return {
      // a word from each parent: "Thunder Oath"
      blend() { const [x, y] = sw(); return pl(x) + " " + pe(y); },
      // a word from one parent, a theme word from the other: "Stormy Gavel", "Thunder Bench"
      lend() { const [x, y] = sw(); const b = BANKS[pick(r, y.themes)]; return r() < 0.5 ? pick(r, b.a) + " " + pe(x) : pl(x) + " " + pick(r, b.n); },
      // a theme from each parent: "Midnight Verdict"
      pair() { const [x, y] = sw(); return pick(r, BANKS[pick(r, x.themes)].a) + " " + pick(r, BANKS[pick(r, y.themes)].n); },
      // one word: "Mistral"
      one() { const shared = S.themes.filter((t) => D.themes.includes(t)); const t = shared.length && r() < 0.6 ? pick(r, shared) : pick(r, S.themes.concat(D.themes)); return pick(r, BANKS[t].one); },
      // a whole phrase: "Eye of the Storm"
      phrase() { const shared = S.themes.filter((t) => D.themes.includes(t)); const t = shared.length && r() < 0.6 ? pick(r, shared) : pick(r, S.themes.concat(D.themes)); return pick(r, BANKS[t].ph); },
      // "Pride of Kerry", "Song of the Siren"
      of() { const [x] = sw(); const th = pick(r, x.themes); if (!/Sea|Sky|Storm|Night|Desert|Flowers|Wildlife|places|Royalty|Gems|Myth|Music/.test(th)) return null; const b = BANKS[th]; const w = pick(r, b.n); const proper = /places/.test(x.themes.join()) && r() < 0.6; return ofLead() + " of " + (proper ? pick(r, BANKS[x.themes.find((t) => /places/.test(t))].one) : "the " + w); },
      // "Siren's Lure"
      poss() { const [x, y] = sw(); const own = x.end.filter((w) => WHO.has(w.toLowerCase())); const a = own.length && r() < 0.6 ? pick(r, own) : pick(r, WHO_LIST); return /s$/i.test(a) ? null : a + "'s " + pe(y); },
      // "Captain Thunder", "Lady Sapphire"
      title() { const ts = sex === "f" ? ["Lady", "Miss", "Madam", "Duchess", "Queen"] : ["Captain", "Major", "Mister", "Lord", "Colonel", "Sir"]; const [x] = sw(); return pick(r, ts) + " " + (r() < 0.5 ? pe(x) : pick(r, BANKS[pick(r, x.themes)].n)); },
      // a city, country or landmark now and then, for horses with no pedigree
      place() { const xs = FAMOUS.places.concat(FAMOUS.landmarks).filter((e) => sexOk(e, sex)); return pick(r, xs).n; },
      // "Storm and Lace"
      and() { const [x, y] = sw(); return pe(x) + " and " + pe(y); },
    };
  }
  const W_PED = [["blend", 24], ["lend", 18], ["pair", 14], ["one", 12], ["phrase", 12], ["of", 8], ["poss", 4], ["title", 3], ["and", 2]];
  const W_NONE = [["pair", 32], ["one", 20], ["phrase", 20], ["of", 9], ["title", 5], ["lend", 6], ["place", 8]];

  // names for the big stables' star horses: famous people (historical only), landmarks, cities and countries
  const sexOk = (e, sex) => e.x === "b" || (sex === "f" ? e.x === "f" : e.x === "m");
  function grandName(r, style, sex) {
    const st = STYLES[style] || STYLES[pick(r, STYLE_KEYS)];
    const kind = weighted(r, Object.entries(st.w));
    const from = (list, groups) => list.filter((e) => groups.includes(e.g) && sexOk(e, sex));
    if (kind === "person") { const xs = from(FAMOUS.people, st.people); return xs.length ? { name: pick(r, xs).n, shape: "person" } : null; }
    if (kind === "landmark") { const xs = from(FAMOUS.landmarks, st.landmarks); return xs.length ? { name: pick(r, xs).n, shape: "landmark" } : null; }
    if (kind === "place") { const xs = from(FAMOUS.places, st.places); return xs.length ? { name: pick(r, xs).n, shape: "place" } : null; }
    if (kind === "of") { const xs = FAMOUS.places.filter((e) => st.places.includes(e.g)).concat(FAMOUS.landmarks.filter((e) => st.landmarks.includes(e.g) && !/ /.test(e.n))); const lead = pick(r, OF.both.concat(sex === "f" ? OF.f : OF.m)); return { name: lead + " of " + pick(r, xs).n, shape: "of" }; }
    // a name from the style's themes, now and then with a place adjective: "Viennese Waltz", "Parisian Muse"
    const t1 = pick(r, st.themes), t2 = pick(r, st.themes);
    if (r() < 0.3) return { name: pick(r, st.adj || FAMOUS.placeAdj) + " " + pick(r, BANKS[t2].n), shape: "theme" };
    const k2 = weighted(r, [["pair", 40], ["one", 30], ["phrase", 30]]);
    const sh = shapes(r, Object.assign({ themes: [t1] }, split(BANKS[t1].n)), Object.assign({ themes: [t2] }, split(BANKS[t2].n)), sex);
    return { name: sh[k2](), shape: "theme" };
  }
  // the naming style of a stable, the same every time for the same stable (pass its silks' id or name)
  const styleFor = (key) => FAMOUS.stableStyle[key] || STYLE_KEYS[Math.floor(makeRnd("style|" + key)() * STYLE_KEYS.length)];

  // one name. o: { sire, dam, sex ('c' | 'f' | 'g'), rnd (a seeded function), used (Set or object of taken names) }
  // Without sire and dam (a rival with no pedigree, a horse in training) it draws on one or two random themes.
  function make(o) {
    const r = o.rnd || Math.random, sex = o.sex || (r() < 0.5 ? "c" : "f");
    let S, D, W;
    if (o.sire && o.dam) { S = profile(o.sire); D = profile(o.dam); W = W_PED; }
    else { const t1 = pick(r, THEMES), t2 = r() < 0.6 ? pick(r, THEMES) : t1; S = Object.assign({ themes: [t1] }, split(BANKS[t1].n)); D = Object.assign({ themes: [t2] }, split(BANKS[t2].n)); W = W_NONE; }
    const sh = shapes(r, S, D, sex);
    // a star of a big stable: mostly its stable's style, now and then from the pedigree
    const grand = o.grand || o.style ? (o.sire && o.dam ? 0.7 : 0.85) : 0;
    for (let k = 0; k < 80; k++) {
      let kind, n;
      if (grand && r() < grand) { const g = grandName(r, o.style, sex); if (!g || !g.name) continue; n = g.name; kind = g.shape; }
      else { kind = weighted(r, W); n = sh[kind](); }
      if (!n || n.includes("undefined") || clash(n) || (kind !== "person" && kind !== "landmark" && odd(n))) continue;
      n = n.charAt(0).toUpperCase() + n.slice(1);
      if (S.name && norm(n).includes(norm(S.name))) continue;
      if (D.name && norm(n).includes(norm(D.name))) continue;
      const c = check(n, o.used, sex);
      if (c.ok) { if (o.used) o.used.add ? o.used.add(c.name) : (o.used[c.name] = 1); return o.withShape ? { name: c.name, shape: kind } : c.name; }
    }
    return null;
  }
  // several ideas at once, all different (the "Name your foal" screen)
  function ideas(o, k) {
    k = k || 3; const out = [], seen = new Set(), words = new Set(), used = o.used;
    const isUsed = { has: (n) => seen.has(n) || (used && (used.has ? used.has(n) || used.has(n.toUpperCase()) : used[n] || used[n.toUpperCase()])), add: (n) => seen.add(n) };
    const key = (n) => norm(n).split(" ").filter((w) => !STOP.has(w));
    for (let i = 0; i < k * 12 && out.length < k; i++) {
      const n = make(Object.assign({}, o, { used: isUsed })); if (!n) continue;
      if (i < k * 8 && key(n).some((w) => words.has(w))) continue;   // a different word in each idea, where it can
      out.push(n); key(n).forEach((w) => words.add(w));
    }
    return out;
  }
  // how an unnamed horse is listed, as the sales catalogues do
  const unnamed = (sire, dam, sex) => `${sire} – ${dam} ${sex === "f" ? "filly" : sex === "g" ? "gelding" : "colt"}`;

  const API = { make, ideas, check, unnamed, makeRnd, themesFromName, profile, styleFor, MAX, THEMES, STYLES: STYLE_KEYS };
  if (root) root.TBNAMES = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
