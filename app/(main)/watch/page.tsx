import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import { averageStars, KIND_LABEL, KIND_STYLE, posterUrl, WATCH_KINDS, type WatchKind } from "@/lib/watch-core";
import SubmitButton from "@/components/SubmitButton";
import { backToWant, deleteWatch, markWatched, saveReview, toggleWatchLike } from "./actions";

type Item = {
  id: string; title: string; kind: WatchKind; where_text: string | null; memo: string | null; created_by: number; status: "want" | "seen";
  poster_path: string | null; year: string | null; seen_at: string | null; created_at: string;
};
type Review = { item_id: string; member_id: number; stars: number; comment: string | null };

const MSG: Record<string, string> = {
  added: "追加しました。",
  dup: "同じ作品がもうリストにあったので、「みたい！」を付けました。",
  seen: "「みた」に移しました。★と感想を付けよう。",
  edited: "保存しました。",
};

function Cover({ it, w, h }: { it: Item; w: number; h: number }) {
  const url = posterUrl(it.poster_path, w > 60 ? "w185" : "w92");
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={w} height={h} loading="lazy" style={{ width: w, height: h, borderRadius: 8, objectFit: "cover", flexShrink: 0, background: "#E8E2D8" }} />;
  }
  return (
    <div aria-hidden="true" style={{ width: w, height: h, borderRadius: 8, flexShrink: 0, background: KIND_STYLE[it.kind].cover, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-head)", fontWeight: 900, fontSize: w > 45 ? 22 : 18 }}>
      {it.title.slice(0, 1)}
    </div>
  );
}

