import "server-only";
import { db, must } from "./db";
import { getSettings } from "./settings";
import { addPoints } from "./points";
import { addDays, jstDate } from "./time";

export type DishSource = "gacha" | "ask";

/** 「これに決めた」料理を記録する。食べたいリストの料理なら「食べた！」にして、頼んだ人にポイント */
export async function decideDish(memberId: number, title: string, source: DishSource, wantedFoodId: string | null): Promise<{ wantedDone: string | null }> {
  const clean = title.trim().slice(0, 40);
  if (!clean) throw new Error("料理名がありません");
  must(await db().from("decided_dishes").insert({ date: jstDate(), member_id: memberId, title: clean, source, wanted_food_id: wantedFoodId }));
  if (!wantedFoodId) return { wantedDone: null };
  const done = must<{ id: string; name: string; created_by: number }[]>(
    await db().from("wanted_foods").update({ status: "eaten", eaten_at: new Date().toISOString() }).eq("id", wantedFoodId).eq("status", "wanted").select("id, name, created_by"),
  );
  if (!done.length) return { wantedDone: null };
  const s = await getSettings();
  for (const f of done) await addPoints(f.created_by, s.points_wanted, "wanted", `リクエストが叶った：${f.name}`, f.id);
  return { wantedDone: done[0].name };
}

/** 最近の料理（決めた料理と、以前の献立の記録） */
export async function recentDishes(days: number): Promise<{ title: string; date: string }[]> {
  const from = addDays(jstDate(), -days);
  const [decided, meals] = await Promise.all([
    db().from("decided_dishes").select("title, date").gte("date", from).then((r) => must<{ title: string; date: string }[]>(r)),
    db().from("meals").select("title, date").gte("date", from).lte("date", jstDate()).then((r) => must<{ title: string; date: string }[]>(r)),
  ]);
  return [...decided, ...meals].sort((a, b) => (a.date < b.date ? -1 : 1));
}
