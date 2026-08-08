/** TECH-SPEC §10. FOUND = deterministic, phrased as fact. WORTH ASKING ABOUT =
 *  model-assisted, phrased as a question. The distinction is a REQUIREMENT.
 *  Every finding cites its source and scroll-highlights it on click. */
const $ = (s) => document.querySelector(s);
const send = (kind, payload) =>
  chrome.runtime.sendMessage({ v: 1, kind, reqId: crypto.randomUUID(), payload });

function renderFinding(f) {
  const li = document.createElement('li');
  li.className = `finding ${f.basis}`;
  const p = document.createElement('p');
  p.textContent = f.text;                 // textContent — never innerHTML
  li.append(p);
  return li;
}

$('#plan').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) send('dd.plan.add', { name: file.name });
});
$('#draft').addEventListener('click', () => {
  // Disabled until a plan document is loaded AND the five-step gate passes.
  send('dd.draft');
});
