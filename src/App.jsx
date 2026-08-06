import React, { useState, useMemo } from "react";
import {
  Sparkles, CheckCircle2, Lock, Pencil, AlertTriangle, ChevronRight,
  FileText, ArrowLeft, X, Eye, CornerDownRight, CircleHelp, Search,
  Clock, UserRound, ShieldCheck, History, Undo2
} from "lucide-react";

/* ─────────────────────────────────────────────────────────────
   DESIGN TOKENS  (ledger aesthetic: paper, ink, pine, amber)
───────────────────────────────────────────────────────────── */
const C = {
  paper: "#F7F7F4",
  panel: "#FFFFFF",
  ink: "#1C2733",
  inkSoft: "#5B6B7A",
  line: "#E3E4DE",
  pine: "#166455",       // verified
  pineBg: "#EAF3F0",
  amber: "#A05E0B",      // AI-generated, unverified
  amberBg: "#FBF3E4",
  slate: "#64707C",      // locked / system
  slateBg: "#EFF1F3",
  blue: "#28518F",       // edited by human
  blueBg: "#EAF0F9",
  red: "#A3312B",        // conflict
  redBg: "#FBECEA",
  accent: "#166455",
};

const mono = { fontFamily: "'IBM Plex Mono', ui-monospace, monospace", fontVariantNumeric: "tabular-nums" };

/* ─────────────────────────────────────────────────────────────
   FIELD STATE SYSTEM (Challenge 08)
   Every value in the product carries exactly one of these states.
───────────────────────────────────────────────────────────── */
const STATES = {
  ai:       { label: "AI-extracted",  desc: "Read from a source document by AI. Not yet verified by a person. Click to trace, verify, or correct.", Icon: Sparkles,     color: C.amber, bg: C.amberBg },
  verified: { label: "Verified",      desc: "A person checked this against the source. Click to see the trace and who verified it.",                 Icon: CheckCircle2, color: C.pine,  bg: C.pineBg },
  edited:   { label: "Edited",        desc: "A person overrode the AI value. The original and the reason are kept in the trail.",                    Icon: Pencil,       color: C.blue,  bg: C.blueBg },
  locked:   { label: "Calculated",    desc: "Computed by tax rules from other fields. Can't be typed over — correct its inputs instead.",            Icon: Lock,         color: C.slate, bg: C.slateBg },
  conflict: { label: "Conflict",      desc: "Two sources disagree. The return can't be filed until a person picks one.",                             Icon: AlertTriangle,color: C.red,   bg: C.redBg },
};

