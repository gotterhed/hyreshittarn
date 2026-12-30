/* Lägenhetsradarn – inloggning (mejl + lösenord), låsning av annonserna och bevakningar via Supabase.
   Aktiveras bara när config.js har supabaseUrl och supabaseAnonKey. */
(() => {
  const cfg = window.HH_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || window.HH_SNAPSHOT) return;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dlg = $('#accountDlg');
  const body = $('#dlgBody');
  let sb, user = null, searches = [], hasPlan = false;

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3500);
  }

  function loadLib() {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/supabase/supabase.js';
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  // ---------- views ----------
  const CONSENT_VERSION = '2026-12-17';
  const minPw = 10;
  // Orterna kommer från cities.js (samma lista som skrapan använder).
  const CITIES = window.HHCities.CITIES;
  const cityList = CITIES.map(c => c.name).slice(0, -1).join(', ') + ' och ' + CITIES[CITIES.length - 1].name;
  const PITCH = `
    <section class="pitch" tabindex="-1" autofocus>
      <span class="pitch-kicker">📡 Titta gratis på lediga hyresrätter</span>
      <h1>Alla lediga hyresrätter. <em>En radar.</em></h1>
      <p class="pitch-lead">Sluta jaga lägenheter på trettio olika hemsidor. Lägenhetsradarn bevakar 100+ hyresvärdar i tio städer åt dig, samlar alla lediga hyresrätter på ett ställe och säger till direkt när något nytt dyker upp som passar dig.</p>
      <ul class="pitch-list">
        <li><b>🔔 Mejl när rätt bostad dyker upp</b><span>Spara område, maxhyra, storlek och antal rum. Vi mejlar dig när en ny lägenhet matchar en sökning du bevakar. Ingår i betalplanerna.</span></li>
        <li><b>🏢 Alla hyresvärdar på ett ställe</b><span>Alla hyresvärdar i din stad i samma lista. Inga fler flikar, inga fler inloggningar.</span></li>
        <li><b>⚡ Uppdateras varje timme på dagen</b><span>Radarn läser av hyresvärdarna varje timme mellan 08 och 18, så du ser nya lägenheter innan de hunnit få hundratals anmälningar.</span></li>
        <li><b>🗺️ Filter och karta</b><span>Sök på stadsdel, gata eller hyresvärd och se allt på kartan.</span></li>
        <li><b>👉 Direkt till intresseanmälan</b><span>Varje annons länkar rakt till hyresvärdens egen sida, där du anmäler intresse.</span></li>
      </ul>
      <a class="pitch-cta" href="#authForm">Kom igång gratis ↓</a>
      <p class="pitch-city">📍 Finns i <b>${cityList}</b>. Du väljer din stad när du skapar konto och kan byta när du vill.</p>
    </section>`;


  // Captcha (Cloudflare Turnstile). Supabase kräver en token vid registrering, inloggning och
  // lösenordsåterställning när captcha är påslaget där. Utan turnstileSiteKey görs inget.
  const TS_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  let tsLoad = null;
  function loadTurnstile() {
    if (!cfg.turnstileSiteKey) return Promise.resolve(null);
    if (window.turnstile) return Promise.resolve(window.turnstile);
    return tsLoad || (tsLoad = new Promise(res => {
      const s = document.createElement('script');
      s.src = TS_SRC; s.async = true;
      s.onload = () => res(window.turnstile || null);
      s.onerror = () => { tsLoad = null; res(null); };
      document.head.appendChild(s);
    }));
  }
  // Lägger en captcha i elementet och returnerar en funktion som ger token (eller undefined utan captcha).
  function captcha(el) {
    if (!cfg.turnstileSiteKey || !el) return { token: () => undefined, reset() {} };
    let token, id;
    loadTurnstile().then(ts => {
      if (!ts || !el.isConnected) return;
      id = ts.render(el, { sitekey: cfg.turnstileSiteKey, language: 'sv', appearance: 'interaction-only',
        callback: t => { token = t; }, 'expired-callback': () => { token = undefined; } });
    });
    return {
      token: () => token,
      reset() { token = undefined; if (window.turnstile && id !== undefined) window.turnstile.reset(id); },
    };
  }

  function showLogin(reason, mode = 'login') {
    const signup = mode === 'signup';
    const form = `
      <h2>${signup ? 'Skapa konto' : 'Logga in'}</h2>
      <p>${esc(reason || GATE)}</p>
      <form id="authForm" novalidate>
        <input type="email" id="authEmail" required placeholder="din@mejl.se" autocomplete="email" aria-label="Mejladress">
        <input type="password" id="authPw" required minlength="${signup ? minPw : 1}" placeholder="${signup ? `Lösenord (minst ${minPw} tecken)` : 'Lösenord'}" autocomplete="${signup ? 'new-password' : 'current-password'}" aria-label="Lösenord" style="margin-top:10px">
        ${signup ? `<label class="city-field">Din ort
          <select id="authCity" aria-label="Välj ort">
            ${CITIES.map(c => `<option value="${c.id}"${c.id === HH.getCity() ? ' selected' : ''}>${c.name}</option>`).join('')}
          </select></label>` : ''}
        ${signup ? `<label class="consent"><input type="checkbox" id="authConsent" required>
          <span>Jag har läst <a href="integritet.html" target="_blank">integritetspolicyn</a> och godkänner att Lägenhetsradarn sparar min mejladress och mina bevakningar för att kunna skicka mejl om nya bostäder. Jag kan när som helst radera mitt konto.</span></label>` : ''}
        <div class="captcha" id="authCaptcha"></div>
        <div class="form-err" id="authErr" hidden></div>
        <button class="primary" id="authBtn">${signup ? 'Skapa konto' : 'Logga in'}</button>
      </form>
      <p class="alt">${signup
        ? 'Har du redan ett konto? <button class="link-btn" data-mode="login">Logga in</button>'
        : 'Ny här? <button class="link-btn" data-mode="signup">Skapa konto</button> · <button class="link-btn" data-mode="reset">Glömt lösenordet?</button>'}</p>`;
    body.innerHTML = locked ? `<div class="landing">${PITCH}<div class="landing-auth">${form}<p class="landing-links"><a href="om-oss.html">Om oss</a> <a href="priser.html">Priser</a></p></div></div>` : form;
    open();
    const err = m => { const e = $('#authErr'); e.textContent = m; e.hidden = !m; };
    const cap = captcha($('#authCaptcha'));
    $('#authForm').addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#authEmail').value.trim();
      const password = $('#authPw').value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Skriv en giltig mejladress.');
      if (signup && password.length < minPw) return err(`Lösenordet måste vara minst ${minPw} tecken.`);
      if (signup && !$('#authConsent').checked) return err('Du behöver godkänna hanteringen av personuppgifter för att skapa ett konto.');
      if (cfg.turnstileSiteKey && !cap.token()) return err('Vänta tills säkerhetskontrollen är klar och försök igen.');
      const captchaToken = cap.token();
      err(''); $('#authBtn').disabled = true;
      if (signup) {
        const { data, error } = await sb.auth.signUp({ email, password, options: {
          emailRedirectTo: location.origin + location.pathname,
          captchaToken,
          data: { consent_version: CONSENT_VERSION, consent_at: new Date().toISOString(), city: ($('#authCity') || {}).value || 'orebro' },
        } });
        $('#authBtn').disabled = false; cap.reset();
        if (error) return err(svError(error));
        if (data.session) { close(); return; }
        body.innerHTML = `<h2>Bekräfta din mejl 📬</h2><p>Vi har skickat en bekräftelselänk till <b>${esc(email)}</b>. Klicka på den så är kontot klart och du loggas in.</p>`;
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password, options: { captchaToken } });
        $('#authBtn').disabled = false; cap.reset();
        if (error) return err(svError(error));
        close();
      }
    });
  }

  function showReset() {
    body.innerHTML = `
      <h2>Glömt lösenordet?</h2>
      <p>Skriv din mejladress så skickar vi en länk där du väljer ett nytt lösenord.</p>
      <form id="resetForm"><input type="email" id="resetEmail" required placeholder="din@mejl.se" autocomplete="email">
      <div class="captcha" id="resetCaptcha"></div>
      <div class="form-err" id="resetErr" hidden></div>
      <button class="primary" id="resetBtn">Skicka länk</button></form>
      <p class="alt"><button class="link-btn" data-mode="login">Tillbaka till inloggning</button></p>`;
    open();
    const cap = captcha($('#resetCaptcha'));
    $('#resetForm').addEventListener('submit', async e => {
      e.preventDefault();
      const errEl = $('#resetErr');
      if (cfg.turnstileSiteKey && !cap.token()) { errEl.textContent = 'Vänta tills säkerhetskontrollen är klar och försök igen.'; errEl.hidden = false; return; }
      $('#resetBtn').disabled = true;
      const { error } = await sb.auth.resetPasswordForEmail($('#resetEmail').value.trim(), { redirectTo: location.origin + location.pathname, captchaToken: cap.token() });
      if (error && /captcha/i.test(error.message || '')) { $('#resetBtn').disabled = false; cap.reset(); errEl.textContent = 'Säkerhetskontrollen misslyckades. Försök igen.'; errEl.hidden = false; return; }
      body.innerHTML = '<h2>Kolla din mejl 📬</h2><p>Om det finns ett konto med den adressen har vi skickat en länk för att välja nytt lösenord.</p>';
    });
  }

  // Har kontot tvåstegsinloggning (admin) kräver Supabase koden innan lösenordet kan bytas.
  async function needsCode() {
    const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    return !!data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2';
  }
  async function enterCode(code) {
    const { data } = await sb.auth.mfa.listFactors();
    const f = data && data.totp && data.totp[0];
    if (!f) return false;
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code });
    return !error;
  }

  async function showNewPassword() {
    const mfa = await needsCode();
    body.innerHTML = `
      <h2>Välj nytt lösenord</h2>
      <form id="pwForm"><input type="password" id="newPw" required minlength="${minPw}" placeholder="Nytt lösenord (minst ${minPw} tecken)" autocomplete="new-password">
      ${mfa ? '<input type="text" id="pwCode" inputmode="numeric" maxlength="6" placeholder="Kod från din kod-app" autocomplete="one-time-code" aria-label="Kod från din kod-app" style="margin-top:10px">' : ''}
      <div class="form-err" id="pwErr" hidden></div>
      <button class="primary">Spara lösenord</button></form>`;
    open();
    $('#pwForm').addEventListener('submit', async e => {
      e.preventDefault();
      const pw = $('#newPw').value;
      const show = m => { $('#pwErr').textContent = m; $('#pwErr').hidden = false; };
      if (pw.length < minPw) return show(`Minst ${minPw} tecken.`);
      if (mfa && await needsCode() && !await enterCode($('#pwCode').value.replace(/\D/g, ''))) return show('Koden stämmer inte. Prova nästa kod i appen.');
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) return show(svError(error));
      close(); toast('Lösenordet är bytt');
    });
  }

  function showDelete() {
    body.innerHTML = `
      <h2>Radera konto</h2>
      <p>Ditt konto, din mejladress och alla dina bevakningar raderas permanent. Det går inte att ångra.</p>
      <button class="primary danger" id="delYes">Ja, radera mitt konto</button>
      <p class="alt"><button class="link-btn" id="delNo">Avbryt</button></p>`;
    open();
    $('#delNo').addEventListener('click', showWatches);
    $('#delYes').addEventListener('click', async () => {
      $('#delYes').disabled = true;
      const { error } = await sb.rpc('delete_my_account');
      if (error) { $('#delYes').disabled = false; return (console.error(error), toast('Kunde inte radera kontot just nu. Försök igen.')); }
      await sb.auth.signOut();
      close(); toast('Ditt konto och alla uppgifter är raderade');
    });
  }

  function svError(e) {
    const m = e.message || '';
    if (/invalid login/i.test(m)) return 'Fel mejladress eller lösenord.';
    if (/email not confirmed/i.test(m)) return 'Du behöver först klicka på bekräftelselänken i mejlet vi skickade.';
    if (/already registered|already exists/i.test(m)) return 'Det finns redan ett konto med den mejladressen. Logga in i stället.';
    if (/weak|pwned|leaked/i.test(m)) return 'Lösenordet är för svagt eller har förekommit i dataläckor. Välj ett annat.';
    if (/captcha/i.test(m)) return 'Säkerhetskontrollen misslyckades. Försök igen.';
    if (/rate limit|only request this after/i.test(m)) return 'För många försök. Vänta en stund och prova igen.';
    if (/different from the old/i.test(m)) return 'Välj ett annat lösenord än det du har nu.';
    if (/expired|session missing|not found/i.test(m)) return 'Länken har gått ut. Begär en ny och försök igen.';
    console.error('Konto:', e);   // detaljerna stannar i konsolen
    return 'Något gick fel. Försök igen om en stund.';
  }

  function showWatches() {
    body.innerHTML = `
      <h2>Mitt konto</h2>
      <p>Inloggad som <b>${esc(user.email)}</b>.</p>
      <div class="account-city">
        <label class="city-field">Min stad
          <select id="myCity" aria-label="Min stad">
            ${CITIES.map(c => `<option value="${c.id}"${c.id === myCity() ? ' selected' : ''}>${c.name}</option>`).join('')}
          </select></label>
        <button class="primary" id="saveCity">Spara stad</button>
      </div>
      <h3 style="margin-top:22px">Mina bevakningar</h3>
      <p>${hasPlan ? 'Din plan: <b>med bevakningar</b>. Du får mejl när nya bostäder matchar en aktiv bevakning.'
        : `Din plan: <b>gratis</b>. ${searches.length ? 'Dina bevakningar ligger kvar men mejlar inte utan betalplan.' : 'Bevakningar med mejl ingår i betalplanerna.'} <button class="link-btn" id="seePlans">Se planerna</button>`}</p>
      <div id="watchList">${searches.length ? searches.map(w => `
        <div class="watch ${w.active ? '' : 'off'}">
          <div class="wtxt"><b>${esc(w.name)}</b><small>${HH.countMatches(w.filters)} lediga just nu · ${!hasPlan ? 'mejl av' : w.active ? 'mejl på' : 'pausad'}</small></div>
          <button class="wbtn" data-show="${w.id}">Visa</button>
          <button class="wbtn" data-toggle="${w.id}">${w.active ? 'Pausa' : 'Starta'}</button>
          <button class="wbtn" data-del="${w.id}" aria-label="Ta bort">🗑</button>
        </div>`).join('') : hasPlan ? '<p>Inga bevakningar än. Ställ in filtren och tryck på ”🔔 Bevaka sökningen”. Du kan ha hur många du vill.</p>' : ''}</div>
      <p style="margin-top:18px"><button class="link-btn" id="logout">Logga ut</button> · <button class="link-btn" id="deleteAcc">Radera konto</button> · <a href="om-oss.html" class="link-btn">Om oss</a> · <a href="priser.html" class="link-btn">Priser</a> · <a href="integritet.html" class="link-btn">Integritetspolicy</a></p>`;
    open();
  }

  const myCity = () => (user && user.user_metadata && user.user_metadata.city) || HH.getCity();
  async function saveCity() {
    const city = $('#myCity').value;
    const btn = $('#saveCity');
    btn.disabled = true;
    const { data, error } = await sb.auth.updateUser({ data: { city } });
    btn.disabled = false;
    if (error) return toast('Kunde inte spara staden just nu. Försök igen.');
    if (data && data.user) user = data.user;
    HH.setCity(city);
    toast(`Din stad är nu ${CITIES.find(c => c.id === city).name}`);
    showWatches();
  }

  // Gratiskonton: knappen förklarar vad betalplanen ger. Spärren sitter i databasen (supabase/subscriptions.sql).
  function showPlans() {
    body.innerHTML = `
      <h2>Få mejl när rätt lägenhet dyker upp 🔔</h2>
      <p>Med en betalplan sparar du hur många bevakningar du vill. Vi mejlar bara när en ny lägenhet matchar något du bevakar.</p>
      <div class="plan-rows">
        <div><b>400 kr per år</b><small>Spara 200 kr jämfört med tolv månader</small></div>
        <div><b>50 kr per månad</b><small>Samma funktioner</small></div>
      </div>
      <p>Betalplanerna öppnar snart. Med gratiskontot ser du alla lediga lägenheter vi hittar.</p>
      <p class="alt"><a class="link-btn" href="priser.html">Läs mer om planerna</a></p>`;
    open();
  }

  function onWatch() {
    if (!user) return showLogin('Logga in eller skapa ett konto för att bevaka sökningen.');
    return hasPlan ? showSave() : showPlans();
  }

  function showSave() {
    const f = HH.getFilters();
    const name = HHFilter.describe(f);
    body.innerHTML = `
      <h2>Bevaka sökningen 🔔</h2>
      <p>Du får ett mejl så fort en ny bostad som matchar dyker upp (vi kollar varje timme mellan 08 och 18). ${HH.countMatches(f)} bostäder matchar just nu.</p>
      <form id="saveForm">
        <input type="text" id="saveName" maxlength="80" value="${esc(name)}" aria-label="Namn på bevakningen">
        <button class="primary">Spara bevakning</button>
      </form>`;
    open();
    $('#saveForm').addEventListener('submit', async e => {
      e.preventDefault();
      const { error } = await sb.from('saved_searches').insert({ name: $('#saveName').value.trim() || name, filters: f, email: user.email });
      if (error) { if (!/Betalplan krävs/.test(error.message)) return (console.error(error), toast('Kunde inte spara just nu. Försök igen.')); await refresh(); return showPlans(); }
      await refresh();
      close();
      toast('Bevakningen är sparad. Vi mejlar när något nytt dyker upp!');
    });
  }

  const open = () => { if (!dlg.open) dlg.showModal(); };
  // While the site is locked the dialog can't be dismissed; it closes by itself once logged in.
  const close = () => { if (!locked) dlg.close(); };

  // ---------- lock: listings only for logged-in users ----------
  let locked = false, feedTimer = null;
  const GATE = 'Skapa ett gratis konto eller logga in för att se lediga hyresrätter i din stad. Med en betalplan kan du också bevaka sökningar och få mejl när nya dyker upp.';
  function lock() {
    locked = true;
    document.body.classList.add('locked');
    clearInterval(feedTimer);
    HH.clearData();
    $('#liveText').textContent = 'Logga in för att se bostäderna';
    if (!dlg.open || !$('#authForm')) showLogin(GATE, localStorage.getItem('hh:hasAccount') ? 'login' : 'signup');
  }
  async function unlock() {
    const wasLocked = locked;
    locked = false;
    document.body.classList.remove('locked');
    localStorage.setItem('hh:hasAccount', '1');
    if (wasLocked && dlg.open && $('#authForm')) dlg.close();
    if (user && user.user_metadata && user.user_metadata.city) HH.setHomeCity(user.user_metadata.city);
    await loadFeed();
    clearInterval(feedTimer);
    feedTimer = setInterval(loadFeed, 5 * 60 * 1000);
  }
  async function loadFeed() {
    const { data, error } = await sb.from('feed').select('data').eq('id', 1).maybeSingle();
    if (error || !data) { $('#liveText').textContent = 'Kunde inte hämta annonser just nu'; if (error) console.error(error); return; }
    HH.setData(data.data);
  }

  async function refresh() {
    if (!user) { searches = []; hasPlan = false; } else {
      const [w, p] = await Promise.all([
        sb.from('saved_searches').select('*').order('created_at', { ascending: false }),
        sb.from('subscriptions').select('plan,active_until').maybeSingle(),
      ]);
      searches = w.data || [];
      hasPlan = !!p.data && (!p.data.active_until || Date.parse(p.data.active_until) > Date.now());
    }
    $('#accountLabel').textContent = user ? 'Mitt konto' : 'Logga in';
  }

  // ---------- events ----------
  dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });
  dlg.addEventListener('click', e => { if (e.target.closest('.pitch-cta')) { e.preventDefault(); const f = $('#authEmail'); if (f) f.focus(); } });
  dlg.addEventListener('click', async e => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'logout') { dlg.close(); await sb.auth.signOut(); toast('Du är utloggad'); return; }
    if (t.id === 'deleteAcc') return showDelete();
    if (t.id === 'saveCity') return saveCity();
    if (t.id === 'seePlans') return showPlans();
    if (t.dataset.mode) return t.dataset.mode === 'reset' ? showReset() : showLogin(null, t.dataset.mode);
    const w = searches.find(x => x.id === (t.dataset.show || t.dataset.toggle || t.dataset.del));
    if (!w) return;
    if (t.dataset.show) { HH.applyFilters(w.filters); close(); }
    if (t.dataset.toggle && !w.active && !hasPlan) return showPlans();
    if (t.dataset.toggle) { await sb.from('saved_searches').update({ active: !w.active }).eq('id', w.id); await refresh(); showWatches(); }
    if (t.dataset.del) { await sb.from('saved_searches').delete().eq('id', w.id); await refresh(); showWatches(); toast('Bevakningen är borttagen'); }
  });

  async function start() {
    // Supabase hinner ofta meddela PASSWORD_RECOVERY innan vi lyssnar, så länken känns igen här i stället.
    let recovery = /[#&]type=recovery(&|$)/.test(location.hash);
    await loadLib();
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } });
    window.HH = window.HH || {}; window.HH.sb = sb; // används av usage.js (statistik) och adminlänken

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
    if (user) await unlock(); else lock();
    if (user && recovery) await showNewPassword(); else recovery = false;
    sb.auth.onAuthStateChange(async (ev, s) => {
      const was = user;
      user = s ? s.user : null;
      await refresh();
      if (user && locked) await unlock();
      if (!user && !locked) lock();
      if (ev === 'PASSWORD_RECOVERY' && !recovery) return showNewPassword();
      if (!was && user && ev === 'SIGNED_IN') toast(`Inloggad som ${user.email}`);
    });

    $('#accountBtn').hidden = false;
    $('#accountBtn').addEventListener('click', () => user ? showWatches() : showLogin());
    for (const id of ['#watchBtn', '#watchEmpty']) { $(id).hidden = false; $(id).addEventListener('click', onWatch); }
  }

  start().catch(e => { console.error('Konto kunde inte startas', e); $('#liveText').textContent = 'Kunde inte ansluta just nu, ladda om sidan'; });
})();
