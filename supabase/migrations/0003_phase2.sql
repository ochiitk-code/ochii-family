-- Phase 2：献立・AI相談・夕食当てクイズ

-- 献立（1日×朝昼夕）
create table meals (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  slot text not null check (slot in ('breakfast', 'lunch', 'dinner')),
  title text not null,                       -- 主な料理
  sides text,                                -- 副菜・汁物など
  ingredients jsonb not null default '[]',   -- [{name, amount}]
  memo text,
  created_by smallint not null references members(id),
  wanted_food_id uuid references wanted_foods(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (date, slot)
);
create index on meals (date);

-- 夕食当てクイズ（1日1問）
create table meal_quizzes (
  date date primary key,
  meal_id uuid not null references meals(id) on delete cascade,
  choices text[] not null,
  correct smallint not null,
  knower_ids smallint[] not null default '{}',  -- 夕食を登録・修正した人（答えを知っているので不参加）
  settled boolean not null default false,
  created_at timestamptz not null default now()
);

create table meal_quiz_answers (
  quiz_date date not null references meal_quizzes(date) on delete cascade,
  member_id smallint not null references members(id),
  choice smallint not null,
  created_at timestamptz not null default now(),
  primary key (quiz_date, member_id)
);

-- AIの利用回数（家族全体の1日の上限管理）
create table ai_usage (
  id bigserial primary key,
  date date not null,
  member_id smallint references members(id),
  kind text not null check (kind in ('ask', 'quiz', 'ingredients')),
  created_at timestamptz not null default now()
);
create index on ai_usage (date);

-- 設定の追加
alter table family_settings add column points_quiz int not null default 5;
alter table family_settings add column points_meal int not null default 5;
alter table family_settings add column ai_daily_limit int not null default 30;

-- ポイントの種類を追加
alter table point_logs drop constraint point_logs_kind_check;
alter table point_logs add constraint point_logs_kind_check
  check (kind in ('todo', 'shopping', 'wanted', 'quote', 'reward', 'manual', 'meal', 'quiz'));

alter table meals enable row level security;
alter table meal_quizzes enable row level security;
alter table meal_quiz_answers enable row level security;
alter table ai_usage enable row level security;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
