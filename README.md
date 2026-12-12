# BriefReady — Round 2 (The Build)

**Team Akatsuki · TryHackingMe / We Code Hackathon · Round 2 submission**
Krushna — Product Lead, Research, Frontend, Documentation

## What it is

BriefReady is a single-page website where a freelancer or small team pastes **one client
project request** (chat / WhatsApp / email) and gets a draft brief that separates:

- **✓ Confirmed** — requirements explicitly stated in the request, each with the exact quoted phrase it came from
- **? Unclear** — wording that is stated but vague (`modern`, `simple`, `ASAP`, `quickly`…), each flag explaining the decision it leaves open
- **○ Missing** — decisions from our 10-point Missing Decision Checklist that the request never settles

It then generates an **editable brief built only from confirmed details** (everything else
reads **"To be confirmed"**), an editable **deliverables checklist**, and a **prioritised list
of questions (max 7)** to send the client — each with its own Copy button.

**Core principle — Never Invent:** BriefReady is an evidence-linked extractor, not a
generator. If the request didn't say it, BriefReady does not state it; it flags it.

## How to run

No build step, no dependencies, no server needed.

- **Simplest:** open `index.html` in any modern browser (double-click the file).
- **Local server (optional):** `python3 -m http.server 8000` in this folder, then visit `http://localhost:8000`
- **Deploy (any static host):**
  - **Netlify:** drag this whole `app/` folder onto https://app.netlify.com/drop
  - **GitHub Pages:** push this folder to a repo → Settings → Pages → deploy from branch
  - **Vercel:** `vercel deploy` in this folder, framework preset "Other"

Files: `index.html` (page), `styles.css` (design + print view), `engine.js` (analysis engine),
`app.js` (UI logic), `test.mjs` (engine tests).

## Features (mapped to the Round 1 plan)

| Plan feature | Implementation |
|---|---|
| F1 Paste input + original shown alongside | Left column: input card + original request panel, always visible |
| F2 Extraction (deliverables, features, constraints, dates, responsibilities) | `engine.js` extractors, every item cites its source phrase |
| F3 Confirmed / Unclear / Missing with citations | Three labelled lists; Confirmed & Unclear always carry the quote |
| F4 Vague-term flagging | 48-term lexicon, each mapped to the decision it leaves open; terms highlighted in the original text |
| F5 Editable brief, confirmed-only, "To be confirmed" | Brief fields are editable inputs generated only from confirmed evidence |
| F6 Deliverables checklist | Tickable, editable, add-your-own items; maps 1-to-1 to confirmed deliverables/features |
| F7 Prioritised questions, max 7 | Ordered deadline → quantity → features → content → brand → platform → budget |
| F8 Separate Copy buttons + print view | Copy brief / checklist / questions separately; Print button with print stylesheet |
| F9 Worked example + empty state | "Try the example" loads the §4.3 bakery request; how-it-works empty state |
| F10 Drafts in localStorage | Input and all edits auto-save in the browser only; Clear removes them |
| F11 Completeness score | "X of 10 decisions settled" with progress meter |

## How it meets the brief

- Accepts one pasted request as the core input and displays its original wording alongside the review ✓
- Extracts explicit deliverables, features, constraints, dates and responsibilities when stated ✓
- Labels each point Confirmed, Unclear or Missing, citing the phrase for Confirmed and Unclear items ✓
- Flags vague terms (`modern`, `simple`, `ASAP`…) and identifies decisions the request does not settle ✓
- Generates an editable brief and checklist using only confirmed details; unresolved fields are "To be confirmed" ✓
- Suggests a short, prioritised list of questions the user can copy and send to the client ✓
- Core workflow runs end to end with no assistance: paste → analyse → edit → copy ✓
- No integrations, as specified in the problem statement ✓

## Technology & disclosure

- **Stack (as built):** dependency-free HTML, CSS and vanilla JavaScript — a deliberate
  simplification of the Round 1 plan's React/TypeScript stack. Same engine design, same
  features, zero build step, works offline, deploys anywhere, and nothing can break from a
  CDN outage during judging. The engine is a direct port of the planned TypeScript design.
- **Analysis:** deterministic rule-based pipeline in `engine.js` (Segment → Extract →
  Classify → Missing-check → Generate). **No LLM and no AI generation of requirements** —
  an LLM would fluently invent the very details this product exists to expose. Every label
  is traceable to a quoted phrase, and the same input always gives the same output.
- **Privacy:** all analysis runs in the browser. Pasted text is never transmitted, logged or
  stored on a server; drafts persist only in the user's own localStorage.
- **Human oversight:** labels are suggestions; every output is editable; nothing is sent to a
  client automatically.
- **AI assistance disclosure:** AI assistance was used during development for drafting code
  scaffolding and documentation, per the event's submission-integrity rules. Product design,
  the 10-point checklist, the lexicon and the test expectations are the team's own.
- **Licences:** no third-party libraries are used at runtime. Fonts are system fonts.

## Tests

```
node test.mjs
```

49 assertions covering: the §4.3 bakery worked example (website/menu/ordering Confirmed;
`modern`/`simple`/`premium`/`quickly` Unclear; pages/deadline/content/budget/done Missing;
**zero invented facts** — the brief contains no page count, date or amount that was not
stated), a detailed request (settles 10/10), a logo request, an app request, lexicon size
(≥40 terms), the 10-point checklist, empty input, determinism, and negations
("no online payment" / "not a website" never become Confirmed).
