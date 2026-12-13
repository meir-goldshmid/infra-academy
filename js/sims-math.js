/* Everyday infra math calculators (sim id "mathcalc"): napkin sizing, transfer time & BDP, growth runway,
   cost crossover, scaling curves (Amdahl / USL) and worker-pool sizing (Erlang C). Same shape as js/sims.js:
   { icon, track, title, desc, mount(el, H) -> cleanup }. */
(function () {
  "use strict";
  const I = window.INFRA;
  I.sims = I.sims || {};
  const T = (H) => (en, he) => H.lang === "he" ? he : en;
  const fmt = (n, d = 0) => !isFinite(n) ? "∞" : Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const sig = (n) => { if (!isFinite(n)) return "∞"; const a = Math.abs(n); return fmt(n, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3); };
  const metric = (label, value) => `<div class="metric"><small>${label}</small><b>${value}</b></div>`;
  const num = (id, label, val, step) => `<label>${label}<input type="number" id="${id}" value="${val}" step="${step || "any"}" style="width:120px"></label>`;
  const sel = (id, label, opts, val) => `<label>${label}<select id="${id}">${opts.map(([v, l]) => `<option value="${v}"${v == val ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
  const bytes = (b) => { const u = ["B", "KB", "MB", "GB", "TB", "PB"]; let i = 0; while (b >= 1000 && i < u.length - 1) { b /= 1000; i++; } return sig(b) + " " + u[i]; };
  const dur = (s, t) => s < 1 ? fmt(s * 1000, 0) + " ms" : s < 120 ? sig(s) + t(" s", " שנ'") : s < 7200 ? sig(s / 60) + t(" min", " דק'") : s < 172800 ? sig(s / 3600) + t(" h", " שע'") : sig(s / 86400) + t(" days", " ימים");
  const bar = (v, max, color) => `<div style="background:var(--surface-2);border-radius:4px;height:10px;min-width:60px"><div style="width:${Math.max(0, Math.min(100, v / max * 100))}%;height:100%;border-radius:4px;background:${color || "var(--accent)"}"></div></div>`;

  // Erlang C: probability that an arrival waits, for c servers and offered load a = λ/μ (computed in a stable recurrence)
  function erlangC(c, a) {
    if (a >= c) return 1;
    let b = 1; // Erlang B by recurrence
    for (let k = 1; k <= c; k++) b = a * b / (k + a * b);
    return b / (1 - (a / c) * (1 - b));
  }

  I.sims.mathcalc = {
    icon: "🧮", track: "math",
    title: { en: "Infra math calculators", he: "מחשבוני מתמטיקה לתשתיות" },
    desc: { en: "Napkin sizing, copy time and TCP window, when the disk fills, serverless vs always-on cost, where scaling peaks (USL) and how many workers you need (Erlang C).", he: "Sizing על גב מפית, זמן העתקה ו-TCP window, מתי הדיסק יתמלא, serverless מול שרת שרץ תמיד, איפה הסקיילינג מגיע לשיא (USL) וכמה workers צריך (Erlang C)." },
    mount(el, H) {
      const t = T(H);
      const tabs = [
        ["napkin", t("🧻 Napkin sizing", "🧻 Sizing על גב מפית")],
        ["transfer", t("🚚 Copy time & BDP", "🚚 זמן העתקה ו-BDP")],
        ["growth", t("📈 When will it fill?", "📈 מתי זה יתמלא?")],
        ["cost", t("💰 Cost crossover", "💰 נקודת איזון בעלות")],
        ["usl", t("📐 Scaling curve", "📐 עקומת סקיילינג")],
        ["erlang", t("👷 Worker pool", "👷 גודל pool")]
      ];
      el.innerHTML = `<div class="row" id="mcTabs" style="flex-wrap:wrap;gap:6px">${tabs.map(([k, l], i) => `<button class="btn small${i ? "" : " primary"}" data-tab="${k}">${l}</button>`).join("")}</div><div id="mcBody" style="margin-top:10px"></div>`;
      const body = el.querySelector("#mcBody");
      const $ = (s) => body.querySelector(s);
      const v = (id) => +($("#" + id).value);
      const bind = (draw) => { body.querySelectorAll("input,select").forEach(x => x.oninput = draw); draw(); };

      const panels = {
        napkin() {
          body.innerHTML = `<div class="sim-controls">
            ${num("rpd", t("Requests / day", "בקשות ליום"), 50000000, 1000000)}
            ${num("peak", t("Peak ÷ average", "יחס שיא לממוצע"), 3, 0.5)}
            ${num("perPod", t("req/s one Pod handles (load-tested)", "req/s ש-Pod אחד מחזיק (מבדיקת עומס)"), 250, 10)}
            ${num("util", t("Target utilization %", "ניצולת יעד %"), 60, 5)}
            ${num("bpr", t("Bytes stored per request", "Bytes שנשמרים לכל בקשה"), 1000, 100)}
            ${num("ret", t("Retention (days)", "Retention (ימים)"), 30, 1)}
            ${num("rf", t("Replication factor", "Replication factor"), 3, 1)}
          </div><div class="sim-stage"><div class="sim-out" id="out"></div><pre id="work"></pre></div>`;
          bind(() => {
            const avg = v("rpd") / 86400, peak = avg * v("peak"), pods = Math.ceil(peak / (v("perPod") * v("util") / 100));
            const perDay = v("rpd") * v("bpr"), stored = perDay * v("ret") * v("rf");
            $("#out").innerHTML = metric(t("Average req/s", "req/s ממוצע"), sig(avg)) + metric(t("Peak req/s", "req/s בשיא"), sig(peak)) + metric(t("Pods (N, before +1 spare)", "Pod-ים (N, לפני +1 ספייר)"), pods) + metric(t("Ingest / day", "נכנס ביום"), bytes(perDay)) + metric(t("Stored (× retention × RF)", "מאוחסן (× retention × RF)"), bytes(stored));
            $("#work").textContent = `avg  = ${fmt(v("rpd"))} / 86,400 = ${sig(avg)} req/s\npeak = ${sig(avg)} × ${v("peak")} = ${sig(peak)} req/s\npods = ceil(${sig(peak)} / (${v("perPod")} × ${v("util")}%)) = ${pods}   (+1 so one can die)\ndisk = ${bytes(perDay)}/day × ${v("ret")} d × RF ${v("rf")} = ${bytes(stored)}`;
          });
        },
        transfer() {
          body.innerHTML = `<div class="sim-controls">
            ${num("size", t("Data size", "גודל הדאטה"), 2, 0.1)}${sel("su", t("Unit", "יחידה"), [["1e9", "GB"], ["1e12", "TB"], ["1e15", "PB"]], "1e12")}
            ${num("bw", t("Link speed", "מהירות קו"), 1, 0.1)}${sel("bu", t("Unit", "יחידה"), [["1e6", "Mbps"], ["1e9", "Gbps"]], "1e9")}
            ${num("eff", t("Real efficiency %", "יעילות בפועל %"), 80, 5)}
            ${num("rtt", t("RTT (ms)", "RTT (ms)"), 80, 1)}
          </div><div class="sim-stage"><div class="sim-out" id="out"></div><pre id="work"></pre><div id="note" class="sim-lesson"></div></div>`;
          bind(() => {
            const bytesTotal = v("size") * +$("#su").value, bps = v("bw") * +$("#bu").value, eff = v("eff") / 100;
            const secs = bytesTotal * 8 / (bps * eff), bdp = bps * v("rtt") / 1000 / 8;
            $("#out").innerHTML = metric(t("Copy time", "זמן העתקה"), dur(secs, t)) + metric(t("Window needed (BDP)", "Window נדרש (BDP)"), bytes(bdp)) + metric(t("1 stream with 64 KiB window", "stream אחד עם window של 64 KiB"), sig(65536 * 8 / (v("rtt") / 1000) / 1e6) + " Mbps");
            $("#work").textContent = `time = ${bytes(bytesTotal)} × 8 / (${sig(bps / 1e6)} Mbps × ${v("eff")}%) = ${dur(secs, t)}\nBDP  = ${sig(bps / 1e6)} Mbps × ${v("rtt")} ms / 8 = ${bytes(bdp)} in flight to fill the pipe`;
            $("#note").textContent = secs > 7 * 86400 ? t("💡 More than a week on the wire: price an offline transfer appliance or a dedicated link, and compress first.", "💡 יותר משבוע על הקו: תבדוק מכשיר העברה offline או קו ייעודי, ותדחוס קודם.") : t("💡 A single TCP stream is capped at window ÷ RTT. If the BDP is larger than your window, use parallel streams.", "💡 stream אחד של TCP מוגבל ל-window חלקי RTT. אם ה-BDP גדול מה-window, עובדים עם streams מקבילים.");
          });
        },
        growth() {
          body.innerHTML = `<div class="sim-controls">
            ${num("used", t("Used now", "בשימוש עכשיו"), 600, 10)}
            ${num("cap", t("Capacity", "קיבולת"), 1000, 10)}
            ${sel("mode", t("Growth", "גדילה"), [["lin", t("Linear (units / month)", "לינארית (יחידות לחודש)")], ["exp", t("Compound (% / month)", "מעריכית (% לחודש)")]], "exp")}
            ${num("g", t("Growth per month", "גדילה לחודש"), 8, 1)}
            ${num("lead", t("Lead time (months)", "Lead time (חודשים)"), 2, 0.5)}
            ${num("safety", t("Safety margin (months)", "מרווח ביטחון (חודשים)"), 1, 0.5)}
          </div><div class="sim-stage"><div class="sim-out" id="out"></div><pre id="work"></pre><div id="bars"></div></div>`;
          bind(() => {
            const u = v("used"), c = v("cap"), g = v("g"), exp = $("#mode").value === "exp";
            const months = u >= c ? 0 : exp ? (g > 0 ? Math.log(c / u) / Math.log(1 + g / 100) : Infinity) : (g > 0 ? (c - u) / g : Infinity);
            const act = months - v("lead") - v("safety");
            $("#out").innerHTML = metric(t("Months until full", "חודשים עד שמתמלא"), sig(months)) + metric(t("Act within (months)", "לפעול תוך (חודשים)"), act <= 0 ? t("NOW", "עכשיו") : sig(act)) + (exp ? metric(t("Doubling time (rule of 70)", "זמן הכפלה (כלל ה-70)"), sig(70 / g) + t(" mo", " חו'")) : "");
            $("#work").textContent = exp ? `months = ln(${c} / ${u}) / ln(1 + ${g}%) = ${sig(months)}\nact by  = ${sig(months)} − lead ${v("lead")} − safety ${v("safety")} = ${sig(act)}` : `months = (${c} − ${u}) / ${g} per month = ${sig(months)}\nact by  = ${sig(months)} − lead ${v("lead")} − safety ${v("safety")} = ${sig(act)}`;
            let rows = "", x = u;
            for (let m = 0; m <= 12; m += 2) { x = exp ? u * Math.pow(1 + g / 100, m) : u + g * m; rows += `<div class="row" style="align-items:center;gap:8px"><span style="width:60px">${t("Month", "חודש")} ${m}</span>${bar(x, Math.max(c, x), x > c ? "var(--bad)" : x > 0.8 * c ? "var(--warn)" : "var(--good)")}<span>${fmt(x / c * 100)}%</span></div>`; }
            $("#bars").innerHTML = rows;
          });
        },
        cost() {
          body.innerHTML = `<h3>${t("Commit or not?", "להתחייב או לא?")}</h3><div class="sim-controls">
            ${num("od", t("On-demand $/hour", "On-demand $ לשעה"), 0.384, 0.01)}
            ${num("disc", t("Commitment discount %", "הנחת התחייבות %"), 40, 1)}
            ${num("run", t("Hours it really runs / day", "שעות שהיא באמת רצה ביום"), 24, 1)}
          </div><div class="sim-out" id="c1"></div>
          <h3>${t("Serverless vs always-on", "Serverless מול שרת שרץ תמיד")}</h3><div class="sim-controls">
            ${num("mem", t("Function memory (GB)", "זיכרון לפונקציה (GB)"), 1, 0.25)}
            ${num("ms", t("Duration per request (ms)", "זמן לבקשה (ms)"), 100, 10)}
            ${num("gbs", t("$ per GB-second", "$ ל-GB-second"), 0.0000166667, 0.000001)}
            ${num("preq", t("$ per 1M requests", "$ ל-1M בקשות"), 0.2, 0.05)}
            ${num("inst", t("Always-on alternative $/month", "חלופה שרצה תמיד $ לחודש"), 70, 5)}
          </div><div class="sim-stage"><div class="sim-out" id="c2"></div><pre id="work"></pre><div class="muted" style="font-size:.85em">${t("Prices are illustrative (AWS us-east-1, 2026). Plug in your own.", "המחירים להמחשה (AWS us-east-1, 2026). תכניס את שלך.")}</div></div>`;
          bind(() => {
            const month = v("od") * 730, be = 1 - v("disc") / 100, used = v("run") / 24;
            const odCost = v("od") * 730 * used, commitCost = month * be;
            $("#c1").innerHTML = metric(t("On-demand / month (24/7)", "On-demand לחודש (24/7)"), "$" + fmt(month)) + metric(t("Break-even utilization", "ניצולת איזון"), fmt(be * 100) + "%") + metric(t("Your usage", "השימוש שלך"), fmt(used * 100) + "%") + metric(t("Verdict", "שורה תחתונה"), used > be ? t("✅ Commit", "✅ להתחייב") : t("❌ Stay on-demand", "❌ להישאר on-demand")) + metric(t("Monthly saving", "חיסכון לחודש"), "$" + fmt(odCost - commitCost));
            const perReq = v("mem") * v("ms") / 1000 * v("gbs") + v("preq") / 1e6;
            const reqMonth = v("inst") / perReq, rps = reqMonth / (730 * 3600);
            $("#c2").innerHTML = metric(t("$ per 1M requests", "$ ל-1M בקשות"), "$" + sig(perReq * 1e6)) + metric(t("Crossover req / month", "נקודת מעבר בקשות לחודש"), sig(reqMonth / 1e6) + "M") + metric(t("≈ average req/s", "≈ req/s ממוצע"), sig(rps));
            $("#work").textContent = `per request = ${v("mem")} GB × ${v("ms")} ms × $${v("gbs")} + $${v("preq")}/1M = $${(perReq).toExponential(3)}\ncrossover   = $${v("inst")} / that = ${sig(reqMonth / 1e6)}M req/month ≈ ${sig(rps)} req/s average\nbelow it serverless is cheaper; above it the always-on box wins (ignoring free tier and ops time)`;
          });
        },
        usl() {
          body.innerHTML = `<div class="sim-controls">
            ${num("lam", t("Throughput of 1 node (λ)", "Throughput של node אחד (λ)"), 500, 10)}
            ${num("alpha", t("Contention α", "תחרות α"), 0.046, 0.005)}
            ${num("beta", t("Coherency β", "קוהרנטיות β"), 0.0022, 0.0005)}
            ${num("maxn", t("Max nodes to show", "מקסימום nodes להצגה"), 64, 4)}
          </div><div class="sim-stage"><div class="sim-out" id="out"></div><div id="tbl"></div><div class="sim-lesson" id="note"></div></div>`;
          bind(() => {
            const lam = v("lam"), a = v("alpha"), b = v("beta"), maxn = Math.max(2, Math.min(512, v("maxn")));
            const X = (n) => lam * n / (1 + a * (n - 1) + b * n * (n - 1));
            const nStar = b > 0 ? Math.sqrt((1 - a) / b) : Infinity;
            const ns = []; for (let n = 1; n <= maxn; n = n < 4 ? n + 1 : n * 2) ns.push(n);
            if (isFinite(nStar) && nStar <= maxn) { ns.push(Math.round(nStar)); ns.sort((x, y) => x - y); }
            const uniq = [...new Set(ns)], top = Math.max(...uniq.map(X));
            $("#out").innerHTML = metric(t("Peak at N*", "שיא ב-N*"), isFinite(nStar) ? sig(nStar) : "∞") + metric(t("Peak throughput", "Throughput בשיא"), isFinite(nStar) ? fmt(X(Math.round(nStar))) : "—") + metric(t("Amdahl ceiling (β = 0)", "תקרת Amdahl (β = 0)"), a > 0 ? fmt(lam / a) : "∞");
            $("#tbl").innerHTML = `<table><tr><th>N</th><th>${t("Throughput", "Throughput")}</th><th>${t("Per node", "לכל node")}</th><th></th></tr>${uniq.map(n => `<tr><td>${n}</td><td>${fmt(X(n))}</td><td>${fmt(X(n) / n)}</td><td style="width:40%">${bar(X(n), top, n > nStar ? "var(--bad)" : "var(--accent)")}</td></tr>`).join("")}</table>`;
            $("#note").textContent = t("Past N* every extra node costs the others more than it adds. Shrinking α lifts the whole curve; shrinking β moves the peak right.", "אחרי N* כל node נוסף עולה לאחרים יותר ממה שהוא תורם. הקטנת α מרימה את כל העקומה; הקטנת β מזיזה את השיא ימינה.");
          });
        },
        erlang() {
          body.innerHTML = `<div class="sim-controls">
            ${num("rate", t("Arrivals (req/s)", "הגעות (req/s)"), 200, 10)}
            ${num("svc", t("Service time (ms)", "זמן שירות (ms)"), 50, 5)}
            ${num("target", t("Target average wait (ms)", "המתנה ממוצעת יעד (ms)"), 5, 1)}
          </div><div class="sim-stage"><div class="sim-out" id="out"></div><div id="tbl"></div><div class="sim-lesson" id="note"></div></div>`;
          bind(() => {
            const lam = v("rate"), s = v("svc") / 1000, mu = 1 / s, a = lam * s;
            const rows = []; let best = null;
            for (let c = Math.max(1, Math.floor(a) + 1); c <= Math.floor(a) + 1 + Math.max(8, Math.ceil(3 * Math.sqrt(a))); c++) {
              const pw = erlangC(c, a), wq = pw / (c * mu - lam) * 1000;
              rows.push([c, pw, wq, a / c]); if (best === null && wq <= v("target")) best = c;
            }
            $("#out").innerHTML = metric(t("Offered load a = λ × s", "עומס a = λ × s"), sig(a) + " Erlang") + metric(t("Workers for target wait", "Workers ליעד ההמתנה"), best || "—") + metric(t("Square-root rule a + 2√a", "כלל השורש a + 2√a"), Math.ceil(a + 2 * Math.sqrt(a)));
            $("#tbl").innerHTML = `<table><tr><th>${t("Workers c", "Workers c")}</th><th>${t("Utilization", "ניצולת")}</th><th>${t("P(wait)", "P(wait)")}</th><th>${t("Avg wait", "המתנה ממוצעת")}</th></tr>${rows.map(([c, pw, wq, u]) => `<tr${c === best ? ' style="background:var(--surface-2);font-weight:700"' : ""}><td>${c}</td><td>${fmt(u * 100)}%</td><td>${fmt(pw * 100, 1)}%</td><td>${sig(wq)} ms</td></tr>`).join("")}</table>`;
            $("#note").textContent = t("Assumes Poisson arrivals and exponential service time. Bursty traffic or heavy-tailed service times need more headroom: measure.", "מניח הגעות Poisson וזמן שירות מעריכי. traffic עם bursts או זמני שירות עם זנב כבד צריכים יותר מרווח: תמדוד.");
          });
        }
      };
      const show = (k) => { el.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("primary", b.dataset.tab === k)); panels[k](); };
      el.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => show(b.dataset.tab));
      show("napkin");
      return null;
    }
  };
})();
