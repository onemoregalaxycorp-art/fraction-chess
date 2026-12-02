# Библиотека частей: портреты говорящих персонажей — Fraction Chess

Собрана по `LIBRARY_GUIDE_fantasy_chess.md`, раздел «Фэнтези-персонажи». Стиль — в `STYLE_PROMPT.md` (блок `[STYLE]` подставляется в начало каждого рецепта).
**Статус: черновик.** Стиль — как у 3D-моделей игры, палитры утверждены пользователем 23.11.2026. Ничего не сгенерировано; перед каждой генерацией — описание, цена и «да» пользователя.

Все народы, расы и детали — свои, из общих мотивов фольклора и истории, без чужих франшиз. Шахматный признак фигуры (корона ферзя, корона короля) остаётся и на портрете — так персонажа узнают в игре.

---

## 1. Разделы (код · русское название · фраза для генератора)

### Н — телосложение
| Код | Русское | Фраза |
|---|---|---|
| Н1 | стройная, статная | `tall slender build, upright regal posture` |
| Н2 | крепкий, коренастый | `short stocky build, very broad shoulders` |
| Н3 | огромный, мускулистый | `huge broad muscular build` |
| Н4 | иссохший, скелет | `gaunt skeletal build` |
| Н5 | тучный, массивный | `massive heavy build with a thick neck` |
| Н6 | бесформенный, не человеческий | `shapeless otherworldly body, not human` |

### Л — лицо
| Код | Русское | Фраза |
|---|---|---|
| Л1 | строгое, благородное | `stern noble face, calm confident eyes` |
| Л2 | надменное, острые черты | `sharp angular face with high cheekbones, cold haughty look` |
| Л3 | обветренное, со шрамами | `weathered face with a scar across the cheek` |
| Л4 | ухмылка злодея | `wide wicked grin, glowing ember eyes` |
| Л5 | голый череп со светом в глазницах | `bare skull face with pale glowing eye sockets` |
| Л6 | клыки, тяжёлая челюсть | `heavy jaw with two large lower tusks, small fierce eyes` |
| Л7 | без лица, щупальца | `no face, a cluster of tentacles where the mouth should be, many small glowing eyes` |

### В — волосы, борода
| Код | Русское | Фраза |
|---|---|---|
| В1 | длинные, убранные | `long hair neatly tied back` |
| В2 | длинные прямые светлые | `long straight silver-blond hair` |
| В3 | заплетённая борода с кольцами | `long braided beard with metal rings` |
| В4 | ирокез, косички | `crude mohawk with small braids` |
| В5 | нет волос | `bald` |

### Уш — уши, рога
| Код | Русское | Фраза |
|---|---|---|
| Уш1 | человеческие | `human ears` |
| Уш2 | длинные острые | `long pointed ears` |
| Уш3 | большие изогнутые рога | `large curved black horns` |
| Уш4 | маленькие рваные уши | `small torn ears with metal rings` |

### Ш — головной убор (главный знак власти)
| Код | Русское | Фраза |
|---|---|---|
| Ш1 | корона ферзя: зубцы с шариками | `royal coronet with small pearls on the points` |
| Ш2 | тяжёлая корона короля с крестообразным навершием | `heavy king's crown with a small cross-shaped finial` |
| Ш3 | корона из рогов и пламени | `crown of horns with small flames between them` |
| Ш4 | обруч из листьев и тонкого серебра | `delicate circlet of silver leaves` |
| Ш5 | рогатый шлем из кости и железа | `crude helmet of iron and bone with horns` |
| Ш6 | шлем-корона с рунами | `iron crown-helmet with engraved runes` |
| Ш7 | потрескавшаяся корона на капюшоне | `cracked dark crown over a tattered hood` |
| Ш8 | ореол из парящих осколков | `halo of floating stone shards above the head` |

