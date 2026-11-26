// The game's small server (Cloudflare Worker). Everything under /api/ is the leaderboard; every other address is one
// of the game's files, served as before. The scores live in a D1 database (server/schema.sql), bound here as env.DB.
//
//   POST /api/player  { id, secret, name, colours }                          register a stable name, or change name or colours
//   POST /api/score   { id, secret, season, kind, day, seed, prize, wins, title }   post a finished game
//   GET  /api/board?season=royal-ascot&view=today|yesterday|best&id=...      the standings, and where this player is
//
// Accounts (owner, 23 Nov: "introduce log in"): a stable name with a password, so the same player can sign in on any
// phone or computer. The game stays offline-first: it plays and saves on the device; signing in needs a connection
// once, and saves go up to the account whenever there is one.
//   POST /api/signup  { id, secret, name, password, colours }   give this device's stable a password (or make one)
//   POST /api/login   { name, password }                        -> { id, token, name, colours }: the token is used as
//                                                                  the secret from then on, on that device
//   POST /api/logout  { id, secret }                            forget this device's token
//   POST /api/me      { id, secret }                            -> { name, colours, account }
//   POST /api/saves   { id, secret }                            -> the account's saved careers (the list, not the data)
//   POST /api/save    { id, secret, slot, meta, data }          keep one career (data: the save, gzipped, base64)
//   POST /api/load    { id, secret, slot }                      -> { data }
//   POST /api/unsave  { id, secret, slot }                      delete one
//
// The game runs in the player's browser, so a score is what the browser says it is. This checks what it can (a
// sensible prize, the right day, one finish per day's card, a name's owner) but a determined cheat could still post a
// false score: the thorough answer, replaying a game's choices here, is for later.
// each season's boards, and the Simple game's own boards (no team cards: owner, 15 Nov); "royal-ascot" is the Plus game
const SEASONS = ["royal-ascot", "newmarket", "royal-ascot-simple", "newmarket-simple", "royal-ascot-beginner", "newmarket-beginner", "york", "york-simple", "york-beginner", "goodwood", "goodwood-simple", "goodwood-beginner", "tour", "tour-simple", "tour-beginner",
  // five races for everyone (22 Nov): the five-race Plus game has fresh boards; the ten-race ones above stay for games started before
  "royal-ascot-plus", "newmarket-plus", "york-plus", "goodwood-plus", "tour-plus"], RACES = 10, PRIZE_CAP = 12000000;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const bad = (error, status = 400) => json({ ok: false, error }, status);
const ukDay = (t) => { const o = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(t)).forEach((x) => (o[x.type] = x.value)); return `${o.year}-${o.month}-${o.day}`; };
const idOk = (v) => typeof v === "string" && /^[A-Za-z0-9-]{16,64}$/.test(v);
const coloursOk = (v) => typeof v === "string" && /^j\d{1,2}\.\d{1,2}\.\d{1,2}-s\d{1,2}\.\d{1,2}\.\d{1,2}-c\d{1,2}\.\d{1,2}\.\d{1,2}$/.test(v);
async function sha(text) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
// A stable name: 3 to 20 letters, numbers, spaces and a little punctuation; nothing rude
// (a short list of the words nobody should have to read on a leaderboard; kept to ones that rarely sit inside real names)
const RUDE = ["fuck", "shit", "cunt", "nigg", "fagg", "wank", "twat", "bitch", "rapist", "nazi", "hitler", "paedo", "whore", "slut"];
const plain = (k) => k.replace(/1/g, "i").replace(/0/g, "o").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t");
function cleanName(v) {
  // (26 Nov) a phone's keyboard can type a curly apostrophe or dash: they count as the plain ones
  const name = String(v == null ? "" : v).replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 20 || !/^[A-Za-z0-9 '&.\-]+$/.test(name) || !/[A-Za-z]/.test(name)) return null;
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (key.length < 3 || RUDE.some((w) => key.includes(w) || plain(key).includes(w))) return null;
  return { name, key };
}
// the player behind an id and a secret: the device's own secret, or a token from signing in
async function owner(env, id, secret) {
  if (!idOk(id) || !idOk(secret)) return null;
  const p = await env.DB.prepare("SELECT id, secret_hash, name, colours FROM players WHERE id = ?").bind(id).first(); if (!p) return null;
  const h = await sha(secret); if (p.secret_hash === h) return p;
  await ready(env); const t = await env.DB.prepare("SELECT player FROM sessions WHERE token_hash = ? AND player = ?").bind(h, id).first();
  if (t) { env.DB.prepare("UPDATE sessions SET last = ? WHERE token_hash = ?").bind(Date.now(), h).run().catch(() => {}); return p; }
  return null;
}

// ---------------------------------------------------------------- accounts
// (the tables are made the first time they are needed, so the live database needs nothing run by hand)
let READY = false;
async function ready(env) {
  if (READY) return; const DB = env.DB;
  await DB.prepare("CREATE TABLE IF NOT EXISTS accounts (player TEXT PRIMARY KEY, pw_hash TEXT NOT NULL, salt TEXT NOT NULL, fails INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)").run();
  await DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, player TEXT NOT NULL, created INTEGER NOT NULL, last INTEGER NOT NULL)").run();
  await DB.prepare("CREATE TABLE IF NOT EXISTS saves (player TEXT NOT NULL, slot TEXT NOT NULL, meta TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (player, slot))").run();
  READY = true;
}
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
// a password is kept as PBKDF2-SHA256 with its own salt (never the password itself)
async function pwHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 20000 }, key, 256));
}
const pwOk = (v) => typeof v === "string" && v.length >= 8 && v.length <= 100;
const slotOk = (v) => typeof v === "string" && /^[a-z0-9]{2,24}$/.test(v);
async function newSession(env, player) { const token = randHex(24), now = Date.now(); await env.DB.prepare("INSERT INTO sessions (token_hash, player, created, last) VALUES (?, ?, ?, ?)").bind(await sha(token), player, now, now).run(); return token; }

