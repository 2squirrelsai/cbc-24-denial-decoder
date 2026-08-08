const $ = (s) => document.querySelector(s);
$('#cloud').addEventListener('change', async (e) => {
  if (!e.target.checked) return;
  // Necessary but NOT sufficient — a per-document gate still runs every time,
  // showing the redacted payload before anything leaves.
  e.target.checked = await chrome.permissions.request({ origins: ['https://api.anthropic.com/*'] });
});
$('#drop').addEventListener('click', () =>
  chrome.runtime.sendMessage({ v: 1, kind: 'dd.plan.drop', reqId: crypto.randomUUID() }));
