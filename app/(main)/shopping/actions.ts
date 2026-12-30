"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { addPoints, hasPointsToday } from "@/lib/points";
import { parseItemInput, resolveStore } from "@/lib/shopping-core";

type Item = { id: string; name: string; assignee_id: number | null; status: string; bought_by: number | null };

function refresh() {
  revalidatePath("/shopping");
  revalidatePath("/");
}

export async function addItem(form: FormData) {
  const me = await requireMember();
  const { name, quantity } = parseItemInput(String(form.get("item") ?? ""));
  if (!name) return;
  const store = resolveStore(String(form.get("store") ?? "super"), form.get("storeCustom") as string | null);
  const assignee = form.get("assignee") ? Number(form.get("assignee")) : null;
  must(
    await db().from("shopping_items").insert({
      name: name.slice(0, 60),
      quantity,
      memo: String(form.get("memo") ?? "").trim() || null,
      store,
      added_by: me.id,
      assignee_id: assignee,
    }),
  );
  refresh();
}

export async function quickAdd(name: string) {
  const me = await requireMember();
  const prev = await db().from("shopping_items").select("store").eq("name", name).order("created_at", { ascending: false }).limit(1).maybeSingle();
  must(await db().from("shopping_items").insert({ name, added_by: me.id, store: prev.data?.store ?? "super" }));
  refresh();
}

export async function toggleBought(id: string) {
  const me = await requireMember();
  const it = must<Item>(await db().from("shopping_items").select("id, name, assignee_id, status, bought_by").eq("id", id).single());
  if (it.status === "open") {
    const res = await db()
      .from("shopping_items")
      .update({ status: "bought", bought_by: me.id, bought_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "open")
      .select("id");
    // 担当分を買ってきたら1日1回ポイント
    if (must(res).length && it.assignee_id === me.id && !(await hasPointsToday(me.id, "shopping"))) {
      const s = await getSettings();
      await addPoints(me.id, s.points_shopping, "shopping", `買い物担当：${it.name}ほか`, it.id);
    }
  } else {
    must(await db().from("shopping_items").update({ status: "open", bought_by: null, bought_at: null }).eq("id", id));
    // この品目でポイントが付いていたら取り消す
    const logs = must<{ member_id: number; points: number }[]>(
      await db().from("point_logs").select("member_id, points").eq("kind", "shopping").eq("ref_id", id),
    );
    const net = logs.reduce((s, l) => s + l.points, 0);
    if (net > 0) await addPoints(logs[0].member_id, -net, "shopping", `買い物の取り消し：${it.name}`, id);
  }
  refresh();
}

export async function assignItem(id: string, form: FormData) {
  await requireMember();
  const v = form.get("assignee");
  must(await db().from("shopping_items").update({ assignee_id: v ? Number(v) : null }).eq("id", id));
  refresh();
}

export async function deleteItem(id: string) {
  await requireMember();
  must(await db().from("shopping_items").delete().eq("id", id).eq("status", "open"));
  refresh();
}
