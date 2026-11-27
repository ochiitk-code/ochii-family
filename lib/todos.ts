import "server-only";
import { db, must } from "./db";
import type { Todo } from "./types";

export async function listTodos(opts: { assigneeId?: number; includeDoneSince?: string } = {}): Promise<Todo[]> {
  let q = db().from("todos").select("*");
  if (opts.assigneeId) q = q.eq("assignee_id", opts.assigneeId);
  const since = opts.includeDoneSince ?? new Date(Date.now() - 2 * 86400000).toISOString();
  q = q.or(`status.eq.open,completed_at.gte.${since}`);
  const rows = must<Todo[]>(await q);
  // 未完了（期限が近い順・期限なしは後）→ 完了（新しい順）
  return rows.sort((a, b) => {
    if (a.status !== b.status) return a.status === "open" ? -1 : 1;
    if (a.status === "done") return (b.completed_at ?? "").localeCompare(a.completed_at ?? "");
    if (a.due_date !== b.due_date) return !a.due_date ? 1 : !b.due_date ? -1 : a.due_date.localeCompare(b.due_date);
    return a.created_at.localeCompare(b.created_at);
  });
}
