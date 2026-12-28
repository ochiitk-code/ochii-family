-- ごはんガチャを家族全体で1日5回までに変更
update family_settings set gacha_daily_limit = 5, updated_at = now() where id = 1;
alter table family_settings alter column gacha_daily_limit set default 5;