### Од — одежда
| Код | Русское | Фраза |
|---|---|---|
| Од1 | королевское платье с плащом | `royal gown with a heavy cape` |
| Од2 | рваная мантия с капюшоном | `tattered hooded robe` |
| Од3 | струящееся платье | `flowing layered gown` |
| Од4 | меховая накидка | `fur mantle` |
| Од5 | одежда из живой плоти | `garment of living flesh and membranes` |

### Бр — броня
| Код | Русское | Фраза |
|---|---|---|
| Бр1 | латные наплечники с гербом-львом | `polished plate pauldrons with a lion crest` |
| Бр2 | чёрная броня с прожилками лавы | `black armor with glowing lava cracks` |
| Бр3 | тяжёлая броня с гравировкой | `heavy steel armor with geometric engravings` |
| Бр4 | грубые пластины на ремнях | `crude scrap-metal plates on leather straps` |
| Бр5 | нет брони | `no armor` |

### Ор — оружие, предмет в руке
| Код | Русское | Фраза |
|---|---|---|
| Ор1 | скипетр | `golden scepter` |
| Ор2 | посох с черепом | `staff topped with a horned skull` |
| Ор3 | молот | `heavy war hammer resting on the shoulder` |
| Ор4 | огромный тесак | `huge rough cleaver` |
| Ор5 | лук из светлого дерева | `longbow of pale wood` |
| Ор6 | нет оружия | `empty hands` |

### Ак — аксессуары
| Код | Русское | Фраза |
|---|---|---|
| Ак1 | светящийся сосуд-филактерий на цепи | `small glowing soul jar on a chain` |
| Ак2 | пояс с инструментами и шестерёнками | `belt with tools and small brass gears` |
| Ак3 | ожерелье из клыков | `necklace of fangs` |
| Ак4 | брошь-лист | `leaf-shaped brooch` |
| Ак5 | цепи с печатями | `chains with wax seals` |
| Ак6 | парящие кольца из камня | `floating stone rings around the shoulders` |

### Ма — магия (только у персонажа, без фона)
| Код | Русское | Фраза |
|---|---|---|
| Ма1 | нет магии | `no magic effects` |
| Ма2 | бледный туман у ног и рук | `faint pale mist around the hands` |
| Ма3 | искры и угли | `small embers floating around` |
| Ма4 | искры от механизмов | `small sparks from brass gears` |
| Ма5 | парящие светящиеся листья | `a few glowing leaves floating around` |
| Ма6 | искажённый воздух, неправильные углы | `the air around it bends with impossible angles` |

### Поз — поза
| Код | Русское | Фраза |
|---|---|---|
| Поз1 | гордо, подбородок вверх | `standing proudly, chin raised` |
| Поз2 | спокойно, руки сложены | `calm, hands folded` |
| Поз3 | злорадный жест | `gloating, one hand raised with spread fingers` |
| Поз4 | яростный крик | `roaring with open mouth` |
| Поз5 | смотрит свысока | `looking down at the viewer` |
| Поз6 | нависает над зрителем | `looming over the viewer` |

### Мат — материалы
`polished steel` · `gold trim` · `black iron` · `worn leather` · `old bone` · `brass` · `pale silver` · `embroidered cloth` · `wet glossy flesh`

### Ран — ранг
Все говорящие — лидеры фракций, поэтому ранг «лидер»: сложный силуэт, плащ или крупный знак власти (корона, рога), 3–5 деталей.

---

### Мн — манера рисовки (описание жанров словами, без чужих картинок)
Чужой арт (карты Hearthstone и похожих игр) в библиотеку не копируется и генератору не даётся — только общие черты жанра словами. Названия игр в запросы генератору не пишем: только эти фразы.

