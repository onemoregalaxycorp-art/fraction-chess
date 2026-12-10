/* FRACTION CHESS — серверная функция рейтинговой игры (Supabase Edge Function «play»).
   Этот файл — обработчик запросов; перед ним сборщик (tools/build-server.ps1) кладёт движок правил игры,
   все фракции и js/ranked-core.js. Результат — supabase/functions/play/index.ts.
   Запрос: POST { op, ... } с заголовком Authorization: Bearer <токен игрока>.
   Изменять базу может только эта функция (у неё ключ service_role); клиенты лишь читают свою партию. */
import { createClient } from 'npm:@supabase/supabase-js@2';

const FC = globalThis.FC, R = FC.Ranked, RULES = R.RULES;
const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Fail extends Error { constructor(code, extra) { super(code); this.code = code; this.extra = extra; } }
const must = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

// позиция последней партии в памяти: пока сервер «тёплый», не нужно прогонять партию заново на каждом ходу
const cache = new Map();
function gameOf(m) {
  const c = cache.get(m.id);
  if (c && c.plies === m.plies) return c.G;
  const G = R.replay(m.f0, m.f1, m.first, m.moves);
  remember(m.id, m.plies, G);
  return G;
}
function remember(id, plies, G) { cache.delete(id); cache.set(id, { plies, G }); if (cache.size > 200) cache.delete(cache.keys().next().value); }

const MATCH_COLS = 'id,p0,p1,f0,f1,first,rules_v,status,moves,plies,turn_no,actor,clock0,clock1,turn_since,seen0,seen1,result,reason,rating0,rating1,created_at,ended_at';
async function loadMatch(id) {
  const m = must(await db.from('matches').select(MATCH_COLS).eq('id', id).maybeSingle());
  if (!m) throw new Fail('no-match');
  return m;
}
async function profile(uid) { return must(await db.from('profiles').select('*').eq('id', uid).maybeSingle()); }
async function activeMatch(uid) {
  const r = must(await db.from('matches').select('id').eq('status', 'active').or(`p0.eq.${uid},p1.eq.${uid}`).order('created_at', { ascending: false }).limit(1));
  return r[0] ? r[0].id : null;
}
// партия для игрока: плюс ники и рейтинги обоих
async function view(m) {
  const ps = must(await db.from('profiles').select('id,nick,rating,rd,games').in('id', [m.p0, m.p1]));
  const by = Object.fromEntries(ps.map(p => [p.id, p]));
  return Object.assign({}, m, { players: [by[m.p0], by[m.p1]], now: new Date().toISOString() });
}
const sideOf = (m, uid) => m.p0 === uid ? 0 : m.p1 === uid ? 1 : -1;

/* ---------- конец партии: рейтинг, разбор, подозрительные признаки ---------- */
async function finish(m, result, reason) {
  const ended = new Date().toISOString();
  // атомарно: закончить может только один запрос
  const done = must(await db.from('matches').update({ status: 'finished', result, reason, ended_at: ended }).eq('id', m.id).eq('status', 'active').select('id'));
  if (!done.length) return loadMatch(m.id);
  cache.delete(m.id);
  const [a, b] = await Promise.all([profile(m.p0), profile(m.p1)]);
  const s0 = result === 0 ? 1 : result === 1 ? 0 : 0.5;
  const na = R.glicko(a, b, s0), nb = R.glicko(b, a, 1 - s0);
  const upd = (p, n, s) => db.from('profiles').update({
    rating: n.rating, rd: n.rd, vol: n.vol, games: p.games + 1,
    wins: p.wins + (s === 1 ? 1 : 0), losses: p.losses + (s === 0 ? 1 : 0), draws: p.draws + (s === 0.5 ? 1 : 0)
  }).eq('id', p.id);
  await Promise.all([upd(a, na, s0), upd(b, nb, 1 - s0)]);
  let summary = null; const flags = [];
  try {
    summary = R.analyze(m.f0, m.f1, m.first, m.moves);
    for (const s of [0, 1]) for (const f of R.suspicion(summary, s)) flags.push({ side: s, text: f });
  } catch (e) { flags.push({ side: -1, text: 'разбор не удался: ' + e.message }); }
  // много побед над одним и тем же соперником за сутки — возможен сговор (договорные партии)
  if (result === 0 || result === 1) {
    const w = result === 0 ? m.p0 : m.p1, l = result === 0 ? m.p1 : m.p0;
    const since = new Date(Date.now() - 864e5).toISOString();
    const same = must(await db.from('matches').select('p0,p1,result').eq('status', 'finished').gte('created_at', since)
      .or(`and(p0.eq.${w},p1.eq.${l}),and(p0.eq.${l},p1.eq.${w})`));
    const wins = same.filter(x => (x.result === 0 ? x.p0 : x.result === 1 ? x.p1 : null) === w).length;
    if (wins >= 4) flags.push({ side: result, text: `${wins} побед над одним соперником за сутки` });
  }
  if (reason === 'resign' && m.plies < 6) flags.push({ side: 1 - result, text: 'сдался почти сразу' });
  must(await db.from('matches').update({
    rating0: { before: a.rating, after: na.rating }, rating1: { before: b.rating, after: nb.rating }, summary, flags
  }).eq('id', m.id));
  await db.from('queue').delete().in('user_id', [m.p0, m.p1]);
  return loadMatch(m.id);
}
const REASON = { time: 'time', dc: 'disconnect', resign: 'resign' };

