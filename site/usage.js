/* Lägenhetsradarn – användningsstatistik för inloggade (se integritetspolicyn).
   Loggar sidvisning, aktiv tid (en "beat" per aktiv minut) och klick på annonser till Supabase.
   Visar även en Admin-länk i headern för administratörer. */
(() => {
  if (window.HH_SNAPSHOT) return;
  const SID_KEY = 'hh:sid';
  let sid = sessionStorage.getItem(SID_KEY);
  if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem(SID_KEY, sid); }

  let sb = null, uid = null, viewed = false, lastInput = Date.now(), adminChecked = null;
  const log = (kind, meta) => { if (sb && uid) sb.from('usage_events').insert({ session_id: sid, kind, meta: meta || null }).then(({ error }) => error && console.debug('usage', error.message)); };

  ['pointermove', 'keydown', 'scroll', 'touchstart', 'click'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true }));

  // En minut räknas som aktiv om fliken syns och någon rört sidan de senaste 2 minuterna.
  setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastInput < 120000) log('beat');
  }, 60000);

  document.addEventListener('click', e => {
    const a = e.target.closest('a.card');
    if (!a || e.target.closest('[data-fav]')) return;
    const ll = a.querySelector('.landlord span');
    const landlord = ll ? (ll.childNodes[0] || {}).textContent || '' : '';
    log('open', { landlord: landlord.trim().slice(0, 80) });
  }, true);

  async function onUser(u) {
    uid = u ? u.id : null;
    if (uid && !viewed) { viewed = true; log('view', { path: location.pathname }); }
    if (uid && adminChecked !== uid) {
      adminChecked = uid;
      const { data } = await sb.rpc('is_admin_account');
      if (data && !document.getElementById('adminLink')) {
        const a = Object.assign(document.createElement('a'), { id: 'adminLink', href: 'admin.html', className: 'account-btn', textContent: '📊 Admin' });
        a.style.textDecoration = 'none';
        const btn = document.getElementById('accountBtn');
        btn.parentNode.insertBefore(a, btn);
      }
    }
    if (!uid) { const a = document.getElementById('adminLink'); if (a) a.remove(); adminChecked = null; }
  }

  const wait = setInterval(async () => {
    if (!(window.HH && window.HH.sb)) return;
    clearInterval(wait);
    sb = window.HH.sb;
    const { data: { session } } = await sb.auth.getSession();
    onUser(session && session.user);
    sb.auth.onAuthStateChange((_ev, s) => onUser(s && s.user));
  }, 300);
  setTimeout(() => clearInterval(wait), 30000);
})();
