import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { listTodos } from "@/lib/todos";
import { getSettings } from "@/lib/settings";
import { jstDate } from "@/lib/time";
import TodoRow from "@/components/TodoRow";
import SubmitButton from "@/components/SubmitButton";
import { createTodo, deleteTodo } from "./actions";

export default async function TodoPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const family = tab === "family";
  const me = await requireMember();
  const [members, todos, s] = await Promise.all([getMembers(), listTodos(), getSettings()]);
  const mm = memberMap(members);
  const today = jstDate();
  const mine = todos.filter((t) => t.assignee_id === me.id);
  const dueToday = mine.filter((t) => t.status === "open" && t.due_date && t.due_date <= today);
  const dueTodayPts = dueToday.reduce((s, t) => s + t.points, 0);

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">ToDo</h1>
      </div>
      <div className="segment" role="tablist">
        <Link href="/todo" className={family ? "" : "on"} role="tab" aria-selected={!family}>わたし</Link>
        <Link href="/todo?tab=family" className={family ? "on" : ""} role="tab" aria-selected={family}>家族全体</Link>
      </div>

      {!family && (
        <>
          {dueToday.length > 0 && (
            <section className="card soft row between" style={{ flexDirection: "row" }}>
              <span style={{ fontSize: 13 }}>今日あと{dueToday.length}件で</span>
              <strong style={{ color: "var(--accent)", fontSize: 16 }}>+{dueTodayPts}pt</strong>
            </section>
          )}
          <section className="card tight">
            {mine.length === 0 && <p className="muted small" style={{ padding: "12px 0" }}>ToDoはありません</p>}
            {mine.map((t) => <TodoRow key={t.id} t={t} members={mm} />)}
          </section>
        </>
      )}

      {family && (
        <>
          <section className="card ranking" style={{ display: "grid" }}>
            {members.map((m) => {
              const list = todos.filter((t) => t.assignee_id === m.id);
              return (
                <div key={m.id}>
                  <span style={{ color: m.color_fg, fontWeight: 700 }}>{m.name}</span>
                  <span style={{ fontSize: 13 }}>{list.filter((t) => t.status === "done").length}/{list.length}</span>
                </div>
              );
            })}
          </section>
          <section className="card tight">
            {todos.length === 0 && <p className="muted small" style={{ padding: "12px 0" }}>ToDoはありません</p>}
            {todos.map((t) => (
              <div key={t.id} className="row" style={{ gap: 4 }}>
                <div className="grow"><TodoRow t={t} members={mm} showAssignee /></div>
                {(t.created_by === me.id || me.role === "admin") && (
                  <form action={deleteTodo.bind(null, t.id)}>
                    <button className="link-btn" style={{ color: "var(--muted)" }} aria-label={`「${t.title}」を削除`}>削除</button>
                  </form>
                )}
              </div>
            ))}
          </section>
        </>
      )}

      <details className="card" id="new">
        <summary>＋ ToDoを追加・頼む</summary>
        <form action={createTodo} className="stack" style={{ gap: 12 }}>
          <div className="field">
            <label className="label" htmlFor="todo-title">内容</label>
            <input id="todo-title" name="title" className="input" required maxLength={100} placeholder="例：お風呂掃除" />
          </div>
          <div className="row" style={{ gap: 12, alignItems: "flex-end" }}>
            <div className="field grow">
              <label className="label" htmlFor="todo-assignee">だれがやる？</label>
              <select id="todo-assignee" name="assignee" className="select" defaultValue={me.id}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.name}（自分）` : m.name}</option>)}
              </select>
            </div>
            <div className="field grow">
              <label className="label" htmlFor="todo-due">期限</label>
              <input id="todo-due" name="due_date" type="date" className="input" defaultValue={today} />
            </div>
          </div>
          {me.role === "admin" && (
            <div className="field">
              <label className="label" htmlFor="todo-points">ポイント（空欄なら自動：頼む {s.points_request}pt／自分用 {s.points_self}pt）</label>
              <input id="todo-points" name="points" type="number" min={0} max={100} className="input" />
            </div>
          )}
          <SubmitButton pendingText="追加中…">追加する</SubmitButton>
        </form>
      </details>
    </main>
  );
}