// проверка часов и связи; me — кто спрашивает (его отключение не проверяем — он на связи)
async function judge(m, me) {
  if (m.status !== 'active') return m;
  const now = Date.now();
  const spent = Math.max(0, now - Date.parse(m.turn_since));
  const left = (m.actor ? m.clock1 : m.clock0) - spent;
  if (left <= 0) return finish(m, 1 - m.actor, REASON.time);
  const opp = 1 - me, seen = Date.parse(opp ? m.seen1 : m.seen0);
  if (now - seen > R.dcLimit(m.turn_no)) return finish(m, me, REASON.dc);
  return m;
}

/* ---------- операции ---------- */
const OPS = {
  async me(uid) {
    return { profile: await profile(uid), active: await activeMatch(uid), rules_v: FC.RULES_V, rules: RULES };
  },
  async nick(uid, b) {
    const nick = String(b.nick || '').trim();
    if (!/^[\p{L}\p{N}_\- ]{3,20}$/u.test(nick)) throw new Fail('nick-bad');
    const has = await profile(uid);
    const r = has ? await db.from('profiles').update({ nick }).eq('id', uid) : await db.from('profiles').insert({ id: uid, nick });
    if (r.error) throw new Fail(r.error.code === '23505' ? 'nick-taken' : 'nick-bad');
    return { profile: await profile(uid) };
  },
  async queue(uid, b) {
    if (b.rules_v !== FC.RULES_V) throw new Fail('version', { server: FC.RULES_V });
    if (!FC.FACTIONS[b.faction]) throw new Fail('faction');
    const p = await profile(uid);
    if (!p) throw new Fail('no-profile');
    if (p.banned) throw new Fail('banned', { reason: p.ban_reason });
    const act = await activeMatch(uid);
    if (act) return { match: await view(await loadMatch(act)) };
    must(await db.from('queue').upsert({
      user_id: uid, faction: b.faction, rating: p.rating, winrate: p.games ? (p.wins + p.draws / 2) / p.games : 0.5,
      joined_at: new Date().toISOString(), polled_at: new Date().toISOString(), match_id: null
    }));
    return OPS.poll(uid);
  },
  async poll(uid) {
    const q = must(await db.from('queue').update({ polled_at: new Date().toISOString() }).eq('user_id', uid).select('joined_at'));
    if (!q.length) { const act = await activeMatch(uid); return act ? { match: await view(await loadMatch(act)) } : { idle: true }; }
    const mid = must(await db.rpc('mm_try', { me: uid, clock_ms: RULES.clockMs, grace_ms: RULES.startGraceMs, rules: FC.RULES_V }));
    if (!mid) return { waiting: true, since: q[0].joined_at };
    await db.from('queue').delete().eq('user_id', uid);
    return { match: await view(await loadMatch(mid)) };
  },
  async leave(uid) {
    await db.from('queue').delete().eq('user_id', uid).is('match_id', null);
    const act = await activeMatch(uid);
    return act ? { match: await view(await loadMatch(act)) } : { idle: true };
  },
  // сигнал «я на связи» (раз в 10 с) и заодно проверка часов и отключения соперника
  async state(uid, b) {
    let m = await loadMatch(b.id);
    const me = sideOf(m, uid);
    if (me < 0) throw new Fail('not-player');
    if (m.status === 'active') {
      const col = me ? 'seen1' : 'seen0', t = new Date().toISOString();
      await db.from('matches').update({ [col]: t }).eq('id', m.id);
      m[col] = t;
      m = await judge(m, me);
    }
    if (b.since != null && m.plies <= b.since && m.status === 'active') return { same: true, plies: m.plies, clock0: m.clock0, clock1: m.clock1, turn_since: m.turn_since, actor: m.actor, now: new Date().toISOString() };
    return { match: await view(m) };
  },
  async move(uid, b) {
    let m = await loadMatch(b.id);
    const me = sideOf(m, uid);
    if (me < 0) throw new Fail('not-player');
    if (m.status !== 'active') return { match: await view(m) };
    const now = Date.now();
    const spent = Math.max(0, now - Date.parse(m.turn_since));
    if (m.actor === me && (me ? m.clock1 : m.clock0) - spent <= 0) return { error: 'time', match: await view(await finish(m, 1 - me, REASON.time)) };
    if (b.plies !== m.plies) return { error: 'sync', match: await view(m) };
    const G = gameOf(m);
    const mv = Object.assign({}, b.m);
    delete mv.s; delete mv.ms; delete mv.at; delete mv.r;
    const err = R.apply(G, mv, me);
    if (err) { cache.delete(m.id); return { error: err, match: await view(m) }; }
    mv.s = me; mv.ms = spent; mv.at = new Date(now).toISOString();
    const moves = m.moves.concat([mv]);
    const clock = Math.max(0, (me ? m.clock1 : m.clock0) - spent);
    const upd = {
      moves, plies: moves.length, turn_no: G.turnNo, actor: G.winner == null ? R.actor(G) : m.actor,
      [me ? 'clock1' : 'clock0']: clock, turn_since: new Date(now).toISOString(), [me ? 'seen1' : 'seen0']: new Date(now).toISOString()
    };
    const ok = must(await db.from('matches').update(upd).eq('id', m.id).eq('plies', m.plies).eq('status', 'active').select(MATCH_COLS));
    if (!ok.length) { cache.delete(m.id); return { error: 'sync', match: await view(await loadMatch(m.id)) }; }
    m = ok[0];
    remember(m.id, m.plies, G);
    if (G.winner != null) m = await finish(m, G.winner, G.winReason || 'rules');
    return { ok: true, match: await view(m) };
  },
  async resign(uid, b) {
    const m = await loadMatch(b.id);
    const me = sideOf(m, uid);
    if (me < 0) throw new Fail('not-player');
    if (m.status !== 'active') return { match: await view(m) };
    return { match: await view(await finish(m, 1 - me, REASON.resign)) };
  },
  async top() {
    return { top: must(await db.from('profiles').select('nick,rating,rd,games,wins,losses,draws').eq('banned', false).gt('games', 0).order('rating', { ascending: false }).limit(50)) };
  },

  /* ---------- аналитика (только для is_admin) ---------- */
  async admin_stats(uid, b) {
    await admin(uid);
    const since = b.since || '2000-01-01';
    const matches = must(await db.from('matches')
      .select('id,p0,p1,f0,f1,first,rules_v,status,plies,turn_no,result,reason,rating0,rating1,summary,flags,created_at,ended_at')
      .gte('created_at', since).order('created_at', { ascending: false }).limit(5000));
    const ids = [...new Set(matches.flatMap(x => [x.p0, x.p1]))];
    const players = ids.length ? must(await db.from('profiles').select('id,nick,rating,rd,games,wins,losses,draws,banned,ban_reason,created_at').in('id', ids)) : [];
    const total = must(await db.from('profiles').select('id', { count: 'exact', head: true }));
    return { matches, players, accounts: total };
  },
  async admin_match(uid, b) { await admin(uid); return { match: await view(await loadMatch(b.id)) }; },
  async admin_ban(uid, b) {
    await admin(uid);
    must(await db.from('profiles').update({ banned: !!b.banned, ban_reason: b.reason || null }).eq('id', b.user));
    return { ok: true };
  }
};
async function admin(uid) { const p = await profile(uid); if (!p || !p.is_admin) throw new Fail('not-admin'); }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data || !data.user) return out({ error: 'auth' }, 401);
    const body = await req.json();
    const fn = OPS[body && body.op];
    if (!fn) return out({ error: 'op' }, 400);
    return out(await fn(data.user.id, body));
  } catch (e) {
    if (e instanceof Fail) return out(Object.assign({ error: e.code }, e.extra || {}), 400);
    return out({ error: 'server', detail: String(e && e.message || e) }, 500);
  }
});
