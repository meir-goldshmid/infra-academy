/* GPS & navigation simulators, drawn on canvas:
   trilat  - pseudoranges, the receiver clock, satellite geometry (DOP) and noise
   route   - a city grid: Dijkstra vs A* vs over-greedy A*, with a traffic jam
   fusion  - a car through a tunnel: GPS fixes, dead reckoning drift, and a Kalman filter that blends them */
(function () {
  "use strict";
  const I = window.INFRA; I.sims = I.sims || {};
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#888";
  const T = (H) => (en, he) => H.lang === "he" ? he : en;
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const metric = (label, value, cls) => `<div class="metric ${cls || ""}"><small>${label}</small><b dir="ltr">${value}</b></div>`;
  const slider = (id, label, min, max, step, val) => `<label>${label} <b id="${id}V" dir="ltr">${val}</b><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  // fixed pseudo-random numbers, so a picture can be reproduced; seed changes on "new noise"
  const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const gauss = (r) => { const u = Math.max(1e-9, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // canvas text: direction from the first strong letter, physical alignment (left/right/center) so Hebrew and mixed labels keep their order
  const txt = (c, s, x, y, align) => { c.direction = /^[^A-Za-z]*[\u0590-\u05FF]/.test(s) ? "rtl" : "ltr"; c.textAlign = align || "left"; c.fillText(s, x, y); c.textAlign = "left"; c.direction = "ltr"; };
  // a canvas with a fixed logical size (LW x LH) that scales to the width of its box
  function board(host, LW, LH) {
    const cv = document.createElement("canvas");
    cv.style.cssText = "width:100%;display:block;border-radius:4px;background:var(--surface-2);touch-action:none";
    host.appendChild(cv);
    const fit = () => { const w = host.clientWidth || LW, dpr = window.devicePixelRatio || 1, h = w * LH / LW; cv.style.height = h + "px"; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const c = cv.getContext("2d"); c.setTransform(w * dpr / LW, 0, 0, w * dpr / LW, 0, 0); c.direction = "ltr"; return c; };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * LW / r.width, (e.clientY - r.top) * LH / r.height]; };
    return { cv, fit, pos };
  }
  // solve A x = b for a small square system (Gaussian elimination with pivoting)
  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function inverse(A) { const n = A.length; const cols = []; for (let j = 0; j < n; j++) { const e = Array(n).fill(0); e[j] = 1; const c = solve(A, e); if (!c) return null; cols.push(c); } return A.map((_, i) => cols.map(c => c[i])); }

  /* =========================================================== 1. Trilateration */
  I.sims.trilat = {
    icon: "🛰", track: "gps",
    title: { en: "Trilateration lab: find yourself from satellite clocks", he: "מעבדת trilateration: למצוא את עצמך משעונים של לוויינים" },
    desc: { en: "Drag the receiver. Each circle is one satellite's measured distance. Add a receiver clock error, noise and a bad satellite layout, and see when the circles stop meeting and how the solver recovers.", he: "גרור את המקלט. כל עיגול הוא המרחק שנמדד מלוויין אחד. הוסף שגיאת שעון במקלט, רעש ופריסה גרועה של לוויינים, וראה מתי העיגולים מפסיקים להיפגש ואיך ה-solver מתאושש." },
    mount(el, H) {
      const t = T(H), LW = 720, LH = 400;
      el.innerHTML = `<div class="sim-controls">
        <label>${t("Satellites", "לוויינים")}<select id="tn"><option value="3">3</option><option value="4" selected>4</option><option value="5">5</option></select></label>
        <label>${t("Layout", "פריסה")}<select id="tl"><option value="spread">${t("Spread across the sky", "פזורים על פני השמיים")}</option><option value="bunch">${t("Bunched together", "צפופים באותו אזור")}</option></select></label>
        ${slider("tb", t("Receiver clock error (toy µs)", "שגיאת השעון במקלט (µs בקנה מידה של צעצוע)"), -40, 40, 1, 18)}
        ${slider("tz", t("Noise: atmosphere + multipath (m)", "רעש: אטמוספרה ו-multipath (מטר)"), 0, 20, 1, 0)}
        <label><span><input type="checkbox" id="tc" checked> ${t("Solve for the clock too", "לפתור גם את השעון")}</span></label>
        <button class="btn small" id="tr">🎲 ${t("New noise", "רעש חדש")}</button>
      </div><div id="tbd"></div><div class="sim-out" id="to"></div><div class="sim-lesson" id="tlz" aria-live="polite"></div>`;
      const $ = (s) => el.querySelector(s), B = board($("#tbd"), LW, LH);
      // toy scale: 1 px = 1 m, and the toy "µs" is 3 m so the circles stay on screen (the real one is 300 m)
      const M_PER_US = 3;
      const LAY = { spread: [[60, 40], [660, 50], [360, 18], [140, 380], [610, 372]], bunch: [[300, 24], [370, 18], [440, 30], [335, 58], [410, 60]] };
      let rx = [380, 250], seed = 7, drag = false;
      const sats = () => LAY[$("#tl").value].slice(0, +$("#tn").value).map(([x, y]) => ({ x, y }));
      function compute() {
        const S = sats(), b = +$("#tb").value * M_PER_US, nz = +$("#tz").value, r = rnd(seed);
        S.forEach(s => { s.true = Math.hypot(s.x - rx[0], s.y - rx[1]); s.rho = s.true + b + nz * gauss(r); });
        const clock = $("#tc").checked, n = clock ? 3 : 2;
        // Gauss-Newton least squares on (x, y[, clock bias])
        let x = [360, 200, 0];
        for (let it = 0; it < 30; it++) {
          const G = [], dz = [];
          S.forEach(s => { const d = Math.max(1e-6, Math.hypot(x[0] - s.x, x[1] - s.y)); G.push([(x[0] - s.x) / d, (x[1] - s.y) / d, 1].slice(0, n)); dz.push(s.rho - (d + (clock ? x[2] : 0))); });
          const GtG = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => G.reduce((a, g) => a + g[i] * g[j], 0)));
          const Gtz = Array.from({ length: n }, (_, i) => G.reduce((a, g, k) => a + g[i] * dz[k], 0));
          const step = solve(GtG, Gtz); if (!step) break;
          for (let i = 0; i < n; i++) x[i] += step[i];
          if (Math.hypot(...step) < 1e-4) break;
        }
        // DOP at the true position, with the clock as an unknown (that's how a real receiver sees it)
        const G = S.map(s => { const d = Math.hypot(rx[0] - s.x, rx[1] - s.y) || 1; return [(rx[0] - s.x) / d, (rx[1] - s.y) / d, 1]; });
        const Q = S.length >= 3 ? inverse(Array.from({ length: 3 }, (_, i) => Array.from({ length: 3 }, (_, j) => G.reduce((a, g) => a + g[i] * g[j], 0)))) : null;
        const hdop = Q ? Math.sqrt(Math.max(0, Q[0][0] + Q[1][1])) : Infinity;
        const res = Math.sqrt(S.reduce((a, s) => { const d = Math.hypot(x[0] - s.x, x[1] - s.y) + (clock ? x[2] : 0); return a + (s.rho - d) ** 2; }, 0) / S.length);
        return { S, b, fix: x, clock, err: Math.hypot(x[0] - rx[0], x[1] - rx[1]), hdop, res, nz };
      }
      function draw() {
        const c = B.fit(), R = compute(), cols = [css("--accent2"), css("--warn"), css("--accent"), css("--bad"), css("--gold")];
        c.clearRect(0, 0, LW, LH);
        R.S.forEach((s, i) => {
          c.strokeStyle = cols[i]; c.lineWidth = 2; c.globalAlpha = .9; c.beginPath(); c.arc(s.x, s.y, Math.max(1, s.rho), 0, 2 * Math.PI); c.stroke();
          c.setLineDash([3, 5]); c.globalAlpha = .35; c.beginPath(); c.arc(s.x, s.y, s.true, 0, 2 * Math.PI); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
        });
        R.S.forEach((s, i) => { c.fillStyle = cols[i]; c.fillRect(s.x - 9, s.y - 6, 18, 12); c.fillRect(s.x - 20, s.y - 2, 9, 4); c.fillRect(s.x + 11, s.y - 2, 9, 4); c.fillStyle = css("--text"); c.font = "bold 12px sans-serif"; c.fillText("SV" + (i + 1), s.x + 13, s.y + 18); });
        // the true receiver
        c.fillStyle = css("--text"); c.beginPath(); c.arc(rx[0], rx[1], 7, 0, 2 * Math.PI); c.fill();
        c.font = "12px sans-serif"; txt(c, t("you (drag me)", "אתה (גרור אותי)"), rx[0] + 10, rx[1] - 10);
        // the solved fix
        const [fx, fy] = R.fix; c.strokeStyle = css("--bad"); c.lineWidth = 3; c.beginPath(); c.moveTo(fx - 9, fy - 9); c.lineTo(fx + 9, fy + 9); c.moveTo(fx + 9, fy - 9); c.lineTo(fx - 9, fy + 9); c.stroke();
        c.fillStyle = css("--bad"); c.font = "bold 12px sans-serif"; txt(c, t("computed fix", "המיקום שחושב"), fx + 12, fy + 16);
        const good = R.err < 3 ? "good" : R.err < 15 ? "" : "bad";
        $("#to").innerHTML = metric(t("Position error", "שגיאת מיקום"), fmt(R.err, 1) + " m", good) + metric("HDOP", isFinite(R.hdop) ? fmt(R.hdop, 1) : "∞", R.hdop > 4 ? "bad" : R.hdop < 2 ? "good" : "") +
          metric(t("Clock error (true → solved)", "שגיאת שעון (אמיתי ← מחושב)"), R.clock ? `${fmt(R.b, 0)} → ${fmt(R.fix[2], 1)} m` : t("not solved", "לא נפתר")) + metric(t("Residual (RMS)", "שארית (RMS)"), fmt(R.res, 1) + " m", R.res > 5 ? "bad" : "");
        const n = R.S.length;
        let msg;
        if (!R.clock && Math.abs(R.b) > 0) msg = t("❌ The clock isn't solved, so every distance is too long (or short) by the same amount. The circles can't meet, and the fix is pulled away. Tick \"Solve for the clock too\": the shared error becomes one more unknown.", "❌ השעון לא נפתר, אז כל המרחקים ארוכים (או קצרים) באותה כמות. העיגולים לא יכולים להיפגש, והמיקום נמשך הצידה. סמן \"לפתור גם את השעון\": השגיאה המשותפת הופכת לעוד נעלם.");
        else if (R.clock && n === 3 && R.nz === 0) msg = t("✅ Three unknowns (x, y, clock), three satellites: exactly enough in this flat 2D world. The real world has a z too, so a real receiver needs 4. Note that the dashed true circles meet at you; the solid measured ones are all shifted by the clock error, and the solver removed it.", "✅ שלושה נעלמים (x, y ושעון), שלושה לוויינים: בדיוק מספיק בעולם השטוח הזה. בעולם האמיתי יש גם גובה, ולכן מקלט אמיתי צריך 4. שים לב שהעיגולים המקווקווים האמיתיים נפגשים אצלך; העיגולים המלאים, שנמדדו, כולם מוזזים בשגיאת השעון, וה-solver הוריד אותה.");
        else if (R.hdop > 4) msg = t("⚠️ Bunched satellites: every circle crosses yours at almost the same angle, so a small range error slides the fix a long way. That's a high DOP. Same noise, much bigger error. Switch to \"spread\".", "⚠️ לוויינים צפופים: כל העיגולים חוצים את המיקום שלך כמעט באותה זווית, ולכן שגיאת מרחק קטנה מזיזה את המיקום רחוק. זה DOP גבוה. אותו רעש, שגיאה גדולה בהרבה. עבור ל\"פזורים\".");
        else if (R.nz > 0 && n >= 4) msg = t("📐 With noise no point fits every circle, so the solver takes the least-squares compromise. The residual tells the receiver how well the measurements agree; a big one means a bad satellite (that's how RAIM finds a faulty or fake signal).", "📐 עם רעש אין נקודה שמתאימה לכל העיגולים, אז ה-solver לוקח את הפשרה של least squares. השארית אומרת למקלט כמה המדידות מסכימות; שארית גדולה מעידה על לוויין בעייתי (ככה RAIM מוצא אות תקול או מזויף).");
        else msg = t("🎯 Try: untick the clock, then tick it again. Set 3 satellites and add noise: with no extra satellite the solver can't tell noise from position. Then bunch the satellites.", "🎯 נסה: בטל את סימון השעון ואז סמן שוב. בחר 3 לוויינים והוסף רעש: בלי לוויין נוסף ה-solver לא יכול להבדיל בין רעש למיקום. ואז צופף את הלוויינים.");
        $("#tlz").innerHTML = msg;
      }
      ["tb", "tz"].forEach(id => $("#" + id).oninput = (e) => { $("#" + id + "V").textContent = e.target.value; draw(); });
      ["tn", "tl", "tc"].forEach(id => $("#" + id).onchange = draw);
      $("#tr").onclick = () => { seed = (seed * 48271 + 11) % 2147483647; draw(); };
      B.cv.onpointerdown = (e) => { const [x, y] = B.pos(e); if (Math.hypot(x - rx[0], y - rx[1]) < 40) { drag = true; B.cv.setPointerCapture(e.pointerId); } else { rx = [x, y]; draw(); } };
      B.cv.onpointermove = (e) => { if (!drag) return; const [x, y] = B.pos(e); rx = [Math.max(20, Math.min(LW - 20, x)), Math.max(20, Math.min(LH - 20, y))]; draw(); };
      B.cv.onpointerup = () => { drag = false; };
      const onR = () => draw(); window.addEventListener("resize", onR);
      draw();
      return () => window.removeEventListener("resize", onR);
    }
  };

  /* =========================================================== 2. Route finding */
  I.sims.route = {
    icon: "🗺", track: "gps",
    title: { en: "Route finder: Dijkstra vs A*", he: "מציאת מסלול: Dijkstra מול A*" },
    desc: { en: "A small city: streets, a fast highway and buildings. Watch each algorithm explore the map, click to move the destination, and drop a traffic jam on the highway.", he: "עיר קטנה: רחובות, כביש מהיר ובניינים. ראה איך כל אלגוריתם סורק את המפה, לחץ כדי להזיז את היעד, והוסף פקק על הכביש המהיר." },
    mount(el, H) {
      const t = T(H), C = 30, R = 16, CS = 24, LW = C * CS, LH = R * CS;
      el.innerHTML = `<div class="sim-controls">
        <label>${t("Algorithm", "אלגוריתם")}<select id="ra"><option value="dij">Dijkstra</option><option value="astar" selected>A*</option><option value="greedy">${t("A* with an over-eager guess (×3)", "A* עם ניחוש אופטימי מדי (×3)")}</option></select></label>
        <label><span><input type="checkbox" id="rj"> ${t("Traffic jam on the highway", "פקק על הכביש המהיר")}</span></label>
        ${slider("rs", t("Animation speed", "מהירות אנימציה"), 1, 40, 1, 8)}
        <button class="btn small" id="rg">▶ ${t("Find route", "מצא מסלול")}</button>
      </div><div id="rbd"></div><div class="sim-out" id="ro"></div><div class="sim-lesson" id="rlz" aria-live="polite"></div>`;
      const $ = (s) => el.querySelector(s), B = board($("#rbd"), LW, LH);
      // the map: 0 street (30 km/h), 1 highway (90 km/h), 2 building
      const g = Array.from({ length: R }, () => Array(C).fill(0)), r0 = rnd(4242);
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) if (x % 4 && y % 3 && r0() < .82) g[y][x] = 2;
      for (let x = 1; x < C - 1; x++) g[12][x] = 1;            // the highway along the bottom
      for (let y = 3; y <= 12; y++) { g[y][1] = 1; g[y][28] = 1; } // ramps
      for (let x = 12; x <= 15; x++) for (let y = 4; y <= 8; y++) g[y][x] = 2; // a park in the middle
      const start = [0, 1]; let goal = [C - 2, 0];
      const JAM = (x, y) => $("#rj").checked && y === 12 && x >= 10 && x <= 20;
      const cost = (x, y) => (g[y][x] === 1 ? 1 / 3 : 1) * (JAM(x, y) ? 9 : 1); // minutes-ish per cell
      let run = null, raf = 0;
      function plan() {
        const alg = $("#ra").value, w = alg === "dij" ? 0 : alg === "astar" ? 1 : 3;
        const hmin = 1 / 3; // cheapest possible cost per cell (highway), so A* never over-estimates
        const h = (x, y) => w * hmin * (Math.abs(x - goal[0]) + Math.abs(y - goal[1]));
        const dist = new Map(), prev = new Map(), done = new Set(), open = [[h(...start), 0, start[0], start[1]]], order = [];
        const key = (x, y) => y * C + x; dist.set(key(...start), 0);
        while (open.length) {
          let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
          const [, d, x, y] = open.splice(bi, 1)[0], k = key(x, y);
          if (done.has(k)) continue; done.add(k); order.push([x, y]);
          if (x === goal[0] && y === goal[1]) break;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C || ny >= R || g[ny][nx] === 2) continue;
            const nd = d + cost(nx, ny), nk = key(nx, ny);
            if (!dist.has(nk) || nd < dist.get(nk) - 1e-9) { dist.set(nk, nd); prev.set(nk, k); open.push([nd + h(nx, ny), nd, nx, ny]); }
          }
        }
        const path = []; let k = key(...goal); if (dist.has(k)) { while (k !== undefined) { path.unshift([k % C, Math.floor(k / C)]); k = prev.get(k); } }
        return { order, path, total: dist.get(key(...goal)), alg };
      }
      function paint(n) {
        const c = B.fit(); c.clearRect(0, 0, LW, LH);
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          c.fillStyle = g[y][x] === 2 ? css("--border") : g[y][x] === 1 ? (JAM(x, y) ? css("--bad") : css("--accent2")) : css("--surface");
          c.globalAlpha = g[y][x] === 1 ? .55 : 1; c.fillRect(x * CS + 1, y * CS + 1, CS - 2, CS - 2); c.globalAlpha = 1;
        }
        if (run) {
          c.fillStyle = css("--hi"); c.globalAlpha = .55;
          run.order.slice(0, n).forEach(([x, y]) => c.fillRect(x * CS + 4, y * CS + 4, CS - 8, CS - 8)); c.globalAlpha = 1;
          if (n >= run.order.length && run.path.length) {
            c.strokeStyle = css("--sign"); c.lineWidth = 6; c.lineJoin = "round"; c.beginPath();
            run.path.forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, x * CS + CS / 2, y * CS + CS / 2)); c.stroke();
          }
        }
        const dot = ([x, y], col, label) => { c.fillStyle = col; c.beginPath(); c.arc(x * CS + CS / 2, y * CS + CS / 2, 9, 0, 2 * Math.PI); c.fill(); c.fillStyle = "#fff"; c.font = "bold 11px sans-serif"; c.textAlign = "center"; c.fillText(label, x * CS + CS / 2, y * CS + CS / 2 + 4); c.textAlign = "start"; };
        dot(start, css("--text"), "A"); dot(goal, css("--bad"), "B");
      }
      function report() {
        if (!run) return;
        const mins = run.total == null ? "—" : fmt(run.total * 0.4, 1) + " min";
        $("#ro").innerHTML = metric(t("Intersections explored", "צמתים שנסרקו"), fmt(run.order.length), run.order.length > 250 ? "bad" : "good") + metric(t("Route time", "זמן המסלול"), mins) + metric(t("Route length (cells)", "אורך המסלול (משבצות)"), fmt(Math.max(0, run.path.length - 1)));
        const msg = {
          dij: t("Dijkstra grows a circle of \"already know the fastest way here\" in every direction, including away from B. Correct, but it explores almost the whole city. Switch to A*.", "Dijkstra מגדל עיגול של \"כבר יודע את הדרך המהירה לכאן\" לכל הכיוונים, גם הרחק מ-B. נכון, אבל סורק כמעט את כל העיר. עבור ל-A*."),
          astar: t("A* adds a guess of the remaining time (straight-line distance at highway speed). The guess never over-estimates, so the route is still the fastest, and the search leans toward B. Now turn on the traffic jam: the route changes, because the weights changed.", "A* מוסיף ניחוש של הזמן שנשאר (מרחק בקו ישר במהירות של כביש מהיר). הניחוש אף פעם לא מגזים, אז המסלול עדיין הכי מהיר, והחיפוש נוטה לכיוון B. עכשיו הפעל את הפקק: המסלול משתנה, כי המשקלים השתנו."),
          greedy: t("The guess is now 3× too optimistic about the distance left, so A* rushes toward B. It explores less, but it may lock in a slower route (compare the minutes with plain A*). Real routers use exact speed-ups (contraction hierarchies) instead.", "הניחוש עכשיו גדול פי 3 מדי, אז A* ממהר ל-B. הוא סורק פחות, אבל עלול לבחור מסלול איטי יותר (השווה את הדקות ל-A* רגיל). מנועי ניווט אמיתיים משתמשים בהאצות מדויקות (contraction hierarchies) במקום זה.")
        }[run.alg];
        $("#rlz").innerHTML = msg;
      }
      function go() {
        cancelAnimationFrame(raf); run = plan(); let n = 0;
        const step = () => { n += +$("#rs").value; paint(n); if (n < run.order.length) raf = requestAnimationFrame(step); else report(); };
        $("#ro").innerHTML = ""; $("#rlz").innerHTML = t("Searching…", "מחפש…"); step();
      }
      $("#rg").onclick = go; $("#ra").onchange = go; $("#rj").onchange = go;
      $("#rs").oninput = (e) => $("#rsV").textContent = e.target.value;
      B.cv.onclick = (e) => { const [x, y] = B.pos(e), cx = Math.floor(x / CS), cy = Math.floor(y / CS); if (cx >= 0 && cy >= 0 && cx < C && cy < R && g[cy][cx] !== 2) { goal = [cx, cy]; go(); } };
      const onR = () => paint(run ? run.order.length : 0); window.addEventListener("resize", onR);
      go();
      return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); };
    }
  };

  /* =========================================================== 3. Sensor fusion through a tunnel */
  I.sims.fusion = {
    icon: "🚇", track: "gps",
    title: { en: "Through the tunnel: GPS + dead reckoning + Kalman filter", he: "דרך המנהרה: GPS, dead reckoning ו-Kalman filter" },
    desc: { en: "A car drives through a city and a tunnel. Red dots are raw GPS fixes, the dashed line is dead reckoning from the wheels and gyro, and the green line is the filter that blends them.", he: "רכב נוסע בעיר ועובר במנהרה. הנקודות האדומות הן מיקומי GPS גולמיים, הקו המקווקו הוא dead reckoning מהגלגלים וה-gyro, והקו הירוק הוא ה-filter שמשלב ביניהם." },
    mount(el, H) {
      const t = T(H), LW = 720, LH = 340, X0 = 30, X1 = 690, TUN = [300, 470];
      el.innerHTML = `<div class="sim-controls">
        ${slider("fn", t("GPS noise σ (m)", "רעש GPS σ (מטר)"), 1, 25, 1, 6)}
        ${slider("fb", t("Gyro bias (°/s)", "סטייה של ה-gyro (מעלות לשנייה)"), 0, 3, .1, .8)}
        <label><span><input type="checkbox" id="fm"> ${t("City multipath jumps", "קפיצות multipath בעיר")}</span></label>
        <label><span><input type="checkbox" id="fg" checked> ${t("Reject outliers (gating)", "לדחות חריגים (gating)")}</span></label>
        <button class="btn small" id="fp">⏸ ${t("Pause", "עצור")}</button><button class="btn small" id="fr">↺ ${t("Restart", "מההתחלה")}</button>
      </div><div id="fbd"></div><div class="sim-out" id="fo"></div><div class="sim-lesson" id="flz" aria-live="polite"></div>`;
      const $ = (s) => el.querySelector(s), B = board($("#fbd"), LW, LH);
      const road = (x) => 170 + 70 * Math.sin((x - X0) / 95) + 25 * Math.sin((x - X0) / 31);
      const hdg = (x) => Math.atan2(road(x + .5) - road(x - .5), 1);
      let S, raf = 0, paused = false, last = 0;
      function reset() {
        const x = X0; S = { x, truth: [], gps: [], dr: [[x, road(x)]], kf: [[x, road(x)]], d: [x, road(x)], k: [x, road(x)], P: 4, h: hdg(x), tg: 0, r: rnd(99), sim: 0, rej: 0, maxDr: 0, maxKf: 0, gpsErr: [] };
      }
      function stepSim(dt) {
        const v = 14; // m/s, about 50 km/h; 1 px = 1 m
        const sigma = +$("#fn").value, bias = +$("#fb").value * Math.PI / 180;
        const px = S.x; S.x += v * dt * Math.cos(hdg(S.x)); if (S.x >= X1) { reset(); return; }
        const trueH = hdg(S.x), dH = trueH - hdg(px);
        // dead reckoning: wheel speed (1% scale error) + gyro (rate + bias)
        S.h += dH + bias * dt; const ds = v * dt * 1.01;
        const step = [ds * Math.cos(S.h), ds * Math.sin(S.h)];
        S.d = [S.d[0] + step[0], S.d[1] + step[1]];
        // Kalman predict: move by the same odometry, uncertainty grows
        S.k = [S.k[0] + step[0], S.k[1] + step[1]]; S.P += (0.15 + 3 * bias) ** 2 * dt * 25;
        S.truth.push([S.x, road(S.x)]);
        S.tg += dt; S.sim += dt;
        const inTunnel = S.x > TUN[0] && S.x < TUN[1];
        if (S.tg >= 1) { // one GPS fix per second
          S.tg = 0;
          if (!inTunnel) {
            let z = [S.x + sigma * gauss(S.r), road(S.x) + sigma * gauss(S.r)];
            const city = $("#fm").checked && (S.x < 200 || S.x > 560) && S.r() < .25;
            if (city) { const a = S.r() * 6.28; z = [z[0] + 60 * Math.cos(a), z[1] + 60 * Math.sin(a)]; }
            const R = sigma * sigma, innov = [z[0] - S.k[0], z[1] - S.k[1]], m2 = (innov[0] ** 2 + innov[1] ** 2) / (S.P + R);
            const reject = $("#fg").checked && m2 > 2 * 3.5 * 3.5;
            S.gps.push([z[0], z[1], reject]); S.gpsErr.push(Math.hypot(z[0] - S.x, z[1] - road(S.x)));
            if (reject) S.rej++;
            else { const K = S.P / (S.P + R); S.k = [S.k[0] + K * innov[0], S.k[1] + K * innov[1]]; S.P = (1 - K) * S.P; }
            // DR has no correction: that is the point. But re-anchor the gyro heading once a second so the dashed line is "DR since the last GPS" in the open, and pure DR in the tunnel
            if (!inTunnel) { S.d = [S.k[0], S.k[1]]; S.h = trueH + (S.r() - .5) * .02; }
          }
        }
        S.dr.push(S.d.slice()); S.kf.push(S.k.slice());
        const tru = [S.x, road(S.x)];
        S.errDr = Math.hypot(S.d[0] - tru[0], S.d[1] - tru[1]); S.errKf = Math.hypot(S.k[0] - tru[0], S.k[1] - tru[1]);
        if (inTunnel) { S.maxDr = Math.max(S.maxDr, S.errDr); }
        S.maxKf = Math.max(S.maxKf, S.errKf); S.inTunnel = inTunnel;
      }
      function paint() {
        const c = B.fit(); c.clearRect(0, 0, LW, LH);
        c.fillStyle = css("--border"); c.fillRect(TUN[0], 20, TUN[1] - TUN[0], LH - 40);
        c.fillStyle = css("--text"); c.font = "bold 13px sans-serif"; txt(c, t("TUNNEL: no GPS", "מנהרה: אין GPS"), (TUN[0] + TUN[1]) / 2, 40, "center");
        c.strokeStyle = css("--muted"); c.lineWidth = 14; c.globalAlpha = .25; c.beginPath(); for (let x = X0; x <= X1; x += 4) (x === X0 ? c.moveTo : c.lineTo).call(c, x, road(x)); c.stroke(); c.globalAlpha = 1;
        const lineOf = (pts, col, w, dash) => { if (pts.length < 2) return; c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, x, y)); c.stroke(); c.setLineDash([]); };
        lineOf(S.truth, css("--text"), 1.5);
        lineOf(S.dr, css("--warn"), 2, [6, 5]);
        lineOf(S.kf, css("--good"), 3.5);
        S.gps.forEach(([x, y, rej]) => { c.fillStyle = css("--bad"); c.globalAlpha = rej ? .35 : .85; c.beginPath(); c.arc(x, y, rej ? 5 : 3.5, 0, 2 * Math.PI); rej ? (c.strokeStyle = css("--bad"), c.lineWidth = 1.5, c.stroke()) : c.fill(); c.globalAlpha = 1; });
        const k = S.k; c.strokeStyle = css("--good"); c.globalAlpha = .4; c.lineWidth = 1.5; c.beginPath(); c.arc(k[0], k[1], Math.min(80, 2 * Math.sqrt(S.P)), 0, 2 * Math.PI); c.stroke(); c.globalAlpha = 1;
        c.fillStyle = css("--text"); c.beginPath(); c.arc(S.x, road(S.x), 6, 0, 2 * Math.PI); c.fill();
        // legend
        const leg = [[css("--text"), t("truth", "המסלול האמיתי")], [css("--bad"), t("GPS fix", "מיקום GPS")], [css("--warn"), "dead reckoning"], [css("--good"), t("Kalman filter", "Kalman filter")]];
        c.font = "12px sans-serif"; let lx = 14; leg.forEach(([col, s]) => { c.fillStyle = col; c.fillRect(lx, LH - 16, 14, 6); c.fillStyle = css("--text"); txt(c, s, lx + 18, LH - 9); lx += 18 + c.measureText(s).width + 22; });
        const gpsE = S.gpsErr.length ? S.gpsErr.reduce((a, b) => a + b, 0) / S.gpsErr.length : 0;
        $("#fo").innerHTML = metric(t("Filter error now", "שגיאת ה-filter עכשיו"), fmt(S.errKf || 0, 1) + " m", (S.errKf || 0) > 15 ? "bad" : "good") + metric(t("Dead reckoning error now", "שגיאת dead reckoning עכשיו"), fmt(S.errDr || 0, 1) + " m", (S.errDr || 0) > 15 ? "bad" : "") +
          metric(t("Average raw GPS error", "שגיאת GPS גולמית ממוצעת"), fmt(gpsE, 1) + " m") + metric(t("Fixes rejected", "מיקומים שנדחו"), fmt(S.rej));
        let msg;
        if (S.inTunnel) msg = t("🚇 In the tunnel there are no fixes. The filter can only trust the wheels and the gyro, so its circle of doubt grows, and a gyro bias bends the estimate away a little more every second. Raise the gyro bias and watch the exit.", "🚇 במנהרה אין מיקומים. ה-filter יכול לסמוך רק על הגלגלים וה-gyro, אז עיגול הספק שלו גדל, וסטייה ב-gyro מעקמת את ההערכה קצת יותר בכל שנייה. הגדל את הסטייה של ה-gyro ותסתכל ביציאה.");
        else if ($("#fm").checked && !$("#fg").checked) msg = t("🏙️ Multipath: a signal bounced off a building, and the fix jumped 60 m. Without gating the filter believes it and the green line jerks. Tick \"Reject outliers\".", "🏙️ Multipath: האות הוחזר מבניין, והמיקום קפץ 60 מטר. בלי gating ה-filter מאמין לו והקו הירוק קופץ. סמן \"לדחות חריגים\".");
        else if (S.x > TUN[1] && S.x < TUN[1] + 60) msg = t(`🌤️ Out of the tunnel. The worst dead reckoning error inside was ${fmt(S.maxDr, 0)} m. The first fixes pull the filter back. That's the snap you see on a car navigator at a tunnel exit.`, `🌤️ יצאנו מהמנהרה. השגיאה הגרועה של ה-dead reckoning בפנים הייתה ${fmt(S.maxDr, 0)} מטר. המיקומים הראשונים מושכים את ה-filter בחזרה. זו הקפיצה שרואים בניווט ברכב ביציאה ממנהרה.`);
        else msg = t("📡 In the open: each fix is noisy, but the filter weighs it against where the wheels say the car should be. The green line is smoother than the red dots and closer to the truth.", "📡 בשטח פתוח: כל מיקום רועש, אבל ה-filter שוקל אותו מול המקום שבו הגלגלים אומרים שהרכב אמור להיות. הקו הירוק חלק יותר מהנקודות האדומות וקרוב יותר לאמת.");
        $("#flz").innerHTML = msg;
      }
      const loop = (ts) => { const dt = last ? Math.min(.1, (ts - last) / 1000) : 0; last = ts; if (!paused) { for (let i = 0; i < 6; i++) stepSim(dt * 3 / 6); paint(); } raf = requestAnimationFrame(loop); };
      ["fn", "fb"].forEach(id => $("#" + id).oninput = (e) => $("#" + id + "V").textContent = e.target.value);
      $("#fp").onclick = () => { paused = !paused; $("#fp").textContent = paused ? "▶ " + t("Play", "הפעל") : "⏸ " + t("Pause", "עצור"); };
      $("#fr").onclick = () => { reset(); paint(); };
      reset(); paint();
      const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still) { for (let i = 0; i < 400; i++) stepSim(.05); paint(); paused = true; $("#fp").textContent = "▶ " + t("Play", "הפעל"); }
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }
  };
})();
