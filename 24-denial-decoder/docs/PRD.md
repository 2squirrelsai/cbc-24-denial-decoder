# PRD — Denial Decoder

**Project 24 · Vertical · Medium build · Fourth to ship**

> Medical bills, EOBs, and appeals — on the payer portal, where the bill actually is.

---

## 1. Problem

A hospital bill or an Explanation of Benefits arrives written in a language
designed for two institutions to talk to each other. Five-digit procedure codes.
"Allowed amount." "Adjustment." "Patient responsibility." A denial reason code and
a sentence of boilerplate. Somewhere in there is the answer to *why am I being
charged $4,200*, and it is not addressed to you.

Billing errors are not rare. A Hacker News thread on insurance denials drew 1,034
points and 923 comments, with practitioners and patients describing systematic
mis-coding, up-coding, and duplicate line items. People are already solving this by
hand — screenshotting an EOB, pasting it into a chat window, and publicly reporting
four- and five-figure outcomes.

Nobody has built the tool. The work happens on the payer portal, behind a login, on
a page nobody can copy cleanly. And the clock is running: under ERISA a participant
has **at least 180 days** to file an internal appeal, and missing that window
forfeits it.

## 2. Who it's for

**Patients handling their own bills.** That is the entire market for v1, and the
boundary is legal as well as commercial — see §4.

Not for: providers, billers, clinics, revenue-cycle teams, or anyone acting on
behalf of a patient. The moment the user is a covered entity or its business
associate, the architecture has to change and this design does not serve them.

## 3. The wedge

Nothing runs on the payer portal. Claim-management software replaces the system of
record for institutions; consumer tools are static explainers with no access to
your actual bill or your actual plan. The gap is a tool that reads *this bill*
against *your plan document* on *the page where the bill lives*.

Willingness to pay is unusual for a consumer product: the amounts in dispute are
routinely in the thousands, and people already pay advocates a percentage to do
this manually.

## 4. The legal architecture — the load-bearing part

**None of what follows is legal advice, and this section needs review by counsel
before the product ships.** It is the structural reasoning the design rests on, and
it is written down so it can be checked rather than assumed.

### HIPAA

HIPAA regulates **covered entities** — health plans, clearinghouses, and providers
who transmit health information electronically — and their **business associates.**
A patient handling their own health information is neither. An individual reading
their own EOB is not regulated by HIPAA, and a tool that helps them do it is not
automatically a business associate, provided it never acts on behalf of a covered
entity and never receives protected health information on one's behalf.

**This is precisely why the consumer boundary in §2 is not a market-segmentation
choice.** Research already established that Anthropic's zero-data-retention
explicitly does **not** cover CORS browser applications or the Files API, and that
Claude in Chrome is unavailable to HIPAA organizations. A browser-direct BYOK
extension therefore **cannot be made HIPAA-compliant** — and does not need to be,
as long as the user is a patient handling their own records.

A provider-facing version would require a server proxy operating under a Business
Associate Agreement. That is a different product with a different architecture, and
it is out of scope permanently, not deferred.

### Washington's My Health My Data Act

This is the sharper near-term exposure, and it is easy to miss.

MHMDA has **no revenue or size threshold** — a solo developer is in scope. It
applies to out-of-state entities that collect data from Washington residents or
anyone physically in Washington. "Consumer health data" is defined broadly enough
to include **inferences** about health status. Violations are unfair or deceptive
acts under Washington's Consumer Protection Act, which carries a **private right of
action**. (Notably, MHMDA provides no statutory or liquidated damages — plaintiffs
must prove actual damages, which limits class-action viability but does not
eliminate individual exposure.)

The mitigation is architectural, not contractual. If health data never leaves the
machine by default, and the cloud path is per-document opt-in with local redaction
first, there is very little to litigate about. A privacy policy and a consent flow
are required regardless.

Other state health-privacy statutes and GDPR's special-category rules point the
same direction. The design below is what falls out of taking all of them
seriously at once.

### CPT codes — a hard build constraint

**We cannot ship a CPT code database.** The AMA licenses CPT content for any use in
software, including storage, display, and internal use, and identifies no free or
exempt category. A purchased codebook explicitly does not confer the right to use
the codes in an electronic product.

What is public and shippable: **HCPCS Level II** (CMS), **ICD-10** (CMS), **NDC**
(FDA), CMS place-of-service codes, and the standard claim adjustment reason codes.

The workaround is better than the database anyway: **the descriptor is almost
always printed next to the code on the bill.** Read it off the page. That is more
accurate than a lookup table, it is always current, and it sidesteps the license
entirely.

## 5. Scope

### In
- Read an EOB, claim detail, or itemized bill on the page the user is already
  logged into
- Accept the user's plan document (SPD, benefits booklet, coverage letter) as a
  local corpus
- Flag discrepancies between the bill, the plan, and public code data
- Cite every flag to a specific line on the bill **and** a specific clause in the
  plan document
- Track appeal deadlines and warn before they expire
- Draft an appeal letter the user reviews, edits, and sends themselves
- Explain what each line actually means, in plain language

### Out
- **Medical advice of any kind.** Never comments on whether care was necessary,
  appropriate, or worth its price.
- **Legal advice.** It drafts a letter; it does not advise on rights, and it says so.
- **Any accusation.** It reports *this line appears twice* and *your plan says
  preventive screening is covered at 100%*. It never says fraud, never says the
  insurer is acting in bad faith, and never characterizes intent.
