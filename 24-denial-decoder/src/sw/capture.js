/** Capture the active tab on user invocation. TECH-SPEC §2.
 *  Never navigates, never touches credentials, never automates the portal.
 *  The user is already logged in; activeTab covers exactly that page. */
export function onInstalled({ reason }) {
  if (reason === 'install') chrome.runtime.openOptionsPage();   // disclaimer first
}

export async function onAction(tab) {
  await chrome.sidePanel.open({ tabId: tab.id });
  // activeTab is granted by this click and revoked on navigation: capture now.
}

/** Synchronous listener, returns true. NEVER async (gotcha 7). */
export const handlers = (msg, sender, sendResponse) => {
  if (msg?.v !== 1) return;
  const run = async () => {
    switch (msg.kind) {
      case 'dd.capture':   throw new Error('not implemented — TECH-SPEC §2');
      case 'dd.plan.add':  throw new Error('not implemented — TECH-SPEC §8');
      case 'dd.plan.drop': throw new Error('not implemented — TECH-SPEC §8');
      case 'dd.draft':     throw new Error('not implemented — TECH-SPEC §7');
      default: return null;
    }
  };
  run().then(
    (result) => sendResponse({ ok: true, result }),
    (err)    => sendResponse({ ok: false, error: String(err?.message ?? err) })
  );
  return true;
};
