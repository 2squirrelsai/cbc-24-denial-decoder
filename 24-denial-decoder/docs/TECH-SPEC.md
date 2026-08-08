# Technical Spec — Denial Decoder

Depends on `@cbc/core@0.1.0` for `capture/` (extract + anchor), `route/` (all three
tiers), `consent/` (gate + ledger), `keys/`, `offscreen/`, `store/`, `panel/`.

This is the first app to exercise the **cloud tier with a real consent gate**, and
the first to put a **local redaction pass** in front of it.

---

## 1. Manifest

```json
{
  "manifest_version": 3,
  "name": "Denial Decoder — understand your medical bill",
  "version": "0.1.0",
  "description": "Read your EOB or hospital bill against your own plan document, find discrepancies, track appeal deadlines, and draft an appeal you send yourself.",
  "minimum_chrome_version": "138",
  "permissions": ["activeTab", "scripting", "storage", "sidePanel", "alarms", "offscreen"],
  "optional_host_permissions": ["https://api.anthropic.com/*"],
  "background": { "service_worker": "src/sw/sw.js", "type": "module" },
  "side_panel": { "default_path": "src/panel/panel.html" },
  "options_page": "src/options/options.html",
  "action": { "default_title": "Decode this bill" },
  "icons": { "16": "icons/16.png", "32": "icons/32.png", "48": "icons/48.png", "128": "icons/128.png" }
}
```

**Install-time warnings: zero.** No `host_permissions`, no content scripts.
`alarms` (no warning) drives the deadline tracker. `api.anthropic.com` is requested
only when the user first enables the cloud tier.

The extension runs on the payer portal the user is **already logged into**, via
`activeTab`. It never sees, stores, or automates credentials, and it never
navigates. Say this in the store listing — it is the first question anyone will ask.

---

## 2. Architecture

```
  user is logged into their payer portal, viewing an EOB
                        │  clicks the action
                        ▼
  ┌──────────────────────────────────────────────────────────┐
  │ scripting.executeScript → @cbc/core capture (ISOLATED)   │
  │   PageCapture with text-quote anchors per block          │
  └───────────────────────┬──────────────────────────────────┘
                          ▼
  ┌──────────────────────────────────────────────────────────┐
  │ offscreen document — everything below stays LOCAL        │
  │   · parse claim lines                                    │
  │   · IndexedDB: plan document index, claim history        │
  │   · deterministic checks (§5)                            │
  │   · Gemini Nano: classification + REDACTION (§6)         │
  └───────────┬──────────────────────────────┬───────────────┘
              │ deterministic findings       │ model-assisted candidates
              ▼                              ▼
  ┌──────────────────────┐      ┌────────────────────────────────┐
  │ side panel           │      │ consent gate — PER DOCUMENT     │
  │ findings + citations │◀────▶│ shows the REDACTED payload      │
  │ deadline tracker     │      │ with removals highlighted        │
  └──────────────────────┘      └───────────────┬────────────────┘
                                                │ only on explicit click
                                                ▼
                                  ┌────────────────────────────┐
                                  │ service worker → Claude    │
                                  │ ledger.record() BEFORE     │
                                  └────────────────────────────┘
```

Nothing crosses the offscreen boundary without passing the gate.

---

## 3. File tree

```
24-denial-decoder/
├── manifest.json
├── icons/{16,32,48,128}.png
└── src/
    ├── sw/
    │   ├── sw.js              entry: static listeners only
    │   ├── capture.js         invoke core capture on the active tab
    │   ├── deadlines.js       alarm scheduling + windows
    │   └── draft.js           appeal letter — cloud tier, gated
    ├── offscreen/
    │   ├── offscreen.html
    │   ├── offscreen.js
    │   ├── parse.js           page → ClaimDocument
    │   ├── checks.js          DETERMINISTIC checks only
    │   ├── redact.js          local PII stripping — runs before any egress
    │   └── plan.js            plan document index (IndexedDB)
    ├── panel/
    │   ├── panel.html
    │   ├── panel.js
    │   └── panel.css
    ├── options/
    │   ├── options.html
    │   └── options.js
    └── data/
        ├── hcpcs-l2.json      CMS — public
        ├── pos-codes.json     CMS place-of-service — public
        └── carc-rarc.json     claim adjustment reason codes — public
```

> **`data/` contains no CPT.** The AMA licenses CPT content for any use in software
> — storage, display, or internal — with no exempt category. Descriptors are read
> off the rendered page, which is more accurate and always current. `verify.mjs`
> gains a check for bundled CPT-shaped data.

---

## 4. `ClaimDocument`

