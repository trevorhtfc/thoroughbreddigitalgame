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

  const tidy = (v) => String(v || "").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim();
  async function signIn(name, password) {
    name = tidy(name); if (!name) return "Type your stable's name.";
    if (!password) return "Type your password.";
    const r = await api("/login", { name, password });
    if (r.status === 200 && r.data.ok) {
      write(PK, { id: r.data.id, secret: r.data.token, name: r.data.name, ok: true, sent: r.data.colours || "" });
      write(SK, { name: r.data.name, at: Date.now() }); takeColours(r.data.colours); changed(); return "";
    }
    if (r.status === 0) return "No connection just now. Signing in needs signal, once; the game itself doesn't.";
    if (r.status === 429) return "Too many tries. Wait a quarter of an hour, then try again.";
    if (r.data.error === "no name") return `There's no stable called ${name}. Check the spelling: it's the name on the leaderboard.`;
    if (r.data.error === "no password") return `${name} hasn't got a password yet. On the device you play it on, open this box and choose "Add a password".`;
    return "That's the wrong password for " + name + ".";
  }
  async function create(name, password) {
    name = tidy(name); const bad = nameProblem(name); if (bad) return bad; if (String(password || "").length < 8) return "Use a password of at least 8 characters.";
    const p = player(), code = window.MY && MY.code ? MY.code : (() => { try { const v = read("tb-colours"); return v && v.spec && window.SilksPaint ? SilksPaint.encode(v.spec) : undefined; } catch (e) { return undefined; } })();
    const r = await api("/signup", { id: p.id, secret: p.secret, name, password, colours: code });
    if (r.status === 200 && r.data.ok) { p.name = r.data.name; p.ok = true; write(PK, p); write(SK, { name: r.data.name, at: Date.now() }); changed(); return ""; }
    if (r.status === 0) return "No connection just now. Making an account needs signal, once; the game itself doesn't.";
    // a name that has an account already: with its password, that's you, so sign in
    if (r.data.error === "taken") { const s2 = await signIn(name, password); return s2 ? `${name} is another stable's name. If it's yours, use Sign in with its password.` : ""; }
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
.tbs-tabs{display:flex;gap:4px;margin:10px 0 12px;padding:3px;border-radius:9px;background:rgba(0,0,0,.07)}
.tbs-tabs button{flex:1;min-height:40px;border:0;border-radius:7px;background:none;color:#4a5a52;font:inherit;font-weight:800;font-size:15px;cursor:pointer}
.tbs-tabs button.on{background:#fff;color:#1e2a24;box-shadow:0 1px 3px rgba(0,0,0,.15)}
.tbs-chip{display:inline-flex;align-items:center;gap:8px;border:1px solid rgba(232,207,142,.55);background:rgba(9,20,16,.5);color:#f6f1e6;border-radius:20px;padding:7px 14px;font:600 13px Nunito,system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(3px)}
.tbs-chip b{color:#e8cf8e}.tbs-chip i{font-style:normal;opacity:.75}`;
    document.head.appendChild(st);
  }
  function close() { if (BOX) { BOX.remove(); BOX = null; } }
  // (owner, 26 Nov: "I can't change the stable's name from TEST"; "entering my stable name and password but it doesn't
  // work"): the box opened on "Keep TEST safe" with the name fixed, and signing in was a small link. Now it has two tabs,
  // Sign in first, and the name can always be typed.
  function open(mode, name0) {
    css(); close();
    const p = player(), has = !!(p.name && p.ok); mode = mode === "create" ? "create" : "signin";
    BOX = document.createElement("div"); BOX.className = "tbs"; BOX.setAttribute("role", "dialog"); BOX.setAttribute("aria-modal", "true");
    const head = mode === "signin" ? { t: "Sign in", p: "Your stable's name (as it shows on the leaderboard) and its password. This device then becomes that stable: its name, colours, leaderboard place and careers." }
      : { t: has ? "Add a password" : "Make an account", p: has ? `Give this device's stable a password, then sign in to it on any phone or computer. To use a different name, type it here.` : "Your stable's name, as it shows on the leaderboard, and a password. Then sign in on any phone or computer, with your careers." };
    const nm = name0 != null ? name0 : mode === "signin" ? "" : p.name || "";
    BOX.innerHTML = `<form class="tbs-in" novalidate><button class="x" type="button" data-x aria-label="Close">×</button><div class="tbs-k">Your account</div>
      <div class="tbs-tabs" role="tablist"><button type="button" role="tab" aria-selected="${mode === "signin"}" class="${mode === "signin" ? "on" : ""}" data-mode="signin">Sign in</button><button type="button" role="tab" aria-selected="${mode === "create"}" class="${mode === "create" ? "on" : ""}" data-mode="create">${has ? "Add a password" : "New account"}</button></div>
      <h2>${head.t}</h2><p>${head.p}</p>
      <label for="tbsName">Your stable's name</label><input id="tbsName" autocomplete="username" autocapitalize="words" autocorrect="off" spellcheck="false" maxlength="20" value="${esc(nm)}">
      <label for="tbsPw">Password${mode === "signin" ? "" : " <span style='text-transform:none;letter-spacing:0'>(8 or more characters)</span>"}</label><input id="tbsPw" type="password" autocapitalize="off" autocorrect="off" autocomplete="${mode === "signin" ? "current-password" : "new-password"}" maxlength="100">
      <p class="err" id="tbsErr" role="alert"></p>
      <button class="go" type="submit">${mode === "signin" ? "Sign in" : has ? "Set the password" : "Make my account"}</button>
      ${has ? `<small>This device plays as <b>${esc(p.name)}</b>.${mode === "signin" ? ` Signing in to another stable replaces it on this device; its games stay here.` : ""}</small>` : ""}
      <small>You never need to be online to play: the game saves on this device, and copies your careers to your account whenever there's signal.</small></form>`;
    document.body.appendChild(BOX);
    const f = BOX.querySelector("form"), err = BOX.querySelector("#tbsErr");
    BOX.addEventListener("click", (e) => { if (e.target === BOX || e.target.closest("[data-x]")) close(); const m = e.target.closest("[data-mode]"); if (m && m.dataset.mode !== mode) open(m.dataset.mode, f.querySelector("#tbsName").value); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault(); const go = f.querySelector(".go"), name = f.querySelector("#tbsName").value, pw = f.querySelector("#tbsPw").value;
      go.disabled = true; err.textContent = ""; const bad = mode === "signin" ? await signIn(name, pw) : await create(name, pw); go.disabled = false;
      if (bad) { err.textContent = bad; return; } close(); toastIt(mode === "signin" || signed().name.toLowerCase() !== tidy(name).toLowerCase() ? `Signed in: ${signed().name}` : `${signed().name} has a password now. Sign in with it on any device.`);
    });
    setTimeout(() => { const i = BOX && BOX.querySelector(nm ? "#tbsPw" : "#tbsName"); if (i) i.focus(); }, 30);
  }
  function toastIt(t) { if (typeof toast === "function") { try { toast(t); return; } catch (e) {} } const el = document.getElementById("toast"); if (el) { el.textContent = t; el.className = "tb-toast show"; setTimeout(() => (el.className = "tb-toast"), 2600); } }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && BOX) close(); });
  // a small chip for a page: "Sign in · play on any device", or "Signed in · Hollow Oak · Sign out"
  function chip() {
    css(); const s = signed(), p = player();
    return s ? `<button class="tbs-chip" type="button" data-tbsign="out">Signed in · <b>${esc(s.name)}</b> <i>· Sign out</i></button>`
      : `<button class="tbs-chip" type="button" data-tbsign="in">${p.name && p.ok ? `<b>${esc(p.name)}</b> <i>· sign in, or add a password</i>` : `Sign in <i>· play on any device</i>`}</button>`;
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-tbsign]"); if (!b) return; e.preventDefault();
    if (b.dataset.tbsign === "out") { if (b.dataset.armed) signOut().then(() => toastIt("Signed out. Your games stay on this device.")); else { b.dataset.armed = "1"; b.querySelector("i").textContent = " · tap again to sign out"; } }
    else open(b.dataset.mode || "signin", b.dataset.name); });
  window.TBSIGN = { player, signed, open, close, chip, signOut, onChange: (f) => listeners.push(f), cloudList, cloudPut, cloudGet, cloudDel, api };
})();
