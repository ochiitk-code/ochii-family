// みたいリストの純粋ロジック（テスト対象）

export type WatchKind = "movie" | "drama" | "anime" | "other";
export const WATCH_KINDS: WatchKind[] = ["movie", "drama", "anime", "other"];
export const KIND_LABEL: Record<WatchKind, string> = { movie: "映画", drama: "ドラマ", anime: "アニメ", other: "その他" };
export const KIND_STYLE: Record<WatchKind, { bg: string; fg: string; cover: string }> = {
  movie: { bg: "#DBEAFE", fg: "#1E40AF", cover: "#2563EB" },
  drama: { bg: "#FCE7F3", fg: "#9D174D", cover: "#DB2777" },
  anime: { bg: "#FEF3C7", fg: "#92400E", cover: "#D97706" },
  other: { bg: "#E5E7EB", fg: "#374151", cover: "#4B5563" },
};

/** 見る場所の候補（自由入力もできる） */
export const WHERE_PRESETS = ["Netflix", "Prime Video", "Disney+", "U-NEXT", "TVer", "地上波", "映画館"];

export type TmdbHit = { tmdbType: "movie" | "tv"; tmdbId: number; title: string; year: string | null; posterPath: string | null; kind: WatchKind; overview: string };

/** 作品名のゆれをそろえる（重複チェック用） */
export function normalizeTitle(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[\s　・:：!！?？、。「」『』（）()\-ー〜~]/g, "");
}

/** TMDB の検索結果（search/multi）を家族向けの形に。人物は除く、最大8件 */
export function parseTmdbSearch(raw: unknown): TmdbHit[] {
  const results = (raw as { results?: unknown[] })?.results;
  if (!Array.isArray(results)) return [];
  const out: TmdbHit[] = [];
  for (const r of results as Record<string, unknown>[]) {
    const type = r.media_type;
    if (type !== "movie" && type !== "tv") continue;
    const title = String((type === "movie" ? r.title : r.name) ?? "").trim();
    const id = Number(r.id);
    if (!title || !Number.isFinite(id)) continue;
    const date = String((type === "movie" ? r.release_date : r.first_air_date) ?? "");
    const genres = Array.isArray(r.genre_ids) ? (r.genre_ids as number[]) : [];
    const kind: WatchKind = genres.includes(16) ? "anime" : type === "movie" ? "movie" : "drama";
    out.push({
      tmdbType: type,
      tmdbId: id,
      title: title.slice(0, 80),
      year: /^\d{4}/.test(date) ? date.slice(0, 4) : null,
      posterPath: typeof r.poster_path === "string" ? r.poster_path : null,
      kind,
      overview: String(r.overview ?? "").slice(0, 80),
    });
    if (out.length >= 8) break;
  }
  return out;
}

/** watch/providers の日本の見放題（＋広告つき無料）サービス名 */
export function parseJpProviders(raw: unknown): string[] {
  const jp = (raw as { results?: Record<string, Record<string, { provider_name?: string; display_priority?: number }[]>> })?.results?.JP;
  if (!jp) return [];
  const list = [...(jp.flatrate ?? []), ...(jp.free ?? []), ...(jp.ads ?? [])]
    .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
    .map((p) => String(p.provider_name ?? "").replace(/\s+Amazon Channel$/, "").trim())
    .filter(Boolean);
  return [...new Set(list)].slice(0, 4);
}

export function posterUrl(path: string | null, size: "w92" | "w185" = "w185"): string | null {
  return path && /^\/[\w.-]+$/.test(path) ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}

/** 平均の★（小数1桁）。レビューがなければ null */
export function averageStars(stars: number[]): string | null {
  if (!stars.length) return null;
  return (Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10).toFixed(1);
}
