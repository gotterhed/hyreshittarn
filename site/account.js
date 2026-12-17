/* Hyreshittan – inloggning (mejllänk) och bevakningar via Supabase.
   Aktiveras bara när config.js har supabaseUrl och supabaseAnonKey. */
(() => {
  const cfg = window.HH_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || window.HH_SNAPSHOT) return;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dlg = $('#accountDlg');
  const body = $('#dlgBody');
  let sb, user = null, searches = [];

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3500);
  }

  function loadLib() {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.47.10/dist/umd/supabase.min.js';
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  // ---------- views ----------
  function showLogin(reason) {
    body.innerHTML = `
      <h2>Logga in</h2>
      <p>${esc(reason || 'Spara dina sökningar och få mejl direkt när en ny bostad som matchar dyker upp.')} Du får en inloggningslänk till din mejl, inget lösenord behövs.</p>
      <form id="loginForm">
        <input type="email" id="loginEmail" required placeholder="din@mejl.se" autocomplete="email">
        <button class="primary" id="loginSend">Skicka inloggningslänk</button>
      </form>`;
    open();
    $('#loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#loginEmail').value.trim();
      $('#loginSend').disabled = true;
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) { $('#loginSend').disabled = false; toast('Något gick fel: ' + error.message); return; }
      body.innerHTML = `<h2>Kolla din mejl 📬</h2><p>Vi har skickat en inloggningslänk till <b>${esc(email)}</b>. Klicka på den så är du inloggad här.</p>`;
    });
  }

  function showWatches() {
    body.innerHTML = `
      <h2>Mina bevakningar</h2>
      <p>Inloggad som <b>${esc(user.email)}</b>. Du får mejl när nya bostäder matchar en aktiv bevakning.</p>
      <div id="watchList">${searches.length ? searches.map(w => `
        <div class="watch ${w.active ? '' : 'off'}">
          <div class="wtxt"><b>${esc(w.name)}</b><small>${HH.countMatches(w.filters)} lediga just nu · ${w.active ? 'mejl på' : 'pausad'}</small></div>
          <button class="wbtn" data-show="${w.id}">Visa</button>
          <button class="wbtn" data-toggle="${w.id}">${w.active ? 'Pausa' : 'Starta'}</button>
          <button class="wbtn" data-del="${w.id}" aria-label="Ta bort">🗑</button>
        </div>`).join('') : '<p>Inga bevakningar än. Ställ in filtren och tryck på ”🔔 Bevaka sökningen”.</p>'}</div>
      <p style="margin-top:18px"><button class="link-btn" id="logout">Logga ut</button></p>`;
    open();
  }

  function showSave() {
    const f = HH.getFilters();
    const name = HHFilter.describe(f);
    body.innerHTML = `
      <h2>Bevaka sökningen 🔔</h2>
      <p>Du får ett mejl så fort en ny bostad som matchar dyker upp (vi kollar var 15:e minut). ${HH.countMatches(f)} bostäder matchar just nu.</p>
      <form id="saveForm">
        <input type="text" id="saveName" maxlength="80" value="${esc(name)}" aria-label="Namn på bevakningen">
        <button class="primary">Spara bevakning</button>
      </form>`;
    open();
    $('#saveForm').addEventListener('submit', async e => {
      e.preventDefault();
      const { error } = await sb.from('saved_searches').insert({ name: $('#saveName').value.trim() || name, filters: f, email: user.email });
      if (error) return toast(/Max 10/.test(error.message) ? 'Du kan ha max 10 bevakningar' : 'Kunde inte spara: ' + error.message);
      await refresh();
      close();
      toast('Bevakningen är sparad. Vi mejlar när något nytt dyker upp!');
    });
  }

  const open = () => { if (!dlg.open) dlg.showModal(); };
  const close = () => dlg.close();

  async function refresh() {
    if (!user) { searches = []; } else {
      const { data } = await sb.from('saved_searches').select('*').order('created_at', { ascending: false });
      searches = data || [];
    }
    $('#accountLabel').textContent = user ? `Mina bevakningar${searches.length ? ` (${searches.length})` : ''}` : 'Logga in';
  }

  // ---------- events ----------
  dlg.addEventListener('click', async e => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'logout') { await sb.auth.signOut(); close(); toast('Du är utloggad'); return; }
    const w = searches.find(x => x.id === (t.dataset.show || t.dataset.toggle || t.dataset.del));
    if (!w) return;
    if (t.dataset.show) { HH.applyFilters(w.filters); close(); }
    if (t.dataset.toggle) { await sb.from('saved_searches').update({ active: !w.active }).eq('id', w.id); await refresh(); showWatches(); }
    if (t.dataset.del) { await sb.from('saved_searches').delete().eq('id', w.id); await refresh(); showWatches(); toast('Bevakningen är borttagen'); }
  });

  async function start() {
    await loadLib();
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });

    // Avsluta-länk från mejl: #avsluta-<token>
    const m = location.hash.match(/^#avsluta-([0-9a-f-]{36})$/i);
    if (m) {
      const { data } = await sb.rpc('unsubscribe', { token: m[1] });
      history.replaceState(null, '', location.pathname);
      toast(data ? 'Bevakningen är avslutad. Du får inga fler mejl för den.' : 'Länken är redan använd eller ogiltig.');
    }

    const { data: { session } } = await sb.auth.getSession();
    user = session ? session.user : null;
    await refresh();
    sb.auth.onAuthStateChange(async (ev, s) => {
      const was = user;
      user = s ? s.user : null;
      await refresh();
      if (!was && user && ev === 'SIGNED_IN') toast(`Inloggad som ${user.email}`);
    });

    $('#accountBtn').hidden = false;
    $('#watchBtn').hidden = false;
    $('#accountBtn').addEventListener('click', () => user ? showWatches() : showLogin());
    $('#watchBtn').addEventListener('click', () => user ? showSave() : showLogin('Logga in för att bevaka sökningen.'));
  }

  start().catch(e => console.error('Konto kunde inte startas', e));
})();
