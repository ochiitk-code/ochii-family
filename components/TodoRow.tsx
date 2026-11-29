import { toggleTodo } from "@/app/(main)/todo/actions";
import { formatMD, jstDate } from "@/lib/time";
import type { Member, Todo } from "@/lib/types";
import Link from "next/link";
import Avatar from "./Avatar";
import { CheckIcon } from "./Icons";

export default function TodoRow({ t, members, showAssignee, back }: { t: Todo; members: Map<number, Member>; showAssignee?: boolean; back?: "family" | "home" }) {
  const today = jstDate();
  const done = t.status === "done";
  const overdue = !done && t.due_date && t.due_date < today;
  const assignee = members.get(t.assignee_id);
  const creator = members.get(t.created_by);
  const from = t.created_by === t.assignee_id ? "自分用" : `${creator?.name ?? ""}から`;
  const due = t.due_date ? (t.due_date === today ? `期限 ${formatMD(t.due_date)}・今日` : `期限 ${formatMD(t.due_date)}`) : "期限なし";
  return (
    <div className={done ? "item done" : "item"}>
      <form action={toggleTodo.bind(null, t.id)}>
        <button className={done ? "toggle on" : "toggle"} aria-label={done ? `「${t.title}」の完了を取り消す` : `「${t.title}」を完了にする`}>
          {done && <CheckIcon />}
        </button>
      </form>
      {showAssignee && assignee && <Avatar m={assignee} />}
      <Link href={`/todo/${t.id}${back ? `?back=${back}` : ""}`} className="stack grow" style={{ gap: 2, color: "inherit" }} aria-label={`「${t.title}」を修正`}>
        <span className="title-line">{t.title}</span>
        <span className="small" style={{ color: overdue ? "var(--danger)" : "var(--muted)", fontWeight: overdue ? 700 : 400 }}>
          {done ? "完了" : overdue ? `期限切れ ${formatMD(t.due_date!)}` : `${from}　${due}`}
        </span>
      </Link>
      <span className={done ? "pts off" : "pts"}>+{t.points}pt</span>
    </div>
  );
}