```js
{
  kind: 'eob' | 'itemized_bill' | 'claim_detail' | 'denial_letter' | 'unknown',
  confidence,                 // 0–1; below 0.6 the panel says so and stops
  payer, provider,
  claimNumber,                // redacted before any egress
  serviceDates: { from, to },
  denialDate,                 // drives the deadline tracker
  lines: [{
    id, code, codeSystem: 'HCPCS'|'CPT'|'ICD10'|'NDC'|'REV'|'unknown',
    descriptorFromPage,       // read off the page — NEVER from a shipped table
    units, billed, allowed, planPaid, adjustment, patientResponsibility,
    placeOfService, networkStatus, denialCode,
    anchor                    // @cbc/core text-quote anchor → the exact line
  }],
  totals: { billed, allowed, planPaid, patientResponsibility },
  parseWarnings: []
}
```

`codeSystem: 'CPT'` is a *recognition* of the code's shape, not a lookup. We never
resolve it against shipped data.

---

## 5. Deterministic checks — `offscreen/checks.js`

**No model calls. Ever.** These produce findings the user can verify with a
calculator, and they are the product's floor.

| Check | Rule |
|---|---|
| Duplicate line | Same code + service date + units appearing more than once |
| Arithmetic | `allowed − planPaid − adjustments ≠ patientResponsibility` |
| Total mismatch | Line items don't sum to stated totals |
| Coverage window | Service date outside the plan's effective dates |
| Accumulators | Deductible or out-of-pocket max already satisfied per the plan |
| Units implausible | Unit count exceeding a per-code sanity bound from public data |
| Place of service | POS code inconsistent with the described setting (CMS table) |
| Denial code | CARC/RARC resolved from the public table to plain language |

Findings carry `basis: 'deterministic'` and render with a distinct visual treatment
from model-assisted ones. **That distinction is a requirement, not styling.**

---

## 6. Local redaction — `offscreen/redact.js`

Runs before *any* candidate text is eligible for the cloud tier. On-device only.

**Removed:** patient and subscriber name, member ID, subscriber ID, SSN, date of
birth, address, phone, email, account number, claim number, provider NPI, and any
free-text that resolves to a person.

**Preserved:** codes, descriptors, dollar amounts, dates of service, denial reason
codes, place-of-service, network status, plan clause text. Those carry the entire
analytical signal and none of the identity.

Two-stage:
1. **Deterministic patterns** — SSN, NPI, member-ID formats, dates, emails, phones.
   Fast and it never misses a well-formed identifier.
2. **Gemini Nano pass** for free-text names and anything positional the patterns
   miss.

Output is a `RedactionReport`:

```js
{ redactedText, removals: [{ span, category, replacement }], residualRisk: 'low'|'review' }
```

`residualRisk: 'review'` when the local model was unavailable or flagged low
confidence. **In that state the gate defaults to "don't send"** and says why.

The panel renders the redacted payload with every removal highlighted, before the
gate. The user sees exactly what would leave.

---

## 7. Model-assisted analysis

Two distinct tasks with different profiles.

### Local — classification and explanation

```js
{ sensitivity: 'high', size: ~3000, quality: 'draft', budget: 'free' }   // → LOCAL
```

Plain-language explanation of each line, preventive-vs-diagnostic classification,
network-status reading. Runs on-device against unredacted text, because nothing
leaves.

### Cloud — the appeal letter

```js
{ sensitivity: 'high', size: ~6000, quality: 'final', budget: 'metered' }
```

`sensitivity: 'high'` means the core router **cannot** reach the cloud tier without
an explicit per-task consent grant. Drafting a persuasive, plan-citing appeal is
genuinely beyond an on-device model, which is why this tier exists here and not in
01, 18, or 33.

The gate requires, in order:
1. `chrome.permissions.request({ origins: ['https://api.anthropic.com/*'] })`
2. An API key in `@cbc/core` `keys/vault`
3. A completed `RedactionReport` with `residualRisk: 'low'`
4. `consent/gate` approval **showing the redacted payload**
5. A per-document confirmation — never a persistent setting

`ledger.record()` before the fetch, per the core contract.

**Every model-assisted finding must cite a bill line anchor and a plan clause
anchor.** A finding that cannot cite both is dropped, not displayed with a caveat.

---

## 8. The plan document — `offscreen/plan.js`

The user uploads their SPD, benefits booklet, or coverage letter via the panel
(`<input type="file">` — no permission needed).

- Parsed and chunked in the offscreen document, indexed in IndexedDB
- **Never transmitted wholesale.** Only the specific clause matched to a flagged
  line is ever a cloud candidate, and only after redaction
- Clause matching is local: keyword and section-header retrieval over the index,
  then a Gemini Nano relevance pass. No embeddings in v1 — the corpus is one
  document and lexical retrieval is sufficient
- Stored under the user's own label; deletable from options with one click, which
  purges the IndexedDB store

---

## 9. Deadline tracker — `sw/deadlines.js`

The cheapest high-value feature in the portfolio.

