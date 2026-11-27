-- 落井家ファミリーアプリ Phase 1 テーブル定義
-- すべてのテーブルでRLSを有効にし、ポリシーは作らない。
-- アプリのサーバーだけが service_role キーで読み書きする（ブラウザから直接は触れない）。

create extension if not exists pgcrypto;

-- 家族メンバー
create table members (
  id smallint primary key,
  name text not null,
  short_name text not null,            -- アバターに出す1文字
  role text not null check (role in ('admin', 'member')),
  color text not null,                 -- メイン色（バー・ドット）
  color_bg text not null,              -- アバター背景
  color_fg text not null,              -- アバター文字
  sort smallint not null,
  notify_evening boolean not null default true
);

-- 家族の設定（1行だけ）
create table family_settings (
  id smallint primary key default 1 check (id = 1),
  passphrase_hash text,
  line_group_id text,
  points_request int not null default 10,  -- 家族から頼まれたToDo
  points_self int not null default 2,      -- 自分用ToDo
  points_shopping int not null default 15, -- 買い物担当（1日1回）
  points_wanted int not null default 5,    -- 食べたいものが叶った
  points_quote int not null default 5,     -- 家族の迷言の登録（週3件まで）
  updated_at timestamptz not null default now()
);

-- ログイン試行（5回失敗で15分ロック）
create table login_attempts (
  id bigserial primary key,
  ip text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index on login_attempts (ip, created_at desc);

-- アプリ独自の予定
create table events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  start_date date not null,
  start_time time,
  end_time time,
  all_day boolean not null default false,
  member_ids smallint[] not null default '{}',
  items text,                         -- 持ち物
  memo text,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly')),
  recurrence_until date,
  created_by smallint references members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on events (start_date);

-- ToDo
create table todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  assignee_id smallint not null references members(id),
  created_by smallint not null references members(id),
  due_date date,
  points int not null,
  status text not null default 'open' check (status in ('open', 'done')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on todos (assignee_id, status);

-- ポイント履歴（合計で残高を出す。ごほうび交換はマイナスで記録）
create table point_logs (
  id bigserial primary key,
  member_id smallint not null references members(id),
  points int not null,
  kind text not null check (kind in ('todo', 'shopping', 'wanted', 'quote', 'reward', 'manual')),
  reason text not null,
  ref_id text,
  created_at timestamptz not null default now()
);
create index on point_logs (member_id, created_at desc);

-- プッシュ通知の宛先（端末ごと）
create table push_subscriptions (
  id bigserial primary key,
  member_id smallint not null references members(id),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 通知の送信記録
create table notification_logs (
  id bigserial primary key,
  kind text not null check (kind in ('morning', 'evening', 'test')),
  ok boolean not null,
  detail text,
  line_count int not null default 0,
  sent_at timestamptz not null default now()
);

-- Google連携
create table google_accounts (
  id uuid primary key default gen_random_uuid(),
  member_id smallint not null references members(id),
  email text not null,
  refresh_token_enc text not null,     -- AES-GCMで暗号化して保存
  created_at timestamptz not null default now(),
  unique (member_id, email)
);

create table calendar_sources (
  id uuid primary key default gen_random_uuid(),
  google_account_id uuid not null references google_accounts(id) on delete cascade,
  calendar_id text not null,
  name text not null,
  member_ids smallint[] not null default '{}',
  enabled boolean not null default false,
  last_synced_at timestamptz,
  unique (google_account_id, calendar_id)
);

create table google_events (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references calendar_sources(id) on delete cascade,
  google_event_id text not null,
  ical_uid text,
  title text not null,
  all_day boolean not null,
  start_at timestamptz,                -- 時刻ありの予定
  end_at timestamptz,
  start_date date not null,            -- 日本時間の日付（終日・時刻ありとも）
  end_date date not null,
  location text,
  items text,                          -- アプリ側で追記する持ち物
  memo text,                           -- アプリ側で追記するメモ
  synced_at timestamptz not null default now(),
  unique (source_id, google_event_id)
);
create index on google_events (start_date);

-- 今日の一言
create table quotes (
  id bigserial primary key,
  body text not null,
  source text,
  kind text not null check (kind in ('meigen', 'kotowaza', 'meigen_fun', 'omoshiro', 'family')),
  created_by smallint references members(id),
  created_at timestamptz not null default now()
);

create table quote_history (
  date date primary key,
  quote_id bigint not null references quotes(id) on delete cascade
);

-- 買い物リスト
create table shopping_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  quantity text,
  memo text,
  store text not null default 'super' check (store in ('super', 'drug', 'other')),
  added_by smallint not null references members(id),
  assignee_id smallint references members(id),
  status text not null default 'open' check (status in ('open', 'bought')),
  bought_by smallint references members(id),
  bought_at timestamptz,
  created_at timestamptz not null default now()
);
create index on shopping_items (status);

-- 食べたいものリスト
create table wanted_foods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'home' check (kind in ('home', 'eatout', 'snack')),
  memo text,
  url text,
  created_by smallint not null references members(id),
  status text not null default 'wanted' check (status in ('wanted', 'eaten')),
  eaten_at timestamptz,
  created_at timestamptz not null default now()
);

create table wanted_food_likes (
  food_id uuid not null references wanted_foods(id) on delete cascade,
  member_id smallint not null references members(id),
  primary key (food_id, member_id)
);

-- RLS（ポリシーなし＝service_role以外は読み書き不可）
alter table members enable row level security;
alter table family_settings enable row level security;
alter table login_attempts enable row level security;
alter table events enable row level security;
alter table todos enable row level security;
alter table point_logs enable row level security;
alter table push_subscriptions enable row level security;
alter table notification_logs enable row level security;
alter table google_accounts enable row level security;
alter table calendar_sources enable row level security;
alter table google_events enable row level security;
alter table quotes enable row level security;
alter table quote_history enable row level security;
alter table shopping_items enable row level security;
alter table wanted_foods enable row level security;
alter table wanted_food_likes enable row level security;

-- 初期データ
insert into members (id, name, short_name, role, color, color_bg, color_fg, sort) values
  (1, '隆之', '隆', 'admin',  '#6B7280', '#F3F4F6', '#374151', 1),
  (2, '麻紀', '麻', 'admin',  '#DC2626', '#FEE2E2', '#991B1B', 2),
  (3, '優',   '優', 'member', '#EC4899', '#FCE7F3', '#9D174D', 3),
  (4, '陽',   '陽', 'member', '#16A34A', '#DCFCE7', '#166534', 4),
  (5, '翔',   '翔', 'member', '#1E3A8A', '#E0E7FF', '#1E3A8A', 5);

insert into family_settings (id) values (1);

-- アプリのサーバー（service_role）が読み書きできるようにする
-- （プロジェクト作成時に「新しいテーブルへのAPIアクセスを自動付与」がオフでも動くように明示）
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
