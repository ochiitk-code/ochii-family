import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import { formatMD, jstDate } from "@/lib/time";
import SubmitButton from "@/components/SubmitButton";
import GohanTabs from "@/components/GohanTabs";
import { addWant, deleteWant, markEaten, toggleLike } from "./actions";

type Food = { id: string; name: string; kind: string; memo: string | null; url: string | null; created_by: number; status: string; eaten_at: string | null; created_at: string };

const KIND: Record<string, { label: string; bg: string; fg: string }> = {
  home: { label: "家ごはん", bg: "#FEF3C7", fg: "#92400E" },
  eatout: { label: "外食", bg: "#E0E7FF", fg: "#1E3A8A" },
  snack: { label: "おやつ", bg: "#FCE7F3", fg: "#9D174D" },
};

export default async function WantsPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind } = await searchParams;
  const me = await requireMember();
  const [members, s, foods, likes] = await Promise.all([
    getMembers(),
    getSettings(),
    db().from("wanted_foods").select("*").order("created_at", { ascending: false }).then((r) => must<Food[]>(r)),
    db().from("wanted_food_likes").select("food_id, member_id").then((r) => must<{ food_id: string; member_id: number }[]>(r)),
  ]);
  const mm = memberMap(members);
  const likeMap = new Map<string, number[]>();
  likes.forEach((l) => likeMap.set(l.food_id, [...(likeMap.get(l.food_id) ?? []), l.member_id]));
  const wanted = foods
    .filter((f) => f.status === "wanted" && (!kind || f.kind === kind))
    .sort((a, b) => (likeMap.get(b.id)?.length ?? 0) - (likeMap.get(a.id)?.length ?? 0) || b.created_at.localeCompare(a.created_at));
  const eaten = foods.filter((f) => f.status === "eaten").sort((a, b) => (b.eaten_at ?? "").localeCompare(a.eaten_at ?? "")).slice(0, 5);

  return (
    <main className="page">
      <GohanTabs active="wants" />
      <nav className="chips" aria-label="種類で絞り込み">
        <Link href="/wants" className={!kind ? "chip on" : "chip"}>ぜんぶ</Link>
        {Object.entries(KIND).map(([k, v]) => (
          <Link key={k} href={`/wants?kind=${k}`} className={kind === k ? "chip on" : "chip"}>{v.label}</Link>
        ))}
      </nav>
      <span className="small muted" style={{ padding: "0 4px" }}>「わたしも！」が多い順・叶ったら登録した人に +{s.points_wanted}pt</span>

      {wanted.length === 0 && <p className="muted small" style={{ padding: "0 4px" }}>まだありません。食べたいものを登録しよう</p>}
      {wanted.map((f) => {
        const k = KIND[f.kind] ?? KIND.home;
        const liked = likeMap.get(f.id) ?? [];
        const mine = liked.includes(me.id);
        return (
          <article key={f.id} className="card" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 12, alignItems: "center" }}>
              <div className="stack grow" style={{ gap: 4 }}>
                <div className="row" style={{ gap: 6 }}>
                  <span className="tag" style={{ background: k.bg, color: k.fg }}>{k.label}</span>
                  <span className="small muted">{mm.get(f.created_by)?.name}のリクエスト</span>
                </div>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{f.name}</span>
                {f.memo && <span className="small muted">{f.memo}</span>}
                {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="small">参考リンク</a>}
              </div>
              <form action={toggleLike.bind(null, f.id)}>
                <button
                  aria-pressed={mine}
                  style={{ minWidth: 64, minHeight: 52, borderRadius: 12, border: mine ? 0 : "1px solid var(--line)", background: mine ? "#FEE2E2" : "#fff", color: mine ? "#991B1B" : "var(--muted)", fontSize: 11, fontWeight: 700, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, cursor: "pointer" }}
                >
                  <span style={{ fontSize: 17, color: mine ? "#991B1B" : "var(--ink)" }}>{liked.length}</span>わたしも！
                </button>
              </form>
            </div>
            <div className="row" style={{ gap: 4 }}>
              <form action={markEaten.bind(null, f.id)}><button className="btn sm">食べた！</button></form>
              {(f.created_by === me.id || me.role === "admin") && (
                <form action={deleteWant.bind(null, f.id)}><button className="link-btn" style={{ color: "var(--muted)" }}>削除</button></form>
              )}
            </div>
          </article>
        );
      })}

      {eaten.length > 0 && (
        <section className="stack" style={{ gap: 6, padding: "6px 4px 0" }}>
          <h2 className="h3">食べた！（最近）</h2>
          {eaten.map((f) => (
            <span key={f.id} className="small muted">
              {f.eaten_at ? formatMD(jstDate(new Date(f.eaten_at))) : ""}　{f.name}（{mm.get(f.created_by)?.name}のリクエスト）
            </span>
          ))}
        </section>
      )}

      <details className="card">
        <summary>＋ 食べたいを追加</summary>
        <form action={addWant} className="stack" style={{ gap: 12 }}>
          <div className="field">
            <label className="label" htmlFor="w-name">食べたいもの</label>
            <input id="w-name" name="name" className="input" required maxLength={60} placeholder="例：手巻き寿司パーティー" />
          </div>
          <div className="field">
            <label className="label" htmlFor="w-kind">種類</label>
            <select id="w-kind" name="kind" className="select" defaultValue={kind ?? "home"}>
              <option value="home">家ごはん</option>
              <option value="eatout">外食</option>
              <option value="snack">おやつ</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="w-memo">メモ（任意）</label>
            <input id="w-memo" name="memo" className="input" maxLength={200} />
          </div>
          <div className="field">
            <label className="label" htmlFor="w-url">参考URL（任意）</label>
            <input id="w-url" name="url" type="url" className="input" placeholder="https://" />
          </div>
          <SubmitButton pendingText="追加中…">追加する</SubmitButton>
        </form>
      </details>
    </main>
  );
}
