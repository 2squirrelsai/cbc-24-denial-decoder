/**
 * DETERMINISTIC CHECKS ONLY. No model calls, ever. TECH-SPEC §5.
 * These are the product's floor: they run with no key, no consent, no network,
 * and the user can verify every one with a calculator.
 * Findings carry basis:'deterministic' and render as STATEMENTS under "FOUND".
 */
export const CHECKS = [
  'duplicate_line', 'arithmetic_mismatch', 'total_mismatch', 'coverage_window',
  'accumulator_satisfied', 'units_implausible', 'place_of_service', 'denial_code'
];
export function runChecks(claimDoc, plan) {
  throw new Error('not implemented — TECH-SPEC §5');
}
