'use strict';
/* FRACTION CHESS — аккаунт и связь с сервером рейтинговой игры (Supabase) без сторонних библиотек.
   FC.Online.signIn / signUp / signOut / recover — вход по почте и паролю (Supabase Auth, REST);
   FC.Online.call(op, body) — запрос к серверной функции «play»;
   FC.Online.watch(matchId, onRow) — живые обновления партии (Supabase Realtime, протокол Phoenix поверх WebSocket). */
(function (FC) {
  const LS = (() => { try { return localStorage; } catch (e) { return null; } })();
  const cfg = () => FC.SUPA || {};
  const configured = () => !!(cfg().url && cfg().key);
  let sess = null;
  try { sess = JSON.parse(LS && LS.getItem('fc.sess') || 'null'); } catch (e) { sess = null; }
  const save = s => { sess = s; if (LS) { if (s) LS.setItem('fc.sess', JSON.stringify(s)); else LS.removeItem('fc.sess'); } };
  const ERR = {
    'Invalid login credentials': 'Неверная почта или пароль',
    'Email not confirmed': 'Почта не подтверждена — откройте письмо от Supabase и нажмите ссылку',
    'User already registered': 'Такая почта уже зарегистрирована — войдите',
    'Password should be at least 6 characters': 'Пароль — не короче 6 символов'
  };
  const tr = m => ERR[m] || m;

  async function auth(path, body, token) {
    const r = await fetch(cfg().url + '/auth/v1/' + path, {
      method: 'POST',
      headers: Object.assign({ apikey: cfg().key, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      body: JSON.stringify(body || {})
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(tr(j.error_description || j.msg || j.message || ('Ошибка ' + r.status)));
    return j;
  }
  const keep = j => save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: j.user && j.user.email, uid: j.user && j.user.id });

  async function fresh() {
    if (!sess) return null;
    if (Date.now() < sess.expires_at - 120000) return sess.access_token;
    try { keep(await auth('token?grant_type=refresh_token', { refresh_token: sess.refresh_token })); }
    catch (e) { save(null); return null; }
    return sess.access_token;
  }

  async function call(op, body) {
    if (!configured()) return { error: 'offline' };
    const tok = await fresh();
    if (!tok) return { error: 'auth' };
    let r;
    try {
      r = await fetch(cfg().url + '/functions/v1/play', {
        method: 'POST',
        headers: { apikey: cfg().key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ op }, body || {}))
      });
    } catch (e) { return { error: 'net' }; }
    const j = await r.json().catch(() => ({ error: 'server' }));
    if (r.status === 401) save(null);
    return j;
  }

  /* ---------- живые обновления строки партии ---------- */
  function watch(id, onRow) {
    let ws = null, hb = 0, retry = 0, ref = 0, closed = false;
    const topic = 'realtime:match-' + id;
    const send = o => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) { } };
    async function open() {
      if (closed) return;
      const tok = await fresh();
      if (!tok || closed) return;
      try { ws = new WebSocket(cfg().url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(cfg().key) + '&vsn=1.0.0'); }
      catch (e) { retry = setTimeout(open, 5000); return; }
      ws.onopen = () => {
        send({
          topic, event: 'phx_join', ref: String(++ref), join_ref: '1',
          payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: false,
            postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'matches', filter: 'id=eq.' + id }] }, access_token: tok }
        });
        hb = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) }), 25000);
      };
      ws.onmessage = e => {
        let m; try { m = JSON.parse(e.data); } catch (er) { return; }
        if (m.event === 'postgres_changes' && m.payload && m.payload.data && m.payload.data.record) onRow(m.payload.data.record);
      };
      ws.onclose = () => { clearInterval(hb); if (!closed) retry = setTimeout(open, 3000); };
      ws.onerror = () => { };
    }
    open();
    return () => { closed = true; clearTimeout(retry); clearInterval(hb); try { if (ws) ws.close(); } catch (e) { } };
  }

  FC.Online = {
    configured,
    get session() { return sess; },
    get uid() { return sess && sess.uid; },
    async signIn(email, password) { keep(await auth('token?grant_type=password', { email, password })); },
    // если в Supabase включено подтверждение почты, сессии сразу не будет — вернётся { confirm: true }
    async signUp(email, password) {
      const j = await auth('signup', { email, password });
      if (j.access_token) { keep(j); return {}; }
      return { confirm: true };
    },
    async recover(email) { await auth('recover', { email }); },
    async signOut() { const t = sess && sess.access_token; save(null); if (t) try { await auth('logout', {}, t); } catch (e) { } },
    call, watch
  };
})(window.FC);
