"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { addPoints } from "@/lib/points";
import { jpProviders, searchTitles } from "@/lib/tmdb";
import { normalizeTitle, WATCH_KINDS, type TmdbHit, type WatchKind } from "@/lib/watch-core";

type Item = { id: string; title: string; created_by: number; status: string; tmdb_type: string | null; tmdb_id: number | null };

function refresh() {
  revalidatePath("/watch");
}

export async function searchWatchAction(q: string): Promise<{ hits?: TmdbHit[]; error?: string }> {
  await requireMember();
  try {
    return { hits: await searchTitles(q) };
  } catch {
    return { error: "作品を探せませんでした。少し待ってもう一度どうぞ。" };
  }
}

export async function providersAction(type: "movie" | "tv", id: number): Promise<string[]> {
  await requireMember();
  return jpProviders(type === "tv" ? "tv" : "movie", Number(id));
}

async function like(itemId: string, memberId: number) {
  await db().from("watch_likes").upsert({ item_id: itemId, member_id: memberId }, { onConflict: "item_id,member_id", ignoreDuplicates: true });
}

export async function addWatch(form: FormData) {
  const me = await requireMember();
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  if (!title) return;
  const kindRaw = String(form.get("kind") ?? "movie");
  const kind: WatchKind = (WATCH_KINDS as string[]).includes(kindRaw) ? (kindRaw as WatchKind) : "movie";
  const tmdbType = form.get("tmdbType") === "tv" ? "tv" : form.get("tmdbType") === "movie" ? "movie" : null;
  const tmdbId = tmdbType ? Number(form.get("tmdbId")) || null : null;

  // 同じ作品がもうあれば、追加せずに「みたい！」を付ける
  const all = must<Item[]>(await db().from("watch_items").select("id, title, created_by, status, tmdb_type, tmdb_id"));
  const dup = all.find((i) => (tmdbId && i.tmdb_type === tmdbType && i.tmdb_id === tmdbId) || normalizeTitle(i.title) === normalizeTitle(title));
  if (dup) {
    await like(dup.id, me.id);
    refresh();
    redirect(`/watch?${dup.status === "seen" ? "tab=seen&" : ""}msg=dup`);
  }

  const posterPath = String(form.get("posterPath") ?? "");
  const year = String(form.get("year") ?? "");
  const row = must<{ id: string }>(
    await db()
      .from("watch_items")
      .insert({
        title,
        kind,
        where_text: String(form.get("where") ?? "").trim().slice(0, 60) || null,
        memo: String(form.get("memo") ?? "").trim().slice(0, 200) || null,
        created_by: me.id,
        tmdb_type: tmdbId ? tmdbType : null,
        tmdb_id: tmdbId,
        poster_path: tmdbId && /^\/[\w.-]+$/.test(posterPath) ? posterPath : null,
        year: /^\d{4}$/.test(year) ? year : null,
      })
      .select("id")
      .single(),
  );
  await like(row.id, me.id);
  refresh();
  redirect("/watch?msg=added");
}

/** 登録した内容を直す（追加した人と管理者） */
export async function updateWatch(itemId: string, form: FormData) {
  const me = await requireMember();
  const it = must<Item>(await db().from("watch_items").select("id, title, created_by, status, tmdb_type, tmdb_id").eq("id", itemId).single());
  if (it.created_by !== me.id && me.role !== "admin") redirect("/watch");
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  if (!title) return;
  const kindRaw = String(form.get("kind") ?? "movie");
  const kind: WatchKind = (WATCH_KINDS as string[]).includes(kindRaw) ? (kindRaw as WatchKind) : "movie";
  const tmdbType = form.get("tmdbType") === "tv" ? "tv" : form.get("tmdbType") === "movie" ? "movie" : null;
  const tmdbId = tmdbType ? Number(form.get("tmdbId")) || null : null;
  const posterPath = String(form.get("posterPath") ?? "");
  const year = String(form.get("year") ?? "");
  must(
    await db()
      .from("watch_items")
      .update({
        title,
        kind,
        where_text: String(form.get("where") ?? "").trim().slice(0, 60) || null,
        memo: String(form.get("memo") ?? "").trim().slice(0, 200) || null,
        tmdb_type: tmdbId ? tmdbType : null,
        tmdb_id: tmdbId,
        poster_path: tmdbId && /^\/[\w.-]+$/.test(posterPath) ? posterPath : null,
        year: tmdbId && /^\d{4}$/.test(year) ? year : null,
      })
      .eq("id", itemId),
  );
  refresh();
  redirect(`/watch?${it.status === "seen" ? "tab=seen&" : ""}msg=edited`);
}

export async function toggleWatchLike(itemId: string) {
  const me = await requireMember();
  const { data } = await db().from("watch_likes").select("item_id").eq("item_id", itemId).eq("member_id", me.id).maybeSingle();
  if (data) must(await db().from("watch_likes").delete().eq("item_id", itemId).eq("member_id", me.id));
  else await like(itemId, me.id);
  refresh();
}

/** みた！：みたタブへ移し、追加した人にポイント（1作品1回） */
export async function markWatched(itemId: string) {
  await requireMember();
  const done = must<Item[]>(
    await db().from("watch_items").update({ status: "seen", seen_at: new Date().toISOString() }).eq("id", itemId).eq("status", "want").select("id, title, created_by, status, tmdb_type, tmdb_id"),
  );
  if (done.length) {
    const it = done[0];
    const { count } = await db().from("point_logs").select("id", { count: "exact", head: true }).eq("kind", "watch").eq("ref_id", it.id);
    if (!count) {
      const s = await getSettings();
      await addPoints(it.created_by, s.points_watch, "watch", `みたい作品をみんなで見た：${it.title}`, it.id);
    }
  }
  refresh();
  revalidatePath("/points");
  redirect(`/watch?tab=seen&msg=seen`);
}

export async function backToWant(itemId: string) {
  const me = await requireMember();
  const it = must<Item>(await db().from("watch_items").select("id, title, created_by, status, tmdb_type, tmdb_id").eq("id", itemId).single());
  if (it.created_by !== me.id && me.role !== "admin") return;
  must(await db().from("watch_items").update({ status: "want", seen_at: null }).eq("id", itemId));
  refresh();
}

export async function deleteWatch(itemId: string) {
  const me = await requireMember();
  const it = must<Item>(await db().from("watch_items").select("id, title, created_by, status, tmdb_type, tmdb_id").eq("id", itemId).single());
  if (it.created_by !== me.id && me.role !== "admin") return;
  must(await db().from("watch_items").delete().eq("id", itemId));
  refresh();
}

export async function saveReview(itemId: string, form: FormData) {
  const me = await requireMember();
  const stars = Math.round(Number(form.get("stars")));
  if (!(stars >= 1 && stars <= 5)) return;
  must(
    await db()
      .from("watch_reviews")
      .upsert({ item_id: itemId, member_id: me.id, stars, comment: String(form.get("comment") ?? "").trim().slice(0, 100) || null, updated_at: new Date().toISOString() }, { onConflict: "item_id,member_id" }),
  );
  refresh();
}
