/** Page -> ClaimDocument. TECH-SPEC §4.
 *  codeSystem:'CPT' RECOGNIZES a code's shape. It never resolves it against
 *  shipped data — descriptorFromPage is read off the rendered page, because the
 *  AMA licenses CPT content for any software use with no exempt category.
 *  Below confidence 0.6: stop and say so. Never partially parse. */
export async function parse(capture) {
  throw new Error('not implemented — TECH-SPEC §4');
}
