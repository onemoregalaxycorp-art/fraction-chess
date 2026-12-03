/* Значки фигур для жетонов 2D-доски: одноцветные силуэты (SVG, поле 100×100), как значки над фигурами в 3D.
   Силуэт рисуется цветом игрока (currentColor), прорези — цветом фракции (var(--fc)), поэтому значок одинаково
   читается на любом жетоне. Фигуры, у которых значок — обычная шахматная фигура, сюда не входят (рисуется символ ♟♞♝♜♛♚).
   FC.ICON2D(type, ctx) → внутренность <svg viewBox="0 0 100 100"> или null; ctx.cell — клетка фигуры (для Архонта). */
(function (FC) {
  const F = 'fill="currentColor"';
  const CUT = 'style="fill:var(--fc)"';                          // прорезь цветом жетона
  const cutLine = (w = 4) => `style="fill:none;stroke:var(--fc);stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;
  const line = (w = 6) => `fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  const skull = (y = 0) => `<path ${F} d="M28 ${54 + y} Q26 ${22 + y} 50 ${22 + y} Q74 ${22 + y} 72 ${54 + y} Q72 ${64 + y} 64 ${68 + y} L64 ${80 + y} L36 ${80 + y} L36 ${68 + y} Q28 ${64 + y} 28 ${54 + y} Z"/>` +
    `<ellipse ${CUT} cx="40" cy="${52 + y}" rx="6.5" ry="7.5"/><ellipse ${CUT} cx="60" cy="${52 + y}" rx="6.5" ry="7.5"/><path ${CUT} d="M50 ${60 + y} L45 ${68 + y} L55 ${68 + y} Z"/>` +
    `<path ${cutLine(3)} d="M43 ${80 + y} L43 ${73 + y} M50 ${80 + y} L50 ${73 + y} M57 ${80 + y} L57 ${73 + y}"/>`;
  const crownPath = (y = 0, w = 26) => `M${50 - w} ${44 + y} L${50 - w} ${20 + y} L${50 - w / 2} ${34 + y} L50 ${12 + y} L${50 + w / 2} ${34 + y} L${50 + w} ${20 + y} L${50 + w} ${44 + y} Z`;
  const goblinHead = (y = 0, s = 1) => `<g transform="translate(50 ${58 + y}) scale(${s}) translate(-50 -58)"><path ${F} d="M30 54 L6 34 L28 66 Z M70 54 L94 34 L72 66 Z"/><ellipse ${F} cx="50" cy="58" rx="22" ry="24"/>` +
    `<ellipse ${CUT} cx="41" cy="50" rx="4.5" ry="3.5"/><ellipse ${CUT} cx="59" cy="50" rx="4.5" ry="3.5"/>` +
    // длинный острый нос: выходит за край головы вбок и вниз, отделён от лица прорезью
    // длинный острый нос на уровне глаз, торчит вбок и чуть вверх (под ухом, не сливается с ним)
    `<path ${F} d="M48 59 Q58 56 90 58 Q62 68 50 70 Z"/><path ${cutLine(2.5)} d="M48 59 Q58 56 72 57 M50 70 Q60 67 72 63"/></g>`;
  const wing = (flip) => `<path ${F} transform="${flip ? 'translate(100 0) scale(-1 1)' : ''}" d="M48 58 Q36 30 8 26 Q18 34 16 40 Q8 40 4 46 Q16 50 18 54 Q10 58 8 64 Q22 64 28 70 Q40 72 48 66 Z"/>`;
  // спираль Архимеда (flip — закручена в другую сторону: «обратная аномалия»)
  const spiral = (flip) => {
    const pts = [];
    for (let i = 0; i <= 160; i++) { const t = i / 160 * 3.1, a = t * Math.PI * 2, r = 3 + t * 11; pts.push(`${(50 + (flip ? -1 : 1) * r * Math.cos(a)).toFixed(1)},${(52 + r * Math.sin(a)).toFixed(1)}`); }
    return `<polyline ${line(6.5)} points="${pts.join(' ')}"/><circle ${F} cx="50" cy="52" r="5"/>`;
  };
  const eye = (cx, cy, r) => `<ellipse ${F} cx="${cx}" cy="${cy}" rx="${r * 1.5}" ry="${r}"/><circle ${CUT} cx="${cx}" cy="${cy}" r="${r * 0.55}"/><circle ${F} cx="${cx}" cy="${cy}" r="${r * 0.25}"/>`;

  const FALCON_MASK = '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';   // маска орла 160×160 (из картинки-образца)
  const XAL_MASK = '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';   // маска ферзя Хтони 160×160 (из картинки-образца, без значка поиска)
  // значок из картинки-маски: белое — силуэт цветом игрока, чёрное (линии рисунка) — прорези цветом жетона
  const maskIcon = (id, b64) => `<defs><mask id="m-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><image href="data:image/png;base64,${b64}" x="2" y="2" width="96" height="96"/></mask></defs>` +
    `<rect width="100" height="100" fill="currentColor" mask="url(#m-${id})"/>`;
  const I = {
    // Люди
    priest: () => `<path ${F} d="M30 84 L30 48 Q32 20 50 8 Q68 20 70 48 L70 84 Z"/><path ${CUT} d="M46 24 h8 v12 h10 v8 h-10 v24 h-8 v-24 h-10 v-8 h10 Z"/>`,
    // Орки и гоблины
    goblin: () => goblinHead(0),
    hop_goblin: () => goblinHead(10, 0.82) + `<path ${line(6)} d="M18 30 Q50 0 82 30"/><path ${F} d="M82 30 L70 28 L80 18 Z"/>`,
    rogue: () => `<path ${F} d="M30 52 L8 34 L26 66 Z M70 52 L92 34 L74 66 Z"/><path ${F} d="M22 90 Q18 42 50 12 Q82 42 78 90 Z"/>` +
      `<path ${CUT} d="M32 88 Q30 50 50 38 Q70 50 68 88 Z"/><ellipse ${F} cx="42" cy="58" rx="4.5" ry="3"/><ellipse ${F} cx="58" cy="58" rx="4.5" ry="3"/>` +
      `<path ${F} d="M48 65 Q58 62 90 64 Q62 74 50 76 Z"/>`,                // длинный нос торчит из-под капюшона вбок (ниже глаз)
    orc_warrior: () => `<rect ${F} x="46" y="10" width="8" height="84" rx="3"/><path ${F} d="M46 22 Q20 10 10 30 Q8 46 18 60 Q26 44 46 46 Z M54 22 Q80 10 90 30 Q92 46 82 60 Q74 44 54 46 Z"/>`,
    rider: () => `<path ${F} d="M22 12 L36 36 L64 36 L78 12 L82 48 Q82 64 64 74 L58 92 L42 92 L36 74 Q18 64 18 48 Z"/>` +
      `<path ${CUT} d="M34 52 L44 50 L42 56 Z M66 52 L56 50 L58 56 Z"/><path ${CUT} d="M44 80 L56 80 L50 86 Z"/>`,
    chief: () => `<path ${F} d="M24 62 Q24 30 50 28 Q76 30 76 62 L76 72 L24 72 Z"/><path ${F} d="M26 46 Q8 40 6 14 Q18 30 32 34 Z M74 46 Q92 40 94 14 Q82 30 68 34 Z"/>` +
      `<rect ${CUT} x="32" y="56" width="36" height="6" rx="2"/><rect ${CUT} x="47" y="34" width="6" height="22" rx="2"/>`,
    shaman: () => `<rect ${F} x="46" y="34" width="8" height="62" rx="3"/>` + `<g transform="translate(50 30) scale(.55) translate(-50 -52)">${skull()}</g>` + `<path ${line(4)} d="M38 42 Q30 50 34 60 M62 42 Q70 50 66 60"/>`,
    // Демоны
    imp: () => `<path ${F} d="M34 40 Q26 22 20 10 Q36 20 42 32 Z M66 40 Q74 22 80 10 Q64 20 58 32 Z"/><path ${F} d="M30 58 L10 44 L28 70 Z M70 58 L90 44 L72 70 Z"/>` +
      `<ellipse ${F} cx="50" cy="60" rx="21" ry="22"/><path ${CUT} d="M38 54 L46 57 L38 60 Z M62 54 L54 57 L62 60 Z"/><path ${cutLine(3)} d="M40 70 Q50 76 60 70"/>`,
    satyr: () => `<path ${F} d="M36 36 Q14 34 12 56 Q12 70 24 72 Q18 60 24 50 Q30 44 40 46 Z M64 36 Q86 34 88 56 Q88 70 76 72 Q82 60 76 50 Q70 44 60 46 Z"/>` +
      `<path ${F} d="M34 44 Q34 26 50 26 Q66 26 66 44 L64 66 Q60 84 50 92 Q40 84 36 66 Z"/><ellipse ${CUT} cx="43" cy="50" rx="4" ry="3"/><ellipse ${CUT} cx="57" cy="50" rx="4" ry="3"/>`,
    obelisk: () => `<path ${F} d="M36 94 L40 24 L50 6 L60 24 L64 94 Z"/><path ${cutLine(3.5)} d="M45 34 L55 34 M46 50 L54 50 M46 66 L54 66 M46 82 L54 82"/>`,
    guard: () => `<path ${F} d="M22 26 L78 26 L78 54 Q78 80 50 94 Q22 80 22 54 Z"/><path ${F} d="M28 28 Q16 18 14 4 Q26 14 36 26 Z M72 28 Q84 18 86 4 Q74 14 64 26 Z"/>` +
      `<path ${cutLine(4)} d="M36 48 L50 60 L64 48 M50 60 L50 78"/>`,
    // одноглазая пасть
    devourer: () => `<circle ${F} cx="50" cy="52" r="40"/><path ${CUT} d="M20 54 Q50 96 80 54 Q50 66 20 54 Z"/>` +
      `<path ${F} d="M24 56 L30 66 L34 58 L40 70 L44 60 L50 72 L56 60 L60 70 L66 58 L70 66 L76 56 Z"/>` +
      `<ellipse ${CUT} cx="50" cy="32" rx="12" ry="8"/><ellipse ${F} cx="50" cy="32" rx="3.5" ry="7"/>`,
    demon_king: () => `<path ${F} d="${crownPath(18, 24)}"/><path ${F} d="M26 58 Q10 46 10 18 Q22 36 32 44 Z M74 58 Q90 46 90 18 Q78 36 68 44 Z"/><rect ${F} x="24" y="62" width="52" height="12" rx="3"/><circle ${CUT} cx="50" cy="52" r="4"/>`,
    summoner: () => `<circle ${line(5)} cx="50" cy="52" r="38"/><path ${line(4.5)} d="M50 16 L71 82 L16 40 L84 40 L29 82 Z"/>`,
    // Нежить
    skeleton: () => skull(),
    skeleton_mage: () => `<path ${F} d="M16 92 Q12 40 50 10 Q88 40 84 92 Z"/><path ${CUT} d="M26 90 Q24 50 50 30 Q76 50 74 90 Z"/>` + `<g transform="translate(50 62) scale(.62) translate(-50 -52)">${skull()}</g>`,
    skeleton_warrior: () => `<path ${line(7)} d="M80 10 L30 86"/><path ${line(6)} d="M66 18 L82 30"/>` + `<g transform="translate(44 56) scale(.8) translate(-50 -52)">${skull()}</g>`,
    graveyard: () => `<path ${F} d="M28 82 L28 36 Q28 14 50 14 Q72 14 72 36 L72 82 Z"/><path ${CUT} d="M46 26 h8 v12 h10 v8 h-10 v22 h-8 v-22 h-10 v-8 h10 Z"/><rect ${F} x="14" y="82" width="72" height="10" rx="4"/>`,
    soul_eater: () => `<path ${F} d="M22 90 Q16 40 50 14 Q84 40 78 90 Q70 80 64 90 Q57 80 50 92 Q43 80 36 90 Q30 80 22 90 Z"/><ellipse ${CUT} cx="40" cy="46" rx="6" ry="8"/><ellipse ${CUT} cx="60" cy="46" rx="6" ry="8"/><ellipse ${CUT} cx="50" cy="66" rx="6" ry="9"/>`,
    death_knight: () => `<path ${F} d="M22 90 L22 46 Q22 12 50 12 Q78 12 78 46 L78 90 Z"/><rect ${CUT} x="30" y="44" width="40" height="7" rx="2"/><path ${cutLine(3.5)} d="M50 56 L50 84 M40 62 L40 80 M60 62 L60 80"/>` +
      `<path ${F} d="M34 18 L26 2 L44 14 Z M66 18 L74 2 L56 14 Z"/>`,
    lich: () => `<path ${F} d="${crownPath(0, 24)}"/>` + `<g transform="translate(50 64) scale(.78) translate(-50 -52)">${skull()}</g>`,
    phylactery: () => `<rect ${F} x="40" y="8" width="20" height="12" rx="3"/><path ${F} d="M36 22 L64 22 L70 36 L70 82 Q70 94 50 94 Q30 94 30 82 L30 36 Z"/><path ${CUT} d="M50 42 L62 58 L50 74 L38 58 Z"/>`,
    // Дварфы
    dw_pawn: () => `<path ${F} d="M26 50 Q26 18 50 18 Q74 18 74 50 Z"/><rect ${F} x="46" y="10" width="8" height="10" rx="2"/><path ${F} d="M28 52 L72 52 L72 58 Q72 92 50 96 Q28 92 28 58 Z"/>` +
      `<ellipse ${CUT} cx="41" cy="60" rx="4" ry="3"/><ellipse ${CUT} cx="59" cy="60" rx="4" ry="3"/><path ${cutLine(3)} d="M42 74 Q50 78 58 74 M44 84 L56 84"/>`,
    // голова слона анфас: большие уши, лоб, хобот завёрнут в сторону, бивни
    dw_bishop: () => `<path ${F} d="M34 22 Q8 14 4 40 Q2 62 22 66 Q30 66 34 58 Z M66 22 Q92 14 96 40 Q98 62 78 66 Q70 66 66 58 Z"/>` +
      `<path ${CUT} d="M30 28 Q14 24 12 40 Q12 56 26 58 Z M70 28 Q86 24 88 40 Q88 56 74 58 Z"/>` +
      `<path ${F} d="M30 30 Q30 10 50 10 Q70 10 70 30 Q70 50 60 58 L58 76 Q58 86 66 88 Q74 88 72 80 L80 80 Q82 96 64 96 Q48 96 46 80 L42 58 Q30 50 30 30 Z"/>` +
      `<circle ${CUT} cx="41" cy="34" r="3.6"/><circle ${CUT} cx="59" cy="34" r="3.6"/><path ${F} d="M40 56 Q30 66 30 76 L36 66 Z M60 56 Q70 66 70 76 L64 66 Z"/>`,
    dw_rook: () => `<circle ${F} cx="50" cy="52" r="40"/><circle ${CUT} cx="50" cy="52" r="32"/><circle ${F} cx="50" cy="52" r="28"/><circle ${CUT} cx="50" cy="52" r="10"/><circle ${F} cx="50" cy="52" r="6"/>` +
      `<path ${cutLine(3)} d="M50 24 L50 42 M50 62 L50 80 M22 52 L40 52 M60 52 L78 52"/>`,
    dw_queen: () => `<rect ${F} x="46" y="38" width="8" height="58" rx="3"/><path ${F} d="M18 14 L82 14 Q86 14 86 18 L86 38 Q86 42 82 42 L18 42 Q14 42 14 38 L14 18 Q14 14 18 14 Z"/><path ${cutLine(3)} d="M30 22 L30 34 M70 22 L70 34"/>`,
    boar: () => `<path ${F} d="M18 18 L34 36 L66 36 L82 18 L84 50 Q84 74 64 84 L36 84 Q16 74 16 50 Z"/><ellipse ${CUT} cx="50" cy="70" rx="14" ry="10"/><circle ${F} cx="45" cy="70" r="3"/><circle ${F} cx="55" cy="70" r="3"/>` +
      `<path ${F} d="M34 74 Q24 70 22 56 Q30 64 38 66 Z M66 74 Q76 70 78 56 Q70 64 62 66 Z"/><ellipse ${CUT} cx="38" cy="50" rx="4" ry="3"/><ellipse ${CUT} cx="62" cy="50" rx="4" ry="3"/>`,
    dw_king: () => `<path ${F} d="${crownPath(0, 26)}"/><path ${F} d="M24 50 L76 50 L76 56 Q76 92 50 98 Q24 92 24 56 Z"/><path ${cutLine(3)} d="M38 66 Q50 70 62 66 M40 78 L60 78 M44 88 L56 88"/>`,
    royal_mech: () => `<path ${F} d="${crownPath(18, 34)}"/><rect ${F} x="16" y="66" width="68" height="14" rx="3"/>` +
      `<circle ${CUT} cx="50" cy="73" r="4"/><circle ${CUT} cx="32" cy="73" r="3"/><circle ${CUT} cx="68" cy="73" r="3"/><circle ${F} cx="16" cy="36" r="5"/><circle ${F} cx="84" cy="36" r="5"/><circle ${F} cx="50" cy="28" r="5"/>`,
    engineer: () => `<path ${line(8)} d="M24 84 L74 26 M76 84 L26 26"/><path ${F} d="M58 14 L88 26 L82 38 L64 30 Z M42 14 L12 26 L18 38 L36 30 Z"/>`,
    // Эльфы
    archer: () => `<path ${line(7)} d="M30 10 Q74 50 30 90"/><path ${line(2.5)} d="M30 10 L30 90"/><path ${line(4)} d="M14 50 L84 50"/><path ${F} d="M90 50 L76 42 L80 50 L76 58 Z M14 50 L6 42 L10 50 L6 58 Z"/>`,
    elite_archer: () => `<path ${line(7)} d="M26 12 Q68 50 26 88"/><path ${line(2.5)} d="M26 12 L26 88"/><path ${line(4)} d="M12 50 L72 50"/><path ${F} d="M78 50 L64 43 L68 50 L64 57 Z"/>` +
      `<path ${F} d="M78 12 L82 22 L93 22 L84 29 L88 40 L78 33 L68 40 L72 29 L63 22 L74 22 Z"/>`,
    // голова сокола в профиль: крючковатый клюв, «усы» под глазом, перья на шее
    // голова орла-эмблемы в профиль: рваные перья на затылке, грозная бровь, большой загнутый клюв
    // голова орла — по картинке игрока: картинка служит маской (белое — силуэт цветом игрока, чёрные линии — прорези)
    falconer: () => maskIcon('falconer', FALCON_MASK),
    trent: () => `<path ${F} d="M50 8 Q72 8 76 26 Q92 30 88 48 Q90 64 70 64 L58 64 L58 80 L70 94 L30 94 L42 80 L42 64 L30 64 Q10 64 12 48 Q8 30 24 26 Q28 8 50 8 Z"/>` +
      `<path ${cutLine(3)} d="M50 64 L50 40 M50 52 L38 40 M50 50 L62 38"/>`,
    // раскрытое птичье крыло: плечо сверху, длинные маховые перья веером вниз
    windwing: () => `<path ${F} d="M12 26 Q40 8 74 14 Q90 18 92 30 Q80 30 70 34 L90 46 Q82 52 66 48 L84 64 Q74 70 60 60 L72 82 Q60 86 50 70 L52 92 Q40 90 38 72 Q30 86 24 80 Q28 64 30 50 Q18 44 12 26 Z"/>` +
      `<path ${cutLine(2.5)} d="M24 30 Q48 20 72 24 M42 40 L66 48 M40 50 L58 60 M38 58 L48 70"/>`,
    archmage: () => `<rect ${F} x="46" y="38" width="8" height="58" rx="3"/><path ${F} d="M50 4 L64 22 L50 40 L36 22 Z"/><path ${CUT} d="M50 12 L57 22 L50 32 L43 22 Z"/><path ${line(4)} d="M30 30 Q40 40 46 42 M70 30 Q60 40 54 42"/>`,
    elf_queen: () => `<path ${F} d="M10 70 Q20 40 30 60 Q30 30 42 50 Q46 14 50 8 Q54 14 58 50 Q70 30 70 60 Q80 40 90 70 Z"/><rect ${F} x="10" y="70" width="80" height="12" rx="5"/><circle ${CUT} cx="50" cy="76" r="4"/>`,
    // Хтонь
    flesh: () => `<path ${F} d="M14 80 Q8 52 26 44 Q30 22 54 26 Q80 22 84 48 Q96 68 80 84 Q50 96 14 80 Z"/>` + `<circle ${CUT} cx="38" cy="54" r="7"/><circle ${F} cx="38" cy="54" r="3"/><circle ${CUT} cx="64" cy="48" r="5.5"/><circle ${F} cx="64" cy="48" r="2.4"/><circle ${CUT} cx="56" cy="72" r="4.5"/><circle ${F} cx="56" cy="72" r="2"/>`,
    mind_devourer: () => `<path ${F} d="M22 48 Q20 10 50 10 Q80 10 78 48 Q76 62 50 64 Q24 62 22 48 Z"/><path ${line(7)} d="M36 60 Q30 78 36 94 M46 62 Q44 80 48 96 M54 62 Q56 80 52 96 M64 60 Q70 78 64 94"/>` +
      `<path ${CUT} d="M32 38 L44 42 L32 46 Z M68 38 L56 42 L68 46 Z"/>`,
    anomaly: () => spiral(false),
    ab_bishop: () => spiral(true),
    // ферзь Хтони — по картинке игрока (маска, как у Сокольничего)
    xal: () => maskIcon('xal', XAL_MASK),
    tx: () => eye(50, 50, 13) + eye(24, 26, 8) + eye(76, 26, 8) + eye(22, 74, 7) + eye(78, 74, 7) + eye(50, 84, 6),
    // Ангелы
    angel: () => wing(false) + wing(true) + `<circle ${F} cx="50" cy="34" r="8"/>`,
    archangel: () => wing(false) + wing(true) + `<rect ${F} x="46" y="6" width="8" height="70" rx="2"/><rect ${F} x="34" y="70" width="32" height="7" rx="3"/><rect ${F} x="46" y="76" width="8" height="18" rx="3"/>`,
    cherub: () => `<path ${F} d="M58 4 L22 56 L46 56 L36 96 L80 38 L54 38 L66 4 Z"/>`,
    throne: () => `<circle ${line(7)} cx="50" cy="50" r="34"/><circle ${line(5)} cx="50" cy="50" r="18"/>` +
      [0, 60, 120, 180, 240, 300].map(a => { const r = a * Math.PI / 180, x = 50 + Math.cos(r) * 34, y = 50 + Math.sin(r) * 34; return `<ellipse ${F} cx="${x}" cy="${y}" rx="8" ry="5.5"/><circle ${CUT} cx="${x}" cy="${y}" r="2.6"/>`; }).join('') +
      `<path ${line(4)} d="M50 16 L50 84 M16 50 L84 50"/>`,
    heavenly_general: () => `<circle ${line(6)} cx="50" cy="50" r="32"/><circle ${F} cx="50" cy="50" r="10"/>` +
      [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180; return `<circle ${F} cx="${50 + Math.cos(r) * 32}" cy="${50 + Math.sin(r) * 32}" r="7"/>`; }).join(''),
    seraph: () => `<g transform="translate(0 6)">${wing(false)}${wing(true)}</g><g transform="translate(50 40) scale(.7) rotate(-25) translate(-50 -52)">${wing(false)}</g><g transform="translate(50 40) scale(.7) rotate(25) translate(-50 -52)">${wing(true)}</g>` +
      `<ellipse ${line(5)} cx="50" cy="20" rx="16" ry="6"/>`,
    // Рыболюди
    crab: () => `<ellipse ${F} cx="50" cy="62" rx="28" ry="18"/><path ${F} d="M22 56 Q4 46 10 26 Q20 36 26 38 Q16 22 28 18 Q28 36 34 50 Z M78 56 Q96 46 90 26 Q80 36 74 38 Q84 22 72 18 Q72 36 66 50 Z"/>` +
      `<path ${line(4)} d="M30 74 L18 86 M38 78 L30 92 M70 74 L82 86 M62 78 L70 92 M42 46 L40 36 M58 46 L60 36"/><circle ${F} cx="40" cy="34" r="4"/><circle ${F} cx="60" cy="34" r="4"/>`,
    lobster: () => `<path ${F} d="M36 94 Q32 52 50 34 Q68 52 64 94 Z"/><path ${F} d="M36 44 Q14 40 14 18 Q24 28 30 28 Q22 14 32 10 Q34 26 40 36 Z M64 44 Q86 40 86 18 Q76 28 70 28 Q78 14 68 10 Q66 26 60 36 Z"/>` +
      `<path ${cutLine(3)} d="M38 60 L62 60 M37 72 L63 72 M38 84 L62 84"/>`,
    seahorse: () => `<path ${F} d="M44 94 Q26 84 38 66 Q48 56 42 46 Q28 46 22 36 Q32 34 38 32 Q34 18 50 14 Q68 14 68 34 Q68 48 58 58 Q50 68 58 76 Q64 84 58 92 Q52 98 44 94 Z"/><circle ${CUT} cx="54" cy="26" r="3"/>` +
      `<path ${line(4)} d="M64 18 L74 12 M68 28 L78 24 M68 40 L78 38"/>`,
    octopus: () => `<path ${F} d="M22 50 Q20 12 50 12 Q80 12 78 50 Q76 62 50 64 Q24 62 22 50 Z"/><path ${line(7)} d="M30 58 Q18 74 26 92 M42 62 Q38 80 44 94 M58 62 Q62 80 56 94 M70 58 Q82 74 74 92"/>` +
      `<circle ${CUT} cx="40" cy="42" r="6"/><circle ${CUT} cx="60" cy="42" r="6"/><circle ${F} cx="40" cy="43" r="2.6"/><circle ${F} cx="60" cy="43" r="2.6"/>`,
    angler: () => `<path ${F} d="M10 60 Q20 30 54 30 Q86 34 88 60 Q86 88 54 90 Q20 90 10 60 Z"/><path ${CUT} d="M22 64 L28 76 L34 66 L40 80 L46 66 L52 80 L58 66 L64 78 L70 64 Z"/>` +
      `<circle ${CUT} cx="64" cy="48" r="6"/><circle ${F} cx="65" cy="48" r="2.5"/><path ${line(4)} d="M50 32 Q46 10 26 12"/><circle ${F} cx="24" cy="13" r="7"/>`,
    // голова акулы в три четверти, задрана вверх: острая морда и гладкие жаберные щели, злой глаз, широкая пасть с крупными клыками
    shark: () => {
      // зубы вдоль кривой (x0,y0)-(cx,cy)-(x1,y1), остриём по вертикали (dir = 1 вниз, -1 вверх); ближние (у морды) крупнее
      const row = (x0, y0, cx, cy, x1, y1, n, len, dir) => Array.from({ length: n }, (_, i) => {
        const at = t => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1];
        const [ax, ay] = at(i / n), [bx, by] = at((i + 1) / n), [mx, my] = at((i + 0.5) / n), k = 1.22 - 0.55 * (i + 0.5) / n;
        return `M${ax.toFixed(1)} ${ay.toFixed(1)} L${bx.toFixed(1)} ${by.toFixed(1)} L${mx.toFixed(1)} ${(my + dir * len * k).toFixed(1)} Z`;
      }).join(' ');
      return `<g transform="rotate(20 50 50) translate(50 52) scale(0.9) translate(-50 -50)"><path ${F} d="M0 38 Q20 18 48 17 L58 0 L68 20 Q92 26 98 50 L98 82 Q80 96 56 94 L42 100 L44 90 Q24 88 13 76 Q6 62 0 38 Z"/>` +
        `<path ${CUT} d="M9 47 Q38 38 74 54 Q70 86 40 88 Q14 82 9 47 Z"/>` +
        `<path ${F} d="${row(9, 47, 38, 38, 74, 54, 7, 11, 1)} ${row(17, 77, 44, 96, 72, 62, 6, 10, -1)}"/>` +
        `<path ${CUT} d="M38 28 Q52 22 62 30 Q50 40 38 28 Z"/><circle ${F} cx="50" cy="29" r="3.4"/>` +
        `<path ${CUT} d="M10 27 Q17 24 23 28 Q15 32 10 27 Z"/><circle ${F} cx="16" cy="27.5" r="1.6"/><path ${cutLine(2.5)} d="M6 36 L12 35"/>` +
        `<path ${cutLine(3.5)} d="M78 46 Q74 60 78 74 M86 44 Q82 60 86 76 M94 48 Q90 62 94 78"/></g>`;
    },
    oyster: () => `<path ${F} d="M10 60 Q14 22 50 18 Q86 22 90 60 Z"/><path ${cutLine(3)} d="M20 56 Q26 36 34 30 M34 56 Q38 34 44 26 M50 56 L50 22 M66 56 Q62 34 56 26 M80 56 Q74 36 66 30"/>` +
      `<path ${F} d="M10 64 Q50 98 90 64 Z"/><circle ${CUT} cx="50" cy="66" r="12"/><circle ${F} cx="50" cy="66" r="8"/>`,
    // Галларцы
    explorer: () => `<path ${F} d="M14 54 L70 22 L78 36 L22 68 Z"/><path ${F} d="M70 18 L86 10 L94 26 L78 34 Z"/><path ${line(5)} d="M46 50 L30 92 M46 50 L62 92 M46 50 L46 92"/>`,
    scientist: () => `<path ${F} d="M38 8 L62 8 L62 14 L58 14 L58 40 L84 84 Q88 94 76 94 L24 94 Q12 94 16 84 L42 40 L42 14 L38 14 Z"/><path ${CUT} d="M30 72 L70 72 L78 86 L22 86 Z"/><circle ${F} cx="44" cy="80" r="3"/><circle ${F} cx="58" cy="78" r="2"/>`,
    hamster: () => `<circle ${F} cx="26" cy="28" r="12"/><circle ${F} cx="74" cy="28" r="12"/><ellipse ${F} cx="50" cy="58" rx="34" ry="32"/><circle ${CUT} cx="26" cy="28" r="5"/><circle ${CUT} cx="74" cy="28" r="5"/>` +
      `<circle ${CUT} cx="38" cy="52" r="5"/><circle ${CUT} cx="62" cy="52" r="5"/><ellipse ${CUT} cx="50" cy="66" rx="5" ry="3.5"/><path ${cutLine(3)} d="M50 70 L50 76 M44 78 Q50 82 56 78"/>`,
    container: () => `<ellipse ${F} cx="50" cy="60" rx="44" ry="14"/><path ${F} d="M28 56 Q30 26 50 24 Q70 26 72 56 Z"/><path ${CUT} d="M36 52 Q38 34 50 32 Q62 34 64 52 Z"/>` +
      `<circle ${CUT} cx="24" cy="62" r="3.5"/><circle ${CUT} cx="50" cy="66" r="3.5"/><circle ${CUT} cx="76" cy="62" r="3.5"/><path ${line(4)} d="M36 76 L28 92 M64 76 L72 92"/>`,
    observer: () => `<path ${F} d="M6 52 Q50 4 94 52 Q50 100 6 52 Z"/><circle ${CUT} cx="50" cy="52" r="20"/><circle ${F} cx="50" cy="52" r="11"/><circle ${CUT} cx="45" cy="47" r="3.5"/>`,
    // Архонт: блокнот с клеткой, где он стоит (e4); на жетонах вне доски — «?»
    archon: ctx => `<path ${F} d="M18 10 L74 10 Q82 10 82 18 L82 90 L26 90 Q18 90 18 82 Z"/><rect ${CUT} x="26" y="18" width="48" height="64" rx="3"/>` +
      `<path ${line(2)} d="M30 70 L70 70 M30 76 L60 76"/><text x="50" y="58" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="30" ${F}>${ctx && ctx.cell || '?'}</text>`,
    gking: () => `<circle ${F} cx="50" cy="52" r="42"/><circle ${CUT} cx="50" cy="52" r="34"/>` +
      [...Array(12)].map((_, i) => { const a = i * Math.PI / 6, r1 = i % 3 ? 29 : 26; return `<path ${line(i % 3 ? 2.5 : 4)} d="M${50 + Math.sin(a) * r1} ${52 - Math.cos(a) * r1} L${50 + Math.sin(a) * 32} ${52 - Math.cos(a) * 32}"/>`; }).join('') +
      `<path ${line(5)} d="M50 52 L50 30 M50 52 L64 60"/><circle ${F} cx="50" cy="52" r="4"/><rect ${F} x="44" y="2" width="12" height="8" rx="2"/>`,
  };
  I.oyster_ill = I.oyster;
  FC.ICON2D = (type, ctx) => I[type] ? I[type](ctx) : null;
  // значок жетона фигуры — общий для 2D-доски, 2D-карты и значков над фигурами в 3D:
  // svg — силуэт (у механизмов, кроме Королевского, — нет), glyph — запасной символ; cell — клетка (для Архонта)
  FC.TOKEN_ICON = (p, def, cell) => ({
    svg: !def.mech || p.type === 'royal_mech' ? FC.ICON2D(p.type, cell ? { cell } : null) : null,
    glyph: def.mech ? FC.GLYPH[def.cls] : def.glyph || FC.GLYPH[def.cls],
  });
})((typeof window !== 'undefined' ? window : globalThis).FC = (typeof window !== 'undefined' ? window : globalThis).FC || {});
