-- 献立（朝昼夕の登録）と夕食当てクイズの廃止にともない、
-- ガチャやAI相談で「これに決めた」料理だけを記録する（同じ料理が続かないようにするため）。
-- 献立・クイズの表とデータは消さずに残す。
create table if not exists decided_dishes (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  member_id smallint not null references members(id),
  title text not null,
  source text not null check (source in ('gacha', 'ask')),
  wanted_food_id uuid references wanted_foods(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists decided_dishes_date_idx on decided_dishes (date);

alter table decided_dishes enable row level security;
grant all on decided_dishes to service_role;