export default async function WatchPage({ searchParams }: { searchParams: Promise<{ tab?: string; kind?: string; msg?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "seen" ? "seen" : "want";
  const kind = (WATCH_KINDS as string[]).includes(sp.kind ?? "") ? (sp.kind as WatchKind) : null;
  const me = await requireMember();
  const [members, s, items, likes, reviews] = await Promise.all([
    getMembers(),
    getSettings(),
    db().from("watch_items").select("*").order("created_at", { ascending: false }).then((r) => must<Item[]>(r)),
    db().from("watch_likes").select("item_id, member_id").then((r) => must<{ item_id: string; member_id: number }[]>(r)),
    db().from("watch_reviews").select("item_id, member_id, stars, comment").then((r) => must<Review[]>(r)),
  ]);
  const mm = memberMap(members);
  const likeMap = new Map<string, number[]>();
  likes.forEach((l) => likeMap.set(l.item_id, [...(likeMap.get(l.item_id) ?? []), l.member_id]));
  const revMap = new Map<string, Review[]>();
  reviews.forEach((r) => revMap.set(r.item_id, [...(revMap.get(r.item_id) ?? []), r]));

  const want = items.filter((i) => i.status === "want");
  const seen = items.filter((i) => i.status === "seen");
  const list = (tab === "want" ? want : seen).filter((i) => !kind || i.kind === kind);
  if (tab === "want") list.sort((a, b) => (likeMap.get(b.id)?.length ?? 0) - (likeMap.get(a.id)?.length ?? 0) || b.created_at.localeCompare(a.created_at));
  else list.sort((a, b) => (b.seen_at ?? "").localeCompare(a.seen_at ?? ""));
  const q = (o: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const t = "tab" in o ? o.tab : tab === "seen" ? "seen" : null;
    const k = "kind" in o ? o.kind : kind;
    if (t) p.set("tab", t);
    if (k) p.set("kind", k);
    const str = p.toString();
    return `/watch${str ? `?${str}` : ""}`;
  };

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">みたいリスト</h1>
        <span className="small muted">家族で見たい映画・ドラマ</span>
      </div>

      <div className="segment" role="tablist" aria-label="みたい・みた">
        <Link href={q({ tab: null })} role="tab" aria-selected={tab === "want"} className={tab === "want" ? "on" : ""}>みたい（{want.length}）</Link>
        <Link href={q({ tab: "seen" })} role="tab" aria-selected={tab === "seen"} className={tab === "seen" ? "on" : ""}>みた（{seen.length}）</Link>
      </div>
      <nav className="chips" aria-label="種類で絞り込み">
        <Link href={q({ kind: null })} className={!kind ? "chip on" : "chip"}>ぜんぶ</Link>
        {WATCH_KINDS.map((k) => (
          <Link key={k} href={q({ kind: k })} className={kind === k ? "chip on" : "chip"}>{KIND_LABEL[k]}</Link>
        ))}
      </nav>

      {sp.msg && MSG[sp.msg] && <p role="status" className="small" style={{ margin: 0, padding: "0 4px", color: "var(--accent)", fontWeight: 700 }}>{MSG[sp.msg]}</p>}

      {tab === "want" && (
        <>
          <span className="small muted" style={{ padding: "0 4px" }}>「みたい！」が多い順・みんなで見たら追加した人に +{s.points_watch}pt</span>
          {list.length === 0 && <p className="muted small" style={{ padding: "0 4px" }}>まだありません。見たい作品を追加しよう</p>}
          {list.map((it) => {
            const liked = likeMap.get(it.id) ?? [];
            const mine = liked.includes(me.id);
            const ks = KIND_STYLE[it.kind];
            return (
              <article key={it.id} className="card" style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 12 }}>
                <Cover it={it} w={52} h={74} />
                <div className="stack grow" style={{ gap: 4, minWidth: 0 }}>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span className="tag" style={{ background: ks.bg, color: ks.fg }}>{KIND_LABEL[it.kind]}</span>
                    {it.where_text && <span className="tag" style={{ background: "#F2EDE4", color: "var(--muted)" }}>{it.where_text}</span>}
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.35, wordBreak: "break-word" }}>{it.title}{it.year && <span className="small muted" style={{ fontWeight: 400 }}>（{it.year}）</span>}</span>
                  <span className="small muted">{mm.get(it.created_by)?.name}が追加{it.memo ? `・${it.memo}` : ""}</span>
                  {(it.created_by === me.id || me.role === "admin") && (
                    <div className="row" style={{ gap: 14 }}>
                      <Link href={`/watch/${it.id}/edit`} className="small" style={{ minHeight: 32, display: "inline-flex", alignItems: "center" }}>編集</Link>
                      <form action={deleteWatch.bind(null, it.id)}><button className="link-btn small" style={{ color: "var(--muted)", padding: 0, minHeight: 32 }}>削除</button></form>
                    </div>
                  )}
                </div>
                <div className="stack" style={{ gap: 4, alignItems: "stretch" }}>
                  <form action={toggleWatchLike.bind(null, it.id)}>
                    <button
                      aria-pressed={mine}
                      aria-label={mine ? `「${it.title}」のみたい！を取り消す` : `「${it.title}」をわたしもみたい！`}
                      style={{ width: 64, minHeight: 50, borderRadius: 12, border: mine ? "1px solid #FECACA" : "1px solid var(--line)", background: mine ? "#FEE2E2" : "#fff", color: mine ? "#991B1B" : "var(--muted)", fontSize: 11, fontWeight: 700, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, cursor: "pointer" }}
                    >
                      <span style={{ fontSize: 17, color: mine ? "#991B1B" : "var(--ink)" }}>{liked.length}</span>みたい！
                    </button>
                  </form>
                  <form action={markWatched.bind(null, it.id)}>
                    <button className="btn sm" style={{ width: 64, padding: 0, color: "var(--accent)", fontWeight: 700 }}>みた！</button>
                  </form>
                </div>
              </article>
            );
          })}
        </>
      )}

      {tab === "seen" && (
        <>
          {list.length === 0 && <p className="muted small" style={{ padding: "0 4px" }}>まだありません</p>}
          {list.map((it) => {
            const rs = revMap.get(it.id) ?? [];
            const my = rs.find((r) => r.member_id === me.id);
            const avg = averageStars(rs.map((r) => r.stars));
            return (
              <article key={it.id} className="card" style={{ gap: 10, padding: 12 }}>
                <div className="row" style={{ gap: 12, alignItems: "center" }}>
                  <Cover it={it} w={40} h={58} />
                  <div className="stack grow" style={{ gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, wordBreak: "break-word" }}>{it.title}</span>
                    <span className="small muted">{KIND_LABEL[it.kind]}・{mm.get(it.created_by)?.name}が追加</span>
                  </div>
                  <span aria-label={avg ? `平均★${avg}` : "まだ★なし"} style={{ fontSize: 14, fontWeight: 700, color: "#B45309", whiteSpace: "nowrap" }}>★{avg ?? "—"}</span>
                </div>
                {rs.length > 0 && (
                  <div className="stack" style={{ gap: 4 }}>
                    {rs.map((r) => {
                      const m = mm.get(r.member_id);
                      return (
                        <div key={r.member_id} className="row" style={{ gap: 8, alignItems: "baseline", fontSize: 13 }}>
                          <span style={{ fontWeight: 700, color: m?.color_fg, minWidth: 28 }}>{m?.name}</span>
                          <span aria-label={`★${r.stars}`} style={{ color: "#B45309", fontSize: 12, whiteSpace: "nowrap" }}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</span>
                          <span style={{ wordBreak: "break-word" }}>{r.comment}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                <details open={!my}>
                  <summary className="small" style={{ cursor: "pointer", color: "var(--accent)", fontWeight: 700 }}>{my ? "自分の★と感想を直す" : "★と感想を付ける"}</summary>
                  <form action={saveReview.bind(null, it.id)} className="stack" style={{ gap: 8, paddingTop: 8 }}>
                    <fieldset className="row" style={{ gap: 4, border: 0, padding: 0, margin: 0 }}>
                      <legend className="sr-only">★の数</legend>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <label key={n} className="chip" style={{ minHeight: 36, padding: "0 10px", cursor: "pointer" }}>
                          <input type="radio" name="stars" value={n} defaultChecked={(my?.stars ?? 0) === n} required style={{ marginRight: 4 }} />★{n}
                        </label>
                      ))}
                    </fieldset>
                    <div className="row">
                      <label className="sr-only" htmlFor={`cm-${it.id}`}>ひとこと感想</label>
                      <input id={`cm-${it.id}`} name="comment" className="input grow" maxLength={100} defaultValue={my?.comment ?? ""} placeholder="ひとこと感想（任意）" />
                      <SubmitButton className="btn primary">保存</SubmitButton>
                    </div>
                  </form>
                </details>
                {(it.created_by === me.id || me.role === "admin") && (
                  <div className="row" style={{ gap: 14 }}>
                    <Link href={`/watch/${it.id}/edit`} className="small" style={{ minHeight: 32, display: "inline-flex", alignItems: "center" }}>編集</Link>
                    <form action={backToWant.bind(null, it.id)}><button className="link-btn small" style={{ color: "var(--muted)", padding: 0, minHeight: 32 }}>「みたい」に戻す</button></form>
                  </div>
                )}
              </article>
            );
          })}
        </>
      )}

      <p className="tiny muted" style={{ padding: "8px 4px 0", lineHeight: 1.6 }}>
        作品の情報と画像は TMDB から取得しています（This product uses the TMDB API but is not endorsed or certified by TMDB.）。配信サービスの情報は JustWatch 提供です。
      </p>

      <Link href="/watch/new" className="fab">＋ みたいを追加</Link>
    </main>
  );
}
