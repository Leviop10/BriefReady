# BriefReady — Round 3 (Final Product Improvement)

**Team Akatsuki · TryHackingMe / We Code Hackathon**
Lead: Hermes · with Krushna — Product Lead, Research, Frontend, Documentation

Round 1 was the plan, Round 2 the working app. Round 3 delivers the three
improvements promised in Round 2, on the same live link:
**(1) Hinglish/Hindi support**, **(2) smarter extraction**
(chat threads, contradictions, payment terms, revision rounds) and
**(3) client-ready sharing / answer-back** are all in.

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
| F4 Vague-term flagging | 74-term English + Hinglish + Hindi lexicon (`simple sa`, `premium type ka`, `bada sa`, `achha wala`, `mehenga nahi`, `jaldi`…), each mapped to the decision it leaves open; terms highlighted in the original text |
| F12 Hinglish / Hindi support (Round 3) | Hinglish money (`20 hazar` = ₹20,000, `1.5 lakh` = ₹1,50,000, `30k tak` = up to ₹30,000; `20 hazar ke aas paas` stays approximate ~₹20,000 and Unclear, never an exact figure), Hinglish deadlines (`kal tak`, `2-3 din me`, `agle hafte tak` — `jaldi` alone is still not a date), Hinglish features (`online order hona chahiye`), both platforms (`Android aur iPhone dono pe`), business name (`shop ka naam Sharma Stores`) |
| F13 Chat threads + contradictions (Round 3) | A pasted chat thread is read end to end, so answers in later messages count (`30k tak chalega, deadline next Friday`); WhatsApp timestamps are stripped (never read as deadlines); a freelancer's proposal in the thread is not counted as a client requirement until the client agrees; if a request is later ruled out or changed (`website nahi sirf Instagram page`, `5 page… ab 8 page`, `WordPress nahi Shopify`), the latest instruction wins and the change is flagged Unclear |
| F14 Payment terms + revision rounds (Round 3) | Splits (`50% advance, 50% on delivery`, `aadha advance, baaki delivery pe`, `payment 50-50`), advance amounts, payment method (`UPI payment kar dunga` is how the client pays, not a website feature), per-item rates (`har page ke 2 hazar` — total stays Missing), monthly budgets (`₹5,000 / month`), negotiable/undecided budget flagged; revision rounds (`do baar revision`, `2 rounds of revisions`, `ek revision free, uske baad charge`, `unlimited revisions` confirmed as stated **and** flagged no-cap), handover formats (`final files PNG aur SVG`) |
| F15 Client-ready sharing + answer-back (Round 3) | **Print client brief (PDF)** prints brief + checklist only; **Copy share link** encodes the whole brief in the URL hash (no server, read-only for the receiver, editing disabled); **Client answers** mode pastes the client's replies and re-analyses everything together — Missing shrinks, changed decisions follow latest-wins and are flagged |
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

189 assertions covering: the §4.3 bakery worked example (website/menu/ordering Confirmed;
`modern`/`simple`/`premium`/`quickly` Unclear; pages/deadline/content/budget/done Missing;
**zero invented facts** — the brief contains no page count, date or amount that was not
stated), a detailed request (settles 10/10), a logo request, an app request, lexicon size,
the 10-point checklist, empty input, determinism, negations
("no online payment" / "not a website" never become Confirmed), Hinglish support
(approximate `20 hazar ke aas paas` never confirmed as exact, `kal tak` / `2-3 din me`
deadlines, `online order hona chahiye`, Android + iPhone both confirmed,
`shop ka naam Sharma Stores`), chat-thread / contradiction handling
(WhatsApp timestamps, unagreed freelancer proposals, quantity/platform changes,
latest instruction wins and flagged), payment terms and revision rounds,
Devanagari Hindi, share-link round-trip, client-answers shrinking Missing,
and a **40-request golden set** (bakery to Devanagari) asserting confirmed
labels, missing decisions and never-confirmed items for every request.
