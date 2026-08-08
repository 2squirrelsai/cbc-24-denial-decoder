/** Plan document index. TECH-SPEC §8.
 *  Uploaded via <input type="file"> (no permission needed), chunked and indexed
 *  in IndexedDB here. NEVER transmitted wholesale — only a matched clause,
 *  redacted, is ever a cloud candidate. Lexical retrieval in v1: one document,
 *  no embeddings needed. Delete purges the store. */
export async function addPlan(file) { throw new Error('not implemented — TECH-SPEC §8'); }
export async function matchClause(line) { throw new Error('not implemented — TECH-SPEC §8'); }
export async function dropPlan() { throw new Error('not implemented — TECH-SPEC §8'); }
