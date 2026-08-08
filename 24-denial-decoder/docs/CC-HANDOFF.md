# Claude Code Handoff — Denial Decoder

## Context

Build a Chrome extension that helps a patient understand and appeal their own
medical bill, on the payer portal where the bill actually lives. It reads an EOB or
itemized bill on the page the user is already logged into, checks it against the
user's own plan document, flags discrepancies with citations to both, tracks the
appeal deadline, and drafts an appeal letter the user reviews and sends themselves.

This is the highest-value unserved job in the research — a Hacker News thread on
insurance denials drew 1,034 points, and people are already doing this by hand with
four- and five-figure outcomes — and it is the first project with real legal
constraints shaping the architecture.

**Read `docs/PRD.md` §4 before writing any code.** Three constraints are
load-bearing and non-obvious:

1. **Consumer-only, permanently.** A patient handling their own records isn't a
   HIPAA covered entity, which is what makes this legal. Anthropic's zero-data-
   retention does not cover CORS browser apps, so a browser-direct BYOK extension
   cannot be HIPAA-compliant — and doesn't need to be, until you sell to a provider.
   That version needs a server proxy under a BAA and is out of scope permanently.
2. **Washington's My Health My Data Act has no size threshold**, reaches
   out-of-state developers, covers inferred health status, and carries a private
   right of action. The mitigation is architectural: local by default, per-document
   cloud opt-in, local redaction first.
3. **CPT codes are AMA-licensed for any software use, with no exempt category.**
   Ship no CPT database. Read descriptors off the rendered page — more accurate,
   always current, no license.

## Tech Stack

- **Platform**: Chrome Extension Manifest V3, `minimum_chrome_version: 138`
- **Language**: JavaScript, ESM. JSDoc types, no TypeScript
- **Shared package**: `@cbc/core` — `capture/` (extract + anchor), `route/` (all
  three tiers), `consent/` (gate + ledger), `keys/`, `offscreen/`, `store/`,
  `panel/`. First app to use the cloud tier with a real gate
- **Local inference**: Chrome built-in AI — classification, explanation, redaction
- **Cloud inference**: Anthropic Messages API, appeal drafting only, gated
- **Storage**: IndexedDB (offscreen) for the plan index and claim history
- **Public data shipped**: HCPCS Level II (CMS), place-of-service (CMS), CARC/RARC
- **Runtime dependencies**: none
- **Backend**: none. No server, no account, no telemetry

## Project Location

```
/Users/anthonyturner/projects/claude-browser-extensions/24-denial-decoder
```

`@cbc/core` must exist first.

## Requirements

1. Ship the exact manifest in `docs/TECH-SPEC.md` §1. Install-time permissions are
   `activeTab`, `scripting`, `storage`, `sidePanel`, `alarms`.
2. Capture the active tab via `@cbc/core` on user invocation only. Never navigate,
   never touch credentials, never automate the portal.
3. Parse into the `ClaimDocument` shape in §4, with a text-quote anchor per line.
   Below `confidence: 0.6`, stop and say so — never partially parse.
4. Implement every deterministic check in §5 with **no model calls**.
5. Implement two-stage local redaction per §6, emitting a `RedactionReport`.
   `residualRisk: 'review'` must **block** the cloud tier.
6. Render the redacted payload with every removal highlighted, before the gate.
7. Gate the cloud tier behind all five steps in §7, in order, per document.
8. Every model-assisted finding must cite a bill-line anchor **and** a plan-clause
   anchor. Drop findings that can't cite both — do not display them with a caveat.
9. Render deterministic findings under **FOUND** as statements and model-assisted
   ones under **WORTH ASKING ABOUT** as questions. Visually distinct.
10. Accept a plan document via `<input type="file">`, index it in IndexedDB, and
    never transmit it wholesale.
11. Implement the deadline tracker per §9 with alarms at 30, 14, and 3 days.
    Prompt for the denial date when it can't be parsed.
12. Draft the appeal letter through the cloud tier. The user edits and sends it.
13. Ship the persistent disclaimer footer and the first-run disclaimer.
14. Add `verify.mjs` check 11 per §12.
15. Handle every row of the §11 failure-mode table.

## Architecture & Design Decisions

Settled. Do not revisit.

- **Consumer-only.** No provider, biller, or clinic features, ever. It is a legal
  boundary, not a roadmap item.
- **No CPT data ships.** Descriptors come off the page.
- **Local redaction runs before anything is eligible for the cloud.** Not after,
  not concurrently.
- **The plan document never leaves the machine wholesale.** Only a matched clause,
  redacted, is ever a candidate.
- **Deterministic checks never call a model** and always run, regardless of key,
  consent, or network.
- **The visual distinction between deterministic and model-assisted findings is a
  requirement**, not styling.
- **A finding that can't cite both anchors is dropped.**
- **Cloud consent is per-document**, never a persistent setting.
- Clause retrieval is lexical in v1 — one document, no embeddings needed.
- Nothing is ever submitted on the user's behalf.

## File Structure

