// Google Calendar APIのレスポンスを、DBに保存する形へ変換（純粋ロジック）
import { addDays, jstDate, jstTime } from "./time";

export type GEvent = {
  id: string;
  iCalUID?: string;
  status?: string;
  summary?: string;
  location?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

export function toRow(sourceId: string, e: GEvent) {
  if (e.status === "cancelled" || !e.start) return null;
  const allDay = !!e.start.date;
  if (allDay) {
    const start = e.start.date!;
    const end = e.end?.date ?? addDays(start, 1); // 終日の終了日は「翌日」（Googleの仕様）
    return { source_id: sourceId, google_event_id: e.id, ical_uid: e.iCalUID ?? null, title: e.summary || "（タイトルなし）", all_day: true, start_at: null, end_at: null, start_date: start, end_date: end, location: e.location ?? null };
  }
  const s = new Date(e.start.dateTime!);
  const en = e.end?.dateTime ? new Date(e.end.dateTime) : s;
  let endDate = jstDate(en);
  // 0:00ちょうどに終わる予定は前日までの予定として扱う
  if (jstTime(en) === "00:00" && endDate > jstDate(s)) endDate = addDays(endDate, -1);
  return { source_id: sourceId, google_event_id: e.id, ical_uid: e.iCalUID ?? null, title: e.summary || "（タイトルなし）", all_day: false, start_at: s.toISOString(), end_at: en.toISOString(), start_date: jstDate(s), end_date: endDate, location: e.location ?? null };
}
