// 通知の文面づくり（純粋ロジック。テスト対象）
import { formatMD } from "./time";
import type { Member, ScheduleItem, Todo } from "./types";
import type { Weather } from "./weather";

export type MorningInput = {
  date: string;
  weather: Weather | null;
  members: Member[];
  schedule: ScheduleItem[];
  todos: Todo[]; // 未完了のToDo（全員分）
  shopping: { count: number; assigneeIds: number[] };
  weekTop: { memberId: number; points: number } | null;
  quote: { body: string; source: string | null } | null;
  appUrl: string;
  /** 今日のごはん。dinnerQuiz があるときは夕食名は出さない */
  meals?: { breakfast?: string; lunch?: string; dinner?: string; dinnerQuiz?: string[] };
};

const isFamily = (it: ScheduleItem, total: number) => it.memberIds.length === 0 || it.memberIds.length === total || it.memberIds.length > 1;

function timeOf(it: ScheduleItem) {
  return it.allDay ? "" : it.startTime ?? "";
}

/** 朝のLINE通知（家族グループ宛て） */
export function buildMorningMessage(x: MorningInput): string {
  const name = new Map(x.members.map((m) => [m.id, m.name]));
  const lines: string[] = [];
  lines.push(`☀️ おはよう！${formatMD(x.date)}の落井家`);
  if (x.weather) {
    const rain = x.weather.rainChance != null ? `（降水確率${x.weather.rainChance}%）` : "";
    const w = x.weather;
    if (w.blocks?.length) {
      lines.push(`🌤 小金井 ${w.max}℃／${w.min}℃${rain}`);
      lines.push(w.blocks.map((b) => `${b.from}-${b.to}時${b.icon}${b.rainChance != null && b.rainChance >= 30 ? `${b.rainChance}%` : ""}`).join(" "));
    } else {
      lines.push(`🌤 小金井 ${w.label} ${w.max}℃／${w.min}℃${rain}`);
    }
  }

  // 予定：家族の予定 → メンバーごと
  const sched: string[] = [];
  const family = x.schedule.filter((it) => isFamily(it, x.members.length));
  for (const it of family) {
    const label = it.memberIds.length > 1 && it.memberIds.length < x.members.length ? it.memberIds.map((id) => name.get(id)).join("・") : "家族";
    const t = timeOf(it);
    sched.push(`・${label} ${t ? t + " " : ""}${it.title}${it.items ? `（持ち物：${it.items}）` : ""}`);
  }
  for (const m of x.members) {
    const mine = x.schedule.filter((it) => it.memberIds.length === 1 && it.memberIds[0] === m.id);
    if (!mine.length) continue;
    const parts = mine.map((it) => `${timeOf(it) ? timeOf(it) + " " : ""}${it.title}`);
    sched.push(`・${m.name} ${parts.join("／")}`);
    const items = mine.map((it) => it.items).filter(Boolean);
    if (items.length) sched.push(`　持ち物：${items.join("、")}`);
  }
  lines.push("", "📅 今日の予定");
  lines.push(...(sched.length ? sched : ["・予定はありません"]));

  const due = x.todos.filter((t) => t.status === "open" && t.due_date && t.due_date <= x.date);
  if (due.length) {
    lines.push("", "✅ 今日が期限のToDo");
    for (const m of x.members) {
      for (const t of due.filter((t) => t.assignee_id === m.id)) {
        lines.push(`・${m.name} ${t.title}（${t.points}pt${t.due_date! < x.date ? "・期限切れ" : ""}）`);
      }
    }
  }

  if (x.meals) {
    const g = x.meals;
    const rows: string[] = [];
    if (g.breakfast) rows.push(`・朝 ${g.breakfast}`);
    if (g.lunch) rows.push(`・昼 ${g.lunch}`);
    if (g.dinnerQuiz?.length) {
      rows.push("・夕 ？？？ 夕食当てクイズ開催中！");
      rows.push(`　${g.dinnerQuiz.map((c, i) => `${"ABCD"[i]}.${c}`).join("　")}`);
      rows.push("　18:00までにアプリで予想してね");
    } else rows.push(`・夕 ${g.dinner ?? "未定"}`);
    lines.push("", "🍚 今日のごはん", ...rows);
  }

  if (x.shopping.count > 0) {
    const who = [...new Set(x.shopping.assigneeIds)].map((id) => name.get(id)).filter(Boolean);
    lines.push("", `🛒 買い物リスト ${x.shopping.count}件${who.length ? `（担当：${who.join("・")}）` : ""}`);
  }

  if (x.weekTop && x.weekTop.points > 0) {
    lines.push("", `👑 今週のトップ：${name.get(x.weekTop.memberId)} ${x.weekTop.points}pt`);
  }

  if (x.quote) {
    lines.push("", "💬 今日の一言", `「${x.quote.body}」${x.quote.source ? `（${x.quote.source}）` : ""}`);
  }

  lines.push("", `▶ アプリを開く ${x.appUrl}`);
  return lines.join("\n");
}

export type EveningInput = {
  tomorrow: string;
  member: Member;
  memberCount: number;
  schedule: ScheduleItem[]; // 明日の予定（全員分）
  openTodos: Todo[]; // 未完了（全員分）
  todayMvp: { name: string; points: number } | null;
  /** 今夜のクイズ結果 */
  quiz?: { answer: string; winnerNames: string[]; points: number; iWon: boolean } | null;
  /** 明日の夕食（未登録なら null） */
  tomorrowDinner?: string | null;
};

/** 夜のプッシュ通知（メンバーごと。その人に関係する分だけ） */
export function buildEveningPush(x: EveningInput): { title: string; body: string; url: string } {
  const mine = x.schedule.filter((it) => it.memberIds.length === 0 || it.memberIds.includes(x.member.id));
  const items = mine.filter((it) => it.items).length;
  const todos = x.openTodos.filter((t) => t.assignee_id === x.member.id && (!t.due_date || t.due_date <= x.tomorrow)).length;
  const parts: string[] = [];
  if (x.quiz) {
    parts.push(
      x.quiz.iWon
        ? `🎉 クイズ正解！今夜は「${x.quiz.answer}」でした（+${x.quiz.points}pt）。`
        : `今夜の夕食は「${x.quiz.answer}」でした。${x.quiz.winnerNames.length ? `正解：${x.quiz.winnerNames.join("・")}。` : "正解者なし。"}`,
    );
  }
  parts.push(mine.length ? `明日${formatMD(x.tomorrow)}は予定${mine.length}件${items ? `・持ち物${items}件` : ""}。` : `明日${formatMD(x.tomorrow)}の予定はありません。`);
  if (todos) parts.push(`未完了のToDoが${todos}件あります。`);
  if (x.tomorrowDinner === null) parts.push("明日の夕食はまだ未定です。");
  if (x.todayMvp && x.todayMvp.points > 0) parts.push(`今日のMVPは${x.todayMvp.name}（+${x.todayMvp.points}pt）`);
  return { title: "🌙 明日の準備", body: parts.join(""), url: `/calendar?date=${x.tomorrow}` };
}
