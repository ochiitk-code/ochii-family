-- 定時実行の設定（アプリをVercelに公開した後、SupabaseのSQL Editorで1回だけ実行する）
-- Supabaseの pg_cron（定時実行）と pg_net（HTTP呼び出し）を使い、アプリの通知処理を呼ぶ。
-- 時刻はUTCで指定する：日本時間 6:45 = UTC 21:45（前日）、20:00 = UTC 11:00

-- 1) 拡張機能を有効にする（Database > Extensions から有効にしてもよい）
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2) アプリのURLと合言葉（CRON_SECRET）を Vault に保存する
--    ★ 下の2つの値を自分のものに書き換えてから実行
select vault.create_secret('https://YOUR-APP.vercel.app', 'ochii_app_url');
select vault.create_secret('YOUR_CRON_SECRET', 'ochii_cron_secret');

-- 3) 呼び出し用の関数
create or replace function public.ochii_call(path text)
returns bigint
language sql
security definer
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'ochii_app_url') || path,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'ochii_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$;
revoke all on function public.ochii_call(text) from public, anon, authenticated;

-- 4) スケジュール登録
select cron.schedule('ochii-morning', '45 21 * * *', $$ select public.ochii_call('/api/cron/morning') $$);
select cron.schedule('ochii-evening', '0 11 * * *', $$ select public.ochii_call('/api/cron/evening') $$);
select cron.schedule('ochii-sync-google', '*/15 * * * *', $$ select public.ochii_call('/api/cron/sync-google') $$);

-- 確認：select * from cron.job;
-- 実行結果：select * from cron.job_run_details order by start_time desc limit 20;
-- 止めるとき：select cron.unschedule('ochii-morning');
