import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { tmdbConfigured } from "@/lib/tmdb";
import type { WatchKind } from "@/lib/watch-core";
import WatchAddForm from "@/components/WatchAddForm";

type Item = { id: string; title: string; kind: WatchKind; where_text: string | null; memo: string | null; created_by: number; status: string; tmdb_type: "movie" | "tv" | null; tmdb_id: number | null; poster_path: string | null; year: string | null };

export default async function WatchEditPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await db().from("watch_items").select("*").eq("id", id).maybeSingle();
  const it = data as Item | null;
  if (!it) notFound();
  if (it.created_by !== me.id && me.role !== "admin") redirect("/watch");
  const back = it.status === "seen" ? "/watch?tab=seen" : "/watch";
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">みたいを編集</h1>
        <Link href={back} className="small">戻る</Link>
      </div>
      <WatchAddForm
        searchEnabled={tmdbConfigured()}
        initial={{
          id: it.id,
          title: it.title,
          kind: it.kind,
          where: it.where_text,
          memo: it.memo,
          tmdb: it.tmdb_type && it.tmdb_id ? { tmdbType: it.tmdb_type, tmdbId: it.tmdb_id, title: it.title, year: it.year, posterPath: it.poster_path, kind: it.kind, overview: "" } : null,
        }}
      />
    </main>
  );
}
