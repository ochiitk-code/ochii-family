// ポイント計算（純粋ロジック）
import { addDays, mondayOf } from "./time";

export type PointLog = { member_id: number; points: number; created_at: string; kind?: string };

/** ToDoの既定ポイント：家族から頼まれた（作成者≠担当者）なら依頼ポイント、自分用なら自分用ポイント */
export function defaultTodoPoints(createdBy: number, assigneeId: number, s: { points_request: number; points_self: number }) {
  return createdBy === assigneeId ? s.points_self : s.points_request;
}

/** 期間（日本時間の日付）で合計し、順位を付ける。同点は同順位 */
export function rankMembers(memberIds: number[], logs: PointLog[], fromIso: string, toIso: string) {
  const totals = new Map(memberIds.map((id) => [id, 0]));
  for (const l of logs) {
    if (l.created_at >= fromIso && l.created_at < toIso && totals.has(l.member_id)) {
      totals.set(l.member_id, (totals.get(l.member_id) ?? 0) + l.points);
    }
  }
  const sorted = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  let rank = 0;
  let prev: number | null = null;
  return sorted.map(([memberId, points], i) => {
    if (points !== prev) rank = i + 1;
    prev = points;
    return { memberId, points, rank };
  });
}

/** 今週（月曜〜日曜）の範囲 */
export function weekRange(today: string) {
  const mon = mondayOf(today);
  return { from: mon, to: addDays(mon, 7) };
}