async function postSignup(env, b) {
  if (!pwOk(b.password)) return bad("password");
  await ready(env);
  // the device's stable (registered or not yet): name it, as /api/player does, then give it the password
  const r = await postPlayer(env, b); if (r.status !== 200) return r;
  const p = await owner(env, b.id, b.secret); if (!p) return bad("not yours", 403);
  const had = await env.DB.prepare("SELECT player FROM accounts WHERE player = ?").bind(p.id).first();
  if (had && !b.change) return bad("has password", 409);
  const salt = randHex(16), h = await pwHash(b.password, salt);
  await env.DB.prepare("INSERT INTO accounts (player, pw_hash, salt, created) VALUES (?, ?, ?, ?) ON CONFLICT(player) DO UPDATE SET pw_hash = excluded.pw_hash, salt = excluded.salt, fails = 0, locked = 0").bind(p.id, h, salt, Date.now()).run();
  return json({ ok: true, name: p.name });
}
async function postLogin(env, b) {
  const nm = cleanName(b.name); if (!nm || !pwOk(b.password)) return bad("wrong", 401);
  await ready(env); const DB = env.DB, now = Date.now();
  const p = await DB.prepare("SELECT p.id, p.name, p.colours, a.pw_hash, a.salt, a.fails, a.locked FROM players p JOIN accounts a ON a.player = p.id WHERE p.name_key = ?").bind(nm.key).first();
  // (owner, 26 Nov: "I am entering my stable name and password but it doesn't work") say which: no stable of that
  // name, a stable with no password yet, or the wrong password (names are public on the leaderboard anyway)
  if (!p) { const q = await DB.prepare("SELECT id FROM players WHERE name_key = ?").bind(nm.key).first(); return bad(q ? "no password" : "no name", 401); }
  if (p.locked > now) return bad("locked", 429);
  if ((await pwHash(b.password, p.salt)) !== p.pw_hash) {
    const f = p.fails + 1; await DB.prepare("UPDATE accounts SET fails = ?, locked = ? WHERE player = ?").bind(f >= 8 ? 0 : f, f >= 8 ? now + 15 * 60000 : 0, p.id).run();
    return bad(f >= 8 ? "locked" : "wrong", f >= 8 ? 429 : 401);
  }
  await DB.prepare("UPDATE accounts SET fails = 0, locked = 0 WHERE player = ?").bind(p.id).run();
  return json({ ok: true, id: p.id, token: await newSession(env, p.id), name: p.name, colours: p.colours });
}
async function postLogout(env, b) { if (idOk(b.id) && idOk(b.secret)) { await ready(env); await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ? AND player = ?").bind(await sha(b.secret), b.id).run(); } return json({ ok: true }); }
async function postMe(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("who", 403); await ready(env);
  const a = await env.DB.prepare("SELECT player FROM accounts WHERE player = ?").bind(p.id).first();
  return json({ ok: true, name: p.name, colours: p.colours, account: !!a });
}
async function postSaves(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("who", 403); await ready(env);
  const rows = (await env.DB.prepare("SELECT slot, meta, updated, length(data) AS size FROM saves WHERE player = ? ORDER BY updated DESC").bind(p.id).all()).results;
  return json({ ok: true, saves: rows.map((r) => ({ slot: r.slot, meta: JSON.parse(r.meta), updated: r.updated, size: r.size })) });
}
async function postSave(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("who", 403); await ready(env);
  if (!slotOk(b.slot) || typeof b.data !== "string" || b.data.length < 10 || b.data.length > 1900000) return bad("save");
  const meta = JSON.stringify(b.meta || {}); if (meta.length > 4000) return bad("save");
  const n = await env.DB.prepare("SELECT COUNT(*) AS c FROM saves WHERE player = ? AND slot <> ?").bind(p.id, b.slot).first(); if (n.c >= 8) return bad("full", 409);
  await env.DB.prepare("INSERT INTO saves (player, slot, meta, data, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(player, slot) DO UPDATE SET meta = excluded.meta, data = excluded.data, updated = excluded.updated").bind(p.id, b.slot, meta, b.data, Date.now()).run();
  return json({ ok: true });
}
async function postLoad(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("who", 403); await ready(env); if (!slotOk(b.slot)) return bad("save");
  const r = await env.DB.prepare("SELECT data, meta, updated FROM saves WHERE player = ? AND slot = ?").bind(p.id, b.slot).first(); if (!r) return bad("none", 404);
  return json({ ok: true, data: r.data, meta: JSON.parse(r.meta), updated: r.updated });
}
async function postUnsave(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("who", 403); await ready(env); if (!slotOk(b.slot)) return bad("save");
  await env.DB.prepare("DELETE FROM saves WHERE player = ? AND slot = ?").bind(p.id, b.slot).run(); return json({ ok: true });
}

async function postPlayer(env, b) {
  if (!idOk(b.id) || !idOk(b.secret)) return bad("id");
  const nm = cleanName(b.name); if (!nm) return bad("name");
  const colours = coloursOk(b.colours) ? b.colours : null, now = Date.now(), hash = await sha(b.secret);
  const mine = await env.DB.prepare("SELECT secret_hash FROM players WHERE id = ?").bind(b.id).first();
  if (mine && !(await owner(env, b.id, b.secret))) return bad("not yours", 403);   // (its own secret, or a token from signing in)
  const taken = await env.DB.prepare("SELECT id FROM players WHERE name_key = ? AND id <> ?").bind(nm.key, b.id).first();
  if (taken) return bad("taken", 409);
  try {
    if (mine) await env.DB.prepare("UPDATE players SET name = ?, name_key = ?, colours = COALESCE(?, colours), updated = ? WHERE id = ?").bind(nm.name, nm.key, colours, now, b.id).run();
    else await env.DB.prepare("INSERT INTO players (id, secret_hash, name, name_key, colours, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(b.id, hash, nm.name, nm.key, colours, now, now).run();
  } catch (e) { return bad("taken", 409); }      // two players after the same name in the same moment
  return json({ ok: true, name: nm.name });
}

async function postScore(env, b) {
  const p = await owner(env, b.id, b.secret); if (!p) return bad("register first", 403);
  const season = b.season, kind = b.kind, prize = Number(b.prize), wins = Number(b.wins), seed = Number(b.seed);
  if (!SEASONS.includes(season) || !["daily", "random"].includes(kind)) return bad("season");
  if (!Number.isInteger(prize) || prize < 0 || prize > PRIZE_CAP || !Number.isInteger(wins) || wins < 0 || wins > RACES || !Number.isInteger(seed) || seed < 1) return bad("score");
  const title = String(b.title || "").replace(/[^A-Za-z '\-]/g, "").slice(0, 40) || "Owner", now = Date.now();
  let day = "";
  if (kind === "daily") {
    day = String(b.day || "");
    // today's card, or yesterday's finished after midnight
    if (day !== ukDay(now) && day !== ukDay(now - 864e5)) return bad("day");
    if (seed <= 1000000) return bad("score");
    const had = await env.DB.prepare("SELECT n FROM scores WHERE player = ? AND season = ? AND kind = 'daily' AND day = ?").bind(p.id, season, day).first();
    if (had) return json({ ok: true, kept: false });           // a day's card counts once: the first finish stands
  } else if (seed > 1000000) return bad("score");
  const r = await env.DB.prepare("INSERT OR IGNORE INTO scores (player, season, kind, day, seed, prize, wins, title, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(p.id, season, kind, day, seed, prize, wins, title, now).run();
  return json({ ok: true, kept: !!(r.meta && r.meta.changes) });
}

// The order of a board: most prize money, then most wins, then whoever finished first. AHEAD counts the rows in front
// of a score (?1 its prize, ?2 its wins, ?3 when it was posted).
const AHEAD = "(s.prize > ?1 OR (s.prize = ?1 AND s.wins > ?2) OR (s.prize = ?1 AND s.wins = ?2 AND s.created < ?3))";
// every stable's best game of a season, daily or random (SQLite gives the other columns from the row with the most prize money)
const BEST = (n) => `SELECT s.player, MAX(s.prize) AS prize, s.wins, s.title, s.created FROM scores s WHERE s.season = ?${n} GROUP BY s.player`;
async function getBoard(env, q) {
  const season = q.get("season"), view = q.get("view") || "today", id = q.get("id"), now = Date.now(), top = Math.max(1, Math.min(50, Number(q.get("top")) || 20));
  if (!SEASONS.includes(season)) return bad("season");
  const me = idOk(id) ? id : "", DB = env.DB;
  let rows, count, mine = null, day = null;
  if (view === "best") {
    rows = (await DB.prepare(`SELECT b.*, p.name, p.colours FROM (${BEST(1)}) b JOIN players p ON p.id = b.player ORDER BY b.prize DESC, b.wins DESC, b.created ASC LIMIT ?2`).bind(season, top).all()).results;
    count = (await DB.prepare("SELECT COUNT(DISTINCT player) AS c FROM scores WHERE season = ?1").bind(season).first()).c;
    if (me) {
      const m = await DB.prepare(`SELECT b.*, p.name, p.colours FROM (${BEST(1)}) b JOIN players p ON p.id = b.player WHERE b.player = ?2`).bind(season, me).first();
      if (m) { const a = await DB.prepare(`SELECT COUNT(*) AS c FROM (${BEST(4)}) s WHERE ${AHEAD}`).bind(m.prize, m.wins, m.created, season).first(); mine = { ...m, rank: a.c + 1 }; }
    }
  } else {
    day = view === "yesterday" ? ukDay(now - 864e5) : ukDay(now);
    const from = "FROM scores s JOIN players p ON p.id = s.player WHERE s.season = ?1 AND s.kind = 'daily' AND s.day = ?2";
    rows = (await DB.prepare(`SELECT s.player, s.prize, s.wins, s.title, s.created, p.name, p.colours ${from} ORDER BY s.prize DESC, s.wins DESC, s.created ASC LIMIT ?3`).bind(season, day, top).all()).results;
    count = (await DB.prepare("SELECT COUNT(*) AS c FROM scores s WHERE s.season = ?1 AND s.kind = 'daily' AND s.day = ?2").bind(season, day).first()).c;
    if (me) {
      const m = await DB.prepare(`SELECT s.player, s.prize, s.wins, s.title, s.created, p.name, p.colours ${from} AND s.player = ?3`).bind(season, day, me).first();
      if (m) { const a = await DB.prepare(`SELECT COUNT(*) AS c FROM scores s WHERE ${AHEAD} AND s.season = ?4 AND s.kind = 'daily' AND s.day = ?5`).bind(m.prize, m.wins, m.created, season, day).first(); mine = { ...m, rank: a.c + 1 }; }
    }
  }
  const show = (r, k) => ({ rank: r.rank || k + 1, name: r.name, colours: r.colours, prize: r.prize, wins: r.wins, title: r.title, me: !!me && r.player === me });
  return json({ ok: true, season, view: view === "best" ? "best" : view === "yesterday" ? "yesterday" : "today", day, today: ukDay(now), count, rows: rows.map(show), me: mine ? show(mine, 0) : null });
}

// A page that closed without a proper goodbye (Safari on a phone out of memory, 24 Nov 2026): what it was doing, so the
// crash can be found. The page sends this the next time it opens (js/crashlog.js). Text only, capped; nothing personal.
async function postCrash(env, body, request) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS crashes (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, page TEXT NOT NULL, info TEXT NOT NULL)").run();
  const page = String(body.page || "").slice(0, 40), info = JSON.stringify(Object.assign({}, body, { ua: String(request.headers.get("user-agent") || "").slice(0, 200) })).slice(0, 1900);
  await env.DB.prepare("INSERT INTO crashes (at, page, info) VALUES (?, ?, ?)").bind(Date.now(), page, info).run();
  return json({ ok: true });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      if (request.method === "GET" && url.pathname === "/api/board") return await getBoard(env, url.searchParams);
      if (request.method === "POST") {
        const big = url.pathname === "/api/save", text = await request.text(); if (text.length > (big ? 2000000 : 2000)) return bad("too long", 413);
        let body; try { body = JSON.parse(text); } catch (e) { return bad("json"); }
        if (!body || typeof body !== "object") return bad("json");
        if (url.pathname === "/api/player") return await postPlayer(env, body);
        if (url.pathname === "/api/score") return await postScore(env, body);
        if (url.pathname === "/api/crash") return await postCrash(env, body, request);
        const A = { "/api/signup": postSignup, "/api/login": postLogin, "/api/logout": postLogout, "/api/me": postMe, "/api/saves": postSaves, "/api/save": postSave, "/api/load": postLoad, "/api/unsave": postUnsave }[url.pathname];
        if (A) return await A(env, body);
      }
      return bad("not found", 404);
    } catch (e) { console.log("api error", url.pathname, String(e && e.message || e)); return bad("server", 500); }
  },
};
