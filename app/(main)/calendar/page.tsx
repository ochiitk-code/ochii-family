import Link from "next/link";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSchedule } from "@/lib/schedule";
import { filterByMember } from "@/lib/schedule-core";
import { addDays, firstOfMonth, isValidDate, jstDate, mondayOf, weekdayLabel, weekdayOf } from "@/lib/time";
import { ChevronLeft, ChevronRight, PlusIcon } from "@/components/Icons";
import type { Member, ScheduleItem } from "@/lib/types";

type SP = { view?: string; date?: string; m?: string };

function q(sp: SP, patch: Partial<SP>) {
  const p = new URLSearchParams();
  const merged = { ...sp, ...patch };
  for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/calendar?${s}` : "/calendar";
}

function barColor(item: ScheduleItem, mm: Map<number, Member>) {
  if (item.memberIds.length === 1) return mm.get(item.memberIds[0])?.color ?? "#57606A";
  return "#0F766E"; // 複数人・家族
}

function who(item: ScheduleItem, mm: Map<number, Member>) {
  if (item.memberIds.length === 0 || item.memberIds.length === mm.size) return "家族";
  return item.memberIds.map((id) => mm.get(id)?.name).join("・");
}

function href(item: ScheduleItem) {
  return item.source === "app" ? `/calendar/event/${item.refId}` : `/calendar/google/${item.refId}`;
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireMember();
  const sp = await searchParams;
  const view = sp.view === "month" ? "month" : "week";
  const today = jstDate();
  const base = isValidDate(sp.date) ? sp.date : today;
  const memberId = sp.m ? Number(sp.m) : null;
  const members = await getMembers();
  const mm = memberMap(members);

  // 週表示は「表示する日から7日間」（ふだんは今日から1週間）
  const from = view === "week" ? base : mondayOf(firstOfMonth(base));
  const to = view === "week" ? addDays(from, 6) : addDays(mondayOf(addDays(firstOfMonth(addDays(firstOfMonth(base), 32)), -1)), 6);
  const [items, lastSync] = await Promise.all([
    getSchedule(from, to).then((s) => filterByMember(s, memberId)),
    db().from("calendar_sources").select("last_synced_at").eq("enabled", true).order("last_synced_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const byDate = new Map<string, ScheduleItem[]>();
  for (const it of items) byDate.set(it.date, [...(byDate.get(it.date) ?? []), it]);

  const prev = view === "week" ? addDays(base, -7) : addDays(firstOfMonth(base), -1);
  const next = view === "week" ? addDays(base, 7) : addDays(firstOfMonth(base), 32);
  const title = view === "week" ? `${+from.slice(5, 7)}/${+from.slice(8)} – ${+to.slice(5, 7)}/${+to.slice(8)}` : `${base.slice(0, 4)}年${+base.slice(5, 7)}月`;
  const syncedAt = lastSync.data?.last_synced_at as string | undefined;
  const syncMin = syncedAt ? Math.max(0, Math.round((Date.now() - Date.parse(syncedAt)) / 60000)) : null;

  return (
    <main className="page">
      <div className="page-head">
        <div className="row" style={{ gap: 2 }}>
          <Link href={q(sp, { date: prev })} aria-label="前へ" className="btn sm" style={{ padding: "0 8px" }}><ChevronLeft /></Link>
          <h1 className="title" style={{ fontSize: 21, padding: "0 6px" }}>{title}</h1>
          <Link href={q(sp, { date: next })} aria-label="次へ" className="btn sm" style={{ padding: "0 8px" }}><ChevronRight /></Link>
        </div>
        <div className="segment" style={{ width: 104 }}>
          <Link href={q(sp, { view: undefined, date: undefined })} className={view === "week" ? "on" : ""}>週</Link>
          <Link href={q(sp, { view: "month" })} className={view === "month" ? "on" : ""}>月</Link>
        </div>
      </div>
      <nav className="chips" aria-label="メンバーで絞り込み">
        <Link href={q(sp, { m: undefined })} className={memberId == null ? "chip on" : "chip"}>全員</Link>
        {members.map((m) => (
          <Link key={m.id} href={q(sp, { m: String(m.id) })} className={memberId === m.id ? "chip on" : "chip"}>
            <span className="dot" style={{ background: m.color }} />{m.name}
          </Link>
        ))}
      </nav>
      <div className="row between tiny muted" style={{ padding: "0 4px" }}>
        <span>{syncMin != null ? `Googleカレンダー　${syncMin < 1 ? "たった今" : `${syncMin}分前`}に同期` : "Googleカレンダーは未連携（設定から連携できます）"}</span>
        {base !== today && <Link href={q(sp, { date: undefined })}>今日へ</Link>}
      </div>

      {view === "week" &&
        Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => {
          const list = byDate.get(d) ?? [];
          const wd = weekdayOf(d);
          const isToday = d === today;
          return (
            <section key={d} className={isToday ? "card today" : "card"} style={{ flexDirection: "row", gap: 12, padding: "10px 12px" }}>
              <Link href={`/calendar/new?date=${d}`} className="stack" style={{ width: 36, alignItems: "center", color: "inherit" }} aria-label={`${d}に予定を追加`}>
                <span className="tiny" style={{ color: isToday ? "var(--accent)" : wd === 0 ? "#B91C1C" : wd === 6 ? "#1D4ED8" : "var(--muted)", fontWeight: isToday ? 700 : 400 }}>{isToday ? "今日" : weekdayLabel(d)}</span>
                <span style={{ fontSize: 18, fontWeight: 700, color: isToday ? "var(--accent)" : undefined }}>{+d.slice(8)}</span>
              </Link>
              <div className="stack grow" style={{ gap: 6, justifyContent: "center" }}>
                {list.length === 0 && <span className="small muted">予定なし</span>}
                {list.map((it) => (
                  <Link key={it.key} href={href(it)} className="row" style={{ gap: 8, fontSize: 13, color: "var(--ink)", alignItems: "stretch" }}>
                    <span style={{ width: 4, borderRadius: 2, background: barColor(it, mm), flexShrink: 0 }} />
                    <span className="muted" style={{ width: 40, flexShrink: 0 }}>{it.allDay ? "終日" : it.startTime ?? ""}</span>
                    <span className="grow">
                      {who(it, mm)}　{it.title}
                      {it.items ? `（${it.items}）` : ""}
                      {it.source === "google" && <span className="tiny muted">　G</span>}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}

      {view === "month" && (
        <section className="month" aria-label="月のカレンダー">
          {["月", "火", "水", "木", "金", "土", "日"].map((w) => <div key={w} className="dow">{w}</div>)}
          {Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1 }, (_, i) => addDays(from, i)).map((d) => {
            const list = byDate.get(d) ?? [];
            const other = d.slice(0, 7) !== base.slice(0, 7);
            return (
              <Link key={d} href={q(sp, { view: undefined, date: d })} className={`cell${other ? " other" : ""}${d === today ? " today" : ""}`}>
                <span className="num">{+d.slice(8)}</span>
                {list.slice(0, 3).map((it) => (
                  <span key={it.key} className="ev" style={{ borderColor: barColor(it, mm) }}>{it.title}</span>
                ))}
                {list.length > 3 && <span className="muted">+{list.length - 3}</span>}
              </Link>
            );
          })}
        </section>
      )}

      <Link href={`/calendar/new?date=${base}`} className="fab"><PlusIcon />予定を追加</Link>
    </main>
  );
}