function StateChip({ state, small }) {
  const s = STATES[state];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full ${small ? "px-1.5 py-0.5" : "px-2 py-0.5"}`}
      style={{ background: s.bg, color: s.color, fontSize: small ? 10 : 11, fontWeight: 600 }}>
      <s.Icon size={small ? 10 : 12} strokeWidth={2.4} /> {s.label}
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────
   MOCK SOURCE DOCUMENTS  (Challenge 01 — rendered, not images)
───────────────────────────────────────────────────────────── */
const DOCS = {
  w2: {
    id: "w2", name: "W-2 — Meridian Health Systems", kind: "W-2 (2025)", page: 1,
    rows: [
      { box: "Box 1", label: "Wages, tips, other comp.", value: "$84,220.00", key: "w2b1" },
      { box: "Box 2", label: "Federal income tax withheld", value: "$11,918.00", key: "w2b2" },
      { box: "Box 12a", label: "Code D — 401(k)", value: "$6,500.00", key: "w2b12" },
      { box: "Box 17", label: "State income tax", value: "$4,211.00", key: "w2b17" },
    ],
  },
  int1: {
    id: "int1", name: "1099-INT — Lakeview Bank", kind: "1099-INT (2025) · original", page: 1,
    rows: [{ box: "Box 1", label: "Interest income", value: "$412.88", key: "intA" }],
  },
  int2: {
    id: "int2", name: "1099-INT — Lakeview Bank (CORRECTED)", kind: "1099-INT (2025) · corrected", page: 1,
    rows: [{ box: "Box 1", label: "Interest income", value: "$389.14", key: "intB" }],
  },
  div: {
    id: "div", name: "1099-DIV — Beacon Funds", kind: "1099-DIV (2025)", page: 1,
    rows: [
      { box: "Box 1a", label: "Total ordinary dividends", value: "$1,284.50", key: "div1a" },
      { box: "Box 1b", label: "Qualified dividends", value: "$1,102.00", key: "div1b" },
    ],
  },
  nec: {
    id: "nec", name: "1099-NEC — Halstead Consulting LLC", kind: "1099-NEC (2025)", page: 1,
    rows: [{ box: "Box 1", label: "Nonemployee compensation", value: "$18,750.00", key: "nec1" }],
  },
  exp: {
    id: "exp", name: "Client expense summary (uploaded)", kind: "Spreadsheet export · p.2", page: 2,
    rows: [
      { box: "Row 14", label: "Software subscriptions", value: "$1,140.00", key: "ex1" },
      { box: "Row 22", label: "Home office (simplified)", value: "$1,500.00", key: "ex2" },
      { box: "Row 31", label: "Mileage (2,410 mi × $0.70)", value: "$1,687.00", key: "ex3" },
    ],
  },
};

/* ─────────────────────────────────────────────────────────────
   RETURN FIELDS + TRACE DATA  (the spine of the prototype)
───────────────────────────────────────────────────────────── */
const INITIAL_FIELDS = [
  {
    id: "wages", form: "Form 1040 · Line 1a", label: "Wages (W-2 Box 1)", value: 84220.00,
    state: "verified", confidence: 0.99, doc: "w2", anchor: "w2b1",
    transform: "Direct read — no transformation.",
    why: "Single W-2 on file. Box 1 read at 99% OCR confidence; matches employer EIN on record.",
    uncertainty: "None flagged.",
    trail: [{ who: "AI", what: "Extracted $84,220.00 from W-2 Box 1", when: "Mar 2, 9:14 AM" }, { who: "Priya N. (Reviewer)", what: "Verified against source", when: "Mar 2, 11:02 AM" }],
  },
  {
    id: "withholding", form: "Form 1040 · Line 25a", label: "Federal tax withheld", value: 11918.00,
    state: "ai", confidence: 0.98, doc: "w2", anchor: "w2b2",
    transform: "Direct read — no transformation.",
    why: "Read from W-2 Box 2. High print quality; checksum against Boxes 1–6 is consistent.",
    uncertainty: "None flagged. Awaiting human verification.",
    trail: [{ who: "AI", what: "Extracted $11,918.00 from W-2 Box 2", when: "Mar 2, 9:14 AM" }],
  },
  {
    id: "interest", form: "Form 1040 · Line 2b", label: "Taxable interest", value: 389.14,
    state: "conflict", confidence: 0.61, doc: "int2", anchor: "intB",
    conflictWith: { doc: "int1", anchor: "intA", value: 412.88 },
    transform: "Two 1099-INTs from the same payer. The corrected form (issued later) is proposed.",
    why: "Lakeview Bank issued an original ($412.88) and a corrected ($389.14) 1099-INT. The corrected form has a later issue date and a 'CORRECTED' marking, so AI proposes it — but form selection is a filing decision, so it stays blocked until a person confirms.",
    uncertainty: "Cannot rule out that the 'corrected' copy is a duplicate upload. Confidence capped at 61% by policy whenever sources disagree.",
    trail: [{ who: "AI", what: "Detected conflicting 1099-INTs; proposed corrected copy; blocked filing", when: "Mar 3, 8:40 AM" }],
  },
  {
    id: "orddiv", form: "Form 1040 · Line 3b", label: "Ordinary dividends", value: 1284.50,
    state: "ai", confidence: 0.94, doc: "div", anchor: "div1a",
    transform: "Direct read — no transformation.",
    why: "Read from 1099-DIV Box 1a. Payer name matched brokerage on file.",
    uncertainty: "Slight blur on the source scan lowered OCR confidence to 94%.",
    trail: [{ who: "AI", what: "Extracted $1,284.50 from 1099-DIV Box 1a", when: "Mar 2, 9:15 AM" }],
  },
  {
    id: "necinc", form: "Schedule C · Line 1", label: "Gross receipts (1099-NEC)", value: 18750.00,
    state: "ai", confidence: 0.87, doc: "nec", anchor: "nec1",
    transform: "Direct read — no transformation.",
    why: "Read from 1099-NEC Box 1. Payer is new this year (no prior-year match), which lowers confidence.",
    uncertainty: "First year with this payer — worth confirming no additional unreported receipts exist.",
    trail: [{ who: "AI", what: "Extracted $18,750.00 from 1099-NEC Box 1", when: "Mar 2, 9:15 AM" }],
  },
  {
    id: "expenses", form: "Schedule C · Line 28", label: "Total expenses", value: 4327.00,
    state: "ai", confidence: 0.91, doc: "exp", anchor: "ex1",
    transform: "SUM of client sheet rows 14 + 22 + 31:  $1,140.00 + $1,500.00 + $1,687.00 = $4,327.00. Mileage row recomputed at the 2025 IRS rate ($0.70/mi).",
    why: "Three deductible categories found on the client's uploaded sheet. Mileage was re-derived from miles × standard rate rather than trusting the client's arithmetic.",
    uncertainty: "Client sheet had 34 rows; 31 were classified non-deductible or personal. Review the exclusions if expenses look low.",
    trail: [{ who: "AI", what: "Summed 3 rows; recomputed mileage at $0.70/mi", when: "Mar 2, 9:16 AM" }],
  },
  {
    id: "setax", form: "Schedule 2 · Line 4", label: "Self-employment tax", value: 2038.00, // computed below anyway
    state: "locked", confidence: null, doc: null, anchor: null,
    transform: "(Gross receipts − expenses) × 92.35% × 15.3%, rounded.",
    why: "Statutory calculation. It updates automatically when Schedule C inputs change — correct the inputs, not this number.",
    uncertainty: "—",
    trail: [{ who: "System", what: "Computed from Schedule C net profit", when: "live" }],
  },
  {
    id: "stdded", form: "Form 1040 · Line 12", label: "Standard deduction", value: 15350.00,
    state: "locked", confidence: null, doc: null, anchor: null,
    transform: "2025 standard deduction, single filer, under 65.",
    why: "Set by filing status from the intake questionnaire. Change filing status to change this.",
    uncertainty: "—",
    trail: [{ who: "System", what: "Applied single-filer standard deduction", when: "live" }],
  },
];

const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/* ─────────────────────────────────────────────────────────────
   DASHBOARD DATA + REAL PRIORITIZATION LOGIC  (Challenge 07)
───────────────────────────────────────────────────────────── */
const FIRST = ["Daniel","Maya","Robert","Aisha","Tom","Grace","Victor","Lena","Sam","Nadia","Owen","Priya","Hank","Iris","Jonah","Carmen","Felix","Dana","Marcus","Elif","Ruth","Kofi","Anna","Leo"];
const LAST  = ["Reyes","Okafor","Lindqvist","Bhatt","Caruso","Whitfield","Nakamura","Sorenson","Delgado","Marsh","Petrov","Anand","Boone","Calloway","Ferreira","Holt","Iverson","Jain","Klein","Osei","Vance","Byrne","Silva","Grant"];
const STAGES = ["Docs in", "In preparation", "In review", "Waiting on client", "Ready to file"];

function makeReturns() {
  const rs = [];
  for (let i = 0; i < 24; i++) {
    const seed = (i * 2654435761) % 97;
    const stage = STAGES[seed % 5];
    const days = (seed % 13) + 1;                    // days to deadline
    const unverified = stage === "Ready to file" ? 0 : seed % 7;   // unverified AI fields
    const blocked = seed % 9 === 0 && stage !== "Ready to file";
    const waitingDays = stage === "Waiting on client" ? (seed % 6) + 2 : 0;
    rs.push({
      id: i, client: `${FIRST[i]} ${LAST[i]}`, stage, days, unverified, blocked, waitingDays,
      owner: seed % 3 === 0 ? "You" : ["Priya N.", "Marcus D."][seed % 2],
    });
  }
  // Pin the demo return
  rs[0] = { id: 0, client: "Daniel Reyes", stage: "In review", days: 2, unverified: 4, blocked: true, waitingDays: 0, owner: "You" };
  return rs;
}

// The ranking function IS the dashboard. Score = why it's at the top.
function priority(r) {
  let score = 0; const reasons = [];
  if (r.blocked)         { score += 40; reasons.push("Blocked — needs a decision"); }
  if (r.days <= 3)       { score += 30; reasons.push(`Due in ${r.days} day${r.days > 1 ? "s" : ""}`); }
  else if (r.days <= 7)  { score += 12; reasons.push(`Due in ${r.days} days`); }
  if (r.unverified >= 4) { score += 15; reasons.push(`${r.unverified} unverified AI values`); }
  else if (r.unverified > 0) { score += 5; }
  if (r.waitingDays >= 4){ score += 10; reasons.push(`Client silent ${r.waitingDays} days — nudge`); }
  if (r.stage === "Ready to file") { score -= 20; }
  return { score, reasons: reasons.length ? reasons : ["On track"] };
}

/* ─────────────────────────────────────────────────────────────
   DOCUMENT VIEWER — renders a fake source doc with anchors
───────────────────────────────────────────────────────────── */
function DocViewer({ docId, highlight, conflictHighlight }) {
  const doc = DOCS[docId];
  if (!doc) return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
      <Lock size={28} style={{ color: C.slate }} />
      <div style={{ color: C.ink, fontWeight: 600 }}>No source document</div>
      <div style={{ color: C.inkSoft, fontSize: 13, maxWidth: 260 }}>
        This value is calculated by tax rules, not extracted. Its trace shows the formula and inputs instead.
      </div>
    </div>
  );
  return (
    <div className="p-4">
      <div className="mx-auto max-w-md rounded border bg-white p-5 shadow-sm" style={{ borderColor: C.line }}>
        <div className="mb-1 flex items-baseline justify-between">
          <div style={{ fontWeight: 700, color: C.ink, fontSize: 14 }}>{doc.name}</div>
          <div style={{ ...mono, fontSize: 11, color: C.inkSoft }}>p.{doc.page}</div>
        </div>
        <div className="mb-4" style={{ fontSize: 11, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.06em" }}>{doc.kind}</div>
        <div className="space-y-2">
          {doc.rows.map((row) => {
            const hit = row.key === highlight;
            const conflictHit = row.key === conflictHighlight;
            return (
              <div key={row.key}
                className="flex items-center justify-between rounded px-2 py-2 transition-all"
                style={{
                  border: `1.5px solid ${hit ? C.pine : conflictHit ? C.red : "transparent"}`,
                  background: hit ? C.pineBg : conflictHit ? C.redBg : "transparent",
                  boxShadow: hit ? `0 0 0 3px ${C.pineBg}` : "none",
                }}>
                <div>
                  <span style={{ ...mono, fontSize: 11, color: C.inkSoft, marginRight: 8 }}>{row.box}</span>
                  <span style={{ fontSize: 13, color: C.ink }}>{row.label}</span>
                </div>
                <span style={{ ...mono, fontSize: 13, fontWeight: 600, color: hit ? C.pine : conflictHit ? C.red : C.ink }}>{row.value}</span>
              </div>
            );
          })}
        </div>
        {highlight && <div className="mt-3 flex items-center gap-1.5" style={{ fontSize: 11, color: C.pine, fontWeight: 600 }}>
          <Eye size={12} /> Highlighted region feeds the selected return field
        </div>}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   TRACE PANEL — the signature interaction (Challenges 01 + 10)
───────────────────────────────────────────────────────────── */
function TracePanel({ field, onVerify, onOverride, onResolve, onClose }) {
  const [editing, setEditing] = useState(false);
  const [newVal, setNewVal] = useState("");
  const [reason, setReason] = useState("");
  const s = STATES[field.state];

  const steps = [
    { label: "Source", body: field.doc ? `${DOCS[field.doc].name} · page ${DOCS[field.doc].page}` : "Tax rules (no document)" },
    { label: "Transformation", body: field.transform },
    { label: "Return field", body: `${field.form} — ${field.label}` },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between border-b p-4" style={{ borderColor: C.line }}>
        <div>
          <div style={{ fontSize: 11, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.06em" }}>{field.form}</div>
          <div style={{ fontWeight: 700, color: C.ink }}>{field.label}</div>
          <div className="mt-1 flex items-center gap-2">
            <span style={{ ...mono, fontSize: 18, fontWeight: 700, color: s.color }}>{money(field.value)}</span>
            <StateChip state={field.state} />
          </div>
        </div>
        <button onClick={onClose} aria-label="Close trace" className="rounded p-1 hover:bg-black/5"><X size={16} style={{ color: C.inkSoft }} /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Trace chain */}
        <div style={{ fontSize: 11, fontWeight: 700, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.06em" }}>How this number got here</div>
        <div className="mt-2 space-y-0">
          {steps.map((st, i) => (
            <div key={st.label} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="mt-1 h-2 w-2 rounded-full" style={{ background: C.accent }} />
                {i < steps.length - 1 && <div className="w-px flex-1" style={{ background: C.line }} />}
              </div>
              <div className="pb-3">
                <div style={{ fontSize: 11, fontWeight: 700, color: C.ink }}>{st.label}</div>
                <div style={{ fontSize: 13, color: C.inkSoft }}>{st.body}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Confidence + why (Challenge 10) */}
        {field.confidence !== null && (
          <div className="mt-2 rounded-lg border p-3" style={{ borderColor: C.line, background: C.paper }}>
            <div className="flex items-center justify-between">
              <span style={{ fontSize: 12, fontWeight: 700, color: C.ink }}>AI confidence</span>
              <span style={{ ...mono, fontSize: 12, fontWeight: 700, color: field.confidence >= 0.9 ? C.pine : field.confidence >= 0.75 ? C.amber : C.red }}>
                {Math.round(field.confidence * 100)}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full" style={{ background: C.line }}>
              <div className="h-1.5 rounded-full" style={{ width: `${field.confidence * 100}%`, background: field.confidence >= 0.9 ? C.pine : field.confidence >= 0.75 ? C.amber : C.red }} />
            </div>
            <div className="mt-3" style={{ fontSize: 12, color: C.ink }}><b>Why:</b> {field.why}</div>
            <div className="mt-1.5" style={{ fontSize: 12, color: C.inkSoft }}><b>Uncertainty:</b> {field.uncertainty}</div>
          </div>
        )}
        {field.state === "locked" && (
          <div className="mt-2 rounded-lg border p-3" style={{ borderColor: C.line, background: C.slateBg }}>
            <div style={{ fontSize: 12, color: C.ink }}><b>Why you can't edit this:</b> {field.why}</div>
          </div>
        )}

        {/* Conflict resolution (Challenge 10 — correcting the AI) */}
        {field.state === "conflict" && (
          <div className="mt-3 rounded-lg border p-3" style={{ borderColor: C.red, background: C.redBg }}>
            <div className="flex items-center gap-1.5" style={{ fontSize: 12, fontWeight: 700, color: C.red }}>
              <AlertTriangle size={13} /> Two sources disagree — pick one to unblock filing
            </div>
            <div className="mt-2 space-y-2">
              <button onClick={() => onResolve(field.id, field.value, "corrected form")}
                className="w-full rounded border bg-white px-3 py-2 text-left hover:shadow-sm" style={{ borderColor: C.line }}>
                <div className="flex justify-between"><span style={{ fontSize: 12, fontWeight: 600, color: C.ink }}>Corrected 1099-INT <span style={{ color: C.pine }}>(AI proposes)</span></span><span style={{ ...mono, fontSize: 12, fontWeight: 700 }}>{money(field.value)}</span></div>
              </button>
              <button onClick={() => onResolve(field.id, field.conflictWith.value, "original form")}
                className="w-full rounded border bg-white px-3 py-2 text-left hover:shadow-sm" style={{ borderColor: C.line }}>
                <div className="flex justify-between"><span style={{ fontSize: 12, fontWeight: 600, color: C.ink }}>Original 1099-INT</span><span style={{ ...mono, fontSize: 12, fontWeight: 700 }}>{money(field.conflictWith.value)}</span></div>
              </button>
            </div>
          </div>
        )}

        {/* Override flow */}
        {(field.state === "ai" || field.state === "verified" || field.state === "edited") && (
          <div className="mt-3">
            {!editing ? (
              <div className="flex gap-2">
                {field.state === "ai" && (
                  <button onClick={() => onVerify(field.id)}
                    className="flex-1 rounded px-3 py-2 text-white hover:opacity-90" style={{ background: C.pine, fontSize: 13, fontWeight: 600 }}>
                    <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} /> Verify — matches source</span>
                  </button>
                )}
                <button onClick={() => { setEditing(true); setNewVal(String(field.value)); }}
                  className="flex-1 rounded border bg-white px-3 py-2 hover:bg-black/5" style={{ borderColor: C.line, fontSize: 13, fontWeight: 600, color: C.ink }}>
                  <span className="inline-flex items-center gap-1.5"><Pencil size={14} /> Correct this value</span>
                </button>
              </div>
            ) : (
              <div className="rounded-lg border p-3" style={{ borderColor: C.blue, background: C.blueBg }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.blue }}>Override the AI value</div>
                <input value={newVal} onChange={(e) => setNewVal(e.target.value)} aria-label="New value"
                  className="mt-2 w-full rounded border bg-white px-2 py-1.5" style={{ ...mono, fontSize: 13, borderColor: C.line }} />
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required — goes in the audit trail)"
                  aria-label="Override reason"
                  className="mt-2 w-full rounded border bg-white px-2 py-1.5" style={{ fontSize: 12, borderColor: C.line }} />
                <div className="mt-2 flex gap-2">
                  <button disabled={!reason.trim() || isNaN(parseFloat(newVal))}
                    onClick={() => { onOverride(field.id, parseFloat(newVal), reason); setEditing(false); setReason(""); }}
                    className="rounded px-3 py-1.5 text-white disabled:opacity-40" style={{ background: C.blue, fontSize: 12, fontWeight: 600 }}>
                    Save override
                  </button>
                  <button onClick={() => setEditing(false)} className="rounded px-3 py-1.5" style={{ fontSize: 12, color: C.inkSoft }}>Cancel</button>
                </div>
                <div className="mt-2" style={{ fontSize: 11, color: C.inkSoft }}>
                  Downstream calculated fields update instantly. The AI's original value stays in the trail.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Audit trail */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5" style={{ fontSize: 11, fontWeight: 700, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            <History size={12} /> Trail
          </div>
          <div className="mt-1.5 space-y-1.5">
            {field.trail.map((t, i) => (
              <div key={i} className="flex items-baseline gap-2" style={{ fontSize: 12 }}>
                <span style={{ ...mono, fontSize: 10, color: C.inkSoft, whiteSpace: "nowrap" }}>{t.when}</span>
                <span style={{ color: C.ink }}><b>{t.who}:</b> {t.what}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   RETURN REVIEW SCREEN  (01 + 08 + 10 in one surface)
───────────────────────────────────────────────────────────── */
function ReviewScreen({ fields, setFields, onBack }) {
  const [selectedId, setSelectedId] = useState("interest"); // land on the conflict — the most urgent thing
  const [legendOpen, setLegendOpen] = useState(false);
  const selected = fields.find((f) => f.id === selectedId) || null;

  // Live recomputation of locked fields (proves overrides flow downstream)
  const computed = useMemo(() => {
    const g = (id) => fields.find((f) => f.id === id)?.value ?? 0;
    const net = g("necinc") - g("expenses");
    const seTax = Math.max(0, Math.round(net * 0.9235 * 0.153));
    const totalIncome = g("wages") + g("interest") + g("orddiv") + net;
    const taxable = Math.max(0, totalIncome - g("stdded"));
    return { seTax, totalIncome, taxable };
  }, [fields]);

  const displayValue = (f) => (f.id === "setax" ? computed.seTax : f.value);

  const verify = (id) => setFields((fs) => fs.map((f) => f.id === id
    ? { ...f, state: "verified", trail: [...f.trail, { who: "You", what: "Verified against source", when: "just now" }] } : f));

  const override = (id, val, reason) => setFields((fs) => fs.map((f) => f.id === id
    ? { ...f, value: val, state: "edited", trail: [...f.trail, { who: "You", what: `Overrode ${money(f.value)} → ${money(val)}. Reason: “${reason}”`, when: "just now" }] } : f));

  const resolve = (id, val, which) => setFields((fs) => fs.map((f) => f.id === id
    ? { ...f, value: val, state: "verified", confidence: 0.99, doc: which === "corrected form" ? "int2" : "int1", anchor: which === "corrected form" ? "intB" : "intA", conflictWith: undefined,
        trail: [...f.trail, { who: "You", what: `Resolved conflict — chose the ${which} (${money(val)})`, when: "just now" }] } : f));

  const unresolved = fields.filter((f) => f.state === "ai" || f.state === "conflict").length;
  const conflicts = fields.filter((f) => f.state === "conflict").length;

  return (
    <div className="flex h-full flex-col">
      {/* Context bar */}
      <div className="flex items-center justify-between border-b px-4 py-2.5" style={{ borderColor: C.line, background: C.panel }}>
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="flex items-center gap-1 rounded px-2 py-1 hover:bg-black/5" style={{ fontSize: 13, color: C.inkSoft }}>
            <ArrowLeft size={14} /> Queue
          </button>
          <div style={{ fontWeight: 700, color: C.ink }}>Daniel Reyes — 2025 Form 1040</div>
          {conflicts > 0 ? (
            <span className="rounded-full px-2 py-0.5" style={{ background: C.redBg, color: C.red, fontSize: 11, fontWeight: 700 }}>
              Blocked · {conflicts} conflict{conflicts > 1 ? "s" : ""}
            </span>
          ) : unresolved > 0 ? (
            <span className="rounded-full px-2 py-0.5" style={{ background: C.amberBg, color: C.amber, fontSize: 11, fontWeight: 700 }}>
              {unresolved} to verify
            </span>
          ) : (
            <span className="rounded-full px-2 py-0.5" style={{ background: C.pineBg, color: C.pine, fontSize: 11, fontWeight: 700 }}>
              Ready for sign-off
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span style={{ fontSize: 12, color: C.inkSoft }}>{unresolved} item{unresolved !== 1 ? "s" : ""} need review</span>
          <button onClick={() => setLegendOpen((v) => !v)} className="flex items-center gap-1 rounded border px-2 py-1 hover:bg-black/5"
            style={{ borderColor: C.line, fontSize: 12, color: C.ink }}>
            <CircleHelp size={13} /> What the marks mean
          </button>
        </div>
      </div>

      {/* Shared status model — staff wording; stage derives from live state */}
      <div className="border-b px-4 py-2" style={{ borderColor: C.line, background: C.paper }}>
        <div className="mx-auto" style={{ maxWidth: 560 }}>
          <Timeline current={unresolved > 0 ? 2 : 3} audience="staff" />
        </div>
      </div>

      {/* Affordance legend (Challenge 08 made explicit) */}
      {legendOpen && (
        <div className="border-b px-4 py-3" style={{ borderColor: C.line, background: C.paper }}>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
            {Object.entries(STATES).map(([k, s]) => (
              <div key={k} className="rounded border bg-white p-2" style={{ borderColor: C.line }}>
                <StateChip state={k} small />
                <div className="mt-1" style={{ fontSize: 11, color: C.inkSoft }}>{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Return fields (left) */}
        <div className="w-2/5 overflow-y-auto border-r" style={{ borderColor: C.line, background: C.panel }}>
          <div className="px-4 pt-3 pb-1" style={{ fontSize: 11, fontWeight: 700, color: C.inkSoft, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Return values — click any number to trace it
          </div>
          {fields.map((f) => {
            const s = STATES[f.state];
            const isSel = f.id === selectedId;
            return (
              <button key={f.id} onClick={() => setSelectedId(f.id)}
                className="flex w-full items-center justify-between border-b px-4 py-3 text-left transition-colors"
                style={{ borderColor: C.line, background: isSel ? s.bg : "transparent", borderLeft: `3px solid ${isSel ? s.color : "transparent"}` }}>
                <div>
                  <div style={{ fontSize: 11, color: C.inkSoft }}>{f.form}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.ink }}>{f.label}</div>
                </div>
                <div className="flex items-center gap-2">
                  {f.confidence !== null && f.state === "ai" && (
                    <span style={{ ...mono, fontSize: 10, color: f.confidence >= 0.9 ? C.inkSoft : C.amber }}>{Math.round(f.confidence * 100)}%</span>
                  )}
                  <span style={{ ...mono, fontSize: 14, fontWeight: 600, color: s.color }}>{money(displayValue(f))}</span>
                  <s.Icon size={14} style={{ color: s.color }} strokeWidth={2.4} />
                  <ChevronRight size={14} style={{ color: C.line }} />
                </div>
              </button>
            );
          })}
          {/* Live totals strip */}
          <div className="px-4 py-3" style={{ background: C.paper }}>
            {[["Total income", computed.totalIncome], ["Taxable income", computed.taxable], ["Self-employment tax", computed.seTax]].map(([l, v]) => (
              <div key={l} className="flex items-center justify-between py-0.5">
                <span style={{ fontSize: 12, color: C.inkSoft }}>{l} <Lock size={10} style={{ display: "inline", color: C.slate }} /></span>
                <span style={{ ...mono, fontSize: 13, fontWeight: 700, color: C.ink }}>{money(v)}</span>
              </div>
            ))}
            <div className="mt-1" style={{ fontSize: 10, color: C.inkSoft }}>Recalculates live when a value above changes — try an override.</div>
          </div>
        </div>

        {/* Source document (middle) */}
        <div className="w-1/3 overflow-y-auto" style={{ background: C.paper }}>
          <DocViewer docId={selected?.doc} highlight={selected?.anchor}
            conflictHighlight={selected?.state === "conflict" ? undefined : undefined} />
          {selected?.state === "conflict" && (
            <div className="px-4 pb-4">
              <div className="mb-1 flex items-center gap-1" style={{ fontSize: 11, fontWeight: 700, color: C.red }}>
                <CornerDownRight size={12} /> The disagreeing source
              </div>
              <DocViewer docId={selected.conflictWith.doc} highlight={undefined} conflictHighlight={selected.conflictWith.anchor} />
            </div>
          )}
        </div>

        {/* Trace panel (right) */}
        <div className="w-1/3 min-w-0" style={{ background: C.panel, borderLeft: `1px solid ${C.line}` }}>
          {selected ? (
            <TracePanel field={{ ...selected, value: displayValue(selected) }} onVerify={verify} onOverride={override} onResolve={resolve} onClose={() => setSelectedId(null)} />
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-center" style={{ color: C.inkSoft, fontSize: 13 }}>
              Select a return value to see where it came from.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   DASHBOARD  (Challenge 07 — decisions, not reporting)
───────────────────────────────────────────────────────────── */
function Dashboard({ onOpen, fields }) {
  const [filter, setFilter] = useState("Needs you");
  const [q, setQ] = useState("");
  const returns = useMemo(() => {
    const rs = makeReturns();
    // Demo return reflects LIVE field state — resolving the conflict updates this row
    const conflicts = fields.filter((f) => f.state === "conflict").length;
    const unverified = fields.filter((f) => f.state === "ai" || f.state === "conflict").length;
    rs[0] = { ...rs[0], blocked: conflicts > 0, unverified,
      stage: conflicts > 0 ? "In review" : unverified > 0 ? "In review" : "Ready to file" };
    return rs;
  }, [fields]);

  const ranked = useMemo(() => {
    let rs = returns.map((r) => ({ ...r, ...priority(r) }));
    if (filter === "Needs you") rs = rs.filter((r) => r.owner === "You" && r.score > 0);
    if (filter === "Blocked") rs = rs.filter((r) => r.blocked);
    if (filter === "Waiting on client") rs = rs.filter((r) => r.stage === "Waiting on client");
    if (filter === "Ready to file") rs = rs.filter((r) => r.stage === "Ready to file");
    if (q) rs = rs.filter((r) => r.client.toLowerCase().includes(q.toLowerCase()));
    return rs.sort((a, b) => b.score - a.score);
  }, [returns, filter, q]);

  const counts = {
    blocked: returns.filter((r) => r.blocked).length,
    due3: returns.filter((r) => r.days <= 3).length,
    waiting: returns.filter((r) => r.stage === "Waiting on client").length,
    ready: returns.filter((r) => r.stage === "Ready to file").length,
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-6">
      <div className="flex items-end justify-between">
        <div>
          <div style={{ fontSize: 12, color: C.inkSoft }}>Wednesday, March 4 · 41 days to the deadline</div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: "-0.01em" }}>What needs you right now</h1>
        </div>
        <div className="flex items-center gap-2 rounded border bg-white px-2 py-1.5" style={{ borderColor: C.line }}>
          <Search size={14} style={{ color: C.inkSoft }} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a client" aria-label="Find a client"
            className="bg-transparent outline-none" style={{ fontSize: 13, width: 140 }} />
        </div>
      </div>

      {/* Stat cards = filters, not decoration */}
      <div className="mt-4 grid grid-cols-4 gap-2">
        {[["Blocked", counts.blocked, C.red, C.redBg, "Blocked"],
          ["Due ≤ 3 days", counts.due3, C.amber, C.amberBg, "Needs you"],
          ["Waiting on client", counts.waiting, C.blue, C.blueBg, "Waiting on client"],
          ["Ready to file", counts.ready, C.pine, C.pineBg, "Ready to file"]].map(([label, n, color, bg, target]) => (
          <button key={label} onClick={() => setFilter(target)}
            className="rounded-lg border p-3 text-left transition-shadow hover:shadow-sm"
            style={{ borderColor: filter === target ? color : C.line, background: filter === target ? bg : "#fff" }}>
            <div style={{ ...mono, fontSize: 20, fontWeight: 700, color }}>{n}</div>
            <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 600 }}>{label}</div>
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2">
        {["Needs you", "Blocked", "Waiting on client", "Ready to file", "All"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className="rounded-full border px-3 py-1"
            style={{ fontSize: 12, fontWeight: 600, borderColor: filter === f ? C.ink : C.line, background: filter === f ? C.ink : "#fff", color: filter === f ? "#fff" : C.inkSoft }}>
            {f}
          </button>
        ))}
      </div>

      {/* Ranked queue — each row says WHY it's ranked there */}
      <div className="mt-3 overflow-hidden rounded-lg border bg-white" style={{ borderColor: C.line }}>
        {ranked.length === 0 && (
          <div className="p-8 text-center" style={{ color: C.inkSoft, fontSize: 13 }}>Nothing here. Clear the filter to see the full queue.</div>
        )}
        {ranked.map((r, i) => (
          <button key={r.id} onClick={() => r.id === 0 && onOpen()}
            className="flex w-full items-center justify-between border-b px-4 py-3 text-left transition-colors hover:bg-black/[0.025]"
            style={{ borderColor: C.line, cursor: r.id === 0 ? "pointer" : "default", opacity: r.id === 0 || i < 30 ? 1 : 1 }}>
            <div className="flex items-center gap-3">
              <span style={{ ...mono, fontSize: 11, color: C.inkSoft, width: 18 }}>{i + 1}</span>
              <div>
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 14, fontWeight: 700, color: C.ink }}>{r.client}</span>
                  {r.id === 0 && <span className="rounded px-1.5 py-0.5" style={{ background: C.pineBg, color: C.pine, fontSize: 10, fontWeight: 700 }}>DEMO — open me</span>}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  {r.reasons.map((reason) => (
                    <span key={reason} className="rounded px-1.5 py-0.5"
                      style={{ fontSize: 11, fontWeight: 600, background: reason.startsWith("Blocked") ? C.redBg : reason.startsWith("Due") ? C.amberBg : C.slateBg, color: reason.startsWith("Blocked") ? C.red : reason.startsWith("Due") ? C.amber : C.slate }}>
                      {reason}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div style={{ fontSize: 11, color: C.inkSoft }}>{r.stage}</div>
                <div className="flex items-center justify-end gap-1" style={{ fontSize: 11, color: C.inkSoft }}>
                  <UserRound size={11} /> {r.owner}
                </div>
              </div>
              <div className="text-right" style={{ width: 52 }}>
                <div style={{ ...mono, fontSize: 13, fontWeight: 700, color: r.days <= 3 ? C.red : C.ink }}>{r.days}d</div>
                <div style={{ fontSize: 10, color: C.inkSoft }}>to due</div>
              </div>
              <ChevronRight size={16} style={{ color: r.id === 0 ? C.pine : C.line }} />
            </div>
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5" style={{ fontSize: 11, color: C.inkSoft }}>
        <Clock size={12} /> Ranked by a scoring function (blocked +40 · due ≤3d +30 · ≥4 unverified AI values +15 · silent client +10). The chips on each row are the score, explained.
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STATUS TIMELINE  (Challenge 06 — same model, audience-aware words)
───────────────────────────────────────────────────────────── */
function Timeline({ current, audience }) {
  const stages = audience === "client"
    ? ["Documents received", "We're preparing", "We're reviewing", "Your approval", "Filed"]
    : ["Docs in", "Preparation", "Review", "Client approval", "Filed"];
  return (
    <div className="flex items-center" role="list" aria-label="Return progress">
      {stages.map((s, i) => (
        <React.Fragment key={s}>
          <div role="listitem" className="flex flex-col items-center" style={{ minWidth: 0 }}>
            <div className="flex h-5 w-5 items-center justify-center rounded-full"
              style={{ background: i < current ? C.pine : i === current ? C.ink : C.line, color: "#fff" }}>
              {i < current ? <CheckCircle2 size={12} /> : <span style={{ ...mono, fontSize: 10, fontWeight: 700 }}>{i + 1}</span>}
            </div>
            <div className="mt-1 text-center" style={{ fontSize: 10, fontWeight: i === current ? 700 : 500, color: i === current ? C.ink : C.inkSoft, maxWidth: 74 }}>{s}</div>
          </div>
          {i < stages.length - 1 && <div className="mx-1 h-px flex-1" style={{ background: i < current ? C.pine : C.line, minWidth: 12, marginBottom: 16 }} />}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   CLIENT VIEW  (Challenges 03 + 05 + 06 — same product, client role)
   Rule: next action understood in 10 seconds; no AI internals shown.
───────────────────────────────────────────────────────────── */
function ClientView({ fields }) {
  const [uploaded, setUploaded] = useState(false);
  const conflicts = fields.filter((f) => f.state === "conflict").length;
  const stage = 2; // "We're reviewing" while the firm works
  const docs = [
    { name: "W-2 — Meridian Health Systems", ok: true },
    { name: "1099-INT — Lakeview Bank", ok: true },
    { name: "1099-DIV — Beacon Funds", ok: true },
    { name: "1099-NEC — Halstead Consulting", ok: true },
    { name: "Form 1098 — Mortgage interest", ok: uploaded },
  ];
  const outstanding = docs.filter((d) => !d.ok).length;

  return (
    <div className="mx-auto max-w-xl px-6 py-8">
      <div style={{ fontSize: 13, color: C.inkSoft }}>Welcome back, Daniel</div>
      <h1 style={{ fontSize: 22, fontWeight: 800, color: C.ink, letterSpacing: "-0.01em" }}>Your 2025 tax return</h1>

      {/* The one thing that matters — next action, above everything */}
      <div className="mt-4 rounded-xl border p-4"
        style={{ borderColor: outstanding ? C.amber : C.pine, background: outstanding ? C.amberBg : C.pineBg }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: outstanding ? C.amber : C.pine }}>
          {outstanding ? "One thing needs you" : "Nothing needs you right now"}
        </div>
        {outstanding ? (
          <>
            <div className="mt-1" style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>Upload your mortgage interest form (1098)</div>
            <div style={{ fontSize: 13, color: C.inkSoft }}>Your lender sent this in January. It's the last document we're waiting on.</div>
            <button onClick={() => setUploaded(true)}
              className="mt-3 rounded px-4 py-2 text-white hover:opacity-90" style={{ background: C.ink, fontSize: 13, fontWeight: 600 }}>
              Upload document
            </button>
          </>
        ) : (
          <div className="mt-1" style={{ fontSize: 14, color: C.ink }}>
            All your documents are in. {conflicts > 0 ? "Your accountant is double-checking a bank form — we'll message you if anything is needed." : "Your accountant is finishing the review. You'll be asked to approve before anything is filed."}
          </div>
        )}
      </div>

      {/* Shared status model, client-safe words */}
      <div className="mt-6 rounded-xl border bg-white p-4" style={{ borderColor: C.line }}>
        <div className="mb-3" style={{ fontSize: 12, fontWeight: 700, color: C.ink }}>Where your return is</div>
        <Timeline current={stage} audience="client" />
        <div className="mt-3 flex items-center gap-1.5" style={{ fontSize: 12, color: C.inkSoft }}>
          <UserRound size={12} /> Next step is owned by <b style={{ color: C.ink }}>&nbsp;your accountant</b> — nothing is stuck on you{outstanding ? " except the upload above" : ""}.
        </div>
      </div>

      {/* Documents — progress, not process */}
      <div className="mt-4 rounded-xl border bg-white p-4" style={{ borderColor: C.line }}>
        <div className="mb-2 flex items-center justify-between">
          <div style={{ fontSize: 12, fontWeight: 700, color: C.ink }}>Your documents</div>
          <div style={{ ...mono, fontSize: 11, color: C.inkSoft }}>{docs.filter((d) => d.ok).length}/{docs.length} received</div>
        </div>
        {docs.map((d) => (
          <div key={d.name} className="flex items-center justify-between border-b py-2 last:border-0" style={{ borderColor: C.line }}>
            <span style={{ fontSize: 13, color: C.ink }}>{d.name}</span>
            {d.ok
              ? <span className="flex items-center gap-1" style={{ fontSize: 11, fontWeight: 600, color: C.pine }}><CheckCircle2 size={13} /> Received</span>
              : <span className="flex items-center gap-1" style={{ fontSize: 11, fontWeight: 600, color: C.amber }}><Clock size={13} /> Waiting on you</span>}
          </div>
        ))}
      </div>
      <div className="mt-3" style={{ fontSize: 11, color: C.inkSoft }}>
        Note: the client never sees AI confidence, conflicts, or internal review states — same data model, audience-appropriate detail.
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   APP SHELL
───────────────────────────────────────────────────────────── */
export default function App() {
  const [screen, setScreen] = useState("dashboard");
  const [role, setRole] = useState("preparer");
  const [fields, setFields] = useState(INITIAL_FIELDS);

  return (
    <div className="flex h-screen flex-col" style={{ background: C.paper, fontFamily: "'IBM Plex Sans', system-ui, sans-serif", color: C.ink }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700;800&family=IBM+Plex+Mono:wght@400;600;700&display=swap');
        button:focus-visible { outline: 2px solid ${C.accent}; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }`}</style>

      {/* Top bar */}
      <div className="flex items-center justify-between border-b px-4 py-2" style={{ borderColor: C.line, background: C.ink }}>
        <div className="flex items-center gap-2">
          <FileText size={16} style={{ color: "#8FC7B9" }} />
          <span style={{ fontWeight: 800, color: "#fff", fontSize: 14, letterSpacing: "0.01em" }}>GreenGrowth</span>
          <span style={{ color: "#8A97A3", fontSize: 12 }}>· {role === "preparer" ? "Preparer workspace" : "Client portal"}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex overflow-hidden rounded-full border" style={{ borderColor: "#3A4A5A" }} role="group" aria-label="Switch role">
            {[["preparer", "Preparer"], ["client", "Client view"]].map(([r, label]) => (
              <button key={r} onClick={() => setRole(r)} className="px-3 py-1"
                style={{ fontSize: 11, fontWeight: 600, background: role === r ? "#fff" : "transparent", color: role === r ? C.ink : "#B9C2CB" }}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2" style={{ fontSize: 12, color: "#B9C2CB" }}>
            <UserRound size={14} /> {role === "preparer" ? "Charan · Preparer" : "Daniel Reyes · Client"}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {role === "client"
          ? <ClientView fields={fields} />
          : screen === "dashboard"
            ? <Dashboard onOpen={() => setScreen("review")} fields={fields} />
            : <ReviewScreen fields={fields} setFields={setFields} onBack={() => setScreen("dashboard")} />}
      </div>
    </div>
  );
}
