/* Visual explainers: animated diagrams ("scene"), interactive charts ("line"), time lanes ("lanes") and ranked values ("bars").
   Content lives in content/visuals*.js as INFRA.visuals[lessonId] = [visual, ...]. Format: CONTENT_SCHEMA.md ("Visual explainer").
   INFRA.mountVisual(el, visual, lang) -> cleanup */
(function () {
  "use strict";
  const I = window.INFRA;
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const UI = {
    play: { en: "Play", he: "הפעל" }, pause: { en: "Pause", he: "עצור" }, prev: { en: "Previous step", he: "הצעד הקודם" }, next: { en: "Next step", he: "הצעד הבא" },
    step: { en: "Step", he: "צעד" }, table: { en: "Show the numbers", he: "הצג את המספרים" }, all: { en: "All steps as text", he: "כל הצעדים כטקסט" }
  };
  const HEB = /[\u0590-\u05FF]/;
  const still = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let uid = 0;

  I.mountVisual = function (el, v, lang) {
    const L = (o) => o == null ? "" : typeof o === "string" ? o : (o[lang] != null ? o[lang] : o.en);
    el.className = "viz";
    el.innerHTML = `<h3 class="viz-t">${esc(L(v.t))}</h3>${v.intro ? `<p class="viz-intro">${L(v.intro)}</p>` : ""}<div class="viz-b"></div>${v.note ? `<p class="viz-note">${L(v.note)}</p>` : ""}`;
    const box = el.querySelector(".viz-b");
    return ({ scene, line, lanes, bars, arch: I.mountArch }[v.kind] || scene)(box, v, L, lang);
  };

  // js/bidi.js can't work inside SVG, so every LTR run in a Hebrew label gets its own isolated tspan ("100 req/s" keeps its order)
  const inner = (s) => !HEB.test(s) ? esc(s) : s.split(/([A-Za-z0-9](?:[A-Za-z0-9 .,:\/=%+&-]*[A-Za-z0-9%])?)/).map((x, k) => k % 2 ? `<tspan style="direction:ltr;unicode-bidi:isolate">${esc(x)}</tspan>` : esc(x)).join("");
  // anchor is physical (start = text grows to the right). Browsers read it in the direction of the first character, so flip it only when that is Hebrew.
  const stext = (x, y, s, cls, anchor) => { const he = HEB.test(s), a = anchor || "middle"; return `<text x="${x}" y="${y}" class="${cls}" text-anchor="${he && !/^[A-Za-z0-9]/.test(s) ? { start: "end", end: "start", middle: "middle" }[a] : a}"${he ? ' direction="rtl"' : ""}>${inner(s)}</text>`; };

  /* ---------- scene: boxes, nodes and packets that move one step at a time ---------- */
  function scene(box, v, L) {
    const W = v.w || 720, H = v.h || 340, id = "vz" + (++uid), N = {};
    for (const [k, n] of Object.entries(v.nodes)) N[k] = { x: n[0], y: n[1], label: L(n[2]), sub: L(n[3] || ""), w: (n[4] && n[4].w) || 124, h: (n[4] && n[4].h) || 50 };
    // where the segment a->b leaves a's rectangle
    const edge = (a, b, gap) => {
      const dx = b.x - a.x, dy = b.y - a.y; if (!dx && !dy) return [a.x, a.y];
      const s = Math.min(dx ? (a.w / 2 + gap) / Math.abs(dx) : Infinity, dy ? (a.h / 2 + gap) / Math.abs(dy) : Infinity, 0.5);
      return [a.x + dx * s, a.y + dy * s];
    };
    const links = (v.links || []).map(([a, b]) => { const p = edge(N[a], N[b], 0), q = edge(N[b], N[a], 0); return `<line class="vl" data-l="${a}|${b}" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`; }).join("");
    box.innerHTML = `<div class="viz-scroll" dir="ltr" data-nobidi><svg viewBox="0 0 ${W} ${H}" style="min-width:${Math.min(W, 620)}px" aria-hidden="true">
        ${(v.boxes || []).map(b => `<rect class="vb" x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="4"/>${stext(b[0] + 12, b[1] + 21, L(b[4]), "vbt", "start")}`).join("")}
        ${links}<g class="vhot"></g>
        ${Object.entries(N).map(([k, n]) => `<g class="vn" data-n="${k}"><rect x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="4"/>${stext(n.x, n.y + 5, n.label, "vnt")}${stext(n.x, n.y + 16, n.sub, "vns")}<path class="vx" d="M${n.x - n.w / 2 + 6} ${n.y - n.h / 2 + 6}L${n.x + n.w / 2 - 6} ${n.y + n.h / 2 - 6}M${n.x + n.w / 2 - 6} ${n.y - n.h / 2 + 6}L${n.x - n.w / 2 + 6} ${n.y + n.h / 2 - 6}"/></g>`).join("")}
        <g class="vpk"></g></svg></div>
      <div class="viz-say" aria-live="polite"></div>
      <div class="viz-ctrl"><button class="btn small" data-v="prev" aria-label="${L(UI.prev)}">‹</button><button class="btn small primary" data-v="play"></button><button class="btn small" data-v="next" aria-label="${L(UI.next)}">›</button>
        <span class="viz-dots">${v.steps.map((_, i) => `<button data-i="${i}" aria-label="${L(UI.step)} ${i + 1}"></button>`).join("")}</span></div>
      <details class="viz-more"><summary>${L(UI.all)}</summary><ol>${v.steps.map(s => `<li>${L(s.say)}${s.pkt ? ` <code>${esc(s.pkt)}</code>` : ""}</li>`).join("")}</ol></details>`;
    const q = (s) => box.querySelector(s), say = q(".viz-say"), pk = q(".vpk"), hot = q(".vhot"), sc = q(".viz-scroll");
    let i = 0, raf = 0, timer = 0, playing = false;
    const paths = (st) => (st.go ? [].concat(st.go) : []).map(p => p.split(">").map(x => N[x]));

    function draw(animate) {
      const st = v.steps[i]; cancelAnimationFrame(raf); clearTimeout(timer);
      const subs = {}; for (let k = 0; k <= i; k++) Object.assign(subs, v.steps[k].set || {});
      const ps = paths(st), lit = new Set(st.hot || []);
      (st.go ? [].concat(st.go) : []).forEach(p => p.split(">").forEach(x => lit.add(x)));
      box.querySelectorAll(".vn").forEach(g => {
        const k = g.dataset.n, n = N[k], sub = subs[k] != null ? L(subs[k]) : n.sub, [a, b] = g.querySelectorAll("text");
        a.setAttribute("y", sub ? n.y - 3 : n.y + 5); b.setAttribute("y", n.y + 15); b.innerHTML = inner(sub); HEB.test(sub) ? b.setAttribute("direction", "rtl") : b.removeAttribute("direction");
        g.setAttribute("class", "vn" + (lit.has(k) ? " on" : "") + ((st.dead || []).includes(k) ? " dead" : ""));
      });
      const legs = [];
      hot.innerHTML = ps.map(p => p.slice(1).map((b, k) => { const a = edge(p[k], b, 2), c = edge(b, p[k], 5); return `<line class="vh${st.drop ? " bad" : ""}" x1="${a[0]}" y1="${a[1]}" x2="${c[0]}" y2="${c[1]}" marker-end="url(#${id}${st.drop ? "b" : "g"})"/>`; }).join("")).join("") +
        `<defs><marker id="${id}g" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z" class="vmk"/></marker><marker id="${id}b" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z" class="vmk bad"/></marker></defs>`;
      ps.forEach(p => { const pts = p.slice(1).flatMap((b, k) => [edge(p[k], b, 2), edge(b, p[k], 9)]); const seg = []; let len = 0;
        for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push([len, d, pts[k - 1], pts[k]]); len += d; }
        legs.push({ seg, len }); });
      pk.innerHTML = legs.map(() => `<circle r="7" class="vp${st.drop ? " bad" : ""}"/>`).join("");
      const dots = pk.querySelectorAll("circle");
      const put = (f) => legs.forEach((lg, k) => { const at = f * lg.len; const s = lg.seg.find(x => at <= x[0] + x[1]) || lg.seg[lg.seg.length - 1]; const r = s[1] ? Math.min(1, (at - s[0]) / s[1]) : 1;
        dots[k].setAttribute("cx", s[2][0] + (s[3][0] - s[2][0]) * r); dots[k].setAttribute("cy", s[2][1] + (s[3][1] - s[2][1]) * r); });
      say.innerHTML = `<b class="viz-n">${i + 1}</b><div>${L(st.say)}${st.pkt ? `<code class="viz-pkt" dir="ltr">${esc(st.pkt)}</code>` : ""}</div>`;
      box.querySelectorAll(".viz-dots button").forEach((d, k) => { d.classList.toggle("on", k === i); k === i ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current"); });
      q('[data-v="prev"]').disabled = i === 0; q('[data-v="next"]').disabled = i === v.steps.length - 1;
      q('[data-v="play"]').textContent = L(playing ? UI.pause : UI.play);
      const foc = ps[0] ? ps[0][ps[0].length - 1] : N[(st.hot || [])[0]];
      if (foc && sc.scrollWidth > sc.clientWidth + 4) sc.scrollTo({ left: foc.x * sc.scrollWidth / W - sc.clientWidth / 2, behavior: animate ? "smooth" : "auto" });
      const read = 1600 + L(st.say).replace(/<[^>]+>/g, "").length * 42;
      const after = () => { if (playing) timer = setTimeout(() => { if (!box.isConnected) return; if (i < v.steps.length - 1) { i++; draw(true); } else { playing = false; draw(false); } }, read); };
      if (!legs.length || !animate || still()) { put(1); after(); return; }
      const dur = Math.min(2600, 500 + Math.max(...legs.map(x => x.len)) * 3); let t0 = 0;
      const tick = (t) => { if (!t0) t0 = t; const f = Math.min(1, (t - t0) / dur); put(f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2); if (f < 1) raf = requestAnimationFrame(tick); else after(); };
      put(0); raf = requestAnimationFrame(tick);
    }
    q('[data-v="prev"]').onclick = () => { playing = false; i = Math.max(0, i - 1); draw(true); };
    q('[data-v="next"]').onclick = () => { playing = false; i = Math.min(v.steps.length - 1, i + 1); draw(true); };
    q('[data-v="play"]').onclick = () => { playing = !playing; if (playing && i === v.steps.length - 1) i = 0; draw(playing); };
    box.querySelectorAll(".viz-dots button").forEach(d => d.onclick = () => { playing = false; i = +d.dataset.i; draw(true); });
    draw(false);
    return () => { playing = false; cancelAnimationFrame(raf); clearTimeout(timer); };
  }

  // Charts are drawn at their real pixel width, so the text stays readable on a phone. Redraws when the width changes.
  const widthOf = (el) => Math.max(300, Math.min(720, Math.round(el.clientWidth) || 720));
  function onWidth(el, redraw) {
    if (!window.ResizeObserver) return null;
    let last = widthOf(el); const ro = new ResizeObserver(() => { const w = widthOf(el); if (w !== last) { last = w; redraw(); } });
    ro.observe(el); return () => ro.disconnect();
  }
  // drop every second tick until the labels fit
  const thin = (ticks, room, px) => { let t = ticks; while (t.length > 2 && room / (t.length - 1) < px) t = t.filter((_, i) => i % 2 === 0); return t; };

  /* ---------- sliders shared by line and lanes ---------- */
  function sliders(box, v, L, redraw) {
    const p = {}; (v.params || []).forEach(x => p[x.id] = x.val);
    const d = document.createElement("div"); d.className = "sim-controls viz-params";
    d.innerHTML = (v.params || []).map(x => `<label><span>${esc(L(x.label))}: <b dir="ltr">${x.val}</b></span><input type="range" data-p="${x.id}" min="${x.min}" max="${x.max}" step="${x.step}" value="${x.val}"></label>`).join("");
    if ((v.params || []).length) box.appendChild(d);
    d.querySelectorAll("input").forEach(inp => inp.oninput = () => { p[inp.dataset.p] = +inp.value; inp.parentNode.querySelector("b").textContent = inp.value; redraw(); });
    return p;
  }
  const nice = (n) => { const a = Math.abs(n); return a >= 1e9 ? +(n / 1e9).toFixed(1) + "B" : a >= 1e6 ? +(n / 1e6).toFixed(1) + "M" : a >= 1e4 ? +(n / 1e3).toFixed(1) + "K" : a >= 100 ? Math.round(n).toLocaleString("en-US") : a >= 1 ? String(+n.toFixed(1)) : n === 0 ? "0" : String(+n.toPrecision(2)); };

  /* ---------- line chart: y = f(x, params), crosshair, live table ---------- */
  function line(box, v, L) {
    let W = 720; const H = 330, M = { l: 62, r: 18, t: 16, b: 44 }, X = v.x, Y = v.y;
    const p = sliders(box, v, L, () => draw());
    const host = document.createElement("div"); box.appendChild(host);
    const fx = X.fmt || nice, fy = Y.fmt || nice;
    const sx = (x) => { const a = X.log ? Math.log(x / X.min) / Math.log(X.max / X.min) : (x - X.min) / (X.max - X.min); return M.l + a * (W - M.l - M.r); };
    const ix = (px) => { const a = Math.max(0, Math.min(1, (px - M.l) / (W - M.l - M.r))); return X.log ? X.min * Math.pow(X.max / X.min, a) : X.min + a * (X.max - X.min); };
    const sy = (y) => { const c = Math.max(Y.min, Math.min(Y.max, y)); const a = Y.log ? Math.log(c / Y.min) / Math.log(Y.max / Y.min) : (c - Y.min) / (Y.max - Y.min); return H - M.b - a * (H - M.b - M.t); };
    const multi = v.series.length > 1;
    host.innerHTML = `${multi ? `<div class="viz-leg">${v.series.map((s, k) => `<span><i class="c${k + 1}"></i>${esc(L(s.n))}</span>`).join("")}</div>` : ""}<div class="viz-yl">${esc(L(Y.label))}</div>
      <div class="viz-plot" dir="ltr" data-nobidi><svg role="img" tabindex="0"></svg><div class="viz-tip" hidden></div></div><div class="viz-xl">${esc(L(X.label))}</div>
      <details class="viz-more"><summary>${L(UI.table)}</summary><div class="viz-tb"></div></details>`;
    const svg = host.querySelector("svg"), tip = host.querySelector(".viz-tip"); svg.setAttribute("aria-label", L(v.t));
    let at = null;
    function draw() {
      W = widthOf(box); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const n = 160; let g = "";
      Y.ticks.forEach(y => g += `<line class="vg" x1="${M.l}" x2="${W - M.r}" y1="${sy(y)}" y2="${sy(y)}"/>` + stext(M.l - 8, sy(y) + 4, fy(y), "va", "end"));
      thin(X.ticks, W - M.l - M.r, 58).forEach(x => g += stext(sx(x), H - M.b + 20, fx(x), "va", sx(x) > W - 40 ? "end" : "middle"));
      (v.refs || []).forEach(r => { if (r.y != null) g += `<line class="vr" x1="${M.l}" x2="${W - M.r}" y1="${sy(r.y)}" y2="${sy(r.y)}"/>` + stext(W - M.r - 4, sy(r.y) - 6, L(r.label), "va", "end"); else { const rx = typeof r.x === "function" ? r.x(p) : r.x; if (rx >= X.min && rx <= X.max) g += `<line class="vr" x1="${sx(rx)}" x2="${sx(rx)}" y1="${M.t}" y2="${H - M.b}"/>` + stext(sx(rx) + (sx(rx) > W / 2 ? -6 : 6), M.t + 18, L(r.label), "va", sx(rx) > W / 2 ? "end" : "start"); } });
      v.series.forEach((s, k) => { let d = "", prev = null;
        for (let j = 0; j <= n; j++) { const x = ix(M.l + (W - M.l - M.r) * j / n), y = s.f(x, p); if (!isFinite(y) || (y > Y.max && prev === null) || y < 0) { prev = null; continue; } d += (prev === null ? "M" : "L") + sx(x).toFixed(1) + " " + sy(y).toFixed(1); prev = y; if (y > Y.max) break; }
        g += `<path class="vln c${k + 1}" d="${d}"/>`; });
      svg.innerHTML = g + `<g class="vcr"></g>`;
      const rows = v.table || X.ticks;
      host.querySelector(".viz-tb").innerHTML = `<table><tr><th>${esc(L(X.label))}</th>${v.series.map(s => `<th>${esc(L(s.n || Y.label))}</th>`).join("")}</tr>${rows.map(x => `<tr><td dir="ltr">${fx(x)}</td>${v.series.map(s => { const y = s.f(x, p); return `<td dir="ltr">${isFinite(y) && y >= 0 ? fy(y) : "∞"}</td>`; }).join("")}</tr>`).join("")}</table>`;
      cross();
    }
    function cross() {
      const c = svg.querySelector(".vcr"); if (at == null) { c.innerHTML = ""; tip.hidden = true; return; }
      const ys = v.series.map(s => s.f(at, p));
      c.innerHTML = `<line class="vcl" x1="${sx(at)}" x2="${sx(at)}" y1="${M.t}" y2="${H - M.b}"/>` + ys.map((y, k) => isFinite(y) && y >= 0 && y <= Y.max ? `<circle class="vd c${k + 1}" cx="${sx(at)}" cy="${sy(y)}" r="5"/>` : "").join("");
      const heb = HEB.test(L(v.t));
      tip.innerHTML = `<small>${esc(L(X.short || X.label))}: <b dir="ltr">${fx(at)}</b></small>` + v.series.map((s, k) => `<div>${multi ? `<i class="c${k + 1}"></i>` : ""}<b dir="ltr">${isFinite(ys[k]) && ys[k] >= 0 ? fy(ys[k]) : "∞"}</b> ${multi ? esc(L(s.n)) : ""}</div>`).join("");
      tip.dir = heb ? "rtl" : "ltr"; tip.hidden = false;
      const f = sx(at) / W; tip.style.left = f < .5 ? `calc(${f * 100}% + 14px)` : "auto"; tip.style.right = f < .5 ? "auto" : `calc(${(1 - f) * 100}% + 14px)`;
    }
    const mv = (e) => { const r = svg.getBoundingClientRect(); at = ix((e.clientX - r.left) / r.width * W); cross(); };
    svg.addEventListener("pointermove", mv); svg.addEventListener("pointerdown", mv);
    svg.addEventListener("pointerleave", () => { at = null; cross(); });
    svg.addEventListener("blur", () => { at = null; cross(); });
    svg.addEventListener("keydown", (e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); e.stopPropagation(); const px = at == null ? W / 2 : sx(at); at = ix(px + (e.key === "ArrowRight" ? 14 : -14)); cross(); });
    draw();
    return onWidth(box, draw);
  }

  /* ---------- lanes: what each actor is doing over time ---------- */
  function lanes(box, v, L) {
    const p = sliders(box, v, L, () => draw());
    const host = document.createElement("div"); box.appendChild(host);
    const RH = 34, ML = v.ml || 130, MT = 8;
    const kinds = v.legend; // [[cls, label], ...]
    function draw() {
      const W = widthOf(box), d = v.data(p), max = d.max || v.max, H = MT + d.rows.length * RH + 30, sx = (x) => ML + x / max * (W - ML - 14);
      const ticks = thin(d.ticks || v.ticks, W - ML - 14, 46);
      host.innerHTML = `<div class="viz-leg">${kinds.map(([c, n]) => `<span><i class="sq k-${c}"></i>${esc(L(n))}</span>`).join("")}</div>
        <div class="viz-scroll" dir="ltr" data-nobidi><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L(v.t))}">
        ${ticks.map(x => `<line class="vg" x1="${sx(x)}" x2="${sx(x)}" y1="${MT}" y2="${H - 24}"/>` + stext(sx(x), H - 8, x + (v.unit || ""), "va", sx(x) > W - 40 ? "end" : "middle")).join("")}
        ${d.rows.map((r, k) => stext(ML - 10, MT + k * RH + 21, L(r.n), "vlr", "end") + r.s.map(([a, b, c, tt]) => `<rect class="k-${c}" x="${sx(a) + 1}" y="${MT + k * RH + 6}" width="${Math.max(3, sx(b) - sx(a) - 2)}" height="22" rx="2"><title>${esc(L(tt || (kinds.find(z => z[0] === c) || [])[1]))}: ${nice(a)}–${nice(b)}${v.unit || ""}</title></rect>`).join("")).join("")}
        </svg></div>${d.say ? `<div class="viz-say one" aria-live="polite"><div>${L(d.say)}</div></div>` : ""}`;
    }
    draw(); return onWidth(box, draw);
  }

  /* ---------- bars: ranked values. log:true draws dots on a log axis (a bar needs a zero, a log scale has none) ---------- */
  function bars(box, v, L) {
    const fmt = v.fmt || nice, vals = v.rows.map(r => r[1]), max = v.max || Math.max(...vals), min = v.min || Math.min(...vals);
    const pos = (x) => v.log ? Math.log(x / min) / Math.log(max / min) * 100 : x / max * 100;
    box.innerHTML = `<div class="viz-bars${v.log ? " log" : ""}">${v.rows.map(r => `<div class="vbr"><div class="vbl">${esc(L(r[0]))}</div><div class="vbk" dir="ltr"><i style="${v.log ? `left:${pos(r[1])}%` : `width:${Math.max(.6, pos(r[1]))}%`}"></i><b style="left:${pos(r[1])}%"${pos(r[1]) > 78 ? ' class="in"' : ""}>${esc(r[3] || fmt(r[1]))}</b></div>${r[2] ? `<div class="vbn">${L(r[2])}</div>` : ""}</div>`).join("")}</div>`;
    return null;
  }
})();
