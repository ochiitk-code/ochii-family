import Link from "next/link";
import { db, must } from "@/lib/db";
import { env } from "@/lib/env";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import { googleConfigured } from "@/lib/google";
import { listFamilyQuotes } from "@/lib/quotes";
import { composeMorning } from "@/lib/notify";
import { formatMD, jstDate, jstTime } from "@/lib/time";
import Avatar from "@/components/Avatar";
import PushSetup from "@/components/PushSetup";
import ActionForm from "@/components/ActionForm";
import SubmitButton from "@/components/SubmitButton";
import SecretInput from "@/components/SecretInput";
import { logout } from "@/app/login/actions";
import {
  addFamilyQuote, deleteFamilyQuote, disconnectGoogle, saveCalendars, sendTestMorning, setEveningNotify, updatePassphrase, updatePointSettings,
} from "./actions";

const GOOGLE_MSG: Record<string, string> = {
  ok: "Googleカレンダーを連携しました。取り込むカレンダーを選んで保存してください。",
  cancelled: "連携をキャンセルしました。",
  invalid: "連携に失敗しました（もう一度お試しください）。",
  error: "連携中にエラーが起きました。もう一度お試しください。",
  notconfigured: "Google連携の設定がまだです（管理者向け：README参照）。",
};

type Source = { id: string; google_account_id: string; name: string; member_ids: number[]; enabled: boolean; last_synced_at: string | null };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const me = await requireMember();
  const isAdmin = me.role === "admin";
  const [members, s, accounts, sources, quotes, logs] = await Promise.all([
    getMembers(),
    getSettings(),
    db().from("google_accounts").select("id, member_id, email").order("created_at").then((r) => must<{ id: string; member_id: number; email: string }[]>(r)),
    db().from("calendar_sources").select("*").order("name").then((r) => must<Source[]>(r)),
    listFamilyQuotes(),
    isAdmin
      ? db().from("notification_logs").select("kind, ok, detail, sent_at").order("sent_at", { ascending: false }).limit(6).then((r) => must<{ kind: string; ok: boolean; detail: string | null; sent_at: string }[]>(r))
      : Promise.resolve([]),
  ]);
  const mm = memberMap(members);
  const myAccounts = accounts.filter((a) => a.member_id === me.id);
  const preview = isAdmin ? await composeMorning().catch((e) => `プレビューを作れませんでした：${(e as Error).message}`) : "";

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">設定</h1>
        <Link href="/" className="small">ホームへ</Link>
      </div>

      <section className="card">
        <div className="row">
          <Avatar m={me} lg />
          <div className="stack grow">
            <strong>{me.name}</strong>
            <span className="small muted">{isAdmin ? "管理者" : "メンバー"}</span>
          </div>
          <form action={logout}><button className="btn sm">ログアウト</button></form>
        </div>
      </section>

      <section className="card">
        <h2 className="h2">夜の通知（20:00）</h2>
        <p className="small muted" style={{ margin: 0 }}>明日の予定・持ち物・未完了のToDoを、あなたのスマホに届けます。</p>
        <div className="row between">
          <span className="small">わたし宛ての夜の通知：{me.notify_evening ? "オン" : "オフ"}</span>
          <form action={setEveningNotify.bind(null, !me.notify_evening)}><button className="btn sm">{me.notify_evening ? "オフにする" : "オンにする"}</button></form>
        </div>
        <PushSetup vapidKey={env.vapidPublicKey()} />
      </section>

      <section className="card" id="google">
        <h2 className="h2">Googleカレンダー連携</h2>
        {google && GOOGLE_MSG[google] && <p role="status" className="small" style={{ margin: 0, color: google === "ok" ? "var(--accent)" : "var(--danger)" }}>{GOOGLE_MSG[google]}</p>}
        <p className="small muted" style={{ margin: 0 }}>連携すると予定を自動で取り込みます（読み取りのみ・15分ごと）。途中で「確認されていないアプリ」と出たら「詳細」→「移動」で進んでください。</p>
        {myAccounts.map((a) => (
          <form key={a.id} action={saveCalendars.bind(null, a.id)} className="stack" style={{ gap: 10, borderTop: "1px solid var(--line-soft)", paddingTop: 10 }}>
            <strong className="small">{a.email}</strong>
            {sources.filter((src) => src.google_account_id === a.id).map((src) => (
              <div key={src.id} className="stack" style={{ gap: 6 }}>
                <label className="row" style={{ fontSize: 14 }}>
                  <input type="checkbox" name={`on_${src.id}`} defaultChecked={src.enabled} className="check" />
                  <span className="grow">{src.name}</span>
                </label>
                <div className="chips" style={{ paddingLeft: 30 }} role="group" aria-label={`${src.name}はだれの予定？`}>
                  {members.map((m) => (
                    <label key={m.id} className="chip">
                      <input type="checkbox" name={`m_${src.id}`} value={m.id} defaultChecked={src.member_ids.includes(m.id)} />
                      <span className="dot" style={{ background: m.color }} />{m.name}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="row">
              <SubmitButton className="btn primary sm" pendingText="保存・同期中…">保存して同期</SubmitButton>
              <button formAction={disconnectGoogle.bind(null, a.id)} className="link-btn" style={{ color: "var(--danger)" }}>連携を解除</button>
            </div>
          </form>
        ))}
        {googleConfigured() ? (
          <a href="/api/google/connect" className="btn">＋ Googleアカウントを連携</a>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>Google連携の設定がまだです（管理者向け：READMEの手順でGoogle Cloudの設定をしてください）。</p>
        )}
        {accounts.filter((a) => a.member_id !== me.id).length > 0 && (
          <p className="tiny muted" style={{ margin: 0 }}>
            連携中の家族：{accounts.filter((a) => a.member_id !== me.id).map((a) => mm.get(a.member_id)?.name).filter((v, i, arr) => arr.indexOf(v) === i).join("、")}
          </p>
        )}
      </section>

      <section className="card">
        <h2 className="h2">家族の迷言を登録</h2>
        <p className="small muted" style={{ margin: 0 }}>登録した一言は優先して「今日の一言」に登場します。登録した人に+{s.points_quote}pt（週3件まで）。</p>
        <ActionForm action={addFamilyQuote}>
          <div className="field">
            <label className="label" htmlFor="q-body">一言</label>
            <input id="q-body" name="body" className="input" required maxLength={80} placeholder="例：お腹すいたは元気のしるし" />
          </div>
          <div className="field">
            <label className="label" htmlFor="q-speaker">だれの言葉？</label>
            <select id="q-speaker" name="speaker" className="select" defaultValue="">
              <option value="">（なし）</option>
              {members.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
          </div>
          <SubmitButton pendingText="登録中…">登録する</SubmitButton>
        </ActionForm>
        {quotes.length > 0 && (
          <div className="stack" style={{ gap: 0 }}>
            {quotes.map((q) => (
              <div key={q.id} className="item" style={{ minHeight: 44 }}>
                <span className="grow small">「{q.body}」<span className="muted">{q.source}</span></span>
                {(q.created_by === me.id || isAdmin) && (
                  <form action={deleteFamilyQuote.bind(null, q.id)}><button className="link-btn" style={{ color: "var(--muted)" }}>削除</button></form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <>
          <section className="card">
            <h2 className="h2">朝のLINE通知（6:45）</h2>
            <p className="small" style={{ margin: 0 }}>LINEグループ：{s.line_group_id ? "登録済み" : "未登録（通知ボットを家族グループに招待してください）"}</p>
            <details>
              <summary className="small" style={{ cursor: "pointer" }}>今朝の通知のプレビュー</summary>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "var(--bg)", padding: 10, borderRadius: 10, fontFamily: "inherit" }}>{preview}</pre>
            </details>
            <ActionForm action={sendTestMorning}>
              <SubmitButton className="btn sm" pendingText="送信中…">今すぐLINEにテスト送信（1回＝家族の人数分の通数）</SubmitButton>
            </ActionForm>
            {logs.length > 0 && (
              <div className="stack tiny muted" style={{ gap: 2 }}>
                {logs.map((l, i) => {
                  const d = new Date(l.sent_at);
                  return <span key={i}>{formatMD(jstDate(d))} {jstTime(d)} {l.kind === "morning" ? "朝" : l.kind === "evening" ? "夜" : "テスト"}：{l.ok ? "OK" : `失敗（${l.detail?.slice(0, 60)}）`}</span>;
                })}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="h2">ポイント設定（管理者）</h2>
            <ActionForm action={updatePointSettings}>
              {([
                ["points_request", "家族から頼まれたToDo", s.points_request],
                ["points_self", "自分用のToDo", s.points_self],
                ["points_shopping", "買い物担当（1日1回）", s.points_shopping],
                ["points_wanted", "食べたいものが叶った", s.points_wanted],
                ["points_quote", "家族の迷言の登録（週3件まで）", s.points_quote],
                ["points_quiz", "夕食当てクイズ正解", s.points_quiz],
                ["points_meal", "献立の登録（1日1回）", s.points_meal],
                ["ai_daily_limit", "AI相談の回数（家族全体・1日）", s.ai_daily_limit],
                ["gacha_daily_limit", "ごはんガチャの回数（家族全体・1日）", s.gacha_daily_limit],
              ] as const).map(([name, label, v]) => (
                <div key={name} className="row between">
                  <label htmlFor={name} className="small grow">{label}</label>
                  <input id={name} name={name} type="number" min={0} max={name === "ai_daily_limit" ? 200 : name === "gacha_daily_limit" ? 20 : 100} defaultValue={v} className="input" style={{ width: 90 }} />
                </div>
              ))}
              <SubmitButton className="btn sm" pendingText="保存中…">保存</SubmitButton>
            </ActionForm>
          </section>

          <section className="card">
            <h2 className="h2">家族の合言葉を変更（管理者）</h2>
            <ActionForm action={updatePassphrase}>
              <div className="field">
                <label className="label" htmlFor="pp1">新しい合言葉（6文字以上・ひらがな等も可）</label>
                <SecretInput id="pp1" name="next" minLength={6} required />
              </div>
              <div className="field">
                <label className="label" htmlFor="pp2">確認用</label>
                <SecretInput id="pp2" name="confirm" minLength={6} required />
              </div>
              <SubmitButton className="btn sm" pendingText="変更中…">変更する</SubmitButton>
            </ActionForm>
          </section>
        </>
      )}
    </main>
  );
}
