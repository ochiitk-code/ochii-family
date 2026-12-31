# おちいファミリー（落井家ファミリーアプリ）

家族5人の予定・ToDo・買い物・食べたいものを共有し、毎朝LINEに、毎晩スマホに知らせるWebアプリです。
ポイントとランキングで、家族みんなが楽しく参加できるようにしています。

## Phase 1 でできること

| 機能 | 内容 |
|---|---|
| ログイン | 家族の合言葉＋名前を選ぶ。5回間違えると15分ロック。ログインは端末に90日保持 |
| ホーム | 今日の一言・天気・今日の家族の予定・わたしのToDo・買い物の残り・今週のランキング |
| カレンダー | 週／月表示、メンバーで絞り込み。Googleカレンダーの予定とアプリ独自の予定をまとめて表示 |
| 予定の登録 | アプリ独自の予定（終日・時刻・対象メンバー・持ち物・メモ・毎日／毎週の繰り返し） |
| Googleカレンダー連携 | 各自が自分のGoogleアカウントを連携し、取り込むカレンダーと「だれの予定か」を選ぶ。15分ごとに同期（読み取りのみ）。Googleの予定にもアプリ側で持ち物・メモを追記できる |
| ToDo | 自分用・家族に頼むToDo。完了でポイント（頼まれた 10pt／自分用 2pt、管理者が変更可） |
| 買い物リスト | お店の種類ごと、買う人の割り当て、購入チェック（10秒ごとに家族の画面へ反映）、よく買う物から追加。担当分を買ったら +15pt（1日1回） |
| 食べたいものリスト | 家ごはん・外食・おやつ。「わたしも！」で人気順、叶ったら登録した人に +5pt |
| ポイント | 今週・今月のランキング、履歴、累計（Phase 3 のごほうび交換で使う予定） |
| 今日の一言 | 名言・ことわざ・おもしろ一言 366件を1年間重複なしで日替わり。家族の迷言を登録すると優先して登場（+5pt、週3件まで） |
| 朝の通知 6:45 | LINE家族グループへ：天気・今日の予定と持ち物・期限のToDo・買い物の件数・今週のトップ・今日の一言 |
| 夜の通知 20:00 | 各自のスマホへプッシュ通知：明日の予定と持ち物・未完了のToDo・今日のMVP |
| 設定 | 夜の通知、Google連携、家族の迷言。管理者（隆之・麻紀）は合言葉の変更、ポイント設定、朝の通知のプレビューとテスト送信 |

## Phase 2 でできること（ごはん）

| 機能 | 内容 |
|---|---|
| ごはんガチャ | ガチャを回すと、食べたいリスト（いいねが多いほど出やすい）・2週間以上食べていない料理・定番から1つ出る。家族で1日5回まで（管理者が変更可）。「これに決める」で食べたいリストの料理なら「食べた！」になり、頼んだ人に +5pt。材料はAIで出して買い物リストへ |
| 材料→買い物 | AIが5人分の材料を出し、チェックした物を買い物リストへ（すでにある物は除く） |
| AIに相談 | Gemini に献立を相談すると、食べたいものリスト・最近食べた料理をふまえて3案を提案。「これに決める」で食べたいリストの料理なら「食べた！」に。材料を買い物リストへ。家族全体で1日30回まで（管理者が変更可） |

AIに送るのは、料理名・食べたいもの・買い物リストの品名と「家族5人（大人2人、高校生・中学生・小学生）」という説明だけです。名前や予定は送りません。

## みたいリスト

家族で見たい映画・ドラマ・アニメのリスト。だれでも追加でき、ほかの人は「みたい！」で賛成（多い順に並ぶ）。見たら「みた！」で移し、1人ずつ★1〜5とひとこと感想。追加した作品をみんなで見たら、追加した人に +3pt（管理者が変更可）。
作品探し（ポスター・日本の配信サービス）は TMDB を使う。Vercel に `TMDB_TOKEN`（TMDB の「APIリードアクセストークン」）を設定すると使える。作品情報は TMDB、配信情報は JustWatch 提供と画面に表示している。

## しくみ

```
スマホ/PCのブラウザ ──▶ Vercel（Next.js アプリ）──▶ Supabase（データベース）
                                │   ▲
                                │   └── Supabase の定時実行（6:45 / 20:00 / 15分ごと）
                                ├──▶ LINE Messaging API（朝の家族グループ通知）
                                ├──▶ Web Push（夜の各自への通知）
                                ├──▶ Google Calendar API（予定の取り込み）
                                └──▶ Open-Meteo（小金井市の天気・APIキー不要）
```

- データベースはアプリのサーバーだけが読み書きします（全テーブルでRLSを有効にし、ブラウザからは直接触れません）。
- Googleの更新用トークンは暗号化（AES-256-GCM）して保存します。
- 定時実行は Supabase の pg_cron を使います（Vercel の無料プランの定時実行は1日1回までで、時刻も1時間の幅でずれるため）。

## 費用の目安

すべて無料プランの範囲で動く想定です。

- **LINE公式アカウント（コミュニケーションプラン）**：月200通まで無料。グループへの送信は「人数分」数えられるため、朝の通知（5人）で月 約155通。テスト送信も1回5通です。
- Vercel Hobby、Supabase Free、Open-Meteo：無料
- Google Cloud（カレンダーAPI）：無料

## 公開までの手順

必要なアカウント：GitHub、Supabase、Vercel、LINE Developers、Google Cloud

### 1. Supabase（データベース）

