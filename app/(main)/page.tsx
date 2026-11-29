import Link from "next/link";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSchedule } from "@/lib/schedule";
import { listTodos } from "@/lib/todos";
import { getRanking } from "@/lib/points";
import { getQuoteForDate, QUOTE_KIND_LABEL } from "@/lib/quotes";
import { getTodayWeather } from "@/lib/weather";
import { formatMD, jstDate } from "@/lib/time";
import TodoRow from "@/components/TodoRow";
import DinnerQuiz from "@/components/DinnerQuiz";
import { getQuiz, listMeals } from "@/lib/meals";
import { getSettings } from "@/lib/settings";
import { isDinnerHidden, isQuizOpen, SLOT_LABEL, SLOTS } from "@/lib/meal-core";
import { GearIcon } from "@/components/Icons";
import type { Member, ScheduleItem } from "@/lib/types";

function greeting() {
  const h = (new Date().getUTCHours() + 9) % 24;
  return h < 10 ? "おはよう" : h < 17 ? "こんにちは" : "おかえり";
}

function who(item: ScheduleItem, mm: Map<number, Member>) {
  if (item.memberIds.length === 0 || item.memberIds.length === mm.size) return "家族";
  return item.memberIds.map((id) => mm.get(id)?.name).join("・");
}

// AIの呼び出しを含むので長めに待つ
export const maxDuration = 60;

export default async function HomePage() {
  const me = await requireMember();
  const today = jstDate();
  const [members, schedule, todos, ranking, quote, weather, shopCount, meals, quiz, settings] = await Promise.all([
    getMembers(),
    getSchedule(today, today),
    listTodos({ assigneeId: me.id }),
    getRanking("week", today),
    getQuoteForDate(today),
    getTodayWeather(),
    db().from("shopping_items").select("id", { count: "exact", head: true }).eq("status", "open"),
    listMeals(today, today),
    getQuiz(today),
    getSettings(),
  ]);
  const knowers = quiz?.knower_ids ?? [];
  const quizOpen = !!quiz && !quiz.settled && isQuizOpen(today);
  const canAnswer = quizOpen && !knowers.includes(me.id);
  const mm = memberMap(members);
  const myTodos = todos.filter((t) => t.status === "open" || (t.completed_at && jstDate(new Date(t.completed_at)) === today)).slice(0, 5);

  return (
    <main className="page">
      <header className="row between" style={{ alignItems: "flex-end", padding: "0 4px" }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="small muted">{formatMD(today).replace("/", "月").replace("（", "日（")}</span>
          <h1 className="title-xl">{greeting()}、{me.name}</h1>
        </div>
        <div className="row small muted" style={{ gap: 2 }}>
          {weather && <span>小金井 {weather.label} {weather.max}℃／{weather.min}℃</span>}
          <Link href="/settings" aria-label="設定" className="row" style={{ width: 44, height: 44, justifyContent: "center", color: "var(--muted)" }}><GearIcon /></Link>
        </div>
      </header>

      {quote && (
        <section className="card accent">
          <span className="small" style={{ opacity: 0.85 }}>今日の一言</span>
          <p style={{ margin: 0, fontFamily: "var(--font-head)", fontSize: 19, fontWeight: 700 }}>「{quote.body}」</p>
          <span className="small" style={{ opacity: 0.85 }}>{quote.source ?? QUOTE_KIND_LABEL[quote.kind]}</span>
        </section>
      )}

      <section className="card">
        <div className="row between">
          <h2 className="h2">今日のごはん</h2>
          <Link href="/gohan" className="small">献立を見る</Link>
        </div>
        <div className="stack" style={{ gap: 4, fontSize: 14 }}>
          {SLOTS.map((slot) => {
            const m = meals.find((x) => x.slot === slot);
            const hidden = m && isDinnerHidden(m, me.id, knowers);
            return (
              <div key={slot} className="row" style={{ gap: 8 }}>
                <span className="muted" style={{ width: 18 }}>{SLOT_LABEL[slot]}</span>
                {!m ? (
                  <Link href={`/gohan/meal?date=${today}&slot=${slot}`} className="small muted">未定（登録する）</Link>
                ) : hidden ? (
                  <span className="small" style={{ color: "#92400E", fontWeight: 700 }}>？？？（18:00に公開）</span>
                ) : (
                  <span style={{ fontWeight: slot === "dinner" ? 700 : 400 }}>{m.title}{m.sides && <span className="muted small">・{m.sides}</span>}</span>
                )}
              </div>
            );
          })}
        </div>
        {canAnswer && quiz && (
          <DinnerQuiz
            date={today}
            choices={quiz.choices}
            myChoice={quiz.answers.find((a) => a.member_id === me.id)?.choice ?? null}
            answeredNames={quiz.answers.map((a) => mm.get(a.member_id)?.name ?? "").filter(Boolean)}
            points={settings.points_quiz}
          />
        )}
        {quizOpen && !canAnswer && <span className="tiny muted">夕食当てクイズ開催中（あなたは答えを知っているので出題側です）。回答：{quiz!.answers.length}人</span>}
      </section>

      <section className="card">
        <div className="row between">
          <h2 className="h2">今日の家族の予定</h2>
          <Link href="/calendar" className="small">カレンダー</Link>
        </div>
        {schedule.length === 0 && <span className="small muted">今日の予定はありません</span>}
        {schedule.map((it) => (
          <div key={it.key} className="sched">
            <span className="time">{it.allDay ? "終日" : it.startTime}</span>
            <span className="bar" style={{ background: it.memberIds.length === 1 ? mm.get(it.memberIds[0])?.color : "#0F766E" }} />
            <div className="stack grow" style={{ gap: 2 }}>
              <span style={{ fontSize: 14 }}>{who(it, mm)}　{it.title}</span>
              {it.items ? (
                <span className="small" style={{ color: "var(--warn)" }}>持ち物：{it.items}</span>
              ) : (
                <span className="tiny muted">{it.source === "google" ? "Google" : it.recurring ? "アプリ・繰り返し" : "アプリ"}</span>
              )}
            </div>
          </div>
        ))}
      </section>

      <section className="card" style={{ gap: 0 }}>
        <div className="row between" style={{ marginBottom: 4 }}>
          <h2 className="h2">わたしのToDo</h2>
          <Link href="/todo" className="small">すべて見る</Link>
        </div>
        {myTodos.length === 0 && <span className="small muted" style={{ padding: "8px 0" }}>ToDoはありません</span>}
        {myTodos.map((t) => <TodoRow key={t.id} t={t} members={mm} back="home" />)}
      </section>

      <Link href="/shopping" className="card row between" style={{ flexDirection: "row", color: "var(--ink)" }}>
        <span className="h2">買い物リスト</span>
        <span className="small muted">残り{shopCount.count ?? 0}件</span>
      </Link>

      <section className="card">
        <div className="row between">
          <h2 className="h2">今週のランキング</h2>
          <Link href="/points" className="small">ポイント詳細</Link>
        </div>
        <div className="ranking">
          {ranking.map((r) => {
            const m = mm.get(r.memberId)!;
            return (
              <div key={r.memberId}>
                <span className="avatar lg" style={{ background: m.color_bg, color: m.color_fg, width: 40, height: 40 }}>{m.short_name}</span>
                <span style={{ fontWeight: 700 }}>{r.rank}位</span>
                <span className="muted">{r.points}pt</span>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
