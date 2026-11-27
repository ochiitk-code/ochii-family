"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { addPoints } from "@/lib/points";

type Food = { id: string; name: string; created_by: number; status: string };

export async function addWant(form: FormData) {
  const me = await requireMember();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return;
  const kind = String(form.get("kind") ?? "home");
  const url = String(form.get("url") ?? "").trim();
  must(
    await db().from("wanted_foods").insert({
      name: name.slice(0, 60),
      kind: ["home", "eatout", "snack"].includes(kind) ? kind : "home",
      memo: String(form.get("memo") ?? "").trim().slice(0, 200) || null,
      url: /^https?:\/\//.test(url) ? url : null,
      created_by: me.id,
    }),
  );
  revalidatePath("/wants");
}

export async function toggleLike(foodId: string) {
  const me = await requireMember();
  const existing = await db().from("wanted_food_likes").select("food_id").eq("food_id", foodId).eq("member_id", me.id).maybeSingle();
  if (existing.data) must(await db().from("wanted_food_likes").delete().eq("food_id", foodId).eq("member_id", me.id));
  else must(await db().from("wanted_food_likes").insert({ food_id: foodId, member_id: me.id }));
  revalidatePath("/wants");
}

export async function markEaten(foodId: string) {
  await requireMember();
  const f = must<Food>(await db().from("wanted_foods").select("id, name, created_by, status").eq("id", foodId).single());
  const res = await db().from("wanted_foods").update({ status: "eaten", eaten_at: new Date().toISOString() }).eq("id", foodId).eq("status", "wanted").select("id");
  if (must(res).length) {
    const s = await getSettings();
    await addPoints(f.created_by, s.points_wanted, "wanted", `リクエストが叶った：${f.name}`, f.id);
  }
  revalidatePath("/wants");
}

export async function deleteWant(foodId: string) {
  const me = await requireMember();
  const f = must<Food>(await db().from("wanted_foods").select("id, name, created_by, status").eq("id", foodId).single());
  if (f.created_by !== me.id && me.role !== "admin") throw new Error("登録した人か管理者だけが削除できます");
  must(await db().from("wanted_foods").delete().eq("id", foodId));
  revalidatePath("/wants");
}