| Window | Value | Source |
|---|---|---|
| Internal appeal filing | **≥180 days** from denial | ERISA; a plan's own documents may allow longer, so the panel says "at least" |
| Plan response — urgent | 72 hours | ERISA |
| Plan response — pre-service | 30 days | ERISA |
| Plan response — post-service | 60 days | ERISA |

Plans **cannot extend these without the participant's consent** — surface that, it
is routinely not known.

- `chrome.alarms` at 30, 14, and 3 days remaining, created idempotently
- The panel shows days remaining and the computed date, not a countdown widget
- External review rights are surfaced for non-grandfathered plans, with a pointer
  to the denial notice, which is required to describe the process
- If `denialDate` can't be parsed, **ask the user** rather than guessing. A wrong
  deadline is worse than no deadline

---

## 10. Panel

```
┌──────────────────────────────────────────────────┐
│ EOB · Aetna · claim 03/14/2026      confidence ●●●│
├──────────────────────────────────────────────────┤
│ ⏱ Appeal window: 147 days left (expires Sep 12)  │
├──────────────────────────────────────────────────┤
│ FOUND — you can check these yourself             │
│ ▪ Line 4 appears twice (99213, 03/14)      →line │
│ ▪ Allowed − paid − adj = $312, bill says $487 →  │
├──────────────────────────────────────────────────┤
│ WORTH ASKING ABOUT                               │
│ ▪ Line 2 may be preventive, billed diagnostic    │
│   your plan §4.2 covers screening at 100%  →both │
├──────────────────────────────────────────────────┤
│ [ Upload plan document ]   [ Draft appeal → ]    │
└──────────────────────────────────────────────────┘
```

- **FOUND** = deterministic, phrased as fact. **WORTH ASKING ABOUT** = model-assisted,
  phrased as a question. Different headers, different weight, no exceptions
- Every finding's arrow scroll-highlights the source: the bill line in the page, the
  plan clause in a viewer
- "Draft appeal" is disabled until a plan document is loaded and the gate is passed
- A persistent footer: *this isn't medical or legal advice; most billing errors are
  resolved with a phone call; here's how to reach your state insurance regulator*

---

## 11. Failure modes

| Condition | Behavior |
|---|---|
| Page isn't a bill (`confidence < 0.6`) | "This doesn't look like a bill or EOB." Stop. Never partially parse |
| PDF rendered in the browser viewer | Attempt text-layer capture; on failure ask the user to download and upload it |
| No plan document loaded | Deterministic checks, explanations, and deadlines all still run. Appeal drafting disabled with the reason shown |
| Local model unavailable | Deterministic checks + deadlines still run. Redaction falls back to patterns only and sets `residualRisk: 'review'`, which **blocks** the cloud tier |
| No API key / consent declined | Everything except the drafted letter. The panel says what's missing, once |
| `denialDate` unparseable | Ask. Never infer a deadline |
| Multiple claims on one page | Parse each separately; the panel lists them and the user picks |
| Portal is a heavy SPA that re-renders | Capture on invocation only; a Rescan button, and a timestamp on the findings |

---

## 12. `verify.mjs` addition — check 11

```
11 · No CPT data — fails if any file under an app's data/ contains ≥20 entries
     keyed by a 5-digit numeric code paired with a descriptor string.
```

Heuristic, deliberately loose, and it errs toward asking. HCPCS Level II codes are
alphanumeric (letter + four digits), so the public tables we *do* ship don't trip
it. This is a licensing tripwire, not a linter.

---

## 13. Definition of done

- [ ] Loads unpacked with **no permission dialog**
- [ ] `pnpm verify 24` passes, including new check 11
- [ ] No CPT descriptor data anywhere in the package
- [ ] A real EOB with a duplicated line is flagged deterministically, citing the line
- [ ] Arithmetic mismatch flagged with both figures shown
- [ ] Every model-assisted finding cites a bill anchor **and** a plan clause anchor;
      findings that can't are dropped, not caveated
- [ ] Deterministic and model-assisted findings are visually and verbally distinct
- [ ] Redaction preview shows every removal highlighted before the gate
- [ ] Local model unavailable → `residualRisk: 'review'` → cloud tier blocked
- [ ] Denial dated today produces a correct ≥180-day window with alarms at 30/14/3
- [ ] Unparseable denial date prompts the user rather than guessing
- [ ] Plan document never transmitted wholesale; deleting it purges IndexedDB
- [ ] With no key and no consent: checks, explanations, and deadlines all work
- [ ] No string characterizes an insurer's intent, predicts an outcome, or gives
      medical or legal advice
- [ ] Disclaimer visible at first run and on every generated letter
- [ ] Nothing is ever submitted on the user's behalf
- [ ] Worker terminated to "inactive", deadline alarm still fires — **DevTools closed**
