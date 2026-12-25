/* Bidi fixer for Hebrew (RTL) mode.
   Hebrew text is full of English terms, commands and numbers ("ב-kubectl get pods -o wide", ".NET", "C++", "/etc/fstab", "R+W>N").
   The Unicode bidi algorithm reorders neutral characters at the edges of those runs (".NET" shows as "NET.", "C++" as "++C").
   This module wraps every LTR run inside Hebrew text in <bdi dir="ltr"> so it is laid out as one isolated left-to-right unit.
   Content authors just write natural mixed text; no markup needed. Runs automatically on every DOM change while <html dir="rtl">. */
(function () {
  "use strict";
  const HEB = /[֐-׿]/;
  const LATIN_END = /[A-Za-z0-9]$/;
  const LATIN_START = /^[A-Za-z0-9]/;
  // An LTR run: optional leading neutrals glued to a word (only after start/space/bracket, so the Hebrew "ב-" prefix stays outside),
  // then words joined by spaces / code punctuation, then optional trailing glued symbols (C++, C#, 50%, /var/log/).
  // → joins English terms ("kitten → sitting" stays one LTR run). Content rule (tools/bidi-arrows.js): in text that
  // contains Hebrew, sequence arrows are ← and are NOT joiners, so "SLO ← DR" lays out right-to-left with the sentence.
  // Leading underscores belong to the word (__init__, __enter__/__exit__) and × joins sizes (1280×720), so neither flips.
  // Math joiners (≈ ^ − ÷ $ ≤ ≥) keep inline arithmetic in one LTR unit: "2^10 ≈ 10^3", "$0.20 × 730 = $146";
  // Greek letters, ² ³ and √ count as word characters so "α = 0.04", "N²" and "√2" don't flip.
  // An en dash joins only when it is tight between two parts (60–70 ms, 5%–10%, A–Z). With spaces around it, it is punctuation.
  // The leading neutrals may also follow a Hebrew prefix and its hyphen: "ו-.NET", "ב-/etc".
  // Brackets glued to a word belong to it: O(n log n), VARCHAR(30), f(x).
  const RUN = /(?:(?<=^|[\s(\[{"'״׳]|[א-ת]-)[./~$@#\-+*<>=:]+)?_*[A-Za-z0-9α-ωΑ-Ωµ√][A-Za-z0-9_α-ωΑ-Ωµ²³√]*(?:\([A-Za-z0-9_α-ωΑ-Ωµ²³√ ,.:+\-*/^=~%]{1,40}\))?(?:(?:[\s\-./:@#+=%&*'’,<>~|\\!?×→⇒⟶≈^−÷$≤≥]|(?<=[A-Za-z0-9%°])–(?=[~$+\-]?[A-Za-z0-9]))+_*[A-Za-z0-9α-ωΑ-Ωµ√][A-Za-z0-9_α-ωΑ-Ωµ²³√]*(?:\([A-Za-z0-9_α-ωΑ-Ωµ²³√ ,.:+\-*/^=~%]{1,40}\))?)*(?:[+#%/*]+|\(\))?/g;
  const SKIP = new Set(["PRE", "CODE", "BDI", "SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "SVG", "KBD", "SAMP", "MATH"]);

  // Four places where a run must be cut, or its parts swap sides in a Hebrew line:
  // 1. a sentence that ends in English followed by one that starts in English ("… idempotency. owner reference …"),
  //    unless the whole run is an English quote or parenthesis;
  // 2. a count with a Hebrew unit after an English word ("RTO 30 דקות", "Karpenter 13 דק'"): the number belongs to the unit.
  //    Names that include a number ("PID 1", "Java 21") have no unit after them and stay whole; so do equations ("20,000 × 43,200 = 864 מיליון").
  const SENT = /(?<!\.)[.?!]\s+/g, ABBR = /(?:^|[^A-Za-z])(?:vs|e\.g|i\.e|etc|cf|approx|no|dr|mr|ms|st)\.$/i;
  const UNIT = "(?:דק(?:ות|['׳])|דקה|שני(?:ות|יה|ה)|שנ['׳]|שע(?:ות|ה)|ימים|יום|שבוע(?:ות)?|חודש(?:ים)?|שנים|אלף|אלפי|מיליון|מיליארד|אחוז(?:ים)?|פעמים|שיעורים|צעדים|בקשות|שאלות|נקודות|מילים|תווים)(?![א-ת])";
  const COUNT_START = new RegExp("^\\s*[~<>≈]?\\d[\\d.,:\\-–]*\\s+" + UNIT);
  const UNIT_NEXT = new RegExp("^\\s+" + UNIT);
  function runs(s) { // [start, end] of every LTR run in a text with Hebrew
    const out = []; let m; RUN.lastIndex = 0;
    while ((m = RUN.exec(s))) {
      if (!m[0]) { RUN.lastIndex++; continue; }
      const end = m.index + m[0].length; let a = m.index;
      // 4. a numbered Hebrew label before an English name ("שכבה 2: PyTorch"): the number stays next to its Hebrew word
      const lab = /[א-ת]['׳]?\s+$/.test(s.slice(0, a)) && /^(\d{1,3}(?:[-–]\d{1,3})?):\s+(?=[A-Za-z])/.exec(m[0]);
      if (lab) { out.push([a, a + lab[1].length]); a += lab[0].length; }
      if (!(/["'“(\[]/.test(s[a - 1] || "") && /^[.?!]?["'”)\]]/.test(s.slice(end)))) {
        let x; SENT.lastIndex = 0;
        while ((x = SENT.exec(m[0]))) {
          if (ABBR.test(m[0].slice(0, x.index + 1))) continue;
          out.push([a, m.index + x.index]); a = m.index + x.index + x[0].length;
        }
      }
      const n = UNIT_NEXT.test(s.slice(end)) && /(?<![=≈×x*+÷−\-/<>~^→])\s([~<>≈]?\d[\d.,:\-–]*)$/.exec(s.slice(a, end));
      // 3. a count before an English word with a Hebrew plural ("18 Pod-ים", "3 token-ים"): in one unit the suffix would land next to the number
      const c = /^-[א-ת]/.test(s.slice(end)) && /^([~<>≈]?\d[\d.,]*)\s+[A-Za-z][A-Za-z -]*$/.exec(s.slice(a, end));
      if (c) { const at = a + c[1].length; out.push([a, at], [at + s.slice(at, end).search(/\S/), end]); continue; }
      if (n) { const at = end - n[1].length; out.push([a, a + s.slice(a, at).trimEnd().length], [at, end]); }
      else out.push([a, end]);
    }
    return out;
  }

  const rtl = () => document.documentElement.dir === "rtl";

  function skipped(node) {
    for (let el = node.parentNode; el && el !== document.body; el = el.parentNode) {
      if (el.nodeType !== 1) continue;
      if (SKIP.has(el.nodeName.toUpperCase()) || el.isContentEditable) return true;
      const d = el.getAttribute("dir");
      if (d === "ltr" || d === "auto") return true;
      if (el.hasAttribute("data-nobidi")) return true;
    }
    return false;
  }

  function neighbourText(node, dir) {
    let n = dir < 0 ? node.previousSibling : node.nextSibling;
    while (n && n.nodeType === 8) n = dir < 0 ? n.previousSibling : n.nextSibling;
    return n ? (n.textContent || "") : "";
  }

  function fixText(node) {
    const s = node.nodeValue;
    if (!s || s.length < 1 || !/[A-Za-z0-9α-ωΑ-Ωµ]/.test(s)) return;
    const hasHeb = HEB.test(s);
    if (!hasHeb) {
      // pure-English text node (e.g. <strong>Kafka</strong>): only isolate it when its edges hold neutrals that would get flipped.
      // A node that starts with a digit ("32.1 GB", "0 - 0.2", "8 KV heads") is isolated too: in an RTL line the number
      // and the word after it are laid out right-to-left ("GB 32.1") unless they form one LTR unit.
      const tr = s.trim();
      if (!tr || tr.length === 1 || (/^[A-Za-z].*[A-Za-z0-9)]$/.test(tr) && !/\s\d/.test(tr))) return;
    }
    if (skipped(node)) return;
    // a bare text node inside a flex/grid container is one anonymous item; splitting it would stack the pieces
    const pd = node.parentNode && node.parentNode.nodeType === 1 ? getComputedStyle(node.parentNode).display : "";
    if (/flex|grid/.test(pd)) return;
    const parts = []; let last = 0, changed = false;
    // a list marker at the start of Hebrew text ("B. Active-active…", "2. Schema…") is its own unit: without this it joins the
    // English run that follows and the letter lands in the middle of the line instead of at the right edge
    const lead = hasHeb && /^\s*(?:[A-Za-z]|\d{1,3})[.)](?=\s)/.exec(s);
    if (lead) {
      const ws = lead[0].length - lead[0].trimStart().length;
      if (ws) parts.push(document.createTextNode(s.slice(0, ws)));
      const b = document.createElement("bdi"); b.dir = "ltr"; b.textContent = lead[0].slice(ws, -1); // the dot stays outside, so it lands on the left of the number
      parts.push(b, document.createTextNode(lead[0].slice(-1))); last = lead[0].length; changed = true;
    }
    let list;
    if (hasHeb) list = runs(s).filter(x => x[0] >= last);
    else { list = []; let m; RUN.lastIndex = 0; while ((m = RUN.exec(s))) { if (!m[0]) RUN.lastIndex++; else list.push([m.index, m.index + m[0].length]); } }
    for (const [start, end] of list) {
      // keep an English phrase that continues across an element edge (<strong>Kafka</strong> topic) merged, as before
      const atStart = !s.slice(0, start).trim(), atEnd = !s.slice(end).trim();
      if (hasHeb && ((atStart && !COUNT_START.test(s) && LATIN_END.test(neighbourText(node, -1).trimEnd())) ||
                     (atEnd && LATIN_START.test(neighbourText(node, 1).trimStart())))) continue;
      if (start > last) parts.push(document.createTextNode(s.slice(last, start)));
      const b = document.createElement("bdi"); b.dir = "ltr"; b.textContent = s.slice(start, end);
      parts.push(b); last = end; changed = true;
    }
    if (!changed) return;
    if (last < s.length) parts.push(document.createTextNode(s.slice(last)));
    const frag = document.createDocumentFragment(); parts.forEach(p => frag.appendChild(p));
    node.parentNode.replaceChild(frag, node);
  }

  function walk(root) {
    if (!rtl() || !root) return;
    if (root.nodeType === 3) { if (root.parentNode) fixText(root); return; }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName.toUpperCase())) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = []; let n; while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(fixText);
  }

  function unwrapAll() { // switching back to English: restore plain text so nothing lingers
    document.querySelectorAll('bdi[dir="ltr"]').forEach(b => b.replaceWith(...b.childNodes)); // keep links inside (glossary)
    document.body.normalize();
  }

  let busy = false;
  const mo = new MutationObserver(muts => {
    if (busy) return;
    busy = true;
    try {
      for (const mu of muts) {
        if (mu.type === "attributes") { if (rtl()) walk(document.body); else unwrapAll(); continue; }
        if (!rtl()) continue;
        if (mu.type === "characterData") { fixText(mu.target); continue; }
        mu.addedNodes.forEach(walk);
      }
    } finally { mo.takeRecords(); busy = false; }
  });

  function start() {
    walk(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.INFRA_BIDI = { walk, fixText, runs, RUN, HEB };
})();
