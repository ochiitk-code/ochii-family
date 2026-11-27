import "server-only";
import { db, must } from "./db";
import { addDays, jstDate } from "./time";

export type Quote = { id: number; body: string; source: string | null; kind: string; created_by: number | null };

export const QUOTE_KIND_LABEL: Record<string, string> = {
  meigen: "名言", kotowaza: "ことわざ・故事", meigen_fun: "迷言", omoshiro: "おもしろ一言", family: "家族の迷言",
};

/**
 * その日の一言を決める（一度決まったら同じ日はずっと同じ）。
 * 1) まだ一度も出ていない「家族の迷言」を優先 2) 直近365日に出ていないものからランダム 3) それも尽きたら全体からランダム
 */
export async function getQuoteForDate(date = jstDate()): Promise<Quote | null> {
  const existing = await db().from("quote_history").select("quote_id, quotes(*)").eq("date", date).maybeSingle();
  if (existing.data?.quotes) return existing.data.quotes as unknown as Quote;

  const all = must<Quote[]>(await db().from("quotes").select("id, body, source, kind, created_by"));
  if (all.length === 0) return null;
  const hist = must<{ quote_id: number; date: string }[]>(await db().from("quote_history").select("quote_id, date"));
  const everShown = new Set(hist.map((h) => h.quote_id));
  const since = addDays(date, -365);
  const recent = new Set(hist.filter((h) => h.date >= since).map((h) => h.quote_id));

  const freshFamily = all.filter((q) => q.kind === "family" && !everShown.has(q.id));
  const notRecent = all.filter((q) => !recent.has(q.id));
  const pool = freshFamily.length ? freshFamily : notRecent.length ? notRecent : all;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  const ins = await db().from("quote_history").insert({ date, quote_id: pick.id });
  if (ins.error) {
    // 同時に決まった場合は先に保存された方を使う
    const again = await db().from("quote_history").select("quotes(*)").eq("date", date).maybeSingle();
    if (again.data?.quotes) return again.data.quotes as unknown as Quote;
  }
  return pick;
}

export async function listFamilyQuotes(): Promise<Quote[]> {
  return must(await db().from("quotes").select("id, body, source, kind, created_by").eq("kind", "family").order("created_at", { ascending: false }));
}
