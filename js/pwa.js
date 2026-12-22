/* Installable app + offline: registers sw.js, shows the "Install app" button in the menu and the "new version" bar. */
(function () {
  const t = window.INFRA.helpers.t, $ = (s) => document.querySelector(s);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  // ---------- install ----------
  const btn = $("#installBtn");
  let prompt = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e; btn.hidden = false; });
  addEventListener("appinstalled", () => { prompt = null; btn.hidden = true; $("#installHint").hidden = true; });
  // iOS has no install prompt: the button explains the Share menu instead
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && !standalone) btn.hidden = false;
  btn.onclick = async () => {
    if (!prompt) { const h = $("#installHint"); h.hidden = !h.hidden; return; }
    const p = prompt; prompt = null; btn.hidden = true; // a prompt can be used once; the browser sends a new event if it is dismissed
    p.prompt();
  };

  // ---------- service worker ----------
  // Not on localhost, where it would serve old files while you edit; add ?sw to the URL to test it there.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!("serviceWorker" in navigator) || !isSecureContext || (local && !new URLSearchParams(location.search).has("sw"))) return;

  let reloading = false;
  function offerUpdate(reg) {
    $("#updateBar").hidden = false;
    $("#updateLater").onclick = () => { $("#updateBar").hidden = true; };
    $("#updateBtn").onclick = () => {
      if (!reg.waiting) { location.reload(); return; } // another tab already switched
      reloading = true; reg.waiting.postMessage("skipWaiting");
    };
  }
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloading) { reloading = false; location.reload(); } });

  async function start() {
    const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg);
    const watch = (w) => w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offerUpdate(reg); });
    watch(reg.installing);
    reg.addEventListener("updatefound", () => watch(reg.installing));
    let last = Date.now(); // an installed app can stay open for days
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - last > 3600e3) { last = Date.now(); reg.update().catch(() => {}); }
    });
    if (standalone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    // Fonts of the first visit were loaded before the worker was in control: store them too
    await navigator.serviceWorker.ready;
    const cache = await caches.open("infra-academy-fonts");
    for (const { name } of performance.getEntriesByType("resource"))
      if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(name) && !(await cache.match(name, { ignoreVary: true }))) await cache.add(name).catch(() => {});
  }
  const run = () => start().catch(e => console.warn("offline mode is off:", e));
  if (document.readyState === "complete") run(); else addEventListener("load", run);
})();
