/**
 * ERISA appeal windows. TECH-SPEC §9. The cheapest high-value feature here —
 * a missed deadline forfeits the appeal outright.
 *
 * Sources: US DOL / EBSA "Filing a Claim for Your Health Benefits".
 */
export const WINDOWS = {
  /** Participant has AT LEAST 180 days to request review. A plan's own documents
   *  may allow longer — always render "at least", never a hard date alone. */
  fileInternalAppeal: { days: 180, atLeast: true },
  /** Plan response deadlines. The plan CANNOT extend these without the
   *  participant's consent — surface that, it is routinely unknown. */
  planRespondUrgent:     { hours: 72 },
  planRespondPreService: { days: 30 },
  planRespondPostService:{ days: 60 }
};
export const WARN_AT_DAYS = [30, 14, 3];

/** If the denial date cannot be parsed, ASK. A wrong deadline is worse than none. */
export function computeWindow(denialDate) {
  throw new Error('not implemented — TECH-SPEC §9');
}
export async function onAlarm(alarm) {
  throw new Error('not implemented — TECH-SPEC §9');
}
