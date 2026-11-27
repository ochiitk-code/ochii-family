import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getPointHistory, getRanking, getTotalPoints } from "@/lib/points";
import { formatMD, jstDate, jstTime } from "@/lib/time";
import Avatar from "@/components/Avatar";

export default async function PointsPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireMember();
  const { p } = await searchParams;
  const period = p === "month" ? "month" : "week";
  const members = await getMembers();
  const mm = memberMap(members);
  const [ranking, history, totals] = await Promise.all([
    getRanking(period),
    getPointHistory(40),
    Promise.all(members.map(async (m) => [m.id, await getTotalPoints(m.id)] as const)),
  ]);
  const totalMap = new Map(totals);

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">ポイント</h1>
        <Link href="/" className="small">ホームへ</Link>
      </div>
      <div className="segment">
        <Link href="/points" className={period === "week" ? "on" : ""}>今週</Link>
        <Link href="/points?p=month" className={period === "month" ? "on" : ""}>今月</Link>
      </div>
      <section className="card tight">
        {ranking.map((r) => {
          const m = mm.get(r.memberId)!;
          return (
            <div key={r.memberId} className="item">
              <span style={{ width: 32, fontWeight: 700, fontSize: 16 }}>{r.rank}位</span>
              <Avatar m={m} />
              <span className="grow">{m.name}</span>
              <span className="stack" style={{ alignItems: "flex-end" }}>
                <strong style={{ fontSize: 16 }}>{r.points}pt</strong>
                <span className="tiny muted">貯まっている：{totalMap.get(m.id) ?? 0}pt</span>
              </span>
            </div>
          );
        })}
      </section>
      <span className="small muted" style={{ padding: "0 4px" }}>貯まったポイントは、Phase 3の「ごほうび交換」で使えるようになります。</span>
      <section className="card tight">
        <h2 className="h3" style={{ paddingTop: 10 }}>最近の履歴</h2>
        {history.length === 0 && <p className="small muted">まだありません</p>}
        {history.map((h) => {
          const m = mm.get(h.member_id);
          const d = new Date(h.created_at);
          return (
            <div key={h.id} className="item" style={{ minHeight: 48 }}>
              {m && <Avatar m={m} />}
              <div className="stack grow" style={{ gap: 2 }}>
                <span style={{ fontSize: 13 }}>{h.reason}</span>
                <span className="tiny muted">{formatMD(jstDate(d))} {jstTime(d)}</span>
              </div>
              <span className={h.points >= 0 ? "pts" : "pts off"}>{h.points >= 0 ? `+${h.points}` : h.points}pt</span>
            </div>
          );
        })}
      </section>
    </main>
  );
}
