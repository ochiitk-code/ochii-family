"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { defaultTodoPoints } from "@/lib/points-core";
import { addPoints } from "@/lib/points";
import { isValidDate } from "@/lib/time";
import type { Todo } from "@/lib/types";

function refresh() {
  revalidatePath("/");
  revalidatePath("/todo");
}

export async function createTodo(form: FormData) {
  const me = await requireMember();
  const title = String(form.get("title") ?? "").trim();
  if (!title) return;
  const assigneeId = Number(form.get("assignee") || me.id);
  const due = String(form.get("due_date") ?? "");
  const s = await getSettings();
  let points = defaultTodoPoints(me.id, assigneeId, s);
  const custom = form.get("points");
  if (me.role === "admin" && custom !== null && custom !== "") points = Math.max(0, Math.min(100, Number(custom) || 0));
  must(
    await db().from("todos").insert({
      title: title.slice(0, 100),
      assignee_id: assigneeId,
      created_by: me.id,
      due_date: isValidDate(due) ? due : null,
      points,
    }),
  );
  refresh();
}

export async function toggleTodo(id: string) {
  const me = await requireMember();
  const t = must<Todo>(await db().from("todos").select("*").eq("id", id).single());
  if (t.assignee_id !== me.id && t.created_by !== me.id && me.role !== "admin") throw new Error("このToDoは変更できません");
  if (t.status === "open") {
    const res = await db().from("todos").update({ status: "done", completed_at: new Date().toISOString() }).eq("id", id).eq("status", "open").select("id");
    if (must(res).length) await addPoints(t.assignee_id, t.points, "todo", `ToDo完了：${t.title}`, t.id);
  } else {
    const res = await db().from("todos").update({ status: "open", completed_at: null }).eq("id", id).eq("status", "done").select("id");
    if (must(res).length) await addPoints(t.assignee_id, -t.points, "todo", `完了取り消し：${t.title}`, t.id);
  }
  refresh();
}

export async function deleteTodo(id: string) {
  const me = await requireMember();
  const t = must<Todo>(await db().from("todos").select("*").eq("id", id).single());
  if (t.created_by !== me.id && me.role !== "admin") throw new Error("作った人か管理者だけが削除できます");
  must(await db().from("todos").delete().eq("id", id));
  refresh();
}
