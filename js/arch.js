/* Architecture maps: the parts of a system in rows, with arrows, in three modes: explore, walk through, rebuild from memory.
   Data: INFRA.archs[designId] (content/arch*.js) or a lesson visual with kind: "arch". Format: CONTENT_SCHEMA.md ("Architecture map").
   There are no coordinates in the data: rows are laid out by CSS and the arrows are measured from the boxes, so it fits a phone too.
   INFRA.mountArch(box, spec, L) -> cleanup */
(function () {
  "use strict";
  const I = window.INFRA;
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const UI = {
    explore: { en: "Explore", he: "חקור" }, walk: { en: "Walk through", he: "עבור שלב-שלב" }, build: { en: "Rebuild from memory", he: "הרכב מהזיכרון" },
    tap: { en: "Tap a part to see why it is there and what happens without it.", he: "לחץ על רכיב כדי לראות למה הוא שם, ומה קורה בלעדיו." },
    why: { en: "Why it is there", he: "למה הוא כאן" }, fail: { en: "When it fails or is missing", he: "כשהוא נופל או חסר" },
    prev: { en: "Previous step", he: "הצעד הקודם" }, next: { en: "Next step", he: "הצעד הבא" },
    pick: { en: "Pick the part that belongs in the highlighted box.", he: "בחר את הרכיב שמתאים לתיבה המסומנת." },
    no: { en: "Not here. What you picked does this:", he: "לא כאן. התפקיד של מה שבחרת:" }, yes: { en: "Right.", he: "נכון." },
    done: { en: "The whole map is back. Wrong picks:", he: "כל המפה חזרה. בחירות שגויות:" }, again: { en: "Again", he: "שוב" },
    sync: { en: "waits for an answer", he: "מחכה לתשובה" }, async: { en: "in the background", he: "ברקע" }
  };
  const KINDS = { ext: { en: "outside", he: "חיצוני" }, svc: { en: "service", he: "שירות" }, queue: { en: "queue / stream", he: "תור / stream" }, data: { en: "data", he: "נתונים" } };
  let uid = 0;

  I.mountArch = function (box, v, L) {
    const id = "ar" + (++uid), keys = v.rows.flat(), N = v.nodes, links = v.links;
    const used = Object.keys(KINDS).filter(k => keys.some(n => N[n].k === k));
    const rowOf = {}; v.rows.forEach((r, i) => r.forEach((n, j) => rowOf[n] = { i, j, last: r.length - 1 }));
    box.innerHTML = `<div class="ar-modes">${["explore", "walk", "build"].map(m => `<button class="btn small" data-m="${m}">${L(UI[m])}</button>`).join("")}</div>
      <div class="ar"><svg class="ar-l" aria-hidden="true"></svg>${v.rows.map(r => `<div class="ar-row">${r.map(k => `<button class="an" data-n="${k}"></button>`).join("")}</div>`).join("")}</div>
      <div class="ar-leg">${used.map(k => `<span><i class="ak ${k}"></i>${L(KINDS[k])}</span>`).join("")}<span><i class="al"></i>${L(UI.sync)}</span>${links.some(l => l[2] === "async") ? `<span><i class="al async"></i>${L(UI.async)}</span>` : ""}</div>
      <div class="ar-say" aria-live="polite"></div>`;
    const ar = box.querySelector(".ar"), svg = box.querySelector(".ar-l"), say = box.querySelector(".ar-say");
    const el = {}; box.querySelectorAll(".an").forEach(b => el[b.dataset.n] = b);
    let mode = "explore", sel = null, step = 0, found = new Set(), wrong = 0, note = "", bank = [];

    const dir = (s) => /[\u0590-\u05FF]/.test(s) ? "rtl" : "ltr";
    const face = (k) => { const a = L(N[k].n), s = L(N[k].s); return `<i class="ak ${N[k].k}"></i><b dir="${dir(a)}">${esc(a)}</b>${s ? `<small dir="${dir(s)}">${esc(s)}</small>` : ""}`; };
    const card = (k) => `<h4>${esc(L(N[k].n))}</h4><p><b>${L(UI.why)}:</b> ${L(N[k].why)}</p><p><b>${L(UI.fail)}:</b> ${L(N[k].fail)}</p>`;

    // orthogonal arrows, measured from the boxes: straight down when possible, an elbow in the gap otherwise, the side margin when a row is skipped
    function lines() {
      const o = ar.getBoundingClientRect(); if (!o.width) return;
      const R = {}; for (const k of keys) { const r = el[k].getBoundingClientRect(); R[k] = { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, x: (r.left + r.right) / 2 - o.left, y: (r.top + r.bottom) / 2 - o.top }; }
      svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
      const lit = mode === "walk" ? v.steps[step].at : mode === "explore" && sel ? [sel] : [];
      const on = (a, b) => mode === "walk" ? lit.includes(a) && lit.includes(b) : lit.includes(a) || lit.includes(b);
      const lane = { l: 0, r: 0 }, elbows = {};
      const G = 9; // room for the arrow head
      const out = links.map(([a, b, how]) => {
        const A = R[a], B = R[b], ra = rowOf[a], rb = rowOf[b], both = how === "both"; let d;
        if (ra.i === rb.i) { const s = A.x < B.x ? 1 : -1; d = `M${(s > 0 ? A.r : A.l) + (both ? s * G : 0)} ${A.y}H${(s > 0 ? B.l : B.r) - s * G}`; }
        else if (Math.abs(ra.i - rb.i) === 1) {
          const dn = rb.i > ra.i, s = dn ? 1 : -1, y1 = (dn ? A.b : A.t) + (both ? s * G : 0), y2 = (dn ? B.t : B.b) - s * G, inA = B.x > A.l + 10 && B.x < A.r - 10, inB = A.x > B.l + 10 && A.x < B.r - 10;
          const w = A.r - A.l < B.r - B.l;
          if (inA || inB) { const x = inA && inB ? (w ? A.x : B.x) : inA ? B.x : A.x; d = `M${x} ${y1}V${y2}`; }
          else { const g = Math.min(ra.i, rb.i), e = elbows[g] = elbows[g] || []; if (!e.includes(a)) e.push(a); const top = Math.min(y1, y2), m = top + 9 + e.indexOf(a) * 8; d = `M${A.x} ${y1}V${m}H${B.x}V${y2}`; }
        } else { const right = ra.j === ra.last && rb.j === rb.last, q = right ? "r" : "l", n = lane[q]++, x = right ? o.width - 3 - n * 9 : 3 + n * 9, e = right ? A.r : A.l, f = right ? B.r : B.l, s = right ? 1 : -1;
          d = `M${e} ${A.y + 8}H${x}V${B.y - 8}H${f + s * G}`; }
        const c = on(a, b) ? "on" : "";
        return [c, `<path class="${c}${how === "async" ? " async" : ""}" d="${d}" marker-end="url(#${id}${c})"${both ? ` marker-start="url(#${id}${c})"` : ""}/>`];
      });
      const mk = (c) => `<marker id="${id}${c}" viewBox="0 0 8 8" refX="0.5" refY="4" markerWidth="${c ? 9 : 8}" markerHeight="${c ? 9 : 8}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path class="mk ${c}" d="M0 0L8 4L0 8z"/></marker>`;
      svg.innerHTML = `<defs>${mk("")}${mk("on")}</defs>` + out.sort((x, y) => x[0].length - y[0].length).map(x => x[1]).join("");
    }

    function draw() {
      box.querySelectorAll("[data-m]").forEach(b => { b.classList.toggle("primary", b.dataset.m === mode); b.setAttribute("aria-pressed", b.dataset.m === mode); });
      const at = mode === "walk" ? v.steps[step].at : [sel];
      for (const k of keys) {
        const hid = mode === "build" && !found.has(k);
        el[k].innerHTML = hid ? "<b>?</b>" : face(k);
        el[k].className = "an " + N[k].k + (at.includes(k) ? " on" : "") + (hid ? " hid" : "") + (mode === "walk" && !at.includes(k) ? " dim" : "");
      }
      if (mode === "explore") say.innerHTML = sel ? card(sel) : `<p class="muted">${L(UI.tap)}</p>`;
      else if (mode === "walk") {
        say.innerHTML = `<div class="viz-say"><b class="viz-n">${step + 1}</b><div>${L(v.steps[step].say)}</div></div><div class="viz-ctrl"><button class="btn small" data-g="-1" aria-label="${L(UI.prev)}"${step ? "" : " disabled"}>‹</button><button class="btn small primary" data-g="1" aria-label="${L(UI.next)}"${step < v.steps.length - 1 ? "" : " disabled"}>›</button><span class="muted small" dir="ltr">${step + 1} / ${v.steps.length}</span></div>`;
        say.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { step += +b.dataset.g; draw(); });
      } else if (found.size === keys.length) {
        say.innerHTML = `${note}<p><b>${L(UI.done)} ${wrong}</b></p><button class="btn small" data-again>${L(UI.again)}</button>`;
        say.querySelector("[data-again]").onclick = () => start();
      } else {
        say.innerHTML = `${note || `<p>${L(UI.pick)}</p>`}<div class="ar-bank">${bank.filter(k => !found.has(k)).map(k => `<button class="btn small" data-p="${k}">${esc(L(N[k].n))}</button>`).join("")}</div>`;
        say.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
          const p = b.dataset.p;
          if (p === sel) { found.add(p); note = `<p><b class="ok">${L(UI.yes)}</b> ${L(N[p].why)}</p>`; sel = keys.find(k => !found.has(k)) || null; }
          else { wrong++; note = `<p><b class="no">${L(UI.no)}</b> ${L(N[p].why)}</p>`; }
          draw();
        });
      }
      lines();
    }
    function start() { found = new Set(); wrong = 0; note = ""; sel = keys[0]; bank = keys.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); draw(); }
    box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; sel = null; step = 0; mode === "build" ? start() : draw(); });
    keys.forEach(k => el[k].onclick = () => {
      if (mode === "build") { if (!found.has(k)) { sel = k; note = ""; } }
      else { mode = "explore"; sel = sel === k ? null : k; }
      draw();
      // the text panel is sticky: keep the tapped box visible above it
      requestAnimationFrame(() => { el[k].style.scrollMarginBlock = `80px ${say.offsetHeight + 80}px`; el[k].scrollIntoView({ block: "nearest" }); });
    });
    draw();
    const ro = window.ResizeObserver ? new ResizeObserver(lines) : null; if (ro) ro.observe(ar);
    return () => ro && ro.disconnect();
  };
})();
