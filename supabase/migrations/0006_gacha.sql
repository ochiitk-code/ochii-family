-- ごはんガチャ：回した記録（1日の回数制限と、登録したかどうか）
create table gacha_spins (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  member_id smallint not null references members(id),
  title text not null,
  source text not null check (source in ('want', 'old', 'std')),
  wanted_food_id uuid references wanted_foods(id) on delete set null,
  note text,
  meal_id uuid references meals(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on gacha_spins (date);

alter table family_settings add column gacha_daily_limit int not null default 3;

alter table gacha_spins enable row level security;
grant all on gacha_spins to service_role;
