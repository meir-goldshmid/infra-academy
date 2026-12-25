---
name: diagram
description: Draw a clear interactive diagram for an Infra Academy lesson or system design case - an architecture map (explore, walk through, rebuild from memory), an animated scene or a chart. Use for /diagram <lesson or design id>, when the user asks to draw, visualise or improve a diagram, and whenever /teach writes about something with parts and arrows.
---

# /diagram <lesson id | design id | topic>

Target: $ARGUMENTS. With no target, list the `INFRA.designs` that have no entry in `INFRA.archs` and offer to start with the most classic one.

## 1. Pick the kind by the question it answers

| The reader asks | Use | Where |
|---|---|---|
| "What are the parts, why is each one there, what if it dies?" | architecture map | `INFRA.archs` in `content/arch.js` for a design; a visual with `kind: "arch"` for a lesson |
| "What moves, and what changes state?" (failover, handshake, rollout) | `scene` | `INFRA.visuals` |
| "How does it grow?" | `line` | `INFRA.visuals` |
| "Who does what, when?" | `lanes` | `INFRA.visuals` |

If a sentence or a small table says it as well, don't draw. Formats: "Architecture map" and "Visual explainer" in `CONTENT_SCHEMA.md`.

## 2. Think before you write

1. Read the whole lesson or design first. The diagram must agree with its numbers, names and choices.
2. Say in one sentence what the reader should remember. That sentence decides what stays in the picture.
3. Keep 6-11 parts. Merge the ones that have the same reason to exist. Detail goes into the text of a part, not into another box.
4. Order the rows the way a request travels, top to bottom. Put parts that are alternatives, or that work in parallel, in the same row.

## 3. Write the parts

- **Name**: what an engineer would write on a whiteboard, at most 26 characters. **Sub line**: its job in 2-5 words, or empty.
- **why**: the problem that appears if you design without it, not a definition. "Redis is an in-memory store" is bad. "20 gateways must share one count" is good.
- **fail**: what users notice when it is down, and what you do about it. Be concrete, and say so when the failure is acceptable.
- **links**: solid when the caller waits for an answer, `"async"` when it doesn't. This is the difference interviewers ask about, so check every arrow.
- **steps**: one real story with a person or a request in it, 3-5 steps, ending with the idea from 2.2.

Plain, short sentences in both languages. Hebrew is written, not translated, and follows the RTL/LTR rules in CLAUDE.md. No long dashes.

## 4. Check it

1. `node tools/validate.js` prints OK. It checks parts, arrows that would cross a box, names that are too long and missing text.
2. Serve the repo and look at it in Hebrew at 390 px wide, then in English on a wide window, then in dark mode. Look for text that leaves its box and arrows that merge into one.
3. Play "Rebuild from memory" yourself. If two parts could fit the same box, their texts aren't sharp enough.
4. Run `node tools/pwa.js` last. Tell the user the link (`#/interview/design/<id>` or `#/lesson/<id>`), and that `/publish` puts it online.