- **Outcome prediction.** No "you'll probably win," no success percentages.
- **Automatic submission.** Nothing is sent anywhere on the user's behalf, ever.
- Provider, biller, or clinic use — see §4.
- Storing or transmitting the plan document wholesale.
- Any CPT code database.

## 6. The privacy architecture

Everything falls out of one rule: **medical data is the most sensitive category
this portfolio will ever touch, so the default must be that none of it moves.**

1. **The plan document never leaves the machine.** Uploaded by the user, parsed and
   indexed locally in IndexedDB via the offscreen document. Only the specific
   clause relevant to a flagged line is ever a candidate for transmission.
2. **Local redaction runs before any cloud call.** Gemini Nano strips name, member
   ID, subscriber ID, SSN, date of birth, address, account and claim numbers, and
   provider identifiers. The user sees the redacted payload with the removals
   highlighted, before it moves. This is the single best use of the local tier
   anywhere in this portfolio.
3. **Cloud is per-document opt-in**, never a persistent setting. Appeal drafting is
   a `quality: 'final'` task genuinely beyond an on-device model, so the cloud tier
   has to exist — but it is a deliberate act each time.
4. **Every transmission is in the ledger** with a payload hash, per the core
   contract.
5. **No server, no account, no telemetry.** There is nothing to breach.

## 7. What it actually looks for

Deterministic where possible, model-assisted where not — and always labeled which:

| Check | Basis |
|---|---|
| Duplicate line items | Deterministic |
| Arithmetic: allowed − paid − adjustments ≠ patient responsibility | Deterministic |
| Service date outside the coverage period | Deterministic, against the plan |
| Deductible or out-of-pocket maximum already met | Deterministic, against plan accumulators |
| Place-of-service code inconsistent with the setting described | Public CMS code data |
| Preventive service billed as diagnostic | Model-assisted, cites the plan clause |
| Unbundling — components billed separately that are normally one code | Model-assisted, flagged as a question not a finding |
| Balance billing that may be prohibited under the No Surprises Act | Model-assisted, always framed as "worth asking about" |
| Network status inconsistent with the plan's directory language | Model-assisted |
| Coordination-of-benefits errors with a second plan | Model-assisted |

**Nothing is presented as certain that isn't.** Deterministic findings say *this
line appears twice.* Model-assisted findings say *this may have been billed as
diagnostic when your plan covers it as preventive — worth asking.* The visual
distinction between the two is a requirement, not a style preference.

## 8. The deadline tracker

Arguably the highest-value feature and the cheapest to build.

Under ERISA a participant has **at least 180 days** from the denial to file an
internal appeal (a plan's own documents may allow longer). Once filed, the plan
must respond within **72 hours** for urgent care, **30 days** pre-service, and **60
days** post-service — and it cannot extend those without the participant's consent.

The app records the denial date, computes the window, and warns at 30, 14, and 3
days remaining via `chrome.alarms`. It also surfaces external review rights, which
most non-grandfathered plans must provide and most people never learn they have.

A missed deadline forfeits the appeal. Nothing else in the product is as
consequential as a calendar reminder.

## 9. Tone

Someone using this is stressed, possibly sick, and possibly facing a bill they
cannot pay. The copy has to be calm, concrete, and free of both catastrophizing and
false reassurance.

- Never "you've been ripped off." Never "this is outrageous."
- Never "you'll win this." Never a probability.
- Say what the document says, what the plan says, and where they disagree.
- Note plainly that most billing errors are resolved with a phone call, and that
  the appeal letter is the escalation, not the first step.

## 10. Success criteria

- **C1** Install shows no permission dialog
- **C2** A real EOB with a duplicate line item is flagged deterministically, citing
  the line
- **C3** Every flag links to both a bill line and a plan clause
- **C4** The redaction preview shows exactly what will be removed before any
  transmission
- **C5** With no API key and no cloud consent, deterministic checks, plain-language
  explanation, and the deadline tracker all still work
- **C6** No CPT descriptor data ships in the package
- **C7** A denial dated today produces a correct 180-day deadline with alarms at
  30, 14, and 3 days
- **C8** No string in the product characterizes an insurer's intent

## 11. Risks

| Risk | Mitigation |
|---|---|
| A user relies on a wrong flag and damages their own appeal | Deterministic and model-assisted findings are visually distinct. Model-assisted ones are phrased as questions. Every flag cites its source so the user can check it |
| Perceived as medical or legal advice | Explicit disclaimers at first run and on every generated letter. The letter is a draft the user edits and sends |
| MHMDA / state health-privacy exposure | Local by default, per-document cloud opt-in, local redaction first, no server, published privacy policy. Reviewed by counsel before launch |
| CPT licensing violation | No code database ships. Descriptors are read off the page. `verify.mjs` gains a check for bundled CPT-shaped data |
| Payer portal layouts vary enormously and change often | Model-based extraction rather than per-payer selectors, with a confidence signal and a "this doesn't look like a bill" state. Never silently mis-parse |
| Scope creep into provider tooling | §4 makes it a legal boundary, not a roadmap item |
| Emotional harm from a confident wrong answer | Tone rules in §9, no outcome prediction, no accusation, and a visible "get help" path to state insurance regulators and patient advocates |

## 12. Why this one fourth

It is the highest-value unserved job found anywhere in the research and the first
one with real legal constraints to navigate. It also exercises the last untested
part of the core — the cloud tier with a genuine consent gate and a local
redaction pass in front of it — which is exactly the machinery every regulated
vertical after it will need.
