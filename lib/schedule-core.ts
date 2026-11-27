// 予定の展開・統合（DBに触らない純粋なロジック。テスト対象）
import { addDays, daysBetween, jstDate, jstTime, weekdayOf } from "./time";
import type { AppEvent, GoogleEventRow, ScheduleItem } from "./types";

const hm = (t: string | null) => (t ? t.slice(0, 5) : null);

/** アプリ独自の予定を、期間内の日ごとに展開する（繰り返し対応） */
export function expandAppEvents(events: AppEvent[], from: string, to: string): ScheduleItem[] {
  const out: ScheduleItem[] = [];
  for (const ev of events) {
    const until = ev.recurrence_until && ev.recurrence_until < to ? ev.recurrence_until : to;
    const dates: string[] = [];
    if (ev.recurrence === "none") {
      if (ev.start_date >= from && ev.start_date <= to) dates.push(ev.start_date);
    } else {
      let d = ev.start_date > from ? ev.start_date : from;
      const wd = weekdayOf(ev.start_date);
      for (; d <= until; d = addDays(d, 1)) {
        if (d < ev.start_date) continue;
        if (ev.recurrence === "daily" || weekdayOf(d) === wd) dates.push(d);
      }
    }
    for (const date of dates) {
      out.push({
        key: `app:${ev.id}:${date}`,
        source: "app",
        refId: ev.id,
        date,
        title: ev.title,
        allDay: ev.all_day,
        startTime: ev.all_day ? null : hm(ev.start_time),
        endTime: ev.all_day ? null : hm(ev.end_time),
        memberIds: ev.member_ids ?? [],
        items: ev.items,
        memo: ev.memo,
        recurring: ev.recurrence !== "none",
      });
    }
  }
  return out;
}

/**
 * Googleの予定を日ごとに展開する。
 * 同じ予定（iCalUID＋開始）が複数のカレンダーから取り込まれた場合は1件にまとめ、対象メンバーを合算する。
 */
export function expandGoogleEvents(
  rows: GoogleEventRow[],
  sourceMembers: Map<string, number[]>,
  from: string,
  to: string,
): ScheduleItem[] {
  const merged = new Map<string, ScheduleItem>();
  for (const r of rows) {
    const members = sourceMembers.get(r.source_id) ?? [];
    // 終日予定の end_date は「翌日」なので、その前日まで
    const lastDate = r.all_day ? addDays(r.end_date, -1) : r.end_date;
    const span = Math.max(0, daysBetween(r.start_date, lastDate < r.start_date ? r.start_date : lastDate));
    for (let i = 0; i <= span; i++) {
      const date = addDays(r.start_date, i);
      if (date < from || date > to) continue;
      const startTime = !r.all_day && r.start_at && i === 0 ? jstTime(new Date(r.start_at)) : null;
      const endTime = !r.all_day && r.end_at && date === jstDate(new Date(r.end_at)) ? jstTime(new Date(r.end_at)) : null;
      const dedupeKey = `${r.ical_uid ?? r.source_id + r.google_event_id}:${r.start_at ?? r.start_date}:${date}`;
      const existing = merged.get(dedupeKey);
      if (existing) {
        existing.memberIds = Array.from(new Set([...existing.memberIds, ...members])).sort();
        existing.items = existing.items ?? r.items;
        existing.memo = existing.memo ?? r.memo;
        continue;
      }
      merged.set(dedupeKey, {
        key: `g:${r.id}:${date}`,
        source: "google",
        refId: r.id,
        date,
        title: r.title,
        allDay: r.all_day || (i > 0 && !startTime),
        startTime,
        endTime,
        memberIds: [...members].sort(),
        items: r.items,
        memo: r.memo,
        recurring: false,
      });
    }
  }
  return Array.from(merged.values());
}

/** 日付→時刻順（終日が先） */
export function sortSchedule(items: ScheduleItem[]): ScheduleItem[] {
  return [...items].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    return (a.startTime ?? "").localeCompare(b.startTime ?? "");
  });
}

export function filterByMember(items: ScheduleItem[], memberId: number | null): ScheduleItem[] {
  if (memberId == null) return items;
  // 対象メンバーが空の予定は「家族全員」とみなす
  return items.filter((i) => i.memberIds.length === 0 || i.memberIds.includes(memberId));
}
