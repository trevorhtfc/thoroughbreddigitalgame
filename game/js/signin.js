/* Sign in (owner, 23 Nov 2026: "introduce log in now"; "are we limiting ourselves to this game only being able to be
   played during online connectivity?" — no: it stays offline-first).
   An account is the stable name you race under on the leaderboard, with a password. On a new phone or computer you sign
   in with the two and that device becomes the same player: the same name, colours and leaderboard place, and your
   careers come down from the account (js/career/ui.js). Nothing needs a connection to play: the game saves on the
   device as before, and copies careers up whenever there is signal.
   Shared by the front page (index.html) and the career page (career.html). The server is server/worker.js (/api/signup,
   /api/login, /api/logout, /api/me, /api/saves, /api/save, /api/load, /api/unsave).
   Kept on the device: tb-player { id, secret, name, ok } (the leaderboard's player; after signing in the secret is the
   sign-in token) and tb-signed { name, at } (signed in). */
(function () {
  "use strict";
  const PK = "tb-player", SK = "tb-signed", listeners = [];
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
  function player() { let p = read(PK); if (!p || !p.id || !p.secret) { p = { id: hex(12), secret: hex(20), name: "", ok: false }; write(PK, p); } return p; }
  const signed = () => read(SK);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  async function api(path, body, ms) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), ms || 12000);
    try { const r = await fetch("/api" + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ctl && ctl.signal });
      let data = {}; try { data = await r.json(); } catch (e) {} return { status: r.status, data };
    } catch (e) { return { status: 0, data: {} }; } finally { if (t) clearTimeout(t); }
  }
  const changed = () => listeners.forEach((f) => { try { f(); } catch (e) {} });
  // the name rules are the server's (cleanName in server/worker.js)
  function nameProblem(v) { const n = String(v || "").replace(/\s+/g, " ").trim(); if (n.length < 3 || n.length > 20) return "Your stable's name needs 3 to 20 letters."; if (!/^[A-Za-z0-9 '&.\-]+$/.test(n) || !/[A-Za-z]/.test(n)) return "Letters, numbers and spaces only, please."; return ""; }
  // colours the server knows for the account, onto this device (the live game's own key)
  function takeColours(code) {
    if (!code || !window.SilksPaint) return; const spec = SilksPaint.decode(code); if (!spec) return;
    write("tb-colours", { v: 1, spec, when: Date.now() }); if (typeof setColours === "function") { try { setColours(spec, false); } catch (e) {} }
  }

  async function signIn(name, password) {
    const r = await api("/login", { name, password });
    if (r.status === 200 && r.data.ok) {
      write(PK, { id: r.data.id, secret: r.data.token, name: r.data.name, ok: true, sent: r.data.colours || "" });
      write(SK, { name: r.data.name, at: Date.now() }); takeColours(r.data.colours); changed(); return "";
    }
    return r.status === 0 ? "No connection just now. Signing in needs signal, once; the game itself doesn't." : r.status === 429 ? "Too many tries. Wait a quarter of an hour, then try again." : "That name and password don't match.";
  }
  async function create(name, password) {
    const bad = nameProblem(name); if (bad) return bad; if (String(password || "").length < 8) return "Use a password of at least 8 characters.";
    const p = player(), code = window.MY && MY.code ? MY.code : (() => { try { const v = read("tb-colours"); return v && v.spec && window.SilksPaint ? SilksPaint.encode(v.spec) : undefined; } catch (e) { return undefined; } })();
    const r = await api("/signup", { id: p.id, secret: p.secret, name, password, colours: code });
    if (r.status === 200 && r.data.ok) { p.name = r.data.name; p.ok = true; write(PK, p); write(SK, { name: r.data.name, at: Date.now() }); changed(); return ""; }
    if (r.status === 0) return "No connection just now. Making an account needs signal, once; the game itself doesn't.";
    if (r.data.error === "taken") return "That name belongs to another stable. If it's yours, sign in instead.";
    if (r.data.error === "has password") return "This stable has a password already: sign in with it.";
    if (r.data.error === "name") return "That name can't be used. Try another.";
    if (r.data.error === "password") return "Use a password of at least 8 characters.";
    return "That didn't work. Try again in a moment.";
  }
  async function signOut() {
    const p = player(); api("/logout", { id: p.id, secret: p.secret }, 5000);
    write(SK, null); write(PK, null);   // (a new, nameless player for this device; its games and careers stay on it)
    changed();
  }

  // ---------------------------------------------------------------- careers in the account (gzipped, base64)
  // (24 Nov: the owner's iPhone closed the career page a second or two after it opened, signed in, as the start screen
  // copied the career up; the copy was gzipped through CompressionStream, which this Safari can fall over on. A career
  // is well inside the server's 2 MB as plain text, so it goes up as text; copies already in the account still unpack.)
  async function pack(obj) {
    const text = JSON.stringify(obj);
    if (text.length < 1500000 || typeof CompressionStream === "undefined") return "js:" + text;
    const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    let s = "", b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return "gz:" + btoa(s);
  }
  async function unpack(data) {
    if (data.startsWith("js:")) return JSON.parse(data.slice(3));
    const bin = atob(data.slice(3)), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  const who = () => { const p = player(); return { id: p.id, secret: p.secret }; };
  async function cloudList() { if (!signed()) return null; const r = await api("/saves", who(), 8000); return r.status === 200 ? r.data.saves : null; }
  async function cloudPut(slot, meta, obj) { if (!signed()) return false; const r = await api("/save", Object.assign(who(), { slot, meta, data: await pack(obj) }), 20000); return r.status === 200; }
  async function cloudGet(slot) { if (!signed()) return null; const r = await api("/load", Object.assign(who(), { slot }), 20000); return r.status === 200 ? await unpack(r.data.data) : null; }
  async function cloudDel(slot) { if (!signed()) return false; const r = await api("/unsave", Object.assign(who(), { slot }), 8000); return r.status === 200; }

  // ---------------------------------------------------------------- the sign-in sheet
  let BOX = null;
  function css() {
    if (document.getElementById("tbSignCss")) return;
    const st = document.createElement("style"); st.id = "tbSignCss";
    st.textContent = `.tbs{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(6,14,11,.72);backdrop-filter:blur(3px)}
.tbs-in{width:100%;max-width:420px;max-height:100%;overflow-y:auto;background:#f6f1e6;color:#1e2a24;border-radius:12px;padding:22px 22px 18px;box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:Nunito,system-ui,sans-serif}
.tbs-k{font-family:Jost,sans-serif;font-weight:600;font-size:11.5px;letter-spacing:.18em;text-transform:uppercase;color:#9a7a33}
.tbs h2{margin:4px 0 6px;font-family:"Crimson Pro",Georgia,serif;font-size:30px;line-height:1.05}
.tbs p{margin:0 0 12px;font-size:14.5px;line-height:1.45;color:#3b4a43}
.tbs label{display:block;margin:10px 0 5px;font-family:Jost,sans-serif;font-size:11.5px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#6c7a72}
.tbs input{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:11px 12px;border:1.5px solid rgba(0,0,0,.18);border-radius:8px;background:#fff;color:#1e2a24}
.tbs input:focus{outline:none;border-color:#3d7153}
.tbs .err{margin:10px 0 0;color:#9c3d33;font-size:14px;font-weight:700}.tbs .err:empty{display:none}
.tbs .go{display:block;width:100%;margin-top:16px;min-height:50px;border:0;border-radius:8px;background:#3d7153;color:#fff;font:inherit;font-weight:800;font-size:16.5px;cursor:pointer}
.tbs .go[disabled]{opacity:.6}
.tbs .alt{display:block;width:100%;margin-top:10px;border:0;background:none;color:#3d7153;font:inherit;font-weight:800;font-size:14.5px;cursor:pointer;padding:6px}
.tbs .x{float:right;border:0;background:none;font-size:26px;line-height:1;color:#6c7a72;cursor:pointer;margin:-6px -6px 0 0}
.tbs small{display:block;margin-top:12px;font-size:12.5px;line-height:1.4;color:#6c7a72}
.tbs-chip{display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(232,207,142,.55);background:rgba(9,20,16,.5);color:#f6f1e6;border-radius:20px;padding:7px 14px;font:600 13px Nunito,system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(3px)}
.tbs-chip b{color:#e8cf8e}.tbs-chip i{font-style:normal;opacity:.75}`;
    document.head.appendChild(st);
  }
  function close() { if (BOX) { BOX.remove(); BOX = null; } }
  function open(mode) {
    css(); close();
    const p = player(), has = !!(p.name && p.ok); mode = mode || (has ? "create" : "signin");
    BOX = document.createElement("div"); BOX.className = "tbs"; BOX.setAttribute("role", "dialog"); BOX.setAttribute("aria-modal", "true");
    const head = mode === "signin" ? { k: "Your account", t: "Sign in", p: "With your stable's name and password. This device becomes the same player: your name, colours and leaderboard place, and your careers." }
      : has ? { k: "Your account", t: `Keep ${esc(p.name)} safe`, p: "Give your stable a password, and you can sign in to it on any phone or computer, with your careers." }
      : { k: "Your account", t: "Make an account", p: "Your stable's name, as it shows on the leaderboard, and a password. Then sign in on any phone or computer, with your careers." };
    BOX.innerHTML = `<form class="tbs-in" novalidate><button class="x" type="button" data-x aria-label="Close">×</button><div class="tbs-k">${head.k}</div><h2>${head.t}</h2><p>${head.p}</p>
      <label for="tbsName">Your stable's name</label><input id="tbsName" autocomplete="username" autocapitalize="words" spellcheck="false" maxlength="20" value="${esc(mode === "signin" ? "" : p.name || "")}" ${mode !== "signin" && has ? "readonly" : ""}>
      <label for="tbsPw">Password${mode === "signin" ? "" : " <span style='text-transform:none;letter-spacing:0'>(8 or more characters)</span>"}</label><input id="tbsPw" type="password" autocomplete="${mode === "signin" ? "current-password" : "new-password"}" maxlength="100">
      <p class="err" id="tbsErr" role="alert"></p>
      <button class="go" type="submit">${mode === "signin" ? "Sign in" : has ? "Set the password" : "Make my account"}</button>
      <button class="alt" type="button" data-mode="${mode === "signin" ? "create" : "signin"}">${mode === "signin" ? (has ? `Or give ${esc(p.name)} a password` : "New here? Make an account") : "I have an account: sign in"}</button>
      <small>You never need to be online to play: the game saves on this device, and copies your careers to your account whenever there's signal.${mode === "signin" && has ? ` Signing in to another stable replaces ${esc(p.name)} on this device; its games stay here.` : ""}</small></form>`;
    document.body.appendChild(BOX);
    const f = BOX.querySelector("form"), err = BOX.querySelector("#tbsErr");
    BOX.addEventListener("click", (e) => { if (e.target === BOX || e.target.closest("[data-x]")) close(); const m = e.target.closest("[data-mode]"); if (m) open(m.dataset.mode); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault(); const go = f.querySelector(".go"), name = f.querySelector("#tbsName").value, pw = f.querySelector("#tbsPw").value;
      go.disabled = true; err.textContent = ""; const bad = mode === "signin" ? await signIn(name, pw) : await create(name, pw); go.disabled = false;
      if (bad) { err.textContent = bad; return; } close(); toastIt(mode === "signin" ? `Signed in: ${signed().name}` : `${signed().name} has a password now. Sign in with it on any device.`);
    });
    setTimeout(() => { const i = BOX && BOX.querySelector(mode !== "signin" && has ? "#tbsPw" : "#tbsName"); if (i) i.focus(); }, 30);
  }
  function toastIt(t) { if (typeof toast === "function") { try { toast(t); return; } catch (e) {} } const el = document.getElementById("toast"); if (el) { el.textContent = t; el.className = "tb-toast show"; setTimeout(() => (el.className = "tb-toast"), 2600); } }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && BOX) close(); });
  // a small chip for a page: "Sign in · play on any device", or "Signed in · Hollow Oak · Sign out"
  function chip() {
    css(); const s = signed(), p = player();
    return s ? `<button class="tbs-chip" type="button" data-tbsign="out">Signed in · <b>${esc(s.name)}</b> <i>· Sign out</i></button>`
      : `<button class="tbs-chip" type="button" data-tbsign="in">${p.name && p.ok ? `<b>${esc(p.name)}</b> <i>· add a password to play on any device</i>` : `Sign in <i>· play on any device</i>`}</button>`;
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-tbsign]"); if (!b) return; e.preventDefault();
    if (b.dataset.tbsign === "out") { if (b.dataset.armed) signOut().then(() => toastIt("Signed out. Your games stay on this device.")); else { b.dataset.armed = "1"; b.querySelector("i").textContent = " · tap again to sign out"; } }
    else open(); });
  window.TBSIGN = { player, signed, open, close, chip, signOut, onChange: (f) => listeners.push(f), cloudList, cloudPut, cloudGet, cloudDel, api };
})();
