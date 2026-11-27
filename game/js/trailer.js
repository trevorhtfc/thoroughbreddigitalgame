// The trailer on the front page (owner, 27 Nov: "embed the video in to the game home screen? As a trailer as it loads
// maybe with a skip button"). On a first visit to this device it opens over the cover as the game loads: the title card,
// a Watch button and Skip. Browsers only play sound after a tap, and the trailer is narrated, so it waits for that one
// tap rather than starting silent. Skip (or Escape) at any point, or the end of the film, fades it away to the cover,
// and it doesn't open by itself again (localStorage "tb-trailer"). "Watch the trailer" on the front page plays it again.
// ?trailer opens it every time (for checking); ?notrailer never.
(() => {
  const KEY = "tb-trailer", q = new URLSearchParams(location.search);
  const el = document.getElementById("trailer"); if (!el) return;
  const vid = document.getElementById("trailerVid"), play = document.getElementById("trailerPlay"), skip = document.getElementById("trailerSkip");
  const seen = () => { try { return localStorage.getItem(KEY) === "seen"; } catch (e) { return true; } };
  const mark = () => { try { localStorage.setItem(KEY, "seen"); } catch (e) {} };
  let open = false;
  function show(start) {
    open = true; el.hidden = false; el.classList.remove("going", "playing"); document.body.classList.add("trailer-up");
    if (!vid.getAttribute("src")) vid.setAttribute("src", vid.dataset.src);
    if (start) go();
  }
  function go() {
    el.classList.add("playing"); vid.muted = false; vid.currentTime = 0;
    const p = vid.play(); if (p && p.catch) p.catch(() => el.classList.remove("playing"));   // a browser that still says no: the Watch button stays
  }
  function close() {
    if (!open) return; open = false; mark(); el.classList.add("going");
    setTimeout(() => { vid.pause(); el.hidden = true; el.classList.remove("going", "playing"); document.body.classList.remove("trailer-up"); }, 650);
  }
  play.addEventListener("click", go);
  skip.addEventListener("click", close);
  vid.addEventListener("ended", close);
  vid.addEventListener("click", () => { if (vid.paused) vid.play(); else vid.pause(); });   // tap the film to pause or carry on
  document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") close(); });
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("#menuTrailer"); if (t) show(true); });
  // a first visit, a fresh one (not the page reloading for a course switch, which carries ?season=, nor a return within the visit)
  let fresh = true; try { fresh = !sessionStorage.getItem("tb-stage"); } catch (e) {}
  if (q.has("trailer") || (!q.has("notrailer") && !q.has("season") && !q.has("home") && fresh && !seen())) show(false);
  window.TRAILER = { show, close };
})();