1. https://supabase.com で新しいプロジェクトを作る（リージョンは Tokyo）
2. SQL Editor で、次の2つのファイルの中身を順に貼り付けて実行
   - `supabase/migrations/0001_init.sql`（テーブルと家族5人の初期データ）
   - `supabase/migrations/0002_quotes.sql`（今日の一言 366件）
   - `supabase/migrations/0003_phase2.sql`（献立・夕食当てクイズ）
   - `supabase/migrations/0004_anime_quotes.sql`（今日の一言：アニメの名言30件）
   - `supabase/migrations/0005_more_quotes.sql`（今日の一言：アニメの名言50件・歴史上の人物の名言50件）
   - `supabase/migrations/0006_gacha.sql`（ごはんガチャ）
   - `supabase/migrations/0009_free_store.sql`（買い物のお店を自由入力に）
   - `supabase/migrations/0010_watch.sql`（みたいリスト）
   - `supabase/migrations/0007_decided_dishes.sql`（決めた料理の記録。献立・夕食当てクイズは2026年12月に廃止、データは残してある）
3. Project Settings > API の `Project URL` と `service_role` キーを控える

### 2. LINE（朝の通知ボット）

1. https://developers.line.biz/console/ でプロバイダーを作り、**Messaging API チャネル**を作成（LINE公式アカウントが一緒にできます）
2. LINE Official Account Manager の「応答設定」で、応答メッセージをオフ、Webhook をオン。「アカウント設定」で「グループ・複数人チャットへの参加を許可する」をオン
3. チャネル基本設定の「チャネルシークレット」と、Messaging API設定の「チャネルアクセストークン（長期）」を発行して控える
4. Webhook URL は、Vercel に公開した後で `https://（アプリのURL）/api/line/webhook` を設定し、「Webhookの利用」をオン

### 3. Google Cloud（カレンダー連携）

1. https://console.cloud.google.com で新しいプロジェクトを作り、「Google Calendar API」を有効にする
2. 「OAuth 同意画面」：ユーザーの種類は「外部」、スコープに `.../auth/calendar.readonly` を追加
3. 公開ステータスを「本番環境」にする（「テスト」のままだと7日ごとに連携が切れます）。Googleの審査は不要で、連携時に「確認されていないアプリ」と表示されるので「詳細」→「（アプリ名）に移動」で進みます
4. 「認証情報」→「OAuth クライアント ID」（ウェブアプリケーション）を作り、承認済みのリダイレクトURIに `https://（アプリのURL）/api/google/callback` を登録。クライアントIDとシークレットを控える

### 4. プッシュ通知の鍵

```
npm install
npm run gen:vapid
```
表示された Public Key / Private Key を控える。

### 5. Vercel（アプリの公開）

1. このリポジトリを GitHub にアップし、https://vercel.com で Import
2. Environment Variables に `.env.example` の項目をすべて設定（`APP_URL` は Vercel のURL）
3. 献立AIを使うときは https://aistudio.google.com/apikey で Gemini APIキーを作り、`GEMINI_API_KEY` に設定（モデルを変えるときは `GEMINI_MODEL`）
4. Deploy。公開後、LINE の Webhook URL と Google のリダイレクトURIを、そのURLで登録し直す

### 6. 定時実行の登録

Supabase の SQL Editor で `supabase/cron.sql` を開き、アプリのURLと `CRON_SECRET` を書き換えて実行します。
6:45 の朝の通知、20:00 の夜の通知、15分ごとのGoogle同期が登録されます。

### 7. 家族のはじめ方

1. LINE の家族グループに、作ったLINE公式アカウント（ボット）を招待する → 自動でグループが登録され、ボットがあいさつします（うまくいかないときはグループで「登録」と送る）
2. 各自がスマホでアプリのURLを開き、「ホーム画面に追加」
   - iPhone：Safari の共有ボタン →「ホーム画面に追加」。**夜の通知はホーム画面のアイコンから開いたときだけ受け取れます**
   - Android：Chrome のメニュー →「ホーム画面に追加」
3. 合言葉（`INITIAL_PASSPHRASE`）と自分の名前でログイン
4. 設定 →「この端末で夜の通知を受け取る」、必要なら「Googleアカウントを連携」
5. 管理者は、設定画面で合言葉を変更し、朝の通知のプレビューとテスト送信で確認

## 開発

```
npm install
cp .env.example .env.local   # 値を入れる
npm run dev                  # http://localhost:3000
npm test                     # ロジックのテスト（日付・予定の展開・ポイント・通知文面など）
npm run typecheck
```

今日の一言を追加・修正するときは `scripts/quotes.txt` を編集し、`python3 scripts/build-quotes-sql.py` で SQL を作り直します（すでに公開済みのDBには、追加分だけ insert してください）。

## フォルダ構成

```
app/
  (main)/            ログイン後の画面（ホーム・カレンダー・ToDo・買い物・食べたい・ポイント・設定）
  login/             ログイン
  api/cron/          定時実行から呼ばれる処理（朝・夜・Google同期）
  api/google/        Google連携の開始とコールバック
  api/line/webhook   LINEボットのWebhook（グループ登録）
  api/push/          プッシュ通知の登録
lib/                 データ取得・ポイント・通知・Google連携など（*-core.ts はテスト対象の純粋ロジック）
components/          共通の部品
supabase/            テーブル定義・初期データ・定時実行の設定
public/              アイコン・PWA設定・通知用サービスワーカー
tests/               テスト
```

## 今後（Phase 3）

- Phase 3：ランキング拡張・チーム戦、献立総選挙、家族イベント準備、ごほうび交換
