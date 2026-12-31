import "server-only";
import { env } from "./env";
import { parseJpProviders, parseTmdbSearch, type TmdbHit } from "./watch-core";

const BASE = "https://api.themoviedb.org/3";

export function tmdbConfigured(): boolean {
  return !!env.tmdbToken();
}

async function get(path: string): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${env.tmdbToken()}`, accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    console.error("tmdb error", res.status, path.split("?")[0]);
    throw new Error(`TMDB ${res.status}`);
  }
  return res.json();
}

export async function searchTitles(q: string): Promise<TmdbHit[]> {
  const query = q.trim().slice(0, 60);
  if (!query || !tmdbConfigured()) return [];
  const raw = await get(`/search/multi?query=${encodeURIComponent(query)}&language=ja-JP&include_adult=false&region=JP&page=1`);
  return parseTmdbSearch(raw);
}

export async function jpProviders(type: "movie" | "tv", id: number): Promise<string[]> {
  if (!tmdbConfigured() || !Number.isInteger(id)) return [];
  try {
    return parseJpProviders(await get(`/${type}/${id}/watch/providers`));
  } catch {
    return [];
  }
}