| Код | Русское | Фраза для генератора |
|---|---|---|
| Мн1 | «карточная» живопись: стилизованная, сочная | `stylized digital painting for a fantasy card game, chunky exaggerated proportions (big hands, big shoulders, big headgear), thick confident painterly brushstrokes, warm saturated colors, strong warm key light and cool rim light, hand-painted texture, playful heroic mood` |
| Мн2 | то же, но мрачнее | `stylized painterly card game illustration, dark moody palette with glowing magical accents, dramatic contrast, painterly brushwork, exaggerated heroic proportions` |
| Мн3 | комикс: тушь и плоская заливка | `bold comic book style, thick black ink outlines, flat colors with hard cel shadows, dynamic pose` |
| Мн4 | мягкая цел-заливка (как сейчас, версия 4) | `clean ink line art with painterly cel shading, flat color areas with soft gradients and crisp highlights` |
| Мн5 | сказочная акварель | `storybook watercolor illustration, soft washes, visible paper texture, delicate ink lines` |
| Мн6 | аниме-стиль | `anime style character art, clean lineart, cel shading, large expressive eyes` |
| Мн7 | гравюра / тёмное фэнтези | `dark fantasy ink engraving style, fine hatching, limited palette with one accent color` |
| Мн8 | плоский вектор | `flat vector illustration, simple geometric shapes, no outlines, minimal shading` |

**Черты жанра «карточная живопись» (Мн1–Мн2), из которых она складывается:**
- **Пропорции:** утрированные — крупные кисти рук, плечи, наплечники и головные уборы; маленькая талия; силуэт читается в маленькой иконке.
- **Мазок:** видимые широкие живописные мазки, края мягкие, но формы собранные; текстуры прорисованы кистью, а не фотографией.
- **Цвет:** насыщенный и тёплый, яркие акценты магии и камней; тени цветные (фиолетовые, синие), не серые.
- **Свет:** тёплый основной свет сверху-спереди и холодный контровой по краю силуэта; свечение магии подсвечивает лицо.
- **Характер:** выразительная мимика, немного карикатурности и юмора, герой в момент действия или эффектной позы.
- **Детализация:** главное — лицо, руки и знак власти прорисованы подробно; второстепенное (низ одежды, фон) — обобщённо.

### Мн9 — ОСНОВНАЯ манера проекта (по референсам пользователя, 24.11.2026)
Пользователь прислал 6 картинок — официальный арт карточной игры. Это чужой арт: картинки не сохраняются и генератору не передаются. Ниже только черты манеры, описанные словами; персонажей, расы и гербы с картинок не берём. По этой манере рисуются **все** портреты. Генератор то и дело уходит в свою рисовку, поэтому перед каждой генерацией сверяемся со списком ниже.

**Фраза для генератора (блок STYLE):**
`Hand-painted stylized fantasy card-game illustration, traditional-looking digital painting with visible soft brushstrokes in hair, fur, cloth and skin, matte painted surfaces, metal painted with a few bold highlights (not chrome, not glossy plastic), soft lost edges on secondary forms and crisp edges only on the main silhouette, simplified large shapes, appealing stylized anatomy. NOT a 3D render, NOT glossy, NOT plastic, NOT realistic, NOT gritty, NOT a cartoon. Saturated two-tone colored ambient light (warm vs cool), bright rim light along the silhouette, colored shadows (violet, teal, magenta), never black; bright mid-tones.`

**Чем референсы отличаются от того, что генератор делает сам:**
| Генератор сам по себе | В референсах |
|---|---|
| глянцевый «пластиковый» металл, как в 3D-игре | матовый металл, нарисованный кистью: 2–3 мазка блика, а не зеркало |
| все края одинаково резкие | резкий только главный силуэт, второстепенное растворяется мягко |
| много мелких одинаковых деталей (заклёпки, шестерёнки повсюду) | детали только там, куда смотрят: лицо, руки, главный предмет |
| грязная фактура или, наоборот, гладкий пластик | видимые мягкие мазки в волосах, мехе и ткани |
| тени тёмные, бурые | тени цветные и светлые, фигура залита цветным светом |
| вещи «из магазина» (современные гаечные ключи) | вещи выдуманного средневекового мира, нарисованные правдоподобно |

**Проверка результата:** металл матовый? мазки видны? тени цветные? детали только на главном? нет ли современных предметов? Если хоть один пункт не так — сказать пользователю и предложить правку.

