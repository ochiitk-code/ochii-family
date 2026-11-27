// 日付はすべて日本時間（Asia/Tokyo）で扱う。サーバー（Vercel）はUTCで動くため、必ずここを通す。

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 日本時間の "YYYY-MM-DD" */
export function jstDate(d: Date = new Date()): string {
  return new Date(d.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 日本時間の "HH:MM" */
export function jstTime(d: Date): string {
  return new Date(d.getTime() + JST_OFFSET_MS).toISOString().slice(11, 16);
}

/** "YYYY-MM-DD" に日数を足す */
export function addDays(date: string, days: number): string {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
  return new Date(t + days * 86400000).toISOString().slice(0, 10);
}

/** 曜日番号（0=日曜） */
export function weekdayOf(date: string): number {
  return new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))).getUTCDay();
}

export function weekdayLabel(date: string): string {
  return WEEKDAYS[weekdayOf(date)];
}

/** "12/1（火）" */
export function formatMD(date: string): string {
  return `${+date.slice(5, 7)}/${+date.slice(8, 10)}（${weekdayLabel(date)}）`;
}

/** その日を含む週の月曜日 */
export function mondayOf(date: string): string {
  const wd = weekdayOf(date);
  return addDays(date, wd === 0 ? -6 : 1 - wd);
}

/** その月の1日 */
export function firstOfMonth(date: string): string {
  return date.slice(0, 8) + "01";
}

export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

/** 日本時間の "YYYY-MM-DD" の 00:00 をUTCのISO文字列にする */
export function jstStartOfDayIso(date: string): string {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - JST_OFFSET_MS;
  return new Date(t).toISOString();
}

export function isValidDate(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}
