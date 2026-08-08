/** Everything in this document stays LOCAL. Parsing, IndexedDB, deterministic
 *  checks, and redaction all run here. Nothing crosses to the service worker
 *  for transmission without passing the consent gate. */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.v !== 1) return;
  Promise.reject(new Error('not implemented — TECH-SPEC §2')).then(
    (r) => sendResponse({ ok: true, result: r }),
    (e) => sendResponse({ ok: false, error: String(e.message) })
  );
  return true;
});
