// Crash log (24 Nov 2026: the owner's iPhone, "A problem repeatedly occurred" on the front page and the career).
// Safari on a phone closes a page that runs out of memory without warning. This keeps a heartbeat and a short trail
// of what the page was doing in localStorage; a page that goes properly (pagehide) says so. If the next page to open
// finds no proper goodbye, it sends what it knows to /api/crash (the page, how long it had been open, the last steps,
// the screen and whether the page was in the background), so the crash can be found. Nothing personal is sent.
(function () {
  const K = "tb-life", now = () => Date.now(), page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  let prev = null; try { prev = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { prev = null; }
  const me = { t0: now(), beat: now(), page, clean: 0, hidden: 0, trail: [] };
  const put = () => { try { localStorage.setItem(K, JSON.stringify(me)); } catch (e) {} };
  const step = (s) => { me.trail.push(Math.round((now() - me.t0) / 1000) + "s " + String(s).slice(0, 80)); if (me.trail.length > 14) me.trail.shift(); me.beat = now(); put(); };
  if (prev && !prev.clean && now() - prev.beat < 6 * 3600e3) {
    const info = { page: prev.page, up: Math.round((prev.beat - prev.t0) / 1000), ago: Math.round((now() - prev.beat) / 1000), hidden: prev.hidden, trail: prev.trail,
      dpr: devicePixelRatio, screen: screen.width + "x" + screen.height, mem: navigator.deviceMemory || null, lite: document.documentElement.classList.contains("lite"), now: page };
    try { const b = JSON.stringify(info); if (!(navigator.sendBeacon && navigator.sendBeacon("/api/crash", b))) fetch("/api/crash", { method: "POST", body: b, keepalive: true }).catch(() => {}); } catch (e) {}
    window.TB_LASTCRASH = info;
  }
  put(); setInterval(() => { me.beat = now(); put(); }, 2000);
  addEventListener("pagehide", () => { me.clean = 1; put(); });
  addEventListener("pageshow", (e) => { if (e.persisted) { me.clean = 0; put(); } });   // (back from the back-forward cache)
  document.addEventListener("visibilitychange", () => { me.hidden = document.hidden ? 1 : 0; step(document.hidden ? "hidden" : "shown"); });
  addEventListener("error", (e) => step("error: " + (e.message || (e.target && (e.target.src || e.target.href)) || "?")), true);
  addEventListener("unhandledrejection", (e) => step("rejected: " + (e.reason && (e.reason.message || e.reason))));
  document.addEventListener("click", (e) => { const el = e.target.closest && e.target.closest("[data-act],button,a"); if (el) step("tap " + (el.dataset && el.dataset.act || el.id || el.textContent.trim().slice(0, 30))); }, true);
  addEventListener("load", () => step("loaded"));
  window.TBLOG = step;
})();