**Как выбрать:** пользователь называет код (или присылает свой пример), фраза манеры подставляется в блок STYLE вместо первых двух строк; композиция (по пояс, прозрачный фон, величие) остаётся.

## 2. Темы (фракции): цвета и детали

| Фракция | Цвета | Детали |
|---|---|---|
| Люди | сталь, золото, сапфир | `polished steel`, `gold trim`, `sapphire gems and sapphire blue glow`, `lion crest` |
| Демоны (по моделям) | тёмно-багровый, чёрный, лава | `lava cracks`, `horns`, `embers`, `spiked shoulders` |
| Нежить (по моделям) | серо-зелёный камень, ядовито-зелёный, фиолетовый | `carved grey-green stone`, `toxic green glow`, `violet accents`, `soul jar` |
| Орки | зелёный, красный, слоновая кость | `green skin`, `blood red war paint and cloth`, `ivory tusks and bone trophies`, `scrap-metal plates` |
| Дварфы | медь, рубин | `copper armor and gears`, `ruby gems with red glow`, `braided beard with copper rings`, `runes` |
| Эльфы | серебро, изумруд | `silver leaf circlet`, `emerald gems with green glow`, `long ears`, `flowing gown` |
| Хтонь | обсидиан, фиолетовый, драгоценный камень | `black obsidian shards`, `violet glow`, `glowing amethyst gemstones`, `tentacles`, `many eyes` |

---

## 3. Правила сборки
- **1 главный элемент силуэта** (корона, рога, капюшон, огромное оружие) + **3–5 деталей**.
- **Признак шахматной фигуры:** ферзи — корона с зубцами (Ш1 или её вариант фракции), короли — корона с крестообразным навершием (Ш2 или Ш6).
- **Характер — в лице и позе** (из `js/characters.js`): злодей ухмыляется, Лич спокоен, Вождь орды орёт, Королева эльфов смотрит свысока.
- **Цвет фракции** — в контровом свете и свечении фона; так 7 портретов различаются даже по пятну цвета.

---

## 4. Рецепты — версия 3, величественные, по пояс (23.11.2026)

Шаблон: `[STYLE]` (актуальная версия из `STYLE_PROMPT.md`, сейчас 4 — 2D-арт) + блок CHARACTER. Главный знак власти + 4–6 деталей; руки и пояс видны внизу картинки.

### Ферзь людей (`queen`)
```
CHARACTER: the human Queen, a proud warrior monarch. Calm confident face, slight encouraging smile, hair in an elegant braided crown.
Crown: tall ornate golden coronet with sapphire gems on every point.
Body: steel breastplate with golden engraved lion crest, steel pauldrons with gold trim, long sapphire blue royal cape with a white fur collar, golden belt with a sapphire buckle.
Hands: one hand resting on the pommel of a sword, the other holding a golden scepter with a sapphire.
Colors: polished steel, gold, sapphire blue.
```

### Король демонов (`demon_king`)
```
CHARACTER: the Demon King, an old scheming villain on a throne of fire. Wide wicked grin, glowing orange eyes, sharp goatee.
Crown: two huge curved black horns with a jagged black iron crown and small flames between them.
Body: massive black spiked armor with glowing lava cracks, crimson royal mantle with a high spiked collar, chains with glowing seals across the chest, heavy black belt with a skull buckle.
Hands: one clawed hand raised in a gloating gesture with flame on the fingertips.
Colors: dark crimson skin, black iron, glowing lava orange.
```

### Лич (`lich`)
```
CHARACTER: the Lich, an ancient skeleton sorcerer-king, calm and serene. Skull face with glowing green eye lights.
Crown: tall cracked black crown with green gems over a deep dark hood.
Body: layered dark robe with violet lining and pale green embroidered runes, bone shoulder plates with small skulls, a glowing green soul jar on a chain on the chest, belt of bones.
Hands: bony hands folded on a tall staff topped with a horned skull.
Colors: grey-green stone, black, toxic green glow, violet.
```

