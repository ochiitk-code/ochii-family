import "server-only";
import { db, must } from "./db";
import { expandAppEvents, expandGoogleEvents, sortSchedule } from "./schedule-core";
import type { AppEvent, GoogleEventRow, ScheduleItem } from "./types";

/** 期間内の家族の予定（アプリ独自＋Google）をまとめて取得 */
export async function getSchedule(from: string, to: string): Promise<ScheduleItem[]> {
  const [appEvents, gRows, sources] = await Promise.all([
    db()
      .from("events")
      .select("*")
      .or(`and(recurrence.eq.none,start_date.gte.${from},start_date.lte.${to}),and(recurrence.neq.none,start_date.lte.${to})`)
      .then((r) => must<AppEvent[]>(r)),
    db()
      .from("google_events")
      .select("*")
      .lte("start_date", to)
      .gte("end_date", from)
      .then((r) => must<GoogleEventRow[]>(r)),
    db()
      .from("calendar_sources")
      .select("id, member_ids, enabled")
      .then((r) => must<{ id: string; member_ids: number[]; enabled: boolean }[]>(r)),
  ]);
  const enabled = sources.filter((s) => s.enabled);
  const sourceMembers = new Map(enabled.map((s) => [s.id, s.member_ids]));
  const gVisible = gRows.filter((r) => sourceMembers.has(r.source_id));
  return sortSchedule([
    ...expandAppEvents(appEvents, from, to),
    ...expandGoogleEvents(gVisible, sourceMembers, from, to),
  ]);
}
