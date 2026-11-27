import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers } from "@/lib/members";
import EventForm from "@/components/EventForm";
import type { AppEvent } from "@/lib/types";
import { deleteEvent, saveEvent } from "../../actions";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember();
  const { id } = await params;
  const { data } = await db().from("events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const ev = data as AppEvent;
  const members = await getMembers();
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">予定を編集</h1>
        <Link href="/calendar" className="small">戻る</Link>
      </div>
      <EventForm action={saveEvent.bind(null, ev.id)} members={members} ev={ev} defaultDate={ev.start_date} />
      <form action={deleteEvent.bind(null, ev.id)}>
        <button className="btn danger block">{ev.recurrence !== "none" ? "この繰り返し予定をすべて削除" : "この予定を削除"}</button>
      </form>
    </main>
  );
}
