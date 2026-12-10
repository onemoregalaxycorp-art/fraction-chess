-- FRACTION CHESS — база рейтинговой игры (Supabase / PostgreSQL).
-- Выполнить один раз: Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Повторный запуск безопасен: таблицы и функции пересоздаются без потери данных («if not exists» / «or replace»).

-- ---------- профили игроков (аккаунт = пользователь Supabase Auth) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  nick        text unique not null check (char_length(nick) between 3 and 20),
  rating      double precision not null default 1500,
  rd          double precision not null default 350,     -- неуверенность рейтинга (Glicko-2)
  vol         double precision not null default 0.06,
  games       int not null default 0,
  wins        int not null default 0,
  losses      int not null default 0,
  draws       int not null default 0,
  is_admin    boolean not null default false,            -- доступ к странице аналитики
  banned      boolean not null default false,
  ban_reason  text,
  created_at  timestamptz not null default now()
);

-- ---------- очередь подбора соперника ----------
create table if not exists public.queue (
  user_id    uuid primary key references public.profiles on delete cascade,
  faction    text not null,
  rating     double precision not null,
  winrate    double precision not null,
  joined_at  timestamptz not null default now(),
  polled_at  timestamptz not null default now(),       -- игрок ещё ждёт (окно открыто); молчащие 15 с не подбираются
  match_id   uuid
);
alter table public.queue add column if not exists polled_at timestamptz not null default now();

-- ---------- партии ----------
create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  p0          uuid not null references public.profiles,   -- Белые
  p1          uuid not null references public.profiles,   -- Чёрные
  f0          text not null,
  f1          text not null,
  first       int  not null,                               -- кто ходит первым (бросок монеты)
  rules_v     text not null,                               -- версия правил (у обоих игроков и сервера одна)
  status      text not null default 'active',              -- active | finished
  moves       jsonb not null default '[]',                 -- все ходы с временем: [{t,src,sig,n,r,i,h,s,ms,at}]
  plies       int  not null default 0,
  turn_no     int  not null default 1,
  actor       int  not null default 0,                     -- чей сейчас ход (или выбор)
  clock0      int  not null,                               -- остаток времени, мс (без текущего хода)
  clock1      int  not null,
  turn_since  timestamptz not null,                        -- когда начался текущий ход
  seen0       timestamptz not null default now(),          -- последний сигнал «я на связи»
  seen1       timestamptz not null default now(),
  result      int,                                         -- 0 — победа Белых, 1 — Чёрных, -1 — ничья
  reason      text,
  rating0     jsonb,                                       -- рейтинг до/после: {before, after}
  rating1     jsonb,
  summary     jsonb,                                       -- разбор партии (FC.Ranked.analyze)
  flags       jsonb not null default '[]',                 -- подозрительные признаки для проверки
  created_at  timestamptz not null default now(),
  ended_at    timestamptz
);
create index if not exists matches_p0 on public.matches (p0, created_at desc);
create index if not exists matches_p1 on public.matches (p1, created_at desc);
create index if not exists matches_status on public.matches (status, created_at desc);

-- ---------- права: клиенты только читают; всё изменение — через серверную функцию (ключ service_role) ----------
alter table public.profiles enable row level security;
alter table public.queue    enable row level security;
alter table public.matches  enable row level security;
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "own match readable" on public.matches;
create policy "own match readable" on public.matches for select using (auth.uid() = p0 or auth.uid() = p1);
-- очередь клиентам не видна вовсе

-- живые обновления партии (ход соперника приходит сразу)
do $$ begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null; end $$;

-- ---------- подбор соперника ----------
-- окно рейтинга расширяется со временем ожидания: ±50, через 10 с ±100, ... через минуту — любой соперник.
-- Среди подходящих выбирается ближайший по рейтингу, при равенстве — по проценту побед.
create or replace function public.mm_try(me uuid, clock_ms int, grace_ms int, rules text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  q public.queue; o public.queue; win double precision; mid uuid; a public.queue; b public.queue;
begin
  select * into q from public.queue where user_id = me for update;
  if not found then return null; end if;
  if q.match_id is not null then return q.match_id; end if;
  win := case when now() - q.joined_at > interval '60 seconds' then 100000
              else 50 + 50 * floor(extract(epoch from now() - q.joined_at) / 10) end;
  select * into o from public.queue
    where user_id <> me and match_id is null and polled_at > now() - interval '15 seconds'
      and abs(rating - q.rating) <= greatest(win, case when now() - joined_at > interval '60 seconds' then 100000
                                                       else 50 + 50 * floor(extract(epoch from now() - joined_at) / 10) end)
    order by abs(rating - q.rating) + 200 * abs(winrate - q.winrate), joined_at
    limit 1 for update skip locked;
  if not found then return null; end if;
  -- цвет — случайно; кто ходит первым — бросок монеты
  if random() < 0.5 then a := q; b := o; else a := o; b := q; end if;
  insert into public.matches (p0, p1, f0, f1, first, rules_v, clock0, clock1, turn_since, actor)
    values (a.user_id, b.user_id, a.faction, b.faction, 0, rules, clock_ms, clock_ms, now() + make_interval(secs => grace_ms / 1000.0), 0)
    returning id into mid;
  update public.matches set first = (random() < 0.5)::int where id = mid;
  update public.matches set actor = first where id = mid;
  update public.queue set match_id = mid where user_id in (q.user_id, o.user_id);
  return mid;
end $$;
revoke all on function public.mm_try(uuid, int, int, text) from public, anon, authenticated;

-- ---------- сводки для аналитики (читает серверная функция для админов) ----------
create or replace view public.v_faction_stats as
  select f as faction, count(*) as games,
         sum(case when res = 1 then 1 else 0 end) as wins,
         sum(case when res = 0 then 1 else 0 end) as losses,
         sum(case when res = 0.5 then 1 else 0 end) as draws
  from (
    select f0 as f, case when result = 0 then 1 when result = 1 then 0 else 0.5 end as res from public.matches where status = 'finished'
    union all
    select f1, case when result = 1 then 1 when result = 0 then 0 else 0.5 end from public.matches where status = 'finished'
  ) t group by f;
revoke all on public.v_faction_stats from anon, authenticated;
