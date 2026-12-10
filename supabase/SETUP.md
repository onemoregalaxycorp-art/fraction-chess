# Рейтинговая игра — настройка сервера (Supabase)

Всё работает на бесплатном тарифе Supabase: аккаунты, база, живые обновления и серверная функция, которая проверяет каждый ход.

## 1. Проект
1. Откройте supabase.com, войдите через GitHub, нажмите **New project**.
2. Регион: **Central EU (Frankfurt)**. Пароль базы придумайте и сохраните у себя (в игре он не нужен).

## 2. База
**SQL Editor → New query** → вставьте весь файл `supabase/schema.sql` → **Run**.
Создаются таблицы профилей, очереди подбора и партий, права доступа и подбор соперника.

## 3. Вход по почте
- **Authentication → Sign In / Providers → Email** — должен быть включён (по умолчанию включён).
  «Confirm email» можно оставить: тогда после регистрации игроку придёт письмо со ссылкой.
- **Authentication → URL Configuration → Site URL**: `https://onemoregalaxycorp-art.github.io/fraction-chess/`

## 4. Серверная функция
**Edge Functions → Deploy a new function → Via Editor**:
- имя функции: `play`;
- удалите пример и вставьте весь файл `supabase/functions/play/index.ts`;
- **Deploy**.

(Или через Supabase CLI: `supabase functions deploy play`.)

## 5. Адрес и ключ в игру
**Project Settings → API**: скопируйте **Project URL** и ключ **anon public** и пришлите — они впишутся в `js/online-config.js`.
Ключ anon публичный, его можно присылать. Ключ **service_role** и пароль базы не присылайте никому.

## 6. Права администратора (страница аналитики)
Зайдите в игру, создайте аккаунт и выберите ник. Затем в **SQL Editor**:
```sql
update public.profiles set is_admin = true where nick = 'ВАШ_НИК';
```
Аналитика: `https://onemoregalaxycorp-art.github.io/fraction-chess/admin.html`

## Когда меняются правила игры
Сервер проверяет ходы своей копией движка. После любого изменения правил (движок, фракции):
1. `powershell -ExecutionPolicy Bypass -File tools\build-server.ps1`
2. заново выложить `supabase/functions/play/index.ts` (шаг 4);
3. обновить сайт (`build-web.ps1`, push).

Пока сервер и сайт на разных версиях правил, подбор отвечает «обновите страницу»: партии со старыми и новыми правилами не смешиваются.
В аналитике можно выбрать версию правил и сравнить баланс до и после обновления.
