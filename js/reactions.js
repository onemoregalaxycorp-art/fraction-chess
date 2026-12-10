'use strict';
/* FRACTION CHESS — реакции персонажей на ход партии (реплики — js/characters.js, окно — js/talk.js).
   После каждого полухода смотрим, что изменилось, и выбираем одно событие (по важности):
     1. Великий механизм собран — он говорит «42» (в любой партии, даже без реплик персонажей)
     2. шах
     3. взята ценная фигура (3 очка и дороже)
     4. ошибка: ходивший оставил свою ценную фигуру под ударом без защиты (или под ударом более дешёвой фигуры)
     5. угроза: ходивший напал на ценную фигуру соперника
     6. позиция заметно изменилась (оценка компьютера перешла порог ±3, ±7 очков)
   Говорит персонаж одной из сторон — каждый со своей точки зрения (взял / потерял, угрожаю / под угрозой…).

   FC.React.start(G, { sides: [true, false], place: ['left', 'right'], weight: [0.4, 0.6], talk: true })
   FC.React.after(G)   — после хода (когда ход уже передан сопернику)
   FC.React.end(G)     — Promise: прощальные реплики в конце партии
   FC.React.sync(G)    — запомнить позицию без реакций (после отмены хода) */
(function (FC) {
  const T = () => FC.Talk, CH = () => FC.Chars;
  let cfg = null, prev = null, quiet = 0, greatSeen = new Set(), ply = 0, lastKind = {};

  const val = t => { const d = FC.PIECES[t]; return d.royal ? 0 : d.value != null ? d.value : (FC.VALUE[d.cls] || 0); };
  const nm = t => FC.PIECES[t].name;
  const cl = t => FC.PIECES[t] && FC.PIECES[t].cls;   // класс фигуры — для озвучки реплик с {p}
  const fac = (G, s) => G.players[s].faction;

  function attackedSet(G, s) {
    const T0 = G.threatSquares(1 - s), out = new Map();
    for (const { x, y, p } of G.pieces(s)) {
      if (p.infBy || val(p.type) < 3) continue;
      if (T0.has(x + ',' + y)) out.set(p.id, { x, y, type: p.type });
    }
    return out;
  }
  // ценности фигур стороны by, которые бьют клетку (x, y)
  function attackers(G, x, y, by) {
    const out = [];
    for (const { x: ax, y: ay, p } of G.threatActors(by)) {
      let hit = false;
      for (const m of ['normal', 'special']) {
        let acts = [];
        try { acts = G.actionsFor(ax, ay, m, { threat: true, side: by }).acts; } catch (e) { }
        if (acts.some(a => (a.kind === 'capture' || a.kind === 'ranged') && (a.hits || [[a.x, a.y]]).some(h => h[0] === x && h[1] === y))) { hit = true; break; }
      }
      if (hit) out.push(G.def(p).royal ? 100 : val(p.type) || 1);
    }
    return out;
  }
  // защищена ли фигура на (x, y) своими: временно «отдаём» её сопернику и смотрим, бьют ли её свои
  function defended(G, x, y, s) {
    const q = G.at(x, y); if (!q) return false;
    const o = q.owner; q.owner = 1 - s;
    try { return G.threatSquares(s).has(x + ',' + y); } catch (e) { return false; } finally { q.owner = o; }
  }
  const level = e => e >= 7 ? 2 : e >= 3 ? 1 : e <= -7 ? -2 : e <= -3 ? -1 : 0;
  function evalLevel(G) {
    try { return level(FC.AI.evaluate(G, 0)); } catch (e) { return 0; }
  }

  function snapshot(G) {
    return {
      pieces: new Map(G.allPieces().map(o => [o.p.id, { type: o.p.type, owner: o.p.owner }])),
      att: [attackedSet(G, 0), attackedSet(G, 1)],
      lvl: prev ? prev.lvl : evalLevel(G)
    };
  }

  function start(G, c) {
    cfg = Object.assign({ sides: [false, false], place: ['left', 'right'], weight: [0.5, 0.5], talk: true }, c || {});
    prev = null; quiet = 0; greatSeen = new Set(); ply = 0; lastKind = {}; pend = null; cnt = null; opening = []; chessSaid = {};
    prev = snapshot(G); prev.lvl = evalLevel(G);
  }
  function sync(G) { if (G) { const l = prev ? prev.lvl : 0; prev = snapshot(G); prev.lvl = l; } }

  // сказать от лица стороны s реплику вида kind
  function speak(G, s, kind, vars, opts) {
    const f = fac(G, s), r = CH().lineV(f, kind, Object.assign({ foe: G.faction(1 - s).name, name: G.players[s].kingName }, vars || {}));
    if (!r || !r.text) return false;
    T().say([{ who: CH().speaker(f), side: cfg.place[s], text: r.text, voice: r.voice || undefined, mood: /lost|bad|checked|lose/.test(kind) ? 'angry' : /take|good|win|check$/.test(kind) ? 'happy' : null }],
      Object.assign({ modal: false, auto: 2400 }, opts || {}));
    quiet = 0;
    return true;
  }
  // событие с двумя точками зрения: [сторона, вид реплики] — выбираем, кто из включённых персонажей скажет
  function pick(G, persp, vars) {
    // одно и то же событие (шах, угроза…) не комментируем чаще раза в 4 полухода — кроме взятий
    const ev = persp[0][1];
    if (ev !== 'take' && lastKind[ev] != null && ply - lastKind[ev] < 4) return false;
    // персонаж не говорит о собственной гибели («мы потеряли Ферзя» от лица Ферзя) — скажет другая сторона
    const can = persp.filter(([s, k]) => cfg.sides[s] && !(vars && vars.type && k === 'lost' && CH().speaker(fac(G, s)) === vars.type));
    if (!can.length) return false;
    lastKind[ev] = ply;
    let ch = can[0];
    if (can.length > 1) {
      const w = can.map(([s]) => cfg.weight[s] || 0.5), sum = w.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum; ch = can[can.length - 1];
      for (let i = 0; i < can.length; i++) { if ((r -= w[i]) < 0) { ch = can[i]; break; } }
    }
    return speak(G, ch[0], ch[1], vars);
  }

  /* ---------- особенности фракций ----------
     action(G, a) — вызывается перед выполнением хода: запоминаем, что за действие и чем закончилось (по журналу партии) */
  let pend = null, cnt = null, opening = [], chessSaid = {};
  function action(G, a) {
    if (!G || !a) return;
    const f = a.from && G.at(a.from[0], a.from[1]), t = G.at(a.x, a.y);
    // первые ходы партии — для узнавания настоящих дебютов (клетки со стороны ходящего: у чёрных ряды перевёрнуты)
    if (!a.free && opening.length < 8) {
      const rel = (x, y) => 'abcdefgh'[x] + (G.turn ? 8 - y : y + 1);
      opening.push(a.kind === 'move' && f ? rel(a.from[0], a.from[1]) + '-' + rel(a.x, a.y) : '?');
    }
    pend = { side: G.turn, fac: fac(G, G.turn), kind: a.kind, label: a.label || '', borrowed: !!a.borrowed, stolen: !!a.stolen, revive: !!a.revive,
      hits: a.hits, line: !!a.line, mover: f && f.type, target: t && t.owner !== G.turn ? t.type : null, logLen: G.logs.length };
  }
  // какое событие особенности произошло: { key, chance, force, p }
  function ability(G, a) {
    const logs = G.logs.slice(a.logLen).join('\n'), L = a.label, s = a.side;
    const tn = a.target ? nm(a.target) : '', tc = a.target ? cl(a.target) : null;
    cnt = cnt || { conscript: [0, 0], formation: [0, 0] };
    switch (a.fac) {
      case 'humans':
        // каждая 4-я призванная Пешка — «весенний призыв»; каждый 4-й ход Пешки по «Строю»
        if (a.kind === 'summon' && /Призвать Пешку/.test(L)) { if (++cnt.conscript[s] % 4 === 0) return { key: 'conscript', force: true }; }
        else if (a.borrowed && a.mover === 'pawn') { if (++cnt.formation[s] % 4 === 0) return { key: 'formation', force: true }; }
        return null;
      case 'demons': {
        if (a.revive || /Король демонов возрождён/.test(logs)) return { key: 'revive', force: true };
        const st = /похищает ход фигуры «([^»]+)»/.exec(logs);
        // класс фигуры, чей ход украден, — для озвучки реплики с {p} (в логе только название)
        if (st) return { key: 'steal', chance: 0.7, p: st[1], cls: tc || cl(Object.keys(FC.PIECES).find(t => FC.PIECES[t].name === st[1])) };
        if (a.stolen) return { key: 'useStolen', chance: 0.6 };
        if (/Призван Имп/.test(logs)) return { key: 'imp', chance: 0.3 };
        return null;
      }
      case 'undead':
        if (/нового Лича/.test(L)) return { key: 'newLich', force: true };
        if (a.kind === 'revive') return { key: 'resurrect', chance: 0.7 };
        if (a.kind === 'convert' && /Превратить/.test(L)) return { key: 'transform', chance: 0.7, p: tn, cls: tc };
        if (a.kind === 'summon' && /Скелет/.test(L)) return { key: 'raise', chance: 0.35 };
        return null;
      case 'orcs':
        if (a.hits && a.hits.length >= 2) return { key: 'double', chance: 0.7 };   // цепочка шашечных взятий
        return null;
      case 'dwarves':
        if (/сливаются/.test(logs)) return { key: 'upgrade', chance: 0.8 };
        if (a.kind === 'summon') return { key: 'build', chance: 0.3 };
        return null;
      case 'elves':
        if (a.kind === 'ranged') return { key: 'shot', chance: 0.35, p: tn, cls: tc };
        return null;
      case 'angels':
        if (a.kind === 'convert' && /Искупление/.test(L)) return { key: 'redeem', chance: 0.7, p: tn, cls: tc };
        if (a.kind === 'revive') return { key: 'resurrect', force: true };
        if (a.kind === 'ranged' && a.mover === 'cherub') return { key: 'lightning', chance: 0.4 };
        return null;
      case 'fishfolk':
        if (/^Окаменение/.test(L)) return { key: 'petrify', chance: 0.7, p: tn, cls: tc };
        if (/^Кровавая пасть/.test(L)) return { key: 'maw', chance: 0.8 };
        if (/^Иллюзия/.test(L)) return { key: 'illusion', force: true };
        if (/^Погружение/.test(L)) return { key: 'dive', chance: 0.15 };
        return null;
      case 'gallars':
        if (/^Хронологический откат/.test(L)) return { key: 'rollback', force: true };
        if (/^Энергетические щёки/.test(L)) return { key: 'cheeks', chance: 0.7 };
        if (/^Обозримое будущее/.test(L)) return { key: 'foresight', chance: 0.5 };
        if (/^Телепортация/.test(L)) return { key: 'teleport', chance: 0.2 };
        return null;
      case 'chthon':
        if (/Пожелание реальности/.test(L)) return { key: 'devour', chance: 0.8 };
        if (/^Искажение/.test(L)) return { key: 'warp', chance: 0.6 };
        if (/заражает/.test(logs)) return { key: 'infect', chance: 0.4, p: tn, cls: tc };
        if (/Контроль разума/.test(L)) return { key: 'mind', chance: 0.35, p: tn, cls: tc };
        return null;
    }
    return null;
  }

  /* Настоящие шахматные дебюты: ходы первой и второй стороны поочерёдно, клетки — со стороны ходящего
     (ход чёрных «c7-c5» записан как «c2-c4»). Король Галларцев называет дебют, когда начало партии с ним совпало. */
  const OPENINGS = [
    ['Итальянская партия', ['e2-e4', 'e2-e4', 'g1-f3', 'b1-c3', 'f1-c4']],
    ['Испанская партия', ['e2-e4', 'e2-e4', 'g1-f3', 'b1-c3', 'f1-b5']],
    ['Шотландская партия', ['e2-e4', 'e2-e4', 'g1-f3', 'b1-c3', 'd2-d4']],
    ['Защита Филидора', ['e2-e4', 'e2-e4', 'g1-f3', 'd2-d3']],
    ['Русская партия', ['e2-e4', 'e2-e4', 'g1-f3', 'g1-f3']],
    ['Королевский гамбит', ['e2-e4', 'e2-e4', 'f2-f4']],
    ['Венская партия', ['e2-e4', 'e2-e4', 'b1-c3']],
    ['Ферзевый гамбит', ['d2-d4', 'd2-d4', 'c2-c4']],
    ['Сицилианская защита', ['e2-e4', 'c2-c4']],
    ['Французская защита', ['e2-e4', 'e2-e3']],
    ['Защита Каро — Канн', ['e2-e4', 'c2-c3']],
    ['Скандинавская защита', ['e2-e4', 'd2-d4']],
    ['Защита Алехина', ['e2-e4', 'g1-f3']],
    ['Защита Пирца — Уфимцева', ['e2-e4', 'd2-d3']],
    ['Голландская защита', ['d2-d4', 'f2-f4']],
    ['Индийская защита', ['d2-d4', 'g1-f3']],
    ['Открытые дебюты', ['e2-e4', 'e2-e4']],
    ['Закрытые дебюты', ['d2-d4', 'd2-d4']],
    ['Английское начало', ['c2-c4']],
    ['Дебют Рети', ['g1-f3']],
    ['Дебют Берда', ['f2-f4']],
    ['Дебют Ларсена', ['b2-b3']]
  ];
  function openingNow() {
    for (const [name, seq] of OPENINGS)
      if (seq.length === opening.length && seq.every((m, i) => opening[i] === m)) return name;
    return null;
  }
  // Король Галларцев о шахматах: настоящий дебют, переход к миттельшпилю, эндшпиль
  function chessTalk(G) {
    const sides = [0, 1].filter(s => cfg.sides[s] && fac(G, s) === 'gallars');
    if (!sides.length) return false;
    const s = sides[Math.floor(Math.random() * sides.length)];
    const o = openingNow();
    if (o && (chessSaid.opening || 0) < 2) { chessSaid.opening = (chessSaid.opening || 0) + 1; return speak(G, s, 'chess.opening', { o }, { auto: 3200 }); }
    const n = G.allPieces().filter(e => !G.def(e.p).royal).length;
    if (!chessSaid.endgame && ply > 16 && n <= 10) { chessSaid.endgame = true; return speak(G, s, 'chess.endgame', null, { auto: 3200 }); }
    if (!chessSaid.middle && ply >= 14 && ply <= 24 && Math.random() < 0.25) { chessSaid.middle = true; return speak(G, s, 'chess.middle'); }
    return false;
  }

  // free — после действия, не тратящего ход (Галларцы): ходивший — та же сторона, ход ещё не перешёл
  function after(G, free) {
    if (!G || !cfg) return;
    // 1. Великий механизм — в любой партии
    for (const o of G.allPieces()) {
      if (o.p.type === 'great_mech' && !greatSeen.has(o.p.id)) {
        greatSeen.add(o.p.id);
        T() && T().say([{ who: CH().GREAT, side: 'left', text: '42' }], { modal: true, auto: 1800 });
      }
    }
    const mover = free ? G.turn : 1 - G.turn, opp = 1 - mover;
    // особенность фракции — считается всегда (профиль и достижения, js/profile.js), реплика о ней — ниже
    const ab = pend && pend.side === mover ? ability(G, pend) : null;
    if (FC.Profile) try { FC.Profile.step(G, mover, pend && pend.side === mover ? pend : null, ab); } catch (e) { }
    pend = null;
    if (!cfg.talk || G.winner != null || !T()) { sync(G); return; }
    ply++;
    const cur = snapshot(G);
    quiet++;
    const busy = T().active;
    let done = false;
    const say = (persp, vars) => { if (!done && !busy) done = pick(G, persp, vars); };

    // 2. шах
    let check = false;
    try { check = G.leaderThreatened(opp); } catch (e) { }
    if (check) say([[mover, 'check'], [opp, 'checked']]);

    // 2½. особенность фракции, которую только что применил ходивший (призыв, «Строй», похищение хода, сдвиг линии…)
    if (ab && !done && !busy && cfg.sides[mover]) {
      const k = 'abil.' + ab.key;
      // обязательные реплики (каждая 4-я Пешка, «Строй») — не чаще раза в 8 полуходов; возрождение — всегда
      const gap = ab.key === 'revive' || ab.key === 'newLich' ? 0 : ab.force ? 8 : 6;
      if ((lastKind[k] == null || ply - lastKind[k] >= gap) && (ab.force || Math.random() < ab.chance)) {
        done = speak(G, mover, k, { p: ab.p, cls: ab.cls }, ab.force ? { auto: 2800 } : null);
        if (done) lastKind[k] = ply;
      }
    }

    // 2¾. Король Галларцев узнаёт настоящий дебют и замечает эндшпиль
    if (!done && !busy) done = chessTalk(G);

    // 3. взята ценная фигура
    const lost = [...prev.pieces].filter(([id]) => !cur.pieces.has(id)).map(([, v]) => v)
      .filter(v => val(v.type) >= 3).sort((a, b) => val(b.type) - val(a.type));
    if (lost.length) { const l = lost[0]; say([[1 - l.owner, 'take'], [l.owner, 'lost']], { p: nm(l.type), cls: cl(l.type), type: l.type }); }

    // 4. ошибка: своя ценная фигура ходившего теперь висит
    const newAtt = s => [...cur.att[s]].filter(([id]) => !prev.att[s].has(id)).map(([, v]) => v);
    for (const v of newAtt(mover).sort((a, b) => val(b.type) - val(a.type))) {
      const att = attackers(G, v.x, v.y, opp);
      if (!att.length) continue;
      if (!defended(G, v.x, v.y, mover) || Math.min(...att) < val(v.type)) { say([[opp, 'foeBlunder'], [mover, 'blunder']], { p: nm(v.type), cls: cl(v.type) }); break; }
    }

    // 5. угроза ценной фигуре соперника и 6. перемена позиции — не чаще, чем раз в пару ходов
    const lvl = evalLevel(G);
    if (!done && quiet >= 2 && Math.random() < 0.65) {
      const th = newAtt(opp).sort((a, b) => val(b.type) - val(a.type))[0];
      if (th) say([[mover, 'threat'], [opp, 'threatened']], { p: nm(th.type), cls: cl(th.type) });
      else if (lvl !== prev.lvl && Math.abs(lvl) > Math.abs(prev.lvl)) {
        const lead = lvl > 0 ? 0 : 1;
        say([[lead, 'good'], [1 - lead, 'bad']]);
      }
    }
    // уровень позиции запоминаем, только когда о нём сказали или он вернулся ближе к равенству (чтобы не повторяться)
    cur.lvl = (Math.abs(lvl) < Math.abs(prev.lvl) || done) ? lvl : prev.lvl;
    prev = cur;
  }

  // конец партии: победитель и проигравший прощаются (только включённые персонажи)
  function end(G, extra) {
    if (!cfg || !cfg.talk || !T()) return Promise.resolve();
    const w = G.winner, lines = [];
    for (const s of [0, 1]) {
      if (!cfg.sides[s]) continue;
      const kind = w === -1 ? (s === 0 ? 'good' : 'bad') : w === s ? 'win' : 'lose';
      const f = fac(G, s), text = CH().line(f, w === -1 ? 'intro' : kind, { foe: G.faction(1 - s).name, name: G.players[s].kingName });
      if (text && w !== -1) lines.push({ who: CH().speaker(f), side: cfg.place[s], text, mood: kind === 'win' ? 'happy' : 'angry' });
    }
    if (w === -1) { const ds = cfg.sides[1] ? 1 : 0, dv = FC.VOICE_DRAW && FC.VOICE_DRAW[fac(G, ds)];   // «Ничья» — голосом этого лидера, если записана
      // Король Галларцев по имени Олег — своя реплика
      const oleg = fac(G, ds) === 'gallars' && G.players[ds].kingName === 'Олег' && CH().C.gallars.oleg;
      lines.push({ who: CH().speaker(fac(G, ds)), side: cfg.place[ds], text: oleg ? oleg.draw : 'Ничья. Достойная игра с обеих сторон.',
        voice: oleg ? undefined : dv || undefined }); }
    T().skip();
    return T().say(lines.concat(extra || []), { modal: true });
  }

  // вступление партии. Если для этой пары фракций есть свой диалог противостояния — персонажи говорят друг с другом
  // (окно ждёт игрока, партия начинается после него: { wait: true }); иначе — коротко представляются, не мешая игре.
  function intro(G) {
    if (!cfg || !cfg.talk || !T()) return { wait: false, done: Promise.resolve() };
    const f0 = fac(G, 0), f1 = fac(G, 1), m = CH().matchup(f0, f1, [G.players[0].kingName, G.players[1].kingName]);
    if (m) {
      const lines = m.map(l => ({ who: CH().speaker(l.side ? f1 : f0), side: cfg.place[l.side], text: l.text, mood: l.mood }));
      return { wait: true, done: T().say(lines, { modal: true }) };
    }
    const lines = [];
    for (const s of [1, 0]) if (cfg.sides[s]) lines.push({ who: CH().speaker(fac(G, s)), side: cfg.place[s], text: CH().line(fac(G, s), 'intro', { foe: G.faction(1 - s).name, name: G.players[s].kingName }) });
    return { wait: false, done: T().say(lines, { modal: false, auto: 2200 }) };
  }

  FC.React = { start, action, after, end, intro, sync };
})((typeof window !== 'undefined' ? window : globalThis).FC);
