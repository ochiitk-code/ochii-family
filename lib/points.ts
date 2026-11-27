import "server-only";
import { db, must } from "./db";
import { jstStartOfDayIso, mondayOf, jstDate, addDays, firstOfMonth } from "./time";
import { rankMembers, type PointLog } from "./points-core";
import { getMembers } from "./members";

export async function addPoints(memberId: number, points: number, kind: string, reason: string, refId?: string) {
  if (points === 0) return;
  must(await db().from("point_logs").insert({ member_id: memberId, points, kind, reason, ref_id: refId ?? null }));
}

/** 指定の種類で、今日すでに付与済みか */
export async function hasPointsToday(memberId: number, kind: string): Promise<boolean> {
  const today = jstDate();
  const { count } = await db()
    .from("point_logs")
    .select("id", { count: "exact", head: true })
    .eq("member_id", memberId)
    .eq("kind", kind)
    .gt("points", 0)
    .gte("created_at", jstStartOfDayIso(today))
    .lt("created_at", jstStartOfDayIso(addDays(today, 1)));
  return (count ?? 0) > 0;
}

export async function countPointsSince(memberId: number, kind: string, sinceDate: string): Promise<number> {
  const { count } = await db()
    .from("point_logs")
    .select("id", { count: "exact", head: true })
    .eq("member_id", memberId)
    .eq("kind", kind)
    .gt("points", 0)
    .gte("created_at", jstStartOfDayIso(sinceDate));
  return count ?? 0;
}

async function logsBetween(from: string, to: string): Promise<PointLog[]> {
  return must(
    await db()
      .from("point_logs")
      .select("member_id, points, created_at, kind")
      .gte("created_at", jstStartOfDayIso(from))
      .lt("created_at", jstStartOfDayIso(to)),
  );
}

export async function getRanking(period: "week" | "month" | "today", today = jstDate()) {
  const from = period === "week" ? mondayOf(today) : period === "month" ? firstOfMonth(today) : today;
  const to =
    period === "week"
      ? addDays(from, 7)
      : period === "month"
        ? addDays(firstOfMonth(addDays(from, 32)), 0)
        : addDays(today, 1);
  const members = await getMembers();
  const logs = await logsBetween(from, to);
  return rankMembers(
    members.map((m) => m.id),
    logs.map((l) => ({ ...l, created_at: new Date(l.created_at).toISOString() })),
    new Date(jstStartOfDayIso(from)).toISOString(),
    new Date(jstStartOfDayIso(to)).toISOString(),
  );
}

export async function getTotalPoints(memberId: number): Promise<number> {
  const rows = must<{ points: number }[]>(await db().from("point_logs").select("points").eq("member_id", memberId));
  return rows.reduce((s, r) => s + r.points, 0);
}

export async function getPointHistory(limit = 50) {
  return must<{ id: number; member_id: number; points: number; reason: string; created_at: string }[]>(
    await db().from("point_logs").select("id, member_id, points, reason, created_at").order("created_at", { ascending: false }).limit(limit),
  );
}