```
24-denial-decoder/
├── manifest.json
├── icons/{16,32,48,128}.png     # node tools/icons.mjs 24-denial-decoder "#d4b25e"
└── src/
    ├── sw/
    │   ├── sw.js                # entry — static top-level listeners ONLY
    │   ├── capture.js
    │   ├── deadlines.js         # ERISA windows + alarms
    │   └── draft.js             # appeal letter — cloud tier, gated
    ├── offscreen/
    │   ├── offscreen.html
    │   ├── offscreen.js
    │   ├── parse.js             # page → ClaimDocument
    │   ├── checks.js            # DETERMINISTIC ONLY — no model calls
    │   ├── redact.js            # local PII stripping, runs before any egress
    │   └── plan.js              # plan document index (IndexedDB)
    ├── panel/{panel.html,panel.js,panel.css}
    ├── options/{options.html,options.js}
    └── data/
        ├── hcpcs-l2.json        # CMS — public
        ├── pos-codes.json       # CMS — public
        └── carc-rarc.json       # public
```

## What NOT to Do

- Do NOT ship a CPT code database, or any file mapping 5-digit numeric codes to
  descriptors. Read descriptors off the page. Check 11 fails the build on this.
- Do NOT build any provider, biller, clinic, or revenue-cycle feature. It changes
  the legal posture and this architecture cannot support it.
- Do NOT send anything to the cloud before local redaction completes with
  `residualRisk: 'low'`.
- Do NOT transmit the plan document wholesale.
- Do NOT make cloud consent a persistent setting. Per document, every time.
- Do NOT give medical advice, or comment on whether care was necessary,
  appropriate, or fairly priced.
- Do NOT give legal advice. The output is a draft letter the user sends.
- Do NOT characterize an insurer's or provider's intent. No "fraud," no "bad
  faith," no "they're overcharging you." Report what the documents say.
- Do NOT predict outcomes or give success probabilities.
- Do NOT submit, send, file, or transmit anything on the user's behalf.
- Do NOT infer a denial date. Ask.
- Do NOT display a model-assisted finding that can't cite both anchors.
- Do NOT let deterministic checks depend on a model, a key, or a network.
- Do NOT store, autofill, or automate portal credentials, and do NOT navigate the
  portal.
- Do NOT partially parse a low-confidence page.
- Do NOT add `host_permissions`, content scripts, `tabs`, or `debugger`.
- Do NOT add a server, an account system, analytics, or telemetry.
- Do NOT write catastrophizing or reassuring copy. Calm and concrete.
- Do NOT use `setTimeout`/`setInterval` in the service worker or hold state in
  globals.
- Do NOT make the `onMessage` listener `async`.
- Do NOT add runtime npm dependencies.

## Environment Variables

None. The optional Anthropic key is user-supplied at runtime and stored in
`chrome.storage.local` via `@cbc/core` `keys/vault`.

## Dependencies to Install

```bash
pnpm install
node tools/icons.mjs 24-denial-decoder "#d4b25e"
# Public code tables — download once, commit to data/:
#   HCPCS Level II and place-of-service from CMS; CARC/RARC from the public list.
#   NO CPT.
```

## Phasing

### Phase 1 — Parse and check
- Manifest, icons, service worker, offscreen document
- `parse.js` → `ClaimDocument` with anchors and a confidence signal
- `checks.js` — every deterministic check, no model calls
- Panel: FOUND section with citations
- **Verify**: a real EOB with a duplicate line is flagged, citing the line;
  arithmetic mismatches show both figures; a non-bill page is refused

### Phase 2 — Deadlines
- `deadlines.js`: ERISA windows, alarms at 30/14/3, prompt on unparseable date
- External review surfacing
- **Verify**: a denial dated today produces a correct ≥180-day window; the alarm
  fires after the worker has gone inactive, with DevTools closed

### Phase 3 — Plan document and local analysis
- `plan.js`: upload, chunk, index in IndexedDB, lexical clause retrieval, delete
- Local classification and plain-language explanation
- WORTH ASKING ABOUT section, dual-anchor citation enforced
- **Verify**: preventive-vs-diagnostic flag cites both a bill line and a plan
  clause; deleting the plan purges IndexedDB

### Phase 4 — Redaction, gate, and drafting
- `redact.js`: deterministic patterns then Gemini Nano, `RedactionReport`
- Redaction preview with highlighted removals
- Full five-step gate, then appeal drafting via the cloud tier
- `verify.mjs` check 11
- **Verify**: local model unavailable → `review` → cloud blocked; the preview shows
  every removal; the letter carries its disclaimer

## Deliverable Checklist

- [ ] Loads unpacked with **no permission dialog**
- [ ] `pnpm verify 24` passes, including new check 11
- [ ] No CPT descriptor data anywhere in the package
- [ ] Duplicate line flagged deterministically, citing the line
- [ ] Arithmetic mismatch flagged with both figures
- [ ] Every model-assisted finding cites a bill anchor and a plan clause anchor
- [ ] FOUND vs WORTH ASKING ABOUT are visually and verbally distinct
- [ ] Redaction preview highlights every removal before the gate
- [ ] `residualRisk: 'review'` blocks the cloud tier
- [ ] Plan document never transmitted wholesale; delete purges IndexedDB
- [ ] Correct ≥180-day window with alarms at 30/14/3
- [ ] Unparseable denial date prompts rather than guessing
- [ ] With no key and no consent: checks, explanations, deadlines all work
- [ ] Low-confidence page is refused, not partially parsed
- [ ] No string characterizes intent, predicts an outcome, or gives medical or
      legal advice
- [ ] Disclaimer at first run and on every generated letter
- [ ] Nothing submitted on the user's behalf
- [ ] Deadline alarm fires with the worker inactive and DevTools closed
- [ ] Zero runtime dependencies
