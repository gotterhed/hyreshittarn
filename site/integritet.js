/* Fyller i kontaktuppgifterna från config.js i integritetspolicyn. */
  { const c = window.HH_CONFIG || {};
    if (c.controller) document.getElementById('controller').textContent = c.controller;
    if (c.contactEmail) { const a = document.createElement('a'); a.href = 'mailto:' + c.contactEmail; a.textContent = c.contactEmail; const el = document.getElementById('contact'); el.textContent = ''; el.append(a, ` (${c.contactEmail})`); } }
