// Read-only helpers for the Expenses screen. Paste into the browser page with javascript_tool.
// They only click record headers, the "Previous" header, receipt thumbnails and open photos.
// Never add clicks on Edit, Delete, Restore, Report or Resolve: the app is normally on live data.
window.__sleep = ms => new Promise(r => setTimeout(r, ms));
// Flagged records are shown twice: under "Issues" or "Pending Approval", and in the normal list. Keep the normal one.
window.__section = b => b.parentElement.querySelector(':scope > h3')?.textContent.trim() || '';
window.__boxes = () => [...document.querySelectorAll('.expense-box,.expense-box-removed')]
  .filter(e => e.offsetParent && !/^(Issues|Pending Approval)/.test(__section(e)));

window.__expand = async b => {
  if (!b.querySelector('.expense-body')) b.querySelector('.expense-header').click();
  for (let k = 0; k < 60 && !b.querySelector('img.expense-thumbnail'); k++) await __sleep(150);
  return !!b.querySelector('img.expense-thumbnail');
};

// Open the collapsed "Previous" section, if there is one.
window.__previous = async () => {
  const h = [...document.querySelectorAll('h3.clickable-header')]
    .find(e => e.offsetParent && e.textContent.trim().startsWith('Previous') && e.textContent.includes('▶'));
  if (h) { h.click(); await __sleep(6000); }
  return __boxes().length + ' records';
};

// Expand everything and return one text line per record.
window.__list = async () => {
  // Expand in parallel: one at a time takes longer than the 45 s tool limit.
  const ok = await Promise.all(__boxes().map(__expand));
  const failed = ok.flatMap((v, i) => (v ? [] : [i]));
  const rows = __boxes().map((b, i) =>
    i + ' | ' + (b.className.includes('removed') ? '[DELETED] ' : '') + b.innerText.replace(/\n+/g, ' | '));
  return rows.join('\n') + (failed.length ? '\nFAILED TO EXPAND: ' + failed : '');
};

// Close any open photo. Closing one also collapses its record, which is why __open re-expands.
window.__close = async () => {
  document.querySelectorAll('img.expense-photo').forEach(p => p.click());
  await __sleep(300);
};

// Show the receipt of the record at list position i.
window.__open = async i => {
  await __close();
  const b = __boxes()[i];
  if (!b) return 'no record at position ' + i;
  if (!await __expand(b)) return 'could not expand position ' + i;
  b.scrollIntoView({ block: 'start' });
  b.querySelector('img.expense-thumbnail').click();
  await __sleep(300);
  const p = b.querySelector('img.expense-photo');
  for (let k = 0; k < 75 && !(p.complete && p.naturalWidth); k++) await __sleep(200);
  const head = b.querySelector('.expense-header').innerText.replace(/\n+/g, ' ');
  return i + ': ' + head + (p.naturalWidth ? '' : ' -- PHOTO MISSING OR NOT LOADED');
};
'helpers ready';
