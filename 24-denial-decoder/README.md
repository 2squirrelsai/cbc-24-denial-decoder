# 24 · Denial Decoder

> Medical bills, EOBs, and appeals — on the payer portal, where the bill actually is.

**Status:** skeleton. Loads unpacked, does nothing yet.
**Build order:** fourth, after `@cbc/core`.

## Read `docs/PRD.md` §4 first

Three verified constraints shape the whole architecture:

1. **Consumer-only, permanently.** A patient handling their own records isn't a
   HIPAA covered entity — that's what makes this legal. Anthropic's ZDR doesn't
   cover CORS browser apps, so this can never be HIPAA-compliant. A provider
   version needs a server proxy under a BAA and is out of scope forever.
2. **Washington's My Health My Data Act** has no size threshold, reaches
   out-of-state developers, covers *inferred* health status, and carries a private
   right of action. Mitigation is architectural, not contractual.
3. **CPT codes are AMA-licensed for any software use, with no exempt category.**
   No code database ships. Descriptors are read off the rendered page — more
   accurate, always current, no license.

## The deadline is the feature

Under ERISA a participant has **at least 180 days** from denial to file an internal
appeal. Once filed the plan must respond in 72 hours (urgent), 30 days
(pre-service), or 60 days (post-service), and **cannot extend without consent**.

Missing the window forfeits the appeal. A calendar reminder is the most
consequential thing in this product.

## Two kinds of finding, never blurred

**FOUND** — deterministic. This line appears twice. The arithmetic doesn't add up.
Runs with no key, no consent, no network. The user can check it with a calculator.

**WORTH ASKING ABOUT** — model-assisted, phrased as a question, and dropped
entirely unless it can cite both a bill line and a plan clause.

## Tone

Someone using this is stressed, possibly sick, possibly facing a bill they can't
pay. No catastrophizing, no false reassurance, no accusations of intent, no outcome
predictions. Most billing errors are resolved with a phone call, and the product
says so.

## Docs

| | |
|---|---|
| [`docs/PRD.md`](docs/PRD.md) | Problem, the legal architecture, privacy design, error taxonomy, tone |
| [`docs/TECH-SPEC.md`](docs/TECH-SPEC.md) | Manifest, ClaimDocument, deterministic checks, redaction, gate, deadlines |
| [`docs/CC-HANDOFF.md`](docs/CC-HANDOFF.md) | Paste-ready Claude Code build brief |
