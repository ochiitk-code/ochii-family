import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import SubmitButton from "@/components/SubmitButton";
import type { Todo } from "@/lib/types";
import { deleteTodo, toggleTodo, updateTodo } from "../actions";

export default async function EditTodoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ back?: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  const { back } = await searchParams;
  const backTo = back === "family" ? "/todo?tab=family" : back === "home" ? "/" : "/todo";
  const { data } = await db().from("todos").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const t = data as Todo;
  const [members, s] = await Promise.all([getMembers(), getSettings()]);
  const canEdit = t.created_by === me.id || t.assignee_id === me.id || me.role === "admin";
  const canDelete = t.created_by === me.id || me.role === "admin";
  const creator = members.find((m) => m.id === t.created_by);

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">ToDoを修正</h1>
        <Link href={backTo} className="small">戻る</Link>
      </div>

      {!canEdit && <p className="small muted" style={{ padding: "0 4px" }}>このToDoは、作った人・担当者・管理者だけが修正できます。</p>}

      {canEdit && t.status === "done" && (
        <section className="card">
          <p className="small" style={{ margin: 0 }}>完了したToDoは修正できません。完了を取り消すと修正できます（付いたポイントも取り消されます）。</p>
          <form action={toggleTodo.bind(null, t.id)}><button className="btn sm">完了を取り消す</button></form>
        </section>
      )}

      {canEdit && t.status === "open" && (
        <form action={updateTodo.bind(null, t.id)} className="card" style={{ gap: 14 }}>
          <input type="hidden" name="back" value={backTo} />
          <div className="field">
            <label className="label" htmlFor="todo-title">内容</label>
            <input id="todo-title" name="title" className="input" required maxLength={100} defaultValue={t.title} />
          </div>
          <div className="row" style={{ gap: 12, alignItems: "flex-end" }}>
            <div className="field grow">
              <label className="label" htmlFor="todo-assignee">だれがやる？</label>
              <select id="todo-assignee" name="assignee" className="select" defaultValue={t.assignee_id}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.name}（自分）` : m.name}</option>)}
              </select>
            </div>
            <div className="field grow">
              <label className="label" htmlFor="todo-due">期限</label>
              <input id="todo-due" name="due_date" type="date" className="input" defaultValue={t.due_date ?? ""} />
            </div>
          </div>
          {me.role === "admin" ? (
            <div className="field">
              <label className="label" htmlFor="todo-points">ポイント（今：{t.points}pt。空欄なら変えない／担当者を変えたら自動で計算し直し）</label>
              <input id="todo-points" name="points" type="number" min={0} max={100} className="input" placeholder={String(t.points)} />
            </div>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>ポイント：{t.points}pt（頼む {s.points_request}pt／自分用 {s.points_self}pt。変更は管理者のみ）</p>
          )}
          <p className="tiny muted" style={{ margin: 0 }}>作った人：{creator?.name}</p>
          <SubmitButton pendingText="保存中…">保存する</SubmitButton>
        </form>
      )}

      {canDelete && (
        <form action={deleteTodo.bind(null, t.id)}>
          <button className="btn danger block">このToDoを削除</button>
        </form>
      )}
    </main>
  );
}
