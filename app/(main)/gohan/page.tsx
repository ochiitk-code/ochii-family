import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import { getQuiz, listMeals, type Meal } from "@/lib/meals";
import DinnerQuiz from "@/components/DinnerQuiz";
import { isDinnerHidden, isQuizOpen, SLOT_LABEL, SLOTS } from "@/lib/meal-core";
import { addDays, isValidDate, jstDate, mondayOf, weekdayLabel, weekdayOf } from "@/lib/time";
import GohanTabs from "@/components/GohanTabs";
import { ChevronLeft, ChevronRight, SparkIcon } from "@/components/Icons";

// AIの呼び出しを含むので長めに待つ
export const maxDuration = 60;

export default async function GohanPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const me = await requireMember();
  const { date } = await searchParams;
  const today = jstDate();
  const base = isValidDate(date) ? date : today;
  const from = mondayOf(base);
  const to = addDays(from, 6);
  const [members, s, meals, quizzes, wanted, todayQuiz] = await Promise.all([
    getMembers(),
    getSettings(),
    listMeals(from, to),
    db().from("meal_quizzes").select("date, knower_ids").gte("date", from).lte("date", to).then((r) => must<{ date: string; knower_ids: number[] }[]>(r)),
    db().from("wanted_foods").select("id, created_by").then((r) => must<{ id: string; created_by: number }[]>(r)),
    getQuiz(today),
  ]);
  const quizOpen = !!todayQuiz && !todayQuiz.settled && isQuizOpen(today);
  const canAnswer = quizOpen && !todayQuiz!.knower_ids.includes(me.id);
  const mm = memberMap(members);
  const knowers = new Map(quizzes.map((q) => [q.date, q.knower_ids]));
  const wantedBy = new Map(wanted.map((w) => [w.id, w.created_by]));
  const byKey = new Map(meals.map((m) => [`${m.date}:${m.slot}`, m]));

  const cell = (d: string, slot: (typeof SLOTS)[number]) => {
    const m: Meal | undefined = byKey.get(`${d}:${slot}`);
    const href = `/gohan/meal?date=${d}&slot=${slot}`;
    if (!m) {
      if (d < today) return <span className="small muted">—</span>;
      return <Link href={href} className="small" style={{ border: "1px dashed #C9C0B2", borderRadius: 8, padding: "2px 10px" }}>＋ 登録</Link>;
    }
    if (isDinnerHidden(m, me.id, knowers.get(d) ?? [])) {
      return <span className="tag" style={{ background: "#FEF3C7", color: "#92400E", fontWeight: 700, fontSize: 12 }}>クイズ中・{d === today ? "18:00" : `${+d.slice(5, 7)}/${+d.slice(8)} 18:00`}に公開</span>;
    }
    const req = m.wanted_food_id ? mm.get(wantedBy.get(m.wanted_food_id) ?? 0) : undefined;
    return (
      <Link href={href} className="row wrap" style={{ gap: 6, color: "var(--ink)" }}>
        <span style={{ fontWeight: slot === "dinner" ? 700 : 400 }}>{m.title}</span>
        {m.sides && <span className="muted">・{m.sides}</span>}
        {req && <span className="tag" style={{ background: req.color_bg, color: req.color_fg }}>{req.name}のリクエスト</span>}
      </Link>
    );
  };

  return (
    <main className="page">
      <GohanTabs active="menu" />
      {quizOpen && todayQuiz && (
        <section className="card" style={{ border: "2px solid #F59E0B" }}>
          <h2 className="h2">夕食当てクイズ</h2>
          {canAnswer ? (
            <DinnerQuiz
              date={today}
              choices={todayQuiz.choices}
              myChoice={todayQuiz.answers.find((a) => a.member_id === me.id)?.choice ?? null}
              answeredNames={todayQuiz.answers.map((a) => mm.get(a.member_id)?.name ?? "").filter(Boolean)}
              points={s.points_quiz}
            />
          ) : (
            <span className="small muted">あなたは今夜の夕食を知っているので出題側です。回答：{todayQuiz.answers.length}人</span>
          )}
        </section>
      )}
      <div className="row between" style={{ padding: "0 4px" }}>
        <div className="row" style={{ gap: 2 }}>
          <Link href={`/gohan?date=${addDays(from, -7)}`} aria-label="前の週" className="btn sm" style={{ padding: "0 8px" }}><ChevronLeft /></Link>
          <strong style={{ padding: "0 6px" }}>{+from.slice(5, 7)}/{+from.slice(8)} – {+to.slice(5, 7)}/{+to.slice(8)}</strong>
          <Link href={`/gohan?date=${addDays(from, 7)}`} aria-label="次の週" className="btn sm" style={{ padding: "0 8px" }}><ChevronRight /></Link>
        </div>
        <span className="tiny muted">登録すると +{s.points_meal}pt（1日1回）</span>
      </div>

      {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
        const isToday = d === today;
        const wd = weekdayOf(d);
        return (
          <section key={d} className={isToday ? "card today" : "card"} style={{ flexDirection: "row", gap: 12, padding: "10px 12px" }}>
            <div className="stack" style={{ width: 34, alignItems: "center" }}>
              <span className="tiny" style={{ color: isToday ? "var(--accent)" : wd === 0 ? "#B91C1C" : wd === 6 ? "#1D4ED8" : "var(--muted)", fontWeight: isToday ? 700 : 400 }}>{isToday ? "今日" : weekdayLabel(d)}</span>
              <span style={{ fontSize: 18, fontWeight: 700, color: isToday ? "var(--accent)" : undefined }}>{+d.slice(8)}</span>
            </div>
            <div className="stack grow" style={{ gap: 6, fontSize: 13 }}>
              {SLOTS.map((slot) => (
                <div key={slot} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                  <span className="muted" style={{ width: 18, flexShrink: 0, lineHeight: "22px" }}>{SLOT_LABEL[slot]}</span>
                  <div className="grow" style={{ lineHeight: "22px" }}>{cell(d, slot)}</div>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <Link href="/gohan/ask" className="fab"><SparkIcon />AIに相談</Link>
    </main>
  );
}