### Вождь орды (`chief`)
```
CHARACTER: the Warlord of the green horde, a mighty brute king. Green skin, huge jaw with two big ivory tusks, small fierce eyes, roaring open mouth.
Crown: horned iron helmet crowned with ivory bone spikes.
Body: massive scrap-metal shoulder plates with blood red paint, ivory fang necklace, red war paint stripes, fur mantle, thick leather belt with a big iron buckle.
Hands: one fist raised, the other holding a huge rough cleaver.
Colors: green skin, blood red, ivory.
```

### Король дварфов (`dw_king`)
```
CHARACTER: the King of the mountain clans, master engineer. Proud stern face, big nose, bushy eyebrows.
Crown: copper crown-helmet with runes and one big glowing ruby.
Body: very long braided copper-red beard with copper rings over the chest, heavy copper armor with engraved runes and small gears, ruby gems on the pauldrons, short dark red cape, wide belt with a gear-shaped buckle.
Hands: both hands resting on a big copper war hammer.
Colors: copper, ruby red.
```

### Королева эльфов (`elf_queen`)
```
CHARACTER: the Queen of the forest folk, haughty and graceful. Sharp elegant face, cold proud look, one eyebrow raised, long pointed ears.
Crown: tall silver crown of leaves and branches with emerald gems.
Body: long straight silver hair, high silver collar, flowing silver-white gown with emerald leaf embroidery, silver shoulder pieces shaped like leaves, emerald pendant, silver belt.
Hands: one elegant hand raised gracefully, a slim silver longbow behind the shoulder.
Colors: silver, emerald green.
```

### ТХ'Зсал (`tx`)
```
CHARACTER: TX'Zsal, an ancient cosmic god-king, ruler of the aberrations. No mouth, short tentacles instead of a chin, three glowing violet eyes.
Crown: halo crown of floating black obsidian shards with glowing amethyst gems.
Body: robe of smooth dark living flesh with violet glowing veins, obsidian shoulder spikes, amethyst crystals growing on the chest, tentacles coiling at the waist.
Hands: long thin hands with spread fingers, a small violet energy orb between them.
Colors: black obsidian, violet, glowing amethyst.
```

### Великий механизм (`great_mech`)
```
CHARACTER: the Great Mechanism, a colossal clockwork king. Round copper face plate with one big glowing ruby lens.
Crown: crown of copper gears.
Body: copper chest plate with big turning gears and pipes, ruby lights, steam vents on the shoulders.
Hands: massive copper hands.
Colors: copper, ruby red.
```

## 4а. Рецепты — версия 2, простые (история, не используются)

Шаблон: `[STYLE]` (версия 2 из `STYLE_PROMPT.md`) + блок CHARACTER. В каждом — **главный элемент силуэта + 3 детали**, не больше.

### Ферзь людей (`queen`)
```
CHARACTER: the human Queen. Calm confident face, slight encouraging smile, hair tied back.
Main shape: tall golden coronet with small points. Details: steel shoulder plates, sapphire blue cape, one sapphire gem on the chest.
Colors: polished steel, gold, sapphire blue.
```

### Король демонов (`demon_king`)
```
CHARACTER: the Demon King, an old cartoon villain. Wide wicked grin, glowing orange eyes, bald head.
Main shape: two big curved black horns with a small flame crown between them. Details: black spiked shoulder plates with glowing lava cracks, high dark collar.
Colors: dark crimson skin, black, glowing lava orange.
```

### Лич (`lich`)
```
CHARACTER: the Lich, a calm skeleton sorcerer. Simple skull face, small glowing green eye lights, serene look.
Main shape: deep dark hood with a small cracked crown on top. Details: tattered dark robe, a small glowing green soul jar on a chain.
Colors: grey-green stone, black, toxic green glow, a touch of violet.
```

