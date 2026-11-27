import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { isValidDate, jstDate } from "@/lib/time";
import EventForm from "@/components/EventForm";
import { saveEvent } from "../actions";

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireMember();
  const { date } = await searchParams;
  const members = await getMembers();
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">予定を追加</h1>
        <Link href="/calendar" className="small">戻る</Link>
      </div>
      <EventForm action={saveEvent.bind(null, null)} members={members} defaultDate={isValidDate(date) ? date : jstDate()} />
    </main>
  );
}
