'use strict';
/* Подставной сервер рейтинговой игры для проверки интерфейса без Supabase (подключается из консоли браузера).
   Соперник ходит случайно; ходы проверяются тем же FC.Ranked.apply, что и на сервере. */
window.MOCK = (() => {
  const R = FC.Ranked; let M = null, SG = null; const watchers = []; const log = [];
  const view = () => Object.assign(JSON.parse(JSON.stringify(M)), { players: [{ nick: 'Я', rating: 1500 }, { nick: 'Соперник', rating: 1510 }], now: new Date().toISOString() });
  const push = () => watchers.forEach(cb => cb(JSON.parse(JSON.stringify(M))));
  function serverMove(side, m) {
    const mv = Object.assign({}, m); delete mv.r;
    const err = R.apply(SG, mv, side); if (err) return err;
    mv.s = side; mv.ms = 500; M.moves.push(mv); M.plies++; M.actor = SG.winner == null ? R.actor(SG) : M.actor; M.turn_since = new Date().toISOString(); M.turn_no = SG.turnNo;
    if (SG.winner != null) { M.status = 'finished'; M.result = SG.winner; M.reason = SG.winReason; }
    return null;
  }
  function oppMove() {
    const G = SG, pend = G.nextPending();
    if (pend) return { t: 'pend', i: 0, h: R.syncKey(G) };
    for (const { x, y } of [...G.acting(G.turn)].sort(() => Math.random() - 0.5)) {
      const l = R.actList(G, x, y); if (!l.length) continue;
      const a = l[Math.floor(Math.random() * l.length)], sig = R.actSig(a);
      return { t: 'act', src: [x, y], sig, n: l.filter(b => R.actSig(b) === sig).indexOf(a), h: R.syncKey(G) };
    }
  }
  function oppPlay() {
    if (!M || M.status !== 'active' || M.actor !== 1) return;
    const err = serverMove(1, oppMove()); log.push('opp ' + (err || 'ok'));
    push(); setTimeout(oppPlay, 400);
  }
  FC.Online = {
    configured: () => true, session: { uid: 'A', email: 'a@x' }, uid: 'A',
    watch: (id, cb) => { watchers.push(cb); return () => { const i = watchers.indexOf(cb); if (i >= 0) watchers.splice(i, 1); }; },
    signOut: async () => {},
    call: async (op, b) => {
      log.push(op + (b && b.plies != null ? ' ' + b.plies : ''));
      if (op === 'me') return { profile: { nick: 'Я', rating: 1500, rd: 350, wins: 0, losses: 0, draws: 0 }, active: null };
      if (op === 'queue') {
        M = { id: 'm1', p0: 'A', p1: 'B', f0: b.faction, f1: 'orcs', first: 1, status: 'active', moves: [], plies: 0, turn_no: 1, actor: 1, clock0: 1200000, clock1: 1200000, turn_since: new Date(Date.now() + 8000).toISOString(), result: null };
        SG = R.newGame(M.f0, M.f1, 1); setTimeout(oppPlay, 9000);
        return { match: view() };
      }
      if (op === 'poll' || op === 'state') return M ? { match: view() } : { idle: true };
      if (op === 'move') {
        if (b.plies !== M.plies) return { error: 'sync', match: view() };
        const err = serverMove(0, b.m); log.push('my ' + (err || 'ok'));
        if (err) return { error: err, match: view() };
        push(); setTimeout(oppPlay, 500); return { ok: true, match: view() };
      }
      if (op === 'resign') { M.status = 'finished'; M.result = 1; M.reason = 'resign'; push(); setTimeout(() => { M.rating0 = { before: 1500, after: 1484 }; M.rating1 = { before: 1510, after: 1525 }; push(); }, 300); return { match: view() }; }
      return { error: 'op' };
    }
  };
  return { log, get M() { return M; }, get SG() { return SG; }, push };
})();