### Вождь орды (`chief`)
```
CHARACTER: the Warlord of the green horde. Green skin, big jaw with two ivory tusks, small fierce eyes, roaring open mouth.
Main shape: horned iron helmet. Details: crude red war paint stripe across the face, ivory fang necklace, rough metal shoulder plate.
Colors: green skin, blood red, ivory.
```

### Король дварфов (`dw_king`)
```
CHARACTER: the King of the mountain clans. Proud stern face, big nose, bushy eyebrows.
Main shape: long braided copper-red beard with copper rings. Details: copper crown-helmet with one big ruby, copper shoulder plates with small gears.
Colors: copper, ruby red.
```

### Королева эльфов (`elf_queen`)
```
CHARACTER: the Queen of the forest folk. Sharp elegant face, cold haughty look, one eyebrow raised, long pointed ears.
Main shape: tall silver leaf circlet. Details: long straight silver hair, high silver collar, one emerald gem on the forehead.
Colors: silver, emerald green.
```

### ТХ'Зсал (`tx`)
```
CHARACTER: TX'Zsal, an ancient cosmic being, ruler of the aberrations. No mouth, short tentacles instead of a chin, three glowing violet eyes.
Main shape: halo crown of floating black obsidian shards with amethyst gems. Details: smooth dark body, a few small glowing amethyst crystals on the shoulders.
Colors: black obsidian, violet, glowing amethyst.
```

### Великий механизм (`great_mech`)
```
CHARACTER: the Great Mechanism, a clockwork construct. Round copper face plate with one big glowing ruby lens.
Main shape: crown of copper gears. Details: copper shoulder plates, a few visible gears.
Colors: copper, ruby red.
```

## 4б. Рецепты — версия 1, подробные (история, не используются)

Шаблон: `[STYLE]` из `STYLE_PROMPT.md` + блок CHARACTER.

### Ферзь людей (`queen`) — стойкая, уверенная, подбадривает
```
CHARACTER: the Queen of the human kingdom, faction leader, rank: leader.
Build: tall slender build, upright regal posture. Face: stern noble face, calm confident eyes, a slight encouraging smile. Hair: long hair neatly tied back. Ears: human ears. Head: royal coronet with small pearls on the points.
Clothes: royal gown with a heavy sapphire blue cape. Armor: polished plate pauldrons with a lion crest. Weapon: golden scepter. Accessories: none. Magic: no magic effects.
Pose: standing proudly, chin raised. Materials: polished steel, gold trim, embroidered cloth. Colors: polished steel, gold, sapphire blue glow. Rim light color: sapphire blue.
```

### Король демонов (`demon_king`) — старый злодей, глумится
```
CHARACTER: the Demon King, ruler of a fiery underworld, rank: leader.
Build: massive heavy build with a thick neck. Face: wide wicked grin, glowing ember eyes. Hair: bald. Horns: large curved black horns. Head: crown of horns with small flames between them.
Clothes: dark cape with a high spiked collar. Armor: black armor with glowing lava cracks. Weapon: empty hands. Accessories: chains with wax seals. Magic: small embers floating around.
Pose: gloating, one hand raised with spread fingers. Materials: black iron, gold trim. Colors: dark crimson, black, glowing lava orange. Rim light color: red-orange.
```

### Лич (`lich`) — тихий, спокойный, всё по плану
```
CHARACTER: the Lich, an ancient undead sorcerer, rank: leader.
Build: gaunt skeletal build. Face: bare skull face with pale glowing eye sockets, serene expression. Hair: none. Head: cracked dark crown over a tattered hood.
Clothes: tattered hooded robe, black with pale green embroidery. Armor: no armor. Weapon: staff topped with a horned skull. Accessories: small glowing soul jar on a chain. Magic: faint pale mist around the hands.
Pose: calm, hands folded on the staff. Materials: old bone, worn cloth, pale silver. Colors: grey-green stone, toxic green glow, violet accents. Rim light color: toxic green.
```

