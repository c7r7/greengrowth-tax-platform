# GreenGrowth — AI Tax Platform Prototype

Covers challenges **07 (Actionable Dashboard)**, **01 (Source Document Traceability)**, **08 (Clickable vs. Editable)**, and **10 (Trustworthy AI)** in depth, with **05 (Roles)**, **06 (Status & Progress)**, and **03 (Where to Start)** demonstrated through a client-view toggle — one product, not separate demos. The dashboard is the front door; clicking a return lands in the review surface where traceability, affordances, and AI trust live.

## The core idea

Every value in the product carries exactly one of five states — **AI-extracted / Verified / Edited / Calculated / Conflict** — each with a fixed icon and color used identically on every screen. That single system is the answer to challenge 08, and it's what makes 01 and 10 work: the state tells you what you can do (click to trace, verify, override, or resolve), and clicking any number opens its full trace — source document, highlighted region, transformation applied, confidence, the AI's reasoning, its stated uncertainty, and the audit trail.

## Walkthrough (3 minutes)

1. **Dashboard** ranks returns by a visible scoring function (blocked +40, due ≤3d +30, unverified AI values +15, silent client +10). Each row shows *why* it's ranked where it is — the chips are the score, explained. Stat cards are filters, not decoration.
2. Open **Daniel Reyes** (top of the queue, blocked). The review screen lands on the blocking item: **two 1099-INTs from the same bank that disagree**. Both documents render side by side with the disagreeing boxes highlighted. The AI proposes the corrected form but is capped at 61% confidence by policy — source selection is a filing decision, so it stays blocked until a person chooses.
3. Click **wages** → a verified direct read. Click **Schedule C expenses** → a real transformation (three rows summed, mileage recomputed at the 2025 IRS rate rather than trusting client arithmetic).
4. **Override anything**: a reason is required, the original value stays in the trail, and the locked totals at the bottom (SE tax, taxable income) recalculate live — proving corrections flow downstream instead of breaking the workflow.
5. **Calculated fields** can't be typed over, and the trace explains *why* and what to change instead.
6. Resolving the conflict updates **every status surface**: the return header pill, the staff timeline, and Daniel's row back on the dashboard (blocked chip clears, stage advances). One state, no contradictions.
7. Toggle **Client view** (top right). Same return, same data model, different audience: a single "one thing needs you" card answers the 10-second rule (challenge 03), the timeline uses client-safe words — "We're reviewing", not "Open items" (challenge 06) — and the client never sees AI confidence, conflicts, or internal states (challenges 05 + 06). Upload the missing 1098 and the next-action card resolves.

## What's real vs. simulated

**Real:** all UI and interaction logic — the prioritization/ranking function, filtering, search, the five-state affordance system, verify/override/resolve flows, audit trails, and live recomputation of dependent fields when a value changes.

**Simulated:** documents are rendered mock data, not parsed files. Extraction confidence, AI explanations, and the conflict are authored fixtures. There is no backend, auth, or model call.

**In production**, the mock layer would be replaced by a document-ingestion pipeline (OCR → field classification → an LLM pass producing the same JSON shape the UI already consumes: value, source anchor, transformation, confidence, rationale, uncertainty). The UI contract wouldn't change — that was the point of designing the response shape first.

## Decisions I'd defend

- **Confidence changes behavior, not just color.** ≥90% renders quietly; below that the score surfaces on the row; conflicting sources cap at 61% and block filing regardless of OCR quality. A number that doesn't change what happens next is decoration.
- **"Locked" always explains itself.** Read-only without a reason erodes trust faster than any AI error.
- **Overrides are reversible and attributed.** The fastest way to make people trust AI is to make it cheap to correct.
- **One state system across screens** instead of per-screen styling — consistency is what makes affordances learnable.
- **Status is derived, never stored as a label.** The header pill, timeline stage, and dashboard chips all compute from field state, so no surface can contradict another.
- **Same status model, audience-specific words.** Staff see "Review"; the client sees "We're reviewing" and is told who owns the next step. Detail differs by audience; truth doesn't.

## What I deliberately didn't build

Auth, real parsing, a full messaging/collaboration layer (challenge 02), and mobile layouts — the brief grades the interaction model, and every hour on infrastructure is an hour off the graded surface.
