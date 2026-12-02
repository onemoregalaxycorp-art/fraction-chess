'use strict';
/* FRACTION CHESS — сцены с репликами персонажей (js/talk.js).
   Здесь только сценарии: кто говорит, что и с какой стороны. Характеры и реплики на события партии —
   в js/characters.js, реакции во время партии — js/reactions.js.
   Новые сцены (открытие фракций, приключения) добавляются так же: FC.Talk.scene('id', ctx => [ { who, text, side, mood, voice }, ... ]).
   who — тип фигуры ('tx', 'lich', 'dw_king'…): имя и цвет фракции подставятся сами. */
(function (FC) {
  const T = FC.Talk; if (!T) return;
  // кто говорит за фракцию — персонаж из js/characters.js (запасной вариант — ферзь фракции)
  const speaker = f => (FC.Chars && FC.Chars.speaker(f)) || (() => { const F = FC.FACTIONS[f]; return F.back.find(t => FC.PIECES[t].cls === 'queen') || F.back.find(t => FC.PIECES[t].royal); })();
  const say = (f, kind, foe) => (FC.Chars && FC.Chars.line(f, kind, { foe })) || '';
  const nm = t => FC.PIECES[t].name;

  /* ---------- Обучение: знакомство ---------- */
  // ctx: { bot: фракция наставника, me: фракция игрока }
  T.scene('tutorial.intro', ({ bot, me }) => {
    const B = FC.FACTIONS[bot], M = FC.FACTIONS[me], b = speaker(bot), m = speaker(me);
    // свой диалог противостояния для этой пары (игрок — белые, слева; наставник — чёрные, справа)
    const mu = FC.Chars && FC.Chars.matchup(me, bot);
    const greet = mu ? mu.map(l => ({ who: l.side ? b : m, side: l.side ? 'right' : 'left', text: l.text, mood: l.mood }))
      : [{ who: b, side: 'right', text: say(bot, 'intro', M.name) }, { who: m, side: 'left', text: say(me, 'intro', B.name) }];
    return greet.concat([
      { who: b, side: 'right', text: `Я — <b>${nm(b)}</b>, ${B.name}. ${B.desc}` },
      { who: m, side: 'left', text: `Мы — «${M.name}». ${M.desc}` },
      { who: b, side: 'right', text: 'Обучение: нажми на свою фигуру — я расскажу, как она ходит. Нажми ещё раз — увидишь её особые способности.' },
      { who: b, side: 'right', text: 'Ошибся — кнопка <b>↶</b> отменяет ход. Подробные объяснения моих ходов — в окне наставника справа.' }
    ]);
  });


  /* ---------- Открытие фракции (для будущего режима открытия фракций) ---------- */
  // ctx: { faction }
  T.scene('faction.unlock', ({ faction }) => {
    const F = FC.FACTIONS[faction], n = speaker(faction);
    return [
      { who: n, side: 'left', mood: 'happy', text: `Новая фракция открыта: <b>${F.name}</b>!` },
      { who: n, side: 'left', text: say(faction, 'intro', '') },
      { who: n, side: 'left', text: F.desc }
    ];
  });
})((typeof window !== 'undefined' ? window : globalThis).FC);
