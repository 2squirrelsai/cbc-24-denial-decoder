/**
 * Local PII stripping. Runs BEFORE any text is eligible for the cloud tier —
 * not after, not concurrently. TECH-SPEC §6.
 *
 * REMOVED:   name, member/subscriber ID, SSN, DOB, address, phone, email,
 *            account number, claim number, provider NPI, free-text persons.
 * PRESERVED: codes, descriptors, dollar amounts, service dates, denial reason
 *            codes, place of service, network status, plan clause text —
 *            the entire analytical signal, none of the identity.
 *
 * Two stages: deterministic patterns, then a Gemini Nano pass for free-text.
 * If the local model is unavailable, residualRisk becomes 'review' and the
 * cloud tier is BLOCKED. Defaulting to "don't send" is the correct failure.
 */
export const CATEGORIES = ['name','member_id','subscriber_id','ssn','dob','address',
  'phone','email','account_number','claim_number','npi'];

/** @returns {{redactedText:string, removals:Array, residualRisk:'low'|'review'}} */
export async function redact(text) {
  throw new Error('not implemented — TECH-SPEC §6');
}
