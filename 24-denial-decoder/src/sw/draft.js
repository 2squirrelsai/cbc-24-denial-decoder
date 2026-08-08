/**
 * Appeal letter — the ONLY cloud-tier call in this app. TECH-SPEC §7.
 *
 * Gate order, all five, per document, every time:
 *   1. permissions.request({origins:['https://api.anthropic.com/*']})
 *   2. API key present in @cbc/core keys/vault
 *   3. RedactionReport with residualRisk === 'low'   ← blocks on 'review'
 *   4. consent/gate approval SHOWING the redacted payload
 *   5. per-document confirmation — never a persistent setting
 * ledger.record() before the fetch, per the core contract.
 *
 * The output is a DRAFT the user edits and sends. Nothing is ever submitted on
 * their behalf. The letter carries its own disclaimer.
 */
export const PROFILE = { sensitivity: 'high', size: 6000, quality: 'final', budget: 'metered' };
export async function draftAppeal(claimDoc, findings, planClauses, redaction) {
  throw new Error('not implemented — TECH-SPEC §7');
}
