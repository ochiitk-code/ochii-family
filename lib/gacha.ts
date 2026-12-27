import "server-only";
import { db, must } from "./db";
import { getSettings } from "./settings";
import { getMembers } from "./members";
import { addDays, daysBetween, jstDate } from "./time";
import { buildGachaPool, pickWeighted, type GachaResult, type GachaSource } from "./gacha-core";

export type { GachaResult };

export class GachaError extends Error {}

export async function gachaLeft(date = jstDate()): Promise<number> {
  const s = await getSettings();
  const { count } = await db().from("gacha_spins").select("id", { count: "exact", head: true }).eq("date", date);
  return Math.max(0, (s.gacha_daily_limit ?? 3) - (count ?? 0));
}

export async function spinGacha(memberId: number): Promise<{ result: GachaResult; left: number }> {
  const today = jstDate();
  if ((await gachaLeft(today)) <= 0) throw new GachaError("今日のガチャはおしまいです。また明日回してください。");

  const [members, wanted, likes, past, upcoming, lastSpin] = await Promise.all([
    getMembers(),
    db().from("wanted_foods").select("id, name, created_by").eq("status", "wanted").eq("kind", "home").then((r) => must<{ id: string; name: string; created_by: number }[]>(r)),
    db().from("wanted_food_likes").select("food_id").then((r) => must<{ food_id: string }[]>(r)),
    db().from("meals").select("title, date").lt("date", today).gte("date", addDays(today, -180)).then((r) => must<{ title: string; date: string }[]>(r)),
    db().from("meals").select("title").gte("date", today).then((r) => must<{ title: string }[]>(r)),
    db().from("gacha_spins").select("title").eq("date", today).order("created_at", { ascending: false }).limit(1).then((r) => must<{ title: string }[]>(r)),
  ]);
  const likeCount = new Map<string, number>();
  for (const l of likes) likeCount.set(l.food_id, (likeCount.get(l.food_id) ?? 0) + 1);
  const pool = buildGachaPool({
    today,
    wanted: wanted.map((w) => ({ id: w.id, name: w.name, likes: likeCount.get(w.id) ?? 0, requester: members.find((m) => m.id === w.created_by)?.name ?? null })),
    pastMeals: past,
    upcomingTitles: upcoming.map((u) => u.title),
    daysBetween,
  });
  const pick = pickWeighted(pool, Math.random, lastSpin[0]?.title);
  if (!pick) throw new GachaError("ガチャに入れる献立が見つかりませんでした。");

  const row = must<{ id: string }>(
    await db()
      .from("gacha_spins")
      .insert({ date: today, member_id: memberId, title: pick.title, source: pick.source, wanted_food_id: pick.wantedFoodId, note: pick.note })
      .select("id")
      .single(),
  );
  return { result: { spinId: row.id, title: pick.title, source: pick.source, tag: pick.tag, note: pick.note }, left: await gachaLeft(today) };
}

export type GachaSpin = { id: string; date: string; member_id: number; title: string; source: GachaSource; wanted_food_id: string | null; meal_id: string | null };

export async function getSpin(id: string): Promise<GachaSpin | null> {
  const { data } = await db().from("gacha_spins").select("*").eq("id", id).maybeSingle();
  return (data as GachaSpin) ?? null;
}

/** date から7日分、朝昼夕のどれが登録済みか（献立の中身は返さない） */
export async function filledSlots(from: string, days = 7): Promise<Record<string, string[]>> {
  const rows = must<{ date: string; slot: string }[]>(await db().from("meals").select("date, slot").gte("date", from).lte("date", addDays(from, days - 1)));
  const out: Record<string, string[]> = {};
  for (const r of rows) (out[r.date] ??= []).push(r.slot);
  return out;
}
