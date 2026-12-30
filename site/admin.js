/* Lägenhetsradarn – adminportal. Data kommer från Supabase-funktionen admin_stats(),
   som bara svarar om den inloggade användarens mejl finns i tabellen public.admins. */
(() => {
  const cfg = window.HH_CONFIG || {};
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => (n ?? 0).toLocaleString('sv-SE');
  const dt = s => s ? new Date(s).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
  const ago = s => {
    if (!s) return '–';
    const m = Math.round((Date.now() - Date.parse(s)) / 60000);
    if (m < 60) return `${m} min sedan`;
    if (m < 1440) return `${Math.round(m / 60)} h sedan`;
    return `${Math.round(m / 1440)} d sedan`;
  };
  const mins = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
  const CITY = { orebro: 'Örebro', linkoping: 'Linköping', goteborg: 'Göteborg', jonkoping: 'Jönköping', vasteras: 'Västerås', karlstad: 'Karlstad', vaxjo: 'Växjö', norrkoping: 'Norrköping', boras: 'Borås', halmstad: 'Halmstad', 'okänd': 'Okänd' };

  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) { app.innerHTML = '<div class="center"><h2>Supabase saknas</h2><p>config.js saknar nycklar.</p></div>'; return; }
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true } });

  // Captcha (Cloudflare Turnstile) när turnstileSiteKey finns, eftersom Supabase då kräver token vid inloggning.
  let tsLoad = null;
  const loadTurnstile = () => window.turnstile ? Promise.resolve(window.turnstile) : (tsLoad || (tsLoad = new Promise(res => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
    s.onload = () => res(window.turnstile || null); s.onerror = () => { tsLoad = null; res(null); };
    document.head.appendChild(s);
  })));

  function loginView(msg) {
    app.innerHTML = `<div class="center"><h2>Logga in som admin</h2><p>${esc(msg || 'Använd samma konto som på Lägenhetsradarn.')}</p>
      <form id="f"><input type="email" id="e" placeholder="din@mejl.se" autocomplete="email" required>
      <input type="password" id="p" placeholder="Lösenord" autocomplete="current-password" required>
      <div id="cap" style="margin:8px 0"></div>
      <div class="err" id="er"></div><button style="width:100%">Logga in</button></form></div>`;
    let token, wid;
    if (cfg.turnstileSiteKey) loadTurnstile().then(ts => {
      if (ts && $('#cap')) wid = ts.render($('#cap'), { sitekey: cfg.turnstileSiteKey, language: 'sv', callback: t => { token = t; }, 'expired-callback': () => { token = undefined; } });
    });
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      if (cfg.turnstileSiteKey && !token) { $('#er').textContent = 'Vänta tills säkerhetskontrollen är klar.'; return; }
      const { error } = await sb.auth.signInWithPassword({ email: $('#e').value.trim(), password: $('#p').value, options: { captchaToken: token } });
      token = undefined; if (window.turnstile && wid !== undefined) window.turnstile.reset(wid);
      if (error) $('#er').textContent = /captcha/i.test(error.message || '') ? 'Säkerhetskontrollen misslyckades. Försök igen.' : 'Fel mejl eller lösenord.'; else load();
    });
  }

  // ---------- tvåstegsinloggning (kod-app). Databasen kräver koden för all admindata när den är påslagen. ----------
  const codeInput = '<input type="text" id="code" inputmode="numeric" maxlength="7" placeholder="6 siffror" autocomplete="one-time-code" aria-label="Kod från din kod-app" required>';
  function codeForm(factorId, onDone) {
    $('#cf').addEventListener('submit', async e => {
      e.preventDefault();
      const btn = $('#cf button'); btn.disabled = true;
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: $('#code').value.replace(/\D/g, '') });
      btn.disabled = false;
      if (error) { console.error(error); $('#er').textContent = 'Koden stämmer inte. Prova nästa kod i appen.'; $('#code').value = ''; $('#code').focus(); } else onDone();
    });
    $('#code').focus();
  }
  async function codeView() {
    const { data, error } = await sb.auth.mfa.listFactors();
    const f = data && data.totp && data.totp[0];
    if (error || !f) { console.error(error); app.innerHTML = '<div class="center"><h2>Kunde inte hämta tvåstegsinloggningen</h2><p>Ladda om sidan och försök igen.</p></div>'; return; }
    app.innerHTML = `<div class="center"><h2>Ange koden</h2><p>Öppna din kod-app och skriv koden för Lägenhetsradarn.</p>
      <form id="cf">${codeInput}<div class="err" id="er"></div><button style="width:100%">Fortsätt</button></form></div>`;
    codeForm(f.id, load);
  }
  async function enrollView() {
    // Rensa halvfärdiga försök, annars krockar namnet.
    const { data: l } = await sb.auth.mfa.listFactors();
    for (const f of ((l && l.all) || []).filter(f => f.status === 'unverified')) await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', issuer: 'Lägenhetsradarn', friendlyName: 'Kod-app' });
    if (error) { console.error(error); app.innerHTML = '<div class="center"><h2>Det gick inte att starta</h2><p>Ladda om sidan och försök igen.</p></div>'; return; }
    app.innerHTML = `<div class="center"><h2>Slå på tvåstegsinloggning</h2>
      <p>1. Skanna rutan med en kod-app, till exempel Google Authenticator eller Lösenord på iPhone.</p>
      <p style="text-align:center"><img id="qr" alt="QR-kod för kod-appen" width="200" height="200"></p>
      <p style="font-size:13px">Går det inte att skanna? Skriv in nyckeln för hand:<br><code id="sec" style="word-break:break-all"></code></p>
      <p>2. Skriv koden som appen visar.</p>
      <form id="cf">${codeInput}<div class="err" id="er"></div><button style="width:100%">Slå på</button></form>
      <p style="text-align:center;margin-bottom:0"><button class="ghost" id="later">Inte nu</button></p></div>`;
    $('#qr').src = 'data:image/svg+xml,' + encodeURIComponent(data.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, ''));
    $('#sec').textContent = data.totp.secret;
    $('#later').addEventListener('click', load);
    codeForm(data.id, load);
  }

  // Stapeldiagram, en serie, med hovring (tooltip) per stapel.
  function bars(rows, key, label, unit = '') {
    const max = Math.max(1, ...rows.map(r => r[key]));
    const total = rows.reduce((a, r) => a + r[key], 0);
    const peak = rows.reduce((a, r) => (r[key] > a[key] ? r : a), rows[0]);
    return `<div class="peak">Totalt ${num(total)}${unit} · högst ${num(peak[key])}${unit} (${esc(peak.label)})</div>
      <div class="bars" role="img" aria-label="${esc(label)}">${rows.map(r => `<div class="b ${r[key] ? '' : 'zero'}" data-tip="${esc(r.label)}: ${num(r[key])}${esc(unit)}"><i style="height:${(r[key] / max) * 100}%"></i></div>`).join('')}</div>
      <div class="axis"><span>${esc(rows[0].label)}</span><span>${esc(rows[rows.length - 1].label)}</span></div>`;
  }
  function hbars(items) {
    if (!items.length) return '<p class="sub" style="margin:0">Ingen data ännu.</p>';
    const max = Math.max(1, ...items.map(i => i.n));
    return items.map(i => `<div class="hbar"><span class="t" title="${esc(i.name)}">${esc(i.name)}</span><span class="track"><span class="fill" style="display:block;width:${(i.n / max) * 100}%"></span></span><span class="n">${num(i.n)}</span></div>`).join('');
  }

  let users = [], sortKey = 'created_at', sortDir = -1, query = '';
  function usersTable() {
    const q = query.toLowerCase();
    const rows = users.filter(u => !q || (u.email || '').toLowerCase().includes(q) || (CITY[u.city] || u.city || '').toLowerCase().includes(q))
      .sort((a, b) => { const x = a[sortKey] ?? '', y = b[sortKey] ?? ''; return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
    const th = (k, t, c = '') => `<th class="${c}" data-k="${k}">${t}${sortKey === k ? (sortDir < 0 ? ' ↓' : ' ↑') : ''}</th>`;
    $('#users').innerHTML = `<table><thead><tr>${th('email', 'Mejl')}${th('city', 'Ort')}${th('created_at', 'Registrerad')}${th('confirmed', 'Bekräftad')}${th('last_seen', 'Senast aktiv')}${th('minutes_30d', 'Tid 30 d', 'num')}${th('opens_30d', 'Annonsklick 30 d', 'num')}${th('searches', 'Bevakningar', 'num')}</tr></thead>
      <tbody>${rows.map(u => `<tr><td>${esc(u.email)}</td><td>${esc(CITY[u.city] || u.city || '–')}</td><td>${dt(u.created_at)}</td>
        <td>${u.confirmed ? '<span class="tag">Ja</span>' : '<span class="tag no">Nej</span>'}</td><td>${ago(u.last_seen || u.last_sign_in_at)}</td>
        <td class="num">${mins(u.minutes_30d)}</td><td class="num">${num(u.opens_30d)}</td><td class="num">${num(u.searches)}</td></tr>`).join('') || '<tr><td colspan="8">Inga användare.</td></tr>'}</tbody></table>`;
    $('#users').querySelectorAll('th').forEach(h => h.addEventListener('click', () => {
      const k = h.dataset.k; sortDir = sortKey === k ? -sortDir : -1; sortKey = k; usersTable();
    }));
  }

  function csv() {
    const cols = ['email', 'city', 'created_at', 'confirmed', 'last_seen', 'minutes_30d', 'opens_30d', 'searches'];
    const body = [cols.join(';'), ...users.map(u => cols.map(c => `"${String(u[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\n');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv' })), download: `anvandare-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
  }

  function render(d) {
    users = d.users || [];
    const day = (d.daily || []).map(r => ({ ...r, label: new Date(r.day).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' }) }));
    const hours = (d.hours || []).map(r => ({ ...r, label: `kl ${String(r.h).padStart(2, '0')}` }));
    const avg7 = d.active_7d ? Math.round(d.minutes_7d / d.active_7d) : 0;
    const cities = Object.entries(d.cities || {}).map(([k, n]) => ({ name: CITY[k] || k, n })).sort((a, b) => b.n - a.n);
    const confirmRate = d.users_total ? Math.round((d.users_confirmed / d.users_total) * 100) : 0;
    $('#meta').textContent = `Uppdaterad ${dt(d.generated_at)} · ${num(d.listings)} annonser (skrapade ${ago(d.feed_updated_at)})`;
    app.innerHTML = `<main>
      <h1>Översikt</h1>
      <div class="kpis">
        <div class="kpi"><div class="v">${num(d.users_total)}</div><div class="l">Användare totalt</div><div class="s">${num(d.users_confirmed)} bekräftade (${confirmRate} %)</div></div>
        <div class="kpi"><div class="v">${num(d.new_7d)}</div><div class="l">Nya senaste 7 dagarna</div><div class="s">${num(d.new_1d)} senaste dygnet · ${num(d.new_30d)} på 30 d</div></div>
        <div class="kpi"><div class="v">${num(d.active_7d)}</div><div class="l">Aktiva användare 7 d</div><div class="s">${num(d.active_1d)} senaste dygnet · ${num(d.active_30d)} på 30 d</div></div>
        <div class="kpi"><div class="v">${mins(avg7)}</div><div class="l">Snittid per aktiv användare 7 d</div><div class="s">${mins(d.minutes_7d)} totalt · ${num(d.sessions_7d)} besök</div></div>
        <div class="kpi"><div class="v">${num(d.opens_7d)}</div><div class="l">Klick till hyresvärdar 7 d</div><div class="s">Intresseanmälningar påbörjade</div></div>
        <div class="kpi"><div class="v">${num(d.searches_active)}</div><div class="l">Aktiva bevakningar</div><div class="s">${num(d.searches_total)} skapade · ${num(d.mails_30d)} mejlutskick 30 d</div></div>
      </div>
      <div class="grid">
        <div class="panel"><h2>Nya användare per dag</h2><p class="sub">Senaste 30 dagarna</p>${bars(day, 'signups', 'Nya användare per dag')}</div>
        <div class="panel"><h2>Aktiva användare per dag</h2><p class="sub">Unika inloggade som använt sajten</p>${bars(day, 'active', 'Aktiva användare per dag')}</div>
        <div class="panel"><h2>Tid på sajten per dag</h2><p class="sub">Aktiva minuter, alla användare</p>${bars(day, 'minutes', 'Aktiva minuter per dag', ' min')}</div>
        <div class="panel"><h2>Klick till hyresvärdar per dag</h2><p class="sub">Klick på annonser</p>${bars(day, 'opens', 'Annonsklick per dag')}</div>
        <div class="panel"><h2>När används sajten?</h2><p class="sub">Aktiva minuter per timme (svensk tid), 30 d</p>${bars(hours, 'n', 'Aktiva minuter per timme', ' min')}</div>
        <div class="panel"><h2>Populäraste hyresvärdarna</h2><p class="sub">Annonsklick per hyresvärd, 30 d</p>${hbars(d.top_landlords || [])}</div>
        <div class="panel"><h2>Användare per ort</h2><p class="sub">Vald ort vid registrering</p>${hbars(cities)}</div>
      </div>
      <div class="panel">
        <div class="row-head"><h2>Användare (${num(users.length)})</h2><input type="search" id="q" placeholder="Sök mejl eller ort"><button class="ghost" id="csv">Exportera CSV</button></div>
        <div class="tbl-wrap" id="users"></div>
      </div>
      <p class="note">Tid räknas som minuter då fliken är öppen och någon rört sidan de senaste 2 minuterna. Statistiken sparas i 13 månader. Bara inloggade användare spåras.</p>
    </main>`;
    usersTable();
    $('#q').addEventListener('input', e => { query = e.target.value; usersTable(); });
    $('#csv').addEventListener('click', csv);
  }

  // Tooltip för staplarna
  const tip = $('#tip');
  document.addEventListener('pointerover', e => {
    const b = e.target.closest('[data-tip]');
    if (!b) { tip.hidden = true; return; }
    tip.textContent = b.dataset.tip; tip.hidden = false;
  });
  document.addEventListener('pointermove', e => { if (!tip.hidden) { tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (e.clientY - 34) + 'px'; } });

  async function load() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return loginView();
    $('#logout').hidden = false; $('#reload').hidden = false;
    const { data: aal, error: aalErr } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aalErr) console.error(aalErr);
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') return codeView();
    const { data, error } = await sb.rpc('admin_stats');
    if (error) {
      console.error(error);
      // Slogs koden på från en annan enhet vet den här webbläsaren inte om det än: fråga Supabase.
      const { data: fl } = await sb.auth.mfa.listFactors();
      if (aal && aal.currentLevel !== 'aal2' && fl && fl.totp && fl.totp.length) return codeView();
      app.innerHTML = `<div class="center"><h2>Ingen behörighet</h2><p>Kontot ${esc(session.user.email)} är inte admin, eller så är databasen inte uppsatt än.</p></div>`;
      return;
    }
    render(data);
    if (!aal || aal.nextLevel !== 'aal2') {
      $('main').insertAdjacentHTML('afterbegin', '<div class="panel mfa"><p><b>Slå på tvåstegsinloggning.</b> Då räcker det inte med ditt lösenord för att komma åt användarnas uppgifter.</p><button id="mfaOn">Slå på</button></div>');
      $('#mfaOn').addEventListener('click', enrollView);
    }
  }
  $('#logout').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });
  $('#reload').addEventListener('click', load);
  load();
  setInterval(() => { if (document.visibilityState === 'visible' && $('#users')) load(); }, 5 * 60 * 1000);
})();