### Вождь орды (`chief`) — коротко, шепеляво, орёт
```
CHARACTER: the Warlord of the green horde, rank: leader.
Build: huge broad muscular build. Face: heavy jaw with two large lower tusks, small fierce eyes, war paint stripes. Hair: crude mohawk with small braids. Ears: small torn ears with metal rings. Head: crude helmet of iron and bone with horns.
Skin: green. Clothes: fur mantle. Armor: crude scrap-metal plates on leather straps. Weapon: huge rough cleaver. Accessories: necklace of fangs. Magic: no magic effects.
Pose: roaring with open mouth. Materials: worn leather, black iron, old bone. Colors: green skin, blood red, ivory. Rim light color: red.
```

### Король дварфов (`dw_king`) — стойкий, гордый мастер
```
CHARACTER: the King of the mountain clans, master engineer, rank: leader.
Build: short stocky build, very broad shoulders. Face: weathered face, proud stern look, bushy eyebrows. Hair: long braided beard with metal rings. Ears: human ears. Head: iron crown-helmet with engraved runes and a small cross-shaped finial.
Clothes: heavy cloak with a fur collar. Armor: heavy copper armor with geometric engravings and ruby gems. Weapon: heavy war hammer resting on the shoulder. Accessories: belt with tools and small copper gears. Magic: small sparks from copper gears.
Pose: standing proudly, chin raised. Materials: polished copper, worn leather. Colors: copper, ruby red glow. Rim light color: ruby red.
```

### Королева эльфов (`elf_queen`) — высокомерная, изящная
```
CHARACTER: the Queen of the forest folk, rank: leader.
Build: tall slender build, upright regal posture. Face: sharp angular face with high cheekbones, cold haughty look, one eyebrow slightly raised. Hair: long straight silver-blond hair. Ears: long pointed ears. Head: delicate circlet of silver leaves with a small cross-shaped leaf on top.
Clothes: flowing layered gown, silver and emerald, with emerald gems. Armor: no armor. Weapon: longbow of pale wood held behind the shoulder. Accessories: leaf-shaped brooch. Magic: a few glowing leaves floating around.
Pose: looking down at the viewer. Materials: pale silver, embroidered cloth, pale wood. Colors: silver, emerald green glow. Rim light color: emerald green.
```

### ТХ'Зсал (`tx`) — древнее существо, «низшие создания»
```
CHARACTER: TX'Zsal, an ancient cosmic being from beyond the stars, ruler of the aberrations, rank: leader.
Build: shapeless otherworldly body, not human. Face: no face, a cluster of tentacles where the mouth should be, many small glowing eyes. Head: halo of floating stone shards above the head.
Clothes: garment of living flesh and membranes. Armor: no armor. Weapon: empty tentacles. Accessories: floating stone rings around the shoulders. Magic: the air around it bends with impossible angles.
Pose: looming over the viewer. Materials: black obsidian shards, wet glossy flesh. Colors: black obsidian, violet, glowing amethyst gemstones. Rim light color: violet.
Must read as a frightening ancient being, but still as a ruler (the halo of shards works as its crown).
```

### (Дополнительно) Великий механизм (`great_mech`) — говорит «42»
```
CHARACTER: the Great Mechanism, a colossal clockwork construct of the mountain clans.
Face: a round brass face plate with one large glowing lens in the center. Head: crown of gears.
Body: brass and steel plates, visible turning gears, small puffs of steam.
Pose: front view, perfectly still. Materials: copper, polished steel. Colors: copper, ruby red glow. Rim light color: ruby red.
```

---

## 5. План пробы (после утверждения стиля и цены)
1. **Проба 3:** Лич в стиле версии 3 (по пояс, с деталями, величественный), 2:3, прозрачный фон — сравнить с пробами 1 и 2 и проверить сильный «выход» из круга.
2. **После пробы:** показать картинки, записать выводы в `STYLE_PROMPT.md` и поправить фразы, которые генератор понял не так.
3. **Остальные 5 (+ Великий механизм):** по одному, каждый раз с ценой и «да».

## Выводы из проб
_(пока проб не было)_
