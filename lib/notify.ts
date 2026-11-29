import "server-only";
import { db, must } from "./db";
import { env } from "./env";
import { getMembers } from "./members";
import { getSchedule } from "./schedule";
import { getRanking } from "./points";
import { getQuoteForDate } from "./quotes";
import { getTodayWeather } from "./weather";
import { getSettings } from "./settings";
import { pushToGroup } from "./line";
import { pushToMember } from "./push";
import { buildEveningPush, buildMorningMessage } from "./notify-core";
import { addDays, jstDate } from "./time";
import { getQuiz, listMeals, settleQuiz, settleWantedFoods } from "./meals";
import type { Todo } from "./types";

async function openTodos(): Promise<Todo[]> {
  return must(await db().from("todos").select("*").eq("status", "open"));
}

export async function composeMorning(date = jstDate()) {
  const [members, schedule, todos, shop, week, quote, weather, meals, quiz] = await Promise.all([
    getMembers(),
    getSchedule(date, date),
    openTodos(),
    db().from("shopping_items").select("assignee_id").eq("status", "open").then((r) => must<{ assignee_id: number | null }[]>(r)),
    getRanking("week", date),
    getQuoteForDate(date),
    getTodayWeather(),
    listMeals(date, date),
    getQuiz(date),
  ]);
  const title = (slot: string) => {
    const m = meals.find((x) => x.slot === slot);
    return m ? m.title + (m.sides ? `・${m.sides}` : "") : undefined;
  };
  return buildMorningMessage({
    date,
    weather,
    members,
    schedule,
    todos,
    shopping: { count: shop.length, assigneeIds: shop.map((s) => s.assignee_id).filter((x): x is number => x != null) },
    weekTop: week[0] ?? null,
    quote: quote ? { body: quote.body, source: quote.source } : null,
    appUrl: env.appUrl(),
    meals: {
      breakfast: title("breakfast"),
      lunch: title("lunch"),
      dinner: title("dinner"),
      dinnerQuiz: quiz && !quiz.settled ? quiz.choices : undefined,
    },
  });
}

async function log(kind: "morning" | "evening" | "test", ok: boolean, detail: string, lineCount = 0) {
  await db().from("notification_logs").insert({ kind, ok, detail: detail.slice(0, 2000), line_count: lineCount });
}

/** 朝6:45：LINE家族グループへ。同じ日に2回送らない */
export async function sendMorning({ force = false, kind = "morning" as "morning" | "test" } = {}) {
  const date = jstDate();
  if (!force) {
    const { count } = await db()
      .from("notification_logs")
      .select("id", { count: "exact", head: true })
      .eq("kind", "morning")
      .eq("ok", true)
      .gte("sent_at", new Date(Date.now() - 12 * 3600000).toISOString());
    if ((count ?? 0) > 0) return { skipped: true };
  }
  const s = await getSettings();
  if (!s.line_group_id) {
    await log(kind, false, "LINEグループが未登録です（ボットを家族グループに招待してください）");
    return { ok: false, error: "no_group" };
  }
  const text = await composeMorning(date);
  try {
    await pushToGroup(s.line_group_id, text);
    await log(kind, true, text, 1);
    return { ok: true };
  } catch (e) {
    await log(kind, false, (e as Error).message);
    return { ok: false, error: (e as Error).message };
  }
}

/** 夜20:00：各自の端末へプッシュ通知 */
export async function sendEvening() {
  const today = jstDate();
  const tomorrow = addDays(today, 1);
  // 先に答え合わせとリクエスト達成のポイントを付ける（MVPに反映させるため）
  let quizResult: Awaited<ReturnType<typeof settleQuiz>> = null;
  try {
    quizResult = await settleQuiz(today);
    await settleWantedFoods(today);
  } catch (e) {
    console.error("settle failed", e);
  }
  const [members, schedule, todos, todayRank, tomorrowMeals, s] = await Promise.all([
    getMembers(),
    getSchedule(tomorrow, tomorrow),
    openTodos(),
    getRanking("today", today),
    listMeals(tomorrow, tomorrow),
    getSettings(),
  ]);
  const tomorrowDinner = tomorrowMeals.find((m) => m.slot === "dinner")?.title ?? null;
  const winnerNames = (quizResult?.winners ?? []).map((id) => members.find((m) => m.id === id)?.name ?? "");
  const mvp = todayRank[0] && todayRank[0].points > 0 ? { name: members.find((m) => m.id === todayRank[0].memberId)!.name, points: todayRank[0].points } : null;
  const report: string[] = [];
  for (const m of members) {
    if (!m.notify_evening) continue;
    const payload = buildEveningPush({ tomorrow, member: m, memberCount: members.length, schedule, openTodos: todos, todayMvp: mvp,
      quiz: quizResult ? { answer: quizResult.answer, winnerNames, points: s.points_quiz, iWon: quizResult.winners.includes(m.id) } : null,
      tomorrowDinner,
    });
    const n = await pushToMember(m.id, payload);
    report.push(`${m.name}: ${n}台`);
  }
  await log("evening", true, report.join(" / "));
  return { ok: true, report };
}
