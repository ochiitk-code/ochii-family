import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { formatMD, jstTime } from "@/lib/time";
import SubmitButton from "@/components/SubmitButton";
import type { GoogleEventRow } from "@/lib/types";
import { saveGoogleNote } from "../../actions";

export default async function GoogleEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember();
  const { id } = await params;
  const { data } = await db().from("google_events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const ev = data as GoogleEventRow;
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">Googleの予定</h1>
        <Link href="/calendar" className="small">戻る</Link>
      </div>
      <section className="card" style={{ gap: 4 }}>
        <span style={{ fontSize: 17, fontWeight: 700 }}>{ev.title}</span>
        <span className="small muted">
          {formatMD(ev.start_date)} {ev.all_day ? "終日" : ev.start_at ? jstTime(new Date(ev.start_at)) : ""}
          {ev.location ? `・${ev.location}` : ""}
        </span>
        <span className="tiny muted">タイトルや日時はGoogleカレンダーで変更してください</span>
      </section>
      <form action={saveGoogleNote.bind(null, ev.id)} className="card" style={{ gap: 14 }}>
        <div className="field">
          <label className="label" htmlFor="g-items">持ち物（アプリ側で追記・朝の通知に載ります）</label>
          <input id="g-items" name="items" className="input" maxLength={200} defaultValue={ev.items ?? ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="g-memo">メモ</label>
          <textarea id="g-memo" name="memo" className="textarea" maxLength={500} defaultValue={ev.memo ?? ""} />
        </div>
        <SubmitButton pendingText="保存中…">保存する</SubmitButton>
      </form>
    </main>
  );
}
