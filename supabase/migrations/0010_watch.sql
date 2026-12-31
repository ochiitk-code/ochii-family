-- みたいリスト：家族で見たい映画・ドラマ
create table if not exists watch_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  kind text not null default 'movie' check (kind in ('movie', 'drama', 'anime', 'other')),
  where_text text check (char_length(where_text) <= 60),
  memo text check (char_length(memo) <= 200),
  created_by smallint not null references members(id),
  status text not null default 'want' check (status in ('want', 'seen')),
  tmdb_type text check (tmdb_type in ('movie', 'tv')),
  tmdb_id int,
  poster_path text,
  year text,
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists watch_items_status_idx on watch_items (status);

create table if not exists watch_likes (
  item_id uuid not null references watch_items(id) on delete cascade,
  member_id smallint not null references members(id),
  created_at timestamptz not null default now(),
  primary key (item_id, member_id)
);

create table if not exists watch_reviews (
  item_id uuid not null references watch_items(id) on delete cascade,
  member_id smallint not null references members(id),
  stars smallint not null check (stars between 1 and 5),
  comment text check (char_length(comment) <= 100),
  updated_at timestamptz not null default now(),
  primary key (item_id, member_id)
);

alter table family_settings add column if not exists points_watch int not null default 3;

alter table point_logs drop constraint if exists point_logs_kind_check;
alter table point_logs add constraint point_logs_kind_check
  check (kind in ('todo', 'shopping', 'wanted', 'quote', 'reward', 'manual', 'meal', 'quiz', 'watch'));

alter table watch_items enable row level security;
alter table watch_likes enable row level security;
alter table watch_reviews enable row level security;
grant all on watch_items, watch_likes, watch_reviews to service_role;
